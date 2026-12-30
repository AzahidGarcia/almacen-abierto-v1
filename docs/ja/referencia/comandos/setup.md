# 基本設定：倉庫、品目、設定

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/setup.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：19 · クエリ：9

## コマンド

### `item_class.create`

品目の分類を作成します。別の分類の下に置くこともできます（階層）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item_class.create` | いいえ | いいえ | はい、手順17：品目の分類 | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `name` | テキスト (1～200文字) | はい |
| `parentCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item_class.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 分類「…」が見つかりません。

### `item.archive`

在庫のない品目をアーカイブします。一度に多数の場合は承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.archive` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `skus` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最小 1, 最大 20000) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.archive
Content-Type: application/json

{
  "input": {
    "skus": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 在庫のある品目があります：…。
- `invalid` (422): レベルのコードを指定してください。
- `invalid` (422): 品目・倉庫の場合は倉庫も指定してください。
- `not_found` (404): 分類「…」が見つかりません。
- `not_found` (404): ファミリー「…」が見つかりません。
- `not_found` (404): ロケーションの種類「…」が見つかりません。
- `invalid` (422): ゾーンまたはロケーションの場合は倉庫も指定してください。

### `item.create`

管理項目（ロット、シリアル、期限）、単位、バーコード付きで品目を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.create` | いいえ | いいえ | はい、手順40：品目 | core |

| 項目 | 種類 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |  |
| `description` | テキスト (1～200文字) | はい |  |  |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |  |
| `itemClassCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |  |
| `baseUom` | テキスト (1～10文字) | いいえ | `"PZA"` |  |
| `lotControlled` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `serialControlled` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `expiryControlled` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `weightKg` | 数値 (> 0) | いいえ |  |  |
| `lengthCm` | 数値 (> 0) | いいえ |  |  |
| `widthCm` | 数値 (> 0) | いいえ |  |  |
| `heightCm` | 数値 (> 0) | いいえ |  |  |
| `temperatureClass` | 次のいずれか：`ambient`, `refrigerated`, `frozen` | いいえ | `"ambient"` |  |
| `hazardClass` | テキスト (パターン `^[0-9A-Za-z.]{1,10}$`) | いいえ |  |  |
| `controlled` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `catchWeight` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `barcodes` | テキストのリスト または テキスト | いいえ |  |  |
| `uoms` | オブジェクトのリストのリスト | いいえ | `[]` |  |
| `uoms[].uom` | テキスト (1文字以上) | はい |  |  |
| `uoms[].factor` | 数値 (> 0) | はい |  |  |
| `uoms[].barcode` | テキスト | いいえ |  |  |
| `uoms[].level` | 次のいずれか：`piece`, `inner`, `case`, `pallet`, `other` | いいえ |  |  |
| `uoms[].lengthCm` | 数値 (> 0) | いいえ |  |  |
| `uoms[].widthCm` | 数値 (> 0) | いいえ |  |  |
| `uoms[].heightCm` | 数値 (> 0) | いいえ |  |  |
| `uoms[].weightKg` | 数値 (> 0) | いいえ |  |  |
| `attributes` | オブジェクト | いいえ | `{}` |  |
| `customFields` | オブジェクト | いいえ |  | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.create
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "description": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 期限を管理するには、品目をロット管理にもする必要があります。
- `invalid` (422): 可変重量の品目には、単位あたりの公称重量（weightKg）が必要です。
- `not_found` (404): 分類「…」が見つかりません。

### `item.update`

品目の説明、クラス、重量、寸法、温度、危険物クラス、規制医薬品、重量変動、属性を変更します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | 説明 |
|---|---|---|---|
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |
| `description` | テキスト (1～200文字) | いいえ |  |
| `itemClassCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) または 空（null） | いいえ |  |
| `weightKg` | 数値 (> 0) または 空（null） | いいえ |  |
| `lengthCm` | 数値 (> 0) または 空（null） | いいえ |  |
| `widthCm` | 数値 (> 0) または 空（null） | いいえ |  |
| `heightCm` | 数値 (> 0) または 空（null） | いいえ |  |
| `temperatureClass` | 次のいずれか：`ambient`, `refrigerated`, `frozen` | いいえ |  |
| `hazardClass` | テキスト (パターン `^[0-9A-Za-z.]{1,10}$`) または 空（null） | いいえ |  |
| `controlled` | はい・いいえ | いいえ |  |
| `catchWeight` | はい・いいえ | いいえ |  |
| `attributes` | オブジェクト | いいえ |  |
| `customFields` | オブジェクト | いいえ | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 可変重量の品目には、単位あたりの公称重量（weightKg）が必要です。
- `not_found` (404): 分類「…」が見つかりません。

