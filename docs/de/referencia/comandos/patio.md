# Hof

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/patio.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 20 · Abfragen: 6

## Befehle

### `yard.area_create`

Legt einen Hofbereich an: Einfahrt, Ausfahrt, Parkplatz, Leergut oder Waschplatz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.area_create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `code` | Text (1 bis 64 Zeichen) | ja |
| `name` | Text (1 bis 80 Zeichen) | ja |
| `kind` | eines von: `entry`, `exit`, `parking`, `empty`, `wash` | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.area_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "entry"
  }
}
```

### `yard.check_in`

Einfahrt über die Pforte: erfasst Fahrzeug, Fahrer, Kennzeichen und Plombe, verknüpft es mit seinem Zeitfenster (das aktiv wird) und weist ihm einen Stellplatz zu. Passt etwas nicht (ohne Zeitfenster, außerhalb der Zeit, andere Plombe), wartet es oder wird je nach Einstellungen gesperrt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.check_in` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `number` | Text (1 bis 40 Zeichen) | ja |  |
| `kind` | eines von: `trailer`, `container`, `tractor`, `truck` | nein | `"trailer"` |
| `loadState` | eines von: `loaded`, `empty` | ja |  |
| `refrigerated` | ja/nein | nein | `false` |
| `driverName` | Text (bis zu 120 Zeichen) | nein |  |
| `plate` | Text (bis zu 20 Zeichen) | nein |  |
| `sealNumber` | Text (1 bis 40 Zeichen) | nein |  |
| `appointmentId` | Text (Format uuid) | nein |  |
| `appointmentReference` | Text (bis zu 100 Zeichen) | nein |  |
| `slotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `note` | Text (bis zu 500 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.check_in
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Spediteur „…“ nicht gefunden.
- `conflict` (409): Das Fahrzeug … ist schon im Hof von … (…, seit …). Ist es ohne Erfassung ausgefahren, erfasse zuerst seine Ausfahrt.
- `not_found` (404): Zeitfenster in diesem Lager nicht gefunden.
- `not_found` (404): Kein offenes Zeitfenster mit Referenz „…“ gefunden.
- `conflict` (409): Das Zeitfenster … …: Buche es neu oder fahre ohne Zeitfenster ein.
- `conflict` (409): … Das Lager erlaubt die Einfahrt in diesem Fall nicht.
- `not_found` (404): Stellplatz „…“ nicht gefunden.
- `conflict` (409): Der Stellplatz … ist durch … belegt.
- `conflict` (409): Der Stellplatz … ist für eine andere Fahrt reserviert.

### `yard.check_out`

Ausfahrt über die Pforte. Ein beladenes Fahrzeug fährt nur mit abgeschlossener Beladung und erfasster Plombe ab (die gelesene muss übereinstimmen); ein leeres fährt ohne Plombe ab. Es fährt nicht ab, wenn es festgehalten ist oder sein Zeitfenster noch aktiv ist.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.check_out` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `sealNumber` | Text (1 bis 40 Zeichen) | nein |
| `leaveLoadedReason` | Text (3 bis 300 Zeichen) | nein |
| `driverName` | Text (bis zu 120 Zeichen) | nein |
| `plate` | Text (bis zu 20 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.check_out
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Fahrzeug … ist gesperrt: …. Gib es frei, bevor es ausfährt.
- `conflict` (409): Die Beladung … des Fahrzeugs … ist noch offen: Schließe sie ab, bevor es ausfährt.
- `conflict` (409): Das Fahrzeug … ist noch mit dem beladen, was es gebracht hat: Entlade es oder gib den Grund an, warum es beladen ausfährt (Abweisung, Rücksendung).
- `conflict` (409): Das Fahrzeug … ist beladen und hat keine erfasste Plombe: Verplombe es (yard.seal_record apply).
- `invalid` (422): Scanne die Plombe des Fahrzeugs ….
- `conflict` (409): Die gelesene Plombe … stimmt nicht mit der erfassten … überein: Prüfe es, bevor du es ausfahren lässt.
- `conflict` (409): Das Zeitfenster … ist noch aktiv: Schließe es (dock.update) vor der Ausfahrt.

### `yard.correct_location`

Korrigiert, wo ein Fahrzeug steht, wenn das System es woanders führt (Erfassungsfehler oder nicht erfasste Fahrt). Wird mit Grund protokolliert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.correct_location` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `placeCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.correct_location
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "placeCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das System führt … schon auf ….
- `conflict` (409): Auf … ist das Fahrzeug … erfasst: Korrigiere zuerst dieses.

### `yard.door_block`

Sperrt ein Tor (Rampe beschädigt, Reinigung, Wartung). Bricht die Fahrten ab, die dorthin gingen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.door_block` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `doorCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.door_block
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Tor „…“ nicht gefunden.
- `conflict` (409): Tor … ist schon gesperrt: ….

### `yard.door_set`

Legt ein Tor an oder ändert es: Richtung (Eingang, Ausgang oder beides) und ob es gekühlt ist. Das Tor ist ein bestehender Tor-Lagerplatz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.door_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `direction` | eines von: `inbound`, `outbound`, `both` | nein | `"both"` |
| `refrigerated` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.door_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Torplatz (Wareneingang, Versand oder Bereitstellung).
- `conflict` (409): Es gibt schon einen Hofstellplatz namens ….

### `yard.door_unblock`

Gibt ein gesperrtes Tor frei.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.door_unblock` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `doorCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.door_unblock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "doorCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Tor „…“ nicht gefunden.
- `conflict` (409): Tor … ist nicht gesperrt.

### `yard.hold`

Hält ein Fahrzeug fest (Prüfung, Papiere, zweifelhafte Plombe): Es fährt weder ans Tor noch vom Hof, bis es freigegeben wird.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.hold` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.hold
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Fahrzeug … ist schon gesperrt: ….

### `yard.load_update`

Verknüpfung mit der Lkw-Beladung: Das Beladungsmodul meldet die Beladungsnummer und ob sie offen (loading) oder abgeschlossen (closed) ist. Beim Abschluss gilt das Fahrzeug als beladen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.load_update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `loadReference` | Text (1 bis 100 Zeichen) | ja |
| `status` | eines von: `loading`, `closed`, `none` | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.load_update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadReference": "texto",
    "status": "loading"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Eine Zugmaschine hat keine Ladung.
- `conflict` (409): Das Fahrzeug … hat die Beladung … offen.

### `yard.mark_no_shows`

Markiert offene Zeitfenster als „nicht erschienen“, deren Uhrzeit plus Toleranz schon vorbei ist (zum Ausführen am Ende jeder Schicht oder als geplanter Job).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.mark_no_shows` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.mark_no_shows
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `yard.move_cancel`

Bricht eine offene Fahrt ab und gibt das reservierte Ziel frei.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.move_cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.move_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Fahrt ist schon abgeschlossen.

### `yard.move_claim`

Der Rangierfahrer übernimmt eine Fahrt: Sie wird ihm zugeteilt, und seine Zeit beginnt zu laufen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.move_claim` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.move_claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Fahrt ist schon abgeschlossen.
- `conflict` (409): Diese Fahrt hat schon eine andere Person übernommen.

### `yard.move_confirm`

Der Rangierfahrer bestätigt eine Fahrt, indem er das Fahrzeug scannt, wo er es abgeholt und wo er es abgestellt hat. Lehnt belegte oder gesperrte Tore ab; ist das Ziel nicht das der Aufgabe, wird ein Grund verlangt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.move_confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `taskId` | Text (Format uuid) | nein |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `fromCode` | Text (1 bis 64 Zeichen) | nein |
| `toCode` | Text (1 bis 64 Zeichen) | ja |
| `overrideReason` | Text (3 bis 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.move_confirm
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "toCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Fahrzeug … ist nicht auf …: Das System führt es auf …. Stand es wirklich dort, korrigiere seinen Standort (yard.correct_location) und bestätige erneut.
- `invalid` (422): Scanne, wo du das Fahrzeug abgeholt hast (das System führt es auf …).
- `conflict` (409): Das Fahrzeug … ist schon auf ….
- `conflict` (409): Diese Aufgabe gehört nicht zum Fahrzeug … oder ist schon abgeschlossen.
- `conflict` (409): Diese Fahrt ist einer anderen Person zugeteilt.
- `conflict` (409): Falsches Ziel: Die Aufgabe nennt …, und du hast … gescannt. Bring es nach … oder gib den Grund für die Änderung an.
- `conflict` (409): Es gibt keine Aufgabe, um … umzusetzen, und das Lager erlaubt keine Bewegungen ohne Aufgabe.
- `conflict` (409): Tor … ist für das Fahrzeug … reserviert.
- `conflict` (409): Der Stellplatz … ist durch … belegt.
- `conflict` (409): Der Stellplatz … ist für das Fahrzeug … reserviert.

### `yard.move_release`

Der Rangierfahrer gibt eine Fahrt frei, damit jemand anderes sie übernimmt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.move_release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.move_release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Diese Fahrt ist nicht übernommen.
- `conflict` (409): Diese Fahrt hat eine andere Person.

### `yard.move_request`

Legt eine Aufgabe für den Rangierfahrer an: ein Fahrzeug an ein Tor oder auf einen Stellplatz bringen. Mit toDoorCode="auto" schlägt es das passende freie Tor vor (Richtung, gekühlt, das seines Zeitfensters).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.move_request` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `number` | Text (1 bis 40 Zeichen) | ja |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `toDoorCode` | Text (1 bis 64 Zeichen) | nein |  |
| `toSlotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `priority` | Ganzzahl (≥ 1, ≤ 99) | nein | `50` |
| `note` | Text (bis zu 300 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.move_request
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Fahrzeug … hat schon eine offene Fahrt: Beende oder storniere sie.
- `conflict` (409): Kein freies Tor für … (passende Richtung und Art, nicht gesperrt und nicht reserviert).
- `not_found` (404): Tor „…“ nicht gefunden.
- `conflict` (409): Tor … ist schon für das Fahrzeug … reserviert.
- `conflict` (409): Das Fahrzeug … steht schon an Tor ….
- `not_found` (404): Stellplatz „…“ nicht gefunden.
- `conflict` (409): Der Stellplatz … ist durch … belegt.
- `conflict` (409): Der Stellplatz … ist schon für das Fahrzeug … reserviert.
- `not_found` (404): Hofbewegung nicht gefunden.

### `yard.release`

Gibt ein wartendes oder gesperrtes Fahrzeug frei (zum Beispiel nach Prüfung der Plombe), damit es an ein Tor fahren kann.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Fahrzeug … wartet nicht und ist nicht gesperrt.

### `yard.seal_record`

Erfasst die Plombe: verify = vergleicht die gelesene mit der erfassten (stimmen sie nicht überein, wird gesperrt); apply = neue Plombe nach dem Beladen; remove = zum Entladen durchtrennt; broken = kam gebrochen an (wird gesperrt).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.seal_record` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `action` | eines von: `verify`, `apply`, `remove`, `broken` | ja |
| `sealNumber` | Text (1 bis 40 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.seal_record
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "action": "verify"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Scanne die Plombennummer.

### `yard.set_load_state`

Ändert, ob das Fahrzeug beladen oder leer ist (zum Beispiel nach dem Entladen).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.set_load_state` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `number` | Text (1 bis 40 Zeichen) | ja |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `loadState` | eines von: `loaded`, `empty` | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.set_load_state
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "number": "texto",
    "loadState": "loaded"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Eine Zugmaschine hat keine Ladung.

### `yard.slot_archive`

Archiviert einen Stellplatz im Hof. Nicht möglich, wenn dort ein Fahrzeug steht oder eine Fahrt dorthin unterwegs ist.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.slot_archive` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `slotCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.slot_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "slotCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Stellplatz „…“ nicht gefunden.
- `conflict` (409): Der Stellplatz … ist schon archiviert.
- `conflict` (409): Auf dem Stellplatz … steht das Fahrzeug …: Fahre es weg, bevor du archivierst.
- `conflict` (409): Es gibt eine offene Fahrt zum Stellplatz ….

### `yard.slot_create`

Legt Stellplätze in einem Hofbereich an (einen oder mehrere Codes). Ein Stellplatz darf nicht wie ein Lagerplatz des Lagers heißen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `yard.slot_create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `areaCode` | Text (1 bis 64 Zeichen) | ja |  |
| `codes` | Liste von Text (1 bis 64 Zeichen) (mindestens 1, maximal 300) | ja |  |
| `refrigerated` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/yard.slot_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "areaCode": "CODIGO-1",
    "codes": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Hofbereich „…“ nicht gefunden.
- `invalid` (422): Der Bereich … ist archiviert.
- `invalid` (422): In der Liste gibt es doppelte Stellplatzcodes.
- `conflict` (409): Es gibt schon Lagerplätze mit diesen Codes: ….

## Abfragen (nur Lesezugriff)

### `view.yard`

Hofplan: Bereiche mit ihren Stellplätzen, Tore mit ihrem Status (frei, belegt, reserviert, gesperrt) und was an der Pforte steht.

Nur Lesezugriff. Berechtigung: `view.yard`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.yard
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_alerts`

Warnungen im Hof: langer Aufenthalt, laufende Standzeit, nicht erschienene Zeitfenster, gesperrt und wartend, falsches Fahrzeug am Tor, Fahrzeug an einem anderen Tor als dem seines Zeitfensters, beendetes Zeitfenster mit dem Fahrzeug noch am Tor und gesperrte Tore mit Fahrzeug.

Nur Lesezugriff. Berechtigung: `view.yard_alerts`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.yard_alerts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_equipment`

Fahrzeuge im Hof (oder auch bereits ausgefahrene) mit Aufenthalt, freier Zeit und Standzeitminuten.

Nur Lesezugriff. Berechtigung: `view.yard_equipment`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `includeDeparted` | ja/nein | nein | `false` |
| `days` | Ganzzahl (≥ 1, ≤ 365) | nein | `7` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.yard_equipment
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_history`

Hofprotokoll: Ankunft, Fahrten, Plomben, Sperren und Ausfahrt eines Fahrzeugs (oder des ganzen Hofs).

Nur Lesezugriff. Berechtigung: `view.yard_history`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `number` | Text (1 bis 40 Zeichen) | nein |  |
| `days` | Ganzzahl (≥ 1, ≤ 365) | nein | `7` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.yard_history
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_moves`

Hofbewegungen: offene (nach Priorität) oder kürzlich abgeschlossene.

Nur Lesezugriff. Berechtigung: `view.yard_moves`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | eines von: `active`, `done`, `cancelled` | nein | `"active"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.yard_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.yard_my_moves`

Bewegungen, die der Rangierfahrer hat oder übernehmen kann, im Aufgabenformat der RF-Seite.

Nur Lesezugriff. Berechtigung: `yard.move_confirm`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `kind` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.yard_my_moves
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
