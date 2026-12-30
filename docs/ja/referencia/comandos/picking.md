# ピッキング

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/picking.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：12 · クエリ：3

## コマンド

### `order.customer_policy_set`

顧客が受け入れる条件を決めます：過剰ピッキングの割合、欠品時の対応、代替品を受けるかどうか。空欄＝全体の設定を使います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.customer_policy_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `customerCode` | テキスト (1～64文字) | はい |
| `acceptOverShipPct` | 数値 (≥ 0, ≤ 100) または 空（null） | いいえ |
| `shortageAction` | 次のいずれか：`ship_partial`, `backorder`, `cancel_line` または 空（null） | いいえ |
| `allowSubstitution` | はい・いいえ または 空（null） | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.customer_policy_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 顧客「…」が見つかりません。

### `order.release`

ウェーブなしの連続リリース：未処理のオーダーを優先度順に取り、在庫を引き当て、すぐにピッキング作業を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `stagingLocationCode` | テキスト (1～64文字) | はい |  |
| `orderNumbers` | テキスト (1～64文字)のリスト | いいえ |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `maxOrders` | 整数 (≥ 1, ≤ 500) | いいえ | `20` |
| `pickMethod` | 次のいずれか：`discrete`, `batch`, `zone` | いいえ | `"discrete"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は出荷準備または出荷のロケーションではありません。
- `invalid` (422): リリースするオーダーはありません。

### `order.resolve_shortage`

在庫が足りなかったオーダーの明細を解決します：もう一度引当を試し、それでも足りない分には決めた対応（一部出荷、バックオーダー、明細のキャンセル）を適用します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.resolve_shortage` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |  |
| `action` | 次のいずれか：`ship_partial`, `backorder`, `cancel_line` | いいえ |  |
| `reason` | テキスト (3～200文字) | いいえ | `"Faltante de inventario"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.resolve_shortage
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.substitute_set`

品目に使える代替品を登録（またはアーカイブ）します。特定の顧客だけに限定することもできます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.substitute_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `sku` | テキスト (1～64文字) | はい |  |
| `substituteSku` | テキスト (1～64文字) | はい |  |
| `customerCode` | テキスト (1～64文字) | いいえ |  |
| `ratio` | 数値 (> 0) | いいえ | `1` |
| `priority` | 整数 (≥ 1, ≤ 99) | いいえ | `1` |
| `archive` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/order.substitute_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "substituteSku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 品目を自分自身の代替品にすることはできません。
- `not_found` (404): 顧客「…」が見つかりません。

### `pick.damaged`

ロケーションの品目が破損：破損状態にし（品質管理が判断できるよう同じ場所のまま）、その分の引当を解除して別の在庫から引き当て直します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.damaged` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `damagedQty` | 数値 (> 0) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.damaged
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "damagedQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 作業のロケーションで破損を報告します（…）。
- `invalid` (422): 作業の品目ではありません。

### `pick.from_alternate`

引当と違うロケーションからピッキングします（理由が必要）：引当をそのロケーションに移し、ピッキングを確定します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.from_alternate` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `reason` | テキスト (3～200文字) | はい |
| `containerCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.from_alternate
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): そこは引き当てたロケーションです。通常のピッキングを使ってください。
- `invalid` (422): 作業の品目ではありません。
- `invalid` (422): この作業でピッキングが残っているのは…だけです。

### `pick.location_empty`

ピッキング担当者が着いたらロケーションが空：そのロケーションの棚卸を作成し、この作業とそこを指していたほかの作業を別のロケーションから引き当て直し、在庫がなければ欠品時の対応を適用します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.location_empty` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `reason` | テキスト (3～200文字) | いいえ | `"Ubicación vacía al surtir"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.location_empty
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 空であることを確定するのは作業のロケーション（…）で、ほかの場所ではありません。

### `pick.substitute`

元の品目が欠品しているとき、荷主と顧客が許可していれば、登録済みの代替品をピッキングします。元の品目は明細上で充当済みになり、代替品は関連付けた新しい明細に入ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.substitute` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `reason` | テキスト (3～200文字) | はい |
| `containerCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.substitute
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): それは元の品目です。通常のピッキングを使ってください。
- `invalid` (422): この作業は複数のオーダーをまとめています。単一オーダーの作業から代替してください。
- `invalid` (422): …はこの品目の許可された代替品として登録されていません。
- `invalid` (422): 代替品は同じ荷主の在庫でなければなりません。
- `invalid` (422): 代替品…で…をまかなえます。残りは…だけです。
- `not_found` (404): 代替品のロット…が見つかりません。
- `conflict` (409): ロット…は保留中です。
- `invalid` (422): 代替品はロット管理しています。ロットをスキャンしてください。
- `conflict` (409): …に空いている…が…ありません。
- `conflict` (409): …の在庫を、別のオーダーがたった今引き当てました。

### `pick.undo`

ピッキングを取り消します（ピッキング担当のミス）。出荷準備にある数量を、監査される逆の在庫移動記録で元のロケーションに戻し、作業は未完了に戻ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.undo` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `qty` | 数値 (> 0) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pick.undo
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業はピッキングではありません。
- `forbidden` (403): その作業はほかの人がピッキングしました。監督者に取り消しを依頼してください。
- `invalid` (422): この作業でピッキングしたのは…だけです。
- `conflict` (409): オーダーは出荷済みです。返品として登録してください。
- `conflict` (409): その数量はすでに梱包済みです。先に箱から出して（開梱）から、ピッキングを取り消してください。
- `conflict` (409): 戻した在庫を再び引き当てできませんでした。
- `conflict` (409): 取り消せるのは…だけです：残りはもう出荷準備にありません。

