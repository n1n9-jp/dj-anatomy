// DeckEngine の実装（signalsmith-stretch。numberOfInputs:1、preset:'cheaper'）。
// ← spikes/latency/src/deck.js。根拠：docs/spikes/keylock.md、docs/spikes/latency.md、docs/specs/memory.md（R1）。
//
// 守ること：
//  - ノードはデッキごとに1つ。曲ごとに作り直さない（作るたびに wasm も作り直される）。numberOfInputs は 1（0 だと無音）。
//  - 再生位置は inputTime ではなく、schedule() が返した区間の写し（timemap.ts）から計算する。
//  - 頭出し（start）は now+0.1 以上先、大きな変更（at を指定した setRate、stop）は now+0.07 以上先に予約する。
//    速度のつまみ（at なし）は「すぐ反映」。70ms先の予約を短い間隔で連打しない（下の「先の予約」を参照）。
//  - キーロック：オンは semitones=0、オフは semitones=12·log2(rate)。経路は1本なので、切り替えで位置が飛ばない。
//  - load：止める → dropBuffers → 表を空に → 転送で addBuffers（メモリの持ち主は docs/specs/memory.md）。
import SignalsmithStretch from 'signalsmith-stretch';
import type { StretchNode, StretchScheduleObject, StretchSegment } from 'signalsmith-stretch';
import type { Clock, DeckEngine, DeckId, Sec } from '../types';
import {
  EMPTY_MAP, applySegment, heldPositionAt, pendingAfter, positionAt, pruneBefore, rateAt, withoutPending,
  type TimeMap,
} from './timemap';

/** 頭出し（start）を、いまからどれだけ先に予約するか（K8：0.1秒以上先なら拍の頭が±1サンプル以内） */
export const LEAD_START: Sec = 0.1;
/** 大きな変更（at を指定した setRate、stop）の最小の先読み（ライブラリの出力側の遅延 60ms より先） */
export const LEAD_CHANGE: Sec = 0.07;

/** キーロックがオンなら 0、オフなら速度に連動して音程が変わる（レコードと同じ） */
export function semitonesFor(rate: number, keylock: boolean): number {
  return keylock ? 0 : 12 * Math.log2(rate);
}

/** DeckEngine に、結線とテストで使うものを足したもの（createDeck の戻り値） */
export interface Deck extends DeckEngine {
  /** signalsmith のノード（テストと診断用。曲の出し入れや再生は必ずこのデッキのメソッドを通す） */
  readonly node: StretchNode;
  /** 曲が入っているか */
  readonly loaded: boolean;
  /** 入っている曲の長さ（秒）。なければ 0 */
  readonly durationSec: Sec;
  /** 止まっていても位置を返す版。止まっていれば、止まった位置。一時停止から続けるときに使う */
  heldPositionAt(t: Sec): Sec | null;
  /** 時間対応表の写し（診断用） */
  segments(): TimeMap;
  /** ノードを切り離す。このデッキはもう使えない */
  dispose(): void;
}

export interface DeckOptions {
  /** ノードの作り方（テストで差し替える）。既定は signalsmith-stretch（preset:'cheaper'、numberOfInputs:1） */
  factory?: (ctx: BaseAudioContext) => Promise<StretchNode>;
  /** 時間対応表に残す過去の長さ（秒）。既定 60。テストは Infinity で全部残す */
  keepHistorySec?: number;
}

