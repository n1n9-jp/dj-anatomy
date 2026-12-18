# spikes/listen

K7（キーロックの音質を、自分の曲を耳で聴いて判断する）のための、**1つのHTMLファイルだけで動く**聴き比べページ。使い方は [docs/spikes/keylock.md](../../docs/spikes/keylock.md) の K7 の節。

- 成果物：`dist/listen.html`（JS・signalsmith-stretch・WASM・CSS をすべて埋め込み済み。外への通信なし）
- ソース：`listen.html`、`src/main.js`、`src/style.css`

```sh
npm ci
npm run build   # dist/listen.html を作る（vite + vite-plugin-singlefile）
npm run check   # ヘッドレス Chrome で自動確認（ffmpeg でテスト音を作る。docs/spikes/img/listen-*.png も更新）
npm run dev     # 開発用
```
