# 音声データの持ち主と手放す時点（R1）

- 作成：2026年12月18日（調査担当の報告をオーケストレーターが整理）
- 対象：signalsmith-stretch 1.3.2（行番号は `SignalsmithStretch.mjs`）、ヘッドレス Chrome 158 での実測
- 表記：【ソース】ソースで確認、【実測】ヘッドレス Chrome 158 で動かして確認、【推測】確かめていない判断

## 要点

- 再生ノードへは、AudioBuffer のチャンネルを複製せず**転送**する。転送すると AudioBuffer は空になる（`buf.length` は残る）。解析用の複製は転送の**前に**作る。【実測】
- 複製で `addBuffers` すると、音声スレッドで約200ms止まり、もう一方のデッキが音切れした（underrun +5〜6回）。転送なら0回。【実測】
- 6分・48kHz・ステレオの AudioBuffer は約138MB。デコード中は一時的に約 +410〜460MB 増え、終わると AudioBuffer の分だけ残る。【実測】
- signalsmith のノードは1つ約75MB。曲ごとに作り直さない（作るたびに wasm も作り直される：170行）。【実測・ソース】
- `dropBuffers()`（引数なし）は全バッファを捨てるが、時間対応表（timeMap）は消さない（129〜157行）。差し替える前に必ず止める。【ソース】
- 解析 Worker は参照を捨てるだけではコピーが残る（GC 待ち）。結果を受け取ったら `terminate()` する（−132MB）。【実測】

## signalsmith-stretch の挙動

- メソッドの引数が、worklet 側の引数の数より1つ多ければ、最後の引数が transfer リストになる（429〜436行）。`addBuffers(chans)` は複製、`addBuffers(chans, chans.map(c => c.buffer))` は転送。【ソース】
- `addBuffers` は末尾に足して、曲の終わりの秒を返す（158〜164行）。チャンネルは `audioBuffer[c % length]` で選ぶ（319行）ので、モノラルは `[ch0]` の1本でよい。【ソース】
- Promise は、worklet が処理を終えて返信した時点で解決する（180〜188行、417〜423行）。【ソース】
- 再生中に `dropBuffers()` を呼んでも例外は出ず、その時点から無音になる。【実測】
- `dropBuffers(toSeconds)` は終わりが `toSeconds` 以前のバッファだけを捨てる。差し替えには引数なしを使う。【ソース・実測】

## 持ち主と手放す時点

| コピー | 持ち主 | 手放す時点 |
|---|---|---|
| `file.arrayBuffer()` の bytes | `loadTrack` の中だけ | `decodeAudioData` に渡した時点で切り離される。Track やクロージャに残さない |
| ハッシュ | `hash.ts` | digest が終われば消える |
| AudioBuffer | `loadTrack` → 呼び出し側 → `deck.load` | `deck.load` の中で転送して空にする。Track や store に入れない |
| Worker 用のコピー | 解析 Worker（曲ごとに1つ） | 結果を返したら、または曲が差し替えられたら `terminate()` |
| 再生用 | そのデッキの worklet | 次の `load`／`unload`、または `dispose` で `dropBuffers()` |

AudioBuffer をメインスレッドに持ち続ける必要はない。頭出し・速度・キーロックは秒を渡すだけで、波形や判定は Worker の結果を使う。その代わり、解析は最初から寄りの表示に足りる細かさで出す（生のサンプルで計算し直せない）。

## 読み込みの順序（デッキ X に曲を入れる）

1. 読み込みのトークンを +1。デッキ X の古い解析 Worker を `terminate()`。
2. `await deckX.unload()`：止めて → `dropBuffers()` → 時間対応表を空に。デコードの山の前に古い曲を手放すため。
3. `file.arrayBuffer()` → `parseM4a(bytes)` → mdat の範囲のハッシュ（デコードは bytes を切り離すので、その前に）。
4. 全体で1つのロックの中で `decodeAudioData`。2曲を同時にデコードしない。
5. トークンを確認。古ければ buf を捨てて終える。
6. `buf.getChannelData(c).slice()` を Worker に転送（Worker が持ち主）。
7. `deckX.load(buf)`：チャンネルを転送して `addBuffers`。解決値が `buf.length / sampleRate` と1サンプル以内で一致するか確かめる。
8. 解析結果を受け取ったら Worker を `terminate()`。

