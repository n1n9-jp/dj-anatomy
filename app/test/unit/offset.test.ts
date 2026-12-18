import { describe, expect, it } from 'vitest';
import { beatPosAt, offsetMs, type OffsetSource } from '../../src/audio/offset';

/** 一定の速度で進むデッキ：出力時刻 start から、入力位置 input0 を速度 rate で再生 */
function deck(beats: number[], { start = 0, input0 = 0, rate = 1, until = Infinity }: { start?: number; input0?: number; rate?: number; until?: number } = {}): OffsetSource {
  return {
    grid: { beats: Float64Array.from(beats) },
    positionAt: (t) => (t >= start && t < until ? input0 + (t - start) * rate : null),
    rateAt: (t) => (t >= start && t < until ? rate : 0),
  };
}
/** 拍の間隔 beat（秒）で、first から n 拍 */
const grid = (beat: number, n = 400, first = 0) => Array.from({ length: n }, (_, k) => first + k * beat);

const BEAT = 60 / 128;

describe('beatPosAt（拍の一覧の中の位置）', () => {
  const beats = [1, 2, 4, 5];
  it('拍の区間と割合、区間の長さ', () => {
    expect(beatPosAt(beats, 1.5)).toEqual({ k: 0, frac: 0.5, len: 1 });
    expect(beatPosAt(beats, 3)).toEqual({ k: 1, frac: 0.5, len: 2 });
    expect(beatPosAt(beats, 4)).toEqual({ k: 2, frac: 0, len: 1 });
  });
  it('拍の頭ちょうどは割合0', () => {
    for (let k = 0; k < 3; k++) expect(beatPosAt(beats, beats[k]!)!.frac).toBe(0);
  });
  it('両端の外：端の区間の長さで外挿する（負の位置も）', () => {
    expect(beatPosAt(beats, 0.5)).toEqual({ k: 0, frac: -0.5, len: 1 });
    expect(beatPosAt(beats, 6)).toEqual({ k: 2, frac: 2, len: 1 });
    expect(beatPosAt(beats, -9)).toEqual({ k: 0, frac: -10, len: 1 });
  });
  it('拍が2つ未満、区間の長さが0以下なら null', () => {
    expect(beatPosAt([], 1)).toBeNull();
    expect(beatPosAt([3], 1)).toBeNull();
    expect(beatPosAt([1, 2, 2], 5)).toBeNull(); // 最後の区間の長さが0
    expect(beatPosAt([1, 1, 2], 1)).toEqual({ k: 1, frac: 0, len: 1 }); // 同じ拍が重なっていても、長さのある区間を使う
  });
});

