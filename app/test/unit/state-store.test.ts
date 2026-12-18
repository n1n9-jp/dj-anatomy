import { describe, expect, it, vi } from 'vitest';
import { createStore } from '../../src/state/store';

describe('store', () => {
  it('get/set（値と関数）と subscribe の (state, prev)', () => {
    const s = createStore({ n: 1 });
    const fn = vi.fn();
    s.subscribe(fn);
    s.set({ n: 2 });
    s.set((p) => ({ n: p.n + 1 }));
    expect(s.get()).toEqual({ n: 3 });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenNthCalledWith(1, { n: 2 }, { n: 1 });
    expect(fn).toHaveBeenNthCalledWith(2, { n: 3 }, { n: 2 });
  });

  it('同じ参照を set しても通知しない', () => {
    const init = { n: 1 };
    const s = createStore(init);
    const fn = vi.fn();
    s.subscribe(fn);
    s.set(init);
    s.set((p) => p);
    expect(fn).not.toHaveBeenCalled();
  });

  it('batch の中の複数の set は通知1回、prev は batch 前の状態', () => {
    const s = createStore({ n: 0 });
    const fn = vi.fn();
    s.subscribe(fn);
    const r = s.batch(() => {
      s.set({ n: 1 }); s.set({ n: 2 });
      s.batch(() => s.set({ n: 3 }));   // 入れ子でも外側の終わりで1回
      expect(fn).not.toHaveBeenCalled();
      expect(s.get().n).toBe(3);        // get は常に最新
      return 'ok';
    });
    expect(r).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ n: 3 }, { n: 0 });
  });

  it('batch の中で元の参照に戻れば通知しない', () => {
    const init = { n: 0 };
    const s = createStore(init);
    const fn = vi.fn();
    s.subscribe(fn);
    s.batch(() => { s.set({ n: 1 }); s.set(init); });
    expect(fn).not.toHaveBeenCalled();
  });

  it('batch の中で例外が出ても通知は出し、深さは戻る', () => {
    const s = createStore({ n: 0 });
    const fn = vi.fn();
    s.subscribe(fn);
    expect(() => s.batch(() => { s.set({ n: 1 }); throw new Error('x'); })).toThrow('x');
    expect(fn).toHaveBeenCalledTimes(1);
    s.set({ n: 2 });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('解除。通知の途中で解除されたものは呼ばれない', () => {
    const s = createStore({ n: 0 });
    const calls: string[] = [];
    let offB = () => {};
    s.subscribe(() => { calls.push('a'); offB(); });
    offB = s.subscribe(() => calls.push('b'));
    s.set({ n: 1 });
    expect(calls).toEqual(['a']);
    const off = s.subscribe(() => calls.push('c'));
    off();
    s.set({ n: 2 });
    expect(calls).toEqual(['a', 'a']);
  });

  it('listener の中の set は、いまの通知が終わってから続けて通知する', () => {
    const s = createStore({ n: 0 });
    const seen: number[] = [];
    s.subscribe((st) => { if (st.n === 1) s.set({ n: 2 }); });
    s.subscribe((st) => seen.push(st.n));
    s.set({ n: 1 });
    expect(seen).toEqual([1, 2]);
    expect(s.get().n).toBe(2);
  });

  it('listener が例外を投げても他の listener は呼ばれる', () => {
    const s = createStore({ n: 0 });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fn = vi.fn();
    s.subscribe(() => { throw new Error('boom'); });
    s.subscribe(fn);
    s.set({ n: 1 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
});
