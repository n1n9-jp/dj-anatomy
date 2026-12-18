// 自動合わせの結線（SY-1）。docs/design.md 3.7、docs/plan.md 1.3。
// 計算は state/sync.ts（SY-0）の純粋な関数。ここは「いつそれを呼び、どの操作を actions に頼むか」と、画面に出す文を持つ。
//
// 約束
// - 時刻は2つの軸。予約（atCtx・ついていく時刻）は AudioContext.currentTime（audioNow）、待ちの残り拍・入った判定・線の表示は
//   画面の軸（outputNow。frame に渡す）。どちらもエンジンの表（positionAt）を同じ軸で読む。
// - 速さの計画とついていく計算には DeckState.rate（ナッジを含まない）を使う（plan.md 1.3）。
// - 相手（フォロワー）に自動が効いているあいだ、相手のピッチ・ナッジは触れない（画面で薄くする。ここでは操作を断る）。
// - 状態（AppState）は増やさない。自動の切り替え・答えの表示は、いまはメモリの中だけ（保存しない）。
import type { AppState, DeckId, Grid, Sec } from '../types';
import { timeOfBeat } from '../track/grid';
import type { Actions } from './actions';
import type { Store } from './store';
import {
  beatsUntilBar, describe, followRate, formatPitchPct, inPitchRange, pickMaster, planEntry, planTempo, playStarts, tempoOf,
  type EntryPlan, type Multiplier, type PitchRange, type TempoPlan,
} from './sync';

export type SyncMode = 'auto' | 'manual';
const DECKS: readonly DeckId[] = ['A', 'B'];
const other = (d: DeckId): DeckId => (d === 'A' ? 'B' : 'A');
const BEATS_PER_BAR = 4;
/** 入ったあと、小節線を結ぶ線を出しておく長さ（基準の小節） */
export const LINK_BARS = 4;
/** 手動で「合った」とみなす、ずれの幅（ms）と続いた拍の数（設計書 3.7、3.6 の第3章） */
export const MANUAL_OK_MS = 10;
export const MANUAL_OK_BEATS = 8;

/** 予約して待っている、または入ったあとの、相手の自動 */
export interface Follow {
  master: DeckId;
  follower: DeckId;
  state: 'waiting' | 'entered';
  multiplier: Multiplier;
  /** 相手の 0% での BPM（tempoOf） */
  followerBpm: number;
  /** 入る時刻（ctx） */
  atCtx: Sec;
  /** 相手の開始位置（小節の頭） */
  fromSec: Sec;
  masterBar: number;
  followerBar: number;
  /** 基準の小節の頭の位置（寄りの線を結ぶ） */
  masterSec: Sec;
  /** 押す前の待機位置（取り消したら戻す） */
  parkBefore: Sec;
  /** 押した時刻（ctx。E2E の確かめ用） */
  pressCtx: Sec;
  /** 結ぶ線を出しておく終わり（ctx）。入るまでは NaN */
  linkUntilCtx: Sec;
}

/** frame() の結果：画面に出すもの */
export interface SyncView {
  /** 再生ボタンに出す待ちの文（デッキごと） */
  waiting: Record<DeckId, { line1: string; line2: string } | null>;
  /** ピッチの欄の「自動 +1.59%（126 → 128 BPM）」 */
  auto: Record<DeckId, string | null>;
  /** 手動のときの「答え」 */
  answer: Record<DeckId, string | null>;
  /** 入った直後の、小節線を結ぶ線 */
  link: { master: DeckId; follower: DeckId; masterSec: Sec; followerSec: Sec; label: string } | null;
  /** ずれ表示の「自動」の印 */
  meterAuto: boolean;
}

export interface AutoSyncDeps {
  store: Store<AppState>;
  actions: Pick<Actions, 'play' | 'setPitch' | 'setPitchRange' | 'cancelPlay' | 'reschedulePlay' | 'setPlaying' | 'idle'>;
  /** エンジンの表（ctx の軸）。止まっていれば null */
  positionAt(d: DeckId, ctxTime: Sec): Sec | null;
  /** AudioContext.currentTime */
  audioNow(): Sec;
  /** 使えるグリッド（グリッドなし・拍が2つ未満は null） */
  gridOf(s: AppState, d: DeckId): Grid | null;
  durationOf(s: AppState, d: DeckId): Sec;
  /** 一行解説へ。warn は断り・失敗 */
  say(text: string, warn?: boolean): void;
  /** 予約した再生を、何秒後に鳴る予定で記録するか（引きの区間の開始を、押した時刻ではなく入る時刻にする） */
  onEntryScheduled?(d: DeckId, delaySec: Sec): void;
  /** 入る時刻の最小の先読み（既定 0.25 秒＝エンジンの頭出し LEAD_START 0.15 秒＋順番待ちの余裕） */
  entryLead?: Sec;
  /** ついていく変更の先読み（既定 0.15 秒＝エンジンの LEAD_CHANGE 0.12 秒＋余裕） */
  followLead?: Sec;
}

