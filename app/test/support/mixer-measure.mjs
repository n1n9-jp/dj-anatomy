// A-2（EQ・ミキサー）の測定部品。ページの中（ブラウザ）で動かす：
//   const m = await import('/test/support/mixer-measure.mjs');   // blank.html を開いたページから
// 本実装の audio/mixer.ts を OfflineAudioContext で組み、インパルスや純音を通して dB を返す。
import { createMixer, debugEqStats } from '/src/audio/mixer.ts';

export const SR = 48000;
const DELAY = 0.5;           // setTargetAtTime が落ち着くまで待ってから測る（秒）
const IMPULSE_LOG2N = 17;

export const dbOf = (lin) => 20 * Math.log10(lin || 1e-12);

/** OfflineAudioContext にミキサーを組む。デッキの出力は GainNode で代用（A・B に1つずつ）。master は 1 にして測りやすくする。 */
export function build({ seconds, order = 8, channels = 2 }) {
  const ctx = new OfflineAudioContext(channels, Math.ceil(seconds * SR), SR);
  const decks = { A: ctx.createGain(), B: ctx.createGain() };
  const mixer = createMixer({ ctx, outputNow: () => ctx.currentTime }, { A: { output: decks.A }, B: { output: decks.B } }, { order });
  mixer.master.gain.value = 1;
  return { ctx, mixer, decks };
}

/** 基数2の複素FFT（in-place） */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = i + k + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
      }
    }
  }
}

/**
 * デッキ A にインパルスを入れ、master の出力（左）の周波数特性を測る。
 * eq：[[band, pos], ...] をチャンネル A に設定。インパルスは DELAY 秒後（setTargetAtTime が落ち着いてから）。
 * @returns {{binHz:number, db:Float64Array, at(f:number):number, flat(lo:number, hi:number):{min:number,max:number}}}
 */
export async function measureImpulse({ order = 8, eq = [], crossfader = 0 } = {}) {
  const N = 1 << IMPULSE_LOG2N;
  const delaySamples = Math.round(DELAY * SR);
  const { ctx, mixer, decks } = build({ seconds: (delaySamples + N) / SR, order });
  mixer.setCrossfader(crossfader);
  for (const [band, pos] of eq) mixer.channels.A.setEq(band, pos);
  const buf = ctx.createBuffer(1, delaySamples + N, SR);
  buf.getChannelData(0)[delaySamples] = 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(decks.A);
  src.start(0);
  const out = (await ctx.startRendering()).getChannelData(0);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) re[i] = out[delaySamples + i];
  fft(re, im);
  const half = N / 2 + 1;
  const db = new Float64Array(half);
  for (let k = 0; k < half; k++) db[k] = dbOf(Math.hypot(re[k], im[k]) || 1e-15);
  const binHz = SR / N;
  const at = (f) => { const x = f / binHz, k = Math.floor(x), t = x - k; return db[k] * (1 - t) + db[k + 1] * t; };
  const flat = (lo, hi) => {
    let min = Infinity, max = -Infinity;
    for (let k = Math.ceil(lo / binHz); k <= Math.floor(hi / binHz); k++) { min = Math.min(min, db[k]); max = Math.max(max, db[k]); }
    return { min, max };
  };
  return { binHz, db, at, flat };
}

/** 単一周波数の DFT で、信号 out の [from, to) 秒の振幅を線形で返す（整数周期ぶんに丸める） */
export function toneAmp(out, freq, from, to) {
  const period = SR / freq;
  const cycles = Math.max(1, Math.floor(((to - from) * SR) / period));
  const M = Math.round(cycles * period);
  const start = Math.round(to * SR) - M;
  const w = (2 * Math.PI * freq) / SR;
  let sr = 0, si = 0;
  for (let i = 0; i < M; i++) { const x = out[start + i]; sr += x * Math.cos(w * (start + i)); si += x * Math.sin(w * (start + i)); }
  return (2 / M) * Math.hypot(sr, si);
}

function addTone(ctx, dest, freq, amp = 1) {
  const osc = new OscillatorNode(ctx, { type: 'sine', frequency: freq });
  const g = new GainNode(ctx, { gain: amp });
  osc.connect(g).connect(dest);
  osc.start(0);
}

