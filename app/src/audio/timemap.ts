// 予約区間の時間対応表（純関数。「呼んだ時刻以降を消す」規則）。A-1 が実装する。形は仮（A-1 が決めてよい）。
import type { Sec } from '../types';

/** schedule() が返す区間。output＝出力時刻、input＝入力位置（秒） */
export interface Segment { output: Sec; input: Sec; rate: number; active: boolean }
export type TimeMap = readonly Segment[];

/** calledAt 以降の区間を取り除いてから seg を足した新しい表を返す。 */
export function applySegment(map: TimeMap, seg: Segment, calledAt: Sec): TimeMap {
  void map; void seg; void calledAt;
  throw new Error('todo');
}

/** 出力時刻 t に鳴っている区間。なければ null */
export function segmentAt(map: TimeMap, t: Sec): Segment | null {
  void map; void t;
  throw new Error('todo');
}
