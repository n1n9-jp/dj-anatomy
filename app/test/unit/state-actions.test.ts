import { describe, expect, it, vi } from 'vitest';
import { NUDGE_AMOUNT, createActions, createInitialState, cuePositionOf } from '../../src/state/actions';
import type { ActionEngine, Actions, LoadedTrack } from '../../src/state/actions';
import { createSetLog } from '../../src/state/setlog';
import { createStore } from '../../src/state/store';
import type { AppState, DeckEngine, DeckId, EqKind, Grid, MikCue, Mixer, MixerChannel, Track, TrackAnalysis } from '../../src/types';

// ---- 偽物 ----
function fakeEngine(id: DeckId) {
  const calls: [string, ...unknown[]][] = [];
  const e = {
    id, output: {} as AudioNode, pos: 0 as number | null, failStart: false, failLoad: false,
    held: null as null | ((t: number) => number | null),
    loadGate: null as null | Promise<void>, unloadGate: null as null | Promise<void>,
    async load(buf: AudioBuffer) { calls.push(['load', buf]); if (e.loadGate) await e.loadGate; if (e.failLoad) throw new Error('load ng'); },
    async unload() { calls.push(['unload']); if (e.unloadGate) await e.unloadGate; },
    async start(sec: number, at?: number) { calls.push(['start', sec, at]); if (e.failStart) throw new Error('start ng'); },
    async stop(at?: number) { calls.push(['stop', at]); },
    async setRate(rate: number, opts?: { at?: number }) { calls.push(['setRate', rate, opts]); },
    async setKeylock(on: boolean) { calls.push(['setKeylock', on]); },
    positionAt(t: number) { calls.push(['positionAt', t]); return e.pos; },
    rateAt() { return 1; },
    // 止める時刻は now+0.12（本物の LEAD_CHANGE と同じ）。止まる位置は held があればそれ、なければ pos
    stopTimeFor(at?: number) { calls.push(['stopTimeFor', at]); return (at ?? 0) + 0.12; },
    heldPositionAt(t: number) { calls.push(['heldPositionAt', t]); return e.held ? e.held(t) : e.pos; },
  };
  return Object.assign(e as unknown as ActionEngine, { calls, ctl: e });
}
function fakeChannel() {
  const calls: [string, ...unknown[]][] = [];
  const ch = {
    input: {} as AudioNode, analyser: {} as AnalyserNode,
    setEq: (b: number, p: number) => { calls.push(['setEq', b, p]); },
    setEqKind: (k: EqKind) => { calls.push(['setEqKind', k]); },
    setFader: (v: number) => { calls.push(['setFader', v]); },
    bandLevels: (): [number, number, number] => [0, 0, 0],
  };
  return Object.assign(ch as MixerChannel, { calls });
}

const mkTrack = (id: string, over: Partial<Track> = {}): Track => ({
  id,
  meta: { fileName: `${id}.m4a`, fileSize: 1, durationSec: 300, sampleRate: 48000, format: 'm4a', primingCheck: 'ok' },
  tags: null,
  grid: { source: 'mik', bpm: 128, beats: Float64Array.from([-0.1, 0.3, 0.77, 1.24]), constant: true, downbeatIndex: 1, halvedFrom8th: false, cueOffBeat: false },
  analysis: null, ...over,
});
const file = (name: string) => ({ name }) as unknown as File;

const analysisOf = (id = 'a'): TrackAnalysis =>
  ({ analyzer: id, waveform: { pointsPerSec: 1, low: new Float32Array(1), mid: new Float32Array(1), high: new Float32Array(1) }, bars: [], drift: null });
type Deferred = { promise: Promise<TrackAnalysis | null>; resolve(a: TrackAnalysis | null): void; reject(e: unknown): void };
const deferred = (): Deferred => {
  let resolve!: Deferred['resolve']; let reject!: Deferred['reject'];
  const promise = new Promise<TrackAnalysis | null>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};
type Helpers = ReturnType<typeof makeHelpers>;
function makeHelpers() {
  const cancels: string[] = [];
  const analyses: Record<string, Deferred> = {};
  const isCurrents: Record<string, () => boolean> = {};
  /** 解析を手動で解決できる LoadedTrack。cancel は名前を cancels に積む */
  const loaded = (track: Track, name = track.id): LoadedTrack => {
    const d = (analyses[name] = deferred());
    return { track, buffer: { name } as unknown as AudioBuffer, analysis: d.promise, cancel: () => { cancels.push(name); } };
  };
  return { cancels, analyses, isCurrents, loaded };
}
type Loader = (f: File, o: { isCurrent(): boolean }, h: Helpers) => Promise<LoadedTrack>;

function setup(opts: { loader?: Loader } = {}) {
  const store = createStore<AppState>(createInitialState({ setId: 's', startedAt: 0 }));
  let ms = 0;
  const log = createSetLog({ now: () => ms, startedAt: 123 });
  const engines = { A: fakeEngine('A'), B: fakeEngine('B') };
  const channels = { A: fakeChannel(), B: fakeChannel() };
  const xfCalls: number[] = [];
  const mixer = { channels, setCrossfader: (x: number) => xfCalls.push(x), master: {} as GainNode } as Mixer;
  let audioNow = 10;
  let offset = 0;
  const h = makeHelpers();
  const loadTrack = vi.fn((f: File, o: { deck: DeckId; isCurrent(): boolean }) => {
    h.isCurrents[f.name] = o.isCurrent;
    return opts.loader ? opts.loader(f, o, h) : Promise.resolve(h.loaded(mkTrack(f.name)));
  });
  const onError = vi.fn();
  const a: Actions = createActions({ store, log, engines, mixer, loadTrack, audioNow: () => audioNow, onError });
  const notified = vi.fn();
  store.subscribe(notified);
  return { store, log, engines, channels, xfCalls, mixer, a, loadTrack, onError, notified, h,
    at: (sec: number) => { ms = sec * 1000; }, setAudioNow: (t: number) => { audioNow = t; },
    mark: () => { offset = log.events().length; }, ev: () => log.events().slice(offset), st: () => store.get() };
}
type S = ReturnType<typeof setup>;
async function loaded(s: S, d: DeckId = 'A', name = 'x') {
  await s.a.loadFile(d, file(name));
  s.engines[d].calls.length = 0; s.notified.mockClear(); s.mark();
}
const QUERIES = ['positionAt', 'heldPositionAt', 'stopTimeFor'];
const names = (calls: [string, ...unknown[]][]) => calls.filter(([n]) => !QUERIES.includes(n as string));

