// deck.ts を、signalsmith-stretch の schedule() の規則（SignalsmithStretch.mjs 87〜126行）を写した偽のノードで確かめる。
// 本物のノードでの測定は test/browser/deck.test.mjs。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeck, semitonesFor, GATE_RAMP, LEAD_CHANGE, LEAD_START, PREROLL, STRETCH_OUTPUT_LATENCY, type Deck } from '../../src/audio/deck';
import type { StretchNode } from 'signalsmith-stretch';

interface Call { name: string; args: unknown[] }
interface Seg { active: boolean; input: number; output: number; rate: number; semitones: number }

/** 偽の時計。currentTime は、メインスレッドと worklet で同じ値にする。createGain は開け閉めの予定を calls に積む */
function makeCtx(calls: Call[] = []) {
  const ctx = {
    currentTime: 0, sampleRate: 48000, calls,
    createGain() {
      const gain = {
        value: 1,
        cancelAndHoldAtTime(t: number) { calls.push({ name: 'gate:hold', args: [t] }); },
        cancelScheduledValues(t: number) { calls.push({ name: 'gate:cancel', args: [t] }); },
        setValueAtTime(v: number, t: number) { calls.push({ name: 'gate:set', args: [v, t] }); },
        linearRampToValueAtTime(v: number, t: number) { calls.push({ name: 'gate:ramp', args: [v, t] }); },
      };
      return { gain, connect() {}, disconnect() { calls.push({ name: 'gate:disconnect', args: [] }); } };
    },
  };
  return ctx;
}

/** ライブラリの worklet 側の schedule／dropBuffers／addBuffers を写した偽のノード */
function makeFakeNode(ctx: { currentTime: number; sampleRate: number; calls?: Call[] }, { failTransfer = false, extraSamples = 0 } = {}) {
  const calls: Call[] = ctx.calls ?? [];
  const timeMap: Seg[] = [{ active: false, input: 0, output: 0, rate: 1, semitones: 0 }];
  let end = 0;
  const kept: Float32Array[][] = [];
  const node = {
    calls, timeMap, kept,
    get end() { return end; },
    async schedule(objIn: Partial<Seg> & { outputTime?: number }) {
      calls.push({ name: 'schedule', args: [{ ...objIn }] });
      const outputTime = objIn.outputTime ?? ctx.currentTime;
      let latest = timeMap[timeMap.length - 1]!;
      while (timeMap.length && timeMap[timeMap.length - 1]!.output >= outputTime) latest = timeMap.pop()!;
      const obj: Seg = { ...latest, input: NaN, output: outputTime };
      Object.assign(obj, objIn);
      if (Number.isNaN(obj.input)) obj.input = latest.input + (obj.output - latest.output) * (latest.active ? latest.rate : 0);
      timeMap.push(obj);
      while (timeMap.length > 1 && timeMap[1]!.output <= outputTime) timeMap.shift();
      return { ...obj };
    },
    async dropBuffers() { calls.push({ name: 'dropBuffers', args: [] }); end = 0; kept.length = 0; return { start: 0, end: 0 }; },
    async addBuffers(chans: Float32Array[], transfer?: ArrayBuffer[]) {
      calls.push({ name: 'addBuffers', args: [chans, transfer] });
      const length = chans[0]!.length;
      if (transfer) {
        if (failTransfer) throw new DOMException('not transferable', 'DataCloneError');
        // 転送：送った側のデータは空になる
        kept.push(transfer.map((b) => new Float32Array(structuredClone(b, { transfer: [b] }))));
      } else kept.push(chans);
      end += length + extraSamples;
      return end / ctx.sampleRate;
    },
    async configure(c: unknown) { calls.push({ name: 'configure', args: [c] }); },
    connect() { calls.push({ name: 'connect', args: [] }); },
    disconnect() { calls.push({ name: 'disconnect', args: [] }); },
  };
  return node;
}

function makeBuf(length: number, channels: 1 | 2 | 3 = 2, sampleRate = 48000) {
  const data = Array.from({ length: channels }, (_, c) => Float32Array.from({ length }, (_, i) => (c + 1) * 0.001 * (i % 7)));
  return { sampleRate, length, numberOfChannels: channels, duration: length / sampleRate, getChannelData: (c: number) => data[c]! } as unknown as AudioBuffer;
}

