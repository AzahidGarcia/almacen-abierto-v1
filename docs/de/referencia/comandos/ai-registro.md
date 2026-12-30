# ai-registro

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/ai-registro.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 2 · Abfragen: 2

## Befehle

### `chat.request_approval`

Macht aus einem Vorschlag des Assistenten eine Freigabeanfrage für eine andere Person (Produktion mit ai.prod_confirmation = „aprobacion“).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `ai.propose` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `proposalId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/chat.request_approval
Content-Type: application/json

{
  "input": {
    "proposalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Diesen Vorschlag habe ich nicht gefunden (oder er ist nicht deiner).
- `invalid` (422): Der Probelauf dieses Vorschlags ist fehlgeschlagen: Es kann keine Freigabe angefordert werden.
- `invalid` (422): Der Vorschlag ist abgelaufen (gilt 30 Minuten). Fordere ihn erneut an.
- `conflict` (409): Dieser Vorschlag wurde schon bestätigt.
- `invalid` (422): Den Befehl … gibt es nicht mehr.
- `forbidden` (403): Dir fehlt die Berechtigung „…“.
- `conflict` (409): Für diesen Vorschlag gibt es schon einen offenen Antrag.

### `me.set_ai_provider`

Wähle deinen KI-Anbieter und dein Modell für den Assistenten (nur wenn deine Organisation es erlaubt). Leer = das der Organisation.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.set_ai_provider` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `provider` | eines von: `anthropic`, `openai-compatible`, `simulado` oder leer (null) | nein | `null` |
| `model` | Text (1 bis 120 Zeichen) oder leer (null) | nein | `null` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/me.set_ai_provider
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Nur für Personen.
- `forbidden` (403): Deine Organisation erlaubt nicht, den KI-Anbieter pro Person zu wählen (ai.allow_user_choice).

## Abfragen (nur Lesezugriff)

### `view.ai_chat_log`

Protokoll des Assistenten: Fragen, genutzte Werkzeuge, Vorschläge, Bestätigungen, Ergebnisse und Blockaden (was der Server gestoppt hat). Ohne Audit-Berechtigung siehst du nur deins.

Nur Lesezugriff. Berechtigung: `view.ai_chat_log`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `sessionId` | Text (Format uuid) | nein |  |
| `username` | Text | nein |  |
| `kind` | eines von: `turno`, `propuesta`, `confirmacion`, `plan_escenarios`, `corrida_escenarios`, `bloqueo` | nein |  |
| `limit` | Ganzzahl (≥ 1, ≤ 500) | nein | `100` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.ai_chat_log
Content-Type: application/json

{
  "input": {}
}
```

### `view.my_command_failures`

Deine eigenen Befehle, die in den letzten 7 Tagen fehlgeschlagen sind (ohne Eingabe: Sie kann sensible Daten enthalten). Mit traceId nur die mit diesem Fehlercode.

Nur Lesezugriff. Berechtigung: `me.view`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `traceId` | Text (Muster `^[0-9a-f]{8,32}$`) | nein |  |
| `limit` | Ganzzahl (≥ 1, ≤ 50) | nein | `20` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.my_command_failures
Content-Type: application/json

{
  "input": {}
}
```
