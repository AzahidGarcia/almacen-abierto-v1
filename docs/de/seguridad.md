<!-- fuente: docs/seguridad.md cacd9cfc5478 -->
# Sicherheit in almacen-abierto

[Español](../seguridad.md) · [English](../en/seguridad.md) · [简体中文](../zh-CN/seguridad.md) · [日本語](../ja/seguridad.md) · [Português](../pt-BR/seguridad.md) · **Deutsch**

Sicherheit ist keine Projektphase: Jedes Modul schließt sie mit eigenen
Kontrollen ab, und die CI lässt nichts mit hohen oder kritischen Befunden nach `main` integrieren.

## Bedrohungsmodell

| Bedrohung | Beispiel | Kontrolle | Wo sie liegt |
| --- | --- | --- | --- |
| Kompromittiertes Konto | Ein Admin mit geleaktem Passwort versucht, ein Lager zu leeren | Kein `DELETE` für die App, Freigabe durch zwei Personen, MFA, Sperre bei Häufung | `001_core.sql`, `core/bus.ts`, `modules/security.ts` |
| Rechteausweitung | Ein Bediener ruft direkt einen Befehl der Schichtleitung auf | Berechtigung pro Befehl und Geltungsbereich pro Lager/Mandant im Bus; niemand vergibt mehr, als er selbst hat | `core/authz.ts`, `core/bus.ts` |
| Gefälschte oder wiederholte externe Anweisung | Jemand schickt einen Auftrag erneut oder fälscht ihn | HMAC-Signatur pro Konnektor, Idempotenz per `message_id`, Schlüssel mit minimalen Berechtigungen | `integrations/` (Phase 6) |
| Injection | SQL oder Skripte in Importen oder EDI | Immer parametrisierte Abfragen, Schemavalidierung, strikte CSP | `postgres.js`, `zod`, `http/security.ts` |
| Manipulation der Historie | Spuren einer Bestandskorrektur löschen | Unveränderliches Bewegungsjournal, als Kette versiegeltes Audit-Log | `001_core.sql`, `core/audit.ts` |
| Ransomware oder Verlust des Servers | Ausfall des Anbieters, verschlüsselte Festplatte | Mit öffentlichem Schlüssel verschlüsselte Backups in einem Speicher mit Object Lock, PITR, getestete Wiederherstellung | `scripts/respaldo-externo.sh`, `docker-compose.pitr.yml`, `docs/OPERACION.md`, CI-Jobs `respaldo`, `respaldo-externo` und `pitr` |
| Offengelegte Geheimnisse | Schlüssel im Repo oder in Logs | Nur Umgebungsvariablen, Scan mit gitleaks in der CI, das Passwort landet nie im Audit-Log | `.env.example`, CI |
| Verwundbare Abhängigkeiten | Kompromittiertes npm-Paket | Exakte Versionen mit Lockfile, `pnpm audit` in der CI, minimale Abhängigkeiten, SBOM CycloneDX | `.npmrc`, CI (Jobs `security` und `sbom`) |
| Missbrauch der KI | Ein Prompt, der zu schreiben versucht | KI standardmäßig aus, schlägt nur Befehle vor, Lesezugriffe nur lesend | `modules/ai.ts` (Phase 7) |
| Brute Force | Passwörter erraten | scrypt, Sperre nach 5 Versuchen, Limit pro IP, generische Meldung | `http/app.ts` |
| CSRF / Clickjacking | Eine fremde Website löst mit dem Cookie Aktionen aus | Cookie `SameSite=Strict` + Header `x-almacen-csrf`, `frame-ancestors 'none'` | `http/app.ts` |

## Wenn ein Angreifer reinkommt: was ihn auf jeder Zugriffsstufe bremst

Die Frage des Inhabers: „Viele Lager wurden gekapert, und man hat ihnen sogar
Daten gelöscht, obwohl das System auf eigenen Servern läuft; wie verteidigt sich
dieses hier?“ Die kurze Antwort: in Schichten. Jede Zugriffsstufe, die ein Angreifer
erreicht, trifft auf eine andere Verteidigung, und die letzte (verschlüsselte,
unlöschbare Backups außerhalb des Servers) hält, selbst wenn der Angreifer root ist.

Spalten: **was ihn heute bremst** (mit der Datei, die es belegt), **was fehlt**
(ungeschönt) und **Welle 4** (was in dieser Runde dazugekommen ist).

