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
function run(r: AnalyzeRequest, drift?: Parameters<typeof handleAnalyze>[2]): AnalyzeResponse[] {
  const out: AnalyzeResponse[] = [];
  handleAnalyze(r, (x) => out.push(x), drift);
  return out;
}

describe('handleAnalyze', () => {
  it('progress を数回送り、最後に result（analyzer、waveform、bars、drift: null）', () => {
    const out = run(req());
    const last = out[out.length - 1]!;
    expect(last.type).toBe('result');
    const prog = out.filter((o) => o.type === 'progress').map((o) => (o as { ratio: number }).ratio);
    expect(prog.length).toBeGreaterThanOrEqual(3);
    expect(prog[0]).toBe(0);
    for (let i = 1; i < prog.length; i++) expect(prog[i]!).toBeGreaterThan(prog[i - 1]!);
    expect(prog[prog.length - 1]!).toBeLessThan(1);
    expect(out.every((o) => o.trackId === 't1')).toBe(true);
    if (last.type !== 'result') throw new Error();
    const a = last.analysis;
    expect(a.analyzer).toBe(ANALYZER);
    expect(a.analyzer).toMatch(/\/\d+$/);                  // 名前/版
    expect(a.drift).toBeNull();
    expect(a.waveform.pointsPerSec).toBe(100);
    expect(a.waveform.mid.length).toBe(600);
    expect(a.bars.map((b) => b.bar)).toEqual([0, 1, 2]);
  });

  it('beats が null でも result（bars は空）', () => {
    const last = run(req({ beats: null })).pop()!;
    expect(last.type).toBe('result');
    if (last.type === 'result') { expect(last.analysis.bars).toEqual([]); expect(last.analysis.drift).toBeNull(); }
  });

  it('drift の呼び出し口：関数を渡せば、拍があるときだけ呼ばれて drift に入る', () => {
    const seg: DriftSegment[] = [{ fromBeat: 0, toBeat: 16, status: 'ok', offsetMs: 0 }];
    let calls = 0;
    const fn = () => { calls++; return seg; };
    const a = run(req(), fn).pop()!;
    if (a.type !== 'result') throw new Error('result でない');
    expect(a.analysis.drift).toEqual(seg); expect(calls).toBe(1);
    const b = run(req({ beats: null }), fn).pop()!;
    if (b.type !== 'result') throw new Error('result でない');
    expect(b.analysis.drift).toBeNull(); expect(calls).toBe(1);
  });

  it('不正な入力は error（例外にしない）。transfer 済みで空になった場合も', () => {
    for (const r of [req({ channels: [] }), req({ channels: [new Float32Array(0)] }), req({ sampleRate: 0 }),
      req({ channels: [new Float32Array(10), new Float32Array(20)] })]) {
      const out = run(r);
      const last = out[out.length - 1]!;
      expect(last.type).toBe('error');
      if (last.type === 'error') { expect(last.trackId).toBe('t1'); expect(last.message.length).toBeGreaterThan(0); }
      expect(out.some((o) => o.type === 'result')).toBe(false);
    }
  });

  it('drift が例外を投げても error で返す', () => {
    const last = run(req(), () => { throw new Error('boom'); }).pop()!;
    expect(last).toMatchObject({ type: 'error', message: 'boom' });
  });
});
