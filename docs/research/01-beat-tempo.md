# DJミキシングの原理 01：ビートとテンポ（2本の曲を時間的に揃える）

調査日: 2026-12-19 / 担当: リサーチ SubAgent
方針: 記憶からは一切書かず、このセッションで WebFetch により実際に開いたページだけを根拠にした。

## 読み方の注意（重要）
- WebFetch は「ページ全文」ではなく、小型モデルによる要約・抽出を返す。そのため、各ページの記述は「要約を通した内容」であり、逐語の引用は保証できない。引用は最小限にし、基本は言い換えにしてある。
- 一部のページは「stored copy（保存コピー）」から返っている（取得日時がページ側に付いていた）。最新版との差は未確認。
- 検索結果スニペットだけで本文を開いていないページは、根拠として使っていない。使った場合は「（スニペットのみ）」と明記した。
- 確度の表記: **一致**＝複数資料で一致 / **単独**＝1資料のみ / **未発見**＝見つからなかった。

---

## 1. テンポ（BPM）を合わせる：ピッチフェーダー（テンポスライダー）

- **原理**: 2曲を同時に流すには、まず2曲の再生速度（BPM）を同じにする。入ってくる曲のピッチ／テンポフェーダーを動かして、鳴っている曲のBPMに合わせる。
- **なぜそうなるか**: ピッチコントロールで曲の再生速度を変え、BPM表示も変わる。2曲の速度が違えば、ビートは時間とともにずれていく（→原理2）。
- **具体的な数値や手順**:
  - Native Instruments（Traktor）の手順: Deck Aを再生、Deck Bはヘッドホンでキュー。Bのピッチフェーダーを動かしてBPM表示をAに合わせる。ビート1にキューして、Aがミックス地点に来たらBを再生し、Bのチャンネルフェーダーを上げる。微修正は Tempo Bend。
  - Serato公式: ピッチスライダーを動かし、Virtual Deck上のBPMとピッチ%を見ながら、鳴っている曲のBPMに合わせる。一時キューポイントから繰り返し再生して、スライダーを微調整し、同じ速度にする。
  - Digital DJ Tips（Rock The Dancefloor）の手動手順: ピッチフェーダーを中央付近にして、第2曲を「1拍目」にキュー。第1曲が「1」に来たら再生。ずれたらキューボタンで戻し、ピッチを直して再挑戦。ずれるまでに時間がかかるようになるまで繰り返す。最後にジョグで位置を合わせ、ピッチを微調整する。
  - 初心者向けの練習法（Digital DJ Tips）: 自動シンクと「スナップ／クオンタイズ」設定をオフにする。BPM表示を付箋で隠して耳で合わせる。単純なハウスを使い、同じ曲2枚で練習する。
  - Digital DJ Tips（Learn to Beatmatch）: BPMカウンターは間違えることがあるので、手動で合わせる技術が要る。ピッチを10%動かして変化が聞き取れるかを試し、その後、振れ幅を小さくしながら正解に近づける。
  - Hercules DJ Academy: ピッチフェーダーは、移行前に2曲を同じ速度に揃えるのに不可欠。
  - VirtualDJ公式記事: まずテンポフェーダーで近づけ、「1」から再生し、小さな調整を重ねる。大きく動かさない。
  - ヴァイナル／CDJの物理的な可動域: Pirate（ヴァイナルでは Technics 1210 が±8%）、Mixcloud（ピッチフェーダーは通常±8）。CDJは±6/±10/±16/WIDE の切替式（→原理9）。
- **例外・条件**: ピッチフェーダーでテンポを変えると、キーロックなしでは音程も変わる（→原理7）。
- **出典**:
  - https://blog.native-instruments.com/beatmatching/ — Traktorを使った手順（BPM合わせ→ビート1にキュー→再生→Tempo Bendで微修正）を示している。
  - https://support.serato.com/hc/en-us/articles/235191007-Getting-the-Tracks-in-Time — Seratoのピッチスライダーで鳴っている曲のBPMに合わせ、一時キューから再生を繰り返して微調整する手順。
  - https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/ — テンポ合わせ・ビート合わせ・フレーズ合わせの3要素と、手動手順（キュー→再生→ずれたら戻す→繰り返し→ジョグで微調整）。
  - https://www.digitaldjtips.com/learn-to-beatmatch/ — BPMカウンターは当てにならないことがあるので耳で合わせる。ピッチ調整は次第に振れ幅を小さくする。
  - https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing — ピッチフェーダーで2曲を同じ速度にするのが前提。
  - https://virtualdj.com/articles/how-to-beatmatch-by-ear — テンポは近づけてから「1」で再生し、小刻みに調整する。
  - https://pirate.com/en/blog/how-to-beatmatch/ — ヴァイナルのピッチ幅と、CDJ・コントローラーでのテンポスライダー利用。
- **確度**: 一致（多数）

---

## 2. テンポ差があるとビートは時間とともにずれる（ドリフト）／ずれの方向から速い・遅いを判断する

- **原理**: テンポが少しでも違うと、2曲のビートは最初は揃っていても徐々にずれて、小節ごとに大きくなる。ずれる方向を聴けば、どちらが速いかが分かる。
- **なぜそうなるか**: 2曲の速度が違えば、ビートの位置の差が累積するため。
- **具体的な数値や手順**:
  - Digital DJ Tips（Learn to Beatmatch）: 一方の音が遅れ始める／先走り始めるならテンポが違う。最初はごく小さいが、小節ごとに拡大して混乱する。そうなったらキューに戻し、ずれの逆方向に直す。
  - VirtualDJ公式記事: 数小節流して、Bが先に行く→Bが速すぎるのでテンポを少し下げる／遅れる→少し上げる。ピッチフェーダーが長期の補正、ジョグが短期の補正。ずれが「繰り返しながら広がる」ならテンポが間違い。
  - Wikipedia（二次資料）: 新しい曲のビートが先に来るなら速すぎる→ピッチを下げる、後なら遅い→上げる。
  - Pirate: 数拍でずれるならピッチを大きく、数小節かかるなら微調整。
  - Hercules: ビートは最低20〜30秒、できればそれ以上揃った状態を保ってからフェードする。
  - 一度合わせても「BPM表示が同じでも」小さな調整が要る場合がある（Pirate）。
