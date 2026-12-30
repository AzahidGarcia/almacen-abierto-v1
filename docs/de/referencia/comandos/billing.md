# 3PL-Abrechnung

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/billing.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 2 · Abfragen: 1

## Befehle

### `billing.rate_set`

Legt einen Tarif für einen 3PL-Kunden ab einem Datum fest. Frühere Tarife ändern schon Abgerechnetes nicht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `billing.rate_set` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `ownerCode` | Text (1 bis 64 Zeichen) | ja |  |
| `event` | eines von: `receive_unit`, `putaway_unit`, `pick_unit`, `ship_order`, `pack_container`, `storage_unit_day`, `return_unit`, `receive_pallet`, `receive_case`, `pick_line`, `vas_task`, `vas_unit`, `kit_unit`, `rma_received`, `rtv_order`, `disposal_unit` | ja |  |
| `rate` | Zahl (≥ 0) | ja |  |
| `currency` | Text (Muster `^[A-Z]{3}$`) | nein | `"MXN"` |
| `validFrom` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/billing.rate_set
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "event": "receive_unit",
    "rate": 1
  }
}
```

### `billing.run`

Berechnet die Gebühren eines Zeitraums für einen Kunden. Kann mehrmals laufen: Schon Abgerechnetes wird nicht wiederholt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `billing.run` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `ownerCode` | Text (1 bis 64 Zeichen) | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `from` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |
| `to` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/billing.run
Content-Type: application/json

{
  "input": {
    "ownerCode": "PROPIO",
    "warehouseCode": "CEDIS",
    "from": "texto",
    "to": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Das Anfangsdatum liegt vor dem Enddatum.

## Abfragen (nur Lesezugriff)

### `view.billing`

Übersicht der Gebühren pro Kunde und Position in einem Zeitraum (zum Abrechnen oder Prüfen).

Nur Lesezugriff. Berechtigung: `billing.run`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |
| `from` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |
| `to` | Text (Muster `^\d{4}-\d{2}-\d{2}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.billing
Content-Type: application/json

{
  "input": {
    "from": "texto",
    "to": "texto"
  }
}
```
