# 返品とRTV

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/returns.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：14 · クエリ：5

## コマンド

### `disposal.create`

破損、隔離、保留の在庫を廃棄します。常に別の人の承認が必要で、証拠（方法、立会人、番号）を残します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `disposal.create` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `qty` | 数値 (> 0) | はい |
| `status` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold` | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～300文字) | はい |
| `evidence` | オブジェクト | はい |
| `evidence.method` | テキスト (3～100文字) | はい |
| `evidence.witness` | テキスト (3～100文字) | はい |
| `evidence.reference` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/disposal.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "status": "available",
    "reason": "Nota de ejemplo",
    "evidence": {
      "method": "texto",
      "witness": "texto",
      "reference": "texto"
    }
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 仕入先への返品指示が見つかりません。

### `rma.cancel`

まだ何も受け取っていないRMAをキャンセルします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `rmaId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.cancel
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): RMA …はすでに…です。
- `conflict` (409): このRMAの商品はすでに受け取っています：キャンセルではなく完了してください。

### `rma.close`

未着の商品があってもRMAを完了します。未検品の品物がある場合は完了できません。返金用の結果を出力します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.close` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `rmaId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.close
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): RMA …はすでに…です。
- `conflict` (409): RMA …に未検品の品が…点残っています：完了する前に検品してください。

### `rma.create`

元のオーダーに対して顧客返品（RMA）を承認します：品目、数量、理由。返品期限を過ぎている場合は承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.create` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `rmaNumber` | テキスト (1～64文字) | いいえ |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `orderNumber` | テキスト (1～64文字) | いいえ |
| `customerCode` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～300文字) | はい |
| `lines` | オブジェクトのリストのリスト (最小 1, 最大 500) | はい |
| `lines[].sku` | テキスト (1～64文字) | はい |
| `lines[].qty` | 数値 (> 0) | はい |
| `lines[].reasonCode` | テキスト (40文字以内) | いいえ |
| `lines[].serial` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo",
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

- `invalid` (422): 元のオーダーを指定してください。この倉庫では出荷済みのオーダーの返品しか承認しません。
- `conflict` (409): オーダー…は…です。返品できるのは出荷済みの分だけです。
- `not_found` (404): 顧客「…」が見つかりません。
- `invalid` (422): …：シリアル管理品は1明細で1点を認めます。
- `invalid` (422): …は出荷オーダー…に含まれていません。
- `invalid` (422): オーダー…で承認できる…は…だけです（出荷数…）。
- `invalid` (422): シリアル…はオーダー…で出荷されていません。

### `rma.extend`

期限切れ、または期限が近いRMAの有効期限を延長します（誰がなぜ延長したかが監査ログに残ります）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.extend` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `rmaId` | テキスト (形式 uuid) | はい |
| `validUntil` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.extend
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "validUntil": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): RMA …はすでに…です。

### `rma.inspect`

返品された品物の行き先を決めます：再棚入れして利用可に、手直し（流通加工の作業を作成）、仕入先へ返品、廃棄（証拠と別の人の承認が必要）、隔離のまま。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.inspect` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `receiptLineId` | テキスト (形式 uuid) | いいえ |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `rmaNumber` | テキスト (1～64文字) | いいえ |
| `sku` | テキスト (1～64文字) | いいえ |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `qty` | 数値 (> 0) | はい |
| `disposition` | 次のいずれか：`restock`, `recondition`, `rtv`, `destroy`, `quarantine` | はい |
| `reason` | テキスト (300文字以内) | いいえ |
| `toLocationCode` | テキスト (1～64文字) | いいえ |
| `instructions` | テキスト (500文字以内) | いいえ |
| `evidence` | オブジェクト | いいえ |
| `evidence.method` | テキスト (3～100文字) | はい |
| `evidence.witness` | テキスト (3～100文字) | はい |
| `evidence.reference` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.inspect
Content-Type: application/json

{
  "input": {
    "qty": 1,
    "disposition": "restock"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その明細で検品が残っている品は…点だけです。
- `conflict` (409): RMA …はキャンセル済みです。
- `conflict` (409): 品物が破損した状態で届きました。利用可に戻せません。手直し、仕入先への返品、廃棄のいずれかにしてください。
- `conflict` (409): このロットは期限切れです。利用可に戻せません。仕入先へ返品するか廃棄してください。
- `conflict` (409): この倉庫から出荷されていないシリアルです。調査が終わるまで隔離します。
- `conflict` (409): このロットは保留中です。解除されるまで利用可に戻せません。
- `conflict` (409): この品目は開封済みの状態では再棚入れしません（倉庫の設定）。手直しするか廃棄してください。
- `invalid` (422): 廃棄するには証拠が必要です：方法、立会人、調書番号または写真。
- `invalid` (422): 廃棄の理由を指定してください。
- `not_found` (404): 返品明細が見つかりません。
- `invalid` (422): 返品の明細、または倉庫、RMA、品目を指定してください。
- `not_found` (404): RMA …に、検品待ちの…が見つかりません。

### `rma.receive_close`

返品の受け取りを完了します（商品や検品が残っている場合、RMAは開いたままです）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.receive_close` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `returnReceiptId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.receive_close
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): その返品の受け取りはすでに完了しています。

### `rma.receive_line`

RMAに対して返品の品または数量を受け取ります。品目、数量、シリアル、期限をチェックし、検品するまで隔離にします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.receive_line` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `returnReceiptId` | テキスト (形式 uuid) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |
| `serial` | テキスト (1～64文字) | いいえ |  |
| `condition` | 次のいずれか：`good`, `opened`, `damaged` | いいえ | `"good"` |
| `note` | テキスト (300文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.receive_line
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): その返品の受け取りはすでに完了しています。
- `invalid` (422): …はロット管理対象です：返品された品のロットを入力してください。
- `invalid` (422): …はシリアル管理対象です：返品された品のシリアルをスキャンしてください。
- `invalid` (422): シリアル番号付きは、1点ずつ受け取ります。
- `invalid` (422): …はRMA …で認められていません。分けておき、RMAの修正を依頼してください。
- `invalid` (422): RMA …で承認済みの…は残り…ですが、…を受け取ろうとしています。承認分だけを受け取り、残りは分けてください。
- `invalid` (422): シリアル…はRMA …で承認されたものではありません。
- `conflict` (409): …。受け取りません：分けておいて報告してください。

