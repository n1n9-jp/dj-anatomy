// O-1 引きの図：gallery のエラー0とスクリーンショット、枠のドラッグ・帯のクリック・追従に戻すのコールバック。
import assert from 'node:assert/strict';

export const timeout = 120000;

export const tests = {
  'gallery の引きの節：エラー0とスクリーンショット': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1440, height: 1200, deviceScaleFactor: 2 } });
    await page.waitForSelector('#gallery-overview .dj-overview svg');
    const info = await page.$$eval('#gallery-overview .dj-overview', (els) => els.map((e) => ({
      h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width,
      bands: e.querySelectorAll('[data-play]').length, joins: e.querySelectorAll('[data-join]').length,
    })));
    assert.equal(info.length, 5, `引きの図が ${info.length} 個`);
    for (const i of info) assert.equal(i.h, 140, `高さが 140px でない: ${i.h}`);
    assert.deepEqual(info.map((i) => i.bands), [4, 4, 12, 1, 0]);
    assert.deepEqual(info.slice(0, 2).map((i) => i.joins), [3, 3]);
    const box = await (await page.$('section[data-gallery="overview"]')).boundingBox();
    const file = await ctx.saveShot(page, 'gallery-overview', { clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
    console.log(`    saved ${file}`);
    assert.deepEqual(errors, []);
  },
};

// ---- 操作：枠のドラッグ、帯のクリック、追従に戻す、キーボード ----
async function mountProbe(page, { following = false, view = { fromSec: 100, toSec: 148 } } = {}) {
  return page.evaluate(async (following, view) => {
    const { mountOverview, computeLayout } = await import('/src/ui/overview.ts');
    const gal = await import('/src/gallery/overview.ts');
    const set = gal.makeSyntheticSet();
    const box = document.createElement('div');
    box.id = 'probe';
    box.style.cssText = 'width:1024px;position:fixed;left:0;top:0;background:#F3EEE4;z-index:10';
    document.body.appendChild(box);
    const calls = [];
    window.__calls = calls;
    let props = { plays: set.plays, nowSec: set.nowSec, view, following };
    const h = mountOverview(box, {
      onViewMove: (v, phase) => { calls.push({ type: 'move', phase, from: v.fromSec, to: v.toSec }); props = { ...props, view: v, following: false }; h.update(props); },
      onJump: (t) => calls.push({ type: 'jump', ...t }),
      onFollow: () => calls.push({ type: 'follow' }),
    });
    h.update(props);
    window.__probe = { h, props: () => props, layout: () => computeLayout(props, 1024), set };
    return { span: computeLayout(props, 1024).span };
  }, following, view);
}

