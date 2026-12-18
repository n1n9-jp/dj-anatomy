import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { hashAudioData } from '../../src/track/hash';

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const bytes = Uint8Array.from({ length: 1000 }, (_, i) => (i * 7 + 3) & 0xff);

describe('hashAudioData', () => {
  it('mdat の範囲だけの SHA-256（前後が違っても同じ）', async () => {
    const mdat = { offset: 100, length: 600 };
    expect(await hashAudioData(bytes, mdat)).toBe(sha(bytes.subarray(100, 700)));
    const other = bytes.slice();
    other.fill(0xaa, 0, 100); other.fill(0x55, 700);           // mdat の外（タグ）だけ変える
    expect(await hashAudioData(other, mdat)).toBe(await hashAudioData(bytes, mdat));
    other[300] ^= 1;                                            // mdat の中は1バイトでも変われば別
    expect(await hashAudioData(other, mdat)).not.toBe(await hashAudioData(bytes, mdat));
  });

  it('subarray（byteOffset がある配列）でも、見える範囲だけを使う', async () => {
    const big = new Uint8Array(2000); big.set(bytes, 500);
    const view = big.subarray(500, 1500);
    expect(await hashAudioData(view, { offset: 100, length: 600 })).toBe(sha(bytes.subarray(100, 700)));
  });

  it('既知のベクトル（"abc"）', async () => {
    expect(await hashAudioData(new TextEncoder().encode('abc'), null)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('mdat が null：全体のハッシュ。aux があれば f- 付きで、名前・サイズが違えば別', async () => {
    expect(await hashAudioData(bytes, null)).toBe(sha(bytes));
    const a = await hashAudioData(bytes, null, { fileName: 'a.mp3', fileSize: 1000 });
    expect(a).toMatch(/^f-[0-9a-f]{64}$/);
    expect(a).toBe(await hashAudioData(bytes, null, { fileName: 'a.mp3', fileSize: 1000 }));
    expect(a).not.toBe(await hashAudioData(bytes, null, { fileName: 'b.mp3', fileSize: 1000 }));
    expect(a).not.toBe(await hashAudioData(bytes, null, { fileName: 'a.mp3', fileSize: 1001 }));
    expect(a).not.toBe(sha(bytes));
  });

  it('mdat の範囲が不正（はみ出し・0 バイト・負・小数）なら、全体にもどる', async () => {
    const aux = { fileName: 'x.m4a', fileSize: 1000 };
    const whole = await hashAudioData(bytes, null, aux);
    for (const m of [{ offset: 900, length: 200 }, { offset: 0, length: 0 }, { offset: -1, length: 10 }, { offset: 1.5, length: 10 }]) {
      expect(await hashAudioData(bytes, m, aux)).toBe(whole);
    }
  });
});