async function setup(opts: Parameters<typeof makeFakeNode>[1] & { prerollSec?: number } = {}) {
  const ctx = makeCtx();
  const node = makeFakeNode(ctx, opts);
  const deck = await createDeck({ ctx: ctx as unknown as AudioContext, outputNow: () => ctx.currentTime }, 'A',
    { factory: async () => node as unknown as StretchNode, keepHistorySec: Infinity, flushPollMs: 0, prerollSec: opts.prerollSec ?? 0 });
  return { ctx, node, deck };
}
/** 開け閉め以外の、ノードへの呼び出しの名前 */
const names = (calls: Call[]) => calls.map((c) => c.name).filter((n) => !n.startsWith('gate:') && n !== 'connect');
const sched = (calls: Call[]) => calls.filter((c) => c.name === 'schedule').map((c) => c.args[0] as Partial<Seg>);
const gate = (calls: Call[]) => calls.filter((c) => c.name.startsWith('gate:')).map((c) => [c.name.slice(5), ...c.args]);
/** 写しのうち worklet に送った部分（待たせている予約を除く）と、偽のノードの表の末尾が同じ内容か */
function expectMirrors(deck: Deck, node: ReturnType<typeof makeFakeNode>) {
  const sent = deck.segments().slice(0, deck.segments().length - deck.deferredCount);
  const lib = node.timeMap.map((s) => [s.output, s.rate, s.active]);
  // ライブラリは過去の区間を捨てる。写しの末尾と比べる（同じ時刻の重複はライブラリでは後ろだけが残る）
  // 写しは load で空にするが、ライブラリは load の止めた区間を持ち続けるので、短いほうの長さで比べる
  const n = Math.min(sent.length, lib.length);
  const ours = sent.map((s) => [s.output, s.rate, s.active]).slice(sent.length - n);
  expect(ours.map((r) => r.map((v) => (typeof v === 'number' ? +v.toFixed(9) : v))))
    .toEqual(lib.slice(lib.length - n).map((r) => r.map((v) => (typeof v === 'number' ? +v.toFixed(9) : v))));
  // 位置も同じ（ライブラリの表で、最後の区間の位置を計算）
  const l = node.timeMap.at(-1)!;
  if (sent.length) expect(deck.heldPositionAt(l.output)).toBeCloseTo(l.input, 9);
}

afterEach(() => { vi.restoreAllMocks(); });

