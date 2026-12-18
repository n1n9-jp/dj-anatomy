// 操作（読み込み・再生・ピッチ…）。S-0。
// 各操作は ①AppState を更新（1操作＝通知1回） ②SetEvent を記録 ③エンジン／ミキサーを呼ぶ、を行う。
// DeckEngine・Mixer・曲の読み込みは deps で注入する（テストでは偽物）。
//
// SetEvent の type と value（I-1 や O-1・振り返りが読む）:
//   load        deck, value=trackId
//   play / stop deck, value=曲内の位置（秒、入力側）。曲の終わりで止まったときの stop は曲の長さ
//   cue         deck, value=Cue 1 の位置（秒）
//   nudge       deck, value=-1（遅く）/ 1（速く）/ 0（離した）
//   pitch       deck, value=rate（1.0=0%）          ［連続：間引き対象］
//   pitch-range deck, value=8 | 16
//   keylock     deck, value=boolean
//   eq.low / eq.mid / eq.high  deck, value=pos(-1..1)  ［連続］
//   eq-kind     value='isolator' | 'eq'
//   fader       deck, value=0..1                      ［連続］
//   crossfader  value=0..1（0=A, 1=B）               ［連続］
import type { AppState, DeckEngine, DeckId, DeckState, EqKind, MikCue, Mixer, Sec, Track, TrackAnalysis } from '../types';
import type { SetEventInput, SetLog } from './setlog';
import type { Store } from './store';

/** ナッジで速度を一時的に変える量（比率）。仮の値。耳で調整する（C-1 で量と上限を決める）。 */
export const NUDGE_AMOUNT = 0.04;
const DECKS: readonly DeckId[] = ['A', 'B'];

/**
 * actions が使うエンジン。DeckEngine に、止める時刻と、その時刻の位置を聞く口を足したもの（audio/deck.ts の Deck が満たす）。
 * 一時停止の待機位置は、エンジンが実際に止まる時刻の位置にする（actions の見積もりを使うと、止まるまでに鳴った分を再開でもう一度鳴らす）。
 */
export interface ActionEngine extends DeckEngine {
  /** いま stop(at) を呼んだら止まる時刻（同期） */
  stopTimeFor(at?: Sec): Sec;
  /** 止まっていても位置を返す（エンジンの予定の表から）。予約がなければ null */
  heldPositionAt(t: Sec): Sec | null;
}

export interface ActionDeps {
  store: Store<AppState>;
  log: SetLog;
  engines: Record<DeckId, ActionEngine>;
  mixer: Mixer;
  /**
   * File → Track と AudioBuffer。I-1 が `(f, o) => loadTrack(f, clock, o)` を渡す（T-3 がこの形で作る）。
   * 解析（analysis）は待たない：返った時点で音を出せる。解析が終わったら analysis が解決する（失敗・中止は null か reject）。
   * 世代が古くなったら actions が cancel() を呼んで結果を捨てる。isCurrent() が false になったら途中でやめてよい。
   * deck は、この読み込みがどのデッキ向けか（解析の進み具合をデッキに出すのに使う。File では引けない：同じ File を両方に落とせる）。
   */
  loadTrack(file: File, opts: { deck: DeckId; isCurrent(): boolean }): Promise<LoadedTrack>;
  /** AudioContext の時刻（ctx.currentTime）。止める時刻の起点に使う */
  audioNow(): Sec;
  nudgeAmount?: number;
  /** エンジンの非同期呼び出しが失敗したとき。既定は console.error */
  onError?(error: unknown, context: string): void;
}

export interface LoadedTrack {
  track: Track;
  buffer: AudioBuffer;
  analysis: Promise<TrackAnalysis | null>;
  cancel(): void;
}

export type LoadResult = 'loaded' | 'stale' | 'error';

