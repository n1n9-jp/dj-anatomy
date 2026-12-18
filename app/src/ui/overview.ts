// 引きの図（SVG）。設計書 3.2「引きと寄り」・3.4（色）・4.2（Set の plays）、計画 O-1。
//
// 描くもの：
//  - 共通の時間軸（セットの経過時間）に、かけた曲を1段ずつ階段状に並べる。曲が増えたら段の高さを詰める。
//  - 帯の中は、小節ごとのエネルギーを、デッキの色相のまま明度で示す。上から「全体（rms）｜高｜中｜低」。
//    段が低いときは「全体｜低」の2本にする。ブレイクで低域が抜けると、帯の下の「低」の本だけが淡くなる。
//  - 前の曲と次の曲が重なる区間を、斜線の面と点線で「つなぎ」として示す。再生中の曲は右へ伸びる（右端に ▶）。
//  - 寄りで表示している範囲の枠。枠のドラッグ（キーボードの ←→ も）で範囲を動かす。帯のクリックでその位置へ移る。
//    追従中は「● 追従中」、手で動かしたら「追従に戻す」ボタン。
//
// 約束：
//  - store には触らない。props を受けて描くだけ。結線（plays の組み立て、追従かどうかの管理）は I-1 が行う。
//  - 時間→x、段の割り当て、重なりの検出、小節→セット時刻、目盛りなどは DOM なしの純関数（単体テストの対象）。
//  - 呼び出しは rAF ごとでなくてよい（数Hzで足りる）。同じ描画内容なら DOM には触らない。
//  - 色だけに頼らない：デッキの文字（A・B）を曲名の頭に付ける。
import type { BarStat, DeckId, Sec } from '../types';
import type { UiHandle } from './handle';

// ---------------------------------------------------------------------------------------------
// 型

/** 1曲ぶんの演奏の区間（設計書 4.2 の plays に、描くのに要る Track の値を足したもの） */
export interface OverviewPlay {
  deck: DeckId;
  trackTitle: string;
  /** セットの時刻（秒）での、鳴らし始め */
  setStartSec: Sec;
  /** セットの時刻での、鳴らし終わり。再生中なら null（nowSec まで伸びる） */
  setEndSec: Sec | null;
  /** 鳴らし始めたときの曲の中の位置（秒） */
  trackStartSec: Sec;
  /** 再生速度（1.0＝0%）。セットの1秒で曲が rate 秒進む */
  rate: number;
  /** Track.analysis.bars。空（未解析）なら、帯は塗りだけ */
  bars: readonly BarStat[];
  /** 曲の BPM（最後の小節の長さを出すのに使う。不明は 0） */
  bpm: number;
}

/** 寄りで表示している範囲（セットの時刻、秒） */
export interface OverviewView { fromSec: Sec; toSec: Sec }

export interface OverviewProps {
  /** 演奏の区間。順不同でよい（setStartSec で並べて使う） */
  plays: readonly OverviewPlay[];
  /** いまのセットの時刻（秒）。再生中の曲の右端、「つなぎ」の長さに使う */
  nowSec: Sec;
  /** 寄りの範囲。null なら枠を出さない */
  view: OverviewView | null;
  /** 枠が再生位置に追従しているか。false なら「追従に戻す」を出す */
  following: boolean;
}

/** 帯をクリックしたときの行き先 */
export interface OverviewJump {
  /** props.plays の添字 */
  playIndex: number;
  deck: DeckId;
  /** クリックした位置のセットの時刻 */
  setSec: Sec;
  /** その位置の曲の中の時刻（trackStartSec + (setSec − setStartSec) × rate） */
  trackSec: Sec;
}

export interface OverviewCallbacks {
  /** 枠のドラッグ（またはキーボード）で範囲が動いた。phase：'move' ドラッグ中、'end' 離したとき・キー操作。幅は変わらない */
  onViewMove(view: OverviewView, phase: 'move' | 'end'): void;
  /** 帯のクリック。その位置へ移りたい */
  onJump(target: OverviewJump): void;
  /** 「追従に戻す」が押された */
  onFollow(): void;
}

// ---------------------------------------------------------------------------------------------
// 寸法・色（CSS px。viewBox は実際の幅に合わせるので 1 単位＝1px）

export const GEOM = {
  H: 140,               // 設計書 3.1
  HEADER: 22,           // 上の見出し行（ラベル、追従の表示、つなぎの文字）
  AXIS: 16,             // 下の時間軸の目盛り
  PAD: 12,              // 左右の余白
  MIN_ROW_H: 12,        // 段の高さの下限（曲が多いときの詰め方の限界）
  MAX_ROW_H: 30,
  TITLE_LINE: 10,       // 帯の上の曲名の行の高さ
  TITLE_MIN_ROW_H: 22,  // この高さ以上の段では、曲名を帯の上に置く。未満は帯の中（縁取りつき）
  FOUR_STRIP_MIN_BAND_H: 12, // 帯がこの高さ以上なら 全体｜高｜中｜低 の4本。未満は 全体｜低
  MIN_SPAN_SEC: 60,     // 軸の最小の長さ（始めたばかりでも潰れない）
  MIN_CELL_PX: 3,       // 小節をこれより細かくは描かない（画素の列にまとめる）
  FRAME_MIN_W: 12,      // 枠の最小の幅
  FRAME_GRAB: 6,        // 枠の外側のつかめる余白
  LEVEL_STEPS: 10,      // 明度の段階（隣り合う同じ段階は1枚の矩形にまとめる）
} as const;

