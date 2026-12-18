// Worker の入口。W-1 が実装する。形は仮（W-1 が決めてよい）。
// 実際の Worker 本体（self.onmessage の結線）は W-1 が足す。F0 では何も起動しない。
import type { AnalyzeRequest, AnalyzeResponse } from '../types';

export function handleAnalyze(req: AnalyzeRequest, post: (res: AnalyzeResponse) => void): void {
  void req; void post;
  throw new Error('todo');
}
