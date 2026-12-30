# command-designs

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/command-designs.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：7 · クエリ：3

## コマンド

### `command_text.publish`

アプリでコマンドに表示されるラベル、説明、ヘルプを変更します（テキストのみ、HTMLやリンクは不可）。コマンド名と処理内容は変わりません。変更するたびに新しいバージョンになります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `command_text.publish` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `command` | テキスト (3～80文字) | はい |
| `texto` | 任意 | はい |
| `nota` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/command_text.publish
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "texto": null
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): コマンド「…」が見つかりません。

### `command_text.rollback`

コマンドの文言を戻します：以前のバージョンへ、またはバージョン指定がなければ標準の文言へ。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `command_text.publish` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `command` | テキスト (3～80文字) | はい |
| `toVersion` | 整数 (≥ 1) | いいえ |
| `motivo` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/command_text.rollback
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "motivo": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): …の文言のバージョン…が見つかりません。

### `macro.publish`

複合コマンド（マクロ）のバージョンを公開します：その時点から macro.run で実行できます。警告がある場合は、了承する必要があります。承認が必要な場合があります（flows.publish_requires_approval）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `macro.publish` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{2,40}$`) | はい |  |
| `version` | 整数 (≥ 1) または ちょうど "ultima" | はい |  |
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `aceptoAvisos` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/macro.publish
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): マクロ…のバージョン…が見つかりません。
- `conflict` (409): バージョン…はすでに公開済みです。
- `invalid` (422): 公開する前に警告を確認してください：…

### `macro.rollback`

複合コマンド（マクロ）を戻します：以前のバージョンを再公開するか、バージョン指定がなければ取り下げます（実行できなくなります）。承認が必要な場合があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `macro.publish` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{2,40}$`) | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `toVersion` | 整数 (≥ 1) | いいえ |
| `motivo` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/macro.rollback
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "motivo": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): マクロ…のバージョン…が見つかりません。

### `macro.run`

公開済みの複合コマンド（マクロ）を実行します。1つのトランザクション内で手順を順に呼び出します（1つでも失敗すると、途中の状態は残りません）。各手順で実行者の権限を確認します。試し実行（dryRun）では何も保存しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `macro.run` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{2,40}$`) | はい |  |
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `params` | オブジェクト | いいえ | `{}` |

最小の例（必須項目のみ）：

```http
POST /api/commands/macro.run
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): コード…の公開済みマクロが見つかりません。
- `invalid` (422): データ「…」がありません。
- `invalid` (422): 「…」は…でなければなりません。
- `invalid` (422): 手順…（…）：…

### `macro.save_draft`

複合コマンド（マクロ）を新しいバージョンの下書きとして保存します。エラーがある場合は保存しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `macro.edit` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{2,40}$`) | はい |
| `definicion` | 任意 | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `nota` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/macro.save_draft
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

### `macro.validate`

複合コマンド（マクロ）を保存せずにチェックします：各手順が連結できる既存のコマンドか、必須データを受け取っているか、型が一致しているか。実行する人に必要な権限も示します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `macro.edit` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (パターン `^[a-z][a-z0-9_]{2,40}$`) | はい |
| `definicion` | 任意 | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/macro.validate
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

## 照会（閲覧のみ）

### `view.command_texts`

コマンドの独自のラベル、説明、ヘルプ（組織が画面で変更したもの）と、そのバージョン。

閲覧のみ。権限：`me.view`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.command_texts
Content-Type: application/json

{
  "input": {}
}
```

### `view.macro_versions`

複合コマンド（マクロ）のバージョン履歴。

閲覧のみ。権限：`view.flows`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `code` | テキスト (3～41文字) | はい |
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.macro_versions
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `view.macros`

複合コマンド（マクロ）：公開バージョン、最新の下書き、定義、入力するパラメーター、実行する人に必要な権限。

閲覧のみ。権限：`view.flows`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.macros
Content-Type: application/json

{
  "input": {}
}
```
