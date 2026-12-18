// File → ハッシュ → デコード → priming の判定 → 解析 Worker → Track。T-3。
//
// 利用例（呼び出し側＝I-1／actions）。順番が大事：入れ替える側のデッキの unload() を、デコードの前に await する。
// デコードで一時的に +410〜460MB 増えるので、古い曲を先に手放す（docs/specs/memory.md）。
//
//   async function loadInto(d: DeckId, file: File) {
//     const gen = ++generation[d];                                     // ① 世代 +1
//     analysisHandle[d]?.cancel();                                     // ② 古い解析を cancel（Worker を terminate。古い解析 Promise は null で解決）
//     await engines[d].unload();                                       // ③ 止めて dropBuffers。デコードの山の前に古い曲を手放す
//     const r = await loadTrack(file, clock, {                         // ④ 読み込み〜デコード〜Worker への転送まで。解析は待たない
//       isCurrent: () => generation[d] === gen,                        //    false になると中止（AbortError で reject／解析中なら Worker を terminate）
//       onProgress: (p) => showProgress(d, p),
//     });                                                              //    中止なら isAbortError(e)：エラー表示を出さず捨てる
//     if (generation[d] !== gen) { r.cancel(); return; }               // ⑤ 世代を確認（loadTrack の戻りと同時に古くなった場合）
//     analysisHandle[d] = r;
//     await engines[d].load(r.buffer);                                 // ⑥ buffer のチャンネルは転送して空になる。buffer を track や store に入れない
//     setTrack(d, r.track);                                            //    この時点で再生できる（r.track.analysis は null）
//     const analysis = await r.analysis;                               // ⑦ 解析の Promise を待って状態に入れる（cancel／失敗なら null）
//     if (generation[d] === gen) setAnalysis(r.track.id, analysis);
//   }
//
// 手放す順序（R1）：
//   file.arrayBuffer() → parseM4a → mdat のハッシュ → decodeAudioData（bytes を切り離す）→ Worker 用に slice() して転送
//   → buffer を呼び出し側に返す（解析は続く）→ 結果を受け取る／cancel／isCurrent が false で Worker を terminate。
//   bytes・その一部は Track にもクロージャにも残さない。AudioBuffer は返すだけで、ここには残さない。
import type { AnalyzeRequest, AnalyzeResponse, Clock, Grid, M4aInfo, Track, TrackAnalysis, TrackMeta } from '../types';
import { hashAudioData } from './hash';
import { gridFromMik } from './grid';
import { parseM4a } from './mp4';

export interface LoadProgress {
  stage: 'reading' | 'decoding' | 'analyzing';
  /** analyzing のときだけ 0〜1（Worker の進み具合）。ほかは 0 */
  ratio: number;
}

export interface LoadOptions {
  /** 読み込みが「いまも有効」か。false を返すと中止する：読み込み中なら AbortError で reject、解析中なら Worker を terminate（analysis は null）。
   *  50ms ごとと各段階の境目で呼ぶ。世代の番号の比較など軽いものにする */
  isCurrent?: () => boolean;
  /** 段階と Worker の進み具合 */
  onProgress?: (p: LoadProgress) => void;
}

export interface LoadedTrack {
  /** analysis は null（解析は待たない）。解析の結果は `analysis` の Promise から */
  track: Track;
  /** デコード済みの音声。deck.load が転送して空にする。Track や store に入れない */
  buffer: AudioBuffer;
  /** 解析（Worker）の結果。cancel・isCurrent が false・Worker の失敗なら null で解決。reject はしない。解決したときには Worker は terminate 済み */
  analysis: Promise<TrackAnalysis | null>;
  /** 解析を中止して Worker を terminate（すぐ。analysis は null で解決）。終わっていれば何もしない */
  cancel(): void;
}

const abortError = (): DOMException => new DOMException('読み込みを中止しました', 'AbortError');
export function isAbortError(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'AbortError';
}

// ---- 形式・priming の判定（純関数。単体テストあり） ----

