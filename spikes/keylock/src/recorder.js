// 実時間の AudioContext で、ノードの出力を AudioWorklet で録る（K2・K4 用）
// 録った値は AudioContext のフレーム番号で並べる。スピーカーから出る時刻ではない（出力遅延は含まない）。

const CODE = `
class Rec extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(4096); this.n = 0; this.start = -1; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    const len = 128;
    if (this.start < 0) this.start = currentFrame;
    if (ch) this.buf.set(ch, this.n); else this.buf.fill(0, this.n, this.n + len);
    this.n += len;
    if (this.n >= this.buf.length) {
      this.port.postMessage({ frame: this.start, data: this.buf }, [this.buf.buffer]);
      this.buf = new Float32Array(4096); this.n = 0; this.start = -1;
    }
    return true;
  }
}
registerProcessor('rec', Rec);
`;

export async function createRecorder(ctx, maxSec) {
  const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url);
  const node = new AudioWorkletNode(ctx, 'rec', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
  const total = Math.ceil(maxSec * ctx.sampleRate);
  const rec = { node, data: new Float32Array(total), firstFrame: -1, lastFrame: -1, chunks: 0 };
  node.port.onmessage = (e) => {
    const { frame, data } = e.data;
    if (rec.firstFrame < 0) rec.firstFrame = frame;
    const off = frame - rec.firstFrame;
    if (off + data.length <= total) rec.data.set(data, off);
    rec.lastFrame = frame + data.length;
    rec.chunks++;
  };
  // 録音ノードを動かすため、無音にして出力へつなぐ
  const mute = new GainNode(ctx, { gain: 0 });
  node.connect(mute).connect(ctx.destination);
  return rec;
}
