// ブラウザ（vite の開発サーバー経由）の中で動く、A-1（audio/）の測定の部品。
// test/browser/deck.test.mjs が page.evaluate から import('/test/support/audio-harness.mjs') で読み、結果の数値を返させる。
// 測り方は docs/spikes/latency.md の S2、docs/spikes/keylock.md の K5・K8 と同じ（OfflineAudioContext で描き出し、
// 出力のクリックを予定の時刻を使わずに検出して、表示・予約の時刻と比べる）。
import { createDeck, GATE_RAMP } from '../../src/audio/deck.ts';
import { clockOf, createClock } from '../../src/audio/clock.ts';
import { offsetMs } from '../../src/audio/offset.ts';
import { FS, clickTrain, sine, drumLoop, voiceLike } from './signals.mjs';
import { detectClicks, actualOffsets, toneAmp, rmsRange, rmsFrames, stats, estimateFreq } from './analysis.mjs';

export { FS };
const Q = 128;
export const quantize = (t) => (Math.round((t * FS) / Q) * Q) / FS;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// ---------------------------------------------------------------
// 音源

function toBuffer(chans) {
  const buf = new AudioBuffer({ length: chans[0].length, numberOfChannels: chans.length, sampleRate: FS });
  chans.forEach((c, i) => buf.copyToChannel(c, i));
  return buf;
}

/**
 * クリック列の AudioBuffer と、その拍の一覧（Grid）。
 * side：'L'＝左だけ、'R'＝右だけ（2デッキを混ぜた出力から、左右でそれぞれのクリックを分けて測る）、'LR'＝両方、'mono'＝モノラル
 */
export function clickSource(bpm, dur, side = 'LR') {
  const c = clickTrain(bpm, dur);
  const z = new Float32Array(c.data.length);
  const chans = side === 'L' ? [c.data, z] : side === 'R' ? [z, c.data] : side === 'mono' ? [c.data] : [c.data, c.data.slice()];
  // 拍の時刻＝クリックの中心（サンプル単位に丸めた開始＋3msの窓の中心）
  const beats = Float64Array.from(c.onsets, (s) => s / FS + c.clickCenterSec);
  const grid = { source: 'manual', bpm, beats, constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false };
  return { buf: toBuffer(chans), grid, beatSec: c.beatSec, centerSec: c.clickCenterSec };
}

/** 音のないバッファ以外の、聴ける曲（実時間の負荷用。ドラム＋声に似せた音） */
export function musicBuffer(sec, bpm = 124) {
  const d = drumLoop(bpm, sec);
  const v = voiceLike(Math.min(sec, 40));
  const L = new Float32Array(d.length), R = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) { const vv = v[i % v.length] * 0.4; L[i] = 0.7 * d[i] + vv; R[i] = 0.6 * d[i] + vv; }
  return toBuffer([L, R]);
}

// ---------------------------------------------------------------
// 描き出し（OfflineAudioContext）。suspend() で止めて、そこで操作する（keylock・latency の測定と同じ）

/**
 * setup(env)：currentTime=0 のうちに、デッキの用意と頭出しの予約を済ませる。
 * actions：[{ t, fn(env) }]。t（秒）は128サンプルの境目に丸める。同じ時刻のものは順に呼ぶ。
 */
export async function renderOffline({ dur, setup, actions = [] }) {
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.round(dur * FS), sampleRate: FS });
  const env = { ctx, clock: clockOf(ctx), decks: {} };
  await setup(env);
  let failure = null;
  const byTime = new Map();
  for (const a of actions) {
    const t = quantize(a.t);
    if (!byTime.has(t)) byTime.set(t, []);
    byTime.get(t).push(a.fn);
  }
  for (const [t, fns] of byTime) {
    ctx.suspend(t).then(async () => {
      try { for (const fn of fns) await fn(env); } catch (e) { failure ??= e; }
      ctx.resume();
    });
  }
  const out = await ctx.startRendering();
  if (failure) throw failure;
  return { env, L: out.getChannelData(0), R: out.getChannelData(1) };
}

