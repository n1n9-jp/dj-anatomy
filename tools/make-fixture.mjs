#!/usr/bin/env node
// make-fixture.mjs — 試験用の合成曲（FX）を作る。依存ライブラリなし（Node 18+、ffmpeg が必要）。
//
// 使い方:
//   node tools/make-fixture.mjs [出力先ディレクトリ] [--only fx-128,fx-126] [--ffmpeg /usr/local/bin/ffmpeg]
//   出力先の既定は /home/claude/fixtures/（リポジトリの外。生成物はコミットしない）
//   環境変数 FFMPEG でも ffmpeg のパスを指定できる。
//
// 作るもの（詳細は tools/fixtures.md）:
//   fx-128.m4a / fx-126.m4a / fx-8th.m4a / fx-drift.m4a / fx-notag.m4a / fx-128-retag.m4a と、それぞれの *.truth.json
//
// 作り方:
//   1. 拍の位置に「キック（低音の短い減衰音）＋クリック（高音の短い音）」を足した 60秒・44.1kHz・ステレオの PCM を Node で合成する。
//      時刻はサンプルの間にも置ける（連続時間の波形をサンプル点で評価する）ので、truth の時刻と波形の始まりが 0.01ms 以内で一致する。
//   2. ffmpeg で AAC（192kbps）にエンコードする（音が同じ曲は1回だけエンコードして、mdat をそのまま共有する）。
//   3. m4a を自前で組み直す: ftyp → mdat → moov の順にし（MIK が触った実物と同じ）、moov/udta を MIK と同じ構成の ilst に差し替え、
//      ffmpeg が書く編集リスト（edts/elst）は外して先頭の遅延は iTunSMPB に書く（実物は edts を持たない）。stco は mdat の位置に合わせて直す。
//
// MIK と同じ形式（実物 deep.m4a / tokyo.m4a で確認した規則。docs/spikes/tags.md）:
//   - ilst の順: energylevel, iTunSMPB, initialkey（mean=com.apple.iTunes）→ beatgrid, cuepoints, energy, key（mean=com.mixedinkey.mixedinkey）→ ©ART, ©cmt, ©too
//   - 値はすべて UTF-8 文字列（data の型 1）
//   - MIK の4つは「コンパクトな JSON → base64（72文字ごとに \n、最後にも \n）」。ちょうど72文字の倍数のときは末尾が \n\n になる
//   - beatgrid {source,tempo,algorithm:12,beats:[…]}: beats は %.17g 形式（17桁、末尾の0なし）。cuepoints {algorithm:14,cues:[{name,time(ms)}],source}: JSの最短表記
//   - key {algorithm:94,key,source}、energy {algorithm:13,energyLevel,source}
//   - Serato（markers / markersv2）は書かない（アプリは使わない。docs/spikes/tags.md）

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const SR = 44100;
export const DURATION_SEC = 60;
export const TOTAL_SAMPLES = SR * DURATION_SEC; // 2,646,000
export const PRIMING = 1024; // ffmpeg の AAC エンコーダーの先頭遅延（ffmpeg が書く elst の media_time と同じ）

// ---------------------------------------------------------------- 曲の定義
// audio: 音の作り方（同じ audio は同じ mdat になる）
//   bpm … 音のテンポ。firstBeat … 最初の拍の時刻（秒）。lateFromSec/lateMs … その時刻（グリッド上）以降の音を遅らせる
// grid: タグの beatgrid
//   tempo … タグの tempo。per … 音の1拍あたりのグリッドの拍の数（8分なら2）。shiftMs … グリッド全体を音からずらす量
// cues: Cue のグリッド上の拍番号（0始まり）
export function songs() {
  const A128 = { id: 'a128', bpm: 128, firstBeat: 0.25 };
  return {
    'fx-128': {
      desc: '128BPM。拍の一覧は4分。Cue 1 は1拍目',
      audio: A128,
      grid: { tempo: 128, per: 1, shiftMs: 0 },
      cues: [0, 32, 80],
      key: '8A', energy: 6,
    },
    'fx-126': {
      desc: '126BPM。拍の一覧は4分。Cue 1 は1拍目',
      audio: { id: 'a126', bpm: 126, firstBeat: 0.3 },
      grid: { tempo: 126, per: 1, shiftMs: 0 },
      cues: [0, 32, 72],
      key: '9B', energy: 7,
    },
    'fx-8th': {
      desc: '音は100BPM。拍の一覧は200BPM相当（8分）、tempo は100。Cue 1 は偶数番目（0始まりで0。キックは偶数番目）',
      audio: { id: 'a100', bpm: 100, firstBeat: 0.25 },
      grid: { tempo: 100, per: 2, shiftMs: 0 },
      cues: [0, 32, 80], // いずれも偶数番目
      key: '5A', energy: 5,
    },
    'fx-drift': {
      desc: '128BPM の一覧。音は30秒（グリッド上）以降だけ +120ms 遅れる',
      audio: { id: 'a128drift', bpm: 128, firstBeat: 0.25, lateFromSec: 30, lateMs: 120 },
      grid: { tempo: 128, per: 1, shiftMs: 0 },
      cues: [0, 32, 80],
      key: '8A', energy: 6,
    },
    'fx-notag': {
      desc: 'タグなし（MIK のアイテムも iTunSMPB もない。ffmpeg の編集リスト elst は残す）。音は fx-128 と同じ',
      audio: A128,
      grid: null,
      keepElst: true,
    },
    'fx-128-retag': {
      desc: 'fx-128 と音（mdat）が同一で、タグの値だけ違う（グリッドを +6ms、Cue、キー、エネルギー）',
      audio: A128,
      grid: { tempo: 128, per: 1, shiftMs: 6 },
      cues: [0, 40, 96],
      key: '3B', energy: 4,
    },
  };
}

