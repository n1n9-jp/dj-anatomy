"""W-2 の参照（analyze.py の関数を流用して 16拍区間で判定）。一時ファイル。"""
import os, sys, json
import numpy as np
_here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(_here, '..')); sys.path.insert(0, os.path.join(_here, '..', '..', 'tags'))
os.environ.setdefault('OUT_DIR', '/tmp/r2/out')
import analyze as A
from onset import onset_in_window
from scipy import signal
FR = A.FR; BIAS = A.BIAS_FLUX
P = dict(W=16, CONTRAST_MIN=1.4, CAND=0.8, AMBIG=0.85, AMBIG_SEP=0.25, LOW_CAND=0.1, LOW_DOM=2.0, LOW_DOM_HALF=0.125, CI_MAX=float(os.environ.get('CI_MAX', 5.0)), OK_MS=float(os.environ.get('OK_MS',25)), MIN_BEATS=8, CI_OFF_MAX=10.0, CONTRAST_OFF=2.0, CI='notch')

def circ_peaks(prof):
    n = len(prof); out = []
    for i in range(n):
        a, b, c = prof[(i-1) % n], prof[i], prof[(i+1) % n]
        if b > a and b >= c: out.append(i)
    return np.array(out, int)

def lowflux(x, sr, nfft=1024, hop=64, fmax=200.0):
    from scipy import signal as S
    nfr=(len(x)-nfft)//hop+1; win=S.get_window('hann',nfft); kmax=int(fmax*nfft/sr)
    out=np.zeros(nfr); prev=None
    for f0 in range(0,nfr,4096):
        f1=min(nfr,f0+4096); idx=np.arange(f0,f1)[:,None]*hop+np.arange(nfft)[None,:]
        L=np.log1p(100*np.abs(np.fft.rfft(x[idx]*win,axis=1)[:,1:kmax+1])/win.sum())
        full=L if prev is None else np.vstack([prev[None,:],L]); d=np.maximum(0,np.diff(full,axis=0)).sum(1)
        if prev is None: out[f0+1:f1]=d
        else: out[f0:f1]=d
        prev=L[-1]
    return out
