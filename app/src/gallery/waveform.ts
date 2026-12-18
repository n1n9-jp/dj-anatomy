// gallery.html の「波形」の節。合成の Waveform で、波形の部品をいろいろな状態で並べる。
// 合成データの生成関数は test/browser/waveform.test.mjs からも使う（track/grid.ts には依存しない）。
import type { DriftSegment, Waveform } from '../types';
import { mountWaveformView, type WaveBarLine, type WaveformViewProps } from '../ui/waveformView';

export interface SyntheticTrack {
  waveform: Waveform;
  /** 4分音符の拍の時刻（秒）。1拍目は firstBeatSec */
  beats: Float64Array;
  /** 4拍ごとの小節線。bar は内部の基準（1拍目の小節が 0）。level は bar が 32／16／8 の倍数ならそれ、でなければ 1
   *  （track/grid.ts の viewBarLines と同じ規則。画面の番号は bar+1 なので「1」「33」） */
  bars: WaveBarLine[];
  durationSec: number;
}

/** 決定的な乱数（mulberry32） */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 合成の曲：キック（低）、コード（中）、ハイハット（高）。16小節ごとに低域が抜けるブレイクを入れる */
export function makeSyntheticTrack(opts: { bpm?: number; durationSec?: number; pointsPerSec?: number; firstBeatSec?: number; seed?: number } = {}): SyntheticTrack {
  const bpm = opts.bpm ?? 128, durationSec = opts.durationSec ?? 360, pps = opts.pointsPerSec ?? 100;
  const first = opts.firstBeatSec ?? 0.35, rand = rng(opts.seed ?? 1);
  const beatSec = 60 / bpm, barSec = beatSec * 4;
  const n = Math.floor(durationSec * pps);
  const low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / pps, bar = Math.floor((t - first) / barSec);
    const inBreak = bar >= 0 && bar % 32 >= 24 && bar % 32 < 28;            // 32小節の周期の中の4小節がブレイク
    const intro = t < first + barSec * 4;
    const ph = (((t - first) / beatSec) % 1 + 1) % 1;                        // 拍の中の位置 0..1
    const kick = inBreak ? 0 : Math.exp(-ph * 5.5);
    const off = (((t - first) / beatSec + 0.5) % 1 + 1) % 1;
    const hp = (((t - first) / (beatSec / 2)) % 1 + 1) % 1;                  // 8分音符の中の位置
    const hat = Math.exp(-hp * 9) * (0.45 + 0.35 * (inBreak ? 1.3 : 1));
    const chord = (inBreak ? 0.5 : 0.28) + 0.14 * Math.sin(t * 1.7) + 0.2 * Math.exp(-off * 3.5);
    low[i] = Math.min(1, (intro ? 0.15 : 0.95) * kick * (0.92 + 0.08 * rand()) + 0.04);
    mid[i] = Math.min(1, 0.65 * chord * (0.9 + 0.1 * rand()));
    high[i] = Math.min(1, hat * (0.85 + 0.15 * rand()) * (intro ? 0.5 : 1));
  }
  const nBeats = Math.floor((durationSec - first) / beatSec);
  const beats = new Float64Array(nBeats);
  for (let i = 0; i < nBeats; i++) beats[i] = first + i * beatSec;
  const bars: WaveBarLine[] = [];
  for (let bar = 0; bar * 4 < nBeats; bar++) {
    bars.push({ sec: beats[bar * 4], level: bar % 32 === 0 ? 32 : bar % 16 === 0 ? 16 : bar % 8 === 0 ? 8 : 1, bar });
  }
  return { waveform: { pointsPerSec: pps, low, mid, high }, beats, bars, durationSec };
}

/** ずれの区間の見本：前半は ok、途中に off（+120ms）、そのあとに unknown */
export function makeSyntheticDrift(track: SyntheticTrack): DriftSegment[] {
  const nb = track.beats.length;
  return [
    { fromBeat: 0, toBeat: 128, status: 'ok', offsetMs: 0 },
    { fromBeat: 128, toBeat: 192, status: 'off', offsetMs: 120 },
    { fromBeat: 192, toBeat: 224, status: 'unknown', offsetMs: null },
    { fromBeat: 224, toBeat: nb, status: 'ok', offsetMs: 1 },
  ];
}

