// ずれ表示（SVG。−½〜+½拍、A●中央、B◆、直近8拍）。設計書 3.3「ずれ表示」。
//
// 約束：
//  - 基準は「Aに対するB」で固定（計画 6.2）。正＝Bが遅れ（右）、負＝Bが先行（左）。offsetMs() の符号と同じ。
//  - store には触らない。props を受けて描くだけ。DOM を作るのは mountOffsetMeter の中だけで、
//    ms→x の換算・文言・状態の判定は DOM なしの純関数（単体テストの対象）。
//  - 入力の ms は offsetMs() が ±½拍に畳んだ値を前提にする。範囲外が来たら畳まず、線の端に留める（clamp）。
//  - 色だけに頼らない：A は丸●、B はひし形◆、「A」「B」の文字、自動合わせ（設計書 3.3 の SYNC。3.7 で「自動」と呼ぶ）は枠つきの文字の印。
//  - 設計書 3.3 のねらい：点が一方向へ流れる＝テンポが違う（ピッチで直す）／止まって外れている＝拍の頭がずれている（ナッジで直す）。
//    直近8拍の B を古いほど薄く残し、一方向に並べば「流れ」、同じ場所に重なれば「止まっている」と見える。
import type { Ms } from '../types';
import type { UiHandle } from './handle';

export interface OffsetHistoryPoint { beat: number; ms: Ms }

/**
 * 値がない（offsetMs が null）理由。表示の文言を出し分ける。
 *  not-both-playing  A・B のどちらかが再生していない
 *  a-no-grid／b-no-grid  その曲に拍の情報（グリッド）がない
 *  a-analyzing／b-analyzing  その曲の解析がまだ終わっていない（解析は再生と並行して進む）
 */
export type OffsetNoneReason = 'not-both-playing' | 'a-no-grid' | 'b-no-grid' | 'a-analyzing' | 'b-analyzing';

export interface OffsetMeterProps {
  /** いまのずれ（ms）。正＝Bが遅れ、負＝Bが先行。値がない（どちらかが止まっている、グリッドなし）なら null */
  offsetMs: Ms | null;
  /** 1拍の長さ（ms）。A の速度で換算した 60000/bpm。不明なら null */
  beatMs: Ms | null;
  /** 直近の B の点（古い→新しいの順。多ければ末尾の8つを使う）。`offsetHistory()` の形 */
  history: readonly OffsetHistoryPoint[];
  /** 自動合わせ（設計書 3.3 の SYNC）が効いているか。効いていても表示は消さず「自動」の印を付ける（設計書 3.7） */
  sync: boolean;
  /** offsetMs が null のとき、その理由。省略すると「ずれを表示できません」と出す */
  noneReason?: OffsetNoneReason;
  /** 状態の一言（「Bがだんだん遅れていく → Bのピッチを少し上げる」など）を出すか。既定 true（H-1 が別に出すなら false） */
  showCaption?: boolean;
}
export interface OffsetMeterCallbacks {}

// ---------------------------------------------------------------------------------------------
// 純関数

/** 線の幅と位置（viewBox の座標）。−½拍＝x0、+½拍＝x1、0＝中央 */
export const METER_LINE = { x0: 40, x1: 600 } as const;

/** 履歴として描く点の数 */
export const HISTORY_LEN = 8;

/** 「流れている」と見なす、1拍あたりの変化量（ms/拍）。A−B 128／126 BPM（約1.6%）で約7.5ms/拍。測定の揺れ（±3ms）で誤判定しない値 */
export const FLOW_MS_PER_BEAT = 2;
/** 「ほぼ合っている」と見なす幅（ms）。計画のレッスン3の合格（±10ms）の半分 */
export const ALIGNED_MS = 5;
/** 状態を判定するのに要る履歴の数 */
export const MIN_HISTORY_FOR_STATE = 3;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const validBeat = (beatMs: Ms | null | undefined): beatMs is Ms => isNum(beatMs) && beatMs > 0;

