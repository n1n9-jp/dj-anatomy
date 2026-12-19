# DJミキシングの原理 03：EQ・周波数帯・レベル・トランジションの仕組み

調査日：2026-12-19（UTC）／担当：リサーチサブエージェント（編集なし、調査のみ）

## 0. この報告書の読み方・方法の注意

- すべての記述は、このセッションで WebFetch により実際に開いたページ（末尾の「開いたURL一覧」）に基づく。記憶で補った箇所はない。
- **重要な限界**：WebFetch は「ページ全文」ではなく、小さなモデルが私のプロンプトに答える形で要約を返す。したがって以下は「ページ本文の要約を私が読んだもの」であり、細部（特に数値）は原ページで再確認する価値がある。検索結果のスニペットだけで開いていないページは根拠に使っていない（例外として、digitaldjpool のEQ記事の「ゲインはフラットなうちに合わせる」の1文だけは、開いた同ページの要約と検索スニペットの両方に出ていた）。
- 各原理の「確度」：**複数資料で一致** / **1資料のみ** / **見つからなかった**。
- 直接引用は1資料につき1つ・15語未満。それ以外は自分の言葉での言い換え。
- 略記：DDT＝Digital DJ Tips、DJTT＝DJ TechTools、NI＝Native Instruments。

---

## 1. 3バンドEQ：何がどの帯域にいるか

**原理**
DJミキサーのEQは通常「LOW（低域）／MID（中域）／HIGH（高域）」の3つのつまみで、LOWにはキックとベースライン、MIDにはボーカルとメロディ類、HIGHにはハイハットやシンバルが入る。

**なぜそうなるか（仕組み）**
- 音の要素ごとに主なエネルギーのある周波数帯が違うので、帯域単位で音量を操作すれば「要素単位」で出し入れできる、という発想。
- ただし帯域は重なる：キックは低域の「ドン」と高域の「カチッ」の両方を持ち、ボーカルは中域〜高域にまたがる。したがってMIDを下げると想定以上の要素が変わりうる（digitaldjpool）。
- ベースはほとんど高域に伸びないが、メロディ楽器は全帯域に広がる（DJTT 2012）。

**具体的な数値（資料ごとに異なる。→ 食い違い参照）**
- Pirate DJ：LOW 20–200Hz（ベース、一部のキック）／MID 200–5,000Hz（主にボーカル）／HIGH 5,000–20,000Hz（ハイハット、明るさ）。ミキサーにより異なるのでマニュアルを見よ、とも書く。
- DJ.Studio：LOW 20–200Hz（キック、サブベース、ベースライン）／MID 200–5,000Hz（ボーカル、シンセ、メロディ）／HIGH 5,000–20,000Hz（ハイハット、シンバル、クラップ）。
- digitaldjpool（Yamahaの区分を引用）：LOW 約20–250Hz／MID 約250Hz–4kHz／HIGH 4kHz超。「ミキサー仕様ではなく目安」と明記。
- MusicRadar：Hz値なし。LOW＝ベースラインとキック、HIGH＝ハイハット・クラップ・シンバル、MID＝ギター、鍵盤、リードシンセ、ブラス、ボーカル。
- 実機の仕様（クロスオーバー／中心周波数）：
  - Pioneer DJM-750：HI 13kHz／MID 1kHz／LOW 70Hz 中心、いずれも −26dB〜+6dB。
  - Allen & Heath Xone:24：HIGH 3.5kHz／MID 1.1kHz／LOW 500Hz（3バンド・アイソレーター、+6dBブースト、Total Kill）。
  - djay（Classic EQ）：3,300Hz／1,000Hz／264Hz、−24dB〜+6dB（フルキルなし）。djay（Isolator EQ）：低域は275Hz以下、中域275〜5000Hz、高域5000Hz以上。
- 4バンドのミキサーもあり、中域が低中域・高中域に分かれる（Pirate DJ、crossfader.co.ukも「4EQのミキサーもある」と記述）。

**例外・条件**
- 帯域の切れ目も効き方もミキサーごとに違う（digitaldjpool、Pirate DJ、上記の実機仕様の差）。
- DJTT 2012 は「バンドの幅はメーカー間でおおむね近いが、カット/ブーストの強さは違う」と述べ、Hz値は載せていない。

**出典**
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：LOW/MID/HIGHのHz範囲と代表的な要素を挙げ、実機によって異なると注意している。
- https://dj.studio/blog/dj-eqmixing ：3帯域のHz範囲と要素（キック〜ハイハット）を表で示す。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：Yamahaの区分を「目安」として示し、帯域が重なる点（キックの低域と高域など）を強調する。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：Hz値は出さず、各バンドに属する楽器を列挙する。
- https://docs.pioneerdj.com/Manuals/DJM_750_DRH1309_quickstart_manual/?Page=6 ：DJM-750のEQ仕様（13kHz／1kHz／70Hz、−26〜+6dB）を公式マニュアルとして記す。
- https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide ：Xone:24のチャンネルEQの中心周波数（3.5kHz／1.1kHz／500Hz）とブースト/キルの仕様。
- https://help.algoriddim.com/user-manual/djay-ios/settings/sound ：djayのClassicとIsolatorそれぞれのdB範囲とクロスオーバー周波数。
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ ：バンドは機種間でほぼ同じ幅、効きの強さが違うと述べ、Hz値は出さない。

**資料間の食い違い**
- LOWの上限：200Hz（Pirate DJ、DJ.Studio）／250Hz（digitaldjpool経由のYamaha）／実機のクロスオーバー中心は70Hz（DJM-750）、264Hz（djay Classic）、500Hz（Xone:24）。
- MIDとHIGHの境：5,000Hz（Pirate DJ、DJ.Studio）／4kHz（digitaldjpool）／実機の中心は3.3〜3.5kHz（djay、Xone:24）や13kHz（DJM-750のHI）。「中心周波数」と「帯域境界」は別物なので単純比較は不可。
- 結論：「LOW≒20〜200/250Hz、MID≒〜4/5kHz、HIGH＝それ以上」は目安で、実機の数値は機種依存。

**確度**：帯域に何が入るか＝複数資料で一致。Hz範囲＝資料間で数値が異なる（目安としては一致）。

---

## 2. 低域を2つ同時に鳴らすと悪く聞こえる理由と「ベースラインは同時に1本」ルール

**原理**
2本のベースライン（とキック）を同時に鳴らすと濁って（muddy）聞こえるので、どの瞬間も低域を担当するのは1曲だけにする。

