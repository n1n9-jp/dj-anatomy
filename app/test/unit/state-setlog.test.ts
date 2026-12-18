import { describe, expect, it } from 'vitest';
import { createSetLog } from '../../src/state/setlog';

function make(maxPerSecond = 30) {
  let ms = 1000;
  const log = createSetLog({ maxPerSecond, now: () => ms, startedAt: 1_700_000_000_000 });
  return { log, at: (sec: number) => { ms = 1000 + sec * 1000; } };
}

describe('setlog', () => {
  it('開始時刻と、開始からの秒の t', () => {
    const { log, at } = make();
    expect(log.startedAt).toBe(1_700_000_000_000);
    at(2.5);
    expect(log.record({ type: 'play', deck: 'A', value: 12 })).toBe('added');
    expect(log.events()).toEqual([{ t: 2.5, type: 'play', deck: 'A', value: 12 }]);
    expect(log.elapsed()).toBe(2.5);
  });

  it('t を明示できる', () => {
    const { log } = make();
    log.record({ type: 'load', deck: 'B', value: 'x' }, 7);
    expect(log.events()[0].t).toBe(7);
  });

  it('連続操作は値が変わったときだけ記録する', () => {
    const { log, at } = make();
    expect(log.record({ type: 'pitch', deck: 'A', value: 1.01 })).toBe('added');
    at(1);
    expect(log.record({ type: 'pitch', deck: 'A', value: 1.01 })).toBe('skipped');
    expect(log.record({ type: 'pitch', deck: 'A', value: 1.02 })).toBe('added');
    expect(log.events().map((e) => e.value)).toEqual([1.01, 1.02]);
  });

  it('連続でない操作は同じ値でも記録する', () => {
    const { log } = make();
    log.record({ type: 'cue', deck: 'A', value: 1 });
    log.record({ type: 'cue', deck: 'A', value: 1 });
    expect(log.events()).toHaveLength(2);
  });

  it('毎秒30件まで：1msごとに1秒間動かしても、どの1秒窓でも30件以下。最後の値は残る', () => {
    const { log, at } = make(30);
    for (let i = 0; i <= 3000; i++) { at(i / 1000); log.record({ type: 'fader', deck: 'A', value: i / 3000 }); }
    const ev = log.events();
    expect(ev.length).toBeLessThanOrEqual(30 * 3 + 1);
    expect(ev.length).toBeGreaterThan(80);
    for (let i = 0; i + 30 < ev.length; i++) expect(ev[i + 30].t - ev[i].t).toBeGreaterThanOrEqual(1 - 1e-9);
    expect(ev[ev.length - 1].value).toBe(1);        // つまみを離した最後の値
    for (let i = 1; i < ev.length; i++) expect(ev[i].t).toBeGreaterThan(ev[i - 1].t);
  });

  it('間引きは (デッキ, 種類) ごとに独立。EQ は帯域ごと', () => {
    const { log } = make();
    log.record({ type: 'fader', deck: 'A', value: 0.1 });
    log.record({ type: 'fader', deck: 'B', value: 0.2 });
    log.record({ type: 'eq.low', deck: 'A', value: -1 });
    log.record({ type: 'eq.mid', deck: 'A', value: -1 });
    log.record({ type: 'crossfader', value: 0.3 });
    expect(log.events()).toHaveLength(5);
  });

  it('間引きで落とした分は、直前の同種の値を上書きする（時刻は据え置き）', () => {
    const { log, at } = make();
    at(1);    expect(log.record({ type: 'pitch', deck: 'A', value: 1.01 })).toBe('added');
    at(1.01); expect(log.record({ type: 'pitch', deck: 'A', value: 1.02 })).toBe('merged');
    at(1.02); expect(log.record({ type: 'pitch', deck: 'A', value: 1.03 })).toBe('merged');
    expect(log.events()).toEqual([{ t: 1, type: 'pitch', deck: 'A', value: 1.03 }]);
    at(1.04); expect(log.record({ type: 'pitch', deck: 'A', value: 1.04 })).toBe('added');
    expect(log.events()).toHaveLength(2);
    // 上書き後の値と同じなら skipped
    at(1.041); expect(log.record({ type: 'pitch', deck: 'A', value: 1.04 })).toBe('skipped');
  });

  it('間引きの途中に別種のイベントが入っても添字がずれない', () => {
    const { log, at } = make();
    at(1);    log.record({ type: 'fader', deck: 'A', value: 0.5 });
    at(1.005); log.record({ type: 'play', deck: 'A', value: 0 });
    at(1.01); log.record({ type: 'fader', deck: 'A', value: 0.6 });
    expect(log.events().map((e) => [e.type, e.value])).toEqual([['fader', 0.6], ['play', 0]]);
  });

  it('events() は追記専用の同じ配列', () => {
    const { log } = make();
    const a = log.events();
    log.record({ type: 'stop', deck: 'A', value: 1 });
    expect(log.events()).toBe(a);
    expect(a).toHaveLength(1);
  });

  it('数値の引数でも作れる（既定の now/startedAt）', () => {
    const log = createSetLog(10);
    expect(log.startedAt).toBeGreaterThan(0);
    expect(() => createSetLog(0)).toThrow();
  });
});
