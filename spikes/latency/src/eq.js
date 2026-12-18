// spikes/eq/src/eq.js をそのまま写した（E3 で測った実装）。変更していない。
// dj-anatomy 技術検証 E3：3バンドEQ（EQ型／アイソレーター型）
// ブラウザ（ES module）専用。ページ(index.html)と測定(measure.mjs 経由)の両方から使う。

export const dbToLin = (db) => Math.pow(10, db / 20);
export const linToDb = (lin) => 20 * Math.log10(lin);

// ---------------------------------------------------------------
// Butterworth 各2次セクションの Q（線形）。
// LR4 = Butterworth 2次(Q=1/√2) を2段、LR8 = Butterworth 4次(Q=0.5412, 1.3066) を2段。
const BW_Q = {
  1: [Math.SQRT1_2],                 // 2次
  2: [0.5411961001461969, 1.3065629648763766], // 4次
};

/** LRの次数（4 または 8）に応じて、LP/HPの各セクションのQ（線形）を返す。 */
function lrSections(order) {
  const bw = order === 8 ? BW_Q[2] : BW_Q[1];
  return [...bw, ...bw];
}
/** 足し戻しの位相補正（オールパス）の各セクションのQ（線形）。 */
function allpassSections(order) {
  return order === 8 ? BW_Q[2] : BW_Q[1];
}

/**
 * BiquadFilterNode を作る。
 * 重要：Web Audio の lowpass / highpass の Q は「dB」で、線形Q = 10^(Q/20)。
 * （allpass・peaking の Q は線形）。Butterworthの線形Q=0.7071を得るには Q = −3.0103 dB と書く。
 * naiveQ=true のときは線形Qの数値をそのまま入れる（落とし穴の再現用）。
 */
function biquad(ctx, type, freq, qLin, { naiveQ = false } = {}) {
  const n = ctx.createBiquadFilter();
  n.type = type;
  n.frequency.value = freq;
  if (type === 'lowpass' || type === 'highpass') {
    n.Q.value = naiveQ ? qLin : linToDb(qLin);
  } else {
    n.Q.value = qLin;
  }
  return n;
}

function chain(nodes) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes;
}

// ---------------------------------------------------------------
// アイソレーター型
//   in ─ LP1 ─ AP2(補正) ─ gLow ──────────────┐
//   in ─ HP1 ─┬─ LP2 ─ gMid ──────────────────┼→ out
//             └─ HP2 ─ gHigh ─────────────────┘
// 合計 = AP2·LP1 + HP1·(LP2+HP2) = AP2·(LP1+HP1) = AP1·AP2（振幅は平坦、位相のみ回る）

/**
 * @param {BaseAudioContext} ctx
 * @param {{f1?:number,f2?:number,order?:4|8,compensate?:boolean,naiveQ?:boolean,gains?:number[]}} opt
 */
export function createIsolator(ctx, opt = {}) {
  const { f1 = 250, f2 = 2500, order = 4, compensate = true, naiveQ = false } = opt;
  const gains = opt.gains ?? [1, 1, 1];
  const secs = lrSections(order);
  const apSecs = allpassSections(order);
  const q = (type, f, qs) => qs.map((x) => biquad(ctx, type, f, x, { naiveQ }));

  const input = ctx.createGain();
  const output = ctx.createGain();
  const lp1 = chain(q('lowpass', f1, secs));
  const ap2 = compensate ? chain(apSecs.map((x) => biquad(ctx, 'allpass', f2, x))) : [];
  const hp1 = chain(q('highpass', f1, secs));
  const lp2 = chain(q('lowpass', f2, secs));
  const hp2 = chain(q('highpass', f2, secs));
  const gLow = ctx.createGain();
  const gMid = ctx.createGain();
  const gHigh = ctx.createGain();
  [gLow, gMid, gHigh].forEach((g, i) => (g.gain.value = gains[i]));

  // 低域
  input.connect(lp1[0]);
  let tail = lp1[lp1.length - 1];
  if (ap2.length) {
    chain(ap2);
    tail.connect(ap2[0]);
    tail = ap2[ap2.length - 1];
  }
  tail.connect(gLow);
  // 中・高域
  input.connect(hp1[0]);
  hp1[hp1.length - 1].connect(lp2[0]);
  hp1[hp1.length - 1].connect(hp2[0]);
  lp2[lp2.length - 1].connect(gMid);
  hp2[hp2.length - 1].connect(gHigh);
  [gLow, gMid, gHigh].forEach((g) => g.connect(output));

  const paths = [
    { name: 'low', nodes: [...lp1, ...ap2], gain: gLow },
    { name: 'mid', nodes: [...hp1, ...lp2], gain: gMid },
    { name: 'high', nodes: [...hp1, ...hp2], gain: gHigh },
  ];
  return {
    kind: 'isolator',
    input,
    output,
    paths,
    gainNodes: [gLow, gMid, gHigh],
    biquadCount: lp1.length + ap2.length + hp1.length + lp2.length + hp2.length,
    /** 帯域のゲイン（線形、0〜2）。 */
    setBand(i, lin) { [gLow, gMid, gHigh][i].gain.value = lin; },
    getBand(i) { return [gLow, gMid, gHigh][i].gain.value; },
    /** 境目の周波数を変える（ノードは作り直さず frequency だけ動かす）。 */
    setCrossovers(a, b) {
      [...lp1, ...hp1].forEach((n) => (n.frequency.value = a));
      [...lp2, ...hp2, ...ap2].forEach((n) => (n.frequency.value = b));
    },
  };
}