**なぜそうなるか（資料が述べる仕組み）**
資料ごとに説明が違い、1つの定説にはなっていない。
1. **同じ帯域の取り合い／積み重なり**：digitaldjpool は、両曲が同じ低域にエネルギーを置くので、重なると「ぼやけた低音の塊」になり、どちらもいない瞬間は「穴」になると説明する。DJTT 2012（人間の聴覚）も、ベースは楽曲のエネルギーの多くを担うので、Aの低域をできるだけ削ってからBの低域を入れると言う。
2. **聴覚上の性質**：DJTT 2012 は、人間は同じ振幅でも高音を大きく感じ、低音は相対的に小さく感じる（だから低域は多くのエネルギーで補われている）と説明する。この記事では、それがベーススワップが効く理由の背景だとされる。
3. **位相の問題**：Mixed In Key の本は、低域EQのつまみはもともと位相の問題を補正するためのもので、片方のベースを抜くと遷移がなめらかになる（両方フルだとブーミーになる）と書く。ただしこの説明は短く、DJ文脈の詳しい解説ではない。
4. **（制作側の根拠）** Sound On Sound の「Mixing Bass」は、長波長の低域では2つのベースパートが位相の問題を起こしやすいので、低域の主役を1つ決め、他は約100Hz以上にハイパスする、と述べる。キックとベースがサブ100Hz付近を取り合い、ミックスバスのヘッドルームも食うとも述べる。iZotope の「マスキング」解説は、同じ帯域の音どうしがお互いを隠し合う聴覚現象と定義し、キックとベースは低域を取り合う典型例とする。**これらはDJ向けの資料ではなく、制作・ミキシング一般の資料。DJの2曲の重なりに当てはめるのは私の（本資料群からの）類推であり、資料がそう明言しているわけではない。**
5. **キーの衝突とは別問題**：MusicRadar は、同じキーでもクラブのシステムでは2本のベースは濁ると述べる。DJTT 2012 は、キーが違う曲同士でベースだけを入れ替えても、和声の衝突は残りうる（EQは和声衝突を消さない）と述べる。
6. DDT「Why Your DJ Mixes Sound Muddy」は、2本のベースが重なると、ビートが完全に合っていても濁ると言うだけで、周波数レベルの原因は説明していない。

**具体的な数値や手順**
- DDT：新曲のベースEQを最初から最小にして入れ、2フレーズ（8小節×2＝16小節）後に、次のフレーズ1拍目でベースを入れ替える（→ 3章）。
- MusicRadar：A曲のベースを削る際、ベースの成分が低中域にもあるなら、MIDも少し削ると助けになる場合がある。

**例外・条件（資料が挙げるもの）**
- **フルバンド・ミックス**：DJTT 2012 は、EQでレベルを整えたうえで主にフェーダーで混ぜ、EQスワップや全カットを避ける流儀（ハウスDJに多いと記述）を挙げている。
- **ブレイクダウン**：Violet Recording は、送り出し側の曲がブレイクダウンに入ってベースが自然に抜ける瞬間を、入れ替えの好機として挙げる。
- **イントロ／アウトロ重ね（EQ操作なし）**：NIの「single phrase beatmatch」は、A曲のアウトロとB曲のイントロを16または32小節重ね、EQ操作はしない。ベースの有無は資料に明記されていない。
- **ヒップホップ／ポップ／ロック／ファンク**：DDT は、長く重ねられるセクションが少なかったり、テンポ感が離れていたりするので、シンプルな方法で十分なことが多いと述べる。
- **EQ操作が不要なケース／できないこと**：digitaldjpool は、EQでは歌詞が2つ重なるのを綺麗にはできないし、ズレたキックを隠せないとも述べる。

**出典**
- https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/ ：2本のベースが同時に鳴ると、拍が合っていても濁ると述べるが、周波数上の理由は書いていない。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：低域の取り合いで「濁り」か「穴」になるので、低域の主役は一度に1曲だけにせよと説明する。
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ ：低音は小さく聞こえるが曲のエネルギーの多くを担うこと、EQでは和声衝突は消えないことを述べる。
- https://mixedinkey.com/?p=813 ：低域EQはもともと位相の問題の補正用で、片方のベースを抜くとなめらかになると、短く述べる。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：同じキーでも2本のベースは濁るので、B曲のベースが入る際にAの低域を削るよう勧める。
- https://www.soundonsound.com/techniques/mixing-bass ：（制作側）低域の複数ベースの位相問題、キックとの取り合い、ヘッドルーム消費を述べる。
- https://www.izotope.com/en/learn/what-is-frequency-masking ：（制作側）同じ帯域の音が互いを隠す「マスキング」の定義と、キックとベースの例。
- https://violetrecording.com/how-to-eq-mix-as-a-dj/ ：ブレイクダウンでベースが自然に抜ける瞬間が入れ替えの好機だと述べる。
- https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/ ：2つのキックと2つの低域が同時に鳴るのは悪化するだけと述べ、ヒップホップ等ではシンプルな手法が通用すると補足する。
- https://blog.native-instruments.com/dj-transitions/ ：single phrase beatmatch はEQ操作なしで、アウトロとイントロを重ねる方式として紹介される。

**資料間の食い違い**
- 原因の説明：聴覚上の濁り（digitaldjpool）／位相（Mixed In Key、Sound On Sound）／マスキング（iZotope）。DJ向け資料は主に「濁る」という経験則を述べ、物理的な機序を明確に説明するのはごく一部。
- DDT「muddy」記事は原因に触れず、DDTの別記事は「悪化する」とだけ述べる。

**確度**：「低域は同時に1本」＝複数資料で一致。濁りの機序（位相／マスキング／ヘッドルーム）＝資料により説明が割れ、DJ向けで定説的な説明は見つからなかった。例外＝上記は各1資料ずつ（フルバンドミックス：1資料、ブレイクダウン：1資料）。

---

## 3. ベーススワップ（低域の受け渡し）：手順・タイミング・段階的 vs 瞬間

**原理**
入ってくる曲の低域を最初に切って重ね、フレーズの区切りで「出ていく曲の低域を切る／入ってくる曲の低域を戻す」を同時に行う。

**なぜそうなるか**：2章を参照（低域は1曲に所有させる）。

**具体的な手順（資料別）**
- **DDT「Why Your DJ Mixes Sound Muddy」**（最も詳細）：
  1. 前提：旧曲の終わりまで約48秒、新曲は曲頭にキュー、EQは全バンド12時、チャンネルフェーダーは両方上げ、クロスフェーダーは中央。
  2. 新曲のベースEQを最小にして再生を始める（曲は聞き分けられるが低域の迫力がない）。
  3. 旧曲のEQは触らず混ぜ始める。低域が1本なのでその場で綺麗に聞こえる。
  4. 「2フレーズ」（8小節×2＝16小節）経ったら、旧曲のベースを下げ、新曲のベースを上げる。タイミングはフレーズの頭。
  5. 新曲が低域を持ったら旧曲を外す（通常は気づかれない）。
  - 資料は「フレーズ境界での入れ替え」として描き、ベースを徐々にフェードさせる方法には触れていない。
  - 派生：ステムを使い、EQで下げる代わりに新曲のベースステムを切る。2フレーズ後、次フレーズ1拍目でベースの入/切を入れ替える。ステムは「EQは減らすだけ、ステムは完全に除く」と説明される。
- **DDT「Only Five DJ Transitions」**：基本のビートミックスと同じだが、新曲のベースEQを下げて入れる。8小節のトランジションの4小節目で入れ替える（旧曲のベースを切り、新曲のベースを上げる）。
- **NI**：ビートを合わせ、B曲のLow EQを切ってから入れる。両曲が鳴っている状態でB曲のLowを上げつつA曲のLowを下げる。小節数の指定なし。
- **digitaldjpool（トランジション記事）**：B曲のLowを下げてからフェーダーを開き、8または16小節かけて入れる。次のフレーズでB曲のLowを上げA曲のLowを下げる。A曲をフェードアウト。両方のベース操作を中央より上に押し込まない。
- **digitaldjpool（EQ記事）の8ステップ**：（1）両EQを12時、両フェーダーを下げた状態で準備、（2）新曲をキューし、EQがフラットなうちにゲインを合わせる、（3）新曲のLOWを最小にし、MIDとHIGHは中央、（4）準備したフレーズの1拍目に新曲を再生し、フェーダーを徐々に上げる、（5）キックの位置を確認し、ずれたら調整、（6）次のフレーズ1拍目で旧曲のLOWを切り、新曲のLOWを中央に戻す、（7）続く1フレーズで旧曲のフェーダーを下げる、（8）次の曲を読み込む前に旧曲のEQを中央に戻す。
- **Violet Recording**：新曲をビート合わせ・フレーズ合わせ→新曲のLowを最小→リズムが追える程度にフェーダーを上げ、低域の溜まりに注意→フレーズ区切りで旧曲のLowを切り新曲のLowを戻す→旧曲を下げて抜く。8/16/32小節の区切りで行う。
- **Pirate DJ**：入れ替えは「新曲のLowを上げ、旧曲のLowを完全に切る」。MIDも切るとベースが目立つ。
- **DJ.Studio**：旧曲のLowを徐々に下げつつ、同時に新曲のLowを上げる。「新曲のベースが出た瞬間には旧曲のベースは完全に消えているべき」とも述べる。

