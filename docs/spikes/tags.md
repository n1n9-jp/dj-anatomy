# T1 タグの読み取り

- 状態：m4a 2曲（MIKで解析済み、`deep` 70.8秒、`tokyo` 224.8秒）で**実行して確認**した。mp3 の実ファイルはまだ届いていないので、mp3 の部分は準備のまま（下の「mp3 の準備メモ」）。
- 実行環境：Linux のヘッドレス Google Chrome 158.0.8127.107（`/usr/bin/google-chrome`）、puppeteer-core 24、Node.js v22、ffmpeg 6.1.1、Python 3（numpy・scipy・matplotlib）。**ブラウザは Chrome だけ**で動かした。
- 確認用スクリプト：`tools/dump-tags.mjs`（タグ、依存ライブラリなし）、`spikes/tags/`（Chrome でのデコードと、ずれの測定）

## 結論

1. **MIK は m4a に、拍の全リスト・キュー・キー・エネルギーを JSON で書いている**。BPM は小数（例 146.9970703125）。拍の間隔は完全に一定（固定グリッド）。【実行して確認】
2. **Chrome の `decodeAudioData` は、iTunSMPB の先頭遅延（priming）と末尾パディングを取り除く**。デコード結果は ffmpeg が priming を除いたデコードとサンプル単位で完全に一致した。【実行して確認、Chrome のみ】
3. **MIK の拍の時刻は、Chrome でデコードした音声の時刻にそのまま使える（足す量は 0ms）**。拍のアタック（キックの頭の立ち上がり）と MIK の拍のずれは、deep で約 −4〜−6ms（音のほうが先）、tokyo で約 −2〜+3ms。曲によって向きが違い、priming（47.9ms）では説明できない大きさなので、一定の補正値は入れない。【実行して確認、2曲のみ】
4. オーケストレーターの粗い測定（+44ms／+23ms）は、40〜150Hz の包絡が**キックの胴鳴りの立ち上がり**（アタックの 15〜25ms 後）や、deep ではサイドチェインで凹んだベースの戻りを拾っていたためと考えられる（図2）。【実行して確認】
5. ずれの大きさ（約±5ms）は、設計書6章の誤差の配分にある「1曲のグリッド ±3ms」と同じ桁で、**2曲では足りるとも足りないとも言えない**。B2（20曲）で、手で付けた拍と比べて確かめる。【未確認】

## 1. MIK が m4a に書くもの（実行して確認）

`node tools/dump-tags.mjs 曲.m4a` の結果から。どちらの曲も同じ構成だった。MP4 の `moov/udta/meta/ilst` に iTunes 形式の自由形式アイテム（`----`。子に `mean`＝名前空間、`name`＝名前、`data`＝値）として入る。値はすべて UTF-8 文字列（data の型 1）。

| アイテム（mean:name） | 中身 | 例（deep） |
|---|---|---|
| `com.mixedinkey.mixedinkey:beatgrid` | base64 の JSON `{source, tempo, algorithm, beats}`。`beats` は拍の時刻（秒、倍精度）の**全リスト** | tempo 146.9970703125、173拍、beats[0]=0.22702691484095897 |
| `com.mixedinkey.mixedinkey:cuepoints` | base64 の JSON `{algorithm, cues:[{name, time}], source}`。`time` は**ミリ秒**（小数あり） | Cue 1=227.0269…ms（= beats[0]）、Cue 2、Cue 3 |
| `com.mixedinkey.mixedinkey:key` | base64 の JSON `{algorithm, key, source}` | key "3A" |
| `com.mixedinkey.mixedinkey:energy` | base64 の JSON `{algorithm, energyLevel, source}` | energyLevel 7 |
| `com.serato.dj:markersv2` | base64 の中に `application/octet-stream\0\0Serato Markers2\0` の見出し＋ Serato Markers2（01 01＋さらに base64）。CUE の位置は**整数ミリ秒** | CUE 0=227ms "Cue 1" #cc0000 … |
| `com.serato.dj:markers` | 見出しの説明は **"Serato Markers2" のまま**だが、中身は MP4 版の Serato Markers_（版 02 05、14枠×19バイト、位置は整数ミリ秒） | slot 0=227ms、type 1（cue） |
| `com.apple.iTunes:initialkey` | 文字列 | "3A" |
| `com.apple.iTunes:energylevel` | 文字列 | "7" |
| `com.apple.iTunes:iTunSMPB` | 先頭遅延・末尾パディング・元のサンプル数（16進） | 下の表 |
| `©cmt`（コメント） | 文字列 | "3A - Energy 7" |