/** デッキを作り、曲を入れ、出力を ctx.destination につなぐ。履歴は全部残す */
export async function addDeck(env, id, buf) {
  const deck = await createDeck(env.clock, id, { keepHistorySec: Infinity });
  await deck.load(buf);
  deck.output.connect(env.ctx.destination);
  env.decks[id] = deck;
  return deck;
}

const source = (deck, grid) => ({ positionAt: (t) => deck.positionAt(t), rateAt: (t) => deck.rateAt(t), grid });

// ---------------------------------------------------------------
// S2：表示（offsetMs）と、出力の実際のずれの差

function compareOffsets({ L, R }, A, B, gridA, gridB, { skipSec = 0.3 } = {}) {
  const tA = detectClicks(L, FS).times.filter((t) => t > skipSec);
  const tB = detectClicks(R, FS).times.filter((t) => t > skipSec);
  const sa = source(A, gridA), sb = source(B, gridB);
  const beatOutSec = gridB.beats[1] - gridB.beats[0];
  const rows = actualOffsets(tA, tB, beatOutSec).map((r) => {
    const disp = offsetMs(sa, sb, r.t);
    return { ...r, dispMs: disp, errMs: disp === null ? null : disp - r.actualMs };
  }).filter((r) => r.dispMs !== null && Math.abs(r.dispMs) < 0.4 * beatOutSec * 1000);
  const err = rows.map((r) => r.errMs);
  return {
    clicksA: tA.length, clicksB: tB.length, pairs: rows.length,
    actual: stats(rows.map((r) => r.actualMs)), display: stats(rows.map((r) => r.dispMs)), error: stats(err),
    worst: rows.slice().sort((a, b) => Math.abs(b.errMs) - Math.abs(a.errMs)).slice(0, 3).map((r) => ({ t: r4(r.t), actualMs: r4(r.actualMs), dispMs: r4(r.dispMs) })),
  };
}

/** 一定の速度で、既知のずれ（off ms）をつけて2デッキを鳴らす */
export async function s2Const({ off = 0, rateA = 1, rateB = 1, bpmA = 128, bpmB = 128, keylockB = true, dur = 12 } = {}) {
  const srcA = clickSource(bpmA, dur * 1.2 + 2, 'L'), srcB = clickSource(bpmB, dur * 1.2 + 2, 'R');
  const r = await renderOffline({
    dur,
    setup: async (env) => {
      const A = await addDeck(env, 'A', srcA.buf), B = await addDeck(env, 'B', srcB.buf);
      await A.setRate(rateA); await B.setRate(rateB); await B.setKeylock(keylockB);
      await A.start(0, 0.2); await B.start(0, 0.2 + off / 1000);
    },
  });
  return { cond: { off, rateA, rateB, bpmA, bpmB, keylockB }, ...compareOffsets(r, r.env.decks.A, r.env.decks.B, srcA.grid, srcB.grid) };
}

/**
 * つまみを動かし続ける操作：A は 128BPM・速度1。B は 126BPM の曲を、速度 1 → 128/126 → 1 と、すぐ反映で16msごとに動かす。
 * 実際のずれが大きく動く（毎秒約16ms）ので、表示の追従を見る。
 */
export async function s2Ramp({ off = -94, tickSec = 0.016, dur = 12 } = {}) {
  const srcA = clickSource(128, dur * 1.2 + 2, 'L'), srcB = clickSource(126, dur * 1.2 + 2, 'R');
  const target = 128 / 126;
  const plan = [];
  const seg = (t0, t1, r0, r1) => { for (let t = t0; t <= t1 + 1e-9; t += tickSec) plan.push([t, r4(r0 + ((r1 - r0) * (t - t0)) / (t1 - t0))]); };
  seg(1, 4, 1, target);
  seg(7, 10, target, 1);
  const r = await renderOffline({
    dur, actions: plan.map(([t, rate]) => ({ t, fn: ({ decks }) => decks.B.setRate(rate) })),
    setup: async (env) => {
      const A = await addDeck(env, 'A', srcA.buf), B = await addDeck(env, 'B', srcB.buf);
      await A.start(0, 0.2); await B.start(0, 0.2 + off / 1000);
    },
  });
  const B = r.env.decks.B;
  const nSeg = B.segments().length;
  return { cond: { off, tickSec, changes: plan.length }, segments: nSeg, finalRate: B.rateAt(dur - 0.5), ...compareOffsets(r, r.env.decks.A, B, srcA.grid, srcB.grid) };
}

