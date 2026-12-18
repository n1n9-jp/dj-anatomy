// Set.events の記録（design.md 4.2）。S-0。
// - t は セット開始からの秒。セットの開始時刻 startedAt（epoch ms）は作ったときに決まる。
// - 連続操作（ピッチ、EQ、フェーダー、クロスフェーダー）は、値が変わったときだけ、(デッキ, 種類) ごとに毎秒 maxPerSecond 件まで。
//   間引きで落とすときは捨てず、直前に記録した同じ (デッキ, 種類) の値を上書きする（時刻は据え置き）。
//   つまり、つまみを離した最後の値は必ず events に残り、タイマーも要らない。
// - それ以外（読み込み、再生・停止、CUE、ナッジ、キーロック、ピッチ幅、EQの種類）は全部記録する。
// - events() が返す配列は追記専用で、同じ配列をずっと返す（AppState.set.events と共有する）。
import type { DeckId, Sec, SetEvent } from '../types';

export type SetEventInput = Omit<SetEvent, 't'>;
/** added＝追記した／merged＝直前の同種の値を上書きした／skipped＝値が変わっていないので何もしなかった */
export type RecordResult = 'added' | 'merged' | 'skipped';

export interface SetLog {
  /** セットの開始時刻（epoch ms） */
  readonly startedAt: number;
  /** 記録する。t を省くと now() から決める。 */
  record(ev: SetEventInput, t?: Sec): RecordResult;
  /** 追記専用。同じ配列を返す。 */
  events(): SetEvent[];
  /** セット開始からの秒 */
  elapsed(): Sec;
}

export interface SetLogOptions {
  maxPerSecond?: number;                 // 既定 30
  now?: () => number;                    // 単調増加の ms（既定 performance.now）。テストで差し替える
  startedAt?: number;                    // セットの開始時刻 epoch ms（既定 Date.now()）
  isContinuous?: (type: string) => boolean;
}

/** 連続操作の種類。EQ は帯域ごとに 'eq.low' | 'eq.mid' | 'eq.high'。 */
export function isContinuousType(type: string): boolean {
  return type === 'pitch' || type === 'fader' || type === 'crossfader' || type.startsWith('eq.');
}

export function createSetLog(maxPerSecond: number | SetLogOptions = 30): SetLog {
  const opts: SetLogOptions = typeof maxPerSecond === 'number' ? { maxPerSecond } : maxPerSecond;
  const rate = opts.maxPerSecond ?? 30;
  if (!(rate > 0)) throw new Error('maxPerSecond must be > 0');
  const minInterval = 1 / rate;
  const now = opts.now ?? (() => performance.now());
  const startedAt = opts.startedAt ?? Date.now();
  const isContinuous = opts.isContinuous ?? isContinuousType;
  const origin = now();
  const list: SetEvent[] = [];
  // 連続操作ごとの「直近に記録したイベントの添字」と「最新の値」
  const last = new Map<string, { index: number; value: SetEvent['value'] }>();

  const keyOf = (type: string, deck: DeckId | undefined) => `${type}|${deck ?? ''}`;
  const elapsed = (): Sec => (now() - origin) / 1000;

  return {
    startedAt,
    elapsed,
    events: () => list,
    record(ev, tIn) {
      const t = tIn ?? elapsed();
      if (!isContinuous(ev.type)) {
        list.push({ t, ...ev });
        return 'added';
      }
      const key = keyOf(ev.type, ev.deck);
      const prev = last.get(key);
      if (prev && prev.value === ev.value) return 'skipped';
      if (prev && t - list[prev.index].t < minInterval - 1e-9) {
        list[prev.index] = { ...list[prev.index], value: ev.value };   // 時刻は据え置き、値だけ最新に
        prev.value = ev.value;
        return 'merged';
      }
      list.push({ t, ...ev });
      last.set(key, { index: list.length - 1, value: ev.value });
      return 'added';
    },
  };
}
