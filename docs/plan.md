# dj-anatomy 第1版 本実装の並行進行計画

- 作成：2026年12月18日（計画担当のSubAgentの案を、オーケストレーターが確認して置いたもの）
- 状態：2026年12月18日に矢崎さんが了承（6.2の推奨案もそのまま採用）。第0波に着手。D1は決定済みのため取りやめ。
- 前提：`docs/design.md`（第1版はグリッドが合う曲が対象、モニターなし、キーロックは signalsmith-stretch の cheaper、EQ はアイソレーター LR8、拍・キー・エネルギーは Mixed In Key のタグから読む）と、`docs/spikes/*.md` の検証結果。
- 【未確認】は、このワークスペースで動かしていない判断。

用語：CC＝Claude Codeセッション、SA＝SubAgent。この習作では「独立したPR」を「独立したブランチ（git worktree）」と読み替え、オーケストレーターが main に統合する。

## 1. 構成とインターフェース

### 1.1 ディレクトリ

```
app/                         本実装（Vite＋TypeScript）。spikes/ は凍結して参照だけ
  package.json               F0 で依存を全部入れる（signalsmith-stretch 1.3.2 固定、vite、typescript、
                             vitest、puppeteer-core、vite-plugin-singlefile）。以後は原則いじらない
  tsconfig.json  vite.config.ts  vitest.config.ts
  index.html                 設計書3.1のレイアウトの枠（data-region="header|overview|zoom|deckA|mixer|deckB|hint"）
  gallery.html               部品を単体で並べる確認ページ（スクリーンショット用）
  src/
    types.ts                 共通の型（F0 で凍結。変えるときはオーケストレーターを通す）
    main.ts                  組み立て（I-1 だけが触る）
    state/store.ts           小さな状態の入れ物（get/set/subscribe）
    state/actions.ts         操作（読み込み・再生・ピッチ…）
    state/setlog.ts          Set.events の記録（連続操作は毎秒30件までに間引く）
    audio/clock.ts           AudioContext の生成・resume、outputNow()（getOutputTimestamp の外挿）
    audio/timemap.ts         予約区間の時間対応表（純関数。「呼んだ時刻以降を消す」規則）
    audio/deck.ts            DeckEngine の実装   ← spikes/latency/src/deck.js
    audio/offset.ts          offsetMs（純関数。拍の一覧に一般化）← deck.js の offsetMs
    audio/eq.ts              アイソレーター（LR8／LR4）と EQ型 ← spikes/latency/src/eq.js
    audio/mixer.ts           フェーダー、クロスフェーダー（等パワー）、Analyser ← mixer.js
    track/mp4.ts             m4a の ilst・iTunSMPB・stts・mdat 範囲 ← tools/dump-tags.mjs
    track/mik.ts             MIK の base64 JSON → MikTags
    track/grid.ts            MikTags → Grid（docs/spikes/beatgrid.md 6章の規則）
    track/load.ts            File → ハッシュ → デコード → priming の判定 → Track
    track/hash.ts            mdat 範囲の SHA-256
    analysis/worker.ts       Worker の入口
    analysis/waveform.ts     3帯域の波形の間引き、小節ごとの RMS・flux（純関数）
    analysis/drift.ts        16拍ごとの「拍と音のずれ」の判定 ← spikes/beatgrid/analyze.py
    ui/tokens.css            色・書体
    ui/slider.ts + slider.css  1点スライダー（single-point-slider の定義そのまま）
    ui/deckPanel.ts  ui/mixerPanel.ts  ui/offsetMeter.ts  ui/waveformView.ts
    ui/(第3波) overview.ts  lanes.ts  hint.ts  markers.ts
    store/db.ts              IndexedDB（第3波）
    debug.ts                 ?test のときだけ window.__dj を出す（E2E の接点）
  test/
    unit/*.test.ts           vitest（Node で回る純関数）
    browser/*.test.mjs       puppeteer-core＋ヘッドレス Chrome（OfflineAudioContext の測定、描画）
    e2e/*.test.mjs           アプリ全体（window.__dj 越し）
    support/                 ← spikes/latency/src/{signals,analysis,recorder}.js
tools/
  dump-tags.mjs              既存
  make-fixture.mjs           合成の m4a に MIK と同じ形式のタグを書き込む（FX）
spikes/laptop-check/         矢崎さんのノートPCでの負荷確認（単一HTML。LC）
```

