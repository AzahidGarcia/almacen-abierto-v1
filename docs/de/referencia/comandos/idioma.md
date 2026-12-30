# idioma

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/idioma.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 2 · Abfragen: 0

## Befehle

### `me.set_language`

Speichert deine Sprache in deinem Konto: Sie begleitet dich auf jedes Gerät, Web oder Handscanner. null = die der Plattform verwenden. Nicht möglich, wenn die Administration sie für dich festgelegt hat.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.set_language` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `idioma` | eines von: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` oder leer (null) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/me.set_language
Content-Type: application/json

{
  "input": {
    "idioma": "es-MX"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Nur für Personen.
- `forbidden` (403): Die Administration hat deine Sprache festgelegt: Bitte sie, sie zu ändern.

### `user.set_language`

Legt die Sprache einer Person fest (null = der Plattform folgen). Mit bloquear = true kann sie sie nicht mehr ändern.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.set_language` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `username` | Text (mindestens 1 Zeichen) | ja |  |
| `idioma` | eines von: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` oder leer (null) | ja |  |
| `bloquear` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.set_language
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "idioma": "es-MX"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Benutzer „…“ nicht gefunden.
