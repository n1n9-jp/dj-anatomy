// MikTags → Grid（docs/spikes/beatgrid.md 6章の規則）と、Grid の問い合わせ。T-2 が実装する。
//
// 規則の要点（出典は beatgrid.md 6章と design.md 5.3）
// - 拍の位置は常に `beats` から取る。直線に当てはめ直さない。可変の一覧は拍の間を線形補間する。
// - 一覧の間隔の BPM が `tempo` のちょうど2倍（許容 HALVE_TOLERANCE）なら、1つおきに使い、Cue 1 に近い側を取る。
// - 負の時刻の拍はそのまま持つ。一覧の両端の外は、端の数拍の間隔の中央値で外挿する。
// - キューは拍に吸着させない。最寄りの拍から 10ms 以上離れたキューがあれば cueOffBeat。
//
// 関数の形（F0 の仮置きからの変更なし）
// - 「位相」「k 番目の拍」の k は、Grid.beats の添字（downbeatIndex 基準ではない）。小数は拍の間の位置。
// - barLines の bar は downbeatIndex の小節が 0（それより前は負）。1小節＝4拍。画面に番号を出すときだけ +1 する。
//   アプリ全体で小節番号の内部の基準はこれ（analysis/waveform.ts の BarStat.bar も同じ）。
import type { Grid, MikCue, MikTags, Sec } from '../types';

/** 一覧の BPM が tempo の2倍とみなす許容（比の差。0.1%）。beatgrid.md 6章「ちょうど2倍（差0.1%以内）」。実測の2曲は 0.1% 以内 */
const HALVE_TOLERANCE = 0.001;
/** constant とみなす間隔のばらつき（(最大−最小)÷中央値）。固定グリッドの実測は 1e-11 秒程度 */
const CONSTANT_SPREAD = 0.002;
/** キューが最寄りの拍からこれ以上離れていたら cueOffBeat（秒） */
const CUE_OFF_BEAT_SEC = 0.010;
/** 端の外挿に使う間隔の数 */
const EDGE_INTERVALS = 4;
/** 1小節の拍数 */
const BEATS_PER_BAR = 4;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  const m = n >> 1;
  return n % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

function intervalsOf(beats: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 1; i < beats.length; i++) out.push(beats[i]! - beats[i - 1]!);
  return out;
}

/** Cue 1：名前が「Cue 1」の（大文字小文字・空白は問わない）キュー。なければ配列の先頭。キューがなければ null */
export function cue1Of(cues: MikCue[]): MikCue | null {
  const named = cues.find((c) => /^\s*cue\s*0*1\s*$/i.test(c.name));
  return named ?? cues[0] ?? null;
}

/** sorted な配列で t に最も近い要素の添字（同距離なら小さい方）。空なら -1 */
function nearestIndex(beats: ArrayLike<number>, t: number): number {
  const n = beats.length;
  if (n === 0) return -1;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (beats[mid]! < t) lo = mid + 1; else hi = mid;
  }
  // lo は t 以上の最初の添字
  if (lo > 0 && t - beats[lo - 1]! <= beats[lo]! - t) return lo - 1;
  return lo;
}

/** 拍の一覧を整える：有限な値だけ、昇順、重複（間隔が 0 以下）を除く */
function cleanBeats(src: number[]): Float64Array {
  const s = src.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  const out: number[] = [];
  for (const x of s) {
    if (out.length === 0 || x - out[out.length - 1]! > 1e-9) out.push(x);
  }
  return Float64Array.from(out);
}

/** 拍の一覧もテンポもないタグなら null */
export function gridFromMik(t: MikTags): Grid | null {
  // 拍の一覧がなければ位置が決まらない（tempo だけでは 1 拍目の位置も曲の範囲も分からない）
  if (!t.beats) return null;
  const all = cleanBeats(t.beats);
  if (all.length < 2) return null;

  const cue1 = cue1Of(t.cues);
  const cue1Sec = cue1 ? cue1.timeMs / 1000 : null;

  const medInterval = median(intervalsOf(all));
  const listBpm = 60 / medInterval;
  const tempo = t.tempo !== null && Number.isFinite(t.tempo) && t.tempo > 0 ? t.tempo : null;

  let beats = all;
  let bpm = listBpm;
  let halvedFrom8th = false;
  if (tempo !== null && Math.abs(listBpm / (2 * tempo) - 1) <= HALVE_TOLERANCE) {
    // 1つおき。Cue 1 に最も近い拍の側（偶数か奇数か）。Cue 1 がなければ偶数側
    const parity = cue1Sec === null ? 0 : nearestIndex(all, cue1Sec) % 2;
    const half: number[] = [];
    for (let i = parity; i < all.length; i += 2) half.push(all[i]!);
    if (half.length >= 2) {
      beats = Float64Array.from(half);
      bpm = tempo;
      halvedFrom8th = true;
    }
  }

  const iv = intervalsOf(beats);
  const med = median(iv);
  const spread = (Math.max(...iv) - Math.min(...iv)) / med;
  const constant = spread <= CONSTANT_SPREAD;

  const downbeatIndex = cue1Sec === null ? 0 : nearestIndex(beats, cue1Sec);

  const grid: Grid = { source: 'mik', bpm, beats, constant, downbeatIndex, halvedFrom8th, cueOffBeat: false };
  grid.cueOffBeat = t.cues.some((c) => {
    const sec = c.timeMs / 1000;
    const k = Math.round(beatPhase(grid, sec));
    return Math.abs(sec - timeOfBeat(grid, k)) >= CUE_OFF_BEAT_SEC - 1e-9;
  });
  return grid;
}

