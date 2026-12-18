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

## 触る範囲

`package.json`・`package-lock.json`・`src/types.ts` は F0 で凍結（変更はオーケストレーター経由）。`src/main.ts`・`index.html` は I-1 だけ。`gallery.html` は節ごとに担当が決まっていて、各節の中身は `src/gallery/{panel,waveform,meter}.ts` に書く。
