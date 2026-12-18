// index.html をヘッドレス Chrome で開き、枠が出ていて、コンソールのエラーが0であることを確かめる。
import assert from 'node:assert/strict';

const REGIONS = ['header', 'overview', 'zoom', 'deckA', 'mixer', 'deckB', 'hint'];

export const tests = {
  'index.html の枠とエラー0': async (ctx) => {
    const { page, errors } = await ctx.open('/index.html');
    const found = await page.$$eval('[data-region]', (els) => els.map((e) => e.getAttribute('data-region')));
    assert.deepEqual(found, REGIONS);
    // 枠が実際に面積を持っている（高さ0・幅0で潰れていない）
    const boxes = await page.$$eval('[data-region]', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute('data-region'), r.width, r.height]; }));
    for (const [name, w, h] of boxes) assert.ok(w > 100 && h > 30, `${name} の大きさが ${w}x${h}`);
    // 通常の URL では window.__dj を出さない
    assert.equal(await page.evaluate(() => window.__dj), undefined);
    const file = await ctx.saveShot(page, 'smoke');
    console.log(`    saved ${file}`);
    assert.deepEqual(errors, []);
  },

  '?test のときだけ window.__dj が出る': async (ctx) => {
    const { page, errors } = await ctx.open('/index.html?test');
    assert.equal(await page.evaluate(() => typeof window.__dj), 'object');
    await page.evaluate(() => window.__dj.ready);
    assert.deepEqual(errors, []);
  },

  'gallery.html の節とエラー0': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    const found = await page.$$eval('[data-gallery]', (els) => els.map((e) => e.getAttribute('data-gallery')));
    assert.deepEqual(found, ['panel', 'waveform', 'meter', 'overview', 'guide']);
    assert.deepEqual(errors, []);
  },
};
