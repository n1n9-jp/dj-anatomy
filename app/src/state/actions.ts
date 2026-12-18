// 操作（読み込み・再生・ピッチ…）。S-0。
// 各操作は ①AppState を更新（1操作＝通知1回） ②SetEvent を記録 ③エンジン／ミキサーを呼ぶ、を行う。
// DeckEngine・Mixer・曲の読み込みは deps で注入する（テストでは偽物）。
//
// SetEvent の type と value（I-1 や O-1・振り返りが読む）:
//   load        deck, value=trackId
//   play / stop deck, value=曲内の位置（秒、入力側）
//   cue         deck, value=Cue 1 の位置（秒）
//   nudge       deck, value=-1（遅く）/ 1（速く）/ 0（離した）
//   pitch       deck, value=rate（1.0=0%）          ［連続：間引き対象］
//   pitch-range deck, value=8 | 16
//   keylock     deck, value=boolean
//   eq.low / eq.mid / eq.high  deck, value=pos(-1..1)  ［連続］
//   eq-kind     value='isolator' | 'eq'
//   fader       deck, value=0..1                      ［連続］
//   crossfader  value=0..1（0=A, 1=B）               ［連続］
import type { AppState, DeckEngine, DeckId, DeckState, EqKind, Mixer, Sec, Track } from '../types';
import type { SetEventInput, SetLog } from './setlog';
import type { Store } from './store';

/** ナッジで速度を一時的に変える量（比率）。仮の値。耳で調整する（C-1 で量と上限を決める）。 */
export const NUDGE_AMOUNT = 0.04;
const DECKS: readonly DeckId[] = ['A', 'B'];

export interface ActionDeps {
  store: Store<AppState>;
  log: SetLog;
  engines: Record<DeckId, DeckEngine>;
  mixer: Mixer;
  /** File → Track と AudioBuffer。I-1 が `(f) => loadTrack(f, clock)` を渡す */
  loadTrack(file: File): Promise<{ track: Track; buffer: AudioBuffer }>;
  /** AudioContext の時刻（ctx.currentTime）。停止位置の問い合わせに使う */
  audioNow(): Sec;
  nudgeAmount?: number;
  /** エンジンの非同期呼び出しが失敗したとき。既定は console.error */
  onError?(error: unknown, context: string): void;
}

export type LoadResult = 'loaded' | 'stale' | 'error';

