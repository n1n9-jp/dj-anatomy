import { describe, expect, it } from 'vitest';
import type { Grid, MikTags } from '../../src/types';
import { barLines, beatLengthAt, beatPhase, cue1Of, gridFromMik, timeOfBeat, viewBarLines } from '../../src/track/grid';

// ---- 補助 ----
function tags(p: Partial<MikTags>): MikTags {
  return { tempo: null, beats: null, cues: [], key: null, energy: null, raw: {}, ...p };
}
/** start から step 秒おきに n 個 */
function line(start: number, step: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => start + i * step);
}
/** 区間ごとに間隔が変わる一覧（intervals の各値を count 回ずつ） */
function variable(start: number, parts: [step: number, count: number][]): number[] {
  const out = [start];
  for (const [step, count] of parts) for (let i = 0; i < count; i++) out.push(out[out.length - 1]! + step);
  return out;
}
const cue = (name: string, sec: number) => ({ name, timeMs: sec * 1000 });
function grid(p: Partial<Omit<Grid, 'beats'>> & { beats: number[] }): Grid {
  return { source: 'manual', bpm: 120, constant: true, downbeatIndex: 0, halvedFrom8th: false, cueOffBeat: false, ...p, beats: Float64Array.from(p.beats) };
}
function must(t: MikTags): Grid {
  const g = gridFromMik(t);
  if (!g) throw new Error('grid is null');
  return g;
}

describe('gridFromMik：基本', () => {
  it('間隔一定の一覧：bpm は一覧の間隔から、constant、downbeatIndex は Cue 1 に最も近い拍', () => {
    const beats = line(0.227, 60 / 146.997, 173);
    const g = must(tags({ tempo: 146.997, beats, cues: [cue('Cue 1', 0.227 + 8 * (60 / 146.997))] }));
    expect(g.source).toBe('mik');
    expect(g.bpm).toBeCloseTo(146.997, 6);
    expect(g.constant).toBe(true);
    expect(g.halvedFrom8th).toBe(false);
    expect(g.cueOffBeat).toBe(false);
    expect(g.beats.length).toBe(173);
    expect(g.downbeatIndex).toBe(8);
    // 拍の位置は beats そのまま（当てはめ直さない）
    for (let i = 0; i < beats.length; i++) expect(g.beats[i]).toBe(beats[i]);
  });

  it('浮動小数の誤差（1e-11 秒）程度のばらつきは constant', () => {
    const beats = line(0.2, 0.5, 100).map((x, i) => x + (i % 2 ? 1e-11 : -1e-11));
    expect(must(tags({ tempo: 120, beats })).constant).toBe(true);
  });

  it('tempo と一覧が食い違っても bpm は一覧の間隔から（倍でないとき）', () => {
    const g = must(tags({ tempo: 100, beats: line(0, 0.5, 20) }));
    expect(g.bpm).toBeCloseTo(120, 9);
    expect(g.halvedFrom8th).toBe(false);
  });

  it('tempo が null でも拍の一覧があれば作れる（間引きはしない）', () => {
    const g = must(tags({ tempo: null, beats: line(1, 0.4, 10) }));
    expect(g.bpm).toBeCloseTo(150, 9);
    expect(g.halvedFrom8th).toBe(false);
    expect(g.downbeatIndex).toBe(0);
  });

  it('拍の一覧がない／1個以下なら null', () => {
    expect(gridFromMik(tags({}))).toBeNull();
    expect(gridFromMik(tags({ tempo: 120 }))).toBeNull();
    expect(gridFromMik(tags({ tempo: 120, beats: [] }))).toBeNull();
    expect(gridFromMik(tags({ tempo: 120, beats: [1] }))).toBeNull();
  });

  it('Cue がなければ downbeatIndex は 0、cueOffBeat は false', () => {
    const g = must(tags({ tempo: 120, beats: line(0.3, 0.5, 10) }));
    expect(g.downbeatIndex).toBe(0);
    expect(g.cueOffBeat).toBe(false);
  });

  it('Cue 1 は名前で選ぶ（配列の順によらない）', () => {
    const beats = line(0, 0.5, 40);
    const g = must(tags({ tempo: 120, beats, cues: [cue('Cue 3', 10), cue('Cue 1', 4), cue('Cue 2', 6)] }));
    expect(g.downbeatIndex).toBe(8);
  });

  it('「Cue 1」という名前がなければ配列の先頭を使う', () => {
    const beats = line(0, 0.5, 40);
    const g = must(tags({ tempo: 120, beats, cues: [cue('Intro', 3), cue('Drop', 9)] }));
    expect(g.downbeatIndex).toBe(6);
  });

  it('downbeatIndex は最寄りの拍（拍の間にあるキューは近い側）。キューは拍に吸着させず beats は変えない', () => {
    const beats = line(0, 0.5, 40);
    const near = must(tags({ tempo: 120, beats, cues: [cue('Cue 1', 2.2)] })); // 4拍目(2.0) と 5拍目(2.5) の間、2.0 に近い
    expect(near.downbeatIndex).toBe(4);
    const far = must(tags({ tempo: 120, beats, cues: [cue('Cue 1', 2.3)] }));  // 2.5 に近い
    expect(far.downbeatIndex).toBe(5);
    for (let i = 0; i < beats.length; i++) expect(far.beats[i]).toBe(beats[i]);
  });

  it('入力の beats を壊さない・順序が乱れていても昇順にして持つ', () => {
    const beats = [1.5, 0.5, 1.0, 0, 2.0];
    const g = must(tags({ tempo: 120, beats }));
    expect(Array.from(g.beats)).toEqual([0, 0.5, 1.0, 1.5, 2.0]);
    expect(beats).toEqual([1.5, 0.5, 1.0, 0, 2.0]);
  });
});

