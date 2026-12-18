// 操作（読み込み・再生・ピッチ…）。S-0 が実装する。形は仮（S-0 が決めてよい）。
import type { AppState, DeckId } from '../types';
import type { Store } from './store';

export interface Actions {
  setPitch(deck: DeckId, rate: number): void;
  setPitchRange(deck: DeckId, pct: 8 | 16): void;
  setKeylock(deck: DeckId, on: boolean): void;
  setPlaying(deck: DeckId, playing: boolean): void;
  setEq(deck: DeckId, band: 0 | 1 | 2, pos: number): void;
  setFader(deck: DeckId, v: number): void;
  setCrossfader(x: number): void;
}

export function createActions(store: Store<AppState>): Actions {
  void store;
  throw new Error('todo');
}
