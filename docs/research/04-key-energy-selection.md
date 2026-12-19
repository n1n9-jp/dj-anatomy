# 04. キー・エネルギー・次の曲の選び方（調査レポート）

調査日: 2026-12-19 / 調査方法: WebSearch → WebFetch で実際にページを開いて確認した内容のみを記載。記憶からは補っていない。

## 読み方の注意（重要）

- WebFetch は「小型モデルによる要約」を返す仕組み。ページ全文を直接読んだわけではないため、数値・固有名詞は要約経由。引用ではなく言い換えで書いている。クリティカルな数値は、可能な限り2資料以上で突き合わせた。
- Mixed In Key（MIK）は自社製品を売る立場の資料。MIK 以外の資料との一致・不一致を明示した。
- WebSearch の検索結果スニペットだけで開いていないページは「スニペットのみ」と明記し、根拠としては弱く扱った。
- 確度の記号: 【一致】=複数資料で一致 / 【1資料】=1資料のみ / 【なし】=見つからなかった

---

## A. キーとハーモニックミキシング

### A-1. ハーモニックミキシングとは何か

- **原理**: ハーモニックミキシング（キーミックス、mixing in key）は、重なって鳴る要素（ベース、コード、メロディ、ボーカル）が同じ音を使うように、キーの相性が良い曲同士をつなぐ手法。ビートが合っていても、キーが合わないと悪く聞こえる。
- **なぜそうなるか**: 2曲の音程要素が重なると、キーが違えば互いにぶつかる音（不協和）が出る。MIK の解説では、不協和は「2曲の音やコードを同時に鳴らしたときに起きる、望ましくない不協和音」。
- **具体的な数値**: 24キー（12音 × 長調/短調）。ランダムな2曲が同じキーである確率は 1/24。MIK は17,000曲のシミュレーションで一致率 4.16% だったと述べる（1/24 は約4.17%）。
- **例外・条件**: 打楽器だけの部分にはキーがないので、キーを合わせる意味がない（A-6）。
- **出典**:
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/ — ベースライン・コード・メロディ・ボーカルが互いに「合う」ように混ぜることと定義。キー違いの例として Toto「Africa」でボーカルが1音ずれた状態を挙げ、すぐ気づくと述べる。
  - https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2 — ビートマッチしていてもキーが外れた混ぜ方は悪く聞こえると述べ、5A→10A の例を「不快な不協和」とする。24キー・1/24・17,000曲シミュレーション4.16%もここ。
  - https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/ — クラッシュは「望ましくない不協和」で、転換が粗く緊張して聞こえる。一部のDJは意図的に緊張を使うとも書く。
  - https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/ — 「ベース・コード・ボーカルが重なるときに最も有用」と書く。
- **確度**: 【一致】

### A-2. Camelot ホイール：考案者・コードの対応・5度圏との関係

- **原理**: Camelot ホイールは、24キーを「1〜12の数字 + A/B」の2桁コードに置き換え、時計の文字盤状に並べた DJ 用の表記。A=短調（内側の輪）、B=長調（外側の輪）。同じ数字のAとBは平行調（同じ調号）。
- **なぜそうなるか**: 5度圏（circle of fifths）を DJ が読みやすい形に再配置したもの。隣り合う数字は5度離れたキー。MIK 側は「17世紀の5度圏の改良」と位置づける。
- **考案者・経緯（MIKの資料）**: Mark Davis が考案（1970年代のディスコ期から DJ）。1991年に「早見表を円形・時計状にできる」とひらめき「Easymix System」と命名。それ以前に Stuart Soroka が 1986年に雑誌 *Harmonic Keys* でハーモニックミキシングを DJ に紹介した、と MIK は書く。Davis が使っていた元の Harmonic Keys Overlay Chart は覚えにくかった。
- **数字とキーの対応表（MIK公式ページの表）**:

| 数字 | A（短調） | B（長調） |
|---|---|---|
| 1 | G#m / Abm | B |
| 2 | D#m / Ebm | F# / Gb |
| 3 | A#m / Bbm | Db / C# |
| 4 | Fm | Ab |
| 5 | Cm | Eb |
| 6 | Gm | Bb |
| 7 | Dm | F |
| 8 | Am | C |
| 9 | Em | G |
| 10 | Bm | D |
| 11 | F#m | A |
| 12 | C#m / Dbm | E |

- **数値の補足**: MIK公式ページは「数字は半音でもエネルギー評価でもなく、ホイール上の位置」と明記（8A→9A は A minor → E minor であって半音上ではない）。12 と 1 は両方向でつながる（ループ）。
- **表記の違い**: Traktor の Open Key は m/d 表記で、数字が Camelot と一致しない（例：Open Key では 2m が 1m・3m・2d と合う、とDDJTは書く）。DDJT は「Camelot か Open Key のどちらかに統一し、混ぜない」を推奨。
- **ライセンス**: DDJT は「Camelot はライセンス制で使用に制限がある」と書く。【1資料】
- **出典**:
  - https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2 — Mark Davis が発明した色分けのシステムと説明。外側が長調・内側が短調、1〜12の数字を時計の時刻のようにふる。5度圏の「改良」と位置づける。
  - https://mixedinkey.com/?p=324 — Mark Davis のインタビュー（Soroka 1986、Davis 1991、Easymix）を載せる。4つの互換キー（同じ・隣・A/B切替）の要約もここ。
  - https://mixedinkey.com/?p=7073 — 数字とキー名の全対応表と、数字は半音ではないという警告を載せる。
  - https://en.wikipedia.org/wiki/Harmonic_mixing — Camelot ホイールは5度圏に基づくと書くが、対応の詳細や考案者は書かない（二次資料としての確認のみ）。
  - https://www.digitaldjtips.com/?p=2760681 — Camelot ホイールは5度圏の作り直しで、音楽理論を学んでいない DJ でも互換トラックを選べるようにした、と説明。
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/ — Open Key との不一致、ライセンス、「どちらかに統一」の助言。
  - https://www.mixgraph.io/glossary/key-lock — 「ホイールの1歩は5度」と説明（二次的なツール系サイト）。
