/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseM4a } from '../../src/track/mp4';

// ---------- 最小の m4a を組み立てる道具 ----------
const enc = new TextEncoder();
const u32 = (n: number) => Uint8Array.of((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const fourcc = (s: string) => Uint8Array.from(s, c => c.charCodeAt(0)); // '©' は 0xA9 になる
const cat = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};
const box = (type: string, ...body: Uint8Array[]) => {
  const b = cat(...body);
  return cat(u32(8 + b.length), fourcc(type), b);
};
const fullBox = (type: string, ...body: Uint8Array[]) => box(type, u32(0), ...body);
const textData = (s: string, type = 1) => box('data', Uint8Array.of(0, 0, 0, type), u32(0), enc.encode(s));
const free = (mean: string, name: string, value: string, type = 1) =>
  box('----', fullBox('mean', enc.encode(mean)), fullBox('name', enc.encode(name)), textData(value, type));
const atom = (type: string, value: string) => box(type, textData(value));

const b64 = (o: unknown, line = 76) => Buffer.from(JSON.stringify(o)).toString('base64').replace(new RegExp(`(.{${line}})`, 'g'), '$1\n') + '\n';
const BEATS = [0.25, 0.75, 1.25, 1.75];
const MIK = 'com.mixedinkey.mixedinkey';
const SMPB = ' 00000000 00000840 000000A0 00000000002F9B20 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000';

function mdhd(timescale: number, v = 0) {
  return v === 1
    ? box('mdhd', Uint8Array.of(1, 0, 0, 0), new Uint8Array(16), u32(timescale), new Uint8Array(8))
    : fullBox('mdhd', u32(0), u32(0), u32(timescale), u32(0), u32(0));
}
const hdlr = (h: string) => fullBox('hdlr', u32(0), fourcc(h), new Uint8Array(12), Uint8Array.of(0));
const stts = (entries: [number, number][]) => fullBox('stts', u32(entries.length), ...entries.map(([c, d]) => cat(u32(c), u32(d))));
const trak = (handler: string, timescale: number, entries: [number, number][], v = 0) =>
  box('trak', box('mdia', mdhd(timescale, v), hdlr(handler), box('minf', box('stbl', stts(entries)))));

interface Opts {
  mdatPayload?: Uint8Array;
  items?: Uint8Array[];
  tracks?: Uint8Array[];
  moovFirst?: boolean;
  metaFull?: boolean;
}
function buildM4a(o: Opts = {}) {
  const ftyp = box('ftyp', fourcc('M4A '), u32(0), fourcc('M4A '), fourcc('mp42'));
  const mdat = box('mdat', o.mdatPayload ?? Uint8Array.from({ length: 100 }, (_, i) => i));
  const items = o.items ?? [
    atom('\u00a9nam', 'タイトル Song'),
    atom('\u00a9ART', 'the deep'),
    free('com.apple.iTunes', 'iTunSMPB', SMPB),
    free('com.apple.iTunes', 'initialkey', '3A'),
    free('com.apple.iTunes', 'energylevel', '7'),
    free(MIK, 'beatgrid', b64({ source: 'mixedinkey', tempo: 120, algorithm: 12, beats: BEATS })),
    free(MIK, 'cuepoints', b64({ algorithm: 14, cues: [{ name: 'Cue 1', time: 250 }, { name: 'Cue 2', time: 8250.5 }] })),
    free(MIK, 'key', b64({ key: '3A' })),
    free(MIK, 'energy', b64({ energyLevel: 7 })),
  ];
  const hdlrMeta = fullBox('hdlr', u32(0), fourcc('mdir'), new Uint8Array(12), Uint8Array.of(0));
  const meta = o.metaFull === false ? box('meta', hdlrMeta, box('ilst', ...items)) : fullBox('meta', hdlrMeta, box('ilst', ...items));
  const tracks = o.tracks ?? [trak('soun', 44100, [[3, 1024], [1, 512]])];
  const moov = box('moov', box('mvhd', new Uint8Array(100)), ...tracks, box('udta', meta));
  return o.moovFirst ? cat(ftyp, moov, mdat) : cat(ftyp, mdat, moov);
}

const MDAT_OFFSET = 24 + 8; // ftyp(24)＋mdat ヘッダー(8)

describe('parseM4a：組み立てた最小の m4a', () => {
  it('タイトル・アーティスト・iTunSMPB・stts・timescale・mdat・MIK を読む', () => {
    const info = parseM4a(buildM4a());
    expect(info.title).toBe('タイトル Song');
    expect(info.artist).toBe('the deep');
    expect(info.smpb).toEqual({ priming: 0x840, padding: 0xa0, originalSamples: 0x2f9b20 });
    expect(info.sttsSamples).toBe(3 * 1024 + 512);
    expect(info.timescale).toBe(44100);
    expect(info.mdat).toEqual({ offset: MDAT_OFFSET, length: 100 }); // 本体のみ（ヘッダー8バイトを含まない）
    expect(info.mik).toMatchObject({ tempo: 120, beats: BEATS, key: '3A', energy: 7 });
    expect(info.mik!.cues).toEqual([{ name: 'Cue 1', timeMs: 250 }, { name: 'Cue 2', timeMs: 8250.5 }]);
  });

  it('raw は "mean:name" → 値の文字列（改行や先頭の空白もそのまま）', () => {
    const raw = parseM4a(buildM4a()).mik!.raw;
    expect(Object.keys(raw).sort()).toEqual([
      'com.apple.iTunes:energylevel', 'com.apple.iTunes:iTunSMPB', 'com.apple.iTunes:initialkey',
      `${MIK}:beatgrid`, `${MIK}:cuepoints`, `${MIK}:energy`, `${MIK}:key`,
    ]);
    expect(raw['com.apple.iTunes:iTunSMPB']).toBe(SMPB);
    expect(raw[`${MIK}:key`]).toBe(b64({ key: '3A' }));
    expect(raw[`${MIK}:key`]).toMatch(/\n$/);
  });

  it('Uint8Array が大きな ArrayBuffer の途中（byteOffset≠0）でも読める', () => {
    const m = buildM4a();
    const big = new Uint8Array(m.length + 37);
    big.set(m, 13);
    const info = parseM4a(big.subarray(13, 13 + m.length));
    expect(info.title).toBe('タイトル Song');
    expect(info.mdat).toEqual({ offset: MDAT_OFFSET, length: 100 });
    expect(info.mik!.tempo).toBe(120);
  });

  it('moov が mdat より前でも読める。mdat の offset は moov の分だけずれる', () => {
    const a = buildM4a({ moovFirst: true });
    const info = parseM4a(a);
    expect(info.sttsSamples).toBe(3584);
    expect(info.mdat!.length).toBe(100);
    expect(Array.from(a.subarray(info.mdat!.offset, info.mdat!.offset + 3))).toEqual([0, 1, 2]);
    expect(a.length - (info.mdat!.offset + info.mdat!.length)).toBe(0);
  });

  it('mdat の範囲：64ビット大きさ（size=1）と、size=0（末尾まで）', () => {
    const payload = Uint8Array.from({ length: 50 }, (_, i) => 200 - i);
    const ftyp = box('ftyp', fourcc('M4A '), u32(0));
    const big = cat(u32(1), fourcc('mdat'), u32(0), u32(16 + payload.length), payload);
    let info = parseM4a(cat(ftyp, big));
    expect(info.mdat).toEqual({ offset: ftyp.length + 16, length: 50 });
    const zero = cat(u32(0), fourcc('mdat'), payload);
    info = parseM4a(cat(ftyp, zero));
    expect(info.mdat).toEqual({ offset: ftyp.length + 8, length: 50 });
  });

  it('mdat が複数あれば一番大きいもの', () => {
    const a = cat(box('ftyp', fourcc('M4A ')), box('mdat', new Uint8Array(10)), box('mdat', new Uint8Array(300)), box('mdat', new Uint8Array(20)));
    expect(parseM4a(a).mdat).toEqual({ offset: 12 + (8 + 10) + 8, length: 300 });
  });

  it('mdhd のバージョン1（64ビット）の timescale と、複数トラックから音声を選ぶ', () => {
    const tracks = [trak('vide', 90000, [[10, 3000]]), trak('soun', 48000, [[2, 1024]], 1)];
    const info = parseM4a(buildM4a({ tracks }));
    expect(info.timescale).toBe(48000);
    expect(info.sttsSamples).toBe(2048);
  });

  it('QuickTime 形式の meta（version/flags なし）も読める', () => {
    const info = parseM4a(buildM4a({ metaFull: false }));
    expect(info.title).toBe('タイトル Song');
    expect(info.mik!.key).toBe('3A');
  });

  it('©nam・©ART・iTunSMPB がなければ null。MIK がなければ mik も null', () => {
    const info = parseM4a(buildM4a({ items: [free('com.apple.iTunes', 'initialkey', '3A'), atom('\u00a9too', 'Lavf')] }));
    expect(info).toMatchObject({ title: null, artist: null, smpb: null, mik: null });
    expect(info.sttsSamples).toBe(3584);
  });

  it('同じ名前が2つあれば最初のものを採る。空のタイトルは null', () => {
    const items = [atom('\u00a9nam', ''), free('x', 'y', 'first'), free('x', 'y', 'second'), free(MIK, 'key', b64({ key: '1A' }))];
    const info = parseM4a(buildM4a({ items }));
    expect(info.title).toBeNull();
    expect(info.mik!.raw['x:y']).toBe('first');
  });

  it('データ型 0（暗黙）の UTF-8 の文字列も読む。バイナリ（画像など）は raw に入れない', () => {
    const items = [free(MIK, 'key', b64({ key: '2B' }), 0), box('----', fullBox('mean', enc.encode('m')), fullBox('name', enc.encode('bin')), box('data', u32(0), u32(0), Uint8Array.of(0xff, 0xfe, 0x80))),
      box('covr', box('data', u32(13), u32(0), Uint8Array.of(0xff, 0xd8, 0xff)))];
    const info = parseM4a(buildM4a({ items }));
    expect(info.mik!.key).toBe('2B');
    expect(Object.keys(info.mik!.raw)).toEqual([`${MIK}:key`]);
  });

  it('iTunSMPB の読み間違いを避ける：形式が違えば null', () => {
    for (const bad of ['', 'garbage', ' 00000000 00000840', ' 00000000 zzzz 000000A0 0000000000000100', ' 00000000 00000840 000000A0 -5']) {
      const info = parseM4a(buildM4a({ items: [free('com.apple.iTunes', 'iTunSMPB', bad), free(MIK, 'key', b64({ key: '1A' }))] }));
      expect(info.smpb, JSON.stringify(bad)).toBeNull();
    }
    // 小文字の16進、余分な空白・改行は許す
    const ok = parseM4a(buildM4a({ items: [free('com.apple.iTunes', 'iTunSMPB', '\n 00000000  000008c0 0000002e 00000000000a1b2c\n')] }));
    expect(ok.smpb).toEqual({ priming: 0x8c0, padding: 0x2e, originalSamples: 0xa1b2c });
  });
});

describe('parseM4a：壊れた・欠けた入力でも例外にしない', () => {
  const emptyInfo = { title: null, artist: null, smpb: null, sttsSamples: null, timescale: null, mdat: null, mik: null };

  it('空・短すぎる・ゴミ', () => {
    expect(parseM4a(new Uint8Array(0))).toEqual(emptyInfo);
    expect(parseM4a(Uint8Array.of(0, 0, 0))).toEqual(emptyInfo);
    expect(parseM4a(new Uint8Array(1000))).toEqual(emptyInfo); // 全部ゼロ（size=0 のボックスが延々と続く形）
    expect(parseM4a(new Uint8Array(1000).fill(0xff))).toEqual(emptyInfo);
    expect(parseM4a(enc.encode('ID3\x03\x00\x00\x00\x00\x00\x00 this is an mp3'))).toEqual(emptyInfo);
    let seed = 12345; // 決まった疑似乱数
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >>> 8;
    for (let i = 0; i < 200; i++) {
      const g = Uint8Array.from({ length: 64 + (i % 200) }, () => rnd() & 255);
      expect(() => parseM4a(g)).not.toThrow();
    }
  });

  it('どこで切れていても例外にならず、読めた分は正しい', () => {
    const full = buildM4a({ moovFirst: true });
    const ref = parseM4a(full);
    let gotTitle = 0;
    for (let n = 0; n < full.length; n++) {
      const info = parseM4a(full.subarray(0, n));
      if (info.title !== null) { expect(info.title).toBe(ref.title); gotTitle++; }
      if (info.sttsSamples !== null) expect(info.sttsSamples).toBe(ref.sttsSamples);
      if (info.smpb !== null) expect(info.smpb).toEqual(ref.smpb);
      if (info.mik !== null) for (const [k, v] of Object.entries(info.mik.raw)) expect(v, k).toBe(ref.mik!.raw[k]);
    }
    expect(gotTitle).toBeGreaterThan(0); // moov が途中で切れても、前の方のタグは取れる
  });

  it('どの1バイトを壊しても例外にならない（0x00・0xFF・0x80）', () => {
    const full = buildM4a();
    for (let i = 0; i < full.length; i++) {
      for (const v of [0x00, 0xff, 0x80]) {
        const a = full.slice();
        a[i] = v;
        expect(() => parseM4a(a), `byte ${i} = ${v}`).not.toThrow();
      }
    }
  });

  it('mdat が途中で切れていれば、範囲は null（切れた範囲でハッシュを取らせない）。タグは読める', () => {
    const a = buildM4a({ moovFirst: true });
    const cut = a.subarray(0, a.length - 10);
    const info = parseM4a(cut);
    expect(info.mdat).toBeNull();
    expect(info.title).toBe('タイトル Song');
    expect(info.sttsSamples).toBe(3584);
  });

  it('壊れた stts（個数が表より多い）は合計を入れない。timescale は読める', () => {
    const bad = box('trak', box('mdia', mdhd(44100), hdlr('soun'), box('minf', box('stbl', fullBox('stts', u32(1000), u32(1), u32(1024))))));
    const info = parseM4a(buildM4a({ tracks: [bad] }));
    expect(info.sttsSamples).toBeNull();
    expect(info.title).toBe('タイトル Song');
  });

  it('1つのアイテムが壊れていても、ほかのアイテムは読める', () => {
    const brokenItem = box('----', fullBox('mean', enc.encode('m'))); // name と data がない
    const noData = box('\u00a9nam');
    const tooShort = box('\u00a9ART', box('data', Uint8Array.of(0, 0, 0)));
    const items = [brokenItem, noData, tooShort, free('com.apple.iTunes', 'iTunSMPB', SMPB), free(MIK, 'beatgrid', 'not base64!')];
    const info = parseM4a(buildM4a({ items }));
    expect(info.title).toBeNull();
    expect(info.artist).toBeNull();
    expect(info.smpb).toEqual({ priming: 0x840, padding: 0xa0, originalSamples: 0x2f9b20 });
    expect(info.mik).toMatchObject({ tempo: null, beats: null }); // MIK のアトムはあるが読めない
  });

  it('大きさが親からはみ出すアトム・大きさ 8 未満のアトム', () => {
    const lie = cat(u32(0x7fffffff), fourcc('ilst'), new Uint8Array(20));
    expect(() => parseM4a(cat(box('ftyp', fourcc('M4A ')), box('moov', lie)))).not.toThrow();
    const tiny = cat(u32(4), fourcc('moov'), new Uint8Array(40));
    expect(parseM4a(tiny)).toEqual(emptyInfo);
  });

  it('入れ子が深すぎても止まる', () => {
    let b = box('free', new Uint8Array(4));
    for (let i = 0; i < 5000; i++) b = box('trak', b);
    expect(() => parseM4a(cat(box('ftyp', fourcc('M4A ')), box('moov', b)))).not.toThrow();
  });
});

// ---------- 実物：DJ_SONGS があれば deep・tokyo を dump-tags.mjs の値と突き合わせる ----------
const SONGS = process.env.DJ_SONGS;
const dumpTool = fileURLToPath(new URL('../../../tools/dump-tags.mjs', import.meta.url));
const files = SONGS ? ['deep.m4a', 'tokyo.m4a'].map(f => `${SONGS}/${f}`) : [];
const haveAll = files.length > 0 && files.every(f => existsSync(f)) && existsSync(dumpTool);

interface DumpItem { atom: string; name?: string; mean?: string; value?: unknown; decoded?: { base64json?: Record<string, unknown> } }
interface Dump {
  file: string;
  fileSize: number;
  mp4: { boxes: string[]; ilst: DumpItem[] };
  summary: {
    audioTrack: { timescale: number; sttsSamples: number };
    iTunSMPB: { priming: number; padding: number; originalSamples: number };
    beatgrid: { tempo: number };
  };
}

describe.skipIf(!haveAll)('parseM4a：実物（DJ_SONGS）を dump-tags.mjs の値と比べる', () => {
  const dumps: Dump[] = haveAll
    ? JSON.parse(execFileSync(process.execPath, [dumpTool, '--json', ...files], { maxBuffer: 1 << 28 }).toString('utf-8'))
    : [];

  it.each(['deep.m4a', 'tokyo.m4a'])('%s', name => {
    const d = dumps.find(x => x.file.endsWith(name))!;
    expect(d).toBeDefined();
    const buf = readFileSync(`${SONGS}/${name}`);
    const info = parseM4a(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
    const item = (n: string) => d.mp4.ilst.find(i => i.name === n || i.atom === n);
    const json = (n: string) => item(n)?.decoded?.base64json as Record<string, any> | undefined;

    // タイトル・アーティスト
    expect(info.title).toBe((item('\u00a9nam')?.value as string | undefined) ?? null);
    expect(info.artist).toBe(item('\u00a9ART')!.value);
    expect(info.artist).not.toBeNull();

    // iTunSMPB・stts・timescale
    expect(info.smpb).toEqual({ priming: d.summary.iTunSMPB.priming, padding: d.summary.iTunSMPB.padding, originalSamples: d.summary.iTunSMPB.originalSamples });
    expect(info.sttsSamples).toBe(d.summary.audioTrack.sttsSamples);
    expect(info.timescale).toBe(d.summary.audioTrack.timescale);
    const s = info.smpb!;
    expect(s.priming + s.originalSamples + s.padding).toBe(info.sttsSamples); // 3つの合計が stts と一致する（docs/spikes/tags.md）

    // mdat：ボックス一覧（トップレベルの大きさ）から、本体の位置と長さを割り出して比べる
    let pos = 0;
    let want: { offset: number; length: number } | null = null;
    for (const line of d.mp4.boxes.filter(l => !l.split(' ')[0].includes('/'))) {
      const m = /^(\w+) \((\d+)\)$/.exec(line)!;
      const size = Number(m[2]);
      if (m[1] === 'mdat') {
        const hdr = buf.readUInt32BE(pos) === 1 ? 16 : 8; // 実物は64ビット大きさ（ヘッダー16バイト）
        want = { offset: pos + hdr, length: size - hdr };
      }
      pos += size;
    }
    expect(want!.offset).toBeGreaterThan(8);
    expect(pos).toBe(d.fileSize); // トップレベルのボックスでファイルがちょうど埋まる
    expect(info.mdat).toEqual(want);

    // MIK
    const mik = info.mik!;
    expect(mik).not.toBeNull();
    const bg = json('beatgrid')!;
    expect(mik.tempo).toBe(bg.tempo);
    expect(mik.tempo).toBe(d.summary.beatgrid.tempo);
    expect(mik.beats).toEqual(bg.beats);
    expect(mik.beats!.length).toBeGreaterThan(100);
    expect(mik.cues).toEqual(json('cuepoints')!.cues.map((c: { name: string; time: number }) => ({ name: c.name, timeMs: c.time })));
    expect(mik.cues.length).toBeGreaterThanOrEqual(3);
    expect(mik.key).toBe(json('key')!.key);
    expect(mik.energy).toBe(json('energy')!.energyLevel);
    expect(mik.key).toBe(item('initialkey')!.value);
    expect(String(mik.energy)).toBe(item('energylevel')!.value);

    // raw：dump-tags が読んだ「----」と同じ（mean:name → 値）
    const free = d.mp4.ilst.filter(i => i.atom === '----' && typeof i.value === 'string');
    expect(Object.keys(mik.raw).sort()).toEqual(free.map(i => `${i.mean}:${i.name}`).sort());
    for (const i of free) expect(mik.raw[`${i.mean}:${i.name}`]).toBe(i.value);
  });
});
