# dj-anatomy app（本実装）

Vite＋TypeScript（strict）。計画は [../docs/plan.md](../docs/plan.md)、設計は [../docs/design.md](../docs/design.md)。`../spikes/` は凍結した試作で、参照だけ。

## 手順

```sh
cd app
npm ci                      # 依存はすべて package-lock.json どおり（signalsmith-stretch は 1.3.2 固定）
npm run dev                 # 開発サーバー。/index.html（本体）、/gallery.html（部品の確認ページ）
npm run typecheck           # tsc --noEmit（src と test/unit）
npm test                    # vitest。test/unit/**/*.test.ts（Node で回る純関数だけ）
npm run test:browser        # test/browser/*.test.mjs をヘッドレス Chrome で
npm run test:browser -- smoke   # ファイル名に "smoke" を含むものだけ
npm run test:e2e            # test/e2e/*.test.mjs（既定でビルドして vite preview で配信）
npm run build               # dist/（index.html と gallery.html の2ページ）
```

ブラウザ系は `/usr/bin/google-chrome`（`CHROME` 環境変数で変更可）を puppeteer-core で起動します。自動再生を許可するフラグ付き。スクリーンショットは `test/shots/`（git に入れない）。

## テストの書き方

- **単体**（`test/unit/*.test.ts`）：vitest。DOM も AudioContext もない。DOM が要るものは書かない（jsdom は入れていない）。
- **ブラウザ**（`test/browser/*.test.mjs`）・**E2E**（`test/e2e/*.test.mjs`）：実行器は `test/support/run-browser-tests.mjs`。

```js
import assert from 'node:assert/strict';

export const tests = {                       // または export default async (ctx) => {...}
  '名前': async (ctx) => {
    const { page, errors } = await ctx.open('/index.html?test');   // errors：console.error・例外・読み込み失敗が溜まる
    // 開発サーバー（既定）なら、ページの中から本実装のモジュールを直接読める：
    //   await page.evaluate(async () => { const m = await import('/src/audio/offset.ts'); ... })
    await ctx.saveShot(page, 'name');                              // test/shots/name.png
    if (!process.env.DJ_SONGS) ctx.skip('DJ_SONGS がない');          // skip は失敗にならない
    assert.deepEqual(errors, []);
  },
};
// export const skip = '理由';      ファイル全体を skip
// export const timeout = 300000;   1本あたりの上限（既定 120000ms）
```

- 共通部品は `test/support/browser.mjs`（`startServer`、`launchBrowser`、`openPage`、`saveShot`、`withApp`）。単独のスクリプトから使うなら `withApp(async (ctx) => {...})`。
- `--server dev|preview` で配信方法を変えられる（browser は dev、e2e は preview が既定）。preview では `import('/src/...ts')` は使えない。
- OfflineAudioContext の測定などの共通部品（信号の生成、解析、録音）は A-1 が `test/support/` に足す。

## E2E（M1）

`test/e2e/m1.test.mjs`：A に fx-128、B に fx-126 を読み込み、B のピッチを 128/126 に合わせ、頭出しで B を A より +20ms 遅らせて両方を再生。`offsetMs()` が 20±3ms のまま 8拍以上保たれ、`offsetHistory()` がその 8拍を含むこと、fx-notag（タグなし）では `offsetMs()` が null でエラーが出ないことを確かめる。再生中の画面を `test/shots/e2e-m1.png` に保存する。**I-1 が終わるまでは skip**（ファイルの先頭の `export const skip`）。

### 曲の用意から skip の解除まで

1. 試験用の曲を作る（ffmpeg と Node 18+ が要る。リポジトリには入れない）。このテストに要るのは3曲だけ：
   ```sh
   cd app
   node ../tools/make-fixture.mjs /home/claude/fixtures --only fx-128,fx-126,fx-notag   # 全部作るなら --only を外す
   ```
   別の場所に作ったら、実行時に `DJ_FIXTURES=その場所` を付ける（既定は `/home/claude/fixtures`）。曲がないときは、このコマンドを案内して skip になる（失敗にはならない）。詳細は [../tools/fixtures.md](../tools/fixtures.md)。
2. 曲の配信は、テストが puppeteer の要求の差し替えで行う（`/__fixtures/fx-128.m4a` を `DJ_FIXTURES` のファイルで返すだけ。サーバーの設定にも `dist/` にも触らない）。`__dj.loadUrl('A', '/__fixtures/fx-128.m4a')` のように読む。
3. I-1 が `src/debug.ts` の DebugApi に、plan 1.2 の7つに加えて **3つの操作**を足す（`?test` のときだけ。E2E が ms 単位で頭出しするのに必要で、画面の操作・キー割り当て（未決）では再現できない）：
   ```ts
   play(d: DeckId, fromSec?: Sec, at?: Sec): Promise<void>  // fromSec＝デコード後の曲の時刻（省略＝いまの位置）。at＝outputNow() と同じ時間軸（省略＝すぐ。now+0.1 より先だけ守る）
   pause(d: DeckId): Promise<void>
   setRate(d: DeckId, rate: number): Promise<void>          // 1.0＝0%。再生前でも再生中でもよい。state().decks[d].rate に反映
   ```
   さらに、`state().tracks[id].grid.beats[0]`（デコード後の秒）が読めること、`offsetHistory()` の `beat` が拍ごとに1ずつ増えることを前提にしている。
4. `m1.test.mjs` の `export const skip = 'I-1 の完了まで';` の1行を消す。
5. 実行：`cd app && npm ci && npm run test:e2e -- m1`（ビルドして vite preview で配信。1分前後）。`pass` 2本で、`test/shots/e2e-m1.png` ができる。
6. 失敗のしかた（I-1 向け）：`window.__dj` がなければ「`window.__dj` がない…」、操作が足りなければ「足りない操作：play、pause…」、中身が F0 の空実装のままなら「…空実装（createEmptyDebugApi の todo）」と、原因の行から始まる。ずれが外れたときは、外れた回数・範囲・最初の外れの時刻を出す。

## 触る範囲

`package.json`・`package-lock.json`・`src/types.ts` は F0 で凍結（変更はオーケストレーター経由）。`src/main.ts`・`index.html` は I-1 だけ。`gallery.html` は節ごとに担当が決まっていて、各節の中身は `src/gallery/{panel,waveform,meter}.ts` に書く。
