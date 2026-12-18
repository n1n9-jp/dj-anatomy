# グリッドと音のずれの判定（R2、W-2 の仕様）

- 作成：2026年12月18日（調査担当の報告をオーケストレーターが整理）
- 実装先：`app/src/analysis/drift.ts`（Web Worker で動かす）
- 参照：`spikes/beatgrid/drift_ref/`（Python の参照実装 `ref.py`、目標値 `ref.json`・`final.txt`、JS の試作 `drift.mjs`）
- 表記：【実行】このワークスペースで動かして確認、【推測】確かめていない判断

## 決定事項

- **「合っている」の閾値は ±25ms にする**（オーケストレーターが決定）。`docs/spikes/beatgrid.md` 6章の ±10ms では、電子音楽の tokyo に `off` が3区間出た（−15.4、−16.4、+11.6ms）【実行】。この判定は「グリッドと音がずれている区間を知らせる」ためのもので、レッスンの判定（±10ms）とは別に扱う。
- 判定は16拍ごとの区間（`DriftSegment` の fromBeat／toBeat）で行う。
- `analyze.py` から次の点を変える。
  - (a) 15秒区間ではなく16拍区間。
  - (b) 拍の ±80ms 以内の山ではなく、区間ごとの位相の軌跡で判定する（そのままでは +120ms のずれを `off` にできない）。
  - (c) 最大の0.85倍以上の候補が複数あれば、低域フラックスが一番強い候補に絞ってから、前の区間に一番近いものを選ぶ（裏拍のハイハットを拾わないため）。
  - (c') 広帯域で弱いキックの扱い（W-2c で追加、2026年12月18日）：(c) の候補（0.85倍以上）のどれからも0.25拍以上離れ、広帯域で最大の0.1倍以上あり、近く（±1/8拍）の低域フラックスが (c) の候補のどれの近くの低域よりも2倍以上強い山があれば、候補をそれらに置き換える（そのあと (c) と同じく低域で絞る）。低い正弦波だけのキック（クリックなし）は広帯域のフラックスが小さく、白色雑音に近い裏拍のハイハットの約1/3にしかならない。(c) は0.85倍以上の候補の中でしか低域を比べないので、ハイハットだけが候補になり、グリッドが正しい曲が全区間「半拍（124BPM で約+244ms）の off」になっていた（`app/test/browser/analysis-worker.test.mjs` の5分の合成曲）【実行】。低域の立ち上がりは広帯域より遅れて出る（deep で10〜30ms）ため、この比較だけは ±10ms ではなく ±1/8拍で見る。±10ms・離れの条件なしで試すと、deep でキックの低域の尾（+11〜+30ms）や裏の −0.4拍の山が候補に入った【実行】。参照6曲では (c') は一度も働かず、結果は変わらない【実行】。
  - (d) 絞ったあとも、選んだ山から0.25拍以上離れた候補が0.85倍以上あれば `unknown`。
  - (e) 区間の幅はブートストラップではなく `CI = 1.57·IQR/√n`（乱数を使わない）。
  - (f) 下の閾値。
  - (g) 「方法で割れる」はなくす。
- IIR フィルタは使わない。FFT は自前か fft.js（MIT）。`Math.hypot` は遅いので `Math.sqrt(re*re + im*im)`。

## パラメータ

```ts
const P = { NFFT: 1024, HOP: 64, LOW_HZ: 200, WIN_BEATS: 16, MIN_BEATS: 8,
  CAND: 0.8, AMBIG: 0.85, AMBIG_SEP: 0.25, LOW_CAND: 0.1, LOW_DOM: 2, LOW_DOM_HALF: 0.125, CONTRAST_MIN: 1.4, CONTRAST_OFF: 2.0,
  PEAK_HALF: 0.060, LOW_PEAK_HALF: 0.010, CI_MAX: 5, CI_OFF_MAX: 10, OK_MS: 25,
  BIAS_FLUX_MS: -4.7735 };
```

