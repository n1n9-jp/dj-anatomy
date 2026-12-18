// 区切りの印（第3波）。MK-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface MarkersProps {}
export interface MarkersCallbacks {}

export function mountMarkers(el: HTMLElement, callbacks: MarkersCallbacks): UiHandle<MarkersProps> {
  void el; void callbacks;
  throw new Error('todo');
}
