// 自動合わせ（SY-0）：速さと拍の頭を合わせる計画の、純粋な計算。docs/design.md 3.7。
// 画面・音・状態には触れない（SY-1 が main.ts と DeckEngine につなぐ）。時間はすべて秒。
//
// 約束
// - 位置（posSec・cueSec・fromSec）は曲の中の秒（デコード後）。ctx は AudioContext.currentTime の軸。
// - rate は再生速度の比（1＝0%）。ピッチ％は (rate − 1) × 100。
// - 小節番号の内部の基準は 0 始まり（downbeatIndex の小節が 0、それより前は負。plan.md 1.3）。画面に出すときだけ +1。
// - 拍は Grid.beats（8分を間引いた後）。小節は downbeatIndex から4拍ずつ。
import type { DeckId, Grid, SetEvent, Sec } from '../types';
import { beatPhase, timeOfBeat } from '../track/grid';

export type PitchRange = 0.08 | 0.16;
/** フォロワー側の BPM に掛ける倍率。フォロワー BPM × multiplier ≒ 基準側の BPM（2＝フォロワーは半分のテンポ、0.5＝倍のテンポ） */
export type Multiplier = 1 | 2 | 0.5;

const BEATS_PER_BAR = 4;
/** ピッチ幅の判定の許容（比）。±8% ちょうどを範囲内にする */
const RANGE_EPS = 1e-9;
/** 時刻・位置の比較の許容（秒）。拍の頭ちょうどが浮動小数の誤差で1小節ずれるのを防ぐ */
const EPS_SEC = 1e-6;
const MULTIPLIERS: readonly Multiplier[] = [1, 2, 0.5];

// ---------------------------------------------------------------------------
// 1. 速さ
// ---------------------------------------------------------------------------

/**
 * グリッドのテンポ（BPM、丸めない）。グリッドなしは null。
 * 間隔一定（constant）なら拍の一覧の両端から求める（タグの tempo や 8分間引き後の bpm の 0.1% 程度の差が、数十拍のあいだにずれとして積もるのを避ける）。
 * 可変なら Grid.bpm（一覧の間隔の中央値）。
 */
export function tempoOf(g: Grid | null): number | null {
  if (!g || g.source === 'none') return null;
  const b = g.beats;
  const n = b.length;
  if (g.constant && n >= 2) {
    const span = b[n - 1]! - b[0]!;
    if (span > 0) return (60 * (n - 1)) / span;
  }
  return Number.isFinite(g.bpm) && g.bpm > 0 ? g.bpm : null;
}

export type TempoPlan =
  | {
      ok: true;
      /** フォロワーに設定する rate（1＝0%） */
      rate: number;
      /** (rate − 1) × 100 */
      pitchPct: number;
      multiplier: Multiplier;
      /** 基準側のいまの実効 BPM（基準のテンポ × 基準の rate） */
      masterBpm: number;
      /** フォロワーの 0% での BPM */
      followerBpm: number;
    }
  | { ok: false; reason: 'no-grid'; missing: Array<'master' | 'follower'> }
  | {
      ok: false;
      reason: 'out-of-range';
      masterBpm: number;
      followerBpm: number;
      /** 範囲を無視したとき、ピッチの動きがいちばん小さい候補（「あと何％足りないか」の表示用） */
      nearest: { multiplier: Multiplier; pitchPct: number };
    };

/**
 * フォロワーのピッチを、基準側の実効 BPM に合わせる計画。
 * まず ×1、だめなら ×2／÷2（フォロワー BPM × multiplier）。範囲内の候補のうち |ピッチ| が最小のもの（同じなら ×1）。
 * ±16% 以下の幅なら、範囲内に入る倍率は高々1つ。
 */
