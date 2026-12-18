# spikes/keylock

設計書5.2の案A（signalsmith-stretch に再生を任せる）の技術検証。結果と再現手順は [docs/spikes/keylock.md](../../docs/spikes/keylock.md)。

```sh
npm ci
npm run measure        # K1〜K8 の測定（約20分。results/*.json に書く）
npm run measure:quick  # 実時間の測定を短くした版
npm run dev            # demo.html（再生の試作）、listen.html（K7 の聴き比べ）
```
