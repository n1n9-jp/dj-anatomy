"""MIK の拍の一覧（beatgrid.beats）と実際の音のずれを、曲の頭から終わりまで区間ごとに測る（B2・B6 の下調べ）。

使い方: python3 analyze.py 短い名前 [...]
  OUT_DIR（既定 /tmp/dj-anatomy-beatgrid）に次が要る:
    <名前>.m4a              … 曲ファイル（記号リンクでよい。MIK のタグを tools/dump-tags.mjs で読む）
    <名前>.chrome44100.f32  … spikes/tags/chrome-decode.mjs でデコードした音声
    calibration.json        … spikes/tags/calibrate.py の結果（測り方の偏り）
  結果: OUT_DIR/<名前>.analysis.json、OUT_DIR/<名前>.perbeat.npy

測り方（T1 の方法を区間ごとにしたもの。値は「音の立ち上がり − 拍の時刻」、正なら音が遅い）:
  1. 区間（既定 15 秒。曲の長さを等分）ごとに、拍に揃えた広帯域フラックスの平均を、拍の間隔の ±45% の範囲で作る。
     一番高い山の位置（peak_ms）と、拍の ±80ms 以内の山の位置（区間の位相）を出す。
  2. 区間の位相の ±60ms の窓で、拍ごとにフラックスの山（flux）を測る。立ち上がりが目立つ上位半分の中央値と四分位範囲を出す。
  3. 同じ区間で、波形そのものを拍に揃えて平均し、1kHz 以上の振幅の始点（amp_coherent）も出す（T1 と同じ）。
  4. 判定: 拍の近くの山の際立ち（山 ÷ 平均）が CONTRAST_MIN 未満、その山が一番高い山の RATIO_MIN 倍未満（裏拍などが強い、
     またはテンポのずれで拍から 80ms 以上離れた）、拍ごとの値の中央値の 95% 区間（ブートストラップ）の半幅が CI_MAX 超
     のどれかなら「測れない」。拍ごとのばらつき（四分位範囲）は、生演奏のゆらぎも含むので判定には使わず、値として出す。
     それ以外で flux と amp_coherent の差が AGREE_MAX 超なら「方法で割れる」（立ち上がりの定義しだいで値が変わる）、残りが「測れる」。
"""
import os, sys, json, subprocess
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '../tags'))
from onset import SR, amp_env, onset_in_window  # noqa: E402

D = os.environ.get('OUT_DIR', '/tmp/dj-anatomy-beatgrid')
SEG = float(os.environ.get('SEG_SEC', 15))
CONTRAST_MIN, CI_MAX, AGREE_MAX, LOCAL, RATIO_MIN = 1.4, 3.0, 8.0, 0.08, 0.85
RNG = np.random.default_rng(0)
NFFT, HOP = 1024, 64
FR = SR / HOP

cal = json.load(open(f'{D}/calibration.json'))
BIAS_FLUX = cal['kick']['flux']['per_beat_median_ms']
BIAS_AMPC = cal['kick']['amp_coherent']['profile_ms']


def mik(name):
    j = json.loads(subprocess.check_output(['node', os.path.join(HERE, '../../tools/dump-tags.mjs'), '--json', f'{D}/{name}.m4a']))[0]
    items = [i for i in j['mp4']['ilst'] if i.get('name') == 'beatgrid']
    return items[0]['decoded']['base64json'] if items else None


def load_mono(name):
    a = np.fromfile(f'{D}/{name}.chrome44100.f32', '<f4').reshape(-1, 2)
    return a.mean(axis=1)