export interface AutoSync {
  mode(): SyncMode;
  setMode(m: SyncMode): void;
  showAnswer(): boolean;
  setShowAnswer(on: boolean): void;
  /** いまの基準（鳴っているうち先に始めた方） */
  master(s?: AppState): DeckId | null;
  follow(d: DeckId): Follow | null;
  /** 相手の自動が効いていて、ピッチ・ナッジを触れないか */
  locked(d: DeckId): boolean;
  /** 予約して待っているか（ctx の時刻で、まだ取り消せるうち） */
  isWaiting(d: DeckId): boolean;
  /**
   * 止まっているデッキ d を、位置 from から鳴らす依頼（ユーザーの再生ボタン）。自動で入る予約をしたら 'scheduled'
   * （actions.play まで済み）。'immediate' なら、呼び側がいつもどおりすぐ鳴らす（理由があれば一行解説に出してある）。
   */
  requestPlay(d: DeckId, from: Sec): 'scheduled' | 'immediate';
  /** 待っている予約を取り消す。取り消したら true（もう入る直前なら false：呼び側がふつうに止める） */
  cancelWaiting(d: DeckId): boolean;
  /** ピッチの変更（スライダー・キー・E2E）。相手の自動が効いているデッキでは断る。基準なら相手がついていく */
  changePitch(d: DeckId, rate: number): void;
  changePitchRange(d: DeckId, pct: 8 | 16): void;
  /** ナッジを受け付けるか（相手の自動が効いているあいだは断る） */
  allowNudge(d: DeckId): boolean;
  /** 状態が変わったとき（store.subscribe から） */
  onState(s: AppState, prev: AppState): void;
  /** 毎フレーム（t は outputNow）。待ち → 入った の切り替えと、画面に出すもの */
  frame(t: Sec): SyncView;
  /** 手動のときの、合ったかどうかの判定（直近の履歴） */
  noteHistory(history: readonly { beat: number; ms: number }[], bothPlaying: boolean): void;
}

// ---- 文 ----

/** 小節の番号の文（基準側）。負（1小節目より前）は「1小節目の2小節前」 */
export function masterBarText(bar: number): string {
  return bar >= 0 ? `${bar + 1}小節目` : `1小節目の${-bar}小節前`;
}
/** 小節の番号の文（相手側）。CUE が1小節目より前なら「1小節目の前」（plan.md 1.3） */
export function followerBarText(bar: number): string {
  return bar >= 0 ? `${bar + 1}小節目` : '1小節目の前';
}
/** BPM の表示：小数1桁、.0 は省く（126 → "126"、125.5 → "125.5"） */
export function fmtBpm(bpm: number): string {
  return String(Number(bpm.toFixed(1)));
}
/** describe() の小節番号を、負の小節にも合う文に直す（describe は +1 しかしない） */
function fixBar(text: string, bar: number): string {
  return bar >= 0 ? text : text.replace(`${bar + 1}小節目`, masterBarText(bar));
}

/** 「自動 +1.59%（126 → 128 BPM）」。×2／÷2 は基準との関係を添える */
export function autoLabel(pitchPct: number, followerBpm: number, rate: number, multiplier: Multiplier, master: DeckId): string {
  const eff = followerBpm * rate;
  const rel = multiplier === 2 ? `、${master} の半分` : multiplier === 0.5 ? `、${master} の倍` : '';
  return `自動 ${formatPitchPct(pitchPct)}（${fmtBpm(followerBpm)} → ${fmtBpm(eff)} BPM${rel}）`;
}