export const dragTests = {
  '枠のドラッグで onViewMove が呼ばれ、離すと end。幅は変わらず、動いた量は時間に換算どおり': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    const { span } = await mountProbe(page);
    const f = await page.evaluate(() => { const r = document.querySelector('#probe g[role=slider]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
    const x0 = f.x + f.w / 2, y0 = f.y + f.h / 2;
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    await page.mouse.move(x0 + 40, y0, { steps: 4 });
    await page.mouse.move(x0 + 122, y0, { steps: 4 });
    const during = await page.evaluate(() => window.__calls.length);
    assert.ok(during >= 2, `ドラッグ中に呼ばれていない: ${during}`);
    await page.mouse.up();
    const calls = await page.evaluate(() => window.__calls);
    const moves = calls.filter((c) => c.type === 'move');
    assert.ok(moves.length >= 3);
    assert.deepEqual(moves.slice(0, -1).map((c) => c.phase), moves.slice(0, -1).map(() => 'move'));
    assert.equal(moves.at(-1).phase, 'end');
    assert.equal(moves.filter((c) => c.phase === 'end').length, 1);
    const last = moves.at(-1);
    assert.ok(Math.abs(last.to - last.from - 48) < 1e-6, `幅が変わった: ${last.to - last.from}`);
    const expected = 100 + 122 * (span / (1024 - 24));
    assert.ok(Math.abs(last.from - expected) < 1.5, `from ${last.from} は ${expected.toFixed(1)} のはず`);
    assert.equal(calls.filter((c) => c.type === 'jump').length, 0, 'ドラッグでジャンプが呼ばれた');
    // 枠の見た目もついてきている
    const after = await page.evaluate(() => document.querySelector('#probe g[role=slider]').getBoundingClientRect().x);
    assert.ok(Math.abs(after - (f.x + 122)) < 2, `枠の位置 ${after} は ${f.x + 122} のはず`);
    // 追従していない（false のまま）なので「追従に戻す」が見えている
    assert.equal(await page.evaluate(() => document.querySelector('#probe .dj-overview').dataset.following), 'false');
    assert.deepEqual(errors, []);
  },

  '左端・右端で枠が軸の外へ出ない': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    await mountProbe(page);
    const f = await page.evaluate(() => { const r = document.querySelector('#probe g[role=slider]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(f.x, f.y); await page.mouse.down(); await page.mouse.move(-50, f.y, { steps: 5 }); await page.mouse.up();
    let last = (await page.evaluate(() => window.__calls)).at(-1);
    assert.equal(last.from, 0);
    const f2 = await page.evaluate(() => { const r = document.querySelector('#probe g[role=slider]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.move(f2.x, f2.y); await page.mouse.down(); await page.mouse.move(1090, f2.y, { steps: 5 }); await page.mouse.up();
    last = (await page.evaluate(() => window.__calls)).at(-1);
    assert.ok(Math.abs(last.to - 800) < 1e-6, `右端 ${last.to}`);
    assert.deepEqual(errors, []);
  },

  '帯のクリックで onJump（その位置・デッキ・曲の中の時刻）。枠の外でも中でも。ドラッグでは呼ばれない': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    await mountProbe(page, { view: { fromSec: 0, toSec: 48 } });
    // 2曲目（B、180〜420秒、曲の 8 秒から rate 1.01）の帯の、セット 300 秒の位置をクリック
    const pt = await page.evaluate(async () => {
      const { timeToX } = await import('/src/ui/overview.ts');
      const L = window.__probe.layout(), b = L.bands[1];
      const r = document.querySelector('#probe svg').getBoundingClientRect();
      return { x: r.x + timeToX(300, L.span, L.width), y: r.y + b.bandTop + b.bandH / 2 };
    });
    await page.mouse.click(pt.x, pt.y);
    let calls = await page.evaluate(() => window.__calls);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].type, 'jump');
    assert.equal(calls[0].playIndex, 1);
    assert.equal(calls[0].deck, 'B');
    assert.ok(Math.abs(calls[0].setSec - 300) < 0.6, `setSec ${calls[0].setSec}`);
    assert.ok(Math.abs(calls[0].trackSec - (8 + (calls[0].setSec - 180) * 1.01)) < 1e-6, `trackSec ${calls[0].trackSec}`);
    // 帯の外（どの曲もない所）では呼ばれない
    await page.mouse.click(pt.x, pt.y - 60);
    assert.equal((await page.evaluate(() => window.__calls)).length, 1);
    // 枠の中の帯（1曲目、0〜48秒）をクリック（動かさない）→ ジャンプ。枠は動かない
    const pt2 = await page.evaluate(async () => {
      const { timeToX } = await import('/src/ui/overview.ts');
      const L = window.__probe.layout(), b = L.bands[0];
      const r = document.querySelector('#probe svg').getBoundingClientRect();
      return { x: r.x + timeToX(20, L.span, L.width), y: r.y + b.bandTop + b.bandH / 2 };
    });
    await page.mouse.click(pt2.x, pt2.y);
    calls = await page.evaluate(() => window.__calls);
    assert.equal(calls.length, 2);
    assert.deepEqual([calls[1].type, calls[1].playIndex], ['jump', 0]);
    assert.ok(Math.abs(calls[1].trackSec - 20) < 0.6);
    assert.deepEqual(errors, []);
  },

  '追従に戻すボタン：追従していないときだけ出て、押すと onFollow。追従中は「追従中」': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    await mountProbe(page, { following: false });
    const vis = () => page.evaluate(() => {
      const b = document.querySelector('#probe .dj-overview__btn'), n = document.querySelector('#probe .dj-overview__follow span');
      return { btn: !b.hidden && b.getBoundingClientRect().width > 0, note: !n.hidden && n.getBoundingClientRect().width > 0 };
    });
    assert.deepEqual(await vis(), { btn: true, note: false });
    await page.click('#probe .dj-overview__btn');
    assert.deepEqual((await page.evaluate(() => window.__calls)).map((c) => c.type), ['follow']);
    await page.evaluate(() => { const p = window.__probe; p.h.update({ ...p.props(), following: true }); });
    assert.deepEqual(await vis(), { btn: false, note: true });
    // ボタンの大きさ（押しやすい高さ）
    await page.evaluate(() => { const p = window.__probe; p.h.update({ ...p.props(), following: false }); });
    const h = await page.evaluate(() => document.querySelector('#probe .dj-overview__btn').getBoundingClientRect().height);
    assert.ok(h >= 20, `ボタンの高さ ${h}`);
    assert.deepEqual(errors, []);
  },

  'キーボード：枠で ←→ を押すと範囲が動く（end）': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    await mountProbe(page);
    await page.evaluate(() => document.querySelector('#probe g[role=slider]').focus());
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    const calls = await page.evaluate(() => window.__calls);
    assert.deepEqual(calls.map((c) => [c.phase, Math.round(c.from)]), [['end', 112], ['end', 100], ['end', 88]]);
    // フォーカスは枠に残っている（要素を作り直していない）
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('role')), 'slider');
    assert.deepEqual(errors, []);
  },

  '高さ 140px、幅の変更に追従、同じ props なら DOM を作り直さない': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    await mountProbe(page);
    const r = await page.evaluate(async () => {
      const box = document.getElementById('probe');
      const root = box.querySelector('.dj-overview');
      const g = box.querySelector('[data-play="0"]');
      window.__probe.h.update(window.__probe.props());
      const same = box.querySelector('[data-play="0"]') === g;
      box.style.width = '600px';
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      return { h: root.getBoundingClientRect().height, same, svgW: box.querySelector('svg').getAttribute('width'), vb: box.querySelector('svg').getAttribute('viewBox') };
    });
    assert.equal(r.h, 140);
    assert.ok(r.same, '同じ props で帯の要素が作り直された');
    assert.equal(r.svgW, '600');
    assert.equal(r.vb, '0 0 600 140');
    assert.deepEqual(errors, []);
  },
};
// ---- H-1：枠が見出し（「引き」「● 追従中」「追従に戻す」）に重ならない ----
/** 見出しの文字・ボタンの外接の箱と、枠（線の太さを含む）が重なっていないか。重なりの高さと幅（px）を返す */
async function headFrameOverlap(page, root) {
  return page.evaluate((root) => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const els = [...document.querySelectorAll(`${root} .dj-overview__head b, ${root} .dj-overview__follow > *`)].filter((e) => !e.hidden && e.getBoundingClientRect().width > 0);
    const head = els.map(box).reduce((a, r) => ({ l: Math.min(a.l, r.l), t: Math.min(a.t, r.t), r: Math.max(a.r, r.r), b: Math.max(a.b, r.b) }));
    const fb = document.querySelector(`${root} .dj-overview__framebox`);
    const sw = Number(fb.getAttribute('stroke-width')) || 0;
    const f = box(fb);
    f.l -= sw / 2; f.t -= sw / 2; f.r += sw / 2; f.b += sw / 2;
    return {
      w: Math.max(0, Math.min(head.r, f.r) - Math.max(head.l, f.l)),
      h: Math.max(0, Math.min(head.b, f.b) - Math.max(head.t, f.t)),
      headBottom: head.b, frameTop: f.t,
    };
  }, root);
}

