// ミキサーのパネル（EQ 低・中・高 × A・B、EQの種類、チャンネルフェーダー×2、クロスフェーダー）。
// どれも横向きの1点スライダー。store には触らない。見た目は slider.css の「ミキサーのパネル」の節。
import './slider.css';
import type { DeckId, EqKind, MixerState } from '../types';
import type { UiHandle } from './handle';
import { mountSlider } from './slider';

export interface MixerPanelProps {
  eq: MixerState['eq'];                       // Record<DeckId, [低, 中, 高]>、各 -1..1（0＝素通し）
  eqKind: EqKind;
  fader: MixerState['fader'];                 // 0..1
  xf: number;                                 // 0＝A、1＝B（0.5＝中央）
  eqText?: (pos: number) => string;           // EQ の読み上げ用の値の文字（dB など）。既定は「+0.25」のような位置
}
export interface MixerPanelCallbacks {
  onEq(deck: DeckId, band: 0 | 1 | 2, pos: number): void;   // band 0＝低、1＝中、2＝高
  onEqKind(kind: EqKind): void;
  onFader(deck: DeckId, v: number): void;
  onCrossfader(x: number): void;
}

const DECKS: DeckId[] = ['A', 'B'];
// 画面は上から 高・中・低（ミキサーの並び）。band の添字は 低0・中1・高2
const ROWS: Array<{ band: 0 | 1 | 2; label: string; name: string }> = [
  { band: 2, label: 'HI', name: '高域' },
  { band: 1, label: 'MID', name: '中域' },
  { band: 0, label: 'LOW', name: '低域' },
];

export function defaultEqText(pos: number): string {
  const v = Math.round(pos * 100) / 100;
  return v === 0 ? '0（素通し）' : `${v > 0 ? '+' : '\u2212'}${Math.abs(v).toFixed(2)}`;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, attrs?: Record<string, string>, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

export function mountMixerPanel(el: HTMLElement, callbacks: MixerPanelCallbacks): UiHandle<MixerPanelProps> {
  const root = h('div', 'panel mixer-panel');
  const grid = h('div', 'mixer-grid');
  root.append(grid);

  const handles: Array<{ destroy(): void }> = [];
  const updaters: Array<(p: MixerPanelProps) => void> = [];

  // 見出し：A ｜ EQの種類 ｜ B
  const chip = (d: DeckId) => { const c = h('span', 'deck-chip', { 'data-deck': d, 'aria-label': `デッキ ${d}` }, `${d === 'A' ? '●' : '◆'} ${d}`); const w = h('div', 'head'); w.append(c); return w; };
  const kindSeg = h('div', 'seg', { role: 'radiogroup', 'aria-label': 'EQの種類' });
  const kIso = h('button', '', { type: 'button', role: 'radio', 'aria-label': 'アイソレーター型（帯域ごとに音量を上げ下げ。絞りきると消える）', title: 'アイソレーター型' });
  kIso.append(h('span', 'long', undefined, 'アイソレーター'), h('span', 'short', { 'aria-hidden': 'true' }, '帯域'));   // 狭いときは「帯域」（CSS で切り替え）
  const kEq = h('button', '', { type: 'button', role: 'radio', 'aria-label': 'EQ型（ブースト／カットのフィルター）', title: 'EQ型' }, 'EQ');
  kindSeg.append(kIso, kEq);
  kIso.addEventListener('click', () => callbacks.onEqKind('isolator'));
  kEq.addEventListener('click', () => callbacks.onEqKind('eq'));
  const kindCell = h('div', 'head'); kindCell.append(kindSeg);
  grid.append(chip('A'), kindCell, chip('B'));

  const slider = (host: HTMLElement, onInput: (v: number) => void, get: (p: MixerPanelProps) => Parameters<ReturnType<typeof mountSlider>['update']>[0]) => {
    const s = mountSlider(host, { onInput });
    handles.push(s);
    updaters.push((p) => s.update(get(p)));
  };

  // EQ：高・中・低 × A・B。0 に目盛り（0＝素通し）
  for (const row of ROWS) {
    const cellA = h('div'), cellB = h('div');
    grid.append(cellA, h('div', 'band', undefined, row.label), cellB);
    DECKS.forEach((d, i) => {
      slider(i === 0 ? cellA : cellB, (v) => callbacks.onEq(d, row.band, v), (p) => {
        const pos = p.eq[d][row.band];
        return {
          value: pos, min: -1, max: 1, step: 0.01, coarseStep: 0.05, pageStep: 0.25, tick: 0, resetValue: 0,
          ariaLabel: `${d} ${row.name}のEQ`, valueText: (p.eqText ?? defaultEqText)(pos),
        };
      });
    });
  }
  grid.append(h('div', 'sep'));

  // チャンネルフェーダー（0〜1。目盛りは全開の位置に1本）
  {
    const cellA = h('div'), cellB = h('div');
    grid.append(cellA, h('div', 'band', undefined, 'VOL'), cellB);
    DECKS.forEach((d, i) => {
      slider(i === 0 ? cellA : cellB, (v) => callbacks.onFader(d, v), (p) => ({
        value: p.fader[d], min: 0, max: 1, step: 0.01, coarseStep: 0.05, pageStep: 0.25, tick: 1, resetValue: 1,
        ariaLabel: `${d} のチャンネルフェーダー`, valueText: `${Math.round(p.fader[d] * 100)}%`,
      }));
    });
  }

  // クロスフェーダー（中央に目盛り）
  const xf = h('div', 'mixer-xf');
  const xfHost = h('div');
  xf.append(h('span', 'deck-name', { 'data-deck': 'A' }, '● A'), xfHost, h('span', 'deck-name', { 'data-deck': 'B' }, 'B ◆'));
  root.append(h('div', 'sep'), xf);
  slider(xfHost, (v) => callbacks.onCrossfader(v), (p) => ({
    value: p.xf, min: 0, max: 1, step: 0.01, coarseStep: 0.05, pageStep: 0.25, tick: 0.5, resetValue: 0.5,
    ariaLabel: 'クロスフェーダー（左がA、右がB）',
    valueText: p.xf === 0.5 ? '中央' : p.xf < 0.5 ? `A寄り ${Math.round((0.5 - p.xf) * 200)}%` : `B寄り ${Math.round((p.xf - 0.5) * 200)}%`,
  }));

  el.append(root);

  return {
    update(p) {
      updaters.forEach((u) => u(p));
      kIso.setAttribute('aria-checked', String(p.eqKind === 'isolator'));
      kEq.setAttribute('aria-checked', String(p.eqKind === 'eq'));
    },
    destroy() {
      handles.forEach((s) => s.destroy());
      root.remove();
    },
  };
}
