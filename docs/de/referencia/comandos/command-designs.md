# command-designs

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/command-designs.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 7 · Abfragen: 3

## Befehle

### `command_text.publish`

Ändert die Bezeichnung, die Beschreibung oder die Hilfe, die die Leute in der App zu einem Befehl sehen (nur Text, ohne HTML oder Links). Der Name des Befehls und was er tut, ändern sich nicht. Jede Änderung ist eine neue Version.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `command_text.publish` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `command` | Text (3 bis 80 Zeichen) | ja |
| `texto` | beliebig | ja |
| `nota` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/command_text.publish
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "texto": null
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Befehl „…“ nicht gefunden.

### `command_text.rollback`

Setzt die Texte eines Befehls zurück: auf eine frühere Version oder, ohne Version, auf die Texte ab Werk.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `command_text.publish` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `command` | Text (3 bis 80 Zeichen) | ja |
| `toVersion` | Ganzzahl (≥ 1) | nein |
| `motivo` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/command_text.rollback
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "motivo": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … der Texte von … nicht gefunden.

### `macro.publish`

Veröffentlicht eine Version eines zusammengesetzten Befehls (Makro): Ab dann lässt er sich mit macro.run ausführen. Gibt es Hinweise, müssen sie bestätigt werden. Kann eine Freigabe verlangen (flows.publish_requires_approval).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `macro.publish` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (Muster `^[a-z][a-z0-9_]{2,40}$`) | ja |  |
| `version` | Ganzzahl (≥ 1) oder genau "ultima" | ja |  |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `aceptoAvisos` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/macro.publish
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … des Makros … nicht gefunden.
- `conflict` (409): Version … ist schon veröffentlicht.
- `invalid` (422): Prüf die Hinweise vor dem Veröffentlichen: …

### `macro.rollback`

Setzt einen zusammengesetzten Befehl (Makro) zurück: veröffentlicht eine frühere Version erneut oder zieht ihn ohne Version zurück (er lässt sich dann nicht mehr ausführen). Kann eine Freigabe verlangen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `macro.publish` | kann sie verlangen | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (Muster `^[a-z][a-z0-9_]{2,40}$`) | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `toVersion` | Ganzzahl (≥ 1) | nein |
| `motivo` | Text (5 bis 300 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/macro.rollback
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "motivo": "texto"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Version … des Makros … nicht gefunden.

### `macro.run`

Führt einen veröffentlichten zusammengesetzten Befehl (Makro) aus: ruft seine Schritte der Reihe nach in einer einzigen Transaktion auf (schlägt einer fehl, bleibt nichts halb fertig). Jeder Schritt prüft die Berechtigungen der ausführenden Person. Im Probelauf (dryRun) wird nichts gespeichert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `macro.run` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (Muster `^[a-z][a-z0-9_]{2,40}$`) | ja |  |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |  |
| `params` | Objekt | nein | `{}` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/macro.run
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kein veröffentlichtes Makro mit dem Code … gefunden.
- `invalid` (422): Die Angabe „…“ fehlt.
- `invalid` (422): „…“ muss … sein.
- `invalid` (422): Schritt … (…): …

### `macro.save_draft`

Speichert einen zusammengesetzten Befehl (Makro) als Entwurf in einer neuen Version. Mit Fehlern wird nicht gespeichert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `macro.edit` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (Muster `^[a-z][a-z0-9_]{2,40}$`) | ja |
| `definicion` | beliebig | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | nein |
| `nota` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/macro.save_draft
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

### `macro.validate`

Prüft einen zusammengesetzten Befehl (Makro), ohne ihn zu speichern: ob jeder Schritt ein vorhandener, verkettbarer Befehl ist, seine Pflichtangaben bekommt und die Typen passen. Zeigt, welche Berechtigungen braucht, wer es ausführt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `macro.edit` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (Muster `^[a-z][a-z0-9_]{2,40}$`) | ja |
| `definicion` | beliebig | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/macro.validate
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

## Abfragen (nur Lesezugriff)

### `view.command_texts`

Eigene Bezeichnungen, Beschreibungen und Hilfen der Befehle (die die Organisation über die Oberfläche geändert hat), mit ihrer Version.

Nur Lesezugriff. Berechtigung: `me.view`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.command_texts
Content-Type: application/json

{
  "input": {}
}
```

### `view.macro_versions`

Versionsverlauf eines zusammengesetzten Befehls (Makro).

Nur Lesezugriff. Berechtigung: `view.flows`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (3 bis 41 Zeichen) | ja |
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.macro_versions
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `view.macros`

Zusammengesetzte Befehle (Makros): veröffentlichte Version, letzter Entwurf, Definition, abgefragte Parameter und Berechtigungen, die die ausführende Person braucht.

Nur Lesezugriff. Berechtigung: `view.flows`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.macros
Content-Type: application/json

{
  "input": {}
}
```
