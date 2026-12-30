# location-safety

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/location-safety.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 3 · Abfragen: 2

## Befehle

### `rack.set_load_data`

Erfasst die Daten vom Typenschild eines Regals: Last pro Traversenpaar (eine für alle oder eine pro Ebene), Feldlast, Last pro Rahmen, Hersteller und Nummer des Schilds. Lagerplätze des Regals ohne Höchstgewicht übernehmen das ihrer Ebene, verteilt auf ihre Positionen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rack.set_load_data` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `aisleCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `levelLoadKg` | Zahl (> 0, ≤ 1000000) oder leer (null) | nein |
| `levelLoadsKg` | Liste von Zahl (> 0, ≤ 1000000) (maximal 30) oder leer (null) | nein |
| `bayLoadKg` | Zahl (> 0, ≤ 1000000) oder leer (null) | nein |
| `frameLoadKg` | Zahl (> 0, ≤ 1000000) oder leer (null) | nein |
| `manufacturer` | Text (bis zu 120 Zeichen) oder leer (null) | nein |
| `plateReference` | Text (bis zu 120 Zeichen) oder leer (null) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rack.set_load_data
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Regal …-… nicht gefunden.
- `invalid` (422): Du hast die Last für … Ebenen angegeben, und das Regal hat ….

### `safety_exception.grant`

Die Schichtleitung genehmigt mit Begründung, dass eine Sicherheitsnorm aus Richtlinien (Schweres oben nach Höhe oder Ebene, Stapelhöhe, fehlende Daten) Bewegungen auf einen Lagerplatz nicht aufhält: für einen Artikel oder für jeden, für einige Stunden und eine Anzahl von Verwendungen. Physische Grenzen (Regallast, Gewicht oder Volumen des Lagerplatzes, passt nicht hinein, Gewicht nach Höhe des Geräts) haben keine Ausnahme.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `safety_exception.grant` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `rule` | Text (1 bis 40 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | nein |  |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |
| `reason` | Text (10 bis 500 Zeichen) | ja |  |
| `hours` | Ganzzahl (≥ 1, ≤ 72) | nein | `8` |
| `maxUses` | Ganzzahl (≥ 1, ≤ 100) | nein | `1` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/safety_exception.grant
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "rule": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): „…“ ist eine physische Grenze: Sie wird nie überschritten und hat keine Ausnahme. Nimm einen anderen Lagerplatz oder korrigiere die Stammdaten, falls eine Angabe falsch ist.
- `invalid` (422): Die Norm „…“ lässt keine Ausnahme zu. Die mit Ausnahme: ….

### `safety_exception.revoke`

Zieht eine Sicherheitsausnahme zurück, bevor sie abläuft oder genutzt wird. Bleibt mit Begründung im Audit-Log.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `safety_exception.revoke` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/safety_exception.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Ausnahme nicht gefunden.

## Abfragen (nur Lesezugriff)

### `view.location_safety`

Prüft, ohne etwas zu bewegen, ob eine Menge eines Artikels mit allen Regeln auf einen Lagerplatz darf (Kapazität, Regallast und Sicherheitsnormen). Zeigt, welche physische Einheit hineinkommt (Stück, Karton oder Palette und ihre Maße), Höhe und Ebene des Lagerplatzes, die Regel, die ablehnt (falls vorhanden), ob eine Ausnahme möglich ist, und die Hinweise auf fehlende Daten.

Nur Lesezugriff. Berechtigung: `view.location_safety`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `qty` | Zahl (> 0) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.location_safety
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

### `view.safety_exceptions`

Sicherheitsausnahmen eines Lagers: wer sie genehmigt hat, warum, wie oft sie genutzt wurden und ob sie noch gelten.

Nur Lesezugriff. Berechtigung: `view.safety_exceptions`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `onlyLive` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.safety_exceptions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
