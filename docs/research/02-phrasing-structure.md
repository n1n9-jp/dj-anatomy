# 02 フレーズ感とトラック構造（調査レポート）

調査日: 2026-12-19／担当: リサーチSubAgent（リポジトリ編集なし）

## 0. この報告の読み方・注意

- すべて、このセッションで WebSearch → WebFetch により**実際に開いて内容を得たページ**だけを根拠にしている。記憶からの補完はしていない。
- 重要な注意: WebFetch は「ページ本文そのもの」ではなく、小型モデルによる要約・抽出を返す。しかも多くが「stored copy（保存コピー）」で、取得日が実際のページと異なる。したがって以下の「資料が言っていること」は**要約経由**である。数字を最終稿に載せる前に、決定的なものは原ページで再確認するのが望ましい。
- 検索結果のスニペットだけで、ページを開いていないものは根拠にしていない。必要な場合のみ「（スニペットのみ・未確認）」と明記して区別した。
- 「単位」に注意。資料によって「count / 拍」と「bar / 小節」が混在している。1小節=4拍（4/4）なので、8小節=32拍、16小節=64拍。本文では資料が書いた単位をそのまま残し、換算は「（換算）」と書いた。
- 直接引用は1資料につき最大1つ、15語未満に抑えた。

---

## A. 階層と数え方

### A1. 拍（beat）→小節（bar）→フレーズ（phrase）の階層で数える

**原理**: 4/4のダンス音楽では、4拍が1小節、複数小節が1フレーズ、フレーズが集まってセクション（イントロ・ドロップ等）になる。DJは拍ではなく**フレーズ単位**で数える。

**なぜそうなるか**
- キックが1拍ごとに鳴る四つ打ちが基本で、「1・2・3・4」を数えると4拍の小節が聞こえてくる（Digital DJ Tips『Rock The Dancefloor』）。
- フレーズは文、拍は単語にたとえられる（Mixed In Key）。フレーズごとに新しい要素（シンバルのクラッシュ、メロディの開始など）が入る。
- 研究論文系の説明では、「セクションの境界は必ずダウンビートに一致し、セグメントはフレーズの整数倍で区切られるので、フレーズの途中から始まることはない」とされる（Vande Veire & De Bie の自動DJシステムを解説した個人ブログ lenvdv.github.io）。

**具体的な数値・手順**
- 1小節 = 4拍（Mixed In Key／DJ.Studio／Digital DJ Tips／djclass ほか）。
- 小節の1拍目が「ワン（the One / downbeat）」。ヴァースやコーラスの開始、ドロップ、ボーカル登場、要素の追加・撤去はここで起きる（Digital DJ Tips『Rock The Dancefloor』）。
- 数え方の練習: 方眼紙の1マスを4小節または8小節として、曲を数えながらセクション名を書き込む（Digital DJ Tips『Rock The Dancefloor』）。

**例外・条件**
- 「4/4以外」の曲は別問題（今回の資料は4/4前提。Wikipediaの出典に他拍子の記事があるが未確認）。
- 経験を積むと意識して数えなくなり、変化が来るのを「感じる」ようになる（Mixed In Key／djkit）。

**出典**
- https://www.digitaldjtips.com/?p=2761580 — 『Rock The Dancefloor』の章。拍・小節・フレーズ・ダウンビートを定義し、「拍と拍は合わせたが小節を合わせない」と酷い音になる、と述べる。フレーズは「ほぼ必ず4か8小節」の塊と定義。
- https://mixedinkey.com/book/visualize-the-structure-of-dance-music — 4拍=1小節、フレーズ=自己完結した音楽の単位で通常32か64拍（8か16小節）、短いこともある、と書く。各フレーズはユニークな要素（シンバルのクラッシュやメロディの開始）で始まる、とも。
- https://djclass.net/learn/phrasing-and-song-structure — 4拍=1小節、「4小節=16拍」を1フレーズ、それが8小節（32拍）のセクションにまとまることが多い、と説明。
- https://lenvdv.github.io/2018-03-20-autodj — 拍→小節→フレーズ→セクションの階層と、境界はダウンビートに一致するという考え方を説明（ブログ。論文の解説）。
- https://www.djkit.com/blogs/news/djing-rule-of-32 — 1拍=キック1発、4拍=1小節、8小節=32拍。

**確度**: 複数資料で一致（拍・小節の関係）。フレーズの長さそのものは A2 の通り食い違いあり。

---

### A2. フレーズ長は「4/8/16/32」で資料によって揺れる。ダンス系は32拍（=8小節）が最頻の基準

**原理**: ダンスミュージックでは「32拍（8小節）ごとに何かが変わる」という「32の法則」が最も広く語られる。ただし資料により「8小節」「16小節」「32小節」まで幅がある。

**なぜそうなるか**: 制作側が、一定間隔（8または16小節ごと）で要素を足したり引いたりする習慣があるため。人の耳もその規則性を予期する（Attack Magazine: 聴き手は変化が来るのを感じ取り、DJもその規則性に頼る）。

**具体的な数値（資料ごとに併記）**
| 資料 | フレーズ/ブロックの長さ | 単位 |
|---|---|---|
| DJ TechTools 2014 | 16と32カウント。可聴の変化は32カウントごと | 拍(count) |
| DJ TechTools 2009 | 8・16・32カウント。大半は「32カウントの法則」 | 拍(count) |
| DJ TechTools（タグページ） | 16または32拍、またはそれ以上 | 拍 |
| Mixed In Key | ダンス曲は32拍のフレーズ。フレーズは32か64拍（8か16小節） | 拍 |
| djkit | 32拍 = 8小節（「32の法則」） | 拍・小節 |
| Native Instruments | 8〜16小節 | 小節 |
| DJ.Studio | 8または16小節（8小節=32拍）。ジャンルや曲で変わる | 小節 |
| AlphaTheta/Pioneer DJ ブログ | ハウスの主要な操作は8か16小節のフレーズに合わせる | 小節 |
| cursa.app | 8/16/32小節（32/64/128拍） | 小節 |
| Digital DJ Tips（本） | 4または8小節 | 小節 |
| Digital DJ Tips（5つのトランジション記事） | 8小節 | 小節 |
| djclass | 4小節（16拍）が1フレーズ、8小節（32拍）にまとまる | 小節 |
| Attack Magazine | 8または16小節のパターン（厳密な規則ではない） | 小節 |
| Wikipedia「Phrasing (DJ)」 | 取得できた保存コピーは「16小節のフレーズ」と記述（検索スニペットは「8〜16小節」） | 小節 |

**ジャンル差**
- ハウス／テクノ系: 32拍（8小節）の変化、あるいは8〜16小節（上表）。
- ヒップホップ／ポップ: ダンス系より短いフレーズ。イントロは8または16「カウント」程度（Mixed In Key／DJ TechTools 2009）。DJ.Studioも「ヒップホップはハウスやテクノより短いフレーズ」と記す。
- ヒップホップの曲構造そのもの（DJ向け資料ではない）: ヴァースは16小節が標準、フック8小節、イントロ・アウトロ4〜8小節（audio.com）。
- ドラムンベース: 資料で数値が取れたのは「トランジションは8か16小節の決然としたもの」（Pioneer DJブログ）のみ。フレーズ長そのもの（DnB特有の小節数）は**取れなかった**（B1参照）。
- djkit は、32の法則が最もよく合うのはハウス・テクノ・トランス・ドラムンベース・EDMで、ヒップホップ、オープンフォーマット、古いディスコではそこまで厳密でなく、数えるより音楽的な手がかりに頼る、と言う。
- 制作側（ADSR Sounds の記事の検索スニペット、未開封）には「16小節」を規範とする記述もあるが、未確認。

