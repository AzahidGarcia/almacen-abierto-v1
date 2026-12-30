# Sicherheit: Benutzer, Rollen, Schlüssel und Freigaben

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/security.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 14 · Abfragen: 8

## Befehle

### `apikey.create`

Legt einen API-Schlüssel mit minimalen Berechtigungen an. Der Schlüssel wird nur ein einziges Mal angezeigt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `apikey.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `name` | Text (1 bis 80 Zeichen) | ja |  |
| `permissions` | Liste von Text (mindestens 1) | ja |  |
| `warehouseCode` | Text | nein |  |
| `expiresInDays` | Ganzzahl (≥ 1, ≤ 730) | nein | `365` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/apikey.create
Content-Type: application/json

{
  "input": {
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Ein API-Schlüssel darf nicht alle Berechtigungen haben: Gib nur die nötigen an.

### `apikey.revoke`

Widerruft einen API-Schlüssel sofort.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `apikey.revoke` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |
| `reason` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/apikey.revoke
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kein aktiver Schlüssel mit dieser ID gefunden.

### `apikey.rotate`

Rotiert einen API-Schlüssel: legt einen neuen mit denselben Berechtigungen an und lässt den alten nur noch ein paar Stunden gültig, damit du ohne Unterbrechung wechseln kannst.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `apikey.rotate` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `id` | Text (Format uuid) | ja |  |
| `graceHours` | Ganzzahl (≥ 0, ≤ 168) | nein | `24` |
| `expiresInDays` | Ganzzahl (≥ 1, ≤ 730) | nein | `365` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/apikey.rotate
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Kein aktiver Schlüssel mit dieser ID gefunden.

### `approval.decide`

Gibt eine Anfrage einer anderen Person frei oder lehnt sie ab. Bei der Freigabe wird der Befehl in diesem Moment ausgeführt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `approval.decide` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `approvalId` | Text (Format uuid) | ja |
| `decision` | eines von: `approve`, `reject` | ja |
| `note` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/approval.decide
Content-Type: application/json

{
  "input": {
    "approvalId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "decision": "approve"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Antrag nicht gefunden.
- `conflict` (409): Die Anfrage ist schon ….
- `forbidden` (403): Du kannst deinen eigenen Antrag nicht freigeben: Das muss eine andere Person tun.
- `forbidden` (403): Nur eine Person kann freigeben.
- `forbidden` (403): Die Anfrage stammt aus einem Lager außerhalb deiner Reichweite.
- `forbidden` (403): Um eine destruktive Aktion freizugeben, musst du dich mit zweitem Faktor (MFA) angemeldet haben.
- `forbidden` (403): Zum Freigeben brauchst du auch die Berechtigung „…“.
- `conflict` (409): Wer den Antrag gestellt hat, ist nicht mehr aktiv; der Antrag kann nicht ausgeführt werden.
- `forbidden` (403): Die Anfrage stammt von jemandem, der mit Mandanten außerhalb deiner Reichweite arbeitet.

### `me.mfa_begin`

Erzeugt ein TOTP-Geheimnis, um den zweiten Faktor mit einer Authenticator-App zu aktivieren. War er schon aktiv, wird der aktuelle Code verlangt.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.mfa_begin` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `currentCode` | Text (Muster `^\d{6}$`) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/me.mfa_begin
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Nur für Personen.
- `forbidden` (403): Du hast schon einen zweiten Faktor: Gib zum Ändern den aktuellen Code aus deiner App ein.

### `me.mfa_confirm`

Bestätigt den zweiten Faktor mit dem Code aus der App.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `me.mfa_confirm` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (Muster `^\d{6}$`) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/me.mfa_confirm
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Der Code stimmt nicht. Prüfe die Uhrzeit deines Telefons.

### `role.upsert`

Legt eine Rolle mit ihrer Berechtigungsliste an oder ändert sie. Lässt die Organisation nie ohne Administrator.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `role.upsert` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `code` | Text (Muster `^[a-z0-9_-]+$`) | ja |
| `name` | Text (mindestens 1 Zeichen) | ja |
| `permissions` | Liste von Text (mindestens 1) | ja |
| `description` | Text (bis zu 500 Zeichen) | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/role.upsert
Content-Type: application/json