流用：`spikes/latency/src/{deck,eq,mixer,signals,analysis,recorder}.js`、`tools/dump-tags.mjs` の m4a 部分、`spikes/listen/src/main.js` の file:// 用 worklet 回避、`spikes/beatgrid/analyze.py` の位相の軌跡。測定用の UI は流用しない。

### 1.2 共通の型（`app/src/types.ts`、F0 で書いて凍結）

```ts
export type DeckId = 'A' | 'B';
export type Sec = number; export type Ms = number;

// ---- タグ ----
export interface MikCue { name: string; timeMs: number }
export interface MikTags {
  tempo: number | null; beats: number[] | null;      // beatgrid.tempo / beats（秒）
  cues: MikCue[]; key: string | null; energy: number | null;
  raw: Record<string, string>;                         // "mean:name" → 文字列
}
export interface M4aInfo {
  title: string | null; artist: string | null;
  smpb: { priming: number; padding: number; originalSamples: number } | null;
  sttsSamples: number | null; timescale: number | null;
  mdat: { offset: number; length: number } | null;    // ハッシュの対象
  mik: MikTags | null;
}
// ---- グリッド ----
export interface Grid {
  source: 'mik' | 'manual' | 'none';
  bpm: number;                 // 表示用（2倍の曲では tempo）
  beats: Float64Array;         // 4分音符の拍（秒、デコード後の時刻、負も可）
  constant: boolean;
  downbeatIndex: number;       // 1小節目の1拍目の添字（Cue 1 に最も近い拍）
  halvedFrom8th: boolean;
  cueOffBeat: boolean;         // 最寄りの拍から10ms以上離れたキューがある
}
// ---- 解析 ----
export interface Waveform { pointsPerSec: number; low: Float32Array; mid: Float32Array; high: Float32Array }
export interface BarStat { bar: number; startSec: Sec; rms: number; low: number; mid: number; high: number; flux: number }
export interface DriftSegment { fromBeat: number; toBeat: number; status: 'ok' | 'off' | 'unknown'; offsetMs: Ms | null }
export interface TrackAnalysis { analyzer: string; waveform: Waveform; bars: BarStat[]; drift: DriftSegment[] | null }
export interface TrackMeta {
  fileName: string; fileSize: number; durationSec: Sec; sampleRate: number;
  format: 'm4a' | 'mp3' | 'other'; primingCheck: 'ok' | 'mismatch' | 'unknown';
}
export interface Track { id: string; meta: TrackMeta; tags: MikTags | null; grid: Grid | null; analysis: TrackAnalysis | null }

// ---- Worker ----
export type AnalyzeRequest = { type: 'analyze'; trackId: string; sampleRate: number;
  channels: Float32Array[] /* transfer。受け取ったら Worker が持ち主 */; beats: Float64Array | null; downbeatIndex: number };
export type AnalyzeResponse =
  | { type: 'progress'; trackId: string; ratio: number }
  | { type: 'result'; trackId: string; analysis: TrackAnalysis }
  | { type: 'error'; trackId: string; message: string };

// ---- 音 ----
export interface Clock { readonly ctx: AudioContext; outputNow(): Sec /* いまスピーカーに出ている音の時刻 */ }
export interface DeckEngine {
  readonly id: DeckId; readonly output: AudioNode;
  load(buf: AudioBuffer): Promise<void>;          // 前の曲は dropBuffers で手放す
  unload(): Promise<void>;
  start(inputSec: Sec, at?: Sec): Promise<void>;  // at 省略時は now+0.1 以上（K8）
  stop(at?: Sec): Promise<void>;
  setRate(rate: number, opts?: { at?: Sec }): Promise<void>; // 省略＝すぐ反映（つまみ）。大きな変更だけ at=now+0.07
  setKeylock(on: boolean): Promise<void>;
  positionAt(t: Sec): Sec | null; rateAt(t: Sec): number;  // 予約区間の表から（inputTime は使わない）
}
export type EqKind = 'isolator' | 'eq';
export interface MixerChannel {
  readonly input: AudioNode; readonly analyser: AnalyserNode;
  setEq(band: 0 | 1 | 2, pos: number): void;      // pos ∈ [-1,1]、0＝素通し
  setEqKind(kind: EqKind): void; setFader(v: number /*0..1*/): void;
  bandLevels(): [number, number, number];          // 受け渡しの帯3本用（第3波）
}
export interface Mixer { channels: Record<DeckId, MixerChannel>; setCrossfader(x: number /*0=A,1=B*/): void; readonly master: GainNode }

// ---- 状態 ----
export interface DeckState { trackId: string | null; status: 'empty' | 'loading' | 'analyzing' | 'ready' | 'error';
  error?: string; playing: boolean; rate: number; pitchRangePct: 8 | 16; keylock: boolean }
export interface MixerState { eq: Record<DeckId, [number, number, number]>; eqKind: EqKind; fader: Record<DeckId, number>; xf: number }
export interface SetEvent { t: Sec; type: string; deck?: DeckId; value?: number | string | boolean }
export interface AppState { decks: Record<DeckId, DeckState>; mixer: MixerState; tracks: Record<string, Track>;
  set: { id: string; startedAt: number; events: SetEvent[] } }

// ---- E2E の接点（?test のときだけ）----
export interface DebugApi {
  ready: Promise<void>; state(): AppState; loadUrl(d: DeckId, url: string): Promise<void>;
  outputNow(): Sec; offsetMs(): Ms | null; offsetHistory(): { beat: number; ms: Ms }[];
  positions(): Record<DeckId, Sec | null>;
  play(d: DeckId, fromSec?: Sec, at?: Sec): Promise<void>; // E-0 の要望で追加。at は outputNow() の時間軸
  pause(d: DeckId): Promise<void>;
  setRate(d: DeckId, rate: number): Promise<void>;
}
```