describe('gridFromMik：8分音符の一覧（tempo の2倍）', () => {
  // I love U in Me に相当：tempo 86.04、一覧は 172.08（強い側は奇数番目、Cue 1 = beats[1]）
  const step = 60 / 172.08;
  const all = line(0.226, step, 100);

  it('奇数側：Cue 1 が奇数番目なら奇数番目だけを使う。bpm は tempo、halvedFrom8th', () => {
    const g = must(tags({ tempo: 86.04, beats: all, cues: [cue('Cue 1', all[1]!), cue('Cue 2', all[97]!)] }));
    expect(g.halvedFrom8th).toBe(true);
    expect(g.bpm).toBe(86.04);
    expect(g.beats.length).toBe(50);
    expect(g.beats[0]).toBe(all[1]);
    expect(g.beats[1]).toBe(all[3]);
    expect(g.beats[49]).toBe(all[99]);
    expect(g.downbeatIndex).toBe(0);
    expect(g.constant).toBe(true);
    expect(g.cueOffBeat).toBe(false);
  });

  it('奇数側：Cue 1 が奇数番目の途中（all[9]）なら downbeatIndex は間引き後の添字', () => {
    const g = must(tags({ tempo: 86.04, beats: all, cues: [cue('Cue 1', all[9]!)] }));
    expect(g.beats[0]).toBe(all[1]);
    expect(g.downbeatIndex).toBe(4); // all[9] = 間引き後の 4 番目
  });

  it('偶数側：Cue 1 が偶数番目なら偶数番目だけを使う（tina に相当）', () => {
    const g = must(tags({ tempo: 86.04, beats: all, cues: [cue('Cue 1', all[0]!), cue('Cue 2', all[176 % 100]!)] }));
    expect(g.halvedFrom8th).toBe(true);
    expect(g.beats.length).toBe(50);
    expect(g.beats[0]).toBe(all[0]);
    expect(g.beats[1]).toBe(all[2]);
    expect(g.downbeatIndex).toBe(0);
    const g2 = must(tags({ tempo: 86.04, beats: all, cues: [cue('Cue 1', all[10]!)] }));
    expect(g2.beats[0]).toBe(all[0]);
    expect(g2.downbeatIndex).toBe(5);
  });

  it('Cue がなければ偶数側', () => {
    const g = must(tags({ tempo: 86.04, beats: all }));
    expect(g.halvedFrom8th).toBe(true);
    expect(g.beats[0]).toBe(all[0]);
    expect(g.downbeatIndex).toBe(0);
  });

  it('Cue 1 が拍の間にあるときは近い拍の側（all[5] より少し all[4] 寄り → 偶数側）', () => {
    const g = must(tags({ tempo: 86.04, beats: all, cues: [cue('Cue 1', all[4]! + 0.4 * step)] }));
    expect(g.beats[0]).toBe(all[0]);
  });

  it('使わない側にあるキューは「拍の上にない」（半拍ずれ）として cueOffBeat', () => {
    const g = must(tags({ tempo: 86.04, beats: all, cues: [cue('Cue 1', all[1]!), cue('Cue 2', all[6]!)] }));
    expect(g.beats[0]).toBe(all[1]);
    expect(g.cueOffBeat).toBe(true);
  });

  it('許容：ちょうど2倍（差 0.1% 以内）なら間引く。それより外れたら間引かない', () => {
    const mk = (ratio: number) => must(tags({ tempo: 120, beats: line(0, 60 / (240 * ratio), 40) }));
    expect(mk(1.0).halvedFrom8th).toBe(true);
    expect(mk(1.0005).halvedFrom8th).toBe(true);
    expect(mk(0.9995).halvedFrom8th).toBe(true);
    expect(mk(1.02).halvedFrom8th).toBe(false);
    expect(mk(0.98).halvedFrom8th).toBe(false);
    expect(mk(1.1).halvedFrom8th).toBe(false);
    expect(mk(0.9).halvedFrom8th).toBe(false);
    // tempo と等しい（4分音符の一覧）は間引かない
    expect(must(tags({ tempo: 120, beats: line(0, 0.5, 40) })).halvedFrom8th).toBe(false);
  });

  it('許容内でわずかに外れる倍でも bpm は tempo、間引き後の拍の位置は元の拍そのまま', () => {
    const beats = line(0, 60 / (240 * 1.0005), 40);
    const g = must(tags({ tempo: 120, beats }));
    expect(g.bpm).toBe(120);
    for (let i = 0; i < g.beats.length; i++) expect(g.beats[i]).toBe(beats[2 * i]);
  });
});

