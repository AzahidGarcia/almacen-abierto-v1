# location-safety

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/location-safety.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：3 · クエリ：2

## コマンド

### `rack.set_load_data`

ラックのメーカー銘板のデータを入力します：ビーム1対あたりの耐荷重（共通または段ごと）、ベイの耐荷重、フレームの耐荷重、銘板のメーカーと番号。最大重量のないラックのロケーションには、その段の値を位置数で割った値が入ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `rack.set_load_data` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `aisleCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `code` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `levelLoadKg` | 数値 (> 0, ≤ 1000000) または 空（null） | いいえ |
| `levelLoadsKg` | 数値 (> 0, ≤ 1000000)のリスト (最大 30) または 空（null） | いいえ |
| `bayLoadKg` | 数値 (> 0, ≤ 1000000) または 空（null） | いいえ |
| `frameLoadKg` | 数値 (> 0, ≤ 1000000) または 空（null） | いいえ |
| `manufacturer` | テキスト (120文字以内) または 空（null） | いいえ |
| `plateReference` | テキスト (120文字以内) または 空（null） | いいえ |

最小の例（必須項目のみ）：

```http
POST /api/commands/rack.set_load_data
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): ラック…-…が見つかりません。
- `invalid` (422): …段分の耐荷重が入力されましたが、ラックは…段です。

### `safety_exception.grant`

監督者が理由付きで、方針上の安全基準（高さや段による重量物の上段禁止、積み付け高さ、データ不足）がロケーションへの移動を止めないよう承認します：特定の品目またはすべてについて、数時間と使用回数の範囲で。物理的な限界（ラックの積載、ロケーションの重量・容積、収まらない、荷役機器の高さごとの重量）に例外はありません。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `safety_exception.grant` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `rule` | テキスト (1～40文字) | はい |  |
| `sku` | テキスト (1～64文字) | いいえ |  |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |  |
| `reason` | テキスト (10～500文字) | はい |  |
| `hours` | 整数 (≥ 1, ≤ 72) | いいえ | `8` |
| `maxUses` | 整数 (≥ 1, ≤ 100) | いいえ | `1` |

最小の例（必須項目のみ）：

```http
POST /api/commands/safety_exception.grant
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "rule": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `invalid` (422): 「…」は物理的な上限です。決して超えることはなく、例外もありません。別のロケーションを使うか、データが間違っている場合はマスターを修正してください。
- `invalid` (422): 基準「…」は例外を認めません。例外を認めるもの：…。

### `safety_exception.revoke`

期限切れや使用の前に安全の例外を取り下げます。理由とともに監査ログに残ります。

| 権限 | 別の人の承認 | 破壊的 | ファイルから取り込み | レイヤー |
|---|---|---|---|---|
| `safety_exception.revoke` | いいえ | いいえ | いいえ | core |

| 項目 | 種類 | 必須 |
|---|---|---|
| `id` | テキスト (形式 uuid) | はい |
| `reason` | テキスト (5～300文字) | はい |

最小の例（必須項目のみ）：

```http
POST /api/commands/safety_exception.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

コードから読み取れるエラー（共通ルールやデータベースによるものなど、ほかにもある場合があります）：

- `not_found` (404): 例外が見つかりません。

## 照会（閲覧のみ）

### `view.location_safety`

何も動かさずに、品目のある数量がすべてのルール（容量、ラックの積載、安全基準）のもとでロケーションに入るかを確認します。入る物理単位（バラ、ケース、パレットとその寸法）、ロケーションの高さと段、拒否するルール（あれば）、例外を認めるか、不足データの警告を示します。

閲覧のみ。権限：`view.location_safety`。

| 項目 | 種類 | 必須 |
|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `locationCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |
| `sku` | テキスト (1～64文字) | はい |
| `ownerCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | いいえ |
| `qty` | 数値 (> 0) | はい |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.location_safety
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

### `view.safety_exceptions`

倉庫の安全上の例外：誰が、なぜ承認したか、使われた回数、まだ有効かどうか。

閲覧のみ。権限：`view.safety_exceptions`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字, パターン `^[A-Za-z0-9._/-]+$`) | はい |  |
| `onlyLive` | はい・いいえ | いいえ | `false` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.safety_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
