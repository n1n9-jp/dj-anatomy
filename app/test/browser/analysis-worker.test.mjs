// 解析 Worker（src/analysis/worker.ts）を実際の Worker として動かす。W-1、W-2b。
//   ・5分の合成曲（ステレオ48kHz）を Worker に transfer → 波形・小節・ずれ判定を合わせた解析が10秒以内（B4）
//   ・解析中にメインスレッドの rAF の間隔の最大が50ms以下
//   ・fx-drift（128BPM、30秒以降だけ音が +120ms 遅れる）で、前半 ok・後半 off が drift に入る。
//     試験曲は /home/claude/fixtures（環境変数 FIXTURES で変更）にあればそれ、なければ同じ作りの合成音
// 時間は3回測って全部を出す。同じマシンで他の Chrome が動いていると遅くなるので、負荷（loadavg）と環境も出す。
// 配信は dev サーバー前提（Worker を /src/analysis/worker.ts から直接作る）。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const timeout = 240000;

const LIMIT_MS = 10000;
const MAX_FRAME_GAP_MS = 50;
// 他の担当の Chrome が同時に動く共有マシンでは時間が大きくぶれる（2コアで loadavg 2〜10、同じ曲で 8〜30秒）。
// ・B4 の目標（10秒）は、測っている間の loadavg(1分) がコア数以下の「空いているとき」だけ、3回のうち最速で判定する。
//   混んでいるときは時間を出すだけ（B4 の合否は矢崎さんのノートPCの値で決める。docs/design.md）。
// ・1回ごとには、固まり・退行を見つけるための広い上限（20秒×max(1, loadavg/コア数)）だけかける。
const HANG_MS = 20000;
const TRIALS = 3;
const FIX = process.env.FIXTURES || '/home/claude/fixtures';

