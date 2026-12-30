# Lagerregeln

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/reglas.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 21 · Abfragen: 10

## Befehle

### `aisle.set`

Legt einen Gang an oder ändert ihn: freie Breite, Länge und das größte Fahrzeug, das darin fährt. Warnt, wenn die Breite unter dem Referenzwert des Fahrzeugs liegt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |
| `widthM` | Zahl (> 0) | nein |  |
| `lengthM` | Zahl (> 0) | nein |  |
| `equipment` | eines von: `manual`, `pallet_jack`, `walkie_stacker`, `counterbalance`, `reach_truck`, `order_picker`, `vna_turret`, `other` | nein | `"manual"` |
| `oneWay` | ja/nein | nein | `false` |
| `note` | Text (bis zu 300 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/aisle.set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `allocation.force_lot`

Teilt einer Auftragsposition eine Charge außerhalb der Verbrauchsfolge zu (zum Beispiel akzeptiert der Kunde eine kürzere Charge, oder eine Charge mit Verpackungsschaden muss raus). Verlangt einen Grund und die Berechtigung pick.rotation_override; wird protokolliert. Übergeht weder Sperren noch die Mindestrestlaufzeit.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.rotation_override` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |
| `lineNo` | Ganzzahl (> 0) | ja |
| `lotCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/allocation.force_lot
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lineNo": 1,
    "lotCode": "L2026-01",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Auftrag ist ….
- `not_found` (404): Position … des Auftrags nicht gefunden.
- `invalid` (422): Der Kunde hat Charge … verlangt: Eine andere kann nicht zugeteilt werden.
- `not_found` (404): Charge … des Artikels nicht gefunden.
- `conflict` (409): Die Charge … ist gesperrt: Sie kann nicht zugeteilt werden.
- `invalid` (422): Die Charge … erfüllt die Mindestrestlaufzeit von … Tagen nicht: Das lässt sich nicht übergehen.
- `conflict` (409): Die Position hat schon eine Kommissionieraufgabe: Der Chargenwechsel erfolgt beim Kommissionieren, indem die Charge mit einem Grund außerhalb der Verbrauchsfolge gescannt wird.
- `conflict` (409): Von Charge … sind … verfügbar, und die Position braucht ….

### `customer.rotation_set`

Verbrauchsfolge und Mindestrestlaufzeit, die ein Kunde verlangt: eigene Strategie (FIFO, FEFO, LIFO, FMFO, LOT), Mindesttage an Restlaufzeit und minimaler Prozentsatz an Restlaufzeit (zum Beispiel 75 = das Produkt muss mit 3/4 seiner Laufzeit ankommen). Leer = es gilt die Einstellung.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `customerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `allocationStrategy` | eines von: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` oder leer (null) | nein |
| `minShelfLifeDays` | Ganzzahl (≥ 0, ≤ 3650) oder leer (null) | nein |
| `minShelfLifePct` | Zahl (≥ 0, ≤ 100) oder leer (null) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/customer.rotation_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kunde „…“ nicht gefunden.

### `item_family.archive`

Archiviert eine Warengruppe. Nicht möglich, wenn sie aktive Untergruppen oder zugeordnete Artikel hat: Ordne diese zuerst neu zu.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item_family.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item_family.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Unter der Warengruppe „…“ hängen … aktive Warengruppen oder Untergruppen: Archiviere oder verschiebe sie zuerst.
- `conflict` (409): Die Warengruppe „…“ hat … Artikel: Ordne sie einer anderen Warengruppe zu, bevor du sie archivierst.

### `item_family.create`

Legt eine Abteilung, Warengruppe oder Untergruppe von Artikeln an. Eine Warengruppe hängt an einer Abteilung, eine Untergruppe an einer Warengruppe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item_family.create` | nein | nein | ja, Schritt 16: Warengruppen | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `name` | Text (1 bis 120 Zeichen) | ja |
| `level` | eines von: `department`, `family`, `subfamily` | ja |
| `parentCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `description` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item_family.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "level": "department"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): „…“ braucht das übergeordnete Element „…“ (parentCode).
- `invalid` (422): „…“ ist archiviert.
- `invalid` (422): „…“ hängt unter „…“, und „…“ ist „…“.
- `invalid` (422): Eine Abteilung ist die oberste Ebene: Sie hat kein übergeordnetes Element.
- `conflict` (409): Die Warengruppe „…“ gibt es schon.

### `item_family.update`

