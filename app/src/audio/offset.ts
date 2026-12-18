// offsetMs（純関数。拍の一覧に一般化）。A-1 が実装する。 ← spikes/latency/src/deck.js の offsetMs
import type { Grid, Ms, Sec } from '../types';

/** offsetMs に渡す側。DeckEngine の positionAt／rateAt と、その曲の Grid。形は仮（A-1 が決めてよい） */
export interface OffsetSource {
  positionAt(t: Sec): Sec | null;
  rateAt(t: Sec): number;
  grid: Grid;
}

/** 出力時刻 t の、AとBの拍のずれ（ms）。正＝Bが遅れ。±半拍に畳む。どちらかが止まっているなら null */
export function offsetMs(a: OffsetSource, b: OffsetSource, t: Sec): Ms | null {
  void a; void b; void t;
  throw new Error('todo');
}