### 1.3 実装中に決めたこと（2026年12月18日、コードレビューを受けて）

- 小節の番号の内部の基準は「1小節目の1拍目を含む小節が 0、それより前は負」。画面に出すときだけ +1。`BarStat.bar` もこれにそろえる。
- 曲の読み込みは解析を待たずに返し、解析は Promise で後から状態に入れる（解析中も再生できる）。DeckState の status に `analyzing` は使わない。
- 読み込みの前に、入れ替える側のデッキの `unload()` を await する（`docs/specs/memory.md`）。
- 解析 Worker に送る拍は `Grid.beats`（8分の一覧を間引いた後）と `Grid.downbeatIndex`。波形の帯にも同じ配列を渡す。
- CUE はタグの Cue 1 の時刻（0未満は0）。Cue 1 がなければ `beats[downbeatIndex]`。
- 8分の一覧の判定の許容は 0.1%（`docs/spikes/beatgrid.md` 6章のとおり）。
- ずれ判定の「合っている」の閾値は ±25ms（`docs/specs/drift.md`）。
- I-1 の完了報告では、E2E が「0 skipped」で通ったことを示す。

- 音が同じでタグだけ違う曲（Track.id がぶつかる）は、M1 では main.ts の暫定の回避（後から読んだ側の id に `#デッキ名` を付ける）で扱う。デッキごとに Track を持つかどうかは ST-1（ハッシュでの照合）の前に決める。
- 曲名欄は当面ファイル名（拡張子なし）。TrackMeta に title・artist を足すのは types を変える次の機会にまとめる。
- 残っている見た目の点：引きの枠が左上の「引き　追従中」の文字に重なる（O-1 で直す）。ずれ表示は A と B の波形の間に置いた（設計書 3.1 の「ミキサー＋ずれ表示」とは違う。矢崎の目視で決める）。

- ずれ判定の残りの心配：裏拍に強いベースがある曲（トランスのオフビートベースなど）では、規則 c' がベースを拍に取るおそれがある。手元にその種の曲がなく未確認。見つかったら試す。

- 自動合わせ（設計書 3.7、`state/sync.ts`）の細部：×2／÷2 のときの補足文と、失敗のときの文は SY-0 の案のまま使う。CUE が1小節目より前のときの小節は「1小節目の前」と出す。基準のピッチ変更についていくと相手がピッチの幅を超える場合は、相手の自動を外して一行解説で知らせる。フォローと入る時刻の計算には `DeckState.rate`（ナッジを含まない）を使う。基準の曲は、入ったあと少なくとも1小節残っているときだけ入れる。

