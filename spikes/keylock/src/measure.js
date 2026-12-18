// K1〜K8 の測定。scripts/measure.mjs がヘッドレス Chrome でこのページを開き、window.K.* を呼ぶ。
import SignalsmithStretch from 'signalsmith-stretch';
import { Deck, semitonesFor } from './deck.js';
import { FS, sine, clickTrain, drumLoop, voiceLike, toAudioBuffer } from './signals.js';
import { renderOffline, mapPosition, mapInverse, quantize, setDefaultConfigure } from './harness.js';
import { estimateFreq, cents, energyCentroid, xcorrLag, highpass, rmsFrames, db, stats, zeroCrossFreq } from './analysis.js';
import { createRecorder } from './recorder.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const r4 = (v) => Math.round(v * 1e4) / 1e4;

/** クリック列の出力から、各クリックの位置の誤差（ms）を求める */
function clickErrors(out, fs, clicks, segments, { offsetSec = 0, halfMs = 10, from = 0, to = Infinity } = {}) {
  const res = [];
  clicks.onsets.forEach((onset, k) => {
    const c = onset / fs + clicks.clickCenterSec; // 入力上のクリックの中心（秒）
    const t = mapInverse(segments, c);
    if (t === null || t < from || t > to) return;
    const idx = (t - offsetSec) * fs;
    if (idx < fs * 0.01 || idx > out.length - fs * 0.02) return;
    const cen = energyCentroid(out, idx, (halfMs / 1000) * fs);
    if (!cen || cen.peak < 0.05) {
      res.push({ k, t, missing: true });
      return;
    }
    res.push({ k, t, c, errMs: ((cen.pos - idx) / fs) * 1000, peak: cen.peak });
  });
  return res;
}

/** 操作の直後（latency 以内）かどうか */
function nearChange(t, changeTimes, win) {
  return changeTimes.some((c) => t >= c && t < c + win);
}

