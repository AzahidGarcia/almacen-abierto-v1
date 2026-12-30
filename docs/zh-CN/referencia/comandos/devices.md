# 外部设备

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src/modules/devices.ts`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

[参考索引](README.md) · 命令：13 · 查询：6

## 命令

### `device.archive`

归档一台设备：其令牌立即失效，待执行的指令被取消。不会删除任何内容。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 是（计入突发冻结；其审批需要 MFA） | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |
| `reason` | 文本 (3 到 300 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/device.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `device.command_ack`

设备确认（ok）或拒绝（附原因）一条指令。仅供路由 POST /api/devices/commands/:id/ack 使用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.io` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `commandId` | 文本 (格式 uuid) | 是 |
| `ok` | 是/否 | 是 |
| `reason` | 文本 (最多 200 个字符) | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/device.command_ack
Content-Type: application/json

{
  "input": {
    "commandId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "ok": false
  }
}
```

### `device.commands_take`

设备（或其网关）取走待执行的指令；指令标为已发送。仅供路由 GET /api/devices/commands 使用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.io` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `limit` | 整数 (≥ 1, ≤ 100) | 否 | `50` |

最小示例（仅必填字段）：

```http
POST /api/commands/device.commands_take
Content-Type: application/json

{
  "input": {}
}
```

### `device.dispatch_robots`

把来自机器人区域的上架、补货和移库任务发给机器人车队（设置 devices.robot_fleet）。由后台进程运行。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `limit` | 整数 (≥ 1, ≤ 500) | 否 | `100` |

最小示例（仅必填字段）：

```http
POST /api/commands/device.dispatch_robots
Content-Type: application/json

{
  "input": {}
}
```

### `device.event`

设备上报一个契约内的事件（扫描、称重、RFID、分流、亮灯、语音、机器人……）。仅供路由 POST /api/devices/events 使用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.io` | 否 | 否 | 否 | core |

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/commands/device.event
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "deviceCode": "CODIGO-1",
    "at": "2026-01-15T08:00:00Z",
    "type": "heartbeat"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `forbidden` (403): 该事件属于另一台设备。

### `device.exception_resolve`

关闭一个设备异常（分流失败、指令过期、机器人出错），并说明处理方式。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.resolve` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |
| `resolution` | 文本 (3 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/device.exception_resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该异常。
- `conflict` (409): 该异常已经关闭。

### `device.expire_commands`

把没有设备按时确认的指令标为过期，并为每条指令开一个异常。由后台进程每隔几秒运行一次。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 否 | 否 | core |

无输入数据。

最小示例（仅必填字段）：

```http
POST /api/commands/device.expire_commands
Content-Type: application/json

{
  "input": {}
}
```

### `device.register`

登记一台外部设备（扫描器、打印机、电子秤、RFID、输送带、分拣机、语音、亮灯、机器人）。只返回一次令牌。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |  |
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |  |
| `name` | 文本 (1 到 120 个字符) | 是 |  |
| `kind` | 以下之一：`scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other` | 是 |  |
| `protocol` | 以下之一：`keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050` | 是 |  |
| `config` | 对象 | 否 | `{}` |
| `assignedUsername` | 文本 (最多 80 个字符) | 否 |  |
| `stationLocationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 否 |  |
| `gatewayCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 否 |  |

最小示例（仅必填字段）：

```http
POST /api/commands/device.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "scanner",
    "protocol": "keyboard_wedge"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `conflict` (409): 已有编码为 … 的设备。

### `device.rotate_token`

给设备一个新令牌（只显示一次）。旧令牌立即失效，或在你指定的宽限分钟后失效。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |  |
| `graceMinutes` | 整数 (≥ 0, ≤ 1440) | 否 | `0` |

最小示例（仅必填字段）：

```http
POST /api/commands/device.rotate_token
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `device.say`

通过语音系统向操作员播报一条消息（例如出错原因）。仅供事件路由使用。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.io` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `operator` | 文本 (最多 64 个字符) | 是 |
| `text` | 文本 (1 到 500 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/device.say
Content-Type: application/json

{
  "input": {
    "operator": "texto",
    "text": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 只有语音设备会说话。

### `device.test`

向设备发送一条测试指令。设备确认后才会返回结果（见查询 view.device_command 或路由 /api/device-tools/test）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/device.test
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 设备 … 已停用。

### `device.update`

更改设备的名称、配置、指定操作员、工作站、网关或状态（启用 / 停用）。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `device.manage` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `code` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |
| `name` | 文本 (1 到 120 个字符) | 否 |
| `config` | 对象 | 否 |
| `status` | 以下之一：`active`, `disabled` | 否 |
| `assignedUsername` | 文本 (最多 80 个字符) 或 空（null） | 否 |
| `stationLocationCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) 或 空（null） | 否 |
| `gatewayCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) 或 空（null） | 否 |

最小示例（仅必填字段）：

```http
POST /api/commands/device.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): 设备不能作为自己的网关。

