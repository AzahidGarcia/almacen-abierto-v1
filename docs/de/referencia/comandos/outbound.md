# Warenausgang: Aufträge und Wellen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/outbound.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 14 · Abfragen: 4

## Befehle

### `label.print`

Druckt das Etikett eines Kartons auf einem registrierten Drucker.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `label.print` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `containerId` | Text (Format uuid) | ja |
| `printerCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/label.print
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "printerCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Karton nicht gefunden.
- `invalid` (422): Das Etikett ist ungültig: …
- `not_found` (404): Drucker „…“ nicht gefunden.

### `order.allocate`

Reserviert Bestand für einen Auftrag nach der eingestellten Strategie.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.allocate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.allocate
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.cancel`

Bricht einen nicht versendeten Auftrag ab: gibt Reservierungen und Aufgaben frei; schon Kommissioniertes kommt mit Wiedereinlagerungsaufgaben an seinen Lagerplatz zurück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.cancel
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Auftrag ist schon ….

### `order.create`

Erfasst einen Ausgangsauftrag.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.create` | nein | nein | ja, Schritt 70: Ausgangsaufträge | core |

| Feld | Art | Pflichtfeld | Standard | Beschreibung |
|---|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |  |
| `orderNumber` | Text (1 bis 64 Zeichen) | ja |  |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `shipTo` | Objekt | nein | `{}` |  |
| `shipTo.name` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.contact` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.phone` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.street` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.city` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.state` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.postalCode` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.country` | Text (bis zu 200 Zeichen) | nein |  |  |
| `shipTo.reference` | Text (bis zu 200 Zeichen) | nein |  |  |
| `priority` | Ganzzahl (≥ 1, ≤ 99) | nein | `50` |  |
| `requestedShipDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |  |
| `lines` | Liste von Objekte (mindestens 1, maximal 5000) | ja |  |  |
| `lines[].lineNo` | Ganzzahl (> 0) | nein |  |  |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |  |  |
| `lines[].qty` | Zahl (> 0) | ja |  |  |
| `lines[].lotCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `lines[].customFields` | Objekt | nein |  | Campos personalizados de línea de pedido: { "codigo": valor }. Se definen en Campos personalizados. |
| `customFields` | Objekt | nein |  | Campos personalizados de pedido de salida: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "orderNumber": "DOC-1001",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

### `pack.add`

Legt das Gescannte in den Karton; prüft, ob es zum Auftrag gehört und schon kommissioniert ist. Beim stückweisen Packen ist jeder Scan ein Stück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.add` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `containerId` | Text (Format uuid) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | nein | `1` |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `serial` | Text (1 bis 64 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.add
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Karton nicht gefunden.
- `conflict` (409): Der Karton ist schon geschlossen.
- `invalid` (422): Packen Stück für Stück: Scanne jedes Stück, ohne eine Menge einzugeben.

### `pack.close`

Schließt den Karton. Wird das Gewicht erfasst, wird es mit dem erwarteten (Artikel + Karton) innerhalb der konfigurierten Toleranz verglichen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.close` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `containerId` | Text (Format uuid) | ja |
| `weightKg` | Zahl (> 0) | nein |
| `heightCm` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.close
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Karton nicht gefunden.
- `conflict` (409): Der Karton … ist nicht offen.
- `invalid` (422): Der Karton ist leer.

### `pack.open`