export const K = {
  /** 遅延の内訳。start() は出力時刻を currentTime + 出力側の遅延 にするので、そこから出力側の遅延がわかる */
  async latencies() {
    const ctx = new OfflineAudioContext({ numberOfChannels: 1, length: FS, sampleRate: FS });
    const node = await SignalsmithStretch(ctx, { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
    const total = await node.latency();
    const obj = await node.start();
    return { totalSec: total, outputSec: obj.output, inputSec: total - obj.output };
  },

  /** K1 音程の保持 */
  async k1({ configure = null } = {}) {
    const cases = [];
    let latencySec;
    for (const rate of [1.08, 0.92, 1.16, 0.84, 1.0]) {
      for (const keylock of [true, false]) {
        const r = await renderOffline({
          signal: sine(440, 8),
          dur: 4,
          configure,
          actions: [{ t: 0, fn: (d) => { d.rate = rate; d.keylock = keylock; return d.cue(0); } }],
        });
        latencySec = r.latencySec;
        const f = estimateFreq(r.out, FS, FS, 2 * FS, 300, 600);
        const target = keylock ? 440 : 440 * rate;
        const c = cents(f, target);
        cases.push({ rate, keylock, target, measuredHz: f, cents: c, pass: Math.abs(c) <= 5 });
      }
    }
    return { configure, latencySec, cases, window: '出力の1.0〜3.0秒（2秒、ハン窓、DTFTのピーク探索 0.0005Hz刻み）' };
  },

  /** K1 の補足：速度1・キーロックオンでの周波数のずれが、周波数やサンプルレートでどう変わるか */
  async k1bias({ configure = null } = {}) {
    const res = [];
    for (const fs of [48000, 44100]) {
      for (const f0 of [110, 440, 1000, 3000]) {
        for (const rate of [1, 1.08]) {
          const r = await renderOffline({ fs, signal: sine(f0, 8, fs), dur: 4, configure, actions: [{ t: 0, fn: (d) => { d.rate = rate; d.keylock = true; return d.cue(0); } }] });
          const f = estimateFreq(r.out, fs, fs, 2 * fs, f0 * 0.9, f0 * 1.1);
          // 別の方法（ゼロ交差の平均間隔、2秒間）でも確かめる
          const zf = zeroCrossFreq(r.out, fs, fs, 3 * fs, 2 * fs)[0];
          res.push({ fs, f0, rate, measuredHz: f, cents: cents(f, f0), zeroCrossHz: zf, zeroCrossCents: cents(zf, f0) });
        }
      }
    }
    return { configure, cases: res };
  },

  /** K1 の補足：周波数のずれが、設定や入力のしかたで変わるか（原因の切り分け） */
  async k1variants() {
    const res = [];
    const configs = [
      ['既定（preset default）', null],
      ['preset cheaper', { blockMs: 0, preset: 'cheaper' }],
      ['blockMs 60', { blockMs: 60 }],
      ['blockMs 120', { blockMs: 120 }],
      ['blockMs 120 / intervalMs 40', { blockMs: 120, intervalMs: 40 }],
      ['blockMs 140 / intervalMs 35', { blockMs: 140, intervalMs: 35 }],
      ['blockMs 140 / intervalMs 46.67', { blockMs: 140, intervalMs: 140 / 3 }],
      ['blockMs 240', { blockMs: 240 }],
    ];
    const tests = [
      { f0: 110, rate: 1, keylock: true },
      { f0: 440, rate: 1.08, keylock: true },
      { f0: 440, rate: 1.08, keylock: false },
      { f0: 440, rate: 0.92, keylock: false },
    ];
    for (const [label, configure] of configs) {
      for (const t of tests) {
        const r = await renderOffline({ signal: sine(t.f0, 8), dur: 4, configure, actions: [{ t: 0, fn: (d) => { d.rate = t.rate; d.keylock = t.keylock; return d.cue(0); } }] });
        const target = t.keylock ? t.f0 : t.f0 * t.rate;
        const f = estimateFreq(r.out, FS, FS, 2 * FS, target * 0.9, target * 1.1);
        res.push({ label, latencySec: r.latencySec, ...t, target, measuredHz: f, offsetHz: f - target, cents: cents(f, target) });
      }
    }
    // ライブ入力（OscillatorNode をつなぐ）。バッファ再生のシークを使わない経路
    {
      const f0 = 110;
      const ctx = new OfflineAudioContext({ numberOfChannels: 1, length: 4 * FS, sampleRate: FS });
      const node = await SignalsmithStretch(ctx, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      const osc = new OscillatorNode(ctx, { frequency: f0 });
      osc.connect(node); node.connect(ctx.destination);
      osc.start();
      await node.schedule({ active: true, semitones: 0 });
      const out = (await ctx.startRendering()).getChannelData(0);
      const f = estimateFreq(out, FS, FS, 2 * FS, f0 * 0.9, f0 * 1.1);
      res.push({ label: '既定・ライブ入力（OscillatorNode）', f0, rate: 1, keylock: true, target: f0, measuredHz: f, offsetHz: f - f0, cents: cents(f, f0) });
    }
    return { cases: res };
  },

  /** K2（描き出し）：速度を何度も変えながら、schedule の時間対応表どおりにクリックが鳴るか */
  async k2offline({ dur = 300, keylock = true, seed = 7, minGap = 1, maxGap = 5, lead = 0 } = {}) {
    const clicks = clickTrain(128, dur * 1.1 + 5);
    const rand = rng(seed);
    const actions = [{ t: 0, fn: (d) => { d.rate = 1; d.keylock = keylock; return d.cue(0); } }];
    const changeTimes = [];
    for (let t = 1 + rand() * 2; t < dur - 1; t += minGap + rand() * (maxGap - minGap)) {
      const rate = r4(0.92 + rand() * 0.16);
      changeTimes.push(quantize(t));
      actions.push({ t, fn: (d, ctx) => (lead ? d.setRate(rate, ctx.currentTime + lead) : d.setRate(rate)) });
    }
    const r = await renderOffline({ signal: clicks.data, dur, actions });
    const errs = clickErrors(r.out, FS, clicks, r.segments);
    const ok = errs.filter((e) => !e.missing);
    const lat = r.latencySec;
    const steady = ok.filter((e) => !nearChange(e.t, changeTimes, lat + lead));
    const near = ok.filter((e) => nearChange(e.t, changeTimes, lat + lead));
    const worst = [...ok].sort((a, b) => Math.abs(b.errMs) - Math.abs(a.errMs)).slice(0, 5);
    return {
      dur, keylock, leadSec: lead, changes: changeTimes.length, clicks: errs.length, missing: errs.length - ok.length,
      all: stats(ok.map((e) => e.errMs)),
      steady: stats(steady.map((e) => e.errMs)),
      nearChange: stats(near.map((e) => e.errMs)),
      worst, renderWallMs: r.wallMs,
      pass: ok.every((e) => Math.abs(e.errMs) <= 2) && errs.length === ok.length,
    };
  },

  /** K2 の補足：つまみを動かし続ける（0.01%ずつ16msごと、1.00→1.08）ときの位置。すぐ反映と、先の時刻に予約の比較 */
  async k2ramp({ lead = 0, steps = 800, every = 0.016 } = {}) {
    const clicks = clickTrain(128, 40);
    const t0 = 0.5;
    const actions = [{ t: 0, fn: (d) => { d.rate = 1; return d.cue(0); } }];
    const plan = [];
    for (let i = 1; i <= steps; i++) {
      const t = quantize(t0 + i * every);
      const rate = r4(1 + i * 0.0001);
      plan.push({ t: t + lead, rate });
      actions.push({ t, fn: (d, ctx) => (lead ? d.setRate(rate, ctx.currentTime + lead) : d.setRate(rate)) });
    }
    const dur = t0 + steps * every + 1.5;
    const r = await renderOffline({ signal: clicks.data, dur, actions });
    // 意図した時間対応表：どの変更も、予約した時刻（すぐなら呼んだ時刻）から効く
    const intended = [{ output: 0, input: 0, rate: 1, active: true }];
    for (const p of plan) {
      const prev = intended[intended.length - 1];
      intended.push({ output: p.t, input: prev.input + (p.t - prev.output) * prev.rate, rate: p.rate, active: true });
    }
    const during = clickErrors(r.out, FS, clicks, intended, { from: t0, to: t0 + steps * every + lead, halfMs: 40 }).filter((e) => !e.missing);
    const after = clickErrors(r.out, FS, clicks, intended, { from: t0 + steps * every + lead + 0.2, halfMs: 40 }).filter((e) => !e.missing);
    // worklet が最後に返した区間と、意図した位置の差
    const last = r.segments[r.segments.length - 1];
    const intendedAtLast = mapPosition(intended, last.output);
    return {
      leadSec: lead, steps, everySec: every,
      duringRamp: stats(during.map((e) => e.errMs)),
      afterRamp: stats(after.map((e) => e.errMs)),
      lastSegmentInputMinusIntendedMs: (last.input - intendedAtLast) * 1000,
    };
  },

  /** K2（実時間）：inputTime と latency() から求めた表示位置と、実際に出たクリックの位置の差 */
  async k2realtime({ dur = 300, seed = 11, minGap = 1, maxGap = 5, updateSec = 0.01 } = {}) {
    const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
    await ctx.resume();
    const clicks = clickTrain(128, dur * 1.1 + 5);
    const buf = toAudioBuffer(ctx, [clicks.data]);
    const rec = await createRecorder(ctx, dur + 10);
    const deck = await Deck.create(ctx, buf, { channels: 1 });
    deck.connect(rec.node);
    const L = await K.latencies();
    await deck.trackInputTime(updateSec, true);
    const segments = [];
    const calls = [];
    deck.rate = 1;
    const t0 = ctx.currentTime;
    segments.push(await deck.cue(0));
    const rand = rng(seed);
    while (ctx.currentTime - t0 < dur - 1) {
      await sleep((minGap + rand() * (maxGap - minGap)) * 1000);
      const rate = r4(0.92 + rand() * 0.16);
      const callCtx = ctx.currentTime;
      const seg = await deck.setRate(rate);
      calls.push({ callCtx, applied: seg.output });
      segments.push(seg);
    }
    await sleep(500);
    segments.push(await deck.stop());
    await sleep(500);
    const stats0 = ctx.playbackStats ? ctx.playbackStats.toJSON() : null;
    await ctx.close();

    const offsetSec = rec.firstFrame / FS;
    const errs = clickErrors(rec.data, FS, clicks, segments, { offsetSec, to: segments[segments.length - 1].output - 0.05 });
    const ok = errs.filter((e) => !e.missing);
    const changeTimes = segments.slice(1).map((s) => s.output);
    const rateAt = (t) => { let s = segments[0]; for (const x of segments) if (x.output <= t) s = x; return s.rate; };
    // 表示位置の推定：直前の inputTime 更新から外挿する
    const ups = deck.updates;
    const disp = { latency: [], exact: [], map: [] };
    let j = 0;
    for (const e of ok) {
      const tAct = e.t + e.errMs / 1000; // 実際にクリックが鳴った AudioContext 時刻
      while (j + 1 < ups.length && ups[j + 1].ctxTime <= tAct) j++;
      const u = ups[j];
      if (!u || u.ctxTime > tAct) continue;
      const rate = rateAt(u.ctxTime);
      const rNow = rateAt(tAct);
      const estA = u.inputTime - deck.latencySec + rate * (tAct - u.ctxTime);
      const estB = u.inputTime - L.inputSec - rate * L.outputSec + rate * (tAct - u.ctxTime);
      disp.latency.push({ k: e.k, ms: ((estA - e.c) / rNow) * 1000, age: tAct - u.ctxTime });
      disp.exact.push({ k: e.k, ms: ((estB - e.c) / rNow) * 1000 });
      disp.map.push({ k: e.k, ms: ((mapPosition(segments, tAct) - e.c) / rNow) * 1000 });
    }
    const intervals = ups.slice(1).map((u, i) => (u.ctxTime - ups[i].ctxTime) * 1000);
    return {
      dur, changes: calls.length, clicks: errs.length, missing: errs.length - ok.length,
      latencyApi: deck.latencySec, latencyParts: L,
      actualVsMap: stats(ok.map((e) => e.errMs)),
      actualVsMapSteady: stats(ok.filter((e) => !nearChange(e.t, changeTimes, deck.latencySec)).map((e) => e.errMs)),
      displayWithLatencyApi: stats(disp.latency.map((d) => d.ms)),
      displayWithLatencyApiSteady: stats(disp.latency.filter((d, i) => !nearChange(ok[i].t, changeTimes, deck.latencySec)).map((d) => d.ms)),
      displayWithSplitLatency: stats(disp.exact.map((d) => d.ms)),
      displayFromScheduleMap: stats(disp.map.map((d) => d.ms)),
      updateIntervalMs: stats(intervals),
      updateAgeMs: stats(disp.latency.map((d) => d.age * 1000)),
      callToApplyMs: stats(calls.map((c) => (c.applied - c.callCtx) * 1000)),
      recorded: { chunks: rec.chunks, frames: rec.lastFrame - rec.firstFrame },
      playbackStats: stats0,
      passDisplay: disp.latency.every((d) => Math.abs(d.ms) <= 2),
    };
  },

  /** K3 0.01%刻みの速度変更でクリックノイズが出ないか */
  async k3() {
    const HP = 3000;
    const metric = (out, fromSec, toSec) => {
      const a = Math.round(fromSec * FS), b = Math.round(toSec * FS);
      const seg = out.subarray(a, b);
      const hp = highpass(seg, FS, HP).subarray(2400); // フィルタの立ち上がりを除く
      let peak = 0, tone = 0;
      for (const v of hp) peak = Math.max(peak, Math.abs(v));
      for (const v of seg) tone = Math.max(tone, Math.abs(v));
      const frames = rmsFrames(hp, 48).map(db); // 1ms ごと
      return { hpPeakDbRelTone: db(peak) - db(tone), hpFrames: frames };
    };
    const run = async (name, keylock, stepEvery, steps, startRate = 1.0, dir = 1) => {
      const actions = [{ t: 0, fn: (d) => { d.rate = startRate; d.keylock = keylock; return d.cue(0); } }];
      for (let i = 1; i <= steps; i++) {
        const rate = r4(startRate + dir * i * 0.0001);
        actions.push({ t: 0.5 + i * stepEvery, fn: (d) => d.setRate(rate) });
      }
      const dur = 0.5 + steps * stepEvery + 0.6;
      const r = await renderOffline({ signal: sine(440, dur * 1.2 + 2), dur, actions });
      return { name, keylock, stepEvery, steps, rateFrom: startRate, rateTo: r4(startRate + dir * steps * 0.0001), out: r.out, range: [0.5, 0.5 + steps * stepEvery + 0.3] };
    };
    const runs = [
      { name: '一定1.04倍（基準・キーロックオン）', keylock: true, steps: 0, rateFrom: 1.04, rateTo: 1.04 },
      { name: '一定1.04倍（基準・キーロックオフ）', keylock: false, steps: 0, rateFrom: 1.04, rateTo: 1.04 },
      await run('0.01%ずつ・レンダー量子ごと（2.67ms）・オン', true, 128 / FS, 800, 1.0, 1),
      await run('0.01%ずつ・約60回/秒（16ms）・オン', true, quantize(0.016), 300, 1.0, 1),
      await run('0.01%ずつ・約60回/秒（16ms）・オフ', false, quantize(0.016), 300, 1.0, 1),
      await run('0.01%ずつ下げる・約60回/秒・オン', true, quantize(0.016), 300, 1.08, -1),
    ];
    // 基準は 0 本の変更なので区間を固定
    runs[0].range = runs[1].range = [0.5, 3.5];
    // runs の基準は長さが足りないので作り直し
    const base = async (keylock) => {
      const r = await renderOffline({ signal: sine(440, 8), dur: 4.2, actions: [{ t: 0, fn: (d) => { d.rate = 1.04; d.keylock = keylock; return d.cue(0); } }] });
      return r.out;
    };
    runs[0].out = await base(true);
    runs[1].out = await base(false);
    const results = runs.map((r) => {
      const m = metric(r.out, r.range[0], r.range[1]);
      return { name: r.name, keylock: r.keylock, steps: r.steps, rateFrom: r.rateFrom, rateTo: r.rateTo, hpPeakDbRelTone: m.hpPeakDbRelTone, hpFrameMaxDb: Math.max(...m.hpFrames), hpFrameMedianDb: [...m.hpFrames].sort((a, b) => a - b)[m.hpFrames.length >> 1] };
    });
    // 検出のしかけが効くかの確認（陽性対照）：基準の出力に人工の不連続を入れる
    const controls = [];
    for (const [label, skip] of [['1サンプル飛ばす', 1], ['12サンプル（0.25ms）飛ばす', 12], ['48サンプル（1ms）飛ばす', 48]]) {
      const o = runs[0].out;
      const at = Math.round(2 * FS);
      const x = new Float32Array(o.length - skip);
      x.set(o.subarray(0, at));
      x.set(o.subarray(at + skip), at);
      const m = metric(x, 0.5, 3.5);
      controls.push({ label, hpPeakDbRelTone: m.hpPeakDbRelTone, hpFrameMaxDb: Math.max(...m.hpFrames) });
    }
    // 速度の分解能：1.0001倍で60秒再生すると、60秒目のクリックは 6ms 早く鳴るはず
    const clicks = clickTrain(128, 70);
    const reso = {};
    for (const rate of [1.0, 1.0001]) {
      const r = await renderOffline({ signal: clicks.data, dur: 62, actions: [{ t: 0, fn: (d) => { d.rate = rate; return d.cue(0); } }] });
      const k = clicks.onsets.findIndex((o) => o / FS > 59.5);
      const c = clicks.onsets[k] / FS + clicks.clickCenterSec;
      const cen = energyCentroid(r.out, (c / rate) * FS, 480);
      reso[rate] = { inputSec: c, outSec: cen.pos / FS };
    }
    const shiftMs = (reso[1.0].outSec - reso[1.0001].outSec) * 1000;
    const c60 = reso[1.0].inputSec;
    return { results, controls, resolution: { clickInputSec: c60, expectedShiftMs: (c60 - c60 / 1.0001) * 1000, measuredShiftMs: shiftMs }, highpassHz: HP };
  },

  /** K5 キーロックのオン／オフ切り替え：途切れと位置の飛び */
  async k5({ rate = 1.08, toggles = 12, every = 0.5 } = {}) {
    // (a) 正弦波で途切れを見る
    const actA = [{ t: 0, fn: (d) => { d.rate = rate; d.keylock = true; return d.cue(0); } }];
    const tt = [];
    for (let i = 0; i < toggles; i++) {
      const t = quantize(1 + i * every);
      tt.push(t);
      actA.push({ t, fn: (d) => d.setKeylock(!d.keylock) });
    }
    const dur = 1 + toggles * every + 1;
    const a = await renderOffline({ signal: sine(440, dur * 1.2 + 2), dur, actions: actA });
    const fr = rmsFrames(a.out, 48); // 1ms
    const ref = [...fr.slice(500)].sort((x, y) => x - y)[fr.length >> 1];
    const perToggle = tt.map((t, i) => {
      const from = Math.round(t * 1000) - 5, to = Math.round(t * 1000) + 250;
      let minDb = 0, run = 0, maxRun = 0;
      for (let f = from; f < to && f < fr.length; f++) {
        const d = db(fr[f]) - db(ref);
        minDb = Math.min(minDb, d);
        if (d < -40) { run++; maxRun = Math.max(maxRun, run); } else run = 0;
      }
      // 周波数が新しい値の±1%に収まるまでの時間（10ms窓のゼロ交差）
      const target = i % 2 === 0 ? 440 * rate : 440; // 最初の切り替えでオフになる
      const zf = zeroCrossFreq(a.out, FS, Math.round(t * FS), Math.round((t + 0.4) * FS), 480);
      let settle = null;
      for (let w = 0; w < zf.length; w++) {
        if (zf.slice(w).every((f) => Math.abs(f / target - 1) < 0.01)) { settle = w * 10; break; }
      }
      return { t, to: i % 2 === 0 ? 'オフ' : 'オン', minLevelDb: minDb, silentMs: maxRun, settleMs: settle };
    });
    // (b) クリック列で位置の飛びを見る
    const clicks = clickTrain(128, dur * 1.2 + 2);
    const actB = actA.map((x) => x);
    const b = await renderOffline({ signal: clicks.data, dur, actions: actB });
    const errs = clickErrors(b.out, FS, clicks, b.segments).filter((e) => !e.missing);
    const before = errs.filter((e) => e.t < tt[0]);
    const after = errs.filter((e) => e.t >= tt[0]);
    // 各切り替えの直前と直後のクリックの誤差の差
    const jumps = tt.map((t) => {
      const pre = [...errs].reverse().find((e) => e.t < t);
      const post = errs.find((e) => e.t >= t);
      return pre && post ? post.errMs - pre.errMs : null;
    });
    return {
      rate, toggles, everySec: every,
      perToggle,
      maxSilentMs: Math.max(...perToggle.map((p) => p.silentMs)),
      minLevelDb: Math.min(...perToggle.map((p) => p.minLevelDb)),
      clickErrBefore: stats(before.map((e) => e.errMs)),
      clickErrAfter: stats(after.map((e) => e.errMs)),
      jumpMs: stats(jumps.filter((j) => j !== null)),
      positionFromSchedule: b.segments.map((s) => ({ output: s.output, input: s.input, semitones: s.semitones })).slice(0, 4),
      pass: Math.max(...perToggle.map((p) => p.silentMs)) <= 10 && after.every((e) => Math.abs(e.errMs) <= 2),
    };
  },

  /** K8 指定した拍からの頭出し */
  async k8() {
    const clicks = clickTrain(128, 60);
    const sig = clicks.data;
    const callAt = quantize(0.2);
    const cases = [];
    const combos = [];
    for (const beat of [1, 4, 17, 64]) {
      for (const frac of [0, 37 / FS]) {
        for (const lead of [0.4, 0.1, 0.06, 0.03, 0]) combos.push({ beat, frac, lead, rate: 1, keylock: true });
        for (const [rate, keylock] of [[1.08, true], [1.08, false], [0.92, true]]) combos.push({ beat, frac, lead: 0.4, rate, keylock });
      }
    }
    for (const { beat, frac, lead, rate, keylock } of combos) {
      if (lead === 0 && frac) continue; // すぐ始める場合は時刻を選べない
      const input = clicks.onsets[beat] / FS;
      const T = lead === 0 ? callAt : callAt + lead + frac;
      const r = await renderOffline({
        signal: sig, dur: T + 0.4,
        actions: [{ t: callAt, fn: (d) => { d.rate = rate; d.keylock = keylock; return lead === 0 ? d.cue(input) : d.cue(input, T); } }],
      });
      const startSec = r.segments[0].output; // worklet が受け取った開始時刻
      const expectSample = startSec * FS; // 頭出しの拍がここから鳴るはず
      let lagSamples = null, corr = null;
      if (rate === 1) {
        // 入力の拍の頭から 100ms と、出力の T から 100ms の相互相関（±300サンプル）
        const L = Math.round(0.1 * FS);
        const base = Math.round(expectSample);
        const x = xcorrLag(sig, clicks.onsets[beat], r.out, base, L, 300);
        lagSamples = x.lag + (base - expectSample);
        corr = x.corr;
      }
      const cen = energyCentroid(r.out, expectSample + (clicks.clickCenterSec / rate) * FS, 240);
      const centroidErr = cen ? cen.pos - (expectSample + (clicks.clickCenterSec * FS) / rate) : null;
      // 1つ目のクリックの大きさ（元は 0.8）
      let peak = 0;
      for (let i = Math.round(expectSample) - 200; i < expectSample + 600; i++) peak = Math.max(peak, Math.abs(r.out[i] || 0));
      // 頭出しより前に音が出ていないか
      let pre = 0;
      for (let i = 0; i < Math.floor(expectSample) - 1; i++) pre = Math.max(pre, Math.abs(r.out[i]));
      cases.push({ beat, lead, startSample: expectSample, rate, keylock, lagSamples, corr, centroidErrSamples: centroidErr, firstClickPeak: peak, preCueMaxDb: db(pre) });
    }
    const main = cases.filter((c) => c.rate === 1 && c.lead >= 0.1);
    return {
      cases,
      note: '0.2秒の時点で cue を呼び、lead 秒後（output 指定）に頭出しの拍を鳴らす。lead=0 は output を省いてすぐ始めた場合。合否は lead≥0.1秒・速度1で判定',
      rate1LeadGE100msMaxAbsLag: Math.max(...main.map((c) => Math.abs(c.lagSamples))),
      pass: main.every((c) => Math.abs(c.lagSamples) <= 1),
    };
  },

  /** 仕様のくせ：先の時刻（output）に変更を2つ続けて予約すると、1つ目が消える */
  async quirkFutureSchedule() {
    const clicks = clickTrain(128, 20);
    const res = {};
    const scen = {
      '1つだけ予約（+0.2秒に1.05倍）': [(d, ctx) => d.node.schedule({ rate: 1.05, output: ctx.currentTime + 0.2 })],
      '2つ予約（+0.2秒に1.05倍、+0.4秒に0.95倍）': [
        (d, ctx) => d.node.schedule({ rate: 1.05, output: ctx.currentTime + 0.2 }),
        (d, ctx) => d.node.schedule({ rate: 0.95, output: ctx.currentTime + 0.4 }),
      ],
    };
    for (const [label, fns] of Object.entries(scen)) {
      const t = quantize(3);
      const r = await renderOffline({
        signal: clicks.data, dur: 8,
        actions: [{ t: 0, fn: (d) => d.cue(0) }, ...fns.map((fn) => ({ t, fn }))],
      });
      // 意図した時間対応表：すべての予約が生きている場合
      const intended = [{ output: 0, input: 0, rate: 1, active: true }];
      const rates = [1.05, 0.95];
      fns.forEach((_, i) => {
        const o = t + 0.2 * (i + 1);
        const prev = intended[intended.length - 1];
        intended.push({ output: o, input: prev.input + (o - prev.output) * prev.rate, rate: rates[i], active: true });
      });
      const errs = clickErrors(r.out, FS, clicks, intended, { halfMs: 15, from: t - 0.5, to: t + 1.5 }).filter((e) => !e.missing);
      res[label] = {
        returnedSegments: r.segments.map((s) => ({ output: s.output, input: s.input, rate: s.rate })),
        clicksVsIntended: errs.map((e) => ({ intendedOutputSec: e.t, errMs: e.errMs })),
      };
    }
    return res;
  },

  /** K4（実時間）操作から音が変わるまで */
  async k4realtime({ trials = 30, rate = 1.08, lead = 0 } = {}) {
    const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
    await ctx.resume();
    const dur = trials * 1.2 + 4;
    const buf = toAudioBuffer(ctx, [sine(440, dur * 1.2 + 4)]);
    const rec = await createRecorder(ctx, dur + 4);
    const deck = await Deck.create(ctx, buf, { channels: 1 });
    deck.connect(rec.node);
    deck.rate = rate;
    deck.keylock = true;
    await deck.cue(0);
    await sleep(1000);
    const calls = [];
    const rand = rng(3);
    for (let i = 0; i < trials; i++) {
      await sleep(600 + rand() * 400);
      const callCtx = ctx.currentTime;
      const ts = ctx.getOutputTimestamp();
      const p = performance.now();
      const seg = await (lead ? deck.setKeylock(!deck.keylock, callCtx + lead) : deck.setKeylock(!deck.keylock));
      calls.push({ callCtx, perf: p, tsCtx: ts.contextTime, tsPerf: ts.performanceTime, applied: seg.output, toOff: !deck.keylock });
    }
    await sleep(800);
    const info = { baseLatency: ctx.baseLatency, outputLatency: ctx.outputLatency };
    const pstats = ctx.playbackStats ? ctx.playbackStats.toJSON() : null;
    await ctx.close();
    // 1周期ごとの周波数
    const x = rec.data;
    const n = rec.lastFrame - rec.firstFrame;
    const zc = [];
    for (let i = 1; i < n; i++) if (x[i - 1] < 0 && x[i] >= 0) zc.push(i - 1 + -x[i - 1] / (x[i] - x[i - 1]));
    const cyc = zc.slice(1).map((z, i) => ({ t: (rec.firstFrame + z) / FS, f: FS / (z - zc[i]) }));
    const mid = (440 + 440 * rate) / 2;
    const res = calls.map((c) => {
      const above = c.toOff; // オフになると高くなる
      let idx = cyc.findIndex((q) => q.t > c.callCtx - 0.05);
      let found = null;
      for (let i = idx; i < cyc.length - 3; i++) {
        if (cyc[i].t > c.callCtx + 1) break;
        const ok = (q) => (above ? q.f > mid : q.f < mid);
        if (ok(cyc[i]) && ok(cyc[i + 1]) && ok(cyc[i + 2])) { found = cyc[i].t; break; }
      }
      return found === null ? null : {
        fromCallMs: (found - c.callCtx) * 1000,
        fromAppliedMs: (found - c.applied) * 1000,
        callToAppliedMs: (c.applied - c.callCtx) * 1000,
      };
    });
    const ok = res.filter(Boolean);
    return {
      leadSec: lead, trials, detected: ok.length,
      fromCallMs: stats(ok.map((r) => r.fromCallMs)),
      fromAppliedMs: stats(ok.map((r) => r.fromAppliedMs)),
      callToAppliedMs: stats(ok.map((r) => r.callToAppliedMs)),
      contextLatency: info,
      playbackStats: pstats,
      note: 'fromCallMs は main スレッドで読んだ ctx.currentTime から、録音上で周波数が切り替わった時刻まで。スピーカーまでの遅延（baseLatency+outputLatency）は含まない',
    };
  },

  /** K6（描き出し）：2デッキ＋EQの処理の重さ（実時間の何倍で描き出せるか） */
  async k6offline({ dur = 60 } = {}) {
    const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: dur * FS, sampleRate: FS });
    const tr = makeTrack(dur * 1.2 + 2);
    const decks = [];
    for (let i = 0; i < 2; i++) {
      const buf = toAudioBuffer(ctx, tr, FS);
      const d = await Deck.create(ctx, buf, { channels: 2 });
      eqChain(ctx, d.node, ctx.destination, 0.5);
      d.rate = i ? 1.03 : 0.97;
      await d.cue(0);
      decks.push(d);
    }
    for (let t = 1; t < dur - 1; t += 0.5) {
      ctx.suspend(quantize(t)).then(async () => {
        for (const d of decks) await d.setRate(r4(d.rate + (Math.random() - 0.5) * 0.002));
        ctx.resume();
      });
    }
    const t0 = performance.now();
    await ctx.startRendering();
    const wall = (performance.now() - t0) / 1000;
    return { dur, wallSec: wall, realtimeFactor: dur / wall, note: '2デッキ・ステレオ・3バンドEQ（Biquad×3）・0.5秒ごとに速度変更' };
  },

  /** K6（実時間）：2デッキ＋EQで dur 秒、playbackStats で音切れを数える */
  async k6realtime({ dur = 600 } = {}) {
    const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
    await ctx.resume();
    const tr = makeTrack(Math.min(dur, 360) + 5);
    const decks = [];
    const master = new GainNode(ctx, { gain: 0.5 });
    master.connect(ctx.destination);
    const xf = [];
    for (let i = 0; i < 2; i++) {
      const buf = toAudioBuffer(ctx, tr, FS);
      const d = await Deck.create(ctx, buf, { channels: 2 });
      xf.push(eqChain(ctx, d.node, master, 0.5));
      d.rate = i ? 1.03 : 0.97;
      await d.node.schedule({ active: true, input: 0, rate: d.rate, semitones: 0, loopStart: 0, loopEnd: 350 });
      decks.push(d);
    }
    const c0 = ctx.currentTime, p0 = performance.now();
    let maxDrift = 0;
    const samples = [];
    while (ctx.currentTime - c0 < dur) {
      await sleep(1000);
      for (const d of decks) d.setRate(r4(Math.min(1.08, Math.max(0.92, d.rate + (Math.random() - 0.5) * 0.004))));
      const ph = (ctx.currentTime - c0) / 20;
      xf[0].gain.setTargetAtTime(Math.cos(ph) * 0.5 + 0.5, ctx.currentTime, 0.1);
      xf[1].gain.setTargetAtTime(0.5 - Math.cos(ph) * 0.5, ctx.currentTime, 0.1);
      const drift = (performance.now() - p0) / 1000 - (ctx.currentTime - c0);
      maxDrift = Math.max(maxDrift, Math.abs(drift));
      if (samples.length % 30 === 0) samples.push({ t: ctx.currentTime - c0, stats: ctx.playbackStats?.toJSON() });
      else samples.push({ t: ctx.currentTime - c0 });
    }
    await sleep(1500);
    const finalStats = ctx.playbackStats?.toJSON();
    await ctx.close();
    return { dur, finalStats, maxClockDriftSec: maxDrift, checkpoints: samples.filter((s) => s.stats) };
  },

  /** K6 の陽性対照：音声スレッドをわざと重くして、playbackStats が音切れを数えるか確かめる */
  async k6control({ dur = 6, spinMs = 4 } = {}) {
    const ctx = new AudioContext({ sampleRate: FS, latencyHint: 'interactive' });
    await ctx.resume();
    const code = `class Spin extends AudioWorkletProcessor { constructor(o){super(); this.on=false; this.port.onmessage=(e)=>{this.on=e.data;};}
      process(i, o) { if (this.on) { const t = Date.now(); while (Date.now() - t < ${spinMs}) {} } return true; } }
      registerProcessor('spin', Spin);`;
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    const node = new AudioWorkletNode(ctx, 'spin');
    node.connect(ctx.destination);
    const osc = new OscillatorNode(ctx); osc.connect(ctx.destination); osc.start();
    await sleep(2000);
    const before = ctx.playbackStats?.toJSON();
    node.port.postMessage(true);
    await sleep(dur * 1000);
    node.port.postMessage(false);
    await sleep(2000);
    const after = ctx.playbackStats?.toJSON();
    await ctx.close();
    return { spinMsPerQuantum: spinMs, quantumMs: (128 / FS) * 1000, before, after };
  },

  /** K6 メモリ：6分のステレオ曲（48kHz）を3曲読み込む。値は runner が Chrome のプロセスの RSS を測る */
  async k6memoryLoad({ songs = 3, minutes = 6 } = {}) {
    const ctx = new AudioContext({ sampleRate: FS });
    window.__keep = { ctx, decks: [] };
    const len = minutes * 60;
    const base = makeTrack(30);
    for (let s = 0; s < songs; s++) {
      // 30秒の素材を並べて6分にする（生成時間の節約）
      const chans = [0, 1].map((c) => {
        const x = new Float32Array(len * FS);
        for (let o = 0; o < x.length; o += base[c].length) x.set(base[c].subarray(0, Math.min(base[c].length, x.length - o)), o);
        return x;
      });
      const buf = toAudioBuffer(ctx, chans, FS);
      const d = await Deck.create(ctx, buf, { channels: 2 });
      window.__keep.decks.push({ buf, d });
    }
    // 一時的な配列を回収してから測る（--js-flags=--expose-gc で起動したとき）
    if (window.gc) window.gc();
    await sleep(1000);
    if (window.gc) window.gc();
    return { songs, minutes, bytesPerSongAudioBuffer: len * FS * 2 * 4, note: 'AudioBuffer（波形用）と、worklet に渡した複製の2つを持つ' };
  },

  /** K7 の数値の手がかり：ドラムの立ち上がりの前に漏れる音（プリエコー） */
  async k7metrics() {
    const bpm = 128;
    const loop = drumLoop(bpm, 12);
    const beat = 60 / bpm;
    const res = [];
    for (let [rate, keylock] of [['元の音', null], [1, true], [1.08, true], [0.92, true], [1.08, false], [0.92, false]]) {
      const r = rate === '元の音'
        ? { out: loop }
        : await renderOffline({ signal: loop, dur: 8, actions: [{ t: 0, fn: (d) => { d.rate = rate; d.keylock = keylock; return d.cue(0); } }] });
      if (rate === '元の音') rate = 1;
      const pre = [], rise = [];
      for (let k = 2; k < 12; k++) {
        const t = (k * beat) / rate;
        const i = Math.round(t * FS);
        if (i + 0.05 * FS > r.out.length) break;
        const before = rmsFrames(r.out, Math.round(0.02 * FS), i - Math.round(0.022 * FS), i - Math.round(0.002 * FS))[0];
        const after = rmsFrames(r.out, Math.round(0.02 * FS), i, i + Math.round(0.02 * FS))[0];
        pre.push(db(before) - db(after));
        // 立ち上がり：絶対値の包絡が最大の10%から90%に達するまで
        let peak = 0;
        for (let j = i - 960; j < i + 1440; j++) peak = Math.max(peak, Math.abs(r.out[j]));
        let t10 = null, t90 = null;
        for (let j = i - 960; j < i + 1440; j++) {
          const v = Math.abs(r.out[j]);
          if (t10 === null && v > 0.1 * peak) t10 = j;
          if (t90 === null && v > 0.9 * peak) { t90 = j; break; }
        }
        rise.push(((t90 - t10) / FS) * 1000);
      }
      res.push({ label: keylock === null ? '元の音' : `${rate}倍・キーロック${keylock ? 'オン' : 'オフ'}`, preEchoDb: stats(pre), riseMs: stats(rise) });
    }
    return { cases: res, note: 'preEchoDb：拍の直前20msのRMS − 直後20msのRMS（dB）。小さいほど立ち上がり前の漏れが少ない' };
  },
};

function makeTrack(sec) {
  const d = drumLoop(124, sec);
  const v = voiceLike(Math.min(sec, 40));
  const L = new Float32Array(d.length), R = new Float32Array(d.length);
  for (let i = 0; i < d.length; i++) {
    const vv = v[i % v.length] * 0.4;
    L[i] = 0.7 * d[i] + vv;
    R[i] = 0.6 * d[i] + vv;
  }
  return [L, R];
}

function eqChain(ctx, src, dest, gain) {
  const low = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 250, gain: -3 });
  const mid = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1000, Q: 0.7, gain: 0 });
  const high = new BiquadFilterNode(ctx, { type: 'highshelf', frequency: 2500, gain: 2 });
  const g = new GainNode(ctx, { gain });
  src.connect(low).connect(mid).connect(high).connect(g).connect(dest);
  return g;
}

window.K = K;
/** 測定を1つ実行する。opts.configure があれば、描き出しの signalsmith-stretch にその設定を使う */
window.run = async (name, opts = {}) => {
  setDefaultConfigure(opts.configure);
  const r = await K[name](opts);
  return { configure: opts.configure || null, ...r };
};
window.ready = true;
