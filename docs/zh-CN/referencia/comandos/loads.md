# 装车

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/loads.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：15 · 查询：3

## 命令

### `load.assign`

把订单分配到装车单的一个停靠点，可按订单号或扫描其中一个容器。一个订单整单装在同一个装车单上。会检查车辆容量。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.assign` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `stopSequence` | 整数 (> 0) | 是 |
| `orders` | 对象数组 列表 (最少 1, 最多 500) | 是 |
| `orders[].orderNumber` | 文本 (1 到 64 个字符) | 否 |
| `orders[].containerCode` | 文本 (1 到 64 个字符) | 否 |
| `orders[].volumeM3` | 数字 (≥ 0) | 否 |
| `orders[].palletPositions` | 数字 (≥ 0) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.assign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stopSequence": 1,
    "orders": [
      {}
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 装车单 … 中找不到停靠点 …。
- `not_found` (404): 本仓库找不到订单 "…"。
- `invalid` (422): 订单“…”属于多个货主：请扫描它的一个容器来分配。
- `not_found` (404): 本仓库找不到容器 "…"。
- `conflict` (409): 订单 … 状态为 …：不能装车。
- `conflict` (409): 订单 … 已在这个装车单上（停靠点 …）。
- `conflict` (409): 订单 … 已在装车单 … 上（停靠点 …）。请先从那里移除。

### `load.cancel`

取消一个尚未离开的装车单。其订单和容器可用于其他装车单（仍在备货中）。如果车上已有货，需要审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.cancel` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.cancel
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.change_dock`

更改装车单的月台（例如货车换了门）。已装的货仍在车上。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.change_dock` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `dockLocationCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.change_dock
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "dockLocationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 装车单已在月台 …。

### `load.change_vehicle`

更改车辆（类型、容量、挂车或车牌）。如果车上已有容器，需要在新车辆上重新扫描。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.change_vehicle` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `vehicleType` | 以下之一：`dry_van`, `reefer`, `flatbed`, `van` | 否 |
| `maxWeightKg` | 数字 (> 0) | 否 |
| `maxVolumeM3` | 数字 (> 0) | 否 |
| `maxPalletPositions` | 整数 (> 0) | 否 |
| `trailerNumber` | 文本 (最多 40 个字符) | 否 |
| `plates` | 文本 (最多 20 个字符) | 否 |
| `trailerId` | 文本 (格式 uuid) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.change_vehicle
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.close`

用封签号关闭装车单。缺容器时不能关闭，除非部分关闭并说明原因、由另一个人批准。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.close` | 可能需要 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `sealNumber` | 文本 (最多 40 个字符) | 否 |
| `partialReason` | 文本 (3 到 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.close
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 请录入封签号以关闭装车单。
- `invalid` (422): 封签“…”的格式不符合预期。请核对封签上印的号码。
- `conflict` (409): 封签 … 已用于装车单 …。封签不能重复使用：请核对号码。
- `conflict` (409): 封签 … 在重新打开这个装车单时已作废：请用新封签。
- `conflict` (409): 车上没有任何容器：没有可关闭的。
- `conflict` (409): 无法关闭：… 请把它们装上车，或者如果已经商定，就按部分关闭并填写原因（需要审批）。
- `conflict` (409): 订单不能拆开发运：… 请把缺的装上车，或把该订单的货卸下来。

### `load.create`

规划一张装车单：承运商、车型及其容量、挂车或车牌、月台、发车时间窗和停靠点。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `loadNumber` | 文本 (1 到 64 个字符) | 否 |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `vehicleType` | 以下之一：`dry_van`, `reefer`, `flatbed`, `van` | 否 | `"dry_van"` |
| `maxWeightKg` | 数字 (> 0) | 否 |  |
| `maxVolumeM3` | 数字 (> 0) | 否 |  |
| `maxPalletPositions` | 整数 (> 0) | 否 |  |
| `trailerNumber` | 文本 (最多 40 个字符) | 否 |  |
| `plates` | 文本 (最多 20 个字符) | 否 |  |
| `driverName` | 文本 (最多 120 个字符) | 否 |  |
| `dockLocationCode` | 文本 (1 到 64 个字符) | 否 |  |
| `departureFrom` | 文本 (格式 date-time) | 否 |  |
| `departureTo` | 文本 (格式 date-time) | 否 |  |
| `notes` | 文本 (最多 500 个字符) | 否 |  |
| `stops` | 对象数组 列表 (最多 100) | 否 | `[]` |
| `stops[].sequence` | 整数 (> 0) | 否 |  |
| `stops[].name` | 文本 (1 到 120 个字符) | 是 |  |
| `stops[].customerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `stops[].shipTo` | 对象 | 否 | `{}` |
| `stops[].shipTo.name` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.contact` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.phone` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.street` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.city` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.state` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.postalCode` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.country` | 文本 (最多 200 个字符) | 否 |  |
| `stops[].shipTo.reference` | 文本 (最多 200 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/load.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 出发时间窗的结束早于开始。
- `conflict` (409): 装车单 … 已存在。

### `load.reopen`

重新打开尚未发车的已关闭装车单。封签视为已破坏（记入历史）。需要原因和审批。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.reopen` | 可能需要 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.reopen
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.scan`

扫描一个容器（箱子或托盘）装上车。拒绝属于其他装车单、未就绪或重复的容器，并检查停靠点顺序。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.scan` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `containerCode` | 文本 (1 到 64 个字符) | 是 |
| `dockLocationCode` | 文本 (1 到 64 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.scan
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 你在月台 …，但装车单 … 在另一个月台。
- `not_found` (404): 找不到容器 "…"。
- `conflict` (409): 容器 … 已装在装车单 … 上：不属于这辆车。
- `conflict` (409): 容器 … 没有分配到任何装车单。请主管分配它的订单。
- `conflict` (409): 容器 … 属于装车单 …（停靠点 …）：不要装上这辆车。
- `conflict` (409): 容器 … 仍是打开的：装车前请在包装处关闭。
- `conflict` (409): 容器 … 已发运。
- `conflict` (409): 容器 … 还没准备好：…

### `load.ship`

发运一个已关闭的装车单：按每个停靠点和货主调用订单发运，并通知各停靠点的明细（EDI 856）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.ship` | 否 | 否 | 否 | core → plugin |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.ship
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 关闭后有变动：… 请重新打开装车单检查。
- `conflict` (409): 装车单没有可发运的订单。

### `load.start`

在扫码枪上开始装车：扫描装车单和所在月台。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.start` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `loadNumber` | 文本 (1 到 64 个字符) | 是 |
| `dockLocationCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "loadNumber": "DOC-1001",
    "dockLocationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 本仓库找不到装车单 "…"。
- `conflict` (409): 装车单 … 在月台 …，不在 …。如果货车换了位置，请主管更改月台。

### `load.stop_add`

给装车单添加一个停靠点（送货点）。顺序即送货顺序：1 最先送。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.stop_add` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |  |
| `sequence` | 整数 (> 0) | 否 |  |
| `name` | 文本 (1 到 120 个字符) | 是 |  |
| `customerCode` | 文本 (1 到 64 个字符) | 否 |  |
| `shipTo` | 对象 | 否 | `{}` |
| `shipTo.name` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.contact` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.phone` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.street` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.city` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.state` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.postalCode` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.country` | 文本 (最多 200 个字符) | 否 |  |
| `shipTo.reference` | 文本 (最多 200 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/load.stop_add
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "name": "Nombre de ejemplo"
  }
}
```

### `load.stop_resequence`

更改停靠点的送货顺序。只能在装容器之前，因为它决定哪些货放在最里面。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.stop_resequence` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `sequences` | 整数 (> 0) 列表 (最少 1, 最多 100) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.stop_resequence
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sequences": [
      1
    ],
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 已有 … 个容器在车上：现在改顺序会导致送货被挡住。请先卸下来。
- `invalid` (422): 请按新顺序列出当前全部停靠点（…），不要重复。

