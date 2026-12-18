// W-2 の擬似コードをそのまま JS にしたもの（検証用、一時ファイル）
export const P = { NFFT: 1024, HOP: 64, LOW_HZ: 200, WIN_BEATS: 16, MIN_BEATS: 8,
  CAND: 0.8, AMBIG: 0.85, AMBIG_SEP: 0.25, LOW_CAND: 0.1, LOW_DOM: 2, LOW_DOM_HALF: 0.125, CONTRAST_MIN: 1.4, CONTRAST_OFF: 2.0,
  PEAK_HALF: 0.060, LOW_PEAK_HALF: 0.010, CI_MAX: 5, CI_OFF_MAX: 10, OK_MS: 25, BIAS_FLUX_MS_44K: -4.7735 };

function makeFFT(n) {
  const rev = new Uint32Array(n); const bits = Math.log2(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
  return (re, im) => {
    for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let s = 0; s < n; s += size) for (let k = 0; k < half; k++) {
        const wr = cos[k * step], wi = sin[k * step], a = s + k, b = a + half;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
  };
}

// 1. 検出関数：広帯域フラックスと低域フラックス（同じ STFT から）
// 実数 FFT は N/2 の複素 FFT で2フレーム分まとめる代わりに、ここでは「N/2 複素 FFT＋分離」で1フレームを計算
export function fluxes(x, sr) {
  const { NFFT: N, HOP: H } = P; const nfr = Math.floor((x.length - N) / H) + 1;
  const win = new Float64Array(N); let wsum = 0;
  for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); wsum += win[i]; } // periodic Hann（scipy get_window と同じ）
  const M = N / 2, fft = makeFFT(M); const re = new Float64Array(M), im = new Float64Array(M);
  const tc = new Float64Array(M / 1 + 1), ts = new Float64Array(M + 1);
  for (let k = 0; k <= M; k++) { tc[k] = Math.cos(Math.PI * k / M); ts[k] = -Math.sin(Math.PI * k / M); }
  const kLow = Math.floor(P.LOW_HZ * N / sr);
  const prev = new Float64Array(M + 1), cur = new Float64Array(M + 1);
  const flux = new Float32Array(nfr), low = new Float32Array(nfr);
  for (let f = 0; f < nfr; f++) {
    const o = f * H;
    for (let i = 0; i < M; i++) { re[i] = x[o + 2 * i] * win[2 * i]; im[i] = x[o + 2 * i + 1] * win[2 * i + 1]; }
    fft(re, im);
    for (let k = 0; k <= M; k++) {
      const k1 = k % M, k2 = (M - k) % M;
      const er = 0.5 * (re[k1] + re[k2]), ei = 0.5 * (im[k1] - im[k2]);
      const or = 0.5 * (im[k1] + im[k2]), oi = -0.5 * (re[k1] - re[k2]);
      const Xr = er + tc[k] * or - ts[k] * oi, Xi = ei + tc[k] * oi + ts[k] * or;
      cur[k] = Math.log1p(100 * Math.sqrt(Xr * Xr + Xi * Xi) / wsum);
    }
    if (f > 0) {
      let s = 0, sl = 0;
      for (let k = 0; k <= M; k++) { const d = cur[k] - prev[k]; if (d > 0) { s += d; if (k >= 1 && k <= kLow) sl += d; } }
      flux[f] = s; low[f] = sl;
    }
    prev.set(cur);
  }
  return { flux, low, t0: (N / 2) / sr, dt: H / sr, n: nfr };
}

