# Eventos (outbox e webhooks) e contrato de equipamentos

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (chamadas a `ctx.emit(...)` em `apps/server/src` e `@almacen/device-contract`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

## Eventos de negócio

Cada evento é gravado em `wms.outbox_event` dentro da mesma transação da mudança (se o comando falhar, o evento não existe). O worker os entrega aos webhooks inscritos e tenta de novo se o destino falhar. Inscreva-se em tipos específicos ou em `*` (comando `webhook.subscribe`).

Envelope JSON que o seu webhook recebe:

```json
{ "id": "1234", "type": "order.shipped", "occurredAt": "2026-01-15T08:00:00.000Z", "data": { "...": "campos do evento" } }
```

Cabeçalhos: `x-almacen-event-id`, `x-almacen-event-type`, `x-almacen-timestamp` e `x-almacen-signature` (`sha256=` HMAC do segredo do endpoint sobre `timestamp + "." + corpo`).
Também podem ser enviados como documento EDI X12: `945`, `856`, `944`, `846` (veja [integraciones.md](../integraciones.md)).

Eventos: 83. "Campos" são os do objeto `data` como aparecem no código; um campo `...algo` significa que os campos desse objeto são adicionados.

| Evento | Quem manda | Campos de `data` |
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

## Contrato de equipamentos (`@almacen/device-contract`)

O que o WMS e os equipamentos externos conversam (leitores, impressoras, balanças, RFID, esteiras, voz, luzes e robôs), direto ou através do gateway. Guia para conectar um: [manuales/equipos/conectar-un-equipo.md](../manuales/equipos/conectar-un-equipo.md).

Rotas (autenticadas com o token do equipamento, `Authorization: Bearer aad_...`):

- `POST /api/devices/events`: lista de eventos (máximo de 500 por chamada).
- `GET /api/devices/commands?wait=25`: ordens pendentes (espera até 25 s se não houver).
- `POST /api/devices/commands/{id}/ack`: confirma (`ok: true`) ou recusa com motivo (`ok: false`).

Todas as mensagens levam `id` (uuid único; repeti-lo não duplica nada), `deviceCode` (código do equipamento no WMS), `at` (data ISO 8601) e `type`.

Tipos de equipamento: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other`.

Protocolos: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050`.

### Eventos do equipamento para o WMS

| `type` | Campos |
|---|---|
| `heartbeat` | `info` (opcional): objeto |
| `scan` | `data`: texto (1 a 512 caracteres); `symbology` (opcional): texto (até 32 caracteres) |
| `weight` | `grams`: número (≥ 0); `stable`: sim/não |
| `rfid_read` | `epcs`: lista de texto (1 a 128 caracteres) (mínimo 1, máximo 5000); `antenna` (opcional): texto (até 32 caracteres) |
| `divert_confirm` | `containerCode`: texto (até 64 caracteres); `lane`: texto (até 32 caracteres); `ok`: sim/não; `reason` (opcional): texto (até 200 caracteres) |
| `light_ack` | `slot`: texto (até 64 caracteres); `qty` (opcional): inteiro (≥ 0); `short` (opcional): sim/não |
| `voice_confirm` | `operator`: texto (até 64 caracteres); `words`: texto (até 200 caracteres); `taskId` (opcional): texto (formato uuid) |
| `robot_state` | `robotId`: texto (até 64 caracteres); `state`: um de: `idle`, `moving`, `arrived`, `error`, `charging`; `orderId` (opcional): texto (até 64 caracteres); `at_node` (opcional): texto (até 64 caracteres); `error` (opcional): texto (até 200 caracteres) |
| `command_result` | `commandId`: texto (formato uuid); `ok`: sim/não; `reason` (opcional): texto (até 200 caracteres) |

### Ordens do WMS para o equipamento

| `type` | Campos |
|---|---|
| `print` | `language`: um de: `zpl`, `pdf`, `text`; `payload`: texto (até 200000 caracteres); `copies`: inteiro (≥ 1, ≤ 100) |
| `tare` | (só os campos comuns) |
| `divert` | `containerCode`: texto (até 64 caracteres); `lane`: texto (até 32 caracteres) |
| `light_on` | `slot`: texto (até 64 caracteres); `qty`: inteiro (≥ 0); `color` (opcional): texto (até 16 caracteres); `text` (opcional): texto (até 32 caracteres) |
| `light_off` | `slot`: texto (até 64 caracteres) |
| `speak` | `operator`: texto (até 64 caracteres); `text`: texto (até 500 caracteres); `expect` (opcional): texto (até 64 caracteres) |
| `robot_order` | `orderId`: texto (até 64 caracteres); `nodes`: lista de texto (até 64 caracteres) (mínimo 1, máximo 100); `action`: um de: `pick`, `drop`, `move`, `charge`, `cancel`; `taskId` (opcional): texto (formato uuid) |
| `test` | (só os campos comuns) |
