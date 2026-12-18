// signalsmith-stretch 1.3.2 は型定義を持たないので、使う範囲だけを宣言する（README と SignalsmithStretch.mjs による）。
declare module 'signalsmith-stretch' {
  export interface StretchScheduleObject {
    output?: number; active?: boolean; input?: number; rate?: number; semitones?: number;
    tonalityHz?: number; formantSemitones?: number; formantCompensation?: boolean; formantBaseHz?: number;
    loopStart?: number; loopEnd?: number;
  }
  /** schedule() が返す区間（output＝出力時刻、input＝入力位置） */
  export interface StretchSegment { output: number; input: number; rate: number; active: boolean; semitones?: number }
  export interface StretchNode extends AudioWorkletNode {
    inputTime: number;
    start(when?: number | StretchScheduleObject, offset?: number, duration?: number, rate?: number, semitones?: number): Promise<StretchSegment>;
    stop(when?: number): Promise<StretchSegment>;
    schedule(obj: StretchScheduleObject, adjustPrevious?: boolean): Promise<StretchSegment>;
    addBuffers(channels: Float32Array[], transfer?: ArrayBuffer[]): Promise<number>;
    dropBuffers(toSeconds?: number): Promise<unknown>;
    latency(): Promise<number>;
    configure(opts: { blockMs?: number | null; intervalMs?: number; splitComputation?: boolean; preset?: 'default' | 'cheaper' }): Promise<void>;
    setUpdateInterval(seconds: number, callback?: (inputTime: number) => void): void;
  }
  export default function SignalsmithStretch(ctx: BaseAudioContext, options?: AudioWorkletNodeOptions): Promise<StretchNode>;
}
