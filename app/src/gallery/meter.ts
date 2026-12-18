// gallery.html の「メーター」の節：ずれ表示を、状態ごとに並べる（スクリーンショット用）。
import { mountOffsetMeter, type OffsetMeterProps } from '../ui/offsetMeter';

const BEAT_MS = 476; // 126 BPM

/** 古い→新しい順の履歴。ms の列から作る */
const hist = (msList: number[], firstBeat = 40) => msList.map((ms, i) => ({ beat: firstBeat + i, ms }));

interface Case { id: string; title: string; note: string; props: OffsetMeterProps }

const flowing = Array.from({ length: 8 }, (_, i) => -84 + 24 * i);          // 1拍ごとに +24ms ずつ遅れていく（テンポが違う）
const flowingEarly = Array.from({ length: 8 }, (_, i) => 60 - 20 * i);       // 1拍ごとに −20ms ずつ先へ行く（Bの方が速い）
const steady = [44, 47, 45, 46, 44, 47, 46, 45];                             // +45ms 前後で止まっている（拍の頭がずれている）
const early = [-14, -12, -13, -12, -11, -12, -13, -12];
const aligned = [2, 1, 0, -1, 0, 1, 0, -1];

const cases: Case[] = [
  { id: 'flowing', title: '① 流れている（Bが遅れていく）', note: '点が右へ並ぶ → Bのピッチを少し上げる',
    props: { offsetMs: 108, beatMs: BEAT_MS, history: hist(flowing), sync: false } },
  { id: 'flowing-early', title: '① 流れている（Bが先に行く）', note: '点が左へ並ぶ → Bのピッチを少し下げる',
    props: { offsetMs: -80, beatMs: BEAT_MS, history: hist(flowingEarly), sync: false } },
  { id: 'steady', title: '② 止まって外れている', note: '点が同じ場所に重なる → 拍の頭がずれている（ナッジで直す）',
    props: { offsetMs: 46, beatMs: BEAT_MS, history: hist(steady), sync: false } },
  { id: 'aligned', title: '③ 中央', note: 'Bの◆の中にAの●が見える → 合っている',
    props: { offsetMs: 0, beatMs: BEAT_MS, history: hist(aligned), sync: false } },
  { id: 'early', title: '先行（自動オン）', note: '自動合わせの間も表示は消さず、「自動」の印を付ける（3.3 の SYNC）',
    props: { offsetMs: -12, beatMs: BEAT_MS, history: hist(early), sync: true } },
  { id: 'none', title: '値がない：どちらかが止まっている', note: 'noneReason: not-both-playing',
    props: { offsetMs: null, beatMs: null, history: [], sync: false, noneReason: 'not-both-playing' } },
  { id: 'none-b', title: '値がない：Bにグリッドがない', note: 'noneReason: b-no-grid',
    props: { offsetMs: null, beatMs: null, history: [], sync: false, noneReason: 'b-no-grid' } },
  { id: 'none-a', title: '値がない：Aにグリッドがない', note: 'noneReason: a-no-grid',
    props: { offsetMs: null, beatMs: null, history: [], sync: false, noneReason: 'a-no-grid' } },
];

const root = document.getElementById('gallery-meter');
if (root) {
  root.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(560px,1fr));gap:20px 32px;max-width:1280px';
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
    card.append(cap, note, host);
    root.append(card);
    mountOffsetMeter(host, {}).update(c.props);
  }
}