/** 先頭のバイトと名前から形式を決める。ftyp があれば m4a（mp4 系）、ID3 かフレーム同期なら mp3 */
export function detectFormat(bytes: Uint8Array, fileName = ''): TrackMeta['format'] {
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return 'm4a'; // "ftyp"
  if (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return 'mp3'; // "ID3"
  // MPEG オーディオのフレーム同期（11ビット）。レイヤーが 00（ADTS の AAC）や版が 01（予約）のものは除く
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1]! & 0xe0) === 0xe0 && (bytes[1]! & 0x06) !== 0 && ((bytes[1]! >> 3) & 3) !== 1) return 'mp3';
  if (/\.mp3$/i.test(fileName)) return 'mp3';
  return 'other';
}

/**
 * デコード後の長さを iTunSMPB の元のサンプル数（デコード時のサンプルレートに換算）と比べる。
 *  ok       ：同じ（±2サンプル。リサンプリングの丸め）＝ priming と padding は取り除かれている。MIK の時刻をそのまま使える
 *  mismatch ：違う（priming が残っている、など）。画面に出す
 *  unknown  ：iTunSMPB か元のサンプルレートがなく、比べられない
 */
export function checkPriming(smpb: M4aInfo['smpb'], sourceRate: number | null, decodedLength: number, decodedRate: number): TrackMeta['primingCheck'] {
  if (!smpb || smpb.originalSamples <= 0 || !sourceRate || sourceRate <= 0 || !(decodedRate > 0) || !(decodedLength > 0)) return 'unknown';
  const expected = (smpb.originalSamples * decodedRate) / sourceRate;
  return Math.abs(decodedLength - expected) <= 2 ? 'ok' : 'mismatch';
}

// ---- デコードのロック（全体で1つ。2曲を同時にデコードしない） ----

let decodeTail: Promise<void> = Promise.resolve();

/** p を待つ。待っている間に中止されたら、すぐ reject（p は放っておく） */
function waitOrAbort(p: Promise<void>, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    void p.then(() => { signal.removeEventListener('abort', onAbort); resolve(); });
  });
}

async function withDecodeLock<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
  const prev = decodeTail;
  let release!: () => void;
  decodeTail = new Promise<void>((r) => { release = r; });
  try {
    await waitOrAbort(prev, signal);
  } catch (e) {
    void prev.then(release); // 順番待ちのまま中止：あとの人は、前の人が終わってから進む
    throw e;
  }
  try {
    if (signal.aborted) throw signal.reason;
    return await fn();
  } finally {
    release();
  }
}

// ---- 解析 Worker（曲ごとに1つ。結果の受け取りか中止で terminate） ----

/**
 * Worker を作り、slice したコピーを転送して、結果の Promise を返す（Worker に送るまでは同期）。
 * 結果は TrackAnalysis。中止（signal）・Worker の失敗なら null で解決する（reject しない）。
 * 送る拍は Grid.beats（8分の一覧を間引いたあと）と Grid.downbeatIndex。波形の帯・ずれ判定の添字と同じ配列にそろえる。
 */
function analyze(buf: AudioBuffer, grid: Grid | null, trackId: string, signal: AbortSignal, onRatio: (r: number) => void): Promise<TrackAnalysis | null> {
  let worker: Worker;
  try {
    worker = new Worker(new URL('../analysis/worker.ts', import.meta.url), { type: 'module' });
  } catch (e) {
    console.warn('解析 Worker を作れませんでした（解析なしで続けます）', e);
    return Promise.resolve(null);
  }
  return new Promise<TrackAnalysis | null>((resolve) => {
    let done = false;
    const finish = (value: TrackAnalysis | null): void => {
      if (done) return;
      done = true;
      signal.removeEventListener('abort', onAbort);
      worker.onmessage = null; worker.onerror = null; worker.onmessageerror = null;
      worker.terminate();
      resolve(value);
    };
    const fail = (why: string): void => { if (!done) console.warn(`解析に失敗しました（解析なしで続けます）：${why}`); finish(null); };
    const onAbort = (): void => finish(null);
    signal.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (e: MessageEvent<AnalyzeResponse>) => {
      const m = e.data;
      if (m.trackId !== trackId) return;
      if (m.type === 'progress') onRatio(m.ratio);
      else if (m.type === 'result') finish(m.analysis);
      else fail(m.message);
    };
    worker.onerror = (e) => fail(e.message || 'Worker のエラー');
    worker.onmessageerror = () => fail('Worker からの返信を読めません');

    try {
      // Worker 用のコピー（slice）を作って転送する。buffer 自身のチャンネルは、あとでデッキが転送する
      const channels: Float32Array[] = [];
      for (let c = 0; c < buf.numberOfChannels; c++) channels.push(buf.getChannelData(c).slice());
      const req: AnalyzeRequest = {
        type: 'analyze', trackId, sampleRate: buf.sampleRate, channels,
        beats: grid ? grid.beats : null, downbeatIndex: grid ? grid.downbeatIndex : 0,
      };
      worker.postMessage(req, channels.map((c) => c.buffer));
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    }
  });
}