/**
 * start の直後に、すぐ反映の setRate（つまみ）と setKeylock を重ねる。先の予約（頭出し）が消されず、
 * 頭出しの時刻に拍の頭が来て、2デッキの表示と実際のずれが合う。
 */
export async function s2StartThenKnob({ off = 20, dur = 6 } = {}) {
  const srcA = clickSource(128, dur * 1.2 + 2, 'L'), srcB = clickSource(128, dur * 1.2 + 2, 'R');
  const r = await renderOffline({
    dur,
    setup: async (env) => {
      const A = await addDeck(env, 'A', srcA.buf), B = await addDeck(env, 'B', srcB.buf);
      await A.setRate(1.04);
      await A.start(0, 0.2);
    },
    actions: [
      // t=0.5 に B を頭出し（出力 0.6 以降）。その20ms後と40ms後に、つまみとキーロックを動かす
      { t: 0.5, fn: async ({ decks, ctx }) => { await decks.B.start(0, ctx.currentTime + 0.1 + off / 1000); } },
      { t: 0.5 + 0.0213, fn: async ({ decks }) => { await decks.B.setRate(1.04); } },
      { t: 0.5 + 0.0427, fn: async ({ decks }) => { await decks.B.setKeylock(false); } },
    ],
  });
  const B = r.env.decks.B;
  const first = B.segments().find((s) => s.active);
  return { firstOutput: first?.output, firstInput: first?.input, rateAt1: B.rateAt(1), ...compareOffsets(r, r.env.decks.A, B, srcA.grid, srcB.grid, { skipSec: 1.0 }) };
}

// ---------------------------------------------------------------
// K8：頭出しのアタック

/** 入力の拍 k の中心を、出力の時刻 T に頭出しする。出力の最初のクリックの重心と T の差（ms） */
export async function k8({ k = 4, T = 0.2, rate = 1, atOmitted = false, keylock = true } = {}) {
  const dur = 1.0 + T;
  const src = clickSource(128, 40, 'LR');
  let when = T;
  const r = await renderOffline({
    dur,
    setup: async (env) => {
      const D = await addDeck(env, 'A', src.buf);
      await D.setRate(rate); await D.setKeylock(keylock);
      await D.start(src.grid.beats[k], atOmitted ? undefined : T);
      when = D.segments().findLast((s) => s.active).output;
    },
  });
  const clicks = detectClicks(r.L, FS);
  const first = clicks.times[0];
  const seg = r.env.decks.A.segments().findLast((x) => x.active);
  // クリックごとの大きさ（中心 ±2ms の最大値）。頭の拍が欠けていないかを、2つ目のクリックと比べる
  const peakAt = (t) => { let m = 0; for (let i = Math.round((t - 0.002) * FS); i <= Math.round((t + 0.002) * FS); i++) m = Math.max(m, Math.abs(r.L[i] ?? 0)); return m; };
  return {
    when, errMs: (first - when) * 1000, clicks: clicks.times.length, peak: clicks.peak,
    firstPeak: peakAt(first), secondPeak: clicks.times.length > 1 ? peakAt(clicks.times[1]) : 0,
    segInput: seg.input, beatInput: src.grid.beats[k], rate: seg.rate,
  };
}

// ---------------------------------------------------------------
// K5：キーロックの切り替えで位置が飛ばない

