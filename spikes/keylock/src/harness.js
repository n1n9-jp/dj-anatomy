// OfflineAudioContext で決まった操作列を描き出す道具
import { Deck } from './deck.js';
import { FS, toAudioBuffer } from './signals.js';

const Q = 128; // レンダー量子

// signalsmith-stretch の設定（configure）の既定値。測定ごとに切り替える
let defaultConfigure = null;
export function setDefaultConfigure(c) {
  defaultConfigure = c || null;
}

export function quantize(t, fs = FS) {
  return (Math.round((t * fs) / Q) * Q) / fs;
}

/**
 * signal: Float32Array（モノラル）
 * actions: [{ t: 出力時刻(秒), fn: async (deck, ctx) => obj|void }]
 *   t=0 の操作は描き出し前に行う。t>0 は ctx.suspend(t) で止めて行い、
 *   schedule の Promise が返る（＝ worklet 側で反映済み）のを待ってから再開する。
 * 戻り値：出力（モノラル）と、schedule が返した区間（時間対応表）の記録
 */
export async function renderOffline({ signal, dur, actions = [], channels = 1, fs = FS, configure }) {
  const length = Math.round(dur * fs);
  const ctx = new OfflineAudioContext({ numberOfChannels: channels, length, sampleRate: fs });
  const buf = toAudioBuffer(ctx, [signal], fs);
  const deck = await Deck.create(ctx, buf, { channels });
  configure = configure || defaultConfigure;
  if (configure) {
    await deck.node.configure(configure);
    deck.latencySec = await deck.node.latency();
  }
  deck.connect(ctx.destination);
  const segments = [];
  const log = (obj, t) => {
    if (obj && typeof obj === 'object') segments.push({ ...obj, calledAt: t });
  };
  const byTime = new Map();
  for (const a of actions) {
    const t = a.t > 0 ? quantize(a.t, fs) : 0;
    if (!byTime.has(t)) byTime.set(t, []);
    byTime.get(t).push(a.fn);
  }
  for (const fn of byTime.get(0) || []) log(await fn(deck, ctx), 0);
  for (const [t, fns] of byTime) {
    if (t === 0) continue;
    ctx.suspend(t).then(async () => {
      for (const fn of fns) log(await fn(deck, ctx), ctx.currentTime);
      ctx.resume();
    });
  }
  const t0 = performance.now();
  const out = await ctx.startRendering();
  const wallMs = performance.now() - t0;
  return { out: out.getChannelData(0), segments, latencySec: deck.latencySec, wallMs, fs };
}

/** schedule の記録から、出力時刻 t に鳴るはずの入力位置（秒）。停止中は null */
export function mapPosition(segments, t) {
  let seg = null;
  for (const s of segments) if (s.output <= t + 1e-12) seg = s;
  if (!seg || !seg.active) return null;
  return seg.input + (t - seg.output) * seg.rate;
}

/** 入力位置 p が鳴るはずの出力時刻（秒） */
export function mapInverse(segments, p) {
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (!s.active) continue;
    const end = i + 1 < segments.length ? segments[i + 1].output : Infinity;
    const t = s.output + (p - s.input) / s.rate;
    if (t >= s.output - 1e-9 && t < end) return t;
  }
  return null;
}
