# location-safety

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/location-safety.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：3 · 查询：2

## 命令

### `rack.set_load_data`

录入货架铭牌数据：每对横梁的承重（统一一个值或每层一个）、货位承重、每片立柱承重、品牌和铭牌编号。货架上没有最大重量的库位，取其所在层按位置均分的值。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `rack.set_load_data` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `aisleCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `levelLoadKg` | 数字 (> 0, ≤ 1000000) 或 空（null） | 否 |
| `levelLoadsKg` | 数字 (> 0, ≤ 1000000) 列表 (最多 30) 或 空（null） | 否 |
| `bayLoadKg` | 数字 (> 0, ≤ 1000000) 或 空（null） | 否 |
| `frameLoadKg` | 数字 (> 0, ≤ 1000000) 或 空（null） | 否 |
| `manufacturer` | 文本 (最多 120 个字符) 或 空（null） | 否 |
| `plateReference` | 文本 (最多 120 个字符) 或 空（null） | 否 |

最小示例（仅必填字段）：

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

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到货架 …-…。
- `invalid` (422): 你给了 … 层的承重，而货架有 … 层。

### `safety_exception.grant`

主管填写原因后可以批准：某条政策性安全规范（按高度或层级限制重货、堆码高度、缺少数据）在若干小时、若干次使用内不阻止向某库位移动，可针对某个商品或任意商品。物理限制（货架承重、库位重量或体积、放不下、搬运设备的按高度承重）没有例外。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `safety_exception.grant` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `rule` | 文本 (1 到 40 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 否 |  |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |  |
| `reason` | 文本 (10 到 500 个字符) | 是 |  |
| `hours` | 整数 (≥ 1, ≤ 72) | 否 | `8` |
| `maxUses` | 整数 (≥ 1, ≤ 100) | 否 | `1` |

最小示例（仅必填字段）：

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

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): “…”是物理限制：绝不能超出，也没有例外。请换一个库位；如果是数据有误，请更正主数据。
- `invalid` (422): 规范“…”不允许例外。允许例外的有：…。

### `safety_exception.revoke`

在安全例外到期或被使用之前撤销它。会连同原因记入审计。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `safety_exception.revoke` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (5 到 300 个字符) | 是 |

最小示例（仅必填字段）：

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

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该异常。

## 查询（只读）

### `view.location_safety`

不移动任何东西，检查某商品的一定数量能否按所有规则（容量、货架承重和安全规范）放进某库位。说明放入的实物单位（件、箱或托盘及其尺寸）、库位的高度和层级、拒绝它的规则（如有）、是否允许例外，以及缺少数据的提示。

只读。权限：`view.location_safety`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `locationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 否 |
| `qty` | 数字 (> 0) | 是 |

最小示例（仅必填字段）：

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

某仓库的安全例外：谁批准、原因、用了几次以及是否仍有效。

只读。权限：`view.safety_exceptions`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9._/-]+$`) | 是 |  |
| `onlyLive` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.safety_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
