// SY-1：state/autoSync.ts（自動合わせの結線）。actions とエンジンは偽物、store は本物。
import { describe, expect, it } from 'vitest';
import { createInitialState } from '../../src/state/actions';
import { autoLabel, createAutoSync, followerBarText, fmtBpm, masterBarText, type AutoSyncDeps } from '../../src/state/autoSync';
import { createStore } from '../../src/state/store';
import type { AppState, DeckId, Grid, Sec, Track } from '../../src/types';

function grid(bpm: number, start: number, n = 200): Grid {
  return { source: 'mik', bpm, beats: Float64Array.from({ length: n }, (_, i) => start + (i * 60) / bpm), constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false };
}
const track = (id: string, g: Grid | null, dur = 300): Track => ({
  id, meta: { fileName: `${id}.m4a`, fileSize: 1, durationSec: dur, sampleRate: 48000, format: 'm4a', primingCheck: 'ok' },
  tags: null, grid: g, analysis: null,
});
const BEAT = 60 / 128, BAR = 4 * BEAT;

function setup(o: { gA?: Grid | null; gB?: Grid | null; durA?: number; aPos?: number } = {}) {
  const gA = o.gA === undefined ? grid(128, 0.25) : o.gA;
  const gB = o.gB === undefined ? grid(126, 0.3) : o.gB;
  const s0 = createInitialState({ setId: 's', startedAt: 0 });
  const st: AppState = {
    ...s0,
    tracks: { a: track('a', gA, o.durA ?? 300), b: track('b', gB) },
    decks: { A: { ...s0.decks.A, trackId: 'a', status: 'ready' }, B: { ...s0.decks.B, trackId: 'b', status: 'ready' } },
  };
  const store = createStore<AppState>(st);
  const calls: unknown[][] = [];
  let ctxNow = 100;
  let setT = 0;
  // A は ctx 100 に位置 aPos から、DeckState.rate で鳴っている（変更は ctx の時刻 at から）
  let aSeg = { ctx: 100, pos: o.aPos ?? 10, rate: 1 };
  const patch = (d: DeckId, p: Partial<AppState['decks']['A']>) =>
    store.set((s) => ({ ...s, decks: { ...s.decks, [d]: { ...s.decks[d], ...p } } }));
  const event = (type: string, d: DeckId, value: number) => { setT += 1; store.get().set.events.push({ t: setT, type, deck: d, value }); };
  const actions: AutoSyncDeps['actions'] = {
    play(d, from, at) { calls.push(['play', d, from, at]); event('play', d, from ?? 0); patch(d, { playing: true }); },
    setPitch(d, rate, opts) {
      calls.push(['setPitch', d, rate, opts?.at]);
      if (d === 'A' && store.get().decks.A.playing) {
        const at = opts?.at ?? ctxNow;
        aSeg = { ctx: at, pos: aSeg.pos + (at - aSeg.ctx) * aSeg.rate, rate };
      }
      patch(d, { rate });
    },
    setPitchRange(d, pct) { calls.push(['setPitchRange', d, pct]); patch(d, { pitchRangePct: pct }); },
    cancelPlay(d, parkAt) { calls.push(['cancelPlay', d, parkAt]); event('stop', d, parkAt); patch(d, { playing: false }); },
    reschedulePlay(d, from, at) { calls.push(['reschedulePlay', d, from, at]); },
    setPlaying(d, on) { calls.push(['setPlaying', d, on]); patch(d, { playing: on }); },
    async idle() { /* 偽物は同期 */ },
  };
  const said: { text: string; warn: boolean }[] = [];
  const sync = createAutoSync({
    store, actions,
    positionAt: (d, t) => (d === 'A' && store.get().decks.A.playing ? aSeg.pos + (t - aSeg.ctx) * aSeg.rate : null),
    audioNow: () => ctxNow,
    gridOf: (s, d) => { const t = s.tracks[s.decks[d].trackId!]; return t?.grid && t.grid.beats.length >= 2 ? t.grid : null; },
    durationOf: (s, d) => s.tracks[s.decks[d].trackId!]?.meta.durationSec ?? 0,
    say: (text, warn = false) => said.push({ text, warn }),
  });
  store.subscribe((s, prev) => sync.onState(s, prev));
  // A を鳴らす（基準）
  event('play', 'A', aSeg.pos); patch('A', { playing: true });
  return { store, sync, calls, said, setNow: (t: Sec) => { ctxNow = t; }, aPosAt: (t: Sec) => aSeg.pos + (t - aSeg.ctx) * aSeg.rate, last: () => said[said.length - 1] };
}

