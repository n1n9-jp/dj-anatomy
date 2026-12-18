// 16拍ごとの「拍と音のずれ」の判定。W-2 が実装する。 ← spikes/beatgrid/analyze.py
import type { DriftSegment } from '../types';

export function detectDrift(channels: Float32Array[], sampleRate: number, beats: Float64Array): DriftSegment[] {
  void channels; void sampleRate; void beats;
  throw new Error('todo');
}