const laneTop = GEOM.HEADER;
const laneBottom = GEOM.H - GEOM.AXIS;
export const LANE = { top: laneTop, bottom: laneBottom, h: laneBottom - laneTop } as const;

/** 仮の色（tokens.css の同名の変数があればそちらを読む） */
export const OVERVIEW_FALLBACK = { paper: '#F3EEE4', ink: '#22201C', inkSoft: '#6B655A', rule: '#D9D1BF', deckA: '#1F3A6E', deckB: '#4FCB74' };

// ---------------------------------------------------------------------------------------------
// 純関数：時間

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** セットの時刻 → x（軸は 0〜spanSec が PAD〜幅−PAD） */
export function timeToX(sec: Sec, spanSec: Sec, widthPx: number, pad: number = GEOM.PAD): number {
  const w = Math.max(1, widthPx - pad * 2);
  return pad + (sec / (spanSec > 0 ? spanSec : 1)) * w;
}
/** x → セットの時刻（timeToX の逆） */
export function xToTime(x: number, spanSec: Sec, widthPx: number, pad: number = GEOM.PAD): Sec {
  const w = Math.max(1, widthPx - pad * 2);
  return ((x - pad) / w) * (spanSec > 0 ? spanSec : 1);
}

/** 演奏の終わり（セットの時刻）。再生中（setEndSec が null）は nowSec まで、ただし始めより前にはならない */
export function playEnd(p: Pick<OverviewPlay, 'setStartSec' | 'setEndSec'>, nowSec: Sec): Sec {
  return p.setEndSec ?? Math.max(nowSec, p.setStartSec);
}

/** 軸の長さ（秒）。最後の曲の終わり（再生中なら nowSec）、最小 MIN_SPAN_SEC */
export function axisSpan(plays: readonly OverviewPlay[], nowSec: Sec): Sec {
  let end = 0;
  for (const p of plays) end = Math.max(end, playEnd(p, nowSec));
  return Math.max(GEOM.MIN_SPAN_SEC, end);
}

