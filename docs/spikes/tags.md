# T1 タグの読み取り：準備メモ

- 状態：準備のみ。Mixed In Key（MIK）で解析した実ファイルでは、まだ確かめていない。
- 確認用スクリプト：`tools/dump-tags.mjs`（依存ライブラリなし、Node 18以上）

## 使い方

```
node tools/dump-tags.mjs 曲.mp3 [曲2.mp3 ...]
node tools/dump-tags.mjs --json 曲.mp3 > out.json
node tools/dump-tags.mjs --save-geob 曲.mp3   # GEOBの中身を「曲.mp3.geob/」に保存
```

ID3v2の全フレーム、GEOB（Seratoの形式は解読）、ID3v1／APEの有無、最初のMPEGフレームの情報（エンコーダー遅延、LAMEタグのCRC）を書き出す。

## 調べてわかっていること（実ファイルでは未確認）

- MIKのタグの書き先は、設定の Tag Options で変わる【文書：[Mixed In Key](https://mixedinkey.com/?p=29220)】。Energyはコメント、Grouping（TIT1）、Label（TPUB）のどれかに文字列で入る。`TXXX:EnergyLevel` もありうる【第三者の報告】。
- MIK 10の頃の公式記事に、小数点以下2桁のBPMを選べるとある【文書：[Mixed In Key](https://mixedinkey.com/wiki/how-cleaner-metadata-improves-your-djing/)】。MIK 11でも同じかは未確認。
- キューは、MIK独自のGEOB（`CuePoints`、中身はJSONと推測）と、Serato向けの `Serato Markers2` に入る可能性がある【第三者の報告】。
- `Serato BeatGrid`（拍のグリッド）はSeratoが書くもので、MIKだけで解析した曲には入っていない可能性が高い【推測】。その場合、1拍目はMIKのキュー1から取る。
- Seratoの形式は非公開で、解読はリバースエンジニアリングの資料による【文書：[Holzhaus](https://homepages.rub.de/jan.holthuis/reversing-seratos-geob-tags.html)、[triseratops](https://docs.rs/crate/triseratops/latest/source/src/tag/beatgrid.rs)】。
- mp3のエンコーダー遅延の扱いの違いで、DJソフト間のキューが約26msずれることがある【第三者の報告：[dj-kb](https://dj-kb.readthedocs.io/dj_collection_converters/)、[Mixxx](https://mixxx.org/news/2021-02-08-new-in-2-3-serato-support)】。

## スクリプト自体の確認（実行して確認）

ffmpegで作ったテスト用mp3（ID3v2.3、v2.4、Xingなし）に、自作のSerato形式のGEOBを入れて読めることを確かめた。LAMEタグのCRCと、遅延から計算した長さは独立に照合できた。Seratoの形式の解読は、自作の書き込みと読み取りの突き合わせだけで、実際のSerato／MIKのファイルとの照合はまだ。

## 実ファイルが届いたら確かめること

1. TBPMに小数が入っているか
2. Energyがどのフレームに入っているか（出力の `energyCandidates`）
3. GEOB `CuePoints` があるか。あれば時刻の単位
4. `Serato Markers2` のキューの位置が `CuePoints` と一致するか
5. `Serato BeatGrid` があるか
6. `shiftClass26ms` の分類と、ブラウザでデコードした長さと `durationSecGapless` の比較