// ---------------------------------------------------------------
// EQ型：lowshelf(f1) → peaking(√(f1·f2)) → highshelf(f2)。各帯域 −26〜+6 dB。
export const EQ_MIN_DB = -26;
export const EQ_MAX_DB = 6;

/** 中域ピーキングのQ：帯域幅 N = log2(f2/f1) オクターブから Q = 2^(N/2) / (2^N − 1)。 */
export function peakingQ(f1, f2) {
  const N = Math.log2(f2 / f1);
  return Math.pow(2, N / 2) / (Math.pow(2, N) - 1);
}

export function createEq(ctx, opt = {}) {
  const { f1 = 250, f2 = 2500 } = opt;
  const gainsDb = opt.gainsDb ?? [0, 0, 0];
  const input = ctx.createGain();
  const output = ctx.createGain();
  const lo = ctx.createBiquadFilter();
  lo.type = 'lowshelf'; lo.frequency.value = f1; lo.gain.value = gainsDb[0];
  const mid = ctx.createBiquadFilter();
  mid.type = 'peaking'; mid.frequency.value = Math.sqrt(f1 * f2);
  mid.Q.value = opt.midQ ?? peakingQ(f1, f2); mid.gain.value = gainsDb[1];
  const hi = ctx.createBiquadFilter();
  hi.type = 'highshelf'; hi.frequency.value = f2; hi.gain.value = gainsDb[2];
  input.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(output);
  const autoQ = opt.midQ === undefined;
  return {
    kind: 'eq',
    input,
    output,
    nodes: [lo, mid, hi],
    paths: [{ name: 'all', nodes: [lo, mid, hi], gain: null }],
    biquadCount: 3,
    setBand(i, db) { [lo, mid, hi][i].gain.value = db; },
    getBand(i) { return [lo, mid, hi][i].gain.value; },
    setCrossovers(a, b) {
      lo.frequency.value = a; hi.frequency.value = b;
      mid.frequency.value = Math.sqrt(a * b);
      if (autoQ) mid.Q.value = peakingQ(a, b);
    },
  };
}

// ---------------------------------------------------------------
// getFrequencyResponse() から計算した特性（複素数）。
// 各パスのノードの応答（振幅・位相）を掛け、パスのゲインを掛けて足す。

export function logFreqs(n = 512, fmin = 20, fmax = 20000) {
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = fmin * Math.pow(fmax / fmin, i / (n - 1));
  return f;
}

function nodeResponse(node, freqs) {
  const mag = new Float32Array(freqs.length);
  const ph = new Float32Array(freqs.length);
  node.getFrequencyResponse(freqs, mag, ph);
  return { mag, ph };
}

/** @returns {{re:Float64Array, im:Float64Array}[]} パスごとの複素応答（ゲイン込み） */
export function pathResponses(eq, freqs) {
  const out = [];
  for (const p of eq.paths) {
    const re = new Float64Array(freqs.length).fill(1);
    const im = new Float64Array(freqs.length);
    for (const n of p.nodes) {
      const { mag, ph } = nodeResponse(n, freqs);
      for (let i = 0; i < freqs.length; i++) {
        const a = re[i] * mag[i] * Math.cos(ph[i]) - im[i] * mag[i] * Math.sin(ph[i]);
        const b = re[i] * mag[i] * Math.sin(ph[i]) + im[i] * mag[i] * Math.cos(ph[i]);
        re[i] = a; im[i] = b;
      }
    }
    const g = p.gain ? p.gain.gain.value : 1;
    for (let i = 0; i < freqs.length; i++) { re[i] *= g; im[i] *= g; }
    out.push({ name: p.name, re, im });
  }
  return out;
}

