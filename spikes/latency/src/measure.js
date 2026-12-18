// S2（2デッキの相対表示の精度）と E4（再生中の負荷）の測定。
// scripts/measure.mjs がヘッドレス Chrome で measure.html を開き、window.run(名前, 設定) を呼ぶ。
import { Deck, offsetMs } from './deck.js';
import { createMixer } from './mixer.js';
import { createRecorder } from './recorder.js';
import { FS, clickTrain, drumLoop, voiceLike } from './signals.js';
import { stats } from './analysis.js';
import { createViz } from './viz.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const Q = 128;
const quantize = (t) => (Math.round((t * FS) / Q) * Q) / FS;
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const r4 = (v) => Math.round(v * 1e4) / 1e4;

// ---------------------------------------------------------------
// 音源

/** クリック列を、片方のチャンネルだけに入れたステレオにする（A は左、B は右。混ぜた出力から2デッキを分けて測るため） */
function clickStereo(bpm, dur, side) {
  const c = clickTrain(bpm, dur);
  const z = new Float32Array(c.data.length);
  const ch = side === 'L' ? [c.data, z] : [z, c.data];
  return { ch, grid: { beatSec: c.beatSec, firstBeatSec: c.clickCenterSec } };
}

/** K6 と同じ合成曲（ドラム＋声に似せた音、ステレオ） */
function makeTrack(sec, bpm = 124) {
  const d = drumLoop(bpm, sec);
  const v = voiceLike(Math.min(sec, 40));
  const L = new Float32Array(d.length), R = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) {
    const vv = v[i % v.length] * 0.4;
    L[i] = 0.7 * d[i] + vv;
    R[i] = 0.6 * d[i] + vv;
  }
  return [L, R];
}

// ---------------------------------------------------------------
// 分析

/**
 * 出力のクリックを、予定の時刻を使わずに検出する（しきい値を越えた塊ごとに、±8ms の二乗の重心）。
 * 戻り値は秒（出力の先頭からの時刻）。
 */
export function detectClicks(x, fs, { thr = 0.25, gapMs = 30, halfMs = 8 } = {}) {
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const th = peak * thr;
  const gap = (gapMs / 1000) * fs, half = Math.round((halfMs / 1000) * fs);
  const out = [];
  let i = 0;
  while (i < x.length) {
    if (Math.abs(x[i]) < th) { i++; continue; }
    let a = i, b = i, j = i;
    while (j < x.length && j - b < gap) { if (Math.abs(x[j]) >= th) b = j; j++; }
    const mid = Math.round((a + b) / 2);
    let sw = 0, swi = 0;
    for (let k = Math.max(0, mid - half); k <= Math.min(x.length - 1, mid + half); k++) {
      const e = x[k] * x[k];
      sw += e; swi += e * k;
    }
    out.push(swi / sw / fs);
    i = j;
  }
  return { times: out, peak };
}

/** A のクリックごとに、いちばん近い B のクリックとの差（実際のずれ、ms。正＝B が遅い） */
function actualOffsets(tA, tB, beatOutSec) {
  const res = [];
  let j = 0;
  for (const ta of tA) {
    while (j + 1 < tB.length && Math.abs(tB[j + 1] - ta) <= Math.abs(tB[j] - ta)) j++;
    if (!tB.length) break;
    const d = tB[j] - ta;
    if (Math.abs(d) > 0.45 * beatOutSec) continue; // どちらの拍と組むかあいまいなものは除く
    res.push({ t: ta, actualMs: d * 1000 });
  }
  return res;
}

function summarizeErrors(rows, key = 'errMs') {
  const e = rows.map((r) => r[key]);
  const s = stats(e);
  if (!s) return null;
  return { ...s, within3ms: e.filter((v) => Math.abs(v) <= 3).length / e.length };
}

// ---------------------------------------------------------------
// 描き出し（OfflineAudioContext）

