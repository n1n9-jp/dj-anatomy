import { describe, expect, it } from 'vitest';
import { analysisLabel, isPlayable } from '../../src/ui/deckPanel';

describe('デッキパネル：解析中でも操作できる', () => {
  it('ready と analyzing は操作できる。それ以外は操作できない', () => {
    expect(isPlayable('ready')).toBe(true);
    expect(isPlayable('analyzing')).toBe(true);
    for (const s of ['empty', 'loading', 'error'] as const) expect(isPlayable(s)).toBe(false);
  });
  it('解析の進み具合は progress で出す（1 未満なら出す。1 なら出さない）', () => {
    expect(analysisLabel('analyzing', 0.42)).toBe('解析中 42%');
    expect(analysisLabel('ready', 0.5)).toBe('解析中 50%');
    expect(analysisLabel('analyzing', undefined)).toBe('解析中…');
    expect(analysisLabel('ready', undefined)).toBeNull();
    expect(analysisLabel('ready', 1)).toBeNull();
    expect(analysisLabel('analyzing', 1)).toBeNull();
  });
});