export async function k5({ rate = 1.08, toggles = 12, every = 0.5, first = 1.0 } = {}) {
  const dur = first + every * toggles + 1;
  const src = clickSource(128, dur * rate + 3, 'LR');
  const times = Array.from({ length: toggles }, (_, i) => first + i * every);
  const r = await renderOffline({
    dur,
    setup: async (env) => {
      const D = await addDeck(env, 'A', src.buf);
      await D.setRate(rate);
      await D.start(0, 0.2);
    },
    actions: times.map((t, i) => ({ t, fn: ({ decks }) => decks.A.setKeylock(i % 2 === 1) })), // 1回目はオフ、2回目はオン…
  });
  const D = r.env.decks.A;
  const beats = src.grid.beats;
  const detected = detectClicks(r.L, FS).times.filter((t) => t > 0.3);
  // 表の位置と、実際のクリックの時刻のずれ（ms、正＝実際の音が表より遅い）
  const rows = detected.map((t) => {
    const p = D.positionAt(t);
    const k = Math.round((p - src.centerSec) / src.beatSec);
    return { t, err: ((p - beats[k]) / D.rateAt(t)) * 1000 };
  });
  const toggled = [], plain = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const diff = rows[i + 1].err - rows[i].err;
    (times.some((tt) => tt > rows[i].t && tt <= rows[i + 1].t) ? toggled : plain).push(diff);
  }
  // 頭出し（0.2）から後ろの区間。切り替えごとに1つ増え、位置は前の区間から続く
  const segs = D.segments().filter((s) => s.output >= 0.2 - 1e-9);
  return {
    clicks: rows.length, toggledPairs: toggled.length, plainPairs: plain.length,
    toggled: stats(toggled), plain: stats(plain), err: stats(rows.map((x) => x.err)),
    continuous: segs.slice(1).every((s, i) => Math.abs(segs[i].input + (s.output - segs[i].output) * segs[i].rate - s.input) < 0.003 * rate),
    segments: segs.length,
  };
}

// ---------------------------------------------------------------
// メモリ（docs/specs/memory.md のテスト案1〜3）

/** 案1：load を2回。node の schedule／dropBuffers／addBuffers の呼ばれた順と引数、load のあとの AudioBuffer の中身 */
export async function memoryOrder() {
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: FS, sampleRate: FS });
  const deck = await createDeck(clockOf(ctx), 'A');
  const log = [];
  let expected = null;
  const wrap = (name, summarize) => {
    const orig = deck.node[name];
    deck.node[name] = (...args) => { log.push({ name, ...summarize(args) }); return orig(...args); };
  };
  wrap('schedule', (a) => ({ obj: JSON.stringify(a[0]) }));
  wrap('dropBuffers', (a) => ({ args: a.length }));
  wrap('addBuffers', (a) => ({
    channels: a[0].length,
    transfer: a[1] ? a[1].length : null,
    sameBuffers: !!a[1] && !!expected && a[1].length === expected.length && a[1].every((b, i) => b === expected[i]),
  }));
  const result = [];
  for (const [sec, ch] of [[1, 2], [0.5, 2], [0.5, 1]]) {
    const buf = toBuffer(Array.from({ length: ch }, () => sine(440, sec)));
    expected = Array.from({ length: ch }, (_, c) => buf.getChannelData(c).buffer);
    const n0 = log.length;
    await deck.load(buf);
    result.push({
      calls: log.slice(n0),
      lengthAfter: Array.from({ length: ch }, (_, c) => buf.getChannelData(c).length),
      bufferBytesAfter: expected.map((b) => b.byteLength),
      bufLength: buf.length,
      durationSec: deck.durationSec,
    });
  }
  // 転送済みの AudioBuffer は拒否される
  const spent = toBuffer([sine(440, 0.2)]);
  await deck.load(spent);
  const err = await deck.load(spent).then(() => null, (e) => String(e.message));
  return { result, rejectedSpent: err };
}

/** 案3：AudioWorkletNode が作られた数（signalsmith のノード＝デッキ数）。本物のノードを数える */
export async function memoryNodeCount() {
  const Orig = window.AudioWorkletNode;
  let count = 0;
  window.AudioWorkletNode = new Proxy(Orig, { construct(t, args) { const o = new t(...args); count++; return o; } });
  try {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: FS, sampleRate: FS });
    const clock = clockOf(ctx);
    const A = await createDeck(clock, 'A'), B = await createDeck(clock, 'B');
    const afterCreate = count;
    for (let i = 0; i < 3; i++) {
      await A.load(toBuffer([sine(440, 0.3)]));
      await B.load(toBuffer([sine(660, 0.3), sine(660, 0.3)]));
      await A.start(0); await A.setRate(1.02); await A.setKeylock(false); await A.stop();
    }
    await A.unload(); await B.unload();
    await A.load(toBuffer([sine(440, 0.3)]));
    return { afterCreate, afterUse: count };
  } finally {
    window.AudioWorkletNode = Orig;
  }
}

