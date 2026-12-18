import { describe, expect, it } from 'vitest';
import { analyzeBands, computeBars, computeFlux, computeWaveform } from '../../src/analysis/waveform';

const SR = 48000;

/** 振幅 amp、周波数 hz の正弦波（秒 dur） */
function sine(hz: number, amp: number, dur: number, sr = SR): Float32Array {
  const a = new Float32Array(Math.round(dur * sr));
  for (let i = 0; i < a.length; i++) a[i] = amp * Math.sin((2 * Math.PI * hz * i) / sr);
  return a;
}
const max = (a: Float32Array, from = 0, to = a.length) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, a[i]!); return m; };

describe('computeWaveform：帯域ごとの正弦波', () => {
  // 帯域の中心付近。他の帯域に漏れる量は、LR4 で −30dB（≈3%）より小さいはず
  // minRatio：包絡の最小値/振幅。高域はサンプルのピークしか見ないので、位相によって下がる（12kHz は48kHzで1周期4点 → 最悪 0.707）
  const cases: [string, number, 'low' | 'mid' | 'high', number][] = [
    ['低域 80Hz', 80, 'low', 0.9], ['低域 50Hz', 50, 'low', 0.9],
    ['中域 1kHz', 1000, 'mid', 0.9], ['中域 700Hz', 700, 'mid', 0.9],
    ['高域 8kHz', 8000, 'high', 0.8], ['高域 12kHz', 12000, 'high', 0.65],
  ];
  for (const [name, hz, band, minRatio] of cases) {
    it(`${name} は ${band} だけに出る`, () => {
      const A = 0.5;
      const wf = computeWaveform([sine(hz, A, 3)], SR);
      expect(wf.pointsPerSec).toBe(100);
      expect(wf.low.length).toBe(300);
      // 立ち上がりのフィルタの過渡を避けて 0.5秒〜3秒
      const own = wf[band], others = (['low', 'mid', 'high'] as const).filter((b) => b !== band).map((b) => wf[b]);
      const from = 50, to = 300;
      let min = 1, maxOwn = 0;
      for (let i = from; i < to; i++) { min = Math.min(min, own[i]!); maxOwn = Math.max(maxOwn, own[i]!); }
      expect(min).toBeGreaterThan(A * minRatio);
      expect(maxOwn).toBeLessThan(A * 1.05);
      for (const o of others) expect(max(o, from, to)).toBeLessThan(A * 0.03);
    });
  }

  it('境目（250Hz・2.5kHz）では両側にほぼ同じ量が出る（LR の −6dB）', () => {
    for (const [hz, a, b] of [[250, 'low', 'mid'], [2500, 'mid', 'high']] as const) {
      const wf = computeWaveform([sine(hz, 1, 2)], SR);
      const x = wf[a][150]!, y = wf[b][150]!;
      expect(x / y).toBeGreaterThan(0.8); expect(x / y).toBeLessThan(1.25);
      expect(x).toBeGreaterThan(0.4); expect(x).toBeLessThan(0.6);     // ≈0.5（−6dB）
    }
  });

  it('3つの帯域を混ぜると、それぞれ元の振幅で出る', () => {
    const a = sine(60, 0.3, 2), b = sine(1000, 0.2, 2), c = sine(9000, 0.1, 2);
    const mix = a.map((v, i) => v + b[i]! + c[i]!);
    const wf = computeWaveform([mix], SR);
    // 低・中・高とも、足し合わせたピークは単独の振幅の近く（他の帯域の漏れは数%）
    expect(wf.low[150]!).toBeGreaterThan(0.27); expect(wf.low[150]!).toBeLessThan(0.33);
    expect(wf.mid[150]!).toBeGreaterThan(0.18); expect(wf.mid[150]!).toBeLessThan(0.22);
    expect(wf.high[150]!).toBeGreaterThan(0.09); expect(wf.high[150]!).toBeLessThan(0.11);
  });

  it('ステレオは左右の平均（逆位相は消え、同相はそのまま）', () => {
    const s = sine(1000, 0.5, 1);
    const inv = s.map((v) => -v);
    expect(max(computeWaveform([s, inv], SR).mid, 20)).toBeLessThan(0.01);
    expect(max(computeWaveform([s, s], SR).mid, 20)).toBeGreaterThan(0.45);
  });

  it('点の数と pointsPerSec（44.1kHz の端数も、最後の半端な点も含む）', () => {
    const wf = computeWaveform([sine(1000, 0.5, 2.505, 44100)], 44100);
    expect(wf.low.length).toBe(251);                        // 2.505秒 → 250.5 → 251点
    expect(wf.mid[250]!).toBeGreaterThan(0.4);               // 最後の半端な点にも値がある
    const wf2 = computeWaveform([sine(1000, 0.5, 1)], SR, 50);
    expect(wf2.pointsPerSec).toBe(50); expect(wf2.mid.length).toBe(50);
  });

  it('無音は 0、短すぎる・空の入力でも落ちない', () => {
    const wf = computeWaveform([new Float32Array(SR)], SR);
    expect(max(wf.low) + max(wf.mid) + max(wf.high)).toBe(0);
    expect(computeWaveform([new Float32Array(10)], SR).low.length).toBe(1);
    expect(computeWaveform([new Float32Array(0)], SR).low.length).toBe(0);
  });

  it('入力の誤りは例外', () => {
    expect(() => computeWaveform([], SR)).toThrow();
    expect(() => computeWaveform([new Float32Array(10), new Float32Array(11)], SR)).toThrow();
    expect(() => computeWaveform([new Float32Array(10)], 0)).toThrow();
  });
});

