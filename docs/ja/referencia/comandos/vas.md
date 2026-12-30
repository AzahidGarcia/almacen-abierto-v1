# キットと流通加工

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/vas.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：12 · クエリ：4

## コマンド

### `kit.bom_set`

キットの部品表を定義します。既存の部品表がある場合はアーカイブされ、これが新しいバージョンになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.bom_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `kitSku` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `note` | テキスト (300文字以内) | いいえ |
| `components` | オブジェクトのリストのリスト (最小 1, 最大 200) | はい |
| `components[].sku` | テキスト (1～64文字) | はい |
| `components[].qty` | 数値 (> 0) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.bom_set
Content-Type: application/json

{
  "input": {
    "kitSku": "SKU-001",
    "components": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): シリアル管理のキットにはまだ対応していません：キットのシリアル管理を外すか、部材のシリアルを入力してください。
- `invalid` (422): キットを自分自身の部材にすることはできません。
- `invalid` (422): …が2回出ています：数量を1つの明細にまとめてください。
- `invalid` (422): …はシリアル管理対象です：キットあたりの数量は整数にしてください。
- `invalid` (422): そのキットはすでに自分の部材の部材になっています。循環してしまいます。

### `kit.build`

キットを組み立てます。部品表の部材をステーションから消費し、キットを作ります。消費と作成はそれぞれ変更できない在庫移動記録になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.build` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `workOrderId` | テキスト (形式 uuid) | いいえ |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `woNumber` | テキスト (1～64文字) | いいえ |
| `qty` | 数値 (> 0) | はい |
| `kitLotCode` | テキスト (1～64文字) | いいえ |
| `kitExpiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.build
Content-Type: application/json

{
  "input": {
    "qty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): これは解体指示です。kit.unbuild を使ってください。
- `invalid` (422): キットは整数個で組み立てます。
- `invalid` (422): 指示…はキット…個分で、すでに…個組み立てています。
- `invalid` (422): キット…はロット管理しています。キットのロットを入力してください。
- `conflict` (409): 組み立てできません：…。

### `kit.order_cancel`

途中でも組み立て指示をキャンセルします。組み立て済みの分は残り、ステーションに残った部材は利用可に戻ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.order_cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `workOrderId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |
| `returnToLocationCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.order_cancel
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `kit.order_create`

ステーションで組み立て（キット）または解体（デキット）の指示を作成します。組み立てでは部材が足りるか確認し、不足を一覧にします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.order_create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `kitSku` | テキスト (1～64文字) | はい |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `qty` | 数値 (> 0) | はい |  |
| `stationLocationCode` | テキスト (1～64文字) | はい |  |
| `kind` | 次のいずれか：`kit`, `dekit` | いいえ | `"kit"` |
| `woNumber` | テキスト (1～64文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.order_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "kitSku": "SKU-001",
    "qty": 1,
    "stationLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): キットは整数個で組み立て・解体します。
- `invalid` (422): …には部品表がありません：kit.bom_set で定義してください。
- `conflict` (409): …を…組み立てるための部材が足りません：…。

### `kit.stage`

部材を組み立てステーションへ運びます。保留扱いになります（オーダーには引き当てません）。品質管理で保留中のロットは受け付けません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.stage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `workOrderId` | テキスト (形式 uuid) | いいえ |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `woNumber` | テキスト (1～64文字) | いいえ |
| `fromLocationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.stage
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 解体では部材を運びません。kit.unbuild でキットを解体してください。
- `invalid` (422): …は作業指示…の部材ではありません。
- `invalid` (422): このオーダーでは、ステーションで…があと…足りないだけです。
- `conflict` (409): …のロット…は保留中のため、キットに使えません。別のロットを取ってください。

### `kit.unbuild`

キットを解体します。ロケーションのキットを消費し、その部材をステーションで利用可として作ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.unbuild` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `workOrderId` | テキスト (形式 uuid) | いいえ |  |
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `woNumber` | テキスト (1～64文字) | いいえ |  |
| `fromLocationCode` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `kitLotCode` | テキスト (1～64文字) | いいえ |  |
| `componentLots` | オブジェクトのリストのリスト | いいえ | `[]` |
| `componentLots[].sku` | テキスト (1～64文字) | はい |  |
| `componentLots[].lotCode` | テキスト (1～64文字) | はい |  |
| `componentLots[].expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.unbuild
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "qty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): これは組み立て指示です。kit.build を使ってください。
- `invalid` (422): キットは整数個で解体します。
- `invalid` (422): 指示…はキット…個分で、すでに…個解体しています。
- `invalid` (422): …はロット管理対象です：部材のロットを指定してください。

### `kit.unstage`

ステーションの部材をロケーションに戻し、再び利用可能にします（間違った部材や余った部材の修正）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `kit.unstage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `workOrderId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `serial` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/kit.unstage
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は作業指示…の部材ではありません。
- `invalid` (422): ステーションにあるこの指示の…は…だけです。

### `vas.apply_defaults`

顧客がいつも依頼する流通加工をオーダーに追加します（設定 vas.order_defaults）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `vas.apply_defaults` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/vas.apply_defaults
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 出荷オーダーが見つかりません。
- `not_found` (404): 流通加工（VAS）の作業が見つかりません。

### `vas.instruction_add`

オーダーまたはその明細に流通加工を追加します（ラベル貼り、ラベル貼り替え、ギフト包装、簡単な組み立て）。終わるまで梱包はブロックされます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `vas.instruction_add` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |
| `lineNo` | 整数 (> 0) | いいえ |
| `kind` | 次のいずれか：`label`, `relabel`, `gift_wrap`, `light_assembly`, `recondition`, `other` | はい |
| `instructions` | テキスト (3～500文字) | はい |
| `qty` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/vas.instruction_add
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "kind": "label",
    "instructions": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 出荷オーダーが見つかりません。
- `conflict` (409): オーダー…はすでに…です。流通加工を追加できません。
- `not_found` (404): 出荷オーダー…の明細…が見つかりません。
- `invalid` (422): …行目は…点です。

### `vas.task_cancel`

流通加工の作業をキャンセルします（たとえば顧客が不要になったとき）。手直しはキャンセルできず、結果を付けて完了します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `vas.task_cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/vas.task_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 流通加工の作業はすでに完了しています。
- `conflict` (409): 手直しはキャンセルできません：品が荷主不明のまま保留にならないよう、restock または scrap として完了してください。

### `vas.task_complete`

流通加工（VAS）作業の完了分を記録します。出荷オーダーでは、ピッキング済みのものにしか流通加工はできません。手直しの場合は、良品（restock）か否か（scrap）を指定します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `vas.task_complete` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `qty` | 数値 (> 0) | いいえ |
| `note` | テキスト (300文字以内) | いいえ |
| `outcome` | 次のいずれか：`restock`, `scrap` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/vas.task_complete
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 流通加工の作業はすでに完了しています。
- `invalid` (422): この流通加工（VAS）作業で残っているのは…だけです。
- `conflict` (409): このサービス用にピッキング済みの品は…点しかありません：流通加工の前にピッキングを終えてください。
- `invalid` (422): 品物の状態を指定してください：restock（再販可）または scrap（使えない）。

### `vas.task_start`

流通加工（VAS）の作業を引き受けます：あなたに割り当てられ、作業中になります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `vas.task_start` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/vas.task_start
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 流通加工の作業はすでに完了しています。
- `conflict` (409): その流通加工の作業はほかの人が担当しています。

## 照会（閲覧のみ）

### `view.kit_boms`

キットの現在有効な部品表。

閲覧のみ。権限：`view.kit_boms`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.kit_boms
Content-Type: application/json

{
  "input": {}
}
```

### `view.vas_tasks`

流通加工（VAS）の作業と、その出荷オーダーと進捗。

閲覧のみ。権限：`view.vas_tasks`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | 次のいずれか：`active`, `open`, `in_progress`, `done`, `cancelled` | いいえ | `"active"` |
| `orderId` | テキスト (形式 uuid) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.vas_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.work_order`

組み立て指示の詳細：必要な部材、ステーションにある分、消費した分、戻した分。

閲覧のみ。権限：`view.work_order`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `workOrderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.work_order
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 作業指示が見つかりません。

### `view.work_orders`

キットの組み立て・解体指示とその進捗。

閲覧のみ。権限：`view.work_orders`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `status` | 次のいずれか：`active`, `open`, `in_progress`, `done`, `cancelled` | いいえ | `"active"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.work_orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
