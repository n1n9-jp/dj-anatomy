// Set.events の記録。連続操作は毎秒30件までに間引く。S-0 が実装する。形は仮（S-0 が決めてよい）。
import type { SetEvent } from '../types';

export interface SetLog {
  record(ev: SetEvent): void;
  events(): SetEvent[];
}

export function createSetLog(maxPerSecond: number = 30): SetLog {
  void maxPerSecond;
  throw new Error('todo');
}
