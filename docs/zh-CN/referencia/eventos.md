# 事件（outbox 和 webhook）与设备协议

<!-- 由“pnpm docs:generate”生成。请勿手动编辑：CI 会检查它是否为最新。 -->

> **由代码生成**（`apps/server/src` 中对 `ctx.emit(...)` 的调用以及 `@almacen/device-contract`），使用 `pnpm docs:generate`。请勿手动编辑：它会自动重写，过期时 CI 会失败。
>
> 使用服务器目录翻译（`apps/server/src/idiomas/`）。尚未翻译的内容以西班牙语显示。

## 业务事件

每个事件都在与变更相同的事务里写入 `wms.outbox_event`（命令失败时事件不存在）。worker 将事件投递到已订阅的 webhook，目标失败时会重试。可以订阅具体类型或 `*`（命令 `webhook.subscribe`）。

你的 webhook 收到的 JSON 封装：

```json
{ "id": "1234", "type": "order.shipped", "occurredAt": "2026-01-15T08:00:00.000Z", "data": { "...": "事件字段" } }
```

请求头：`x-almacen-event-id`、`x-almacen-event-type`、`x-almacen-timestamp` 和 `x-almacen-signature`（用端点密钥对 `timestamp + "." + 正文` 计算的 `sha256=` HMAC）。
也可以作为 EDI X12 单据发送：`945`, `856`, `944`, `846`（见 [integraciones.md](../integraciones.md)）。

事件：83 个。“字段”是代码中 `data` 对象的字段；字段 `...某对象` 表示会加入那个对象的字段。

