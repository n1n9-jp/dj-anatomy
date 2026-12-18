"""ずれの推移の図（曲ごと）と、拍の前後の波形の図を docs/spikes/img/ に書く。
使い方: python3 figures.py 短い名前 [...]   （analyze.py の後に実行。OUT_DIR は analyze.py と同じ）
波形の図に写る曲の音は、1 か所あたり 4 拍ぶん（約 1.3〜2.5 秒）だけ。
"""
import os, sys, json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '../tags'))
import analyze as A  # noqa: E402

D = A.D
IMG = os.path.join(HERE, '../../docs/spikes/img')
SONGS = json.load(open(os.path.join(HERE, 'songs.json')))
for f in font_manager.findSystemFonts():
    if 'NotoSansCJK-Regular' in f:
        font_manager.fontManager.addfont(f)
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 9, 'axes.edgecolor': '#c2c2c2',
                     'axes.labelcolor': '#666666', 'xtick.color': '#666666', 'ytick.color': '#666666',
                     'axes.titlesize': 10, 'axes.titlecolor': '#191919', 'axes.spines.top': False, 'axes.spines.right': False})
INK, INK2, GRID = '#191919', '#666666', '#e7e7e7'
BLUE, ORANGE, GREEN, GRAY = '#257de0', '#f47230', '#00b894', '#9a9a9a'
ST = {'測れる': dict(color=INK, mfc=INK), '方法で割れる': dict(color=ORANGE, mfc=ORANGE), '測れない': dict(color=GRAY, mfc='white')}


def drift_figure(name):
    r = json.load(open(f'{D}/{name}.analysis.json'))
    pb = np.load(f'{D}/{name}.perbeat.npy')
    tr = np.load(f'{D}/{name}.track.npy')
    segs = [g for g in r['segments'] if 'flux_beat_median_ms' in g]
    fig, axs = plt.subplots(3, 1, figsize=(9, 7.4), sharex=True, gridspec_kw={'height_ratios': [2.2, 2.2, 1.2]})
    title = SONGS[name]['title']
    fig.suptitle(f"{title}（{SONGS[name]['kind']}）  tempo {r['tempo']:.3f}／拍の間隔 {r['interval_bpm_median']:.3f} BPM", x=0.01, ha='left', fontsize=10.5, color=INK)
    # 上段: 位相の軌跡（1 拍を超えるずれも追う）
    ax = axs[0]
    if len(tr):
        I = np.median(tr[:, 3])
        for m in range(-3, 4):
            if m: ax.axhline(m * I, color=GRID, lw=0.8)
        ax.plot(tr[:, 0], tr[:, 1], color=BLUE, lw=1.2)
        ax.scatter(tr[:, 0], tr[:, 1], s=np.clip((tr[:, 2] - 1) * 12, 2, 40), color=BLUE, zorder=3, lw=0)
        lo, hi = min(-0.6 * I, tr[:, 1].min() - 30), max(0.6 * I, tr[:, 1].max() + 30)
        ax.set_ylim(lo, hi)
        ax.text(0.995, 0.97, f'細い横線＝1拍（{I:.0f}ms）の倍数', transform=ax.transAxes, ha='right', va='top', fontsize=8, color=INK2)
    ax.axhline(0, color=INK, lw=0.8)
    ax.set_ylabel('ずれ（ms）')
    ax.set_title('位相の軌跡（参考）：16拍ごとの、拍に揃えたフラックスの山。点の大きさ＝山の際立ち', loc='left', fontsize=9)
    # 中段: 拍の近く（±40ms）
    ax = axs[1]
    ax.axhspan(-3, 3, color='#e9f2fc', lw=0)
    ax.axhline(0, color=INK, lw=0.8)
    ok = ~np.isnan(pb[:, 1])
    ax.scatter(pb[ok, 0], pb[ok, 1], s=2, color='#cfcfcf', lw=0, zorder=1)
    for g in segs:
        tc = (g['t0'] + g['t1']) / 2
        st = ST[g['status']]
        ax.plot([tc, tc], [g['flux_beat_p25_ms'], g['flux_beat_p75_ms']], color=st['color'], lw=1.2, zorder=2)
        ax.plot([tc], [g['flux_beat_median_ms']], marker='o', ms=6, color=st['color'], mfc=st['mfc'], mew=1.2, zorder=3, clip_on=True)
        if g.get('amp_coherent_ms') is not None and g['status'] != '測れない':
            ax.plot([tc], [g['amp_coherent_ms']], marker='_', ms=9, mew=1.6, color=GREEN, zorder=3)
    ax.set_ylim(-40, 40)
    ax.set_ylabel('ずれ（ms）')
    ax.set_title('拍の近く：区間（約15秒）ごとの中央値と四分位範囲（flux）。緑の横棒＝amp（波形の平均の始点）。青い帯＝±3ms', loc='left', fontsize=9)
    hs = [plt.Line2D([], [], marker='o', ls='', color=ST[k]['color'], mfc=ST[k]['mfc'], label=k) for k in ST]
    ax.legend(handles=hs, loc='lower right', ncol=3, frameon=False, fontsize=8)
    # 下段: 区間のテンポ
    ax = axs[2]
    tc = [(g['t0'] + g['t1']) / 2 for g in segs]
    ax.plot(tc, [g['list_bpm'] for g in segs], color=INK, lw=1.2, marker='o', ms=3, label='拍の一覧（区間の間隔の中央値）')
    ab = [(t, g['audio_bpm']) for t, g in zip(tc, segs) if g.get('audio_bpm')]
    if ab:
        ax.plot(*zip(*ab), color=ORANGE, lw=0, marker='o', ms=4, label='音（8拍ぶんの遅れの自己相関。一覧の ±3% で探索）')
    ax.set_ylabel('BPM')
    ax.ticklabel_format(axis='y', useOffset=False, style='plain')
    yl = ax.get_ylim(); mid = sum(yl) / 2
    if yl[1] - yl[0] < 2: ax.set_ylim(mid - 1, mid + 1)
    ax.legend(loc='upper left', frameon=False, fontsize=8, ncol=2)
    ax.set_xlabel('曲の時刻（秒）')
    for a in axs:
        a.grid(axis='x', color=GRID, lw=0.6)
        a.set_xlim(0, r['duration'])
    fig.tight_layout(rect=(0, 0, 1, 0.97))
    fig.savefig(f'{IMG}/beatgrid-drift-{name}.png', dpi=110)
    plt.close(fig)