- **例外・条件**: 手動でテンポをきちんと合わせても、長いミックスでは微調整が必要になる（Pirate）。
- **出典**:
  - https://www.digitaldjtips.com/learn-to-beatmatch/ — ずれが小節ごとに拡大すること、戻って逆方向に直すこと。
  - https://virtualdj.com/articles/how-to-beatmatch-by-ear — ずれる方向でテンポの補正方向を決め、フェーダー＝長期／ジョグ＝短期と整理している。
  - https://en.wikipedia.org/wiki/Beatmatching — 速い・遅いの判断と補正方向（二次資料）。
  - https://pirate.com/en/blog/how-to-beatmatch/ — ずれ方の速さで調整幅を変える。BPMが同じでも微調整が要ることがある。
  - https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing — 20〜30秒は揃った状態を保つ。
- **確度**: 一致

---

## 3. フェーズ（ビートの位置）：テンポが合っていても位置がずれる／ナッジ・ジョグで直す

- **原理**: テンポが同じでも、ビートの位置がずれていれば合っていない。位置のずれ（フェーズ）はジョグホイール（ナッジ）で一瞬だけ速度を変えて直し、テンポの誤差はピッチフェーダーで直す。
- **なぜそうなるか**: テンポは「速さ」、フェーズは「ビートがどこに落ちるか」で別の量。ナッジは一瞬だけ再生を速める／遅らせることで位置だけを動かす。
- **具体的な数値や手順**:
  - Digital DJ Tips（Learn to Beatmatch）: ピッチベンドかジョグでBを少し前後にナッジして揃え、その後でピッチを近づける。「2段階、この順」とされている。
  - Digital DJ Tips（Rock The Dancefloor）: 最後にプラッターやジョグでナッジして位置を揃え、ピッチを微調整する。
  - VirtualDJ公式記事: ナッジは位置だけを直し、テンポは直さない。Bが先に行っていれば少し遅らせ、遅れていれば進める。
  - Pirate: ナッジは一瞬だけ速める、ドラッグは遅らせる。4分の1回転ほど動かして悪化したら逆方向へ。テンポが同じでビートだけずれているなら、ナッジとドラッグだけで合わせられる。
  - Mixcloud: 合わせ方には「ナッジ」と「フェーダーを操作する（ride）」の2つがあり、どちらも必要。ナッジはプラッターやジョグを押し引きして、ごく小さく速さを変えること。
  - Hercules: Bを一時的に速く／遅くしてAとビートを合わせる。難しいのはBがAより前か後かを聞き分けること。
  - Digital DJ Tips（How To Mix）: ナッジはキックが揃うように拡大／後退させる。波形のピークやTraktorのフェーズメーターで目視確認できる。
  - NI Traktorマニュアル: Tempo Syncではテンポだけがロックされ、フェーズはロックされないので、ピッチベンドでフェーズを調整できる。Beat Syncではフェーズがビートグリッドに固定される。
  - djay: 2曲を再生し、ミスアラインはこの段階では普通。デッキ2をナッジ（スクロールまたはジョグ）して波形で確認する。
- **例外・条件**:
  - ナッジを何度も要する（例: 4〜8小節ごとに複数回）ならテンポの設定が合っていない可能性がある（cursa.app のスニペットのみ。ページ本文は未取得のため参考扱い）。
  - Beat Sync中はフェーズがグリッドに固定されるので、ピッチベンドでフェーズは動かせない（NI）。
- **出典**:
  - https://www.digitaldjtips.com/learn-to-beatmatch/ — まずナッジで位置を直し、次にピッチ、の順。
  - https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/ — ナッジで位置を揃えたあと小さなピッチ調整。
  - https://virtualdj.com/articles/how-to-beatmatch-by-ear — ナッジは位置のみ、テンポは直らない。
  - https://pirate.com/en/blog/how-to-beatmatch/ — ナッジ／ドラッグの定義、4分の1回転の試し方。
  - https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/ — 「ナッジ」と「ride the fader」の使い分けを説明する。
  - https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing — フェーズ調整の考え方。
  - https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/ — 波形・フェーズメーターで揃いを確認する。
  - https://docs.native-instruments.com/online-guides/traktor-play-user-guide/en/beat-matching-and-sync — Tempo Sync と Beat Sync の違い（フェーズをロックするか）。
  - https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks — djayでの手動ビートマッチ手順。
- **確度**: 一致（多数）

---

## 4. 小節と「1拍目」（ダウンビート）：ビートだけでなく「数え」を合わせる

- **原理**: 拍が重なるだけでは不十分で、小節の1拍目同士、さらにフレーズの頭同士を合わせる。入ってくる曲は「1」から、鳴っている曲が「1」に来たときに始める。
- **なぜそうなるか**: ダンスミュージックは4拍＝1小節、さらに複数小節＝フレーズで作られ、新しい要素はフレーズの頭（1拍目）で入る。拍だけ揃って小節がずれると、キックは重なってもフレーズ構造が衝突する。
- **具体的な数値や手順**:
  - Digital DJ Tips（Part 1: Timing）: ダンスミュージックは4拍の小節（four to the floor）で並ぶ。「1」（ダウンビート）はヴァース、コーラス、ドロップなど、何かが起きる拍。数え方は4小節フレーズなら「1,2,3,4 / 2,2,3,4 / 3,2,3,4 / 4,2,3,4」（小節番号を頭に付ける）。拍だけ合わせて小節を合わせないと「ひどい音になる」と述べている。
  - Digital DJ Tips（Part 2）: 第3の要素はフレーズ合わせ。入ってくる曲をフレーズ頭の「1」で、鳴っている曲の「1」で始める。
  - Digital DJ Tips（Learn to Beatmatch）: Bのキューポイントを「小節の1拍目」かつフレーズの頭に置く。Aを先に鳴らし、その上にBをキューから重ねる。
  - Digital DJ Tips（How To Mix）: 4拍で1小節、セクションは通常8小節。入ってくる曲を、鳴っている曲の8小節セクションの頭に合わせる。
  - Native Instruments: 各曲の最初のビート（ダウンビート）にキューを置く。TraktorではBを8小節シーケンスの頭から始める手順。
  - Mixcloud: ほとんどの音楽は4/4で、4拍ブロックを基本とする。キュー側の曲の小節の1拍目を見つけ（最初に聞こえる拍とは限らない）、そこで待機し、鳴っている曲がダウンビートに来たら再生する。
  - Pirate: フレーズ／パターンの頭にキューを置く。各小節の1拍目が相手と合うこと。
  - Mixed In Key: ダンスミュージックは一般に32拍（＝8小節）のフレーズで作られ、各フレーズの頭で新しい要素が入る。ビートマッチングよりもフレーズマッチングの方が重要なスキルだと述べる。入ってくる曲は鳴っている曲のフレーズ頭から始めるのが基本。
  - フレーズの長さ（資料間で表現が違う→「資料間の食い違い」参照）: Mixed In Key は 32 または 64 拍（8 または 16 小節）、DJ TechTools は16または32拍、Digital DJ Tips は4または8小節。
  - 曲の頭にある「1」の拍の見つけ方: Pirateはキックを手掛かりに最初の4/4拍を探し、明確な4/4がないイントロは飛ばす。
  - Mixed In Key の波形の説明: 波形は音が大きい部分に打楽器が含まれ、聞こえる前にビートが来るのが見える。
