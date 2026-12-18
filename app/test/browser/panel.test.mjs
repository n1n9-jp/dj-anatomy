// U-1／FIX-U：gallery のパネルの節（デッキ・ミキサー・1点スライダー）をヘッドレス Chrome で開いて確かめる。
import assert from 'node:assert/strict';

export const tests = {
  'gallery：エラー0、スライダーが定義どおり、スクリーンショット': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1440, height: 900 } });
    await page.waitForSelector('#gallery-panel .seek');

    const info = await page.evaluate(() => {
      const num = (s) => parseFloat(s);
      const wraps = [...document.querySelectorAll('#gallery-panel .seek-wrap')];
      return wraps.map((w) => {
        const input = w.querySelector('input.seek');
        const tick = w.querySelector('.seek-tick');
        const cs = getComputedStyle(input);
        const rootCs = getComputedStyle(document.documentElement);
        const ir = input.getBoundingClientRect(), tr = tick.getBoundingClientRect();
        const frac = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min));
        return {
          label: input.getAttribute('aria-label'),
          disabled: input.disabled, height: ir.height, cursor: cs.cursor, appearance: cs.appearance,
          rule: rootCs.getPropertyValue('--rule').trim(), ink: rootCs.getPropertyValue('--ink').trim(), paper: rootCs.getPropertyValue('--paper').trim(),
          ticks: w.querySelectorAll('.seek-tick').length, tickHidden: tick.hidden, tickW: tr.width,
          tickCx: tr.left + tr.width / 2 - ir.left, inputW: ir.width, frac,
          min: input.min, max: input.max,
        };
      });
    });

    // デッキ2＋状態見本のデッキ3＋ミキサー（EQ6＋フェーダー2＋クロスフェーダー1）＋狭いミキサー9＋単体4＋自動合わせの見本3＝計30本
    assert.equal(info.length, 2 + 3 + 9 + 9 + 4 + 3, `スライダーの数 ${info.length}`);
    const toRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
    for (const s of info) {
      assert.ok(s.label, 'aria-label がある');
      assert.ok(s.height >= 28, `${s.label}: 高さ ${s.height}`);
      if (!s.disabled) assert.equal(s.cursor, 'ew-resize', `${s.label}: cursor`);   // 無効のものは動かせないので既定のカーソル
      assert.equal(s.appearance, 'none');
      assert.equal(s.ticks, 1, `${s.label}: 目盛りは1本`);
      assert.equal(s.tickHidden, false);
      assert.equal(s.tickW, 2);
    }
    // 目盛りの位置：ピッチ・EQ は中央（0）、フェーダーは右端（全開）、クロスフェーダーは中央
    for (const s of info) {
      const expectFrac = /フェーダー/.test(s.label) && !/クロス/.test(s.label) ? 1 : 0.5;
      const expectX = 10 + (s.inputW - 20) * expectFrac;
      assert.ok(Math.abs(s.tickCx - expectX) < 0.6, `${s.label}: 目盛りのx ${s.tickCx} ≠ ${expectX}`);
    }
    // ピッチの見出し・書式（B は +1.6%、BPM 124.0 → 126.0）
    const readouts = await page.$$eval('#gallery-panel .stage:not([data-states]):not([data-sync]) .deck-panel .readout', (els) => els.map((e) => e.textContent));
    assert.deepEqual(readouts, ['0.0% → 124.0 BPM', '+1.6% → 126.0 BPM']);
    // A・B は色と文字の両方
    const chips = await page.$$eval('#gallery-panel .stage:not([data-states]):not([data-sync]) .deck-panel .deck-chip', (els) => els.map((e) => [e.textContent, e.dataset.deck]));
    assert.deepEqual(chips, [['● A', 'A'], ['◆ B', 'B']]);

    // 画素で確かめる（疑似要素の computed style は信用できないので、描かれた結果を見る）。
    // 単体の「ピッチ −5.20%」：トラックは2px・トラック色（罫線色より濃い）・つまみの左右で同じ、つまみは直径20px以上の墨色の丸
    const target = await page.$('#gallery-panel input.seek[aria-label^="ピッチ −5.20%"]');
    await target.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const box = await target.boundingBox();
    const sc = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));   // clip は文書の座標
    const b64 = await page.screenshot({ clip: { x: Math.floor(box.x + sc.x), y: Math.floor(box.y + sc.y), width: Math.ceil(box.width), height: Math.ceil(box.height) }, encoding: 'base64' });
    // トラックの色：slider.css の --seek-track（--ink-soft と --paper の混色）。描かれる色を canvas で rgb に直して取る
    const trackRgb = await page.evaluate(() => {
      const wrap = document.querySelector('#gallery-panel .seek-wrap');
      const probe = document.createElement('i');
      probe.style.cssText = 'display:block;width:1px;height:1px;background:var(--seek-track)';
      wrap.append(probe);
      const bg = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const c = new OffscreenCanvas(1, 1), g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, 1, 1);
      return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
    });
    const hexRgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const ratio = contrast(trackRgb, hexRgb(info[0].paper));
    assert.ok(ratio >= 3, `トラックと背景のコントラスト ${ratio.toFixed(2)}:1（3:1 以上）`);
    assert.ok(contrast(hexRgb(info[0].rule), hexRgb(info[0].paper)) < 2, '（参考）罫線色のままだと薄い');

    const px = await page.evaluate(async (b64, frac, colors) => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
      const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const W = img.width, H = img.height, d = g.getImageData(0, 0, W, H).data;
      const at = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      const same = (a, b, tol = 6) => a.every((v, i) => Math.abs(v - b[i]) <= tol);
      const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
      const rule = colors.track, paper = rgb(colors.paper), ink = rgb(colors.ink);   // rule＝トラックの色
      const cx = Math.round(10 + (W - 20) * frac);
      // 縦：つまみの中心を通る列で、墨色の連続の長さ
      let top = null, bottom = null;
      for (let y = 0; y < H; y++) if (same(at(cx, y), ink, 40)) { top ??= y; bottom = y; }
      // 横：つまみの左右 60px の位置で、トラックの色の行数（上下は紙の色）
      const trackRows = (x) => { const rows = []; for (let y = 0; y < H; y++) if (!same(at(x, y), paper, 3)) rows.push([y, at(x, y)]); return rows; };
      const L = trackRows(cx - 60), R = trackRows(cx + 60);
      // 中央の核（14px）と紙の縁：つまみの中心から縦に ±7 は墨色、±8〜10 付近は紙の色
      const core = []; for (let y = 0; y < H; y++) if (same(at(cx, y), ink, 12)) core.push(y);
      return {
        W, H, cx, extent: top === null ? 0 : bottom - top + 1,
        L: L.map(([y, c]) => ({ y, ok: same(c, rule, 8) })), R: R.map(([y, c]) => ({ y, ok: same(c, rule, 8) })),
        coreLen: core.length, paperBand: same(at(cx, Math.round((top + bottom) / 2) - 8), paper, 12) || same(at(cx, Math.round((top + bottom) / 2) - 9), paper, 12),
        notTrackInk: same(at(cx - 60, Math.round(H / 2)), ink, 20),
      };
    }, b64, 0.175, await page.evaluate((track) => { const cs = getComputedStyle(document.documentElement); return { track, paper: cs.getPropertyValue('--paper').trim(), ink: cs.getPropertyValue('--ink').trim() }; }, trackRgb));
    assert.equal(px.L.length, 2, `左のトラックの太さ ${JSON.stringify(px.L)}`);
    assert.equal(px.R.length, 2, `右のトラックの太さ ${JSON.stringify(px.R)}`);
    assert.ok(px.L.every((r) => r.ok) && px.R.every((r) => r.ok), '左右のトラックが同じトラック色（塗りなし）');
    assert.deepEqual(px.L.map((r) => r.y), px.R.map((r) => r.y), '左右で同じ高さ');
    assert.ok(px.extent >= 20, `つまみの直径 ${px.extent}`);
    assert.ok(px.coreLen >= 14, `つまみの墨色の核 ${px.coreLen}`);
    assert.ok(px.paperBand, 'つまみの周りに背景色の縁がある');
    console.log(`    つまみ：墨色の外径 ${px.extent}px（核 ${px.coreLen}px）、トラック 左${px.L.length}px／右${px.R.length}px`);

    const file = await ctx.saveShot(page, 'gallery-panel', { fullPage: true });
    console.log(`    saved ${file}`);
    assert.deepEqual(errors, []);
  },

  'スライダー：キー操作・ダブルクリック・読み上げ': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('#gallery-panel .seek');
    await page.evaluate(async () => {
      const { mountSlider } = await import('/src/ui/slider.ts');
      const host = document.createElement('div');
      host.id = 'probe'; host.style.cssText = 'width:300px;position:fixed;left:20px;top:20px;background:#fff;z-index:9';
      document.body.append(host);
      window.__calls = [];
      const s = mountSlider(host, { onInput: (v) => { window.__calls.push(['input', v]); s.update(base(v)); }, onChange: (v) => window.__calls.push(['change', v]) });
      const base = (v) => ({ value: v, min: -8, max: 8, step: 0.01, coarseStep: 0.1, pageStep: 1, tick: 0, resetValue: 0, ariaLabel: 'テスト用ピッチ', valueText: String(v) });
      s.update(base(0));
    });
    const val = () => page.$eval('#probe input', (i) => Number(i.value));
    await page.focus('#probe input');
    await page.keyboard.press('ArrowRight');
    assert.equal(await val(), 0.01);
    for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
    assert.equal(await val(), 0.1);
    await page.keyboard.down('Shift'); await page.keyboard.press('ArrowRight'); await page.keyboard.up('Shift');
    assert.equal(await val(), 0.2);
    await page.keyboard.press('PageUp');
    assert.equal(await val(), 1.2);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await val(), 1.19);
    await page.keyboard.press('0');
    assert.equal(await val(), 0);
    await page.keyboard.press('End');
    assert.equal(await val(), 8);
    await page.keyboard.press('ArrowRight');
    assert.equal(await val(), 8);
    await page.keyboard.press('Delete');
    assert.equal(await val(), 0);
    // 矢印キーのたびに onChange（確定）も呼ばれる
    const calls = await page.evaluate(() => window.__calls);
    assert.ok(calls.some((c) => c[0] === 'change' && c[1] === 0.01));
    // 動かしたあとダブルクリックで 0% に戻る（スナップなしなので、0 以外の位置から戻す）
    await page.keyboard.press('PageUp');
    assert.equal(await val(), 1);
    await page.click('#probe input', { count: 2, offset: { x: 4, y: 14 } });
    assert.equal(await val(), 0);
    // aria
    const aria = await page.$eval('#probe input', (i) => [i.getAttribute('aria-label'), i.getAttribute('aria-valuetext'), i.type]);
    assert.deepEqual(aria, ['テスト用ピッチ', '0', 'range']);
    // 0% の近くで勝手に吸い付かない
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    assert.equal(await val(), 0.03);
    assert.deepEqual(errors, []);
  },

  'デッキ：ナッジは押している間だけ、押下中は縁が濃い。ピッチの幅、ドロップ': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('#gallery-panel .deck-panel');
    await page.evaluate(async () => {
      const { mountDeckPanel } = await import('/src/ui/deckPanel.ts');
      const host = document.createElement('div');
      host.id = 'deckProbe'; host.style.cssText = 'width:460px;position:fixed;right:20px;top:20px;background:#fff;z-index:9';
      document.body.append(host);
      window.__ev = [];
      const props = { deck: 'A', status: 'ready', title: 'T', bpm: 120, key: '8A', energy: 5, remainingSec: 61, playing: false, pitchPct: 0, pitchRangePct: 8, keylock: false };
      const d = mountDeckPanel(host, {
        onFile: (f) => window.__ev.push(['file', f.name]), onPlayPause: () => window.__ev.push(['play']), onCue: () => window.__ev.push(['cue']),
        onNudge: (dir, down) => window.__ev.push(['nudge', dir, down]), onPitch: (v) => window.__ev.push(['pitch', v]),
        onPitchRange: (r) => window.__ev.push(['range', r]), onKeylock: (on) => window.__ev.push(['keylock', on]),
      });
      d.update(props);
      window.__deck = { d, props };
    });
    const ev = () => page.evaluate(() => window.__ev);
    const btn = async (label) => (await page.$(`#deckProbe button[aria-label="${label}"]`));
    const fwd = await btn('ナッジ：速く（押している間だけ）');
    const box = await fwd.boundingBox();
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const border = () => page.evaluate(() => { const b = document.querySelector('#deckProbe .nudge:last-of-type'); const cs = getComputedStyle(b); return { cls: b.classList.contains('is-pressed'), color: cs.borderTopColor, shadow: cs.boxShadow }; });
    const rest = await border();
    await page.mouse.move(cx, cy); await page.mouse.down();
    assert.deepEqual((await ev()).filter((e) => e[0] === 'nudge'), [['nudge', 1, true]]);
    const pressed = await border();
    assert.equal(pressed.cls, true); assert.notEqual(pressed.color, rest.color); assert.notEqual(pressed.shadow, 'none');
    await page.mouse.up();
    assert.deepEqual((await ev()).filter((e) => e[0] === 'nudge'), [['nudge', 1, true], ['nudge', 1, false]]);
    assert.equal((await border()).cls, false);
    // 押したまま外へ出して離しても、必ず離した扱いになる
    await page.evaluate(() => { window.__ev.length = 0; });
    await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx - 300, cy + 200); await page.mouse.up();
    assert.deepEqual(await ev(), [['nudge', 1, true], ['nudge', 1, false]]);
    // キーボード（Space を押している間だけ）
    await page.evaluate(() => { window.__ev.length = 0; });
    await fwd.focus();
    await page.keyboard.down('Space'); await page.keyboard.down('Space'); await page.keyboard.up('Space');
    assert.deepEqual(await ev(), [['nudge', 1, true], ['nudge', 1, false]]);
    // 押している最中にパネルを作り直す（destroy）と離す
    await page.evaluate(() => { window.__ev.length = 0; });
    await page.mouse.move(cx, cy); await page.mouse.down();
    await page.evaluate(() => window.__deck.d.destroy());
    assert.deepEqual(await ev(), [['nudge', 1, true], ['nudge', 1, false]]);
    await page.mouse.up();

    // 再度出して、ほかの操作
    await page.evaluate(async () => {
      const { mountDeckPanel } = await import('/src/ui/deckPanel.ts');
      window.__ev.length = 0;
      const host = document.getElementById('deckProbe');
      const d = mountDeckPanel(host, {
        onFile: (f) => window.__ev.push(['file', f.name]), onPlayPause: () => window.__ev.push(['play']), onCue: () => window.__ev.push(['cue']),
        onNudge: () => {}, onPitch: (v) => window.__ev.push(['pitch', v]),
        onPitchRange: (r) => window.__ev.push(['range', r]), onKeylock: (on) => window.__ev.push(['keylock', on]),
      });
      d.update(window.__deck.props);
    });
    await page.click('#deckProbe button[aria-label="再生"]');
    await page.click('#deckProbe button[aria-label^="CUE"]');
    await page.click('#deckProbe [role="radio"]:last-child');
    await page.click('#deckProbe .deck-opts .seg:last-child button');
    assert.deepEqual(await ev(), [['play'], ['cue'], ['range', 16], ['keylock', true]]);
    // ピッチのキー（0.01% 刻み）がコールバックに届く
    await page.evaluate(() => { window.__ev.length = 0; });
    await page.focus('#deckProbe input.seek');
    await page.keyboard.press('ArrowRight');
    assert.deepEqual((await ev()).filter((e) => e[0] === 'pitch'), [['pitch', 0.01]]);
    // ドロップ：曲名の欄にファイルを落とすと onFile
    await page.evaluate(() => {
      window.__ev.length = 0;
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(4)], 'x.m4a', { type: 'audio/mp4' }));
      const t = document.querySelector('#deckProbe .deck-title');
      t.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }));
      window.__over = t.classList.contains('is-dragover');
      t.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    });
    assert.equal(await page.evaluate(() => window.__over), true);
    assert.deepEqual(await ev(), [['file', 'x.m4a']]);
    assert.deepEqual(errors, []);
  },

  'ミキサー：どのスライダーも onEq／onFader／onCrossfader に届く。EQ の種類': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('#gallery-panel .mixer-panel');
    const labels = await page.$$eval('#gallery-panel .stage:not([data-narrow]) .mixer-panel input.seek', (els) => els.map((e) => e.getAttribute('aria-label')));
    assert.deepEqual(labels, [
      'A 高域のEQ', 'B 高域のEQ', 'A 中域のEQ', 'B 中域のEQ', 'A 低域のEQ', 'B 低域のEQ',
      'A のチャンネルフェーダー', 'B のチャンネルフェーダー', 'クロスフェーダー（左がA、右がB）',
    ]);
    const kinds = await page.$$eval('#gallery-panel .stage:not([data-narrow]) .mixer-panel [role="radio"]', (els) => els.map((e) => e.getAttribute('aria-checked')));
    assert.deepEqual(kinds, ['true', 'false']);
    await page.click('#gallery-panel .mixer-panel [role="radio"]:last-child');
    const kinds2 = await page.$$eval('#gallery-panel .stage:not([data-narrow]) .mixer-panel [role="radio"]', (els) => els.map((e) => e.getAttribute('aria-checked')));
    assert.deepEqual(kinds2, ['false', 'true']);
    // B の低域EQ：キーで動く。更新後も値が保たれる
    await page.focus('#gallery-panel .mixer-panel input[aria-label="B 低域のEQ"]');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.$eval('#gallery-panel .mixer-panel input[aria-label="B 低域のEQ"]', (i) => i.value), '-0.01');
    // クロスフェーダー：Home で A いっぱい、Delete で中央
    await page.focus('#gallery-panel .mixer-panel input[aria-label^="クロス"]');
    await page.keyboard.press('Home');
    assert.equal(await page.$eval('#gallery-panel .mixer-panel input[aria-label^="クロス"]', (i) => i.value), '0');
    await page.keyboard.press('Delete');
    assert.equal(await page.$eval('#gallery-panel .mixer-panel input[aria-label^="クロス"]', (i) => i.value), '0.5');
    // フェーダーは Delete で全開（1）に戻る。「0」キーでは動かない
    await page.focus('#gallery-panel .mixer-panel input[aria-label="B のチャンネルフェーダー"]');
    await page.keyboard.press('0');
    assert.equal(await page.$eval('#gallery-panel .mixer-panel input[aria-label="B のチャンネルフェーダー"]', (i) => i.value), '0.7');
    await page.keyboard.press('Delete');
    assert.equal(await page.$eval('#gallery-panel .mixer-panel input[aria-label="B のチャンネルフェーダー"]', (i) => i.value), '1');
    assert.deepEqual(errors, []);
  },

  'デッキ：解析中でも再生・CUE・ナッジ・ピッチを操作できる。進み具合は progress だけで出す': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('#gallery-panel .deck-panel');
    const r = await page.evaluate(async () => {
      const { mountDeckPanel } = await import('/src/ui/deckPanel.ts');
      const host = document.createElement('div');
      host.style.cssText = 'width:460px;position:fixed;right:20px;top:20px;background:#fff;z-index:9';
      document.body.append(host);
      const ev = [];
      const d = mountDeckPanel(host, {
        onFile: () => {}, onPlayPause: () => ev.push('play'), onCue: () => ev.push('cue'),
        onNudge: (dir, down) => ev.push(`nudge${dir}${down ? 'v' : '^'}`), onPitch: (v) => ev.push(`pitch${v}`),
        onPitchRange: () => {}, onKeylock: () => {},
      });
      const base = { deck: 'B', title: 'T', bpm: null, key: null, energy: null, remainingSec: 90, playing: false, pitchPct: 0, pitchRangePct: 8, keylock: false };
      const state = () => ({
        disabled: [host.querySelector('.btn.play'), host.querySelector('.btn.cue'), ...host.querySelectorAll('.btn.nudge'), host.querySelector('input.seek')].map((e) => e.disabled),
        sub: host.querySelector('.deck-title .sub').textContent, subHidden: host.querySelector('.deck-title .sub').hidden,
        remain: host.querySelector('.deck-remain .mono').textContent,
      });
      const out = {};
      for (const [name, p] of [
        ['analyzing', { status: 'analyzing', progress: 0.42 }], ['analyzingNoProgress', { status: 'analyzing' }],
        ['readyProgress', { status: 'ready', progress: 0.5 }], ['ready', { status: 'ready' }], ['readyDone', { status: 'ready', progress: 1 }],
        ['loading', { status: 'loading' }], ['empty', { status: 'empty' }], ['error', { status: 'error', error: 'x' }],
      ]) { d.update({ ...base, ...p }); out[name] = state(); }
      // 解析中に操作が届く
      d.update({ ...base, status: 'analyzing', progress: 0.42 });
      host.querySelector('.btn.play').click(); host.querySelector('.btn.cue').click();
      out.ev = ev.slice();
      host.remove();
      return out;
    });
    const enabled = [false, false, false, false, false];
    for (const k of ['analyzing', 'analyzingNoProgress', 'readyProgress', 'ready', 'readyDone']) assert.deepEqual(r[k].disabled, enabled, `${k}: 操作できる`);
    for (const k of ['loading', 'empty', 'error']) assert.deepEqual(r[k].disabled, [true, true, true, true, true], `${k}: 操作できない`);
    assert.equal(r.analyzing.sub, '解析中 42%');
    assert.equal(r.analyzingNoProgress.sub, '解析中…');
    assert.equal(r.readyProgress.sub, '解析中 50%', 'progress だけで出る');
    assert.equal(r.ready.subHidden, true);
    assert.equal(r.readyDone.subHidden, true, 'progress 1 なら出さない');
    assert.equal(r.analyzing.remain, '\u22121:30', '解析中でも残り時間が出る');
    assert.deepEqual(r.ev, ['play', 'cue']);
    assert.deepEqual(errors, []);
  },

  'デッキ（SY-1）：自動合わせの待ち・自動のピッチ・手動の答え。切り替え': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1280, height: 800 } });
    await page.waitForSelector('#gallery-panel [data-sync] .deck-panel');
    const r = await page.evaluate(async () => {
      const { mountDeckPanel } = await import('/src/ui/deckPanel.ts');
      const host = document.createElement('div');
      host.style.cssText = 'width:400px;position:fixed;right:20px;top:20px;background:#fff;z-index:9';
      document.body.append(host);
      const ev = [];
      const d = mountDeckPanel(host, {
        onFile: () => {}, onPlayPause: () => ev.push('play'), onCue: () => {},
        onNudge: (dir, down) => ev.push(`nudge${dir}${down ? 'v' : '^'}`), onPitch: (v) => ev.push(`pitch${v}`),
        onPitchRange: () => {}, onKeylock: () => {},
      });
      const base = { deck: 'B', status: 'ready', title: 'T', bpm: 126, key: null, energy: null, remainingSec: 90, playing: true, pitchPct: 1.5873, pitchRangePct: 8, keylock: false };
      const q = (s) => host.querySelector(s);
      const look = () => ({
        play: q('.btn.play').textContent, waiting: q('.btn.play').classList.contains('is-waiting'), pressed: q('.btn.play').getAttribute('aria-pressed'),
        playDisabled: q('.btn.play').disabled, nudge: [...host.querySelectorAll('.btn.nudge')].map((b) => b.disabled), seek: q('input.seek').disabled,
        readout: q('.readout').textContent, sliderOpacity: getComputedStyle(q('.pitch-slider')).opacity, answer: q('.deck-answer').hidden ? null : q('.deck-answer').textContent,
        clipped: [...host.querySelectorAll('.btn.play .wait-1, .btn.play .wait-2')].some((e) => e.scrollWidth > e.clientWidth + 1),
        rowOverflow: q('.deck-pitch .row').scrollWidth > q('.deck-pitch .row').clientWidth + 1,
        transportOverflow: q('.deck-transport').scrollWidth > q('.deck-transport').clientWidth + 1,
      });
      const out = {};
      d.update({ ...base, waiting: { line1: 'A の 17小節目の頭で入ります', line2: 'あと 3拍・押すと取り消し' }, auto: '自動 +1.59%（126 → 128 BPM）' });
      out.waiting = look();
      q('.btn.play').click();
      d.update({ ...base, auto: '自動 +1.59%（126 → 128 BPM）' });
      out.auto = look();
      d.update({ ...base, playing: false, pitchPct: 0, answer: '答え：ピッチ +1.59%（126 → 128 BPM）、A の 17小節目の頭で入れる' });
      out.manual = look();
      out.ev = ev.slice();
      host.remove();
      const sw = [...document.querySelectorAll('#gallery-panel .sync-switch')].map((e) => ({
        auto: e.querySelector('[data-mode="auto"]').getAttribute('aria-checked'), manual: e.querySelector('[data-mode="manual"]').getAttribute('aria-checked'),
        answerShown: !e.querySelector('.answer-toggle').closest('[hidden]'), answer: e.querySelector('.answer-toggle').textContent,
      }));
      return { ...out, sw };
    });
    assert.equal(r.waiting.waiting, true);
    assert.equal(r.waiting.play, 'A の 17小節目の頭で入りますあと 3拍・押すと取り消し');
    assert.equal(r.waiting.pressed, 'false', '待っているあいだは「再生中」の見た目にしない');
    assert.equal(r.waiting.playDisabled, false, '待っているあいだも押せる（取り消し）');
    assert.equal(r.waiting.transportOverflow, false, '待ちのボタンで操作の列があふれる');
    assert.equal(r.waiting.clipped, false, '待ちの文が切れている（400px のパネル）');
    assert.deepEqual(r.ev, ['play']);
    assert.equal(r.auto.waiting, false);
    assert.equal(r.auto.readout, '自動 +1.59%（126 → 128 BPM）');
    assert.deepEqual(r.auto.nudge, [true, true], '自動の間、ナッジは触れない');
    assert.equal(r.auto.seek, true, '自動の間、ピッチのスライダーは触れない');
    assert.ok(Number(r.auto.sliderOpacity) < 0.5, `自動の間、スライダーが薄くない（${r.auto.sliderOpacity}）`);
    assert.equal(r.auto.rowOverflow, false, '自動のピッチの文があふれる（400px）');
    assert.equal(r.auto.answer, null);
    assert.equal(r.manual.readout, '0.0% → 126.0 BPM');
    assert.deepEqual(r.manual.nudge, [false, false]);
    assert.equal(r.manual.seek, false);
    assert.equal(r.manual.answer, '答え：ピッチ +1.59%（126 → 128 BPM）、A の 17小節目の頭で入れる');
    assert.deepEqual(r.sw, [
      { auto: 'true', manual: 'false', answerShown: false, answer: '答え：表示' },
      { auto: 'false', manual: 'true', answerShown: true, answer: '答え：表示' },
    ]);
    await page.click('#gallery-panel .sync-switch [data-mode="manual"]');
    assert.equal(await page.$eval('#gallery-panel .sync-switch', (e) => e.querySelector('[data-mode="manual"]').getAttribute('aria-checked')), 'true');
    await ctx.saveShot?.(page, 'panel-sync');
    assert.deepEqual(errors, []);
  },

  '文言：ピッチ・ピッチの幅、EQ の種類（アイソレーター／狭いと帯域）': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    await page.waitForSelector('#gallery-panel .mixer-panel');
    const caps = await page.$$eval('#gallery-panel .stage:not([data-states]):not([data-sync]) .deck-panel .deck-pitch .cap, #gallery-panel .stage:not([data-states]):not([data-sync]) .deck-panel .deck-opts .cap', (els) => els.map((e) => e.textContent));
    assert.deepEqual(caps, ['ピッチ（ダブルクリックで0%に戻す）', 'ピッチの幅', 'ピッチ（ダブルクリックで0%に戻す）', 'ピッチの幅']);
    const text = await page.$eval('#gallery-panel', (e) => e.innerText);
    assert.ok(!/PITCH|0キー|アイソ(?!レーター)/.test(text), '古い文言が残っていない');
    // 広いミキサー：「アイソレーター」。切れずに列に収まる。aria-label は正式名のまま
    const read = (sel) => page.$eval(sel, (panel) => {
      const btn = panel.querySelector('[role="radio"]');
      const seg = btn.parentElement, col = seg.parentElement;
      return { text: btn.innerText, aria: btn.getAttribute('aria-label'), segW: seg.getBoundingClientRect().width, colW: col.getBoundingClientRect().width, panelW: panel.getBoundingClientRect().width };
    });
    const wide = await read('#gallery-panel .stage:not([data-narrow]):not([data-states]) .mixer-panel');
    assert.equal(wide.text, 'アイソレーター');
    assert.ok(wide.aria.startsWith('アイソレーター型'));
    assert.ok(wide.segW <= wide.colW + 0.5, `広い：seg ${wide.segW} が列 ${wide.colW} に収まる`);
    const narrow = await read('#gallery-panel .stage[data-narrow] .mixer-panel');
    assert.ok(narrow.panelW < 460, `狭いパネル ${narrow.panelW}`);
    assert.equal(narrow.text, '帯域');
    assert.ok(narrow.aria.startsWith('アイソレーター型'));
    assert.ok(narrow.segW <= narrow.colW + 0.5, `狭い：seg ${narrow.segW} が列 ${narrow.colW} に収まる`);
    // 狭い中でもスライダーが十分な幅をもつ
    const minW = await page.$$eval('#gallery-panel .stage[data-narrow] input.seek', (els) => Math.min(...els.map((e) => e.getBoundingClientRect().width)));
    assert.ok(minW >= 90, `狭いミキサーのスライダー幅 ${minW}`);
    assert.deepEqual(errors, []);
  },
};
