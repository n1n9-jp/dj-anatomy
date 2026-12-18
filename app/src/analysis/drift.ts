// 16拍ごとの「グリッドと音のずれ」の判定（R2、仕様は docs/specs/drift.md）。
// Worker からも Node のテストからも呼べる純関数。DOM・乱数・外部ライブラリを使わない。
// 参照実装：spikes/beatgrid/drift_ref/（ref.py、drift.mjs）。擬似コードどおりに書き、数値の細部（percentile は
// numpy の linear、最大値が並ぶときは最初の位置）も合わせてある。
import type { DriftSegment } from '../types';

export const DRIFT_PARAMS = {
  NFFT: 1024, HOP: 64, LOW_HZ: 200, WIN_BEATS: 16, MIN_BEATS: 8,
  CAND: 0.8, AMBIG: 0.85, AMBIG_SEP: 0.25, LOW_CAND: 0.1, LOW_DOM: 2, LOW_DOM_HALF: 0.125, CONTRAST_MIN: 1.4, CONTRAST_OFF: 2.0,
  PEAK_HALF: 0.060, LOW_PEAK_HALF: 0.010, CI_MAX: 5, CI_OFF_MAX: 10, OK_MS: 25,
  BIAS_FLUX_MS: -4.7735,
} as const;
const P = DRIFT_PARAMS;

/** テスト・調査用：判定に使った途中の値も付けた区間 */
export interface DriftSegmentDetail extends DriftSegment {
  med: number | null; ci: number | null; contrast: number | null;
}

// ---------------------------------------------------------------- 統計（numpy の既定と同じ linear）
function percentile(arr: ArrayLike<number>, q: number): number {
  const a = Float64Array.from(arr as ArrayLike<number>).sort();
  const p = (a.length - 1) * q / 100, i = Math.floor(p);
  return i + 1 < a.length ? a[i]! + (p - i) * (a[i + 1]! - a[i]!) : a[i]!;
}
const median = (a: ArrayLike<number>) => percentile(a, 50);

// ---------------------------------------------------------------- FFT（基数2、複素、その場で）
function makeComplexFFT(n: number): (re: Float64Array, im: Float64Array) => void {
  const bits = Math.round(Math.log2(n));
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i]!;
      if (j > i) { let t = re[i]!; re[i] = re[j]!; re[j] = t; t = im[i]!; im[i] = im[j]!; im[j] = t; }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let s = 0; s < n; s += size) {
        for (let k = 0, tw = 0; k < half; k++, tw += step) {
          const wr = cos[tw]!, wi = sin[tw]!, a = s + k, b = a + half;
          const br = re[b]!, bi = im[b]!;
          const tr = br * wr - bi * wi, ti = br * wi + bi * wr;
          const ar = re[a]!, ai = im[a]!;
          re[b] = ar - tr; im[b] = ai - ti; re[a] = ar + tr; im[a] = ai + ti;
        }
      }
    }
  };
}

// ---------------------------------------------------------------- 検出関数（広帯域と低域のスペクトルフラックス）
interface Flux { flux: Float32Array; low: Float32Array; t0: number; dt: number; n: number }

/** モノラル化は、まとめて作らずに区切りごとに作る（6分の曲で約64MB増えるのを避ける）。
 *  値は「全チャンネルの平均を Float32 に入れたもの」と同じになるようにしている。 */
