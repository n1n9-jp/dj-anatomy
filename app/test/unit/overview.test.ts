import { describe, expect, it } from 'vitest';
import {
  GEOM, LANE, assignRows, axisSpan, barSpans, bandAt, bucketCells, computeLayout, findJoins, fillFor, fmtClock, hexToHsl, jumpTarget,
  moveView, niceTicks, onFrame, playEnd, quantize, rowLayout, stripLayout, timeToX, toLevel, truncateTitle, xToTime,
  type OverviewPlay,
} from '../../src/ui/overview';
import type { BarStat } from '../../src/types';

const bar = (bar: number, startSec: number, rms = 0.5, low = 0.5): BarStat => ({ bar, startSec, rms, low, mid: 0.2, high: 0.1, flux: 0 });
const play = (setStartSec: number, setEndSec: number | null, over: Partial<OverviewPlay> = {}): OverviewPlay =>
  ({ deck: 'A', trackTitle: 't', setStartSec, setEndSec, trackStartSec: 0, rate: 1, bars: [], bpm: 120, ...over });

describe('時間 → x の換算', () => {
  const W = 1024, span = 500;   // 軸の幅は 1024 − 2×12 = 1000 px → 2 px/秒
  it('0 は左の余白、軸の長さは右の余白', () => {
    expect(timeToX(0, span, W)).toBe(GEOM.PAD);
    expect(timeToX(span, span, W)).toBe(W - GEOM.PAD);
    expect(timeToX(250, span, W)).toBe(GEOM.PAD + 500);
  });
  it('線形で、xToTime が逆', () => {
    expect(timeToX(100, span, W) - timeToX(0, span, W)).toBeCloseTo(200, 9);
    for (const t of [0, 13.7, 250, 499]) expect(xToTime(timeToX(t, span, W), span, W)).toBeCloseTo(t, 9);
  });
  it('軸が長いほど 1 秒は狭い', () => {
    expect(timeToX(10, 1000, W)).toBeLessThan(timeToX(10, 500, W));
  });
  it('軸の長さ：最小 60 秒。最後の曲の終わり（再生中は nowSec）', () => {
    expect(axisSpan([], 0)).toBe(GEOM.MIN_SPAN_SEC);
    expect(axisSpan([play(0, 30)], 0)).toBe(60);
    expect(axisSpan([play(0, 230), play(180, 420)], 0)).toBe(420);
    expect(axisSpan([play(0, 230), play(180, null)], 600)).toBe(600);
  });
  it('再生中の終わりは nowSec。始めより前にはならない', () => {
    expect(playEnd(play(100, null), 250)).toBe(250);
    expect(playEnd(play(100, null), 50)).toBe(100);
    expect(playEnd(play(100, 180), 999)).toBe(180);
  });
});

describe('時刻の文字・目盛り', () => {
  it('fmtClock', () => {
    expect(fmtClock(0)).toBe('0:00'); expect(fmtClock(65.9)).toBe('1:05'); expect(fmtClock(3725)).toBe('1:02:05');
    expect(fmtClock(-3)).toBe('0:00'); expect(fmtClock(NaN)).toBe('0:00');
  });
  it('niceTicks：隣の目盛りが 64px 以上離れる最小の間隔', () => {
    // 1000px で 500 秒 → 2px/秒。64px 以上＝32秒以上 → 60 秒
    expect(niceTicks(500, 1024)).toEqual([0, 60, 120, 180, 240, 300, 360, 420, 480]);
    expect(niceTicks(60, 1024)[1]).toBe(5);       // 16.7px/秒 → 5秒（83px）
    expect(niceTicks(7200, 1024)[1]).toBe(600);   // 0.139px/秒 → 600秒
  });
});