/** 案2：440Hz を再生中に 660Hz（モノラル）を load。load のあとに 440Hz が残らず、start までは無音、start のあとは L・R の両方に 660Hz */
export async function memoryReplace() {
  const dur = 3.6;
  const r = await renderOffline({
    dur,
    setup: async (env) => {
      const D = await addDeck(env, 'A', toBuffer([sine(440, 10, FS, 0.5), sine(440, 10, FS, 0.5)]));
      await D.start(0, 0.2);
    },
    actions: [
      { t: 1.0, fn: async ({ decks }) => { await decks.A.load(toBuffer([sine(660, 10, FS, 0.5)])); } },
      { t: 2.0, fn: async ({ decks, ctx }) => { await decks.A.start(0, ctx.currentTime + 0.1); } },
    ],
  });
  // 古い曲の音は、stretch のなかに残っている分（node.latency()＝入力側＋出力側の遅延、cheaper で 0.14s）だけ、load のあとも出続ける
  const latency = await r.env.decks.A.node.latency();
  const win = (a, b) => ({
    rms: rmsRange(r.L, FS, a, b), rmsR: rmsRange(r.R, FS, a, b),
    L440: toneAmp(r.L, FS, 440, a, b), L660: toneAmp(r.L, FS, 660, a, b), R660: toneAmp(r.R, FS, 660, a, b), R440: toneAmp(r.R, FS, 440, a, b),
  });
  return {
    playing440: win(0.4, 0.95),
    tail: [[1.0, 1.03], [1.03, 1.06], [1.06, 1.09], [1.09, 1.12], [1.12, 1.2]].map(([a, b]) => ({ a, b, ...win(a, b) })),
    latency,
    silent: win(1.0 + latency + 0.03, 2.05),
    // 閉じきったあと（load から GATE_RAMP＋1ms 以降）から、stretch の中に残っている分が出きるまで
    gated: win(1.0 + GATE_RAMP + 0.001, 1.0 + latency + 0.03),
    playing660: win(2.4, 3.5),
    segments: r.env.decks.A.segments().length,
  };
}

// ---------------------------------------------------------------
// 実時間（AudioContext）

/** Clock：outputNow() が currentTime より遅れていて、単調に、実時間と同じ速さで進む */
export async function realtimeClock({ ms = 1500 } = {}) {
  const clock = createClock();
  await clock.resume();
  const ctx = clock.ctx;
  // 出力が動いていないと getOutputTimestamp が進まないので、無音のノードをつなぐ
  const src = new ConstantSourceNode(ctx, { offset: 0 });
  src.connect(new GainNode(ctx, { gain: 0 })).connect(ctx.destination);
  src.start();
  await sleep(300);
  const rows = [];
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    rows.push({ wall: performance.now(), out: clock.outputNow(), cur: ctx.currentTime });
    await sleep(16);
  }
  let monotone = true;
  for (let i = 1; i < rows.length; i++) if (rows[i].out < rows[i - 1].out) monotone = false;
  const lag = rows.map((r) => r.cur - r.out);
  const a = rows[0], b = rows[rows.length - 1];
  const out = {
    state: ctx.state, sampleRate: ctx.sampleRate, baseLatency: ctx.baseLatency, outputLatency: ctx.outputLatency,
    n: rows.length, monotone, lagMin: Math.min(...lag), lagMax: Math.max(...lag), lagMean: lag.reduce((x, y) => x + y, 0) / lag.length,
    slope: (b.out - a.out) / ((b.wall - a.wall) / 1000),
  };
  await ctx.close();
  return out;
}