/**
 * 純音をデッキ deck に入れ、定常状態の出力振幅 [dB]（入力の振幅 1 に対して）を返す。
 * EQ を設定した後、seconds 秒回して最後の 0.5 秒で測る。
 */
export async function measureToneDb({ freq, deck = 'A', order = 8, crossfader = 0, eq = [], seconds = 1.5 }) {
  const { ctx, mixer, decks } = build({ seconds, order });
  mixer.setCrossfader(crossfader);
  for (const [band, pos] of eq) mixer.channels.A.setEq(band, pos);
  addTone(ctx, decks[deck], freq);
  const out = (await ctx.startRendering()).getChannelData(0);
  return dbOf(toneAmp(out, freq, seconds - 0.5, seconds));
}

/**
 * EQ の種類を途中で切り替えながら純音を流し、出力の包絡線から無音の長さを測る。
 * switches: [{ at: 秒, kind }]。包絡線は 1ms 窓の最大値。窓の最大値が定常振幅の −40dB 未満なら無音。
 * @returns {{ longestSilenceMs:number, minEnvelopeDb:number, steadyDb:number, finalDb:number }}
 *   minEnvelopeDb：切り替え区間（最初の切り替えの前後〜最後の切り替えの後 0.2 秒）での、窓の最大値の最小（定常振幅に対する dB）
 */
export async function measureSwitch({ freq = 1000, switches, seconds, order = 8, eq = [] }) {
  const { ctx, mixer, decks } = build({ seconds, order });
  mixer.setCrossfader(0);
  for (const [band, pos] of eq) mixer.channels.A.setEq(band, pos);
  addTone(ctx, decks.A, freq, 0.5);
  for (const s of switches) {
    ctx.suspend(s.at).then(() => { mixer.channels.A.setEqKind(s.kind); ctx.resume(); });
  }
  const out = (await ctx.startRendering()).getChannelData(0);
  const steady = toneAmp(out, freq, switches[0].at - 0.2, switches[0].at - 0.01);
  const finalAmp = toneAmp(out, freq, seconds - 0.3, seconds);
  const win = Math.round(SR / 1000);                      // 1ms
  const from = Math.round((switches[0].at - 0.05) * SR);
  const to = Math.round((switches[switches.length - 1].at + 0.2) * SR);
  const thr = steady * Math.pow(10, -40 / 20);
  let run = 0, longest = 0, minEnv = Infinity;
  for (let i = from; i + win <= to; i += win) {
    let peak = 0;
    for (let j = 0; j < win; j++) peak = Math.max(peak, Math.abs(out[i + j]));
    minEnv = Math.min(minEnv, peak);
    if (peak < thr) { run++; longest = Math.max(longest, run); } else run = 0;
  }
  // 窓を 1ms ずつ並べているので、無音の run の長さ（窓の数）× 1ms が長さの上限の見積もり
  return { longestSilenceMs: longest, minEnvelopeDb: dbOf(minEnv / steady), steadyDb: dbOf(steady / 0.5), finalDb: dbOf(finalAmp / 0.5) };
}

/** 純音を A に流して、指定時刻の bandLevels（A と B）と analyser の fftSize を返す。 */
export async function measureBandLevels({ freq = 1000, amp = 0.5, fader = 1, kind = 'isolator', eq = [] } = {}) {
  const seconds = 1.5;
  const { ctx, mixer, decks } = build({ seconds });
  mixer.setCrossfader(0);
  if (kind !== 'isolator') mixer.channels.A.setEqKind(kind);
  mixer.channels.A.setFader(fader);
  for (const [band, pos] of eq) mixer.channels.A.setEq(band, pos);
  addTone(ctx, decks.A, freq, amp);
  // bandLevels は Analyser の平滑化（smoothingTimeConstant 0.6）が呼ぶたびに進むので、フレームごとに呼ぶのと同じく
  // 20ms おきに何回か呼び、最後の値を使う（1回目だけだと 0.4 倍に出る）
  let result = null;
  for (let i = 0; i < 40; i++) {
    ctx.suspend(0.6 + i * 0.02).then(() => {
      result = {
        A: mixer.channels.A.bandLevels(), B: mixer.channels.B.bandLevels(),
        fftSize: mixer.channels.A.analyser.fftSize,
      };
      ctx.resume();
    });
  }
  await ctx.startRendering();
  return result;
}

