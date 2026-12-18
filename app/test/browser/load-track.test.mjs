// 曲の読み込み（src/track/load.ts・hash.ts）。T-3。
//   ・FX の曲で Track ができる（grid の beats が truth と一致、analysis がそろう、priming の判定が ok）
//   ・fx-128 と fx-128-retag（音が同じでタグが違う）で id が同じ
//   ・10MB のハッシュが1秒以内（S1）
//   ・fx-notag は grid:null でエラーにならない。mp3・wav（タグなし）も読める
//   ・loadTrack は解析を待たずに返る（track.analysis は null、analysis の Promise が結果）。Worker に送る拍は Grid.beats
//   ・メモリの規則（docs/specs/memory.md テスト案4）：転送後の byteLength が 0、返した buffer は生きている、
//     同じデッキへの読み込みを素早く2回すると1回目は中止され（isCurrent）、その Worker が terminate される。cancel() も同じ
// 配信は dev サーバー前提（ページから /src/track/load.ts を直接 import する）。
// 試験用の曲（FX）：cd app && node ../tools/make-fixture.mjs /home/claude/fixtures   別の場所なら DJ_FIXTURES=その場所
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const timeout = 180000;

const FIXTURES = process.env.DJ_FIXTURES || '/home/claude/fixtures';

/** FX の曲を読む（なければ skip。作り方を案内する）。{ 名前: { b64, truth } } */
function loadFixtures(ctx, names) {
  const out = {};
  for (const n of names) {
    const f = path.join(FIXTURES, `${n}.m4a`);
    if (!fs.existsSync(f)) {
      ctx.skip(`試験用の曲がない（${f}）。作る：cd app && node ../tools/make-fixture.mjs ${FIXTURES} --only ${names.join(',')}（別の場所なら DJ_FIXTURES=その場所）`);
    }
    const t = path.join(FIXTURES, `${n}.truth.json`);
    out[n] = { b64: fs.readFileSync(f).toString('base64'), truth: fs.existsSync(t) ? JSON.parse(fs.readFileSync(t, 'utf8')) : null };
  }
  return out;
}

/** ページの中の道具：Worker・decodeAudioData の記録、File と Clock の用意、Track の要約 */
function install() {
  const log = { created: [], terminated: [], posts: [], decodes: [], decodeActive: 0, decodeMax: 0 };
  const OrigWorker = window.Worker;
  window.Worker = class extends OrigWorker {
    constructor(...a) { super(...a); log.created.push(this); }
    terminate() { if (!log.terminated.includes(this)) log.terminated.push(this); super.terminate(); }
    postMessage(msg, tr) { log.posts.push({ worker: this, msg }); return super.postMessage(msg, tr); }
  };
  const origDecode = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (ab, ...rest) {
    log.decodes.push({ ab, before: ab.byteLength });
    log.decodeActive++; log.decodeMax = Math.max(log.decodeMax, log.decodeActive);
    const p = origDecode.call(this, ab, ...rest);
    p.then(() => { log.decodeActive--; }, () => { log.decodeActive--; });
    return p;
  };
  // file.arrayBuffer() が返した ArrayBuffer（bytes の本体）を控える：デコードに渡したのがこれ自身か（コピーを残していないか）を確かめる
  log.reads = [];
  const origRead = File.prototype.arrayBuffer;
  File.prototype.arrayBuffer = async function () { const ab = await origRead.call(this); log.reads.push(ab); return ab; };
  const files = {};
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__t3 = {
    log, files, sleep,
    put(name, b64, type = 'audio/mp4') {
      const bin = atob(b64); const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      files[name] = new File([u8], name, { type });
    },
    clock(rate = 48000) { const ctx = new AudioContext({ sampleRate: rate, latencyHint: 'interactive' }); return { ctx, outputNow: () => ctx.currentTime }; },
    async waitFor(cond, ms = 20000) { const t0 = performance.now(); while (!cond()) { if (performance.now() - t0 > ms) throw new Error('waitFor: 時間切れ'); await sleep(2); } },
    async mod() { return import('/src/track/load.ts'); },
    /** Track と buffer の要約（JSON にできる形） */
    sum({ track, buffer }, a = track.analysis) {
      const g = track.grid;
      return {
        id: track.id, meta: track.meta,
        tags: track.tags && { tempo: track.tags.tempo, key: track.tags.key, energy: track.tags.energy, cues: track.tags.cues.length, beats: track.tags.beats?.length ?? null },
        grid: g && { source: g.source, bpm: g.bpm, beats: Array.from(g.beats), constant: g.constant, downbeatIndex: g.downbeatIndex, halvedFrom8th: g.halvedFrom8th },
        analysis: a && {
          analyzer: a.analyzer, drift: a.drift, pps: a.waveform.pointsPerSec, wfLen: [a.waveform.low.length, a.waveform.mid.length, a.waveform.high.length],
          bars: a.bars.length, bar1: a.bars[0] ?? null,
        },
        buf: { length: buffer.length, sampleRate: buffer.sampleRate, channels: buffer.numberOfChannels, ch0Bytes: buffer.getChannelData(0).byteLength },
        trackKeys: Object.keys(track).sort(),
      };
    },
    /** loadTrack して、解析も待って要約する。返る時点の analysis（null のはず）も控える */
    async full(file, clock, opts) {
      const { loadTrack } = await import('/src/track/load.ts');
      const r = await loadTrack(file, clock, opts);
      const analysisAtReturn = r.track.analysis;
      const a = await r.analysis;
      return { ...window.__t3.sum(r, a), analysisAtReturn, cancelIsFunction: typeof r.cancel === 'function' };
    },
    /** Worker・decode の記録の要約 */
    logSum() {
      return {
        created: log.created.length, terminated: log.terminated.length, decodes: log.decodes.length, decodeMax: log.decodeMax,
        allTerminated: log.created.every((w) => log.terminated.includes(w)),
      };
    },
  };
}

