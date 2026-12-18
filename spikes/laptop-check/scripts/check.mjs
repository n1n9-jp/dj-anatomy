// dist/laptop-check.html（単一HTML）を file:// で開いて、自動で確かめる。
//  1) PC幅：1分モードを30秒に縮めて（?test&dur=30）実際に動かし、エラー0・外への通信なし・結果の文字列が出ることを確かめる。
//     音が出ていること（AnalyserNode のピーク）、ループの継ぎ目をまたいでも鳴り続けること、音切れが数えられることも見る。
//  2) わざと負荷をかけて（?test&dur=12&stress）、音切れが数えられることを確かめる（陽性対照）。
//  3) スマートフォン幅：横にはみ出さないこと、スライダーの寸法を確かめ、スクリーンショットを撮る。
// 使い方：npm run build && npm run check（結果は標準出力。スクリーンショットは screenshots/ に保存）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(here, '../dist/laptop-check.html');
const shots = path.resolve(here, '../screenshots');
fs.mkdirSync(shots, { recursive: true });
const url = (q) => pathToFileURL(html).href + q;

const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox'], // 自動再生を許すフラグは付けない（クリックのあとに AudioContext を作る作りで鳴ることも確かめる）
});
const requests = [];
const errors = [];
const expectedStress = [];
const watch = (page, tag) => {
  page.on('request', (r) => requests.push(r.url()));
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // わざと負荷をかけたページでは、ブラウザ自身が「音声デバイス／レンダラーのエラー」を console に出す。想定内なので別に数える
    if (tag === 'stress' && /AudioContext encountered an error/.test(m.text())) expectedStress.push(m.text());
    else errors.push(`${tag} console: ${m.text()}`);
  });
};
const field = (text, label) => (text.split('\n').find((l) => l.startsWith(label)) || '');
const waitDone = (page, ms) => page.waitForFunction(() => window.__lcDone === true, { timeout: ms, polling: 500 });

/* ---------- 1) PC幅・30秒 ---------- */
const pc = await browser.newPage();
await pc.setViewport({ width: 1100, height: 900 });
watch(pc, 'pc');
await pc.goto(url('?test&dur=30'), { waitUntil: 'load' });
ok('単一HTMLが file:// で開ける', (await pc.title()).includes('負荷確認'));
ok('AudioContext は開始を押すまで作らない（開始前は __lc がない）', await pc.evaluate(() => !window.__lc));
ok('「1分」が選ばれていて、予定は 0:30 に縮んでいる', await pc.evaluate(() => document.querySelector('input[name="len"]:checked').value === '1' && document.getElementById('planned').textContent === '0:30'));
const vol0 = await pc.$eval('#vol', (e) => ({ v: e.value, h: e.getBoundingClientRect().height, cursor: getComputedStyle(e).cursor }));
ok('音量スライダーの初期値は控えめ（30%）で、高さ28px以上・ew-resize', vol0.v === '30' && vol0.h >= 28 && vol0.cursor === 'ew-resize', JSON.stringify(vol0));
await pc.screenshot({ path: path.join(shots, 'pc-initial.png'), fullPage: true });

const t0 = Date.now();
await pc.click('#start');
await pc.waitForFunction(() => !!window.__lc, { timeout: 30000 });
const startupSec = (Date.now() - t0) / 1000;
await sleep(9000);
let live = await pc.evaluate(() => ({ el: document.getElementById('elapsed').textContent, under: document.getElementById('lvUnder').textContent, fps: document.getElementById('lvFps').textContent, status: document.getElementById('status').textContent, startDis: document.getElementById('start').disabled, stopDis: document.getElementById('stop').disabled, peaks: window.__lc.peaks() }));
ok('測定中に途中経過が出る', live.el !== '0:00' && live.under !== '—' && live.fps !== '—', JSON.stringify({ el: live.el, under: live.under, fps: live.fps }));
ok('測定中は「開始」が押せず「止める」が押せる', live.startDis && !live.stopDis);
ok('音が出ている（A・Bの AnalyserNode のピーク）', live.peaks.every((p) => p > 0.02), live.peaks.map((p) => p.toFixed(3)).join(' / '));
// （測定中のスクリーンショットは音切れの原因になるので、30秒の測定では撮らない。下の「止める」の確認のときに撮る）
await sleep(8000); // 開始から約20秒。ループ（約15秒）の継ぎ目をまたいだあと
live = await pc.evaluate(() => ({ peaks: window.__lc.peaks(), el: document.getElementById('elapsed').textContent }));
ok('ループの継ぎ目（約15秒）をまたいでも鳴り続ける', live.peaks.every((p) => p > 0.02), `${live.el} ${live.peaks.map((p) => p.toFixed(3)).join(' / ')}`);
await waitDone(pc, 60000);
const text = await pc.$eval('#result', (e) => e.value);
console.log('\n--- 結果の文字列（PC幅・30秒）---\n' + text + '\n---\n');
ok('準備（音の合成〜再生開始）にかかった時間', startupSec < 20, `${startupSec.toFixed(1)}秒`);
ok('結果の文字列が出る', text.length > 300 && text.startsWith('dj-anatomy 負荷確認（E4）'));
ok('「完走」と書かれている', /結果：完走（30秒、試験用に短縮）/.test(text), field(text, '結果'));
const under = text.match(/^音切れ：(\d+)回（合計 ([\d.]+)秒。開始から3秒の助走を除く）/m);
ok('音切れが数えられている（取れない、ではない）', !!under, field(text, '音切れ'));
ok('音切れ0回（この環境：ヘッドレス Chrome・2コア）', under && Number(under[1]) === 0, field(text, '音切れ'));
for (const label of ['rAFの間隔', '1フレームの描画', 'メモリ（JSヒープ）', '遅延：開始時', '所要時間', 'CPUのコア数', 'ブラウザ：', 'userAgent：', '条件：']) ok(`文字列に「${label}」がある`, !!field(text, label), field(text, label).slice(0, 110));
const intervals = text.match(/rAFの間隔：平均 ([\d.]+)ms／最大 ([\d.]+)ms／16\.7ms超 ([\d.]+)%/);
ok('rAF間隔の平均が60fps前後（15〜18ms）', intervals && Number(intervals[1]) > 15 && Number(intervals[1]) < 18, intervals?.[0]);
ok('所要時間が30秒前後', (() => { const m = text.match(/所要時間：([\d.]+)秒/); return m && Math.abs(Number(m[1]) - 30) < 3; })(), field(text, '所要時間').slice(0, 60));
const done = await pc.evaluate(() => ({ copy: !document.getElementById('copy').disabled, start: !document.getElementById('start').disabled, bar: document.getElementById('barFill').style.width, status: document.getElementById('status').textContent }));
ok('終了後に「コピー」が押せて、「開始」も押せる（もう一度できる）', done.copy && done.start && done.bar === '100%', JSON.stringify(done));
await pc.click('#copy');
await sleep(300);
const cs = await pc.$eval('#copyState', (e) => e.textContent);
ok('結果の欄に全文が収まっている（スクロールなし）', await pc.$eval('#result', (e) => e.scrollHeight <= e.clientHeight + 1));
ok('コピーのボタンが動く（コピーしたと表示される）', /コピーしました/.test(cs), cs);
await pc.screenshot({ path: path.join(shots, 'pc-done.png'), fullPage: true });

