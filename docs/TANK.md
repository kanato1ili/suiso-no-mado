# 水槽を1つ足すときの決まり

水槽は `tanks/<key>.js` の1ファイルで完結させ、最後に `Tanks.add({...})` を呼ぶ。共通の部品（`shell.js` `tank.js` `fish.js` `stage.js` `tools/`）は変えない。`index.html` は、末尾の並び（`stage.js` の前）に `<script src="tanks/<key>.js"></script>` を1行足すだけ。並びがそのまま選ぶ画面の順になる。選ぶ画面の絵は `thumbs/<key>.jpg`（無ければ絵なしで出る）。手本は `tanks/tropical.js` と、`fish.js` の種の書き方。まず `tank.js`・`fish.js`・`stage.js`・`tanks/tropical.js` を読むこと。

## この水槽で大事にしていること（必ず守る）
- 生きものは**実在のもの**を調べて、形・色・模様・泳ぎ方を実物に寄せる。**リアル寄り**。おもちゃ・図形の寄せ集めに見えたら作り直す。
- **等速はだめ**。1匹ずつ速さと間合いを変え、餌のときと触られたときは差をさらに広げる（`gait`・`startle`・`zeal`・`pace` がある）。自前の動きを書くときも同じ。
- **その場で回るのはだめ**。魚は向いたほうへしか進めず、前へ進みながら弧を描いて曲がる。頭が先に内側を向き、体がC字に曲がり、尾は遅れて元の道をたどって、最後に打ち返す（鯉の動画と論文で確認）。式と出典は `docs/FISH-MOTION.md`、確かめ方は `python tools/motion.py --tank KEY`。
- **水草は実物を見て作る**。同じ形・同じ間隔の葉を並べない。裂け方・長さ・向き・色・古い葉の傷みを1枚ずつ変える。照り返しは弱く（細い茎が白い欠けらに見える）、蛍光色は使わない。
- 触ると反応する、餌（またはその水槽らしい働きかけ）に反応する、水の流れで揺れる。左右に見渡せる。一日の流れや場面の切り替えは要らない。
- 画像・模型・音のファイルは使わない。すべてコードで作る。外部への通信もしない。
- 画面の言葉は、やさしい短い日本語。名前と一言（`note`）は事実だけ。確かでないことは書かない。