describe('load（docs/specs/memory.md のテスト案1）', () => {
  it('止める → dropBuffers → addBuffers の順。2回目も同じ。転送で渡し、AudioBuffer は空になる', async () => {
    const { node, deck } = await setup();
    const b1 = makeBuf(48000), b2 = makeBuf(24000);
    const bufs1 = [0, 1].map((c) => b1.getChannelData(c).buffer);
    await deck.load(b1);
    await deck.load(b2);
    expect(names(node.calls).filter((n) => n !== 'configure')).toEqual(['schedule', 'dropBuffers', 'addBuffers', 'schedule', 'dropBuffers', 'addBuffers']);
    expect(sched(node.calls)[0]).toEqual({ active: false }); // 「すぐ」止める（output なし）
    const add1 = node.calls.filter((c) => c.name === 'addBuffers')[0]!;
    expect(add1.args[1]).toHaveLength(2);
    (add1.args[1] as ArrayBuffer[]).forEach((b, i) => expect(b).toBe(bufs1[i]));
    expect(b1.getChannelData(0).length).toBe(0);
    expect(b1.getChannelData(1).length).toBe(0);
    expect(b2.getChannelData(0).length).toBe(0);
    expect(b1.length).toBe(48000); // length は残る
    expect(deck.loaded).toBe(true);
    expect(deck.durationSec).toBeCloseTo(0.5, 9);
  });

  it('モノラルは1本だけ渡す。3本以上は先頭の2本だけ', async () => {
    const { node, deck } = await setup();
    await deck.load(makeBuf(4800, 1));
    expect((node.calls.find((c) => c.name === 'addBuffers')!.args[0] as unknown[]).length).toBe(1);
    await deck.load(makeBuf(4800, 3));
    const adds = node.calls.filter((c) => c.name === 'addBuffers');
    expect((adds[1]!.args[0] as unknown[]).length).toBe(2);
  });

  it('前の曲が再生中なら、止めて表を空にしてから入れ替える', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(2);
    ctx.currentTime = 2;
    expect(deck.positionAt(2)).not.toBeNull();
    await deck.load(makeBuf(480000));
    expect(deck.segments()).toHaveLength(0);
    expect(deck.positionAt(2)).toBeNull();
    expect(deck.rateAt(2)).toBe(0);
  });

  it('転送済み（空）の AudioBuffer は例外。ノードには何も送らない', async () => {
    const { node, deck } = await setup();
    const b = makeBuf(4800);
    await deck.load(b);
    const n = node.calls.length;
    await expect(deck.load(b)).rejects.toThrow(/転送済み/);
    expect(node.calls.length).toBe(n);
  });

  it('サンプリング周波数が AudioContext と違えば例外', async () => {
    const { deck } = await setup();
    await expect(deck.load(makeBuf(4800, 2, 44100))).rejects.toThrow(/サンプリング周波数/);
  });

  it('addBuffers の返す長さが曲と1サンプルを越えて違えば、捨ててから例外', async () => {
    const { node, deck } = await setup({ extraSamples: 5 });
    await expect(deck.load(makeBuf(4800))).rejects.toThrow(/一致しません/);
    expect(names(node.calls).slice(-1)).toEqual(['dropBuffers']);
    expect(deck.loaded).toBe(false);
    // 1サンプル以内なら通る
    const ok = await setup({ extraSamples: 1 });
    await expect(ok.deck.load(makeBuf(4800))).resolves.toBeUndefined();
  });

  it('転送が例外になるブラウザだけ、複製に切り替えて警告を出す', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { node, deck } = await setup({ failTransfer: true });
    const b = makeBuf(4800);
    await deck.load(b);
    const adds = node.calls.filter((c) => c.name === 'addBuffers');
    expect(adds).toHaveLength(2);
    expect(adds[1]!.args[1]).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(deck.loaded).toBe(true);
  });

  it('unload：止める → dropBuffers。曲は空、表も空', async () => {
    const { node, deck } = await setup();
    await deck.load(makeBuf(4800));
    node.calls.length = 0;
    await deck.unload();
    expect(names(node.calls)).toEqual(['schedule', 'dropBuffers']);
    expect(deck.loaded).toBe(false);
    expect(deck.durationSec).toBe(0);
    await expect(deck.start(0)).rejects.toThrow(/曲が入っていない/);
  });

  it('ノードは作り直さない（factory は createDeck で1回だけ）', async () => {
    const ctx = makeCtx();
    const node = makeFakeNode(ctx);
    const factory = vi.fn(async () => node as unknown as StretchNode);
    const deck = await createDeck({ ctx: ctx as unknown as AudioContext, outputNow: () => 0 }, 'B', { factory });
    for (let i = 0; i < 3; i++) await deck.load(makeBuf(4800));
    await deck.unload();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(deck.id).toBe('B');
    expect(deck.output).toBe(deck.gate);                  // ノード → 開け閉め → 出力
    expect(node.calls.filter((c) => c.name === 'connect')).toHaveLength(1);
  });
});