describe('gridFromMik：負の拍、可変の一覧、constant', () => {
  it('負の時刻の拍はそのまま持つ（lovewemake の −0.003 秒）', () => {
    const beats = line(-0.003, 60 / 120.284, 50);
    const g = must(tags({ tempo: 120.284, beats, cues: [cue('Cue 1', -0.003)] }));
    expect(g.beats[0]).toBe(-0.003);
    expect(g.downbeatIndex).toBe(0);
    expect(g.cueOffBeat).toBe(false);
  });

  it('複数の負の拍もそのまま。Cue 1 が負でも最寄りの拍を選ぶ', () => {
    const beats = line(-1.0, 0.5, 20); // -1.0, -0.5, 0, 0.5 …
    const g = must(tags({ tempo: 120, beats, cues: [cue('Cue 1', -0.5)] }));
    expect(g.beats[0]).toBe(-1.0);
    expect(g.downbeatIndex).toBe(1);
  });

  it('テンポが変わる一覧（メドレー）は constant: false。bpm は一覧の間隔の中央値から（tempo は使わない）', () => {
    // 97 → 122 → 160 BPM
    const beats = variable(0.139, [[60 / 97, 30], [60 / 122, 100], [60 / 160, 50]]);
    const g = must(tags({ tempo: 160.45, beats }));
    expect(g.constant).toBe(false);
    expect(g.halvedFrom8th).toBe(false);
    expect(g.bpm).toBeCloseTo(122, 6); // 中央値の間隔は 122 BPM の区間
  });

  it('可変でも、キューが tempo の固定グリッドの上にあって一覧の拍から離れていれば cueOffBeat', () => {
    const beats = variable(0.139, [[60 / 97, 30], [60 / 122, 60], [60 / 160, 90]]);
    const near = must(tags({ tempo: 160.45, beats, cues: [cue('Cue 1', beats[10]!)] }));
    expect(near.cueOffBeat).toBe(false);
    const off = must(tags({ tempo: 160.45, beats, cues: [cue('Cue 1', beats[0]!), cue('Cue 2', beats[50]! + 0.2)] }));
    expect(off.cueOffBeat).toBe(true);
  });

  it('constant は間隔のばらつきで判定：0.1% 程度は constant、1% 以上は constant でない', () => {
    const mk = (jitterRel: number) =>
      tags({ tempo: 120, beats: line(0, 0.5, 60).map((x, i) => x + (i % 2 ? 0.5 * jitterRel : 0)) });
    // i%2 で交互にずらすと隣の間隔が ±jitterRel*0.5 変わる
    expect(must(mk(0)).constant).toBe(true);
    expect(must(mk(0.0005)).constant).toBe(true);
    expect(must(mk(0.01)).constant).toBe(false);
    expect(must(mk(0.05)).constant).toBe(false);
  });
});