**段階的 vs 瞬間（資料が述べること）**
- DDT：フレーズ境界で入れ替える。段階的に混ぜる方法は書かれていない。
- MusicRadar：（a）A曲の低域を、B曲のイントロの間に徐々に削り、B曲のベースが始まる頃にはAのベースが大幅に減っているようにする、（b）よりはっきり切るなら、ベースEQの代わりにハイパスフィルターを使う。
- digitaldjpool：「4パス練習」（瞬間／2拍／4拍／EQなし）で同じトランジションを録音して聞き比べるよう勧める。穴が空いて聞こえれば間が空いている、ブーミーなら重なっている。瞬間の入れ替えは鋭いドロップ向き、段階的な受け渡しは転がるハウス向きとされる。
- DJ.Studio：段階的（slowly）に行うと「滑らか」と述べる。同時に「素早く綺麗な入れ替え」が目標とも書く。
- 完全にキルできるかどうかで変わる：isolator なら一手で決まる、−26dB止まりなら受け渡しをにじませる、という整理は mixgraph.io の用語集で見たが、そのページは開いていないので根拠にしない（5章はPioneer・Allen & Heath・djayの仕様と digitaldjpool、Pirate DJ の記述で裏付ける）。

**例外・条件**
- 位置：フレーズ境界（8/16/32小節の頭）が通例。「8/16/32のフレーズ長は慣習であり規則ではない」（digitaldjpool）。Mixed In Key は、ダンスミュージックは通常32拍（8小節）のフレーズで、新しい要素はフレーズ頭に入ると述べる。
- 低域を入れ替えるとき、旧曲のベースラインが力強く、新曲が弱いと、エネルギーが落ちることがある（homedjstudio はスニペットのみ→根拠にしない）。
- 入れ替えても、キーが合っていないと和声の衝突は残る（DJTT 2012）。
- 事前にゲインを合わせてからLOWを切る。LOWを切ると音が小さく聞こえ、後からゲインで直したくなるが、順序を逆にしない（digitaldjpool）。

**出典**
- https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/ ：新曲のベースを最初から切り、16小節後のフレーズ頭で入れ替える手順と、ステム版を示す。
- https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/ ：8小節のトランジションの4小節目で入れ替える、より短い版を示す。
- https://blog.native-instruments.com/dj-transitions/ ：NIの5種の基本トランジションの一つとしてのベーススワップ手順（小節数なし）。
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/ ：8/16小節かけて入れ、次のフレーズで入れ替える手順。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：フェーダーとEQを含む8ステップと、瞬間/2拍/4拍の4パス練習。
- https://violetrecording.com/how-to-eq-mix-as-a-dj/ ：5ステップとフレーズ区切り、ブレイクダウン利用の提案。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：新曲のLowを上げ、旧曲のLowを完全に切ること。MIDも切るとベースが目立つこと。
- https://dj.studio/blog/dj-eqmixing ：旧曲のLowを徐々に下げ、新曲のLowを同時に上げる方式、入れ替えた時点で旧ベースは消えているべきという目標。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：旧曲のベースを新曲イントロの間に徐々に切る方法と、ハイパスで極端に切る方法。
- https://mixedinkey.com/?p=813 ：ダンスミュージックは通常32拍のフレーズで、新要素はフレーズ頭に入ると述べる。

**資料間の食い違い**
- 入れ替えの位置：16小節重ねた後（DDT「muddy」）／8小節のトランジションの4小節目（DDT「Five」）／8または16小節重ねた後の次フレーズ（digitaldjpool）／8/16/32小節区切り（Violet）。**同じDDTの2記事でも数字が違う**。つまり「ちょうどこの小節」という定説はなく、「フレーズ区切り」だけが共通項。
- 瞬間 vs 段階：DDT は瞬間的（境界で入れ替え）、MusicRadar と DJ.Studio は段階的、digitaldjpool は曲想次第。
- 新曲を入れるときのベース：全資料が「最初は切る」で一致。

**確度**：手順（新曲のLowを切って入れ、フレーズ境界で入れ替える）＝複数資料で一致。具体的な小節数＝資料により異なる。段階的か瞬間か＝資料により意見が割れる。

---

## 4. 中域（ボーカル・メロディの衝突）と高域（ハイハットの衝突）

**原理**
中域ではボーカル同士・メロディ同士、高域ではハイハット等のパターン同士がぶつかるので、どちらを主役にするか決めて、もう一方の該当帯域を少し削る。

**なぜそうなるか**：同じ帯域を使う要素が重なると聞き分けにくくなる（資料の説明は「競合する」「混み合う」程度）。

**具体的な数値や手順**
- DJTT 2012「EQ Blend」：A曲に耳障りな中域のリフ、B曲がボーカル主体なら、A曲のMIDを削ってボーカルの居場所を作る。ただし削りすぎると低域・高域側の倍音まで失われて不自然になるので、必要最小限にとどめる。
- DJ.Studio：B曲のボーカルが入るときにA曲のMIDを削り、2つのリードボーカルがぶつからないようにする。A曲がメロディの強いインストなら特に重要。
- digitaldjpool（MID）：入ってくる曲のMIDを下げる、次に出ていく曲のMIDを下げる方を試す。どちらのボーカルを勝たせるか決める。リードボーカルが2つ同時に鳴るのは避け、可能ならインストのフレーズに移す。
- Pirate DJ：MIDつまみはボーカルを制御する。アカペラをインストに重ねるなら、インストのMIDを下げ、ボーカル側を上げる。ボーカル中心の曲は混ぜにくいとも述べる。
- digitaldjpool（HIGH）：入ってくる曲をHIGH中央で入れ、小さく削ってみる。出ていく曲が抜けるのに合わせてゆっくり戻す。小さな補正が効く。
- MusicRadar「Trick 3: High EQ switch」：B曲のHIGHを下げて入れ、混ぜたらA曲のHIGHを下げB曲のHIGHを上げる。ハイハットとパーカッションを入れ替える。
- Pirate DJ：HIGHはハイハットを引き立て、明瞭さを加える。ミックスが明るすぎる／刺々しいなら下げる。2つのハイハットのパターンがぶつかると雑然とする。
- Violet Recording：低域が最重要で、中域・高域は重なっても許容されやすいので、先にベーススワップを練習し、そのあとMID/HIGHを重ねる。
- DDT（Rock the Dancefloor）：フィルターで中域だけを導入する使い方（入ってくる曲の低域・高域を切り、中域だけをフィルターで出す。例：サックスのリフがある場合）。
- 低域・中域・高域を段階的に入れ替える「3バンド・ブレンド」：MusicRadar（Trick 4）は、長くなめらかなトランジションで、B曲の3バンドを全て下げて入れ、音量を上げてから、B曲の各バンドを徐々に上げつつA曲の同じバンドを下げる。DJ.Studioの段階的入れ替えは、B曲のLowとMidを全カットして**ハイを11〜12時**にして入れ、まずハイだけが乗り、次にMid、最後にLowの順に入れ替える。zipdj（開いていない）の「トレブルを先に」と同種だが根拠にはしない。

