# 現場の作業

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/tasks.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：5 · クエリ：2

## コマンド

### `task.assign`

作業を担当者に割り当てます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `task.assign` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `username` | テキスト | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/task.assign
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "username": "operador1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 作業はすでに完了しています。
- `not_found` (404): ユーザー「…」が見つかりません。

### `task.cancel`

未完了の作業をキャンセルします（在庫は動きません）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `task.cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3文字以上) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/task.cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 作業はすでに完了しています。

### `task.claim`

作業を引き受けます：あなたに割り当てられます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `task.claim` | いいえ | いいえ | いいえ | core → plugin |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/task.claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `task.next`

次の作業を渡します：担当中の作業、または優先度と巡回順で次に空いている作業を、あなたに割り当てた状態で。同じ作業が2人に渡ることはありません（多数の作業者が同時に使う場合のため）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `task.claim` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | はい |
| `kind` | 次のいずれか：`putaway`, `pick`, `count`, `replenish`, `move` | いいえ |
| `workZone` | テキスト (64文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/task.next
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `task.release`

作業を手放して、他の人が取れるようにします。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `task.release` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/task.release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

## 照会（閲覧のみ）

### `view.my_tasks`

担当中または引き受けられる作業を、巡回順に。

閲覧のみ。権限：`view.my_tasks`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト | はい |
| `kind` | 次のいずれか：`putaway`, `pick`, `count`, `replenish`, `move` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.my_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.tasks`

倉庫の作業。

閲覧のみ。権限：`view.tasks`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト | はい |  |
| `kind` | 次のいずれか：`putaway`, `pick`, `count`, `replenish`, `move` | いいえ |  |
| `status` | 次のいずれか：`open`, `assigned`, `in_progress`, `done`, `cancelled`, `active` | いいえ | `"active"` |
| `groupId` | テキスト (形式 uuid) | いいえ |  |
| `limit` | 整数 (≤ 2000) | いいえ | `300` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
