#!/usr/bin/env node
// check.mjs — 合成曲（tools/make-fixture.mjs の出力）の確認。実際に実行して数値を出す。
//
// 使い方:
//   cd tools/fixture-check && npm install
//   node check.mjs [曲のディレクトリ（既定 /home/claude/fixtures）] [--json]
//   環境変数 CHROME_PATH（既定 /usr/bin/google-chrome）、REAL_SONG（既定 /home/claude/songs/deep.m4a。実物との構成比較用。なければ省略）
//
// 確認すること（すべて通れば終了コード 0）:
//   A. dump-tags.mjs が各曲を「実物と同じ構成」で読める（ilst の項目と順、mean、データ型、base64 の書式、JSON のキー順）。書いた値が truth と一致
//   B. ヘッドレス Chrome の decodeAudioData でデコードし、クリックの立ち上がりが truth と ±1ms で一致、かつ m4a に書いた beats（グリッドの拍）と、
//      truth の「音 − グリッド」の差（soundMinusGridMs）が ±1ms で一致
//   C. fx-128 と fx-128-retag と fx-notag の mdat が同一（ハッシュとバイト列）
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { detectOnsets, stats, fmt, openChrome } from './lib.mjs';
import { synth, songs, SR, TOTAL_SAMPLES } from '../make-fixture.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dumpTags = path.join(here, '..', 'dump-tags.mjs');
const args = process.argv.slice(2);
const asJSON = args.includes('--json');
const dir = args.find(a => !a.startsWith('--')) ?? '/home/claude/fixtures';
const realSong = process.env.REAL_SONG ?? '/home/claude/songs/deep.m4a';
const TOL_MS = 1;

const failures = [];
const log = (...a) => { if (!asJSON) console.log(...a); };
const check = (ok, msg) => { if (!ok) { failures.push(msg); log('  ✗ NG:', msg); } return ok; };

// ---------------------------------------------------------------- A. タグ
const dump = file => JSON.parse(execFileSync('node', [dumpTags, '--json', file], { maxBuffer: 1 << 28 }).toString())[0];
const keyOrder = ['energylevel', 'iTunSMPB', 'initialkey', 'beatgrid', 'cuepoints', 'energy', 'key', '©ART', '©cmt', '©too'];
const shortKey = i => (i.atom === '----' ? i.name : i.atom);

function mikFormatOK(value) {
  // 72文字ごとに \n、最後も \n（ちょうど72の倍数なら末尾 \n\n）
  const raw = Buffer.from(value.replace(/\s/g, ''), 'base64');
  return Buffer.from(raw).toString('base64').replace(/(.{72})/g, '$1\n') + '\n' === value;
}
const jsonKeys = value => Object.keys(JSON.parse(Buffer.from(value.replace(/\s/g, ''), 'base64').toString()));