describe('文', () => {
  it('小節の番号：基準の負の小節、相手の「1小節目の前」', () => {
    expect(masterBarText(16)).toBe('17小節目');
    expect(masterBarText(-1)).toBe('1小節目の1小節前');
    expect(followerBarText(0)).toBe('1小節目');
    expect(followerBarText(-1)).toBe('1小節目の前');
  });
  it('自動のピッチの文', () => {
    expect(fmtBpm(126)).toBe('126');
    expect(fmtBpm(130.56)).toBe('130.6');
    expect(autoLabel(1.5873, 126, 128 / 126, 1, 'A')).toBe('自動 +1.59%（126 → 128 BPM）');
    expect(autoLabel(0, 64, 1, 2, 'A')).toBe('自動 0.0%（64 → 64 BPM、A の半分）');
  });
});

describe('再生の依頼', () => {
  it('基準が鳴っていれば、速さを決めて次の小節の頭に予約する（0.25 秒以上先）', () => {
    const t = setup({ aPos: 10 });
    expect(t.sync.requestPlay('B', 0.3)).toBe('scheduled');
    const f = t.sync.follow('B')!;
    expect(f.state).toBe('waiting');
    expect(t.calls[0]).toEqual(['setPitch', 'B', 128 / 126, undefined]);
    expect(t.calls[1]![0]).toBe('play');
    expect(t.calls[1]![2]).toBeCloseTo(0.3, 12);
    const at = t.calls[1]![3] as number;
    expect(at).toBe(f.atCtx);
    expect(at - 100).toBeGreaterThanOrEqual(0.25);
    expect(at - 100).toBeLessThanOrEqual(0.25 + BAR);
    const pos = t.aPosAt(at);
    const k = (pos - 0.25) / BAR;
    expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-9);
    expect(f.masterBar).toBe(Math.round(k));
    expect(t.sync.locked('B')).toBe(true);
    expect(t.sync.isWaiting('B')).toBe(true);
  });

  it('手動・基準なし・自分が基準なら、すぐ鳴らす（呼び側）', () => {
    const t = setup();
    expect(t.sync.requestPlay('A', 0)).toBe('immediate');          // A は鳴っている：自分
    t.sync.setMode('manual');
    expect(t.sync.requestPlay('B', 0.3)).toBe('immediate');
    expect(t.calls.filter((c) => c[0] === 'play')).toEqual([]);
  });

  it('グリッドなし・範囲外：理由を言って、すぐ鳴らす', () => {
    const t = setup({ gB: null });
    expect(t.sync.requestPlay('B', 0)).toBe('immediate');
    expect(t.last()).toEqual({ text: 'B はグリッドがない曲なので、自動は使えません。B はすぐ鳴らします（手で合わせてください）', warn: true });
    const u = setup({ gB: grid(100, 0) });
    expect(u.sync.requestPlay('B', 0)).toBe('immediate');
    expect(u.last()!.text).toMatch(/^この2曲は速さが違いすぎます/);
    expect(u.sync.follow('B')).toBeNull();
  });

  it('入ったあと基準に1小節残らないなら入らない（master-ending）', () => {
    // A の長さ 12 秒、位置 10.0：次の頭は 0.25+5×1.875=9.625 の次 11.5。11.5＋1.875 > 12
    const t = setup({ durA: 12, aPos: 10 });
    expect(t.sync.requestPlay('B', 0.3)).toBe('immediate');
    expect(t.last()!.text).toMatch(/^A が終わりに近いので、小節の頭に合わせられません/);
    // 残る長さなら入る
    const u = setup({ durA: 13.5, aPos: 10 });
    expect(u.sync.requestPlay('B', 0.3)).toBe('scheduled');
  });

  it('待っているあいだの取り消し：押す前の位置に戻す。入る直前は取り消さない', () => {
    const t = setup({ aPos: 10 });
    t.sync.requestPlay('B', 5);
    const f = t.sync.follow('B')!;
    expect(t.sync.cancelWaiting('B')).toBe(true);
    expect(t.calls.at(-1)).toEqual(['cancelPlay', 'B', 5]);
    expect(t.sync.follow('B')).toBeNull();
    expect(t.last()!.text).toBe('B の予約を取り消しました');
    // もう一度。入る 0.1 秒前は取り消せない
    t.sync.requestPlay('B', 5);
    t.setNow(t.sync.follow('B')!.atCtx - 0.1);
    expect(t.sync.cancelWaiting('B')).toBe(false);
    void f;
  });
});

