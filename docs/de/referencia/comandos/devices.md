# Externe Geräte

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/devices.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 13 · Abfragen: 6

## Befehle

### `device.archive`

Archiviert ein Gerät: Sein Token wird sofort ungültig, und seine offenen Aufträge werden abgebrochen. Es wird nichts gelöscht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `device.command_ack`

Das Gerät bestätigt (ok) oder lehnt (mit Grund) einen Auftrag ab. Nur die Route POST /api/devices/commands/:id/ack nutzt das.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.io` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `commandId` | Text (Format uuid) | ja |
| `ok` | ja/nein | ja |
| `reason` | Text (bis zu 200 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.command_ack
Content-Type: application/json

{
  "input": {
    "commandId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "ok": false
  }
}
```

### `device.commands_take`

Das Gerät (oder sein Gateway) holt seine offenen Aufträge ab; sie gelten dann als gesendet. Nur die Route GET /api/devices/commands nutzt das.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.io` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `limit` | Ganzzahl (≥ 1, ≤ 100) | nein | `50` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.commands_take
Content-Type: application/json

{
  "input": {}
}
```

### `device.dispatch_robots`

Schickt der Roboterflotte die Einlagerungs-, Nachschub- und Umlageraufgaben, die aus einer Zone mit Robotern kommen (Einstellung devices.robot_fleet). Läuft im Hintergrunddienst.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `limit` | Ganzzahl (≥ 1, ≤ 500) | nein | `100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.dispatch_robots
Content-Type: application/json

{
  "input": {}
}
```

### `device.event`

