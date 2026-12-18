// A-1（audio/clock・timemap・deck・offset）のブラウザテスト。ヘッドレス Chrome＋vite の開発サーバー。
// 測定の本体は test/support/audio-harness.mjs（ページの中で動く）。ここでは数値を受け取って判定する。
//   S2：offsetMs（表示）と、書き出した音の実際のずれの差が ±3ms（docs/spikes/latency.md）
//   K8：頭出しのアタックの誤差 ±1ms、K5：キーロックの切り替えで位置の変化 ±2.1ms（docs/spikes/keylock.md）
//   メモリ：docs/specs/memory.md のテスト案 1〜3・6
import assert from 'node:assert/strict';

export const timeout = 240000;

const f = (v, d = 2) => (typeof v === 'number' ? v.toFixed(d) : String(v));
const log = (...a) => console.log('   ', ...a);

/** ハーネスのページを開いて、関数 name を args で呼び、結果を返す */
async function run(ctx, name, args = {}) {
  const { page, errors } = await ctx.open('/test/support/harness.html');
  const result = await page.evaluate(async (name, args) => {
    const H = await import('/test/support/audio-harness.mjs');
    return await H[name](args);
  }, name, args);
  assert.deepEqual(errors, [], 'ページにエラー');
  return result;
}

/** 同じページで、複数の条件を順に測る */
async function runMany(ctx, name, argsList) {
  const { page, errors } = await ctx.open('/test/support/harness.html');
  const results = await page.evaluate(async (name, argsList) => {
    const H = await import('/test/support/audio-harness.mjs');
    const out = [];
    for (const a of argsList) out.push(await H[name](a));
    return out;
  }, name, argsList);
  assert.deepEqual(errors, [], 'ページにエラー');
  return results;
}

