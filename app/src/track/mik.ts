// Mixed In Key の "----" アトム（"mean:name" → 文字列）→ MikTags。
//
// MIK は m4a の ilst に、mean=com.mixedinkey.mixedinkey、name=beatgrid／cuepoints／key／energy の
// 自由形式アトムを書く。値は base64（76文字ごとに改行が入る）の JSON：
//   beatgrid  {"source","tempo","algorithm","beats":[秒…]}
//   cuepoints {"algorithm","cues":[{"name","time":ミリ秒}…],"source"}
//   key       {"algorithm","key":"3A","source"}
//   energy    {"algorithm","energyLevel":7,"source"}
// 形式は docs/spikes/tags.md。Node の API は使わない（ブラウザと Worker で動く）。
import type { MikCue, MikTags } from '../types';

const MIK_MEAN = 'com.mixedinkey.mixedinkey';
const APPLE_MEAN = 'com.apple.iTunes';

/** base64（改行・空白・NUL 入り、パディングなし、URL セーフも可）の JSON → オブジェクト。読めなければ null。 */
function decodeJsonAtom(value: string | undefined): Record<string, unknown> | null {
  if (typeof value !== 'string') return null;
  try {
    let text: string;
    const trimmed = value.trim();
    if (trimmed.startsWith('{')) {
      text = trimmed; // base64 に包まれていない素の JSON
    } else {
      const b64 = value.replace(/[\s\0]/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
      const bin = atob(b64);
      const u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      text = new TextDecoder().decode(u8);
    }
    const j: unknown = JSON.parse(text.replace(/\0+$/, ''));
    return j !== null && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/**
 * MIK のタグを読む。MIK 独自のアトム（com.mixedinkey.mixedinkey:*）が1つもなければ null。
 * アトムがあっても中身が壊れていれば、その項目だけ null／空にして残りは返す。
 * key・energy は、MIK の JSON が読めないとき iTunes 形式の initialkey・energylevel で補う。
 */
export function decodeMik(raw: Record<string, string>): MikTags | null {
  if (raw === null || typeof raw !== 'object') return null;
  const keys = Object.keys(raw);
  if (!keys.some(k => k.startsWith(MIK_MEAN + ':'))) return null;
  const atom = (mean: string, name: string): string | undefined => {
    const k = `${mean}:${name}`;
    return Object.prototype.hasOwnProperty.call(raw, k) && typeof raw[k] === 'string' ? raw[k] : undefined;
  };

  const bg = decodeJsonAtom(atom(MIK_MEAN, 'beatgrid'));
  const tempo = bg && isNum(bg.tempo) && bg.tempo > 0 ? bg.tempo : null;
  // 拍の一覧：1つでも数でなければ添字がずれるので全体を捨てる（一部だけ拾わない）
  const beats = bg && Array.isArray(bg.beats) && bg.beats.length > 0 && bg.beats.every(isNum) ? (bg.beats as number[]) : null;

  const cues: MikCue[] = [];
  const cp = decodeJsonAtom(atom(MIK_MEAN, 'cuepoints'));
  if (cp && Array.isArray(cp.cues)) {
    cp.cues.forEach((c: unknown, i: number) => {
      if (c === null || typeof c !== 'object') return;
      const { name, time } = c as { name?: unknown; time?: unknown };
      if (!isNum(time)) return;
      cues.push({ name: typeof name === 'string' ? name : `Cue ${i + 1}`, timeMs: time });
    });
  }

  const kj = decodeJsonAtom(atom(MIK_MEAN, 'key'));
  let key: string | null = kj && typeof kj.key === 'string' && kj.key.trim() !== '' ? kj.key.trim() : null;
  if (key === null) {
    const ik = atom(APPLE_MEAN, 'initialkey')?.trim();
    if (ik) key = ik;
  }

  const ej = decodeJsonAtom(atom(MIK_MEAN, 'energy'));
  let energy: number | null = ej && isNum(ej.energyLevel) ? ej.energyLevel : null;
  if (energy === null) {
    const el = atom(APPLE_MEAN, 'energylevel')?.trim();
    if (el && /^\d+$/.test(el)) energy = Number(el);
  }

  return { tempo, beats, cues, key, energy, raw: { ...raw } };
}