- **確度**: 考案者・対応表 【一致（MIK系の複数ページ。MIK以外の独立資料では Wikipedia が5度圏との関係のみ）】/ 5度圏との関係 【一致】

### A-3. 互換な動き（同キー・±1・A/B切替・その他）

- **原理**: 基本は「今のコードから、同じ・数字±1・数字そのままで A/B 切替」の4つ。たとえば 8A なら 8A / 7A / 9A / 8B。長調側（B）から始めても同じルール（8B なら 8B / 7B / 9B / 8A）。
- **なぜそうなるか**: 隣の数字は5度離れた関係（下属調・属調）で、音階の7音のうち6音を共有する。A/B切替は平行調で、同じ7音を共有する（DigitalDJPool の説明。スニペット経由のため参考扱い）。Wikipedia は、同じキー・平行調・下属調/属調の関係にある曲が一致できると書く。
- **具体的な数値・手順（拡張技, MIK）**:
  - Energy Boost: +2（同じ文字）。8A→10A。例: 7B, 7A, 8A, 8A の流れから 10A へ（9A を飛ばす）。
  - Jaws Mix: −5（同じ文字）。8A→3A。ピークでの劇的な驚き用。
  - Pay Attention Mix: −3 または +9（同じ結果）。8A→5A。展開が読めてきたときの変化用。
  - Power Block: 同じキーを連続させる（8A→8A→8A）。キューで長いイントロを飛ばす。
  - 12 の数字をループするので、-5 と +7 は同じ位置に着く（これは12進法の算術による私の補足で、MIKの2ページはどちらか一方の表記を使う。+7 を「Jaws」と呼ぶ記述は検索スニペット `mixedinkey.com/djs-checklist/` にあったが、そのページは開いていない）。
- **「ファジー」なキーミックス（DDJT）**: 2A なら 1B・3B（斜め）も合うとして、4つでなく6つの候補（24キー中）に広げる考え方。「Ferdinand's Strip」（キー2の例：下に1つ=7、上に1つ=9、下に2つ=12、上に2つ=4）も紹介。【1資料】
- **例外・条件**:
  - MIK自身が「互換キーは試す候補であって保証ではない」と書く。フレージング・テンポ・ボーカル・ベースなどが結局決め手。
  - 平行調（8A↔8B）でも、アレンジによってはぶつかり得る（MIK wiki）。
  - +2 は隣より関係が遠く、長く重ねると緊張・衝突が出るので、滑らかな代替を用意しておくよう MIK wiki は勧める。
- **出典**:
  - https://mixedinkey.com/workflows/how-to-use-the-camelot-wheel/ — 8Aから 7A/9A/8B と、Energy Boost（+2）、Jaws（−5）、Pay Attention（−3/+9）、Power Block を紹介。高度な技は控えめに使うよう書く。
  - https://mixedinkey.com/?p=7073 — 同じ移動リストと、「キー変化だけではエネルギーは上がると保証されない」という注意。
  - https://mixedinkey.com/?p=324 — 互換は「同じ、±1、A/B切替」の4つ。
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/ — 標準ルールに加え、斜めの「ファジー」と Ferdinand's Strip を解説。
  - https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/ — Open Key で、同じキー・平行調・±1 を説明。「円の一部を飛ばすと高揚感のあるミックスになり、ピークへの盛り上げに使える」として 10m→12m の例を載せる。
  - https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/ — +2 は関係が遠く、長いオーバーラップでは緊張が出るので代替を用意せよ、と注意。
  - https://en.wikipedia.org/wiki/Harmonic_mixing — 同キー・平行調・下属調/属調の関係。
- **確度**: 基本の4つ 【一致（MIK・DDJT・NI）】/ +2 Energy Boost 【一致（MIK・NI・DJTT amp）】/ −5・−3・Power Block 【MIKのみ】/ ファジー 【DDJTのみ】

### A-4. キークラッシュ（外れた混ぜ）の聞こえ方と回避

- **原理**: クラッシュは「不協和」として聞こえ、粗く・緊張して・不快に感じる。リズムのずれに匹敵する悪さだと言う DJ もいる。
- **回避策**: MIK は、(1) キーが合わないときはドラムだけの部分で混ぜる、(2) ブレイクダウンを使う・素早く切る・メロディの重なりを避ける、(3) ボーカルや忙しいリードを競わせない、(4) キューポイントで実際の重ね部分を試す、(5) キーロックの設定を確認する（キーロックがなければ速度変更で音程も変わる）、を挙げる。Sef Kombo（Pioneer DJ ブログ）は、クラブでは客を煽るときにクラッシュを許容し、EQ とフィルターで和らげ、セット内では最小限にすると述べる。
- **例外・条件**: BPM が合っていてもクラッシュは防げない（MIK）。一部の DJ は意図的に不協和を使う（Jon Dasilva の「sour」な混ぜ。MusicRadar）。
- **出典**:
  - https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/ — クラッシュの説明と、回避・確認の手順。遠いキーほど緊張が強いが、互換でも忙しい部分が重なるとぶつかる。
  - https://blog.pioneerdj.com/?p=711 — Erol Alkan と DJ Puffy は、クラッシュをリズムのずれに近い悪さと見なす。David Guetta は、クラッシュしたまま長く混ぜる DJ を批判する。Sef Kombo は EQ・フィルターで和らげる実践を語る。
  - https://musicradar.com/news/harmonic-mixing — Jon Dasilva が意図的な「sour」ミックスを好むと語る。
  - https://www.digitaldjtips.com/4-ways-harmonic-mixing-can-rescue-your-dj-sets/ — 「音楽的な電車事故（musical trainwreck）」という言い方。キーを合わせれば大半を防げるが万全ではない。
- **確度**: 【一致】

### A-5. キーが「より重要でなくなる」とき