- **例外・条件**:
  - ヒップホップやポップは8または16拍と短いフレーズも多く、8または16拍前から重ねる、イントロをループする、といった扱いも紹介されている（Mixed In Key）。
  - 3/4拍子の曲は、テンポを25%下げると4/4のフレーズに収まる、という例がある（Digital DJ Tips）。
  - ライブ録音のロックなどは拍子が違うことが多い（Digital DJ Tips）。
- **出典**:
  - https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-1-timing/ — 小節・ダウンビート・フレーズの数え方と、小節を合わせない場合の問題。
  - https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/ — 「1」で入れる。
  - https://www.digitaldjtips.com/learn-to-beatmatch/ — キューは小節の1拍目、フレーズ頭。拍子が違う曲の例。
  - https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/ — 8小節セクションの頭に合わせる。
  - https://blog.native-instruments.com/beatmatching/ — 最初のビート（ダウンビート）にキュー、8小節の頭から。
  - https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/ — 最初に聞こえる拍が小節の1拍目とは限らない。
  - https://pirate.com/en/blog/how-to-beatmatch/ — フレーズ頭にキュー、キューは最初の明確な4/4拍を探す。
  - https://mixedinkey.com/?p=813 — 32拍フレーズ、フレーズマッチングの重要性、始め方。「Beyond Beatmatching」第5章に相当するページ。
  - https://mixedinkey.com/?p=800 — フレーズは32〜64拍（8〜16小節）、各フレーズは固有の要素で始まる。
  - https://djtechtools.com/amp/tag/phrase-mixing/ — フレーズを合わせるとは、両曲のフレーズの始まりと終わりを揃えること。
  - https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks — 小節の頭で再生する。
- **確度**: 一致（多数）。ただし「フレーズ1つの長さ」は資料で違う（食い違い欄を参照）。

---

## 5. ビートグリッドとは何か／シンクはそれをどう使うか

- **原理**: ビートグリッドは、DJソフトが波形上に置く「ここにビートがある」という目盛り。BPMの算出、シンク、クオンタイズ、ループやキューのビートへの吸着はすべてこれに依存する。
- **なぜそうなるか**: ソフトは曲の最初のビート位置とテンポを推定し、その格子を曲全体に敷く。シンクはこの格子同士を揃えることで動く。
- **具体的な数値や手順**:
  - Serato: ビートグリッドは波形上のビート位置を示す線。シンクを押すと、これらの線が揃うように合わされる。
  - Thomann: グリッドはバスドラムとスネア／クラップ付近に自動で置かれる。ソフトは最初の小節のレベルのピークからグリッドを見つけ、曲全体に複製する。BPMの算出と、位相を保ったシンクに使われる。
  - rekordbox マニュアル: Beat Sync をオンにすると、再生中の曲のBPMとビート位置が、マスターに設定したデッキに自動で合う。使う前に、ビートグリッド情報を得るため曲を解析しておく必要がある。
  - NI Traktor マニュアル: ビートグリッドはグリッドマーカーの集合で、各マーカーが次のマーカーまでのテンポを定める。シンク、クオンタイズされたビートジャンプ、ホットキューやループのスナップに必要。Tempo Sync はテンポのみ、Beat Sync はテンポとフェーズ（グリッドに対して）を固定する。
  - NI（ビートグリッド入門）: Traktorは解析時に鋭い立ち上がり（トランジェント）から最初のビートを見つけ、4/4を仮定してグリッドマーカーを置く。
  - djay: BPMのみのシンクはテンポだけ合わせ、ビート位置は手動のまま。BPM＆ビートのシンクはビートグリッドも揃える。揃える単位は1拍または4拍（小節）に設定できる。
  - Algoriddim は、シンクは「BPMの数字そのもの」よりも音楽的に合うことに重きを置くと述べる（かなり違うテンポの場合）。
- **例外・条件**: グリッドが間違っていればシンクも間違う（→原理6）。Beat Syncのフェーズはグリッドに固定され、実際の拍には固定されない（NI）。
- **出典**:
  - https://support.serato.com/hc/en-us/articles/202856014-Beatgrids-in-Serato-DJ — グリッドの定義と、シンクがグリッドに頼ること。
  - https://www.thomannmusic.com/blog/learn/how-to-edit-beatgrids-manually-and-why-you-should-do-it/ — グリッドの置かれ方（バスドラム、スネア）とBPM算出・シンクへの利用。
  - https://manualslib.com/manual/1135837/Pioneer-Rekordbox.html?page=168 — rekordbox の Beat Sync（解析が前提）。Pioneer 公式マニュアル。
  - https://docs.native-instruments.com/online-guides/traktor-play-user-guide/en/beat-matching-and-sync — グリッドマーカーの定義、Beat Sync / Tempo Sync の違い。
  - https://blog.native-instruments.com/a-beginners-guide-to-beatgridding-with-traktor/ — Traktorの解析がどうグリッドを置くか。
  - https://help.algoriddim.com/topic/using-djay/how-does-sync-work — djayの Beat Sync と BPM-only の違い。
- **確度**: 一致

---

## 6. ビートグリッドが外れるとき（ライブドラム、テンポ変化、倍／半テンポ、ダウンビートの誤り）

