// フェーダー、クロスフェーダー（等パワー）、Analyser。A-2 が実装する。 ← spikes/latency/src/mixer.js
import type { Clock, DeckEngine, DeckId, Mixer } from '../types';

export function createMixer(
  clock: Clock,
  decks: Record<DeckId, Pick<DeckEngine, 'output'>>,
  opts: { order: 4 | 8 } = { order: 8 },
): Mixer {
  void clock; void decks; void opts;
  throw new Error('todo');
}
