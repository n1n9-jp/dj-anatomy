// M1（最初の画面）の E2E。計画 docs/plan.md の 1.2（DebugApi）、2章 E-0、5章 M1。
//
// 【I-1 が完了するまで skip】。I-1 は、下の `export const skip` の1行を消すだけでこのテストを動かせる
//  （`cd app && npm run test:e2e -- m1`）。手順は app/README.md の「E2E（M1）」。
//
// 試験用の曲（tools/make-fixture.mjs の出力。リポジトリには入れない）：
//   環境変数 DJ_FIXTURES（既定 /home/claude/fixtures）から、テスト中だけ `/__fixtures/<名前>.m4a` で配信する。
//   puppeteer の request interception でページの要求に答えるだけで、vite の設定も dist も触らない。
//   曲がなければ、作り方を出して skip（失敗にしない）。
//
// このテストが DebugApi（plan 1.2）に求める操作：
//   既存：ready / state() / loadUrl(d, url) / outputNow() / offsetMs() / offsetHistory() / positions()
//   追加（plan 1.2 にない。I-1 の debug.ts に足してほしい最小の3つ。README の E2E の節にも書いた）：
//     play(d, fromSec?, at?)  : d を、デコード後の曲の時刻 fromSec（省略＝いまの位置）から鳴らし始める。
//                               at は outputNow() と同じ時間軸（スピーカーに出る時刻）。省略＝すぐ。
//                               頭出し（K8）と同じく、at は now+0.15（deck.ts の LEAD_START）より先のときだけ守られる
//     pause(d)                : d を止める
//     setRate(d, rate)        : d の速度（ピッチ）を rate にする（1.0＝0%）。再生前でも再生中でもよい
//   ページの操作（キー、スライダー）で書かなかった理由：キー割り当ては未決（design 8章5）で、
//   「B を A より +20ms 遅れて始める」は、画面の操作では ms の精度で再現できないため。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const skip = 'I-1 の完了まで';
export const timeout = 180000;   // preview 用のビルドも含む

const FIXTURES = process.env.DJ_FIXTURES || '/home/claude/fixtures';
const NEED = ['fx-128', 'fx-126', 'fx-notag'];
const ROUTE = '/__fixtures/';

const OFFSET_MS = 20;       // B を A より遅らせる量
const TOLERANCE_MS = 3;     // 20±3ms
const HOLD_BEATS = 8;       // この拍数以上、保たれること
const EXTRA_API = ['play', 'pause', 'setRate'];
const BASE_API = ['ready', 'state', 'loadUrl', 'outputNow', 'offsetMs', 'offsetHistory', 'positions'];

function needFixtures(ctx) {
  const missing = NEED.map((n) => `${n}.m4a`).filter((f) => !fs.existsSync(path.join(FIXTURES, f)));
  if (missing.length) {
    ctx.skip(`試験用の曲がない（${FIXTURES} に ${missing.join('、')}）。作る：cd app && node ../tools/make-fixture.mjs "${FIXTURES}" `
      + `（別の場所なら DJ_FIXTURES=その場所 を付けて実行。詳細は app/README.md の E2E の節）`);
  }
}

/** ページを開く前に、/__fixtures/<名前>.m4a への要求を DJ_FIXTURES のファイルで返す設定をして、?test で開く */
async function openApp(ctx) {
  needFixtures(ctx);
  const { page, errors } = await ctx.openPage(undefined);
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const url = new URL(req.url());
    if (!url.pathname.startsWith(ROUTE)) return req.continue();
    const name = decodeURIComponent(url.pathname.slice(ROUTE.length));
    const file = path.join(FIXTURES, name);
    if (!/^[\w.-]+\.m4a$/.test(name) || !fs.existsSync(file)) return req.respond({ status: 404, body: 'not found' });
    return req.respond({
      status: 200, contentType: 'audio/mp4',
      headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(file),
    });
  });
  await page.goto(`${ctx.baseUrl}/index.html?test`, { waitUntil: 'load' });
  await preflight(page);
  return { page, errors };
}

/** window.__dj があり、必要な操作が揃っていて、ready が解決することを確かめる。足りなければ I-1 が直せる言い方で落とす */
async function preflight(page) {
  const info = await page.evaluate(async (base, extra) => {
    const dj = window.__dj;
    if (!dj) return { noDj: true };
    const missing = [...base, ...extra].filter((k) => (k === 'ready' ? !dj.ready : typeof dj[k] !== 'function'));
    if (missing.length) return { missing };
    const t = await Promise.race([dj.ready.then(() => 'ok'), new Promise((r) => setTimeout(() => r('timeout'), 30000))]);
    return { ready: t };
  }, BASE_API, EXTRA_API);
  if (info.noDj) {
    assert.fail('window.__dj がない。?test のとき main.ts が installDebug(本物の DebugApi) を呼ぶ必要がある（src/debug.ts）。'
      + 'このテストは I-1 の完了まで skip にしてある（m1.test.mjs の export const skip）');
  }
  if (info.missing) {
    const extra = info.missing.filter((k) => EXTRA_API.includes(k));
    assert.fail(`window.__dj に足りない操作：${info.missing.join('、')}。`
      + (extra.length ? `${extra.join('、')} は plan 1.2 にない追加の操作（m1.test.mjs の冒頭と app/README.md の E2E の節に仕様）。` : ''));
  }
  assert.equal(info.ready, 'ok', 'window.__dj.ready が30秒たっても解決しない');
}

