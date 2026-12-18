// DeckEngine の実装（signalsmith-stretch。numberOfInputs:1、preset:'cheaper'）。
// ← spikes/latency/src/deck.js。根拠：docs/spikes/keylock.md、docs/spikes/latency.md、docs/specs/memory.md（R1）。
//
// 守ること：
//  - ノードはデッキごとに1つ。曲ごとに作り直さない（作るたびに wasm も作り直される）。numberOfInputs は 1（0 だと無音）。
//  - 再生位置は inputTime ではなく、予約した区間の表（timemap.ts）から計算する。
//  - 頭出し（start）は now+LEAD_START 以上先、大きな変更（at を指定した setRate、stop）は now+LEAD_CHANGE 以上先に予約する。
//    どちらも、ライブラリの出力側の遅延（cheaper で 0.09秒、STRETCH_OUTPUT_LATENCY）に余裕を足したもの。
//  - キーロック：オンは semitones=0、オフは semitones=12·log2(rate)。経路は1本なので、切り替えで位置が飛ばない。
//  - 出力の後ろに、デッキごとの開け閉め（gate、GainNode）を置く。止める時刻の直前 GATE_RAMP で閉じ、次に鳴りはじめる時刻に
//    開ききる。load・unload・dispose は、まず閉じてから曲を入れ替える（stretch の中に残っている音を出さない）。
//  - load：閉じる → 止める → dropBuffers → 表を空に → 転送で addBuffers（メモリの持ち主は docs/specs/memory.md）。
//
// 表（this.map）と、ライブラリに送る区間の関係：
//  - 表は「こう鳴らしたい」という予定の全体（過去の区間＋先の予約）。位置の問い合わせはこれを読む。
//  - 変更は、それぞれ自分の時刻で表を読み書きする。at に予約する変更は「at の時点の状態（速度・鳴っているか・位置）」に
//    変更を重ねた区間を作り、at 以降の予約を置き換える（at より前の予約は残す）。速度を共有の変数に持たない。
//  - ライブラリの schedule() は、呼ばれた時点（worklet の currentTime）以降の区間を「すべて」消してから足す
//    （SignalsmithStretch.mjs 87〜126行）。outputTime を渡しても、先の区間は前から削られる（118〜121行）。
//    そのため worklet の表に置ける先の予約は1つだけ。2つ目以降はこちらで持っておき、前の予約の時刻を過ぎてから送る（flush）。
//  - 「すぐ反映」の変更は、先の予約がなければ output を省いて送り、返ってきた output（worklet の時刻）を区間の時刻にする。
//    先の予約があるときは、それを送り直す必要がある（すぐ反映の送信で消える）ので、すぐ反映の区間の時刻を、呼んだ時刻の
//    1サンプル前にして送る。こうすると2回目の送信（先の予約）で消されず、worklet の時刻によらず表とライブラリが一致する。
import SignalsmithStretch from 'signalsmith-stretch';
import type { StretchNode, StretchScheduleObject } from 'signalsmith-stretch';
import type { Clock, DeckEngine, DeckId, Sec } from '../types';
import { EMPTY_MAP, heldPositionAt, positionAt, rateAt, segmentAt, type Segment, type TimeMap } from './timemap';

/**
 * signalsmith-stretch（preset:'cheaper'、48kHz）の出力側の遅延（秒）。予約した区間は、その時刻のこれだけ前から音の処理に使われる。
 * 測定：test/browser/deck.test.mjs の「cheaper の出力側の遅延」（クリックの頭出しを、呼んでから何秒先に予約すれば欠けずに出るか）。
 */
