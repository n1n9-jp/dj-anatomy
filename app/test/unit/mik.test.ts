/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { decodeMik } from '../../src/track/mik';

const MIK = 'com.mixedinkey.mixedinkey';
const APPLE = 'com.apple.iTunes';

/** JSON → base64。lineLen > 0 なら MIK のように一定の文字数ごとに改行を入れる。 */
function b64json(obj: unknown, lineLen = 0, opts: { padding?: boolean; trailingNewlines?: number } = {}): string {
  let s = Buffer.from(JSON.stringify(obj), 'utf-8').toString('base64');
  if (opts.padding === false) s = s.replace(/=+$/, '');
  if (lineLen > 0) s = s.replace(new RegExp(`(.{${lineLen}})`, 'g'), '$1\n');
  return s + '\n'.repeat(opts.trailingNewlines ?? 0);
}

const BEATS = [0.227026914840959, 0.635198305783277, 1.043369696725595, 1.451541087667913];
const FULL: Record<string, string> = {
  [`${MIK}:beatgrid`]: b64json({ source: 'mixedinkey', tempo: 146.9970703125, algorithm: 12, beats: BEATS }, 72),
  [`${MIK}:cuepoints`]: b64json({ algorithm: 14, cues: [{ name: 'Cue 1', time: 227.02691484095897 }, { name: 'Cue 2', time: 19819.25411962422 }], source: 'mixedinkey' }, 72),
  [`${MIK}:key`]: b64json({ algorithm: 94, key: '3A', source: 'mixedinkey' }, 72, { trailingNewlines: 1 }),
  [`${MIK}:energy`]: b64json({ algorithm: 13, energyLevel: 7, source: 'mixedinkey' }, 72, { trailingNewlines: 2 }),
  [`${APPLE}:initialkey`]: '3A',
  [`${APPLE}:energylevel`]: '7',
};

