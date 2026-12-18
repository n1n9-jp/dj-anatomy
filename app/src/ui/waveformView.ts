// 波形（Canvas）。3帯域（低・中・高）を3色で描き、再生位置を中央に固定して波形を流す。
// 再生済み（中央より左）は濃く、未再生（右）は薄く。小節線（1／8／16／32）、波形の下にずれの区間の帯。
// 再生位置が off の区間にあるときだけ、波形の下に「この区間はグリッドと音がずれています（約 +120ms）」を出す（W-2 の結線）。
// ui は store に触らない。呼び出し側（I-1）が rAF ごとに update(props) を呼ぶ。
// 設計書 3.1・3.3（タイムライン）・3.4、計画 U-2。
import type { DriftSegment, Sec, Waveform } from '../types';
import type { UiHandle } from './handle';

/**
 * 小節線。level は「その小節が何小節ごとの区切りか」（1＝毎小節、8、16、32）。
 * bar は内部の基準の小節番号（downbeat を含む小節が 0、それより前は負。track/grid.ts の viewBarLines の戻り値と同じ形で、そのまま渡せる）。
 * 画面に番号を描くのは level 32 の線だけで、そのとき +1 して出す（0 → 「1」、32 → 「33」）。
 * grid.ts の BarLine（level なし）との取り違えを避けるため、こちらは WaveBarLine。
 */
export interface WaveBarLine { sec: Sec; level: 1 | 8 | 16 | 32; bar: number }

/** 画面に出す小節番号（内部の 0 始まり → 1 始まり） */
export function barLabel(bar: number): string { return String(bar + 1); }

export interface WaveformViewProps {
  /** 波形。null（読み込み前）なら波形は描かず、小節線とずれの帯だけ */
  waveform: Waveform | null;
  /** 再生位置（秒）。画面の中央に固定される。範囲外（負、曲の長さ以上）でもよい */
  positionSec: Sec;
  /** 画面の幅が何秒ぶんか（拡大率）。例：16 */
  windowSec: number;
  /** 小節線（sec の昇順）。画面の外のぶんも含めてよい */
  bars: readonly WaveBarLine[];
  /** グリッドの拍の時刻（秒、Grid.beats）。drift の beat 番号を秒に直すために使う。drift があるなら渡す */
  beats?: ArrayLike<number> | null;
  /** ずれの区間（DriftSegment.fromBeat〜toBeat は beats の添字。toBeat は区間の終わりの拍）。null／未指定なら帯は出さない */
  drift?: readonly DriftSegment[] | null;
  /** デッキの色（再生位置の線に使う。CSS の色文字列。例 'var(--deck-a)' は不可なので解決済みの値） */
  deckColor: string;
  /** スクリーンリーダー用の名前。例「デッキA の波形」 */
  label?: string;
}
export interface WaveformViewCallbacks {}

// ---- 仮の色・寸法（配色の最終決定は M1 のあと。tokens.css の --wave-*／--drift-* があればそちらを読み、なければこの定数） ----
export const WAVE_FALLBACK = {
  low: '#B0553D', mid: '#C9A24A', high: '#5C8DA6',   // tokens.css の --wave-low / mid / high と同じ（彩度を落とした3色）
  paper: '#F3EEE4', ink: '#22201C',
  /** ずれの帯：ok は目立たない中立色、off は警告色（塗り）、unknown は斜線（色に頼らず形でも区別する） */
  driftOk: '#BDB6A3', driftOff: '#B3261E', driftUnknown: '#7A7466',
};
/** 再生済みは墨を少し混ぜて濃く、未再生は紙色を混ぜて薄く */
const PLAYED_INK_MIX = 0.12;
const UNPLAYED_PAPER_MIX = 0.6;
/** 小節線の太さ（CSS px）と濃さ。1 は細く、8 は中、16・32 は太く。32 は番号付き */
const BAR_STYLE = {
  1: { w: 1, alpha: 0.28 },
  8: { w: 1.5, alpha: 0.5 },
  16: { w: 2.5, alpha: 0.75 },
  32: { w: 3, alpha: 0.9 },
} as const;
const DRIFT_BAND_H = 8;      // CSS px
const DRIFT_GAP = 3;         // 波形と帯の間
const TOP_PAD = 2;
const PLAYHEAD_W = 2;        // CSS px
const FALLBACK_H = 96;       // 親要素の高さが0のときの最小の高さ

// ---- 純関数（テストと呼び出し側が使える） ----