/**
 * ずれ（ms）→ 線の上の位置の割合 −0.5〜+0.5。範囲外は端（±0.5）に留める。
 * beatMs が不正（null・0以下・NaN）なら null。
 */
export function msToRatio(ms: Ms, beatMs: Ms | null): number | null {
  if (!isNum(ms) || !validBeat(beatMs)) return null;
  return Math.min(0.5, Math.max(-0.5, ms / beatMs));
}

/** ずれ（ms）→ x 座標（viewBox）。−½拍＝x0、0＝中央、+½拍＝x1。範囲外は端に留める。不正なら null */
export function msToX(ms: Ms, beatMs: Ms | null, line: { x0: number; x1: number } = METER_LINE): number | null {
  const r = msToRatio(ms, beatMs);
  if (r === null) return null;
  return line.x0 + (r + 0.5) * (line.x1 - line.x0);
}

/** 差を1拍の周期で畳む（−½拍〜+½拍）。履歴の点が端から反対の端へ跳んだとき、実際の動きを取り出すのに使う */
export function foldDelta(deltaMs: Ms, beatMs: Ms): Ms {
  return deltaMs - beatMs * Math.round(deltaMs / beatMs);
}

/** 整数 ms に丸める。±0.5 は 0 から遠い側へ（遅れと先行で対称にする。Math.round は −11.5 → −11 になる） */
export function roundMs(ms: Ms): number {
  const r = Math.sign(ms) * Math.round(Math.abs(ms));
  return r === 0 ? 0 : r; // −0 を 0 にする
}

/** 読み上げる向き。丸めて 0 なら 'none' */
export type OffsetSide = 'late' | 'early' | 'none';
export function offsetSide(ms: Ms): OffsetSide {
  const r = roundMs(ms);
  return r > 0 ? 'late' : r < 0 ? 'early' : 'none';
}

/** 「ずれなし」の文言 */
export const TEXT_ALIGNED = 'ずれなし';
/** 値がないときの文言（理由が分からないとき） */
export const TEXT_NONE = 'ずれを表示できません';

/** 値がないときの文言。理由に応じて出し分ける */
export function noneText(reason?: OffsetNoneReason): string {
  switch (reason) {
    case 'not-both-playing': return 'AとBを両方再生すると表示します';
    case 'a-no-grid': return 'Aの曲に拍の情報がありません';
    case 'b-no-grid': return 'Bの曲に拍の情報がありません';
    case 'a-analyzing': return 'Aの曲を解析しています';
    case 'b-analyzing': return 'Bの曲を解析しています';
    default: return TEXT_NONE;
  }
}

/**
 * ずれの文言。整数 ms に丸める。
 *   +23 → 「B +23ms 遅れ」／ −12 → 「B −12ms 先行」／ 0（丸めて0）→ 「ずれなし」／ null・NaN → 「ずれを表示できません」（理由つきは noneText）
 * pad=true なら、符号のあとに空白を足して符号つきの数を4桁にそろえ、値が変わっても「ms」「遅れ」の位置が動かないようにする（表示用。等幅の書体が前提）。
 * 空白は符号の「あと」に入れるので、B と符号の間は空かない。例 「B + 46ms 遅れ」「B −123ms 先行」「B +  5ms 遅れ」
 */
export function formatOffset(ms: Ms | null, pad = false): string {
  if (ms === null || !isNum(ms)) return TEXT_NONE;
  const r = roundMs(ms);
  if (r === 0) return TEXT_ALIGNED;
  const sign = r > 0 ? '+' : '−';
  const digits = String(Math.abs(r));
  return `B ${sign}${pad ? digits.padStart(3, ' ') : digits}ms ${r > 0 ? '遅れ' : '先行'}`;
}

/** 履歴の整え：有限の値だけ、beat の昇順にして、末尾の HISTORY_LEN 個 */
export function recentHistory(history: readonly OffsetHistoryPoint[], n = HISTORY_LEN): OffsetHistoryPoint[] {
  const ok = history.filter((p) => p && isNum(p.beat) && isNum(p.ms));
  // 通常は古い→新しいで来る。そうでなければ並べ直す（安定ソート）
  let sorted = true;
  for (let i = 1; i < ok.length; i++) if (ok[i]!.beat < ok[i - 1]!.beat) { sorted = false; break; }
  const arr = sorted ? ok : [...ok].sort((a, b) => a.beat - b.beat);
  return arr.slice(-n);
}

