// demo.html と listen.html を開いてボタンを押し、ページのエラーが出ないか、位置の表示が進むかを確かめる（スクリーンショットは /tmp に保存。音そのものは確かめない）
import { createServer } from 'vite';
import puppeteer from 'puppeteer-core';
const root = new URL('..', import.meta.url).pathname;
const server = await createServer({ root, server: { port: 5197, hmr: false, watch: null }, logLevel: 'warn' });
await server.listen();
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function open(path) {
  const page = await browser.newPage();
  await page.setViewport({ width: 820, height: 760 });
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  await page.goto(`http://localhost:5197/${path}`);
  return page;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const demo = await open('demo.html');
await demo.click('#play');
await sleep(1500);
const p1 = await demo.$eval('#pos', (e) => e.textContent);
await demo.$eval('#rate', (e) => { e.value = 800; e.dispatchEvent(new Event('input')); });
await demo.click('#keylock');
await sleep(1000);
const p2 = await demo.$eval('#pos', (e) => e.textContent);
await demo.click('#cue');
await sleep(700);
const p3 = await demo.$eval('#pos', (e) => e.textContent);
await demo.screenshot({ path: '/tmp/keylock-demo.png' });
console.log('demo:', p1, '|', p2, '|', p3);

const listen = await open('listen.html');
const buttons = await listen.$$('#grid button');
for (const b of buttons) { await b.click(); await sleep(400); }
const st = await listen.$eval('#status', (e) => e.textContent);
await listen.screenshot({ path: '/tmp/keylock-listen.png' });
console.log('listen:', buttons.length, 'buttons, last status:', st);
console.log('errors:', errors.length ? errors : 'なし');
await browser.close();
await server.close();