export function planTempo(
  master: { grid: Grid | null; rate: number },
  follower: { grid: Grid | null },
  pitchRange: PitchRange,
): TempoPlan {
  const mt = tempoOf(master.grid);
  const ft = tempoOf(follower.grid);
  const missing: Array<'master' | 'follower'> = [];
  if (mt === null) missing.push('master');
  if (ft === null) missing.push('follower');
  if (mt === null || ft === null) return { ok: false, reason: 'no-grid', missing };

  const masterBpm = mt * master.rate;
  let best: { multiplier: Multiplier; rate: number } | null = null;
  let nearest: { multiplier: Multiplier; rate: number } | null = null;
  for (const multiplier of MULTIPLIERS) {
    const rate = masterBpm / (ft * multiplier);
    const dev = Math.abs(rate - 1);
    if (nearest === null || dev < Math.abs(nearest.rate - 1)) nearest = { multiplier, rate };
    if (dev <= pitchRange + RANGE_EPS && (best === null || dev < Math.abs(best.rate - 1))) best = { multiplier, rate };
  }
  if (best) {
    return { ok: true, rate: best.rate, pitchPct: (best.rate - 1) * 100, multiplier: best.multiplier, masterBpm, followerBpm: ft };
  }
  const n = nearest!;
  return {
    ok: false, reason: 'out-of-range', masterBpm, followerBpm: ft,
    nearest: { multiplier: n.multiplier, pitchPct: (n.rate - 1) * 100 },
  };
}

// ---------------------------------------------------------------------------
// 2. 拍の頭
// ---------------------------------------------------------------------------

export interface EntryMaster {
  grid: Grid | null;
  /** ctx 時刻での曲内の位置。止まっている・分からないなら null（DeckEngine.positionAt をそのまま渡せる） */
  posAt(ctxTime: Sec): Sec | null;
  rate: number;
  /** 曲の長さ。基準側が最後の小節の近くのとき、終わりのあとの時刻を返さないために要る */
  durationSec: Sec;
}
export interface EntryFollower {
  grid: Grid | null;
  /** CUE の位置（Cue 1 を 0 以上に丸めたもの。なければ beats[downbeatIndex]）。cuePositionOf の値 */
  cueSec: Sec;
  /** 計算には使わない（開始位置と予約時刻は rate に依らない）。計画の記録用 */
  rate?: number;
}

export type EntryPlan =
  | {
      ok: true;
      /** 基準の次の小節の頭が鳴る ctx 時刻。フォロワーの engine.start(fromSec, atCtx) の atCtx にそのまま使える */
      atCtx: Sec;
      /** フォロワーの開始位置（CUE にいちばん近い小節の頭。0 以上） */
      fromSec: Sec;
      /** 基準側の小節番号（0 始まり。画面は +1） */
      masterBar: number;
      /** フォロワー側の小節番号（0 始まり。CUE が1小節目の頭より前なら負） */
      followerBar: number;
      /** 基準側でその小節の頭にあたる曲内の位置（寄りの波形で線を結ぶ用） */
      masterSec: Sec;
      /** 計画を立てた時点（nowCtx）から小節の頭まで、基準の拍で何拍か（切り上げ。「あと 3拍」用） */
      beatsAway: number;
    }
  | { ok: false; reason: 'no-grid'; missing: Array<'master' | 'follower'> }
  | { ok: false; reason: 'master-stopped' }
  /** 基準の次の小節の頭が曲の終わり以降になる */
  | { ok: false; reason: 'master-ending' };

/** 小節 bar（0 始まり）の頭の位置（秒） */
function barHeadSec(g: Grid, bar: number): Sec {
  return timeOfBeat(g, g.downbeatIndex + bar * BEATS_PER_BAR);
}

/** posSec から小節 bar の頭まで、拍で何拍（切り上げ。頭ちょうど・過ぎていれば 0） */
export function beatsUntilBar(g: Grid, posSec: Sec, bar: number): number {
  const beats = g.downbeatIndex + bar * BEATS_PER_BAR - beatPhase(g, posSec);
  return Math.max(0, Math.ceil(beats - EPS_SEC));
}

/** posSec を含む小節の番号（頭ちょうどならその小節） */
function barContaining(g: Grid, posSec: Sec): number {
  return Math.floor((beatPhase(g, posSec) - g.downbeatIndex) / BEATS_PER_BAR);
}

/**
 * フォロワーの開始位置：cueSec にいちばん近い小節の頭（同じ距離なら前の方）。0 未満になる頭は使わず、次の小節にする。
 * 返す bar は、その頭の小節番号（CUE が1小節目より前なら負）。
 */
export function nearestBarHead(g: Grid, cueSec: Sec): { bar: number; sec: Sec } {
  const cue = Number.isFinite(cueSec) ? Math.max(0, cueSec) : 0;
  const lo = barContaining(g, cue);
  const tLo = barHeadSec(g, lo);
  const tHi = barHeadSec(g, lo + 1);
  let bar = cue - tLo <= tHi - cue ? lo : lo + 1;
  // 負の位置からは始められない
  while (barHeadSec(g, bar) < -EPS_SEC) bar++;
  return { bar, sec: Math.max(0, barHeadSec(g, bar)) };
}