describe('start／stop', () => {
  it('先読みは、cheaper の出力側の遅延 0.09s に余裕を足したもの（頭出し 0.15s、大きな変更 0.12s）', () => {
    expect(STRETCH_OUTPUT_LATENCY).toBe(0.09);
    expect(LEAD_START).toBeCloseTo(0.15, 12);
    expect(LEAD_CHANGE).toBeCloseTo(0.12, 12);
  });

  it('start：at 省略は now+LEAD_START、近すぎる at は now+LEAD_START まで遅らせる、遠い at はそのまま', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    const outs: number[] = [];
    for (const at of [undefined, 1.03, 1.1, 3]) {
      ctx.currentTime = 1;
      await deck.start(5, at);
      outs.push(deck.segments().at(-1)!.output);
      ctx.currentTime = 4; await deck.stop(); // 次の頭出しの前に止めて、予約を残さない
    }
    expect(outs[0]).toBeCloseTo(1 + LEAD_START, 12);
    expect(outs[1]).toBeCloseTo(1 + LEAD_START, 12);
    expect(outs[2]).toBeCloseTo(1 + LEAD_START, 12);
    expect(outs[3]).toBe(3);
  });

  it('start は、そのときの速度とキーロックの semitones を送る', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.setRate(1.04);
    await deck.setKeylock(false);
    await deck.start(5);
    const last = sched(node.calls).at(-1)!;
    expect(last.active).toBe(true);
    expect(last.input).toBe(5);
    expect(last.rate).toBe(1.04);
    expect(last.semitones).toBeCloseTo(12 * Math.log2(1.04), 12);
  });

  it('曲が入っていない、位置が数でない start は例外', async () => {
    const { deck } = await setup();
    await expect(deck.start(0)).rejects.toThrow(/曲が入っていない/);
    await deck.load(makeBuf(4800));
    await expect(deck.start(NaN)).rejects.toThrow(/数ではありません/);
  });

  it('位置と速度は、予約した区間から計算する', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    expect(deck.positionAt(1.4)).toBeNull();
    expect(deck.positionAt(1.5)).toBeCloseTo(10, 12);
    expect(deck.positionAt(3.5)).toBeCloseTo(12, 12);
    expect(deck.rateAt(3.5)).toBe(1);
    // 2.0 に速度を変える（すぐ）→ 位置は連続、以降は 1.04 倍
    ctx.currentTime = 2;
    await deck.setRate(1.04);
    expect(deck.positionAt(2)).toBeCloseTo(10.5, 12);
    expect(deck.positionAt(3)).toBeCloseTo(10.5 + 1.04, 12);
    expect(deck.rateAt(3)).toBe(1.04);
    expect(deck.positionAt(1.9)).toBeCloseTo(10.4, 12); // 変更の前は元の速度
  });

  it('stop：at 省略は now+LEAD_CHANGE（stopTimeFor と同じ）。止めたあとは位置 null、止まった位置は heldPositionAt', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    expect(deck.stopTimeFor()).toBeCloseTo(3.12, 12);
    expect(deck.stopTimeFor(3.05)).toBeCloseTo(3.12, 12);
    expect(deck.stopTimeFor(8)).toBe(8);
    await deck.stop();
    expect(sched(node.calls).at(-1)!.output).toBeCloseTo(3 + LEAD_CHANGE, 12);
    expect(deck.positionAt(3.1)).toBeCloseTo(10 + 1.6, 12);
    expect(deck.positionAt(3.13)).toBeNull();
    expect(deck.rateAt(3.13)).toBe(0);
    expect(deck.heldPositionAt(5)).toBeCloseTo(10 + 1.62, 12);
    await deck.stop(8);   // 3.12 の停止のあとの予約：3.12 を過ぎてから送る
    expect(deck.segments().at(-1)!.output).toBe(8);
    expect(deck.deferredCount).toBe(1);
  });

  it('stop(at)：時刻は呼んだときに決める。順番待ちで 20ms まで遅れても同じ時刻に止める', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    const T = deck.stopTimeFor();
    const p = deck.stop(T);
    ctx.currentTime = 3.015;                       // stop の処理が始まる前に時間が進んだ
    await p;
    expect(deck.segments().at(-1)!.output).toBeCloseTo(T, 12);
  });

  it('止めてから start し直すと、別の位置から再開する', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    await deck.stop(3.2);
    ctx.currentTime = 4;
    await deck.start(deck.heldPositionAt(4)!, 4.5);
    expect(deck.positionAt(4.5)).toBeCloseTo(10 + 1.7, 12);
    expect(deck.positionAt(5.5)).toBeCloseTo(10 + 2.7, 12);
  });
});