- **原理**: 自動解析のグリッドは、テンポが揺れる曲や構造が変わる曲で外れる。ソフトの「シンク」を信じ切らず、グリッドを確認し、必要なら修正するか、耳で合わせる。
- **なぜそうなるか**: 自動解析は1つの一定テンポと拍子を仮定して格子を敷くため、人が叩くドラムの揺れやテンポ変化には追随できない。
- **具体的な数値や手順**:
  - Thomann が挙げる典型的な失敗: ①テンポ／構造の変化（コピーしたグリッドが実際の拍とずれる）、②シャッフルのビートで倍テンポ／誤ったBPM（例: 130のところを97と表示）、③イントロやフィルの拍をダウンビートと誤認（全体がずれる）、④立ち上がりの柔らかいドラム、⑤わざと後ろにずらしたレイドバックのグルーヴ、⑥メトロノームなしのライブドラマー（テンポが揺れる）。
  - Serato: ライブドラム、クオンタイズされていない音楽、テンポ変化、は難しく、手動編集が要ることがある。グリッドの開始が最初のビートでなければ、グリッドを消して最初のビートに置き直す。テンポ変化には Set で主要なトランジェントごとにマーカーを置く（Beat Warp Marker）。
  - NI（ビートグリッド入門）: グリッドの置き位置がずれる（クラップに置かれる、1拍ずれる）ならグリッドを動かす。倍／半テンポ（例: ダブステップの70／140）は BPM×2／÷2 ボタンで切り替え。テンポが曲中でゆらぐ場合は、DAW（Ableton Live、Bitwig、Logic）でクオンタイズして取り込み直す方法もある。グリッドの確認にはメトロノーム機能（グリッドに同期したクリック）を使う。
  - djay: ダウンビートが3拍目などに割り当てられることがある→グリッドをずらして Set。テンポが変わる曲はアンカーポイントで補正。倍／半のBPMは /2 と ×2 ボタンで直す。
  - Digital DJ Tips: ライブ録音のロックなどはテンポが揺れ、スイングし、拍子も違うことが多い。揺れるテンポの曲は Ableton Live などでテンポを一定に補正する方法がある（曲頭と曲末だけ補正してグルーヴを残す例も）。
  - VirtualDJ公式記事: グリッドが信用できないとき、シンクや視覚は誤解を招く。ライブドラムの曲はジョグで耳で合わせ、短いブレンドにする。
  - Mixcloud: 録音がライブだったり、ヴァイナルが歪んでいたりして、テンポが一定でない曲がある。アプリは正確に追えないことがあるので、耳に頼る。
  - rekordbox（Point Blank 動画の紹介ページ）: 変動テンポの曲は、Dynamic モードで再解析し、メトロノームで確認し、グリッドの間隔を手動で伸縮する。手間が大きく、費用対効果を判断する。DJの現場に出る前（USB/SDに書き出す前）に直すこと。
  - Thomann: すべて直すのが大変なら、実際にミックスする部分（イントロ、アウトロなど）だけ直す。
- **例外・条件**: djay は、テンポが変わる曲には「ダイナミック」グリッドを自動で使い、一定の曲には「ストレート」グリッドを使うと説明している（そのページ本文は取得できず、検索結果スニペットのみで確認）。
- **出典**:
  - https://www.thomannmusic.com/blog/learn/how-to-edit-beatgrids-manually-and-why-you-should-do-it/ — グリッドが外れる6つの典型パターンと修正の考え方。
  - https://support.serato.com/hc/en-us/articles/202856014-Beatgrids-in-Serato-DJ — ライブドラム等で外れる、Set でマーカーを置いてグリッドをテンポ変化に追随させる。
  - https://blog.native-instruments.com/a-beginners-guide-to-beatgridding-with-traktor/ — 倍／半テンポ、グリッド位置の誤り、ゆらぐテンポ。
  - https://help.algoriddim.com/user-manual/djay-ios/dj-tools/beatgrids-bpm-sync/beatgrid-editor — ダウンビートの誤り、アンカーポイント、倍／半の訂正。
  - https://www.digitaldjtips.com/learn-to-beatmatch/ — ライブ録音のテンポ揺れ。
  - https://virtualdj.com/articles/how-to-beatmatch-by-ear — グリッドが当てにならない曲は耳で合わせる。
  - https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/ — 一定でないテンポの曲は耳で。
  - https://rekordbox.com/en/connect/pointblank/dj-programmes/ — 変動テンポ曲のグリッド修正の流れ（ページは動画紹介）。
- **確度**: 一致（多数）。ただし「ライブドラムの曲を、実際にどう耳で合わせるか」の詳細な手順は、VirtualDJ・Mixcloud 以外では見つからなかった。

---

## 7. キーロック／マスターテンポ：なぜ速度を変えると音程が変わるのか

- **原理**: キーロック（マスターテンポ）なしで速度を変えると、音程（キー）も一緒に変わる。キーロックをオンにすると、テンポだけを変えて音程を保てる。ただし音質の劣化を伴う。
- **なぜそうなるか**: 再生速度を上げると音は高く、下げると低くなる（レコードの回転数を変えるのと同じ）。キーロックは、タイムストレッチ（波形を切り貼りして伸縮）で、速度を変えても音程が同じに聞こえるよう処理する。
- **具体的な数値や手順**:
  - Digital DJ Tips（キーロック入門）: 遅くすると音が低く、速くすると高く（「甲高く」）なる。テンポ約6%の変化で約1半音の変化。例: Cの曲を6%下げるとB。キーロックは約±6%以内、素材が単純なときに最も有効。処理のため音質が劣化し、元のテンポから遠いほど目立つ。ミックスの間キーロックを使い、曲が入ったらテンポを徐々に0%に戻してキーロックを切る、という使い方を提案。ハーモニックミキシングではキーロックが特に役立つが、BPMを近くしておけばキーロックなしでも6%則で対応できる。
  - DJ TechTools: 6%のテンポ変化は鍵盤1つ分（半音）と等しい。キーロックはタイムストレッチのアルゴリズムで、波形を切って伸ばしたり繰り返したりして拍の間を埋める。2014年のテストでは、古いマスターテンポは元のBPMから約±5%を超えるとガタつきやアーティファクトが目立った。Traktor Pro 2は約±30%まで持ちこたえた、Serato Pitch 'N Time（有料）が最も良かった、などの比較がある（古い版の評価）。
  - Pioneer公式（CDJ-2000NXS2）: Master Tempo ボタンをオンにすると、TEMPOスライダーで速度を変えても音程は変わらない。「音がデジタル処理されるため、音質が低下する」。設定は電源を切っても記憶される。
  - Crossfader（Key Lock記事）: Rekordbox／CDJではMT、Seratoは音符ボタン。キーロックなしでテンポを大きく押すと、音が不自然にずれる。Serato はおよそ8%のテンポ変化まで保持でき、それを超えると音質が落ち始めることがある、と述べる。
  - Digital DJ Tips（テンポ変更の記事）: キーロックは元のテンポから遠いと（場合によっては少しの差でも）音質が落ちるので耳で判断する。ミックス後は元のテンポに戻し、約1分以内にキーロックを切る。
  - Mixcloud: ピッチを変えるとキーも変わり、ハーモニックミックスが難しくなる。現代の機材ではキーを固定したままテンポを変えられる。
  - Wikipedia（二次資料）: 現代のソフトは、ピッチとテンポを別々に変えられる。マスターテンポ／キーアジャストは元の音程のままテンポを変える機能。
