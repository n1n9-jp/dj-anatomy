// 単一HTML化の試験用の入口（本体の main.ts の代わり）。本実装のモジュールを、本体と同じ依存で束ねて window.__single に出す。
// ここにあるのは、file:// で問題になる3か所（worklet＝createDeck、解析 Worker＝loadTrack、デコード）に届く最小限の部品だけ。
import { createClock } from '../../src/audio/clock';
import { createDeck } from '../../src/audio/deck';
import { loadTrack } from '../../src/track/load';

declare global {
  interface Window { __single?: { createClock: typeof createClock; createDeck: typeof createDeck; loadTrack: typeof loadTrack } }
}

window.__single = { createClock, createDeck, loadTrack };
