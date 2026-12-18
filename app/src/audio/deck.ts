// DeckEngine の実装（signalsmith-stretch。numberOfInputs:1、preset:'cheaper'）。A-1 が実装する。 ← spikes/latency/src/deck.js
import type { Clock, DeckEngine, DeckId } from '../types';

export function createDeck(clock: Clock, id: DeckId): Promise<DeckEngine> {
  void clock; void id;
  throw new Error('todo');
}
