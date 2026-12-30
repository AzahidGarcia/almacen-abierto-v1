# 保管ルール

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/reglas.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：21 · クエリ：10

## コマンド

### `aisle.set`

通路を作成または変更します：有効幅、長さ、通行する最大の機器。幅がその機器の基準より狭い場合は警告します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |
| `widthM` | 数値 (> 0) | いいえ |  |
| `lengthM` | 数値 (> 0) | いいえ |  |
| `equipment` | 次のいずれか：`manual`, `pallet_jack`, `walkie_stacker`, `counterbalance`, `reach_truck`, `order_picker`, `vna_turret`, `other` | いいえ | `"manual"` |
| `oneWay` | はい・いいえ | いいえ | `false` |
| `note` | テキスト (300文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/aisle.set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `allocation.force_lot`

ローテーションから外れたロットをオーダー明細に引き当てます（たとえば、顧客が期限の短いロットを了承した場合や、荷姿が破損したロットを出したい場合）。理由と pick.rotation_override 権限が必要で、ログに残ります。保留と最低残存期限は無視しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pick.rotation_override` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |
| `lineNo` | 整数 (> 0) | はい |
| `lotCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/allocation.force_lot
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lineNo": 1,
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): オーダーは…です。
- `not_found` (404): 出荷オーダーの明細…が見つかりません。
- `invalid` (422): 顧客がロット…を指定しています。別のロットは引き当てられません。
- `not_found` (404): この品目のロット…が見つかりません。
- `conflict` (409): ロット…は保留中のため、引き当てられません。
- `invalid` (422): ロット…は最低残存期限…日を満たしていません。これは省略できません。
- `conflict` (409): この明細にはすでにピッキング作業があります。ロットの変更はピッキング時に、ロットをスキャンしてローテーション外の理由を付けて行います。
- `conflict` (409): ロット…の利用可は…で、明細には…必要です。

### `customer.rotation_set`

顧客が求める回転と最低残存期限：独自の方式（FIFO、FEFO、LIFO、FMFO、LOT）、最低残存日数、最低残存期限の割合（例：75＝製品は期限の4分の3を残して届く必要がある）。空欄＝設定を使います。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `order.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `customerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `allocationStrategy` | 次のいずれか：`FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` または 空（null） | いいえ |
| `minShelfLifeDays` | 整数 (≥ 0, ≤ 3650) または 空（null） | いいえ |
| `minShelfLifePct` | 数値 (≥ 0, ≤ 100) または 空（null） | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/customer.rotation_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 顧客「…」が見つかりません。

### `item_family.archive`

ファミリーをアーカイブします。有効なサブファミリーや割り当てられた品目がある場合はできません。先に割り当て直してください。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item_family.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/item_family.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): ファミリー「…」の下に有効なファミリーまたはサブファミリーが…件あります。先にアーカイブするか移動してください。
- `conflict` (409): ファミリー「…」には品目が…件あります。アーカイブする前に別のファミリーに割り当ててください。

### `item_family.create`

品目の部門、ファミリー、サブファミリーを作成します。ファミリーは部門の下に、サブファミリーはファミリーの下に置きます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item_family.create` | いいえ | いいえ | はい、手順16：品目のファミリー | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `name` | テキスト (1～120文字) | はい |
| `level` | 次のいずれか：`department`, `family`, `subfamily` | はい |
| `parentCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `description` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item_family.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "level": "department"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …には…（parentCode）が必要です。
- `invalid` (422): 「…」はアーカイブ済みです。
- `invalid` (422): …は…の下に置くものですが、「…」は…です。
- `invalid` (422): 部門は最上位のレベルです：親はありません。
- `conflict` (409): ファミリー「…」はすでに存在します。

### `item_family.update`