### `lpn.epc_set`

写入 LPN 的 EPC（RFID 标签），以便通过 RFID 读取识别整托和整箱。EPC 留空 = 删除。

| 权限 | 另一个人的批准 | 破坏性 | 文件导入 | 层 |
|---|---|---|---|---|
| `lpn.epc_set` | 否 | 否 | 否 | core |

| 字段 | 类型 | 必填 |
|---|---|---|
| `warehouseCode` | 文本 (1 到 64 个字符, 模式 `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | 是 |
| `lpnCode` | 文本 (1 到 64 个字符) | 是 |
| `epc` | 文本 (最多 80 个字符) | 是 |

最小示例（仅必填字段）：

```http
POST /api/commands/lpn.epc_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "epc": "texto"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `invalid` (422): EPC 必须是十六进制（8 到 64 个字符）。
- `not_found` (404): 找不到 LPN "…"。

## 查询（只读）

### `me.device_input`

你的设备（指环扫描器、电子秤、RFID 读取器）最近几分钟发给你扫码枪的内容，从你看过的最后一个 id 之后算起。

只读。权限：`me.device_input`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `afterId` | 整数 (≥ 0) | 否 | `0` |
| `limit` | 整数 (≥ 1, ≤ 200) | 否 | `50` |

最小示例（仅必填字段）：

```http
POST /api/queries/me.device_input
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_activity`

设备日志：收到的每个事件和每条指令（排队、已发送、已确认、已过期）及其结果。最新的在前。

只读。权限：`device.view`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `code` | 文本 | 否 |  |
| `warehouseCode` | 文本 | 否 |  |
| `beforeId` | 整数 (> 0) | 否 |  |
| `limit` | 整数 (≥ 1, ≤ 1000) | 否 | `200` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.device_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_command`

发给设备的指令状态（排队、已发送、已确认、失败、已过期）及其原因。

只读。权限：`device.view`。

| 字段 | 类型 | 必填 |
|---|---|---|
| `id` | 文本 (格式 uuid) | 是 |

最小示例（仅必填字段）：

```http
POST /api/queries/view.device_command
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到该指令。

### `view.device_exceptions`

待处理的设备异常：分拣机分流失败、未确认的指令、出错的机器人。

只读。权限：`device.view`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 | 是 |  |
| `status` | 以下之一：`open`, `resolved`, `all` | 否 | `"open"` |
| `limit` | 整数 (≤ 1000) | 否 | `200` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.device_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.devices`

已登记的设备，含状态、最后信号、最后重量、待执行指令和未处理异常。绝不显示令牌。

只读。权限：`device.view`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 | 否 |  |
| `includeArchived` | 是/否 | 否 | `false` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.devices
Content-Type: application/json

{
  "input": {}
}
```

### `view.station_weight`

电子秤的最新读数（例如包装台或按重量收货处的电子秤），单位 kg，以及读数是否稳定。

只读。权限：`view.station_weight`。

| 字段 | 类型 | 必填 | 默认 |
|---|---|---|---|
| `warehouseCode` | 文本 | 是 |  |
| `deviceCode` | 文本 | 是 |  |
| `maxAgeSeconds` | 整数 (≥ 1, ≤ 3600) | 否 | `30` |

最小示例（仅必填字段）：

```http
POST /api/queries/view.station_weight
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "deviceCode": "CODIGO-1"
  }
}
```

在其代码中可见的错误（可能还有其他错误，例如来自共用规则或数据库）：

- `not_found` (404): 找不到电子秤 "…"。
