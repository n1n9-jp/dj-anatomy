// gallery.html の「パネル」の節。デッキ A・B、ミキサー、単体のスライダー（定義の確認用）を並べる。
// 値は gallery の中だけで持ち、操作に応じて update し直す（本番の結線は I-1）。
import { mountDeckPanel, type DeckPanelProps } from '../ui/deckPanel';
import { mountMixerPanel, type MixerPanelProps } from '../ui/mixerPanel';
import { mountSlider } from '../ui/slider';
import { mountSyncSwitch, type SyncSwitchProps } from '../ui/syncSwitch';
import type { DeckId } from '../types';

const root = document.getElementById('gallery-panel')!;
const style = document.createElement('style');
style.textContent = `
  #gallery-panel .stage { display: grid; grid-template-columns: 1fr minmax(380px, 1.1fr) 1fr; border: 1px solid var(--rule); max-width: 1440px; }
  #gallery-panel .stage > div { border-right: 1px solid var(--rule); min-width: 0; }
  #gallery-panel .stage > div:last-child { border-right: 0; }
  #gallery-panel .log { font: 12px var(--font-mono); color: var(--ink-soft); margin: 8px 0 20px; min-height: 1.4em; }
  #gallery-panel .single { display: grid; grid-template-columns: 180px minmax(240px, 420px) 1fr; gap: 10px 16px; align-items: center; margin-top: 12px; max-width: 900px; }
  #gallery-panel .single .cap { font: 12px var(--font-mono); color: var(--ink-soft); }
  #gallery-panel .single .val { font: 12px var(--font-mono); }
  #gallery-panel h3 { font: 600 12px var(--font-mono); margin: 20px 0 0; color: var(--ink-soft); }
`;
document.head.append(style);

const log = document.createElement('div');
log.className = 'log';
const say = (s: string) => { log.textContent = s; };

// ---- デッキ ----
const decks: Record<DeckId, DeckPanelProps> = {
  A: { deck: 'A', status: 'ready', title: 'Deep Space Groove', artist: 'Studio Nine', bpm: 124.0, key: '8A', energy: 7,
       remainingSec: 201, playing: true, pitchPct: 0, pitchRangePct: 8, keylock: true },
  B: { deck: 'B', status: 'ready', title: 'Tokyo Night Drive', artist: 'Hikari', bpm: 124.0, key: '9A', energy: 6,
       remainingSec: 254, playing: false, pitchPct: 1.6, pitchRangePct: 8, keylock: false },
};
const deckHandles = {} as Record<DeckId, ReturnType<typeof mountDeckPanel>>;

const stage = document.createElement('div');
stage.className = 'stage';
const cellA = document.createElement('div'), cellM = document.createElement('div'), cellB = document.createElement('div');
stage.append(cellA, cellM, cellB);

for (const [d, cell] of [['A', cellA], ['B', cellB]] as const) {
  deckHandles[d] = mountDeckPanel(cell, {
    onFile: (f) => { say(`デッキ ${d} に ${f.name} をドロップ`); },
    onPlayPause: () => { decks[d] = { ...decks[d], playing: !decks[d].playing }; deckHandles[d].update(decks[d]); say(`デッキ ${d}：${decks[d].playing ? '再生' : '一時停止'}`); },
    onCue: () => say(`デッキ ${d}：CUE`),
    onNudge: (dir, down) => say(`デッキ ${d}：ナッジ ${dir < 0 ? '◀' : '▶'} ${down ? '押した' : '離した'}`),
    onPitch: (pct) => { decks[d] = { ...decks[d], pitchPct: pct }; deckHandles[d].update(decks[d]); say(`デッキ ${d}：ピッチ ${pct}`); },
    onPitchRange: (r) => {
      const pct = Math.max(-r, Math.min(r, decks[d].pitchPct));
      decks[d] = { ...decks[d], pitchRangePct: r, pitchPct: pct }; deckHandles[d].update(decks[d]); say(`デッキ ${d}：幅 ±${r}%`);
    },
    onKeylock: (on) => { decks[d] = { ...decks[d], keylock: on }; deckHandles[d].update(decks[d]); say(`デッキ ${d}：キーロック ${on ? 'オン' : 'オフ'}`); },
  });
  deckHandles[d].update(decks[d]);
}