function computeFlux(channels: Float32Array[], sr: number, onProgress?: (ratio: number) => void): Flux | null {
  const N = P.NFFT, H = P.HOP, M = N / 2;
  const len = channels[0]!.length, nch = channels.length;
  const nfr = Math.floor((len - N) / H) + 1;
  if (nfr < 2) return null;
  const win = new Float64Array(N); let wsum = 0;
  for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); wsum += win[i]!; } // 周期型 Hann
  const fft = makeComplexFFT(M);
  const re = new Float64Array(M), im = new Float64Array(M);
  const tc = new Float64Array(M + 1), ts = new Float64Array(M + 1);
  for (let k = 0; k <= M; k++) { tc[k] = Math.cos(Math.PI * k / M); ts[k] = -Math.sin(Math.PI * k / M); }
  const kLow = Math.floor(P.LOW_HZ * N / sr);
  let prev = new Float64Array(M + 1), cur = new Float64Array(M + 1);
  const flux = new Float32Array(nfr), low = new Float32Array(nfr);

  // モノラルの区切り
  const CHUNK = 1 << 16, cap = CHUNK + N;
  let mono: Float32Array = nch === 1 ? channels[0]! : new Float32Array(cap);
  let mStart = nch === 1 ? 0 : -1, mEnd = nch === 1 ? len : -1;
  const fill = (from: number) => {
    const to = Math.min(len, from + cap);
    for (let i = from; i < to; i++) {
      let v = 0;
      for (let c = 0; c < nch; c++) v = Math.fround(v + channels[c]![i]! / nch);
      mono[i - from] = v;
    }
    mStart = from; mEnd = to;
  };
  const scale = 100 / wsum;
  const progressEvery = Math.max(1, Math.floor(nfr / 100));

  for (let f = 0; f < nfr; f++) {
    const o = f * H;
    if (o + N > mEnd) fill(o);
    const base = o - mStart;
    for (let i = 0; i < M; i++) {
      re[i] = mono[base + 2 * i]! * win[2 * i]!;
      im[i] = mono[base + 2 * i + 1]! * win[2 * i + 1]!;
    }
    fft(re, im);
    // N/2 点の複素 FFT から N 点の実数 FFT を組み立てる
    for (let k = 0; k <= M; k++) {
      const k1 = k === M ? 0 : k, k2 = k === 0 ? 0 : M - k;
      const er = 0.5 * (re[k1]! + re[k2]!), ei = 0.5 * (im[k1]! - im[k2]!);
      const or = 0.5 * (im[k1]! + im[k2]!), oi = -0.5 * (re[k1]! - re[k2]!);
      const Xr = er + tc[k]! * or - ts[k]! * oi, Xi = ei + tc[k]! * oi + ts[k]! * or;
      cur[k] = Math.log1p(scale * Math.sqrt(Xr * Xr + Xi * Xi));
    }
    if (f > 0) {
      let s = 0, sl = 0;
      for (let k = 0; k <= M; k++) {
        const d = cur[k]! - prev[k]!;
        if (d > 0) { s += d; if (k >= 1 && k <= kLow) sl += d; }
      }
      flux[f] = s; low[f] = sl;
    }
    const t = prev; prev = cur; cur = t;
    if (onProgress && f % progressEvery === 0) onProgress(f / nfr);
  }
  if (nch !== 1) mono = new Float32Array(0);
  onProgress?.(1);
  return { flux, low, t0: (N / 2) / sr, dt: H / sr, n: nfr };
}

function interp(D: Flux, y: Float32Array, t: number): number {
  const u = (t - D.t0) / D.dt; const i = Math.floor(u);
  if (i < 0) return y[0]!;
  if (i >= D.n - 1) return y[D.n - 1]!;
  const a = u - i; return y[i]! + a * (y[i + 1]! - y[i]!);
}

/** 各拍 b について y(b + τ) を平均する。τ = lo + j/FR、j < ceil((hi-lo)·FR) */
function profile(D: Flux, y: Float32Array, bb: number[], lo: number, hi: number): Float64Array {
  const FR = 1 / D.dt, L = Math.ceil((hi - lo) * FR - 1e-9);
  const acc = new Float64Array(L); let n = 0; const tEnd = D.t0 + (D.n - 1) * D.dt;
  for (const b of bb) {
    if (b + lo < D.t0 || b + hi > tEnd) continue;
    for (let j = 0; j < L; j++) acc[j] += interp(D, y, b + lo + j / FR);
    n++;
  }
  const d = Math.max(n, 1);
  for (let j = 0; j < L; j++) acc[j] /= d;
  return acc;
}

