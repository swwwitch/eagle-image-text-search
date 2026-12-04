# 画像内の文字を検索（OCR）— Eagle プラグイン

Eagle のライブラリー内の画像から文字を読み取り、各画像のメモに書き込むプラグインです。書き込んだあとは、Eagle の検索欄で画像内の文字を検索できます。

- 文字の読み取りには macOS の Vision を使います。画像を外部に送ることはなく、オフラインで動きます
- 日本語と英語を読み取ります（Eagle の表示言語に合わせて、中国語・韓国語なども読み取ります）
- 2回目からは、新しく追加した画像と、ファイルを差し替えた画像だけを読み取ります

## 動作環境

次の環境で動きます。

- macOS 13 以降
- Eagle 4.0 以降

Windows では動きません。

## インストール

配布された `.eagleplugin` ファイルをダブルクリックするか、Eagle のウインドウにドラッグ＆ドロップします。

## 使い方

1. Eagle のツールバーの［プラグイン］から［画像内の文字を検索（OCR）］を開きます
2. ［新しい画像だけ］または［すべて読み直す］を選びます
3. ［読み取りを始める］を押します

読み取りが終わったら、Eagle の検索欄に画像内の文字を入れて検索します。途中で［止める］を押しても、次に始めたときに続きから読み取ります。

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
| `js/ocr.jxa.js` | macOS の Vision で文字を読み取る（`osascript -l JavaScript` で動かす） |
| `_locales/` | プラグイン名（日本語・英語） |

### 手元で試す

Eagle のメニュー［プラグイン］→［開発者オプション…］→［ローカルプロジェクトをインポート］で `plugin/` フォルダーを選びます。画面を調べるときは、`manifest.json` の `devTools` を `true` にして、プラグインのウインドウで F12 を押します（配布するときは `false` に戻す）。

### 配布ファイルを作る

プラグインの一覧でプラグインを右クリックし、［プラグインをパッケージ化］（Pack Plugin）を選ぶと `.eagleplugin` ファイルができます。版を上げるときは、`manifest.json` の `version` を上げてから作ります。

---

## English

An Eagle plugin that reads the text in the images of your library (OCR) and writes it to each image's notes, so you can find images by their text using Eagle's search field.

- Uses the macOS Vision framework. Works offline; no images are sent anywhere.
- After the first run, only new images and images whose files were replaced are read.
- Recognized text is added below a `--- OCR ---` line in the notes. Your own notes are kept.
- Requires macOS 13 or later and Eagle 4.0 or later. Not available on Windows.
- Supported formats: JPEG, PNG, GIF, HEIC, WebP, AVIF, TIFF, BMP, PSD.

## ライセンス

MIT License（[LICENSE](LICENSE)）