const root = document.getElementById('gallery-waveform');
if (root) {
  const css = getComputedStyle(document.documentElement);
  const deckA = css.getPropertyValue('--deck-a').trim() || '#1F3A6E';
  const deckB = css.getPropertyValue('--deck-b').trim() || '#4FCB74';
  const track = makeSyntheticTrack();                       // 6分、128BPM
  const track2 = makeSyntheticTrack({ bpm: 126, seed: 7, firstBeatSec: 0.1 });
  const drift = makeSyntheticDrift(track);
  const barSec = (60 / 128) * 4;
  const at = (bar: number): number => track.bars[bar - 1].sec;

  const cases: { title: string; note: string; height: number; props: WaveformViewProps }[] = [
    { title: 'デッキ A：16秒の幅、ずれの区間なし（第17小節あたり）', note: '再生位置は中央に固定。左が再生済み（濃い）、右が未再生（薄い）。', height: 150,
      props: { waveform: track.waveform, positionSec: at(17) + barSec * 0.3, windowSec: 16, bars: track.bars, deckColor: deckA, label: 'デッキA の波形' } },
    { title: 'デッキ B：24秒の幅、ブレイク（低域が抜ける）、32小節線の番号', note: '第25〜28小節は低域がない。第33小節に32小節線と番号。', height: 150,
      props: { waveform: track2.waveform, positionSec: track2.bars[30].sec, windowSec: 24, bars: track2.bars, deckColor: deckB, label: 'デッキB の波形' } },
    { title: 'デッキ A：ずれの帯（off と unknown）。32秒の幅', note: '波形の下の帯。赤の塗り＝off（グリッドと音がずれている）、斜線＝unknown（判定できない）、細い灰色＝ok。', height: 170,
      props: { waveform: track.waveform, positionSec: track.beats[170], windowSec: 32, bars: track.bars, beats: track.beats, drift, deckColor: deckA, label: 'デッキA の波形' } },
    { title: 'デッキ A：off の区間の中（メッセージ）。32秒の幅', note: '再生位置が off の区間にあるとき、波形の左下に「この区間はグリッドと音がずれています（約 +120ms）」。上の例の再生位置も off の中なので同じ文が出る。', height: 170,
      props: { waveform: track.waveform, positionSec: track.beats[150], windowSec: 32, bars: track.bars, beats: track.beats, drift, deckColor: deckA, label: 'デッキA の波形' } },
    { title: 'デッキ A：ok の区間の中（メッセージなし）。32秒の幅', note: '帯は右に off が見えているが、再生位置は ok の中なので文は出ない。', height: 170,
      props: { waveform: track.waveform, positionSec: track.beats[100], windowSec: 32, bars: track.bars, beats: track.beats, drift, deckColor: deckA, label: 'デッキA の波形' } },
    { title: 'デッキ A：解析中（drift が null）。32秒の幅', note: '解析が終わるまでは帯を出さない（unknown とは違う）。文も出ない。', height: 150,
      props: { waveform: track.waveform, positionSec: track.beats[150], windowSec: 32, bars: track.bars, beats: track.beats, drift: null, deckColor: deckA, label: 'デッキA の波形' } },
    { title: 'デッキ B：4秒の幅（拡大）', note: '1小節が約1.9秒。キックの減衰など、1拍の中の形が見える。', height: 120,
      props: { waveform: track2.waveform, positionSec: track2.bars[8].sec + 0.4, windowSec: 4, bars: track2.bars, deckColor: deckB, label: 'デッキB の波形' } },
    { title: '曲の頭：再生位置が曲の外（負）', note: '左は何もない。', height: 120,
      props: { waveform: track.waveform, positionSec: 2, windowSec: 16, bars: track.bars, deckColor: deckA, label: 'デッキA の波形' } },
    { title: '波形なし（読み込み前）', note: '小節線だけ。', height: 80,
      props: { waveform: null, positionSec: at(4), windowSec: 16, bars: track.bars, deckColor: deckA, label: 'デッキA の波形' } },
  ];

  for (const c of cases) {
    const fig = document.createElement('figure');
    fig.style.cssText = 'margin:0 0 18px';
    const cap = document.createElement('figcaption');
    cap.style.cssText = 'font:12px var(--font-mono);color:var(--ink-soft);margin-bottom:4px';
    cap.textContent = `${c.title} — ${c.note}`;
    const box = document.createElement('div');
    box.style.cssText = `height:${c.height}px;border:1px solid var(--rule)`;
    fig.append(cap, box);
    root.appendChild(fig);
    mountWaveformView(box, {}).update(c.props);
  }
}