def waveform_figure(name, times):
    """指定した時刻に一番近い拍から 4 拍ぶん（前に 1/4 拍）の波形と、拍の一覧の位置。"""
    bg = A.mik(name)
    beats = np.array(bg['beats'])
    x = A.load_mono(name).astype(np.float64)
    lo = signal.sosfiltfilt(signal.butter(4, [40, 150], 'bandpass', fs=A.SR, output='sos'), x)
    tr = np.load(f'{D}/{name}.track.npy')
    fig, axs = plt.subplots(len(times), 1, figsize=(8.5, 1.8 * len(times) + 0.5))
    axs = np.atleast_1d(axs)
    for ax, t in zip(axs, times):
        k = int(np.argmin(np.abs(beats - t)))
        b = beats[k]
        I = beats[k + 1] - beats[k]
        i0, i1 = int((b - 0.25 * I) * A.SR), int((b + 4 * I) * A.SR)
        tms = (np.arange(i0, i1) / A.SR - b) * 1e3
        seg = x[i0:i1]; s_ = np.max(np.abs(seg)) + 1e-9
        ax.plot(tms, seg / s_, color='#b4b4b4', lw=0.5)
        ax.plot(tms, lo[i0:i1] / (np.max(np.abs(lo[i0:i1])) + 1e-9) - 2.2, color=BLUE, lw=0.8)
        for kk in range(k, k + 5):
            ax.axvline((beats[kk] - b) * 1e3, color=INK, lw=0.9, ls=(0, (4, 2)))
        v = np.interp(b, tr[:, 0], tr[:, 1]) if len(tr) else 0
        ax.set_ylim(-3.3, 1.15); ax.set_yticks([]); ax.spines['left'].set_visible(False)
        ax.set_xlim(tms[0], tms[-1])
        ax.set_title(f'{k + 1}拍目（{b:.1f}秒）から4拍。位相の軌跡の値 {v:+.0f}ms', loc='left', fontsize=9)
    axs[-1].set_xlabel('最初の拍の時刻からの時間（ms）。破線＝拍の一覧。灰色＝波形（2chの平均）、青＝40–150Hz に絞った波形')
    fig.suptitle(f"{SONGS[name]['title']}：拍の一覧と波形", x=0.01, ha='left', fontsize=10, color=INK)
    fig.tight_layout(rect=(0, 0, 1, 0.97))
    fig.savefig(f'{IMG}/beatgrid-wave-{name}.png', dpi=110)
    plt.close(fig)


def pick_times(name):
    """波形の図に使う時刻を、位相の軌跡から自動で選ぶ: 合っている所（|ずれ| < 0.1 拍で山の際立ちが最大）と、
    ずれた所（1 拍の整数倍を除いたずれが 0.3 拍以上で、際立ちが最大）。"""
    tr = np.load(f'{D}/{name}.track.npy')
    I = tr[:, 3]
    fr = (tr[:, 1] + I / 2) % I - I / 2
    out = []
    dur = json.load(open(f'{D}/{name}.analysis.json'))['duration']
    inside = (tr[:, 0] > 10) & (tr[:, 0] < dur - 25)  # 曲の頭と終わり（イントロ・フェード）は除く
    for m in (inside & (np.abs(fr) < 0.1 * I), inside & (np.abs(fr) > 0.3 * I)):
        if m.any():
            i = np.nonzero(m)[0][np.argmax(tr[m, 2])]
            out.append(float(tr[i, 0]))
    return out


if __name__ == '__main__':
    args = sys.argv[1:]
    for a in args:
        if a.endswith(':auto'):
            waveform_figure(a[:-5], pick_times(a[:-5]))
        elif ':' in a:  # 名前:時刻,時刻,... で波形の図
            n, ts = a.split(':')
            waveform_figure(n, [float(v) for v in ts.split(',')])
        else:
            drift_figure(a)