// ---------------------------------------------------------------- 合成
// 連続時間の波形（τ ＝ 拍の始まりからの秒）。τ<0 は 0。
function kickAt(tau) {
  if (tau < 0 || tau > 0.45) return 0;
  const phase = 2 * Math.PI * (45 * tau + 110 * 0.025 * (1 - Math.exp(-tau / 0.025)));
  return 0.9 * Math.exp(-tau / 0.11) * Math.sin(phase) * Math.min(1, tau / 0.001);
}
function clickAt(tau) {
  if (tau < 0 || tau > 0.02) return 0;
  return 0.7 * Math.exp(-tau / 0.0025) * Math.sin(2 * Math.PI * 4200 * tau) * Math.min(1, tau / 0.0002);
}

/** 拍の位置（グリッド上の時刻の並び）を作る: first + k*60/bpm、終わりの余白を残して */
function quarterTimes(bpm, first) {
  const out = [];
  const step = 60 / bpm;
  for (let k = 0; first + k * step <= DURATION_SEC - 0.5; k++) out.push(first + k * step);
  return out;
}

/** 音の定義から、truth（クリックの立ち上がりの時刻）と PCM を作る */
export function synth(audio) {
  const step = 60 / audio.bpm;
  const quarters = quarterTimes(audio.bpm, audio.firstBeat); // 4分の位置（グリッド上の時刻）
  const onsets = quarters.map((t, k) => {
    const late = audio.lateMs && t >= audio.lateFromSec ? audio.lateMs / 1000 : 0;
    return { t: t + late, gridT: t, quarterIndex: k, barHead: k % 4 === 0 };
  });
  const pcm = new Float32Array(TOTAL_SAMPLES * 2);
  let peak = 0;
  for (const o of onsets) {
    const g = o.barHead ? 0.65 : 0.5; // 小節の頭は少し大きく（+2.3dB）
    const n0 = Math.ceil(o.t * SR);
    for (let n = n0; n < TOTAL_SAMPLES; n++) {
      const tau = n / SR - o.t;
      if (tau > 0.45) break;
      const v = g * (kickAt(tau) + clickAt(tau));
      pcm[2 * n] += v;
      pcm[2 * n + 1] += v;
    }
  }
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  if (peak > 0.98) throw new Error(`ピークが大きすぎる: ${peak}`);
  return { pcm, onsets, step, peak };
}

