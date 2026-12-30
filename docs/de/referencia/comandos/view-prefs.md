# Eigene Ansichten

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/view-prefs.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 2 · Abfragen: 1

## Befehle

### `view_pref.archive`

Archiviert eine gespeicherte Ansicht (erscheint nicht mehr; wird nicht gelöscht). Die einer Rolle archiviert nur die Administration.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.view_pref` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/view_pref.archive
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Ansicht nicht gefunden.

### `view_pref.save`

Speichert (oder aktualisiert) eine Tabellenansicht: sichtbare Spalten und ihre Reihenfolge, Filter, Suche und Sortierung, mit Namen. Mit roleCode wird sie für eine Rolle gespeichert (nur Administration); mit isDefault wird sie diejenige, die beim Öffnen erscheint.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.view_pref` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `id` | Text (Format uuid) | nein |  |
| `viewKey` | Text (Muster `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | ja |  |
| `name` | Text (1 bis 60 Zeichen) | ja |  |
| `config` | Objekt | ja |  |
| `config.order` | Liste von Text (Muster `^[\p{L}\p{N}_ .-]{1,64}$`) (maximal 80) | nein | `[]` |
| `config.hidden` | Liste von Text (Muster `^[\p{L}\p{N}_ .-]{1,64}$`) (maximal 80) | nein | `[]` |
| `config.filters` | Objekt | nein | `{}` |
| `config.search` | Text (bis zu 100 Zeichen) | nein | `""` |
| `config.sort` | Objekt oder leer (null) | nein | `null` |
| `isDefault` | ja/nein | nein | `false` |
| `roleCode` | Text (1 bis 40 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/view_pref.save
Content-Type: application/json

{
  "input": {
    "viewKey": "texto",
    "name": "Nombre de ejemplo",
    "config": {}
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Nur die Administration legt Ansichten pro Rolle fest.
- `not_found` (404): Rolle „…“ nicht gefunden.
- `not_found` (404): Ansicht nicht gefunden.
- `invalid` (422): Eine Ansicht lässt sich nicht auf eine andere Tabelle übertragen: Speichere sie als neue.
- `invalid` (422): Diese Ansicht ist persönlich: Speichere sie als neue Ansicht für die Rolle.
- `conflict` (409): In dieser Tabelle gibt es schon eine Ansicht „…“. Nimm einen anderen Namen oder ändere die vorhandene.
- `invalid` (422): Höchstens … Ansichten pro Tabelle. Archiviere eine, die du nicht mehr nutzt.

## Abfragen (nur Lesezugriff)

### `view.view_prefs`

Deine gespeicherten Ansichten der Tabellen der App (Spalten, Filter, Sortierung) und die deiner Rollen, mit der Angabe, welche in jeder Tabelle standardmäßig geöffnet wird.

Nur Lesezugriff. Berechtigung: `me.view`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `viewKey` | Text (Muster `^[a-z0-9][a-z0-9_.:-]{0,79}$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.view_prefs
Content-Type: application/json

{
  "input": {}
}
```
