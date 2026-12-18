// gallery.html の「使い方」の節：手順の帯を、モード（自動・手動）と手順ごとに並べる（スクリーンショット用）。
// 実際のヘッダの中ほどの幅（1280px 幅の画面で、ヘッダの中ほどに残る幅）の枠に入れて、2行に収まることを見る。
import { guideSteps, guideView, mountGuide, type GuideMode, type GuideObs } from '../ui/guide';

/** 1280×800 のヘッダで、帯の枠（.guide-host、左右の余白 16px ずつ込み）の幅（px）。実物は 577＋32 */
const STRIP_W = 609;

const sample = (mode: GuideMode): GuideObs => ({
  mode, loaded: { A: false, B: false }, playing: { A: false, B: false }, bWaiting: false, xf: 0.5, lowA: 0,
  pitchPctB: 0, pitchTargetPct: 1.5873, manualMatches: 0,
});

const root = document.getElementById('gallery-guide')!;
const css = document.createElement('style');
css.textContent = `
#gallery-guide .mode { font: 600 12px var(--font-mono); color: var(--ink-soft); margin: 14px 0 6px; }
#gallery-guide .cell { display: flex; align-items: center; gap: 12px; margin: 0 0 8px; }
#gallery-guide .cell .head { width: ${STRIP_W}px; height: 47px; border: 1px solid var(--rule); display: flex; align-items: center; justify-content: center; }
#gallery-guide .cell .head .guide-host { margin: 0 16px; flex: 1 1 0; min-width: 0; display: flex; justify-content: center; }
#gallery-guide .cell .btn-host { display: none; }
#gallery-guide .cell .id { font: 11px var(--font-mono); color: var(--ink-soft); }
`;
document.head.append(css);

for (const mode of ['auto', 'manual'] as const) {
  const title = document.createElement('div');
  title.className = 'mode';
  title.textContent = mode === 'auto' ? '自動（7手順）' : '手動（8手順）';
  root.append(title);
  for (const step of guideSteps(mode)) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    const head = document.createElement('div');
    head.className = 'head';
    const host = document.createElement('div');
    host.className = 'guide-host';
    const btnHost = document.createElement('div');
    btnHost.className = 'btn-host';
    head.append(host);
    const id = document.createElement('span');
    id.className = 'id';
    id.textContent = step.id;
    cell.append(head, id, btnHost);
    root.append(cell);
    const obs = sample(mode);
    mountGuide({ strip: host, button: btnHost }, { onToggle: () => {} })
      .update({ open: true, view: { ...guideView({ mode, id: step.id, matchBase: 0 }, obs), targets: [] } });
  }
}