**例外・条件**
- Attack Magazine の曲分解では、24小節などの「規則外」もある（Jamie xx「Girl」で8小節の回転が3・11・19小節目にずれる、Caribou で24小節…、いずれも検索スニペット。ページ本文は未確認）。**規則から外れる曲がある、という点のみ**ここに記す（Attack「Da Funk」は取得でき「主に8小節単位のターンアラウンド、例外は4小節」と確認）。

**出典**
- https://djtechtools.com/2014/11/16/how-to-dj-101-why-you-must-understand-phrasing/ — 西洋音楽は16・32カウントのフレーズで、可聴変化は32カウントごと。Traktorの「Bars Per Phase」を8にすると8小節（32拍）ごとにフレーズ番号が進む。
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/ — 8・16・32カウントを「リズム構造」と呼び、大半は32カウント則。ヒップホップ/ポップは8か16カウントのイントロが多い。
- https://djtechtools.com/amp/tag/phrase-mixing/ — フレーズは16または32拍、あるいはそれ以上と書く。
- https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets — ダンス曲は32拍フレーズ。ヒップホップ/ポップは8拍か16拍のイントロで短い。
- https://www.djkit.com/blogs/news/djing-rule-of-32 — 32拍=8小節、32拍の終わりで要素の追加・撤去・ブレイクダウン/ドロップが起きる。
- https://www.native-instruments.com/blogs/blog/phrase-mixing — フレーズを「一般に8〜16小節の短いセクション」と定義（長短あり）。
- https://dj.studio/blog/phrasing-dj-mixing — 8または16小節。ヒップホップはハウス・テクノより短いフレーズ。
- https://blog.pioneerdj.com/?p=6295 — ハウスでは新曲の導入・ベースEQスワップ・FXのピークを8か16小節のフレーズに合わせる。DnBのトランジションは8か16小節。
- https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one — クラブ音楽は8/16/32小節。8小節=小さな変化（パーカッション追加やフィル）、16小節=ブロック、32小節=長いビルド等の目安表。
- https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/ — フレーズは普通4か8小節。
- https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/ — 拍は小節に、小節は8小節のフレーズに。「フレーズの終わりごとに何かが変わる」。
- https://djclass.net/learn/phrasing-and-song-structure — 上記の4小節＝1フレーズ説。
- https://www.attackmagazine.com/technique/tutorials/4-ways-to-break-out-of-the-loop/ — ダンス音楽の多くは8か16小節のまとまりで繰り返す（厳密な規則ではない）。
- https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/ — 「Da Funk」は主に8小節ターンアラウンド。例外として4小節の区間があり、キックとベースが抜ける。
- https://en.wikipedia.org/wiki/Phrasing_(DJ) — 二次的な照合。保存コピーでは16小節のフレーズと記述。
- https://audio.com/blog/rap-song-structure — ラップ曲の構造（ヴァース16小節が標準など）。DJ向けではなく制作解説。

**資料間の食い違い**
1. 「フレーズ」の定義がそもそも違う: djclass は4小節（16拍）、Digital DJ Tips（本）は4か8小節、Mixed In Key は8か16小節（32か64拍）、DJ TechTools は16か32カウント（拍）。
2. Native Instruments は8〜16小節で32小節に言及なし。Pioneerブログも8/16小節のみ（32小節の言及なし）。cursa は32小節まで含む。
3. 単位の混乱: 「8か16のイントロ」を Mixed In Key／DJ TechTools 2009 は拍/カウント（=2か4小節）と読めるが、DJ.Studioは16小節、Digital DJ Tipsの「クリーンイントロ」は最低8小節。同じ「8・16」という数字が、拍と小節で別物として使われている。

**確度**: 「4拍=1小節」「8小節=32拍で何かが変わる」は複数資料で一致。フレーズ長の厳密な定義とジャンル別の小節数は資料間で不一致（上記）。ドラムンベース固有のフレーズ長は見つからなかった。

---

## B. トラックの構造

### B1. クラブ向けトラックは「少数の機能的セクション」の連なり。名前は資料で揺れるが役割はほぼ共通

**原理**: ダンストラックは「イントロ → （ブレイクダウン → ビルドアップ → ドロップ）を1〜2回 → アウトロ」という、エネルギーの上げ下げの型でできている。ポップのヴァース/コーラス構造とは別系統の名前も使われる。

**セクションと役割（資料ごと）**

Digital DJ Tips（14セクション）— 曲作り由来の名前と、フロアのエネルギー由来の名前の2系統:
- 曲作り由来: イントロ（リズム・ムードを設定）／ヴァース／プリコーラス（緊張を高める、省略可）／コーラス（緊張の解放）／ポストコーラス／ブリッジ（対比する新素材）／インストゥルメンタル／アウトロ（要素を徐々に引いて終える。ポップ曲はアウトロがないことが多く、抜けにくい）。
- エネルギー由来: ブレイク（流れを止めて対比）／グルーヴ／ブレイクダウン（主要素を取り除き、戻すため）／ビルドアップ（クライマックスへ向けて緊張を上げ続ける）／ドロップ（大きな解放。ビルドアップやブレイクの後に来る）／トリム（曲の外側の端切れ）。
- 対応関係: プリコーラスとビルドアップはどちらも緊張を高める。コーラスとドロップはどちらも解放。ブリッジとブレイクはどちらも大きな回帰の前の対比。

構造の例（順序）
- Attack Magazine（ダンス）: イントロ → ブレイクダウン1 → ドロップ1 → ブレイクダウン2 → ドロップ2 → クールダウン → アウトロ。ポップは イントロ→ヴァース1→コーラス1→ヴァース2→コーラス2→ソロ→ヴァース3→コーラス3→アウトロ。キックから始め、8か16小節ごとに新しい要素を足していき、最初のブレイクダウンでパーカッションが抜け、ドロップで全部戻り、最後はイントロを逆再生するように要素を引いて終わる。
- Berklee Online（DJ向けリミックス構造）: ミックスイン（16小節）→メインビート（主要ドラム）→メロディ→ビルド（8〜16小節のクレッシェンド）→ブレイクダウン（メインビートの休止）→メロディ＋ハーモニー→ビルド（8〜16小節）→メインビート→ミックスアウト（16小節）。
- Cymatics（制作）: イントロ16小節→ブレイクダウン8小節→ビルドアップ8小節→ドロップ（8小節ループが出発点）。ダブステップ/トラップではドロップが32小節目（140BPMで約55秒、ページ記載。※32小節目の頭は計算上約53秒でページの数字は概数）。
- DJ.Studio（1ブログの目安・「固定ではない」と明記）: イントロ16、ヴァース16、ビルドアップ4〜8、コーラス/最初のドロップ16、ブレイクダウン8〜16、ヴァース2 16、ビルドアップ2 4〜8、コーラス2/ドロップ2 16、ブリッジ16、ブレイクダウン2 8〜16、ビルドアップ 4〜8、最終コーラス/ドロップ16、アウトロ16。
- Mixed In Key（本）: イントロ（通常16拍の倍数、32拍ごとに新しい楽器が入ることが多い。ビルドアップなど可聴の合図で終わる）→ヴァース→コーラス→ブレイクダウン（コーラス終わりから次へ移るところ。ダンス曲では通常ここでパーカッションが抜ける）→ヴァース2→コーラス2→ブリッジ（主にポップ、任意）→コーラス3→アウトロ（フェードするか、単純なビートまで崩れる。通常イントロと同じ長さ）。
- MusicRadar（クラブ版）: ビート・イントロ（通常16小節以上のドラム/パーカッション。メロディのフックが徐々にフェードイン）／ブレイクダウン（最も基本的な要素に戻り、ドラムが完全に抜けることも多い）／ビルドアップ（フィルが倍速になり、ライザー、上昇する／明るくなるシンセ）／ドロップ（ポップのコーラス相当。低音の効いたグルーヴとシンセのフックが一気に入る）／ビート・アウトロ（DJが抜けるための長い簡素なグルーヴ）。
- ドラムンベース（論文の図の説明文、検索スニペットのみ・未開封）: イントロ→ビルドアップ→ドロップ（メイン、ポップのコーラス相当）→ブリッジ/ブレイクダウン→2回目のビルドアップ/ドロップ/メイン→アウトロ。同じ構成を lenvdv ブログ（開封済み）も記述。