/**
 * 履歴の1拍あたりの変化量（ms/拍。正＝だんだん遅れていく）。端から端へ跳んだ分は畳んで数える。
 * 点が MIN_HISTORY_FOR_STATE 個に満たない、または beatMs が不正なら null。
 */
export function driftPerBeat(history: readonly OffsetHistoryPoint[], beatMs: Ms | null): number | null {
  const h = recentHistory(history);
  if (!validBeat(beatMs) || h.length < MIN_HISTORY_FOR_STATE) return null;
  let total = 0;
  for (let i = 1; i < h.length; i++) total += foldDelta(h[i]!.ms - h[i - 1]!.ms, beatMs);
  const span = h[h.length - 1]!.beat - h[0]!.beat;
  return total / (span > 0 ? span : h.length - 1);
}

/**
 * 見分けの結果。
 *  none     値がない
 *  flowing  点が一方向へ流れている（テンポが違う）。dir：late＝右へ（Bがだんだん遅れる）、early＝左へ（Bがだんだん先に行く）
 *  steady   止まっていて、中央から外れている（拍の頭がずれている）
 *  aligned  止まっていて、ほぼ中央
 *  unknown  まだ履歴が足りず、言えない
 */
export type MeterState =
  | { kind: 'none' }
  | { kind: 'flowing'; dir: 'late' | 'early'; msPerBeat: number }
  | { kind: 'steady' }
  | { kind: 'aligned' }
  | { kind: 'unknown' };

export function classifyMeter(p: Pick<OffsetMeterProps, 'offsetMs' | 'beatMs' | 'history'>): MeterState {
  if (p.offsetMs === null || !isNum(p.offsetMs) || !validBeat(p.beatMs)) return { kind: 'none' };
  const rate = driftPerBeat(p.history, p.beatMs);
  if (rate === null) return Math.abs(p.offsetMs) <= ALIGNED_MS ? { kind: 'aligned' } : { kind: 'unknown' };
  if (Math.abs(rate) >= FLOW_MS_PER_BEAT) return { kind: 'flowing', dir: rate > 0 ? 'late' : 'early', msPerBeat: rate };
  return Math.abs(p.offsetMs) <= ALIGNED_MS ? { kind: 'aligned' } : { kind: 'steady' };
}

/** 状態の一言（設計書 3.3 の見分け） */
export function captionFor(s: MeterState): string {
  switch (s.kind) {
    case 'flowing': return s.dir === 'late' ? 'Bがだんだん遅れていく → Bのピッチを少し上げる' : 'Bがだんだん先に行く → Bのピッチを少し下げる';
    case 'steady': return '拍の頭がずれている（ナッジで直す）';
    case 'aligned': return 'ほぼ合っている';
    default: return '';
  }
}

/** 古いほど薄く。i は 0＝最も古い、n-1＝最も新しい（現在の B のすぐ前）。0.28〜0.7 */
export function trailOpacity(i: number, n: number): number {
  if (n <= 1) return 0.7;
  return 0.28 + 0.42 * (i / (n - 1));
}

// ---------------------------------------------------------------------------------------------
// 描画

const NS = 'http://www.w3.org/2000/svg';
const VB_W = 640;
const VB_H = 128;
const Y_LINE = 66;
const R_A = 7;          // A の丸の半径
const D_B = 11;         // B の◆の中心から頂点までの距離（A の丸より大きく、重なっても◆の角が見える）
const D_TRAIL = 7;      // 履歴の◆

type Attrs = Record<string, string | number>;

function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}

/** 前と同じ値なら触らない（rAF から毎フレーム呼ばれるため） */
function setAttr(e: Element, k: string, v: string | number): void {
  const s = String(v);
  if (e.getAttribute(k) !== s) e.setAttribute(k, s);
}
function setText(e: Element, s: string): void {
  if (e.textContent !== s) e.textContent = s;
}

