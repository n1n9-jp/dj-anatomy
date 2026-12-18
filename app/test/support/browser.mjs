// ブラウザ系テスト（test/browser、test/e2e）の共通部品。
// 使い方は test/support/run-browser-tests.mjs の冒頭と app/README.md を参照。
import { createServer as createViteServer, build as viteBuild, preview as vitePreview } from 'vite';
import puppeteer from 'puppeteer-core';
import net from 'node:net';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const shotsDir = path.join(appRoot, 'test/shots');

/** ヘッドレス Chrome の場所。CHROME 環境変数で変えられる */
export const chromePath = process.env.CHROME || '/usr/bin/google-chrome';

/** 自動再生を許可するフラグ（AudioContext がユーザー操作なしで resume できる） */
export const chromeArgs = ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'];

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

/**
 * app/ を配信する。
 *  mode 'dev'     : vite の開発サーバー。速い。ページの中から import('/src/...ts') で本実装のモジュールを直接読める。
 *  mode 'preview' : vite build（一時ディレクトリ）→ vite preview。出荷する形に近い。ts は読めない。
 * 戻り値の baseUrl は末尾スラッシュなし（例 http://127.0.0.1:5173）。close() で止める。
 */
export async function startServer({ mode = 'dev' } = {}) {
  const port = await freePort();
  if (mode === 'dev') {
    const server = await createViteServer({
      root: appRoot, logLevel: 'warn', clearScreen: false,
      server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
    });
    await server.listen();
    return { mode, baseUrl: `http://127.0.0.1:${port}`, close: () => server.close() };
  }
  if (mode === 'preview') {
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dj-anatomy-build-'));
    await viteBuild({ root: appRoot, logLevel: 'warn', clearScreen: false, build: { outDir, emptyOutDir: true } });
    const server = await vitePreview({
      root: appRoot, logLevel: 'warn', clearScreen: false,
      build: { outDir }, preview: { host: '127.0.0.1', port, strictPort: true },
    });
    return {
      mode, baseUrl: `http://127.0.0.1:${port}`,
      close: async () => { await server.close(); fs.rmSync(outDir, { recursive: true, force: true }); },
    };
  }
  throw new Error(`unknown server mode: ${mode}`);
}

/** ヘッドレス Chrome を起動する。protocolTimeout:0 は、長い page.evaluate（10分の測定など）を切らないため。 */
export function launchBrowser(extra = {}) {
  return puppeteer.launch({
    executablePath: chromePath, headless: true, protocolTimeout: 0,
    args: chromeArgs, ...extra,
  });
}

/**
 * 新しいページを開く。コンソールの error、未捕捉の例外、読み込み失敗（404 を含む）を page.errors に集める。
 * 戻り値：{ page, errors }。errors は配列で、あとから増える。
 */
export async function openPage(browser, url, { viewport = { width: 1440, height: 900 }, waitUntil = 'load' } = {}) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText ?? ''}`));
  if (url) await page.goto(url, { waitUntil });
  return { page, errors };
}

/** test/shots/<name>.png に保存する（git には入れない）。保存した絶対パスを返す */
export async function saveShot(page, name, opts = {}) {
  fs.mkdirSync(shotsDir, { recursive: true });
  const file = path.join(shotsDir, name.endsWith('.png') ? name : `${name}.png`);
  await page.screenshot({ path: file, ...opts });
  return file;
}

/** 「いまは試せない」ときに throw する。実行器は skip として数え、失敗にしない */
export class SkipError extends Error {
  constructor(reason) { super(reason); this.name = 'SkipError'; }
}
export function skip(reason) { throw new SkipError(reason); }

/**
 * サーバーと Chrome を立ち上げて fn({ baseUrl, browser, openPage, saveShot, skip }) を呼び、終わったら片付ける。
 * 実行器（run-browser-tests.mjs）を通さず、単独のスクリプトから使うときの近道。
 */
export async function withApp(fn, { mode = 'dev' } = {}) {
  const server = await startServer({ mode });
  const browser = await launchBrowser();
  try {
    return await fn(makeContext({ server, browser }));
  } finally {
    await browser.close();
    await server.close();
  }
}

/** テストに渡す文脈 */
export function makeContext({ server, browser }) {
  return {
    mode: server.mode,
    baseUrl: server.baseUrl,
    browser,
    /** ctx.open('/index.html?test') のように、baseUrl からの相対で開く */
    open: (urlPath, opts) => openPage(browser, server.baseUrl + urlPath, opts),
    openPage: (url, opts) => openPage(browser, url, opts),
    saveShot, skip, appRoot,
  };
}