const interp = (D, y, t) => { const u = (t - D.t0) / D.dt; let i = Math.floor(u); if (i < 0) return y[0]; if (i >= D.n - 1) return y[D.n - 1]; const a = u - i; return y[i] + a * (y[i + 1] - y[i]); };
function profile(D, y, bb, lo, hi) {
  const FR = 1 / D.dt, L = Math.ceil((hi - lo) * FR - 1e-9);
  const acc = new Float64Array(L); let n = 0; const tEnd = D.t0 + (D.n - 1) * D.dt;
  for (const b of bb) { if (b + lo < D.t0 || b + hi > tEnd) continue; for (let j = 0; j < L; j++) acc[j] += interp(D, y, b + lo + j / FR); n++; }
  for (let j = 0; j < L; j++) acc[j] /= Math.max(n, 1);
  return { prof: acc, lo, FR, n };
}
const pct = (arr, q) => { const a = Float64Array.from(arr).sort(); const p = (a.length - 1) * q / 100, i = Math.floor(p); return i + 1 < a.length ? a[i] + (p - i) * (a[i + 1] - a[i]) : a[i]; };
const median = a => pct(a, 50);
function onsetInWindow(D, y, lo, hi) {
  const i0 = Math.max(0, Math.ceil((lo - D.t0) / D.dt - 1e-12)), i1 = Math.min(D.n, Math.ceil((hi - D.t0) / D.dt - 1e-12));
  if (i1 - i0 < 5) return null;
  let p = i0; for (let i = i0; i < i1; i++) if (y[i] > y[p]) p = i;
  const seg = y.subarray(i0, i1); const floor = pct(seg, 20); const sal = (y[p] - floor) / (median(seg) + 1e-12);
  let off = 0; if (p > 0 && p < D.n - 1) { const a = y[p - 1], b = y[p], c = y[p + 1], den = a - 2 * b + c; off = den !== 0 ? 0.5 * (a - c) / den : 0; }
  return [D.t0 + (p + off) * D.dt, sal];
}

