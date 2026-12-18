import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { analyzeDrift, analyzeDriftDetail, DRIFT_PARAMS as P } from '../../src/analysis/drift';

// ---- 合成曲：キック（各拍）＋裏拍のハイハット ----
/** 決まった種の乱数（xorshift32） */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; };
}
function kick(u: number): number {
  const ph = 2 * Math.PI * (45 * u + 110 * 0.025 * (1 - Math.exp(-u / 0.025)));
  const body = 0.9 * Math.exp(-u / 0.11) * Math.sin(ph) * Math.min(1, u / 0.001);
  const click = u > 0.02 ? 0 : 0.7 * Math.exp(-u / 0.0025) * Math.sin(2 * Math.PI * 4200 * u) * Math.min(1, u / 0.0002);
  return body + click;
}
interface Synth { channels: Float32Array[]; beats: Float64Array }
/** shiftFromBeat 以降の拍の音だけ shiftSec 遅らせる（グリッド＝beats は動かさない） */
function synth(sr: number, opt: { bpm?: number; sec?: number; first?: number; shiftFromBeat?: number; shiftSec?: number; hat?: number } = {}): Synth {
  const bpm = opt.bpm ?? 128, sec = opt.sec ?? 60, first = opt.first ?? 0.25;
  const I = 60 / bpm, n = Math.floor(sec * sr);
  const L = new Float32Array(n), R = new Float32Array(n);
  const beats: number[] = [];
  for (let t = first; t < sec; t += I) beats.push(t);
  const noise = rng(12345);
  const add = (t0: number, fn: (u: number) => number, len: number, gain: number, pan: number) => {
    const i0 = Math.round(t0 * sr), m = Math.floor(len * sr);
    for (let j = 0; j < m && i0 + j < n; j++) {
      if (i0 + j < 0) continue;
      const v = fn(j / sr) * gain;
      L[i0 + j] += v * (1 - pan); R[i0 + j] += v * (1 + pan);
    }
  };
  beats.forEach((b, k) => {
    const sh = opt.shiftFromBeat !== undefined && k >= opt.shiftFromBeat ? (opt.shiftSec ?? 0) : 0;
    // キック：155→45Hz に下がる正弦波＋立ち上がりのクリック（tools/make-fixture.mjs と同じ形）
    add(b + sh, kick, 0.45, k % 4 === 0 ? 0.65 : 0.5, 0);
    // 裏拍のハイハット：減衰するノイズ（高域寄りにするため差分を取る）
    let last = 0;
    add(b + sh + I / 2, u => { const x = noise(); const y = x - last; last = x; return y * Math.exp(-u / 0.03); }, 0.08, opt.hat ?? 0.05, 0.1);
  });
  return { channels: [L, R], beats: Float64Array.from(beats) };
}

/** test/browser/analysis-worker.test.mjs の makeSong と同じ作りの曲：124BPM、低い正弦波だけのキック（120→50Hz、
 *  クリックなし）＋白色雑音の裏拍ハイハット（40ms、高域に寄せない）＋パッド。キックは広帯域のフラックスが小さく、
 *  ハイハットの 1/3 ほどにしかならない。shiftFromBeat 以降の拍の音だけ shiftSec 遅らせる */
function synthSineKick(sr: number, opt: { sec?: number; hat?: number; shiftFromBeat?: number; shiftSec?: number } = {}): Synth {
  const sec = opt.sec ?? 60, I = 60 / 124, first = 0.12, n = Math.round(sec * sr), hat = opt.hat ?? 0.15;
  const L = new Float32Array(n), R = new Float32Array(n);
  const pad = [220, 277.2, 329.6, 1200];
  for (let i = 0; i < n; i++) {
    let p = 0; for (const f of pad) p += Math.sin(2 * Math.PI * f * i / sr);
    L[i] = 0.05 * p; R[i] = 0.045 * p;
  }
  const noise = rng(4242);
  const beats: number[] = [];
  for (let k = 0; first + k * I < sec - 0.5; k++) beats.push(first + k * I);
  beats.forEach((b, k) => {
    const sh = opt.shiftFromBeat !== undefined && k >= opt.shiftFromBeat ? (opt.shiftSec ?? 0) : 0;
    const i0 = Math.round((b + sh) * sr);
    for (let j = 0; j < Math.round(0.3 * sr) && i0 + j < n; j++) {
      const u = j / sr;
      const v = 0.6 * Math.sin(2 * Math.PI * (50 * u + 70 * 0.06 * (1 - Math.exp(-u / 0.06)))) * Math.exp(-u / 0.1);
      L[i0 + j] += v; R[i0 + j] += v;
    }
    const h0 = Math.round((b + sh + I / 2) * sr);
    for (let j = 0; j < Math.round(0.04 * sr) && h0 + j < n; j++) {
      const e = Math.exp(-j / sr / 0.012);
      L[h0 + j] += hat * noise() * e; R[h0 + j] += hat * noise() * e;
    }
  });
  return { channels: [L, R], beats: Float64Array.from(beats) };
}

