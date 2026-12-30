# Eingänge: Lieferavise und Annahme

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/inbound.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 14 · Abfragen: 7

## Befehle

### `asn.cancel`

Bricht ein erwartetes Dokument ab, dessen Annahme noch nicht begonnen hat.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `asn.cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `asnId` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Lieferavis (ASN) nicht gefunden.
- `conflict` (409): Das Lieferavis ist …; abbrechen lässt es sich nur, solange es offen ist.

### `asn.close_short`

Schließt ein Dokument ab, auch wenn Ware fehlt (der Lieferant schickt sie nicht mehr). Erfasst jede Fehlmenge und meldet sie per Ereignis.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `asn.close_short` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `asnId` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Dokument nicht gefunden.
- `conflict` (409): … ist schon ….
- `conflict` (409): Der Wareneingang … ist noch offen: Schließe ihn, bevor du das Dokument mit Fehlmenge abschließt.

### `asn.create`

Erfasst, was angenommen werden soll: Lieferavis (ASN) des Lieferanten oder Bestellung beim Lieferanten ohne ASN (docKind purchase_order).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `asn.create` | nein | nein | ja, Schritt 60: Lieferavise (ASN) | core |

| Feld | Art | Pflichtfeld | Standard | Beschreibung |
|---|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |  |
| `asnNumber` | Text (1 bis 64 Zeichen) | ja |  |  |
| `docKind` | eines von: `asn`, `purchase_order` | nein | `"asn"` |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `supplierCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `expectedAt` | Text (Format date-time) | nein |  |  |
| `reference` | Text (bis zu 200 Zeichen) | nein |  |  |
| `lines` | Liste von Objekte (mindestens 1, maximal 5000) | ja |  |  |
| `lines[].lineNo` | Ganzzahl (> 0) | nein |  |  |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |  |  |
| `lines[].qty` | Zahl (> 0) | ja |  |  |
| `lines[].lotCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `lines[].expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |  |
| `lines[].lpnCode` | Text (1 bis 64 Zeichen) | nein |  |  |
| `customFields` | Objekt | nein |  | Campos personalizados de aviso de llegada (asn) u orden de compra: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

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

Erfasst eine Umlagerung aus einem anderen Lager, um sie hier anzunehmen. Wird beim Versand vom Umlagerungsprozess aufgerufen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `asn.expect_transfer` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `transferNumber` | Text (1 bis 64 Zeichen) | ja |
| `sourceWarehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `expectedAt` | Text (Format date-time) | nein |
| `lines` | Liste von Objekte (mindestens 1, maximal 5000) | ja |
| `lines[].lineNo` | Ganzzahl (> 0) | nein |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |
| `lines[].qty` | Zahl (> 0) | ja |
| `lines[].lotCode` | Text (1 bis 64 Zeichen) | nein |
| `lines[].expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `lines[].lpnCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Quell- und Ziellager der Umlagerung sind dasselbe.

### `receipt.close`

Schließt die Annahme ab und meldet Differenzen gegenüber dem Dokument. Ist alles angekommen, wird das Dokument geschlossen; fehlt etwas, bleibt es offen für eine weitere Lieferung oder um es mit Fehlmenge abzuschließen (asn.close_short).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.close` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/receipt.close
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Wareneingang ist schon ….

### `receipt.correct_line`

