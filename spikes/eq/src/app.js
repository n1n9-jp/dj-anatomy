// E3 特性ビューア：設定 → OfflineAudioContext でインパルスを測定 → getFrequencyResponse() の計算と重ねて描く。
import {
  createIsolator, createEq, measureImpulse, computedResponse, logFreqs, sampleDb,
  EQ_MIN_DB, EQ_MAX_DB, linToDb,
} from './eq.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const FMIN = 20, FMAX = 20000;

const state = {
  type: 'isolator', order: 4, comp: true, naiveQ: false,
  f1: 250, f2: 2500, g: [1, 1, 1], sr: 48000, yr: 'full',
};
const flatGains = (type) => (type === 'eq' ? [0, 0, 0] : [1, 1, 1]);

// ---------- 数値の表示 ----------
const fmtHz = (f) => (f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${Math.round(f)} Hz`);
const fmtDb = (x) => (x <= -150 ? '−∞' : (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2));
function fmtGain(v) {
  if (state.type === 'eq') return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)} dB`;
  return v === 0 ? '×0 (−∞ dB)' : `×${v.toFixed(2)} (${linToDb(v) >= 0 ? '+' : '−'}${Math.abs(linToDb(v)).toFixed(1)} dB)`;
}

// ---------- スライダー ----------
function placeTick(tick, frac) {
  tick.style.left = `calc(10px + (100% - 20px) * ${frac})`;
}
function configureGainSliders() {
  const eq = state.type === 'eq';
  for (let i = 0; i < 3; i++) {
    const s = $('g' + i);
    s.min = eq ? EQ_MIN_DB : 0;
    s.max = eq ? EQ_MAX_DB : 2;
    s.step = eq ? 0.5 : 0.01;
    s.value = state.g[i];
    const unity = eq ? 0 : 1;
    placeTick(s.parentElement.querySelector('.tick'), (unity - s.min) / (s.max - s.min));
  }
  $('gain-legend').textContent = eq ? '帯域のゲイン（−26〜+6 dB、目盛りは0 dB）' : '帯域のゲイン（0〜2倍、目盛りは1倍）';
}
function syncControls() {
  document.querySelector(`input[name=type][value=${state.type}]`).checked = true;
  document.querySelector(`input[name=yr][value=${state.yr}]`).checked = true;
  $('order').value = state.order;
  $('comp').checked = state.comp;
  $('naiveq').checked = state.naiveQ;
  $('sr').value = state.sr;
  $('iso-opts').hidden = state.type !== 'isolator';
  $('f1').value = Math.log2(state.f1);
  $('f2').value = Math.log2(state.f2);
  $('f1v').textContent = fmtHz(state.f1);
  $('f2v').textContent = fmtHz(state.f2);
  configureGainSliders();
  for (let i = 0; i < 3; i++) $('g' + i + 'v').textContent = fmtGain(state.g[i]);
  for (const id of ['f1', 'f2']) {
    const s = $(id), t = s.parentElement.querySelector('.tick');
    const def = Number(t.dataset.tick);
    placeTick(t, (Math.log2(def) - s.min) / (s.max - s.min));
  }
}

// ---------- 測定と描画 ----------
let token = 0;
let last = null; // 直近の描画データ（クロスヘア用）

function build(ctx) {
  return state.type === 'eq'
    ? createEq(ctx, { f1: state.f1, f2: state.f2, gainsDb: state.g })
    : createIsolator(ctx, { f1: state.f1, f2: state.f2, order: state.order,
        compensate: state.comp, naiveQ: state.naiveQ, gains: state.g });
}

async function update() {
  const t = ++token;
  const m = await measureImpulse(build, { sampleRate: state.sr });
  if (t !== token) return;
  const freqs = logFreqs(700, FMIN, FMAX);
  const comp = computedResponse(m.eq, freqs);
  const meas = sampleDb(m, freqs);
  last = { m, freqs, comp, meas, snapshot: { ...state, g: [...state.g] } };
  draw();
}