| Angreifer | Was ihn heute bremst | Was fehlt | Welle 4 |
| --- | --- | --- | --- |
| **Mit den Zugangsdaten eines Benutzers** (Bediener oder Schichtleitung, gestohlen) | Berechtigung pro Befehl und Geltungsbereich pro Lager und Mandant (`core/authz.ts`, `core/bus.ts`); Destruktives verlangt die Freigabe einer anderen Person; Sperre bei einer Häufung destruktiver Aktionen (`core/bus.ts` › `checkDestructiveRate`); Sperre nach 5 falschen Passwörtern und Limit pro IP (`http/app.ts`, `http/security.ts`); nichts wird gelöscht (Trigger `no_delete`/`no_truncate`, `001_core.sql`) | Eine gestohlene Sitzung bleibt aktiv, bis sie abläuft oder widerrufen wird; es gibt keine Prüfung auf „neues Gerät“ | Erkennung ungewöhnlicher Aktivität: viele Bestandskorrekturen, Archivierungen, Berechtigungsänderungen, Exporte oder fehlgeschlagene Anmeldungen in kurzer Zeit erzeugen einen Alarm und das Ereignis `security.anomaly` (`core/anomalias.ts`, `170_seguridad_ataques.sql`). Jede fehlgeschlagene Anmeldung und jeder Export landet in `wms.security_event` |
| **Mit Administratorzugang zur App** | MFA Pflicht für `admin` (`http/app.ts` › `enforceMfa`); niemand gibt frei, was er selbst beantragt hat; etwas Destruktives freizugeben verlangt eine Anmeldung mit MFA (`modules/security.ts` › `approval.decide`); die Organisation steht nie ohne Administrator da; mit Hash verkettetes Audit-Log (`core/audit.ts`) | Ein Administrator kann einen zweiten Benutzer anlegen und sich damit selbst freigeben: Das wird nicht verhindert, sondern **erkannt** (Alarm bei Berechtigungsänderungen) | `security.mfa_required_roles` akzeptiert `"*"` = jede Rolle mit allen Berechtigungen, auch wenn sie nicht `admin` heißt (ist standardmäßig schon so eingestellt); ein funktionierendes MFA zu ändern verlangt den aktuellen Code, damit eine gestohlene Sitzung es nicht ersetzen kann; Alarm bei Berechtigungsänderungen |
| **Mit Datenbankzugriff über die Verbindung der App** (`DATABASE_URL` gestohlen oder eine SQL-Injection) | Die Rolle `wms_app` hat weder `DELETE` noch `TRUNCATE` und besitzt nichts: Sie kann kein `DROP`, kein `ALTER` und keine Trigger abschalten; RLS pro Organisation (`007_rls.sql`); Bewegungen und Fehler unveränderlich; das Audit-Log akzeptiert sein Siegel nur einmal | Sie kann `UPDATE` auf Tabellen ausführen, die die App ändern muss (zum Beispiel Salden): Das wird nicht verhindert, sondern mit `check.js` (Salden gegen Bewegungen) und dem Audit-Log **erkannt** | Ihr werden außerdem `TRIGGER`, `REFERENCES` und `CREATE` auf den Schemas entzogen (`db/migrate.ts`); `check.js` und `/api/doctor` prüfen Superuser, Tabelleneigentümer, `BYPASSRLS`, `CREATEROLE`/`CREATEDB` und `CREATE` (`core/privilegios-db.ts`); ein Test, der alles versucht (`test/seguridad-ataques.test.ts`) |
| **Mit dem Eigentümer-Benutzer der Datenbank** (`MIGRATION_DATABASE_URL` oder `postgres`) | Die Trigger bremsen ein versehentliches `DELETE`; die Audit-Kette verrät von Hand geänderte oder gelöschte Zeilen (`verifyAudit`) | Der Eigentümer kann Trigger abschalten und alles umschreiben, sogar die Audit-Kette neu berechnen (sie hat keinen geheimen Schlüssel). Es fehlt, den Kopf der Kette außerhalb des Servers zu verankern | Wiederherstellung auf einen Zeitpunkt (PITR): Mit dem Basis-Backup und dem archivierten WAL kommst du zur Minute vor dem Angriff zurück (`scripts/restaurar-a-un-instante.sh`, Job `pitr`) |
| **Mit root auf dem Server** | Nichts auf dem Server widersteht root: Deshalb liegt die Verteidigung **außerhalb** | — | Mit dem **öffentlichen** age-Schlüssel verschlüsselte Backups (der Server kann sie nicht entschlüsseln), hochgeladen nach S3 mit Object Lock im Modus COMPLIANCE: Nicht einmal mit dem Kontoschlüssel lassen sie sich vor dem Datum löschen (`scripts/respaldo-externo.sh`, Dienst `backup-externo`, Job `respaldo-externo`, der zu löschen versucht und prüft, dass es nicht geht) |
| **Ransomware, die die Festplatte verschlüsselt** | Wie bei root | Die Verschlüsselung selbst zu erkennen ist nicht Aufgabe der App (das macht ein Virenscanner oder die Serverüberwachung) | Schritt-für-Schritt-Reaktionsplan in `docs/OPERACION.md` Abschnitt 8: isolieren, aus dem unveränderlichen Backup (oder per PITR auf einen Zeitpunkt) auf einem sauberen Server wiederherstellen, Audit-Kette und Salden prüfen |
| **Interner Mitarbeiter, der löscht oder verändert** | Löschen gibt es nicht: Es wird archiviert; Fehler werden mit der verknüpften Gegenbewegung korrigiert; große Bestandskorrekturen mit Freigabe; alles steht im Audit-Log, mit wer und wann | Jemand mit Berechtigung kann viele kleine Bestandskorrekturen unter der Freigabeschwelle machen | Die Erkennung zählt Korrekturen und Archivierungen der ganzen Organisation, unabhängig von ihrer Größe, und schlägt Alarm; Massenexporte ebenfalls |
| **Gefälschte Integration** (jemand schickt Aufträge im Namen des ERP) | API-Schlüssel pro Konnektor mit minimalen Berechtigungen, an seinen Endpoint gebunden; HMAC-Signatur, verglichen in konstanter Zeit (`security/crypto.ts` › `safeEqual`), mit Fenster von 5 Minuten; Idempotenz per `message_id`; eine Zuordnung kann nicht auf einen destruktiven Befehl zeigen (`modules/integrations.ts`) | Die Signatur (v1) deckt die Nachrichten-ID nicht ab: Eine Signaturversion 2 sollte sie einschließen | Schutz vor Wiederholung: Eine schon benutzte Signatur wird mit einer anderen ID nicht akzeptiert (Spalte `signature_sha256` mit eindeutigem Index) |
| **Kompromittierte Abhängigkeit** | Lockfile mit exakten Versionen, `pnpm audit` in der CI, semgrep, gitleaks | Signatur und Herkunftsnachweis des Docker-Images | SBOM CycloneDX bei jedem CI-Lauf (Artefakt `sbom-cyclonedx`): Damit beantwortest du in Minuten „Haben wir die kompromittierte Version installiert?“ |

