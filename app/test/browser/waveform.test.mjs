// U-2 波形：小節線の画素の位置、1フレームの描画時間、gallery のエラー0とスクリーンショット。
// 合成データは src/gallery/waveform.ts のもの（track/grid.ts には依存しない）。
import assert from 'node:assert/strict';

export const timeout = 180000;

async function pixelTest(ctx, dpr) {
  const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1000, height: 700, deviceScaleFactor: dpr } });
  const result = await page.evaluate(async () => {
    const { mountWaveformView, secToX } = await import('/src/ui/waveformView.ts');
    const W = 800, H = 140, windowSec = 16, pos = 20.0;
    const box = document.createElement('div');
    box.style.cssText = `width:${W}px;height:${H}px;position:fixed;left:0;top:0;background:transparent`;
    document.body.appendChild(box);
    const handle = mountWaveformView(box, {});
    const canvas = box.querySelector('canvas');
    const g = canvas.getContext('2d');
    // 波形は無音（0）にして、背景の上の小節線の画素だけを見る。level は 1／8／16／32 を1本ずつ、再生位置の近くを避けて置く
    const n = 36000;
    const silent = { pointsPerSec: 100, low: new Float32Array(n), mid: new Float32Array(n), high: new Float32Array(n) };
    const bars = [
      { sec: pos - 6, level: 1, bar: 5 }, { sec: pos - 3, level: 8, bar: 9 },
      { sec: pos + 2.5, level: 16, bar: 17 }, { sec: pos + 6, level: 32, bar: 33 },
    ];
    const render = (p) => handle.update({ waveform: silent, positionSec: p, windowSec, bars, deckColor: '#1F3A6E' });
    render(pos);
    const dprNow = window.devicePixelRatio;
    const row = Math.round(H * dprNow * 0.6);     // 小節線の高さの中ほど（番号の下地より下）
    const rowAlpha = () => {
      const w = canvas.width;
      const d = g.getImageData(0, row, w, 1).data;
      const a = new Array(w);
      for (let x = 0; x < w; x++) a[x] = d[x * 4 + 3];
      return a;
    };
    const out = { dpr: dprNow, canvasW: canvas.width, cssW: canvas.getBoundingClientRect().width, lines: [], scrolled: null, playhead: null };
    const a0 = rowAlpha();
    for (const b of bars) {
      const xDev = secToX(b.sec, pos, windowSec, W) * dprNow;
      // その位置から左右に、不透明（alpha>0）の連続の幅を測る
      const x = Math.round(xDev);
      let l = x, r = x;
      while (l > 0 && a0[l - 1] > 0) l--;
      while (r < a0.length - 1 && a0[r + 1] > 0) r++;
      out.lines.push({ level: b.level, expectedX: xDev, hitAtExpected: a0[Math.floor(xDev)] > 0 || a0[Math.round(xDev)] > 0, left: l, right: r, widthDev: r - l + 1, centerDev: (l + r + 1) / 2,
        alphaAtCenter: a0[Math.min(a0.length - 1, Math.round((l + r) / 2))],
        farLeft: a0[Math.max(0, l - 4)], farRight: a0[Math.min(a0.length - 1, r + 4)] });
    }
    // 再生位置の線は中央
    const cxDev = canvas.width / 2;
    out.playhead = { hit: a0[Math.round(cxDev)] > 0 || a0[Math.round(cxDev) - 1] > 0 };
    // 再生位置を 1 秒進めると、小節線は 1 秒ぶん左に動く
    render(pos + 1);
    const a1 = rowAlpha();
    const x1 = Math.round(secToX(bars[2].sec, pos + 1, windowSec, W) * dprNow);
    out.scrolled = { x1, hit: a1[x1] > 0 || a1[x1 - 1] > 0, oldHit: a1[Math.round(secToX(bars[2].sec, pos, windowSec, W) * dprNow)] > 0, shiftPx: (W / windowSec) * dprNow };
    handle.destroy();
    box.remove();
    return out;
  });
  console.log(`    dpr ${dpr}:`, JSON.stringify(result.lines.map((l) => ({ level: l.level, x: +l.expectedX.toFixed(1), widthDev: l.widthDev, centerDev: l.centerDev }))));
  assert.equal(result.dpr, dpr);
  assert.equal(result.canvasW, 800 * dpr, 'canvas の幅が CSS 幅 × dpr');
  const widths = [];
  for (const l of result.lines) {
    assert.ok(l.hitAtExpected, `level ${l.level} の小節線が x=${l.expectedX.toFixed(1)} にない`);
    // 線の中心が予定の x から 1 デバイス画素以内
    assert.ok(Math.abs(l.centerDev - l.expectedX) <= 1, `level ${l.level}: 線の中心 ${l.centerDev} と予定 ${l.expectedX.toFixed(2)} が1画素以上ずれている`);
    assert.equal(l.farLeft, 0, `level ${l.level}: 線の左に余計な画素`);
    assert.equal(l.farRight, 0, `level ${l.level}: 線の右に余計な画素`);
    widths.push(l.widthDev);
  }
  // 1 < 8 < 16 ≦ 32 の順に太い（16 と 32 はどちらも太い）
  assert.ok(widths[0] <= widths[1] && widths[1] < widths[2] && widths[2] <= widths[3], `太さの順が違う: ${widths}`);
  assert.ok(widths[2] >= 2 * dpr, `16 の線が太くない: ${widths[2]}`);
  assert.ok(result.playhead.hit, '再生位置の線が中央にない');
  assert.ok(result.scrolled.hit, '1秒進めたあとの小節線の位置が違う');
  assert.ok(!result.scrolled.oldHit, '1秒進めたのに前の位置に線が残っている');
  assert.deepEqual(errors, []);
}