function checkTags(name, file, truth, real) {
  const d = dump(file);
  const ilst = d.mp4.ilst;
  const names = ilst.map(shortKey);
  const out = { items: names };
  if (!truth.tags) {
    check(!ilst.some(i => /mixedinkey|iTunSMPB/.test(i.key)), `${name}: タグなしのはずが MIK/iTunSMPB がある`);
    out.noTag = true;
    out.editList = d.mp4.editList;
    log(`  タグ: なし（ilst = ${names.join(', ')}）。編集リスト elst: ${JSON.stringify(d.mp4.editList)}`);
    return out;
  }
  check(JSON.stringify(names) === JSON.stringify(keyOrder), `${name}: ilst の項目と順が想定と違う: ${names}`);
  if (real) {
    const realNames = real.mp4.ilst.map(shortKey).filter(n => keyOrder.includes(n));
    check(JSON.stringify(realNames) === JSON.stringify(keyOrder), `実物の項目の順（Serato を除く）が想定と違う: ${realNames}`);
    out.sameItemsAsReal = JSON.stringify(realNames) === JSON.stringify(names);
    for (const it of ilst) {
      const r = real.mp4.ilst.find(x => shortKey(x) === shortKey(it));
      if (!r) continue;
      check(r.mean === it.mean, `${name}: ${shortKey(it)} の mean が実物と違う（${it.mean} / ${r.mean}）`);
      check(r.dataType === it.dataType, `${name}: ${shortKey(it)} のデータ型が実物と違う`);
      if (['beatgrid', 'cuepoints', 'energy', 'key'].includes(it.name)) {
        check(JSON.stringify(jsonKeys(r.value)) === JSON.stringify(jsonKeys(it.value)), `${name}: ${it.name} の JSON のキー順が実物と違う: ${jsonKeys(it.value)} / ${jsonKeys(r.value)}`);
      }
      if (it.name === 'iTunSMPB') check(r.value.length === it.value.length && r.value.startsWith(' 00000000 '), `${name}: iTunSMPB の書式が実物と違う`);
    }
  }
  for (const n of ['beatgrid', 'cuepoints', 'energy', 'key']) {
    const it = ilst.find(i => i.name === n);
    check(mikFormatOK(it.value), `${name}: ${n} の base64 の改行が MIK の書式（72文字＋\\n、末尾\\n）と違う`);
  }
  const get = n => JSON.parse(Buffer.from(ilst.find(i => i.name === n).value.replace(/\s/g, ''), 'base64').toString());
  const bg = get('beatgrid'), cp = get('cuepoints');
  check(JSON.stringify(bg.beats) === JSON.stringify(truth.tags.beatgrid.beats), `${name}: beatgrid.beats が truth と違う`);
  check(bg.tempo === truth.tags.beatgrid.tempo, `${name}: tempo が truth と違う`);
  check(JSON.stringify(cp.cues.map(c => c.time)) === JSON.stringify(truth.tags.cuepoints.map(c => c.timeMs)), `${name}: cuepoints が truth と違う`);
  check(get('key').key === truth.tags.key && get('energy').energyLevel === truth.tags.energyLevel, `${name}: key/energy が truth と違う`);
  const smpb = d.summary.iTunSMPB;
  check(smpb && smpb.priming === truth.tags.iTunSMPB.priming && smpb.padding === truth.tags.iTunSMPB.padding && smpb.originalSamples === TOTAL_SAMPLES, `${name}: iTunSMPB が truth と違う`);
  check(smpb && smpb.sumCheck.includes('stts の合計') && /=(\d+), stts の合計=\1/.test(smpb.sumCheck), `${name}: iTunSMPB の合計と stts の合計が合わない: ${smpb?.sumCheck}`);
  check(d.mp4.editList.length === 0, `${name}: 編集リスト（elst）が残っている（実物にはない）`);
  out.beats = bg.beats;
  out.summary = d.summary;
  log(`  タグ: ilst ${names.length}項目。beats ${bg.beats.length}個（tempo ${bg.tempo}）、cue ${cp.cues.length}個、iTunSMPB ${JSON.stringify(smpb && { priming: smpb.priming, padding: smpb.padding, originalSamples: smpb.originalSamples })}、elst なし${real ? '、実物（deep.m4a）と同じ項目・mean・型・JSONキー順' : ''}`);
  return out;
}

// ---------------------------------------------------------------- B. クリックの立ち上がり
// ---------------------------------------------------------------- 本体
const names = Object.keys(songs());
const files = names.map(n => path.join(dir, `${n}.m4a`));
for (const f of files) if (!fs.existsSync(f)) { console.error('見つからない:', f, '（先に node tools/make-fixture.mjs を実行）'); process.exit(2); }
const real = fs.existsSync(realSong) ? dump(realSong) : null;
log(`確認: ${dir}  実物との比較: ${real ? realSong : 'なし（実物がない）'}`);

