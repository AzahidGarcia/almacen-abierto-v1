# コンテナ：LPN、箱、パレット

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/containers.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：11 · クエリ：4

## コマンド

### `item.handling_set`

品目の取り扱い：壊れ物（上に置き、重い物の下には置かない）と「単独梱包」（何とも混ぜない）。積み方、向き、TI×HIは梱包単位（item.uom_set）で設定します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `item.handling_set` | いいえ | いいえ | はい、手順42：品目の取り扱い | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `fragile` | はい・いいえ | いいえ |
| `shipAlone` | はい・いいえ | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/item.handling_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

### `lpn.build`

ロケーションのバラ在庫からパレット（または箱）を作成します。LPNを作るか空のものを使い、数量を入れ、品目のTI×HIパターン、高さ、重量を上限と照らし合わせます。数量はスキャンした単位で入力します（箱をスキャンしたら箱数）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.build` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |
| `lpnCode` | テキスト (1～64文字) | いいえ |  |
| `typeCode` | テキスト (1～64文字) | いいえ |  |
| `kind` | 次のいずれか：`pallet`, `box`, `tote`, `cage`, `container` | いいえ | `"pallet"` |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.build
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `lpn.close`

LPNを確定（ストレッチ包装）します。それ以降は出し入れできず、まとめて移動します。パレットでは、高さ（測定値または段数から計算）と重量（はかりの値または計算値）を、パレットの種類と倉庫の上限、TI×HIパターン、積み付けと照らし合わせます。箱では重量と容積を確認します。pallet.limit_check に従い、ブロックするか警告だけにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.close` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `weightKg` | 数値 (> 0) | いいえ |
| `heightCm` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.close
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): LPN …はすでに確定済みです。
- `invalid` (422): LPN …は空です。確定するものがありません。

### `lpn.create`

空のLPN（パレット、箱、通い箱、カゴ台車、コンテナ）をロケーションに登録します。スキャンしたラベルか新しいラベル（倉庫が使う場合はSSCC）を使います。別のLPNに入れることもできます（箱をそのパレットに）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | いいえ |
| `typeCode` | テキスト (1～64文字) | いいえ |
| `kind` | 次のいずれか：`pallet`, `box`, `tote`, `cage`, `container` | いいえ |
| `parentLpnCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 種類…は…で、…ではありません。

### `lpn.dismantle`

LPNを解体します。中のもの（箱やサブLPN）は独立したLPNになり、LPN自体の在庫は同じロケーションにバラで残り、ラベルは無効になります。一部がオーダーに引き当てられている場合は解体できません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.dismantle` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.dismantle
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): …は確定済みの…の中にあります：先に…を再開してください。

### `lpn.empty`

LPNを空にします：在庫はバラになり（同じロケーションまたは別のロケーションに）、コンテナは再利用のため空になる（通い箱やカゴ台車）か、ラベルが取り消されます。中に別のLPNがある場合は、先に解体してください。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.empty` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `lpnCode` | テキスト (1～64文字) | はい |  |
| `toLocationCode` | テキスト (1～64文字) | いいえ |  |
| `retire` | はい・いいえ | いいえ | `false` |
| `reason` | テキスト (3～300文字) | はい |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.empty
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): LPN …は確定済みです。空にするには開き直してください。
- `conflict` (409): …の中にはLPNが…個あります（…）：先に解体してください。
- `invalid` (422): LPN …はすでに空です。

### `lpn.move`

中身ごとLPNを移動します：1回のスキャンでツリー全体が移動し、台帳が合うように在庫残高ごとに在庫移動記録が1件ずつ残ります。一部が出荷オーダーに引き当てられている場合は移動しません。別のLPNの中にある場合は、外側のLPNを移動します（または取り出すよう指示します）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.move` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `lpnCode` | テキスト (1～64文字) | はい |  |
| `toLocationCode` | テキスト (1～64文字) | はい |  |
| `unnest` | はい・いいえ | いいえ | `false` |
| `reason` | テキスト (3～300文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): …は…の中にあります：…ごと移動するか、先に…を取り出してください。
- `conflict` (409): …は確定済みの…の中にあります：取り出すには…を再開してください。
- `invalid` (422): …はすでに…にあります。

### `lpn.nest`

LPNを別のLPNに入れます（箱をパレットに、パレットをコンテナに）。循環、サイズ、ロケーション、状態、混載をチェックします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.nest` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `parentLpnCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.nest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "parentLpnCode": "LPN000001"
  }
}
```

### `lpn.print`

登録済みのプリンターでLPNのラベル（バーコード。該当する場合はSSCC付きのGS1-128）を印刷します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.print` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `printerCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.print
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "printerCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): プリンター「…」が見つかりません。
- `invalid` (422): ラベルが無効です：…

### `lpn.reopen`

確定済みのLPNを再開して中身を修正します。出荷済みや取り消したLPNは再開できません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.reopen` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.reopen
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): LPN …は確定していません。

### `lpn.unnest`

LPNを入れ物から取り出します（箱をパレットから降ろす）。同じロケーションに単独で残ります。外側は確定済みであってはいけません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `lpn.unnest` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (3～300文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/lpn.unnest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …は別のLPNの中にありません。
- `conflict` (409): …は確定済みの…の中にあります：取り出すには…を再開してください。

## 照会（閲覧のみ）

### `view.lpn`

LPNのツリー：どのLPNの一部か、中に何があるか（各階層の品目・ロット・期限・シリアル・荷主・数量の詳細）、寸法と重量、履歴（構成と在庫移動記録）。

閲覧のみ。権限：`view.lpn`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpn_label`

LPNのZPLラベルと、ブラウザーから印刷するためのプレビュー（SVG）。

閲覧のみ。権限：`view.lpn_label`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `lpnCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.lpn_label
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpns`

倉庫のLPN一覧：ロケーション、状態、種類、コードの一部で絞り込み、それぞれの点数とLPN数を表示します。

閲覧のみ。権限：`view.lpns`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | いいえ |  |
| `status` | 次のいずれか：`active`, `closed`, `shipped`, `void` | いいえ |  |
| `kind` | 次のいずれか：`pallet`, `box`, `tote`, `cage`, `container` | いいえ |  |
| `q` | テキスト (64文字以内) | いいえ |  |
| `topOnly` | はい・いいえ | いいえ | `true` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.lpns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.pallet_pattern`

パレットの種類ごとの品目の積み付けパターン：1段あたりのケース数（TI）、段数（HI）、満載パレットあたりの点数、高さと重量。最大の高さと重量、ケースの耐荷重で上限を決めます。

閲覧のみ。権限：`view.pallet_pattern`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `sku` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字) | いいえ |
| `palletTypeCode` | テキスト (1～64文字) | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.pallet_pattern
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "palletTypeCode": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): …はパレットの種類ではありません。
- `conflict` (409): プリンター…:…が応答しませんでした。
- `conflict` (409): プリンター…:…に接続できませんでした。
