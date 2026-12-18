"""合成した拍（真の立ち上がりの時刻がわかっている）で、onset.py の各方法の偏りを測る。
使い方: python3 calibrate.py   → OUT_DIR/calibration.json と、標準出力に表
真の拍の時刻 = 合成した音の波形が始まるサンプル（最初の 0 でないサンプル）。
"""
import os, json
import numpy as np
from scipy import signal
from onset import SR, METHODS, detection_functions, per_beat, profile, profile_onset, coherent_amp_onset

D = os.environ.get('OUT_DIR', '/tmp/dj-anatomy-tags')
rng = np.random.default_rng(1)

def kick(click=True, attack=0.0005, f0=150, f1=50, dur=0.3, body_attack=None):
    t = np.arange(int(dur * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = (1 - np.exp(-t / attack)) * np.exp(-t / 0.12)
    if body_attack:  # 胴鳴り（低い音）がゆっくり立ち上がるキック。頭は短いクリック
        env = (1 - np.exp(-t / body_attack)) * np.exp(-t / 0.12)
    y = np.sin(ph) * env
    if click:
        n = int(0.003 * SR)
        y[:n] += 0.4 * rng.standard_normal(n) * np.exp(-np.arange(n) / (0.0008 * SR))
    return y

def clickev():
    n = int(0.002 * SR)
    y = np.zeros(int(0.05 * SR)); y[:n] = rng.standard_normal(n) * np.exp(-np.arange(n) / (0.0005 * SR))
    return y

def hat():
    n = int(0.04 * SR)
    sos = signal.butter(4, 7000, 'highpass', fs=SR, output='sos')
    return 0.25 * signal.sosfilt(sos, rng.standard_normal(n)) * np.exp(-np.arange(n) / (0.01 * SR))

def make(kind, period=0.4081714, nbeats=150, bg_db=-30, hats=True):
    total = int((nbeats + 2) * period * SR)
    x = np.zeros(total)
    # 背景：ピンクっぽい雑音＋持続する和音
    w = rng.standard_normal(total)
    b, a = [0.049922035, -0.095993537, 0.050612699, -0.004408786], [1, -2.494956002, 2.017265875, -0.522189400]
    pink = signal.lfilter(b, a, w); pink /= np.std(pink)
    tt = np.arange(total) / SR
    pad = sum(np.sin(2 * np.pi * f * tt) for f in (220, 277.2, 329.6)) / 3
    x += 10 ** (bg_db / 20) * (pink + 3 * pad)
    beats = []
    for k in range(nbeats):
        s = int(round((0.5 + k * period) * SR + rng.uniform(0, 1)))  # 小数部は整数サンプルに丸める
        if kind == 'kick': ev = kick(True)
        elif kind == 'kick_soft': ev = kick(False, attack=0.004)
        elif kind == 'kick_slowbody': ev = kick(True, body_attack=0.008)
        elif kind == 'click': ev = clickev()
        x[s:s + len(ev)] += ev[:max(0, total - s)]
        beats.append(s / SR)
        if hats:
            h = s + int(period / 2 * SR)
            ev = hat(); x[h:h + len(ev)] += ev[:max(0, total - h)]
    return x / np.max(np.abs(x)) * 0.9, np.array(beats)

out = {}
for kind in ['kick', 'kick_slowbody', 'kick_soft', 'click']:
    x, beats = make(kind)
    dfs = detection_functions(x)
    pb = per_beat(dfs, beats)
    r = {}
    for m in METHODS:
        v = pb[m][:, 1]
        tau, prof, n = profile(*dfs[m], beats)
        r[m] = {'per_beat_median_ms': float(np.nanmedian(v) * 1e3),
                'per_beat_p10_p90_ms': [float(np.nanpercentile(v, 10) * 1e3), float(np.nanpercentile(v, 90) * 1e3)],
                'profile_ms': float(profile_onset(m, tau, prof) * 1e3)}
    c, _, _ = coherent_amp_onset(x, beats)
    r['amp_coherent'] = {'profile_ms': float(c * 1e3)}
    out[kind] = r
    print(kind, json.dumps(r))
json.dump(out, open(f'{D}/calibration.json', 'w'), indent=1)