// ---- ミキサー ----
let mixer: MixerPanelProps = { eq: { A: [0, 0, 0], B: [0, -0.4, 0.25] }, eqKind: 'isolator', fader: { A: 1, B: 0.7 }, xf: 0.5 };
const mixerHandle = mountMixerPanel(cellM, {
  onEq: (d, band, pos) => { const eq = { ...mixer.eq, [d]: mixer.eq[d].map((v, i) => (i === band ? pos : v)) } as MixerPanelProps['eq']; mixer = { ...mixer, eq }; mixerHandle.update(mixer); say(`EQ ${d} 帯域${band}：${pos}`); },
  onEqKind: (kind) => { mixer = { ...mixer, eqKind: kind }; mixerHandle.update(mixer); say(`EQの種類：${kind}`); },
  onFader: (d, v) => { mixer = { ...mixer, fader: { ...mixer.fader, [d]: v } }; mixerHandle.update(mixer); say(`フェーダー ${d}：${v}`); },
  onCrossfader: (x) => { mixer = { ...mixer, xf: x }; mixerHandle.update(mixer); say(`クロスフェーダー：${x}`); },
});
mixerHandle.update(mixer);

root.append(stage, log);

// ---- 空・読み込み中・解析中・エラーの見え方 ----
const states = document.createElement('div');
states.className = 'stage';
states.dataset.states = '';
const stateProps: DeckPanelProps[] = [
  { ...decks.A, status: 'empty', title: null, artist: null, bpm: null, key: null, energy: null, remainingSec: null, playing: false },
  // 解析は再生と並行して進む：解析中（progress 42%）でも、再生・CUE・ナッジ・ピッチは使える。BPM・キー・ENERGY はまだ出ない
  { ...decks.B, status: 'analyzing', progress: 0.42, title: 'Tokyo Night Drive', artist: null, bpm: null, key: null, energy: null, remainingSec: 254, playing: true },
  { ...decks.A, status: 'error', error: 'この形式は読み込めません', title: null, bpm: null, key: null, energy: null, remainingSec: null, playing: false },
];
const stateCells = stateProps.map(() => document.createElement('div'));
states.append(...stateCells);
stateProps.forEach((p, i) => mountDeckPanel(stateCells[i], {
  onFile: () => {}, onPlayPause: () => {}, onCue: () => {}, onNudge: () => {}, onPitch: () => {}, onPitchRange: () => {}, onKeylock: () => {},
}).update(p));
const h3a = document.createElement('h3'); h3a.textContent = 'デッキの状態：空／解析中（再生・ナッジ・ピッチは操作できる）／エラー';
root.append(h3a, states);

// ---- 狭いミキサー（EQ の種類の「アイソレーター」が「帯域」になる）----
const narrow = document.createElement('div');
narrow.className = 'stage';
narrow.dataset.narrow = '';
narrow.style.gridTemplateColumns = '380px';
const narrowCell = document.createElement('div');
narrow.append(narrowCell);
mountMixerPanel(narrowCell, { onEq: () => {}, onEqKind: () => {}, onFader: () => {}, onCrossfader: () => {} }).update(mixer);
const h3n = document.createElement('h3'); h3n.textContent = 'ミキサー（狭いとき：EQ の種類は「帯域」と出る）';
root.append(h3n, narrow);