Korrigiert eine falsch angenommene Position (Menge, Artikel, Charge, MHD, Seriennummer): macht das Angenommene rückgängig und nimmt, falls angegeben, das Richtige an. Gilt als menschlicher Fehler und steht im Audit-Log; nichts wird gelöscht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.receive_line` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptLineId` | Text (Format uuid) | ja |
| `reason` | Text (5 bis 500 Zeichen) | ja |
| `replacement` | Objekt | nein |
| `replacement.sku` | Text (1 bis 64 Zeichen) | nein |
| `replacement.qty` | Zahl (> 0) | nein |
| `replacement.uom` | Text (1 bis 10 Zeichen) | nein |
| `replacement.lotCode` | Text (1 bis 64 Zeichen) | nein |
| `replacement.expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `replacement.serial` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Wareneingangsposition nicht gefunden.
- `conflict` (409): Diese Position wurde schon storniert oder korrigiert.
- `conflict` (409): Der Wareneingang ist storniert.
- `conflict` (409): Diese Position wurde schon (ganz oder teilweise) eingelagert. Bring die Ware ans Tor zurück oder korrigiere die Einlagerung mit movement.correct, bevor du den Wareneingang korrigierst.
- `conflict` (409): Die Qualität hat über diese Position schon entschieden; korrigiere mit movement.correct an den Qualitätsbewegungen.

### `receipt.open`

Öffnet einen Wareneingang an einem Tor: gegen Lieferavis, Bestellung, Umlagerung oder blind. Prüft das Zeitfenster (zu spät, zu früh, ohne Zeitfenster).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.open` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld | Beschreibung |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `dockLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `asnNumber` | Text (1 bis 64 Zeichen) | nein |  |
| `poNumber` | Text (1 bis 64 Zeichen) | nein |  |
| `transferNumber` | Text (1 bis 64 Zeichen) | nein |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `note` | Text (bis zu 500 Zeichen) | nein |  |
| `customFields` | Objekt | nein | Campos personalizados de recepción: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Der Lagerplatz … ist kein Annahmeplatz.
- `invalid` (422): … … gehört zu einem anderen Lager.
- `conflict` (409): … … ist ….

### `receipt.receive_line`

Nimmt das am Tor Gescannte an (stückweise, als Karton oder als Palette mit LPN) und legt die Einlagerungsaufgabe an. Prüft Charge, MHD, Restlaufzeit, Temperatur, Seriennummer, Beschädigtes und die Vorgaben des Dokuments; Zweifelhaftes verlangt Freigabe oder bleibt gesperrt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.receive_line` | kann sie verlangen | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `uom` | Text (1 bis 10 Zeichen) | nein |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `lpnCode` | Text (1 bis 64 Zeichen) | nein |
| `temperatureC` | Zahl (≥ -80, ≤ 80) | nein |
| `actualWeightKg` | Zahl (> 0) | nein |
| `keyed` | ja/nein | nein |
| `keyedReason` | Text (bis zu 200 Zeichen) | nein |
| `damagedQty` | Zahl (≥ 0) | nein |
| `damageReason` | Text (bis zu 60 Zeichen) | nein |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Nimmt mit einem Scan eine ganze Palette (LPN/SSCC) so an, wie das Dokument sie ankündigt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.receive_line` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `temperatureC` | Zahl (≥ -80, ≤ 80) | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein Blind-Wareneingang weiß nicht, was auf der Palette ist: Nimm Stück für Stück an.
- `not_found` (404): Palette … in … nicht gefunden. Nimm sie Stück für Stück an.
- `invalid` (422): Die Palette enthält Artikel mit Seriennummer: Scanne jede Seriennummer.
- `conflict` (409): Die Palette … wurde schon angenommen.

### `receipt.receive_unknown`

Nimmt etwas an, das nicht in den Stammdaten angelegt ist: Es bleibt gesperrt auf dem Klärungsplatz, und eine Klärung wird eröffnet.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.receive_line` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |
| `scannedCode` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `description` | Text (3 bis 300 Zeichen) | ja |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Wareneingang … ist ….

### `receipt.refuse`

