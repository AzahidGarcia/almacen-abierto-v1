# 管理：項目、ロール、レポート

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/admin.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：5 · クエリ：5

## コマンド

### `custom_field.archive`

カスタム項目をアーカイブします。入力も表示もされなくなります。値は残り、再び定義すると戻ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `custom_field.archive` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `entity` | 次のいずれか：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | はい |
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{0,39}$`) | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/custom_field.archive
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): …に有効な項目「…」が見つかりません。

### `custom_field.define`

エンティティ（品目、ロケーション、オーダー…）のカスタム項目を作成または変更します：種類、必須かどうか、使える値。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `custom_field.define` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `entity` | 次のいずれか：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | はい |  |
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{0,39}$`) | はい |  |
| `label` | テキスト (1～80文字) | はい |  |
| `dataType` | 次のいずれか：`text`, `number`, `date`, `list`, `boolean` | はい |  |
| `required` | はい・いいえ | いいえ | `false` |
| `options` | テキスト (1～80文字)のリスト (最大 200) | いいえ | `[]` |
| `minValue` | 数値 | いいえ |  |
| `maxValue` | 数値 | いいえ |  |
| `maxLength` | 整数 (≥ 1, ≤ 2000) | いいえ |  |
| `help` | テキスト (300文字以内) | いいえ |  |
| `sortOrder` | 整数 | いいえ | `0` |

最小の例（必須項目のみ）：

```http
POST /api/commands/custom_field.define
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "label": "texto",
    "dataType": "text"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): リスト型の項目には、許可する値（options）が必要です。
- `invalid` (422): 許可する値を持つのは、リスト型の項目だけです。
- `invalid` (422): リストに重複した値があります。
- `invalid` (422): 最小を最大より大きくすることはできません。
- `conflict` (409): 項目…にはすでに…型の値が…件あります。…には変更できません。新しい項目を作成し、これをアーカイブしてください。
- `conflict` (409): …を持つ記録が…件あります。リストからその値を外す前に変更してください。

### `custom_field.set_values`

既存の記録のカスタム項目を入力または修正します（たとえばLPNやオーダー明細）。空の値は削除されます（必須の場合を除く）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `custom_field.set_values` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `entity` | 次のいずれか：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | はい |
| `ref` | オブジェクト | はい |
| `ref.entityId` | テキスト (形式 uuid) | いいえ |
| `ref.sku` | テキスト | いいえ |
| `ref.ownerCode` | テキスト | いいえ |
| `ref.warehouseCode` | テキスト | いいえ |
| `ref.code` | テキスト | いいえ |
| `ref.kind` | 次のいずれか：`supplier`, `customer`, `carrier` | いいえ |
| `ref.orderNumber` | テキスト | いいえ |
| `ref.lineNo` | 整数 (> 0) | いいえ |
| `ref.asnNumber` | テキスト | いいえ |
| `ref.receiptNumber` | テキスト | いいえ |
| `values` | オブジェクト | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/custom_field.set_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {},
    "values": {}
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 値が送られていません。

### `role.archive`

使われなくなったロールをアーカイブします。まだユーザーがいる場合はできません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `role.upsert` | いいえ | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/role.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロール「…」が見つかりません。
- `conflict` (409): このロールはすでにアーカイブ済みです。
- `forbidden` (403): 管理者のロールをアーカイブできるのは管理者だけです。
- `conflict` (409): このロールを持つユーザーがまだいます：…。先にロールを変更してください。

### `role.copy`

別のロールの権限をコピーして新しいロールを作成し、あとで調整します（例：「夜勤の監督」）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `role.upsert` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `fromCode` | テキスト | はい |
| `code` | テキスト (パターン `^[a-z0-9_-]+$`) | はい |
| `name` | テキスト (1～80文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/role.copy
Content-Type: application/json

{
  "input": {
    "fromCode": "CODIGO-1",
    "code": "codigo-1",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ロール「…」が見つかりません。
- `conflict` (409): コード…のロールはすでに存在します。

## 照会（閲覧のみ）

### `view.custom_field_check`

何も保存せずに、項目の定義に対して値をテストします（画面とデータ移行テンプレート用）。

閲覧のみ。権限：`view.custom_fields`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `entity` | 次のいずれか：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | はい |
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{0,39}$`) | はい |
| `value` | 任意 | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.custom_field_check
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "value": null
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 項目「…」が見つかりません。

### `view.custom_fields`

エンティティ別に定義済みのカスタム項目と、値を持つ記録の件数。

閲覧のみ。権限：`view.custom_fields`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `entity` | 次のいずれか：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | いいえ |  |
| `includeArchived` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.custom_fields
Content-Type: application/json

{
  "input": {}
}
```

### `view.custom_values`

レコードのカスタム項目の値。

閲覧のみ。権限：`view.custom_fields`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `entity` | 次のいずれか：`item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | はい |
| `ref` | オブジェクト | はい |
| `ref.entityId` | テキスト (形式 uuid) | いいえ |
| `ref.sku` | テキスト | いいえ |
| `ref.ownerCode` | テキスト | いいえ |
| `ref.warehouseCode` | テキスト | いいえ |
| `ref.code` | テキスト | いいえ |
| `ref.kind` | 次のいずれか：`supplier`, `customer`, `carrier` | いいえ |
| `ref.orderNumber` | テキスト | いいえ |
| `ref.lineNo` | 整数 (> 0) | いいえ |
| `ref.asnNumber` | テキスト | いいえ |
| `ref.receiptNumber` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.custom_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {}
  }
}
```

### `view.permission_catalog`

ロールを作るための、プロセスごとにまとめたすべての権限（コマンドとクエリ）とその説明。

閲覧のみ。権限：`view.roles`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.permission_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.role_users`

あるロールを持つユーザー。

閲覧のみ。権限：`view.roles`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.role_users
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```
