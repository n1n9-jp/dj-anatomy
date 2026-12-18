// FIX-I：app/src/main.ts（画面の組み立て）のコードレビューの指摘を、画面全体（index.html?test）で再現するテスト。
//
// 指摘の番号は FIX-I の指示書のもの（1 履歴、2 引きの速度、3 再生キーの二重、4 解析の失敗、5 resume を待たない、6 小さな点）。
// 再現スクリプトは /home/claude/scratch/i1-review.mjs・i1-race.mjs・i1-drop.mjs（レビュアーのもの）。
//
// 試験用の曲は test/support/app-page.mjs を参照（DJ_FIXTURES、既定 /home/claude/fixtures）。ないときは skip。
// 引きの区間は、?test のときだけ main.ts が置く window.__djPlays() で読む（DebugApi には入れない覗き窓）。
import assert from 'node:assert/strict';
import { openApp, loadDeck, sleep, tempoOnlyM4a } from '../support/app-page.mjs';

export const timeout = 180000;

const waitUntilOutput = (page, offsetSec) =>
  page.evaluate(async (dt) => {
    const dj = window.__dj; const t = dj.outputNow() + dt;
    while (dj.outputNow() < t) await new Promise((r) => setTimeout(r, 10));
  }, offsetSec);

const analysisDone = (page, d) =>
  page.waitForFunction((d) => {
    const s = window.__dj.state(); const id = s.decks[d].trackId;
    return !!(id && s.tracks[id] && s.tracks[id].analysis);
  }, { timeout: 60000 }, d);

const waveText = (page, d) => page.$eval(`[data-region="zoom"] .wave[data-deck="${d}"] .wave-empty`, (e) => e.textContent);