describe('初期状態・結線', () => {
  it('初期状態。set.events はログの配列と同じ、startedAt はログの値', () => {
    const s = setup();
    expect(s.st().decks.A).toEqual({ trackId: null, status: 'empty', playing: false, rate: 1, pitchRangePct: 8, keylock: false });
    expect(s.st().mixer).toEqual({ eq: { A: [0, 0, 0], B: [0, 0, 0] }, eqKind: 'isolator', fader: { A: 1, B: 1 }, xf: 0.5 });
    expect(s.st().set.events).toBe(s.log.events());
    expect(s.st().set.startedAt).toBe(123);
  });

  it('syncAll は状態をエンジン・ミキサーへ流し、イベントは記録しない', async () => {
    const s = setup();
    s.a.syncAll(); await s.a.idle();
    expect(s.channels.A.calls).toContainEqual(['setFader', 1]);
    expect(s.channels.A.calls).toContainEqual(['setEqKind', 'isolator']);
    expect(s.xfCalls).toEqual([0.5]);
    expect(names(s.engines.B.calls)).toEqual([['setRate', 1, undefined], ['setKeylock', false]]);
    expect(s.ev()).toEqual([]);
  });
});

const loadNames = (calls: [string, ...unknown[]][]) =>
  names(calls).filter(([n]) => n === 'load' || n === 'unload').map(([n, b]) => (n === 'load' ? `load:${(b as { name: string }).name}` : 'unload'));
const gatedLoader = (gates: Record<string, (t: Track) => void>): Loader => (f, _o, h) =>
  new Promise((res) => { gates[f.name] = (track) => res(h.loaded(track, f.name)); });