describe('段の割り当て（階段）', () => {
  it('曲数が少ないうちは1曲1段。高さは最大 MAX_ROW_H', () => {
    expect(rowLayout(1).rows).toBe(1);
    expect(rowLayout(3).rows).toBe(3);
    expect(rowLayout(2).rowH).toBe(GEOM.MAX_ROW_H);
    expect(rowLayout(4).rowH).toBeCloseTo(LANE.h / 4, 9);
  });
  it('曲が増えると段の高さが詰まり、下限（MIN_ROW_H）で止まる', () => {
    const hs = [3, 4, 6, 8].map((n) => rowLayout(n).rowH);
    for (let i = 1; i < hs.length; i++) expect(hs[i]!).toBeLessThan(hs[i - 1]!);
    const many = rowLayout(30);
    expect(many.rowH).toBeGreaterThanOrEqual(GEOM.MIN_ROW_H);
    expect(many.rows).toBe(Math.floor(LANE.h / GEOM.MIN_ROW_H));
  });
  it('曲名は、段が高いうちは帯の上、詰まったら帯の中', () => {
    expect(rowLayout(3).titleAbove).toBe(true);
    expect(rowLayout(12).titleAbove).toBe(false);
  });
  it('始めの早い順に 0,1,2,… と下がる。入力の順が違っても同じ', () => {
    const ps = [play(0, 230), play(180, 420), play(380, 660), play(640, null)];
    expect(assignRows(ps, 4, 800)).toEqual([0, 1, 2, 3]);
    expect(assignRows([ps[2]!, ps[0]!, ps[3]!, ps[1]!], 4, 800)).toEqual([2, 0, 3, 1]);
  });
  it('最下段の次は最上段へ戻る', () => {
    const ps = [play(0, 100), play(80, 180), play(160, 260), play(240, 340), play(320, 420)];
    expect(assignRows(ps, 3)).toEqual([0, 1, 2, 0, 1]);
  });
  it('時間が重なる曲は別の段。重なりで戻る先がふさがっていれば次の段へずらす', () => {
    // 0 と 3 は同じ段に戻るが、0 がまだ鳴っている → 次の段へ
    const ps = [play(0, 500), play(50, 100), play(110, 160), play(170, 220)];
    const rows = assignRows(ps, 3);
    expect(rows[0]).toBe(0);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const overlap = ps[i]!.setStartSec < ps[j]!.setEndSec! && ps[j]!.setStartSec < ps[i]!.setEndSec!;
      if (overlap) expect(rows[i]).not.toBe(rows[j]);
    }
  });
  it('1段しかなければ全部 0', () => {
    expect(assignRows([play(0, 10), play(5, 15)], 1)).toEqual([0, 0]);
  });
});

describe('つなぎ（重なりの検出）', () => {
  it('重なる区間を返す。a は先に始まった曲', () => {
    const j = findJoins([play(0, 230), play(180, 420), play(380, 660)], 0);
    expect(j).toEqual([{ a: 0, b: 1, fromSec: 180, toSec: 230 }, { a: 1, b: 2, fromSec: 380, toSec: 420 }]);
  });
  it('重ならない（ぴったり接する、あいだが空く）曲は数えない', () => {
    expect(findJoins([play(0, 100), play(100, 200), play(250, 300)], 0)).toEqual([]);
  });
  it('再生中の曲は nowSec まで。始めたばかりの重なりは伸びていく', () => {
    expect(findJoins([play(0, 230), play(200, null)], 215)).toEqual([{ a: 0, b: 1, fromSec: 200, toSec: 215 }]);
    expect(findJoins([play(0, 230), play(200, null)], 260)).toEqual([{ a: 0, b: 1, fromSec: 200, toSec: 230 }]);
  });
  it('入力が順不同でも、添字は元の plays のもの', () => {
    const j = findJoins([play(180, 420), play(0, 230)], 0);
    expect(j).toEqual([{ a: 1, b: 0, fromSec: 180, toSec: 230 }]);
  });
  it('0.5秒未満の重なりは数えない', () => {
    expect(findJoins([play(0, 100), play(99.8, 200)], 0)).toEqual([]);
  });
});