**Rekordboxのフレーズ解析（機械が付けるラベル）**
- 種類: Intro（導入）／Up（ビルドアップ）／Down（ブレイクダウン）／Chorus（盛り上がる区間）／Bridge（間奏）／Verse（他に当てはまらない区間）／Outro（終わり）。Fill-in は、IntroとUpとChorusの終わり（最大4拍）に検出される即興的な変化（The Disc DJ Store blog、manuals.plus のAlphaTheta版ガイド）。
- 解析はrekordbox 5.1.0以降で、パフォーマンスモードでのみ動き、フレーズの位置は編集・結合・削除できる（The Disc DJ Store blog）。再解析すると手動編集は失われる（manuals.plus）。
- 食い違い: manuals.plus のHTMLページ（アイコンが表示されず要約）では「Build-up／Breakdown／Up／Interlude／Chorus／Ending」と、The Disc DJ Store と名称・対応が異なって読める。The Disc DJ Store の定義は、manuals.plus が配布するPDF側のスニペット（"an uplifting phrase" など）とも一致するため、Up=ビルドアップ／Down=ブレイクダウンの対応が公式に近いと判断した。ただし**公式の rekordbox.com マニュアルそのものは開けていない**。
- ムード（High/Mid/Low）でラベル種が変わることを書いたPioneerフォーラム投稿（スニペットのみ・未確認）がある。公式資料では確認できなかった。

**例外・条件**
- Digital DJ Tips の記事には、ヒップホップなどジャンルを横断する曲があるため、ジャンルでなく「そのセクションが何の役割をするか」で判定する、という趣旨の記述が検索スニペットにあった（スニペットのみ・ページ本文では未確認）。
- Mixed In Key系の Captain Plugins wiki は、ブレイクダウンを必要としない曲もあり、グルーヴや質感の変化だけで進める曲もある、と述べる。

**出典**
- https://www.digitaldjtips.com/song-sections-every-dj-should-know/ — 14のセクションと、緊張/解放の対応関係。
- https://www.attackmagazine.com/technique/tutorials/4-ways-to-break-out-of-the-loop/ — ダンスとポップのセクション順の比較。
- https://online.berklee.edu/takenote/remix-song-structure/ — ミックスイン16小節〜ミックスアウト16小節のDJ向けリミックス構造。
- https://cymatics.fm/blogs/production/edm-song-structure — イントロ16・ブレイクダウン8・ビルドアップ8、ダブステップは32小節目にドロップ。
- https://dj.studio/blog/phrasing-dj-mixing — セクション別の典型小節数の一覧（固定ではないと注記）。
- https://mixedinkey.com/book/visualize-the-structure-of-dance-music — 各セクションの説明と拍数、アウトロはイントロと同程度の長さ。
- https://musicradar.com/news/song-arrangement-template-explained — クラブ版アレンジ（ビート・イントロ16小節以上、ブレイクダウン、ビルドアップ、ドロップ、ビート・アウトロ）。
- https://samplefocus.com/blog/edm-song-structure-an-essential-guide/ — EDM各セクションの役割（小節数の指定はなし、4/8/16/32小節単位で作ると変化は8か16小節ごと）。
- https://lenvdv.github.io/2018-03-20-autodj — ドラムンベースのセクション（イントロ、ビルドアップ、ドロップ、メイン、ブリッジ/ブレイクダウン、アウトロ）。
- https://thediscdjstore.com/blog/phrase-analysis.html — rekordboxのフレーズ種類の定義。
- https://manuals.plus/rekordbox/alphatheta-phrase-analysis-manual — フレーズ編集ガイド。Fill-inの定義。

**確度**: セクション名と基本役割は複数資料で一致。小節数の「典型値」は資料ごとに異なり、固定値としては扱えない（DJ.Studio自身が「固定でない」と注記）。

---

### B2. キックとベースが抜ける位置（ブレイクダウン／ビルドアップ）

**原理**: ブレイクダウンでは通常ドラム（特にキック）が抜けて緊張を作り、ドロップで全要素が戻る。ベースも抜く場合が多いが、曲によって残すことがある。イントロ/アウトロはドラム主体で、ベースが入るのは少し後。

**なぜそうなるか**: 抜いてから戻すことで、戻る瞬間のインパクトを作る（Mixed In Key系の Captain Plugins wiki: 対比は「引き算」で作る、ベースをミュートする・パーカッションを外す等／Attackのブレイクダウン解説）。

**具体的な内容**
- Mixed In Key: ダンス曲のブレイクダウンは通常パーカッションを落とす。ブレイクダウンにはパーカッションがない、とも書く。
- Cymatics: ブレイクダウンでドラムが抜け、期待を作る。
- Samplefocus: ブレイクダウンではドラムが完全に消えるか、ベースが抜ける。ビルドアップはスネアロールやライザー、ベースの除去、フィルターを開く等。
- Attack Magazine（ブレイクダウン解説）:
  - Hayden James「Good Life」: ブレイクダウンはおよそ50秒・24小節（8小節×3）。キック・ベース・クラップが抜け、スナップが2・4拍に入る。ドロップ前に全部が消えてピアノだけになる。
  - HI-LO「Kronos」（テクノ）: ブレイクダウン32小節。キックとハイハットが抜け、クラップだけ残る。ベースはラインを保ったまま低域をカット。ビルドでは全ての低域をカットするフィルター/EQスイープ。
  - つまり「キックは抜けるがベースの音程は残る」ケースもある。
- Attack Magazine「Da Funk」: 「ベースと重ねたキックが抜ける4小節の区間」「キックとベースがミュートされるブレイク（109小節目ほか）」。ブレイク時は「insistence」というパッドが隙間を埋める。8小節の回転が基本で、その例外が4小節。
- Digital DJ Tips『Rock The Dancefloor』: ハウス・テクノ・トランス・モダンディスコでは、トラックはドラムで始まり、ベースライン、それから他の要素が加わる。終わりは要素を引いていき、1〜2フレーズ分ドラム（と場合によりベース）だけが残る。
- MusicRadar: ドロップは低音の効いたグルーヴで一気に入る。

**例外・条件**: 上記のとおり「キックもベースも抜ける」曲と「ベースは残す」曲がある（Attack）。ジャンル別（ハウス/テクノ/DnB/ヒップホップ）の一般則としてまとめた資料は見つからなかった。

