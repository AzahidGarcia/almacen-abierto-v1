# 補充

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/replenish.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：5 · クエリ：1

## コマンド

### `replenish.confirm`

行き先をスキャンして補充（または移動）の作業を確定します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `replenish.confirm` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `toLocationCode` | テキスト (1～64文字) | はい |
| `qty` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/replenish.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業は補充ではありません。
- `invalid` (422): そこは作業の行き先ロケーションではありません。
- `conflict` (409): 作業に残りの数量はもうありません。

### `replenish.generate`

最小在庫を下回ったピッキングロケーションを確認し、保管ロケーションからの補充作業を作成します。空のものは緊急になります。補充元がないものは警告します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `replenish.generate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/replenish.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `replenish.rule_set`

ピッキングロケーションでの品目の最小、最大、（任意で）ケース入数を決めます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `replenish.rule_set` | いいえ | いいえ | はい、手順45：補充ルール | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `minQty` | 数値 (≥ 0) | はい |
| `maxQty` | 数値 (> 0) | はい |
| `caseQty` | 数値 (> 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/replenish.rule_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "minQty": 1,
    "maxQty": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 最大は最小より大きくなければなりません。
- `invalid` (422): 箱が入りません：ケース入数がロケーションの最大を超えています。

### `replenish.short`

補充元に予定の在庫がないことを報告します：ある分を移動し、作業を完了し、補充元の棚卸を依頼し、不足分のために別の補充元を探します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `replenish.short` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `foundQty` | 数値 (≥ 0) | はい |
| `reason` | テキスト (3～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/replenish.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業は補充ではありません。
- `invalid` (422): 作業の指示は…だけです。それ以上ある場合は通常どおり確定してください。

### `replenish.urgent`

ピッキングロケーションの緊急補充（例：ピッキング時に空になった）：最小在庫を下回っていなくても最大まで補充し、作業は高い優先度で作成されます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `replenish.urgent` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `locationCode` | テキスト (1～64文字) | はい |
| `sku` | テキスト (1～64文字) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/replenish.urgent
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## 照会（閲覧のみ）

### `view.replenish_rules`

補充ルールと、現在の在庫、作業中の数量、最小在庫を下回っているか。

閲覧のみ。権限：`view.replenish_rules`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.replenish_rules
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