| 事件 | 发送方 | `data` 的字段 |
|---|---|---|
| `approval.executed` | `approval.decide` | `approvalId`, `command` |
| `approval.rejected` | `approval.decide` | `approvalId` |
| `approval.requested` | `core/bus.ts`, `chat.request_approval` | `approvalId`, `command`, `reason` |
| `asn.created` | `asn.create`, `asn.expect_transfer` | `asnId`, `asnNumber`, `docKind`, `warehouseCode` |
| `asn.discrepancies` | `modules/inbound.ts` | `asnId`, `asnNumber`, `docKind`, `closedShort`, `differences` |
| `count.physical_closed` | `count.plan_close` | `planId` |
| `count.physical_started` | `count.physical_start` | `planId`, `warehouseId`, `locations` |
| `count.triggered` | `modules/counts.ts` | `taskId`, `event`, `locationId` |
| `crossdock.done` | `crossdock.direct` | `taskId`, `orderId`, `qty` |
| `device.alert` | `modules/devices-core.ts` | `exceptionId`, `kind`, `message`, `deviceId` |
| `flow.published` | `flow.publish`, `flow.rollback` | `flowId`, `version`, `warehouseCode` |
| `inbound.returned_to_vendor` | `receipt.return_to_vendor` | `inspectionId`, `inspectionNumber`, `qty`, `movementId` |
| `inspection.created` | `modules/inbound-core.ts` | `inspectionId`, `inspectionNumber`, `receiptId`, `qty`, `sampleQty` |
| `inspection.decided` | `receipt.inspection_decide` | `inspectionId`, `inspectionNumber`, `result`, `accepted`, `rejected`, `disposition` |
| `inventory.corrected` | `movement.correct` | `movementId`, `reversalId`, `replacementId` |
| `inventory.damaged` | `pick.damaged` | `taskId`, `locationId`, `itemId`, `qty` |
| `inventory.disposed` | `modules/returns.ts` | `disposalId`, `movementId`, `itemId`, `qty`, `reason` |
| `inventory.hold_placed` | `modules/inventory-control.ts` | `holdId`, `kind` |
| `inventory.hold_released` | `modules/inventory-control.ts` | `holdId`, `kind` |
| `inventory.moved` | `core/inventory.ts` | `movementId`, `type`, `category`, `itemId`, `qty`, `from`, `to`, `warehouseId` |
| `inventory.owner_changed` | `inventory.owner_change` | `outMovementId`, `inMovementId`, `from`, `to`, `qty` |
| `inventory.snapshot` | `inventory.publish_snapshot` | `warehouseCode`, `ownerCode`, `reference`, `items` |
| `item.created` | `item.create` | `itemId`, `sku` |
| `kit.built` | `kit.build` | `workOrderId`, `woNumber`, `kitSku`, `qty`, `movementId` |
| `kit.order_cancelled` | `kit.order_cancel` | `workOrderId`, `woNumber`, `built`, `returned` |
| `kit.order_created` | `kit.order_create` | `workOrderId`, `woNumber`, `kind`, `kitSku`, `qty` |
| `kit.unbuilt` | `kit.unbuild` | `workOrderId`, `woNumber`, `qty`, `movementId` |
| `load.cancelled` | `load.cancel` | `loadId`, `loadNumber`, `reason` |
| `load.closed` | `load.close` | `...eventPayload`, `partial`, `removedOrders` |
| `load.container_unloaded` | `load.unload_container` | `loadId`, `loadNumber`, `containerCode`, `reason` |
| `load.planned` | `load.create` | `loadId`, `loadNumber` |
| `load.reopened` | `load.reopen` | `loadId`, `loadNumber`, `voidedSeal`, `reason` |
| `load.shipped` | `load.ship` | `...eventPayload`, `shipments`, `lateMinutes` |
| `location.locked` | `location.lock` | `warehouseId`, `codes`, `direction`, `reason` |
| `location.unlocked` | `location.unlock` | `warehouseId`, `codes` |
| `lot.held` | `lot.hold` | `holdId`, `sku`, `lotCode` |
| `lot.updated` | `inventory.lot_update` | `lotId`, `sku`, `lotCode`, `expiryDate` |
| `lpn.moved` | `lpn.move` | `lpnId`, `lpnCode`, `from`, `to`, `movements` |
| `order.cancelled` | `order.cancel` | `orderId`, `orderNumber` |
| `order.created` | `order.create` | `orderId`, `orderNumber` |
| `order.line_short` | `modules/outbound-core.ts` | `orderId`, `orderNumber`, `lineNo`, `missing`, `action`, `backorderNumber` |
| `order.shipped` | `shipment.ship` | `orderId`, `orderNumber`, `shipmentNumber`, `trackingNumber`, `shipTo`, `lines` |
| `pick.short` | `pick.short`, `pick.location_empty` | `taskId`, `missing`, `reason` |
| `pick.substituted` | `pick.substitute` | `orderId`, `orderNumber`, `lineId`, `substituteSku`, `qty`, `covers` |
| `process.published` | `process.publish`, `process.rollback` | `processId`, `version`, `warehouseCode` |
| `putaway.no_location` | `modules/inbound-core.ts`, `putaway.report_full` | `taskId`, `itemId`, `qty`, `location` |
| `putaway.overflow` | `modules/inbound-core.ts` | `taskId`, `itemId`, `qty`, `location` |
| `putaway.released` | `receipt.release_putaway` | `receiptId`, `tasks` |
| `receipt.arrival_exception` | `receipt.open` | `receiptId`, `receiptNumber`, `arrival`, `document` |
| `receipt.closed` | `receipt.close` | `receiptId`, `receiptNumber`, `asnId`, `asnNumber`, `docKind`, `lines`, `differences`, `documentStatus` |
| `receipt.discrepancy` | `modules/inbound-core.ts` | `discrepancyId`, `kind`, `receiptId`, `asnId`, `itemId`, `qty` |
| `receipt.line_corrected` | `receipt.correct_line` | `receiptId`, `receiptLineId`, `reversalId` |
| `receipt.refused` | `receipt.refuse` | `receiptId`, `discrepancyId`, `itemId`, `qty`, `reason` |
| `receipt.unknown_item` | `receipt.receive_unknown` | `receiptId`, `discrepancyId`, `scannedCode`, `qty` |
| `receipt.voided` | `receipt.void` | `receiptId` |
| `replenish.no_source` | `replenish.generate`, `replenish.urgent`, `replenish.short` | `warehouseId`, `items`, `urgent` |
| `return.received` | `return.receive` | `movementId`, `sku`, `qty`, `disposition`, `orderNumber` |
| `rma.cancelled` | `rma.cancel` | `rmaId`, `rmaNumber`, `reason` |
| `rma.closed` | `modules/returns.ts` | `rmaId`, `rmaNumber`, `orderNumber`, `kind`, `reason`, `lines` |
| `rma.created` | `rma.create`, `rma.receive_open` | `rmaId`, `rmaNumber`, `orderNumber`, `lines`, `blind` |
| `rma.inspected` | `rma.inspect` | `rmaId`, `rmaNumber`, `receiptLineId`, `qty`, `disposition` |
| `rma.line_received` | `rma.receive_line` | `rmaId`, `rmaNumber`, `sku`, `qty`, `condition`, `flags` |
| `rtv.cancelled` | `rtv.cancel` | `rtvId`, `rtvNumber`, `reason` |
| `rtv.created` | `rtv.create` | `rtvId`, `rtvNumber`, `supplierCode` |
| `rtv.shipped` | `rtv.ship` | `rtvId`, `rtvNumber`, `supplierCode`, `trackingNumber`, `lines` |
| `rule.status_changed` | `rule.set_status` | `code`, `from`, `to` |
| `safety_exception.granted` | `safety_exception.grant` | `exceptionId`, `warehouseId`, `location`, `rule`, `sku` |
| `security.anomaly` | `core/anomalias.ts` | `kind`, `...detail` |
| `transfer.closed` | `inventory.transfer_close` | `transferId`, `number` |
| `transfer.received` | `modules/inbound.ts` | `asnId`, `transferNumber`, `sourceWarehouseId`, `differences` |
| `transfer.shipped` | `inventory.transfer_ship` | `transferId`, `number` |
| `vas.task_created` | `modules/vas.ts` | `taskId`, `kind`, `orderId`, `qty` |
| `vas.task_progress` | `vas.task_complete` | `taskId`, `kind`, `qty`, `done`, `orderId` |
| `warehouse.archived` | `warehouse.archive` | `warehouseId`, `code` |
| `wave.cancelled` | `wave.cancel` | `waveId`, `waveNumber` |
| `wave.released` | `wave.release` | `waveId`, `waveNumber`, `tasks` |
| `yard.checked_in` | `yard.check_in` | `equipmentId`, `number`, `status` |
| `yard.checked_out` | `yard.check_out` | `equipmentId`, `number`, `dwellMin` |
| `yard.door_blocked` | `yard.door_block` | `door`, `reason`, `cancelledMoves` |
| `yard.exception` | `yard.check_in`, `yard.hold`, `yard.seal_record`, `yard.move_confirm` | `equipmentId`, `number`, `exceptions` |
| `yard.move_requested` | `yard.move_request` | `moveId`, `number`, `from`, `to` |
| `yard.moved` | `yard.move_confirm` | `equipmentId`, `number`, `from`, `to` |
| `yard.no_show` | `yard.mark_no_shows` | `appointmentId`, `reference` |

