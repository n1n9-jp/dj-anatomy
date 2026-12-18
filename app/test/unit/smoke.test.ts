import { describe, expect, it } from 'vitest';
import type { AppState, DeckId, Grid, Track } from '../../src/types';

// types.ts を読み込めて、型どおりの値が作れることだけを確かめる（実行時には型は消えるので、型チェックが本体）
describe('types', () => {
  it('型どおりの値が作れる', () => {
    const id: DeckId = 'A';
    const grid: Grid = { source: 'none', bpm: 120, beats: new Float64Array(0), constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false };
    const track: Track = {
      id: 'x',
      meta: { fileName: 'a.m4a', fileSize: 1, durationSec: 1, sampleRate: 48000, format: 'm4a', primingCheck: 'unknown' },
      tags: null, grid, analysis: null,
    };
    const state: Pick<AppState, 'tracks'> = { tracks: { [track.id]: track } };
    expect(id).toBe('A');
    expect(state.tracks.x?.grid?.bpm).toBe(120);
  });
});