// ---------------------------------------------------------------- ffmpeg
export function encode(ffmpeg, pcm, tmpFile) {
  const r = spawnSync(ffmpeg, [
    '-v', 'error', '-y',
    '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', 'pipe:0',
    '-c:a', 'aac', '-b:a', '192k',
    tmpFile,
  ], { input: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength), maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('ffmpeg が失敗: ' + (r.stderr?.toString() ?? r.error));
  return fs.readFileSync(tmpFile);
}

// ---------------------------------------------------------------- MP4 の組み直し
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const box = (type, ...payload) => {
  const body = Buffer.concat(payload);
  return Buffer.concat([u32(8 + body.length), Buffer.from(type, 'latin1'), body]);
};
function readBoxes(buf, start = 0, end = buf.length) {
  const out = [];
  for (let p = start; p + 8 <= end;) {
    let size = buf.readUInt32BE(p);
    const type = buf.toString('latin1', p + 4, p + 8);
    if (size === 1 || size === 0) throw new Error(`64ビット／末尾までのボックスは未対応: ${type}`);
    out.push({ type, start: p, end: p + size, body: p + 8 });
    p += size;
  }
  return out;
}
const CONTAINERS = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

/** コンテナを再帰的に組み直す。edts は（dropElst なら）外す。udta は外す。stco は delta を足す */
function rebuildBox(buf, b, { dropElst, delta, norm }) {
  if (b.type === 'udta') return null;
  if (b.type === 'edts' && dropElst) return null;
  if (b.type === 'stco') {
    const n = buf.readUInt32BE(b.body + 4);
    const body = Buffer.from(buf.subarray(b.body, b.end));
    for (let i = 0; i < n; i++) body.writeUInt32BE(body.readUInt32BE(8 + 4 * i) + delta, 8 + 4 * i);
    return box('stco', body);
  }
  if (b.type === 'co64') throw new Error('co64 は未対応');
  if (norm) {
    // 実物（deep.m4a など）は stts が「全フレーム × 1024」で、mdhd/tkhd/mvhd の長さもそれに合う。ffmpeg は最後のフレームだけ短く書くので揃える
    const body = Buffer.from(buf.subarray(b.body, b.end));
    if (b.type === 'stts') return box('stts', u32(0), u32(1), u32(norm.frames), u32(1024));
    if (b.type === 'mdhd') { body.writeUInt32BE(norm.frames * 1024, 16); return box('mdhd', body); }
    if (b.type === 'tkhd') { body.writeUInt32BE(norm.ms, 20); return box('tkhd', body); }
    if (b.type === 'mvhd') { body.writeUInt32BE(norm.ms, 16); return box('mvhd', body); }
  }
  if (CONTAINERS.has(b.type)) {
    const kids = readBoxes(buf, b.body, b.end).map(k => rebuildBox(buf, k, { dropElst, delta, norm })).filter(Boolean);
    return box(b.type, ...kids);
  }
  return Buffer.from(buf.subarray(b.start, b.end));
}

/** ffmpeg の出力を解析: mdat、moov、ffmpeg が書いた ©too、フレーム数（stts） */
export function parseFfmpegOutput(buf) {
  const top = readBoxes(buf);
  const ftyp = top.find(b => b.type === 'ftyp'), mdat = top.find(b => b.type === 'mdat'), moov = top.find(b => b.type === 'moov');
  if (!ftyp || !mdat || !moov) throw new Error('ftyp/mdat/moov が見つからない');
  // stts の合計（= 先頭遅延 + 元のサンプル数 + 末尾パディング）
  let stts = null, too = 'Lavf';
  const walk = (s, e) => {
    for (const b of readBoxes(buf, s, e)) {
      if (b.type === 'stts') stts = b;
      else if (b.type === 'ilst') {
        for (const it of readBoxes(buf, b.body, b.end)) if (it.type === '\u00a9too') too = buf.toString('utf8', it.body + 8 + 8, it.end);
      } else if (b.type === 'meta') walk(b.body + 4, b.end);
      else if (CONTAINERS.has(b.type) || b.type === 'udta') walk(b.body, b.end);
    }
  };
  walk(moov.body, moov.end);
  const n = buf.readUInt32BE(stts.body + 4);
  let frames = 0;
  for (let i = 0; i < n; i++) frames += buf.readUInt32BE(stts.body + 8 + 8 * i);
  return { buf, ftyp, mdat, moov, too, frames };
}

// ---------------------------------------------------------------- タグ（ilst）
// MIK の base64: 72文字ごとに改行、最後にも改行（ちょうど72の倍数なら末尾が \n\n になる）
const mikB64 = json => Buffer.from(json, 'utf8').toString('base64').replace(/(.{72})/g, '$1\n') + '\n';
// %.17g（17桁、末尾の0を落とす）
function g17(x) {
  let s = x.toPrecision(17);
  if (s.includes('e')) return s;
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
}
const strItem = (atom, text) => box(atom, box('data', u32(1), u32(0), Buffer.from(text, 'utf8')));
const freeItem = (mean, name, text) => box('----',
  box('mean', u32(0), Buffer.from(mean, 'utf8')),
  box('name', u32(0), Buffer.from(name, 'utf8')),
  box('data', u32(1), u32(0), Buffer.from(text, 'utf8')));

/** MIK と同じ構成のタグを作る。戻り値: { ilst, tags }（tags は truth.json に書く） */
export function buildTags(def, beatTimes, smpb, too) {
  const g = def.grid;
  const beatsJson = `{"source":"mixedinkey","tempo":${g.tempo},"algorithm":12,"beats":[${beatTimes.map(g17).join(',')}]}`;
  const cues = def.cues.map((bi, i) => ({ name: `Cue ${i + 1}`, beatIndex: bi, timeMs: beatTimes[bi] * 1000 }));
  const cuesJson = `{"algorithm":14,"cues":[${cues.map(c => `{"name":"${c.name}","time":${c.timeMs}}`).join(',')}],"source":"mixedinkey"}`;
  const keyJson = `{"algorithm":94,"key":"${def.key}","source":"mixedinkey"}`;
  const energyJson = `{"algorithm":13,"energyLevel":${def.energy},"source":"mixedinkey"}`;
  const hex = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
  const smpbText = ` 00000000 ${hex(smpb.priming, 8)} ${hex(smpb.padding, 8)} ${hex(smpb.originalSamples, 16)}` + ' 00000000'.repeat(8);
  const MIK = 'com.mixedinkey.mixedinkey', APPLE = 'com.apple.iTunes';
  const ilst = box('ilst',
    freeItem(APPLE, 'energylevel', String(def.energy)),
    freeItem(APPLE, 'iTunSMPB', smpbText),
    freeItem(APPLE, 'initialkey', def.key),
    freeItem(MIK, 'beatgrid', mikB64(beatsJson)),
    freeItem(MIK, 'cuepoints', mikB64(cuesJson)),
    freeItem(MIK, 'energy', mikB64(energyJson)),
    freeItem(MIK, 'key', mikB64(keyJson)),
    strItem('\u00a9ART', 'dj-anatomy fixture'),
    strItem('\u00a9cmt', `${def.key} - Energy ${def.energy}`),
    strItem('\u00a9too', too));
  return {
    ilst,
    tags: {
      beatgrid: { tempo: g.tempo, beats: beatTimes },
      cuepoints: cues,
      key: def.key, energyLevel: def.energy,
      iTunSMPB: smpb,
    },
  };
}

const MDIR_HDLR = () => box('hdlr', u32(0), u32(0), Buffer.from('mdir', 'latin1'), Buffer.from('appl', 'latin1'), Buffer.alloc(8), Buffer.from([0]));

/** ffmpeg の出力 → ftyp, mdat, moov(udta 差し替え) の順に組み直した m4a */
export function assemble(parsed, { dropElst, ilst, too }) {
  const { buf, ftyp, mdat, moov } = parsed;
  const ftypBytes = Buffer.from(buf.subarray(ftyp.start, ftyp.end));
  const mdatBytes = Buffer.from(buf.subarray(mdat.start, mdat.end));
  const newMdatStart = ftypBytes.length;
  const delta = newMdatStart - mdat.start;
  const frames = parsed.frames;
  const norm = dropElst ? { frames, ms: Math.round((frames * 1024 / SR) * 1000) } : null;
  const kids = readBoxes(buf, moov.body, moov.end).map(k => rebuildBox(buf, k, { dropElst, delta, norm })).filter(Boolean);
  const udta = box('udta', box('meta', u32(0), MDIR_HDLR(), ilst ?? box('ilst', strItem('\u00a9too', too))));
  const moovBytes = box('moov', ...kids, udta);
  return { file: Buffer.concat([ftypBytes, mdatBytes, moovBytes]), mdatBytes };
}

// ---------------------------------------------------------------- 本体
export function makeFixtures({ outDir, ffmpeg, only }) {
  fs.mkdirSync(outDir, { recursive: true });
  const defs = songs();
  const names = Object.keys(defs).filter(n => !only || only.includes(n));
  const tmp = fs.mkdtempSync(path.join(outDir, '.tmp-'));
  const audioCache = new Map(); // audio.id → { parsed, onsets, peak }
  const results = [];
  try {
    for (const name of names) {
      const def = defs[name];
      const a = def.audio;
      if (!audioCache.has(a.id)) {
        const { pcm, onsets, peak } = synth(a);
        const parsed = parseFfmpegOutput(encode(ffmpeg, pcm, path.join(tmp, `${a.id}.m4a`)));
        audioCache.set(a.id, { parsed, onsets, peak });
      }
      const { parsed, onsets, peak } = audioCache.get(a.id);
      const frames = parsed.frames; // AAC のフレーム数。デコード後の全サンプル数 = frames × 1024
      const smpb = { priming: PRIMING, padding: frames * 1024 - PRIMING - TOTAL_SAMPLES, originalSamples: TOTAL_SAMPLES };
      if (smpb.padding < 0) throw new Error('padding が負');

      // グリッドの拍（beatgrid の beats）。音の4分の位置 + shiftMs を、1拍あたり per 個に刻む。
      let beatTimes = null, tagInfo = null, cuesMeta = null;
      let ilst;
      if (def.grid) {
        const g = def.grid;
        const step = 60 / a.bpm;
        beatTimes = [];
        // 音の拍（遅れなし）から並べる。first + k*step/per
        for (let k = 0; a.firstBeat + (k * step) / g.per <= DURATION_SEC - 0.5; k++) beatTimes.push(a.firstBeat + (k * step) / g.per + g.shiftMs / 1000);
        const built = buildTags(def, beatTimes, smpb, parsed.too);
        ilst = built.ilst;
        tagInfo = built.tags;
        cuesMeta = tagInfo.cuepoints;
      }
      const { file, mdatBytes } = assemble(parsed, { dropElst: !def.keepElst, ilst, too: parsed.too });
      fs.writeFileSync(path.join(outDir, `${name}.m4a`), file);

      // truth: 音のクリックの立ち上がり（デコード後の時刻、秒）と、グリッドの拍との対応
      const per = def.grid?.per ?? 1;
      const shift = (def.grid?.shiftMs ?? 0) / 1000;
      const sound = onsets.map(o => ({
        t: o.t,
        gridIndex: def.grid ? o.quarterIndex * per : null,
        barHead: o.barHead,
        soundMinusGridMs: def.grid ? Math.round((o.t - (o.gridT + shift)) * 1e9) / 1e6 : null, // ms、浮動小数の誤差を丸める
      }));
      const lateMs = a.lateMs ?? 0;
      const segments = [];
      if (def.grid) {
        if (lateMs) {
          segments.push({ fromSec: 0, toSec: a.lateFromSec, soundMinusGridMs: -(def.grid.shiftMs), state: 'ok' });
          segments.push({ fromSec: a.lateFromSec, toSec: DURATION_SEC, soundMinusGridMs: lateMs - def.grid.shiftMs, state: 'off' });
        } else segments.push({ fromSec: 0, toSec: DURATION_SEC, soundMinusGridMs: -def.grid.shiftMs, state: 'ok' });
      }
      const truth = {
        name, description: def.desc,
        file: `${name}.m4a`,
        sampleRate: SR, channels: 2, durationSec: DURATION_SEC, totalSamples: TOTAL_SAMPLES,
        note: 'sound.* は音の中のクリックの立ち上がり（Chrome の decodeAudioData でデコードした後の時刻、秒）。tags.beatgrid.beats は m4a に書いたタグの値。',
        sound: {
          bpm: a.bpm,
          onsetsSec: sound.map(s => s.t),
          onsetGridIndex: sound.map(s => s.gridIndex),
          barHead: sound.map(s => s.barHead),
          soundMinusGridMs: sound.map(s => s.soundMinusGridMs),
          peak,
        },
        driftSegments: segments, // soundMinusGridMs の符号: 音がグリッドより遅いと正。state はアプリが出すべき判定の目安（|差| > 20ms を off とした）
        tags: tagInfo && {
          beatgrid: { tempo: tagInfo.beatgrid.tempo, beats: tagInfo.beatgrid.beats, beatsPerSoundBeat: per },
          cuepoints: cuesMeta.map(c => ({ name: c.name, timeMs: c.timeMs, beatIndex: c.beatIndex })),
          key: tagInfo.key, energyLevel: tagInfo.energyLevel,
          iTunSMPB: tagInfo.iTunSMPB,
        },
        mdatSha256: crypto.createHash('sha256').update(mdatBytes).digest('hex'),
        mdatBytes: mdatBytes.length,
      };
      fs.writeFileSync(path.join(outDir, `${name}.truth.json`), JSON.stringify(truth, null, 1) + '\n');
      results.push({ name, bytes: file.length, mdatSha256: truth.mdatSha256 });
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let outDir = '/home/claude/fixtures', ffmpeg = process.env.FFMPEG ?? '/usr/local/bin/ffmpeg', only = null;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--only') only = args[++i].split(',');
    else if (args[i] === '--ffmpeg') ffmpeg = args[++i];
    else if (args[i].startsWith('-')) { console.error('usage: node tools/make-fixture.mjs [outDir] [--only fx-128,...] [--ffmpeg path]'); process.exit(1); }
    else outDir = args[i];
  }
  for (const r of makeFixtures({ outDir, ffmpeg, only })) console.log(`${r.name}.m4a  ${r.bytes} bytes  mdat sha256 ${r.mdatSha256.slice(0, 16)}…`);
}