- 自動合わせの音の確認（2026年12月19日）：出力を録音してキックの立ち上がりを比べた。キーロックのあり・なし、A のピッチ固定・+3%・−5% の6通りすべてで、B と A のずれは最大 0.77ms、B の最初のキックは欠けずに予告どおりの小節の頭で鳴った。スクリプトは作業環境の `scratch/sync-audio/`（リポジトリ外）。
- 直した：`test/support/recorder.mjs` は、録音側で 128 フレームの量子が飛ぶと、その後を約 2.7ms 早く記録していた。量子ごとに currentFrame の位置へ書く方式に直した。飛んだ量子は 0 のまま残り、`rec.gaps`・`rec.skipped` で数が分かる（`rec.simulateSkip(n)` で試験用に飛ばせる）。確認は `test/browser/recorder.test.mjs`。

### 1.4 I-1 で守ること（各レビューの指摘をまとめたもの）

- 時間の軸は2つある。音の予約と `DeckEngine` の位置は `AudioContext.currentTime`、画面の描画とずれの計算は `clock.outputNow()`（`getOutputTimestamp` から求めた「いま耳に届いている時刻」）。描画で currentTime を使わない。
- 小節の線は `viewBarLines(g, from, to)`、表示の番号は `barLabel`（内部0始まり＋1）。
- 拍の配列は、波形の帯・解析 Worker・ずれの計算のどこでも `Grid.beats`（8分の一覧を間引いた後）を渡す。
- ピッチのスライダーは％表示、内部は rate。`beatMs` は実時間の1拍の長さ（`beatLengthAt(g, pos) / rate`）。
- ずれのメーターが出せないときは `noneReason`（グリッドなし、片方が止まっている など）を渡す。
- rAF ごとに `endIfFinished` を呼び、曲の終わりで止める。
- ユーザーの操作（クリック、キー、ドロップ）の中で `clock.resume()` を await してから音を出す。
- 再生中のデッキには読み込ませない（止めてから。読み込む前に `unload()` を await）。
- 一時停止からの再開は `heldPositionAt` の位置から。
- E-0 の skip を外し、`npm run test:e2e` が「0 skipped」で通ることを完了報告に書く。
- 1440×900 で2デッキの波形を描いたときの rAF の間隔（平均・最大）と1フレームの描画時間を記録する。A＋B の波形の描画は中央値 約7ms と8msの目安に近いので、超えたら報告する。

公開関数（F0 で形だけ置き、中身は `throw new Error('todo')`）：

- `track/mp4.ts`：`parseM4a(bytes: Uint8Array): M4aInfo`
- `track/mik.ts`：`decodeMik(raw: Record<string,string>): MikTags | null`
- `track/grid.ts`：`gridFromMik(t)`、`beatPhase(g, posSec)`、`timeOfBeat(g, k)`、`beatLengthAt(g, posSec)`、`barLines(g, from, to)`（level は 1/8/16/32）
- `audio/offset.ts`：`offsetMs(a, b, t): Ms | null`（正＝Bが遅れ。±半拍に畳む）
- `audio/clock.ts`：`createClock(): Clock`（48kHz、interactive）
- `audio/deck.ts`：`createDeck(clock, id): Promise<DeckEngine>`（`numberOfInputs:1`、`preset:'cheaper'`）
- `audio/mixer.ts`：`createMixer(clock, {A, B}, {order: 8}): Mixer`
- `track/load.ts`：`loadTrack(file, clock): Promise<{track; buffer}>`
- `ui/*`：`mountX(el, callbacks): { update(props): void; destroy(): void }`。store には触らず、結線は I-1 が行う。

## 2. 仕事の一覧

どの仕事も `app/package.json`（F0 で凍結）と `types.ts` は触らない。

### 第0波：土台と、本実装と独立した仕事

