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
//   配分は 帯域・小節 0〜0.3、ずれ判定 0.3〜1（拍がなければ帯域だけで 0〜1）。
// ・ずれ判定（拍があるとき）が例外を出しても result は返す（drift は null）。理由は Worker の console.warn に出る。
// ・失敗は例外にせず `error`（message つき）で返す。

import type { AnalyzeRequest, AnalyzeResponse, DriftSegment, TrackAnalysis } from '../types';
import { analyzeDrift } from './drift';
import { analyzeBands } from './waveform';

/** 解析器の名前とバージョン（TrackAnalysis.analyzer。変えたら読み込み済みの結果は解析し直し）。
 *  出力が変わる変更（帯域・間引き・flux の定義、drift の追加など）のたびに版を上げる。
 *  /2：ずれ判定（drift）を結線（W-2b）。名前の bands は据え置き（読み込み済みの結果の比較は版の数字だけで足りる） */
export const ANALYZER = 'dj-anatomy-bands/2';

/** ずれの判定の呼び出し口（既定は drift.ts の analyzeDrift。テストで差し替える） */
export type DriftFn = (
  channels: Float32Array[], sampleRate: number, beats: Float64Array | null, downbeatIndex: number,
  onProgress?: (ratio: number) => void,
) => DriftSegment[] | null;

/** 進捗の配分：帯域・小節の解析が全体のどこまでか。残りがずれ判定。
 *  実測（5分、48kHz ステレオ、2コアのマシン）で帯域 約2.4秒、ずれ判定 約5.3秒 → 帯域は約3割 */
const BANDS_SHARE = 0.3;
const PROGRESS_STEP = 0.05;

/** ずれ判定が失敗したときの知らせ先。結果の型（TrackAnalysis／AnalyzeResponse）には置き場がないので、
 *  既定は Worker の console.warn（DevTools で見える）。呼び出し元が受け取りたければ差し替える */
export type WarnFn = (message: string) => void;

export function handleAnalyze(
  req: AnalyzeRequest, post: (res: AnalyzeResponse) => void,
  drift: DriftFn = analyzeDrift, warn: WarnFn = (m) => console.warn(m),
): void {
  const { trackId } = req;
  try {
    if (req.type !== 'analyze') throw new Error(`知らない要求です: ${String((req as { type?: unknown }).type)}`);
    if (!Array.isArray(req.channels) || !req.channels.length) throw new Error('チャンネルがありません（transfer 済みで空になった可能性）');
    if (!req.channels[0]!.length) throw new Error('音のデータが空です（transfer 済みで空になった可能性）');

    // 拍があるときだけずれ判定をするので、拍がなければ帯域の解析が全体（進捗が途中で止まらないように）
    const withDrift = !!req.beats && req.beats.length > 0;
    const bandsShare = withDrift ? BANDS_SHARE : 1;

    // 進捗は単調に増えるときだけ、5% 刻みで送る。1 は送らない（result が完了の合図）
    let lastSent = 0;
    const emit = (ratio: number) => {
      if (ratio - lastSent >= PROGRESS_STEP && ratio < 1) { lastSent = ratio; post({ type: 'progress', trackId, ratio }); }
    };
    post({ type: 'progress', trackId, ratio: 0 });

    const { waveform, bars } = analyzeBands(req.channels, req.sampleRate, req.beats, req.downbeatIndex, {
      onProgress: (r) => emit(Math.min(1, r) * bandsShare),
    });

    // ずれ判定。失敗しても波形と小節は返す（drift は null。理由は warn に残す）
    let segments: DriftSegment[] | null = null;
    if (withDrift) {
      try {
        segments = drift(req.channels, req.sampleRate, req.beats, req.downbeatIndex,
          (r) => emit(bandsShare + Math.min(1, Math.max(0, r)) * (1 - bandsShare)));
      } catch (e) {
        segments = null;
        warn(`ずれ判定に失敗しました（trackId ${trackId}）。波形と小節だけ返します: ${e instanceof Error ? e.message : String(e)}`);
      }
    }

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
