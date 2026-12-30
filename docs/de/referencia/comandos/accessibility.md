# Barrierefreiheit

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/accessibility.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 1 · Abfragen: 1

## Befehle

### `me.set_accessibility`

Speichert deine Barrierefreiheits-Einstellungen (Kontrast, Schrift, Ton, Vibration, Sprachausgabe und Sitzungshinweis). Ändert nur, wie deine Seite aussieht und klingt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.set_accessibility` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `prefs` | Objekt | ja |  |
| `prefs.contrast` | eines von: `normal`, `alto`, `alto-oscuro` | nein |  |
| `prefs.textScale` | Zahl (≥ 1, ≤ 2) | nein |  |
| `prefs.reduceMotion` | ja/nein | nein |  |
| `prefs.sound` | ja/nein | nein |  |
| `prefs.soundVolume` | Zahl (≥ 0.1, ≤ 1) | nein |  |
| `prefs.vibration` | ja/nein | nein |  |
| `prefs.voice` | ja/nein | nein |  |
| `prefs.voiceConfirm` | ja/nein | nein |  |
| `prefs.voiceRate` | Zahl (≥ 0.5, ≤ 2) | nein |  |
| `prefs.sessionWarningMinutes` | Ganzzahl (≥ 1, ≤ 120) | nein |  |
| `replace` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/me.set_accessibility
Content-Type: application/json

{
  "input": {
    "prefs": {}
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Nur für Personen.

## Abfragen (nur Lesezugriff)

### `view.my_accessibility`

Deine Einstellungen zur Barrierefreiheit und die Sitzungszeiten deiner Organisation.

Nur Lesezugriff. Berechtigung: `me.view`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.my_accessibility
Content-Type: application/json

{
  "input": {}
}
```
