import { describe as suite, expect, it } from 'vitest';
import type { DeckId, Grid, SetEvent } from '../../src/types';
import { beatPhase } from '../../src/track/grid';
import {
  barNumber, beatsUntilBar, describe, followRate, formatPitchPct, inPitchRange, nearestBarHead, pickMaster,
  planEntry, planTempo, playStarts, tempoOf, type EntryMaster, type PlayInfo,
} from '../../src/state/sync';

// ---- 補助 ----
/** 間隔一定のグリッド。start 秒から bpm で n 拍、downbeatIndex 番目の拍が1小節目の頭 */
function grid(bpm: number, o: { start?: number; n?: number; downbeatIndex?: number; source?: Grid['source']; constant?: boolean } = {}): Grid {
  const n = o.n ?? 400;
  const step = 60 / bpm;
  const start = o.start ?? 0;
  return {
    source: o.source ?? 'manual', bpm, beats: Float64Array.from({ length: n }, (_, i) => start + i * step),
    constant: o.constant ?? true, downbeatIndex: o.downbeatIndex ?? 0, halvedFrom8th: false, cueOffBeat: false,
  };
}
const noGrid: Grid = { source: 'none', bpm: 0, beats: new Float64Array(0), constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false };

/** ctxFrom に位置 posFrom から、rate で一定に進む基準。durationSec は十分長く */
function playing(g: Grid | null, o: { ctxFrom?: number; posFrom: number; rate?: number; durationSec?: number }): EntryMaster {
  const rate = o.rate ?? 1;
  const ctxFrom = o.ctxFrom ?? 100;
  return { grid: g, rate, durationSec: o.durationSec ?? 600, posAt: (c) => o.posFrom + (c - ctxFrom) * rate };
}
function must<T extends { ok: boolean }>(p: T): Extract<T, { ok: true }> {
  if (!p.ok) throw new Error(`plan failed: ${JSON.stringify(p)}`);
  return p as Extract<T, { ok: true }>;
}

const BEAT128 = 60 / 128;     // 0.46875
const BAR128 = BEAT128 * 4;   // 1.875

