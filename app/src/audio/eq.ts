// アイソレーター（LR8／LR4）と EQ型。← spikes/latency/src/eq.js（E3 で測った実装）から、
// 測定用の関数（getFrequencyResponse・FFT・measureImpulse など）を除いて移した。
// 検証結果は docs/spikes/eq.md。
//
// 帯域の値は「そのフィルタの本来の単位」で受け取る（換算は mixer.ts の責任）：
//   isolator … 線形ゲイン（0〜2）  eq … dB（EQ_MIN_DB〜EQ_MAX_DB）
import type { EqKind } from '../types';

export interface EqStage {
  readonly kind: EqKind;
  readonly input: AudioNode;
  readonly output: AudioNode;
  /** band 0=低 1=中 2=高。isolator は線形ゲイン、eq は dB。tc 秒の指数でなめらかに動かす（0 なら即時）。 */
  setBand(band: 0 | 1 | 2, value: number, tc?: number): void;
  /** 双二次フィルタの数（LR4＝9、LR8＝18、EQ型＝3） */
  readonly biquadCount: number;
}

export const CROSSOVER_LOW_HZ = 250;
export const CROSSOVER_HIGH_HZ = 2500;
export const EQ_MIN_DB = -26;
export const EQ_MAX_DB = 6;
/** 値を動かすときの既定の時定数（秒）。ジッパーノイズを避ける */
export const DEFAULT_BAND_TC = 0.01;

const linToDb = (lin: number): number => 20 * Math.log10(lin);

// Butterworth 各2次セクションの Q（線形）。
// LR4 = Butterworth 2次(Q=1/√2) を2段、LR8 = Butterworth 4次(Q=0.5412, 1.3066) を2段。
const BW_Q_2ND = [Math.SQRT1_2];
const BW_Q_4TH = [0.5411961001461969, 1.3065629648763766];

/** LP／HP の各セクションの Q（線形） */
function lrSections(order: 4 | 8): number[] {
  const bw = order === 8 ? BW_Q_4TH : BW_Q_2ND;
  return [...bw, ...bw];
}
/** 足し戻しの位相補正（オールパス）の各セクションの Q（線形） */
function allpassSections(order: 4 | 8): number[] {
  return order === 8 ? BW_Q_4TH : BW_Q_2ND;
}

/**
 * BiquadFilterNode を作る。
 * 重要：Web Audio の lowpass／highpass の Q は「dB」で、線形Q = 10^(Q/20)。
 * （allpass・peaking の Q は線形。）Butterworth の線形Q=0.7071 は Q = 20·log10(1/√2) ≒ −3.0103 と書く。
 * 0.7071 をそのまま入れると共振で +7.5dB の山ができる（docs/spikes/eq.md 2.2）。
 */
function biquad(ctx: BaseAudioContext, type: BiquadFilterType, freq: number, qLin: number): BiquadFilterNode {
  const n = ctx.createBiquadFilter();
  n.type = type;
  n.frequency.value = freq;
  n.Q.value = type === 'lowpass' || type === 'highpass' ? linToDb(qLin) : qLin;
  return n;
}

function chain(nodes: AudioNode[]): void {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
}

function setParam(ctx: BaseAudioContext, p: AudioParam, value: number, tc: number): void {
  p.cancelScheduledValues(ctx.currentTime);
  if (tc > 0) p.setTargetAtTime(value, ctx.currentTime, tc);
  else p.setValueAtTime(value, ctx.currentTime);
}

// ---------------------------------------------------------------
// アイソレーター型
//   in ─ LP1 ─ AP2(補正) ─ gLow ──────────────┐
//   in ─ HP1 ─┬─ LP2 ─ gMid ──────────────────┼→ out
//             └─ HP2 ─ gHigh ─────────────────┘
// 合計 = AP2·LP1 + HP1·(LP2+HP2) = AP2·(LP1+HP1) = AP1·AP2（振幅は平坦、位相のみ回る）

