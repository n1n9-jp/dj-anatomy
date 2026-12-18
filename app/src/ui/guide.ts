// 使い方の手順（H-1）。初めて開いた人を、1回のつなぎ（A を鳴らし、B を入れ、クロスフェーダーと LOW で渡す）へ導く。
//
// 約束：
//  - 手順は「次へ」を押して進めない。アプリの状態を見て、本当にその操作が起きたら進む（advanceGuide は状態 → 進み具合の純関数）。
//  - 進み具合は前にしか進まない（クロスフェーダーを戻しても、LOW を戻しても手順は戻らない）。戻るのは、
//    B を入れる手順（自動の enterB、手動の nudgeB）の最中に A も B も止まったときだけ（A を鳴らす手順へ）。
//  - 文に書くのは、アプリにある動作だけ。キーは main.ts の KEYMAP、「答え」「自動」は state/autoSync.ts にあるもの。
//  - store には触らない。state → GuideObs の組み立ては main.ts（guideObs）が行い、ここは受け取って判定・描画する。
//  - 開閉は localStorage に覚える（読み書きは try/catch。使えなくても動く）。初めて開いたときは開いておく。
//  - 見た目は guide.css、置き場所（ヘッダの中ほど。レイアウトの高さは変えない）は app.css。強調は対象の部品に .guide-target を付けるだけで、
//    部品自体の見た目（1点スライダーを含む）は変えない。
import './guide.css';
import { formatPitchPct } from '../state/sync';
import type { UiHandle } from './handle';

export type GuideMode = 'auto' | 'manual';

/** 手順を進めるかどうかの判定に使う、アプリの状態の抜き出し（main.ts の guideObs が毎フレーム作る） */
export interface GuideObs {
  mode: GuideMode;
  /** 曲が入っていて、音を鳴らせる（読み込み中・失敗は false） */
  loaded: { A: boolean; B: boolean };
  /** 再生中（store の playing。自動で小節の頭を待っているあいだも true） */
  playing: { A: boolean; B: boolean };
  /** B が自動で A の小節の頭を待っているあいだ（予約済みで、まだ入っていない） */
  bWaiting: boolean;
  /** クロスフェーダー 0＝A、1＝B */
  xf: number;
  /** A の LOW の EQ の位置 −1〜1（0＝素通し） */
  lowA: number;
  /** B のピッチ（%） */
  pitchPctB: number;
  /** 「答え」の B のピッチ（%）。A を基準にした自動合わせの値。求められなければ null */
  pitchTargetPct: number | null;
  /** 手動で「ずれ ±10ms 以内を 8拍」が成り立った回数（一行解説の「合いました」が出るたびに +1） */
  manualMatches: number;
}

// ---------------------------------------------------------------------------------------------
// しきい値

/** クロスフェーダーが「真ん中を B 側へ越えた」とみなす位置（0.5 が中央、0.6＝「B寄り 20%」）。0.51 で終わらせない余裕 */
export const GUIDE_XF_PAST = 0.6;
/** A の LOW が「下がった」とみなす位置。−0.5＝半分より下。アイソレーター型で音量 0.5 倍（−6dB）、EQ型で約 −13dB。−1 が絞りきり */
export const GUIDE_LOW_DOWN = -0.5;
/** 手動：B のピッチが「答えの値」に合ったとみなす幅（%）。0.1% のずれは 1拍（約 0.47 秒）あたり約 0.5ms、8拍で約 4ms。±10ms の枠に収まる */
export const GUIDE_PITCH_TOL_PCT = 0.1;

// ---------------------------------------------------------------------------------------------
// 手順

export type GuideStepId = 'loadA' | 'loadB' | 'playA' | 'enterB' | 'pitchB' | 'nudgeB' | 'crossfade' | 'lowA' | 'finish';

export interface GuideStep {
  id: GuideStepId;
  /** 画面に出す文 */
  text(obs: GuideObs): string;
  /** 強調する部品（CSS セレクタ） */
  targets: readonly string[];
}

const T = {
  titleA: '[data-region="deckA"] .deck-title',
  titleB: '[data-region="deckB"] .deck-title',
  playA: '[data-region="deckA"] .btn.play',
  playB: '[data-region="deckB"] .btn.play',
  nudgeB: '[data-region="deckB"] .btn.nudge',
  pitchB: '[data-region="deckB"] .deck-pitch',
  crossfader: '[data-region="mixer"] .mixer-xf',
  lowA: '[data-region="mixer"] .seek-wrap:has(> input[aria-label="A 低域のEQ"])',
} as const;

