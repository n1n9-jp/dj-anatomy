// 波形（Canvas。3色、小節線、再生位置を中央に固定）。U-2 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface WaveformViewProps {}
export interface WaveformViewCallbacks {}

export function mountWaveformView(el: HTMLElement, callbacks: WaveformViewCallbacks): UiHandle<WaveformViewProps> {
  void el; void callbacks;
  throw new Error('todo');
}