describe('読み込み', () => {
  it('loading → ready。trackId・tracks・エンジン unload→load・Cue 1 で待機・load イベント', async () => {
    const s = setup();
    const p = s.a.loadFile('A', file('t1'));
    expect(s.st().decks.A.status).toBe('loading');
    expect(await p).toBe('loaded');
    await s.a.idle();
    expect(s.st().decks.A).toMatchObject({ trackId: 't1', status: 'ready', playing: false });
    expect(s.st().tracks.t1.id).toBe('t1');
    expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'load:t1']);
    expect(s.engines.A.calls).toContainEqual(['setRate', 1, undefined]);
    expect(s.engines.A.calls).toContainEqual(['setKeylock', false]);
    expect(s.a.parkedPosition('A')).toBe(0.3);          // タグなし → grid.beats[downbeatIndex]
    expect(s.ev()).toEqual([{ t: 0, type: 'load', deck: 'A', value: 't1' }]);
    expect(s.engines.B.calls).toEqual([]);
  });

  it('順序：loading にしてから unload を待ち、終わってから loadTrack を呼ぶ。そのあと engine.load', async () => {
    const s = setup();
    let open!: () => void;
    s.engines.A.ctl.unloadGate = new Promise<void>((r) => { open = r; });
    const p = s.a.loadFile('A', file('t1'));
    await vi.waitFor(() => expect(s.engines.A.calls).toEqual([['unload']]));
    expect(s.st().decks.A.status).toBe('loading');
    await Promise.resolve(); await Promise.resolve();
    expect(s.loadTrack).not.toHaveBeenCalled();         // unload が終わるまでデコードに入らない
    open();
    expect(await p).toBe('loaded');
    expect(s.loadTrack).toHaveBeenCalledTimes(1);
    expect(s.loadTrack.mock.calls[0][1].isCurrent()).toBe(true);
    expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'load:t1']);
  });

  it('loadTrack にはデッキ名が渡る（同じ File オブジェクトを A と B に続けて落としても取り違えない）', async () => {
    const s = setup();
    const same = file('same');
    const [ra, rb] = await Promise.all([s.a.loadFile('A', same), s.a.loadFile('B', same)]);
    expect([ra, rb]).toEqual(['loaded', 'loaded']);
    expect(s.loadTrack.mock.calls.map((c) => c[1].deck).sort()).toEqual(['A', 'B']);
  });

  it('unload はそのデッキのエンジン呼び出しの順番待ちを通る（前の load が終わるまで始まらない）', async () => {
    const s = setup();
    let open!: () => void;
    s.engines.A.ctl.loadGate = new Promise<void>((r) => { open = r; });
    const p1 = s.a.loadFile('A', file('old'));
    await vi.waitFor(() => expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'load:old']));
    s.engines.A.ctl.loadGate = null;
    const p2 = s.a.loadFile('A', file('new'));
    await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
    expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'load:old']);   // 2回目の unload はまだ
    expect(s.loadTrack).toHaveBeenCalledTimes(1);
    open();
    expect(await p1).toBe('stale');
    expect(await p2).toBe('loaded');
    expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'load:old', 'unload', 'load:new']);
    expect(s.h.cancels).toEqual(['old']);
    expect(s.st().decks.A.trackId).toBe('new');
  });

  it('unload の待ち中に次の読み込みが来たら、古い方は loadTrack を呼ばずに終わる', async () => {
    const s = setup();
    let open!: () => void;
    s.engines.A.ctl.unloadGate = new Promise<void>((r) => { open = r; });
    const p1 = s.a.loadFile('A', file('old'));
    await vi.waitFor(() => expect(s.engines.A.calls).toHaveLength(1));
    s.engines.A.ctl.unloadGate = null;
    const p2 = s.a.loadFile('A', file('new'));
    open();
    expect(await p1).toBe('stale');
    expect(await p2).toBe('loaded');
    expect(s.loadTrack.mock.calls.map((c) => c[0].name)).toEqual(['new']);
    expect(s.st().decks.A.trackId).toBe('new');
  });

  it('読み込み中に同じデッキへ別の曲が来たら、古い方は cancel して捨てる（古い方が先に終わる場合）', async () => {
    const gates: Record<string, (v: Track) => void> = {};
    const s = setup({ loader: gatedLoader(gates) });
    const p1 = s.a.loadFile('A', file('old'));
    await vi.waitFor(() => expect(gates.old).toBeDefined());
    const old = s.h.isCurrents.old;
    expect(old()).toBe(true);
    const p2 = s.a.loadFile('A', file('new'));
    expect(old()).toBe(false);                           // loadTrack へ渡した isCurrent が false になる
    await vi.waitFor(() => expect(gates.new).toBeDefined());
    gates.old(mkTrack('old'));
    expect(await p1).toBe('stale');
    expect(s.h.cancels).toEqual(['old']);
    expect(s.st().decks.A.status).toBe('loading');
    gates.new(mkTrack('new'));
    expect(await p2).toBe('loaded');
    expect(s.st().decks.A.trackId).toBe('new');
    expect(s.st().tracks.old).toBeUndefined();
    expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'unload', 'load:new']);
    expect(s.ev().filter((e) => e.type === 'load').map((e) => e.value)).toEqual(['new']);
    expect(s.h.cancels).toEqual(['old']);                // 新しい方は cancel しない
  });

  it('新しい方が先に終わっても、遅れて来た古い方は反映せず cancel する', async () => {
    const gates: Record<string, (v: Track) => void> = {};
    const s = setup({ loader: gatedLoader(gates) });
    const p1 = s.a.loadFile('A', file('old'));
    await vi.waitFor(() => expect(gates.old).toBeDefined());
    const p2 = s.a.loadFile('A', file('new'));
    await vi.waitFor(() => expect(gates.new).toBeDefined());
    gates.new(mkTrack('new'));
    expect(await p2).toBe('loaded');
    gates.old(mkTrack('old'));
    expect(await p1).toBe('stale');
    expect(s.h.cancels).toEqual(['old']);
    expect(s.st().decks.A.trackId).toBe('new');
    expect(s.engines.A.calls.filter(([n]) => n === 'load')).toHaveLength(1);
  });

  it('エンジンの load 中に次の読み込みが来たら、load は1本ずつ順番に。古い方は反映せず cancel する', async () => {
    const s = setup();
    let open!: () => void;
    s.engines.A.ctl.loadGate = new Promise<void>((r) => { open = r; });
    const p1 = s.a.loadFile('A', file('old'));
    await vi.waitFor(() => expect(s.engines.A.calls.filter(([n]) => n === 'load')).toHaveLength(1));
    s.engines.A.ctl.loadGate = null;
    const p2 = s.a.loadFile('A', file('new'));
    open();
    expect(await p1).toBe('stale');
    expect(await p2).toBe('loaded');
    expect(s.engines.A.calls.filter(([n]) => n === 'load').map((c) => (c[1] as { name: string }).name)).toEqual(['old', 'new']);
    expect(s.h.cancels).toEqual(['old']);
    expect(s.st().decks.A.trackId).toBe('new');
  });

  it('別のデッキの読み込みは互いに無関係', async () => {
    const s = setup();
    await Promise.all([s.a.loadFile('A', file('a')), s.a.loadFile('B', file('b'))]);
    expect([s.st().decks.A.trackId, s.st().decks.B.trackId]).toEqual(['a', 'b']);
    expect(s.h.cancels).toEqual([]);
  });

  it('読み込み失敗：error 状態、エンジンは unload。古いものが後で失敗しても新しい方に影響しない', async () => {
    const s = setup({ loader: async (f, _o, h) => { if (f.name === 'bad') throw new Error('decode ng'); return h.loaded(mkTrack(f.name)); } });
    expect(await s.a.loadFile('A', file('bad'))).toBe('error');
    expect(s.st().decks.A).toMatchObject({ status: 'error', error: 'decode ng', trackId: null });
    expect(s.engines.A.calls.filter(([n]) => n === 'unload')).toHaveLength(2);   // 読み込みの前と、失敗のあと
    await s.a.idle();
    expect(await s.a.loadFile('A', file('ok'))).toBe('loaded');
    expect(s.st().decks.A).toMatchObject({ status: 'ready', trackId: 'ok', error: undefined });
  });

  it('エンジンの load が失敗したら error（cancel する）', async () => {
    const s = setup();
    s.engines.A.ctl.failLoad = true;
    expect(await s.a.loadFile('A', file('x'))).toBe('error');
    expect(s.st().decks.A.status).toBe('error');
    expect(s.onError).toHaveBeenCalled();
    expect(s.h.cancels).toEqual(['x']);
  });

  it('再生中のデッキへ読み込むと、まず止める', async () => {
    const s = setup();
    await loaded(s);
    s.a.setPlaying('A', true);
    s.engines.A.ctl.pos = 5; s.at(3);
    const p = s.a.loadFile('A', file('y'));
    expect(s.st().decks.A).toMatchObject({ playing: false, status: 'loading', trackId: null });
    await p;
    expect(s.ev().map((e) => e.type)).toEqual(['play', 'stop', 'load']);
    expect(loadNames(s.engines.A.calls)).toEqual(['unload', 'load:y']);
  });

  it('速度とキーロックは新しい曲にも引き継ぐ', async () => {
    const s = setup();
    await loaded(s);
    s.a.setPitch('A', 1.05); s.a.setKeylock('A', true);
    s.engines.A.calls.length = 0;
    await s.a.loadFile('A', file('z')); await s.a.idle();
    expect(s.engines.A.calls).toContainEqual(['setRate', 1.05, undefined]);
    expect(s.engines.A.calls).toContainEqual(['setKeylock', true]);
  });

  it('cuePositionOf：タグの Cue 1 → グリッドの downbeat → 0', () => {
    expect(cuePositionOf(mkTrack('a'))).toBe(0.3);       // タグなし → グリッド
    const tags = (cues: MikCue[]) => ({ tempo: 128, beats: null, cues, key: null, energy: null, raw: {} });
    expect(cuePositionOf(mkTrack('b', { grid: null, tags: tags([{ name: 'Cue 1', timeMs: 1500 }]) }))).toBe(1.5);
    const none: Grid = { source: 'none', bpm: 0, beats: new Float64Array(0), constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false };
    expect(cuePositionOf(mkTrack('c', { grid: none, tags: null }))).toBe(0);
  });

  it('cuePositionOf：Cue 1 があればグリッドの拍ではなく Cue 1 の時刻（拍からずれていてもそのまま）', () => {
    const t = mkTrack('a', { tags: { tempo: 128, beats: null, cues: [{ name: 'Cue 1', timeMs: 410 }], key: null, energy: null, raw: {} } });
    expect(cuePositionOf(t)).toBe(0.41);                 // grid.beats[downbeatIndex] は 0.3
  });

  it('cuePositionOf：Cue 1 の名前は大文字小文字・空白・ゼロ埋めを問わず、なければ先頭のキュー', () => {
    const cues = (c: MikCue[]) => mkTrack('a', { tags: { tempo: null, beats: null, cues: c, key: null, energy: null, raw: {} } });
    expect(cuePositionOf(cues([{ name: 'Cue 2', timeMs: 9000 }, { name: ' cue 01 ', timeMs: 2000 }]))).toBe(2);
    expect(cuePositionOf(cues([{ name: 'Intro', timeMs: 3000 }, { name: 'Drop', timeMs: 9000 }]))).toBe(3);
  });

  it('cuePositionOf：Cue 1 が負なら 0。Cue 1 がなくグリッドの拍が負でも 0', () => {
    const neg = mkTrack('a', { tags: { tempo: null, beats: null, cues: [{ name: 'Cue 1', timeMs: -250 }], key: null, energy: null, raw: {} } });
    expect(cuePositionOf(neg)).toBe(0);
    const g = mkTrack('b').grid!;
    const negGrid = mkTrack('b', { grid: { ...g, downbeatIndex: 0 } });          // beats[0] = -0.1
    expect(cuePositionOf(negGrid)).toBe(0);
  });

  it('cuePositionOf：Cue 1 もグリッドもなければ 0。downbeatIndex が範囲外でも 0', () => {
    expect(cuePositionOf(mkTrack('a', { grid: null, tags: null }))).toBe(0);
    const g = mkTrack('b').grid!;
    expect(cuePositionOf(mkTrack('b', { grid: { ...g, downbeatIndex: 99 } }))).toBe(0);
    expect(cuePositionOf(mkTrack('b', { grid: { ...g, downbeatIndex: -1 } }))).toBe(0);
  });

  it('読み込みの Cue 1：待機位置は Cue 1 の時刻（グリッドではない）', async () => {
    const s = setup({ loader: async (f, _o, h) => h.loaded(mkTrack(f.name, { tags: { tempo: null, beats: null, cues: [{ name: 'Cue 1', timeMs: 5500 }], key: null, energy: null, raw: {} } })) });
    await s.a.loadFile('A', file('c'));
    expect(s.a.parkedPosition('A')).toBe(5.5);
  });
});

