# flows

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/flows.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：5 · クエリ：5

## コマンド

### `flow.publish`

ハンディのフローのバージョンを公開します：その時点から、その倉庫（または組織全体）のハンディがこのバージョンを使い、ドキュメントが再生成されます。警告がある場合は、了承する必要があります。承認が必要な場合があります（設定 flows.publish_requires_approval）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `flow.publish` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |  |
| `version` | 整数 (≥ 1) または ちょうど "ultima" | はい |  |
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `aceptoAvisos` | はい・いいえ | いいえ | `false` |
| `nota` | テキスト (500文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/flow.publish
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "version": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): フロー…のバージョン…が見つかりません。
- `conflict` (409): バージョン…はすでに公開済みです。

### `flow.rehearse`

フローの試し実行：ハンディと同じようにテストデータで最後までたどり、何も保存せずに（dryRun）最終コマンドを試します。表示される画面とサーバーの応答を返します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `flow.validate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |  |
| `definicion` | 任意 | はい |  |
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `valores` | オブジェクト | いいえ | `{}` |
| `taskId` | テキスト (形式 uuid) | いいえ |  |
| `setupId` | テキスト (形式 uuid) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/flow.rehearse
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null,
    "warehouseCode": "CEDIS"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): テスト用の作業が見つかりません。

### `flow.rollback`

ハンディのフローを戻します：以前のバージョンを（新しいバージョンとして）再公開するか、バージョン指定がなければ公開中のものを取り下げ、ハンディは標準のフロー（または組織のフロー）に戻ります。承認が必要な場合があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `flow.publish` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `toVersion` | 整数 (≥ 1) | いいえ |
| `motivo` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/flow.rollback
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "motivo": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): フロー…のバージョン…が見つかりません。

### `flow.save_draft`

ハンディのフローを下書き（新しいバージョン）として保存します。エラーがある場合は保存しません。警告は記録され、公開時に確認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `flow.edit` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |
| `definicion` | 任意 | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `baseVersion` | 整数 (≥ 0) | いいえ |
| `nota` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/flow.save_draft
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

### `flow.validate`

ハンディのフローを保存する前にチェックします：コマンドの項目、到達しない手順、型、物理スキャン、手順数、ルールと競合。問題点と図を返します。何も保存しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `flow.validate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |
| `definicion` | 任意 | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `baseVersion` | 整数 (≥ 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/flow.validate
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

## 照会（閲覧のみ）

### `view.flow_catalog`

フローデザイナーで使えるもの：ハンディから呼び出せるコマンドとその項目、もとにできる標準フロー、フックポイント付きの独自ルール。

閲覧のみ。権限：`view.flows`。

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/queries/view.flow_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.flow_doc`

いまハンディで動いているフロー（組織または倉庫）のドキュメント：画面、メモ、同じエンジンで生成したMermaidの図。

閲覧のみ。権限：`view.flows`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.flow_doc
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): フロー…が見つかりません。

### `view.flow_versions`

レベル（組織または倉庫）ごとのハンディのフローのバージョン履歴：状態、誰がいつ、メモ、警告。

閲覧のみ。権限：`view.flows`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `flowId` | テキスト (2～60文字) | はい |
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.flow_versions
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

### `view.flows`

デザイナー用のハンディのフロー：それぞれの出どころ（標準、組織、倉庫）、公開バージョン、より新しい下書きがあるか、編集できる定義。

閲覧のみ。権限：`view.flows`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.flows
Content-Type: application/json

{
  "input": {}
}
```

### `view.rf_flows`

あなたが使えるRF画面：倉庫または組織の公開済みデザイン。なければ、標準のデザインと「カスタマイズ」のバリエーション。

閲覧のみ。権限：`me.view`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.rf_flows
Content-Type: application/json

{
  "input": {}
}
```
