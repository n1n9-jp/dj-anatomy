// dist/listen.html（単一HTML）を file:// で開いて、自動で確かめる。
//  - 外への通信がない／ページのエラーがない
//  - ffmpeg で作ったテスト音（440Hzの正弦波、mp3 と m4a）を読み込める
//  - 3つの聴き方 × 2つの設定で、出力が無音でなく、音程が期待どおり（キーロックあり＝元のまま、なし＝速度の比）
//  - 速度・位置を変えると鳴らし直す
//  - PC幅・スマートフォン幅のスクリーンショットを docs/spikes/img/ に保存
// 曲ファイルは使わない。使い方：npm run build && npm run check
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = path.resolve(here, '../dist/listen.html');
const imgDir = path.resolve(here, '../../../docs/spikes/img');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'listen-check-'));
const mp3 = path.join(tmp, 'test440.mp3');
const m4a = path.join(tmp, 'test440.m4a');
// 440Hz の正弦波（ステレオ、12秒、ピークは約0.5）。曲ではなく、確認用に生成したもの
const src = ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=12:sample_rate=44100', '-af', 'volume=6', '-ac', '2'];
execFileSync('ffmpeg', [...src, '-c:a', 'libmp3lame', '-b:a', '128k', mp3]);
let haveM4a = true;
try { execFileSync('ffmpeg', [...src, '-c:a', 'aac', '-b:a', '128k', m4a]); } catch { haveM4a = false; }

