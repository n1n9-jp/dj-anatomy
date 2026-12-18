"""tempo と拍の一覧の間隔が食い違う曲で、どちらが音楽的な拍（4分音符）に近いかを、音の周期性と強弱から調べる。
使い方: python3 meter.py 短い名前[:開始秒-終了秒] [...]   （analyze.py の後に実行。OUT_DIR は analyze.py と同じ）

出すもの:
  1. フラックスの自己相関を、拍の一覧の間隔の 1/2・1・2・4 倍の遅れで読む（±3% の山）。
     4分音符の列なら、2 倍（2拍）と 4 倍（1小節）の遅れで値が高く、間隔そのもの（8分音符相当）でも高いことが多い。
  2. 偶数番目と奇数番目の拍（一覧の番号、0 始まり）の強さ。拍の位置（位相の軌跡で補正）の ±40ms で
     低域（40–150Hz）の包絡の山と、フラックスの山を拍ごとに測り、16 拍の窓ごとに偶数／奇数の中央値の比をとる。
     一覧が 8分音符の細かさなら、4分音符にあたる側（キック・スネアが乗る側）が一貫して強くなるはず。
     位相の軌跡がずれて 1 拍の半分以上になると、どちらの側かが入れ替わるので、|軌跡| < 0.25 拍の窓だけを使う。
"""
import os, sys, json
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '../tags'))
import analyze as A  # noqa: E402

D = A.D


def acf_at(ft, fl, t0, t1, period):
    out = {}
    for mult in (0.5, 1, 2, 4):
        per, v = A.acf_period(ft, fl, t0, t1, mult * period, rel=0.03)
        out[mult] = v
    return out


def main(arg):
    name, rng = (arg.split(':') + [None])[:2]
    bg = A.mik(name)
    beats = np.array(bg['beats'])
    x = A.load_mono(name)
    dur = len(x) / A.SR
    t0, t1 = (0.0, dur) if rng is None else map(float, rng.split('-'))
    ft, fl = A.flux_chunked(x)
    sel = np.nonzero((beats >= t0) & (beats < t1))[0]
    I = float(np.median(np.diff(beats[sel])))
    res = {'name': name, 'range': [t0, t1], 'list_bpm': 60 / I, 'tempo': bg['tempo']}
    res['acf'] = {str(k): v for k, v in acf_at(ft, fl, t0, t1, I).items()}
    # 強弱
    lo = signal.sosfiltfilt(signal.butter(4, [40, 150], 'bandpass', fs=A.SR, output='sos'), x.astype(np.float64))
    lenv = np.abs(signal.hilbert(lo))[::32]; lt = np.arange(len(lenv)) * 32 / A.SR
    tr = np.load(f'{D}/{name}.track.npy')
    shift = np.interp(beats, tr[:, 0], tr[:, 1]) / 1e3 if len(tr) else np.zeros(len(beats))
    Itr = np.interp(beats, tr[:, 0], tr[:, 3]) / 1e3 if len(tr) else np.full(len(beats), I)
    def pk(t, y, c):
        i0, i1 = np.searchsorted(t, [c - 0.04, c + 0.04])
        return float(y[i0:i1].max()) if i1 > i0 else np.nan
    low = np.array([pk(lt, lenv, b + s) for b, s in zip(beats, shift)])
    flx = np.array([pk(ft, fl, b + s) for b, s in zip(beats, shift)])
    ratios = {'low': [], 'flux': []}
    for k0 in range(sel[0] - sel[0] % 2, sel[-1] - 16, 16):
        kk = np.arange(k0, k0 + 16)
        if np.any(np.abs(shift[kk]) > 0.25 * Itr[kk]):
            continue
        for key, v in (('low', low), ('flux', flx)):
            ev, od = np.nanmedian(v[kk[kk % 2 == 0]]), np.nanmedian(v[kk[kk % 2 == 1]])
            ratios[key].append(ev / od)
    for key in ratios:
        r = np.array(ratios[key])
        res[f'even_odd_{key}'] = {'windows': int(len(r)), 'median_ratio': float(np.median(r)) if len(r) else None,
                                  'frac_even_stronger': float(np.mean(r > 1)) if len(r) else None}
    print(f"== {name} {t0:.0f}-{t1:.0f}s  一覧 {60 / I:.2f} BPM  tempo {bg['tempo']:.2f}")
    print('   自己相関（遅れ＝一覧の間隔の倍数）: ' + '  '.join(f'×{k}: {v:.3f}' if v is not None else f'×{k}: -' for k, v in res['acf'].items()))
    for key in ('low', 'flux'):
        e = res[f'even_odd_{key}']
        if e['windows']:
            print(f"   偶数/奇数（{key}）: 窓 {e['windows']}  比の中央値 {e['median_ratio']:.2f}  偶数が強い窓の割合 {e['frac_even_stronger']:.0%}")
        else:
            print(f"   偶数/奇数（{key}）: 使える窓なし")
    return res


if __name__ == '__main__':
    out = [main(a) for a in sys.argv[1:]]
    json.dump(out, open(f'{D}/meter.json', 'w'), indent=1, ensure_ascii=False)