### `wave.cancel`

ウェーブをキャンセルまたは解体します。引当を解除し、未完了の作業をキャンセルし、ピッキング済みの分は再棚入れ作業で戻し、オーダーを別のウェーブに使えるようにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `wave.cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `waveId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/wave.cancel
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ウェーブが見つかりません。
- `conflict` (409): ウェーブはすでにキャンセルされています。

### `wave.preview`

リリース前のウェーブのプレビュー：オーダー、明細、数量、欠品の見込み、ゾーン別の作業。計画とリリースをシミュレーションしてすべて元に戻すので、何も変わりません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `wave.preview` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `waveId` | テキスト (形式 uuid) | いいえ |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `templateCode` | テキスト (1～64文字) | いいえ |
| `stagingLocationCode` | テキスト (1～64文字) | いいえ |
| `pickMethod` | 次のいずれか：`discrete`, `batch`, `zone`, `zone_pass`, `cluster` | いいえ |
| `orderNumbers` | テキスト (1～64文字)のリスト | いいえ |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `customerCode` | テキスト (1～64文字) | いいえ |
| `carrierCode` | テキスト (1～64文字) | いいえ |
| `maxOrders` | 整数 (≥ 1, ≤ 5000) | いいえ |
| `maxPriority` | 整数 (≥ 1, ≤ 99) | いいえ |
| `cutoffTime` | テキスト (パターン `^\d{2}:\d{2}$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/wave.preview
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ウェーブが見つかりません。
- `invalid` (422): ウェーブまたは倉庫を指定してください。
- `conflict` (409): ウェーブは…です。プレビューは計画中のウェーブ用です。

### `wave.template_set`

ウェーブのテンプレートを作成または更新します：保存した条件（荷主、顧客、運送会社、優先度、日数、締め時刻）、方式、出荷準備ロケーション。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `wave.template_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `code` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (1～80文字) | はい |  |
| `pickMethod` | 次のいずれか：`discrete`, `batch`, `zone`, `zone_pass`, `cluster` | いいえ | `"discrete"` |
| `stagingLocationCode` | テキスト (1～64文字) | はい |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `customerCode` | テキスト (1～64文字) | いいえ |  |
| `carrierCode` | テキスト (1～64文字) | いいえ |  |
| `maxOrders` | 整数 (≥ 1, ≤ 5000) | いいえ | `100` |
| `maxPriority` | 整数 (≥ 1, ≤ 99) | いいえ |  |
| `shipWithinDays` | 整数 (≥ 0, ≤ 365) | いいえ |  |
| `cutoffTime` | テキスト (パターン `^\d{2}:\d{2}$`) | いいえ |  |
| `clusterSize` | 整数 (≥ 1, ≤ 50) | いいえ | `6` |
| `replenishFirst` | はい・いいえ | いいえ | `false` |
| `archive` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/wave.template_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は出荷準備または出荷のロケーションではありません。

## 照会（閲覧のみ）

### `view.substitutes`

品目（と顧客）ごとに許可された代替品。

閲覧のみ。権限：`view.substitutes`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.substitutes
Content-Type: application/json

{
  "input": {}
}
```

### `view.wave_detail`

ウェーブの詳細：オーダー、欠品、ゾーン別の作業、ピッキングの例外。

閲覧のみ。権限：`view.wave_detail`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `waveId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.wave_detail
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ウェーブが見つかりません。

### `view.wave_templates`

倉庫のウェーブのテンプレート。

閲覧のみ。権限：`view.wave_templates`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.wave_templates
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