describe('解析の後入れ', () => {
  it('解析を待たずに ready。status は analyzing にならず、解析が届いたら tracks[trackId].analysis が入り通知が出る', async () => {
    const s = setup();
    const seen: string[] = [];
    s.store.subscribe((st) => seen.push(st.decks.A.status));
    expect(await s.a.loadFile('A', file('t1'))).toBe('loaded');
    expect(s.st().decks.A.status).toBe('ready');
    expect(s.st().tracks.t1.analysis).toBeNull();
    expect(s.a.analysisPending('A')).toBe(true);
    expect(s.engines.A.calls.some(([n]) => n === 'load')).toBe(true);   // 解析が未解決でも音は入っている
    s.notified.mockClear(); s.mark();
    const an = analysisOf('t1');
    s.h.analyses.t1.resolve(an);
    await vi.waitFor(() => expect(s.st().tracks.t1.analysis).toBe(an));
    expect(s.a.analysisPending('A')).toBe(false);
    expect(s.notified).toHaveBeenCalledTimes(1);
    expect(s.st().decks.A).toMatchObject({ status: 'ready', trackId: 't1' });
    expect(seen).not.toContain('analyzing');
    expect(s.ev()).toEqual([]);                          // 解析はイベントにならない
  });

  it('次の読み込みが始まると前の曲の解析は cancel され、あとで届いた結果は捨てる', async () => {
    const s = setup();
    await s.a.loadFile('A', file('old'));
    const p = s.a.loadFile('A', file('new'));
    expect(s.h.cancels).toEqual(['old']);
    expect(s.a.analysisPending('A')).toBe(false);
    await p;
    s.h.analyses.old.resolve(analysisOf('old'));
    await new Promise((r) => setTimeout(r, 0));
    expect(s.st().tracks.old.analysis).toBeNull();
    expect(s.st().tracks.new.analysis).toBeNull();
    expect(s.a.analysisPending('A')).toBe(true);         // 新しい曲の解析はまだ
    s.h.analyses.new.resolve(analysisOf('new'));
    await vi.waitFor(() => expect(s.st().tracks.new.analysis?.analyzer).toBe('new'));
    expect(s.st().tracks.old.analysis).toBeNull();
  });

  it('同じファイルを読み直しても、前の世代の結果は捨てる（trackId が同じでも）', async () => {
    const s = setup();
    await s.a.loadFile('A', file('same'));
    const first = s.h.analyses.same;
    await s.a.loadFile('A', file('same'));
    const second = s.h.analyses.same;
    expect(second).not.toBe(first);
    first.resolve(analysisOf('first'));
    await new Promise((r) => setTimeout(r, 0));
    expect(s.st().tracks.same.analysis).toBeNull();
    second.resolve(analysisOf('second'));
    await vi.waitFor(() => expect(s.st().tracks.same.analysis?.analyzer).toBe('second'));
  });

  it('解析が null（中止）や失敗なら analysis は null のまま。pending は戻り、失敗は onError', async () => {
    const s = setup();
    await s.a.loadFile('A', file('n'));
    s.notified.mockClear();
    s.h.analyses.n.resolve(null);
    await vi.waitFor(() => expect(s.a.analysisPending('A')).toBe(false));
    expect(s.st().tracks.n.analysis).toBeNull();
    expect(s.notified).toHaveBeenCalledTimes(1);          // 画面が「解析中」から戻れるよう通知する
    await s.a.loadFile('B', file('r'));
    s.h.analyses.r.reject(new Error('worker ng'));
    await vi.waitFor(() => expect(s.a.analysisPending('B')).toBe(false));
    expect(s.onError).toHaveBeenCalledWith(expect.any(Error), 'analysis B');
    expect(s.st().decks.B.status).toBe('ready');
  });

  it('デッキごとに独立。B の読み込みは A の解析を止めない', async () => {
    const s = setup();
    await s.a.loadFile('A', file('a')); await s.a.loadFile('B', file('b'));
    expect(s.h.cancels).toEqual([]);
    s.h.analyses.a.resolve(analysisOf('a'));
    await vi.waitFor(() => expect(s.st().tracks.a.analysis?.analyzer).toBe('a'));
    expect(s.a.analysisPending('B')).toBe(true);
  });
});

