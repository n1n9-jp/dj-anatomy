# 試験用の合成曲（FX）

MIK（Mixed In Key）が解析した m4a と同じ構成のタグを持つ、60秒の合成曲。拍の位置にキック（低音の短い減衰音）とクリック（高音の短い音）が鳴る。**正解（拍の時刻、キュー、ずれの区間）が分かっている**ので、読み込み（T-3）、ずれの判定（W-2）、E2E（E-0）の試験に使う。曲ファイルと派生物は著作物ではないが、生成物なのでコミットしない（`.gitignore` で `*.m4a` を除外済み）。

- 生成：`tools/make-fixture.mjs`（依存ライブラリなし。Node 18+ と ffmpeg）
- 確認：`tools/fixture-check/`（`check.mjs`、`priming-variants.mjs`。puppeteer-core を使う）
- 出力先の既定：`/home/claude/fixtures/`（リポジトリの外）

## 再現手順

```
# 生成（既定の出力先は /home/claude/fixtures/。第1引数で変えられる。--only fx-128,fx-126 で一部だけ。ffmpeg は --ffmpeg か環境変数 FFMPEG）
node tools/make-fixture.mjs

# 確認（Chrome でデコードする。初回だけ npm install）
cd tools/fixture-check && npm install
node check.mjs                      # 出力先を変えたときは node check.mjs /出力先
node check.mjs --json > result.json # 数値を JSON で
node priming-variants.mjs           # 先頭の遅延の書き方4通りを Chrome で比べる（下の「beats の補正」）

# 目で見る
node tools/dump-tags.mjs /home/claude/fixtures/fx-128.m4a
```

同じ ffmpeg で作り直すと、6ファイルともバイト単位で同じものができる（2回作って `sha256sum` が一致することを確かめた）。ffmpeg のバージョンが違うと mdat（AAC のバイト列）は変わりうるが、truth の時刻は変わらない。

## 曲

| ファイル | 音 | タグ（beatgrid の beats） | Cue | 用途 |
|---|---|---|---|---|
| `fx-128.m4a` | 128BPM、最初の拍 0.25秒、127拍 | 128BPM、4分、127個（0.25, 0.71875, …, 59.3125） | Cue 1＝beats[0]（250ms）、Cue 2＝beats[32]、Cue 3＝beats[80]（いずれも小節の頭） | 基本。A デッキ |
| `fx-126.m4a` | 126BPM、最初の拍 0.30秒、125拍 | 126BPM、4分、125個 | Cue 1＝beats[0]、Cue 2＝beats[32]、Cue 3＝beats[72] | B デッキ（128 と 126 でピッチを合わせる） |
| `fx-8th.m4a` | **100BPM**、最初の拍 0.25秒、99拍 | **tempo は 100 のまま、beats は 200BPM 相当（間隔 0.3秒、198個）**。キックは beats の偶数番目（0始まり）に鳴り、奇数番目には何も鳴らない | Cue 1＝beats[0]、Cue 2＝beats[32]、Cue 3＝beats[80]（すべて偶数番目） | 拍の一覧が8分で書かれた曲を、4分に直せるか |
| `fx-drift.m4a` | 128BPM。**グリッド上の 30秒以降のキックだけ +120ms 遅れる**（30秒以前は一覧と一致） | `fx-128` と同じ（128BPM、4分、127個） | `fx-128` と同じ | ずれの判定（W-2）。後半が `off` になるか |
| `fx-notag.m4a` | `fx-128` と同じ音（mdat が同一） | **なし**。ilst は `©too` だけ。iTunSMPB もない。ffmpeg が書いた編集リスト（elst）は残してある | なし | `grid:null` でエラーにならないか |
| `fx-128-retag.m4a` | `fx-128` と同じ音（**mdat が同一**） | 128BPM、4分、ただし**グリッド全体が +6ms**（最初の拍 0.256秒）。key `3B`、energy 4 | Cue 1＝beats[0]（256ms）、Cue 2＝beats[40]、Cue 3＝beats[96] | 音が同じでタグが違う → id（mdat のハッシュ）が同じになるか |

