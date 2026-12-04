# 画像内の文字を検索（OCR）— Eagle プラグイン

Eagle のライブラリー内の画像から文字を読み取り、各画像のメモに書き込むプラグインです。書き込んだあとは、Eagle の検索欄で画像内の文字を検索できます。

- 文字の読み取りには macOS の Vision を使います。画像を外部に送ることはなく、オフラインで動きます
- 日本語と英語を読み取ります（Eagle の表示言語に合わせて、中国語・韓国語なども読み取ります）
- 縦組みの文字も読み取ります（macOS 15 以降）
- 2回目からは、新しく追加した画像と、ファイルを差し替えた画像だけを読み取ります

## 動作環境

次の環境で動きます。

- macOS 13 以降（縦組みを読み取るには macOS 15 以降）
- Eagle 4.0 以降

Windows では動きません。macOS 13・14 では、横組みの文字だけを読み取ります。

## インストール

入手した形に合わせて、どちらかの方法でインストールします。

### Releases からインストールする（おすすめ）

1. [Releases](https://github.com/swwwitch/eagle-image-text-search/releases/latest) の Assets から、`.eagleplugin` ファイルをダウンロードします
2. ダウンロードしたファイルをダブルクリックするか、Eagle のウインドウにドラッグ＆ドロップします

### GitHub から入手する場合

1. このページの［Code］→［Download ZIP］でダウンロードし、ZIP を展開します（`git clone` でもかまいません）
2. 展開したフォルダーを、残しておける場所に移します（インストール後もこのフォルダーを使うため、消したり動かしたりしないでください）
3. Eagle のメニュー［プラグイン］→［開発者オプション…］→［ローカルプロジェクトをインポート］を選びます
4. フォルダーを選ぶ画面で、展開したフォルダーの中の `plugin` フォルダーを選びます
   - 選ぶのは `manifest.json` が直下にある `plugin` フォルダーです。その上のフォルダーではありません

## 使い方

### 1. プラグインを開く

Eagle のツールバーの［プラグイン］ボタンを押すか、P キーを押してプラグインの一覧を出します。一覧の［画像内の文字を検索（OCR）］をクリックすると、プラグインのウインドウが開きます。

### 2. 読み取る

1. ［新しい画像だけ］か［すべて読み直す］を選びます
   - ［新しい画像だけ］：まだ読み取っていない画像と、ファイルを差し替えた画像を読み取ります。ふだんはこちらを使います
   - ［すべて読み直す］：すべての画像を読み取り直します
2. ［読み取りを始める］を押します

- ウインドウには、進み具合と残りの時間の目安が出ます
- 1枚あたり0.1〜0.3秒ほどかかります。1万枚なら、最初の1回は30分〜1時間ほどです
- 途中で［止める］を押しても、次に始めたときは続きから読み取ります。読み取っている間は、プラグインのウインドウを閉じないでください

### 3. 検索する

Eagle の検索欄に、画像内の文字を入れて検索します。

- 読み取った文字は、右側の情報欄のメモで確かめられます
- 画像を追加したら、もう一度［新しい画像だけ］で読み取ります。追加した画像だけを読み取るので、すぐに終わります

## メモへの書き込み方

読み取った文字は、メモの「--- OCR ---」の行の下に入ります。

```
（元のメモ）

--- OCR ---
読み取った文字
```

- 元のメモはそのまま残ります
- 読み直すと、「--- OCR ---」から下だけを書き換えます
- 文字が見つからなかった画像のメモは変えません
- ［読み取った文字をメモからすべて消す］で、「--- OCR ---」から下をすべての画像のメモから消せます

## 対象の形式

JPEG・PNG・GIF・HEIC・WebP・AVIF・TIFF・BMP・PSD を読み取ります。動画・PDF・AI などは読み取りません。

## 読み取り済みの記録

文字が見つからなかった画像を毎回読み直さないように、読み取り済みの画像を次の場所に記録します。ライブラリーごとに1つのファイルです。

```
~/Library/Application Support/Eagle Image Text Search/
```

消しても問題はありません。次の読み取りで、文字のなかった画像をもう一度読み取ります。

## 開発

`plugin/` フォルダーがプラグインの本体です。

| ファイル | 役割 |
| --- | --- |
| `manifest.json` | プラグインの設定 |
| `index.html`・`css/style.css` | 画面 |
| `js/plugin.js` | 画面の操作・文言（日本語・英語） |
| `js/core.js` | 読み取りとメモへの書き込み |
| `bin/ocr` | 文字を読み取る（macOS 15 以降、縦組みも読める）。`src/ocr.swift` から `build.sh` で作る |
| `js/ocr.jxa.js` | 文字を読み取る（macOS 13・14 用、縦組みは読めない）。`osascript -l JavaScript` で動かす |
| `_locales/` | プラグイン名（日本語・英語） |

`bin/ocr` を使えないときは、`js/ocr.jxa.js` に切り替えます。macOS 15 以降の新しい Vision（`RecognizeTextRequest`）は Swift からしか呼べないため、`bin/ocr` を同梱しています。

### `bin/ocr` を作り直す

`src/ocr.swift` を変えたら、`./build.sh` を実行します。Apple シリコンと Intel の両方で動くファイルを作り、`plugin/bin/ocr` に置きます。

### 手元で試す

Eagle のメニュー［プラグイン］→［開発者オプション…］→［ローカルプロジェクトをインポート］で `plugin/` フォルダーを選びます。画面を調べるときは、`manifest.json` の `devTools` を `true` にして、プラグインのウインドウで F12 を押します（配布するときは `false` に戻す）。

### 配布ファイルを作る

Eagle のメインウインドウで P キーを押してプラグインの一覧を出し、プラグインを右クリックしてパッケージ化（Pack Plugin）を選ぶと `.eagleplugin` ファイルができます。

- 版を上げるときは、`manifest.json` の `version` を上げてから作ります
- `plugin/` フォルダーの中に保存しないでください。次にパッケージ化するとき、前の `.eagleplugin` が中に入ってしまいます。`dist/` に置きます（git には入りません）
- できたファイルは、GitHub の Releases に置きます

---

## English

An Eagle plugin that reads the text in the images of your library (OCR) and writes it to each image's notes, so you can find images by their text using Eagle's search field.

- Uses the macOS Vision framework. Works offline; no images are sent anywhere.
- Reads vertical Japanese/Chinese text on macOS 15 or later.
- After the first run, only new images and images whose files were replaced are read.
- Recognized text is added below a `--- OCR ---` line in the notes. Your own notes are kept.
- Requires macOS 13 or later and Eagle 4.0 or later. Not available on Windows.
- Supported formats: JPEG, PNG, GIF, HEIC, WebP, AVIF, TIFF, BMP, PSD.

## ライセンス

MIT License（[LICENSE](LICENSE)）
