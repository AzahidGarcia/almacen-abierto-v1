# Umlagerungen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/transfers.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 6 · Abfragen: 2

## Befehle

### `inventory.transfer_cancel`

Bricht eine Umlagerung ab, die noch nicht versendet wurde.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.transfer_cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `transferId` | Text (Format uuid) | ja |
| `reason` | Text (5 bis 500 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.transfer_cancel
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Storniert werden kann nur eine Umlagerung, die noch nicht verschickt wurde; ist sie schon raus, schließ sie ab und erkläre die Differenzen.

### `inventory.transfer_close`

Schließt eine Umlagerung ab. Was noch unterwegs ist, wird erklärt: unterwegs verloren (als Schwund gebucht) oder an die Quelle zurückgegangen. Eine große Fehlmenge braucht eine Freigabe. Übermengen und Schäden stehen in der Zusammenfassung.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.transfer_close` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `transferId` | Text (Format uuid) | ja |  |
| `shortResolution` | eines von: `lost_in_transit`, `return_to_origin` | nein | `"lost_in_transit"` |
| `returnLocationCode` | Text (1 bis 64 Zeichen) | nein |  |
| `note` | Text (5 bis 500 Zeichen) | ja |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.transfer_close
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Umlagerung ist schon ….
- `conflict` (409): Die Umlagerung wurde nicht versendet: Brich sie ab, statt sie abzuschließen.
- `invalid` (422): Gib den Lagerplatz im Quelllager an, an den zurückgeht, was nicht angekommen ist.

### `inventory.transfer_create`

Legt einen Umlagerungsauftrag zwischen zwei Lagern der Organisation an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.transfer_create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `number` | Text (1 bis 40 Zeichen) | ja |
| `fromWarehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `toWarehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `note` | Text (bis zu 500 Zeichen) | nein |
| `lines` | Liste von Objekte (mindestens 1, maximal 500) | ja |
| `lines[].sku` | Text (1 bis 64 Zeichen) | ja |
| `lines[].qty` | Zahl (> 0) | ja |
| `lines[].lotCode` | Text (1 bis 64 Zeichen) | nein |
| `lines[].ownerCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.transfer_create
Content-Type: application/json

{
  "input": {
    "number": "texto",
    "fromWarehouseCode": "CODIGO-1",
    "toWarehouseCode": "CODIGO-1",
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

- `invalid` (422): Quelle und Ziel sind dasselbe Lager: Nutze eine Bewegung.
- `not_found` (404): Charge „…“ von … nicht gefunden.
- `invalid` (422): … ist chargengeführt: Gib die Charge in Position … an.

### `inventory.transfer_receipt_start`

Beginnt die Annahme einer Umlagerung im Ziellager (RF-Seite: Scanne die Nummer der Umlagerung).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.transfer_receipt_start` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `transferNumber` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.transfer_receipt_start
Content-Type: application/json

{
  "input": {
    "transferNumber": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Umlagerung … wurde noch nicht versendet.
- `conflict` (409): Die Umlagerung … ist ….

### `inventory.transfer_receive`

Nimmt am Ziel gegen die Umlagerung an: Was ankommt, verlässt den Transit und kommt auf den angegebenen Lagerplatz, in gutem oder beschädigtem Zustand. Kommt mehr als verschickt, wird der Überschuss als Übermenge (Fund) gebucht und beim Abschließen erklärt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.transfer_receive` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `transferId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `note` | Text (bis zu 500 Zeichen) | nein |
| `condition` | eines von: `good`, `damaged` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.transfer_receive
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Umlagerung … ist …: Sie kann nicht angenommen werden.
- `conflict` (409): … ist nicht in der Umlagerung …. Ist es zu viel angekommen, nimm es als Fund mit inventory.adjust an und erkläre es beim Abschließen.
- `invalid` (422): … kommt in mehreren Chargen: Gib die Charge an.

### `inventory.transfer_ship`

Versendet Positionen einer Umlagerung: Der Bestand verlässt seinen Lagerplatz an der Quelle und ist mit der Nummer der Umlagerung unterwegs.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.transfer_ship` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `transferId` | Text (Format uuid) | ja |
| `lines` | Liste von Objekte (mindestens 1) | ja |
| `lines[].lineNo` | Ganzzahl (> 0) | ja |
| `lines[].fromLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `lines[].qty` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.transfer_ship
Content-Type: application/json

{
  "input": {
    "transferId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "lines": [
      {
        "lineNo": 1,
        "fromLocationCode": "A-01-01-1"
      }
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Umlagerung ist …: Es kann nichts mehr versendet werden.
- `not_found` (404): Position … der Umlagerung nicht gefunden.
- `conflict` (409): Position … (…) wurde schon vollständig versendet.
- `invalid` (422): Position … verlangt …, und … wurden schon versendet: … können nicht versendet werden.

## Abfragen (nur Lesezugriff)

### `view.transfer`

Details einer Umlagerung pro Position.

Nur Lesezugriff. Berechtigung: `view.transfer`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `transferId` | Text (Format uuid) | nein |
| `number` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.transfer
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Umlagerung nicht gefunden.

### `view.transfers`

Umlagerungen, bei denen das Lager Quelle oder Ziel ist, mit versendeten, angenommenen und im Transit befindlichen Einheiten.

Nur Lesezugriff. Berechtigung: `view.transfers`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `status` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.transfers
Content-Type: application/json

{
  "input": {}
}
```
