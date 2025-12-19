# Print Kids PDF Downloader

print-kids.net のPDFプリントを一括ダウンロードするChrome拡張機能

## 機能

- ページ内のPDFリンクを自動検出
- 一括ダウンロード（全件）
- 選択ダウンロード（チェックボックスで選択）
- ページタイトルに基づいたフォルダ分け
- サーバー負荷軽減のため500ms間隔でダウンロード

## インストール方法

1. このフォルダをダウンロード
2. Chromeで `chrome://extensions/` を開く
3. 右上の「デベロッパーモード」をONにする
4. 「パッケージ化されていない拡張機能を読み込む」をクリック
5. このフォルダを選択

## 使い方

1. print-kids.net のPDFがあるページを開く
   例: `https://print-kids.net/print/sansuu/sakuranbo-keisan/`
2. ページ上部にダウンロードボタンが表示される
3. 「PDFを一括ダウンロード」で全件ダウンロード
4. 「選択してダウンロード」で個別選択も可能

## 保存先

ダウンロードフォルダ内に以下の構造で保存:

```
print-kids/
  └── [ページタイトル]/
      ├── file1.pdf
      ├── file2.pdf
      └── ...
```

## ファイル構成

- `manifest.json` - 拡張機能の設定
- `content.js` - ページにUIを挿入するスクリプト
- `background.js` - ダウンロード処理を行うService Worker
- `styles.css` - UIのスタイル
