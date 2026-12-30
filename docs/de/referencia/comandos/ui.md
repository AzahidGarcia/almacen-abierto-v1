# Seiten und RF-Handscanner

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/ui.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 0 · Abfragen: 3

## Abfragen (nur Lesezugriff)

### `view.rf_scan`

Was über den gerade gescannten Artikel am Handscanner bekannt ist: ob er Charge, MHD, Seriennummer, variables Gewicht oder Temperatur führt, und (mit receiptId) wie viel davon im ASN noch anzunehmen ist. So werden keine Schritte abgefragt, die nicht zutreffen.

Nur Lesezugriff. Berechtigung: `view.lookup`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | ja |
| `code` | Text (1 bis 120 Zeichen) | ja |
| `receiptId` | Text (Format uuid) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rf_scan
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "code": "CODIGO-1"
  }
}
```

### `view.rf_speed`

In deinem Lager geltende Tempo-Abkürzungen des RF-Handscanners (welche Schritte automatisch übersprungen werden).

Nur Lesezugriff. Berechtigung: `me.view`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rf_speed
Content-Type: application/json

{
  "input": {}
}
```

### `view.theme`

Aktuelles Design und, falls vorhanden, das Design-Paket (Variablen und CSS) in „paquete“.

Nur Lesezugriff. Berechtigung: `me.view`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.theme
Content-Type: application/json

{
  "input": {}
}
```