ファミリーの名前、説明、親を変更します（親は1つ上のレベルでなければなりません）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item_family.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `name` | テキスト (1～120文字) | いいえ |
| `parentCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `description` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item_family.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ファミリー「…」はアーカイブ済みです。
- `invalid` (422): 「…」はアーカイブ済みです。

### `item.family_assign`

ファミリー（部門、ファミリー、サブファミリー）を1つまたは複数の品目に割り当てます。そのルールとグループが継承されます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.family_assign` | いいえ | いいえ | はい、手順42：品目のファミリー（割り当て） | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `familyCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `skus` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最小 1, 最大 5000) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.family_assign
Content-Type: application/json

{
  "input": {
    "familyCode": "CODIGO-1",
    "skus": [
      "texto"
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ファミリー「…」はアーカイブ済みです。

### `location.merge_compartments`

ロケーションの分割を元に戻します。区画をアーカイブします（空である必要があります）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.merge_compartments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は分割されていません。
- `conflict` (409): 区画…に在庫があります。まとめる前に移動してください。

### `location.subdivide`

ロケーションを区画に分けます（例：ドライとウェットに分けた棚、2つの位置がある床置きスペース）。各区画は寸法と受け入れるグループを持つ子ロケーションです。ロケーションは空である必要があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `compartments` | オブジェクトのリストのリスト (最小 2, 最大 20) | はい |  |
| `compartments[].suffix` | テキスト (1～12文字, パターン `^[A-Za-z0-9]+$`) | はい |  |
| `compartments[].widthCm` | 数値 (> 0) | いいえ |  |
| `compartments[].heightCm` | 数値 (> 0) | いいえ |  |
| `compartments[].depthCm` | 数値 (> 0) | いいえ |  |
| `compartments[].maxWeightKg` | 数値 (> 0) | いいえ |  |
| `compartments[].maxUnits` | 数値 (> 0) | いいえ |  |
| `compartments[].onlyGroups` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最大 20) | いいえ | `[]` |
| `compartments[].denyGroups` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最大 20) | いいえ | `[]` |

最小の例（必須項目のみ）：

```http
POST /api/commands/location.subdivide
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "compartments": [
      {
        "suffix": "texto"
      }
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …はすでに区画です：さらに分割はできません。
- `conflict` (409): …はすでに分割されています：再び分割する前に区画を統合してください。
- `conflict` (409): …には在庫があります：分割する前に移動してください（在庫は1つの区画に入る必要があります）。
- `invalid` (422): 区画の接尾辞が重複しています。
- `invalid` (422): 区画の幅の合計は… cmですが、…の幅は… cmです。
- `conflict` (409): ロケーション…はすでに存在します。

### `rack.archive`

ラックとそのロケーションをアーカイブします（空である必要があります）。たとえばベイを撤去するときです。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.archive` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `aisleCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/rack.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ラック…-…が見つかりません。
- `conflict` (409): ラックの…に在庫があります。アーカイブする前に空にしてください。

### `rack.create`

寸法、段数、段ごとの耐荷重付きでラック（ベイ）を登録し、必要ならロケーション（通路-ベイ-段-位置）も作成します。寸法、床からの高さ、最大重量は計算されます。ロケーションがすでにある場合は、ラックに結び付けます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `location.generate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `aisleCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `rackType` | 次のいずれか：`selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`, `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block` | いいえ | `"selective"` |
| `heightCm` | 数値 (> 0) | はい |  |
| `widthCm` | 数値 (> 0) | はい |  |
| `depthCm` | 数値 (> 0) | はい |  |
| `levels` | 整数 (≥ 1, ≤ 30) | はい |  |
| `positionsPerLevel` | 整数 (≥ 1, ≤ 50) | いいえ | `1` |
| `levelLoadKg` | 数値 (> 0) | いいえ |  |
| `bayLoadKg` | 数値 (> 0) | いいえ |  |
| `levelLoadsKg` | 数値 (> 0)のリスト (最大 30) | いいえ |  |
| `frameLoadKg` | 数値 (> 0) | いいえ |  |
| `manufacturer` | テキスト (120文字以内) | いいえ |  |
| `plateReference` | テキスト (120文字以内) | いいえ |  |
| `levelHeightsCm` | 数値 (≥ 0)のリスト | いいえ |  |
| `clearanceCm` | 数値 (≥ 0, ≤ 100) | いいえ | `15` |
| `generateLocations` | はい・いいえ | いいえ | `true` |
| `role` | 次のいずれか：`storage`, `pick` | いいえ | `"storage"` |
| `kind` | 次のいずれか：`pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack` | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/rack.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "heightCm": 1,
    "widthCm": 1,
    "depthCm": 1,
    "levels": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): ラックの高さは… cmで、建屋の有効天井高は… cmです。