describe('computeBars：小節の区切り', () => {
  /** 拍の時刻（秒）。bpm の列で、4拍ごとに区切る。t0 から */
  function beatsOf(intervals: number[], t0 = 0): Float64Array {
    const b = new Float64Array(intervals.length + 1); b[0] = t0;
    for (let i = 0; i < intervals.length; i++) b[i + 1] = b[i]! + intervals[i]!;
    return b;
  }
  /** 区間ごとに振幅を変えた 1kHz の正弦波（境目はサンプルどおり） */
  function steps(bounds: number[], amps: number[], total: number): Float32Array {
    const a = new Float32Array(Math.round(total * SR));
    for (let k = 0; k < amps.length; k++) {
      const s = Math.round(bounds[k]! * SR), e = Math.min(a.length, Math.round(bounds[k + 1]! * SR));
      for (let i = s; i < e; i++) a[i] = amps[k]! * Math.sin((2 * Math.PI * 1000 * i) / SR);
    }
    return a;
  }

  it('小節の区切りは拍の時刻どおり：揺れるテンポでも、区間の RMS が区間の振幅になる', () => {
    // 1小節目は 120BPM（2.0秒）、2小節目は 100BPM（2.4秒）、3小節目は 140BPM（約1.714秒）。最初の拍は 0.3秒
    const beats = beatsOf([...Array(4).fill(0.5), ...Array(4).fill(0.6), ...Array(4).fill(60 / 140)], 0.3);
    const bounds = [beats[0]!, beats[4]!, beats[8]!, beats[12]!];
    const amps = [0.8, 0.2, 0.5];
    const sig = steps(bounds, amps, beats[12]! + 0.5);
    const bars = computeBars([sig], SR, beats, 0);
    expect(bars.map((b) => b.bar)).toEqual([1, 2, 3]);
    expect(bars.map((b) => b.startSec)).toEqual([beats[0], beats[4], beats[8]]);
    bars.forEach((b, i) => {
      // 正弦波の RMS は A/√2。境目が数 ms ずれればこの誤差（0.1%）を超える（下のテストで 20ms のずれは約0.5%になることを確かめる）
      expect(b.rms).toBeGreaterThan((amps[i]! / Math.SQRT2) * 0.999);
      expect(b.rms).toBeLessThan((amps[i]! / Math.SQRT2) * 1.001);
      // 1kHz は中域にだけ出る。低・高はほぼ 0（境目の過渡があっても数%）
      expect(b.mid).toBeGreaterThan(b.rms * 0.95);
      expect(b.low).toBeLessThan(b.rms * 0.03); expect(b.high).toBeLessThan(b.rms * 0.05);
    });
  });

  it('境目を 20ms ずらすと RMS が変わる（検出の感度：上のテストが境目を見ている証拠）', () => {
    const beats = beatsOf(Array(8).fill(0.5), 0);
    const sig = steps([0, 2.02, 4], [0.8, 0.2], 4);              // 本当の境目は 2.0秒より 20ms 後ろ
    const [b1] = computeBars([sig], SR, beats, 0);
    expect(b1!.rms).toBeGreaterThan((0.8 / Math.SQRT2) * 0.999);          // 1小節目は 2.0秒まで＝全部 0.8
    const [b2] = computeBars([steps([0, 1.98, 4], [0.8, 0.2], 4)], SR, beats, 0);
    expect(b2!.rms).toBeLessThan((0.8 / Math.SQRT2) * 0.997);             // 20ms 早いと 0.2 が混ざる（≈ −0.5%）
  });

  it('downbeatIndex：それより前の拍は小節にならず、番号は downbeat から 1', () => {
    const beats = beatsOf(Array(12).fill(0.5), 0);                      // 13拍
    const sig = steps([0, 1.0, 3.0, 5.0], [0.1, 0.7, 0.3], 6);          // 1.0秒〜 が1小節目（拍2〜）
    const bars = computeBars([sig], SR, beats, 2);
    expect(bars.map((b) => [b.bar, b.startSec])).toEqual([[1, 1.0], [2, 3.0], [3, 5.0]].slice(0, 2));   // 拍2〜6、6〜10。10〜14 は拍が足りない
    expect(bars[0]!.rms).toBeCloseTo(0.7 / Math.SQRT2, 2);
    expect(bars[1]!.rms).toBeCloseTo(0.3 / Math.SQRT2, 2);
  });

  it('4拍そろわない終わりの端は小節にしない', () => {
    const beats = beatsOf(Array(10).fill(0.5), 0);                      // 11拍 → 2小節（拍0〜4、4〜8）。拍8〜10 は端
    expect(computeBars([sine(1000, 0.5, 6)], SR, beats, 0).length).toBe(2);
  });

  it('拍がない・downbeatIndex が範囲外なら空配列（波形は出る）', () => {
    const sig = sine(1000, 0.5, 3);
    expect(computeBars([sig], SR, null, 0)).toEqual([]);
    expect(computeBars([sig], SR, new Float64Array(0), 0)).toEqual([]);
    expect(computeBars([sig], SR, beatsOf(Array(8).fill(0.5)), 99)).toEqual([]);
    expect(computeBars([sig], SR, beatsOf(Array(8).fill(0.5)), -1)).toEqual([]);
    const r = analyzeBands([sig], SR, null, 0);
    expect(r.bars).toEqual([]); expect(r.waveform.mid.length).toBe(300);
  });

  it('曲の範囲からはみ出す小節：負の拍の小節は範囲内が半分以上なら出す（startSec は負のまま）、未満なら欠番', () => {
    // 拍は -0.5秒から 0.5秒刻み。小節1＝-0.5〜1.5（範囲内 1.5秒＝75%）、小節2＝1.5〜3.5
    const beats = beatsOf(Array(8).fill(0.5), -0.5);
    const bars = computeBars([sine(1000, 0.5, 3.5)], SR, beats, 0);
    expect(bars.map((b) => [b.bar, b.startSec])).toEqual([[1, -0.5], [2, 1.5]]);
    expect(bars[0]!.rms).toBeCloseTo(0.5 / Math.SQRT2, 2);           // 範囲内だけで平均している
    // 小節1＝-1.5〜0.5（範囲内 25%）は出さず、小節2が bar:2 のまま
    const bars2 = computeBars([sine(1000, 0.5, 4)], SR, beatsOf(Array(8).fill(0.5), -1.5), 0);
    expect(bars2.map((b) => b.bar)).toEqual([2]);
    // 終わりのはみ出し：曲が 3秒で、小節2＝2.0〜4.0（範囲内 50%）は出し、小節3＝4.0〜 は出さない
    const bars3 = computeBars([sine(1000, 0.5, 3)], SR, beatsOf(Array(12).fill(0.5), 0), 0);
    expect(bars3.map((b) => b.bar)).toEqual([1, 2]);
  });

  it('flux：音が変わらない小節は小さく、拍ごとに音が鳴る小節は大きい', () => {
    const beats = beatsOf(Array(8).fill(0.5), 0);                       // 2小節（各2秒）
    const sig = new Float32Array(4 * SR);
    for (let i = 0; i < 2 * SR; i++) sig[i] = 0.4 * Math.sin((2 * Math.PI * 1000 * i) / SR);         // 小節1：ずっと同じ音
    for (let beat = 4; beat < 8; beat++) {                                                              // 小節2：拍ごとに 150ms のバースト
      const s = Math.round(beats[beat]! * SR);
      for (let i = 0; i < 0.15 * SR; i++) sig[s + i] = 0.4 * Math.sin((2 * Math.PI * 1000 * i) / SR);
    }
    const bars = computeBars([sig], SR, beats, 0);
    expect(bars[0]!.flux).toBeLessThan(0.01);
    expect(bars[1]!.flux).toBeGreaterThan(bars[0]!.flux * 20 + 0.01);
    // 同じ RMS の比較ではなく、flux が「増えた分」だけを数えることの確認：バーストの数と一緒に大きくなる
    expect(bars[1]!.flux).toBeGreaterThan(0.05);
  });

  it('computeFlux：振幅 A の正弦波が突然始まると、そのフレームの flux は A の数倍（ビン数個ぶん）', () => {
    const a = new Float32Array(SR);
    for (let i = SR / 2; i < SR; i++) a[i] = 0.5 * Math.sin((2 * Math.PI * 1000.5 * i) / SR);
    const { values, hop, size } = computeFlux([a], SR);
    let peak = 0, at = 0;
    values.forEach((v, t) => { if (v > peak) { peak = v; at = t; } });
    expect(peak).toBeGreaterThan(0.25); expect(peak).toBeLessThan(2);
    // 立ち上がりを含みはじめるフレーム付近
    expect(at * hop + size).toBeGreaterThan(SR / 2); expect(at * hop).toBeLessThan(SR / 2 + size);
    expect(values[0]).toBe(0);
  });

  it('progress は 0〜1 で単調に増える', () => {
    const beats = beatsOf(Array(8).fill(0.5), 0);
    const seen: number[] = [];
    analyzeBands([sine(1000, 0.5, 4)], SR, beats, 0, { onProgress: (r) => seen.push(r) });
    expect(seen.length).toBeGreaterThan(5);
    for (let i = 1; i < seen.length; i++) expect(seen[i]!).toBeGreaterThanOrEqual(seen[i - 1]!);
    expect(seen[seen.length - 1]).toBeCloseTo(1, 5);
  });
});