- **原理**: キーが効くのは、メロディ・ベース・ボーカルなどの音程要素が重なる区間だけ。ドラム主体・打楽器的なトラック、ラップ・チャント（音程なし）、ドラムだけの区間では重要度が下がる。
- **資料ごとの内容**:
  - DDJT（keymixing guide）: ドラムだけの転換にはキーがなく「誰も気づかない」。
  - DDJT（?p=2760681）: メロディ・ベース・ボーカルが含まれる部分でのみ重要。ドラムだけの部分には効かない。
  - Native Instruments: 打楽器中心の DJ ツールでは「気にしすぎなくて良い」。ボーカル重視の曲とシンセ重視の曲を混ぜるときに一番効く。フロアを埋める曲ならキーに関係なくかけて良い。
  - MusicRadar: Ciel は、ビート主体・打楽器的な音楽ではハーモニーの衝突は起きにくいと述べ、テクノは和声が少ない曲が多いと言う。Plastician も、メロディ系のブレンドではキーが必須だが、ビート中心・切り刻み系は無視できると述べる。さらに、キーが合っているとフレージングの厳密さが緩くなるので、素早い雑な転換に向くとも述べる。
  - Pioneer DJ ブログ: Flava D は、大きなドロップ中心のスタイルではメロディ系ほど厳密でなくてよいと言う。DJ Puffy は、ラップやチャントにはキーがないと述べる。Butch は、ミニマルなトラックはキーが合わなくても合うことが多いと述べる。
  - MIK: 直接は書かないが「ベース・コード・ボーカルが重なるとき最も有用」。
- **「短い転換ではキーが重要でなくなる」について**: 資料内で明示的に述べたものは見つからなかった。DDJT は短い転換への言及なし（確認済み）。Pioneer DJ ブログも短い転換を独立した話題として扱っていない（確認済み）。MIK は短いオーバーラップの話を書いていない（avoid-clashing ページで確認）。MusicRadar の「素早く雑な転換にはキー一致が向く」は、むしろ「短い転換ではキーが合っていると楽」という方向の記述。
  - Laidback Luke の言葉として DDJT が「キーが合っていればゆっくり混ぜ、合っていなければ速く混ぜる」と載せる（直接引用は短い言い換えで、原文表現は割愛）。これは「短い転換はキーのリスクを下げる」という実践的な裏づけ。
- **出典**:
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/
  - https://www.digitaldjtips.com/?p=2760681
  - https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/
  - https://musicradar.com/news/harmonic-mixing
  - https://blog.pioneerdj.com/?p=711
  - https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/
- **確度**: 打楽器的・ドラムのみ 【一致】/ 短い転換 【明示的な記述は見つからなかった。Laidback Luke の言葉（DDJT 1資料）が間接的】

### A-6. ハーモニックミキシングへの批判・留保

- **原理**: 「道具であって規則ではない」が、肯定派・懐疑派の資料でほぼ共通する結論。
- **批判の内容（資料ごと）**:
  - DDJT（?p=2760681）: (a) 曲を「キーが合うから」選ぶ危険（正しいのは「今この客に今かけるべき曲」）、(b) キーシンク（Key Sync）ボタンは曲を大きくずらすので、キーが合っても聞こえが不自然になることがある、(c) 一晩中キーを合わせると退屈。キーチェンジは「句読点」のように働く。
  - DDJT（to-mix-in-key-or-not）: キーで並べ替えることに「中毒」になると単調になる。合わない曲を避けるようになる。セットの一部はキーを無視してよい（衝突さえ避ければ）。
  - DJ TechTools（2010）: 長く混ぜすぎると「地獄のキークラッシュ」になる。厳密なキー一致が最良の次の曲を妨げる。キー一致は「おまけ」。
  - MusicRadar: ArielleNYC は、混ぜが退屈になりセットが動的でなくなったと述べる。Objekt は、キー表示に頼ると保守的な選曲になると批判する。Jon Dasilva は、キーだけで選ぶのは本質を外していて、エネルギーと制作スタイルのほうが重要と述べる。
  - Pioneer DJ ブログ: Erol Alkan は、フィルターで一致だけを探すと偶然の出会いを失うと述べる。全員が肯定派だが、軽く扱う（個人の選択）と編集者が総括。
  - DDJT（keymixing guide）: 有名なボーカル曲は、2半音ずらしても変に聞こえることがある。
- **出典**:
  - https://www.digitaldjtips.com/?p=2760681 — 3つの欠点と「道具であって規則ではない」。
  - https://www.digitaldjtips.com/to-mix-in-key-or-not/ — 中毒への警告と、キーを無視する区間の許容。
  - https://djtechtools.com/2010/03/23/to-key-or-not-to-key/ — 賛否両論。2010年の記事で、主観・非公式テストが多い。
  - https://musicradar.com/news/harmonic-mixing — Ciel・Jon Dasilva・ArielleNYC・Objekt の見解。
  - https://blog.pioneerdj.com/?p=711 — 肯定派 DJ たちの留保。
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/ — 「道具であって規則ではない」。
- **確度**: 【一致】

### A-7. テンポを変えるとキーが変わる（キーロックがオフのとき）／キーシフト

- **原理**: キーロック（Pioneer では Master Tempo、DDJT は keylock と呼ぶ）がオフのとき、テンポを変えると音程も変わる。再生速度を約6%変えると、おおよそ半音1つ分。
- **数値（資料ごと）**:
  - DDJT: テンポを6%上下するごとに半音1つ上下する。C の曲を −6% にすると B になる。キーロックは「±6%以内で、素材が単純なとき」に最も効く。
  - Pioneer DJ コミュニティ投稿（公式ブログではなくユーザー回答）: 「6%が半音1つ」。A4=440Hz に +6% で 466.16Hz（Bb4）。6%のBPM変化は固定値ではなく、80BPMなら約84.8、130BPMなら約137.8（約3BPM増）。Master Tempo は音程を固定する機能で、名前は「Master Key」のほうが実態に近いと冗談めかして述べる。
  - mixgraph（ツール系サイト）: 1半音=5.95%。±6% のフェーダーはほぼ1半音。キーロックなしでフェーダーを端まで動かすとキーが半音動き、Camelot 上では7ステップ動く。128BPM から ±6% で約121〜135BPM。
  - DJ TechTools（amp/tag/mixing）: 1半音は Camelot/Open Key 上の7ステップに当たる（Traktor の + / − ボタン1回=1半音=ホイール上の7）。