describe('ついていく', () => {
  it('入ったあと：基準と相手の速さを同じ時刻に変える（比を保つ）', () => {
    const t = setup();
    t.sync.requestPlay('B', 0.3);
    const f = t.sync.follow('B')!;
    t.setNow(f.atCtx + 1);
    t.sync.frame(f.atCtx + 1);
    expect(f.state).toBe('entered');
    expect(t.last()!.text).toBe(`B のピッチを +1.59% にして、A の ${f.masterBar + 1}小節目の頭に合わせました`);
    t.calls.length = 0;
    t.sync.changePitch('A', 1.02);
    expect(t.calls).toHaveLength(2);
    const [ca, cb] = t.calls as [string, DeckId, number, number][];
    expect(ca.slice(0, 3)).toEqual(['setPitch', 'A', 1.02]);
    expect(cb[0]).toBe('setPitch'); expect(cb[1]).toBe('B');
    expect(cb[2]).toBeCloseTo((128 / 126) * 1.02, 12);
    expect(ca[3]).toBe(cb[3]);
    expect(ca[3]).toBeCloseTo(f.atCtx + 1 + 0.15, 9);
  });

  it('待っているあいだ：相手はすぐ、入る時刻は立て直す（止めてから予約し直す）', async () => {
    const t = setup({ aPos: 10 });
    t.sync.requestPlay('B', 0.3);
    const f = t.sync.follow('B')!;
    expect(f.atCtx - 100).toBeCloseTo(1.5, 9);   // A は 10.0 秒：次の頭は 11.5 秒
    t.calls.length = 0;
    t.sync.changePitch('A', 0.97);
    expect(t.calls[1]).toEqual(['setPitch', 'B', expect.closeTo((128 / 126) * 0.97, 12), undefined]);
    await Promise.resolve(); await Promise.resolve();
    const r = t.calls.find((c) => c[0] === 'reschedulePlay')!;
    expect(r).toBeTruthy();
    expect(r[3]).toBe(f.atCtx);
    const k = (t.aPosAt(f.atCtx) - 0.25) / BAR;
    expect(Math.abs(k - Math.round(k))).toBeLessThan(1e-9);
  });

  it('相手がピッチの幅を超えるなら、相手の自動を外して知らせる', () => {
    const t = setup();
    t.sync.requestPlay('B', 0.3);
    t.sync.frame(t.sync.follow('B')!.atCtx);
    t.sync.changePitch('A', 1.075);
    expect(t.sync.follow('B')).toBeNull();
    expect(t.last()).toEqual({ text: 'A についていくと B のピッチが幅（±8%）を超えるので、B の自動を外しました', warn: true });
    expect(t.store.get().decks.A.rate).toBe(1.075);
    expect(t.store.get().decks.B.rate).toBeCloseTo(128 / 126, 12);
  });

  it('自動の間、相手のピッチとナッジは断る', () => {
    const t = setup();
    t.sync.requestPlay('B', 0.3);
    t.calls.length = 0;
    t.sync.changePitch('B', 1);
    expect(t.calls).toEqual([]);
    expect(t.sync.allowNudge('B')).toBe(false);
    expect(t.sync.allowNudge('A')).toBe(true);
  });

  it('相手のピッチの幅を狭めて範囲外になったら、自動を外す', () => {
    const t = setup();
    t.store.set((s) => ({ ...s, decks: { ...s.decks, B: { ...s.decks.B, pitchRangePct: 16 } } }));
    t.sync.changePitch('A', 1.07);
    t.sync.requestPlay('B', 0.3);              // 126 → 137 は +8.6%（±16% なら合う）
    expect(t.sync.follow('B')).not.toBeNull();
    t.sync.changePitchRange('B', 8);
    expect(t.sync.follow('B')).toBeNull();
    expect(t.calls.at(-1)).toEqual(['setPitchRange', 'B', 8]);
  });
});