def flux_chunked(x):
    """onset.py の flux と同じ定義（n=1024, hop=64, log1p(100|Z|) の正の差分の和）を、長い曲でもメモリに乗るよう区切って計算。
    フレーム k の中心は (k*HOP + NFFT/2)/SR、flux[k] はフレーム k と k-1 の差（k>=1）。"""
    nfr = (len(x) - NFFT) // HOP + 1
    win = signal.get_window('hann', NFFT).astype(np.float32)
    out = np.zeros(nfr, np.float32)
    prev = None
    step = 4096  # フレーム数
    for f0 in range(0, nfr, step):
        f1 = min(nfr, f0 + step)
        idx = (np.arange(f0, f1)[:, None] * HOP + np.arange(NFFT)[None, :])
        fr = x[idx].astype(np.float32) * win
        L = np.log1p(100 * np.abs(np.fft.rfft(fr, axis=1)) / win.sum()).astype(np.float32)
        full = L if prev is None else np.vstack([prev[None, :], L])
        d = np.maximum(0, np.diff(full, axis=0)).sum(axis=1)
        if prev is None:
            out[f0 + 1:f1] = d
        else:
            out[f0:f1] = d
        prev = L[-1]
    t = (np.arange(nfr) * HOP + NFFT / 2) / SR
    return t, out


def seg_profile(t, y, beats, lo, hi):
    tau = np.arange(lo, hi, 1 / FR)
    acc = np.zeros_like(tau); n = 0
    for b in beats:
        if b + lo < t[0] or b + hi > t[-1]:
            continue
        acc += np.interp(b + tau, t, y); n += 1
    return tau, acc / max(n, 1), n


def coherent_amp(x, beats, center, half=0.06):
    lo, hi = center - half - 0.05, center + half + 0.05
    tau = np.arange(int(lo * SR), int(hi * SR)) / SR
    acc = np.zeros(len(tau)); n = 0
    for b in beats:
        i = int(round((b + lo) * SR))
        if i < 0 or i + len(tau) > len(x):
            continue
        acc += x[i:i + len(tau)]; n += 1
    if n < 4:
        return None
    env = amp_env(acc / n)
    r = onset_in_window('amp', tau, env, center - half, center + half)
    return r[0] if r and r[0] is not None else None


def acf_period(env_t, env, t0, t1, period, rel=0.06):
    """区間 [t0, t1) のオンセット包絡の自己相関で、period 付近（±rel）の山の周期を返す（放物線で補間）。"""
    i0, i1 = np.searchsorted(env_t, [t0, t1])
    e = env[i0:i1].astype(np.float64)
    if len(e) < FR * 8:
        return None, None
    e = e - e.mean()
    n = len(e)
    f = np.fft.rfft(e, 2 * n)
    ac = np.fft.irfft(f * np.conj(f))[:n]
    ac /= ac[0] + 1e-12
    l0, l1 = int(period * (1 - rel) * FR), int(period * (1 + rel) * FR) + 1
    if l1 + 1 >= n:
        return None, None
    k = l0 + int(np.argmax(ac[l0:l1]))
    a, b, c = ac[k - 1], ac[k], ac[k + 1]
    den = a - 2 * b + c
    off = 0.5 * (a - c) / den if den != 0 else 0
    return (k + off) / FR, float(b)


