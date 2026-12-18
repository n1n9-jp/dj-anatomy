import { Deck } from './deck.js';
import { FS } from './signals.js';
import { SOURCES, loadSource } from './sources.js';

const $ = (id) => document.getElementById(id);
const sel = $('src');
for (const k of ['drums', 'voice', 'clicks', 'sine']) sel.add(new Option(SOURCES[k].label, k));
sel.add(new Option('手元のファイル', 'file'));

let ctx, buf, deck, src, loadedKey = null;

async function prepare() {
  if (!ctx) ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  const key = sel.value === 'file' ? 'file:' + ($('file').files[0]?.name || '') : sel.value;
  if (loadedKey === key) return;
  stopAll();
  if (deck) deck.node.disconnect();
  if (sel.value === 'file' && !$('file').files[0]) throw new Error('ファイルを選んでください');
  $('status').textContent = '読み込み中…';
  buf = await loadSource(ctx, sel.value, $('file').files[0]);
  deck = await Deck.create(ctx, buf, { channels: 2 });
  deck.connect(ctx.destination);
  loadedKey = key;
}
function stopAll() {
  if (src) { src.stop(); src = null; }
  if (deck && deck.playing) deck.stop();
  document.querySelectorAll('#grid button').forEach((b) => b.classList.remove('on'));
}
async function play(kind, rate, btn) {
  try { await prepare(); } catch (e) { $('status').textContent = e.message; return; }
  stopAll();
  const start = Number($('start').value) || 0;
  if (kind === 'orig') {
    // 比較の基準：AudioBufferSourceNode で、速度を変えずにそのまま
    src = new AudioBufferSourceNode(ctx, { buffer: buf });
    src.connect(ctx.destination);
    src.start(ctx.currentTime + deck.latencySec, start);
  } else {
    deck.rate = rate;
    deck.keylock = kind === 'on';
    deck.cue(start, ctx.currentTime + deck.latencySec);
  }
  btn.classList.add('on');
  $('status').textContent = kind === 'orig' ? '元の音（処理なし）' : `signalsmith-stretch　速度 ${rate}　キーロック ${kind === 'on' ? 'オン' : 'オフ'}`;
}
const rows = [
  ['元の音', 'orig', [null, 1, null]],
  ['キーロック オン', 'on', [0.92, 1, 1.08]],
  ['キーロック オフ', 'off', [0.92, 1, 1.08]],
];
for (const [label, kind, rates] of rows) {
  const head = document.createElement('div');
  head.textContent = label;
  $('grid').append(head);
  for (const r of rates) {
    const cell = document.createElement('div');
    if (r !== null) {
      const b = document.createElement('button');
      b.textContent = kind === 'orig' ? '再生' : `${r}倍`;
      b.onclick = () => play(kind, r, b);
      cell.append(b);
    }
    $('grid').append(cell);
  }
}
$('stop').onclick = stopAll;
sel.onchange = () => { loadedKey = null; };
$('file').onchange = () => { sel.value = 'file'; loadedKey = null; };