| ID | 目的・成果物 | 完了条件（実行して確かめる） | 担当／役割／モデル | 依存 | 触る範囲 |
|---|---|---|---|---|---|
| F0 土台 | `app/` の骨組み：依存、tsconfig（strict）、vitest、puppeteer の実行器、`types.ts`、全モジュールの形だけのファイル、`index.html` の枠、`tokens.css`、`debug.ts` の空実装、`.gitignore` の追記 | `cd app && npm ci && npm run typecheck && npm test && npm run test:browser -- smoke` が通る。smoke は index.html をヘッドレスで開き、コンソールのエラー0で `test/shots/smoke.png` を保存 | CC／実装／Sonnet high | なし | `app/` 全体の新規作成 |
| FX 試験用の曲 | `tools/make-fixture.mjs`：合成曲（60秒、AACのm4a）に MIK と同じ `----` アトムと iTunSMPB を書き込む。128BPM、126BPM、拍の一覧が8分、後半だけ+120msずらした曲、タグなし、音が同じでタグだけ違う曲。正解の時刻の JSON も出す | `dump-tags.mjs` が実ファイルと同じ構成で読める。ヘッドレス Chrome でデコードしたクリックの立ち上がりが beats と ±1ms で一致。生成物はコミットしない | CC／実装／Sonnet high | なし | `tools/make-fixture.mjs`、`tools/fixtures.md` |
| LC ノートPCでの確認 | `spikes/laptop-check/`：2デッキ＋LR8＋Analyser＋60fps描画の単一HTML。1分／10分、音切れ、rAFの間隔、メモリ、ブラウザ・OSをコピーできる文字列で出す | ヘッドレスで30秒動かしてエラー0、結果の文字列が出る。`dist/laptop-check.html` がある | CC／実装／Sonnet high | なし | `spikes/laptop-check/` |
| R1 メモリの持ち主 | 1曲の音声のコピーごとに、持ち主と手放す時点を決めた仕様。signalsmith 1.3.2 の `addBuffers`／`dropBuffers` をソースで確認 | A-1・T-3 の指示にそのまま貼れる。ソースの行番号つき | SA／調査／Opus medium | なし | 読むだけ |
| R2 ずれ判定の移植 | `analyze.py` の位相の軌跡と区間の判定を TS に移す手順に分解 | W-2 の指示に貼れる擬似コードと、deep・tokyo での一致を確かめる数値 | SA／調査／Opus medium | なし | 読むだけ |
| D1 論点の推奨案 | 6.2 の論点の推奨案と理由、矢崎さんへの確認文の下書き | 各論点に推奨案・代案・止まる仕事 | SA／調査／Sonnet high | なし | 読むだけ |

### 第1波：部品（F0 の統合のあと、並行）

| ID | 目的・成果物 | 完了条件 | 担当／役割／モデル | 依存 | 触る範囲 |
|---|---|---|---|---|---|
| T-1 タグ | `track/mp4.ts`、`track/mik.ts`（Uint8Array で動く） | 単体テスト：最小の ilst で `----`、iTunSMPB、stts、mdat を読む。壊れたタグで例外にならない。`DJ_SONGS` があれば deep・tokyo で dump-tags と同じ値 | CC／実装／Sonnet high | F0 | `src/track/{mp4,mik}.ts`＋テスト |
| T-2 グリッド | `track/grid.ts` | 単体：間隔一定→bpm、2倍の一覧→1つおき（Cue 1 が偶数側・奇数側の両方）、負の拍の保持、両端の外挿、可変の一覧の補間、小節線の level、キューを吸着させず10ms以上離れたら `cueOffBeat` | CC／実装／Sonnet high | F0 | `src/track/grid.ts`＋テスト |
| A-1 再生エンジン | `audio/{clock,timemap,deck,offset}.ts` | 単体：timemap の規則、区間をまたぐ positionAt。ブラウザ（Offline）：ずれ 0／+5／+20／−10ms・速度 1.0／1.04 で `offsetMs` と実測の差 ±3ms（S2）、頭出し ±1ms（K8）、キーロック切り替えで位置が飛ばない（K5）、`load` 2回で前の曲の `dropBuffers` が呼ばれる | CC／実装／Sonnet high（R1 を指示に入れる） | F0、R1 | `src/audio/{clock,timemap,deck,offset}.ts`＋テスト、`test/support/` |
| A-2 ミキサー | `audio/{eq,mixer}.ts`。EQ の位置の換算、等パワーのクロスフェーダー、種類の切り替え | ブラウザ（Offline）：LR8 で全帯域0のとき ±1dB、各帯域 −1 で中心が −60dB 以下（E3）。クロスフェーダー0.5で両方 −3dB。切り替えで無音10ms以下 | CC／実装／Sonnet high | F0 | `src/audio/{eq,mixer}.ts`＋テスト |
| U-1 スライダーとパネル | `ui/slider.*`、`ui/deckPanel.ts`、`ui/mixerPanel.ts`、`gallery.html` | gallery のスクリーンショット。単体：「+1.6% → 126.0 BPM」の書式、矢印キーで 0.01% 刻み（K3）。スライダーは定義どおり（トラック2px、つまみ20px、0の目盛り1本、塗りなし、`ew-resize`、`aria-label`） | CC／実装／Sonnet high | F0、D1 | `src/ui/{slider.*,deckPanel.ts,mixerPanel.ts}`、`gallery.html`（パネルの節） |
| U-2 波形 | `ui/waveformView.ts`（Canvas。3色、再生済みは濃く、小節線、再生位置を中央に固定、ずれの帯の場所） | 合成データで小節線の画素が予定のx座標にある。6分の曲で1フレーム平均4ms以下。スクリーンショット | CC／実装／Sonnet high | F0 | `src/ui/waveformView.ts`、`gallery.html`（波形の節）＋テスト |
| U-3 ずれ表示 | `ui/offsetMeter.ts`（SVG。−½〜+½拍、A●中央、B◆、直近8拍、「B +23ms 遅れ」） | 単体：ms→x の換算。スクリーンショット（流れている／止まっている／中央） | CC／実装／Sonnet high | F0 | `src/ui/offsetMeter.ts`、`gallery.html`（メーターの節）＋テスト |
| W-1 解析 Worker | `analysis/{worker,waveform}.ts` | 単体：帯域ごとの正弦波で該当帯域だけ値が出る。ブラウザ：5分の合成曲で解析10秒以内（B4）、解析中の rAF の間隔の最大50ms以下 | CC／実装／Sonnet high | F0 | `src/analysis/{worker,waveform}.ts`＋テスト |
| S-0 状態と操作 | `state/{store,actions,setlog}.ts` | 単体：各操作で AppState と SetEvent が正しく変わる。連続操作は毎秒30件以下。読み込み中の差し替えで古い方を捨てる | CC／実装／Sonnet high | F0 | `src/state/*`＋テスト |
| E-0 E2E を先に書く | `test/e2e/m1.test.mjs`：FX の128／126BPMを A／B に読み込み、B のピッチを合わせ、頭出しのずれ+20msで `offsetMs()` が 20±3ms のまま8拍止まる。I-1 までは skip | `npm run test:e2e` が skip で通る | CC／実装／Sonnet high | F0、FX | `test/e2e/*` |

