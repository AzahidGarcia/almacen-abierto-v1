# Lkw-Beladung

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/loads.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 15 · Abfragen: 3

## Befehle

### `load.assign`

Weist Aufträge einem Stopp der Beladung zu, per Auftragsnummer oder durch Scannen einer ihrer Ladeeinheiten. Ein Auftrag fährt vollständig in einer einzigen Beladung. Prüft die Kapazität des Fahrzeugs.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.assign` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `stopSequence` | Ganzzahl (> 0) | ja |
| `orders` | Liste von Objekte (mindestens 1, maximal 500) | ja |
| `orders[].orderNumber` | Text (1 bis 64 Zeichen) | nein |
| `orders[].containerCode` | Text (1 bis 64 Zeichen) | nein |
| `orders[].volumeM3` | Zahl (≥ 0) | nein |
| `orders[].palletPositions` | Zahl (≥ 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.assign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stopSequence": 1,
    "orders": [
      {}
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Stopp … in der Beladung … nicht gefunden.
- `not_found` (404): Auftrag „…“ in diesem Lager nicht gefunden.
- `invalid` (422): Den Auftrag „…“ gibt es bei mehreren Mandanten: Weise ihn zu, indem du eine seiner Ladeeinheiten scannst.
- `not_found` (404): Container „…“ in diesem Lager nicht gefunden.
- `conflict` (409): Der Auftrag … ist …: Er kann nicht verladen werden.
- `conflict` (409): Der Auftrag … ist schon in dieser Beladung (Stopp …).
- `conflict` (409): Der Auftrag … ist schon in der Beladung … (Stopp …). Nimm ihn zuerst dort heraus.

### `load.cancel`

Bricht eine Beladung ab, die noch nicht abgefahren ist. Ihre Aufträge und Ladeeinheiten werden für eine andere Beladung frei (bleiben in der Bereitstellung). War schon etwas an Bord, braucht es eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.cancel` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.cancel
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.change_dock`

Ändert das Tor der Beladung (zum Beispiel, wenn der Lkw an ein anderes Tor gefahren ist). Schon Verladenes bleibt an Bord.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.change_dock` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `dockLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.change_dock
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "dockLocationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Die Beladung ist schon an Tor ….

### `load.change_vehicle`

Ändert das Fahrzeug (Art, Kapazität, Anhänger oder Kennzeichen). Waren schon Ladeeinheiten an Bord, müssen sie im neuen Fahrzeug erneut gescannt werden.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.change_vehicle` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `vehicleType` | eines von: `dry_van`, `reefer`, `flatbed`, `van` | nein |
| `maxWeightKg` | Zahl (> 0) | nein |
| `maxVolumeM3` | Zahl (> 0) | nein |
| `maxPalletPositions` | Ganzzahl (> 0) | nein |
| `trailerNumber` | Text (bis zu 40 Zeichen) | nein |
| `plates` | Text (bis zu 20 Zeichen) | nein |
| `trailerId` | Text (Format uuid) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.change_vehicle
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.close`

Schließt die Beladung mit ihrer Plombennummer ab. Fehlen Ladeeinheiten, lässt es sich nicht abschließen, außer als Teilabschluss mit Grund und Freigabe einer anderen Person.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.close` | kann sie verlangen | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `sealNumber` | Text (bis zu 40 Zeichen) | nein |
| `partialReason` | Text (3 bis 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.close
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib die Plombennummer ein, um die Beladung abzuschließen.
- `invalid` (422): Die Plombe „…“ hat nicht das erwartete Format. Prüfe die auf der Plombe gedruckte Nummer.
- `conflict` (409): Die Plombe … wurde schon bei der Beladung … verwendet. Eine Plombe wird nicht wiederverwendet: Prüfe die Nummer.
- `conflict` (409): Die Plombe … wurde beim Wiederöffnen dieser Beladung schon gebrochen: Nimm eine neue Plombe.
- `conflict` (409): Auf dem Lkw ist kein Container: Es gibt nichts abzuschließen.
- `conflict` (409): Abschließen nicht möglich: … Lade sie auf oder, falls so vereinbart, schließ teilweise mit Begründung ab (verlangt Freigabe).
- `conflict` (409): Ein Auftrag kann nicht geteilt versendet werden: … Lade den Rest oder lade die Ware dieses Auftrags ab.

### `load.create`

Plant eine Beladung: Spediteur, Fahrzeug mit Kapazität, Anhänger oder Kennzeichen, Tor, Abfahrtsfenster und Stopps.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `loadNumber` | Text (1 bis 64 Zeichen) | nein |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `vehicleType` | eines von: `dry_van`, `reefer`, `flatbed`, `van` | nein | `"dry_van"` |
| `maxWeightKg` | Zahl (> 0) | nein |  |
| `maxVolumeM3` | Zahl (> 0) | nein |  |
| `maxPalletPositions` | Ganzzahl (> 0) | nein |  |
| `trailerNumber` | Text (bis zu 40 Zeichen) | nein |  |
| `plates` | Text (bis zu 20 Zeichen) | nein |  |
| `driverName` | Text (bis zu 120 Zeichen) | nein |  |
| `dockLocationCode` | Text (1 bis 64 Zeichen) | nein |  |
| `departureFrom` | Text (Format date-time) | nein |  |
| `departureTo` | Text (Format date-time) | nein |  |
| `notes` | Text (bis zu 500 Zeichen) | nein |  |
| `stops` | Liste von Objekte (maximal 100) | nein | `[]` |
| `stops[].sequence` | Ganzzahl (> 0) | nein |  |
| `stops[].name` | Text (1 bis 120 Zeichen) | ja |  |
| `stops[].customerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `stops[].shipTo` | Objekt | nein | `{}` |
| `stops[].shipTo.name` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.contact` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.phone` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.street` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.city` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.state` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.postalCode` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.country` | Text (bis zu 200 Zeichen) | nein |  |
| `stops[].shipTo.reference` | Text (bis zu 200 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Abfahrtsfenster endet, bevor es beginnt.
- `conflict` (409): Die Beladung … gibt es schon.

### `load.reopen`

Öffnet eine abgeschlossene Beladung wieder, die noch nicht abgefahren ist. Die Plombe gilt als gebrochen (bleibt im Verlauf). Verlangt Begründung und Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.reopen` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.reopen
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `load.scan`

Lädt einen Container (Karton oder Palette) per Scan auf den Lkw. Lehnt Container einer anderen Beladung, nicht bereite oder doppelte ab und prüft die Stoppreihenfolge.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.scan` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `containerCode` | Text (1 bis 64 Zeichen) | ja |
| `dockLocationCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.scan
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Du bist an Tor …, aber die Beladung … ist an einem anderen Tor.
- `not_found` (404): Container „…“ nicht gefunden.
- `conflict` (409): Die Ladeeinheit … ist an Bord der Beladung …: Sie gehört nicht zu diesem Lkw.
- `conflict` (409): Die Ladeeinheit … ist keiner Beladung zugewiesen. Bitte die Schichtleitung, ihren Auftrag zuzuweisen.
- `conflict` (409): Die Ladeeinheit … gehört zur Beladung … (Stopp …): Lade sie nicht auf diesen Lkw.
- `conflict` (409): Die Ladeeinheit … ist noch offen: Schließe sie beim Packen, bevor du sie auflädst.
- `conflict` (409): Die Ladeeinheit … wurde schon versendet.
- `conflict` (409): Die Ladeeinheit … ist nicht bereit: …

### `load.ship`

Versendet eine abgeschlossene Beladung: ruft den Auftragsversand für jeden Stopp und Mandanten auf und meldet die Details pro Stopp (EDI 856).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.ship` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.ship
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Seit dem Abschluss hat sich etwas geändert: … Öffne die Beladung wieder, um es zu prüfen.
- `conflict` (409): Die Beladung hat keine Aufträge zum Versenden.

### `load.start`

Beginnt am Handscanner, einen Lkw zu beladen: Scanne die Beladung und das Tor, an dem er steht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.start` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `loadNumber` | Text (1 bis 64 Zeichen) | ja |
| `dockLocationCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "loadNumber": "DOC-1001",
    "dockLocationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Beladung „…“ in diesem Lager nicht gefunden.
- `conflict` (409): Die Beladung … ist an Tor …, nicht an …. Ist der Lkw umgesetzt worden, ändert die Schichtleitung das Tor.

### `load.stop_add`

Fügt der Beladung einen Stopp (Lieferung) hinzu. Die Reihenfolge ist die Lieferreihenfolge: 1 wird zuerst beliefert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.stop_add` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `loadId` | Text (Format uuid) | ja |  |
| `sequence` | Ganzzahl (> 0) | nein |  |
| `name` | Text (1 bis 120 Zeichen) | ja |  |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `shipTo` | Objekt | nein | `{}` |
| `shipTo.name` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.contact` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.phone` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.street` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.city` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.state` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.postalCode` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.country` | Text (bis zu 200 Zeichen) | nein |  |
| `shipTo.reference` | Text (bis zu 200 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.stop_add
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "name": "Nombre de ejemplo"
  }
}
```

### `load.stop_resequence`

Ändert die Lieferreihenfolge der Stopps. Nur bevor Ladeeinheiten aufgeladen werden, weil es ändert, was ganz nach hinten kommt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.stop_resequence` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `sequences` | Liste von Ganzzahl (> 0) (mindestens 1, maximal 100) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.stop_resequence
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sequences": [
      1
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Auf dem Lkw sind schon … Container: Die Reihenfolge jetzt zu ändern würde Lieferungen blockieren. Lade sie zuerst ab.
- `invalid` (422): Gib alle aktuellen Stopps (…) in der neuen Reihenfolge an, ohne Wiederholung.

### `load.unassign`

Nimmt einen Auftrag aus der Beladung (mit Begründung). Sind schon Container davon auf dem Lkw, müssen sie zuerst abgeladen werden.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.unassign` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `orderNumber` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.unassign
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderNumber": "DOC-1001",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Auftrag … in der Beladung … nicht gefunden.
- `conflict` (409): Der Auftrag … hat Ladeeinheiten an Bord des Lkw (…): Lade sie zuerst ab.

### `load.unload_container`

Lädt eine schon aufgeladene Ladeeinheit wieder ab (Teilentladung). Es wird festgehalten, wer, wann und warum.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.unload_container` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `loadId` | Text (Format uuid) | ja |  |
| `containerCode` | Text (1 bis 64 Zeichen) | ja |  |
| `reason` | Text (3 bis 300 Zeichen) | ja |  |
| `removeOrder` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.unload_container
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "containerCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Container … auf der Beladung … nicht gefunden.
- `conflict` (409): Der Auftrag hat noch … Ladeeinheit(en) an Bord: Lade sie ebenfalls ab, um ihn aus der Beladung zu nehmen.

### `load.update`

Ändert Spediteur, Fahrer, Abfahrtsfenster oder Notizen einer Beladung, die noch nicht abgefahren ist.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `load.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `driverName` | Text (bis zu 120 Zeichen) | nein |
| `departureFrom` | Text (Format date-time) | nein |
| `departureTo` | Text (Format date-time) | nein |
| `notes` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/load.update
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Abfahrtsfenster endet, bevor es beginnt.

## Abfragen (nur Lesezugriff)

### `view.load`

Details einer Beladung: Stopps, Aufträge, Ladeeinheiten (verladen oder offen), Gewicht und Kapazität.

Nur Lesezugriff. Berechtigung: `view.load`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.load
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Beladung nicht gefunden.

### `view.load_documents`

Dokumente der Beladung zum Drucken: Manifest, Frachtbrief (Carta Porte) / Bill of Lading und Ladeliste für den Staplerfahrer (HTML und Text).

Nur Lesezugriff. Berechtigung: `view.load_documents`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `loadId` | Text (Format uuid) | ja |
| `document` | eines von: `manifest`, `bol`, `loading_list` | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.load_documents
Content-Type: application/json

{
  "input": {
    "loadId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "document": "manifest"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Beladung nicht gefunden.

### `view.loads`

Beladungen eines Lagers mit ihrem Ladefortschritt.

Nur Lesezugriff. Berechtigung: `view.loads`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | Text | nein |  |
| `limit` | Ganzzahl (≥ 1, ≤ 1000) | nein | `200` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.loads
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
