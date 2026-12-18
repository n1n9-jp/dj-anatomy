// H-1：使い方の手順を画面全体（index.html?test）で確かめる。
//
//  1  自動：fx-128 / fx-126 で 1→7 を、本物の操作（ファイルを選ぶ、キー Q・U、クロスフェーダーとLOWのつまみをマウスでドラッグ）で歩く。
//     各手順で「まだ起きていない操作では進まない」「その操作で進む」を確かめる。B を入れる手順は、予約して待っているあいだは進まず、入ったときに進む。
//     1440×900 と 1280×800 の両方で、帯が切れていない・見出しの他の部品に重ならない・強調が枠からはみ出さないことを各手順で確かめる
//  2  手動：切り替えて 1→8。ピッチ（キー Shift+K）で「答え」の ±0.1% に入ると進み、SY-1 の 4b と同じ方法（A と B を同じ時刻に予約、B は 4ms 遅れ）で
//     ずれ ±10ms を 8拍保って「合いました」が出ると進む
//  3  開閉：×で閉じる／「使い方」で開く、localStorage に覚える（再読み込みしても同じ）。閉じているあいだも手順は進む。初めて開いたときは開いている
//  4  localStorage が使えなくても（読み書きが例外）、エラーなしで開閉できる
//
// スクリーンショット：環境変数 H1_SHOTS にディレクトリを渡すと、1・4・6 手目を 1440×900 と 1280×800 で保存する（git には入れない）。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { openApp, loadDeck, sleep, FIXTURES } from '../support/app-page.mjs';

export const timeout = 240000;

const waitFor = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, { timeout: ms, polling: 20 }, arg);
const waitStep = (page, id, ms = 8000) => waitFor(page, (i) => document.querySelector('.guide-strip')?.dataset.step === i, id, ms);

/** ページの JS より前に走る。1つのタブの中では1回だけ localStorage を空にする（再読み込みでは残す） */
const freshStorage = () => {
  try {
    if (!sessionStorage.getItem('__h1')) { localStorage.clear(); sessionStorage.setItem('__h1', '1'); }
  } catch { /* 使えないときは何もしない */ }
};

async function open(ctx, { viewport, init = freshStorage, need } = {}) {
  const r = await openApp(ctx, { need, init });
  if (viewport) await r.page.setViewport(viewport);
  return r;
}

/** 帯の状態 */
const strip = (page) => page.evaluate(() => {
  const s = document.querySelector('.guide-strip');
  return {
    hidden: s.hidden, step: s.dataset.step ?? null,
    no: s.querySelector('.guide-no').textContent, text: s.querySelector('.guide-text').textContent,
    targets: [...document.querySelectorAll('.guide-target')].map((e) => `${e.closest('[data-region]').dataset.region}|${[...e.classList].filter((c) => c !== 'guide-target' && !c.startsWith('is-')).join(' ')}`),
    btn: document.querySelector('.guide-toggle').getAttribute('aria-expanded'),
  };
});