/** 止まっている（suspended の）AudioContext でも、デッキの load／start が返ってくるか */
export async function realtimeSuspendedLoad() {
  const clock = createClock();
  await clock.resume();
  await clock.ctx.suspend();
  const deck = await createDeck(clock, 'A');
  const t0 = performance.now();
  const timeout = (ms) => new Promise((r) => setTimeout(() => r('timeout'), ms));
  const loaded = await Promise.race([deck.load(musicBuffer(5)).then(() => 'ok'), timeout(3000)]);
  const state = clock.ctx.state;
  await clock.ctx.close();
  return { state, loaded, ms: performance.now() - t0 };
}

/**
 * 案6：A を再生しながら B に load して、underrun が増えないこと。
 * 基準：A だけを再生している同じ長さの区間の増加（環境の負荷で増えていないか）。
 */
export async function realtimeLoadWhilePlaying({ trackSec = 120, baselineMs = 2000, afterMs = 1500 } = {}) {
  const clock = createClock();
  await clock.resume();
  const ctx = clock.ctx;
  const out = new GainNode(ctx, { gain: 0.05 });
  out.connect(ctx.destination);
  const A = await createDeck(clock, 'A'), B = await createDeck(clock, 'B');
  A.output.connect(out); B.output.connect(out);
  const stat = () => ctx.playbackStats.toJSON();
  await A.load(musicBuffer(trackSec, 124));
  const bufB = musicBuffer(trackSec, 126);
  await A.start(0);
  await sleep(1200); // 立ち上がりを待つ
  const s0 = stat();
  await sleep(baselineMs);
  const s1 = stat();
  const t0 = performance.now();
  await B.load(bufB);
  const loadMs = performance.now() - t0;
  await B.start(0);
  await sleep(afterMs);
  const s2 = stat();
  const now = clock.outputNow();
  const res = {
    baseline: { events: s1.underrunEvents - s0.underrunEvents, sec: s1.underrunDuration - s0.underrunDuration, ms: baselineMs },
    during: { events: s2.underrunEvents - s1.underrunEvents, sec: s2.underrunDuration - s1.underrunDuration, ms: performance.now() - t0 },
    loadMs, bufBLengthAfter: bufB.getChannelData(0).length,
    posA: A.positionAt(now), posB: B.positionAt(now), rateA: A.rateAt(now), rateB: B.rateAt(now),
    stateEnd: ctx.state,
  };
  await ctx.close();
  return res;
}

// ---------------------------------------------------------------
// FIX-A：cheaper の出力側の遅延、一時停止→再開、at の予約、dispose

const clickShape = (n = 144) => Float32Array.from({ length: n }, (_, i) => 0.8 * Math.sin((Math.PI * i) / n));

/**
 * signalsmith（preset:'cheaper'。デッキと同じ作り方）の出力側の遅延。
 * 入力のクリック1つを、呼んでから lead 秒先の出力時刻に頭出しし（レンダー量子ごとに lead を変える）、クリックが欠けずに
 * （大きさが十分先に予約したときの 99% 以上で）予定の時刻に出る、いちばん短い lead を測る。予約がこれより近いと、頭が欠ける。
 * 参考：ライブ入力（ノードの入力にクリックをつなぐ）での、クリックが入ってから出るまでの時間（＝入力側＋出力側の遅延）。
 */
