// E4 ノートPCでの負荷確認：2デッキ（signalsmith-stretch）＋アイソレーターLR8のEQ＋フェーダー＋AnalyserNode＋Canvas描画を
// 1分／10分動かし、音切れ・描画の間隔・メモリなどを1つの文字列にまとめる。構成は spikes/latency の E4（e4realtime）と同じ。
import './style.css';
import { Deck, offsetMs } from './deck.js';
import { createMixer } from './mixer.js';
import { createViz } from './viz.js';
import { makeTracks } from './synth.js';

// file:// で開いたページ（オリジンが null）は、Blob URL の worklet を読み込めない（Chrome で確認）。
// signalsmith-stretch が worklet のコードを Blob にして読み込む部分だけを、data: URL に置き換える（spikes/listen と同じ）。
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const f1 = (v) => v.toFixed(1);
const f2 = (v) => v.toFixed(2);
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const VERSION = 1;
const Q = new URLSearchParams(location.search);
const TEST = Q.has('test');                                        // 自動確認用（?test）：短縮と計測フックを許す
const SHORT_SEC = TEST && Q.has('dur') ? Number(Q.get('dur')) : 0; // ?test&dur=30：「1分」を30秒に縮める
const STRESS_MS = Q.has('stress') ? Number(Q.get('stress')) || 4 : 0; // ?stress：音声スレッドに毎量子この ms の空回りを足す（音切れが数えられることの確認用）
const MB = 1024 * 1024;
const WARM_SEC = 3; // 開始から数秒は「助走」。最初の1秒ごとの操作のとき、まれに10msほどの音切れが1回出る（下の README）ので、本体の数え方から外し、含めた値も併記する

const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const volGain = () => (Number($('vol').value) / 100) ** 2;

/* ---------- 画面の部品 ---------- */
$('vol').addEventListener('input', () => {
  $('volVal').textContent = `${$('vol').value}%`;
  if (run?.vol) run.vol.gain.setTargetAtTime(volGain(), run.ctx.currentTime, 0.02);
});
const planned = () => (SHORT_SEC && document.querySelector('input[name="len"]:checked').value === '1' ? SHORT_SEC : Number(document.querySelector('input[name="len"]:checked').value) * 60);
function showPlanned() { $('planned').textContent = fmtClock(planned()); }
document.querySelectorAll('input[name="len"]').forEach((el) => el.addEventListener('change', showPlanned));
showPlanned();

function setUi(state) {
  const busy = state === 'preparing' || state === 'running';
  $('start').disabled = busy;
  $('stop').disabled = !busy;
  $('lenGroup').disabled = busy;
}
const setStatus = (t) => { $('status').textContent = t; };

$('start').addEventListener('click', start);
$('stop').addEventListener('click', () => { if (run) run.stopReq = true; });

async function copyResult() {
  const ta = $('result');
  const text = ta.value;
  try {
    await navigator.clipboard.writeText(text);
    $('copyState').textContent = 'コピーしました。チャットに貼ってください。';
    return;
  } catch { /* 下の方法に進む */ }
  ta.focus(); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* */ }
  $('copyState').textContent = ok ? 'コピーしました。チャットに貼ってください。' : 'コピーできませんでした。上の文字列を選んで、手でコピーしてください。';
}
$('copy').addEventListener('click', copyResult);

/* ---------- 測定 ---------- */
let run = null;