describe('gridFromMik：cueOffBeat（10ms）', () => {
  const beats = line(0, 0.5, 40);
  const mk = (...cues: ReturnType<typeof cue>[]) => must(tags({ tempo: 120, beats, cues }));

  it('拍の上、9ms 以内は false', () => {
    expect(mk(cue('Cue 1', 2.0)).cueOffBeat).toBe(false);
    expect(mk(cue('Cue 1', 2.0), cue('Cue 2', 4.009)).cueOffBeat).toBe(false);
    expect(mk(cue('Cue 1', 2.0), cue('Cue 2', 3.991)).cueOffBeat).toBe(false);
  });
  it('11ms 離れたキューがあれば true（Cue 1 以外でも）。前後どちらでも', () => {
    expect(mk(cue('Cue 1', 2.0), cue('Cue 2', 4.011)).cueOffBeat).toBe(true);
    expect(mk(cue('Cue 1', 2.0), cue('Cue 2', 3.989)).cueOffBeat).toBe(true);
    expect(mk(cue('Cue 1', 2.011)).cueOffBeat).toBe(true);
  });
  it('半拍ずれたキューも true', () => {
    expect(mk(cue('Cue 1', 2.25)).cueOffBeat).toBe(true);
  });
  it('キューは拍に吸着させない：beats は変わらず、downbeatIndex は最寄りの拍', () => {
    const g = mk(cue('Cue 1', 2.011));
    expect(g.downbeatIndex).toBe(4);
    expect(Array.from(g.beats)).toEqual(beats);
  });
  it('一覧の端より外のキューは外挿した拍と比べる（拍の上なら false、外れていれば true）', () => {
    const g = must(tags({ tempo: 120, beats: line(2, 0.5, 20), cues: [cue('Cue 1', 1.0)] })); // 外挿した拍の上
    expect(g.cueOffBeat).toBe(false);
    const g2 = must(tags({ tempo: 120, beats: line(2, 0.5, 20), cues: [cue('Cue 1', 1.03)] }));
    expect(g2.cueOffBeat).toBe(true);
  });
});

