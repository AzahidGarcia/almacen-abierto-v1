# Zählungen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/counts.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 11 · Abfragen: 7

## Befehle

### `count.apply_variances`

Übernimmt geprüfte Differenzen eines Plans als Zählkorrekturen (alle oder die angegebenen). Verlangt eine Freigabe nach Menge oder Wert; über Stufe 2 gibt jemand mit der Berechtigung approval.high_value frei.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.apply_variances` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `planId` | Text (Format uuid) | ja |
| `note` | Text (mindestens 3 Zeichen) | ja |
| `resultIds` | Liste von Text (Format uuid) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.apply_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Plan ist nicht mehr offen.
- `conflict` (409): Einige Differenzen warten nicht mehr auf Prüfung.

### `count.physical_start`

Startet eine Stichtagsinventur des ganzen Lagers oder einiger Zonen: legt eine Aufgabe pro Lagerplatz an (auch leere) und FRIERT diese Lagerplätze EIN: Niemand kann dort Bestand bewegen, bis die Inventur abgeschlossen ist.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.physical_start` | nein | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (3 bis 120 Zeichen) | ja |  |
| `zoneCodes` | Liste von Text (1 bis 64 Zeichen) | nein |  |
| `blind` | ja/nein | nein | `true` |
| `ignoreOpenTasks` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.physical_start
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Keine Lagerplätze zu zählen.
- `conflict` (409): Für einige dieser Lagerplätze läuft schon eine Stichtagsinventur („…“).
- `conflict` (409): Auf diesen Lagerplätzen gibt es offene Arbeit (…): Beende oder storniere sie vor dem Einfrieren oder bestätige mit ignoreOpenTasks.

### `count.plan_cancel`

