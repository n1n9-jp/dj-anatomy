// 画面全体（index.html?test）を開いて試すテストの共通部品（test/e2e/main-wiring.test.mjs が使う）。
//
// 試験用の曲（tools/make-fixture.mjs の出力。リポジトリには入れない）は、環境変数 DJ_FIXTURES（既定 /home/claude/fixtures）から
// `/__fixtures/<名前>.m4a` で配信する。puppeteer の request interception でページの要求に答えるだけで、vite の設定は触らない。
// extra に { 名前: Buffer } を渡すと、ディスクにない曲（テストの中で作ったもの）も同じ道で配信できる。
import fs from 'node:fs';
import path from 'node:path';

export const FIXTURES = process.env.DJ_FIXTURES || '/home/claude/fixtures';
export const ROUTE = '/__fixtures/';

export function needFixtures(ctx, names) {
  const missing = names.map((n) => `${n}.m4a`).filter((f) => !fs.existsSync(path.join(FIXTURES, f)));
  if (missing.length) {
    ctx.skip(`試験用の曲がない（${FIXTURES} に ${missing.join('、')}）。作る：cd app && node ../tools/make-fixture.mjs "${FIXTURES}"`);
  }
}

/**
 * ページを開いて ready まで待つ。
 *  init  : ページの JS より前に走らせる関数（AudioContext の差し替え、Canvas の呼び出しの計数など）。引数なし
 *  extra : { 'name.m4a': Buffer } 配信する曲を足す
 *  block : 要求を止める URL の正規表現（解析 Worker の失敗を作るのに使う）
 */
export async function openApp(ctx, { need = ['fx-128', 'fx-126'], init, extra = {}, block } = {}) {
  needFixtures(ctx, need);
  const { page, errors } = await ctx.openPage(undefined);
  if (init) await page.evaluateOnNewDocument(init);
  await page.setRequestInterception(true);
  page.on('request', async (req) => {
    const url = new URL(req.url());
    if (block && block.test(url.pathname)) return req.abort('failed');
    if (!url.pathname.startsWith(ROUTE)) return req.continue();
    const name = decodeURIComponent(url.pathname.slice(ROUTE.length));
    const file = path.join(FIXTURES, name);
    const body = extra[name] ?? (/^[\w.-]+\.m4a$/.test(name) && fs.existsSync(file) ? fs.readFileSync(file) : null);
    if (!body) return req.respond({ status: 404, body: 'not found' });
    return req.respond({ status: 200, contentType: 'audio/mp4', headers: { 'access-control-allow-origin': '*' }, body });
  });
  await page.goto(`${ctx.baseUrl}/index.html?test`, { waitUntil: 'load' });
  await page.evaluate(() => window.__dj.ready);
  return { page, errors };
}

/** デッキ d に曲を読み込む（loadUrl）。ready まで待つ */
export function loadDeck(page, d, name) {
  return page.evaluate((d, url) => window.__dj.loadUrl(d, url), d, `${ROUTE}${name}.m4a`);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * 「tempo はあるが拍の一覧が1つしかない」曲（グリッドは作れない＝usableGrid なし、タグの tempo だけ 128）を、fx-128 から作る。
 * 音（mdat）は fx-128 と同じ。tools/make-fixture.mjs のタグの書き込みを使う（ディスクには書かない）。
 */
export async function tempoOnlyM4a() {
  const { parseFfmpegOutput, buildTags, assemble } = await import('../../../tools/make-fixture.mjs');
  const parsed = parseFfmpegOutput(fs.readFileSync(path.join(FIXTURES, 'fx-128.m4a')));
  const smpb = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'fx-128.truth.json'), 'utf8')).tags.iTunSMPB;
  const { ilst } = buildTags({ grid: { tempo: 128 }, cues: [0], key: '8A', energy: 6 }, [0.25], smpb, parsed.too);
  return assemble(parsed, { dropElst: true, ilst, too: parsed.too }).file;
}