/** 窓 [lo, hi) の最大の位置（放物線で補間）と目立ち具合 */
function onsetInWindow(D: Flux, y: Float32Array, lo: number, hi: number): [number, number] | null {
  const i0 = Math.max(0, Math.ceil((lo - D.t0) / D.dt - 1e-12));
  const i1 = Math.min(D.n, Math.ceil((hi - D.t0) / D.dt - 1e-12));
  if (i1 - i0 < 5) return null;
  let p = i0; for (let i = i0; i < i1; i++) if (y[i]! > y[p]!) p = i;
  const seg = y.subarray(i0, i1);
  const sal = (y[p]! - percentile(seg, 20)) / (median(seg) + 1e-12);
  let off = 0;
  if (p > 0 && p < D.n - 1) {
    const a = y[p - 1]!, b = y[p]!, c = y[p + 1]!, den = a - 2 * b + c;
    off = den !== 0 ? 0.5 * (a - c) / den : 0;
  }
  return [D.t0 + (p + off) * D.dt, sal];
}

// ---------------------------------------------------------------- 区間ごとの集計
interface WinStat {
  I: number; bb: number[]; prof: Float64Array; lo: number; FR: number;
  strong: number[]; contrast: number; lowAt: Map<number, number>; gsel: number;
}
const tauOf = (w: WinStat, g: number) => w.lo + g / w.FR;

/** [k0, k1) の区間。頭の端数も1区間、k1 の最大は nb-1（最後の拍は使わない） */
function beatWindows(nb: number, downbeatIndex: number): [number, number][] {
  const W = P.WIN_BEATS;
  const di = Number.isFinite(downbeatIndex) ? Math.trunc(downbeatIndex) : 0;
  const starts: number[] = [];
  for (let k = ((di % W) + W) % W; k < nb - 1; k += W) starts.push(k);
  if (starts.length === 0 || starts[0]! > 0) starts.unshift(0);
  return starts.map((k0, j) => [k0, j + 1 < starts.length ? starts[j + 1]! : nb - 1] as [number, number]);
}