export interface Actions {
  /** 読み込み。同じデッキに次の読み込みが来たら、古い方は 'stale' で終わり何も反映しない。 */
  loadFile(deck: DeckId, file: File): Promise<LoadResult>;
  setPlaying(deck: DeckId, playing: boolean): void;
  togglePlaying(deck: DeckId): void;
  /** Cue 1 への頭出し。再生中ならそこへ飛んで再生を続け、停止中ならそこに待機する（次の再生がそこから）。 */
  cue(deck: DeckId): void;
  /** ナッジ。dir=-1 遅く／1 速く。押している間だけ。再生中のみ。 */
  nudgeStart(deck: DeckId, dir: -1 | 1): void;
  nudgeEnd(deck: DeckId): void;
  /** rate は 1.0＝0%。ピッチ幅の範囲に丸める。すぐ反映（at なし）。 */
  setPitch(deck: DeckId, rate: number): void;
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

/** Cue 1 の位置（デコード後の秒）。グリッドがあれば1小節目の拍、なければタグの Cue 1、どちらもなければ 0。 */
export function cuePositionOf(track: Track): Sec {
  const g = track.grid;
  if (g && g.beats.length > g.downbeatIndex && g.downbeatIndex >= 0) return g.beats[g.downbeatIndex];
  const c = track.tags?.cues[0];
  return c ? c.timeMs / 1000 : 0;
}

export function createActions(deps: ActionDeps): Actions {
  const { store, log, engines, mixer } = deps;
  const nudgeAmount = deps.nudgeAmount ?? NUDGE_AMOUNT;
  const onError = deps.onError ?? ((e, ctx) => console.error(`[actions] ${ctx}`, e));

  // 状態の set.events を、ログの配列（追記専用・共有）に揃える
  store.set((s) => ({ ...s, set: { ...s.set, startedAt: log.startedAt, events: log.events() } }));

  const generation: Record<DeckId, number> = { A: 0, B: 0 };
  const parked: Record<DeckId, Sec> = { A: 0, B: 0 };         // 停止中・待機中の位置
  const nudging: Record<DeckId, -1 | 0 | 1> = { A: 0, B: 0 };
  const engineQueue: Record<DeckId, Promise<boolean>> = { A: Promise.resolve(true), B: Promise.resolve(true) };
  const inflight = new Set<Promise<unknown>>();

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

  function setPlaying(d: DeckId, playing: boolean): void {
    const st = deckOf(d);
    if (st.status !== 'ready' || st.playing === playing) return;
    if (playing) {
      const from = parked[d];
      commit({ type: 'play', deck: d, value: from }, (s) => patchDeck(s, d, { playing: true }));
      void fire(`start ${d}`, () => engines[d].start(from)).then((ok) => {
        if (!ok && deckOf(d).playing) {      // 開始に失敗したら再生中のままにしない
          commit(null, (s) => patchDeck(s, d, { playing: false }));
        }
      });
    } else {
      endNudge(d);
      const t = deps.audioNow();
      const pos = engines[d].positionAt(t) ?? parked[d];
      parked[d] = pos;
      commit({ type: 'stop', deck: d, value: pos }, (s) => patchDeck(s, d, { playing: false }));
      void fire(`stop ${d}`, () => engines[d].stop(t));
    }
  }

  function applyKeylock(d: DeckId, on: boolean): void {
    void fire(`setKeylock ${d}`, () => engines[d].setKeylock(on));
  }

  const actions: Actions = {
    async loadFile(d, file) {
      const gen = ++generation[d];
      const wasPlaying = deckOf(d).playing;
      if (wasPlaying) setPlaying(d, false);           // 再生中のデッキに読み込むと、まず止める
      endNudge(d);
      commit(null, (s) => patchDeck(s, d, { trackId: null, status: 'loading', error: undefined, playing: false }));
      const isCurrent = () => generation[d] === gen;
      try {
        const { track, buffer } = await deps.loadTrack(file);
        if (!isCurrent()) return 'stale';                // 古い方は捨てる（buffer は参照を手放すだけ）
        // エンジンの load を1本ずつ順番に。順番待ちの間に古くなったものは呼ばない
        let skipped = false;
        const ok = await (engineQueue[d] = engineQueue[d].then(async () => {
          if (!isCurrent()) { skipped = true; return true; }
          return fire(`load ${d}`, () => engines[d].load(buffer));
        }));
        if (skipped || !isCurrent()) return 'stale';
        if (!ok) throw new Error('engine.load failed');
        parked[d] = cuePositionOf(track);
        const st = deckOf(d);
        commit({ type: 'load', deck: d, value: track.id }, (s) => ({
          ...patchDeck(s, d, { trackId: track.id, status: 'ready', error: undefined, playing: false }),
          tracks: { ...s.tracks, [track.id]: track },
        }));
        // 新しいバッファに、デッキの今の速度・キーロックを反映
        void fire(`setRate ${d}`, () => engines[d].setRate(st.rate));
        applyKeylock(d, st.keylock);
        return 'loaded';
      } catch (e) {
        if (!isCurrent()) return 'stale';
        const message = e instanceof Error ? e.message : String(e);
        commit(null, (s) => patchDeck(s, d, { trackId: null, status: 'error', error: message, playing: false }));
        void fire(`unload ${d}`, () => engines[d].unload());
        return 'error';
      }
    },

    setPlaying,
    togglePlaying(d) { setPlaying(d, !deckOf(d).playing); },

    cue(d) {
      const st = deckOf(d);
      const track = st.trackId ? store.get().tracks[st.trackId] : undefined;
      if (st.status !== 'ready' || !track) return;
      const pos = cuePositionOf(track);
      parked[d] = pos;
      commit({ type: 'cue', deck: d, value: pos }, (s) => s);
      if (st.playing) void fire(`start ${d}`, () => engines[d].start(pos));   // at 省略＝now+0.1 以上（K8）
    },

    nudgeStart(d, dir) {
      if (!deckOf(d).playing || nudging[d] === dir) return;
      nudging[d] = dir;
      commit({ type: 'nudge', deck: d, value: dir }, (s) => s);
      void fire(`setRate ${d}`, () => engines[d].setRate(effectiveRate(d)));
    },
    nudgeEnd(d) { endNudge(d); },

    setPitch(d, rate) {
      if (!Number.isFinite(rate)) return;
      const range = deckOf(d).pitchRangePct / 100;
      const r = clamp(rate, 1 - range, 1 + range);
      if (r === deckOf(d).rate) return;
      if (!commit({ type: 'pitch', deck: d, value: r }, (s) => patchDeck(s, d, { rate: r }))) return;
      void fire(`setRate ${d}`, () => engines[d].setRate(effectiveRate(d)));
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
