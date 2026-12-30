# 画面とRFハンディ

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/ui.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：0 · クエリ：3

## 照会（閲覧のみ）

### `view.rf_scan`

ハンディでスキャンしたばかりの品目についてわかること：ロット、期限、シリアル、可変重量、温度を管理するか、（receiptIdがあれば）ASNでその品目の入庫があといくつ残っているか。該当しない手順を聞かないために使います。

閲覧のみ。権限：`view.lookup`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | はい |
| `code` | テキスト (1～120文字) | はい |
| `receiptId` | テキスト (形式 uuid) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rf_scan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.rf_speed`

この倉庫で有効なハンディターミナルの省略設定（自動でスキップされる手順）。

閲覧のみ。権限：`me.view`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rf_speed
Content-Type: application/json

{
  "input": {}
}
```

### `view.theme`

現在のテーマと、あればテーマのパッケージ（変数とCSS）を「paquete」に。

閲覧のみ。権限：`me.view`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.theme
Content-Type: application/json

{
  "input": {}
}
```
