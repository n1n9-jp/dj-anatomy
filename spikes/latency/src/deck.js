// デッキ：signalsmith-stretch に再生を任せる（spikes/keylock/src/deck.js をもとに、S2 用に書き足した）
//
// 再生位置は inputTime を使わず、schedule() が返した区間（output＝出力時刻、input＝入力位置、rate）を
// メインスレッド側に写した「時間対応表」（this.map）から計算する（keylock の K2 の結論）。
//
// 時間対応表の写しは、ライブラリの schedule() と同じ規則で更新する：
//   schedule() は呼ばれた時点（worklet の currentTime）以降の予約を「すべて」取り除いてから、新しい区間を足す
//   （signalsmith-stretch 1.3.2 の SignalsmithStretch.mjs 87〜126行。keylock の「予約を2つ重ねると1つ目が消える」）。
// 写しでも、呼んだ時点の ctx.currentTime 以降の区間を取り除いてから、返り値を足す。
import SignalsmithStretch from 'signalsmith-stretch';

export function semitonesFor(rate, keylock) {
  return keylock ? 0 : 12 * Math.log2(rate);
}

export class Deck {
  /**
   * @param {BaseAudioContext} ctx
   * @param {Float32Array[]} channels 音声（チャンネルごと）。worklet に転送する（呼び出し側の配列は使えなくなる）
   * @param {{beatSec:number, firstBeatSec?:number}} grid 拍の格子（入力の秒）
   */
  static async create(ctx, channels, grid, { configure } = {}) {
    // numberOfInputs は 1（0 だと無音になる。keylock のくせ）
    const node = await SignalsmithStretch(ctx, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [channels.length],
    });
    await node.addBuffers(channels, channels.map((c) => c.buffer));
    if (configure) await node.configure(configure);
    const d = new Deck(ctx, node, grid);
    d.latencySec = await node.latency();
    return d;
  }

  constructor(ctx, node, grid) {
    this.ctx = ctx;
    this.node = node;
    this.grid = { firstBeatSec: 0, ...grid };
    this.rate = 1;
    this.keylock = true;
    this.map = []; // 写しの時間対応表 [{output, input, rate, active}]
    this.log = []; // 呼び出しの記録（測定用）
    this.popHorizon = 0;
  }

  _record(obj, calledAt, popFrom) {
    // 呼んだ時点以降の予約を取り除く（ライブラリと同じ規則）
    while (this.map.length && this.map[this.map.length - 1].output >= popFrom) this.map.pop();
    const seg = { output: obj.output, input: obj.input, rate: obj.rate, active: !!obj.active };
    this.map.push(seg);
    // 過去の区間も残す（測定で過去の時刻の表示を計算し直すため。本実装では古いものを捨ててよい）
    this.log.push({ ...seg, calledAt });
    return obj;
  }

  async _schedule(obj) {
    const calledAt = this.ctx.currentTime;
    const res = await this.node.schedule(obj);
    // すぐ反映（output なし）のときは、返り値の output が worklet 側の currentTime そのもの
    // popHorizon：先の予約を取り除く境目を、呼んだ時刻からどれだけ後ろにずらすか（0＝ライブラリの表と同じ。S2 の比較用）
    const popFrom = typeof obj.output === 'number' ? calledAt + this.popHorizon : res.output;
    return this._record(res, calledAt, popFrom);
  }

  /** 入力位置 inputSec から、出力時刻 when に再生を始める（when は 0.1 秒以上先にする：K8） */
  cue(inputSec, when) {
    const obj = { active: true, input: inputSec, rate: this.rate, semitones: semitonesFor(this.rate, this.keylock) };
    if (typeof when === 'number') obj.output = when;
    return this._schedule(obj);
  }

  /** 速度を変える。when を省くとすぐ */
  setRate(rate, when) {
    this.rate = rate;
    const obj = { rate, semitones: semitonesFor(rate, this.keylock) };
    if (typeof when === 'number') obj.output = when;
    return this._schedule(obj);
  }

  setKeylock(on, when) {
    this.keylock = on;
    const obj = { rate: this.rate, semitones: semitonesFor(this.rate, on) };
    if (typeof when === 'number') obj.output = when;
    return this._schedule(obj);
  }

  stop(when) {
    const obj = { active: false };
    if (typeof when === 'number') obj.output = when;
    return this._schedule(obj);
  }

  /** 出力時刻 t（AudioContext の秒）に鳴っている入力位置（秒）。停止中は null */
  segmentAt(t) {
    for (let i = this.map.length - 1; i >= 0; i--) if (this.map[i].output <= t + 1e-12) return this.map[i];
    return null;
  }
  positionAt(t) {
    const s = this.segmentAt(t);
    if (!s || !s.active) return null;
    return s.input + (t - s.output) * s.rate;
  }
  rateAt(t) {
    const s = this.segmentAt(t);
    return s && s.active ? s.rate : 0;
  }
  /** 拍の位相（拍の単位。整数のとき拍の頭） */
  beatPhaseAt(t) {
    const p = this.positionAt(t);
    if (p === null) return null;
    return (p - this.grid.firstBeatSec) / this.grid.beatSec;
  }
}

/**
 * 画面に出す「AとBのずれ（ms）」。正＝Bの拍がAより遅れて鳴っている。
 * 時刻 t に、2デッキの拍の位相の差を求め、±半拍に畳んでから、Bの出力上の拍の長さ（beatSec / rate）で ms にする。
 * Aがちょうど拍の頭にいる時刻なら「Bの次の拍（または直前の拍）までの時間」に等しい（Bの速度がその間一定なら）。
 */
export function offsetMs(a, b, t) {
  const pa = a.beatPhaseAt(t), pb = b.beatPhaseAt(t);
  if (pa === null || pb === null) return null;
  let d = pa - pb;
  d -= Math.round(d);
  const rb = b.rateAt(t);
  return (d * b.grid.beatSec * 1000) / rb;
}
