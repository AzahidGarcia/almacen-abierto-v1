# 场院

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/patio.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：20 · 查询：6

## 命令

### `yard.area_create`

创建场院区域：入口、出口、停车、空车或清洗。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.area_create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `code` | 文本 (1 到 64 个字符) | 是 |
| `name` | 文本 (1 到 80 个字符) | 是 |
| `kind` | 以下之一：`entry`, `exit`, `parking`, `empty`, `wash` | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.area_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "entry"
  }
}
```

### `yard.check_in`

门岗入场：登记车辆、司机、车牌和封签；关联其预约（预约变为进行中）并分配停车位。如果有不符（无预约、时间外、封签不同），按设置转为等待或扣留。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.check_in` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `number` | 文本 (1 到 40 个字符) | 是 |  |
| `kind` | 以下之一：`trailer`, `container`, `tractor`, `truck` | 否 | `"trailer"` |
| `loadState` | 以下之一：`loaded`, `empty` | 是 |  |
| `refrigerated` | 是/否 | 否 | `false` |
| `driverName` | 文本 (最多 120 个字符) | 否 |  |
| `plate` | 文本 (最多 20 个字符) | 否 |  |
| `sealNumber` | 文本 (1 到 40 个字符) | 否 |  |
| `appointmentId` | 文本 (格式 uuid) | 否 |  |
| `appointmentReference` | 文本 (最多 100 个字符) | 否 |  |
| `slotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `note` | 文本 (最多 500 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.check_in
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到承运商 "…"。
- `conflict` (409): 车辆 … 已在 … 的场院内（…，自 … 起）。如果它没登记就离开了，请先登记离场。
- `not_found` (404): 本仓库找不到该预约。
- `not_found` (404): 找不到参考号为 "…" 的待到预约。
- `conflict` (409): 预约 … …：请重新预约或按无预约入场。
- `conflict` (409): … 这种情况下本仓库不允许进场。
- `not_found` (404): 找不到停车位 "…"。
- `conflict` (409): 停车位 … 被 … 占用。
- `conflict` (409): 停车位 … 已为另一个移动预留。

### `yard.check_out`

经门岗出场。重车只有在装车单已关闭、封签已登记（读到的必须一致）时才能出场；空车无需封签出场。被扣留或预约仍有效时不能出场。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.check_out` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `sealNumber` | 文本 (1 到 40 个字符) | 否 |
| `leaveLoadedReason` | 文本 (3 到 300 个字符) | 否 |
| `driverName` | 文本 (最多 120 个字符) | 否 |
| `plate` | 文本 (最多 20 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.check_out
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 车辆 … 被扣留：…。离场前请先放行。
- `conflict` (409): 车辆 … 的装车单 … 仍未关闭：离场前请关闭。
- `conflict` (409): 车辆 … 运来的货还在车上：请卸货，或说明重车离场的原因（拒收、退货）。
- `conflict` (409): 车辆 … 是重车但没有登记封签：请加封（yard.seal_record apply）。
- `invalid` (422): 扫描车辆 … 的封签。
- `conflict` (409): 读到的封签 … 与登记的 … 不一致：放行前请检查。
- `conflict` (409): 预约 … 仍在进行中：离场前请关闭（dock.update）。

### `yard.correct_location`

当系统记录的位置不对时（录入错误或移动未登记），更正车辆所在位置。记入日志并注明原因。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.correct_location` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `placeCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.correct_location
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "placeCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 系统记录 … 在 …。
- `conflict` (409): … 已登记了车辆 …：请先更正那一条。

### `yard.door_block`

封闭一个月台门（坡道损坏、清洁、维护）。取消前往该门的移动。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.door_block` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `doorCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.door_block
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到月台门 "…"。
- `conflict` (409): 月台门 … 已经封闭：…。

### `yard.door_set`

新增或修改月台门：方向（入库、出库或两者）以及是否冷藏。月台门是一个已存在的月台库位。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.door_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `locationCode` | 文本 (1 到 64 个字符) | 是 |  |
| `direction` | 以下之一：`inbound`, `outbound`, `both` | 否 | `"both"` |
| `refrigerated` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.door_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): … 不是月台库位（收货、发运或备货）。
- `conflict` (409): 已有名为 … 的场院停车位。