export const headTests = {
  'H-1 枠は見出しに重ならない：枠が左端にあるとき（曲がない）も、追従中と「追従に戻す」のどちらでも': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1100, height: 900 } });
    // 枠が左端（見出しの真下）にある：セットの始まり。view の左は負でもよい（アプリの起動直後と同じ）
    for (const following of [true, false]) {
      await page.evaluate(() => document.getElementById('probe')?.remove());
      await mountProbe(page, { following, view: { fromSec: -8, toSec: 8 } });
      const o = await headFrameOverlap(page, '#probe');
      assert.equal(o.h, 0, `following=${following}：枠と見出しが ${o.h}px 重なっている（見出しの下端 ${o.headBottom}、枠の上端 ${o.frameTop}）`);
    }
    assert.deepEqual(errors, []);
  },

  'H-1 枠は見出しに重ならない：アプリの起動直後（1440×900 と 1280×800）': async (ctx) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1280, height: 800 }]) {
      const { page, errors } = await ctx.open('/index.html?test', { viewport });
      await page.evaluate(() => window.__dj.ready);
      await page.waitForFunction(() => document.querySelector('[data-region="overview"] .dj-overview__framebox')?.getAttribute('width'));
      const o = await headFrameOverlap(page, '[data-region="overview"]');
      assert.equal(o.h, 0, `${viewport.width}×${viewport.height}：枠と見出しが ${o.h}px 重なっている（見出しの下端 ${o.headBottom}、枠の上端 ${o.frameTop}）`);
      assert.deepEqual(errors, []);
      await page.close();
    }
  },
};
Object.assign(tests, headTests);

Object.assign(tests, dragTests);
