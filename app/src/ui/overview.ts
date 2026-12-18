// 引きの図（第3波）。O-1 が実装する。Props／Callbacks の中身は担当が決める（F0 では空）。
import type { UiHandle } from './handle';

export interface OverviewProps {}
export interface OverviewCallbacks {}

export function mountOverview(el: HTMLElement, callbacks: OverviewCallbacks): UiHandle<OverviewProps> {
  void el; void callbacks;
  throw new Error('todo');
}
