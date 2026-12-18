// 2デッキのミキサー：デッキ（signalsmith-stretch）→ アイソレーター型EQ（spikes/eq の実装）→ チャンネルフェーダー
//   → クロスフェーダー → マスター → 出力。AnalyserNode はデッキごとに、チャンネルフェーダーの後ろに置く。
import { createIsolator } from './eq.js';

/**
 * @param {BaseAudioContext} ctx
 * @param {AudioNode[]} sources デッキの出力ノード（2つ）
 * @param {{order?:4|8|0, analyser?:boolean, fftSize?:number, master?:number}} opt order=0 で EQ なし
 */
export function createMixer(ctx, sources, { order = 8, analyser = true, fftSize = 2048, master = 0.5, dest = ctx.destination } = {}) {
  const out = new GainNode(ctx, { gain: master });
  out.connect(dest);
  const channels = sources.map((src) => {
    let tail = src;
    let eq = null;
    if (order) {
      eq = createIsolator(ctx, { order, f1: 250, f2: 2500 });
      src.connect(eq.input);
      tail = eq.output;
    }
    const fader = new GainNode(ctx, { gain: 1 });
    const xf = new GainNode(ctx, { gain: 1 });
    tail.connect(fader).connect(xf).connect(out);
    let an = null;
    if (analyser) {
      an = new AnalyserNode(ctx, { fftSize, smoothingTimeConstant: 0.6 });
      fader.connect(an);
    }
    return { eq, fader, xf, analyser: an };
  });
  return {
    out,
    channels,
    biquadsPerChannel: channels[0].eq ? channels[0].eq.biquadCount : 0,
    /** クロスフェーダー（0＝A、1＝B）。等パワーの曲線 */
    setCrossfader(x, when = ctx.currentTime, tc = 0.02) {
      const a = Math.cos((x * Math.PI) / 2), b = Math.sin((x * Math.PI) / 2);
      channels[0].xf.gain.setTargetAtTime(a, when, tc);
      channels[1].xf.gain.setTargetAtTime(b, when, tc);
    },
  };
}
