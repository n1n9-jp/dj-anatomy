// gallery.html の「引き」の節。合成のセット（3〜4曲、重なりあり、ブレイクあり）で引きの図を並べる。
// 合成データの生成関数は test/browser/overview.test.mjs からも使う。
import type { BarStat } from '../types';
import { fmtClock, mountOverview, type OverviewJump, type OverviewPlay, type OverviewProps, type OverviewView } from '../ui/overview';

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 合成の小節ごとの値。bar は 0 始まり（1小節目の1拍目を含む小節が 0。画面に出すときだけ +1）。32小節の周期の中の4小節（24〜27）が、低域だけ抜けるブレイク。冒頭の4小節は静か、終わりの8小節は下がる */
export function makeSyntheticBars(opts: { bpm?: number; durationSec?: number; firstBeatSec?: number; seed?: number; breakAt?: number } = {}): BarStat[] {
  const bpm = opts.bpm ?? 128, dur = opts.durationSec ?? 300, first = opts.firstBeatSec ?? 0.3, rand = rng(opts.seed ?? 1);
  const breakAt = opts.breakAt ?? 24;
  const barSec = 240 / bpm, n = Math.floor((dur - first) / barSec);
  const out: BarStat[] = [];
  for (let k = 0; k < n; k++) {
    const inBreak = k % 32 >= breakAt && k % 32 < breakAt + 4;
    const intro = k < 4, outro = k >= n - 8;
    const fade = outro ? Math.max(0.15, (n - k) / 8) : 1;
    const low = (inBreak ? 0.03 : intro ? 0.08 : 0.34) * fade * (0.93 + 0.07 * rand());
    const mid = (inBreak ? 0.2 : 0.14) * (0.9 + 0.1 * rand()) * (intro ? 0.6 : 1) * fade;
    const high = (inBreak ? 0.1 : 0.07) * (0.85 + 0.15 * rand()) * (intro ? 0.5 : 1) * fade;
    out.push({ bar: k, startSec: first + k * barSec, rms: Math.sqrt(low * low + mid * mid + high * high) * 0.8, low, mid, high, flux: 0.1 });
  }
  return out;
}

export interface SyntheticSet { plays: OverviewPlay[]; nowSec: number }

/** 合成のセット。4曲（A→B→A→B）。つなぎは 50秒・40秒・20秒、最後の曲は再生中 */
export function makeSyntheticSet(): SyntheticSet {
  const mk = (deck: 'A' | 'B', trackTitle: string, setStartSec: number, setEndSec: number | null, trackStartSec: number, rate: number, bpm: number, seed: number, breakAt: number): OverviewPlay =>
    ({ deck, trackTitle, setStartSec, setEndSec, trackStartSec, rate, bpm, bars: makeSyntheticBars({ bpm, seed, breakAt, durationSec: 330 }) });
  return {
    nowSec: 800,
    plays: [
      mk('A', 'Heavy Pulse', 0, 230, 0, 1.0, 128, 1, 24),
      mk('B', 'Night Drive', 180, 420, 8, 1.01, 126, 7, 24),
      mk('A', '朝焼けのテクノ', 380, 660, 0, 0.99, 130, 3, 16),
      mk('B', 'Glass Rooms', 640, null, 12, 1.0, 124, 11, 24),
    ],
  };
}

/** 曲が多いセット：n 曲、1曲あたり約 200 秒、つなぎ 24 秒 */
export function makeLongSet(n: number): SyntheticSet {
  const plays: OverviewPlay[] = [];
  let t = 0;
  for (let i = 0; i < n; i++) {
    const len = 190 + (i * 37) % 60, last = i === n - 1;
    const bpm = 120 + (i * 3) % 10;
    plays.push({
      deck: i % 2 === 0 ? 'A' : 'B', trackTitle: ['Heavy Pulse', 'Night Drive', '朝焼けのテクノ', 'Glass Rooms', 'Low Tide', 'Paper Moon'][i % 6]! + ` ${i + 1}`,
      setStartSec: t, setEndSec: last ? null : t + len, trackStartSec: (i % 3) * 8, rate: 1 + ((i % 5) - 2) * 0.004, bpm,
      bars: makeSyntheticBars({ bpm, seed: 20 + i, breakAt: i % 2 ? 16 : 24, durationSec: 330 }),
    });
    t += len - 24;
  }
  return { plays, nowSec: t + 90 };
}

