// 予約区間の時間対応表（純関数）。docs/spikes/keylock.md K2、docs/spikes/latency.md の提案1〜3。
//
// signalsmith-stretch の schedule() が返す区間（いつから output、どの入力位置 input を、どの速度 rate で、鳴っているか active）を
// メインスレッドに写した表。再生位置は inputTime ではなく、この表から計算する。
//
// 表の更新規則（ライブラリの schedule() と同じ。SignalsmithStretch.mjs 87〜126行）：
//   schedule() は、呼ばれた時刻（worklet の currentTime）以降（output >= 呼んだ時刻）の区間を「すべて」取り除いてから、
//   新しい区間を足す。先の時刻への予約を2つ重ねると、1つ目は消える。写しも同じ規則で更新する（applySegment）。
//   音はすでに出力側の遅延（cheaper で 0.09秒）ぶん先まで作られているので、その先の予約を短い間隔で連打すると、表と実際の音がずれる
//   （deck.ts は先の予約を worklet に1つしか置かず、表をライブラリと同じに保つ）。
import type { Sec } from '../types';

/** schedule() が返す区間。output＝出力時刻、input＝その時刻の入力位置（秒） */
export interface Segment { output: Sec; input: Sec; rate: number; active: boolean }
export type TimeMap = readonly Segment[];

export const EMPTY_MAP: TimeMap = Object.freeze([]) as TimeMap;

// 浮動小数の丸め（128サンプル境目の時刻と比べる）を許す
const EPS = 1e-9;

/**
 * 呼んだ時刻 calledAt 以降（output >= calledAt）の区間を取り除いてから seg を足した新しい表を返す（元の表は変えない）。
 * 表は output の昇順に保つ。seg.output 以降の区間も取り除く（過去の時刻を指定しても、順序が崩れないように）。
 */
export function applySegment(map: TimeMap, seg: Segment, calledAt: Sec): TimeMap {
  let n = map.length;
  while (n > 0 && (map[n - 1]!.output >= calledAt - EPS || map[n - 1]!.output >= seg.output - EPS)) n--;
  const next = map.slice(0, n);
  next.push({ output: seg.output, input: seg.input, rate: seg.rate, active: !!seg.active });
  return next;
}

/** t 以前でいちばん新しい区間の添字。なければ -1 */
function indexAt(map: TimeMap, t: Sec): number {
  let lo = 0, hi = map.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (map[mid]!.output <= t + EPS) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}

/** 出力時刻 t に鳴っている区間（t 以前でいちばん新しいもの）。まだ何も予約されていなければ null */
export function segmentAt(map: TimeMap, t: Sec): Segment | null {
  const i = indexAt(map, t);
  return i < 0 ? null : map[i]!;
}

/** 出力時刻 t に鳴っている入力位置（秒）。区間をまたいで計算する。止まっている（active:false）か、予約がなければ null */
export function positionAt(map: TimeMap, t: Sec): Sec | null {
  const s = segmentAt(map, t);
  return s && s.active ? s.input + (t - s.output) * s.rate : null;
}

/** 出力時刻 t の速度。止まっているか、予約がなければ 0 */
export function rateAt(map: TimeMap, t: Sec): number {
  const s = segmentAt(map, t);
  return s && s.active ? s.rate : 0;
}

/**
 * 止まっていても位置を返す版。鳴っていれば positionAt と同じ、止まっていれば止まった位置（停止区間の input）。
 * 一時停止から続きを始めるときの位置に使う。予約がなければ null
 */
export function heldPositionAt(map: TimeMap, t: Sec): Sec | null {
  const s = segmentAt(map, t);
  if (!s) return null;
  return s.active ? s.input + (t - s.output) * s.rate : s.input;
}

/** t より先に始まる区間（まだ来ていない予約）のうち、いちばん後ろのもの。なければ null */
export function pendingAfter(map: TimeMap, t: Sec): Segment | null {
  const last = map[map.length - 1];
  return last && last.output > t + EPS ? last : null;
}

/** 表から、t より先に始まる区間をすべて除いた表（先の予約がなかったことにした表） */
export function withoutPending(map: TimeMap, t: Sec): TimeMap {
  let n = map.length;
  while (n > 0 && map[n - 1]!.output > t + EPS) n--;
  return n === map.length ? map : map.slice(0, n);
}

/** t より前に終わった区間（次の区間が t 以前に始まっている区間）を捨てる。t に鳴っている区間は残す */
export function pruneBefore(map: TimeMap, t: Sec): TimeMap {
  const i = indexAt(map, t);
  return i <= 0 ? map : map.slice(i);
}
