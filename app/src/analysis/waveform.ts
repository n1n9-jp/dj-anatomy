// 3帯域の波形の間引き、小節ごとの RMS・flux（純関数。DOM・Worker に依存しない）。W-1。
//
// 【帯域の分け方：IIR（双二次フィルタ）を選んだ理由】
//   波形は「1秒100点の振幅の包絡」で、小節ごとの RMS も要る。必要なのは各帯域の時間領域の信号なので、
//   サンプルごとに流す IIR が自然。5分・48kHz のモノラルは 14.4M サンプル。IIR は 1サンプルあたり
//   双二次8個（約40回の積和）で、サンプル数に比例する（O(N)）。
//   FFT 方式で同じ時間分解能（10ms）の帯域別エネルギーを得るには、短い窓を重ねて何万回も FFT し、
//   窓の境目の処理も要る（O(N log M)＋重ね合わせ）。時間領域の信号を直接得られず、境界の正確さでも不利。
//   なので帯域分けは IIR、FFT は spectralFlux（周波数領域の量）にだけ使う。
//   フィルタは Butterworth（Q=1/√2）の2次を2段重ねた Linkwitz-Riley 4次（24dB/oct、境目で −6dB）。
//   EQ（アイソレーター）は LR8 だが、ここは見た目と小節の強さを出すだけなので LR4 で足りる
//   （正弦波の漏れは、帯域の中心から2倍離れた周波数で −24dB 以下）。境目の周波数は EQ と同じ。
//   フィルタの状態は倍精度（250Hz のような低い境目は単精度だと数値が荒れるため）。
//
// 【波形の値】各帯域の信号の絶対値の最大値（ピーク）を 1/pointsPerSec ごとに取る。帯域の中心にある
//   振幅 A の正弦波なら ≈A。10ms の窓は 50Hz の半周期以上なので、50Hz 以上の音のピークは必ず窓に入る。
//   ステレオは左右の平均（モノラル）にしてから解析する（位相が逆の成分は消えるが、DJ の音源では稀）。
//
// 【小節】beats[downbeatIndex+4k] 〜 beats[downbeatIndex+4k+4] が k 小節目（`bar` は 0 始まり）。
//   番号の基準は track/grid.ts の barLines と同じ：downbeat（1小節目の1拍目）を含む小節が 0。画面に出すときだけ +1 する。
//   ・4拍子の固定。拍の時刻がそのまま境目なので、テンポが揺れる曲でもずれない。
//   ・downbeatIndex より前の拍（弱起）と、4拍そろわない終わりの端は小節にしない。
//   ・曲の範囲 [0, 長さ] からはみ出す小節は、範囲内の長さが半分以上なら範囲内だけで計算し、
//     半分未満なら出さない。出さなかった小節の番号は欠番になる（`bar` と配列の添字は一致するとは限らない）。
//   ・`startSec` は拍の時刻そのまま（負になりうる）。
//   ・rms／low／mid／high は小節内の RMS（rms は帯域分けの前の信号）。flux はその小節に中心がある
//     フレームの spectralFlux の平均。拍がなければ bars は空配列で、flux の計算も省く。
//
// 【spectralFlux】FFT 2048 点・ホップ 1024 点・Hann 窓のモノラル信号で、振幅スペクトル |X| を
//   「振幅 A の正弦波が最大のビンで ≈A」になるよう正規化（2|X|/Σ窓）し、前フレームからの増加分
//   （負は0）を全ビンで足す。レベルに比例する量（振幅の単位）。最初のフレームは前がないので数えない。

import type { BarStat, Waveform } from '../types';

/** 低域と中域の境目（Hz）。EQ（audio/eq.ts のアイソレーター）と同じ */
export const LOW_MID_HZ = 250;
/** 中域と高域の境目（Hz）。EQ と同じ */
export const MID_HIGH_HZ = 2500;
export const DEFAULT_POINTS_PER_SEC = 100;
export const BEATS_PER_BAR = 4;

export const FLUX_FFT_SIZE = 2048;
export const FLUX_HOP = 1024;

const BLOCK = 8192;

// ---------------------------------------------------------------------------------------------
// 双二次フィルタ

interface Coef { b0: number; b1: number; b2: number; a1: number; a2: number }

/** RBJ の式。Q=1/√2 で Butterworth の2次 */
function butterworth2(kind: 'lp' | 'hp', fc: number, fs: number): Coef {
  const w0 = (2 * Math.PI * fc) / fs;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  const b0 = kind === 'lp' ? (1 - cos) / 2 : (1 + cos) / 2;
  const b1 = kind === 'lp' ? 1 - cos : -(1 + cos);
  return { b0: b0 / a0, b1: b1 / a0, b2: b0 / a0, a1: (-2 * cos) / a0, a2: (1 - alpha) / a0 };
}