describe('offsetMs', () => {
  it('同じ位置にいれば 0', () => {
    const a = deck(grid(BEAT)), b = deck(grid(BEAT));
    expect(offsetMs(a, b, 3.3)).toBeCloseTo(0, 9);
  });

  it('符号：Bが遅れて始まったら正、早ければ負', () => {
    const a = deck(grid(BEAT), { start: 0.2 });
    expect(offsetMs(a, deck(grid(BEAT), { start: 0.22 }), 3)).toBeCloseTo(20, 6);
    expect(offsetMs(a, deck(grid(BEAT), { start: 0.205 }), 3)).toBeCloseTo(5, 6);
    expect(offsetMs(a, deck(grid(BEAT), { start: 0.19 }), 3)).toBeCloseTo(-10, 6);
  });

  it('Aの時刻によらず一定（速度が同じ間は変わらない）', () => {
    const a = deck(grid(BEAT), { start: 0.2 }), b = deck(grid(BEAT), { start: 0.22 });
    for (const t of [0.5, 1.234, 7.7, 30]) expect(offsetMs(a, b, t)).toBeCloseTo(20, 6);
  });

  it('±半拍に畳む：半拍を越えたら、次の拍に近い側（負）になる', () => {
    const a = deck(grid(BEAT), { start: 0 });
    // Bが 0.4 拍遅れ → +0.4 拍、0.6 拍遅れ → −0.4 拍（次の拍に0.4拍早い）
    expect(offsetMs(a, deck(grid(BEAT), { start: 0.4 * BEAT }), 5)).toBeCloseTo(0.4 * BEAT * 1000, 6);
    expect(offsetMs(a, deck(grid(BEAT), { start: 0.6 * BEAT }), 5)).toBeCloseTo(-0.4 * BEAT * 1000, 6);
    // 1拍以上遅れても同じ（何拍目かは問わない）
    expect(offsetMs(a, deck(grid(BEAT), { start: 3 * BEAT + 0.02 }), 5)).toBeCloseTo(20, 6);
    expect(offsetMs(a, deck(grid(BEAT), { start: 3 * BEAT - 0.01 }), 5)).toBeCloseTo(-10, 6);
  });

  it('結果は ±半拍（の ms）に収まる', () => {
    const a = deck(grid(BEAT), { start: 0 });
    for (let i = 0; i < 200; i++) {
      const v = offsetMs(a, deck(grid(BEAT), { start: i * 0.0137 }), 8)!;
      expect(Math.abs(v)).toBeLessThanOrEqual((BEAT * 1000) / 2 + 1e-9);
    }
  });

  it('Bの速度：msは Bの出力上の拍の長さ（拍 ÷ 速度）で換算する', () => {
    // 両方 1.04 倍・Bが 20ms 遅れて始まる → 出力上のずれは 20ms のまま
    const a = deck(grid(BEAT), { start: 0.2, rate: 1.04 }), b = deck(grid(BEAT), { start: 0.22, rate: 1.04 });
    expect(offsetMs(a, b, 3)).toBeCloseTo(20, 6);
  });

  it('A・Bで曲の拍の長さが違っても（126と128BPM）、Bの拍で換算する', () => {
    const gA = grid(60 / 128), gB = grid(60 / 126);
    // Bを 128/126 倍で再生 → 出力上の拍の長さは同じ。Bが 5ms 遅れて始まる
    const a = deck(gA, { start: 0.2 });
    const b = deck(gB, { start: 0.205, rate: 128 / 126 });
    expect(offsetMs(a, b, 4)).toBeCloseTo(5, 6);
    expect(offsetMs(a, b, 20)).toBeCloseTo(5, 6);
  });

  it('速度が合っていなければ、ずれは時間とともに動く（Bが遅い曲を等倍で再生）', () => {
    const a = deck(grid(60 / 128), { start: 0 }), b = deck(grid(60 / 126), { start: 0 });
    // 位相の差は 1拍あたり (1/128 − 1/126) ぶんずつ広がる。BをAの拍の位相で見ると、Bは遅れていく（正）
    const v1 = offsetMs(a, b, 1)!, v2 = offsetMs(a, b, 2)!;
    expect(v2).toBeGreaterThan(v1);
    expect(v1).toBeGreaterThan(0);
  });

  it('拍の間隔が一定でない一覧：Bの拍の区間ごとに補間する', () => {
    // 前半は 0.5s 間隔、後半は 0.4s 間隔
    const gv = [0, 0.5, 1.0, 1.5, 1.9, 2.3, 2.7, 3.1];
    const a = deck(gv), b = deck(gv, { start: 0.02 }); // 同じ曲、Bが20ms遅れ
    // 前半（Bの拍の長さ 0.5s）でも後半（0.4s）でも、位相の差は「20ms を拍の長さで割った値」。ms に戻すと 20
    expect(offsetMs(a, b, 1.1)).toBeCloseTo(20, 6);
    expect(offsetMs(a, b, 2.5)).toBeCloseTo(20, 6);
  });

  it('負の拍（曲の頭より前）と、最後の拍より後ろは外挿する', () => {
    const g = grid(BEAT, 10, -2 * BEAT); // 拍は −2拍 … 7拍
    const a = deck(g, { start: 0, input0: -1.0 }), b = deck(g, { start: 0.02, input0: -1.0 });
    expect(offsetMs(a, b, 0.1)).toBeCloseTo(20, 6);       // 位置はまだ負
    expect(offsetMs(a, b, 20)).toBeCloseTo(20, 6);        // 最後の拍（約3.3s）よりずっと後
  });

  it('どちらかが止まっている（位置が null、速度0）なら null', () => {
    const a = deck(grid(BEAT), { start: 0, until: 5 }), b = deck(grid(BEAT), { start: 0 });
    expect(offsetMs(a, b, 4)).not.toBeNull();
    expect(offsetMs(a, b, 6)).toBeNull();
    expect(offsetMs(b, a, 6)).toBeNull();
    expect(offsetMs(b, deck(grid(BEAT), { start: 10 }), 6)).toBeNull(); // まだ始まっていない
  });

  it('拍の一覧が使えない（2つ未満）なら null', () => {
    const a = deck(grid(BEAT)), b = deck([1]);
    expect(offsetMs(a, b, 3)).toBeNull();
    expect(offsetMs(b, a, 3)).toBeNull();
    expect(offsetMs(a, deck([]), 3)).toBeNull();
  });

  it('Bの速度が 0 以下なら null', () => {
    const a = deck(grid(BEAT)), b: OffsetSource = { ...deck(grid(BEAT)), rateAt: () => 0 };
    expect(offsetMs(a, b, 3)).toBeNull();
  });
});