- 拍の間隔：2曲とも、`beats` を `beats[0] + k × 60/tempo` と比べた差は最大 0.006ms（浮動小数の誤差の範囲）。MIK は**固定グリッド**を書いている。tempo は単精度浮動小数の値に見える（146.9970703125 = 単精度で表せる値）。
- キュー：deep 3個、tokyo 8個。`cuepoints` と `markersv2`・`markers` の位置は（ミリ秒への丸めを除き）一致。Cue 1 はどちらの曲も beats[0] と一致。
- `tmpo`（整数 BPM の標準アイテム）は、どちらの曲にもなかった。BPM は beatgrid の `tempo` から読む。
- edts/elst（編集リスト）はどちらの曲にもない。先頭遅延の情報は iTunSMPB だけ。

| | priming（先頭遅延） | padding | 元のサンプル数 | stts の合計 |
|---|---|---|---|---|
| deep | 2112（47.9ms） | 160 | 3,119,904（70.746秒） | 3,122,176（= 合計と一致） |
| tokyo | 0 | 46 | 9,912,274（224.768秒） | 9,912,320（= 合計と一致） |

- どちらも `©too` が Lavf（ffmpeg）で、ffmpeg を通した後に MIK が解析・書き込みしたファイルと見られる【推測】。tokyo の priming 0 は AAC としては珍しく、本当に先頭遅延がないのかは確かめられなかった【未確認】。ただし下の測定では、tokyo でも MIK の拍とアタックは数msで合っている。

## 2. Chrome の priming の扱い（実行して確認、Chrome のみ）

`spikes/tags/chrome-decode.mjs` で、ヘッドレス Chrome の `OfflineAudioContext(2, 1, 44100)` と既定の `AudioContext` の両方で `decodeAudioData` した。

| | Chrome の長さ | iTunSMPB の元のサンプル数 | ffmpeg（priming を除く） | ffmpeg（ADTS に取り出して生デコード） |
|---|---|---|---|---|
| deep | 3,119,904 | 3,119,904 | 3,120,064（padding は残る） | 3,122,176 |
| tokyo | 9,912,274 | 9,912,274 | 9,912,320 | 9,912,320 |

- Chrome の長さは iTunSMPB の「元のサンプル数」と**ぴったり同じ**。priming と padding の両方を除いている。
- 中身の位置も確かめた（`spikes/tags/align.py`）。Chrome の結果は、ffmpeg の priming を除いたデコードと**ずれ 0 サンプル、差の最大値 0.0（ビット単位で一致）**。生デコード（priming 込み）とは deep で 2112 サンプルずれる（曲の頭・中・終わりの3か所で同じ）。tokyo は priming 0 なので 0。
- 既定の AudioContext のサンプルレートもこの環境では 44100 で、長さは同じだった。48kHz の環境（リサンプリングあり）では確かめていない【未確認】。
- Safari・Firefox は動かしていない【未確認】。ブラウザが priming を除かない場合に備え、アプリでは「デコード後の長さ」を iTunSMPB と比べて判定するのが安全（下の推奨）。

## 3. MIK の拍と実際の音のずれ（実行して確認、2曲のみ）

### 方法

「拍の位置」＝**拍の音（主にキック）の波形が始まる点（アタックの始点）**とした。DJソフトのグリッドはふつうここに合わせる。数値は「立ち上がりの時刻 − MIK の拍の時刻」（正なら音が MIK の拍より遅い）。音声は Chrome でデコードしたもの（2ch の平均）。

3つの方法で測り（`spikes/tags/onset.py`）、それぞれの偏りを合成信号で先に測って引いた（`spikes/tags/calibrate.py`）。

