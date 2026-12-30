# Grundkonfiguration: Lager, Artikel und Einstellungen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/setup.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 19 · Abfragen: 9

## Befehle

### `item_class.create`

Legt eine Artikelklasse an; sie kann an einer anderen Klasse hängen (Hierarchie).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item_class.create` | nein | nein | ja, Schritt 17: Artikelklassen | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `name` | Text (1 bis 200 Zeichen) | ja |
| `parentCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item_class.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Klasse „…“ nicht gefunden.

### `item.archive`

Archiviert Artikel ohne Bestand. Viele auf einmal brauchen eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.archive` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `skus` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (mindestens 1, maximal 20000) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.archive
Content-Type: application/json

{
  "input": {
    "skus": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Es gibt Artikel mit Bestand: ….
- `invalid` (422): Gib den Code der Ebene an.
- `invalid` (422): Gib bei Artikel-Lager auch das Lager an.
- `not_found` (404): Klasse „…“ nicht gefunden.
- `not_found` (404): Warengruppe „…“ nicht gefunden.
- `not_found` (404): Lagerplatztyp „…“ nicht gefunden.
- `invalid` (422): Gib bei Zone oder Lagerplatz auch das Lager an.

### `item.create`

Legt einen Artikel mit seinen Kontrollen (Charge, Seriennummer, MHD), Einheiten und Barcodes an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.create` | nein | nein | ja, Schritt 40: Artikel | core |

| Feld | Art | Pflichtfeld | Standard | Beschreibung |
|---|---|---|---|---|
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |  |
| `description` | Text (1 bis 200 Zeichen) | ja |  |  |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |  |
| `itemClassCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |  |
| `baseUom` | Text (1 bis 10 Zeichen) | nein | `"PZA"` |  |
| `lotControlled` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `serialControlled` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `expiryControlled` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `weightKg` | Zahl (> 0) | nein |  |  |
| `lengthCm` | Zahl (> 0) | nein |  |  |
| `widthCm` | Zahl (> 0) | nein |  |  |
| `heightCm` | Zahl (> 0) | nein |  |  |
| `temperatureClass` | eines von: `ambient`, `refrigerated`, `frozen` | nein | `"ambient"` |  |
| `hazardClass` | Text (Muster `^[0-9A-Za-z.]{1,10}$`) | nein |  |  |
| `controlled` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `catchWeight` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `barcodes` | Liste von Text oder Text | nein |  |  |
| `uoms` | Liste von Objekte | nein | `[]` |  |
| `uoms[].uom` | Text (mindestens 1 Zeichen) | ja |  |  |
| `uoms[].factor` | Zahl (> 0) | ja |  |  |
| `uoms[].barcode` | Text | nein |  |  |
| `uoms[].level` | eines von: `piece`, `inner`, `case`, `pallet`, `other` | nein |  |  |
| `uoms[].lengthCm` | Zahl (> 0) | nein |  |  |
| `uoms[].widthCm` | Zahl (> 0) | nein |  |  |
| `uoms[].heightCm` | Zahl (> 0) | nein |  |  |
| `uoms[].weightKg` | Zahl (> 0) | nein |  |  |
| `attributes` | Objekt | nein | `{}` |  |
| `customFields` | Objekt | nein |  | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.create
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "description": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Für die MHD-Steuerung muss der Artikel auch chargengeführt sein.
- `invalid` (422): Ein Artikel mit variablem Gewicht braucht sein Nenngewicht pro Einheit (weightKg).
- `not_found` (404): Klasse „…“ nicht gefunden.

### `item.update`

Ändert Beschreibung, Klasse, Gewicht, Maße, Temperatur, Gefahrklasse, Kontrollpflicht, variables Gewicht oder Eigenschaften eines Artikels.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Beschreibung |
|---|---|---|---|
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |
| `description` | Text (1 bis 200 Zeichen) | nein |  |
| `itemClassCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) oder leer (null) | nein |  |
| `weightKg` | Zahl (> 0) oder leer (null) | nein |  |
| `lengthCm` | Zahl (> 0) oder leer (null) | nein |  |
| `widthCm` | Zahl (> 0) oder leer (null) | nein |  |
| `heightCm` | Zahl (> 0) oder leer (null) | nein |  |
| `temperatureClass` | eines von: `ambient`, `refrigerated`, `frozen` | nein |  |
| `hazardClass` | Text (Muster `^[0-9A-Za-z.]{1,10}$`) oder leer (null) | nein |  |
| `controlled` | ja/nein | nein |  |
| `catchWeight` | ja/nein | nein |  |
| `attributes` | Objekt | nein |  |
| `customFields` | Objekt | nein | Campos personalizados de artículo: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.update
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein Artikel mit variablem Gewicht braucht sein Nenngewicht pro Einheit (weightKg).
- `not_found` (404): Klasse „…“ nicht gefunden.

