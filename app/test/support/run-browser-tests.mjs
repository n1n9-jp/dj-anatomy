// ブラウザ系テストの実行器。
//   npm run test:browser              test/browser/*.test.mjs を全部
//   npm run test:browser -- smoke     ファイル名に "smoke" を含むものだけ（複数指定可）
//   npm run test:e2e                  test/e2e/*.test.mjs（--dir e2e。既定でビルドして vite preview で配信）
//   --server dev|preview              配信方法を変える（browser の既定は dev、e2e の既定は preview）
//
// テストファイルの書き方（どちらか）：
//   export default async function (ctx) { ... }                 // ファイル全体で1本。失敗は throw
//   export const tests = { 'name': async (ctx) => { ... } };    // 名前つきで複数
// 任意の export：
//   export const skip = '理由';       // ファイル全体を skip（I-1 までの E2E など）
//   export const timeout = 120000;    // 1本あたりの上限 ms（既定 120000）
// 実行中に「いまは試せない」と分かったら ctx.skip('理由')（SkipError。失敗にはならない）。
// ctx の中身は test/support/browser.mjs の makeContext を参照（baseUrl、browser、open、saveShot、skip…）。
// アサーションは node:assert/strict を使う。
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { appRoot, startServer, launchBrowser, makeContext, SkipError } from './browser.mjs';

const argv = process.argv.slice(2);
let dir = 'browser';
let mode = null;
const filters = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--dir') dir = argv[++i];
  else if (argv[i] === '--server') mode = argv[++i];
  else if (argv[i].startsWith('--')) { console.error(`不明なオプション: ${argv[i]}`); process.exit(2); }
  else filters.push(argv[i]);
}
mode ??= dir === 'e2e' ? 'preview' : 'dev';

const testDir = path.join(appRoot, 'test', dir);
const all = fs.existsSync(testDir) ? fs.readdirSync(testDir).filter((f) => f.endsWith('.test.mjs')).sort() : [];
const files = filters.length ? all.filter((f) => filters.some((q) => f.includes(q))) : all;

if (!files.length) {
  if (filters.length) { console.error(`test/${dir}/ に ${filters.join('、')} に当てはまるテストがありません（あるのは: ${all.join(' ') || 'なし'}）`); process.exit(1); }
  console.log(`test/${dir}/ にテストがありません`);
  process.exit(0);
}

const withTimeout = (p, ms, label) => Promise.race([
  p,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`${label}: ${ms}ms を超えました`)), ms).unref()),
]);

let server = null, browser = null;
const counts = { pass: 0, fail: 0, skip: 0 };

try {
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(testDir, file)).href);
    const tests = mod.tests ?? { [file.replace(/\.test\.mjs$/, '')]: mod.default };
    for (const [name, fn] of Object.entries(tests)) {
      const label = `${file} ${tests === mod.tests ? `› ${name}` : ''}`.trim();
      if (mod.skip) { counts.skip++; console.log(`- skip  ${label}（${mod.skip}）`); continue; }
      if (typeof fn !== 'function') { counts.fail++; console.log(`✗ fail  ${label}（default export か tests の値が関数ではありません）`); continue; }
      server ??= await startServer({ mode });
      browser ??= await launchBrowser();
      const t0 = Date.now();
      const before = new Set(await browser.pages());
      try {
        await withTimeout(Promise.resolve(fn(makeContext({ server, browser }))), mod.timeout ?? 120000, label);
        counts.pass++; console.log(`✓ pass  ${label}  (${Date.now() - t0}ms)`);
      } catch (e) {
        if (e instanceof SkipError) { counts.skip++; console.log(`- skip  ${label}（${e.message}）`); }
        else { counts.fail++; console.log(`✗ fail  ${label}\n${(e && e.stack) || e}`); }
      } finally {
        // 開きっぱなしのページを閉じて、次のテストに持ち越さない
        for (const p of await browser.pages().catch(() => [])) if (!before.has(p)) await p.close().catch(() => {});
      }
    }
  }
} finally {
  await browser?.close().catch(() => {});
  await server?.close().catch(() => {});
}

console.log(`\n${counts.pass} passed, ${counts.fail} failed, ${counts.skip} skipped（server: ${mode}）`);
process.exit(counts.fail ? 1 : 0);
