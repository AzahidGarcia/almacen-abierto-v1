# 在庫

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/inventory.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：6 · クエリ：3

## コマンド

### `inventory.adjust`

実際の現物の差（ロス、破損、発見）に合わせて在庫を調整します。理由はカタログから選べます（カテゴリーと承認の要否はカタログに従います）。入力ミスには movement.correct を使ってください。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.adjust` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core → plugin |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `delta` | 数値 | はい |  |
| `category` | 次のいずれか：`shrinkage`, `damage`, `found`, `human_error` | いいえ |  |
| `reasonCode` | テキスト (2～40文字) | はい |  |
| `note` | テキスト (500文字以内) | いいえ |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |
| `serial` | テキスト (1～64文字) | いいえ |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `status` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`, `inspection` | いいえ | `"available"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.adjust
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "delta": 1,
    "reasonCode": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ロスは在庫を減らします：負の数を使ってください。
- `invalid` (422): 発見は在庫を増やします：正の数を使ってください。

### `inventory.change_status`

在庫の状態をその場で変更します（利用可、隔離、破損、保留、検査中）。理由が必要です。利用可に戻すのは、ブロックした人とは別の人が行います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.change_status` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `from` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`, `inspection` | はい |
| `to` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`, `inspection` | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3文字以上) | はい |
| `reasonCode` | テキスト (2～40文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.change_status
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "from": "available",
    "to": "available",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 移動元と移動先の状態が同じです。
- `forbidden` (403): この在庫を…にしたのはあなたです：解除は別の人が行う必要があります。

### `inventory.move`

同じ倉庫内で、在庫をあるロケーションから別のロケーションへ移動します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.move` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `fromLocationCode` | テキスト (1～64文字) | はい |  |
| `toLocationCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `serial` | テキスト (1～64文字) | いいえ |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `status` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`, `inspection` | いいえ | `"available"` |
| `note` | テキスト (500文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 移動元と行き先が同じロケーションです。

### `lot.hold`

ロットを保留にします（例：衛生上の回収）：出荷オーダーに引き当てられなくなります。ロット単位の保留です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lot.hold` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `sku` | テキスト (1～64文字) | はい |  |
| `lotCode` | テキスト (1～64文字) | はい |  |
| `reason` | テキスト (5文字以上) | はい |  |
| `reasonCode` | テキスト (2～40文字) | いいえ | `"RETIRO"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/lot.hold
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

### `lot.release`

保留中のロット（有効な保留すべて）を解除します。保留にした人とは別の人が解除します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lot.release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字) | はい |
| `lotCode` | テキスト (1～64文字) | はい |
| `note` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/lot.release
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "note": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロット「…」が見つかりません。

### `movement.correct`

入力ミスを修正します。元の在庫移動記録を取り消し、指定があれば正しいものを記録します。不足ではなく人為的ミスとして報告します。修正期間外や、しきい値を超える場合は承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `movement.correct` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `movementId` | 整数 (> 0) | はい |
| `reason` | テキスト (5文字以上) | はい |
| `replacement` | オブジェクト | いいえ |
| `replacement.qty` | 数値 (> 0) | いいえ |
| `replacement.sku` | テキスト (1～64文字) | いいえ |
| `replacement.lotCode` | テキスト (1～64文字) | いいえ |
| `replacement.expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `replacement.toLocationCode` | テキスト (1～64文字) | いいえ |
| `replacement.fromLocationCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/movement.correct
Content-Type: application/json

{
  "input": {
    "movementId": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その移動はすでに訂正の記録です。元の移動を訂正してください。
- `conflict` (409): 在庫移動記録…はすでに修正済みです。

## 照会（閲覧のみ）

### `view.inventory`

フィルター付きの在庫残高。

閲覧のみ。権限：`view.inventory`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `sku` | テキスト | いいえ |  |
| `locationCode` | テキスト | いいえ |  |
| `lotCode` | テキスト | いいえ |  |
| `status` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`, `inspection` | いいえ |  |
| `ownerCode` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 5000) | いいえ | `500` |
| `offset` | 整数 | いいえ | `0` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.inventory
Content-Type: application/json

{
  "input": {}
}
```

### `view.lookup`

スキャンしたコードが何か（ロケーション、品目、ロット、LPN）を返します。

閲覧のみ。権限：`view.lookup`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `code` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.lookup
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.movements`

在庫移動記録の台帳（訂正は元の記録に結び付けて表示）。

閲覧のみ。権限：`view.movements`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `sku` | テキスト | いいえ |  |
| `category` | テキスト | いいえ |  |
| `type` | テキスト | いいえ |  |
| `referenceId` | テキスト (形式 uuid) | いいえ |  |
| `movementId` | 整数 | いいえ |  |
| `limit` | 整数 (≤ 2000) | いいえ | `200` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.movements
Content-Type: application/json

{
  "input": {}
}
```