describe('timeOfBeat', () => {
  const g = grid({ beats: line(1, 0.5, 11) }); // 1.0 … 6.0

  it('範囲内の整数は beats そのまま', () => {
    expect(timeOfBeat(g, 0)).toBe(1);
    expect(timeOfBeat(g, 4)).toBe(3);
    expect(timeOfBeat(g, 10)).toBe(6);
  });
  it('小数は拍の間を線形補間', () => {
    expect(timeOfBeat(g, 0.5)).toBeCloseTo(1.25, 12);
    expect(timeOfBeat(g, 9.25)).toBeCloseTo(5.625, 12);
  });
  it('一覧の外は端の間隔で外挿（負の添字、最後より後）', () => {
    expect(timeOfBeat(g, -1)).toBeCloseTo(0.5, 12);
    expect(timeOfBeat(g, -2)).toBeCloseTo(0, 12);
    expect(timeOfBeat(g, -3.5)).toBeCloseTo(-0.75, 12); // 負の時刻にもなる
    expect(timeOfBeat(g, 11)).toBeCloseTo(6.5, 12);
    expect(timeOfBeat(g, 20)).toBeCloseTo(11, 12);
  });
  it('可変の一覧：範囲内は補間、外は端の数拍の中央値で外挿（端の1拍が外れ値でも影響しない）', () => {
    // 先頭の間隔だけ 0.9（外れ値）、あとの先頭側は 0.5。末尾側は 0.4×… 最後の1つだけ 0.1（外れ値）
    const beats = [0, 0.9, 1.4, 1.9, 2.4, 2.9, 3.3, 3.7, 4.1, 4.5, 4.6];
    const v = grid({ beats, constant: false });
    // 先頭4間隔 [0.9, 0.5, 0.5, 0.5] の中央値 0.5
    expect(timeOfBeat(v, -2)).toBeCloseTo(-1.0, 12);
    // 末尾4間隔 [0.1, 0.4, 0.4, 0.4] の中央値 0.4
    expect(timeOfBeat(v, 12)).toBeCloseTo(4.6 + 0.4 * 2, 12);
    expect(timeOfBeat(v, 0.5)).toBeCloseTo(0.45, 12);
    expect(timeOfBeat(v, 5.5)).toBeCloseTo(3.1, 12);
  });
  it('負の拍を含む一覧：添字は負の拍も数える', () => {
    const n = grid({ beats: line(-0.25, 0.5, 6) });
    expect(timeOfBeat(n, 0)).toBe(-0.25);
    expect(timeOfBeat(n, 1)).toBe(0.25);
    expect(timeOfBeat(n, -1)).toBeCloseTo(-0.75, 12);
  });
  it('拍が 0 個・1 個の Grid は bpm で外挿', () => {
    expect(timeOfBeat(grid({ beats: [], bpm: 120 }), 4)).toBeCloseTo(2, 12);
    expect(timeOfBeat(grid({ beats: [1], bpm: 120 }), 2)).toBeCloseTo(2, 12);
  });
});

describe('beatPhase', () => {
  const g = grid({ beats: line(1, 0.5, 11) });

  it('拍の頭で整数、拍の間で小数', () => {
    expect(beatPhase(g, 1)).toBe(0);
    expect(beatPhase(g, 3)).toBe(4);
    expect(beatPhase(g, 6)).toBe(10);
    expect(beatPhase(g, 1.25)).toBeCloseTo(0.5, 12);
    expect(beatPhase(g, 1.125)).toBeCloseTo(0.25, 12);
  });
  it('一覧の外は外挿（前は負、後ろは最後の添字より大きい）', () => {
    expect(beatPhase(g, 0.5)).toBeCloseTo(-1, 12);
    expect(beatPhase(g, 0)).toBeCloseTo(-2, 12);
    expect(beatPhase(g, -1)).toBeCloseTo(-4, 12);
    expect(beatPhase(g, 6.5)).toBeCloseTo(11, 12);
    expect(beatPhase(g, 10)).toBeCloseTo(18, 12);
  });
  it('timeOfBeat の逆（一覧の中・外、可変の一覧）', () => {
    const v = grid({ beats: variable(-0.003, [[0.6, 10], [0.5, 10], [0.4, 10], [0.3, 10]]), constant: false });
    for (const k of [-7.3, -1, -0.25, 0, 0.5, 3.75, 10, 15.5, 29.9, 30, 31, 40.6]) {
      expect(beatPhase(v, timeOfBeat(v, k))).toBeCloseTo(k, 9);
    }
  });
  it('可変の一覧：拍の間は線形補間（区間の中央で 0.5）', () => {
    const v = grid({ beats: [0, 1, 1.5, 1.75], constant: false });
    expect(beatPhase(v, 0.5)).toBeCloseTo(0.5, 12);
    expect(beatPhase(v, 1.25)).toBeCloseTo(1.5, 12);
    expect(beatPhase(v, 1.625)).toBeCloseTo(2.5, 12);
  });
  it('負の拍：最初の拍が負でも時刻 0 での位相が正しい', () => {
    const n = grid({ beats: line(-0.25, 0.5, 6) });
    expect(beatPhase(n, 0)).toBeCloseTo(0.5, 12);
    expect(beatPhase(n, -0.25)).toBe(0);
  });
  it('拍が 0 個・1 個の Grid は bpm から', () => {
    expect(beatPhase(grid({ beats: [], bpm: 120 }), 2)).toBeCloseTo(4, 12);
    expect(beatPhase(grid({ beats: [1], bpm: 120 }), 2)).toBeCloseTo(2, 12);
  });
});