### 第1波のあと半

| ID | 目的・成果物 | 完了条件 | 担当／役割／モデル | 依存 | 触る範囲 |
|---|---|---|---|---|---|
| T-3 読み込み | `track/{load,hash}.ts`。mdat範囲のハッシュ、デコード、priming の判定、Worker へ transfer、R1 の手放す規則 | FX で Track ができる。音が同じでタグが違う2曲で id が同じ。priming の判定が `ok`。10MBのハッシュ1秒以内（S1）。タグなしは `grid:null` でエラーにならない | CC／実装／Sonnet high | T-1、T-2、W-1、R1 | `src/track/{load,hash}.ts`＋テスト |
| W-2 ずれの判定 | `analysis/drift.ts` | FX の後半+120msで後半が `off`、120±10ms、前半は `ok`。`DJ_SONGS` があれば deep・tokyo で `off` が0区間 | CC／実装／Opus medium | W-1、R2、FX | `src/analysis/drift.ts`＋テスト |

### 第2波：統合

| ID | 目的・成果物 | 完了条件 | 担当／役割／モデル | 依存 | 触る範囲 |
|---|---|---|---|---|---|
| I-1 組み立て | `main.ts`、`debug.ts`：ドロップ→T-3→デッキ／ミキサー／パネル、rAF ごとに位置・ずれ・履歴→描画、最小限のキー操作 | E-0 の skip を外して通る。smoke にエラーなし。1440×900 と 1280×800 のスクリーンショット | CC／実装／Sonnet high | T-3、A-1、A-2、U-1〜3、S-0、E-0 | `src/main.ts`、`src/debug.ts`、`index.html` |
| P-1 渡す形 | `npm run build:single` → `app/dist-single/dj-anatomy.html`（file:// の回避込み） | file:// で開いた単一HTMLで E-0 の本体が通る | CC／実装／Sonnet high | I-1 | `app/vite.single.config.ts`、`.gitignore` の例外 |
| W-2 の結線 | 波形の下の帯と「この区間はグリッドと音がずれています」 | FX の+120ms曲で帯が出るスクリーンショット | CC／実装／Sonnet high | I-1、W-2 | `waveformView.ts`（帯）、`main.ts` の該当行 |

### 第3波：M1 のあと

