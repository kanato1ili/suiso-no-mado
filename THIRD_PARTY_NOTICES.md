# ほかの人の作品

次のものは、このリポジトリの MIT License ではなく、それぞれのライセンスに従います。APK に入るもののライセンスの文は、アプリの設定画面のいちばん下の「ライセンス」でも読めます。

## three.js r128

- 場所: `android/app/vendor/three.min.js`
- 配布元: https://threejs.org/
- MIT License

```
The MIT License

Copyright © 2010-2021 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## APK に組み込まれるもの

ファイルとしては同梱していませんが、ビルドすると次の部品が APK に入ります。どちらも Apache License 2.0（https://www.apache.org/licenses/LICENSE-2.0）です。

- AndroidX（core-ktx、appcompat など）と Material Components for Android（Google）
- Kotlin 標準ライブラリ（JetBrains）

## ブラウザーで開いたときに読み込むもの

`index.html` をブラウザーで開くと、three.js を cdnjs から、書体 Zen Maru Gothic（SIL Open Font License 1.1）を Google Fonts から読み込みます。どちらも APK には入らず、アプリは通信しません（three.js は同梱のものを使います）。
