# 棚入れ

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/inbound-putaway.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：5 · クエリ：1

## コマンド

### `putaway.confirm`

行き先のロケーションをスキャンして棚入れを確定します。提案と違う場合は理由を求め、使える場所か確認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `putaway.confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | いいえ |
| `overrideReason` | テキスト (3文字以上) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/putaway.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

### `putaway.confirm_lpn`

パレット1枚（LPN）を1回のスキャンで棚入れします。その棚入れ作業をすべて同じロケーションにまとめます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `putaway.confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `overrideReason` | テキスト (3文字以上) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/putaway.confirm_lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): パレット…が見つかりません。
- `conflict` (409): パレット…に未完了の棚入れはありません。

### `putaway.pause`

棚入れ作業を途中で中断します（シフト終了、機器の故障）。残りは別の人が引き継げます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `putaway.confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/putaway.pause
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業は棚入れではありません。

### `putaway.report_full`

提案されたロケーションが満杯、使用中、または破損していることをオペレーターが知らせます。別の場所を提案し、記録に残します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `putaway.confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `reason` | 次のいずれか：`full`, `occupied`, `blocked`, `damaged`, `other` | はい |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/putaway.report_full
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "full"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業は棚入れではありません。

### `receipt.release_putaway`

監督者が棚入れのプレビューを確認し、必要なら行き先を変えてから、作業できるよう指示します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.release_putaway` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |  |
| `changes` | オブジェクトのリストのリスト (最大 500) | いいえ | `[]` |
| `changes[].taskId` | テキスト (形式 uuid) | はい |  |
| `changes[].toLocationCode` | テキスト (1～64文字) | はい |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.release_putaway
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 入庫が見つかりません。
- `not_found` (404): この入庫にその棚入れ作業が見つかりません。
- `invalid` (422): …の種類は…です。この商品に使えるのは：…。

## 照会（閲覧のみ）

### `view.putaway_preview`

棚入れのプレビュー：入庫（または入庫前の伝票）の各品がどこに行くかと、その理由。

閲覧のみ。権限：`view.putaway_preview`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | いいえ |
| `asnId` | テキスト (形式 uuid) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.putaway_preview
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 入庫または伝票を指定してください。