/** 秒 → 画面上の x（CSS px、要素の左端が0）。再生位置が中央 */
export function secToX(sec: Sec, positionSec: Sec, windowSec: number, widthCss: number): number {
  return widthCss / 2 + ((sec - positionSec) * widthCss) / windowSec;
}

/** 拍の番号（小数可）→ 秒。範囲外の添字は、端の拍の間隔で外挿する。beats が2つ未満なら NaN */
function beatTimeAt(beats: ArrayLike<number>, i: number): number {
  const n = beats.length;
  if (n < 2) return NaN;
  if (i < 0) return beats[0] + i * (beats[1] - beats[0]);
  if (i > n - 1) return beats[n - 1] + (i - (n - 1)) * (beats[n - 1] - beats[n - 2]);
  const f = Math.floor(i); const r = i - f;
  return r === 0 ? beats[f] : beats[f] + r * (beats[Math.min(f + 1, n - 1)] - beats[f]);
}

/** DriftSegment（拍の番号）→ 秒の区間。範囲外の添字は、端の拍の間隔で外挿する。beats が足りなければ null */
export function driftSegmentToSec(seg: DriftSegment, beats: ArrayLike<number>): { from: Sec; to: Sec } | null {
  if (beats.length < 2) return null;
  const from = beatTimeAt(beats, seg.fromBeat), to = beatTimeAt(beats, seg.toBeat);
  return to > from ? { from, to } : null;
}

/**
 * 再生位置（秒）がある区間を返す（区間は [from, to)。帯と同じ beats の対応で数える）。どの区間にもなければ null。
 * 毎フレーム呼ぶので、オブジェクトを作らず、区間の数（6分の曲で約50）だけ回る。
 */
export function driftSegmentAt(drift: readonly DriftSegment[] | null | undefined, beats: ArrayLike<number> | null | undefined, sec: Sec): DriftSegment | null {
  if (!drift || !beats || beats.length < 2) return null;
  for (let i = 0; i < drift.length; i++) {
    const seg = drift[i];
    const from = beatTimeAt(beats, seg.fromBeat), to = beatTimeAt(beats, seg.toBeat);
    if (to > from && sec >= from && sec < to) return seg;
  }
  return null;
}

/** 「この区間はグリッドと音がずれています」の本文。ずれ（ms）は符号つきで丸める（正＝音がグリッドより遅い）。1拍を超えることがあるので「約」を付ける（docs/specs/drift.md） */
export const DRIFT_MESSAGE = 'この区間はグリッドと音がずれています';
export function driftMessageText(seg: DriftSegment | null): string {
  if (!seg || seg.status !== 'off') return '';
  if (seg.offsetMs === null || !Number.isFinite(seg.offsetMs)) return DRIFT_MESSAGE;
  const abs = Math.round(Math.abs(seg.offsetMs));          // 符号と分けて丸める（−554.5 が −554 にならないように）
  return `${DRIFT_MESSAGE}（約 ${abs === 0 ? '' : seg.offsetMs > 0 ? '+' : '−'}${abs}ms）`;
}

