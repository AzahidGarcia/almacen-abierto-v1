# 棚卸

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/counts.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：11 · クエリ：7

## コマンド

### `count.apply_variances`

計画内の確認済みの差異を棚卸調整として適用します（全部または指定したもの）。数量または金額によって承認が必要です。レベル2を超えると approval.high_value 権限を持つ人が承認します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.apply_variances` | 求めることがある | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `planId` | テキスト (形式 uuid) | はい |
| `note` | テキスト (3文字以上) | はい |
| `resultIds` | テキスト (形式 uuid)のリスト | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.apply_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 計画はもう開いていません。
- `conflict` (409): 一部の差異は、すでに確認待ちではありません。

### `count.physical_start`

倉庫全体または一部のゾーンで一斉棚卸を開始します。ロケーションごとに作業を作成し（空のロケーションも含む）、それらのロケーションを凍結します。棚卸を締めるまで、そこの在庫は誰も動かせません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.physical_start` | いいえ | はい（集中操作による凍結の対象。承認にはMFAが必要） | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (3～120文字) | はい |  |
| `zoneCodes` | テキスト (1～64文字)のリスト | いいえ |  |
| `blind` | はい・いいえ | いいえ | `true` |
| `ignoreOpenTasks` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.physical_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 棚卸するロケーションがありません。
- `conflict` (409): それらのロケーションの一部で、一斉棚卸（「…」）がすでに進行中です。
- `conflict` (409): それらのロケーションに未完了の作業があります（…）。凍結する前に完了またはキャンセルするか、ignoreOpenTasks で確定してください。

### `count.plan_cancel`

棚卸計画をキャンセルします。未完了の作業をキャンセルし、適用していない差異を破棄して凍結を解除します。適用済みの分はそのまま残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.plan_cancel` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `planId` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5～500文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.plan_cancel
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 計画はもう開いていません。

### `count.plan_close`

棚卸計画を締めます（一斉棚卸だった場合は凍結を解除します）。判断待ちの差異が残っていないことが条件です。数えていないロケーションは、確認した場合だけキャンセルされ、レポートに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.plan_close` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `planId` | テキスト (形式 uuid) | はい |  |
| `note` | テキスト (3～500文字) | はい |  |
| `cancelUncounted` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.plan_close
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 完了する前に、適用または却下する差異が…件残っています。
- `conflict` (409): まだ数えていないロケーションが…か所あります（例：…）。数えるか、cancelUncounted を確定してください。

### `count.plan_create`

循環棚卸の計画（ロケーション、ゾーン、品目、ABCクラス別）と、数えるロケーションごとの作業を作成します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.plan_create` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (3～120文字) | はい |  |
| `by` | 次のいずれか：`locations`, `zone`, `items`, `abc` | はい |  |
| `locationCodes` | テキスト (1～64文字)のリスト | いいえ |  |
| `zoneCode` | テキスト (1～64文字) | いいえ |  |
| `skus` | テキスト (1～64文字)のリスト | いいえ |  |
| `abcClass` | 次のいずれか：`A`, `B`, `C` | いいえ |  |
| `abcDays` | 整数 (≥ 7, ≤ 365) | いいえ | `90` |
| `blind` | はい・いいえ | いいえ | `true` |
| `includeEmpty` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.plan_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo",
    "by": "locations"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 数えるロケーションを指定してください。
- `invalid` (422): ゾーンを指定してください。
- `invalid` (422): 数える品目を指定してください。
- `invalid` (422): ABCクラスを指定してください。
- `invalid` (422): 条件に合うロケーションがありません。

### `count.program_generate`

倉庫の有効な計画から、その日の棚卸を作成します。対象は、ABCクラスに応じて棚卸の日が来た品目です。同じ日にすでに作成していれば重複しません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.program_generate` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `date` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.program_generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 倉庫に有効な棚卸計画がありません。count.program_set で作成してください。

### `count.program_set`