describe('小節 → セットの時刻', () => {
  // 120 BPM：1小節＝2秒。bar は 0 始まり（負もありうる）
  const bars = [bar(-1, -2), bar(0, 0), bar(1, 2), bar(2, 4), bar(3, 6)];
  it('rate 1 で、曲の最初から鳴らす：小節の区間がそのままセットの時刻に（負の小節は切る）', () => {
    const sp = barSpans(play(100, 108, { bars }), 108);
    expect(sp.map((s) => [s.from, s.to])).toEqual([[100, 102], [102, 104], [104, 106], [106, 108]]);
  });
  it('途中から鳴らす（trackStartSec）：その位置の小節の途中から', () => {
    const sp = barSpans(play(10, 20, { bars, trackStartSec: 3 }), 20);
    expect(sp[0]).toMatchObject({ from: 10, to: 11 });       // 小節 1（2〜4秒）の残り 1 秒
    expect(sp[1]).toMatchObject({ from: 11, to: 13 });
  });
  it('rate 1.25：セットの 1 秒で曲が 1.25 秒進む（区間が縮む）', () => {
    const sp = barSpans(play(0, 100, { bars, rate: 1.25 }), 100);
    expect(sp[0]).toMatchObject({ from: 0, to: 1.6 });       // 0〜2秒（小節 0）。小節 -1 は切れる
    expect(sp[1]!.to).toBeCloseTo(3.2, 9);
  });
  it('終わり（再生中なら nowSec）で切る', () => {
    const sp = barSpans(play(0, null, { bars }), 5);
    expect(sp[sp.length - 1]).toMatchObject({ from: 4, to: 5 });
  });
  it('欠番のあとは、拍の長さ（bpm）で区切る。bars が空なら空', () => {
    const sp = barSpans(play(0, 100, { bars: [bar(0, 0), bar(5, 10)], bpm: 120 }), 100);
    expect(sp.map((s) => [s.from, s.to])).toEqual([[0, 2], [10, 12]]);
    expect(barSpans(play(0, 10), 10)).toEqual([]);
  });
  it('水準は曲ごとに正規化。上位5%点以上は 1、0 は 0', () => {
    expect(toLevel(0, 1)).toBe(0); expect(toLevel(1, 1)).toBe(1); expect(toLevel(2, 1)).toBe(1);
    expect(toLevel(0.5, 1)).toBeGreaterThan(0.5);   // 持ち上げている
    expect(toLevel(1, 0)).toBe(0); expect(toLevel(NaN, 1)).toBe(0);
  });
  it('低域が抜けた小節は low の水準が低く、rms は残る（ブレイクが見える）', () => {
    const bs: BarStat[] = Array.from({ length: 20 }, (_, k) => ({ bar: k, startSec: k * 2, rms: 0.3, low: k >= 10 && k < 14 ? 0.01 : 0.3, mid: 0.15, high: 0.07, flux: 0 }));
    const sp = barSpans(play(0, 40, { bars: bs }), 40);
    expect(sp[12]!.low).toBeLessThan(0.2);
    expect(sp[12]!.rms).toBeGreaterThan(0.9);
    expect(sp[5]!.low).toBeGreaterThan(0.9);
  });
});