describe('analyzeDrift：合成曲', () => {
  for (const sr of [44100, 48000]) {
    it(`${sr}Hz：30秒（64拍目）以降を +120ms 遅らせると、前半 ok・後半 off`, () => {
      const s = synth(sr, { shiftFromBeat: 64, shiftSec: 0.12 });
      let last = -1, calls = 0;
      const r = analyzeDrift(s.channels, sr, s.beats, 0, x => { expect(x).toBeGreaterThanOrEqual(last); last = x; calls++; })!;
      expect(calls).toBeGreaterThan(10); expect(last).toBe(1);
      expect(r).not.toBeNull();
      // 区間は抜けなく続く
      expect(r[0]!.fromBeat).toBe(0); expect(r[r.length - 1]!.toBeat).toBe(s.beats.length - 1);
      for (let i = 1; i < r.length; i++) expect(r[i]!.fromBeat).toBe(r[i - 1]!.toBeat);
      for (const seg of r) {
        if (seg.toBeat - seg.fromBeat < 16) continue; // 終わりの短い区間は対象外
        if (seg.toBeat <= 64) { expect(seg.status, `${seg.fromBeat}`).toBe('ok'); expect(Math.abs(seg.offsetMs!)).toBeLessThanOrEqual(2); }
        else { expect(seg.status, `${seg.fromBeat}`).toBe('off'); expect(Math.abs(seg.offsetMs! - 120)).toBeLessThanOrEqual(10); }
      }
    });
  }

  it('裏拍のハイハットがキックと同じくらい強くても、低域の強いキックを拍に取る（規則 c）', () => {
    const s = synth(44100, { shiftFromBeat: 64, shiftSec: 0.12, hat: 0.085 });
    const r = analyzeDrift(s.channels, 44100, s.beats, 0)!;
    for (const seg of r) {
      if (seg.toBeat - seg.fromBeat < 16) continue;
      if (seg.toBeat <= 64) expect(seg).toMatchObject({ status: 'ok' });
      else { expect(seg.status).toBe('off'); expect(Math.abs(seg.offsetMs! - 120)).toBeLessThanOrEqual(10); }
    }
  });

  for (const hat of [0.15, 0.3]) {
    it(`低い正弦波だけのキック＋広帯域で3倍以上強い裏拍のハイハット（hat ${hat}）でも、半拍ずれの off にしない（規則 c'）`, () => {
      // 以前は広帯域で一番強いハイハットだけが候補になり、全区間が約 +244ms（半拍）の off になっていた
      const s = synthSineKick(48000, { hat });
      const r = analyzeDriftDetail(s.channels, 48000, s.beats, 0)!;
      for (const seg of r) {
        if (seg.toBeat - seg.fromBeat < 16) continue;
        expect(seg.status, `${seg.fromBeat}`).toBe('ok'); expect(Math.abs(seg.offsetMs!), `${seg.fromBeat}`).toBeLessThanOrEqual(2);
      }
    });
  }

  it("同じ曲で64拍目以降を +120ms 遅らせると、前半 ok・後半 off（規則 c' のあとも本当のずれは見つける）", () => {
    const s = synthSineKick(44100, { hat: 0.15, shiftFromBeat: 64, shiftSec: 0.12 });
    const r = analyzeDrift(s.channels, 44100, s.beats, 0)!;
    for (const seg of r) {
      if (seg.toBeat - seg.fromBeat < 16) continue;
      if (seg.toBeat <= 64) { expect(seg.status, `${seg.fromBeat}`).toBe('ok'); expect(Math.abs(seg.offsetMs!)).toBeLessThanOrEqual(2); }
      else { expect(seg.status, `${seg.fromBeat}`).toBe('off'); expect(Math.abs(seg.offsetMs! - 120)).toBeLessThanOrEqual(10); }
    }
  });

  it('ずらさない曲は全区間 ok（終わりの短い区間を除く）', () => {
    const s = synth(44100);
    const r = analyzeDrift(s.channels, 44100, s.beats, 0)!;
    for (const seg of r) if (seg.toBeat - seg.fromBeat >= 16) { expect(seg.status).toBe('ok'); expect(Math.abs(seg.offsetMs!)).toBeLessThanOrEqual(2); }
  });

  it('downbeatIndex で区間の境目が動き、頭の端数も1区間になる', () => {
    const s = synth(44100, { sec: 20 });
    const r = analyzeDrift(s.channels, 44100, s.beats, 5)!;
    expect(r[0]).toMatchObject({ fromBeat: 0, toBeat: 5, status: 'unknown', offsetMs: null });
    expect(r[1]!.fromBeat).toBe(5); expect(r[1]!.toBeat).toBe(21);
    const r2 = analyzeDrift(s.channels, 44100, s.beats, -11)!; // -11 ≡ 5 (mod 16)
    expect(r2.map(x => x.fromBeat)).toEqual(r.map(x => x.fromBeat));
  });

  it('拍がない・9未満なら null', () => {
    const s = synth(44100, { sec: 10 });
    expect(analyzeDrift(s.channels, 44100, null, 0)).toBeNull();
    expect(analyzeDrift(s.channels, 44100, s.beats.slice(0, 8), 0)).toBeNull();
    expect(analyzeDrift(s.channels, 44100, s.beats.slice(0, 9), 0)).not.toBeNull();
  });

  it('無音なら全区間 unknown', () => {
    const sr = 44100, n = 30 * sr;
    const beats = Float64Array.from({ length: 60 }, (_, k) => 0.25 + k * 0.46875);
    const r = analyzeDrift([new Float32Array(n), new Float32Array(n)], sr, beats, 0)!;
    expect(r.length).toBeGreaterThan(0);
    for (const seg of r) expect(seg).toMatchObject({ status: 'unknown', offsetMs: null });
  });

  it('音声が1フレームに満たなくても落ちない（全区間 unknown）', () => {
    const beats = Float64Array.from({ length: 20 }, (_, k) => k * 0.5);
    const r = analyzeDrift([new Float32Array(100)], 44100, beats, 0)!;
    for (const seg of r) expect(seg.status).toBe('unknown');
  });

  it('モノラルとステレオ（同じ音を両方に）で結果が同じ', () => {
    const s = synth(44100, { sec: 20 });
    const m = new Float32Array(s.channels[0]!.length);
    for (let i = 0; i < m.length; i++) m[i] = Math.fround(Math.fround(s.channels[0]![i]! / 2) + s.channels[1]![i]! / 2);
    expect(analyzeDriftDetail([m], 44100, s.beats, 0)).toEqual(analyzeDriftDetail(s.channels, 44100, s.beats, 0));
  });
});

