# Aufgaben in der Lagerhalle

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/tasks.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 5 · Abfragen: 2

## Befehle

### `task.assign`

Teilt eine Aufgabe einer Person zu.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `task.assign` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `username` | Text | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/task.assign
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "username": "operador1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Aufgabe ist schon abgeschlossen.
- `not_found` (404): Benutzer „…“ nicht gefunden.

### `task.cancel`

Bricht eine offene Aufgabe ab (bewegt keinen Bestand).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `task.cancel` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/task.cancel
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Aufgabe ist schon abgeschlossen.

### `task.claim`

Du übernimmst eine Aufgabe: Sie wird dir zugewiesen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `task.claim` | nein | nein | nein | core → plugin |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/task.claim
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `task.next`

Gibt dir deine nächste Aufgabe: die, die du schon hast, oder die nächste freie nach Priorität und Wegreihenfolge, gleich dir zugewiesen. Zwei Personen bekommen nie dieselbe (für viele Mitarbeiter gleichzeitig).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `task.claim` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | ja |
| `kind` | eines von: `putaway`, `pick`, `count`, `replenish`, `move` | nein |
| `workZone` | Text (bis zu 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/task.next
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `task.release`

Du gibst eine Aufgabe ab, damit jemand anderes sie übernimmt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `task.release` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `taskId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/task.release
Content-Type: application/json

{
  "input": {
    "taskId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.my_tasks`

Aufgaben, die dir zugewiesen sind oder die du übernehmen kannst, in Wegreihenfolge.

Nur Lesezugriff. Berechtigung: `view.my_tasks`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | ja |
| `kind` | eines von: `putaway`, `pick`, `count`, `replenish`, `move` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.my_tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.tasks`

Aufgaben eines Lagers.

Nur Lesezugriff. Berechtigung: `view.tasks`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `warehouseCode` | Text | ja |  |
| `kind` | eines von: `putaway`, `pick`, `count`, `replenish`, `move` | nein |  |
| `status` | eines von: `open`, `assigned`, `in_progress`, `done`, `cancelled`, `active` | nein | `"active"` |
| `groupId` | Text (Format uuid) | nein |  |
| `limit` | Ganzzahl (≤ 2000) | nein | `300` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.tasks
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```
