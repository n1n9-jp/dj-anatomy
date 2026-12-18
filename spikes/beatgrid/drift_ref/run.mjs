import fs from 'node:fs'; import { drift } from './drift.mjs';
const ref = fs.existsSync('/tmp/r2/ref/ref.json') ? JSON.parse(fs.readFileSync('/tmp/r2/ref/ref.json')) : {};
for (const nm of process.argv.slice(2)) {
  const fx = nm.startsWith('fx'); const path = fx && fs.existsSync(`/tmp/r2/fx/${nm}.f32`) ? `/tmp/r2/fx/${nm}.f32` : `/tmp/r2/out/${nm}.chrome44100.f32`;
  const j = JSON.parse(fs.readFileSync(`/tmp/r2/out/${nm}.beats.json`));
  const buf = fs.readFileSync(path); const inter = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
  const n = inter.length / 2, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = inter[2 * i]; R[i] = inter[2 * i + 1]; }
  const t0 = performance.now(); const res = drift([L, R], j.sr, Float64Array.from(j.beats), 0); const ms = performance.now() - t0;
  const cnt = {}; res.forEach(r => cnt[r.status] = (cnt[r.status] || 0) + 1);
  let stDiff = 0, maxD = 0;
  if (ref[nm]) res.forEach((r, i) => { const q = ref[nm][i]; if (q.status !== r.status) { stDiff++; console.log('  状態が違う', r.fromBeat, q.status, r.status, q.med?.toFixed(2), r._med?.toFixed(2), q.ci?.toFixed(2), r._ci?.toFixed(2)); }
    if (q.med !== undefined && r._med !== undefined) maxD = Math.max(maxD, Math.abs(q.med - r._med)); });
  console.log(nm, (n / j.sr).toFixed(1) + 's', ms.toFixed(0) + 'ms', JSON.stringify(cnt), ref[nm] ? `状態の不一致 ${stDiff}、中央値の差の最大 ${maxD.toFixed(3)}ms` : '',
    fx ? res.map(r => r.status + (r.offsetMs != null ? r.offsetMs.toFixed(1) : '')).join(' ') : '');
}