const WINDOW_SEC = 48;
const centered = (sec: number): OverviewView => ({ fromSec: Math.max(0, sec - WINDOW_SEC / 2), toSec: Math.max(0, sec - WINDOW_SEC / 2) + WINDOW_SEC });

interface Case { id: string; title: string; note: string; set: SyntheticSet; following: boolean; view: OverviewView }

const root = document.getElementById('gallery-overview');
if (root) {
  root.style.cssText = 'display:grid;gap:20px;max-width:1280px';
  const base = makeSyntheticSet();
  const long = makeLongSet(12);
  const cases: Case[] = [
    { id: 'following', title: '① 追従中：4曲（A→B→A→B）。最後の曲は再生中で右へ伸びる',
      note: '枠は再生位置を中心に追従。帯の中は上から 全体｜高｜中｜低。Heavy Pulse・Night Drive は第25〜28小節（約45〜52秒の間）で「低」の本だけが淡くなる（ブレイク）。斜線の面が「つなぎ」。ドラッグできる。',
      set: base, following: true, view: centered(base.nowSec) },
    { id: 'manual', title: '② 手で動かした：枠は最初のつなぎの上、「追従に戻す」が出る',
      note: '枠をドラッグすると範囲が動き、「追従に戻す」を押すと再生位置へ戻る。帯をクリックするとその位置へ移る（下の行に呼び出しを出す）。',
      set: base, following: false, view: { fromSec: 170, toSec: 170 + WINDOW_SEC } },
    { id: 'many', title: '③ 曲が多い：12曲（段を詰める。曲名は帯の中）',
      note: '段の高さは下限まで詰める。それ以上は段を使い回す（階段が最上段へ戻る）。',
      set: long, following: true, view: centered(long.nowSec) },
    { id: 'one', title: '④ 1曲だけ／⑤ 空', note: '始めたばかりのセット（軸は最小 60秒）。', set: { plays: [{ ...base.plays[0]!, setEndSec: null }], nowSec: 14 }, following: true, view: centered(14) },
  ];

  for (const c of cases) {
    const card = document.createElement('figure');
    card.dataset.case = c.id;
    card.style.cssText = 'margin:0;padding:12px 16px 8px;border:1px solid var(--rule);border-radius:4px;background:var(--paper)';
    const cap = document.createElement('figcaption');
    cap.style.cssText = 'font:600 13px var(--font-sans);margin-bottom:4px';
    cap.textContent = c.title;
    const note = document.createElement('div');
    note.style.cssText = 'font:12px var(--font-sans);color:var(--ink-soft);margin-bottom:6px';
    note.textContent = c.note;
    const host = document.createElement('div');
    host.style.cssText = 'background:var(--paper);border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)';
    const log = document.createElement('div');
    log.dataset.log = '';
    log.style.cssText = 'font:11px var(--font-mono);color:var(--ink-soft);margin-top:6px;min-height:16px';
    log.textContent = 'コールバック：（まだありません）';
    card.append(cap, note, host, log);
    root.append(card);

    let props: OverviewProps = { plays: c.set.plays, nowSec: c.set.nowSec, view: c.view, following: c.following };
    const h = mountOverview(host, {
      onViewMove(view, phase) {
        props = { ...props, view, following: false };
        h.update(props);
        log.textContent = `onViewMove(${fmtClock(view.fromSec)}〜${fmtClock(view.toSec)}, '${phase}')`;
      },
      onJump(t: OverviewJump) {
        log.textContent = `onJump(曲 ${t.playIndex + 1}／デッキ ${t.deck}／セット ${fmtClock(t.setSec)}／曲の中 ${fmtClock(t.trackSec)})`;
      },
      onFollow() {
        props = { ...props, view: centered(props.nowSec), following: true };
        h.update(props);
        log.textContent = 'onFollow()';
      },
    });
    h.update(props);
    if (c.id === 'one') {
      // ⑤ 空のセットを同じ札の中に並べる
      const host2 = document.createElement('div');
      host2.style.cssText = 'margin-top:8px;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)';
      host.after(host2);
      const e = mountOverview(host2, { onViewMove() {}, onJump() {}, onFollow() {} });
      e.update({ plays: [], nowSec: 0, view: null, following: true });
    }
  }
}
