# Personalleistung

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/labor.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 6 · Abfragen: 4

## Befehle

### `labor.indirect_log`

Die Schichtleitung erfasst indirekte Zeit einer Person mit Beginn und Ende (zum Beispiel eine Schichtbesprechung, die niemand gestempelt hat). Sie darf sich nicht mit einem anderen Eintrag derselben Person überschneiden.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `labor.indirect_log` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `username` | Text (mindestens 1 Zeichen) | ja |
| `reason` | Text (1 bis 40 Zeichen) | ja |
| `startedAt` | Text (Format date-time) | ja |
| `endedAt` | Text (Format date-time) | ja |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/labor.indirect_log
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "username": "operador1",
    "reason": "Nota de ejemplo",
    "startedAt": "2026-01-15T08:00:00Z",
    "endedAt": "2026-01-15T08:00:00Z"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Ende muss nach dem Beginn liegen.
- `invalid` (422): Zeit in der Zukunft wird nicht erfasst.
- `not_found` (404): Benutzer „…“ nicht gefunden.
- `conflict` (409): Überschneidet sich mit einer anderen indirekten Zeit von … (…).

### `labor.indirect_start`

Du beginnst indirekte Zeit (Besprechung, Reinigung, Warten …) mit ihrem Grund. Sie bleibt offen, bis du sie beendest.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `labor.indirect_start` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (1 bis 40 Zeichen) | ja |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/labor.indirect_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Indirekte Zeit erfasst eine Person.
- `conflict` (409): Du hast schon offene indirekte Zeit (… seit …): Beende sie zuerst.

### `labor.indirect_stop`

Du beendest deine offene indirekte Zeit.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `labor.indirect_stop` | nein | nein | nein | core |

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/labor.indirect_stop
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Du hast keine offene indirekte Zeit.

### `labor.indirect_void`

Storniert einen irrtümlich erfassten Eintrag indirekter Zeit (wird nicht gelöscht: bleibt mit Grund storniert).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `labor.indirect_void` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/labor.indirect_void
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Eintrag zur indirekten Zeit nicht gefunden.
- `conflict` (409): Dieser Eintrag ist schon storniert.

### `labor.standard_archive`

Entfernt die gültige Vorgabe einer Aufgabenart (ihre Aufgaben gelten dann als „ohne Vorgabe“).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `labor.standard_archive` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `taskKind` | Text (Muster `^[a-z_]{2,40}$`) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/labor.standard_archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Keine gültige Vorgabe für „…“ gefunden.
- `invalid` (422): Den Grund „…“ gibt es nicht. Nimm einen davon: ….

### `labor.standard_set`

Legt die Zeitvorgabe eines Aufgabentyps in einem Lager fest: feste Sekunden pro Aufgabe, pro Einheit und pro besuchtem Lagerplatz. Die vorige bleibt für den Verlauf erhalten.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `labor.standard_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `taskKind` | Text (Muster `^[a-z_]{2,40}$`) | ja |  |
| `fixedSeconds` | Zahl (≥ 0, ≤ 36000) | ja |  |
| `perUnitSeconds` | Zahl (≥ 0, ≤ 3600) | nein | `0` |
| `perLocationSeconds` | Zahl (≥ 0, ≤ 3600) | nein | `0` |
| `note` | Text (bis zu 300 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/labor.standard_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "taskKind": "texto",
    "fixedSeconds": 1
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.labor_indirect`

Einträge zur indirekten Zeit eines Zeitraums, mit Grund und Minuten.

Nur Lesezugriff. Berechtigung: `view.labor_indirect`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `from` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |  |
| `to` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |  |
| `includeVoided` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.labor_indirect
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_performance`

Leistung pro Person und Schicht: erarbeitete Vorgabezeit gegenüber tatsächlich gearbeiteter Zeit (%), indirekte Zeit nach Grund und nicht erfasste Zeit.

Nur Lesezugriff. Berechtigung: `report.labor`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `from` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |
| `to` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |
| `username` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.labor_performance
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

### `view.labor_standards`

Geltende Zeitvorgaben eines Lagers (oder auch die früheren).

Nur Lesezugriff. Berechtigung: `view.labor_standards`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `includeHistory` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.labor_standards
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.my_labor`

Deine eigene Leistung pro Schicht (jede Person sieht nur ihre eigene).

Nur Lesezugriff. Berechtigung: `me.labor`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `from` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |
| `to` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.my_labor
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Abfrage ist für Personen, nicht für API-Schlüssel.
- `invalid` (422): Das Enddatum muss gleich oder nach dem Anfangsdatum liegen.