/** 転置直接形II。buf を n サンプルぶん上書きし、状態 st=[z1,z2] を更新する */
function runBiquad(buf: Float64Array, n: number, c: Coef, st: Float64Array): void {
  const { b0, b1, b2, a1, a2 } = c;
  let z1 = st[0]!, z2 = st[1]!;
  for (let i = 0; i < n; i++) {
    const x = buf[i]!;
    const y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    buf[i] = y;
  }
  st[0] = z1; st[1] = z2;
}

/** 3分割：low = LP(250)²、rest = HP(250)²、mid = LP(2500)²(rest)、high = HP(2500)²(rest) */
class BandSplitter {
  private readonly lp1: Coef; private readonly hp1: Coef; private readonly lp2: Coef; private readonly hp2: Coef;
  private readonly st = Array.from({ length: 8 }, () => new Float64Array(2));
  readonly low = new Float64Array(BLOCK);
  readonly mid = new Float64Array(BLOCK);
  readonly high = new Float64Array(BLOCK);

  constructor(fs: number) {
    this.lp1 = butterworth2('lp', LOW_MID_HZ, fs);
    this.hp1 = butterworth2('hp', LOW_MID_HZ, fs);
    this.lp2 = butterworth2('lp', MID_HIGH_HZ, fs);
    this.hp2 = butterworth2('hp', MID_HIGH_HZ, fs);
  }

  /** x の先頭 n サンプルを分ける。結果は low／mid／high の先頭 n サンプル */
  process(x: Float64Array, n: number): void {
    const { low, mid, high, st } = this;
    low.set(x.subarray(0, n)); high.set(x.subarray(0, n));
    runBiquad(low, n, this.lp1, st[0]!); runBiquad(low, n, this.lp1, st[1]!);
    runBiquad(high, n, this.hp1, st[2]!); runBiquad(high, n, this.hp1, st[3]!);   // いまの high は HP(250)²＝中・高の元
    mid.set(high.subarray(0, n));
    runBiquad(mid, n, this.lp2, st[4]!); runBiquad(mid, n, this.lp2, st[5]!);
    runBiquad(high, n, this.hp2, st[6]!); runBiquad(high, n, this.hp2, st[7]!);
  }
}

// ---------------------------------------------------------------------------------------------
// 入力の検査と小節の区間

function checkInput(channels: Float32Array[], sampleRate: number): number {
  if (!channels.length) throw new Error('チャンネルがありません');
  if (!Number.isFinite(sampleRate) || sampleRate < 8000) throw new Error(`サンプルレートが範囲外です: ${sampleRate}`);
  const len = channels[0]!.length;
  for (const ch of channels) if (ch.length !== len) throw new Error('チャンネルの長さがそろっていません');
  return len;
}

/** 解析する小節。start／end は samples（曲の範囲に切った値）。bar は 0 始まり（downbeat の小節が 0） */
export interface BarSpan { bar: number; startSec: number; start: number; end: number }

export function barSpans(beats: Float64Array | null, downbeatIndex: number, sampleRate: number, length: number): BarSpan[] {
  const spans: BarSpan[] = [];
  if (!beats || !beats.length || !Number.isInteger(downbeatIndex) || downbeatIndex < 0) return spans;
  for (let k = 0; downbeatIndex + BEATS_PER_BAR * (k + 1) < beats.length; k++) {
    const t0 = beats[downbeatIndex + BEATS_PER_BAR * k]!;
    const t1 = beats[downbeatIndex + BEATS_PER_BAR * (k + 1)]!;
    if (!(t1 > t0)) continue;
    const s = Math.max(0, Math.round(t0 * sampleRate));
    const e = Math.min(length, Math.round(t1 * sampleRate));
    if (e <= s) continue;
    if ((e - s) < 0.5 * (t1 - t0) * sampleRate) continue;
    spans.push({ bar: k, startSec: t0, start: s, end: e });
  }
  return spans;
}

// ---------------------------------------------------------------------------------------------
// 帯域のパス：波形と小節の RMS を1回の走査で出す

interface BandPassResult { waveform: Waveform; rms: Float64Array[] /* 小節ごとに [全体,低,中,高] の RMS */ }