- **例外・条件**:
  - ヴァイナル＋タイムコード（DVS）では、CDJ側のMaster Tempoをオフにしてソフトのキーロックを使う（Crossfader）。
  - 音質劣化の限界値は資料・ソフトの版で違う（食い違い欄を参照）。
- **出典**:
  - https://www.digitaldjtips.com/keylocking-dj-beginners/ — 6%≒1半音、キーロックの推奨範囲と音質劣化。
  - https://djtechtools.com/2014/03/16/keylock-in-dj-softwares-compared-serato-dj-traktor-pro-virtual-dj/ — 6%と半音の関係、タイムストレッチによる仕組み、ソフト別の劣化の比較（2014年）。
  - https://docs.pioneerdj.com/Manuals/CDJ_2000NXS2_DRI1290A_manual/?Page=21 — Master Tempo の動作と「音質が低下する」という注記。
  - https://wearecrossfader.co.uk/blog/key-lock/ — 名称（MT／音符ボタン）、Serato約8%、DVSの注意。
  - https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/ — キーロックは音質が悪くなるので元のテンポに近い再生が望ましい。
  - https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/ — ピッチを変えるとキーが変わる。
  - https://en.wikipedia.org/wiki/Beatmatching — キーロックの存在（二次資料）。
- **確度**: 一致（「速度を変えると音程が変わる」「キーロックで保てる」「音質が劣化する」）。「6%≒半音」は Digital DJ Tips と DJ TechTools の2資料で一致。

---

## 8. テンポ変更の許容範囲（資料が挙げる％・BPMの目安）

- **原理**: 曲を元のテンポから大きく動かさない。資料が挙げる目安は概ね±数％（4〜6％）または数BPM。大きく動かすほど音程（キーロックなし）や音質（キーロックあり）に響く。
- **なぜそうなるか**: ピッチを動かすと音程が変わる（約6%で半音）。キーロックを使っても、動かす幅が大きいと音質が劣化する（→原理7）。
- **具体的な数値**（資料ごとに別の基準）:
  | 資料 | 目安 |
  |---|---|
  | Digital DJ Tips（Part 2） | テンポ合わせは約±4%以内。ハウスなら片側約5BPM |
  | Digital DJ Tips（テンポ変更の7つのコツ） | 上下5%以内（著者は4%を好む）。簡易版として上下5BPM（計10BPM幅）。100BPMなら95〜105 |
  | Point Blank（MusicRadar） | CDJをデフォルトの±10%ではなく±6%にして、より正確に合わせる |
  | Pirate | 2曲が±10BPM以上離れると片方が速すぎ／遅すぎに聞こえることがある（例外あり）。例として5BPM以内の曲選び |
  | djay（公式ヘルプ） | 初心者は同じ雰囲気で2〜5BPM以内から |
  | Digital DJ Tips（キーロック入門） | キーロックは約±6%以内で最も良好 |
  | Pioneer CDJ公式 | テンポスライダーの可動域は±6/±10/±16/WIDE。調整単位は±6で0.02%、±10と±16で0.05%、WIDEで0.5%。WIDEは±100%（−100%で停止）。電源投入時は±10% |
  | Mixcloud／Pirate | ヴァイナルのピッチフェーダーは通常±8 |
  - Wikipedia: 「まったく違うBPM」の曲を合わせると片方が速すぎ／遅すぎになる、とのみ書き、数値の上限は書いていない。
  - 可動域を狭くすると精度が上がる理由（Point Blank）: 「より正確なビートマッチングが可能」とだけ述べ、仕組みの説明はない。CDJのマニュアルでは狭い範囲ほど調整単位が細かい（±6で0.02%）。
- **例外・条件**: これらは目安で、ジャンルや曲、ミックスの長さによって変わる。「数値上の上限」を明言しない資料もある（Wikipedia、Digital DJ Tips のテンポ変更の記事）。
- **出典**:
  - https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/ — ±4%、ハウスで約5BPM。
  - https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/ — 5%（好みは4%）、5BPM、キーロックの限界。
  - https://musicradar.com/tuition/tech/using-cdjs-on-a-6-range-578220 — CDJを±6%で使うヒント（2013年、Point Blank）。
  - https://pirate.com/en/blog/how-to-beatmatch/ — ±10BPM、ヴァイナル±8%。
  - https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks — 2〜5BPM。
  - https://www.digitaldjtips.com/keylocking-dj-beginners/ — キーロックは±6%。
  - https://docs.pioneerdj.com/Manuals/CDJ_2000NXS2_DRI1290A_manual/?Page=21 — CDJの可動域と調整単位。
  - https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/ — ヴァイナルのピッチ幅。
- **確度**: 「数％〜数BPMの範囲に収める」という大枠は一致。具体的な数値は資料ごとに違う。

---

## 9. 倍テンポ／半テンポの関係（ハーフタイム／ダブルタイム）

