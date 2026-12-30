# Inbound: notices and receiving

<!-- GENERATED with "pnpm docs:generate". Don't edit it by hand: CI checks that it's up to date. -->

> **Generated from the code** (`apps/server/src/modules/inbound.ts`) with `pnpm docs:generate`. Don't edit it by hand: it rewrites itself and CI fails if it's out of date.
>
> Translated with the server catalog (`apps/server/src/idiomas/`). Anything not yet translated appears in Spanish.

[Reference index](README.md) · Commands: 14 · Queries: 7

## Commands

### `asn.cancel`

Cancels an expected document that hasn't started receiving yet.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `asn.cancel` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `asnId` | text (format uuid) | yes |
| `reason` | text (at least 3 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/asn.cancel
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the ASN.
- `conflict` (409): The ASN is …; it can only be canceled while it's still open.

### `asn.close_short`

Closes a document even if goods are missing (the supplier won't send them anymore). Records each shortage and sends an event.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `asn.close_short` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `asnId` | text (format uuid) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/asn.close_short
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the document.
- `conflict` (409): … is already ….
- `conflict` (409): Receipt … is still open: close it before closing the document with a shortage.

### `asn.create`

Records what's expected to be received: the supplier's advance ship notice (ASN) or a purchase order without an ASN (docKind purchase_order).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `asn.create` | no | no | yes, step 60: Advance ship notices (ASN) | core |

| Field | Type | Required | Default | Description |
|---|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |  |
| `asnNumber` | text (1 to 64 characters) | yes |  |  |
| `docKind` | one of: `asn`, `purchase_order` | no | `"asn"` |  |
| `ownerCode` | text (1 to 64 characters) | no |  |  |
| `supplierCode` | text (1 to 64 characters) | no |  |  |
| `expectedAt` | text (format date-time) | no |  |  |
| `reference` | text (up to 200 characters) | no |  |  |
| `lines` | list of objects (minimum 1, maximum 5000) | yes |  |  |
| `lines[].lineNo` | integer (> 0) | no |  |  |
| `lines[].sku` | text (1 to 64 characters) | yes |  |  |
| `lines[].qty` | number (> 0) | yes |  |  |
| `lines[].lotCode` | text (1 to 64 characters) | no |  |  |
| `lines[].expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |  |  |
| `lines[].lpnCode` | text (1 to 64 characters) | no |  |  |
| `customFields` | object | no |  | Campos personalizados de aviso de llegada (asn) u orden de compra: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/asn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "asnNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `asn.expect_transfer`

Records a transfer coming from another warehouse so it can be received here. The transfer process calls it when shipping.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `asn.expect_transfer` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `transferNumber` | text (1 to 64 characters) | yes |
| `sourceWarehouseCode` | text (1 to 64 characters) | yes |
| `ownerCode` | text (1 to 64 characters) | no |
| `expectedAt` | text (format date-time) | no |
| `lines` | list of objects (minimum 1, maximum 5000) | yes |
| `lines[].lineNo` | integer (> 0) | no |
| `lines[].sku` | text (1 to 64 characters) | yes |
| `lines[].qty` | number (> 0) | yes |
| `lines[].lotCode` | text (1 to 64 characters) | no |
| `lines[].expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `lines[].lpnCode` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/asn.expect_transfer
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "transferNumber": "texto",
    "sourceWarehouseCode": "CODIGO-1",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): The transfer's source and destination warehouses are the same.

### `receipt.close`

Closes the receipt and reports differences against the document. If everything has arrived, it closes the document; if something's missing, the document stays open for another delivery or to close it with a shortage (asn.close_short).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.close` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/commands/receipt.close
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The receipt is already ….

### `receipt.correct_line`

Corrects a line received wrong (quantity, item, lot, expiration, serial number): reverses what was received and, if given, receives the correct one. It's recorded as human error and in the audit log; nothing is deleted.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.receive_line` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `receiptLineId` | text (format uuid) | yes |
| `reason` | text (5 to 500 characters) | yes |
| `replacement` | object | no |
| `replacement.sku` | text (1 to 64 characters) | no |
| `replacement.qty` | number (> 0) | no |
| `replacement.uom` | text (1 to 10 characters) | no |
| `replacement.lotCode` | text (1 to 64 characters) | no |
| `replacement.expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `replacement.serial` | text (1 to 64 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.correct_line
Content-Type: application/json

{
  "input": {
    "receiptLineId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the receipt line.
- `conflict` (409): That line has already been voided or corrected.
- `conflict` (409): The receipt is voided.
- `conflict` (409): That line has already been put away (fully or partly). Bring the goods back to the dock door or correct the putaway with movement.correct before correcting the receipt.
- `conflict` (409): Quality already ruled on that line; correct it with movement.correct on the quality movements.

### `receipt.open`

Opens a receipt at a dock door: against an ASN, purchase order, transfer, or blind. Checks the appointment (late, early, no appointment).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.open` | may require it | no | no | core |

| Field | Type | Required | Description |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `dockLocationCode` | text (1 to 64 characters) | yes |  |
| `asnNumber` | text (1 to 64 characters) | no |  |
| `poNumber` | text (1 to 64 characters) | no |  |
| `transferNumber` | text (1 to 64 characters) | no |  |
| `ownerCode` | text (1 to 64 characters) | no |  |
| `note` | text (up to 500 characters) | no |  |
| `customFields` | object | no | Campos personalizados de recepción: { "codigo": valor }. Se definen en Campos personalizados. |

Minimal example (required fields only):

```http
POST /api/commands/receipt.open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): Location … isn't a receiving location.
- `invalid` (422): … … belongs to another warehouse.
- `conflict` (409): … … is ….

### `receipt.receive_line`

Receives what's scanned at the dock (by piece, case or pallet with LPN) and creates its putaway task. Checks lot, expiration date, shelf life, temperature, serial number, damaged goods and what the document requires; anything doubtful requires approval or is put on hold.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.receive_line` | may require it | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `uom` | text (1 to 10 characters) | no |
| `lotCode` | text (1 to 64 characters) | no |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `serial` | text (1 to 64 characters) | no |
| `lpnCode` | text (1 to 64 characters) | no |
| `temperatureC` | number (≥ -80, ≤ 80) | no |
| `actualWeightKg` | number (> 0) | no |
| `keyed` | yes/no | no |
| `keyedReason` | text (up to 200 characters) | no |
| `damagedQty` | number (≥ 0) | no |
| `damageReason` | text (up to 60 characters) | no |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.receive_line
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `receipt.receive_lpn`

Receives a full pallet (LPN/SSCC) in one scan, just as the document announces it.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.receive_line` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |
| `lpnCode` | text (1 to 64 characters) | yes |
| `temperatureC` | number (≥ -80, ≤ 80) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.receive_lpn
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lpnCode": "LPN000001"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `invalid` (422): A blind receipt doesn't know what's on the pallet: receive piece by piece.
- `not_found` (404): Couldn't find pallet … in …. Receive it piece by piece.
- `invalid` (422): The pallet holds serialized items: scan each serial number.
- `conflict` (409): Pallet … has already been received.

### `receipt.receive_unknown`

Receives something not set up in the item master: it's put on hold in the pending location and an investigation is opened.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.receive_line` | no | no | no | core → plugin |

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |
| `scannedCode` | text (1 to 64 characters) | yes |
| `qty` | number (> 0) | yes |
| `description` | text (3 to 300 characters) | yes |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.receive_unknown
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "scannedCode": "CODIGO-1",
    "qty": 1,
    "description": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Receipt … is ….

### `receipt.refuse`

Records goods refused at the dock (they don't enter inventory): expired, damaged, out of temperature, not ordered...

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.receive_line` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |
| `sku` | text (1 to 64 characters) | no |
| `scannedCode` | text (1 to 64 characters) | no |
| `qty` | number (> 0) | yes |
| `uom` | text (1 to 10 characters) | no |
| `reason` | one of: `damaged`, `expired`, `short_shelf_life`, `temperature`, `not_ordered`, `wrong_item`, `other` | yes |
| `note` | text (up to 500 characters) | no |

Minimal example (required fields only):

```http
POST /api/commands/receipt.refuse
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "damaged"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): Receipt … is ….
- `invalid` (422): Specify the SKU or what the label says.

### `receipt.resolve_discrepancy`

Marks a receiving discrepancy as handled, with what was done (supplier claim, relabeling, etc.).

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.resolve_discrepancy` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `discrepancyId` | text (format uuid) | yes |
| `resolution` | text (3 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/receipt.resolve_discrepancy
Content-Type: application/json

{
  "input": {
    "discrepancyId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the discrepancy.
- `invalid` (422): An unknown item is closed with receipt.resolve_unknown (identify or return).
- `conflict` (409): The discrepancy has already been resolved.

### `receipt.resolve_unknown`

Closes the investigation of an unknown item: identifies it (already set up) and sends it to putaway, or returns it to the supplier.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.resolve_unknown` | no | no | no | core |

| Field | Type | Required |
|---|---|---|
| `investigationId` | text (format uuid) | yes |
| `action` | one of: `identify`, `return_to_vendor` | yes |
| `sku` | text (1 to 64 characters) | no |
| `lotCode` | text (1 to 64 characters) | no |
| `expiryDate` | text (pattern `^\d{4}-\d{2}-\d{2}$`) | no |
| `serial` | text (1 to 64 characters) | no |
| `resolution` | text (3 to 500 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/receipt.resolve_unknown
Content-Type: application/json

{
  "input": {
    "investigationId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "action": "identify",
    "resolution": "texto"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the investigation.
- `invalid` (422): That discrepancy isn't an unknown item; use receipt.resolve_discrepancy.
- `conflict` (409): The investigation is already closed.
- `conflict` (409): The receipt was voided.
- `invalid` (422): Specify the SKU it was already set up with.

### `receipt.void`

Voids a receipt entered by mistake: reverses what was received (if it's still at the dock door) and cancels its putaways. Requires approval.

| Permission | Someone else's approval | Destructive | File load | Layers |
|---|---|---|---|---|
| `receipt.void` | may require it | yes (counts toward the burst freeze; its approval requires MFA) | no | core |

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |
| `reason` | text (at least 5 characters) | yes |

Minimal example (required fields only):

```http
POST /api/commands/receipt.void
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `conflict` (409): The receipt is already voided.
- `conflict` (409): Part of what was received has already been put away; correct those movements before voiding.

## Queries (read only)

### `view.asn`

Details of an expected document.

Read only. Permission: `view.asn`.

| Field | Type | Required |
|---|---|---|
| `asnId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.asn
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the ASN.

### `view.asns`

Expected documents (ASNs, purchase orders, transfers) with receiving progress.

Read only. Permission: `view.asns`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `status` | text | no |

Minimal example (required fields only):

```http
POST /api/queries/view.asns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.putaway_suggestion`

Suggests a location to put away an item and explains why.

Read only. Permission: `view.putaway_suggestion`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `sku` | text (1 to 64 characters) | yes |  |
| `lotCode` | text | no |  |
| `qty` | number (> 0) | yes |  |
| `status` | one of: `available`, `quarantine` | no | `"available"` |

Minimal example (required fields only):

```http
POST /api/queries/view.putaway_suggestion
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `view.receipt`

Details of a receipt with its lines, inspections and putaway tasks.

Read only. Permission: `view.receipt`.

| Field | Type | Required |
|---|---|---|
| `receiptId` | text (format uuid) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.receipt
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errors seen in its code (there may be others, for example from shared rules or from the database):

- `not_found` (404): Couldn't find the receipt.

### `view.receipt_discrepancies`

Receiving discrepancies and investigations (shortages, overages, refusals, unknown items, damage, arrivals).

Read only. Permission: `view.receipt_discrepancies`.

| Field | Type | Required | Default |
|---|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |  |
| `status` | one of: `open`, `resolved`, `all` | no | `"open"` |
| `kind` | text | no |  |

Minimal example (required fields only):

```http
POST /api/queries/view.receipt_discrepancies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receipts`

The warehouse's receipts.

Read only. Permission: `view.receipts`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |
| `status` | one of: `open`, `closed`, `void` | no |

Minimal example (required fields only):

```http
POST /api/queries/view.receipts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.receiving_board`

Receiving supervisor dashboard: open receipts, pending documents, discrepancies, inspections and putaway.

Read only. Permission: `view.receiving_board`.

| Field | Type | Required |
|---|---|---|
| `warehouseCode` | text (1 to 64 characters) | yes |

Minimal example (required fields only):

```http
POST /api/queries/view.receiving_board
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