Erfasst Ware, die am Tor abgelehnt wird (kommt nicht in den Bestand): abgelaufen, beschädigt, außerhalb der Temperatur, nicht bestellt...

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.receive_line` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | nein |
| `scannedCode` | Text (1 bis 64 Zeichen) | nein |
| `qty` | Zahl (> 0) | ja |
| `uom` | Text (1 bis 10 Zeichen) | nein |
| `reason` | eines von: `damaged`, `expired`, `short_shelf_life`, `temperature`, `not_ordered`, `wrong_item`, `other` | ja |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Wareneingang … ist ….
- `invalid` (422): Gib die SKU an oder was auf dem Etikett steht.

### `receipt.resolve_discrepancy`

Markiert eine Wareneingangsabweichung als erledigt, mit dem, was getan wurde (Reklamation beim Lieferanten, Neuetikettierung usw.).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.resolve_discrepancy` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `discrepancyId` | Text (Format uuid) | ja |
| `resolution` | Text (3 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Abweichung nicht gefunden.
- `invalid` (422): Ein unbekannter Artikel wird mit receipt.resolve_unknown abgeschlossen (identifizieren oder zurückgeben).
- `conflict` (409): Die Abweichung ist schon erledigt.

### `receipt.resolve_unknown`

Schließt die Klärung eines unbekannten Artikels ab: identifiziert ihn (schon angelegt) und schickt ihn zur Einlagerung oder sendet ihn an den Lieferanten zurück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.resolve_unknown` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `investigationId` | Text (Format uuid) | ja |
| `action` | eines von: `identify`, `return_to_vendor` | ja |
| `sku` | Text (1 bis 64 Zeichen) | nein |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `resolution` | Text (3 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Klärung nicht gefunden.
- `invalid` (422): Diese Abweichung ist kein unbekannter Artikel; nutze receipt.resolve_discrepancy.
- `conflict` (409): Die Klärung ist schon abgeschlossen.
- `conflict` (409): Der Wareneingang wurde storniert.
- `invalid` (422): Gib die SKU an, unter der er schon angelegt wurde.

### `receipt.void`

Storniert einen irrtümlich erfassten Wareneingang: macht das Angenommene rückgängig (wenn es noch am Tor steht) und bricht seine Einlagerungen ab. Braucht eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.void` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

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

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Wareneingang ist schon storniert.
- `conflict` (409): Ein Teil des Angenommenen ist schon eingelagert; korrigiere diese Bewegungen, bevor du stornierst.

## Abfragen (nur Lesezugriff)

### `view.asn`

Details eines erwarteten Dokuments.

Nur Lesezugriff. Berechtigung: `view.asn`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `asnId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.asn
Content-Type: application/json

{
  "input": {
    "asnId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Lieferavis (ASN) nicht gefunden.

### `view.asns`

Erwartete Dokumente (Lieferavise, Bestellungen, Umlagerungen) mit Annahmefortschritt.

Nur Lesezugriff. Berechtigung: `view.asns`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `status` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Schlägt einen Lagerplatz zum Einlagern eines Artikels vor und erklärt, warum.

Nur Lesezugriff. Berechtigung: `view.putaway_suggestion`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `lotCode` | Text | nein |  |
| `qty` | Zahl (> 0) | ja |  |
| `status` | eines von: `available`, `quarantine` | nein | `"available"` |

Minimales Beispiel (nur die Pflichtfelder):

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

Details eines Wareneingangs mit Positionen, Prüfungen und Einlagerungsaufgaben.

Nur Lesezugriff. Berechtigung: `view.receipt`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.receipt
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Wareneingang nicht gefunden.

### `view.receipt_discrepancies`

Abweichungen und Klärungen beim Wareneingang (Fehlmengen, Übermengen, Abweisungen, Unbekanntes, Beschädigtes, Ankünfte).

Nur Lesezugriff. Berechtigung: `view.receipt_discrepancies`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | eines von: `open`, `resolved`, `all` | nein | `"open"` |
| `kind` | Text | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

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

Wareneingänge des Lagers.

Nur Lesezugriff. Berechtigung: `view.receipts`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `status` | eines von: `open`, `closed`, `void` | nein |

Minimales Beispiel (nur die Pflichtfelder):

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

Übersicht der Schichtleitung im Wareneingang: offene Wareneingänge, offene Dokumente, Abweichungen, Prüfungen und Einlagerung.

Nur Lesezugriff. Berechtigung: `view.receiving_board`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.receiving_board
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
