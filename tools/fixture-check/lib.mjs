// lib.mjs — check.mjs と priming-variants.mjs の共通部分: クリックの立ち上がりの検出と、ヘッドレス Chrome でのデコード
import fs from 'node:fs';
import http from 'node:http';
import puppeteer from 'puppeteer-core';
import { SR } from '../make-fixture.mjs';

const chromePath = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';

// 2kHz の高域通過（2次バターワース、因果）で低音を除き、truth の付近で |信号| が山の 10% を最初に超える点（サブサンプル補間）を立ち上がりとする
export function highpass(x, fc = 2000) {
  const w0 = 2 * Math.PI * fc / SR, cos = Math.cos(w0), alpha = Math.sin(w0) / (2 * Math.SQRT1_2);
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0, b1 = -(1 + cos) / a0, b2 = b0, a1 = -2 * cos / a0, a2 = (1 - alpha) / a0;
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    y[i] = v; x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
  }
  return y;
}
export function detectOnsets(mono, expected, thr = 0.1) {
  const hp = highpass(mono);
  const res = [];
  for (const t of expected) {
    const a = Math.max(0, Math.floor((t - 0.03) * SR)), b = Math.min(hp.length - 1, Math.ceil((t + 0.03) * SR));
    let peak = 0, pi = a;
    for (let i = a; i <= b; i++) if (Math.abs(hp[i]) > peak) { peak = Math.abs(hp[i]); pi = i; }
    // 山から戻って、山の thr を下回らなくなる直前の点＝最初に超える点（山より前の最後の「thr 未満」の次）
    let i = pi;
    while (i > a && Math.abs(hp[i - 1]) >= thr * peak) i--;
    // i が最初に thr 以上になる点。その1つ前（thr 未満）との間を線形補間
    const y0 = Math.abs(hp[i - 1]), y1 = Math.abs(hp[i]);
    const frac = y1 > y0 ? (thr * peak - y0) / (y1 - y0) : 0;
    res.push((i - 1 + Math.min(1, Math.max(0, frac))) / SR);
  }
  return res;
}
export const stats = errMs => {
  const n = errMs.length, mean = errMs.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(errMs.reduce((s, v) => s + (v - mean) ** 2, 0) / n);
  return { n, meanMs: mean, sdMs: sd, maxAbsMs: Math.max(...errMs.map(Math.abs)), minMs: Math.min(...errMs), maxMs: Math.max(...errMs) };
};
export const fmt = s => `平均 ${s.meanMs.toFixed(3)}ms、標準偏差 ${s.sdMs.toFixed(3)}ms、範囲 ${s.minMs.toFixed(3)}〜${s.maxMs.toFixed(3)}ms、最大絶対値 ${s.maxAbsMs.toFixed(3)}ms（${s.n}拍）`;

// ---------------------------------------------------------------- Chrome
export async function openChrome(files) {
  const page = `<!doctype html><meta charset="utf-8"><script>
window.decodeSong = async (i) => {
  const buf = await (await fetch('/song/' + i)).arrayBuffer();
  const ctx = new OfflineAudioContext(2, 1, 44100);
  const a = await ctx.decodeAudioData(buf.slice(0));
  const n = a.length, mono = new Float32Array(n);
  const c0 = a.getChannelData(0), c1 = a.getChannelData(a.numberOfChannels > 1 ? 1 : 0);
  for (let k = 0; k < n; k++) mono[k] = (c0[k] + c1[k]) / 2;
  const CH = 1 << 20;
  for (let o = 0, part = 0; o < n; o += CH, part++) await fetch('/out/' + i + '/' + part, { method: 'POST', body: mono.slice(o, o + CH).buffer });
  return { sampleRate: a.sampleRate, length: n, channels: a.numberOfChannels, duration: a.duration };
};
window.ready = true;
</script>`;
  const received = {};
  const server = http.createServer((req, res) => {
    const m = req.url.match(/^\/(song|out)\/(\d+)(?:\/(\d+))?$/);
    if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page); }
    if (m && m[1] === 'song') { res.writeHead(200, { 'content-type': 'audio/mp4' }); return fs.createReadStream(files[+m[2]]).pipe(res); }
    if (m && m[1] === 'out' && req.method === 'POST') {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => { (received[+m[2]] ??= [])[+m[3]] = Buffer.concat(chunks); res.end('ok'); });
      return;
    }
    res.writeHead(404); res.end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, protocolTimeout: 0, args: ['--no-sandbox'] });
  const p = await browser.newPage();
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await p.waitForFunction('window.ready === true');
  return {
    version: await browser.version(),
    async decode(i) {
      const meta = await p.evaluate(i => window.decodeSong(i), i);
      const buf = Buffer.concat(received[i]);
      const mono = new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
      return { meta, mono };
    },
    async close() { await browser.close(); server.close(); },
  };
}

