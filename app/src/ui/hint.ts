// 一行解説（第3波）。H-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface HintProps {}
export interface HintCallbacks {}

export function mountHint(el: HTMLElement, callbacks: HintCallbacks): UiHandle<HintProps> {
  void el; void callbacks;
  throw new Error('todo');
}