async function defaultFactory(ctx: BaseAudioContext): Promise<StretchNode> {
  const node = await SignalsmithStretch(ctx, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
  await node.configure({ preset: 'cheaper' });
  return node;
}

export async function createDeck(clock: Clock, id: DeckId, opts: DeckOptions = {}): Promise<Deck> {
  const ctx = clock.ctx as BaseAudioContext;
  const node = await (opts.factory ?? defaultFactory)(ctx);
  return new DeckImpl(ctx, id, node, opts.keepHistorySec ?? 60);
}

class DeckImpl implements Deck {
  readonly output: AudioNode;
  private map: TimeMap = EMPTY_MAP;
  private rate = 1;
  private keylock = true;
  private isLoaded = false;
  private duration = 0;
  private disposed = false;
  // 操作は1つずつ順番に（schedule の返り値を、呼んだ順に表へ写すため）
  private chain: Promise<unknown> = Promise.resolve();
  // まだ始まっていない「すぐ反映」の速度の送信。あとから来た setRate／setKeylock は、これにまとめる（最新の値を送る）
  private immediateRate: Promise<void> | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    readonly id: DeckId,
    readonly node: StretchNode,
    private readonly keepHistorySec: number,
  ) {
    this.output = node;
  }

  get loaded(): boolean { return this.isLoaded; }
  get durationSec(): Sec { return this.duration; }

  // ---- 問い合わせ（同期。表だけを見る） ----
  positionAt(t: Sec): Sec | null { return positionAt(this.map, t); }
  rateAt(t: Sec): number { return rateAt(this.map, t); }
  heldPositionAt(t: Sec): Sec | null { return heldPositionAt(this.map, t); }
  segments(): TimeMap { return this.map; }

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
      // 1. 止める 2. 前の曲を捨てる 3. 表を空にする 4. 転送で渡す（順番は docs/specs/memory.md）
      await this.sendStop(null);
      await this.node.dropBuffers();
      this.map = EMPTY_MAP;
      this.isLoaded = false;
      this.duration = 0;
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
      await this.sendStop(null);
      await this.node.dropBuffers();
      this.map = EMPTY_MAP;
      this.isLoaded = false;
      this.duration = 0;
    });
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
      const calledAt = this.ctx.currentTime;
      // 0.1秒より近い時刻は、拍の頭が遅れたり欠けたりする（K8）ので、そこまで遅らせる
      const output = Math.max(at ?? 0, calledAt + LEAD_START);
      await this.send({ active: true, input: inputSec, output, rate: this.rate, semitones: semitonesFor(this.rate, this.keylock) });
    });
  }

  stop(at?: Sec): Promise<void> {
    return this.enqueue(async () => {
      this.assertAlive();
      // 省略時は now+70ms：音はすでに約60ms先まで作られているので、これより近くしても止まる時刻は変わらず、表と音が一致する
      await this.sendStop(at ?? this.ctx.currentTime + LEAD_CHANGE);
    });
  }

  setRate(rate: number, opts?: { at?: Sec }): Promise<void> {
    if (!Number.isFinite(rate) || rate <= 0) return Promise.reject(new Error(`デッキ${this.id}：速度が正の数ではありません（${rate}）`));
    this.rate = rate;
    const at = opts?.at;
    if (at === undefined) return this.queueImmediateRate();
    return this.enqueue(() => this.sendRate(at));
  }

  setKeylock(on: boolean): Promise<void> {
    this.keylock = on;
    return this.queueImmediateRate();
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

  /** つまみ：キューに溜まった「すぐ反映」の速度は1つにまとめる（実行時に最新の rate／keylock を送る） */
  private queueImmediateRate(): Promise<void> {
    if (this.immediateRate) return this.immediateRate;
    const p = this.enqueue(async () => {
      this.immediateRate = null;
      this.assertAlive();
      await this.sendRate(null);
    });
    this.immediateRate = p;
    return p;
  }

  /**
   * 速度・音程の変更を送る。at が null ならすぐ、数なら now+70ms 以上先。
   *
   * 先の予約：schedule() は呼ぶと「呼んだ時刻以降の区間」をすべて消す。表に、まだ始まっていない区間（頭出しなど）が
   * あるときにそのまま呼ぶと、それが消えてしまう。そこで、その区間に変更を畳み込んで、同じ時刻で出し直す
   * （変更が先の予約より前に効くことはない。つまみを動かしてすぐ再生を始めたときの、数十msのあいだだけ）。
   */
  private async sendRate(at: Sec | null): Promise<void> {
    const calledAt = this.ctx.currentTime;
    const change = { rate: this.rate, semitones: semitonesFor(this.rate, this.keylock) };
    const pend = pendingAfter(this.map, calledAt);
    if (pend) {
      await this.send({ output: pend.output, input: pend.input, active: pend.active, ...change });
      return;
    }
    const obj: StretchScheduleObject = { ...change };
    if (at !== null) obj.output = Math.max(at, calledAt + LEAD_CHANGE);
    await this.send(obj);
  }

  /** 止める。at が null ならすぐ（load・unload 用）。数なら now+70ms 以上先 */
  private async sendStop(at: Sec | null): Promise<void> {
    const calledAt = this.ctx.currentTime;
    const obj: StretchScheduleObject = { active: false };
    if (at !== null) obj.output = Math.max(at, calledAt + LEAD_CHANGE);
    const pend = pendingAfter(this.map, calledAt);
    if (pend) {
      // 先の予約（頭出しなど）を取り消す形になる。止まる位置は、その予約がなかったときの位置にする
      const held = heldPositionAt(withoutPending(this.map, calledAt), obj.output ?? calledAt);
      if (held !== null) obj.input = held;
    }
    await this.send(obj);
  }

  /** schedule() を1回呼び、返り値を表に写す（ライブラリと同じ規則で、呼んだ時刻以降を消してから足す） */
  private async send(obj: StretchScheduleObject): Promise<StretchSegment> {
    const calledAt = this.ctx.currentTime;
    const res = await this.node.schedule(obj);
    // すぐ反映（output なし）のときは、返り値の output が worklet 側の currentTime そのもの
    const popFrom = typeof obj.output === 'number' ? calledAt : res.output;
    const next = applySegment(this.map, res, popFrom);
    this.map = Number.isFinite(this.keepHistorySec) ? pruneBefore(next, calledAt - this.keepHistorySec) : next;
    return res;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try { this.node.disconnect(); } catch { /* すでに切れている */ }
  }
}