/** 端（先頭／末尾）の1拍の長さ。端の数拍の間隔の中央値 */
function edgeLength(g: Grid, end: 'head' | 'tail'): Sec {
  const n = g.beats.length;
  if (n < 2) return 60 / g.bpm;
  const m = Math.min(EDGE_INTERVALS, n - 1);
  const xs: number[] = [];
  for (let j = 0; j < m; j++) {
    const i = end === 'head' ? j : n - 2 - j;
    xs.push(g.beats[i + 1]! - g.beats[i]!);
  }
  return median(xs);
}

/** t 以下で最大の拍の添字 i（0 ≤ i ≤ n-2）。両端の外は端の区間に丸める。n ≥ 2 が前提 */
function segmentOf(beats: Float64Array, t: Sec): number {
  const n = beats.length;
  let lo = 0;
  let hi = n - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (beats[mid]! <= t) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/**
 * posSec の拍の位相（beats の添字の単位。整数のとき拍の頭。小数は拍の間の位置）。timeOfBeat の逆。
 * 一覧の範囲内は拍の間を線形補間、外は端の間隔で外挿。拍が 0〜1 個の Grid は bpm から作る。
 */
export function beatPhase(g: Grid, posSec: Sec): number {
  const b = g.beats;
  const n = b.length;
  if (n === 0) return posSec * g.bpm / 60;
  if (n === 1) return (posSec - b[0]!) * g.bpm / 60;
  if (posSec < b[0]!) return (posSec - b[0]!) / edgeLength(g, 'head');
  if (posSec > b[n - 1]!) return n - 1 + (posSec - b[n - 1]!) / edgeLength(g, 'tail');
  const i = segmentOf(b, posSec);
  return i + (posSec - b[i]!) / (b[i + 1]! - b[i]!);
}

/** k 番目の拍の時刻（秒）。範囲外や小数は外挿する */
export function timeOfBeat(g: Grid, k: number): Sec {
  const b = g.beats;
  const n = b.length;
  if (n === 0) return k * 60 / g.bpm;
  if (n === 1) return b[0]! + k * 60 / g.bpm;
  if (k < 0) return b[0]! + k * edgeLength(g, 'head');
  if (k > n - 1) return b[n - 1]! + (k - (n - 1)) * edgeLength(g, 'tail');
  const i = Math.min(Math.floor(k), n - 2);
  const frac = k - i;
  if (frac === 0) return b[i]!;
  if (frac === 1) return b[i + 1]!;
  return b[i]! + frac * (b[i + 1]! - b[i]!);
}

/** posSec の位置での1拍の長さ（秒）。拍の頭ちょうどなら、そこから始まる拍の長さ */
export function beatLengthAt(g: Grid, posSec: Sec): Sec {
  const b = g.beats;
  const n = b.length;
  if (n < 2) return 60 / g.bpm;
  if (posSec < b[0]!) return edgeLength(g, 'head');
  if (posSec >= b[n - 1]!) return edgeLength(g, 'tail');
  const i = segmentOf(b, posSec);
  return b[i + 1]! - b[i]!;
}

/** 小節線。bar＝小節の添字（downbeatIndex の小節が 0、それより前は負）。level 小節ごと（bar % level === 0）の線だけ返す */
export interface BarLine { sec: Sec; bar: number }
export type BarLevel = 1 | 8 | 16 | 32;

/** from〜to（両端を含む）の小節線。一覧の外も外挿して返す */
export function barLines(g: Grid, from: Sec, to: Sec, level: BarLevel): BarLine[] {
  if (!Number.isFinite(from) || !Number.isFinite(to) || from > to) return [];
  const d = g.downbeatIndex;
  const barOf = (sec: Sec) => (beatPhase(g, sec) - d) / BEATS_PER_BAR;
  // 余裕を1小節とって level の倍数に切り上げ・切り下げ、あとで時刻で絞る
  const first = Math.floor(barOf(from)) - 1;
  const last = Math.ceil(barOf(to)) + 1;
  const out: BarLine[] = [];
  for (let bar = Math.ceil(first / level) * level; bar <= last; bar += level) {
    const sec = timeOfBeat(g, d + bar * BEATS_PER_BAR);
    if (sec >= from && sec <= to) out.push({ sec, bar: bar === 0 ? 0 : bar }); // -0 を避ける
  }
  return out;
}

/** 画面用の小節線：その線が属する最大の level（32 > 16 > 8 > 1）を付けた1本。bar は内部の基準のまま（0 始まり） */
export interface ViewBarLine { sec: Sec; level: BarLevel; bar: number }

/**
 * from〜to（両端を含む）の画面用の小節線を、sec の昇順で返す。level 32→16→8→1 の順に barLines を呼び、
 * 同じ sec の線は大きい level を残して1本にする。ui/waveformView.ts の WaveBarLine にそのまま渡せる。
 */
export function viewBarLines(g: Grid, from: Sec, to: Sec): ViewBarLine[] {
  const seen = new Set<Sec>();
  const out: ViewBarLine[] = [];
  for (const level of [32, 16, 8, 1] as const) {
    for (const l of barLines(g, from, to, level)) {
      if (seen.has(l.sec)) continue;
      seen.add(l.sec);
      out.push({ sec: l.sec, level, bar: l.bar });
    }
  }
  out.sort((a, b) => a.sec - b.sec);
  return out;
}