共通：60秒（2,646,000サンプル）、44.1kHz、ステレオ（左右は同じ）、AAC 192kbps。小節（4拍）の頭は他の拍より少し大きい（ゲイン 0.65 と 0.5、+2.3dB）。ピークは 0.821 以下。キック＝45〜155Hz に落ちるサイン波（減衰の時定数 0.11秒、長さ 0.45秒）、クリック＝4.2kHz のサイン波の短い減衰音（時定数 2.5ms、長さ 20ms、立ち上がり 0.2ms）。

### 解釈した点（指示があいまいだったところ）

- 「1小節目の頭は少し大きく」→ **各小節の頭**（拍の 0, 4, 8, …番目）を大きくした。
- `fx-8th` の「Cue 1 は偶数番目」→ **0始まり**で偶数番目（beats[0]。MIK の実物でも Cue 1 は beats[0] と一致）。キックが鳴るのも0始まりの偶数番目。1始まりの偶数番目（beats[1]）を意図していたなら、`tools/make-fixture.mjs` の `cues` と音の `firstBeat` を直す。

## truth.json

`<曲>.truth.json`（出力先に曲と並べて出る）。

| キー | 意味 |
|---|---|
| `sound.onsetsSec` | **音の中のクリックが始まる時刻（秒）**。Chrome の `decodeAudioData` でデコードした音声での時刻（下の通り、補正なしでそのまま一致する）。`fx-drift` では後半が +0.12 された値 |
| `sound.onsetGridIndex` | その拍の、`tags.beatgrid.beats` での番号（0始まり）。タグなしは null。`fx-8th` は偶数だけ |
| `sound.barHead` | 小節の頭か |
| `sound.soundMinusGridMs` | 音 − グリッドの差（ms。音が遅いと正）。`fx-drift` は前半 0、後半 120。`fx-128-retag` は −6 |
| `driftSegments` | ずれの区間 `{fromSec, toSec, soundMinusGridMs, state}`。`state` は W-2 が出すべき判定の目安（`ok`／`off`。`off` は差が約 20ms を超えるもの）。タグなしは空 |
| `tags` | m4a に書いたタグの値（`beatgrid.beats`、`beatgrid.tempo`、`beatsPerSoundBeat`、`cuepoints`（`timeMs` と `beatIndex`）、`key`、`energyLevel`、`iTunSMPB`）。タグなしは null |
| `mdatSha256`、`mdatBytes` | mdat ボックス（ヘッダーを含む）の SHA-256 とサイズ。`fx-128`、`fx-128-retag`、`fx-notag` は同じ値 |

## 書き込んだタグ（MIK の実物と同じ構成）

実物 `deep.m4a`／`tokyo.m4a` を `dump-tags.mjs` と生バイトで見て合わせた規則。

- ilst の順：`energylevel`、`iTunSMPB`、`initialkey`（mean=`com.apple.iTunes`）→ `beatgrid`、`cuepoints`、`energy`、`key`（mean=**`com.mixedinkey.mixedinkey`**）→ `©ART`、`©cmt`、`©too`。値はすべて UTF-8 文字列（data の型 1）。
- MIK の4つは「空白なしの JSON → base64。**72文字ごとに `\n`、最後にも `\n`**」。ちょうど72文字の倍数のとき（`energy`）は末尾が `\n\n` になる（実物と同じ）。
- JSON のキー順：beatgrid `{source,tempo,algorithm:12,beats}`、cuepoints `{algorithm:14,cues:[{name,time}],source}`、key `{algorithm:94,key,source}`、energy `{algorithm:13,energyLevel,source}`。
- **beatgrid の beats は `%.17g`（17桁、末尾の0を落とす。例 `0.63519830578327696`）、cuepoints の time は JavaScript の最短表記（例 `19819.25411962422`）**。実物の beats 全部（deep 173個、tokyo 498個）でこの規則が一致することを確かめた。cuepoints の time は**ミリ秒**。
- `iTunSMPB`：` 00000000 00000400 00000010 0000000000285FF0 00000000 …`（先頭遅延 1024、末尾パディング 16、元のサンプル数 2,646,000。実物と同じ桁数）。パディングは「フレーム数×1024 − 1024 − 2,646,000」。
- m4a の箱の並びは実物と同じ **ftyp → mdat → moov**（ffmpeg の出力は moov が先なので組み直し、stco をずらした）。編集リスト（edts/elst）は外し（実物にはない）、stts は実物と同じ「全フレーム × 1024」の1エントリに直し、mdhd・tkhd・mvhd の長さもそれに合わせた。`©too` は ffmpeg が書いたもの（`Lavf60.16.100`）。

