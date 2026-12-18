// spikes/latency/src/recorder.js から写した。
// 実時間の AudioContext で、ノードの出力（ステレオ）を AudioWorklet で録る（spikes/keylock/src/recorder.js をステレオにした）
// 録った値は AudioContext のフレーム番号で並べる。スピーカーから出る時刻ではない（出力機器の遅延は含まない）。
//
// 1量子（128フレーム）ごとに、その量子の currentFrame の位置へ書く。
//   以前は 4096 フレームのかたまりの先頭にだけ frame を付けて中身を詰めて書いていたので、かたまりの途中で
//   process() が1回飛ぶと、以後が 128 フレーム（約 2.7ms）早く記録された。いまは飛んだ量子は 0（無音）のまま残り、
//   後ろの量子は正しい位置に入る。飛びは rec.gaps / rec.skipped に残るので、テストで「録音が欠けていない」ことを確かめられる。

export const QUANTUM = 128;
export const CHUNK = 4096;   // 何フレームごとにメインスレッドへ送るか（QUANTUM の整数倍）

// AudioWorkletGlobalScope の中で動く。test/browser/recorder.test.mjs は、この文字列を Node で currentFrame などを差し替えて動かし、
// 量子を実際に飛ばして位置を確かめる。
export const RECORDER_CODE = `
const Q = ${QUANTUM}, CH = ${CHUNK};
class Rec2 extends AudioWorkletProcessor {
  constructor() {
    super();
    this.origin = -1;       // 最初に process が呼ばれたときの currentFrame
    this.idx = -1;          // いま書いているかたまりの番号（origin から CH フレームごと）
    this.L = null; this.R = null;
    this.end = 0;           // いちばん最後に書いた量子の終わり（絶対フレーム）
    this.last = -1;         // 直前に process が呼ばれたときの currentFrame
    this.gaps = [];         // まだ送っていない飛び
    this.skipNext = 0;      // テスト用：次の n 回の process を「呼ばれなかった」ことにする
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.skip) this.skipNext += m.skip;
      if (m.flush) { this.send(false); this.port.postMessage({ flushed: m.flush }); }
    };
  }
  send(final) {
    if (this.idx < 0) return;
    const msg = { frame: this.origin + this.idx * CH, end: this.end, gaps: this.gaps };
    this.gaps = [];
    if (final) {
      msg.L = this.L; msg.R = this.R;
      this.port.postMessage(msg, [this.L.buffer, this.R.buffer]);
    } else {
      // 途中の書き出し：まだ書き続けるので、写しを送る（あとで同じかたまりの全体が届いて上書きする）
      msg.L = this.L.slice(); msg.R = this.R.slice();
      this.port.postMessage(msg, [msg.L.buffer, msg.R.buffer]);
    }
  }
  process(inputs) {
    if (this.skipNext > 0) { this.skipNext--; return true; }
    const f = currentFrame;
    if (this.origin < 0) this.origin = f;
    if (this.last >= 0 && f !== this.last + Q) {
      this.gaps.push({ at: this.last + Q, quanta: Math.round((f - this.last) / Q) - 1 });
    }
    this.last = f;
    const rel = f - this.origin;
    const idx = Math.floor(rel / CH);
    if (idx !== this.idx) {
      this.send(true);
      this.idx = idx; this.L = new Float32Array(CH); this.R = new Float32Array(CH);
    }
    const off = rel - idx * CH;
    const inp = inputs[0] || [];
    const l = inp[0], r = inp[1] || inp[0];
    if (l) { this.L.set(l, off); this.R.set(r, off); }   // 入力が無いときは 0 のまま
    this.end = f + Q;
    return true;
  }
}
registerProcessor('rec2', Rec2);
`;

/**
 * ctx の出力に差し込んで録る。maxSec 秒ぶんの Float32Array（L、R）を持つ。
 * 戻り値 rec：
 *   L, R          録った値。添字 0 が firstFrame。飛んだ量子は 0 のまま
 *   firstFrame    最初の量子の currentFrame（まだ届いていなければ -1）
 *   lastFrame     届いたぶんの最後の量子の終わり（絶対フレーム）
 *   chunks        受け取ったかたまりの数（flush の途中書き出しも数える）
 *   gaps          process が呼ばれなかった量子の連なり [{ at（絶対フレーム）, offset（L の添字）, quanta }]
 *   skipped       飛んだ量子の合計
 *   flush()       まだ送っていない途中のかたまりと飛びを送らせる。届くまで待つ Promise
 *   simulateSkip(n)   テスト用：次の n 量子を録音側が逃したことにする
 *   isSkipped(frame)  その絶対フレームが飛んだ量子に入っているか
 */
export async function createRecorder(ctx, maxSec) {
  const url = URL.createObjectURL(new Blob([RECORDER_CODE], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url);
  const node = new AudioWorkletNode(ctx, 'rec2', {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
    channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'discrete',
  });
  const total = Math.ceil(maxSec * ctx.sampleRate);
  const rec = {
    node, L: new Float32Array(total), R: new Float32Array(total),
    firstFrame: -1, lastFrame: -1, chunks: 0, gaps: [], skipped: 0,
    simulateSkip: (n = 1) => node.port.postMessage({ skip: n }),
    isSkipped: (frame) => rec.gaps.some((g) => frame >= g.at && frame < g.at + g.quanta * QUANTUM),
  };
  let flushId = 0;
  const waiting = new Map();
  node.port.onmessage = (e) => {
    if (e.data.flushed) { waiting.get(e.data.flushed)?.(); waiting.delete(e.data.flushed); return; }
    const { frame, end, L, R, gaps } = e.data;
    if (rec.firstFrame < 0) rec.firstFrame = frame;   // 最初に届くのは番号 0 のかたまり
    const off = frame - rec.firstFrame;
    // 範囲に収まる量子だけ書く（maxSec を超えたぶんは捨てる）
    const n = Math.max(0, Math.min(L.length, total - off));
    if (n > 0) { rec.L.set(L.subarray(0, n), off); rec.R.set(R.subarray(0, n), off); }
    rec.lastFrame = Math.max(rec.lastFrame, end);
    for (const g of gaps) { rec.gaps.push({ at: g.at, offset: g.at - rec.firstFrame, quanta: g.quanta }); rec.skipped += g.quanta; }
    rec.chunks++;
  };
  rec.flush = () => new Promise((res) => { const id = ++flushId; waiting.set(id, res); node.port.postMessage({ flush: id }); });
  const mute = new GainNode(ctx, { gain: 0 });
  node.connect(mute).connect(ctx.destination);
  return rec;
}
