# Nachschub

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/replenish.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 5 · Abfragen: 1

## Befehle

### `replenish.confirm`

Bestätigt eine Nachschubaufgabe (oder Umlagerungsaufgabe) durch Scannen des Ziels.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `replenish.confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/replenish.confirm
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toLocationCode": "B-02-03-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist kein Nachschub.
- `invalid` (422): Das ist nicht der Ziel-Lagerplatz der Aufgabe.
- `conflict` (409): Die Aufgabe hat keine offene Menge mehr.

### `replenish.generate`

Prüft die Kommissionierplätze unter ihrem Mindestbestand und legt Nachschubaufgaben aus der Lagerung an. Leere kommen als dringend. Meldet die, für die es keine Nachschubquelle gibt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `replenish.generate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/replenish.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `replenish.rule_set`

Legt Minimum, Maximum und (optional) Menge pro Karton eines Artikels auf einem Kommissionierplatz fest.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `replenish.rule_set` | nein | nein | ja, Schritt 45: Nachschubregeln | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `minQty` | Zahl (≥ 0) | ja |
| `maxQty` | Zahl (> 0) | ja |
| `caseQty` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/replenish.rule_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "minQty": 1,
    "maxQty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Maximum muss größer als das Minimum sein.
- `invalid` (422): Der Karton passt nicht: Die Menge pro Karton ist größer als das Maximum des Lagerplatzes.

### `replenish.short`

Meldet, dass die Nachschubquelle nicht das Erwartete hat: bewegt, was da ist, schließt die Aufgabe, fordert eine Zählung der Quelle an und sucht eine andere Quelle für den Rest.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `replenish.short` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `foundQty` | Zahl (≥ 0) | ja |
| `reason` | Text (3 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/replenish.short
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "foundQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist kein Nachschub.
- `invalid` (422): Die Aufgabe verlangt nur …: Ist mehr da, bestätige normal.

### `replenish.urgent`

Dringender Nachschub für einen Kommissionierplatz (zum Beispiel, weil er beim Kommissionieren leer wurde): füllt bis zum Maximum auf, auch wenn der Mindestbestand nicht unterschritten ist, und die Aufgabe bekommt hohe Priorität.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `replenish.urgent` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/replenish.urgent
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.replenish_rules`

Nachschubregeln mit aktuellem Saldo, Offenem in Aufgaben und ob der Mindestbestand unterschritten ist.

Nur Lesezugriff. Berechtigung: `view.replenish_rules`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.replenish_rules
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
