// デッキのパネル（曲名＝ドロップ先、BPM・キー・エネルギー・残り時間、再生／CUE／ナッジ、ピッチ）。
// store には触らない。見た目は slider.css の「デッキのパネル」の節。
import './slider.css';
import type { DeckId, DeckState } from '../types';
import type { UiHandle } from './handle';
import { mountSlider } from './slider';

export interface DeckPanelProps {
  deck: DeckId;
  status: DeckState['status'];   // 'ready'・'analyzing'（曲が読み込めていて音を鳴らせる）では再生・CUE・ナッジ・ピッチを使える。それ以外は使えない
  progress?: number;             // 解析の進み具合 0〜1。解析は再生と並行して進む。1 未満なら「解析中 42%」と出す（status には頼らない）
  error?: string;                // 'error' のときの文
  title: string | null;
  artist?: string | null;
  bpm: number | null;            // 曲のBPM（ピッチ0%のとき）。グリッドなしは null
  key: string | null;            // 例 "8A"
  energy: number | null;
  remainingSec: number | null;   // 残り秒（null は「—」）
  playing: boolean;
  pitchPct: number;              // 現在のピッチ（%）。rate = 1 + pitchPct/100
  pitchRangePct: 8 | 16;
  keylock: boolean;
  /**
   * 自動合わせで、小節の頭に入るのを待っているあいだ（設計書 3.7）。再生ボタンにこの2行を出す（例「A の 17小節目の頭で入ります」
   * 「あと 3拍・押すと取り消し」）。押すと onPlayPause（呼び側が取り消す）。
   */
  waiting?: { line1: string; line2: string } | null;
  /**
   * 自動合わせがこのデッキのピッチを決めているとき、その文（例「自動 +1.59%（126 → 128 BPM）」）。
   * あるあいだ、ピッチの値の欄にこの文を出し、スライダーとナッジは薄くして触れなくする。
   */
  auto?: string | null;
  /** 手動のときの「答え」（自動ならどうしたか）。ピッチの欄の下に薄く出す。null・未指定なら出さない */
  answer?: string | null;
}
export interface DeckPanelCallbacks {
  onFile(file: File): void;                       // 曲名の欄にドロップ、またはクリックで選んだファイル
  onPlayPause(): void;
  onCue(): void;                                  // Cue 1 への頭出し
  onNudge(dir: -1 | 1, down: boolean): void;      // ◀（-1：遅く）▶（+1：速く）。押した＝true、離した＝false。押している間だけ
  onPitch(pct: number): void;                     // スライダー・キー・ダブルクリック（0%）。0.01% 刻み
  onPitchRange(range: 8 | 16): void;
  onKeylock(on: boolean): void;
}

// ---- 書式（単体テスト対象）----
const MINUS = '\u2212';

/** ピッチ（%）の文字。小数は最大2桁（0.01% 刻みが見えるように）、末尾の0は1桁まで削る。例 1.6→"+1.6%"、1.63→"+1.63%"、0→"0.0%"、-0.5→"−0.5%" */
export function formatPct(pct: number): string {
  let s = Math.abs(pct).toFixed(2);
  if (s.endsWith('0')) s = s.slice(0, -1);
  if (Number(s) === 0) return `${s}%`;
  return `${pct < 0 ? MINUS : '+'}${s}%`;
}

/** 「+1.6% → 126.0 BPM」。BPM が分からないときはピッチだけ。 */
export function formatPitch(pct: number, bpm: number | null): string {
  if (bpm === null) return formatPct(pct);
  return `${formatPct(pct)} → ${(bpm * (1 + pct / 100)).toFixed(1)} BPM`;
}

