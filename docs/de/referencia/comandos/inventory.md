# Bestand

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/inventory.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 6 · Abfragen: 3

## Befehle

### `inventory.adjust`

Korrigiert den Bestand wegen einer echten physischen Differenz (Schwund, Schaden, Fund). Der Grund kann aus dem Katalog kommen (der seine Kategorie angibt und ob er eine Freigabe braucht). Für Erfassungsfehler nutze movement.correct.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.adjust` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core → plugin |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `delta` | Zahl | ja |  |
| `category` | eines von: `shrinkage`, `damage`, `found`, `human_error` | nein |  |
| `reasonCode` | Text (2 bis 40 Zeichen) | ja |  |
| `note` | Text (bis zu 500 Zeichen) | nein |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |
| `serial` | Text (1 bis 64 Zeichen) | nein |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `status` | eines von: `available`, `quarantine`, `damaged`, `hold`, `inspection` | nein | `"available"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.adjust
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "delta": 1,
    "reasonCode": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Schwund verringert den Bestand: Nimm eine negative Zahl.
- `invalid` (422): Ein Fund erhöht den Bestand: Nimm eine positive Zahl.

### `inventory.change_status`

Ändert den Bestandsstatus an Ort und Stelle (verfügbar, Quarantäne, beschädigt, gesperrt, in Prüfung) mit Grund. Zurück auf verfügbar setzt eine andere Person als die, die gesperrt hat.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.change_status` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `from` | eines von: `available`, `quarantine`, `damaged`, `hold`, `inspection` | ja |
| `to` | eines von: `available`, `quarantine`, `damaged`, `hold`, `inspection` | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (mindestens 3 Zeichen) | ja |
| `reasonCode` | Text (2 bis 40 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.change_status
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "from": "available",
    "to": "available",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Quell- und Zielstatus sind gleich.
- `forbidden` (403): Du hast diesen Bestand in … gesetzt: Eine andere Person muss ihn freigeben.

### `inventory.move`

Lagert Bestand innerhalb desselben Lagers von einem Lagerplatz auf einen anderen um.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.move` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `fromLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `serial` | Text (1 bis 64 Zeichen) | nein |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `status` | eines von: `available`, `quarantine`, `damaged`, `hold`, `inspection` | nein | `"available"` |
| `note` | Text (bis zu 500 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Quelle und Ziel sind derselbe Lagerplatz.

### `lot.hold`

Sperrt eine Charge (zum Beispiel bei einem behördlichen Rückruf): Sie wird Aufträgen nicht mehr zugeteilt. Das ist eine Sperre vom Typ Charge.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lot.hold` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | ja |  |
| `reason` | Text (mindestens 5 Zeichen) | ja |  |
| `reasonCode` | Text (2 bis 40 Zeichen) | nein | `"RETIRO"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lot.hold
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

### `lot.release`

Gibt eine gesperrte Charge frei (alle ihre aktiven Sperren). Freigeben muss eine andere Person als die, die gesperrt hat.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lot.release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | ja |
| `note` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lot.release
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Charge „…“ nicht gefunden.

### `movement.correct`

Korrigiert einen Erfassungsfehler: macht die ursprüngliche Bewegung rückgängig und bucht, falls angegeben, die richtige. Wird als menschlicher Fehler gemeldet, nicht als Fehlmenge. Außerhalb des Korrekturfensters oder über dem Schwellenwert braucht es eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `movement.correct` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `movementId` | Ganzzahl (> 0) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |
| `replacement` | Objekt | nein |
| `replacement.qty` | Zahl (> 0) | nein |
| `replacement.sku` | Text (1 bis 64 Zeichen) | nein |
| `replacement.lotCode` | Text (1 bis 64 Zeichen) | nein |
| `replacement.expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |
| `replacement.toLocationCode` | Text (1 bis 64 Zeichen) | nein |
| `replacement.fromLocationCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/movement.correct
Content-Type: application/json

{
  "input": {
    "movementId": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Bewegung ist schon eine Korrektur; korrigiere das Original.
- `conflict` (409): Die Bewegung … wurde schon korrigiert.

## Abfragen (nur Lesezugriff)

### `view.inventory`

Bestandssalden mit Filtern.

Nur Lesezugriff. Berechtigung: `view.inventory`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `sku` | Text | nein |  |
| `locationCode` | Text | nein |  |
| `lotCode` | Text | nein |  |
| `status` | eines von: `available`, `quarantine`, `damaged`, `hold`, `inspection` | nein |  |
| `ownerCode` | Text | nein |  |
| `limit` | Ganzzahl (≤ 5000) | nein | `500` |
| `offset` | Ganzzahl | nein | `0` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.inventory
Content-Type: application/json

{
  "input": {}
}
```

### `view.lookup`

Sagt, was ein gescannter Code ist: Lagerplatz, Artikel, Charge oder LPN.

Nur Lesezugriff. Berechtigung: `view.lookup`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `code` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.lookup
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.movements`

Bewegungsjournal, mit den Korrekturen an ihr Original geknüpft.

Nur Lesezugriff. Berechtigung: `view.movements`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `sku` | Text | nein |  |
| `category` | Text | nein |  |
| `type` | Text | nein |  |
| `referenceId` | Text (Format uuid) | nein |  |
| `movementId` | Ganzzahl | nein |  |
| `limit` | Ganzzahl (≤ 2000) | nein | `200` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.movements
Content-Type: application/json

{
  "input": {}
}
```
