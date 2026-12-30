# 入庫：入荷予定と受け入れ

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/inbound.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：14 · クエリ：7

## コマンド

### `asn.cancel`

まだ入庫が始まっていない入荷予定の伝票をキャンセルします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `asn.cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `asnId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/asn.cancel
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ASNが見つかりません。
- `conflict` (409): ASNは…です。キャンセルできるのは未処理の場合だけです。

### `asn.close_short`

商品が不足していても伝票を完了します（仕入先からはもう届きません）。不足をそれぞれ記録し、イベントで通知します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `asn.close_short` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `asnId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/asn.close_short
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 伝票が見つかりません。
- `conflict` (409): …はすでに…です。
- `conflict` (409): 入庫…はまだ開いています。不足のまま伝票を完了する前に、入庫を完了してください。

### `asn.create`

入荷予定のものを登録します：仕入先からの入荷予定（ASN）、またはASNのない発注書（docKind purchase_order）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `asn.create` | いいえ | いいえ | はい、手順60：入荷予定（ASN） | core |

| 項目 | 種類 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |  |
| `asnNumber` | テキスト (1～64文字) | はい |  |  |
| `docKind` | 次のいずれか：`asn`, `purchase_order` | いいえ | `"asn"` |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |  |
| `supplierCode` | テキスト (1～64文字) | いいえ |  |  |
| `expectedAt` | テキスト (形式 date-time) | いいえ |  |  |
| `reference` | テキスト (200文字以内) | いいえ |  |  |
| `lines` | オブジェクトのリストのリスト (最小 1, 最大 5000) | はい |  |  |
| `lines[].lineNo` | 整数 (> 0) | いいえ |  |  |
| `lines[].sku` | テキスト (1～64文字) | はい |  |  |
| `lines[].qty` | 数値 (> 0) | はい |  |  |
| `lines[].lotCode` | テキスト (1～64文字) | いいえ |  |  |
| `lines[].expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |  |
| `lines[].lpnCode` | テキスト (1～64文字) | いいえ |  |  |
| `customFields` | オブジェクト | いいえ |  | Campos personalizados de aviso de llegada (asn) u orden de compra: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/asn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "asnNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `asn.expect_transfer`

別の倉庫から来る在庫移管を、ここで入庫するために登録します。在庫移管のプロセスが出荷時に呼び出します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `asn.expect_transfer` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `transferNumber` | テキスト (1～64文字) | はい |
| `sourceWarehouseCode` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `expectedAt` | テキスト (形式 date-time) | いいえ |
| `lines` | オブジェクトのリストのリスト (最小 1, 最大 5000) | はい |
| `lines[].lineNo` | 整数 (> 0) | いいえ |
| `lines[].sku` | テキスト (1～64文字) | はい |
| `lines[].qty` | 数値 (> 0) | はい |
| `lines[].lotCode` | テキスト (1～64文字) | いいえ |
| `lines[].expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `lines[].lpnCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/asn.expect_transfer
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "transferNumber": "texto",
    "sourceWarehouseCode": "CODIGO-1",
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

- `invalid` (422): 在庫移管の移動元と移動先の倉庫が同じです。

### `receipt.close`

入庫を完了し、伝票との差異を報告します。すべて届いていれば伝票を完了し、不足があれば次の納品を待つか、不足のまま完了するため（asn.close_short）伝票は開いたままになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.close` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.close
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 入庫はすでに…です。

### `receipt.correct_line`

誤って入庫した明細（数量、品目、ロット、期限、シリアル）を修正します。受け取った分を取り消し、指定があれば正しい内容で入庫します。人為的ミスとして監査ログに残り、何も削除しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.receive_line` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptLineId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5～500文字) | はい |
| `replacement` | オブジェクト | いいえ |
| `replacement.sku` | テキスト (1～64文字) | いいえ |
| `replacement.qty` | 数値 (> 0) | いいえ |
| `replacement.uom` | テキスト (1～10文字) | いいえ |
| `replacement.lotCode` | テキスト (1～64文字) | いいえ |
| `replacement.expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `replacement.serial` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.correct_line
Content-Type: application/json

{
  "input": {
    "receiptLineId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 入庫明細が見つかりません。
- `conflict` (409): その明細はすでに取り消し済みか修正済みです。
- `conflict` (409): 入庫は取り消されています。
- `conflict` (409): その明細はすでに棚入れされています（全部または一部）。入庫を修正する前に、商品をバースに戻すか、movement.correct で棚入れを修正してください。
- `conflict` (409): その明細は品質管理がすでに判定しています。品質管理の在庫移動記録に対して movement.correct で修正してください。

### `receipt.open`

バースで入庫を開始します。ASN、発注書、在庫移管、またはブラインドで受け付けます。予約（遅れ、早着、予約なし）を確認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.open` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | 説明 |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `dockLocationCode` | テキスト (1～64文字) | はい |  |
| `asnNumber` | テキスト (1～64文字) | いいえ |  |
| `poNumber` | テキスト (1～64文字) | いいえ |  |
| `transferNumber` | テキスト (1～64文字) | いいえ |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `note` | テキスト (500文字以内) | いいえ |  |
| `customFields` | オブジェクト | いいえ | Campos personalizados de recepción: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ロケーション…は入庫用ではありません。
- `invalid` (422): … …は別の倉庫のものです。
- `conflict` (409): … …は…です。

### `receipt.receive_line`