export const tests = {
  // ---- 1（高）----
  '1 履歴：停止→CUE→頭から鳴らし直したら、前の再生のずれが残らない': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    // 8秒、B を +30ms 遅らせて合わせる
    await page.evaluate(async () => {
      const dj = window.__dj;
      await dj.setRate('B', 128 / 126);
      const t0 = dj.outputNow() + 0.5;
      await dj.play('A', undefined, t0);
      await dj.play('B', undefined, t0 + 0.030);
    });
    await sleep(8500);
    const h1 = await page.evaluate(() => window.__dj.offsetHistory());
    assert.ok(h1.length >= 8, `1回目の履歴が ${h1.length} 件しかない`);
    for (const p of h1.slice(-8)) assert.ok(Math.abs(p.ms - 30) <= 3, `1回目：拍 ${p.beat} が ${p.ms}ms（+30±3 のはず。準備が合っていない）`);

    // 止める → 両方 CUE（W・I）→ +10ms で鳴らし直す
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    await sleep(300);
    await page.keyboard.press('KeyW'); await page.keyboard.press('KeyI');
    await sleep(300);
    await page.evaluate(async () => {
      const dj = window.__dj;
      const t0 = dj.outputNow() + 0.5;
      await dj.play('A', undefined, t0);
      await dj.play('B', undefined, t0 + 0.010);
    });

    // 鳴らし直して3秒（約5拍）：履歴は新しい再生のものだけ（古い +30ms の点が混ざらない）
    await sleep(3500);
    const early = await page.evaluate(() => window.__dj.offsetHistory());
    const show = (h) => h.map((p) => `${p.beat}:${p.ms.toFixed(1)}`).join(' ');
    assert.ok(early.length >= 3, `鳴らし直したあとの履歴が ${early.length} 件`);
    for (const p of early) assert.ok(Math.abs(p.ms - 10) <= 3, `鳴らし直して3秒：履歴に古い点が残っている（拍 ${p.beat} が ${p.ms.toFixed(1)}ms）。全体：${show(early)}`);

    // 8拍たまったら、直近8点がすべて +10ms 付近で、拍が1ずつ増えている
    await sleep(3500);
    const late = await page.evaluate(() => window.__dj.offsetHistory());
    const last8 = late.slice(-8);
    assert.equal(last8.length, 8, `履歴が ${late.length} 件`);
    for (const p of last8) assert.ok(Math.abs(p.ms - 10) <= 3, `直近8点に ${p.ms.toFixed(1)}ms（拍 ${p.beat}）。全体：${show(late)}`);
    for (let i = 1; i < late.length; i++) assert.equal(late[i].beat, late[i - 1].beat + 1, `履歴の拍が連続していない：${show(late)}`);
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '1b 履歴：再生中に A を飛ばして（拍の番号が連続しなくなったら）、飛ぶ前の点を捨てる': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    await page.evaluate(async () => {
      const dj = window.__dj;
      await dj.setRate('B', 128 / 126);
      const t0 = dj.outputNow() + 0.5;
      await dj.play('A', 0.25, t0);
      await dj.play('B', 0.3, t0 + 0.030);
    });
    await sleep(4500);
    const before = await page.evaluate(() => window.__dj.offsetHistory());
    assert.ok(before.length >= 5, `飛ぶ前の履歴が ${before.length} 件`);
    // A だけを 30 拍先へ飛ばす（play の fromSec。CUE・停止のイベントは出ない：play イベントだけ）
    await page.evaluate(async () => {
      const dj = window.__dj;
      await dj.play('A', 0.25 + 30 * 60 / 128, dj.outputNow() + 0.3);
    });
    await sleep(1800);
    const after = await page.evaluate(() => window.__dj.offsetHistory());
    assert.ok(after.length >= 1);
    assert.ok(after[0].beat >= 25, `飛ぶ前の拍（${before.map((p) => p.beat).join(',')}）が残っている：${after.map((p) => p.beat).join(',')}`);
    for (let i = 1; i < after.length; i++) assert.equal(after[i].beat, after[i - 1].beat + 1, `拍が連続していない：${after.map((p) => p.beat).join(',')}`);
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  // ---- 2（中）----
  '2 引き：ピッチを速く動かしても、開いている区間の速度が現在の rate に追いつく': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await page.evaluate(() => window.__dj.play('A'));
    await sleep(800);
    // つまみを 0 → +2.4% へ、6ms おきに 60 回（setlog の間引き 1/30 秒に何度も入る速さ）。1回ごとに、開いている区間の rate を見る
    const r = await page.evaluate(async () => {
      const input = document.querySelector('[data-region="deckA"] input.seek');
      const stale = [];
      for (let i = 1; i <= 60; i++) {
        input.value = String(i * 0.04);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        const want = window.__dj.state().decks.A.rate;
        const open = window.__djPlays().filter((p) => p.deck === 'A' && p.setEndSec === null);
        if (open.length !== 1 || Math.abs(open[0].rate - want) > 1e-12) stale.push({ i, want, open: open.map((p) => p.rate) });
        await new Promise((x) => setTimeout(x, 6));
      }
      return { stale, rate: window.__dj.state().decks.A.rate, plays: window.__djPlays().filter((p) => p.deck === 'A') };
    });
    assert.ok(Math.abs(r.rate - 1.024) < 1e-9, `rate ${r.rate}`);
    assert.equal(r.stale.length, 0, `開いている区間の rate が現在の rate とずれた回数 ${r.stale.length}／60（最初：${JSON.stringify(r.stale[0])}）`);
    // 区間はつながっている（終わり＝次の始まり、曲の中の位置も区間の速度で連続）
    const ps = r.plays;
    for (let i = 1; i < ps.length; i++) {
      assert.equal(ps[i - 1].setEndSec, ps[i].setStartSec, `区間 ${i - 1}→${i} が切れている`);
      const want = ps[i - 1].trackStartSec + (ps[i].setStartSec - ps[i - 1].setStartSec) * ps[i - 1].rate;
      assert.ok(Math.abs(ps[i].trackStartSec - want) < 1e-6, `区間 ${i} の曲内の始まり ${ps[i].trackStartSec} ≠ ${want}`);
    }
    assert.ok(ps.length < 60, `区間が ${ps.length} 個に増えすぎ（つまみの1回ごとに切っている）`);
    await page.evaluate(() => window.__dj.pause('A'));
    assert.deepEqual(errors, []);
  },

  // ---- 3（中）----
  '3 再生キー：再生中に同じタスクで3回押しても、二重に再生しない（止まって終わる）': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    for (let trial = 0; trial < 3; trial++) {
      await page.evaluate(() => window.__dj.play('A'));
      await sleep(1200);
      const n0 = await page.evaluate(() => window.__dj.state().set.events.length);
      await page.evaluate(() => { for (let i = 0; i < 3; i++) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' })); });
      await sleep(600);
      const r = await page.evaluate((n0) => ({
        playing: window.__dj.state().decks.A.playing,
        ev: window.__dj.state().set.events.slice(n0).filter((e) => e.deck === 'A').map((e) => e.type),
      }), n0);
      assert.equal(r.playing, false, `試行 ${trial}：3回押したあと再生中のまま（イベント ${r.ev.join(',')}）`);
      // stop, play, stop か、play が取り消されて stop だけ。play が2回続く（二重）のは不可
      const plays = r.ev.filter((t) => t === 'play').length;
      assert.ok(plays <= 1 && r.ev[0] === 'stop' && r.ev.at(-1) === 'stop', `試行 ${trial}：イベントが ${r.ev.join(',')}`);
      await sleep(200);
    }
    // 止まったあとの1回で、止めた位置から再開できる（一時停止の状態が壊れていない）
    const resumed = await page.evaluate(async () => {
      const dj = window.__dj, ev = () => dj.state().set.events.filter((e) => e.deck === 'A');
      const stopV = ev().filter((e) => e.type === 'stop').at(-1).value;
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ' }));
      await new Promise((r) => setTimeout(r, 500));
      return { stopV, playV: ev().filter((e) => e.type === 'play').at(-1).value, playing: dj.state().decks.A.playing };
    });
    assert.equal(resumed.playing, true);
    assert.ok(Math.abs(resumed.playV - resumed.stopV) < 0.25, `再開の位置 ${resumed.playV} が止めた位置 ${resumed.stopV} から離れている`);
    await page.evaluate(() => window.__dj.pause('A'));
    assert.deepEqual(errors, []);
  },

  // ---- 4（低）----
  '4 波形の解析中の文：解析に失敗したら「解析中」を消して失敗の文を出す': async (ctx) => {
    // 解析 Worker の読み込みを止めて、解析が null で終わるようにする
    const { page } = await openApp(ctx, { block: /worker/i });
    await loadDeck(page, 'A', 'fx-128');
    await page.waitForFunction(() => !document.querySelector('[data-region="zoom"] .wave[data-deck="A"] .wave-empty').textContent.includes('解析中'), { timeout: 5000 })
      .catch(() => { /* 下の assert で文面つきで落とす */ });
    const text = await waveText(page, 'A');
    assert.equal(text, '波形を作れませんでした', `解析に失敗したのに、波形の欄の文が「${text}」`);
    const st = await page.evaluate(() => window.__dj.state().decks.A.status);
    assert.equal(st, 'ready', '解析に失敗しても曲は再生できる状態のまま');
  },

  '4b 波形の解析中の文：解析中だけ出て、終わったら消える（失敗の文は出ない）': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await page.evaluate(() => {
      window.__waveTexts = [];
      const el = document.querySelector('[data-region="zoom"] .wave[data-deck="A"] .wave-empty');
      new MutationObserver(() => window.__waveTexts.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true });
    });
    await loadDeck(page, 'A', 'fx-128');
    await analysisDone(page, 'A');
    await sleep(300);
    const texts = await page.evaluate(() => window.__waveTexts);
    assert.ok(texts.includes('波形を解析中…'), `解析中の文が出ていない：${JSON.stringify(texts)}`);
    assert.ok(!texts.includes('波形を作れませんでした'), `解析に成功したのに失敗の文が出た：${JSON.stringify(texts)}`);
    assert.equal(await waveText(page, 'A'), '', '解析が終わったのに文が残っている');
    assert.deepEqual(errors, []);
  },

  // ---- 5 ----
  '5 読み込みは AudioContext.resume() を待たない（resume が返らなくても曲が入る）': async (ctx) => {
    const { page, errors } = await openApp(ctx, {
      init: () => {
        // resume() が返らない、止まったままの AudioContext（ユーザー操作の前、に近い状態）
        window.__resumeCalls = 0;
        AudioContext.prototype.resume = function () { window.__resumeCalls++; return new Promise(() => {}); };
        Object.defineProperty(AudioContext.prototype, 'state', { get() { return 'suspended'; }, configurable: true });
      },
    });
    const r = await Promise.race([
      loadDeck(page, 'A', 'fx-128').then(() => 'loaded'),
      sleep(15000).then(() => 'timeout'),
    ]);
    assert.equal(r, 'loaded', '15秒たっても読み込みが終わらない（resume を await している）');
    const s = await page.evaluate(() => ({ status: window.__dj.state().decks.A.status, calls: window.__resumeCalls }));
    assert.equal(s.status, 'ready');
    assert.ok(s.calls >= 1, '読み込みで resume を呼ばなくなった（呼んで待たない、のはず）');
    assert.deepEqual(errors, []);
  },

  // ---- 6 小さな点 ----
  '6a 文字は、変わったときだけ書く（再生中に BPM・波形の欄の DOM を毎フレーム触らない）': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    await analysisDone(page, 'A'); await analysisDone(page, 'B');
    await page.evaluate(() => window.__dj.play('A'));
    await sleep(800);
    const n = await page.evaluate(async () => {
      let count = 0;
      const targets = [...document.querySelectorAll('.app-bpm b'), ...document.querySelectorAll('.wave-empty')];
      const mo = new MutationObserver((list) => { count += list.length; });
      for (const t of targets) mo.observe(t, { childList: true, characterData: true, subtree: true });
      await new Promise((r) => setTimeout(r, 1200));
      mo.disconnect();
      return { count, targets: targets.length };
    });
    assert.equal(n.targets, 4);
    assert.equal(n.count, 0, `再生中の1.2秒で、変わっていない文字を ${n.count} 回書き直している`);
    await page.evaluate(() => window.__dj.pause('A'));
    assert.deepEqual(errors, []);
  },

  '6b 波形：2デッキとも止まっていて何も変わらないあいだは描き直さない。読み込み・CUE・解析の到着では描き直す': async (ctx) => {
    const { page, errors } = await openApp(ctx, {
      init: () => {
        window.__fills = 0;
        const o = CanvasRenderingContext2D.prototype.fillRect;
        CanvasRenderingContext2D.prototype.fillRect = function (...a) { window.__fills++; return o.apply(this, a); };
      },
    });
    const fills = () => page.evaluate(() => window.__fills);
    // 波形の canvas の、背景と違う画素の割合（波形が描かれているか）
    const inked = (d) => page.$eval(`[data-region="zoom"] .wave[data-deck="${d}"] canvas`, (c) => {
      const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      const bg = [px[0], px[1], px[2], px[3]];
      let n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i] !== bg[0] || px[i + 1] !== bg[1] || px[i + 2] !== bg[2] || px[i + 3] !== bg[3]) n++;
      return n / (px.length / 4);
    });

    await sleep(300);
    const empty0 = await fills();
    await sleep(500);
    assert.equal(await fills(), empty0, '曲がまだないのに、波形を毎フレーム描き直している');

    // 読み込み：描き直す（A の波形が出る）。解析が届くまでは波形の山はない
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    assert.ok(await fills() > empty0, '読み込んでも波形を描き直していない');
    await analysisDone(page, 'A'); await analysisDone(page, 'B');
    await sleep(400);
    // 解析の到着：波形の山が描かれている
    for (const d of ['A', 'B']) {
      const f = await inked(d);
      assert.ok(f > 0.02, `デッキ ${d}：解析が届いたあと、波形が描かれていない（背景と違う画素 ${(f * 100).toFixed(2)}%）`);
    }

    // 止まっていて何も変わらない：描かない
    const idle0 = await fills();
    await sleep(800);
    assert.equal(await fills() - idle0, 0, '2デッキとも止まっていて何も変わらないのに、波形を描き直している');

    // 位置が変わる（再生 → 一時停止 → CUE で頭に戻る）：描き直す。そのあとはまた描かない
    await page.evaluate(async () => { await window.__dj.play('A', 20); await new Promise((r) => setTimeout(r, 400)); await window.__dj.pause('A'); });
    await sleep(500);
    const before = await fills();
    await sleep(400);
    assert.equal(await fills() - before, 0, '一時停止のあとも描き直している');
    const shot = () => page.$eval('[data-region="zoom"] .wave[data-deck="A"] canvas', (c) => c.toDataURL());
    const shotBefore = await shot();
    await page.keyboard.press('KeyW');
    await sleep(400);
    const afterCue = await fills();
    assert.ok(afterCue > before, 'CUE で位置が変わったのに、波形を描き直していない');
    await sleep(400);
    assert.equal(await fills() - afterCue, 0, 'CUE のあとも描き直し続けている');
    assert.notEqual(await shot(), shotBefore, 'CUE で位置が20秒から頭に変わったのに、波形の絵が同じ');

    // もう一度読み込む（B）：描き直す
    const beforeLoad = await fills();
    await loadDeck(page, 'B', 'fx-128');
    assert.ok(await fills() > beforeLoad, '曲を入れ替えても波形を描き直していない');
    await analysisDone(page, 'B');
    await sleep(400);
    assert.ok((await inked('B')) > 0.02, '入れ替えた曲の解析が届いたあと、波形が描かれていない');
    assert.deepEqual(errors, []);
  },

  '6c パネルの BPM：グリッドがない曲（tempo のタグだけ）では bpm を渡さない': async (ctx) => {
    const { page, errors } = await openApp(ctx, { need: ['fx-128'], extra: { 'fx-tempo-only.m4a': await tempoOnlyM4a() } });
    await loadDeck(page, 'A', 'fx-tempo-only');
    await page.waitForFunction(() => document.querySelector('[data-region="deckA"] .deck-title').textContent.includes('fx-tempo-only'), { timeout: 5000 });   // パネルに曲が描かれるまで
    const info = await page.evaluate(() => {
      const s = window.__dj.state(), t = s.tracks[s.decks.A.trackId];
      return { tempo: t.tags?.tempo ?? null, gridBeats: t.grid ? t.grid.beats.length : null, gridSource: t.grid?.source ?? null,
        readout: document.querySelector('[data-region="deckA"] .readout').textContent };
    });
    assert.equal(info.tempo, 128, 'この試験曲に tempo のタグがない');
    assert.ok(info.gridBeats === null || info.gridBeats < 2 || info.gridSource === 'none', `この試験曲にグリッドがある：${JSON.stringify(info)}`);
    assert.equal(info.readout, '0.0%', `グリッドがないのにパネルが BPM を出している：「${info.readout}」`);
    assert.deepEqual(errors, []);
  },

  '6d 再生の開始に失敗したら、引きの開いている区間を閉じる': async (ctx) => {
    const { page, errors } = await openApp(ctx, {
      init: () => {
        // start（schedule の active:true）の送信だけ失敗させる（signalsmith-stretch の port.postMessage 形式 [id, 'schedule', obj]）
        const orig = MessagePort.prototype.postMessage;
        window.__failStart = false;
        MessagePort.prototype.postMessage = function (data, ...rest) {
          if (window.__failStart && Array.isArray(data) && data[1] === 'schedule' && data[2] && data[2].active === true) throw new Error('試験：start の失敗');
          return orig.call(this, data, ...rest);
        };
      },
    });
    await loadDeck(page, 'A', 'fx-128');
    await page.evaluate(() => { window.__failStart = true; return window.__dj.play('A'); });
    await sleep(500);
    const r = await page.evaluate(() => ({ playing: window.__dj.state().decks.A.playing, plays: window.__djPlays() }));
    assert.equal(r.playing, false, '失敗したのに再生中のまま');
    assert.equal(r.plays.length, 1);
    assert.notEqual(r.plays[0].setEndSec, null, '失敗したのに引きの区間が開いたまま（右へ伸び続ける）');
    // 想定した失敗の console.error だけ（ほかのエラーはない）
    assert.equal(errors.length, 1, JSON.stringify(errors));
    assert.match(errors[0], /\[actions\] start A.*試験：start の失敗/s);
  },

  '6e ピッチのキー：いまの値から ±0.01%（Shift で ±0.1%）ちょうど動く': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    const rate = (d) => page.evaluate((d) => window.__dj.state().decks[d].rate, d);
    const near = async (d, want, label) => {
      const got = await rate(d);
      assert.ok(Math.abs(got - want) < 1e-9, `${label}：rate ${got} ≠ ${want}`);
    };
    const press = async (code, shift = false) => {
      if (shift) await page.keyboard.down('Shift');
      await page.keyboard.press(code);
      if (shift) await page.keyboard.up('Shift');
    };
    // 0.01% 刻みにそろっていない値（+1.534%）から
    await page.evaluate(() => window.__dj.setRate('A', 1.01534));
    await press('KeyF');            await near('A', 1.01544, 'F');
    await press('KeyF', true);      await near('A', 1.01644, 'Shift+F');
    await press('KeyD');            await near('A', 1.01634, 'D');
    await press('KeyD', true);      await near('A', 1.01534, 'Shift+D');
    // 0 から 10 回押すとちょうど +0.1%、B も同じ
    for (let i = 0; i < 10; i++) await press('KeyK');
    await near('B', 1.001, 'B：K×10');
    await press('KeyJ', true);      await near('B', 1.0, 'B：Shift+J');
    assert.deepEqual(errors, []);
  },

  '6f 読み込みのデッキは File ではなくデッキ名で渡す（同じ File を A と B に続けて落としても解析の進みが取り違えられない）': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await page.evaluate(() => {
      window.__subTexts = { A: [], B: [] };
      for (const d of ['A', 'B']) {
        const el = document.querySelector(`[data-region="deck${d}"] .deck-title .sub`);
        const rec = () => window.__subTexts[d].push(el.textContent);
        new MutationObserver(rec).observe(el, { childList: true, characterData: true, subtree: true });
      }
    });
    // 同じ File オブジェクトを、同じタスクの中で A と B の曲名の欄へ落とす
    await page.evaluate(async (url) => {
      const blob = await (await fetch(url)).blob();
      const f = new File([blob], 'same.m4a', { type: blob.type });
      for (const d of ['A', 'B']) {
        const dt = new DataTransfer(); dt.items.add(f);
        document.querySelector(`[data-region="deck${d}"] .deck-title`).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
      }
    }, '/__fixtures/fx-128.m4a');
    await page.waitForFunction(() => ['A', 'B'].every((d) => window.__dj.state().decks[d].status === 'ready'), { timeout: 60000 });
    await analysisDone(page, 'A'); await analysisDone(page, 'B');
    await sleep(300);
    const texts = await page.evaluate(() => window.__subTexts);
    // 解析の進み具合（解析中 N%）が、それぞれのデッキに、0 と 100 のあいだの値として届いている
    for (const d of ['A', 'B']) {
      const mid = texts[d].map((t) => /解析中 (\d+)%/.exec(t)).filter(Boolean).map((m) => Number(m[1])).filter((v) => v > 0 && v < 100);
      assert.ok(mid.length >= 1, `デッキ ${d}：解析の進み具合が届いていない（0% のまま）。表示の履歴：${JSON.stringify(texts[d])}`);
    }
    assert.deepEqual(errors, []);
  },
};
