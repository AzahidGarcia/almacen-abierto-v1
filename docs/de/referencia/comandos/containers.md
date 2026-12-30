# Ladeeinheiten: LPN, Kartons und Paletten

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/containers.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 11 · Abfragen: 4

## Befehle

### `item.handling_set`

Physische Handhabung eines Artikels: zerbrechlich (kommt nach oben, nie unter etwas Schweres) und „im eigenen Karton versenden“ (wird mit nichts gemischt). Stapelung, Ausrichtung und TI×HI stehen in den Verpackungseinheiten (item.uom_set).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `item.handling_set` | nein | nein | ja, Schritt 42: Physische Handhabung von Artikeln | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `fragile` | ja/nein | nein |
| `shipAlone` | ja/nein | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/item.handling_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

### `lpn.build`

Baut eine Palette (oder einen Karton) aus losem Bestand eines Lagerplatzes auf: legt die LPN an oder nimmt eine leere, packt die Menge hinein und prüft das TI×HI-Muster des Artikels, die Höhe und das Gewicht gegen die Grenzen. Die Menge gilt in der gescannten Einheit (scannst du den Karton, sind es Kartons).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.build` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `lpnCode` | Text (1 bis 64 Zeichen) | nein |  |
| `typeCode` | Text (1 bis 64 Zeichen) | nein |  |
| `kind` | eines von: `pallet`, `box`, `tote`, `cage`, `container` | nein | `"pallet"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.build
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

### `lpn.close`

Schließt eine LPN ab (foliert sie): Es kommt nichts mehr hinein oder heraus, aber sie wird als Ganzes bewegt. Bei Paletten prüft es die Höhe (gemessen oder aus den Lagen berechnet) und das Gewicht (von der Waage oder berechnet) gegen die Palettenart und die Grenzen des Lagers, das TI×HI-Muster und die Stapelung; bei Kartons Gewicht und Volumen. Je nach pallet.limit_check wird blockiert oder nur gewarnt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.close` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `weightKg` | Zahl (> 0) | nein |
| `heightCm` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.close
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die LPN … ist schon abgeschlossen.
- `invalid` (422): Die LPN … ist leer: Es gibt nichts abzuschließen.

### `lpn.create`

Legt eine leere LPN (Palette, Karton, Box, Gitterbox oder Container) auf einem Lagerplatz an, mit dem gescannten Etikett oder einem neuen (SSCC, wenn das Lager sie nutzt). Optional steckt es sie in eine andere LPN (einen Karton auf seine Palette).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | nein |
| `typeCode` | Text (1 bis 64 Zeichen) | nein |
| `kind` | eines von: `pallet`, `box`, `tote`, `cage`, `container` | nein |
| `parentLpnCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Der Typ … ist …, nicht ….

### `lpn.dismantle`

Löst eine LPN auf: Was darin steckt (Kartons oder Unter-LPN), wird zu eigenständigen LPN, ihr eigener Bestand liegt lose auf demselben Lagerplatz, und das Etikett wird storniert. Mit einem für einen Auftrag reservierten Teil wird nicht aufgelöst.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.dismantle` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.dismantle
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): … steckt in …, und die ist abgeschlossen: Öffne sie zuerst wieder.

### `lpn.empty`

Leert eine LPN: Ihr Bestand liegt dann lose (auf demselben oder einem anderen Lagerplatz), und der Behälter ist leer zur Wiederverwendung (ein Behälter oder eine Gitterbox), oder sein Etikett wird ungültig. Enthält er andere LPN, löse ihn zuerst auf.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.empty` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |  |
| `toLocationCode` | Text (1 bis 64 Zeichen) | nein |  |
| `retire` | ja/nein | nein | `false` |
| `reason` | Text (3 bis 300 Zeichen) | ja |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.empty
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die LPN … ist abgeschlossen: Öffne sie wieder, um sie zu leeren.
- `conflict` (409): … enthält … LPN (…): Löse sie zuerst auf.
- `invalid` (422): Die LPN … ist schon leer.

### `lpn.move`

