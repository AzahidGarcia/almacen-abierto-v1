# 梱包と出荷

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/packing.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：9 · クエリ：3

## コマンド

### `carton.type_set`

マスターのコンテナの種類（箱、通い箱、カゴ台車、パレット、コンテナ）を登録または更新します：内寸（パレットの場合はデッキの長さと幅、空パレットの高さ）、最大重量、自重、積載時の最大高さ、寸法の出どころ。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `carton.type_set` | いいえ | いいえ | はい、手順15：箱とパレットの種類 | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (1～80文字) | はい |  |
| `kind` | 次のいずれか：`box`, `pallet`, `tote`, `cage`, `container` | いいえ | `"box"` |
| `lengthCm` | 数値 (> 0) | はい |  |
| `widthCm` | 数値 (> 0) | はい |  |
| `heightCm` | 数値 (> 0) | はい |  |
| `maxWeightKg` | 数値 (> 0) | はい |  |
| `tareKg` | 数値 (≥ 0) | いいえ | `0` |
| `maxLoadHeightCm` | 数値 (> 0) | いいえ |  |
| `overhangCm` | 数値 (≥ 0) | いいえ | `0` |
| `nestRank` | 整数 (≥ 1, ≤ 9) | いいえ |  |
| `standard` | テキスト (600文字以内) | いいえ |  |
| `archive` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/carton.type_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "lengthCm": 1,
    "widthCm": 1,
    "heightCm": 1,
    "maxWeightKg": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 荷積み後の最大高さ（… cm）は、空パレット（… cm）より大きくなければなりません。

### `pack.finish`

オーダーの梱包をブラインド検品で終えます：ピッキングしたものはすべて、閉じた箱でスキャンされている必要があります。不足や過剰があれば、その内容を示します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.finish` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.finish
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 梱包した内容がピッキングと合いません。…。

### `pack.move`

詰め替え：同じオーダーの箱から箱へ品を移します（どちらも開いている状態）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.move` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `fromContainerId` | テキスト (形式 uuid) | はい |
| `toContainerId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.move
Content-Type: application/json

{
  "input": {
    "fromContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 詰め替えは同じオーダーの箱の間でしかできません。
- `conflict` (409): 箱…は開いていません。

### `pack.nest`

開いているパレットに箱を載せます（パレットを指定しなければ単独のまま）。パレットにまとめられるか（オーダー、顧客、配送先）、どの段に置くか、下の荷が積み重ねに耐えるか、重い物が下にあるかをチェックします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.nest` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |  |
| `palletCode` | テキスト (1～64文字) または 空（null） | いいえ | `null` |
| `layer` | 整数 (> 0) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.nest
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): パレットの上にパレットは載せられません。
- `conflict` (409): 箱…は…です。
- `conflict` (409): 箱…は閉じたパレット…に載っています。外すにはパレットを開き直してください。

### `pack.remove`

開いている箱から品を取り出します（一部の開梱）。前の明細は履歴上で取り消しになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.remove` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.remove
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

### `pack.reopen`

確定済みの箱やパレットを再開します（例：中身の修正）。出荷済みの箱は再開できません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.reopen` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.reopen
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 箱…は…です。開き直せるのは閉じた箱だけです。

### `pack.suggest`

オーダーのピッキング済みのものを、マスターのどの箱で梱包するか提案します：容積、寸法、重量に基づき、温度や両立しない危険物クラスを混ぜず、単独梱包のものと積み付け順（重い物は下、壊れ物は上）も考慮します。何も変更しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.suggest` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.suggest
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): この出荷オーダーに、ピッキング済みで梱包待ちのものはありません。
- `invalid` (422): マスターに箱の種類がありません：先に登録してください。

### `pack.unpack`

箱をまるごと開梱します（開いていても閉じていても）。中身はピッキング済み・未梱包に戻り、箱はキャンセルされます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pack.unpack` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `containerId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～200文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/pack.unpack
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 箱…は…です。

### `pallet.rule_set`

顧客または運送会社が求めるパレットの制限：パレットの種類、最大の高さと重量（パレット込み）、混載パレットを受け付けるかどうか。パレット確定時に、パレットの種類と倉庫の制限とあわせてチェックし、最も厳しいものを適用します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `pallet.rule_set` | いいえ | いいえ | はい、手順18：顧客・運送会社ごとのパレットルール | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `partnerKind` | 次のいずれか：`customer`, `carrier` | はい |  |
| `partnerCode` | テキスト (1～64文字) | はい |  |
| `palletTypeCode` | テキスト (1～64文字) | いいえ |  |
| `maxHeightCm` | 数値 (> 0) | いいえ |  |
| `maxWeightKg` | 数値 (> 0) | いいえ |  |
| `allowMixedItems` | はい・いいえ | いいえ | `true` |
| `note` | テキスト (300文字以内) | いいえ |  |
| `archive` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/pallet.rule_set
Content-Type: application/json

{
  "input": {
    "partnerKind": "customer",
    "partnerCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …はパレットの種類ではありません。

## 照会（閲覧のみ）

### `view.carton_types`

コンテナの種類のカタログ：箱、通い箱、カゴ台車、パレット、コンテナ。寸法、重量、出どころ付き。

閲覧のみ。権限：`view.carton_types`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.carton_types
Content-Type: application/json

{
  "input": {}
}
```

### `view.packing_list`

オーダーの梱包リスト（印刷用）：箱、パレット、その中身（ロットとシリアル付き）。

閲覧のみ。権限：`view.packing_list`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.packing_list
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.pallet_plan`

1つまたは複数のオーダー（1つの配送先）の出荷パレット作成案：品目ごとのTI×HIによる満載パレットと、重い物を下・壊れ物を上にした混載パレット。パレットの種類、倉庫、顧客の制限と照らし合わせます。

閲覧のみ。権限：`view.pallet_plan`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `orderIds` | テキスト (形式 uuid)のリスト (最小 1, 最大 200) | はい |
| `palletTypeCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.pallet_plan
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "palletTypeCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 出荷オーダーのいずれかが見つかりません。
- `invalid` (422): オーダーの倉庫が異なります。
- `invalid` (422): …はパレットの種類ではありません。
