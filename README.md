# Stew of Stars

<p>
  <a href="https://nostalgic.llll-ll.com"><img src="https://api.nostalgic.llll-ll.com/visit?action=increment&id=github-0e29f6aa&format=image&theme=github" alt="Visitors" align="middle"></a>
  <a href="https://nostalgic.llll-ll.com/yokoso"><img src="https://api.nostalgic.llll-ll.com/yokoso?action=get&id=github-0e29f6aa&format=image" alt="Welcome" align="middle"></a>
</p>

四柱推命（八字命学）をベースにした占いWebサイト。生年月日から命式を算出し、シチュー鍋に煮込まれるようなアニメーションで表示します。

## デモ

https://stew.llll-ll.com

## 使い方

1. 生年月日を入力
2. 五行シンボルが鍋に落ちて煮込まれるアニメーション
3. 命式（年柱・月柱・日柱・時柱）と五行バランスを表示
4. 結果をSNSでシェア可能

## 開発

```bash
npm install
npm run dev      # 開発サーバー起動 (http://localhost:3000)
npm run build    # 本番ビルド
npm run lint     # Lint実行
```

## フッター（訪問カウンタ・バージョン）

ページ最下部（通常の文書フローの最後、`src/components/SiteFooter.astro`）に、左に訪問数（`N views`）、右に `vYYYY-MM-DD` を控えめ（opacity .6・12px・tabular-nums）に表示します。mise と同じ作りです。

- 訪問カウンタ: Nostalgic Counter（ID `stew-afbebb5a`）。ページ読込ごとに `https://api.nostalgic.llll-ll.com/visit?action=increment&id=stew-afbebb5a&format=text` を呼ぶ。取得失敗・非数字なら表示しない（`src/lib/visit-counter.ts`）。
- バージョン: ビルド日（日本時間 UTC+9）。ビルド時に自動生成され、手動更新は不要。同日の複数ビルドは同じ表記。
- CSP / `_headers` は未使用のため connect-src の設定は不要（導入する場合は `https://api.nostalgic.llll-ll.com` を許可すること）。

## 技術スタック

- Next.js 15 (App Router)
- React 19
- TypeScript 5
- Tailwind CSS 3

## 注意事項

この四柱推命は**簡易版**です：
- 立春（2月4日頃）を考慮
- 節入り時刻の厳密な計算は未対応
- 出生地の経度による真太陽時調整は未対応

正確な命式は専門の占い師にご相談ください。

## ドキュメント

- [デザイン](DESIGN.md)

## コントリビューション

バグ報告と、バグを修正するプルリクエストを歓迎します。プルリクエストを送ることで、kako-jun がその内容を利用・改変・再配布することに同意したものとします。

## 作者

kako-jun

- https://llll-ll.com
- https://github.com/kako-jun

## ライセンス

Copyright (c) 2025 kako-jun. All rights reserved.（無断での利用・複製・再配布はできません） [LICENSE](LICENSE)

第三者の素材（コード・フォント・画像・データ）には、それぞれのライセンスが適用されます。 以前に別のライセンスで公開した版は、そのライセンスのまま利用できます。
