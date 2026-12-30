# Eigene Regeln

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/rules.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 6 · Abfragen: 4

## Befehle

### `rule.create`

Legt eine eigene Regel an (bleibt als Entwurf). Sie hat Bedingungen und Aktionen aus einem geschlossenen Katalog; geprüft wird beim Speichern.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rule.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | ja |  |
| `name` | Text (1 bis 120 Zeichen) | ja |  |
| `description` | Text (bis zu 1000 Zeichen) | nein |  |
| `hook` | eines von: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | ja |  |
| `priority` | Ganzzahl (≥ 1, ≤ 9999) | nein | `100` |
| `onError` | eines von: `ignore`, `block` | nein | `"ignore"` |
| `scope` | Objekt | nein |  |
| `scope.kind` | eines von: `org`, `warehouse`, `owner`, `zone` | ja |  |
| `scope.code` | Text (1 bis 64 Zeichen) | nein |  |
| `scope.warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `definition` | beliebig | ja |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rule.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "hook": "location.validate",
    "definition": null
  }
}
```

### `rule.create_from_template`

Legt eine eigene Regel aus einer Vorlage an (zum Beispiel „keine Chemikalien über Lebensmitteln“). Bleibt als Entwurf, um sie zu prüfen und zu simulieren.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rule.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `template` | Text (1 bis 60 Zeichen) | ja |
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | ja |
| `name` | Text (1 bis 120 Zeichen) | nein |
| `params` | Objekt | nein |
| `scope` | Objekt | nein |
| `scope.kind` | eines von: `org`, `warehouse`, `owner`, `zone` | ja |
| `scope.code` | Text (1 bis 64 Zeichen) | nein |
| `scope.warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `priority` | Ganzzahl (≥ 1, ≤ 9999) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rule.create_from_template
Content-Type: application/json

{
  "input": {
    "template": "texto",
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Vorlage „…“ nicht gefunden.

### `rule.revert`

Setzt eine Regel in einem Schritt auf eine frühere Version zurück. Löscht nichts: speichert eine neue Version, die der gewählten entspricht.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rule.revert` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | ja |
| `version` | Ganzzahl (≥ 1) | ja |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rule.revert
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … der Regel … nicht gefunden.

### `rule.set_status`

Ändert den Status einer Regel: im Test (meldet nur, was sie tun würde), aktiv, pausiert, archiviert oder zurück zum Entwurf. Eine blockierende Regel zu aktivieren kann die Freigabe einer anderen Person brauchen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rule.set_status` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | ja |
| `status` | eines von: `draft`, `testing`, `active`, `paused`, `archived` | ja |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rule.set_status
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "status": "draft"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Eine Regel im Status „…“ kann nicht zu „…“ wechseln.

### `rule.simulate`

Testet eine Regel, ohne sie zu aktivieren: mit einem von Hand geschriebenen Fall und/oder mit echten Daten (letzte Bewegungen, Befehle, Wareneingänge, offene Aufträge oder offene Aufgaben). Zeigt, wen sie treffen würde und was sich ändern würde. Macht am Ende alles rückgängig; ändert nichts.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rule.simulate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | nein |  |
| `version` | Ganzzahl (≥ 1) | nein |  |
| `hook` | eines von: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | nein |  |
| `definition` | beliebig | nein |  |
| `scope` | Objekt | nein |  |
| `scope.kind` | eines von: `org`, `warehouse`, `owner`, `zone` | ja |  |
| `scope.code` | Text (1 bis 64 Zeichen) | nein |  |
| `scope.warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `case` | Objekt | nein |  |
| `sample` | Objekt | nein |  |
| `sample.source` | eines von: `movements`, `commands`, `receipts`, `open_orders`, `tasks` | nein |  |
| `sample.limit` | Ganzzahl (≥ 1, ≤ 500) | nein | `100` |
| `sample.warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rule.simulate
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib einen von Hand geschriebenen Fall, eine Stichprobe echter Daten oder beides an.
- `invalid` (422): Gib das Lager der Stichprobe an (deine Reichweite ist eingeschränkt).
- `invalid` (422): Der Fall verwendet das Feld „…“, das es nicht gibt.

### `rule.update`

Ändert eine eigene Regel. Jede Änderung speichert eine neue Version; die vorige bleibt, um zu ihr zurückzukehren. Ist die Regel aktiv und blockiert, kann sie eine Freigabe verlangen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `rule.update` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | ja |
| `name` | Text (1 bis 120 Zeichen) | nein |
| `description` | Text (bis zu 1000 Zeichen) | nein |
| `priority` | Ganzzahl (≥ 1, ≤ 9999) | nein |
| `onError` | eines von: `ignore`, `block` | nein |
| `scope` | Objekt | nein |
| `scope.kind` | eines von: `org`, `warehouse`, `owner`, `zone` | ja |
| `scope.code` | Text (1 bis 64 Zeichen) | nein |
| `scope.warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `definition` | beliebig | nein |
| `note` | Text (bis zu 300 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/rule.update
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `conflict` (409): Die Regel ist archiviert: Setze sie zurück auf Entwurf, um sie zu ändern.

## Abfragen (nur Lesezugriff)

### `view.rule`

Details einer eigenen Regel: geltende Definition, Versionen und was sie zuletzt getan hat.

Nur Lesezugriff. Berechtigung: `view.rule`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rule
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Regel „…“ nicht gefunden.

### `view.rule_catalog`

Katalog der Regelsprache: Andockpunkte, Felder mit ihren Operatoren, Aktionen und Vorlagen. Der geführte Editor nutzt ihn.

Nur Lesezugriff. Berechtigung: `view.rule_catalog`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rule_catalog
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Diese Aufgabe ist der Rolle … vorbehalten (eigene Regel).

### `view.rule_events`

Protokoll der eigenen Regeln: Hinweise, Blockaden, was eine Regel im Test getan hätte, Fehler bei der Auswertung und erfasste Angaben.

Nur Lesezugriff. Berechtigung: `view.rule_events`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (2 bis 60 Zeichen, Muster `^[A-Za-z0-9_.-]+$`) | nein |  |
| `outcome` | Text (bis zu 40 Zeichen) | nein |  |
| `limit` | Ganzzahl (≥ 1, ≤ 500) | nein | `100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rule_events
Content-Type: application/json

{
  "input": {}
}
```

### `view.rules`

Eigene Regeln mit Status, Version, Geltungsbereich und was sie in den letzten 7 Tagen getan haben. Enthält die in Code geschriebenen Regeln (nur Lesezugriff).

Nur Lesezugriff. Berechtigung: `view.rules`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `status` | eines von: `draft`, `testing`, `active`, `paused`, `archived` | nein |
| `hook` | eines von: `location.validate`, `putaway.suggest`, `allocation.order`, `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate`, `task.assign` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rules
Content-Type: application/json

{
  "input": {}
}
```