### `location_type.create`

Legt einen Lagerplatztyp an (zum Beispiel Palettenregal, Boden, gekühlt).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location_type.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `name` | Text (1 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location_type.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `location.archive`

Archiviert leere Lagerplätze. Viele auf einmal brauchen eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.archive` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `codes` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (mindestens 1, maximal 20000) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Es gibt Lagerplätze mit Bestand: ….

### `location.create`

Legt einen Lagerplatz mit seiner Hierarchie (Gang, Regal, Ebene, Fach), physischem Typ, Maßen, Kapazitäten und Einschränkungen an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.create` | nein | nein | ja, Schritt 30: Lagerplätze | core |

| Feld | Art | Pflichtfeld | Standard | Beschreibung |
|---|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |  |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |  |
| `role` | eines von: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | nein | `"storage"` |  |
| `locationTypeCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |  |
| `pickSequence` | Ganzzahl | nein | `0` |  |
| `maxUnits` | Zahl (> 0) | nein |  |  |
| `allowMixedItems` | ja/nein | nein | `true` |  |
| `allowMixedLots` | ja/nein | nein | `true` |  |
| `aisle` | Text (1 bis 20 Zeichen) | nein |  |  |
| `bay` | Text (1 bis 20 Zeichen) | nein |  |  |
| `level` | Text (1 bis 20 Zeichen) | nein |  |  |
| `position` | Text (1 bis 20 Zeichen) | nein |  |  |
| `kind` | eines von: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | nein |  |  |
| `putawaySequence` | Ganzzahl | nein |  |  |
| `heightCm` | Zahl (> 0) | nein |  |  |
| `widthCm` | Zahl (> 0) | nein |  |  |
| `depthCm` | Zahl (> 0) | nein |  |  |
| `maxVolumeM3` | Zahl (> 0) | nein |  |  |
| `maxWeightKg` | Zahl (> 0) | nein |  |  |
| `capacityUom` | Text (1 bis 10 Zeichen) | nein |  |  |
| `capacityUomQty` | Zahl (> 0) | nein |  |  |
| `temperatureClass` | eines von: `ambient`, `refrigerated`, `frozen` | nein |  |  |
| `controlled` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `hazmatApproved` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `allowMixedOwners` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `allowMixedExpiry` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |  |
| `floorHeightCm` | Zahl (≥ 0, ≤ 5000) | nein |  |  |
| `attributes` | Objekt | nein | `{}` |  |
| `customFields` | Objekt | nein |  | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Lagerplatztyp „…“ nicht gefunden.

### `location.generate`

Erzeugt Lagerplätze in Serie nach Bereichen (Gänge × Regale × Ebenen × Fächer) mit konfigurierbarer Namensmaske, optionaler Laufwegreihenfolge in Schlangenlinie und denselben Eigenschaften für alle. Bereits vorhandene werden übersprungen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.generate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `role` | eines von: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | nein | `"storage"` |
| `aisles` | Liste von Text (Muster `^[A-Za-z0-9]+$`) (mindestens 1, maximal 100) | ja |  |
| `racks` | Ganzzahl (≥ 1, ≤ 200) | ja |  |
| `levels` | Ganzzahl (≥ 1, ≤ 20) | ja |  |
| `positions` | Ganzzahl (≥ 1, ≤ 50) | ja |  |
| `rackStart` | Ganzzahl (≥ 0, ≤ 9999) | nein | `1` |
| `positionStart` | Ganzzahl (≥ 0, ≤ 999) | nein | `1` |
| `separator` | Text (bis zu 1 Zeichen) | nein | `"-"` |
| `mask` | Text (bis zu 80 Zeichen) | nein |  |
| `pickPath` | eines von: `same_direction`, `serpentine` | nein | `"same_direction"` |
| `sequenceStart` | Ganzzahl (≥ 0) | nein | `1` |
| `maxUnits` | Zahl (> 0) | nein |  |
| `allowMixedItems` | ja/nein | nein |  |
| `allowMixedLots` | ja/nein | nein |  |
| `kind` | eines von: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | nein |  |
| `putawaySequence` | Ganzzahl | nein |  |
| `heightCm` | Zahl (> 0) | nein |  |
| `widthCm` | Zahl (> 0) | nein |  |
| `depthCm` | Zahl (> 0) | nein |  |
| `maxVolumeM3` | Zahl (> 0) | nein |  |
| `maxWeightKg` | Zahl (> 0) | nein |  |
| `capacityUom` | Text (1 bis 10 Zeichen) | nein |  |
| `capacityUomQty` | Zahl (> 0) | nein |  |
| `temperatureClass` | eines von: `ambient`, `refrigerated`, `frozen` | nein |  |
| `controlled` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |
| `hazmatApproved` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |
| `allowMixedOwners` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |
| `allowMixedExpiry` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |  |
| `floorHeightCm` | Zahl (≥ 0, ≤ 5000) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.generate
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisles": [
      "texto"
    ],
    "racks": 1,
    "levels": 1,
    "positions": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das wären … Lagerplätze; das Maximum pro Vorgang ist 20.000.

### `location.update`

Ändert Eigenschaften eines Lagerplatzes: Nutzung, Reihenfolgen, Hierarchie, physischer Typ, Maße, Kapazitäten, Temperatur und Mischungen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Beschreibung |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `role` | eines von: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | nein |  |
| `pickSequence` | Ganzzahl | nein |  |
| `aisle` | Text (1 bis 20 Zeichen) oder leer (null) | nein |  |
| `bay` | Text (1 bis 20 Zeichen) oder leer (null) | nein |  |
| `level` | Text (1 bis 20 Zeichen) oder leer (null) | nein |  |
| `position` | Text (1 bis 20 Zeichen) oder leer (null) | nein |  |
| `kind` | eines von: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | nein |  |
| `putawaySequence` | Ganzzahl | nein |  |
| `maxUnits` | Zahl (> 0) oder leer (null) | nein |  |
| `heightCm` | Zahl (> 0) oder leer (null) | nein |  |
| `widthCm` | Zahl (> 0) oder leer (null) | nein |  |
| `depthCm` | Zahl (> 0) oder leer (null) | nein |  |
| `maxVolumeM3` | Zahl (> 0) oder leer (null) | nein |  |
| `maxWeightKg` | Zahl (> 0) oder leer (null) | nein |  |
| `capacityUom` | Text (1 bis 10 Zeichen) oder leer (null) | nein |  |
| `capacityUomQty` | Zahl (> 0) oder leer (null) | nein |  |
| `temperatureClass` | eines von: `ambient`, `refrigerated`, `frozen` | nein |  |
| `controlled` | ja/nein | nein |  |
| `hazmatApproved` | ja/nein | nein |  |
| `allowMixedItems` | ja/nein | nein |  |
| `allowMixedLots` | ja/nein | nein |  |
| `allowMixedOwners` | ja/nein | nein |  |
| `allowMixedExpiry` | ja/nein | nein |  |
| `floorHeightCm` | Zahl (≥ 0, ≤ 5000) oder leer (null) | nein |  |
| `customFields` | Objekt | nein | Campos personalizados de ubicación: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.update
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `owner.archive`

Archiviert einen Mandanten ohne Bestand. Braucht immer eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `owner.archive` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/owner.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Mandant hat noch … Einheiten im Bestand.

### `owner.create`

Legt einen Bestandsmandanten an (Kunde bei einem 3PL oder das eigene Unternehmen).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `owner.create` | nein | nein | ja, Schritt 15: Bestandsmandanten | core |

| Feld | Art | Pflichtfeld | Beschreibung |
|---|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `name` | Text (1 bis 200 Zeichen) | ja |  |
| `customFields` | Objekt | nein | Campos personalizados de dueño de inventario: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/owner.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `partner.create`

Legt einen Lieferanten, Kunden oder Spediteur an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `partner.create` | nein | nein | ja, Schritt 16: Lieferanten, Kunden und Spediteure | core |

| Feld | Art | Pflichtfeld | Standard | Beschreibung |
|---|---|---|---|---|
| `kind` | eines von: `supplier`, `customer`, `carrier` | ja |  |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |  |
| `name` | Text (1 bis 200 Zeichen) | ja |  |  |
| `contact` | Objekt | nein | `{}` |  |
| `customFields` | Objekt | nein |  | Campos personalizados de proveedor, cliente o transportista: { "codigo": valor }. Se definen en Campos personalizados. |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/partner.create
Content-Type: application/json

{
  "input": {
    "kind": "supplier",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

### `setting.clear`

Entfernt eine Einstellung auf einer Ebene, damit sie wieder von der übergeordneten Ebene geerbt wird.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `setting.clear` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `key` | Text | ja |
| `scopeKind` | eines von: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | ja |
| `scopeCode` | Text | nein |
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/setting.clear
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `setting.revert`

Setzt eine Einstellung auf den Wert vor einer Änderung aus dem Verlauf zurück. Auch das Zurücksetzen wird im Audit-Log erfasst.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `setting.set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `key` | Text | ja |
| `scopeKind` | eines von: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | ja |
| `scopeCode` | Text | nein |
| `warehouseCode` | Text | nein |
| `auditId` | Ganzzahl (> 0) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/setting.revert
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "auditId": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Diese Änderung ist im Verlauf dieser Einstellung nicht zu finden.

### `setting.set`

Setzt eine Einstellung auf einer Ebene (Organisation, Lager, Zone, Lagerplatz, Klasse, Artikel oder Mandant).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `setting.set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `key` | Text | ja |
| `scopeKind` | eines von: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | ja |
| `scopeCode` | Text | nein |
| `warehouseCode` | Text | nein |
| `value` | beliebig | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/setting.set
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org",
    "value": null
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): „…“ wird nicht auf Ebene … konfiguriert.
- `invalid` (422): Ungültiger Wert für „…“: …

### `warehouse.archive`

Archiviert ein leeres Lager. Braucht immer die Freigabe einer anderen Person.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `warehouse.archive` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/warehouse.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Lager hat noch … Einheiten. Leere es, bevor du es archivierst.
- `conflict` (409): Das Lager hat … offene Aufgaben.

### `warehouse.create`

Legt ein Lager an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `warehouse.create` | nein | nein | ja, Schritt 10: Lager | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `name` | Text (1 bis 200 Zeichen) | ja |  |
| `timezone` | Text | nein | `"America/Mexico_City"` |
| `address` | Objekt | nein | `{}` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/warehouse.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Unbekannte Zeitzone: …

### `warehouse.update`

Ändert Name, Zeitzone oder Adresse eines Lagers.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `warehouse.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `name` | Text (1 bis 200 Zeichen) | nein |
| `timezone` | Text | nein |
| `address` | Objekt | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/warehouse.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `zone.create`

Legt eine Zone innerhalb eines Lagers an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `zone.create` | nein | nein | ja, Schritt 20: Zonen | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `name` | Text (1 bis 200 Zeichen) | ja |  |
| `kind` | eines von: `storage`, `pick`, `bulk`, `dock`, `staging`, `returns`, `quarantine`, `cold`, `controlled` | nein | `"storage"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/zone.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.item_classes`

Artikelklassen mit ihrer übergeordneten Klasse.

Nur Lesezugriff. Berechtigung: `view.item_classes`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.item_classes
Content-Type: application/json

{
  "input": {}
}
```

### `view.items`

Artikelkatalog.

Nur Lesezugriff. Berechtigung: `view.items`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `search` | Text | nein |  |
| `ownerCode` | Text | nein |  |
| `limit` | Ganzzahl (≤ 1000) | nein | `200` |
| `offset` | Ganzzahl | nein | `0` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.items
Content-Type: application/json

{
  "input": {}
}
```

### `view.locations`

Lagerplätze eines Lagers mit Belegung, Attributen und Sperren.

Nur Lesezugriff. Berechtigung: `view.locations`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `zoneCode` | Text | nein |  |
| `aisle` | Text | nein |  |
| `search` | Text | nein |  |
| `limit` | Ganzzahl (≤ 1000) | nein | `200` |
| `offset` | Ganzzahl | nein | `0` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.locations
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.owners`

Bestandsmandanten.

Nur Lesezugriff. Berechtigung: `view.owners`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.owners
Content-Type: application/json

{
  "input": {}
}
```

### `view.partners`

Lieferanten, Kunden und Spediteure.

Nur Lesezugriff. Berechtigung: `view.partners`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `kind` | eines von: `supplier`, `customer`, `carrier` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.partners
Content-Type: application/json

{
  "input": {}
}
```

### `view.setting_history`

Änderungsverlauf einer Einstellung auf einer Ebene: wer, wann, alter und neuer Wert.

Nur Lesezugriff. Berechtigung: `view.settings`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `key` | Text | ja |
| `scopeKind` | eines von: `org`, `warehouse`, `zone`, `location_type`, `location`, `item_class`, `item_family`, `item`, `owner`, `item_warehouse` | ja |
| `scopeCode` | Text | nein |
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.setting_history
Content-Type: application/json

{
  "input": {
    "key": "texto",
    "scopeKind": "org"
  }
}
```

### `view.settings`

Listet die verfügbaren Einstellungen mit ihrem aufgelösten Wert für einen Kontext und von welcher Ebene er stammt.

Nur Lesezugriff. Berechtigung: `view.settings`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |
| `sku` | Text | nein |
| `locationCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.settings
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouses`

Für dich freigegebene Lager.

Nur Lesezugriff. Berechtigung: `view.warehouses`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `includeArchived` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.warehouses
Content-Type: application/json

{
  "input": {}
}
```

### `view.zones`

Zonen eines Lagers.

Nur Lesezugriff. Berechtigung: `view.zones`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.zones
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
