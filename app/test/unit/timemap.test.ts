import { describe, expect, it } from 'vitest';
import {
  EMPTY_MAP, applySegment, heldPositionAt, pendingAfter, positionAt, pruneBefore, rateAt, segmentAt, withoutPending,
  type Segment, type TimeMap,
} from '../../src/audio/timemap';

const seg = (output: number, input: number, rate = 1, active = true): Segment => ({ output, input, rate, active });
const build = (...segs: [Segment, number][]): TimeMap => segs.reduce<TimeMap>((m, [s, calledAt]) => applySegment(m, s, calledAt), EMPTY_MAP);

describe('applySegment（呼んだ時刻以降を消す規則）', () => {
  it('空の表に足す。元の表は変えない', () => {
    const m = applySegment(EMPTY_MAP, seg(1, 5), 0.9);
    expect(m).toEqual([seg(1, 5)]);
    expect(EMPTY_MAP).toEqual([]);
  });

  it('呼んだ時刻より前の区間は残り、以降の区間は消える', () => {
    const m1 = build([seg(0.2, 0), 0.1], [seg(1.0, 1, 1.1), 1.0], [seg(2.0, 2.1, 1.0), 2.0]);
    expect(m1.map((s) => s.output)).toEqual([0.2, 1.0, 2.0]);
    // 1.5 に呼ぶ → 2.0 の区間（まだ来ていない予約）は消える
    const m2 = applySegment(m1, seg(1.5, 1.55, 0.9), 1.5);
    expect(m2.map((s) => s.output)).toEqual([0.2, 1.0, 1.5]);
    expect(m1).toHaveLength(3);
  });

  it('呼んだ時刻ちょうどの区間も消える（output >= 呼んだ時刻）', () => {
    const m = applySegment(build([seg(0.2, 0), 0.1], [seg(1.0, 1), 1.0]), seg(1.0, 1, 1.04), 1.0);
    expect(m).toEqual([seg(0.2, 0), seg(1.0, 1, 1.04)]);
  });

  it('先の予約を2つ重ねると、1つ目は消える（keylock の「予約を2つ重ねると1つ目が消える」）', () => {
    // 1.0 に呼んで +0.2 に予約、1.01 に呼んで +0.4 に予約
    const m = build([seg(0.2, 0), 0.1], [seg(1.2, 1.0), 1.0], [seg(1.41, 1.2), 1.01]);
    expect(m.map((s) => s.output)).toEqual([0.2, 1.41]);
  });

  it('70ms先の予約は、次の呼び出し（16ms後）で消える', () => {
    const m = build([seg(0.2, 0), 0.1], [seg(1.07, 1, 1.01), 1.0], [seg(1.086, 1.016, 1.02), 1.016]);
    expect(m.map((s) => s.output)).toEqual([0.2, 1.086]);
  });

  it('すぐ反映の連続（16msごと）は、すべて残る', () => {
    let m: TimeMap = build([seg(0.2, 0), 0.1]);
    for (let i = 1; i <= 50; i++) {
      const t = 1 + i * 0.016;
      m = applySegment(m, seg(t, t - 0.8, 1 + i * 0.001), t);
    }
    expect(m).toHaveLength(51);
  });

  it('過去の時刻を指定しても、表は output の昇順に保たれる', () => {
    const m = build([seg(0.2, 0), 0.1], [seg(1.0, 1), 1.0], [seg(2.0, 2), 2.0]);
    const m2 = applySegment(m, seg(0.5, 0.3), 3.0);
    expect(m2.map((s) => s.output)).toEqual([0.2, 0.5]);
  });

  it('active を真偽値にそろえ、余分な項目は持ち込まない', () => {
    const m = applySegment(EMPTY_MAP, { output: 1, input: 2, rate: 1, active: 1 as unknown as boolean, semitones: 3 } as unknown as Segment, 0);
    expect(m[0]).toEqual({ output: 1, input: 2, rate: 1, active: true });
  });
});