- LOW_CAND・LOW_DOM・LOW_DOM_HALF は規則 (c')。LOW_DOM_HALF は拍の長さに対する割合。LOW_CAND は 0.2 だと、ハイハットを2倍（0.3）にした合成曲でキックが0.2倍を割って半拍の off に戻ったので 0.1 にした【実行】。
- HOP は 64 のまま（128 にすると参照と1区間ずれた）【実行】。
- 補正値 BIAS は `spikes/tags` の較正（kick）の値。48kHz でのずれは +0.4ms で、閾値25msには効かない【実行】。

## 判定の規則

| 判定 | 条件 |
|---|---|
| `ok` | 際立ち ≥ 1.4、CI ≤ 5ms、\|中央値\| ≤ 25ms |
| `off` | 際立ち ≥ 2.0、CI ≤ 10ms、\|中央値\| − CI > 25ms |
| `unknown` | 上のどちらでもない、拍が8つ未満、無音、裏拍の曖昧さがある |

`offsetMs` は正＝音がグリッドより遅い。1拍を超えることがある（The Family で −554ms）。

## 擬似コード

```ts
analyzeDrift(channels, sr, beats, downbeatIndex): DriftSegment[] | null
  if (!beats || beats.length < 9) return null
  x = toMono(channels)                          // 全チャンネルの平均
  D = computeFlux(x, sr)                        // {flux, low, t0 = NFFT/2/sr, dt = HOP/sr, n}
  segs = beatWindows(beats.length, downbeatIndex) // [k0,k1)。k1 の最大は nb-1（最後の拍は使わない）。頭の端数も1区間
  W = segs.map(s => windowStat(D, beats, s))      // null = 拍が少ない／無音
  phase = trackPhase(W)                           // 区間ごとの位相（秒、補正前）
  return segs.map((s,i) => classify(s, W[i], measureWindow(D, W[i], phase[i])))

computeFlux(x, sr):
  nfr = floor((len - NFFT)/HOP) + 1; win = 周期型 Hann（N で割る）; S = Σwin; kLow = floor(LOW_HZ*NFFT/sr)
  for f: X = rfft(x[f*HOP .. +NFFT] * win); cur[k] = log1p(100*|X[k]|/S)  (k=0..512)
         f>0: flux[f] = Σ_k max(0, cur-prev);  low[f] = Σ_{k=1..kLow} max(0, cur-prev)
  フレーム f の時刻は (f*HOP + NFFT/2)/sr。flux[0] = 0

windowStat(D, beats, [k0,k1]):
  I = median(beats[k+1]-beats[k], k=k0..k1-1)
  bb = beats[k0..k1-1] のうち b-0.5I >= D.t0 かつ b+0.5I <= 最終フレームの時刻
  if bb.length < MIN_BEATS → null
  prof = 各 b について flux(b + τ) を線形補間して平均   τ = -0.5I + j/FR, j < ceil(I*FR)、FR = sr/HOP
  pk = 輪状の極大（p[i] > p[i-1] && p[i] >= p[i+1]、添字は L で回す）; mean = avg(prof)
  if (!pk.length || mean <= 0) → null
  mx = max prof[pk]; good = pk のうち prof >= CAND*mx
  lowProf = 同じ方法で low を平均; lowAt[g] = lowProf の g±floor(LOW_PEAK_HALF*FR) の最大
  strong = good のうち prof >= AMBIG*mx
  // (c') lowNear(g) = lowProf の g±max(floor(LOW_PEAK_HALF*FR), floor(LOW_DOM_HALF*I*FR)) の最大（輪状）
  lr = max(0, strong の lowNear); extra = pk のうち LOW_CAND*mx <= prof < AMBIG*mx、strong のどれからも輪状に AMBIG_SEP*I 以上離れ、
       lowNear >= LOW_DOM*lr かつ lowNear > 0 のもの
  extra があれば strong = extra（lowAt も extra について ±LOW_PEAK_HALF で求める）
  strong が2つ以上なら lowAt >= AMBIG*max(lowAt) のものに絞る
  return {I, bb, prof, tau: g => -0.5I + g/FR, strong, mx, contrast: mx/(mean+1e-12), lowAt}

trackPhase(W):
  s = 際立ちが最大の区間; g0 = W[s].strong のうち lowAt 最大; ph[s] = tau(g0); gsel[s] = g0
  前向き（s+1..）と後ろ向き（s-1..0）それぞれ prev = ph[s] から:
    null の区間は飛ばす（prev は保つ）
    候補 v = tau(g) + m*I（g∈strong、m = round((prev-tau(g))/I) + {-1,0,1}）から |v-prev| 最小 → ph[i], gsel[i]
  I0 = median(I); h = median(先頭 max(3, 区間数/10) 個の ph)   // 曲の頭では合っていると仮定
  ph -= round(h/I0)*I0

measureWindow(D, w, ph):
  vals = 各 b∈bb で onsetInWindow(flux, b+ph-PEAK_HALF, b+ph+PEAK_HALF) → ((t-b)*1e3 - BIAS_FLUX_MS, sal)
    onsetInWindow：窓の要素が5未満なら測らない。最大の位置を放物線で補間。
                   目立ち具合 sal = (山 − 20パーセンタイル) ÷ (中央値 + 1e-12)
  if vals.length < MIN_BEATS → null
  st = sal >= percentile(sal,50) の値; med = median(st)
  ci = 1.57*(p75(st)-p25(st))/sqrt(st.length)
  ambig = strong のうち、gsel から輪状に AMBIG_SEP*I 以上離れ、かつ prof >= AMBIG*prof[gsel] のものがある

classify:
  w==null または m==null → {unknown, offsetMs: null}
  ambig または contrast < CONTRAST_MIN → unknown
  ci <= CI_MAX かつ |med| <= OK_MS → {ok, offsetMs: med}
  |med| - ci > OK_MS かつ ci <= CI_OFF_MAX かつ contrast >= CONTRAST_OFF → {off, offsetMs: med}
  それ以外 → unknown
```

数値の細部：percentile と median は numpy の既定（linear：`pos = (n−1)·q` で前後を線形補間）。最大値が並ぶときは最初の位置。`np.arange` の要素数は `ceil((hi−lo)·FR)`。

## 目標値（`downbeatIndex = 0` で渡したとき。`spikes/beatgrid/drift_ref/ref.json`）【実行】

| 曲 | ok／off／unknown | 値 |
|---|---|---|
| deep | 8／0／3 | ok は −5.0〜−2.4ms |
| tokyo | 25／0／7 | ok は −16.4〜+11.6ms。0–16拍は −47.1ms だが際立ち1.52・CI 10.1 で unknown |
| The Family | 20／21／3 | 0–320拍は ok、320–656拍は off（−28.3 → −554.5ms） |
| Touch Me | 0／1／17 | 96–112拍で off（−42.3ms）（W-2c で ref.json・final.txt に合わせて直した。以前の記載は 192–208拍 −153.4ms） |
| The Love We Make | 2／11／54 | |
| I love U in Me | 10／0／37 | |

JS の試作（`drift_ref/drift.mjs`）は、6曲の全区間で状態の不一致0、中央値の差0.000msだった【実行】。

許す差：状態は全区間で一致。ただし閾値の近く（\|中央値\| が 25±1ms、CI が 5±0.5 または 10±0.5、際立ちが 1.4±0.05 または 2.0±0.05）の区間は除いてよい。`offsetMs` と CI の差は ≤ 0.5ms。

合成曲（裏拍のハイハットが強い、W-2c）：124BPM、低い正弦波だけのキック＋白色雑音の裏拍ハイハット（広帯域でキックの約3倍）＋パッド。ずらさなければ全区間 ok（約0ms、TS と ref.py で同じ値）、64拍目以降を +120ms 遅らせれば後半 off（約+120ms）【実行】。

合成曲（後半 +120ms）：44.1k・48k とも、前半 ok（約0ms）、後半 off（+119.8〜+120.4ms）。ずれの切り替えは16拍の境目に置くこと。区間の途中で切り替わると、その区間はどの判定にもなりうる。

## 計算量

6分の曲で約24.8万フレーム。このワークスペース（2コア、他の処理と共有）で、fft.js＋sqrt なら約3〜7秒、素朴な自前 FFT で約9秒【実行】。進み具合はフラックスの計算中に送る。波形の結果を先に返し、ずれの判定は後から埋める形も検討する（W-1 と結線するとき）。

## 注意点

- 端：±0.5拍が音声の外に出る拍は使わない。最後の拍は使わない。頭の端数や終わりの短い区間も1区間として残し、`unknown` にする（帯に穴をあけない）。無音で平均が0のときは null。
- 1拍の整数倍の不定さは「曲の頭では合っている」という仮定に頼る。`unknown` が長く続くと巻き戻しを誤ることがある【推測】。表示は「約 ○ms」にとどめる。
- 88.2k／96k では NFFT=2048・HOP=128 がよい。補正値は未測定【推測】。
- モノラル化で6分の曲に約64MB増える。フラックスの計算でフレームごとに平均を取れば増えない。