/**
 * EQ の種類を何度も切り替えたあと、古い EQ が切り離されているかを数える（FIX-M）。
 * debugEqStats：いまチャンネル A につながっている EQ の数（stages）と双二次フィルタの合計（biquads）。
 *   realtime=false … OfflineAudioContext。切り替えは ctx.suspend で音の時刻に合わせて呼ぶ。切り離しは ended だけが頼り。
 *   realtime=true  … 実時間の AudioContext（ヘッドレス Chrome）。setTimeout の待ちで切り替える。
 * suppressEnded：true なら ConstantSource の onended を受け取らないようにする（ended が来ない環境の再現。保険の setTimeout だけで切り離せるかを見る。realtime のみ）。
 * gapMs：切り替えの間隔（ミリ秒。音の時刻でも実時間でも同じ値）。10回なら 20ms で「前の入れ替えを待って次を始める」連続。
 * @returns {{ trace:{stages:number,biquads:number}[], final:object, finalKind:string, total:number }}
 *   trace[i] は i 回目の切り替えの直前の値、final は切り替えが全部終わって settleSec 後の値
 */
export async function measureEqCleanup({ realtime, count = 10, gapMs = 200, settleSec = 0.6, order = 8, suppressEnded = false }) {
  const kinds = Array.from({ length: count }, (_, i) => (i % 2 === 0 ? 'eq' : 'isolator'));
  const finalKind = kinds[kinds.length - 1];
  const trace = [];
  const grab = (mixer) => { const st = debugEqStats(mixer.channels.A); trace.push({ stages: st.stages, biquads: st.biquads }); };
  if (!realtime) {
    const start = 0.3;
    const seconds = start + (count * gapMs) / 1000 + 0.2 + settleSec + 1.0;
    const { ctx, mixer, decks } = build({ seconds, order });
    mixer.setCrossfader(0);
    addTone(ctx, decks.A, 1000, 0.5);
    kinds.forEach((kind, i) => {
      ctx.suspend(start + (i * gapMs) / 1000).then(() => { grab(mixer); mixer.channels.A.setEqKind(kind); ctx.resume(); });
    });
    const settleAt = start + (count * gapMs) / 1000 + 0.2 + settleSec;
    let final = null;
    ctx.suspend(settleAt).then(() => { final = debugEqStats(mixer.channels.A); ctx.resume(); });
    await ctx.startRendering();
    return { trace, final, finalKind, total: count };
  }
  const ctx = new AudioContext({ sampleRate: SR, latencyHint: 'interactive' });
  try {
    await ctx.resume();
    if (suppressEnded) {
      const orig = ctx.createConstantSource.bind(ctx);
      ctx.createConstantSource = (...a) => { const n = orig(...a); Object.defineProperty(n, 'onended', { set() {}, get() { return null; } }); return n; };
    }
    const decks = { A: ctx.createGain(), B: ctx.createGain() };
    const mixer = createMixer({ ctx, outputNow: () => ctx.currentTime }, { A: { output: decks.A }, B: { output: decks.B } }, { order });
    mixer.master.gain.value = 0;         // 実際に鳴らさない（グラフは動く）
    mixer.setCrossfader(0);
    const osc = new OscillatorNode(ctx, { frequency: 1000 }); osc.connect(decks.A); osc.start();
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    await sleep(100);
    const t0 = ctx.currentTime;
    for (const kind of kinds) {
      grab(mixer);
      mixer.channels.A.setEqKind(kind);
      await sleep(gapMs);
    }
    await sleep(settleSec * 1000);
    const final = debugEqStats(mixer.channels.A);
    osc.stop();
    return { trace, final, finalKind, total: count, ranSec: ctx.currentTime - t0, state: ctx.state };
  } finally { await ctx.close(); }
}
