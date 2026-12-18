// ずれ表示（ui/offsetMeter.ts）：gallery の「メーター」の節をヘッドレス Chrome で開き、
// 3つの状態（流れている／止まって外れている／中央）＋先行・SYNC・値なし の見え方を数値で確かめ、スクリーンショットを保存する。
import assert from 'node:assert/strict';

/** 1つの図（figure[data-case]）から、描かれた位置と文字を読み取る */
async function readCase(page, id) {
  return page.$eval(`figure[data-case="${id}"]`, (fig) => {
    const svg = fig.querySelector('svg[data-part="offset-meter"]');
    const centerX = (sel) => { const e = svg.querySelector(sel); if (!e || e.getAttribute('visibility') === 'hidden') return null; const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
    const visible = (e) => e.getAttribute('visibility') !== 'hidden';
    const trail = [...svg.querySelectorAll('[data-part="trail-dot"]')].filter(visible).map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, opacity: Number(e.getAttribute('opacity')) };
    });
    const line = svg.querySelector('[data-part="scale"] line');
    const lr = line.getBoundingClientRect();
    return {
      state: svg.getAttribute('data-state'),
      sync: svg.getAttribute('data-sync'),
      syncVisible: visible(svg.querySelector('[data-part="sync"]')),
      readout: svg.querySelector('[data-part="readout"]').textContent,
      caption: svg.querySelector('[data-part="caption"]').textContent,
      aria: svg.getAttribute('aria-label'),
      ax: centerX('[data-part="a-dot"]'),
      bx: centerX('[data-part="b-dot"]'),
      bTagVisible: visible(svg.querySelector('[data-part="b-tag"]')),
      trail,
      lineLeft: lr.left, lineRight: lr.right,
      svgWidth: svg.getBoundingClientRect().width,
    };
  });
}