## 设备协议（`@almacen/device-contract`）

WMS 与外部设备（扫描器、打印机、电子秤、RFID、输送线、语音、灯光和机器人）之间直接或经网关的通信。连接设备的指南：[manuales/equipos/conectar-un-equipo.md](../manuales/equipos/conectar-un-equipo.md)。

路由（用设备令牌认证，`Authorization: Bearer aad_...`）：

- `POST /api/devices/events`: 事件列表（每次调用最多 500 个）。
- `GET /api/devices/commands?wait=25`: 待执行的指令（没有时最多等待 25 秒）。
- `POST /api/devices/commands/{id}/ack`: 确认（`ok: true`）或填写原因拒绝（`ok: false`）。

所有消息都带有 `id`（唯一 uuid；重复发送不会产生重复数据）、`deviceCode`（设备在 WMS 中的编码）、`at`（ISO 8601 日期）和 `type`。

设备类型：`scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other`。

协议：`keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050`。

### 设备发往 WMS 的事件

| `type` | 字段 |
|---|---|
| `heartbeat` | `info` （选填）: 对象 |
| `scan` | `data`: 文本 (1 到 512 个字符); `symbology` （选填）: 文本 (最多 32 个字符) |
| `weight` | `grams`: 数字 (≥ 0); `stable`: 是/否 |
| `rfid_read` | `epcs`: 文本 (1 到 128 个字符) 列表 (最少 1, 最多 5000); `antenna` （选填）: 文本 (最多 32 个字符) |
| `divert_confirm` | `containerCode`: 文本 (最多 64 个字符); `lane`: 文本 (最多 32 个字符); `ok`: 是/否; `reason` （选填）: 文本 (最多 200 个字符) |
| `light_ack` | `slot`: 文本 (最多 64 个字符); `qty` （选填）: 整数 (≥ 0); `short` （选填）: 是/否 |
| `voice_confirm` | `operator`: 文本 (最多 64 个字符); `words`: 文本 (最多 200 个字符); `taskId` （选填）: 文本 (格式 uuid) |
| `robot_state` | `robotId`: 文本 (最多 64 个字符); `state`: 以下之一：`idle`, `moving`, `arrived`, `error`, `charging`; `orderId` （选填）: 文本 (最多 64 个字符); `at_node` （选填）: 文本 (最多 64 个字符); `error` （选填）: 文本 (最多 200 个字符) |
| `command_result` | `commandId`: 文本 (格式 uuid); `ok`: 是/否; `reason` （选填）: 文本 (最多 200 个字符) |

### WMS 发给设备的指令

| `type` | 字段 |
|---|---|
| `print` | `language`: 以下之一：`zpl`, `pdf`, `text`; `payload`: 文本 (最多 200000 个字符); `copies`: 整数 (≥ 1, ≤ 100) |
| `tare` | （仅通用字段） |
| `divert` | `containerCode`: 文本 (最多 64 个字符); `lane`: 文本 (最多 32 个字符) |
| `light_on` | `slot`: 文本 (最多 64 个字符); `qty`: 整数 (≥ 0); `color` （选填）: 文本 (最多 16 个字符); `text` （选填）: 文本 (最多 32 个字符) |
| `light_off` | `slot`: 文本 (最多 64 个字符) |
| `speak` | `operator`: 文本 (最多 64 个字符); `text`: 文本 (最多 500 个字符); `expect` （选填）: 文本 (最多 64 个字符) |
| `robot_order` | `orderId`: 文本 (最多 64 个字符); `nodes`: 文本 (最多 64 个字符) 列表 (最少 1, 最多 100); `action`: 以下之一：`pick`, `drop`, `move`, `charge`, `cancel`; `taskId` （选填）: 文本 (格式 uuid) |
| `test` | （仅通用字段） |