// ---------------------------------------------------------------------------
suite('tempoOf', () => {
  it('間隔一定なら拍の一覧から（Grid.bpm の丸めに頼らない）', () => {
    const g = { ...grid(127.997), bpm: 128 };              // 表示用の bpm が丸められていても
    expect(tempoOf(g)).toBeCloseTo(127.997, 9);
  });
  it('可変なら Grid.bpm、グリッドなしは null', () => {
    expect(tempoOf({ ...grid(120, { constant: false }), bpm: 121.5 })).toBe(121.5);
    expect(tempoOf(noGrid)).toBeNull();
    expect(tempoOf(null)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
suite('planTempo', () => {
  it('128 の基準に 126 を合わせる：+1.59%、×1', () => {
    const p = must(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(126) }, 0.08));
    expect(p.multiplier).toBe(1);
    expect(p.rate).toBeCloseTo(128 / 126, 12);
    expect(p.pitchPct).toBeCloseTo(1.5873, 4);
    expect(formatPitchPct(p.pitchPct)).toBe('+1.59%');
    expect(p.masterBpm).toBeCloseTo(128, 9);
    expect(p.followerBpm).toBeCloseTo(126, 9);
  });

  it('126 の基準に 128 を合わせる：−1.56%', () => {
    const p = must(planTempo({ grid: grid(126), rate: 1 }, { grid: grid(128) }, 0.08));
    expect(p.rate).toBeCloseTo(126 / 128, 12);
    expect(formatPitchPct(p.pitchPct)).toBe('\u22121.56%');
  });

  it('128 の基準に 64 を合わせる：×2、ピッチ 0%', () => {
    const p = must(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(64) }, 0.08));
    expect(p.multiplier).toBe(2);
    expect(p.rate).toBeCloseTo(1, 12);
    expect(p.pitchPct).toBeCloseTo(0, 9);
  });

  it('128 の基準に 64.5 を合わせる：×2、−0.78%', () => {
    const p = must(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(64.5) }, 0.08));
    expect(p.multiplier).toBe(2);
    expect(p.rate).toBeCloseTo(128 / 129, 12);
  });

  it('64 の基準に 128 を合わせる：÷2（0.5）', () => {
    const p = must(planTempo({ grid: grid(64), rate: 1 }, { grid: grid(128) }, 0.08));
    expect(p.multiplier).toBe(0.5);
    expect(p.rate).toBeCloseTo(1, 12);
  });

  it('174 ↔ 87：基準 87 に 174 は ÷2、基準 174 に 87 は ×2', () => {
    const a = must(planTempo({ grid: grid(87), rate: 1 }, { grid: grid(174) }, 0.08));
    expect(a.multiplier).toBe(0.5);
    expect(a.rate).toBeCloseTo(1, 12);
    const b = must(planTempo({ grid: grid(174), rate: 1 }, { grid: grid(87) }, 0.08));
    expect(b.multiplier).toBe(2);
    expect(b.rate).toBeCloseTo(1, 12);
    // 少しずれた 174 ↔ 85 も ÷2 で拾う（87.5 の半分は 87.5、85×2 = 170 → 174/170）
    const c = must(planTempo({ grid: grid(174), rate: 1 }, { grid: grid(85) }, 0.08));
    expect(c.multiplier).toBe(2);
    expect(c.rate).toBeCloseTo(174 / 170, 12);
  });

  it('範囲外：128 と 100 は ×1・×2・÷2 のどれも合わない。いちばん近い候補を返す', () => {
    const p = planTempo({ grid: grid(128), rate: 1 }, { grid: grid(100) }, 0.16);
    expect(p.ok).toBe(false);
    if (p.ok || p.reason !== 'out-of-range') throw new Error('expected out-of-range');
    expect(p.nearest.multiplier).toBe(1);
    expect(p.nearest.pitchPct).toBeCloseTo(28, 9);
    expect(p.masterBpm).toBeCloseTo(128, 9);
    expect(p.followerBpm).toBeCloseTo(100, 9);
  });

  it('ピッチ幅で結果が変わる：128 に 118（+8.47%）は ±8% では範囲外、±16% なら合う', () => {
    expect(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(118) }, 0.08).ok).toBe(false);
    expect(must(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(118) }, 0.16)).multiplier).toBe(1);
  });

  it('幅の端：ちょうど +8%（128 に 118.5185…）は範囲内、わずかに超えると範囲外', () => {
    expect(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(128 / 1.08) }, 0.08).ok).toBe(true);
    expect(planTempo({ grid: grid(128), rate: 1 }, { grid: grid(128 / 1.0801) }, 0.08).ok).toBe(false);
  });

  it('グリッドなし：どちら側かを返す', () => {
    const f = planTempo({ grid: grid(128), rate: 1 }, { grid: null }, 0.08);
    expect(f).toEqual({ ok: false, reason: 'no-grid', missing: ['follower'] });
    const m = planTempo({ grid: noGrid, rate: 1 }, { grid: grid(128) }, 0.08);
    expect(m).toEqual({ ok: false, reason: 'no-grid', missing: ['master'] });
    const both = planTempo({ grid: null, rate: 1 }, { grid: noGrid }, 0.08);
    expect(both).toEqual({ ok: false, reason: 'no-grid', missing: ['master', 'follower'] });
  });

  it('基準が 0 でない rate：実効 BPM に合わせる（128 × 1.03 = 131.84 に 126）', () => {
    const p = must(planTempo({ grid: grid(128), rate: 1.03 }, { grid: grid(126) }, 0.08));
    expect(p.masterBpm).toBeCloseTo(131.84, 9);
    expect(p.rate).toBeCloseTo((128 * 1.03) / 126, 12);
    expect(p.rate).toBeCloseTo(1.04635, 4);
  });

  it('基準が 0 でない rate：×2 の場合も実効 BPM で判定（128 × 0.95 = 121.6 に 64 は 64×2 = 128 → 0.95）', () => {
    const p = must(planTempo({ grid: grid(128), rate: 0.95 }, { grid: grid(64) }, 0.08));
    expect(p.multiplier).toBe(2);
    expect(p.rate).toBeCloseTo(0.95, 12);
  });

  it('基準の rate のせいで範囲外になることもある（128 × 1.08 = 138.24 に 126 は +9.7%）', () => {
    expect(planTempo({ grid: grid(128), rate: 1.08 }, { grid: grid(126) }, 0.08).ok).toBe(false);
    expect(planTempo({ grid: grid(128), rate: 1.08 }, { grid: grid(126) }, 0.16).ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------
suite('planEntry：基準の次の小節の頭', () => {
  // 基準：128 BPM、小節の頭は 0.2 + 1.875 × b。フォロワー：126 BPM、CUE は 1小節目の頭（0.5）
  const mg = grid(128, { start: 0.2 });
  const fg = grid(126, { start: 0.5 });
  const follower = { grid: fg, cueSec: 0.5 };
  const head = (b: number) => 0.2 + BAR128 * b;

  it('ふつうの場合：minLead 後の位置より後ろでいちばん早い頭', () => {
    // ctx 100 で位置 10.0。minLead 0.15 → 位置 10.15。頭は 9.575（b=5）、11.45（b=6）
    const m = playing(mg, { posFrom: 10 });
    const p = must(planEntry(m, follower, 100, 0.15));
    expect(p.masterBar).toBe(6);
    expect(p.masterSec).toBeCloseTo(head(6), 9);
    expect(p.atCtx).toBeCloseTo(100 + (head(6) - 10), 9);
    expect(m.posAt(p.atCtx)!).toBeCloseTo(head(6), 9);
    expect(p.atCtx).toBeGreaterThanOrEqual(100.15);
    expect(p.fromSec).toBeCloseTo(0.5, 9);
    expect(p.followerBar).toBe(0);
    expect(barNumber(p.masterBar)).toBe(7);
    // いまの位置 10.0 から 11.45 まで 1.45 秒 = 3.09 拍 → 切り上げて 4 拍
    expect(p.beatsAway).toBe(4);
  });

  it('頭ちょうどが minLead 後に来る：その頭を使う', () => {
    // 位置 11.45 に着く ctx は 101.45。now = 101.3、minLead 0.15 → ちょうど
    const m = playing(mg, { posFrom: 10 });
    const p = must(planEntry(m, follower, 101.3, 0.15));
    expect(p.masterBar).toBe(6);
    expect(p.atCtx).toBeCloseTo(101.45, 9);
    expect(p.atCtx).toBeGreaterThanOrEqual(101.3 + 0.15);
  });

  it('頭が minLead の 1ms 後：その頭。1ms 前（間に合わない）：次の小節', () => {
    const m = playing(mg, { posFrom: 10 });
    const after = must(planEntry(m, follower, 101.3 - 0.001, 0.15));
    expect(after.masterBar).toBe(6);
    expect(after.atCtx - (101.3 - 0.001 + 0.15)).toBeCloseTo(0.001, 9);
    const before = must(planEntry(m, follower, 101.3 + 0.001, 0.15));
    expect(before.masterBar).toBe(7);
    expect(before.atCtx).toBeCloseTo(100 + (head(7) - 10), 9);
    expect(before.atCtx).toBeGreaterThanOrEqual(101.3 + 0.001 + 0.15);
  });

  it('浮動小数の誤差程度（0.5µs）の遅れなら、その頭を使い、atCtx は minLead を下回らない', () => {
    const m = playing(mg, { posFrom: 10 });
    const now = 101.3 + 5e-7;
    const p = must(planEntry(m, follower, now, 0.15));
    expect(p.masterBar).toBe(6);
    expect(p.atCtx).toBeGreaterThanOrEqual(now + 0.15);
  });

  it('minLead が大きいと、その分さらに先の頭になる（1.0 秒）', () => {
    const m = playing(mg, { posFrom: 10 });
    const p = must(planEntry(m, follower, 100, 1.0));     // 位置 11.0 より後 → 11.45
    expect(p.masterBar).toBe(6);
    const q = must(planEntry(m, follower, 100, 1.5));     // 位置 11.5 より後 → 13.325
    expect(q.masterBar).toBe(7);
  });

  it('基準が 0 でない rate（+3%、−8%）：ctx 時刻は rate で換算され、その時刻に頭が鳴る', () => {
    for (const rate of [1.03, 0.92]) {
      const m = playing(mg, { posFrom: 10, rate });
      const p = must(planEntry(m, follower, 100, 0.15));
      const pos = m.posAt(p.atCtx)!;
      expect(pos).toBeCloseTo(p.masterSec, 9);
      // その位置は小節の頭（拍の位相が downbeatIndex + 4 × 小節）
      expect(beatPhase(mg, pos) - mg.downbeatIndex).toBeCloseTo(p.masterBar * 4, 9);
      expect(p.atCtx).toBeGreaterThanOrEqual(100.15);
      // 1つ前の小節の頭は間に合わない（minLead 後の位置より前）
      expect(head(p.masterBar - 1)).toBeLessThan(m.posAt(100.15)! + 1e-9);
    }
  });

  it('rate が途中で変わる位置の表でも、聞き直して合わせる（区間ごとに rate が違う）', () => {
    // ctx 100〜101 は rate 1、以後は rate 1.1。位置 10 から
    const posAt = (c: number) => (c <= 101 ? 10 + (c - 100) : 11 + (c - 101) * 1.1);
    const m: EntryMaster = { grid: mg, rate: 1.1, durationSec: 600, posAt };
    const p = must(planEntry(m, follower, 100, 0.15));
    expect(posAt(p.atCtx)).toBeCloseTo(p.masterSec, 6);
    expect(p.masterBar).toBe(6);
  });

  it('downbeatIndex が 0 でないグリッド：小節番号は downbeatIndex の小節が 0', () => {
    // 先頭の4拍は前奏（bar −1）。bar 0 の頭は 0.1 + 4 × 0.46875 = 1.975
    const g = grid(128, { start: 0.1, downbeatIndex: 4 });
    const m = playing(g, { posFrom: 20 });
    const p = must(planEntry(m, follower, 100, 0.15));
    // 位置 20.15 より後の頭：1.975 + 1.875 × b ≥ 20.15 → b = 10（20.725）
    expect(p.masterBar).toBe(10);
    expect(p.masterSec).toBeCloseTo(1.975 + 1.875 * 10, 9);
  });

  it('基準が1小節目より前（負の小節）にいる：負の小節番号を返す', () => {
    const g = grid(128, { start: 0.1, downbeatIndex: 4 });   // bar −1 の頭は 0.1、bar 0 は 1.975
    const m = playing(g, { posFrom: 0 });
    const p = must(planEntry(m, follower, 100, 0.15));       // 位置 0.15 → 次は bar 0（1.975）。bar −1（0.1）は過ぎている
    expect(p.masterBar).toBe(0);
    const g2 = grid(128, { start: 0.5, downbeatIndex: 4 });  // bar −1 の頭は 0.5
    const q = must(planEntry(playing(g2, { posFrom: 0 }), follower, 100, 0.15));   // 位置 0.15 → 0.5 は間に合う
    expect(q.masterBar).toBe(-1);
    expect(barNumber(q.masterBar)).toBe(0);
  });

  it('beatsAway：頭までの拍数を切り上げる（ちょうど3拍なら3）', () => {
    // 位置 10.04375 の ctx で now → 11.45 まで 3 拍ちょうど（0.46875 × 3 = 1.40625 → 位置 10.04375）
    const m = playing(mg, { posFrom: 10.04375, ctxFrom: 100 });
    const p = must(planEntry(m, follower, 100, 0.15));
    expect(p.masterBar).toBe(6);
    expect(p.beatsAway).toBe(3);
  });

  it('beatsUntilBar：頭ちょうど・過ぎたあとは 0', () => {
    expect(beatsUntilBar(mg, head(6), 6)).toBe(0);
    expect(beatsUntilBar(mg, head(6) + 0.1, 6)).toBe(0);
    expect(beatsUntilBar(mg, head(6) - BEAT128 * 2.5, 6)).toBe(3);
    expect(beatsUntilBar(mg, head(6) - BEAT128 * 2, 6)).toBe(2);
  });

  it('曲の終わりに近い：次の頭が終わり以降なら master-ending（終わりのあとの時刻を返さない）', () => {
    // 位置 11.9 → 次の頭は 13.325。曲の長さ 12.0
    const m = playing(mg, { posFrom: 11.9, durationSec: 12 });
    expect(planEntry(m, follower, 100, 0.15)).toEqual({ ok: false, reason: 'master-ending' });
    // 最後の小節の頭が終わりの手前なら通る（長さ 13.4 で 13.325 は範囲内）
    const ok = must(planEntry(playing(mg, { posFrom: 11.9, durationSec: 13.4 }), follower, 100, 0.15));
    expect(ok.masterBar).toBe(7);
    // 頭がちょうど終わりの位置なら終わり扱い
    const edge = planEntry(playing(mg, { posFrom: 11.9, durationSec: head(7) }), follower, 100, 0.15);
    expect(edge).toEqual({ ok: false, reason: 'master-ending' });
  });

  it('基準が止まっている（位置が分からない、rate が 0）：master-stopped', () => {
    const stopped: EntryMaster = { grid: mg, rate: 1, durationSec: 600, posAt: () => null };
    expect(planEntry(stopped, follower, 100, 0.15)).toEqual({ ok: false, reason: 'master-stopped' });
    expect(planEntry(playing(mg, { posFrom: 10, rate: 0 }), follower, 100, 0.15)).toEqual({ ok: false, reason: 'master-stopped' });
  });

  it('グリッドなし：どちら側かを返す', () => {
    expect(planEntry(playing(null, { posFrom: 10 }), follower, 100, 0.15)).toEqual({ ok: false, reason: 'no-grid', missing: ['master'] });
    expect(planEntry(playing(mg, { posFrom: 10 }), { grid: noGrid, cueSec: 0 }, 100, 0.15)).toEqual({ ok: false, reason: 'no-grid', missing: ['follower'] });
  });

  it('フォロワーの rate は計算に使わない（結果が変わらない）', () => {
    const m = playing(mg, { posFrom: 10 });
    const a = must(planEntry(m, follower, 100, 0.15));
    const b = must(planEntry(m, { ...follower, rate: 1.0159 }, 100, 0.15));
    expect(b).toEqual(a);
  });
});

// ---------------------------------------------------------------------------
suite('planEntry / nearestBarHead：フォロワーの開始位置', () => {
  // 120 BPM：1拍 0.5 秒、1小節 2 秒。小節の頭は 2.25 + 2 × b（downbeatIndex 4、拍は 0.25 から）→ bar −1 は 0.25
  const g = grid(120, { start: 0.25, downbeatIndex: 4 });
  const head = (b: number) => 2.25 + 2 * b;

  it('CUE が頭ちょうど：その頭', () => {
    const h = nearestBarHead(g, head(3));
    expect(h.bar).toBe(3);
    expect(h.sec).toBeCloseTo(head(3), 9);
  });

  it('CUE にいちばん近い頭（前でも後ろでも）', () => {
    expect(nearestBarHead(g, head(3) + 0.9).bar).toBe(3);      // 0.9 後ろ → 前の頭が近い
    expect(nearestBarHead(g, head(3) + 1.1).bar).toBe(4);      // 1.1 後ろ → 次の頭が近い
  });

  it('ちょうど真ん中なら前の頭', () => {
    expect(nearestBarHead(g, head(3) + 1).bar).toBe(3);
  });

  it('CUE が1小節目の頭より前：負の小節番号（bar −1、頭は 0.25 秒）', () => {
    const h = nearestBarHead(g, 0.9);   // 0.25 まで 0.65、2.25 まで 1.35
    expect(h.bar).toBe(-1);
    expect(h.sec).toBeCloseTo(0.25, 9);
    expect(barNumber(h.bar)).toBe(0);
  });

  it('近い頭が 0 秒より前になるなら、次の小節（位置は 0 以上）', () => {
    // 1小節目の頭が 1.2 秒：bar −1 は −0.8 秒（CUE 0 から 0.8）、bar 0 は 1.2（1.2）→ 近いのは −0.8 だが使えない
    const g2 = grid(120, { start: 1.2, downbeatIndex: 0 });
    const h = nearestBarHead(g2, 0);
    expect(h.bar).toBe(0);
    expect(h.sec).toBeCloseTo(1.2, 9);
    // 同じ曲を planEntry 経由で
    const m = playing(grid(128), { posFrom: 10 });
    const p = must(planEntry(m, { grid: g2, cueSec: 0 }, 100, 0.15));
    expect(p.fromSec).toBeCloseTo(1.2, 9);
    expect(p.followerBar).toBe(0);
  });

  it('CUE が負や NaN でも 0 として扱う', () => {
    expect(nearestBarHead(g, -3).sec).toBeCloseTo(0.25, 9);
    expect(nearestBarHead(g, NaN).sec).toBeCloseTo(0.25, 9);
  });

  it('CUE の右が小節の頭でも、4拍ごと（downbeatIndex 基準）の頭だけを選ぶ（途中の拍は選ばない）', () => {
    const h = nearestBarHead(g, head(2) + 0.5);    // 1拍後ろ。拍の頭は近いが小節の頭は head(2)
    expect(h.bar).toBe(2);
  });

  it('フォロワーが半分のテンポ（64 BPM）でも小節の頭は4拍ごと', () => {
    const g64 = grid(64, { start: 0.3 });          // 1小節 3.75 秒
    const h = nearestBarHead(g64, 20);             // 0.3 + 3.75 × 5 = 19.05、× 6 = 22.8
    expect(h.bar).toBe(5);
    expect(h.sec).toBeCloseTo(19.05, 9);
  });
});

// ---------------------------------------------------------------------------
suite('followRate', () => {
  it('比を保つ：基準が +2% → +4% なら、+1.59% のフォロワーも同じ割合で上がる', () => {
    const f = 128 / 126;
    const next = followRate(1.02, 1.04, f);
    expect(next / f).toBeCloseTo(1.04 / 1.02, 12);
  });
  it('基準を 0% に戻すと、フォロワーも元の比に戻る（ずれが積もらない）', () => {
    const f0 = 128 / 126;
    const up = followRate(1, 1.05, f0);
    expect(followRate(1.05, 1, up)).toBeCloseTo(f0, 12);
  });
  it('ほかの曲：×2 の関係（フォロワー rate 1.0）も同じ割合', () => {
    expect(followRate(1, 0.94, 1)).toBeCloseTo(0.94, 12);
  });
  it('不正な値（0・NaN）ではフォロワーの rate を変えない', () => {
    expect(followRate(0, 1.1, 1.02)).toBe(1.02);
    expect(followRate(1, NaN, 1.02)).toBe(1.02);
    expect(followRate(1, -1, 1.02)).toBe(1.02);
  });
  it('inPitchRange：幅の端と外', () => {
    expect(inPitchRange(1.08, 0.08)).toBe(true);
    expect(inPitchRange(0.92, 0.08)).toBe(true);
    expect(inPitchRange(1.0801, 0.08)).toBe(false);
    expect(inPitchRange(1.1, 0.16)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
suite('pickMaster / playStarts', () => {
  const off: PlayInfo = { playing: false, startedAt: null };
  const on = (t: number | null): PlayInfo => ({ playing: true, startedAt: t });
  it('なにも鳴っていなければ null', () => {
    expect(pickMaster({ A: off, B: off })).toBeNull();
  });
  it('1つだけ鳴っていればそれ', () => {
    expect(pickMaster({ A: off, B: on(5) })).toBe('B');
    expect(pickMaster({ A: on(5), B: off })).toBe('A');
  });
  it('両方鳴っていれば、先に始めた方', () => {
    expect(pickMaster({ A: on(10), B: on(3) })).toBe('B');
    expect(pickMaster({ A: on(3), B: on(10) })).toBe('A');
  });
  it('停止中のデッキは、始めた時刻が古くても選ばない', () => {
    expect(pickMaster({ A: { playing: false, startedAt: 1 }, B: on(10) })).toBe('B');
  });
  it('同時刻なら A。始めた時刻が不明な側は後から始めた扱い', () => {
    expect(pickMaster({ A: on(4), B: on(4) })).toBe('A');
    expect(pickMaster({ A: on(null), B: on(4) })).toBe('B');
    expect(pickMaster({ A: on(null), B: on(null) })).toBe('A');
  });
  it('基準が止まれば、鳴っている側が基準になる', () => {
    expect(pickMaster({ A: on(1), B: on(2) })).toBe('A');
    expect(pickMaster({ A: off, B: on(2) })).toBe('B');
  });

  it('playStarts：play の時刻。再生中の play（飛び）は変えない。stop で消え、次の play で更新', () => {
    const ev = (t: number, type: string, deck?: DeckId): SetEvent => ({ t, type, deck, value: 0 });
    expect(playStarts([])).toEqual({ A: null, B: null });
    expect(playStarts([ev(1, 'play', 'A'), ev(5, 'play', 'B'), ev(7, 'play', 'A')])).toEqual({ A: 1, B: 5 });
    expect(playStarts([ev(1, 'play', 'A'), ev(3, 'stop', 'A'), ev(9, 'play', 'A')])).toEqual({ A: 9, B: null });
    expect(playStarts([ev(1, 'play', 'A'), ev(2, 'cue', 'A'), ev(3, 'nudge', 'A'), ev(4, 'crossfader')])).toEqual({ A: 1, B: null });
    const s = playStarts([ev(1, 'play', 'A'), ev(5, 'play', 'B'), ev(8, 'stop', 'A')]);
    expect(pickMaster({ A: { playing: false, startedAt: s.A }, B: { playing: true, startedAt: s.B } })).toBe('B');
  });
});

// ---------------------------------------------------------------------------
suite('describe', () => {
  it('入った：設計書 3.7 の文', () => {
    expect(describe({ kind: 'synced', master: 'A', follower: 'B', pitchPct: 1.5873, masterBar: 16 }))
      .toBe('B のピッチを +1.59% にして、A の 17小節目の頭に合わせました');
  });
  it('入った：マイナスは「−」、0 は「0.0%」、末尾の 0 は1桁まで', () => {
    expect(describe({ kind: 'synced', master: 'B', follower: 'A', pitchPct: -1.5625, masterBar: 0 }))
      .toBe('A のピッチを \u22121.56% にして、B の 1小節目の頭に合わせました');
    expect(describe({ kind: 'synced', master: 'A', follower: 'B', pitchPct: 0, masterBar: 8 }))
      .toBe('B のピッチを 0.0% にして、A の 9小節目の頭に合わせました');
    expect(describe({ kind: 'synced', master: 'A', follower: 'B', pitchPct: 1.6, masterBar: 8 }))
      .toBe('B のピッチを +1.6% にして、A の 9小節目の頭に合わせました');
    expect(formatPitchPct(0.004)).toBe('0.0%');
  });
  it('入った：×2／÷2 のときは、拍の対応を補足する', () => {
    expect(describe({ kind: 'synced', master: 'A', follower: 'B', pitchPct: 0, masterBar: 16, multiplier: 2 }))
      .toBe('B のピッチを 0.0% にして、A の 17小節目の頭に合わせました（B は A の半分のテンポ：A の 2拍が B の 1拍）');
    expect(describe({ kind: 'synced', master: 'A', follower: 'B', pitchPct: 0, masterBar: 16, multiplier: 0.5 }))
      .toBe('B のピッチを 0.0% にして、A の 17小節目の頭に合わせました（B は A の倍のテンポ：A の 1拍が B の 2拍）');
    expect(describe({ kind: 'synced', master: 'A', follower: 'B', pitchPct: 1, masterBar: 16, multiplier: 1 })).not.toContain('テンポ');
  });
  it('待っている：設計書 3.7 の文', () => {
    expect(describe({ kind: 'waiting', master: 'A', masterBar: 16, beatsLeft: 3 }))
      .toBe('A の 17小節目の頭で入ります（あと 3拍）');
    expect(describe({ kind: 'waiting', master: 'B', masterBar: 0, beatsLeft: 1 }))
      .toBe('B の 1小節目の頭で入ります（あと 1拍）');
  });
  it('速さが違いすぎる', () => {
    const plan = planTempo({ grid: grid(128), rate: 1 }, { grid: grid(100) }, 0.08);
    if (plan.ok || plan.reason !== 'out-of-range') throw new Error('expected out-of-range');
    expect(describe({ kind: 'tempo-failed', master: 'A', follower: 'B', plan })).toBe('この2曲は速さが違いすぎます');
  });
  it('グリッドがない曲：どのデッキかを出す', () => {
    const one = planTempo({ grid: grid(128), rate: 1 }, { grid: null }, 0.08);
    if (one.ok || one.reason !== 'no-grid') throw new Error('expected no-grid');
    expect(describe({ kind: 'tempo-failed', master: 'A', follower: 'B', plan: one })).toBe('B はグリッドがない曲なので、自動は使えません');
    expect(describe({ kind: 'tempo-failed', master: 'B', follower: 'A', plan: one })).toBe('A はグリッドがない曲なので、自動は使えません');
    const both = planTempo({ grid: null, rate: 1 }, { grid: null }, 0.08);
    if (both.ok || both.reason !== 'no-grid') throw new Error('expected no-grid');
    expect(describe({ kind: 'tempo-failed', master: 'A', follower: 'B', plan: both })).toBe('A と B はグリッドがない曲なので、自動は使えません');
  });
  it('予約できない：終わりに近い／止まっている', () => {
    expect(describe({ kind: 'entry-failed', master: 'A', follower: 'B', plan: { ok: false, reason: 'master-ending' } }))
      .toBe('A が終わりに近いので、小節の頭に合わせられません');
    expect(describe({ kind: 'entry-failed', master: 'A', follower: 'B', plan: { ok: false, reason: 'master-stopped' } }))
      .toBe('A が止まっているので、小節の頭に合わせられません');
  });
});
