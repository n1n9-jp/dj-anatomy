// K7 聴き比べ：自分の曲を、元の音／キーロックあり／キーロックなしで、同じ位置から鳴らし比べる
import './style.css';
import SignalsmithStretch from 'signalsmith-stretch';

// file:// で開いたページ（オリジンが null）は、Blob URL の worklet を読み込めない（Chrome で確認）。
// signalsmith-stretch が worklet のコードを Blob にして読み込む部分だけを、data: URL に置き換える。
// http(s) で開いたときは、何も変えない。
if (location.protocol === 'file:' || location.origin === 'null') {
  const RealBlob = window.Blob;
  const made = new WeakMap();
  window.Blob = class extends RealBlob {
    constructor(parts, opts) { super(parts, opts); made.set(this, { parts, type: opts?.type || '' }); }
  };
  const realCreate = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (obj) => {
    const m = made.get(obj);
    if (m && /javascript/.test(m.type)) return 'data:text/javascript;charset=utf-8,' + encodeURIComponent(m.parts.join(''));
    return realCreate(obj);
  };
}

const $ = (id) => document.getElementById(id);
const TEST = new URLSearchParams(location.search).has('test'); // 自動確認用の計測フック（?test）
const LEAD = 0.15; // 鳴らし始めの予約（秒）。0.1秒以上先にすると頭が欠けない（K8）

let ctx = null;      // AudioContext。利用者の操作（曲の選択・ボタン）のあとに作る
let master = null;   // 出力の前の GainNode
let buf = null;      // 読み込んだ曲（AudioBuffer）
let node = null;     // signalsmith-stretch のノード
let appliedPreset = 'default';
let src = null;      // 「元の音」用の AudioBufferSourceNode
let stretchOn = false;
let cur = null;      // 鳴らしている状態 { mode, rate, start, t0 }
let token = 0;       // 鳴らし直しの世代（古い非同期処理を捨てる）
let loadToken = 0;
let raf = 0;

const val = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
const fmt = (s) => {
  s = Math.max(0, s);
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};
const fmtT = (s) => `${fmt(s)}.${Math.floor((Math.max(0, s) % 1) * 10)}`;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
  } catch {
    ctx = new AudioContext({ latencyHint: 'interactive' });
  }
  master = ctx.createGain();
  master.connect(ctx.destination);
  if (TEST) setupMeter();
  return ctx;
}

/* ---------- 読み込み ---------- */
$('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const my = ++loadToken;
  let step = '音声の準備';
  const c = ensureCtx();
  c.resume();
  halt();
  setLoaded(false);
  $('fileState').textContent = `読み込み中… ${file.name}`;
  try {
    step = 'ファイルの読み込み';
    const arr = await file.arrayBuffer();
    step = '曲のデコード';
    const decoded = await c.decodeAudioData(arr);
    if (my !== loadToken) return;
    if (node) {
      const old = node;
      node = null;
      old.dropBuffers().catch(() => {});
      old.disconnect();
    }
    step = 'キーロック処理の起動';
    const n = await SignalsmithStretch(c, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    const chans = [0, 1].map((i) => decoded.getChannelData(i % decoded.numberOfChannels).slice());
    await n.addBuffers(chans, chans.map((a) => a.buffer));
    if (my !== loadToken) { n.disconnect(); return; }
    n.connect(master);
    node = n;
    appliedPreset = 'default';
    buf = decoded;
    $('seek').max = Math.max(0, Math.floor((decoded.duration - 1) * 10) / 10);
    $('seek').value = 0;
    $('durLabel').textContent = fmt(decoded.duration);
    updateSeekLabel();
    $('fileState').textContent = `${file.name}（${fmt(decoded.duration)}、${decoded.numberOfChannels === 1 ? 'モノラル' : 'ステレオ'}）を読み込みました。`;
    setLoaded(true);
  } catch (err) {
    if (my !== loadToken) return;
    buf = null;
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'その他';
    $('fileState').textContent = `読み込めませんでした（${file.name}）。止まった段階：${step}／${err?.name || ''}: ${err?.message || err}／ブラウザ：${browser}、ページの開き方：${location.protocol}`;
    console.error(err);
  }
});

function setLoaded(on) {
  $('seek').disabled = !on;
  $('play').disabled = !on;
  $('stop').disabled = true;
  if (!on) { buf = null; $('seek').max = 0; $('seek').value = 0; $('durLabel').textContent = '0:00'; updateSeekLabel(); }
}

/* ---------- 鳴らす ---------- */
// 止めるとき・鳴らし直すときの「ぷつっ」を避けるため、出力を数msで絞ってから切る
const FADE = 0.02;
function halt() {
  token++;
  if (ctx && master) {
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(0, now + FADE);
    if (src) { src.onended = null; try { src.stop(now + FADE + 0.01); } catch {} const s = src; setTimeout(() => s.disconnect(), 100); src = null; }
    if (node && stretchOn) node.schedule({ active: false, output: now + FADE + 0.01 });
  }
  stretchOn = false;
  cur = null;
  cancelAnimationFrame(raf);
  renderState();
}

// 新しい音が始まる直前に出力を戻す
function fadeIn(when) {
  master.gain.setValueAtTime(0, Math.max(ctx.currentTime, when - 0.01));
  master.gain.linearRampToValueAtTime(1, when);
}