describe('帯の中の本・画素の列・色', () => {
  it('stripLayout：帯が高ければ 全体｜高｜中｜低、低ければ 全体｜低。合計は帯の高さ', () => {
    const a = stripLayout(18), b = stripLayout(8);
    expect(a.map((s) => s.key)).toEqual(['rms', 'high', 'mid', 'low']);
    expect(b.map((s) => s.key)).toEqual(['rms', 'low']);
    for (const [st, h] of [[a, 18], [b, 8]] as const) {
      expect(st.reduce((m, s) => m + s.h, 0)).toBeCloseTo(h, 9);
      expect(st[0]!.y).toBe(0);
    }
    expect(a[3]!.h).toBeGreaterThan(a[1]!.h);   // 低は高より厚い
  });
  it('bucketCells：1小節が minPx 以上ならそのまま、狭ければ列にまとめて平均', () => {
    const sp = [0, 1, 2, 3].map((k) => ({ from: k, to: k + 1, rms: k / 3, high: 0, mid: 0, low: k < 2 ? 1 : 0 }));
    expect(bucketCells(sp, (s) => s * 10, 3)).toHaveLength(4);            // 10px/秒：そのまま
    const cells = bucketCells(sp, (s) => s * 2, 4);                        // 2px/秒：1小節 2px < 4px → 画素の列（4px）ごとに2小節ずつ
    expect(cells).toHaveLength(2);
    expect(cells[0]!.low).toBeCloseTo(1, 9);
    expect(cells[1]!.low).toBeCloseTo(0, 9);
    expect(cells[0]!.rms).toBeCloseTo((0 + 1 / 3) / 2, 9);
    expect(cells[0]!.x0).toBe(0); expect(cells[1]!.x1).toBe(8);
  });
  it('quantize は 0〜LEVEL_STEPS', () => {
    expect(quantize(-1)).toBe(0); expect(quantize(1)).toBe(GEOM.LEVEL_STEPS); expect(quantize(0.5)).toBe(GEOM.LEVEL_STEPS / 2);
  });
  it('fillFor：色相はデッキのまま、水準が上がると暗くなる。B のような明るい色は上限まで暗く', () => {
    const A = hexToHsl('#1F3A6E'), B = hexToHsl('#4FCB74');
    const parse = (c: string): { h: number; l: number } => { const m = /hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)/.exec(c)!; return { h: +m[1]!, l: +m[3]! }; };
    for (const d of [A, B]) {
      const lo = parse(fillFor(d, 0)), mid = parse(fillFor(d, 5)), hi = parse(fillFor(d, GEOM.LEVEL_STEPS));
      expect(lo.l).toBeGreaterThan(mid.l); expect(mid.l).toBeGreaterThan(hi.l);
      expect(lo.h).toBeCloseTo(d.h, 0); expect(hi.h).toBeCloseTo(d.h, 0);
    }
    expect(parse(fillFor(A, 10)).l).toBeCloseTo(A.l * 100, 0);
    expect(parse(fillFor(B, 10)).l).toBeLessThanOrEqual(42.1);
    expect(A.h).not.toBeCloseTo(B.h, -1);
  });
});

describe('曲名', () => {
  it('入るならそのまま、入らなければ末尾を「…」に。1文字も入らなければ空', () => {
    expect(truncateTitle('Heavy Pulse', 200, 10)).toBe('Heavy Pulse');
    const t = truncateTitle('A とても長い曲名のテクノ', 60, 10);
    expect(t.endsWith('…')).toBe(true);
    expect(t.length).toBeLessThan('A とても長い曲名のテクノ'.length);
    expect(truncateTitle('Heavy', 3, 10)).toBe('');
  });
});

describe('枠の移動・行き先', () => {
  it('moveView：幅を保ち、0〜軸の端に収める', () => {
    expect(moveView({ fromSec: 100, toSec: 148 }, 30, 600)).toEqual({ fromSec: 130, toSec: 178 });
    expect(moveView({ fromSec: 100, toSec: 148 }, -500, 600)).toEqual({ fromSec: 0, toSec: 48 });
    expect(moveView({ fromSec: 100, toSec: 148 }, 9999, 600)).toEqual({ fromSec: 552, toSec: 600 });
  });
  it('moveView：すでに右の外にあるときは、その側へは動かさず、左へは動かせる', () => {
    const v = { fromSec: 590, toSec: 638 };
    expect(moveView(v, 20, 600)).toEqual(v);
    expect(moveView(v, -40, 600)).toEqual({ fromSec: 550, toSec: 598 });
  });
  it('jumpTarget：曲の中の時刻 = trackStart + (set − setStart) × rate。始めより前は始めに', () => {
    const p = play(100, 300, { trackStartSec: 8, rate: 1.01, deck: 'B' });
    const j = jumpTarget(p, 2, 150);
    expect(j).toMatchObject({ playIndex: 2, deck: 'B', setSec: 150 });
    expect(j.trackSec).toBeCloseTo(8 + 50 * 1.01, 9);
    expect(jumpTarget(p, 0, 50)).toMatchObject({ setSec: 100, trackSec: 8 });
  });
});