### `yard.door_unblock`

开放一个已封闭的月台门。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.door_unblock` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `doorCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.door_unblock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到月台门 "…"。
- `conflict` (409): 月台门 … 没有封闭。

### `yard.hold`

扣留一辆车（检查、单证、封签可疑）：放行前不能去月台门，也不能出场。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.hold` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.hold
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 车辆 … 已被扣留：…。

### `yard.load_update`

与卡车装车单的关联：装车模块通知装车单号以及它是打开（loading）还是已关闭（closed）。关闭后车辆标为重车。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.load_update` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `loadReference` | 文本 (1 到 100 个字符) | 是 |
| `status` | 以下之一：`loading`, `closed`, `none` | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.load_update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadReference": "texto",
    "status": "loading"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 牵引车不装货。
- `conflict` (409): 车辆 … 的装车单 … 还未关闭。

### `yard.mark_no_shows`

把预约时间加上宽限时间已过的待到预约标为“未到”（在每个班次结束时运行，或通过定时任务运行）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.mark_no_shows` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.mark_no_shows
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `yard.move_cancel`

取消一个待处理的移动，并释放预留的目的地。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.move_cancel` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.move_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该移动已关闭。

### `yard.move_claim`

挪车司机接下一个移动：移动分配给本人，并开始计时。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.move_claim` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.move_claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 该移动已关闭。
- `conflict` (409): 这个移动已被别人接走。

### `yard.move_confirm`

挪车司机扫描车辆、取车位置和停放位置来确认一次移动。拒绝被占用或封闭的月台门；目的地与任务不同时要求说明原因。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.move_confirm` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `taskId` | 文本 (格式 uuid) | 否 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `fromCode` | 文本 (1 到 64 个字符) | 否 |
| `toCode` | 文本 (1 到 64 个字符) | 是 |
| `overrideReason` | 文本 (3 到 300 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.move_confirm
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "toCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 车辆 … 不在 …：系统记录它在 …。如果它确实在那里，请更正其位置（yard.correct_location）后再确认。
- `invalid` (422): 扫描你接车的位置（系统记录它在 …）。
- `conflict` (409): 车辆 … 已在 …。
- `conflict` (409): 这个任务不属于车辆 …，或已关闭。
- `conflict` (409): 这个移动已分配给别人。
- `conflict` (409): 目的地不对：任务指定的是 …，你扫描的是 …。请送到 …，或说明更改原因。
- `conflict` (409): 没有移动 … 的任务，而本仓库不允许无任务移库。
- `conflict` (409): 月台门 … 已为车辆 … 预留。
- `conflict` (409): 停车位 … 被 … 占用。
- `conflict` (409): 停车位 … 已为车辆 … 预留。

### `yard.move_release`

挪车司机释放一个移动，让别人来接。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.move_release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `taskId` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.move_release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 这个移动没有被接。
- `conflict` (409): 这个移动在别人手上。

### `yard.move_request`

给挪车司机创建任务：把车辆挪到月台门或停车位。toDoorCode="auto" 时会建议合适的空闲月台门（方向、冷藏、预约的门）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.move_request` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `number` | 文本 (1 到 40 个字符) | 是 |  |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |  |
| `toDoorCode` | 文本 (1 到 64 个字符) | 否 |  |
| `toSlotCode` | 文本 (1 到 64 个字符) | 否 |  |
| `priority` | 整数 (≥ 1, ≤ 99) | 否 | `50` |
| `note` | 文本 (最多 300 个字符) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.move_request
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 车辆 … 已有一个待处理的移动：请完成或取消它。
- `conflict` (409): 没有可供 … 使用的空闲月台门（方向和类型合适、未锁定也未预留）。
- `not_found` (404): 找不到月台门 "…"。
- `conflict` (409): 月台门 … 已经为车辆 … 预留。
- `conflict` (409): 车辆 … 已在月台门 …。
- `not_found` (404): 找不到停车位 "…"。
- `conflict` (409): 停车位 … 被 … 占用。
- `conflict` (409): 停车位 … 已经为车辆 … 预留。
- `not_found` (404): 找不到该场院挪车任务。

### `yard.release`

放行等待中或被扣留的车辆（例如检查封签之后），使其可以去月台门。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.release` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 车辆 … 既未在等待也未被扣留。

### `yard.seal_record`

登记封签：verify = 比对读到的和登记的（不一致则冻结）；apply = 装车完成时打新封签；remove = 为卸货而剪断；broken = 到达时已破损（冻结）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.seal_record` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `action` | 以下之一：`verify`, `apply`, `remove`, `broken` | 是 |
| `sealNumber` | 文本 (1 到 40 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.seal_record
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "action": "verify"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 扫描封签号。

### `yard.set_load_state`

更改车辆是重车还是空车（例如卸完货时）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.set_load_state` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `number` | 文本 (1 到 40 个字符) | 是 |
| `carrierCode` | 文本 (1 到 64 个字符) | 否 |
| `loadState` | 以下之一：`loaded`, `empty` | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.set_load_state
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 牵引车不装货。

### `yard.slot_archive`

归档场院的一个停车位。上面有车辆或有车辆正往那里移动时不能归档。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.slot_archive` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `slotCode` | 文本 (1 到 64 个字符) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.slot_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "slotCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到停车位 "…"。
- `conflict` (409): 停车位 … 已经归档。
- `conflict` (409): 停车位 … 上有车辆 …：归档前先挪走。
- `conflict` (409): 有一个待处理的移动正前往停车位 …。

### `yard.slot_create`

在场院某区域创建停车位（一个或多个编码）。停车位不能与仓库库位同名。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `yard.slot_create` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `areaCode` | 文本 (1 到 64 个字符) | 是 |  |
| `codes` | 文本 (1 到 64 个字符) 列表 (最少 1, 最多 300) | 是 |  |
| `refrigerated` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/commands/yard.slot_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "areaCode": "CODIGO-1",
    "codes": [
      "texto"
    ]
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到场院区域 "…"。
- `invalid` (422): 区域 … 已归档。
- `invalid` (422): 列表中有重复的停车位编码。
- `conflict` (409): 已有使用这些编码的库位：…。

## 查询（只读）

### `view.yard`

场院地图：各区域及其停车位、月台门及其状态（空闲、占用、已预留、锁定），以及门岗处的车辆。

只读。权限：`view.yard`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.yard
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_alerts`

场院提醒：停留过久、滞留计时中、预约未到、被扣留和等待中、月台门上车辆不对、车辆所在月台门与预约不同、预约已结束但车辆仍在门上，以及有车辆的封闭月台门。

只读。权限：`view.yard_alerts`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.yard_alerts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_equipment`

场院内的车辆（也可包括已离场的），含停留时长、免费时间和滞留分钟数。

只读。权限：`view.yard_equipment`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `includeDeparted` | 是/否 | 否 | `false` |
| `days` | 整数 (≥ 1, ≤ 365) | 否 | `7` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.yard_equipment
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_history`

场院日志：车辆（或整个场院）的入场、移动、封签、扣留和离场。

只读。权限：`view.yard_history`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `number` | 文本 (1 到 40 个字符) | 否 |  |
| `days` | 整数 (≥ 1, ≤ 365) | 否 | `7` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.yard_history
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_moves`

场院挪车任务：待处理（按优先级）或最近完成的。

只读。权限：`view.yard_moves`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |  |
| `status` | 以下之一：`active`, `done`, `cancelled` | 否 | `"active"` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.yard_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_my_moves`

挪车司机已领取或可领取的挪车任务，按 RF 页面的任务格式列出。

只读。权限：`yard.move_confirm`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符) | 是 |
| `kind` | 文本 | 否 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.yard_my_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
