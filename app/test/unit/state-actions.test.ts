import { describe, expect, it, vi } from 'vitest';
import { NUDGE_AMOUNT, createActions, createInitialState, cuePositionOf } from '../../src/state/actions';
import type { Actions } from '../../src/state/actions';
import { createSetLog } from '../../src/state/setlog';
import { createStore } from '../../src/state/store';
import type { AppState, DeckEngine, DeckId, EqKind, Grid, Mixer, MixerChannel, Track } from '../../src/types';

// ---- 偽物 ----
function fakeEngine(id: DeckId) {
  const calls: [string, ...unknown[]][] = [];
  const e = {
    id, output: {} as AudioNode, pos: 0 as number | null, failStart: false, failLoad: false,
    loadGate: null as null | Promise<void>,
    async load(buf: AudioBuffer) { calls.push(['load', buf]); if (e.loadGate) await e.loadGate; if (e.failLoad) throw new Error('load ng'); },
    async unload() { calls.push(['unload']); },
    async start(sec: number, at?: number) { calls.push(['start', sec, at]); if (e.failStart) throw new Error('start ng'); },
    async stop(at?: number) { calls.push(['stop', at]); },
    async setRate(rate: number, opts?: { at?: number }) { calls.push(['setRate', rate, opts]); },
    async setKeylock(on: boolean) { calls.push(['setKeylock', on]); },
    positionAt(t: number) { calls.push(['positionAt', t]); return e.pos; },
    rateAt() { return 1; },
  };
  return Object.assign(e as unknown as DeckEngine, { calls, ctl: e });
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

function setup(opts: { loader?: (f: File) => Promise<{ track: Track; buffer: AudioBuffer }> } = {}) {
  const store = createStore<AppState>(createInitialState({ setId: 's', startedAt: 0 }));
  let ms = 0;
  const log = createSetLog({ now: () => ms, startedAt: 123 });
  const engines = { A: fakeEngine('A'), B: fakeEngine('B') };
  const channels = { A: fakeChannel(), B: fakeChannel() };
  const xfCalls: number[] = [];
  const mixer = { channels, setCrossfader: (x: number) => xfCalls.push(x), master: {} as GainNode } as Mixer;
  let audioNow = 10;
  let offset = 0;
  const loadTrack = vi.fn(opts.loader ?? (async (f: File) => ({ track: mkTrack(f.name), buffer: { name: f.name } as unknown as AudioBuffer })));
  const onError = vi.fn();
  const a: Actions = createActions({ store, log, engines, mixer, loadTrack, audioNow: () => audioNow, onError });
  const notified = vi.fn();
  store.subscribe(notified);
  return { store, log, engines, channels, xfCalls, mixer, a, loadTrack, onError, notified,
    at: (sec: number) => { ms = sec * 1000; }, setAudioNow: (t: number) => { audioNow = t; },
    mark: () => { offset = log.events().length; }, ev: () => log.events().slice(offset), st: () => store.get() };
}
type S = ReturnType<typeof setup>;
async function loaded(s: S, d: DeckId = 'A', name = 'x') {
  await s.a.loadFile(d, file(name));
  s.engines[d].calls.length = 0; s.notified.mockClear(); s.mark();
}
const names = (calls: [string, ...unknown[]][]) => calls.filter(([n]) => n !== 'positionAt');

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

describe('読み込み', () => {
  it('loading → ready。trackId・tracks・エンジン load・Cue 1 で待機・load イベント', async () => {
    const s = setup();
    const p = s.a.loadFile('A', file('t1'));
    expect(s.st().decks.A.status).toBe('loading');
    expect(await p).toBe('loaded');
    await s.a.idle();
    expect(s.st().decks.A).toMatchObject({ trackId: 't1', status: 'ready', playing: false });
    expect(s.st().tracks.t1.id).toBe('t1');
    expect(s.engines.A.calls[0]).toEqual(['load', { name: 't1' }]);
    expect(s.engines.A.calls).toContainEqual(['setRate', 1, undefined]);
    expect(s.engines.A.calls).toContainEqual(['setKeylock', false]);
    expect(s.a.parkedPosition('A')).toBe(0.3);          // grid.beats[downbeatIndex]
    expect(s.ev()).toEqual([{ t: 0, type: 'load', deck: 'A', value: 't1' }]);
    expect(s.engines.B.calls).toEqual([]);
  });

  it('読み込み中に同じデッキへ別の曲が来たら、古い方は捨てる（古い方が先に終わる場合）', async () => {
    const gates: Record<string, (v: Track) => void> = {};
    const s = setup({ loader: (f) => new Promise((res) => { gates[f.name] = (track) => res({ track, buffer: { name: f.name } as unknown as AudioBuffer }); }) });
    const p1 = s.a.loadFile('A', file('old'));
    const p2 = s.a.loadFile('A', file('new'));
    gates.old(mkTrack('old'));
    expect(await p1).toBe('stale');
    expect(s.st().decks.A.status).toBe('loading');
    gates.new(mkTrack('new'));
    expect(await p2).toBe('loaded');
    expect(s.st().decks.A.trackId).toBe('new');
    expect(s.st().tracks.old).toBeUndefined();
    expect(s.engines.A.calls.filter(([n]) => n === 'load')).toEqual([['load', { name: 'new' }]]);
    expect(s.ev().filter((e) => e.type === 'load').map((e) => e.value)).toEqual(['new']);
  });

  it('新しい方が先に終わっても、遅れて来た古い方は反映しない', async () => {
    const gates: Record<string, (v: Track) => void> = {};
    const s = setup({ loader: (f) => new Promise((res) => { gates[f.name] = (track) => res({ track, buffer: { name: f.name } as unknown as AudioBuffer }); }) });
    const p1 = s.a.loadFile('A', file('old'));
    const p2 = s.a.loadFile('A', file('new'));
    gates.new(mkTrack('new'));
    expect(await p2).toBe('loaded');
    gates.old(mkTrack('old'));
    expect(await p1).toBe('stale');
    expect(s.st().decks.A.trackId).toBe('new');
    expect(s.engines.A.calls.filter(([n]) => n === 'load')).toHaveLength(1);
  });

  it('エンジンの load 中に次の読み込みが来たら、load は1本ずつ順番に。古い方は反映しない', async () => {
    const s = setup();
    let open!: () => void;
    s.engines.A.ctl.loadGate = new Promise<void>((r) => { open = r; });
    const p1 = s.a.loadFile('A', file('old'));
    await vi.waitFor(() => expect(s.engines.A.calls.filter(([n]) => n === 'load')).toHaveLength(1));
    s.engines.A.ctl.loadGate = null;
    const p2 = s.a.loadFile('A', file('new'));
    await vi.waitFor(() => expect(s.loadTrack).toHaveBeenCalledTimes(2));
    open();
    expect(await p1).toBe('stale');
    expect(await p2).toBe('loaded');
    expect(s.engines.A.calls.filter(([n]) => n === 'load').map((c) => (c[1] as { name: string }).name)).toEqual(['old', 'new']);
    expect(s.st().decks.A.trackId).toBe('new');
  });

  it('別のデッキの読み込みは互いに無関係', async () => {
    const s = setup();
    await Promise.all([s.a.loadFile('A', file('a')), s.a.loadFile('B', file('b'))]);
    expect([s.st().decks.A.trackId, s.st().decks.B.trackId]).toEqual(['a', 'b']);
  });

  it('読み込み失敗：error 状態、エンジンは unload。古いものが後で失敗しても新しい方に影響しない', async () => {
    const s = setup({ loader: async (f) => { if (f.name === 'bad') throw new Error('decode ng'); return { track: mkTrack(f.name), buffer: {} as AudioBuffer }; } });
    expect(await s.a.loadFile('A', file('bad'))).toBe('error');
    expect(s.st().decks.A).toMatchObject({ status: 'error', error: 'decode ng', trackId: null });
    expect(s.engines.A.calls).toContainEqual(['unload']);
    await s.a.idle();
    expect(await s.a.loadFile('A', file('ok'))).toBe('loaded');
    expect(s.st().decks.A).toMatchObject({ status: 'ready', trackId: 'ok', error: undefined });
  });

  it('エンジンの load が失敗したら error', async () => {
    const s = setup();
    s.engines.A.ctl.failLoad = true;
    expect(await s.a.loadFile('A', file('x'))).toBe('error');
    expect(s.st().decks.A.status).toBe('error');
    expect(s.onError).toHaveBeenCalled();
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

  it('cuePositionOf：グリッド → タグの Cue 1 → 0', () => {
    expect(cuePositionOf(mkTrack('a'))).toBe(0.3);
    const tags = { tempo: 128, beats: null, cues: [{ name: 'Cue 1', timeMs: 1500 }], key: null, energy: null, raw: {} };
    expect(cuePositionOf(mkTrack('b', { grid: null, tags }))).toBe(1.5);
    const none: Grid = { source: 'none', bpm: 0, beats: new Float64Array(0), constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false };
    expect(cuePositionOf(mkTrack('c', { grid: none, tags: null }))).toBe(0);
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

  it('停止：位置を読んで stop(t)、その位置で待機。次の再生はそこから', async () => {
    const s = setup(); await loaded(s);
    s.a.setPlaying('A', true);
    s.engines.A.ctl.pos = 42.5; s.setAudioNow(20); s.at(8);
    s.engines.A.calls.length = 0;
    s.a.setPlaying('A', false);
    expect(s.st().decks.A.playing).toBe(false);
    expect(s.engines.A.calls).toEqual([['positionAt', 20], ['stop', 20]]);
    expect(s.a.parkedPosition('A')).toBe(42.5);
    expect(s.ev()[1]).toEqual({ t: 8, type: 'stop', deck: 'A', value: 42.5 });
    s.engines.A.calls.length = 0;
    s.a.togglePlaying('A');
    expect(names(s.engines.A.calls)).toEqual([['start', 42.5, undefined]]);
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
