#!/usr/bin/env node
// priming-variants.mjs — 先頭の遅延（priming）の書き方で、Chrome のデコード後の時刻がどう変わるかを実際に測る。
//   同じ音（fx-128 の mdat）に、先頭遅延の情報の書き方だけを変えた4通りの m4a を作り、ヘッドレス Chrome でデコードして
//   「デコード後のサンプル数」と「クリックの立ち上がり − 合成した時刻」を出す。tools/fixtures.md の「beats の補正」の根拠。
// 使い方: node priming-variants.mjs [一時ディレクトリ（既定 /tmp/fx-priming-variants）]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { detectOnsets, stats, fmt, openChrome } from './lib.mjs';
import { synth, songs, encode, parseFfmpegOutput, buildTags, assemble, PRIMING, TOTAL_SAMPLES } from '../make-fixture.mjs';

const tmp = process.argv[2] ?? '/tmp/fx-priming-variants';
const ffmpeg = process.env.FFMPEG ?? '/usr/local/bin/ffmpeg';
fs.mkdirSync(tmp, { recursive: true });
const def = songs()['fx-128'];
const { pcm, onsets } = synth(def.audio);
const parsed = parseFfmpegOutput(encode(ffmpeg, pcm, path.join(tmp, 'base.m4a')));
const smpb = { priming: PRIMING, padding: parsed.frames * 1024 - PRIMING - TOTAL_SAMPLES, originalSamples: TOTAL_SAMPLES };
const step = 60 / def.audio.bpm;
const beats = []; for (let k = 0; def.audio.firstBeat + k * step <= 59.5; k++) beats.push(def.audio.firstBeat + k * step);
const { ilst } = buildTags(def, beats, smpb, parsed.too);

const variants = [
  ['A. elst のみ（ffmpeg が書いたまま。iTunSMPB なし）', { dropElst: false, ilst: undefined }],
  ['B. iTunSMPB のみ（MIK の実物と同じ。elst なし）←この fixtures が使う形', { dropElst: true, ilst }],
  ['C. elst と iTunSMPB の両方', { dropElst: false, ilst }],
  ['D. どちらもなし', { dropElst: true, ilst: undefined }],
];
const files = variants.map(([, o], i) => {
  const f = path.join(tmp, `variant-${'ABCD'[i]}.m4a`);
  fs.writeFileSync(f, assemble(parsed, { ...o, too: parsed.too }).file);
  return f;
});
const expected = onsets.map(o => o.t);
const chrome = await openChrome(files);
try {
  console.log('Chrome:', chrome.version);
  for (let i = 0; i < files.length; i++) {
    const { meta, mono } = await chrome.decode(i);
    const s = stats(detectOnsets(mono, expected).map((t, k) => (t - expected[k]) * 1000));
    console.log(`${variants[i][0]}\n  デコード後 ${meta.length} サンプル（元 ${TOTAL_SAMPLES} との差 ${meta.length - TOTAL_SAMPLES}）  立ち上がり − 合成した時刻: ${fmt(s)}`);
  }
} finally { await chrome.close(); }
