#!/usr/bin/env node
// dump-tags.mjs — MP3 のタグを全部書き出して確かめるための調査用スクリプト（依存ライブラリなし、Node 18+）
//
// 使い方:
//   node dump-tags.mjs 曲.mp3 [曲2.mp3 ...]        人が読む形式
//   node dump-tags.mjs --json 曲.mp3 > out.json      JSON で書き出す
//   node dump-tags.mjs --save-geob 曲.mp3            GEOB の中身を「曲.mp3.geob/説明文.bin」に保存（後で別ツールで照合する用）
//
// 出力するもの:
//   - ID3v2 の全フレーム（テキスト、TXXX、COMM、GEOB、PRIV、APIC など）
//   - GEOB: 説明文・MIME・サイズ・先頭バイト。Serato 形式（Markers2 / Markers_ / BeatGrid / Autotags / Analysis）は解読
//     説明文が Serato 以外の GEOB（MIK の "CuePoints" など）は、base64 → JSON を試す
//   - ID3v1 / APEv2 の有無
//   - 最初の MPEG フレーム: Xing/Info・LAME タグ、エンコーダー遅延とパディング、LAME タグ CRC の正否
//     （DJ ソフト間で 26ms ずれる問題の分類の目安。後述の pestrela の分類）
//
// Serato 形式の解読は、Holzhaus/serato-tags と triseratops のリバースエンジニアリング資料にもとづく（非公式）。

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

// ---------- 小道具 ----------
const hex = (u8, max = 48) =>
  Array.from(u8.subarray(0, max), b => b.toString(16).padStart(2, '0')).join(' ') + (u8.length > max ? ' …' : '');