// ---- 色 ----
type RGB = [number, number, number];
function parseHex(s: string): RGB | null {
  const m = /^#([0-9a-f]{6})$/i.exec(s.trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function mix(a: RGB, b: RGB, t: number): string {
  const c = a.map((x, i) => Math.round(x + (b[i] - x) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

interface Palette {
  played: [string, string, string]; unplayed: [string, string, string];
  paper: string; ink: RGB; inkCss: string;
  driftOk: string; driftOff: string; driftUnknown: string;
  mono: string;
}
function readPalette(el: HTMLElement): Palette {
  const cs = getComputedStyle(el);
  const v = (name: string, fb: string): string => cs.getPropertyValue(name).trim() || fb;
  const rgb = (name: string, fb: string): RGB => parseHex(v(name, fb)) ?? parseHex(fb)!;
  const paper = rgb('--paper', WAVE_FALLBACK.paper), ink = rgb('--ink', WAVE_FALLBACK.ink);
  const bands = [rgb('--wave-low', WAVE_FALLBACK.low), rgb('--wave-mid', WAVE_FALLBACK.mid), rgb('--wave-high', WAVE_FALLBACK.high)];
  return {
    played: bands.map((c) => mix(c, ink, PLAYED_INK_MIX)) as Palette['played'],
    unplayed: bands.map((c) => mix(c, paper, UNPLAYED_PAPER_MIX)) as Palette['unplayed'],
    paper: `rgb(${paper.join(',')})`, ink, inkCss: `rgb(${ink.join(',')})`,
    driftOk: v('--drift-ok', WAVE_FALLBACK.driftOk), driftOff: v('--drift-off', WAVE_FALLBACK.driftOff), driftUnknown: v('--drift-unknown', WAVE_FALLBACK.driftUnknown),
    mono: v('--font-mono', 'ui-monospace, Menlo, Consolas, monospace'),
  };
}

// ---- 部品 ----
export function mountWaveformView(el: HTMLElement, callbacks: WaveformViewCallbacks): UiHandle<WaveformViewProps> {
  void callbacks;
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  if (el.clientHeight === 0) el.style.minHeight = `${FALLBACK_H}px`;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  el.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas が使えません');
  // ずれのメッセージ（DOM。再生位置が off の区間にあるときだけ文字を入れる）。波形の下の帯のすぐ上、左下に置く
  const note = document.createElement('div');
  note.className = 'wave-drift-note';
  note.setAttribute('role', 'status');
  note.style.cssText = `position:absolute;left:8px;bottom:${DRIFT_BAND_H + DRIFT_GAP + 2}px;z-index:1;padding:1px 7px;border-radius:9px;`
    + 'font:600 12px var(--font-sans, sans-serif);color:var(--drift-off, #B3261E);pointer-events:none;'
    + 'background:color-mix(in srgb, var(--paper, #F3EEE4) 90%, transparent);border:1px solid var(--drift-off, #B3261E)';
  note.hidden = true;
  el.appendChild(note);
  let noteText = '';
  let bandState = '';

  // 区間ごとの作業用の配列（毎フレームの確保を避ける）
  const scratch = {
    cap: 0, xs: new Int32Array(0),
    hi: [new Int32Array(0), new Int32Array(0), new Int32Array(0)], lo: [new Int32Array(0), new Int32Array(0), new Int32Array(0)],
    ensure(n: number) {
      if (n + 1 <= this.cap) return;
      this.cap = Math.max(n + 1, this.cap * 2, 1024);
      this.xs = new Int32Array(this.cap);
      this.hi = [0, 1, 2].map(() => new Int32Array(this.cap)); this.lo = [0, 1, 2].map(() => new Int32Array(this.cap));
    },
  };
  let palette = readPalette(el);
  let cssW = el.clientWidth, cssH = el.clientHeight;
  let props: WaveformViewProps | null = null;
  let hatch: { pattern: CanvasPattern; dpr: number } | null = null;
  let destroyed = false;

  const ro = new ResizeObserver((entries) => {
    const r = entries[entries.length - 1].contentRect;
    cssW = r.width; cssH = r.height;
    draw();
  });
  ro.observe(el);

  function hatchPattern(dpr: number): CanvasPattern | null {
    if (hatch && hatch.dpr === dpr) return hatch.pattern;
    const s = Math.max(4, Math.round(6 * dpr));
    const c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'); if (!g) return null;
    g.strokeStyle = palette.driftUnknown; g.lineWidth = Math.max(1, Math.round(1.5 * dpr));
    g.beginPath();
    g.moveTo(-1, s + 1); g.lineTo(s + 1, -1);
    g.moveTo(-1 - s / 2, s / 2 + 1); g.lineTo(s / 2 + 1, -1 - s / 2);
    g.moveTo(s / 2 - 1, s + 1 + s / 2); g.lineTo(s + 1 + s / 2, s / 2 - 1);
    g.stroke();
    const p = ctx!.createPattern(c, 'repeat'); if (!p) return null;
    hatch = { pattern: p, dpr };
    return p;
  }

  /** 文字が変わったときだけ DOM に触る（毎フレームの描画に DOM の更新を持ち込まない） */
  function setNote(text: string): void {
    if (text === noteText) return;
    noteText = text;
    note.textContent = text;
    note.hidden = text === '';
  }

  function draw(): void {
    if (destroyed || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.max(1, Math.round(cssW * dpr)), H = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const p = props;
    if (!p || !(p.windowSec > 0)) { setNote(''); return; }
    const label = p.label ?? '波形';
    if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
    setNote(driftMessageText(driftSegmentAt(p.drift, p.beats, p.positionSec)));
    const band = p.drift ? 'shown' : 'none';              // 帯を出しているか（解析中・判定なしは none）。試験と見た目の確認用
    if (bandState !== band) { bandState = band; canvas.dataset.driftBand = band; }

    // 以降はすべてデバイス画素で計算する（高DPI・小数のdprでも継ぎ目が出ない）
    const cx = Math.round(W / 2);
    const pxPerSec = W / p.windowSec;
    const xOf = (sec: Sec): number => cx + (sec - p.positionSec) * pxPerSec;
    const bandH = p.drift ? Math.round(DRIFT_BAND_H * dpr) : 0;
    const gap = p.drift ? Math.round(DRIFT_GAP * dpr) : 0;
    const top = Math.round(TOP_PAD * dpr);
    const areaH = H - top - bandH - gap;               // 波形と小節線を描く高さ
    const cy = top + Math.round(areaH / 2);
    const halfH = Math.max(1, Math.floor(areaH / 2) - 1);
    const tMin = p.positionSec - p.windowSec / 2, tMax = p.positionSec + p.windowSec / 2;

    // ---- 波形：時刻に固定した区間（k 点ごと）の最大値を、帯域の大きい順に入れ子で塗る ----
    // 各区間で、大きい順に ha≥hb≥hc とし、最大の帯域は hb〜ha、次は hc〜hb、最小は 0〜hc（上下対称）を塗る。
    // 区間ごとの値を配列に溜め、帯域ごとに fillStyle を1回だけ設定して fillRect で塗る（Path2D より速い）。
    const wf = p.waveform;
    if (wf && wf.pointsPerSec > 0) {
      const pps = wf.pointsPerSec;
      const n = Math.min(wf.low.length, wf.mid.length, wf.high.length);
      const ppc = pps / pxPerSec;                         // 1デバイス画素あたりの点の数
      const k = Math.max(1, Math.round(ppc * Math.max(1, Math.round(dpr))));  // 約 1 CSS px ごとに束ねる
      const binSec = k / pps;
      const b0 = Math.max(0, Math.floor(tMin / binSec) - 1);
      const b1 = Math.min(Math.ceil(n / k) - 1, Math.ceil(tMax / binSec) + 1);
      const nb = b1 - b0 + 1;
      if (nb > 0) {
        scratch.ensure(nb);
        const { xs, hi, lo } = scratch;                   // xs: 区間の左端（nb+1 個）、hi/lo: 帯域ごとの塗る範囲 [lo, hi)
        const arrs = [wf.low, wf.mid, wf.high];
        for (let i = 0; i <= nb; i++) xs[i] = Math.round(xOf((b0 + i) * binSec));
        for (let i = 0; i < nb; i++) {
          const j0 = (b0 + i) * k, j1 = Math.min(n, j0 + k);
          let ha = 0, hb = 0, hc = 0, ia = 0, ib = 1, ic = 2;   // 高さ（デバイス画素）と、その帯域
          for (let band = 0; band < 3; band++) {
            const a = arrs[band]; let m = 0;
            for (let j = j0; j < j1; j++) { const v = a[j]; if (v > m) m = v; }
            const h = Math.round((m > 1 ? 1 : m) * halfH);
            if (band === 0) ha = h; else if (band === 1) hb = h; else hc = h;
          }
          if (hb > ha) { [ia, ib, ha, hb] = [ib, ia, hb, ha]; }
          if (hc > hb) { [ib, ic, hb, hc] = [ic, ib, hc, hb]; }
          if (hb > ha) { [ia, ib, ha, hb] = [ib, ia, hb, ha]; }
          hi[ia][i] = ha; lo[ia][i] = hb;
          hi[ib][i] = hb; lo[ib][i] = hc;
          hi[ic][i] = hc; lo[ic][i] = 0;                    // 最小の帯域は中心から（上下に ±hc）
        }
        // 再生済み（中央より左）と未再生（右）は、中央の線でぴったり分ける
        for (let pass = 0; pass < 2; pass++) {
          const x0 = pass === 0 ? 0 : cx, x1 = pass === 0 ? cx : W;
          const colors = pass === 0 ? palette.played : palette.unplayed;
          for (let band = 0; band < 3; band++) {
            ctx.fillStyle = colors[band];
            const h = hi[band], l = lo[band];
            for (let i = 0; i < nb; i++) {
              let xl = xs[i], xr = xs[i + 1];
              if (xl < x0) xl = x0;
              if (xr > x1) xr = x1;
              if (xr <= xl) continue;
              const top = h[i], bot = l[i];
              if (top <= bot) continue;
              if (bot === 0) { ctx.fillRect(xl, cy - top, xr - xl, top * 2); }
              else { ctx.fillRect(xl, cy - top, xr - xl, top - bot); ctx.fillRect(xl, cy + bot, xr - xl, top - bot); }
            }
          }
        }
      }
    }

    // ---- 小節線 ----
    const bars = p.bars;
    if (bars.length) {
      let lo = 0, hi = bars.length;                          // 画面の左端より前の最後の小節線から始める
      while (lo < hi) { const mid = (lo + hi) >> 1; if (bars[mid].sec < tMin) lo = mid + 1; else hi = mid; }
      const [ir, ig, ib2] = palette.ink;
      ctx.font = `${Math.round(10 * dpr)}px ${palette.mono}`;
      ctx.textBaseline = 'top';
      const labels: { x: number; text: string }[] = [];
      for (let i = Math.max(0, lo - 1); i < bars.length && bars[i].sec <= tMax; i++) {
        const bl = bars[i];
        const st = BAR_STYLE[bl.level] ?? BAR_STYLE[1];
        const lw = Math.max(1, Math.round(st.w * dpr));
        const x = Math.round(xOf(bl.sec) - lw / 2);
        if (x + lw < 0 || x > W) continue;
        ctx.fillStyle = `rgba(${ir},${ig},${ib2},${st.alpha})`;
        ctx.fillRect(x, top, lw, areaH);
        if (bl.level === 32) labels.push({ x: x + lw, text: barLabel(bl.bar) });
      }
      for (const l of labels) {                              // 番号は線の右に、紙色の下地を敷いて読めるように
        const tw = Math.ceil(ctx.measureText(l.text).width), pad = Math.round(2 * dpr);
        ctx.fillStyle = palette.paper; ctx.globalAlpha = 0.85;
        ctx.fillRect(l.x, top, tw + pad * 2, Math.round(13 * dpr));
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.inkCss;
        ctx.fillText(l.text, l.x + pad, top + Math.round(1.5 * dpr));
      }
    }

    // ---- ずれの帯（波形の下）----
    if (p.drift) {
      const y = top + areaH + gap;
      ctx.fillStyle = palette.driftOk; ctx.globalAlpha = 0.35;
      ctx.fillRect(0, y + Math.floor(bandH / 2) - 1, W, Math.max(1, Math.round(dpr)));   // 帯の通り道（細い線）
      ctx.globalAlpha = 1;
      const beats = p.beats;
      if (beats) for (const seg of p.drift) {
        const r = driftSegmentToSec(seg, beats);
        if (!r || r.to < tMin || r.from > tMax) continue;
        const x0 = Math.max(0, Math.round(xOf(r.from))), x1 = Math.min(W, Math.round(xOf(r.to)));
        if (x1 <= x0) continue;
        if (seg.status === 'ok') {
          ctx.fillStyle = palette.driftOk; ctx.fillRect(x0, y + Math.floor(bandH / 2) - 1, x1 - x0, Math.max(2, Math.round(2 * dpr)));
        } else if (seg.status === 'off') {
          ctx.fillStyle = palette.driftOff; ctx.fillRect(x0, y, x1 - x0, bandH);
        } else {
          const pat = hatchPattern(dpr);
          ctx.fillStyle = pat ?? palette.driftUnknown; ctx.fillRect(x0, y, x1 - x0, bandH);
          ctx.strokeStyle = palette.driftUnknown; ctx.lineWidth = Math.max(1, Math.round(dpr));
          ctx.strokeRect(x0 + 0.5, y + 0.5, x1 - x0 - 1, bandH - 1);
        }
      }
    }

    // ---- 再生位置（中央に固定）----
    const pw = Math.max(1, Math.round(PLAYHEAD_W * dpr));
    ctx.fillStyle = p.deckColor;
    ctx.fillRect(cx - Math.floor(pw / 2), top, pw, areaH);
    const tri = Math.round(5 * dpr);
    ctx.beginPath();
    ctx.moveTo(cx - tri, top); ctx.lineTo(cx + tri, top); ctx.lineTo(cx, top + tri); ctx.closePath();
    ctx.moveTo(cx - tri, top + areaH); ctx.lineTo(cx + tri, top + areaH); ctx.lineTo(cx, top + areaH - tri); ctx.closePath();
    ctx.fill();
  }

  return {
    update(next) { props = next; draw(); },
    destroy() {
      destroyed = true; ro.disconnect(); canvas.remove(); note.remove();
    },
  };
}
