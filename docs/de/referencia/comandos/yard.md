# Tore und Zeitfenster

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/yard.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 3 · Abfragen: 2

## Befehle

### `crossdock.direct`

Bringt das Angenommene direkt in die Bereitstellung für einen Auftrag: Es ist dann zugeteilt und kommissioniert, bereit zum Packen oder Versenden.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `crossdock.direct` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `orderId` | Text (Format uuid) | ja |
| `stagingLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/crossdock.direct
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Diese Aufgabe ist keine offene Einlagerung.
- `conflict` (409): Diese Ware kommt in Quarantäne oder Sperre: Sie kann nicht direkt geschickt werden.
- `invalid` (422): … ist weder Bereitstellung noch Versand.
- `conflict` (409): Dieser Auftrag braucht diesen Artikel nicht mehr.
- `invalid` (422): Keine Menge mehr zu schicken.
- `conflict` (409): Die bewegte Ware wurde in der Bereitstellung nicht gefunden.

### `dock.schedule`

Bucht ein Zeitfenster an einem Tor. Lehnt Überschneidungen am selben Tor ab.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `dock.schedule` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `dockLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `kind` | eines von: `inbound`, `outbound` | ja |  |
| `startsAt` | Text (Format date-time) | ja |  |
| `minutes` | Ganzzahl (≥ 10, ≤ 1440) | nein | `60` |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `reference` | Text (bis zu 100 Zeichen) | nein |  |
| `note` | Text (bis zu 500 Zeichen) | nein |  |
| `expectedEquipment` | Text (1 bis 40 Zeichen) | nein |  |
| `expectedSeal` | Text (1 bis 40 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/dock.schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "dockLocationCode": "A-01-01-1",
    "kind": "inbound",
    "startsAt": "2026-01-15T08:00:00Z"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Tor.
- `conflict` (409): Tor … hat zu dieser Uhrzeit schon ein Zeitfenster (…, …).
- `not_found` (404): Spediteur „…“ nicht gefunden.

### `dock.update`

Markiert ein Zeitfenster als angekommen, abgeschlossen, storniert oder nicht erschienen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `dock.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `appointmentId` | Text (Format uuid) | ja |
| `status` | eines von: `arrived`, `done`, `cancelled`, `no_show` | ja |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/dock.update
Content-Type: application/json

{
  "input": {
    "appointmentId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "status": "arrived"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Zeitfenster nicht gefunden.
- `conflict` (409): Das Zeitfenster ist schon ….

## Abfragen (nur Lesezugriff)

### `view.crossdock_opportunities`

Frisch angenommene Ware (Einlagerung offen), auf die schon ein Auftrag wartet.

Nur Lesezugriff. Berechtigung: `crossdock.direct`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.crossdock_opportunities
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.dock_schedule`

Torbelegung eines Tages.

Nur Lesezugriff. Berechtigung: `view.dock_schedule`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `date` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.dock_schedule
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "date": "texto"
  }
}
```
