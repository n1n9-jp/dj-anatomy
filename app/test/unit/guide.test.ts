// 使い方の手順（ui/guide.ts）の純関数：進み方、しきい値、モードの切り替え、巻き戻し、開閉の記憶。DOM は触らない。
import { describe, expect, it } from 'vitest';
import {
  advanceGuide, guideSteps, guideView, initialProgress, readGuideOpen, writeGuideOpen,
  GUIDE_LOW_DOWN, GUIDE_PITCH_TOL_PCT, GUIDE_STORAGE_KEY, GUIDE_XF_PAST, type GuideMode, type GuideObs, type GuideProgress,
} from '../../src/ui/guide';

const obs = (o: Partial<GuideObs> = {}): GuideObs => ({
  mode: 'auto', loaded: { A: false, B: false }, playing: { A: false, B: false }, bWaiting: false, xf: 0.5, lowA: 0,
  pitchPctB: 0, pitchTargetPct: 1.5873, manualMatches: 0, ...o,
});
const run = (steps: Array<Partial<GuideObs>>, mode: GuideMode = 'auto'): GuideProgress => {
  let p = initialProgress(obs({ mode }));
  for (const s of steps) p = advanceGuide(p, obs({ mode, ...s }));
  return p;
};

describe('手順の並び', () => {
  it('自動は7手順、手動は8手順。最後は終わりの文', () => {
    expect(guideSteps('auto').map((s) => s.id)).toEqual(['loadA', 'loadB', 'playA', 'enterB', 'crossfade', 'lowA', 'finish']);
    expect(guideSteps('manual').map((s) => s.id)).toEqual(['loadA', 'loadB', 'playA', 'pitchB', 'nudgeB', 'crossfade', 'lowA', 'finish']);
  });
  it('文：仕様どおり（手動のピッチは答えの値を添える）', () => {
    const v = (mode: GuideMode, id: GuideProgress['id'], o: Partial<GuideObs> = {}) => guideView({ mode, id, matchBase: 0 }, obs({ mode, ...o }));
    expect(v('auto', 'loadA').text).toBe('A（左下）の点線の欄に曲をドロップするか、クリックして選ぶ');
    expect(v('auto', 'playA').text).toBe('A の再生を押す（キー Q）');
    expect(v('auto', 'enterB').text).toBe('B の再生を押す（キー U）。自動で速さを合わせ、A の次の小節の頭から B が入る');
    expect(v('auto', 'crossfade').text).toBe('クロスフェーダーをゆっくり B へ動かす');
    expect(v('auto', 'lowA').text).toBe('A の LOW を下げて、低音を B に渡す');
    expect(v('auto', 'finish').text).toBe('1回つなげました。手動に切り替えると、同じことを自分で合わせる練習ができます');
    expect(v('manual', 'pitchB').text).toBe('B のピッチを、答えの値（+1.59%）に合わせる');
    expect(v('manual', 'pitchB', { pitchTargetPct: null }).text).toBe('B のピッチを、答えの値に合わせる');
    expect(v('manual', 'nudgeB').text).toContain('B の再生を A の小節の頭で押し、ナッジで◆を中央に寄せる');
    expect(v('manual', 'nudgeB')).toMatchObject({ no: 5, total: 8 });
    expect(v('auto', 'enterB')).toMatchObject({ no: 4, total: 7 });
  });
});