Öffnet einen Karton oder eine Palette, um einen Auftrag zu packen. Ein Karton kann auf einer Palette desselben Auftrags liegen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.open` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `orderId` | Text (Format uuid) | ja |  |
| `containerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `kind` | eines von: `box`, `pallet` | nein | `"box"` |
| `cartonTypeCode` | Text (1 bis 64 Zeichen) | nein |  |
| `parentContainerCode` | Text (1 bis 64 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.open
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Zuerst muss der Auftrag kommissioniert werden.
- `not_found` (404): Kartontyp „…“ nicht gefunden.
- `invalid` (422): Eine Palette kommt nicht auf eine andere.

### `pick.confirm`

Bestätigt das Kommissionierte durch Scannen von Lagerplatz und Artikel; bringt es in die Bereitstellungszone. Akzeptiert eine andere Charge, wenn sie die Strategie erfüllt, und Überkommissionierung innerhalb der Toleranz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.confirm` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `rotationOverrideReason` | Text (5 bis 300 Zeichen) | nein |
| `actualWeightKg` | Zahl (> 0) | nein |
| `containerCode` | Text (1 bis 64 Zeichen) | nein |
| `confirmOverPick` | ja/nein | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

### `pick.short`

Meldet eine Fehlmenge bei der Kommissionierung: nimmt, was da ist, gibt den Rest frei, fordert eine Zählung des Lagerplatzes an, sucht einen anderen Lagerplatz und wendet, wenn es keinen mehr gibt, die Entscheidung bei Fehlmenge an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.short` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `foundQty` | Zahl (≥ 0) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (mindestens 3 Zeichen) | ja |
| `actualWeightKg` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist keine Kommissionierung.
- `invalid` (422): Du hast einen anderen Lagerplatz gescannt: Melde die Fehlmenge an dem Lagerplatz, den die Aufgabe angibt.

### `printer.register`

Erfasst einen Etikettendrucker im Netzwerk (ZPL, Port 9100).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `printer.register` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `code` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (mindestens 1 Zeichen) | ja |  |
| `host` | Text (Muster `^[A-Za-z0-9.-]+$`) | ja |  |
| `port` | Ganzzahl (≥ 1, ≤ 65535) | nein | `9100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/printer.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "host": "texto"
  }
}
```

### `return.receive`

Nimmt eine Kundenretoure an und entscheidet über ihr Ziel: wieder einlagern, Quarantäne oder beschädigt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `return.receive` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `disposition` | eines von: `restock`, `quarantine`, `damaged` | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |
| `orderNumber` | Text (1 bis 64 Zeichen) | nein |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/return.receive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "disposition": "restock",
    "reason": "Nota de ejemplo"
  }
}
```

### `shipment.ship`

Versendet kommissionierte Aufträge: bucht den Bestand aus dem Lager aus und meldet es per Ereignis (zum Beispiel EDI 945).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `shipment.ship` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `orderIds` | Liste von Text (Format uuid) (mindestens 1, maximal 500) | ja |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `trackingNumber` | Text (bis zu 100 Zeichen) | nein |  |
| `allowPartial` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/shipment.ship
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Spediteur „…“ nicht gefunden.
- `invalid` (422): Alle Aufträge einer Sendung müssen aus demselben Lager sein.
- `conflict` (409): Der Auftrag … ist …: Es gibt nichts Kommissioniertes zu versenden.
- `conflict` (409): Der Auftrag … ist nicht vollständig. Nutze „Teilversand“, wenn es so vereinbart ist.
- `conflict` (409): Der Auftrag … hat ungepackte Ware oder offene Kartons.

### `wave.plan`

Fasst offene Aufträge nach Kriterien oder einer Wellenvorlage zu einer Welle zusammen. Um vorher zu sehen, was herauskäme, nutze wave.preview.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `wave.plan` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `templateCode` | Text (1 bis 64 Zeichen) | nein |
| `stagingLocationCode` | Text (1 bis 64 Zeichen) | nein |
| `pickMethod` | eines von: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | nein |
| `orderNumbers` | Liste von Text (1 bis 64 Zeichen) | nein |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `shipBy` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `maxOrders` | Ganzzahl (≥ 1, ≤ 5000) | nein |
| `maxPriority` | Ganzzahl (≥ 1, ≤ 99) | nein |
| `cutoffTime` | Text (Muster `^\d{2}:\d{2}$`) | nein |
| `clusterSize` | Ganzzahl (≥ 1, ≤ 50) | nein |
| `replenishFirst` | ja/nein | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/wave.plan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Wellenvorlage „…“ nicht gefunden.
- `invalid` (422): Gib den Bereitstellungsplatz oder eine Wellenvorlage an.
- `invalid` (422): … ist kein Bereitstellungs- oder Versandplatz.
- `invalid` (422): Keine Aufträge, die diese Kriterien erfüllen.

### `wave.release`

Gibt eine Welle frei: teilt Bestand zu und legt die Kommissionieraufgaben in Laufwegreihenfolge an. Verlangt die Welle vorherigen Nachschub, werden zuerst die Nachschubaufgaben angelegt, und es wird gewartet, bis sie erledigt sind.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `wave.release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `waveId` | Text (Format uuid) | ja |  |
| `ignoreReplenishment` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/wave.release
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Welle nicht gefunden.
- `conflict` (409): Die Welle ist ….
- `conflict` (409): Die Welle wartet auf … Nachschubaufgaben. Erledige sie oder gib frei, ohne auf den Nachschub zu warten.
- `invalid` (422): Diese Aufgabe ist keine Kommissionierung.
- `invalid` (422): Du hast einen anderen Lagerplatz gescannt (…): Geh zu …, den die Aufgabe angibt.
- `invalid` (422): Das ist nicht der Artikel der Aufgabe: Du hast … gescannt, und die Aufgabe verlangt ….
- `conflict` (409): Die Ladeeinheit … ist nicht mehr offen.
- `invalid` (422): In dieser Aufgabe sind nur noch … zu kommissionieren.
- `invalid` (422): Es sind nur noch … zu kommissionieren, und die Toleranz für Überkommissionierung ist …: Bring den Überschuss auf den Lagerplatz zurück.
- `invalid` (422): Du hast … erfasst, und es fehlen nur …. Wenn du wirklich zu viel entnommen hast, bestätige die Überkommissionierung.
- `invalid` (422): Scanne die in der Aufgabe angegebene Seriennummer ….

## Abfragen (nur Lesezugriff)

### `view.label`

Etikett eines Kartons in ZPL (Zebra-Drucker) oder Daten zum Drucken als PDF aus dem Browser.

Nur Lesezugriff. Berechtigung: `view.label`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `containerId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.label
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Karton nicht gefunden.

### `view.order`

Details eines Auftrags mit Positionen, Zuteilungen und Kartons.

Nur Lesezugriff. Berechtigung: `view.order`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.order
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Auftrag nicht gefunden.

### `view.orders`

Ausgangsaufträge mit ihrem Fortschritt.

Nur Lesezugriff. Berechtigung: `view.orders`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | Text | nein |  |
| `search` | Text | nein |  |
| `limit` | Ganzzahl (≤ 2000) | nein | `300` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.waves`

Kommissionierwellen mit Fortschritt.

Nur Lesezugriff. Berechtigung: `view.waves`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.waves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