function windowStat(D: Flux, beats: Float64Array, k0: number, k1: number): WinStat | null {
  if (k1 <= k0) return null;
  const iv: number[] = [];
  for (let k = k0; k < k1; k++) iv.push(beats[k + 1]! - beats[k]!);
  const I = median(iv);
  if (!(I > 0)) return null;
  const tEnd = D.t0 + (D.n - 1) * D.dt;
  const bb: number[] = [];
  for (let k = k0; k < k1; k++) if (beats[k]! - 0.5 * I >= D.t0 && beats[k]! + 0.5 * I <= tEnd) bb.push(beats[k]!);
  if (bb.length < P.MIN_BEATS) return null;
  const FR = 1 / D.dt, lo = -0.5 * I;
  const prof = profile(D, D.flux, bb, lo, 0.5 * I);
  const L = prof.length; const pk: number[] = []; let mean = 0;
  for (let i = 0; i < L; i++) {
    mean += prof[i]!;
    const a = prof[(i - 1 + L) % L]!, b = prof[i]!, c = prof[(i + 1) % L]!;
    if (b > a && b >= c) pk.push(i);
  }
  mean /= L;
  if (!pk.length || !(mean > 0)) return null;
  let mx = -Infinity; for (const g of pk) mx = Math.max(mx, prof[g]!);
  const lp = profile(D, D.low, bb, lo, 0.5 * I);
  const kk = Math.max(1, Math.floor(P.LOW_PEAK_HALF * FR));
  const lowMax = (g: number, h: number) => {
    let m = -Infinity;
    for (let j = -h; j <= h; j++) m = Math.max(m, lp[(((g + j) % L) + L) % L]!);
    return m;
  };
  const lowAt = new Map<number, number>();
  for (const g of pk) if (prof[g]! >= P.CAND * mx) lowAt.set(g, lowMax(g, kk));
  let strong = pk.filter(g => prof[g]! >= P.AMBIG * mx);
  // (c') 裏拍のハイハットが広帯域で一番強く、低域のキックが広帯域では弱い（AMBIG 未満）とき。
  // strong のどれからも AMBIG_SEP 拍以上離れ、広帯域で最大の LOW_CAND 倍以上あり、近く（±LOW_DOM_HALF 拍）の低域が
  // strong のどれの近くの低域よりも LOW_DOM 倍以上強い山があれば、strong をそれらに置き換える。
  // 低い正弦波だけのキックは広帯域のフラックスが小さく、白色雑音に近いハイハットの 1/3 ほどにしかならない。
  // 低域の立ち上がりは広帯域より遅れて出る（deep で 10〜30ms）ので、ここでの低域は ±10ms より広く見る。
  {
    const hw = Math.max(kk, Math.floor(P.LOW_DOM_HALF * I * FR));
    let lr = 0; for (const g of strong) lr = Math.max(lr, lowMax(g, hw));
    const far = (g: number) => strong.every(h => { const d = Math.abs(g - h) / FR; return Math.min(d, I - d) >= P.AMBIG_SEP * I; });
    const extra = pk.filter(g => prof[g]! >= P.LOW_CAND * mx && prof[g]! < P.AMBIG * mx && far(g) && lowMax(g, hw) >= P.LOW_DOM * lr && lowMax(g, hw) > 0);
    if (extra.length) {
      for (const g of extra) lowAt.set(g, lowMax(g, kk));
      strong = extra;
    }
  }
  if (strong.length > 1) {
    let lm = -Infinity; for (const g of strong) lm = Math.max(lm, lowAt.get(g)!);
    strong = strong.filter(g => lowAt.get(g)! >= P.AMBIG * lm);
  }
  return { I, bb, prof, lo, FR, strong, contrast: mx / (mean + 1e-12), lowAt, gsel: strong[0]! };
}

/** 区間ごとの位相（秒、補正前）。際立ちが最大の区間から前後へたどり、曲の頭で合っているとして整数拍を戻す */
function trackPhase(W: (WinStat | null)[]): (number | null)[] {
  const ph: (number | null)[] = W.map(() => null);
  const idx: number[] = []; W.forEach((w, i) => { if (w) idx.push(i); });
  if (!idx.length) return ph;
  let s = idx[0]!; for (const i of idx) if (W[i]!.contrast > W[s]!.contrast) s = i;
  const ws = W[s]!;
  let g0 = ws.strong[0]!; for (const g of ws.strong) if (ws.lowAt.get(g)! > ws.lowAt.get(g0)!) g0 = g;
  ws.gsel = g0; ph[s] = tauOf(ws, g0);
  for (const order of [idx.filter(i => i > s), idx.filter(i => i < s).reverse()]) {
    let prev = ph[s]!;
    for (const i of order) {
      const w = W[i]!; let bestD = Infinity, bestV = 0, bestG = w.strong[0]!;
      for (const g of w.strong) {
        const c = tauOf(w, g), m0 = Math.round((prev - c) / w.I);
        for (const d of [-1, 0, 1]) {
          const v = c + (m0 + d) * w.I, dd = Math.abs(v - prev);
          if (dd < bestD) { bestD = dd; bestV = v; bestG = g; }
        }
      }
      ph[i] = bestV; w.gsel = bestG; prev = bestV;
    }
  }
  const I0 = median(idx.map(i => W[i]!.I));
  const h = median(idx.slice(0, Math.max(3, Math.floor(idx.length / 10))).map(i => ph[i]!));
  const sh = Math.round(h / I0) * I0;
  for (const i of idx) ph[i] = ph[i]! - sh;
  return ph;
}