async function openWithTools(ctx, fixtures, { type = 'audio/mp4' } = {}) {
  const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
  await page.evaluate(install);
  for (const [n, f] of Object.entries(fixtures)) await page.evaluate((n2, b, t) => window.__t3.put(`${n2}.m4a`, b, t), n, f.b64, type);
  return { page, errors };
}

const maxAbs = (xs, ys) => xs.reduce((m, x, i) => Math.max(m, Math.abs(x - ys[i])), 0);

export const tests = {
  'FX の曲で Track ができる：grid の beats が truth と一致、analysis がそろう、priming は ok、Worker は終わっている': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-128']);
    const { page, errors } = await openWithTools(ctx, fx);
    const r = await page.evaluate(async () => {
      const T = window.__t3; const { loadTrack } = await T.mod();
      const stages = [];
      const out = await loadTrack(T.files['fx-128.m4a'], T.clock(48000), { isCurrent: () => true, onProgress: (p) => stages.push(`${p.stage}:${p.ratio}`) });
      // 返った時点：Worker は動いている（解析を待たない）。track.analysis は null
      const atReturn = { analysis: out.track.analysis, created: T.log.created.length, terminated: T.log.terminated.length, isPromise: out.analysis instanceof Promise };
      const a = await out.analysis;
      return { s: T.sum(out, a), atReturn, log: T.logSum(), stages, fileSize: T.files['fx-128.m4a'].size, sentBeats: Array.from(T.log.posts[0].msg.beats), sentDownbeat: T.log.posts[0].msg.downbeatIndex };
    });
    const { s } = r;
    assert.deepEqual(r.atReturn, { analysis: null, created: 1, terminated: 0, isPromise: true }, 'loadTrack は解析を待たずに返る（Worker は動いたまま）');
    // Track の形
    assert.deepEqual(s.trackKeys, ['analysis', 'grid', 'id', 'meta', 'tags']);
    assert.match(s.id, /^[0-9a-f]{64}$/);
    assert.equal(s.meta.fileName, 'fx-128.m4a');
    assert.equal(s.meta.fileSize, r.fileSize);
    assert.equal(s.meta.format, 'm4a');
    assert.equal(s.meta.primingCheck, 'ok');
    assert.equal(s.meta.sampleRate, 48000);
    assert.ok(Math.abs(s.meta.durationSec - 60) < 0.01, `durationSec ${s.meta.durationSec}`);
    // タグ
    assert.equal(s.tags.key, fx['fx-128'].truth.tags.key);
    assert.equal(s.tags.energy, fx['fx-128'].truth.tags.energyLevel);
    assert.equal(s.tags.cues, 3);
    assert.equal(s.tags.beats, 127);
    // grid：beats は truth（m4a に書いた beatgrid）と一致
    const truth = fx['fx-128'].truth.tags.beatgrid;
    assert.equal(s.grid.source, 'mik');
    assert.equal(s.grid.beats.length, 127);
    assert.ok(maxAbs(s.grid.beats, truth.beats) < 1e-9, `beats の差 ${maxAbs(s.grid.beats, truth.beats)}`);
    assert.ok(Math.abs(s.grid.bpm - 128) < 0.01, `bpm ${s.grid.bpm}`);
    assert.equal(s.grid.constant, true);
    assert.equal(s.grid.downbeatIndex, 0);
    assert.equal(s.grid.halvedFrom8th, false);
    // Worker に送った拍は Grid.beats と同じ配列（MIK の生の beats ではない）
    assert.deepEqual(r.sentBeats, s.grid.beats);
    assert.equal(r.sentDownbeat, s.grid.downbeatIndex);
    // analysis：Worker の結果（drift は W-2b で結線済み）
    assert.match(s.analysis.analyzer, /^.+\/\d+$/);
    assert.ok(Array.isArray(s.analysis.drift) && s.analysis.drift.length > 0, 'drift は区間の配列');
    assert.ok(s.analysis.drift.every((d) => d.status !== 'off'), 'グリッドどおりの曲に off の区間がない');
    assert.equal(s.analysis.pps, 100);
    assert.deepEqual(s.analysis.wfLen, [6000, 6000, 6000]);
    assert.ok(s.analysis.bars >= 30, `bars ${s.analysis.bars}`);
    assert.equal(s.analysis.bar1.bar, 0, '小節番号は内部で0始まり（表示で+1）');
    // buffer は生きている（デッキが転送する前）
    assert.equal(s.buf.channels, 2);
    assert.equal(s.buf.sampleRate, 48000);
    assert.ok(Math.abs(s.buf.length - 60 * 48000) <= 2, `length ${s.buf.length}`);
    assert.equal(s.buf.ch0Bytes, s.buf.length * 4);
    // 段階の通知
    assert.deepEqual(r.stages.slice(0, 3), ['reading:0', 'decoding:0', 'analyzing:0']);
    assert.ok(r.stages.every((x) => /^(reading|decoding|analyzing):[\d.]+$/.test(x)));
    // Worker は1つ作って、結果のあとで terminate
    assert.deepEqual(r.log, { created: 1, terminated: 1, decodes: 1, decodeMax: 1, allTerminated: true });
    assert.deepEqual(errors, []);
  },

  'fx-128 と fx-128-retag（音が同じでタグが違う）で id が同じ。fx-126 とは違う': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-128', 'fx-128-retag', 'fx-126']);
    const { page, errors } = await openWithTools(ctx, fx);
    const r = await page.evaluate(async () => {
      const T = window.__t3;
      const clock = T.clock(48000); const o = {};
      for (const n of ['fx-128', 'fx-128-retag', 'fx-126']) o[n] = await T.full(T.files[`${n}.m4a`], clock);
      return o;
    });
    assert.equal(r['fx-128'].id, r['fx-128-retag'].id, 'mdat が同じなら id が同じ');
    assert.notEqual(r['fx-128'].id, r['fx-126'].id);
    // タグは読み分けられている：retag はグリッドが +6ms、key・energy も違う
    const d = r['fx-128-retag'].grid.beats[0] - r['fx-128'].grid.beats[0];
    assert.ok(Math.abs(d - 0.006) < 1e-6, `retag の beats[0] の差 ${d}`);
    assert.notEqual(r['fx-128-retag'].tags.key, r['fx-128'].tags.key);
    assert.deepEqual(errors, []);
  },

  'priming の判定：Chrome は priming を除くので ok（44.1kHz と 48kHz のどちらの AudioContext でも）': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-128', 'fx-126']);
    const { page, errors } = await openWithTools(ctx, fx);
    const rows = await page.evaluate(async () => {
      const T = window.__t3; const { loadTrack } = await T.mod();
      const o = [];
      for (const rate of [44100, 48000]) {
        const clock = T.clock(rate);
        for (const n of ['fx-128', 'fx-126']) {
          const { track, buffer, analysis } = await loadTrack(T.files[`${n}.m4a`], clock);
          await analysis;
          o.push({ rate, n, check: track.meta.primingCheck, length: buffer.length, sr: buffer.sampleRate });
        }
      }
      return o;
    });
    for (const x of rows) {
      console.log(`    ${x.n} @${x.rate}Hz：primingCheck=${x.check}、デコード後 ${x.length} サンプル（${x.sr}Hz）`);
      assert.equal(x.sr, x.rate);
      assert.equal(x.check, 'ok', `${x.n} @${x.rate}：${JSON.stringify(x)}`);
    }
    assert.deepEqual(errors, []);
  },

  '10MB のハッシュが1秒以内（S1）。mdat の外が違っても同じ、中が違えば別': async (ctx) => {
    const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
    const r = await page.evaluate(async () => {
      const { hashAudioData } = await import('/src/track/hash.ts');
      const N = 10 * 1024 * 1024;
      const data = new Uint8Array(N);
      let x = 123456789; for (let i = 0; i < N; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; data[i] = x & 0xff; }
      const mdat = { offset: 4096, length: N - 8192 };
      const times = []; let id = '';
      for (let k = 0; k < 3; k++) { const t0 = performance.now(); id = await hashAudioData(data, mdat); times.push(performance.now() - t0); }
      const noMdat = []; for (let k = 0; k < 2; k++) { const t0 = performance.now(); await hashAudioData(data, null, { fileName: 'a.mp3', fileSize: N }); noMdat.push(performance.now() - t0); }
      const outside = data.slice(); outside[10] ^= 0xff; outside[N - 10] ^= 0xff;
      const inside = data.slice(); inside[N >> 1] ^= 1;
      return { times, noMdat, id, sameOutside: (await hashAudioData(outside, mdat)) === id, sameInside: (await hashAudioData(inside, mdat)) === id };
    });
    console.log(`    10MB の mdat：${r.times.map((t) => t.toFixed(0)).join('／')}ms（3回）、全体＋補助キー：${r.noMdat.map((t) => t.toFixed(0)).join('／')}ms`);
    for (const t of [...r.times, ...r.noMdat]) assert.ok(t <= 1000, `10MB のハッシュに ${t.toFixed(0)}ms（上限 1000ms）`);
    assert.match(r.id, /^[0-9a-f]{64}$/);
    assert.equal(r.sameOutside, true);
    assert.equal(r.sameInside, false);
    assert.deepEqual(errors, []);
  },

  'fx-notag：grid:null・tags:null でエラーにならない（id は fx-128 と同じ mdat なので同じ）': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-128', 'fx-notag']);
    const { page, errors } = await openWithTools(ctx, fx);
    const r = await page.evaluate(async () => {
      const T = window.__t3;
      const clock = T.clock(48000);
      const a = await T.full(T.files['fx-128.m4a'], clock);
      const n = await T.full(T.files['fx-notag.m4a'], clock);
      return { a, n, log: T.logSum() };
    });
    assert.equal(r.n.grid, null);
    assert.equal(r.n.tags, null);
    assert.equal(r.n.meta.format, 'm4a');
    assert.equal(r.n.meta.primingCheck, 'unknown', 'iTunSMPB がないので比べられない');
    assert.equal(r.n.id, r.a.id);
    // 解析は拍なしで動く（波形はある、小節の統計は空）
    assert.ok(r.n.analysis, 'analysis がある');
    assert.deepEqual(r.n.analysis.wfLen, [6000, 6000, 6000]);
    assert.equal(r.n.analysis.bars, 0);
    assert.ok(r.n.buf.length > 0);
    assert.equal(r.log.allTerminated, true);
    assert.deepEqual(errors, []);
  },

  'mp3・wav（タグなし）も読める：format を出し、grid なし、id は全体のハッシュ＋補助キー': async (ctx) => {
    const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
    await page.evaluate(install);
    // mp3 は ffmpeg があれば作る（なければその部分だけ省く）。標準出力に出すのでファイルは作らない
    let mp3 = null;
    try {
      mp3 = execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3', '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1'],
        { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString('base64');
    } catch { console.log('    ffmpeg（libmp3lame）がないので mp3 は省略'); }
    if (mp3) await page.evaluate((b) => window.__t3.put('sine.mp3', b, 'audio/mpeg'), mp3);
    const r = await page.evaluate(async () => {
      const T = window.__t3; const { loadTrack } = await T.mod();
      const clock = T.clock(48000);
      // wav：16bit モノラル 1 秒（形式は other）
      const sr = 44100, n = sr, buf = new ArrayBuffer(44 + n * 2), dv = new DataView(buf);
      const tag = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
      tag(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); tag(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); tag(36, 'data'); dv.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, Math.round(Math.sin(i / 20) * 8000), true);
      const wav = new File([buf], 'tone.wav', { type: 'audio/wav' });
      const out = { wav: await T.full(wav, clock) };
      if (T.files['sine.mp3']) out.mp3 = await T.full(T.files['sine.mp3'], clock);
      // 同じ中身でも名前が違えば別の id（補助キー）
      const wav2 = new File([buf], 'tone2.wav', { type: 'audio/wav' });
      const w2 = await loadTrack(wav2, clock); await w2.analysis; out.wav2Id = w2.track.id;
      out.log = T.logSum();
      return out;
    });
    const check = (s, format, name) => {
      assert.equal(s.meta.format, format, name);
      assert.equal(s.grid, null, `${name}: grid なし`);
      assert.equal(s.tags, null, `${name}: tags なし`);
      assert.equal(s.meta.primingCheck, 'unknown', name);
      assert.match(s.id, /^f-[0-9a-f]{64}$/, `${name}: mdat がないので補助キーつきのハッシュ`);
      assert.ok(s.analysis, `${name}: 波形は出る`);
      assert.equal(s.analysis.bars, 0);
      assert.ok(s.buf.length > 0);
    };
    check(r.wav, 'other', 'wav');
    assert.ok(Math.abs(r.wav.meta.durationSec - 1) < 0.01);
    assert.notEqual(r.wav.id, r.wav2Id);
    if (r.mp3) { check(r.mp3, 'mp3', 'mp3'); assert.ok(Math.abs(r.mp3.meta.durationSec - 3) < 0.15, `mp3 ${r.mp3.meta.durationSec}`); }
    assert.equal(r.log.allTerminated, true);
    assert.deepEqual(errors, []);
  },

  'デコードできないファイルは分かるエラーで reject（Worker は作らない）': async (ctx) => {
    const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
    await page.evaluate(install);
    const r = await page.evaluate(async () => {
      const T = window.__t3; const { loadTrack } = await T.mod();
      const bad = new File([new Uint8Array(5000).fill(7)], 'junk.bin');
      let msg = null; try { await loadTrack(bad, T.clock(48000)); } catch (e) { msg = `${e.name}: ${e.message}`; }
      return { msg, log: T.logSum() };
    });
    assert.match(r.msg, /junk\.bin.*デコードできません/);
    assert.equal(r.log.created, 0);
    assert.deepEqual(errors.filter((e) => !/EncodingError|decode/i.test(e)), []);
  },

  'メモリの規則：転送後の byteLength が 0、返された buffer は生きている（memory.md テスト案4）': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-128']);
    const { page, errors } = await openWithTools(ctx, fx);
    const r = await page.evaluate(async () => {
      const T = window.__t3; const { loadTrack } = await T.mod();
      const out = await loadTrack(T.files['fx-128.m4a'], T.clock(48000));
      const { log } = T;
      const post = log.posts[0];
      // 返った時点（解析の途中）で、すでに転送は済んでいて buffer は生きている
      const atReturn = { posts: log.posts.length, terminated: log.terminated.length };
      const res = {
        decodes: log.decodes.map((d) => ({ before: d.before, after: d.ab.byteLength })),
        reads: log.reads.map((ab) => ab.byteLength),
        decodedIsRead: log.decodes[0].ab === log.reads[0],
        fileSize: T.files['fx-128.m4a'].size,
        posts: log.posts.length,
        msgType: post.msg.type, msgTrackId: post.msg.trackId, idMatches: post.msg.trackId === out.track.id,
        sr: post.msg.sampleRate, bufSr: out.buffer.sampleRate,
        channels: post.msg.channels.map((c) => ({ length: c.length, byteLength: c.byteLength, bufferBytes: c.buffer.byteLength })),
        beatsLen: post.msg.beats?.length ?? null,
        returned: Array.from({ length: out.buffer.numberOfChannels }, (_, c) => out.buffer.getChannelData(c).length),
        bufLength: out.buffer.length,
        gridBeatsIntact: out.track.grid.beats.length,
        atReturn,
      };
      await out.analysis;
      res.terminated = log.terminated.length === 1;
      return res;
    });
    // デコードに渡した ArrayBuffer：渡す前はファイルの大きさ、渡したあとは 0（切り離された）
    assert.equal(r.decodes.length, 1);
    assert.equal(r.decodes[0].before, r.fileSize);
    assert.equal(r.decodes[0].after, 0, 'decodeAudioData に渡した ArrayBuffer は切り離される（bytes を残していない）');
    assert.equal(r.decodedIsRead, true, 'file.arrayBuffer() の bytes そのものをデコードに渡す（コピーを作って残さない）');
    assert.deepEqual(r.reads, [0], '読んだ bytes は切り離されて 0');
    // Worker へ送った配列：転送で空
    assert.equal(r.posts, 1);
    assert.equal(r.msgType, 'analyze');
    assert.equal(r.idMatches, true);
    assert.equal(r.sr, r.bufSr);
    assert.equal(r.channels.length, 2);
    for (const c of r.channels) assert.deepEqual(c, { length: 0, byteLength: 0, bufferBytes: 0 }, 'Worker へ送った配列は空（Worker が持ち主）');
    assert.equal(r.beatsLen, 127);
    // 返された buffer は生きている（Worker 用は slice したコピー）
    assert.ok(r.bufLength > 0);
    assert.deepEqual(r.returned, [r.bufLength, r.bufLength]);
    assert.equal(r.gridBeatsIntact, 127);
    assert.deepEqual(r.atReturn, { posts: 1, terminated: 0 }, '返った時点で転送は済み、Worker は解析中');
    assert.equal(r.terminated, true, '結果を受け取ったら Worker を terminate');
    assert.deepEqual(errors, []);
  },

  'fx-8th：Worker に送る拍は、8分を間引いたあとの Grid.beats と downbeatIndex': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-8th']);
    const { page, errors } = await openWithTools(ctx, fx);
    const r = await page.evaluate(async () => {
      const T = window.__t3;
      const s = await T.full(T.files['fx-8th.m4a'], T.clock(48000));
      const msg = T.log.posts[0].msg;
      return { s, sent: Array.from(msg.beats), sentDownbeat: msg.downbeatIndex };
    });
    const raw = fx['fx-8th'].truth.tags.beatgrid.beats;
    assert.equal(raw.length, 198, 'タグの beats は8分（198個）');
    assert.equal(r.s.grid.halvedFrom8th, true);
    assert.equal(r.s.grid.beats.length, 99);
    assert.deepEqual(r.sent, r.s.grid.beats, 'Worker へは MIK の生の beats（198個）ではなく Grid.beats（99個）');
    assert.equal(r.sentDownbeat, r.s.grid.downbeatIndex);
    assert.ok(r.s.analysis.bars > 0);
    assert.deepEqual(errors, []);
  },

  'isCurrent が false になる／cancel()：返る前は AbortError、返ったあとは Worker を terminate して analysis は null': async (ctx) => {
    const fx = loadFixtures(ctx, ['fx-128', 'fx-126']);
    const { page, errors } = await openWithTools(ctx, fx);
    const r = await page.evaluate(async () => {
      const T = window.__t3; const { loadTrack, isAbortError } = await T.mod();
      const clock = T.clock(48000); const { log } = T;
      const reset = () => { log.created.length = 0; log.terminated.length = 0; log.posts.length = 0; log.decodes.length = 0; log.decodeMax = 0; };
      const settle = (p) => p.then((v) => ({ ok: true, v }), (e) => ({ ok: false, name: e.name, abort: isAbortError(e) }));
      const out = {};
      const gen = { A: 0, B: 0 };
      const load = (d, name) => { const g = ++gen[d]; return loadTrack(T.files[`${name}.m4a`], clock, { isCurrent: () => gen[d] === g }); };

      // (a) 1回目が解析（Worker）に入ったあと、同じデッキに2回目：1回目の Worker が terminate され、analysis は null
      const first = await load('A', 'fx-128');                 // 返った時点で Worker は動いている
      const w1 = log.created[0];
      out.a = { workerAliveAtReturn: !log.terminated.includes(w1) };
      const t0 = performance.now();
      const second = load('A', 'fx-126');                      // 世代 +1 → 1回目の isCurrent が false
      out.a.firstAnalysis = await first.analysis;
      out.a.msToTerminate = performance.now() - t0;
      out.a.w1Terminated = log.terminated.includes(w1);
      const s2 = await second;
      const a2 = await s2.analysis;
      out.a.second = { bufLength: s2.buffer.length, analysis: !!a2, trackAnalysisAtReturn: s2.track.analysis };
      out.a.log = T.logSum();

      // (b) 読み込みの途中で古くなる（同じ瞬間に2回）：1回目は AbortError で reject、Worker は作らない
      reset();
      const q1 = settle(load('B', 'fx-128'));
      const q2 = load('B', 'fx-126');
      out.b = { first: await q1 };
      const s2b = await q2; await s2b.analysis;
      out.b.log = T.logSum();

      // (c) cancel()：その場で terminate、analysis は null
      reset();
      const c = await loadTrack(T.files['fx-128.m4a'], clock);
      const wc = log.created[0];
      c.cancel();
      out.c = { terminatedSync: log.terminated.includes(wc), analysis: await c.analysis };
      c.cancel();                                               // 2回目は何もしない（例外にならない）
      // 解析が終わったあとの cancel も何もしない
      reset();
      const d = await loadTrack(T.files['fx-128.m4a'], clock);
      const ad = await d.analysis; d.cancel();
      out.c.afterDone = { analysis: !!ad, log: T.logSum() };

      // (d) 別のデッキは中止しない。デコードは全体で1つずつ
      reset();
      const [da, db] = await Promise.all([load('A', 'fx-128'), load('B', 'fx-126')]);
      const [ra, rb] = [await da.analysis, await db.analysis];
      out.d = { a: !!ra, b: !!rb, log: T.logSum() };
      return out;
    });
    // (a)
    assert.equal(r.a.workerAliveAtReturn, true);
    assert.equal(r.a.firstAnalysis, null, '1回目の analysis は null で解決');
    assert.equal(r.a.w1Terminated, true, '古くなった1回目の Worker が terminate される');
    console.log(`    isCurrent が false になってから Worker の terminate まで ${r.a.msToTerminate.toFixed(0)}ms`);
    assert.ok(r.a.msToTerminate < 500, `terminate まで ${r.a.msToTerminate}ms`);
    assert.ok(r.a.second.bufLength > 0 && r.a.second.analysis === true, '2回目は最後まで読み込める');
    assert.equal(r.a.second.trackAnalysisAtReturn, null);
    assert.equal(r.a.log.created, 2);
    assert.equal(r.a.log.allTerminated, true);
    assert.equal(r.a.log.decodeMax, 1);
    // (b)
    assert.deepEqual(r.b.first, { ok: false, name: 'AbortError', abort: true }, '返る前に古くなったら AbortError（deck.load まで届かない）');
    assert.equal(r.b.log.created, 1, '中止された1回目は Worker を作らない');
    assert.equal(r.b.log.allTerminated, true);
    assert.equal(r.b.log.decodeMax, 1);
    // (c)
    assert.deepEqual(r.c.terminatedSync, true, 'cancel() はその場で terminate');
    assert.equal(r.c.analysis, null);
    assert.deepEqual(r.c.afterDone, { analysis: true, log: { created: 1, terminated: 1, decodes: 1, decodeMax: 1, allTerminated: true } });
    // (d)
    assert.deepEqual([r.d.a, r.d.b], [true, true]);
    assert.equal(r.d.log.created, 2);
    assert.equal(r.d.log.allTerminated, true);
    assert.equal(r.d.log.decodeMax, 1, '2曲を同時にデコードしない');
    // dev サーバーでは Worker がモジュールを読み込み中に terminate されると、その読み込みが ERR_ABORTED になる。
    // terminate を確かめるテストなので、Worker のモジュールの中止だけは除く（それ以外の失敗は残す）
    const abortedWorkerModule = (e) => /^requestfailed: \S+\/(src\/|node_modules\/vite\/)\S*\.(ts|mjs|js)(\?\S*)? net::ERR_ABORTED$/.test(e);
    assert.deepEqual(errors.filter((e) => !abortedWorkerModule(e)), []);
  },
};