/** 残り時間「−3:21」。null は「−:−−」。 */
export function formatRemaining(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec)) return `${MINUS}:${MINUS}${MINUS}`;
  const s = Math.max(0, Math.round(sec));
  return `${MINUS}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** 音を鳴らせる状態か。解析は再生と並行して進むので、解析中でも操作できる */
export function isPlayable(status: DeckState['status']): boolean {
  return status === 'ready' || status === 'analyzing';
}

/** 曲名の下の一行。解析中は進み具合（progress だけで決める。status が analyzing で progress がなければ「解析中…」） */
export function analysisLabel(status: DeckState['status'], progress: number | undefined): string | null {
  if (progress !== undefined && Number.isFinite(progress) && progress < 1) return `解析中 ${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`;
  return status === 'analyzing' && progress === undefined ? '解析中…' : null;
}

// ---- 部品 ----
type Attrs = Record<string, string>;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, attrs?: Attrs, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (attrs) for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

export function mountDeckPanel(el: HTMLElement, callbacks: DeckPanelCallbacks): UiHandle<DeckPanelProps> {
  const root = h('div', 'panel deck-panel');
  const chip = h('span', 'deck-chip');
  const titleBtn = h('button', 'deck-title is-empty', { type: 'button' });
  const nameEl = h('span', 'name');
  const subEl = h('span', 'sub');
  titleBtn.append(nameEl, subEl);
  const fileInput = h('input', '', { type: 'file', accept: 'audio/*,.m4a,.mp3', hidden: '' });
  const remain = h('div', 'deck-remain');
  const remainVal = h('span', 'mono');
  remain.append(h('span', 'cap', undefined, '残り'), remainVal);
  root.append(h('div', 'deck-head'));
  root.firstElementChild!.append(chip, titleBtn, remain, fileInput);

  const stats = h('div', 'deck-stats');
  const bpmVal = h('b'), keyVal = h('b'), energyVal = h('b');
  const stat = (label: string, v: HTMLElement) => { const s = h('span'); s.append(label, v); return s; };
  stats.append(stat('BPM', bpmVal), stat('KEY', keyVal), stat('ENERGY', energyVal));

  const transport = h('div', 'deck-transport');
  const playBtn = h('button', 'btn play', { type: 'button' });
  const cueBtn = h('button', 'btn cue', { type: 'button', 'aria-label': 'CUE（Cue 1 へ頭出し）' }, 'CUE');
  const nudgeBack = h('button', 'btn nudge', { type: 'button', 'aria-label': 'ナッジ：遅く（押している間だけ）' }, '◀');
  const nudgeFwd = h('button', 'btn nudge', { type: 'button', 'aria-label': 'ナッジ：速く（押している間だけ）' }, '▶');
  transport.append(playBtn, cueBtn, h('span', 'gap'), h('span', 'nudge-cap', undefined, 'ナッジ'), nudgeBack, nudgeFwd);

  const pitch = h('div', 'deck-pitch');
  const pitchRow = h('div', 'row');
  const readout = h('span', 'readout');
  const pitchCap = h('span', 'cap', undefined, 'ピッチ（ダブルクリックで0%に戻す）');
  pitchRow.append(pitchCap, readout);
  const sliderHost = h('div', 'pitch-slider');
  const answerEl = h('div', 'deck-answer', { 'aria-live': 'polite' });
  answerEl.hidden = true;
  pitch.append(pitchRow, sliderHost, answerEl);

  const opts = h('div', 'deck-opts');
  const rangeSeg = h('div', 'seg', { role: 'radiogroup', 'aria-label': 'ピッチの幅' });
  const r8 = h('button', '', { type: 'button', role: 'radio' }, '±8%');
  const r16 = h('button', '', { type: 'button', role: 'radio' }, '±16%');
  rangeSeg.append(r8, r16);
  const keylockBtnWrap = h('div', 'seg');
  const keylockBtn = h('button', '', { type: 'button' }, 'キーロック');
  keylockBtnWrap.append(keylockBtn);
  opts.append(h('span', 'cap', undefined, 'ピッチの幅'), rangeSeg, h('span', 'gap'), keylockBtnWrap);

  root.append(stats, transport, pitch, opts);
  el.append(root);

  let props: DeckPanelProps | null = null;
  const slider = mountSlider(sliderHost, {
    onInput: (v) => callbacks.onPitch(v),
  });

  // ---- 操作 ----
  playBtn.addEventListener('click', () => callbacks.onPlayPause());
  cueBtn.addEventListener('click', () => callbacks.onCue());
  r8.addEventListener('click', () => callbacks.onPitchRange(8));
  r16.addEventListener('click', () => callbacks.onPitchRange(16));
  keylockBtn.addEventListener('click', () => { if (props) callbacks.onKeylock(!props.keylock); });

  // ナッジ：押している間だけ。離す・外れる・フォーカスを失う・パネルが消えるのどれでも必ず離す
  const releases: Array<() => void> = [];
  const wireNudge = (btn: HTMLButtonElement, dir: -1 | 1) => {
    let down = false;
    const press = () => { if (down || btn.disabled) return; down = true; btn.classList.add('is-pressed'); callbacks.onNudge(dir, true); };
    const release = () => { if (!down) return; down = false; btn.classList.remove('is-pressed'); callbacks.onNudge(dir, false); };
    btn.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; btn.setPointerCapture?.(e.pointerId); press(); });
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('blur', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); press(); } });
    btn.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
    releases.push(release);
  };
  wireNudge(nudgeBack, -1);
  wireNudge(nudgeFwd, 1);

  // 曲名の欄＝ドロップ先（クリックで選ぶことも）
  const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
  titleBtn.addEventListener('dragenter', (e) => { if (hasFiles(e)) { e.preventDefault(); titleBtn.classList.add('is-dragover'); } });
  titleBtn.addEventListener('dragover', (e) => { if (hasFiles(e)) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; titleBtn.classList.add('is-dragover'); } });
  titleBtn.addEventListener('dragleave', () => titleBtn.classList.remove('is-dragover'));
  titleBtn.addEventListener('drop', (e) => {
    e.preventDefault();
    titleBtn.classList.remove('is-dragover');
    const f = e.dataTransfer?.files?.[0];
    if (f) callbacks.onFile(f);
  });
  titleBtn.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    const f = fileInput.files?.[0];
    fileInput.value = '';
    if (f) callbacks.onFile(f);
  });

  return {
    update(p) {
      props = p;
      const playable = isPlayable(p.status);
      root.dataset.deck = p.deck;
      chip.dataset.deck = p.deck;
      chip.textContent = `${p.deck === 'A' ? '●' : '◆'} ${p.deck}`;
      chip.setAttribute('aria-label', `デッキ ${p.deck}`);

      titleBtn.classList.toggle('is-empty', p.status === 'empty');
      titleBtn.classList.toggle('is-error', p.status === 'error');
      titleBtn.setAttribute('aria-label', `デッキ ${p.deck}：曲を読み込む（ファイルをドロップ、またはクリックして選ぶ）`);
      let name: string, sub = '';
      switch (p.status) {
        case 'empty': name = '曲をここにドロップ'; sub = 'またはクリックして選ぶ'; break;
        case 'loading': name = '読み込み中…'; break;
        case 'error': name = p.error ?? '読み込めませんでした'; sub = 'ほかのファイルをドロップできます'; break;
        default: {   // ready・analyzing
          name = p.title ?? (p.status === 'analyzing' ? '解析中…' : '(無題)');
          sub = analysisLabel(p.status, p.progress) ?? p.artist ?? '';
        }
      }
      nameEl.textContent = name;
      subEl.textContent = sub;
      subEl.hidden = sub === '';

      remainVal.textContent = playable ? formatRemaining(p.remainingSec) : formatRemaining(null);
      bpmVal.textContent = p.bpm === null ? '—' : p.bpm.toFixed(1);
      keyVal.textContent = p.key ?? '—';
      energyVal.textContent = p.energy === null ? '—' : String(p.energy);

      const w = p.waiting ?? null;
      if (w) {
        const lines = h('span', 'wait-lines');
        lines.append(h('span', 'wait-1', undefined, w.line1), h('span', 'wait-2', undefined, w.line2));
        playBtn.replaceChildren(h('span', 'ico ico-wait', { 'aria-hidden': 'true' }), lines);
        playBtn.setAttribute('aria-label', `${w.line1}（${w.line2}）`);
      } else {
        playBtn.replaceChildren(h('span', `ico ${p.playing ? 'ico-pause' : 'ico-play'}`, { 'aria-hidden': 'true' }), p.playing ? '一時停止' : '再生');
        playBtn.setAttribute('aria-label', p.playing ? '一時停止' : '再生');
      }
      playBtn.classList.toggle('is-waiting', !!w);
      transport.classList.toggle('is-waiting', !!w);
      playBtn.setAttribute('aria-pressed', String(p.playing && !w));
      const auto = p.auto ?? null;
      playBtn.disabled = !playable;
      cueBtn.disabled = !playable;
      nudgeBack.disabled = !playable || !!auto;
      nudgeFwd.disabled = !playable || !!auto;
      if (!playable || auto) releases.forEach((r) => r());

      const text = auto ?? formatPitch(p.pitchPct, p.bpm);
      readout.textContent = text;
      pitch.classList.toggle('is-auto', !!auto);
      pitchCap.textContent = auto ? 'ピッチ' : 'ピッチ（ダブルクリックで0%に戻す）';
      transport.classList.toggle('is-auto', !!auto);
      slider.update({
        value: p.pitchPct, min: -p.pitchRangePct, max: p.pitchRangePct,
        step: 0.01, coarseStep: 0.1, pageStep: 1, tick: 0, resetValue: 0,
        ariaLabel: `デッキ ${p.deck} のピッチ`, valueText: text, disabled: !playable || !!auto,
      });
      const ans = p.answer ?? '';
      if (answerEl.textContent !== ans) answerEl.textContent = ans;
      answerEl.hidden = ans === '';

      r8.setAttribute('aria-checked', String(p.pitchRangePct === 8));
      r16.setAttribute('aria-checked', String(p.pitchRangePct === 16));
      keylockBtn.setAttribute('aria-pressed', String(p.keylock));
      keylockBtn.textContent = p.keylock ? 'キーロック：オン' : 'キーロック：オフ';
    },
    destroy() {
      releases.forEach((r) => r());
      slider.destroy();
      root.remove();
    },
  };
}