interface Measure { med: number; ci: number; ambig: boolean }

function measureWindow(D: Flux, w: WinStat, ph: number): Measure | null {
  const vals: number[] = [], sals: number[] = [];
  for (const b of w.bb) {
    const q = onsetInWindow(D, D.flux, b + ph - P.PEAK_HALF, b + ph + P.PEAK_HALF);
    if (q) { vals.push((q[0] - b) * 1e3 - P.BIAS_FLUX_MS); sals.push(q[1]); }
  }
  if (vals.length < P.MIN_BEATS) return null;
  const s50 = percentile(sals, 50);
  const st = vals.filter((_, i) => sals[i]! >= s50);
  const med = median(st);
  const ci = 1.57 * (percentile(st, 75) - percentile(st, 25)) / Math.sqrt(st.length);
  let ambig = false;
  const tsel = tauOf(w, w.gsel), psel = w.prof[w.gsel]!;
  for (const g of w.strong) {
    let dt = Math.abs(tauOf(w, g) - tsel); dt = Math.min(dt, w.I - dt);
    if (dt >= P.AMBIG_SEP * w.I && w.prof[g]! >= P.AMBIG * psel) ambig = true;
  }
  return { med, ci, ambig };
}

// ---------------------------------------------------------------- 入口
/** 判定に使った途中の値も返す版（テスト・調査用）。analyzeDrift と同じ規則 */
export function analyzeDriftDetail(
  channels: Float32Array[], sampleRate: number, beats: Float64Array | null, downbeatIndex: number,
  onProgress?: (ratio: number) => void,
): DriftSegmentDetail[] | null {
  if (!beats || beats.length < 9) return null;
  if (!channels.length || !(sampleRate > 0)) return null;
  const segs = beatWindows(beats.length, downbeatIndex);
  const D = computeFlux(channels, sampleRate, onProgress);
  const blank = ([k0, k1]: [number, number]): DriftSegmentDetail =>
    ({ fromBeat: k0, toBeat: k1, status: 'unknown', offsetMs: null, med: null, ci: null, contrast: null });
  if (!D) return segs.map(blank);
  const W = segs.map(([k0, k1]) => windowStat(D, beats, k0, k1));
  const phase = trackPhase(W);
  return segs.map((s, i) => {
    const r = blank(s); const w = W[i];
    if (!w) return r;
    const m = measureWindow(D, w, phase[i]!);
    if (!m) return r;
    r.med = m.med; r.ci = m.ci; r.contrast = w.contrast;
    if (m.ambig || w.contrast < P.CONTRAST_MIN) return r;
    if (m.ci <= P.CI_MAX && Math.abs(m.med) <= P.OK_MS) { r.status = 'ok'; r.offsetMs = m.med; }
    else if (Math.abs(m.med) - m.ci > P.OK_MS && m.ci <= P.CI_OFF_MAX && w.contrast >= P.CONTRAST_OFF) { r.status = 'off'; r.offsetMs = m.med; }
    return r;
  });
}

/**
 * 16拍ごとに、グリッド（拍）と音のずれを判定する。offsetMs は正＝音がグリッドより遅い（1拍を超えることがある）。
 * 拍がない・9未満なら null。区間は帯に穴をあけないよう頭の端数・終わりの短い区間も含める（判定できなければ unknown）。
 * onProgress はフラックスの計算中に 0〜1 を送る。
 */
export function analyzeDrift(
  channels: Float32Array[], sampleRate: number, beats: Float64Array | null, downbeatIndex: number,
  onProgress?: (ratio: number) => void,
): DriftSegment[] | null {
  const d = analyzeDriftDetail(channels, sampleRate, beats, downbeatIndex, onProgress);
  return d && d.map(({ fromBeat, toBeat, status, offsetMs }) => ({ fromBeat, toBeat, status, offsetMs }));
}