**出典**
- https://mixedinkey.com/book/visualize-the-structure-of-dance-music
- https://cymatics.fm/blogs/production/edm-song-structure
- https://samplefocus.com/blog/edm-song-structure-an-essential-guide/
- https://www.attackmagazine.com/?p=124541 — ブレイクダウン解説（Good Life、Kronos）。
- https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/
- https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
- https://musicradar.com/news/song-arrangement-template-explained

**確度**: 「ブレイクダウンでパーカッション/キックが抜ける」は複数資料で一致。「ベースも必ず抜ける」とは言えない（例外あり）。ビルドアップ中の低域の扱いは1〜2資料のみ。

---

### B3. DJフレンドリーなイントロ/アウトロは「ミックスのために長く、薄く」作られている。ラジオエディットはそれを削る

**原理**: クラブ向けの曲（エクステンデッド/クラブミックス）は、前後の曲とビートを合わせて重ねるための長い・ドラム主体のイントロとアウトロを持つ。ラジオエディットは尺を詰めるため、まさにその部分を短くする。

**なぜそうなるか**
- イントロ/アウトロは要素が少ないので、重ねても競合しにくい（djclass）。メロディやハーモニーがほぼないので、キーを気にせず混ぜられる（Berklee）。
- 8小節区切りで長さが揃っていると、DJが曲の構造を合わせやすい（Berklee）。
- イントロは期待感を作り、アウトロは曲を収め、DJにきれいなミックスアウト点を与える（Mixed In Key）。
- ポップは短いイントロがラジオ向きでDJ向きでない、アウトロがない曲も多い（Digital DJ Tips）。

**具体的な数値**
- 典型的なDJイントロ/アウトロ: 32小節（DJ TechTools 2017の言及）、16または32小節（mixgraph）、16小節（Berklee／DJ.Studioの目安表）、ビート・イントロは16小節以上（MusicRadar）、16拍の倍数でイントロとアウトロは同程度の長さ（Mixed In Key）。
- ハウス: 「ドラム主体で、DJ向けのイントロ/アウトロ」（Pioneer DJブログ）。
- ヒップホップ/R&B: DJ向けのイントロ/アウトロはない（Pioneer DJブログ）。
- ポップに足す「クリーン/ダーティ・イントロ」: DJが使えるビート主体のイントロが無い曲に足した版。最低8小節（Digital DJ Tips）。16小節版を出すプールもある。
- ラジオエディット: 約3分（Digital DJ Tips）、MusicRadarは「クラブの5〜10分の原曲を3〜4分に」「主にイントロとアウトロを短くし、中盤を普通の曲構造に再構成」と述べる。mixgraphは、通常4分未満でイントロ/アウトロを削る、と書く。
- ショートエディットは約2.5〜3分弱、スーパーショートエディットは約1.5〜2分強（Digital DJ Tips）。
- mixgraph の実測（同サイトのカタログ、2026年8月）: エクステンデッドとラジオエディット両方がある63作品で、エクステンデッドが全て長く、中央値で48秒長い（128BPMで25.6小節）。両端に均等に割れば各約16小節。ただし両端の内訳は測っていない。
- （換算）128BPMで32小節=128拍=1分。

**例外・条件**
- 長ければ良いわけではない。ミックスインとアウトの長さは別に決まる（D2参照）。
- 長いエクステンデッドでもミックス可能なイントロ/アウトロを持たない場合がある（promobile.org.uk の記述、スニペットのみ・未開封）。
- イントロ/アウトロが短い曲は、ループで延長する（C4、D3参照）。

**出典**
- https://mixedinkey.com/book/visualize-the-structure-of-dance-music — イントロ/アウトロの目的、16拍の倍数、同じ長さ。
- https://online.berklee.edu/takenote/remix-song-structure/ — ミックスイン/アウト16小節、和声要素が少ないのでキーを気にしなくてよい、8小節セクションで合わせやすい。
- https://djclass.net/learn/phrasing-and-song-structure — イントロ/アウトロは要素が少なく自然なミックス帯域。
- https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/ — 「典型的な32小節のイントロとアウトロ」があり、ない曲は難しい。ポップ/ヒップホップは短く、昔から「DJ Intro」版が作られてきた。
- https://www.digitaldjtips.com/?p=2484001 — ラジオエディット、ショート/スーパーショート、クリーン/ダーティ・イントロの定義と「最低8小節」。
- https://www.mixgraph.io/glossary/intro — DJイントロは16か32小節、実測データ。
- https://musicradar.com/news/song-arrangement-template-explained — ラジオ向けにクラブ曲を3〜4分に切る方法。
- https://www.digitaldjtips.com/song-sections-every-dj-should-know/ — ポップのイントロは短く、アウトロがない曲も多い。
- https://blog.pioneerdj.com/?p=6295 — ハウス（DJ向け）とヒップホップ（なし）の比較。
- https://samplefocus.com/blog/edm-song-structure-an-essential-guide/ — クラブ曲はストリーミング版より長いイントロ/アウトロを持つことが多い。

**資料間の食い違い**
- 典型長: 32小節（DJ TechTools 2017）／16か32小節（mixgraph）／16小節（Berklee、MusicRadar、DJ.Studio）／最低8小節（Digital DJ Tipsのクリーンイントロ）。→「何小節が標準か」は用途と資料で異なる。16が最も多い。
- Mixed In Key（本）は「ヒップホップ/ポップのイントロは8拍か16拍」と書き、Digital DJ Tipsの「最低8小節」と単位が違う（拍 vs 小節）。

**確度**: 「クラブ曲は長く薄いイントロ/アウトロを持ち、ラジオ版は削る」は複数資料で一致。「標準は何小節」は資料間で不一致。

---

## C. フレーズ合わせ

### C1. 入ってくる曲は、再生中の曲の「フレーズ頭」で始める

**原理**: 新しい曲は、出ていく曲のフレーズ境界（ワン）に、新しい曲のフレーズ頭を一致させて入れる。拍と小節が合っていても、フレーズが合っていなければ音楽的な構造が噛み合わない。

**なぜそうなるか**: 曲の要素の追加・撤去は境界で起こるので、境界を揃えれば2曲の変化が同時に起き、ミックスが「長い1曲のように」聞こえる（virtualdj.comのフォーラム投稿、スニペットのみ。ここでは根拠にしない）。出ていく曲のブレイクダウンの間に、入る曲がイントロでビルドしていくのが理想（Crossfader）。

**具体的な手順（資料ごと）**
1. 出ていく曲の「引き継ぎ点」（新曲が主役になる点）をフレーズ境界で決める。新曲を1フレーズ手前（16小節フレーズなら16小節前）から、境界の頭で再生する（cursa）。
2. 新曲のキューを、入れたい場所のフレーズ頭に置く（Native Instruments）。
3. 出ていく曲が出点のキューに来たらデッキBを再生。ビートマッチ/シンクした上で、いくつかのフレーズの組み合わせを試す（Native Instruments）。
4. 例: 出ていく曲の残りが32拍でコーラスが来るなら、新曲を32拍のイントロの頭から始める。2つの構成が一緒に展開する（VirtualDJ記事）。
5. DJ TechTools 2009: 新曲を出ていく曲のフレーズ頭から始め、32カウントのフレーズを2曲で合わせる。
6. ドラムだけのイントロを重ねる場合、最初の曲のフレーズ終わりが、2曲目の最初の主要要素（シンセ、ボーカル、ベース）の登場と重なるよう時間を合わせる（DJ TechTools タグページ）。
7. 「ワンから始める」: 新曲を、小節の1拍目でかつ、きれいなフレーズの頭に置く。2拍目や小節の途中は避ける（cursa）。
8. 同じ種類同士を合わせる（ヴァースとヴァース、コーラスとコーラス）。コーラスの上にヴァースを重ねるとジャリジャリする（DJ.Studio）。ただし例として、出ていく曲のヴァースを新曲のコーラスに流れ込ませる、という逆の例も同記事に併記されている。

