// test/support/recorder.mjs（AudioContext の出力を AudioWorklet で録る補助）の確認。
// 録音側で 128 フレームの量子が飛んでも、あとの量子が正しい位置に入ること（以前は 約2.7ms 早く記録された）。
//   1) Node の中で、worklet のコードを currentFrame などを差し替えて動かし、量子を実際に飛ばして並びを確かめる（決定的）
//   2) 実時間の AudioContext で、フレーム番号から値が決まる信号を録り、simulateSkip で1量子逃させて位置を確かめる
import assert from 'node:assert/strict';
import { RECORDER_CODE, QUANTUM, CHUNK } from '../support/recorder.mjs';

const BLANK = '/test/support/blank.html';
export const timeout = 60000;

/** フレーム f から始まる量子の、i 番目のサンプルの値。どのフレームでも 0 にならない（0 は「飛んだ」と区別するため） */
const sig = (frame) => Math.fround(0.25 + (frame % 1000) / 2000);

// ---------------------------------------------------------------
// 1) Node の中で worklet のコードを動かす

function loadProcessor() {
  const posted = [];
  let Proc = null;
  const g = globalThis;
  const saved = { AudioWorkletProcessor: g.AudioWorkletProcessor, registerProcessor: g.registerProcessor, currentFrame: g.currentFrame };
  g.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: (m) => posted.push(m), onmessage: null }; } };
  g.registerProcessor = (_name, cls) => { Proc = cls; };
  new Function(RECORDER_CODE)();   // currentFrame は process を呼ぶたびに差し替える
  const restore = () => { for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete g[k]; else g[k] = v; } };
  const proc = new Proc();
  /** frame の量子を process に渡す（値は sig(frame + i)）。skipped なら呼ばない＝量子が飛ぶ */
  const call = (frame) => {
    g.currentFrame = frame;
    const l = Float32Array.from({ length: QUANTUM }, (_, i) => sig(frame + i));
    proc.process([[l, l.slice()]], [[]]);
  };
  return { proc, posted, call, restore };
}

/** worklet から届いたメッセージを、recorder.mjs の main 側と同じ置き方で並べる */
function assemble(posted, total) {
  const L = new Float32Array(total);
  let first = -1; const gaps = [];
  for (const m of posted) {
    if (m.flushed) continue;
    if (first < 0) first = m.frame;
    L.set(m.L.subarray(0, Math.min(m.L.length, total - (m.frame - first))), m.frame - first);
    gaps.push(...m.gaps);
  }
  return { L, first, gaps };
}