const STEP: Record<GuideStepId, GuideStep> = {
  loadA: { id: 'loadA', targets: [T.titleA], text: () => 'A（左下）の点線の欄に曲をドロップするか、クリックして選ぶ' },
  loadB: { id: 'loadB', targets: [T.titleB], text: () => 'B（右下）の点線の欄にも、曲をドロップするか、クリックして選ぶ' },
  playA: { id: 'playA', targets: [T.playA], text: () => 'A の再生を押す（キー Q）' },
  enterB: {
    id: 'enterB', targets: [T.playB],
    text: () => 'B の再生を押す（キー U）。自動で速さを合わせ、A の次の小節の頭から B が入る',
  },
  pitchB: {
    id: 'pitchB', targets: [T.pitchB],
    text: (o) => `B のピッチを、答えの値${o.pitchTargetPct === null ? '' : `（${formatPitchPct(o.pitchTargetPct)}）`}に合わせる`,
  },
  nudgeB: {
    id: 'nudgeB', targets: [T.playB, T.nudgeB],
    text: () => 'B の再生を A の小節の頭で押し、ナッジで◆を中央に寄せる（ずれ ±10ms 以内を 8拍）',
  },
  crossfade: { id: 'crossfade', targets: [T.crossfader], text: () => 'クロスフェーダーをゆっくり B へ動かす' },
  lowA: { id: 'lowA', targets: [T.lowA], text: () => 'A の LOW を下げて、低音を B に渡す' },
  finish: { id: 'finish', targets: [], text: (o) => o.mode === 'auto'
    ? '1回つなげました。手動に切り替えると、同じことを自分で合わせる練習ができます'
    : '手動で1回つなげました。自動に切り替えると、同じことをツールが合わせます' },
};

const ORDER: Record<GuideMode, readonly GuideStepId[]> = {
  auto: ['loadA', 'loadB', 'playA', 'enterB', 'crossfade', 'lowA', 'finish'],
  manual: ['loadA', 'loadB', 'playA', 'pitchB', 'nudgeB', 'crossfade', 'lowA', 'finish'],
};

/** モードごとの手順の並び（番号／総数は、この並びの添字＋1／長さ） */
export function guideSteps(mode: GuideMode): GuideStep[] {
  return ORDER[mode].map((id) => STEP[id]);
}

/** その手順が終わったか（finish は終わらない） */
function isDone(id: GuideStepId, o: GuideObs, matchBase: number): boolean {
  switch (id) {
    case 'loadA': return o.loaded.A;
    case 'loadB': return o.loaded.B;
    case 'playA': return o.playing.A;
    case 'enterB': return o.playing.B && !o.bWaiting;                         // 待っているあいだは playing が true でも、まだ入っていない
    case 'pitchB': return o.pitchTargetPct !== null && Math.abs(o.pitchPctB - o.pitchTargetPct) <= GUIDE_PITCH_TOL_PCT;
    case 'nudgeB': return o.manualMatches > matchBase;                        // 手順に入ったあとに「合いました」が出た
    case 'crossfade': return o.xf >= GUIDE_XF_PAST;
    case 'lowA': return o.lowA <= GUIDE_LOW_DOWN;
    case 'finish': return false;
  }
}

/** 進み具合。id は ORDER[mode] の中のいまの手順。matchBase は nudgeB に入った時点の manualMatches */
export interface GuideProgress { mode: GuideMode; id: GuideStepId; matchBase: number }

export function initialProgress(o: GuideObs): GuideProgress {
  return { mode: o.mode, id: 'loadA', matchBase: o.manualMatches };
}

/** B を入れる手順（モードで中身が違う）。モードを切り替えたら、この区間の頭からやり直す */
const JOIN: ReadonlySet<GuideStepId> = new Set(['enterB', 'pitchB', 'nudgeB']);

/**
 * 状態を見て、手順を進める。終わった手順は続けて飛ばす（読み込み済みの曲がある、すでに鳴っている、など）。
 * モードが変わったら、B を入れる区間にいた場合はその区間の頭から。それ以外は同じ手順のまま。
 */
export function advanceGuide(p: GuideProgress, o: GuideObs): GuideProgress {
  const order = ORDER[o.mode];
  let id = p.id;
  let matchBase = p.matchBase;
  if (p.mode !== o.mode) id = JOIN.has(id) ? order[3]! : id;
  // 巻き戻し：B を入れる手順の最中に、A も B も止まった（A を鳴らす手順へ）。手動のピッチの手順は止まっていても続けられる
  if ((id === 'enterB' || id === 'nudgeB') && !o.playing.A && !o.playing.B) id = 'playA';
  for (let guard = 0; guard < order.length; guard++) {
    if (!isDone(id, o, matchBase)) break;
    id = order[order.indexOf(id) + 1]!;
    if (id === 'nudgeB') matchBase = o.manualMatches;
  }
  return { mode: o.mode, id, matchBase };
}

/** 画面に出す1手順ぶん */
export interface GuideView {
  id: GuideStepId;
  /** 1 始まり */
  no: number;
  total: number;
  text: string;
  targets: readonly string[];
}

export function guideView(p: GuideProgress, o: GuideObs): GuideView {
  const order = ORDER[o.mode];
  const step = STEP[p.id];
  return { id: p.id, no: order.indexOf(p.id) + 1, total: order.length, text: step.text(o), targets: step.targets };
}