/** 帯が切れていない・他の部品に重ならない・強調が領域からはみ出さない */
async function checkFit(page, label) {
  const r = await page.evaluate(() => {
    const rect = (e) => e.getBoundingClientRect();
    const header = rect(document.querySelector('[data-region="header"]'));
    const s = document.querySelector('.guide-strip');
    const sr = rect(s);
    const t = s.querySelector('.guide-text');
    const others = ['.app-title', '.guide-button-host', '.sync-switch', '.app-status'].map((q) => [q, rect(document.querySelector(q))]);
    const overlap = others.filter(([, o]) => !(sr.right <= o.left + 0.5 || sr.left >= o.right - 0.5 || sr.bottom <= o.top || sr.top >= o.bottom)).map(([q]) => q);
    const ring = 9;     // 強調の輪郭（3px）＋脈打ちの最大の外側への広がり（6px）
    const clipped = [...document.querySelectorAll('.guide-target')].filter((e) => {
      const b = rect(e), reg = rect(e.closest('[data-region]'));
      return b.left - ring < reg.left || b.right + ring > reg.right || b.top - ring < reg.top || b.bottom + ring > reg.bottom;
    }).map((e) => e.className);
    return {
      stripInHeader: sr.top >= header.top && sr.bottom <= header.bottom && sr.left >= header.left && sr.right <= header.right,
      textFits: t.scrollHeight <= t.clientHeight + 1 && t.scrollWidth <= t.clientWidth + 1,
      stripW: Math.round(sr.width), stripH: Math.round(sr.height),
      overlap, clipped,
      pageFits: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
      headerFits: document.querySelector('.app-right').getBoundingClientRect().right <= innerWidth,
    };
  });
  const msg = `${label}：${JSON.stringify(r)}`;
  assert.equal(r.stripInHeader, true, `帯がヘッダからはみ出している。${msg}`);
  assert.equal(r.textFits, true, `帯の文が切れている。${msg}`);
  assert.deepEqual(r.overlap, [], `帯がヘッダの他の部品に重なっている。${msg}`);
  assert.deepEqual(r.clipped, [], `強調が領域の縁で切れる。${msg}`);
  assert.equal(r.pageFits, true, `画面が横・縦にはみ出している。${msg}`);
  assert.equal(r.headerFits, true, `ヘッダの右端が切れている。${msg}`);
  return r;
}

async function shot(page, name) {
  const dir = process.env.H1_SHOTS;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  await sleep(250);
  await page.screenshot({ path: path.join(dir, `${name}.png`) });
}

/** 範囲スライダー（input[type=range]）のつまみを掴んで、frac（0〜1）の位置へ動かす。途中で check を呼べる */
async function drag(page, sel, from, steps) {
  const box = await (await page.$(sel)).boundingBox();
  const x = (f) => box.x + 10 + (box.width - 20) * f;
  const y = box.y + box.height / 2;
  await page.mouse.move(x(from), y);
  await page.mouse.down();
  for (const [f, check] of steps) {
    await page.mouse.move(x(f), y, { steps: 8 });
    await sleep(250);                  // 数フレーム待ってから判定
    if (check) await check();
  }
  await page.mouse.up();
}
const stateOf = (page) => page.evaluate(() => { const s = window.__dj.state(); return { xf: s.mixer.xf, lowA: s.mixer.eq.A[0], rateB: s.decks.B.rate }; });

const LOW_A = '[data-region="mixer"] input[aria-label="A 低域のEQ"]';
const XF = '[data-region="mixer"] .mixer-xf input';
const TARGET = {
  loadA: ['deckA|deck-title'], loadB: ['deckB|deck-title'], playA: ['deckA|btn play'], enterB: ['deckB|btn play'],
  pitchB: ['deckB|deck-pitch'], nudgeB: ['deckB|btn play', 'deckB|btn nudge', 'deckB|btn nudge'],
  crossfade: ['mixer|mixer-xf'], lowA: ['mixer|seek-wrap'], finish: [],
};

/** ファイル選択（クリックで選ぶ）で、デッキに曲を入れる */
async function pickFile(page, deck, name) {
  const [chooser] = await Promise.all([page.waitForFileChooser(), page.click(`[data-region="deck${deck}"] .deck-title`)]);
  await chooser.accept([path.join(FIXTURES, `${name}.m4a`)]);
}

