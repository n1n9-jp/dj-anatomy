// デッキ：signalsmith-stretch に再生を任せる（spikes/latency/src/deck.js を、この確認ページに必要な分だけに絞った）。
// 時間対応表の写し（this.map）の更新規則と offsetMs は latency のものと同じ。
import SignalsmithStretch from 'signalsmith-stretch';

export class Deck {
  /** grid：拍の格子（入力の秒）{beatSec, firstBeatSec} */
  static async create(ctx, channels, grid, { configure } = {}) {
    // numberOfInputs は 1（0 だと無音になる。keylock のくせ）
    const node = await SignalsmithStretch(ctx, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [channels.length] });
    await node.addBuffers(channels, channels.map((c) => c.buffer));
    if (configure) await node.configure(configure);
    return new Deck(ctx, node, grid);
  }

  constructor(ctx, node, grid) {
    this.ctx = ctx;
    this.node = node;
    this.grid = { firstBeatSec: 0, ...grid };
    this.rate = 1;
    this.map = []; // 写しの時間対応表 [{output, input, rate, active}]（古いものは捨てる）
  }

  async _schedule(obj) {
    const calledAt = this.ctx.currentTime;
    const res = await this.node.schedule(obj);
    // schedule() は呼んだ時点以降の予約をすべて取り除く。写しも同じ規則にする
    const popFrom = typeof obj.output === 'number' ? calledAt : res.output;
    while (this.map.length && this.map[this.map.length - 1].output >= popFrom) this.map.pop();
    this.map.push({ output: res.output, input: res.input, rate: res.rate, active: !!res.active });
    if (this.map.length > 40) this.map.shift();
    return res;
  }

  /** 入力位置 inputSec から、出力時刻 when に、loopEnd 秒までのループで再生を始める */
  play(inputSec, when, rate, loopEnd) {
    this.rate = rate;
    return this._schedule({ active: true, input: inputSec, rate, semitones: 0, output: when, loopStart: 0, loopEnd });
  }

  /** 速度をすぐ変える（キーロックあり＝semitones 0） */
  setRate(rate) {
    this.rate = rate;
    return this._schedule({ rate, semitones: 0 });
  }

  segmentAt(t) {
    for (let i = this.map.length - 1; i >= 0; i--) if (this.map[i].output <= t + 1e-12) return this.map[i];
    return null;
  }
  beatPhaseAt(t) {
    const s = this.segmentAt(t);
    if (!s || !s.active) return null;
    return (s.input + (t - s.output) * s.rate - this.grid.firstBeatSec) / this.grid.beatSec;
  }
  rateAt(t) {
    const s = this.segmentAt(t);
    return s && s.active ? s.rate : 0;
  }
}

/** 画面に出す「AとBのずれ（ms）」。正＝Bが遅い（latency と同じ計算） */
export function offsetMs(a, b, t) {
  const pa = a.beatPhaseAt(t), pb = b.beatPhaseAt(t);
  if (pa === null || pb === null) return null;
  let d = pa - pb;
  d -= Math.round(d);
  return (d * b.grid.beatSec * 1000) / b.rateAt(t);
}
