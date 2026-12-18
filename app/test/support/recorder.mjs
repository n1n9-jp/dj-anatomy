// spikes/latency/src/recorder.js から写した。
// 実時間の AudioContext で、ノードの出力（ステレオ）を AudioWorklet で録る（spikes/keylock/src/recorder.js をステレオにした）
// 録った値は AudioContext のフレーム番号で並べる。スピーカーから出る時刻ではない（出力機器の遅延は含まない）。

const CODE = `
class Rec2 extends AudioWorkletProcessor {
  constructor() { super(); this.L = new Float32Array(4096); this.R = new Float32Array(4096); this.n = 0; this.start = -1; }
  process(inputs) {
    const inp = inputs[0] || [];
    const l = inp[0], r = inp[1] || inp[0];
    if (this.start < 0) this.start = currentFrame;
    if (l) { this.L.set(l, this.n); this.R.set(r, this.n); } else { this.L.fill(0, this.n, this.n + 128); this.R.fill(0, this.n, this.n + 128); }
    this.n += 128;
    if (this.n >= 4096) {
      this.port.postMessage({ frame: this.start, L: this.L, R: this.R }, [this.L.buffer, this.R.buffer]);
      this.L = new Float32Array(4096); this.R = new Float32Array(4096); this.n = 0; this.start = -1;
    }
    return true;
  }
}
registerProcessor('rec2', Rec2);
`;

export async function createRecorder(ctx, maxSec) {
  const url = URL.createObjectURL(new Blob([CODE], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url);
  const node = new AudioWorkletNode(ctx, 'rec2', {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
    channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'discrete',
  });
  const total = Math.ceil(maxSec * ctx.sampleRate);
  const rec = { node, L: new Float32Array(total), R: new Float32Array(total), firstFrame: -1, lastFrame: -1, chunks: 0 };
  node.port.onmessage = (e) => {
    const { frame, L, R } = e.data;
    if (rec.firstFrame < 0) rec.firstFrame = frame;
    const off = frame - rec.firstFrame;
    if (off + L.length <= total) { rec.L.set(L, off); rec.R.set(R, off); }
    rec.lastFrame = frame + L.length;
    rec.chunks++;
  };
  const mute = new GainNode(ctx, { gain: 0 });
  node.connect(mute).connect(ctx.destination);
  return rec;
}
