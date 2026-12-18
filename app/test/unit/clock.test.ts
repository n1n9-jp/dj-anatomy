import { afterEach, describe, expect, it, vi } from 'vitest';
import { clockOf, outputTimeOf } from '../../src/audio/clock';

/** getOutputTimestamp を持つ偽の AudioContext */
function fakeCtx(o: { currentTime: number; state?: string; ts?: { contextTime: number; performanceTime: number }; baseLatency?: number; outputLatency?: number }) {
  return {
    currentTime: o.currentTime, state: o.state ?? 'running', baseLatency: o.baseLatency ?? 0.01, outputLatency: o.outputLatency ?? 0.03,
    getOutputTimestamp: () => o.ts ?? { contextTime: 0, performanceTime: 0 },
  } as unknown as BaseAudioContext;
}

afterEach(() => { vi.restoreAllMocks(); });

describe('outputTimeOf（いまスピーカーに出ている音の時刻）', () => {
  it('OfflineAudioContext（getOutputTimestamp なし）は currentTime', () => {
    expect(outputTimeOf({ currentTime: 1.5 } as unknown as BaseAudioContext)).toBe(1.5);
  });

  it('contextTime を、performance.now との差で外挿する', () => {
    vi.spyOn(performance, 'now').mockReturnValue(10_000);
    // 100ms前に、音の時刻が 4.0 だった → いまは 4.1
    expect(outputTimeOf(fakeCtx({ currentTime: 4.14, ts: { contextTime: 4.0, performanceTime: 9_900 } }))).toBeCloseTo(4.1, 9);
  });

  it('currentTime は越えない', () => {
    vi.spyOn(performance, 'now').mockReturnValue(10_000);
    expect(outputTimeOf(fakeCtx({ currentTime: 4.05, ts: { contextTime: 4.0, performanceTime: 9_900 } }))).toBe(4.05);
  });

  it('止まっているあいだは外挿しない', () => {
    vi.spyOn(performance, 'now').mockReturnValue(10_000);
    expect(outputTimeOf(fakeCtx({ currentTime: 4, state: 'suspended', ts: { contextTime: 3, performanceTime: 1 } }))).toBe(4);
  });

  it('タイムスタンプがまだない（0, 0）ときは、currentTime から遅延を引く', () => {
    expect(outputTimeOf(fakeCtx({ currentTime: 0.5 }))).toBeCloseTo(0.46, 9);
    expect(outputTimeOf(fakeCtx({ currentTime: 0.02 }))).toBe(0);
  });
});

describe('clockOf', () => {
  it('outputNow は単調に進む（更新の継ぎ目で逆戻りしない）', () => {
    const now = vi.spyOn(performance, 'now');
    const ctx = fakeCtx({ currentTime: 5, ts: { contextTime: 4.0, performanceTime: 1000 } });
    const clock = clockOf(ctx);
    now.mockReturnValue(1100);
    const a = clock.outputNow(); // 4.1
    // 次の更新で、少し古い値が来た
    (ctx as unknown as { getOutputTimestamp: () => unknown }).getOutputTimestamp = () => ({ contextTime: 4.0, performanceTime: 1050 });
    now.mockReturnValue(1110);
    const b = clock.outputNow(); // 4.06 → a より戻らない
    expect(a).toBeCloseTo(4.1, 9);
    expect(b).toBe(a);
    expect(clock.ctx).toBe(ctx);
  });
});