| ID | 内容 | 担当／役割／モデル | 主な依存 |
|---|---|---|---|
| C-1 | CUE、ナッジの量と上限、シンク | CC／実装／Sonnet high | I-1 |
| G-1 | グリッドの手直し（×2／÷2、微調整、前後移動、1小節目、ロック） | CC／実装／Sonnet high | I-1 |
| O-1 | 引きの図（plays＋bars から SVG、寄りの範囲の枠） | CC／実装／Sonnet high | S-0、W-1 |
| L-1 | 拍レーンと受け渡しの帯3本 | 検出：CC／実装／Opus medium、描画：CC／実装／Sonnet high | W-1、A-2 |
| H-1 | 一行解説 | CC／実装／Sonnet high | I-1、U-3 |
| ST-1 | IndexedDB、persist、JSON の書き出しと読み込み | CC／実装／Sonnet high | T-3 |
| MK-1 | 区切りの印 | CC／実装／Sonnet high | U-2 |
| DOC | 設計書の論点と5章を決定と実装に合わせて更新 | CC／実装／Haiku 4.5 | D1 の決定 |

## 3. 依存関係とクリティカルパス

```
[第0波]  F0 ─┬──────────────────────────────────────────────┐
         FX ─┼────────────────┬──> E-0 ───────────────┐     │
         R1 ─┼──> A-1 ────────┼──────────────────────┐│     │
         R2 ─┼────────────────┼──> W-2 ───────────────┼┼──> W-2結線
         D1 ─┼──> U-1         │                      ││
         LC  （独立。結果は矢崎さんから）              ││
[第1波]  F0 ─┼──> T-1 ──┐                            ││
             ├──> T-2 ──┼──> T-3 ─────────────────────┤│
             ├──> W-1 ──┘                            ││
             ├──> A-2 ────────────────────────────────┤│
             ├──> U-1, U-2, U-3 ──────────────────────┤│
             └──> S-0 ────────────────────────────────┤│
[第2波]                                              └┴──> I-1 ──> P-1 ──> M1
```

クリティカルパス：F0（約2時間）→ A-1（約4時間）→ レビュー（約1時間）→ I-1（約4時間）→ 自動確認と目視（約1時間）→ P-1（約1.5時間）→ M1。合計は作業時間で約13〜14時間の見込み。R1 を F0 と同時に始め、A-1 の指示に最初から入れる。

| 波 | 同時に動くライン | 数 |
|---|---|---|
| 第0波 | F0、FX、LC、R1、R2、D1 | 6 |
| 第1波 | T-1、T-2、A-1、A-2、U-1、U-2、U-3、W-1、S-0、E-0＋第0波のレビュー | 10以上 |
| 第1波のあと半 | T-3、W-2、各実装のレビュー、統合ごとの自動確認 | 5〜7 |
| 第2波 | I-1。並行して第3波のうち `main.ts` に触らない部分 | 5以上 |
| 第3波 | C-1、G-1、O-1、L-1、H-1、ST-1、MK-1 とレビュー | 7以上 |

## 4. レビューと検証

| 種類 | 入れる場所 | 担当／モデル | 見るもの |
|---|---|---|---|
| コードのレビュー | 各実装の完了報告のすぐ後、統合の前 | SA／レビュー。A-1・W-2 は Opus medium、ほかは Sonnet high | 検証の結論（`inputTime` を使わない、70ms先の予約を連打しない、`numberOfInputs:1`、cheaper）、範囲外のファイル、types.ts の変更 |
| 自動確認 | 統合のたびに main で | CC／検証／Haiku 4.5 | typecheck、unit、browser、e2e の全部 |
| 目視 | U-1〜3、I-1 の完了時、P-1 の前 | SA／レビュー／Sonnet high | スライダーの定義、A／B の色と文字、レイアウト、1280×800 で切れないか、波形の3色と A／B の色 |
| 音の回帰 | A-1・A-2 の完了条件（S2、K5、K8、E3） | 各担当 | ― |
| 矢崎さんの確認① | LC ができたらすぐ | 矢崎さん | ノートPCで10分モードを動かし、結果の文字列を貼ってもらう |
| 矢崎さんの確認② | M1 | 矢崎さん | 5章の確認項目 |

## 5. 最初に見せる画面（M1）

時点：P-1 のあと（作業時間で約14時間、待ちを含めて1〜2日の見込み）。渡す形は単一HTML `dj-anatomy.html`。ノートPCの Chrome で開く。外への通信はなし。

