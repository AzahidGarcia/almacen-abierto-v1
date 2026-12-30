# 容器：LPN、箱子和托盘

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/containers.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：11 · 查询：4

## 命令

### `item.handling_set`

商品的搬运要求：易碎（放上层，绝不压在重物下面）和“单独装箱发货”（不与任何东西混装）。堆码、朝向和 TI×HI 在包装单位里设置（item.uom_set）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `item.handling_set` | 否 | 否 | 是，第 42 步：商品搬运要求 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `fragile` | 是/否 | 否 |
| `shipAlone` | 是/否 | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/item.handling_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

### `lpn.build`

用某个库位的散货码一个托盘（或箱子）：新建 LPN 或使用空的 LPN，放入数量，并按限制检查商品的 TI×HI 方案、高度和重量。数量按所扫条码的单位（扫的是箱码，就是箱数）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.build` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `sku` | 文本 (1 到 64 个字符) | 是 |  |
| `qty` | 数字 (> 0) | 是 |  |
| `lotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `lpnCode` | 文本 (1 到 64 个字符) | 否 |  |
| `typeCode` | 文本 (1 到 64 个字符) | 否 |  |
| `kind` | 以下之一：`pallet`, `box`, `tote`, `cage`, `container` | 否 | `"pallet"` |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.build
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

### `lpn.close`

关闭（缠膜）一个 LPN：不能再放入或取出任何东西，但可以整体移动。托盘会按托盘类型和仓库限制检查高度（实测或按层数计算）和重量（过磅或计算），以及 TI×HI 方案和堆码；箱子检查重量和体积。根据 pallet.limit_check 拦截或只提醒。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.close` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `weightKg` | 数字 (> 0) | 否 |
| `heightCm` | 数字 (> 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.close
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): LPN … 已经关闭。
- `invalid` (422): LPN … 是空的：没有可关闭的内容。

### `lpn.create`

在某库位登记一个空 LPN（托盘、箱子、周转箱、笼车或集装箱），使用扫描的标签或新标签（仓库使用 SSCC 时为 SSCC）。可选择放进另一个 LPN（箱子放到其托盘上）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 否 |
| `typeCode` | 文本 (1 到 64 个字符) | 否 |
| `kind` | 以下之一：`pallet`, `box`, `tote`, `cage`, `container` | 否 |
| `parentLpnCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 类型 … 是 …，不是 …。

### `lpn.dismantle`

拆解一个 LPN：里面的东西（箱子或子 LPN）变成独立的 LPN，它自己的库存散放在同一库位，标签作废。有部分已预留给订单时不能拆。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.dismantle` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.dismantle
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): … 在 … 里，而 … 已关闭：请先重新打开它。

### `lpn.empty`

清空一个 LPN：其库存变为散件（留在同一库位或移到其他库位），容器清空后可再用（周转箱或笼车），或作废其标签。如果里面还有其他 LPN，请先拆开。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.empty` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |  |
| `toLocationCode` | 文本 (1 到 64 个字符) | 否 |  |
| `retire` | 是/否 | 否 | `false` |
| `reason` | 文本 (3 到 300 个字符) | 是 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.empty
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): LPN … 已关闭：要清空请先重新打开。
- `conflict` (409): … 里面有 … 个 LPN（…）：请先拆开。
- `invalid` (422): LPN … 已经是空的。

### `lpn.move`

移动整个 LPN 及其里面的所有东西：扫一次就移动整棵树，并为每笔余额记一条库存流水，保证账实相符。如果有部分已为订单预留，则不能移动。如果它在另一个 LPN 里面，就移动外层的那个（或提示先取出来）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.move` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |  |
| `toLocationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `unnest` | 是/否 | 否 | `false` |
| `reason` | 文本 (3 到 300 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): … 在 … 里：请整体移动 …，或先把 … 取出来。
- `conflict` (409): … 在 … 里，而 … 已关闭：请重新打开它才能取出。
- `invalid` (422): … 已经在 …。

### `lpn.nest`

把一个 LPN 放进另一个 LPN（箱子放上托盘，托盘装进集装箱）。会检查循环嵌套、尺寸、库位、状态和混放。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.nest` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `parentLpnCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.nest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "parentLpnCode": "LPN000001"
  }
}
```

### `lpn.print`

在已登记的打印机上打印 LPN 标签（条码；适用时为带 SSCC 的 GS1-128）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.print` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `printerCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.print
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "printerCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到打印机 "…"。
- `invalid` (422): 标签无效：…

### `lpn.reopen`

重新打开已关闭的 LPN 以更正其内容。已发运或已作废的 LPN 不能重新打开。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.reopen` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.reopen
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): LPN … 未关闭。

### `lpn.unnest`

把一个 LPN 从容纳它的 LPN 中取出（把箱子从托盘上卸下）。它留在同一库位成为散件。外层的 LPN 不能处于关闭状态。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.unnest` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.unnest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不在其他 LPN 里。
- `conflict` (409): … 在 … 里，而 … 已关闭：请重新打开它才能取出。

## 查询（只读）

### `view.lpn`

LPN 树：它属于哪个 LPN、里面装着什么（每一层按商品、批次、效期、序列号、货主和数量列出明细）、尺寸和重量，以及历史记录（结构和库存流水）。

只读。权限：`view.lpn`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpn_label`

LPN 的 ZPL 标签及其预览（SVG），可从浏览器打印。

只读。权限：`view.lpn_label`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.lpn_label
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpns`

仓库的 LPN 列表：可按库位、状态、类型或编码片段筛选，显示每个 LPN 的件数和所含 LPN 数。

只读。权限：`view.lpns`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 否 |  |
| `status` | 以下之一：`active`, `closed`, `shipped`, `void` | 否 |  |
| `kind` | 以下之一：`pallet`, `box`, `tote`, `cage`, `container` | 否 |  |
| `q` | 文本 (最多 64 个字符) | 否 |  |
| `topOnly` | 是/否 | 否 | `true` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.lpns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.pallet_pattern`

某商品在某种托盘上的码盘方案：每层箱数（TI）、层数（HI）、整托件数、高度和重量，受最大高度、最大重量以及箱子的承压能力限制。

只读。权限：`view.pallet_pattern`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `ownerCode` | 文本 (1 到 64 个字符) | 否 |
| `palletTypeCode` | 文本 (1 到 64 个字符) | 是 |
| `warehouseCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.pallet_pattern
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "palletTypeCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是托盘类型。
- `conflict` (409): 打印机 …:… 没有响应。
- `conflict` (409): 无法连接打印机 …:…。
