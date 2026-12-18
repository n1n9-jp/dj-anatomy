// ページの中で作る合成音（2曲ぶん）。ずっと鳴り続けるよう、8小節のループにしてある（継ぎ目で音が切れない）。
//   A：128BPM、4つ打ちのキック＋裏拍のハイハット＋和音（Am F C G）＋裏拍のベース
//   B：126BPM、キック＋スネア＋16分のハイハット＋和音（Dm B♭ F C）＋16分のアルペジオ
// 外部のファイルは使わない。
const TAU = Math.PI * 2;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function makeSong(fs, { bpm, bars, chords, roots, hat16, snare, arp, seed }) {
  const beatS = (60 / bpm) * fs;
  const n = Math.round(beatS * 4 * bars);
  const L = new Float32Array(n), R = new Float32Array(n);
  const r = rng(seed);
  // 末尾をはみ出した分は頭に回す（ループの継ぎ目をなくす）
  const add = (start, len, fn) => {
    const s0 = Math.round(start);
    for (let i = 0; i < len; i++) fn(i / fs, (s0 + i) % n);
  };
  const beats = bars * 4;
  for (let k = 0; k < beats; k++) {
    const s = k * beatS;
    // キック：周波数が下がる正弦波
    add(s, Math.round(0.35 * fs), (t, i) => {
      const v = 0.8 * Math.exp(-t * 9) * Math.sin(TAU * (45 * t + (110 / 30) * (1 - Math.exp(-t * 30))));
      L[i] += v; R[i] += v;
    });
    if (snare && k % 2 === 1) {
      add(s, Math.round(0.2 * fs), (t, i) => {
        const v = 0.3 * Math.exp(-t * 22) * ((r() * 2 - 1) + 0.6 * Math.sin(TAU * 190 * t));
        L[i] += v; R[i] += v;
      });
    }
    // ハイハット（裏拍の開いた音、必要なら16分の閉じた音）
    const hats = hat16 ? [0.25, 0.5, 0.75] : [0.5];
    for (const off of hats) {
      const open = off === 0.5;
      let prev = 0;
      add(s + off * beatS, Math.round((open ? 0.12 : 0.04) * fs), (t, i) => {
        const w = r() * 2 - 1;
        const v = (open ? 0.15 : 0.07) * Math.exp(-t * (open ? 25 : 90)) * (w - prev);
        prev = w;
        L[i] += v * 0.9; R[i] += v * 1.1;
      });
    }
    // 裏拍のベース（キックと重ならないように）
    if (!arp) {
      const root = mtof(roots[Math.floor(k / 4) % roots.length]);
      add(s + 0.5 * beatS, Math.round(0.3 * fs), (t, i) => {
        const ph = (root * t) % 1;
        const v = 0.3 * Math.exp(-t * 6) * (Math.sin(TAU * root * t) * 0.8 + (ph * 2 - 1) * 0.2);
        L[i] += v; R[i] += v;
      });
    }
    // アルペジオ（16分）
    if (arp) {
      const ch = chords[Math.floor(k / 4) % chords.length];
      for (let q = 0; q < 4; q++) {
        const f = mtof(ch[(k * 4 + q) % ch.length] + 12);
        const pan = q % 2 ? 0.35 : 1.0;
        add(s + (q / 4) * beatS, Math.round(0.14 * fs), (t, i) => {
          const v = 0.1 * Math.exp(-t * 16) * (((f * t) % 1) * 2 - 1);
          L[i] += v * pan; R[i] += v * (1.35 - pan);
        });
      }
    }
  }
  // 和音（のこぎり波を少しずらして重ね、やわらかくし、キックに合わせて凹ませる）
  const barS = beatS * 4;
  const barDur = barS / fs;
  for (let b = 0; b < bars; b++) {
    const notes = chords[b % chords.length];
    let yl = 0, yr = 0;
    add(b * barS, Math.round(barS), (t, i) => {
      const env = Math.min(1, t / 0.03) * Math.min(1, (barDur - t) / 0.08);
      const tb = (t % (60 / bpm));
      const duck = 1 - 0.55 * Math.exp(-tb * 7);
      let sl = 0, sr = 0;
      for (const m of notes) {
        const f = mtof(m);
        sl += ((f * 1.004 * t) % 1) * 2 - 1;
        sr += ((f * 0.996 * t) % 1) * 2 - 1;
      }
      yl += 0.15 * (sl - yl); yr += 0.15 * (sr - yr); // 簡単なローパス
      const g = 0.11 * env * duck;
      L[i] += yl * g; R[i] += yr * g;
    });
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const gain = 0.6 / peak;
  for (let i = 0; i < n; i++) { L[i] = Math.tanh(L[i] * gain); R[i] = Math.tanh(R[i] * gain); }
  const loopSec = n / fs;
  return { channels: [L, R], loopSec, grid: { beatSec: loopSec / beats, firstBeatSec: 0 }, bpm };
}

export async function makeTracks(fs) {
  const A = makeSong(fs, {
    bpm: 128, bars: 8, seed: 11, hat16: false, snare: false, arp: false,
    chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],
    roots: [33, 29, 36, 31],
  });
  await new Promise((r) => setTimeout(r, 0)); // 画面の更新を挟む
  const B = makeSong(fs, {
    bpm: 126, bars: 8, seed: 23, hat16: true, snare: true, arp: true,
    chords: [[62, 65, 69], [58, 62, 65], [57, 60, 65], [60, 64, 67]],
    roots: [38, 34, 41, 36],
  });
  return [A, B];
}
