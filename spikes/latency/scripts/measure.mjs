// 使い方: node scripts/measure.mjs [--quick] [--only 名前,名前...]
// ヘッドレス Chrome（/usr/bin/google-chrome。CHROME 環境変数で変更可）で measure.html を開き、各測定を実行して results/*.json に書く
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
import { writeFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';

const args = process.argv.slice(2);
const quick = args.includes('--quick');
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1].split(',') : null;
const outDir = new URL('../results/', import.meta.url).pathname;
mkdirSync(outDir, { recursive: true });

const E4DUR = quick ? 30 : 600;
const plan = [
  // S2（描き出し）
  ...[0, 5, 20, -10].map((o) => ['s2const', { offset: o }, `s2const-r100-${o}`]),
  ...[0, 5, 20, -10].map((o) => ['s2const', { offset: o, rateA: 1.04, rateB: 1.04 }, `s2const-r104-${o}`]),
  ...[0, 5, 20, -10].map((o) => ['s2const', { offset: o, rateA: 1.0, rateB: 0.96 }, `s2const-a100-b096-${o}`]),
  ['s2const', { offset: 5, rateA: 1.04, rateB: 1.04, keylockB: false }, 's2const-r104-keyoffB-5'],
  ['s2const', { offset: 0, eqB: [0, 1, 1] }, 's2const-eqB-lowkill-0'],
  ['s2const', { offset: 0, eqB: [1, 1, 0] }, 's2const-eqB-highkill-0'],
  ['s2const', { offset: 0, eqB: [1, 1, 2] }, 's2const-eqB-highx2-0'],
  ['s2const', { offset: 0, order: 4, eqB: [1, 1, 0] }, 's2const-lr4-eqB-highkill-0'],
  ['s2ramp', { mode: 'now' }, 's2ramp-now'],
  ['s2ramp', { mode: 'lead', lead: 0.07, tickSec: 0.016 }, 's2ramp-lead70-tick16'],
  ['s2ramp', { mode: 'lead', lead: 0.07, tickSec: 0.08 }, 's2ramp-lead70-tick80'],
  ['s2ramp', { mode: 'lead', lead: 0.07, tickSec: 0.016, popHorizon: 0.06 }, 's2ramp-lead70-tick16-pop60'],
  ['s2ramp', { mode: 'now', offset: -74 }, 's2ramp-now-plus20'],
  ['s2random', { mode: 'now', dur: 300 }, 's2random-now'],
  ['s2random', { mode: 'lead', lead: 0.07, dur: 300 }, 's2random-lead70'],
  // S2（実時間）
  ...[0, 5, 20, -10].map((o) => ['s2realtime', { script: 'const', offset: o, dur: quick ? 8 : 20 }, `s2rt-const-${o}`]),
  ['s2realtime', { script: 'ramp', mode: 'now', dur: quick ? 30 : 90 }, 's2rt-ramp-now'],
  // E4
  ['e4offline', { order: 0 }, 'e4offline-noeq'],
  ['e4offline', { order: 4 }, 'e4offline-lr4'],
  ['e4offline', { order: 8 }, 'e4offline-lr8'],
  ['e4offline', { order: 4, stretch: false }, 'e4offline-lr4-nostretch'],
  ['e4offline', { order: 8, stretch: false }, 'e4offline-lr8-nostretch'],
  ['control', {}],
  ['e4headroom', { order: 0 }, 'e4headroom-noeq'],
  ['e4headroom', { order: 4 }, 'e4headroom-lr4'],
  ['e4headroom', { order: 8 }, 'e4headroom-lr8'],
  ['e4realtime', { order: 8, dur: E4DUR }, 'e4realtime-lr8'],
  ['e4realtime', { order: 4, dur: E4DUR }, 'e4realtime-lr4'],
];

const server = await createServer({ root: new URL('..', import.meta.url).pathname, server: { port: 5201, hmr: false, watch: null }, logLevel: 'warn' });
await server.listen();
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  protocolTimeout: 0,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const version = await browser.version();

async function openPage() {
  const page = await browser.newPage();
  await page.setViewport({ width: 980, height: 340 });
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) console.log('[page]', m.text()); });
  await page.goto('http://localhost:5201/measure.html');
  await page.waitForFunction('window.ready');
  return page;
}

const env = { chrome: version, cpus: os.cpus().length, cpuModel: os.cpus()[0]?.model, platform: `${os.platform()} ${os.release()}`, memGB: Math.round(os.totalmem() / 2 ** 30), quick };
const summary = { ...env, startedAt: new Date().toISOString() };
for (const [name, opts, file = name] of plan) {
  if (only && !only.includes(name) && !only.includes(file)) continue;
  const t0 = Date.now();
  process.stdout.write(`${file} ... `);
  let result;
  try {
    const page = await openPage();
    result = await page.evaluate((n, o) => window.run(n, o), name, opts);
    await page.close();
  } catch (e) {
    result = { exception: String((e && e.stack) || e) };
  }
  result._elapsedSec = (Date.now() - t0) / 1000;
  result._env = env;
  writeFileSync(`${outDir}${file}.json`, JSON.stringify(result, null, 1));
  const brief = result.exception ? 'EXCEPTION' : result.pass !== undefined ? `pass=${result.pass}` : 'ok';
  console.log(`${brief} (${result._elapsedSec.toFixed(1)}s)`);
  if (result.exception) console.log(result.exception);
}
writeFileSync(`${outDir}_run.json`, JSON.stringify({ ...summary, finishedAt: new Date().toISOString() }, null, 2));
await browser.close();
await server.close();
