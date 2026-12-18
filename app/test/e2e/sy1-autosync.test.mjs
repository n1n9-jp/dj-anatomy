// SY-1：自動合わせ（設計書 3.7）を画面全体（index.html?test）で確かめる。
//
//  1  自動：A=fx-128 が鳴っているところで B=fx-126 の再生を押す → B の rate は 128/126、A の小節の頭（押してから 0.15 秒以上あと）に入り、
//     入ったあと 8拍、ずれは ±3ms 以内。待っているあいだの再生ボタン、入ったあとの線・一行解説・「自動」の印
//  1b 待っているあいだにもう一度押すと取り消す（鳴らない。待機位置は押す前に戻る）
//  2  基準のピッチを変えると相手がついていく（比を保つ）。ずれは ±3ms のまま
//  3  グリッドのない曲（fx-notag）では自動を使わず、理由を一行解説に出す（すぐ鳴らす）
//  4  手動：相手のピッチを 0% に戻す、小節の頭の予約はしない、「答え」を出す（隠せる）
//  4b 手動で ±10ms 以内を 8拍保つと、一行解説で知らせる
//  5  一時停止 → 再開：止まった位置（エンジンの表の止まる時刻の位置）から再開する
//
// 自動合わせの中身は window.__djSync（?test のときだけ main.ts が置く覗き窓）で読む。
import assert from 'node:assert/strict';
import { openApp, loadDeck, sleep } from '../support/app-page.mjs';

export const timeout = 180000;

const BEAT_A = 60 / 128;          // fx-128：拍は 0.25 + k × 60/128、Cue 1 は1拍目（＝1小節目の頭）
const FIRST_A = 0.25;

const waitFor = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, { timeout: ms, polling: 20 }, arg);
const deckSel = (d) => `[data-region="deck${d}"]`;
const text = (page, sel) => page.$eval(sel, (e) => e.textContent);
const hidden = (page, sel) => page.$eval(sel, (e) => e.closest('[hidden]') !== null || getComputedStyle(e).display === 'none');

/** A を鳴らし、B を自動で入れる。入るまで待って、予約の中身を返す */
async function startAuto(ctx, { b = 'fx-126' } = {}) {
  const { page, errors } = await openApp(ctx, { need: ['fx-128', b] });
  await loadDeck(page, 'A', 'fx-128');
  await loadDeck(page, 'B', b);
  await page.evaluate(() => window.__dj.play('A'));
  await sleep(1500);
  const pressCtx = await page.evaluate(async () => { const t = window.__djSync.audioNow(); await window.__dj.play('B'); return t; });
  return { page, errors, pressCtx };
}

/** 直近 n 拍のずれ（拍が連続していること） */
async function lastBeats(page, n) {
  const h = await page.evaluate(() => window.__dj.offsetHistory());
  const last = h.slice(-n);
  const show = h.map((p) => `${p.beat}:${p.ms.toFixed(2)}`).join(' ');
  assert.equal(last.length, n, `履歴が ${h.length} 件：${show}`);
  for (let i = 1; i < last.length; i++) assert.equal(last[i].beat, last[i - 1].beat + 1, `履歴の拍が連続していない：${show}`);
  return { last, show };
}