できること：
- A・B の曲名欄に、MIK で解析した m4a をドロップ。曲名、BPM、キー、エネルギー、残り時間が出る。
- 寄りに A・B の3色の波形と、1／8／16／32小節の線。再生位置は中央に固定。
- 再生／一時停止、CUE（Cue 1 へ）、ナッジ（押している間だけ）。
- ピッチの1点スライダー（±8%、矢印キーで0.01%刻み）、キーロック。
- アイソレーターの3バンドEQ（LR8）、チャンネルフェーダー、等パワーのクロスフェーダー。
- ずれ表示：−½〜+½拍、「B +23ms 遅れ」、直近8拍の履歴。
- 間に合えば「この区間はグリッドと音がずれています」の帯。

まだないもの：引きの図、拍レーン、受け渡しの帯、一行解説、保存、区切りの印、グリッドの手直し、シンク。

矢崎さんに確かめてもらう点：
1. ずれ表示が0ms付近でキックが1つに聞こえ、±20ms前後で2つに割れて聞こえるか（実機での表示と耳の一致は【未確認】）。
2. 点が流れるときはピッチ、止まって外れているときはナッジ、という見分けが実感できるか。
3. ピッチのスライダーのつかみやすさ、0.01%刻みのキー操作。
4. LR8・境目250Hz／2.5kHzで EQ を絞ったときの聞こえ方（聴感は【未確認】）。
5. クロスフェーダーの曲線の感じ。
6. A／B の色と3色の波形の見分けやすさ、書体。
7. ノートPCで2曲をかけ続けたときの音切れやファンの音。

## 6. リスクと、先に決めておく論点

### 6.1 リスク

| リスク | 影響 | 手当て |
|---|---|---|
| ノートPCの性能が【未確認】 | M1 で音切れが出たら方針を戻す | LC を第0波に入れ、M1 より前に結果をもらう |
| メモリ（1曲あたり約350MB） | 曲を入れ替えると落ちる | R1 の仕様を A-1・T-3 の完了条件に入れる。音声を持つのはデッキにある2曲だけ |
| signalsmith のくせ | ずれ表示が数十ms狂う | timemap を純関数にして単体試験。70ms先の予約は頭出しと大きな変更だけ |
| 試験用の曲が実物と違う（ffmpeg が priming を elst で書く可能性【未確認】） | E2E の偽りの合格・不合格 | FX の完了条件を「デコード後のクリックが beats と ±1ms」に。実物は `DJ_SONGS` の任意の試験で補う |
| file:// の制約（worklet、IndexedDB、`crypto.subtle`）【未確認】 | 保存で詰まる | P-1 で確かめ、保存の段階で配信方法を見直す |
| Safari・Firefox | 位置がずれる | priming の判定で `mismatch` を画面に出す。M1 は Chrome に限る |
| `types.ts` とパッケージの競合 | 統合でぶつかる | F0 で凍結。変更はオーケストレーターが1か所で。`main.ts`・`index.html` は I-1 だけ |
| 試作から本実装への移植で挙動が変わる | 検証済みの値を失う | A-1・A-2 の完了条件で S2・E3・K5・K8 を再現 |

### 6.2 実装の前に決めること（推奨案）

| 論点 | 止まる仕事 | 推奨案 |
|---|---|---|
| 縦のフェーダーとEQ（設計書8章1） | U-1 | 第1版はすべて横向き。縦にするかは M1 で見て決める |
| ピッチの幅、0%へのスナップ（8章2） | U-1、S-0 | 既定は±8%、±16%に切り替え可。スナップなし。0%に戻すダブルクリックとキー |
| ずれ表示の基準（8章3） | U-3、A-1 | 「Aに対するB」で固定 |
| キー操作（8章5） | I-1 | M1 は最小限（再生、CUE、ナッジ、ピッチの微調整を A・B それぞれに） |
| CUE、ナッジ、シンク（8章10） | I-1、C-1 | M1：CUE は Cue 1 への頭出しだけ。ナッジは押している間だけ速度を一時的に変える（量は仮、耳で調整）。シンクは入れない |
| 読める形式（8章12） | T-3 | MIK のタグがある m4a が対象。タグのない曲や mp3 は「グリッドなし」と出し、ずれ表示は出さない |
| 書体の配信（8章13） | U-1 | M1 はシステムの書体で代用し、外部への通信をしない |
| 渡す形 | P-1 | 聴き比べと同じ単一HTML |
| M1 の範囲 | I-1 | 5章のとおり |

M1 のあとでよい論点：エネルギーの定義、配色の最終決定、一行解説の閾値。
