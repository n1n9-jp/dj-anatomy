// 試作のページ：2デッキを鳴らし、ずれ（ms）とスペクトルを表示する
import { Deck, offsetMs } from './deck.js';
import { createMixer } from './mixer.js';
import { createViz } from './viz.js';
import { FS, clickTrain } from './signals.js';

const $ = (id) => document.getElementById(id);
const DECKS = [{ name: 'A', bpm: 128 }, { name: 'B', bpm: 126 }];
let ctx, decks, mixer, viz;

// デッキごとの操作（速度 ±8%、EQ 3帯域 0〜2倍、チャンネルフェーダー）
for (const [i, d] of DECKS.entries()) {
  const el = document.createElement('div');
  el.className = 'deck';
  el.innerHTML = `<b>デッキ ${d.name}</b>（${d.bpm}BPM）
    <label for="rate${i}">速度 <span class="mono" id="rateLabel${i}">±0.00%</span></label>
    <input type="range" class="seek" id="rate${i}" min="-800" max="800" value="0" aria-label="デッキ${d.name}の速度">
    <div class="eqgrid">${['低', '中', '高'].map((b, k) => `<label for="eq${i}${k}">${b}</label><input type="range" class="seek" id="eq${i}${k}" min="0" max="200" value="100" aria-label="デッキ${d.name}の${b}域">`).join('')}
    <label for="fader${i}">フェーダー</label><input type="range" class="seek" id="fader${i}" min="0" max="100" value="100" aria-label="デッキ${d.name}のフェーダー"></div>`;
  $('decks').append(el);
}

async function setup() {
  if (ctx) return;
  ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
  await ctx.resume();
  decks = [];
  for (const [i, d] of DECKS.entries()) {
    const c = clickTrain(d.bpm, 600);
    const ch = [c.data, c.data.slice()];
    decks.push(await Deck.create(ctx, ch, { beatSec: c.beatSec, firstBeatSec: c.clickCenterSec }));
  }
  mixer = createMixer(ctx, decks.map((d) => d.node), { order: 8 });
  viz = createViz($('viz'), mixer, { A: decks[0], B: decks[1] });
  for (const [i] of DECKS.entries()) {
    $(`rate${i}`).oninput = () => {
      const r = 1 + Number($(`rate${i}`).value) / 10000;
      $(`rateLabel${i}`).textContent = `${r >= 1 ? '＋' : '−'}${Math.abs((r - 1) * 100).toFixed(2)}%`;
      decks[i].setRate(r);
    };
    for (let k = 0; k < 3; k++) $(`eq${i}${k}`).oninput = () => mixer.channels[i].eq.gainNodes[k].gain.setTargetAtTime(Number($(`eq${i}${k}`).value) / 100, ctx.currentTime, 0.01);
    $(`fader${i}`).oninput = () => mixer.channels[i].fader.gain.setTargetAtTime(Number($(`fader${i}`).value) / 100, ctx.currentTime, 0.01);
  }
  $('xf').oninput = () => mixer.setCrossfader(Number($('xf').value) / 1000);
  requestAnimationFrame(frame);
}

function frame() {
  const now = performance.now();
  const ts = ctx.getOutputTimestamp();
  const t = ts.contextTime + (now - ts.performanceTime) / 1000;
  const o = offsetMs(decks[0], decks[1], t);
  $('offsetView').textContent = o === null ? 'A→B —' : `A→B ${o >= 0 ? '+' : ''}${o.toFixed(1)} ms（正＝B が遅い）`;
  viz.draw({ offsetMs: o });
  requestAnimationFrame(frame);
}

$('play').onclick = async () => {
  await setup();
  const t0 = ctx.currentTime + 0.15; // 0.1秒以上先に予約する（K8）
  await decks[0].cue(0, t0);
  await decks[1].cue(0, t0 + Number($('offset').value) / 1000);
};
$('stop').onclick = () => decks && decks.forEach((d) => d.stop());
