// 小さな状態の入れ物（get/set/subscribe）。S-0。
// 変更の通知は「まとめて1回」：set() の直後に同期で呼ぶが、batch() の中では最後に1回だけ呼ぶ。
// listener には (いまの状態, 通知の直前の状態) を渡す。状態は不変（immutable）に扱い、更新は新しい値を set する。
export interface Store<S> {
  get(): S;
  /** 値、または 前の状態から次の状態を作る関数。Object.is で同じなら何もしない。 */
  set(next: S | ((prev: S) => S)): void;
  /** 戻り値は購読の解除。 */
  subscribe(listener: (state: S, prev: S) => void): () => void;
  /** fn の中の set() の通知を、終わりに1回へまとめる。入れ子でもよい（最も外側の終わりで1回）。 */
  batch<R>(fn: () => R): R;
}

export function createStore<S>(initial: S): Store<S> {
  let state = initial;
  let notified = initial;          // 最後に listener へ渡した状態（= 次の通知の prev）
  let depth = 0;                   // batch の入れ子の深さ
  let flushing = false;
  const listeners = new Set<(state: S, prev: S) => void>();

  function flush(): void {
    if (flushing || depth > 0) return;   // listener の中の set は、いまの通知が終わってから続けて通知する
    flushing = true;
    try {
      while (!Object.is(state, notified)) {
        const prev = notified;
        const cur = state;
        notified = cur;
        for (const l of [...listeners]) {
          if (!listeners.has(l)) continue;     // 通知の途中で解除されたもの
          try { l(cur, prev); } catch (e) { console.error(e); }   // 1つの失敗で他を止めない
        }
      }
    } finally {
      flushing = false;
    }
  }

  return {
    get: () => state,
    set(next) {
      const v = typeof next === 'function' ? (next as (prev: S) => S)(state) : next;
      if (Object.is(v, state)) return;
      state = v;
      flush();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    batch(fn) {
      depth++;
      try { return fn(); }
      finally { depth--; flush(); }
    },
  };
}