- **キーシフト（テンポを変えずに音程だけ変える機能）**:
  - DDJT: Keyshift は、テンポを変えずに音程だけ動かす。1つ、次に2つとずらして、入ってくる曲の数字を合わせる。キー同期（Key Sync）ボタンは、ほとんどのハードで元のキーから離れすぎるので使うなという立場（例外として、ファジーのルールに従う Pioneer CDJ-3000 の版）。
  - DJ TechTools: 2半音を超えるシフトは音質を劣化させ始める。有名曲をずらすと違和感を持たれる。ヘッドホンで確認する。Serato はテンポと独立にピッチを変えられない（記事執筆時点）。
  - David Guetta（Pioneer DJ ブログ）: 準備段階で曲のキーを変えて、希望の順序で並べていた。CDJ-3000 の Key Sync を時間の節約として歓迎。
  - Erol Alkan（同）: Master Tempo はキー情報を無意味にすることがあるが、面白い瞬間を生むこともある。
- **実用上のコツ（DDJT）**: キーロックで曲を入れ、ゆっくりテンポを 0% に戻してからキーロックを切ると、完全な音質を保てる。キーロックなしでも、BPM の近い曲を使い6%/半音の関係でキー変化を計画できる（ヴァイナル DJ の方法）。
- **例外・条件**: キーロックは音質を劣化させ、大きな変更ほど目立つ（DDJT、mixgraph）。大きなテンポ変更ではキーロックを切る DJ もいる（mixgraph）。
- **出典**:
  - https://www.digitaldjtips.com/keylocking-dj-beginners/
  - https://community.pioneerdj.com/hc/en-us/community/posts/22976661955097/comments/22982249986329
  - https://www.mixgraph.io/glossary/key-lock
  - https://djtechtools.com/amp/tag/mixing
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/
  - https://blog.pioneerdj.com/?p=711
  - https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/ — キーロックがなければ速度変更で音程も変わると注意。
- **確度**: 6%≒1半音 【一致（DDJT・Pioneerコミュニティ・mixgraph）。mixgraph は 5.95% と精密値】/ 1半音=Camelot 7ステップ 【一致（DJTT・mixgraph）】

### A-8. キー検出の精度と、ソフト間の不一致

- **原理**: キー検出ソフトは完全ではなく、ソフト間で結果が食い違う。検出が間違っていると、互換リストが当てにならなくなる。
- **数値（資料ごと）**:
  - DDJT（2020, Reddit ユーザー bascurtiz の集計を紹介）: Mixed In Key 76.5%、Traktor 73.8%、Rekordbox 69.2%、Engine Prime 62.5%、djay Pro 61.6%、Serato DJ Pro 60.6%、Virtual DJ 42.7%。方法論は記事に詳述されておらず、何をもって正解とするかの定義もない。MIK の Yakov は、人間同士でも一致は75%程度と主張する（DDJT経由）。最高でも4曲に1曲は外れるので、盲信するなと筆者は述べる。
  - DJ TechTools（2015）: 66曲の Beatport 曲を、6人の多数決（正解キー）と比べた。MIK 7=86%、Serato 1.8=70%、Rekordbox 4.0.2=70%、Traktor Pro 2.10=47%、Virtual DJ 8=41%、Beatport タグ=61%。簡単な24曲の三和音テストでは順位が逆転し、Rekordbox 3.3.0 は 96%、MIK は 75% だった（テストの種類で結果が変わる）。正解が6人の多数決のため誤りもあり得る。2015年のバージョン。
  - Crossfader（MIK 11、MIK 提供のスポンサー記事）: 200曲超で MIK 11・Rekordbox・Serato を比較し、3つ全てが一致したのは39%。Serato の結果の45%、Rekordbox の38%が MIK と異なった。数曲を楽譜と突き合わせて MIK が正しかったと主張するが、何曲を検証したかは不明で、ソフトごとの正答率は載っていない。
  - DJ TechTools（2010）: 筆者のテストでソフトのキー検出は約60%の精度。
  - MIK wiki: ラベルが間違っている・録音の一部しか表していないと候補リストが役に立たなくなる。重要なブレンドは耳で確認せよ。
  - Pioneer DJ ブログ: Sef Kombo は MIK を使うが、まず耳を鍛えよ、ツールは常に正確ではないと述べる。
- **コツ**: DDJT は「検出ソフトを1つに統一せよ」と勧める（一貫して間違うほうが、バラバラに間違うより対処しやすい）。
- **資料間の食い違い**: 精度の絶対値はテスト・年・正解の定義によって大きく違う（MIK だけでも、開いた資料の範囲で 76.5%〜86%）。MIK が最も高く出る点は多くの資料で一致するが、その多くは MIK 側か、MIK を高く評価する集計。
- **出典**:
  - https://www.digitaldjtips.com/best-dj-key-detection-2020/
  - https://djtechtools.com/2015/11/16/key-detection-software-comparison-2015-edition
  - https://wearecrossfader.co.uk/blog/mixed-in-key-11/
  - https://djtechtools.com/2010/03/23/to-key-or-not-to-key/
  - https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/
  - https://blog.pioneerdj.com/?p=711
  - https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/ — 「どのソフトも100%ではない」。MIK は精度で評価が高い。1つのソフトを使い続ける。
- **確度**: 「完全ではなく、ソフト間で不一致」【一致】/ 各ソフトの具体的な正答率 【資料により大きくばらつく】

---

## B. エネルギー

### B-1. MIK のエネルギーレベル（1〜10）