**例外・条件**
- EQはアカペラの抽出や単一楽器の分離のための万能ツールではない（DJTT 2012）。
- 中域のカットは帯域が重なるので、他の要素にも影響する（digitaldjpool）。

**出典**
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ ：EQ Blendとして、ボーカルのために相手のMIDを必要最小限だけ削ることを述べる。
- https://dj.studio/blog/dj-eqmixing ：B曲のボーカルが入る際にA曲のMIDを削る。ハイから入れる段階的な入れ替え手順。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：ボーカルの優先順位を決め、2つのリードボーカルは避ける。HIGHは小さな補正で。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：MIDはボーカル、HIGHはハイハットで、ぶつかると混乱する。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：HIGHスイッチと3バンド・ブレンドの手順。
- https://violetrecording.com/how-to-eq-mix-as-a-dj/ ：低域が最優先で、中・高域は後で重ねるとする。
- https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/ ：フィルターで中域だけを導入する例。

**確度**：中域でボーカルをぶつけない＝複数資料で一致。高域のハイハット入れ替え＝MusicRadar・Pirate DJ・digitaldjpoolが言及（具体手順はMusicRadarが最も明確）。「どの周波数帯のどの程度を削るか」の数値＝見つからなかった（資料は数値を示さず「耳で」）。

---

## 5. EQ（通常）とキル／アイソレーター

**原理**
通常のミキサーEQは最小でも帯域をゼロにせず（約−24〜−26dB）、アイソレーター（キル）は最小で帯域を完全に消す（−∞dB）。ベーススワップの「切れ」はこの違いで変わる。

**なぜそうなるか／数値**
- Pioneer DJM-750 マニュアル：各バンド −26dB〜+6dB。EQ CURVE スイッチで「ISOLATOR」と「EQ」を切り替える（ISOLATORではアイソレーターとして動作）。
- Pirate DJ：通常EQは約−26dBまでの減衰。DJM-900NXS2などはEQ/ISOLATOR切替があり、アイソレーターなら−∞dBの完全キル。つまみ12時が0dB、ブーストは約+6〜+10dBだが約1時を超えないほうがよい、カットは約−26dB。
- Allen & Heath Xone:24：3バンド・アイソレーターEQ、完全に左に回すと「Total Kill」（約−75dB）、右いっぱいで+6dB。
- djay：Classic EQは−24dB〜+6dBでフルキルなし。Isolator EQはフルキル。
- NI Traktor：Z ISO EQは「24dB/オクターブのスロープを持つフルキルのアイソレーターEQ」（直接引用）。中央位置でも位相が変わるが実用上聞こえない、とも述べる。
- DJTT 2012：フルキルが標準になりつつあり、Pioneer や Allen & Heath の最新機はEQの特性を選べる。「全帯域キル」はその帯域を無音にし、「整形」は無音にせず減らす。
- **用語の注意**：「アイソレーター」には2つの意味がある。（a）上記のミキサー内蔵EQの「フルキルモード」、（b）マスター出力に挿す単体の高品位EQ（DJTT 2011）。（b）は、内蔵EQより広い低域（例：E&S X3004は約10〜300Hz、DJM-800の低域EQは約10〜100Hz）を制御でき、「混ぜるための道具というより、劇的・リズミックに音を操作する道具」とされる。

**使い分け（資料が述べること）**
- Pirate DJ：アイソレーターモードはフルキルが得られ、フェーダーでじわじわ混ぜる方法に向く。EQモードは素早くつまみを動かすときに穏やか。
- digitaldjpool：通常EQは最小でも帯域の一部が残ることがある。アイソレーターはより深く除く。フルキルを当てにする前に、自分のミキサーの最小値を確認せよ。
- Violet Recording：最小でも一部の低域が残る機種がある（例のLowは−24〜+9dB）。

**出典**
- https://docs.pioneerdj.com/Manuals/DJM_750_DRH1309_quickstart_manual/?Page=6 ：公式マニュアルとして −26dB〜+6dB と ISOLATOR/EQ 切替を記す。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：通常EQは約−26dB、アイソレーターは−∞dBとし、つまみ位置とdBの対応も示す。
- https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide ：Xone:24は3バンド・アイソレーターで Total Kill と +6dB ブーストを備える。
- https://help.algoriddim.com/user-manual/djay-ios/settings/sound ：Classic（キルなし）と Isolator（フルキル）の違い。
- https://support.native-instruments.com/support/solutions/articles/69000879507-traktor-pro-2-eq-and-filter-models ：Traktor の EQ モデル（Z ISO＝フルキル）と位相の注記。
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ ：フルキルが標準化し、機種によってEQ特性を選べると述べる。
- https://djtechtools.com/2011/12/11/an-introduction-to-mixing-with-dj-isolator-mixers/ ：単体アイソレーターの意味、広い低域、混ぜるのではなく表現用という位置づけ。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：通常EQとアイソレーターの最小値の違いと、使う前の確認。
- https://violetrecording.com/how-to-eq-mix-as-a-dj/ ：機種によっては最小でも低域が残る。

**資料間の食い違い**
- 通常EQの最小値：−26dB（Pioneer、Pirate DJ）／−24dB（djay Classic）／Violetの例は−24dB。また Xone:24 は−75dBを「Total Kill」と呼ぶ（厳密な−∞ではない）。
- DJTT 2011（単体アイソレーターは「ミキシング用ではない」）と、Pirate DJ（アイソレーターモードはフェーダーでの混ぜに向く）は「アイソレーター」の意味が違うため直接の矛盾ではないが、混同しやすい。

**確度**：通常EQ（約−24〜−26dB）とキル（−∞）の違い＝複数資料で一致（公式マニュアル2種を含む）。「どちらが良いか」の好み＝資料により異なる。

---

## 6. カット優先（ブーストを避ける）

**原理**
EQは基本的に「足す」より「削る」のに使い、強調したい要素があるなら、他方の競合帯域を削る。

**なぜそうなるか（理由は資料ごとに異なる）**
- DDT（Cut, Don't Boost）：EQでブーストすると、すでに設定したゲインを実質的に上書きすることになり、気づかないうちに赤まで押し込んでしまう。2曲目が入ると一気に悪化する。要約は「足さず、引け」。
- digitaldjpool：両曲をブーストすると全体のエネルギーと音量が上がる。競合帯域を削れば、ヘッドルームが保たれる。
- DJ.Studio：削れば全体音量を上げずに要素を目立たせられ、歪みを避けられ、ヘッドルームが残る。約1時を超えるブーストは歪み、戻したときに不自然。
- Violet Recording：ブーストはヘッドルームを使い切り、歪みに近づく。
- MusicRadar：高域・中域のブーストは、DJと観客の聴覚、そしてサウンドシステムを傷める可能性があり、リミッターがない会場もある。
- Pirate DJ：大きなブーストは避ける。強調したい要素があるなら他のバンドを少し削る。
- DDT（Rock the Dancefloor）：カットを優先し、足りない音量はチャンネルのゲインで補う。

