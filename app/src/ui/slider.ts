// 1点スライダー（single-point-slider の定義そのまま。slider.css とセット）。U-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface SliderProps {}
export interface SliderCallbacks {}

export function mountSlider(el: HTMLElement, callbacks: SliderCallbacks): UiHandle<SliderProps> {
  void el; void callbacks;
  throw new Error('todo');
}
