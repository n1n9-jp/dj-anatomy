// AudioContext の生成・resume、outputNow()（getOutputTimestamp の外挿）。A-1 が実装する。
import type { Clock } from '../types';

/** 48kHz、latencyHint: 'interactive' の AudioContext を作り、Clock にして返す。 */
export function createClock(): Clock {
  throw new Error('todo');
}