バースでスキャンしたもの（バラ、ケース、LPN付きパレット）を入庫し、棚入れ作業を作成します。ロット、期限、残存期限、温度、シリアル、破損、伝票の要求をチェックし、疑わしいものは承認を求めるか保留にします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.receive_line` | 求めることがある | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `uom` | テキスト (1～10文字) | いいえ |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `lpnCode` | テキスト (1～64文字) | いいえ |
| `temperatureC` | 数値 (≥ -80, ≤ 80) | いいえ |
| `actualWeightKg` | 数値 (> 0) | いいえ |
| `keyed` | はい・いいえ | いいえ |
| `keyedReason` | テキスト (200文字以内) | いいえ |
| `damagedQty` | 数値 (≥ 0) | いいえ |
| `damageReason` | テキスト (60文字以内) | いいえ |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.receive_line
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `receipt.receive_lpn`

伝票の予定どおりの満載パレット（LPN/SSCC）を1回のスキャンで入庫します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.receive_line` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `temperatureC` | 数値 (≥ -80, ≤ 80) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.receive_lpn
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lpnCode": "LPN000001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ブラインド入庫ではパレットの中身がわかりません：1点ずつ入庫してください。
- `not_found` (404): …にパレット…が見つかりません。1点ずつ入庫してください。
- `invalid` (422): パレットにシリアル管理の品目があります。シリアルを1つずつスキャンしてください。
- `conflict` (409): パレット…はすでに入庫済みです。

### `receipt.receive_unknown`

マスターに未登録のものを入庫します：保留ロケーションに保留状態で置き、調査を開始します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.receive_line` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |
| `scannedCode` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `description` | テキスト (3～300文字) | はい |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.receive_unknown
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "scannedCode": "CODIGO-1",
    "qty": 1,
    "description": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 入庫…は…です。

### `receipt.refuse`

バースで受け取り拒否する商品を記録します（在庫には入りません）：期限切れ、破損、温度範囲外、注文外...

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.receive_line` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | いいえ |
| `scannedCode` | テキスト (1～64文字) | いいえ |
| `qty` | 数値 (> 0) | はい |
| `uom` | テキスト (1～10文字) | いいえ |
| `reason` | 次のいずれか：`damaged`, `expired`, `short_shelf_life`, `temperature`, `not_ordered`, `wrong_item`, `other` | はい |
| `note` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.refuse
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "damaged"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 入庫…は…です。
- `invalid` (422): SKUか、ラベルに書いてあることを指定してください。

### `receipt.resolve_discrepancy`

入庫の差異を、対応内容（仕入先へのクレーム、ラベルの貼り直しなど）とともに対応済みにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.resolve_discrepancy` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `discrepancyId` | テキスト (形式 uuid) | はい |
| `resolution` | テキスト (3～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.resolve_discrepancy
Content-Type: application/json

{
  "input": {
    "discrepancyId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 差異が見つかりません。
- `invalid` (422): 未登録品は receipt.resolve_unknown で完了します（特定または返品）。
- `conflict` (409): その差異はすでに対応済みです。

### `receipt.resolve_unknown`

未登録の品目の調査を終えます。品目を特定して（登録済みのもの）棚入れに回すか、仕入先に返品します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.resolve_unknown` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `investigationId` | テキスト (形式 uuid) | はい |
| `action` | 次のいずれか：`identify`, `return_to_vendor` | はい |
| `sku` | テキスト (1～64文字) | いいえ |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `resolution` | テキスト (3～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.resolve_unknown
Content-Type: application/json

{
  "input": {
    "investigationId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "action": "identify",
    "resolution": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 調査が見つかりません。
- `invalid` (422): その差異は未登録の品目ではありません。receipt.resolve_discrepancy を使ってください。
- `conflict` (409): 調査はすでに終了しています。
- `conflict` (409): 入庫は取り消されました。
- `invalid` (422): 登録済みのSKUを指定してください。

### `receipt.void`

誤って入力した入庫を取り消します。受け取った分を戻し（まだバースにある場合）、棚入れをキャンセルします。承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `receipt.void` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/receipt.void
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 入庫はすでに取り消されています。
- `conflict` (409): 入庫したものの一部はすでに棚入れ済みです。取り消す前に、それらの移動を修正してください。

## 照会（閲覧のみ）

### `view.asn`

入荷予定の伝票の詳細。

閲覧のみ。権限：`view.asn`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `asnId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.asn
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ASNが見つかりません。

### `view.asns`

入荷予定の伝票（ASN、発注書、在庫移管）と入庫の進み具合。

閲覧のみ。権限：`view.asns`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `status` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.asns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.putaway_suggestion`

品目を棚入れするロケーションを提案し、その理由を説明します。

閲覧のみ。権限：`view.putaway_suggestion`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `lotCode` | テキスト | いいえ |  |
| `qty` | 数値 (> 0) | はい |  |
| `status` | 次のいずれか：`available`, `quarantine` | いいえ | `"available"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.putaway_suggestion
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `view.receipt`

明細、検査、棚入れ作業付きの入庫の詳細。

閲覧のみ。権限：`view.receipt`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.receipt
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 入庫が見つかりません。

### `view.receipt_discrepancies`

入庫時の差異と調査（不足、過剰、拒否、未登録、破損、到着）。

閲覧のみ。権限：`view.receipt_discrepancies`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | 次のいずれか：`open`, `resolved`, `all` | いいえ | `"open"` |
| `kind` | テキスト | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.receipt_discrepancies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receipts`

倉庫の入庫。

閲覧のみ。権限：`view.receipts`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `status` | 次のいずれか：`open`, `closed`, `void` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.receipts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receiving_board`

入庫監督者のダッシュボード：処理中の入庫、未完了の伝票、差異、検査、棚入れ。

閲覧のみ。権限：`view.receiving_board`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.receiving_board
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
