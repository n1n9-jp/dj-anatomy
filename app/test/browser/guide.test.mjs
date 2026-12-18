// H-1 使い方の手順：gallery の「使い方」の節（自動 7・手動 8 の帯）のエラー0、帯の文が切れないこと、スクリーンショット。
// 画面全体での動き（手順が進む、開閉の記憶、1280×800 での収まり）は test/e2e/h1-guide.test.mjs。
import assert from 'node:assert/strict';

export const timeout = 60000;

export const tests = {
  'gallery の使い方の節：エラー0、帯は 7＋8、どの文も切れず2行以内（1280×800 のヘッダの幅）、スクリーンショット': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1440, height: 1200, deviceScaleFactor: 2 } });
    await page.waitForSelector('#gallery-guide .guide-strip');
    const info = await page.$$eval('#gallery-guide .guide-strip', (els) => els.map((e) => {
      const t = e.querySelector('.guide-text'), r = e.getBoundingClientRect(), head = e.closest('.head').getBoundingClientRect();
      return {
        step: e.dataset.step, no: e.querySelector('.guide-no').textContent, text: t.textContent,
        fits: t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1,
        inHead: r.top >= head.top && r.bottom <= head.bottom && r.left >= head.left && r.right <= head.right,
        lines: Math.round(t.clientHeight / parseFloat(getComputedStyle(t).lineHeight)),
      };
    }));
    assert.equal(info.length, 15, `帯が ${info.length} 個`);
    assert.deepEqual(info.map((i) => i.no), ['1/7', '2/7', '3/7', '4/7', '5/7', '6/7', '7/7', '1/8', '2/8', '3/8', '4/8', '5/8', '6/8', '7/8', '8/8']);
    for (const i of info) {
      assert.equal(i.fits, true, `切れている：${i.step} ${i.text}`);
      assert.equal(i.inHead, true, `枠からはみ出している：${i.step} ${i.text}`);
      assert.ok(i.lines <= 2, `${i.lines} 行：${i.step} ${i.text}`);
    }
    const box = await (await page.$('section[data-gallery="guide"]')).boundingBox();
    const file = await ctx.saveShot(page, 'gallery-guide', { clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
    console.log(`    saved ${file}`);
    assert.deepEqual(errors, []);
  },
};