export const tests = {
  '1 自動：B の再生を押すと、速さを 128/126 にして A の小節の頭に入り、8拍のあいだずれは ±3ms 以内': async (ctx) => {
    const { page, errors, pressCtx } = await startAuto(ctx);

    // 待っているあいだ：予約、ボタン、ピッチの欄
    const w = await page.evaluate(() => ({ f: window.__djSync.follow('B'), s: window.__dj.state().decks.B }));
    assert.ok(w.f, '予約がない');
    assert.equal(w.f.state, 'waiting');
    assert.equal(w.s.playing, true);
    assert.ok(Math.abs(w.s.rate - 128 / 126) <= 1e-6, `B の rate ${w.s.rate}（128/126 = ${128 / 126} のはず）`);
    await waitFor(page, (sel) => document.querySelector(sel)?.classList.contains('is-waiting'), `${deckSel('B')} .btn.play`);
    const btn = await text(page, `${deckSel('B')} .btn.play`);
    assert.match(btn, /^A の \d+小節目の頭で入ります/, `再生ボタン：「${btn}」`);
    assert.match(btn, /あと \d+拍/, `再生ボタンに残りの拍がない：「${btn}」`);
    const readout = await text(page, `${deckSel('B')} .readout`);
    assert.equal(readout, '自動 +1.59%（126 → 128 BPM）');
    assert.equal(await page.$eval(`${deckSel('B')} .pitch-slider input`, (e) => e.disabled), true, '自動の間、B のピッチのスライダーが触れる');
    assert.equal(await page.$eval(`${deckSel('B')} .btn.nudge`, (e) => e.disabled), true, '自動の間、B のナッジが触れる');

    // 入る時刻：押してから 0.15 秒以上あと、A の小節の頭
    const e = await page.evaluate(() => window.__djSync.lastEntry());
    const lead = e.atCtx - pressCtx;
    assert.ok(lead >= 0.15, `押してから ${lead.toFixed(3)} 秒で入る（0.15 秒以上のはず）`);
    assert.ok(lead <= 0.25 + 4 * BEAT_A + 0.05, `押してから ${lead.toFixed(3)} 秒（次の小節の頭より遠い）`);
    const barPos = (e.masterSec - FIRST_A) / (4 * BEAT_A);
    assert.ok(Math.abs(barPos - Math.round(barPos)) < 1e-6, `入る位置 ${e.masterSec} が A の小節の頭ではない（${barPos} 小節）`);
    assert.equal(e.masterBar, Math.round(barPos));
    assert.ok(Math.abs(e.masterPosAtEntry - e.masterSec) < 0.001, `入る時刻の A の位置 ${e.masterPosAtEntry}（小節の頭 ${e.masterSec} のはず）`);
    assert.ok(Math.abs(e.fromSec - 0.3) < 1e-9, `B の開始位置 ${e.fromSec}（Cue 1 の 0.3 秒＝1小節目の頭のはず）`);
    assert.equal(e.followerBar, 0);

    // 入った：一行解説、線、「自動」の印
    await waitFor(page, () => window.__djSync.follow('B')?.state === 'entered');
    await sleep(100);
    const hint = await page.evaluate(() => window.__djSync.hint());
    assert.equal(hint, `B のピッチを +1.59% にして、A の ${e.masterBar + 1}小節目の頭に合わせました`);
    assert.equal(await hidden(page, '.sync-link'), false, '入った直後に小節線を結ぶ線が出ていない');
    assert.equal(await text(page, '.sync-link-label'), `A ${e.masterBar + 1}小節目 ↔ B 1小節目`);
    assert.equal(await page.$eval('[data-region="zoom"] svg[data-sync]', (s) => s.getAttribute('data-sync')), 'on', 'ずれ表示に「自動」の印がない');
    assert.ok(!(await page.$eval(`${deckSel('B')} .btn.play`, (b) => b.classList.contains('is-waiting'))), '入ったのにボタンが待ちのまま');

    // 8拍（＋余裕）待って、直近 8拍のずれ
    await sleep(8 * BEAT_A * 1000 + 800);
    const { last, show } = await lastBeats(page, 8);
    for (const p of last) assert.ok(Math.abs(p.ms) <= 3, `拍 ${p.beat} のずれ ${p.ms.toFixed(2)}ms（±3ms 以内のはず）。全体：${show}`);
    // 線は数小節で消える
    await waitFor(page, () => document.querySelector('.sync-link')?.hidden === true, undefined, 6000);
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '1b 自動：待っているあいだにもう一度押すと取り消す（鳴らない、待機位置は押す前の位置）': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    await page.evaluate(() => window.__dj.play('A'));
    await sleep(1200);
    // 入る時刻が押してから十分先になるまで待ってから押す（次の小節の頭まで 1拍以上）
    await waitFor(page, () => { const p = window.__dj.positions().A; const k = (p - 0.25) / (60 / 128); return (k % 4) > 0.2 && (k % 4) < 1.5; });
    await page.click(`${deckSel('B')} .btn.play`);
    await waitFor(page, () => window.__djSync.follow('B')?.state === 'waiting', undefined, 2000);
    const e = await page.evaluate(() => window.__djSync.follow('B'));
    await page.click(`${deckSel('B')} .btn.play`);
    const after = await page.evaluate(() => ({ f: window.__djSync.follow('B'), playing: window.__dj.state().decks.B.playing, hint: window.__djSync.hint() }));
    assert.equal(after.f, null, '取り消したのに予約が残っている');
    assert.equal(after.playing, false);
    assert.equal(after.hint, 'B の予約を取り消しました');
    // 入るはずだった時刻を過ぎても鳴らない
    await page.evaluate(async (at) => { while (window.__djSync.audioNow() < at + 0.3) await new Promise((r) => setTimeout(r, 20)); }, e.atCtx);
    assert.equal(await page.evaluate(() => window.__dj.positions().B), null, '取り消したのに B が鳴った');
    assert.ok(!(await page.$eval(`${deckSel('B')} .btn.play`, (b) => b.classList.contains('is-waiting'))));
    // 待機位置は押す前（Cue 1 の 0.3 秒）。もう一度押すと、また予約する
    const stop = await page.evaluate(() => window.__dj.state().set.events.filter((x) => x.deck === 'B' && x.type === 'stop').pop());
    assert.equal(stop.value, 0.3);
    await page.click(`${deckSel('B')} .btn.play`);
    await waitFor(page, () => window.__djSync.follow('B')?.state === 'waiting', undefined, 2000);
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '2 自動：基準（A）のピッチを変えると B がついていき（比を保つ）、ずれは ±3ms のまま': async (ctx) => {
    const { page, errors } = await startAuto(ctx);
    await waitFor(page, () => window.__djSync.follow('B')?.state === 'entered');
    await sleep(1000);
    await page.evaluate(() => window.__dj.setRate('A', 1.02));
    const r = await page.evaluate(() => ({ a: window.__dj.state().decks.A.rate, b: window.__dj.state().decks.B.rate, f: window.__djSync.follow('B') }));
    assert.equal(r.a, 1.02);
    assert.ok(Math.abs(r.b - (128 / 126) * 1.02) <= 1e-6, `B の rate ${r.b}（${(128 / 126) * 1.02} のはず）`);
    assert.ok(r.f && r.f.state === 'entered', '基準のピッチを変えたら自動が外れた');
    // パネルは次のフレームで書き換わる
    await waitFor(page, (sel) => document.querySelector(sel).textContent === '自動 +3.62%（126 → 130.6 BPM）', `${deckSel('B')} .readout`, 3000)
      .catch(async () => assert.fail(`B のピッチの欄：「${await text(page, `${deckSel('B')} .readout`)}」`));
    // 変えたあとの 8拍
    await sleep(8 * (60 / (128 * 1.02)) * 1000 + 1500);
    const { last, show } = await lastBeats(page, 8);
    for (const p of last) assert.ok(Math.abs(p.ms) <= 3, `拍 ${p.beat} のずれ ${p.ms.toFixed(2)}ms（±3ms 以内のはず）。全体：${show}`);
    // 相手のピッチ（キー）は断る
    await page.keyboard.press('KeyK');
    assert.ok(Math.abs((await page.evaluate(() => window.__dj.state().decks.B.rate)) - (128 / 126) * 1.02) <= 1e-6, '自動の間に B のピッチがキーで動いた');
    assert.match(await page.evaluate(() => window.__djSync.hint()), /自動の間は B のピッチを動かせません/);
    // 相手が幅を超えるほど基準を動かすと、相手の自動を外す（A を 1.075 にすると B は 128/126 × 1.075 ≒ 1.092 で ±8% を超える）
    await page.evaluate(() => window.__dj.setRate('A', 1.075));
    const out = await page.evaluate(() => ({ f: window.__djSync.follow('B'), hint: window.__djSync.hint(), b: window.__dj.state().decks.B.rate }));
    assert.equal(out.f, null, '幅を超えるのに自動が外れない');
    assert.match(out.hint, /B のピッチが幅（±8%）を超えるので、B の自動を外しました/);
    assert.ok(Math.abs(out.b - (128 / 126) * 1.02) <= 1e-6, 'B のピッチはそのまま（ついていかない）');
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '3 グリッドのない曲（fx-notag）：自動は使わず、理由を一行解説に出し、すぐ鳴らす': async (ctx) => {
    const { page, errors } = await startAuto(ctx, { b: 'fx-notag' });
    const r = await page.evaluate(() => ({ f: window.__djSync.follow('B'), hint: window.__djSync.hint(), s: window.__dj.state().decks.B }));
    assert.equal(r.f, null, 'グリッドがないのに自動で予約した');
    assert.equal(r.hint, 'B はグリッドがない曲なので、自動は使えません。B はすぐ鳴らします（手で合わせてください）');
    assert.equal(r.s.playing, true);
    assert.equal(r.s.rate, 1, 'グリッドがないのにピッチを変えた');
    await sleep(400);
    assert.notEqual(await page.evaluate(() => window.__dj.positions().B), null, 'すぐ鳴っていない');
    assert.equal(await page.$eval(`${deckSel('B')} .pitch-slider input`, (e) => e.disabled), false, '手で合わせるピッチが触れない');
    // ヘッダの BPM もパネルと同じく「—」
    assert.equal(await page.$eval('.app-bpm', (e) => e.textContent), '● A 128.0 / ◆ B —');
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '4 手動：B のピッチを 0% に戻し、小節の頭の予約はしない。「答え」を薄く出し、隠せる': async (ctx) => {
    const { page, errors } = await startAuto(ctx);
    await waitFor(page, () => window.__djSync.follow('B')?.state === 'entered');
    const before = await page.evaluate(() => window.__djSync.lastEntry().atCtx);
    await page.click('.sync-switch button[data-mode="manual"]');
    const m = await page.evaluate(() => ({ mode: window.__djSync.mode(), f: window.__djSync.follow('B'), rate: window.__dj.state().decks.B.rate, hint: window.__djSync.hint() }));
    assert.equal(m.mode, 'manual');
    assert.equal(m.f, null);
    assert.equal(m.rate, 1, '手動にしても B のピッチが 0% に戻らない');
    assert.match(m.hint, /^手動にしました。B のピッチを 0% に戻しました/);
    assert.equal(await page.$eval('.sync-switch button[data-mode="manual"]', (b) => b.getAttribute('aria-checked')), 'true');
    await waitFor(page, () => document.querySelector('[data-region="zoom"] svg[data-sync]').getAttribute('data-sync') === 'off', undefined, 2000);
    // 答え（B が鳴っているので速さだけ）
    await waitFor(page, (sel) => !document.querySelector(sel).hidden, `${deckSel('B')} .deck-answer`, 2000);
    assert.equal(await text(page, `${deckSel('B')} .deck-answer`), '答え：ピッチ +1.59%（126 → 128 BPM）');
    assert.equal(await text(page, `${deckSel('B')} .readout`), '0.0% → 126.0 BPM');
    assert.equal(await page.$eval(`${deckSel('B')} .pitch-slider input`, (e) => e.disabled), false);
    // 止めて、もう一度押す：すぐ鳴る（予約しない）。答えには「次の小節の頭」も出る
    await page.evaluate(() => window.__dj.pause('B'));
    await waitFor(page, (sel) => document.querySelector(sel).textContent.includes('の頭で入れる'), `${deckSel('B')} .deck-answer`, 2000);
    assert.match(await text(page, `${deckSel('B')} .deck-answer`), /^答え：ピッチ \+1\.59%（126 → 128 BPM）、A の \d+小節目の頭で入れる$/);
    const t0 = await page.evaluate(() => window.__djSync.audioNow());
    await page.evaluate(() => window.__dj.play('B'));
    const p = await page.evaluate(() => ({ f: window.__djSync.follow('B'), at: window.__djSync.lastEntry().atCtx, rate: window.__dj.state().decks.B.rate }));
    assert.equal(p.f, null, '手動なのに予約した');
    assert.equal(p.at, before, '手動なのに新しい予約がある');
    assert.equal(p.rate, 1);
    await page.evaluate(async (t) => { while (window.__djSync.audioNow() < t + 0.35) await new Promise((r) => setTimeout(r, 10)); }, t0);
    assert.notEqual(await page.evaluate(() => window.__dj.positions().B), null, '手動で押して 0.35 秒たっても鳴っていない（予約された？）');
    // 答えを隠す
    await page.click('.sync-switch .answer-toggle');
    await sleep(100);
    assert.equal(await hidden(page, `${deckSel('B')} .deck-answer`), true, '答えを隠せない');
    // 自動に戻す：B はそのまま（次に押したときから自動）
    await page.click('.sync-switch button[data-mode="auto"]');
    assert.equal(await page.evaluate(() => window.__djSync.mode()), 'auto');
    assert.equal(await hidden(page, '.sync-switch .answer-toggle'), true, '自動なのに答えの切り替えが出ている');
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '4b 手動：ずれ ±10ms 以内を 8拍保つと、一行解説で知らせる': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await loadDeck(page, 'A', 'fx-128');
    await loadDeck(page, 'B', 'fx-126');
    await page.evaluate(() => window.__djSync.setMode('manual'));
    await page.evaluate(async () => {
      const dj = window.__dj;
      await dj.setRate('B', 128 / 126);
      const t0 = dj.outputNow() + 0.5;
      await dj.play('A', 0.25, t0);
      await dj.play('B', 0.3, t0 + 0.004);
    });
    await sleep(2500);
    assert.ok(!(await page.evaluate(() => window.__djSync.hint())).startsWith('合いました'), '8拍たつ前に「合いました」');
    await page.waitForFunction(() => window.__djSync.hint().startsWith('合いました'), { timeout: 8000, polling: 50 });
    assert.equal(await page.evaluate(() => window.__djSync.hint()), '合いました：ずれ ±10ms 以内を 8拍保っています。自動と同じことを手でできました');
    await page.evaluate(() => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  '5 一時停止 → 再開：エンジンの表の止まる時刻の位置で待機し、そこから再開する': async (ctx) => {
    const { page, errors } = await openApp(ctx, { need: ['fx-128'] });
    await loadDeck(page, 'A', 'fx-128');
    const t0 = await page.evaluate(async () => { const t = window.__djSync.audioNow(); await window.__dj.play('A', 10); return t; });
    await sleep(1200);
    const r1 = await page.evaluate(async () => {
      const tPause = window.__djSync.audioNow();
      await window.__dj.pause('A');
      await new Promise((r) => setTimeout(r, 300));
      const ev = window.__dj.state().set.events.filter((e) => e.deck === 'A');
      return { stop: ev.filter((e) => e.type === 'stop').pop().value, held: window.__djSync.held('A'), pos: window.__dj.positions().A, tPause };
    });
    assert.equal(r1.pos, null, '止まっていない');
    // 押してから鳴りはじめるまで 0.15 秒、止める操作から止まるまで 0.12 秒（エンジンの先読み）。そのあいだの位置
    const ran = r1.tPause - t0;
    assert.ok(r1.stop > 10 + ran - 0.15 - 0.05 && r1.stop < 10 + ran + 0.12 + 0.05, `止まった位置 ${r1.stop}（10 秒から約 ${ran.toFixed(2)} 秒鳴らした位置のはず）`);
    assert.ok(Math.abs(r1.stop - r1.held) < 1e-6, `stop イベントの位置 ${r1.stop} とエンジンの表の止まった位置 ${r1.held} が違う`);
    // 再開
    const r2 = await page.evaluate(async () => {
      const t = window.__djSync.audioNow();
      await window.__dj.play('A');
      const ev = window.__dj.state().set.events.filter((e) => e.deck === 'A');
      return { play: ev.filter((e) => e.type === 'play').pop().value, t };
    });
    assert.ok(Math.abs(r2.play - r1.stop) < 1e-6, `再開の位置 ${r2.play}（止まった位置 ${r1.stop} のはず）`);
    await sleep(500);
    const r3 = await page.evaluate(() => window.__dj.positions().A);
    assert.ok(r3 > r1.stop && r3 < r1.stop + 0.6, `再開して 0.5 秒の位置 ${r3}（${r1.stop} から少し進んだところのはず）`);
    // 2回目の一時停止→再開も同じ
    const r4 = await page.evaluate(async () => {
      await window.__dj.pause('A');
      await new Promise((r) => setTimeout(r, 200));
      const stop = window.__dj.state().set.events.filter((e) => e.deck === 'A' && e.type === 'stop').pop().value;
      const held = window.__djSync.held('A');
      await window.__dj.play('A');
      const play = window.__dj.state().set.events.filter((e) => e.deck === 'A' && e.type === 'play').pop().value;
      return { stop, held, play };
    });
    assert.ok(Math.abs(r4.stop - r4.held) < 1e-6 && Math.abs(r4.play - r4.stop) < 1e-6, JSON.stringify(r4));
    await page.evaluate(() => window.__dj.pause('A'));
    assert.deepEqual(errors, []);
  },
};
