// MikTags → Grid（docs/spikes/beatgrid.md 6章の規則）と、Grid の問い合わせ。T-2 が実装する。
import type { Grid, MikTags, Sec } from '../types';

/** 拍の一覧もテンポもないタグなら null */
export function gridFromMik(t: MikTags): Grid | null {
  void t;
  throw new Error('todo');
}

/** posSec の拍の位相（拍の単位。整数のとき拍の頭。downbeatIndex ではなく beats の添字基準）。形は仮（T-2 が決めてよい） */
export function beatPhase(g: Grid, posSec: Sec): number {
  void g; void posSec;
  throw new Error('todo');
}

/** k 番目の拍の時刻（秒）。範囲外や小数は外挿する */
export function timeOfBeat(g: Grid, k: number): Sec {
  void g; void k;
  throw new Error('todo');
}

/** posSec の位置での1拍の長さ（秒） */
export function beatLengthAt(g: Grid, posSec: Sec): Sec {
  void g; void posSec;
  throw new Error('todo');
}

/** 小節線。bar＝小節の添字（downbeatIndex の小節が 0、それより前は負）。level 小節ごと（bar % level === 0）の線だけ返す */
export interface BarLine { sec: Sec; bar: number }
export type BarLevel = 1 | 8 | 16 | 32;

export function barLines(g: Grid, from: Sec, to: Sec, level: BarLevel): BarLine[] {
  void g; void from; void to; void level;
  throw new Error('todo');
}
