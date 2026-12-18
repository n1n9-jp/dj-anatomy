import { describe, expect, it } from 'vitest';
import { decimalsOf, resolveResetValue, snap, tickFraction, valueForKey } from '../../src/ui/slider';
import { formatPct, formatPitch, formatRemaining } from '../../src/ui/deckPanel';
import { defaultEqText } from '../../src/ui/mixerPanel';

const pitch = { min: -8, max: 8, step: 0.01, coarseStep: 0.1, pageStep: 1, resetValue: 0 };

describe('ピッチの書式', () => {
  it('「+1.6% → 126.0 BPM」', () => {
    expect(formatPitch(1.6, 124)).toBe('+1.6% → 126.0 BPM');
  });
  it('0% と負の値', () => {
    expect(formatPitch(0, 124)).toBe('0.0% → 124.0 BPM');
    expect(formatPitch(-2.5, 128)).toBe('\u22122.5% → 124.8 BPM');
  });
  it('0.01% 刻みが見える（小数2桁。末尾の0は1桁まで削る）', () => {
    expect(formatPct(1.63)).toBe('+1.63%');
    expect(formatPct(1.6)).toBe('+1.6%');
    expect(formatPct(-0.01)).toBe('\u22120.01%');
    expect(formatPct(10)).toBe('+10.0%');
    expect(formatPct(-0.004)).toBe('0.0%');
  });
  it('BPM が分からないときはピッチだけ', () => {
    expect(formatPitch(1.6, null)).toBe('+1.6%');
  });
  it('残り時間', () => {
    expect(formatRemaining(201)).toBe('\u22123:21');
    expect(formatRemaining(5.4)).toBe('\u22120:05');
    expect(formatRemaining(null)).toBe('\u2212:\u2212\u2212');
    expect(formatRemaining(-3)).toBe('\u22120:00');
  });
  it('EQ の既定の読み上げ', () => {
    expect(defaultEqText(0)).toBe('0（素通し）');
    expect(defaultEqText(-0.25)).toBe('\u22120.25');
  });
});

describe('キー操作の刻み（K3）', () => {
  it('矢印キーは 0.01% 刻み、浮動小数の誤差を残さない', () => {
    expect(valueForKey('ArrowRight', false, 0, pitch)).toBe(0.01);
    expect(valueForKey('ArrowUp', false, 0, pitch)).toBe(0.01);
    expect(valueForKey('ArrowLeft', false, 0, pitch)).toBe(-0.01);
    expect(valueForKey('ArrowDown', false, 0, pitch)).toBe(-0.01);
    let v = 0;
    for (let i = 0; i < 30; i++) v = valueForKey('ArrowRight', false, v, pitch)!;
    expect(v).toBe(0.3);                       // 0.01 を30回足しても 0.30000000000000004 にならない
    expect(valueForKey('ArrowRight', false, 1.59, pitch)).toBe(1.6);
  });
  it('Shift＋矢印は粗く（0.1%）、PageUp／Down は 1%', () => {
    expect(valueForKey('ArrowRight', true, 0, pitch)).toBe(0.1);
    expect(valueForKey('ArrowLeft', true, 0.05, pitch)).toBe(-0.05);
    expect(valueForKey('PageUp', false, 0, pitch)).toBe(1);
    expect(valueForKey('PageDown', false, 0.5, pitch)).toBe(-0.5);
  });
  it('範囲の端で止まる。Home／End', () => {
    expect(valueForKey('ArrowRight', false, 8, pitch)).toBe(8);
    expect(valueForKey('PageDown', false, -7.5, pitch)).toBe(-8);
    expect(valueForKey('Home', false, 3, pitch)).toBe(-8);
    expect(valueForKey('End', false, 3, pitch)).toBe(8);
  });
  it('0%に戻すキー：0、Delete、Backspace（スナップはなし）', () => {
    expect(valueForKey('0', false, 3.21, pitch)).toBe(0);
    expect(valueForKey('Delete', false, 3.21, pitch)).toBe(0);
    expect(valueForKey('Backspace', false, -3.21, pitch)).toBe(0);
    // 0% の近くでも勝手に吸い付かない
    expect(valueForKey('ArrowLeft', false, 0.01, pitch)).toBe(0);
    expect(snap(0.03, -8, 8, 0.01)).toBe(0.03);
  });
  it('「0」キーは、戻す値が 0 のときだけ（フェーダーでは効かない）', () => {
    expect(valueForKey('0', false, 0.4, { min: 0, max: 1, step: 0.01, resetValue: 1 })).toBeNull();
    expect(valueForKey('Delete', false, 0.4, { min: 0, max: 1, step: 0.01, resetValue: 1 })).toBe(1);
  });
  it('扱わないキーは null', () => {
    expect(valueForKey('a', false, 0, pitch)).toBeNull();
    expect(valueForKey('Tab', false, 0, pitch)).toBeNull();
  });
  it('刻みの既定（coarse＝step×10、page＝coarse×10）', () => {
    const r = { min: 0, max: 1, step: 0.01 };
    expect(valueForKey('ArrowRight', true, 0.5, r)).toBe(0.6);
    expect(valueForKey('PageUp', false, 0.5, r)).toBe(1);
  });
});

describe('目盛りと丸め', () => {
  it('目盛りの位置（0〜1の割合）', () => {
    expect(tickFraction({ min: -8, max: 8, tick: 0 })).toBe(0.5);
    expect(tickFraction({ min: -16, max: 16 })).toBe(0.5);        // 既定は 0
    expect(tickFraction({ min: 0, max: 1, tick: 1 })).toBe(1);
    expect(tickFraction({ min: 0, max: 1 })).toBe(0);              // 0 が範囲の左端
    expect(tickFraction({ min: 1, max: 2 })).toBeNull();           // 0 が範囲外
    expect(tickFraction({ min: -1, max: 1, tick: null })).toBeNull();
  });
  it('戻す値の既定', () => {
    expect(resolveResetValue({ min: -8, max: 8 })).toBe(0);
    expect(resolveResetValue({ min: 0, max: 1, tick: 0.5 })).toBe(0.5);
    expect(resolveResetValue({ min: 2, max: 4 })).toBe(3);
  });
  it('decimalsOf・snap', () => {
    expect(decimalsOf(0.01)).toBe(2);
    expect(decimalsOf(1)).toBe(0);
    expect(decimalsOf(0.5)).toBe(1);
    expect(snap(9, -8, 8, 0.01)).toBe(8);
    expect(snap(1.2345, -8, 8, 0.01)).toBe(1.23);
  });
});