**例外（ブーストが認められる場合）**
- MusicRadar：問題の修正（古い曲に低域を足す等）は正当化される。ただしメーターと耳で確認。
- DDT（Rock the Dancefloor）：「会場のEQ」（room EQ）として、客が入ると低音が吸われるのでベースを上げる必要が出ることがある。
- DJTT 2012：トーンマッチングで、ヴァイナル由来の曲のハイを上げる。
- Pioneer／Allen & Heath の機種はブーストを+6dB程度に制限（DJM-750、Xone:24）しており、ブースト範囲が小さい設計であることがわかる。

**出典**
- https://www.digitaldjtips.com/big-eq-trap-new-djs/ ：EQブーストはゲイン設定を実質上書きし、赤に達しやすいという理由。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：削ることでヘッドルームが保たれる。
- https://dj.studio/blog/dj-eqmixing ：約1時以上のブーストの危険と、削って目立たせる考え。
- https://violetrecording.com/how-to-eq-mix-as-a-dj/ ：ブーストがヘッドルームを消費し歪みに近づく。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：ブーストが聴覚と機材に与えるリスクと、修正用途での例外。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：大きなブーストを避け、他帯域を削る。
- https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/ ：カット優先、不足はゲインで補う、会場EQの例外。
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ ：ブーストはトーンマッチング（ヴァイナルのハイ）の文脈でのみ登場。

**確度**：複数資料で一致（理由は「ゲイン構造・ヘッドルーム・歪み・聴覚・機材保護」と多様）。

---

## 7. フィルター（HPF／LPF）をEQの代わりに使う

**原理**
フィルターはカットオフ以上／以下を一気に削る1つまみの操作で、EQより正確かつ極端。トランジションでEQの代わり、または併用に使える。

**なぜそうなるか／違い**
- MusicRadar：EQは固定の決まった帯域を下げるのに対し、フィルターはカットオフ周波数を動かせ、それ以上（以下）をすべて除く。そのため「より正確で、同時により極端」。ローパスは高域と高中域を除き、ハイパスは低域と低中域を除く。2曲に対して、一方にLPF、他方にHPFをかけて「その場で新しい混合版を作る」ことは、EQではできない使い方。
- DDT（Rock the Dancefloor）：フィルターは「うねり（swoop）付きの1つまみEQ」。中央がオフ、左がローパス、右がハイパス。フレーズをかけて曲を導入したり、出ていく曲をゆっくり除いたりするのに使う。EQと併用できる（例：入ってくる曲の低域・高域を切り、フィルターで中域を出す）。ループしたボーカルを無から前面に出すこともできる。
- Allen & Heath Xone:24：VCF（電圧制御ステートバリアブルフィルター）。HPF／LPF切替、カットオフ周波数（−3dB点）の操作、レゾナンス（フィードバック）。チャンネル1・2・AUXに割当可能、電源投入時はHPF。
- Traktor：フィルターのタイプとして Ladder／Xone／Z があり、傾斜とレゾナンスが違う（数値の記載なし）。
- Pirate DJ：多くのミキサーにHPF（低域を除く）とLPF（高域を除く）がある。標準EQと似た効果だが同じではない。

**具体的な手順**
- **NI「filter fade」**：キー・BPM・フレーズを合わせる。両デッキのFilter FXをオン。B曲のフィルターを右いっぱい（ハイパス）にする。ミックス地点でB曲の音量を上げ、B曲のフィルターを中央へ回しつつ、A曲のフィルターを左（ローパス）へ回す。A曲のフィルターが左いっぱいになったら、A曲をフェードアウトし、B曲はフィルター12時で鳴らす。曲によっては方向を逆にする必要がある。音数の多い、忙しい曲どうしに向く。
- **digitaldjpool「filter fade」**：B曲をベースを下げて静かに入れる。約8小節かけてA曲のフィルターをゆっくりハイパス側へ回し、薄くする。A曲が薄くなる間にベースを入れ替える。フィルターが耳障りになる前にA曲のフェーダーを下げる。次の曲を読み込む前にフィルターを中央に戻す。
- **MusicRadar「Trick 5」**：入ってくる曲のイントロをループ（イントロが長ければ不要）。ヘッドホンで、曲がこもって聞こえるようにローパスをかけ、トランジションを始めてフィルターをゆっくり開く。完全に開いたらループを止める。

**例外・条件**
- フィルターはEQより極端なので、使いすぎない／多用しすぎると退屈（MusicRadarのベースカットに関する注意）。
- EQかフィルターかは「好みと、セットの文脈次第」（MusicRadar）。

**出典**
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：EQとフィルターの根本的な違い、ローパスのスイープ手順。
- https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/ ：フィルターを「うねり付きの1つまみEQ」と説明し、導入・除去・EQとの併用例。
- https://blog.native-instruments.com/dj-transitions/ ：filter fade の具体手順（B：ハイパス→中央、A：ローパスへ）。
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/ ：filter fade をA曲のハイパス方向で説明する。
- https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide ：VCFのHPF/LPF、カットオフ、レゾナンス。
- https://support.native-instruments.com/support/solutions/articles/69000879507-traktor-pro-2-eq-and-filter-models ：Traktorのフィルタータイプ。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：HPF/LPFはEQに似た効果だが同じではない。

**資料間の食い違い**
- filter fade の方向：NI は、A曲のフィルターを**左（ローパス）**へ回して消す。digitaldjpool は、A曲のフィルターを**ハイパス側**へ回して薄くする。NIは「曲によって方向を逆に」とも書くので、決まった向きはない。

**確度**：フィルターとEQの違い・基本的な使い方＝複数資料で一致。具体的な向きや小節数＝資料により異なる。

---

## 8. ゲイン／トリム、チャンネルフェーダー、クロスフェーダー、ゲイン構造（ゲインステージング）

**原理**
トリム（ゲイン）で曲ごとの入力レベルをそろえて赤に入れず、そのあとの混ぜは（EQとチャンネルフェーダーで）行う。マスターやフェーダーで音量を稼ぐのではなく、各段でクリップさせない余裕（ヘッドルーム）を残す。

**なぜそうなるか（仕組み）**
- DJTT（Gain Staging）：ゲインステージとは、音量を変えられる地点のこと。DJミキサーの多くには3つある：入力ゲイン（トリム）、チャンネル出力（チャンネルフェーダー）、マスター出力。各段には最大レベルがあり、超えるとクリッピング（歪み）が起き、スピーカーを傷める可能性もある。一度クリップしたら後段はその歪みを増幅するだけ。
- DJTT：PAの音響エンジニアが赤のDJを嫌うのは、DJミキサーが入る卓のマスターに余裕がなくなるため。
- Serato：ヘッドルーム＝平均レベルとシステムの最大許容レベルの間の余裕。クリッピング＝信号がシステムの許容を超えて大きな歪みが出る状態。入力でゲインをかけ、パワーアンプ前で一度だけ減衰させる。入力ゲインとマスターが適切に設定できたら、チャンネルフェーダーは「ダイナミクスとトランジション」のためのもので、全開でも歪まない。
- Allen & Heath Xone:24：「ピークは音を大きくせず、歪みになるだけ」（直接引用の趣旨）。
- DDT（Mixer Gain Controls）：ゲインは各チャンネルの最上部にあり、EQやエフェクト、フェーダーの前の入力レベルをそろえる。これが正しければ、チャンネルの後段が予測どおりに動き、混ぜたときにバランスが取れる。

