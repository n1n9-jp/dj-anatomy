// deck.ts を、signalsmith-stretch の schedule() の規則（SignalsmithStretch.mjs 87〜126行）を写した偽のノードで確かめる。
// 本物のノードでの測定は test/browser/deck.test.mjs。
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDeck, semitonesFor, LEAD_CHANGE, LEAD_START, type Deck } from '../../src/audio/deck';
import type { StretchNode } from 'signalsmith-stretch';

interface Call { name: string; args: unknown[] }
interface Seg { active: boolean; input: number; output: number; rate: number; semitones: number }

/** 偽の時計。currentTime は、メインスレッドと worklet で同じ値にする */
function makeCtx() { return { currentTime: 0, sampleRate: 48000 }; }

/** ライブラリの worklet 側の schedule／dropBuffers／addBuffers を写した偽のノード */
function makeFakeNode(ctx: { currentTime: number; sampleRate: number }, { failTransfer = false, extraSamples = 0 } = {}) {
  const calls: Call[] = [];
  const timeMap: Seg[] = [{ active: false, input: 0, output: 0, rate: 1, semitones: 0 }];
  let end = 0;
  const kept: Float32Array[][] = [];
  const node = {
    calls, timeMap, kept,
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
    disconnect() { calls.push({ name: 'disconnect', args: [] }); },
  };
  return node;
}

function makeBuf(length: number, channels: 1 | 2 | 3 = 2, sampleRate = 48000) {
  const data = Array.from({ length: channels }, (_, c) => Float32Array.from({ length }, (_, i) => (c + 1) * 0.001 * (i % 7)));
  return { sampleRate, length, numberOfChannels: channels, duration: length / sampleRate, getChannelData: (c: number) => data[c]! } as unknown as AudioBuffer;
}

async function setup(opts: Parameters<typeof makeFakeNode>[1] = {}) {
  const ctx = makeCtx();
  const node = makeFakeNode(ctx, opts);
  const deck = await createDeck({ ctx: ctx as unknown as AudioContext, outputNow: () => ctx.currentTime }, 'A',
    { factory: async () => node as unknown as StretchNode, keepHistorySec: Infinity });
  return { ctx, node, deck };
}
const names = (calls: Call[]) => calls.map((c) => c.name);
const sched = (calls: Call[]) => calls.filter((c) => c.name === 'schedule').map((c) => c.args[0] as Partial<Seg>);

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
    expect(deck.output).toBe(node);
  });
});