### Erkennung ungewöhnlicher Aktivität

Läuft jede Minute im Worker. Zählt im Fenster
`security.anomaly_window_minutes` (standardmäßig 15 Min.) pro Organisation:

| Einstellung (Schwelle) | Standard | Was gezählt wird |
| --- | --- | --- |
| `security.anomaly_max_adjustments` | 40 | `inventory.adjust*`, `movement.correct`, `count.apply_variances` |
| `security.anomaly_max_archives` | 20 | Jeder Befehl `*.archive` oder `*_archive` |
| `security.anomaly_max_permission_changes` | 10 | Benutzer, Rollen, Geltungsbereich, API-Schlüssel und `setting.*` |
| `security.anomaly_max_exports` | 15 | Exporte von Berichten (Excel/CSV) |
| `security.anomaly_max_failed_logins` | 20 | Fehlgeschlagene Anmeldeversuche (Passwort, unbekannter Benutzer, gesperrt, falsches MFA) |

Wird eine Schwelle überschritten, entsteht ein Alarm unter **Sicherheit** (mit der Angabe, wer die meisten
dieser Aktionen ausgeführt hat) und ein Ereignis `security.anomaly` in der Outbox. Abonniere einen
Webhook für dieses Ereignis, damit die Meldung den Server verlässt (E-Mail, Chat,
SIEM): So kommt sie an, auch wenn der Angreifer die App kontrolliert. Der Alarm wird nicht wiederholt,
solange ein offener Alarm desselben Typs existiert. `0` schaltet eine Prüfung ab. Die Abfrage
`view.security_activity` zeigt die aktuellen Zählungen im Vergleich zu ihren Schwellen.

### Backups, die der Angreifer nicht löschen kann