## 定義
```js
Tanks.add({
  key, name, sub,            // sub は選ぶ画面の短い説明（13文字くらい）
  hint,                      // 開いたときの使い方。1〜2文
  W: 12, D: 4.5, SURF: 4.36, // 幅・奥行・水面の高さ。D は 4.5〜9。W は 12〜16
  top, base, eye, eyeY,      // 見える上端（省略時 SURF+.44）・下端・目までの距離（8.6）・目の高さ（2.75）。top を SURF より低くすると水面は見えず、窓から海をのぞく絵になる
  zBack,                     // 魚が行ける奥の限り（省略時 -(D/2-1.3)）
  water: { night, low, high }, back: { low, high, glow, nightLow, nightHigh },  // 水の色・奥の色（線形の [r,g,b]）
  fog: { far: .62, side: 1, haze: 0, net: 1 },   // 奥の濁り(2乗)・左右の濁り・濁り(距離比例)・光の網の強さ
  exposure: 1.12, bloom: .42, feedY,             // 明るさ・光のにじみ・ここより上を押すと餌
  poke: true,                                    // 生きものを直接押したときも、名前を出すのに加えて touch と同じ反応をさせる
  tools: { feed: '餌をやる', flow: '水流', night: '夜' },  // ボタンの名前。4文字くらいまで。意味は env 側で変えられる
  ground: (x, z) => 高さ, build(k, api) {…}, kinds: {…}, visit: ['key'], audio({ ac, bus, wet }) {…}, pops: false
});
```
- `build(k, api)` は景色を作り、`{ light, step(dt, real), feed(x, n, wide), touch(x, y, z), event(), close() }` を返す（全部省略できる）。`feed`・`touch` は `false` を返すと、`feed` は「ふつうの餌も落とす」、`touch` は「ふつうの泡と音を出さない」。
- `k` は `tank.js` の `kit()` の返り値（`floor` `stone` `walls` `surface` `rim` `rays` `motes` `airstone` `sun` `many` `add` `aqua` `flat` `pts` `blade` `leafMat` `frond`＝縁が波打つ広い葉 `sprout`・`aim`＝茎に葉が付く草 `netted`＝葉脈 …）。`api` は `stage.js` の `API2`。
- `U.uFlow`（0〜1 なめらか）・`U.uDay`（1=昼）・`U.uTouch`（xyz と強さ w）・`U.uT` は着色器でも JS でも読める。ボタンの意味を変えるときも、この値を使えばよい。
- `kinds` の1種: `{ name, note, n, len, lay: [低, 高], v, spread: [x, y, z], dot: '見取り図の色', wave: [くねり, 尾のしなり], shape(b, F), skin: GLSL, part: [うろこ数(長さ), うろこ数(胴), 濃さ, えらぶたの位置(0=無し), 口の高さ, ひれの筋の数], iris: 'vec3(…)' }`
  - 任意: `floor` `crawl` `glass` `low`(餌を追う下限) `max`(餌へ向かう最高速) `turn`(曲がりやすさ。大きい魚は .3〜.6) `lim`(上下の傾きの上限) `fear`(逃げる距離) `fast`(餌を食べない) `home` `zlo` `shadow:false` `mat`(材質の上書き) `motion`・`vhead`・`fhead`(GLSL の追加) `lead(S,t,api)`(群れの行き先を自分で決める) `init(f,i,api)` `act(f,dt,api)`(泳ぎを丸ごと自分で書く)。`f.quat`・`f.stretch` で向きと伸びも変えられる。
  - 曲がり方: `api.helm(f, dt, 向きたい方角, 速さ)` が舵（方角は `f.yaw` と同じ、水槽に対する角度。いまの向きとの差ではない。目当てまでの差が dx・dz なら `Math.atan2(-dz, dx)`）、`api.curl(f, dt, 曲げ, 体長)` が背骨の曲げ（頭側 `kH` と、遅れて追う尾側 `kT`。着色器には `aB` で渡り `spine` が体を巻く）。`f.fwd` は前進の速さ。`act` を自分で書くときも `f.yaw` を直接回さず、進んだ分だけ向きを変える。`flex`(背骨の柔らかさ。省略時 1.45、硬い体は .8)。足で歩く `crawl` だけはその場で向きを変えてよい。数mを超える大物は `tanks/giant.js` の `cruise` が手本（向きの変化＝速さ×曲がり÷体長だけ。尾は体半分を進む時間だけ遅れ、弧の半径は体長の約6割。水槽の幅に収まる周回路を先に決める）。
  - 上下: 先に頭が上（下）を向き、尾でこいで、向いた先へ斜めに進む。`f.y` を直接ずらさない。まっすぐ上下できるのは胸びれと浮き袋のぶん `f.lift` だけで、昇るときは体の向きより急な道になる。縦の反り `vH`・`vT` は、傾きの変わり方から `arch` が全部の魚に自動で付ける（着色器の `aB.zw`）。任意: `arch`(縦の反りの上限。既定 .42、底の魚は0) `lean`(曲がるときに内側へ傾ける量。既定1)
  - `name`・`note` は魚を押すと出る。`kinds` に入れない生きもの（イソギンチャクなど）は `k.many()` や自前の InstancedMesh で作る。
- 1 = 10cm を基本にするが、大きな生きものの水槽では縮尺を変えてよい（画面に見える幅は横長で約9、縦長スマホで約2.2〜2.7）。**縦長スマホでも主役が収まり、見て分かる大きさ**にする。

## 守ること
- **重さ**: `python tools/shot.py out.png --tank KEY --size 560x1200 --dpr 2.6 --q 5 --time` の `ms` が 7 以下、`js` は 2 以下が目安。三角形は 35 万以下。描画命令（calls）は 70 以下。毎コマの `new` は避ける。
- GLSL: 向きが逆の `smoothstep` と、0 以下の `pow`・`sqrt`・`normalize(0)` は使わない（`sm(a,b,x)` は逆向きでも使える）。低い精度で 0 になる小さな数（1e-9 など）で割らない。`Shell`・`Tank` の値を書き換えない。繰り返しの回数は定数。
- 乱数は `k.rnd`（種が固定）。`Math.random` は使わない（同じ絵で比べられなくなるため）。
- 開くたびに `build` が呼ばれる。モジュールの外に状態を残さない（入れ替えて戻っても同じに始まること）。scene に足した物の片づけは stage がする。自前の描画先やタイマーは `close()` で片づける。
- 透けるものは `transparent`・`depthWrite:false`・`renderOrder`（背景5、魚7、光の筋8、泡10）に気をつける。
- コードは手本と同じ書き方（詰めた書き方、日本語の短い注釈は「なぜ」だけ）。25KB くらいまで。

## 確かめ方（必ず絵を見る）
`tools/shot.py` は決まった時刻まで進めて撮る。`--sec 秒`、`--js "Ginga.feed(0);Ginga.seek(3)"`、`--crop 左,上,幅,高さ`（割合）で拡大。魚の位置は `Ginga.info().all`。
1. 横長 1280x720、縦長 420x900、左右の端（`Ginga.pan(±9);Ginga.seek(2)`）、夜、餌の3秒後、触った 0.4 秒後（`Ginga.tap(0,0);Ginga.seek(.4)`）
2. 主役の生きものを `--crop` で大きく見て、実物と比べて直す。**最低3回は直しを回す**
3. `bad` が 0、出力に CONSOLE や ERROR が出ない、重さが範囲内