Ändert Name, Beschreibung oder übergeordnete Gruppe einer Warengruppe (die übergeordnete muss von der direkt höheren Ebene sein).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item_family.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `name` | Text (1 bis 120 Zeichen) | nein |
| `parentCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `description` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item_family.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Die Warengruppe „…“ ist archiviert.
- `invalid` (422): „…“ ist archiviert.

### `item.family_assign`

Ordnet einem oder mehreren Artikeln eine Warengruppe zu (Abteilung, Warengruppe oder Untergruppe). Ihre Regeln und Gruppen werden vererbt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.family_assign` | nein | nein | ja, Schritt 42: Warengruppe (Zuordnung) | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `familyCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `skus` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (mindestens 1, maximal 5000) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.family_assign
Content-Type: application/json

{
  "input": {
    "familyCode": "CODIGO-1",
    "skus": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Die Warengruppe „…“ ist archiviert.

### `location.merge_compartments`

Macht die Teilung eines Lagerplatzes rückgängig: archiviert seine Fächer (müssen leer sein).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.merge_compartments
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist nicht geteilt.
- `conflict` (409): Die Fächer … haben Bestand: Lagere ihn um, bevor du sie zusammenlegst.

### `location.subdivide`

Teilt einen Lagerplatz in Fächer (zum Beispiel ein Fachboden mit trockener und feuchter Seite oder ein Bodenplatz mit zwei Positionen). Jedes Fach ist ein untergeordneter Lagerplatz mit eigenen Maßen und den Gruppen, die es annimmt. Der Lagerplatz muss leer sein.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `compartments` | Liste von Objekte (mindestens 2, maximal 20) | ja |  |
| `compartments[].suffix` | Text (1 bis 12 Zeichen, Muster `^[A-Za-z0-9]+$`) | ja |  |
| `compartments[].widthCm` | Zahl (> 0) | nein |  |
| `compartments[].heightCm` | Zahl (> 0) | nein |  |
| `compartments[].depthCm` | Zahl (> 0) | nein |  |
| `compartments[].maxWeightKg` | Zahl (> 0) | nein |  |
| `compartments[].maxUnits` | Zahl (> 0) | nein |  |
| `compartments[].onlyGroups` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (maximal 20) | nein | `[]` |
| `compartments[].denyGroups` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (maximal 20) | nein | `[]` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/location.subdivide
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "compartments": [
      {
        "suffix": "texto"
      }
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist schon ein Fach: Es wird nicht weiter geteilt.
- `conflict` (409): … ist schon geteilt: Führ seine Fächer zusammen, bevor du ihn erneut teilst.
- `conflict` (409): … hat Bestand: Lagere ihn um, bevor du ihn teilst (der Bestand muss in einem Fach liegen).
- `invalid` (422): Die Suffixe der Fächer wiederholen sich.
- `invalid` (422): Die Fächer sind zusammen … cm breit, und … ist … cm breit.
- `conflict` (409): Einen Lagerplatz … gibt es schon.

### `rack.archive`

Archiviert ein Regal und seine Lagerplätze (müssen leer sein). Zum Beispiel beim Abbau eines Regalfelds.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.archive` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `aisleCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rack.archive
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Regal …-… nicht gefunden.
- `conflict` (409): Das Regal hat Bestand auf …: Leere es, bevor du es archivierst.

### `rack.create`

Legt ein Regal (Regalfeld) mit Maßen, Ebenen und Last pro Ebene an und erzeugt optional seine Lagerplätze (Gang-Feld-Ebene-Fach) mit berechneten Maßen, Höhe über dem Boden und Höchstgewicht. Existiert ein Lagerplatz schon, wird er mit dem Regal verknüpft.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `location.generate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `aisleCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `rackType` | eines von: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`, `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block` | nein | `"selective"` |
| `heightCm` | Zahl (> 0) | ja |  |
| `widthCm` | Zahl (> 0) | ja |  |
| `depthCm` | Zahl (> 0) | ja |  |
| `levels` | Ganzzahl (≥ 1, ≤ 30) | ja |  |
| `positionsPerLevel` | Ganzzahl (≥ 1, ≤ 50) | nein | `1` |
| `levelLoadKg` | Zahl (> 0) | nein |  |
| `bayLoadKg` | Zahl (> 0) | nein |  |
| `levelLoadsKg` | Liste von Zahl (> 0) (maximal 30) | nein |  |
| `frameLoadKg` | Zahl (> 0) | nein |  |
| `manufacturer` | Text (bis zu 120 Zeichen) | nein |  |
| `plateReference` | Text (bis zu 120 Zeichen) | nein |  |
| `levelHeightsCm` | Liste von Zahl (≥ 0) | nein |  |
| `clearanceCm` | Zahl (≥ 0, ≤ 100) | nein | `15` |
| `generateLocations` | ja/nein | nein | `true` |
| `role` | eines von: `storage`, `pick` | nein | `"storage"` |
| `kind` | eines von: `pallet_single`, `pallet_double`, `case`, `shelf`, `floor`, `flow_rack` | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rack.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "zoneCode": "RACK",
    "aisleCode": "CODIGO-1",
    "code": "CODIGO-1",
    "heightCm": 1,
    "widthCm": 1,
    "depthCm": 1,
    "levels": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Regal ist … cm hoch, und die lichte Höhe der Halle beträgt … cm.