- **flux**：広帯域のスペクトルフラックス（窓 1024、ホップ 64）の山の時刻
- **amp**：1kHz 以上に絞った波形の振幅包絡（RMS 1ms）で、山から戻って「床＋10%」を下回る点＝立ち上がりの始点。全拍の波形を拍に揃えて平均してから同じ規則を当てたもの（amp 平均波形）も出した
- **low**：40〜150Hz の包絡が山へ向かって 50% を横切る点（オーケストレーターの粗い測定に近い方法）

拍ごとの値は、各拍の −120〜+160ms の窓で測り、立ち上がりが目立つ上位半分の拍の中央値をとった。「平均波形」は全拍の検出関数を MIK の拍に揃えて平均し、そこで1回測ったもの。

**偏りの較正**（合成：背景にピンクノイズと和音、裏拍にハイハット、150拍。真の時刻＝合成した音が始まるサンプル。単位 ms）

| 合成した拍の音 | flux | amp | low |
|---|---|---|---|
| キック（頭にクリック、胴のアタック 0.5ms）＝**補正に使った値** | −4.8 | −0.9 | −0.2 |
| キック（頭にクリック、胴のアタック 8ms） | −4.4 | −0.9 | +6.0 |
| 柔らかいキック（クリックなし、アタック 4ms） | −2.7 | 測れない（+22、ばらつき大） | +3.5 |
| クリックだけ | −4.9 | −0.9 | −3.3 |

flux と amp は、頭に高い音の成分がある限り、音色によらず偏りが 1ms 以内で安定する。low は胴の立ち上がりが遅いほど遅れて出る（胴のアタック 8ms で +6ms。実際のキックは胴が数周期かけて大きくなるので、もっと遅れる。図2）。amp は高い音の成分がない柔らかいアタックでは使えない。

### 結果（偏りを補正済み、ms）

| | flux 平均波形 | flux 拍ごと（中央値、p25〜p75） | amp 拍ごと（中央値、p25〜p75） | amp 平均波形 | low 拍ごと（中央値） |
|---|---|---|---|---|---|
| deep（173拍） | **−3.7** | **−4.1**（−5.2〜−3.2） | **−5.6**（−8.1〜−4.6） | **−4.7** | +20.1（ばらつき大、p25〜p75 −69〜+91） |
| tokyo（498拍） | **+2.9** | **+2.7**（−4.9〜+4.5） | **−1.9**（−13.1〜+2.0） | **+1.7** | +13.2（+8.6〜+22.2） |

曲の頭・中・終わり（3等分）ごと：

| | flux 平均波形 | amp 平均波形 |
|---|---|---|
| deep | −3.4／−3.0／−4.6 | −3.6／−4.4／−5.1 |
| tokyo | +9.5／+1.8／+3.1 | −2.9／−10.0／−3.9 |

- deep は3方法（low を除く）と3区間がすべて −3〜−6ms に収まる。曲の頭から終わりまで、ずれは変わらない（MIK の tempo の誤差によるずれの広がりは見えない）。
- tokyo は中・終わりの flux が +2〜+3ms、amp が −4〜+2ms とやや割れる。頭の区間はキックがなく（図1の上段）、ほかの楽器の立ち上がりが MIK の拍より 10ms 前後早いので、値が方法によって大きく違う。
- low（40〜150Hz）だけが +13〜+20ms 以上になる。図2の通り、低域の包絡はアタックの後 15〜25ms かけて大きくなる（キックの胴鳴り）。deep ではベースがキックの直前に凹み（サイドチェイン）、その戻りを拾うので、平均波形では +90ms にもなる。オーケストレーターの +44ms／+23ms は、この方法の性質による遅れと考えられる。

### priming で説明できるか

できない。もし MIK の拍が「priming を除かない時刻」で書かれていれば、Chrome の音声では deep のキックが MIK の拍より **47.9ms 前**に来るはずで、逆に Chrome が priming を除かなければ **47.9ms 後**に来るはず（図2の点線）。実測は −4〜−6ms で、どちらとも合わない。deep と tokyo の差も 5〜8ms ほどで、2112 サンプル（47.9ms）とは桁が違う。**MIK は priming を除いた時刻（Chrome と同じ時刻）で拍を書いている**と判断した。