async function renderTwoDecks({ dur, srcA, srcB, order = 8, setup, actions = [], configure }) {
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.round(dur * FS), sampleRate: FS });
  const A = await Deck.create(ctx, srcA.ch, srcA.grid, { configure });
  const B = await Deck.create(ctx, srcB.ch, srcB.grid, { configure });
  const mixer = createMixer(ctx, [A.node, B.node], { order, analyser: true });
  if (setup) await setup({ ctx, A, B, mixer });
  const byTime = new Map();
  for (const a of actions) {
    const t = quantize(a.t);
    if (!byTime.has(t)) byTime.set(t, []);
    byTime.get(t).push(a.fn);
  }
  for (const [t, fns] of byTime) {
    ctx.suspend(t).then(async () => {
      for (const fn of fns) await fn({ ctx, A, B, mixer });
      ctx.resume();
    });
  }
  const t0 = performance.now();
  const out = await ctx.startRendering();
  return { L: out.getChannelData(0), R: out.getChannelData(1), A, B, mixer, wallMs: performance.now() - t0 };
}

/** 描き出した結果から、表示のずれと実際のずれを比べる */
function compareOffline({ L, R, A, B }, { skipSec = 0.3 } = {}) {
  const dA = detectClicks(L, FS), dB = detectClicks(R, FS);
  // デッキ間のもれ（A の出力に B のクリックが漏れていないか）
  const tA = dA.times.filter((t) => t > skipSec), tB = dB.times.filter((t) => t > skipSec);
  const beatOut = B.grid.beatSec / 1.1;
  // 1デッキごとの位置の誤差（K2 と同じ考え方）：実際のクリックの時刻で、写しの表から求めた拍の位相が整数からどれだけずれているか（ms、正＝実際の音が遅い）
  const posErr = (deck, t) => {
    const ph = deck.beatPhaseAt(t);
    if (ph === null) return null;
    return ((ph - Math.round(ph)) * deck.grid.beatSec * 1000) / deck.rateAt(t);
  };
  const all = actualOffsets(tA, tB, beatOut).map((r) => {
    const disp = offsetMs(A, B, r.t);
    const eA = posErr(A, r.t), eB = posErr(B, r.t + r.actualMs / 1000);
    // posErrMs：2デッキの位置の誤差の差。B の速度が A と B のクリックの間で一定なら errMs と一致する
    return { ...r, dispMs: disp, errMs: disp - r.actualMs, eA, eB, posErrMs: eA - eB };
  });
  const rows = all.filter((r) => r.dispMs !== null && Math.abs(r.dispMs) < 0.4 * B.grid.beatSec * 1000);
  return {
    clicksA: tA.length, clicksB: tB.length, pairs: rows.length,
    actual: stats(rows.map((r) => r.actualMs)),
    display: stats(rows.map((r) => r.dispMs)),
    error: summarizeErrors(rows),
    posError: summarizeErrors(rows, 'posErrMs'),
    perDeckA: stats(rows.map((r) => r.eA)), perDeckB: stats(rows.map((r) => r.eB)),
    pass: rows.length > 0 && rows.every((r) => Math.abs(r.errMs) <= 3),
    worst: rows.slice().sort((a, b) => Math.abs(b.errMs) - Math.abs(a.errMs)).slice(0, 5),
    rows,
  };
}

const K = {};

/** S2：一定の速度で、既知のずれ（offsetMs）をつけて2デッキを鳴らす */
K.s2const = async ({ offset = 0, rateA = 1, rateB = 1, dur = 60, keylockB = true, eqB = null, order = 8, start = 0.2 } = {}) => {
  const srcA = clickStereo(128, dur * 1.2 + 2, 'L');
  const srcB = clickStereo(128, dur * 1.2 + 2, 'R');
  const r = await renderTwoDecks({
    dur, srcA, srcB, order,
    setup: async ({ A, B, mixer }) => {
      A.rate = rateA; B.rate = rateB; B.keylock = keylockB;
      if (eqB) eqB.forEach((g, i) => mixer.channels[1].eq.setBand(i, g));
      // 0.1秒以上先に頭出しを予約する（K8）。B は offset ms ずらす
      await A.cue(0, start);
      await B.cue(0, start + offset / 1000);
    },
  });
  const c = compareOffline(r);
  delete c.rows;
  return { cond: { offset, rateA, rateB, dur, keylockB, eqB, order }, renderWallMs: r.wallMs, nominalMs: offset, ...c };
};