describe('decodeMik', () => {
  it('beatgrid・cuepoints・key・energy を読む（72文字ごとの改行、末尾の改行つき）', () => {
    expect(FULL[`${MIK}:beatgrid`]).toContain('\n');
    const t = decodeMik(FULL);
    expect(t).not.toBeNull();
    expect(t!.tempo).toBe(146.9970703125);
    expect(t!.beats).toEqual(BEATS);
    expect(t!.cues).toEqual([
      { name: 'Cue 1', timeMs: 227.02691484095897 },
      { name: 'Cue 2', timeMs: 19819.25411962422 },
    ]);
    expect(t!.key).toBe('3A');
    expect(t!.energy).toBe(7);
    expect(t!.raw).toEqual(FULL);
    expect(t!.raw).not.toBe(FULL); // 呼び出し側の入れ物とは別
  });

  it.each([0, 64, 76])('base64 の改行の幅が %i でも同じ', lineLen => {
    const raw = { [`${MIK}:beatgrid`]: b64json({ tempo: 128, beats: BEATS }, lineLen) };
    expect(decodeMik(raw)!.beats).toEqual(BEATS);
  });

  it('パディングなし・CRLF・スペース・末尾の NUL があっても読める', () => {
    const j = { tempo: 128, beats: BEATS };
    const noPad = b64json(j, 0, { padding: false });
    expect(decodeMik({ [`${MIK}:beatgrid`]: noPad })!.tempo).toBe(128);
    expect(decodeMik({ [`${MIK}:beatgrid`]: b64json(j, 40).replace(/\n/g, '\r\n') })!.beats).toEqual(BEATS);
    expect(decodeMik({ [`${MIK}:beatgrid`]: ' ' + b64json(j, 40) + '\0\0' })!.beats).toEqual(BEATS);
    // JSON の末尾に NUL が詰めてある場合
    const withNul = Buffer.from(JSON.stringify(j) + '\0\0', 'utf-8').toString('base64');
    expect(decodeMik({ [`${MIK}:beatgrid`]: withNul })!.beats).toEqual(BEATS);
  });

  it('MIK のアトムが1つもなければ null', () => {
    expect(decodeMik({})).toBeNull();
    expect(decodeMik({ [`${APPLE}:iTunSMPB`]: ' 00000000 00000840 000000A0 00000000002F9B20' })).toBeNull();
    // iTunes 形式の initialkey だけでは MIK とは言えない
    expect(decodeMik({ [`${APPLE}:initialkey`]: '3A', [`${APPLE}:energylevel`]: '7' })).toBeNull();
    expect(decodeMik({ 'com.serato.dj:markers': 'AAAA' })).toBeNull();
    expect(decodeMik(null as unknown as Record<string, string>)).toBeNull();
  });

  it('一部のアトムだけでも、あるものは読んで、ないものは null／空', () => {
    const t = decodeMik({ [`${MIK}:key`]: FULL[`${MIK}:key`] });
    expect(t).toMatchObject({ tempo: null, beats: null, cues: [], key: '3A', energy: null });
  });

  it('壊れた中身は、その項目だけ捨てて例外にしない', () => {
    const t = decodeMik({
      [`${MIK}:beatgrid`]: '!!!not base64!!!',
      [`${MIK}:cuepoints`]: Buffer.from('{broken json').toString('base64'),
      [`${MIK}:key`]: Buffer.from('[1,2,3]').toString('base64'), // オブジェクトでない
      [`${MIK}:energy`]: '',
    });
    expect(t).toEqual({ tempo: null, beats: null, cues: [], key: null, energy: null, raw: expect.any(Object) });
  });

  it('beats に数でないものが混じれば拍の一覧ごと null（添字がずれるので一部だけは拾わない）', () => {
    const bad = decodeMik({ [`${MIK}:beatgrid`]: b64json({ tempo: 120, beats: [0.1, 'x', 0.7] }) });
    expect(bad!.beats).toBeNull();
    expect(bad!.tempo).toBe(120);
    expect(decodeMik({ [`${MIK}:beatgrid`]: b64json({ tempo: 120, beats: [] }) })!.beats).toBeNull();
    expect(decodeMik({ [`${MIK}:beatgrid`]: b64json({ tempo: 0, beats: BEATS }) })!.tempo).toBeNull();
    expect(decodeMik({ [`${MIK}:beatgrid`]: b64json({ tempo: '120', beats: BEATS }) })!.tempo).toBeNull();
  });

  it('cues：時刻が数でないものは飛ばし、名前がなければ「Cue 番号」、日本語の名前も読める', () => {
    const t = decodeMik({
      [`${MIK}:cuepoints`]: b64json({ cues: [{ name: 'サビ', time: 1000 }, { name: 'x', time: 'a' }, null, { time: 2500 }, 5] }, 76),
    });
    expect(t!.cues).toEqual([
      { name: 'サビ', timeMs: 1000 },
      { name: 'Cue 4', timeMs: 2500 },
    ]);
  });

  it('key・energy は、MIK の JSON が読めないとき initialkey・energylevel で補う', () => {
    const t = decodeMik({
      [`${MIK}:beatgrid`]: FULL[`${MIK}:beatgrid`],
      [`${APPLE}:initialkey`]: ' 4A ',
      [`${APPLE}:energylevel`]: '8',
    });
    expect(t!.key).toBe('4A');
    expect(t!.energy).toBe(8);
    // 数でない energylevel は無視
    expect(decodeMik({ [`${MIK}:beatgrid`]: FULL[`${MIK}:beatgrid`], [`${APPLE}:energylevel`]: 'high' })!.energy).toBeNull();
    // JSON があればそちらが先
    expect(decodeMik({ ...FULL, [`${APPLE}:initialkey`]: '9B' })!.key).toBe('3A');
  });

  it('base64 に包まれていない素の JSON も読む', () => {
    expect(decodeMik({ [`${MIK}:key`]: '{"key":"5A"}' })!.key).toBe('5A');
  });

  it('大きな拍の一覧（500拍・改行入り）', () => {
    const beats = Array.from({ length: 500 }, (_, i) => 0.2457766251 + i * 0.4511287117);
    const t = decodeMik({ [`${MIK}:beatgrid`]: b64json({ tempo: 133, beats }, 72) });
    expect(t!.beats).toEqual(beats);
  });
});
