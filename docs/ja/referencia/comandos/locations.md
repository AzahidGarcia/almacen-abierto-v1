# ロケーション

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/locations.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：9 · クエリ：6

## コマンド

### `hazard.incompatibility_clear`

2つの危険物クラスの非互換を外します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `hazard.incompatibility_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `classA` | テキスト (パターン `^[0-9A-Za-z.]{1,10}$`) | はい |
| `classB` | テキスト (パターン `^[0-9A-Za-z.]{1,10}$`) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/hazard.incompatibility_clear
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): …と…の間の非互換が見つかりません。

### `hazard.incompatibility_set`

同居できない2つの危険物クラスを登録します。同じロケーション（または同じゾーン）に置けなくなります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `hazard.incompatibility_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `classA` | テキスト (パターン `^[0-9A-Za-z.]{1,10}$`) | はい |  |
| `classB` | テキスト (パターン `^[0-9A-Za-z.]{1,10}$`) | はい |  |
| `separation` | 次のいずれか：`location`, `zone` | いいえ | `"location"` |
| `note` | テキスト (300文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/hazard.incompatibility_set
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto"
  }
}
```

### `item.barcode_add`

品目にバーコードを追加し、単位（バラ、ケース、パレット）に結び付けます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.barcode_add` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `barcode` | テキスト (1～64文字) | はい |
| `uom` | テキスト (1～10文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.barcode_add
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "barcode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …には単位…がありません。先に item.uom_set で作成してください。

### `item.uom_set`

品目の荷姿（内箱、ケース、パレット）を、入数、寸法、重量、バーコード付きで作成または変更します。ケースでは、上に積める箱の数（0＝積み重ね不可）と「天地無用」。パレットでは、1段あたりの箱数（TI）と段数（HI）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.uom_set` | いいえ | いいえ | はい、手順41：品目の荷姿 | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `uom` | テキスト (1～10文字) | はい |
| `factor` | 数値 (> 0) | はい |
| `level` | 次のいずれか：`piece`, `inner`, `case`, `pallet`, `other` | いいえ |
| `lengthCm` | 数値 (> 0) | いいえ |
| `widthCm` | 数値 (> 0) | いいえ |
| `heightCm` | 数値 (> 0) | いいえ |
| `weightKg` | 数値 (> 0) | いいえ |
| `barcode` | テキスト (1～64文字) | いいえ |
| `ti` | 整数 (> 0) | いいえ |
| `hi` | 整数 (> 0) | いいえ |
| `stackLimit` | 整数 (≥ 0) | いいえ |
| `thisSideUp` | はい・いいえ | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.uom_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "uom": "texto",
    "factor": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は…の基本単位です：換算係数は1です。
- `invalid` (422): パレットのパターンには、1段あたりの箱数（TI）と段数（HI）の両方が必要です。
- `invalid` (422): TIとHIはパレット単位で入力します。
- `invalid` (422): …にはケース単位がありません：パレットパターンの前に入力してください。
- `invalid` (422): パレット…がTI×HIと合いません：1段…箱 × …段 × …点 = …で、…ではありません。

### `location.lock`

ロケーションを入庫、出庫、またはその両方に対してブロックするか、凍結します。理由（破損、棚卸、保守など）が必要です。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.location_lock` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `codes` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最小 1, 最大 5000) | はい |
| `direction` | 次のいずれか：`inbound`, `outbound`, `both`, `frozen` | はい |
| `reason` | 次のいずれか：`damaged`, `count`, `maintenance`, `quality`, `security`, `other` | はい |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.lock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "direction": "inbound",
    "reason": "damaged"
  }
}
```

### `location.slot_clear`

ロケーションから品目の固定スロットを外します（補充ルールがあればそれも）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.slot_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |
| `keepReplenishRule` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.slot_clear
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): …に…のスロットが見つかりません。

### `location.slot_set`

ロケーションを1つの品目専用にします（固定ロケーション）。最小と最大を指定すると、補充ルールも作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.slot_set` | いいえ | いいえ | はい、手順46：固定スロット | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `minQty` | 数値 (≥ 0) | いいえ |
| `maxQty` | 数値 (> 0) | いいえ |
| `exclusive` | はい・いいえ または 次のいずれか：`0`, `1`, `true`, `false`, `si`, `sí`, `no` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.slot_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 最大は最小より大きくなければなりません。
- `conflict` (409): ロケーション…には別の品目があります（…）。専用にする前に移動してください。
- `conflict` (409): ロケーション…はすでに…の固定ロケーションです。先にその固定ロケーションを外してください。