/**
 * フォロワーの再生を、基準の次の小節の頭に予約する計画。
 * 基準の「次の小節の頭」は、nowCtx + minLead 以降でいちばん早いもの（ちょうど minLead 後の頭は含む）。
 * フォロワーは CUE にいちばん近い小節の頭から始める。2つの 1拍目が同時に鳴る。
 */
export function planEntry(master: EntryMaster, follower: EntryFollower, nowCtx: Sec, minLead: Sec): EntryPlan {
  const mg = master.grid;
  const fg = follower.grid;
  const missing: Array<'master' | 'follower'> = [];
  if (tempoOf(mg) === null) missing.push('master');
  if (tempoOf(fg) === null) missing.push('follower');
  if (missing.length > 0 || !mg || !fg) return { ok: false, reason: 'no-grid', missing };

  const rate = master.rate;
  if (!(rate > 0) || !Number.isFinite(rate)) return { ok: false, reason: 'master-stopped' };
  const t0 = nowCtx + minLead;
  const p0 = master.posAt(t0);
  if (p0 === null || !Number.isFinite(p0)) return { ok: false, reason: 'master-stopped' };

  // t0 以降でいちばん早い小節の頭。floor は頭が p0 以前の小節なので、足りなければ次へ
  let bar = barContaining(mg, p0);
  let headSec = 0;
  let atCtx = 0;
  for (let i = 0; i < 6; i++, bar++) {
    headSec = barHeadSec(mg, bar);
    atCtx = t0 + (headSec - p0) / rate;
    // 予約の表（速さの変更など）が一定でなくても合うように、位置を聞き直して直す
    for (let k = 0; k < 2; k++) {
      const p = master.posAt(atCtx);
      if (p === null || !Number.isFinite(p)) break;
      atCtx += (headSec - p) / rate;
    }
    if (atCtx >= t0 - EPS_SEC) break;
  }
  if (atCtx < t0 - EPS_SEC) return { ok: false, reason: 'master-stopped' };   // 位置の表がおかしい（単調でない）
  atCtx = Math.max(atCtx, t0);

  if (headSec >= master.durationSec - EPS_SEC) return { ok: false, reason: 'master-ending' };

  const now = master.posAt(nowCtx);
  const head = nearestBarHead(fg, follower.cueSec);
  return {
    ok: true,
    atCtx,
    fromSec: head.sec,
    masterBar: bar,
    followerBar: head.bar,
    masterSec: headSec,
    beatsAway: beatsUntilBar(mg, now !== null && Number.isFinite(now) ? now : p0, bar),
  };
}

// ---------------------------------------------------------------------------
// 3. ついていく
// ---------------------------------------------------------------------------

/**
 * 基準の rate が masterOldRate → masterNewRate に変わったとき、フォロワーの新しい rate（比を保つ）。
 * ピッチ幅への丸めはしない（範囲外になるかは呼ぶ側が見る）。値が不正なら followerRate をそのまま返す。
 */
export function followRate(masterOldRate: number, masterNewRate: number, followerRate: number): number {
  if (!(masterOldRate > 0) || !(masterNewRate > 0) || !Number.isFinite(masterOldRate + masterNewRate + followerRate)) return followerRate;
  return (followerRate * masterNewRate) / masterOldRate;
}

/** rate がピッチ幅（0.08／0.16）に収まるか */
export function inPitchRange(rate: number, pitchRange: PitchRange): boolean {
  return Math.abs(rate - 1) <= pitchRange + RANGE_EPS;
}

// ---------------------------------------------------------------------------
// 4. 基準の曲
// ---------------------------------------------------------------------------

export interface PlayInfo {
  playing: boolean;
  /** 再生を始めた時刻（セットの時間軸、SetEvent.t と同じ）。分からなければ null（後から始めた扱い） */
  startedAt: number | null;
}

/**
 * 基準の曲：再生中のうちいちばん先に始めた方。1つだけならそれ。なければ null。
 * 同時刻なら A。基準が止まれば、残った方が自然に新しい基準になる（状態を持たない）。
 */
