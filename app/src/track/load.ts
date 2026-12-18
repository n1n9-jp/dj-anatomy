// File → ハッシュ → デコード → priming の判定 → Track。T-3 が実装する。
import type { Clock, Track } from '../types';

export function loadTrack(file: File, clock: Clock): Promise<{ track: Track; buffer: AudioBuffer }> {
  void file; void clock;
  throw new Error('todo');
}