describe('再生・停止・CUE', () => {
  it('再生：待機位置から start（at は省略）、playing、play イベント', async () => {
    const s = setup(); await loaded(s);
    s.at(1.5);
    s.a.setPlaying('A', true);
    expect(s.st().decks.A.playing).toBe(true);
    expect(names(s.engines.A.calls)).toEqual([['start', 0.3, undefined]]);
    expect(s.ev()).toEqual([{ t: 1.5, type: 'play', deck: 'A', value: 0.3 }]);
    expect(s.notified).toHaveBeenCalledTimes(1);          // 1操作＝通知1回
  });

  it('停止：エンジンが止まる時刻 T を聞き、T の位置（エンジンの表）で待機して stop(T)。次の再生はそこから', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true);
    // いま（20）の位置は 42.5 だが、エンジンが止まるのは 20.12 で、そこまで鳴る（位置 42.62）
    s.engines.A.ctl.pos = 42.5; s.engines.A.ctl.held = (t) => 42.5 + (t - 20);
    s.setAudioNow(20); s.at(8);
    s.engines.A.calls.length = 0;
    s.a.setPlaying('A', false);
    expect(s.st().decks.A.playing).toBe(false);
    expect(s.engines.A.calls.map(([n, v]) => [n, typeof v === 'number' ? +v.toFixed(9) : v]))
      .toEqual([['stopTimeFor', 20], ['heldPositionAt', 20.12], ['stop', 20.12]]);
    expect(s.a.parkedPosition('A')).toBeCloseTo(42.62, 9);   // 見積もり（いまの位置 42.5）ではない
    expect(s.ev()[1]!.value).toBeCloseTo(42.62, 9);
    s.engines.A.calls.length = 0;
    s.a.togglePlaying('A');
    expect(names(s.engines.A.calls)).toEqual([['start', s.a.parkedPosition('A'), undefined]]);
  });

  it('停止：stop が終わったら、エンジンの表の T の位置で待機位置を確かめ直す（あとの再生・頭出しがあれば上書きしない）', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true);
    let base = 42.5;
    s.engines.A.ctl.held = (t) => base + (t - 20);
    s.setAudioNow(20);
    s.a.setPlaying('A', false);
    expect(s.a.parkedPosition('A')).toBeCloseTo(42.62, 9);
    base = 42.4;                                  // 止める前に送ったナッジの解除などで、表の位置が少し変わった
    await s.a.idle();
    expect(s.a.parkedPosition('A')).toBeCloseTo(42.52, 9);
    // 止めた直後に頭出し → 補正しない
    s.a.setPlaying('A', true);
    s.a.setPlaying('A', false);
    s.a.cue('A');
    base = 10;
    await s.a.idle();
    expect(s.a.parkedPosition('A')).toBe(0.3);
  });

  it('曲がない／読み込み中／すでにその状態なら何もしない', async () => {
    const s = setup();
    s.a.setPlaying('A', true);
    expect(s.st().decks.A.playing).toBe(false);
    await loaded(s);
    s.a.setPlaying('A', false);
    expect(s.engines.A.calls).toEqual([]);
    expect(s.ev()).toEqual([]);
    expect(s.notified).not.toHaveBeenCalled();
  });

  it('start が失敗したら playing を戻す', async () => {
    const s = setup(); await loaded(s);
    s.engines.A.ctl.failStart = true;
    s.a.setPlaying('A', true);
    await s.a.idle();
    expect(s.st().decks.A.playing).toBe(false);
    expect(s.onError).toHaveBeenCalled();
  });

  it('play(d, fromSec, atCtx)：その位置・時刻で start し、待機位置・playing・play イベントを一緒に更新', async () => {
    const s = setup(); await loaded(s);
    s.at(2);
    s.a.play('A', 12.5, 11.25);
    expect(names(s.engines.A.calls)).toEqual([['start', 12.5, 11.25]]);
    expect(s.st().decks.A.playing).toBe(true);
    expect(s.a.parkedPosition('A')).toBe(12.5);
    expect(s.ev()).toEqual([{ t: 2, type: 'play', deck: 'A', value: 12.5 }]);
    expect(s.notified).toHaveBeenCalledTimes(1);
  });

  it('play(d)：fromSec 省略は待機位置、atCtx 省略は undefined のまま渡す。fromSec だけでも at は undefined', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A');
    expect(names(s.engines.A.calls)).toEqual([['start', 0.3, undefined]]);
    s.a.setPlaying('A', false); s.engines.A.calls.length = 0;
    s.a.play('A', 7);
    expect(names(s.engines.A.calls)).toEqual([['start', 7, undefined]]);
  });

  it('play：atCtx だけ指定（fromSec は undefined）なら待機位置から、その時刻で', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A', undefined, 20.5);
    expect(names(s.engines.A.calls)).toEqual([['start', 0.3, 20.5]]);
  });

  it('play：停止すると位置が待機位置になり、setPlaying(true) はそこから（play と同じ経路）', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A', 30);
    s.engines.A.ctl.pos = 33; s.a.setPlaying('A', false);
    s.engines.A.calls.length = 0;
    s.a.setPlaying('A', true);
    expect(names(s.engines.A.calls)).toEqual([['start', 33, undefined]]);
  });

  it('play：再生中は fromSec なしなら何もしない。fromSec ありなら飛んで再生を続ける（play イベントを記録）', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A', 1);
    s.engines.A.calls.length = 0; s.mark(); s.notified.mockClear();
    s.a.play('A');
    expect(s.engines.A.calls).toEqual([]);
    expect(s.notified).not.toHaveBeenCalled();
    s.a.play('A', 60, 15);
    expect(names(s.engines.A.calls)).toEqual([['start', 60, 15]]);
    expect(s.ev()).toEqual([{ t: 0, type: 'play', deck: 'A', value: 60 }]);
    expect(s.st().decks.A.playing).toBe(true);
  });

  it('play：曲がない・読み込み中は何もしない。負の位置は 0、数でない位置は待機位置', async () => {
    const s = setup();
    s.a.play('A', 5);
    expect(s.engines.A.calls).toEqual([]);
    await loaded(s);
    s.a.play('A', -3);
    expect(names(s.engines.A.calls)).toEqual([['start', 0, undefined]]);
    s.a.setPlaying('A', false); s.engines.A.calls.length = 0;
    s.a.play('A', NaN);
    expect(names(s.engines.A.calls)).toEqual([['start', 0, undefined]]);   // 停止位置（pos=null → 待機位置 0）
  });

  it('play：start が失敗したら playing を戻す。再生中の飛びが失敗しても再生中のまま', async () => {
    const s = setup(); await loaded(s);
    s.engines.A.ctl.failStart = true;
    s.a.play('A', 4, 9);
    await s.a.idle();
    expect(s.st().decks.A.playing).toBe(false);
    s.engines.A.ctl.failStart = false;
    s.a.play('A', 4);
    s.engines.A.ctl.failStart = true;
    s.a.play('A', 8);
    await s.a.idle();
    expect(s.st().decks.A.playing).toBe(true);
  });

  it('曲の終わり：位置が長さ以上なら止める（stop イベントは長さ、待機位置は Cue 1、エンジンへ stop）', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A', 100);
    s.engines.A.calls.length = 0; s.mark(); s.at(9); s.setAudioNow(50);
    expect(s.a.endIfFinished('A', 299.9)).toBe(false);
    expect(s.st().decks.A.playing).toBe(true);
    expect(s.a.endIfFinished('A', 300.02)).toBe(true);
    expect(s.st().decks.A.playing).toBe(false);
    expect(names(s.engines.A.calls)).toEqual([['stop', 50.12]]);
    expect(s.ev()).toEqual([{ t: 9, type: 'stop', deck: 'A', value: 300 }]);
    expect(s.a.parkedPosition('A')).toBe(0.3);
    expect(s.a.endIfFinished('A', 301)).toBe(false);     // rAF から毎フレーム呼ばれても2回止めない
    expect(s.ev()).toHaveLength(1);
  });

  it('曲の終わり：ちょうど長さでも止める。停止中・曲なし・数でない位置は何もしない。ナッジ中なら終えてから止める', async () => {
    const s = setup();
    expect(s.a.endIfFinished('A', 999)).toBe(false);
    await loaded(s);
    expect(s.a.endIfFinished('A', 999)).toBe(false);     // 停止中
    s.a.play('A', 10);
    expect(s.a.endIfFinished('A', NaN)).toBe(false);
    s.a.nudgeStart('A', 1); s.mark();
    expect(s.a.endIfFinished('A', 300)).toBe(true);
    expect(s.ev().map((e) => [e.type, e.value])).toEqual([['nudge', 0], ['stop', 300]]);
    expect(s.st().decks.B.playing).toBe(false);
  });

  it('曲の終わりのあと、再生すると Cue 1 から', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A', 290);
    s.a.endIfFinished('A', 301);
    s.engines.A.calls.length = 0;
    s.a.togglePlaying('A');
    expect(names(s.engines.A.calls)).toEqual([['start', 0.3, undefined]]);
  });

  it('CUE（停止中）：Cue 1 で待機。エンジンは呼ばない。cue イベント', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true); s.engines.A.ctl.pos = 9; s.a.setPlaying('A', false);
    s.engines.A.calls.length = 0; s.mark();
    s.a.cue('A');
    expect(s.a.parkedPosition('A')).toBe(0.3);
    expect(s.engines.A.calls).toEqual([]);
    expect(s.ev()).toEqual([{ t: 0, type: 'cue', deck: 'A', value: 0.3 }]);
  });

  it('CUE（再生中）：Cue 1 へ start（at 省略）して再生を続ける', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true);
    s.engines.A.calls.length = 0;
    s.a.cue('A');
    expect(names(s.engines.A.calls)).toEqual([['start', 0.3, undefined]]);
    expect(s.st().decks.A.playing).toBe(true);
  });

  it('CUE：曲がなければ何もしない', () => {
    const s = setup();
    s.a.cue('B');
    expect(s.ev()).toEqual([]);
  });
});

