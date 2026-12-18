// 解析 Worker の入口。W-1。
//
// 使い方（メインスレッド側。T-3 が書く）：
//   const w = new Worker(new URL('../analysis/worker.ts', import.meta.url), { type: 'module' });
//   w.postMessage(req, req.channels.map((c) => c.buffer));    // transfer。送った側の配列は空になる
//   w.onmessage = (e: MessageEvent<AnalyzeResponse>) => { ... };
//
// ・channels は transfer で受け取る。受け取った時点で Worker が持ち主で、解析が終わったらどこにも残さない
//   （この関数が戻れば参照は消え、GC できる）。送り返すのは波形の配列（3本）だけで、これも transfer する。
// ・progress は 5% 刻みで増えたときだけ送る（20通ほど）。result の前に 1 を送ることはしない（result が完了の合図）。
// ・失敗は例外にせず `error`（message つき）で返す。

import type { AnalyzeRequest, AnalyzeResponse, DriftSegment, TrackAnalysis } from '../types';
import { analyzeBands } from './waveform';

/** 解析器の名前とバージョン（TrackAnalysis.analyzer。変えたら読み込み済みの結果は解析し直し）。
 *  出力が変わる変更（帯域・間引き・flux の定義、drift の追加など）のたびに版を上げる */
export const ANALYZER = 'dj-anatomy-bands/1';

/** ずれの判定の呼び出し口。W-2 が analysis/drift.ts の detectDrift を `DRIFT` に入れる（いまは null ＝ drift は null を返す）。
 *  W-2 は入れるときに ANALYZER の版を上げ、PROGRESS の配分（下）も見直す */
export type DriftFn = (channels: Float32Array[], sampleRate: number, beats: Float64Array) => DriftSegment[];
const DRIFT: DriftFn | null = null;

/** 進捗の配分：帯域・小節の解析が全体のどこまでか（W-2 が drift を足すときは 1 より小さくする） */
const BANDS_SHARE = 1;
const PROGRESS_STEP = 0.05;

export function handleAnalyze(req: AnalyzeRequest, post: (res: AnalyzeResponse) => void, drift: DriftFn | null = DRIFT): void {
  const { trackId } = req;
  try {
    if (req.type !== 'analyze') throw new Error(`知らない要求です: ${String((req as { type?: unknown }).type)}`);
    if (!Array.isArray(req.channels) || !req.channels.length) throw new Error('チャンネルがありません（transfer 済みで空になった可能性）');
    if (!req.channels[0]!.length) throw new Error('音のデータが空です（transfer 済みで空になった可能性）');

    let lastSent = 0;
    post({ type: 'progress', trackId, ratio: 0 });
    const { waveform, bars } = analyzeBands(req.channels, req.sampleRate, req.beats, req.downbeatIndex, {
      onProgress: (r) => {
        const ratio = Math.min(1, r) * BANDS_SHARE;
        if (ratio - lastSent >= PROGRESS_STEP && ratio < 1) { lastSent = ratio; post({ type: 'progress', trackId, ratio }); }
      },
    });

    // 拍がなければ drift はなし（null）。W-2 の関数が入ったら、拍があるときだけ呼ぶ
    const segments = drift && req.beats && req.beats.length ? drift(req.channels, req.sampleRate, req.beats) : null;

    const analysis: TrackAnalysis = { analyzer: ANALYZER, waveform, bars, drift: segments };
    post({ type: 'result', trackId, analysis });
  } catch (e) {
    post({ type: 'error', trackId, message: e instanceof Error ? e.message : String(e) });
  }
}

// ---- Worker として動くときだけ結線する（Node の単体テストやメインスレッドから import しても何も起動しない） ----
declare const WorkerGlobalScope: unknown;
interface WorkerScope { onmessage: ((e: MessageEvent) => void) | null; postMessage(m: unknown, transfer: Transferable[]): void }

if (typeof WorkerGlobalScope !== 'undefined') {
  const scope = globalThis as unknown as WorkerScope;
  scope.onmessage = (e: MessageEvent) => {
    const req = e.data as AnalyzeRequest | undefined;
    if (!req || req.type !== 'analyze') return;
    handleAnalyze(req, (res) => {
      const transfer: Transferable[] = res.type === 'result'
        ? [res.analysis.waveform.low.buffer, res.analysis.waveform.mid.buffer, res.analysis.waveform.high.buffer]
        : [];
      scope.postMessage(res, transfer);
    });
  };
}
