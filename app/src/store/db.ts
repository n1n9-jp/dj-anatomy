// IndexedDB（第3波。ST-1 が実装する）。形は仮。
import type { Track } from '../types';

export interface TrackStore {
  getTrack(id: string): Promise<Track | null>;
  putTrack(track: Track): Promise<void>;
}

export function openTrackStore(): Promise<TrackStore> {
  throw new Error('todo');
}