describe('beatLengthAt', () => {
  it('固定の一覧：どこでも 1 拍の長さ（一覧の外も）', () => {
    const g = grid({ beats: line(1, 0.5, 11) });
    expect(beatLengthAt(g, 3.2)).toBeCloseTo(0.5, 12);
    expect(beatLengthAt(g, -10)).toBeCloseTo(0.5, 12);
    expect(beatLengthAt(g, 100)).toBeCloseTo(0.5, 12);
  });
  it('可変の一覧：位置を含む拍の間隔。拍の頭ちょうどは、そこから始まる拍', () => {
    const v = grid({ beats: [0, 1, 1.5, 1.75, 2.0], constant: false });
    expect(beatLengthAt(v, 0.3)).toBeCloseTo(1, 12);
    expect(beatLengthAt(v, 1)).toBeCloseTo(0.5, 12);
    expect(beatLengthAt(v, 1.4)).toBeCloseTo(0.5, 12);
    expect(beatLengthAt(v, 1.6)).toBeCloseTo(0.25, 12);
    expect(beatLengthAt(v, 1.9)).toBeCloseTo(0.25, 12);
  });
  it('可変の一覧の外：端の数拍の中央値', () => {
    const v = grid({ beats: [0, 0.9, 1.4, 1.9, 2.4, 2.9, 3.3, 3.7, 4.1, 4.5, 4.6], constant: false });
    expect(beatLengthAt(v, -5)).toBeCloseTo(0.5, 12);
    expect(beatLengthAt(v, 4.6)).toBeCloseTo(0.4, 12);
    expect(beatLengthAt(v, 9)).toBeCloseTo(0.4, 12);
  });
  it('拍が 0 個・1 個の Grid は bpm から', () => {
    expect(beatLengthAt(grid({ beats: [], bpm: 120 }), 1)).toBeCloseTo(0.5, 12);
    expect(beatLengthAt(grid({ beats: [1], bpm: 120 }), 1)).toBeCloseTo(0.5, 12);
  });
});

