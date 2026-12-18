// E3 の測定一式。ブラウザ内で実行し、結果をJSONにして返す（measure.mjs が呼ぶ）。
import {
  createIsolator, createEq, measureImpulse, measureTone, computedResponse, logFreqs,
  sampleDb, linToDb,
} from './eq.js';

const FMIN = 20, FMAX = 20000;
const r2 = (x) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : x);
const r4 = (x) => (Number.isFinite(x) ? Math.round(x * 1e4) / 1e4 : x);
const r1 = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : x);

function bins(m, lo = FMIN, hi = FMAX) {
  const k0 = Math.ceil(lo / m.binHz), k1 = Math.floor(hi / m.binHz);
  return [k0, k1];
}
function levelAt(m, f) { return sampleDb(m, [f])[0]; }
function windowMax(m, fc, oct = 1 / 3) {
  const [k0, k1] = bins(m, fc * Math.pow(2, -oct), fc * Math.pow(2, oct));
  let mx = -Infinity;
  for (let k = k0; k <= k1; k++) mx = Math.max(mx, m.db[k]);
  return mx;
}
function bandMin(m, lo, hi) {
  const [k0, k1] = bins(m, lo, hi);
  let mn = Infinity, at = 0;
  for (let k = k0; k <= k1; k++) if (m.db[k] < mn) { mn = m.db[k]; at = k * m.binHz; }
  return { db: mn, at };
}
/** 20Hzから上へ向かい、すべてthr以下である最後の周波数。20Hzで既にthrを超えるならnull */
function reachUp(m, thr) {
  const [k0, k1] = bins(m);
  if (m.db[k0] > thr) return null;
  for (let k = k0; k <= k1; k++) if (m.db[k] > thr) return (k - 1) * m.binHz;
  return FMAX;
}
/** 20kHzから下へ向かい、すべてthr以下である最後（最低）の周波数 */
function reachDown(m, thr) {
  const [k0, k1] = bins(m);
  if (m.db[k1] > thr) return null;
  for (let k = k1; k >= k0; k--) if (m.db[k] > thr) return (k + 1) * m.binHz;
  return FMIN;
}
/** 範囲内でthr以下が最も長く続く区間 */
function widestBelow(m, thr, lo, hi) {
  const [k0, k1] = bins(m, lo, hi);
  let best = null, s = -1;
  for (let k = k0; k <= k1 + 1; k++) {
    const below = k <= k1 && m.db[k] <= thr;
    if (below && s < 0) s = k;
    if (!below && s >= 0) {
      const len = Math.log2((k - 1) / s || 1);
      if (!best || len > best.oct) best = { from: s * m.binHz, to: (k - 1) * m.binHz, oct: len };
      s = -1;
    }
  }
  return best && { from: r1(best.from), to: r1(best.to), octaves: r2(best.oct) };
}

const centres = (f1, f2) => ({
  low: Math.sqrt(FMIN * f1), mid: Math.sqrt(f1 * f2), high: Math.sqrt(f2 * FMAX),
});

const GRID = logFreqs(400, FMIN, FMAX);

async function measure(build, sr, f1, f2) {
  const m = await measureImpulse(build, { sampleRate: sr });
  const comp = computedResponse(m.eq, GRID);
  const meas = sampleDb(m, GRID);
  let maxDiff = 0;
  for (let i = 0; i < GRID.length; i++) {
    if (comp.db[i] > -80 && meas[i] > -80) maxDiff = Math.max(maxDiff, Math.abs(comp.db[i] - meas[i]));
  }
  const [k0, k1] = bins(m);
  let mx = -Infinity, mn = Infinity, mxAt = 0, mnAt = 0;
  for (let k = k0; k <= k1; k++) {
    if (m.db[k] > mx) { mx = m.db[k]; mxAt = k * m.binHz; }
    if (m.db[k] < mn) { mn = m.db[k]; mnAt = k * m.binHz; }
  }
  const c = centres(f1, f2);
  const out = {
    maxDb: r2(mx), maxAt: r1(mxAt), minDb: r2(mn), minAt: r1(mnAt),
    vsGetFrequencyResponseMaxDiffDb: r2(maxDiff),
    atDb: {},
  };
  for (const [name, f] of Object.entries({
    '20Hz': 20, 'f1': f1, 'f2': f2, '20kHz': 20000,
    'centerLow': c.low, 'centerMid': c.mid, 'centerHigh': c.high,
  })) out.atDb[name] = r2(levelAt(m, f));
  out.centers = { low: r1(c.low), mid: r1(c.mid), high: r1(c.high) };
  return { m, out, c, rawMaxAbsDev: Math.max(Math.abs(mx), Math.abs(mn)) };
}