describe('速度・キーロック', () => {
  it('キーロックは semitones=0、オフは 12·log2(rate)', () => {
    expect(semitonesFor(1.08, true)).toBe(0);
    expect(semitonesFor(1.08, false)).toBeCloseTo(1.3324, 3);
    expect(semitonesFor(0.92, false)).toBeLessThan(0);
    expect(semitonesFor(1, false)).toBe(0);
  });

  it('setKeylock：位置は連続（rate は同じ、semitones だけ変わる）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.setRate(1.08);
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    const before = deck.positionAt(3.5)!;
    await deck.setKeylock(false);
    expect(sched(node.calls).at(-1)!.semitones).toBeCloseTo(12 * Math.log2(1.08), 12);
    expect(deck.positionAt(3.5)).toBeCloseTo(before, 12);
    ctx.currentTime = 4;
    await deck.setKeylock(true);
    expect(sched(node.calls).at(-1)!.semitones).toBe(0);
    expect(deck.positionAt(5)).toBeCloseTo(10 + 3.5 * 1.08, 12);
  });

  it('キーロックがオフのとき、setRate は semitones も一緒に送る', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(4800));
    ctx.currentTime = 1;
    await deck.setKeylock(false);
    await deck.setRate(0.95);
    expect(sched(node.calls).at(-1)!.semitones).toBeCloseTo(12 * Math.log2(0.95), 12);
  });

  it('setRate に at：now+LEAD_CHANGE 以上先に予約する', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(0, 1.5);
    ctx.currentTime = 2;
    await deck.setRate(1.08, { at: 2.01 });
    expect(sched(node.calls).at(-1)!.output).toBeCloseTo(2 + LEAD_CHANGE, 12);
    expect(sched(node.calls).at(-1)!.input).toBeCloseTo(0.62, 12);   // 位置は予約の時刻まで続けたもの
    ctx.currentTime = 3;
    await deck.setRate(1.0, { at: 3.5 });
    expect(sched(node.calls).at(-1)!.output).toBe(3.5);
    // 予約の時刻より前は元の速度、あとは新しい速度
    expect(deck.rateAt(3.4)).toBe(1.08);
    expect(deck.rateAt(3.5)).toBe(1.0);
  });

  it('正でない速度は拒否する', async () => {
    const { deck } = await setup();
    await expect(deck.setRate(0)).rejects.toThrow();
    await expect(deck.setRate(NaN)).rejects.toThrow();
    await expect(deck.setRate(-1)).rejects.toThrow();
  });

  it('つまみの連続：待っているあいだの setRate は1回にまとめ、最新の値を送る。すべて解決する', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(0, 1.5);
    ctx.currentTime = 2;
    const n0 = sched(node.calls).length;
    const ps = [1.01, 1.02, 1.03, 1.04].map((r) => deck.setRate(r));
    await Promise.all(ps);
    const sent = sched(node.calls).slice(n0);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.rate).toBe(1.04);
    expect(sent[0]!.output).toBeUndefined(); // すぐ反映
    // 次の呼び出しは、またすぐ送られる
    await deck.setRate(1.05);
    expect(sched(node.calls).at(-1)!.rate).toBe(1.05);
  });

  it('途中の操作が失敗しても、あとの操作は続けられる', async () => {
    const { ctx, deck } = await setup();
    await expect(deck.start(0)).rejects.toThrow();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await expect(deck.start(0)).resolves.toBeUndefined();
  });
});