describe('配置と当たり判定', () => {
  const ps = [play(0, 230), play(180, 420, { deck: 'B' }), play(380, null)];
  const props = { plays: ps, nowSec: 500, view: { fromSec: 200, toSec: 248 } };
  const L = computeLayout(props, 1024);
  it('帯の x は時間→x の換算どおり。段は階段で下がる', () => {
    expect(L.bands[0]!.x0).toBe(timeToX(0, 500, 1024));
    expect(L.bands[1]!.x1).toBe(timeToX(420, 500, 1024));
    expect(L.bands[2]!.x1).toBe(timeToX(500, 500, 1024));         // 再生中は nowSec まで
    expect(L.bands.map((b) => b.row)).toEqual([0, 1, 2]);
    expect(L.bands[1]!.rowTop).toBeGreaterThan(L.bands[0]!.rowTop);
    for (const b of L.bands) { expect(b.rowTop + L.rowInfo.rowH).toBeLessThanOrEqual(LANE.bottom + 1e-9); expect(b.rowTop).toBeGreaterThanOrEqual(LANE.top); }
    expect(L.bands.map((b) => b.playing)).toEqual([false, false, true]);
  });
  it('つなぎは2つ。x は重なる区間', () => {
    expect(L.joins).toHaveLength(2);
    expect(L.joins[0]!.x0).toBe(timeToX(180, 500, 1024));
    expect(L.joins[0]!.x1).toBe(timeToX(230, 500, 1024));
  });
  it('枠の x と最小の幅', () => {
    expect(L.frame!.x0).toBe(timeToX(200, 500, 1024));
    const tiny = computeLayout({ ...props, view: { fromSec: 300, toSec: 301 } }, 1024).frame!;
    expect(tiny.x1 - tiny.x0).toBe(GEOM.FRAME_MIN_W);
    expect(computeLayout({ ...props, view: null }, 1024).frame).toBeNull();
  });
  it('bandAt：帯の中は添字、外は -1。onFrame は枠の外側の余白までつかめる', () => {
    const b = L.bands[1]!;
    expect(bandAt(L, (b.x0 + b.x1) / 2, b.bandTop + 2)).toBe(1);
    expect(bandAt(L, (b.x0 + b.x1) / 2, L.bands[0]!.rowTop + 1)).toBe(-1);   // 1段目の高さでも、1曲目の帯の x の外
    expect(bandAt(L, 2, LANE.top + 1)).toBe(-1);
    const f = L.frame!;
    expect(onFrame(L, (f.x0 + f.x1) / 2, LANE.top + 10)).toBe(true);
    expect(onFrame(L, f.x0 - GEOM.FRAME_GRAB + 1, LANE.top + 10)).toBe(true);
    expect(onFrame(L, f.x0 - GEOM.FRAME_GRAB - 2, LANE.top + 10)).toBe(false);
    expect(onFrame(L, (f.x0 + f.x1) / 2, GEOM.H - 1)).toBe(false);
  });
  it('離れた段のつなぎ（階段が戻ったとき）は2つの帯に分けて面を掛ける', () => {
    const many = Array.from({ length: 12 }, (_, i) => play(i * 100, i * 100 + 124));
    const M = computeLayout({ plays: many, nowSec: 1300, view: null }, 1024);
    const wrap = M.joins.find((j) => Math.abs(M.bands[j.a]!.row - M.bands[j.b]!.row) > 1)!;
    expect(wrap.segments).toHaveLength(2);
    expect(M.joins.find((j) => Math.abs(M.bands[j.a]!.row - M.bands[j.b]!.row) === 1)!.segments).toHaveLength(1);
  });
});
