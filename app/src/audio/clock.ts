// AudioContext の生成・resume、outputNow()（getOutputTimestamp の外挿）。
// 設計：docs/design.md 5.1、docs/spikes/latency.md「S2 の表示の時刻」。
import type { Clock, Sec } from '../types';

/** Clock に、ユーザー操作のあとで呼ぶ resume() を足したもの（createClock の戻り値） */
export interface ClockWithResume extends Clock {
  /** AudioContext を running にする。ユーザー操作の中で呼ぶ（それ以外では保留されうる） */
  resume(): Promise<void>;
}

/**
 * 48kHz、latencyHint:'interactive' の AudioContext を作り、Clock にして返す。
 * 最初のユーザー操作（ドロップ、クリック、キー）の中で呼ぶこと。操作の外で作られて suspended のままなら、
 * 次のユーザー操作（pointerdown／keydown／touchend）で自動的に resume する。
 */
export function createClock(): ClockWithResume {
  const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
  const resume = () => (ctx.state === 'running' ? Promise.resolve() : ctx.resume());
  resume().catch(() => { /* ユーザー操作の前は保留や拒否になりうる。下の armResume で再試行する */ });
  armResume(ctx);
  return Object.assign(clockOf(ctx), { resume });
}

/**
 * 既存の BaseAudioContext から Clock を作る。テスト用（OfflineAudioContext は getOutputTimestamp を持たないので
 * outputNow() は currentTime になる）。型は Clock（ctx: AudioContext）に合わせて偽っているので、
 * 本番では createClock() を使う。
 */
export function clockOf(ctx: BaseAudioContext): Clock {
  let last = 0;
  return {
    ctx: ctx as AudioContext,
    outputNow(): Sec {
      // 単調に進める（getOutputTimestamp の更新の継ぎ目で、表示が逆戻りしないように）
      last = Math.max(last, outputTimeOf(ctx));
      return last;
    },
  };
}

/**
 * いまスピーカーから出ている音の時刻（AudioContext の秒）。
 * getOutputTimestamp() の contextTime を performance.now() で現在まで外挿する。
 * currentTime はそれより出力側の遅延ぶん（この環境の測定で平均36ms）先に進んでいる。
 */
export function outputTimeOf(ctx: BaseAudioContext): Sec {
  const cur = ctx.currentTime;
  if (!('getOutputTimestamp' in ctx)) return cur;
  const actx = ctx as AudioContext;
  // 止まっているあいだは時刻が進まない（外挿しない）
  if (actx.state !== 'running') return cur;
  const ts = actx.getOutputTimestamp();
  if (!ts.contextTime && !ts.performanceTime) {
    // 再生を始めた直後は、まだタイムスタンプがない
    return Math.max(0, cur - (actx.baseLatency || 0) - (actx.outputLatency || 0));
  }
  const t = (ts.contextTime ?? 0) + (performance.now() - (ts.performanceTime ?? 0)) / 1000;
  // 出力は currentTime より後ろにしかならない
  return Math.max(0, Math.min(t, cur));
}

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

function armResume(ctx: AudioContext): void {
  if (typeof document === 'undefined' || ctx.state === 'running') return;
  const off = () => GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true));
  const onGesture = () => {
    ctx.resume().then(() => { if (ctx.state === 'running') off(); }, () => { /* 次の操作でもう一度 */ });
  };
  GESTURES.forEach((g) => document.addEventListener(g, onGesture, true));
  ctx.addEventListener('statechange', () => { if (ctx.state === 'running') off(); });
}
