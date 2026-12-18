// A-2：EQ とミキサー（audio/eq.ts、audio/mixer.ts）。OfflineAudioContext で測る。
// E3 の再現（LR8 で全帯域0のとき ±1dB、絞り切りで帯域の中心が −60dB 以下）、クロスフェーダーの等パワー、種類の切り替えの無音。
// 測定部品は test/support/mixer-measure.mjs（ページの中で動く）。
import assert from 'node:assert/strict';

const BLANK = '/test/support/blank.html';
export const timeout = 180000;

// 帯域の中心＝帯域の両端の幾何平均（20Hz〜250Hz〜2.5kHz〜20kHz）
const CENTERS = [Math.sqrt(20 * 250), Math.sqrt(250 * 2500), Math.sqrt(2500 * 20000)];

/** blank.html を開き、fn をページの中で実行する。fn(m) の m は mixer-measure.mjs の export */
async function inPage(ctx, fn, arg) {
  const { page, errors } = await ctx.open(BLANK);
  try {
    const result = await page.evaluate(
      async (src, a) => {
        const m = await import('/test/support/mixer-measure.mjs');
        return await new Function('m', 'a', `return (${src})(m, a)`)(m, a);
      },
      fn.toString(), arg,
    );
    assert.deepEqual(errors, []);
    return result;
  } finally { await page.close(); }
}

const r2 = (x) => Math.round(x * 100) / 100;

