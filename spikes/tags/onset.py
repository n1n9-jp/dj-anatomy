"""拍の立ち上がりを測る3つの方法（measure.py と calibrate から共通に使う）。

方法（どれも「音の立ち上がりの時刻」を返す。偏りは合成信号で測って補正する）:
  flux : 広帯域のスペクトルフラックス（n=1024, hop=64, 対数振幅の正の差分の和）。窓内の最大の時刻（フレームの中心）
  low  : 40–150Hz の帯域の振幅包絡（4次バターワース、ゼロ位相）。窓内の最大に向かう立ち上がりの 50% を横切る時刻
  amp  : 1kHz 以上（4次バターワース、ゼロ位相）の波形の振幅包絡（RMS 1ms、ゼロ位相）。窓内の最大から時間を戻り、
         包絡が「床＋10%（床→最大）」を下回る点＝立ち上がりの始点。床は最大の直前 40ms の 20 パーセンタイル
"""
import numpy as np
from scipy import signal

SR = 44100
METHODS = ['flux', 'low', 'amp']

def movavg(x, n):
    k = np.ones(n) / n
    return signal.filtfilt(k, [1.0], x) if n > 1 else x

def amp_env(x, sr=SR):
    hp = signal.sosfiltfilt(signal.butter(4, 1000, 'highpass', fs=sr, output='sos'), x)
    return np.sqrt(np.maximum(movavg(hp * hp, int(0.001 * sr)), 0))

def detection_functions(x, sr=SR):
    """各方法の連続な検出関数を (時刻の配列, 値の配列) で返す。"""
    out = {}
    # flux
    nfft, hop = 1024, 64
    f, t, Z = signal.stft(x, sr, window='hann', nperseg=nfft, noverlap=nfft - hop, boundary=None, padded=False)
    L = np.log1p(100 * np.abs(Z))
    d = np.maximum(0, np.diff(L, axis=1)).sum(axis=0)
    out['flux'] = (t[1:], d)  # scipy の t はフレームの中心
    # low
    sos = signal.butter(4, [40, 150], btype='bandpass', fs=sr, output='sos')
    lo = signal.sosfiltfilt(sos, x)
    env = movavg(np.abs(signal.hilbert(lo)), int(0.005 * sr))
    out['low'] = (np.arange(len(x)) / sr, env)
    # amp
    out['amp'] = (np.arange(len(x)) / sr, amp_env(x, sr))
    return out

def _interp_cross(t, y, i0, i1, level):
    """t[i0..i1] の中で y が level を初めて上に横切る時刻（線形補間）。"""
    seg = y[i0:i1 + 1]
    k = np.nonzero(seg >= level)[0]
    if len(k) == 0: return None
    k = k[0] + i0
    if k == i0: return t[k]
    return t[k - 1] + (level - y[k - 1]) / (y[k] - y[k - 1]) * (t[k] - t[k - 1])

def onset_in_window(method, t, y, lo, hi):
    """[lo, hi] 秒の窓で1つの立ち上がりを返す。(時刻, 目立ち具合) か None。"""
    i0, i1 = np.searchsorted(t, lo), np.searchsorted(t, hi)
    if i1 - i0 < 5: return None
    seg = y[i0:i1]
    p = int(np.argmax(seg)) + i0
    floor = np.percentile(seg, 20)
    sal = (y[p] - floor) / (np.median(seg) + 1e-12)
    if method == 'flux':
        if 0 < p < len(y) - 1:
            a, b, c = y[p - 1], y[p], y[p + 1]
            den = a - 2 * b + c
            off = 0.5 * (a - c) / den if den != 0 else 0
        else:
            off = 0
        return t[p] + off * (t[1] - t[0]), sal
    if method == 'low':
        j = p
        while j > i0 and y[j - 1] <= y[j]: j -= 1  # 直前の谷
        return _interp_cross(t, y, j, p, y[j] + 0.5 * (y[p] - y[j])), sal
    if method == 'amp':
        dt = t[1] - t[0]
        k0 = max(i0, p - int(round(0.04 / dt)))
        base = np.percentile(y[k0:p + 1], 20)
        level = base + 0.1 * (y[p] - base)
        j = p
        while j > k0 and y[j - 1] > level: j -= 1
        if j == 0: return t[0], sal
        return t[j - 1] + (level - y[j - 1]) / (y[j] - y[j - 1]) * dt, sal
    raise ValueError(method)

def profile(t, y, beats, lo=-0.2, hi=0.25, step=1 / SR * 16):
    """拍に揃えた平均（拍の時刻を 0 として lo..hi 秒）。"""
    tau = np.arange(lo, hi, step)
    acc = np.zeros_like(tau); n = 0
    for b in beats:
        if b + lo < t[0] or b + hi > t[-1]: continue
        acc += np.interp(b + tau, t, y); n += 1
    return tau, acc / max(n, 1), n

def per_beat(dfs, beats, lo=-0.12, hi=0.16):
    """拍ごとに各方法で立ち上がりを測り、(立ち上がり − 拍) を返す。"""
    res = {m: [] for m in METHODS}
    for b in beats:
        for m in METHODS:
            t, y = dfs[m]
            r = onset_in_window(m, t, y, b + lo, b + hi)
            res[m].append((b, (r[0] - b) if r and r[0] is not None else np.nan, r[1] if r else 0))
    return {m: np.array(v) for m, v in res.items()}

def coherent_amp_onset(x, beats, lo=-0.12, hi=0.16):
    """波形そのものを拍に揃えて平均（拍に同期しない音は打ち消し合う）→ amp と同じ包絡・同じ規則で立ち上がりの始点。
    戻り値: (立ち上がり − 拍 [秒], 時刻軸, 平均波形)"""
    tt = np.arange(len(x)) / SR
    tau, avg, n = profile(tt, x, beats, lo=lo - 0.03, hi=hi + 0.03, step=1 / SR)
    r = onset_in_window('amp', tau, amp_env(avg), lo, hi)
    return (r[0] if r else None), tau, avg

def profile_onset(method, tau, prof, lo=-0.12, hi=0.16):
    r = onset_in_window(method, tau, prof, lo, hi)
    return r[0] if r else None