describe('自動：状態を見て進む', () => {
  it('最初は 1。何も起きなければ進まない', () => {
    expect(run([{}, {}]).id).toBe('loadA');
  });
  it('A を読み込む → 2、B を読み込む → 3、A が鳴る → 4', () => {
    expect(run([{ loaded: { A: true, B: false } }]).id).toBe('loadB');
    expect(run([{ loaded: { A: true, B: true } }]).id).toBe('playA');
    expect(run([{ loaded: { A: true, B: true }, playing: { A: true, B: false } }]).id).toBe('enterB');
  });
  it('B を押して待っているあいだは 4 のまま。入ったら 5', () => {
    const base = { loaded: { A: true, B: true } };
    expect(run([{ ...base, playing: { A: true, B: true }, bWaiting: true }]).id).toBe('enterB');
    expect(run([{ ...base, playing: { A: true, B: true }, bWaiting: true }, { ...base, playing: { A: true, B: true }, bWaiting: false }]).id).toBe('crossfade');
  });
  it('順序を問わず読み込んでも、全部そろっていれば先へ飛ばす（B を先に読み込んでから A）', () => {
    expect(run([{ loaded: { A: false, B: true } }]).id).toBe('loadA');
    expect(run([{ loaded: { A: false, B: true } }, { loaded: { A: true, B: true } }]).id).toBe('playA');
  });
  const mid = { loaded: { A: true, B: true }, playing: { A: true, B: true } };
  it('クロスフェーダー：中央 0.5 や 0.59 では進まず、0.6 以上（B寄り 20%）で進む。A 側へ動かしても進まない', () => {
    expect(GUIDE_XF_PAST).toBe(0.6);
    expect(run([{ ...mid, xf: 0.5 }]).id).toBe('crossfade');
    expect(run([{ ...mid, xf: 0.59 }]).id).toBe('crossfade');
    expect(run([{ ...mid, xf: 0.2 }]).id).toBe('crossfade');
    expect(run([{ ...mid, xf: 0.6 }]).id).toBe('lowA');
  });
  it('LOW：+側や −0.4 では進まず、−0.5 以下で終わり。クロスフェーダーを戻しても戻らない', () => {
    expect(GUIDE_LOW_DOWN).toBe(-0.5);
    const at = (lowA: number, xf = 0.8) => run([{ ...mid, xf: 0.8 }, { ...mid, xf, lowA }]).id;
    expect(at(0.8)).toBe('lowA');
    expect(at(-0.4)).toBe('lowA');
    expect(at(-0.5)).toBe('finish');
    expect(at(-1)).toBe('finish');
    expect(at(-1, 0.1)).toBe('finish');          // クロスフェーダーを A 側へ戻した
    // 終わったあと、LOW を戻しても終わりのまま
    expect(run([{ ...mid, xf: 0.8, lowA: -1 }, { ...mid, xf: 0.5, lowA: 0 }]).id).toBe('finish');
  });
  it('止めても戻らない（クロスフェーダーの手順で A を止めても、そのまま）', () => {
    expect(run([{ ...mid, xf: 0.7 }, { ...mid, xf: 0.7, playing: { A: false, B: false } }]).id).toBe('lowA');
  });
  it('巻き戻し：B を入れる手順の最中に A も B も止まったら、A を鳴らす手順へ。B だけ鳴っていれば戻らない', () => {
    const toEnter = { loaded: { A: true, B: true }, playing: { A: true, B: false } };
    expect(run([toEnter, { ...toEnter, playing: { A: false, B: false } }]).id).toBe('playA');
    expect(run([toEnter, { ...toEnter, playing: { A: false, B: false } }, toEnter]).id).toBe('enterB');
    expect(run([{ ...toEnter, playing: { A: true, B: true }, bWaiting: true }, { ...toEnter, playing: { A: true, B: true }, bWaiting: true }]).id).toBe('enterB');
  });
});