describe('barLines', () => {
  // 0.5 秒おき（120 BPM）の 200 拍（0〜99.5 秒）。1小節 = 2 秒
  const base = { beats: line(0, 0.5, 200) };

  it('level 1：downbeat 基準で 4 拍ごと。bar は downbeatIndex の小節が 0', () => {
    const g = grid({ ...base, downbeatIndex: 2 }); // 1.0 秒が bar 0
    const ls = barLines(g, 0, 9, 1);
    expect(ls.map((l) => l.bar)).toEqual([0, 1, 2, 3, 4]);
    expect(ls.map((l) => l.sec)).toEqual([1, 3, 5, 7, 9]);
    // downbeat より前の小節は負の bar（時刻 0 未満も含めて返す）
    expect(barLines(g, -3, 1, 1).map((l) => [l.bar, l.sec])).toEqual([[-2, -3], [-1, -1], [0, 1]]);
  });

  it('範囲の両端を含み、範囲外は含まない', () => {
    const g = grid({ ...base, downbeatIndex: 0 });
    expect(barLines(g, 2, 6, 1).map((l) => l.sec)).toEqual([2, 4, 6]);
    expect(barLines(g, 2.001, 5.999, 1).map((l) => l.sec)).toEqual([4]);
    expect(barLines(g, 3, 3.5, 1)).toEqual([]);
    expect(barLines(g, 6, 2, 1)).toEqual([]);
  });

  it('level 8／16／32：bar % level === 0 の線だけ。負の bar（downbeat より前）も同じ規則', () => {
    const g = grid({ ...base, downbeatIndex: 4 }); // 2.0 秒が bar 0、1小節 2 秒
    const l8 = barLines(g, 0, 99, 8);
    expect(l8.map((l) => l.bar)).toEqual([0, 8, 16, 24, 32, 40, 48]);
    expect(l8.map((l) => l.sec)).toEqual(l8.map((l) => 2 + l.bar * 2));
    const l16 = barLines(g, 0, 99, 16);
    expect(l16.map((l) => l.bar)).toEqual([0, 16, 32, 48]);
    const l32 = barLines(g, 0, 99, 32);
    expect(l32.map((l) => l.bar)).toEqual([0, 32]);
    expect(l32.map((l) => l.sec)).toEqual([2, 66]);
    // downbeat より前（外挿）：bar -8 は 2 - 16 = -14 秒
    const neg = barLines(g, -40, 5, 8);
    expect(neg.map((l) => l.bar)).toEqual([-16, -8, 0]);
    expect(neg.map((l) => l.sec)).toEqual([-30, -14, 2]);
    expect(Object.is(neg[2]!.bar, -0)).toBe(false);
    // level 1 の線の部分集合になっている
    const all = barLines(g, 0, 99, 1).map((l) => l.bar);
    for (const l of l16) expect(all).toContain(l.bar);
  });

  it('level の基準は downbeat：downbeatIndex が 0 でないとき 8 小節目の位置が変わる', () => {
    const a = barLines(grid({ ...base, downbeatIndex: 0 }), 0, 99, 8).map((l) => l.sec);
    const b = barLines(grid({ ...base, downbeatIndex: 8 }), 0, 99, 8).map((l) => l.sec);
    expect(a[0]).toBe(0);
    expect(a[1]).toBe(16);
    expect(b[0]).toBe(4); // 8 拍目 = 4 秒が bar 0
    expect(b[1]).toBe(20);
  });

  it('一覧の外（前後）も外挿して線を返す', () => {
    const g = grid({ beats: line(10, 0.5, 20), downbeatIndex: 0 }); // 10〜19.5 秒
    const ls = barLines(g, 0, 40, 1);
    expect(ls.map((l) => l.sec)).toEqual(line(0, 2, 21));
    expect(ls[0]!.bar).toBe(-5);
    expect(ls[5]!.bar).toBe(0);
    expect(ls[20]!.bar).toBe(15);
  });

  it('負の時刻の拍：時刻 0 の前の線も、負の秒のまま返す', () => {
    const g = grid({ beats: line(-0.5, 0.5, 40), downbeatIndex: 1 }); // 0 秒が bar 0
    const ls = barLines(g, -3, 5, 1);
    expect(ls.map((l) => l.sec)).toEqual([-2, 0, 2, 4]);
    expect(ls.map((l) => l.bar)).toEqual([-1, 0, 1, 2]);
  });

  it('可変の一覧：線は拍の位置（beats）の上にある。間隔が変わると小節の長さも変わる', () => {
    const beats = variable(0, [[0.5, 16], [0.25, 16]]); // 0〜8 秒は 0.5 秒、8〜12 秒は 0.25 秒
    const g = grid({ beats, downbeatIndex: 0, constant: false });
    const ls = barLines(g, 0, 12, 1);
    expect(ls.map((l) => l.sec)).toEqual([0, 2, 4, 6, 8, 9, 10, 11, 12]);
    for (const l of ls) expect(g.beats).toContain(l.sec);
  });

  it('拍が 0 個の Grid でも落ちず、bpm から線を引く', () => {
    const g = grid({ beats: [], bpm: 120 });
    expect(barLines(g, 0, 4, 1).map((l) => l.sec)).toEqual([0, 2, 4]);
  });

  it('gridFromMik の結果（偶数側の間引き）につないで、間引き後の拍で小節線が引かれる', () => {
    const all = line(0, 0.25, 400); // 240 BPM の一覧、tempo 120
    const g = must(tags({ tempo: 120, beats: all, cues: [cue('Cue 1', 1.0)] })); // all[4]（偶数側）
    expect(g.halvedFrom8th).toBe(true);
    expect(g.downbeatIndex).toBe(2);
    expect(barLines(g, 0, 8, 1).map((l) => l.sec)).toEqual([1, 3, 5, 7]);
  });
});

