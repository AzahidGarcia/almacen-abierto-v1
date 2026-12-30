# Lagerplätze

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/locations.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 9 · Abfragen: 6

## Befehle

### `hazard.incompatibility_clear`

Entfernt eine Unverträglichkeit zwischen zwei Gefahrklassen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `hazard.incompatibility_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `classA` | Text (Muster `^[0-9A-Za-z.]{1,10}$`) | ja |
| `classB` | Text (Muster `^[0-9A-Za-z.]{1,10}$`) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/hazard.incompatibility_clear
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Keine Unverträglichkeit zwischen … und … gefunden.

### `hazard.incompatibility_set`

Erklärt zwei Gefahrklassen für unverträglich: Sie dürfen nicht auf demselben Lagerplatz (oder in derselben Zone) liegen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `hazard.incompatibility_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `classA` | Text (Muster `^[0-9A-Za-z.]{1,10}$`) | ja |  |
| `classB` | Text (Muster `^[0-9A-Za-z.]{1,10}$`) | ja |  |
| `separation` | eines von: `location`, `zone` | nein | `"location"` |
| `note` | Text (bis zu 300 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/hazard.incompatibility_set
Content-Type: application/json

{
  "input": {
    "classA": "texto",
    "classB": "texto"
  }
}
```

### `item.barcode_add`

Fügt einem Artikel einen Barcode hinzu, verknüpft mit einer Einheit (Stück, Karton, Palette).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.barcode_add` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `barcode` | Text (1 bis 64 Zeichen) | ja |
| `uom` | Text (1 bis 10 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.barcode_add
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "barcode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … hat die Einheit … nicht; leg sie zuerst mit item.uom_set an.

### `item.uom_set`

Legt eine Verpackungseinheit des Artikels an oder ändert sie (Inner, Karton, Palette) mit Faktor, Maßen, Gewicht und Barcode. Beim Karton: wie viele Kartons er obendrauf trägt (0 = nicht stapeln) und „diese Seite oben“. Bei der Palette: Kartons pro Lage (TI) und Lagen (HI).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.uom_set` | nein | nein | ja, Schritt 41: Verpackungseinheiten des Artikels | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `uom` | Text (1 bis 10 Zeichen) | ja |
| `factor` | Zahl (> 0) | ja |
| `level` | eines von: `piece`, `inner`, `case`, `pallet`, `other` | nein |
| `lengthCm` | Zahl (> 0) | nein |
| `widthCm` | Zahl (> 0) | nein |
| `heightCm` | Zahl (> 0) | nein |
| `weightKg` | Zahl (> 0) | nein |
| `barcode` | Text (1 bis 64 Zeichen) | nein |
| `ti` | Ganzzahl (> 0) | nein |
| `hi` | Ganzzahl (> 0) | nein |
| `stackLimit` | Ganzzahl (≥ 0) | nein |
| `thisSideUp` | ja/nein | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.uom_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "uom": "texto",
    "factor": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist die Basiseinheit von …: Ihr Faktor ist 1.
- `invalid` (422): Das Palettenmuster braucht beides: Kartons pro Lage (TI) und Lagen (HI).
- `invalid` (422): TI und HI werden in der Einheit der Ebene Palette erfasst.
- `invalid` (422): … hat keine Einheit auf Kartonebene: Erfasse sie vor dem Palettenschema.
- `invalid` (422): Die Palette … passt nicht zu TI×HI: … Kartons pro Lage × … Lagen × … Stück = …, nicht ….

### `location.lock`

Sperrt Lagerplätze für Zugänge, Abgänge oder beides oder friert sie ein, mit Grund (beschädigt, Zählung, Wartung …).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.location_lock` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `codes` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (mindestens 1, maximal 5000) | ja |
| `direction` | eines von: `inbound`, `outbound`, `both`, `frozen` | ja |
| `reason` | eines von: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | ja |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.lock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "direction": "inbound",
    "reason": "damaged"
  }
}
```

### `location.slot_clear`

Entfernt den festen Platz eines Artikels auf einem Lagerplatz (und seine Nachschubregel, falls vorhanden).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.slot_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |
| `keepReplenishRule` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.slot_clear
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kein fester Platz für … auf … gefunden.

### `location.slot_set`

Widmet einen Lagerplatz einem Artikel (fester Platz) mit Minimum und Maximum; gibst du beides an, wird auch die Nachschubregel angelegt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.slot_set` | nein | nein | ja, Schritt 46: Feste Plätze | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `minQty` | Zahl (≥ 0) | nein |
| `maxQty` | Zahl (> 0) | nein |
| `exclusive` | ja/nein oder eines von: `0`, `1`, `true`, `false`, `si`, `sí`, `no` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.slot_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Maximum muss größer als das Minimum sein.
- `conflict` (409): Auf dem Lagerplatz … liegen andere Artikel (…). Lagere sie um, bevor du ihn widmest.
- `conflict` (409): Der Lagerplatz … ist schon fester Platz von …. Entferne diesen Platz zuerst.