export function createAutoSync(deps: AutoSyncDeps): AutoSync {
  const { store, actions } = deps;
  const entryLead = deps.entryLead ?? 0.25;
  const followLead = deps.followLead ?? 0.15;
  let mode: SyncMode = 'auto';
  let answerOn = true;
  const follows: Record<DeckId, Follow | null> = { A: null, B: null };
  /** 自動がピッチを変えたデッキ（手動に切り替えたら 0% に戻す）。利用者がピッチを触る・曲を入れ替えると外す */
  const autoSet: Record<DeckId, boolean> = { A: false, B: false };
  let manualOk = false;

  const rangeOf = (s: AppState, d: DeckId): PitchRange => (s.decks[d].pitchRangePct === 16 ? 0.16 : 0.08);

  function masterOf(s: AppState): DeckId | null {
    const starts = playStarts(s.set.events);
    return pickMaster({
      A: { playing: s.decks.A.playing, startedAt: starts.A },
      B: { playing: s.decks.B.playing, startedAt: starts.B },
    });
  }

  function barHead(g: Grid, bar: number): Sec { return timeOfBeat(g, g.downbeatIndex + bar * BEATS_PER_BAR); }

  /** 速さと入る時刻の計画（相手 d、基準 m）。失敗の文つき */
  function plan(s: AppState, m: DeckId, d: DeckId, from: Sec, nowCtx: Sec, masterRate = s.decks[m].rate):
    | { ok: true; tempo: Extract<TempoPlan, { ok: true }>; entry: Extract<EntryPlan, { ok: true }> }
    | { ok: false; text: string } {
    const gm = deps.gridOf(s, m), gd = deps.gridOf(s, d);
    const tempo = planTempo({ grid: gm, rate: masterRate }, { grid: gd }, rangeOf(s, d));
    if (!tempo.ok) return { ok: false, text: describe({ kind: 'tempo-failed', master: m, follower: d, plan: tempo }) };
    const dur = deps.durationOf(s, m);
    const entry = planEntry(
      { grid: gm, posAt: (t) => deps.positionAt(m, t), rate: masterRate, durationSec: dur },
      { grid: gd, cueSec: from, rate: tempo.rate },
      nowCtx, entryLead,
    );
    if (!entry.ok) return { ok: false, text: describe({ kind: 'entry-failed', master: m, follower: d, plan: entry }) };
    // 入ったあと、基準に少なくとも1小節残っているときだけ（plan.md 1.3）
    if (gm && barHead(gm, entry.masterBar + 1) > dur + 1e-6) {
      return { ok: false, text: describe({ kind: 'entry-failed', master: m, follower: d, plan: { ok: false, reason: 'master-ending' } }) };
    }
    return { ok: true, tempo, entry };
  }

  function clearFollow(d: DeckId): void { follows[d] = null; }

  function linkUntil(s: AppState, f: Follow): Sec {
    const g = deps.gridOf(s, f.master);
    const rate = s.decks[f.master].rate;
    if (!g || !(rate > 0)) return f.atCtx;
    return f.atCtx + (barHead(g, f.masterBar + LINK_BARS) - f.masterSec) / rate;
  }

  function enter(s: AppState, f: Follow): void {
    f.state = 'entered';
    f.linkUntilCtx = linkUntil(s, f);
    const pct = (s.decks[f.follower].rate - 1) * 100;
    deps.say(fixBar(describe({ kind: 'synced', master: f.master, follower: f.follower, pitchPct: pct, masterBar: f.masterBar, multiplier: f.multiplier }), f.masterBar));
  }

  /** 待っているあいだに基準の速さが変わった：入る時刻を立て直す */
  async function replan(f: Follow): Promise<void> {
    await actions.idle();                             // 基準の速さの予約が表に入るのを待つ
    if (follows[f.follower] !== f || f.state !== 'waiting') return;
    const s = store.get();
    const now = deps.audioNow();
    if (f.atCtx <= now + followLead) return;          // もう入る直前：そのまま入る
    const p = plan(s, f.master, f.follower, f.fromSec, now);
    if (!p.ok) {
      cancelWaitingNow(f);
      deps.say(`${p.text}（予約を取り消しました）`, true);
      return;
    }
    f.atCtx = p.entry.atCtx; f.masterBar = p.entry.masterBar; f.masterSec = p.entry.masterSec;
    f.fromSec = p.entry.fromSec; f.followerBar = p.entry.followerBar;
    actions.reschedulePlay(f.follower, f.fromSec, f.atCtx);
  }

  function cancelWaitingNow(f: Follow): void {
    clearFollow(f.follower);
    actions.cancelPlay(f.follower, f.parkBefore);
  }

  const api: AutoSync = {
    mode: () => mode,
    setMode(m) {
      if (m === mode) return;
      mode = m;
      manualOk = false;
      if (m === 'manual') {
        const s = store.get();
        const reset: DeckId[] = [];
        store.batch(() => {
          for (const d of DECKS) {
            const f = follows[d];
            if (f && f.state === 'waiting') cancelWaitingNow(f);
            clearFollow(d);
          }
          for (const d of DECKS) {
            if (autoSet[d] && s.decks[d].rate !== 1) { actions.setPitch(d, 1); reset.push(d); }
            autoSet[d] = false;
          }
        });
        deps.say(reset.length
          ? `手動にしました。${reset.join(' と ')} のピッチを 0% に戻しました。ピッチで速さを、ナッジで拍の頭を合わせてみましょう`
          : '手動にしました。ピッチで速さを、ナッジで拍の頭を合わせてみましょう');
      } else {
        deps.say('自動にしました。あとから再生する曲を、先に鳴っている曲の次の小節の頭に合わせて入れます');
      }
    },
    showAnswer: () => answerOn,
    setShowAnswer(on) { answerOn = on; },
    master: (s = store.get()) => masterOf(s),
    follow: (d) => follows[d],
    locked: (d) => follows[d] !== null,
    isWaiting(d) {
      const f = follows[d];
      return !!f && f.state === 'waiting' && f.atCtx > deps.audioNow() + followLead;
    },

    requestPlay(d, from) {
      if (mode !== 'auto') return 'immediate';
      const s = store.get();
      if (s.decks[d].playing) return 'immediate';
      const m = masterOf(s);
      if (m === null || m === d) return 'immediate';
      const pressCtx = deps.audioNow();
      const p = plan(s, m, d, from, pressCtx);
      if (!p.ok) {
        deps.say(`${p.text}。${d} はすぐ鳴らします（手で合わせてください）`, true);
        return 'immediate';
      }
      const f: Follow = {
        master: m, follower: d, state: 'waiting', multiplier: p.tempo.multiplier, followerBpm: p.tempo.followerBpm,
        atCtx: p.entry.atCtx, fromSec: p.entry.fromSec, masterBar: p.entry.masterBar, followerBar: p.entry.followerBar,
        masterSec: p.entry.masterSec, parkBefore: from, pressCtx, linkUntilCtx: NaN,
      };
      store.batch(() => {
        autoSet[d] = true;
        actions.setPitch(d, p.tempo.rate);
        follows[d] = f;                                  // play の通知（onState）より前に置く
        deps.onEntryScheduled?.(d, Math.max(0, f.atCtx - pressCtx));
        actions.play(d, f.fromSec, f.atCtx);
      });
      deps.say(`${d} を ${m} の ${masterBarText(f.masterBar)}の頭に予約しました（${d} は${followerBarText(f.followerBar)}の頭から）。もう一度押すと取り消します`);
      return 'scheduled';
    },

    cancelWaiting(d) {
      const f = follows[d];
      if (!f || f.state !== 'waiting') return false;
      if (f.atCtx <= deps.audioNow() + followLead) return false;
      cancelWaitingNow(f);
      deps.say(`${d} の予約を取り消しました`);
      return true;
    },

    changePitch(d, rate) {
      if (!Number.isFinite(rate)) return;
      if (follows[d]) {
        deps.say(`自動の間は ${d} のピッチを動かせません（${follows[d]!.master} についていきます）。手で合わせるときは「手動」に切り替えてください`, true);
        return;
      }
      const s = store.get();
      autoSet[d] = false;
      const fd = other(d);
      const f = follows[fd];
      if (!f || f.master !== d) { actions.setPitch(d, rate); return; }
      const range = s.decks[d].pitchRangePct / 100;
      const next = Math.min(1 + range, Math.max(1 - range, rate));
      const old = s.decks[d].rate;
      if (next === old) return;
      const fNext = followRate(old, next, s.decks[fd].rate);
      if (!inPitchRange(fNext, rangeOf(s, fd))) {
        clearFollow(fd);
        actions.setPitch(d, next);
        deps.say(`${d} についていくと ${fd} のピッチが幅（±${s.decks[fd].pitchRangePct}%）を超えるので、${fd} の自動を外しました`, true);
        return;
      }
      const T = deps.audioNow() + followLead;
      if (f.state === 'entered' || f.atCtx <= T + 0.03) {
        // 同じ時刻に両方の速さを変える（拍の頭の関係を保つ）
        store.batch(() => {
          actions.setPitch(d, next, { at: T });
          actions.setPitch(fd, fNext, { at: T });
        });
        return;
      }
      // 待っているあいだ：相手はまだ鳴っていないので速さはすぐ。入る時刻は立て直す
      store.batch(() => {
        actions.setPitch(d, next, { at: T });
        actions.setPitch(fd, fNext);
      });
      void replan(f);
    },

    changePitchRange(d, pct) {
      const s = store.get();
      const range = pct / 100;
      const r = s.decks[d].rate;
      const clamped = Math.min(1 + range, Math.max(1 - range, r));
      if (follows[d] && clamped !== r) {
        const m = follows[d]!.master;
        const f = follows[d]!;
        if (f.state === 'waiting') cancelWaitingNow(f); else clearFollow(d);
        deps.say(`${d} のピッチが幅（±${pct}%）を超えるので、${d} の自動を外しました（${m} とはずれていきます）`, true);
      } else if (clamped !== r) {
        api.changePitch(d, clamped);                  // 基準なら、相手もついていく
      }
      actions.setPitchRange(d, pct);
    },

    allowNudge(d) {
      if (!follows[d]) return true;
      deps.say(`自動の間は ${d} のナッジは使えません。手で合わせるときは「手動」に切り替えてください`, true);
      return false;
    },

    onState(s, prev) {
      for (const d of DECKS) {
        if (s.decks[d].trackId !== prev.decks[d].trackId) autoSet[d] = false;
        const f = follows[d];
        if (!f) continue;
        if (!s.decks[d].playing) { clearFollow(d); continue; }       // 相手が止まった（一時停止・取り消し・曲の終わり）
        if (!s.decks[f.master].playing) {
          clearFollow(d);
          deps.say(`${f.master} が止まったので、${d} が基準になりました（${d} のピッチはそのまま）`);
        }
      }
    },

    frame(t) {
      const s = store.get();
      const view: SyncView = { waiting: { A: null, B: null }, auto: { A: null, B: null }, answer: { A: null, B: null }, link: null, meterAuto: false };
      for (const d of DECKS) {
        const f = follows[d];
        if (!f) continue;
        if (f.state === 'waiting' && t >= f.atCtx) enter(s, f);
        const rate = s.decks[d].rate;
        view.auto[d] = autoLabel((rate - 1) * 100, f.followerBpm, rate, f.multiplier, f.master);
        if (f.state === 'waiting') {
          const g = deps.gridOf(s, f.master);
          const pos = deps.positionAt(f.master, t);
          const left = g && pos !== null ? beatsUntilBar(g, pos, f.masterBar) : null;
          view.waiting[d] = {
            line1: `${f.master} の ${masterBarText(f.masterBar)}の頭で入ります`,
            line2: left === null ? '押すと取り消し' : `あと ${left}拍・押すと取り消し`,
          };
        } else {
          view.meterAuto = true;
          if (t < f.linkUntilCtx) {
            view.link = {
              master: f.master, follower: d, masterSec: f.masterSec, followerSec: f.fromSec,
              label: `${f.master} ${masterBarText(f.masterBar)} ↔ ${d} ${followerBarText(f.followerBar)}`,
            };
          }
        }
      }
      if (mode === 'manual' && answerOn) {
        const m = masterOf(s);
        if (m !== null) {
          const d = other(m);
          if (s.decks[d].trackId && s.decks[d].status === 'ready') {
            const now = deps.audioNow();
            const gm = deps.gridOf(s, m), gd = deps.gridOf(s, d);
            const tempo = planTempo({ grid: gm, rate: s.decks[m].rate }, { grid: gd }, rangeOf(s, d));
            if (tempo.ok) {
              const head = `答え：ピッチ ${formatPitchPct(tempo.pitchPct)}（${fmtBpm(tempo.followerBpm)} → ${fmtBpm(tempo.followerBpm * tempo.rate)} BPM）`;
              if (s.decks[d].playing) view.answer[d] = head;
              else {
                // 基準の小節は、相手の開始位置に依らない（cueSec は計画の形のためだけ）
                const entry = planEntry({ grid: gm, posAt: (x) => deps.positionAt(m, x), rate: s.decks[m].rate, durationSec: deps.durationOf(s, m) },
                  { grid: gd, cueSec: 0 }, now, entryLead);
                view.answer[d] = entry.ok ? `${head}、${m} の ${masterBarText(entry.masterBar)}の頭で入れる` : head;
              }
            } else {
              view.answer[d] = `答え：${describe({ kind: 'tempo-failed', master: m, follower: d, plan: tempo })}`;
            }
          }
        }
      }
      return view;
    },

    noteHistory(history, bothPlaying) {
      if (mode !== 'manual' || !bothPlaying) { manualOk = false; return; }
      const last = history.slice(-MANUAL_OK_BEATS);
      const ok = last.length === MANUAL_OK_BEATS
        && last.every((p, i) => Math.abs(p.ms) <= MANUAL_OK_MS && (i === 0 || p.beat === last[i - 1]!.beat + 1));
      if (ok && !manualOk) deps.say(`合いました：ずれ ±${MANUAL_OK_MS}ms 以内を ${MANUAL_OK_BEATS}拍保っています。自動と同じことを手でできました`);
      manualOk = ok;
    },
  };
  return api;
}