/** 5→6→7（自動）／6→7→8（手動）：クロスフェーダーと A の LOW。どちらのモードも同じ操作・同じしきい値 */
async function crossfadeAndLow(page, at, { shotTag, finishText, first }) {
  // クロスフェーダー：0.55 までは進まず、0.6 を越えたら進む（つまみを掴んだまま動かす）
  await drag(page, XF, 0.5, [
    [0.55, async () => {
      const st = await stateOf(page);
      assert.ok(st.xf > 0.5 && st.xf < 0.6, `クロスフェーダー ${st.xf}`);
      assert.equal((await strip(page)).step, 'crossfade', `クロスフェーダー ${st.xf} で進んだ（0.6 以上のはず）`);
    }],
    [0.45, async () => assert.equal((await strip(page)).step, 'crossfade', 'A 側へ動かしたのに進んだ')],
    [0.75, null],
  ]);
  await waitStep(page, 'lowA');
  assert.ok((await stateOf(page)).xf >= 0.6);
  const s6 = await at('lowA', first + 1, 'クロスフェーダーを動かした');
  assert.equal(s6.text, 'A の LOW を下げて、低音を B に渡す');
  if (shotTag) await shot(page, `step6-${shotTag}`);

  // 6→7 A の LOW：上げても、−0.2 では進まず、−0.5 以下で進む
  await drag(page, LOW_A, 0.5, [
    [0.85, async () => assert.equal((await strip(page)).step, 'lowA', 'LOW を上げたのに進んだ')],
    [0.4, async () => {
      const st = await stateOf(page);
      assert.ok(st.lowA < 0 && st.lowA > -0.5, `LOW ${st.lowA}`);
      assert.equal((await strip(page)).step, 'lowA', `LOW ${st.lowA} で進んだ（−0.5 以下のはず）`);
    }],
    [0.1, null],
  ]);
  await waitStep(page, 'finish');
  assert.ok((await stateOf(page)).lowA <= -0.5);
  const s7 = await at('finish', first + 2, '終わり');
  assert.equal(s7.text, finishText);
  // 戻しても、手順は戻らない
  await drag(page, LOW_A, 0.1, [[0.5, null]]);
  await sleep(300);
  assert.equal((await strip(page)).step, 'finish');
}

async function walkAuto(ctx, viewport) {
  const tag = `${viewport.width}x${viewport.height}`;
  const { page, errors } = await open(ctx, { viewport });
  const at = async (id, no, label) => {
    const s = await strip(page);
    assert.equal(s.hidden, false, `${label}：帯が出ていない`);
    assert.equal(s.step, id, `${label}：手順が ${s.step}（${id} のはず）`);
    assert.equal(s.no, `${no}/7`);
    assert.deepEqual(s.targets, TARGET[id], `${label}：強調の対象`);
    await checkFit(page, `${tag} ${id}`);
    return s;
  };

  // 1 初めて開いた：自動で開いている。A の曲の欄を強調
  assert.equal(await page.evaluate(() => localStorage.getItem('dj-anatomy.guide')), null, '初めて開いたのに記録がある');
  let s = await at('loadA', 1, '開いた直後');
  assert.equal(s.text, 'A（左下）の点線の欄に曲をドロップするか、クリックして選ぶ');
  assert.equal(s.btn, 'true');
  await shot(page, `step1-${tag}`);
  await sleep(400);
  await at('loadA', 1, '何もしないあいだ');

  // 1→2 A を選ぶ（欄をクリック → ファイル選択）
  await pickFile(page, 'A', 'fx-128');
  await waitStep(page, 'loadB');
  s = await at('loadB', 2, 'A を入れた');
  assert.equal(s.text, 'B（右下）の点線の欄にも、曲をドロップするか、クリックして選ぶ');
  assert.ok(await page.evaluate(() => window.__dj.state().decks.A.trackId), 'A が入っていない');

  // 2→3 B を選ぶ
  await pickFile(page, 'B', 'fx-126');
  await waitStep(page, 'playA');
  s = await at('playA', 3, 'B を入れた');
  assert.equal(s.text, 'A の再生を押す（キー Q）');
  await sleep(500);
  assert.equal((await strip(page)).step, 'playA', 'A を鳴らしていないのに進んだ');

  // 3→4 キー Q
  await page.keyboard.press('q');
  await waitStep(page, 'enterB');
  assert.equal(await page.evaluate(() => window.__dj.state().decks.A.playing), true);
  s = await at('enterB', 4, 'A を鳴らした');
  assert.equal(s.text, 'B の再生を押す（キー U）。自動で速さを合わせ、A の次の小節の頭から B が入る');
  await shot(page, `step4-${tag}`);
  await sleep(1200);
  assert.equal((await strip(page)).step, 'enterB', 'B を押していないのに進んだ');

  // 4→5 キー U。待っているあいだは進まず、入ったときに進む（毎フレーム見張る）
  await page.evaluate(() => {
    window.__bad = [];
    const tick = () => {
      const st = document.querySelector('.guide-strip').dataset.step, f = window.__djSync.follow('B');
      if (['crossfade', 'lowA', 'finish'].includes(st) && !(f && f.state === 'entered')) window.__bad.push(`${st} / follow=${f ? f.state : null}`);
      requestAnimationFrame(tick);
    };
    tick();
  });
  await page.keyboard.press('u');
  const w = await page.evaluate(() => ({ f: window.__djSync.follow('B')?.state, step: document.querySelector('.guide-strip').dataset.step, playing: window.__dj.state().decks.B.playing }));
  assert.equal(w.f, 'waiting', `U の直後に予約していない：${JSON.stringify(w)}`);
  assert.equal(w.playing, true);
  assert.equal(w.step, 'enterB', '予約して待っているだけなのに進んだ');
  await waitStep(page, 'crossfade', 10000);
  assert.equal(await page.evaluate(() => window.__djSync.follow('B')?.state), 'entered');
  assert.deepEqual(await page.evaluate(() => window.__bad), [], '入る前に手順が進んだ');
  s = await at('crossfade', 5, 'B が入った');
  assert.equal(s.text, 'クロスフェーダーをゆっくり B へ動かす');

  await crossfadeAndLow(page, at, { shotTag: tag, finishText: '1回つなげました。手動に切り替えると、同じことを自分で合わせる練習ができます', first: 5 });

  await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
  assert.deepEqual(errors, []);
}

