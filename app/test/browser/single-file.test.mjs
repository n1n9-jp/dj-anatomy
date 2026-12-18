// P-1：単一HTML（vite.single.config.ts）が file:// で動くこと。サーバーを使わず、ビルドした HTML を一時ディレクトリに「1枚だけ」置いて開く。
//   ・本体 dj-anatomy.html（index.html → main.ts）：file:// で開いてエラー0。出力は1ファイルだけ（ほかに何も要らない）
//   ・試験用の入口（test/support/single-entry.ts）を同じ設定で単一HTMLにして file:// で開き、本実装のモジュールを通して確かめる：
//       - createDeck：signalsmith の worklet を file:// で読み込める（Blob URL の addModule は null オリジンで失敗する → file-shim.js の data: URL）
//       - デッキに FX の曲を入れて再生すると、出力が無音でない（AnalyserNode の最大振幅）、位置が進む
//       - loadTrack：解析 Worker（?worker&inline で埋め込み）が file:// で動き、波形・小節・ずれ判定が返る（fx-drift は後半が off）
//   試験用の入口を使う理由：本体の main.ts は I-1 が書き換え中で、今は何も組み立てていない。入口が違っても、worklet・Worker・
//   デコードに関わる設定（プラグイン・ビルド設定・依存）は本体と同じ。I-1 のあとも、本体の組み立てに左右されずに通り続ける。
//   本体を file:// で通すE2E（E-0）は、I-1 のあと `npm run test:e2e` を単一HTMLに向ける形で別に行う（docs/plan.md の P-1）。
// 試験用の曲：/home/claude/fixtures（DJ_FIXTURES で変更）。なければ skip。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSingle } from '../support/single.mjs';

export const timeout = 180000;

const FIXTURES = process.env.DJ_FIXTURES || '/home/claude/fixtures';

/** 単一HTMLを、ほかに何もない新しいディレクトリへコピーして、その file:// の URL を返す */
function isolate(file) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dj-anatomy-open-'));
  const to = path.join(dir, path.basename(file));
  fs.copyFileSync(file, to);
  return { url: pathToFileURL(to).href, dir, size: fs.statSync(to).size };
}

/** file:// のページを開く。エラーに加えて、file:// と data: 以外へのリクエスト（外への通信）も集める */
async function openFile(ctx, url) {
  const { page, errors } = await ctx.openPage(null);
  const outside = [];
  const warnings = [];
  page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) outside.push(r.url()); });
  page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
  await page.goto(url, { waitUntil: 'load' });
  return { page, errors, outside, warnings };
}