**具体的な数値や手順**
- DDT（Gain Staging）：ミキサーでは、チャンネルフェーダーを全開にした状態で、入力ゲインを「赤の直前」まで。マスターは、出力ランプが赤の直前に収まるところ。ソフトでは曲ごとのゲイン（オートゲイン可）で赤の少し手前に、マスターは12時。全体として、音楽の平均は0dB付近（緑の上端）、ピークがオレンジに届く程度。
- DDT（Mixer Gain Controls）：最も大きい部分までスキップして再生し、メーターが「オレンジに入るが赤には入らない」ようにゲインを調整。
- Serato：デッキのメーターは赤の直前。ミキサーは「黄色かオレンジ、赤は不可」。最も大きい曲でもミキサーをクリップさせない。
- Allen & Heath Xone:24：キュー中に緑のメーターが約0に来るようにゲインを設定し、ピークは+6〜+9付近（青）、通常の音楽は約−6〜+6の間。赤が点灯し続けるならゲインを下げる。ゲインの範囲はオフ〜+10dB。
- Pirate DJ：トリムの範囲は−∞〜+9/+10dB程度。ゲインは約12時を超えないほうが良く、赤やCLIPが出たら下げる。
- DDT（Crossfader, Line Fader, Gains）：ゲインは「曲の入力レベルをそろえる」ためのもので、VUメーターで緑の上端付近、赤に触れない程度にそろえる。
- DDT（Mixer Gain Controls）：異なる素材（マイク、別のコントローラー、ターンテーブル、古いMP3）を混ぜるとレベルがずれる。EQブーストやマスターで補わない。新しい入力ごとにゲインを設定する。フェードしていく曲のゲインを上げて、体感音量を保ち、トランジションの時間を稼ぐ方法も紹介。
- 「2曲を足すと大きくなる」：DJTT 2012は、2つの音源を混ぜると1つのときより大きくなるので、EQで各音源のバランスを取って共存させる、と述べる。digitaldjpool は、両曲をブーストすれば全体の音量とエネルギーが上がると述べる。

**チャンネルフェーダーとクロスフェーダー**
- DDT（Crossfader, Line Fader, Gains）：音量調整は3系統（ゲイン、ラインフェーダー、クロスフェーダー）。ラインフェーダーは、クロスフェーダーが中央のときの全体のブレンドを調整する。多くのDJは約3分の2に置いて、必要なら曲を持ち上げられるようにする。クロスフェーダーは通常、素早く入れる／切るのに使う。急なカーブなら端からわずかに動かすだけで完全にオン／オフ、滑らかなカーブならラインフェーダーのように繊細に混ぜられる。これらは規則ではなく好みと機材次第（全開のラインフェーダーで切る人、クロスフェーダーをオフにする人、ゲインで微調整する人もいる）。
- Allen & Heath Xone:24：クロスフェーダーのカーブ切替（constant power／transition／fast-cut）とオフ（バイパス）がある。
- NI「fade」「cut」：fade はA曲のチャンネルフェーダーを下げる。cut はクロスフェーダーを一気に振る、またはチャンネルフェーダーで入れ替える。クロスフェーダーの設定位置（アサイン）を正しくしておく必要がある。
- digitaldjpool（Fade）：A曲のフェーダーは全開のまま、B曲を8または16小節かけて上げ、その次の8または16小節でA曲を下げる。EQは触らない。

**例外・条件**
- 「EQを触るとレベルが変わる」：digitaldjpool は、LOWを切ると聴感上チャンネルが小さくなるので、ゲインはEQがフラットなうちに合わせるべきと述べる。
- DDT（Mixer Gain Controls）：同じジャンルの新しい曲どうしならゲインをいじらなくても済むことが多い。
- Serato：ミキサーのマスター出力は、最も大きい曲を再生してセットアップ時に（または音響担当の指定で）決めておく。

**出典**
- https://djtechtools.com/2015/10/11/gain-staging-for-djs-staying-out-of-the-red/ ：3つのゲインステージ、クリッピング、ヘッドルーム、設定手順、赤を避ける理由。
- https://support.serato.com/hc/en-us/articles/202538480-Gain-Structure-for-DJs ：ゲイン・ヘッドルーム・クリッピングの定義、メーターの目標（黄〜オレンジ）、チャンネルフェーダーの役割。
- https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide ：Xone:24のゲイン範囲・メーター・ピークの扱い・クロスフェーダーカーブ。
- https://www.digitaldjtips.com/mixer-gain-controls-three-tips/ ：ゲインの役割、メーターの合わせ方、異なる素材の注意、フェード中のゲイン上げ。
- https://www.digitaldjtips.com/questions-whats-difference-crossfader-line-fader-gains/ ：ゲイン・ラインフェーダー・クロスフェーダーの違いと使い方。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：トリムの範囲と12時以下の目安。
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ ：2つの音源を混ぜると音量が上がること。
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：ゲインはEQフラットのうちに合わせる。両曲ブーストで音量が上がる。
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/ ：fade と cut でのフェーダー操作。
- https://blog.native-instruments.com/dj-transitions/ ：fade と cut でのチャンネルフェーダー／クロスフェーダー操作。

**資料間の食い違い（メーターの目標）**
- DDT（Gain Staging）：赤の直前（ピーク）。平均は0dB付近。
- DDT（Mixer Gain Controls）：オレンジに入るが赤には入らない。DDT（Crossfader…）：緑の上端付近。
- Serato：ソフトのデッキは赤の直前、ミキサーは黄〜オレンジ。
- Allen & Heath：ピークは+6〜+9（青）、通常は−6〜+6。
- → 「赤に入れない。ピークはその直前まで」が共通項。目盛りの意味は機種依存。

**確度**：赤を避ける・トリムでそろえる・フェーダーは混ぜに使う＝複数資料で一致。「2曲の合計が大きくなる理由」の機序（dB、位相、リミッターなど）＝見つからなかった（上記2資料が「大きくなる」と述べるのみ）。

---

## 9. トランジションの標準的な種類と構成

**原理**
基本のトランジションは、「何を・いつ・どのコントロールで入れ替えるか」の組み合わせで分類でき、すべてフレーズの区切りに合わせて行うのが共通の前提。

**資料ごとの分類**
- **NI（5種）**：fade／cut／single phrase beatmatch／bass swap／filter fade。
  - fade：A曲の終わりのキュー（コーラス終わり、インスト・アウトロなど）でA曲のチャンネルフェーダーを下げ、同時にB曲をダウンビートで始める。BPMが合っていなくてよい（ジャンル／テンポが違うとき向き）。小節数の指定なし。
  - cut：B曲をダウンビートでキューし、A曲の小節を数えて切り替え地点（コーラス終わりやドロップ）を決める。ダウンビートでB曲を再生し、クロスフェーダーを一気に振るかチャンネルフェーダーを入れ替える。ヒップホップ、ドラムンベース、アーバン系で使う。
  - single phrase beatmatch：5BPM以内、できればキーが合う曲。B曲のフェーダーを下げてキューし、シンクまたはピッチフェーダーでA曲に合わせる。A曲のアウトロの16または32小節前にB曲を再生し、フェーダーをゆっくり上げる。**EQ操作なし**。A曲のアウトロとB曲のイントロの組み合わせが最も簡単。
  - bass swap：3章参照。
  - filter fade：7章参照。