describe('先の予約：それぞれ自分の時刻で表を読み書きする（FIX-A の3）', () => {
  it('start の直後（予約より前）のつまみ：いま鳴っている区間と頭出しの両方に効く。頭出しは取り消されない', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10); // output 1.15
    ctx.currentTime = 1.02;
    await deck.setRate(1.04);
    const last = sched(node.calls).at(-1)!;
    expect(last).toMatchObject({ output: 1 + LEAD_START, input: 10, active: true, rate: 1.04 });
    expect(deck.segments().filter((s) => s.output > 1.02)).toHaveLength(1);
    expect(deck.positionAt(1.15)).toBeCloseTo(10, 12);
    expect(deck.positionAt(2.15)).toBeCloseTo(10 + 1.04, 12);
    expectMirrors(deck, node);
  });

  it('start の直後の setKeylock も同じ', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10);
    ctx.currentTime = 1.03;
    await deck.setKeylock(false);
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 1 + LEAD_START, input: 10, active: true });
    expect(deck.positionAt(2.15)).toBeCloseTo(11, 12);
    expectMirrors(deck, node);
  });

  it('止める予約の前のつまみ：止まるまでの区間にも効き、止める予約は残る（送り直す）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    await deck.stop();                     // 3.12
    ctx.currentTime = 3.02;
    await deck.setRate(1.04);
    expect(deck.rateAt(3.05)).toBe(1.04);
    expect(deck.positionAt(3.13)).toBeNull();
    // 止まる位置は、3.02 までは速度1、そこから 1.04 倍
    // （すぐ反映の区間は、先の予約があるので1サンプル前から始まる）
    expect(deck.heldPositionAt(4)).toBeCloseTo(10 + 1.52 + 0.1 * 1.04, 5);
    expect(sched(node.calls).at(-1)).toMatchObject({ active: false });
    expectMirrors(deck, node);
  });

  it('start の直後の stop は、頭出しを取り消す（鳴らない）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10);
    ctx.currentTime = 1.02;
    await deck.stop();                     // 1.14 < 1.15：頭出しより前に止める予約 → 頭出しは置き換えられる
    expect(deck.positionAt(1.5)).toBeNull();
    expect(deck.rateAt(1.5)).toBe(0);
    expect(deck.segments().every((s) => !s.active)).toBe(true);
    expectMirrors(deck, node);
  });

  it('at の予約：頭出しの予約より後ろの at は、頭出しを残したまま at で効く（あとから送る）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    await deck.setRate(1.04, { at: 2 });
    // 写し：1.5 に頭出し（速度1）、2.0 から 1.04 倍
    expect(deck.rateAt(1.7)).toBe(1);
    expect(deck.positionAt(2)).toBeCloseTo(10.5, 12);
    expect(deck.rateAt(2.1)).toBe(1.04);
    expect(deck.positionAt(3)).toBeCloseTo(10.5 + 1.04, 12);
    // worklet に置ける先の予約は1つ：2つ目は待たせる
    expect(deck.deferredCount).toBe(1);
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 1.5, input: 10, rate: 1 });
    expectMirrors(deck, node);
    ctx.currentTime = 1.4;
    await deck.flushDeferred();          // まだ頭出しの前：送らない
    expect(deck.deferredCount).toBe(1);
    ctx.currentTime = 1.6;
    await deck.flushDeferred();
    expect(deck.deferredCount).toBe(0);
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 2, rate: 1.04, active: true });
    expect(sched(node.calls).at(-1)!.input).toBeCloseTo(10.5, 12);
    expectMirrors(deck, node);
    expect(deck.rateAt(1.7)).toBe(1);
  });

  it('at の予約：at より後ろの予約は置き換える', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 2;
    await deck.stop(3);
    await deck.setRate(1.04, { at: 2.5 });   // 3.0 の停止は置き換えられる
    expect(deck.positionAt(3.5)).toBeCloseTo(11 + 1.04, 12);
    expect(deck.segments().some((s) => !s.active && s.output > 2)).toBe(false);
    expectMirrors(deck, node);
  });

  it('at の予約のあとのつまみ・キーロックは、at までの速度を変えず、at の予約の速度も変えない', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.2);
    ctx.currentTime = 1.5;
    await deck.setRate(1.08, { at: 2 });
    await deck.setKeylock(false);
    expect(deck.rateAt(1.7)).toBe(1);                       // at より前に 1.08 が効いていない
    expect(sched(node.calls).at(-2)).toMatchObject({ rate: 1, semitones: 0 });   // いまの区間はキーロックだけ変わる
    ctx.currentTime = 1.6;
    await deck.setRate(1.02);                               // つまみ
    expect(deck.rateAt(1.7)).toBe(1.02);
    expect(deck.rateAt(2.1)).toBe(1.08);                    // at の予約は残る
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 2, rate: 1.08 });
    expect(sched(node.calls).at(-1)!.semitones).toBeCloseTo(12 * Math.log2(1.08), 12);
    expect(deck.positionAt(2)).toBeCloseTo(10 + 0.4 + 0.4 * 1.02, 5);   // つまみは1サンプル前から
    expectMirrors(deck, node);
  });

  it('同じ時刻の予約は重ねる（start(x, T) のあとの setRate(r, {at: T}) は、T から x を r 倍で）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 2);
    await deck.setRate(1.04, { at: 2 });
    expect(deck.positionAt(2)).toBeCloseTo(10, 12);
    expect(deck.rateAt(2)).toBe(1.04);
    expect(deck.deferredCount).toBe(0);
    expectMirrors(deck, node);
  });

  it('待たせた予約が間に合わなくなったら、送れるいちばん早い時刻にずらす', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    await deck.setRate(1.04, { at: 1.55 });   // 頭出しとの間が出力側の遅延より短い
    ctx.currentTime = 1.51;
    await deck.flushDeferred();
    const last = deck.segments().at(-1)!;
    expect(last.output).toBeCloseTo(1.51 + LEAD_CHANGE, 12);
    expect(last.input).toBeCloseTo(10 + 0.01 + LEAD_CHANGE, 12);
    expect(deck.deferredCount).toBe(0);
    expectMirrors(deck, node);
  });

  it('再生中に先の予約（at 付きの速度）があるとき、それより前に止めると、その予約は置き換えられる', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    await deck.setRate(2, { at: 3.5 }); // 先の予約
    ctx.currentTime = 3.1;
    await deck.stop(3.25);               // 予約は取り消される
    expect(deck.positionAt(3.25)).toBeNull();
    expect(deck.heldPositionAt(4)).toBeCloseTo(10 + 1.75, 12); // 速度 1 のまま 3.25 まで
    expectMirrors(deck, node);
  });

  it('写しの送った部分は、ライブラリの表と同じ操作列で一致する（ランダムな操作列）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    ctx.currentTime = 1;
    await deck.start(20);
    let maxDeferred = 0;
    for (let i = 0; i < 400; i++) {
      ctx.currentTime += [0, 0.003, 0.016, 0.03, 0.08, 0.2][Math.floor(rnd() * 6)]!;
      const r = rnd();
      if (r < 0.4) await deck.setRate(0.9 + rnd() * 0.2);
      else if (r < 0.5) await deck.setKeylock(rnd() < 0.5);
      else if (r < 0.65) await deck.setRate(0.9 + rnd() * 0.2, { at: ctx.currentTime + rnd() * 0.6 });
      else if (r < 0.75) await deck.start(20 + rnd() * 100, ctx.currentTime + rnd() * 0.6);
      else if (r < 0.85) await deck.stop(rnd() < 0.5 ? undefined : ctx.currentTime + rnd() * 0.6);
      else await deck.flushDeferred();
      maxDeferred = Math.max(maxDeferred, deck.deferredCount);
      expectMirrors(deck, node);
      // worklet に送った先の予約は、いつも1つ以下
      const sent = deck.segments().slice(0, deck.segments().length - deck.deferredCount);
      expect(sent.filter((s) => s.output > ctx.currentTime + 1e-9).length).toBeLessThanOrEqual(1);
      // 表は output の昇順
      const outs = deck.segments().map((s) => s.output);
      expect(outs.every((o, k) => k === 0 || o > outs[k - 1]!)).toBe(true);
    }
    expect(maxDeferred).toBeGreaterThan(0);   // 待たせる場合も通った
  });
});