/* 同じページで、もう一度動かせる（10秒）。「止める」も確かめる */
await pc.evaluate(() => { window.__lcDone = false; });
await pc.click('#start');
await pc.waitForFunction(() => !!window.__lc && !document.getElementById('stop').disabled, { timeout: 30000 });
await sleep(3500);
await pc.screenshot({ path: path.join(shots, 'pc-running.png'), fullPage: true });
await pc.click('#stop');
await waitDone(pc, 20000);
const text2 = await pc.$eval('#result', (e) => e.value);
ok('「止める」で、途中までの結果が出る', /結果：途中で止めた/.test(text2) && /^音切れ/m.test(text2), field(text2, '結果'));

/* ---------- 2) わざと負荷をかける ---------- */
const sp = await browser.newPage();
await sp.setViewport({ width: 1100, height: 900 });
watch(sp, 'stress');
await sp.goto(url('?test&dur=12&stress'), { waitUntil: 'load' });
await sp.click('#start');
await waitDone(sp, 60000);
const textS = await sp.$eval('#result', (e) => e.value);
console.log('\n--- 結果の文字列（負荷テスト・12秒）---\n' + textS.split('\n').slice(0, 5).join('\n') + '\n---\n');
const underS = textS.match(/^音切れ：(\d+)回（合計 ([\d.]+)秒/m);
ok('わざと負荷をかけると、音切れが数えられる（1回以上）', underS && Number(underS[1]) >= 1, field(textS, '音切れ'));
ok('負荷テストだと結果の1行目に書かれる', /試験用の負荷あり/.test(textS.split('\n')[0]));
await sp.close();

/* ---------- 3) スマートフォン幅 ---------- */
const ph = await browser.newPage();
await ph.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
watch(ph, 'phone');
await ph.goto(url('?test&dur=10'), { waitUntil: 'load' });
await ph.screenshot({ path: path.join(shots, 'phone-initial.png'), fullPage: true });
await ph.tap('#start');
await ph.waitForFunction(() => !!window.__lc, { timeout: 30000 });
await sleep(5000);
await ph.screenshot({ path: path.join(shots, 'phone-running.png'), fullPage: true });
await waitDone(ph, 30000);
const overflow = await ph.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok('スマートフォン幅で横にはみ出さない', overflow <= 0, `はみ出し ${overflow}px`);
await ph.screenshot({ path: path.join(shots, 'phone-done.png'), fullPage: true });
const box = await ph.$eval('#vol', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; });
await ph.screenshot({ path: path.join(shots, 'slider-zoom.png'), clip: { x: box.x, y: box.y - 8, width: box.w, height: box.h + 16 }, captureBeyondViewport: true });
const tapSizes = await ph.evaluate(() => ['start', 'stop', 'copy'].map((id) => document.getElementById(id).getBoundingClientRect().height));
ok('ボタンが押しやすい高さ（44px以上）', tapSizes.every((h) => h >= 44), tapSizes.join(', '));

/* ---------- 通信と例外 ---------- */
const external = requests.filter((u) => !/^(file:|blob:|data:)/.test(u));
ok('外への通信がない', external.length === 0, external.join(' '));
ok('ページのエラーが0（負荷テストでブラウザが出す「AudioContext encountered an error」は除く）', errors.length === 0, errors.join(' | ') + (expectedStress.length ? `（除いたもの：負荷テストの ${expectedStress.length} 件）` : ''));

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} 件 OK`);
process.exit(failed.length ? 1 : 0);
