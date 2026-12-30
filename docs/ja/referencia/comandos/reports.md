# 保存したレポート

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/reports.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：2 · クエリ：3

## コマンド

### `report.archive`

保存したレポートをアーカイブします（表示されなくなりますが、削除はしません）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `report.archive` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/report.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): レポートが見つかりません。
- `forbidden` (403): レポートをアーカイブできるのは作成者か管理者だけです。

### `report.save`

カスタムレポートを名前付きで保存（または更新）し、ロールと共有します。保存前に許可リストと照らし合わせてチェックします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `report.save` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `id` | テキスト (形式 uuid) | いいえ |  |
| `name` | テキスト (1～80文字) | はい |  |
| `description` | テキスト (300文字以内) | いいえ |  |
| `definition` | オブジェクト | はい |  |
| `definition.source` | テキスト (40文字以内) | はい |  |
| `definition.columns` | テキスト (80文字以内)のリスト (最大 40) | いいえ | `[]` |
| `definition.filters` | オブジェクトのリストのリスト (最大 20) | いいえ | `[]` |
| `definition.filters[].column` | テキスト (80文字以内) | はい |  |
| `definition.filters[].op` | 次のいずれか：`eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | はい |  |
| `definition.filters[].value` | テキスト または 数値 または はい・いいえ または テキスト または 数値のリスト (最大 200) | いいえ |  |
| `definition.filters[].value2` | テキスト または 数値 | いいえ |  |
| `definition.groupBy` | テキスト (80文字以内)のリスト (最大 10) | いいえ | `[]` |
| `definition.aggregates` | オブジェクトのリストのリスト (最大 10) | いいえ | `[]` |
| `definition.aggregates[].column` | テキスト (80文字以内) | はい |  |
| `definition.aggregates[].fn` | 次のいずれか：`count`, `sum`, `avg`, `min`, `max` | はい |  |
| `definition.sort` | オブジェクトのリストのリスト (最大 5) | いいえ | `[]` |
| `definition.sort[].column` | テキスト (80文字以内) | はい |  |
| `definition.sort[].dir` | 次のいずれか：`asc`, `desc` | いいえ | `"asc"` |
| `definition.limit` | 整数 (≥ 1, ≤ 200000) | いいえ |  |
| `sharedRoles` | テキストのリスト (最大 30) | いいえ | `[]` |

最小の例（必須項目のみ）：

```http
POST /api/commands/report.save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "definition": {
      "source": "texto"
    }
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロール…が見つかりません。
- `not_found` (404): レポートが見つかりません。
- `forbidden` (403): レポートを変更できるのは作成者だけです。自分の版にするには、別名で保存してください。

## 照会（閲覧のみ）

### `report.run`

カスタムレポート（保存済みまたはその場で作成）を実行して行を返します。閲覧のみで、行数と時間に上限があります。

閲覧のみ。権限：`report.run`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `reportId` | テキスト (形式 uuid) | いいえ |  |
| `definition` | オブジェクト | いいえ |  |
| `definition.source` | テキスト (40文字以内) | はい |  |
| `definition.columns` | テキスト (80文字以内)のリスト (最大 40) | いいえ | `[]` |
| `definition.filters` | オブジェクトのリストのリスト (最大 20) | いいえ | `[]` |
| `definition.filters[].column` | テキスト (80文字以内) | はい |  |
| `definition.filters[].op` | 次のいずれか：`eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | はい |  |
| `definition.filters[].value` | テキスト または 数値 または はい・いいえ または テキスト または 数値のリスト (最大 200) | いいえ |  |
| `definition.filters[].value2` | テキスト または 数値 | いいえ |  |
| `definition.groupBy` | テキスト (80文字以内)のリスト (最大 10) | いいえ | `[]` |
| `definition.aggregates` | オブジェクトのリストのリスト (最大 10) | いいえ | `[]` |
| `definition.aggregates[].column` | テキスト (80文字以内) | はい |  |
| `definition.aggregates[].fn` | 次のいずれか：`count`, `sum`, `avg`, `min`, `max` | はい |  |
| `definition.sort` | オブジェクトのリストのリスト (最大 5) | いいえ | `[]` |
| `definition.sort[].column` | テキスト (80文字以内) | はい |  |
| `definition.sort[].dir` | 次のいずれか：`asc`, `desc` | いいえ | `"asc"` |
| `definition.limit` | 整数 (≥ 1, ≤ 200000) | いいえ |  |
| `limit` | 整数 (≥ 1, ≤ 200000) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/queries/report.run
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): 新しいレポートを作るには権限「report.save」が必要です。共有されたレポートは実行できます。
- `invalid` (422): reportId か definition を指定してください。

### `view.report_sources`

カスタムレポートのデータソースと、その列（カスタム項目を含む）、フィルターの演算子、合計。

閲覧のみ。権限：`report.run`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.report_sources
Content-Type: application/json

{
  "input": {}
}
```

### `view.reports`

使える保存済みレポート：自分のものと、自分のロールに共有されたもの。

閲覧のみ。権限：`report.run`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.reports
Content-Type: application/json

{
  "input": {}
}
```
