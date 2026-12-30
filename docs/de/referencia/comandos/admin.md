# Administration: Felder, Rollen und Berichte

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/admin.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 5 · Abfragen: 5

## Befehle

### `custom_field.archive`

Archiviert ein eigenes Feld: Es wird nicht mehr abgefragt und nicht mehr angezeigt. Seine Werte bleiben erhalten und kommen zurück, wenn es neu definiert wird.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `custom_field.archive` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `entity` | eines von: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | ja |
| `code` | Text (Muster `^[a-z][a-z0-9_]{0,39}$`) | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/custom_field.archive
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kein aktives Feld „…“ von … gefunden.

### `custom_field.define`

Legt ein eigenes Feld einer Entität an oder ändert es (Artikel, Lagerplatz, Auftrag …): Typ, ob es Pflicht ist, und erlaubte Werte.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `custom_field.define` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `entity` | eines von: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | ja |  |
| `code` | Text (Muster `^[a-z][a-z0-9_]{0,39}$`) | ja |  |
| `label` | Text (1 bis 80 Zeichen) | ja |  |
| `dataType` | eines von: `text`, `number`, `date`, `list`, `boolean` | ja |  |
| `required` | ja/nein | nein | `false` |
| `options` | Liste von Text (1 bis 80 Zeichen) (maximal 200) | nein | `[]` |
| `minValue` | Zahl | nein |  |
| `maxValue` | Zahl | nein |  |
| `maxLength` | Ganzzahl (≥ 1, ≤ 2000) | nein |  |
| `help` | Text (bis zu 300 Zeichen) | nein |  |
| `sortOrder` | Ganzzahl | nein | `0` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/custom_field.define
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "label": "texto",
    "dataType": "text"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein Feld vom Typ Liste braucht seine zulässigen Werte (options).
- `invalid` (422): Nur Felder vom Typ Liste haben zulässige Werte.
- `invalid` (422): In der Liste gibt es doppelte Werte.
- `invalid` (422): Das Minimum darf nicht größer als das Maximum sein.
- `conflict` (409): Das Feld … hat schon … Werte vom Typ …: Es lässt sich nicht auf … ändern. Lege ein neues Feld an und archiviere dieses.
- `conflict` (409): Es gibt … Datensätze mit …: Ändere sie, bevor du diese Werte aus der Liste entfernst.

### `custom_field.set_values`

Erfasst oder korrigiert eigene Felder eines bestehenden Datensatzes (zum Beispiel einer LPN oder einer Auftragsposition). Ein leerer Wert entfernt es, außer es ist Pflicht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `custom_field.set_values` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `entity` | eines von: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | ja |
| `ref` | Objekt | ja |
| `ref.entityId` | Text (Format uuid) | nein |
| `ref.sku` | Text | nein |
| `ref.ownerCode` | Text | nein |
| `ref.warehouseCode` | Text | nein |
| `ref.code` | Text | nein |
| `ref.kind` | eines von: `supplier`, `customer`, `carrier` | nein |
| `ref.orderNumber` | Text | nein |
| `ref.lineNo` | Ganzzahl (> 0) | nein |
| `ref.asnNumber` | Text | nein |
| `ref.receiptNumber` | Text | nein |
| `values` | Objekt | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/custom_field.set_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {},
    "values": {}
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Du hast keinen Wert geschickt.

### `role.archive`

Archiviert eine Rolle, die niemand mehr nutzt. Nicht möglich, solange sie noch Benutzer hat.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `role.upsert` | nein | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/role.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Rolle „…“ nicht gefunden.
- `conflict` (409): Die Rolle ist schon archiviert.
- `forbidden` (403): Nur eine Administratorin oder ein Administrator kann eine Administrationsrolle archivieren.
- `conflict` (409): Diese Rolle haben noch: …. Ändere zuerst ihre Rolle.

### `role.copy`

Legt eine neue Rolle an, indem die Berechtigungen einer anderen kopiert werden, um sie danach anzupassen (zum Beispiel „Schichtleitung Nachtschicht“).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `role.upsert` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `fromCode` | Text | ja |
| `code` | Text (Muster `^[a-z0-9_-]+$`) | ja |
| `name` | Text (1 bis 80 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/role.copy
Content-Type: application/json

{
  "input": {
    "fromCode": "CODIGO-1",
    "code": "codigo-1",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Rolle „…“ nicht gefunden.
- `conflict` (409): Eine Rolle mit dem Code … gibt es schon.

## Abfragen (nur Lesezugriff)

### `view.custom_field_check`

Testet einen Wert gegen die Definition eines Feldes, ohne etwas zu speichern (für die Seite und die Migrationsvorlage).

Nur Lesezugriff. Berechtigung: `view.custom_fields`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `entity` | eines von: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | ja |
| `code` | Text (Muster `^[a-z][a-z0-9_]{0,39}$`) | ja |
| `value` | beliebig | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.custom_field_check
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "code": "a",
    "value": null
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Feld „…“ nicht gefunden.

### `view.custom_fields`

Definierte eigene Felder pro Entität, mit der Anzahl der Datensätze, die einen Wert haben.

Nur Lesezugriff. Berechtigung: `view.custom_fields`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `entity` | eines von: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | nein |  |
| `includeArchived` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.custom_fields
Content-Type: application/json

{
  "input": {}
}
```

### `view.custom_values`

Werte der eigenen Felder eines Datensatzes.

Nur Lesezugriff. Berechtigung: `view.custom_fields`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `entity` | eines von: `item`, `location`, `owner`, `partner`, `order`, `order_line`, `asn`, `receipt`, `lpn` | ja |
| `ref` | Objekt | ja |
| `ref.entityId` | Text (Format uuid) | nein |
| `ref.sku` | Text | nein |
| `ref.ownerCode` | Text | nein |
| `ref.warehouseCode` | Text | nein |
| `ref.code` | Text | nein |
| `ref.kind` | eines von: `supplier`, `customer`, `carrier` | nein |
| `ref.orderNumber` | Text | nein |
| `ref.lineNo` | Ganzzahl (> 0) | nein |
| `ref.asnNumber` | Text | nein |
| `ref.receiptNumber` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.custom_values
Content-Type: application/json

{
  "input": {
    "entity": "item",
    "ref": {}
  }
}
```

### `view.permission_catalog`

Alle Berechtigungen (Befehle und Abfragen), nach Prozess gruppiert, mit Beschreibung, um Rollen zusammenzustellen.

Nur Lesezugriff. Berechtigung: `view.roles`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.permission_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.role_users`

Benutzer mit einer bestimmten Rolle.

Nur Lesezugriff. Berechtigung: `view.roles`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.role_users
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```