/**
 * S2：A は 128BPM・速度1。B は 126BPM の音源を、速度 1 → 128/126 → 1 と動かす（つまみを押し続ける操作の再現）。
 * mode: 'now'（すぐ反映）、'lead'（lead 秒先に予約）。tickSec ごとに少しずつ変える。
 */
K.s2ramp = async ({ mode = 'now', lead = 0.07, tickSec = 0.016, offset = -94, dur = 44, rampSec = 8, popHorizon = 0 } = {}) => {
  const srcA = clickStereo(128, dur * 1.2 + 2, 'L');
  const srcB = clickStereo(126, dur * 1.2 + 2, 'R');
  const target = 128 / 126;
  const plan = []; // [t, rate]
  const seg = (t0, t1, r0, r1) => {
    for (let t = t0; t <= t1 + 1e-9; t += tickSec) plan.push([t, r4(r0 + ((r1 - r0) * (t - t0)) / (t1 - t0))]);
  };
  seg(2, 2 + rampSec, 1, target);
  seg(2 + rampSec + 10, 2 + 2 * rampSec + 10, target, 1);
  const actions = plan.map(([t, rate]) => ({
    t,
    fn: ({ ctx, B }) => (mode === 'now' ? B.setRate(rate) : B.setRate(rate, ctx.currentTime + lead)),
  }));
  const r = await renderTwoDecks({
    dur, srcA, srcB, actions,
    setup: async ({ A, B }) => { B.popHorizon = popHorizon; await A.cue(0, 0.2); await B.cue(0, 0.2 + offset / 1000); },
  });
  const c = compareOffline(r);
  c.series = c.rows.filter((_, i) => i % 4 === 0).map((x) => [r4(x.t), r4(x.actualMs), r4(x.dispMs)]);
  c.posErrorAll = summarizeErrors(c.rows, 'posErrMs');
  delete c.rows;
  // 実際に B の速度が変わったか（写しの表で最後に効いた速度）
  const lastRates = r.B.log.slice(-3).map((s) => s.rate);
  return { cond: { mode, lead, tickSec, offset, dur, rampSec, popHorizon, changes: plan.length }, lastRates, ...c };
};

/** S2：両デッキの速度を 1〜5 秒ごとに 0.92〜1.08 の乱数に変える（K2 の2デッキ版） */
K.s2random = async ({ mode = 'now', lead = 0.07, dur = 300, seed = 7, offset = 5 } = {}) => {
  const srcA = clickStereo(128, dur * 1.2 + 5, 'L');
  const srcB = clickStereo(128, dur * 1.2 + 5, 'R');
  const rnd = rng(seed);
  const actions = [];
  for (const which of ['A', 'B']) {
    let t = 1 + rnd() * 2;
    while (t < dur - 1) {
      const rate = r4(0.92 + rnd() * 0.16);
      actions.push({ t, fn: (o) => (mode === 'now' ? o[which].setRate(rate) : o[which].setRate(rate, o.ctx.currentTime + lead)) });
      t += 1 + rnd() * 4;
    }
  }
  const r = await renderTwoDecks({
    dur, srcA, srcB, actions,
    setup: async ({ A, B }) => { await A.cue(0, 0.2); await B.cue(0, 0.2 + offset / 1000); },
  });
  const c = compareOffline(r);
  // 速度を変えた直後（120ms 以内）とそれ以外に分ける
  const changeTimes = [...r.A.log, ...r.B.log].map((s) => s.output).sort((a, b) => a - b);
  // 「速度の変更の直後」：A と B のクリックのどちらかが、どちらかのデッキの変更から 120ms 以内
  // 「間に変更」：A のクリックと B のクリックの間に、どちらかのデッキの変更が入った（表示は今の速度で先を見積もるので、定義上ずれる）
  const near = (x) => {
    const t1 = Math.min(x.t, x.t + x.actualMs / 1000), t2 = Math.max(x.t, x.t + x.actualMs / 1000);
    return changeTimes.some((ct) => ct <= t2 && t1 - ct < 0.12);
  };
  const between = (x) => {
    const t1 = Math.min(x.t, x.t + x.actualMs / 1000), t2 = Math.max(x.t, x.t + x.actualMs / 1000);
    return changeTimes.some((ct) => ct > t1 && ct <= t2);
  };
  const rows = c.rows || [];
  delete c.rows;
  const steady = rows.filter((x) => !near(x));
  return { cond: { mode, lead, dur, seed, offset, changes: actions.length }, ...c,
    passSteady: steady.every((x) => Math.abs(x.errMs) <= 3),
    errorSteady: summarizeErrors(steady),
    errorAfterChange: summarizeErrors(rows.filter((x) => near(x))),
    errorChangeBetween: summarizeErrors(rows.filter((x) => between(x))),
    posErrorSteady: summarizeErrors(steady, 'posErrMs'),
    posErrorAfterChange: summarizeErrors(rows.filter((x) => near(x)), 'posErrMs'),
    errorSmallOffset: summarizeErrors(rows.filter((x) => Math.abs(x.actualMs) <= 50)),
    errorSmallOffsetSteady: summarizeErrors(steady.filter((x) => Math.abs(x.actualMs) <= 50)) };
};