export const tests = {
  '量子が1つ飛んでも、あとの量子は正しい位置に入る（worklet のコードを直接動かす）': () => {
    const t = loadProcessor();
    try {
      const base = 128 * 1000;               // 録りはじめの currentFrame
      const skipAt = 10;                      // 10 番目の量子を飛ばす
      const nQ = 2 * CHUNK / QUANTUM + 5;     // かたまりを2つ超える
      for (let q = 0; q < nQ; q++) if (q !== skipAt) t.call(base + q * QUANTUM);
      t.proc.port.onmessage({ data: { flush: 1 } });

      const { L, first, gaps } = assemble(t.posted, nQ * QUANTUM);
      assert.equal(first, base);
      assert.deepEqual(gaps, [{ at: base + skipAt * QUANTUM, quanta: 1 }]);
      for (let q = 0; q < nQ; q++) {
        const want = q === skipAt ? 0 : sig(base + q * QUANTUM);
        // 量子の先頭と末尾（位置がずれていれば、ここがずれる）
        assert.equal(L[q * QUANTUM], want, `量子 ${q} の先頭`);
        if (q !== skipAt) assert.equal(L[q * QUANTUM + QUANTUM - 1], sig(base + q * QUANTUM + QUANTUM - 1), `量子 ${q} の末尾`);
      }
      // 飛んだ量子は全部 0（詰められていない）
      assert.ok(L.subarray(skipAt * QUANTUM, (skipAt + 1) * QUANTUM).every((v) => v === 0));
    } finally { t.restore(); }
  },

  '複数の量子とかたまり全体が飛んでも位置が保たれ、飛びの数に入る': () => {
    const t = loadProcessor();
    try {
      const base = 0;
      const nQ = 4 * CHUNK / QUANTUM;
      const skip = new Set([3, 4, 5, ...Array.from({ length: CHUNK / QUANTUM }, (_, i) => CHUNK / QUANTUM + i)]);   // 3〜5 番と、2つ目のかたまりまるごと
      for (let q = 0; q < nQ; q++) if (!skip.has(q)) t.call(base + q * QUANTUM);
      t.proc.port.onmessage({ data: { flush: 1 } });
      const { L, gaps } = assemble(t.posted, nQ * QUANTUM);
      assert.deepEqual(gaps.map((g) => [g.at / QUANTUM, g.quanta]), [[3, 3], [CHUNK / QUANTUM, CHUNK / QUANTUM]]);
      for (let q = 0; q < nQ; q++) assert.equal(L[q * QUANTUM + 7], skip.has(q) ? 0 : sig(base + q * QUANTUM + 7), `量子 ${q}`);
    } finally { t.restore(); }
  },

  // ---------------------------------------------------------------
  // 2) 実時間の AudioContext

  '実時間の AudioContext：simulateSkip で1量子逃しても、録った値がフレーム番号どおりに並ぶ': async (ctx) => {
    const { page, errors } = await ctx.open(BLANK);
    try {
      const r = await page.evaluate(async () => {
        const { createRecorder } = await import('/test/support/recorder.mjs');
        const actx = new AudioContext();
        await actx.resume();
        // フレーム番号から値が決まる信号を出す worklet
        const src = `class FS extends AudioWorkletProcessor {
          process(_i, o) { for (const ch of o[0]) for (let i = 0; i < ch.length; i++) ch[i] = 0.25 + ((currentFrame + i) % 1000) / 2000; return true; }
        } registerProcessor('framesig', FS);`;
        await actx.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        const rec = await createRecorder(actx, 3);
        const node = new AudioWorkletNode(actx, 'framesig', { numberOfInputs: 0, outputChannelCount: [2] });
        node.connect(rec.node);
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        await wait(600);
        rec.simulateSkip(1);
        await wait(900);
        await rec.flush();
        const n = rec.lastFrame - rec.firstFrame;
        const sampleRate = actx.sampleRate;
        // 量子ごとに、値が sig どおりか 0（飛んだ）かを数える
        const bad = []; let zero = 0, ok = 0;
        for (let q = 0; q < Math.floor(n / 128); q++) {
          const f = rec.firstFrame + q * 128;
          const skipped = rec.isSkipped(f);
          for (const i of [0, 1, 63, 127]) {
            const want = skipped ? 0 : Math.fround(0.25 + ((f + i) % 1000) / 2000);
            if (rec.L[q * 128 + i] !== want || rec.R[q * 128 + i] !== want) { bad.push({ q, i, got: rec.L[q * 128 + i], want, skipped }); break; }
          }
          if (skipped) zero++; else ok++;
        }
        await actx.close();
        return { n, sampleRate, gaps: rec.gaps, skipped: rec.skipped, chunks: rec.chunks, bad: bad.slice(0, 5), nBad: bad.length, zero, ok, first: rec.firstFrame };
      });
      assert.deepEqual(errors, []);
      console.log(`    ${r.n} frames、chunks ${r.chunks}、飛び ${JSON.stringify(r.gaps)}（量子 ${r.ok} 個は一致、${r.zero} 個は無音）`);
      assert.ok(r.n > 0.8 * r.sampleRate, `録れたのが短すぎる: ${r.n}`);
      assert.ok(r.skipped >= 1 && r.gaps.length >= 1, '飛んだ量子が数えられていない');
      assert.equal(r.zero, r.skipped, '無音の量子の数と skipped が合わない');
      assert.equal(r.nBad, 0, `位置がずれた量子: ${JSON.stringify(r.bad)}`);
    } finally { await page.close(); }
  },
};