function el(name, attrs = {}, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

const W = 880, H = 440, ML = 56, MR = 22, MT = 34, MB = 40;
const px = (f) => ML + (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * (W - ML - MR);
const fx = (x) => FMIN * Math.pow(FMAX / FMIN, (x - ML) / (W - ML - MR));

function draw() {
  const { m, freqs, comp, meas, snapshot: S } = last;
  const zoom = S.yr === 'zoom';
  const [y0, y1] = zoom ? [-3, 3] : [-100, 10];
  const ticks = zoom ? [-3, -2, -1, 0, 1, 2, 3] : [-100, -80, -60, -40, -20, 0];
  const py = (db) => MT + ((y1 - Math.max(y0 - 1, Math.min(y1 + 1, db))) / (y1 - y0)) * (H - MT - MB);
  const svg = $('chart');
  svg.replaceChildren();

  const defs = el('defs');
  const cp = el('clipPath', { id: 'clip' });
  cp.append(el('rect', { x: ML, y: MT, width: W - ML - MR, height: H - MT - MB }));
  defs.append(cp);
  svg.append(defs);

  // グリッド・軸
  for (const f of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) {
    svg.append(el('line', { x1: px(f), x2: px(f), y1: MT, y2: H - MB, stroke: 'var(--grid)', 'stroke-width': 1 }));
    svg.append(el('text', { x: px(f), y: H - MB + 16, 'text-anchor': 'middle' }, f >= 1000 ? `${f / 1000}k` : `${f}`));
  }
  svg.append(el('text', { x: W - MR, y: H - 6, 'text-anchor': 'end' }, 'Hz'));
  for (const d of ticks) {
    svg.append(el('line', { x1: ML, x2: W - MR, y1: py(d), y2: py(d), stroke: d === 0 ? 'var(--line)' : 'var(--grid)', 'stroke-width': 1 }));
    svg.append(el('text', { x: ML - 8, y: py(d) + 4, 'text-anchor': 'end' }, `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d)}`));
  }
  svg.append(el('text', { x: ML - 8, y: MT - 14, 'text-anchor': 'end' }, 'dB'));

  // 基準：全体は −60dB、拡大は ±1dB
  if (zoom) {
    svg.append(el('rect', { x: ML, y: py(1), width: W - ML - MR, height: py(-1) - py(1), fill: 'var(--ok)', opacity: 0.1 }));
    svg.append(el('text', { x: W - MR - 4, y: py(1) - 4, 'text-anchor': 'end' }, '±1 dB（合格の範囲）'));
  } else {
    svg.append(el('line', { x1: ML, x2: W - MR, y1: py(-60), y2: py(-60), stroke: 'var(--ink)', 'stroke-width': 1, 'stroke-dasharray': '2 4' }));
    svg.append(el('text', { x: W - MR - 4, y: py(-60) - 5, 'text-anchor': 'end', class: 'strong' }, '−60 dB'));
  }

  // 境目と各帯域の中心（幾何平均）
  const cs = [Math.sqrt(FMIN * S.f1), Math.sqrt(S.f1 * S.f2), Math.sqrt(S.f2 * FMAX)];
  cs.forEach((c, i) => {
    svg.append(el('line', { x1: px(c), x2: px(c), y1: MT, y2: H - MB, stroke: 'var(--line)', 'stroke-width': 1, 'stroke-dasharray': '1 4' }));
    svg.append(el('text', { x: px(c), y: H - MB - 6, 'text-anchor': 'middle' }, ['低', '中', '高'][i] + '中心'));
  });
  [[S.f1, 'f1'], [S.f2, 'f2']].forEach(([f, n]) => {
    svg.append(el('line', { x1: px(f), x2: px(f), y1: MT - 6, y2: H - MB, stroke: 'var(--ink)', 'stroke-width': 1 }));
    svg.append(el('text', { x: px(f), y: MT - 10, 'text-anchor': 'middle', class: 'strong' }, `${n} ${fmtHz(f)}`));
  });

  const g = el('g', { 'clip-path': 'url(#clip)' });
  const pathOf = (arr) => arr.reduce((d, v, i) => d + (i ? 'L' : 'M') + px(freqs[i]).toFixed(1) + ' ' + py(v).toFixed(1), '');
  // 各帯域単独（計算）
  if (S.type === 'isolator') {
    comp.bandDb.forEach((b, i) => {
      if (S.g[i] === 0) return;
      g.append(el('path', { d: pathOf(b), fill: 'none', stroke: 'var(--muted)', 'stroke-width': 1, opacity: 0.8 }));
    });
  }
  g.append(el('path', { d: pathOf(meas), fill: 'none', stroke: 'var(--s1)', 'stroke-width': 3 }));
  g.append(el('path', { d: pathOf(comp.db), fill: 'none', stroke: 'var(--s2)', 'stroke-width': 1.8, 'stroke-dasharray': '7 5' }));
  svg.append(g);
  svg.append(el('rect', { x: ML, y: MT, width: W - ML - MR, height: H - MT - MB, fill: 'none', stroke: 'var(--line)' }));

  // クロスヘア
  const ch = el('g', { id: 'xh', visibility: 'hidden' });
  ch.append(el('line', { id: 'xhl', y1: MT, y2: H - MB, stroke: 'var(--ink)', 'stroke-width': 1 }));
  ch.append(el('circle', { id: 'xhm', r: 4.5, fill: 'var(--s1)', stroke: 'var(--bg)', 'stroke-width': 2 }));
  svg.append(ch);
  const hit = el('rect', { x: ML, y: MT, width: W - ML - MR, height: H - MT - MB, fill: 'transparent' });
  hit.addEventListener('pointermove', (e) => onMove(e, py));
  hit.addEventListener('pointerleave', () => { $('xh').setAttribute('visibility', 'hidden'); });
  svg.append(hit);

  // 見出し・凡例・数値の表
  const typeName = S.type === 'eq'
    ? 'EQ型（lowshelf＋peaking＋highshelf）'
    : `アイソレーター型 LR${S.order}（${S.order * 6} dB/oct）`;
  const gains = S.g.map((v, i) => `${['低', '中', '高'][i]} ${fmtGain(v)}`).join('　');
  const flags = S.type === 'isolator' ? [S.comp ? '' : '位相補正なし', S.naiveQ ? 'Q=0.7071をそのまま指定' : ''].filter(Boolean).join('・') : '';
  $('caption').textContent = `${typeName}　境目 ${fmtHz(S.f1)}・${fmtHz(S.f2)}${flags ? '　[' + flags + ']' : ''}`;
  let mx = -Infinity, mn = Infinity;
  const k0 = Math.ceil(FMIN / m.binHz), k1 = Math.floor(FMAX / m.binHz);
  for (let k = k0; k <= k1; k++) { mx = Math.max(mx, m.db[k]); mn = Math.min(mn, m.db[k]); }
  const ua = (navigator.userAgent.match(/Chrome\/[\d.]+/) ?? ['?'])[0];
  $('subcap').textContent = `${gains}　｜　${S.sr} Hz・${ua}　｜　20Hz〜20kHzの測定値 最大 ${fmtDb(mx)} dB／最小 ${fmtDb(mn)} dB`;
  $('legend').innerHTML =
    '<span><i style="border-color:var(--s1)"></i>測定（インパルス→FFT）</span>' +
    '<span><i style="border-color:var(--s2);border-top-style:dashed"></i>getFrequencyResponse() から計算</span>' +
    (S.type === 'isolator' ? '<span><i style="border-color:var(--muted);border-top-width:1px"></i>各帯域だけ（計算）</span>' : '');
  const rows = [['20 Hz', FMIN], ['低の中心', cs[0]], [`f1 ${fmtHz(S.f1)}`, S.f1], ['中の中心', cs[1]],
    [`f2 ${fmtHz(S.f2)}`, S.f2], ['高の中心', cs[2]], ['20 kHz', FMAX]];
  const rowF = Float32Array.from(rows.map((r) => r[1]));
  const rowM = sampleDb(m, rowF);
  const rowC = computedResponse(m.eq, rowF).db;
  $('table').innerHTML = '<tr><th>位置</th><th>周波数</th><th>測定 dB</th><th>計算 dB</th></tr>' +
    rows.map((r, i) => `<tr><td>${r[0]}</td><td>${r[1].toFixed(1)} Hz</td><td>${fmtDb(rowM[i])}</td><td>${fmtDb(rowC[i])}</td></tr>`).join('');
  document.documentElement.dataset.rendered = String(token);
}

function onMove(e, py) {
  const svg = $('chart');
  const r = svg.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const f = Math.min(FMAX, Math.max(FMIN, fx(x)));
  const i = Math.round((Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * (last.freqs.length - 1));
  const mdb = last.meas[i], cdb = last.comp.db[i];
  $('xh').setAttribute('visibility', 'visible');
  $('xhl').setAttribute('x1', px(last.freqs[i])); $('xhl').setAttribute('x2', px(last.freqs[i]));
  $('xhm').setAttribute('cx', px(last.freqs[i])); $('xhm').setAttribute('cy', py(mdb));
  $('readout').textContent =
    `${last.freqs[i].toFixed(1)} Hz　測定 ${fmtDb(mdb)} dB　計算 ${fmtDb(cdb)} dB　差 ${(mdb - cdb).toFixed(2)} dB`;
}

// ---------- 入力 ----------
let pending = Promise.resolve();
function changed(resetGains = false) {
  if (resetGains) state.g = flatGains(state.type);
  if (state.f2 <= state.f1) state.f2 = state.f1 * 2;
  syncControls();
  pending = update();
  return pending;
}
document.querySelectorAll('input[name=type]').forEach((r) => r.addEventListener('change', () => { state.type = r.value; changed(true); }));
document.querySelectorAll('input[name=yr]').forEach((r) => r.addEventListener('change', () => { state.yr = r.value; changed(); }));
$('order').addEventListener('change', () => { state.order = Number($('order').value); changed(); });
$('comp').addEventListener('change', () => { state.comp = $('comp').checked; changed(); });
$('naiveq').addEventListener('change', () => { state.naiveQ = $('naiveq').checked; changed(); });
$('sr').addEventListener('change', () => { state.sr = Number($('sr').value); changed(); });
$('f1').addEventListener('input', () => { state.f1 = Math.pow(2, Number($('f1').value)); changed(); });
$('f2').addEventListener('input', () => { state.f2 = Math.pow(2, Number($('f2').value)); changed(); });
for (let i = 0; i < 3; i++) $('g' + i).addEventListener('input', () => { state.g[i] = Number($('g' + i).value); changed(); });
$('reset').addEventListener('click', () => { state.g = flatGains(state.type); changed(); });

// 画像撮影用の入口（measure.mjs / shots.mjs が使う）
window.app = {
  state,
  /** 設定を部分的に上書きして再測定・再描画。描画後に解決する Promise を返す。 */
  async set(partial) {
    const resetGains = partial.type && partial.type !== state.type && !partial.g;
    Object.assign(state, partial);
    if (partial.g) state.g = [...partial.g];
    await changed(resetGains);
    await pending;
  },
};
changed(true);