// ---- 単体のスライダー（定義の確認用。つまみの左右でトラックが同じ、塗りなし、0 に目盛り1本）----
const h3b = document.createElement('h3'); h3b.textContent = '1点スライダー：値を変えても、トラックは塗られない';
const single = document.createElement('div');
single.className = 'single';
const cases = [
  { cap: 'ピッチ −5.20%（左寄り）', value: -5.2, min: -8, max: 8, step: 0.01, tick: 0 as number },
  { cap: 'ピッチ 0%（つまみが目盛りの上）', value: 0, min: -8, max: 8, step: 0.01, tick: 0 },
  { cap: 'ピッチ +7.80%（右寄り）', value: 7.8, min: -8, max: 8, step: 0.01, tick: 0 },
  { cap: '無効（disabled）', value: 3, min: -8, max: 8, step: 0.01, tick: 0, disabled: true },
];
for (const c of cases) {
  const cap = document.createElement('div'); cap.className = 'cap'; cap.textContent = c.cap;
  const host = document.createElement('div');
  const val = document.createElement('div'); val.className = 'val'; val.textContent = String(c.value);
  single.append(cap, host, val);
  const s = mountSlider(host, { onInput: (v) => { val.textContent = String(v); s.update({ ...c, value: v, ariaLabel: c.cap }); } });
  s.update({ ...c, ariaLabel: c.cap });
}
root.append(h3b, single);

// ---- 自動合わせ（SY-1、設計書 3.7）：待っている／自動がピッチを決めている／手動の答え、と切り替え ----
const h3s = document.createElement('h3'); h3s.textContent = '自動合わせ：小節の頭を待っている（押すと取り消し）／自動がピッチを決めている（スライダーとナッジは触れない）／手動の答え';
const syncRow = document.createElement('div');
syncRow.className = 'stage';
syncRow.dataset.sync = '';
const syncProps: DeckPanelProps[] = [
  { ...decks.B, title: 'Tokyo Night Drive', bpm: 126, pitchPct: 1.5873, playing: true,
    waiting: { line1: 'A の 17小節目の頭で入ります', line2: 'あと 3拍・押すと取り消し' }, auto: '自動 +1.59%（126 → 128 BPM）' },
  { ...decks.B, title: 'Tokyo Night Drive', bpm: 126, pitchPct: 1.5873, playing: true, auto: '自動 +1.59%（126 → 128 BPM）' },
  { ...decks.B, title: 'Tokyo Night Drive', bpm: 126, pitchPct: 0, playing: false, answer: '答え：ピッチ +1.59%（126 → 128 BPM）、A の 17小節目の頭で入れる' },
];
const syncCells = syncProps.map(() => document.createElement('div'));
syncRow.append(...syncCells);
syncProps.forEach((p, i) => mountDeckPanel(syncCells[i], {
  onFile: () => {}, onPlayPause: () => say(`自動合わせの見本 ${i + 1}：再生ボタン（待っているなら取り消し）`), onCue: () => {},
  onNudge: (dir, down) => say(`自動合わせの見本 ${i + 1}：ナッジ ${dir} ${down}`), onPitch: (v) => say(`自動合わせの見本 ${i + 1}：ピッチ ${v}`),
  onPitchRange: () => {}, onKeylock: () => {},
}).update(p));
const switchHost = document.createElement('div');
switchHost.style.cssText = 'display:flex;gap:24px;margin:10px 0 0;';
const swAuto = document.createElement('div'), swManual = document.createElement('div');
switchHost.append(swAuto, swManual);
let swState: SyncSwitchProps = { mode: 'auto', showAnswer: true };
const sw = mountSyncSwitch(swAuto, {
  onMode: (m) => { swState = { ...swState, mode: m }; sw.update(swState); say(`合わせ方：${m}`); },
  onShowAnswer: (on) => { swState = { ...swState, showAnswer: on }; sw.update(swState); say(`答え：${on ? '出す' : '隠す'}`); },
});
sw.update(swState);
mountSyncSwitch(swManual, { onMode: () => {}, onShowAnswer: () => {} }).update({ mode: 'manual', showAnswer: true });
root.append(h3s, syncRow, switchHost);