Bricht einen Zählplan ab: bricht seine offenen Aufgaben ab, verwirft nicht übernommene Differenzen und hebt das Einfrieren auf. Schon Übernommenes bleibt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.plan_cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `planId` | Text (Format uuid) | ja |
| `reason` | Text (5 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.plan_cancel
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Plan ist nicht mehr offen.

### `count.plan_close`

Schließt einen Zählplan ab (und hebt das Einfrieren auf, falls es eine Stichtagsinventur war). Es dürfen keine offenen Differenzen mehr zur Entscheidung stehen; nicht gezählte Lagerplätze werden nur abgebrochen, wenn du es bestätigst, und erscheinen im Bericht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.plan_close` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `planId` | Text (Format uuid) | ja |  |
| `note` | Text (3 bis 500 Zeichen) | ja |  |
| `cancelUncounted` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.plan_close
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Es sind noch … Differenzen zu übernehmen oder abzulehnen, bevor abgeschlossen werden kann.
- `conflict` (409): Es fehlen noch … Lagerplätze zum Zählen (zum Beispiel …). Zähle sie oder bestätige cancelUncounted.

### `count.plan_create`

Legt einen Plan für die permanente Inventur an (nach Lagerplätzen, Zone, Artikeln oder ABC-Klasse) und eine Aufgabe pro zu zählendem Lagerplatz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.plan_create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (3 bis 120 Zeichen) | ja |  |
| `by` | eines von: `locations`, `zone`, `items`, `abc` | ja |  |
| `locationCodes` | Liste von Text (1 bis 64 Zeichen) | nein |  |
| `zoneCode` | Text (1 bis 64 Zeichen) | nein |  |
| `skus` | Liste von Text (1 bis 64 Zeichen) | nein |  |
| `abcClass` | eines von: `A`, `B`, `C` | nein |  |
| `abcDays` | Ganzzahl (≥ 7, ≤ 365) | nein | `90` |
| `blind` | ja/nein | nein | `true` |
| `includeEmpty` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.plan_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo",
    "by": "locations"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib die zu zählenden Lagerplätze an.
- `invalid` (422): Gib die Zone an.
- `invalid` (422): Gib die zu zählenden Artikel an.
- `invalid` (422): Gib die ABC-Klasse an.
- `invalid` (422): Keine Lagerplätze, die das Kriterium erfüllen.

### `count.program_generate`

Erzeugt die Tageszählungen der aktiven Programme des Lagers: die Artikel, deren Zähldatum laut ihrer ABC-Klasse erreicht ist. Wurde der Tag schon erzeugt, wird nichts doppelt angelegt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.program_generate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `date` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.program_generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Lager hat keine aktiven Zählprogramme: Lege eins mit count.program_set fest.

### `count.program_set`

Legt das ABC-Programm der permanenten Inventur eines Lagers fest: alle wie viele Tage jede Klasse gezählt wird und wie viele Lagerplätze pro Tag höchstens.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.program_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (3 bis 80 Zeichen) | ja |  |
| `aDays` | Ganzzahl (≥ 1, ≤ 366) | nein | `30` |
| `bDays` | Ganzzahl (≥ 1, ≤ 366) | nein | `90` |
| `cDays` | Ganzzahl (≥ 1, ≤ 366) | nein | `180` |
| `abcWindowDays` | Ganzzahl (≥ 7, ≤ 365) | nein | `90` |
| `maxLocationsPerDay` | Ganzzahl (> 0) oder leer (null) | nein | `null` |
| `blind` | ja/nein | nein | `true` |
| `active` | ja/nein | nein | `true` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.program_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Klasse A wird häufiger gezählt als B und B häufiger als C (Tage A ≤ B ≤ C).

### `count.reject_variances`

Lehnt Differenzen ab (das System bleibt, wie es ist), zum Beispiel weil die Ware woanders gefunden wurde. Optional wird eine weitere Zählung dieser Lagerplätze angefordert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.reject_variances` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `planId` | Text (Format uuid) | ja |  |
| `resultIds` | Liste von Text (Format uuid) (mindestens 1) | ja |  |
| `note` | Text (5 bis 500 Zeichen) | ja |  |
| `recount` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.reject_variances
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "resultIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Plan ist nicht mehr offen.
- `conflict` (409): Einige Differenzen warten nicht mehr auf Prüfung.

### `count.scan_triggers`

Sucht Ereignisse der letzten Stunden, die eine Zählung verlangen: Lagerplätze, die beim Kommissionieren leer wurden oder auf null stehen, Kommissionierplätze unter ihrem Minimum und einzelne Zählungen wegen Fehlmengen beim Kommissionieren. Gedacht, um stündlich zu laufen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.scan_triggers` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `lookbackHours` | Ganzzahl (≥ 1, ≤ 168) | nein | `24` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.scan_triggers
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `count.submit`

Erfasst das auf einem Lagerplatz Gezählte. Übersteigt die Differenz die Toleranz (Einheiten oder Wert), wird eine Nachzählung durch eine andere Person angefordert. Bei Zählung mit sichtbarer Menge gibt sie den Systembestand zurück.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.submit` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `lines` | Liste von Objekte (maximal 500) | ja |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |
| `lines[].lotCode` | Text (1 bis 64 Zeichen) | nein |
| `lines[].qty` | Zahl (≥ 0) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.submit
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist keine Zählung.
- `forbidden` (403): Du hast die erste Zählung dieses Lagerplatzes gemacht: Die Nachzählung macht eine andere Person.
- `conflict` (409): Der Plan dieser Aufgabe ist schon abgeschlossen.
- `invalid` (422): … ist chargengeführt: Zähle nach Charge.

### `count.trigger`

Fordert die Zählung eines Lagerplatzes bei einem Ereignis an (leer beim Kommissionieren, Saldo null, unter Mindestbestand, Differenz beim Kommissionieren oder auf Anforderung). Läuft dort schon eine Zählung, wird keine doppelt angelegt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `count.trigger` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `event` | eines von: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | nein | `"manual"` |
| `note` | Text (bis zu 500 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/count.trigger
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.abc`

ABC-Klassifizierung der Artikel nach kommissionierten Einheiten.

Nur Lesezugriff. Berechtigung: `view.abc`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 7, ≤ 365) | nein | `90` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.abc
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_accuracy`

Bestandsgenauigkeit (IRA): exakt gezählte Zeilen im Verhältnis zu gezählten Zeilen, Genauigkeit in Einheiten und im Wert, pro Lager, Zone oder zählender Person.

Nur Lesezugriff. Berechtigung: `view.count_accuracy`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 1, ≤ 366) | nein | `30` |
| `groupBy` | eines von: `warehouse`, `zone`, `counter` | nein | `"zone"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.count_accuracy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_calendar`

Kalender des Zählprogramms: ABC-Klasse jedes Artikels, letzte Zählung, nächstes Datum und ob sie fällig ist.

Nur Lesezugriff. Berechtigung: `view.count_calendar`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `programName` | Text | nein |
| `date` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.count_calendar
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_plans`

Inventurpläne mit Fortschritt, Differenzen und ob sie Lagerplätze sperren.

Nur Lesezugriff. Berechtigung: `view.count_plans`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `status` | eines von: `open`, `closed`, `cancelled` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.count_plans
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_results`

Ergebnisse eines Inventurplans.

Nur Lesezugriff. Berechtigung: `view.count_results`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `planId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.count_results
Content-Type: application/json

{
  "input": {
    "planId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.count_review`

Freizugebende Zähldifferenzen im Lager, mit ihrem Wert.

Nur Lesezugriff. Berechtigung: `view.count_review`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.count_review
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.count_task`

Was in einer Zählaufgabe gezählt wird. Ist die Zählung nicht blind, auch der Systembestand.

Nur Lesezugriff. Berechtigung: `count.submit`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.count_task
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Zählaufgabe nicht gefunden.
