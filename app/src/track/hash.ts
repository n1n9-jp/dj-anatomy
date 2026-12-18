// mdat 範囲の SHA-256（Track.id）。T-3 が実装する。形は仮（T-3 が決めてよい）
import type { M4aInfo } from '../types';

/** 音声データ部分（mdat）だけの SHA-256（16進）。mdat が不明なら全体 */
export function hashAudioData(bytes: Uint8Array, mdat: M4aInfo['mdat']): Promise<string> {
  void bytes; void mdat;
  throw new Error('todo');
}
