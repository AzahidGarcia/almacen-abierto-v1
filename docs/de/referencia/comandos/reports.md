# Gespeicherte Berichte

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/reports.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 2 · Abfragen: 3

## Befehle

### `report.archive`

Archiviert einen gespeicherten Bericht (erscheint nicht mehr; wird nicht gelöscht).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `report.archive` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/report.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Bericht nicht gefunden.
- `forbidden` (403): Nur wer den Bericht erstellt hat oder eine Administratorin bzw. ein Administrator kann ihn archivieren.

### `report.save`

Speichert (oder aktualisiert) einen eigenen Bericht mit Namen und teilt ihn mit Rollen. Vor dem Speichern wird er gegen die erlaubte Liste geprüft.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `report.save` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `id` | Text (Format uuid) | nein |  |
| `name` | Text (1 bis 80 Zeichen) | ja |  |
| `description` | Text (bis zu 300 Zeichen) | nein |  |
| `definition` | Objekt | ja |  |
| `definition.source` | Text (bis zu 40 Zeichen) | ja |  |
| `definition.columns` | Liste von Text (bis zu 80 Zeichen) (maximal 40) | nein | `[]` |
| `definition.filters` | Liste von Objekte (maximal 20) | nein | `[]` |
| `definition.filters[].column` | Text (bis zu 80 Zeichen) | ja |  |
| `definition.filters[].op` | eines von: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | ja |  |
| `definition.filters[].value` | Text oder Zahl oder ja/nein oder Liste von Text oder Zahl (maximal 200) | nein |  |
| `definition.filters[].value2` | Text oder Zahl | nein |  |
| `definition.groupBy` | Liste von Text (bis zu 80 Zeichen) (maximal 10) | nein | `[]` |
| `definition.aggregates` | Liste von Objekte (maximal 10) | nein | `[]` |
| `definition.aggregates[].column` | Text (bis zu 80 Zeichen) | ja |  |
| `definition.aggregates[].fn` | eines von: `count`, `sum`, `avg`, `min`, `max` | ja |  |
| `definition.sort` | Liste von Objekte (maximal 5) | nein | `[]` |
| `definition.sort[].column` | Text (bis zu 80 Zeichen) | ja |  |
| `definition.sort[].dir` | eines von: `asc`, `desc` | nein | `"asc"` |
| `definition.limit` | Ganzzahl (≥ 1, ≤ 200000) | nein |  |
| `sharedRoles` | Liste von Text (maximal 30) | nein | `[]` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/report.save
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "definition": {
      "source": "texto"
    }
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Rollen … nicht gefunden.
- `not_found` (404): Bericht nicht gefunden.
- `forbidden` (403): Nur wer den Bericht erstellt hat, kann ihn ändern. Speichere ihn unter anderem Namen, um deine eigene Version zu haben.

## Abfragen (nur Lesezugriff)

### `report.run`

Führt einen eigenen Bericht aus (gespeichert oder spontan) und liefert seine Zeilen. Nur lesend, mit Zeilen- und Zeitlimit.

Nur Lesezugriff. Berechtigung: `report.run`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `reportId` | Text (Format uuid) | nein |  |
| `definition` | Objekt | nein |  |
| `definition.source` | Text (bis zu 40 Zeichen) | ja |  |
| `definition.columns` | Liste von Text (bis zu 80 Zeichen) (maximal 40) | nein | `[]` |
| `definition.filters` | Liste von Objekte (maximal 20) | nein | `[]` |
| `definition.filters[].column` | Text (bis zu 80 Zeichen) | ja |  |
| `definition.filters[].op` | eines von: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `contains`, `starts`, `in`, `between`, `empty`, `not_empty` | ja |  |
| `definition.filters[].value` | Text oder Zahl oder ja/nein oder Liste von Text oder Zahl (maximal 200) | nein |  |
| `definition.filters[].value2` | Text oder Zahl | nein |  |
| `definition.groupBy` | Liste von Text (bis zu 80 Zeichen) (maximal 10) | nein | `[]` |
| `definition.aggregates` | Liste von Objekte (maximal 10) | nein | `[]` |
| `definition.aggregates[].column` | Text (bis zu 80 Zeichen) | ja |  |
| `definition.aggregates[].fn` | eines von: `count`, `sum`, `avg`, `min`, `max` | ja |  |
| `definition.sort` | Liste von Objekte (maximal 5) | nein | `[]` |
| `definition.sort[].column` | Text (bis zu 80 Zeichen) | ja |  |
| `definition.sort[].dir` | eines von: `asc`, `desc` | nein | `"asc"` |
| `definition.limit` | Ganzzahl (≥ 1, ≤ 200000) | nein |  |
| `limit` | Ganzzahl (≥ 1, ≤ 200000) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/report.run
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Um einen neuen Bericht zu erstellen, brauchst du die Berechtigung „report.save“. Berichte, die mit dir geteilt wurden, kannst du ausführen.
- `invalid` (422): Gib reportId oder definition an.

### `view.report_sources`

Quellen der eigenen Berichte mit ihren Spalten (einschließlich der eigenen Felder), Filteroperatoren und Summen.

Nur Lesezugriff. Berechtigung: `report.run`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.report_sources
Content-Type: application/json

{
  "input": {}
}
```

### `view.reports`

Gespeicherte Berichte, die du nutzen kannst: deine eigenen und die mit deinen Rollen geteilten.

Nur Lesezugriff. Berechtigung: `report.run`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.reports
Content-Type: application/json

{
  "input": {}
}
```
