import { describe, expect, it } from 'vitest';
import {
  ALIGNED_MS, FLOW_MS_PER_BEAT, METER_LINE, TEXT_ALIGNED, TEXT_NONE,
  captionFor, classifyMeter, noneText, driftPerBeat, foldDelta, formatOffset, msToRatio, roundMs, msToX, offsetSide, recentHistory, trailOpacity,
} from '../../src/ui/offsetMeter';

const BEAT = 500; // 120 BPM。半拍＝250ms
const { x0, x1 } = METER_LINE;
const xc = (x0 + x1) / 2;
const hist = (ms: number[], first = 0) => ms.map((m, i) => ({ beat: first + i, ms: m }));

describe('ms → x の換算', () => {
  it('0 は中央、±半拍は線の両端', () => {
    expect(msToX(0, BEAT)).toBe(xc);
    expect(msToX(250, BEAT)).toBe(x1);
    expect(msToX(-250, BEAT)).toBe(x0);
  });
  it('正（Bが遅れ）は右、負（先行）は左。¼拍は中央と端の中間', () => {
    expect(msToX(125, BEAT)).toBe(xc + (x1 - xc) / 2);
    expect(msToX(-125, BEAT)).toBe(xc - (xc - x0) / 2);
    expect(msToX(23, BEAT)!).toBeGreaterThan(xc);
    expect(msToX(-23, BEAT)!).toBeLessThan(xc);
  });
  it('線形：1msあたりの幅は 線の幅÷拍の長さ', () => {
    const perMs = (x1 - x0) / BEAT;
    expect(msToX(40, BEAT)! - msToX(0, BEAT)!).toBeCloseTo(40 * perMs, 9);
    expect(msToX(23, 400)! - xc).toBeCloseTo((23 / 400) * (x1 - x0), 9);
  });
  it('拍の長さで割合が変わる（同じ ms でも、速い曲ほど端に近い）', () => {
    expect(msToX(100, 400)!).toBeGreaterThan(msToX(100, 500)!);
  });
  it('線の位置を指定できる', () => {
    expect(msToX(250, BEAT, { x0: 0, x1: 100 })).toBe(100);
    expect(msToX(0, BEAT, { x0: 0, x1: 100 })).toBe(50);
  });
});

describe('±半拍の端の扱い', () => {
  it('ちょうど ±半拍 は端にぴったり。端の内側は端に届かない', () => {
    expect(msToRatio(250, BEAT)).toBe(0.5);
    expect(msToRatio(-250, BEAT)).toBe(-0.5);
    expect(msToX(249, BEAT)!).toBeLessThan(x1);
    expect(msToX(-249, BEAT)!).toBeGreaterThan(x0);
  });
  it('範囲外は畳まず端に留める（offsetMs が畳んだ値を渡す約束）', () => {
    expect(msToX(251, BEAT)).toBe(x1);
    expect(msToX(900, BEAT)).toBe(x1);
    expect(msToX(-251, BEAT)).toBe(x0);
    expect(msToX(-900, BEAT)).toBe(x0);
  });
  it('拍の長さが不正なら null。ms が NaN でも null', () => {
    for (const b of [null, 0, -100, NaN, Infinity]) expect(msToX(10, b as number | null)).toBeNull();
    expect(msToX(NaN, BEAT)).toBeNull();
    expect(msToRatio(Infinity, BEAT)).toBeNull();
  });
  it('foldDelta：端から反対の端へ跳んだ差を、実際の小さな動きに戻す', () => {
    expect(foldDelta(10, BEAT)).toBe(10);
    expect(foldDelta(-490, BEAT)).toBe(10);   // +245 → −245（−490）は実際には +10
    expect(foldDelta(490, BEAT)).toBe(-10);
  });
});

describe('文言', () => {
  it('遅れ・先行・ずれなし', () => {
    expect(formatOffset(23)).toBe('B +23ms 遅れ');
    expect(formatOffset(-12)).toBe('B −12ms 先行');
    expect(formatOffset(0)).toBe(TEXT_ALIGNED);
    expect(TEXT_ALIGNED).toBe('ずれなし');
  });
  it('整数 ms に丸める。丸めて0なら「ずれなし」（−0 も）', () => {
    expect(formatOffset(22.6)).toBe('B +23ms 遅れ');
    expect(formatOffset(-11.5)).toBe('B −12ms 先行');
    expect(formatOffset(0.4)).toBe('ずれなし');
    expect(formatOffset(-0.4)).toBe('ずれなし');
    expect(formatOffset(-0)).toBe('ずれなし');
    expect(roundMs(-11.5)).toBe(-12);
    expect(roundMs(11.5)).toBe(12);
    expect(Object.is(roundMs(-0.2), 0)).toBe(true);
    expect(formatOffset(0.6)).toBe('B +1ms 遅れ');
  });
  it('値がない（null・NaN）とき', () => {
    expect(formatOffset(null)).toBe('ずれを表示できません');
    expect(formatOffset(NaN)).toBe(TEXT_NONE);
    expect(TEXT_NONE).toBe('ずれを表示できません');
  });
  it('値がない理由ごとの文言（理由がなければ汎用の文）', () => {
    expect(noneText('not-both-playing')).toBe('AとBを両方再生すると表示します');
    expect(noneText('b-no-grid')).toBe('Bの曲に拍の情報がありません');
    expect(noneText('a-no-grid')).toBe('Aの曲に拍の情報がありません');
    expect(noneText('b-analyzing')).toBe('Bの曲を解析しています');
    expect(noneText('a-analyzing')).toBe('Aの曲を解析しています');
    expect(noneText()).toBe(TEXT_NONE);
    expect(noneText(undefined)).toBe(TEXT_NONE);
  });
  it('表示用の桁そろえ：値が変わっても「ms」の位置が動かない', () => {
    const a = formatOffset(5, true), b = formatOffset(-123, true), c = formatOffset(23, true);
    expect(a).toBe('B +  5ms 遅れ');
    expect(c).toBe('B + 23ms 遅れ');
    expect(b).toBe('B −123ms 先行');
    // B と符号の間は空かない（桁をそろえる空白は符号のあと）
    for (const t of [a, b, c]) expect(t.startsWith('B ') && !t.startsWith('B  ')).toBe(true);
    expect(a.indexOf('ms')).toBe(b.indexOf('ms'));
    expect(c.indexOf('ms')).toBe(b.indexOf('ms'));
  });
  it('向き', () => {
    expect(offsetSide(23)).toBe('late');
    expect(offsetSide(-12)).toBe('early');
    expect(offsetSide(0.3)).toBe('none');
  });
});