### 実物との違い（意図したもの）

- Serato の `markers`／`markersv2` は書いていない（アプリは使わない。`docs/spikes/tags.md`）。`©ART` は固定の文字列。実物の `free`（パディング）は付けていない。
- `tempo` は 128／126／100 のきれいな値（実物は単精度の 146.9970703125 のような値）。拍の間隔は実物と同じ固定グリッド（`beats[0] + k × 60/tempo`、`fx-8th` は `60/tempo/2`）。
- 指示では「mean=`com.apple.iTunes`、name=`beatgrid`…」とあったが、実物の MIK の4つは mean が `com.mixedinkey.mixedinkey`（`com.apple.iTunes` は `energylevel`・`iTunSMPB`・`initialkey` だけ）。実物に合わせた。

## 確認の結果（すべて実行して確認）

環境：ヘッドレス Google Chrome 158.0.8127.107（`/usr/bin/google-chrome`、puppeteer-core 24）、Node.js v22.23.5、ffmpeg 6.1.1（libavformat 60.16.100）。`node tools/fixture-check/check.mjs` の出力から。**結果：すべて OK（終了コード 0）**。

### A. `dump-tags.mjs` で実物と同じ構成で読める

5曲（タグのある曲）すべてで、ilst の項目と順（10項目）、各項目の mean、データ型、JSON のキー順が、実物 `deep.m4a` と一致。base64 の改行の書式が MIK と同じ。m4a から読み戻した beats・tempo・cue・key・energy・iTunSMPB が truth と一致（beats は数値の文字列まで完全に同じ）。iTunSMPB の合計と stts の合計が一致。elst なし。`fx-notag` は MIK／iTunSMPB の項目なし（`©too` のみ）、elst は `mediaTime 1024`。

### B. Chrome でデコードしたクリックの立ち上がりと beats

`decodeAudioData`（OfflineAudioContext 44100Hz）の結果は**全曲で 2,646,000 サンプル**（iTunSMPB の元のサンプル数と同じ。priming・padding とも除かれる）。立ち上がりの測り方：2kHz の高域通過（因果の2次バターワース）をかけ、truth の ±30ms の窓で山を探し、山の 10% を最初に超える点（サブサンプル補間）。

| 曲 | 立ち上がり − truth（平均／最大絶対値） | 立ち上がり − (m4a の beats[gridIndex] + 期待差) の最大絶対値 | Chrome − エンコード前の PCM（AAC とデコードの寄与、最大絶対値） |
|---|---|---|---|
| fx-128（127拍） | +0.136ms／0.214ms | 0.214ms | 0.003ms |
| fx-126（125拍） | +0.094ms／0.096ms | 0.096ms | 0.002ms |
| fx-8th（99拍） | +0.093ms／0.095ms | 0.095ms | 0.063ms |
| fx-drift（127拍） | +0.136ms／0.214ms | 0.214ms | 0.076ms |
| fx-notag（127拍） | +0.136ms／0.214ms | （タグなし） | 0.003ms |
| fx-128-retag（127拍） | +0.136ms／0.214ms | 0.214ms | 0.003ms |