export const tests = {
  '本体 dj-anatomy.html：1ファイルだけで、file:// で開いてエラー0': async (ctx) => {
    const built = await buildSingle();
    const iso = isolate(built.file);
    try {
      assert.deepEqual(fs.readdirSync(built.outDir), ['dj-anatomy.html'], 'ビルド出力は1ファイルだけ');
      const html = fs.readFileSync(built.file, 'utf8');
      // 実行時に別のファイルを取りにいく参照が残っていない（相対・絶対の src／href。data: と # は除く）
      const refs = [...html.matchAll(/<(?:script|link|img|source)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/g)].map((m) => m[1])
        .filter((u) => !/^(data:|#)/.test(u));
      assert.deepEqual(refs, [], '外部ファイルへの参照が残っている');
      console.log(`    dj-anatomy.html ${(iso.size / 1024).toFixed(1)} KiB`);

      const { page, errors, outside } = await openFile(ctx, iso.url);
      assert.equal(await page.evaluate(() => location.protocol), 'file:');
      // index.html の枠が出ている（CSS が埋め込まれて効いている）
      const found = await page.$$eval('[data-region]', (els) => els.map((e) => e.getAttribute('data-region')));
      assert.equal(found.length, 7);
      assert.deepEqual(errors, []);
      assert.deepEqual(outside, [], 'file:// と data: 以外へのリクエスト');
      await page.evaluate(() => window.__dj?.ready); // ?test でなければ undefined
      const t = await openFile(ctx, iso.url + '?test');
      await t.page.evaluate(() => window.__dj?.ready);
      assert.deepEqual(t.errors, []);
    } finally { fs.rmSync(iso.dir, { recursive: true, force: true }); built.cleanup(); }
  },

  'file:// の単一HTMLで、worklet のデッキが鳴り、解析 Worker が結果を返す': async (ctx) => {
    const fx = path.join(FIXTURES, 'fx-drift.m4a');
    if (!fs.existsSync(fx)) ctx.skip(`試験用の曲がない（${fx}）。作る：cd app && node ../tools/make-fixture.mjs ${FIXTURES}`);
    const b64 = fs.readFileSync(fx).toString('base64');

    const built = await buildSingle({ entry: 'test/support/single-entry.html', outName: 'single-entry.html' });
    const iso = isolate(built.file);
    try {
      const { page, errors, outside, warnings } = await openFile(ctx, iso.url);
      assert.equal(await page.evaluate(() => location.protocol), 'file:');
      assert.equal(await page.evaluate(() => typeof window.__single?.createDeck), 'function');

      const r = await page.evaluate(async (b64) => {
        const S = window.__single;
        const bin = atob(b64); const u8 = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const file = new File([u8], 'fx-drift.m4a', { type: 'audio/mp4' });
        const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
        const out = { steps: [] };
        const mark = (s) => out.steps.push(s);

        const clock = S.createClock();
        await clock.resume();
        out.ctxState = clock.ctx.state;

        // 1) worklet：createDeck が signalsmith の worklet を addModule して AudioWorkletNode を作る
        const deck = await S.createDeck(clock, 'A');
        out.nodeKind = deck.node.constructor.name;
        mark('deck');

        // 2) 読み込み（デコード＋解析 Worker に送る）。解析は待たずにデッキへ入れて鳴らす
        const loaded = await S.loadTrack(file, clock);
        mark('loaded');
        out.hasGrid = !!loaded.track.grid;
        await deck.load(loaded.buffer);
        mark('deck.load');

        // 3) 再生：出力の最大振幅（AnalyserNode）と、デッキの位置（予約区間の表から）
        const an = clock.ctx.createAnalyser(); an.fftSize = 2048;
        deck.output.connect(an); an.connect(clock.ctx.destination);
        const buf = new Float32Array(an.fftSize);
        await deck.start(2);
        const t0 = clock.ctx.currentTime;
        let peak = 0;
        for (let i = 0; i < 40; i++) { // 約2秒、50ms ごと
          await sleep(50);
          an.getFloatTimeDomainData(buf);
          for (const v of buf) peak = Math.max(peak, Math.abs(v));
        }
        out.peak = peak;
        const now = clock.ctx.currentTime;
        out.pos0 = deck.positionAt(t0 + 0.2); out.pos1 = deck.positionAt(now);
        out.playedSec = now - t0;
        await deck.stop();

        // 4) 解析 Worker の結果
        const analysis = await Promise.race([loaded.analysis, sleep(60000).then(() => 'timeout')]);
        if (analysis === 'timeout' || analysis === null) { out.analysis = analysis; return out; }
        out.analysis = {
          analyzer: analysis.analyzer, bars: analysis.bars.length,
          waveform: Object.keys(analysis.waveform),
          drift: analysis.drift && analysis.drift.map((s) => ({ f: s.fromBeat, t: s.toBeat, st: s.status, ms: s.offsetMs })),
        };
        deck.dispose();
        return out;
      }, b64);

      console.log(`    ctx ${r.ctxState}、node ${r.nodeKind}、再生 ${r.playedSec.toFixed(2)}秒、最大振幅 ${r.peak.toFixed(3)}、位置 ${r.pos0?.toFixed(2)}→${r.pos1?.toFixed(2)}`);
      console.log(`    解析：${r.analysis && JSON.stringify({ analyzer: r.analysis.analyzer, bars: r.analysis.bars, driftSegments: r.analysis.drift?.length })}`);

      assert.equal(r.ctxState, 'running');
      assert.equal(r.nodeKind, 'AudioWorkletNode');
      assert.equal(r.hasGrid, true, 'MIK のタグ（beats）を読めている');
      assert.ok(r.peak > 0.05, `出力が無音（最大振幅 ${r.peak}）`);
      assert.ok(r.pos0 !== null && r.pos1 !== null && r.pos1 - r.pos0 > 1, `位置が進んでいない（${r.pos0}→${r.pos1}）`);
      assert.notEqual(r.analysis, 'timeout', '解析 Worker が60秒で返らない');
      assert.notEqual(r.analysis, null, '解析 Worker が失敗した（null）');
      assert.match(r.analysis.analyzer, /^dj-anatomy-bands\//);
      assert.ok(r.analysis.bars > 10);
      assert.ok(r.analysis.waveform.length >= 1);
      // fx-drift：前半はグリッドと音が合っていて（ok）、30秒以降は +120ms（off）。ずれ判定まで Worker の中で動いた証拠
      assert.ok(r.analysis.drift?.some((s) => s.st === 'ok'), 'drift に ok がない');
      assert.ok(r.analysis.drift?.some((s) => s.st === 'off'), 'drift に off がない');

      assert.deepEqual(errors, []);
      assert.deepEqual(outside, [], 'file:// と data: 以外へのリクエスト');
      assert.deepEqual(warnings.filter((w) => /解析|Worker/.test(w)), [], '解析まわりの警告');
    } finally { fs.rmSync(iso.dir, { recursive: true, force: true }); built.cleanup(); }
  },
};