- **原理**: MIK は曲の「強さ」を1〜10で評価する。BPM とは別物（120BPM でもリラックスした曲はある）。キー・BPM に加えて、セットの強度を管理する第3の指標として使う。
- **なぜそうなるか**: MIK の説明では、主に高音域の成分（明るいハイハット、パーカッション、鋭いシンセ）が評価に効く。攻撃的で密なアレンジは上がり、滑らかなアレンジや穏やかなグルーヴは下がる。アルゴリズムの詳細は書かれていない。
- **数値（MIK「Sorting playlists by energy level」の各レベルの説明）**:
  - 1: ビートがなく、眠くなる。アンビエント/チルアウト。クラブ向きでない。
  - 2〜4: チルアウト・ラウンジ。踊りにくい。4 はレストランのBGMのよう。
  - 5: 人が踊り始める。ディープハウス、トロピカルハウス、ミニマル、一部のテクノ・テックハウス。
  - 6: 汗をかかずに踊れる。一定のビート、ベース、グルーヴィなハイハット。一晩中かけても飽きられない。
  - 7: 非常に高いエネルギー。パンチのあるパーカッション、サイドチェイン、パーティ感。ビッグルーム、プログレッシブハウス、EDM、トラップ。
  - 8: フェスのアンセム。大きなドロップ。一晩中は持たず、通常ブレイクダウンを挟む。
  - 9: ドロップが1〜2分で人を疲れさせる。ダブステップなど。盛り上がった後の頂点向け。
  - 10: 稀。MIK の Beatport コレクションでも数曲だけ。
- **別ページの粗い分類（MIK use-energy-level-detection）**: 1–2 は静か、3–5 は低〜中でラウンジ・夜の序盤向き、6–7 は踊れて快活（7 は多くのクラブで使える）、8–10 は高強度。分類の切り方は上のページと完全には一致しない（資料内の食い違い）。
- **限界（MIK自身）**: 参考であって、味覚や耳の代わりではない。1曲のスコアでは各ブレイクダウンや客の反応は捉えられない。みんなで歌える曲のように、スコアに関係なく大きく感じる外れ値もある。ジャンル・客・状況に依存する。
- **出典**:
  - https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/ — 各レベルの説明と、Armin van Buuren のセット分析（Ultra 2017、レベル7〜8、平均7.5、ほぼ常に1段ずつ上下）。
  - https://mixedinkey.com/workflows/use-energy-level-detection/ — 粗い分類、検出の仕組み（高音域の成分が主因）、限界。
  - https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/ — エネルギーは「閲覧の補助」にすぎない。
  - https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/ — ツールを使わない代替として、星評価（★）を「好き度ではなくエネルギー」の目盛りに使う方法。
  - https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/ — セット全体でエネルギーを変化させる助言（レベル数値は使わない）。
- **確度**: 1〜10の存在・用途 【一致（MIK複数ページ。独立資料でも Crossfader が「エネルギー目盛り」を別の方法で採用）】/ 各レベルの定義 【MIKのみ】

### B-2. セット全体でのエネルギー管理（上げる・ピーク・リセット）

- **原理**: エネルギーは「一定に上げ続ける」のではなく、波（山と谷）で動かす。基本は同レベルを維持／1つ上げて持ち上げる／1つ下げて落ち着かせる。急な大幅下降（9〜10→5 など）は、意図的なリセットのときだけ。
- **具体的な数値・手順**:
  - MIK: 「1レベルずつ動く」が目安。レベル5 からは 4・5・6 へ。5→7 は急すぎる。ただし use-energy-level ページでは、これを「試す比較であって固定の法則ではない」と述べる。例外として、Skrillex のセットでの 4→6 の短いクールダウン。
  - MIK: クラブでは 5 から始め、客が入ると 6、盛り上がったら 7。オープニング DJ は 8 以上を避ける（ヘッドライナーが霞む）。夜10時（開店直後）にレベル9は、運営から冷たい目で見られる。
  - MIK: ウォームアップ=低〜中で徐々に上げる／ピーク=高い／リセット=低めにして空間を作ってからまた上げる。
  - Energy Boost（+2）とエネルギーレベルの上昇を組み合わせる例: Armin van Buuren「My Symphony Of You」(12A, E7) → 「Heading Up High (First State Remix)」(7A, E8)。MIK は Energy Boost を「20〜30分に1回程度、毎回ではない」と使い過ぎを戒める。
  - DDJT（Matt Challands）: 高エネルギー曲を 4〜6 曲続けてから、感情的な曲で緩める。これを繰り返す（波）。
  - DDJT（keep people on dancefloor）: 序盤に大曲を出し過ぎると後で動ける余地がなくなる。BPM を直線的に上げるのではなく山と谷で組む。テンポが遅くてもエネルギーの強い曲はある。
  - Crossfader: エネルギーを決める要素としてテンポ・知名度・密度・低域・雰囲気を挙げ、一度に変えるのは1〜2要素にとどめる。
  - MIK Book（Control the Energy Level）: 「流れ（ebb and flow）が重要」。リズムを山と谷の地形と見なし、谷が息継ぎになる。
- **例外・条件**: MIK の Energy Boost ページは、キー変化が上がり目の効果を保証するとは言わない（7073ページ）。エネルギーレベルは BPM ではない。
- **出典**:
  - https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/
  - https://mixedinkey.com/workflows/use-energy-level-detection/
  - https://mixedinkey.com/?p=188 — Energy Boost の手順、Armin の例、使用頻度の目安。
  - https://mixedinkey.com/?p=7073
  - https://www.digitaldjtips.com/why-djing-is-like-sex-or-when-to-play-your-best-tunes/
  - https://www.digitaldjtips.com/your-questions-how-do-i-keep-people-on-the-dancefloor/
  - https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/
  - https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
- **確度**: 山と谷（波）で動かす 【一致（MIK・DDJT・Crossfader）】/ 1レベルずつ 【MIK系のみ。MIK自身が絶対ではないと留保】

### B-3. 曲の内部構造とエネルギー（MIK Book の転換ルール）

- **原理**: 多くのダンス曲は「イントロ→通常の強度→高強度→ブレイクダウン→高強度→アウトロ」の形。転換は、この構造のどこからどこへ入るかで、勢いが保てるかが決まる。
- **具体的な手順（MIK Book）**:
  - ブレイクダウンは上から何も重ねず最後まで流す。メロディックに保つ。
  - 高強度の部分から次の曲のイントロへ入るのは避ける（勢いが落ちる）。
  - ブレイクダウンからブレイクダウンへ混ぜない。
  - ブレイクダウンから次の曲の高強度部分へ入るのも急すぎる。
  - 理想は、ブレイクダウンが終わるのを待ち、次の曲の通常/高強度の部分へ入ること。
  - ダンス曲は32拍のフレーズで作られることが多く、ヒップホップ/ポップは8や16拍のイントロが多い。フレーズの境目から混ぜ始める。コーラスの途中から出ると、客は最も馴染みのある部分を聴ける。
  - 64拍のアウトロと64拍のイントロを全部重ねると1曲約6分になって退屈になりやすい。早めに混ぜて曲を短くするのも手。
  - ビートの位相（phase）が数ミリ秒ずれても聞こえるので揃える。低域EQで混ぜの「ボワつき」を減らす。
