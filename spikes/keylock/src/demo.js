import { Deck } from './deck.js';
import { FS } from './signals.js';
import { SOURCES, loadSource } from './sources.js';
import { mapPosition } from './harness.js';

const $ = (id) => document.getElementById(id);
const sel = $('src');
for (const [k, v] of Object.entries(SOURCES)) sel.add(new Option(v.label, k));
sel.add(new Option('手元のファイル…', 'file'));
sel.value = 'clicks';

let ctx, deck, segments = [], bpm = 128, loadedKey = null;

async function ensureDeck() {
  if (!ctx) ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  const key = sel.value;
  if (deck && loadedKey === key) return;
  if (deck) { deck.stop(); deck.node.disconnect(); }
  let file;
  if (key === 'file') {
    file = $('file').files[0];
    if (!file) { $('file').click(); throw new Error('ファイルを選んでください'); }
  }
  const buf = await loadSource(ctx, key, file);
  deck = await Deck.create(ctx, buf, { channels: 2 });
  deck.connect(ctx.destination);
  deck.rate = currentRate();
  deck.keylock = $('keylock').checked;
  segments = [];
  bpm = SOURCES[key]?.bpm || 120;
  loadedKey = key;
}
const currentRate = () => 1 + Number($('rate').value) / 10000;
const log = (p) => p.then((s) => { segments.push(s); return s; });

$('file').onchange = () => { loadedKey = null; };
sel.onchange = () => { if (sel.value === 'file') $('file').click(); };
$('play').onclick = async () => { await ensureDeck(); log(deck.cue(mapPosition(segments, ctx.currentTime) ?? 0)); };
$('stop').onclick = () => deck && log(deck.stop());
$('cue').onclick = async () => {
  await ensureDeck();
  const beat = Number($('beat').value);
  log(deck.cue((beat * 60) / bpm, ctx.currentTime + 0.15));
};
function applyRate() {
  const r = currentRate();
  $('rateLabel').textContent = `${r >= 1 ? '＋' : '−'}${Math.abs((r - 1) * 100).toFixed(2)}%`;
  if (deck) { if (deck.playing) log(deck.setRate(r)); else deck.rate = r; }
}
$('rate').oninput = applyRate;
$('zero').onclick = () => { $('rate').value = 0; applyRate(); };
$('minus').onclick = () => { $('rate').value = Number($('rate').value) - 1; applyRate(); };
$('plus').onclick = () => { $('rate').value = Number($('rate').value) + 1; applyRate(); };
$('keylock').onchange = () => { if (deck) { if (deck.playing) log(deck.setKeylock($('keylock').checked)); else deck.keylock = $('keylock').checked; } };

function tick() {
  if (ctx && deck) {
    const p = mapPosition(segments, ctx.currentTime);
    $('pos').textContent = p === null ? '停止中' : `入力 ${p.toFixed(3)} 秒　拍 ${((p * bpm) / 60).toFixed(2)}　速度 ${deck.rate.toFixed(4)}　キーロック ${deck.keylock ? 'オン' : 'オフ'}`;
  }
  requestAnimationFrame(tick);
}
tick();
