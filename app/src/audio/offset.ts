// offsetMs（純関数）。spikes/latency/src/deck.js の offsetMs を、拍の一覧（Grid.beats）に一般化した。
//
// track/grid.ts は別の担当が並行して作っているので、ここは Grid の beats（Float64Array、秒、昇順）だけを使い、
// grid.ts の関数には依存しない。必要な拍の補間（拍の位相、拍の長さ）は、この中に小さく書く。
import type { Grid, Ms, Sec } from '../types';

/** offsetMs に渡す側。DeckEngine の positionAt／rateAt と、その曲の Grid。 */
export interface OffsetSource {
  positionAt(t: Sec): Sec | null;
  rateAt(t: Sec): number;
  grid: Pick<Grid, 'beats'>;
}

/** 入力位置 pos の、拍の区間での位置。k＝区間の番号（拍 k〜k+1）、frac＝区間の中の割合、len＝その区間の長さ（秒） */
export interface BeatPos { k: number; frac: number; len: number }

/**
 * 拍の一覧 beats（秒、昇順）の中での位置 pos を、拍の区間と割合で返す。
 * 拍と拍の間は直線で補間する（間隔が一定でない一覧は、区間ごとの長さで割る）。
 * 最初の拍より前、最後の拍より後は、その端の区間の長さで外挿する（frac は 0 未満、1 以上になる）。
 * 拍が2つ未満、または区間の長さが 0 以下なら null。
 */
export function beatPosAt(beats: ArrayLike<number>, pos: Sec): BeatPos | null {
  const n = beats.length;
  if (n < 2) return null;
  // beats[k] <= pos となる最大の k（二分探索）を、0〜n-2 に収める
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (beats[mid]! <= pos) lo = mid; else hi = mid - 1;
  }
  const k = Math.min(lo, n - 2);
  const len = beats[k + 1]! - beats[k]!;
  if (!(len > 0)) return null;
  return { k, frac: (pos - beats[k]!) / len, len };
}

/**
 * 出力時刻 t の、AとBの拍のずれ（ms）。正＝Bが遅れ。±半拍に畳む。どちらかが止まっているなら null。
 *
 * 時刻 t に、2デッキの拍の位相の差（A−B）を求め、±半拍に畳んでから、Bの出力上の拍の長さ（拍の長さ ÷ 速度）で ms にする。
 * Aがちょうど拍の頭にいる時刻なら、「Bの次の拍（または直前の拍）までの時間」に等しい（Bの速度がその間一定なら）。
 */
export function offsetMs(a: OffsetSource, b: OffsetSource, t: Sec): Ms | null {
  const pa = a.positionAt(t), pb = b.positionAt(t);
  if (pa === null || pb === null) return null;
  const rb = b.rateAt(t);
  if (!(rb > 0)) return null;
  const ba = beatPosAt(a.grid.beats, pa), bb = beatPosAt(b.grid.beats, pb);
  if (!ba || !bb) return null;
  // 整数（何拍目か）の差は畳むので、割合だけを引く
  let d = ba.frac - bb.frac;
  d -= Math.round(d);
  return (d * bb.len * 1000) / rb;
}
