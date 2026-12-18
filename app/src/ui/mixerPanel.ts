// ミキサーのパネル（EQ・フェーダー・クロスフェーダー）。U-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface MixerPanelProps {}
export interface MixerPanelCallbacks {}

export function mountMixerPanel(el: HTMLElement, callbacks: MixerPanelCallbacks): UiHandle<MixerPanelProps> {
  void el; void callbacks;
  throw new Error('todo');
}