## メモリの見積もり（空のページの Chrome との差）

- 固定費：AudioContext＋ノード2つで約 +200〜230MB。【実測】
- 2曲が落ち着いたあと（解析済み、Worker 終了）：約 +469MB。入れ替えを3回しても増えなかった。【実測：合成の6分×2曲】
- 読み込み中のピーク（上の順序を守った場合）：約830MB。古い曲を残したままデコードすると約970MB。【推測：実測値の足し合わせ】

## A-1（`audio/deck.ts`）で守ること

- ノードはデッキごとに1つだけ作り、曲ごとに作り直さない。
- `load(buf)`：`schedule({active:false})` を await → `dropBuffers()`（引数なし）を await → 時間対応表を空に → `addBuffers(chans, chans.map(c => c.buffer))`。
- `getChannelData(c)` をそのまま転送し、`slice()` しない。モノラルは `[ch0]` の1本だけ。
- `addBuffers` の解決値が `buf.length / sampleRate` と1サンプル以内で一致するか確かめる。
- `load` の前に `buf.getChannelData(0).byteLength === 0`（転送済み）なら例外。
- `unload()` も止めてから `dropBuffers()`。AudioBuffer への参照を load の外に残さない。
- `dispose()` も、閉じて止めてから `dropBuffers()`（順番待ちの操作のあと）。worklet の曲を残さない（FIX-A で追加。ノード自体は、ライブラリの `process()` が常に true を返すので、AudioContext を閉じるまで音声スレッドに残る）。
- 転送が例外になったブラウザだけ `slice()` に切り替え、警告を出す（Safari・Firefox は未確認）。

## T-3（`track/load.ts`・`hash.ts`）で守ること

- 順番は `arrayBuffer` → `parseM4a` → mdat の範囲のハッシュ → `decodeAudioData`。
- bytes やその一部を Track・クロージャ・store に残さない。
- デコードは全体で1つずつ。読み込みのトークンを await のたびに確かめる。
- デコードの前に、入れ替える側のデッキの `unload()` を await する（I-1 との取り決め。呼ぶ順番を `loadTrack` の利用例に書く）。
- Worker 用のコピーは `slice()` してから転送し、その後で buffer をデッキに渡す。
- 解析 Worker は曲ごとに作り、結果の受け取りか差し替えで `terminate()`。
- priming の判定は `buf.length`／`sampleRate` だけで行う。

## テスト案

1. `load` を2回したとき、2回目で「schedule(active:false) → dropBuffers() → addBuffers」の順に呼ばれ、`addBuffers` の2つ目の引数に各チャンネルの buffer が入り、`load` のあとで `buf.getChannelData(0).length === 0`。
2. 440Hz の曲を再生中に 660Hz の曲を `load` すると、以降に440Hzが残らず、`start` まで無音。モノラルの曲でも L・R の両方に音が出る。
3. `SignalsmithStretch` の呼び出し回数がデッキ数（2）から増えない。
4. T-3：Worker へ送った配列とデコードに渡した ArrayBuffer の byteLength が 0、返された buffer の長さが > 0。同じデッキへの読み込みを素早く2回したとき、1回目は `deck.load` まで届かず、その Worker が `terminate` される。
5. メモリ（Chrome 限定）：`browser.process().pid` とその子孫の RSS を `ps -eo pid,ppid,rss` から足す（全体の grep は他のブラウザが混ざるので使わない）。2曲が落ち着いたあとの値が「デッキを2つ作った直後＋276MB＋余裕60MB」以下。入れ替えを3回しても30MB以上増えない。
6. 音切れ：A を再生しながら B に読み込み、`ac.playbackStats.underrunEvents` の差が0。

## 確かめていないこと

Safari・Firefox で AudioBuffer のデータを転送できるか、実際の曲でのデコードの山の大きさ、デコード中に再生中のデッキが音切れしないか、矢崎さんのノートPCでの値。
