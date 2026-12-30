# Bestandskontrolle: Sperren, Korrekturen und Umlagerungen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/inventory-control.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 9 · Abfragen: 4

## Befehle

### `inventory.consolidation_task`

Legt eine Umlagerungsaufgabe zum Zusammenlegen an (wird am RF-Gerät wie Nachschub/Umlagerung durch Scannen des Ziels bestätigt).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.consolidation_task` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `fromLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `qty` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.consolidation_task
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLocationCode": "A-01-01-1",
    "toLocationCode": "B-02-03-1",
    "sku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Quelle und Ziel sind derselbe Lagerplatz.
- `conflict` (409): Kein freier Bestand von … auf ….

### `inventory.hold_place`

Sperrt Bestand nach Charge, Artikel, Mandant oder Lagerplatz (Qualität, behördlicher Rückruf, Streit mit dem Kunden). Gesperrtes wird weder Aufträgen zugeteilt noch für Nachschub genutzt, auch nicht, was später ankommt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.hold_place` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `kind` | eines von: `lot`, `item`, `owner`, `location` | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `sku` | Text (1 bis 64 Zeichen) | nein |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `locationCode` | Text (1 bis 64 Zeichen) | nein |
| `reasonCode` | Text (2 bis 40 Zeichen) | ja |
| `reason` | Text (5 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.hold_place
Content-Type: application/json

{
  "input": {
    "kind": "lot",
    "reasonCode": "Nota de ejemplo",
    "reason": "Nota de ejemplo"
  }
}
```

### `inventory.hold_release`

