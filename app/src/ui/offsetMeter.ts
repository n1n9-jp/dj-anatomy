// ずれ表示（SVG。−½〜+½拍、A●中央、B◆、直近8拍）。U-3 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface OffsetMeterProps {}
export interface OffsetMeterCallbacks {}

export function mountOffsetMeter(el: HTMLElement, callbacks: OffsetMeterCallbacks): UiHandle<OffsetMeterProps> {
  void el; void callbacks;
  throw new Error('todo');
}
