// m4a の ilst・iTunSMPB・stts・mdat 範囲。 ← tools/dump-tags.mjs の MP4 部分
//
// 構成：moov > udta > meta(フルボックス) > ilst > 各アイテム > data
//   自由形式「----」は mean（名前空間）・name・data。data は 型(3バイト)＋ロケール(4バイト)＋値。
// Node の API は使わない（Uint8Array・DataView・TextDecoder だけ。ブラウザと Worker で動く）。
// 壊れた・欠けたアトムでは例外を出さず、読めた項目だけ返す（読めなかった項目は null／空）。
import type { M4aInfo } from '../types';
import { decodeMik } from './mik';

const MAX_DEPTH = 12; // 入れ子の上限（細工されたファイルで再帰が深くなりすぎないように）
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'udta']);

interface Box {
  type: string;
  start: number; // ヘッダーの先頭
  body: number; // 本体の先頭（ヘッダーの直後）
  end: number; // 本体の終わり（切れていれば親の終わりまで）
  truncated: boolean; // 宣言された大きさが親からはみ出している
}

/** [start, end) に並ぶボックスを順に返す。大きさが不正になったらそこで止める。 */
function* boxes(dv: DataView, start: number, end: number): Generator<Box> {
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p);
    const type = String.fromCharCode(dv.getUint8(p + 4), dv.getUint8(p + 5), dv.getUint8(p + 6), dv.getUint8(p + 7));
    let hdr = 8;
    if (size === 1) {
      if (p + 16 > end) return;
      size = dv.getUint32(p + 8) * 4294967296 + dv.getUint32(p + 12);
      hdr = 16;
    } else if (size === 0) {
      size = end - p; // 親の終わりまで
    }
    if (size < hdr) return;
    const truncated = p + size > end;
    yield { type, start: p, body: p + hdr, end: truncated ? end : p + size, truncated };
    p += size;
  }
}

interface TrackAcc {
  handler: string | null;
  timescale: number | null;
  sttsSamples: number | null;
}

interface Acc {
  ilsts: Box[];
  tracks: TrackAcc[];
  cur: TrackAcc | null;
}

function walk(dv: DataView, start: number, end: number, depth: number, acc: Acc): void {
  if (depth > MAX_DEPTH) return;
  for (const b of boxes(dv, start, end)) {
    try {
      if (b.type === 'meta') {
        // iTunes 形式はフルボックス（version/flags 4バイト）、QuickTime 形式は違う。直後の子が hdlr かで見分ける
        const full = !(b.body + 8 <= b.end && dv.getUint32(b.body + 4) === 0x68646c72);
        walk(dv, b.body + (full ? 4 : 0), b.end, depth + 1, acc);
      } else if (b.type === 'ilst') {
        acc.ilsts.push(b);
      } else if (b.type === 'trak') {
        const t: TrackAcc = { handler: null, timescale: null, sttsSamples: null };
        acc.tracks.push(t);
        const prev = acc.cur;
        acc.cur = t;
        walk(dv, b.body, b.end, depth + 1, acc);
        acc.cur = prev;
      } else if (CONTAINERS.has(b.type)) {
        walk(dv, b.body, b.end, depth + 1, acc);
      } else if (acc.cur && !b.truncated) {
        readTrackLeaf(dv, b, acc.cur);
      }
    } catch {
      // この箱だけ諦めて次へ
    }
  }
}

function readTrackLeaf(dv: DataView, b: Box, t: TrackAcc): void {
  const p = b.body;
  if (b.type === 'mdhd') {
    const v = dv.getUint8(p);
    const o = p + (v === 1 ? 20 : 12);
    if (o + 4 <= b.end) {
      const ts = dv.getUint32(o);
      if (ts > 0) t.timescale = ts;
    }
  } else if (b.type === 'hdlr') {
    if (p + 12 <= b.end) {
      t.handler = String.fromCharCode(dv.getUint8(p + 8), dv.getUint8(p + 9), dv.getUint8(p + 10), dv.getUint8(p + 11));
    }
  } else if (b.type === 'stts') {
    // サンプル数の合計 ＝ Σ(個数×時間幅)。AAC では timescale＝サンプルレートで、PCM のサンプル数になる
    const n = dv.getUint32(p + 4);
    const room = Math.floor((b.end - (p + 8)) / 8);
    if (n > room) return; // 表が途中で切れている：合計は信用できないので入れない
    let ticks = 0;
    for (let i = 0; i < n; i++) ticks += dv.getUint32(p + 8 + i * 8) * dv.getUint32(p + 12 + i * 8);
    t.sttsSamples = ticks;
  }
}