export interface Actions {
  /**
   * 読み込み。順序：loading → そのデッキのエンジン呼び出しの順番待ちで unload → loadTrack → engine.load → ready。
   * 解析は ready のあとに届き、tracks[trackId].analysis に入る（status は 'analyzing' にしない）。
   * 同じデッキに次の読み込みが来たら、古い方は 'stale' で終わり何も反映しない（cancel() も呼ぶ）。
   */
  loadFile(deck: DeckId, file: File): Promise<LoadResult>;
  /** 解析の結果待ちか（ready のあと analysis が解決するまで true）。変わるときは状態の通知も出る。 */
  analysisPending(deck: DeckId): boolean;
  /**
   * 再生。fromSec 省略＝待機位置から。atCtx 省略＝エンジン任せ（now+LEAD_START＝0.15秒 以上）。
   * 待機位置・playing・play イベントを更新して engine.start(fromSec ?? 待機位置, atCtx)。
   * すでに再生中なら、fromSec があるときだけ飛んで再生を続ける（なければ何もしない）。
   */
  play(deck: DeckId, fromSec?: Sec, atCtx?: Sec): void;
  setPlaying(deck: DeckId, playing: boolean): void;
  /**
   * 曲の終わりの検知用（I-1 が rAF から呼ぶ）。再生中で positionSec が曲の長さ以上なら止めて true。
   * 停止イベントの位置は曲の長さ、待機位置は Cue 1（次の再生が頭から始まる）。
   */
  endIfFinished(deck: DeckId, positionSec: Sec): boolean;
  togglePlaying(deck: DeckId): void;
  /** Cue 1 への頭出し。再生中ならそこへ飛んで再生を続け、停止中ならそこに待機する（次の再生がそこから）。 */
  cue(deck: DeckId): void;
  /** ナッジ。dir=-1 遅く／1 速く。押している間だけ。再生中のみ。 */
  nudgeStart(deck: DeckId, dir: -1 | 1): void;
  nudgeEnd(deck: DeckId): void;
  /**
   * rate は 1.0＝0%。ピッチ幅の範囲に丸める。opts.at なし＝すぐ反映（つまみ）。
   * opts.at（ctx 時刻）＝その時刻に予約（自動合わせで、基準と相手の速さを同じ時刻に変える。エンジンが now+LEAD_CHANGE 以上に遅らせる）。
   */
  setPitch(deck: DeckId, rate: number, opts?: { at?: Sec }): void;
  /**
   * 予約しただけでまだ鳴っていない再生（自動合わせの「小節の頭で入る」待ち）を取り消す。止めて、待機位置を parkAt にする。
   * stop イベントの値も parkAt（鳴っていないので、止まった位置＝始める前の位置）。
   */
  cancelPlay(deck: DeckId, parkAt: Sec): void;
  /**
   * 予約しただけでまだ鳴っていない再生の、開始の時刻と位置を入れ替える（自動合わせの待ちのあいだに基準の速さが変わったとき）。
   * エンジンの先の予約をいったん止めてから、新しい時刻に予約し直す（後ろへずらしても古い予約が残らない）。イベントは記録しない。
   */
  reschedulePlay(deck: DeckId, fromSec: Sec, atCtx: Sec): void;
  /** 幅を狭めて今の rate が範囲外なら、範囲内に丸める。 */
  setPitchRange(deck: DeckId, pct: 8 | 16): void;
  setKeylock(deck: DeckId, on: boolean): void;
  setEq(deck: DeckId, band: 0 | 1 | 2, pos: number): void;
  setEqKind(kind: EqKind): void;
  setFader(deck: DeckId, v: number): void;
  setCrossfader(x: number): void;
  /** 待機中／停止中の曲内位置（次の再生の開始位置）。曲がなければ null。 */
  parkedPosition(deck: DeckId): Sec | null;
  /** 状態をエンジン・ミキサーへ一括で反映（起動時用。イベントは記録しない）。 */
  syncAll(): void;
  /** 飛ばしたエンジンの非同期呼び出しがすべて終わるまで待つ（テスト・終了処理用）。 */
  idle(): Promise<void>;
}

