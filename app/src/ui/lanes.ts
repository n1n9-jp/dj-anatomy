// 拍レーンと受け渡しの帯3本（第3波）。L-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface LanesProps {}
export interface LanesCallbacks {}

export function mountLanes(el: HTMLElement, callbacks: LanesCallbacks): UiHandle<LanesProps> {
  void el; void callbacks;
  throw new Error('todo');
}
