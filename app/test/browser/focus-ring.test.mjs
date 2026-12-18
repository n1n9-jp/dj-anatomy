// フォーカスの輪（ui/focus.ts、focus.css）：マウスで触ったあと・ファイルを選んだあと・DJ のキーを押したあとは輪を出さず、
// キーボード（Tab）で動いているときは出す。使い方の手順の強調（.guide-target、3px の輪）と見分けにくくならないように。
// 試験用の曲（fx-126）が要る：cd app && node ../tools/make-fixture.mjs "$DJ_FIXTURES"
import assert from 'node:assert/strict';
import path from 'node:path';
import { openApp, FIXTURES } from '../support/app-page.mjs';

export const timeout = 60000;

const TITLE_B = '[data-region="deckB"] .deck-title';

/** 要素に輪（outline）が描かれているか。UA の既定の輪（outline-style: auto）も数える */
const outlineOf = (page, sel) => page.$eval(sel, (el) => {
  const cs = getComputedStyle(el);
  return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), focused: document.activeElement === el, visible: el.matches(':focus-visible'), mode: document.documentElement.dataset.input ?? null };
});
const drawn = (o) => o.style !== 'none' && o.width > 0;

export const tests = {
  'マウスで曲名欄を押してファイルを選んだあと、輪が出ない。キーを押しても出ない': async (ctx) => {
    const { page, errors } = await openApp(ctx, { need: ['fx-126'] });
    const [chooser] = await Promise.all([page.waitForFileChooser(), page.click(TITLE_B)]);
    await chooser.accept([path.join(FIXTURES, 'fx-126.m4a')]);
    await page.waitForFunction(() => window.__dj.state().decks.B.status === 'ready', { timeout: 20000 });

    let o = await outlineOf(page, TITLE_B);
    console.log(`    ファイルを選んだあと: ${JSON.stringify(o)}`);
    assert.equal(o.focused, true, '曲名欄にフォーカスが残っているはず（この確認のための前提）');
    assert.equal(o.mode, 'pointer');
    assert.equal(drawn(o), false, `輪が出ている：${o.style} ${o.width}px`);

    // DJ のキー（B のピッチ −）。ブラウザはこのあと、フォーカスのあるボタンを :focus-visible 扱いにする
    await page.keyboard.press('KeyJ');
    o = await outlineOf(page, TITLE_B);
    console.log(`    キーを押したあと:   ${JSON.stringify(o)}`);
    assert.equal(o.focused, true);
    assert.equal(o.mode, 'pointer', 'DJ のキーで入力の種類が変わった');
    assert.equal(drawn(o), false, `キーを押したあとに輪が出ている：${o.style} ${o.width}px`);
    assert.deepEqual(errors, []);
  },

  'Tab で動かすと輪が出る。そのあとマウスで押すと消える': async (ctx) => {
    const { page, errors } = await openApp(ctx, { need: ['fx-126'] });
    // 先頭から Tab で B の曲名欄まで進む
    await page.evaluate(() => document.activeElement?.blur());
    let o = null;
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      if (await page.evaluate(() => document.activeElement?.matches('[data-region="deckB"] .deck-title') ?? false)) { o = await outlineOf(page, TITLE_B); break; }
    }
    assert.ok(o, 'Tab で B の曲名欄まで届かなかった');
    console.log(`    Tab で届いた:       ${JSON.stringify(o)}`);
    assert.equal(o.mode, 'keyboard');
    assert.equal(o.visible, true);
    assert.equal(drawn(o), true, `Tab で動かしているのに輪が出ない：${o.style}`);
    assert.ok(o.width >= 1, `輪の太さ ${o.width}`);

    // キーボードで動いているあいだは、DJ のキーを押しても出たまま
    await page.keyboard.press('KeyJ');
    assert.equal(drawn(await outlineOf(page, TITLE_B)), true, 'キーを押したら輪が消えた');

    // マウスで押す（ファイル選択は閉じる）と、輪は出ない
    const [chooser] = await Promise.all([page.waitForFileChooser(), page.click(TITLE_B)]);
    await chooser.cancel();
    o = await outlineOf(page, TITLE_B);
    console.log(`    マウスで押したあと: ${JSON.stringify(o)}`);
    assert.equal(o.mode, 'pointer');
    assert.equal(drawn(o), false, `マウスで押したあとに輪が出ている：${o.style}`);
    assert.deepEqual(errors, []);
  },

  '使い方の手順の強調（.guide-target）の輪は、マウスのあとでも消えない': async (ctx) => {
    const { page, errors } = await openApp(ctx, { need: ['fx-126'] });
    await page.click(TITLE_B).catch(() => {});   // ファイル選択が開く。閉じるのは下で
    await page.evaluate(() => { document.querySelector('[data-region="deckB"] .deck-title').classList.add('guide-target'); });
    const o = await page.$eval(TITLE_B, (el) => { const cs = getComputedStyle(el); return { style: cs.outlineStyle, width: cs.outlineWidth, mode: document.documentElement.dataset.input }; });
    assert.equal(o.mode, 'pointer');
    assert.equal(o.style, 'solid');
    assert.equal(o.width, '3px');
    assert.deepEqual(errors, []);
  },
};