/** 「3:05」「1:02:03」。負・NaN は 0:00 */
export function fmtClock(sec: Sec): string {
  const s = isNum(sec) && sec > 0 ? Math.floor(sec) : 0;
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(r).padStart(2, '0')}`;
}

const TICK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];
/** 時間軸の目盛り。隣の目盛りが minGapPx 以上離れる最小の間隔を選ぶ */
export function niceTicks(spanSec: Sec, widthPx: number, minGapPx = 64): Sec[] {
  const pxPerSec = Math.max(1, widthPx - GEOM.PAD * 2) / (spanSec > 0 ? spanSec : 1);
  const step = TICK_STEPS.find((s) => s * pxPerSec >= minGapPx) ?? TICK_STEPS[TICK_STEPS.length - 1]!;
  const out: Sec[] = [];
  for (let t = 0; t <= spanSec + 1e-9; t += step) out.push(t);
  return out;
}

// ---------------------------------------------------------------------------------------------
// 純関数：段

/** 段の数と高さ。曲が多いほど段を詰める（下限 MIN_ROW_H。それ以上は段を使い回す） */
export function rowLayout(n: number, laneH: number = LANE.h): { rows: number; rowH: number; titleAbove: boolean; titleH: number; bandH: number } {
  const maxRows = Math.max(1, Math.floor(laneH / GEOM.MIN_ROW_H));
  const rows = Math.max(1, Math.min(n, maxRows));
  const rowH = Math.min(GEOM.MAX_ROW_H, laneH / rows);
  const titleAbove = rowH >= GEOM.TITLE_MIN_ROW_H;
  const titleH = titleAbove ? GEOM.TITLE_LINE : 0;
  return { rows, rowH, titleAbove, titleH, bandH: rowH - titleH - 1 };
}

/**
 * 段の割り当て（階段）。始めの早い順に、前の曲の1つ下の段へ。最下段の次は最上段へ戻る。
 * 時間が重なる曲は別の段にする（その段が空いていなければ次の段へずらす）。戻り値は plays と同じ順。
 */
export function assignRows(plays: readonly Pick<OverviewPlay, 'setStartSec' | 'setEndSec'>[], rows: number, nowSec: Sec = 0): number[] {
  const R = Math.max(1, Math.floor(rows));
  const order = plays.map((_, i) => i).sort((a, b) => plays[a]!.setStartSec - plays[b]!.setStartSec || a - b);
  const out = new Array<number>(plays.length).fill(0);
  const taken: { row: number; s: number; e: number }[] = [];
  let prev = -1;
  for (const i of order) {
    const p = plays[i]!;
    const s = p.setStartSec, e = playEnd(p, nowSec);
    const want = (prev + 1) % R;
    let row = want;
    for (let k = 0; k < R; k++) {
      const r = (want + k) % R;
      if (!taken.some((t) => t.row === r && t.s < e && s < t.e)) { row = r; break; }
    }
    out[i] = row;
    taken.push({ row, s, e });
    prev = row;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// 純関数：つなぎ（重なり）

export interface Join { a: number; b: number; fromSec: Sec; toSec: Sec }

/** 時間が重なる2曲の組と、重なる区間。a が先に始まった曲（plays の添字）。MIN_JOIN_SEC 未満は数えない */
export const MIN_JOIN_SEC = 0.5;
export function findJoins(plays: readonly Pick<OverviewPlay, 'setStartSec' | 'setEndSec'>[], nowSec: Sec): Join[] {
  const order = plays.map((_, i) => i).sort((x, y) => plays[x]!.setStartSec - plays[y]!.setStartSec || x - y);
  const out: Join[] = [];
  for (let m = 0; m < order.length; m++) {
    for (let n = m + 1; n < order.length; n++) {
      const a = order[m]!, b = order[n]!;
      const from = Math.max(plays[a]!.setStartSec, plays[b]!.setStartSec);
      const to = Math.min(playEnd(plays[a]!, nowSec), playEnd(plays[b]!, nowSec));
      if (to - from >= MIN_JOIN_SEC) out.push({ a, b, fromSec: from, toSec: to });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// 純関数：小節 → セットの時刻、エネルギーの明度

export interface BarSpan { from: Sec; to: Sec; rms: number; high: number; mid: number; low: number }

/** 帯域ごとの上位5%点（ほぼ最大）。曲ごとに正規化して、曲の間で音量が違っても明るさの幅を使い切る */
function p95(values: number[]): number {
  const v = values.filter(isNum).sort((a, b) => a - b);
  if (!v.length) return 0;
  return v[Math.min(v.length - 1, Math.floor(v.length * 0.95))]!;
}
/** 値 → 0〜1 の水準。少しだけ持ち上げて（^0.75）、小さい値の差も見えるようにする */
export function toLevel(v: number, ref: number): number {
  if (!isNum(v) || !(ref > 0)) return 0;
  return Math.pow(Math.min(1, Math.max(0, v / ref)), 0.75);
}

/** 曲の小節を、セットの時刻の区間に直す（演奏した範囲 [setStartSec, end] に切る）。水準は 0〜1 */
export function barSpans(play: OverviewPlay, endSec: Sec): BarSpan[] {
  const rate = play.rate > 0 ? play.rate : 1;
  const bars = [...play.bars].sort((a, b) => a.startSec - b.startSec);
  if (!bars.length) return [];
  const barSec = play.bpm > 0 ? 240 / play.bpm : 2;
  const ref = { rms: p95(bars.map((b) => b.rms)), high: p95(bars.map((b) => b.high)), mid: p95(bars.map((b) => b.mid)), low: p95(bars.map((b) => b.low)) };
  const toSet = (t: Sec): Sec => play.setStartSec + (t - play.trackStartSec) / rate;
  const out: BarSpan[] = [];
  for (let k = 0; k < bars.length; k++) {
    const b = bars[k]!, nx = bars[k + 1];
    // bar の番号は 0 始まり（負もありうる）。ここでは連番かどうかだけを見る
    const t1 = nx && nx.bar === b.bar + 1 ? nx.startSec : b.startSec + barSec;   // 欠番のあとの小節は、拍の長さで区切る
    const from = Math.max(play.setStartSec, toSet(b.startSec)), to = Math.min(endSec, toSet(t1));
    if (!(to > from)) continue;
    out.push({ from, to, rms: toLevel(b.rms, ref.rms), high: toLevel(b.high, ref.high), mid: toLevel(b.mid, ref.mid), low: toLevel(b.low, ref.low) });
  }
  return out;
}

export type StripKey = 'rms' | 'high' | 'mid' | 'low';
/** 帯の中の本の割り当て（上から）。h は帯の高さ。低と全体を厚く */
export function stripLayout(bandH: number): { key: StripKey; y: number; h: number }[] {
  const weights: [StripKey, number][] = bandH >= GEOM.FOUR_STRIP_MIN_BAND_H
    ? [['rms', 0.34], ['high', 0.16], ['mid', 0.16], ['low', 0.34]]
    : [['rms', 0.5], ['low', 0.5]];
  const out: { key: StripKey; y: number; h: number }[] = [];
  let y = 0;
  for (const [key, w] of weights) { const h = bandH * w; out.push({ key, y, h }); y += h; }
  return out;
}

export interface Cell { x0: number; x1: number; rms: number; high: number; mid: number; low: number }

/**
 * 小節の区間を、画素の列（minPx 幅）にまとめる。1小節が minPx より広ければそのまま。
 * 狭いときは、同じ列に入る小節を幅で重みづけした平均にする。x は xOf(秒) で出す。
 */
export function bucketCells(spans: readonly BarSpan[], xOf: (sec: Sec) => number, minPx: number = GEOM.MIN_CELL_PX): Cell[] {
  const out: Cell[] = [];
  let cur: { col: number; x0: number; x1: number; w: number; rms: number; high: number; mid: number; low: number } | null = null;
  const flush = (): void => {
    if (cur && cur.w > 0) out.push({ x0: cur.x0, x1: cur.x1, rms: cur.rms / cur.w, high: cur.high / cur.w, mid: cur.mid / cur.w, low: cur.low / cur.w });
    cur = null;
  };
  for (const s of spans) {
    const x0 = xOf(s.from), x1 = xOf(s.to), w = x1 - x0;
    if (w >= minPx) { flush(); out.push({ x0, x1, rms: s.rms, high: s.high, mid: s.mid, low: s.low }); continue; }
    const col = Math.floor(((x0 + x1) / 2) / minPx);
    if (cur && cur.col !== col) flush();
    if (!cur) cur = { col, x0, x1, w: 0, rms: 0, high: 0, mid: 0, low: 0 };
    cur.x1 = x1; cur.w += w;
    cur.rms += s.rms * w; cur.high += s.high * w; cur.mid += s.mid * w; cur.low += s.low * w;
  }
  flush();
  return out;
}

/** 水準（0〜1）→ 段階（0〜LEVEL_STEPS） */
export function quantize(level: number): number {
  return Math.round(Math.min(1, Math.max(0, level)) * GEOM.LEVEL_STEPS);
}

export interface Hsl { h: number; s: number; l: number }
export function hexToHsl(hex: string): Hsl {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return { h: 0, s: 0, l: 0.5 };
  const n = parseInt(m[1]!, 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

/** 明度の幅：無音側（淡い）〜最大側。最大側はデッキの色そのもの（ただし B のように明るい色は暗い側へ寄せて、差を確保する） */
export const L_QUIET = 0.88;
export const L_LOUD_MAX = 0.42;
/** 段階 q → 塗りの色。色相はデッキのまま、明度を L_QUIET → デッキの明度（上限 L_LOUD_MAX）へ。彩度も淡い側では少し落とす */
export function fillFor(deck: Hsl, q: number): string {
  const t = Math.min(1, Math.max(0, q / GEOM.LEVEL_STEPS));
  const lLoud = Math.min(deck.l, L_LOUD_MAX);
  const l = L_QUIET + (lLoud - L_QUIET) * t;
  const s = deck.s * (0.5 + 0.5 * t);
  return `hsl(${deck.h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%)`;
}

// ---------------------------------------------------------------------------------------------
// 純関数：曲名

/** 文字幅の見積り（em）。全角は 1、半角は 0.56 */
function charEm(c: string): number {
  const cp = c.codePointAt(0)!;
  return cp < 0x250 || (cp >= 0xFF61 && cp <= 0xFF9F) ? 0.56 : 1;
}
export function textWidth(s: string, fontPx: number): number {
  let em = 0;
  for (const c of s) em += charEm(c);
  return em * fontPx;
}
/** 幅 maxPx に収まるよう、末尾を「…」にして切る。1文字も入らなければ空文字 */
export function truncateTitle(title: string, maxPx: number, fontPx: number): string {
  if (textWidth(title, fontPx) <= maxPx) return title;
  const ell = '…';
  let out = '';
  for (const c of title) {
    if (textWidth(out + c + ell, fontPx) > maxPx) break;
    out += c;
  }
  return out ? out + ell : '';
}

// ---------------------------------------------------------------------------------------------
// 純関数：枠の移動・行き先

/** 枠を deltaSec だけ動かす（幅は変えない）。0〜軸の端に収める（すでに外にあるときは、その側へは動かさない） */
export function moveView(view: OverviewView, deltaSec: Sec, spanSec: Sec): OverviewView {
  const w = view.toSec - view.fromSec;
  const lo = Math.min(0, view.fromSec), hi = Math.max(0, spanSec - w, view.fromSec);
  const from = Math.min(hi, Math.max(lo, view.fromSec + deltaSec));
  return { fromSec: from, toSec: from + w };
}

/** 帯の上の setSec へ移るときの曲の中の時刻 */
export function jumpTarget(play: OverviewPlay, playIndex: number, setSec: Sec): OverviewJump {
  const rate = play.rate > 0 ? play.rate : 1;
  const s = Math.max(play.setStartSec, setSec);
  return { playIndex, deck: play.deck, setSec: s, trackSec: play.trackStartSec + (s - play.setStartSec) * rate };
}

// ---------------------------------------------------------------------------------------------
// 配置（純関数。描画・当たり判定・テストが同じ結果を使う）

export interface BandLayout {
  index: number; deck: DeckId; row: number;
  x0: number; x1: number; rowTop: number; bandTop: number; bandH: number;
  playing: boolean; title: string;
  /** 曲名の位置と、切ったあとの文字列。'' なら出さない */
  titleText: string; titleX: number; titleY: number; titleInside: boolean;
  cells: Cell[];
}
export interface Layout {
  width: number; span: Sec; rowInfo: ReturnType<typeof rowLayout>;
  bands: BandLayout[]; joins: (Join & { x0: number; x1: number; top: number; bottom: number; segments: { top: number; bottom: number }[] })[];
  frame: { x0: number; x1: number } | null;
}

const TITLE_FONT = 10;

export function computeLayout(props: Pick<OverviewProps, 'plays' | 'nowSec' | 'view'>, widthPx: number): Layout {
  const width = Math.max(200, widthPx);
  const { plays, nowSec } = props;
  const span = axisSpan(plays, nowSec);
  const rowInfo = rowLayout(plays.length);
  const rows = assignRows(plays, rowInfo.rows, nowSec);
  const xOf = (sec: Sec): number => timeToX(sec, span, width);
  const bands: BandLayout[] = plays.map((p, i) => {
    const end = playEnd(p, nowSec);
    const x0 = xOf(p.setStartSec), x1 = xOf(end);
    const rowTop = LANE.top + rows[i]! * rowInfo.rowH;
    const bandTop = rowTop + rowInfo.titleH;
    const cells = bucketCells(barSpans(p, end), xOf);
    const label = `${p.deck} ${p.trackTitle}`;
    // 曲名の置ける幅：同じ段の次の曲の始まりまで（なければ右端まで）
    const nextX = plays.reduce((m, q, k) => (k !== i && rows[k] === rows[i] && q.setStartSec > p.setStartSec ? Math.min(m, xOf(q.setStartSec)) : m), width - GEOM.PAD);
    const avail = rowInfo.titleAbove ? Math.max(0, nextX - x0 - 6) : Math.max(0, x1 - x0 - 6);
    const titleText = truncateTitle(label, avail, TITLE_FONT);
    return {
      index: i, deck: p.deck, row: rows[i]!, x0, x1, rowTop, bandTop, bandH: rowInfo.bandH, playing: p.setEndSec === null,
      title: label, titleText, titleX: x0 + 3,
      titleY: rowInfo.titleAbove ? rowTop + TITLE_FONT : bandTop + rowInfo.bandH / 2 + 3.5, titleInside: !rowInfo.titleAbove, cells,
    };
  });
  const joins = findJoins(plays, nowSec).map((j) => {
    const ra = bands[j.a]!, rb = bands[j.b]!;
    const top = Math.min(ra.bandTop, rb.bandTop), bottom = Math.max(ra.bandTop, rb.bandTop) + rowInfo.bandH;
    // 隣り合う段なら1枚の面。離れている（階段が最上段へ戻った）ときは、2つの帯にそれぞれ面を掛ける
    const segments = Math.abs(ra.row - rb.row) <= 1
      ? [{ top, bottom }]
      : [ra, rb].map((r) => ({ top: r.bandTop, bottom: r.bandTop + rowInfo.bandH }));
    return { ...j, x0: xOf(j.fromSec), x1: xOf(j.toSec), top, bottom, segments };
  });
  let frame: Layout['frame'] = null;
  if (props.view && isNum(props.view.fromSec) && isNum(props.view.toSec)) {
    let a = xOf(props.view.fromSec), b = xOf(props.view.toSec);
    if (b - a < GEOM.FRAME_MIN_W) { const c = (a + b) / 2; a = c - GEOM.FRAME_MIN_W / 2; b = c + GEOM.FRAME_MIN_W / 2; }
    frame = { x0: a, x1: b };
  }
  return { width, span, rowInfo, bands, joins, frame };
}

/** (x, y) にある帯。なければ -1。段の高さ全体（曲名の行を含む）を当たりにする */
export function bandAt(layout: Layout, x: number, y: number): number {
  for (let i = layout.bands.length - 1; i >= 0; i--) {
    const b = layout.bands[i]!;
    if (x >= b.x0 && x <= Math.max(b.x1, b.x0 + 2) && y >= b.rowTop && y <= b.rowTop + layout.rowInfo.rowH) return i;
  }
  return -1;
}
/** (x, y) が枠のつかめる範囲か */
export function onFrame(layout: Layout, x: number, y: number): boolean {
  const f = layout.frame;
  if (!f) return false;
  return x >= f.x0 - GEOM.FRAME_GRAB && x <= f.x1 + GEOM.FRAME_GRAB && y >= LANE.top - 4 && y <= LANE.bottom + 8;
}

// ---------------------------------------------------------------------------------------------
// 描画

const NS = 'http://www.w3.org/2000/svg';
type Attrs = Record<string, string | number>;
function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Attrs = {}, parent?: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent?.appendChild(e);
  return e;
}
function setAttr(e: Element, k: string, v: string | number): void {
  const s = String(v);
  if (e.getAttribute(k) !== s) e.setAttribute(k, s);
}
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (v: number): number => Math.round(v * 10) / 10;

const STYLE_ID = 'dj-overview-style';
const CSS = `
.dj-overview{position:relative;width:100%;height:${GEOM.H}px;overflow:hidden;user-select:none;-webkit-user-select:none;color:var(--ink,${OVERVIEW_FALLBACK.ink});font-family:var(--font-sans,system-ui,sans-serif)}
.dj-overview>svg{display:block;position:absolute;left:0;top:0;touch-action:none;outline:none}
.dj-overview__head{position:absolute;left:${GEOM.PAD}px;top:1px;height:20px;display:flex;align-items:center;gap:10px;font:11px var(--font-mono,ui-monospace,monospace);color:var(--ink-soft,${OVERVIEW_FALLBACK.inkSoft})}
.dj-overview__head b{font:600 11px var(--font-mono,ui-monospace,monospace);color:var(--ink,${OVERVIEW_FALLBACK.ink});letter-spacing:.04em}
.dj-overview__follow{display:inline-flex;align-items:center;gap:5px}
.dj-overview__btn{height:20px;padding:0 10px;border:1px solid var(--ink,${OVERVIEW_FALLBACK.ink});border-radius:3px;background:var(--ink,${OVERVIEW_FALLBACK.ink});color:var(--paper,${OVERVIEW_FALLBACK.paper});font:600 11px var(--font-sans,system-ui,sans-serif);cursor:pointer}
.dj-overview__btn:hover{background:var(--paper,${OVERVIEW_FALLBACK.paper});color:var(--ink,${OVERVIEW_FALLBACK.ink})}
.dj-overview__btn:focus-visible{outline:2px solid var(--ink,${OVERVIEW_FALLBACK.ink});outline-offset:2px}
.dj-overview g[role=slider]:focus-visible .dj-overview__framebox{stroke-width:3.5}
.dj-overview [hidden]{display:none!important}
`;
function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

let instanceSeq = 0;

/** CSS 変数を実際の値で読む（SVG の fill に hsl() を作るため、デッキの色だけは解決済みの値が要る） */
function readDeckColors(): { A: Hsl; B: Hsl } {
  const cs = getComputedStyle(document.documentElement);
  const get = (n: string, fb: string): string => cs.getPropertyValue(n).trim() || fb;
  return { A: hexToHsl(get('--deck-a', OVERVIEW_FALLBACK.deckA)), B: hexToHsl(get('--deck-b', OVERVIEW_FALLBACK.deckB)) };
}

export function mountOverview(el: HTMLElement, callbacks: OverviewCallbacks): UiHandle<OverviewProps> {
  ensureStyle();
  const id = ++instanceSeq;
  const deckHsl = readDeckColors();
  const INK = 'var(--ink,#22201C)', INK_SOFT = 'var(--ink-soft,#6B655A)', PAPER = 'var(--paper,#F3EEE4)', RULE = 'var(--rule,#D9D1BF)';

  const root = document.createElement('div');
  root.className = 'dj-overview';
  root.dataset.overview = '';

  const svg = svgEl('svg', { height: GEOM.H, role: 'group', 'aria-label': '引きの図：セット全体の曲の帯と、寄りで見ている範囲の枠', tabindex: -1 });
  const defs = svgEl('defs', {}, svg);
  const pat = svgEl('pattern', { id: `dj-ov-hatch-${id}`, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svgEl('rect', { width: 6, height: 6, fill: 'rgba(243,238,228,0.45)' }, pat);
  svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#22201C', 'stroke-opacity': 0.5, 'stroke-width': 1.3 }, pat);
  const gAxis = svgEl('g', {}, svg);
  const gBands = svgEl('g', {}, svg);
  const gJoins = svgEl('g', {}, svg);
  const gTitles = svgEl('g', {}, svg);
  const empty = svgEl('text', { 'text-anchor': 'middle', y: LANE.top + LANE.h / 2, style: `font:12px var(--font-sans,sans-serif);fill:${INK_SOFT}` }, svg);
  empty.textContent = 'まだ曲がかかっていません';
  // 枠（持続する要素。フォーカスを保つため innerHTML では作り直さない）
  const gFrame = svgEl('g', { tabindex: 0, role: 'slider', 'aria-label': '寄りの範囲（←→ で動かす）', 'aria-orientation': 'horizontal', style: 'cursor:grab;outline:none' }, svg);
  const frameFill = svgEl('rect', { class: 'dj-overview__framebox', fill: 'rgba(34,32,28,0.07)', stroke: '#22201C', 'stroke-width': 1.75, rx: 1.5 }, gFrame);
  const frameHandle = svgEl('rect', { fill: '#22201C', rx: 1.5, height: 7 }, gFrame);
  const frameDots = svgEl('path', { stroke: '#F3EEE4', 'stroke-width': 1.5, 'stroke-linecap': 'round', fill: 'none' }, gFrame);
  root.appendChild(svg);

  // 見出し（HTML）：ラベル、追従の表示、「追従に戻す」
  const head = document.createElement('div');
  head.className = 'dj-overview__head';
  const label = document.createElement('b');
  label.textContent = '引き';
  const followWrap = document.createElement('span');
  followWrap.className = 'dj-overview__follow';
  const followNote = document.createElement('span');
  followNote.textContent = '● 追従中';
  const followBtn = document.createElement('button');
  followBtn.type = 'button';
  followBtn.className = 'dj-overview__btn';
  followBtn.textContent = '追従に戻す';
  followBtn.addEventListener('click', () => callbacks.onFollow());
  followWrap.append(followNote, followBtn);
  head.append(label, followWrap);
  root.appendChild(head);
  el.appendChild(root);

  let props: OverviewProps = { plays: [], nowSec: 0, view: null, following: true };
  let layout: Layout = computeLayout(props, 960);
  let width = 0;
  /** ドラッグ中・離した直後の枠。次の update() で props.view に戻る */
  let heldView: OverviewView | null = null;
  let lastBands = '', lastJoins = '', lastAxis = '', lastTitles = '';

  const colorFor = (deck: DeckId): Hsl => deckHsl[deck];

  function bandsMarkup(l: Layout): string {
    const info = l.rowInfo;
    const strips = stripLayout(info.bandH);
    let s = '';
    for (const b of l.bands) {
      const deck = colorFor(b.deck);
      const edge = fillFor(deck, GEOM.LEVEL_STEPS);
      const w = Math.max(1, b.x1 - b.x0);
      s += `<g data-play="${b.index}" data-deck="${b.deck}"><title>${esc(`${b.title}（${fmtClock(props.plays[b.index]!.setStartSec)}〜${props.plays[b.index]!.setEndSec === null ? '再生中' : fmtClock(props.plays[b.index]!.setEndSec!)}）`)}</title>`;
      s += `<rect x="${r1(b.x0)}" y="${r1(b.bandTop)}" width="${r1(w)}" height="${r1(info.bandH)}" fill="${fillFor(deck, 0)}"/>`;
      if (b.cells.length) {
        s += '<g shape-rendering="crispEdges">';
        for (const st of strips) {
          // 同じ段階が続く列は1枚の矩形にまとめる
          let run: { x0: number; x1: number; q: number } | null = null;
          const emit = (): void => { if (run) s += `<rect x="${r1(run.x0)}" y="${r1(b.bandTop + st.y)}" width="${r1(run.x1 - run.x0 + 0.5)}" height="${r1(st.h)}" fill="${fillFor(deck, run.q)}"/>`; run = null; };
          for (const c of b.cells) {
            const q = quantize(c[st.key]);
            if (run && run.q === q && Math.abs(c.x0 - run.x1) < 0.6) run.x1 = c.x1;
            else { emit(); run = { x0: c.x0, x1: c.x1, q }; }
          }
          emit();
        }
        s += '</g>';
      }
      // 本のあいだの細い区切り（紙色）と輪郭
      for (let k = 1; k < strips.length; k++) s += `<line x1="${r1(b.x0)}" x2="${r1(b.x1)}" y1="${r1(b.bandTop + strips[k]!.y)}" y2="${r1(b.bandTop + strips[k]!.y)}" stroke="#F3EEE4" stroke-opacity="0.55" stroke-width="0.6"/>`;
      s += `<rect x="${r1(b.x0 + 0.5)}" y="${r1(b.bandTop + 0.5)}" width="${r1(Math.max(0, w - 1))}" height="${r1(info.bandH - 1)}" fill="none" stroke="${edge}" stroke-width="1"/>`;
      if (b.playing) {
        // 再生中は右へ伸びる：右端に ▶
        const cy = b.bandTop + info.bandH / 2, tx = b.x1 + 2;
        s += `<path d="M${r1(tx)} ${r1(cy - 4)} L${r1(tx + 6)} ${r1(cy)} L${r1(tx)} ${r1(cy + 4)} Z" fill="#22201C"/>`;
      }
      s += '</g>';
    }
    return s;
  }

  /** 曲名は、つなぎの斜線の上に重ねる（斜線で読めなくならないよう、紙色の縁取りをつける） */
  function titlesMarkup(l: Layout): string {
    let s = '';
    for (const b of l.bands) {
      if (!b.titleText) continue;
      s += `<text x="${r1(b.titleX)}" y="${r1(b.titleY)}" style="font:${b.titleInside ? 600 : 500} ${TITLE_FONT}px var(--font-sans,sans-serif);fill:${INK};paint-order:stroke;stroke:#F3EEE4;stroke-width:3;stroke-linejoin:round">${esc(b.titleText)}</text>`;
    }
    return s;
  }

  function joinsMarkup(l: Layout): string {
    let s = '';
    for (const j of l.joins) {
      const w = Math.max(1, j.x1 - j.x0);
      s += `<g data-join="${j.a}-${j.b}"><title>${esc(`つなぎ ${fmtClock(j.fromSec)}〜${fmtClock(j.toSec)}（${Math.round(j.toSec - j.fromSec)}秒）`)}</title>`;
      for (const sg of j.segments) {
        s += `<rect x="${r1(j.x0)}" y="${r1(sg.top)}" width="${r1(w)}" height="${r1(sg.bottom - sg.top)}" fill="url(#dj-ov-hatch-${id})"/>`;
        for (const x of [j.x0, j.x1]) s += `<line x1="${r1(x)}" x2="${r1(x)}" y1="${r1(sg.top - 2)}" y2="${r1(sg.bottom + 2)}" stroke="#22201C" stroke-width="1" stroke-dasharray="3 2"/>`;
      }
      // 見出し行に「つなぎ 0:32」と括弧（左の見出しとぶつかる位置・幅が足りないときは文字を省く）
      const text = `つなぎ ${Math.round(j.toSec - j.fromSec)}秒`;
      const tw = textWidth(text, 10) + 4;
      const cx = (j.x0 + j.x1) / 2;
      const leftReserved = 190;
      s += `<path d="M${r1(j.x0)} ${LANE.top - 8} v-3 H${r1(j.x1)} v3" fill="none" stroke="${INK_SOFT}" stroke-width="1"/>`;
      if (cx - tw / 2 >= leftReserved && cx + tw / 2 <= l.width - GEOM.PAD) s += `<text x="${r1(cx)}" y="${LANE.top - 14}" text-anchor="middle" style="font:10px var(--font-mono,monospace);fill:${INK_SOFT}">${esc(text)}</text>`;
      s += '</g>';
    }
    return s;
  }

  function axisMarkup(l: Layout): string {
    let s = `<line x1="${GEOM.PAD}" x2="${l.width - GEOM.PAD}" y1="${LANE.bottom + 0.5}" y2="${LANE.bottom + 0.5}" stroke="${RULE}" stroke-width="1"/>`;
    for (const t of niceTicks(l.span, l.width)) {
      const x = r1(timeToX(t, l.span, l.width));
      s += `<line x1="${x}" x2="${x}" y1="${LANE.bottom}" y2="${LANE.bottom + 4}" stroke="${INK_SOFT}" stroke-width="1"/>`;
      s += `<text x="${x}" y="${LANE.bottom + 14}" text-anchor="${t === 0 ? 'start' : 'middle'}" style="font:10px var(--font-mono,monospace);fill:${INK_SOFT}">${fmtClock(t)}</text>`;
    }
    return s;
  }

  function drawFrame(): void {
    const view = heldView ?? props.view;
    const f = view ? computeLayout({ plays: props.plays, nowSec: props.nowSec, view }, layout.width).frame : null;
    if (!f) { setAttr(gFrame, 'display', 'none'); return; }
    setAttr(gFrame, 'display', 'inline');
    const y0 = LANE.top, h = LANE.bottom - y0 + 1;     // 枠の上端は見出し行（ラベル・追従の表示）の下から。見出しに重ねない
    setAttr(frameFill, 'x', r1(f.x0)); setAttr(frameFill, 'y', y0); setAttr(frameFill, 'width', r1(f.x1 - f.x0)); setAttr(frameFill, 'height', h);
    const hw = f.x1 - f.x0;
    setAttr(frameHandle, 'x', r1(f.x0)); setAttr(frameHandle, 'y', LANE.bottom - 6); setAttr(frameHandle, 'width', r1(hw));
    const cx = (f.x0 + f.x1) / 2;
    setAttr(frameDots, 'd', hw >= 24 ? `M${r1(cx - 6)} ${LANE.bottom - 2.5} h0 M${r1(cx)} ${LANE.bottom - 2.5} h0 M${r1(cx + 6)} ${LANE.bottom - 2.5} h0` : '');
    if (view) {
      setAttr(gFrame, 'aria-valuemin', 0); setAttr(gFrame, 'aria-valuemax', Math.round(layout.span));
      setAttr(gFrame, 'aria-valuenow', Math.round(view.fromSec));
      setAttr(gFrame, 'aria-valuetext', `${fmtClock(view.fromSec)}〜${fmtClock(view.toSec)}`);
    }
  }

  function render(): void {
    const w = width > 0 ? width : (el.clientWidth || 960);
    layout = computeLayout(props, w);
    setAttr(svg, 'width', layout.width); setAttr(svg, 'viewBox', `0 0 ${layout.width} ${GEOM.H}`);
    const b = bandsMarkup(layout), j = joinsMarkup(layout), a = axisMarkup(layout);
    if (a !== lastAxis) { gAxis.innerHTML = a; lastAxis = a; }
    if (b !== lastBands) { gBands.innerHTML = b; lastBands = b; }
    if (j !== lastJoins) { gJoins.innerHTML = j; lastJoins = j; }
    const tt = titlesMarkup(layout);
    if (tt !== lastTitles) { gTitles.innerHTML = tt; lastTitles = tt; }
    empty.setAttribute('x', String(layout.width / 2));
    empty.setAttribute('display', props.plays.length ? 'none' : 'inline');
    drawFrame();
    const following = props.following && !drag;
    followNote.hidden = !following;
    followBtn.hidden = following;
    root.dataset.following = String(following);
  }

  // ---- 操作 ----
  let drag: { kind: 'frame'; startX: number; view: OverviewView; moved: boolean } | { kind: 'click'; startX: number; startY: number } | null = null;
  const local = (e: PointerEvent): { x: number; y: number } => {
    const r = svg.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const DRAG_THRESHOLD = 3;

  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const { x, y } = local(e);
    const view = heldView ?? props.view;
    if (view && onFrame(layout, x, y)) {
      drag = { kind: 'frame', startX: x, view, moved: false };
      svg.setPointerCapture(e.pointerId);
      (gFrame as SVGGElement).focus({ preventScroll: true });
      e.preventDefault();
    } else if (bandAt(layout, x, y) >= 0) {
      drag = { kind: 'click', startX: x, startY: y };
      svg.setPointerCapture(e.pointerId);
    }
  });
  svg.addEventListener('pointermove', (e) => {
    const { x, y } = local(e);
    if (!drag) {
      svg.style.cursor = onFrame(layout, x, y) ? 'grab' : bandAt(layout, x, y) >= 0 ? 'pointer' : 'default';
      return;
    }
    if (drag.kind !== 'frame') return;
    if (!drag.moved && Math.abs(x - drag.startX) < DRAG_THRESHOLD) return;
    drag.moved = true;
    svg.style.cursor = 'grabbing';
    const dSec = xToTime(x, layout.span, layout.width) - xToTime(drag.startX, layout.span, layout.width);
    heldView = moveView(drag.view, dSec, layout.span);
    render();
    callbacks.onViewMove(heldView, 'move');
  });
  const finish = (e: PointerEvent, cancelled: boolean): void => {
    const d = drag;
    if (!d) return;
    drag = null;
    if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId);
    const { x, y } = local(e);
    svg.style.cursor = onFrame(layout, x, y) ? 'grab' : 'default';
    if (d.kind === 'frame' && d.moved) {
      if (!cancelled && heldView) callbacks.onViewMove(heldView, 'end');
      else heldView = null;
      render();
      return;
    }
    if (cancelled) { render(); return; }
    // 動かなかった → クリック。下にある帯へ移る
    const i = bandAt(layout, x, y);
    if (i >= 0) callbacks.onJump(jumpTarget(props.plays[i]!, i, xToTime(x, layout.span, layout.width)));
    render();
  };
  svg.addEventListener('pointerup', (e) => finish(e, false));
  svg.addEventListener('pointercancel', (e) => finish(e, true));
  gFrame.addEventListener('keydown', (e) => {
    const view = heldView ?? props.view;
    if (!view || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    const step = (view.toSec - view.fromSec) * (e.shiftKey ? 1 : 0.25) * (e.key === 'ArrowLeft' ? -1 : 1);
    const next = moveView(view, step, layout.span);
    heldView = next;
    e.preventDefault();
    render();
    callbacks.onViewMove(next, 'end');
  });

  const ro = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => { const w = el.clientWidth; if (w > 0 && w !== width) { width = w; render(); } })
    : null;
  ro?.observe(root);
  render();

  return {
    update(next: OverviewProps): void {
      props = next;
      heldView = drag && drag.kind === 'frame' && drag.moved ? heldView : null;
      if (width === 0 && el.clientWidth > 0) width = el.clientWidth;
      render();
    },
    destroy(): void {
      ro?.disconnect();
      root.remove();
    },
  };
}