### 図

図1：曲の頭・中・終わりで、アタックが目立つ拍を1つずつ（MIK の拍の前 60ms〜後 120ms）。灰色＝波形、青＝40〜150Hz に絞った波形、破線＝MIK の拍、▼＝各方法で測った立ち上がり。

![deep の拍の前後](img/tags-beats-deep.png)
![tokyo の拍の前後](img/tags-beats-tokyo.png)

図2：全拍の波形を MIK の拍に揃えて平均したもの（上。拍に同期しない音は打ち消し合い、キックが残る）と、40〜150Hz の包絡の平均（下）。deep の点線は、priming を除かずにデコードした場合にキックが来る位置。

![deep の平均](img/tags-average-deep.png)
![tokyo の平均](img/tags-average-tokyo.png)

### 推奨

- **MIK の拍・キューの時刻に足す量は 0ms**（Chrome でデコードした音声に対して）。2曲で、アタックの始点とのずれは −6〜+3ms。曲によって向きが違うので、一定の補正値は入れない。
- 不確かさ：曲ごとのずれが ±5ms 程度ありうる（2曲からの見立て）。測定方法の偏りは較正後 ±1〜2ms。設計書の「1曲のグリッド ±3ms」に収まるかは、B2 で 20 曲を手で付けた拍と比べて確かめる。収まらない曲は、手でグリッドを前後に動かす操作（5.3）で直す。
- ブラウザによる priming の扱いの違いに備え、読み込み時に次で判定する【Chrome 以外は未確認】：
  - デコード後の長さ ＝ iTunSMPB の元のサンプル数 → priming は除かれている。補正 0
  - デコード後の長さ ＝ stts の合計（priming＋元＋padding）→ 除かれていない。MIK の時刻に `priming / サンプルレート` を足す
  - どちらでもない（リサンプリングなど）→ 長さの比で判定し、判定できなければ警告を出す
- 時刻は `beatgrid.beats`（秒、倍精度）か `cuepoints`（ミリ秒、小数あり）から読む。Serato の markers は整数ミリ秒に丸められているので使わない。

## 4. 再現手順

曲ファイルとデコードした音声は著作物なので、リポジトリの外に置く（`.gitignore` で `*.m4a`、`*.f32` などを除外）。出力先は環境変数 `OUT_DIR`（既定 `/tmp/dj-anatomy-tags`）。

```
# タグ
node tools/dump-tags.mjs /path/to/deep.m4a /path/to/tokyo.m4a
node tools/dump-tags.mjs --json /path/to/deep.m4a > out.json

# Chrome でデコード（puppeteer-core。Chrome のパスは CHROME_PATH で変えられる）
cd spikes/tags && npm install
node chrome-decode.mjs /path/to/deep.m4a /path/to/tokyo.m4a

# ffmpeg での比較用デコード（priming を除くもの／除かないもの）
for n in deep tokyo; do
  ffmpeg -i /path/to/$n.m4a -map 0:a -f f32le -ac 2 -ar 44100 $OUT_DIR/$n.ffmpeg.f32
  ffmpeg -i /path/to/$n.m4a -map 0:a -c copy -f adts $OUT_DIR/$n.aac
  ffmpeg -i $OUT_DIR/$n.aac -f f32le -ac 2 $OUT_DIR/$n.raw.f32
done
python3 align.py deep tokyo          # Chrome と ffmpeg のずれ（サンプル単位）

# ずれの測定と図
python3 calibrate.py                 # 合成信号で各方法の偏り → calibration.json
python3 measure.py /path/to/deep.m4a /path/to/tokyo.m4a   # → measure.json
python3 figures.py /path/to/deep.m4a /path/to/tokyo.m4a   # → docs/spikes/img/tags-*.png
```

## 5. 未確認のこと

