# 在庫移管

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/transfers.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：6 · クエリ：2

## コマンド

### `inventory.transfer_cancel`

まだ発送していない在庫移管をキャンセルします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.transfer_cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `transferId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.transfer_cancel
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): キャンセルできるのは未出荷の在庫移管だけです。出荷済みなら、差異を説明して完了してください。

### `inventory.transfer_close`

在庫移管を完了します。輸送中のまま残ったものは理由を付けます：輸送中に紛失（ロスとして記録）または移動元へ返送。大きな不足は承認が必要です。過剰と破損はまとめに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.transfer_close` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `transferId` | テキスト (形式 uuid) | はい |  |
| `shortResolution` | 次のいずれか：`lost_in_transit`, `return_to_origin` | いいえ | `"lost_in_transit"` |
| `returnLocationCode` | テキスト (1～64文字) | いいえ |  |
| `note` | テキスト (5～500文字) | はい |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.transfer_close
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 在庫移管はすでに…です。
- `conflict` (409): 在庫移管はまだ発送されていません。完了ではなくキャンセルしてください。
- `invalid` (422): 届かなかった分を戻す、移動元の倉庫のロケーションを指定してください。

### `inventory.transfer_create`

組織内の2つの倉庫間で在庫移管の指示を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.transfer_create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `number` | テキスト (1～40文字) | はい |
| `fromWarehouseCode` | テキスト (1～64文字) | はい |
| `toWarehouseCode` | テキスト (1～64文字) | はい |
| `note` | テキスト (500文字以内) | いいえ |
| `lines` | オブジェクトのリストのリスト (最小 1, 最大 500) | はい |
| `lines[].sku` | テキスト (1～64文字) | はい |
| `lines[].qty` | 数値 (> 0) | はい |
| `lines[].lotCode` | テキスト (1～64文字) | いいえ |
| `lines[].ownerCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.transfer_create
Content-Type: application/json

{
  "input": {
    "number": "texto",
    "fromWarehouseCode": "CODIGO-1",
    "toWarehouseCode": "CODIGO-1",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 移動元と行き先が同じ倉庫です：移動を使ってください。
- `not_found` (404): …のロット「…」が見つかりません。
- `invalid` (422): …はロット管理対象です：明細…でロットを指定してください。

### `inventory.transfer_receipt_start`

移動先の倉庫で在庫移管の入庫を開始します（RF画面：在庫移管の番号をスキャン）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.transfer_receipt_start` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `transferNumber` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.transfer_receipt_start
Content-Type: application/json

{
  "input": {
    "transferNumber": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 在庫移管…はまだ発送されていません。
- `conflict` (409): 在庫移管…は…です。

### `inventory.transfer_receive`

在庫移管に対して行き先で入庫します：届いたものは輸送中から出て、指定したロケーションに良品または破損として入ります。送った数より多く届いた場合、超過分は過剰（発見）として入り、完了時に説明します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.transfer_receive` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `transferId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `note` | テキスト (500文字以内) | いいえ |
| `condition` | 次のいずれか：`good`, `damaged` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.transfer_receive
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 在庫移管…は…です。入庫できません。
- `conflict` (409): …は在庫移管…に含まれていません。多く届いた場合は、inventory.adjust で発見として入庫し、完了時に説明してください。
- `invalid` (422): …は複数のロットで届いています：ロットを指定してください。

### `inventory.transfer_ship`

在庫移管の明細を発送します。在庫は移動元のロケーションから出て、在庫移管の番号付きで輸送中になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.transfer_ship` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `transferId` | テキスト (形式 uuid) | はい |
| `lines` | オブジェクトのリストのリスト (最小 1) | はい |
| `lines[].lineNo` | 整数 (> 0) | はい |
| `lines[].fromLocationCode` | テキスト (1～64文字) | はい |
| `lines[].qty` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.transfer_ship
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "lineNo": 1,
        "fromLocationCode": "A-01-01-1"
      }
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 在庫移管は…です。これ以上発送できません。
- `not_found` (404): 在庫移管の明細…が見つかりません。
- `conflict` (409): …行目（…）はすでに全量発送済みです。
- `invalid` (422): …行目の指示は…で、すでに…発送しています。…は発送できません。

## 照会（閲覧のみ）

### `view.transfer`

明細ごとの在庫移管の詳細。

閲覧のみ。権限：`view.transfer`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `transferId` | テキスト (形式 uuid) | いいえ |
| `number` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.transfer
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 在庫移管が見つかりません。

### `view.transfers`

その倉庫が移動元または行き先の在庫移管と、送った数・受け取った数・輸送中の数。

閲覧のみ。権限：`view.transfers`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `status` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.transfers
Content-Type: application/json

{
  "input": {}
}
```
