// E2E の接点。URL に ?test があるときだけ window.__dj を出す。
// 本物の DebugApi は main.ts の boot() が作り、ここの installDebug で置く。
// あわせて、?test のときだけ window.__djPerf（rAF の間隔と1フレームの描画時間）を出す（計画 1.4 の記録用）。
import type { DebugApi } from './types';

/** 毎フレームの記録（ms）。frames＝rAF の間隔、draws＝A＋B の波形の描画にかかった時間、works＝1フレームの処理の全体（波形＋ずれ＋パネル＋引き） */
export interface FramePerf { frames: number[]; draws: number[]; works: number[] }

export interface PerfSummary {
  n: number;
  intervalMean: number; intervalMax: number; intervalOver20Pct: number;
  drawMean: number; drawMedian: number; drawP95: number; drawMax: number;
  workMean: number; workMedian: number; workP95: number; workMax: number;
}
export interface PerfApi { reset(): void; summary(): PerfSummary }

declare global {
  interface Window { __dj?: DebugApi; __djPerf?: PerfApi }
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

export function summarizePerf(p: FramePerf): PerfSummary {
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const sortedOf = (a: number[]) => [...a].sort((x, y) => x - y);
  const qOf = (a: number[], r: number) => (a.length ? a[Math.min(a.length - 1, Math.floor(r * a.length))]! : 0);
  const sorted = sortedOf(p.draws), work = sortedOf(p.works);
  const q = (r: number) => qOf(sorted, r);
  return {
    n: p.frames.length,
    intervalMean: mean(p.frames), intervalMax: p.frames.length ? Math.max(...p.frames) : 0,
    intervalOver20Pct: p.frames.length ? (100 * p.frames.filter((x) => x > 20).length) / p.frames.length : 0,
    drawMean: mean(p.draws), drawMedian: q(0.5), drawP95: q(0.95), drawMax: qOf(sorted, 1),
    workMean: mean(p.works), workMedian: qOf(work, 0.5), workP95: qOf(work, 0.95), workMax: qOf(work, 1),
  };
}

/** ?test のときだけ window.__djPerf を置く */
export function installPerf(p: FramePerf): void {
  if (!isTestMode()) return;
  window.__djPerf = {
    reset() { p.frames.length = 0; p.draws.length = 0; p.works.length = 0; },
    summary: () => summarizePerf(p),
  };
}