export function createInitialState(opts: { setId?: string; startedAt?: number } = {}): AppState {
  const deck = (): DeckState => ({ trackId: null, status: 'empty', playing: false, rate: 1, pitchRangePct: 8, keylock: false });
  const id = opts.setId ?? (globalThis.crypto?.randomUUID?.() ?? `set-${Date.now().toString(36)}`);
  return {
    decks: { A: deck(), B: deck() },
    mixer: { eq: { A: [0, 0, 0], B: [0, 0, 0] }, eqKind: 'isolator', fader: { A: 1, B: 1 }, xf: 0.5 },
    tracks: {},
    set: { id, startedAt: opts.startedAt ?? Date.now(), events: [] },
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const EQ_NAMES = ['eq.low', 'eq.mid', 'eq.high'] as const;

/** Cue 1：名前が「Cue 1」の（大文字小文字・空白・ゼロ埋めは問わない）キュー。なければ配列の先頭。 */
function cue1Of(cues: MikCue[]): MikCue | null {
  return cues.find((c) => /^\s*cue\s*0*1\s*$/i.test(c.name)) ?? cues[0] ?? null;
}

/**
 * Cue 1 の位置（デコード後の秒、0 未満は 0）。
 * タグの Cue 1 の時刻 → なければグリッドの beats[downbeatIndex] → どちらもなければ 0。
 */
export function cuePositionOf(track: Track): Sec {
  const c = cue1Of(track.tags?.cues ?? []);
  if (c && Number.isFinite(c.timeMs)) return Math.max(0, c.timeMs / 1000);
  const g = track.grid;
  if (g && g.downbeatIndex >= 0 && g.beats.length > g.downbeatIndex) return Math.max(0, g.beats[g.downbeatIndex]!);
  return 0;
}

export function createActions(deps: ActionDeps): Actions {
  const { store, log, engines, mixer } = deps;
  const nudgeAmount = deps.nudgeAmount ?? NUDGE_AMOUNT;
  const onError = deps.onError ?? ((e, ctx) => console.error(`[actions] ${ctx}`, e));

  // 状態の set.events を、ログの配列（追記専用・共有）に揃える
  store.set((s) => ({ ...s, set: { ...s.set, startedAt: log.startedAt, events: log.events() } }));

  const generation: Record<DeckId, number> = { A: 0, B: 0 };
  const parked: Record<DeckId, Sec> = { A: 0, B: 0 };         // 停止中・待機中の位置
  const parkGen: Record<DeckId, number> = { A: 0, B: 0 };      // 待機位置を書き換えた回数（止めたあとの補正が古くないか）
  const park = (d: DeckId, v: Sec) => { parked[d] = v; parkGen[d]++; };
  const nudging: Record<DeckId, -1 | 0 | 1> = { A: 0, B: 0 };
  const engineQueue: Record<DeckId, Promise<boolean>> = { A: Promise.resolve(true), B: Promise.resolve(true) };
  const inflight = new Set<Promise<unknown>>();
  /** ready になった曲の解析の取り消し口。次の読み込みの始めに cancel() する。 */
  const active: Record<DeckId, { trackId: string; cancel(): void } | null> = { A: null, B: null };
  const analysisWaiting: Record<DeckId, boolean> = { A: false, B: false };

  /** エンジンの非同期呼び出し。待たずに進み、失敗は onError へ。 */
  function fire(context: string, fn: () => Promise<void>): Promise<boolean> {
    let p: Promise<boolean>;
    try {
      p = fn().then(() => true, (e) => { onError(e, context); return false; });
    } catch (e) {
      onError(e, context);
      p = Promise.resolve(false);
    }
    inflight.add(p);
    void p.finally(() => inflight.delete(p));
    return p;
  }

  const deckOf = (d: DeckId) => store.get().decks[d];

  /** 更新と記録を1回の通知で行う。値が変わっていない連続操作（skipped）なら false。 */
  function commit(ev: SetEventInput | null, update: (s: AppState) => AppState): boolean {
    let ok = true;
    store.batch(() => {
      const r = ev ? log.record(ev) : null;
      if (r === 'skipped') { ok = false; return; }
      store.set((s) => {
        const next = update(s);
        // events は同じ配列（追記）なので、変わったことは set の参照を新しくして知らせる
        return r ? { ...next, set: { ...next.set } } : next;
      });
    });
    return ok;
  }

  const patchDeck = (s: AppState, d: DeckId, p: Partial<DeckState>): AppState =>
    ({ ...s, decks: { ...s.decks, [d]: { ...s.decks[d], ...p } } });

  function effectiveRate(d: DeckId): number {
    return deckOf(d).rate * (1 + nudging[d] * nudgeAmount);
  }

  function endNudge(d: DeckId): void {
    if (nudging[d] === 0) return;
    nudging[d] = 0;
    commit({ type: 'nudge', deck: d, value: 0 }, (s) => s);
    void fire(`setRate ${d}`, () => engines[d].setRate(effectiveRate(d)));
  }

  function play(d: DeckId, fromSec?: Sec, atCtx?: Sec): void {
    const st = deckOf(d);
    if (st.status !== 'ready') return;
    const explicit = fromSec !== undefined && Number.isFinite(fromSec);
    if (st.playing && !explicit) return;
    const from = explicit ? Math.max(0, fromSec) : parked[d];
    const wasPlaying = st.playing;
    park(d, from);
    commit({ type: 'play', deck: d, value: from }, (s) => patchDeck(s, d, { playing: true }));
    void fire(`start ${d}`, () => engines[d].start(from, atCtx)).then((ok) => {
      if (!ok && !wasPlaying && deckOf(d).playing) {      // 開始に失敗したら再生中のままにしない
        commit(null, (s) => patchDeck(s, d, { playing: false }));
      }
    });
  }

  /**
   * 止める。エンジンが止まる時刻 T を先に決め、T の位置（エンジンの表から）を待機位置と stop イベントの値にする。
   * stop が終わったら、エンジンの表の T の位置で待機位置を確かめ直す（止める前に送ったナッジの解除などで少し変わりうる）。
   * pos を渡すと、エンジンに聞かずその位置で止めたことにする（曲の終わり用）。
   */
  function stopDeck(d: DeckId, pos?: Sec, parkAt?: Sec): void {
    endNudge(d);
    const eng = engines[d];
    const T = eng.stopTimeFor(deps.audioNow());
    const at = pos ?? eng.heldPositionAt(T) ?? parked[d];
    park(d, parkAt ?? at);
    const gen = parkGen[d];
    commit({ type: 'stop', deck: d, value: at }, (s) => patchDeck(s, d, { playing: false }));
    void fire(`stop ${d}`, () => eng.stop(T)).then((ok) => {
      if (!ok || pos !== undefined || parkAt !== undefined || parkGen[d] !== gen) return;
      const held = eng.heldPositionAt(T);
      if (held !== null) parked[d] = held;
    });
  }

  function setPlaying(d: DeckId, playing: boolean): void {
    const st = deckOf(d);
    if (st.status !== 'ready' || st.playing === playing) return;
    if (playing) play(d);
    else stopDeck(d);
  }

  function endIfFinished(d: DeckId, positionSec: Sec): boolean {
    const st = deckOf(d);
    const track = st.trackId ? store.get().tracks[st.trackId] : undefined;
    if (st.status !== 'ready' || !st.playing || !track || !Number.isFinite(positionSec)) return false;
    const dur = track.meta.durationSec;
    if (!(dur > 0) || positionSec < dur) return false;
    stopDeck(d, dur, cuePositionOf(track));
    return true;
  }

  function applyKeylock(d: DeckId, on: boolean): void {
    void fire(`setKeylock ${d}`, () => engines[d].setKeylock(on));
  }

  function safeCancel(cancel: () => void, d: DeckId): void {
    try { cancel(); } catch (e) { onError(e, `cancel ${d}`); }
  }

  /** 解析の結果を後から入れる。世代か trackId が古ければ捨てる。終わったら（失敗でも）通知を出す。 */
  function watchAnalysis(d: DeckId, gen: number, trackId: string, p: Promise<TrackAnalysis | null>): void {
    const settle = (analysis: TrackAnalysis | null) => {
      if (generation[d] !== gen || deckOf(d).trackId !== trackId) return;   // 古い結果は捨てる
      analysisWaiting[d] = false;
      commit(null, (s) => {
        const t = s.tracks[trackId];
        return analysis && t ? { ...s, tracks: { ...s.tracks, [trackId]: { ...t, analysis } } } : { ...s };
      });
    };
    void Promise.resolve(p).then(settle, (e) => {
      if (generation[d] === gen) onError(e, `analysis ${d}`);
      settle(null);
    });
  }

  const actions: Actions = {
    async loadFile(d, file) {
      const gen = ++generation[d];
      const isCurrent = () => generation[d] === gen;
      // 前の曲の解析を止める（結果は actions 側でも世代で捨てる）
      const prev = active[d];
      active[d] = null;
      analysisWaiting[d] = false;
      if (prev) safeCancel(prev.cancel, d);
      if (deckOf(d).playing) setPlaying(d, false);    // 再生中のデッキに読み込むと、まず止める
      endNudge(d);
      commit(null, (s) => patchDeck(s, d, { trackId: null, status: 'loading', error: undefined, playing: false }));
      let loaded: LoadedTrack | null = null;
      const dropLoaded = () => { if (loaded) { safeCancel(loaded.cancel, d); loaded = null; } };
      try {
        // 古い曲を手放してからデコードに入る（メモリのピークを下げる。docs/specs/memory.md）。順番待ちを通す
        let skipped = false;
        const unloaded = await (engineQueue[d] = engineQueue[d].then(async () => {
          if (!isCurrent()) { skipped = true; return true; }
          return fire(`unload ${d}`, () => engines[d].unload());
        }));
        if (skipped || !isCurrent()) return 'stale';
        if (!unloaded) throw new Error('engine.unload failed');
        loaded = await deps.loadTrack(file, { deck: d, isCurrent });
        if (!isCurrent()) { dropLoaded(); return 'stale'; }
        const { track, buffer } = loaded;
        // エンジンの load を1本ずつ順番に。順番待ちの間に古くなったものは呼ばない
        skipped = false;
        const ok = await (engineQueue[d] = engineQueue[d].then(async () => {
          if (!isCurrent()) { skipped = true; return true; }
          return fire(`load ${d}`, () => engines[d].load(buffer));
        }));
        if (skipped || !isCurrent()) { dropLoaded(); return 'stale'; }
        if (!ok) throw new Error('engine.load failed');
        park(d, cuePositionOf(track));
        const st = deckOf(d);
        active[d] = { trackId: track.id, cancel: loaded.cancel };
        analysisWaiting[d] = true;
        commit({ type: 'load', deck: d, value: track.id }, (s) => ({
          ...patchDeck(s, d, { trackId: track.id, status: 'ready', error: undefined, playing: false }),
          tracks: { ...s.tracks, [track.id]: track },
        }));
        // 新しいバッファに、デッキの今の速度・キーロックを反映
        void fire(`setRate ${d}`, () => engines[d].setRate(st.rate));
        applyKeylock(d, st.keylock);
        watchAnalysis(d, gen, track.id, loaded.analysis);
        return 'loaded';
      } catch (e) {
        dropLoaded();
        if (!isCurrent()) return 'stale';
        const message = e instanceof Error ? e.message : String(e);
        commit(null, (s) => patchDeck(s, d, { trackId: null, status: 'error', error: message, playing: false }));
        void fire(`unload ${d}`, () => engines[d].unload());
        return 'error';
      }
    },

    analysisPending(d) { return analysisWaiting[d]; },

    play,
    setPlaying,
    endIfFinished,
    togglePlaying(d) { setPlaying(d, !deckOf(d).playing); },

    cue(d) {
      const st = deckOf(d);
      const track = st.trackId ? store.get().tracks[st.trackId] : undefined;
      if (st.status !== 'ready' || !track) return;
      const pos = cuePositionOf(track);
      park(d, pos);
      commit({ type: 'cue', deck: d, value: pos }, (s) => s);
      if (st.playing) void fire(`start ${d}`, () => engines[d].start(pos));   // at 省略＝now+LEAD_START 以上（K8）
    },

    nudgeStart(d, dir) {
      if (!deckOf(d).playing || nudging[d] === dir) return;
      nudging[d] = dir;
      commit({ type: 'nudge', deck: d, value: dir }, (s) => s);
      void fire(`setRate ${d}`, () => engines[d].setRate(effectiveRate(d)));
    },
    nudgeEnd(d) { endNudge(d); },

    setPitch(d, rate, opts) {
      if (!Number.isFinite(rate)) return;
      const range = deckOf(d).pitchRangePct / 100;
      const r = clamp(rate, 1 - range, 1 + range);
      if (r === deckOf(d).rate) return;
      if (!commit({ type: 'pitch', deck: d, value: r }, (s) => patchDeck(s, d, { rate: r }))) return;
      const at = opts?.at;
      void fire(`setRate ${d}`, () => engines[d].setRate(effectiveRate(d), at !== undefined && Number.isFinite(at) ? { at } : undefined));
    },

    cancelPlay(d, parkAt) {
      const st = deckOf(d);
      if (st.status !== 'ready' || !st.playing || !Number.isFinite(parkAt)) return;
      stopDeck(d, parkAt, parkAt);
    },

    reschedulePlay(d, fromSec, atCtx) {
      const st = deckOf(d);
      if (st.status !== 'ready' || !st.playing || !Number.isFinite(fromSec) || !Number.isFinite(atCtx)) return;
      const eng = engines[d];
      const from = Math.max(0, fromSec);
      park(d, from);
      void fire(`stop ${d}`, () => eng.stop(eng.stopTimeFor(deps.audioNow())));
      void fire(`start ${d}`, () => eng.start(from, atCtx));
    },

    setPitchRange(d, pct) {
      const st = deckOf(d);
      if (st.pitchRangePct === pct) return;
      const range = pct / 100;
      const r = clamp(st.rate, 1 - range, 1 + range);
      store.batch(() => {
        commit({ type: 'pitch-range', deck: d, value: pct }, (s) => patchDeck(s, d, { pitchRangePct: pct }));
        if (r !== st.rate) actions.setPitch(d, r);
      });
    },

    setKeylock(d, on) {
      if (deckOf(d).keylock === on) return;
      commit({ type: 'keylock', deck: d, value: on }, (s) => patchDeck(s, d, { keylock: on }));
      applyKeylock(d, on);
    },

    setEq(d, band, pos) {
      if (!Number.isFinite(pos)) return;
      const p = clamp(pos, -1, 1);
      if (store.get().mixer.eq[d][band] === p) return;
      const ok = commit({ type: EQ_NAMES[band], deck: d, value: p }, (s) => {
        const eq = [...s.mixer.eq[d]] as [number, number, number];
        eq[band] = p;
        return { ...s, mixer: { ...s.mixer, eq: { ...s.mixer.eq, [d]: eq } } };
      });
      if (ok) mixer.channels[d].setEq(band, p);
    },

    setEqKind(kind) {
      if (store.get().mixer.eqKind === kind) return;
      commit({ type: 'eq-kind', value: kind }, (s) => ({ ...s, mixer: { ...s.mixer, eqKind: kind } }));
      for (const d of DECKS) mixer.channels[d].setEqKind(kind);
    },

    setFader(d, v) {
      if (!Number.isFinite(v)) return;
      const f = clamp(v, 0, 1);
      if (store.get().mixer.fader[d] === f) return;
      const ok = commit({ type: 'fader', deck: d, value: f }, (s) =>
        ({ ...s, mixer: { ...s.mixer, fader: { ...s.mixer.fader, [d]: f } } }));
      if (ok) mixer.channels[d].setFader(f);
    },

    setCrossfader(x) {
      if (!Number.isFinite(x)) return;
      const v = clamp(x, 0, 1);
      if (store.get().mixer.xf === v) return;
      const ok = commit({ type: 'crossfader', value: v }, (s) => ({ ...s, mixer: { ...s.mixer, xf: v } }));
      if (ok) mixer.setCrossfader(v);
    },

    parkedPosition(d) { return deckOf(d).trackId ? parked[d] : null; },

    syncAll() {
      const s = store.get();
      for (const d of DECKS) {
        const m = mixer.channels[d];
        m.setEqKind(s.mixer.eqKind);
        s.mixer.eq[d].forEach((pos, band) => m.setEq(band as 0 | 1 | 2, pos));
        m.setFader(s.mixer.fader[d]);
        void fire(`setRate ${d}`, () => engines[d].setRate(effectiveRate(d)));
        applyKeylock(d, s.decks[d].keylock);
      }
      mixer.setCrossfader(s.mixer.xf);
    },

    async idle() {
      while (inflight.size > 0) await Promise.all([...inflight]);
    },
  };
  return actions;
}