function bandPass(channels: Float32Array[], sampleRate: number, pointsPerSec: number, spans: BarSpan[], onProgress?: (r: number) => void): BandPassResult {
  const len = checkInput(channels, sampleRate);
  if (!(pointsPerSec > 0)) throw new Error('pointsPerSec が正ではありません');
  const pps = Math.min(pointsPerSec, sampleRate);
  const edge = (i: number) => Math.round((i * sampleRate) / pps);
  let nPoints = Math.ceil((len * pps) / sampleRate);
  while (nPoints > 0 && edge(nPoints - 1) >= len) nPoints--;     // 丸めで空の点ができないように
  const wl = new Float32Array(nPoints), wm = new Float32Array(nPoints), wh = new Float32Array(nPoints);

  const sums = spans.map(() => new Float64Array(4));
  const splitter = new BandSplitter(sampleRate);
  const x = new Float64Array(BLOCK);
  const nch = channels.length;

  let wi = 0, wEnd = edge(1), pl = 0, pm = 0, ph = 0;     // 波形の現在の点
  let bi = 0;                                              // 小節の現在位置

  for (let s0 = 0; s0 < len; s0 += BLOCK) {
    const n = Math.min(BLOCK, len - s0);
    // モノラルにまとめる
    const c0 = channels[0]!;
    for (let j = 0; j < n; j++) x[j] = c0[s0 + j]!;
    for (let c = 1; c < nch; c++) { const ch = channels[c]!; for (let j = 0; j < n; j++) x[j]! += ch[s0 + j]!; }
    if (nch > 1) for (let j = 0; j < n; j++) x[j]! /= nch;

    splitter.process(x, n);
    const { low, mid, high } = splitter;

    // 波形：点ごとのピーク
    for (let j = 0; j < n; j++) {
      const a = Math.abs(low[j]!), b = Math.abs(mid[j]!), c = Math.abs(high[j]!);
      if (a > pl) pl = a; if (b > pm) pm = b; if (c > ph) ph = c;
      if (s0 + j + 1 >= wEnd) {
        if (wi < nPoints) { wl[wi] = pl; wm[wi] = pm; wh[wi] = ph; }
        pl = pm = ph = 0;
        wi++; wEnd = edge(wi + 1);
      }
    }

    // 小節：二乗和
    if (bi < spans.length) {
      for (let j = 0; j < n; j++) {
        const idx = s0 + j;
        while (bi < spans.length && idx >= spans[bi]!.end) bi++;
        if (bi >= spans.length) break;
        if (idx < spans[bi]!.start) continue;
        const sm = sums[bi]!;
        const v = x[j]!, l = low[j]!, m = mid[j]!, h = high[j]!;
        sm[0]! += v * v; sm[1]! += l * l; sm[2]! += m * m; sm[3]! += h * h;
      }
    }
    onProgress?.((s0 + n) / len);
  }
  if (wi < nPoints) { wl[wi] = pl; wm[wi] = pm; wh[wi] = ph; }   // 端の半端な点

  const rms = spans.map((sp, i) => {
    const cnt = sp.end - sp.start;
    return Float64Array.from(sums[i]!, (v) => Math.sqrt(v / cnt));
  });
  return { waveform: { pointsPerSec: pps, low: wl, mid: wm, high: wh }, rms };
}

// ---------------------------------------------------------------------------------------------
// spectralFlux

/** 基数2の FFT（複素、その場）。N は2のべき */
class Fft {
  readonly n: number;
  private readonly cos: Float64Array; private readonly sin: Float64Array; private readonly rev: Uint32Array;
  constructor(n: number) {
    this.n = n;
    this.cos = new Float64Array(n / 2); this.sin = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { this.cos[i] = Math.cos((2 * Math.PI * i) / n); this.sin[i] = -Math.sin((2 * Math.PI * i) / n); }
    this.rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); this.rev[i] = r; }
  }
  transform(re: Float64Array, im: Float64Array): void {
    const { n, rev, cos, sin } = this;
    for (let i = 0; i < n; i++) {
      const j = rev[i]!;
      if (j > i) { const tr = re[i]!; re[i] = re[j]!; re[j] = tr; const ti = im[i]!; im[i] = im[j]!; im[j] = ti; }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let start = 0; start < n; start += size) {
        for (let k = 0, t = 0; k < half; k++, t += step) {
          const a = start + k, b = a + half;
          const wr = cos[t]!, wi = sin[t]!;
          const xr = re[b]! * wr - im[b]! * wi, xi = re[b]! * wi + im[b]! * wr;
          re[b] = re[a]! - xr; im[b] = im[a]! - xi;
          re[a]! += xr; im[a]! += xi;
        }
      }
    }
  }
}

/** モノラルの spectralFlux をフレームごとに返す。values[t] は t-1 → t の増加分（values[0] は 0、数えない）。
 *  フレーム t の中心の時刻は (t*hop + size/2)/sampleRate。端の足りないフレームは作らない */
