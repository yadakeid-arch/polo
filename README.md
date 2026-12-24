# ポロ・チャッカー

ブラウザで動く3Dポロゲーム。`index.html` 1ファイルで動きます。一人用に加え、4桁のルームコードで集まる2人対戦があります（対戦だけは通信が必要）。

## GitHub Pagesで公開
リポジトリ直下に `index.html` を置き、Settings → Pages で main ブランチの / (root) を選びます。

## 構成
- `src/sim.js` 試合の中身（馬の運動、マレットと球、ルール、NPC）。描画に依存せず 1/120 秒の固定刻みで進みます。2人対戦では、部屋を作った側がこれを動かして球・NPC・審判を受け持ちます。
- `src/horse.js` 馬と騎手の見た目・歩様（骨の動きはすべて計算）
- `gen/rider/export.py` 騎手の元素材（Microsoft Rocketbox）を騎乗姿勢・ポロの服装に変換し、`src/riderdata.js` と `assets/rider_*`・`assets/head*` を作る。通常のビルドでは不要
- `gen/horse/export.py` 馬の元素材(.blend)をゲーム用に変換し、`src/horsedata.js` を作る。毛並み画像は `/tmp/fur.pgm` に出るので WebP に変換して `assets/fur.webp` に置く。通常のビルドでは不要
- `src/world.js` 競技場、`src/audio.js` 音（すべて合成）、`src/main.js` 操作・カメラ・画面表示、`template.html` 画面

- `src/net.js` 2人対戦の通信。PeerJSの無料公開サーバーで相手を見つけ、あとはPC同士で直接やり取りします。各自の馬は自分のPCで動かすので、操作は遅れません。
- `src/tutorial.js` チュートリアル。手順は `PARTS` の一覧で、文章・課題・配置をここで変えられます。

## ビルド
`npm install` → `npm run build` で `dist/index.html` ができます。

使用ライブラリ: three.js 0.170.0、PeerJS 1.5.4（ともにMIT License）

馬と馬具の元素材: "Horse Rigged All Gaits" by fdoss001（BlendSwap 28627、CC0 1.0）

騎手の元素材: Microsoft Rocketbox Avatar Library（MIT License、全文は `gen/rider/LICENSE-Rocketbox.md`。公開するときはこの表記を残してください）