**例外・条件**
- フレーズ頭が必ずしも曲のセクション頭とは限らない（フォーラムの質問で、8小節のフレーズが16小節のヴァースの途中から始まりうる、という指摘、スニペットのみ）。
- ジャンルによってはもっとゆるい（オープンフォーマット、ヒップホップ）。djkit参照。
- 「規則に従うだけだと一晩中同じ手に終わる」という経験則（DJ TechTools フォーラム、スニペットのみ）。

**出典**
- https://www.native-instruments.com/blogs/blog/phrase-mixing — キュー設定とフレーズシンクの手順。
- https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one — ワンから始め、1フレーズ前から入れる手順、+1/-1小節のメモ。
- https://virtualdj.com/articles/how-to-set-cue-points — 32拍のイントロの頭にキューを置く例。
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/ — 整列ルール、32カウント合わせ。
- https://djtechtools.com/amp/tag/phrase-mixing/ — ドラムだけのイントロを重ねる時のタイミング。
- https://dj.studio/blog/phrasing-dj-mixing — 先にビートマッチ、フレーズ頭にキュー、同種同士を合わせる。
- https://wearecrossfader.co.uk/blog/free-beginner-dj-tutorial/ — フレーズを重ね、一方がアウトロでブレイクダウンする間にもう一方がイントロでビルドする（動画の紹介文、本文は動画内）。
- https://en.wikipedia.org/wiki/Phrasing_(DJ) — 二次照合。新曲を現行曲のフレーズ境界で始めれば足りることが多い、ブレイク同士を重ねられる。

**確度**: 複数資料で一致。

---

### C2. フレーズがずれると何が起きるか

**原理**: テンポが合っていても、フレーズがずれると構造がぶつかって「ちぐはぐ」に聞こえる。

**具体的な症状（資料ごと）**
- 拍だけ合わせて小節を合わせない: 「酷い音」になる。タイミングが正しくなければビートミックスは意味がない（Digital DJ Tips『Rock The Dancefloor』）。
- 曲の途中から入れる: メロディがぶつかり、ドロップが外れたタイミングで来て、エネルギーが平坦か不自然になる（djkit）。
- ボーカルがビルドの途中から始まる、ベースラインが相手のブレイクダウン中に入る（cursa）。
- コーラスの頭にイントロを置くと、ボーカルが二重になる（DJ TechTools 2009）。
- ベースラインの衝突（入る曲のベースが、出る曲のベースが消える前に来る。キーが合わないと特に悪い）、ベースラインの隙間（出る曲のベースが終わり、入る曲がまだドラムだけで、1フレーズ以上ドラムだけが2つ重なる＝退屈）、泥っぽさ（キックとベースが2つ長く重なる）、メロディの重なり、フレーズ途中の開始（Digital DJ Tips『Rock The Dancefloor』）。
- 一般に: 乱れた/ごちゃごちゃした移行、リード楽器やボーカルの競合、セットの雰囲気の崩れ（DJ.Studio）。
- 録音して聴くと、1拍や1小節ずれているのがよく分かる（djclass）。
- フレーズだけでなく位相（phase）の問題もある: 拍がずれると、フランジング、ビートの打ち消し、拍が突然2倍に大きくなる等が起きる（Mixed In Key）。これはフレーズではなく拍レベルの話。
- フレーズ合わせを無視した場合のエネルギー面: ミックスが「ぎこちなく無理に聞こえる」、聴き手がグルーヴを失う、エネルギーが急に落ちる/跳ねる（Mixed In Key）。

**出典**
- https://www.digitaldjtips.com/?p=2761580
- https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
- https://www.djkit.com/blogs/news/djing-rule-of-32
- https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/
- https://dj.studio/blog/phrasing-dj-mixing
- https://djclass.net/learn/phrasing-and-song-structure
- https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets

**確度**: 複数資料で一致（「ずれると不自然」）。具体的な症状は資料ごとに別の側面を述べている。

---

### C3. フレーズ境界の見つけ方（数える・音の合図・波形・ソフトの解析）

**原理**: 境界の見つけ方は「強いワンから8/16小節数え、そこで新しい要素が来るか確かめる」、「合図の音を聞く」、「波形で見る」、「ソフトの解析を使うが過信しない」。

**具体的な手順**
- 数える（cursa）: 強いワン（キック＋クラッシュなど）を見つけて小節を数える→8か16を数え終えた時に新しい要素が来るか確認→もう8/16小節数えて次の境界で変化が起きるか確認→ドロップや想定外の変化があれば数え直す。
- djkit: 最初のキックから32拍を8ずつ（8・16・24・32）数え、32で変化を予期し、変化の直前〜その上でミックス。
- 音の合図: 新しい楽器の登場、ドラムのフィル、クラッシュ（DJ TechTools 2014/2009）。スネアロール、ライザー、シンバルのクラッシュ（djclass）。各フレーズはユニークな要素（クラッシュ、メロディの開始）で始まる（Mixed In Key）。
- 波形: ブレイクダウンとビルドアップが波形で見える（DJ TechTools 2014）。背の高い部分は音が大きくドラムがある、狭い部分は静か、拍は聞こえる前に見える（Mixed In Key）。
- ソフトの表示: Traktorのデッキヘッダーに「フレーズ・小節・拍」を出せる。「Bars Per Phase」を8にすると32拍ごとにフレーズ番号が進み、それが可聴の変化と一致するかで構造を確認できる（DJ TechTools 2014）。
- 解析: rekordboxのフレーズ解析（B1）。DJ.Studioはrekordboxの解析を読み込んでフレーズマーカーをタイムラインに出す、という手順を紹介（Settings > Analysis でPhraseにチェック）。
- 注意: ソフトのフレーズマーカーを鵜呑みにしない。グリッドがずれていたりノートPCが落ちたら、耳とフレーズの知識が必要（djkit）。VirtualDJの記事も、ライブドラムや古い録音ではグリッドが完璧でないので耳を信じるよう勧める。
- 練習: 方眼紙に曲を書き出す（Digital DJ Tips『Rock The Dancefloor』）、数えるのは「補助輪」（djkit）。

**出典**
- https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one
- https://www.djkit.com/blogs/news/djing-rule-of-32
- https://djtechtools.com/2014/11/16/how-to-dj-101-why-you-must-understand-phrasing/
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/
- https://djclass.net/learn/phrasing-and-song-structure
- https://mixedinkey.com/book/visualize-the-structure-of-dance-music
- https://dj.studio/blog/phrasing-dj-mixing
- https://virtualdj.com/articles/how-to-set-cue-points
- https://thediscdjstore.com/blog/phrase-analysis.html

**確度**: 数える／音の合図／波形は複数資料で一致。ソフト解析の精度については上記2資料の注意書きのみ（1〜2資料）。

---

### C4. 事前にキューを打つ。ビートジャンプとループで位置とタイミングを調整する

**原理**: ミックスの前に、イントロ・ブレイクダウン・ドロップ・アウトロの頭にキュー（ホットキュー/メモリーキュー）を置いておけば、フレーズ頭を瞬時に呼べる。ビートジャンプは小節数分だけ前後に飛ぶ道具。短いイントロ/アウトロはループで延ばせる。

