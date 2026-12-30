# Retouren und RTV

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/returns.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 14 · Abfragen: 5

## Befehle

### `disposal.create`

Vernichtet beschädigten, in Quarantäne liegenden oder gesperrten Bestand. Braucht immer die Freigabe einer anderen Person und hinterlässt einen Nachweis (Methode, Zeuge und Protokollnummer).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `disposal.create` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `qty` | Zahl (> 0) | ja |
| `status` | eines von: `available`, `quarantine`, `damaged`, `hold` | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |
| `evidence` | Objekt | ja |
| `evidence.method` | Text (3 bis 100 Zeichen) | ja |
| `evidence.witness` | Text (3 bis 100 Zeichen) | ja |
| `evidence.reference` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/disposal.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "status": "available",
    "reason": "Nota de ejemplo",
    "evidence": {
      "method": "texto",
      "witness": "texto",
      "reference": "texto"
    }
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Lieferantenrücksendung nicht gefunden.

### `rma.cancel`

Bricht eine RMA ab, von der noch nichts angenommen wurde.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rmaId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.cancel
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die RMA … ist schon ….
- `conflict` (409): Aus dieser RMA wurde schon Ware angenommen: Schließ sie ab, statt sie zu stornieren.

### `rma.close`

Schließt eine RMA ab, auch wenn noch Ware fehlt. Mit ungeprüften Stücken lässt sie sich nicht abschließen. Gibt das Ergebnis für die Erstattung aus.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.close` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rmaId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.close
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die RMA … ist schon ….
- `conflict` (409): In der RMA … sind noch … Stücke ungeprüft: Prüf sie vor dem Abschließen.

### `rma.create`

Genehmigt eine Kundenretoure (RMA) gegen ihren ursprünglichen Auftrag: Artikel, Mengen und Grund. Außerhalb der Rückgabefrist braucht es eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.create` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `rmaNumber` | Text (1 bis 64 Zeichen) | nein |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `orderNumber` | Text (1 bis 64 Zeichen) | nein |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |
| `lines` | Liste von Objekte (mindestens 1, maximal 500) | ja |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |
| `lines[].qty` | Zahl (> 0) | ja |
| `lines[].reasonCode` | Text (bis zu 40 Zeichen) | nein |
| `lines[].serial` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo",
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

- `invalid` (422): Gib den ursprünglichen Auftrag an: Dieses Lager genehmigt nur Retouren versendeter Aufträge.
- `conflict` (409): Der Auftrag … ist …: Zurückgegeben werden kann nur, was schon versendet wurde.
- `not_found` (404): Kunde „…“ nicht gefunden.
- `invalid` (422): …: Bei Seriennummern genehmigt jede Position ein Stück.
- `invalid` (422): … ist nicht im Auftrag ….
- `invalid` (422): Aus Auftrag … lassen sich nur … von … genehmigen (versendet wurden …).
- `invalid` (422): Die Seriennummer … ging nicht mit dem Auftrag … hinaus.

### `rma.extend`

Verlängert die Gültigkeit einer abgelaufenen oder bald ablaufenden RMA (im Audit-Log steht, wer und warum).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.extend` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rmaId` | Text (Format uuid) | ja |
| `validUntil` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.extend
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "validUntil": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die RMA … ist schon ….

### `rma.inspect`

Entscheidet über die Verwendung zurückgegebener Stücke: wieder einlagern (verfügbar), aufbereiten (legt VAS-Arbeit an), an den Lieferanten zurück, vernichten (mit Nachweis und Freigabe einer anderen Person) oder in Quarantäne lassen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.inspect` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptLineId` | Text (Format uuid) | nein |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `rmaNumber` | Text (1 bis 64 Zeichen) | nein |
| `sku` | Text (1 bis 64 Zeichen) | nein |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `qty` | Zahl (> 0) | ja |
| `disposition` | eines von: `restock`, `recondition`, `rtv`, `destroy`, `quarantine` | ja |
| `reason` | Text (bis zu 300 Zeichen) | nein |
| `toLocationCode` | Text (1 bis 64 Zeichen) | nein |
| `instructions` | Text (bis zu 500 Zeichen) | nein |
| `evidence` | Objekt | nein |
| `evidence.method` | Text (3 bis 100 Zeichen) | ja |
| `evidence.witness` | Text (3 bis 100 Zeichen) | ja |
| `evidence.reference` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.inspect
Content-Type: application/json

