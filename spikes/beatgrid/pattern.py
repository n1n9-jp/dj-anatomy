"""拍の一覧の 8 拍ぶんを 1 周期として、帯域ごとの包絡を平均する（どの番号の拍にキック・スネア・ハイハットが乗るかを見る）。
使い方: python3 pattern.py 短い名前:開始秒-終了秒 [...]   → docs/spikes/img/beatgrid-pattern.png
拍の番号は一覧の 0 始まり。位相の軌跡で拍の位置を補正し、|軌跡| < 0.25 拍の拍だけを使う。
"""
import os, sys, json
import numpy as np
from scipy import signal
import figures as F  # 図の体裁を共有
import analyze as A
import matplotlib.pyplot as plt

BANDS = [('低域 40–150Hz（キック）', (40, 150), F.BLUE), ('中域 150–1000Hz（スネアの胴など）', (150, 1000), F.GREEN), ('高域 5kHz以上（ハイハットなど）', (5000, None), F.ORANGE)]


def env(x, band):
    lo, hi = band
    sos = signal.butter(4, [lo, hi], 'bandpass', fs=A.SR, output='sos') if hi else signal.butter(4, lo, 'highpass', fs=A.SR, output='sos')
    y = signal.sosfiltfilt(sos, x)
    e = np.abs(signal.hilbert(y))
    e = signal.sosfiltfilt(signal.butter(2, 40, 'lowpass', fs=A.SR, output='sos'), e)
    return e[::32]


args = sys.argv[1:]
fig, axs = plt.subplots(len(args), 1, figsize=(8.5, 1.75 * len(args) + 0.6), sharex=True)
axs = np.atleast_1d(axs)
for ax, a in zip(axs, args):
    name, rng = a.split(':')
    t0, t1 = map(float, rng.split('-'))
    bg = A.mik(name); beats = np.array(bg['beats'])
    x = A.load_mono(name).astype(np.float64)
    tr = np.load(f'{A.D}/{name}.track.npy')
    shift = np.interp(beats, tr[:, 0], tr[:, 1]) / 1e3
    I = float(np.median(np.diff(beats[(beats >= t0) & (beats < t1)])))
    ks = [k for k in range(0, len(beats) - 8, 8) if t0 <= beats[k] < t1 and np.all(np.abs(shift[k:k + 8]) < 0.25 * I)]
    grid = np.linspace(-0.5, 8, 8 * 64 + 32)
    for label, band, col in BANDS:
        e = env(x, band); et = np.arange(len(e)) * 32 / A.SR
        acc = np.zeros_like(grid)
        for k in ks:
            tt = np.interp(k + grid, np.arange(len(beats)), beats + shift)
            acc += np.interp(tt, et, e)
        acc /= max(len(ks), 1)
        acc = (acc - acc.min()) / (acc.max() - acc.min() + 1e-12)
        ax.plot(grid, acc, color=col, lw=1.1, label=label)
    for j in range(9):
        ax.axvline(j, color=F.INK if j % 2 == 0 else F.GRAY, lw=0.8 if j % 2 == 0 else 0.5, ls='-' if j % 2 == 0 else (0, (3, 2)))
    ax.set_yticks([]); ax.spines['left'].set_visible(False)
    ax.set_title(f"{F.SONGS[name]['title']}  {t0:.0f}–{t1:.0f}秒、{len(ks)}周期（一覧 {60 / I:.1f} BPM、tempo {bg['tempo']:.1f}）", loc='left', fontsize=9)
axs[0].legend(loc='upper right', bbox_to_anchor=(1, 1.45), ncol=3, frameon=False, fontsize=8)
axs[-1].set_xticks(range(9))
axs[-1].set_xlabel('拍の一覧の番号（8 で割った余り）。実線＝偶数番目、点線＝奇数番目')
fig.tight_layout()
fig.savefig(f'{F.IMG}/beatgrid-pattern.png', dpi=110)
