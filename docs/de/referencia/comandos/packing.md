# Packen und Versand

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/packing.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 9 · Abfragen: 3

## Befehle

### `carton.type_set`

Legt einen Behältertyp im Katalog an oder aktualisiert ihn (Karton, Behälter, Gitterbox, Palette oder Container): Innenmaße (bei Paletten Länge und Breite der Deckfläche und Höhe der leeren Palette), maximales Gewicht, Leergewicht, maximale beladene Höhe und woher die Maße stammen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `carton.type_set` | nein | nein | ja, Schritt 15: Karton- und Palettentypen | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (1 bis 80 Zeichen) | ja |  |
| `kind` | eines von: `box`, `pallet`, `tote`, `cage`, `container` | nein | `"box"` |
| `lengthCm` | Zahl (> 0) | ja |  |
| `widthCm` | Zahl (> 0) | ja |  |
| `heightCm` | Zahl (> 0) | ja |  |
| `maxWeightKg` | Zahl (> 0) | ja |  |
| `tareKg` | Zahl (≥ 0) | nein | `0` |
| `maxLoadHeightCm` | Zahl (> 0) | nein |  |
| `overhangCm` | Zahl (≥ 0) | nein | `0` |
| `nestRank` | Ganzzahl (≥ 1, ≤ 9) | nein |  |
| `standard` | Text (bis zu 600 Zeichen) | nein |  |
| `archive` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/carton.type_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "lengthCm": 1,
    "widthCm": 1,
    "heightCm": 1,
    "maxWeightKg": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Die maximale beladene Höhe (… cm) muss größer sein als die leere Palette (… cm).

### `pack.finish`

Schließt das Packen eines Auftrags mit Blindprüfung ab: Alles Kommissionierte muss in abgeschlossenen Kartons gescannt sein. Fehlt etwas oder ist etwas zu viel, wird gesagt, was.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.finish` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.finish
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Das Gepackte passt nicht zum Kommissionierten. ….

### `pack.move`

Umpacken: legt Stücke von einem Karton in einen anderen desselben Auftrags (beide offen).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.move` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `fromContainerId` | Text (Format uuid) | ja |
| `toContainerId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.move
Content-Type: application/json

{
  "input": {
    "fromContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Umgepackt wird nur zwischen Kartons desselben Auftrags.
- `conflict` (409): Der Karton … ist nicht offen.

### `pack.nest`

Stellt einen Karton auf eine offene Palette (oder lässt ihn lose, wenn keine Palette angegeben ist). Prüft, was auf der Palette zusammen darf (Auftrag, Kunde und Stopp), in welche Lage er kommt, ob das Untere die Stapellast trägt und ob Schweres unten liegt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.nest` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `containerId` | Text (Format uuid) | ja |  |
| `palletCode` | Text (1 bis 64 Zeichen) oder leer (null) | nein | `null` |
| `layer` | Ganzzahl (> 0) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.nest
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Eine Palette kommt nicht auf eine andere.
- `conflict` (409): Der Karton … ist ….
- `conflict` (409): Der Karton … liegt auf der Palette …, die abgeschlossen ist: Öffne sie wieder, um ihn herunterzunehmen.

### `pack.remove`

Nimmt Stücke aus einem offenen Karton (teilweises Auspacken). Die vorherige Position bleibt im Verlauf als storniert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.remove` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `containerId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.remove
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

### `pack.reopen`

Öffnet einen abgeschlossenen Karton oder eine abgeschlossene Palette wieder (zum Beispiel, um den Inhalt zu korrigieren). Ein versendeter Karton wird nicht wieder geöffnet.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.reopen` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `containerId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.reopen
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Karton … ist …: Nur ein geschlossener Karton wird wieder geöffnet.

### `pack.suggest`

Schlägt vor, in welche Kartons aus dem Katalog das Kommissionierte eines Auftrags gepackt wird: nach Volumen, Maßen und Gewicht, ohne Temperaturen oder unverträgliche Gefahrklassen zu mischen, mit dem, was allein im eigenen Karton geht, und der Packreihenfolge (Schweres unten, Zerbrechliches oben). Ändert nichts.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.suggest` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.suggest
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): In diesem Auftrag ist nichts Kommissioniertes mehr zu packen.
- `invalid` (422): Keine Kartontypen im Katalog: Leg sie zuerst an.

### `pack.unpack`

Packt einen ganzen Karton aus (offen oder geschlossen): Sein Inhalt gilt wieder als kommissioniert, aber nicht gepackt, und der Karton wird storniert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pack.unpack` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `containerId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pack.unpack
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Der Karton … ist ….

### `pallet.rule_set`

Palettenvorgaben eines Kunden oder Spediteurs: Palettentyp, maximale Höhe und maximales Gewicht (inklusive Palette) und ob Mischpaletten erlaubt sind. Sie werden beim Abschließen der Palette geprüft, zusammen mit denen des Palettentyps und des Lagers; die strengste gilt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pallet.rule_set` | nein | nein | ja, Schritt 18: Palettenregeln pro Kunde oder Spediteur | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `partnerKind` | eines von: `customer`, `carrier` | ja |  |
| `partnerCode` | Text (1 bis 64 Zeichen) | ja |  |
| `palletTypeCode` | Text (1 bis 64 Zeichen) | nein |  |
| `maxHeightCm` | Zahl (> 0) | nein |  |
| `maxWeightKg` | Zahl (> 0) | nein |  |
| `allowMixedItems` | ja/nein | nein | `true` |
| `note` | Text (bis zu 300 Zeichen) | nein |  |
| `archive` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pallet.rule_set
Content-Type: application/json

{
  "input": {
    "partnerKind": "customer",
    "partnerCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Palettentyp.

## Abfragen (nur Lesezugriff)

### `view.carton_types`

Katalog der Behälterarten: Kartons, Boxen, Gitterboxen, Paletten und Container, mit Maßen, Gewichten und Herkunft.

Nur Lesezugriff. Berechtigung: `view.carton_types`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.carton_types
Content-Type: application/json

{
  "input": {}
}
```

### `view.packing_list`

Packliste eines Auftrags (zum Drucken): Kartons, Paletten und ihr Inhalt mit Chargen und Seriennummern.

Nur Lesezugriff. Berechtigung: `view.packing_list`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.packing_list
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.pallet_plan`

Vorschlag zum Aufbau von Ausgangspaletten für einen oder mehrere Aufträge (ein Stopp): volle Paletten pro Artikel mit ihrem TI×HI und Mischpaletten mit Schwerem unten und Zerbrechlichem oben, geprüft gegen die Grenzen des Palettentyps, des Lagers und des Kunden.

Nur Lesezugriff. Berechtigung: `view.pallet_plan`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderIds` | Liste von Text (Format uuid) (mindestens 1, maximal 200) | ja |
| `palletTypeCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.pallet_plan
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "palletTypeCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Einer der Aufträge wurde nicht gefunden.
- `invalid` (422): Die Aufträge stammen aus verschiedenen Lagern.
- `invalid` (422): … ist kein Palettentyp.