- 基準は ±1ms。**最大でも 0.214ms**で、全曲通った。
- 平均の +0.09〜0.14ms は検出器の偏り（10% のしきい値を超えるまでの時間）で、同じ検出器をエンコード前の PCM に当てても同じ値が出る（`check.mjs` が両方出す）。AAC とデコードの寄与は最大 0.076ms（`fx-drift`）。
- m4a の beats との差そのもの：`fx-128` 0.03〜0.21ms、`fx-drift` 前半 0.03〜0.2ms・**後半 約 120.1ms**（最後の拍 120.11ms）、`fx-128-retag` −5.97〜−5.79ms（−6ms ＋偏り）。
- 確認が通らないときに NG になることも確かめた（truth の時刻を +2ms にすると `fx-126` が最大 1.909ms で NG、`fx-notag` の mdat を1バイト変えると NG）。

### C. mdat の同一性

`fx-128`、`fx-128-retag`、`fx-notag` の mdat（ヘッダーを含む 891,421 バイト）は**バイト列も SHA-256 も同一**（`8d0f37f7ec1a6e2c…`）。`fx-126`、`fx-8th`、`fx-drift` はそれぞれ違う。`fx-128` と `fx-128-retag` のファイル全体は違う（タグが違う）。

## beats の補正（決めたこと）

**補正は不要（0ms）**。truth の時刻と m4a に書く beats は、合成した音の時刻そのままにする。根拠：ffmpeg（この環境）は先頭の遅延を iTunSMPB ではなく**編集リスト（elst、`mediaTime` 1024）**で書く（`fx-notag` の `dump-tags.mjs` で確認）が、`priming-variants.mjs` で同じ音に先頭遅延の書き方を4通り当てて Chrome でデコードすると、

| 書き方 | デコード後のサンプル数 | クリックの立ち上がり − 合成した時刻（平均） |
|---|---|---|
| A. elst のみ（ffmpeg が書いたまま） | 2,646,000 | +0.136ms |
| B. iTunSMPB のみ（MIK の実物と同じ。**fixtures が使う形**） | 2,646,000 | +0.136ms |
| C. 両方 | 2,646,000 | +0.136ms |
| D. どちらもなし | 2,647,040（+1040） | **+23.356ms**（範囲 23.248〜23.434） |

- Chrome は、elst だけでも iTunSMPB だけでも両方でも、先頭の 1024 サンプルを除く。D のときだけ除かず、音は 1024/44100＝23.22ms 遅れる。
- そこで fixtures は MIK の実物に合わせて **B の形（elst を外し iTunSMPB を書く）**にした。`fx-notag` だけは ffmpeg の素の形（A）。
- 将来 ffmpeg や Chrome が変わって `check.mjs` が NG になったら、次の順で直す。①デコード後のサンプル数が iTunSMPB の「元のサンプル数」と同じなら補正 0。②stts の合計（先頭遅延＋元＋パディング）と同じなら、書く beats・cue に `priming / 44100`（=0.02322秒）を足し、truth の `sound.onsetsSec` も同じだけ足す（`docs/spikes/tags.md` の推奨と同じ規則）。③どちらでもなければ、`check.mjs` が出す「立ち上がり − truth」の平均を差として足す。

## うまくいかなかった点・未確認

- ffmpeg の CLI（`ffmpeg -i`）は、B の形（iTunSMPB のみ）のファイルで `start: 0.023220` と表示し、elst のあるファイルは `start: 0`。ffmpeg のデコードと Chrome のデコードで先頭の扱いが違いうるので、**タイミングの基準には Chrome のデコードを使う**（`docs/spikes/tags.md` と同じ方針）。ffmpeg 側の挙動は詳しく調べていない。
- 確認した Chrome は1種類（158、Linux、44.1kHz）。Safari・Firefox、48kHz の AudioContext は未確認。
- 合成曲は MIK の実物と違い、拍と音のずれが −6〜+3ms 程度ある実曲の傾向（`docs/spikes/tags.md` 3章）は再現していない（truth では音とグリッドが 0ms で一致。`fx-128-retag` の −6ms と `fx-drift` の +120ms だけが意図したずれ）。
- 検出器は合成のクリック（頭に高音のクリックがある）に合わせた方法。柔らかい立ち上がりの実曲には使えない。