- **原理**: BPMがちょうど2倍／半分の曲同士は、ビートが揃うので、テンポ差が大きくても自然に混ぜられる。ただし小節の数え方を換算する。
- **なぜそうなるか**: 片方の1拍がもう片方の2拍に対応するため、ビートが周期的に重なる。
- **具体的な数値や手順**:
  - Digital DJ Tips（ハーフ／ダブルタイム）: 例は120と60、70と140。ハーフタイムでは、遅い曲の1小節＝混ぜる先の曲の2小節（60BPMの1小節＝120BPMの2小節）。ダブルタイムでは、速い曲の2小節＝混ぜる先の1小節。フレーズの数え方を合わせる（60BPMの4小節と120BPMの8小節）。多くの場合なめらかに混ざるが保証ではない。
  - Digital DJ Tips（7つのコツ）: 155BPM以上なら、ちょうど半分のBPMの曲（156→78）にミックスするとビートが合う。ダブステップからヒップホップへの例。
  - Pirate: 80と160BPMのようにダブル／ハーフのテンポでビートマッチできる。ドラムンベースでよくある。
  - Pioneer DJ Blog: 複数のDJの実践例を紹介。A-Trakはハウスから遅いヒップホップへの移行にハーフタイムを使う。DJ RINAは110→55、120→60、130→65のように半分にする。DJ Viceは128BPMのハウスを64BPMのヒップホップへ。object blueは75BPMの曲を150BPMとして数える。rekordbox の「read at half tempo」を使うと、CDJでのハーフタイムミックスに便利。Ivy Lab: 速く聞こえるハーフタイム曲と遅く聞こえるダブルタイム曲なら、どちらの向きも楽。重いハーフタイム曲から速いダブルタイム曲への移行は耳障りになることがある。
  - Digital DJ Tips（テンポ変更の記事）: 156と78のような倍数ミックスは、ダンスフロアよりラウンジ、バー、ラジオ向き、という見方もある。
  - NI／djay（ビートグリッド）: 倍／半テンポの誤認識は ×2／÷2 ボタンで直す（原理6）。
- **例外・条件**: 「聞こえ方（遅く／速く感じるか）」で相性が変わる（Pioneer DJ Blog, Ivy Lab）。ダンスフロアに向くかは意見が分かれる（食い違い欄を参照）。
- **出典**:
  - https://www.digitaldjtips.com/how-to-mix-using-half-time-and-double-time-bpms/ — 小節の換算と手順。
  - https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/ — 155BPM以上での半分テンポ。
  - https://pirate.com/en/blog/how-to-beatmatch/ — 80と160の例。
  - https://blog.pioneerdj.com/?p=959 — 複数DJによるハーフ／ダブルタイムの実践と注意。
  - https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/ — 倍数ミックスは用途を選ぶという見方。
- **確度**: 一致（概念）。小節換算は Digital DJ Tips の1資料。

---

## 10. テンポが大きく離れた曲をどうつなぐか

- **原理**: 無理にピッチだけで合わせず、段階的に変える、中間で出会う、ループやブレイクで隠す、ビートミックスをやめてカットやドロップで切り替える、半分／倍テンポを使う、などの手がある。
- **具体的な数値や手順**:
  - 50%ルール（Digital DJ Tips）: 2曲の中間で合わせる。例: 120→126なら123で。各曲の変化が小さくなる。
  - 段階的変更（Digital DJ Tips）: 約30秒ごとに1BPMずつ、のように鳴っている曲を動かして、次の曲に近づける（例: 130→125）。
  - 高速のキーロック変更（Digital DJ Tips）: キーロックをオンにして約10秒で一気に動かし、コーラスが終わったあとに次の曲を合わせる。人は変化そのものに注意が向くのでばれにくい。
  - 変更を目立たせない（Digital DJ Tips）: 拍の頭ではなく、目立たない位置で小さく動かす。
  - パーカッションループ（Digital DJ Tips）: キーロックしたパーカッションループを合わせ、鳴っている曲の終わりでテンポを変えてから新しい曲を入れる。
  - ビートミックスをやめる（Digital DJ Tips）: フックやドロップで切り替える、アカペラを新しいテンポで置く、ビートレスのブレイクにカットする。
  - Pioneer DJ Blog: ループして遅くする、スライダーをゆっくり動かす、Master Tempoをオフにする、エコーで抜く、ホットキュー、編集、サンプリング。曲に内蔵されたテンポ切り替え（100→130など）の曲を集めておくDJもいる。ゆっくり変えれば気付かれにくい。
  - Digital DJ Tips（別記事）: 曲自体にテンポ変化があるものを使う、というやり方もある。
  - VirtualDJ（フォーラム投稿のスニペットのみ、未取得）は省略。
  - djayのシンクは、テンポが大きく違うときは数字よりも音楽的に合うことを優先する（djay公式）。
- **例外・条件**: 「テンポを大きく変える」のはDJの好みとジャンル次第で、定常のBPMで通すDJもいる（Digital DJ Tips）。
- **出典**:
  - https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/ — 50%ルール、段階変更、ビートミックスをやめる方法。
  - https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/ — 1BPM／30秒、キーロックを使った高速変更、パーカッションループ。
  - https://blog.pioneerdj.com/?p=959 — 複数DJの具体的手法。
  - https://help.algoriddim.com/topic/using-djay/how-does-sync-work — テンポが大きく違う場合のシンクの考え方。
- **確度**: 一致（方向性）。個々の手法は1資料のみのものが多い。

---

## 11. ビートが合っている音／合っていない音（フラム、ギャロップ、位相キャンセル）

- **原理**: 合っていると2つのキックが1つの太いキックに聞こえる。合っていないと、位置のずれの大きさに応じて、ギャロップ（別々の拍）、フラム（ba-boom）、フランジング、ビートの消失などが聞こえる。
- **なぜそうなるか**: 2つの波が同時にピークを持てば足し合わさる（同位相）。ずれていれば互いに打ち消したり強め合ったりする（位相キャンセル／重ね合わせ）。
- **具体的な数値や手順**:
  - Mixed In Key（2ページで同内容）: ビートマッチしていても、ドラムが数ミリ秒ずれると、1つのブームではなく ba-boom と聞こえる（フラム）。プロのDJなら数ミリ秒のずれでも気付く。位相が大きくずれると、ビートが別々にギャロップして聞こえる。ずれが小さいが完全ではないと、フランジング（ジェットのような音）やビートの消失（ドラムが急に消える）、あるビートだけ極端に大きくなる現象が起きる。対処は、Traktorなどのフェーズ調整ボタン、CDデッキのプラッターのナッジ。成功したら2つのビートの区別がつかなくなる。ミキサーのローEQを下げると位相の問題が和らぐと述べる。
  - VirtualDJ公式記事: フラム（2つの別々のキックが聞こえる）は、テンポがまだ遠いサイン。小さなずれはナッジで直せる。ずれが繰り返し広がるならテンポが間違い。ハイハットやクラップの方がキックよりずれを見つけやすい場合がある。
  - Digital DJ Tips（How To Mix）: テンポが合っていない状態は「タイミングのずれたビートの不協和音」と表現されている（ギャロップ、フラムという語は出てこない）。
  - NI: 同期が外れた状態は「トレインレック（列車事故）」と呼ばれ、Bを最初のビートに戻してやり直す。
  - Pirate: 揃っていれば「ガチャガチャした」音にならない。キックとハイハットを聴いて、どちらが前か後ろかを判断する。
  - Digital DJ Tips（Part 2）: ビートがずれると、ハウスの1小節に4拍ではなく8拍が聞こえる。
