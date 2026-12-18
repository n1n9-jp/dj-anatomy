// E2E の接点。URL に ?test があるときだけ window.__dj を出す。
// F0 では空の実装（ready だけ解決済みで、残りは todo）。I-1 が本物の DebugApi を渡す。
import type { DebugApi } from './types';

declare global {
  interface Window { __dj?: DebugApi }
}

export function isTestMode(search: string = location.search): boolean {
  return new URLSearchParams(search).has('test');
}

export function createEmptyDebugApi(): DebugApi {
  const todo = (): never => { throw new Error('todo'); };
  return {
    ready: Promise.resolve(),
    state: todo, loadUrl: todo, outputNow: todo, offsetMs: todo, offsetHistory: todo, positions: todo, play: todo, pause: todo, setRate: todo,
  };
}

/** ?test のときだけ window.__dj に api を置く。通常の URL では何も出さない。 */
export function installDebug(api: DebugApi = createEmptyDebugApi()): void {
  if (isTestMode()) window.__dj = api;
}
