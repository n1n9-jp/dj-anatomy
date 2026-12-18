// 小さな状態の入れ物（get/set/subscribe）。S-0 が実装する。形は仮（S-0 が決めてよい）。
export interface Store<S> {
  get(): S;
  set(next: S | ((prev: S) => S)): void;
  subscribe(listener: (state: S, prev: S) => void): () => void;
}

export function createStore<S>(initial: S): Store<S> {
  void initial;
  throw new Error('todo');
}
