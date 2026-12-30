# Integrationen, EDI und Webhooks

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/integrations.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 8 · Abfragen: 7

## Befehle

### `endpoint.archive`

Deaktiviert ein externes System: Seine Nachrichten werden nicht mehr angenommen.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `endpoint.archive` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (1 bis 64 Zeichen) | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/endpoint.archive
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Endpunkt „…“ nicht gefunden.
- `not_found` (404): Befehl „…“ nicht gefunden.
- `forbidden` (403): „…“ ist destruktiv und kann nicht von einer Integration ausgelöst werden.

### `endpoint.create`

Erfasst ein externes System (ERP, Shop, EDI-Partner), das Nachrichten schickt oder empfängt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `endpoint.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `code` | Text (1 bis 64 Zeichen) | ja |  |
| `name` | Text (1 bis 120 Zeichen) | ja |  |
| `secretEnv` | Text (Muster `^[A-Z][A-Z0-9_]{2,63}$`) | nein |  |
| `requireSignature` | ja/nein | nein | `true` |
| `apiKeyName` | Text | nein |  |
| `x12SenderId` | Text (bis zu 15 Zeichen) | nein |  |
| `x12ReceiverId` | Text (bis zu 15 Zeichen) | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/endpoint.create
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Wenn du eine Signatur verlangst, gib die Umgebungsvariable an, in der das Geheimnis liegt (secretEnv).
- `not_found` (404): API-Schlüssel „…“ nicht gefunden.

### `integration.reprocess`

Verarbeitet eine fehlgeschlagene Nachricht mit der gültigen Zuordnung neu (zum Beispiel nachdem die Zuordnung korrigiert oder der Artikel angelegt wurde).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `integration.reprocess` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `inboxId` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/integration.reprocess
Content-Type: application/json

{
  "input": {
    "inboxId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Nachricht nicht gefunden.
- `conflict` (409): Die Nachricht ist …; neu verarbeitet werden nur abgelehnte oder in Prüfung befindliche.

### `inventory.publish_snapshot`

Veröffentlicht den verfügbaren Bestand pro Artikel (Ereignis inventory.snapshot; in X12 als 846).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `inventory.publish_snapshot` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/inventory.publish_snapshot
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.install_x12_defaults`

Installiert fertige Zuordnungen für EDI 940 (Ausgangsauftrag) und 943 (Lieferavis).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `mapping.install_x12_defaults` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `endpointCode` | Text (1 bis 64 Zeichen) | ja |
| `warehouseCode` | Text (1 bis 64 Zeichen) | ja |
| `ownerCode` | Text (1 bis 64 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/mapping.install_x12_defaults
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "warehouseCode": "CEDIS"
  }
}
```

### `mapping.publish`

Veröffentlicht eine neue Version der Zuordnung eines Nachrichtentyps zu einem Befehl. Die früheren Versionen bleiben erhalten.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `mapping.publish` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `endpointCode` | Text (1 bis 64 Zeichen) | ja |  |
| `messageType` | Text (Muster `^[a-z0-9_.-]+@[0-9]+$`) | ja |  |
| `targetCommand` | Text (1 bis 64 Zeichen) | ja |  |
| `mapping` | Objekt | ja |  |
| `mapping.fields` | Objekt | nein | `{}` |
| `mapping.arrays` | Objekt | nein | `{}` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/mapping.publish
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "targetCommand": "texto",
    "mapping": {}
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Endpunkt „…“ nicht gefunden.

### `webhook.deactivate`

Hört auf, die Benachrichtigungen eines Abonnements zu senden.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `webhook.deactivate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/webhook.deactivate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Abonnement nicht gefunden.

### `webhook.subscribe`

Benachrichtigt ein externes System, wenn etwas passiert (zum Beispiel order.shipped). Die Benachrichtigungen sind signiert.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `webhook.subscribe` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `endpointCode` | Text (1 bis 64 Zeichen) | ja |  |
| `url` | Text (Format uri) | ja |  |
| `eventTypes` | Liste von Text (mindestens 1 Zeichen) (mindestens 1, maximal 30) | ja |  |
| `format` | eines von: `json`, `x12` | nein | `"json"` |
| `x12Set` | eines von: `846`, `856`, `944`, `945` | nein |  |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/webhook.subscribe
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "url": "https://ejemplo.com/aviso",
    "eventTypes": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Gib bei X12 an, welches Dokument geschickt wird (944, 945, 856 oder 846).
- `not_found` (404): Endpunkt „…“ nicht gefunden.
- `invalid` (422): Der Endpunkt braucht ein Geheimnis (secretEnv), um die Benachrichtigungen zu signieren.

## Abfragen (nur Lesezugriff)

### `mapping.test`

Testet eine Zuordnung mit einer Beispielnachricht und zeigt die Eingabe, die der Befehl bekäme. Speichert nichts.

Nur Lesezugriff. Berechtigung: `mapping.publish`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `messageType` | Text | ja |  |
| `mapping` | Objekt | ja |  |
| `mapping.fields` | Objekt | nein | `{}` |
| `mapping.arrays` | Objekt | nein | `{}` |
| `sample` | Text (bis zu 5242880 Zeichen) | ja |  |
| `contentType` | Text | nein | `"application/json"` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/mapping.test
Content-Type: application/json

{
  "input": {
    "messageType": "texto",
    "mapping": {},
    "sample": "texto"
  }
}
```

### `view.endpoints`

Erfasste externe Systeme.

Nur Lesezugriff. Berechtigung: `view.endpoints`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.endpoints
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox`

Empfangene Nachrichten mit Status, zum Prüfen und erneuten Verarbeiten.

Nur Lesezugriff. Berechtigung: `view.inbox`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `status` | eines von: `received`, `validated`, `executed`, `rejected`, `needs_review`, `pending_approval` | nein |  |
| `limit` | Ganzzahl (≤ 1000) | nein | `200` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.inbox
Content-Type: application/json

{
  "input": {}
}
```

### `view.inbox_message`

Details einer Nachricht: Originalinhalt, übersetzte Eingabe und Ergebnis.

Nur Lesezugriff. Berechtigung: `view.inbox_message`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.inbox_message
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Nachricht nicht gefunden.

### `view.mapping_diff`

Unterschiede zwischen zwei Versionen einer Zuordnung: welche Felder hinzugefügt, entfernt oder geändert wurden.

Nur Lesezugriff. Berechtigung: `view.mapping_diff`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `endpointCode` | Text | ja |
| `messageType` | Text | ja |
| `from` | Ganzzahl (> 0) | ja |
| `to` | Ganzzahl (> 0) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.mapping_diff
Content-Type: application/json

{
  "input": {
    "endpointCode": "CODIGO-1",
    "messageType": "texto",
    "from": 1,
    "to": 1
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Eine der beiden Versionen der Zuordnung wurde nicht gefunden.

### `view.mappings`

Veröffentlichte Zuordnungen pro Endpunkt und Nachrichtentyp.

Nur Lesezugriff. Berechtigung: `view.mappings`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `endpointCode` | Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.mappings
Content-Type: application/json

{
  "input": {}
}
```

### `view.webhooks`

Benachrichtigungsabonnements und ihre letzten Zustellungen.

Nur Lesezugriff. Berechtigung: `view.webhooks`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.webhooks
Content-Type: application/json

{
  "input": {}
}
```