/** ページの中で使う道具。5分の合成曲を作る・Worker に投げて測る */
function install() {
  const SR = 48000;
  // 画面に動くものを置く。何も描かないページだと Chrome が rAF を数秒で 15fps に落とす（実測：空のページで
  // 60fps → 約5秒後に 15fps）ので、本体の描画ループの代わりに毎フレーム動かす。
  const box = document.createElement('div');
  box.style.cssText = 'width:200px;height:60px;background:#c33';
  document.body.append(box);
  let frame = 0;
  const animate = () => { box.style.transform = `translateX(${frame++ % 100}px)`; };
  window.__w1 = {
    SR,
    /** 124BPM のキック（低）＋裏のハイハット（高）＋パッド（中）。ステレオ。拍の時刻も返す */
    makeSong(sec) {
      const n = Math.round(sec * SR), beatSec = 60 / 124, first = 0.12;
      const L = new Float32Array(n), R = new Float32Array(n);
      let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
      const pad = [220, 277.2, 329.6, 1200];
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        let p = 0; for (const f of pad) p += Math.sin(2 * Math.PI * f * t);
        L[i] = 0.05 * p; R[i] = 0.05 * p * 0.9;
        const k = (t - first) % beatSec; if (t >= first) {
          // キック：120→50Hz に下がる正弦波、0.3秒で減衰
          if (k < 0.3) { const ph = 2 * Math.PI * (50 * k + 70 * 0.06 * (1 - Math.exp(-k / 0.06))); const v = 0.6 * Math.sin(ph) * Math.exp(-k / 0.1); L[i] += v; R[i] += v; }
          // 裏拍のハイハット：ノイズを 40ms で減衰
          const h = (t - first - beatSec / 2) % beatSec; if (t - first >= beatSec / 2 && h < 0.04) { const e = Math.exp(-h / 0.012); L[i] += 0.15 * rnd() * e; R[i] += 0.15 * rnd() * e; }
        }
      }
      const beats = new Float64Array(Math.floor((sec - first) / beatSec));
      for (let i = 0; i < beats.length; i++) beats[i] = first + i * beatSec;
      window.__w1.song = { channels: [L, R], beats };
      return { beats: beats.length, samples: n };
    },
    /** fx-drift 相当の合成音：128BPM、グリッドは 0.25 秒から。音は 30 秒（64拍目）以降だけ +120ms 遅れる（44.1kHz、ステレオ、60秒） */
    makeDriftSong(sr = 44100, sec = 60) {
      const n = Math.round(sec * sr), beatSec = 60 / 128, first = 0.25, shiftAt = 30, shift = 0.12;
      const L = new Float32Array(n), R = new Float32Array(n);
      let seed = 777; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
      const nb = Math.floor((sec - first) / beatSec);
      const beats = new Float64Array(nb);
      for (let b = 0; b < nb; b++) {
        const grid = first + b * beatSec; beats[b] = grid;
        const t0 = grid >= shiftAt ? grid + shift : grid;
        const i0 = Math.round(t0 * sr);
        for (let j = 0; j < Math.round(0.2 * sr) && i0 + j < n; j++) {
          const k = j / sr;
          // キック＋短いノイズ（どちらも立ち上がりが鋭い）
          const v = 0.6 * Math.sin(2 * Math.PI * (50 * k + 70 * 0.06 * (1 - Math.exp(-k / 0.06)))) * Math.exp(-k / 0.08) + 0.2 * rnd() * Math.exp(-k / 0.01);
          L[i0 + j] += v; R[i0 + j] += v;
        }
      }
      window.__w1.song = { channels: [L, R], beats, sampleRate: sr };
      return { beats: nb, samples: n, sr };
    },
    /** 試験曲（m4a）を Chrome でデコードして曲にする */
    async loadFixture(b64, beats, sr = 44100) {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const ac = new AudioContext({ sampleRate: sr });
      const buf = await ac.decodeAudioData(bytes.buffer);
      await ac.close();
      const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i).slice());
      window.__w1.song = { channels, beats: Float64Array.from(beats), sampleRate: buf.sampleRate };
      return { beats: beats.length, samples: channels[0].length, sr: buf.sampleRate };
    },
    /** 曲のコピーを transfer で Worker に渡し、結果・時間・rAF の間隔を返す */
    async run({ useBeats = true, trackId = 't', downbeatIndex = 1 } = {}) {
      const song = window.__w1.song;
      const sr = song.sampleRate ?? SR;
      const channels = song.channels.map((c) => c.slice());
      const beats = useBeats ? song.beats.slice() : null;
      const worker = new Worker('/src/analysis/worker.ts', { type: 'module' });
      const progress = [];
      // rAF の間隔：Worker の起動前に回しはじめ、結果が戻るまでの間隔の最大を取る
      let alive = true, last = null, gaps = [];
      let recording = false;
      const tick = (t) => { if (!alive) return; animate(); if (last !== null && recording) gaps.push(t - last); last = t; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      await new Promise((r) => setTimeout(r, 500));
      const res = await new Promise((resolve, reject) => {
        worker.onerror = (e) => reject(new Error(`worker error: ${e.message}`));
        worker.onmessage = (e) => {
          const m = e.data;
          if (m.type === 'progress') progress.push(m.ratio);
          else resolve({ ...m, t1: performance.now() });
        };
        recording = true; gaps = [];
        const t0 = performance.now();
        worker.postMessage({ type: 'analyze', trackId, sampleRate: sr, channels, beats, downbeatIndex }, channels.map((c) => c.buffer));
        window.__w1.t0 = t0;
      });
      recording = false; alive = false; worker.terminate();
      const a = res.analysis;
      return {
        type: res.type, message: res.message, trackId: res.trackId,
        ms: res.t1 - window.__w1.t0, progress,
        detachedLengths: channels.map((c) => c.length),
        maxGap: gaps.length ? Math.max(...gaps) : null, meanGap: gaps.length ? gaps.reduce((s, v) => s + v, 0) / gaps.length : null, frames: gaps.length,
        analyzer: a?.analyzer, drift: a?.drift, pps: a?.waveform.pointsPerSec,
        wfLen: a ? [a.waveform.low.length, a.waveform.mid.length, a.waveform.high.length] : null,
        wfMax: a ? ['low', 'mid', 'high'].map((b) => a.waveform[b].reduce((m, v) => Math.max(m, v), 0)) : null,
        bars: a ? a.bars.map((b) => ({ ...b })) : null,
      };
    },
    /** 何もしないときの rAF の間隔の最大（比較用） */
    async idleGap(ms = 2000) {
      return new Promise((resolve) => {
        let last = null, max = 0; const t0 = performance.now();
        const tick = (t) => { animate(); if (last !== null) max = Math.max(max, t - last); last = t; if (performance.now() - t0 < ms) requestAnimationFrame(tick); else resolve(max); };
        requestAnimationFrame(tick);
      });
    },
  };
}

