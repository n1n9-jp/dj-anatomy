// 自動合わせで入った瞬間の、A の小節線と B の小節線を結ぶ縦の線と「A 17小節目 ↔ B 1小節目」（設計書 3.7）。
// 寄りの領域（A の波形・ずれ表示・B の波形）全体に重ねる。波形は再生位置を中央に固定して流れるので、
// 2つの小節線は同じ x にあり、線は縦にまっすぐ。x は呼び側（I-1）が waveformView の secToX で求めて渡す。
// store には触らない。マウスの操作は下の部品に通す（pointer-events: none）。
import type { UiHandle } from './handle';

export interface SyncLinkProps {
  /** 線の x（領域の左端から CSS px）。null なら出さない */
  x: number | null;
  /** 例「A 17小節目 ↔ B 1小節目」 */
  label: string;
  /** 文の y（領域の上端から CSS px。A の波形の下端あたり） */
  labelY: number;
  /** 濃さ 0〜1（終わりの小節で薄くして消す） */
  opacity: number;
}

export function mountSyncLink(el: HTMLElement): UiHandle<SyncLinkProps> {
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  const root = document.createElement('div');
  root.className = 'sync-link';
  root.setAttribute('role', 'status');
  const line = document.createElement('div');
  line.className = 'sync-link-line';
  const label = document.createElement('div');
  label.className = 'sync-link-label';
  root.append(line, label);
  root.hidden = true;
  el.append(root);
  let last = '';
  return {
    update(p) {
      const key = p.x === null ? '' : `${Math.round(p.x * 2) / 2}|${p.label}|${Math.round(p.labelY)}|${p.opacity.toFixed(2)}`;
      if (key === last) return;
      last = key;
      if (p.x === null) { root.hidden = true; return; }
      root.hidden = false;
      root.style.transform = `translateX(${p.x}px)`;
      root.style.opacity = String(p.opacity);
      if (label.textContent !== p.label) label.textContent = p.label;
      label.style.top = `${p.labelY}px`;
    },
    destroy() { root.remove(); },
  };
}