// ---- 読み込み ----

/** isCurrent を見る間隔（ms）。順番待ち・デコード・解析のあいだ、await の境目以外でも中止に気づく */
const WATCH_MS = 50;

/**
 * File → Track と AudioBuffer。タグのない曲（mp3 など）も `grid: null` で読める（エラーにしない）。
 * デコードして、解析 Worker にコピーを渡したところで返る（解析は待たない）。再生はすぐ始められる。
 *  ・id：m4a は mdat 本体の SHA-256。mdat がなければ全体のハッシュ＋ファイル名・サイズ（hash.ts）
 *  ・meta.sampleRate：デコード後（clock.ctx のレート）。grid.beats・解析の時刻もこのレートのデコード後の秒
 *  ・meta.primingCheck：mismatch のときは console.warn も出す（grid は補正しない）
 *  ・中止（isCurrent が false）：返る前なら AbortError で reject（isAbortError）、返ったあとなら Worker を terminate して analysis は null
 * 呼ぶ前に、入れ替える側のデッキの unload() を await すること（ファイル先頭の利用例）。
 */
export async function loadTrack(file: File, clock: Clock, opts: LoadOptions = {}): Promise<LoadedTrack> {
  const ctl = new AbortController();
  const { signal } = ctl;
  const poll = (): void => { if (!signal.aborted && opts.isCurrent && !opts.isCurrent()) ctl.abort(abortError()); };
  const timer = setInterval(poll, WATCH_MS);
  const check = (): void => { poll(); if (signal.aborted) throw signal.reason ?? abortError(); };
  const progress = (stage: LoadProgress['stage'], ratio = 0): void => opts.onProgress?.({ stage, ratio });
  let handedOver = false; // 解析を始めたら、timer の片付けは analysis の側が持つ

  try {
    check();
    progress('reading');
    const ab = await file.arrayBuffer();
    check();

    // ① 形式とタグ ② mdat のハッシュ（decodeAudioData が bytes を切り離す前に）
    const bytes = new Uint8Array(ab);
    const format = detectFormat(bytes, file.name);
    const info = format === 'm4a' ? parseM4a(bytes) : null;
    const id = await hashAudioData(bytes, info?.mdat ?? null, { fileName: file.name, fileSize: file.size });
    check();

    // ③ デコード（全体で1つずつ）。ab は切り離される
    const buffer = await withDecodeLock(signal, async () => {
      progress('decoding');
      try {
        return await clock.ctx.decodeAudioData(ab);
      } catch (e) {
        throw new Error(`「${file.name}」をデコードできません（対応していない形式か、壊れたファイル）`, { cause: e });
      }
    });
    check(); // 古い読み込みなら、ここで buffer を手放して終える

    const tags = info?.mik ?? null;
    const grid = tags ? gridFromMik(tags) : null;
    const primingCheck = checkPriming(info?.smpb ?? null, info?.timescale ?? null, buffer.length, buffer.sampleRate);
    if (primingCheck === 'mismatch') {
      console.warn(`「${file.name}」：デコード後の長さが iTunSMPB と合いません（priming が取り除かれていない可能性。拍の位置がずれることがあります）`);
    }

    const meta: TrackMeta = {
      fileName: file.name, fileSize: file.size, durationSec: buffer.length / buffer.sampleRate,
      sampleRate: buffer.sampleRate, format, primingCheck,
    };

    // ④ 解析 Worker（slice して転送。ここまでが同期。await せずに返す）
    progress('analyzing');
    const analysis = analyze(buffer, grid, id, signal, (r) => progress('analyzing', r)).finally(() => clearInterval(timer));
    handedOver = true;
    return { track: { id, meta, tags, grid, analysis: null }, buffer, analysis, cancel: () => ctl.abort(abortError()) };
  } finally {
    if (!handedOver) clearInterval(timer);
  }
}