export async function cheaperLatency({ fromQ = 24, toQ = 44 } = {}) {
  const rows = [];
  for (let q = fromQ; q <= toQ; q++) {
    const lead = (q * Q) / FS;
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: FS, sampleRate: FS });
    const deck = await createDeck(clockOf(ctx), 'A');
    const node = deck.node;
    node.connect(ctx.destination);                       // 開け閉めを通さず、ノードの出力そのものを測る
    const c = new Float32Array(FS * 2);
    const p = 0.5, n = 144;
    c.set(clickShape(n), Math.round(p * FS));
    await node.addBuffers([c, c]);
    const t0 = 0.2;
    ctx.suspend(t0).then(async () => {
      await node.schedule({ active: true, input: p, output: t0 + lead, rate: 1, semitones: 0 });
      ctx.resume();
    });
    const out = await ctx.startRendering();
    const L = out.getChannelData(0);
    const d = detectClicks(L, FS, { thr: 0.05 });
    const center = (n - 1) / 2 / FS;
    rows.push({ q, lead, errSamples: d.times.length ? (d.times[0] - (t0 + lead) - center) * FS : null, peak: d.peak });
  }
  const plateau = Math.max(...rows.map((r) => r.peak));
  const ok = rows.filter((r) => r.peak >= 0.99 * plateau && r.errSamples !== null && Math.abs(r.errSamples) <= 1);
  const latency = ok.length ? Math.min(...ok.map((r) => r.lead)) : null;
  // 境目より短い予約では、はっきり欠ける（測定が空振りしていない）
  const shortPeak = rows.find((r) => r.lead <= (latency ?? 0) - 0.02)?.peak ?? null;
  // ライブ入力：クリックが入ってから出るまで
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: FS, sampleRate: FS });
  const deck = await createDeck(clockOf(ctx), 'A');
  deck.node.connect(ctx.destination);
  const b = new AudioBuffer({ length: FS, numberOfChannels: 1, sampleRate: FS });
  const cin = new Float32Array(FS); cin.set(clickShape(), Math.round(0.3 * FS));
  b.copyToChannel(cin, 0);
  const srcNode = new AudioBufferSourceNode(ctx, { buffer: b });
  srcNode.connect(deck.node); srcNode.start(0);
  await deck.node.schedule({ active: true });
  const out = await ctx.startRendering();
  const dl = detectClicks(out.getChannelData(0), FS, { thr: 0.05 });
  const liveDelay = dl.times.length ? dl.times[0] - 0.3 : null;
  return { latency, plateau, shortPeak, liveDelay, nodeLatency: await deck.node.latency(), rows: rows.map((r) => ({ ...r, lead: r4(r.lead), peak: r4(r.peak) })) };
}

/** 入力の位置 p（秒）で周波数が f0 + k·p になる掃引音（位置を音の高さから読み戻す） */
const CHIRP = { f0: 400, k: 800 };
function chirp(sec) {
  const n = Math.round(sec * FS);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i / FS; x[i] = 0.5 * Math.sin(2 * Math.PI * (CHIRP.f0 * t + 0.5 * CHIRP.k * t * t)); }
  return x;
}
/** 出力の区間 [a, a+len) の音の高さから、その中心で鳴っている入力の位置（秒）。expectP は探す範囲の目安 */
function chirpPos(x, a, len, expectP) {
  const fe = CHIRP.f0 + CHIRP.k * expectP;
  const f = estimateFreq(x, FS, Math.round(a * FS), Math.round(len * FS), Math.max(50, fe - 250), fe + 250);
  return (f - CHIRP.f0) / CHIRP.k;
}

/**
 * 一時停止 → 再開で、すでに聞いた音をもう一度鳴らしていないか（FIX-A の2）。
 * 掃引音を 0.2 から鳴らし、tPause に止め、tResume に再開する。止め方は actions と同じ：
 *   mode 'held'：止まる時刻 T = stopTimeFor()、待機位置 = heldPositionAt(T)、stop(T)（修正後の actions）
 *   mode 'now' ：待機位置 = positionAt(いま)、stop(いま)（修正前の actions の見積もり。比較用）
 * 音が消える直前と、再開して鳴りはじめた直後の入力の位置を、音の高さから読み、その差（重なり）を ms で返す。
 */
