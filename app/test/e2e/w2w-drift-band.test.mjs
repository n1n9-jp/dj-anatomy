// W-2 の結線：fx-drift（音が30秒から +120ms 遅れる曲）を読み込み、波形の下の帯とメッセージを確かめる。
//   ・解析が終わるまでは帯もメッセージも出ない（unknown の斜線とは違う）
//   ・帯は、30秒あたりから off（赤）。再生位置を動かしても、波形と同じ時間軸（絶対時刻）に張りついている
//   ・再生位置が off の区間にあるときだけ「この区間はグリッドと音がずれています（約 +120ms）」。ok の区間では出ない
// 手順は m1.test.mjs と同じ（?test の DebugApi、DJ_FIXTURES の曲を request interception で配信）。1440×900、dpr 1。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export const timeout = 180000;

const FIXTURES = process.env.DJ_FIXTURES || '/home/claude/fixtures';
const ROUTE = '/__fixtures/';
const MESSAGE = 'この区間はグリッドと音がずれています';
const DRIFT_START = 30;          // fx-drift.truth.json の driftSegments：30秒（グリッド上）から +120ms
const DRIFT_MS = 120;
const WINDOW_SEC = 16;           // main.ts の WINDOW_SEC（rate 1.0）

async function openApp(ctx) {
  for (const n of ['fx-drift', 'fx-128']) {
    if (!fs.existsSync(path.join(FIXTURES, `${n}.m4a`))) {
      ctx.skip(`試験用の曲がない（${FIXTURES}/${n}.m4a）。作る：cd app && node ../tools/make-fixture.mjs "${FIXTURES}"`);
    }
  }
  const { page, errors } = await ctx.openPage(undefined, { viewport: { width: 1440, height: 900 } });
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const url = new URL(req.url());
    if (!url.pathname.startsWith(ROUTE)) return req.continue();
    const name = decodeURIComponent(url.pathname.slice(ROUTE.length));
    const file = path.join(FIXTURES, name);
    if (!/^[\w.-]+\.m4a$/.test(name) || !fs.existsSync(file)) return req.respond({ status: 404, body: 'not found' });
    return req.respond({ status: 200, contentType: 'audio/mp4', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(file) });
  });
  await page.goto(`${ctx.baseUrl}/index.html?test`, { waitUntil: 'load' });
  const ok = await page.evaluate(async () => !!window.__dj && (await Promise.race([window.__dj.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 30000))])));
  assert.ok(ok, 'window.__dj が ready にならない');
  return { page, errors };
}

/** ページの中で使う道具：デッキの波形の canvas から、帯の行（先頭の行）の「赤」の画素を読む */
const PAGE_TOOLS = () => {
  const bandRow = (deck) => {
    const canvas = document.querySelector(`.wave[data-deck="${deck}"] canvas`);
    const g = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const bandH = Math.round(8 * dpr);                       // waveformView の DRIFT_BAND_H
    const y = canvas.height - bandH + 1;                      // 帯の最上段（ok は中央の細い線だけ、off は全面塗り）
    const w = canvas.width;
    const d = g.getImageData(0, y, w, 1).data;
    const red = new Uint8Array(w), any = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      const r = d[x * 4], gr = d[x * 4 + 1], b = d[x * 4 + 2], a = d[x * 4 + 3];
      red[x] = a > 200 && r > 150 && gr < 80 && b < 80 ? 1 : 0;     // --drift-off #B3261E
      any[x] = a > 0 ? 1 : 0;
    }
    return { w, red, any, dpr };
  };
  const note = (deck) => {
    const el = document.querySelector(`.wave[data-deck="${deck}"] .wave-drift-note`);
    return el ? { text: el.textContent, hidden: el.hidden || getComputedStyle(el).display === 'none' } : null;
  };
  window.__w2w = { bandRow, note };
};

/**
 * from 秒から再生し、少し待ってから、帯の赤の区間（絶対時刻）を読む。再生は続けたまま（次の scanAt が止めて頭出しし直す）。
 * 位置は positions().A（止まっているデッキは null なので、再生中に読む）。画面は直前の rAF の描画なので、位置との差は 1 フレーム程度（数ms〜20ms）。
 */