{
  "input": {
    "qty": 1,
    "disposition": "restock"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): In dieser Position sind nur noch … Stücke zu prüfen.
- `conflict` (409): Die RMA … ist abgebrochen.
- `conflict` (409): Das Stück kam beschädigt an: Es kann nicht wieder verfügbar werden. Bereite es auf, sende es an den Lieferanten zurück oder vernichte es.
- `conflict` (409): Die Charge ist abgelaufen: Sie kann nicht wieder verfügbar werden. Sende sie an den Lieferanten zurück oder vernichte sie.
- `conflict` (409): Diese Seriennummer hat dieses Lager nicht verlassen: Sie bleibt in Quarantäne, bis sie geklärt ist.
- `conflict` (409): Die Charge ist gesperrt: Sie kann nicht wieder verfügbar werden, bis sie freigegeben wird.
- `conflict` (409): Dieser Artikel wird mit geöffneter Verpackung nicht wieder eingelagert (Einstellung des Lagers). Bereite ihn auf oder vernichte ihn.
- `invalid` (422): Für die Vernichtung braucht es einen Nachweis: Methode, Zeuge und Protokollnummer oder Foto.
- `invalid` (422): Gib den Grund der Vernichtung an.
- `not_found` (404): Retourenposition nicht gefunden.
- `invalid` (422): Gib die Retourenposition an oder das Lager, die RMA und den Artikel.
- `not_found` (404): In der RMA … gibt es keine noch zu prüfenden Stücke von ….

### `rma.receive_close`

Schließt den Eingang einer Retoure ab (die RMA bleibt offen, wenn Ware oder Prüfung fehlt).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.receive_close` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `returnReceiptId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.receive_close
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Diese Retourenannahme ist schon abgeschlossen.

### `rma.receive_line`

Nimmt ein zurückgegebenes Stück oder eine Menge gegen die RMA an. Prüft Artikel, Menge, Seriennummer und MHD; bleibt bis zur Prüfung in Quarantäne.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.receive_line` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `returnReceiptId` | Text (Format uuid) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |
| `serial` | Text (1 bis 64 Zeichen) | nein |  |
| `condition` | eines von: `good`, `opened`, `damaged` | nein | `"good"` |
| `note` | Text (bis zu 300 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.receive_line
Content-Type: application/json

{
  "input": {
    "returnReceiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Diese Retourenannahme ist schon abgeschlossen.
- `invalid` (422): … ist chargengeführt: Erfasse die Charge des zurückgegebenen Stücks.
- `invalid` (422): … ist seriennummerngeführt: Scanne die Seriennummer des zurückgegebenen Stücks.
- `invalid` (422): Mit Seriennummer wird jeweils ein Stück angenommen.
- `invalid` (422): … ist in der RMA … nicht genehmigt. Leg es beiseite und lass die RMA korrigieren.
- `invalid` (422): Die RMA … genehmigt noch … von …, und es sollen … angenommen werden. Nimm nur das Genehmigte an und leg den Rest beiseite.
- `invalid` (422): Die Seriennummer … ist nicht die in der RMA … genehmigte.
- `conflict` (409): …. Wird nicht angenommen: Leg es beiseite und melde es.

### `rma.receive_open`

Öffnet die Annahme einer Retoure am Retourentisch oder -tor, indem die RMA gescannt wird. Ohne RMA nur, wenn das Lager es erlaubt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rma.receive_open` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `rmaNumber` | Text (1 bis 64 Zeichen) | nein |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `orderNumber` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rma.receive_open
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Lagerplatz für Retouren, Wareneingang oder Quarantäne.
- `conflict` (409): Diese Retoure hat keine RMA, und das Lager nimmt keine Retouren ohne Genehmigung an. Bitte darum, die RMA anzulegen, oder weise die Lieferung ab.

### `rtv.cancel`

Bricht eine Rücksendung an den Lieferanten ab; wurde schon etwas kommissioniert, kommt es mit demselben Status an den angegebenen Lagerplatz zurück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rtv.cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rtvId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |
| `returnToLocationCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rtv.cancel
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Rücksendung … ist schon ….
- `invalid` (422): Ein Teil dieser Rücksendung ist schon kommissioniert: Gib an, auf welchen Lagerplatz er zurückgehen soll.

### `rtv.create`

Legt einen Auftrag zur Rücksendung an den Lieferanten an mit dem, was zurückgeht (standardmäßig aus Quarantäne, beschädigt oder gesperrt).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rtv.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `supplierCode` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `rtvNumber` | Text (1 bis 64 Zeichen) | nein |
| `vendorAuth` | Text (bis zu 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |
| `lines` | Liste von Objekte (mindestens 1, maximal 500) | ja |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |
| `lines[].qty` | Zahl (> 0) | ja |
| `lines[].lotCode` | Text (1 bis 64 Zeichen) | nein |
| `lines[].serial` | Text (1 bis 64 Zeichen) | nein |
| `lines[].fromStatuses` | Liste von eines von: `available`, `quarantine`, `damaged`, `hold` (mindestens 1) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rtv.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "supplierCode": "CODIGO-1",
    "reason": "Nota de ejemplo",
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

- `not_found` (404): Lieferant „…“ nicht gefunden.

### `rtv.pick`

Kommissioniert, was an den Lieferanten zurückgeht, von seinem Lagerplatz (Quarantäne, beschädigt oder gesperrt) auf den Versandtisch. Der Status bleibt erhalten: Es wird nie mit verfügbarem Bestand gemischt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rtv.pick` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rtvId` | Text (Format uuid) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `stagingLocationCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rtv.pick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Rücksendung … ist ….
- `invalid` (422): … ist kein Bereitstellungs- oder Versandplatz.
- `invalid` (422): … ist in der Rücksendung … nicht offen.
- `invalid` (422): Die gescannte Charge oder Seriennummer gehört nicht zur Rücksendung ….
- `invalid` (422): In dieser Retoure fehlen nur noch … von ….
- `conflict` (409): Auf … sind keine … von … mit Status … zum Zurücksenden.

### `rtv.ship`

Versendet die Rücksendung an den Lieferanten: bucht das Kommissionierte aus dem Lager aus und gibt „rtv.shipped“ aus, damit der Einkauf die Gutschrift einfordert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rtv.ship` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `rtvId` | Text (Format uuid) | ja |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `trackingNumber` | Text (bis zu 100 Zeichen) | nein |  |
| `allowPartial` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rtv.ship
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Rücksendung … ist schon ….
- `conflict` (409): In der Rücksendung … ist nichts kommissioniert.
- `conflict` (409): Die Rücksendung … ist nicht vollständig. Nutze „Teilversand“, wenn der Lieferant es akzeptiert hat.
- `not_found` (404): Spediteur „…“ nicht gefunden.

### `rtv.unpick`

Korrigiert eine falsche RTV-Kommissionierung: bringt, was am Versandtisch liegt, mit demselben Status an einen Lagerplatz zurück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rtv.unpick` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rtvId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rtv.unpick
Content-Type: application/json

{
  "input": {
    "rtvId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Rücksendung … ist schon ….
- `invalid` (422): Auf dem Versandtisch liegen nur … kommissionierte Stück dieses Artikels.

## Abfragen (nur Lesezugriff)

### `view.disposals`

Bestandsvernichtungen mit Nachweis und Freigabe.

Nur Lesezugriff. Berechtigung: `view.disposals`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.disposals
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.return_pending`

Zurückgegebene Stücke, die auf die Prüfung warten, mit ihren Kennzeichen (abgelaufen, beschädigt, unbekannte Seriennummer).

Nur Lesezugriff. Berechtigung: `view.return_pending`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.return_pending
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rma`

Details einer RMA: genehmigte Positionen, Angenommenes, Prüfungen und Ergebnis.

Nur Lesezugriff. Berechtigung: `view.rma`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `rmaId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rma
Content-Type: application/json

{
  "input": {
    "rmaId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): RMA nicht gefunden.

### `view.rmas`

Kundenretouren (RMA) mit ihrem Fortschritt bei Annahme und Prüfung.

Nur Lesezugriff. Berechtigung: `view.rmas`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | Text | nein |  |
| `limit` | Ganzzahl (≤ 2000) | nein | `300` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rmas
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rtvs`

Lieferantenrücksendungen mit Fortschritt.

Nur Lesezugriff. Berechtigung: `view.rtvs`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `status` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rtvs
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