### `load.unassign`

从装车单中移除一个订单（需填原因）。如果已有容器装上车，必须先卸下。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.unassign` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `orderNumber` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.unassign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderNumber": "DOC-1001",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 装车单 … 里找不到订单 …。
- `conflict` (409): 订单 … 有容器在车上（…）：请先卸下。

### `load.unload_container`

卸下已装上的容器（部分卸货）。记录谁、何时、为什么。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.unload_container` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |  |
| `containerCode` | 文本 (1 到 64 个字符) | 是 |  |
| `reason` | 文本 (3 到 300 个字符) | 是 |  |
| `removeOrder` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/load.unload_container
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 装车单 … 上找不到容器 …。
- `conflict` (409): 订单还有 … 个容器在车上：要把它从装车单移除，也要把这些卸下来。

### `load.update`

更改尚未离开的装车单的承运商、司机、出发时间窗或备注。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `load.update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `driverName` | 文本 (最多 120 个字符) | 否 |
| `departureFrom` | 文本 (格式 date-time) | 否 |
| `departureTo` | 文本 (格式 date-time) | 否 |
| `notes` | 文本 (最多 500 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/load.update
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 出发时间窗的结束早于开始。

## 查询（只读）

### `view.load`

装车单详情：停靠点、订单、容器（已装或待装）、重量和容量。

只读。权限：`view.load`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.load
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该装车单。

### `view.load_documents`

装车单的打印单据：载货清单、运单 / bill of lading，以及给叉车司机的装车清单（HTML 和文本）。

只读。权限：`view.load_documents`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `loadId` | 文本 (格式 uuid) | 是 |
| `document` | 以下之一：`manifest`, `bol`, `loading_list` | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.load_documents
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "document": "manifest"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该装车单。

### `view.loads`

某仓库的装车单及其装车进度。

只读。权限：`view.loads`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 文本 | 否 |  |
| `limit` | 整数 (≥ 1, ≤ 1000) | 否 | `200` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.loads
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
