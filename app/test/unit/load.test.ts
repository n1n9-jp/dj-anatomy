import { describe, expect, it } from 'vitest';
import { checkPriming, detectFormat, isAbortError } from '../../src/track/load';

const b = (...x: number[]) => Uint8Array.from([...x, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

describe('detectFormat', () => {
  it('ftyp があれば m4a', () => expect(detectFormat(b(0, 0, 0, 0x20, ...ascii('ftypM4A ')))).toBe('m4a'));
  it('ID3 か MPEG フレーム同期なら mp3', () => {
    expect(detectFormat(b(...ascii('ID3'), 4, 0))).toBe('mp3');
    expect(detectFormat(b(0xff, 0xfb, 0x90, 0x64))).toBe('mp3');   // MPEG1 Layer3
  });
  it('ADTS の AAC（FFF1）は mp3 ではない。拡張子 .mp3 は mp3', () => {
    expect(detectFormat(b(0xff, 0xf1, 0x50))).toBe('other');
    expect(detectFormat(b(1, 2, 3, 4, 5), 'x.MP3')).toBe('mp3');
    expect(detectFormat(b(1, 2, 3, 4, 5), 'x.wav')).toBe('other');
    expect(detectFormat(new Uint8Array(0))).toBe('other');
  });
});

describe('checkPriming', () => {
  const smpb = { priming: 1024, padding: 16, originalSamples: 2646000 };
  it('同じ長さ → ok', () => expect(checkPriming(smpb, 44100, 2646000, 44100)).toBe('ok'));
  it('リサンプリング（44.1k → 48k）の換算：±2サンプルまで ok', () => {
    const exp = Math.round((2646000 * 48000) / 44100);
    expect(checkPriming(smpb, 44100, exp, 48000)).toBe('ok');
    expect(checkPriming(smpb, 44100, exp + 2, 48000)).toBe('ok');
    expect(checkPriming(smpb, 44100, exp + 3, 48000)).toBe('mismatch');
  });
  it('priming が残っている（+1024）→ mismatch', () => expect(checkPriming(smpb, 44100, 2647024, 44100)).toBe('mismatch'));
  it('iTunSMPB や元のレートがない → unknown', () => {
    expect(checkPriming(null, 44100, 2646000, 44100)).toBe('unknown');
    expect(checkPriming(smpb, null, 2646000, 44100)).toBe('unknown');
    expect(checkPriming({ ...smpb, originalSamples: 0 }, 44100, 2646000, 44100)).toBe('unknown');
    expect(checkPriming(smpb, 44100, 0, 44100)).toBe('unknown');
  });
});

describe('isAbortError', () => {
  it('AbortError だけ true', () => {
    expect(isAbortError(new DOMException('x', 'AbortError'))).toBe(true);
    expect(isAbortError(new Error('x'))).toBe(false);
    expect(isAbortError(null)).toBe(false);
  });
});
