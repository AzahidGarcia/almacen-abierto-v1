# Kommissionierung

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/picking.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 12 · Abfragen: 3

## Befehle

### `order.customer_policy_set`

Legt fest, was ein Kunde akzeptiert: Prozentsatz der Überkommissionierung, Entscheidung bei Fehlmenge und ob er Ersatzartikel akzeptiert. Leer = die allgemeine Einstellung gilt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.customer_policy_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `customerCode` | Text (1 bis 64 Zeichen) | ja |
| `acceptOverShipPct` | Zahl (≥ 0, ≤ 100) oder leer (null) | nein |
| `shortageAction` | eines von: `ship_partial`, `backorder`, `cancel_line` oder leer (null) | nein |
| `allowSubstitution` | ja/nein oder leer (null) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.customer_policy_set
Content-Type: application/json

{
  "input": {
    "customerCode": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kunde „…“ nicht gefunden.

### `order.release`

Laufende Freigabe ohne Welle: nimmt die offenen Aufträge nach Priorität, teilt Bestand zu und legt sofort ihre Kommissionieraufgaben an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `stagingLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `orderNumbers` | Liste von Text (1 bis 64 Zeichen) | nein |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `maxOrders` | Ganzzahl (≥ 1, ≤ 500) | nein | `20` |
| `pickMethod` | eines von: `discrete`, `batch`, `zone` | nein | `"discrete"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.release
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Bereitstellungs- oder Versandplatz.
- `invalid` (422): Keine Aufträge freizugeben.

### `order.resolve_shortage`

Bearbeitet die Positionen eines Auftrags, für die der Bestand nicht reichte: versucht erneut zuzuteilen und wendet auf den Rest die Entscheidung an (teilweise versenden, Rückstand oder Position stornieren).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.resolve_shortage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `orderId` | Text (Format uuid) | ja |  |
| `action` | eines von: `ship_partial`, `backorder`, `cancel_line` | nein |  |
| `reason` | Text (3 bis 200 Zeichen) | nein | `"Faltante de inventario"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.resolve_shortage
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `order.substitute_set`

Erfasst (oder archiviert) einen zulässigen Ersatzartikel für einen Artikel, optional nur für einen Kunden.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `order.substitute_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | ja |  |
| `substituteSku` | Text (1 bis 64 Zeichen) | ja |  |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `ratio` | Zahl (> 0) | nein | `1` |
| `priority` | Ganzzahl (≥ 1, ≤ 99) | nein | `1` |
| `archive` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/order.substitute_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "substituteSku": "SKU-001"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein Artikel kann nicht Ersatzartikel für sich selbst sein.
- `not_found` (404): Kunde „…“ nicht gefunden.

### `pick.damaged`

Beschädigter Artikel am Lagerplatz: setzt ihn auf beschädigt (am selben Platz, damit die Qualität entscheidet), gibt diesen Teil frei und teilt ihn aus anderem Bestand neu zu.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.damaged` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `damagedQty` | Zahl (> 0) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.damaged
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "damagedQty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Meldet den Schaden auf dem Lagerplatz der Aufgabe (…).
- `invalid` (422): Das ist nicht der Artikel der Aufgabe.

### `pick.from_alternate`

Kommissioniert von einem anderen als dem zugeteilten Lagerplatz (mit Begründung): verlegt die Reservierung auf diesen Lagerplatz und bestätigt die Kommissionierung.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.from_alternate` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |
| `containerCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.from_alternate
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das ist der zugeteilte Lagerplatz: Nutze die normale Kommissionierung.
- `invalid` (422): Das ist nicht der Artikel der Aufgabe.
- `invalid` (422): In dieser Aufgabe sind nur noch … zu kommissionieren.

### `pick.location_empty`

Die kommissionierende Person kommt an, und der Lagerplatz ist leer: legt eine Zählung des Lagerplatzes an, teilt diese Aufgabe und die anderen, die dorthin zeigten, von einem anderen Lagerplatz neu zu und wendet, wenn nichts mehr da ist, die Entscheidung bei Fehlmenge an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.location_empty` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `taskId` | Text (Format uuid) | ja |  |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `reason` | Text (3 bis 200 Zeichen) | nein | `"Ubicación vacía al surtir"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.location_empty
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Bestätige als leer den Lagerplatz der Aufgabe (…), keinen anderen.

### `pick.substitute`

Kommissioniert einen erfassten Ersatzartikel, wenn das Original fehlt, sofern Mandant und Kunde es erlauben. Das Original gilt in der Position als gedeckt, und der Ersatzartikel kommt in eine neue, verknüpfte Position.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.substitute` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `locationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 200 Zeichen) | ja |
| `containerCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.substitute
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das ist der ursprüngliche Artikel: Nutze die normale Kommissionierung.
- `invalid` (422): Diese Aufgabe fasst mehrere Aufträge zusammen: Ersetze aus der Aufgabe eines einzelnen Auftrags.
- `invalid` (422): … ist nicht als zulässiger Ersatzartikel dieses Artikels erfasst.
- `invalid` (422): Der Ersatzartikel muss vom selben Bestandsmandanten sein.
- `invalid` (422): Mit … des Ersatzartikels deckst du … ab, und es fehlen nur ….
- `not_found` (404): Charge … des Ersatzartikels nicht gefunden.
- `conflict` (409): Die Charge … ist gesperrt.
- `invalid` (422): Der Ersatzartikel ist chargengeführt: Scanne die Charge.
- `conflict` (409): Auf … sind keine … freien ….
- `conflict` (409): Den Bestand von … hat gerade ein anderer Auftrag genommen.

### `pick.undo`

Macht eine Entnahme rückgängig (Fehler der kommissionierenden Person): bringt die Menge aus der Bereitstellung mit einer auditierten Gegenbewegung an ihren Lagerplatz zurück, und die Aufgabe ist wieder offen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `pick.undo` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `qty` | Zahl (> 0) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/pick.undo
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Diese Aufgabe ist keine Kommissionierung.
- `forbidden` (403): Diese Aufgabe hat eine andere Person kommissioniert: Bitte die Schichtleitung, sie rückgängig zu machen.
- `invalid` (422): In dieser Aufgabe wurden erst … kommissioniert.
- `conflict` (409): Der Auftrag wurde schon versendet: Erfasse eine Retoure.
- `conflict` (409): Diese Menge ist schon gepackt: Nimm sie zuerst aus dem Karton (auspacken) und mache dann die Entnahme rückgängig.
- `conflict` (409): Der zurückgelegte Bestand ließ sich nicht wieder reservieren.
- `conflict` (409): Nur … lassen sich rückgängig machen: Der Rest ist nicht mehr in der Bereitstellung.

### `wave.cancel`

Bricht eine Welle ab oder löst sie auf: gibt Reservierungen frei, bricht ihre offenen Aufgaben ab, bringt schon Kommissioniertes mit Wiedereinlagerungsaufgaben zurück und gibt die Aufträge für eine andere Welle frei.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `wave.cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `waveId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/wave.cancel
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Welle nicht gefunden.
- `conflict` (409): Die Welle ist schon abgebrochen.

### `wave.preview`

Vorschau einer Welle vor der Freigabe: Aufträge, Positionen, Einheiten, erwartete Fehlmengen und Aufgaben pro Zone. Simuliert Planung und Freigabe und macht alles rückgängig; ändert nichts.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `wave.preview` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `waveId` | Text (Format uuid) | nein |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `templateCode` | Text (1 bis 64 Zeichen) | nein |
| `stagingLocationCode` | Text (1 bis 64 Zeichen) | nein |
| `pickMethod` | eines von: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | nein |
| `orderNumbers` | Liste von Text (1 bis 64 Zeichen) | nein |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |
| `maxOrders` | Ganzzahl (≥ 1, ≤ 5000) | nein |
| `maxPriority` | Ganzzahl (≥ 1, ≤ 99) | nein |
| `cutoffTime` | Text (Muster `^\d{2}:\d{2}$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/wave.preview
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Welle nicht gefunden.
- `invalid` (422): Gib die Welle oder das Lager an.
- `conflict` (409): Die Welle ist …: Die Vorschau gilt für geplante Wellen.

### `wave.template_set`

Legt eine Wellenvorlage an oder aktualisiert sie: gespeicherte Kriterien (Mandant, Kunde, Spediteur, Priorität, Tage, Annahmeschluss), Methode und Bereitstellungsplatz.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `wave.template_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `code` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (1 bis 80 Zeichen) | ja |  |
| `pickMethod` | eines von: `discrete`, `batch`, `zone`, `zone_pass`, `cluster` | nein | `"discrete"` |
| `stagingLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `customerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `carrierCode` | Text (1 bis 64 Zeichen) | nein |  |
| `maxOrders` | Ganzzahl (≥ 1, ≤ 5000) | nein | `100` |
| `maxPriority` | Ganzzahl (≥ 1, ≤ 99) | nein |  |
| `shipWithinDays` | Ganzzahl (≥ 0, ≤ 365) | nein |  |
| `cutoffTime` | Text (Muster `^\d{2}:\d{2}$`) | nein |  |
| `clusterSize` | Ganzzahl (≥ 1, ≤ 50) | nein | `6` |
| `replenishFirst` | ja/nein | nein | `false` |
| `archive` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/wave.template_set
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "stagingLocationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist kein Bereitstellungs- oder Versandplatz.

## Abfragen (nur Lesezugriff)

### `view.substitutes`

Zulässige Ersatzartikel pro Artikel (und Kunde).

Nur Lesezugriff. Berechtigung: `view.substitutes`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `sku` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.substitutes
Content-Type: application/json

{
  "input": {}
}
```

### `view.wave_detail`

Details einer Welle: Aufträge, Fehlmengen, Aufgaben pro Zone und Ausnahmen bei der Kommissionierung.

Nur Lesezugriff. Berechtigung: `view.wave_detail`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `waveId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.wave_detail
Content-Type: application/json

{
  "input": {
    "waveId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Welle nicht gefunden.

### `view.wave_templates`

Wellenvorlagen eines Lagers.

Nur Lesezugriff. Berechtigung: `view.wave_templates`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.wave_templates
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