**具体的な内容**
- Native Instruments: ミックスしそうなフレーズの頭（と終わり）にキューを置く。出点の例: アウトロの頭、最初のコーラス/ドロップの終わり。
- VirtualDJ: キューは小節のダウンビート（ワン）に正確に置く。遅れると「雑に」聞こえる。6点レイアウト（最初のミックス可能な拍／最初のヴァースかメイングルーヴ／最初のコーラスかドロップ／ブレイクダウン／最後のコーラスか最後のドロップ／アウトロの頭）。ドロップの8か16拍前にキューを置き、ビルドをループして盛り上げ、ドロップで解放、という使い方も。
- Pioneer DJブログ（テックハウスの項）: ホットキューとビートジャンプでブレイクダウンまで素早く行く／延ばす。
- ループ: 4〜16拍のドラム/パーカッションをループして仮のアウトロ/イントロを作る（DJ TechTools 2017）。8/16カウントのイントロをループで延ばして混ぜる余地を作る（DJ TechTools 2009、Mixed In Key）。Digital DJ Poolは、ボーカルのないきれいな4か8拍をループし、本番前に試す、一般的なループ長は1・2・4・8・16・32拍、例として4小節のイントロを16小節のミックス区間に延ばす。DJ.Studioは1・2・4・8小節ループが「最も心地よい」。ループは四つ打ち（テクノ・ハウス）が最も簡単。
- ビートジャンプで遡る: DJ TechToolsフォーラム投稿に「ドロップの16小節前へビートジャンプしてキュー」とあるが、**ユーザー投稿のスニペットのみで未開封**。ここでは根拠にしない。

**出典**
- https://www.native-instruments.com/blogs/blog/phrase-mixing
- https://virtualdj.com/articles/how-to-set-cue-points
- https://blog.pioneerdj.com/?p=6295
- https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/
- https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/
- https://dj.studio/blog/basic-transition-techniques

**確度**: キュー設置とループ延長は複数資料で一致。ビートジャンプは Pioneer と VirtualDJ の言及のみで、使い方の詳細（ジャンプ幅の選び方など）は見つからなかった。

---

## D. ミックス位置・長さ・構造

### D1. ミックスイン/ミックスアウトの位置は「セクション境界のワン」。出る曲のコーラス/ピークを最後まで聞かせる

**原理**: 入れる位置も抜ける位置も、セクションの境目のワン（新セクションの1拍目）が基本。曲の「見せ場」を途中で切らない。

**具体的な内容**
- Digital DJ Tips: セクション頭のワンは、曲を始める/止めるのに最良の場所。コーラス前やボーカルの途中で抜けると、話の途中で遮るように聞こえる。ダンス曲は前半を後半で繰り返すので、ドロップの後で抜けることが多い。ポップの短い曲は最後まで流すことが多い。
- DJ TechTools 2009: 「コーラスを尊重する」。出る曲のコーラスから抜けて聴き手にご褒美を渡す。新曲のヴァースは、出る曲のコーラスが終わる時に始める。インストの場合は、新曲の大セクションを出る曲のピークの終わりに合わせる。イントロ/アウトロだけでミックスし続けるとエネルギーが落ちて退屈になる、という警告もある。
- Mixed In Key: コーラスから抜ける。新曲のヴァースは出る曲のコーラスが終わる/フェードする時に始める。
- Digital DJ Tips（14セクション）: コーラスの後で抜け、ブレイクダウンの上で入れ、ブレイクダウンまたはビルドアップの後でドロップする。
- Native Instruments: 出点の例はアウトロの頭、最初のコーラス/ドロップの終わり。コーラス終わりからヴァースへ「切る」と、フェードよりうまくいくことがある。ハウスのアウトロから最初のヴァースへはフェード。
- 抜け点のキー（5つの場所）: 終わりで、セクション境のワンで、エコー/リバーブの尾を使って、フェードで、ビートミックス（Digital DJ Tips）。

**出典**
- https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/
- https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
- https://www.digitaldjtips.com/song-sections-every-dj-should-know/
- https://www.native-instruments.com/blogs/blog/phrase-mixing

**食い違い**: 「イントロ/アウトロだけで混ぜ続けると退屈」（DJ TechTools 2009）と、「イントロをアウトロに重ねるのが最も基本的なトランジション」（Mixed In Key、Digital DJ Tips）。これは矛盾というより、基本形だが使い過ぎ注意、と読める。

**確度**: 複数資料で一致。

---

### D2. トランジションの長さは「1フレーズ（8〜16小節）が基本。ジャンルとセクション構造で伸び縮みする」

**原理**: 標準は1フレーズ分の重ね。長い混ぜは複数フレーズ（ハウス、トランス）、短い混ぜはカットや1〜2フレーズ（ヒップホップ、DnB、オープンフォーマット、テックハウス）。

**具体的な数値（資料ごと）**
- Digital DJ Pool: 初心者のブレンドは1フレーズで、普通は8・16・32小節。フェードは入る曲を8か16小節かけて上げ、次の8か16小節で出る曲を下げる。カットとスピンバックは1拍以内。長いハウスのブレンドは数フレーズ。
- Digital DJ Tips『Rock The Dancefloor』: シングルフレーズ・ビートミックスは、1フレーズ分の「助走」（ヘッドフォンで）の後、1フレーズ（4か8小節、時に16）重ねる。最小で1フレーズ。2フレーズに延ばすとキックとベースが重なり泥っぽくなる。ベースラインスワップのミックスはそれより長く、5分の曲で出る曲の残りが60〜90秒のあたりから始める。フェードは約10〜15秒かけて、8小節フレーズの終わりまでにほぼ終わる。
- Digital DJ Tips（5つのトランジション記事）: ベーススワップは「8小節のトランジションの4小節目」で入れ替える。
- Native Instruments（DJ transitions）: 単一フレーズのビートマッチは、アウトロの16か32小節前から新曲を始める。ヒップホップ、ドラムンベース、オープンフォーマット、アーバン系は短いミックスで「ワンに」カットで入れることが多い。テクノ・ハウスは滑らかなブレンドとエフェクト。
- Pioneer DJブログ: DnBは8か16小節の決然とした移行（長いミックスでなく）／テックハウスは長いブレンドでなく大胆なカット／トランスは長いブレンド、ドラムだけのイントロ/アウトロ、精密なEQ／ハウスはなめらかなブレンドから高速カットまで幅がある。
- cursa: 既定は1フレーズ（16小節フレーズなら16小節前から）。長いイントロは32小節以上（イントロの途中から始める）、アウトロが約8小節と短い時は2フレーズ前から。
- djclass: ミックスはフレーズ境界で始め、フレーズ境界で終える。長いハウスのブレンドは数フレーズ、速いオープンフォーマットは1フレーズでカット。
- DJ.Studio: 具体的な小節数は書かず、多くのDJは現行曲のフレーズが終わるのを待ってから移行を始める（好みの問題）。
- Mixed In Key: 出る曲の64拍アウトロに、入る曲の64拍イントロを重ねる例を出すが、全体で曲1つあたり約6分になり、聴き手が飽きる恐れがあると注意。
- Digital DJ Tips（どれだけ流すか）: 期待、エネルギー目標、聴衆の反応、曲構造、自分の退屈の5要因。ウォームアップは曲を長く、ピークタイムは「いいとこ取り」。

**例外・条件**
- Pioneer DJブログのDnB「8か16小節」は、Digital DJ Poolの「普通8・16・32小節」の範囲内。32小節まで言及するのはDigital DJ Pool/Native Instrumentsなどの一般論。
- 重ねる長さは、相手に低域がある区間の長さに依存する（ベースが入る前に抜ける、など。cursaの「ベース登場の約16小節前」目安）。