/** 絞り切りの評価（isolator：0倍、eq：−26dB）。bandIdx=0/1/2 */
function killMetrics(m, f1, f2, bandIdx, c) {
  const name = ['low', 'mid', 'high'][bandIdx];
  const range = [[FMIN, f1], [f1, f2], [f2, FMAX]][bandIdx];
  const mn = bandMin(m, range[0], range[1]);
  return {
    band: name,
    centerHz: r1(c[name]),
    centerDb: r2(levelAt(m, c[name])),
    centerWindowMaxDb: r2(windowMax(m, c[name])), // 中心±1/3oct内の最大
    bandMinDb: r2(mn.db), bandMinAt: r1(mn.at),
    reach60Up: bandIdx === 0 ? (reachUp(m, -60) && r1(reachUp(m, -60))) : undefined,
    reach60Down: bandIdx === 2 ? (reachDown(m, -60) && r1(reachDown(m, -60))) : undefined,
    widest60InBand: widestBelow(m, -60, range[0], range[1]),
  };
}

async function isoScenario(cfg) {
  const { sr = 48000, order = 4, compensate = true, naiveQ = false, f1 = 250, f2 = 2500 } = cfg;
  const mk = (gains) => (ctx) => createIsolator(ctx, { f1, f2, order, compensate, naiveQ, gains });
  const res = { cfg: { sr, order, compensate, naiveQ, f1, f2 } };

  const flat = await measure(mk([1, 1, 1]), sr, f1, f2);
  res.flat = { ...flat.out, maxAbsDevDb: r4(flat.rawMaxAbsDev),
    biquadCount: flat.m.eq.biquadCount };
  res.kill = [];
  for (let i = 0; i < 3; i++) {
    const g = [1, 1, 1]; g[i] = 0;
    const k = await measure(mk(g), sr, f1, f2);
    res.kill.push({ ...killMetrics(k.m, f1, f2, i, k.c), vsGetFrequencyResponseMaxDiffDb: k.out.vsGetFrequencyResponseMaxDiffDb });
  }
  return res;
}

async function eqScenario(cfg) {
  const { sr = 48000, f1 = 250, f2 = 2500 } = cfg;
  const mk = (gainsDb) => (ctx) => createEq(ctx, { f1, f2, gainsDb });
  const res = { cfg: { sr, f1, f2 } };
  const flat = await measure(mk([0, 0, 0]), sr, f1, f2);
  res.flat = { ...flat.out, maxAbsDevDb: r4(flat.rawMaxAbsDev) };
  res.cut = [];
  for (let i = 0; i < 3; i++) {
    const g = [0, 0, 0]; g[i] = -26;
    const k = await measure(mk(g), sr, f1, f2);
    res.cut.push({ band: ['low', 'mid', 'high'][i], ...k.out, killMetrics: killMetrics(k.m, f1, f2, i, k.c) });
  }
  const all = await measure(mk([-26, -26, -26]), sr, f1, f2);
  res.cutAll = all.out;
  res.boost = [];
  for (let i = 0; i < 3; i++) {
    const g = [0, 0, 0]; g[i] = 6;
    const k = await measure(mk(g), sr, f1, f2);
    res.boost.push({ band: ['low', 'mid', 'high'][i], ...k.out });
  }
  return res;
}

const bypass = (ctx) => { const g = ctx.createGain(); return { input: g, output: g }; };

/** 純音の定常振幅と、インパルス+FFT の値を比べる（独立した確認） */
async function toneCheck(label, build, sr, f1, f2) {
  const m = await measureImpulse(build, { sampleRate: sr });
  const c = centres(f1, f2);
  const freqs = [20, 31.5, 50, 70.7, 100, 160, 250, 400, 790.6, 1250, 2500, 4000, 7071, 12000, 20000];
  const rows = [];
  let maxDiff = 0;
  for (const f of freqs) {
    // OscillatorNode自体の出力は20kHz付近で約−2dB落ちるので、素通し(GainNodeのみ)で測った値を引く
    const ref = await measureTone(bypass, f, { sampleRate: sr });
    const tone = (await measureTone(build, f, { sampleRate: sr })) - ref;
    const fftDb = levelAt(m, f);
    // −80dBより下は測定側のノイズ床の影響が出るので比較から外す
    const d = tone > -80 && fftDb > -80 ? Math.abs(tone - fftDb) : null;
    if (d !== null) maxDiff = Math.max(maxDiff, d);
    rows.push({ f, tone: r2(tone), fft: r2(fftDb) });
  }
  return { label, maxDiffDb: r2(maxDiff), rows, centers: c };
}

/**
 * 1段ぶんの確認：BiquadFilterNode(lowpass/highpass) を f=250Hz で1個だけ置き、Q の指定方法ごとに
 * getFrequencyResponse() と インパルス+FFT の両方で、fc での値・低域/高域の漸近値を読む。
 * Butterworth(線形Q=1/√2)なら fc で −3.01dB。
 */