### `location.unlock`

Hebt Sperren von Lagerplätzen auf und hält fest, warum. Gibst du einen Grund an, werden nur die mit diesem Grund aufgehoben.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.location_unlock` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `codes` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (mindestens 1, maximal 5000) | ja |
| `reason` | eines von: `damaged`, `count`, `maintenance`, `quality`, `security`, `other` | nein |
| `note` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.unlock
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "codes": [
      "texto"
    ],
    "note": "Nota de ejemplo"
  }
}
```

### `location.update_many`

Ändert dieselben Eigenschaften an mehreren Lagerplätzen: per Codeliste, Zone oder Gang.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.update_many` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `codes` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (maximal 20000) | nein |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `aisle` | Text (1 bis 20 Zeichen) | nein |
| `patch` | Objekt | ja |
| `patch.role` | eines von: `storage`, `pick`, `receiving`, `staging`, `shipping`, `returns`, `quarantine`, `virtual` | nein |
| `patch.pickSequence` | Ganzzahl | nein |
| `patch.aisle` | Text (1 bis 20 Zeichen) oder leer (null) | nein |
| `patch.bay` | Text (1 bis 20 Zeichen) oder leer (null) | nein |
| `patch.level` | Text (1 bis 20 Zeichen) oder leer (null) | nein |
| `patch.position` | Text (1 bis 20 Zeichen) oder leer (null) | nein |
| `patch.kind` | eines von: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`, `quarantine`, `returns`, `virtual` | nein |
| `patch.putawaySequence` | Ganzzahl | nein |
| `patch.maxUnits` | Zahl (> 0) oder leer (null) | nein |
| `patch.heightCm` | Zahl (> 0) oder leer (null) | nein |
| `patch.widthCm` | Zahl (> 0) oder leer (null) | nein |
| `patch.depthCm` | Zahl (> 0) oder leer (null) | nein |
| `patch.maxVolumeM3` | Zahl (> 0) oder leer (null) | nein |
| `patch.maxWeightKg` | Zahl (> 0) oder leer (null) | nein |
| `patch.capacityUom` | Text (1 bis 10 Zeichen) oder leer (null) | nein |
| `patch.capacityUomQty` | Zahl (> 0) oder leer (null) | nein |
| `patch.temperatureClass` | eines von: `ambient`, `refrigerated`, `frozen` | nein |
| `patch.controlled` | ja/nein | nein |
| `patch.hazmatApproved` | ja/nein | nein |
| `patch.allowMixedItems` | ja/nein | nein |
| `patch.allowMixedLots` | ja/nein | nein |
| `patch.allowMixedOwners` | ja/nein | nein |
| `patch.allowMixedExpiry` | ja/nein | nein |
| `patch.floorHeightCm` | Zahl (≥ 0, ≤ 5000) oder leer (null) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.update_many
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "patch": {}
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib die Lagerplätze an: Codeliste, Zone oder Gang.
- `invalid` (422): Du hast kein Attribut zum Ändern angegeben.
- `not_found` (404): Keine Lagerplätze mit diesem Filter gefunden.

## Abfragen (nur Lesezugriff)

### `view.hazard_incompatibilities`

Zusammenlagerungstabelle für Gefahrstoffe.

Nur Lesezugriff. Berechtigung: `view.items`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.hazard_incompatibilities
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_packaging`

Verpackungshierarchie eines Artikels: Einheiten, Faktoren, Maße, Gewicht und Barcodes pro Ebene.

Nur Lesezugriff. Berechtigung: `view.items`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.item_packaging
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Barcode … ist schon … zugewiesen.
- `conflict` (409): Der Barcode … ist schon … in der Einheit … zugewiesen.

### `view.location_detail`

Alles zu einem Lagerplatz: Attribute, Belegung nach Einheiten, Gewicht, Volumen und Paletten, Inhalt, Sperren und feste Plätze.

Nur Lesezugriff. Berechtigung: `view.locations`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.location_detail
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Lagerplatz „…“ nicht gefunden.

### `view.location_generate_preview`

Vorschau einer Erzeugung nach Bereichen: wie viele Lagerplätze, Codebeispiele und welche schon existieren.

Nur Lesezugriff. Berechtigung: `location.generate`.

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
POST /api/queries/view.location_generate_preview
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

### `view.location_locks`

Aktive Sperren eines Lagers mit Grund, wer und wann.

Nur Lesezugriff. Berechtigung: `view.locations`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.location_locks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.location_tree`

Hierarchie eines Lagers: Zonen und Gänge mit der Anzahl ihrer Lagerplätze, wie viele belegt und wie viele gesperrt sind.

Nur Lesezugriff. Berechtigung: `view.locations`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.location_tree
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