- `invalid` (422): Du hast … Höhen für … Ebenen angegeben.
- `invalid` (422): Die Höhen der Ebenen müssen von unten nach oben gehen, ohne Wiederholung.
- `invalid` (422): Die oberste Ebene (… cm) liegt auf Höhe des Rahmens (… cm) oder darüber.
- `invalid` (422): Du hast die Last für … Ebenen angegeben, und das Regal hat ….
- `conflict` (409): Das Regal …-… gibt es schon.
- `conflict` (409): Der Lagerplatz … gehört schon zu einem anderen Regal.

### `storage_group.archive`

Archiviert eine Gruppe: Sie gilt nicht mehr in Regeln, Einschränkungen und Vererbungen (bleiben im Verlauf).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

### `storage_group.assign`

Weist einem Artikel, einer Klasse oder einer Warengruppe eine Gruppe zu (die darunter erben sie) oder nimmt sie mit mode=exclude einer Ebene weg, die sie erben würde.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.assign` | nein | nein | ja, Schritt 43: Lagergruppen (Zuordnung) | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `groupCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `targetKind` | eines von: `item`, `item_class`, `item_family` | ja |  |
| `targetCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |  |
| `mode` | eines von: `include`, `exclude` | nein | `"include"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.assign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

### `storage_group.create`

Legt eine Lagergruppe an (trocken, feucht, Allergen, Chemikalie …) mit ihren bevorzugten Einlagerungszonen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.create` | nein | nein | ja, Schritt 18: Lagergruppen | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `name` | Text (1 bis 120 Zeichen) | ja |  |
| `category` | eines von: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | nein | `"other"` |
| `description` | Text (bis zu 500 Zeichen) | nein |  |
| `preferredZoneCodes` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (maximal 20) | nein | `[]` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Gruppe „…“ gibt es schon.

### `storage_group.restrict`

Schränkt eine Zone oder einen Lagerplatz nach Gruppe ein: only = nimmt nur Artikel dieser Gruppen an (zum Beispiel die trockene Seite eines Regalbodens), deny = nimmt keine Artikel dieser Gruppe an. Gilt für jede Bewegung und für den Einlagerungsvorschlag.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.restrict` | nein | nein | ja, Schritt 45: Gruppeneinschränkungen pro Zone oder Lagerplatz | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `groupCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `mode` | eines von: `only`, `deny` | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.restrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "mode": "only"
  }
}
```

### `storage_group.rule_clear`

Entfernt eine Verträglichkeitsregel zwischen zwei Gruppen in einem Geltungsbereich; dann gilt wieder die des allgemeineren Geltungsbereichs, falls es eine gibt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.rule_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `groupA` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `groupB` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.rule_clear
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Keine Regel zwischen … und … in diesem Geltungsbereich gefunden.
- `invalid` (422): Gib eine Zone oder einen Lagerplatz an (nur eins).

### `storage_group.rule_set`

Legt die Verträglichkeit zwischen zwei Gruppen fest: none (erlaubt), location (nicht auf demselben Lagerplatz), adjacent (auch nicht nebeneinander), aisle (nicht im selben Gang), zone (nicht in derselben Zone) oder below (Gruppe A immer unter B). Kann für die ganze Organisation, ein Lager oder eine Zone gelten; die spezifischste gewinnt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.rule_set` | nein | nein | ja, Schritt 44: Verträglichkeitsmatrix der Gruppen | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `groupA` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `groupB` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `separation` | eines von: `none`, `location`, `adjacent`, `aisle`, `zone`, `below` | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.rule_set
Content-Type: application/json

{
  "input": {
    "groupA": "texto",
    "groupB": "texto",
    "separation": "none"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Eine Verträglichkeitsregel gilt zwischen zwei verschiedenen Gruppen.

### `storage_group.unassign`

Entfernt die Zuweisung (oder den Ausschluss) einer Gruppe bei einem Artikel, einer Klasse oder einer Warengruppe; sie wird wieder von der Ebene darüber geerbt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.assign` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `groupCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `targetKind` | eines von: `item`, `item_class`, `item_family` | ja |
| `targetCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.unassign
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1",
    "targetKind": "item",
    "targetCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Keine Zuweisung der Gruppe … auf … gefunden.
- `invalid` (422): Gib bei einer Zonenregel auch das Lager an.

### `storage_group.unrestrict`