export function createIsolator(
  ctx: BaseAudioContext,
  opts: { order?: 4 | 8; f1?: number; f2?: number; gains?: [number, number, number] } = {},
): EqStage {
  const { order = 8, f1 = CROSSOVER_LOW_HZ, f2 = CROSSOVER_HIGH_HZ } = opts;
  const gains = opts.gains ?? [1, 1, 1];
  const secs = lrSections(order);
  const apSecs = allpassSections(order);
  const make = (type: BiquadFilterType, f: number, qs: number[]) => qs.map((q) => biquad(ctx, type, f, q));

  const input = ctx.createGain();
  const output = ctx.createGain();
  const lp1 = make('lowpass', f1, secs);
  const ap2 = make('allpass', f2, apSecs);
  const hp1 = make('highpass', f1, secs);
  const lp2 = make('lowpass', f2, secs);
  const hp2 = make('highpass', f2, secs);
  const g = [ctx.createGain(), ctx.createGain(), ctx.createGain()];
  g.forEach((n, i) => { n.gain.value = gains[i]; });

  chain(lp1); chain(ap2); chain(hp1); chain(lp2); chain(hp2);
  // 低域
  input.connect(lp1[0]);
  lp1[lp1.length - 1].connect(ap2[0]);
  ap2[ap2.length - 1].connect(g[0]);
  // 中・高域
  input.connect(hp1[0]);
  hp1[hp1.length - 1].connect(lp2[0]);
  hp1[hp1.length - 1].connect(hp2[0]);
  lp2[lp2.length - 1].connect(g[1]);
  hp2[hp2.length - 1].connect(g[2]);
  g.forEach((n) => n.connect(output));

  return {
    kind: 'isolator',
    input,
    output,
    biquadCount: lp1.length + ap2.length + hp1.length + lp2.length + hp2.length,
    setBand(band, value, tc = DEFAULT_BAND_TC) { setParam(ctx, g[band].gain, value, tc); },
  };
}

// ---------------------------------------------------------------
// EQ型：lowshelf(f1) → peaking(√(f1·f2)) → highshelf(f2)。各帯域 −26〜+6 dB。

/** 中域ピーキングの Q：帯域幅 N = log2(f2/f1) オクターブから Q = 2^(N/2) / (2^N − 1)（仮置き、聴感は未確認） */
export function peakingQ(f1: number, f2: number): number {
  const N = Math.log2(f2 / f1);
  return Math.pow(2, N / 2) / (Math.pow(2, N) - 1);
}

export function createShelfEq(
  ctx: BaseAudioContext,
  opts: { f1?: number; f2?: number; gainsDb?: [number, number, number] } = {},
): EqStage {
  const { f1 = CROSSOVER_LOW_HZ, f2 = CROSSOVER_HIGH_HZ } = opts;
  const gainsDb = opts.gainsDb ?? [0, 0, 0];
  const input = ctx.createGain();
  const output = ctx.createGain();
  const lo = ctx.createBiquadFilter();
  lo.type = 'lowshelf'; lo.frequency.value = f1; lo.gain.value = gainsDb[0];
  const mid = ctx.createBiquadFilter();
  mid.type = 'peaking'; mid.frequency.value = Math.sqrt(f1 * f2); mid.Q.value = peakingQ(f1, f2); mid.gain.value = gainsDb[1];
  const hi = ctx.createBiquadFilter();
  hi.type = 'highshelf'; hi.frequency.value = f2; hi.gain.value = gainsDb[2];
  input.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(output);
  const nodes = [lo, mid, hi];
  return {
    kind: 'eq',
    input,
    output,
    biquadCount: 3,
    setBand(band, value, tc = DEFAULT_BAND_TC) { setParam(ctx, nodes[band].gain, value, tc); },
  };
}

/** 種類に応じて作る。order は isolator のときだけ使う（既定 LR8） */
export function createEq(ctx: BaseAudioContext, kind: EqKind, opts?: { order?: 4 | 8 }): EqStage {
  return kind === 'isolator' ? createIsolator(ctx, { order: opts?.order ?? 8 }) : createShelfEq(ctx);
}