export async function pauseResume({ mode = 'held', tPause = 1.0, tResume = 1.6, dur = 2.4 } = {}) {
  const buf = toBuffer([chirp(4), chirp(4)]);
  let parked = null, stopAt = null;
  const r = await renderOffline({
    dur,
    setup: async (env) => { const D = await addDeck(env, 'A', buf); await D.start(0, 0.2); },
    actions: [
      { t: tPause, fn: async ({ decks, ctx }) => {
        const D = decks.A;
        if (mode === 'held') { stopAt = D.stopTimeFor(ctx.currentTime); parked = D.heldPositionAt(stopAt); await D.stop(stopAt); }
        else { parked = D.positionAt(ctx.currentTime); await D.stop(ctx.currentTime); stopAt = D.segments().findLast((s) => !s.active).output; }
      } },
      { t: tResume, fn: async ({ decks }) => { await decks.A.start(parked); } },
    ],
  });
  const x = r.L;
  // 1ms ごとの RMS。鳴っているときの大きさの半分を境に、消えた時刻と鳴りはじめた時刻を決める
  const win = FS / 1000;
  const env = rmsFrames(x, win);
  const steady = rmsRange(x, FS, 0.5, 0.9);
  const half = steady / 2;
  let iEnd = Math.round(tPause * 1000);
  while (iEnd < env.length && env[iEnd] >= half) iEnd++;
  let iStart = Math.round(tResume * 1000);
  while (iStart < env.length && env[iStart] < half) iStart++;
  const tEnd = iEnd / 1000, tStart = iStart / 1000;
  const len = 0.02;
  const pEnd = chirpPos(x, tEnd - 0.005 - len, len, parked) + (len / 2 + 0.005);
  const pStart = chirpPos(x, tStart + 0.005, len, parked) - (len / 2 + 0.005);
  const startSeg = r.env.decks.A.segments().findLast((s) => s.active);
  return {
    mode, parked, stopAt, tEnd, tStart, pEnd, pStart, replayMs: (pEnd - pStart) * 1000,
    resumeInput: startSeg.input, resumeOutput: startSeg.output,
    // 止まっているあいだ（閉じきってから再開の少し前まで）は無音か
    gapRms: rmsRange(x, FS, stopAt + 0.002, tResume + 0.1),
    steady,
  };
}

/**
 * at の予約が、それより前の頭出しの予約を消さず、at で効くか（FIX-A の3）。
 * t=0.3 に「0.6 に頭出し」と「1.2 から 1.04 倍」を続けて予約する。worklet に置ける先の予約は1つなので、
 * 2つ目はデッキが持っておき、頭出しの時刻を過ぎてから送る（タイマー。ここでは 0.65 に止めて待つ）。
 */
export async function reserveAfterStart({ dur = 3.2 } = {}) {
  const src = clickSource(128, 10, 'LR');
  let deferredAfterCall = null;
  const r = await renderOffline({
    dur,
    setup: async (env) => { await addDeck(env, 'A', src.buf); },
    actions: [
      { t: 0.3, fn: async ({ decks }) => { await decks.A.start(0, 0.6); await decks.A.setRate(1.04, { at: 1.2 }); deferredAfterCall = decks.A.deferredCount; } },
      { t: 0.65, fn: async () => { await sleep(60); } },
    ],
  });
  const D = r.env.decks.A;
  const beats = src.grid.beats;
  const times = detectClicks(r.L, FS).times;
  const rows = times.map((t) => {
    const p = D.positionAt(t);
    const k = Math.round((p - src.centerSec) / src.beatSec);
    return { t, err: ((p - beats[k]) / D.rateAt(t)) * 1000 };
  });
  const gaps = times.slice(1).map((t, i) => ({ t: times[i], dt: t - times[i] }));
  const before = gaps.filter((g) => g.t > 0.55 && g.t + g.dt < 1.2).map((g) => g.dt);
  const after = gaps.filter((g) => g.t > 1.25).map((g) => g.dt);
  return {
    deferredAfterCall, deferredEnd: D.deferredCount, clicks: times.length, firstClick: times[0],
    err: stats(rows.map((x) => x.err)), rateBefore: D.rateAt(0.9), rateAfter: D.rateAt(1.5),
    beatSec: src.beatSec, intervalBefore: stats(before), intervalAfter: stats(after),
  };
}

/** dispose で worklet の曲を捨てるか（FIX-A の7）。dispose のあと、worklet に残っている曲の長さを addBuffers の返り値で見る */
export async function disposeDrops() {
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: FS, sampleRate: FS });
  const deck = await createDeck(clockOf(ctx), 'A');
  await deck.load(toBuffer([sine(440, 1), sine(440, 1)]));
  const node = deck.node;
  deck.dispose();
  await sleep(50);                                       // dispose の送信（止める → dropBuffers）が先に届くまで
  const endAfter = await node.addBuffers([new Float32Array(480)]);   // 捨てていれば 0.01、残っていれば 1.01
  return { endAfter, loaded: deck.loaded, segments: deck.segments().length };
}
