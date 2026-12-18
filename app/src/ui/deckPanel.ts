// デッキのパネル（曲名・BPM・再生／CUE／ナッジ・ピッチ）。U-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface DeckPanelProps {}
export interface DeckPanelCallbacks {}

export function mountDeckPanel(el: HTMLElement, callbacks: DeckPanelCallbacks): UiHandle<DeckPanelProps> {
  void el; void callbacks;
  throw new Error('todo');
}
