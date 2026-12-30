# processes

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/processes.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：4 · クエリ：2

## コマンド

### `process.publish`

システムプロセスのバージョンを倉庫または組織全体に公開します：実際に影響する工程とトリガーはその時点から読み込まれ、ドキュメントが再生成されます。警告がある場合は、了承する必要があります。承認が必要な場合があります（設定 flows.publish_requires_approval）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `process.publish` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `processId` | テキスト | はい |  |
| `version` | 整数 (≥ 1) または ちょうど "ultima" | はい |  |
| `warehouseCode` | テキスト (1～64文字) | いいえ |  |
| `aceptoAvisos` | はい・いいえ | いいえ | `false` |
| `nota` | テキスト (500文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/process.publish
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "version": 1
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): プロセス…のバージョン…が見つかりません。
- `conflict` (409): バージョン…はすでに公開済みです。

### `process.rollback`

システムプロセスを戻します：以前のバージョンを（新しいバージョンとして）再公開するか、バージョン指定がなければ公開中のものを取り下げ、プロセスは標準（または組織のもの）に戻ります。承認が必要な場合があります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `process.publish` | 求めることがある | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `processId` | テキスト | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `toVersion` | 整数 (≥ 1) | いいえ |
| `motivo` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/process.rollback
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "motivo": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): プロセス…のバージョン…が見つかりません。

### `process.save_draft`

システムのプロセスを下書き（新しいバージョン）として保存します。エラーがある場合は保存しません。警告は記録され、公開時に確認します。下書きは業務を何も変えません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `process.edit` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `processId` | テキスト | はい |
| `definicion` | 任意 | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `baseVersion` | 整数 (≥ 0) | いいえ |
| `nota` | テキスト (500文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/process.save_draft
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

### `process.validate`

システムプロセス（入庫、棚入れ、棚卸、ピッキング、出荷…）を保存する前にチェックします：必須の工程、順序、コマンドとロール、条件、承認、トリガー、受信先のないイベント、設定や独自ルールとの競合。問題点、図、実際に影響するものを返します。何も保存しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `process.validate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `processId` | テキスト | はい |
| `definicion` | 任意 | はい |
| `warehouseCode` | テキスト (1～64文字) | いいえ |
| `baseVersion` | 整数 (≥ 0) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/process.validate
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

## 照会（閲覧のみ）

### `view.process_versions`

レベル（組織または倉庫）ごとのシステムのプロセスのバージョン履歴：状態、誰がいつ、メモ、警告。

閲覧のみ。権限：`view.processes`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `processId` | テキスト (2～60文字) | はい |
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.process_versions
Content-Type: application/json

{
  "input": {
    "processId": "texto"
  }
}
```

### `view.processes`

デザイナー用のシステムプロセス：それぞれの出どころ（標準、組織、倉庫）、公開済みバージョン、より新しい下書きの有無、編集できる定義、標準カタログ（何が必須か、最小の順序、何が実際に影響するか）、図付きのドキュメント。

閲覧のみ。権限：`view.processes`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.processes
Content-Type: application/json

{
  "input": {}
}
```
