# DJ ミキシングの原理の一覧

作成日：2026-12-19（UTC）
先に [まず読む1枚](principles-overview.md) を読むと、全体の骨格がつかめる。

元にしたもの：[research/](research/) にある調査ノート5本 — `01-beat-tempo.md`（ビートとテンポ）、`02-phrasing-structure.md`（フレーズと曲の構造）、`03-eq-levels-transitions.md`（EQ・音量・つなぎ方）、`04-key-energy-selection.md`（キー・エネルギー・選曲）、`05-empirical-studies.md`（実測の研究）。この文書には、5本のノートに書かれていることだけを使った。ノートにないことは足していない。本文で「ノート01」などと書いているのは、これらのノートのことである。

まとめたあとで元の資料を開き直して確かめた数値：Kim ら（2020）のテンポ変更・移調・キュー点の割合、Kell と Tzanetakis（2013）のテンポ差とキーについての結論、Mixed In Key の本の「ダンス音楽は32拍のフレーズ」「フレーズ合わせは拍合わせより重要」という記述。これ以外の数値は、ノートの記載のままで、元の資料での再確認はしていない。
---

## 1. この文書の読み方

### 1.1 確度の印

各原理の「確度」には、次の4つの印のどれかを付けた。

| 印 | 意味 |
|---|---|
| ◎ | 複数の教材で一致し、実測の研究でも裏づけがある |
| ○ | 複数の教材で一致している（実測は見つかっていない） |
| △ | 資料によって言うことが違う、または1つの資料だけが言っている |
| ？ | 探したが確かめられなかった |

付け方の決まり：

- 1つの原理には印を1つだけ付けた。同じ原理の中で、大枠と細かい数値とで確かさが違う場合は、大枠に印を付け、「確度」の行に、どの部分が弱いかを書いた。
- 「実測の研究」として数えたのは、ノート05に挙がっている論文・聴取実験・データ分析だけである。教材サイトが自分で行った集計（たとえば DJ TechTools のキー検出ソフト比較、mixgraph のカタログ集計）は本文では紹介するが、◎の根拠には使っていない。
- 実測の研究がある場合でも、その研究が規則をシステムに組み込んだだけ（自動DJなど）で、DJの行動や聞こえ方を測っていないときは、裏づけに数えていない。

### 1.2 ラベル

- **（ノート作成者の推論）**：元のノートの書き手が、資料にない推論や類推として書いたもの。そのまま残した。
- **（本文書の整理）**：この文書をまとめる際に、私が並べ方や関係づけとして加えたもの。資料が直接そう述べているわけではない。

### 1.3 調査の限界

- ページは、全文ではなく、小さなモデルが要約・抽出した内容を返す道具（WebFetch）を通して読まれている。したがって、ここにある記述はすべて「要約を通した内容」であり、逐語の引用は保証できない。決定的な数値は、原ページで確かめ直す価値がある。
- 一部のページは保存コピー（stored copy）から返っており、最新版との差は確かめていない。
- 検索結果の抜粋（スニペット）だけを見て本文を開いていないページは、根拠に使っていない。
- 資料の種類は、DJ教育サイト（Digital DJ Tips、DJ TechTools、Crossfader、Digital DJ Pool、DJ.Studio など）、メーカーの文書（Pioneer DJ／AlphaTheta、Native Instruments、Serato、Allen & Heath、Algoriddim の djay など）、それに少数の学術論文である。
- Mixed In Key（以下 MIK）は、キー解析ソフトを売る立場の資料である。Digital DJ Tips（以下 DDT）は1つの出版元だが記事数が多く、全体での比重が大きい。
- 学術論文は数が少なく、一部は要旨しか読めていない。対象のジャンルも House、Trance、EDM、Drum and Bass に偏っている。
- 音楽制作の資料（Sound On Sound、iZotope など）も一部に出てくるが、それらは DJ の2曲の重なりについて書いたものではない。

### 1.4 略称

DDT＝Digital DJ Tips、DJTT＝DJ TechTools、NI＝Native Instruments、MIK＝Mixed In Key、djay＝Algoriddim djay、DJ Pool＝digitaldjpool.com。

---

## 2. 言葉の定義

| 言葉 | 意味 |
|---|---|
| ビート（拍、beat） | 曲の基本の刻み。四つ打ちのダンス音楽では、キックが1拍ごとに1回鳴る（djkit、DDT）。 |
| 小節（bar） | 4拍のまとまり（4/4拍子の場合）。ほとんどのダンス音楽は4/4で作られている（Mixcloud、MIK、DDT ほか）。 |
| ダウンビート（downbeat、「ワン」） | 小節の1拍目。ヴァースやコーラスの始まり、ドロップ、要素の追加・撤去は、ここで起きる（DDT）。曲で最初に聞こえる拍が、小節の1拍目とは限らない（Mixcloud）。 |
| フレーズ（phrase） | いくつかの小節がまとまった、音楽の単位。新しい要素はフレーズの頭で入る（MIK ほか）。長さは資料によって違う（下の「フレーズの長さについて」を参照）。 |
| セクション（section） | フレーズがいくつか集まった、曲の区分（イントロ、ドロップなど）。拍→小節→フレーズ→セクションという階層になる（lenvdv）。 |
| BPM | 1分あたりの拍の数。曲の速さを表す。 |
| ピッチフェーダー／テンポフェーダー（テンポスライダー） | 曲の再生速度を変えるつまみ。BPM表示も変わる。キーロックがなければ音程も一緒に変わる（NI、Serato、DDT）。可動域は機材で違う（ヴァイナルのターンテーブルは通常±8%、CDJ は±6／±10／±16／WIDE の切替式）。 |
| フェーズ（phase、位相） | 2曲のビートが「どこに落ちるか」という位置関係。テンポ（速さ）とは別の量で、テンポが同じでもフェーズがずれていれば合っていない（VirtualDJ ほか）。音響学の「位相」（波の山と谷の重なり）とは文脈が違うので注意（ノート03）。 |
| ナッジ（nudge） | ジョグホイールやプラッターを押し引きして、一瞬だけ再生を速めたり遅らせたりし、ビートの位置だけを直す操作（Pirate、Mixcloud）。 |
| ビートグリッド（beatgrid） | DJソフトが波形の上に置く、「ここにビートがある」という目盛り。BPMの算出、シンク、クオンタイズ、ループやキューの吸着は、これに依存する（Serato、NI）。 |
| シンク（sync） | ソフトが2曲のテンポ（と、設定によってはビート位置）を自動で合わせる機能。ビートグリッドどうしを揃えることで動く。テンポだけを合わせる型（Traktor の Tempo Sync、djay の BPM のみ）と、テンポとビート位置を合わせる型（Traktor／rekordbox の Beat Sync、djay の BPM＆ビート）がある（NI、rekordbox マニュアル、djay）。 |
| キーロック（key lock、Pioneer では Master Tempo） | 速度を変えても音程（キー）が変わらないようにする機能。タイムストレッチという処理で実現され、音質の劣化を伴う（DDT、DJTT、Pioneer）。 |
| キー（key） | 曲の調。12の音 × 長調／短調で24ある（MIK）。 |
| Camelot ホイール | 24のキーを「1〜12の数字＋A（短調）／B（長調）」で表し、時計の文字盤のように並べた DJ 用の表記（MIK）。 |
| EQ（イコライザー）の帯域 | DJミキサーのEQは通常 LOW（低域）／MID（中域）／HIGH（高域）の3つのつまみ。LOW にはキックとベースライン、MID にはボーカルとメロディ類、HIGH にはハイハットやシンバルが入る（Pirate、DJ.Studio、MusicRadar ほか）。境目の周波数は資料と機種で違う（P25）。4バンドの機種もある。 |
| アイソレーター／キル | 最小にすると、その帯域を完全に消せる型のEQ。通常のEQは最小でも約−24〜−26dB までで、帯域が少し残る（P30）。 |
| ゲイン（トリム） | 各チャンネルの最上部にあるつまみ。EQやフェーダーの前で、曲ごとの入力レベルをそろえる（DDT、DJTT）。 |
| チャンネルフェーダー（ラインフェーダー） | 各チャンネルの音量を上げ下げするフェーダー。入力ゲインとマスターが適切なら、混ぜる（トランジション）ための操作に使う（Serato）。 |
| クロスフェーダー | 2つのチャンネルの間を左右に振って切り替えるフェーダー。素早く入れる・切るのによく使う。カーブ（効き方）を切り替えられる機種がある（DDT、Allen & Heath）。 |
| キューポイント（cue point） | 曲の中に付けておく目印。そこから再生を始めたり、すぐに呼び出したりできる。ホットキュー、メモリーキューなどの種類がある（NI、VirtualDJ）。 |
| トランジション（transition） | ある曲から次の曲へ移ること、またはその移り方。 |
| ベーススワップ（bass swap） | 入ってくる曲の低域EQを切って重ね、区切りで2曲の低域を入れ替える手法（P27）。 |
| キュー（cue）する／ヘッドホンでモニターする | 次の曲を、客に聞こえないヘッドホンで聞きながら準備すること。かかっている曲はスピーカーから、合わせる曲はヘッドホンで聞く構成が前提とされる（NI、Mixcloud）。 |

### 2.1 ダンストラックの区分の名前

資料によって名前が揺れるが、役割はほぼ共通している（詳しくは P14）。

| 名前 | 役割（資料の説明の要約） |
|---|---|
| イントロ | 曲の始まり。リズムや雰囲気を設定する。クラブ向けの曲では、ドラム中心で長い（DDT、MIK、MusicRadar）。 |
| ヴァース | 歌もの由来の区分。rekordbox の自動ラベルでは「他に当てはまらない区間」に付く（DDT、The Disc DJ Store）。 |
| プリコーラス | 緊張を高める部分。省略されることもある（DDT）。 |
| コーラス | 緊張の解放。rekordbox では盛り上がる区間（DDT、The Disc DJ Store）。 |
| ブリッジ | 大きな回帰の前に置く、対比のための新しい素材（DDT）。 |
| ブレイク／ブレイクダウン | 主要な要素（特にドラム）を抜いて、流れを止めたり対比を作ったりする部分。後で戻すために抜く（DDT、MIK、Cymatics）。 |
| ビルドアップ | クライマックスに向けて緊張を上げ続ける部分。フィル、ライザー、上昇するシンセなど（DDT、MusicRadar）。 |
| ドロップ | 大きな解放。ビルドアップやブレイクの後に来て、低音の効いたグルーヴが一気に入る。ポップのコーラスに当たる（DDT、MusicRadar）。 |
| アウトロ | 要素を徐々に引いて終える部分。クラブ向けの曲では、DJが抜けるための長く簡素なグルーヴ（DDT、MusicRadar）。 |

DDT は、歌もの由来の名前とフロアのエネルギー由来の名前を対応させている。プリコーラスとビルドアップはどちらも緊張を高め、コーラスとドロップはどちらも解放、ブリッジとブレイクはどちらも大きな回帰の前の対比である。

### 2.2 「フレーズ」の長さについて（この文書での決め方）

資料によって、「フレーズ」という言葉が指す長さが違う。

| 資料 | フレーズの長さ |
|---|---|
| djclass | 4小節（16拍）が1フレーズ。それが8小節（32拍）のセクションにまとまる |
| DDT（本『Rock The Dancefloor』） | 4小節または8小節（ほぼ必ず） |
| DDT（How To Mix、5つのトランジション記事） | 8小節 |
| DJTT 2014 | 16と32カウント（拍）。聞き取れる変化は32カウントごと |
| DJTT 2009 | 8・16・32カウント。大半は「32カウントの法則」 |
| DJTT（タグページ） | 16または32拍、またはそれ以上 |
| MIK | ダンス曲は32拍のフレーズ。32か64拍（8か16小節） |
| djkit | 32拍＝8小節（「32の法則」） |
| NI | 8〜16小節 |
| DJ.Studio | 8または16小節（ジャンルや曲で変わる） |
| Pioneer DJ ブログ | ハウスでは8か16小節 |
| cursa.app | 8／16／32小節 |
| Attack Magazine | 8または16小節（厳密な規則ではない） |
| Wikipedia（二次資料） | 取得できた保存コピーでは16小節（検索の抜粋では8〜16小節） |
| VirtualDJ | 16または32の単位（拍か小節かが要約では不明） |

同じ「8・16」という数字が、ある資料では拍、別の資料では小節を指していることにも注意が要る（1小節＝4拍なので、8小節＝32拍、16小節＝64拍）。

**この文書での作業上の定義：フレーズ＝8小節（32拍）のまとまり。16小節・32小節は、その2倍・4倍として扱う。**

理由：

1. 教材の中で最も多く名前が挙がるのが「32拍＝8小節」である（DJTT 2009／2014、MIK、djkit、DDT の2記事、cursa の表、Traktor の「Bars Per Phase＝8」の説明）。
2. 実測の研究と矛盾しない。実際のミックス1,557本を分析した Kim ら（2020）では、トランジションの長さとキューアウト位置の分布に32拍ごとの山があった。4人のDJの rekordbox のキュー点を調べた Argüello ら（2024）では、キュー点が8小節と16小節の倍数に集中していた。8小節は、この両方に共通する単位である。
3. ただし、Argüello ら（2024）では、最も多いフレーズ長は16小節、次が8小節だった。教材の「8小節が最も一般的」という見方とは、ここが食い違う（6章）。この文書では、16小節を「2フレーズ」と数えるので、どちらの見方とも整合する。
4. djclass の4小節や、DDT（本）の「4小節のフレーズ」は、この定義より短い。資料を読むときは、どの長さで「フレーズ」と言っているかを確かめる必要がある。

---

## 3. 原理

原理は5つのまとまりに分けた：時間をそろえる（P1〜P12）、構造をそろえる（P13〜P24）、帯域と音量を分け合う（P25〜P35）、和声をそろえる（P36〜P42）、流れを作る（P43〜P48）。

### 3.1 時間をそろえる（速さ、拍、小節の頭）

#### P1 2曲のテンポ（BPM）をそろえる

- **一文での原理**：2曲を同時に流すには、まず入ってくる曲のピッチ／テンポフェーダーを動かして、かかっている曲と同じBPMにする。
- **なぜそうなるか**：ピッチフェーダーは曲の再生速度を変える。2曲の速さが違うと、ビートの位置の差が時間とともにたまり、ずれていく（P2）。DDT は、良いビートミックスの3つの要素として「テンポを合わせる・ビートを合わせる・フレーズを合わせる」を挙げており、テンポはその最初にある。
- **数値や手順**：
  - NI（Traktor）：デッキAを再生し、デッキBをヘッドホンでキューする。Bのピッチフェーダーを動かして、BPM表示をAに合わせる。Bを1拍目にキューし、Aがミックス地点に来たらBを再生し、Bのチャンネルフェーダーを上げる。微修正は Tempo Bend。
  - Serato：ピッチスライダーを動かし、BPMとピッチ％を見ながら、かかっている曲のBPMに合わせる。一時キューポイントから繰り返し再生して、スライダーを微調整する。
  - DDT（手動の手順）：ピッチフェーダーを中央付近にし、2曲目を1拍目にキューする。1曲目が「1」に来たら再生する。ずれたらキューボタンで戻し、ピッチを直してやり直す。ずれるまでの時間が長くなるまで繰り返し、最後にジョグで位置を合わせてピッチを微調整する。
  - DDT（Learn to Beatmatch）：BPMカウンターは間違えることがあるので、手で合わせる技術が要る。ピッチを10%動かして変化が聞き取れるか試し、その後、振れ幅を小さくしながら正解に近づける。
  - VirtualDJ：まずテンポフェーダーで近づけ、「1」から再生し、小さな調整を重ねる。大きく動かさない。
  - 練習法（DDT）：自動シンクとスナップ／クオンタイズをオフにし、BPM表示を付箋で隠し、単純なハウスで、同じ曲2枚で練習する。
