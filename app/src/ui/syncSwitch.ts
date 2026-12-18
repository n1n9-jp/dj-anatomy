// 「自動／手動」の切り替え（ヘッダ。設計書 3.7）と、手動のときの「答え」の出し入れ。
// store には触らない。見た目は slider.css の .seg（デッキの「ピッチの幅」と同じ形）と app.css の .sync-switch。
import './slider.css';
import type { UiHandle } from './handle';

export type SyncSwitchMode = 'auto' | 'manual';
export interface SyncSwitchProps {
  mode: SyncSwitchMode;
  /** 手動のとき「答え」を出すか。自動のときは切り替えを出さない */
  showAnswer: boolean;
}
export interface SyncSwitchCallbacks {
  onMode(mode: SyncSwitchMode): void;
  onShowAnswer(on: boolean): void;
}

export function mountSyncSwitch(el: HTMLElement, callbacks: SyncSwitchCallbacks): UiHandle<SyncSwitchProps> {
  const root = document.createElement('div');
  root.className = 'sync-switch';
  const cap = document.createElement('span');
  cap.className = 'cap';
  cap.textContent = '合わせ方';
  const seg = document.createElement('div');
  seg.className = 'seg';
  seg.setAttribute('role', 'radiogroup');
  seg.setAttribute('aria-label', '合わせ方（自動／手動）');
  const mk = (text: string, title: string) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.textContent = text; b.title = title;
    return b;
  };
  const autoBtn = mk('自動', '速さと拍の頭をツールが合わせる（何をしたかは画面に出す）');
  const manualBtn = mk('手動', 'ピッチとナッジで自分で合わせる');
  autoBtn.dataset.mode = 'auto'; manualBtn.dataset.mode = 'manual';
  seg.append(autoBtn, manualBtn);
  const ansWrap = document.createElement('div');
  ansWrap.className = 'seg';
  const ansBtn = document.createElement('button');
  ansBtn.type = 'button';
  ansBtn.className = 'answer-toggle';
  ansWrap.append(ansBtn);
  root.append(cap, seg, ansWrap);
  el.append(root);

  let props: SyncSwitchProps = { mode: 'auto', showAnswer: true };
  autoBtn.addEventListener('click', () => callbacks.onMode('auto'));
  manualBtn.addEventListener('click', () => callbacks.onMode('manual'));
  ansBtn.addEventListener('click', () => callbacks.onShowAnswer(!props.showAnswer));

  function update(p: SyncSwitchProps): void {
    props = p;
    autoBtn.setAttribute('aria-checked', String(p.mode === 'auto'));
    manualBtn.setAttribute('aria-checked', String(p.mode === 'manual'));
    ansWrap.hidden = p.mode !== 'manual';
    ansBtn.setAttribute('aria-pressed', String(p.showAnswer));
    ansBtn.textContent = p.showAnswer ? '答え：表示' : '答え：隠す';
    ansBtn.setAttribute('aria-label', p.showAnswer ? '答え（自動ならどうしたか）を出している。押すと隠す' : '答え（自動ならどうしたか）を隠している。押すと出す');
  }
  update(props);
  return { update, destroy() { root.remove(); } };
}