### `location_type.create`

ロケーションの種類を作成します（例：セレクティブラック、床置き、冷蔵）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location_type.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `name` | テキスト (1～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/location_type.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `location.archive`

空のロケーションをアーカイブします。一度に多数の場合は承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.archive` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `codes` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最小 1, 最大 20000) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 在庫のあるロケーションがあります：…。

### `location.create`

階層（通路、ラック、段、位置）、物理的な種類、寸法、容量、制約付きでロケーションを作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.create` | いいえ | いいえ | はい、手順30：ロケーション | core |

| 項目 | 種類 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |  |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |  |
| `role` | 次のいずれか：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | いいえ | `"storage"` |  |
| `locationTypeCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |  |
| `pickSequence` | 整数 | いいえ | `0` |  |
| `maxUnits` | 数値 (> 0) | いいえ |  |  |
| `allowMixedItems` | はい・いいえ | いいえ | `true` |  |
| `allowMixedLots` | はい・いいえ | いいえ | `true` |  |
| `aisle` | テキスト (1～20文字) | いいえ |  |  |
| `bay` | テキスト (1～20文字) | いいえ |  |  |
| `level` | テキスト (1～20文字) | いいえ |  |  |
| `position` | テキスト (1～20文字) | いいえ |  |  |
| `kind` | 次のいずれか：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | いいえ |  |  |
| `putawaySequence` | 整数 | いいえ |  |  |
| `heightCm` | 数値 (> 0) | いいえ |  |  |
| `widthCm` | 数値 (> 0) | いいえ |  |  |
| `depthCm` | 数値 (> 0) | いいえ |  |  |
| `maxVolumeM3` | 数値 (> 0) | いいえ |  |  |
| `maxWeightKg` | 数値 (> 0) | いいえ |  |  |
| `capacityUom` | テキスト (1～10文字) | いいえ |  |  |
| `capacityUomQty` | 数値 (> 0) | いいえ |  |  |
| `temperatureClass` | 次のいずれか：`ambient`, `refrigerated`, `frozen` | いいえ |  |  |
| `controlled` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `hazmatApproved` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `allowMixedOwners` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `allowMixedExpiry` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |  |
| `floorHeightCm` | 数値 (≥ 0, ≤ 5000) | いいえ |  |  |
| `attributes` | オブジェクト | いいえ | `{}` |  |
| `customFields` | オブジェクト | いいえ |  | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロケーションの種類「…」が見つかりません。

### `location.generate`

範囲（通路×ラック×段×位置）で連続してロケーションを作成します。名前のマスクを設定でき、蛇行の巡回順も選べ、属性はすべて共通です。既存のものは飛ばします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.generate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `role` | 次のいずれか：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | いいえ | `"storage"` |
| `aisles` | テキスト (パターン `^[A-Za-z0-9]+$`)のリスト (最小 1, 最大 100) | はい |  |
| `racks` | 整数 (≥ 1, ≤ 200) | はい |  |
| `levels` | 整数 (≥ 1, ≤ 20) | はい |  |
| `positions` | 整数 (≥ 1, ≤ 50) | はい |  |
| `rackStart` | 整数 (≥ 0, ≤ 9999) | いいえ | `1` |
| `positionStart` | 整数 (≥ 0, ≤ 999) | いいえ | `1` |
| `separator` | テキスト (1文字以内) | いいえ | `"-"` |
| `mask` | テキスト (80文字以内) | いいえ |  |
| `pickPath` | 次のいずれか：`same_direction`, `serpentine` | いいえ | `"same_direction"` |
| `sequenceStart` | 整数 (≥ 0) | いいえ | `1` |
| `maxUnits` | 数値 (> 0) | いいえ |  |
| `allowMixedItems` | はい・いいえ | いいえ |  |
| `allowMixedLots` | はい・いいえ | いいえ |  |
| `kind` | 次のいずれか：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | いいえ |  |
| `putawaySequence` | 整数 | いいえ |  |
| `heightCm` | 数値 (> 0) | いいえ |  |
| `widthCm` | 数値 (> 0) | いいえ |  |
| `depthCm` | 数値 (> 0) | いいえ |  |
| `maxVolumeM3` | 数値 (> 0) | いいえ |  |
| `maxWeightKg` | 数値 (> 0) | いいえ |  |
| `capacityUom` | テキスト (1～10文字) | いいえ |  |
| `capacityUomQty` | 数値 (> 0) | いいえ |  |
| `temperatureClass` | 次のいずれか：`ambient`, `refrigerated`, `frozen` | いいえ |  |
| `controlled` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |
| `hazmatApproved` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |
| `allowMixedOwners` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |
| `allowMixedExpiry` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |  |
| `floorHeightCm` | 数値 (≥ 0, ≤ 5000) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisles": [
      "texto"
    ],
    "racks": 1,
    "levels": 1,
    "positions": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ロケーションが…件になります。1回の操作の上限は20,000件です。

### `location.update`

ロケーションの属性を変更します：役割、順番、階層、物理的な種類、寸法、容量、温度、混載。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | 説明 |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `role` | 次のいずれか：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | いいえ |  |
| `pickSequence` | 整数 | いいえ |  |
| `aisle` | テキスト (1～20文字) または 空（null） | いいえ |  |
| `bay` | テキスト (1～20文字) または 空（null） | いいえ |  |
| `level` | テキスト (1～20文字) または 空（null） | いいえ |  |
| `position` | テキスト (1～20文字) または 空（null） | いいえ |  |
| `kind` | 次のいずれか：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | いいえ |  |
| `putawaySequence` | 整数 | いいえ |  |
| `maxUnits` | 数値 (> 0) または 空（null） | いいえ |  |
| `heightCm` | 数値 (> 0) または 空（null） | いいえ |  |
| `widthCm` | 数値 (> 0) または 空（null） | いいえ |  |
| `depthCm` | 数値 (> 0) または 空（null） | いいえ |  |
| `maxVolumeM3` | 数値 (> 0) または 空（null） | いいえ |  |
| `maxWeightKg` | 数値 (> 0) または 空（null） | いいえ |  |
| `capacityUom` | テキスト (1～10文字) または 空（null） | いいえ |  |
| `capacityUomQty` | 数値 (> 0) または 空（null） | いいえ |  |
| `temperatureClass` | 次のいずれか：`ambient`, `refrigerated`, `frozen` | いいえ |  |
| `controlled` | はい・いいえ | いいえ |  |
| `hazmatApproved` | はい・いいえ | いいえ |  |
| `allowMixedItems` | はい・いいえ | いいえ |  |
| `allowMixedLots` | はい・いいえ | いいえ |  |
| `allowMixedOwners` | はい・いいえ | いいえ |  |
| `allowMixedExpiry` | はい・いいえ | いいえ |  |
| `floorHeightCm` | 数値 (≥ 0, ≤ 5000) または 空（null） | いいえ |  |
| `customFields` | オブジェクト | いいえ | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `owner.archive`

在庫のない荷主をアーカイブします。常に承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `owner.archive` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/owner.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 荷主にはまだ在庫が…単位あります。

### `owner.create`

在庫の荷主（3PLの顧客、または自社）を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `owner.create` | いいえ | いいえ | はい、手順15：在庫の荷主 | core |

| 項目 | 種類 | 必須 | 説明 |
|---|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `name` | テキスト (1～200文字) | はい |  |
| `customFields` | オブジェクト | いいえ | Campos personalizados de dueño de inventario: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/owner.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `partner.create`

仕入先、顧客、運送会社を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `partner.create` | いいえ | いいえ | はい、手順16：仕入先、顧客、運送会社 | core |

| 項目 | 種類 | 必須 | デフォルト | 説明 |
|---|---|---|---|---|
| `kind` | 次のいずれか：`supplier`, `customer`, `carrier` | はい |  |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |  |
| `name` | テキスト (1～200文字) | はい |  |  |
| `contact` | オブジェクト | いいえ | `{}` |  |
| `customFields` | オブジェクト | いいえ |  | Campos personalizados de proveedor, cliente o transportista: { "codigo": valor }. Se definen en Campos personalizados. |

最小の例（必須項目のみ）：

```http
POST /api/commands/partner.create
Content-Type: application/json

{
  "input": {
    "kind": "supplier",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `setting.clear`

あるレベルの設定を外し、上位レベルから再び引き継ぐようにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `setting.clear` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `key` | テキスト | はい |
| `scopeKind` | 次のいずれか：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | はい |
| `scopeCode` | テキスト | いいえ |
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/setting.clear
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `setting.revert`

設定を履歴上の変更前の値に戻します。戻した操作も監査ログに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `setting.set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `key` | テキスト | はい |
| `scopeKind` | 次のいずれか：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | はい |
| `scopeCode` | テキスト | いいえ |
| `warehouseCode` | テキスト | いいえ |
| `auditId` | 整数 (> 0) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/setting.revert
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "auditId": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): この設定の履歴にその変更が見つかりません。

### `setting.set`

レベル（組織、倉庫、ゾーン、ロケーション、クラス、品目、荷主）ごとに設定を決めます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `setting.set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `key` | テキスト | はい |
| `scopeKind` | 次のいずれか：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | はい |
| `scopeCode` | テキスト | いいえ |
| `warehouseCode` | テキスト | いいえ |
| `value` | 任意 | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/setting.set
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "value": null
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 「…」は…レベルでは設定できません。
- `invalid` (422): 「…」の値が不正です：…

### `warehouse.archive`

空の倉庫をアーカイブします。常に別の人の承認が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `warehouse.archive` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/warehouse.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 倉庫にまだ…単位あります。アーカイブする前に空にしてください。
- `conflict` (409): 倉庫に未完了の作業が…件あります。

### `warehouse.create`

倉庫を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `warehouse.create` | いいえ | いいえ | はい、手順10：倉庫 | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `name` | テキスト (1～200文字) | はい |  |
| `timezone` | テキスト | いいえ | `"America/Mexico_City"` |
| `address` | オブジェクト | いいえ | `{}` |

最小の例（必須項目のみ）：

```http
POST /api/commands/warehouse.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 不明なタイムゾーンです：…

### `warehouse.update`

倉庫の名前、タイムゾーン、住所を変更します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `warehouse.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `name` | テキスト (1～200文字) | いいえ |
| `timezone` | テキスト | いいえ |
| `address` | オブジェクト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/warehouse.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `zone.create`

倉庫内にゾーンを作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `zone.create` | いいえ | いいえ | はい、手順20：ゾーン | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `name` | テキスト (1～200文字) | はい |  |
| `kind` | 次のいずれか：`storage`, `pick`, `bulk`, `dock`, `staging`, `returns`, `quarantine`, `cold`, `controlled` | いいえ | `"storage"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/zone.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

## 照会（閲覧のみ）

### `view.item_classes`

品目の分類と、その上位の分類。

閲覧のみ。権限：`view.item_classes`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.item_classes
Content-Type: application/json

{
  "input": {}
}
```

### `view.items`

品目のカタログ。

閲覧のみ。権限：`view.items`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `search` | テキスト | いいえ |  |
| `ownerCode` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 1000) | いいえ | `200` |
| `offset` | 整数 | いいえ | `0` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.items
Content-Type: application/json

{
  "input": {}
}
```

### `view.locations`

倉庫のロケーションと、その使用状況、属性、ブロック。

閲覧のみ。権限：`view.locations`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `zoneCode` | テキスト | いいえ |  |
| `aisle` | テキスト | いいえ |  |
| `search` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 1000) | いいえ | `200` |
| `offset` | 整数 | いいえ | `0` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.locations
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.owners`

在庫の荷主。

閲覧のみ。権限：`view.owners`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.owners
Content-Type: application/json

{
  "input": {}
}
```

### `view.partners`

仕入先、顧客、運送会社。

閲覧のみ。権限：`view.partners`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `kind` | 次のいずれか：`supplier`, `customer`, `carrier` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.partners
Content-Type: application/json

{
  "input": {}
}
```

### `view.setting_history`

レベルごとの設定の変更履歴：誰が、いつ、変更前と変更後の値。

閲覧のみ。権限：`view.settings`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `key` | テキスト | はい |
| `scopeKind` | 次のいずれか：`org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | はい |
| `scopeCode` | テキスト | いいえ |
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.setting_history
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `view.settings`

使える設定を一覧にし、指定した状況での決定値と、その値のレベルを示します。

閲覧のみ。権限：`view.settings`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |
| `sku` | テキスト | いいえ |
| `locationCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.settings
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouses`

使える倉庫。

閲覧のみ。権限：`view.warehouses`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `includeArchived` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.warehouses
Content-Type: application/json

{
  "input": {}
}
```

### `view.zones`

倉庫のゾーン。

閲覧のみ。権限：`view.zones`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.zones
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
