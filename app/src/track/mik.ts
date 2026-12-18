// Mixed In Key の "----" アトム（"mean:name" → 文字列）→ MikTags。T-1 が実装する。
import type { MikTags } from '../types';

export function decodeMik(raw: Record<string, string>): MikTags | null {
  void raw;
  throw new Error('todo');
}