Hebt eine Sperre auf. Aufheben muss eine andere Person als die, die sie gesetzt hat; im Audit-Log steht, wer und warum.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.hold_release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `holdId` | Text (Format uuid) | ja |
| `note` | Text (5 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.hold_release
Content-Type: application/json

{
  "input": {
    "holdId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

### `inventory.lot_update`

Korrigiert Eigenschaften einer Charge (falsch erfasstes MHD oder Herstelldatum). Vorher und nachher stehen im Audit-Log.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.lot_update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) oder leer (null) | nein |
| `manufacturedOn` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) oder leer (null) | nein |
| `reason` | Text (5 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.lot_update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib an, welche Eigenschaft du änderst.
- `not_found` (404): Charge „…“ nicht gefunden.
- `invalid` (422): … ist MHD-geführt: Die Charge darf nicht ohne Datum bleiben.
- `invalid` (422): Das Herstelldatum darf nicht nach dem MHD liegen.

### `inventory.lpn_merge`

Führt zwei LPN oder Paletten zusammen: Der ganze Inhalt der ersten geht in die zweite (auf dem Lagerplatz der zweiten), und das Etikett der ersten wird ungültig. Enthält die erste Kartons (Unter-LPN), gehen sie in die zweite; dafür müssen beide auf demselben Lagerplatz sein.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.lpn_merge` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `fromLpnCode` | Text (1 bis 64 Zeichen) | ja |
| `toLpnCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.lpn_merge
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "fromLpnCode": "LPN000001",
    "toLpnCode": "LPN000001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Es ist dieselbe LPN.
- `invalid` (422): … steckt in …: Nimm sie heraus, bevor du sie zusammenführst.
- `conflict` (409): Die LPN … ist leer.
- `conflict` (409): Die LPN … ist leer und hat keinen Lagerplatz: Ich weiß nicht, wo sie ist. Nutze „Teilen“, um Ware in eine neue LPN zu bringen.
- `conflict` (409): … enthält Kartons und steht auf einem anderen Lagerplatz: Bring … zuerst zu ….
- `invalid` (422): Die LPN … passt nicht in … (… in …).
- `conflict` (409): Die LPN … hat … Einheiten, die Aufträgen zugeteilt sind: Kommissioniere oder gib sie zuerst frei.

### `inventory.lpn_relabel`

Ändert das Etikett (Code) einer LPN oder Palette, zum Beispiel wenn das Etikett beschädigt ist. Der Inhalt bewegt sich nicht. Nutzt das Lager SSCC, muss das neue Etikett eine gültige SSCC sein; ein schon benutztes Etikett wird nicht wiederverwendet.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.lpn_relabel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `newLpnCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.lpn_relabel
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "newLpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die LPN … ist …: Sie wird nicht neu etikettiert.

### `inventory.lpn_split`

Teilt eine LPN: bringt eine Menge eines Artikels in eine andere LPN (neu oder bestehend). Ohne Quell-LPN baut es aus losem Bestand eines Lagerplatzes eine LPN auf (palettieren). Eine abgeschlossene LPN wird nicht geteilt: Öffne sie zuerst wieder.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.lpn_split` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `fromLpnCode` | Text (1 bis 64 Zeichen) | nein |  |
| `fromLocationCode` | Text (1 bis 64 Zeichen) | nein |  |
| `toLpnCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `toLocationCode` | Text (1 bis 64 Zeichen) | nein |  |
| `kind` | eines von: `pallet`, `box`, `tote`, `cage`, `container` | nein | `"pallet"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.lpn_split
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "toLpnCode": "LPN000001",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Es ist dieselbe LPN.
- `invalid` (422): Gib die Quell-LPN oder den Lagerplatz des losen Bestands an.
- `conflict` (409): … hat kein ….

### `inventory.owner_change`

Überträgt Bestand von einem Kunden auf einen anderen (zum Beispiel ein Verkauf zwischen Kunden eines 3PL), ohne ihn physisch zu bewegen. Verlangt immer die Freigabe durch eine andere Person.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.owner_change` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core → plugin |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `fromOwnerCode` | Text (1 bis 64 Zeichen) | ja |  |
| `toOwnerCode` | Text (1 bis 64 Zeichen) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `status` | eines von: `available`, `quarantine`, `damaged`, `hold`, `inspection` | nein | `"available"` |
| `reason` | Text (5 bis 500 Zeichen) | ja |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.owner_change
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "fromOwnerCode": "PROPIO",
    "toOwnerCode": "PROPIO",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Ein Mandantenwechsel braucht eine Freigabe.
- `invalid` (422): Quell- und Zielmandant sind derselbe.
- `invalid` (422): Der Mandant … hat den Artikel … nicht in seinem Katalog: Lege ihn zuerst an.
- `not_found` (404): Charge „…“ nicht gefunden.

### `inventory.reason_set`

Legt einen Korrekturgrund an oder ändert ihn: seine Kategorie (Schwund, Schaden, Fund, menschlicher Fehler), Richtung und ob er eine Freigabe braucht. Ohne Lager gilt er für die ganze Organisation; mit Lager ersetzt er ihn nur dort.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.reason_set` | nein | nein | ja, Schritt 15: Korrekturgründe | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (Muster `^[A-Z0-9_-]{2,40}$`) | ja |  |
| `name` | Text (3 bis 120 Zeichen) | ja |  |
| `category` | eines von: `shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `operational` | ja |  |
| `direction` | eines von: `in`, `out`, `both` | nein | `"both"` |
| `requiresApproval` | ja/nein | nein | `false` |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `archived` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.reason_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "category": "shrinkage"
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.adjust_reasons`

Katalog der Korrekturgründe (die des Lagers ersetzen die der Organisation).

Nur Lesezugriff. Berechtigung: `view.adjust_reasons`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `includeArchived` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.adjust_reasons
Content-Type: application/json

{
  "input": {}
}
```

### `view.adjustments`

Korrekturen und Zähldifferenzen mit Grund, Kategorie und Wert. Irrtümlich gebuchte und rückgängig gemachte Korrekturen werden markiert und zählen nicht zum Saldo.

Nur Lesezugriff. Berechtigung: `view.adjustments`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `days` | Ganzzahl (≥ 1, ≤ 366) | nein | `30` |
| `category` | Text | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.adjustments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.consolidation`

Schlägt Zusammenlegungen vor: derselbe Artikel mit derselben Charge und demselben Mandanten, verteilt auf mehrere Lagerplätze zur Lagerung mit wenig Bestand. Schlägt vor, den kleineren in den größeren umzulagern, wenn er passt.

Nur Lesezugriff. Berechtigung: `view.consolidation`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `zoneCode` | Text (1 bis 64 Zeichen) | nein |  |
| `maxFillPct` | Zahl (≥ 1, ≤ 100) | nein | `50` |
| `limit` | Ganzzahl (≤ 500) | nein | `100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.consolidation
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.holds`

Aktive (oder alle) Sperren mit dem, was sie sperren, und wer sie gesetzt oder aufgehoben hat.

Nur Lesezugriff. Berechtigung: `view.holds`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `includeReleased` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.holds
Content-Type: application/json

{
  "input": {}
}
```