/** data ボックスの値を文字列で（UTF-8 の型 1、または型 0 で UTF-8 として読める場合）。 */
function dataText(bytes: Uint8Array, dv: DataView, b: Box): string | null {
  if (b.end - b.body < 8) return null;
  const type = dv.getUint32(b.body) & 0xffffff;
  const v = bytes.subarray(b.body + 8, b.end);
  if (type === 1) return new TextDecoder().decode(v);
  if (type === 0) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(v);
    } catch {
      return null;
    }
  }
  return null;
}

/** mean・name ボックスの文字列（先頭の version/flags 4バイトを除く）。 */
function plainText(bytes: Uint8Array, b: Box): string {
  return new TextDecoder().decode(bytes.subarray(Math.min(b.body + 4, b.end), b.end));
}

/** iTunSMPB：" 00000000 先頭遅延 末尾パディング 元のサンプル数 …"（16進）。 */
function parseSmpb(s: string | undefined): M4aInfo['smpb'] {
  if (s === undefined) return null;
  const w = s.trim().split(/\s+/);
  if (w.length < 4 || !w.slice(0, 4).every(x => /^[0-9a-fA-F]{1,16}$/.test(x))) return null;
  const [, priming, padding, originalSamples] = w.slice(0, 4).map(x => parseInt(x, 16));
  return { priming, padding, originalSamples };
}

export function parseM4a(bytes: Uint8Array): M4aInfo {
  const info: M4aInfo = { title: null, artist: null, smpb: null, sttsSamples: null, timescale: null, mdat: null, mik: null };
  try {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const acc: Acc = { ilsts: [], tracks: [], cur: null };

    // トップレベル：moov を読み、mdat の範囲（本体のみ。ヘッダーは含まない）を控える
    let mdat: { offset: number; length: number } | null = null;
    for (const b of boxes(dv, 0, bytes.length)) {
      try {
        if (b.type === 'moov') walk(dv, b.body, b.end, 1, acc);
        else if (b.type === 'mdat' && !b.truncated) {
          const length = b.end - b.body;
          if (mdat === null || length > mdat.length) mdat = { offset: b.body, length };
        }
      } catch {
        // 次へ
      }
    }
    info.mdat = mdat;

    // 音声トラック（hdlr が soun。なければ stts を持つ最初のトラック）
    const audio = acc.tracks.find(t => t.handler === 'soun' && t.sttsSamples !== null) ?? acc.tracks.find(t => t.sttsSamples !== null);
    if (audio) {
      info.sttsSamples = audio.sttsSamples;
      info.timescale = audio.timescale;
    }

    // ilst：「----」は "mean:name" → 値（最初のものを採る）、©nam・©ART はタイトルとアーティスト
    const raw: Record<string, string> = {};
    const seen = new Set<string>();
    for (const ilst of acc.ilsts) {
      try {
        for (const it of boxes(dv, ilst.body, ilst.end)) {
          if (it.truncated) continue;
          try {
            let mean: string | null = null;
            let name: string | null = null;
            let value: string | null = null;
            for (const c of boxes(dv, it.body, it.end)) {
              if (c.truncated) continue;
              if (c.type === 'mean') mean = plainText(bytes, c);
              else if (c.type === 'name') name = plainText(bytes, c);
              else if (c.type === 'data' && value === null) value = dataText(bytes, dv, c);
            }
            if (value === null) continue;
            if (it.type === '----') {
              if (mean === null || name === null) continue;
              const key = `${mean}:${name}`;
              if (!seen.has(key)) {
                seen.add(key);
                Object.defineProperty(raw, key, { value, enumerable: true, writable: true, configurable: true });
              }
            } else if (it.type === '\u00a9nam') {
              info.title ??= value === '' ? null : value;
            } else if (it.type === '\u00a9ART') {
              info.artist ??= value === '' ? null : value;
            }
          } catch {
            // このアイテムだけ諦める
          }
        }
      } catch {
        // 次の ilst へ
      }
    }
    info.smpb = parseSmpb(raw['com.apple.iTunes:iTunSMPB']);
    info.mik = decodeMik(raw);
  } catch {
    // 取れた分だけ返す
  }
  return info;
}