export const STRETCH_OUTPUT_LATENCY: Sec = 0.09;
/** 大きな変更（at を指定した setRate、stop）の最小の先読み＝出力側の遅延＋30ms（呼び出しが worklet に届くまでの余裕） */
export const LEAD_CHANGE: Sec = STRETCH_OUTPUT_LATENCY + 0.03;
/** 頭出し（start）を、いまからどれだけ先に予約するか＝出力側の遅延＋60ms（K8：頭の拍が欠けず、±1サンプル以内） */
export const LEAD_START: Sec = STRETCH_OUTPUT_LATENCY + 0.06;
/** 開け閉め（gate）にかける時間 */
export const GATE_RAMP: Sec = 0.005;
/** 止まっている状態からの頭出しで、閉じたまま前から鳴らしておく長さ（wire を参照） */
export const PREROLL: Sec = 0.2;

/** キーロックがオンなら 0、オフなら速度に連動して音程が変わる（レコードと同じ） */
export function semitonesFor(rate: number, keylock: boolean): number {
  return keylock ? 0 : 12 * Math.log2(rate);
}

/** DeckEngine に、結線とテストで使うものを足したもの（createDeck の戻り値） */
export interface Deck extends DeckEngine {
  /** signalsmith のノード（テストと診断用。曲の出し入れや再生は必ずこのデッキのメソッドを通す） */
  readonly node: StretchNode;
  /** 開け閉めの GainNode（output と同じもの。テストと診断用） */
  readonly gate: GainNode;
  /** 曲が入っているか */
  readonly loaded: boolean;
  /** 入っている曲の長さ（秒）。なければ 0 */
  readonly durationSec: Sec;
  /** 止まっていても位置を返す版。止まっていれば、止まった位置。一時停止から続けるときに使う */
  heldPositionAt(t: Sec): Sec | null;
  /** いま stop(at) を呼んだら止まる時刻（同期。stop と同じ規則：now+LEAD_CHANGE 以上） */
  stopTimeFor(at?: Sec): Sec;
  /** 予定の表の写し（先の予約を含む。診断用） */
  segments(): TimeMap;
  /** まだ worklet に送っていない先の予約の数（診断用） */
  readonly deferredCount: number;
  /** 送るのを待っている先の予約を、送れるものだけ送る（ふだんはタイマーが呼ぶ。テスト用） */
  flushDeferred(): Promise<void>;
  /** ノードを切り離し、worklet の曲を捨てる。このデッキはもう使えない */
  dispose(): void;
}

export interface DeckOptions {
  /** ノードの作り方（テストで差し替える）。既定は signalsmith-stretch（preset:'cheaper'、numberOfInputs:1） */
  factory?: (ctx: BaseAudioContext) => Promise<StretchNode>;
  /** 時間対応表に残す過去の長さ（秒）。既定 60。テストは Infinity で全部残す */
  keepHistorySec?: number;
  /** 2つ目以降の先の予約を送れるか確かめる間隔（ms）。既定 10。0 ならタイマーを使わない（flushDeferred を呼ぶ） */
  flushPollMs?: number;
  /** 止まっている状態からの頭出しで、前から鳴らしておく長さ（秒）。既定 PREROLL。テストで 0 にする */
  prerollSec?: number;
}

