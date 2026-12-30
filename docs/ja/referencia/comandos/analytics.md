# 分析と指標

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src/modules/analytics.ts`）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

[リファレンスの目次](README.md) · コマンド：0 · クエリ：5

## 照会（閲覧のみ）

### `view.anomalies`

担当者・ロケーションごとに、通常から外れた在庫調整（平均から標準偏差3つ超）を示します。

閲覧のみ。権限：`report.anomalies`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 1, ≤ 730) | いいえ | `30` |
| `threshold` | 数値 (≥ 1.5, ≤ 6) | いいえ | `3` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.anomalies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.forecast`

品目ごとの日次需要予測（指数平滑法）と推奨発注点。

閲覧のみ。権限：`report.forecast`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `sku` | テキスト | いいえ |  |
| `historyDays` | 整数 (≥ 14, ≤ 730) | いいえ | `90` |
| `horizonDays` | 整数 (≥ 1, ≤ 90) | いいえ | `14` |
| `leadTimeDays` | 整数 (≥ 1, ≤ 120) | いいえ | `7` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.forecast
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.kpis`

倉庫の指標：達成率、時間どおり、在庫精度、バースからロケーションまでの時間、ロス。

閲覧のみ。権限：`report.kpis`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 1, ≤ 730) | いいえ | `30` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.kpis
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.productivity`

担当者ごとの生産性：作業数、数量、作業あたりの平均分数。

閲覧のみ。権限：`report.productivity`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 1, ≤ 730) | いいえ | `30` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.productivity
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.slotting`

手前に寄せる品目を提案します：最もよくピッキングされるものは、最も近いロケーションに置くべきです。

閲覧のみ。権限：`report.slotting`。

| 項目 | 種類 | 必須 | デフォルト |
|---|---|---|---|
| `warehouseCode` | テキスト (1～64文字) | はい |  |
| `days` | 整数 (≥ 1, ≤ 730) | いいえ | `30` |
| `maxMoves` | 整数 (≥ 1, ≤ 200) | いいえ | `20` |

最小の例（必須項目のみ）：

```http
POST /api/queries/view.slotting
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
