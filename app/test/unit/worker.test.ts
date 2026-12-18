import { describe, expect, it } from 'vitest';
import { ANALYZER, handleAnalyze } from '../../src/analysis/worker';
import type { AnalyzeRequest, AnalyzeResponse, DriftSegment } from '../../src/types';

const SR = 48000;
function req(over: Partial<AnalyzeRequest> = {}): AnalyzeRequest {
  const ch = new Float32Array(SR * 6);
  for (let i = 0; i < ch.length; i++) ch[i] = 0.5 * Math.sin((2 * Math.PI * 1000 * i) / SR);
  const beats = Float64Array.from({ length: 13 }, (_, i) => i * 0.5);
  return { type: 'analyze', trackId: 't1', sampleRate: SR, channels: [ch, ch], beats, downbeatIndex: 0, ...over };
}
function run(r: AnalyzeRequest, drift?: Parameters<typeof handleAnalyze>[2], warns?: string[]): AnalyzeResponse[] {
  const out: AnalyzeResponse[] = [];
  handleAnalyze(r, (x) => out.push(x), drift, (m) => warns?.push(m));
  return out;
}
const progressOf = (out: AnalyzeResponse[]) => out.filter((o) => o.type === 'progress').map((o) => (o as { ratio: number }).ratio);
const SEG: DriftSegment[] = [{ fromBeat: 0, toBeat: 16, status: 'ok', offsetMs: 0 }];

