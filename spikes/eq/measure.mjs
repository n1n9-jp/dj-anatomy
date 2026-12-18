// E3 の測定：ヘッドレスChromeで測定一式を実行し、results/ にJSONを、docs/spikes/img/ にグラフPNGを書く。
// 使い方: node measure.mjs [--no-shots]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { startServer } from './serve.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const chrome = process.env.CHROME_PATH ?? '/usr/bin/google-chrome';
const noShots = process.argv.includes('--no-shots');

const server = await startServer(0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage();
  page.on('console', (m) => console.log('[page]', m.text()));
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));

  // --- 測定 ---
  await page.goto(`${base}/harness.html`);
  await page.waitForFunction('window.harnessReady === true');
  console.log('測定を実行中…');
  const result = await page.evaluate(() => window.runSuite());
  fs.mkdirSync(path.join(here, 'results'), { recursive: true });
  fs.writeFileSync(path.join(here, 'results/measured.json'), JSON.stringify(result, null, 2) + '\n');
  console.log(`results/measured.json を書きました（${result.elapsedSec}秒）`);

  // --- グラフ画像 ---
  if (!noShots) {
    const { shoot } = await import('./shots.mjs');
    await shoot(browser, base, path.resolve(here, '../../docs/spikes/img'));
  }
} finally {
  await browser.close();
  server.close();
}
