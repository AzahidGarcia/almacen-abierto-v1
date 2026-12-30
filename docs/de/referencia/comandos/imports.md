# Massenimport (Excel und CSV)

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/imports.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 5 · Abfragen: 5

## Befehle

### `import.apply`

Übernimmt einen schon validierten Stapel. Das Laden von Bestand gibt eine andere Person frei.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `import.apply` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `batchId` | Text (Format uuid) | ja |  |
| `skipInvalid` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/import.apply
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Stapel ist …; er muss zuerst validiert sein.
- `conflict` (409): Es gibt … Zeilen mit Fehlern. Korrigiere sie oder gib an, dass sie übersprungen werden.

### `import.column_map_save`

Speichert eine Spaltenzuordnung (Spalte der Vorlage → Spalte der Datei) zur Wiederverwendung. Jede Änderung ist eine neue Version.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `import.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `name` | Text (1 bis 80 Zeichen) | ja |  |
| `command` | Text (1 bis 64 Zeichen) | ja |  |
| `mapping` | Objekt | ja |  |
| `suggestedByAi` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/import.column_map_save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "command": "texto",
    "mapping": {}
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): „…“ kann nicht per Datei geladen werden.
- `invalid` (422): Diese Spalten gibt es in der Vorlage von … nicht: ….

### `import.create`

Legt einen Migrationsstapel mit schon umgewandelten Zeilen an und schickt ihn zur Validierung im Probelauf.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `import.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `command` | Text (1 bis 64 Zeichen) | ja |
| `inputs` | Liste von Objekte (mindestens 1, maximal 100000) | ja |
| `fileName` | Text (bis zu 200 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/import.create
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "inputs": [
      {}
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): „…“ kann nicht per Datei geladen werden.
- `forbidden` (403): Dir fehlt die Berechtigung für „…“.

### `import.revert`

Nimmt einen übernommenen Lauf zurück, ohne etwas zu löschen: bucht Bestand zurück, archiviert Artikel oder Lagerplätze und storniert Aufträge.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `import.revert` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `batchId` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/import.revert
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Stapel ist …; nur übernommene Stapel werden rückgängig gemacht.
- `invalid` (422): Stapel von „…“ werden nicht automatisch rückgängig gemacht; korrigiere mit den normalen Befehlen.

### `inventory.load`

Lädt den Anfangsbestand einer Migration (nur innerhalb eines Importstapels).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.load` | nein | nein | ja, Schritt 50: Anfangsbestand | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |
| `serial` | Text (1 bis 64 Zeichen) | nein |  |
| `status` | eines von: `available`, `quarantine`, `damaged`, `hold` | nein | `"available"` |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.load
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Bestand wird nur über einen Migrationsstapel geladen, damit er geprüft und rückgängig gemacht werden kann.
- `not_found` (404): Lauf nicht gefunden.

## Abfragen (nur Lesezugriff)

### `view.import_batches`

Migrationsläufe mit ihren Zählständen.

Nur Lesezugriff. Berechtigung: `import.create`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.import_batches
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_column_maps`

Gespeicherte Spaltenzuordnungen (jeweils die letzte Version).

Nur Lesezugriff. Berechtigung: `import.create`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `command` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.import_column_maps
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_plan`

Empfohlene Ladereihenfolge und Spalten jeder Vorlage.

Nur Lesezugriff. Berechtigung: `import.create`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.import_plan
Content-Type: application/json

{
  "input": {}
}
```

### `view.import_reconciliation`

Abgleich eines Bestandsimports: was in der Datei stand gegenüber dem, was im System gelandet ist, pro Artikel und Lagerplatz.

Nur Lesezugriff. Berechtigung: `import.create`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `batchId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.import_reconciliation
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Lauf nicht gefunden.
- `invalid` (422): Der Abgleich gilt für Stapel mit Anfangsbestand.

### `view.import_rows`

Zeilen eines Stapels, mit ihrem Fehler, falls es einen gibt.

Nur Lesezugriff. Berechtigung: `import.create`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `batchId` | Text (Format uuid) | ja |  |
| `status` | Text | nein |  |
| `limit` | Ganzzahl (≤ 20000) | nein | `1000` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.import_rows
Content-Type: application/json

{
  "input": {
    "batchId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```
