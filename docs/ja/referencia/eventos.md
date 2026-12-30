# イベント（outbox と webhook）と機器の契約

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **コードから生成**（`apps/server/src` と `@almacen/device-contract` での `ctx.emit(...)` の呼び出し）。`pnpm docs:generate` で作成しています。手で編集しないでください。自動で書き換わり、古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

## 業務イベント

各イベントは、変更と同じトランザクション内で `wms.outbox_event` に書き込まれます（コマンドが失敗すればイベントも存在しません）。ワーカーが購読中の webhook に届け、送信先が失敗したら再試行します。特定の種類か `*` を購読してください（コマンド `webhook.subscribe`）。

Webhookが受け取るJSONのエンベロープ：

```json
{ "id": "1234", "type": "order.shipped", "occurredAt": "2026-01-15T08:00:00.000Z", "data": { "...": "イベントの項目" } }
```

ヘッダー：`x-almacen-event-id`、`x-almacen-event-type`、`x-almacen-timestamp`、`x-almacen-signature`（エンドポイントのシークレットで `timestamp + "." + cuerpo` に対して計算したHMACの `sha256=`）。
EDI X12の書類としても送れます：`945`, `856`, `944`, `846`（[integraciones.md](../integraciones.md)を参照）。

イベント：83件。「項目」はコードにある `data` オブジェクトの項目です。`...algo` という項目は、そのオブジェクトの項目が追加されることを表します。

| イベント | 送信元 | `data` の項目 |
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

## 機器の契約（`@almacen/device-contract`）

WMSと外部機器（スキャナー、プリンター、はかり、RFID、コンベヤ、音声、ライト、ロボット）が、直接またはゲートウェイ経由でやり取りする内容。接続ガイド：[manuales/equipos/conectar-un-equipo.md](../manuales/equipos/conectar-un-equipo.md)。

ルート（機器のトークンで認証、`Authorization: Bearer aad_...`）：

- `POST /api/devices/events`: イベントのリスト（1回の呼び出しで最大500件）。
- `GET /api/devices/commands?wait=25`: 未処理の指示（なければ最大25秒待ちます）。
- `POST /api/devices/commands/{id}/ack`: 確認（`ok: true`）するか、理由を付けて拒否（`ok: false`）します。

すべてのメッセージに `id`（一意のUUID。再送しても重複しません）、`deviceCode`（WMSでの機器コード）、`at`（ISO 8601の日時）、`type` が含まれます。

機器の種類：`scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other`。

プロトコル：`keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050`。

### 機器からWMSへのイベント

| `type` | 項目 |
|---|---|
| `heartbeat` | `info` （任意）: オブジェクト |
| `scan` | `data`: テキスト (1～512文字); `symbology` （任意）: テキスト (32文字以内) |
| `weight` | `grams`: 数値 (≥ 0); `stable`: はい・いいえ |
| `rfid_read` | `epcs`: テキスト (1～128文字)のリスト (最小 1, 最大 5000); `antenna` （任意）: テキスト (32文字以内) |
| `divert_confirm` | `containerCode`: テキスト (64文字以内); `lane`: テキスト (32文字以内); `ok`: はい・いいえ; `reason` （任意）: テキスト (200文字以内) |
| `light_ack` | `slot`: テキスト (64文字以内); `qty` （任意）: 整数 (≥ 0); `short` （任意）: はい・いいえ |
| `voice_confirm` | `operator`: テキスト (64文字以内); `words`: テキスト (200文字以内); `taskId` （任意）: テキスト (形式 uuid) |
| `robot_state` | `robotId`: テキスト (64文字以内); `state`: 次のいずれか：`idle`, `moving`, `arrived`, `error`, `charging`; `orderId` （任意）: テキスト (64文字以内); `at_node` （任意）: テキスト (64文字以内); `error` （任意）: テキスト (200文字以内) |
| `command_result` | `commandId`: テキスト (形式 uuid); `ok`: はい・いいえ; `reason` （任意）: テキスト (200文字以内) |

### WMSから機器への指示

| `type` | 項目 |
|---|---|
| `print` | `language`: 次のいずれか：`zpl`, `pdf`, `text`; `payload`: テキスト (200000文字以内); `copies`: 整数 (≥ 1, ≤ 100) |
| `tare` | （共通の項目のみ） |
| `divert` | `containerCode`: テキスト (64文字以内); `lane`: テキスト (32文字以内) |
| `light_on` | `slot`: テキスト (64文字以内); `qty`: 整数 (≥ 0); `color` （任意）: テキスト (16文字以内); `text` （任意）: テキスト (32文字以内) |
| `light_off` | `slot`: テキスト (64文字以内) |
| `speak` | `operator`: テキスト (64文字以内); `text`: テキスト (500文字以内); `expect` （任意）: テキスト (64文字以内) |
| `robot_order` | `orderId`: テキスト (64文字以内); `nodes`: テキスト (64文字以内)のリスト (最小 1, 最大 100); `action`: 次のいずれか：`pick`, `drop`, `move`, `charge`, `cancel`; `taskId` （任意）: テキスト (形式 uuid) |
| `test` | （共通の項目のみ） |