- **例外・条件**: 位相キャンセルは曲の音色（キックとベースの関係）に依存する（DJ TechTools フォーラムのスニペットのみ。本文は未取得のため参考扱い）。
- **出典**:
  - https://mixedinkey.com/?p=813 — ギャロップ、フラム、フランジング、ビートキャンセルの説明。
  - https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets — 上と同内容（フラム、位相、位相キャンセル）。
  - https://virtualdj.com/articles/how-to-beatmatch-by-ear — フラム＝テンポが遠い、広がるずれ＝テンポ誤り。
  - https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/ — テンポが違うと互いに引き離される。
  - https://blog.native-instruments.com/beatmatching/ — 「トレインレック」という用語。
  - https://pirate.com/en/blog/how-to-beatmatch/ — 揃っているときの音の説明。
  - https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/ — 8拍が聞こえるという説明。
- **確度**: フラム・ギャロップ・位相の説明は Mixed In Key の1つの書籍（2ページ）で詳しく、他の資料は部分的に重なる。「ギャロップ」という語は Mixed In Key のみ（開いたページでは）。

---

## 12. その他、この主題で資料が基本として扱っていること

- **まず耳で合わせる技術を学び、シンクは道具として使う**: Mixcloud はシンクの使用は普通で問題ないが手動のビートマッチも学ぶべきとする。Wikipedia（二次）は、現代の機材の多くにシンクがあり、手動のビートマッチはもう必須ではないと述べる。Digital DJ Tips は、シンクを使ってもキックを揃えるロックがあり、ナッジを繰り返す必要がない、とする。
- **曲選び**: NI は、ドラム主体のイントロ／アウトロを持つ曲の方が合わせやすいと述べる。Pirate は、キックが明確な4/4から始まる曲を選ぶ。Mixcloud は、イントロ／アウトロが短い曲やリズムのない部分が長い曲など、DJ向きでない音楽もあると述べる。
- **練習**: Digital DJ Tips は同じ曲2枚での練習を勧める。VirtualDJ は、ライブドラムや大きなテンポ変化のある曲は、基礎が身につくまで避けるよう勧める（15分の集中練習、30秒のブラインドマッチなど）。
- **ヘッドホンのモニター**: NI、Mixcloud は、鳴っている曲をスピーカーから、合わせる曲をヘッドホンで聞く構成を前提にする。
- **フェーダーを上げる前に確認**: Hercules は20〜30秒の同期維持を勧める。
- **出典**:
  - https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/
  - https://en.wikipedia.org/wiki/Beatmatching
  - https://www.digitaldjtips.com/5-tips-for-better-sync-mixing/ — **本文は開いていない（検索結果スニペットのみ）。** シンクがキックも揃える旨の記述はスニペット経由の参考情報。
  - https://blog.native-instruments.com/beatmatching/
  - https://pirate.com/en/blog/how-to-beatmatch/
  - https://virtualdj.com/articles/how-to-beatmatch-by-ear
  - https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing
- **確度**: 個別の項目は1〜2資料

---

# 資料間で食い違う点

1. **フレーズの長さ**
   - Mixed In Key（?p=813, ?p=800）: ダンスミュージックは32拍（8小節）、または32〜64拍（8〜16小節）のフレーズ。
   - Digital DJ Tips（Part 1）: 4小節または8小節のフレーズ。How To Mix では8小節のセクション。
   - DJ TechTools（phrase mixing）: 16または32拍、またはそれ以上。
   - VirtualDJ公式記事: 16または32の単位で数える（要約では拍か小節かが不明確）。
   → 「4/4で8小節（32拍）が最も一般的」という点で概ね重なるが、4小節（16拍）〜16小節まで幅がある。単位（拍か小節か）の取り違えに注意。
2. **フラムの原因の説明**
   - Mixed In Key: ビートマッチ済みでも、ドラムが数ミリ秒ずれるとフラムが起きる（フェーズの問題）。
   - VirtualDJ公式記事: フラムが聞こえるのは「テンポがまだ遠い」サイン、とも書く。小さなずれはナッジで直せる、とも書く。
   → フラムを位置（フェーズ）の小さなずれと見るか、テンポ誤差の兆候と見るかで強調点が違う。ずれが時間とともに広がるかどうか（広がるならテンポ、広がらないならフェーズ）が判別の手掛かり、という点は VirtualDJ の記述と、Digital DJ Tips の「小節ごとに拡大」の記述で整合する。
3. **許容テンポ幅**: ±4%（DDT Part 2）、5%（好みは4%）／±5BPM（DDT 7 Tips）、±6%（Point Blank、キーロックの目安）、±10BPM（Pirate）、2〜5BPM（djay）。基準が％かBPMか、初心者向けか一般かでも違う。
4. **キーロックの音質限界**: 古いマスターテンポは約±5%超でアーティファクト、Traktor Pro 2は約±30%まで（DJ TechTools 2014）。Seratoは約8%（Crossfader）。Digital DJ Tipsは約±6%。ソフトや版が違い、直接比較できない。
5. **キーロックの仕組みの表現**: Digital DJ Tips（キーロック入門）は「コンピューター上でオーディオをその場でリサンプルする」と説明、DJ TechTools は「タイムストレッチのアルゴリズムで波形を切り貼りする」と説明。（どちらも要約経由。技術的な厳密さは未検証。）
6. **倍／半テンポミックスの適性**: Digital DJ Tips（ハーフ／ダブルタイム記事）は「ワオ」効果のある移行として勧める。同サイトのテンポ変更の記事は、ダンスフロアよりラウンジ・バー・ラジオ向きとも述べる。Pioneer DJ Blog の Ivy Lab は、曲の聞こえ方次第（重い→速いは耳障り）と述べる。
7. **手動 vs シンク**: MasterClass（スニペットのみ）はシンクを信頼できないと考えるDJもいると述べ、Mixcloud はシンクの使用を問題ないとする。立場の違いであり事実の食い違いではない。