// ---------------------------------------------------------------------------------------------
// 開閉の記憶

export const GUIDE_STORAGE_KEY = 'dj-anatomy.guide';
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/** 開いているか。記録がなければ（初めて開いた）開く。localStorage が使えなくても開く */
export function readGuideOpen(storage?: StorageLike): boolean {
  try {
    return (storage ?? localStorage).getItem(GUIDE_STORAGE_KEY) !== 'closed';
  } catch {
    return true;
  }
}
export function writeGuideOpen(open: boolean, storage?: StorageLike): void {
  try {
    (storage ?? localStorage).setItem(GUIDE_STORAGE_KEY, open ? 'open' : 'closed');
  } catch {
    /* 保存できなくても、この画面の中では開閉できる */
  }
}

// ---------------------------------------------------------------------------------------------
// 部品（DOM）

export interface GuideProps {
  open: boolean;
  /** open のときの手順。null なら出さない */
  view: GuideView | null;
}
export interface GuideCallbacks {
  /** 「使い方」ボタン、または手順の「×」。次に open にしたい値 */
  onToggle(open: boolean): void;
}
export interface GuideHosts {
  /** 手順の帯を入れる枠（ヘッダの中ほど） */
  strip: HTMLElement;
  /** 「使い方」ボタンを入れる枠 */
  button: HTMLElement;
}

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

let mountSeq = 0;

export function mountGuide(hosts: GuideHosts, callbacks: GuideCallbacks): UiHandle<GuideProps> {
  const stripId = `guide-strip-${++mountSeq}`;
  const btn = h('button', 'guide-toggle', '使い方');
  btn.type = 'button';
  btn.setAttribute('aria-controls', stripId);
  hosts.button.append(btn);

  const strip = h('div', 'guide-strip');
  strip.id = stripId;
  strip.setAttribute('role', 'region');
  strip.setAttribute('aria-label', '使い方の手順');
  const no = h('span', 'guide-no');
  const text = h('span', 'guide-text');
  text.setAttribute('aria-live', 'polite');
  const close = h('button', 'guide-close', '×');
  close.type = 'button';
  close.setAttribute('aria-label', '使い方の手順を閉じる');
  strip.append(no, text, close);
  hosts.strip.append(strip);

  let open = true;
  btn.addEventListener('click', () => callbacks.onToggle(!open));
  close.addEventListener('click', () => callbacks.onToggle(false));

  let marked: Element[] = [];
  let lastKey = '';
  function mark(selectors: readonly string[]): void {
    const next = selectors.flatMap((s) => Array.from(document.querySelectorAll(s)));
    for (const e of marked) if (!next.includes(e)) e.classList.remove('guide-target');
    for (const e of next) e.classList.add('guide-target');
    marked = next;
  }

  return {
    update(p) {
      open = p.open;
      btn.setAttribute('aria-expanded', String(p.open));
      btn.setAttribute('aria-pressed', String(p.open));
      const v = p.open ? p.view : null;
      strip.hidden = !v;
      // 変わったときだけ DOM に触る（強調の対象は、画面の作り直しで消えることがあるので、毎回付け直す）
      const key = v ? `${v.id}|${v.no}|${v.total}|${v.text}` : '';
      if (key !== lastKey) {
        lastKey = key;
        if (v) {
          strip.dataset.step = v.id;
          no.textContent = `${v.no}/${v.total}`;
          no.setAttribute('aria-label', `手順 ${v.no}／${v.total}`);
          text.textContent = v.text;
          strip.classList.toggle('is-finish', v.id === 'finish');
        } else {
          delete strip.dataset.step;
        }
      }
      mark(v ? v.targets : []);
    },
    destroy() {
      mark([]);
      strip.remove();
      btn.remove();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// 制御（進み具合を持つ。main.ts は毎フレーム update に状態を渡すだけ）

export interface Guide {
  /** 毎フレーム：状態を見て手順を進め、画面を更新する */
  update(obs: GuideObs): void;
  isOpen(): boolean;
  setOpen(open: boolean): void;
}

export function createGuide(hosts: GuideHosts): Guide {
  let open = readGuideOpen();
  let progress: GuideProgress | null = null;
  let last: GuideObs | null = null;
  const ui = mountGuide(hosts, {
    onToggle: (next) => { open = next; writeGuideOpen(next); if (last) render(last); },
  });
  function render(o: GuideObs): void {
    ui.update({ open, view: progress ? guideView(progress, o) : null });
  }
  return {
    update(o) {
      last = o;
      progress = advanceGuide(progress ?? initialProgress(o), o);    // 閉じているあいだも進める（開き直したとき、いまの手順から）
      render(o);
    },
    isOpen: () => open,
    setOpen(next) { open = next; writeGuideOpen(next); if (last) render(last); },
  };
}
