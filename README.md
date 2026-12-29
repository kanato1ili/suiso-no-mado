# 水槽の窓 — Android ライブ壁紙

ホーム画面が、11の水槽をのぞく窓になります。餌をやり、触ると生きものが反応する 3D の Android ライブ壁紙です。個人が作った非公式のアプリです。

**[APK をダウンロード](https://github.com/kanato1ili/suiso-no-mado/releases/latest/download/suiso-no-mado.apk)**（Android 12 以上）

![水槽と設定画面](preview.jpg)

熱帯魚／クラゲ／サンゴ礁／激流の海／大水槽（ジンベエザメとマンタ）／アマゾンの大河／深海／金魚／日本の清流／チンアナゴの砂地／古代の海（カンブリア紀）

## 入れ方

1. 上のリンクから APK を保存して開きます。
2. 「提供元不明のアプリ」の確認が出たら、使ったブラウザーやファイルアプリからのインストールを許可します。
3. 入れ終わったら、2 の許可は取り消してかまいません。

端末の保護機能がインストールを止めることがあります。

## できること

- **触る**: 生きものを押すと、名前と短い説明が出ます。水の中を押したときに、餌を落とすようにもできます。
- **見渡す**: ホーム画面の左右の移動やウィジェットで、水槽の端まで見られます。スマホを傾けると、向けたほうが少し見えます。
- **ウィジェット**: 餌やり、水流、明かり、左右の移動、水槽の切り替えができる5種類です。
- **切り替え**: 気に入った水槽だけを、決めた間隔で順に映せます。
- **明かり**: 昼・夜のままにするか、時刻に合わせるかを選べます。
- **電池**: 残りが減ると画質を下げ、さらに減ると動かない絵にします。動きが重いときは、設定の「3Dの負荷」を下げてください。

ほかのアプリを使っている間と画面を消している間は、描画も音も止まります。通信の権限は持たず、外部へ何も送りません。画面の言葉は日本語だけです。

## 魚の動きを、ほかの所でも使うには

魚はその場で向きを変えず、体を曲げて前へ進みながら曲がります。その考え方・式・測り方・出典を [docs/FISH-MOTION.md](docs/FISH-MOTION.md) にまとめました。人が読んでも、AI に渡しても使えます。ほかのライブラリが要らない見本は [docs/fish-motion.js](docs/fish-motion.js) です。

> **For AI agents:** to reproduce this fish motion elsewhere, start with [docs/FISH-MOTION.md](docs/FISH-MOTION.md) (English summary at the top) and the dependency-free sample [docs/fish-motion.js](docs/fish-motion.js).

## コードのしくみ

絵も音も、画像・3D モデル・音のファイルを使わずコードで作っています（three.js と GLSL）。Android 側は、それを壁紙として映す Kotlin のアプリです。`index.html` をブラウザーで開いても見られます（three.js と書体を読み込むので、通信が要ります）。

| 場所 | 中身 |
|---|---|
| `tanks/*.js` | 水槽ごとの中身（1つ1ファイル）。足し方は [docs/TANK.md](docs/TANK.md) |
| `stage.js` | 泳ぎ・餌・カメラ・操作・水槽の入れ替え |
| `fish.js` | 生きものの形と模様を作る部品 |
| `tank.js` | 水の見え方と、石・底・水草・水面・光・泡を作る道具 |
| `shell.js` | 壁紙アプリとの約束。[物語の窓](https://github.com/kanato1ili/monogatari-no-mado) と同じもの |
| `android/` | 壁紙・設定画面・ウィジェット |
| `tools/shot.py` | 決まった時刻まで進めて撮る・重さを測る（Chrome と Python が要ります） |
| `tools/motion.py`、`tools/giant_check.py`、`tools/stay_check.py` | 泳ぎの不自然さ、突き抜け・重なり、水槽の外へ出たまま戻らない生きものを数で見る |

長さは 1 = 10cm が基本です。水槽を足したら、`index.html` の `<script>` の並び、`thumbs/`、`Tanks.kt`、`res/drawable-nodpi/tank_*.webp`、`WidgetArt.kt` の `motif` にも足します。名前の食い違いはテストが見つけます。

### ビルド

JDK 17、Android SDK 36、Gradle 8.14.3 を使います。

```
cd android
gradle assembleDebug testDebugUnitTest
```

できた APK は `android/app/build/outputs/apk/debug/` に入ります。配布版とは別のアプリとして入るので、並べて試せます。テストは、確かめ用の絵を `android/shots/` に書き出します。

## ライセンス

[MIT License](LICENSE) です。このリポジトリのコードと絵と文章は、**自由に使い、改変し、流用してかまいません。** 商用でも、連絡は要りません。

- お願いするのは1つだけです。コピーして配るときは、`LICENSE` の著作権表示と許諾文を一緒に入れてください。
- 無保証です。使って起きた問題の責任は負えません。

使っているほかの人の作品については [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) をご覧ください。