async function defaultFactory(ctx: BaseAudioContext): Promise<StretchNode> {
  const node = await SignalsmithStretch(ctx, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
  await node.configure({ preset: 'cheaper' });
  return node;
}

export async function createDeck(clock: Clock, id: DeckId, opts: DeckOptions = {}): Promise<Deck> {
  const ctx = clock.ctx as BaseAudioContext;
  const node = await (opts.factory ?? defaultFactory)(ctx);
  return new DeckImpl(ctx, id, node, opts.keepHistorySec ?? 60, opts.flushPollMs ?? 10, opts.prerollSec ?? PREROLL);
}

/** 表の1区間に、予定の組み立てに使う印を足したもの */
interface Entry extends Segment {
  /** 位置を指定した区間（頭出し）。false なら、前の区間から位置を続ける */
  jump: boolean;
  /** 速度を指定した区間。false なら、前の区間の速度を引き継ぐ */
  fixedRate: boolean;
}

/** worklet に送った「先の予約」（同じものを送り直さないため、送った値を覚える） */
interface Sent { output: Sec; input: Sec; rate: number; active: boolean; semitones: number }

const EPS = 1e-9;

function continueFrom(prev: Segment, t: Sec): Sec {
  return prev.input + (t - prev.output) * (prev.active ? prev.rate : 0);
}

class DeckImpl implements Deck {
  readonly output: AudioNode;
  readonly gate: GainNode;
  /** 予定の表（過去＋先の予約）。output の昇順 */
  private map: Entry[] = [];
  /** map のうち、worklet に送った区間の数（先頭から）。残りは送るのを待っている */
  private sentCount = 0;
  /** worklet に今ある先の予約（送った値） */
  private sentFuture: Sent | null = null;
  /** 表が空のとき（曲を入れ替えた直後）の速度。つまみの値を引き継ぐためだけに使う */
  private restRate = 1;
  private keylock = true;
  private isLoaded = false;
  private duration = 0;
  private disposed = false;
  /** gate の予定のうち、作り直さない時刻（load などで閉じた直後の傾き） */
  private gateFixedUntil = 0;
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  // 操作は1つずつ順番に（表と送信の順番をそろえる）
  private chain: Promise<unknown> = Promise.resolve();
  // まだ始まっていない「すぐ反映」の送信。あとから来た setRate／setKeylock は、これにまとめる（最新の値を送る）
  private immediate: Promise<void> | null = null;
  private knobRate: number | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    readonly id: DeckId,
    readonly node: StretchNode,
    private readonly keepHistorySec: number,
    private readonly flushPollMs: number,
    private readonly prerollSec: number,
  ) {
    this.gate = ctx.createGain();
    this.gate.gain.value = 0;
    node.connect(this.gate);
    this.output = this.gate;
  }

  get loaded(): boolean { return this.isLoaded; }
  get durationSec(): Sec { return this.duration; }
  get deferredCount(): number { return this.map.length - this.sentCount; }

  // ---- 問い合わせ（同期。表だけを見る） ----
  positionAt(t: Sec): Sec | null { return positionAt(this.map, t); }
  rateAt(t: Sec): number { return rateAt(this.map, t); }
  heldPositionAt(t: Sec): Sec | null { return heldPositionAt(this.map, t); }
  segments(): TimeMap { return this.map; }
  stopTimeFor(at?: Sec): Sec { return Math.max(at ?? -Infinity, this.ctx.currentTime + LEAD_CHANGE); }

  // ---- 曲の出し入れ ----
  load(buf: AudioBuffer): Promise<void> {
    return this.enqueue(async () => {
      this.assertAlive();
      if (buf.sampleRate !== this.ctx.sampleRate) {
        throw new Error(`デッキ${this.id}：サンプリング周波数が合いません（曲 ${buf.sampleRate}Hz、AudioContext ${this.ctx.sampleRate}Hz）`);
      }
      // モノラルは1本だけ（L・R の両方に出る）。3本以上は先頭の2本だけ使う
      const chans: Float32Array[] = [];
      for (let c = 0; c < Math.min(buf.numberOfChannels, 2); c++) chans.push(buf.getChannelData(c));
      if (!chans.length || chans[0]!.byteLength === 0) {
        throw new Error(`デッキ${this.id}：この AudioBuffer のデータはすでに転送済みか、空です（load は転送で渡すので、1つの AudioBuffer につき1回だけ）`);
      }
      // 1. 閉じる 2. 止める 3. 前の曲を捨てる 4. 表を空にする 5. 転送で渡す（順番は docs/specs/memory.md）
      await this.release();
      const end = await this.addBuffers(chans);
      const expected = buf.length / this.ctx.sampleRate;
      if (Math.abs(end - expected) * this.ctx.sampleRate > 1) {
        await this.node.dropBuffers();
        throw new Error(`デッキ${this.id}：addBuffers が返した長さ ${end}s が曲の長さ ${expected}s と1サンプル以内で一致しません`);
      }
      this.isLoaded = true;
      this.duration = end;
    });
  }

  unload(): Promise<void> {
    return this.enqueue(async () => {
      this.assertAlive();
      await this.release();
    });
  }

  /** 閉じる → すぐ止める → dropBuffers → 表を空に。load・unload の前半 */
  private async release(): Promise<void> {
    this.closeGateNow();
    const last = this.map[this.map.length - 1];
    if (last) this.restRate = last.rate;
    await this.node.schedule({ active: false });
    await this.node.dropBuffers();
    this.map = [];
    this.sentCount = 0;
    this.sentFuture = null;
    this.isLoaded = false;
    this.duration = 0;
  }

  /** チャンネルを複製せず転送で渡す。転送できないブラウザだけ slice() に切り替える */
  private async addBuffers(chans: Float32Array[]): Promise<number> {
    try {
      return await this.node.addBuffers(chans, chans.map((c) => c.buffer as ArrayBuffer));
    } catch (e) {
      // 転送が始まっていれば（データが空になっていれば）、ノード側の失敗なのでそのまま投げる
      if (chans[0]!.byteLength === 0) throw e;
      console.warn(`デッキ${this.id}：AudioBuffer の転送に失敗したので、複製で渡します（メモリが一時的に増えます）`, e);
      return await this.node.addBuffers(chans.map((c) => c.slice()));
    }
  }

  // ---- 再生 ----
  start(inputSec: Sec, at?: Sec): Promise<void> {
    return this.enqueue(async () => {
      this.assertAlive();
      if (!Number.isFinite(inputSec)) throw new Error(`デッキ${this.id}：start の位置が数ではありません（${inputSec}）`);
      if (!this.isLoaded) throw new Error(`デッキ${this.id}：曲が入っていないので start できません`);
      // 近すぎる時刻は、拍の頭が遅れたり欠けたりする（K8）ので、そこまで遅らせる
      const T = Math.max(at ?? 0, this.ctx.currentTime + LEAD_START);
      await this.reserve(T, (s) => ({ output: T, input: inputSec, rate: s ? s.rate : this.restRate, active: true, jump: true, fixedRate: false }));
    });
  }

  stop(at?: Sec): Promise<void> {
    // 止める時刻は、呼んだ時点で決める（stopTimeFor と同じ値。actions はこの時刻の位置を待機位置にする）。
    // 順番待ちで遅れても、20ms までは同じ時刻に止める（それでも出力側の遅延より先）
    const want = this.stopTimeFor(at);
    return this.enqueue(async () => {
      this.assertAlive();
      const T = Math.max(want, this.ctx.currentTime + LEAD_CHANGE - 0.02);
      await this.reserve(T, (s, held) => ({ output: T, input: held ?? 0, rate: s ? s.rate : this.restRate, active: false, jump: false, fixedRate: false }));
    });
  }

  setRate(rate: number, opts?: { at?: Sec }): Promise<void> {
    if (!Number.isFinite(rate) || rate <= 0) return Promise.reject(new Error(`デッキ${this.id}：速度が正の数ではありません（${rate}）`));
    const at = opts?.at;
    if (at === undefined) {
      this.knobRate = rate;
      return this.queueImmediate();
    }
    return this.enqueue(async () => {
      this.assertAlive();
      const T = Math.max(at, this.ctx.currentTime + LEAD_CHANGE);
      await this.reserve(T, (s, held) => ({ output: T, input: held ?? 0, rate, active: s ? s.active : false, jump: false, fixedRate: true }));
    });
  }

  setKeylock(on: boolean): Promise<void> {
    this.keylock = on;
    return this.queueImmediate();
  }

  // ---- 送信 ----
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.chain.then(() => fn());
    this.chain = p.then(() => undefined, () => undefined);
    return p;
  }

  private assertAlive(): void {
    if (this.disposed) throw new Error(`デッキ${this.id}：すでに dispose されています`);
  }

  private semitones(rate: number): number { return semitonesFor(rate, this.keylock); }

  /**
   * T に予約する。T の時点の状態（T ちょうどの予約を含む、T 以前の区間）を make に渡して区間を作り、T 以降の予約を置き換える。
   * T より前の予約は残す。
   */
  private async reserve(T: Sec, make: (s: Segment | null, held: Sec | null) => Entry): Promise<void> {
    this.fixLate();
    const upTo = this.map.filter((e) => e.output <= T + EPS);
    const s = segmentAt(upTo, T);
    const e = make(s, heldPositionAt(upTo, T));
    const next = this.map.filter((x) => x.output < T - EPS);
    next.push(e);
    await this.sync(next, null);
  }

  /** つまみ：キューに溜まった「すぐ反映」は1つにまとめる（実行時に最新の速度・キーロックを使う） */
  private queueImmediate(): Promise<void> {
    if (this.immediate) return this.immediate;
    const p = this.enqueue(async () => {
      this.immediate = null;
      this.assertAlive();
      const rate = this.knobRate;
      this.knobRate = null;
      await this.applyImmediate(rate);
    });
    this.immediate = p;
    return p;
  }

  /**
   * いまの時刻からの変更（速度 rate、または null＝キーロックだけ）。いま鳴っている区間に重ねた区間を足し、
   * 先の予約のうち速度を引き継ぐもの（頭出し・停止）は新しい速度にする。位置を続ける区間は位置を計算し直す。
   */
  private async applyImmediate(rate: number | null): Promise<void> {
    this.fixLate();
    const now = this.ctx.currentTime;
    const past = this.map.filter((e) => e.output <= now + EPS);
    const future = this.map.filter((e) => e.output > now + EPS);
    const cur = past[past.length - 1] ?? null;
    if (!cur && rate !== null) this.restRate = rate;
    // 先の予約があるときは、すぐ反映の区間の時刻を1サンプル前にする（冒頭の説明）。いま鳴っている区間より前にはしない
    const o = future.length ? Math.max(now - 1 / this.ctx.sampleRate, cur ? cur.output : -Infinity) : now;
    const base = cur ? { input: continueFrom(cur, o), rate: cur.rate, active: cur.active } : { input: 0, rate: this.restRate, active: false };
    const imm: Entry = { output: o, input: base.input, rate: rate ?? base.rate, active: base.active, jump: false, fixedRate: rate !== null || !!cur?.fixedRate };
    const next: Entry[] = past.filter((e) => e.output < o - EPS);
    next.push(imm);
    // 先の予約を、新しい速度・位置に合わせて組み直す
    let prev: Entry = imm;
    let inherit = true;
    for (const f of future) {
      const g: Entry = { ...f };
      if (f.fixedRate) inherit = false;
      if (inherit && !f.fixedRate) g.rate = prev.rate;
      if (!f.jump) g.input = continueFrom(prev, f.output);
      next.push(g);
      prev = g;
    }
    await this.sync(next, imm);
  }

  /**
   * 予定の表 next を、worklet に反映する。imm があれば、まず「すぐ反映」の区間を送る。
   * 次に、先の予約の最初の1つを（変わっていれば、または imm で消えたなら）送る。残りは待たせて、タイマーで送る。
   */
  private async sync(next: Entry[], imm: Entry | null): Promise<void> {
    const now = this.ctx.currentTime;
    const firstFuture = next.findIndex((e) => e.output > now + EPS && e !== imm);
    const fut = firstFuture >= 0 ? next[firstFuture]! : null;
    if (imm) {
      if (fut) {
        // 1サンプル前の時刻で送る（このあと先の予約を送っても消えない）
        await this.node.schedule({ output: imm.output, input: imm.input, rate: imm.rate, active: imm.active, semitones: this.semitones(imm.rate) });
      } else {
        // output を省く：ライブラリが worklet の時刻で区間を作り、位置は直前の区間から続ける。返り値の時刻（worklet の時刻）を使う
        const res = await this.node.schedule({ rate: imm.rate, active: imm.active, semitones: this.semitones(imm.rate) });
        imm.output = res.output;
        imm.input = res.input;
        // worklet の時刻より後ろに残っていた区間（あれば）は、ライブラリと同じく消す
        const i = next.indexOf(imm);
        const keep = next.slice(0, i).filter((e) => e.output < res.output - EPS);
        next = [...keep, imm];
      }
      this.sentFuture = null;
    }
    if (fut && !imm) {
      // 直前の区間の時刻がちょうど今（同じレンダー量子のうちに送った「すぐ反映」など）だと、先の予約を送ったときに
      // ライブラリがそれを消してしまう（output >= worklet の時刻）。1サンプル前から始まる同じ区間として送り直しておく
      const i = next.indexOf(fut);
      const lp = next[i - 1];
      const dt = 1 / this.ctx.sampleRate;
      if (lp && lp.output >= now - EPS && (i < 2 || next[i - 2]!.output < lp.output - dt - EPS)) {
        const ext: Entry = { ...lp, output: lp.output - dt, input: lp.input - (lp.active ? lp.rate * dt : 0) };
        await this.node.schedule({ output: ext.output, input: ext.input, rate: ext.rate, active: ext.active, semitones: this.semitones(ext.rate) });
        next = [...next.slice(0, i - 1), ext, ...next.slice(i)];
        this.sentFuture = null;
      }
    }
    if (fut) {
      const want = this.wire(fut, next[next.indexOf(fut) - 1] ?? null);
      if (!sameSent(this.sentFuture, want)) {
        await this.node.schedule({ ...want });
        this.sentFuture = want;
      }
    } else if (this.sentFuture && !imm) {
      // 先の予約がなくなった（ふつうは起きない。予約は必ず別の予約か、すぐ反映で置き換える）
      this.sentFuture = null;
    }
    const sent = fut ? next.indexOf(fut) + 1 : next.length;
    this.setMap(next, sent);
  }

  /**
   * 先の予約を、worklet に送る形にする。止まっている状態からの頭出しは、PREROLL だけ前から（閉じたまま）鳴らしはじめる。
   * stretch は止まっているあいだ無音を処理しているので、予約の時刻ちょうどから始めると頭の拍が欠ける（K8：1つ目のクリックが
   * 2つ目の 0.5〜0.7 倍）。前から同じ速度で鳴らしておけば、予約の時刻には定常の音になる。予約の時刻からあとの位置は同じ。
   */
  private wire(e: Entry, prev: Entry | null): Sent {
    let output = e.output, input = e.input;
    if (this.prerollSec > 0 && e.active && e.jump && !(prev?.active)) {
      const from = Math.max(e.output - this.prerollSec, prev ? prev.output + 1 / this.ctx.sampleRate : -Infinity);
      if (from < e.output) { input = e.input - (e.output - from) * e.rate; output = from; }
    }
    return { output, input, rate: e.rate, active: e.active, semitones: this.semitones(e.rate) };
  }

  private setMap(next: Entry[], sent: number): void {
    let map = next, count = sent;
    if (Number.isFinite(this.keepHistorySec)) {
      // 履歴を捨てる。いま鳴っている区間（t 以前でいちばん新しいもの）は残す
      const t = this.ctx.currentTime - this.keepHistorySec;
      let i = -1;
      for (let k = 0; k < map.length; k++) if (map[k]!.output <= t) i = k; else break;
      if (i > 0) { map = map.slice(i); count = Math.max(0, count - i); }
    }
    this.map = map;
    this.sentCount = count;
    this.planGate();
    this.armFlush();
  }

  // ---- 2つ目以降の先の予約 ----
  private armFlush(): void {
    if (this.flushTimer !== null || this.deferredCount === 0 || this.disposed || this.flushPollMs <= 0) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      void this.flushDeferred().catch(() => { /* dispose のあと */ });
    }, this.flushPollMs);
  }

  flushDeferred(): Promise<void> {
    return this.enqueue(async () => {
      if (this.disposed) return;
      this.fixLate();
      const now = this.ctx.currentTime;
      const sentLast = this.map[this.sentCount - 1];
      // worklet にある先の予約の時刻を過ぎるまでは送れない（送るとそれが消える）
      if (!this.deferredCount || (sentLast && sentLast.output >= now - EPS)) { this.armFlush(); return; }
      await this.sync(this.map.slice(), null);
    });
  }

  /**
   * 送るのを待っている予約のうち、もう間に合わないもの（前の予約との間が短すぎた、タイマーが遅れた）を、
   * 送れるいちばん早い時刻（前の予約の時刻か今の、遅いほう＋LEAD_CHANGE）にずらす。それより前にずれ込んだ
   * 後ろの予約は、置き換えられたことにする。表だけを直す（送るのは sync）。
   */
  private fixLate(): void {
    const k = this.sentCount;
    if (k >= this.map.length) return;
    const now = this.ctx.currentTime;
    const prev = this.map[k - 1];
    const earliest = Math.max(now, prev ? prev.output : now) + LEAD_CHANGE;
    const e = this.map[k]!;
    if (e.output >= earliest - 0.02) return;
    const moved: Entry = { ...e, output: earliest };
    if (!moved.jump && prev) moved.input = continueFrom(prev, earliest);
    const rest = this.map.slice(k + 1).filter((x) => x.output > earliest + EPS);
    this.map = [...this.map.slice(0, k), moved, ...rest];
  }

  // ---- 開け閉め ----
  /** load・unload・dispose：いまから GATE_RAMP で閉じる */
  private closeGateNow(): void {
    const g = this.gate.gain;
    const now = this.ctx.currentTime;
    holdAt(g, now);
    g.linearRampToValueAtTime(0, now + GATE_RAMP);
    this.gateFixedUntil = now + GATE_RAMP;
  }

  /** 表から gate の予定を作り直す。鳴りはじめる時刻に開ききり、止まる時刻に閉じきる（GATE_RAMP の直線） */
  private planGate(): void {
    const g = this.gate.gain;
    const from = Math.max(this.ctx.currentTime, this.gateFixedUntil);
    holdAt(g, from);
    let on = segmentAt(this.map, from)?.active ?? false;
    for (const e of this.map) {
      if (e.output <= from + EPS || e.active === on) continue;
      const rampStart = e.output - GATE_RAMP;
      if (rampStart > from) g.setValueAtTime(on ? 1 : 0, rampStart);
      g.linearRampToValueAtTime(e.active ? 1 : 0, e.output);
      on = e.active;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.flushTimer !== null) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    // 閉じてから止め、worklet の曲を捨てる（docs/specs/memory.md）。応答は待たない
    try { this.closeGateNow(); } catch { /* ctx が閉じている */ }
    // 順番待ちの操作（load の途中など）が終わってから捨てる。dispose のあとの操作は assertAlive で止まる
    const node = this.node;
    this.chain = this.chain
      .then(() => node.schedule({ active: false }))
      .then(() => node.dropBuffers())
      .catch(() => { /* ctx が閉じている */ });
    this.map = [];
    this.sentCount = 0;
    this.sentFuture = null;
    this.isLoaded = false;
    this.duration = 0;
    try { this.node.disconnect(); } catch { /* すでに切れている */ }
    try { this.gate.disconnect(); } catch { /* すでに切れている */ }
  }
}

function sameSent(a: Sent | null, b: Sent): boolean {
  return !!a && a.output === b.output && a.input === b.input && a.rate === b.rate && a.active === b.active && a.semitones === b.semitones;
}

/** time より後ろの予定を消し、time の値で止める（cancelAndHoldAtTime がないブラウザは今の値で代用） */
function holdAt(p: AudioParam, time: Sec): void {
  if (typeof p.cancelAndHoldAtTime === 'function') {
    p.cancelAndHoldAtTime(time);
  } else {
    const v = p.value;
    p.cancelScheduledValues(time);
    p.setValueAtTime(v, time);
  }
}