- Safari・Firefox の `decodeAudioData` が priming を除くか
- 48kHz の AudioContext（リサンプリングあり）でのずれ
- mp3 で MIK が何を書くか（ID3 の GEOB など。下の準備メモ）。mp3 のエンコーダー遅延の扱い
- 2曲より多い曲での、MIK の拍のずれの分布（B2 で確かめる）
- tokyo の iTunSMPB の priming 0 が実態どおりか
- `beatgrid` の `algorithm`（12）、`cuepoints` の `algorithm`（14）などの数字の意味。MIK のバージョンによって形が変わるか
- テンポが揺れる曲で、MIK が一定でない拍のリストを書くか（2曲とも一定だった）

---

## mp3 の準備メモ（以前のまま。mp3 の実ファイルでは未確認）

### 使い方

```
node tools/dump-tags.mjs 曲.mp3 [曲2.mp3 ...]
node tools/dump-tags.mjs --json 曲.mp3 > out.json
node tools/dump-tags.mjs --save-geob 曲.mp3   # GEOBの中身を「曲.mp3.geob/」に保存
```

ID3v2の全フレーム、GEOB（Seratoの形式は解読）、ID3v1／APEの有無、最初のMPEGフレームの情報（エンコーダー遅延、LAMEタグのCRC）を書き出す。m4a は中身（`ftyp`）で見分けて、上の1章の内容を書き出す。

### 調べてわかっていること（実ファイルでは未確認）

- MIKのタグの書き先は、設定の Tag Options で変わる【文書：[Mixed In Key](https://mixedinkey.com/?p=29220)】。Energyはコメント、Grouping（TIT1）、Label（TPUB）のどれかに文字列で入る。`TXXX:EnergyLevel` もありうる【第三者の報告】。（m4a では `©cmt` と `energylevel` に入っていた【実行して確認】）
- MIK 10の頃の公式記事に、小数点以下2桁のBPMを選べるとある【文書：[Mixed In Key](https://mixedinkey.com/wiki/how-cleaner-metadata-improves-your-djing/)】。（m4a の beatgrid の tempo は小数で全桁入っていた【実行して確認】）
- キューは、MIK独自のGEOB（`CuePoints`、中身はJSONと推測）と、Serato向けの `Serato Markers2` に入る可能性がある【第三者の報告】。（m4a では MIK 独自の `cuepoints` が JSON だった【実行して確認】）
- `Serato BeatGrid`（拍のグリッド）はSeratoが書くもので、MIKだけで解析した曲には入っていない可能性が高い【推測】。（m4a では Serato の BeatGrid はなく、MIK 独自の `beatgrid` に拍の全リストがあった【実行して確認】）
- Seratoの形式は非公開で、解読はリバースエンジニアリングの資料による【文書：[Holzhaus](https://homepages.rub.de/jan.holthuis/reversing-seratos-geob-tags.html)、[triseratops](https://docs.rs/crate/triseratops/latest/source/src/tag/beatgrid.rs)】。
- mp3のエンコーダー遅延の扱いの違いで、DJソフト間のキューが約26msずれることがある【第三者の報告：[dj-kb](https://dj-kb.readthedocs.io/dj_collection_converters/)、[Mixxx](https://mixxx.org/news/2021-02-08-new-in-2-3-serato-support)】。

### スクリプト自体の確認（実行して確認）

ffmpegで作ったテスト用mp3（ID3v2.3、v2.4、Xingなし）に、自作のSerato形式のGEOBを入れて読めることを確かめた。LAMEタグのCRCと、遅延から計算した長さは独立に照合できた。m4a 対応の追加後も、ffmpeg で作った mp3 を読めることを確かめた。

### mp3 の実ファイルが届いたら確かめること

1. TBPMに小数が入っているか
2. Energyがどのフレームに入っているか（出力の `energyCandidates`）
3. GEOB `CuePoints` や beatgrid に当たるものがあるか。あれば時刻の単位
4. `Serato Markers2` のキューの位置が `CuePoints` と一致するか
5. `shiftClass26ms` の分類と、Chrome でデコードした長さと `durationSecGapless` の比較。m4a と同じく、MIK の拍とアタックのずれを `spikes/tags/measure.py` で測る（mp3 用に `chrome-decode.mjs` はそのまま使えるが、`measure.py` は拍を m4a の beatgrid から読む作りなので手直しが要る）
