# flows

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/flows.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 5 · Abfragen: 5

## Befehle

### `flow.publish`

Veröffentlicht eine Version eines Handscanner-Ablaufs: Ab dann nutzt der Handscanner sie in diesem Lager (oder in der ganzen Organisation), und ihre Dokumentation wird neu erzeugt. Gibt es Hinweise, müssen sie bestätigt werden. Kann eine Freigabe verlangen (Einstellung flows.publish_requires_approval).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `flow.publish` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |  |
| `version` | Ganzzahl (≥ 1) oder genau "ultima" | ja |  |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `aceptoAvisos` | ja/nein | nein | `false` |
| `nota` | Text (bis zu 500 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/flow.publish
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "version": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … des Ablaufs … nicht gefunden.
- `conflict` (409): Version … ist schon veröffentlicht.

### `flow.rehearse`

Probelauf eines Ablaufs: geht ihn mit Testdaten wie der Handscanner durch und testet den Zielbefehl, ohne etwas zu speichern (dryRun). Sagt, welche Seiten erscheinen würden und was der Server antworten würde.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `flow.validate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |  |
| `definicion` | beliebig | ja |  |
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |  |
| `valores` | Objekt | nein | `{}` |
| `taskId` | Text (Format uuid) | nein |  |
| `setupId` | Text (Format uuid) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/flow.rehearse
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null,
    "warehouseCode": "CEDIS"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Testaufgabe nicht gefunden.

### `flow.rollback`

Setzt einen Handscanner-Ablauf zurück: veröffentlicht eine frühere Version erneut (als neue Version) oder zieht ohne Version die veröffentlichte zurück, und der Handscanner kehrt zum Ablauf ab Werk (oder dem der Organisation) zurück. Kann eine Freigabe verlangen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `flow.publish` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `toVersion` | Ganzzahl (≥ 1) | nein |
| `motivo` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/flow.rollback
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "motivo": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … des Ablaufs … nicht gefunden.

### `flow.save_draft`

Speichert einen Ablauf des Handscanners als Entwurf (neue Version). Mit Fehlern wird nicht gespeichert; Hinweise werden notiert, um sie beim Veröffentlichen zu prüfen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `flow.edit` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |
| `definicion` | beliebig | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `baseVersion` | Ganzzahl (≥ 0) | nein |
| `nota` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/flow.save_draft
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

### `flow.validate`

Prüft einen Handscanner-Ablauf vor dem Speichern: Felder des Befehls, nicht erreichbare Schritte, Typen, physische Scans, Schrittzahl, Regeln und Konflikte. Gibt die Probleme und das Diagramm zurück. Speichert nichts.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `flow.validate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |
| `definicion` | beliebig | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `baseVersion` | Ganzzahl (≥ 0) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/flow.validate
Content-Type: application/json

{
  "input": {
    "flowId": "texto",
    "definicion": null
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.flow_catalog`

Was der Ablauf-Designer nutzen kann: Befehle, die sich vom Handscanner aus aufrufen lassen, mit ihren Feldern, Standardabläufe als Ausgangspunkt und eigene Regeln mit ihrem Andockpunkt.

Nur Lesezugriff. Berechtigung: `view.flows`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.flow_catalog
Content-Type: application/json

{
  "input": {}
}
```

### `view.flow_doc`

Dokumentation des Ablaufs, der heute auf dem Handscanner läuft (Organisation oder Lager): Seiten, Notizen und Mermaid-Diagramm, mit derselben Engine erzeugt.

Nur Lesezugriff. Berechtigung: `view.flows`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.flow_doc
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Ablauf … nicht gefunden.

### `view.flow_versions`

Versionsverlauf eines Ablaufs des Handscanners auf einer Ebene (Organisation oder Lager): Status, wer und wann, Notiz und Hinweise.

Nur Lesezugriff. Berechtigung: `view.flows`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `flowId` | Text (2 bis 60 Zeichen) | ja |
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.flow_versions
Content-Type: application/json

{
  "input": {
    "flowId": "texto"
  }
}
```

### `view.flows`

Abläufe des Handscanners für den Designer: woher jeder stammt (Standard, Organisation oder Lager), seine veröffentlichte Version, ob es einen neueren Entwurf gibt, und seine bearbeitbare Definition.

Nur Lesezugriff. Berechtigung: `view.flows`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.flows
Content-Type: application/json

{
  "input": {}
}
```

### `view.rf_flows`

Für dich verfügbare RF-Seiten: das veröffentlichte Design deines Lagers oder der Organisation und, falls keins da ist, das ab Werk mit seiner Variante aus „Anpassen“.

Nur Lesezugriff. Berechtigung: `me.view`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.rf_flows
Content-Type: application/json

{
  "input": {}
}
```
