// 1点スライダー（anthropic-skills:single-point-slider の定義そのまま。見た目は slider.css）。
// 軸の上の1点を選ぶ部品。トラックはつまみの左右で同じ線、塗りなし、目盛りは1本だけ、つまみは直径20px。
// store には触らない。値は props で受け取り、操作は callbacks で返す。
import './slider.css';
import type { UiHandle } from './handle';

export interface SliderProps {
  value: number;
  min: number;
  max: number;
  step: number;              // 矢印キー1回の刻み（ピッチは 0.01）
  coarseStep?: number;       // Shift＋矢印キー（既定 step×10）
  pageStep?: number;         // PageUp／PageDown（既定 coarseStep×10）
  tick?: number | null;      // 目盛りの位置。既定は 0 が範囲内なら 0、なければ目盛りなし。null で明示的になし
  resetValue?: number;       // ダブルクリック・Delete・Backspace で戻す値。既定は tick（なければ中央）。0 のときは「0」キーでも戻す
  ariaLabel: string;         // 何を選ぶスライダーか（例「Aのピッチ」）
  valueText?: string;        // aria-valuetext（読み上げ用の値の文字列）
  disabled?: boolean;
}
export interface SliderCallbacks {
  onInput(value: number): void;       // 動かしている間、値が変わるたびに
  onChange?(value: number): void;     // 離したとき・キーを押したとき（確定）
}

// ---- 純関数（単体テスト対象）----

/** step の小数桁数（0.01 → 2）。浮動小数の誤差を丸めるのに使う。 */
export function decimalsOf(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const s = String(step);
  if (s.includes('e-')) return Number(s.split('e-')[1]) + (s.split('e-')[0].split('.')[1]?.length ?? 0);
  return s.split('.')[1]?.length ?? 0;
}

/** 範囲に収め、step の目盛りに丸める（0.1+0.2 のような誤差を残さない）。 */
export function snap(value: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  const d = decimalsOf(step);
  const snapped = Math.round((clamped - min) / step) * step + min;
  return Math.min(max, Math.max(min, Number(snapped.toFixed(d))));
}

export interface KeyRule { min: number; max: number; step: number; coarseStep?: number; pageStep?: number; resetValue?: number }

/** キー操作で次の値を返す。扱わないキーは null。 */
export function valueForKey(key: string, shift: boolean, current: number, r: KeyRule): number | null {
  const coarse = r.coarseStep ?? r.step * 10;
  const page = r.pageStep ?? coarse * 10;
  let next: number;
  switch (key) {
    case 'ArrowRight': case 'ArrowUp': next = current + (shift ? coarse : r.step); break;
    case 'ArrowLeft': case 'ArrowDown': next = current - (shift ? coarse : r.step); break;
    case 'PageUp': next = current + page; break;
    case 'PageDown': next = current - page; break;
    case 'Home': next = r.min; break;
    case 'End': next = r.max; break;
    case 'Delete': case 'Backspace': if (r.resetValue === undefined) return null; next = r.resetValue; break;
    case '0': if (r.resetValue !== 0) return null; next = 0; break;
    default: return null;
  }
  return snap(next, r.min, r.max, r.step);
}

/** 目盛りの位置を 0〜1 の割合で返す。目盛りなしは null。 */
export function tickFraction(p: Pick<SliderProps, 'min' | 'max' | 'tick'>): number | null {
  const tick = p.tick === undefined ? (p.min <= 0 && 0 <= p.max ? 0 : null) : p.tick;
  if (tick === null || p.max <= p.min) return null;
  return Math.min(1, Math.max(0, (tick - p.min) / (p.max - p.min)));
}

export function resolveResetValue(p: Pick<SliderProps, 'min' | 'max' | 'tick' | 'resetValue'>): number {
  if (p.resetValue !== undefined) return p.resetValue;
  const t = p.tick === undefined ? (p.min <= 0 && 0 <= p.max ? 0 : null) : p.tick;
  return t ?? (p.min + p.max) / 2;
}

// ---- 部品 ----

export function mountSlider(el: HTMLElement, callbacks: SliderCallbacks): UiHandle<SliderProps> {
  const wrap = document.createElement('div');
  wrap.className = 'seek-wrap';
  const tickEl = document.createElement('span');
  tickEl.className = 'seek-tick';
  tickEl.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  input.type = 'range';
  input.className = 'seek';
  wrap.append(tickEl, input);
  el.append(wrap);

  let props: SliderProps | null = null;
  const rule = (): KeyRule => {
    const p = props!;
    return { min: p.min, max: p.max, step: p.step, coarseStep: p.coarseStep, pageStep: p.pageStep, resetValue: resolveResetValue(p) };
  };
  const emit = (v: number, commit: boolean) => {
    input.value = String(v);
    callbacks.onInput(v);
    if (commit) callbacks.onChange?.(v);
  };

  input.addEventListener('input', () => {
    if (!props) return;
    const v = snap(Number(input.value), props.min, props.max, props.step);
    callbacks.onInput(v);
  });
  input.addEventListener('change', () => {
    if (!props) return;
    callbacks.onChange?.(snap(Number(input.value), props.min, props.max, props.step));
  });
  input.addEventListener('keydown', (e) => {
    if (!props || props.disabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const next = valueForKey(e.key, e.shiftKey, Number(input.value), rule());
    if (next === null) return;
    e.preventDefault();        // ブラウザ標準の刻みではなく、こちらの刻みで動かす
    emit(next, true);
  });
  input.addEventListener('dblclick', () => {
    if (!props || props.disabled) return;
    emit(snap(resolveResetValue(props), props.min, props.max, props.step), true);
  });

  return {
    update(p) {
      props = p;
      // min/max/step を先に入れてから value（順序が逆だと範囲外の値が丸められる）
      input.min = String(p.min); input.max = String(p.max); input.step = String(p.step);
      input.value = String(snap(p.value, p.min, p.max, p.step));
      input.disabled = !!p.disabled;
      input.setAttribute('aria-label', p.ariaLabel);
      if (p.valueText !== undefined) input.setAttribute('aria-valuetext', p.valueText);
      else input.removeAttribute('aria-valuetext');
      const f = tickFraction(p);
      tickEl.hidden = f === null;
      if (f !== null) wrap.style.setProperty('--tick', String(f));
    },
    destroy() { wrap.remove(); },
  };
}
