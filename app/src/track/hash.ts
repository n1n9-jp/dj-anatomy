// Track.id：音声データ部分（mdat 本体）の SHA-256。T-3。
//
// タグだけが違う（MIK で付け直した）同じ音の m4a は mdat が同じなので、同じ id になる。
// mdat の範囲がわからないファイル（mp3 など、壊れた m4a）は、ファイル全体のハッシュに
// 補助キー（ファイル名・サイズ）を混ぜる。この場合、同じ音でもタグやファイル名が違えば id は変わる。
import type { M4aInfo } from '../types';

/** mdat が使えないときの補助キー */
export interface HashAux { fileName: string; fileSize: number }

const hex = (d: ArrayBuffer): string => Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');

async function sha256(data: Uint8Array): Promise<string> {
  // 型だけの問題：Uint8Array<ArrayBufferLike> は BufferSource に入らないと言われる。実行時は ArrayBufferView なのでそのまま渡せる（subarray の範囲だけが対象になる）
  return hex(await crypto.subtle.digest('SHA-256', data as unknown as BufferSource));
}

/** 範囲が bytes に収まる mdat だけ使う（細工・切れたファイルでの例外を避ける） */
function usableMdat(bytes: Uint8Array, mdat: M4aInfo['mdat']): { offset: number; length: number } | null {
  if (!mdat) return null;
  const { offset, length } = mdat;
  if (!Number.isInteger(offset) || !Number.isInteger(length) || offset < 0 || length <= 0 || offset + length > bytes.byteLength) return null;
  return { offset, length };
}

/**
 * Track.id にする SHA-256（小文字16進、64文字）。
 *  ・mdat あり：bytes.subarray(offset, offset+length) だけのハッシュ（コピーを作らない）
 *  ・mdat なし：ファイル全体のハッシュと aux（ファイル名・サイズ）をもう一度ハッシュして、`f-` を付ける。aux がなければ全体のハッシュのみ
 * デコード（bytes を切り離す）の前に呼ぶこと。
 */
export async function hashAudioData(bytes: Uint8Array, mdat: M4aInfo['mdat'], aux?: HashAux): Promise<string> {
  const range = usableMdat(bytes, mdat);
  if (range) return sha256(bytes.subarray(range.offset, range.offset + range.length));
  const whole = await sha256(bytes);
  if (!aux) return whole;
  return `f-${await sha256(new TextEncoder().encode(`${whole}\n${aux.fileName}\n${aux.fileSize}`))}`;
}