Lagert eine ganze LPN mit allem, was darin ist, um: Ein Scan bewegt den ganzen Baum, und für jeden Saldo entsteht eine Bestandsbewegung, damit das Journal stimmt. Sie wird nicht bewegt, wenn ein Teil davon für einen Auftrag reserviert ist. Steckt sie in einer anderen, wird die äußere bewegt (oder es wird angezeigt, dass sie herausgenommen werden muss).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.move` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |  |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `unnest` | ja/nein | nein | `false` |
| `reason` | Text (3 bis 300 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): … steckt in …: Lagere … ganz um oder nimm … zuerst heraus.
- `conflict` (409): … steckt in …, und die ist abgeschlossen: Öffne sie wieder, um sie herauszunehmen.
- `invalid` (422): … ist schon in ….

### `lpn.nest`

Steckt eine LPN in eine andere (einen Karton auf seine Palette, eine Palette in einen Container). Prüft Zirkelbezüge, Größen, Lagerplatz, Status und Mischungen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.nest` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `parentLpnCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.nest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "parentLpnCode": "LPN000001"
  }
}
```

### `lpn.print`

Druckt das Etikett einer LPN (Barcode; GS1-128 mit der SSCC, falls zutreffend) auf einem registrierten Drucker.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.print` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `printerCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.print
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "printerCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Drucker „…“ nicht gefunden.
- `invalid` (422): Das Etikett ist ungültig: …

### `lpn.reopen`

Öffnet eine abgeschlossene LPN wieder, um ihren Inhalt zu korrigieren. Eine versendete oder stornierte LPN wird nicht wieder geöffnet.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.reopen` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.reopen
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die LPN … ist nicht abgeschlossen.

### `lpn.unnest`

Nimmt eine LPN aus der, die sie enthält (der Karton kommt von der Palette). Sie bleibt lose auf demselben Lagerplatz. Die äußere darf nicht abgeschlossen sein.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `lpn.unnest` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (3 bis 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/lpn.unnest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … steckt in keiner anderen LPN.
- `conflict` (409): … steckt in …, und die ist abgeschlossen: Öffne sie wieder, um sie herauszunehmen.

## Abfragen (nur Lesezugriff)

### `view.lpn`

Baum einer LPN: zu welcher LPN sie gehört, was sie enthält (jede Ebene mit Details nach Artikel, Charge, MHD, Seriennummer, Mandant und Menge), Maße und Gewicht und ihr Verlauf (Struktur und Bestandsbewegungen).

Nur Lesezugriff. Berechtigung: `view.lpn`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpn_label`

Etikett einer LPN in ZPL und seine Vorschau (SVG) zum Drucken aus dem Browser.

Nur Lesezugriff. Berechtigung: `view.lpn_label`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `lpnCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.lpn_label
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpns`

Liste der LPN eines Lagers: nach Lagerplatz, Status, Typ oder Teil des Codes, mit der Anzahl der Stücke und LPN, die jede enthält.

Nur Lesezugriff. Berechtigung: `view.lpns`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | nein |  |
| `status` | eines von: `active`, `closed`, `shipped`, `void` | nein |  |
| `kind` | eines von: `pallet`, `box`, `tote`, `cage`, `container` | nein |  |
| `q` | Text (bis zu 64 Zeichen) | nein |  |
| `topOnly` | ja/nein | nein | `true` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.lpns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.pallet_pattern`

Palettenschema eines Artikels auf einem Palettentyp: Kartons pro Lage (TI), Lagen (HI), Stück pro voller Palette, Höhe und Gewicht, begrenzt durch maximale Höhe und maximales Gewicht und durch das, was der Karton an Auflast trägt.

Nur Lesezugriff. Berechtigung: `view.pallet_pattern`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `palletTypeCode` | Text (1 bis 64 Zeichen) | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.pallet_pattern
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "palletTypeCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Palettentyp.
- `conflict` (409): Der Drucker …:… hat nicht geantwortet.
- `conflict` (409): Keine Verbindung zum Drucker …:….
