# Einlagerung

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/inbound-putaway.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 5 · Abfragen: 1

## Befehle

### `putaway.confirm`

Bestätigt die Einlagerung durch Scannen des Ziel-Lagerplatzes. Ist es nicht der vorgeschlagene, wird ein Grund verlangt und geprüft, ob er passt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `putaway.confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | nein |
| `overrideReason` | Text (mindestens 3 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/putaway.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

### `putaway.confirm_lpn`

Lagert eine ganze Palette (LPN) mit einem Scan ein: alle ihre Einlagerungsaufgaben auf denselben Lagerplatz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `putaway.confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `overrideReason` | Text (mindestens 3 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/putaway.confirm_lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Palette … nicht gefunden.
- `conflict` (409): Die Palette … hat keine offene Einlagerung.

### `putaway.pause`

Unterbricht eine Einlagerungsaufgabe (Schichtende, Gerät defekt): Sie wird frei, damit eine andere Person den Rest erledigt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `putaway.confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/putaway.pause
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist keine Einlagerung.

### `putaway.report_full`

Die Bedienperson meldet, dass der vorgeschlagene Lagerplatz voll, belegt oder beschädigt ist: Ein anderer wird vorgeschlagen, und es wird festgehalten.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `putaway.confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `reason` | eines von: `full`, `occupied`, `blocked`, `damaged`, `other` | ja |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/putaway.report_full
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "full"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist keine Einlagerung.

### `receipt.release_putaway`

Die Schichtleitung prüft die Vorschau der Einlagerung, ändert bei Bedarf Ziele und gibt sie zur Bearbeitung frei.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.release_putaway` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `receiptId` | Text (Format uuid) | ja |  |
| `changes` | Liste von Objekte (maximal 500) | nein | `[]` |
| `changes[].taskId` | Text (Format uuid) | ja |  |
| `changes[].toLocationCode` | Text (1 bis 64 Zeichen) | ja |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/receipt.release_putaway
Content-Type: application/json

{
  "input": {
    "receiptId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Wareneingang nicht gefunden.
- `not_found` (404): Diese Einlagerungsaufgabe wurde im Wareneingang nicht gefunden.
- `invalid` (422): … ist vom Typ …; für diese Ware eignet sich: ….

## Abfragen (nur Lesezugriff)

### `view.putaway_preview`

Vorschau der Einlagerung: wohin jedes Teil eines Wareneingangs (oder eines Dokuments vor dem Annehmen) gehen würde und warum.

Nur Lesezugriff. Berechtigung: `view.putaway_preview`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `receiptId` | Text (Format uuid) | nein |
| `asnId` | Text (Format uuid) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.putaway_preview
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib den Wareneingang oder das Dokument an.
