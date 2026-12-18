// spikes/keylock/src/analysis.js から写した。
// 出力波形の分析

/** ハン窓をかけた区間の、周波数 f での振幅（DTFT） */
function dtftMag(x, start, len, fs, f, win) {
  const w = (2 * Math.PI * f) / fs;
  let re = 0, im = 0;
  // 回転子を漸化式で回す
  const cw = Math.cos(w), sw = Math.sin(w);
  let c = 1, s = 0;
  for (let i = 0; i < len; i++) {
    const v = x[start + i] * win[i];
    re += v * c;
    im -= v * s;
    const nc = c * cw - s * sw;
    s = s * cw + c * sw;
    c = nc;
  }
  return Math.hypot(re, im);
}

/** 区間の基本周波数を、粗い探索→細かい探索で求める */
export function estimateFreq(x, fs, start, len, fmin, fmax) {
  const win = new Float32Array(len);
  for (let i = 0; i < len; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1));
  let best = fmin, bestM = -1;
  let step = 0.5;
  for (let f = fmin; f <= fmax; f += step) {
    const m = dtftMag(x, start, len, fs, f, win);
    if (m > bestM) { bestM = m; best = f; }
  }
  for (const st of [0.05, 0.005, 0.0005]) {
    const lo = best - step, hi = best + step;
    step = st;
    for (let f = lo; f <= hi; f += st) {
      const m = dtftMag(x, start, len, fs, f, win);
      if (m > bestM) { bestM = m; best = f; }
    }
  }
  return best;
}

export function cents(f, ref) {
  return 1200 * Math.log2(f / ref);
}

/** 二乗の重心（クリックの位置を、サブサンプルで求める） */
export function energyCentroid(x, center, half) {
  const a = Math.max(0, Math.round(center - half));
  const b = Math.min(x.length - 1, Math.round(center + half));
  let sw = 0, swi = 0, peak = 0;
  for (let i = a; i <= b; i++) {
    const e = x[i] * x[i];
    sw += e;
    swi += e * i;
    if (Math.abs(x[i]) > peak) peak = Math.abs(x[i]);
  }
  return sw > 0 ? { pos: swi / sw, peak, energy: sw } : null;
}

/** 区間 a と b の相互相関が最大になるずれ（b が a より何サンプル遅れているか）。サブサンプル（放物線補間） */
export function xcorrLag(a, aStart, b, bStart, len, maxLag) {
  let best = 0, bestV = -Infinity;
  const vals = new Float64Array(2 * maxLag + 1);
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let v = 0;
    for (let i = 0; i < len; i++) {
      const j = bStart + lag + i;
      if (j < 0 || j >= b.length) continue;
      v += a[aStart + i] * b[j];
    }
    vals[lag + maxLag] = v;
    if (v > bestV) { bestV = v; best = lag; }
  }
  const k = best + maxLag;
  let frac = 0;
  if (k > 0 && k < vals.length - 1) {
    const y0 = vals[k - 1], y1 = vals[k], y2 = vals[k + 1];
    const d = y0 - 2 * y1 + y2;
    if (d !== 0) frac = (0.5 * (y0 - y2)) / d;
  }
  // 正規化相関
  let ea = 0, eb = 0;
  for (let i = 0; i < len; i++) {
    ea += a[aStart + i] ** 2;
    const j = bStart + best + i;
    if (j >= 0 && j < b.length) eb += b[j] ** 2;
  }
  return { lag: best + frac, corr: bestV / Math.sqrt(ea * eb || 1) };
}

/** RBJ の2次ハイパスを2段（4次）かけた結果 */
export function highpass(x, fs, fc) {
  const w0 = (2 * Math.PI * fc) / fs;
  const q = Math.SQRT1_2;
  const alpha = Math.sin(w0) / (2 * q);
  const cw = Math.cos(w0);
  const b0 = (1 + cw) / 2, b1 = -(1 + cw), b2 = (1 + cw) / 2;
  const a0 = 1 + alpha, a1 = -2 * cw, a2 = 1 - alpha;
  let y = x;
  for (let stage = 0; stage < 2; stage++) {
    const out = new Float32Array(y.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) {
      const v = (b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = y[i]; y2 = y1; y1 = v;
      out[i] = v;
    }
    y = out;
  }
  return y;
}

/** 窓ごとの RMS */
export function rmsFrames(x, win, start = 0, end = x.length) {
  const out = [];
  for (let i = start; i + win <= end; i += win) {
    let s = 0;
    for (let j = 0; j < win; j++) s += x[i + j] * x[i + j];
    out.push(Math.sqrt(s / win));
  }
  return out;
}

export const db = (v) => 20 * Math.log10(Math.max(v, 1e-12));

/** 1次元の統計 */
export function stats(arr) {
  if (!arr.length) return null;
  const n = arr.length;
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(arr.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const abs = arr.map(Math.abs);
  return { n, mean, sd, min: Math.min(...arr), max: Math.max(...arr), maxAbs: Math.max(...abs) };
}

/** 振幅ピークで正規化した、ゼロ交差による短時間の周波数（窓ごと） */
export function zeroCrossFreq(x, fs, start, end, win) {
  const out = [];
  for (let a = start; a + win <= end; a += win) {
    const zc = [];
    for (let i = a + 1; i < a + win; i++) {
      if (x[i - 1] < 0 && x[i] >= 0) zc.push(i - 1 + -x[i - 1] / (x[i] - x[i - 1]));
    }
    out.push(zc.length >= 2 ? ((zc.length - 1) * fs) / (zc[zc.length - 1] - zc[0]) : 0);
  }
  return out;
}
