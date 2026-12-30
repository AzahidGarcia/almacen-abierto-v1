# 入庫時の品質管理

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/inbound-quality.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：2 · クエリ：1

## コマンド

### `receipt.inspection_decide`

保留中の在庫に対する品質判定：合格、不合格、一部合格。不合格分は破損、または仕入先への返品になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.inspection_decide` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `inspectionId` | テキスト (形式 uuid) | いいえ |
| `inspectionNumber` | テキスト (32文字以内) | いいえ |
| `result` | 次のいずれか：`approved`, `rejected`, `partial` | はい |
| `acceptedQty` | 数値 (≥ 0) | いいえ |
| `rejectedQty` | 数値 (≥ 0) | いいえ |
| `disposition` | 次のいずれか：`damaged`, `return_to_vendor` | いいえ |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.inspection_decide
Content-Type: application/json

{
  "input": {
    "result": "approved"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 検査…はすでに判定済みです（…）。
- `invalid` (422): 一部合格の判定では、合格＋不合格が…になる必要があり、どちらもゼロにはできません。
- `invalid` (422): 不合格分の扱いを指定してください：破損、または仕入先へ返品。
- `invalid` (422): 不合格の理由をメモに書いてください。

### `receipt.return_to_vendor`

品質検査で不合格になったものを、仕入先へ返品するため倉庫から出します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.return_to_vendor` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `inspectionId` | テキスト (形式 uuid) | いいえ |
| `inspectionNumber` | テキスト (32文字以内) | いいえ |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.return_to_vendor
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 検査…には仕入先へ返品するものがありません。
- `conflict` (409): 不合格分はすでに返品済みです。

## 照会（閲覧のみ）

### `view.inspections`

入庫時の品質検査。

閲覧のみ。権限：`view.inspections`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト | はい |  |
| `status` | 次のいずれか：`pending`, `approved`, `rejected`, `partial`, `cancelled`, `all` | いいえ | `"pending"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.inspections
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
