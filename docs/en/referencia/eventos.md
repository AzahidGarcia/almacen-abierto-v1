# Events (outbox and webhooks) and device contract

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (calls to `ctx.emit(...)` in `apps/server/src` and `@almacen/device-contract`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

## Business events

Each event is written to `wms.outbox_event` within the same transaction as the change (if the command fails, the event doesn't exist). The worker delivers them to the subscribed webhooks and retries if the destination fails. Subscribe to specific types or to `*` (command `webhook.subscribe`).

JSON envelope your webhook receives:

```json
{ "id": "1234", "type": "order.shipped", "occurredAt": "2026-01-15T08:00:00.000Z", "data": { "...": "event fields" } }
```

Headers: `x-almacen-event-id`, `x-almacen-event-type`, `x-almacen-timestamp` and `x-almacen-signature` (`sha256=` HMAC of the endpoint's secret over `timestamp + "." + body`).
They can also be sent as an EDI X12 document: `945`, `856`, `944`, `846` (see [integraciones.md](../integraciones.md)).

Events: 83. "Fields" are those of the `data` object as they appear in the code; a field `...something` means the fields of that object are added.

| Event | Sent by | `data` fields |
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

## Device contract (`@almacen/device-contract`)

What the WMS and external devices (scanners, printers, scales, RFID, conveyors, voice, lights and robots) say to each other, directly or through the gateway. Guide to connecting one: [manuales/equipos/conectar-un-equipo.md](../manuales/equipos/conectar-un-equipo.md).

Routes (authenticated with the device token, `Authorization: Bearer aad_...`):

- `POST /api/devices/events`: list of events (maximum 500 per call).
- `GET /api/devices/commands?wait=25`: pending commands (waits up to 25 s if there are none).
- `POST /api/devices/commands/{id}/ack`: confirms (`ok: true`) or rejects with a reason (`ok: false`).

Every message carries `id` (unique uuid; repeating it doesn't duplicate anything), `deviceCode` (the device's code in the WMS), `at` (ISO 8601 date) and `type`.

Device types: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other`.

Protocols: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050`.

### Device events to the WMS

| `type` | Fields |
|---|---|
| `heartbeat` | `info` (optional): object |
| `scan` | `data`: text (1 to 512 characters); `symbology` (optional): text (up to 32 characters) |
| `weight` | `grams`: number (≥ 0); `stable`: yes/no |
| `rfid_read` | `epcs`: list of text (1 to 128 characters) (minimum 1, maximum 5000); `antenna` (optional): text (up to 32 characters) |
| `divert_confirm` | `containerCode`: text (up to 64 characters); `lane`: text (up to 32 characters); `ok`: yes/no; `reason` (optional): text (up to 200 characters) |
| `light_ack` | `slot`: text (up to 64 characters); `qty` (optional): integer (≥ 0); `short` (optional): yes/no |
| `voice_confirm` | `operator`: text (up to 64 characters); `words`: text (up to 200 characters); `taskId` (optional): text (format uuid) |
| `robot_state` | `robotId`: text (up to 64 characters); `state`: one of: `idle`, `moving`, `arrived`, `error`, `charging`; `orderId` (optional): text (up to 64 characters); `at_node` (optional): text (up to 64 characters); `error` (optional): text (up to 200 characters) |
| `command_result` | `commandId`: text (format uuid); `ok`: yes/no; `reason` (optional): text (up to 200 characters) |

### Commands from the WMS to the device

| `type` | Fields |
|---|---|
| `print` | `language`: one of: `zpl`, `pdf`, `text`; `payload`: text (up to 200000 characters); `copies`: integer (≥ 1, ≤ 100) |
| `tare` | (common fields only) |
| `divert` | `containerCode`: text (up to 64 characters); `lane`: text (up to 32 characters) |
| `light_on` | `slot`: text (up to 64 characters); `qty`: integer (≥ 0); `color` (optional): text (up to 16 characters); `text` (optional): text (up to 32 characters) |
| `light_off` | `slot`: text (up to 64 characters) |
| `speak` | `operator`: text (up to 64 characters); `text`: text (up to 500 characters); `expect` (optional): text (up to 64 characters) |
| `robot_order` | `orderId`: text (up to 64 characters); `nodes`: list of text (up to 64 characters) (minimum 1, maximum 100); `action`: one of: `pick`, `drop`, `move`, `charge`, `cancel`; `taskId` (optional): text (format uuid) |
| `test` | (common fields only) |
