// 3帯域の波形の間引き、小節ごとの RMS・flux（純関数）。W-1 が実装する。形は仮（W-1 が決めてよい）
import type { BarStat, Waveform } from '../types';

export function computeWaveform(channels: Float32Array[], sampleRate: number, pointsPerSec?: number): Waveform {
  void channels; void sampleRate; void pointsPerSec;
  throw new Error('todo');
}

/** beats は4分音符の拍（秒）、downbeatIndex は1小節目の1拍目の添字 */
export function computeBars(channels: Float32Array[], sampleRate: number, beats: Float64Array, downbeatIndex: number): BarStat[] {
  void channels; void sampleRate; void beats; void downbeatIndex;
  throw new Error('todo');
}