describe('start／stop', () => {
  it('start：at 省略は now+0.1、近すぎる at は now+0.1 まで遅らせる、遠い at はそのまま', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(5);
    await deck.start(5, 1.03);
    await deck.start(5, 1.1);
    await deck.start(5, 3);
    const outs = sched(node.calls).slice(1).map((s) => s.output!);
    expect(outs[0]).toBeCloseTo(1 + LEAD_START, 12);
    expect(outs[1]).toBeCloseTo(1 + LEAD_START, 12);
    expect(outs[2]).toBeCloseTo(1.1, 12);
    expect(outs[3]).toBe(3);
    expect(LEAD_START).toBe(0.1);
    expect(LEAD_CHANGE).toBe(0.07);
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

  it('stop：at 省略は now+0.07。止めたあとは位置 null、止まった位置は heldPositionAt', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    await deck.stop();
    expect(sched(node.calls).at(-1)!.output).toBeCloseTo(3 + LEAD_CHANGE, 12);
    expect(deck.positionAt(3.05)).toBeCloseTo(10 + 1.55, 12);
    expect(deck.positionAt(3.1)).toBeNull();
    expect(deck.rateAt(3.1)).toBe(0);
    expect(deck.heldPositionAt(5)).toBeCloseTo(10 + 1.57, 12);
    await deck.stop(8);
    expect(sched(node.calls).at(-1)!.output).toBe(8);
  });

  it('止めてから start し直すと、別の位置から再開する', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    await deck.stop(3.1);
    ctx.currentTime = 4;
    await deck.start(deck.heldPositionAt(4)!, 4.5);
    expect(deck.positionAt(4.5)).toBeCloseTo(10 + 1.6, 12);
    expect(deck.positionAt(5.5)).toBeCloseTo(10 + 2.6, 12);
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

  it('setRate に at：now+0.07 以上先に予約する', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(0, 1.5);
    ctx.currentTime = 2;
    await deck.setRate(1.08, { at: 2.01 });
    expect(sched(node.calls).at(-1)!.output).toBeCloseTo(2 + LEAD_CHANGE, 12);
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

describe('先の予約（頭出しなど）を、あとの呼び出しで消さない', () => {
  it('start の直後（予約より前）の setRate は、予約に畳み込む。頭出しは取り消されない', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10); // output 1.1
    ctx.currentTime = 1.02;
    await deck.setRate(1.04);
    const last = sched(node.calls).at(-1)!;
    expect(last).toMatchObject({ output: 1.1, input: 10, active: true, rate: 1.04 });
    expect(deck.segments().filter((s) => s.output > 1.02)).toHaveLength(1);
    expect(deck.positionAt(1.1)).toBeCloseTo(10, 12);
    expect(deck.positionAt(2.1)).toBeCloseTo(10 + 1.04, 12);
    // ライブラリの表の末尾と同じ内容（ライブラリは load の止めた区間を持ち続けるが、写しは load で空にする）
    const ours = deck.segments().map((s) => [s.output, s.input, s.rate, s.active]);
    const lib = node.timeMap.map((s) => [s.output, s.input, s.rate, s.active]).slice(-ours.length);
    expect(ours).toEqual(lib);
  });

  it('start の直後の setKeylock も同じ', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10);
    ctx.currentTime = 1.03;
    await deck.setKeylock(false);
    expect(sched(node.calls).at(-1)).toMatchObject({ output: 1.1, input: 10, active: true });
    expect(deck.positionAt(2.1)).toBeCloseTo(11, 12);
  });

  it('start の直後の stop は、頭出しを取り消す（鳴らない）', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10);
    ctx.currentTime = 1.02;
    await deck.stop();
    expect(deck.positionAt(1.5)).toBeNull();
    expect(deck.rateAt(1.5)).toBe(0);
    expect(deck.segments().every((s) => !s.active || s.output <= 1.02)).toBe(true);
  });

  it('再生中に先の予約（at 付きの速度）があるとき、止めると、その予約がなかったときの位置で止まる', async () => {
    const { ctx, deck } = await setup();
    await deck.load(makeBuf(480000));
    ctx.currentTime = 1;
    await deck.start(10, 1.5);
    ctx.currentTime = 3;
    await deck.setRate(2, { at: 3.5 }); // 先の予約
    ctx.currentTime = 3.1;
    await deck.stop(3.2);               // 予約は取り消される
    expect(deck.positionAt(3.2)).toBeNull();
    expect(deck.heldPositionAt(4)).toBeCloseTo(10 + 1.7, 12); // 速度 1 のまま 3.2 まで
  });

  it('写しは、ライブラリの表と同じ操作列で、末尾が一致する（ランダムな操作列）', async () => {
    const { ctx, node, deck } = await setup();
    await deck.load(makeBuf(480000));
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    ctx.currentTime = 1;
    await deck.start(20);
    for (let i = 0; i < 300; i++) {
      ctx.currentTime += [0.003, 0.016, 0.03, 0.08, 0.2][Math.floor(rnd() * 5)]!;
      const r = rnd();
      if (r < 0.5) await deck.setRate(0.9 + rnd() * 0.2);
      else if (r < 0.65) await deck.setKeylock(rnd() < 0.5);
      else if (r < 0.8) await deck.setRate(0.9 + rnd() * 0.2, { at: ctx.currentTime + 0.07 + rnd() * 0.3 });
      else if (r < 0.9) await deck.start(20 + rnd() * 100, ctx.currentTime + rnd() * 0.5);
      else await deck.stop(rnd() < 0.5 ? undefined : ctx.currentTime + 0.1);
    }
    const lib = node.timeMap.map((s) => [s.output, s.rate, s.active]);
    const ours = deck.segments().slice(-lib.length).map((s) => [s.output, s.rate, s.active]);
    expect(ours).toEqual(lib);
    // 先の予約は、いつも1つ以下
    expect(deck.segments().filter((s) => s.output > ctx.currentTime).length).toBeLessThanOrEqual(1);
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
});
