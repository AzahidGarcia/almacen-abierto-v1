# 包装与发运

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/packing.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：9 · 查询：3

## 命令

### `carton.type_set`

登记或更新目录中的容器类型（箱子、周转箱、笼车、托盘或集装箱）：内部尺寸（托盘为台面长宽和空托盘高度）、最大重量、自重、装货后最大高度以及尺寸的来源。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `carton.type_set` | 否 | 否 | 是，第 15 步：箱型和托盘类型 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (1 到 64 个字符) | 是 |  |
| `name` | 文本 (1 到 80 个字符) | 是 |  |
| `kind` | 以下之一：`box`, `pallet`, `tote`, `cage`, `container` | 否 | `"box"` |
| `lengthCm` | 数字 (> 0) | 是 |  |
| `widthCm` | 数字 (> 0) | 是 |  |
| `heightCm` | 数字 (> 0) | 是 |  |
| `maxWeightKg` | 数字 (> 0) | 是 |  |
| `tareKg` | 数字 (≥ 0) | 否 | `0` |
| `maxLoadHeightCm` | 数字 (> 0) | 否 |  |
| `overhangCm` | 数字 (≥ 0) | 否 | `0` |
| `nestRank` | 整数 (≥ 1, ≤ 9) | 否 |  |
| `standard` | 文本 (最多 600 个字符) | 否 |  |
| `archive` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/carton.type_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "lengthCm": 1,
    "widthCm": 1,
    "heightCm": 1,
    "maxWeightKg": 1
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 装货后最大高度（… cm）必须大于空托盘高度（… cm）。

### `pack.finish`

通过盲核完成订单包装：所有已拣货物都必须扫描进已关闭的箱子。缺了或多了会说明是什么。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.finish` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.finish
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 包装与拣货不一致。…。

### `pack.move`

重新包装：把件从一个箱子移到同一订单的另一个箱子（两个都处于打开状态）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.move` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `fromContainerId` | 文本 (格式 uuid) | 是 |
| `toContainerId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.move
Content-Type: application/json

{
  "input": {
    "fromContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 只能在同一订单的箱子之间重新包装。
- `conflict` (409): 箱子 … 不是打开状态。

### `pack.nest`

把箱子放到一个打开的托盘上（不指定托盘就作为散箱）。会检查哪些能拼在同一托盘（订单、客户和停靠点）、放在第几层、下面的货能否承受堆码，以及重货是否在下面。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.nest` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |  |
| `palletCode` | 文本 (1 到 64 个字符) 或 空（null） | 否 | `null` |
| `layer` | 整数 (> 0) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.nest
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 托盘不能叠放在另一个托盘上。
- `conflict` (409): 箱子 … 状态为 …。
- `conflict` (409): 箱子 … 在已关闭的托盘 … 上：要拿下来请先重新打开托盘。

### `pack.remove`

从打开的箱子里取出货品（部分拆包）。原来的行在历史中标为作废。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.remove` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |
| `sku` | 文本 (1 到 64 个字符) | 是 |
| `qty` | 数字 (> 0) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.remove
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

### `pack.reopen`

重新打开已关闭的箱子或托盘（例如更正内容）。已发运的箱子不能重新打开。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.reopen` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.reopen
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 箱子 … 状态为 …：只有已关闭的箱子才能重新打开。

### `pack.suggest`

建议用目录中的哪些箱型包装订单的已拣货物：按体积、尺寸和重量，不混放不同温度或不兼容的风险类别，单独装箱的单独装，并给出摆放顺序（重下轻上）。不改变任何东西。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.suggest` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.suggest
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 该订单没有等待包装的已拣货物。
- `invalid` (422): 箱型目录里没有箱型：请先登记。

### `pack.unpack`

拆开整个箱子（已打开或已关闭）：内容恢复为已拣未包装，箱子作废。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pack.unpack` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `containerId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 200 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/pack.unpack
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 箱子 … 状态为 …。

### `pallet.rule_set`

客户或承运商对托盘的限制：托盘类型、最大高度和最大重量（含托盘本身），以及是否接受混合托盘。关闭托盘时检查，同时检查托盘类型和仓库的限制；以最严格的为准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `pallet.rule_set` | 否 | 否 | 是，第 18 步：按客户或承运商的托盘规则 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `partnerKind` | 以下之一：`customer`, `carrier` | 是 |  |
| `partnerCode` | 文本 (1 到 64 个字符) | 是 |  |
| `palletTypeCode` | 文本 (1 到 64 个字符) | 否 |  |
| `maxHeightCm` | 数字 (> 0) | 否 |  |
| `maxWeightKg` | 数字 (> 0) | 否 |  |
| `allowMixedItems` | 是/否 | 否 | `true` |
| `note` | 文本 (最多 300 个字符) | 否 |  |
| `archive` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/pallet.rule_set
Content-Type: application/json

{
  "input": {
    "partnerKind": "customer",
    "partnerCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是托盘类型。

## 查询（只读）

### `view.carton_types`

容器类型目录：箱子、周转箱、笼车、托盘和集装箱，含尺寸、重量和来源。

只读。权限：`view.carton_types`。

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/queries/view.carton_types
Content-Type: application/json

{
  "input": {}
}
```

### `view.packing_list`

订单的装箱单（用于打印）：箱子、托盘及其内容，含批次和序列号。

只读。权限：`view.packing_list`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.packing_list
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.pallet_plan`

为一个或多个订单（同一停靠点）建议的出库码盘方案：按商品的整托及其 TI×HI，以及重下轻上的混合托盘，并对照托盘类型、仓库和客户的限制。

只读。权限：`view.pallet_plan`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `orderIds` | 文本 (格式 uuid) 列表 (最少 1, 最多 200) | 是 |
| `palletTypeCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.pallet_plan
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "palletTypeCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 有订单找不到。
- `invalid` (422): 这些订单来自不同仓库。
- `invalid` (422): … 不是托盘类型。