describe('ナッジ', () => {
  it('押している間だけ速度を一時的に変え、離すと元に戻す。状態の rate は変えない', async () => {
    const s = setup(); await loaded(s);
    s.a.setPitch('A', 1.02);
    s.a.setPlaying('A', true);
    s.engines.A.calls.length = 0; s.mark(); s.notified.mockClear();
    s.a.nudgeStart('A', 1);
    expect(names(s.engines.A.calls)).toEqual([['setRate', 1.02 * (1 + NUDGE_AMOUNT), undefined]]);
    expect(s.st().decks.A.rate).toBe(1.02);
    s.a.nudgeEnd('A');
    expect(names(s.engines.A.calls)[1]).toEqual(['setRate', 1.02, undefined]);
    expect(s.ev().map((e) => [e.type, e.value])).toEqual([['nudge', 1], ['nudge', 0]]);
    expect(s.notified).toHaveBeenCalledTimes(2);
  });

  it('遅くする方向。同じ方向の連続や、押していない nudgeEnd は何もしない', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true); s.engines.A.calls.length = 0;
    s.a.nudgeStart('A', -1); s.a.nudgeStart('A', -1);
    expect(names(s.engines.A.calls)).toEqual([['setRate', 1 - NUDGE_AMOUNT, undefined]]);
    s.a.nudgeEnd('A'); s.a.nudgeEnd('A');
    expect(s.engines.A.calls.filter(([n]) => n === 'setRate')).toHaveLength(2);
  });

  it('ナッジ中にピッチを動かすと、ナッジ分を重ねた速度になる', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true);
    s.a.nudgeStart('A', 1); s.engines.A.calls.length = 0;
    s.a.setPitch('A', 1.03);
    expect(names(s.engines.A.calls)).toEqual([['setRate', 1.03 * (1 + NUDGE_AMOUNT), undefined]]);
  });

  it('停止中は効かない。ナッジ中に止めるとナッジを終えてから止める', async () => {
    const s = setup(); await loaded(s);
    s.a.nudgeStart('A', 1);
    expect(s.engines.A.calls).toEqual([]);
    s.a.setPlaying('A', true);
    s.a.nudgeStart('A', 1);
    s.engines.A.calls.length = 0; s.mark();
    s.a.setPlaying('A', false);
    expect(s.ev().map((e) => [e.type, e.deck])).toEqual([['nudge', 'A'], ['stop', 'A']]);
    expect(s.ev()[0].value).toBe(0);
    expect(s.engines.A.calls.some(([n, r]) => n === 'setRate' && r === 1)).toBe(true);
  });
});