async function start() {
  if (!buf || !ctx) return;
  ctx.resume(); // 利用者の操作の中で呼ぶ（iPhone でも鳴るように）
  halt();
  const my = token;
  const mode = val('mode');
  const rate = Number(val('rate'));
  const preset = val('preset');
  const startSec = Number($('seek').value);
  try {
    if (mode === 'orig') {
      const when = ctx.currentTime + LEAD;
      const s = new AudioBufferSourceNode(ctx, { buffer: buf });
      s.connect(master);
      s.start(when, startSec);
      fadeIn(when);
      s.onended = () => { if (src === s) halt(); };
      src = s;
      cur = { mode, rate: 1, start: startSec, t0: when, preset };
    } else {
      if (appliedPreset !== preset) {
        await node.configure({ blockMs: 0, preset });
        appliedPreset = preset;
        if (my !== token) return;
      }
      const when = ctx.currentTime + LEAD;
      node.schedule({
        active: true, input: startSec, rate,
        semitones: mode === 'on' ? 0 : 12 * Math.log2(rate),
        output: when,
      });
      fadeIn(when);
      stretchOn = true;
      cur = { mode, rate, start: startSec, t0: when, preset };
    }
  } catch (err) {
    console.error(err);
    $('playState').textContent = `鳴らせませんでした：${err.message}`;
    return;
  }
  $('stop').disabled = false;
  $('play').textContent = '▶ 同じ位置から鳴らし直す';
  renderState();
  tick();
}

function tick() {
  if (!cur) return;
  const pos = cur.start + cur.rate * Math.max(0, ctx.currentTime - cur.t0);
  if (pos >= buf.duration) { halt(); return; }
  renderState(pos);
  raf = requestAnimationFrame(tick);
}

const MODE_NAME = { orig: '元の音（1.00倍）', on: 'キーロックあり', off: 'キーロックなし' };
function renderState(pos) {
  const playing = !!cur;
  if (!playing) {
    $('playState').textContent = '停止中';
    $('stop').disabled = true;
    $('play').textContent = '▶ この位置から鳴らす';
    return;
  }
  const parts = [MODE_NAME[cur.mode]];
  if (cur.mode !== 'orig') parts.push(`${cur.rate.toFixed(2)}倍`, cur.preset === 'cheaper' ? "preset:'cheaper'" : '既定');
  $('playState').textContent = `再生中　${parts.join('　')}　${fmtT(pos ?? cur.start)}`;
}

/* ---------- 位置スライダー ---------- */
function updateSeekLabel() { $('seekLabel').textContent = fmtT(Number($('seek').value)); }
$('seek').addEventListener('input', updateSeekLabel);
$('seek').addEventListener('change', () => { updateSeekLabel(); if (cur) start(); });

/* ---------- 選択肢 ---------- */
function semitoneNote() {
  const mode = val('mode');
  const rate = Number(val('rate'));
  const st = 12 * Math.log2(rate);
  const sign = st > 0 ? '+' : st < 0 ? '−' : '±';
  if (mode === 'orig') return '元の音は処理を通さず、そのまま鳴らします。速度と設定は関係しません。';
  if (mode === 'on') return `テンポは ${rate.toFixed(2)}倍、音程は元のままです。`;
  return rate === 1 ? '1.00倍なので、音程は変わりません。' : `テンポは ${rate.toFixed(2)}倍、音程は ${sign}${Math.abs(st).toFixed(2)}半音変わります（レコードの回転数を変えたときと同じ）。`;
}
function refreshOptions() {
  const orig = val('mode') === 'orig';
  $('rateGroup').disabled = orig;
  $('presetGroup').disabled = orig;
  $('modeNote').textContent = semitoneNote();
}
document.querySelectorAll('input[name="rate"],input[name="mode"],input[name="preset"]').forEach((el) =>
  el.addEventListener('change', () => { refreshOptions(); if (cur) start(); }));
refreshOptions();

$('play').addEventListener('click', start);
$('stop').addEventListener('click', halt);

/* ---------- 自動確認用（?test のときだけ） ---------- */
function setupMeter() {
  const fa = ctx.createAnalyser(); // 周波数用（長い窓）
  fa.fftSize = 32768;
  fa.smoothingTimeConstant = 0;
  const ta = ctx.createAnalyser(); // 時間波形用（短い窓。最新の2048サンプルを読む）
  ta.fftSize = 2048;
  master.connect(fa);
  master.connect(ta);
  const an = fa;
  const td = new Float32Array(2048);
  const m = { peak: 0, sumSq: 0, n: 0 };
  setInterval(() => {
    ta.getFloatTimeDomainData(td);
    for (let i = 0; i < td.length; i++) {
      const v = td[i];
      if (Math.abs(v) > m.peak) m.peak = Math.abs(v);
      m.sumSq += v * v;
    }
    m.n += td.length;
  }, 20);
  window.__listen = {
    resetMeter() { m.peak = 0; m.sumSq = 0; m.n = 0; },
    meter() { return { peak: m.peak, rms: Math.sqrt(m.sumSq / Math.max(1, m.n)) }; },
    dominantHz() {
      const f = new Float32Array(an.frequencyBinCount);
      an.getFloatFrequencyData(f);
      let k = 1;
      for (let i = 2; i < f.length; i++) if (f[i] > f[k]) k = i;
      const a = f[k - 1], b = f[k], c = f[k + 1];
      const d = 0.5 * (a - c) / (a - 2 * b + c);
      return (k + d) * ctx.sampleRate / an.fftSize;
    },
    info() { return { sampleRate: ctx.sampleRate, state: ctx.state, cur, appliedPreset, stretchOn }; },
    latency: () => node.latency(),
  };
}