describe('開け閉め（gate、FIX-A の2・4）', () => {
  it('頭出しの時刻に開ききり（GATE_RAMP の直線）、止める時刻に閉じきる', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    node.calls.length = 0;
    await deck.start(10, 1.5);
    expect(gate(node.calls).slice(-2)).toEqual([['set', 0, 1.5 - GATE_RAMP], ['ramp', 1, 1.5]]);
    ctx.currentTime = 2;
    node.calls.length = 0;
    await deck.stop(2.5);
    expect(gate(node.calls).slice(-2)).toEqual([['set', 1, 2.5 - GATE_RAMP], ['ramp', 0, 2.5]]);
    // 止める予約を置き換えたら、閉じる予定も消える（hold で作り直す）
    node.calls.length = 0;
    await deck.setRate(1.04, { at: 2.3 });
    expect(gate(node.calls)).toEqual([['hold', 2]]);
  });

  it('止まっている状態からの頭出しは、閉じたまま PREROLL 前から同じ線の上で鳴らす（表は予約の時刻のまま）', async () => {
    const { ctx, node, deck } = await setup({ prerollSec: PREROLL });
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 1.5 - PREROLL, active: true, rate: 1 });
    expect(sched(node.calls).at(-1)!.input).toBeCloseTo(10 - PREROLL, 12);
    expect(deck.positionAt(1.4)).toBeNull();                 // 表では 1.5 まで止まっている
    expect(deck.segments().at(-1)).toMatchObject({ output: 1.5, input: 10 });
    expect(gate(node.calls).slice(-2)).toEqual([['set', 0, 1.5 - GATE_RAMP], ['ramp', 1, 1.5]]);
    // 止める予約の直後の頭出しは、止める予約より前には戻さない
    ctx.currentTime = 2;
    await deck.stop(2.2);
    await deck.start(20, 2.35);
    ctx.currentTime = 2.21;
    await deck.flushDeferred();
    const last = sched(node.calls).at(-1)!;
    expect(last.output).toBeCloseTo(2.2 + 1 / 48000, 9);
    expect(last.input).toBeCloseTo(20 - (2.35 - last.output!), 9);
    // 鳴っている状態からの頭出し（飛ぶ）は、そのまま
    ctx.currentTime = 3;
    await deck.start(30, 3.5);
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 3.5, input: 30 });
  });

  it('load・unload は、閉じてから止めて曲を捨てる', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 2;
    for (const op of [() => deck.load(makeBuf(4800)), () => deck.unload()]) {
      node.calls.length = 0;
      await op();
      const seq = node.calls.map((c) => c.name);
      expect(seq.slice(0, 2)).toEqual(['gate:hold', 'gate:ramp']);
      expect(node.calls[1]!.args).toEqual([0, 2 + GATE_RAMP]);
      expect(seq.indexOf('gate:ramp')).toBeLessThan(seq.indexOf('schedule'));
      expect(seq.indexOf('schedule')).toBeLessThan(seq.indexOf('dropBuffers'));
    }
  });
});