const chrome = await openChrome(files);
const result = { chrome: chrome.version, node: process.version, songs: {} };
log('Chrome:', chrome.version);
const sourceCache = new Map();
try {
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const truth = JSON.parse(fs.readFileSync(path.join(dir, `${name}.truth.json`), 'utf8'));
    log(`\n== ${name}  ${truth.description}`);
    const r = (result.songs[name] = {});
    r.tags = checkTags(name, files[i], truth, real);

    const { meta, mono } = await chrome.decode(i);
    r.chromeDecode = meta;
    log(`  Chrome のデコード: ${meta.length} サンプル（期待 ${TOTAL_SAMPLES}）、${meta.sampleRate}Hz、${meta.channels}ch`);
    check(meta.length === TOTAL_SAMPLES, `${name}: Chrome のデコード長 ${meta.length} が ${TOTAL_SAMPLES} と違う（priming/padding の扱いが想定と違う）`);

    const expected = truth.sound.onsetsSec;
    const found = detectOnsets(mono, expected);
    const err = found.map((t, k) => (t - expected[k]) * 1000);
    r.onsetVsTruth = stats(err);
    log(`  立ち上がり − truth: ${fmt(r.onsetVsTruth)}`);
    check(r.onsetVsTruth.maxAbsMs <= TOL_MS, `${name}: クリックの立ち上がりが truth から ±${TOL_MS}ms を超えてずれる（最大 ${r.onsetVsTruth.maxAbsMs.toFixed(3)}ms）`);

    // 同じ検出器を合成した元の PCM（エンコード前）にも当てて、検出器の偏りと、AAC＋デコードの寄与を分ける
    const key = JSON.stringify(songs()[name].audio);
    if (!sourceCache.has(key)) {
      const { pcm } = synth(songs()[name].audio);
      const m = new Float32Array(TOTAL_SAMPLES);
      for (let k = 0; k < TOTAL_SAMPLES; k++) m[k] = (pcm[2 * k] + pcm[2 * k + 1]) / 2;
      sourceCache.set(key, m);
    }
    const srcFound = detectOnsets(sourceCache.get(key), expected);
    r.detectorBiasOnSource = stats(srcFound.map((t, k) => (t - expected[k]) * 1000));
    r.codecContribution = stats(found.map((t, k) => (t - srcFound[k]) * 1000));
    log(`  （参考）エンコード前の PCM に同じ検出器: ${fmt(r.detectorBiasOnSource)}`);
    log(`  （参考）Chrome − エンコード前（AAC とデコードの寄与）: ${fmt(r.codecContribution)}`);

    // m4a に書いた beats との関係: 立ち上がり − beats[gridIndex] が truth の soundMinusGridMs と ±1ms で一致
    if (truth.tags && r.tags.beats) {
      const e2 = found.map((t, k) => (t - r.tags.beats[truth.sound.onsetGridIndex[k]]) * 1000 - truth.sound.soundMinusGridMs[k]);
      r.onsetVsTagBeats = stats(e2);
      const raw = found.map((t, k) => (t - r.tags.beats[truth.sound.onsetGridIndex[k]]) * 1000);
      r.onsetMinusTagBeatMs = { first: raw[0], atHalf: raw[Math.floor(raw.length / 2)], last: raw.at(-1), min: Math.min(...raw), max: Math.max(...raw) };
      log(`  立ち上がり − m4a の beats（期待値との差）: ${fmt(r.onsetVsTagBeats)}。差そのもの: 最初 ${raw[0].toFixed(2)}ms、最後 ${raw.at(-1).toFixed(2)}ms、範囲 ${r.onsetMinusTagBeatMs.min.toFixed(2)}〜${r.onsetMinusTagBeatMs.max.toFixed(2)}ms`);
      check(r.onsetVsTagBeats.maxAbsMs <= TOL_MS, `${name}: 立ち上がり − beats が truth の想定から ±${TOL_MS}ms を超えてずれる`);
    }
  }
} finally {
  await chrome.close();
}

// ---------------------------------------------------------------- C. mdat の同一性
function mdatOf(file) {
  const b = fs.readFileSync(file);
  for (let p = 0; p + 8 <= b.length;) {
    const sz = b.readUInt32BE(p);
    if (b.toString('latin1', p + 4, p + 8) === 'mdat') return b.subarray(p, p + sz);
    p += sz;
  }
  throw new Error('mdat なし: ' + file);
}
const m128 = mdatOf(path.join(dir, 'fx-128.m4a')), mRetag = mdatOf(path.join(dir, 'fx-128-retag.m4a')), mNo = mdatOf(path.join(dir, 'fx-notag.m4a'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
result.mdat = { 'fx-128': sha(m128), 'fx-128-retag': sha(mRetag), 'fx-notag': sha(mNo), bytes: m128.length };
log(`\n== mdat の同一性\n  fx-128 ${result.mdat['fx-128'].slice(0, 16)}… (${m128.length} bytes)\n  fx-128-retag ${result.mdat['fx-128-retag'].slice(0, 16)}…\n  fx-notag ${result.mdat['fx-notag'].slice(0, 16)}…`);
check(Buffer.compare(m128, mRetag) === 0, 'fx-128 と fx-128-retag の mdat が同一でない');
check(Buffer.compare(m128, mNo) === 0, 'fx-128 と fx-notag の mdat が同一でない');
const files2 = fs.readdirSync(dir).filter(f => f.endsWith('.m4a'));
const same = (a, b) => sha(mdatOf(path.join(dir, a))) === sha(mdatOf(path.join(dir, b)));
check(!same('fx-128.m4a', 'fx-126.m4a') && !same('fx-128.m4a', 'fx-drift.m4a') && !same('fx-128.m4a', 'fx-8th.m4a'), '音が違う曲どうしの mdat が同じになっている');
const tagsDiffer = Buffer.compare(fs.readFileSync(path.join(dir, 'fx-128.m4a')), fs.readFileSync(path.join(dir, 'fx-128-retag.m4a'))) !== 0;
check(tagsDiffer, 'fx-128 と fx-128-retag のファイルが同じ（タグが違うはず）');

result.failures = failures;
if (asJSON) console.log(JSON.stringify(result, null, 1));
else console.log(failures.length ? `\n結果: NG ${failures.length}件\n` + failures.map(f => '  - ' + f).join('\n') : '\n結果: すべて OK');
process.exit(failures.length ? 1 : 0);