describe('ピッチ・ピッチ幅・キーロック', () => {
  it('setPitch：状態・エンジン（at なし＝すぐ）・イベント。既定 ±8% に丸める', async () => {
    const s = setup(); await loaded(s);
    s.at(2);
    s.a.setPitch('A', 1.016);
    expect(s.st().decks.A.rate).toBe(1.016);
    expect(s.engines.A.calls).toEqual([['setRate', 1.016, undefined]]);
    expect(s.ev()).toEqual([{ t: 2, type: 'pitch', deck: 'A', value: 1.016 }]);
    s.a.setPitch('A', 1.2);
    expect(s.st().decks.A.rate).toBeCloseTo(1.08, 12);
    s.a.setPitch('A', 0.5);
    expect(s.st().decks.A.rate).toBeCloseTo(0.92, 12);
    s.a.setPitch('A', NaN);
    expect(s.st().decks.A.rate).toBeCloseTo(0.92, 12);
  });

  it('同じ値は何もしない（状態・イベント・エンジン・通知）。0%へのスナップはない', async () => {
    const s = setup(); await loaded(s);
    s.a.setPitch('A', 1.0004);
    expect(s.st().decks.A.rate).toBe(1.0004);
    s.engines.A.calls.length = 0; s.notified.mockClear();
    s.a.setPitch('A', 1.0004);
    expect(s.engines.A.calls).toEqual([]);
    expect(s.notified).not.toHaveBeenCalled();
  });

  it('ピッチは1操作につき通知1回、デッキ別', async () => {
    const s = setup(); await loaded(s);
    s.a.setPitch('A', 1.01);
    expect(s.notified).toHaveBeenCalledTimes(1);
    expect(s.st().decks.B.rate).toBe(1);
  });

  it('±16% に切り替えると広がる。狭めて範囲外なら rate も丸める（イベントは pitch-range と pitch）', async () => {
    const s = setup(); await loaded(s);
    s.a.setPitchRange('A', 16);
    s.a.setPitch('A', 1.12);
    expect(s.st().decks.A.rate).toBe(1.12);
    s.engines.A.calls.length = 0; s.at(5); s.mark(); s.notified.mockClear();
    s.a.setPitchRange('A', 8);
    expect(s.st().decks.A).toMatchObject({ pitchRangePct: 8 });
    expect(s.st().decks.A.rate).toBeCloseTo(1.08, 12);
    expect(s.engines.A.calls).toEqual([['setRate', s.st().decks.A.rate, undefined]]);
    expect(s.ev().map((e) => e.type)).toEqual(['pitch-range', 'pitch']);
    expect(s.notified).toHaveBeenCalledTimes(1);
    s.a.setPitchRange('A', 8);                              // 同じなら何もしない
    expect(s.ev()).toHaveLength(2);
  });

  it('範囲内なら幅を狭めても rate はそのまま', async () => {
    const s = setup(); await loaded(s);
    s.a.setPitchRange('A', 16); s.a.setPitch('A', 1.03);
    s.engines.A.calls.length = 0;
    s.a.setPitchRange('A', 8);
    expect(s.st().decks.A.rate).toBe(1.03);
    expect(s.engines.A.calls).toEqual([]);
  });

  it('キーロック：状態・エンジン・イベント。同じ値は何もしない', async () => {
    const s = setup(); await loaded(s);
    s.a.setKeylock('B', true);
    s.a.setKeylock('B', true);
    expect(s.st().decks.B.keylock).toBe(true);
    expect(s.engines.B.calls).toEqual([['setKeylock', true]]);
    expect(s.ev()).toEqual([{ t: 0, type: 'keylock', deck: 'B', value: true }]);
  });
});

