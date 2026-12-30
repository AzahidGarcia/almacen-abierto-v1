# processes

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/processes.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 4 · Abfragen: 2

## Befehle

### `process.publish`

Veröffentlicht eine Version eines Systemprozesses in einem Lager oder in der ganzen Organisation: Etappen und Auslöser mit echter Wirkung gelten ab dann, und seine Dokumentation wird neu erzeugt. Gibt es Hinweise, müssen sie bestätigt werden. Kann eine Freigabe verlangen (Einstellung flows.publish_requires_approval).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `process.publish` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `processId` | Text | ja |  |
| `version` | Ganzzahl (≥ 1) oder genau "ultima" | ja |  |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `aceptoAvisos` | ja/nein | nein | `false` |
| `nota` | Text (bis zu 500 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/process.publish
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "version": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … des Prozesses … nicht gefunden.
- `conflict` (409): Version … ist schon veröffentlicht.

### `process.rollback`

Setzt einen Systemprozess zurück: veröffentlicht eine frühere Version erneut (als neue Version) oder zieht ohne Version die veröffentlichte zurück, und der Prozess kehrt zum Standard ab Werk (oder dem der Organisation) zurück. Kann eine Freigabe verlangen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `process.publish` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `processId` | Text | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `toVersion` | Ganzzahl (≥ 1) | nein |
| `motivo` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/process.rollback
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "motivo": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … des Prozesses … nicht gefunden.

### `process.save_draft`

Speichert einen Systemprozess als Entwurf (neue Version). Mit Fehlern wird nicht gespeichert; Hinweise werden notiert, um sie beim Veröffentlichen zu prüfen. Ein Entwurf ändert nichts am Betrieb.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `process.edit` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `processId` | Text | ja |
| `definicion` | beliebig | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `baseVersion` | Ganzzahl (≥ 0) | nein |
| `nota` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/process.save_draft
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

### `process.validate`

Prüft einen Systemprozess (Wareneingang, Einlagerung, Inventur, Kommissionierung und Versand …) vor dem Speichern: Pflichtetappen, Reihenfolge, Befehle und Rollen, Bedingungen, Freigaben, Auslöser, Ereignisse ohne Abnehmer und Konflikte mit Einstellungen und eigenen Regeln. Gibt Probleme, Diagramm und das zurück, was echte Wirkung hat. Speichert nichts.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `process.validate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `processId` | Text | ja |
| `definicion` | beliebig | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `baseVersion` | Ganzzahl (≥ 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/process.validate
Content-Type: application/json

{
  "input": {
    "processId": "texto",
    "definicion": null
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.process_versions`

Versionsverlauf eines Systemprozesses auf einer Ebene (Organisation oder Lager): Status, wer und wann, Notiz und Hinweise.

Nur Lesezugriff. Berechtigung: `view.processes`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `processId` | Text (2 bis 60 Zeichen) | ja |
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.process_versions
Content-Type: application/json

{
  "input": {
    "processId": "texto"
  }
}
```

### `view.processes`

Systemprozesse für den Designer: woher jeder stammt (ab Werk, Organisation oder Lager), seine veröffentlichte Version, ob es einen neueren Entwurf gibt, seine bearbeitbare Definition, der Katalog ab Werk (was Pflicht ist, die Mindestreihenfolge und was echte Wirkung hat) und die Dokumentation mit Diagramm.

Nur Lesezugriff. Berechtigung: `view.processes`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.processes
Content-Type: application/json

{
  "input": {}
}
```