def run(x, beats, sr, down=0, ft=None, fl=None, P=P):
    dur = len(x)/sr
    if ft is None: ft, fl = A.flux_chunked(x)
    LOWSEL = os.environ.get('LOWSEL','1')=='1'
    fll = lowflux(x, sr) if LOWSEL else None
    nb = len(beats)
    # 区間：downbeat から 16拍ごと。頭の端数も1区間
    starts = list(range(down % P['W'], nb - 1, P['W']))
    if starts[0] > 0: starts = [0] + starts
    segs = []
    for j, k0 in enumerate(starts):
        k1 = starts[j+1] if j+1 < len(starts) else nb - 1   # 最後の拍は使わない
        segs.append([k0, k1])
    W = []
    for k0, k1 in segs:
        bb = beats[k0:k1]
        I = float(np.median(np.diff(beats[k0:k1+1])))
        bb = bb[(bb - 0.5*I >= ft[0]) & (bb + 0.5*I <= ft[-1])]
        if len(bb) < P['MIN_BEATS']:
            W.append(None); continue
        tau, prof, n = A.seg_profile(ft, fl, bb, -0.5*I, 0.5*I)
        pk = circ_peaks(prof)
        if len(pk) == 0 or prof.mean() <= 0:
            W.append(None); continue
        mx = prof[pk].max()
        good = pk[prof[pk] >= P['CAND']*mx]
        d = dict(I=I, bb=bb, tau=tau, prof=prof, good=good, mx=mx, contrast=float(mx/(prof.mean()+1e-12)))
        if LOWSEL:
            _, lp, _ = A.seg_profile(ft, fll, bb, -0.5*I, 0.5*I)
            # 各候補の低域の強さ（候補の ±10ms の最大）
            k = max(1, int(0.010*FR))
            d['low'] = {int(g): float(max(lp[(g+j) % len(lp)] for j in range(-k, k+1))) for g in good}
            sg = [g for g in good if prof[g] >= P['AMBIG']*mx]
            # (c') 広帯域では弱い（最大の LOW_CAND 倍以上 AMBIG 倍未満）が、sg のどれからも AMBIG_SEP 拍以上離れ、
            # 近く（±LOW_DOM_HALF 拍）の低域が sg のどれよりも LOW_DOM 倍以上強い山があれば、sg をそれらに置き換える
            hw = max(k, int(P['LOW_DOM_HALF']*I*FR)); Lp = len(lp)
            lowmax = lambda g, h: float(max(lp[(g+j) % Lp] for j in range(-h, h+1)))
            lr = max([0.0] + [lowmax(g, hw) for g in sg])
            def far(g):
                return all(min(abs(g-h)/FR, I-abs(g-h)/FR) >= P['AMBIG_SEP']*I for h in sg)
            extra = [int(g) for g in pk if P['LOW_CAND']*mx <= prof[g] < P['AMBIG']*mx and far(g) and lowmax(g, hw) >= P['LOW_DOM']*lr and lowmax(g, hw) > 0]
            if extra:
                for g in extra: d['low'][g] = lowmax(g, k)
                sg = extra
            if len(sg) > 1:
                lm = max(d['low'][g] for g in sg)
                d['strong'] = [g for g in sg if d['low'][g] >= P['AMBIG']*lm]
            else: d['strong'] = sg
        W.append(d)
    # 軌跡
    idx = [i for i, w in enumerate(W) if w is not None]
    track = {}
    if idx:
        s = max(idx, key=lambda i: W[i]['contrast'])
        w = W[s]; g = (max(w['strong'], key=lambda g: w['low'][g]) if LOWSEL else w['good'][np.argmax(w['prof'][w['good']])])
        track[s] = w['tau'][g]; w['gsel'] = g
        for order in ([i for i in idx if i > s], [i for i in idx if i < s][::-1]):
            prev = track[s]
            for i in order:
                w = W[i]; I = w['I']
                best = None
                strong = w['strong'] if LOWSEL else [g for g in w['good'] if w['prof'][g] >= P['AMBIG']*w['mx']]
                for g in strong:
                    c = w['tau'][g]
                    for m in (round((prev-c)/I)+d for d in (-1, 0, 1)):
                        v = c + m*I; dd = abs(v-prev)
                        if best is None or dd < best[0]: best = (dd, v, g)
                track[i] = best[1]; w['gsel'] = best[2]; prev = best[1]
        # 1拍の整数倍：頭の 1割（最低3区間）の中央値が ±0.5拍
        I0 = np.median([W[i]['I'] for i in idx])
        h = np.median([track[i] for i in idx[:max(3, len(idx)//10)]])
        sh = np.round(h/I0)*I0
        for i in idx: track[i] -= sh
    out = []
    for si, (k0, k1) in enumerate(segs):
        w = W[si]
        r = dict(fromBeat=k0, toBeat=k1, status='unknown', offsetMs=None, why=[])
        out.append(r)
        if w is None: r['why'].append('拍が少ない'); continue
        ph = track[si]
        # 曖昧さ：選んだ山から 0.25拍以上離れた候補が、選んだ山の 0.85倍以上
        gsel = w['gsel']; I = w['I']
        if os.environ.get('AMBIG_MODE','sep') == 'ratio':
            if w['prof'][gsel] < P['AMBIG']*w['mx']: r['why'].append('拍から離れた位置の音のほうが強い')
        else:
          for g in (w['strong'] if LOWSEL else w['good']):
            dt = abs(w['tau'][g]-w['tau'][gsel]); dt = min(dt, I-dt)
            if dt >= P['AMBIG_SEP']*I and w['prof'][g] >= P['AMBIG']*w['prof'][gsel]:
                r['why'].append('拍から離れた位置にも同じくらい強い音'); break
        vals = []
        for b in w['bb']:
            q = onset_in_window('flux', ft, fl, b+ph-0.06, b+ph+0.06)
            if q and q[0] is not None: vals.append(((q[0]-b)*1e3-BIAS, q[1]))
        v = np.array(vals)
        if len(v) < P['MIN_BEATS']:
            r['why'].append('拍が少ない'); continue
        strong = v[v[:,1] >= np.percentile(v[:,1], 50), 0]
        med = float(np.median(strong))
        q1, q3 = np.percentile(strong, [25, 75])
        ci = float(1.57*(q3-q1)/np.sqrt(len(strong)))
        rng = np.random.default_rng(0)
        bs = np.median(rng.choice(strong, (400, len(strong))), axis=1)
        ci_bs = float((np.percentile(bs, 97.5)-np.percentile(bs, 2.5))/2)
        r.update(contrast=w['contrast'], ci=ci, ci_bs=ci_bs, med=med, phase=float(ph*1e3-BIAS), n=len(strong))
        if w['contrast'] < P['CONTRAST_MIN']: r['why'].append('山が弱い')
        if r['why']: continue
        T = P['OK_MS']
        if ci <= P['CI_MAX'] and abs(med) <= T: r['status'] = 'ok'; r['offsetMs'] = med
        elif abs(med) - ci > T and ci <= P['CI_OFF_MAX'] and w['contrast'] >= P['CONTRAST_OFF']: r['status'] = 'off'; r['offsetMs'] = med
        else: r['why'].append('中央値が定まらない')
    return out

def load(name):
    a = np.fromfile(f"{os.environ['OUT_DIR']}/{name}.chrome44100.f32", '<f4').reshape(-1, 2)
    return a.mean(axis=1)

if __name__ == '__main__':
    for nm in sys.argv[1:]:
        bg = A.mik(nm); beats = np.array(bg['beats'])
        x = load(nm)
        res = run(x, beats, 44100)
        c = {}
        for r in res: c[r['status']] = c.get(r['status'], 0)+1
        print(f'== {nm} {c}')
        for r in res:
            t = beats[r['fromBeat']]
            if 'med' in r:
                print(f"  {r['fromBeat']:4d}-{r['toBeat']:4d} {t:6.1f}s {r['status']:7s} med {r['med']:+7.1f} 軌跡 {r['phase']:+7.1f} 際立ち {r['contrast']:.2f} CI {r['ci']:.1f}/{r['ci_bs']:.1f} {' '.join(r['why'])}")
            else:
                print(f"  {r['fromBeat']:4d}-{r['toBeat']:4d} {t:6.1f}s {r['status']} {' '.join(r['why'])}")

def dump(names, path):
    out = {}
    for nm in names:
        bg = A.mik(nm); beats = np.array(bg['beats'])
        out[nm] = run(load(nm), beats, 44100)
        for r in out[nm]: r.pop('why', None)
    json.dump(out, open(path, 'w'))