### `location.unlock`

ロケーションのブロックを、理由のメモを残して解除します。理由を指定すると、その理由のブロックだけを解除します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.location_unlock` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `codes` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最小 1, 最大 5000) | はい |
| `reason` | 次のいずれか：`damaged`, `count`, `maintenance`, `quality`, `security`, `other` | いいえ |
| `note` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.unlock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "note": "Nota de ejemplo"
  }
}
```

### `location.update_many`

複数のロケーションの同じ属性を変更します：コードのリスト、ゾーン、通路で指定します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.update_many` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `codes` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最大 20000) | いいえ |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `aisle` | テキスト (1～20文字) | いいえ |
| `patch` | オブジェクト | はい |
| `patch.role` | 次のいずれか：`storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | いいえ |
| `patch.pickSequence` | 整数 | いいえ |
| `patch.aisle` | テキスト (1～20文字) または 空（null） | いいえ |
| `patch.bay` | テキスト (1～20文字) または 空（null） | いいえ |
| `patch.level` | テキスト (1～20文字) または 空（null） | いいえ |
| `patch.position` | テキスト (1～20文字) または 空（null） | いいえ |
| `patch.kind` | 次のいずれか：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | いいえ |
| `patch.putawaySequence` | 整数 | いいえ |
| `patch.maxUnits` | 数値 (> 0) または 空（null） | いいえ |
| `patch.heightCm` | 数値 (> 0) または 空（null） | いいえ |
| `patch.widthCm` | 数値 (> 0) または 空（null） | いいえ |
| `patch.depthCm` | 数値 (> 0) または 空（null） | いいえ |
| `patch.maxVolumeM3` | 数値 (> 0) または 空（null） | いいえ |
| `patch.maxWeightKg` | 数値 (> 0) または 空（null） | いいえ |
| `patch.capacityUom` | テキスト (1～10文字) または 空（null） | いいえ |
| `patch.capacityUomQty` | 数値 (> 0) または 空（null） | いいえ |
| `patch.temperatureClass` | 次のいずれか：`ambient`, `refrigerated`, `frozen` | いいえ |
| `patch.controlled` | はい・いいえ | いいえ |
| `patch.hazmatApproved` | はい・いいえ | いいえ |
| `patch.allowMixedItems` | はい・いいえ | いいえ |
| `patch.allowMixedLots` | はい・いいえ | いいえ |
| `patch.allowMixedOwners` | はい・いいえ | いいえ |
| `patch.allowMixedExpiry` | はい・いいえ | いいえ |
| `patch.floorHeightCm` | 数値 (≥ 0, ≤ 5000) または 空（null） | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.update_many
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "patch": {}
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ロケーションを指定してください：コードのリスト、ゾーン、通路のいずれか。
- `invalid` (422): 変更する属性が指定されていません。
- `not_found` (404): そのフィルターに合うロケーションはありません。

## 照会（閲覧のみ）

### `view.hazard_incompatibilities`

危険物の隔離表。

閲覧のみ。権限：`view.items`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.hazard_incompatibilities
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_packaging`

品目の荷姿の階層：レベルごとの単位、入数、寸法、重量、バーコード。

閲覧のみ。権限：`view.items`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.item_packaging
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): バーコード…はすでに…に割り当てられています。
- `conflict` (409): バーコード…はすでに…の単位…に割り当てられています。

### `view.location_detail`

ロケーションのすべて：属性、単位ごとの使用状況、重量、容積、パレット数、中身、ブロック、スロット。

閲覧のみ。権限：`view.locations`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.location_detail
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロケーション「…」が見つかりません。

### `view.location_generate_preview`

範囲指定によるロケーション作成のプレビュー：作成数、コードの例、すでに存在するもの。

閲覧のみ。権限：`location.generate`。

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
POST /api/queries/view.location_generate_preview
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

### `view.location_locks`

倉庫で有効なブロック。理由、実行者、日時付き。

閲覧のみ。権限：`view.locations`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.location_locks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.location_tree`

倉庫の階層：ゾーンと通路ごとのロケーション数、使用中の数、ブロック中の数。

閲覧のみ。権限：`view.locations`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.location_tree
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
