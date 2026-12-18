// ヘッドレス Chrome の decodeAudioData で曲をデコードし、結果を書き出す（ブラウザでの実際の経路の確認用）。
// 使い方: node chrome-decode.mjs 曲.m4a [曲2.m4a ...]
//   出力先は環境変数 OUT_DIR（既定 /tmp/dj-anatomy-tags）。曲の派生物なのでリポジトリの外に置く。
//   <名前>.chrome44100.f32 … OfflineAudioContext(sampleRate=44100) でデコードした 2ch インターリーブの float32LE
//   <名前>.chrome.json      … 長さ・チャンネル数・サンプルレート（44100 と、既定の AudioContext のレートの両方）
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const outDir = process.env.OUT_DIR ?? '/tmp/dj-anatomy-tags';
const files = process.argv.slice(2);
if (!files.length) { console.error('usage: node chrome-decode.mjs song.m4a ...'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });

const page = `<!doctype html><meta charset="utf-8"><script>
window.decodeSong = async (i) => {
  const buf = await (await fetch('/song/' + i)).arrayBuffer();
  const off = new OfflineAudioContext(2, 1, 44100);
  const a = await off.decodeAudioData(buf.slice(0));
  const ac = new AudioContext();
  const b = await ac.decodeAudioData(buf.slice(0));
  const meta = { userAgent: navigator.userAgent,
    at44100: { sampleRate: a.sampleRate, length: a.length, duration: a.duration, channels: a.numberOfChannels },
    atDefault: { sampleRate: b.sampleRate, length: b.length, duration: b.duration, channels: b.numberOfChannels } };
  await ac.close();
  const n = a.length, inter = new Float32Array(n * 2);
  const c0 = a.getChannelData(0), c1 = a.getChannelData(a.numberOfChannels > 1 ? 1 : 0);
  for (let k = 0; k < n; k++) { inter[2 * k] = c0[k]; inter[2 * k + 1] = c1[k]; }
  // 大きい曲（10分超）は1回で送ると止まるので、約16MBずつ分けて送る
  const CH = 1 << 22;
  for (let o = 0, part = 0; o < inter.length; o += CH, part++)
    await fetch('/out/' + i + '/' + part, { method: 'POST', body: inter.slice(o, o + CH).buffer });
  return meta;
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
    req.on('end', () => { (received[+m[2]] ??= [])[+(m[3] ?? 0)] = Buffer.concat(chunks); res.end('ok'); });
    return;
  }
  res.writeHead(404); res.end();
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await puppeteer.launch({ executablePath: chrome, headless: true, protocolTimeout: 0, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await browser.newPage();
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await p.waitForFunction('window.ready === true');
  for (let i = 0; i < files.length; i++) {
    const meta = await p.evaluate(i => window.decodeSong(i), i);
    const name = path.basename(files[i]).replace(/\.[^.]+$/, '');
    meta.chromeVersion = await browser.version();
    meta.file = path.basename(files[i]);
    fs.writeFileSync(path.join(outDir, `${name}.chrome44100.f32`), Buffer.concat(received[i]));
    fs.writeFileSync(path.join(outDir, `${name}.chrome.json`), JSON.stringify(meta, null, 2) + '\n');
    console.log(name, JSON.stringify(meta));
  }
} finally {
  await browser.close();
  server.close();
}