export function computeFlux(channels: Float32Array[], sampleRate: number, onProgress?: (r: number) => void): { hop: number; size: number; values: Float32Array } {
  const len = checkInput(channels, sampleRate);
  const N = FLUX_FFT_SIZE, hop = FLUX_HOP;
  const nFrames = len >= N ? Math.floor((len - N) / hop) + 1 : 0;
  const values = new Float32Array(nFrames);
  const fft = new Fft(N);
  const win = new Float64Array(N);
  let wsum = 0;
  for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); wsum += win[i]!; }
  const scale = 2 / wsum;
  const re = new Float64Array(N), im = new Float64Array(N);
  let prev = new Float64Array(N / 2 + 1), cur = new Float64Array(N / 2 + 1);
  const nch = channels.length;
  for (let t = 0; t < nFrames; t++) {
    const o = t * hop;
    for (let i = 0; i < N; i++) {
      let v = 0;
      for (let c = 0; c < nch; c++) v += channels[c]![o + i]!;
      re[i] = (v / nch) * win[i]!; im[i] = 0;
    }
    fft.transform(re, im);
    let flux = 0;
    for (let k = 0; k <= N / 2; k++) {
      const m = Math.hypot(re[k]!, im[k]!) * scale;
      cur[k] = m;
      const d = m - prev[k]!;
      if (d > 0) flux += d;
    }
    values[t] = t === 0 ? 0 : flux;
    [prev, cur] = [cur, prev];
    if ((t & 255) === 255) onProgress?.((t + 1) / nFrames);
  }
  onProgress?.(1);
  return { hop, size: N, values };
}

function fluxPerBar(flux: { hop: number; size: number; values: Float32Array }, spans: BarSpan[]): number[] {
  const { hop, size, values } = flux;
  return spans.map((sp) => {
    // 中心 t*hop+size/2 が [start, end) に入る t（t≥1）
    const lo = Math.max(1, Math.ceil((sp.start - size / 2) / hop));
    const hi = Math.min(values.length, Math.ceil((sp.end - size / 2) / hop));
    if (hi <= lo) return 0;
    let s = 0;
    for (let t = lo; t < hi; t++) s += values[t]!;
    return s / (hi - lo);
  });
}

// ---------------------------------------------------------------------------------------------
// 公開

export interface AnalyzeOptions {
  pointsPerSec?: number;
  /** 0〜1。単調に増える（帯域のパスが前半、flux が後半。拍がなければ帯域のパスだけで 0〜1） */
  onProgress?: (ratio: number) => void;
}

/** 波形と小節ごとの値を一度に出す。帯域分けを1回で済ませるので、別々に呼ぶより速い */
export function analyzeBands(channels: Float32Array[], sampleRate: number, beats: Float64Array | null, downbeatIndex: number, opts: AnalyzeOptions = {}): { waveform: Waveform; bars: BarStat[] } {
  const len = checkInput(channels, sampleRate);
  const spans = barSpans(beats, downbeatIndex, sampleRate, len);
  const bandShare = spans.length ? 0.6 : 1;
  const prog = opts.onProgress;
  const { waveform, rms } = bandPass(channels, sampleRate, opts.pointsPerSec ?? DEFAULT_POINTS_PER_SEC, spans, prog && ((r) => prog(r * bandShare)));
  if (!spans.length) return { waveform, bars: [] };
  const flux = fluxPerBar(computeFlux(channels, sampleRate, prog && ((r) => prog(bandShare + r * (1 - bandShare)))), spans);
  const bars: BarStat[] = spans.map((sp, i) => ({
    bar: sp.bar, startSec: sp.startSec,
    rms: rms[i]![0]!, low: rms[i]![1]!, mid: rms[i]![2]!, high: rms[i]![3]!, flux: flux[i]!,
  }));
  return { waveform, bars };
}

/** 3帯域の振幅の包絡（1秒 pointsPerSec 点。既定100）。 */
export function computeWaveform(channels: Float32Array[], sampleRate: number, pointsPerSec: number = DEFAULT_POINTS_PER_SEC): Waveform {
  return bandPass(channels, sampleRate, pointsPerSec, []).waveform;
}

/** beats は4分音符の拍（秒）、downbeatIndex は1小節目の1拍目の添字。beats が null や空なら [] */
export function computeBars(channels: Float32Array[], sampleRate: number, beats: Float64Array | null, downbeatIndex: number): BarStat[] {
  return analyzeBands(channels, sampleRate, beats, downbeatIndex).bars;
}