- **出典**:
  - https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
  - https://mixedinkey.com/?p=813 — 同じ章の別URL。内容は同趣旨。
- **確度**: 【1資料（MIK Book。2つのURLは同じ章）】。他の資料で独立に裏づけを取れていない。

---

## C. セット構成と次の曲の選び方

### C-1. セットの構成（ウォームアップ・ピーク・クロージング）

- **原理**: 時間帯ごとに役割がある。ウォームアップは盛り上げ切らずに雰囲気を作って次の DJ に渡す。ピークは全体の半分を過ぎたあたり。終盤は感情的な曲で終える。
- **具体的な数値・手順**:
  - DDJT（Phil Morse, warm-up）: ウォームアップ DJ の役割は、雰囲気を作ってエネルギーを徐々に上げ、ピークは次の人に任せること。夜より静かに始め、BPM は低めを勧めるが具体的な数字は書かない。ダブや編集版、あまり知られていない曲を使い、次の DJ の曲は使わない。
  - DDJT（Matt Challands）: ピークは「折り返し直後」から始め、安全圏は全体の半分〜3分の2あたり。早すぎるとあとで使える曲がなくなり、遅すぎるとフロアが動かない。空の部屋でピークを作らない。高テンポのミックスは終了の約15分前まで続け、その後に感情的なクロージング曲へ移る。
  - MIK: 夜10時のクラブ開店直後にレベル9は不可。5から始め6、7と段階的に。
  - DDJT（to-mix-in-key-or-not）: バーでは、人が出入りするため、始め・中・終わりの弧ではなく繰り返しの周期で組む。
  - Pioneer DJ ブログ（rekordbox 管理）: プレイリストは「ウォームアップ」「ピークタイム」「終わりの時間」のように状況別に作ることから始める。
- **例外・条件**: 一夜限りのイベント・テーマイベント、全員がゲストの複数スロットのイベント、ヘッドライナーが遅くてすでに満員の場合などは、ウォームアップの規則を破ってよい（DDJT warm-up）。「規則は会場・客・雰囲気次第」。
- **出典**:
  - https://www.digitaldjtips.com/how-to-dj-warm-up-sets/
  - https://www.digitaldjtips.com/why-djing-is-like-sex-or-when-to-play-your-best-tunes/
  - https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/
  - https://www.digitaldjtips.com/to-mix-in-key-or-not/
  - https://blog.pioneerdj.com/?p=4503
- **確度**: ウォームアップは抑える・ピークは中盤以降 【一致（DDJT複数記事・MIK）】/ 「半分〜3分の2」「終了15分前」 【1資料（DDJT 1記事）】
- **取得できなかった資料**: Red Bull のウォームアップ記事（ページ本文が空で取得できず）、Point Blank の記事（リダイレクトのため取得不能）。RA / DJ Mag の「セットを組む」特集は今回開けていない。

### C-2. 客を読む

- **原理**: 計画は出発点で、客の反応が方向を決める。DJ は「客に楽しい夜を提供するエンターテイナー」。
- **具体的な手順（DDJT）**: 踊っている人、頷き・足踏み・笑顔、フロアに寄ってくる動きを見る。要望をそのまま全部かけない。序盤は速度とスタイルを動かして反応を見る。計画に固執しない。音量・照明など雰囲気に影響する要素も見る。早めに会場に入り、プロモーターに聞く。
- **次の曲との関係**: ウォームアップでは既に踊っている人に合わせ、フロアが満員なら端にいる人に合わせる（DDJT）。キーで次の曲を選ぶのは便利だが、客の反応は選曲の上位（DDJT to-mix-in-key-or-not）。
- **出典**:
  - https://www.digitaldjtips.com/how-to-read-a-crowd/
  - https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/
  - https://www.digitaldjtips.com/to-mix-in-key-or-not/
  - https://www.digitaldjtips.com/your-questions-how-do-i-keep-people-on-the-dancefloor/
  - https://blog.pioneerdj.com/?p=711 — Erol Alkan は「まず部屋を読む」。
- **確度**: 【一致（DDJT複数記事、Pioneer DJ ブログ）。ただし DDJT 比重が大きい】

### C-3. 次の曲の選び方（BPM・キー・エネルギー・ジャンル・気分・対比）

- **原理**: 「似ているものでつなぐ」と「意図的に対比させる」を使い分ける。最初に本能・文脈で決め、そのあとで BPM・ジャンル・キー・エネルギーでふるいにかけ、最後に耳で確かめる。次の曲を決めてから、つなぎ方を考える。
- **手順・基準（資料ごと）**:
  - MIK（find-the-next-song）: ①ライブラリを解析 ②現在曲のキー・BPM・エネルギー・構造を見る ③「維持・上げる・リセット」のどれかを決める ④互換キー（同・±1・A/B） ⑤BPM で絞る（具体的な範囲は書かない。大きな変化はジャンル転換・リセット・編集に向く） ⑥エネルギーを選ぶ（1段上げる等） ⑦キューポイントで転換部分を試す ⑧最後は耳で確認し、バックアップを用意。
  - DDJT（next song）: 本能を信じる／うまくいった組み合わせを使う／リズム・楽器・ボーカルなど要素を合わせる／BPM・ジャンル・キーのどれかが近い曲（3つ揃うと雰囲気が続く）／ボーカルとインストを交互に／既知と未知を交互に。床が飽きたら全く別の曲で切り替える。非常用の「救済曲」を用意。Mini playlist（2〜3曲）を作る。必要曲数の約2倍を持ち込む（例：2時間・1時間20曲なら80曲）。
  - DDJT（programme a set）: 似た BPM・ジャンル・キーで雰囲気を保つ／エネルギーが落ちたら意図的に違う BPM・ジャンル・キーを選ぶ。マスターライブラリ全体は検索せず、事前に絞った小さなクレートを使う。次の曲は常に前の曲が終わる前に準備する。選曲の判断は3〜6分ごとに来る。
  - DDJT（4 ways harmonic mixing）: 本で「±4 BPM」を目安にするとあるが筆者はよく無視し、キーが合えば 128→95 BPM のように大きく飛ぶこともある（または 128→115→95 と段階的に）。
  - Crossfader: ジャンル→サブジャンル→役割別（ウォームアップ・ビルド・ピーク・ボーカル）で整理し、判断する候補を20〜30曲にする。星評価はエネルギー。キーは絞り込みの補助で、厳密に守ると良い曲を外す。緊急用フォルダに10〜30曲。
  - MIK（find-the-next-song）: 次の曲は、キー・BPM・エネルギーが現在曲に合うだけでなく、セットの進む方向と部屋の状況に合うかで決める。エネルギーのスコアは閲覧の補助にすぎない。
  - MIK（use-energy-level-detection）の例: 8A・124BPM・レベル6 の曲から、8A/7A/9A/8B・近い BPM・レベル6〜7 を候補にする。
