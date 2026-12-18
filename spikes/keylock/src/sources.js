// 試作のページで使う音源（合成した信号か、手元のファイル）
import { FS, sine, clickTrain, drumLoop, voiceLike, toAudioBuffer } from './signals.js';

export const SOURCES = {
  sine: { label: '440Hzの正弦波', make: () => [sine(440, 60)] },
  clicks: { label: 'クリック列（128BPM）', make: () => [clickTrain(128, 120).data], bpm: 128 },
  drums: { label: 'ドラム（合成、124BPM）', make: () => [drumLoop(124, 60)], bpm: 124 },
  voice: { label: '歌声に似せた合成音', make: () => [voiceLike(16)] },
};

export async function loadSource(ctx, key, file) {
  if (key === 'file') {
    const arr = await file.arrayBuffer();
    return ctx.decodeAudioData(arr);
  }
  return toAudioBuffer(ctx, SOURCES[key].make(), FS);
}
