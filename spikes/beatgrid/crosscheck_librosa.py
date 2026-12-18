"""独立した確認: librosa の拍追跡（動的計画法、tightness=400）の拍と、拍の一覧のずれを曲の時刻ごとに出す。
使い方（librosa は別の venv に入れる。リポジトリの依存には入れない）:
  python3 -m venv --system-site-packages /tmp/venv && /tmp/venv/bin/pip install librosa
  OUT_DIR=... /tmp/venv/bin/python crosscheck_librosa.py 短い名前 [...]   → OUT_DIR/librosa_beats.json
注意: librosa はテンポを粗く量子化するので、テンポが一定の曲（deep など）では見かけのずれが出る。揺れの向きと大きさの目安にだけ使う。
"""
import os, sys, json, numpy as np, librosa
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '../tags'))
import analyze as A
out={}
for name in sys.argv[1:]:
    bg=A.mik(name); beats=np.array(bg['beats']); x=A.load_mono(name)
    y=librosa.resample(x,orig_sr=44100,target_sr=22050)
    hop=128
    oenv=librosa.onset.onset_strength(y=y,sr=22050,hop_length=hop)
    I=np.median(np.diff(beats))
    _,bt=librosa.beat.beat_track(onset_envelope=oenv,sr=22050,hop_length=hop,start_bpm=60/I,tightness=400,units='time')
    # 各 librosa 拍に一番近い一覧の拍の位置との差を、一覧の拍番号（小数）で表し、連続になるようつなぐ
    idx=np.interp(bt,beats,np.arange(len(beats)))
    frac=idx-np.round(idx)
    ph=np.unwrap(frac*2*np.pi)/(2*np.pi)
    ph-=np.round(np.median(ph[:max(3,len(ph)//10)]))
    off=ph*I*1e3
    lbpm=60/np.median(np.diff(bt))
    out[name]=dict(t=bt.tolist(),off_ms=off.tolist(),librosa_bpm=float(lbpm))
    seg=[(t0, np.median(off[(bt>=t0)&(bt<t0+30)])) for t0 in range(0,int(bt[-1]),30) if ((bt>=t0)&(bt<t0+30)).sum()>4]
    print(f'== {name}  一覧 {60/I:.2f}  librosa の拍の間隔 {lbpm:.2f}  拍数 {len(bt)} vs {len(beats)}')
    print('   30秒ごとのずれ(ms):',' '.join(f'{v:+.0f}' for _,v in seg))
json.dump(out,open(f'{A.D}/librosa_beats.json','w'))