const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`${pass ? 'OK  ' : 'FAIL'} ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  // 自動再生を許すフラグは付けない（利用者の操作のあとに AudioContext を始める作りで鳴ることも確かめる）
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1100, height: 900 });
const requests = [];
const errors = [];
page.on('request', (r) => requests.push(r.url()));
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

await page.goto(pathToFileURL(html).href + '?test', { waitUntil: 'load' });
ok('単一HTMLが file:// で開ける', (await page.title()).includes('聴き比べ'));
const ctxBefore = await page.evaluate(() => !!window.__listen);
ok('曲を選ぶ前は AudioContext を作っていない', ctxBefore === false);
fs.mkdirSync(imgDir, { recursive: true });
await page.screenshot({ path: path.join(imgDir, 'listen-pc-initial.png') });

// ---- 読み込み
const loadFile = async (file) => {
  const input = await page.$('#file');
  await input.uploadFile(file);
  await page.waitForFunction(() => /読み込みました|読み込めませんでした/.test(document.getElementById('fileState').textContent), { timeout: 20000 });
  return page.$eval('#fileState', (e) => e.textContent);
};
const st = await loadFile(mp3);
ok('mp3 を読み込める', st.includes('読み込みました'), st);
ok('読み込み後に位置スライダーが使える', await page.$eval('#seek', (e) => !e.disabled && Number(e.max) > 10));

const setSeek = (v) => page.$eval('#seek', (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
const choose = (name, value) => page.click(`input[name="${name}"][value="${value}"] + span`);

// ---- 3つの聴き方 × 2つの設定
await choose('rate', '1.08');
await setSeek(1.0);
const measure = async () => {
  await sleep(1300); // 鳴り始め（予約0.15秒）と処理の立ち上がりを待つ
  await page.evaluate(() => window.__listen.resetMeter());
  await sleep(900);
  return page.evaluate(() => ({ ...window.__listen.meter(), hz: window.__listen.dominantHz(), info: window.__listen.info() }));
};
const expectHz = { orig: 440, on: 440, off: 440 * 1.08 };
for (const preset of ['default', 'cheaper']) {
  await choose('preset', preset);
  for (const mode of ['orig', 'on', 'off']) {
    await choose('mode', mode);
    if (!(await page.$eval('#playState', (e) => e.textContent.startsWith('再生中')))) await page.click('#play'); // 鳴らしていなければ鳴らす
    const m = await measure();
    const label = `${preset} / ${mode}`;
    ok(`音が出る（${label}）`, m.peak > 0.2 && m.rms > 0.1, `peak=${m.peak.toFixed(3)} rms=${m.rms.toFixed(3)}`);
    const want = expectHz[mode];
    ok(`音程が期待どおり（${label}）`, Math.abs(m.hz - want) < 3, `測定 ${m.hz.toFixed(1)}Hz / 期待 ${want.toFixed(1)}Hz`);
    ok(`設定が反映された（${label}）`, mode === 'orig' || m.info.appliedPreset === preset, `appliedPreset=${m.info.appliedPreset}`);
  }
}
const lat = await page.evaluate(() => window.__listen.latency());
ok('cheaper に切り替わっている（latency 0.14秒）', Math.abs(lat - 0.14) < 0.005, `latency=${lat}`);
await choose('preset', 'default');
await choose('mode', 'on');
await sleep(1500);
const lat2 = await page.evaluate(() => window.__listen.latency());
ok('既定に戻せる（latency 0.12秒）', Math.abs(lat2 - 0.12) < 0.005, `latency=${lat2}`);

// ---- 鳴らし直し
await choose('rate', '0.92');
await sleep(300);
let info = await page.evaluate(() => window.__listen.info());
ok('速度を変えると鳴らし直す', info.cur && info.cur.rate === 0.92 && info.cur.start === 1, JSON.stringify(info.cur));
await setSeek(5.5);
await sleep(300);
info = await page.evaluate(() => window.__listen.info());
ok('位置を動かして手を離すと、その位置から鳴らし直す', info.cur && info.cur.start === 5.5, JSON.stringify(info.cur));
const m2 = await measure();
ok('0.92倍・キーロックありでも音程は440Hz付近', Math.abs(m2.hz - 440) < 3 && m2.peak > 0.2, `測定 ${m2.hz.toFixed(1)}Hz`);
await choose('mode', 'off');
const m3 = await measure();
ok('0.92倍・キーロックなしで音程が 440×0.92 付近', Math.abs(m3.hz - 440 * 0.92) < 3, `測定 ${m3.hz.toFixed(1)}Hz / 期待 ${(440 * 0.92).toFixed(1)}Hz`);

// ---- スクリーンショット（PC幅、再生中）
await choose('rate', '1.08');
await choose('mode', 'on');
await setSeek(4.0);
await sleep(800);
await page.screenshot({ path: path.join(imgDir, 'listen-pc.png'), fullPage: true });

// ---- 止める
await page.click('#stop');
await sleep(700);
await page.evaluate(() => window.__listen.resetMeter());
await sleep(500);
const mStop = await page.evaluate(() => window.__listen.meter());
ok('止めると無音になる', mStop.peak < 0.01, `peak=${mStop.peak.toFixed(4)}`);

// ---- m4a
if (haveM4a) {
  const s = await loadFile(m4a);
  ok('m4a を読み込める', s.includes('読み込みました'), s);
  if (s.includes('読み込みました')) {
    await choose('mode', 'on');
    await page.click('#play');
    const m = await measure();
    ok('m4a で音が出る', m.peak > 0.2, `peak=${m.peak.toFixed(3)}`);
  }
} else ok('m4a を作れた（ffmpeg の aac）', false);

// ---- スマートフォン幅
const phone = await browser.newPage();
await phone.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
phone.on('pageerror', (e) => errors.push('phone: ' + e.message));
await phone.goto(pathToFileURL(html).href + '?test');
await (await phone.$('#file')).uploadFile(mp3);
await phone.waitForFunction(() => /読み込みました/.test(document.getElementById('fileState').textContent), { timeout: 20000 });
await phone.$eval('#seek', (e) => { e.value = 3.7; e.dispatchEvent(new Event('input', { bubbles: true })); });
await phone.tap('#play');
await sleep(900);
const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
ok('スマートフォン幅で横にはみ出さない', overflow <= 0, `はみ出し ${overflow}px`);
await phone.screenshot({ path: path.join(imgDir, 'listen-phone.png'), fullPage: true });
// つまみの拡大（見た目の確認用）
const box = await phone.$eval('#seek', (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; });
await phone.screenshot({ path: path.join(imgDir, 'listen-slider-zoom.png'), clip: { x: box.x, y: box.y - 6, width: box.w, height: box.h + 36 }, captureBeyondViewport: true });
const thumb = await phone.$eval('#seek', (e) => ({ h: e.getBoundingClientRect().height, cursor: getComputedStyle(e).cursor }));
ok('スライダーの高さが28px以上', thumb.h >= 28, `高さ ${thumb.h}px、cursor=${thumb.cursor}`);

// ---- 通信と例外
const external = requests.filter((u) => !/^(file:|blob:|data:)/.test(u));
ok('外への通信がない', external.length === 0, external.join(' '));
ok('ページのエラーがない', errors.length === 0, errors.join(' | '));

await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} 件 OK`);
process.exit(failed.length ? 1 : 0);
