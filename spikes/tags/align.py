"""Chrome のデコード結果と ffmpeg のデコード結果（先頭遅延を除いたもの／除かないもの）のずれをサンプル単位で求める。
使い方: python3 align.py [名前 ...]   （OUT_DIR の <名前>.chrome44100.f32, .ffmpeg.f32, .raw.f32 を読む）
"""
import os, sys, json
import numpy as np

D = os.environ.get('OUT_DIR', '/tmp/dj-anatomy-tags')

def load(p):
    return np.fromfile(p, dtype='<f4').reshape(-1, 2)

def lag_of(a, b, at=441000, n=88200, search=6000):
    """a[k] ≈ b[k + lag] となる lag を探す（相互相関の最大）。"""
    seg = a[at:at + n, 0].astype(np.float64)
    best = None
    for lag in range(-search, search + 1):
        s = b[at + lag: at + lag + n, 0]
        if len(s) < n: continue
        c = np.dot(seg, s) / (np.linalg.norm(seg) * np.linalg.norm(s) + 1e-12)
        if best is None or c > best[1]: best = (lag, c)
    return best

def fast_lag(a, b, at=441000, n=65536, search=6000):
    seg = a[at:at + n, 0].astype(np.float64)
    ref = b[at - search: at + n + search, 0].astype(np.float64)
    L = 1 << int(np.ceil(np.log2(len(ref) + n)))
    c = np.fft.irfft(np.fft.rfft(ref, L) * np.conj(np.fft.rfft(seg, L)), L)[:len(ref) - n + 1]
    k = int(np.argmax(c))
    return k - search

out = {}
for name in sys.argv[1:] or ['deep', 'tokyo']:
    ch = load(f'{D}/{name}.chrome44100.f32')
    ff = load(f'{D}/{name}.ffmpeg.f32')
    raw = load(f'{D}/{name}.raw.f32')
    r = {'lengths': {'chrome': len(ch), 'ffmpeg_trimmed': len(ff), 'ffmpeg_raw': len(raw)}}
    for refname, ref in [('ffmpeg_trimmed', ff), ('ffmpeg_raw', raw)]:
        lags = [fast_lag(ch, ref, at=at) for at in (100000, len(ch) // 2, len(ch) - 200000)]
        lag = lags[0]
        m = min(len(ch), len(ref) - max(lag, 0)) - max(-lag, 0)
        a = ch[max(-lag, 0): max(-lag, 0) + m]; b = ref[max(lag, 0): max(lag, 0) + m]
        r[refname] = {'lag_samples_at_head_mid_end': lags,
                      'max_abs_diff_after_align': float(np.max(np.abs(a - b))),
                      'rms_signal': float(np.sqrt(np.mean(a ** 2)))}
    out[name] = r
    print(name, json.dumps(r, indent=1))
json.dump(out, open(f'{D}/align.json', 'w'), indent=1)