/** getFrequencyResponse() による全体の特性（dB と位相）。 */
export function computedResponse(eq, freqs) {
  const paths = pathResponses(eq, freqs);
  const db = new Float64Array(freqs.length);
  const phase = new Float64Array(freqs.length);
  const bandDb = paths.map(() => new Float64Array(freqs.length));
  for (let i = 0; i < freqs.length; i++) {
    let re = 0, im = 0;
    paths.forEach((p, k) => {
      re += p.re[i]; im += p.im[i];
      bandDb[k][i] = 20 * Math.log10(Math.hypot(p.re[i], p.im[i]) || 1e-12);
    });
    db[i] = 20 * Math.log10(Math.hypot(re, im) || 1e-12);
    phase[i] = Math.atan2(im, re);
  }
  return { freqs, db, phase, bandDb };
}

// ---------------------------------------------------------------
// 測定：OfflineAudioContext にインパルスを通し、出力をFFTして周波数特性を得る。

/** 基数2の複素FFT（in-place、倍精度）。 */
export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci;
        const ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

/**
 * インパルス応答を測る。
 * @param {(ctx:OfflineAudioContext)=>object} build  EQを組んで返す関数
 * @returns {Promise<{sampleRate:number, N:number, eq:object, binHz:number, db:Float64Array, phase:Float64Array}>}
 *   db/phase は bin 0..N/2 の値。
 */
export async function measureImpulse(build, { sampleRate = 48000, log2N = 17 } = {}) {
  const N = 1 << log2N;
  const ctx = new OfflineAudioContext(1, N, sampleRate);
  const buf = ctx.createBuffer(1, N, sampleRate);
  buf.getChannelData(0)[0] = 1; // 単位インパルス
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const eq = build(ctx);
  src.connect(eq.input);
  eq.output.connect(ctx.destination);
  src.start(0);
  const out = (await ctx.startRendering()).getChannelData(0);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = out[i];
  fft(re, im);
  const half = N / 2 + 1;
  const db = new Float64Array(half), phase = new Float64Array(half);
  for (let k = 0; k < half; k++) {
    db[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) || 1e-15);
    phase[k] = Math.atan2(im[k], re[k]);
  }
  return { sampleRate, N, eq, binHz: sampleRate / N, db, phase };
}

/** 測定結果(FFT bin)を、任意の周波数に線形補間（dB）で読む。 */
export function sampleDb(meas, freqs) {
  const out = new Float64Array(freqs.length);
  for (let i = 0; i < freqs.length; i++) {
    const x = freqs[i] / meas.binHz;
    const k = Math.min(Math.floor(x), meas.db.length - 2);
    const t = x - k;
    out[i] = meas.db[k] * (1 - t) + meas.db[k + 1] * t;
  }
  return out;
}

/** 純音を通して定常状態の振幅(dB)を測る（FFTとは独立の確認用）。 */
export async function measureTone(build, freq, { sampleRate = 48000, seconds = 2.5 } = {}) {
  const N = Math.round(seconds * sampleRate);
  const ctx = new OfflineAudioContext(1, N, sampleRate);
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const eq = build(ctx);
  osc.connect(eq.input);
  eq.output.connect(ctx.destination);
  osc.start(0);
  const out = (await ctx.startRendering()).getChannelData(0);
  // 最後の約1秒のうち、整数周期ぶんで複素相関（単一周波数のDFT）を取る。
  const periodSamples = sampleRate / freq;
  const cycles = Math.max(1, Math.floor(1.0 / (1 / freq)));
  const M = Math.round(cycles * periodSamples);
  const start = N - M;
  let sr = 0, si = 0;
  const w = (2 * Math.PI * freq) / sampleRate;
  for (let i = 0; i < M; i++) {
    const x = out[start + i];
    sr += x * Math.cos(w * (start + i));
    si += x * Math.sin(w * (start + i));
  }
  const amp = (2 / M) * Math.hypot(sr, si);
  return linToDb(amp || 1e-12);
}
