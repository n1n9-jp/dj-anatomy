// ずれの判定（src/analysis/drift.ts）を、Chrome でデコードした試験曲 fx-drift.m4a で確かめる。
// fx-drift：128BPM、グリッド上の30秒（64拍目）以降だけ音が +120ms 遅れる（tools/fixtures.md）。
// 試験曲は /home/claude/fixtures にある時だけ（なければ skip）。環境変数 FIXTURES で場所を変えられる。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const FIX = process.env.FIXTURES || '/home/claude/fixtures';

export const tests = {
  'fx-drift.m4a：前半 ok（約0ms）、後半 off（約+120ms）': async (ctx) => {
    const m4a = path.join(FIX, 'fx-drift.m4a'), truthPath = path.join(FIX, 'fx-drift.truth.json');
    if (!fs.existsSync(m4a) || !fs.existsSync(truthPath)) ctx.skip(`${FIX} に fx-drift がない`);
    const truth = JSON.parse(fs.readFileSync(truthPath, 'utf8'));
    const beats = truth.tags.beatgrid.beats;
    const { page, errors } = await ctx.open('/test/support/blank.html');
    const r = await page.evaluate(async (b64, beats) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const ac = new AudioContext({ sampleRate: 44100 });
      const buf = await ac.decodeAudioData(bytes.buffer);
      await ac.close();
      const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
      const { analyzeDrift } = await import('/src/analysis/drift.ts');
      const t0 = performance.now();
      const segs = analyzeDrift(channels, buf.sampleRate, Float64Array.from(beats), 0);
      return { segs, ms: performance.now() - t0, sr: buf.sampleRate, sec: buf.duration };
    }, fs.readFileSync(m4a).toString('base64'), beats);
    console.log(`    ${r.sec.toFixed(1)}s ${r.sr}Hz ${r.ms.toFixed(0)}ms ` +
      r.segs.map((s) => `${s.fromBeat}-${s.toBeat}:${s.status}${s.offsetMs == null ? '' : s.offsetMs.toFixed(1)}`).join(' '));
    for (const s of r.segs) {
      if (s.toBeat - s.fromBeat < 16) continue; // 終わりの短い区間は対象外
      if (s.toBeat <= 64) { assert.equal(s.status, 'ok', `${s.fromBeat}`); assert.ok(Math.abs(s.offsetMs) <= 2, `${s.fromBeat}: ${s.offsetMs}`); }
      else { assert.equal(s.status, 'off', `${s.fromBeat}`); assert.ok(Math.abs(s.offsetMs - 120) <= 10, `${s.fromBeat}: ${s.offsetMs}`); }
    }
    assert.deepEqual(errors, []);
  },
};