def analyze(name):
    bg = mik(name)
    if bg is None:
        return {'name': name, 'beatgrid': None}
    beats = np.array(bg['beats'], dtype=np.float64)
    x = load_mono(name)
    dur = len(x) / SR
    ft, fl = flux_chunked(x)
    iv = np.diff(beats)
    res = {'name': name, 'duration': dur, 'tempo': bg['tempo'], 'n_beats': len(beats),
           'first_beat': float(beats[0]), 'last_beat': float(beats[-1]),
           'interval_bpm_median': float(60 / np.median(iv)), 'interval_bpm_min': float(60 / iv.max()),
           'interval_bpm_max': float(60 / iv.min()),
           'interval_constant': bool(np.ptp(iv) < 1e-6),
           'bias_ms': {'flux': BIAS_FLUX, 'amp_coherent': BIAS_AMPC}, 'segments': []}
    perbeat = np.full((len(beats), 4), np.nan)  # 拍の時刻, flux のずれ(ms, 補正後), 目立ち具合, 区間番号
    perbeat[:, 0] = beats
    nseg = max(1, int(round(dur / SEG)))
    edges = np.linspace(0, dur, nseg + 1)
    for s in range(nseg):
        t0, t1 = float(edges[s]), float(edges[s + 1])
        idx = np.nonzero((beats >= t0) & (beats < t1))[0]
        seg = {'i': s, 't0': t0, 't1': t1, 'n_beats': int(len(idx))}
        res['segments'].append(seg)
        if len(idx) < 8:
            seg['status'] = '拍が少ない'; seg['why'] = []
            continue
        bb = beats[idx]
        I = float(np.median(np.diff(bb)))
        seg['list_bpm'] = 60 / I
        # 1. 拍に揃えたフラックスの平均。拍の間隔の ±45% で一番高い山（peak）と、拍の ±LOCAL 以内の山（phase）
        tau, prof, n = seg_profile(ft, fl, bb, -0.45 * I, 0.45 * I)
        def peak_at(mask):
            ii = np.nonzero(mask)[0]
            p = ii[int(np.argmax(prof[ii]))]
            off = 0
            if 0 < p < len(prof) - 1:
                a, b_, c = prof[p - 1], prof[p], prof[p + 1]
                den = a - 2 * b_ + c
                off = 0.5 * (a - c) / den if den != 0 else 0
            return p, tau[p] + off / FR
        pg, tg = peak_at(np.ones(len(prof), bool))
        pl, phase = peak_at(np.abs(tau) <= LOCAL)
        seg['peak_ms'] = float(tg * 1e3 - BIAS_FLUX)          # 一番高い山（拍から離れていてもよい）
        seg['flux_profile_ms'] = float(phase * 1e3 - BIAS_FLUX)  # 拍の近くの山
        seg['contrast'] = float(prof[pl] / (prof.mean() + 1e-12))
        seg['local_ratio'] = float(prof[pl] / prof[pg])
        # 2. 拍ごと
        vals = []
        for k, b in zip(idx, bb):
            r = onset_in_window('flux', ft, fl, b + phase - 0.06, b + phase + 0.06)
            if r and r[0] is not None:
                perbeat[k, 1] = (r[0] - b) * 1e3 - BIAS_FLUX
                perbeat[k, 2] = r[1]
            perbeat[k, 3] = s
        d = perbeat[idx, 1]; sal = perbeat[idx, 2]
        ok = ~np.isnan(d)
        strong = ok & (sal >= np.nanpercentile(sal, 50))
        dv = d[strong]
        seg['flux_beat_median_ms'] = float(np.median(dv))
        seg['flux_beat_p25_ms'] = float(np.percentile(dv, 25))
        seg['flux_beat_p75_ms'] = float(np.percentile(dv, 75))
        seg['flux_beat_iqr_ms'] = seg['flux_beat_p75_ms'] - seg['flux_beat_p25_ms']
        # 中央値の不確かさ（ブートストラップ 400 回の 95% 区間の半幅）
        bs = np.median(RNG.choice(dv, (400, len(dv))), axis=1)
        seg['flux_median_ci_ms'] = float((np.percentile(bs, 97.5) - np.percentile(bs, 2.5)) / 2)
        # 3. 波形の平均での始点
        c = coherent_amp(x, bb, phase)
        seg['amp_coherent_ms'] = None if c is None else float(c * 1e3 - BIAS_AMPC)
        # 4. 判定
        why = []
        if seg['contrast'] < CONTRAST_MIN: why.append('山が弱い')
        if seg['local_ratio'] < RATIO_MIN: why.append('拍から離れた位置の音のほうが強い')
        if seg['flux_median_ci_ms'] > CI_MAX: why.append('中央値が定まらない')
        if why:
            seg['status'] = '測れない'
        elif c is None or abs(seg['amp_coherent_ms'] - seg['flux_beat_median_ms']) > AGREE_MAX:
            seg['status'] = '方法で割れる'; why.append('flux と amp の差が %gms 超' % AGREE_MAX)
        else:
            seg['status'] = '測れる'
        seg['why'] = why
        # 音から求めた区間のテンポ（フラックスの自己相関）
        # 8 拍ぶんの遅れの自己相関の山から求める（1 拍の遅れより細かく測れる）。一覧の ±3% で探す
        per, acv = acf_period(ft, fl, t0, t1, 8 * I, rel=0.03)
        seg['audio_bpm'] = None if per is None else 60 / (per / 8)
        seg['audio_acf'] = acv
    np.save(f'{D}/{name}.perbeat.npy', perbeat)
    # 位相の軌跡（参考）: 16 拍ずつ（8 拍ずらし）、拍に揃えたフラックスの平均を 1 拍の周期ぶん（±0.5 拍）作り、
    # 高さが最大の 0.8 倍以上の山のうち、1 拍の整数倍ずらしも含めて前の窓の値に一番近いものをつなぐ（ずれが 1 拍を超えても追える）。
    # 曲の頭は、際立ちの最も大きい窓から始めて前後へたどる。
    wins = []
    for k0 in range(0, len(beats) - 16, 8):
        bb = beats[k0:k0 + 16]
        I = float(np.median(np.diff(bb)))
        tau, prof, n = seg_profile(ft, fl, bb, -0.5 * I, 0.5 * I)
        if n < 8:
            continue
        cand = signal.find_peaks(np.r_[prof[-1], prof, prof[0]])[0] - 1
        cand = cand[(cand >= 0) & (cand < len(prof))]
        if len(cand) == 0:
            continue
        good = cand[prof[cand] >= 0.8 * prof[cand].max()]
        wins.append((float(bb[8]), I, tau[good], prof[good] / (prof.mean() + 1e-12)))
    track = [None] * len(wins)
    if wins:
        start = int(np.argmax([w[3].max() for w in wins]))
        w = wins[start]; j = int(np.argmax(w[3]))
        track[start] = [w[0], w[2][j], w[3][j], w[1]]
        for order in (range(start + 1, len(wins)), range(start - 1, -1, -1)):
            prev = track[start][1]
            for i in order:
                t, I, taus, cons = wins[i]
                opts = [(abs(c + m * I - prev), c + m * I, cc) for c, cc in zip(taus, cons)
                        for m in (round((prev - c) / I) + d for d in (-1, 0, 1))]
                _, v, cc = min(opts)
                track[i] = [t, v, cc, I]
                prev = v
    track = np.array([[t, v * 1e3 - BIAS_FLUX, cc, I * 1e3] for t, v, cc, I in track]) if wins else np.zeros((0, 4))
    if len(track):
        # 1 拍の整数倍の不定さは、曲の頭（最初の 1 割の窓の中央値）が ±0.5 拍に入るように決める（曲の頭ではグリッドが合っていると仮定）
        I0 = np.median(track[:, 3])
        h = np.median(track[:max(3, len(track) // 10), 1])
        track[:, 1] -= np.round(h / I0) * I0
    np.save(f'{D}/{name}.track.npy', track)
    if len(track):
        res['track_min_ms'], res['track_max_ms'] = float(track[:, 1].min()), float(track[:, 1].max())
    ok = [g for g in res['segments'] if g.get('status') == '測れる']
    res['n_seg_split'] = sum(g.get('status') == '方法で割れる' for g in res['segments'])
    res['n_seg'] = len(res['segments']); res['n_seg_ok'] = len(ok)
    if ok:
        m = np.array([g['flux_beat_median_ms'] for g in ok])
        res['ok_median_min'], res['ok_median_max'] = float(m.min()), float(m.max())
        res['ok_median_range'] = float(m.max() - m.min())
        # 区間の中央値の、時刻に対する傾き（ms/分）
        tc = np.array([(g['t0'] + g['t1']) / 2 for g in ok])
        if len(ok) >= 3:
            res['slope_ms_per_min'] = float(np.polyfit(tc / 60, m, 1)[0])
    # 曲全体の音のテンポ（16 拍ぶんの遅れの自己相関の山。一覧の ±2% で探す）と、一覧とのテンポの差から見込まれるずれの増え方
    if res['interval_constant']:
        I = float(np.median(iv))
        per, acv = acf_period(ft, fl, 0, dur, 16 * I, rel=0.02)
        if per is not None:
            Pa = per / 16
            res['audio_bpm_whole'] = 60 / Pa
            res['audio_acf_whole'] = acv
            res['predicted_drift_ms_per_min'] = (Pa / I - 1) * 60 * 1e3
    # 直線（固定 BPM）に当てはめ直した場合: 測れる区間の拍ごとの立ち上がり時刻に、拍番号の直線を当てはめる
    okseg = {g['i'] for g in ok}
    sel = np.array([(not np.isnan(r[1])) and (int(r[3]) in okseg if not np.isnan(r[3]) else False) for r in perbeat])
    if sel.sum() > 20 and res['interval_constant']:
        k = np.nonzero(sel)[0]
        on = perbeat[k, 0] + perbeat[k, 1] / 1e3
        A = np.c_[np.ones(len(k)), k]
        coef, *_ = np.linalg.lstsq(A, on, rcond=None)
        # 外れ値（他の楽器を拾った拍）に引っ張られないよう、残差の大きい拍を除いてもう一度
        r = on - A @ coef
        keep = np.abs(r - np.median(r)) < 0.015
        coef, *_ = np.linalg.lstsq(A[keep], on[keep], rcond=None)
        T = coef[1]
        res['refit'] = {'bpm': float(60 / T), 'first': float(coef[0]),
                        'bpm_diff_vs_list': float(60 / T - 60 / np.median(iv))}
        fit = coef[0] + np.arange(len(beats)) * T
        rr = []
        for g in ok:
            ii = np.nonzero((perbeat[:, 3] == g['i']) & ~np.isnan(perbeat[:, 1]))[0]
            d = (perbeat[ii, 0] + perbeat[ii, 1] / 1e3 - fit[ii]) * 1e3
            sal = perbeat[ii, 2]
            g['refit_median_ms'] = float(np.median(d[sal >= np.percentile(sal, 50)]))
            rr.append(g['refit_median_ms'])
        res['refit']['ok_median_min'], res['refit']['ok_median_max'] = float(min(rr)), float(max(rr))
    json.dump(res, open(f'{D}/{name}.analysis.json', 'w'), indent=1, ensure_ascii=False)
    return res


if __name__ == '__main__':
    for nm in sys.argv[1:]:
        r = analyze(nm)
        if r.get('beatgrid', 1) is None:
            print(nm, 'beatgrid なし'); continue
        print(f"\n== {nm} 割れる {r['n_seg_split']}  tempo {r['tempo']:.3f}  拍の間隔 {r['interval_bpm_median']:.3f} BPM（{r['interval_bpm_min']:.2f}〜{r['interval_bpm_max']:.2f}） 測れる区間 {r['n_seg_ok']}/{r['n_seg']}"
              f"  中央値 {r.get('ok_median_min', np.nan):+.1f}〜{r.get('ok_median_max', np.nan):+.1f}ms  傾き {r.get('slope_ms_per_min', np.nan):+.2f}ms/分")
        if 'audio_bpm_whole' in r:
            print(f"   曲全体の音のテンポ {r['audio_bpm_whole']:.3f}（自己相関 {r['audio_acf_whole']:.2f}）→ 見込まれるずれの増え方 {r['predicted_drift_ms_per_min']:+.0f}ms/分")
        if 'track_min_ms' in r:
            print(f"   位相の軌跡（参考）: {r['track_min_ms']:+.0f}〜{r['track_max_ms']:+.0f}ms")
        if 'refit' in r:
            f = r['refit']
            print(f"   直線に当てはめ直し: {f['bpm']:.4f} BPM（一覧との差 {f['bpm_diff_vs_list']:+.4f}）区間の中央値 {f['ok_median_min']:+.1f}〜{f['ok_median_max']:+.1f}ms")
        for g in r['segments']:
            if 'flux_beat_median_ms' not in g:
                print(f"   {g['t0']:6.0f}s {g['status']}"); continue
            ac = g['amp_coherent_ms']
            print(f"   {g['t0']:6.0f}s 列{g['list_bpm']:7.2f} 音{(g['audio_bpm'] or 0):7.2f}  flux {g['flux_beat_median_ms']:+6.1f}（{g['flux_beat_p25_ms']:+.1f}〜{g['flux_beat_p75_ms']:+.1f}）"
                  f" 山{g['flux_profile_ms']:+6.1f} 最大の山{g['peak_ms']:+6.0f} 比{g['local_ratio']:.2f} amp {('%+6.1f' % ac) if ac is not None else '  なし'} 際立ち {g['contrast']:.2f} CI±{g['flux_median_ci_ms']:.1f}  {g['status']} {' '.join(g['why'])}")