describe('履歴', () => {
  it('末尾の8つだけ使う。昇順でなければ beat で並べ直す。有限でない値は捨てる', () => {
    const h = recentHistory(hist(Array.from({ length: 12 }, (_, i) => i)));
    expect(h).toHaveLength(8);
    expect(h[0]!.beat).toBe(4);
    expect(h[7]!.beat).toBe(11);
    const shuffled = recentHistory([{ beat: 3, ms: 3 }, { beat: 1, ms: 1 }, { beat: 2, ms: NaN }, { beat: 2, ms: 2 }]);
    expect(shuffled.map((p) => p.beat)).toEqual([1, 2, 3]);
  });
  it('古いほど薄い（単調に増える）。新しいものも不透明にはしない', () => {
    const o = Array.from({ length: 8 }, (_, i) => trailOpacity(i, 8));
    for (let i = 1; i < o.length; i++) expect(o[i]!).toBeGreaterThan(o[i - 1]!);
    expect(o[0]!).toBeGreaterThan(0.1);
    expect(o[7]!).toBeLessThan(1);
    expect(trailOpacity(0, 1)).toBeLessThan(1);
  });
});

describe('流れている／止まって外れている／中央 の見分け', () => {
  const base = { beatMs: BEAT };
  it('1拍ごとに +24ms ずつ → 右へ流れている', () => {
    const history = hist([-84, -60, -36, -12, 12, 36, 60, 84]);
    expect(driftPerBeat(history, BEAT)).toBeCloseTo(24, 9);
    const s = classifyMeter({ ...base, offsetMs: 108, history });
    expect(s).toMatchObject({ kind: 'flowing', dir: 'late' });
    expect(captionFor(s)).toBe('Bがだんだん遅れていく → Bのピッチを少し上げる');
  });
  it('1拍ごとに −8ms ずつ → 左へ流れている（Bの方が速い）', () => {
    const s = classifyMeter({ ...base, offsetMs: -60, history: hist([-4, -12, -20, -28, -36, -44, -52]) });
    expect(s).toMatchObject({ kind: 'flowing', dir: 'early' });
    expect(captionFor(s)).toBe('Bがだんだん先に行く → Bのピッチを少し下げる');
  });
  it('端から反対の端へ跳んでも流れと見なす（+240 → −250 は +10ms の動き）', () => {
    const h = hist([220, 230, 240, -250, -240, -230]);
    expect(driftPerBeat(h, BEAT)).toBeCloseTo(10, 9);
    expect(classifyMeter({ ...base, offsetMs: -220, history: h }).kind).toBe('flowing');
  });
  it('+45ms 前後で止まっている → 止まって外れている（位相のずれ）', () => {
    const s = classifyMeter({ ...base, offsetMs: 46, history: hist([44, 47, 45, 46, 44, 47, 46, 45]) });
    expect(s.kind).toBe('steady');
    expect(captionFor(s)).toBe('拍の頭がずれている（ナッジで直す）');
  });
  it('0 付近で止まっている → 中央（合っている）', () => {
    expect(classifyMeter({ ...base, offsetMs: 0, history: hist([2, 1, 0, -1, 0, 1, 0, -1]) }).kind).toBe('aligned');
    expect(ALIGNED_MS).toBeGreaterThanOrEqual(1);
  });
  it('流れの判定は、測定の揺れ（±3ms）では起きない', () => {
    const noisy = hist([45, 48, 43, 47, 44, 48, 42, 46]);
    expect(Math.abs(driftPerBeat(noisy, BEAT)!)).toBeLessThan(FLOW_MS_PER_BEAT);
    expect(classifyMeter({ ...base, offsetMs: 46, history: noisy }).kind).toBe('steady');
  });
  it('履歴が足りない間は言わない。ただし中央なら「合っている」', () => {
    expect(classifyMeter({ ...base, offsetMs: 46, history: hist([40, 46]) }).kind).toBe('unknown');
    expect(classifyMeter({ ...base, offsetMs: 2, history: [] }).kind).toBe('aligned');
    expect(captionFor({ kind: 'unknown' })).toBe('');
  });
  it('値がない（offsetMs か拍の長さが null）→ none', () => {
    expect(classifyMeter({ offsetMs: null, beatMs: BEAT, history: hist([1, 2, 3]) }).kind).toBe('none');
    expect(classifyMeter({ offsetMs: 10, beatMs: null, history: hist([1, 2, 3]) }).kind).toBe('none');
    expect(captionFor({ kind: 'none' })).toBe('');
  });
});