const diamond = (cx: number, cy: number, d: number): string => `${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`;
const r1 = (v: number): number => Math.round(v * 10) / 10;

export function mountOffsetMeter(el: HTMLElement, callbacks: OffsetMeterCallbacks): UiHandle<OffsetMeterProps> {
  void callbacks;
  const { x0, x1 } = METER_LINE;
  const xc = (x0 + x1) / 2;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${VB_W} ${VB_H}`, width: '100%', role: 'img', 'data-part': 'offset-meter', 'data-state': 'none',
    preserveAspectRatio: 'xMidYMid meet',
  });
  svg.setAttribute('style', 'display:block;max-width:100%;height:auto;overflow:visible');
  const title = svgEl('title', {}, svg);

  const mono = 'font-family:var(--font-mono);fill:var(--ink)';
  const soft = 'font-family:var(--font-sans);fill:var(--ink-soft)';

  // 目盛り：−½、−¼、0、+¼、+½
  const scale = svgEl('g', { 'data-part': 'scale' }, svg);
  svgEl('line', { x1: x0, x2: x1, y1: Y_LINE, y2: Y_LINE, style: 'stroke:var(--ink-soft);stroke-width:2;stroke-linecap:round' }, scale);
  for (const [i, h] of [[0, 14], [1, 8], [2, 18], [3, 8], [4, 14]] as const) {
    const x = x0 + ((x1 - x0) * i) / 4;
    svgEl('line', { x1: x, x2: x, y1: Y_LINE - h, y2: Y_LINE + h, style: `stroke:var(--ink-soft);stroke-width:${i === 2 ? 2 : 1.5}` }, scale);
  }
  const lblL = svgEl('text', { x: x0, y: Y_LINE + 36, 'text-anchor': 'start', style: `${soft};font-size:12px` }, scale);
  lblL.textContent = '−½拍 先行';
  const lblC = svgEl('text', { x: xc, y: Y_LINE + 36, 'text-anchor': 'middle', style: `${soft};font-size:12px` }, scale);
  lblC.textContent = '0';
  const lblR = svgEl('text', { x: x1, y: Y_LINE + 36, 'text-anchor': 'end', style: `${soft};font-size:12px` }, scale);
  lblR.textContent = '+½拍 遅れ';

  // 履歴（古いほど薄い B の◆）：8個を使い回す。同じ場所に重なれば濃く（止まっている）、散らばれば連なって（流れている）見える
  const trailGroup = svgEl('g', { 'data-part': 'trail' }, svg);
  const trail: SVGPolygonElement[] = [];
  for (let i = 0; i < HISTORY_LEN; i++) {
    const p = svgEl('polygon', { 'data-part': 'trail-dot', style: 'fill:var(--deck-b);stroke:var(--deck-b-text);stroke-width:1', visibility: 'hidden' }, trailGroup);
    trail.push(p);
  }

  // B（◆）を先に、A（●）をその上に：ずれ0のとき◆の中に●が見え、「重なっている」ことが分かる
  const bDot = svgEl('polygon', { 'data-part': 'b-dot', style: 'fill:var(--deck-b);stroke:var(--deck-b-text);stroke-width:2', visibility: 'hidden' }, svg);
  const aDot = svgEl('circle', { 'data-part': 'a-dot', cx: xc, cy: Y_LINE, r: R_A, style: 'fill:var(--deck-a);stroke:var(--paper);stroke-width:1.5' }, svg);
  const aTag = svgEl('text', { 'data-part': 'a-tag', x: xc, y: Y_LINE - 24, 'text-anchor': 'middle', style: `${mono};font-size:13px;font-weight:700` }, svg);
  aTag.textContent = 'A';
  const bTag = svgEl('text', { 'data-part': 'b-tag', y: Y_LINE - 24, 'text-anchor': 'middle', style: `${mono};font-size:13px;font-weight:700;fill:var(--deck-b-text)`, visibility: 'hidden' }, svg);
  bTag.textContent = 'B';

  // 上の段：数値（等幅）、凡例の代わりは A／B の文字と形
  const readout = svgEl('text', { 'data-part': 'readout', x: x0, y: 20, style: `${mono};font-size:17px;font-weight:600;white-space:pre` }, svg);

  // 自動の印（3.3 の SYNC）：右上。枠つきの文字（色に頼らない）
  const syncG = svgEl('g', { 'data-part': 'sync', visibility: 'hidden' }, svg);
  svgEl('rect', { x: x1 - 52, y: 4, width: 52, height: 22, rx: 3, style: 'fill:none;stroke:var(--ink);stroke-width:1.5' }, syncG);
  const syncT = svgEl('text', { x: x1 - 26, y: 20, 'text-anchor': 'middle', style: `${mono};font-size:13px;font-weight:700;letter-spacing:0.08em;font-family:var(--font-sans)` }, syncG);
  syncT.textContent = '自動';

  // 下の段：状態の一言
  const caption = svgEl('text', { 'data-part': 'caption', x: xc, y: VB_H - 6, 'text-anchor': 'middle', style: `${soft};font-size:13px` }, svg);

  el.appendChild(svg);

  function update(p: OffsetMeterProps): void {
    const state = classifyMeter(p);
    const hasValue = state.kind !== 'none';
    const none = noneText(p.noneReason);
    const text = hasValue ? formatOffset(p.offsetMs, true) : none;
    const cap = p.showCaption === false ? '' : captionFor(state);

    setAttr(svg, 'data-state', state.kind);
    setAttr(svg, 'data-sync', p.sync ? 'on' : 'off');
    setText(readout, text);
    setText(caption, cap);
    const label = [hasValue ? formatOffset(p.offsetMs) : none, p.sync ? '自動で合わせています' : '', cap].filter(Boolean).join('。');
    setAttr(svg, 'aria-label', `ずれ表示（Aに対するB）：${label}`);
    setText(title, `ずれ表示（Aに対するB）：${label}`);
    setAttr(syncG, 'visibility', p.sync ? 'visible' : 'hidden');

    // 値がないとき：B と履歴は出さず、A だけを薄く残す
    setAttr(aDot, 'fill-opacity', hasValue ? 1 : 0.35);
    setAttr(aTag, 'fill-opacity', hasValue ? 1 : 0.35);
    setAttr(readout, 'fill-opacity', hasValue ? 1 : 0.7);

    const bx = hasValue ? msToX(p.offsetMs as Ms, p.beatMs) : null;
    if (bx === null) {
      setAttr(bDot, 'visibility', 'hidden');
      setAttr(bTag, 'visibility', 'hidden');
      for (const t of trail) setAttr(t, 'visibility', 'hidden');
      return;
    }
    setAttr(bDot, 'points', diamond(r1(bx), Y_LINE, D_B));
    setAttr(bDot, 'visibility', 'visible');
    // A と B の文字が重なるとき（ほぼ中央）は、B の文字を A の文字の右へずらして読めるようにする
    const bTagX = Math.abs(bx - xc) < 18 ? xc + 18 : bx;
    setAttr(bTag, 'x', r1(bTagX));
    setAttr(bTag, 'visibility', 'visible');

    const hist = recentHistory(p.history);
    for (let i = 0; i < trail.length; i++) {
      const pt = hist[i];
      const x = pt ? msToX(pt.ms, p.beatMs) : null;
      const t = trail[i]!;
      if (!pt || x === null) { setAttr(t, 'visibility', 'hidden'); continue; }
      setAttr(t, 'points', diamond(r1(x), Y_LINE, D_TRAIL));
      setAttr(t, 'opacity', r1(trailOpacity(i, hist.length) * 100) / 100);
      setAttr(t, 'visibility', 'visible');
    }
  }

  // 初期表示：値なし
  update({ offsetMs: null, beatMs: null, history: [], sync: false });

  return {
    update,
    destroy() { svg.remove(); },
  };
}