- **例外・条件**: 具体的な BPM 範囲は、MIK・DDJT（next song）・Crossfader のいずれも「書いていない」。±4 BPM（DDJT 4 ways が引く「本」の目安）が唯一の数字で、筆者自身が破る。
- **出典**:
  - https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/
  - https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/
  - https://www.digitaldjtips.com/rock-the-dancefloor/how-to-programme-a-dj-set/
  - https://www.digitaldjtips.com/4-ways-harmonic-mixing-can-rescue-your-dj-sets/
  - https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/
  - https://mixedinkey.com/workflows/use-energy-level-detection/
- **確度**: 「似ている + 対比 + 耳で確認」 【一致】/ BPM の具体的な幅 【資料間でほぼ見つからず、±4 BPM は1資料の引用】

### C-4. 次の曲を提案するツール

- **MIK の DJ Mix Mode（Pro のみ）**: キー・エネルギー・BPM を基準に、自分のライブラリから組み合わせを提案する。プレビューとお気に入り保存ができる（find-the-next-song、build-better-dj-playlists のスニペット）。
- **rekordbox の「traffic light」**: キーが合う次の曲を緑で強調する（rekordbox 5.4.0 ベータ時の DJ Mag 記事）。赤・オレンジ（衝突の可能性）は意図されていたが使われていない、と記事は書く。互換の判定ルールの詳細は記事にない。
- Related Tracks（rekordbox）・Traktor の推薦・djay の Match: 検索結果スニペットや開いていないフォーラム投稿にのみ登場（rekordbox 7 では BPM・キーなどで絞る、等）。これらのページは開いていないので、内容は根拠にしない。
- **Pioneer DJ ブログ**: Erol Alkan は rekordbox のキー情報を2010年から使っているが、選択を決めさせないと述べる。Butch は rekordbox のハーモニック解析と CDJ の表示を使いつつ「耳が常に王」と述べる。
- **出典**:
  - https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/
  - https://djmag.com/node/74872
  - https://blog.pioneerdj.com/?p=711
- **確度**: 【MIK DJ Mix Mode は MIK のみ／traffic light は DJ Mag のみ。Related Tracks 等は未確認】

---

## D. ライブラリの準備（キューポイント・プレイリスト/クレート・タグ）

- **原理**: 選曲を速く確実にするための準備は、本番の前にやる。大きなライブラリそのものは準備ではなく、素早く取り出せる状態が準備。
- **具体的な手順**:
  - 解析: 取り込むと BPM・キー・曲の長さ・波形が解析され、後で選曲に使える（Crossfader）。ビートグリッドとメタデータ（テンポ・キー）が正しいことを確認する（Pioneer DJ）。
  - キューポイント: Crossfader は、まず全曲に2つ──イントロの最初の明確なドラムビートと、エネルギーが落ちるアウトロ付近──を置くことを勧める。DJ TechTools（Ean Golden）は、全曲に同じ体系を使う。ロードマーカー（ダウンビート）、フェードアウトマーカー（自然なミックスアウト）、構造の変わり目（ヴァース・コーラス）。新しい曲には必ず付ける。
  - プレイリスト/クレート: 状況別（warm up / peak time / end of the night）から作り、さらに細分化。rekordbox のインテリジェントプレイリストはテンポ・キー・ジャンル・自分のタグから自動生成される。追加日順のプレイリストで新曲を聴いて、残す曲だけ「キーパー」プレイリストに移す。再生履歴（Histories）から、うまくいった曲をプレイリストへ移す。
  - タグ: 検索しやすいキーワード・ジャンルなどのメタデータを付ける（DJ TechTools）。Crossfader は、星評価をエネルギー目盛りに使う。
  - ファイル管理: ファイルを1か所にまとめて「ファイルが見つかりません」を防ぐ。キューポイント等を保持するデータベースも別にバックアップする（DJ TechTools、Pioneer DJ）。
  - 取り込み量: Crossfader は、1か月以内にかける曲だけをダウンロードし、1曲ずつ最後まで聴いてホットキューを付けてからセットに入れることを勧める。
  - MIK の連携: MIK は解析結果（キー・エネルギー）をタグとして書き込み、DJ ソフトで見えるようにする。rekordbox では解析後に「Reload tags」。
- **出典**:
  - https://www.wearecrossfader.co.uk/DJroutine
  - https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/
  - https://djtechtools.com/2012/04/15/the-art-of-prep-5-principles-every-dj-should-know/ — 2012年の記事。iTunes を経由する運用は古い。タグ・キューの体系の考え方は一般化できる。
  - https://blog.pioneerdj.com/?p=4503
  - https://wearecrossfader.co.uk/blog/mixed-in-key-11/ — 解析後に rekordbox で Reload tags。
  - https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/ — ビートグリッド・キューポイント・キー解析の準備、ミニプレイリスト。