const ua = navigator.userAgent;
function browserName() {
  const m = (re) => ua.match(re)?.[1];
  if (/Edg\//.test(ua)) return `Edge ${m(/Edg\/([\d.]+)/)}`;
  if (/OPR\//.test(ua)) return `Opera ${m(/OPR\/([\d.]+)/)}`;
  if (/Firefox\//.test(ua)) return `Firefox ${m(/Firefox\/([\d.]+)/)}`;
  if (/Chrome\//.test(ua)) return `Chrome ${m(/Chrome\/([\d.]+)/)}`;
  if (/Safari\//.test(ua)) return `Safari ${m(/Version\/([\d.]+)/) || ''}`.trim();
  return '不明';
}

async function start() {
  if (run) return;
  // AudioContext は、利用者の操作（この click）の中で、await より前に作る
  let ctx;
  try { ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' }); } catch { ctx = new AudioContext({ latencyHint: 'interactive' }); }
  const R = (run = {
    ctx, planned: planned(), stopReq: false, active: false, step: 'AudioContext の準備',
    startedAt: new Date(), outcome: null, error: null,
    iv: { n: 0, sum: 0, max: 0, o167: 0, o20: 0, o34: 0, list: [] },
    draw: { n: 0, sum: 0, max: 0 }, mem: null, hiddenSec: 0, wake: '使わなかった',
    prepStats: null, startStats: null, finalStats: null, lat0: null, lat1: null, vol: null,
  });
  R.shortened = SHORT_SEC > 0 && R.planned === SHORT_SEC;
  lastIvCount = 0; lastIvSum = 0;
  setUi('preparing');
  $('result').value = '';
  $('copy').disabled = true;
  $('copyState').textContent = '';
  for (const id of ['lvUnder', 'lvFps', 'lvMax', 'lvMem']) $(id).textContent = '—';
  $('elapsed').textContent = '0:00';
  $('barFill').style.width = '0%';
  setStatus('準備中…（音を合成して、デッキを用意しています）');
  try {
    await execute(R);
  } catch (e) {
    R.outcome = 'error';
    R.error = { step: R.step, name: e?.name || '', message: String(e?.message || e) };
    console.error(e);
    await finish(R);
  }
}

async function execute(R) {
  const { ctx } = R;
  await ctx.resume();
  R.step = '音源の合成';
  const songs = await makeTracks(ctx.sampleRate);
  R.step = 'キーロック処理（signalsmith-stretch）の起動';
  const decks = [];
  for (const s of songs) {
    const d = await Deck.create(ctx, s.channels.map((c) => c.slice()), s.grid, { configure: { blockMs: 0, preset: 'cheaper' } });
    decks.push(d);
  }
  R.step = 'ミキサーの組み立て';
  const vol = (R.vol = new GainNode(ctx, { gain: volGain() }));
  vol.connect(ctx.destination);
  const mixer = createMixer(ctx, decks.map((d) => d.node), { order: 8, analyser: true, fftSize: 2048, dest: vol });
  const viz = createViz($('viz'), mixer);
  if (STRESS_MS) {
    R.step = '試験用の負荷の起動';
    const code = `class Spin extends AudioWorkletProcessor { constructor(){super(); this.on=false; this.port.onmessage=(e)=>{this.on=e.data;};}
      process() { if (this.on) { const t = Date.now(); while (Date.now() - t < ${STRESS_MS}) {} } return true; } }
      registerProcessor('spin', Spin);`;
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    R.spin = new AudioWorkletNode(ctx, 'spin');
    R.spin.connect(ctx.destination);
  }
  R.step = '再生の開始';
  const when = ctx.currentTime + 0.15; // 0.1秒以上先に予約すると頭が欠けない（keylock K8）
  await decks[0].play(0, when, 1.01, songs[0].loopSec);
  await decks[1].play(0, when, 0.99, songs[1].loopSec);
  await sleep(300);
  R.prepStats = ctx.playbackStats?.toJSON?.() ?? null; // 準備中の音切れを差し引くための基準（latency の E4 と同じ。再生の開始から300ms後）
  R.lat0 = { base: ctx.baseLatency, out: ctx.outputLatency };
  if (R.spin) R.spin.port.postMessage(true);
  try { R.wakeLock = await navigator.wakeLock?.request('screen'); R.wake = R.wakeLock ? '使った' : '使えない'; } catch { R.wake = '使えない'; }
  const memNow = () => (performance.memory ? performance.memory.usedJSHeapSize : null);
  const m0 = memNow();
  R.mem = m0 === null ? null : { start: m0, end: m0, max: m0 };

  // 描画（requestAnimationFrame ごとに、波形とスペクトルを Canvas に描く）
  R.active = true;
  R.wallStart = performance.now();
  R.audioStart = ctx.currentTime;
  let lastTs = null, skipNext = false;
  const loop = (ts) => {
    if (!R.active) return;
    if (lastTs !== null && !skipNext) {
      const d = ts - lastTs, iv = R.iv;
      iv.n++; iv.sum += d; iv.list.push(d);
      if (d > iv.max) iv.max = d;
      if (d > 16.7) iv.o167++;
      if (d > 20) iv.o20++;
      if (d > 34) iv.o34++;
    }
    skipNext = false; lastTs = ts;
    const a = performance.now();
    const os = ctx.getOutputTimestamp();
    const t = os.contextTime + (a - os.performanceTime) / 1000;
    viz.draw({ offsetMs: offsetMs(decks[0], decks[1], t) });
    const dm = performance.now() - a;
    R.draw.n++; R.draw.sum += dm; if (dm > R.draw.max) R.draw.max = dm;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  // タブが隠れているあいだは描画が止まる。その時間を数え、戻った直後の間隔は数えない
  let hiddenAt = document.hidden ? performance.now() : null;
  const onVis = () => {
    if (document.hidden) hiddenAt = performance.now();
    else if (hiddenAt !== null) { R.hiddenSec += (performance.now() - hiddenAt) / 1000; hiddenAt = null; skipNext = true; }
  };
  document.addEventListener('visibilitychange', onVis);
  R.cleanup = () => { document.removeEventListener('visibilitychange', onVis); };

  // 1秒ごとの操作（latency の e4realtime と同じ：速度を少し変える、クロスフェーダー、EQ を1帯域動かす）
  const rnd = rng(3);
  let sec = 0;
  setUi('running');
  setStatus('測定中です。このタブを開いたまま待ってください。');
  const tick = async () => {
    const elapsed = ctx.currentTime - R.audioStart;
    const wall = (performance.now() - R.wallStart) / 1000;
    $('elapsed').textContent = fmtClock(elapsed);
    const frac = Math.min(1, elapsed / R.planned);
    $('barFill').style.width = `${(frac * 100).toFixed(1)}%`;
    $('barWrap').setAttribute('aria-valuenow', String(Math.round(frac * 100)));
    if (!R.startStats && elapsed >= WARM_SEC) R.startStats = ctx.playbackStats?.toJSON?.() ?? null; // 助走のあと
    if (hiddenAt !== null || document.hidden) setStatus('このタブが隠れています。測定が不完全になるので、このタブに戻してください。');
    while (sec < Math.floor(elapsed)) {
      sec++;
      for (const d of decks) d.setRate(r4(Math.min(1.08, Math.max(0.92, d.rate + (rnd() - 0.5) * 0.004)))).catch(() => {});
      mixer.setCrossfader(0.5 + 0.5 * Math.sin(sec / 10));
      mixer.channels[sec % 2].eq.gainNodes[sec % 3].gain.setTargetAtTime(rnd() * 1.5, ctx.currentTime, 0.05);
      updateLive(R, sec, memNow);
    }
    if (R.stopReq) return end('stopped');
    if (elapsed >= R.planned) return end('done');
    if (wall > R.planned * 2 + 30) return end('stalled');
    return null;
  };
  const end = async (outcome) => {
    if (R.ended) return;
    R.ended = true;
    clearInterval(R.timer);
    R.active = false;
    R.outcome = outcome;
    R.audioSec = ctx.currentTime - R.audioStart;
    R.wallSec = (performance.now() - R.wallStart) / 1000;
    if (hiddenAt !== null) R.hiddenSec += (performance.now() - hiddenAt) / 1000;
    R.cleanup();
    R.decks = decks; R.mixer = mixer;
    if (R.mem) { const m = memNow(); if (m !== null) { R.mem.end = m; R.mem.max = Math.max(R.mem.max, m); } }
    await sleep(500);
    await finish(R);
  };
  R.timer = setInterval(() => { tick().catch((e) => { R.error = { step: '測定中', name: e?.name || '', message: String(e?.message || e) }; end('error'); }); }, 250);
  if (TEST) window.__lc = { peaks: () => mixer.channels.map((c) => { const a = new Float32Array(c.analyser.fftSize); c.analyser.getFloatTimeDomainData(a); return a.reduce((m, v) => Math.max(m, Math.abs(v)), 0); }), run: R };
}

const diffStats = (now, base) => (now && base ? { ev: now.underrunEvents - base.underrunEvents, sec: now.underrunDuration - base.underrunDuration } : null);
const underrunNow = (R) => {
  const s = R.ctx.playbackStats?.toJSON?.();
  return diffStats(s, R.startStats || R.prepStats);
};

let lastIvCount = 0, lastIvSum = 0;
function updateLive(R, sec, memNow) {
  const u = underrunNow(R);
  $('lvUnder').textContent = u ? `${u.ev}回（${u.sec.toFixed(3)}秒）${R.startStats ? '' : ' 助走中'}` : '取れない';
  const iv = R.iv;
  const dn = iv.n - lastIvCount, ds = iv.sum - lastIvSum;
  lastIvCount = iv.n; lastIvSum = iv.sum;
  $('lvFps').textContent = dn > 0 ? `${(dn / (ds / 1000)).toFixed(1)} fps（平均 ${f1(iv.sum / iv.n)}ms）` : '—';
  $('lvMax').textContent = `${f1(iv.max)} ms`;
  const m = memNow();
  if (m !== null && R.mem) { R.mem.max = Math.max(R.mem.max, m); R.mem.end = m; $('lvMem').textContent = `${f1(m / MB)} MB（JSヒープ）`; }
  else $('lvMem').textContent = '取れない';
}

async function finish(R) {
  const { ctx } = R;
  R.active = false;
  clearInterval(R.timer);
  R.cleanup?.();
  try { R.wakeLock?.release(); } catch { /* */ }
  try { R.finalStats = ctx.playbackStats?.toJSON?.() ?? null; } catch { /* */ }
  try { R.lat1 = { base: ctx.baseLatency, out: ctx.outputLatency }; } catch { /* */ }
  R.sampleRate = ctx.sampleRate;
  if (R.audioSec === undefined) R.audioSec = R.audioStart !== undefined ? ctx.currentTime - R.audioStart : 0;
  if (R.wallSec === undefined) R.wallSec = R.wallStart ? (performance.now() - R.wallStart) / 1000 : 0;
  try { await ctx.close(); } catch { /* */ }
  R.battery = await batteryText();
  const text = buildResult(R);
  $('result').value = text;
  $('result').style.height = 'auto';
  $('result').style.height = `${$('result').scrollHeight + 4}px`; // 全文が見えるように高さを合わせる
  $('copy').disabled = false;
  $('barFill').style.width = R.outcome === 'done' ? '100%' : $('barFill').style.width;
  setStatus(R.outcome === 'done' ? '終わりました。下の「結果をコピー」を押して、チャットに貼ってください。' : R.outcome === 'stopped' ? '止めました。途中までの結果が下に出ています。' : '最後まで動きませんでした。下の文字列を、そのままチャットに貼ってください。');
  setUi('idle');
  R.finishedAt = Date.now();
  window.__lcDone = true;
  run = null;
}

async function batteryText() {
  try {
    const b = await navigator.getBattery?.();
    if (!b) return '取れない';
    return `${b.charging ? '電源につながっている' : 'バッテリー駆動'}（残量 ${Math.round(b.level * 100)}%）`;
  } catch { return '取れない'; }
}

/* ---------- 結果の文字列 ---------- */
function buildResult(R) {
  const iv = R.iv;
  const body = diffStats(R.finalStats, R.startStats);       // 助走（開始から3秒）を除いた値
  const withWarm = diffStats(R.finalStats, R.prepStats);    // 助走を含む値（latency の E4 と同じ数え方）
  const stats = body || withWarm;                           // 助走の前に止めたときは、含む値だけ
  const lenLabel = R.shortened ? `${R.planned}秒、試験用に短縮` : `${R.planned / 60}分`;
  const outcomeText = {
    done: `完走（${lenLabel}）`,
    stopped: `途中で止めた（${f1(R.audioSec)}秒で停止。予定は${lenLabel}）`,
    stalled: `音声が進まず打ち切った（予定は${lenLabel}）`,
    error: 'エラーで止まった',
  }[R.outcome] || R.outcome;
  const L = [];
  L.push(`dj-anatomy 負荷確認（E4）v${VERSION}${STRESS_MS ? '【試験用の負荷あり：音声スレッドに毎量子 ' + STRESS_MS + 'ms の空回りを追加】' : ''}`);
  L.push(`結果：${outcomeText}／音切れ ${stats ? stats.ev + '回' : '取れない'}`);
  if (R.error) L.push(`エラー：${R.error.step}で ${R.error.name}: ${R.error.message}`);
  if (!stats) L.push('音切れ：取れない（このブラウザには AudioContext.playbackStats がない）');
  else {
    L.push(`音切れ：${body ? `${body.ev}回（合計 ${body.sec.toFixed(3)}秒。開始から${WARM_SEC}秒の助走を除く）` : `助走（${WARM_SEC}秒）より前に止めたので、除いた値はない`}`);
    L.push(`音切れ（助走を含む）：${withWarm.ev}回（合計 ${withWarm.sec.toFixed(3)}秒）。準備中も含めた総計は ${R.finalStats.underrunEvents}回`);
  }
  if (R.finalStats && R.finalStats.averageLatency !== undefined) {
    const s = R.finalStats;
    L.push(`再生遅延（playbackStats）：平均 ${f1(s.averageLatency * 1000)}ms／最大 ${f1(s.maximumLatency * 1000)}ms`);
  }
  if (iv.n > 0) {
    const sorted = Float64Array.from(iv.list).sort();
    const med = sorted[Math.floor(sorted.length / 2)];
    const pct = (n) => `${(n / iv.n * 100).toFixed(2)}%`;
    L.push(`rAFの間隔：平均 ${f2(iv.sum / iv.n)}ms／最大 ${f1(iv.max)}ms／16.7ms超 ${pct(iv.o167)}／20ms超 ${pct(iv.o20)}／34ms超 ${pct(iv.o34)}（${iv.n}フレーム、中央値 ${f2(med)}ms＝約${Math.round(1000 / med)}Hz）`);
  } else L.push('rAFの間隔：取れなかった');
  if (R.draw.n) L.push(`1フレームの描画：平均 ${f2(R.draw.sum / R.draw.n)}ms／最大 ${f1(R.draw.max)}ms`);
  L.push(R.mem ? `メモリ（JSヒープ）：開始 ${f1(R.mem.start / MB)}MB → 終了 ${f1(R.mem.end / MB)}MB（最大 ${f1(R.mem.max / MB)}MB）` : 'メモリ：取れない（このブラウザには performance.memory がない）');
  const lat = (l) => l ? `baseLatency ${typeof l.base === 'number' ? f1(l.base * 1000) + 'ms' : '取れない'}／outputLatency ${typeof l.out === 'number' ? f1(l.out * 1000) + 'ms' : '取れない'}` : '取れない';
  L.push(`遅延：開始時 ${lat(R.lat0)}`);
  if (R.lat1 && R.lat0 && (R.lat1.out !== R.lat0.out || R.lat1.base !== R.lat0.base)) L.push(`遅延：終了時 ${lat(R.lat1)}`);
  L.push(`所要時間：${f1(R.wallSec || 0)}秒（音声の時計では ${f1(R.audioSec || 0)}秒）／タブが隠れていた時間 ${f1(R.hiddenSec)}秒${R.hiddenSec > 1 ? '（この間は描画が止まるため、rAFの値は不完全）' : ''}`);
  L.push(`CPUのコア数：${navigator.hardwareConcurrency ?? '取れない'}／端末メモリ：${navigator.deviceMemory ? '約' + navigator.deviceMemory + 'GB' : '取れない'}`);
  L.push(`ブラウザ：${browserName()}／OS：${navigator.userAgentData?.platform || navigator.platform || '不明'}`);
  L.push(`userAgent：${ua}`);
  L.push(`画面：${screen.width}×${screen.height}（拡大率 ${window.devicePixelRatio}）／電源：${R.battery}／画面の消灯を防ぐ機能：${R.wake}`);
  L.push(`条件：2デッキ（signalsmith-stretch preset:'cheaper'）＋アイソレーターLR8＋AnalyserNode fftSize 2048×2＋Canvas 960×320／音の合成 ${R.sampleRate || '?'}Hz／音量 ${$('vol').value}%／開いた方法 ${location.protocol}`);
  L.push(`開始：${R.startedAt.toISOString()}`);
  return L.join('\n');
}
