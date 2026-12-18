// 最後に使った入力の種類（マウス・タッチか、キーボードの Tab か）を <html data-input> に書く。見た目は focus.css。
// CSS の :focus-visible だけでは、クリックしたあとにキーを押す／ファイル選択が閉じたときに輪が出てしまうため。
// 'keyboard' になるのは Tab（Shift+Tab）を押したときだけ。DJ のキー（Q・U など）では切り替えない。
import './focus.css';

export type InputKind = 'pointer' | 'keyboard';

/** doc に入力の種類の追跡を付ける。戻り値は外す関数（テスト用） */
export function installFocusModality(doc: Document = document): () => void {
  const root = doc.documentElement;
  const set = (k: InputKind) => { if (root.dataset.input !== k) root.dataset.input = k; };
  const onPointer = () => set('pointer');
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) set('keyboard'); };
  // capture：ページの中で stopPropagation されても拾う
  doc.addEventListener('pointerdown', onPointer, true);
  doc.addEventListener('keydown', onKey, true);
  return () => {
    doc.removeEventListener('pointerdown', onPointer, true);
    doc.removeEventListener('keydown', onKey, true);
    delete root.dataset.input;
  };
}
