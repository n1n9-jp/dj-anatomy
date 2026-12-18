// フェーダー、クロスフェーダー（等パワー）、Analyser。← spikes/latency/src/mixer.js
//
//   デッキ.output ─ channel.input ─ EQ ─(切り替え用ゲイン)─ チャンネルフェーダー ─┬─ クロスフェーダー ─┐
//                                                                                 └─ AnalyserNode      ├─ master ─ destination
//   （デッキごとに同じ形。A は cos、B は sin の等パワー）                               ─ クロスフェーダー ─┘
import type { Clock, DeckEngine, DeckId, EqKind, Mixer, MixerChannel } from '../types';
import { createEq, EQ_MAX_DB, EQ_MIN_DB, CROSSOVER_HIGH_HZ, CROSSOVER_LOW_HZ, type EqStage } from './eq';

/** EQ の位置 pos ∈ [-1, 1]（0＝素通し）→ アイソレーターの線形ゲイン。−1 で 0（完全に無音）、+1 で 2倍（+6dB） */
export function posToIsolatorGain(pos: number): number {
  return 1 + clampPos(pos);
}

/** EQ の位置 pos ∈ [-1, 1]（0＝素通し）→ EQ型の dB。−1 で −26dB、+1 で +6dB（0 の左右で傾きが違う） */
export function posToEqDb(pos: number): number {
  const p = clampPos(pos);
  return p < 0 ? -p * EQ_MIN_DB : p * EQ_MAX_DB;
}

function clampPos(pos: number): number {
  return Number.isFinite(pos) ? Math.min(1, Math.max(-1, pos)) : 0;
}
function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}

/** 等パワーのクロスフェーダー。x=0 で A だけ、1 で B だけ、0.5 で両方 −3.01dB */
export function crossfaderGains(x: number): { a: number; b: number } {
  const t = (clamp01(x) * Math.PI) / 2;
  return { a: Math.cos(t), b: Math.sin(t) };
}

/** 種類の切り替え：新しい EQ をこの時間だけ先に回してから（フィルタの状態を温める）… */
export const EQ_SWITCH_WARMUP_SEC = 0.05;
/** …この時間で線形にクロスフェードする（古い方 1→0、新しい方 0→1。音量は両方が同じ信号なので和が一定） */
export const EQ_SWITCH_FADE_SEC = 0.01;

/** 実時間の AudioContext で、フェード終了（t1）から ended が来なかったとき setTimeout で切り離すまでの猶予（ミリ秒） */
const EQ_REMOVE_FALLBACK_MS = 100;

function isRealtime(ctx: BaseAudioContext): boolean {
  return typeof OfflineAudioContext === 'undefined' || !(ctx instanceof OfflineAudioContext);
}

const BAND_TC = 0.01;       // EQ・フェーダーの値を動かす時定数（秒）
const CROSSFADER_TC = 0.02; // クロスフェーダー（spike と同じ）
const ANALYSER_FFT_SIZE = 2048;
const ANALYSER_SMOOTHING = 0.6;
/** Blackman 窓の w² の平均。Analyser の dB 値から RMS に戻すのに使う */
const BLACKMAN_MEAN_SQUARE = 0.3046;

function setTarget(ctx: BaseAudioContext, p: AudioParam, value: number, tc: number): void {
  p.cancelScheduledValues(ctx.currentTime);
  p.setTargetAtTime(value, ctx.currentTime, tc);
}

interface Slot { stage: EqStage; gain: GainNode }

/** テスト用：チャンネルにつながっている EQ の数と双二次フィルタの合計、切り離しのきっかけの内訳 */
export interface EqDebugStats {
  /** いま input につながっている EQ の数（切り替えの途中は 2、落ち着けば 1） */
  stages: number;
  /** その双二次フィルタの合計（LR8 の isolator 1つ＝18、EQ型＝3） */
  biquads: number;
  /** 切り替えの予約のうち、まだ古い EQ を切り離していないもの */
  pending: number;
  /** 古い EQ を切り離したきっかけ（ended＝ConstantSource の onended、timeout＝保険の setTimeout） */
  removedBy: { ended: number; timeout: number };
}
const debugStats = new WeakMap<MixerChannel, () => EqDebugStats>();
/** テスト用。公開の型（MixerChannel）は変えずに、EQ の切り離しを数える */
export function debugEqStats(channel: MixerChannel): EqDebugStats {
  const f = debugStats.get(channel);
  if (!f) throw new Error('not a channel made by createMixer');
  return f();
}