async function scanAt(page, fromSec) {
  return page.evaluate(async (from, windowSec) => {
    const dj = window.__dj, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const raf = () => new Promise((r) => requestAnimationFrame(() => r()));
    if (dj.state().decks.A.playing) await dj.pause('A');
    await dj.play('A', from);
    await sleep(400);                                         // 数フレーム描かせる
    await raf(); await raf();
    const pos = dj.positions().A;
    const { w, red, any } = window.__w2w.bandRow('A');
    const note = window.__w2w.note('A'), noteB = window.__w2w.note('B');
    const cx = Math.round(w / 2), pxPerSec = w / windowSec;
    const tOf = (x) => pos + (x - cx) / pxPerSec;
    const runs = [];                                          // 赤の連続（絶対時刻）
    for (let x = 0; x < w;) {
      if (!red[x]) { x++; continue; }
      let e = x; while (e + 1 < w && red[e + 1]) e++;
      runs.push({ from: tOf(x), to: tOf(e + 1), x0: x, x1: e + 1 });
      x = e + 1;
    }
    return { pos, runs, anyCount: any.reduce((a, b) => a + b, 0), note, noteB, w };
  }, fromSec, WINDOW_SEC);
}

export const tests = {
  'fx-drift：解析中は帯もメッセージもない。解析後、帯は30秒あたりから off（絶対時刻に張りつく）、メッセージは off の区間の中だけ': async (ctx) => {
    const { page, errors } = await openApp(ctx);
    await page.evaluate(PAGE_TOOLS);

    // 1. 読み込み。loadUrl が返ったあとも解析は続く（計画 1.3）。解析が入るまでの間、帯の行に何も描かれず、メッセージも空
    const early = await page.evaluate(async (route) => {
      const dj = window.__dj, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const trackOfA = () => { const s = dj.state(), id = s.decks.A.trackId; return id ? s.tracks[id] : null; };
      const p = dj.loadUrl('A', `${route}fx-drift.m4a`);
      let samples = 0, bandShown = 0, bandPixels = 0, noteShown = 0, sawUnanalyzed = 0, analysisAt = null;
      const t0 = performance.now();
      let done = false; p.then(() => { done = true; });
      while (performance.now() - t0 < 60000) {
        const tr = trackOfA();
        const analyzed = !!tr?.analysis;
        if (done && analyzed) { analysisAt = performance.now() - t0; break; }
        if (!analyzed) {
          sawUnanalyzed++;
          const { red } = window.__w2w.bandRow('A');
          for (let i = 0; i < red.length; i++) bandPixels += red[i];
          if (document.querySelector('.wave[data-deck="A"] canvas').dataset.driftBand === 'shown') bandShown++;
          const n = window.__w2w.note('A');
          if (n && !n.hidden && n.text) noteShown++;
        }
        samples++;
        await sleep(8);
      }
      await p;
      const tr = trackOfA();
      return { samples, sawUnanalyzed, bandShown, bandPixels, noteShown, analysisAt, drift: tr?.analysis?.drift ?? null, beats: tr?.grid?.beats?.length ?? 0 };
    }, ROUTE);
    console.log(`    解析前の観測 ${early.sawUnanalyzed} 回（全 ${early.samples} 回）、帯の画素 ${early.bandPixels}、メッセージ ${early.noteShown} 回、解析が入るまで ${early.analysisAt?.toFixed(0)}ms`);
    assert.ok(early.sawUnanalyzed > 0, '解析前の状態を一度も観測できなかった（解析が速すぎる。テストの前提が崩れた）');
    assert.equal(early.bandShown, 0, '解析が終わる前に帯を出している（data-drift-band が shown）。unknown の斜線も出さない');
    assert.equal(early.bandPixels, 0, '解析が終わる前に、帯の行に off の赤い画素がある');
    assert.equal(early.noteShown, 0, '解析が終わる前にメッセージが出ている');
    assert.ok(early.drift && early.drift.length >= 4, `解析後に drift が入っていない（${early.drift?.length ?? null} 区間）`);
    console.log('    drift:', JSON.stringify(early.drift.map((s) => [s.fromBeat, s.toBeat, s.status, s.offsetMs === null ? null : +s.offsetMs.toFixed(1)])));
    const offSegs = early.drift.filter((s) => s.status === 'off');
    assert.ok(offSegs.length >= 1, '解析結果に off の区間がない（W-2 の判定の問題。帯の問題ではない）');

    // 2. 帯：再生位置を変えて読む。赤の区間の左端（絶対時刻）が、30秒あたりで、位置によらず同じ
    const starts = [];
    for (const from of [29.2, 31, 36, 44]) {
      const r = await scanAt(page, from);
      assert.ok(r.runs.length >= 1, `位置 ${r.pos.toFixed(2)} 秒：帯に赤（off）がない`);
      const hit = r.runs.find((x) => x.to > r.pos - 0.05) ?? r.runs[0];   // 位置より右にかかる赤
      starts.push({ pos: r.pos, from: hit.from, to: hit.to, clipped: hit.x0 === 0 });   // 画面の左端で切れた赤は、始まりではない
      console.log(`    位置 ${r.pos.toFixed(2)} 秒：赤 ${r.runs.map((x) => `${x.from.toFixed(2)}〜${x.to.toFixed(2)}`).join(' ')}`);
      // 位置より左（過去）で、30秒より前には赤がない
      for (const run of r.runs) assert.ok(run.from >= DRIFT_START - 0.7, `位置 ${r.pos.toFixed(2)} 秒：${run.from.toFixed(2)} 秒から赤（off）。真値は ${DRIFT_START} 秒から`);
    }
    for (const s of starts) {
      if (s.pos < DRIFT_START + 0.5 || s.clipped) continue;
      assert.ok(Math.abs(s.from - starts[1].from) < 0.1, `赤の左端が位置によって動く（${s.pos.toFixed(2)} 秒で ${s.from.toFixed(3)}、31 秒で ${starts[1].from.toFixed(3)}）`);
    }
    assert.ok(starts[1].from >= DRIFT_START - 0.7 && starts[1].from <= DRIFT_START + 1.5, `off の始まり ${starts[1].from.toFixed(2)} 秒が 30秒あたりでない`);
    const tail = await scanAt(page, 52);                      // 窓は 44〜60 秒。最後の区間の終わり（拍126 ≒ 59.3 秒）まで赤が続く
    const last = tail.runs.at(-1);
    console.log(`    位置 ${tail.pos.toFixed(2)} 秒：赤 ${tail.runs.map((x) => `${x.from.toFixed(2)}〜${x.to.toFixed(2)}`).join(' ')}`);
    assert.ok(last && last.to > 58 && last.to < 60.5, `off が曲の終わり近く（約 59.3 秒）まで続かない（${last?.to.toFixed(2)} 秒まで）`);

    // 3. メッセージ：off の区間の中（30秒より後）で出て、ok の区間（30秒より前）では出ない。B（空）には出ない
    const msgs = [];
    for (const from of [10, 20, 28, 31, 40, 50]) {
      const r = await scanAt(page, from);
      msgs.push({ pos: r.pos, note: r.note, noteB: r.noteB });
    }
    console.log(`    メッセージ：${msgs.map((m) => `${m.pos.toFixed(1)}s=${m.note.hidden ? '—' : m.note.text}`).join(' | ')}`);
    for (const m of msgs) {
      assert.ok(m.noteB === null || m.noteB.hidden, 'B（曲なし）にメッセージが出ている');
      if (m.pos < DRIFT_START - 0.7) assert.ok(m.note.hidden && m.note.text === '', `位置 ${m.pos.toFixed(1)} 秒（ok の区間）でメッセージが出ている：${m.note.text}`);
      else if (m.pos > DRIFT_START + 1.5) {
        assert.ok(!m.note.hidden, `位置 ${m.pos.toFixed(1)} 秒（30秒より後）でメッセージが出ていない`);
        assert.ok(m.note.text.startsWith(MESSAGE), `文が違う：${m.note.text}`);
        const ms = /([+−-])(\d+)ms/.exec(m.note.text);
        assert.ok(ms, `ずれの ms が文にない：${m.note.text}`);
        const v = (ms[1] === '+' ? 1 : -1) * Number(ms[2]);
        assert.ok(Math.abs(v - DRIFT_MS) <= 10, `ずれ ${v}ms が +${DRIFT_MS}±10ms でない`);
      }
    }

    // 4. メッセージが消える：off から ok に戻すと出なくなる
    const back = await scanAt(page, 12);
    assert.ok(back.note.hidden, 'ok の区間に戻してもメッセージが残っている');

    // 5. 画面（スクリーンショット）：B に fx-128 を入れ、A を 33 秒から再生。位置が 35 秒を過ぎたら撮る。再生中のまま
    await page.evaluate(async (route) => {
      const dj = window.__dj, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      await dj.loadUrl('B', `${route}fx-128.m4a`);
      await dj.play('A', 33);
      while ((dj.positions().A ?? 0) < 35) await sleep(50);
    }, ROUTE);
    const shot = await ctx.saveShot(page, 'w2w-drift-1440x900');
    const playing = await page.evaluate(() => ({ playing: window.__dj.state().decks.A.playing, pos: window.__dj.positions().A, note: window.__w2w.note('A') }));
    console.log(`    saved ${shot}（再生中 ${playing.playing}、位置 ${playing.pos?.toFixed(2)} 秒、${playing.note.text}）`);
    assert.ok(playing.playing && playing.pos > 35 && !playing.note.hidden, '撮影時に再生中・35秒超・メッセージ表示になっていない');
    await page.evaluate(() => window.__dj.pause('A'));
    assert.deepEqual(errors, []);
  },
};