// ---- 参照実装（spikes/beatgrid/drift_ref/ref.json）との一致 ----
const here = path.dirname(fileURLToPath(import.meta.url));
const REF = path.resolve(here, '../../../spikes/beatgrid/drift_ref/ref.json');
const OUT = '/tmp/r2/out';
const SONGS = ['deep', 'tokyo', 'family', 'touchme', 'lovewemake', 'loveuinme'];
const haveAudio = fs.existsSync(OUT) && SONGS.every(s => fs.existsSync(`${OUT}/${s}.chrome44100.f32`) && fs.existsSync(`${OUT}/${s}.beats.json`));
interface RefSeg { fromBeat: number; toBeat: number; status: string; offsetMs: number | null; contrast?: number; ci?: number; med?: number }

/** 閾値の近く（仕様の「許す差」）か */
function nearThreshold(q: RefSeg): boolean {
  const near = (v: number | undefined, c: number, e: number) => v !== undefined && Math.abs(v - c) <= e;
  return (q.med !== undefined && near(Math.abs(q.med), P.OK_MS, 1))
    || near(q.ci, P.CI_MAX, 0.5) || near(q.ci, P.CI_OFF_MAX, 0.5)
    || near(q.contrast, P.CONTRAST_MIN, 0.05) || near(q.contrast, P.CONTRAST_OFF, 0.05);
}

describe.skipIf(!haveAudio)('analyzeDrift：参照実装との一致（/tmp/r2/out がある時だけ）', () => {
  const ref = JSON.parse(fs.readFileSync(REF, 'utf8')) as Record<string, RefSeg[]>;
  for (const nm of SONGS) {
    it(nm, () => {
      const j = JSON.parse(fs.readFileSync(`${OUT}/${nm}.beats.json`, 'utf8')) as { sr: number; beats: number[] };
      const buf = fs.readFileSync(`${OUT}/${nm}.chrome44100.f32`);
      const inter = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
      const n = inter.length / 2, L = new Float32Array(n), R = new Float32Array(n);
      for (let i = 0; i < n; i++) { L[i] = inter[2 * i]!; R[i] = inter[2 * i + 1]!; }
      const res = analyzeDriftDetail([L, R], j.sr, Float64Array.from(j.beats), 0)!;
      const q = ref[nm]!;
      expect(res.map(r => [r.fromBeat, r.toBeat])).toEqual(q.map(r => [r.fromBeat, r.toBeat]));
      let maxMed = 0, maxCi = 0;
      res.forEach((r, i) => {
        const e = q[i]!;
        if (!nearThreshold(e)) expect(r.status, `${nm} ${r.fromBeat}`).toBe(e.status);
        if (r.status === e.status && e.offsetMs !== null) expect(Math.abs(r.offsetMs! - e.offsetMs)).toBeLessThanOrEqual(0.5);
        if (e.med !== undefined && r.med !== null) maxMed = Math.max(maxMed, Math.abs(r.med - e.med));
        if (e.ci !== undefined && r.ci !== null) maxCi = Math.max(maxCi, Math.abs(r.ci - e.ci));
      });
      expect(maxMed).toBeLessThanOrEqual(0.5);
      expect(maxCi).toBeLessThanOrEqual(0.5);
    }, 120_000);
  }
});
