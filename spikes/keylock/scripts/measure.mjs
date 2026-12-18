// 使い方: node scripts/measure.mjs [--quick] [--only k1,k3,...]
// ヘッドレス Chrome（/usr/bin/google-chrome。CHROME 環境変数で変更可）で measure.html を開き、各測定を実行して results/*.json に書く
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1].split(',') : null;
const outDir = new URL('../results/', import.meta.url).pathname;
mkdirSync(outDir, { recursive: true });

// signalsmith-stretch の軽い設定（K1 の周波数のずれの切り分けで使う）
const CHEAPER = { blockMs: 0, preset: 'cheaper' };

const plan = [
  ['latencies', {}],
  ['k1', {}],
  ['k1', { configure: CHEAPER }, 'k1-cheaper'],
  ['k1bias', {}],
  ['k1bias', { configure: CHEAPER }, 'k1bias-cheaper'],
  ['k1variants', {}],
  ['k2offline', { dur: 300, keylock: true }, 'k2offline-on'],
  ['k2offline', { dur: 300, keylock: false }, 'k2offline-off'],
  ['k2offline', { dur: 300, keylock: true, lead: 0.07 }, 'k2offline-on-lead70'],
  ['k2ramp', {}, 'k2ramp-now'],
  ['k2ramp', { lead: 0.07 }, 'k2ramp-lead70'],
  ['k3', {}],
  ['k5', {}],
  ['k8', {}],
  ['k2offline', { dur: 300, keylock: true, configure: CHEAPER }, 'k2offline-on-cheaper'],
  ['k2offline', { dur: 300, keylock: true, lead: 0.07, configure: CHEAPER }, 'k2offline-on-lead70-cheaper'],
  ['k5', { configure: CHEAPER }, 'k5-cheaper'],
  ['k8', { configure: CHEAPER }, 'k8-cheaper'],
  ['quirkFutureSchedule', {}],
  ['k7metrics', {}],
  ['k6offline', { dur: 60 }],
  ['k4realtime', { trials: quick ? 10 : 30 }],
  ['k4realtime', { trials: quick ? 10 : 30, lead: 0.07 }, 'k4realtime-lead70'],
  ['k2realtime', { dur: quick ? 30 : 300 }],
  ['k6memory', {}],
  ['k6control', {}],
  ['k6realtime', { dur: quick ? 30 : 600 }],
];

function chromeRssMB() {
  // Chrome の全プロセスの RSS 合計（MB）
  const out = execSync("ps -eo rss,comm | awk '/chrome/ {s+=$1} END {print s}'").toString().trim();
  return Number(out) / 1024;
}

const server = await createServer({ root: new URL('..', import.meta.url).pathname, server: { port: 5199, hmr: false, watch: null }, logLevel: 'warn' });
await server.listen();
const launch = () => puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  protocolTimeout: 0,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--js-flags=--expose-gc'],
});
let browser = await launch();
const version = await browser.version();

async function openPage() {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) console.log('[page]', m.text()); });
  await page.goto('http://localhost:5199/measure.html');
  await page.waitForFunction('window.ready');
  return page;
}

const summary = { chrome: version, startedAt: new Date().toISOString(), quick };
for (const [name, opts, file = name] of plan) {
  if (only && !only.includes(name) && !only.includes(file)) continue;
  const t0 = Date.now();
  process.stdout.write(`${file} ... `);
  let result;
  try {
    if (name === 'k6memory') {
      // メモリは新しいブラウザで、読み込み前後の RSS を比べる
      await browser.close();
      browser = await launch();
      const page = await openPage();
      await new Promise((r) => setTimeout(r, 1000));
      const before = chromeRssMB();
      const r = await page.evaluate((o) => window.K.k6memoryLoad(o), opts);
      await new Promise((r) => setTimeout(r, 3000));
      const after = chromeRssMB();
      const alive = await page.evaluate(() => window.__keep.decks.length);
      result = { ...r, chromeRssBeforeMB: before, chromeRssAfterMB: after, increaseMB: after - before, pageAliveDecks: alive };
      await page.close();
    } else {
      const page = await openPage();
      result = await page.evaluate((n, o) => window.run(n, o), name, opts);
      await page.close();
    }
  } catch (e) {
    result = { error: String(e && e.stack || e) };
  }
  result._elapsedSec = (Date.now() - t0) / 1000;
  result._chrome = version;
  writeFileSync(`${outDir}${file}.json`, JSON.stringify(result, null, 2));
  console.log(`${result.error ? 'ERROR' : 'ok'} (${result._elapsedSec.toFixed(1)}s)`);
  if (result.error) console.log(result.error);
}
writeFileSync(`${outDir}_run.json`, JSON.stringify({ ...summary, finishedAt: new Date().toISOString() }, null, 2));
await browser.close();
await server.close();