// ---------------------------------------------------------------
// 実時間（AudioContext）

async function makeRealtime({ srcA, srcB, order = 8, viz = false }) {
  const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  const A = await Deck.create(ctx, srcA.ch, srcA.grid);
  const B = await Deck.create(ctx, srcB.ch, srcB.grid);
  const mixer = createMixer(ctx, [A.node, B.node], { order, analyser: true });
  return { ctx, A, B, mixer };
}

/**
 * S2（実時間）：requestAnimationFrame ごとに、表示のずれを計算して記録する。
 *   表示の時刻 = getOutputTimestamp() の contextTime を performance.now() で外挿した値（今スピーカーから出ている音の時刻）。
 * script: 'const'（offset ms ずらして一定）、'ramp'（B を 126→128 に動かす）
 */
K.s2realtime = async ({ script = 'const', offset = 0, dur = 20, mode = 'now', lead = 0.07, draw = true } = {}) => {
  const srcA = clickStereo(128, dur * 1.3 + 5, 'L');
  const srcB = clickStereo(script === 'ramp' ? 126 : 128, dur * 1.3 + 5, 'R');
  const { ctx, A, B, mixer } = await makeRealtime({ srcA, srcB });
  const rec = await createRecorder(ctx, dur + 3);
  mixer.out.connect(rec.node);
  const vz = draw ? createViz(document.getElementById('viz'), mixer, { A, B }) : null;
  await sleep(300);
  const startStats = ctx.playbackStats?.toJSON();
  const t0 = ctx.currentTime + 0.15;
  await A.cue(0, t0);
  await B.cue(0, t0 + offset / 1000);
  const frames = [];
  const target = 128 / 126;
  const startPerf = performance.now();
  let lastRate = 1;
  await new Promise((resolve) => {
    const step = () => {
      const now = performance.now();
      const el = (now - startPerf) / 1000;
      const ts = ctx.getOutputTimestamp();
      const tAud = ts.contextTime + (now - ts.performanceTime) / 1000;
      const tCur = ctx.currentTime;
      if (script === 'ramp') {
        // 2〜10秒で 1→target、20〜28秒で target→1、それ以降は繰り返し
        const ph = el % 30;
        let rate = ph < 2 ? 1 : ph < 10 ? 1 + ((target - 1) * (ph - 2)) / 8 : ph < 20 ? target : ph < 28 ? target - ((target - 1) * (ph - 20)) / 8 : 1;
        rate = r4(rate);
        if (rate !== lastRate) {
          lastRate = rate;
          if (mode === 'now') B.setRate(rate); else B.setRate(rate, ctx.currentTime + lead);
        }
      }
      const disp = offsetMs(A, B, tAud);
      frames.push({ perf: now, tAud, tCur, ctxTs: ts.contextTime, disp, dispCur: offsetMs(A, B, tCur) });
      if (vz) vz.draw({ offsetMs: disp });
      if (el < dur) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
  await sleep(500);
  const pstats = ctx.playbackStats?.toJSON();
  const info = { baseLatency: ctx.baseLatency, outputLatency: ctx.outputLatency };
  await ctx.close();
  if (vz) vz.clear();

  const off = rec.firstFrame / FS;
  const n = rec.lastFrame - rec.firstFrame;
  const L = rec.L.subarray(0, n), R = rec.R.subarray(0, n);
  const tA = detectClicks(L, FS).times.map((t) => t + off).filter((t) => t > t0 + 0.05);
  const tB = detectClicks(R, FS).times.map((t) => t + off).filter((t) => t > t0 + 0.05);
  const pairs = actualOffsets(tA, tB, B.grid.beatSec / 1.1);
  // (1) 写しの表から、A のクリックの時刻で計算した表示（描き出しと同じ比べ方）
  const rowsMap = pairs.map((p) => {
    const d = offsetMs(A, B, p.t);
    return { ...p, dispMs: d, errMs: d - p.actualMs };
  }).filter((r) => r.dispMs !== null && Math.abs(r.dispMs) < 0.4 * B.grid.beatSec * 1000);
  // (2) rAF ごとの表示と、その時刻での実際のずれ（前後の A のクリックの値を直線で補間）
  const rowsFrame = [];
  for (const f of frames) {
    if (f.disp === null) continue;
    let k = pairs.findIndex((p) => p.t > f.tAud);
    if (k <= 0) continue;
    const p0 = pairs[k - 1], p1 = pairs[k];
    if (p1.t - p0.t > 0.6 || Math.abs(p1.actualMs - p0.actualMs) > 30) continue; // 組が抜けた区間、畳み込みの境目は除く
    const act = p0.actualMs + ((p1.actualMs - p0.actualMs) * (f.tAud - p0.t)) / (p1.t - p0.t);
    if (Math.abs(f.disp - act) > 100) continue;
    rowsFrame.push({ t: f.tAud, dispMs: f.disp, actualMs: act, errMs: f.disp - act, errCurMs: f.dispCur - act });
  }
  const iv = [];
  for (let i = 1; i < frames.length; i++) iv.push(frames[i].perf - frames[i - 1].perf);
  const tsLag = frames.map((f) => (f.tCur - f.tAud) * 1000);
  return {
    cond: { script, offset, dur, mode, lead, draw },
    clicksA: tA.length, clicksB: tB.length,
    actual: stats(rowsMap.map((r) => r.actualMs)),
    errorAtClicks: summarizeErrors(rowsMap),
    errorPerFrame: summarizeErrors(rowsFrame),
    errorPerFrameIfCurrentTime: summarizeErrors(rowsFrame, 'errCurMs'),
    pass: rowsMap.length > 0 && rowsMap.every((r) => Math.abs(r.errMs) <= 3) && rowsFrame.every((r) => Math.abs(r.errMs) <= 3),
    frameIntervalMs: stats(iv),
    currentTimeMinusAudibleMs: stats(tsLag),
    playbackStats: pstats, startStats, ...info,
    worstFrames: rowsFrame.slice().sort((a, b) => Math.abs(b.errMs) - Math.abs(a.errMs)).slice(0, 5),
  };
};

// ---------------------------------------------------------------
// E4：再生中の負荷

/**
 * 実時間で dur 秒、2デッキ＋EQ（order）＋AnalyserNode（fftSize 2048、デッキごと）を鳴らし、rAF で Canvas に描く。
 * 音切れは keylock の K6 と同じく AudioContext.playbackStats の underrunEvents で数える。
 */
K.e4realtime = async ({ dur = 600, order = 8, draw = true, loopSec = 120 } = {}) => {
  const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  const decks = [];
  for (let i = 0; i < 2; i++) {
    const tr = makeTrack(loopSec + 5, i ? 126 : 124);
    decks.push(await Deck.create(ctx, tr, { beatSec: 60 / (i ? 126 : 124) }));
  }
  const mixer = createMixer(ctx, decks.map((d) => d.node), { order, analyser: true, fftSize: 2048 });
  const vz = draw ? createViz(document.getElementById('viz'), mixer, { A: decks[0], B: decks[1] }) : null;
  for (const [i, d] of decks.entries()) {
    d.rate = i ? 0.99 : 1.01;
    await d.node.schedule({ active: true, input: 0, rate: d.rate, semitones: 0, output: ctx.currentTime + 0.15, loopStart: 0, loopEnd: loopSec });
  }
  await sleep(300);
  const startStats = ctx.playbackStats?.toJSON(); // 準備中（デッキの用意）の音切れを差し引くため
  const c0 = ctx.currentTime, p0 = performance.now();
  const iv = [], drawMs = [];
  let frames = 0, last = performance.now();
  let running = true;
  const loop = () => {
    if (!running) return;
    const now = performance.now();
    iv.push(now - last); last = now;
    frames++;
    if (vz) {
      const a = performance.now();
      const ts = ctx.getOutputTimestamp();
      const t = ts.contextTime + (now - ts.performanceTime) / 1000;
      vz.draw({ offsetMs: offsetMs(decks[0], decks[1], t) });
      drawMs.push(performance.now() - a);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const rnd = rng(3);
  const checkpoints = [];
  let sec = 0;
  while (ctx.currentTime - c0 < dur) {
    await sleep(1000);
    sec++;
    for (const d of decks) d.setRate(r4(Math.min(1.08, Math.max(0.92, d.rate + (rnd() - 0.5) * 0.004))));
    mixer.setCrossfader(0.5 + 0.5 * Math.sin(sec / 10));
    // EQ のつまみも動かす（帯域を順に 0〜1.5 倍）
    if (order) mixer.channels[sec % 2].eq.gainNodes[sec % 3].gain.setTargetAtTime(rnd() * 1.5, ctx.currentTime, 0.05);
    if (sec % 30 === 0) checkpoints.push({ t: ctx.currentTime - c0, stats: ctx.playbackStats?.toJSON(), fps: frames / ((performance.now() - p0) / 1000) });
  }
  running = false;
  await sleep(1500);
  const finalStats = ctx.playbackStats?.toJSON();
  await ctx.close();
  if (vz) vz.clear();
  const ivs = iv.slice(1);
  return {
    cond: { dur, order, draw, fftSize: 2048, loopSec },
    biquadsPerChannel: mixer.biquadsPerChannel,
    startStats,
    finalStats,
    underrunEventsDuringPlay: finalStats && startStats ? finalStats.underrunEvents - startStats.underrunEvents : null,
    underrunSecDuringPlay: finalStats && startStats ? r4(finalStats.underrunDuration - startStats.underrunDuration) : null,
    wallSec: (performance.now() - p0) / 1000,
    fps: frames / ((performance.now() - p0) / 1000),
    frameIntervalMs: stats(ivs),
    framesOver20ms: ivs.filter((v) => v > 20).length,
    framesOver34ms: ivs.filter((v) => v > 34).length,
    drawMs: stats(drawMs),
    checkpoints,
  };
};

/** 音切れの数え方の陽性対照（keylock の k6control と同じ）：音声スレッドで1量子ごとに spinMs の空回り */
K.control = async ({ dur = 6, spinMs = 4 } = {}) => {
  const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  const code = `class Spin extends AudioWorkletProcessor { constructor(o){super(); this.on=false; this.port.onmessage=(e)=>{this.on=e.data;};}
    process(i, o) { if (this.on) { const t = Date.now(); while (Date.now() - t < ${spinMs}) {} } return true; } }
    registerProcessor('spin', Spin);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  const node = new AudioWorkletNode(ctx, 'spin');
  node.connect(ctx.destination);
  const osc = new OscillatorNode(ctx); osc.connect(ctx.destination); osc.start();
  await sleep(2000);
  const before = ctx.playbackStats?.toJSON();
  node.port.postMessage(true);
  await sleep(dur * 1000);
  node.port.postMessage(false);
  await sleep(2000);
  const after = ctx.playbackStats?.toJSON();
  await ctx.close();
  return { spinMsPerQuantum: spinMs, quantumMs: (128 / FS) * 1000, before, after };
};

/**
 * E4 の余裕：2デッキ＋EQ（order）＋描画を鳴らしながら、音声スレッドに「決まった回数の計算」を足していき、
 * 音切れが出はじめる回数を探す。回数が多いほど、音声スレッドに余裕がある。
 */
K.e4headroom = async ({ order = 8, steps = [0, ...Array.from({ length: 23 }, (_, i) => 34 + i)], unit = 2000, stepSec = 3, draw = true } = {}) => {
  const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  const code = `class Load extends AudioWorkletProcessor { constructor(o){super(); this.n=0; this.acc=0; this.port.onmessage=(e)=>{this.n=e.data;};}
    process(i, o) { let a = this.acc; for (let k = 0; k < this.n; k++) a = Math.sin(a + k); this.acc = a; return true; } }
    registerProcessor('load', Load);`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  const load = new AudioWorkletNode(ctx, 'load');
  load.connect(ctx.destination);
  const decks = [];
  for (let i = 0; i < 2; i++) decks.push(await Deck.create(ctx, makeTrack(65, 124), { beatSec: 60 / 124 }));
  const mixer = createMixer(ctx, decks.map((d) => d.node), { order, analyser: true });
  const vz = draw ? createViz(document.getElementById('viz'), mixer, { A: decks[0], B: decks[1] }) : null;
  for (const d of decks) await d.node.schedule({ active: true, input: 0, rate: 1.01, semitones: 0, output: ctx.currentTime + 0.15, loopStart: 0, loopEnd: 60 });
  let running = true;
  const loop = () => { if (!running) return; if (vz) vz.draw({ offsetMs: 0 }); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  // 1 単位あたりの時間（メインスレッドで計る。音声スレッドとは別の目安）
  const tc = performance.now(); let a = 0; for (let k = 0; k < unit * 20; k++) a = Math.sin(a + k); const unitMs = (performance.now() - tc) / 20;
  await sleep(1500);
  const res = [];
  for (const s of steps) {
    if (res.filter((r) => r.underrunEvents > 0).length >= 3) break; // 3段続けて音切れが出たら打ち切る
    load.port.postMessage(s * unit);
    await sleep(500);
    const b = ctx.playbackStats?.toJSON();
    await sleep(stepSec * 1000);
    const e = ctx.playbackStats?.toJSON();
    res.push({ units: s, approxMsPerQuantum: s * unitMs, underrunEvents: e.underrunEvents - b.underrunEvents, underrunSec: r4(e.underrunDuration - b.underrunDuration) });
  }
  running = false;
  await ctx.close();
  if (vz) vz.clear();
  const first = res.find((r) => r.underrunEvents > 0);
  return { cond: { order, unit, stepSec, draw }, unitMsMainThread: unitMs, quantumMs: (128 / FS) * 1000, steps: res, firstUnderrunUnits: first ? first.units : null, ignoreA: a };
};

/** E4（処理の速さ）：同じ構成を OfflineAudioContext で dur 秒描き出し、かかった時間を測る */
K.e4offline = async ({ dur = 60, order = 8, stretch = true, repeat = 3 } = {}) => {
  const walls = [];
  for (let r = 0; r < repeat; r++) {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: dur * FS, sampleRate: FS });
    const nodes = [];
    for (let i = 0; i < 2; i++) {
      const tr = makeTrack(dur + 5, 124);
      if (stretch) {
        const d = await Deck.create(ctx, tr, { beatSec: 60 / 124 });
        d.rate = i ? 0.98 : 1.02;
        await d.cue(0);
        nodes.push(d.node);
      } else {
        const buf = new AudioBuffer({ length: tr[0].length, numberOfChannels: 2, sampleRate: FS });
        tr.forEach((c, k) => buf.copyToChannel(c, k));
        const s = new AudioBufferSourceNode(ctx, { buffer: buf });
        s.start();
        nodes.push(s);
      }
    }
    createMixer(ctx, nodes, { order, analyser: true });
    const t0 = performance.now();
    await ctx.startRendering();
    walls.push((performance.now() - t0) / 1000);
  }
  walls.sort((a, b) => a - b);
  const med = walls[Math.floor(walls.length / 2)];
  return { cond: { dur, order, stretch, repeat }, wallSec: walls, medianWallSec: med, realtimeFactor: dur / med };
};

window.K = K;
window.run = async (name, opts = {}) => K[name](opts);
window.ready = true;