export const tests = {
  'S2：ずれ 0／+5／+20／−10ms × 速度 1.0／1.04 で、offsetMs と実際のずれの差が ±3ms': async (ctx) => {
    const conds = [];
    for (const rate of [1.0, 1.04]) for (const off of [0, 5, 20, -10]) conds.push({ off, rateA: rate, rateB: rate });
    const results = await runMany(ctx, 's2Const', conds);
    for (const r of results) {
      const { off, rateA } = r.cond;
      const label = `ずれ ${off}ms・速度 ${rateA}`;
      log(`${label}：${r.pairs}組、実際の平均 ${f(r.actual.mean, 3)}ms、表示−実際 ${f(r.error.min, 3)}〜${f(r.error.max, 3)}ms`);
      assert.ok(r.pairs >= 20, `${label}：比べられた組が少ない（${r.pairs}）`);
      // 測定がずれの設定どおりに起きている（測定が空振りしていない）
      assert.ok(Math.abs(r.actual.mean - off) < 0.3, `${label}：実際のずれ ${r.actual.mean} が設定 ${off} と違う`);
      assert.ok(r.error.maxAbs <= 3, `${label}：表示と実際の差 ${r.error.maxAbs}ms > 3ms`);
    }
  },

  'S2：126BPM の B を 128/126 倍・キーロックなしで合わせたとき（+20ms）': async (ctx) => {
    const r = await run(ctx, 's2Const', { off: 20, bpmA: 128, bpmB: 126, rateB: 128 / 126, keylockB: false });
    log(`${r.pairs}組、実際の平均 ${f(r.actual.mean, 3)}ms、表示−実際 ${f(r.error.min, 3)}〜${f(r.error.max, 3)}ms`);
    assert.ok(r.pairs >= 20);
    assert.ok(Math.abs(r.actual.mean - 20) < 0.5);
    assert.ok(r.error.maxAbs <= 3, `差 ${r.error.maxAbs}ms`);
  },

  'S2：つまみを16msごとに動かし続ける（すぐ反映）あいだ、表示が実際について行く': async (ctx) => {
    const r = await run(ctx, 's2Ramp');
    log(`${r.cond.changes}回の変更、${r.pairs}組、実際 ${f(r.actual.min, 1)}〜${f(r.actual.max, 1)}ms を通過、表示−実際 ${f(r.error.min, 3)}〜${f(r.error.max, 3)}ms`);
    assert.ok(r.pairs >= 20);
    assert.ok(r.actual.max - r.actual.min > 50, 'ずれが動いていない（測定が空振り）');
    assert.ok(r.error.maxAbs <= 3, `差 ${r.error.maxAbs}ms`);
    assert.ok(r.segments >= r.cond.changes, `すぐ反映の区間が表から消えている（${r.segments}/${r.cond.changes}）`);
    assert.equal(r.finalRate, 1);
  },

  'S2：start の直後にすぐ反映の setRate／setKeylock を重ねても、頭出しが消えず、表示が合う': async (ctx) => {
    const r = await run(ctx, 's2StartThenKnob');
    log(`頭出し 出力 ${f(r.firstOutput, 4)}s・入力 ${r.firstInput}、${r.pairs}組、表示−実際 ${f(r.error.min, 3)}〜${f(r.error.max, 3)}ms`);
    assert.equal(r.firstInput, 0, '頭出しの位置が変わった（予約が消えて作り直された）');
    assert.ok(r.firstOutput >= 0.5 + 0.1, `頭出しの時刻 ${r.firstOutput}`);
    assert.equal(r.rateAt1, 1.04, '畳み込んだ速度が効いていない');
    assert.ok(r.pairs >= 8);
    assert.ok(r.error.maxAbs <= 3, `差 ${r.error.maxAbs}ms`);
  },

  'K8：頭出しのアタックの誤差が ±1ms（拍 1・4・17・64、時刻の端数、速度 1.0／1.04）': async (ctx) => {
    const conds = [];
    for (const rate of [1, 1.04]) for (const k of [1, 4, 17, 64]) {
      // T：128サンプルの境目、境目＋37サンプル、別の境目＋37サンプル
      for (const T of [0.2, 0.2 + 37 / 48000, 0.3 + 37 / 48000]) conds.push({ k, T, rate });
    }
    conds.push({ k: 4, atOmitted: true });
    conds.push({ k: 4, atOmitted: true, rate: 1.04, keylock: false });
    const results = await runMany(ctx, 'k8', conds);
    let worst = 0;
    results.forEach((r, i) => {
      const c = conds[i];
      const label = `拍${c.k}・T=${c.T ?? '省略'}・速度${c.rate ?? 1}`;
      worst = Math.max(worst, Math.abs(r.errMs));
      assert.ok(Math.abs(r.errMs) <= 1, `${label}：アタックの誤差 ${r.errMs}ms`);
      assert.ok(r.peak >= 0.5, `${label}：頭の拍が欠けている（最初のクリックの大きさ ${r.peak}、元は0.8）`);
      assert.equal(r.segInput, r.beatInput, `${label}：予約した入力位置が違う`);
      if (c.atOmitted) assert.ok(r.when >= 0.1 - 1e-9, `${label}：at 省略時は now+0.1 以上（${r.when}）`);
    });
    log(`${results.length}条件、アタックの誤差の最大 ${f(worst, 3)}ms（at 省略時の頭出し：出力 ${f(results.at(-2).when, 3)}s）`);
  },

  'K5：キーロックの切り替え（12回、速度 1.08・0.92）で、位置の変化が ±2.1ms 以内': async (ctx) => {
    const results = await runMany(ctx, 'k5', [{ rate: 1.08 }, { rate: 0.92 }]);
    for (const [i, r] of results.entries()) {
      const rate = [1.08, 0.92][i];
      log(`速度 ${rate}：${r.clicks}クリック、切り替えをまたぐ組 ${r.toggledPairs}、前後の差 ${f(r.toggled.min, 3)}〜${f(r.toggled.max, 3)}ms（切り替えなしの組 ${f(r.plain.min, 3)}〜${f(r.plain.max, 3)}ms）`);
      assert.ok(r.toggledPairs >= 8, `切り替えをまたぐ組が少ない（${r.toggledPairs}）`);
      assert.ok(r.toggled.maxAbs <= 2.1, `速度${rate}：切り替え前後の位置の変化 ${r.toggled.maxAbs}ms > 2.1ms`);
      assert.ok(r.err.maxAbs <= 3, `速度${rate}：表の位置と実際のクリックの差 ${r.err.maxAbs}ms`);
      assert.ok(r.continuous, `速度${rate}：切り替えで表の入力位置が飛んだ`);
      assert.equal(r.segments, 13, '切り替えごとに区間が1つ増える（頭出し＋12回）');
    }
  },

  'メモリ案1：load を重ねると「止める → dropBuffers → addBuffers（転送）」の順で、AudioBuffer は空になる': async (ctx) => {
    const r = await run(ctx, 'memoryOrder');
    r.result.forEach((x, i) => {
      const label = `${i + 1}回目`;
      assert.deepEqual(x.calls.map((c) => c.name), ['schedule', 'dropBuffers', 'addBuffers'], `${label}：呼ばれた順`);
      assert.equal(x.calls[0].obj, '{"active":false}', `${label}：止める（すぐ）`);
      assert.equal(x.calls[1].args, 0, `${label}：dropBuffers は引数なし`);
      const add = x.calls[2];
      assert.equal(add.transfer, add.channels, `${label}：addBuffers の2つ目の引数に各チャンネルの buffer`);
      assert.ok(add.sameBuffers, `${label}：transfer のリストが getChannelData(c).buffer と同じ`);
      assert.ok(x.lengthAfter.every((n) => n === 0), `${label}：load のあと getChannelData(c).length が 0`);
      assert.ok(x.bufferBytesAfter.every((n) => n === 0), `${label}：ArrayBuffer が切り離されている`);
      assert.ok(x.bufLength > 0, `${label}：buf.length は残る`);
    });
    assert.deepEqual(r.result.map((x) => x.calls[2].channels), [2, 2, 1], 'モノラルは1本だけ渡す');
    assert.match(r.rejectedSpent, /転送済み/, '転送済みの AudioBuffer は拒否');
    log('3回の load：順序・転送・空になることを確認。転送済みの AudioBuffer は拒否');
  },

  'メモリ案2：440Hz を再生中に 660Hz（モノラル）を load → 440Hz が残らず、start まで無音、L・R の両方に 660Hz': async (ctx) => {
    const r = await run(ctx, 'memoryReplace');
    const amp = (w, k) => w[k];
    log(`load の前：440Hz ${f(r.playing440.L440, 3)}／load のあと（遅延 ${r.latency}s＋30ms から start まで）：RMS ${r.silent.rms.toExponential(1)}、440Hz ${r.silent.L440.toExponential(1)}`);
    log(`start のあと：660Hz L ${f(r.playing660.L660, 3)} R ${f(r.playing660.R660, 3)}、440Hz ${r.playing660.L440.toExponential(1)}`);
    const tail = r.tail.find((w) => w.L440 < 0.05);
    log(`古い曲の音が止まるのは load から ${tail ? f(tail.a - 1, 2) : '?'}s 後ごろ（stretch の中に残る分。node.latency() ${r.latency}s）`);
    assert.ok(amp(r.playing440, 'L440') > 0.45 && amp(r.playing440, 'R440') > 0.45, 'load の前は 440Hz が鳴っている');
    assert.ok(r.silent.rms < 1e-3, `start までは無音（RMS ${r.silent.rms}）`);
    assert.ok(r.silent.L440 < 1e-3 && r.silent.R440 < 1e-3, `440Hz が残っている ${r.silent.L440}`);
    assert.ok(r.playing660.L660 > 0.45, `左に 660Hz（${r.playing660.L660}）`);
    assert.ok(r.playing660.R660 > 0.45, `右にも 660Hz（モノラル）（${r.playing660.R660}）`);
    assert.ok(r.playing660.L440 < 1e-3 && r.playing660.R440 < 1e-3, `start のあとに 440Hz が残っている`);
    assert.ok(r.tail.every((w) => w.L660 < 0.01), '新しい曲の音が start の前に漏れた');
  },

  'メモリ案3：signalsmith のノード（AudioWorkletNode）は、デッキ数（2）から増えない': async (ctx) => {
    const r = await run(ctx, 'memoryNodeCount');
    assert.equal(r.afterCreate, 2);
    assert.equal(r.afterUse, 2, 'load・unload・start・stop を繰り返してもノードは作り直さない');
  },

  'Clock：48kHz。outputNow は currentTime より遅れ、単調で、実時間と同じ速さで進む': async (ctx) => {
    const r = await run(ctx, 'realtimeClock');
    log(`currentTime − outputNow：平均 ${f(r.lagMean * 1000, 1)}ms（${f(r.lagMin * 1000, 1)}〜${f(r.lagMax * 1000, 1)}）、傾き ${f(r.slope, 4)}（baseLatency ${f(r.baseLatency * 1000, 1)}ms・outputLatency ${f(r.outputLatency * 1000, 1)}ms の報告値）`);
    assert.equal(r.state, 'running');
    assert.equal(r.sampleRate, 48000);
    assert.ok(r.monotone, 'outputNow が逆戻りした');
    assert.ok(r.lagMin >= 0, `outputNow が currentTime より先（${r.lagMin}）`);
    assert.ok(r.lagMean > 0.005 && r.lagMean < 0.2, `平均の遅れ ${r.lagMean}`);
    assert.ok(Math.abs(r.slope - 1) < 0.05, `傾き ${r.slope}`);
  },

  '止まっている（suspended の）AudioContext でも load が返ってくる': async (ctx) => {
    const r = await run(ctx, 'realtimeSuspendedLoad');
    assert.equal(r.state, 'suspended');
    assert.equal(r.loaded, 'ok', 'suspended のままだと load が返らない');
  },

  'メモリ案6（実時間）：A を再生しながら B に load して、underrun の増加が 0': async (ctx) => {
    const r = await run(ctx, 'realtimeLoadWhilePlaying', { trackSec: 120 });
    log(`A だけ ${r.baseline.ms}ms：underrun ${r.baseline.events}回／B の load（メインスレッドで ${f(r.loadMs, 1)}ms）と start のあと ${f(r.during.ms, 0)}ms：${r.during.events}回（${f(r.during.sec, 3)}s）`);
    assert.equal(r.bufBLengthAfter, 0, 'B の AudioBuffer が転送されて空になっている');
    assert.ok(r.posA !== null && r.posB !== null && r.posB > 0.5, `A・B とも鳴っている（A ${r.posA}、B ${r.posB}）`);
    if (r.during.events !== 0 && r.baseline.events > 0) {
      // このマシンでは他の担当も Chrome を動かしている。A だけでも音切れが出ているなら、load のせいと言えない
      ctx.skip(`A だけでも underrun が ${r.baseline.events}回（環境の負荷）。load 中は ${r.during.events}回`);
    }
    assert.equal(r.during.events, 0, `underrun が ${r.during.events}回（A だけのときは ${r.baseline.events}回）`);
  },
};