- **DDT（5種）**：basic beatmix（同ジャンル、BPMを合わせて、フレーズの頭から、ゆっくり新曲を入れる。他のコントロールは12時）／bass swap／end-to-end（旧曲が終わってから、次のフレーズ1拍目で新曲）／fade-out（旧曲を手動でフェードし、フレーズ頭で新曲を始める）／stop/start（旧曲を止め、フェードなしで次の曲を始める。新曲の出だしは印象的であること）。
- **digitaldjpool（7種）**：Fade（A全開、B曲を8または16小節で上げ、次の8または16小節でAを下げる。EQなし）／Cut（B曲を最初の拍でキューし、A曲の最後のフレーズを数え、次の「1」でAを閉じBを開く）／Bass swap／Filter fade／Echo out／Loop blend／Spinback or brake。
  - **Echo out**：B曲を強いフレーズの頭でキュー。A曲の最後の言葉やドラムヒットでビート同期のエコー（約1/2〜1拍、控えめなウェット）をオンにし、余韻を残してA曲のフェーダーを閉じ、次のダウンビートでB曲を始め、エコーを切る。
  - **Loop blend**：ボーカルのない4または8拍のきれいな区間をループにし（本番前にテスト）、B曲をフレーズに合わせて開始。ループが鳴っている間にブレンドかベーススワップ。フレーズ境界で抜けるか、そのデッキをフェードする。例：4小節のイントロを16小節に延長。
  - **Spinback／brake**：A曲のフレーズ最後の拍でスピンバック／ブレーキ。ノイズ化する前にAを閉じ、次の「1」でB曲を落とす。
- **DDT：Echo out（動画記事）**：旧曲を止めたいところでエコーを発動して旧曲を切り、新曲を1拍目で入れる。1拍のエコー・深め設定。リピートを数える（4回リピートして5回目に新曲を入れる、速いエコーなら8回で9回目）。新曲のBPMをタップして入力すると、エコーが新曲のテンポで鳴り、キックとずれない。ただし別の記事で「エコーアウトは行き止まり。一度発動すると制御を失う」と述べ、EQ・エフェクト・フェード速度を完全に制御できる別の方法を勧める（具体手順は動画のみで本文になし）。
- **長いブレンド（long blend／3バンド・ブレンド）**：MusicRadar Trick 4（B曲の3バンドを全部下げて入れ、音量を上げて、各バンドを徐々に戻しつつAの同バンドを下げる）。DJ.Studio（ハイから入れ、次にMid、最後にLow）。
- **ドロップ／ループ系（EDM）**：crossfader.co.uk の記事は、3つのテクニックを挙げる。Loop Tightening（ドロップ直前に旧曲の1拍をループし、徐々に短くして加速。リバーブ／エコーで引き延ばし、新曲が入る瞬間にループを切る）、Drop Swap（両曲のブレイクダウンを合わせ、ドロップで旧曲を完全に切って新曲に入れ替え。ブレイクダウンの長さが同じである必要）、Drop Looping（ドロップ前にボーカル／シンセをループし、新曲のビルドの間回し続け、クロスフェーダーでループを出し入れ）。EQは「Extra Tips」で、旧曲の低域を抜く／ビルド中に高域をフィルターで削る程度。

**例外・条件**
- DDT：曲を先に決め、そこから入り方を考える。ビートミックスだけが選択肢ではない。
- NIは、エフェクトやスクラッチ（ヒップホップ）は「トランジション」としては定義していない。
- digitaldjpool：エフェクトは後に回す（開始点が悪い2曲をエコーでは救えない）。基礎は「瞬間」「フレーズから始める」「音量の制御」「低域の取り合いを避ける」の4つ。

**出典**
- https://blog.native-instruments.com/dj-transitions/ ：NIの5種（fade、cut、single phrase beatmatch、bass swap、filter fade）と手順。
- https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/ ：DDTの5種と、フレーズ長（8小節）と原則。
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/ ：fade／cut／bass swap／filter fade／echo out／loop blend／spinback の手順。
- https://www.digitaldjtips.com/echo-out-any-bpm/ ：エコーアウトの手順、リピートの数え方、BPMタップ。
- https://www.digitaldjtips.com/stop-using-echo-out/ ：エコーアウトは発動後に制御を失う、という批判と代替案の予告（手順は動画のみ）。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：3バンド・ブレンド、ローパスのスイープ。
- https://dj.studio/blog/dj-eqmixing ：ハイから入れる段階的な入れ替え。
- https://wearecrossfader.co.uk/blog/how-to-mix-edm/ ：ループ／ドロップ系の3テクニック。

**資料間の食い違い**
- 「基本のトランジション」の定義が資料で違う（NIの5種とDDTの5種は一部しか重ならない）。
- fade の小節数：digitaldjpool は8または16小節ずつ、NIは指定なし、DDT の fade-out は手動のタイミング重視。

**確度**：fade／cut／bass swap の存在と基本構成＝複数資料で一致。Echo out＝DDT 2記事と digitaldjpool で一致。loop系＝digitaldjpool と crossfader.co.uk（記述は別物）。

---

## 10. 1回のブレンドの中で、フェーダーとEQはどの順に動くか（動きの連なり）

**原理**
典型的なEQブレンドでは、「準備（ゲイン合わせ・新曲のLOWを切る）→ 新曲を入れる（フェーダーを上げる）→ フレーズ境界でLOWを入れ替える → 旧曲を抜く → EQを元に戻す」の順に進む。

**手順（資料のうち順序が最も明確なもの）**
- digitaldjpool の8ステップ（3章参照）が、準備から後始末までを通して記述している唯一の資料。
- Violet Recording の5ステップと、DDT「muddy」の手順（4ステップ）は、同じ構造を短く述べる。
- 3バンドで広げた場合：MusicRadar の Trick 4（B曲の3バンドを全部下げて入れ、フェーダーを上げ、徐々に各バンドを戻しつつAの同バンドを下げる）。
- 高域から入れる場合：DJ.Studio（B曲のLowとMidを全カット・ハイは11〜12時で入れ、Mid→Lowの順に入れ替える）。
- NIの bass swap：B曲のLowを下げて入れ、重なったらB曲のLowを上げつつA曲のLowを下げる。フェーダーの動かし方は述べていない。
- 手順のあとの片付け：旧曲のEQを中央に戻してから次の曲を読み込む（digitaldjpool）。フィルターは中央へ（digitaldjpool filter fade）。

**例外・条件**
- 12時を基準にすること：EQは基本12時（フラット）に戻して準備する（DDT、Pirate DJ）。Pirate DJは、ビートを合わせる前にEQを12時に戻しておかないと聞き取りにくい、とも述べる。
- ヘッドホンで確認：Pirate DJは、ブース（モニター）とフロアで音が違うことがある（サブウーファーの置き方でブースが低音過多に聞こえる）と注意。DDT（Rock the Dancefloor）は、ヘッドホンで次の曲とトーンを比べることを勧める。

**出典**
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/ ：準備から後始末までの8ステップ。
- https://violetrecording.com/how-to-eq-mix-as-a-dj/ ：5ステップの流れ。
- https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/ ：4ステップの流れと初期設定（EQ12時、クロスフェーダー中央）。
- https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ：3バンドを順に入れ替える長いブレンド。
- https://dj.studio/blog/dj-eqmixing ：ハイ→Mid→Lowの順の入れ替え。
- https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/ ：EQは12時から始める、ブースとフロアの違い。
- https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/ ：ヘッドホンで次の曲と比べて整える。

**確度**：骨格（LOWを切って入れる→フレーズ境界で入れ替え→旧曲を抜く）＝複数資料で一致。フェーダーの上げ方の細部（何小節かけて上げるか）＝資料により異なる。

---

## 11. その他、この主題で資料が「基本」として扱っているもの

