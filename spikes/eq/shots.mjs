// docs/spikes/img/ にグラフ画像を書く。index.html を実際に動かし、状態を設定して #chart-card を撮る。
import fs from 'node:fs';
import path from 'node:path';

const iso = (extra = {}) => ({ type: 'isolator', order: 4, comp: true, naiveQ: false, f1: 250, f2: 2500, sr: 48000, ...extra });
const eq = (extra = {}) => ({ type: 'eq', f1: 250, f2: 2500, sr: 48000, ...extra });

export const scenarios = [
  ['eq-iso-lr4-flat-zoom', iso({ g: [1, 1, 1], yr: 'zoom' })],
  ['eq-iso-lr4-flat-full', iso({ g: [1, 1, 1], yr: 'full' })],
  ['eq-iso-lr4-kill-low', iso({ g: [0, 1, 1], yr: 'full' })],
  ['eq-iso-lr4-kill-mid', iso({ g: [1, 0, 1], yr: 'full' })],
  ['eq-iso-lr4-kill-high', iso({ g: [1, 1, 0], yr: 'full' })],
  ['eq-iso-lr8-flat-zoom', iso({ order: 8, g: [1, 1, 1], yr: 'zoom' })],
  ['eq-iso-lr8-kill-low', iso({ order: 8, g: [0, 1, 1], yr: 'full' })],
  ['eq-iso-lr8-kill-mid', iso({ order: 8, g: [1, 0, 1], yr: 'full' })],
  ['eq-iso-lr8-kill-high', iso({ order: 8, g: [1, 1, 0], yr: 'full' })],
  ['eq-iso-lr4-nocomp-zoom', iso({ comp: false, g: [1, 1, 1], yr: 'zoom' })],
  ['eq-iso-lr4-naiveq-zoom', iso({ naiveQ: true, g: [1, 1, 1], yr: 'zoom' })],
  ['eq-eqtype-flat-zoom', eq({ g: [0, 0, 0], yr: 'zoom' })],
  ['eq-eqtype-cut-low', eq({ g: [-26, 0, 0], yr: 'full' })],
  ['eq-eqtype-cut-mid', eq({ g: [0, -26, 0], yr: 'full' })],
  ['eq-eqtype-cut-high', eq({ g: [0, 0, -26], yr: 'full' })],
  ['eq-eqtype-cut-all', eq({ g: [-26, -26, -26], yr: 'full' })],
];

export async function shoot(browser, base, outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('[pageerror]', e.message));
  await page.setViewport({ width: 1180, height: 900, deviceScaleFactor: 2 });
  await page.goto(`${base}/index.html`);
  await page.waitForFunction('window.app !== undefined && document.documentElement.dataset.rendered');
  for (const [name, st] of scenarios) {
    await page.evaluate((s) => window.app.set(s), st);
    const card = await page.$('#chart-card');
    await card.screenshot({ path: path.join(outDir, name + '.png') });
    console.log('  ', name + '.png');
  }
  // 画面全体（スライダーの見た目の確認用）
  await page.evaluate((s) => window.app.set(s), iso({ g: [1, 0.35, 1.6], yr: 'full' }));
  await page.screenshot({ path: path.join(outDir, 'eq-page.png'), fullPage: true });
  console.log('   eq-page.png');
  await page.close();
}