describe('履歴', () => {
  it('keepHistorySec を越えた過去の区間は捨てる（鳴っている区間は残す）', async () => {
    const ctx = makeCtx();
    const node = makeFakeNode(ctx);
    const deck = await createDeck({ ctx: ctx as unknown as AudioContext, outputNow: () => 0 }, 'A',
      { factory: async () => node as unknown as StretchNode, keepHistorySec: 2 });
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(0, 1.2);
    for (let i = 0; i < 600; i++) { ctx.currentTime += 0.016; await deck.setRate(1 + (i % 10) * 0.001); }
    // 約9.6秒ぶん動かしたが、残るのは直近2秒ぶん（約125区間）ほど
    expect(deck.segments().length).toBeLessThan(140);
    const t = ctx.currentTime;
    expect(deck.positionAt(t)).not.toBeNull();
    expect(deck.positionAt(t - 1)).not.toBeNull();
  });
});

describe('dispose', () => {
  it('切り離したあとの操作は拒否する', async () => {
    const { node, deck } = await setup();
    await deck.load(makeBuf(4800));
    deck.dispose();
    deck.dispose();
    expect(names(node.calls).filter((n) => n === 'disconnect')).toHaveLength(1);
    await expect(deck.start(0)).rejects.toThrow(/dispose/);
    await expect(deck.load(makeBuf(4800))).rejects.toThrow(/dispose/);
  });

  it('閉じて止め、worklet の曲を捨てる（docs/specs/memory.md）。表も空にする', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(48000));
    ctx.currentTime = 1;
    await deck.start(0, 1.5);
    node.calls.length = 0;
    deck.dispose();
    await expect(deck.start(0)).rejects.toThrow(/dispose/);   // 順番待ちのあとで捨てる
    const seq = names(node.calls);
    expect(seq).toContain('dropBuffers');
    expect(seq.indexOf('schedule')).toBeLessThan(seq.indexOf('dropBuffers'));
    expect(gate(node.calls).slice(0, 2)).toEqual([['hold', 1], ['ramp', 0, 1 + GATE_RAMP]]);
    expect(node.end).toBe(0);
    expect(node.kept).toHaveLength(0);
    expect(deck.segments()).toHaveLength(0);
    expect(deck.loaded).toBe(false);
  });
});
