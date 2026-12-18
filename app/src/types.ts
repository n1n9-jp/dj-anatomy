// 共通の型。docs/plan.md 1.2 のとおり（F0 で凍結。変えるときはオーケストレーターを通す）。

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
  start(inputSec: Sec, at?: Sec): Promise<void>;  // at 省略時は now+0.15 以上（K8。cheaper の出力遅延 0.09 秒を含む）
  stop(at?: Sec): Promise<void>;
  setRate(rate: number, opts?: { at?: Sec }): Promise<void>; // 省略＝すぐ反映（つまみ）。大きな変更だけ at=now+0.12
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
  play(d: DeckId, fromSec?: Sec, at?: Sec): Promise<void>; // fromSec は曲内の秒。at は outputNow() と同じ時間軸。省略でなるべくすぐ
  pause(d: DeckId): Promise<void>;
  setRate(d: DeckId, rate: number): Promise<void>;        // 1.0＝0%。state().decks[d].rate に反映
}