describe('positionAt／rateAt（区間をまたぐ）', () => {
  // 0.2 から 10s を 1.0 倍、1.0 から 1.1 倍、2.0 で停止、3.0 から 4s の位置を 0.9 倍で再開
  const m = build(
    [seg(0.2, 10), 0.1],
    [seg(1.0, 10.8, 1.1), 1.0],
    [seg(2.0, 11.9, 1.1, false), 2.0],
    [seg(3.0, 4, 0.9), 2.9],
  );

  it('予約より前は null（まだ何も鳴っていない）', () => {
    expect(positionAt(m, 0.1)).toBeNull();
    expect(rateAt(m, 0.1)).toBe(0);
    expect(positionAt(EMPTY_MAP, 5)).toBeNull();
    expect(segmentAt(EMPTY_MAP, 5)).toBeNull();
  });

  it('1つ目の区間（速度1）', () => {
    expect(positionAt(m, 0.2)).toBeCloseTo(10, 12);
    expect(positionAt(m, 0.6)).toBeCloseTo(10.4, 12);
    expect(rateAt(m, 0.6)).toBe(1);
  });

  it('区間の境目：次の区間の output ちょうどは次の区間', () => {
    expect(positionAt(m, 1.0)).toBeCloseTo(10.8, 12);
    expect(rateAt(m, 1.0)).toBe(1.1);
    expect(positionAt(m, 0.999999)).toBeCloseTo(10.799999, 6);
  });

  it('2つ目の区間（速度1.1）は、区間の始まりの入力位置から数える', () => {
    expect(positionAt(m, 1.5)).toBeCloseTo(10.8 + 0.5 * 1.1, 12);
  });

  it('停止区間：位置は null、速度は 0。止まった位置は heldPositionAt で取れる', () => {
    expect(positionAt(m, 2.5)).toBeNull();
    expect(rateAt(m, 2.5)).toBe(0);
    expect(heldPositionAt(m, 2.5)).toBeCloseTo(11.9, 12);
    expect(heldPositionAt(m, 1.5)).toBeCloseTo(11.35, 12); // 鳴っているあいだは positionAt と同じ
    expect(heldPositionAt(m, 0.1)).toBeNull();
  });

  it('再開した区間（別の入力位置、速度0.9）', () => {
    expect(positionAt(m, 3.0)).toBeCloseTo(4, 12);
    expect(positionAt(m, 4.0)).toBeCloseTo(4.9, 12);
    expect(rateAt(m, 4.0)).toBe(0.9);
  });

  it('最後の区間は、先の時刻までそのまま続く', () => {
    expect(positionAt(m, 100)).toBeCloseTo(4 + 97 * 0.9, 9);
  });

  it('速度を16msごとに動かしても、位置は区間をまたいで連続する', () => {
    let mm: TimeMap = build([seg(0.2, 0), 0.1]);
    let t = 1, pos = positionAt(mm, 1)!, rate = 1;
    for (let i = 0; i < 100; i++) {
      const t2 = t + 0.016;
      pos += (t2 - t) * rate; // 区間の終わりの位置
      rate = 1 + 0.0004 * (i + 1);
      mm = applySegment(mm, seg(t2, pos, rate), t2);
      t = t2;
    }
    expect(positionAt(mm, t)).toBeCloseTo(pos, 12);
    // 途中の区間でも、手で足し合わせた位置と一致する
    const tMid = 1 + 0.016 * 40 + 0.005;
    const segMid = segmentAt(mm, tMid)!;
    expect(positionAt(mm, tMid)).toBeCloseTo(segMid.input + 0.005 * segMid.rate, 12);
  });
});

describe('先の予約・刈り込み', () => {
  const m = build([seg(0.2, 0), 0.1], [seg(1.0, 0.8, 1.1), 1.0], [seg(3.0, 2.8, 1.0), 2.0]);

  it('pendingAfter：t より先に始まる最後の区間', () => {
    expect(pendingAfter(m, 2.5)?.output).toBe(3.0);
    expect(pendingAfter(m, 3.0)).toBeNull();
    expect(pendingAfter(m, 5)).toBeNull();
    expect(pendingAfter(EMPTY_MAP, 0)).toBeNull();
  });

  it('withoutPending：先の区間をなかったことにする', () => {
    expect(withoutPending(m, 2.5).map((s) => s.output)).toEqual([0.2, 1.0]);
    expect(withoutPending(m, 3.5)).toBe(m);
  });

  it('pruneBefore：t に鳴っている区間は残し、それより前を捨てる', () => {
    expect(pruneBefore(m, 1.5).map((s) => s.output)).toEqual([1.0, 3.0]);
    expect(pruneBefore(m, 0.5).map((s) => s.output)).toEqual([0.2, 1.0, 3.0]);
    expect(pruneBefore(m, 0.1)).toBe(m);
    expect(positionAt(pruneBefore(m, 1.5), 1.5)).toBeCloseTo(positionAt(m, 1.5)!, 12);
    expect(pruneBefore(m, 10).map((s) => s.output)).toEqual([3.0]);
  });
});