export function drift(channels, sr, beats, downbeatIndex = 0) {
  const len = channels[0].length, x = new Float32Array(len);
  for (const c of channels) for (let i = 0; i < len; i++) x[i] += c[i] / channels.length;
  const D = fluxes(x, sr);
  const bias = P.BIAS_FLUX_MS_44K; // 48k では +0.4ms 程度ずれる（検証値）。閾値 25ms には効かない
  const nb = beats.length, starts = [];
  for (let k = ((downbeatIndex % P.WIN_BEATS) + P.WIN_BEATS) % P.WIN_BEATS; k < nb - 1; k += P.WIN_BEATS) starts.push(k);
  if (starts[0] > 0) starts.unshift(0);
  const segs = starts.map((k0, j) => [k0, j + 1 < starts.length ? starts[j + 1] : nb - 1]);
  const tEnd = D.t0 + (D.n - 1) * D.dt;
  const W = segs.map(([k0, k1]) => {
    const iv = []; for (let k = k0; k < k1; k++) iv.push(beats[k + 1] - beats[k]); const I = median(iv);
    const bb = []; for (let k = k0; k < k1; k++) if (beats[k] - 0.5 * I >= D.t0 && beats[k] + 0.5 * I <= tEnd) bb.push(beats[k]);
    if (bb.length < P.MIN_BEATS) return null;
    const { prof, lo, FR } = profile(D, D.flux, bb, -0.5 * I, 0.5 * I);
    const L = prof.length; const pk = []; let mean = 0;
    for (let i = 0; i < L; i++) { mean += prof[i]; const a = prof[(i - 1 + L) % L], b = prof[i], c = prof[(i + 1) % L]; if (b > a && b >= c) pk.push(i); }
    mean /= L; if (!pk.length || mean <= 0) return null;
    let mx = -Infinity; for (const g of pk) mx = Math.max(mx, prof[g]);
    const good = pk.filter(g => prof[g] >= P.CAND * mx);
    const lp = profile(D, D.low, bb, -0.5 * I, 0.5 * I).prof; const kk = Math.max(1, Math.floor(P.LOW_PEAK_HALF * FR));
    const low = new Map(good.map(g => { let m = -Infinity; for (let j = -kk; j <= kk; j++) m = Math.max(m, lp[(g + j + L) % L]); return [g, m]; }));
    let strong = good.filter(g => prof[g] >= P.AMBIG * mx);
    { // (c') 広帯域では弱いが、離れた位置で低域が strong の LOW_DOM 倍以上の山（低い正弦波だけのキック）に置き換える
      const lowMax = (g, h) => { let m = -Infinity; for (let j = -h; j <= h; j++) m = Math.max(m, lp[((g + j) % L + L) % L]); return m; };
      const hw = Math.max(kk, Math.floor(P.LOW_DOM_HALF * I * FR)); const lr = Math.max(0, ...strong.map(g => lowMax(g, hw)));
      const far = g => strong.every(h => { const d = Math.abs(g - h) / FR; return Math.min(d, I - d) >= P.AMBIG_SEP * I; });
      const extra = pk.filter(g => prof[g] >= P.LOW_CAND * mx && prof[g] < P.AMBIG * mx && far(g) && lowMax(g, hw) >= P.LOW_DOM * lr && lowMax(g, hw) > 0);
      if (extra.length) { for (const g of extra) low.set(g, lowMax(g, kk)); strong = extra; }
    }
    if (strong.length > 1) { const lm = Math.max(...strong.map(g => low.get(g))); strong = strong.filter(g => low.get(g) >= P.AMBIG * lm); }
    const tau = g => lo + g / FR;
    return { I, bb, prof, tau, strong, mx, contrast: mx / (mean + 1e-12), low };
  });
  // 軌跡
  const idx = W.map((w, i) => w ? i : -1).filter(i => i >= 0); const track = new Map();
  if (idx.length) {
    let s = idx[0]; for (const i of idx) if (W[i].contrast > W[s].contrast) s = i;
    const ws = W[s]; let g0 = ws.strong[0]; for (const g of ws.strong) if (ws.low.get(g) > ws.low.get(g0)) g0 = g;
    ws.gsel = g0; track.set(s, ws.tau(g0));
    for (const order of [idx.filter(i => i > s), idx.filter(i => i < s).reverse()]) {
      let prev = track.get(s);
      for (const i of order) {
        const w = W[i]; let best = null;
        for (const g of w.strong) { const c = w.tau(g); const m0 = Math.round((prev - c) / w.I);   // Python の round（偶数丸め）との差は実害なし
          for (const d of [-1, 0, 1]) { const v = c + (m0 + d) * w.I, dd = Math.abs(v - prev); if (!best || dd < best[0]) best = [dd, v, g]; } }
        track.set(i, best[1]); w.gsel = best[2]; prev = best[1];
      }
    }
    const I0 = median(idx.map(i => W[i].I)); const h = median(idx.slice(0, Math.max(3, Math.floor(idx.length / 10))).map(i => track.get(i)));
    const sh = Math.round(h / I0) * I0; for (const i of idx) track.set(i, track.get(i) - sh);
  }
  return segs.map(([k0, k1], si) => {
    const r = { fromBeat: k0, toBeat: k1, status: 'unknown', offsetMs: null }; const w = W[si];
    if (!w) return r;
    const ph = track.get(si);
    let ambig = false;
    for (const g of w.strong) { let dt = Math.abs(w.tau(g) - w.tau(w.gsel)); dt = Math.min(dt, w.I - dt); if (dt >= P.AMBIG_SEP * w.I && w.prof[g] >= P.AMBIG * w.prof[w.gsel]) ambig = true; }
    const vals = [];
    for (const b of w.bb) { const q = onsetInWindow(D, D.flux, b + ph - P.PEAK_HALF, b + ph + P.PEAK_HALF); if (q) vals.push([(q[0] - b) * 1e3 - bias, q[1]]); }
    if (vals.length < P.MIN_BEATS) return r;
    const s50 = pct(vals.map(v => v[1]), 50); const st = vals.filter(v => v[1] >= s50).map(v => v[0]);
    const med = median(st), ci = 1.57 * (pct(st, 75) - pct(st, 25)) / Math.sqrt(st.length);
    Object.assign(r, { _med: med, _ci: ci, _contrast: w.contrast });
    if (ambig || w.contrast < P.CONTRAST_MIN) return r;
    if (ci <= P.CI_MAX && Math.abs(med) <= P.OK_MS) { r.status = 'ok'; r.offsetMs = med; }
    else if (Math.abs(med) - ci > P.OK_MS && ci <= P.CI_OFF_MAX && w.contrast >= P.CONTRAST_OFF) { r.status = 'off'; r.offsetMs = med; }
    return r;
  });
}
