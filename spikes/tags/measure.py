"""MIK の拍の時刻と、Chrome でデコードした音声の立ち上がりのずれを測る。
使い方: python3 measure.py 曲.m4a [...]   （先に chrome-decode.mjs と calibrate.py を実行しておく）
  MIK の拍は tools/dump-tags.mjs --json で読む。音声は OUT_DIR/<名前>.chrome44100.f32（2ch, float32LE）。
  結果は OUT_DIR/measure.json と標準出力。
"""
import os, sys, json, subprocess
import numpy as np
from onset import SR, METHODS, detection_functions, per_beat, profile, profile_onset, coherent_amp_onset

D = os.environ.get('OUT_DIR', '/tmp/dj-anatomy-tags')
HERE = os.path.dirname(os.path.abspath(__file__))
cal = json.load(open(f'{D}/calibration.json'))
# 偏りの補正には「短いクリック＋キック」の合成（kick）で測った値を使う。音色による偏りの幅は calibration.json の他の種類を参照
BIAS = {m: cal['kick'][m]['per_beat_median_ms'] for m in METHODS}
BIAS['amp_coherent'] = cal['kick']['amp_coherent']['profile_ms']

def mik(path):
    j = json.loads(subprocess.check_output(['node', os.path.join(HERE, '../../tools/dump-tags.mjs'), '--json', path]))[0]
    return j['summary'], [i for i in j['mp4']['ilst'] if i.get('name') == 'beatgrid'][0]['decoded']['base64json']

def load_mono(name):
    a = np.fromfile(f'{D}/{name}.chrome44100.f32', '<f4').reshape(-1, 2)
    return a.mean(axis=1).astype(np.float64)

def stats(v):
    v = v[~np.isnan(v)]
    return {'n': int(len(v)), 'median': float(np.median(v)), 'p10': float(np.percentile(v, 10)),
            'p25': float(np.percentile(v, 25)), 'p75': float(np.percentile(v, 75)), 'p90': float(np.percentile(v, 90))}

out = {'bias_ms_from_calibration_kick': BIAS}
for path in sys.argv[1:]:
    name = os.path.basename(path).rsplit('.', 1)[0]
    summ, bg = mik(path)
    beats = np.array(bg['beats'])
    x = load_mono(name)
    dfs = detection_functions(x)
    pb = per_beat(dfs, beats)
    r = {'tempo': bg['tempo'], 'beats': len(beats), 'iTunSMPB': summ.get('iTunSMPB'), 'methods': {}}
    for m in METHODS:
        b, d, sal = pb[m].T
        d = d * 1e3 - BIAS[m]  # 補正後（ms）
        thr = np.nanpercentile(sal, 50)
        strong = sal >= thr  # 目立つ立ち上がりの拍（上位半分）
        thirds = np.array_split(np.arange(len(b)), 3)
        tau, prof, n = profile(*dfs[m], beats)
        r['methods'][m] = {
            'all': stats(d), 'strong_half': stats(d[strong]),
            'thirds_strong_median': [float(np.nanmedian(d[i][strong[i]])) for i in thirds],
            'profile': float(profile_onset(m, tau, prof) * 1e3 - BIAS[m]),
        }
        # 拍ごとの値を保存（図で使う）
        np.save(f'{D}/{name}.perbeat.{m}.npy', np.c_[b, d, sal])
    c, _, _ = coherent_amp_onset(x, beats)
    r['methods']['amp_coherent'] = {'profile': float(c * 1e3 - BIAS['amp_coherent'])}
    thirds = np.array_split(beats, 3)
    r['methods']['amp_coherent']['thirds'] = [float(coherent_amp_onset(x, b)[0] * 1e3 - BIAS['amp_coherent']) for b in thirds]
    tt = np.arange(len(x)) / SR
    r['methods']['flux']['thirds_profile'] = [float(profile_onset('flux', *profile(*dfs['flux'], b)[:2]) * 1e3 - BIAS['flux']) for b in thirds]
    out[name] = r
    print(f'\n== {name}  tempo {bg["tempo"]}  beats {len(beats)}')
    for m in METHODS:
        q = r['methods'][m]
        s = q['strong_half']
        print(f"  {m:5s} 平均波形 {q['profile']:6.1f}ms | 拍ごと(上位半分) 中央 {s['median']:6.1f}  p10–p90 {s['p10']:6.1f}–{s['p90']:6.1f}  n={s['n']} | 全拍 中央 {q['all']['median']:6.1f} | 頭/中/終わり {['%.1f' % v for v in q['thirds_strong_median']]}")
    print(f"  amp_coherent（波形を拍で平均）{r['methods']['amp_coherent']['profile']:6.1f}ms  頭/中/終わり {['%.1f' % v for v in r['methods']['amp_coherent']['thirds']]}")
    print(f"  flux 平均波形 頭/中/終わり {['%.1f' % v for v in r['methods']['flux']['thirds_profile']]}")
json.dump(out, open(f'{D}/measure.json', 'w'), indent=1)