/** DebugApi の呼び出しが 'todo' で落ちたとき（F0 の空実装のまま）に、原因が分かる言い方にする */
async function evalApi(page, label, fn, ...args) {
  try {
    return await page.evaluate(fn, ...args);
  } catch (e) {
    const msg = String(e?.message ?? e);
    if (/\btodo\b/.test(msg)) {
      throw new Error(`${label}：window.__dj の中身がまだ空実装（src/debug.ts の createEmptyDebugApi の todo）。I-1 が本物を渡す。原因：${msg}`);
    }
    throw new Error(`${label}：${msg}`);
  }
}

export const tests = {
  'B を +20ms 遅らせた 128／126BPM のミックスで、offsetMs が 8拍以上 20±3ms のまま保たれる': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    const truth = (n) => JSON.parse(fs.readFileSync(path.join(FIXTURES, `${n}.truth.json`), 'utf8'));
    const t128 = truth('fx-128'), t126 = truth('fx-126');

    // 1. 読み込み。ready になり、タグのグリッド（beats[0]）が正解と一致する
    const loaded = await evalApi(page, '読み込み（loadUrl）', async (route) => {
      const dj = window.__dj;
      await dj.loadUrl('A', `${route}fx-128.m4a`);
      await dj.loadUrl('B', `${route}fx-126.m4a`);
      const s = dj.state();
      const info = (d) => {
        const deck = s.decks[d], tr = deck.trackId ? s.tracks[deck.trackId] : null;
        return { status: deck.status, error: deck.error ?? null, beat0: tr?.grid ? tr.grid.beats[0] : null, bpm: tr?.grid?.bpm ?? null };
      };
      return { A: info('A'), B: info('B') };
    }, ROUTE);
    for (const d of ['A', 'B']) {
      assert.equal(loaded[d].status, 'ready', `デッキ ${d} が ready にならない：${loaded[d].status}（${loaded[d].error}）`);
      assert.ok(loaded[d].beat0 !== null, `デッキ ${d} にグリッドがない（タグを読めていない）`);
    }
    assert.ok(Math.abs(loaded.A.beat0 - t128.tags.beatgrid.beats[0]) < 0.001, `A の beats[0]：${loaded.A.beat0} ≠ 正解 ${t128.tags.beatgrid.beats[0]}`);
    assert.ok(Math.abs(loaded.B.beat0 - t126.tags.beatgrid.beats[0]) < 0.001, `B の beats[0]：${loaded.B.beat0} ≠ 正解 ${t126.tags.beatgrid.beats[0]}`);
    assert.ok(Math.abs(loaded.A.bpm - 128) < 0.01 && Math.abs(loaded.B.bpm - 126) < 0.01, `BPM：A ${loaded.A.bpm}、B ${loaded.B.bpm}`);

    // 2. B のピッチを 128/126 に合わせ、頭出し（beats[0]）で A を t0、B を t0+20ms に予約して両方を再生。
    //    そのあと 8拍分（4.5秒）、offsetMs() を 20ms ごとに読む。評価は1回の evaluate の中で行い、往復の遅れを入れない。
    const run = await evalApi(page, '再生とずれの測定', async (a) => {
      const dj = window.__dj, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const waitUntilOutput = async (t) => { while (dj.outputNow() < t) await sleep(10); };
      const ratio = a.bpmA / a.bpmB;
      await dj.setRate('B', ratio);
      const t0 = dj.outputNow() + 0.6;
      await dj.play('A', a.beat0A, t0);
      await dj.play('B', a.beat0B, t0 + a.offsetMs / 1000);
      await waitUntilOutput(t0 + 1.0);                       // 立ち上がりを避ける（speaker 時刻で 1 秒）
      const histBefore = dj.offsetHistory();
      const posStart = { out: dj.outputNow(), ...dj.positions() };
      const samples = [];
      const tEnd = dj.outputNow() + a.holdSec;
      while (dj.outputNow() < tEnd) {
        samples.push({ t: dj.outputNow(), ms: dj.offsetMs() });
        await sleep(20);
      }
      const posEnd = { out: dj.outputNow(), ...dj.positions() };
      return { ratio, rateB: dj.state().decks.B.rate, histBefore, hist: dj.offsetHistory(), samples, posStart, posEnd };
    }, {
      bpmA: 128, bpmB: 126, beat0A: loaded.A.beat0, beat0B: loaded.B.beat0,
      offsetMs: OFFSET_MS, holdSec: HOLD_BEATS * 60 / 128 + 0.75,   // 8拍 ＋ 0.75秒（≒ 9.6 拍）
    });

    assert.ok(Math.abs(run.rateB - run.ratio) < 0.0002, `B の rate が 128/126 に合っていない：state().decks.B.rate = ${run.rateB}`);
    const dOut = run.posEnd.out - run.posStart.out;
    for (const [d, want] of [['A', 1], ['B', run.ratio]]) {
      assert.ok(run.posStart[d] !== null && run.posEnd[d] !== null, `デッキ ${d} の positions() が null（鳴っていない）`);
      const speed = (run.posEnd[d] - run.posStart[d]) / dOut;
      assert.ok(Math.abs(speed - want) < 0.003, `デッキ ${d} の進む速さ ${speed.toFixed(4)} ≠ ${want.toFixed(4)}（出力時刻に対する曲内の位置）`);
    }

    const spanBeats = (run.samples.at(-1).t - run.samples[0].t) / (60 / 128);
    assert.ok(spanBeats >= HOLD_BEATS, `測定した長さが ${spanBeats.toFixed(2)} 拍しかない`);
    const bad = run.samples.filter((s) => s.ms === null || Math.abs(s.ms - OFFSET_MS) > TOLERANCE_MS);
    const ms = run.samples.map((s) => s.ms).filter((v) => v !== null);
    assert.equal(bad.length, 0,
      `offsetMs が ${OFFSET_MS}±${TOLERANCE_MS}ms を外れた回数 ${bad.length}／${run.samples.length}（最初の外れ：t=${bad[0]?.t.toFixed(3)} ${bad[0]?.ms}）。`
      + `範囲 ${Math.min(...ms).toFixed(2)}〜${Math.max(...ms).toFixed(2)}ms`);

    // 3. offsetHistory に、その 8拍が入っている（拍の番号が1ずつ増え、値がすべて 20±3ms）
    const last8 = run.hist.slice(-HOLD_BEATS);
    assert.equal(last8.length, HOLD_BEATS, `offsetHistory が ${run.hist.length} 件しかない（8件以上必要）`);
    for (let i = 1; i < last8.length; i++) assert.equal(last8[i].beat, last8[i - 1].beat + 1, `履歴の拍が連続していない：${JSON.stringify(last8.map((h) => h.beat))}`);
    for (const h of last8) assert.ok(Math.abs(h.ms - OFFSET_MS) <= TOLERANCE_MS, `履歴の拍 ${h.beat} が ${h.ms}ms`);
    const newBeats = (run.hist.at(-1)?.beat ?? 0) - (run.histBefore.at(-1)?.beat ?? 0);
    assert.ok(newBeats >= HOLD_BEATS, `測定中に履歴へ入った拍が ${newBeats} 拍（8拍以上必要。履歴が測定中に更新されていない）`);

    // 4. スクリーンショット（再生中の画面）と、エラー0
    const shot = await ctx.saveShot(page, 'e2e-m1');
    console.log(`    saved ${shot}（offsetMs ${Math.min(...ms).toFixed(1)}〜${Math.max(...ms).toFixed(1)}ms、${run.samples.length} 回、履歴 ${run.hist.length} 件）`);
    await evalApi(page, '停止', () => Promise.all([window.__dj.pause('A'), window.__dj.pause('B')]));
    assert.deepEqual(errors, []);
  },

  'タグなしの曲（fx-notag）を読み込んでもエラーにならず、offsetMs が null': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    const r = await evalApi(page, 'タグなしの読み込みと再生', async (route) => {
      const dj = window.__dj, sleep = (ms) => new Promise((x) => setTimeout(x, ms));
      await dj.loadUrl('A', `${route}fx-128.m4a`);
      await dj.loadUrl('B', `${route}fx-notag.m4a`);
      const s = dj.state(), deckB = s.decks.B, trB = deckB.trackId ? s.tracks[deckB.trackId] : null;
      const beat0A = s.tracks[s.decks.A.trackId].grid.beats[0];
      const t0 = dj.outputNow() + 0.6;
      await dj.play('A', beat0A, t0);          // 両方を鳴らしたうえで、片方にグリッドがないときの値を見る
      await dj.play('B', 0, t0);
      while (dj.outputNow() < t0 + 1.5) await sleep(10);
      const values = [];
      for (let i = 0; i < 10; i++) { values.push(dj.offsetMs()); await sleep(50); }
      const out = {
        statusB: deckB.status, errorB: deckB.error ?? null, playingB: dj.state().decks.B.playing,
        gridB: trB ? (trB.grid ? { source: trB.grid.source } : null) : 'no-track', values, hist: dj.offsetHistory().length,
      };
      await dj.pause('A'); await dj.pause('B');
      return out;
    }, ROUTE);
    assert.equal(r.statusB, 'ready', `B が ready にならない：${r.statusB}（${r.errorB}）`);
    assert.equal(r.errorB, null);
    assert.notEqual(r.gridB, 'no-track', 'B の Track がない');
    assert.ok(r.gridB === null || r.gridB.source === 'none', `タグなしなのに B にグリッドがある：${JSON.stringify(r.gridB)}`);
    assert.equal(r.playingB, true, 'B が再生中になっていない（null になった理由が「鳴っていない」ではないことを確かめるため）');
    assert.deepEqual(r.values, new Array(10).fill(null), `offsetMs が null にならない：${JSON.stringify(r.values)}`);
    assert.deepEqual(errors, []);
  },
};
