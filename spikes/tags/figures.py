"""図を docs/spikes/img/ に書く（曲の波形が写るのは1か所 0.18 秒程度の短い区間だけ）。
使い方: python3 figures.py 曲.m4a [...]   （measure.py の後に実行）
"""
import os, sys, json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager
from scipy import signal
from onset import SR, METHODS, detection_functions, onset_in_window, profile, movavg, amp_env

D = os.environ.get('OUT_DIR', '/tmp/dj-anatomy-tags')
HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, '../../docs/spikes/img')
for f in font_manager.findSystemFonts():
    if 'NotoSansCJK-Regular' in f:
        font_manager.fontManager.addfont(f)
plt.rcParams.update({'font.family': 'Noto Sans CJK JP', 'font.size': 9, 'axes.edgecolor': '#c2c2c2',
                     'axes.labelcolor': '#666666', 'xtick.color': '#666666', 'ytick.color': '#666666',
                     'axes.titlesize': 10, 'axes.titlecolor': '#191919', 'axes.spines.top': False, 'axes.spines.right': False})
INK, INK2, GRID = '#191919', '#666666', '#e7e7e7'
COL = {'low': '#257de0', 'flux': '#f47230', 'amp': '#00b894'}
LABEL = {'low': '低域 40–150Hz 包絡の50%', 'flux': '広帯域スペクトルフラックス', 'amp': '1kHz以上の振幅の始点'}
meas = json.load(open(f'{D}/measure.json'))
BIAS = meas['bias_ms_from_calibration_kick']
sos_lo = signal.butter(4, [40, 150], 'bandpass', fs=SR, output='sos')

def beats_of(path):
    import subprocess
    j = json.loads(subprocess.check_output(['node', os.path.join(HERE, '../../tools/dump-tags.mjs'), '--json', path]))[0]
    return np.array([i for i in j['mp4']['ilst'] if i.get('name') == 'beatgrid'][0]['decoded']['base64json']['beats']), j['summary']

def style(ax):
    ax.grid(axis='x', color=GRID, lw=0.6); ax.set_yticks([])
    ax.spines['left'].set_visible(False)

for path in sys.argv[1:]:
    name = os.path.basename(path).rsplit('.', 1)[0]
    beats, summ = beats_of(path)
    x = np.fromfile(f'{D}/{name}.chrome44100.f32', '<f4').reshape(-1, 2).mean(axis=1).astype(np.float64)
    lo = signal.sosfiltfilt(sos_lo, x)
    dfs = detection_functions(x)
    flux = np.load(f'{D}/{name}.perbeat.flux.npy')
    # 頭・中・終わりから、立ち上がりが最も目立つ拍を1つずつ
    picks = []
    for a, b in [(0.05, 0.2), (0.45, 0.6), (0.8, 0.95)]:
        idx = np.arange(int(a * len(beats)), int(b * len(beats)))
        picks.append(idx[np.argmax(flux[idx, 2])])
    fig, axs = plt.subplots(len(picks), 1, figsize=(8, 7.2), sharex=True)
    for ax, k in zip(axs, picks):
        b = beats[k]
        i0, i1 = int((b - 0.06) * SR), int((b + 0.12) * SR)
        tms = (np.arange(i0, i1) / SR - b) * 1e3
        seg = x[i0:i1]; s = np.max(np.abs(seg)) + 1e-9
        ax.plot(tms, seg / s, color='#b4b4b4', lw=0.6)
        ax.plot(tms, lo[i0:i1] / s - 2.1, color=COL['low'], lw=0.9)
        ax.text(-59, 0.75, '波形（2chの平均）', color=INK2, fontsize=8)
        ax.text(-59, -1.35, '40–150Hz に絞った波形', color=COL['low'], fontsize=8)
        ax.axvline(0, color=INK, lw=1.2, ls=(0, (4, 2)))
        for j, m in enumerate(METHODS):
            r = onset_in_window(m, *dfs[m], b - 0.12, b + 0.16)
            if r and r[0] is not None:
                v = (r[0] - b) * 1e3 - BIAS[m]
                ax.plot([v], [1.2 + 0.45 * j], marker='v', ms=8, color=COL[m], markeredgecolor='white', markeredgewidth=1.2, clip_on=False)
                ax.text(v + 1.5, 1.2 + 0.45 * j, f'{v:+.1f}ms', color=INK2, fontsize=7.5, va='center')
        ax.set_ylim(-3.2, 2.4)
        ax.set_title(f'{name}  {k + 1}拍目（{b:.2f}秒）', loc='left')
        style(ax)
    axs[-1].set_xlabel('MIK の拍の時刻からの時間（ms）。破線＝MIK の拍（補正 0ms）。▼＝各方法の立ち上がり（偏りを補正済み）')
    handles = [plt.Line2D([], [], marker='v', ls='', color=COL[m], ms=8, label=LABEL[m]) for m in METHODS]
    fig.legend(handles=handles, loc='upper center', ncol=3, frameon=False, bbox_to_anchor=(0.5, 1.0))
    fig.tight_layout(rect=(0, 0, 1, 0.96))
    fig.savefig(f'{IMG}/tags-beats-{name}.png', dpi=130); plt.close(fig)

    # 拍に揃えた平均（全拍）: 波形そのもの（同期しない音は消える）と、低域の包絡
    fig, axs = plt.subplots(2, 1, figsize=(8, 4.8), sharex=True)
    tau, avg, n = profile(np.arange(len(x)) / SR, x, beats, lo=-0.07, hi=0.12, step=1 / SR)
    axs[0].plot(tau * 1e3, avg, color=INK2, lw=0.7)
    axs[0].set_title(f'{name}：全{n}拍の波形を MIK の拍に揃えて平均', loc='left')
    tau2, env, _ = profile(*dfs['low'], beats, lo=-0.07, hi=0.12)
    axs[1].plot(tau2 * 1e3, env, color=COL['low'], lw=1.2)
    axs[1].set_title('40–150Hz の包絡の平均（オーケストレーターの粗い測定と同じ帯域）', loc='left')
    for ax in axs:
        ax.axvline(0, color=INK, lw=1.2, ls=(0, (4, 2))); style(ax)
    pr = (summ.get('iTunSMPB') or {}).get('primingMs', 0)
    if pr:
        for ax in axs:
            ax.axvline(pr, color=INK2, lw=0.8, ls=':')
        axs[0].text(pr + 1.5, axs[0].get_ylim()[1] * 0.85, f'+{pr:.1f}ms：priming を除かずに\nデコードした場合のキックの位置', color=INK2, fontsize=7.5, va='top',
                     bbox=dict(facecolor='white', edgecolor='none', pad=1.5))
    axs[-1].set_xlabel('MIK の拍の時刻からの時間（ms）。破線＝MIK の拍')
    fig.tight_layout()
    fig.savefig(f'{IMG}/tags-average-{name}.png', dpi=130); plt.close(fig)
    print('wrote', name)
