// アイソレーター（LR8／LR4）と EQ型。A-2 が実装する。 ← spikes/latency/src/eq.js。形は仮（A-2 が決めてよい）
import type { EqKind } from '../types';

export interface EqStage {
  readonly input: AudioNode;
  readonly output: AudioNode;
  setBand(band: 0 | 1 | 2, pos: number): void;   // pos ∈ [-1,1]、0＝素通し
}

export function createEq(ctx: BaseAudioContext, kind: EqKind, opts?: { order?: 4 | 8 }): EqStage {
  void ctx; void kind; void opts;
  throw new Error('todo');
}
