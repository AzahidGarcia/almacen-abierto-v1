# 在庫管理：保留、調整、在庫移管

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/inventory-control.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：9 · クエリ：4

## コマンド

### `inventory.consolidation_task`

集約のための移動作業を作成します（RFで補充／移動として、行き先をスキャンして確定します）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.consolidation_task` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `fromLocationCode` | テキスト (1～64文字) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `qty` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.consolidation_task
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 移動元と行き先が同じロケーションです。
- `conflict` (409): …に引当されていない…がありません。

### `inventory.hold_place`

ロット、品目、荷主、ロケーション単位で在庫を保留にします（品質、衛生上の回収、顧客との係争）。保留した在庫は、後から届いたものも含め、オーダーへの引当や補充に使いません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.hold_place` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `kind` | 次のいずれか：`lot`, `item`, `owner`, `location` | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `sku` | テキスト (1～64文字) | いいえ |
| `lotCode` | テキスト (1～64文字) | いいえ |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `locationCode` | テキスト (1～64文字) | いいえ |
| `reasonCode` | テキスト (2～40文字) | はい |
| `reason` | テキスト (5～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.hold_place
Content-Type: application/json

{
  "input": {
    "kind": "lot",
    "reasonCode": "Nota de ejemplo",
    "reason": "Nota de ejemplo"
  }
}
```

### `inventory.hold_release`

保留を解除します。保留にした人とは別の人が解除し、誰がなぜ解除したかが監査ログに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.hold_release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `holdId` | テキスト (形式 uuid) | はい |
| `note` | テキスト (5～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.hold_release
Content-Type: application/json

{
  "input": {
    "holdId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

### `inventory.lot_update`

ロットの属性（誤入力された期限や製造日）を修正します。変更前と変更後が監査ログに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.lot_update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字) | はい |
| `lotCode` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) または 空（null） | いいえ |
| `manufacturedOn` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) または 空（null） | いいえ |
| `reason` | テキスト (5～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.lot_update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 変更する属性を指定してください。
- `not_found` (404): ロット「…」が見つかりません。
- `invalid` (422): …は期限管理対象です：ロットに日付がない状態にはできません。
- `invalid` (422): 製造日を期限より後にすることはできません。

### `inventory.lpn_merge`

2つのLPNまたはパレットを統合します：1つ目の中身はすべて2つ目に（2つ目のロケーションで）移り、1つ目のラベルは取り消されます。1つ目に箱（サブLPN）が入っている場合は2つ目に移ります。そのためには同じロケーションにある必要があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.lpn_merge` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `fromLpnCode` | テキスト (1～64文字) | はい |
| `toLpnCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.lpn_merge
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLpnCode": "LPN000001",
    "toLpnCode": "LPN000001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 同じLPNです。
- `invalid` (422): …は…の中にあります：統合する前に入れ子から出してください。
- `conflict` (409): LPN …は空です。
- `conflict` (409): LPN …は空でロケーションもないため、場所がわかりません。分割を使って商品を新しいLPNに移してください。
- `conflict` (409): …は中に箱が入っていて、別のロケーションにあります：先に…を…のそばに運んでください。
- `invalid` (422): LPN …は…に入りません（…の中に…）。
- `conflict` (409): LPN …にはオーダーに引き当てた…単位があります。先にピッキングするか、引当を解除してください。

### `inventory.lpn_relabel`

LPNまたはパレットのラベル（コード）を変更します。たとえばラベルが破損したときです。中身は動きません。倉庫がSSCCを使う場合、新しいラベルは有効なSSCCでなければなりません。使用済みのラベルは再利用できません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.lpn_relabel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `newLpnCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.lpn_relabel
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "newLpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): LPN …は…です。ラベルを貼り替えられません。

### `inventory.lpn_split`

LPNを分割します：品目の数量を別のLPN（新規または既存）へ移します。移動元のLPNを指定しなければ、ロケーションのバラ在庫からLPNを作ります（パレタイズ）。確定済みのLPNは分割できません。先に開き直してください。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.lpn_split` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `fromLpnCode` | テキスト (1～64文字) | いいえ |  |
| `fromLocationCode` | テキスト (1～64文字) | いいえ |  |
| `toLpnCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `toLocationCode` | テキスト (1～64文字) | いいえ |  |
| `kind` | 次のいずれか：`pallet`, `box`, `tote`, `cage`, `container` | いいえ | `"pallet"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.lpn_split
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "toLpnCode": "LPN000001",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 同じLPNです。
- `invalid` (422): 移動元のLPNか、バラ在庫のロケーションを指定してください。
- `conflict` (409): …に…はありません。

### `inventory.owner_change`

在庫を物理的に動かさずに、ある顧客から別の顧客へ移します（例：3PLの顧客間の売買）。常に別の人の承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.owner_change` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core → plugin |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `fromOwnerCode` | テキスト (1～64文字) | はい |  |
| `toOwnerCode` | テキスト (1～64文字) | はい |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `status` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold`, `inspection` | いいえ | `"available"` |
| `reason` | テキスト (5～500文字) | はい |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.owner_change
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "fromOwnerCode": "PROPIO",
    "toOwnerCode": "PROPIO",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 荷主の変更には承認が必要です。
- `invalid` (422): 移動元と移動先の荷主が同じです。
- `invalid` (422): 荷主…のカタログに品目…がありません。先に登録してください。
- `not_found` (404): ロット「…」が見つかりません。

### `inventory.reason_set`

調整理由を登録または変更します：カテゴリー（ロス、破損、発見、人為的ミス）、方向、承認の要否。倉庫を指定しなければ組織全体に有効で、倉庫を指定するとその倉庫だけで置き換えます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.reason_set` | いいえ | いいえ | はい、手順15：在庫調整の理由 | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (パターン `^[A-Z0-9_-]{2,40}$`) | はい |  |
| `name` | テキスト (3～120文字) | はい |  |
| `category` | 次のいずれか：`shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `operational` | はい |  |
| `direction` | 次のいずれか：`in`, `out`, `both` | いいえ | `"both"` |
| `requiresApproval` | はい・いいえ | いいえ | `false` |
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `archived` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.reason_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "category": "shrinkage"
  }
}
```

## 照会（閲覧のみ）

### `view.adjust_reasons`

調整理由のカタログ（倉庫の理由が組織の理由より優先されます）。

閲覧のみ。権限：`view.adjust_reasons`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `includeArchived` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.adjust_reasons
Content-Type: application/json

{
  "input": {}
}
```

### `view.adjustments`

理由、カテゴリー、金額付きの調整と棚卸差異。誤りで取り消された調整は印が付き、差し引きの合計には入りません。

閲覧のみ。権限：`view.adjustments`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 1, ≤ 366) | いいえ | `30` |
| `category` | テキスト | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.adjustments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.consolidation`

集約を提案します：同じ品目・ロット・荷主が、在庫の少ない複数の保管ロケーションに分散しているもの。収まる場合は、少ない方から多い方へ移すことを提案します。

閲覧のみ。権限：`view.consolidation`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `zoneCode` | テキスト (1～64文字) | いいえ |  |
| `maxFillPct` | 数値 (≥ 1, ≤ 100) | いいえ | `50` |
| `limit` | 整数 (≤ 500) | いいえ | `100` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.consolidation
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.holds`

有効な保留（またはすべて）と、保留の対象、かけた人・解除した人。

閲覧のみ。権限：`view.holds`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `includeReleased` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.holds
Content-Type: application/json

{
  "input": {}
}
```
