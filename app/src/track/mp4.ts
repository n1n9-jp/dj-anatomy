// m4a の ilst・iTunSMPB・stts・mdat 範囲。T-1 が実装する。 ← tools/dump-tags.mjs
import type { M4aInfo } from '../types';

export function parseM4a(bytes: Uint8Array): M4aInfo {
  void bytes;
  throw new Error('todo');
}
