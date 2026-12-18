// spikes/latency/src/signals.js（keylock からの写し）から写した。ブラウザ（vite の開発サーバー経由）と Node のどちらでも読める。
// テスト信号の生成（外部の音源ファイルは使わない）

export const FS = 48000;

/** 正弦波 */
export function sine(freq, dur, fs = FS, amp = 0.5) {
  const n = Math.round(dur * fs);
  const x = new Float32Array(n);
  const w = (2 * Math.PI * freq) / fs;
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin(w * i);
  return x;
}

/**
 * クリック列。拍 k のクリックは、サンプル round(k*beat*fs) から始まる
 * 3ms のハン窓つき 2kHz バースト。128BPM・48kHz なら 1拍 = 22500 サンプル（整数）。
 */
export const CLICK_MS = 3;
export const CLICK_HZ = 2000;
export function clickTemplate(fs = FS, amp = 0.8) {
  const len = Math.round((CLICK_MS / 1000) * fs);
  const t = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (len - 1));
    t[i] = amp * win * Math.sin((2 * Math.PI * CLICK_HZ * i) / fs);
  }
  return t;
}
export function clickTrain(bpm, dur, fs = FS) {
  const n = Math.round(dur * fs);
  const x = new Float32Array(n);
  const tpl = clickTemplate(fs);
  const beat = 60 / bpm;
  const onsets = [];
  for (let k = 0; ; k++) {
    const s = Math.round(k * beat * fs);
    if (s + tpl.length >= n) break;
    x.set(tpl, s);
    onsets.push(s);
  }
  return { data: x, onsets, beatSec: beat, clickCenterSec: (tpl.length - 1) / 2 / fs };
}

// 再現できる疑似乱数
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** ドラムループ（キック・スネア・ハイハット）。K7 の聴き比べと K6 の負荷用 */
export function drumLoop(bpm, dur, fs = FS) {
  const n = Math.round(dur * fs);
  const x = new Float32Array(n);
  const beat = (60 / bpm) * fs;
  const r = rng(1);
  const add = (start, len, f) => {
    for (let i = 0; i < len && start + i < n; i++) x[start + i] += f(i / fs, i);
  };
  for (let k = 0; k * beat < n; k++) {
    const s = Math.round(k * beat);
    // キック：周波数が下がる正弦波
    add(s, Math.round(0.35 * fs), (t) => {
      const f = 45 + 110 * Math.exp(-t * 30);
      return 0.8 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * (45 * t + (110 / 30) * (1 - Math.exp(-t * 30))));
    });
    // スネア（2拍目・4拍目）
    if (k % 2 === 1) add(s, Math.round(0.2 * fs), (t) => 0.35 * Math.exp(-t * 22) * ((r() * 2 - 1) + 0.6 * Math.sin(2 * Math.PI * 190 * t)));
    // 裏のオープンハイハット、8分のクローズ
    for (const off of [0, 0.5]) {
      const hs = Math.round(s + off * beat);
      const open = off === 0.5;
      let prev = 0;
      add(hs, Math.round((open ? 0.12 : 0.04) * fs), (t) => {
        const w = r() * 2 - 1;
        const hp = w - prev; // 簡単なハイパス
        prev = w;
        return (open ? 0.18 : 0.12) * Math.exp(-t * (open ? 25 : 90)) * hp;
      });
    }
  }
  for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i]);
  return x;
}

/** 歌声に似せた合成音（声門パルス列＋フォルマント共鳴、ビブラート、母音の切り替え）。K7 用 */
export function voiceLike(dur, fs = FS) {
  const n = Math.round(dur * fs);
  const src = new Float32Array(n);
  // メロディ（Hz）
  const notes = [220, 247, 262, 294, 262, 247, 220, 196];
  const noteLen = dur / notes.length;
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / fs;
    const f0 = notes[Math.min(notes.length - 1, Math.floor(t / noteLen))] * (1 + 0.012 * Math.sin(2 * Math.PI * 5.5 * t));
    phase += f0 / fs;
    if (phase >= 1) phase -= 1;
    // のこぎり波に近い声門波
    src[i] = phase < 0.6 ? phase / 0.6 : (1 - phase) / 0.4;
    src[i] = src[i] * 2 - 1;
  }
  // 母音 a, i, u, e, o のフォルマント
  const vowels = [
    [800, 1200, 2500],
    [300, 2300, 3000],
    [350, 1300, 2400],
    [500, 1900, 2500],
    [500, 900, 2400],
  ];
  const y = new Float32Array(n);
  const bw = [80, 100, 120];
  const state = vowels[0].map(() => [0, 0]);
  for (let i = 0; i < n; i++) {
    const t = i / fs;
    const v = vowels[Math.floor(t / (noteLen / 2)) % vowels.length];
    let out = 0;
    for (let k = 0; k < 3; k++) {
      const r = Math.exp((-Math.PI * bw[k]) / fs);
      const c = 2 * r * Math.cos((2 * Math.PI * v[k]) / fs);
      const yy = (1 - r) * src[i] + c * state[k][0] - r * r * state[k][1];
      state[k][1] = state[k][0];
      state[k][0] = yy;
      out += yy / (k + 1);
    }
    const env = Math.min(1, ((t % noteLen) / 0.03)) * Math.min(1, (noteLen - (t % noteLen)) / 0.03);
    y[i] = out * env;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(y[i]));
  for (let i = 0; i < n; i++) y[i] *= 0.7 / peak;
  return y;
}

/** チャンネル配列から AudioBuffer を作る */
export function toAudioBuffer(ctx, channels, fs = FS) {
  const buf = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate: fs });
  channels.forEach((c, i) => buf.copyToChannel(c, i));
  return buf;
}
