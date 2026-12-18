// W-2 の結線：ずれの区間の検索（再生位置 → 区間）とメッセージの文。純関数だけ（DOM と描画はブラウザのテスト）。
import { describe, expect, it } from 'vitest';
import type { DriftSegment } from '../../src/types';
import { DRIFT_MESSAGE, driftMessageText, driftSegmentAt, driftSegmentToSec } from '../../src/ui/waveformView';

// 0.5 秒おきの拍が 100 個（0〜49.5 秒）
const beats = Float64Array.from({ length: 100 }, (_, i) => i * 0.5);
const drift: DriftSegment[] = [
  { fromBeat: 0, toBeat: 16, status: 'ok', offsetMs: 1 },
  { fromBeat: 16, toBeat: 32, status: 'off', offsetMs: 120.4 },
  { fromBeat: 32, toBeat: 48, status: 'unknown', offsetMs: null },
  { fromBeat: 48, toBeat: 99, status: 'off', offsetMs: -554.5 },
];

describe('driftSegmentAt', () => {
  it('位置を含む区間を返す。区間は [from, to)', () => {
    expect(driftSegmentAt(drift, beats, 0)?.status).toBe('ok');
    expect(driftSegmentAt(drift, beats, 7.99)?.status).toBe('ok');
    expect(driftSegmentAt(drift, beats, 8)?.status).toBe('off');       // 拍16 ちょうど＝次の区間
    expect(driftSegmentAt(drift, beats, 15.9)?.offsetMs).toBe(120.4);
    expect(driftSegmentAt(drift, beats, 20)?.status).toBe('unknown');
    expect(driftSegmentAt(drift, beats, 30)?.offsetMs).toBe(-554.5);
  });
  it('帯の描画と同じ対応（driftSegmentToSec）で数える', () => {
    for (const seg of drift) {
      const r = driftSegmentToSec(seg, beats)!;
      expect(driftSegmentAt(drift, beats, (r.from + r.to) / 2)).toBe(seg);
    }
  });
  it('どの区間にもない位置・drift なし・beats なしは null', () => {
    expect(driftSegmentAt(drift, beats, -1)).toBeNull();
    expect(driftSegmentAt(drift, beats, 49.5)).toBeNull();            // 最後の区間の終わり（拍99）
    expect(driftSegmentAt(null, beats, 10)).toBeNull();
    expect(driftSegmentAt(undefined, beats, 10)).toBeNull();
    expect(driftSegmentAt(drift, null, 10)).toBeNull();
    expect(driftSegmentAt(drift, new Float64Array([1]), 1)).toBeNull();
    expect(driftSegmentAt([], beats, 10)).toBeNull();
  });
});

describe('driftMessageText', () => {
  it('off のときだけ文が出る。ずれは符号つきで丸める', () => {
    expect(driftMessageText(drift[1]!)).toBe(`${DRIFT_MESSAGE}（約 +120ms）`);
    expect(driftMessageText(drift[3]!)).toBe(`${DRIFT_MESSAGE}（約 −555ms）`);
    expect(driftMessageText(drift[0]!)).toBe('');
    expect(driftMessageText(drift[2]!)).toBe('');
    expect(driftMessageText(null)).toBe('');
  });
  it('off で offsetMs が null なら、ずれの数字なしで文だけ', () => {
    expect(driftMessageText({ fromBeat: 0, toBeat: 16, status: 'off', offsetMs: null })).toBe(DRIFT_MESSAGE);
  });
  it('文は設計書の文言「この区間はグリッドと音がずれています」', () => {
    expect(DRIFT_MESSAGE).toBe('この区間はグリッドと音がずれています');
  });
});