export const tests = {
  '1 自動：1→7 を本物の操作で歩く（1440×900）': (ctx) => walkAuto(ctx, { width: 1440, height: 900 }),
  '1b 自動：1→7 を本物の操作で歩く（1280×800：切れない・重ならない）': (ctx) => walkAuto(ctx, { width: 1280, height: 800 }),

  '1c 帯の文が、すべての手順（自動 7・手動 8）で 1280×800 のヘッダに収まる': async (ctx) => {
    const { page, errors } = await open(ctx, { viewport: { width: 1280, height: 800 }, need: [] });
    // 実物の帯に、手順の文を順に書いて測る（番号は最長の「8/8」）。手動のピッチの文は答えの値つきの最長
    const texts = [
      'A（左下）の点線の欄に曲をドロップするか、クリックして選ぶ',
      'B（右下）の点線の欄にも、曲をドロップするか、クリックして選ぶ',
      'A の再生を押す（キー Q）',
      'B の再生を押す（キー U）。自動で速さを合わせ、A の次の小節の頭から B が入る',
      'B のピッチを、答えの値（−15.50%）に合わせる',
      'B の再生を A の小節の頭で押し、ナッジで◆を中央に寄せる（ずれ ±10ms 以内を 8拍）',
      'クロスフェーダーをゆっくり B へ動かす',
      'A の LOW を下げて、低音を B に渡す',
      '1回つなげました。手動に切り替えると、同じことを自分で合わせる練習ができます',
      '手動で1回つなげました。自動に切り替えると、同じことをツールが合わせます',
    ];
    await page.evaluate(() => { document.querySelector('.guide-no').textContent = '8/8'; });
    let widest = 0;
    for (const t of texts) {
      await page.evaluate((t) => { document.querySelector('.guide-text').textContent = t; }, t);
      const r = await checkFit(page, t);
      widest = Math.max(widest, r.stripW);
    }
    console.log(`    1280×800 の帯の幅 ${widest}px`);
    assert.deepEqual(errors, []);
  },

  '2 手動：1→8（ピッチは答えの値の ±0.1% で、ずれ ±10ms を 8拍保って「合いました」で進む）': async (ctx) => {
    const { page, errors } = await open(ctx);
    await page.click('.sync-switch button[data-mode="manual"]');            // 画面の切り替えを押す
    assert.equal(await page.evaluate(() => window.__djSync.mode()), 'manual');
    await waitFor(page, () => document.querySelector('.guide-no').textContent === '1/8', undefined, 2000);   // 次のフレームで 8 手順になる
    const at = async (id, no, label) => {
      const s = await strip(page);
      assert.equal(s.step, id, `${label}：手順が ${s.step}（${id} のはず）`);
      assert.equal(s.no, `${no}/8`);
      assert.deepEqual(s.targets, TARGET[id], `${label}：強調の対象`);
      await checkFit(page, `manual ${id}`);
      return s;
    };
    await at('loadA', 1, '手動に切り替えた');
    await loadDeck(page, 'A', 'fx-128');
    await waitStep(page, 'loadB');
    await loadDeck(page, 'B', 'fx-126');
    await waitStep(page, 'playA');
    await at('playA', 3, 'B を入れた');

    // A を鳴らす。SY-1 の 4b と同じ方法：予約した時刻 t0 から、A は 1 小節目の頭（0.25 秒）
    const t0 = await page.evaluate(async () => { const t = window.__dj.outputNow() + 0.5; await window.__dj.play('A', 0.25, t); return t; });
    await waitStep(page, 'pitchB');
    const s = await at('pitchB', 4, 'A を鳴らした');
    assert.equal(s.text, 'B のピッチを、答えの値（+1.59%）に合わせる');
    // 画面の「答え」と同じ値（B のピッチの欄の下）
    await waitFor(page, () => document.querySelector('[data-region="deckB"] .deck-answer')?.textContent.startsWith('答え：ピッチ +1.59%'), undefined, 3000);

    // ピッチ：キー Shift+K（+0.1%）。+1.0%、+1.4% では進まず、+1.5%（答えとの差 0.087%）で進む
    const rateB = async () => (await stateOf(page)).rateB;
    const press = async (n) => { for (let i = 0; i < n; i++) await page.keyboard.press('k'); await sleep(250); };
    await page.keyboard.down('Shift');
    await press(10);
    assert.ok(Math.abs((await rateB()) - 1.01) < 1e-6, `rate ${await rateB()}`);
    assert.equal((await strip(page)).step, 'pitchB', '+1.0% で進んだ');
    await press(4);
    assert.ok(Math.abs((await rateB()) - 1.014) < 1e-6);
    assert.equal((await strip(page)).step, 'pitchB', '+1.4% で進んだ（答えとの差 0.187% は幅 0.1% の外）');
    await press(1);
    assert.ok(Math.abs((await rateB()) - 1.015) < 1e-6);
    assert.equal((await strip(page)).step, 'nudgeB', '+1.5% で進まない（答えとの差 0.087% は幅 0.1% の中）');
    await press(1);                                                          // +1.6% まで寄せる（答えとの差 0.013%）
    await page.keyboard.up('Shift');
    await at('nudgeB', 5, 'ピッチを合わせた');
    assert.equal((await strip(page)).text, 'B の再生を A の小節の頭で押し、ナッジで◆を中央に寄せる（ずれ ±10ms 以内を 8拍）');

    // B を A の小節の頭（4ms 遅れ）で鳴らす。「合いました」が出るまでは進まない（毎フレーム見張る）
    await page.evaluate(() => {
      window.__bad = [];
      const tick = () => {
        const st = document.querySelector('.guide-strip').dataset.step;
        if (['crossfade', 'lowA', 'finish'].includes(st) && !window.__djSync.hint().startsWith('合いました')) window.__bad.push(st);
        requestAnimationFrame(tick);
      };
      tick();
    });
    const tB = await page.evaluate(async (t0) => {
      const dj = window.__dj;
      const k = Math.ceil((dj.outputNow() + 0.6 - t0) / (4 * 60 / 128));       // A の小節の頭（1.875 秒ごと）のうち、0.6 秒以上先
      const t = t0 + k * (4 * 60 / 128) + 0.004;
      await dj.play('B', 0.3, t);
      return t;
    }, t0);
    assert.equal(await page.evaluate(() => window.__dj.state().decks.B.playing), true);
    await sleep(2500);
    assert.equal((await strip(page)).step, 'nudgeB', 'ずれ ±10ms を 8拍保つ前に進んだ');
    await waitStep(page, 'crossfade', 12000);
    assert.match(await page.evaluate(() => window.__djSync.hint()), /^合いました：ずれ ±10ms 以内を 8拍保っています/);
    assert.deepEqual(await page.evaluate(() => window.__bad), [], '「合いました」の前に進んだ');
    void tB;
    await at('crossfade', 6, '合いました');
    await crossfadeAndLow(page, at, { shotTag: null, finishText: '手動で1回つなげました。自動に切り替えると、同じことをツールが合わせます', first: 6 });
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '3 開閉：× で閉じ、「使い方」で開く。localStorage に覚える。閉じているあいだも手順は進む': async (ctx) => {
    const { page, errors } = await open(ctx);
    assert.equal(await page.evaluate(() => localStorage.getItem('dj-anatomy.guide')), null);
    let s = await strip(page);
    assert.equal(s.hidden, false, '初めて開いたのに閉じている');
    assert.equal(s.btn, 'true');
    assert.equal(await page.$eval('.guide-toggle', (e) => e.textContent), '使い方');
    assert.equal(await page.$eval('.guide-close', (e) => e.getAttribute('aria-label')), '使い方の手順を閉じる');

    await page.click('.guide-close');
    s = await strip(page);
    assert.equal(s.hidden, true);
    assert.equal(s.btn, 'false');
    assert.deepEqual(s.targets, [], '閉じたのに強調が残っている');
    assert.equal(await page.evaluate(() => localStorage.getItem('dj-anatomy.guide')), 'closed');

    // 閉じているあいだに A を入れる → 開き直すと 2 から（手順は進んでいる）
    await loadDeck(page, 'A', 'fx-128');
    await sleep(300);
    assert.equal((await strip(page)).hidden, true);
    await page.click('.guide-toggle');
    s = await strip(page);
    assert.equal(s.hidden, false);
    assert.equal(s.step, 'loadB');
    assert.equal(s.no, '2/7');
    assert.deepEqual(s.targets, TARGET.loadB);
    assert.equal(await page.evaluate(() => localStorage.getItem('dj-anatomy.guide')), 'open');

    // 再読み込みしても、開いたまま。閉じて再読み込みすれば、閉じたまま
    await page.reload({ waitUntil: 'load' });
    await page.evaluate(() => window.__dj.ready);
    assert.equal((await strip(page)).hidden, false, '開いて再読み込みしたら閉じていた');
    await page.click('.guide-toggle');                                      // 「使い方」は開いているときも押せる：閉じる
    assert.equal((await strip(page)).hidden, true);
    await page.reload({ waitUntil: 'load' });
    await page.evaluate(() => window.__dj.ready);
    s = await strip(page);
    assert.equal(s.hidden, true, '閉じて再読み込みしたら開いていた');
    assert.equal(s.btn, 'false');
    assert.deepEqual(s.targets, []);
    await page.click('.guide-toggle');
    assert.equal((await strip(page)).hidden, false);
    assert.deepEqual(errors, []);
  },

  '4 localStorage が使えなくても（読み書きが例外）、エラーなしで開いて、開閉できる': async (ctx) => {
    const { page, errors } = await open(ctx, {
      init: () => { for (const k of ['getItem', 'setItem']) Storage.prototype[k] = () => { throw new DOMException('denied', 'SecurityError'); }; },
    });
    let s = await strip(page);
    assert.equal(s.hidden, false, '記憶が読めないとき、初めて開いたときと同じく開くはず');
    assert.equal(s.step, 'loadA');
    await page.click('.guide-close');
    assert.equal((await strip(page)).hidden, true);
    await page.click('.guide-toggle');
    assert.equal((await strip(page)).hidden, false);
    assert.deepEqual(errors, []);
  },
};
