# 出荷：出荷オーダーとウェーブ

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/outbound.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：14 · クエリ：4

## コマンド

### `label.print`

登録済みのプリンターで箱のラベルを印刷します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `label.print` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |
| `printerCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/label.print
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "printerCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 箱が見つかりません。
- `invalid` (422): ラベルが無効です：…
- `not_found` (404): プリンター「…」が見つかりません。

### `order.allocate`

設定した方式に従って、出荷オーダーに在庫を引き当てます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.allocate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.allocate
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.cancel`

出荷前のオーダーをキャンセルします。引当と作業を解除し、ピッキング済みの分は再棚入れ作業で元のロケーションに戻します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.cancel
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): オーダーはすでに…です。

### `order.create`

出荷オーダーを登録します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.create` | いいえ | いいえ | はい、手順70：出荷オーダー | core |

| 項目 | 種類 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |  |
| `orderNumber` | テキスト (1～64文字) | はい |  |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |  |
| `customerCode` | テキスト (1～64文字) | いいえ |  |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |  |
| `shipTo` | オブジェクト | いいえ | `{}` |  |
| `shipTo.name` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.contact` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.phone` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.street` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.city` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.state` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.postalCode` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.country` | テキスト (200文字以内) | いいえ |  |  |
| `shipTo.reference` | テキスト (200文字以内) | いいえ |  |  |
| `priority` | 整数 (≥ 1, ≤ 99) | いいえ | `50` |  |
| `requestedShipDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |  |
| `lines` | オブジェクトのリストのリスト (最小 1, 最大 5000) | はい |  |  |
| `lines[].lineNo` | 整数 (> 0) | いいえ |  |  |
| `lines[].sku` | テキスト (1～64文字) | はい |  |  |
| `lines[].qty` | 数値 (> 0) | はい |  |  |
| `lines[].lotCode` | テキスト (1～64文字) | いいえ |  |  |
| `lines[].customFields` | オブジェクト | いいえ |  | Campos personalizados de línea de pedido: { "codigo": valor }. Se definen en Campos personalizados. |
| `customFields` | オブジェクト | いいえ |  | Campos personalizados de pedido de salida: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "orderNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `pack.add`

スキャンしたものを箱に入れます。そのオーダーの品目で、ピッキング済みかをチェックします。1点ずつの梱包では、1スキャンが1点です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.add` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | いいえ | `1` |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `serial` | テキスト (1～64文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.add
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 箱が見つかりません。
- `conflict` (409): 箱はすでに閉じています。
- `invalid` (422): 1点ずつの梱包：数量は入力せず、1点ずつスキャンしてください。

### `pack.close`

箱を閉じます。重量を入力すると、設定した許容差で想定重量（品目＋箱）と比較します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.close` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |
| `weightKg` | 数値 (> 0) | いいえ |
| `heightCm` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.close
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 箱が見つかりません。
- `conflict` (409): 箱…は開いていません。
- `invalid` (422): 箱は空です。

### `pack.open`

オーダーを梱包するための箱またはパレットを開きます。箱は同じオーダーのパレットの上に載せられます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.open` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |  |
| `containerCode` | テキスト (1～64文字) | いいえ |  |
| `kind` | 次のいずれか：`box`, `pallet` | いいえ | `"box"` |
| `cartonTypeCode` | テキスト (1～64文字) | いいえ |  |
| `parentContainerCode` | テキスト (1～64文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.open
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 先に出荷オーダーをピッキングする必要があります。
- `not_found` (404): 箱の種類「…」が見つかりません。
- `invalid` (422): パレットの上にパレットは載せられません。

### `pick.confirm`

ロケーションと品目をスキャンしてピッキングを確定し、出荷準備ゾーンへ移します。戦略に合えば別のロットも、許容範囲内なら過剰ピッキングも受け付けます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.confirm` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `rotationOverrideReason` | テキスト (5～300文字) | いいえ |
| `actualWeightKg` | 数値 (> 0) | いいえ |
| `containerCode` | テキスト (1～64文字) | いいえ |
| `confirmOverPick` | はい・いいえ | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `pick.short`

ピッキングの欠品を報告します：ある分を取り、残りを解放し、ロケーションの棚卸を依頼し、別のロケーションを探し、もうなければ欠品時の対応を適用します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.short` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `foundQty` | 数値 (≥ 0) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3文字以上) | はい |
| `actualWeightKg` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業はピッキングではありません。
- `invalid` (422): 別のロケーションをスキャンしました。欠品は作業で指定されたロケーションで報告してください。

### `printer.register`

ネットワークのラベルプリンター（ZPL、ポート9100）を登録します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `printer.register` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `code` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (1文字以上) | はい |  |
| `host` | テキスト (パターン `^[A-Za-z0-9.-]+$`) | はい |  |
| `port` | 整数 (≥ 1, ≤ 65535) | いいえ | `9100` |

最小の例（必須項目のみ）：

```http
POST /api/commands/printer.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "host": "texto"
  }
}
```

### `return.receive`

顧客からの返品を受け取り、行き先を決めます：再棚入れ、隔離、破損。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `return.receive` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `disposition` | 次のいずれか：`restock`, `quarantine`, `damaged` | はい |
| `reason` | テキスト (3文字以上) | はい |
| `orderNumber` | テキスト (1～64文字) | いいえ |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/return.receive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "disposition": "restock",
    "reason": "Nota de ejemplo"
  }
}
```

### `shipment.ship`

ピッキング済みのオーダーを出荷します。在庫を倉庫から出し、イベントで通知します（例：EDI 945）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `shipment.ship` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `orderIds` | テキスト (形式 uuid)のリスト (最小 1, 最大 500) | はい |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `trackingNumber` | テキスト (100文字以内) | いいえ |  |
| `allowPartial` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/shipment.ship
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 運送会社「…」が見つかりません。
- `invalid` (422): 1つの出荷に含めるオーダーは、すべて同じ倉庫のものでなければなりません。
- `conflict` (409): オーダー…は…です。出荷するピッキング済みのものがありません。
- `conflict` (409): オーダー…はそろっていません。合意済みであれば「一部出荷」を使ってください。
- `conflict` (409): オーダー…には未梱包の商品か開いた箱があります。

### `wave.plan`

未処理のオーダーを条件またはウェーブのテンプレートでまとめ、ウェーブにします。事前に結果を見るには wave.preview を使ってください。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `wave.plan` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `templateCode` | テキスト (1～64文字) | いいえ |
| `stagingLocationCode` | テキスト (1～64文字) | いいえ |
| `pickMethod` | 次のいずれか：`discrete`, `batch`, `zone`, `zone_pass`, `cluster` | いいえ |
| `orderNumbers` | テキスト (1～64文字)のリスト | いいえ |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `customerCode` | テキスト (1～64文字) | いいえ |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `shipBy` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |
| `maxOrders` | 整数 (≥ 1, ≤ 5000) | いいえ |
| `maxPriority` | 整数 (≥ 1, ≤ 99) | いいえ |
| `cutoffTime` | テキスト (パターン `^\d{2}:\d{2}$`) | いいえ |
| `clusterSize` | 整数 (≥ 1, ≤ 50) | いいえ |
| `replenishFirst` | はい・いいえ | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/wave.plan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ウェーブのテンプレート「…」が見つかりません。
- `invalid` (422): 出荷準備ロケーションか、ウェーブのテンプレートを指定してください。
- `invalid` (422): …は出荷準備または出荷のロケーションではありません。
- `invalid` (422): その条件に合うオーダーはありません。

### `wave.release`

ウェーブをリリースします。在庫を引き当て、巡回順にピッキング作業を作成します。ウェーブで事前補充が必要な場合は、先に補充作業を作成し、それが終わるのを待ちます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `wave.release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `waveId` | テキスト (形式 uuid) | はい |  |
| `ignoreReplenishment` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/wave.release
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ウェーブが見つかりません。
- `conflict` (409): ウェーブは…です。
- `conflict` (409): ウェーブは補充作業…件を待っています。終わらせるか、補充を待たずにリリースしてください。
- `invalid` (422): その作業はピッキングではありません。
- `invalid` (422): 別のロケーション（…）をスキャンしました。作業で指定された…へ行ってください。
- `invalid` (422): 作業の品目ではありません：…をスキャンしましたが、作業の品目は…です。
- `conflict` (409): コンテナ…はもう開いていません。
- `invalid` (422): この作業でピッキングが残っているのは…だけです。
- `invalid` (422): ピッキングが残っているのは…だけで、ピッキング超過の許容は…です：超過分をロケーションに戻してください。
- `invalid` (422): …入力しましたが、残りは…だけです。本当に多く取った場合は、過剰ピッキングを確定してください。
- `invalid` (422): 作業で指定されたシリアル…をスキャンしてください。

## 照会（閲覧のみ）

### `view.label`

箱のZPLラベル（Zebraプリンター）、またはブラウザーからPDFで印刷するためのデータ。

閲覧のみ。権限：`view.label`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.label
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 箱が見つかりません。

### `view.order`

明細、引当、箱付きのオーダーの詳細。

閲覧のみ。権限：`view.order`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.order
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 出荷オーダーが見つかりません。

### `view.orders`

出荷オーダーとその進捗。

閲覧のみ。権限：`view.orders`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | テキスト | いいえ |  |
| `search` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 2000) | いいえ | `300` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.waves`

ピッキングのウェーブと進捗。

閲覧のみ。権限：`view.waves`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.waves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