export const tests = {
  '小節線の画素が予定の x にある（dpr 1）': (ctx) => pixelTest(ctx, 1),
  '小節線の画素が予定の x にある（dpr 2）': (ctx) => pixelTest(ctx, 2),

  '波形の再生済みは濃く、未再生は薄い。3帯域の色が出る': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html');
    const r = await page.evaluate(async () => {
      const { mountWaveformView } = await import('/src/ui/waveformView.ts');
      const box = document.createElement('div');
      box.style.cssText = 'width:600px;height:120px;position:fixed;left:0;top:0';
      document.body.appendChild(box);
      const h = mountWaveformView(box, {});
      const n = 3000;
      // 低だけ・中だけ・高だけを、時間で分けて並べる（0〜10秒：低、10〜20：中、20〜30：高）
      const low = new Float32Array(n), mid = new Float32Array(n), high = new Float32Array(n);
      for (let i = 0; i < 1000; i++) low[i] = 0.8;
      for (let i = 1000; i < 2000; i++) mid[i] = 0.8;
      for (let i = 2000; i < 3000; i++) high[i] = 0.8;
      const wf = { pointsPerSec: 100, low, mid, high };
      const g = box.querySelector('canvas').getContext('2d');
      const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data);
      const y = 60;
      const read = (pos) => { h.update({ waveform: wf, positionSec: pos, windowSec: 20, bars: [], deckColor: '#1F3A6E' }); return { played: px(150, y), unplayed: px(450, y) }; };
      const lowV = read(10);     // 中央＝10秒。左150px＝5秒（低、再生済み）、右450px＝15秒（中、未再生）
      const w2 = read(20);       // 左150px＝15秒（中、再生済み）、右450px＝25秒（高、未再生）
      return { lowPlayed: lowV.played, midUnplayed: lowV.unplayed, midPlayed: w2.played, highUnplayed: w2.unplayed };
    });
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    // 3色が互いに違う
    const hue = (c) => c.slice(0, 3).join(',');
    assert.notEqual(hue(r.lowPlayed), hue(r.midPlayed));
    assert.notEqual(hue(r.midPlayed), hue(r.highUnplayed));
    for (const c of Object.values(r)) assert.equal(c[3], 255, '波形の画素が不透明でない');
    // 同じ帯域（中）で、再生済みのほうが未再生より暗い
    assert.ok(lum(r.midPlayed) < lum(r.midUnplayed), `再生済み ${lum(r.midPlayed)} は未再生 ${lum(r.midUnplayed)} より暗いはず`);
    assert.deepEqual(errors, []);
  },

  '6分の曲相当で1フレームの描画が平均4ms以下': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1440, height: 900, deviceScaleFactor: 2 } });
    const r = await page.evaluate(async () => {
      const { mountWaveformView } = await import('/src/ui/waveformView.ts');
      const gal = await import('/src/gallery/waveform.ts');
      const track = gal.makeSyntheticTrack({ bpm: 128, durationSec: 360, pointsPerSec: 100 });
      const drift = gal.makeSyntheticDrift(track);
      const box = document.createElement('div');
      box.style.cssText = 'width:1360px;height:200px;position:fixed;left:0;top:0';
      document.body.appendChild(box);
      const h = mountWaveformView(box, {});
      const g = box.querySelector('canvas').getContext('2d');
      const props = (pos, windowSec) => ({ waveform: track.waveform, positionSec: pos, windowSec, bars: track.bars, beats: track.beats, drift, deckColor: '#1F3A6E' });
      // 1ラウンド＝frames 枚の平均。マシンが他のブラウザで混んでいても測れるよう、ラウンドを繰り返して最良のラウンドの平均を取る
      const round = (windowSec, frames, flush, from) => {
        const t0 = performance.now();
        for (let i = 0; i < frames; i++) {
          h.update(props(from + i * 0.016, windowSec));
          if (flush) g.getImageData(0, 0, 1, 1);          // 描画を確定させる（ラスタライズ待ちを含める）
        }
        return (performance.now() - t0) / frames;
      };
      const run = (windowSec, flush) => {
        for (let i = 0; i < 30; i++) h.update(props(10 + i * 0.016, windowSec));      // ウォームアップ
        const rounds = [];
        for (let r = 0; r < 8; r++) rounds.push(round(windowSec, 60, flush, 20 + r * 30));
        rounds.sort((a, b) => a - b);
        return { windowSec, best: +rounds[0].toFixed(2), median: +rounds[4].toFixed(2), worst: +rounds[7].toFixed(2) };
      };
      h.update(props(10, 16));
      const out = { dpr: devicePixelRatio, canvas: [box.querySelector('canvas').width, box.querySelector('canvas').height], points: track.waveform.low.length, bars: track.bars.length };
      out.js16 = run(16, false);
      out.flush16 = run(16, true);
      out.flush60 = run(60, true);
      out.flush4 = run(4, true);
      return out;
    });
    console.log('    ', JSON.stringify(r));
    // 条件：6分の曲（36000点）、1360×200 CSS px（dpr 2 で 2720×400）、16秒の幅、読み戻しで描画を確定させた時間の平均（8ラウンドのうち最良。他のプロセスで混んでいるマシンでの揺れを除くため）
    assert.ok(r.flush16.best <= 4, `16秒の幅の平均 ${r.flush16.best.toFixed(2)}ms > 4ms`);
    assert.ok(r.flush60.best <= 4, `60秒の幅の平均 ${r.flush60.best.toFixed(2)}ms > 4ms`);
    assert.deepEqual(errors, []);
  },

  'リサイズに追従する': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1000, height: 700, deviceScaleFactor: 2 } });
    const r = await page.evaluate(async () => {
      const { mountWaveformView } = await import('/src/ui/waveformView.ts');
      const gal = await import('/src/gallery/waveform.ts');
      const track = gal.makeSyntheticTrack();
      const box = document.createElement('div');
      box.style.cssText = 'width:400px;height:100px;position:fixed;left:0;top:0';
      document.body.appendChild(box);
      const h = mountWaveformView(box, {});
      h.update({ waveform: track.waveform, positionSec: 30, windowSec: 16, bars: track.bars, deckColor: '#1F3A6E' });
      const c = box.querySelector('canvas');
      const before = [c.width, c.height];
      box.style.width = '700px'; box.style.height = '150px';
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
      const g = c.getContext('2d');
      const d = g.getImageData(c.width - 40, 0, 20, c.height).data;      // 広がった右端にも描かれている
      let painted = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) painted++;
      return { before, after: [c.width, c.height], painted };
    });
    assert.deepEqual(r.before, [800, 200]);
    assert.deepEqual(r.after, [1400, 300]);
    assert.ok(r.painted > 0, 'リサイズ後の右端が描かれていない');
    assert.deepEqual(errors, []);
  },

  'gallery の波形の節：エラー0とスクリーンショット': async (ctx) => {
    const { page, errors } = await ctx.open('/gallery.html', { viewport: { width: 1200, height: 1000, deviceScaleFactor: 2 } });
    const canvases = await page.$$eval('#gallery-waveform canvas', (cs) => cs.map((c) => [c.width, c.height]));
    assert.ok(canvases.length >= 5, `canvas が ${canvases.length} 個`);
    for (const [w, h] of canvases) assert.ok(w > 100 && h > 50, `canvas が潰れている ${w}x${h}`);
    // 描かれている（全部の canvas で不透明な画素がある）
    const painted = await page.$$eval('#gallery-waveform canvas', (cs) => cs.map((c) => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return n;
    }));
    for (const n of painted) assert.ok(n > 500, `描かれた画素が少ない: ${painted}`);
    const box = await (await page.$('section[data-gallery="waveform"]')).boundingBox();
    const file = await ctx.saveShot(page, 'gallery-waveform', { clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } });
    console.log(`    saved ${file}`);
    assert.deepEqual(errors, []);
  },
};