### `rma.receive_open`

RMAをスキャンして、返品台または返品バースで返品の受け取りを開始します。RMAなしは倉庫が許可している場合だけです。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rma.receive_open` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `rmaNumber` | テキスト (1～64文字) | いいえ |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `orderNumber` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～300文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rma.receive_open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は返品、入庫、隔離のロケーションではありません。
- `conflict` (409): この返品にはRMAがなく、この倉庫は承認のない返品を受け付けません。RMAの作成を依頼するか、受け取りを拒否してください。

### `rtv.cancel`

仕入先への返品をキャンセルします。すでにピッキングした分は、同じ状態のまま指定したロケーションに戻します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rtv.cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `rtvId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |
| `returnToLocationCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rtv.cancel
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 返品…はすでに…です。
- `invalid` (422): この返品の一部はすでにピッキング済みです：戻す先のロケーションを指定してください。

### `rtv.create`

仕入先への返品指示を、返すもの付きで作成します（既定では隔離、破損、保留の在庫から取ります）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rtv.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `supplierCode` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `rtvNumber` | テキスト (1～64文字) | いいえ |
| `vendorAuth` | テキスト (64文字以内) | いいえ |
| `reason` | テキスト (3～300文字) | はい |
| `lines` | オブジェクトのリストのリスト (最小 1, 最大 500) | はい |
| `lines[].sku` | テキスト (1～64文字) | はい |
| `lines[].qty` | 数値 (> 0) | はい |
| `lines[].lotCode` | テキスト (1～64文字) | いいえ |
| `lines[].serial` | テキスト (1～64文字) | いいえ |
| `lines[].fromStatuses` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`のリスト (最小 1) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rtv.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "supplierCode": "CODIGO-1",
    "reason": "Nota de ejemplo",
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

- `not_found` (404): 仕入先「…」が見つかりません。

### `rtv.pick`

仕入先へ返品するものを、そのロケーション（隔離、破損、保留）から出荷台へピッキングします。状態はそのまま保ち、利用可の在庫とは決して混ぜません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rtv.pick` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `rtvId` | テキスト (形式 uuid) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `stagingLocationCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rtv.pick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "stagingLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 返品…は…です。
- `invalid` (422): …は出荷準備または出荷のロケーションではありません。
- `invalid` (422): …は返品…で未処理ではありません。
- `invalid` (422): スキャンしたロットまたはシリアルは、返品…のものではありません。
- `invalid` (422): この返品で残っている…は…だけです。
- `conflict` (409): …には、返品できる…の…が…ありません。

### `rtv.ship`

仕入先への返品を出荷します。ピッキングした分を倉庫から出し、購買がクレジットノートを請求できるよう「rtv.shipped」を発行します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rtv.ship` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `rtvId` | テキスト (形式 uuid) | はい |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `trackingNumber` | テキスト (100文字以内) | いいえ |  |
| `allowPartial` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/rtv.ship
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 返品…はすでに…です。
- `conflict` (409): 返品…にピッキング済みのものはありません。
- `conflict` (409): 返品…はそろっていません。仕入先が了承している場合は「一部出荷」を使ってください。
- `not_found` (404): 運送会社「…」が見つかりません。

### `rtv.unpick`

誤った仕入先返品（RTV）のピッキングを修正します。出荷台にあるものを、同じ状態のままロケーションに戻します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rtv.unpick` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `rtvId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rtv.unpick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 返品…はすでに…です。
- `invalid` (422): 出荷台にあるその品目のピッキング済みは…点しかありません。

## 照会（閲覧のみ）

### `view.disposals`

在庫の廃棄。証拠と承認付き。

閲覧のみ。権限：`view.disposals`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.disposals
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.return_pending`

検品待ちの返品と、そのフラグ（期限切れ、破損、不明なシリアル）。

閲覧のみ。権限：`view.return_pending`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.return_pending
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rma`

RMAの詳細：承認した明細、受け取った分、検品、結果。

閲覧のみ。権限：`view.rma`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `rmaId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rma
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): RMAが見つかりません。

### `view.rmas`

顧客返品（RMA）と、その受け取りと検品の進み具合。

閲覧のみ。権限：`view.rmas`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 2000) | いいえ | `300` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rmas
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rtvs`

仕入先への返品指示とその進捗。

閲覧のみ。権限：`view.rtvs`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `status` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rtvs
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