- **例外・条件**：キーロックなしでピッチフェーダーを動かすと、音程も変わる（P9）。
- **確度**：◎ — 教材は多数で一致。実際のDJセットでも、隣り合う区間のテンポ差は、シャッフルした並びやアルバムより小さかった（Kell & Tzanetakis 2013、5章）。
- **出典**：
  - [NI: Beatmatching](https://blog.native-instruments.com/beatmatching/) — Traktor での手順（BPMを合わせ、1拍目にキュー、再生、Tempo Bend で微修正）。
  - [Serato: Getting the Tracks in Time](https://support.serato.com/hc/en-us/articles/235191007-Getting-the-Tracks-in-Time) — ピッチスライダーで合わせ、一時キューからの再生を繰り返して微調整する手順。
  - [DDT: Beatmixing Part 2 – The three elements](https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/) — テンポ・ビート・フレーズの3要素と、手動の手順。
  - [DDT: Learn to Beatmatch](https://www.digitaldjtips.com/learn-to-beatmatch/) — BPMカウンターに頼らず耳で合わせ、調整幅を次第に小さくする。
  - [Hercules DJ Academy: Match the beat](https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing) — ピッチフェーダーで2曲を同じ速さにするのが前提。
  - [VirtualDJ: How to beatmatch by ear](https://virtualdj.com/articles/how-to-beatmatch-by-ear) — 近づけてから「1」で再生し、小刻みに調整する。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — ヴァイナルのピッチ幅と、CDJ・コントローラーでのテンポスライダーの使い方。
  - [Kell & Tzanetakis 2013（ISMIR）](https://archives.ismir.net/ismir2013/paper/000210.pdf) — 実際のDJセットで隣り合う区間のテンポ差が小さいことを測った。

#### P2 テンポの差は「ずれの広がり」として聞こえる。ずれる向きで、速い・遅いを判断する

- **一文での原理**：テンポが少しでも違うと、最初は揃っていたビートが、小節ごとにだんだん大きくずれていく。新しい曲が先に行くなら速すぎ、遅れるなら遅すぎである。
- **なぜそうなるか**：速さが違うと、ビートの位置の差が累積するため。
- **数値や手順**：
  - DDT：ずれは最初ごく小さいが、小節ごとに広がって混乱する。そうなったらキューに戻し、ずれと逆の向きに直す。
  - VirtualDJ：数小節流して、Bが先に行くならテンポを少し下げ、遅れるなら少し上げる。ピッチフェーダーは長期の補正、ジョグは短期の補正。ずれが繰り返し広がるならテンポが間違っている。
  - Wikipedia（二次資料）：新しい曲のビートが先に来るなら速すぎるのでピッチを下げ、後なら上げる。
  - Pirate：数拍でずれるならピッチを大きく、数小節かかるなら微調整する。
  - Hercules：ビートが揃った状態を最低20〜30秒、できればそれ以上保ってからフェードする。
- **例外・条件**：BPM表示が同じでも小さな調整が要ることがあり、長いミックスでは微調整が必要になる（Pirate）。
- **確度**：○ — 複数の教材で一致。ずれ方を測った研究は見つかっていない。
- **出典**：
  - [DDT: Learn to Beatmatch](https://www.digitaldjtips.com/learn-to-beatmatch/) — ずれが小節ごとに広がること、戻して逆向きに直すこと。
  - [VirtualDJ: How to beatmatch by ear](https://virtualdj.com/articles/how-to-beatmatch-by-ear) — ずれの向きで補正の向きを決める。フェーダー＝長期、ジョグ＝短期。
  - [Wikipedia: Beatmatching](https://en.wikipedia.org/wiki/Beatmatching) — 速い・遅いの判断と補正の向き（二次資料）。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — ずれる速さで調整幅を変える。BPMが同じでも微調整が要ることがある。
  - [Hercules DJ Academy: Match the beat](https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing) — 20〜30秒は揃った状態を保つ。

#### P3 拍の位置（フェーズ）は、テンポとは別に合わせる

- **一文での原理**：テンポが同じでも、ビートの位置がずれていれば合っていない。位置のずれはナッジ（ジョグで一瞬だけ速さを変える）で直し、テンポの誤差はピッチフェーダーで直す。
- **なぜそうなるか**：テンポは「速さ」、フェーズは「ビートがどこに落ちるか」で、別の量である。ナッジは一瞬だけ再生を速めたり遅らせたりして、位置だけを動かす。
- **数値や手順**：
  - DDT（Learn to Beatmatch）：ピッチベンドかジョグでBを少し前後にナッジして揃え、その後でピッチを近づける。2段階をこの順で行う。
  - VirtualDJ：ナッジは位置だけを直し、テンポは直さない。Bが先なら少し遅らせ、遅れていれば進める。
  - Pirate：ナッジは一瞬だけ速める、ドラッグは遅らせる。4分の1回転ほど動かして悪化したら逆向きにする。テンポが同じでビートだけずれているなら、ナッジとドラッグだけで合わせられる。
  - Mixcloud：合わせ方には「ナッジ」と「フェーダーを操作する（ride the fader）」の2つがあり、どちらも必要。
  - DDT（How To Mix）：キックが揃うようにナッジする。波形のピークや Traktor のフェーズメーターで目で確かめられる。
  - NI（Traktor マニュアル）：Tempo Sync はテンポだけをロックし、フェーズはロックしないので、ピッチベンドでフェーズを調整できる。Beat Sync ではフェーズがビートグリッドに固定される。
  - djay：2曲を再生した段階でずれているのは普通。デッキ2をナッジし、波形で確かめる。
- **例外・条件**：Beat Sync 中はフェーズがグリッドに固定されるので、ピッチベンドでフェーズは動かせない（NI）。何度もナッジが必要なら、テンポの設定が合っていない可能性がある、という記述は検索の抜粋（cursa.app）にしかなく、根拠にしていない。
- **確度**：○ — 多数の教材で一致。観察研究（Beamish ら 2004）は、ビートマッチを「テンポを揃え、位相を揃える（ダウンビートを合わせる）作業」と定義しているが、これは定義であって、この原理を測ったものではない。
- **出典**：
  - [DDT: Learn to Beatmatch](https://www.digitaldjtips.com/learn-to-beatmatch/) — まずナッジで位置、次にピッチ、の順。
  - [DDT: Beatmixing Part 2](https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/) — ナッジで位置を揃えた後、小さなピッチ調整。
  - [VirtualDJ: How to beatmatch by ear](https://virtualdj.com/articles/how-to-beatmatch-by-ear) — ナッジは位置だけ、テンポは直らない。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — ナッジとドラッグの定義、4分の1回転の試し方。
  - [Mixcloud: A guide to beatmatching](https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/) — ナッジとフェーダー操作の使い分け。
  - [Hercules DJ Academy: Match the beat](https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing) — Bを一時的に速く・遅くして合わせる。BがAより前か後かを聞き分けるのが難しい。
  - [DDT: How to mix](https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/) — 波形やフェーズメーターで揃いを確かめる。
  - [NI: Traktor Play User Guide – Beat matching and sync](https://docs.native-instruments.com/online-guides/traktor-play-user-guide/en/beat-matching-and-sync) — Tempo Sync と Beat Sync の違い（フェーズをロックするか）。
  - [djay: Mixing tracks](https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks) — djay での手動ビートマッチの手順。
  - [Beamish ら 2004（CHI）](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p327.pdf) — ビートマッチを「テンポを揃え、位相を揃える作業」と定義。

#### P4 拍だけでなく、小節の頭（ダウンビート）をそろえる。入れる曲は「1」から、かかっている曲の「1」で始める

- **一文での原理**：拍が重なるだけでは足りず、小節の1拍目どうし（さらにはフレーズの頭どうし）を合わせる。
- **なぜそうなるか**：ダンス音楽は4拍＝1小節、複数小節＝フレーズで作られ、新しい要素はフレーズの頭の1拍目で入る。拍だけ揃って小節がずれると、キックは重なっても曲の構造がぶつかる。DDT は、拍だけ合わせて小節を合わせないとひどい音になると述べる。
- **数値や手順**：
  - DDT（Part 1: Timing）：4小節フレーズなら「1,2,3,4 / 2,2,3,4 / 3,2,3,4 / 4,2,3,4」と、小節の番号を頭に付けて数える。
  - DDT（Learn to Beatmatch）：Bのキューポイントを、小節の1拍目で、かつフレーズの頭に置く。
  - NI：各曲の最初のビート（ダウンビート）にキューを置き、Bを8小節のまとまりの頭から始める。
  - Mixcloud：キューする曲の小節の1拍目を見つけ（最初に聞こえる拍とは限らない）、そこで待ち、かかっている曲がダウンビートに来たら再生する。
  - Pirate：キックを手がかりに最初の4/4の拍を探し、はっきりした4/4がないイントロは飛ばす。
  - MIK：波形では音が大きい部分に打楽器が含まれ、ビートが聞こえる前に見える。
- **例外・条件**：
  - ヒップホップやポップは8または16拍と短いイントロが多く、8または16拍前から重ねる、イントロをループする、という扱いが紹介されている（MIK）。
  - 3/4拍子の曲は、テンポを25%下げると4/4のフレーズに収まる、という例がある（DDT）。ライブ録音のロックなどは拍子が違うことが多い（DDT）。
- **確度**：◎ — 教材は多数で一致。実測は間接的：熟練DJが小節の頭に頭出ししていたこと（Beamish ら 2004、6人の観察）、拍が揃っていないトランジションが「悪い」と評価されたこと（Bittner ら 2017）、キュー点がフレーズ単位に集まること（Kim ら 2020、Argüello ら 2024）。
- **出典**：
  - [DDT: Beatmixing Part 1 – Timing](https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-1-timing/) — 小節・ダウンビート・フレーズの数え方と、小節を合わせないときの問題。
  - [DDT: Learn to Beatmatch](https://www.digitaldjtips.com/learn-to-beatmatch/) — キューは小節の1拍目でフレーズの頭。拍子の違う曲の例。
  - [DDT: How to mix](https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/) — 4拍＝1小節、セクションは通常8小節で、その頭に合わせる。
  - [NI: Beatmatching](https://blog.native-instruments.com/beatmatching/) — ダウンビートにキューし、8小節の頭から。
  - [Mixcloud: A guide to beatmatching](https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/) — 最初に聞こえる拍が1拍目とは限らない。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — フレーズの頭にキューし、最初のはっきりした4/4の拍を探す。
  - [MIK: Beyond Beatmatching 第5章](https://mixedinkey.com/?p=813) — 32拍フレーズと、フレーズの頭から始める基本。
  - [djay: Mixing tracks](https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks) — 小節の頭で再生する。
  - [Beamish ら 2004（CHI）](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p327.pdf) — 熟練DJが視覚の目印を小節の頭出しに使ったという観察。
  - [Bittner ら 2017（ISMIR）](https://archives.ismir.net/ismir2017/paper/000086.pdf) — 拍が揃っていないトランジションが「悪い」と評価された。

#### P5 合っている音と、ずれている音を聞き分ける（フラム、ギャロップ、位相の打ち消し）

- **一文での原理**：合っていれば2つのキックが1つの太いキックに聞こえる。ずれていれば、ずれの大きさに応じて、別々の拍が走る「ギャロップ」、「バブーン」と2つに割れる「フラム」、ジェット音のような「フランジング」、ビートの消失などが聞こえる。
- **なぜそうなるか**：MIK の説明では、2つの波が同時に山を持てば足し合わさり、ずれていれば打ち消したり強め合ったりする。
- **数値や手順**：
  - MIK：ビートマッチしていても、ドラムが数ミリ秒ずれるとフラムになり、プロのDJは数ミリ秒のずれにも気づく。位相が大きくずれるとギャロップ、小さいが完全でないとフランジング、ビートの消失、ある拍だけ極端に大きくなる現象が起きる。直すには、ソフトのフェーズ調整ボタンや、CDデッキのプラッターのナッジを使う。うまくいくと2つのビートは区別できなくなる。ミキサーの低域EQを下げると、位相の問題が和らぐ。
  - VirtualDJ：フラム（2つのキックが別々に聞こえる）は、テンポがまだ遠いサイン。小さなずれはナッジで直せる。ハイハットやクラップの方が、キックよりずれを見つけやすい場合がある。
  - DDT（Part 2）：ずれると、ハウスの1小節に4拍ではなく8拍が聞こえる。
  - NI：同期が外れた状態は「トレインレック（列車事故）」と呼ばれ、Bを最初のビートに戻してやり直す。
  - Pirate：キックとハイハットを聞いて、どちらが前か後ろかを判断する。
- **例外・条件**：位相の打ち消しは、曲の音色（キックとベースの関係）に依存する、という記述はフォーラムの抜粋だけで、根拠にしていない。
- **確度**：△ — 詳しい説明は MIK の1冊（2ページ）だけで、他の教材は部分的に重なる程度。「ギャロップ」という語は MIK にしか見つからなかった。フラムの原因の説明が資料で違う（6章）。
- **出典**：
  - [MIK: Beyond Beatmatching 第5章](https://mixedinkey.com/?p=813) — ギャロップ、フラム、フランジング、ビートの打ち消しの説明。
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — 上と同じ章の別URL。
  - [VirtualDJ: How to beatmatch by ear](https://virtualdj.com/articles/how-to-beatmatch-by-ear) — フラム＝テンポが遠いサイン、広がるずれ＝テンポの誤り。
  - [DDT: How to mix](https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/) — テンポが違うと拍が互いに引き離される。
  - [NI: Beatmatching](https://blog.native-instruments.com/beatmatching/) — 「トレインレック」という用語。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — 揃っているときの聞こえ方。
  - [DDT: Beatmixing Part 2](https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/) — ずれると1小節に8拍が聞こえる。

#### P6 ビートグリッドとシンク：ソフトは「グリッドどうし」を揃えている

- **一文での原理**：シンクは、曲の音そのものではなく、ソフトが解析して置いたビートグリッドどうしを揃えることで動く。
- **なぜそうなるか**：ソフトは、曲の最初のビートの位置とテンポを推定し、その格子を曲全体に敷く。BPMの算出、シンク、クオンタイズ、キューやループの吸着は、すべてこの格子に依存する。
- **数値や手順**：
  - Serato：グリッドは波形上のビート位置を示す線。シンクを押すと、これらの線が揃うように合わされる。
  - Thomann：グリッドはバスドラムとスネア／クラップの付近に自動で置かれる。ソフトは最初の小節のレベルの山からグリッドを見つけ、曲全体に複製する。
  - rekordbox マニュアル：Beat Sync をオンにすると、BPMとビート位置がマスターのデッキに自動で合う。使う前に、曲を解析しておく必要がある。
  - NI（Traktor マニュアル）：グリッドはグリッドマーカーの集まりで、各マーカーが次のマーカーまでのテンポを決める。Tempo Sync はテンポだけ、Beat Sync はテンポとフェーズを（グリッドに対して）固定する。
  - NI（ビートグリッド入門）：解析時に鋭い立ち上がり（トランジェント）から最初のビートを見つけ、4/4を仮定してマーカーを置く。
  - djay：BPMのみのシンクはテンポだけを合わせ、ビート位置は手動のまま。BPM＆ビートのシンクはグリッドも揃える。揃える単位は1拍または4拍（小節）を選べる。テンポがかなり違う場合、シンクはBPMの数字よりも音楽的に合うことを優先する。
- **例外・条件**：グリッドが間違っていれば、シンクも間違う（P7）。Beat Sync のフェーズはグリッドに固定され、実際の拍に固定されるわけではない（NI）。
- **確度**：○ — メーカーの文書を含む複数資料で一致。
- **出典**：
  - [Serato: Beatgrids in Serato DJ](https://support.serato.com/hc/en-us/articles/202856014-Beatgrids-in-Serato-DJ) — グリッドの定義と、シンクがグリッドに頼ること。
  - [Thomann: How to edit beatgrids manually](https://www.thomannmusic.com/blog/learn/how-to-edit-beatgrids-manually-and-why-you-should-do-it/) — グリッドの置かれ方と、BPM算出・シンクへの利用。
  - [rekordbox マニュアル（manualslib 転載）](https://manualslib.com/manual/1135837/Pioneer-Rekordbox.html?page=168) — Beat Sync と、解析が前提であること。
  - [NI: Traktor Play User Guide – Beat matching and sync](https://docs.native-instruments.com/online-guides/traktor-play-user-guide/en/beat-matching-and-sync) — グリッドマーカーの定義、Tempo Sync と Beat Sync の違い。
  - [NI: A beginner's guide to beatgridding](https://blog.native-instruments.com/a-beginners-guide-to-beatgridding-with-traktor/) — 解析がどうグリッドを置くか。
  - [djay: How does sync work](https://help.algoriddim.com/topic/using-djay/how-does-sync-work) — Beat Sync と BPM のみの違い、テンポが大きく違うときの考え方。

#### P7 グリッドは外れることがある。確かめて、直すか、耳で合わせる

- **一文での原理**：自動解析のグリッドは、テンポが揺れる曲や構造が変わる曲で外れるので、シンクを信じ切らず、グリッドを確かめ、必要なら直すか、耳で合わせる。
- **なぜそうなるか**：自動解析は、1つの一定のテンポと拍子を仮定して格子を敷くため、人が叩くドラムの揺れやテンポの変化に追いつけない。
- **数値や手順**：
  - Thomann が挙げる典型的な失敗：①テンポや構造の変化、②シャッフルのビートで倍テンポや誤ったBPM（例：130のところを97と表示）、③イントロやフィルの拍をダウンビートと誤認、④立ち上がりの柔らかいドラム、⑤わざと後ろにずらしたグルーヴ、⑥メトロノームなしのライブドラム。
  - Serato：グリッドの開始が最初のビートでなければ、消して最初のビートに置き直す。テンポの変化には、主要な立ち上がりごとにマーカーを置く（Beat Warp Marker）。
  - NI：グリッドがクラップに置かれる、1拍ずれる、などはグリッドを動かす。倍／半テンポ（例：ダブステップの70／140）は ×2／÷2 ボタンで切り替える。グリッドに同期したメトロノームで確かめる。
  - djay：ダウンビートが3拍目などに割り当てられることがあるので、グリッドをずらして設定する。テンポが変わる曲はアンカーポイントで補正する。
  - rekordbox（Point Blank の紹介ページ）：テンポが変わる曲は Dynamic モードで再解析し、メトロノームで確かめ、手でグリッドの間隔を伸縮する。手間が大きいので費用対効果を判断する。現場に出る前に直す。
  - Thomann：全部を直すのが大変なら、実際にミックスする部分（イントロ、アウトロなど）だけ直す。
  - VirtualDJ／Mixcloud：グリッドが信用できない曲（ライブドラム、歪んだヴァイナル）は、耳で合わせ、短いブレンドにする。
- **例外・条件**：djay がテンポの変わる曲には「ダイナミック」グリッド、一定の曲には「ストレート」グリッドを自動で使う、という説明は検索の抜粋でしか確かめていない。
- **確度**：○ — 多数の資料で一致。ライブドラムの曲を実際にどう耳で合わせるかの詳しい手順は、VirtualDJ と Mixcloud 以外に見つからなかった。
- **出典**：
  - [Thomann: How to edit beatgrids manually](https://www.thomannmusic.com/blog/learn/how-to-edit-beatgrids-manually-and-why-you-should-do-it/) — グリッドが外れる6つの典型と、直し方の考え方。
  - [Serato: Beatgrids in Serato DJ](https://support.serato.com/hc/en-us/articles/202856014-Beatgrids-in-Serato-DJ) — ライブドラムなどで外れること、テンポ変化への追従。
  - [NI: A beginner's guide to beatgridding](https://blog.native-instruments.com/a-beginners-guide-to-beatgridding-with-traktor/) — 倍／半テンポ、位置の誤り、揺れるテンポ。
  - [djay: Beatgrid editor](https://help.algoriddim.com/user-manual/djay-ios/dj-tools/beatgrids-bpm-sync/beatgrid-editor) — ダウンビートの誤り、アンカーポイント、倍／半の訂正。
  - [DDT: Learn to Beatmatch](https://www.digitaldjtips.com/learn-to-beatmatch/) — ライブ録音のテンポの揺れと、DAWでの補正。
  - [VirtualDJ: How to beatmatch by ear](https://virtualdj.com/articles/how-to-beatmatch-by-ear) — グリッドが当てにならない曲は耳で。
  - [Mixcloud: A guide to beatmatching](https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/) — テンポが一定でない曲は耳で。
  - [rekordbox: Point Blank DJ programmes](https://rekordbox.com/en/connect/pointblank/dj-programmes/) — テンポが変わる曲のグリッド修正の流れ（動画の紹介ページ）。

#### P8 耳で確かめる。シンクは道具として使う

- **一文での原理**：手でビートを合わせる技術を学び、シンクは道具として使う、という立場の教材が多いが、手動のビートマッチはもう必須ではないとする資料もある。
- **なぜそうなるか**：P7 のとおり、シンクはグリッドに頼るので、グリッドが外れた曲では役に立たない。
- **数値や手順**：
  - Mixcloud：シンクを使うのは普通で問題ないが、手動のビートマッチも学ぶべき。
  - Wikipedia（二次資料）：現代の機材の多くにシンクがあり、手動のビートマッチは必須ではなくなった。
  - VirtualDJ：ライブドラムや大きなテンポ変化のある曲は、基礎が身につくまで避ける。15分の集中練習、30秒のブラインドマッチなどの練習を勧める。
  - DDT：同じ曲2枚での練習を勧める。
  - NI、Mixcloud：かかっている曲をスピーカーで、合わせる曲をヘッドホンで聞く構成を前提にする。
- **例外・条件**：実測の研究では、観察結果が分かれる。熟練DJ 6人は、ターンテーブル上の視覚的な目印をビートの確認に使わず、耳に頼った（Beamish ら 2004）。一方、DVS（デジタル・ヴァイナル・システム）を使うプロ4人のうち2人は、ヘッドホンをほとんど使わず、画面の情報だけでミックスしていた（Heller & Borchers 2014）。
- **確度**：△ — 教材の立場が分かれ（6章）、実測の観察も逆向きの結果が出ている。どちらの研究も人数が少ない（6人、4人）。
- **出典**：
  - [Mixcloud: A guide to beatmatching](https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/) — シンクの使用は問題ないが手動も学ぶべき。
  - [Wikipedia: Beatmatching](https://en.wikipedia.org/wiki/Beatmatching) — 手動のビートマッチは必須でなくなった（二次資料）。
  - [VirtualDJ: How to beatmatch by ear](https://virtualdj.com/articles/how-to-beatmatch-by-ear) — 練習の仕方と、難しい曲を避けること。
  - [NI: Beatmatching](https://blog.native-instruments.com/beatmatching/) — スピーカーとヘッドホンを使い分ける構成。
  - [Beamish ら 2004（CHI）](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p327.pdf) — 熟練DJは耳でビートマッチを確かめた。
  - [Heller & Borchers 2014（NIME）](https://almeida.informatik.rwth-aachen.de/publications/heller2014b.pdf) — DVS の DJ 4人中2人が視覚情報だけでミックスした。

#### P9 速度を変えると音程も変わる。キーロックは音程を保つが、音質が落ちる

- **一文での原理**：キーロック（マスターテンポ）なしで速度を変えると、音程（キー）も一緒に変わる。キーロックをオンにすると音程を保てるが、デジタル処理のため音質が落ちる。
- **なぜそうなるか**：再生速度を上げると音は高く、下げると低くなる（レコードの回転数を変えるのと同じ）。キーロックは、タイムストレッチ（波形を切り貼りして伸縮する処理）で、速度を変えても音程が同じに聞こえるようにする（DJTT）。DDT は「その場でリサンプルする」と説明しており、仕組みの表現が資料で違う（6章）。
- **数値や手順**：
  - テンポ約6%の変化で、約1半音変わる（DDT、DJTT）。例：Cの曲を6%下げるとBになる（DDT）。Pioneer のコミュニティ投稿（ユーザーの回答）は、A4＝440Hz を＋6%すると466.16Hz（B♭4）、6%は80BPMなら約84.8BPM、130BPMなら約137.8BPMにあたると計算する。mixgraph は1半音＝5.95%とする。
  - Pioneer（CDJ-2000NXS2 マニュアル）：Master Tempo をオンにすると、テンポスライダーで速度を変えても音程は変わらない。音はデジタル処理されるため音質が下がる。設定は電源を切っても記憶される。
  - DDT：キーロックは約±6%以内、素材が単純なときに最もよく効く。元のテンポから遠いほど劣化が目立つ。ミックスの間だけキーロックを使い、曲が入ったらテンポを徐々に0%に戻してキーロックを切る（約1分以内）、という使い方を勧める。
  - 劣化の限界の数値は資料と版で違う：古いマスターテンポは約±5%を超えるとアーティファクトが目立ち、Traktor Pro 2 は約±30%まで持った（DJTT 2014 の比較）、Serato は約8%まで（Crossfader）。
  - 呼び名：rekordbox／CDJ では MT、Serato は音符のボタン（Crossfader）。
- **例外・条件**：ヴァイナル＋タイムコード（DVS）では、CDJ 側の Master Tempo をオフにし、ソフトのキーロックを使う（Crossfader）。
- **確度**：◎ — 「速度を変えると音程が変わる」「キーロックで保てる」「音質が落ちる」は多数の資料で一致。実際のミックス24,202曲のうち移調されていたのは2.5%だけで、著者はこれを「DJはキーロックを入れたまま使っている」と解釈している（Kim ら 2020）。ただし、これはキーロックのオン・オフを直接見たのではなく、ピッチが変わっていないことからの推論である。劣化の限界の数値は△。
- **出典**：
  - [DDT: Keylocking for beginners](https://www.digitaldjtips.com/keylocking-dj-beginners/) — 6%≒1半音、キーロックの推奨範囲と音質の劣化。
  - [DJTT: Keylock in DJ softwares compared（2014）](https://djtechtools.com/2014/03/16/keylock-in-dj-softwares-compared-serato-dj-traktor-pro-virtual-dj/) — 6%と半音の関係、タイムストレッチの仕組み、ソフト別の劣化の比較。
  - [Pioneer: CDJ-2000NXS2 マニュアル](https://docs.pioneerdj.com/Manuals/CDJ_2000NXS2_DRI1290A_manual/?Page=21) — Master Tempo の動作と、音質が下がるという注記。
  - [Crossfader: Key lock](https://wearecrossfader.co.uk/blog/key-lock/) — 名称、Serato の約8%、DVS での注意。
  - [DDT: How to change tempo in DJ sets](https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/) — 元のテンポに近い再生が望ましく、ミックス後にキーロックを切る。
  - [Mixcloud: A guide to beatmatching](https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/) — ピッチを変えるとキーも変わる。
  - [Pioneer DJ コミュニティ投稿](https://community.pioneerdj.com/hc/en-us/community/posts/22976661955097/comments/22982249986329) — 6%と半音の計算例（ユーザーの回答で、公式文書ではない）。
  - [mixgraph: Key lock](https://www.mixgraph.io/glossary/key-lock) — 1半音＝5.95%（ツール系サイト、二次資料）。
  - [Kim ら 2020（ISMIR）](https://arxiv.org/pdf/2008.10267) — 実際のミックスで移調は2.5%だけ。

#### P10 曲のテンポは、元から大きく動かさない

- **一文での原理**：曲を元のテンポから大きく動かさない。資料の目安はおおむね数%（4〜6%）か、数BPMである。
- **なぜそうなるか**：ピッチを動かすと音程が変わり（約6%で半音）、キーロックを使っても、動かす幅が大きいと音質が落ちる（P9）。
- **数値や手順**（資料ごとに基準が違う）：

  | 資料 | 目安 |
  |---|---|
  | DDT（Part 2） | テンポ合わせは約±4%以内。ハウスなら片側約5BPM |
  | DDT（テンポ変更の7つのコツ） | 上下5%以内（著者は4%を好む）。簡易版は上下5BPM（計10BPM幅）。100BPMなら95〜105 |
  | Point Blank（MusicRadar 掲載） | CDJ をデフォルトの±10%ではなく±6%にして、より正確に合わせる |
  | Pirate | 2曲が±10BPM以上離れると、片方が速すぎ／遅すぎに聞こえることがある。例として5BPM以内の曲選び |
  | djay | 初心者は同じ雰囲気で2〜5BPM以内から |
  | DDT（キーロック入門） | キーロックは約±6%以内で最もよい |
  | Pioneer CDJ マニュアル | テンポスライダーの可動域は±6／±10／±16／WIDE。調整単位は±6で0.02%、±10と±16で0.05%、WIDEで0.5%。WIDEは±100%（−100%で停止）。電源を入れたときは±10% |
  | Mixcloud／Pirate | ヴァイナルのピッチフェーダーは通常±8 |

  - 可動域を狭くすると精度が上がる理由について、Point Blank は「より正確に合わせられる」とだけ述べる。CDJ マニュアルでは、狭い範囲ほど調整単位が細かい（±6で0.02%）。
- **例外・条件**：これらは目安で、ジャンル、曲、ミックスの長さで変わる。Wikipedia と DDT のテンポ変更の記事は、数値の上限を明言していない。
- **確度**：◎ — 「数%〜数BPMの範囲に収める」という大枠は教材で一致し、実際のミックスでも元の曲からのテンポ変更は5%未満が86.1%、10%未満が94.5%、20%未満が98.6%だった（Kim ら 2020）。具体的な上限の数値は△（資料ごとに違う）。
- **出典**：
  - [DDT: Beatmixing Part 2](https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/) — ±4%、ハウスで約5BPM。
  - [DDT: 7 insider tips for exciting tempo changes](https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/) — 5%（好みは4%）、5BPM。
  - [MusicRadar: Using CDJs on a 6% range（Point Blank）](https://musicradar.com/tuition/tech/using-cdjs-on-a-6-range-578220) — CDJ を±6%で使うヒント（2013年）。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — ±10BPM、ヴァイナル±8%。
  - [djay: Mixing tracks](https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks) — 2〜5BPM。
  - [DDT: Keylocking for beginners](https://www.digitaldjtips.com/keylocking-dj-beginners/) — キーロックは±6%以内。
  - [Pioneer: CDJ-2000NXS2 マニュアル](https://docs.pioneerdj.com/Manuals/CDJ_2000NXS2_DRI1290A_manual/?Page=21) — 可動域と調整単位。
  - [Mixcloud: A guide to beatmatching](https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/) — ヴァイナルのピッチ幅。
  - [Kim ら 2020（ISMIR）](https://arxiv.org/pdf/2008.10267) — 実際のミックスでのテンポ変更幅の分布。

#### P11 BPMがちょうど2倍・半分の曲どうしは、混ぜられる

- **一文での原理**：BPMがちょうど2倍／半分の曲は、片方の1拍がもう片方の2拍に当たるので、テンポ差が大きくてもビートが揃う。ただし小節の数え方を換算する。
- **なぜそうなるか**：片方の1拍が、もう片方の2拍に対応し、ビートが周期的に重なるため。
- **数値や手順**：
  - DDT：例は120と60、70と140。遅い曲の1小節＝速い曲の2小節（60BPMの1小節＝120BPMの2小節）。フレーズの数え方も合わせる（60BPMの4小節と120BPMの8小節）。多くの場合なめらかに混ざるが、保証ではない。
  - DDT（7つのコツ）：155BPM以上なら、ちょうど半分のBPMの曲にミックスするとビートが合う（156→78、ダブステップからヒップホップへ）。
  - Pirate：80と160BPMのようにビートマッチできる。ドラムンベースでよくある。
  - Pioneer DJ ブログ（複数のDJの実践）：DJ RINA は110→55、120→60、130→65。DJ Vice は128BPMのハウスを64BPMのヒップホップへ。object blue は75BPMの曲を150BPMとして数える。rekordbox の「read at half tempo」が便利。
  - 倍／半のBPMの誤認識は、×2／÷2 ボタンで直す（P7）。
- **例外・条件**：聞こえ方（遅く感じるか、速く感じるか）で相性が変わる。Ivy Lab は、重いハーフタイムの曲から速いダブルタイムの曲への移行は耳障りになることがあると述べる（Pioneer DJ ブログ）。ダンスフロアに向くかは意見が分かれる（6章）。
- **確度**：○ — 概念は複数資料で一致。小節の換算は DDT の1記事だけ。
- **出典**：
  - [DDT: How to mix using half-time and double-time BPMs](https://www.digitaldjtips.com/how-to-mix-using-half-time-and-double-time-bpms/) — 小節の換算と手順。
  - [DDT: 7 insider tips for exciting tempo changes](https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/) — 155BPM以上での半分のテンポ。
  - [Pirate: How to beatmatch](https://pirate.com/en/blog/how-to-beatmatch/) — 80と160の例。
  - [Pioneer DJ ブログ: ハーフ／ダブルタイム](https://blog.pioneerdj.com/?p=959) — 複数のDJの実践と注意。
  - [DDT: How to change tempo in DJ sets](https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/) — 倍数ミックスはダンスフロアよりラウンジ・バー・ラジオ向き、という見方。

#### P12 テンポが大きく離れた曲は、ピッチだけで無理に合わせない

- **一文での原理**：段階的に変える、中間で出会う、ループやブレイクで隠す、ビートミックスをやめてカットやドロップで切り替える、半分／倍テンポを使う、などの手がある。
- **なぜそうなるか**：大きくピッチを動かすと、音程や音質に響くため（P9、P10）。
- **数値や手順**：
  - 50%ルール（DDT）：2曲の中間で合わせる。例：120→126なら123で。
  - 段階的な変更（DDT）：約30秒ごとに1BPMずつ、かかっている曲を動かして次の曲に近づける（例：130→125）。
  - キーロックを使った速い変更（DDT）：キーロックをオンにして約10秒で一気に動かし、コーラスが終わった後で次の曲を合わせる。人は変化そのものに注意が向くので気づかれにくい。
  - 変更を目立たせない（DDT）：拍の頭ではなく、目立たない位置で小さく動かす。
  - パーカッションのループ（DDT）：キーロックしたループを合わせ、かかっている曲の終わりでテンポを変えてから新しい曲を入れる。
  - ビートミックスをやめる（DDT）：フックやドロップで切り替える、アカペラを新しいテンポで置く、ビートのないブレイクにカットする。
  - Pioneer DJ ブログ：ループして遅くする、スライダーをゆっくり動かす、Master Tempo をオフにする、エコーで抜く、ホットキュー、編集、サンプリング。曲の中でテンポが切り替わる曲（100→130など）を集めておくDJもいる。
  - djay のシンクは、テンポが大きく違うときは数字よりも音楽的に合うことを優先する。
- **例外・条件**：テンポを大きく変えるかどうかはDJの好みとジャンル次第で、一定のBPMで通すDJもいる（DDT）。
- **確度**：△ — 方向性は複数資料で一致するが、個々の手法の多くは1つの資料（主に DDT）だけが述べている。
- **出典**：
  - [DDT: 7 insider tips for exciting tempo changes](https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/) — 50%ルール、段階的な変更、ビートミックスをやめる方法。
  - [DDT: How to change tempo in DJ sets](https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/) — 30秒に1BPM、キーロックを使った速い変更、パーカッションのループ。
  - [Pioneer DJ ブログ: ハーフ／ダブルタイム](https://blog.pioneerdj.com/?p=959) — 複数のDJの具体的な手法。
  - [djay: How does sync work](https://help.algoriddim.com/topic/using-djay/how-does-sync-work) — テンポが大きく違うときのシンクの考え方。

### 3.2 構造をそろえる（フレーズ、曲の区分、どこで重ねるか、つなぎの長さと型）

#### P13 曲は「拍→小節→フレーズ→セクション」の階層でできていて、変化はフレーズの頭で起きる

- **一文での原理**：4/4のダンス音楽では、4拍が1小節、複数の小節が1フレーズ、フレーズが集まってセクションになり、新しい要素の追加や撤去はフレーズの頭で起きる。だからDJは拍ではなくフレーズの単位で数える。
- **なぜそうなるか**：
  - 作る側が、一定の間隔（8または16小節ごと）で要素を足したり引いたりする習慣があり、聞く人もその規則性を予期する。DJもその規則性に頼る（Attack Magazine）。
  - MIK は、フレーズを文、拍を単語にたとえる。フレーズごとにシンバルのクラッシュやメロディの開始などの新しい要素が入る。
  - 自動DJの論文の解説（lenvdv、個人ブログ）は、セクションの境界は必ずダウンビートに一致し、区切りはフレーズの整数倍なので、フレーズの途中から始まることはない、と説明する。
- **数値や手順**：
  - 1小節＝4拍（MIK、DJ.Studio、DDT、djclass ほか）。
  - 「32拍（8小節）ごとに何かが変わる」という「32の法則」が最も広く語られる（DJTT、MIK、djkit）。フレーズの長さの資料ごとの違いは2.2節の表を参照。
  - cursa の目安：8小節＝小さな変化（パーカッションの追加やフィル）、16小節＝ブロック、32小節＝長いビルドなど。
  - ジャンル差：ハウス／テクノ系は32拍（8小節）、あるいは8〜16小節。ヒップホップ／ポップはダンス系より短く、イントロは8または16カウント程度（MIK、DJTT 2009、DJ.Studio）。DJ 向けではない制作の解説（audio.com）は、ラップ曲のヴァースは16小節が標準、フック8小節、イントロ・アウトロ4〜8小節と書く。djkit は、32の法則が最もよく合うのはハウス・テクノ・トランス・ドラムンベース・EDMで、ヒップホップ、オープンフォーマット、古いディスコではそれほど厳密でないと言う。
  - 練習（DDT）：方眼紙の1マスを4小節または8小節として、曲を数えながらセクション名を書き込む。
- **例外・条件**：
  - 規則から外れる曲もある。Attack Magazine の Daft Punk「Da Funk」の分析は、主に8小節の回転で、例外として4小節の区間があると確認している。
  - 経験を積むと、意識して数えずに、変化が来るのを感じるようになる（MIK、djkit）。
  - 今回の資料はすべて4/4が前提。
  - ドラムンベースのフレーズの長さ（小節数）そのものは、資料が見つからなかった。
- **確度**：◎ — 「4拍＝1小節」「8小節＝32拍で何かが変わる」は教材で一致。実測では、トランジションの長さとキューアウト位置に32拍ごとの山があり（Kim ら 2020）、DJが付けたキュー点は8小節・16小節の倍数に集中していた（Argüello ら 2024）。フレーズの厳密な長さは△（2.2節、6章）。
- **出典**：
  - [DDT: Rock The Dancefloor の章（?p=2761580）](https://www.digitaldjtips.com/?p=2761580) — 拍・小節・フレーズ・ダウンビートの定義。フレーズはほぼ必ず4か8小節。
  - [MIK: Visualize the structure of dance music](https://mixedinkey.com/book/visualize-the-structure-of-dance-music) — 4拍＝1小節、フレーズは通常32か64拍、各フレーズは固有の要素で始まる。
  - [MIK: Beyond Beatmatching 第4章](https://mixedinkey.com/?p=800) — フレーズは32〜64拍（8〜16小節）。
  - [djclass: Phrasing and song structure](https://djclass.net/learn/phrasing-and-song-structure) — 4小節＝16拍のフレーズが、8小節のセクションにまとまる。
  - [djkit: The rule of 32](https://www.djkit.com/blogs/news/djing-rule-of-32) — 32拍＝8小節、ジャンルによる合い方の違い。
  - [DJTT 2014: Why you must understand phrasing](https://djtechtools.com/2014/11/16/how-to-dj-101-why-you-must-understand-phrasing/) — 16・32カウント、可聴の変化は32カウントごと。
  - [DJTT 2009: Phrasing the perfect mix](https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/) — 8・16・32カウント、大半は32カウントの法則。
  - [DJTT: phrase-mixing タグ](https://djtechtools.com/amp/tag/phrase-mixing/) — フレーズは16または32拍、あるいはそれ以上。
  - [NI: Phrase mixing](https://www.native-instruments.com/blogs/blog/phrase-mixing) — フレーズは一般に8〜16小節。
  - [DJ.Studio: Phrasing in DJ mixing](https://dj.studio/blog/phrasing-dj-mixing) — 8または16小節、ヒップホップは短い。
  - [cursa.app: Bars, phrasing and starting on the one](https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one) — 8／16／32小節の目安表。
  - [Attack Magazine: 4 ways to break out of the loop](https://www.attackmagazine.com/technique/tutorials/4-ways-to-break-out-of-the-loop/) — 8か16小節のまとまり（厳密な規則ではない）。
  - [Attack Magazine: Daft Punk「Da Funk」](https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/) — 主に8小節、例外の4小節区間。
  - [lenvdv: Auto DJ（ブログ）](https://lenvdv.github.io/2018-03-20-autodj) — 階層と、境界がダウンビートに一致するという考え方。
  - [audio.com: Rap song structure](https://audio.com/blog/rap-song-structure) — ラップ曲の構造（制作の解説で、DJ の混ぜ方の根拠ではない）。
  - [Kim ら 2020（ISMIR）](https://arxiv.org/pdf/2008.10267) — 32拍ごとの山。
  - [Argüello ら 2024（ISMIR）](https://arxiv.org/pdf/2407.06823) — キュー点が8・16小節の倍数に集中。

#### P14 ダンストラックは、エネルギーを上げ下げする少数の区分の連なりである

- **一文での原理**：クラブ向けの曲は、おおむね「イントロ →（ブレイクダウン → ビルドアップ → ドロップ）を1〜2回 → アウトロ」という形でできている。ポップのヴァース／コーラスとは別系統の名前も使われる。
- **なぜそうなるか**：抜いてから戻すことで、戻る瞬間のインパクトを作る（P15）。DDT は、歌もの由来の区分とエネルギー由来の区分を、緊張と解放の役割で対応させている（2.1節）。
- **数値や手順**（並び方と小節数の例）：
  - Attack Magazine（ダンス）：イントロ → ブレイクダウン1 → ドロップ1 → ブレイクダウン2 → ドロップ2 → クールダウン → アウトロ。キックから始め、8か16小節ごとに新しい要素を足し、最初のブレイクダウンでパーカッションが抜け、ドロップで全部戻り、最後はイントロを逆にたどるように要素を引いて終わる。
  - Berklee Online（DJ向けリミックスの構造）：ミックスイン（16小節）→ メインビート → メロディ → ビルド（8〜16小節）→ ブレイクダウン → メロディ＋ハーモニー → ビルド（8〜16小節）→ メインビート → ミックスアウト（16小節）。
  - Cymatics（制作）：イントロ16小節 → ブレイクダウン8小節 → ビルドアップ8小節 → ドロップ（8小節ループが出発点）。ダブステップ／トラップでは、ドロップが32小節目（140BPMで約55秒とページに記載。ノート作成者は、32小節目の頭は計算上約53秒で、ページの数字は概数と注記している）。
  - DJ.Studio（固定ではないと明記した目安）：イントロ16、ヴァース16、ビルドアップ4〜8、コーラス／最初のドロップ16、ブレイクダウン8〜16、など。
  - MIK：イントロは通常16拍の倍数で、32拍ごとに新しい楽器が入ることが多い。アウトロは通常イントロと同じ長さ。
  - MusicRadar（クラブ版）：ビート・イントロは通常16小節以上のドラム／パーカッション。ブレイクダウンは最も基本的な要素に戻る。ビルドアップはフィルが倍速になり、ライザーや上昇するシンセ。ドロップで低音の効いたグルーヴとシンセのフックが一気に入る。ビート・アウトロはDJが抜けるための長く簡素なグルーヴ。
  - rekordbox のフレーズ解析（機械が付けるラベル）：Intro／Up（ビルドアップ）／Down（ブレイクダウン）／Chorus／Bridge／Verse（他に当てはまらない区間）／Outro。Fill-in は Intro・Up・Chorus の終わり（最大4拍）に検出される。rekordbox 5.1.0 以降、パフォーマンスモードでだけ動き、位置は編集できる。再解析すると手動の編集は失われる（The Disc DJ Store、manuals.plus）。
- **例外・条件**：
  - ブレイクダウンを必要としない曲、グルーヴや質感の変化だけで進む曲もある（MIK の Captain Plugins wiki）。
  - rekordbox のラベルの名称と対応は、資料によって違って読める（6章）。公式の rekordbox.com マニュアルそのものは開けていない。
- **確度**：○ — 区分の名前と基本の役割は複数資料で一致。典型的な小節数は資料ごとに違い、固定値としては扱えない（DJ.Studio 自身が固定でないと注記）。
- **出典**：
  - [DDT: Song sections every DJ should know](https://www.digitaldjtips.com/song-sections-every-dj-should-know/) — 14の区分と、緊張と解放の対応。
  - [Attack Magazine: 4 ways to break out of the loop](https://www.attackmagazine.com/technique/tutorials/4-ways-to-break-out-of-the-loop/) — ダンスとポップの区分の並びの比較。
  - [Berklee Online: Remix song structure](https://online.berklee.edu/takenote/remix-song-structure/) — ミックスイン16小節〜ミックスアウト16小節の構造。
  - [Cymatics: EDM song structure](https://cymatics.fm/blogs/production/edm-song-structure) — イントロ16・ブレイクダウン8・ビルドアップ8、ダブステップは32小節目にドロップ。
  - [DJ.Studio: Phrasing in DJ mixing](https://dj.studio/blog/phrasing-dj-mixing) — 区分ごとの典型の小節数（固定ではない）。
  - [MIK: Visualize the structure of dance music](https://mixedinkey.com/book/visualize-the-structure-of-dance-music) — 各区分の説明と拍数。
  - [MusicRadar: Song arrangement template explained](https://musicradar.com/news/song-arrangement-template-explained) — クラブ版のアレンジ。
  - [Samplefocus: EDM song structure](https://samplefocus.com/blog/edm-song-structure-an-essential-guide/) — EDMの各区分の役割。
  - [lenvdv: Auto DJ（ブログ）](https://lenvdv.github.io/2018-03-20-autodj) — ドラムンベースの区分。
  - [The Disc DJ Store: Phrase analysis](https://thediscdjstore.com/blog/phrase-analysis.html) — rekordbox のフレーズの種類。
  - [manuals.plus: rekordbox phrase analysis](https://manuals.plus/rekordbox/alphatheta-phrase-analysis-manual) — フレーズの編集と Fill-in の定義。
  - [MIK: Captain Plugins wiki](https://mixedinkey.com/captain-plugins/wiki/how-to-arrange-a-dance-music-track/) — ブレイクダウンの有無は曲による。

#### P15 ブレイクダウンでは打楽器（特にキック）が抜ける。ベースが抜けるかは曲による

- **一文での原理**：ブレイクダウンでは通常ドラム（特にキック）が抜けて緊張を作り、ドロップで全部が戻る。ベースも抜くことが多いが、残す曲もある。イントロ／アウトロはドラム主体で、ベースが入るのは少し後。
- **なぜそうなるか**：抜いてから戻すことで、戻る瞬間のインパクトを作る（Captain Plugins wiki：対比は引き算で作る）。
- **数値や手順**：
  - MIK：ダンス曲のブレイクダウンでは、通常パーカッションが抜ける。
  - Cymatics：ブレイクダウンでドラムが抜け、期待を作る。
  - Samplefocus：ブレイクダウンではドラムが完全に消えるか、ベースが抜ける。ビルドアップはスネアロール、ライザー、ベースの除去、フィルターを開く等。
  - Attack Magazine（ブレイクダウンの分析）：Hayden James「Good Life」のブレイクダウンはおよそ50秒・24小節（8小節×3）で、キック・ベース・クラップが抜ける。HI-LO「Kronos」（テクノ）のブレイクダウンは32小節で、キックとハイハットが抜け、ベースはラインを保ったまま低域をカットする。
  - DDT（Rock The Dancefloor）：ハウス・テクノ・トランス・モダンディスコでは、曲はドラムで始まり、次にベースライン、それから他の要素が加わる。終わりは要素を引いていき、1〜2フレーズ分はドラム（と場合によってはベース）だけが残る。
- **例外・条件**：「キックもベースも抜ける」曲と「キックは抜けるがベースの音程は残る」曲がある（Attack）。ジャンル別の一般則としてまとめた資料は見つからなかった。
- **確度**：○ — 「ブレイクダウンで打楽器・キックが抜ける」は複数資料で一致。「ベースも必ず抜ける」とは言えない。ビルドアップ中の低域の扱いは1〜2資料だけ。
- **出典**：
  - [MIK: Visualize the structure of dance music](https://mixedinkey.com/book/visualize-the-structure-of-dance-music) — ブレイクダウンではパーカッションが抜ける。
  - [Cymatics: EDM song structure](https://cymatics.fm/blogs/production/edm-song-structure) — ドラムが抜けて期待を作る。
  - [Samplefocus: EDM song structure](https://samplefocus.com/blog/edm-song-structure-an-essential-guide/) — ドラムかベースが抜ける。
  - [Attack Magazine: ブレイクダウンの分析（?p=124541）](https://www.attackmagazine.com/?p=124541) — Good Life と Kronos の具体例。
  - [Attack Magazine: Daft Punk「Da Funk」](https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/) — キックとベースが抜ける区間。
  - [DDT: Five basic DJ transitions](https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/) — 曲の始まりと終わりの要素の順序。
  - [MusicRadar: Song arrangement template explained](https://musicradar.com/news/song-arrangement-template-explained) — ドロップで低音の効いたグルーヴが一気に入る。

#### P16 DJ向けの曲は、混ぜるための長く薄いイントロとアウトロを持つ。ラジオ向けの版はそこを削る

- **一文での原理**：クラブ向けの曲（エクステンデッド／クラブミックス）は、前後の曲と重ねるための、長くドラム中心のイントロとアウトロを持つ。ラジオエディットは尺を詰めるため、まさにその部分を短くする。
- **なぜそうなるか**：
  - イントロ／アウトロは要素が少ないので、重ねても競合しにくい（djclass）。メロディやハーモニーがほぼないので、キーを気にせず混ぜられる（Berklee）。
  - 8小節区切りで長さが揃っていると、曲の構造を合わせやすい（Berklee）。
  - イントロは期待感を作り、アウトロは曲を収め、DJにきれいなミックスアウトの点を与える（MIK）。
  - ポップは短いイントロがラジオ向きで、DJ向きではない。アウトロがない曲も多い（DDT）。
- **数値や手順**：
  - 典型的な長さ：32小節（DJTT 2017）、16または32小節（mixgraph）、16小節（Berklee、DJ.Studio の目安表）、16小節以上（MusicRadar）、16拍の倍数でイントロとアウトロは同じくらいの長さ（MIK）。
  - ハウスはドラム主体でDJ向けのイントロ／アウトロを持つが、ヒップホップ／R&B は持たない（Pioneer DJ ブログ）。
  - ポップに足す「クリーン／ダーティ・イントロ」は、最低8小節（DDT）。
  - ラジオエディットは約3分（DDT）。MusicRadar は、クラブの5〜10分の原曲を3〜4分にし、主にイントロとアウトロを短くすると述べる。mixgraph は通常4分未満とする。ショートエディットは約2.5〜3分弱、スーパーショートエディットは約1.5〜2分強（DDT）。
  - mixgraph の集計（同サイトのカタログ、2026年8月）：エクステンデッドとラジオエディットの両方がある63作品で、エクステンデッドが全て長く、中央値で48秒長かった（128BPMで25.6小節）。両端の内訳は測っていない。これはツール系サイトの集計で、研究論文ではない。
  - （ノート作成者の換算）128BPMで32小節＝128拍＝1分。
- **例外・条件**：長ければよいわけではない（P23）。イントロ／アウトロが短い曲は、ループで延ばす（P20）。
- **確度**：○ — 「クラブ向けの曲は長く薄いイントロ／アウトロを持ち、ラジオ版は削る」は複数資料で一致。標準の小節数は資料ごとに違う（6章）。
- **出典**：
  - [MIK: Visualize the structure of dance music](https://mixedinkey.com/book/visualize-the-structure-of-dance-music) — イントロ／アウトロの目的、16拍の倍数、同じ長さ。
  - [Berklee Online: Remix song structure](https://online.berklee.edu/takenote/remix-song-structure/) — 16小節、和声の要素が少ないのでキーを気にしなくてよい。
  - [djclass: Phrasing and song structure](https://djclass.net/learn/phrasing-and-song-structure) — 要素が少ないので自然に混ぜられる。
  - [DJTT 2017: Mixing songs that don't have a DJ intro](https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/) — 典型的な32小節、ポップ／ヒップホップは短い。
  - [DDT: ラジオエディットなどの定義（?p=2484001）](https://www.digitaldjtips.com/?p=2484001) — ラジオエディット、ショート版、クリーン／ダーティ・イントロ（最低8小節）。
  - [mixgraph: Intro](https://www.mixgraph.io/glossary/intro) — 16か32小節、カタログ集計。
  - [MusicRadar: Song arrangement template explained](https://musicradar.com/news/song-arrangement-template-explained) — クラブ曲を3〜4分に切る方法。
  - [DDT: Song sections every DJ should know](https://www.digitaldjtips.com/song-sections-every-dj-should-know/) — ポップのイントロは短く、アウトロがない曲も多い。
  - [Pioneer DJ ブログ（?p=6295）](https://blog.pioneerdj.com/?p=6295) — ハウスとヒップホップの比較。
  - [Samplefocus: EDM song structure](https://samplefocus.com/blog/edm-song-structure-an-essential-guide/) — クラブ曲はストリーミング版より長いイントロ／アウトロを持つことが多い。

#### P17 入れる曲のフレーズの頭を、かかっている曲のフレーズの境目に合わせる（フレーズ合わせ）

- **一文での原理**：新しい曲は、出ていく曲のフレーズの境目（ワン）に、新しい曲のフレーズの頭を一致させて入れる。拍と小節が合っていても、フレーズが合っていなければ構造が噛み合わない。
- **なぜそうなるか**：曲の要素の追加・撤去は境目で起こるので、境目を揃えれば2曲の変化が同時に起きる。Crossfader は、出ていく曲がブレイクダウンする間に、入る曲がイントロでビルドしていくのが理想だと述べる。MIK は、ビートマッチングよりフレーズマッチングの方が重要な技術だと述べる。
- **数値や手順**：
  1. 出ていく曲の引き継ぎ点（新しい曲が主役になる点）をフレーズの境目で決め、新しい曲を1フレーズ手前（16小節のフレーズなら16小節前）から、境目の頭で再生する（cursa）。
  2. 新しい曲のキューを、入れたい場所のフレーズの頭に置く（NI）。
  3. 出ていく曲が出点のキューに来たら再生する。ビートマッチ／シンクしたうえで、いくつかのフレーズの組み合わせを試す（NI）。
  4. 例：出ていく曲の残りが32拍でコーラスが来るなら、新しい曲を32拍のイントロの頭から始め、2つの構成を一緒に展開させる（VirtualDJ）。
  5. ドラムだけのイントロを重ねる場合、最初の曲のフレーズの終わりが、2曲目の最初の主要な要素（シンセ、ボーカル、ベース）の登場と重なるように合わせる（DJTT タグページ）。
  6. 新しい曲は、小節の1拍目で、かつきれいなフレーズの頭に置く。2拍目や小節の途中は避ける（cursa）。
  7. 同じ種類の区分どうしを合わせる（ヴァースとヴァース、コーラスとコーラス）。コーラスの上にヴァースを重ねるとぶつかる（DJ.Studio）。ただし同じ記事に、出ていく曲のヴァースを新しい曲のコーラスに流し込む逆の例も載っている（6章）。
- **例外・条件**：ジャンルによってはもっとゆるい（オープンフォーマット、ヒップホップ。djkit）。フレーズの頭が区分の頭とは限らない、という指摘はフォーラムの抜粋だけで、根拠にしていない。
- **確度**：◎ — 教材で一致。実測では、実際のミックスのキューアウト位置に32拍ごとの山があり、同じ曲に対するDJどうしのキュー点は1小節以内で40.4%、8小節以内で73.6%、16小節以内で86.2%一致していた（Kim ら 2020）。ただし Kim ら 2020 には方法上の偏りの可能性があり（5章）、聞き取りにもとづく規則の研究（Zehren ら 2020）は独立した検証になっていない。
- **出典**：
  - [NI: Phrase mixing](https://www.native-instruments.com/blogs/blog/phrase-mixing) — キューの置き方とフレーズを合わせる手順。
  - [cursa.app: Bars, phrasing and starting on the one](https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one) — ワンから始め、1フレーズ前から入れる。
  - [VirtualDJ: How to set cue points](https://virtualdj.com/articles/how-to-set-cue-points) — 32拍のイントロの頭にキューを置く例。
  - [DJTT 2009: Phrasing the perfect mix](https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/) — 32カウントを2曲で合わせる。
  - [DJTT: phrase-mixing タグ](https://djtechtools.com/amp/tag/phrase-mixing/) — ドラムだけのイントロを重ねるときのタイミング。
  - [DJ.Studio: Phrasing in DJ mixing](https://dj.studio/blog/phrasing-dj-mixing) — 先にビートマッチ、フレーズの頭にキュー、同じ種類どうしを合わせる。
  - [Crossfader: Free beginner DJ tutorial](https://wearecrossfader.co.uk/blog/free-beginner-dj-tutorial/) — 一方がブレイクダウンする間に、もう一方がイントロでビルドする（動画の紹介文）。
  - [MIK: Beyond Beatmatching 第5章](https://mixedinkey.com/?p=813) — フレーズマッチングの方が重要な技術。
  - [Wikipedia: Phrasing (DJ)](https://en.wikipedia.org/wiki/Phrasing_%28DJ%29) — 新しい曲を境目で始めれば足りることが多い（二次資料）。
  - [Kim ら 2020（ISMIR）](https://arxiv.org/pdf/2008.10267) — キューアウト位置の32拍周期と、DJ間のキュー点の一致度。

#### P18 フレーズがずれると、構造がぶつかって「ちぐはぐ」に聞こえる

- **一文での原理**：テンポが合っていても、フレーズがずれると、ボーカルやメロディやベースが変なところで入り、移行が乱れて聞こえる。
- **なぜそうなるか**：2曲の変化（要素の出入り）が別々の時点で起きるため（P13、P17）。
- **数値や手順**（資料が挙げる症状）：
  - 拍だけ合わせて小節を合わせないと、ひどい音になる（DDT）。
  - 曲の途中から入れると、メロディがぶつかり、ドロップがずれたタイミングで来て、エネルギーが平坦か不自然になる（djkit）。
  - ボーカルがビルドの途中から始まる、ベースラインが相手のブレイクダウン中に入る（cursa）。
  - コーラスの頭にイントロを置くと、ボーカルが二重になる（DJTT 2009）。
  - ベースラインの衝突、ベースラインの隙間（ドラムだけが2つ、1フレーズ以上重なって退屈になる）、泥っぽさ（キックとベースが2つ長く重なる）、メロディの重なり（DDT）。
  - 乱れた移行、リード楽器やボーカルの競合、セットの雰囲気の崩れ（DJ.Studio）。
  - 移行がぎこちなく無理に聞こえ、グルーヴが失われ、エネルギーが急に落ちたり跳ねたりする（MIK）。
  - 録音して聞くと、1拍や1小節のずれがよく分かる（djclass）。
- **例外・条件**：MIK が述べる位相の問題（フランジングなど、P5）は、フレーズではなく拍のレベルの話である。
- **確度**：○ — 「ずれると不自然」は複数資料で一致。具体的な症状は資料ごとに別の面を述べている。
- **出典**：
  - [DDT: Rock The Dancefloor の章（?p=2761580）](https://www.digitaldjtips.com/?p=2761580) — 小節を合わせないとひどい音になる。
  - [DDT: Five basic DJ transitions](https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/) — ベースの衝突・隙間・泥っぽさ・メロディの重なり。
  - [djkit: The rule of 32](https://www.djkit.com/blogs/news/djing-rule-of-32) — 途中から入れたときの症状。
  - [cursa.app: Bars, phrasing and starting on the one](https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one) — ボーカルやベースが変なところで入る。
  - [DJTT 2009: Phrasing the perfect mix](https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/) — ボーカルが二重になる。
  - [DJ.Studio: Phrasing in DJ mixing](https://dj.studio/blog/phrasing-dj-mixing) — 移行の乱れと競合。
  - [djclass: Phrasing and song structure](https://djclass.net/learn/phrasing-and-song-structure) — 録音で確かめる。
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — エネルギーの面での症状。

#### P19 フレーズの境目は、数える・音の合図を聞く・波形を見る・ソフトの解析を使う、で見つける

- **一文での原理**：強いワンから8／16小節を数えてそこで変化が来るか確かめ、合図の音を聞き、波形を見る。ソフトの解析も使えるが、鵜呑みにしない。
- **なぜそうなるか**：フレーズの頭では新しい要素が入るので、数と音の両方で確かめられる（P13）。
- **数値や手順**：
  - 数える（cursa）：強いワン（キック＋クラッシュなど）を見つけて小節を数え、8か16を数え終えたときに新しい要素が来るか確かめる。もう8／16小節数えて、次の境目でも変化が起きるか確かめる。予想外の変化があれば数え直す。
  - djkit：最初のキックから32拍を8ずつ（8・16・24・32）数え、32で変化を予期する。
  - 音の合図：新しい楽器の登場、ドラムのフィル、クラッシュ（DJTT 2014／2009）、スネアロール、ライザー、シンバルのクラッシュ（djclass）。
  - 波形：ブレイクダウンとビルドアップが波形で見える（DJTT 2014）。背の高い部分は音が大きくドラムがあり、狭い部分は静か（MIK）。
  - ソフトの表示：Traktor のデッキに「フレーズ・小節・拍」を表示でき、Bars Per Phase を8にすると32拍ごとにフレーズ番号が進む。それが聞こえる変化と一致するかで構造を確かめられる（DJTT 2014）。
  - 解析：rekordbox のフレーズ解析（P14）。DJ.Studio は rekordbox の解析を読み込んでフレーズの目印を表示する手順を紹介している。
  - 練習：方眼紙に書き出す（DDT）。数えるのは補助輪（djkit）。
- **例外・条件**：ソフトのフレーズの目印を鵜呑みにしない。グリッドがずれていたり、ノートPCが落ちたりしたら、耳とフレーズの知識が要る（djkit）。ライブドラムや古い録音ではグリッドが完璧でないので耳を信じる（VirtualDJ）。
- **確度**：○ — 数える・音の合図・波形は複数資料で一致。ソフトの解析の精度については、上の2資料の注意書きだけ。
- **出典**：
  - [cursa.app: Bars, phrasing and starting on the one](https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one) — 数えて確かめる手順。
  - [djkit: The rule of 32](https://www.djkit.com/blogs/news/djing-rule-of-32) — 8ずつ数える、解析を鵜呑みにしない。
  - [DJTT 2014: Why you must understand phrasing](https://djtechtools.com/2014/11/16/how-to-dj-101-why-you-must-understand-phrasing/) — 合図、波形、Traktor の表示。
  - [DJTT 2009: Phrasing the perfect mix](https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/) — 音の合図。
  - [djclass: Phrasing and song structure](https://djclass.net/learn/phrasing-and-song-structure) — スネアロール、ライザー、クラッシュ。
  - [MIK: Visualize the structure of dance music](https://mixedinkey.com/book/visualize-the-structure-of-dance-music) — 波形の読み方。
  - [DJ.Studio: Phrasing in DJ mixing](https://dj.studio/blog/phrasing-dj-mixing) — rekordbox の解析を読み込む手順。
  - [VirtualDJ: How to set cue points](https://virtualdj.com/articles/how-to-set-cue-points) — グリッドが完璧でない曲では耳を信じる。
  - [The Disc DJ Store: Phrase analysis](https://thediscdjstore.com/blog/phrase-analysis.html) — rekordbox のフレーズ解析。

#### P20 前もってフレーズの頭にキューを置く。短いイントロ／アウトロはループで延ばす

- **一文での原理**：イントロ・ブレイクダウン・ドロップ・アウトロの頭にキューポイントを置いておけば、フレーズの頭を一瞬で呼び出せる。短いイントロ／アウトロはループで延ばせる。ビートジャンプは、小節の数だけ前後に飛ぶ道具。
- **なぜそうなるか**：フレーズの頭から入れるため（P17）には、その位置にすぐ行けることが必要になる。
- **数値や手順**：
  - NI：ミックスしそうなフレーズの頭（と終わり）にキューを置く。出点の例は、アウトロの頭、最初のコーラス／ドロップの終わり。
  - VirtualDJ：キューは小節のダウンビートに正確に置く。遅れると雑に聞こえる。6点の配置（最初にミックスできる拍／最初のヴァースかメイングルーヴ／最初のコーラスかドロップ／ブレイクダウン／最後のコーラスかドロップ／アウトロの頭）。ドロップの8か16拍前にキューを置き、ビルドをループして盛り上げ、ドロップで解放する使い方も。
  - Crossfader：まず全曲に2つ（イントロの最初のはっきりしたドラムの拍と、エネルギーが落ちるアウトロの付近）を置く。
  - DJTT（Ean Golden、2012）：全曲に同じ体系を使う。ロードマーカー（ダウンビート）、フェードアウトマーカー（自然なミックスアウト）、構造の変わり目（ヴァース・コーラス）。
  - Pioneer DJ ブログ（テックハウス）：ホットキューとビートジャンプでブレイクダウンまで素早く行く。
  - ループ：4〜16拍のドラム／パーカッションをループして仮のアウトロ／イントロを作る（DJTT 2017）。8／16カウントのイントロをループで延ばす（DJTT 2009、MIK）。ボーカルのないきれいな4か8拍をループし、本番前に試す。よく使う長さは1・2・4・8・16・32拍。例：4小節のイントロを16小節のミックス区間に延ばす（DJ Pool）。1・2・4・8小節のループが最も心地よく、四つ打ちが最も簡単（DJ.Studio）。
- **例外・条件**：ビートジャンプの具体的な使い方（飛ぶ幅の選び方など）は見つからなかった。
- **確度**：◎ — キューを置くこととループで延ばすことは、複数の教材で一致。実測では、4人のDJが rekordbox に手で置いたキュー点21,461個（1曲あたり平均4.6個）が8小節・16小節の倍数に集中していた（Argüello ら 2024）。ただしこれは準備段階で置いたキュー点で、ミックス中に切り替えた位置ではない。DVS の DJ の調査では、半数以上がキュー点をいつも使い、1曲にたいてい1〜2個置いていた（Heller & Borchers 2014）。ビートジャンプの使い方は△。
- **出典**：
  - [NI: Phrase mixing](https://www.native-instruments.com/blogs/blog/phrase-mixing) — フレーズの頭と終わりにキュー。
  - [VirtualDJ: How to set cue points](https://virtualdj.com/articles/how-to-set-cue-points) — ダウンビートに正確に、6点の配置、ドロップ前のループ。
  - [Crossfader: DJ routine](https://www.wearecrossfader.co.uk/DJroutine) — 全曲にまず2つのキュー。
  - [DJTT 2012: The art of prep](https://djtechtools.com/2012/04/15/the-art-of-prep-5-principles-every-dj-should-know/) — キューの体系。
  - [Pioneer DJ ブログ（?p=6295）](https://blog.pioneerdj.com/?p=6295) — ホットキューとビートジャンプ。
  - [DJTT 2017: Mixing songs that don't have a DJ intro](https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/) — ループで仮のイントロ／アウトロを作る。
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — ループの長さと延ばし方。
  - [DJ.Studio: Basic transition techniques](https://dj.studio/blog/basic-transition-techniques) — 心地よいループの長さ。
  - [Argüello ら 2024（ISMIR）](https://arxiv.org/pdf/2407.06823) — DJが置いたキュー点の分布。
  - [Heller & Borchers 2014（NIME）](https://almeida.informatik.rwth-aachen.de/publications/heller2014b.pdf) — キュー点の使い方の調査。

#### P21 入れる位置も抜ける位置も、区分の境目のワン。曲の見せ場を途中で切らない

- **一文での原理**：入れるのも抜けるのも、区分の境目のワン（新しい区分の1拍目）が基本で、出ていく曲のコーラスやピークは最後まで聞かせる。
- **なぜそうなるか**：コーラスの前やボーカルの途中で抜けると、話の途中で遮るように聞こえる（DDT）。コーラスから抜けると、客は最もなじみのある部分を聞ける（MIK）。
- **数値や手順**：
  - DDT：区分の頭のワンは、曲を始める／止めるのに最もよい場所。ダンス曲は前半を後半で繰り返すので、ドロップの後で抜けることが多い。ポップの短い曲は最後まで流すことが多い。
  - DJTT 2009：コーラスを尊重する。出ていく曲のコーラスから抜け、新しい曲のヴァースを、出ていく曲のコーラスが終わるときに始める。インストの曲なら、新しい曲の大きな区分を、出ていく曲のピークの終わりに合わせる。
  - MIK：同じく、コーラスから抜け、新しい曲のヴァースはコーラスが終わる／フェードするときに始める。
  - DDT（14の区分）：コーラスの後で抜け、ブレイクダウンの上で入れ、ブレイクダウンかビルドアップの後でドロップする。
  - NI：出点の例はアウトロの頭、最初のコーラス／ドロップの終わり。コーラスの終わりからヴァースへ「切る」と、フェードよりうまくいくことがある。
  - 抜ける5つの方法（DDT）：終わりで、区分の境目のワンで、エコーやリバーブの余韻を使って、フェードで、ビートミックスで。
- **例外・条件**：DJTT 2009 は、イントロ／アウトロだけでミックスし続けるとエネルギーが落ちて退屈になると警告する。これは「イントロをアウトロに重ねるのが最も基本」（MIK、DDT）と一見反対だが、ノート作成者は「基本形だが使いすぎに注意」と読めると整理している（6章）。
- **確度**：○ — 複数資料で一致。
- **出典**：
  - [DDT: How pro DJs know where to transition](https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/) — 区分の頭のワン、ドロップの後で抜ける、抜ける5つの方法。
  - [DJTT 2009: Phrasing the perfect mix](https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/) — コーラスを尊重する、イントロ／アウトロばかりだと退屈。
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — コーラスから抜ける。
  - [DDT: Song sections every DJ should know](https://www.digitaldjtips.com/song-sections-every-dj-should-know/) — コーラスの後で抜け、ブレイクダウンの上で入れる。
  - [NI: Phrase mixing](https://www.native-instruments.com/blogs/blog/phrase-mixing) — 出点の例、切るかフェードか。

#### P22 曲の中の強さの流れを見て、どこからどこへ入るかを決める（MIK の規則）

- **一文での原理**：多くのダンス曲は「イントロ → 通常の強度 → 高強度 → ブレイクダウン → 高強度 → アウトロ」の形なので、どの部分からどの部分へ移るかで、勢いを保てるかが決まる。
- **なぜそうなるか**：高い強度から急に低い部分へ、あるいは低い部分から急に高い部分へ移ると、勢いが落ちたり唐突になったりするため（MIK）。
- **数値や手順**（MIK の本）：
  - ブレイクダウンは上から何も重ねず、最後まで流す。メロディを残し、聞き手を休ませる。
  - 高強度の部分から、次の曲のイントロへ入らない（勢いが落ちる）。
  - ブレイクダウンからブレイクダウンへ混ぜない（チル向けの場なら可）。
  - ブレイクダウンから次の曲の高強度の部分へ入るのも唐突。
  - 理想は、ブレイクダウンが終わるのを待って、次の曲の通常／高強度の部分へ入ること。
  - 64拍のアウトロと64拍のイントロを全部重ねると、1曲が約6分になって飽きられやすい。早めに混ぜて曲を短くするのも手。
- **例外・条件**：djkit は、逆に出ていく曲のブレイクダウンの頭で新しい曲を入れて「エネルギーのリセット」をするやり方を挙げ、Crossfader は、出ていく曲のブレイクダウンの間に新しい曲をイントロでビルドさせるのが理想と述べる。DJ.Studio は、ブレイクダウンの重なりはリズムの推進力を落とすので意図して使う、と述べる（6章）。
- **確度**：△ — MIK の本の1つの章（2つのURL）だけで、他の資料からは独立の裏づけがない。ブレイクダウンの扱いは資料で推奨が分かれる。
- **出典**：
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — 曲の強度の形と、移り方の規則。
  - [MIK: Beyond Beatmatching 第5章](https://mixedinkey.com/?p=813) — 同じ章の別URL。
  - [djkit: The rule of 32](https://www.djkit.com/blogs/news/djing-rule-of-32) — ブレイクダウンの頭で入れてリセットする。
  - [Crossfader: Free beginner DJ tutorial](https://wearecrossfader.co.uk/blog/free-beginner-dj-tutorial/) — ブレイクダウン中に新しい曲をビルドさせる。
  - [DJ.Studio: Anatomy of a great DJ mix](https://dj.studio/blog/anatomy-great-dj-mix-structure-energy-flow-transition-logic) — ブレイクダウンの重なりは意図して使う。

#### P23 つなぎの長さは、1フレーズ分の重ねが基本。ジャンルと曲の構造で伸び縮みする

- **一文での原理**：標準は1フレーズ分の重ねで、長い混ぜは複数フレーズ（ハウス、トランス）、短い混ぜはカットや1〜2フレーズ（ヒップホップ、ドラムンベース、オープンフォーマット、テックハウス）になる。
- **なぜそうなるか**：つなぎはフレーズの境目で始めて境目で終えるので（djclass）、長さはフレーズの倍数になる。重ねる長さは、相手に低域がある区間の長さにも左右される（cursa：ベースが入る約16小節前、という目安）。
- **数値や手順**：
  - DJ Pool：初心者のブレンドは1フレーズで、普通は8・16・32小節。フェードは入る曲を8か16小節かけて上げ、次の8か16小節で出ていく曲を下げる。カットやスピンバックは1拍以内。長いハウスのブレンドは数フレーズ。
  - DDT（本）：1フレーズ分の助走（ヘッドホンで）の後、1フレーズ（4か8小節、ときに16）重ねる。2フレーズに延ばすとキックとベースが重なって泥っぽくなる。ベースラインを入れ替えるミックスはそれより長く、5分の曲で残り60〜90秒あたりから始める。フェードは約10〜15秒かけ、8小節フレーズの終わりまでにほぼ終える。
  - NI：単一フレーズのビートマッチは、アウトロの16か32小節前から新しい曲を始める。ヒップホップ、ドラムンベース、オープンフォーマット、アーバン系は短いミックスでワンにカットで入れることが多く、テクノ・ハウスは滑らかなブレンドとエフェクト。
  - Pioneer DJ ブログ：ドラムンベースは8か16小節の決然とした移行。テックハウスは長いブレンドではなく大胆なカット。トランスは長いブレンド、ドラムだけのイントロ／アウトロ、精密なEQ。ハウスは滑らかなブレンドから速いカットまで幅がある。UKガレージではコーラスを重ねるのはほぼ禁じ手。
  - cursa：既定は1フレーズ。長いイントロは32小節以上（イントロの途中から始める）、アウトロが約8小節と短いときは2フレーズ前から。
  - DJ.Studio：小節数は書かず、多くのDJは今の曲のフレーズが終わるのを待ってから移行を始める（好みの問題）。
  - DDT（どれだけ流すか）：期待、エネルギーの目標、客の反応、曲の構造、自分が飽きたか、の5つで決める。ウォームアップは曲を長く、ピークタイムは「いいとこ取り」。
- **例外・条件**：資料の数字は、どこから数えるか（入れ始めからか、両方が鳴っている長さか）が揃っておらず、同じものを指していない（6章）。Laidback Luke の言葉として、DDT は「キーが合っていればゆっくり混ぜ、合っていなければ速く混ぜる」を載せている（P39）。
- **確度**：◎ — 「基本は1フレーズで、ジャンルで伸び縮み」は教材で一致。実測では、実際のミックスのトランジションの長さ（拍数）のヒストグラムに32拍ごとの山があった（Kim ら 2020）。ただし平均値や秒数は示されておらず、トランジションの長さの平均や中央値を実データで示した文献は見つからなかった。具体的な小節数は△。
- **出典**：
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — 8・16・32小節、フェードの長さ。
  - [DDT: Five basic DJ transitions](https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/) — 1フレーズの重ねと、2フレーズの泥っぽさ。
  - [DDT: The only five DJ transitions you'll ever need](https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/) — 8小節のトランジション。
  - [NI: DJ transitions](https://www.native-instruments.com/blogs/blog/dj-transitions) — 16か32小節前から、ジャンルによる違い。
  - [Pioneer DJ ブログ（?p=6295）](https://blog.pioneerdj.com/?p=6295) — ジャンル別の移行の長さ。
  - [cursa.app: Bars, phrasing and starting on the one](https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one) — 既定は1フレーズ、長短のイントロ／アウトロへの対応。
  - [djclass: Phrasing and song structure](https://djclass.net/learn/phrasing-and-song-structure) — フレーズの境目で始めて境目で終える。
  - [DJ.Studio: Phrasing in DJ mixing](https://dj.studio/blog/phrasing-dj-mixing) — フレーズの終わりを待ってから。
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — 64拍＋64拍は長すぎる恐れ。
  - [DDT: How pro DJs know where to transition](https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/) — どれだけ流すかの5つの要因。
  - [Kim ら 2020（ISMIR）](https://arxiv.org/pdf/2008.10267) — トランジションの長さの分布。

#### P24 つなぎ方には、いくつかの標準の型がある

- **一文での原理**：基本のつなぎ方は、「何を・いつ・どのつまみで入れ替えるか」の組み合わせで分類でき、どれもフレーズの区切りに合わせて行うことが共通の前提になっている。
- **なぜそうなるか**：区切りに合わせる理由は P13・P17、低域を1曲にする理由は P26 を参照。
- **数値や手順**（型ごと）：
  - **フェード（fade）**：A曲の終わりの目印（コーラスの終わり、インストのアウトローなど）で、A曲のチャンネルフェーダーを下げ、同時にB曲をダウンビートで始める。BPMが合っていなくてよい（NI）。DJ Pool は、A曲を全開のまま、B曲を8または16小節かけて上げ、次の8または16小節でA曲を下げる、EQは触らない、とする。DDT のフェードアウトは、出ていく曲のフェードの最後のダウンビートに、入る曲のフレーズの頭を合わせる。
  - **カット（cut）**：B曲をダウンビートでキューし、A曲の小節を数えて切り替え地点（コーラスの終わりやドロップ）を決め、ダウンビートでB曲を再生し、クロスフェーダーを一気に振るか、チャンネルフェーダーを入れ替える（NI）。出ていく曲の、大きな要素が引かれていく終盤のワンを選ぶ（DDT）。ヒップホップ、ドラムンベース、アーバン系で使う（NI）。大きなBPM差や衝撃を出したいときに向く（DJ Pool）。
  - **イントロをアウトロに重ねる（single phrase beatmatch）**：5BPM以内、できればキーが合う曲で、A曲のアウトロの16または32小節前にB曲を再生し、フェーダーをゆっくり上げる。EQは操作しない（NI）。最も基本的で、構造が最も噛み合う（MIK、DDT）。ベースライン・ボーカル・メロディが来る前に終えるのが目安（DDT）。高強度の部分から別の曲のイントロへ入るのは避ける（MIK）。
  - **ベーススワップ（bass swap）**：P27 を参照。
  - **フィルターフェード（filter fade）**：P32 を参照。
  - **エコーアウト（echo out）**：A曲の最後の言葉やドラムの音でビートに同期したエコー（約1/2〜1拍、控えめ）をかけ、余韻を残してA曲を閉じ、次のダウンビートでB曲を始める（DJ Pool）。DDT は、1拍のエコーのリピートを数え（4回リピートして5回目に新しい曲）、新しい曲のBPMをタップ入力するとキックとずれない、と説明する。ただし DDT の別の記事は、エコーアウトは発動すると制御を失う行き止まりだと批判する。
  - **ループブレンド（loop blend）**：ボーカルのない4または8拍をループにし、その間にブレンドかベーススワップを行い、フレーズの境目で抜ける（DJ Pool）。
  - **スピンバック／ブレーキ**：A曲のフレーズの最後の拍でスピンバックし、ノイズになる前に閉じ、次の「1」でB曲を落とす（DJ Pool）。
  - **エンドトゥエンド**：曲が終わってから、次のフレーズの頭のワンで次を始める（DDT）。
  - **ストップ／スタート**：曲を止めて次を始める。入る曲の頭に目を引くフックが必要（DDT）。
  - **ブレイクダウンを使う**：P22 を参照（推奨が分かれる）。
  - **ドロップを合わせる／ダブルドロップ**：両曲のドロップを同じ32カウントの頭に合わせる（djkit）。ドラムンベースの代表的な技で、2曲のドロップを同時に鳴らす（Pioneer DJ ブログ）。自動DJの論文の解説は、移行を「ダブルドロップ（高エネルギー）」「ローリング（片方のメインから他方のドロップ／メインへ）」「リラックス（アウトロ／ブレイクの低エネルギーからイントロへ）」の3種に分ける（lenvdv）。
  - **EDM のループ系**（Crossfader）：ドロップ直前に1拍をループして徐々に短くする Loop Tightening、両曲のブレイクダウンを合わせてドロップで入れ替える Drop Swap（ブレイクダウンの長さが同じである必要）、ドロップ前のボーカル／シンセをループし続ける Drop Looping。
  - **長いブレンド（3バンドを順に入れ替える）**：P28 を参照。
- **例外・条件**：
  - 「基本のつなぎ方」の定義そのものが資料で違う（NI の5種と DDT の5種は一部しか重ならない。6章）。
  - DDT は、曲を先に決め、そこから入り方を考える、ビートミックスだけが選択肢ではない、と述べる。
  - DJ Pool は、エフェクトは後回しにする（開始点が悪い2曲をエコーでは救えない）とし、基礎を「瞬間」「フレーズから始める」「音量の制御」「低域の取り合いを避ける」の4つにまとめる。
  - ダブルドロップの小節数や手順の詳細は見つからなかった。
- **確度**：○ — フェード、カット、ベーススワップの存在と基本の組み立ては複数資料で一致。エコーアウトは DDT の2記事と DJ Pool で一致するが、評価は分かれる。ブレイクダウンの使い方、ダブルドロップ、EDM のループ系、エンドトゥエンド、ストップ／スタートは1つの出版元だけ（△）。
- **出典**：
  - [NI: DJ transitions（blog.native-instruments.com）](https://blog.native-instruments.com/dj-transitions/) — fade、cut、single phrase beatmatch、bass swap、filter fade の5種と手順。
  - [NI: DJ transitions（native-instruments.com）](https://www.native-instruments.com/blogs/blog/dj-transitions) — ジャンル別の使い分け。
  - [DDT: The only five DJ transitions you'll ever need](https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/) — DDT の5種（basic beatmix、bass swap、end-to-end、fade-out、stop/start）。
  - [DDT: Five basic DJ transitions](https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/) — カットとフェードの合わせ方。
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — fade、cut、bass swap、filter fade、echo out、loop blend、spinback の手順。
  - [DDT: Echo out at any BPM](https://www.digitaldjtips.com/echo-out-any-bpm/) — エコーアウトの手順、リピートの数え方。
  - [DDT: Stop using echo out](https://www.digitaldjtips.com/stop-using-echo-out/) — エコーアウトへの批判。
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — イントロをアウトロに重ねる例と注意。
  - [DJ.Studio: Basic transition techniques](https://dj.studio/blog/basic-transition-techniques) — 長いイントロ／アウトロがあればクロスフェードがきれいにいく。
  - [djkit: The rule of 32](https://www.djkit.com/blogs/news/djing-rule-of-32) — ドロップを32カウントの頭に合わせる。
  - [Pioneer DJ ブログ（?p=6295）](https://blog.pioneerdj.com/?p=6295) — ダブルドロップ、UKガレージの注意。
  - [lenvdv: Auto DJ（ブログ）](https://lenvdv.github.io/2018-03-20-autodj) — 移行の3分類。
  - [Crossfader: How to mix EDM](https://wearecrossfader.co.uk/blog/how-to-mix-edm/) — EDM のループ系3技法。

### 3.3 帯域と音量を分け合う（EQ の帯域、低域は1つ、入れ替えの手順、中音・高音、音量のそろえ方）

#### P25 3バンドEQは、帯域ごとに「要素」を出し入れする道具である

- **一文での原理**：DJミキサーのEQは通常 LOW／MID／HIGH の3つで、LOW にはキックとベースライン、MID にはボーカルとメロディ類、HIGH にはハイハットやシンバルが入るので、帯域ごとの音量を変えれば要素ごとに出し入れできる。
- **なぜそうなるか**：音の要素ごとに、主なエネルギーのある周波数帯が違うため。ただし帯域は重なる。キックは低域の「ドン」と高域の「カチッ」の両方を持ち、ボーカルは中域から高域にまたがるので、MID を下げると思った以上の要素が変わりうる（DJ Pool）。ベースはほとんど高域に伸びないが、メロディ楽器は全帯域に広がる（DJTT 2012）。
- **数値や手順**（資料ごとに違う）：

  | 資料 | LOW | MID | HIGH |
  |---|---|---|---|
  | Pirate | 20–200Hz（ベース、一部のキック） | 200–5,000Hz（主にボーカル） | 5,000–20,000Hz（ハイハット、明るさ） |
  | DJ.Studio | 20–200Hz（キック、サブベース、ベースライン） | 200–5,000Hz（ボーカル、シンセ、メロディ） | 5,000–20,000Hz（ハイハット、シンバル、クラップ） |
  | DJ Pool（Yamaha の区分を引用、目安と明記） | 約20–250Hz | 約250Hz–4kHz | 4kHz超 |
  | MusicRadar | ベースラインとキック | ギター、鍵盤、リードシンセ、ブラス、ボーカル | ハイハット、クラップ、シンバル |

  実機の仕様（中心周波数やクロスオーバー）：
  - Pioneer DJM-750：HI 13kHz／MID 1kHz／LOW 70Hz 中心、いずれも −26dB〜+6dB。
  - Allen & Heath Xone:24：HIGH 3.5kHz／MID 1.1kHz／LOW 500Hz（3バンド・アイソレーター）。
  - djay：Classic EQ は 3,300Hz／1,000Hz／264Hz、−24dB〜+6dB。Isolator EQ は低域が275Hz以下、中域が275〜5000Hz、高域が5000Hz以上。
  - 中域が低中域・高中域に分かれた4バンドの機種もある（Pirate、Crossfader）。
- **例外・条件**：帯域の切れ目も効き方もミキサーごとに違うので、マニュアルを見る（Pirate、DJ Pool）。DJTT 2012 は、帯域の幅はメーカー間でおおむね近いが、カット／ブーストの強さは違うと述べる。「中心周波数」と「帯域の境目」は別物なので、上の数値は単純には比べられない（ノート作成者の注記）。
- **確度**：○ — 各帯域に何が入るかは複数資料で一致。Hz の範囲は資料と機種で違う（目安としては一致）。
- **出典**：
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — 3帯域の Hz 範囲と代表的な要素、機種で違うという注意。
  - [DJ.Studio: DJ EQ mixing](https://dj.studio/blog/dj-eqmixing) — 3帯域の Hz 範囲と要素の表。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — Yamaha の区分を目安として示し、帯域の重なりを強調。
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — 各帯域に属する楽器。
  - [Pioneer: DJM-750 クイックスタートマニュアル](https://docs.pioneerdj.com/Manuals/DJM_750_DRH1309_quickstart_manual/?Page=6) — DJM-750 のEQの仕様。
  - [Allen & Heath: Xone:24 User Guide](https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide) — Xone:24 のEQの中心周波数。
  - [djay: Sound settings](https://help.algoriddim.com/user-manual/djay-ios/settings/sound) — Classic と Isolator の dB 範囲とクロスオーバー周波数。
  - [Crossfader: How to mix with EQs](https://wearecrossfader.co.uk/blog/how-to-mix-with-eqs/) — 4バンドのミキサーもある（内容は導入のみ）。
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — 帯域の幅は機種間で近く、効きの強さが違う。

#### P26 低域（キックとベースライン）は、同時に1曲だけに鳴らさせる

- **一文での原理**：2本のベースライン（とキック）を同時に鳴らすと濁って（muddy）聞こえるので、どの瞬間も低域を担当するのは1曲だけにする。
- **なぜそうなるか**：資料ごとに説明が違い、1つの定説にはなっていない。
  1. 同じ帯域の取り合い：DJ Pool は、両曲が同じ低域にエネルギーを置くので、重なるとぼやけた低音の塊になり、どちらもいない瞬間は「穴」になると説明する。
  2. 聴覚の性質：DJTT 2012 は、人は同じ振幅でも高い音を大きく感じ、低い音は相対的に小さく感じるので、低域は多くのエネルギーで補われており、低域が曲のエネルギーの多くを担う、と説明する。だから A の低域をできるだけ削ってから B の低域を入れる。
  3. 位相の問題：MIK は、低域EQのつまみはもともと位相の問題を補うためのもので、片方のベースを抜くとなめらかになる（両方全開だとブーミーになる）と短く述べる。
  4. 制作側の資料：Sound On Sound は、低域では2つのベースが位相の問題を起こしやすく、キックとベースが100Hz以下を取り合い、ヘッドルームも食うので、低域の主役を1つに決めると述べる。iZotope は、同じ帯域の音が互いを隠す「マスキング」を説明し、キックとベースを典型例とする。**（ノート作成者の推論）これらは DJ 向けではなく制作・ミキシング一般の資料で、DJ の2曲の重なりに当てはめるのはノート作成者の類推であり、資料がそう明言しているわけではない。**
  5. キーの衝突とは別の問題：MusicRadar は、同じキーでもクラブのシステムでは2本のベースは濁ると述べる。DJTT 2012 は、キーが違う曲どうしでベースを入れ替えても、和声の衝突は残りうる（EQは和声の衝突を消さない）と述べる。
  6. DDT（Why your DJ mixes sound muddy）は、ビートが完全に合っていても2本のベースが重なると濁る、とだけ述べ、周波数の上での原因は説明していない。
- **数値や手順**：
  - DDT：新しい曲のベースEQを最初から最小にして入れ、2フレーズ（8小節×2＝16小節）後に、次のフレーズの1拍目でベースを入れ替える（P27）。
  - MusicRadar：A曲のベースの成分が低中域にもあるなら、MID も少し削ると助けになる場合がある。
- **例外・条件**（資料が挙げるもの。いずれも1資料ずつ）：
  - フルバンド・ミックス：EQでレベルを整えたうえで主にフェーダーで混ぜ、EQの入れ替えや全カットを避ける流儀（ハウスのDJに多い、DJTT 2012）。
  - 出ていく曲がブレイクダウンに入ってベースが自然に抜ける瞬間は、入れ替えの好機（Violet Recording）。
  - NI の single phrase beatmatch は、アウトロとイントロを16または32小節重ね、EQを操作しない（ベースの有無は書かれていない）。
  - ヒップホップ／ポップ／ロック／ファンクは、長く重ねられる部分が少なかったりテンポ感が離れていたりするので、簡単な方法で足りることが多い（DDT）。
  - EQ では、歌詞が2つ重なるのをきれいにはできないし、ずれたキックも隠せない（DJ Pool）。
- **確度**：○ — 「低域は同時に1曲」は複数の教材で一致。濁る仕組みの説明は資料で割れ、DJ 向けの定説は見つからなかった。実際のミックスでベースの入れ替えを集計した研究は見つからなかった（Kim ら 2022 は方法と1例だけ。5章）。
- **出典**：
  - [DDT: Why your DJ mixes sound muddy](https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/) — 2本のベースは拍が合っていても濁る（原因は書いていない）。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — 低域の取り合いで濁りか穴になるので、主役は1曲。
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — 低音は小さく聞こえるがエネルギーの多くを担う、EQは和声の衝突を消さない、フルバンド・ミックス。
  - [MIK: Beyond Beatmatching 第5章](https://mixedinkey.com/?p=813) — 低域EQは位相の補正用、片方のベースを抜くとなめらか。
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — 同じキーでも2本のベースは濁る。
  - [Sound On Sound: Mixing bass](https://www.soundonsound.com/techniques/mixing-bass) — （制作側）低域の位相問題、キックとの取り合い、ヘッドルーム。
  - [iZotope: What is frequency masking](https://www.izotope.com/en/learn/what-is-frequency-masking) — （制作側）マスキングの定義と、キックとベースの例。
  - [Violet Recording: How to EQ mix as a DJ](https://violetrecording.com/how-to-eq-mix-as-a-dj/) — ブレイクダウンでベースが抜ける瞬間が好機。
  - [DDT: The only five DJ transitions you'll ever need](https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/) — 2つのキックと2つの低域は悪化するだけ、ヒップホップなどでは簡単な方法で通じる。
  - [NI: DJ transitions](https://blog.native-instruments.com/dj-transitions/) — single phrase beatmatch はEQ操作なし。

#### P27 ベーススワップ：新しい曲の低域を切って入れ、フレーズの区切りで2曲の低域を入れ替える

- **一文での原理**：入ってくる曲の低域を最初に切ってから重ね、フレーズの区切りで、出ていく曲の低域を切り、入ってくる曲の低域を戻す。
- **なぜそうなるか**：低域を1曲だけに持たせるため（P26）。入れ替えを区切りで行うのは、曲の変化が区切りで起きるため（P13）。
- **数値や手順**（資料別）：
  - DDT（Why your DJ mixes sound muddy、最も詳しい）：①旧曲の終わりまで約48秒、新曲は曲頭にキュー、EQは全バンド12時、チャンネルフェーダーは両方上げ、クロスフェーダーは中央。②新曲のベースEQを最小にして再生を始める。③旧曲のEQは触らずに混ぜ始める（低域が1本なのできれいに聞こえる）。④2フレーズ（16小節）経ったら、フレーズの頭で旧曲のベースを下げ、新曲のベースを上げる。⑤新曲が低域を持ったら旧曲を外す。ステムを使う派生版もある（EQは減らすだけ、ステムは完全に除く）。
  - DDT（Only five transitions）：8小節のトランジションの4小節目で入れ替える。
  - NI：ビートを合わせ、B曲の Low を切ってから入れる。両曲が鳴っている状態で、B曲の Low を上げつつ A曲の Low を下げる（小節数の指定なし）。
  - DJ Pool（トランジション記事）：B曲の Low を下げてからフェーダーを開き、8または16小節かけて入れる。次のフレーズでB曲の Low を上げ、A曲の Low を下げる。両方のベース操作を中央より上に押し込まない。
  - Violet Recording：ビートとフレーズを合わせ、新曲の Low を最小にし、リズムが追える程度にフェーダーを上げ、フレーズの区切り（8／16／32小節）で入れ替え、旧曲を下げて抜く。
  - Pirate：新曲の Low を上げ、旧曲の Low を完全に切る。MID も切るとベースが目立つ。
  - DJ.Studio：旧曲の Low を徐々に下げつつ、新曲の Low を同時に上げる。新曲のベースが出た瞬間には、旧曲のベースは完全に消えているべき。
  - **一瞬か、徐々にか**：DDT は区切りで一気に入れ替える方法だけを書く。MusicRadar は、B曲のイントロの間にA曲の低域を徐々に削り、Bのベースが始まる頃にはAのベースが大幅に減っているようにする方法と、もっとはっきり切りたいならハイパスフィルターを使う方法を挙げる。DJ.Studio は徐々に行うと滑らかと述べる。DJ Pool は、同じつなぎを「一瞬／2拍／4拍／EQなし」の4通りで録音して聞き比べる練習を勧め、穴が空けば間が空いている、ブーミーなら重なっている、一瞬の入れ替えは鋭いドロップ向き、徐々の受け渡しは転がるハウス向き、とする。
- **例外・条件**：
  - 位置はフレーズの境目（8／16／32小節の頭）が通例だが、DJ Pool は「8／16／32のフレーズ長は慣習であって規則ではない」と述べる。
  - 入れ替えても、キーが合っていなければ和声の衝突は残る（DJTT 2012）。
  - 先にゲインを合わせてから Low を切る。Low を切ると音が小さく聞こえ、後からゲインで直したくなるが、順序を逆にしない（DJ Pool）。
  - 新しい曲を入れるとき「最初はベースを切る」点は、全資料で一致している。
- **確度**：○ — 「新しい曲の Low を切って入れ、フレーズの区切りで入れ替える」という手順は複数資料で一致。入れ替える小節は資料で違い、同じ DDT の2記事でも数字が違う（16小節後／8小節中の4小節目）。一瞬か徐々にかも意見が割れる（6章）。自動DJの研究（Vande Veire & De Bie 2018、Mosaikbox 2024）はこの手法を組み込んでいるが、実際のミックスで頻度やタイミングを集計した研究は見つからなかった（5章）。
- **出典**：
  - [DDT: Why your DJ mixes sound muddy](https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/) — 新しい曲のベースを最初から切り、16小節後のフレーズの頭で入れ替える。
  - [DDT: The only five DJ transitions you'll ever need](https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/) — 8小節のトランジションの4小節目で入れ替える。
  - [NI: DJ transitions](https://blog.native-instruments.com/dj-transitions/) — 基本のつなぎ方の1つとしての手順。
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — 8／16小節かけて入れ、次のフレーズで入れ替える。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — 4通りの聞き比べ練習、ゲインとの順序。
  - [Violet Recording: How to EQ mix as a DJ](https://violetrecording.com/how-to-eq-mix-as-a-dj/) — 5段階の手順とフレーズの区切り。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — 旧曲の Low を完全に切る。
  - [DJ.Studio: DJ EQ mixing](https://dj.studio/blog/dj-eqmixing) — 徐々に同時に入れ替える方式。
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — 徐々に削る方法と、ハイパスで切る方法。
  - [MIK: Beyond Beatmatching 第5章](https://mixedinkey.com/?p=813) — ダンス音楽は通常32拍のフレーズで、新しい要素はフレーズの頭に入る。

#### P28 1回のブレンドでは「準備 → 入れる → 区切りで入れ替える → 抜く → 元に戻す」の順に操作する

- **一文での原理**：典型的なEQブレンドは、準備（ゲインを合わせ、新しい曲の LOW を切る）→ 新しい曲を入れる（フェーダーを上げる）→ フレーズの境目で LOW を入れ替える → 旧曲を抜く → EQ を元に戻す、の順に進む。
- **なぜそうなるか**：ゲインはEQがフラットなうちに合わせないと、低域を切った状態の音量に引きずられる（DJ Pool）。入れ替えの理由は P26・P27 のとおり。
- **数値や手順**：
  - DJ Pool の8段階（準備から後片付けまでを通して書いた唯一の資料）：①両方のEQを12時、両方のフェーダーを下げて準備。②新しい曲をキューし、EQがフラットなうちにゲインを合わせる。③新しい曲の LOW を最小に、MID と HIGH は中央。④準備したフレーズの1拍目に新しい曲を再生し、フェーダーを徐々に上げる。⑤キックの位置を確かめ、ずれたら直す。⑥次のフレーズの1拍目で、旧曲の LOW を切り、新しい曲の LOW を中央に戻す。⑦続く1フレーズで旧曲のフェーダーを下げる。⑧次の曲を読み込む前に、旧曲のEQを中央に戻す。
  - Violet Recording の5段階と DDT の4段階は、同じ構造を短く述べる（P27）。
  - 3バンドに広げる場合（MusicRadar）：長くなめらかなつなぎで、B曲の3バンドを全部下げて入れ、音量を上げてから、B曲の各バンドを徐々に上げつつ、A曲の同じバンドを下げる。
  - 高域から入れる場合（DJ.Studio）：B曲の Low と Mid を全部切り、ハイを11〜12時にして入れ、まずハイだけが乗り、次に Mid、最後に Low の順に入れ替える。
  - フィルターを使ったときは、後で中央に戻す（DJ Pool）。
- **例外・条件**：EQ は基本12時（フラット）に戻して準備する（DDT、Pirate）。Pirate は、ビートを合わせる前にEQを12時に戻しておかないと聞き取りにくいと述べる。ブース（モニター）とフロアで音が違うことがある（サブウーファーの置き方でブースが低音過多に聞こえる）ので注意する（Pirate）。ヘッドホンで次の曲と音色を比べる（DDT）。
- **確度**：○ — 骨格（LOW を切って入れる → 境目で入れ替える → 旧曲を抜く）は複数資料で一致。何小節かけてフェーダーを上げるかなどの細部は資料で違う。
- **出典**：
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — 準備から後片付けまでの8段階。
  - [Violet Recording: How to EQ mix as a DJ](https://violetrecording.com/how-to-eq-mix-as-a-dj/) — 5段階の流れ。
  - [DDT: Why your DJ mixes sound muddy](https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/) — 4段階の流れと初期設定。
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — 3バンドを順に入れ替える長いブレンド。
  - [DJ.Studio: DJ EQ mixing](https://dj.studio/blog/dj-eqmixing) — ハイ → Mid → Low の順の入れ替え。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — EQは12時から、ブースとフロアの違い。
  - [DDT: Adding EQ, filters and effects](https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/) — ヘッドホンで次の曲と比べる。
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — フィルターを中央に戻す。

#### P29 中域ではボーカルどうし、高域ではハイハットどうしをぶつけない

- **一文での原理**：中域ではボーカルどうし・メロディどうし、高域ではハイハットなどのパターンどうしがぶつかるので、どちらを主役にするかを決めて、もう一方の帯域を少し削る。
- **なぜそうなるか**：同じ帯域を使う要素が重なると、聞き分けにくくなる（資料の説明は「競合する」「混み合う」という程度）。
- **数値や手順**：
  - DJTT 2012（EQ Blend）：A曲に耳障りな中域のリフ、B曲がボーカル主体なら、A曲の MID を削ってボーカルの居場所を作る。削りすぎると倍音まで失われて不自然になるので、必要最小限にする。
  - DJ.Studio：B曲のボーカルが入るときに A曲の MID を削り、2つのリードボーカルがぶつからないようにする。A曲がメロディの強いインストなら特に重要。
  - DJ Pool：入ってくる曲の MID を下げる方法と、出ていく曲の MID を下げる方法を試す。どちらのボーカルを勝たせるか決める。リードボーカルが2つ同時に鳴るのは避け、できればインストの部分に移す。HIGH は、入ってくる曲を中央で入れて小さく削ってみて、出ていく曲が抜けるのに合わせてゆっくり戻す。
  - Pirate：MID はボーカルを制御する。アカペラをインストに重ねるなら、インストの MID を下げる。HIGH はハイハットを引き立てる。2つのハイハットのパターンがぶつかると雑然とする。
  - MusicRadar（High EQ switch）：B曲の HIGH を下げて入れ、混ざったら A曲の HIGH を下げて B曲の HIGH を上げ、ハイハットとパーカッションを入れ替える。
  - DDT（Rock The Dancefloor）：入ってくる曲の低域・高域を切り、フィルターで中域だけを出す使い方（例：サックスのリフ）。
  - Violet Recording：低域が最も重要で、中域・高域は重なっても許されやすいので、先にベーススワップを練習し、その後で MID／HIGH を重ねる。
- **例外・条件**：EQ はアカペラの抽出や単一の楽器の分離のための万能の道具ではない（DJTT 2012）。中域のカットは帯域が重なるので、他の要素にも影響する（DJ Pool）。
- **確度**：○ — 中域でボーカルをぶつけないことは複数資料で一致。高域のハイハットの入れ替えは MusicRadar・Pirate・DJ Pool が言及（具体的な手順は MusicRadar が最も明確）。どの帯域をどれだけ削るかの数値は見つからなかった（資料は「耳で」とする）。
- **出典**：
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — ボーカルのために相手の MID を必要最小限削る。
  - [DJ.Studio: DJ EQ mixing](https://dj.studio/blog/dj-eqmixing) — ボーカルが入るときに相手の MID を削る。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — ボーカルの優先順位、HIGH は小さな補正。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — MID はボーカル、HIGH はハイハット、ぶつかると混乱する。
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — HIGH の入れ替えの手順。
  - [Violet Recording: How to EQ mix as a DJ](https://violetrecording.com/how-to-eq-mix-as-a-dj/) — 低域が最優先、中・高域は後で。
  - [DDT: Adding EQ, filters and effects](https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/) — フィルターで中域だけを入れる例。

#### P30 通常のEQは最小でも音が少し残る。キル（アイソレーター）は完全に消せる

- **一文での原理**：通常のミキサーEQは最小にしても帯域をゼロにせず（約−24〜−26dB）、アイソレーター（キル）は最小で帯域を完全に消す（−∞dB）。ベーススワップの「切れ」は、この違いで変わる。
- **なぜそうなるか**：EQ の設計（減衰の深さ）が違うため。
- **数値や手順**：
  - Pioneer DJM-750 マニュアル：各バンド −26dB〜+6dB。EQ CURVE スイッチで「ISOLATOR」と「EQ」を切り替えられる。
  - Pirate：通常のEQは約−26dBまで。DJM-900NXS2 などには EQ／ISOLATOR の切替があり、アイソレーターなら−∞dB の完全キル。つまみ12時が0dB、ブーストは約+6〜+10dBだが約1時を超えない方がよい。
  - Allen & Heath Xone:24：3バンド・アイソレーターEQ。左いっぱいで「Total Kill」（約−75dB）、右いっぱいで+6dB。
  - djay：Classic EQ は−24dB〜+6dB でフルキルなし。Isolator EQ はフルキル。
  - NI Traktor：Z ISO EQ は24dB／オクターブの傾きを持つフルキルのアイソレーター。中央でも位相が変わるが、実用上は聞こえない。
  - DJTT 2012：フルキルが標準になりつつあり、Pioneer や Allen & Heath の最新機はEQの特性を選べる。
  - 使い分け：アイソレーターモードはフルキルが得られ、フェーダーでじわじわ混ぜる方法に向く。EQモードは素早くつまみを動かすときに穏やか（Pirate）。フルキルを当てにする前に、自分のミキサーの最小値を確かめる（DJ Pool）。最小でも一部の低域が残る機種がある（例の Low は−24〜+9dB。Violet Recording）。
  - 用語の注意：「アイソレーター」には2つの意味がある。(a) 上のようなミキサー内蔵EQのフルキルのモード。(b) マスター出力に挿す単体の高品位EQ（DJTT 2011）。(b) は内蔵EQより広い低域（例：E&S X3004 は約10〜300Hz、DJM-800 の低域EQは約10〜100Hz）を制御でき、混ぜるためというより、劇的・リズミックに音を操作する道具とされる。
- **例外・条件**：Xone:24 の「Total Kill」は約−75dB で、厳密な−∞ではない。
- **確度**：○ — 通常のEQ（約−24〜−26dB）とキル（−∞）の違いは、公式マニュアル2種を含む複数資料で一致。どちらがよいかの好みは資料で違う。
- **出典**：
  - [Pioneer: DJM-750 クイックスタートマニュアル](https://docs.pioneerdj.com/Manuals/DJM_750_DRH1309_quickstart_manual/?Page=6) — −26dB〜+6dB と ISOLATOR／EQ の切替。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — 通常のEQは約−26dB、アイソレーターは−∞dB、つまみ位置と dB の対応。
  - [Allen & Heath: Xone:24 User Guide](https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide) — 3バンド・アイソレーター、Total Kill と+6dB。
  - [djay: Sound settings](https://help.algoriddim.com/user-manual/djay-ios/settings/sound) — Classic（キルなし）と Isolator（フルキル）。
  - [NI: Traktor Pro 2 EQ and filter models](https://support.native-instruments.com/support/solutions/articles/69000879507-traktor-pro-2-eq-and-filter-models) — Z ISO＝フルキル、位相の注記。
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — フルキルの標準化。
  - [DJTT 2011: Mixing with DJ isolator mixers](https://djtechtools.com/2011/12/11/an-introduction-to-mixing-with-dj-isolator-mixers/) — 単体アイソレーターの意味と位置づけ。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — 最小値の違いと、使う前の確認。
  - [Violet Recording: How to EQ mix as a DJ](https://violetrecording.com/how-to-eq-mix-as-a-dj/) — 最小でも低域が残る機種。

#### P31 EQは「足す」より「削る」のに使う

- **一文での原理**：EQは基本的にカット（削る）に使い、強調したい要素があるなら、もう一方の競合する帯域を削る。
- **なぜそうなるか**（理由は資料ごとに違う）：
  - DDT（Cut, don't boost）：EQでブーストすると、すでに設定したゲインを実質的に上書きし、気づかないうちに赤まで押し込む。2曲目が入ると一気に悪化する。
  - DJ Pool：両曲をブーストすると全体の音量が上がる。競合する帯域を削れば、ヘッドルーム（歪むまでの余裕）が保たれる。
  - DJ.Studio：削れば全体の音量を上げずに要素を目立たせられ、歪みを避けられる。約1時を超えるブーストは歪み、戻したときに不自然。
  - Violet Recording：ブーストはヘッドルームを使い切り、歪みに近づく。
  - MusicRadar：高域・中域のブーストは、DJと客の耳、サウンドシステムを傷める可能性があり、リミッターがない会場もある。
  - Pirate：大きなブーストは避け、他の帯域を少し削る。
  - DDT（Rock The Dancefloor）：カットを優先し、足りない音量はチャンネルのゲインで補う。
- **数値や手順**：Pioneer DJM-750 と Allen & Heath Xone:24 は、ブーストを+6dB 程度に制限している。
- **例外・条件**（ブーストが認められる場合）：
  - 問題の修正（古い曲に低域を足すなど）。ただしメーターと耳で確かめる（MusicRadar）。
  - 「会場のEQ」：客が入ると低音が吸われるので、ベースを上げる必要が出ることがある（DDT）。
  - 音色合わせ（トーンマッチング）：ヴァイナル由来の曲のハイを上げる（DJTT 2012）。
- **確度**：○ — 複数資料で一致。理由は、ゲインの構造、ヘッドルーム、歪み、耳と機材の保護と、資料によってさまざま。
- **出典**：
  - [DDT: The big EQ trap for new DJs](https://www.digitaldjtips.com/big-eq-trap-new-djs/) — ブーストはゲイン設定を上書きし、赤に達しやすい。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — 削ることでヘッドルームが保たれる。
  - [DJ.Studio: DJ EQ mixing](https://dj.studio/blog/dj-eqmixing) — 約1時以上のブーストの危険。
  - [Violet Recording: How to EQ mix as a DJ](https://violetrecording.com/how-to-eq-mix-as-a-dj/) — ブーストがヘッドルームを消費する。
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — 耳と機材へのリスク、修正用途での例外。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — 大きなブーストを避ける。
  - [DDT: Adding EQ, filters and effects](https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/) — カット優先、不足はゲインで、会場のEQ。
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — トーンマッチングでのブースト。

#### P32 フィルター（ハイパス／ローパス）は、EQより極端な「1つまみのEQ」として使える

- **一文での原理**：フィルターは、カットオフ周波数より上（または下）を一気に削る1つのつまみで、EQより正確で、同時により極端である。つなぎでEQの代わりに、またはEQと一緒に使える。
- **なぜそうなるか**：EQは決まった帯域を下げるのに対し、フィルターはカットオフ周波数を動かせ、それより上（下）をすべて除く（MusicRadar）。ローパスは高域と高中域を、ハイパスは低域と低中域を除く。
- **数値や手順**：
  - DDT（Rock The Dancefloor）：フィルターは「うねり付きの1つまみEQ」。中央がオフ、左がローパス、右がハイパス。フレーズにかけて曲を導入したり、出ていく曲をゆっくり除いたりする。
  - MusicRadar：2曲の一方にローパス、他方にハイパスをかけて、その場で新しい混合版を作ることができる（EQではできない使い方）。イントロをループし、ヘッドホンでこもった音になるようローパスをかけ、つなぎを始めてフィルターをゆっくり開き、開き切ったらループを止める。
  - NI（filter fade）：キー・BPM・フレーズを合わせ、両デッキのフィルターをオンにする。B曲のフィルターを右いっぱい（ハイパス）にし、ミックス地点でB曲の音量を上げ、B曲のフィルターを中央へ回しつつ、A曲のフィルターを左（ローパス）へ回す。A曲が左いっぱいになったらフェードアウトする。音数の多い曲どうしに向く。
  - DJ Pool（filter fade）：B曲をベースを下げて静かに入れ、約8小節かけて A曲のフィルターをゆっくりハイパス側へ回して薄くし、その間にベースを入れ替え、フィルターが耳障りになる前に A曲を下げる。
  - Allen & Heath Xone:24：電圧制御のフィルター（VCF）で、HPF／LPF の切替、カットオフ（−3dB点）、レゾナンス（共振）を操作できる。
  - Traktor：フィルターの種類として Ladder／Xone／Z があり、傾きとレゾナンスが違う。
- **例外・条件**：フィルターはEQより極端なので、多用すると退屈になる（MusicRadar）。EQかフィルターかは、好みとセットの文脈次第（MusicRadar）。A曲のフィルターを回す向きは資料で違い（NI はローパス側、DJ Pool はハイパス側）、NI も曲によっては逆にすると書くので、決まった向きはない（6章）。
- **確度**：○ — フィルターとEQの違いと基本の使い方は複数資料で一致。向きや小節数は資料で違う。
- **出典**：
  - [MusicRadar: EQ and filter tricks for DJs](https://www.musicradar.com/news/eq-and-filter-tricks-for-djs) — EQとフィルターの違い、ローパスを開く手順。
  - [DDT: Adding EQ, filters and effects](https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/) — 「うねり付きの1つまみEQ」、導入・除去・併用。
  - [NI: DJ transitions](https://blog.native-instruments.com/dj-transitions/) — filter fade の手順（B：ハイパス → 中央、A：ローパスへ）。
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — filter fade を A曲のハイパス方向で説明。
  - [Allen & Heath: Xone:24 User Guide](https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide) — VCF の HPF／LPF、カットオフ、レゾナンス。
  - [NI: Traktor Pro 2 EQ and filter models](https://support.native-instruments.com/support/solutions/articles/69000879507-traktor-pro-2-eq-and-filter-models) — フィルターの種類。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — HPF／LPF はEQに似た効果だが同じではない。

#### P33 曲ごとの音量は、ゲイン（トリム）でそろえる

- **一文での原理**：曲ごとの入力レベルの違いはゲイン（トリム）でそろえ、つなぎの前後で音量が大きく変わらないようにする。
- **なぜそうなるか**：ゲインは EQ やフェーダーの前で入力レベルをそろえるもので、これが正しければ後段が予測どおりに動き、混ぜたときにバランスが取れる（DDT）。異なる素材（マイク、別の機材、ターンテーブル、古いMP3）を混ぜるとレベルがずれる（DDT）。
- **数値や手順**：
  - DDT（Mixer gain controls）：曲の最も大きい部分まで飛ばして再生し、メーターが「オレンジに入るが赤には入らない」ようにゲインを合わせる。EQのブーストやマスターで補わず、新しい入力ごとにゲインを設定する。フェードしていく曲のゲインを上げて、体感の音量を保ち、つなぎの時間を稼ぐ方法も紹介する。
  - DDT（Crossfader, line fader, gains）：ゲインはVUメーターで緑の上端付近、赤に触れない程度にそろえる。
  - DJ Pool：LOW を切ると聴感上チャンネルが小さくなるので、ゲインはEQがフラットなうちに合わせる。
  - 2曲を足すと大きくなる：DJTT 2012 は、2つの音源を混ぜると1つのときより大きくなるので、EQで各音源のバランスを取って共存させると述べる。DJ Pool は、両曲をブーストすれば全体の音量が上がると述べる。なぜ（何dB）大きくなるのかの説明は見つからなかった。
  - Mosaikbox（自動DJの研究）は、音量を −14 LUFS にそろえる規則を組み込んでいる（測定ではなく、システムの設定）。
- **例外・条件**：同じジャンルの新しい曲どうしなら、ゲインをいじらなくても済むことが多い（DDT）。
- **確度**：◎ — 教材で一致。実際の DJ セット（BBC Essential Mix 114本）では、隣り合う区間の音量差が 0.76 ± 0.71 dB で、ランダムな EDM の並び（3.18 ± 3.07 dB）より小さかった（Kell & Tzanetakis 2013）。フェーダーとEQを推定した研究は、実際のミックスはトランジションの間もエネルギーがおおむね一定だと定性的に述べている（Kim ら 2022）。ただし、Kell & Tzanetakis は2分の区間で比べており、曲の境目とは一致しない。
- **出典**：
  - [DDT: Mixer gain controls – three tips](https://www.digitaldjtips.com/mixer-gain-controls-three-tips/) — ゲインの役割、メーターの合わせ方、異なる素材の注意。
  - [DDT: Crossfader, line fader and gains](https://www.digitaldjtips.com/questions-whats-difference-crossfader-line-fader-gains/) — ゲインは入力レベルをそろえるもの。
  - [DJ Pool: DJ EQ mixing for beginners](https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/) — ゲインはEQフラットのうちに。
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — 2つの音源を混ぜると音量が上がる。
  - [Kell & Tzanetakis 2013（ISMIR）](https://archives.ismir.net/ismir2013/paper/000210.pdf) — 実際のDJセットの音量差。
  - [Kim ら 2022（DAFx）](https://mac.kaist.ac.kr/pubs/KimYangNam-dafx2022.pdf) — トランジション中のエネルギーはおおむね一定、という観察。
  - [Mosaikbox（Sowula & Knees 2024、ISMIR）](https://zenodo.org/records/14877463/files/000093.pdf) — −14 LUFS にそろえる規則。

#### P34 どの段でも赤（クリップ）に入れず、余裕（ヘッドルーム）を残す

- **一文での原理**：ゲイン、チャンネル、マスターの各段で、メーターを赤に入れない。ピークは赤の手前までにする。
- **なぜそうなるか**：ミキサーで音量を変えられる地点（ゲインステージ）は、多くの場合、入力ゲイン（トリム）、チャンネルフェーダー、マスター出力の3つ。各段に上限があり、超えるとクリッピング（歪み）が起き、スピーカーを傷める可能性もある。一度クリップしたら、後段はその歪みを増幅するだけ（DJTT 2015）。PA の音響担当が赤のDJを嫌うのは、DJミキサーが入る卓のマスターに余裕がなくなるため（DJTT 2015）。Serato は、ヘッドルームを「平均レベルとシステムの最大許容レベルの間の余裕」と定義する。Allen & Heath は、ピークは音を大きくせず、歪みになるだけだと述べる。
- **数値や手順**（メーターの目標は資料で違う）：
  - Gain staging の記事（ノート03はこの手順を「DDT」と書いているが、付いている出典URLは DJTT 2015 の記事だけである）：ミキサーでは、チャンネルフェーダーを全開にした状態で入力ゲインを赤の直前まで。マスターは出力のランプが赤の直前に収まるところ。ソフトでは曲ごとのゲイン（オートゲイン可）で赤の少し手前に、マスターは12時。音楽の平均は0dB付近（緑の上端）、ピークがオレンジに届く程度。
  - Serato：ソフトのデッキのメーターは赤の直前。ミキサーは黄色かオレンジで、赤は不可。最も大きい曲でもミキサーをクリップさせない。マスター出力は、最も大きい曲をかけてセットアップ時に（または音響担当の指定で）決めておく。
  - Allen & Heath Xone:24：キュー中に緑のメーターが約0に来るようにゲインを設定し、ピークは+6〜+9付近（青）、通常の音楽は約−6〜+6。赤が点き続けるならゲインを下げる。ゲインの範囲はオフ〜+10dB。
  - Pirate：トリムの範囲は−∞〜+9／+10dB程度。ゲインは約12時を超えない方がよく、赤や CLIP が出たら下げる。
- **例外・条件**：目盛りの意味は機種によって違う。
- **確度**：○ — 「赤に入れない、ピークはその手前まで」は複数資料（メーカーの文書を含む）で一致。メーターの具体的な目標は資料で違う（6章）。
- **出典**：
  - [DJTT 2015: Gain staging for DJs – staying out of the red](https://djtechtools.com/2015/10/11/gain-staging-for-djs-staying-out-of-the-red/) — 3つのゲインステージ、クリッピング、設定の手順、赤を避ける理由。
  - [Serato: Gain structure for DJs](https://support.serato.com/hc/en-us/articles/202538480-Gain-Structure-for-DJs) — ゲイン・ヘッドルーム・クリッピングの定義と、メーターの目標。
  - [Allen & Heath: Xone:24 User Guide](https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide) — ゲインの範囲、メーター、ピークの扱い。
  - [Pirate: How to mix using EQ](https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/) — トリムの範囲と12時以下の目安。
  - [DDT: Mixer gain controls – three tips](https://www.digitaldjtips.com/mixer-gain-controls-three-tips/) — オレンジに入るが赤には入らない。

#### P35 チャンネルフェーダーは混ぜるため、クロスフェーダーは素早い切り替えのために使うことが多い

- **一文での原理**：ゲインとマスターが適切に設定されていれば、チャンネルフェーダーは音の強弱とつなぎのための操作に使い、クロスフェーダーは素早く入れる・切るのによく使う。ただし使い方は好みと機材次第である。
- **なぜそうなるか**：ゲインで入力レベルがそろっていれば、フェーダーを全開にしても歪まないので、フェーダーを混ぜ具合の操作に専念させられる（Serato）。
- **数値や手順**：
  - DDT（Crossfader, line fader, gains）：音量の操作は3系統（ゲイン、ラインフェーダー、クロスフェーダー）。ラインフェーダーは、クロスフェーダーが中央のときの全体のブレンドを調整する。多くのDJは約3分の2に置き、必要なら曲を持ち上げられるようにする。クロスフェーダーのカーブが急なら、端からわずかに動かすだけで完全にオン／オフになり、滑らかなカーブならラインフェーダーのように繊細に混ぜられる。
  - Allen & Heath Xone:24：クロスフェーダーのカーブ切替（constant power／transition／fast-cut）と、オフ（バイパス）がある。
  - NI：fade は A曲のチャンネルフェーダーを下げる。cut はクロスフェーダーを一気に振るか、チャンネルフェーダーで入れ替える。クロスフェーダーの割り当てを正しくしておく必要がある。
  - DJ Pool（Fade）：A曲は全開のまま、B曲を8または16小節かけて上げ、次の8または16小節で A曲を下げる。
- **例外・条件**：DDT は、これらは規則ではなく好みと機材次第だとし、全開のラインフェーダーで切る人、クロスフェーダーを使わない人、ゲインで微調整する人もいると述べる。クロスフェーダーのカーブの形を数量的に説明した資料は見つからなかった。
- **確度**：○ — 各つまみの役割は複数資料で一致。どれをどう使うかは好みとされる。
- **出典**：
  - [DDT: Crossfader, line fader and gains](https://www.digitaldjtips.com/questions-whats-difference-crossfader-line-fader-gains/) — 3系統の違いと使い方、好みの問題であること。
  - [Serato: Gain structure for DJs](https://support.serato.com/hc/en-us/articles/202538480-Gain-Structure-for-DJs) — チャンネルフェーダーは強弱とつなぎのため。
  - [Allen & Heath: Xone:24 User Guide](https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide) — クロスフェーダーのカーブ切替。
  - [NI: DJ transitions](https://blog.native-instruments.com/dj-transitions/) — fade と cut でのフェーダー操作。
  - [DJ Pool: DJ transitions for beginners](https://digitaldjpool.com/blog/dj-transitions-for-beginners/) — fade でのフェーダーの動かし方。

### 3.4 和声をそろえる（キー）

#### P36 音程のある要素が重なる区間では、キーの相性が響く（ハーモニックミキシング）

- **一文での原理**：重なって鳴るベース、コード、メロディ、ボーカルが同じ音を使うように、キーの相性がよい曲どうしをつなぐ。ビートが合っていても、キーが合わないと悪く聞こえる、と教材は教える。
- **なぜそうなるか**：2曲の音程のある要素が重なると、キーが違えば互いにぶつかる音（不協和）が出る（MIK）。
- **数値や手順**：
  - キーは24ある（12音 × 長調／短調）。ランダムな2曲が同じキーである確率は1/24。MIK は17,000曲のシミュレーションで一致率4.16%だったと述べる（1/24 は約4.17%）。
  - クラッシュ（外れた混ぜ）は不協和として聞こえ、粗く、緊張して、不快に感じる（MIK）。DDT は「音楽的な列車事故」と呼び、キーを合わせれば大半を防げるが万全ではないと言う。Pioneer DJ ブログでは、Erol Alkan と DJ Puffy がクラッシュをリズムのずれに近い悪さと見なし、David Guetta はクラッシュしたまま長く混ぜるDJを批判する。
  - 避け方（MIK）：キーが合わないときはドラムだけの部分で混ぜる、ブレイクダウンを使う、素早く切る、メロディの重なりを避ける、ボーカルや忙しいリードを競わせない、キューポイントで実際の重なりを試す、キーロックの設定を確かめる。Sef Kombo（Pioneer DJ ブログ）は、クラブで客を煽るときにはクラッシュを許し、EQとフィルターで和らげ、セットの中では最小限にすると述べる。
- **例外・条件**：
  - BPMが合っていてもクラッシュは防げない（MIK）。
  - 一部のDJは意図して不協和を使う（MIK、Jon Dasilva の「sour」な混ぜ。MusicRadar）。
  - EQでベースを入れ替えても、キーが違えば和声の衝突は残る（DJTT 2012）。DJ Pool は、タイミングがよいのに「酸っぱい」ならキーを確かめよと述べる。
- **確度**：△ — 教材はおおむね一致するが、実測の結果が割れる。8秒の House の断片を使った聴取実験では、キーを一致させた条件は、ずらさない条件より協和して聞こえる群に入った。ただし、キー一致よりラフネス（音の粗さ）を最小にした条件の方が快さは有意に高く、著者は大域的なキーは聞こえ方についてほとんど情報を与えないと論じた（Gebhardt ら 2016）。実際のDJセット114本では、キーの変化に統計的に有意な差はなく、著者はDJがキーを選曲の第一の基準にしていないと示唆した（Kell & Tzanetakis 2013）。48組のトランジションを評価したキュレーターは誰も「key clash」を指摘しなかった（Bittner ら 2017、ただしキーで統制していない）。
- **出典**：
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — ベース・コード・メロディ・ボーカルが合うように混ぜることの定義。
  - [MIK: How to use harmonic mixing](https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2) — キーが外れると悪く聞こえる、24キー、1/24、4.16%。
  - [MIK: Avoid clashing keys in a DJ mix](https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/) — クラッシュの説明と避け方。
  - [MIK: Harmonic mixing explained](https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/) — ベース・コード・ボーカルが重なるときに最も役立つ。
  - [Pioneer DJ ブログ: ハーモニックミキシングについてのDJの見解（?p=711）](https://blog.pioneerdj.com/?p=711) — クラッシュへの評価と、EQ・フィルターで和らげる実践。
  - [MusicRadar: Harmonic mixing](https://musicradar.com/news/harmonic-mixing) — 意図的な「sour」ミックス。
  - [DDT: 4 ways harmonic mixing can rescue your DJ sets](https://www.digitaldjtips.com/4-ways-harmonic-mixing-can-rescue-your-dj-sets/) — 「音楽的な列車事故」、大半は防げるが万全ではない。
  - [DJTT 2012: EQ – critical DJ techniques and theory](https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/) — EQは和声の衝突を消さない。
  - [Gebhardt ら 2016（Applied Sciences）](https://mdpi.com/138694) — 聴取実験（34人、8秒の House の断片）。
  - [Kell & Tzanetakis 2013（ISMIR）](https://archives.ismir.net/ismir2013/paper/000210.pdf) — 実際のDJセットでキーの差が見つからなかった。
  - [Bittner ら 2017（ISMIR）](https://archives.ismir.net/ismir2017/paper/000086.pdf) — キュレーターが key clash を指摘しなかった。

#### P37 Camelot ホイールで、相性のよいキーを数字で選ぶ（同じ・±1・A／B の切替）

- **一文での原理**：Camelot ホイールでは、今の曲のコードから「同じ番号・番号±1・番号はそのままで A／B を切替」の4つが相性のよい候補になる。たとえば 8A なら 8A／7A／9A／8B。
- **なぜそうなるか**：Camelot ホイールは5度圏（circle of fifths）を DJ が読みやすい形に並べ直したもので、隣の数字は5度離れたキーである（MIK、DDT、Wikipedia、mixgraph）。Wikipedia は、同じキー・平行調・下属調／属調の関係にある曲が合うと書く。隣どうしは7音のうち6音、A／B の切替（平行調）は同じ7音を共有する、という説明は検索の抜粋経由で、ノート04では参考扱いにされている。
- **数値や手順**：
  - 対応表（MIK）：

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

  - 数字は半音でもエネルギーの評価でもなく、ホイール上の位置である（8A→9A は A minor→E minor で、半音上ではない）。12と1は両方向でつながる（MIK）。
  - 考案と経緯（MIK の資料による）：Mark Davis が考案し、1991年に早見表を時計の形にできるとひらめき「Easymix System」と名づけた。それ以前に Stuart Soroka が1986年に雑誌 *Harmonic Keys* でハーモニックミキシングを DJ に紹介した。
  - Traktor の Open Key は m／d の表記で、数字が Camelot と一致しない。DDT は、どちらか一方に統一し、混ぜないよう勧める。DDT は Camelot はライセンス制で使用に制限があると書く（1資料のみ）。
- **例外・条件**：MIK 自身が、互換のキーは試す候補であって保証ではなく、フレーズ・テンポ・ボーカル・ベースなどが結局の決め手だと書く。平行調（8A↔8B）でも、アレンジによってはぶつかりうる（MIK wiki）。
- **確度**：○ — 基本の4つの動きは MIK・DDT・NI で一致。考案者と対応表は MIK 系の複数ページだけで、MIK 以外の独立した資料（Wikipedia）は5度圏との関係だけを書いている。
- **出典**：
  - [MIK: How to use the Camelot wheel](https://mixedinkey.com/workflows/how-to-use-the-camelot-wheel/) — 8A から 7A／9A／8B。
  - [MIK: 対応表のページ（?p=7073）](https://mixedinkey.com/?p=7073) — 数字とキー名の全対応表、数字は半音ではないという注意。
  - [MIK: Mark Davis のインタビュー（?p=324）](https://mixedinkey.com/?p=324) — 考案の経緯と、互換の4つ。
  - [MIK: How to use harmonic mixing](https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2) — 外側が長調・内側が短調、5度圏の改良。
  - [Wikipedia: Harmonic mixing](https://en.wikipedia.org/wiki/Harmonic_mixing) — Camelot ホイールは5度圏にもとづく（二次資料）。
  - [DDT: ハーモニックミキシングの欠点（?p=2760681）](https://www.digitaldjtips.com/?p=2760681) — 5度圏の作り直しで、理論を学んでいない DJ にも選べるようにした。
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — Open Key との不一致、ライセンス、統一の助言。
  - [NI: Harmonic mixing rules and how to break them](https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/) — Open Key での同じキー・平行調・±1。
  - [mixgraph: Key lock](https://www.mixgraph.io/glossary/key-lock) — ホイールの1歩は5度（二次資料）。
  - [MIK: Harmonic mixing explained](https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/) — 平行調でもぶつかりうる。

#### P38 わざと離れたキーへ動いて、変化や高揚を作る技もある

- **一文での原理**：基本の4つの外へ、意図して動く技がある。代表は番号を2つ上げる「Energy Boost」。
- **なぜそうなるか**：NI は、円の一部を飛ばすと高揚感のあるミックスになり、ピークへの盛り上げに使えると述べる。
- **数値や手順**（MIK）：
  - Energy Boost：+2（同じ文字）。8A→10A。例：7B, 7A, 8A, 8A の流れから 10A へ。使う頻度は20〜30分に1回程度で、毎回ではない。例：Armin van Buuren「My Symphony Of You」（12A、エネルギー7）→「Heading Up High (First State Remix)」（7A、エネルギー8）。
  - Jaws Mix：−5（同じ文字）。8A→3A。ピークでの劇的な驚きに。
  - Pay Attention Mix：−3 または +9（同じ結果）。8A→5A。展開が読めてきたときの変化に。
  - Power Block：同じキーを続ける（8A→8A→8A）。キューで長いイントロを飛ばす。
  - （ノート作成者の推論）12でループするので、−5と+7は同じ位置に着く。+7を「Jaws」と呼ぶ記述は検索の抜粋にあったが、そのページは開いていない。
  - NI の例：Open Key で 10m→12m。
  - 「ファジー」なキーミックス（DDT）：2A なら 1B・3B（斜め）も合うとして、候補を4つでなく6つに広げる。「Ferdinand's Strip」（キー2の例：下に1つ＝7、上に1つ＝9、下に2つ＝12、上に2つ＝4）も紹介。
- **例外・条件**：MIK は、キーの変化だけでエネルギーが上がるとは保証されないと書く。MIK wiki は、+2 は隣より関係が遠く、長く重ねると緊張や衝突が出るので、滑らかな代わりの曲を用意しておくよう勧める。MIK は高度な技は控えめに使うよう書く。
- **確度**：△ — +2（Energy Boost）は MIK・NI・DJTT で言及があるが、MIK の中でも積極的に勧めるページと注意を促すページがある。−5・−3・Power Block は MIK だけ、ファジーは DDT だけ。
- **出典**：
  - [MIK: How to use the Camelot wheel](https://mixedinkey.com/workflows/how-to-use-the-camelot-wheel/) — Energy Boost、Jaws、Pay Attention、Power Block。
  - [MIK: Energy Boost（?p=188）](https://mixedinkey.com/?p=188) — 手順、Armin の例、使う頻度。
  - [MIK: 対応表のページ（?p=7073）](https://mixedinkey.com/?p=7073) — 同じ移動のリストと、エネルギーは保証されないという注意。
  - [MIK: Harmonic mixing explained](https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/) — +2 は長く重ねると緊張が出る。
  - [NI: Harmonic mixing rules and how to break them](https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/) — 円を飛ばすと高揚感、10m→12m。
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — ファジーと Ferdinand's Strip。

#### P39 キーが効くのは、音程のある要素が重なる区間だけである

- **一文での原理**：ドラム中心・打楽器的な曲、ラップやチャント（音程がない）、ドラムだけの区間では、キーの重要度が下がる。
- **なぜそうなるか**：打楽器だけの部分にはキーがないので、合わせる意味がない（DDT）。
- **数値や手順**：
  - DDT（keymixing guide）：ドラムだけのつなぎにはキーがなく、誰も気づかない。
  - DDT（?p=2760681）：メロディ・ベース・ボーカルを含む部分でだけ重要。
  - NI：打楽器中心の DJ ツールでは気にしすぎなくてよい。ボーカル重視の曲とシンセ重視の曲を混ぜるときに一番効く。フロアを埋める曲ならキーに関係なくかけてよい。
  - MusicRadar：Ciel は、ビート主体・打楽器的な音楽ではハーモニーの衝突は起きにくく、テクノは和声が少ない曲が多いと言う。Plastician は、メロディ系のブレンドではキーが必須だが、ビート中心・切り刻み系は無視できると言い、キーが合っているとフレーズの厳密さが緩くなるので、素早く雑なつなぎに向くとも述べる。
  - Pioneer DJ ブログ：Flava D は、大きなドロップ中心のスタイルではメロディ系ほど厳密でなくてよいと言う。DJ Puffy は、ラップやチャントにはキーがないと言う。Butch は、ミニマルな曲はキーが合わなくても合うことが多いと言う。
  - Berklee：DJ向けのイントロ／アウトロにはメロディやハーモニーがほぼないので、キーを気にせず混ぜられる（P16）。
  - 短いつなぎとの関係：DDT は Laidback Luke の言葉として、キーが合っていればゆっくり混ぜ、合っていなければ速く混ぜる、という趣旨を載せている。
- **例外・条件**：「短いつなぎではキーの重要度が下がる」とはっきり述べた資料は見つからなかった。DDT、Pioneer DJ ブログ、MIK のいずれも、短いつなぎを独立した話題として扱っていない（ノート04で確認）。MusicRadar（Plastician）の「素早く雑なつなぎにはキー一致が向く」は、むしろ「短いつなぎではキーが合っていると楽」という向きの記述である。
- **確度**：○ — 打楽器的な曲やドラムだけの区間で重要度が下がることは複数資料で一致。短いつなぎについては ？（明示的な記述が見つからず、Laidback Luke の言葉が間接的な裏づけになるだけ）。
- **出典**：
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — ドラムだけのつなぎ、Laidback Luke の言葉。
  - [DDT: ハーモニックミキシングの欠点（?p=2760681）](https://www.digitaldjtips.com/?p=2760681) — メロディ・ベース・ボーカルを含む部分でだけ重要。
  - [NI: Harmonic mixing rules and how to break them](https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/) — 打楽器中心の曲では気にしすぎない。
  - [MusicRadar: Harmonic mixing](https://musicradar.com/news/harmonic-mixing) — Ciel と Plastician の見解。
  - [Pioneer DJ ブログ（?p=711）](https://blog.pioneerdj.com/?p=711) — Flava D、DJ Puffy、Butch の見解。
  - [Berklee Online: Remix song structure](https://online.berklee.edu/takenote/remix-song-structure/) — イントロ／アウトロには和声の要素が少ない。
  - [MIK: Harmonic mixing explained](https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/) — ベース・コード・ボーカルが重なるときに最も役立つ。

#### P40 キーを動かす（移調する）のは控えめにする

- **一文での原理**：キーロックなしのテンポ変更や、キーシフト機能で音程を動かせるが、大きく動かすと音質が落ちたり、聞きなれた曲が変に聞こえたりするので、控えめにする。
- **なぜそうなるか**：約6%のテンポ変化で約1半音動く（P9）。キーシフトの処理も音質を落とす（DJTT）。
- **数値や手順**：
  - 1半音は Camelot／Open Key のホイール上で7ステップにあたる（Traktor の＋／−ボタン1回＝1半音＝ホイール上の7。DJTT、mixgraph）。mixgraph は、キーロックなしでフェーダーを端（±6%）まで動かすとキーが約半音動き、128BPMなら約121〜135BPMになると述べる。
  - キーシフト（テンポを変えずに音程だけを変える機能）：1つ、次に2つとずらして、入ってくる曲の数字を合わせる（DDT）。2半音を超えるシフトは音質を落とし始め、有名な曲をずらすと違和感を持たれる。ヘッドホンで確かめる（DJTT）。有名なボーカル曲は2半音ずらしても変に聞こえることがある（DDT）。
  - キー同期（Key Sync）ボタン：DDT は、ほとんどの機材で元のキーから離れすぎるので使うなという立場（例外は、ファジーの規則に従う Pioneer CDJ-3000 の版）。David Guetta は、準備段階で曲のキーを変えて希望の順に並べていたと言い、CDJ-3000 の Key Sync を時間の節約として歓迎する（Pioneer DJ ブログ）。
  - キーロックを使わない方法（DDT）：BPMの近い曲を使い、6%＝半音の関係でキーの変化を計画できる（ヴァイナル DJ の方法）。
  - Erol Alkan（Pioneer DJ ブログ）：Master Tempo はキーの情報を無意味にすることがあるが、面白い瞬間を生むこともある。
- **例外・条件**：大きなテンポ変更のときにキーロックを切るDJもいる（mixgraph）。Serato は（記事の時点で）テンポと独立にピッチを変えられなかった（DJTT）。
- **確度**：◎ — 「大きく動かさない」は教材で一致。実際のミックス24,202曲のうち移調されていたのは2.5%で、そのうち94.3%は1半音だけだった（Kim ら 2020）。「6%≒1半音」は DDT・Pioneer コミュニティ・mixgraph、「1半音＝ホイール上の7」は DJTT・mixgraph で一致。「2半音を超えると劣化」は DJTT だけ（△）。
- **出典**：
  - [DDT: Keylocking for beginners](https://www.digitaldjtips.com/keylocking-dj-beginners/) — 6%と半音、キーロックを使わない計画。
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — キーシフトの使い方、Key Sync への立場。
  - [DJTT: mixing タグ](https://djtechtools.com/amp/tag/mixing) — 1半音＝ホイール上の7、2半音を超えると劣化。
  - [mixgraph: Key lock](https://www.mixgraph.io/glossary/key-lock) — 5.95%、7ステップ、128BPMでの範囲（二次資料）。
  - [Pioneer DJ コミュニティ投稿](https://community.pioneerdj.com/hc/en-us/community/posts/22976661955097/comments/22982249986329) — 6%＝半音の計算（ユーザーの回答）。
  - [Pioneer DJ ブログ（?p=711）](https://blog.pioneerdj.com/?p=711) — Guetta と Alkan の実践。
  - [MIK: Avoid clashing keys in a DJ mix](https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/) — キーロックがなければ速度変更で音程も変わる。
  - [Kim ら 2020（ISMIR）](https://arxiv.org/pdf/2008.10267) — 実際のミックスでの移調の頻度と幅。

#### P41 キー検出ソフトは完全ではなく、ソフトどうしでも結果が食い違う

- **一文での原理**：キーの自動検出は間違えることがあり、ソフトによって結果が違うので、表示を盲信せず、重要なつなぎは耳で確かめる。
- **なぜそうなるか**：検出が間違っていると、互換キーの候補リストが当てにならなくなる。ラベルが間違っている、あるいは曲の一部しか表していない場合も同じ（MIK wiki）。
- **数値や手順**（正答率は、テスト・年・正解の定義で大きく違う）：
  - DDT（2020、Reddit 利用者の集計を紹介）：Mixed In Key 76.5%、Traktor 73.8%、Rekordbox 69.2%、Engine Prime 62.5%、djay Pro 61.6%、Serato DJ Pro 60.6%、Virtual DJ 42.7%。方法は詳しく書かれておらず、正解の定義もない。MIK の Yakov は、人間どうしでも一致は75%程度と主張する。筆者は、最高でも4曲に1曲は外れるので盲信するなと述べる。
  - DJTT（2015）：Beatport の66曲を、6人の多数決（正解のキー）と比べた。MIK 7＝86%、Serato 1.8＝70%、Rekordbox 4.0.2＝70%、Traktor Pro 2.10＝47%、Virtual DJ 8＝41%、Beatport のタグ＝61%。簡単な24曲の三和音のテストでは順位が逆転し、Rekordbox 3.3.0 は96%、MIK は75%だった。
  - Crossfader（MIK 11、MIK 提供の記事）：200曲超で MIK 11・Rekordbox・Serato を比べ、3つ全てが一致したのは39%。Serato の結果の45%、Rekordbox の38%が MIK と違った。ソフトごとの正答率は載っていない。
  - DJTT（2010）：筆者のテストで約60%。
  - コツ：検出ソフトを1つに統一する。一貫して間違う方が、ばらばらに間違うより対処しやすい（DDT）。Sef Kombo は、まず耳を鍛えよ、道具は常に正確ではないと言う（Pioneer DJ ブログ）。
- **例外・条件**：MIK が上位に出る集計が多いが、その多くは MIK 側の資料か、MIK を高く評価する集計である。
- **確度**：◎ — 「完全ではなく、ソフト間で食い違う」は教材で一致。研究でも、20曲のうち6曲は専門家でもキーを1つに決められず、Traktor の判定が専門家と一致したのは6件だけだった（Gebhardt ら 2016）。各ソフトの具体的な正答率は資料で大きくばらつく（△）。
- **出典**：
  - [DDT: Best DJ key detection 2020](https://www.digitaldjtips.com/best-dj-key-detection-2020/) — ソフト別の一致率の集計と、盲信するなという助言。
  - [DJTT 2015: Key detection software comparison](https://djtechtools.com/2015/11/16/key-detection-software-comparison-2015-edition) — 66曲と24曲のテスト。
  - [Crossfader: Mixed In Key 11](https://wearecrossfader.co.uk/blog/mixed-in-key-11/) — 3ソフトの一致は39%（スポンサー記事）。
  - [DJTT 2010: To key or not to key](https://djtechtools.com/2010/03/23/to-key-or-not-to-key/) — 約60%。
  - [MIK: Harmonic mixing explained](https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/) — 誤ったラベルでは候補が役に立たない、耳で確かめる。
  - [Pioneer DJ ブログ（?p=711）](https://blog.pioneerdj.com/?p=711) — まず耳を鍛える。
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — どのソフトも100%ではない、1つを使い続ける。
  - [Gebhardt ら 2016（Applied Sciences）](https://mdpi.com/138694) — 専門家でもキーが決まらない曲、Traktor と専門家の一致。

#### P42 ハーモニックミキシングは道具であって、規則ではない

- **一文での原理**：キーを合わせることは便利な道具だが、それだけで選曲を決めると、単調で保守的なセットになる。賛成派・懐疑派の資料に共通する結論である。
- **なぜそうなるか**：正しい選曲は「今この客に今かけるべき曲」であって、「キーが合うから」選ぶのは本末転倒になりうる（DDT）。
- **数値や手順**（批判と留保）：
  - DDT（?p=2760681）：キーが合うから選ぶ危険、Key Sync で曲を大きくずらすとキーが合っても不自然になること、一晩中キーを合わせると退屈になること。キーチェンジは「句読点」のように働く。
  - DDT（to mix in key or not）：キーで並べ替えることに中毒になると単調になり、合わない曲を避けるようになる。衝突さえ避ければ、セットの一部はキーを無視してよい。
  - DJTT（2010）：長く混ぜすぎると「地獄のキークラッシュ」になる。厳密なキー一致が最良の次の曲を妨げる。キー一致は「おまけ」。主観や非公式のテストが多い記事。
  - MusicRadar：ArielleNYC は混ぜが退屈になりセットが動的でなくなったと言い、Objekt はキー表示に頼ると選曲が保守的になると批判し、Jon Dasilva はキーだけで選ぶのは本質を外していてエネルギーと制作のスタイルの方が重要だと言う。
  - Pioneer DJ ブログ：Erol Alkan は、フィルターで一致だけを探すと偶然の出会いを失うと言う。編集者は、全員が肯定派だが軽く扱っている（個人の選択）と総括する。Butch は「耳が常に王」と言う。
- **例外・条件**：メロディ系のブレンドではキーが必須とする DJ もいる（Plastician、P39）。
- **確度**：○ — 複数資料で一致。実測では、実際のDJセットでキーが選曲の第一の基準になっていないことを示唆する結果がある（Kell & Tzanetakis 2013）が、これは「道具として使うべきだ」という主張そのものを確かめたものではない。
- **出典**：
  - [DDT: ハーモニックミキシングの欠点（?p=2760681）](https://www.digitaldjtips.com/?p=2760681) — 3つの欠点と「道具であって規則ではない」。
  - [DDT: To mix in key or not](https://www.digitaldjtips.com/to-mix-in-key-or-not/) — 中毒への警告と、キーを無視する区間。
  - [DJTT 2010: To key or not to key](https://djtechtools.com/2010/03/23/to-key-or-not-to-key/) — 賛否両論、キー一致は「おまけ」。
  - [MusicRadar: Harmonic mixing](https://musicradar.com/news/harmonic-mixing) — ArielleNYC、Objekt、Jon Dasilva の見解。
  - [Pioneer DJ ブログ（?p=711）](https://blog.pioneerdj.com/?p=711) — 肯定派DJたちの留保。
  - [DDT: The ultimate guide to keymixing](https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/) — 道具であって規則ではない。

### 3.5 流れを作る（エネルギー、選曲、セットの構成）

#### P43 セット全体のエネルギーは、上げ続けるのではなく、山と谷の波で動かす

- **一文での原理**：エネルギーは波で動かす。基本は、同じ水準を保つ／1つ上げる／1つ下げるで、大きく急に下げるのは意図したリセットのときだけにする。
- **なぜそうなるか**：序盤に大きな曲を出しすぎると、後で動ける余地がなくなる（DDT）。谷が息継ぎになる（MIK の本）。
- **数値や手順**：
  - DDT（Matt Challands）：高エネルギーの曲を4〜6曲続けてから、感情的な曲で緩める。これを繰り返す。
  - DDT（keep people on the dancefloor）：BPMを直線的に上げるのではなく、山と谷で組む。テンポが遅くてもエネルギーの強い曲はある。
  - Crossfader：エネルギーを決める要素として、テンポ・知名度・密度・低域・雰囲気を挙げ、一度に変えるのは1〜2要素にとどめる。
  - MIK：ウォームアップ＝低〜中で徐々に上げる／ピーク＝高い／リセット＝低めにして空間を作ってからまた上げる。「1レベルずつ動く」を目安にする（P44）。
  - MIK の本：流れ（ebb and flow）が重要で、リズムを山と谷の地形と見なす。
- **例外・条件**：エネルギーは BPM ではない（MIK、DDT）。
- **確度**：○ — 「山と谷で動かす」は MIK・DDT・Crossfader で一致。実測は見つかっていない。
- **出典**：
  - [DDT: When to play your best tunes](https://www.digitaldjtips.com/why-djing-is-like-sex-or-when-to-play-your-best-tunes/) — 高エネルギーを4〜6曲続けてから緩める。
  - [DDT: How do I keep people on the dancefloor](https://www.digitaldjtips.com/your-questions-how-do-i-keep-people-on-the-dancefloor/) — 山と谷、遅くても強い曲がある。
  - [Crossfader: How to know what to play next](https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/) — エネルギーの5要素、一度に1〜2要素。
  - [MIK: Sorting playlists by energy level](https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/) — ウォームアップ・ピーク・リセット。
  - [MIK: Use energy level detection](https://mixedinkey.com/workflows/use-energy-level-detection/) — 1レベルずつは固定の法則ではない。
  - [MIK: Control the Energy Level of Your DJ Sets](https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets) — 流れと、山と谷の地形。

#### P44 曲の「強さ」を1〜10で評価して、1段ずつ動かす（MIK のエネルギーレベル）

- **一文での原理**：MIK は曲の強さを1〜10で評価し、キーと BPM に加えて、セットの強さを管理する第3の目印として使う。目安は1段ずつ動かすこと。
- **なぜそうなるか**：MIK の説明では、主に高音域の成分（明るいハイハット、パーカッション、鋭いシンセ）が評価に効く。攻撃的で密なアレンジは上がり、滑らかで穏やかなアレンジは下がる。アルゴリズムの詳細は書かれていない。BPM とは別物（120BPMでも落ち着いた曲はある）。
- **数値や手順**（MIK の各レベルの説明）：
  - 1：ビートがなく、眠くなる。クラブ向きでない。
  - 2〜4：チルアウト・ラウンジ。踊りにくい。4はレストランのBGMのよう。
  - 5：人が踊り始める。ディープハウス、ミニマル、一部のテクノ・テックハウス。
  - 6：汗をかかずに踊れる。一晩中かけても飽きられない。
  - 7：非常に高いエネルギー。ビッグルーム、プログレッシブハウス、EDM、トラップ。
  - 8：フェスのアンセム。大きなドロップ。一晩中は持たず、通常ブレイクダウンを挟む。
  - 9：ドロップが1〜2分で人を疲れさせる。ダブステップなど。
  - 10：まれ。
  - 別のページの粗い分類：1–2 静か、3–5 低〜中（ラウンジ、夜の序盤）、6–7 踊れて快活、8–10 高強度。2つのページで区切り方が完全には一致しない。
  - 動かし方：レベル5からは4・5・6へ。5→7は急すぎる。クラブでは5から始め、客が入ると6、盛り上がったら7。オープニングの DJ は8以上を避ける。夜10時（開店直後）にレベル9は運営から冷たい目で見られる。例外として、Skrillex のセットでの4→6の短いクールダウン。Armin van Buuren の Ultra 2017 のセットは、レベル7〜8、平均7.5で、ほぼ常に1段ずつ上下していた（MIK の分析）。
  - Crossfader は、ツールを使わない代わりに、星評価を「好き度ではなくエネルギー」の目盛りに使う。
- **例外・条件**：MIK 自身が、参考であって味覚や耳の代わりではない、1曲のスコアでは各ブレイクダウンや客の反応は捉えられない、みんなで歌える曲のようにスコアに関係なく大きく感じる外れ値もある、と書く。use-energy-level のページは「1段ずつ」を、試すための比較であって固定の法則ではないと留保する。
- **確度**：△ — 各レベルの定義と「1段ずつ」は MIK の資料だけで、MIK の中でも留保と区分の違いがある。エネルギーの目盛りを使う考え方自体は、Crossfader が別の方法で採用している。
- **出典**：
  - [MIK: Sorting playlists by energy level](https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/) — 各レベルの説明、Armin のセットの分析。
  - [MIK: Use energy level detection](https://mixedinkey.com/workflows/use-energy-level-detection/) — 粗い分類、検出の仕組みの概要、限界。
  - [MIK: Find the next song in your DJ set](https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/) — エネルギーは閲覧の補助にすぎない。
  - [MIK: Energy Boost（?p=188）](https://mixedinkey.com/?p=188) — キーの +2 とエネルギーの上昇を組み合わせる例。
  - [Crossfader: How to know what to play next](https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/) — 星評価をエネルギーの目盛りに。

#### P45 セットの時間帯には役割がある（ウォームアップ、ピーク、クロージング）

- **一文での原理**：ウォームアップは盛り上げ切らずに雰囲気を作って次の DJ に渡し、ピークは全体の半分を過ぎたあたりから、終盤は感情的な曲で終える。
- **なぜそうなるか**：ピークが早すぎると後で使える曲がなくなり、遅すぎるとフロアが動かない（DDT）。オープニングの DJ が高いエネルギーをかけると、ヘッドライナーがかすむ（MIK）。
- **数値や手順**：
  - DDT（Phil Morse、ウォームアップ）：雰囲気を作ってエネルギーを徐々に上げ、ピークは次の人に任せる。夜より静かに始め、BPM は低めを勧めるが具体的な数字は書かない。ダブや編集版、あまり知られていない曲を使い、次の DJ の曲は使わない。
  - DDT（Matt Challands）：ピークは折り返しの直後から始め、安全な範囲は全体の半分〜3分の2あたり。空の部屋でピークを作らない。高テンポのミックスは終了の約15分前まで続け、その後に感情的なクロージング曲へ移る。
  - MIK：夜10時の開店直後にレベル9は不可。5から始め、6、7と段階的に。
  - DDT（to mix in key or not）：バーでは人が出入りするので、始め・中・終わりの弧ではなく、繰り返しの周期で組む。
  - Pioneer DJ ブログ（rekordbox の管理）：プレイリストを「ウォームアップ」「ピークタイム」「終わりの時間」のように状況別に作ることから始める。
- **例外・条件**：一夜限りのイベントやテーマイベント、全員がゲストの複数スロットのイベント、ヘッドライナーが遅くてすでに満員の場合などは、ウォームアップの規則を破ってよい。規則は会場・客・雰囲気次第（DDT）。
- **確度**：○ — 「ウォームアップは抑える、ピークは中盤以降」は DDT の複数記事と MIK で一致。「半分〜3分の2」「終了15分前」は DDT の1記事だけ（△）。
- **出典**：
  - [DDT: How to DJ warm-up sets](https://www.digitaldjtips.com/how-to-dj-warm-up-sets/) — ウォームアップの役割と、規則を破ってよい場合。
  - [DDT: When to play your best tunes](https://www.digitaldjtips.com/why-djing-is-like-sex-or-when-to-play-your-best-tunes/) — ピークの位置、終了15分前。
  - [MIK: Sorting playlists by energy level](https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/) — 開店直後のレベルと段階的な上げ方。
  - [DDT: To mix in key or not](https://www.digitaldjtips.com/to-mix-in-key-or-not/) — バーでは繰り返しの周期で組む。
  - [Pioneer DJ ブログ: rekordbox の管理（?p=4503）](https://blog.pioneerdj.com/?p=4503) — 状況別のプレイリスト。

#### P46 計画は出発点にすぎず、客の反応が方向を決める

- **一文での原理**：DJ は客に楽しい夜を提供する立場で、客の反応を見て計画を変える。
- **なぜそうなるか**：選曲の上位にあるのは客の反応であって、キーなどの指標ではない（DDT）。
- **数値や手順**（DDT）：踊っている人、頷き・足踏み・笑顔、フロアに寄ってくる動きを見る。要望をそのまま全部かけない。序盤は速さとスタイルを動かして反応を見る。計画に固執しない。音量や照明など雰囲気に影響する要素も見る。早めに会場に入り、主催者に聞く。ウォームアップではすでに踊っている人に合わせ、フロアが満員なら端にいる人に合わせる。Erol Alkan は「まず部屋を読む」と言う（Pioneer DJ ブログ）。
- **例外・条件**：とくになし（資料は具体的な数値を出していない）。
- **確度**：◎ — 教材では DDT の複数記事と Pioneer DJ ブログで一致（DDT の比重が大きい）。インタビュー研究（DJ 11人）は、DJ が観客についての情報を目で集め、夜全体の組み立てに使っていると報告している（Gates ら 2006）。ただし、その研究は要旨しか読めていない。
- **出典**：
  - [DDT: How to read a crowd](https://www.digitaldjtips.com/how-to-read-a-crowd/) — 客の見方と、計画に固執しないこと。
  - [DDT: How DJs always know what song to play next](https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/) — ウォームアップと満員のときの合わせ方。
  - [DDT: To mix in key or not](https://www.digitaldjtips.com/to-mix-in-key-or-not/) — 客の反応はキーより上位。
  - [DDT: How do I keep people on the dancefloor](https://www.digitaldjtips.com/your-questions-how-do-i-keep-people-on-the-dancefloor/) — フロアを保つための考え方。
  - [Pioneer DJ ブログ（?p=711）](https://blog.pioneerdj.com/?p=711) — 「まず部屋を読む」。
  - [Gates ら 2006（ACM DIS、要旨）](https://www.sciweavers.org/node/107660) — DJ 11人へのインタビュー。

#### P47 次の曲は「似ているものでつなぎ、意図して対比を入れる」。最後は耳で確かめる

- **一文での原理**：BPM・ジャンル・キー・エネルギーなどが近い曲でつないで雰囲気を保ち、エネルギーが落ちたら意図して違う曲で切り替える。候補は事前に絞っておき、最後は耳で確かめる。次の曲を先に決めてから、つなぎ方を考える。
- **なぜそうなるか**：BPM・ジャンル・キーの3つが揃うと雰囲気が続く（DDT）。選曲の判断は3〜6分ごとに来るので、大きなライブラリ全体から探すのではなく、事前に絞った小さなクレートを使う（DDT）。
- **数値や手順**：
  - MIK（find the next song）：①ライブラリを解析 ②今の曲のキー・BPM・エネルギー・構造を見る ③「維持・上げる・リセット」のどれかを決める ④互換のキー（同じ・±1・A／B）⑤BPMで絞る（具体的な範囲は書かない。大きな変化はジャンルの転換・リセット・編集に向く）⑥エネルギーを選ぶ ⑦キューポイントで転換部分を試す ⑧最後は耳で確かめ、予備を用意する。次の曲は、キー・BPM・エネルギーが合うだけでなく、セットの進む方向と部屋の状況に合うかで決める。
  - MIK の例：8A・124BPM・レベル6 の曲から、8A／7A／9A／8B・近い BPM・レベル6〜7 を候補にする。
  - DDT（next song）：本能を信じる、うまくいった組み合わせを使う、リズム・楽器・ボーカルなどの要素を合わせる、ボーカル曲とインストを交互に、知っている曲と知らない曲を交互に。フロアが飽きたら全く別の曲で切り替える。非常用の「救済曲」を用意する。2〜3曲のミニプレイリストを作る。必要な曲数の約2倍を持ち込む（例：2時間・1時間20曲なら80曲）。
  - DDT（programme a set）：似た BPM・ジャンル・キーで雰囲気を保ち、エネルギーが落ちたら意図して違う BPM・ジャンル・キーを選ぶ。次の曲は前の曲が終わる前に準備する。
  - DDT（4 ways）：本で「±4 BPM」を目安にするとあるが、筆者はよく無視し、キーが合えば128→95BPMのように大きく飛ぶこともある（または128→115→95と段階的に）。
  - Crossfader：ジャンル→サブジャンル→役割別（ウォームアップ・ビルド・ピーク・ボーカル）で整理し、判断する候補を20〜30曲にする。キーは絞り込みの補助で、厳密に守ると良い曲を外す。緊急用のフォルダに10〜30曲。
  - DDT：曲を先に決め、そこから入り方を考える（P24）。
  - ツール：MIK の DJ Mix Mode（Pro のみ）は、キー・エネルギー・BPM をもとに組み合わせを提案する。rekordbox の「traffic light」は、キーが合う次の曲を緑で強調する（DJ Mag の rekordbox 5.4.0 ベータの記事。赤・オレンジは意図されていたが使われていない、と記事は書く）。Erol Alkan はキー情報を使うが選択を決めさせない、Butch は「耳が常に王」と言う（Pioneer DJ ブログ）。
- **例外・条件**：選曲のための具体的な BPM の幅は、MIK・DDT（next song）・Crossfader のいずれも書いていない。唯一の数字「±4 BPM」は DDT が引く本の目安で、筆者自身が破る。
- **確度**：◎ — 「似ているもの＋対比＋耳で確かめる」は教材で一致。実際の DJ セット114本では、隣り合う区間のテンポ差、音量差、音色の変化が、シャッフルやランダムな並びより小さく、「似たものでつなぐ」を支持した（Kell & Tzanetakis 2013）。ただしキーについては差が見つからなかった（P36）。BPM の具体的な幅は ？ に近い（数字は1資料の引用だけ）。
- **出典**：
  - [MIK: Find the next song in your DJ set](https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/) — 8段階の手順、DJ Mix Mode。
  - [MIK: Use energy level detection](https://mixedinkey.com/workflows/use-energy-level-detection/) — 8A・124BPM・レベル6 からの候補の例。
  - [DDT: How DJs always know what song to play next](https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/) — 選び方の基準、救済曲、2倍の曲数。
  - [DDT: How to programme a DJ set](https://www.digitaldjtips.com/rock-the-dancefloor/how-to-programme-a-dj-set/) — 似た曲で保ち、違う曲で変える、小さなクレート。
  - [DDT: 4 ways harmonic mixing can rescue your DJ sets](https://www.digitaldjtips.com/4-ways-harmonic-mixing-can-rescue-your-dj-sets/) — ±4 BPM の目安と、それを破る例。
  - [Crossfader: How to know what to play next](https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/) — 20〜30曲に絞る、キーは補助。
  - [DJ Mag: rekordbox traffic light](https://djmag.com/node/74872) — キーが合う曲を緑で強調。
  - [Pioneer DJ ブログ（?p=711）](https://blog.pioneerdj.com/?p=711) — 道具に選択を決めさせない。
  - [Kell & Tzanetakis 2013（ISMIR）](https://archives.ismir.net/ismir2013/paper/000210.pdf) — 実際の DJ セットでのテンポ・音量・音色の変化。

#### P48 本番の前に、ライブラリを準備しておく（解析、キュー、プレイリスト、タグ）

- **一文での原理**：選曲を速く確実にするための準備は、本番の前にやる。大きなライブラリそのものではなく、素早く取り出せる状態が準備である。
- **なぜそうなるか**：選曲の判断は数分ごとに来るので、その場で探す時間はない（P47）。
- **数値や手順**：
  - 解析：取り込むと BPM・キー・長さ・波形が解析される（Crossfader）。ビートグリッドとテンポ・キーの情報が正しいか確かめる（Pioneer DJ ブログ）。
  - キューポイント：P20 を参照（Crossfader の「まず2つ」、DJTT の体系）。
  - プレイリスト／クレート：状況別（warm up／peak time／end of the night）から作り、さらに細かく分ける。rekordbox のインテリジェントプレイリストは、テンポ・キー・ジャンル・自分のタグから自動で作られる。追加日順のプレイリストで新曲を聞き、残す曲だけを「キーパー」に移す。再生履歴から、うまくいった曲をプレイリストへ移す（Pioneer DJ ブログ）。
  - タグ：検索しやすいキーワードやジャンルなどの情報を付ける（DJTT）。星評価をエネルギーの目盛りに使う（Crossfader）。
  - ファイルの管理：ファイルを1か所にまとめて「ファイルが見つかりません」を防ぐ。キューポイントなどを持つデータベースも別にバックアップする（DJTT、Pioneer DJ ブログ）。
  - 取り込む量：1か月以内にかける曲だけをダウンロードし、1曲ずつ最後まで聞いてホットキューを付けてからセットに入れる（Crossfader）。
  - MIK は解析結果（キー・エネルギー）をタグとして書き込み、DJソフトで見えるようにする。rekordbox では解析後に「Reload tags」（Crossfader）。
- **例外・条件**：DJTT の準備の記事は2012年のもので、iTunes を経由する運用は古い。
- **確度**：○ — キューポイント、状況別のプレイリスト、解析の重要性は複数資料で一致。「まず2つのキュー」「20〜30曲」などの具体的な数は Crossfader だけ（△）。
- **出典**：
  - [Crossfader: DJ routine](https://www.wearecrossfader.co.uk/DJroutine) — 解析、2つのキュー、取り込む量。
  - [Crossfader: How to know what to play next](https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/) — 整理の仕方と星評価。
  - [DJTT 2012: The art of prep](https://djtechtools.com/2012/04/15/the-art-of-prep-5-principles-every-dj-should-know/) — タグとキューの体系、バックアップ。
  - [Pioneer DJ ブログ: rekordbox の管理（?p=4503）](https://blog.pioneerdj.com/?p=4503) — 状況別のプレイリスト、インテリジェントプレイリスト、履歴。
  - [Crossfader: Mixed In Key 11](https://wearecrossfader.co.uk/blog/mixed-in-key-11/) — 解析後に rekordbox で Reload tags。
  - [DDT: How DJs always know what song to play next](https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/) — グリッド・キュー・キー解析の準備、ミニプレイリスト。

---

## 4. 原理どうしの関係

ここでは、ある原理が別の原理を前提にしている関係を挙げる。資料が述べている関係には出典を、この文書で私が組み立てた関係には **（本文書の整理）** を付けた。

### 4.1 時間をそろえる流れ（P1 → P3 → P4 → P17）

- **テンポ → 拍の位置 → フレーズ**の順に積み上がる。DDT は、良いビートミックスの3要素を「テンポを合わせる・ビートを合わせる・フレーズを合わせる」と並べる（[DDT: Beatmixing Part 2](https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/)）。DJ.Studio と NI も、先にビートマッチ（またはシンク）をしてから、フレーズの頭にキューして合わせる手順を書く（P17）。
- ただし、テンポ（P1）とフェーズ（P3）の順序は資料で書き方が違う。DDT（Learn to Beatmatch）は「まずナッジで位置を揃え、次にピッチを近づける」とし、NI や VirtualDJ は「まずテンポを近づけてから小刻みに調整する」とする。**（本文書の整理）** どちらも、最終的には「テンポが合い、かつ位置が合っている」状態をめざしており、2つを交互に詰めていく作業と読める。
- **P2（ずれの広がり）は、P1 と P3 を見分ける手がかり**になる。ずれが時間とともに広がるならテンポ（P1）の問題、広がらないなら位置（P3）の問題、という判別は、VirtualDJ と DDT の記述で整合する、とノート01の作成者が整理している（6章の「フラムの原因」）。
- **P4（小節の頭）は P13（階層）を前提にする**。小節とフレーズの階層があるから、拍だけでなく1拍目をそろえる意味が生まれる（DDT Part 1）。
- **P6（シンク）は P7（グリッドの正しさ）を前提にする**。グリッドが間違っていればシンクも間違う（NI、Serato、Thomann）。グリッドが当てにならない曲では、P8（耳で合わせる）に戻る（VirtualDJ、Mixcloud）。
- **P9（キーロック）は、P1（テンポ合わせ）と P40（移調）をつなぐ**。テンポを動かすと、キーロックがなければキーも動く（約6%で1半音）。だから「どれだけテンポを動かすか」（P10）は、和声（P36〜P40）にも響く（DDT、MIK）。

### 4.2 構造をそろえる流れ（P13 → P16 → P17 → P21〜P24）

- **P17（フレーズ合わせ）は、P1・P3・P4（時間をそろえる）が済んでいることを前提にする**（DJ.Studio、NI の手順の順序）。
- **P19（境目の見つけ方）と P20（キュー）は、P17 の準備にあたる**。フレーズの頭にキューを置いておくことで、P17 を素早く実行できる（NI、VirtualDJ）。
- **P16（長く薄いイントロ／アウトロ）は、P24 の「イントロをアウトロに重ねる」型を可能にする**。そこは要素が少ないので、低域の衝突（P26）もキーの衝突（P39）も起きにくい（djclass、Berklee）。
- **P23（つなぎの長さ）はフレーズの倍数で決まる**ので、P13 を前提にする（djclass：境目で始めて境目で終える）。
- **P22（曲の中の強さの流れ）は、P14（区分の構成）を前提にする**（MIK の本）。

### 4.3 帯域と音量（P33 → P25 → P26 → P27 → P28）

- **P33（ゲインでそろえる）は、EQ 操作（P27）より先に行う**。Low を切った後でゲインを合わせると、聞こえる音量に引きずられるので、EQ がフラットなうちに合わせる（DJ Pool）。
- **P27（ベーススワップ）の入れ替えは、P13／P17 のフレーズの境目に合わせる**（DDT、DJ Pool、Violet Recording、Vande Veire & De Bie の自動DJの規則）。
- **P26（低域は1曲）は、P3（位置が合っていること）を代わりにはできない**。EQ はずれたキックを隠せない（DJ Pool）。MIK は、低域EQを下げると位相の問題（P5）が和らぐと述べるので、両者は関係するが、**（本文書の整理）** EQ はずれを直す道具ではなく、ずれが小さいときの聞こえ方を和らげる程度と読める。
- **P26 は P36（キー）の代わりにならない**。ベースを入れ替えても、キーが違えば和声の衝突は残る（DJTT 2012）。
- **P31（カット優先）と P34（赤に入れない）は同じ理由でつながる**。ブーストはゲイン設定を上書きし、ヘッドルームを食う（DDT、DJ Pool、Violet Recording）。
- **P30（キルかどうか）は、P27 の「切れ」を左右する**。通常のEQでは最小でも低域が少し残る（Pirate、DJ Pool、Violet Recording）。
- **P32（フィルター）は、P27 の代わりや補助として使える**（MusicRadar：はっきり切りたいならハイパス）。

### 4.4 和声（P36〜P42）とほかの原理

- **P39（キーが効く場面）は、P16（イントロ／アウトロ）と P23（つなぎの長さ）とつながる**。ドラムだけの区間で混ぜればキーはほぼ関係しない（DDT、MIK の避け方、Berklee）。Laidback Luke の言葉（DDT）は「キーが合えばゆっくり、合わなければ速く」で、キーの相性がつなぎの長さの選択に影響することを示す。
- **P41（検出の不正確さ）は、P37（Camelot で選ぶ）の信頼性を下げる**。ラベルが間違っていれば候補リストは役に立たない（MIK wiki）。
- **P42（道具であって規則ではない）は、P46（客を読む）と P47（選曲）を上位に置く**。客の反応はキーより上位（DDT）。

### 4.5 流れを作る（P43〜P48）

- **P47（選曲）は、P1・P10（テンポ）、P37（キー）、P44（エネルギー）を絞り込みの条件として使う**（MIK の8段階、DDT）。
- **P47 の後に P24（つなぎ方）が来る**。曲を先に決め、そこから入り方を考える（DDT）。
- **P48（準備）は、P20（キュー）、P7（グリッドの確認）、P41（キー解析）をまとめて本番前に済ませる段階**（Crossfader、Pioneer DJ ブログ、DDT）。
- **P43（波）と P22（曲の中の強さ）は、同じ考え方の2つの尺度**（セット全体と、1曲の中）である。**（本文書の整理）** MIK の本は両方を「流れ」の話として扱っているが、2つを明示的に1つの枠組みにまとめた資料は見つかっていない。

### 4.6 全体の図式（本文書の整理）

以下は、図を描く際の骨組みの候補として、この文書が並べたもの。資料がこの形で示しているわけではない。

```
準備（P48：解析・グリッド確認 P7・キュー P20・タグ）
  └→ 選曲（P47：テンポ P10・キー P37・エネルギー P44・客 P46）
       └→ 時間をそろえる（テンポ P1 → 位置 P3 → 小節の頭 P4）
            └→ 構造をそろえる（フレーズの頭どうし P17、入れる・抜く位置 P21）
                 └→ 帯域と音量を分け合う（ゲイン P33 → 新曲の Low を切る → 境目で入れ替え P27 → 旧曲を抜く P28）
                      └→ つなぎの長さと型（P23、P24）
```

---

## 5. 実測でわかっていること、わかっていないこと

ここはノート05の内容である。「教えられている規則」ごとに、何が測られたか、数値とデータセット、ノートが記録している注意点を並べる。

### 5.1 テンポを合わせる／テンポをどれだけ変えるか（P1、P10）

- **測られたこと**：
  - 実際のミックスで、元の曲からテンポをどれだけ変えたか。5%未満が86.1%、10%未満が94.5%、20%未満が98.6%。分布はゼロに偏った形（double exponential）。データ：1001Tracklists から集めたミックス1,557本（照合前1,564本）、異なる曲13,728曲、再生された曲24,202回、トランジション20,765回。ミックスの平均の長さ60.5分、曲の平均4.0分、主に House と Trance、曲の平均テンポ127BPM（Kim ら 2020）。
  - 隣り合う2分の区間のテンポ差の中央値。DJ セットは Echo Nest で0.12BPM、Marsyas で0。シャッフルしたセットは1.04と1、ランダムな EDM は0.88と0.5、アルバムは10と11。データ：BBC Radio 1 Essential Mix 114セット（2009〜2011年）、比較用にアルバム189枚、ランダムな EDM 100セット（1,261曲から作成）、DJ セットをシャッフルしたもの（Kell & Tzanetakis 2013）。
- **観察研究**：熟練DJ 6人（参加条件は「ヴァイナルを10小節以内でビートマッチできる」）は、ビートマッチの確認に視覚の目印を使わず、耳に頼った（Beamish ら 2004）。一方、DVS を使うプロ4人のうち2人は、ヘッドホンをほとんど使わず視覚情報でミックスしていた（Heller & Borchers 2014）。
- **システムの規則（測定ではない）**：テンポ変更の上限±8%（Mosaikbox）、曲ペアのテンポ差5bpm以内（Bittner ら 2017、Chen ら 2022）、ミックス全体を175BPMに固定（Vande Veire & De Bie 2018）。
- **注意点**：Kim ら 2020 は House と Trance に偏る。Techno のようにドラムと環境音しかない曲では照合（DTW）がうまく働かない。歓声入りや音質の悪い録音では照合に失敗する。1001Tracklists のトラックリストには誤りがある。照合率のしきい値0.4は実験で決めた値。Kell & Tzanetakis は2分の区間で区切っていて曲の境目と一致しない、キーとBPMは自動推定、ジャンルが広く年代は2009〜2011年に限られる。

### 5.2 キーロック（Master Tempo）と移調（P9、P40）

- **測られたこと**：24,202曲のうち、移調されていたのは2.5%だけ。そのうち94.3%は1半音だけの移調（Kim ら 2020）。
- **注意点**：著者は「DJ は master tempo をほぼ常にオンにしている」と解釈しているが、キーロックのオン・オフを直接観測したのではなく、ピッチが変わっていないことからの推論である。DJ のキーロックの使用率を直接測った調査は見つからなかった。

### 5.3 ハーモニックミキシング（キーが互換な曲をつなぐ）（P36〜P39）

- **実際のミックスでの証拠は乏しく、否定的なものが1件**：Essential Mix 114セットで、Echo Nest のキー推定によるキーの変化に統計的に有意な差は見つからなかった。著者は、DJ はキーを選曲・曲順の第一の基準にしていないと示唆している（Kell & Tzanetakis 2013）。注意点：否定的な結果だが、効果量や検出力は示されていない。Marsyas にはキー推定がない。
- 大規模な Kim ら 2020 は、各曲を移調したかどうかだけを測り、連続する曲どうしのキーの関係は分析していない。
- **知覚実験**：正常聴力を自己申告した34人（音楽学生、演奏家、現役 DJ。女性11人・男性23人、23〜57歳）が、8秒の House の断片30個から作った10のミックスを、5つの条件（A：ずらさない、B：Traktor 2 のキー一致、C：ラフネス最大、D：ラフネス最小、E：ラフネス最小＋和声の協和）で、協和度と快さを0〜5で評価した。Friedman 検定で条件の効果は協和度 χ²＝181.60、快さ χ²＝240.73（どちらも p＜0.00001）。A と C に有意差なし（協和度 p＞0.45、快さ p＞0.07）。B・D・E は A・C から大きく離れているという記述がある（A と B を直接比べた p 値は本文にない）。B と E は違わない（協和度 p＞0.90、快さ p＝1.00）。D と B は協和度では有意差なし（p＞0.08）、快さでは D が有意に高い（p＜0.05）。協和度と快さの相関は r＝0.76。20曲のうち6曲は専門家でもキーを1つに決められず、Traktor のキー判定が専門家と一致したのは6件だけ（Gebhardt ら 2016）。注意点：非常に短く、和声的に単純な断片だけで、ボーカル入りの曲は扱っていない。実際の DJ ミックスの行動を測ったものではない。著者は、大域的なキーはミックスがどう聞こえるかについてほとんど情報を与えないと論じている。
- **聞き手の評価**：複数のダンスジャンルから選んだ48の曲ペア（テンポ差5bpm以内）を、プロのキュレーター4人が評価し、どのトランジションでも、誰も「key clash」を問題に挙げなかった（Bittner ら 2017）。注意点：ペアはテンポ差でしか絞っておらず、キーで統制していない。評価者は4人。ポピュラー音楽を含むプレイリストを想定している。
- **システムの規則（測定ではない）**：同じキー、5度上・下、平行調を許し、それに1半音上下を加えて必要ならピッチシフトする。著者は先行研究（Gebhardt & Margraf, CMMR 2017）の疑問を挙げたうえで、DnB では今も一般的な実践として採用した（Vande Veire & De Bie 2018）。Mosaikbox も互換キーへのピッチシフトを組み込んでいる。Chen ら 2022 は学習用データを作る段階で「キー差2半音以内」を制約にした（検証ではない）。
- **まとめ（ノート05）**：教えられている規則であり、実際のミックスで守られているという測定は見つからなかった。知覚面の効果は、限られた条件では確認されている。

### 5.4 フレーズや小節にミックスポイントをそろえる（P4、P13、P17、P20）

- **測られたこと**：
  - 人が付けた境界からキューアウト点までの距離の分布、トランジションの長さ（拍数）のヒストグラムに、ほぼ32拍ごとの山がある（Kim ら 2020、データは5.1節）。
  - 同じ曲に対する DJ どうしのキュー点の組のうち、ずれがゼロが23.6%、1小節（4拍）以内が40.4%、8小節以内が73.6%、16小節以内が86.2%。著者は、DJ がキュー点を決めるときに共有している規則があることを示すとしている（Kim ら 2020）。
  - EDM-CUE データセット：4人の DJ が rekordbox に保存していた EDM 4,710曲（約380時間、テンポ95〜190bpm）、手で置かれたキュー点21,461個（1曲あたり平均4.6個）。小節単位で量子化したキュー点の位置は8小節と16小節の倍数に集中し、大多数の曲はフレーズ長16小節、次に多いのが8小節に従っていた。フレーズ長が8でも16でもない「不規則な」区間の始まりにも、DJ はよくキュー点を置く。予測と正解の分布のコサイン類似度は、提案手法0.851、Automix 0.425、Mixed In Key 0.371（Argüello ら 2024）。
- **注意点**：
  - （ノート作成者の推論）Kim ら 2020 では、キュー点の定義そのものが「前後32拍が対角線どおりに一致している点」になっているので、32拍周期の結果に方法上の偏りが入っている可能性がある。著者はこの点に触れていない。この偏りを検証した後続研究は見つからなかった。
  - Argüello ら 2024 のデータは、ミックス中に切り替えた位置ではなく、準備段階で置いたキュー点である。スタイルが似たデータだけで、注釈したのはクラブ DJ 4人。著者は、スクラッチ DJ やモバイル DJ なら、キュー点はダウンビートではなくボーカルやピックアップの周りに置かれ、分布が大きく違うだろうと述べる。
- **聞き取りにもとづく規則**：異なるジャンル・スタイルの DJ への半構造化インタビューから3つの規則（①リズムの密度・音量・音色・和声のどれかで新しさが大きい位置、②切り替え点は必ず4小節周期の頭のダウンビート、③直後の区間がそれだけで成り立つ）を作り、EDM 134曲（1987〜2016年、99〜147BPM、約60%はヴァイナルをデジタル化したもの、5人の注釈者のうち3人ずつが注釈）で評価した。3つの規則をすべて使うと適合率86%・再現率49%。すべての周期の頭を候補にすると再現率90%・適合率30%で、外れた10%の内訳は周期の推定ミス45%、4小節周期に従わない曲36%、注釈の誤り18%。Mixed In Key の適合率は65%。偽陽性の69.4%は、少なくとも1人の専門家が「使える」と判断した（Zehren ら 2020）。注意点：注釈者には評価の前にこの規則がガイドラインとして渡されていたので、規則②を独立に検証したことにはならない。著者自身、これらの規則は人間の DJ の技法をモデル化したものではないと明言し、新しさの4〜8小節前に切り替える DJ もいると述べる。注釈は曲の冒頭から最初の中心区間までに限られる。
- **知覚**：トランジションの評価は Good 64.13%、OK 28.26%、Bad 7.61%（平均2.56、SD 0.38）。15%が「拍が揃っていない」と指摘され、著者はビート推定の誤りに帰している（Bittner ら 2017）。DJ がキュレーションしたトランジションを入れた A/B テストでは、毎日戻ってくる利用者の割合が1.4ポイント高かった。Spotify の利用者の約95%はクロスフェード機能を使っていなかった。
- **観察**：熟練 DJ は、視覚の目印を、小節の頭への頭出しのような別の用途に使った（Beamish ら 2004）。

### 5.5 トランジションの長さ（P23）

- **測られたこと**：拍数のヒストグラムが32拍の倍数に山を持つ（Kim ら 2020）。平均値や秒数は本文に示されていない。Williams ら 2024 は、Fabric と FABRICLIVE のミックス200本（2001〜2018年）でトランジションの長さや滑らかさを推定する方法を提案したが、統計値は報告していない。
- **システムの規則（測定ではない）**：Vande Veire & De Bie 2018 は3種類（Double drop：両方の曲のドロップの16小節前にキュー点、フェードイン16小節・フェードアウト32小節／Rolling：フェードイン・アウトとも16小節／Relaxed：フェードイン・アウトとも16小節）を、有限状態機械で確率的に選ぶ。Mosaikbox は16ダウンビート（8ダウンビート前から8ダウンビート後まで）。Chen ら 2022 は8小節に固定。UnmixDB（合成データ）は4小節の線形クロスフェード。
- **店舗 BGM の例（クラブ DJ ではない）**：店舗BGMの自動ミキシング会社の専門家の規則と30曲の例からキュー点を推定した研究では、正解データのキューインのフェードの長さは平均1.3秒・中央値0.9秒（ゼロでない23件）、キューアウトは平均8.4秒・中央値9.2秒（4件）。推定したキュー点の50%が正解から10秒以内に入った（Schwarz ら 2018）。注意点：既存のシステムがクロスフェードをしないので、専門家はカットを前提にキュー点を探していた。DJ の原理の根拠としての重みは小さい。
- **まとめ（ノート05）**：「トランジションは何小節が普通か」という平均値や中央値を、実データで示した文献は見つからなかった。

### 5.6 ベースと EQ の扱い（ベーススワップ）（P26、P27）

- **推定の方法はある**：実際のミックスと元の2曲から、時間とともに変わるフェーダーのゲインと3バンドEQ（low shelving／mid peak／high shelving）のゲインを、凸最適化で同時に推定する方法。データ：MixesDB のミックス5,040本、トランジション50,742、異なる曲52,910曲、再生された曲67,514回、計6,672時間（ジャンルは「dance music」とだけ書かれている）。評価用にランダムなゲイン曲線の合成トランジション1,000個（64拍）。再構成誤差（MAE、MixesDB、CQT 入力）は Sum 8.33、Crossfade 8.14、Fader 7.68、Subband-Fader 7.53、EQ3 7.46、EQ3-Fader 7.21 で、フェーダーとEQを同時に推定する方法が最もよかった（Kim ら 2022）。2021年版（NIME）は要旨だけで、14人の聴取テストで提案手法が優れていたという結果が書かれている。
- **わかっていないこと**：データセット全体で、ベーススワップの頻度やタイミングを集計した数値は示されていない。示されているのは、次の曲の low shelving のゲインが約1分33秒で上がったと推定された1例の図だけ。序論にある「次の曲の低域EQを下げながらフェーダーを上げる」という操作の説明には、出典が付いていない。
- **定性的な観察**：実際のミックスは、トランジションの間もエネルギーがおおむね一定で、真ん中でエネルギーが落ちる合成トランジションとは違う（Kim ら 2022）。
- **注意点（著者が述べるもの）**：EQ は Xone:96 型の設定1種類だけを想定。線形の領域で最適化しているので小さな音量の信号に鈍い。MixesDB のメタデータに誤りがある。パラメータの置き換えで探せる範囲が狭くなっている。
- **システムの規則（測定ではない）**：フェードインの間、次の曲のベースと高音をほぼ完全に切っておき、フェードインの終わりに両方の曲のベースと高音を素早く入れ替えて、どの時点でも片方の曲のベースと高音しか鳴らないようにする。著者は、この入れ替えのパターンは滑らかになるよう手で決めたものだと明記している（Vande Veire & De Bie 2018）。この研究の評価は、拍の検出精度98.2%、ダウンビート98.1%、構造の分割94.3%、曲全体の90.9%で構造の注釈が完全に正しかった。DnB ファン18人の聴取テストで、スタイル記述子を使った選曲は平均3.89（SD 0.90）、使わない場合は2.39（SD 0.92）、前者を好んだ人が94.4%（17人）。一部のトランジションで「ハーモニックミキシングが悪い」「ボーカルが衝突している」と気づいた参加者がいた。各規則がそれぞれどれだけ効いているかは比べていない。Mosaikbox は bass-swap を基本にして高域にも広げ（出典は DJ 教本の第16章）、音色が似ていなければ中域を下げ、リズムが似ていればベースの減衰を弱くする。30人の聴取実験で、すべてのモデルがベースライン（AutoMashUpper）を有意に上回り、ステムの除去は品質を有意に上げた。DJ 経験のある参加者はベースラインのミックスを有意に低く評価した（評価は DnB の曲だけ、参加者は主に STEM 系の研究者）。
- **まとめ（ノート05）**：広く教えられ、システムにも組み込まれているが、実際のミックスで定量的に検証した文献は見つからなかった。

### 5.7 音量・音色をそろえる（P33、P47）

- **測られたこと**：隣り合う2分の区間の音量差は、DJ セットが 0.76 ± 0.71 dB、ランダムな EDM が 3.18 ± 3.07 dB。音色の変化も、DJ セットはランダムな EDM より小さく、シャッフルするとさらに大きくなる（Kell & Tzanetakis 2013、データは5.1節）。
- **注意点**：5.1節の Kell & Tzanetakis の注意点と同じ。

### 5.8 DJ は何を見て、何を聞いているか（P8、P46）

- ビートマッチの確認は耳で行い、視覚の目印は使わなかった（DJ 6人、Beamish ら 2004）。この研究の領域分析（ライブの DJ パフォーマンス100回以上の非公式な観察、30人以上の DJ へのインタビュー、13年の DJ 経験がある第一著者の知見など）では、多くの DJ が次の曲を同期させるのに、かかっている曲の長さいっぱいを必要とするとされ、耳が過負荷になっていることが示唆された。DJ たちは、目印は初心者が耳を鍛える助けにはなるかもしれないという点では同意した。注意点：参加者は6人で定性的なデータだけ。試作機の目印は片方のターンテーブルにしか付いていなかった。
- DJ フォーラムのオンライン調査（有効回答20件、DJ 経験の平均9年［SD 6］、DVS 経験の平均4年［SD 3］）では、75%が画面とターンテーブルを行き来して見ることに煩わしさを感じていた（中央値4／5）。半数以上がキュー点をいつも使い、1曲に置くのはたいてい1〜2個。プロ4人（経験2〜25年）の観察では、画面とターンテーブルの間で視線を切り替える回数は条件によって変わらず、1人は画面に意味のある表示がない条件でも画面を見つめていた（本人は「癖」と説明）。4人中2人は、ヘッドホンを最後の確認にしか使わないか、まったく使わなかった（Heller & Borchers 2014）。注意点：回答20件、観察4人、ジャンルの記載なし。
- DJ 11人へのインタビューでは、DJ は観客についてさまざまな情報を目で集め、夜全体の音楽の組み立てに使っていた。照明が暗く作業が重いなかでも、それが巧みだった。観客が音楽を操作できるようにする技術には否定的だった（Gates ら 2006）。注意点：要旨しか読めていない。
- 従来のターンテーブルや CD プレーヤーでは、DJ は時間のかなりの部分を曲の追跡と同期に使っている（Mixxx、2005、インタビューとビデオ記録）。注意点：要旨しか読めておらず、人数などの詳しい情報はない。著者名もページに表示されていなかった。

### 5.9 そのほかの研究（DJ の行動の測定ではないもの）

- Chen ら 2022：微分可能なEQとフェーダーを使った GAN でトランジションを生成。livetracklist.com の実際のミックス284本から7,064区間を取り出した。136人（188人中の有効回答）の評価で、総合評価が最も高かったのは人間（共著者でアマチュア DJ の1人）で、GAN・線形・規則ベースの間に有意差はなかった。専門家は、GAN がボーカルを重ねるときにハイパスフィルターをうまく使っていると評価した。注意点：人間の比較対象はアマチュア DJ 1人だけ、キュー点は固定、テストは8組。
- UnmixDB（Schwarz & Fourer 2018）：CC ライセンスの曲から自動生成したミックスのデータセット。キューインは4小節の線形クロスフェードで、作者が設定した値。
- Schwarz & Fourer の CMMR 論文、André ら 2024（NMF による書き起こし）、Williams ら 2025（レビュー）：DJ の行動についての新しい測定はない（前者は本文未確認）。
- Williams ら 2024 は序論で、DJ は相性のよい音の中身を確かめるのに、メタデータではなく試聴に頼っていると述べる。

### 5.10 見つからなかった実測（ノート05の一覧）

1. 実際のミックスで、連続する2曲のキー関係を大規模に集計した研究（Kell & Tzanetakis の否定的な結果以外）。
2. 実際のミックスで、ベーススワップや低域EQの操作の頻度・タイミングを集計した研究。
3. トランジションの長さの平均・中央値（秒または小節）を報告した実測研究。
4. DJ のキーロック設定の使用率を直接測った調査。
5. 初心者と熟練者の違い（ビートマッチにかかる時間など）を測った研究。
6. Kim ら 2020 の「32拍の山」が方法による偏りかどうかを検証した後続研究。

---

## 6. 資料によって言うことが違う点

| # | 論点 | 資料A の言い分 | 資料B（ほか）の言い分 | 関係する原理 |
|---|---|---|---|---|
| 1 | フレーズの長さ | djclass：4小節（16拍）。DDT（本）：4か8小節 | MIK：32か64拍（8か16小節）。DJTT：16か32カウント。NI・DJ.Studio・Pioneer：8〜16小節。cursa：32小節まで。Wikipedia：16小節（抜粋では8〜16） | P13、2.2節 |
| 2 | 最も多いフレーズ長 | 教材：32拍＝8小節が最も一般的（DJTT、MIK、djkit） | 実測：大多数の曲は16小節、次が8小節（Argüello ら 2024、DJ 4人のキュー点）。Kim ら 2020 は32拍ごとの山 | P13 |
| 3 | 「8・16」の単位 | MIK・DJTT 2009：ヒップホップ／ポップのイントロは8か16「拍」 | DJ.Studio：16「小節」。DDT のクリーンイントロ：最低8「小節」 | P13、P16 |
| 4 | フラムの原因 | MIK：ビートマッチ済みでもドラムが数ミリ秒ずれると起きる（位置の問題） | VirtualDJ：テンポがまだ遠いサイン（ただし小さなずれはナッジで直せるとも書く）。ノート01は、ずれが広がるならテンポ、広がらないなら位置、で整合すると整理 | P2、P3、P5 |
| 5 | テンポの許容幅 | DDT Part 2：±4%。DDT 7 tips：5%（好みは4%）／±5BPM | Point Blank：±6%。Pirate：±10BPM。djay：2〜5BPM。％かBPMか、初心者向けか一般かでも違う | P10 |
| 6 | キーロックの音質の限界 | DJTT 2014：古いマスターテンポは約±5%超でアーティファクト、Traktor Pro 2 は約±30%まで | Crossfader：Serato は約8%。DDT：約±6%。ソフトや版が違い、直接比べられない | P9 |
| 7 | キーロックの仕組みの表現 | DDT：オーディオをその場でリサンプルする | DJTT：タイムストレッチで波形を切り貼りする（どちらも要約経由で、技術的な厳密さは未検証） | P9 |
| 8 | 倍／半テンポのミックスの向き不向き | DDT（ハーフ／ダブルタイム記事）：驚きのある移行として勧める | DDT（テンポ変更の記事）：ダンスフロアよりラウンジ・バー・ラジオ向き。Ivy Lab：曲の聞こえ方次第 | P11 |
| 9 | 手動かシンクか | Mixcloud：シンクは問題ないが手動も学ぶべき | Wikipedia：手動はもう必須ではない。実測：Beamish（耳に頼る）と Heller（視覚だけでミックスする人もいる）が逆向き | P8 |
| 10 | DJ向けイントロ／アウトロの標準の長さ | DJTT 2017：32小節 | mixgraph：16か32小節。Berklee・MusicRadar・DJ.Studio：16小節。DDT：最低8小節 | P16 |
| 11 | rekordbox のフレーズの名前 | The Disc DJ Store：Up＝ビルドアップ、Down＝ブレイクダウン | manuals.plus の HTML 要約：Build-up／Breakdown／Up／Interlude／Chorus／Ending と読める。ノート02は前者が公式に近いと判断したが、公式マニュアルは開けていない | P14 |
| 12 | ブレイクダウンの扱い | djkit：出ていく曲のブレイクダウンの頭で入れてリセット。Crossfader：ブレイクダウン中に新しい曲をビルド | MIK：ブレイクダウンは覆わず最後まで流す、ブレイクダウンどうしを重ねない。DJ.Studio：重ねるなら意図して。どの資料もこの違いを直接比べていない | P22、P24 |
| 13 | イントロ／アウトロの重ね | MIK・DDT：最も基本のつなぎ方 | DJTT 2009：それだけでは退屈。ノート02は「基本だが使いすぎ注意」と読めると整理 | P21、P24 |
| 14 | 同じ種類の区分を合わせるか | DJ.Studio：ヴァースとヴァース、コーラスとコーラス | 同じ DJ.Studio の記事に、出ていく曲のヴァースを新しい曲のコーラスに流し込む逆の例も載っている | P17 |
| 15 | つなぎ（重ね）の長さ | DJ Pool・Pioneer：8か16小節。DDT（本）：1フレーズ（4〜8、ときに16小節）、2フレーズは泥っぽい | NI：16か32小節前から。cursa：長いイントロなら32小節以上。どこから数えるかが揃っていない | P23 |
| 16 | EQ 帯域の境目の周波数 | Pirate・DJ.Studio：LOW 〜200Hz、MID 〜5,000Hz | DJ Pool（Yamaha）：〜250Hz、〜4kHz。実機の中心周波数は DJM-750（70Hz／1kHz／13kHz）、djay（264Hz／1,000Hz／3,300Hz）、Xone:24（500Hz／1.1kHz／3.5kHz）。中心と境目は別物 | P25 |
| 17 | 低域2本が悪く聞こえる仕組み | DJ Pool：同じ帯域の取り合い。DJTT 2012：低音の聞こえ方とエネルギー | MIK：位相。制作側の Sound On Sound：位相とヘッドルーム、iZotope：マスキング（DJ への当てはめはノート作成者の類推）。DDT：原因に触れない | P26 |
| 18 | ベースを入れ替える位置 | DDT（muddy）：16小節重ねた後のフレーズの頭 | DDT（Five）：8小節のトランジションの4小節目。DJ Pool：8か16小節後の次のフレーズ。Violet：8／16／32小節の区切り。同じ DDT の2記事でも違う | P27 |
| 19 | 一瞬で入れ替えるか、徐々にか | DDT：区切りで一瞬 | MusicRadar・DJ.Studio：徐々に。DJ Pool：曲想次第（鋭いドロップは一瞬、転がるハウスは徐々） | P27 |
| 20 | 通常のEQの最小値 | Pioneer・Pirate：−26dB | djay Classic：−24dB。Violet の例：−24dB。Xone:24 の「Total Kill」は約−75dB（厳密な−∞ではない） | P30 |
| 21 | 「アイソレーター」の意味 | Pirate：ミキサー内蔵EQのフルキルのモード（フェーダーでの混ぜに向く） | DJTT 2011：マスターに挿す単体のEQ（混ぜるためというより表現の道具）。直接の矛盾ではないが混同しやすい | P30 |
| 22 | filter fade で出ていく曲を回す向き | NI：ローパス（左）へ | DJ Pool：ハイパス側へ。NI も曲によっては逆にするとする | P32 |
| 23 | メーターの目標 | Gain staging の記事（DJTT 2015。ノート03では DDT と表記）：赤の直前、平均は0dB付近 | DDT（Mixer gain）：オレンジに入るが赤には入らない。DDT（Crossfader…）：緑の上端。Serato：デッキは赤の直前、ミキサーは黄〜オレンジ。Allen & Heath：ピーク+6〜+9（青）、通常−6〜+6。共通項は「赤に入れない」 | P33、P34 |
| 24 | 「基本のつなぎ方」の定義 | NI の5種：fade、cut、single phrase beatmatch、bass swap、filter fade | DDT の5種：basic beatmix、bass swap、end-to-end、fade-out、stop/start。DJ Pool は7種。一部しか重ならない | P24 |
| 25 | フェードの長さ | DJ Pool：8または16小節ずつ | NI：指定なし。DDT：手動のタイミング重視（約10〜15秒） | P23、P24 |
| 26 | Camelot の「互換」の広さ | MIK：4つ（同じ・±1・A／B） | DDT：斜め（±1 の B／A）まで入れた6つの「ファジー」 | P37、P38 |
| 27 | +2（Energy Boost）の位置づけ | MIK（workflows、?p=188）：積極的な技（20〜30分に1回）。NI：円を飛ばすと高揚感 | MIK wiki：関係が遠く、長く重ねると緊張が出る | P38 |
| 28 | エネルギーの「1段ずつ」 | MIK（sorting playlists）：1段ずつが目安 | MIK（use energy level）：試すための比較で、固定の法則ではない | P44 |
| 29 | エネルギーレベルの区分 | MIK（sorting playlists）：1〜10の細かい説明 | MIK（use energy level）：1–2／3–5／6–7／8–10 の粗い分類で、切り方が一致しない | P44 |
| 30 | キー検出の正確さ | DDT 2020：MIK 76.5%。DJTT 2015（66曲）：MIK 86% | DJTT 2015（24曲の三和音）：Rekordbox 3.3.0 が96%、MIK が75%。DJTT 2010：約60%。テスト・年・正解の定義で大きく違う | P41 |
| 31 | キーの重要さ | Plastician：メロディ系のブレンドでは必須。教材の多く：互換キーを使うと良い | Objekt・ArielleNYC：重視しない。Jon Dasilva：エネルギーと制作スタイルの方が重要。実測：Kell & Tzanetakis で差なし、Bittner らで指摘なし、Gebhardt らは部分的に支持 | P36、P39、P42 |
| 32 | 選曲での BPM の幅 | DDT（4 ways）が引く本：±4 BPM | MIK・DDT（next song）・Crossfader：具体的な幅を書かない。DDT の筆者自身が±4を破る | P47 |
| 33 | 1曲に置くキュー点の数（本文書の整理：ノートは食い違いとして挙げていないが、並べると数が違う） | Heller & Borchers 2014：たいてい1〜2個（DVS の DJ への調査） | Argüello ら 2024：平均4.6個（クラブ DJ 4人の rekordbox）。Crossfader：まず2つ。VirtualDJ：6点の配置 | P20 |

---

## 7. 確かめられなかったこと

ノートで「探したが見つからなかった」「開けなかった」とされているもの。

**ビートとテンポ**
- 「ダブルサッド（double thud）」という語の説明（DDT の How To Mix の本文になく、フォーラムの抜粋にあるだけ）。
- 「ギャロップ」という語の、MIK 以外での使用。
- ピッチフェーダーの1%あたりの BPM 変化を、公式・教育資料で説明したもの（フォーラムの抜粋に「130BPMの1%は1.3BPM」とあるだけ）。
- Serato 公式のキーロック／ピッチ範囲の専用ページ。
- AlphaTheta／Pioneer DJ 公式ブログの、ビートグリッドとシンクの解説記事。
- Point Blank Music School 自身のサイトの記事（MusicRadar 掲載の記事と rekordbox.com の紹介ページで代用）。
- Crossfader の「ナッジで前に動かしたらピッチを上げる」趣旨の記述（抜粋のみ）。
- フェーズ（位相）の許容誤差の具体的なミリ秒値（MIK が「数ミリ秒でも聞こえる」と言うだけ）。
- ドリフトの原因（BPM表示の丸め誤差など）の説明。
- djay の Mac 版のビートグリッドのページの本文（ダイナミック／ストレートのグリッドは抜粋でしか確認していない）。
- ライブドラムの曲を耳で合わせる詳しい手順（VirtualDJ と Mixcloud 以外）。
- 何度もナッジが必要ならテンポが合っていない、という記述の本文（cursa.app の抜粋のみ）。

**フレーズと構造**
- Point Blank のフレーズの記事、Ableton の公式学習教材の曲構造の説明。
- AlphaTheta／Pioneer DJ の公式 rekordbox マニュアルそのもの（サードパーティ経由のみ）。ムードによってフレーズの種類が変わるという話は公式で確認できなかった。
- Crossfader の詳しいフレーズ解説（中身は動画）、DJTT 2019 のフレーズの記事（本文は動画のみ）。
- ドラムンベースのフレーズの長さ（小節数）と典型的なつなぎの長さ（Pioneer DJ ブログの「8か16小節」だけ）。Vande Veire & De Bie の論文の Springer のページは開けず（PDF は ノート05で別URLから読めている）。
- ヒップホップDJ向けのフレーズの長さ、ポップ曲のフレーズの長さの体系的な数値。
- ダブルドロップの具体的な小節数と手順。
- ビートジャンプの具体的な使い方（飛ぶ幅の選び方、手順）。
- 「なぜ4／8／16／32なのか」の音楽理論の上での理由（DJTT 2009 の「脳がパターンを予期する」程度）。
- ビルドアップ中のベースの扱いを一般則として述べた資料。
- ジャンル別のつなぎの長さを一覧にした資料、小節数の標準表を1つにまとめた資料。
- Captain Plugins wiki（MIK 系）の小節数の表：検索の抜粋には出ていたが、開いた保存コピーにはなかった。

**EQ・音量・つなぎ方**
- 2曲を足すとなぜ（何dB）大きくなるのか、の DJ 向けの数値の説明。
- 低域2本が悪く聞こえることの、DJ 向けの物理的な仕組みの定説。リミッターが2本の合計に反応するという説明は、抜粋のみで採用していない。
- 「ベースラインは同時に1本」の例外の具体例（サブベースと中域ベースなら共存できる、など）。
- AlphaTheta／Pioneer DJ 公式ブログのEQ・つなぎ方の解説（公式の根拠は DJM-750 のマニュアルだけ）。
- Allen & Heath の、EQの使い方の技法の解説。
- Point Blank の DJ 向けEQ／ミックスの解説、Sound On Sound の DJ 向けの解説。
- NI ブログのEQ専用の記事。
- MIK「Beyond Beatmatching」のEQ専用の章。
- クロスフェーダーのカーブの定量的な説明。
- ブースト／カットの dB と体感の音量の関係、キルを使う時間の小節数の一般則。
- 段階的なベーススワップの「キルできるかどうかで変わる」という整理（mixgraph の用語集の抜粋のみ）。

**キー・エネルギー・選曲**
- 「短いつなぎではキーの重要度が下がる」とはっきり述べた資料。
- 選曲のための具体的な BPM の範囲を示した公式資料。
- Camelot ホイールが、どう再配置したから5度圏の「改良」なのかの詳しい説明。
- エネルギーレベルの検出アルゴリズムの詳細。
- RA／DJ Mag の「セットのプログラミング」特集、rekordbox の Related Tracks やキー表示の公式仕様、DJTT のセット構成の記事、Traktor や djay の推薦機能。
- Point Blank の記事（リダイレクトで取得できず）、Red Bull のウォームアップの記事（本文が空）。
- 隣のキーが7音のうち6音を共有する、という説明の本文での確認（抜粋経由）。

**実測**
- 5.10節の6項目。
- 本文を確認できなかった文献：Kim ら NIME 2021 の本文、Schwarz & Fourer の CMMR 論文の本文（HAL がボット対策で閲覧不可）、Gates ら 2006 と Mixxx 2005 の本文、Zehren ら の Computer Music Journal 版、Gebhardt & Margraf（CMMR 2017。キーにもとづくハーモニックミキシングへの疑問。存在を知っただけで未読）。

---

## 8. 出典一覧

この文書で使った URL を、発行元ごとにまとめた。どれも、ノートの作成者がこのプロジェクトで実際に開いて内容を得たページである（要旨だけ読めたものはそう書いた）。

### DJ 教育サイト

**Digital DJ Tips（DDT）**
- https://www.digitaldjtips.com/learn-to-beatmatch/
- https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-1-timing/
- https://www.digitaldjtips.com/rock-the-dancefloor/beatmixing-part-2-the-three-elements-of-a-good-beatmix/
- https://www.digitaldjtips.com/rock-the-dancefloor/five-basic-dj-transitions/
- https://www.digitaldjtips.com/rock-the-dancefloor/adding-eq-filters-and-effects/
- https://www.digitaldjtips.com/rock-the-dancefloor/how-to-programme-a-dj-set/
- https://www.digitaldjtips.com/?p=2761580 （『Rock The Dancefloor』の章）
- https://www.digitaldjtips.com/how-to-mix-beatmix-beatmatch/
- https://www.digitaldjtips.com/keylocking-dj-beginners/
- https://www.digitaldjtips.com/how-to-mix-using-half-time-and-double-time-bpms/
- https://www.digitaldjtips.com/2014/04/7-insider-tips-making-exciting-tempo-changes-djing/
- https://www.digitaldjtips.com/how-to-change-tempo-dj-sets/
- https://www.digitaldjtips.com/song-sections-every-dj-should-know/
- https://www.digitaldjtips.com/how-pro-djs-know-where-to-transition-plus-a-big-cheat/
- https://www.digitaldjtips.com/the-only-five-dj-transitions-youll-ever-need/
- https://www.digitaldjtips.com/?p=2484001 （ラジオエディットなどの定義）
- https://www.digitaldjtips.com/why-your-dj-mixes-sound-muddy/
- https://www.digitaldjtips.com/big-eq-trap-new-djs/
- https://www.digitaldjtips.com/mixer-gain-controls-three-tips/
- https://www.digitaldjtips.com/questions-whats-difference-crossfader-line-fader-gains/
- https://www.digitaldjtips.com/echo-out-any-bpm/
- https://www.digitaldjtips.com/stop-using-echo-out/
- https://www.digitaldjtips.com/2021/12/the-ultimate-guide-to-keymixing-for-djs/
- https://www.digitaldjtips.com/?p=2760681 （ハーモニックミキシングの欠点）
- https://www.digitaldjtips.com/to-mix-in-key-or-not/
- https://www.digitaldjtips.com/4-ways-harmonic-mixing-can-rescue-your-dj-sets/
- https://www.digitaldjtips.com/best-dj-key-detection-2020/
- https://www.digitaldjtips.com/why-djing-is-like-sex-or-when-to-play-your-best-tunes/
- https://www.digitaldjtips.com/your-questions-how-do-i-keep-people-on-the-dancefloor/
- https://www.digitaldjtips.com/how-to-dj-warm-up-sets/
- https://www.digitaldjtips.com/how-to-read-a-crowd/
- https://www.digitaldjtips.com/how-djs-always-know-what-song-to-play-next/

**DJ TechTools（DJTT）**
- https://djtechtools.com/2009/01/26/phrasing-the-perfect-mix/
- https://djtechtools.com/2010/03/23/to-key-or-not-to-key/
- https://djtechtools.com/2011/12/11/an-introduction-to-mixing-with-dj-isolator-mixers/
- https://djtechtools.com/2012/03/11/eq-critical-dj-techniques-theory/
- https://djtechtools.com/2012/04/15/the-art-of-prep-5-principles-every-dj-should-know/
- https://djtechtools.com/2014/03/16/keylock-in-dj-softwares-compared-serato-dj-traktor-pro-virtual-dj/
- https://djtechtools.com/2014/11/16/how-to-dj-101-why-you-must-understand-phrasing/
- https://djtechtools.com/2015/10/11/gain-staging-for-djs-staying-out-of-the-red/
- https://djtechtools.com/2015/11/16/key-detection-software-comparison-2015-edition
- https://djtechtools.com/2017/09/11/mixing-songs-dont-dj-intro-4-common-techniques/
- https://djtechtools.com/amp/tag/phrase-mixing/
- https://djtechtools.com/amp/tag/mixing

**Crossfader（wearecrossfader.co.uk）**
- https://wearecrossfader.co.uk/blog/key-lock/
- https://wearecrossfader.co.uk/blog/free-beginner-dj-tutorial/ （動画の紹介文のみ）
- https://wearecrossfader.co.uk/blog/how-to-mix-edm/
- https://wearecrossfader.co.uk/blog/how-to-know-what-to-play-next-as-a-dj/
- https://wearecrossfader.co.uk/blog/mixed-in-key-11/ （MIK 提供の記事）
- https://www.wearecrossfader.co.uk/DJroutine
- https://wearecrossfader.co.uk/blog/how-to-mix-with-eqs/ （導入部分のみ）

**Digital DJ Pool（DJ Pool）**
- https://digitaldjpool.com/blog/dj-eq-mixing-for-beginners/
- https://digitaldjpool.com/blog/dj-transitions-for-beginners/

**DJ.Studio**
- https://dj.studio/blog/phrasing-dj-mixing
- https://dj.studio/blog/basic-transition-techniques
- https://dj.studio/blog/dj-eqmixing
- https://dj.studio/blog/anatomy-great-dj-mix-structure-energy-flow-transition-logic

**そのほかの DJ 教育・解説サイト**
- Pirate：https://pirate.com/en/blog/how-to-beatmatch/ 、https://pirate.com/en/blog/dj-tips/how-to-mix-using-eq/
- Hercules DJ Academy：https://www.hercules.com/en-us/dj-academy/02-match-the-beat-the-basics-of-djing
- Mixcloud：https://www.mixcloud.com/blog/2025/09/02/a-guide-to-beatmatching/
- Thomann：https://www.thomannmusic.com/blog/learn/how-to-edit-beatgrids-manually-and-why-you-should-do-it/
- Violet Recording：https://violetrecording.com/how-to-eq-mix-as-a-dj/
- djkit：https://www.djkit.com/blogs/news/djing-rule-of-32
- djclass：https://djclass.net/learn/phrasing-and-song-structure
- cursa.app：https://cursa.app/en/page/dj-mixing-foundations-bars-phrasing-and-starting-on-the-one
- mixgraph（ツール系サイト）：https://www.mixgraph.io/glossary/intro 、https://www.mixgraph.io/glossary/key-lock
- The Disc DJ Store：https://thediscdjstore.com/blog/phrase-analysis.html
- manuals.plus（rekordbox のフレーズ解析ガイドの転載）：https://manuals.plus/rekordbox/alphatheta-phrase-analysis-manual
- lenvdv.github.io（自動DJ論文の解説ブログ）：https://lenvdv.github.io/2018-03-20-autodj

### Mixed In Key（MIK、キー解析ソフトの販売元）
- https://mixedinkey.com/?p=800 （Beyond Beatmatching 第4章）
- https://mixedinkey.com/?p=813 （Beyond Beatmatching 第5章）
- https://mixedinkey.com/Book/Control-The-Energy-Level-Of-Your-DJ-Sets （第5章と同じ内容の別URL）
- https://mixedinkey.com/book/visualize-the-structure-of-dance-music
- https://mixedinkey.com/Book/How-To-Use-Harmonic-Mixing-2
- https://mixedinkey.com/?p=324 （Mark Davis のインタビュー）
- https://mixedinkey.com/?p=7073 （Camelot の対応表）
- https://mixedinkey.com/?p=188 （Energy Boost）
- https://mixedinkey.com/workflows/how-to-use-the-camelot-wheel/
- https://mixedinkey.com/workflows/avoid-clashing-keys-in-a-dj-mix/
- https://mixedinkey.com/workflows/use-energy-level-detection/
- https://mixedinkey.com/workflows/find-the-next-song-in-your-dj-set/
- https://mixedinkey.com/harmonic-mixing-guide/sorting-playlists-by-energy-level/
- https://mixedinkey.com/wiki/harmonic-mixing-explained-everything-you-need-to-know/
- https://mixedinkey.com/captain-plugins/wiki/how-to-arrange-a-dance-music-track/ （保存コピーが検索の抜粋と一致しなかった）

### メーカーの文書・公式ブログ

**AlphaTheta／Pioneer DJ（rekordbox を含む）**
- https://docs.pioneerdj.com/Manuals/CDJ_2000NXS2_DRI1290A_manual/?Page=21 （CDJ-2000NXS2 マニュアル）
- https://docs.pioneerdj.com/Manuals/DJM_750_DRH1309_quickstart_manual/?Page=6 （DJM-750 マニュアル）
- https://manualslib.com/manual/1135837/Pioneer-Rekordbox.html?page=168 （rekordbox 公式マニュアルの転載）
- https://rekordbox.com/en/connect/pointblank/dj-programmes/ （Point Blank の動画の紹介ページ）
- https://blog.pioneerdj.com/?p=959 （ハーフ／ダブルタイム）
- https://blog.pioneerdj.com/?p=6295 （ジャンル別のミックス）
- https://blog.pioneerdj.com/?p=711 （ハーモニックミキシングについてのDJの見解）
- https://blog.pioneerdj.com/?p=4503 （rekordbox のライブラリ管理）
- https://community.pioneerdj.com/hc/en-us/community/posts/22976661955097/comments/22982249986329 （コミュニティのユーザー回答で、公式文書ではない）

**Native Instruments（NI）**
- https://blog.native-instruments.com/beatmatching/
- https://blog.native-instruments.com/a-beginners-guide-to-beatgridding-with-traktor/
- https://blog.native-instruments.com/dj-transitions/
- https://blog.native-instruments.com/harmonic-mixing-rules-and-how-to-break-them/
- https://www.native-instruments.com/blogs/blog/phrase-mixing
- https://www.native-instruments.com/blogs/blog/dj-transitions
- https://docs.native-instruments.com/online-guides/traktor-play-user-guide/en/beat-matching-and-sync
- https://support.native-instruments.com/support/solutions/articles/69000879507-traktor-pro-2-eq-and-filter-models

**Serato**
- https://support.serato.com/hc/en-us/articles/235191007-Getting-the-Tracks-in-Time
- https://support.serato.com/hc/en-us/articles/202856014-Beatgrids-in-Serato-DJ
- https://support.serato.com/hc/en-us/articles/202538480-Gain-Structure-for-DJs

**Algoriddim（djay）**
- https://help.algoriddim.com/topic/using-djay/how-does-sync-work
- https://help.algoriddim.com/user-manual/djay-ios/dj-tools/beatgrids-bpm-sync/beatgrid-editor
- https://help.algoriddim.com/user-manual/djay-ios/mixing-basics/mixing-tracks
- https://help.algoriddim.com/user-manual/djay-ios/settings/sound

**Allen & Heath**
- https://support.allen-heath.com/hc/en-gb/articles/39799443772689-Xone-24-User-Guide

**VirtualDJ**
- https://virtualdj.com/articles/how-to-beatmatch-by-ear
- https://virtualdj.com/articles/how-to-set-cue-points

### 音楽メディア・音楽教育

- MusicRadar：https://www.musicradar.com/news/eq-and-filter-tricks-for-djs 、https://musicradar.com/news/harmonic-mixing 、https://musicradar.com/news/song-arrangement-template-explained 、https://musicradar.com/tuition/tech/using-cdjs-on-a-6-range-578220 （Point Blank の講師のヒント、2013年）
- DJ Mag：https://djmag.com/node/74872 （rekordbox 5.4.0 ベータの traffic light）
- Attack Magazine：https://www.attackmagazine.com/technique/tutorials/4-ways-to-break-out-of-the-loop/ 、https://www.attackmagazine.com/technique/deconstructed/daft-punk-da-funk/ 、https://www.attackmagazine.com/?p=124541
- Berklee Online：https://online.berklee.edu/takenote/remix-song-structure/
- Cymatics（制作）：https://cymatics.fm/blogs/production/edm-song-structure
- Samplefocus（制作）：https://samplefocus.com/blog/edm-song-structure-an-essential-guide/
- audio.com（制作）：https://audio.com/blog/rap-song-structure

### 音楽制作の資料（DJ 向けではない）
- Sound On Sound：https://www.soundonsound.com/techniques/mixing-bass
- iZotope：https://www.izotope.com/en/learn/what-is-frequency-masking

### 百科事典（二次資料）
- Wikipedia：https://en.wikipedia.org/wiki/Beatmatching 、https://en.wikipedia.org/wiki/Phrasing_%28DJ%29 、https://en.wikipedia.org/wiki/Harmonic_mixing

### 学術論文（ノート05）

| 略称（本文での表記） | 書誌 | URL |
|---|---|---|
| Kim ら 2020 | Kim, Choi, Sacks, Yang, Nam. A Computational Analysis of Real-World DJ Mixes using Mix-To-Track Subsequence Alignment. ISMIR 2020, pp. 764–770 | https://arxiv.org/pdf/2008.10267 （HTML版：https://ar5iv.labs.arxiv.org/html/2008.10267 ） |
| Kim ら 2022 | Kim, Yang, Nam. Joint Estimation of Fader and Equalizer Gains of DJ Mixers Using Convex Optimization. DAFx20in22 | https://mac.kaist.ac.kr/pubs/KimYangNam-dafx2022.pdf |
| Kim ら 2021 | Kim, Yang, Nam. Reverse-Engineering The Transition Regions of Real-World DJ Mixes using Sub-band Analysis with Convex Optimization. NIME 2021（要旨のみ） | https://nime.org/proc/nime21_87 |
| Vande Veire & De Bie 2018 | From raw audio to a seamless mix: creating an automated DJ system for Drum and Bass. EURASIP JASMP 2018:13 | https://asmp-eurasipjournals.springeropen.com/track/pdf/10.1186/s13636-018-0134-8 |
| Zehren ら 2020 | Zehren, Alunno, Bientinesi. Automatic Detection of Cue Points for DJ Mixing. arXiv:2007.08411 | https://arxiv.org/pdf/2007.08411 |
| Argüello ら 2024 | Argüello, Lanzendörfer, Wattenhofer. Cue Point Estimation using Object Detection. ISMIR 2024 | https://arxiv.org/pdf/2407.06823 |
| Gebhardt ら 2016 | Gebhardt, Davies, Seeber. Psychoacoustic Approaches for Harmonic Music Mixing. Applied Sciences 6(5), 123 | https://mdpi.com/138694 |
| Kell & Tzanetakis 2013 | Empirical Analysis of Track Selection and Ordering in Electronic Dance Music using Audio Feature Extraction. ISMIR 2013, pp. 505–510 | https://archives.ismir.net/ismir2013/paper/000210.pdf |
| Bittner ら 2017 | Bittner ほか. Automatic Playlist Sequencing and Transitions. ISMIR 2017 | https://archives.ismir.net/ismir2017/paper/000086.pdf |
| Beamish ら 2004 | Beamish, MacLean, Fels. Manipulating Music: Multimodal Interaction for DJs. CHI 2004, pp. 327–334 | https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p327.pdf |
| Heller & Borchers 2014 | Visualizing Song Structure on Timecode Vinyls. NIME 2014 | https://almeida.informatik.rwth-aachen.de/publications/heller2014b.pdf |
| Gates ら 2006 | Gates, Subramanian, Gutwin. DJs' perspectives on interaction and awareness in nightclubs. ACM DIS 2006, pp. 70–79（要旨のみ） | https://www.sciweavers.org/node/107660 |
| Mixxx 2005 | In the mixxx: novel digital DJ interfaces. CHI 2005 Extended Abstracts（要旨のみ、著者名は表示されず） | https://www.springerprofessional.de/doi/10.1145/1056808.1056850 |
| Chen ら 2022 | Chen ほか. Automatic DJ Transitions with Differentiable Audio Effects and Generative Adversarial Networks. ICASSP 2022 | https://arxiv.org/pdf/2110.06525v1 |
| Mosaikbox（Sowula & Knees 2024） | Mosaikbox: Improving Fully Automatic DJ Mixing Through Rule-Based Stem Modification and Precise Beat-Grid Estimation. ISMIR 2024, pp. 850–857 | https://zenodo.org/records/14877463/files/000093.pdf |
| Schwarz ら 2018 | Schwarz, Schindler, Spadavecchia. A Heuristic Algorithm for DJ Cue Point Estimation. SMC 2018 | https://zenodo.org/records/1422581/files/smc_2018_036.pdf |
| UnmixDB | Schwarz & Fourer 2018, ISMIR LBD（合成データセット） | https://zenodo.org/record/1422385 |
| André ら 2024 | André, Fourer, Schwarz. DJ Mix Transcription with Multi-Pass Non-Negative Matrix Factorization. arXiv:2410.04198（要旨） | https://arxiv.org/abs/2410.04198v1 |
| Williams ら 2024 | Deep Learning-based Audio Representations for the Analysis and Visualisation of Electronic Dance Music DJ Mixes. AES Symposium on AI and the Musician | https://comma.eecs.qmul.ac.uk/assets/pdf/DJ_Timbre_Tool_AES_Paper.pdf |
| Williams ら 2025 | Temporal Considerations in DJ Mix Information Retrieval and Generation. TIME 2025（LIPIcs、レビュー） | https://drops.dagstuhl.de/storage/00lipics/lipics-vol355-time2025/html/LIPIcs.TIME.2025.20/LIPIcs.TIME.2025.20.html |