export const tests = {
  'gallery のメーター：3つの状態が見分けられる＋スクリーンショット': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('figure[data-case] svg[data-part="offset-meter"]');
    const ids = await page.$$eval('section[data-gallery="meter"] figure[data-case]', (els) => els.map((e) => e.dataset.case));
    assert.deepEqual(ids, ['flowing', 'flowing-early', 'steady', 'aligned', 'early', 'none', 'none-b', 'none-a']);

    const [flowing, flowingEarly, steady, aligned, early, none, noneB, noneA] = await Promise.all(ids.map((id) => readCase(page, id)));
    const spread = (c) => Math.max(...c.trail.map((t) => t.x)) - Math.min(...c.trail.map((t) => t.x));
    const half = (c) => (c.lineRight - c.lineLeft) / 2;

    // ① 流れている：履歴が8つ。右へ向かって等間隔に並び、古いほど薄い。いまの B は中央より右
    assert.equal(flowing.state, 'flowing');
    assert.equal(flowing.readout.trim(), 'B +108ms 遅れ');
    assert.equal(flowing.trail.length, 8);
    for (let i = 1; i < 8; i++) {
      assert.ok(flowing.trail[i].x > flowing.trail[i - 1].x, `流れ：${i} 番目が右へ進む`);
      assert.ok(flowing.trail[i].opacity > flowing.trail[i - 1].opacity, `古いほど薄い：${i}`);
    }
    assert.ok(spread(flowing) > half(flowing) * 0.5, `流れている点は線の上に散らばる（幅 ${spread(flowing).toFixed(0)}px）`);
    assert.ok(flowing.bx > flowing.trail[7].x, 'いまの B は履歴の先頭の先');
    assert.equal(flowing.caption, 'Bがだんだん遅れていく → Bのピッチを少し上げる');

    // ①' 左へ流れている：Bがだんだん先に行く → ピッチを少し下げる
    assert.equal(flowingEarly.state, 'flowing');
    assert.equal(flowingEarly.readout.trim(), 'B − 80ms 先行');
    for (let i = 1; i < 8; i++) assert.ok(flowingEarly.trail[i].x < flowingEarly.trail[i - 1].x, `流れ：${i} 番目が左へ進む`);
    assert.equal(flowingEarly.caption, 'Bがだんだん先に行く → Bのピッチを少し下げる');

    // ② 止まって外れている：履歴は同じ場所に重なる。B は中央から右へ外れている（+46ms ÷ 476ms × 線の幅）
    assert.equal(steady.state, 'steady');
    assert.equal(steady.readout, 'B + 46ms 遅れ'); // 符号のあとで桁をそろえる（値が変わっても ms の位置が動かず、B と符号の間は空かない）
    assert.ok(spread(steady) < half(steady) * 0.15, `止まっている点は重なる（幅 ${spread(steady).toFixed(1)}px）`);
    const expectDx = (46 / 476) * (steady.lineRight - steady.lineLeft);
    assert.ok(Math.abs(steady.bx - steady.ax - expectDx) < 2, `B は中央から ${expectDx.toFixed(1)}px 右（実測 ${(steady.bx - steady.ax).toFixed(1)}）`);
    assert.equal(steady.caption, '拍の頭がずれている（ナッジで直す）');

    // ③ 中央：A と B が重なる。「ずれなし」
    assert.equal(aligned.state, 'aligned');
    assert.equal(aligned.readout.trim(), 'ずれなし');
    assert.ok(Math.abs(aligned.bx - aligned.ax) < 1, 'B は A の真上');

    // 先行＋SYNC：左へ。SYNC の印が出る。ほかの図では出ない
    assert.equal(early.readout, 'B − 12ms 先行');
    assert.ok(early.bx < early.ax);
    assert.equal(early.sync, 'on');
    assert.equal(early.syncVisible, true);
    for (const c of [flowing, flowingEarly, steady, aligned, none, noneB, noneA]) assert.equal(c.syncVisible, false);

    // 値なし：B も履歴も出ない。文言
    assert.equal(none.state, 'none');
    assert.equal(none.readout.trim(), 'AとBを両方再生すると表示します');
    assert.equal(noneB.readout.trim(), 'Bの曲に拍の情報がありません');
    assert.equal(noneA.readout.trim(), 'Aの曲に拍の情報がありません');
    for (const c of [none, noneB, noneA]) {
      assert.equal(c.state, 'none');
      assert.equal(c.bx, null);
      assert.equal(c.bTagVisible, false);
      assert.equal(c.trail.length, 0);
      assert.ok(c.aria.includes(c.readout.trim()), '読み上げにも理由が入る');
    }

    // 図は A が線の中央
    for (const c of [flowing, flowingEarly, steady, aligned, early, none, noneB, noneA]) {
      assert.ok(Math.abs(c.ax - (c.lineLeft + c.lineRight) / 2) < 1, 'A は中央に固定');
      assert.ok(c.aria.startsWith('ずれ表示（Aに対するB）'), 'aria-label');
    }

    // スクリーンショット：メーターの節だけ
    const box = await (await page.$('section[data-gallery="meter"]')).boundingBox();
    const file = await ctx.saveShot(page, 'gallery-meter', { clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
    console.log(`    saved ${file}`);
    assert.deepEqual(errors, []);
  },

  'mount／update／destroy：同じ props なら DOM を触らない、destroy で消える': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('figure[data-case]');
    const r = await page.evaluate(async () => {
      const { mountOffsetMeter } = await import('/src/ui/offsetMeter.ts');
      const host = document.createElement('div');
      document.body.append(host);
      const m = mountOffsetMeter(host, {});
      const out = {};
      out.initial = host.querySelector('[data-part="readout"]').textContent; // 値なしで始まる
      const props = { offsetMs: 23, beatMs: 500, history: [{ beat: 1, ms: 20 }, { beat: 2, ms: 21 }, { beat: 3, ms: 22 }], sync: false };
      m.update(props);
      out.nodes1 = host.querySelectorAll('*').length;
      // 毎フレーム同じ値で呼ばれても、属性・文字を書き換えない（rAF から呼ばれる）
      let mutations = 0;
      const mo = new MutationObserver((l) => { mutations += l.length; });
      mo.observe(host, { subtree: true, attributes: true, childList: true, characterData: true });
      for (let i = 0; i < 50; i++) m.update({ ...props, history: [...props.history] });
      await new Promise((res) => setTimeout(res, 0));
      out.mutationsSame = mutations + mo.takeRecords().length;
      // 値が変わる更新を繰り返しても、要素は増えない
      for (let i = 0; i < 200; i++) m.update({ ...props, offsetMs: (i % 100) - 50, history: Array.from({ length: 12 }, (_, k) => ({ beat: i + k, ms: k })) });
      out.nodes2 = host.querySelectorAll('*').length;
      // null → 戻る
      m.update({ offsetMs: null, beatMs: 500, history: props.history, sync: true, noneReason: 'b-no-grid' });
      out.nullText = host.querySelector('[data-part="readout"]').textContent;
      out.nullB = host.querySelector('[data-part="b-dot"]').getAttribute('visibility');
      m.update(props);
      out.backB = host.querySelector('[data-part="b-dot"]').getAttribute('visibility');
      mo.disconnect();
      m.destroy();
      out.afterDestroy = host.children.length;
      host.remove();
      return out;
    });
    assert.equal(r.initial, 'ずれを表示できません');
    assert.equal(r.mutationsSame, 0, '同じ props で DOM が書き換わった');
    assert.equal(r.nodes2, r.nodes1, '更新で要素が増えた');
    assert.equal(r.nullText, 'Bの曲に拍の情報がありません');
    assert.equal(r.nullB, 'hidden');
    assert.equal(r.backB, 'visible');
    assert.equal(r.afterDestroy, 0);
    assert.deepEqual(errors, []);
  },
};
