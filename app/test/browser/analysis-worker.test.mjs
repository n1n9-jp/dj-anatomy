// 解析 Worker（src/analysis/worker.ts）を実際の Worker として動かす。W-1。
//   ・5分の合成曲（ステレオ48kHz）を Worker に transfer → 解析が10秒以内（B4）
//   ・解析中にメインスレッドの rAF の間隔の最大が50ms以下
// 時間は3回測って全部を出す。同じマシンで他の Chrome が動いていると遅くなるので、負荷（loadavg）と環境も出す。
// 配信は dev サーバー前提（Worker を /src/analysis/worker.ts から直接作る）。
import assert from 'node:assert/strict';
import os from 'node:os';

export const timeout = 240000;

const LIMIT_MS = 10000;
const MAX_FRAME_GAP_MS = 50;
const TRIALS = 3;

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
    /** 曲のコピーを transfer で Worker に渡し、結果・時間・rAF の間隔を返す */
    async run({ useBeats = true, trackId = 't' } = {}) {
      const song = window.__w1.song;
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
        worker.postMessage({ type: 'analyze', trackId, sampleRate: SR, channels, beats, downbeatIndex: 1 }, channels.map((c) => c.buffer));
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
      rows.push(r);
      console.log(`    ${i + 1}回目：${r.ms.toFixed(0)}ms、rAF 間隔 最大 ${r.maxGap?.toFixed(1)}ms／平均 ${r.meanGap?.toFixed(1)}ms（${r.frames}フレーム）、progress ${r.progress.length}通、loadavg(1分) ${load0.toFixed(2)}→${os.loadavg()[0].toFixed(2)}`);
    }
    for (const r of rows) {
      assert.equal(r.type, 'result', r.message);
      assert.deepEqual(r.detachedLengths, [0, 0], 'channels は transfer で空になる（送った側は手放す）');
      assert.ok(r.ms <= LIMIT_MS, `解析に ${r.ms.toFixed(0)}ms（上限 ${LIMIT_MS}ms）`);
      assert.ok(r.frames > 20, `解析中の rAF が ${r.frames} フレームしか回っていない`);
      assert.ok(r.maxGap <= MAX_FRAME_GAP_MS, `rAF の間隔の最大 ${r.maxGap.toFixed(1)}ms（上限 ${MAX_FRAME_GAP_MS}ms）`);
      // 結果の中身
      assert.equal(r.trackId, 't');
      assert.match(r.analyzer, /^.+\/\d+$/);
      assert.equal(r.drift, null);
      assert.equal(r.pps, 100);
      assert.deepEqual(r.wfLen, [30000, 30000, 30000]);
      assert.ok(r.progress.length >= 3 && r.progress.every((v, k) => k === 0 || v > r.progress[k - 1]) && r.progress.at(-1) < 1);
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
    console.log(`    解析時間 ${best.toFixed(0)}〜${worst.toFixed(0)}ms（${TRIALS}回）、rAF 間隔の最大 ${Math.max(...rows.map((r) => r.maxGap)).toFixed(1)}ms`);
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
    assert.deepEqual(r.wfLen, [2000, 2000, 2000]);
    const bad = await page.evaluate(async () => {
      const w = new Worker('/src/analysis/worker.ts', { type: 'module' });
      const got = new Promise((resolve) => { w.onmessage = (e) => { if (e.data.type !== 'progress') resolve(e.data); }; });
      w.postMessage({ type: 'analyze', trackId: 'bad', sampleRate: 48000, channels: [], beats: null, downbeatIndex: 0 });
      const m = await got; w.terminate(); return m;
    });
    assert.equal(bad.type, 'error'); assert.equal(bad.trackId, 'bad'); assert.ok(bad.message);
    assert.deepEqual(errors, []);
  },
};
