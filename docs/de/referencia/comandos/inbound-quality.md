# Qualität im Wareneingang

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/inbound-quality.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 2 · Abfragen: 1

## Befehle

### `receipt.inspection_decide`

Prüfentscheid der Qualität über Gesperrtes: freigegeben, abgelehnt oder teilweise. Abgelehntes geht auf beschädigt oder in die Rücksendung an den Lieferanten.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.inspection_decide` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `inspectionId` | Text (Format uuid) | nein |
| `inspectionNumber` | Text (bis zu 32 Zeichen) | nein |
| `result` | eines von: `approved`, `rejected`, `partial` | ja |
| `acceptedQty` | Zahl (≥ 0) | nein |
| `rejectedQty` | Zahl (≥ 0) | nein |
| `disposition` | eines von: `damaged`, `return_to_vendor` | nein |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/receipt.inspection_decide
Content-Type: application/json

{
  "input": {
    "result": "approved"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Prüfung … hat schon einen Prüfentscheid (…).
- `invalid` (422): Bei einem teilweisen Prüfentscheid müssen freigegeben + abgelehnt … ergeben, und keins darf null sein.
- `invalid` (422): Gib an, was mit dem Abgelehnten passiert: beschädigt oder an den Lieferanten zurück.
- `invalid` (422): Erkläre den Grund der Ablehnung in der Notiz.

### `receipt.return_to_vendor`

Bringt das von der Qualität Abgelehnte aus dem Lager, um es an den Lieferanten zurückzuschicken.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `receipt.return_to_vendor` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `inspectionId` | Text (Format uuid) | nein |
| `inspectionNumber` | Text (bis zu 32 Zeichen) | nein |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/receipt.return_to_vendor
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Prüfung … hat nichts, was an den Lieferanten zurückgeht.
- `conflict` (409): Das Abgelehnte wurde schon zurückgesendet.

## Abfragen (nur Lesezugriff)

### `view.inspections`

Qualitätsprüfungen im Wareneingang.

Nur Lesezugriff. Berechtigung: `view.inspections`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text | ja |  |
| `status` | eines von: `pending`, `approved`, `rejected`, `partial`, `cancelled`, `all` | nein | `"pending"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.inspections
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