**出典**
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/
- https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
- https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/
- https://www.native-instruments.com/blogs/blog/dj-transitions
- https://blog.pioneerdj.com/?p=6295
- https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one
- https://djclass.net/learn/phrasing-and-song-structure
- https://dj.studio/blog/phrasing-dj-mixing
- https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
- https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/

**資料間の食い違い**
- 重ねの長さ: 「8か16小節」（Digital DJ Pool、Pioneer）、「1フレーズ＝4〜8（時に16）小節で2フレーズは泥っぽい」（Digital DJ Tips本）、「16か32小節前から」（Native Instruments）、「32小節以上」（cursa、長いイントロ）。これらは同じ数値を指さず、定義（どこから数えるか＝入れ始めか、両方鳴る長さか）が揃っていない。
- 具体的な「小節数の標準表」を1つにまとめた資料は見つからなかった。

**確度**: 「基本は1フレーズ、ジャンルで伸縮」は複数資料で一致。具体的な小節数は資料ごとに異なる。

---

### D3. 代表的なトランジションの構造

#### D3-1. イントロをアウトロに重ねる（intro over outro）
- 内容: 出る曲のアウトロ（ドラム主体）に、入る曲のイントロ（ドラム主体）を重ねる。最も基本的で、構造が最も噛み合う混ぜ方。
- 数値: Mixed In Key の例は64拍アウトロ＋64拍イントロ。NIはアウトロの16か32小節前から。Digital DJ Tipsは、ミックスはどちらもベースライン・ボーカル・メロディが来る前に終えるのが目安。ドラムだけの区間で重ねる。
- 注意: 「高強度から別の曲のイントロへ」は急にエネルギーが落ちるので避ける（Mixed In Key）。
- 出典: https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets ／ https://www.native-instruments.com/blogs/blog/dj-transitions ／ https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/ ／ https://dj.studio/blog/basic-transition-techniques（長いイントロ/アウトロがあれば、ハウスのようにクロスフェードがきれいにいく）
- 確度: 複数資料で一致。

#### D3-2. ブレイクダウンを使う（breakdown mixing）
- 内容: 出る曲のブレイクダウンの頭で新曲を入れて「エネルギーのリセット」をする（djkit）。または出る曲がブレイクダウンしている間に新曲がイントロでビルドする（Crossfader）。逆に、ブレイクダウンは覆わず、ビートで潰さない、メロディを残して聴き手に休ませる（Mixed In Key）。
- ルール（Mixed In Key）: ブレイクダウン同士を重ねない（チル向けの場なら可）、ブレイクダウンから相手の高強度部へ入るのは唐突、ブレイクダウンを最後まで聞かせてから次の曲の通常/高強度部へ。
- DJ.Studio（Anatomy記事）: ブレイクダウンの重なりは、リズムの推進力を落とすので意図的に使う。
- Pioneer（テックハウス）: 出る曲が「ペイロードを見せた後」にだけ新曲を入れる。
- 出典: https://www.djkit.com/blogs/news/djing-rule-of-32 ／ https://wearecrossfader.co.uk/blog/free-beginner-dj-tutorial/ ／ https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets ／ https://dj.studio/blog/anatomy-great-dj-mix-structure-energy-flow-transition-logic ／ https://blog.pioneerdj.com/?p=6295
- 食い違い: djkit（ブレイクダウン頭で入れる）と Mixed In Key（ブレイクダウンを覆わない／重ねない）は一見反対。djkitは「頭で入れる」、Mixed In Keyは「ブレイクダウン中にビートを被せない」ので、新曲を「ブレイクダウンの頭で入れるか、終わってから入れるか」の違いとして整理できるが、**どちらの資料もこの点を直接比較していない**。
- 確度: 複数資料で言及あり、ただし推奨が分かれる。

#### D3-3. ドロップを入れ替える／ダブルドロップ
- 内容: 「ドロップミキシング」は両曲のドロップを同じ32カウントの頭に合わせる（djkit）。ドラムンベースの代表技「ダブルドロップ」は2曲のドロップを同時に鳴らす（Pioneer）。自動DJの論文解説は移行を「ダブルドロップ（2つのドロップを揃える、高エネルギー）」「ローリング（片方のメインから他方のドロップ/メインへ）」「リラックス（アウトロ/ブレイクの低エネルギーからイントロへ）」の3種に分ける（lenvdv）。
- 注意: UKガレージではコーラスを重ねるのは「ほぼ禁じ手」（Pioneer）。
- 出典: https://www.djkit.com/blogs/news/djing-rule-of-32 ／ https://blog.pioneerdj.com/?p=6295 ／ https://lenvdv.github.io/2018-03-20-autodj
- 確度: 3資料で言及。ただしダブルドロップの小節数や手順の詳細は見つからなかった（DJ.Studioの基本トランジション記事にもダブルドロップは載っていなかった）。

#### D3-4. ワンでカットする（cut on the one）
- 内容: 出る曲を止めて新曲を、同じ瞬間にフレーズ頭のワンで始める。出る曲の「大きな要素が引かれていく終盤」のワンを選び、新曲のワンに合わせて待機しておく（Digital DJ Tips本）。
- ジャンル: ヒップホップ、ドラムンベース、オープンフォーマット、アーバン系が多用する（Native Instruments）。テックハウスは「クリーンで大胆なカット」（Pioneer）。Digital DJ Poolは、大きなBPM差や衝撃を出したい時に向く。
- 出典: https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/ ／ https://www.native-instruments.com/blogs/blog/dj-transitions ／ https://blog.pioneerdj.com/?p=6295 ／ https://digitaldjpool.com/blog/dj-transitions-for-beginners/ ／ https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/
- 確度: 複数資料で一致。

#### D3-5. ループでアウトロ/イントロを延ばす
- C4参照。DJ TechTools 2017（ループ、スナップ/クイックフェード、ロングブレンド、FXアウトの4手法）、Mixed In Key、DJ TechTools 2009、Digital DJ Pool、DJ.Studio（基本トランジション記事）。
- 出典: https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/ ほか C4 に同じ。
- 確度: 複数資料で一致。

#### D3-6. ベーススワップ（低域の入れ替え）
- 内容: 入る曲の低域EQを絞って重ね、フレーズ境界で入れ替える。キックとベースが2つ同時に鳴り続けるのを避ける。
- 数値: 「8小節のトランジションの4小節目」で入れ替える（Digital DJ Tips 5つの記事）。入れ替えは次のフレーズ変わり目（Digital DJ Pool）。djclassはフレーズ境界で完了させる。
- 出典: https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/ ／ https://digitaldjpool.com/blog/dj-transitions-for-beginners/ ／ https://djclass.net/learn/phrasing-and-song-structure ／ https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
- 確度: 複数資料で一致（小節数の具体値は1〜2資料）。

#### D3-7. フェード／エンドトゥエンド／止めて始める
- フェード: 出る曲のフェードの最後のダウンビートに、入る曲のフレーズ頭を合わせる（Digital DJ Tips本）。
- エンドトゥエンド: 曲が終わってから、次のフレーズの頭のワンで次を始める（Digital DJ Tips 5つの記事）。
- ストップ/スタート: 曲を止めて次を始める。入る曲の頭に目を引くフックが必要（同記事）。
- 出典: https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/ ／ https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
- 確度: 2資料（同一出版元）のみ。

---

### D4. エネルギーの流れの規則（Mixed In Key）— フレーズ構造と組み合わせて使う

