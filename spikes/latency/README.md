# spikes/latency

設計書6章の S2（2デッキの相対表示の精度）と E4（再生中の負荷）の技術検証。結果と再現手順は [docs/spikes/latency.md](../../docs/spikes/latency.md)。

経路はデッキごとに signalsmith-stretch → アイソレーター型EQ（`src/eq.js` は spikes/eq の写し）→ チャンネルフェーダー → クロスフェーダー → 出力。

```sh
npm ci
npm run measure        # S2・E4 の測定（約30分。results/*.json に書く）
npm run measure:quick  # 実時間の測定を短くした版
npm run dev            # index.html（2デッキのずれ表示の試作）
npm run smoke          # index.html がエラーなく動くかの確認
```