---

# 探したが、出典が見つからなかったこと

- **「ダブルサッド（double thud）」という語**の説明: Digital DJ Tips の How To Mix のページ本文には出てこなかった（検索スニペットに DJ TechTools フォーラムの投稿で言及があるのみ。本文は未取得）。
- **「ギャロップ」という語**: 開いたページでは Mixed In Key 以外に確認できなかった（cursa.app にスニペット上の言及があるが本文は未取得）。
- **ピッチフェーダーの±％と1％あたりのBPM変化（計算）**: DJ TechTools フォーラムの投稿で「130BPMの1%は1.3BPM」という記述がスニペットに見えたが、本文は開いていない。公式・教育資料では未確認。
- **Mixed In Key「Beyond Beatmatching」に、ピッチフェーダーによるテンポ合わせやドリフトの説明**: 開いたページ（?p=813）には、ピッチの扱いの記述はない、と明記されていた。書籍の主題はハーモニックミキシングとフレーズ・位相。
- **Serato公式のキーロック／ピッチ範囲の専用ページ**: 開いていない。Serato の「Getting the Tracks in Time」には、キーロックありでもなしでも様々な速度で再生できると書かれているのみ。
- **AlphaTheta／Pioneer DJ 公式ブログの、ビートグリッドとシンクの解説記事**: 検索では見つからず（公式マニュアルと、倍／半テンポのブログ記事のみ使用）。
- **Point Blank Music School 自身のサイトの記事**: 検索では見つからず。代わりに、MusicRadar に転載された Point Blank の講師のヒント、rekordbox.com の Point Blank 紹介ページを使った。
- **Crossfader の「Every DJ needs this one skill…」ページ**: 開いたが、ビートマッチの手順の記述はなかった（コースの宣伝ページ）。検索スニペットでは、ナッジで前に動かしたらピッチを上げる／後ろに動かしたら下げる、という趣旨の記述が見えたが、本文は確認できていない。
- **フェーズ（位相）の許容誤差の具体的な数値（ミリ秒）**: Mixed In Key が「数ミリ秒でも聞こえる」と述べるのみ。
- **ドリフトの原因（BPM表示の丸め誤差など）の資料**: 見つからず。Pirate が「BPMが一致していても微調整が要ることがある」と述べるのみ。
- **djay の「beatgrids」ページ（Mac版）**: 開いたが本文が取得できず（メタデータのみ）。ダイナミック／ストレートグリッドの説明はスニペットでのみ確認。
- **Mixcloud の記事にある、ずれた音の聞こえ方の描写**: 記述なし。

---

# 実際に開いた URL の一覧（WebFetch で内容を取得できたもの）

1. https://www.digitaldjtips.com/learn-to-beatmatch/
2. https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/
3. https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-1-timing/
4. https://www.digitaldjtips.com/keylocking-dj-beginners/
5. https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/
6. https://www.digitaldjtips.com/how-to-mix-using-half-time-and-double-time-bpms/
7. https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/
8. https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/
9. https://blog.native-instruments.com/beatmatching/
10. https://blog.native-instruments.com/a-beginners-guide-to-beatgridding-with-traktor/
11. https://docs.native-instruments.com/online-guides/traktor-play-user-guide/en/beat-matching-and-sync
12. https://support.serato.com/hc/en-us/articles/235191007-Getting-the-Tracks-in-Time
13. https://support.serato.com/hc/en-us/articles/202856014-Beatgrids-in-Serato-DJ
14. https://www.thomannmusic.com/blog/learn/how-to-edit-beatgrids-manually-and-why-you-should-do-it/（thomann.de の同URLからのリダイレクト先）
15. https://mixedinkey.com/?p=800（Beyond Beatmatching 第4章）
16. https://mixedinkey.com/?p=813（Beyond Beatmatching 第5章）
17. https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
18. https://pirate.com/en/blog/how-to-beatmatch/
19. https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing
20. https://musicradar.com/tuition/tech/using-cdjs-on-a-6-range-578220
21. https://djtechtools.com/2014/03/16/keylock-in-dj-softwares-compared-serato-dj-traktor-pro-virtual-dj/
22. https://djtechtools.com/amp/tag/phrase-mixing/
23. https://virtualdj.com/articles/how-to-beatmatch-by-ear
24. https://en.wikipedia.org/wiki/Beatmatching
25. https://blog.pioneerdj.com/?p=959
26. https://help.algoriddim.com/topic/using-djay/how-does-sync-work
27. https://help.algoriddim.com/user-manual/djay-ios/dj-tools/beatgrids-bpm-sync/beatgrid-editor
28. https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks
29. https://wearecrossfader.co.uk/blog/key-lock/
30. https://rekordbox.com/en/connect/pointblank/dj-programmes/
31. https://docs.pioneerdj.com/Manuals/CDJ_2000NXS2_DRI1290A_manual/?Page=21
32. https://manualslib.com/manual/1135837/Pioneer-Rekordbox.html?page=168（rekordbox の公式マニュアルの転載）
33. https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/（blog.mixcloud.com の旧URLからのリダイレクト先）
34. https://www.mixcloud.com/blog/tag/technology/（記事URLを知るためだけに開いた）

## 開いたが有用な内容がなかった／本文が取れなかったURL
- https://wearecrossfader.co.uk/?p=11282 — コース宣伝のみで手順の記述なし。
- https://help.algoriddim.com/user-manual/djay-pro-mac/dj-tools/beatgrids-bpm-sync/beatgrids — メタデータのみ。
- https://mixedinkey.com/Book/Visualize-The-Structure-Of-Dance-Music — 許可リスト外で取得できず（代わりに ?p=800 を使用）。
- https://blog.mixcloud.com/2023/10/02/a-guide-to-beatmatching/ — リダイレクトのみ（実体は33番で取得）。