- ダンス曲の線形パターン: イントロ > 通常強度 > 高強度 > ブレイクダウン > 高強度 > アウトロ。
- 高強度→別曲のイントロ、ブレイクダウン→ブレイクダウン（チル向け以外）、ブレイクダウン→相手の高強度部は避ける。ブレイクダウンを聞かせてから相手の通常/高強度へ。
- 出典: https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
- 確度: 1資料のみ（他の資料はエネルギー管理を別の形で述べる: DJ.Studio Anatomy記事のフェーズ分けなど）。

---

## E. 資料間の主要な食い違いまとめ

1. フレーズの定義（4小節／8小節／16小節／32拍／32小節）— A2参照。
2. 拍 vs 小節の単位が資料で違う（「8か16のイントロ」）— A2、B3参照。
3. DJイントロ/アウトロの標準長: 32小節（DJ TechTools 2017）／16か32（mixgraph）／16（Berklee ほか）／最低8（Digital DJ Tips）— B3参照。
4. rekordbox のフレーズ名の対応: manuals.plus のHTML要約と The Disc DJ Store で名称・対応が異なる — B1参照。
5. ブレイクダウンの扱い: 頭で入れる（djkit）／覆わない・重ねない（Mixed In Key）— D3-2参照。
6. イントロ/アウトロを重ねる手は「基本」（Mixed In Key／Digital DJ Tips）だが、DJ TechTools 2009は「だけでは退屈」と警告 — D1参照。
7. Wikipedia（二次資料）: 取得コピーは16小節、検索スニペットは8〜16小節。更新で変わった可能性があり、一次資料として使わない。
8. Captain Plugins wiki（Mixed In Key系）の記事: 検索結果のスニペットには「イントロ/ヴァース/コーラス…」の小節数表やディープハウス例（4004 – Fanta Club のセクション別小節数）が出ていたが、**WebFetchで開いた保存コピーにはそれらが無かった**（「8・16小節は目安」「ブレイクダウンの有無は曲による」程度）。ページの版が違う可能性があり、スニペット側の数値は根拠にしていない。

---

## F. 探したが、出典を得られなかったもの

- Point Blank Music School の DJ フレージング記事（検索で上位に出ず、開いていない）。
- Ableton の公式学習教材（Learning Music 等）での曲構造・フレーズ（検索で出ず、開いていない）。
- AlphaTheta/Pioneer DJ の公式 rekordbox マニュアル（rekordbox.com/en/download/#manual）そのもの。サードパーティ（manuals.plus、The Disc DJ Store）経由のみ。ムード別フレーズ種類は公式で確認できず。
- Crossfader の詳細なフレーズ解説（文章としては短い紹介のみ。中身は動画）。
- DJ TechTools 2019 の「フレーズ記事」（本文は動画のみ、本文での数値なし）。
- ドラムンベースのフレーズ長（小節数）と典型的なトランジション長: Pioneer ブログの「8か16小節」のみ。論文（Vande Veire & De Bie 2018）は Springer のページを開けなかった（link.springer.com は取得失敗、asmp-eurasipjournals.springeropen.com は許可リスト外で取得不可）。検索スニペットと解説ブログ（lenvdv）のみ。
- ヒップホップDJ向けのフレーズ長（DJの観点）: DJ向け資料ではイントロ8/16拍の記述のみ。ラップ曲構造（audio.com）は制作解説で、DJの混ぜ方の根拠にはならない。
- ポップ曲のフレーズ長の体系的な数値（DJ向け）。
- ダブルドロップの具体的な小節数・手順。
- ビートジャンプの具体的な使い方（ジャンプ幅の選び方、手順）。
- 「なぜ4/8/16/32なのか」の音楽理論的理由（DJTT 2009 の「脳がパターンを予期する」程度）。
- ビルドアップ中のベースの扱いを一般則として述べた資料（MusicRadar「8 classic recipes for a perfect drop」に「ビルドアップで一般的にベースを抜く」との記述がスニペットにあったが、ページは開いていない）。
- ジャンル別（ハウス/テクノ/ヒップホップ/ポップ/DnB）のトランジション長を一覧にした資料。

---

## G. 実際に開いて内容を得たURL（成功）

1. https://www.native-instruments.com/blogs/blog/phrase-mixing
2. https://djtechtools.com/2014/11/16/how-to-dj-101-why-you-must-understand-phrasing/
3. https://djtechtools.com/2019/11/11/dj-fundamentals-how-phrasing-can-make-or-break-a-dj-mix/ （開いたが本文は動画のみ。数値なし）
4. https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets
5. https://www.digitaldjtips.com/song-sections-every-dj-should-know/
6. https://mixedinkey.com/captain-plugins/wiki/how-to-arrange-a-dance-music-track/ （保存コピーが検索スニペットと不一致。E-8参照）
7. https://mixedinkey.com/book/visualize-the-structure-of-dance-music
8. https://musicradar.com/news/song-arrangement-template-explained
9. https://online.berklee.edu/takenote/remix-song-structure/
10. https://dj.studio/blog/phrasing-dj-mixing
11. https://manuals.plus/rekordbox/alphatheta-phrase-analysis-manual
12. https://www.djkit.com/blogs/news/djing-rule-of-32
13. https://blog.pioneerdj.com/?p=6295
14. https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/
15. https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/
16. https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/
17. https://djclass.net/learn/phrasing-and-song-structure
18. https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one
19. https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/
20. https://en.wikipedia.org/wiki/Phrasing_(DJ) （二次資料）
21. https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
22. https://cymatics.fm/blogs/production/edm-song-structure
23. https://samplefocus.com/blog/edm-song-structure-an-essential-guide/
24. https://www.attackmagazine.com/technique/tutorials/4-ways-to-break-out-of-the-loop/
25. https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/
26. https://www.digitaldjtips.com/?p=2484001
27. https://virtualdj.com/articles/how-to-set-cue-points
28. https://digitaldjpool.com/blog/dj-transitions-for-beginners/
29. https://www.native-instruments.com/blogs/blog/dj-transitions
30. https://lenvdv.github.io/2018-03-20-autodj
31. https://wearecrossfader.co.uk/blog/free-beginner-dj-tutorial/ （動画の紹介のみ）
32. https://dj.studio/blog/anatomy-great-dj-mix-structure-energy-flow-transition-logic
33. https://www.mixgraph.io/glossary/intro
34. https://www.attackmagazine.com/?p=124541
35. https://www.digitaldjtips.com/?p=2761580
36. https://thediscdjstore.com/blog/phrase-analysis.html
37. https://audio.com/blog/rap-song-structure
38. https://dj.studio/blog/basic-transition-techniques
39. https://djtechtools.com/amp/tag/phrase-mixing/

### 開けなかったURL
- https://asmp-eurasipjournals.springeropen.com/articles/10.1186/s13636-018-0134-8 — 許可リスト外のため取得されず。
- https://link.springer.com/article/10.1186/s13636-018-0134-8 — 取得失敗（client_error）。

### 検索結果のスニペットのみ見て、開いていないもの（根拠にしていない）
- forum.djtechtools.com の各スレッド（ユーザー投稿）、gearspace、Serato フォーラム、Pioneer コミュニティ投稿、VirtualDJ フォーラム、ADSR Sounds、MusicRadar（club track 10 tips／8 classic recipes）、Attack の Disclosure／Jamie xx／Caribou 分解、promobile.org.uk、Scribd の Track Structure 記事、zipdj、Digital DJ Tips のホットキュー記事ほか。

---