const be32 = (u8, o) => ((u8[o] << 24) >>> 0) + (u8[o + 1] << 16) + (u8[o + 2] << 8) + u8[o + 3];
const be16 = (u8, o) => (u8[o] << 8) | u8[o + 1];
const syncsafe = (u8, o) => (u8[o] << 21) | (u8[o + 1] << 14) | (u8[o + 2] << 7) | u8[o + 3];
const ascii = u8 => String.fromCharCode(...u8);
const rgb = (r, g, b) => '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
const msFmt = ms => {
  const s = ms / 1000, m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(3).padStart(6, '0')}`;
};

function removeUnsync(u8) {
  const out = [];
  for (let i = 0; i < u8.length; i++) {
    out.push(u8[i]);
    if (u8[i] === 0xff && u8[i + 1] === 0x00) i++;
  }
  return Uint8Array.from(out);
}

// ID3 テキストエンコーディング: 0=Latin-1, 1=UTF-16(BOM), 2=UTF-16BE, 3=UTF-8
function decodeText(enc, u8) {
  if (enc === 0) return new TextDecoder('latin1').decode(u8);
  if (enc === 3) return new TextDecoder('utf-8').decode(u8);
  if (enc === 2) return new TextDecoder('utf-16be').decode(u8);
  if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8.subarray(2));
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8.subarray(2));
  return new TextDecoder('utf-16le').decode(u8);
}
// 終端（NUL）までを読む。戻り値 [文字列, 次の位置]
function readTerm(enc, u8, pos) {
  const wide = enc === 1 || enc === 2;
  let end = pos;
  if (wide) {
    while (end + 1 < u8.length && !(u8[end] === 0 && u8[end + 1] === 0)) end += 2;
    return [decodeText(enc, u8.subarray(pos, end)), Math.min(end + 2, u8.length)];
  }
  while (end < u8.length && u8[end] !== 0) end++;
  return [decodeText(enc, u8.subarray(pos, end)), Math.min(end + 1, u8.length)];
}
const stripNul = s => s.replace(/\0+$/, '');
const splitNul = s => s.split('\0').filter((x, i, a) => !(x === '' && i === a.length - 1));

// ---------- ID3v2 ----------
function parseID3v2(buf, start = 0) {
  if (ascii(buf.subarray(start, start + 3)) !== 'ID3') return null;
  const major = buf[start + 3], rev = buf[start + 4], flags = buf[start + 5];
  const size = syncsafe(buf, start + 6);
  const hasFooter = major === 4 && (flags & 0x10);
  let body = buf.subarray(start + 10, start + 10 + size);
  const tagUnsync = !!(flags & 0x80);
  if (tagUnsync && major < 4) body = removeUnsync(body);
  let pos = 0;
  if (flags & 0x40) { // 拡張ヘッダー
    const extSize = major === 4 ? syncsafe(body, 0) : be32(body, 0) + 4;
    pos = extSize;
  }
  const idLen = major === 2 ? 3 : 4, hdrLen = major === 2 ? 6 : 10;
  const frames = [];
  while (pos + hdrLen <= body.length) {
    const id = ascii(body.subarray(pos, pos + idLen));
    if (!/^[A-Z0-9]+$/.test(id)) break; // パディング
    let fsize, fflags = 0;
    if (major === 2) fsize = (body[pos + 3] << 16) | (body[pos + 4] << 8) | body[pos + 5];
    else if (major === 4) fsize = syncsafe(body, pos + 4);
    else fsize = be32(body, pos + 4);
    if (major >= 3) fflags = be16(body, pos + 8);
    let data = body.subarray(pos + hdrLen, pos + hdrLen + fsize);
    const notes = [];
    if (major === 4) {
      if (fflags & 0x0001) { data = data.subarray(4); notes.push('data-length-indicator'); }
      if ((fflags & 0x0002) || tagUnsync) { data = removeUnsync(data); notes.push('unsynchronised'); }
      if (fflags & 0x0008) notes.push('COMPRESSED(未対応)');
      if (fflags & 0x0004) notes.push('ENCRYPTED(未対応)');
    } else if (major === 3) {
      if (fflags & 0x0080) notes.push('COMPRESSED(未対応)');
      if (fflags & 0x0040) notes.push('ENCRYPTED(未対応)');
    }
    frames.push({ id, size: fsize, flags: fflags, notes, ...decodeFrame(id, data) });
    pos += hdrLen + fsize;
  }
  return { version: `2.${major}.${rev}`, flags, size, totalLength: 10 + size + (hasFooter ? 10 : 0), frames };
}

function decodeFrame(id, d) {
  try {
    if (id === 'TXXX' || id === 'TXX') {
      const enc = d[0];
      const [desc, p] = readTerm(enc, d, 1);
      return { description: desc, value: splitNul(decodeText(enc, d.subarray(p))) };
    }
    if (id === 'COMM' || id === 'COM' || id === 'USLT') {
      const enc = d[0], lang = ascii(d.subarray(1, 4));
      const [desc, p] = readTerm(enc, d, 4);
      return { lang, description: desc, value: stripNul(decodeText(enc, d.subarray(p))) };
    }
    if (id[0] === 'T') return { value: splitNul(decodeText(d[0], d.subarray(1))) };
    if (id === 'WXXX') {
      const [desc, p] = readTerm(d[0], d, 1);
      return { description: desc, value: stripNul(decodeText(0, d.subarray(p))) };
    }
    if (id[0] === 'W') return { value: stripNul(decodeText(0, d)) };
    if (id === 'GEOB' || id === 'GEO') {
      const enc = d[0];
      const [mime, p1] = readTerm(0, d, 1);
      const [filename, p2] = readTerm(enc, d, p1);
      const [description, p3] = readTerm(enc, d, p2);
      const data = d.subarray(p3);
      return { mime, filename, description, dataLength: data.length, head: hex(data), data, decoded: decodeGEOB(description, data) };
    }
    if (id === 'PRIV') {
      const [owner, p] = readTerm(0, d, 0);
      return { owner, dataLength: d.length - p, head: hex(d.subarray(p), 32) };
    }
    if (id === 'APIC') {
      const enc = d[0];
      const [mime, p1] = readTerm(0, d, 1);
      const picType = d[p1];
      const [desc, p2] = readTerm(enc, d, p1 + 1);
      return { mime, pictureType: picType, description: desc, dataLength: d.length - p2 };
    }
    return { dataLength: d.length, head: hex(d) };
  } catch (e) {
    return { error: String(e), dataLength: d.length, head: hex(d) };
  }
}

// ---------- GEOB の中身 ----------
function decodeGEOB(desc, data) {
  try {
    switch (desc) {
      case 'Serato Markers2': return parseSeratoMarkers2(data);
      case 'Serato Markers_': return parseSeratoMarkers_(data);
      case 'Serato BeatGrid': return parseSeratoBeatGrid(data);
      case 'Serato Autotags': return parseSeratoAutotags(data);
      case 'Serato Analysis': return { version: Array.from(data).join('.') };
      case 'Serato Overview': return { note: '波形の概要（未解読のまま）', length: data.length };
      default: return tryGenericDecode(data);
    }
  } catch (e) {
    return { error: String(e) };
  }
}

// 中身がテキスト / base64 / JSON かを試す（MIK 独自の GEOB を想定）
function tryGenericDecode(data) {
  const out = {};
  const txt = new TextDecoder('utf-8', { fatal: false }).decode(data).replace(/\0+$/, '');
  const printable = /^[\x09\x0a\x0d\x20-\x7e]*$/.test(txt);
  if (printable) out.text = txt.length > 2000 ? txt.slice(0, 2000) + ' …' : txt;
  const tryJSON = s => { try { return JSON.parse(s); } catch { return undefined; } };
  const j = printable ? tryJSON(txt) : undefined;
  if (j !== undefined) out.json = j;
  const b64 = txt.replace(/[\s\0]/g, '');
  if (printable && b64.length >= 8 && /^[A-Za-z0-9+/=]+$/.test(b64)) {
    const raw = Buffer.from(b64, 'base64');
    const s = raw.toString('utf-8');
    const j2 = tryJSON(s.replace(/\0+$/, ''));
    if (j2 !== undefined) out.base64json = j2;
    else out.base64decodedHead = hex(raw, 64);
  }
  return Object.keys(out).length ? out : undefined;
}

// Serato Markers2: 0x01 0x01 + base64 テキスト（72文字ごとに改行、末尾 NUL 埋め）
//   デコード後: 0x01 0x01 + [型名\0][長さ u32BE][本体] の繰り返し、最後に 0x00
//   CUE:  00 | index u8 | position u32BE (ms) | 00 | R G B | 00 00 | 名前 UTF-8 \0
//   COLOR: 00 | R G B （トラックの色）
//   LOOP: 00 | index | start u32BE ms | end u32BE ms | ff ff ff ff | 00 | R G B | 00 | locked u8 | 名前 \0
//   BPMLOCK: u8
function parseSeratoMarkers2(data) {
  let p = 0;
  const version = [data[0], data[1]];
  if (data[0] === 0x01 && data[1] === 0x01) p = 2;
  let text = ascii(data.subarray(p)).replace(/[\0\n\r]/g, '');
  // Serato はパディング '=' を省き、まれに長さが 4n+1 になる（最後の1文字は捨てる）
  if (text.length % 4 === 1) text = text.slice(0, -1);
  const dec = new Uint8Array(Buffer.from(text, 'base64'));
  const out = { envelopeVersion: version, decodedLength: dec.length, entries: [] };
  let q = 0;
  if (dec[0] === 0x01 && dec[1] === 0x01) q = 2;
  while (q < dec.length) {
    let e = q;
    while (e < dec.length && dec[e] !== 0) e++;
    const type = ascii(dec.subarray(q, e));
    if (!type) break; // 終端
    const len = be32(dec, e + 1);
    const b = dec.subarray(e + 5, e + 5 + len);
    q = e + 5 + len;
    const entry = { type, length: len };
    if (type === 'CUE') {
      entry.index = b[1];
      entry.positionMs = be32(b, 2);
      entry.time = msFmt(entry.positionMs);
      entry.color = rgb(b[7], b[8], b[9]);
      entry.name = new TextDecoder().decode(b.subarray(12)).replace(/\0.*$/s, '');
    } else if (type === 'COLOR') {
      entry.color = rgb(b[1], b[2], b[3]);
    } else if (type === 'LOOP') {
      entry.index = b[1];
      entry.startMs = be32(b, 2);
      entry.endMs = be32(b, 6);
      entry.color = rgb(b[15], b[16], b[17]);
      entry.locked = !!b[19];
      entry.name = new TextDecoder().decode(b.subarray(20)).replace(/\0.*$/s, '');
    } else if (type === 'BPMLOCK') {
      entry.locked = !!b[0];
    } else {
      entry.head = hex(b, 32);
    }
    out.entries.push(entry);
  }
  return out;
}

// serato32: 4バイトの各下位7ビットをつないだ値（色・位置に使う）
const serato32 = (u8, o) => ((u8[o] & 0x7f) << 21) | ((u8[o + 1] & 0x7f) << 14) | ((u8[o + 2] & 0x7f) << 7) | (u8[o + 3] & 0x7f);

// Serato Markers_（ID3 版、古い形式）: 02 05 | 件数 u32BE | 22バイト×件数 | トラック色 serato32
//   各項目: startSet u8 (0x00=あり,0x7f=なし) | start serato32 | endSet u8 | end serato32 | 6バイト | color serato32 | type u8 (1=cue,3=loop) | locked u8
function parseSeratoMarkers_(data) {
  const out = { version: [data[0], data[1]], entries: [] };
  const n = be32(data, 2);
  out.count = n;
  let p = 6;
  for (let i = 0; i < n && p + 22 <= data.length; i++, p += 22) {
    const startSet = data[p] === 0x00, endSet = data[p + 5] === 0x00;
    const type = data[p + 20];
    if (!startSet) continue; // 空きスロット
    const c = serato32(data, p + 16);
    out.entries.push({
      slot: i, kind: i < 5 ? 'cue' : 'loop', type,
      startMs: startSet ? serato32(data, p + 1) : null,
      endMs: endSet ? serato32(data, p + 6) : null,
      time: startSet ? msFmt(serato32(data, p + 1)) : null,
      color: rgb((c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff),
      locked: !!data[p + 21],
    });
  }
  if (p + 4 <= data.length) {
    const c = serato32(data, p);
    out.trackColor = rgb((c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff);
  }
  return out;
}

// Serato BeatGrid: 01 00 | マーカー数 u32BE | 非終端マーカー(位置 f32BE 秒, 次までの拍数 u32BE)… | 終端マーカー(位置 f32BE 秒, BPM f32BE) | 1バイト
function parseSeratoBeatGrid(data) {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const n = dv.getUint32(2);
  const markers = [];
  let p = 6;
  for (let i = 0; i < n; i++, p += 8) {
    const pos = dv.getFloat32(p);
    if (i < n - 1) markers.push({ positionSec: +pos.toFixed(6), beatsTillNext: dv.getUint32(p + 4) });
    else markers.push({ positionSec: +pos.toFixed(6), bpm: +dv.getFloat32(p + 4).toFixed(4), terminal: true });
  }
  const res = { version: [data[0], data[1]], markerCount: n, markers };
  if (n === 1) {
    const m = markers[0];
    res.gridNote = `一定テンポ: 1拍目候補 = ${m.positionSec}s, 1拍 = ${(60 / m.bpm).toFixed(6)}s`;
  }
  return res;
}

// Serato Autotags: 01 01 | "BPM"\0 | "autogain"\0 | "gainDb"\0
function parseSeratoAutotags(data) {
  const parts = ascii(data.subarray(2)).split('\0').filter(Boolean);
  return { version: [data[0], data[1]], bpm: parts[0], autoGain: parts[1], gainDb: parts[2] };
}

// ---------- ID3v1 / APE ----------
function parseTail(buf) {
  const out = {};
  if (buf.length >= 128 && ascii(buf.subarray(buf.length - 128, buf.length - 125)) === 'TAG') {
    const t = buf.subarray(buf.length - 128);
    const s = (a, b) => stripNul(new TextDecoder('latin1').decode(t.subarray(a, b))).trim();
    out.id3v1 = { title: s(3, 33), artist: s(33, 63), album: s(63, 93), year: s(93, 97), comment: s(97, 127), genre: t[127] };
  }
  const apeEnd = out.id3v1 ? buf.length - 128 : buf.length;
  if (apeEnd >= 32 && ascii(buf.subarray(apeEnd - 32, apeEnd - 24)) === 'APETAGEX') out.ape = 'APEv2 タグあり（中身は未解読）';
  return out;
}

// ---------- MPEG 最初のフレームと Xing/Info/LAME ----------
const BR = { // [version][layer3] kbps
  1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

function crc16Lame(u8) { // CRC-16/ARC（多項式 0x8005 反転 = 0xA001、初期値 0）
  let crc = 0;
  for (const b of u8) {
    crc ^= b;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  return crc & 0xffff;
}

function parseFirstFrame(buf, start) {
  let p = start;
  // 先頭の NUL などを飛ばしてフレーム同期を探す（最大 64KB）
  const limit = Math.min(buf.length - 4, start + 65536);
  for (; p < limit; p++) {
    if (buf[p] === 0xff && (buf[p + 1] & 0xe0) === 0xe0) {
      const verBits = (buf[p + 1] >> 3) & 3, layer = (buf[p + 1] >> 1) & 3;
      const brIdx = buf[p + 2] >> 4, srIdx = (buf[p + 2] >> 2) & 3;
      if (verBits !== 1 && layer === 1 && brIdx !== 0 && brIdx !== 15 && srIdx !== 3) break;
    }
  }
  if (p >= limit) return { error: 'MPEG フレーム同期が見つからない' };
  const verBits = (buf[p + 1] >> 3) & 3; // 3=MPEG1, 2=MPEG2, 0=MPEG2.5
  const mpeg1 = verBits === 3;
  const brIdx = buf[p + 2] >> 4, srIdx = (buf[p + 2] >> 2) & 3, pad = (buf[p + 2] >> 1) & 1;
  const chMode = buf[p + 3] >> 6;
  const sampleRate = SR[verBits][srIdx];
  const bitrate = BR[mpeg1 ? 1 : 2][brIdx];
  const samplesPerFrame = mpeg1 ? 1152 : 576;
  const frameLen = Math.floor((mpeg1 ? 144 : 72) * bitrate * 1000 / sampleRate) + pad;
  const side = mpeg1 ? (chMode === 3 ? 17 : 32) : (chMode === 3 ? 9 : 17);
  const res = {
    audioStartOffset: p, gapBeforeFrame: p - start, mpeg: mpeg1 ? '1' : verBits === 2 ? '2' : '2.5',
    sampleRate, bitrateKbps: bitrate, channelMode: ['stereo', 'joint', 'dual', 'mono'][chMode],
    frameLength: frameLen, frameDurationMs: +(samplesPerFrame / sampleRate * 1000).toFixed(3),
  };
  const x = p + 4 + side;
  const tagId = ascii(buf.subarray(x, x + 4));
  if (tagId === 'Xing' || tagId === 'Info') {
    const flags = be32(buf, x + 4);
    let q = x + 8;
    const xi = { id: tagId };
    if (flags & 1) { xi.frames = be32(buf, q); q += 4; }
    if (flags & 2) { xi.bytes = be32(buf, q); q += 4; }
    if (flags & 4) q += 100;
    if (flags & 8) { xi.quality = be32(buf, q); q += 4; }
    const enc = ascii(buf.subarray(q, q + 9));
    xi.encoderString = enc.replace(/[^\x20-\x7e]/g, '.');
    // LAME タグ（ffmpeg が書く Lavc/Lavf も同じ並び）
    if (/^(LAME|L3\.9|Lavc|Lavf|GOGO)/.test(enc)) {
      const delayPad = (buf[q + 21] << 16) | (buf[q + 22] << 8) | buf[q + 23];
      xi.encoderDelaySamples = delayPad >> 12;
      xi.paddingSamples = delayPad & 0xfff;
      xi.musicLength = be32(buf, q + 28);
      const crcStored = be16(buf, q + 34);
      const crcCalc = crc16Lame(buf.subarray(p, q + 34));
      xi.lameTagCrc = { stored: crcStored, calculated: crcCalc, valid: crcStored === crcCalc };
      xi.isLameEncoder = /^(LAME|L3\.9|GOGO)/.test(enc);
    }
    res.xing = xi;
    if (xi.frames) {
      const totalSamples = xi.frames * samplesPerFrame;
      res.durationSecRaw = +(totalSamples / sampleRate).toFixed(4);
      if (xi.encoderDelaySamples != null) {
        // ギャップレス対応デコーダーが捨てる量: エンコーダー遅延 + デコーダー遅延 529
        const trimStart = xi.encoderDelaySamples + 529;
        res.gapless = {
          trimStartSamples: trimStart,
          trimStartMs: +(trimStart / sampleRate * 1000).toFixed(3),
          durationSecGapless: +((totalSamples - trimStart - xi.paddingSamples + 529) / sampleRate).toFixed(4),
        };
      }
    }
  } else if (ascii(buf.subarray(p + 36, p + 40)) === 'VBRI') {
    res.vbri = 'Fraunhofer VBRI ヘッダーあり';
  }
  // pestrela（dj-data-converter #3）の 26ms 分類。Traktor→rekordbox の変換で観測されたもの
  let cls;
  if (!res.xing) cls = { case: 'A', note: 'Xing/Info なし → 補正 0ms' };
  else if (!res.xing.isLameEncoder) cls = { case: 'B', note: 'Xing/Info はあるが LAME タグなし（Lavc 等）→ 26ms ずれ得る' };
  else if (!res.xing.lameTagCrc?.valid) cls = { case: 'C', note: 'LAME タグの CRC 不正 → 26ms ずれ得る' };
  else cls = { case: 'D', note: 'LAME タグの CRC 正常 → 補正 0ms' };
  res.shiftClass26ms = cls;
  return res;
}

// ---------- 要約（dj-anatomy が使いたい値） ----------
function summarize(id3) {
  if (!id3) return {};
  const get = id => id3.frames.filter(f => f.id === id);
  const s = {};
  const t = id => get(id)[0]?.value?.join(' / ');
  s.title = t('TIT2'); s.artist = t('TPE1');
  s.TBPM = t('TBPM'); s.TKEY = t('TKEY'); s.TIT1_grouping = t('TIT1'); s.TPUB_label = t('TPUB');
  s.COMM = get('COMM').map(f => `[${f.lang}|${f.description}] ${f.value}`);
  s.TXXX = Object.fromEntries(get('TXXX').map(f => [f.description, f.value.join(' / ')]));
  const energyHits = [];
  for (const f of id3.frames) {
    const v = [f.value].flat().join(' ');
    if (/energy/i.test(f.description || '') || /energy\s*\d+/i.test(v)) energyHits.push(`${f.id}${f.description ? ':' + f.description : ''} = ${v}`);
  }
  s.energyCandidates = energyHits;
  s.geob = get('GEOB').map(f => f.description);
  return s;
}

// ---------- 表示 ----------
function show(file, r) {
  const L = console.log;
  L(`\n==================== ${file}`);
  L(`ファイルサイズ: ${r.fileSize} bytes`);
  if (!r.id3v2) L('ID3v2: なし');
  else {
    L(`ID3v2: v${r.id3v2.version}  タグ長 ${r.id3v2.totalLength} bytes  フレーム数 ${r.id3v2.frames.length}`);
    L('\n--- 要約');
    for (const [k, v] of Object.entries(r.summary)) L(`  ${k}: ${typeof v === 'string' || v === undefined ? v : JSON.stringify(v)}`);
    L('\n--- 全フレーム');
    for (const f of r.id3v2.frames) {
      const n = f.notes.length ? ` (${f.notes.join(',')})` : '';
      if (f.id === 'GEOB') {
        L(`  GEOB "${f.description}" mime=${f.mime} filename="${f.filename}" ${f.dataLength} bytes${n}`);
        L(`       先頭: ${f.head}`);
        if (f.decoded) {
          const { entries, markers, ...rest } = f.decoded;
          L(`       解読: ${JSON.stringify(rest)}`);
          for (const e of entries || markers || []) L(`         ${JSON.stringify(e)}`);
        }
      } else if (f.value !== undefined) {
        const d = f.description !== undefined ? `[${f.lang ? f.lang + '|' : ''}${f.description}] ` : '';
        L(`  ${f.id} ${d}${JSON.stringify(f.value)}${n}`);
      } else {
        const rest = Object.entries(f).filter(([k]) => !['id', 'size', 'flags', 'notes'].includes(k)).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(' ');
        L(`  ${f.id} ${rest}${n}`);
      }
    }
  }
  if (r.tail.id3v1) L(`\nID3v1: ${JSON.stringify(r.tail.id3v1)}`);
  if (r.tail.ape) L(`\n${r.tail.ape}`);
  L('\n--- 最初の MPEG フレーム');
  L(indent(JSON.stringify(r.mpeg, null, 2), 2));
}
const indent = (s, n) => s.split('\n').map(l => ' '.repeat(n) + l).join('\n');

// ---------- main ----------
const args = process.argv.slice(2);
const asJSON = args.includes('--json'), saveGeob = args.includes('--save-geob');
const files = args.filter(a => !a.startsWith('--'));
if (!files.length) {
  console.error('usage: node dump-tags.mjs [--json] [--save-geob] file.mp3 ...');
  process.exit(1);
}
const all = [];
for (const file of files) {
  const buf = new Uint8Array(readFileSync(file));
  // ID3v2 が複数並ぶことがあるので続けて読む
  const tags = [];
  let off = 0;
  while (true) {
    const t = parseID3v2(buf, off);
    if (!t) break;
    tags.push(t); off += t.totalLength;
  }
  const id3v2 = tags[0] ? { ...tags[0], frames: tags.flatMap(t => t.frames), extraTags: tags.length - 1 } : null;
  const r = { file, fileSize: buf.length, id3v2, summary: summarize(id3v2), tail: parseTail(buf), mpeg: parseFirstFrame(buf, off) };
  if (saveGeob && id3v2) {
    const dir = file + '.geob';
    mkdirSync(dir, { recursive: true });
    id3v2.frames.filter(f => f.id === 'GEOB').forEach((f, i) =>
      writeFileSync(`${dir}/${i}_${(f.description || 'noname').replace(/[^\w.-]+/g, '_')}.bin`, f.data));
  }
  if (asJSON) all.push(r); else show(file, r);
}
if (asJSON) console.log(JSON.stringify(all, (k, v) => (v instanceof Uint8Array ? undefined : v), 2));