export const tests = {
  '5分のステレオ48kHzを transfer して解析が10秒以内、rAF の間隔の最大が50ms以下': async (ctx) => {
    const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
    await page.evaluate(install);
    const info = await page.evaluate(() => window.__w1.makeSong(300));
    const ua = await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? navigator.userAgent);
    const idle = await page.evaluate(() => window.__w1.idleGap());
    console.log(`    環境：${ua}、${os.cpus().length} コア（${os.cpus()[0]?.model}）、${(os.totalmem() / 2 ** 30).toFixed(1)}GB、他のプロセスあり。曲：${info.samples} サンプル×2ch、拍 ${info.beats}`);
    console.log(`    何もしないときの rAF 間隔の最大：${idle.toFixed(1)}ms`);

    const rows = [];
    for (let i = 0; i < TRIALS; i++) {
      const load0 = os.loadavg()[0];
      const r = await page.evaluate(() => window.__w1.run());
      r.load = Math.max(load0, os.loadavg()[0]); r.hangMs = HANG_MS * Math.max(1, r.load / os.cpus().length);
      rows.push(r);
      const dc = { ok: 0, off: 0, unknown: 0 }; for (const d of r.drift ?? []) dc[d.status]++;
      console.log(`    ${i + 1}回目：drift ok ${dc.ok}／off ${dc.off}／unknown ${dc.unknown}、${r.ms.toFixed(0)}ms、rAF 間隔 最大 ${r.maxGap?.toFixed(1)}ms／平均 ${r.meanGap?.toFixed(1)}ms（${r.frames}フレーム）、progress ${r.progress.length}通、loadavg(1分) ${load0.toFixed(2)}→${os.loadavg()[0].toFixed(2)}`);
    }
    for (const r of rows) {
      assert.equal(r.type, 'result', r.message);
      assert.deepEqual(r.detachedLengths, [0, 0], 'channels は transfer で空になる（送った側は手放す）');
      assert.ok(r.ms <= r.hangMs, `解析に ${r.ms.toFixed(0)}ms（1回ごとの上限 ${r.hangMs.toFixed(0)}ms）`);
      assert.ok(r.frames > 20, `解析中の rAF が ${r.frames} フレームしか回っていない`);
      assert.ok(r.maxGap <= MAX_FRAME_GAP_MS, `rAF の間隔の最大 ${r.maxGap.toFixed(1)}ms（上限 ${MAX_FRAME_GAP_MS}ms）`);
      // 結果の中身
      assert.equal(r.trackId, 't');
      assert.match(r.analyzer, /^.+\/\d+$/);
      assert.ok(Number(r.analyzer.split('/').pop()) >= 2, `analyzer の版 ${r.analyzer}`);
      // ずれ判定が結線されている：16拍ごとの配列。この曲はグリッドが正しいので off の区間はない。
      // 裏拍のハイハット（白色雑音）が広帯域ではキック（低い正弦波だけ）の約3倍強いが、低域の強いキックを拍に取る
      // （drift.md の規則 c'。以前は全区間が半拍＝約+244ms の off になっていた）
      assert.ok(Array.isArray(r.drift) && r.drift.length >= Math.floor(info.beats / 16), `drift ${r.drift?.length} 区間`);
      assert.ok(r.drift.every((d) => ['ok', 'off', 'unknown'].includes(d.status) && d.toBeat > d.fromBeat), 'drift の区間の形');
      const offs = r.drift.filter((d) => d.status === 'off');
      assert.deepEqual(offs, [], `off の区間がある：${offs.map((d) => `${d.fromBeat}-${d.toBeat}:${d.offsetMs?.toFixed(1)}`).join(' ')}`);
      assert.ok(r.drift.filter((d) => d.status === 'ok').length >= r.drift.length - 2, `ok ${r.drift.filter((d) => d.status === 'ok').length}／${r.drift.length} 区間`);
      assert.equal(r.pps, 100);
      assert.deepEqual(r.wfLen, [30000, 30000, 30000]);
      assert.ok(r.progress.length >= 15 && r.progress.every((v, k) => k === 0 || v > r.progress[k - 1]) && r.progress.at(-1) < 1, `progress ${r.progress.length}通`);
      assert.ok(r.progress.some((v) => v > 0.3 && v < 0.9), '帯域のあと、ずれ判定の間も progress が進む');
      // downbeatIndex 1 → 拍1から4拍ずつ。4拍そろう小節だけ
      assert.equal(r.bars.length, Math.floor((info.beats - 1) / 4));
      assert.deepEqual(r.bars.slice(0, 3).map((b) => b.bar), [0, 1, 2]);
      assert.ok(Math.abs(r.bars[0].startSec - (0.12 + 60 / 124)) < 1e-9);
      // キック（低）が主役でハイハット（高）が小さい曲：どの小節でも low が high より大きい。flux は拍があるので正
      for (const b of r.bars) { assert.ok(b.low > b.high, `bar ${b.bar}: low ${b.low} high ${b.high}`); assert.ok(b.flux > 0); assert.ok(b.rms > 0.05 && b.rms < 1); }
      assert.ok(r.wfMax[0] > 0.4 && r.wfMax[0] < 1.2, `低域の最大 ${r.wfMax[0]}`);
      assert.ok(r.wfMax[1] > 0.1 && r.wfMax[2] > 0.05, `中・高の最大 ${r.wfMax}`);
    }
    const best = Math.min(...rows.map((r) => r.ms)), worst = Math.max(...rows.map((r) => r.ms));
    console.log(`    波形＋小節＋ずれ判定の解析時間 ${best.toFixed(0)}〜${worst.toFixed(0)}ms（${TRIALS}回）、rAF 間隔の最大 ${Math.max(...rows.map((r) => r.maxGap)).toFixed(1)}ms`);
    const maxLoad = Math.max(...rows.map((r) => r.load));
    if (maxLoad <= os.cpus().length) assert.ok(best <= LIMIT_MS, `3回のうち最速でも ${best.toFixed(0)}ms（B4 の目標 ${LIMIT_MS}ms）`);
    else console.log(`    loadavg(1分) が最大 ${maxLoad.toFixed(2)}（${os.cpus().length} コア）と混んでいたので、10秒の判定はしない`);
    assert.deepEqual(errors, []);
  },

  '拍なしは bars が空で result、空のチャンネルは error': async (ctx) => {
    const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
    await page.evaluate(install);
    await page.evaluate(() => window.__w1.makeSong(20));
    const r = await page.evaluate(() => window.__w1.run({ useBeats: false, trackId: 'nb' }));
    assert.equal(r.type, 'result', r.message);
    assert.equal(r.trackId, 'nb');
    assert.deepEqual(r.bars, []);
    assert.equal(r.drift, null);
    assert.deepEqual(r.wfLen, [2000, 2000, 2000]);
    assert.ok(r.progress.at(-1) > 0.6 && r.progress.at(-1) < 1, `拍なしの progress の最後 ${r.progress.at(-1)}`);
    const bad = await page.evaluate(async () => {
      const w = new Worker('/src/analysis/worker.ts', { type: 'module' });
      const got = new Promise((resolve) => { w.onmessage = (e) => { if (e.data.type !== 'progress') resolve(e.data); }; });
      w.postMessage({ type: 'analyze', trackId: 'bad', sampleRate: 48000, channels: [], beats: null, downbeatIndex: 0 });
      const m = await got; w.terminate(); return m;
    });
    assert.equal(bad.type, 'error'); assert.equal(bad.trackId, 'bad'); assert.ok(bad.message);
    assert.deepEqual(errors, []);
  },

  'fx-drift 相当：Worker の結果の drift で、前半は ok（約0ms）、後半は off（約+120ms）': async (ctx) => {
    const m4a = path.join(FIX, 'fx-drift.m4a'), truthPath = path.join(FIX, 'fx-drift.truth.json');
    const useFixture = fs.existsSync(m4a) && fs.existsSync(truthPath);
    const { page, errors } = await ctx.open('/test/browser/fixtures/blank.html');
    await page.evaluate(install);
    let info, shiftBeat;
    if (useFixture) {
      const truth = JSON.parse(fs.readFileSync(truthPath, 'utf8'));
      info = await page.evaluate((b64, beats) => window.__w1.loadFixture(b64, beats), fs.readFileSync(m4a).toString('base64'), truth.tags.beatgrid.beats);
      shiftBeat = 64;
    } else {
      info = await page.evaluate(() => window.__w1.makeDriftSong());
      shiftBeat = 64; // 30秒 ÷ (60/128) = 64拍目
    }
    const r = await page.evaluate(() => window.__w1.run({ trackId: 'fxd', downbeatIndex: 0 }));
    console.log(`    ${useFixture ? 'fx-drift.m4a（Chrome でデコード）' : '合成（fx-drift 相当。試験曲が見つからない）'}：${info.samples} サンプル ${info.sr}Hz、拍 ${info.beats}、${r.ms.toFixed(0)}ms、` +
      (r.drift ?? []).map((s) => `${s.fromBeat}-${s.toBeat}:${s.status}${s.offsetMs == null ? '' : s.offsetMs.toFixed(1)}`).join(' '));
    assert.equal(r.type, 'result', r.message);
    assert.equal(r.trackId, 'fxd');
    assert.ok(Array.isArray(r.drift) && r.drift.length >= 4, `drift ${JSON.stringify(r.drift)}`);
    let nOk = 0, nOff = 0;
    for (const s of r.drift) {
      if (s.toBeat - s.fromBeat < 16) continue; // 終わりの短い区間は対象外
      if (s.toBeat <= shiftBeat) { assert.equal(s.status, 'ok', `${s.fromBeat}`); assert.ok(Math.abs(s.offsetMs) <= 5, `${s.fromBeat}: ${s.offsetMs}`); nOk++; }
      else { assert.equal(s.status, 'off', `${s.fromBeat}`); assert.ok(Math.abs(s.offsetMs - 120) <= 10, `${s.fromBeat}: ${s.offsetMs}`); nOff++; }
    }
    assert.ok(nOk >= 3 && nOff >= 1, `ok ${nOk} 区間、off ${nOff} 区間`);
    assert.ok(r.progress.every((v, k) => k === 0 || v > r.progress[k - 1]) && r.progress.at(-1) < 1);
    assert.deepEqual(errors, []);
  },
};