function createChannel(
  ctx: BaseAudioContext,
  order: 4 | 8,
  master: AudioNode,
  initialXfGain: number,
): { channel: MixerChannel; xf: GainNode } {
  const input = ctx.createGain();
  const fader = ctx.createGain();
  const xf = ctx.createGain();
  xf.gain.value = initialXfGain;
  const analyser = new AnalyserNode(ctx, { fftSize: ANALYSER_FFT_SIZE, smoothingTimeConstant: ANALYSER_SMOOTHING });
  fader.connect(xf).connect(master);
  fader.connect(analyser);

  let kind: EqKind = 'isolator';
  const pos: [number, number, number] = [0, 0, 0];
  let slots: Slot[] = [];
  let lastFadeEnd = 0;
  let pending = 0;
  const removedBy = { ended: 0, timeout: 0 };

  const toValue = (k: EqKind, p: number): number => (k === 'isolator' ? posToIsolatorGain(p) : posToEqDb(p));

  function addSlot(k: EqKind, gainValue: number): Slot {
    const stage = createEq(ctx, k, { order });
    for (const b of [0, 1, 2] as const) stage.setBand(b, toValue(k, pos[b]), 0);
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    input.connect(stage.input);
    stage.output.connect(gain).connect(fader);
    const slot = { stage, gain };
    slots.push(slot);
    return slot;
  }

  /** 古い EQ を切り離す。ended と setTimeout のどちらが先に来ても1回だけ動く */
  function removeSlot(slot: Slot, by: 'ended' | 'timeout'): void {
    if (!slots.includes(slot)) return;
    slots = slots.filter((s) => s !== slot);
    input.disconnect(slot.stage.input);
    slot.gain.disconnect();
    removedBy[by]++;
  }

  addSlot('isolator', 1);

  const bins = new Float32Array(analyser.frequencyBinCount);

  const channel: MixerChannel = {
    input,
    analyser,

    setEq(band, p) {
      pos[band] = clampPos(p);
      // 切り替え中は古い方・新しい方の両方に反映する（それぞれの単位に換算して）
      for (const s of slots) s.stage.setBand(band, toValue(s.stage.kind, pos[band]), BAND_TC);
    },

    /**
     * 作り直し＋クロスフェード。新しい EQ をゲイン0でつないで WARMUP の間そのまま回し（IIR の初期状態の
     * 立ち上がりを聞かせない）、そのあと FADE で古い方と入れ替える。無音の区間はできない。
     * 続けて呼ばれたときは、前の入れ替えが終わってから次を始める（前のフェードを途中で切らない）。
     */
    setEqKind(k) {
      const latest = slots[slots.length - 1];
      if (k === kind) return;
      kind = k;
      const t0 = Math.max(ctx.currentTime + EQ_SWITCH_WARMUP_SEC, lastFadeEnd);
      const t1 = t0 + EQ_SWITCH_FADE_SEC;
      lastFadeEnd = t1;
      const next = addSlot(k, 0);
      next.gain.gain.setValueAtTime(0, t0);
      next.gain.gain.linearRampToValueAtTime(1, t1);
      latest.gain.gain.setValueAtTime(1, t0);
      latest.gain.gain.linearRampToValueAtTime(0, t1);
      // t1 のあとで古い方を切り離す。音の時刻で動く ConstantSource の ended が本命
      // （setTimeout だと OfflineAudioContext の描画中に実時間でずれる）。
      pending++;
      const timer = ctx.createConstantSource();
      let done = false;
      const finish = (by: 'ended' | 'timeout') => {
        if (done) return;
        done = true;
        pending--;
        removeSlot(latest, by);
        try { timer.disconnect(); } catch { /* 未接続 */ }
      };
      timer.onended = () => finish('ended');
      timer.start(0);
      timer.stop(t1);
      // 保険：実時間の AudioContext では、ended が来ない・遅れる場合に備えて、t1 の少し後に setTimeout でも切り離す。
      // （OfflineAudioContext は描画が実時間と別なので使わない。そちらは ended だけが頼り）
      if (isRealtime(ctx)) {
        // 音の時刻がまだ t1 に届いていなければ（suspend 中や処理落ち）、切り離さずに待ち直す。
        const check = () => {
          if (done) return;
          if (ctx.currentTime >= t1) finish('timeout');
          else setTimeout(check, EQ_REMOVE_FALLBACK_MS);
        };
        setTimeout(check, Math.max(0, (t1 - ctx.currentTime) * 1000) + EQ_REMOVE_FALLBACK_MS);
      }
    },

    setFader(v) {
      setTarget(ctx, fader.gain, clamp01(v), BAND_TC);
    },

    /**
     * 受け渡しの帯3本（低 〜250Hz／中 250Hz〜2.5kHz／高 2.5kHz〜）の出力レベル。
     * 方法：チャンネルフェーダーの後ろの AnalyserNode の周波数データ（getFloatFrequencyData、dB）を
     * 線形の振幅に戻し、ビンの周波数で3つの帯に分けて、パワーの和から RMS に直す
     * （Blackman 窓の w² の平均 0.3046 で補正。フルスケールの正弦波が 0.707）。
     * EQ とフェーダーを通した後なので、絞った帯域は小さく、フェーダーを下げれば全体が小さくなる。
     * Analyser の smoothingTimeConstant（0.6）の平滑化が、呼ぶたびに1歩進む（毎フレーム呼ぶ前提。
     * 呼び始めの数回は小さめに出る：1回目は 0.4 倍）。
     * クロスフェーダーは掛かっていない（A と B を同じ尺度で重ねて見るため）。
     */
    bandLevels() {
      analyser.getFloatFrequencyData(bins);
      const binHz = ctx.sampleRate / analyser.fftSize;
      const sum: [number, number, number] = [0, 0, 0];
      for (let k = 1; k < bins.length; k++) {
        const f = k * binHz;
        const amp = Math.pow(10, bins[k] / 20);
        const band = f < CROSSOVER_LOW_HZ ? 0 : f < CROSSOVER_HIGH_HZ ? 1 : 2;
        sum[band] += amp * amp;
      }
      const toRms = (s: number) => Math.sqrt(s / (BLACKMAN_MEAN_SQUARE / 2));
      return [toRms(sum[0]), toRms(sum[1]), toRms(sum[2])];
    },
  };

  debugStats.set(channel, () => ({
    stages: slots.length,
    biquads: slots.reduce((n, s) => n + s.stage.biquadCount, 0),
    pending,
    removedBy: { ...removedBy },
  }));

  return { channel, xf };
}

/**
 * 2デッキのミキサー。デッキごとに EQ → チャンネルフェーダー → クロスフェーダー → master → destination。
 * master の既定ゲインは 0.5（2デッキの和でクリップしないための余裕。spike と同じ）。
 * クロスフェーダーの初期位置は 0.5（真ん中。両方 −3dB）。
 */
export function createMixer(
  clock: Clock,
  decks: Record<DeckId, Pick<DeckEngine, 'output'>>,
  opts: { order: 4 | 8 } = { order: 8 },
): Mixer {
  const ctx = clock.ctx;
  const master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  const x0 = crossfaderGains(0.5);
  const a = createChannel(ctx, opts.order, master, x0.a);
  const b = createChannel(ctx, opts.order, master, x0.b);
  decks.A.output.connect(a.channel.input);
  decks.B.output.connect(b.channel.input);

  return {
    channels: { A: a.channel, B: b.channel },
    master,
    setCrossfader(x) {
      const g = crossfaderGains(x);
      setTarget(ctx, a.xf.gain, g.a, CROSSFADER_TC);
      setTarget(ctx, b.xf.gain, g.b, CROSSFADER_TC);
    },
  };
}