- **確度**: キューポイント・プレイリスト別・解析の重要性 【一致】/ 具体的な「2つ」「20〜30曲」 【Crossfader のみ】

---

## E. 資料間で食い違う・揺れる点（まとめ）

1. **Camelot の「互換」の広さ**: MIK は4つ（同・±1・A/B）。DDJT は斜め（±1 の B/A）まで入れた6つの「ファジー」も紹介。
2. **+2（Energy Boost）の位置づけ**: MIK は積極的な技（20〜30分に1回）。MIK wiki は同じ技を「関係が遠く、長く重ねると緊張が出る」と注意。NI も同様に「円を飛ばす」手法を勧める。
3. **エネルギーの1段ルール**: MIK の各ページで「1段ずつ」が目安。同じ MIK でも use-energy-level ページは「固定の法則ではない」と留保。
4. **エネルギーレベルの区分**: MIK の2ページで区分の切り方が異なる（細かい説明 vs 粗い4分類）。
5. **キー検出の精度**: テスト・年・正解の定義で大きくばらつく（A-8）。MIK が上位に出る点は多数だが、2015年の三和音テストでは Rekordbox 3.3 や Beatunes が上回った。
6. **キーが重要な場面**: 「メロディ系では必須」（Plastician）〜「重視しない」（Objekt, ArielleNYC）〜「キーだけでは不十分、エネルギーのほうが重要」（Jon Dasilva）。肯定派の Pioneer DJ ブログの DJ たちも「耳が優先」。
7. **BPM の幅**: 具体値は「±4 BPM」（DDJT 4 ways が引く本）のみ。MIK は「書かない」。DDJT は破る。

## F. 探したが資料が見つからなかったこと

- 「短い転換ではキーの重要度が下がる」という明示的な記述（A-5）。
- 選曲のための具体的な BPM 範囲を示した公式資料（MIK・DDJT・Crossfader は「書かない」または例外扱い）。
- Camelot ホイールがなぜ5度圏の「改良」なのか（どう再配置したか）の詳しい説明。MIK は「改良」と言うのみ。
- エネルギーレベルの検出アルゴリズムの詳細（高音域が主因という概要のみ）。
- RA / DJ Mag の「セットのプログラミング」特集、AlphaTheta の rekordbox 公式マニュアルでの Related Tracks / キー表示の仕様、DJ TechTools のセット構成の記事。今回は開けなかった。
- Point Blank の記事（リダイレクト先が取得対象外のため未取得）、Red Bull のウォームアップ記事（本文が空）。
- 「Beyond Beatmatching」の他の章（キー・エネルギー以外）は精読していない。

## G. 実際に開いたURL一覧（WebFetch で内容を取得できたもの）

1. https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2
2. https://mixedinkey.com/workflows/how-to-use-the-camelot-wheel/
3. https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/
4. https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/
5. https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/
6. https://mixedinkey.com/?p=188
7. https://mixedinkey.com/workflows/use-energy-level-detection/
8. https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/
9. https://www.digitaldjtips.com/keylocking-dj-beginners/
10. https://www.digitaldjtips.com/best-dj-key-detection-2020/
11. https://djtechtools.com/2015/11/16/key-detection-software-comparison-2015-edition
12. https://blog.pioneerdj.com/?p=711
13. https://www.digitaldjtips.com/why-djing-is-like-sex-or-when-to-play-your-best-tunes/
14. https://www.digitaldjtips.com/how-to-read-a-crowd/
15. https://www.digitaldjtips.com/how-to-dj-warm-up-sets/
16. https://www.digitaldjtips.com/to-mix-in-key-or-not/
17. https://www.digitaldjtips.com/?p=2760681
18. https://www.digitaldjtips.com/4-ways-harmonic-mixing-can-rescue-your-dj-sets/
19. https://djtechtools.com/2012/04/15/the-art-of-prep-5-principles-every-dj-should-know/
20. https://blog.pioneerdj.com/?p=4503
21. https://djtechtools.com/amp/tag/mixing
22. https://en.wikipedia.org/wiki/Harmonic_mixing
23. https://djtechtools.com/2010/03/23/to-key-or-not-to-key/
24. https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/
25. https://mixedinkey.com/?p=7073
26. https://mixedinkey.com/?p=324
27. https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/
28. https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
29. https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/
30. https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/
31. https://www.digitaldjtips.com/rock-the-dancefloor/how-to-programme-a-dj-set/
32. https://djmag.com/node/74872
33. https://wearecrossfader.co.uk/blog/mixed-in-key-11/
34. https://www.wearecrossfader.co.uk/DJroutine
35. https://mixedinkey.com/?p=813
36. https://musicradar.com/news/harmonic-mixing
37. https://www.digitaldjtips.com/your-questions-how-do-i-keep-people-on-the-dancefloor/
38. https://community.pioneerdj.com/hc/en-us/community/posts/22976661955097/comments/22982249986329 （Pioneer DJ のコミュニティ投稿。公式ドキュメントではなくユーザー回答）
39. https://www.mixgraph.io/glossary/key-lock （第三者ツールサイト。二次資料）

### 開こうとして内容を得られなかったURL
- https://www.redbull.com/us-en/how-to-play-warm-up-dj-sets-guide — 本文が空（メタデータのみ）。
- https://plus.pointblankmusicschool.com/?p=85101（→ https://www.pointblankmusicschool.com/blog/how-to-create-engaging-dj-sets-that-keep-the-crowd-dancing/）— リダイレクトのみで本文は未取得。検索スニペットで見えた内容は根拠にしていない。

### 検索結果のスニペットでしか見ていない（未取得・根拠にしていない）
- https://mixedinkey.com/djs-checklist/ （「+7 の Jaws」表記）、https://dev.to/birrings/mixed-in-key-vs-rekordbox-vs-serato-why-dj-platforms-disagree-on-key-60-of-the-time-22fj、https://blog.dubspot.com/dubspot-lab-report-mixed-in-key-vs-beatport、https://digitaldjpool.com/blog/harmonic-mixing-camelot-wheel/、https://dj.studio/blog/camelot-wheel、https://djtechtools.com/?p=70369 ほか。
