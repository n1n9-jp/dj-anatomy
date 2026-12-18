// signalsmith-stretch に再生を任せるデッキ（設計書5.2 案A）の最小ラッパー
import SignalsmithStretch from 'signalsmith-stretch';

/** キーロックの状態と速度から、渡す semitones を決める */
export function semitonesFor(rate, keylock) {
  return keylock ? 0 : 12 * Math.log2(rate);
}

export class Deck {
  static async create(ctx, audioBuffer, { channels = audioBuffer.numberOfChannels } = {}) {
    // numberOfInputs は 1 にしておく（つながない）。0 にすると、停止中の処理で inputs が undefined になり
    // worklet が例外で止まって無音になる（signalsmith-stretch 1.3.2 で確認）
    const node = await SignalsmithStretch(ctx, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [channels],
    });
    const chans = [];
    for (let c = 0; c < channels; c++) {
      // 複製して転送する（AudioBuffer 側のデータは波形表示用にそのまま残す）
      chans.push(audioBuffer.getChannelData(c % audioBuffer.numberOfChannels).slice());
    }
    await node.addBuffers(chans, chans.map((c) => c.buffer));
    const d = new Deck(ctx, node, audioBuffer.duration);
    d.latencySec = await node.latency();
    return d;
  }

  constructor(ctx, node, duration) {
    this.ctx = ctx;
    this.node = node;
    this.duration = duration;
    this.rate = 1;
    this.keylock = true;
    this.playing = false;
    this.updates = []; // inputTime の更新記録（K2 用）
  }

  connect(dest) {
    this.node.connect(dest);
    return this;
  }

  /** 位置表示用に inputTime の更新を受け取る */
  trackInputTime(intervalSec = 0.01, keep = false) {
    return this.node.setUpdateInterval(intervalSec, (inputTime) => {
      const u = { inputTime, ctxTime: this.ctx.currentTime, rate: this.rate, perf: performance.now() };
      this.last = u;
      if (keep) this.updates.push(u);
    });
  }

  /** 再生中の聞こえている位置の推定（inputTime と latency() から） */
  estimatePosition(ctxTime = this.ctx.currentTime) {
    const u = this.last;
    if (!u) return null;
    return u.inputTime - this.latencySec + u.rate * (ctxTime - u.ctxTime);
  }

  /** 指定した入力位置（秒）から、出力時刻 when に再生を始める */
  cue(inputSec, when) {
    this.playing = true;
    const obj = { active: true, input: inputSec, rate: this.rate, semitones: semitonesFor(this.rate, this.keylock) };
    if (typeof when === 'number') obj.output = when;
    return this.node.schedule(obj);
  }

  /** 速度を変える。when（出力時刻）を省くとすぐ */
  setRate(rate, when) {
    this.rate = rate;
    const obj = { rate, semitones: semitonesFor(rate, this.keylock) };
    if (typeof when === 'number') obj.output = when;
    return this.node.schedule(obj);
  }

  /** キーロックのオン／オフ。when（出力時刻）を省くとすぐ */
  setKeylock(on, when) {
    this.keylock = on;
    const obj = { rate: this.rate, semitones: semitonesFor(this.rate, on) };
    if (typeof when === 'number') obj.output = when;
    return this.node.schedule(obj);
  }

  stop() {
    this.playing = false;
    return this.node.schedule({ active: false });
  }
}