describe('自動合わせの口（SY-1）', () => {
  it('setPitch の at：その時刻にエンジンへ予約する（状態とイベントは同じ）', async () => {
    const s = setup(); await loaded(s);
    s.a.setPitch('A', 1.02, { at: 33.5 });
    expect(s.st().decks.A.rate).toBe(1.02);
    expect(names(s.engines.A.calls)).toEqual([['setRate', 1.02, { at: 33.5 }]]);
    expect(s.ev().map((e) => [e.type, e.value])).toEqual([['pitch', 1.02]]);
  });

  it('cancelPlay：予約しただけの再生を止め、待機位置と stop イベントを押す前の位置にする', async () => {
    const s = setup(); await loaded(s);
    s.a.play('A', 4, 50);
    s.engines.A.ctl.held = () => 99;              // 表の止まった位置（前の再生の位置）は使わない
    s.engines.A.calls.length = 0;
    s.a.cancelPlay('A', 2.5);
    await s.a.idle();
    expect(s.st().decks.A.playing).toBe(false);
    expect(s.a.parkedPosition('A')).toBe(2.5);
    expect(s.ev().map((e) => [e.type, e.value])).toEqual([['play', 4], ['stop', 2.5]]);
    expect(names(s.engines.A.calls).map(([n]) => n)).toEqual(['stop']);
    // 止まっているデッキには何もしない
    s.a.cancelPlay('A', 1);
    expect(s.ev()).toHaveLength(2);
  });

  it('reschedulePlay：止めてから新しい時刻に予約し直す（イベントは増やさない）。止まっているデッキには何もしない', async () => {
    const s = setup(); await loaded(s);
    s.a.reschedulePlay('A', 1, 60);
    expect(s.engines.A.calls).toEqual([]);
    s.a.play('A', 4, 50);
    s.engines.A.calls.length = 0;
    s.setAudioNow(48);
    s.a.reschedulePlay('A', 4.5, 61);
    await s.a.idle();
    expect(names(s.engines.A.calls)).toEqual([['stop', 48.12], ['start', 4.5, 61]]);
    expect(s.a.parkedPosition('A')).toBe(4.5);
    expect(s.ev().map((e) => e.type)).toEqual(['play']);
  });
});

describe('ミキサー', () => {
  it('EQ：状態（他の帯域・他のデッキは不変）・チャンネル・イベント（帯域別の type）', () => {
    const s = setup();
    s.a.setEq('A', 1, -0.5);
    s.a.setEq('A', 2, 2);                                   // 範囲外は丸める
    expect(s.st().mixer.eq).toEqual({ A: [0, -0.5, 1], B: [0, 0, 0] });
    expect(s.channels.A.calls).toEqual([['setEq', 1, -0.5], ['setEq', 2, 1]]);
    expect(s.channels.B.calls).toEqual([]);
    expect(s.ev().map((e) => [e.type, e.deck, e.value])).toEqual([['eq.mid', 'A', -0.5], ['eq.high', 'A', 1]]);
  });

  it('EQ の種類：両チャンネルへ。イベントにデッキはない。同じなら何もしない', () => {
    const s = setup();
    s.a.setEqKind('eq'); s.a.setEqKind('eq');
    expect(s.st().mixer.eqKind).toBe('eq');
    expect(s.channels.A.calls).toEqual([['setEqKind', 'eq']]);
    expect(s.channels.B.calls).toEqual([['setEqKind', 'eq']]);
    expect(s.ev()).toEqual([{ t: 0, type: 'eq-kind', value: 'eq' }]);
  });

  it('フェーダー：0..1 に丸める', () => {
    const s = setup();
    s.a.setFader('B', 0.25); s.at(1); s.a.setFader('B', -3);
    expect(s.st().mixer.fader).toEqual({ A: 1, B: 0 });
    expect(s.channels.B.calls).toEqual([['setFader', 0.25], ['setFader', 0]]);
    expect(s.ev().map((e) => e.value)).toEqual([0.25, 0]);
  });

  it('クロスフェーダー：状態・ミキサー・イベント（デッキなし）', () => {
    const s = setup();
    s.at(4);
    s.a.setCrossfader(0.8); s.at(5); s.a.setCrossfader(7);
    expect(s.st().mixer.xf).toBe(1);
    expect(s.xfCalls).toEqual([0.8, 1]);
    expect(s.ev()[0]).toEqual({ t: 4, type: 'crossfader', value: 0.8 });
    expect(s.ev()[0]).not.toHaveProperty('deck');
  });

  it('同じ値は状態・ミキサー・イベント・通知のどれも動かさない', () => {
    const s = setup();
    s.a.setCrossfader(0.5); s.a.setFader('A', 1); s.a.setEq('A', 0, 0);
    expect(s.notified).not.toHaveBeenCalled();
    expect(s.xfCalls).toEqual([]);
    expect(s.ev()).toEqual([]);
  });
});

describe('連続操作の間引きと状態・エンジンの関係', () => {
  it('つまみを1msごとに1秒動かす：状態とエンジンは全部に追従し、events は30件以下で最後の値が残る', () => {
    const s = setup();
    for (let i = 1; i <= 1000; i++) { s.at(i / 1000); s.a.setFader('A', 1 - i / 2000); }
    expect(s.st().mixer.fader.A).toBe(0.5);
    expect(s.channels.A.calls).toHaveLength(1000);
    const ev = s.ev();
    expect(ev.length).toBeLessThanOrEqual(30);
    expect(ev[ev.length - 1].value).toBe(0.5);
    expect(s.st().set.events).toBe(s.log.events());        // 状態の events は同じ配列
  });

  it('イベントを間引いた操作でも通知は出る（上書きでも state.set の参照が変わる）', () => {
    const s = setup();
    s.a.setCrossfader(0.1);
    const before = s.st().set;
    s.notified.mockClear();
    s.a.setCrossfader(0.2);                                 // 同じ時刻＝merge
    expect(s.notified).toHaveBeenCalledTimes(1);
    expect(s.st().set).not.toBe(before);
    expect(s.ev()).toHaveLength(1);
  });
});
