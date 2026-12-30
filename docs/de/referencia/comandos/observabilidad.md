# observabilidad

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/observabilidad.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 1 · Abfragen: 2

## Befehle

### `error.resolve`

Markiert eine Fehlergruppe mit einer Notiz als gelöst. Tritt der Fehler wieder auf, öffnet sich die Gruppe von selbst wieder.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `support.resolve` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `fingerprint` | Text (Muster `^[0-9a-f]{8,64}$`) | ja |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/error.resolve
Content-Type: application/json

{
  "input": {
    "fingerprint": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Diese Fehlergruppe wurde nicht gefunden.
- `invalid` (422): Diese Gruppe war schon gelöst.

## Abfragen (nur Lesezugriff)

### `view.errors`

Neueste Fehler, gruppiert nach Fingerabdruck (gleicher Fehler, gleiche Stelle): wie oft, erstes und letztes Mal, Beispiel-Fehlercode, Befehl oder Seite, Benutzer und Meldung.

Nur Lesezugriff. Berechtigung: `support.view`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `level` | eines von: `error`, `aviso`, `todos` | nein | `"error"` |
| `source` | eines von: `servidor`, `worker`, `web`, `pistola`, `gateway` | nein |  |
| `includeResolved` | ja/nein | nein | `false` |
| `search` | Text (bis zu 100 Zeichen) | nein |  |
| `sinceHours` | Ganzzahl (≥ 1, ≤ 2160) | nein | `168` |
| `limit` | Ganzzahl (≥ 1, ≤ 500) | nein | `100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.errors
Content-Type: application/json

{
  "input": {}
}
```

### `view.trace`

Alles zu einem Fehlercode: Befehle, Ausfälle, Ereignisse, Jobs und Fehler sowie die gemessenen Schritte mit ihrer Dauer. Akzeptiert den vollständigen Code oder seine ersten 8 Zeichen.

Nur Lesezugriff. Berechtigung: `support.view`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `traceId` | Text (Muster `^[0-9a-f]{8,32}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.trace
Content-Type: application/json

{
  "input": {
    "traceId": "texto"
  }
}
```
