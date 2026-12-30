# 作業管理

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/labor.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：6 · クエリ：4

## コマンド

### `labor.indirect_log`

監督者が、開始と終了を付けて人の間接作業時間を記録します（たとえば、誰も記録しなかったシフトの打ち合わせ）。同じ人の別の記録と重ねることはできません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `labor.indirect_log` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `username` | テキスト (1文字以上) | はい |
| `reason` | テキスト (1～40文字) | はい |
| `startedAt` | テキスト (形式 date-time) | はい |
| `endedAt` | テキスト (形式 date-time) | はい |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/labor.indirect_log
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "username": "operador1",
    "reason": "Nota de ejemplo",
    "startedAt": "2026-01-15T08:00:00Z",
    "endedAt": "2026-01-15T08:00:00Z"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 終了は開始より後でなければなりません。
- `invalid` (422): 未来の時間は記録できません。
- `not_found` (404): ユーザー「…」が見つかりません。
- `conflict` (409): …の別の間接作業時間と重なっています（…）。

### `labor.indirect_start`

間接作業時間（打ち合わせ、清掃、待機…）を理由付きで開始します。終了するまで記録が続きます。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `labor.indirect_start` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `reason` | テキスト (1～40文字) | はい |
| `note` | テキスト (300文字以内) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/labor.indirect_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 間接作業時間は人が記録します。
- `conflict` (409): 記録中の間接作業時間があります（…、…から）：先に終了してください。

### `labor.indirect_stop`

記録中の間接作業時間を終了します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `labor.indirect_stop` | いいえ | いいえ | いいえ | core |

入力データはありません。

最小の例（必須項目のみ）：

```http
POST /api/commands/labor.indirect_stop
Content-Type: application/json

{
  "input": {}
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 記録中の間接作業時間はありません。

### `labor.indirect_void`

誤って入力した間接作業時間の記録を無効にします（削除はせず、理由付きで無効として残ります）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `labor.indirect_void` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/labor.indirect_void
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 間接作業時間の記録が見つかりません。
- `conflict` (409): その記録はすでに無効になっています。

### `labor.standard_archive`

作業の種類の有効な標準時間を外します（その作業は「標準時間なし」になります）。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `labor.standard_archive` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `taskKind` | テキスト (パターン `^[a-z_]{2,40}$`) | はい |
| `reason` | テキスト (3～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/labor.standard_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 「…」に有効な標準時間が見つかりません。
- `invalid` (422): 理由「…」は存在しません。次のいずれかを使ってください：…。

### `labor.standard_set`

倉庫での作業の種類ごとの標準を決めます：作業ごと、単位ごと、訪問したロケーションごとの固定秒数。前の標準は履歴として残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `labor.standard_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `taskKind` | テキスト (パターン `^[a-z_]{2,40}$`) | はい |  |
| `fixedSeconds` | 数値 (≥ 0, ≤ 36000) | はい |  |
| `perUnitSeconds` | 数値 (≥ 0, ≤ 3600) | いいえ | `0` |
| `perLocationSeconds` | 数値 (≥ 0, ≤ 3600) | いいえ | `0` |
| `note` | テキスト (300文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/labor.standard_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "fixedSeconds": 1
  }
}
```

## 照会（閲覧のみ）

### `view.labor_indirect`

期間内の間接作業時間の記録（理由と分数付き）。

閲覧のみ。権限：`view.labor_indirect`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `from` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |  |
| `to` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |  |
| `includeVoided` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.labor_indirect
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_performance`

担当者・シフトごとの実績：獲得した標準時間と実働時間の比（%）、理由別の間接作業時間、未記録の時間。

閲覧のみ。権限：`report.labor`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `from` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |
| `to` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |
| `username` | テキスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.labor_performance
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_standards`

倉庫で現在有効な作業標準（過去のものも含む）。

閲覧のみ。権限：`view.labor_standards`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `includeHistory` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.labor_standards
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.my_labor`

自分のシフトごとの実績（各自が見られるのは自分の分だけ）。

閲覧のみ。権限：`me.labor`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `from` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |
| `to` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.my_labor
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): この照会は人用で、APIキーでは使えません。
- `invalid` (422): 終了日は開始日と同じかそれ以降でなければなりません。
