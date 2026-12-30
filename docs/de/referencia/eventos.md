# Ereignisse (Outbox und Webhooks) und Gerätevertrag

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (Aufrufe von `ctx.emit(...)` in `apps/server/src` und `@almacen/device-contract`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

## Geschäftsereignisse

Jedes Ereignis wird in `wms.outbox_event` geschrieben, in derselben Transaktion wie die Änderung (schlägt der Befehl fehl, gibt es das Ereignis nicht). Der Worker liefert sie an die abonnierten Webhooks und versucht es erneut, wenn das Ziel ausfällt. Abonniere bestimmte Typen oder `*` (Befehl `webhook.subscribe`).

JSON-Umschlag, den dein Webhook empfängt:

```json
{ "id": "1234", "type": "order.shipped", "occurredAt": "2026-01-15T08:00:00.000Z", "data": { "...": "Felder des Ereignisses" } }
```

Header: `x-almacen-event-id`, `x-almacen-event-type`, `x-almacen-timestamp` und `x-almacen-signature` (`sha256=` HMAC des Endpunkt-Geheimnisses über `timestamp + "." + cuerpo`).
Sie können auch als EDI-X12-Dokument geschickt werden: `945`, `856`, `944`, `846` (siehe [integraciones.md](../integraciones.md)).

Ereignisse: 83. „Felder“ sind die des Objekts `data`, wie sie im Code stehen; ein Feld `...algo` bedeutet, dass die Felder dieses Objekts hinzugefügt werden.

| Ereignis | Gesendet von | Felder von `data` |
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

## Gerätevertrag (`@almacen/device-contract`)

Was das WMS und die externen Geräte (Scanner, Drucker, Waagen, RFID, Förderbänder, Sprache, Lichter und Roboter) miteinander sprechen, direkt oder über das Gateway. Anleitung zum Anschließen eines Geräts: [manuales/equipos/conectar-un-equipo.md](../manuales/equipos/conectar-un-equipo.md).

Routen (authentifiziert mit dem Token des Geräts, `Authorization: Bearer aad_...`):

- `POST /api/devices/events`: Liste von Ereignissen (höchstens 500 pro Aufruf).
- `GET /api/devices/commands?wait=25`: offene Aufträge (wartet bis zu 25 s, wenn keine da sind).
- `POST /api/devices/commands/{id}/ack`: bestätigt (`ok: true`) oder lehnt mit Begründung ab (`ok: false`).

Jede Nachricht enthält `id` (eindeutige UUID; Wiederholen verdoppelt nichts), `deviceCode` (Code des Geräts im WMS), `at` (Datum nach ISO 8601) und `type`.

Gerätearten: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other`.

Protokolle: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050`.

### Ereignisse vom Gerät an das WMS

| `type` | Felder |
|---|---|
| `heartbeat` | `info` (optional): Objekt |
| `scan` | `data`: Text (1 bis 512 Zeichen); `symbology` (optional): Text (bis zu 32 Zeichen) |
| `weight` | `grams`: Zahl (≥ 0); `stable`: ja/nein |
| `rfid_read` | `epcs`: Liste von Text (1 bis 128 Zeichen) (mindestens 1, maximal 5000); `antenna` (optional): Text (bis zu 32 Zeichen) |
| `divert_confirm` | `containerCode`: Text (bis zu 64 Zeichen); `lane`: Text (bis zu 32 Zeichen); `ok`: ja/nein; `reason` (optional): Text (bis zu 200 Zeichen) |
| `light_ack` | `slot`: Text (bis zu 64 Zeichen); `qty` (optional): Ganzzahl (≥ 0); `short` (optional): ja/nein |
| `voice_confirm` | `operator`: Text (bis zu 64 Zeichen); `words`: Text (bis zu 200 Zeichen); `taskId` (optional): Text (Format uuid) |
| `robot_state` | `robotId`: Text (bis zu 64 Zeichen); `state`: eines von: `idle`, `moving`, `arrived`, `error`, `charging`; `orderId` (optional): Text (bis zu 64 Zeichen); `at_node` (optional): Text (bis zu 64 Zeichen); `error` (optional): Text (bis zu 200 Zeichen) |
| `command_result` | `commandId`: Text (Format uuid); `ok`: ja/nein; `reason` (optional): Text (bis zu 200 Zeichen) |

### Aufträge des WMS an das Gerät

| `type` | Felder |
|---|---|
| `print` | `language`: eines von: `zpl`, `pdf`, `text`; `payload`: Text (bis zu 200000 Zeichen); `copies`: Ganzzahl (≥ 1, ≤ 100) |
| `tare` | (nur die gemeinsamen Felder) |
| `divert` | `containerCode`: Text (bis zu 64 Zeichen); `lane`: Text (bis zu 32 Zeichen) |
| `light_on` | `slot`: Text (bis zu 64 Zeichen); `qty`: Ganzzahl (≥ 0); `color` (optional): Text (bis zu 16 Zeichen); `text` (optional): Text (bis zu 32 Zeichen) |
| `light_off` | `slot`: Text (bis zu 64 Zeichen) |
| `speak` | `operator`: Text (bis zu 64 Zeichen); `text`: Text (bis zu 500 Zeichen); `expect` (optional): Text (bis zu 64 Zeichen) |
| `robot_order` | `orderId`: Text (bis zu 64 Zeichen); `nodes`: Liste von Text (bis zu 64 Zeichen) (mindestens 1, maximal 100); `action`: eines von: `pick`, `drop`, `move`, `charge`, `cancel`; `taskId` (optional): Text (Format uuid) |
| `test` | (nur die gemeinsamen Felder) |
