# Sets und Mehrwertdienste

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/vas.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 12 · Abfragen: 4

## Befehle

### `kit.bom_set`

Legt die Stückliste eines Sets fest. Gab es schon eine, wird sie archiviert, und diese wird zur neuen Version.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.bom_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `kitSku` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `note` | Text (bis zu 300 Zeichen) | nein |
| `components` | Liste von Objekte (mindestens 1, maximal 200) | ja |
| `components[].sku` | Text (1 bis 64 Zeichen) | ja |
| `components[].qty` | Zahl (> 0) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.bom_set
Content-Type: application/json

{
  "input": {
    "kitSku": "SKU-001",
    "components": [
      {
        "sku": "SKU-001",
        "qty": 1
      }
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein seriennummerngeführtes Set wird noch nicht unterstützt: Entfern die Seriennummer am Set oder erfasse die Seriennummern seiner Komponenten.
- `invalid` (422): Ein Set kann sich nicht selbst als Komponente enthalten.
- `invalid` (422): … kommt zweimal vor: Fass die Mengen in einer Position zusammen.
- `invalid` (422): … ist seriennummerngeführt: Seine Menge pro Set muss ganzzahlig sein.
- `invalid` (422): Dieses Set ist schon Komponente einer seiner Komponenten: Es entstünde ein Kreislauf.

### `kit.build`

Baut Sets zusammen: verbraucht an der Station die Komponenten der Stückliste und erzeugt das Set. Jeder Verbrauch und jede Erzeugung ist eine unveränderliche Bewegung.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.build` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `workOrderId` | Text (Format uuid) | nein |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `woNumber` | Text (1 bis 64 Zeichen) | nein |
| `qty` | Zahl (> 0) | ja |
| `kitLotCode` | Text (1 bis 64 Zeichen) | nein |
| `kitExpiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.build
Content-Type: application/json

{
  "input": {
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das ist ein Demontageauftrag: Nutze kit.unbuild.
- `invalid` (422): Sets werden in ganzen Stück zusammengebaut.
- `invalid` (422): Der Auftrag … umfasst … Sets, und … wurden schon zusammengebaut.
- `invalid` (422): Das Set … ist chargengeführt: Erfasse die Charge des Sets.
- `conflict` (409): Zusammenbau nicht möglich: ….

### `kit.order_cancel`

Bricht einen Montageauftrag ab, auch wenn er halb fertig ist: Das Zusammengebaute bleibt, und die Komponenten, die an der Station liegen, werden wieder verfügbar.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.order_cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `workOrderId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |
| `returnToLocationCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.order_cancel
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

### `kit.order_create`

Legt an einer Station einen Montageauftrag (Set) oder Demontageauftrag (Dekit) an. Beim Zusammenbauen prüft es, ob die Komponenten reichen, und listet die Fehlmengen auf.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.order_create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `kitSku` | Text (1 bis 64 Zeichen) | ja |  |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |  |
| `qty` | Zahl (> 0) | ja |  |
| `stationLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `kind` | eines von: `kit`, `dekit` | nein | `"kit"` |
| `woNumber` | Text (1 bis 64 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.order_create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "kitSku": "SKU-001",
    "qty": 1,
    "stationLocationCode": "A-01-01-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Sets werden in ganzen Stück zusammengebaut oder zerlegt.
- `invalid` (422): … hat keine Stückliste: Leg sie mit kit.bom_set fest.
- `conflict` (409): Es fehlen Komponenten, um … von … zusammenzubauen: ….

### `kit.stage`

Bringt eine Komponente zur Montagestation. Sie bleibt gesperrt (wird keinen Aufträgen zugeteilt). Nimmt keine von der Qualität gesperrten Chargen an.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.stage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `workOrderId` | Text (Format uuid) | nein |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `woNumber` | Text (1 bis 64 Zeichen) | nein |
| `fromLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.stage
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Bei einer Demontage werden keine Komponenten bereitgestellt: Das Set wird mit kit.unbuild zerlegt.
- `invalid` (422): … ist keine Komponente des Auftrags ….
- `invalid` (422): Von … fehlen an der Station für diesen Auftrag nur noch ….
- `conflict` (409): Die Charge … von … ist gesperrt: Sie kann nicht in einem Set verwendet werden. Nimm eine andere Charge.

### `kit.unbuild`

Zerlegt Sets: verbraucht das Set an seinem Lagerplatz und erzeugt seine Komponenten verfügbar an der Station.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.unbuild` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `workOrderId` | Text (Format uuid) | nein |  |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `woNumber` | Text (1 bis 64 Zeichen) | nein |  |
| `fromLocationCode` | Text (1 bis 64 Zeichen) | ja |  |
| `qty` | Zahl (> 0) | ja |  |
| `kitLotCode` | Text (1 bis 64 Zeichen) | nein |  |
| `componentLots` | Liste von Objekte | nein | `[]` |
| `componentLots[].sku` | Text (1 bis 64 Zeichen) | ja |  |
| `componentLots[].lotCode` | Text (1 bis 64 Zeichen) | ja |  |
| `componentLots[].expiryDate` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.unbuild
Content-Type: application/json

{
  "input": {
    "fromLocationCode": "A-01-01-1",
    "qty": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das ist ein Montageauftrag: Nutze kit.build.
- `invalid` (422): Sets werden in ganzen Stück zerlegt.
- `invalid` (422): Der Auftrag … umfasst … Sets, und … wurden schon zerlegt.
- `invalid` (422): … ist chargengeführt: Gib die Charge der Komponente an.

### `kit.unstage`

Bringt eine Komponente von der Station auf einen Lagerplatz zurück, wieder verfügbar (korrigiert eine falsche oder überzählige Komponente).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `kit.unstage` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `workOrderId` | Text (Format uuid) | ja |
| `sku` | Text (1 bis 64 Zeichen) | ja |
| `qty` | Zahl (> 0) | ja |
| `toLocationCode` | Text (1 bis 64 Zeichen) | ja |
| `lotCode` | Text (1 bis 64 Zeichen) | nein |
| `serial` | Text (1 bis 64 Zeichen) | nein |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/kit.unstage
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "toLocationCode": "B-02-03-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): … ist keine Komponente des Auftrags ….
- `invalid` (422): An der Station sind nur … von … aus diesem Auftrag.

### `vas.apply_defaults`

Fügt einem Auftrag die Mehrwertdienste hinzu, die sein Kunde immer verlangt (Einstellung vas.order_defaults).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `vas.apply_defaults` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/vas.apply_defaults
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Auftrag nicht gefunden.
- `not_found` (404): VAS-Aufgabe nicht gefunden.

### `vas.instruction_add`

Fügt einem Auftrag oder einer seiner Positionen einen Mehrwertdienst hinzu (etikettieren, neu etikettieren, als Geschenk verpacken, leichte Montage). Sperrt das Packen, bis er erledigt ist.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `vas.instruction_add` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `orderId` | Text (Format uuid) | ja |
| `lineNo` | Ganzzahl (> 0) | nein |
| `kind` | eines von: `label`, `relabel`, `gift_wrap`, `light_assembly`, `recondition`, `other` | ja |
| `instructions` | Text (3 bis 500 Zeichen) | ja |
| `qty` | Zahl (> 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/vas.instruction_add
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "kind": "label",
    "instructions": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Auftrag nicht gefunden.
- `conflict` (409): Der Auftrag … ist schon …: Es können keine VAS mehr hinzugefügt werden.
- `not_found` (404): Position … des Auftrags … nicht gefunden.
- `invalid` (422): Position … umfasst … Stück.

### `vas.task_cancel`

Bricht eine VAS-Aufgabe ab (zum Beispiel, wenn der Kunde sie nicht mehr will). Eine Aufbereitung wird nicht abgebrochen: Sie wird mit ihrem Ergebnis beendet.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `vas.task_cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `reason` | Text (3 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/vas.task_cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die VAS-Aufgabe ist schon abgeschlossen.
- `conflict` (409): Eine Aufbereitung wird nicht storniert: Schließ sie als restock oder scrap ab, damit das Stück nicht ohne Zuständigkeit gesperrt bleibt.

### `vas.task_complete`

Erfasst das Erledigte einer VAS-Aufgabe. In einem Auftrag darf VAS nur auf bereits Kommissioniertes angewendet werden. Beim Aufbereiten gib an, ob es verwendbar ist (restock) oder nicht (scrap).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `vas.task_complete` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `qty` | Zahl (> 0) | nein |
| `note` | Text (bis zu 300 Zeichen) | nein |
| `outcome` | eines von: `restock`, `scrap` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/vas.task_complete
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die VAS-Aufgabe ist schon abgeschlossen.
- `invalid` (422): In dieser VAS-Aufgabe fehlen nur noch ….
- `conflict` (409): Für diese Leistung sind nur … Stücke kommissioniert: Schließ die Kommissionierung vor dem VAS ab.
- `invalid` (422): Gib an, wie das Stück ist: restock (in Ordnung) oder scrap (unbrauchbar).

### `vas.task_start`

Du übernimmst eine VAS-Aufgabe: Sie wird dir zugewiesen und ist in Bearbeitung.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `vas.task_start` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/vas.task_start
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die VAS-Aufgabe ist schon abgeschlossen.
- `conflict` (409): Diese VAS-Aufgabe hat eine andere Person.

## Abfragen (nur Lesezugriff)

### `view.kit_boms`

Geltende Stücklisten der Sets.

Nur Lesezugriff. Berechtigung: `view.kit_boms`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.kit_boms
Content-Type: application/json

{
  "input": {}
}
```

### `view.vas_tasks`

Aufgaben für Mehrwertdienste (VAS) mit Auftrag und Fortschritt.

Nur Lesezugriff. Berechtigung: `view.vas_tasks`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | eines von: `active`, `open`, `in_progress`, `done`, `cancelled` | nein | `"active"` |
| `orderId` | Text (Format uuid) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.vas_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.work_order`

Details eines Montageauftrags: benötigte, an der Station liegende, verbrauchte und zurückgegebene Komponenten.

Nur Lesezugriff. Berechtigung: `view.work_order`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `workOrderId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.work_order
Content-Type: application/json

{
  "input": {
    "workOrderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Arbeitsauftrag nicht gefunden.

### `view.work_orders`

Montage- und Demontageaufträge für Sets mit Fortschritt.

Nur Lesezugriff. Berechtigung: `view.work_orders`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `status` | eines von: `active`, `open`, `in_progress`, `done`, `cancelled` | nein | `"active"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.work_orders
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