Entfernt die Einschränkung einer Gruppe in einer Zone oder auf einem Lagerplatz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.restrict` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `locationCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `groupCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `reason` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.unrestrict
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "groupCode": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Keine Einschränkung der Gruppe … an dieser Stelle gefunden.

### `storage_group.update`

Ändert Name, Kategorie, Beschreibung oder bevorzugte Zonen einer Gruppe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `storage_group.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `name` | Text (1 bis 120 Zeichen) | nein |
| `category` | eines von: `temperature`, `moisture`, `food_safety`, `allergen`, `chemical`, `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`, `other` | nein |
| `description` | Text (bis zu 500 Zeichen) | nein |
| `preferredZoneCodes` | Liste von Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) (maximal 20) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/storage_group.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `warehouse.dimensions_set`

Erfasst die Maße der Halle: Länge, Breite, lichte Höhe, Nutzfläche und Bodentragfähigkeit.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `warehouse.update` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `lengthM` | Zahl (> 0) | nein |
| `widthM` | Zahl (> 0) | nein |
| `clearHeightM` | Zahl (> 0) | nein |
| `usableAreaM2` | Zahl (> 0) | nein |
| `floorLoadKgM2` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/warehouse.dimensions_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Die Nutzfläche (… m²) darf nicht größer sein als Länge mal Breite (… m²).
- `conflict` (409): Das Regal …-… ist … cm hoch, und die lichte Höhe läge bei … cm.

## Abfragen (nur Lesezugriff)

### `view.item_families`

Abteilungen, Warengruppen und Untergruppen mit ihrer übergeordneten Gruppe und der Anzahl ihrer Artikel.

Nur Lesezugriff. Berechtigung: `view.item_families`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `includeArchived` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.item_families
Content-Type: application/json

{
  "input": {}
}
```

### `view.item_storage_profile`

Warum ein Artikel dort gelagert wird, wo er gelagert wird: Warengruppe, Klasse, geltende Gruppen (und woher er sie erbt), Einlagerungsvorlieben und Verbrauchsfolge.

Nur Lesezugriff. Berechtigung: `view.items`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.item_storage_profile
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "warehouseCode": "CEDIS"
  }
}
```

### `view.rotation_overrides`

Protokoll der Chargen, die außerhalb der konfigurierten Verbrauchsfolge kommissioniert oder zugeteilt wurden, mit Grund und wer es genehmigt hat.

Nur Lesezugriff. Berechtigung: `view.rotation_overrides`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `limit` | Ganzzahl (≥ 1, ≤ 500) | nein | `100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rotation_overrides
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_conflicts`

Bestand, der heute die Gruppeneinschränkungen oder die Verträglichkeitsmatrix nicht erfüllt (zum Beispiel nach Änderung einer Regel).

Nur Lesezugriff. Berechtigung: `view.storage_groups`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.storage_conflicts
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_group_matrix`

Verträglichkeitsmatrix zwischen Gruppen: die geltende Regel jedes Paars für ein Lager oder eine Zone und aus welchem Geltungsbereich sie stammt.

Nur Lesezugriff. Berechtigung: `view.storage_groups`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |
| `zoneCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.storage_group_matrix
Content-Type: application/json

{
  "input": {}
}
```

### `view.storage_group_members`

Welchen Artikeln, Klassen und Warengruppen eine Gruppe zugewiesen ist (oder von welchen sie ausgeschlossen ist).

Nur Lesezugriff. Berechtigung: `view.storage_groups`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `groupCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.storage_group_members
Content-Type: application/json

{
  "input": {
    "groupCode": "CODIGO-1"
  }
}
```

### `view.storage_group_restrictions`

Welche Gruppen jede Zone, jeder Lagerplatz und jedes Fach des Lagers (ausschließlich) annimmt oder ablehnt.

Nur Lesezugriff. Berechtigung: `view.storage_groups`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.storage_group_restrictions
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.storage_groups`

Lagergruppen mit ihrer Kategorie, bevorzugten Zonen und wie vielen Artikeln, Klassen und Warengruppen sie zugewiesen sind.

Nur Lesezugriff. Berechtigung: `view.storage_groups`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.storage_groups
Content-Type: application/json

{
  "input": {}
}
```

### `view.warehouse_layout`

Maße der Halle, Gänge und Regale des Lagers, mit der Anzahl der Lagerplätze je Regal.

Nur Lesezugriff. Berechtigung: `view.locations`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.warehouse_layout
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.warehouse_occupancy`

Belegung der Lagerplätze zur Lagerung nach Stellplätzen (belegt gegenüber gesamt) und nach Volumen (genutzte m³ gegenüber Kapazität), gruppiert nach Zone, Gang oder Regal. Geteilte Lagerplätze zählen nach ihren Fächern.

Nur Lesezugriff. Berechtigung: `view.locations`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen, Muster `^[A-Za-z0-9._/-]+$`) | ja |  |
| `by` | eines von: `zone`, `aisle`, `rack` | nein | `"zone"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.warehouse_occupancy
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