async function singleStageCheck() {
  const fc = 250;
  const rows = [];
  const cases = [
    { label: 'Q = −3.0103 (dB指定。線形Q=0.7071)', q: linToDb(Math.SQRT1_2) },
    { label: 'Q = 0.7071 をそのまま指定（dB解釈で線形Q≈1.085）', q: Math.SQRT1_2 },
    { label: 'Q = 0（既定値。線形Q=1）', q: 0 },
  ];
  for (const type of ['lowpass', 'highpass']) {
    for (const c of cases) {
      const build = (ctx) => {
        const n = ctx.createBiquadFilter();
        n.type = type; n.frequency.value = fc; n.Q.value = c.q;
        return { input: n, output: n, paths: [{ name: 'x', nodes: [n], gain: null }] };
      };
      const m = await measureImpulse(build, { sampleRate: 48000 });
      const comp = computedResponse(m.eq, new Float32Array([fc, fc / 2, fc * 2]));
      const n = m.eq.input;
      rows.push({
        type, label: c.label, qValueSet: r2(n.Q.value),
        gfrAtFcDb: r2(comp.db[0]), fftAtFcDb: r2(levelAt(m, fc)),
        gfrAtHalfFcDb: r2(comp.db[1]), gfrAtDoubleFcDb: r2(comp.db[2]),
      });
    }
  }
  return rows;
}

export async function runSuite() {
  const t0 = performance.now();
  const R = { userAgent: navigator.userAgent, date: new Date().toISOString() };
  // 実際のAudioContextの既定サンプルレート（参考）
  try { const a = new AudioContext(); R.defaultSampleRate = a.sampleRate; await a.close(); } catch { R.defaultSampleRate = null; }

  R.singleStage = await singleStageCheck();

  R.isolator = {};
  R.isolator.lr4_48k = await isoScenario({ sr: 48000, order: 4 });
  R.isolator.lr4_44k = await isoScenario({ sr: 44100, order: 4 });
  R.isolator.lr8_48k = await isoScenario({ sr: 48000, order: 8 });
  R.isolator.lr8_44k = await isoScenario({ sr: 44100, order: 8 });
  // 落とし穴・補正の効果
  R.isolator.lr4_noComp = await isoScenario({ sr: 48000, order: 4, compensate: false });
  R.isolator.lr4_naiveQ = await isoScenario({ sr: 48000, order: 4, naiveQ: true });

  R.eq = {};
  R.eq.f48k = await eqScenario({ sr: 48000 });
  R.eq.f44k = await eqScenario({ sr: 44100 });

  // 帯域単独（他を0）のクロスオーバー点の値：LR4なら −6.02dB のはず
  R.solo = {};
  for (const order of [4, 8]) {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const g = [0, 0, 0]; g[i] = 1;
      const m = await measureImpulse((ctx) => createIsolator(ctx, { order, gains: g }), { sampleRate: 48000 });
      out.push({ band: ['low', 'mid', 'high'][i], atF1: r2(levelAt(m, 250)), atF2: r2(levelAt(m, 2500)) });
    }
    R.solo['lr' + order] = out;
  }

  // 純音による確認
  R.tone = [];
  const mkI = (order, gains) => (ctx) => createIsolator(ctx, { order, gains });
  for (const order of [4, 8]) {
    R.tone.push(await toneCheck(`isolator LR${order} flat`, mkI(order, [1, 1, 1]), 48000, 250, 2500));
    for (let i = 0; i < 3; i++) {
      const g = [1, 1, 1]; g[i] = 0;
      R.tone.push(await toneCheck(`isolator LR${order} kill ${['low', 'mid', 'high'][i]}`, mkI(order, g), 48000, 250, 2500));
    }
  }
  R.tone.push(await toneCheck('eq flat', (ctx) => createEq(ctx, { gainsDb: [0, 0, 0] }), 48000, 250, 2500));
  for (let i = 0; i < 3; i++) {
    const g = [0, 0, 0]; g[i] = -26;
    R.tone.push(await toneCheck(`eq cut ${['low', 'mid', 'high'][i]} -26dB`, (ctx) => createEq(ctx, { gainsDb: g }), 48000, 250, 2500));
  }

  // 境目の周波数を振ったときの絞り切りの深さ（48kHz）
  R.sweep = [];
  const combos = [];
  for (const f1 of [120, 150, 200, 250, 300, 400]) combos.push([f1, 2500]);
  for (const f2 of [1500, 2000, 3500, 5000]) combos.push([250, f2]);
  for (const order of [4, 8]) {
    for (const [f1, f2] of combos) {
      const s = await isoScenario({ sr: 48000, order, f1, f2 });
      R.sweep.push({
        order, f1, f2,
        flatMaxAbsDevDb: s.flat.maxAbsDevDb,
        killLow: { reach60UpHz: s.kill[0].reach60Up, centerDb: s.kill[0].centerDb, centerWindowMaxDb: s.kill[0].centerWindowMaxDb },
        killMid: { centerDb: s.kill[1].centerDb, centerWindowMaxDb: s.kill[1].centerWindowMaxDb, bandMinDb: s.kill[1].bandMinDb, widest60: s.kill[1].widest60InBand },
        killHigh: { reach60DownHz: s.kill[2].reach60Down, centerDb: s.kill[2].centerDb, centerWindowMaxDb: s.kill[2].centerWindowMaxDb },
      });
    }
  }
  R.elapsedSec = r1((performance.now() - t0) / 1000);
  return R;
}