export function pickMaster(decks: Record<DeckId, PlayInfo>): DeckId | null {
  const order: DeckId[] = ['A', 'B'];
  let best: DeckId | null = null;
  let bestAt = Infinity;
  for (const id of order) {
    const d = decks[id];
    if (!d.playing) continue;
    const at = d.startedAt !== null && Number.isFinite(d.startedAt) ? d.startedAt : Infinity;
    if (best === null || at < bestAt) { best = id; bestAt = at; }
  }
  return best;
}

/**
 * SetEvent の列から、各デッキの「いまの再生を始めた時刻」を求める（pickMaster の startedAt 用）。
 * play で始まり、stop まで続く。再生中の play（飛び）は始めた時刻を変えない。再生中でなければ null。
 */
export function playStarts(events: readonly SetEvent[]): Record<DeckId, number | null> {
  const out: Record<DeckId, number | null> = { A: null, B: null };
  for (const e of events) {
    if (e.deck !== 'A' && e.deck !== 'B') continue;
    if (e.type === 'play') { if (out[e.deck] === null) out[e.deck] = e.t; }
    else if (e.type === 'stop') out[e.deck] = null;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 5. 一行解説
// ---------------------------------------------------------------------------

const MINUS = '\u2212';

/** ピッチ（%）の文字。ui/deckPanel.ts の formatPct と同じ規則（小数は最大2桁、末尾の0は1桁まで削る。0 は符号なし）。state から ui を読まないので写してある */
export function formatPitchPct(pct: number): string {
  let s = Math.abs(pct).toFixed(2);
  if (s.endsWith('0')) s = s.slice(0, -1);
  if (Number(s) === 0) return `${s}%`;
  return `${pct < 0 ? MINUS : '+'}${s}%`;
}

/** 画面の小節番号（内部は 0 始まり） */
export const barNumber = (bar: number): number => bar + 1;

export type SyncDescription =
  /** 入った（または、いま合わせた）。「B のピッチを +1.59% にして、A の 17小節目の頭に合わせました」 */
  | { kind: 'synced'; master: DeckId; follower: DeckId; pitchPct: number; masterBar: number; multiplier?: Multiplier }
  /** 予約して待っている。「A の 17小節目の頭で入ります（あと 3拍）」 */
  | { kind: 'waiting'; master: DeckId; masterBar: number; beatsLeft: number }
  /** 速さの計画が立たなかった */
  | { kind: 'tempo-failed'; master: DeckId; follower: DeckId; plan: Extract<TempoPlan, { ok: false }> }
  /** 小節の頭の予約が立たなかった */
  | { kind: 'entry-failed'; master: DeckId; follower: DeckId; plan: Extract<EntryPlan, { ok: false }> };

function namesOf(missing: Array<'master' | 'follower'>, master: DeckId, follower: DeckId): string {
  const ids = missing.map((m) => (m === 'master' ? master : follower)).sort();
  return ids.join(' と ');
}

/** ヒントバーに出す一行（日本語）。数の書式は design.md 3.7 のとおり：「+1.59%」「17小節目」「あと 3拍」 */
export function describe(d: SyncDescription): string {
  switch (d.kind) {
    case 'synced': {
      let s = `${d.follower} のピッチを ${formatPitchPct(d.pitchPct)} にして、${d.master} の ${barNumber(d.masterBar)}小節目の頭に合わせました`;
      if (d.multiplier === 2) s += `（${d.follower} は ${d.master} の半分のテンポ：${d.master} の 2拍が ${d.follower} の 1拍）`;
      else if (d.multiplier === 0.5) s += `（${d.follower} は ${d.master} の倍のテンポ：${d.master} の 1拍が ${d.follower} の 2拍）`;
      return s;
    }
    case 'waiting':
      return `${d.master} の ${barNumber(d.masterBar)}小節目の頭で入ります（あと ${d.beatsLeft}拍）`;
    case 'tempo-failed':
      if (d.plan.reason === 'no-grid') {
        return `${namesOf(d.plan.missing, d.master, d.follower)} はグリッドがない曲なので、自動は使えません`;
      }
      return 'この2曲は速さが違いすぎます';
    case 'entry-failed':
      if (d.plan.reason === 'no-grid') {
        return `${namesOf(d.plan.missing, d.master, d.follower)} はグリッドがない曲なので、自動は使えません`;
      }
      if (d.plan.reason === 'master-ending') return `${d.master} が終わりに近いので、小節の頭に合わせられません`;
      return `${d.master} が止まっているので、小節の頭に合わせられません`;
  }
}
