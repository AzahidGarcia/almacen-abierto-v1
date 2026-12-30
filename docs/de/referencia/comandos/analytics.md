# Auswertung und Kennzahlen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/analytics.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 0 · Abfragen: 5

## Abfragen (nur Lesezugriff)

### `view.anomalies`

Zeigt ungewöhnliche Korrekturen pro Person und Lagerplatz an (mehr als 3 Standardabweichungen vom Durchschnitt).

Nur Lesezugriff. Berechtigung: `report.anomalies`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 1, ≤ 730) | nein | `30` |
| `threshold` | Zahl (≥ 1.5, ≤ 6) | nein | `3` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.anomalies
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.forecast`

Prognose der täglichen Nachfrage pro Artikel (exponentielle Glättung) und vorgeschlagener Meldebestand.

Nur Lesezugriff. Berechtigung: `report.forecast`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text | nein |  |
| `historyDays` | Ganzzahl (≥ 14, ≤ 730) | nein | `90` |
| `horizonDays` | Ganzzahl (≥ 1, ≤ 90) | nein | `14` |
| `leadTimeDays` | Ganzzahl (≥ 1, ≤ 120) | nein | `7` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.forecast
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.kpis`

Kennzahlen des Lagers: Erfüllung, Pünktlichkeit, Bestandsgenauigkeit, Zeit vom Tor zum Lagerplatz und Schwund.

Nur Lesezugriff. Berechtigung: `report.kpis`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 1, ≤ 730) | nein | `30` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.kpis
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.productivity`

Produktivität pro Person: Aufgaben, Einheiten und durchschnittliche Minuten pro Aufgabe.

Nur Lesezugriff. Berechtigung: `report.productivity`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 1, ≤ 730) | nein | `30` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.productivity
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.slotting`

Schlägt vor, welche Artikel näher rücken sollen: Was am häufigsten kommissioniert wird, gehört auf die nächstgelegenen Lagerplätze.

Nur Lesezugriff. Berechtigung: `report.slotting`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 1, ≤ 730) | nein | `30` |
| `maxMoves` | Ganzzahl (≥ 1, ≤ 200) | nein | `20` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.slotting
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