1. **EQの3つの用途（DDT・Rock the Dancefloor）**：（a）曲のEQ（鈍い／ブーミー／明るすぎる曲の補正）、（b）トランジションのEQ（要素の入れ替え）、（c）会場のEQ（会場の音響に合わせる）。客が入ると低音が吸われるのでベースを上げる必要が出る。つまみの回転範囲はおよそ7時〜5時、フラットは12時でクリック付き。（出典：https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/ ）
2. **EQの使いすぎ**：DDTは、バス・ミッド・トレブルを意味なくいじる「忙しそうに見せるだけ」のEQ操作があるのではないか、という問いを読者に投げている（結論は示していない。https://digitaldjtips.com/?p=2085731 は検索結果のスニペットのみで開いていないので根拠にしない）。MusicRadar は、ベースカットは毎曲やると退屈になるので控えめに、と述べる（https://www.musicradar.com/news/eq-and-filter-tricks-for-djs ）。DJTT 2011 は、アイソレーターの多用は踊り手を遠ざけると述べる（https://djtechtools.com/2011/12/11/an-introduction-to-mixing-with-dj-isolator-mixers/ ）。
3. **ベースカットを演出に使う**：MusicRadar は、16小節フレーズの終わりに1〜2小節のベースカットでフロアに「持ち上げ」を作れる、8小節カットでミニ・ブレイクダウン的な緊張を作れると述べる。Violet Recording は、緊張を作るためにベースを切り、ダウンビートで戻すと述べる。
4. **トーンマッチング**：DJTT 2012：古い曲やヴァイナル由来の曲を新しいデジタル曲に合わせるためにEQする（古い曲は中域を削ってヘッドルームを稼ぎ、ヴァイナルはハイを上げる）。
5. **EQとキーの関係**：EQで低域を入れ替えても、キーが違えば和声の衝突は残る（DJTT 2012）。digitaldjpool も、タイミングがよいのに「酸っぱい」ならキーを確認せよと述べる。
6. **フェーズ（位相）ボタン**：Mixed In Key は、Traktor などのソフトの「phase」ボタンやCDデッキのプラッターの微調整で、ビートが区別できなくなるまで合わせることを述べる（ここでの「phase」はビートのずれの調整で、2章の位相とは別の話。https://mixedinkey.com/?p=813 ）。
7. **キックが合っていないと隠せない**：digitaldjpool は、EQはタイミングの悪さを隠せない、と述べる。
8. **耳で判断**：DJTT 2012 の結語は「耳を使え」。Pioneer コミュニティ等の「つまみの位置に頼らず耳を鍛えよ」という趣旨の発言は、開いていないのでここでは根拠にしない。

---

## 12. 探したが、出典が見つからなかったもの

- **2曲の合計がなぜ（何dB）大きくなるのか、DJ向けの数値的説明**：DJTT 2012 と digitaldjpool が「大きくなる」と述べるのみで、dB値、リミッターの反応、位相の影響などの説明は見つからなかった。DDTのゲイン記事2本はこの点に触れていないと確認した。
- **「ベースラインが2本だと悪く聞こえる」ことのDJ向けの物理的な機序の定説**：資料は「濁る」「位相」「マスキング」と別々に述べ、DJ向けで機序を詳しく説明するものは見つからなかった。リミッターが2本の合計に反応して全体が小さくなる、という説明（mixgraph.io 用語集のスニペット）は、ページを開いていないので採用しなかった。
- **「ベースラインは同時に1本」の例外としての具体例**（例：サブベースと中域ベースなら共存できる、など）：直接述べる資料は見つからなかった。確認できたのは、フルバンドミックス（DJTT 2012）、ブレイクダウンで自然に抜ける場合（Violet Recording）、EQ操作なしで重ねる単純な方式（NI）という間接的なもの。
- **AlphaTheta／Pioneer DJ公式ブログのEQ・トランジション解説**：検索では見つからず、公式の根拠はマニュアル（DJM-750）のみ。
- **Allen & Heath の「EQの使い方」の技法面の資料**：ユーザーガイドの仕様（Xone:24）は確認できたが、運用技法の解説は見つからなかった。
- **Point Blank Music School のDJ向けEQ／ミックス解説**：検索したが、DJ向けページは見つからなかった（DJ Mag経由でサブベース制作の動画が出たが開いていない）。
- **Sound On Sound のDJ向け解説**：DJ向けは見つからず、制作側の「Mixing Bass」のみ（2章に使用、制作文脈と明記）。
- **Native Instruments ブログのEQ専用記事**：開いたのは「dj-transitions」のみ。NIのTraktorサポートはEQモデルの記述だけ。
- **Mixed In Key「Beyond Beatmatching」のEQ専用章**：検索でも目次相当のページでも見つからず、EQは短い一言（低域EQは位相補正のため）と、フレーズ・要素・ブレイクダウンの記述が見つかったのみ。フェーダー／EQの動きの連なりは書かれていない。
- **クロスフェーダー・カーブの定量的な説明**：Xone:24 の切替名（constant power／transition／fast-cut）と、DDT の「急な／滑らかな」程度。カーブ形状の詳細は見つからなかった。
- **Wikipedia**：副次資料として使う予定だったが、使っていない。
- **ブースト／カットの dB と音量（体感）の関係、キル時のオフにするタイミングの小節数**（一般則）：見つからなかった。

---

## 13. 実際に開いたURL一覧（28）

1. https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/
2. https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/
3. https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/ （2回、別の観点で）
4. https://djtechtools.com/2015/10/11/gain-staging-for-djs-staying-out-of-the-red/
5. https://blog.native-instruments.com/dj-transitions/
6. https://www.musicradar.com/news/eq-and-filter-tricks-for-djs
7. https://www.digitaldjtips.com/mixer-gain-controls-three-tips/
8. https://www.digitaldjtips.com/big-eq-trap-new-djs/
9. https://mixedinkey.com/?p=813
10. https://wearecrossfader.co.uk/blog/how-to-mix-with-eqs/ （内容は導入のみ）
11. https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/
12. https://support.serato.com/hc/en-us/articles/202538480-Gain-Structure-for-DJs
13. https://docs.pioneerdj.com/Manuals/DJM_750_DRH1309_quickstart_manual/?Page=6
14. https://djtechtools.com/2011/12/11/an-introduction-to-mixing-with-dj-isolator-mixers/
15. https://www.digitaldjtips.com/questions-whats-difference-crossfader-line-fader-gains/
16. https://www.digitaldjtips.com/stop-using-echo-out/
17. https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/
18. https://digitaldjpool.com/blog/dj-transitions-for-beginners/
19. https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/
20. https://www.izotope.com/en/learn/what-is-frequency-masking
21. https://www.soundonsound.com/techniques/mixing-bass
22. https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide
23. https://support.native-instruments.com/support/solutions/articles/69000879507-traktor-pro-2-eq-and-filter-models
24. https://www.digitaldjtips.com/echo-out-any-bpm/
25. https://wearecrossfader.co.uk/blog/how-to-mix-edm/
26. https://dj.studio/blog/dj-eqmixing
27. https://violetrecording.com/how-to-eq-mix-as-a-dj/
28. https://help.algoriddim.com/user-manual/djay-ios/settings/sound

（備考：digitaldjpool、dj.studio、Violet Recording、Pirate DJ はDJ教材の商用／教育サイトで、権威は DJTT・DDT・Pioneer／Allen & Heath／NI の公式文書より低い。iZotope と Sound On Sound は制作側の資料であり、DJの2曲の重なりに直接の記述はない。）
