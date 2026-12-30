<!-- fuente: docs/OPERACION.md 394c5566ff5a -->
# Betrieb in Produktion

[Español](../OPERACION.md) · [English](../en/OPERACION.md) · [简体中文](../zh-CN/OPERACION.md) · [日本語](../ja/OPERACION.md) · [Português](../pt-BR/OPERACION.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** Leitfaden, um eine Installation in Produktion am Laufen zu halten: Backups, Wiederherstellen und prüfen, ob das Backup taugt, Überwachung, Aktualisieren, Schlüssel rotieren, sich erholen und auf einen Sicherheitsvorfall reagieren.
- **Für wen:** wer den Server betreibt; lies ihn einmal im Monat und nach jedem Vorfall.
- **Spring direkt zu:** [1.4 Verschlüsseltes, unlöschbares externes Backup](#14-verschlüsseltes-unlöschbares-externes-backup-empfohlen) · [2. Wiederherstellen](#2-wiederherstellen-und-prüfen-ob-das-backup-taugt) · [3. Überwachung](#3-überwachung) · [4. Aktualisieren](#4-aktualisieren) · [8. Wenn der Server verschlüsselt oder übernommen wird](#8-reaktionsplan-bei-vorfällen-wenn-der-server-verschlüsselt-oder-übernommen-wird)

Leitfaden für alle, die eine Installation von almacen-abierto betreuen: Backups,
Updates, Überwachung, Schlüsselrotation und Wiederherstellung. Lies ihn einmal
im Monat und nach jedem Vorfall. Er geht von der Referenzinstallation
mit Docker Compose aus dem [README](../../README.de.md#installieren-ohne-programmieren-docker-compose) aus;
bei anderem Hosting ändern sich die Befehle, die Idee nicht.

Kurze Routine:

| Wie oft | Was | Abschnitt |
|---|---|---|
| Täglich | Das Backup von letzter Nacht existiert und hat den Server verlassen (verschlüsselt und gesperrt) | 1 |
| Wöchentlich | Alarme wegen ungewöhnlicher Aktivität (`security.anomaly`) | 3.2 |
| Wöchentlich | Sicherheitsalarme, fehlgeschlagene Jobs, fehlgeschlagene Integrationsnachrichten | 3 |
| Monatlich | Das letzte externe Backup auf einem ANDEREN Rechner wiederherstellen (`scripts/verificar-respaldo-externo.sh`) | 2 |
| Monatlich | Die Audit-Kette prüfen | 3.3 |
| Bei jeder neuen Version | Nach Abschnitt 4 aktualisieren | 4 |
| Alle 90 Tage oder wenn jemand geht | Schlüssel und Passwörter rotieren | 5 |

## 1. Backups

### 1.1 Tägliches Backup mit Docker Compose

`docker-compose.yml` bringt einen Dienst `backup` in einem eigenen Profil mit. Alle 24 h
macht er ein `pg_dump -Fc` der ganzen Datenbank nach `./backups/almacen-AAAAMMDD-HHMM.dump` und
entfernt Dateien, die älter als 14 Tage sind.

```bash
docker compose --profile backup up -d     # einschalten (läuft dann dauerhaft)
ls -lh backups/                            # prüfen, ob eines von heute da ist
```

Ein einziges `pg_dump` sichert alles, was zählt: Daten, Salden, Bewegungen,
versiegeltes Audit-Log, Job-Queue und ausstehende Ereignisse. Außerhalb der Datenbank gibt es
keine Dateien außer dem EDI-Ordner (`EDI_INBOX_DIR`), der ohnehin eine Kopie dessen ist,
was die Partner schicken.

### 1.2 Das Backup vom Server holen

Ein Backup auf derselben Festplatte schützt weder vor einem verlorenen Server noch vor
Ransomware. Empfohlen ist der automatische Dienst aus Abschnitt 1.4
(mit öffentlichem Schlüssel verschlüsselt und gegen Löschen gesperrt). Hast du ihn
noch nicht, kopiere es wenigstens jeden Tag verschlüsselt an einen anderen Ort:

```bash
gpg --symmetric --cipher-algo AES256 -o almacen-$(date +%F).dump.gpg backups/almacen-$(date +%Y%m%d)-*.dump
# und lade es mit deinem Werkzeug (rclone, rsync, scp) in einen externen Speicher hoch
```

- Bewahre das Verschlüsselungspasswort in einem Passwortmanager auf; ohne es lässt sich das
  Backup nicht öffnen.
- Behalte mindestens 7 tägliche, 4 wöchentliche und 3 monatliche Backups.
- Das Backup enthält Kundennamen, Adressen und Benutzer: nie unverschlüsselt in ein
  Repository, einen Chat oder einen geteilten Ordner.

### 1.3 Hosting mit verwaltetem Postgres

Ist die Datenbank verwaltet (Neon, ein Postgres deiner Cloud), nutze deren Backups und
zusätzlich ein eigenes `pg_dump` außerhalb des Anbieters: Kostenlose Tarife haben oft
keine geplanten Backups oder Wiederherstellungsfenster von wenigen Stunden.

### 1.4 Verschlüsseltes, unlöschbares externes Backup (empfohlen)

Das Backup aus 1.1 liegt auf demselben Server: Kommt ein Angreifer als root rein
oder verschlüsselt eine Ransomware die Festplatte, ist es mit weg. Der Dienst
`backup-externo` löst das mit zwei Schlössern, die der Server nicht öffnen kann:

1. **Verschlüsselung mit öffentlichem Schlüssel (age).** Der Server hat nur den öffentlichen
   Schlüssel: Er kann verschlüsseln, aber nicht entschlüsseln. Den privaten Schlüssel bewahrst du offline
   auf (Passwortmanager, USB-Stick in einem Safe, Papier).
2. **Object Lock im Modus COMPLIANCE.** Jede Datei wird mit einem Aufbewahrungsdatum
   hochgeladen; bis zu diesem Datum kann niemand sie löschen oder ändern, nicht einmal mit dem
   Master-Schlüssel des Kontos. Funktioniert mit Backblaze B2, Wasabi, AWS S3 oder einem
   MinIO in einem anderen Gebäude.

Einmalig vorbereiten (auf deinem Rechner, nicht auf dem Server):

```bash
age-keygen -o almacen-respaldos.key    # gibt "Public key: age1..." aus
# Bewahre almacen-respaldos.key AUSSERHALB des Servers auf. Ohne ihn lässt sich nichts entschlüsseln.
```

Bei deinem Speicheranbieter:

- Lege einen Bucket **mit aktiviertem Object Lock** an (geht nur beim Anlegen).
- Lege für den Server einen Zugriffsschlüssel an, der **nur hochladen** darf
  (bei B2: Fähigkeiten `writeFiles` und `writeFileRetentions`, ohne `deleteFiles`;
  bei AWS: `s3:PutObject` und `s3:PutObjectRetention`, ohne `s3:DeleteObject*` und ohne
  `s3:PutBucketObjectLockConfiguration`).
- Lege einen weiteren Schlüssel **nur zum Lesen** für die Prüfung an (Abschnitt 2); dieser kommt nicht auf den Server.

In die `.env` des Servers (siehe `.env.example`): `BACKUP_AGE_RECIPIENTS` (der öffentliche
Schlüssel `age1...`), `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION`,
`BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` und
`BACKUP_RETENTION_DAYS` (standardmäßig 35). Danach:

```bash
docker compose --profile backup --profile backup-externo up -d
docker compose logs backup-externo     # muss "subido ... bloqueado hasta ..." melden
```

Er lädt alle 24 h ein verschlüsseltes `pg_dump` nach `dumps/` hoch. Hat der Bucket kein Object
Lock, schlägt das Hochladen absichtlich fehl: Besser, du erfährst es, als ein löschbares
Backup zu haben. Um auf eine genaue Minute zurückzugehen, ergänze PITR (Abschnitt 2.2).

**Regel 3-2-1.** Drei Kopien der Daten (die laufende Datenbank, das lokale Backup aus
1.1 und das externe), auf zwei verschiedenen Medien (Festplatte des Servers und
Objektspeicher), eine davon außer Haus. Hier ist die externe
außerdem unveränderlich und verschlüsselt, und genau das macht sie nützlich gegen
Ransomware: Ein Angreifer, der den Server verschlüsselt oder löscht, erreicht diese Kopie nicht.

## 2. Wiederherstellen (und prüfen, ob das Backup taugt)

Ein Backup, das nie wiederhergestellt wurde, ist nicht getestet. Die CI testet es bei jeder
Änderung (Job `respaldo`); teste du es jeden Monat mit deinen Daten.

### 2.1 Einen Dump wiederherstellen

`scripts/restaurar-respaldo.sh` stellt **immer in einer neuen Datenbank** wieder her (es
schreibt nie über eine bestehende) und führt am Ende die Integritätsprüfung aus.

Mit Docker Compose:

```bash
docker compose cp backups/almacen-20261219-0300.dump db:/tmp/r.dump
docker compose exec db createdb -U postgres almacen_restaurada
docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
```

Die Prüfung (`check.js`) muss in drei Zeilen `OK` melden:

1. Audit-Kette ohne Lücken und ohne veränderte Zeilen.
2. Salden gegen Bewegungen: 0 Abweichungen.
3. Der Benutzer der App kann keine Tabellen löschen oder leeren.

Um die wiederhergestellte Datenbank **in Produktion zu übernehmen** (nach einem Vorfall): Halte
die App an, stelle `DATABASE_URL` und `MIGRATION_DATABASE_URL` auf die wiederhergestellte Datenbank um
(oder benenne sie um), starte und führe `check.js` erneut aus. Die Postgres-Werkzeuge
müssen dieselbe Version haben wie der Server (16).

### 2.2 Auf einen Zeitpunkt wiederherstellen (PITR)

Ein tägliches Dump bringt dich auf den Stand von letzter Nacht zurück. War der Angriff um 14:05, kommst du
mit PITR auf 14:04 zurück und verlierst nur eine Minute.

Mit Docker Compose einschalten (zusätzlich zu 1.4):

```bash
docker compose -f docker-compose.yml -f docker-compose.pitr.yml --profile backup-externo up -d
```

Damit archiviert Postgres das WAL (das Protokoll jeder Änderung) mindestens alle 5 Minuten im Volume
`wal-archive`, und `backup-externo` lädt jedes Segment
verschlüsselt nach `wal/` und täglich ein Basis-Backup nach `base/` hoch, alles mit Object Lock.
Wenn du vor dieser Änderung installiert hast: Die Datei `docker/postgres-pitr/pg_hba.conf`
enthält schon die Replikationszeile, die `pg_basebackup` braucht; an der Datenbank
musst du nichts ändern.

Auf einen Zeitpunkt wiederherstellen (auf einem sauberen Server, nie über dem Original):

```bash
# 1. Lade aus dem Bucket das neueste Basis-Backup VOR dem Zeitpunkt und die WAL ab diesem Tag herunter.
# 2. Entschlüssle sie mit deinem privaten Schlüssel:
age -d -i almacen-respaldos.key -o base.tar base/almacen-20261223-030000.tar.age
mkdir wal && for f in wal-cifrado/*.age; do age -d -i almacen-respaldos.key -o "wal/$(basename "$f" .age)" "$f"; done
# 3. Starte eine Kopie zum Zeitpunkt (Postgres 16 installiert; als Benutzer postgres ausführen):
scripts/restaurar-a-un-instante.sh base.tar wal '2026-12-23 14:04:00-06' /srv/restaurada 55433
# 4. Prüfen: psql -h /srv/restaurada -p 55433 -U postgres -d almacen
#    und check.js gegen diese Datenbank laufen lassen, bevor sie in Produktion geht.
```

Der CI-Job `pitr` macht all das bei jeder Änderung mit einer Test-Datenbank:
Er legt Daten an, erstellt ein Basis-Backup, simuliert einen Angriff (`DROP TABLE` und
`UPDATE` von Salden), stellt auf den Zeitpunkt davor wieder her und vergleicht Zählungen
(`scripts/prueba-pitr.sh`). Du kannst ihn genauso auf deinem Testserver laufen lassen.

### 2.3 Das externe Backup jeden Monat prüfen

Von einem Rechner, der NICHT der Server ist (der einzige, der den privaten Schlüssel hat):

```bash
BACKUP_AGE_IDENTITY=almacen-respaldos.key BACKUP_S3_BUCKET=... BACKUP_S3_ENDPOINT=... \
AWS_ACCESS_KEY_ID=<llave de solo lectura> AWS_SECRET_ACCESS_KEY=... \
PGHOST=localhost PGUSER=postgres PGPASSWORD=... \
scripts/verificar-respaldo-externo.sh
```

(Für „llave de solo lectura“ setzt du den Nur-Lese-Schlüssel aus 1.4 ein.)

Es prüft, ob das letzte Backup noch gesperrt ist, entschlüsselt es, stellt es in einer
neuen Datenbank wieder her und führt die drei Prüfungen von `check.js` aus. Der CI-Job
`respaldo-externo` macht dasselbe gegen ein MinIO mit Object Lock und
versucht außerdem, das Backup mit den Zugangsdaten des Servers zu löschen, um
zu belegen, dass es nicht geht.

## 3. Überwachung

### 3.1 Zustand

- `GET /api/health` antwortet `{ "ok": true }`, wenn App und Datenbank antworten.
  Das Image hat schon `HEALTHCHECK` auf dieser Route; binde sie an deine externe Überwachung an
  (irgendein Dienst, der jede Minute eine Anfrage schickt und Alarm schlägt, wenn sie fehlschlägt).
- `GET /api/doctor` (mit der Berechtigung `view.security_alerts`) warnt, wenn sich die App
  mit einem Benutzer verbindet, der löschen kann, als Superuser, oder wenn
  `SETUP_TOKEN` gesetzt ist. Es zeigt auch, welche Observability eingeschaltet ist, und warnt in
  Produktion, wenn `/metrics` kein `METRICS_TOKEN` verlangt.
- `GET /metrics` (Prometheus-Format, mit `METRICS_TOKEN`): Latenz pro
  Befehl, Fehler, Outbox- und Job-Warteschlange und Zustand des Workers. Mit
  `docker compose --profile observabilidad up -d` bekommst du Prometheus, Grafana
  mit einem fertigen Dashboard und Jaeger für die Traces
  ([technisches Handbuch, 16.2](manuales/tecnico/estandar.md#162-observability)).

### 3.2 Was du jede Woche prüfst

| Wo | Worauf du achtest | Was du tust |
|---|---|---|
| Bildschirm **Fehler** (`support.view`) | Fehler, die sich wiederholen (Anzahl, letztes Mal), Fehler der Web-App, des Handscanners und des Geräte-Gateways | Such nach dem Fehlercode ([Administrationshandbuch, 17.4](manuales/administracion/estandar.md#174-einen-fehler-über-den-fehlercode-finden)); wenn behoben, **Klären** |
| Bildschirm **Sicherheit** (`view.security_alerts`) | Benutzer, die wegen einer Häufung destruktiver Aktionen gesperrt wurden, widerrufene Schlüssel, Alarme `anomaly_*` (viele Bestandskorrekturen, Archivierungen, Berechtigungsänderungen, Exporte oder fehlgeschlagene Anmeldungen) | Prüfe im Audit-Log, was die Person gemacht hat; war es legitim, `user.unfreeze` oder `security_alert.resolve`; wenn nicht, Abschnitt 8 |
| Bildschirm **Integrationen** (`view.inbox`) | Fehlgeschlagene Nachrichten und ihr Grund | Korrigiere die Zuordnung oder den Wert und `integration.reprocess` |
| `view.webhooks` | Abonnements, die fehlschlagen | Prüfe URL und Zertifikat des Ziels |
| Bildschirm **Nicht gesendet** auf jedem Terminal | Befehle, die ohne Netz in einem Konflikt hängen geblieben sind | Die Schichtleitung soll sie prüfen; sie gehen nie stillschweigend verloren |
| Bildschirm **Freigaben** | Alte, nicht entschiedene Anträge | Entscheiden oder ablehnen |
| Datenbank, Tabelle `wms.job` | Jobs in `failed` | `last_error` ansehen; meistens sind es Webhooks an Ziele, die nicht erreichbar sind |
| Datenbank, Tabelle `wms.outbox_event` | Ereignisse ohne `published_at`, die älter als ein paar Minuten sind | Der Worker steht oder ein Abonnent schlägt fehl: Log prüfen |

Nützliche Abfragen (als Eigentümer der Datenbank, nur lesend):

```sql
SELECT kind, status, count(*) FROM wms.job GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS sin_publicar, min(created_at) AS desde FROM wms.outbox_event WHERE published_at IS NULL;
SELECT command_name, error_code, count(*) FROM wms.command_failure
  WHERE created_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
```

Die letzte zeigt, welche Befehle am häufigsten fehlschlagen und warum: Ein immer wieder auftauchendes `invalid`
ist meist ein Bildschirm oder eine Integration, die einen falschen Wert schickt.

### 3.3 Audit-Log

Prüfe die Kette auf dem Bildschirm **Audit-Log** oder mit
`POST /api/audit/verify`. Meldet es, dass eine Zeile nicht zu ihrem Hash passt, hat jemand
die Datenbank an der App vorbei geändert: Behandle das als Sicherheitsvorfall (Abschnitt 8).

### 3.4 Logs

Die App schreibt pro Ereignis eine JSON-Zeile auf die Standardausgabe
(`docker compose logs app`): Uhrzeit, Level, Meldung, Fehlercode
(`traceId`), Organisation, Benutzer (interne ID), Befehl, Dauer und
Ergebnis. Unerwartete Fehler erscheinen mit allen Details im Log und für den Benutzer mit einer
generischen Meldung und ihrem **Fehlercode**. Passwörter, Tokens, E-Mail-Adressen und das,
was die Person erfasst hat, werden nie geschrieben.

Um alles zu einer gemeldeten Aktion zu sehen:

```bash
docker compose logs app | grep 4f3a9c1e      # der Code, den man dir durchgegeben hat (oder der vollständige)
docker compose logs app | grep '"level":"error"'
```

Im Level `info` (dem normalen) landen Ablehnungen, Fehler und langsame
Befehle (`comando_lento`, 500 ms oder mehr; `LOG_SLOW_COMMAND_MS`).
`LOG_LEVEL=debug` ergänzt jeden Befehl, jede Anfrage und jede Abfrage (sehr viel Volumen und
etwas langsamer: nur zum Untersuchen); `LOG_LEVEL=warn` lässt nur Warnungen und Fehler übrig; `LOG_FORMAT=texto`
macht es in einem Terminal lesbar.

## 4. Aktualisieren

1. Lies die Hinweise zur neuen Version (Migrationen, neue Einstellungen und ihre
   Standardwerte in [DECISIONES.md](DECISIONES.md)).
2. Mach ein manuelles Backup: `docker compose exec db pg_dump -U postgres -d almacen -Fc -f /tmp/antes.dump`
   und kopiere es mit `docker compose cp db:/tmp/antes.dump backups/` aus dem Container.
3. Hol den Code und baue neu:

   ```bash
   git pull
   docker compose up -d --build
   ```

   Beim Start spielt die App die neuen Migrationen ein (jede in ihrer eigenen
   Transaktion, mit einer Sperre, damit nicht zwei Instanzen gleichzeitig migrieren) und
   entzieht der Rolle der App erneut das Recht zu löschen.
4. Prüfen: `curl -sf http://localhost:8080/api/health`,
   `docker compose exec app node dist/cli/check.js` und ein kurzer Durchlauf auf dem
   RF-Terminal.
5. Wenn etwas schiefgeht: Die Migrationen haben keinen „Down“-Schritt. Geh zur
   vorherigen Codeversion zurück und stelle das Backup aus Schritt 2 in einer neuen Datenbank wieder her
   (Abschnitt 2).

Hast du in `apps/server/src/local/` angepasst, kollidieren diese Dateien nicht mit dem
Kern; führe `pnpm test` in deinem Branch aus, bevor du das Image baust.

## 5. Schlüssel, Passwörter und Geheimnisse

Alle liegen in Umgebungsvariablen (`.env` oder dem Secret-Manager deines
Hostings). Nie im Repository und nie im Audit-Log; die CI sucht mit gitleaks
nach Geheimnissen.

### 5.1 API-Schlüssel der Integrationen

`apikey.rotate` erzeugt einen neuen Schlüssel mit denselben Berechtigungen und lässt den
alten nur noch ein paar Stunden gelten, damit du ihn im ERP wechseln kannst, ohne den
Dienst zu unterbrechen. Der Schlüssel wird nur ein einziges Mal angezeigt. Wenn du vermutest, dass er geleakt wurde:
`apikey.revoke` (sofort wirksam) und danach `apikey.create`.

### 5.2 Signaturgeheimnisse der Endpoints

Jeder Endpoint gibt an, in welcher Variable sein HMAC-Geheimnis liegt (`secretEnv`, 16+
Zeichen). Zum Rotieren: Vereinbare die Uhrzeit mit dem Partner, ändere die Variable,
starte die App neu (`docker compose up -d`) und prüfe, ob seine nächste Nachricht
die Signaturprüfung besteht. In der Zwischenzeit bleiben wegen der Signatur abgelehnte Nachrichten mit
Begründung im Posteingang, und der Partner kann sie erneut schicken (die ID verhindert Duplikate).

### 5.3 Passwörter der Datenbank

```bash
docker compose exec db psql -U postgres -d almacen -c "ALTER ROLE wms_app PASSWORD 'nueva-contraseña-larga'"
# WMS_APP_PASSWORD in der .env ändern und die App neu starten
docker compose up -d app
```

Für `POSTGRES_PASSWORD` genauso, mit `ALTER ROLE postgres`. Das Passwort aus der
`.env` wird nur beim allerersten Anlegen der Datenbank verwendet; danach gilt das, was
die Rolle hat.

### 5.4 Benutzer

- Eine Person verlässt das Unternehmen: `user.archive` (ihre Einträge bleiben; sie kann sich nicht mehr anmelden).
- Passwort vergessen: `user.reset_password` (verlangt eine Änderung bei der Anmeldung).
  Eine Passwortänderung widerruft ihre Sitzungen.
- MFA ist standardmäßig für admin Pflicht; erweitere es in
  `security.mfa_required_roles` auf die Schichtleitung.

## 6. Wiederherstellen

| Was passiert ist | Was zu tun ist |
|---|---|
| Ein Erfassungsfehler (Menge, Lagerplatz, Charge) | `movement.correct` auf die Bewegung: erzeugt die verknüpfte Gegenbewegung und zählt sie als menschlichen Fehler, nicht als Fehlmenge |
| Ein Migrationspaket ist schiefgegangen | `import.revert` (mit Freigabe): bucht den Bestand mit Gegenbewegungen zurück und archiviert, was angelegt wurde |
| Eine eigene Regel legt den Betrieb lahm | Pausieren (`rule.set_status` auf `paused`); im Notfall schaltet `rules.enabled = false` alle ab |
| Ein Benutzer wurde gesperrt | Prüfe im Audit-Log, was er getan hat; war es legitim, `user.unfreeze` |
| Eine Integration hat falsche Daten geschickt | Korrigiere die Zuordnung (neue Version) und verarbeite erneut; schon Gebuchtes wird mit den jeweiligen Befehlen korrigiert |
| Das Terminal hat Befehle im Konflikt | Bildschirm Nicht gesendet: Der Server sagt, warum; die Schichtleitung entscheidet |
| Das Audit-Log lässt sich nicht verifizieren oder die Salden stimmen nicht | Vorfall: Sperre den Zugang (Netz trennen oder App anhalten), sichere die Datenbank im aktuellen Zustand, stelle das letzte gute Backup in einer neuen Datenbank wieder her und vergleiche mit `check.js` |
| Der Server ist verloren | Neuer Server, gleiche Codeversion, `.env` aus deinem Secret-Manager, letztes Backup wiederherstellen (Abschnitt 2), `check.js` |
| Der Server wurde verschlüsselt (Ransomware) oder jemand ist als root eingedrungen | Abschnitt 8 |
| Admin-Passwort verloren | Ein anderer Administrator führt `user.reset_password` aus. Eine Hintertür über die Konsole gibt es absichtlich nicht: Deshalb solltest du immer zwei Administratoren haben |

Nach jedem Vorfall: Schreib auf, was passiert ist, was getan wurde und was sich ändert, und
prüfe, ob eine Einstellung oder eine Regel es verhindert hätte.

## 7. Härtung (einmalig, bei der Installation)

Zusammenfassung von [docs/seguridad.md](seguridad.md):

1. Lange, unterschiedliche Passwörter für `POSTGRES_PASSWORD` und `WMS_APP_PASSWORD`.
2. Die App verbindet sich als `wms_app`; `/api/doctor` bestätigt das.
3. Organisation über die Konsole angelegt; `SETUP_TOKEN` leer.
4. HTTPS mit einem Proxy (Caddy, Nginx oder dem deines Hostings) und `TRUST_PROXY=true`
   nur in diesem Fall. Gib Port 5432 nicht ins Internet frei.
5. Verschlüsseltes externes Backup mit eingeschaltetem Object Lock (1.4) und, wenn möglich, PITR (2.2).
6. MFA für alle Beschäftigten mit Berechtigungen der Schichtleitung.
7. Mindestens zwei Administratoren.

## 8. Reaktionsplan bei Vorfällen: wenn der Server verschlüsselt oder übernommen wird

Geschrieben, um unter Zeitdruck befolgt zu werden. Verhandle nicht mit dem Angreifer, bevor du weißt,
ob deine externen Backups taugen (fast immer tun sie das: Genau dafür gibt es sie).

**1. Isolieren (Minuten).**
- Trenne den Server vom Netz (Kabel, Sicherheitsgruppe der Cloud oder
  Netzwerkschnittstelle abschalten). Schalte ihn noch nicht aus, wenn es sich vermeiden lässt: Arbeitsspeicher und
  Prozesse sind Beweismittel.
- Widerrufe von einem ANDEREN Rechner aus, was der Server benutzen konnte: API-Schlüssel der
  Integrationen (`apikey.revoke` in der wiederhergestellten Kopie oder im ERP),
  den Upload-Schlüssel des Buckets (im Panel des Anbieters), Passwörter für
  E-Mail oder VPN, die in der `.env` lagen.
- Informiere den Betrieb: Gearbeitet wird auf Papier oder am Terminal ohne Netz; die
  Befehle der Terminals bleiben in ihrer Warteschlange und werden später gesendet (Bildschirm
  Nicht gesendet).

**2. Beweise sichern.**
- Kopiere, wenn möglich, die Festplatte unverändert (Image), bevor du irgendetwas anfasst. Notiere die
  Uhrzeit, zu der es bemerkt wurde, und was zu sehen war (Erpresserschreiben, Dateien `.encrypted`).
- Stelle nicht auf dem kompromittierten Server wieder her: Er kann weiter infiziert sein.

**3. Auf einem sauberen Server wiederherstellen.**
- Neuer Server, frisch installiertes System, gleiche Codeversion
  (`git checkout <versión>`), `.env` aus deinem Secret-Manager mit
  NEUEN Passwörtern (die alten gelten als gestohlen).
- Lade von deinem Rechner mit dem privaten Schlüssel das letzte gute Backup aus dem
  Bucket herunter und entschlüssle es (Abschnitt 2.3 erledigt beides).
- Dump: `scripts/restaurar-respaldo.sh respaldo.dump almacen` in der neuen Datenbank.
  Mit PITR: `scripts/restaurar-a-un-instante.sh` auf die Minute vor dem ersten
  Anzeichen des Angriffs (Abschnitt 2.2).

**4. Prüfen, bevor du öffnest.**
- `node dist/cli/check.js` (oder `pnpm --filter @almacen/server check`) muss in allen
  drei Zeilen OK melden:
  1. Audit-Kette (`verifyAudit`): ohne Lücken und ohne veränderte Zeilen;
  2. Salden gegen Bewegungen: 0 Abweichungen;
  3. der Benutzer der App hat minimale Berechtigungen.
- Prüfe auf dem Bildschirm **Audit-Log** (oder mit `POST /api/audit/verify`) die letzten
  Aktionen vor dem Ausfall: Gibt es angelegte Benutzer, Rollen oder Schlüssel, die niemand
  kennt? Archiviere sie.
- Prüfe die Alarme `anomaly_*` und `destructive_burst` vor dem Angriff: Sie zeigen,
  mit welchem Benutzer der Angreifer reingekommen ist und seit wann.

**5. Den Betrieb wieder aufnehmen.**
- Ändere die Passwörter aller Administratoren und verlange MFA von allen,
  die Berechtigungen der Schichtleitung haben (`security.mfa_required_roles`).
- Rotiere die Signaturgeheimnisse der Integrationen (5.2) und die API-Schlüssel (5.1);
  bitte die Partner, alles erneut zu schicken, was sie seit dem wiederhergestellten Zeitpunkt geschickt haben (die
  Nachrichten-ID verhindert Duplikate).
- Erfasse im System, was während des Ausfalls auf Papier erledigt wurde.

**6. Danach.**
- Schreib auf, was passiert ist, wann es erkannt wurde, was verloren ging (die Minuten zwischen dem
  wiederhergestellten Zeitpunkt und dem Angriff) und was sich ändert.
- Prüfe, wie der Angreifer reingekommen ist (wiederverwendetes Passwort, offener Port, ungepatchtes
  System), und schließe das, bevor du den Server wieder öffentlich erreichbar machst.

Das verkettete Audit-Log erkennt Änderungen an der App vorbei, aber ein
Angreifer mit dem Eigentümer-Benutzer der Datenbank könnte die ganze Kette neu berechnen.
Deshalb ist der endgültige Vergleich der gegen das unveränderliche Backup: Die aus dem Bucket
wiederhergestellte Kette ist die Version, die der Angreifer nicht anfassen konnte.