- `invalid` (422): …段に対して高さが…件入力されました。
- `invalid` (422): 段の高さは下から順に、重複なしで指定してください。
- `invalid` (422): 最上段（… cm）がフレームの高さ（… cm）と同じか、それより上にあります。
- `invalid` (422): …段分の耐荷重が入力されましたが、ラックは…段です。
- `conflict` (409): ラック…-…はすでに存在します。
- `conflict` (409): ロケーション…はすでに別のラックに属しています。

### `storage_group.archive`

グループをアーカイブします。ルール、制約、継承に適用されなくなります（履歴には残ります）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `storage_group.assign`

品目、分類、ファミリーにグループを付けます（下位に引き継がれます）。mode=exclude にすると、引き継ぐはずのレベルからグループを外します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.assign` | いいえ | いいえ | はい、手順43：保管グループ（割り当て） | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `groupCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `targetKind` | 次のいずれか：`item`, `item_class`, `item_family` | はい |  |
| `targetCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |
| `mode` | 次のいずれか：`include`, `exclude` | いいえ | `"include"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.assign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

### `storage_group.create`

保管グループ（ドライ、ウェット、アレルゲン、化学品…）を、棚入れの優先ゾーン付きで作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.create` | いいえ | いいえ | はい、手順18：保管グループ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `name` | テキスト (1～120文字) | はい |  |
| `category` | 次のいずれか：`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | いいえ | `"other"` |
| `description` | テキスト (500文字以内) | いいえ |  |
| `preferredZoneCodes` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最大 20) | いいえ | `[]` |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): グループ「…」はすでに存在します。

### `storage_group.restrict`

ゾーンまたはロケーションをグループで制限します：only＝これらのグループの品目だけを受け付ける（例：棚の乾燥品側）、deny＝このグループの品目を受け付けない。すべての移動と棚入れの提案に適用します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.restrict` | いいえ | いいえ | はい、手順45：ゾーン・ロケーションごとのグループ制限 | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `groupCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `mode` | 次のいずれか：`only`, `deny` | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.restrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "mode": "only"
  }
}
```

### `storage_group.rule_clear`

ある範囲の2つのグループ間の混載ルールを外します。より広い範囲のルールがあれば、それを再び適用します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.rule_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `groupA` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `groupB` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.rule_clear
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): その範囲に…と…の間のルールが見つかりません。
- `invalid` (422): ゾーンかロケーションを指定してください（どちらか一方）。

### `storage_group.rule_set`

2つのグループの相性を決めます：none（可）、location（同じロケーション不可）、adjacent（隣接も不可）、aisle（同じ通路不可）、zone（同じゾーン不可）、below（グループAは常にBの下）。組織全体、倉庫、ゾーンのいずれにも設定でき、最も細かいものが優先されます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.rule_set` | いいえ | いいえ | はい、手順44：グループの混載可否マトリクス | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `groupA` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `groupB` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `separation` | 次のいずれか：`none`, `location`, `adjacent`, `aisle`, `zone`, `below` | はい |
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.rule_set
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "separation": "none"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 混載ルールは2つの異なるグループ間のものです。

### `storage_group.unassign`