export const tests = {
  '中心の周波数は 70.7／790.6／7071 Hz': () => {
    assert.deepEqual(CENTERS.map((c) => Math.round(c * 10) / 10), [70.7, 790.6, 7071.1]);
  },

  'LR8・全帯域0：20Hz〜20kHz が ±1dB（E3-1）': async (ctx) => {
    const r = await inPage(ctx, async (m) => {
      const meas = await m.measureImpulse({ order: 8 });
      return meas.flat(20, 20000);
    });
    console.log(`    LR8 flat: min ${r2(r.min)} dB, max ${r2(r.max)} dB`);
    assert.ok(r.min > -1 && r.max < 1, `${r.min}〜${r.max}`);
  },

  'LR4 でも全帯域0で ±1dB': async (ctx) => {
    const r = await inPage(ctx, async (m) => (await m.measureImpulse({ order: 4 })).flat(20, 20000));
    console.log(`    LR4 flat: min ${r2(r.min)} dB, max ${r2(r.max)} dB`);
    assert.ok(r.min > -1 && r.max < 1, `${r.min}〜${r.max}`);
  },

  'LR8・各帯域 −1：帯域の中心が −60dB 以下で、他の帯域は素通し（E3-2）': async (ctx) => {
    const r = await inPage(ctx, async (m) => {
      const centers = [Math.sqrt(20 * 250), Math.sqrt(250 * 2500), Math.sqrt(2500 * 20000)];
      const out = [];
      for (const band of [0, 1, 2]) {
        const meas = await m.measureImpulse({ order: 8, eq: [[band, -1]] });
        out.push({ band, centers: centers.map((c) => meas.at(c)) });
      }
      return out;
    });
    for (const { band, centers } of r) {
      console.log(`    band ${band} = -1: 70.7Hz ${r2(centers[0])} dB, 790.6Hz ${r2(centers[1])} dB, 7071Hz ${r2(centers[2])} dB`);
      assert.ok(centers[band] <= -60, `帯域${band}の中心が ${centers[band]} dB`);
      // 絞っていない帯域の中心は ±1dB（他の帯域を巻き込まない）
      centers.forEach((db, i) => { if (i !== band) assert.ok(Math.abs(db) < 1, `帯域${band}を絞ったとき帯域${i}の中心が ${db} dB`); });
    }
  },

  'LR4 は絞り切っても −60dB に届かない（E3-2 の不合格の再現。既定を LR8 にした理由）': async (ctx) => {
    const r = await inPage(ctx, async (m) => {
      const centers = [Math.sqrt(20 * 250), Math.sqrt(250 * 2500), Math.sqrt(2500 * 20000)];
      const out = [];
      for (const band of [0, 1, 2]) out.push((await m.measureImpulse({ order: 4, eq: [[band, -1]] })).at(centers[band]));
      return out;
    });
    console.log(`    LR4 kill centers: ${r.map(r2).join(', ')} dB`);
    for (const db of r) assert.ok(db > -60 && db < -30, `${db}`);
  },

  'クロスフェーダー：0.5 で A・B とも −3dB（±0.5）、0 と 1 で端': async (ctx) => {
    const r = await inPage(ctx, async (m) => {
      const f = 1000;
      const tone = (deck, crossfader) => m.measureToneDb({ freq: f, deck, crossfader });
      return {
        a0: await tone('A', 0), b0: await tone('B', 0),
        aMid: await tone('A', 0.5), bMid: await tone('B', 0.5),
        a1: await tone('A', 1), b1: await tone('B', 1),
        aQ: await tone('A', 0.25), bQ: await tone('B', 0.75),
      };
    });
    console.log(`    xf=0: A ${r2(r.a0)} B ${r2(r.b0)} / xf=0.5: A ${r2(r.aMid)} B ${r2(r.bMid)} / xf=1: A ${r2(r.a1)} B ${r2(r.b1)} / A@0.25 ${r2(r.aQ)} B@0.75 ${r2(r.bQ)}`);
    assert.ok(Math.abs(r.a0) < 0.2 && r.b0 < -60, 'xf=0 は A だけ');
    assert.ok(Math.abs(r.b1) < 0.2 && r.a1 < -60, 'xf=1 は B だけ');
    assert.ok(Math.abs(r.aMid + 3.01) < 0.5, `A@0.5 = ${r.aMid}`);
    assert.ok(Math.abs(r.bMid + 3.01) < 0.5, `B@0.5 = ${r.bMid}`);
    // 等パワー：cos(π/8) = −0.69dB、sin(3π/8) も同じ
    assert.ok(Math.abs(r.aQ + 0.69) < 0.3 && Math.abs(r.bQ + 0.69) < 0.3);
  },

  'チャンネルフェーダー：0.5 で −6dB、0 で無音（A・B が独立）': async (ctx) => {
    const r = await inPage(ctx, async (m) => {
      const run = async (fader, deck) => {
        const { ctx: c, mixer, decks } = m.build({ seconds: 1.5 });
        mixer.setCrossfader(deck === 'A' ? 0 : 1);
        mixer.channels[deck].setFader(fader);
        const osc = new OscillatorNode(c, { frequency: 1000 }); osc.connect(decks[deck]); osc.start(0);
        const out = (await c.startRendering()).getChannelData(0);
        return m.dbOf(m.toneAmp(out, 1000, 1.0, 1.5));
      };
      return { a1: await run(1, 'A'), a05: await run(0.5, 'A'), a0: await run(0, 'A'), b05: await run(0.5, 'B') };
    });
    console.log(`    fader A=1 ${r2(r.a1)} dB, A=0.5 ${r2(r.a05)} dB, A=0 ${r.a0 < -100 ? '< -100' : r2(r.a0)} dB, B=0.5 ${r2(r.b05)} dB`);
    assert.ok(Math.abs(r.a1) < 0.2);
    assert.ok(Math.abs(r.a05 + 6.02) < 0.3 && Math.abs(r.b05 + 6.02) < 0.3);
    assert.ok(r.a0 < -80);
  },

  '位置の換算：isolator は 0〜2倍（−1 で完全に0）、eq は −26〜+6dB': async (ctx) => {
    const r = await inPage(ctx, async (m) => {
      const mod = await import('/src/audio/mixer.ts');
      const centerFreq = Math.sqrt(250 * 2500);
      const kinds = {};
      for (const [name, kind] of [['iso', 'isolator'], ['eq', 'eq']]) {
        kinds[name] = {};
        for (const pos of [-1, -0.5, 0, 0.5, 1]) {
          const tone = (seconds => m.measureToneDb({ freq: centerFreq, seconds, eq: [[1, pos]] }));
          if (kind === 'isolator') kinds[name][pos] = await tone(1.5);
          else {
            // eq 型：先に種類を切り替えてから測る（measureSwitch ではなく、切り替えの 0.05s 後に落ち着くので長めに回す）
            const { ctx: c, mixer, decks } = m.build({ seconds: 1.5 });
            mixer.setCrossfader(0);
            mixer.channels.A.setEqKind('eq');
            mixer.channels.A.setEq(1, pos);
            const osc = new OscillatorNode(c, { frequency: centerFreq }); osc.connect(decks.A); osc.start(0);
            const out = (await c.startRendering()).getChannelData(0);
            kinds[name][pos] = m.dbOf(m.toneAmp(out, centerFreq, 1.0, 1.5));
          }
        }
      }
      return { kinds, fns: [mod.posToIsolatorGain(-1), mod.posToIsolatorGain(0), mod.posToIsolatorGain(1), mod.posToIsolatorGain(5),
        mod.posToEqDb(-1), mod.posToEqDb(0), mod.posToEqDb(1), mod.posToEqDb(-9)] };
    });
    assert.deepEqual(r.fns, [0, 1, 2, 2, -26, 0, 6, -26]);
    console.log(`    isolator 790.6Hz: ${Object.entries(r.kinds.iso).map(([p, d]) => `${p}→${d < -100 ? '<-100' : r2(d)}`).join('  ')}`);
    console.log(`    eq       790.6Hz: ${Object.entries(r.kinds.eq).map(([p, d]) => `${p}→${r2(d)}`).join('  ')}`);
    const iso = r.kinds.iso, eq = r.kinds.eq;
    assert.ok(iso['-1'] < -60, `isolator −1 = ${iso['-1']}`);
    assert.ok(Math.abs(iso['0']) < 0.2);
    assert.ok(Math.abs(iso['-0.5'] - 20 * Math.log10(0.5)) < 0.3);
    assert.ok(Math.abs(iso['1'] - 6.02) < 0.3);
    assert.ok(Math.abs(eq['-1'] + 26) < 0.5, `eq −1 = ${eq['-1']}`);
    assert.ok(Math.abs(eq['0']) < 0.2);
    assert.ok(Math.abs(eq['1'] - 6) < 0.5, `eq +1 = ${eq['1']}`);
  },

  '種類の切り替え：無音 10ms 以下、音量は戻る（isolator→eq→isolator→eq）': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureSwitch({
      freq: 1000, seconds: 2.2,
      switches: [{ at: 0.4, kind: 'eq' }, { at: 0.9, kind: 'isolator' }, { at: 1.4, kind: 'eq' }],
    }));
    console.log(`    switch: longest silence ${r.longestSilenceMs} ms, min envelope ${r2(r.minEnvelopeDb)} dB, steady ${r2(r.steadyDb)} dB, final ${r2(r.finalDb)} dB`);
    assert.ok(r.longestSilenceMs <= 10, `無音 ${r.longestSilenceMs}ms`);
    assert.ok(r.minEnvelopeDb > -6, `切り替え中の落ち込み ${r.minEnvelopeDb} dB`);
    assert.ok(Math.abs(r.finalDb - r.steadyDb) < 0.5);
  },

  '種類の切り替え：帯域を絞った状態で切り替えても、EQ の位置は引き継がれる': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureSwitch({
      freq: 1000, seconds: 1.6, eq: [[0, -1], [2, -1]],       // 低・高を絞る（1kHz は中域なので素通し）
      switches: [{ at: 0.4, kind: 'eq' }, { at: 1.0, kind: 'isolator' }],
    }));
    console.log(`    switch (low/high cut): longest silence ${r.longestSilenceMs} ms, min envelope ${r2(r.minEnvelopeDb)} dB, final ${r2(r.finalDb)} dB`);
    assert.ok(r.longestSilenceMs <= 10);
    // 1kHz は中域：isolator では 0dB、EQ型では低・高の −26dB が中域に少し効くので、最後（isolator）は 0dB に戻る
    assert.ok(Math.abs(r.finalDb) < 0.5, `final ${r.finalDb}`);
  },

  '連続して切り替えても無音が出ない（前の入れ替えを待って次を始める）': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureSwitch({
      freq: 1000, seconds: 1.6,
      switches: [{ at: 0.4, kind: 'eq' }, { at: 0.42, kind: 'isolator' }, { at: 0.44, kind: 'eq' }],
    }));
    console.log(`    rapid: longest silence ${r.longestSilenceMs} ms, min envelope ${r2(r.minEnvelopeDb)} dB, final ${r2(r.finalDb)} dB`);
    assert.ok(r.longestSilenceMs <= 10);
    assert.ok(Math.abs(r.finalDb - r.steadyDb) < 0.5);
  },

  'Analyser：fftSize 2048、bandLevels は帯域ごとの出力レベル（1kHz の正弦波は中域に出る）': async (ctx) => {
    const r = await inPage(ctx, async (m) => ({
      open: await m.measureBandLevels({ freq: 1000, amp: 0.5 }),
      half: await m.measureBandLevels({ freq: 1000, amp: 0.5, fader: 0.5 }),
      cut: await m.measureBandLevels({ freq: 1000, amp: 0.5, eq: [[1, -1]] }),
      low: await m.measureBandLevels({ freq: 100, amp: 0.5 }),
      high: await m.measureBandLevels({ freq: 8000, amp: 0.5 }),
    }));
    const f = (a) => a.map((x) => Math.round(x * 1000) / 1000).join(', ');
    console.log(`    fft ${r.open.fftSize}; 1kHz amp0.5: A [${f(r.open.A)}] B [${f(r.open.B)}]; fader0.5: [${f(r.half.A)}]; mid cut: [${f(r.cut.A)}]; 100Hz: [${f(r.low.A)}]; 8kHz: [${f(r.high.A)}]`);
    assert.equal(r.open.fftSize, 2048);
    const rms = 0.5 / Math.SQRT2;
    const [lo, mid, hi] = r.open.A;
    assert.ok(Math.abs(mid / rms - 1) < 0.2, `mid ${mid}（期待 ${rms}）`);
    assert.ok(lo < mid * 0.05 && hi < mid * 0.05);
    assert.ok(r.open.B.every((x) => x < 0.001), 'B は無音');
    assert.ok(Math.abs(r.half.A[1] / mid - 0.5) < 0.1, 'フェーダー 0.5 で半分');
    assert.ok(r.cut.A[1] < mid * 0.01, '中域を絞ると中域のレベルが落ちる');
    assert.ok(r.low.A[0] > r.low.A[1] * 20 && r.low.A[0] > r.low.A[2] * 20, '100Hz は低域に');
    assert.ok(r.high.A[2] > r.high.A[0] * 20 && r.high.A[2] > r.high.A[1] * 20, '8kHz は高域に');
  },

  // ---- FIX-M：切り替えのあと、古い EQ が切り離される（切り替えるたびに双二次フィルタが18個ずつ残らない） ----
  // debugEqStats（mixer.ts のテスト用 export）で、チャンネル A につながっている EQ の数と双二次フィルタの合計を数える。
  // 期待：切り替え中は 2（古い＋新しい）、落ち着けば 1。LR8 の isolator＝18、EQ型＝3。10回切り替えても増えない。

  'EQ の切り離し（OfflineAudioContext）：10回切り替えても EQ は1つだけ残る。切り離しは ended だけが頼り': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureEqCleanup({ realtime: false, count: 10, gapMs: 200 }));
    console.log(`    offline 200ms間隔×10: 最大 ${Math.max(...r.trace.map((t) => t.stages))} 個, 最後 stages=${r.final.stages} biquads=${r.final.biquads} (${r.finalKind}), removedBy=${JSON.stringify(r.final.removedBy)}, pending=${r.final.pending}`);
    assert.equal(r.final.stages, 1);
    assert.equal(r.final.biquads, r.finalKind === 'isolator' ? 18 : 3);
    assert.equal(r.final.pending, 0);
    assert.ok(r.trace.every((t) => t.stages === 1), `各切り替えの直前に古い EQ が残っている: ${JSON.stringify(r.trace)}`);
    assert.deepEqual(r.final.removedBy, { ended: 10, timeout: 0 }, 'Offline では ended で10回とも切り離される');
  },

  'EQ の切り離し（OfflineAudioContext）：20ms 間隔で連続10回でも残らない': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureEqCleanup({ realtime: false, count: 10, gapMs: 20 }));
    console.log(`    offline 20ms間隔×10: 最大 ${Math.max(...r.trace.map((t) => t.stages))} 個（途中）, 最後 stages=${r.final.stages} biquads=${r.final.biquads}, removedBy=${JSON.stringify(r.final.removedBy)}`);
    assert.equal(r.final.stages, 1);
    assert.equal(r.final.biquads, r.finalKind === 'isolator' ? 18 : 3);
    assert.equal(r.final.pending, 0);
    // 連続のあいだは前の入れ替えを待つので、途中で古い EQ が溜まっても、いつも 10 個以内（切り替えの回数まで）で、最後には消える
    assert.ok(Math.max(...r.trace.map((t) => t.stages)) <= 11);
    assert.equal(r.final.removedBy.ended, 10);
  },

  'EQ の切り離し（実時間の AudioContext）：10回切り替えても EQ は1つだけ残る': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureEqCleanup({ realtime: true, count: 10, gapMs: 200 }));
    console.log(`    realtime 200ms間隔×10: 最大 ${Math.max(...r.trace.map((t) => t.stages))} 個, 最後 stages=${r.final.stages} biquads=${r.final.biquads} (${r.finalKind}), removedBy=${JSON.stringify(r.final.removedBy)}, ctx=${r.state}, 音の時刻で ${r2(r.ranSec)}s`);
    assert.equal(r.state, 'running');
    assert.equal(r.final.stages, 1);
    assert.equal(r.final.biquads, r.finalKind === 'isolator' ? 18 : 3);
    assert.equal(r.final.pending, 0);
    assert.ok(r.trace.every((t) => t.stages === 1), `各切り替えの直前に古い EQ が残っている: ${JSON.stringify(r.trace)}`);
    assert.equal(r.final.removedBy.ended + r.final.removedBy.timeout, 10);
  },

  'EQ の切り離し（実時間の AudioContext）：すぐ続けて10回切り替えても、落ち着けば1つだけ': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureEqCleanup({ realtime: true, count: 10, gapMs: 20, settleSec: 1.0 }));
    console.log(`    realtime 20ms間隔×10: 途中の最大 ${Math.max(...r.trace.map((t) => t.stages))} 個, 最後 stages=${r.final.stages} biquads=${r.final.biquads}, removedBy=${JSON.stringify(r.final.removedBy)}`);
    assert.equal(r.final.stages, 1);
    assert.equal(r.final.biquads, r.finalKind === 'isolator' ? 18 : 3);
    assert.equal(r.final.pending, 0);
    assert.equal(r.final.removedBy.ended + r.final.removedBy.timeout, 10);
  },

  'EQ の切り離し（実時間の AudioContext）：ended が来なくても、保険の setTimeout で切り離される': async (ctx) => {
    const r = await inPage(ctx, (m) => m.measureEqCleanup({ realtime: true, count: 10, gapMs: 200, suppressEnded: true }));
    console.log(`    realtime, onended を無効にして 200ms間隔×10: 最大 ${Math.max(...r.trace.map((t) => t.stages))} 個, 最後 stages=${r.final.stages} biquads=${r.final.biquads}, removedBy=${JSON.stringify(r.final.removedBy)}`);
    assert.equal(r.final.stages, 1);
    assert.equal(r.final.biquads, r.finalKind === 'isolator' ? 18 : 3);
    assert.deepEqual(r.final.removedBy, { ended: 0, timeout: 10 });
    assert.ok(r.trace.every((t) => t.stages === 1));
  },
};