describe('手動', () => {
  const ready = { loaded: { A: true, B: true }, playing: { A: true, B: false } };
  it('A が鳴ったら ピッチの手順（4/8）。答えの ±0.1% に入ったら次（5/8）', () => {
    expect(GUIDE_PITCH_TOL_PCT).toBe(0.1);
    expect(run([ready], 'manual').id).toBe('pitchB');
    expect(run([{ ...ready, pitchPctB: 1.0 }], 'manual').id).toBe('pitchB');
    expect(run([{ ...ready, pitchPctB: 1.4872 }], 'manual').id).toBe('pitchB');       // 答え 1.5873 − 0.1001
    expect(run([{ ...ready, pitchPctB: 1.4875 }], 'manual').id).toBe('nudgeB');
    expect(run([{ ...ready, pitchPctB: 1.6 }], 'manual').id).toBe('nudgeB');
    expect(run([{ ...ready, pitchPctB: 1.6872 }], 'manual').id).toBe('nudgeB');
    expect(run([{ ...ready, pitchPctB: 1.6875 }], 'manual').id).toBe('pitchB');
  });
  it('答えが求められないとき（グリッドなし・幅の外）は ピッチの手順のまま', () => {
    expect(run([{ ...ready, pitchTargetPct: null, pitchPctB: 1.6 }], 'manual').id).toBe('pitchB');
  });
  it('「合いました」が手順に入ったあとに出たら次。手順に入る前の分では進まない', () => {
    const p = { ...ready, pitchPctB: 1.59 };
    expect(run([{ ...p, manualMatches: 3 }], 'manual').id).toBe('nudgeB');            // 手順に入ったとき 3 回目。まだ
    expect(run([{ ...p, manualMatches: 3 }, { ...p, manualMatches: 3 }], 'manual').id).toBe('nudgeB');
    expect(run([{ ...p, manualMatches: 3 }, { ...p, manualMatches: 4 }], 'manual').id).toBe('crossfade');
  });
  it('手動の最後まで 8 手順', () => {
    const p = { ...ready, loaded: { A: true, B: true }, playing: { A: true, B: true }, pitchPctB: 1.59 };
    let g = run([p, { ...p, manualMatches: 1 }, { ...p, manualMatches: 1, xf: 0.9 }], 'manual');
    expect(g.id).toBe('lowA');
    g = advanceGuide(g, obs({ mode: 'manual', ...p, manualMatches: 1, xf: 0.9, lowA: -0.7 }));
    expect(guideView(g, obs({ mode: 'manual' }))).toMatchObject({ id: 'finish', no: 8, total: 8 });
  });
  it('巻き戻し（手動）：ナッジの手順で A も B も止まったら A を鳴らす手順へ。鳴らし直したら、ナッジの手順に戻る', () => {
    const p = { ...ready, pitchPctB: 1.59 };
    const stopped = { ...p, playing: { A: false, B: false } };
    expect(run([p, stopped], 'manual').id).toBe('playA');
    expect(run([p, stopped, p], 'manual').id).toBe('nudgeB');
  });
  it('ピッチの手順では、A も B も止まっていても戻らない（ピッチは止めたまま合わせられる）', () => {
    const q = { ...ready, pitchPctB: 0.5 };
    expect(run([q, { ...q, playing: { A: false, B: false } }], 'manual').id).toBe('pitchB');
  });
});

describe('モードの切り替え', () => {
  it('B を入れる区間にいたら、その区間の頭から（自動 enterB ⇄ 手動 pitchB）。それ以外は同じ手順', () => {
    const ready = { loaded: { A: true, B: true }, playing: { A: true, B: false } };
    const auto = run([ready]);
    expect(auto.id).toBe('enterB');
    expect(advanceGuide(auto, obs({ mode: 'manual', ...ready })).id).toBe('pitchB');
    const manual = run([ready], 'manual');
    expect(advanceGuide(manual, obs({ mode: 'auto', ...ready })).id).toBe('enterB');
    const early = run([{ loaded: { A: true, B: false } }]);
    expect(advanceGuide(early, obs({ mode: 'manual', loaded: { A: true, B: false } })).id).toBe('loadB');
    const done = run([{ loaded: { A: true, B: true }, playing: { A: true, B: true }, xf: 0.9, lowA: -1 }]);
    expect(done.id).toBe('finish');
    expect(advanceGuide(done, obs({ mode: 'manual' })).id).toBe('finish');
  });
});

describe('開閉の記憶（localStorage。使えなくても動く）', () => {
  const fake = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m };
  };
  it('記録がなければ開く（初めて開いた）。閉じたら閉じたまま、開き直したら開く', () => {
    const st = fake();
    expect(readGuideOpen(st)).toBe(true);
    writeGuideOpen(false, st);
    expect(st.m.get(GUIDE_STORAGE_KEY)).toBe('closed');
    expect(readGuideOpen(st)).toBe(false);
    writeGuideOpen(true, st);
    expect(readGuideOpen(st)).toBe(true);
  });
  it('読み書きが例外でも、例外を出さず、開く', () => {
    const bad = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
    expect(readGuideOpen(bad)).toBe(true);
    expect(() => writeGuideOpen(false, bad)).not.toThrow();
  });
});