describe('handleAnalyze', () => {
  it('既定のずれ判定（analyzeDrift）が結線されている：beats ありで drift は配列、analyzer は /2 以上', () => {
    const out = run(req());                                     // drift を渡さない＝本物の analyzeDrift
    const last = out[out.length - 1]!;
    expect(last.type).toBe('result');
    if (last.type !== 'result') throw new Error();
    const a = last.analysis;
    expect(a.analyzer).toBe(ANALYZER);
    expect(a.analyzer).toMatch(/\/\d+$/);                       // 名前/版
    expect(Number(a.analyzer.split('/').pop())).toBeGreaterThanOrEqual(2);
    expect(Array.isArray(a.drift)).toBe(true);
    expect(a.drift!.length).toBeGreaterThanOrEqual(1);
    expect(a.drift![0]).toMatchObject({ fromBeat: 0 });
    expect(['ok', 'off', 'unknown']).toContain(a.drift![0]!.status);
    expect(out.every((o) => o.trackId === 't1')).toBe(true);
    expect(a.waveform.pointsPerSec).toBe(100);
    expect(a.waveform.mid.length).toBe(600);
    expect(a.bars.map((b) => b.bar)).toEqual([1, 2, 3]);
  });

  it('beats が null なら drift は null、ずれ判定は呼ばれない（bars は空）', () => {
    let calls = 0;
    const last = run(req({ beats: null }), () => { calls++; return SEG; }).pop()!;
    expect(last.type).toBe('result');
    if (last.type === 'result') { expect(last.analysis.bars).toEqual([]); expect(last.analysis.drift).toBeNull(); }
    expect(calls).toBe(0);
    // 既定の関数でも同じ
    const l2 = run(req({ beats: null })).pop()!;
    if (l2.type === 'result') expect(l2.analysis.drift).toBeNull(); else throw new Error('result でない');
    // 空の beats も拍なし
    const l3 = run(req({ beats: new Float64Array(0) }), () => { calls++; return SEG; }).pop()!;
    if (l3.type === 'result') expect(l3.analysis.drift).toBeNull(); else throw new Error('result でない');
    expect(calls).toBe(0);
  });

  it('ずれ判定には channels・sampleRate・beats・downbeatIndex が渡り、返った配列がそのまま drift に入る', () => {
    const seen: unknown[][] = [];
    const r = req({ downbeatIndex: 2 });
    const a = run(r, (...args) => { seen.push(args.slice(0, 4)); return SEG; }).pop()!;
    if (a.type !== 'result') throw new Error('result でない');
    expect(a.analysis.drift).toEqual(SEG);
    expect(seen).toHaveLength(1);
    expect(seen[0]![0]).toBe(r.channels); expect(seen[0]![1]).toBe(SR); expect(seen[0]![2]).toBe(r.beats); expect(seen[0]![3]).toBe(2);
    // 判定が null を返す（拍が少ないなど）なら null のまま
    const b = run(req(), () => null).pop()!;
    if (b.type === 'result') expect(b.analysis.drift).toBeNull(); else throw new Error('result でない');
  });

  it('ずれ判定が例外を出しても result を返す：drift は null、波形と小節は入り、理由は warn に残る', () => {
    const warns: string[] = [];
    const out = run(req(), () => { throw new Error('boom'); }, warns);
    const last = out[out.length - 1]!;
    expect(out.some((o) => o.type === 'error')).toBe(false);
    expect(last.type).toBe('result');
    if (last.type !== 'result') throw new Error();
    expect(last.analysis.drift).toBeNull();
    expect(last.analysis.waveform.mid.length).toBe(600);
    expect(last.analysis.bars.map((b) => b.bar)).toEqual([1, 2, 3]);
    expect(warns).toHaveLength(1);
    expect(warns[0]).toContain('boom'); expect(warns[0]).toContain('t1');
    // Error でない値を投げても同じ
    const w2: string[] = [];
    const l2 = run(req(), () => { throw 'plain'; }, w2).pop()!;
    expect(l2.type).toBe('result'); expect(w2[0]).toContain('plain');
  });

  it('progress：0 から単調に増え、1 は送らない。帯域は 0〜0.3、ずれ判定は 0.3〜1 に配分される', () => {
    // 帯域の進みが終わってから、ずれ判定が 0→1 を細かく送る
    let atCall = -1;
    const out: AnalyzeResponse[] = [];
    handleAnalyze(req({ channels: [new Float32Array(SR * 60).fill(0.1)] }), (x) => out.push(x), (_c, _s, _b, _d, onProgress) => {
      atCall = out.length;
      for (let i = 0; i <= 200; i++) onProgress?.(i / 200);
      return SEG;
    }, () => {});
    const prog = progressOf(out);
    expect(prog[0]).toBe(0);
    for (let i = 1; i < prog.length; i++) expect(prog[i]!).toBeGreaterThan(prog[i - 1]!);
    expect(prog.at(-1)!).toBeLessThan(1);
    expect(out.at(-1)!.type).toBe('result');
    expect(prog.length).toBeGreaterThanOrEqual(15);             // 5% 刻みで 20 通ほど
    const before = progressOf(out.slice(0, atCall)), after = progressOf(out.slice(atCall));
    expect(before.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...before)).toBeLessThanOrEqual(0.3 + 1e-9);
    expect(Math.min(...after)).toBeGreaterThanOrEqual(0.3 - 1e-9);
    expect(Math.max(...after)).toBeGreaterThan(0.9);
    // 刻みは 5% 以上
    for (let i = 1; i < prog.length; i++) expect(prog[i]! - prog[i - 1]!).toBeGreaterThanOrEqual(0.05 - 1e-9);
  });

  it('progress：ずれ判定が範囲外や後戻りの値を送っても、後戻りせず 1 に達しない', () => {
    const out = run(req({ channels: [new Float32Array(SR * 30).fill(0.1)] }), (_c, _s, _b, _d, onProgress) => {
      for (const r of [0.5, 0.2, 1.5, -1, 1, 1]) onProgress?.(r);
      return SEG;
    });
    const prog = progressOf(out);
    for (let i = 1; i < prog.length; i++) expect(prog[i]!).toBeGreaterThan(prog[i - 1]!);
    expect(prog.at(-1)!).toBeLessThan(1);
  });

  it('progress：拍がなければ帯域だけで 0〜1 に配分する（0.3 で止まらない）', () => {
    const out = run(req({ beats: null, channels: [new Float32Array(SR * 60).fill(0.1)] }));
    const prog = progressOf(out);
    expect(prog.length).toBeGreaterThanOrEqual(10);
    expect(prog.at(-1)!).toBeGreaterThan(0.6);
    expect(prog.at(-1)!).toBeLessThan(1);
    for (let i = 1; i < prog.length; i++) expect(prog[i]!).toBeGreaterThan(prog[i - 1]!);
  });

  it('不正な入力は error（例外にしない）。transfer 済みで空になった場合も。ずれ判定は呼ばれない', () => {
    let calls = 0;
    for (const r of [req({ channels: [] }), req({ channels: [new Float32Array(0)] }), req({ sampleRate: 0 }),
      req({ channels: [new Float32Array(10), new Float32Array(20)] })]) {
      const out = run(r, () => { calls++; return SEG; });
      const last = out[out.length - 1]!;
      expect(last.type).toBe('error');
      if (last.type === 'error') { expect(last.trackId).toBe('t1'); expect(last.message.length).toBeGreaterThan(0); }
      expect(out.some((o) => o.type === 'result')).toBe(false);
    }
    expect(calls).toBe(0);
  });
});