品目、分類、ファミリーのグループの割り当て（または除外）を外します。上のレベルから再び引き継ぎます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.assign` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `groupCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `targetKind` | 次のいずれか：`item`, `item_class`, `item_family` | はい |
| `targetCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.unassign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): …にグループ…の割り当てが見つかりません。
- `invalid` (422): ゾーンのルールの場合は倉庫も指定してください。

### `storage_group.unrestrict`

ゾーンまたはロケーションのグループ制限を外します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.restrict` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `groupCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.unrestrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): そこにグループ…の制限が見つかりません。

### `storage_group.update`

グループの名前、カテゴリー、説明、優先ゾーンを変更します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `storage_group.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `name` | テキスト (1～120文字) | いいえ |
| `category` | 次のいずれか：`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | いいえ |
| `description` | テキスト (500文字以内) | いいえ |
| `preferredZoneCodes` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`)のリスト (最大 20) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/storage_group.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `warehouse.dimensions_set`

建屋の寸法を記録します：長さ、幅、有効天井高、有効面積、床の耐荷重。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `warehouse.update` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `lengthM` | 数値 (> 0) | いいえ |
| `widthM` | 数値 (> 0) | いいえ |
| `clearHeightM` | 数値 (> 0) | いいえ |
| `usableAreaM2` | 数値 (> 0) | いいえ |
| `floorLoadKgM2` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/warehouse.dimensions_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 有効面積（… m²）を長さ×幅（… m²）より大きくすることはできません。
- `conflict` (409): ラック…-…の高さは… cmで、有効天井高は… cmになります。

## 照会（閲覧のみ）

### `view.item_families`

部門、ファミリー、サブファミリーと、その親、品目数。

閲覧のみ。権限：`view.item_families`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `includeArchived` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.item_families
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_storage_profile`

品目がその場所に保管される理由：ファミリー、分類、有効なグループ（とその引き継ぎ元）、棚入れの優先設定、回転。

閲覧のみ。権限：`view.items`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.item_storage_profile
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rotation_overrides`

設定されたローテーションから外れてピッキングまたは引き当てしたロットのログ。理由と承認者付きです。

閲覧のみ。権限：`view.rotation_overrides`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `limit` | 整数 (≥ 1, ≤ 500) | いいえ | `100` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rotation_overrides
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_conflicts`

現在、グループの制約や相性マトリクスを満たしていない在庫（たとえばルールを変更したあと）。

閲覧のみ。権限：`view.storage_groups`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.storage_conflicts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_group_matrix`

グループ間の混載可否マトリクス：倉庫またはゾーンについて、各組み合わせに実際に適用されるルールと、その出どころの範囲。

閲覧のみ。権限：`view.storage_groups`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `zoneCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.storage_group_matrix
Content-Type: application/json

{
  "input": {}
}
```

### `view.storage_group_members`

グループが割り当てられている（または除外されている）品目、クラス、ファミリー。

閲覧のみ。権限：`view.storage_groups`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `groupCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.storage_group_members
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1"
  }
}
```

### `view.storage_group_restrictions`

倉庫の各ゾーン、ロケーション、区画が受け付ける（限定）または拒否するグループ。

閲覧のみ。権限：`view.storage_groups`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.storage_group_restrictions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_groups`

保管グループと、そのカテゴリー、優先ゾーン、割り当てている品目・分類・ファミリーの数。

閲覧のみ。権限：`view.storage_groups`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.storage_groups
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouse_layout`

倉庫の建屋、通路、ラックの寸法と、各ラックのロケーション数。

閲覧のみ。権限：`view.locations`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.warehouse_layout
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.warehouse_occupancy`

保管ロケーションの使用状況。位置数（使用中／総数）と容積（使用m³／容量）で、ゾーン・通路・ラック別に集計します。分割したロケーションは区画ごとに数えます。

閲覧のみ。権限：`view.locations`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `by` | 次のいずれか：`zone`, `aisle`, `rack` | いいえ | `"zone"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.warehouse_occupancy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