{
  "input": {
    "code": "codigo-1",
    "name": "Nombre de ejemplo",
    "permissions": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Nur eine Administratorin oder ein Administrator kann Rollen mit allen Berechtigungen anlegen.
- `forbidden` (403): Nur eine Administratorin oder ein Administrator kann eine Administrationsrolle ändern.

### `security_alert.resolve`

Markiert eine Sicherheitswarnung als geprüft.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `security_alert.resolve` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `id` | Text (Format uuid) | ja |
| `note` | Text (mindestens 3 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/security_alert.resolve
Content-Type: application/json

{
  "input": {
    "id": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Keine offene Warnung mit dieser ID gefunden.

### `user.archive`

Deaktiviert einen Benutzer und beendet seine Sitzungen. Braucht eine Freigabe.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.archive` | kann sie verlangen | ja (zählt für das Einfrieren bei Häufungen; ihre Freigabe verlangt MFA) | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `username` | Text (3 bis 80 Zeichen, Muster `^[a-z0-9._@-]+$`) | ja |
| `reason` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.archive
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "reason": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `invalid` (422): Du kannst deinen eigenen Benutzer nicht deaktivieren.

### `user.create`

Legt einen Benutzer mit seinen Rollen und seiner Reichweite an (Lager und Mandanten).

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.create` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `username` | Text (3 bis 80 Zeichen, Muster `^[a-z0-9._@-]+$`) | ja |  |
| `displayName` | Text (1 bis 120 Zeichen) | ja |  |
| `password` | Text (10 bis 200 Zeichen) | ja |  |
| `roles` | Liste von Text (mindestens 1) | ja |  |
| `warehouseCodes` | Liste von Text | nein | `[]` |
| `allWarehouses` | ja/nein | nein | `false` |
| `ownerCodes` | Liste von Text | nein | `[]` |
| `allOwners` | ja/nein | nein | `true` |
| `mustChangePassword` | ja/nein | nein | `true` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.create
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "displayName": "Nombre de ejemplo",
    "password": "texto",
    "roles": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Eine der angegebenen Rollen wurde nicht gefunden (oder ist archiviert).
- `forbidden` (403): Nur eine Administratorin oder ein Administrator kann weitere Administratoren anlegen.

### `user.reset_password`

Vergibt ein vorläufiges Passwort; der Benutzer muss es bei der Anmeldung ändern.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.reset_password` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `username` | Text (3 bis 80 Zeichen, Muster `^[a-z0-9._@-]+$`) | ja |
| `password` | Text (10 bis 200 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.reset_password
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "password": "texto"
  }
}
```

### `user.set_roles`

Ersetzt die Rollen eines Benutzers.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.set_roles` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `username` | Text (3 bis 80 Zeichen, Muster `^[a-z0-9._@-]+$`) | ja |
| `roles` | Liste von Text (mindestens 1) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.set_roles
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "roles": [
      "texto"
    ]
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Eine der angegebenen Rollen wurde nicht gefunden (oder ist archiviert).
- `forbidden` (403): Nur eine Administratorin oder ein Administrator kann die Administrationsrolle vergeben.

### `user.set_scope`

Legt fest, auf welche Lager und Mandanten ein Benutzer Zugriff hat.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.set_scope` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `username` | Text (3 bis 80 Zeichen, Muster `^[a-z0-9._@-]+$`) | ja |  |
| `warehouseCodes` | Liste von Text | nein | `[]` |
| `allWarehouses` | ja/nein | nein | `false` |
| `ownerCodes` | Liste von Text | nein | `[]` |
| `allOwners` | ja/nein | nein | `true` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.set_scope
Content-Type: application/json

{
  "input": {
    "username": "operador1"
  }
}
```

### `user.unfreeze`

Gibt einen aus Sicherheitsgründen eingefrorenen Benutzer frei, nachdem die Warnung geprüft wurde.

| Berechtigung | Freigabe durch eine andere Person | Destruktiv | Import per Datei | Lagen |
|---|---|---|---|---|
| `user.unfreeze` | nein | nein | nein | core |

| Feld | Art | Pflichtfeld |
|---|---|---|
| `username` | Text (3 bis 80 Zeichen, Muster `^[a-z0-9._@-]+$`) | ja |
| `note` | Text (mindestens 5 Zeichen) | ja |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/commands/user.unfreeze
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "note": "Nota de ejemplo"
  }
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `forbidden` (403): Du kannst deinen eigenen Benutzer nicht entsperren: Bitte eine andere Person darum.

## Abfragen (nur Lesezugriff)

### `view.api_keys`

API-Schlüssel (ohne das Geheimnis).

Nur Lesezugriff. Berechtigung: `view.api_keys`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.api_keys
Content-Type: application/json

{
  "input": {}
}
```

### `view.approvals`

Freigabeanträge in deinem Freigabebereich (Lager und Mandanten) und die, die du gestellt hast.

Nur Lesezugriff. Berechtigung: `view.approvals`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `status` | eines von: `pending`, `approved`, `rejected`, `executed`, `failed` | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.approvals
Content-Type: application/json

{
  "input": {}
}
```

### `view.audit`

Audit-Log.

Nur Lesezugriff. Berechtigung: `view.audit`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `entity` | Text | nein |  |
| `entityId` | Text | nein |  |
| `limit` | Ganzzahl (≤ 1000) | nein | `200` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.audit
Content-Type: application/json

{
  "input": {}
}
```

### `view.me`

Dein Benutzer, deine Berechtigungen und dein Freigabebereich.

Nur Lesezugriff. Berechtigung: `me.view`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.me
Content-Type: application/json

{
  "input": {}
}
```

Fehler, die in seinem Code zu sehen sind (es kann weitere geben, zum Beispiel aus gemeinsamen Regeln oder der Datenbank):

- `not_found` (404): Benutzer „…“ nicht gefunden.
- `invalid` (422): Gib mindestens ein Lager an oder markiere alle Lager.
- `invalid` (422): Gib mindestens einen Mandanten an oder markiere alle Mandanten.
- `forbidden` (403): Du kannst keinen Zugriff auf Lager außerhalb deines eigenen Freigabebereichs geben.
- `conflict` (409): Diese Änderung würde die Organisation ohne aktiven Administrator lassen. Gib zuerst einer anderen Person die Administrationsrolle.

### `view.roles`

Rollen und Berechtigungen.

Nur Lesezugriff. Berechtigung: `view.roles`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.roles
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_activity`

Sensible Aktivität der letzten Minuten im Vergleich zu ihren Warnschwellen (Einstellungen, Archivierungen, Berechtigungen, Exporte, fehlgeschlagene Anmeldungen).

Nur Lesezugriff. Berechtigung: `view.security_activity`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.security_activity
Content-Type: application/json

{
  "input": {}
}
```

### `view.security_alerts`

Sicherheitswarnungen.

Nur Lesezugriff. Berechtigung: `view.security_alerts`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `open` | ja/nein | nein | `true` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.security_alerts
Content-Type: application/json

{
  "input": {}
}
```

### `view.users`

Benutzer, Rollen und Sicherheitsstatus.

Nur Lesezugriff. Berechtigung: `view.users`.

Ohne Eingabedaten.

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.users
Content-Type: application/json

{
  "input": {}
}
```