Siehe `docs/OPERACION.md` Abschnitte 1.4 (externes Backup) und 2.2 (PITR). Regel
3-2-1: drei Kopien, auf zwei verschiedenen Medien, eine außer Haus; hier ist die externe
außerdem unveränderlich und mit einem Schlüssel verschlüsselt, den der Server nicht hat.

## Kontrollen pro Schicht

**Datenbank**
- Zwei Rollen: der Eigentümer des Schemas (migriert nur) und `wms_app` (die App), ohne `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` und `CREATE` und ohne Eigentum an irgendetwas (kann kein `DROP`, kein `ALTER` und keine Trigger abschalten).
- Trigger `no_delete` und `no_truncate` auf allen Tabellen: Nicht einmal der Eigentümer kann löschen, ohne sie absichtlich abzuschalten.
- `inventory_movement` und `command_failure` lehnen `UPDATE` ab; `audit_log` akzeptiert sein Siegel nur einmal.
- Salden mit `CHECK (qty >= 0)` und `allocated_qty <= qty`.

**Anwendung**
- Zentrale Autorisierung im Bus: Kein Endpoint schreibt an ihm vorbei.
- Vier-Augen-Prinzip: `approval_request` verhindert, dass die beantragende Person freigibt.
- Automatische Sperre, wenn ein Benutzer mehr als `SECURITY_DESTRUCTIVE_MAX` destruktive Aktionen in `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` ausführt.
- MFA (TOTP) Pflicht für die Rollen in `security.mfa_required_roles` (standardmäßig `admin` und `*`, also jede Rolle mit allen Berechtigungen).
- Alarme bei ungewöhnlicher Aktivität (siehe oben) zusätzlich zur Sperre bei Häufung.
- Sitzungen mit zufälligem Token, als Hash gespeichert; sie laufen ab und werden bei einer Passwortänderung widerrufen.
  Die Dauer legt die Organisation fest (`security.session_hours`, 1 bis 24 h), und die Person kann
  ihre eigene Sitzung über den vorherigen Hinweis verlängern (Barrierefreiheit, WCAG 2.2.1), aber nie über
  7 Tage seit der Anmeldung hinaus; jede Verlängerung wird im Audit-Log erfasst (`auth.session_extend`).

**HTTP**
- Strikte CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS in Produktion.
- Limit für die Body-Größe und für Anfragen pro IP; besonderes Limit beim Login.

**CI**
- Negativtests für Berechtigungen (`apps/server/test`).
- `pnpm audit --prod --audit-level high`.
- gitleaks (Geheimnisse) und semgrep (TypeScript, Node, SQL-Injection, Geheimnisse).
- SBOM CycloneDX (Job `sbom`), externes Backup mit Object Lock, das versucht, sich selbst zu löschen (`respaldo-externo`), und Wiederherstellung auf einen Zeitpunkt (`pitr`).

## Härtungsleitfaden für die Installation

1. Nutze lange, unterschiedliche Passwörter in `.env` für `POSTGRES_PASSWORD` und `WMS_APP_PASSWORD`.
2. Die App muss sich als `wms_app` verbinden. Prüfe unter **Sicherheit → Diagnose der Installation** (`GET /api/doctor`), dass dort steht, dass sie nicht löschen kann.
3. Lege die Organisation über die Konsole an (`pnpm org:create`); lass `SETUP_TOKEN` leer.
4. Stell die App hinter HTTPS (Caddy, Nginx oder den Proxy deines Hostings) und aktiviere `TRUST_PROXY=true` nur in diesem Fall.
5. Aktiviere das verschlüsselte externe Backup mit Object Lock (`--profile backup-externo`) und, wenn möglich, PITR (`docker-compose.pitr.yml`). Prüfe die Wiederherstellung jeden Monat von einem anderen Rechner aus (`scripts/verificar-respaldo-externo.sh`).
6. Aktiviere MFA für alle Beschäftigten mit Berechtigungen der Schichtleitung.
7. Sieh dir die Sicherheitsalarme jede Woche an und abonniere einen Webhook für `security.anomaly`, um sie außerhalb des Servers zu erhalten.
8. Wenn die App dich über neue Versionen (mit Sicherheitspatches) informieren soll, setze `UPDATE_CHECK_URL` auf eine https-Adresse, die die neueste Version veröffentlicht; der Hinweis erscheint unter **Sicherheit**. Standardmäßig ist das aus: Ohne diese Variable ruft der Server nichts im Internet auf.
