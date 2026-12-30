# 一括取り込み（ExcelとCSV）

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/imports.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：5 · クエリ：5

## コマンド

### `import.apply`

チェック済みのバッチを適用します。在庫の取り込みは別の人が承認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `import.apply` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `batchId` | テキスト (形式 uuid) | はい |  |
| `skipInvalid` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/import.apply
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): バッチは…です。先にチェック済みにする必要があります。
- `conflict` (409): エラーのある行が…行あります。修正するか、除外するよう指定してください。

### `import.column_map_save`

列のマッピング（テンプレートの列 → ファイルの列）を保存して再利用できるようにします。変更するたびに新しいバージョンになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `import.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `name` | テキスト (1～80文字) | はい |  |
| `command` | テキスト (1～64文字) | はい |  |
| `mapping` | オブジェクト | はい |  |
| `suggestedByAi` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/import.column_map_save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "command": "texto",
    "mapping": {}
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 「…」はファイルから取り込めません。
- `invalid` (422): …のテンプレートにない列があります：…。

### `import.create`

変換済みの行でデータ移行のバッチを作成し、試し実行でのチェックに回します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `import.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `command` | テキスト (1～64文字) | はい |
| `inputs` | オブジェクトのリストのリスト (最小 1, 最大 100000) | はい |
| `fileName` | テキスト (200文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/import.create
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "inputs": [
      {}
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 「…」はファイルから取り込めません。
- `forbidden` (403): 「…」の権限がありません。

### `import.revert`

適用済みのバッチを、何も削除せずに取り消します：在庫を戻し、品目やロケーションをアーカイブし、出荷オーダーをキャンセルします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `import.revert` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `batchId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/import.revert
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): バッチは…です。元に戻せるのは適用済みのバッチだけです。
- `invalid` (422): 「…」のバッチは自動では元に戻せません。通常のコマンドで修正してください。

### `inventory.load`

データ移行の初期在庫を取り込みます（インポートのバッチ内でのみ）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `inventory.load` | いいえ | いいえ | はい、手順50：初期在庫 | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト (1～64文字) | はい |  |
| `qty` | 数値 (> 0) | はい |  |
| `lotCode` | テキスト (1～64文字) | いいえ |  |
| `expiryDate` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |  |
| `serial` | テキスト (1～64文字) | いいえ |  |
| `status` | 次のいずれか：`available`, `quarantine`, `damaged`, `hold` | いいえ | `"available"` |
| `ownerCode` | テキスト (1～64文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/inventory.load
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

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 在庫の取り込みは、確認と取り消しができるよう、データ移行のバッチでのみ行います。
- `not_found` (404): ロットが見つかりません。

## 照会（閲覧のみ）

### `view.import_batches`

データ移行のバッチとその件数。

閲覧のみ。権限：`import.create`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.import_batches
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_column_maps`

保存した列のマッピング（それぞれの最新版）。

閲覧のみ。権限：`import.create`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `command` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.import_column_maps
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_plan`

推奨する取り込み順と、各テンプレートの列。

閲覧のみ。権限：`import.create`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.import_plan
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_reconciliation`

在庫取り込みの照合：品目とロケーションごとに、ファイルの内容とシステムに残った内容を比べます。

閲覧のみ。権限：`import.create`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `batchId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.import_reconciliation
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロットが見つかりません。
- `invalid` (422): 照合は初期在庫のバッチ用です。

### `view.import_rows`

バッチの行と、あればそのエラー。

閲覧のみ。権限：`import.create`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `batchId` | テキスト (形式 uuid) | はい |  |
| `status` | テキスト | いいえ |  |
| `limit` | 整数 (≤ 20000) | いいえ | `1000` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.import_rows
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```