describe('基準と切り替え', () => {
  it('基準が止まったら相手が基準になり、自動を外す', () => {
    const t = setup();
    t.sync.requestPlay('B', 0.3);
    t.sync.frame(t.sync.follow('B')!.atCtx);
    t.store.set((s) => ({ ...s, decks: { ...s.decks, A: { ...s.decks.A, playing: false } } }));
    expect(t.sync.follow('B')).toBeNull();
    expect(t.sync.master()).toBe('B');
    expect(t.last()!.text).toBe('A が止まったので、B が基準になりました（B のピッチはそのまま）');
  });

  it('手動に切り替えると、待ちを取り消し、自動が変えたピッチを 0% に戻す', () => {
    const t = setup();
    t.sync.requestPlay('B', 0.3);
    t.sync.setMode('manual');
    expect(t.calls.filter((c) => c[0] === 'cancelPlay')).toEqual([['cancelPlay', 'B', 0.3]]);
    expect(t.store.get().decks.B.rate).toBe(1);
    expect(t.last()!.text).toMatch(/^手動にしました。B のピッチを 0% に戻しました/);
  });

  it('手動：答え（鳴っていない相手には次の小節の頭も）、隠すと出さない', () => {
    const t = setup();
    t.sync.setMode('manual');
    const v = t.sync.frame(100);
    expect(v.answer.B).toMatch(/^答え：ピッチ \+1\.59%（126 → 128 BPM）、A の \d+小節目の頭で入れる$/);
    expect(v.answer.A).toBeNull();
    t.sync.setShowAnswer(false);
    expect(t.sync.frame(100).answer.B).toBeNull();
  });

  it('手動：±10ms 以内が連続 8拍で一度だけ知らせる', () => {
    const t = setup();
    t.sync.setMode('manual');
    const h = (ms: number[]) => ms.map((x, i) => ({ beat: i, ms: x }));
    t.sync.noteHistory(h([1, 2, 3, 4, 5, 6, 7]), true);
    expect(t.said.some((x) => x.text.startsWith('合いました'))).toBe(false);
    t.sync.noteHistory(h([1, 2, 3, 4, 5, 6, 7, 8]), true);
    t.sync.noteHistory(h([1, 2, 3, 4, 5, 6, 7, 8, 9]), true);
    expect(t.said.filter((x) => x.text.startsWith('合いました'))).toHaveLength(1);
    t.sync.noteHistory(h([1, 2, 3, 4, 5, 6, 7, 8, 12]), true);
    t.sync.noteHistory(h([1, 2, 3, 4, 5, 6, 7, 8, 9]), true);
    expect(t.said.filter((x) => x.text.startsWith('合いました'))).toHaveLength(2);
  });
});
