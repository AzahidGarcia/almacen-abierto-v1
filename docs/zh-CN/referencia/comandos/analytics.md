# 分析与指标

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/analytics.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：0 · 查询：5

## 查询（只读）

### `view.anomalies`

按人员和库位标出异常调整（偏离平均值超过 3 个标准差）。

只读。权限：`report.anomalies`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 1, ≤ 730) | 否 | `30` |
| `threshold` | 数字 (≥ 1.5, ≤ 6) | 否 | `3` |

最小示例（仅必填字段）：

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

按商品的每日需求预测（指数平滑）和建议再订货点。

只读。权限：`report.forecast`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 | 否 |  |
| `historyDays` | 整数 (≥ 14, ≤ 730) | 否 | `90` |
| `horizonDays` | 整数 (≥ 1, ≤ 90) | 否 | `14` |
| `leadTimeDays` | 整数 (≥ 1, ≤ 120) | 否 | `7` |

最小示例（仅必填字段）：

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

仓库指标：满足率、准时率、库存准确率、月台到库位时间和损耗。

只读。权限：`report.kpis`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 1, ≤ 730) | 否 | `30` |

最小示例（仅必填字段）：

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

个人效率：任务数、件数和每个任务的平均分钟数。

只读。权限：`report.productivity`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 1, ≤ 730) | 否 | `30` |

最小示例（仅必填字段）：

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

建议把哪些商品调近：拣得最多的应放在最近的库位。

只读。权限：`report.slotting`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `days` | 整数 (≥ 1, ≤ 730) | 否 | `30` |
| `maxMoves` | 整数 (≥ 1, ≤ 200) | 否 | `20` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.slotting
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