倉庫のABC循環棚卸の計画を決めます：各クラスを何日ごとに数えるか、1日に数えるロケーションの上限。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.program_set` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `name` | テキスト (3～80文字) | はい |  |
| `aDays` | 整数 (≥ 1, ≤ 366) | いいえ | `30` |
| `bDays` | 整数 (≥ 1, ≤ 366) | いいえ | `90` |
| `cDays` | 整数 (≥ 1, ≤ 366) | いいえ | `180` |
| `abcWindowDays` | 整数 (≥ 7, ≤ 365) | いいえ | `90` |
| `maxLocationsPerDay` | 整数 (> 0) または 空（null） | いいえ | `null` |
| `blind` | はい・いいえ | いいえ | `true` |
| `active` | はい・いいえ | いいえ | `true` |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.program_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): AクラスはBより、BはCより頻繁に数えます（日数 A ≤ B ≤ C）。

### `count.reject_variances`

差異を却下します（システム上の数はそのまま）。例：商品が別の場所で見つかった場合。必要に応じて、それらのロケーションの再棚卸を依頼します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.reject_variances` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `planId` | テキスト (形式 uuid) | はい |  |
| `resultIds` | テキスト (形式 uuid)のリスト (最小 1) | はい |  |
| `note` | テキスト (5～500文字) | はい |  |
| `recount` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.reject_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resultIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "note": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `conflict` (409): 計画はもう開いていません。
- `conflict` (409): 一部の差異は、すでに確認待ちではありません。

### `count.scan_triggers`

直近数時間で棚卸が必要になったイベントを探します：ピッキングで空になった、またはゼロになったロケーション、最小量を下回ったピッキングロケーション、ピッキング時の欠品による単発の棚卸。1時間ごとの実行を想定しています。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.scan_triggers` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `lookbackHours` | 整数 (≥ 1, ≤ 168) | いいえ | `24` |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.scan_triggers
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `count.submit`

ロケーションで数えた数を記録します。差異が許容範囲（数量または金額）を超えると再カウントを依頼し、別の人が行います。数量を見せる棚卸では、システム上の数を返します。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.submit` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |
| `lines` | オブジェクトのリストのリスト (最大 500) | はい |
| `lines[].sku` | テキスト (1～64文字) | はい |
| `lines[].lotCode` | テキスト (1～64文字) | いいえ |
| `lines[].qty` | 数値 (≥ 0) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.submit
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): その作業は棚卸ではありません。
- `forbidden` (403): このロケーションの1回目の棚卸はあなたが行いました：再カウントは別の人が行います。
- `conflict` (409): この作業の計画はすでに締められています。
- `invalid` (422): …はロット管理対象です：ロットごとに数えてください。

### `count.trigger`

イベント（ピッキング時に空、在庫ゼロ、最小在庫割れ、ピッキング差異、依頼）でロケーションの棚卸を依頼します。そこですでに棚卸中なら重複して作りません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `count.trigger` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `locationCode` | テキスト (1～64文字) | はい |  |
| `event` | 次のいずれか：`empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | いいえ | `"manual"` |
| `note` | テキスト (500文字以内) | いいえ |  |

最小の例（必須項目のみ）：

```http
POST /api/commands/count.trigger
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## 照会（閲覧のみ）

### `view.abc`

ピッキングした数量による品目のABC分類。

閲覧のみ。権限：`view.abc`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 7, ≤ 365) | いいえ | `90` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.abc
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_accuracy`

在庫精度（IRA）：数えた行のうち一致した行の割合、数量と金額での精度。倉庫、ゾーン、数えた人ごと。

閲覧のみ。権限：`view.count_accuracy`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 1, ≤ 366) | いいえ | `30` |
| `groupBy` | 次のいずれか：`warehouse`, `zone`, `counter` | いいえ | `"zone"` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.count_accuracy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_calendar`

棚卸計画のカレンダー：各品目のABCクラス、前回の棚卸、次回の日付、実施時期かどうか。

閲覧のみ。権限：`view.count_calendar`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `programName` | テキスト | いいえ |
| `date` | テキスト (パターン `^\d{4}-\d{2}-\d{2}$`) | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.count_calendar
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_plans`

棚卸計画と、その進捗、差異、ロケーションを凍結するかどうか。

閲覧のみ。権限：`view.count_plans`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |
| `status` | 次のいずれか：`open`, `closed`, `cancelled` | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.count_plans
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_results`

棚卸計画の結果。

閲覧のみ。権限：`view.count_results`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `planId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.count_results
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.count_review`

倉庫で承認待ちの棚卸差異と、その金額。

閲覧のみ。権限：`view.count_review`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.count_review
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_task`

棚卸作業で数えるもの。ブラインドカウントでなければ、システム上の数も表示します。

閲覧のみ。権限：`count.submit`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `taskId` | テキスト (形式 uuid) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.count_task
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 棚卸の作業が見つかりません。
