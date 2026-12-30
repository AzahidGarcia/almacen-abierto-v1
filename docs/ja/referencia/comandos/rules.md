# 独自ルール

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/rules.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：6 · クエリ：4

## コマンド

### `rule.create`

独自ルールを作成します（下書きになります）。条件とアクションは決められたカタログから選び、保存時にチェックします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rule.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | はい |  |
| `name` | テキスト (1～120文字) | はい |  |
| `description` | テキスト (1000文字以内) | いいえ |  |
| `hook` | 次のいずれか：`location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | はい |  |
| `priority` | 整数 (≥ 1, ≤ 9999) | いいえ | `100` |
| `onError` | 次のいずれか：`ignore`, `block` | いいえ | `"ignore"` |
| `scope` | オブジェクト | いいえ |  |
| `scope.kind` | 次のいずれか：`org`, `warehouse`, `owner`, `zone` | はい |  |
| `scope.code` | テキスト (1～64文字) | いいえ |  |
| `scope.warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `definition` | 任意 | はい |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/rule.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "hook": "location.validate",
    "definition": null
  }
}
```

### `rule.create_from_template`

テンプレートから独自ルールを作成します（例：「食品の上に化学品を置かない」）。確認とシミュレーションができるよう下書きになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rule.create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `template` | テキスト (1～60文字) | はい |
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | はい |
| `name` | テキスト (1～120文字) | いいえ |
| `params` | オブジェクト | いいえ |
| `scope` | オブジェクト | いいえ |
| `scope.kind` | 次のいずれか：`org`, `warehouse`, `owner`, `zone` | はい |
| `scope.code` | テキスト (1～64文字) | いいえ |
| `scope.warehouseCode` | テキスト (1～64文字) | いいえ |
| `priority` | 整数 (≥ 1, ≤ 9999) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rule.create_from_template
Content-Type: application/json

{
  "input": {
    "template": "texto",
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): テンプレート「…」が見つかりません。

### `rule.revert`

ルールを1回の操作で以前のバージョンに戻します。何も削除せず、選んだものと同じ内容の新しいバージョンを保存します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rule.revert` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | はい |
| `version` | 整数 (≥ 1) | はい |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rule.revert
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ルール…のバージョン…が見つかりません。

### `rule.set_status`

ルールの状態を変更します：テスト中（行うはずの処理を知らせるだけ）、有効、一時停止、アーカイブ、または下書きに戻す。ブロックするルールを有効にするには、別の人の承認が必要な場合があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rule.set_status` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | はい |
| `status` | 次のいずれか：`draft`, `testing`, `active`, `paused`, `archived` | はい |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rule.set_status
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "status": "draft"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): …のルールを…にはできません。

### `rule.simulate`

ルールを有効にせずにテストします：手書きのケース、または実データ（最近の在庫移動記録、コマンド、入庫、未完了のオーダー、未完了の作業）、あるいはその両方に対して。誰に影響し、何が変わるかを示します。最後にすべて元に戻すので、何も変わりません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rule.simulate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | いいえ |  |
| `version` | 整数 (≥ 1) | いいえ |  |
| `hook` | 次のいずれか：`location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | いいえ |  |
| `definition` | 任意 | いいえ |  |
| `scope` | オブジェクト | いいえ |  |
| `scope.kind` | 次のいずれか：`org`, `warehouse`, `owner`, `zone` | はい |  |
| `scope.code` | テキスト (1～64文字) | いいえ |  |
| `scope.warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `case` | オブジェクト | いいえ |  |
| `sample` | オブジェクト | いいえ |  |
| `sample.source` | 次のいずれか：`movements`, `commands`, `receipts`, `open_orders`, `tasks` | いいえ |  |
| `sample.limit` | 整数 (≥ 1, ≤ 500) | いいえ | `100` |
| `sample.warehouseCode` | テキスト (1～64文字) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/rule.simulate
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 手で書いたケース、実データのサンプル、またはその両方を指定してください。
- `invalid` (422): サンプルの倉庫を指定してください（あなたの範囲は限られています）。
- `invalid` (422): ケースで使っている項目「…」は存在しません。

### `rule.update`

独自ルールを変更します。変更のたびに新しいバージョンを保存し、前のバージョンは戻せるように残ります。ルールが有効でブロックする場合は、承認が必要なことがあります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rule.update` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | はい |
| `name` | テキスト (1～120文字) | いいえ |
| `description` | テキスト (1000文字以内) | いいえ |
| `priority` | 整数 (≥ 1, ≤ 9999) | いいえ |
| `onError` | 次のいずれか：`ignore`, `block` | いいえ |
| `scope` | オブジェクト | いいえ |
| `scope.kind` | 次のいずれか：`org`, `warehouse`, `owner`, `zone` | はい |
| `scope.code` | テキスト (1～64文字) | いいえ |
| `scope.warehouseCode` | テキスト (1～64文字) | いいえ |
| `definition` | 任意 | いいえ |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rule.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): ルールはアーカイブ済みです。変更するには下書きに戻してください。

## 照会（閲覧のみ）

### `view.rule`

独自ルールの詳細：現在の定義、バージョン、直近の処理内容。

閲覧のみ。権限：`view.rule`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rule
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ルール「…」が見つかりません。

### `view.rule_catalog`

ルール言語のカタログ：フックポイント、項目とその演算子、アクション、テンプレート。ガイド付きエディターが使います。

閲覧のみ。権限：`view.rule_catalog`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rule_catalog
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `forbidden` (403): この作業はロール…専用です（独自ルール）。

### `view.rule_events`

独自ルールのログ：警告、ブロック、テスト中のルールが行ったはずの処理、評価時のエラー、入力されたデータ。

閲覧のみ。権限：`view.rule_events`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (2～60文字, パターン `^[A-Za-z0-9_.-]+$`) | いいえ |  |
| `outcome` | テキスト (40文字以内) | いいえ |  |
| `limit` | 整数 (≥ 1, ≤ 500) | いいえ | `100` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rule_events
Content-Type: application/json

{
  "input": {}
}
```

### `view.rules`

独自ルールと、その状態、バージョン、範囲、直近7日間の実行内容。コードで書かれたルール（閲覧のみ）も含みます。

閲覧のみ。権限：`view.rules`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `status` | 次のいずれか：`draft`, `testing`, `active`, `paused`, `archived` | いいえ |
| `hook` | 次のいずれか：`location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rules
Content-Type: application/json

{
  "input": {}
}
```