Ein Gerät meldet ein Ereignis aus dem Vertrag (Scan, Gewicht, RFID, Ausschleusung, Licht, Sprache, Roboter …). Wird nur von der Route POST /api/devices/events genutzt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.io` | nein | nein | nein | core |

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.event
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "deviceCode": "CODIGO-1",
    "at": "2026-01-15T08:00:00Z",
    "type": "heartbeat"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Das Ereignis gehört zu einem anderen Gerät.

### `device.exception_resolve`

Schließt eine Geräteausnahme ab (fehlgeschlagene Ausschleusung, abgelaufener Auftrag, Roboter mit Fehler) mit dem, was getan wurde.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.resolve` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |
| `resolution` | Text (3 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.exception_resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resolution": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Ausnahme nicht gefunden.
- `conflict` (409): Die Ausnahme war schon abgeschlossen.

### `device.expire_commands`

Markiert Aufträge, die kein Gerät rechtzeitig bestätigt hat, als abgelaufen und öffnet für jeden eine Ausnahme. Läuft alle paar Sekunden im Hintergrunddienst.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | nein | nein | core |

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.expire_commands
Content-Type: application/json

{
  "input": {}
}
```

### `device.register`

Erfasst ein externes Gerät (Scanner, Drucker, Waage, RFID, Förderband, Sorter, Sprache, Lichter, Roboter). Gibt sein Token NUR EIN Mal zurück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |  |
| `name` | Text (1 bis 120 Zeichen) | ja |  |
| `kind` | eines von: `scanner`, `printer`, `scale`, `rfid_reader`, `conveyor`, `sorter`, `voice`, `light_module`, `robot_fleet`, `other` | ja |  |
| `protocol` | eines von: `keyboard_wedge`, `webhid`, `webserial`, `web_bluetooth`, `serial`, `tcp`, `mqtt`, `opcua`, `modbus_tcp`, `http`, `vda5050` | ja |  |
| `config` | Objekt | nein | `{}` |
| `assignedUsername` | Text (bis zu 80 Zeichen) | nein |  |
| `stationLocationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | nein |  |
| `gatewayCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.register
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "kind": "scanner",
    "protocol": "keyboard_wedge"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Es gibt schon ein Gerät mit dem Code ….

### `device.rotate_token`

Gibt dem Gerät einen neuen Token (wird nur einmal angezeigt). Der alte wird sofort ungültig oder nach den Kulanzminuten, die du angibst.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |  |
| `graceMinutes` | Ganzzahl (≥ 0, ≤ 1440) | nein | `0` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.rotate_token
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `device.say`

Schickt dem Mitarbeiter über das Sprachsystem eine gesprochene Nachricht (zum Beispiel den Grund eines Fehlers). Wird nur von der Ereignisroute genutzt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.io` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `operator` | Text (bis zu 64 Zeichen) | ja |
| `text` | Text (1 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.say
Content-Type: application/json

{
  "input": {
    "operator": "texto",
    "text": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Nur ein Sprachgerät spricht.

### `device.test`

Schickt einen Testauftrag an das Gerät. Das Ergebnis kommt, wenn das Gerät ihn bestätigt (siehe die Abfrage view.device_command oder die Route /api/device-tools/test).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.test
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Gerät … ist deaktiviert.

### `device.update`

Ändert Name, Konfiguration, zugeteilte Bedienperson, Station, Gateway oder Status (aktiv / deaktiviert) eines Geräts.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `device.manage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |
| `name` | Text (1 bis 120 Zeichen) | nein |
| `config` | Objekt | nein |
| `status` | eines von: `active`, `disabled` | nein |
| `assignedUsername` | Text (bis zu 80 Zeichen) oder leer (null) | nein |
| `stationLocationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) oder leer (null) | nein |
| `gatewayCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) oder leer (null) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/device.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein Gerät kann nicht sein eigenes Gateway sein.

### `lpn.epc_set`

Schreibt den EPC (RFID-Etikett) einer LPN, um ganze Paletten und Kartons bei einer RFID-Lesung zu erkennen. Leerer EPC = entfernen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.epc_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `epc` | Text (bis zu 80 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.epc_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "epc": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Der EPC muss hexadezimal sein (8 bis 64 Zeichen).
- `not_found` (404): LPN „…“ nicht gefunden.

## Abfragen (nur Lesezugriff)

### `me.device_input`

Was deine Geräte (Ringscanner, Waage, RFID-Leser) in den letzten Minuten an deinen Handscanner gesendet haben, nach der letzten ID, die du schon gesehen hast.

Nur Lesezugriff. Berechtigung: `me.device_input`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `afterId` | Ganzzahl (≥ 0) | nein | `0` |
| `limit` | Ganzzahl (≥ 1, ≤ 200) | nein | `50` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/me.device_input
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_activity`

Geräteprotokoll: jedes empfangene Ereignis und jeder Auftrag (in der Warteschlange, gesendet, bestätigt, abgelaufen) mit seinem Ergebnis. Das Neueste zuerst.

Nur Lesezugriff. Berechtigung: `device.view`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text | nein |  |
| `warehouseCode` | Text | nein |  |
| `beforeId` | Ganzzahl (> 0) | nein |  |
| `limit` | Ganzzahl (≥ 1, ≤ 1000) | nein | `200` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.device_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.device_command`

Status eines Auftrags an ein Gerät (in der Warteschlange, gesendet, bestätigt, fehlgeschlagen, abgelaufen) und sein Grund.

Nur Lesezugriff. Berechtigung: `device.view`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.device_command
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Gerätauftrag nicht gefunden.

### `view.device_exceptions`

Offene Geräteausnahmen: fehlgeschlagene Ausschleusungen am Sorter, unbestätigte Aufträge, Roboter mit Fehler.

Nur Lesezugriff. Berechtigung: `device.view`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text | ja |  |
| `status` | eines von: `open`, `resolved`, `all` | nein | `"open"` |
| `limit` | Ganzzahl (≤ 1000) | nein | `200` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.device_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.devices`

Registrierte Geräte mit Status, letztem Signal, letztem Gewicht, offenen Aufträgen und offenen Ausnahmen. Zeigt nie Tokens.

Nur Lesezugriff. Berechtigung: `device.view`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text | nein |  |
| `includeArchived` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.devices
Content-Type: application/json

{
  "input": {}
}
```

### `view.station_weight`

Letztes Gewicht einer Waage (zum Beispiel am Packtisch oder beim Wareneingang nach Gewicht), in kg, und ob es stabil war.

Nur Lesezugriff. Berechtigung: `view.station_weight`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text | ja |  |
| `deviceCode` | Text | ja |  |
| `maxAgeSeconds` | Ganzzahl (≥ 1, ≤ 3600) | nein | `30` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.station_weight
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "deviceCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Waage „…“ nicht gefunden.