describe('cue1Of', () => {
  it('名前が「Cue 1」のキュー（大文字小文字・空白・先頭の0は問わない）。なければ先頭。空なら null', () => {
    const a = cue('Cue 2', 3), b = cue(' cue 01 ', 5);
    expect(cue1Of([a, b])).toBe(b);
    expect(cue1Of([a, cue('Cue 3', 9)])).toBe(a);
    expect(cue1Of([])).toBeNull();
  });
});

describe('viewBarLines', () => {
  const base = { beats: line(0, 0.5, 400) }; // 120BPM、1小節 2 秒、0〜199.5 秒

  it('level 32→16→8→1 を1本にまとめる：同じ sec は大きい level、sec の昇順、bar は内部の基準（0 始まり）', () => {
    const g = grid({ ...base, downbeatIndex: 4 }); // 2.0 秒が bar 0
    const ls = viewBarLines(g, 0, 150);
    expect(ls.map((l) => l.sec)).toEqual([...ls.map((l) => l.sec)].sort((a, b) => a - b));
    expect(new Set(ls.map((l) => l.sec)).size).toBe(ls.length);
    for (const l of ls) {
      expect(l.sec).toBe(2 + l.bar * 2);
      const want = l.bar % 32 === 0 ? 32 : l.bar % 16 === 0 ? 16 : l.bar % 8 === 0 ? 8 : 1;
      expect(l.level).toBe(want);
    }
    expect(ls[0]).toEqual({ sec: 0, level: 1, bar: -1 });
    expect(ls[1]).toEqual({ sec: 2, level: 32, bar: 0 });
    expect(ls.find((l) => l.bar === 8)!.level).toBe(8);
    expect(ls.find((l) => l.bar === 16)!.level).toBe(16);
    expect(ls.find((l) => l.bar === 32)!.level).toBe(32);
    // level 1 の線と同じ本数（重複して増えない）
    expect(ls.length).toBe(barLines(g, 0, 150, 1).length);
  });

  it('downbeat より前（負の bar）も同じ規則。bar -0 にならない', () => {
    const g = grid({ ...base, downbeatIndex: 80 }); // 40 秒が bar 0
    const ls = viewBarLines(g, 0, 60);
    expect(ls.map((l) => l.bar)).toContain(-20);
    expect(ls.find((l) => l.bar === -16)!.level).toBe(16);
    expect(ls.find((l) => l.bar === -8)!.level).toBe(8);
    expect(ls.find((l) => l.bar === -1)!.level).toBe(1);
    for (const l of ls) expect(Object.is(l.bar, -0)).toBe(false);
  });

  it('不正な範囲は空', () => {
    expect(viewBarLines(grid({ ...base }), 10, 2)).toEqual([]);
  });
});
