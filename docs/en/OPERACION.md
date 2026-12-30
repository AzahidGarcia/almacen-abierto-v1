<!-- fuente: docs/OPERACION.md 394c5566ff5a -->
# Running in production

[Español](../OPERACION.md) · **English** · [简体中文](../zh-CN/OPERACION.md) · [日本語](../ja/OPERACION.md) · [Português](../pt-BR/OPERACION.md) · [Deutsch](../de/OPERACION.md)

## At a glance

- **What it is:** a guide for keeping an installation running in production: backups, restoring and proving the backup works, monitoring, upgrading, rotating keys, recovering and responding to an incident.
- **Who it's for:** whoever runs the server; review it once a month and after every incident.
- **Go straight to:** [1.4 Encrypted, undeletable off-site backup](#14-encrypted-undeletable-off-site-backup-recommended) · [2. Restore](#2-restore-and-prove-the-backup-works) · [3. Monitoring](#3-monitoring) · [4. Upgrade](#4-upgrade) · [8. If the server is encrypted or taken over](#8-incident-response-plan-if-the-server-is-encrypted-or-taken-over)

A guide for whoever maintains an almacen-abierto installation: backups,
upgrades, monitoring, key rotation and recovery. Review it once
a month and after any incident. It assumes the reference installation
with Docker Compose from the [README](../../README.en.md#install-without-coding-docker-compose);
with other hosting the commands change, the idea doesn't.

Short routine:

| Every | What | Section |
|---|---|---|
| Day | Last night's backup exists and left the server (encrypted and locked) | 1 |
| Week | Unusual activity alerts (`security.anomaly`) | 3.2 |
| Week | Security alerts, failed jobs, failed integration messages | 3 |
| Month | Restore the latest off-site backup from ANOTHER machine (`scripts/verificar-respaldo-externo.sh`) | 2 |
| Month | Verify the audit chain | 3.3 |
| Each new version | Upgrade following section 4 | 4 |
| Every 90 days or when someone leaves | Rotate keys and passwords | 5 |

## 1. Backups

### 1.1 Daily backup with Docker Compose

`docker-compose.yml` includes a `backup` service in a separate profile. Every 24 h
it runs `pg_dump -Fc` of the whole database to `./backups/almacen-AAAAMMDD-HHMM.dump` (YYYYMMDD-HHMM) and
removes files older than 14 days.

```bash
docker compose --profile backup up -d     # turn it on (it keeps running)
ls -lh backups/                            # check that there's one from today
```

A single `pg_dump` backs up everything that matters: data, balances, movements,
sealed audit log, job queue and pending events. There are no files
outside the database except the EDI folder (`EDI_INBOX_DIR`), which is already a copy of what
the partners send.

### 1.2 Getting it off the server

A backup on the same disk doesn't protect you from a lost server or from
ransomware. The recommended option is the automatic service in section 1.4
(encrypted with a public key and locked against deletion). If you don't have it
yet, at least copy it encrypted to another place every day:

```bash
gpg --symmetric --cipher-algo AES256 -o almacen-$(date +%F).dump.gpg backups/almacen-$(date +%Y%m%d)-*.dump
# and upload it to external storage with your tool of choice (rclone, rsync, scp)
```

- Keep the encryption password in a password manager; without it the
  backup can't be opened.
- Keep at least 7 daily, 4 weekly and 3 monthly backups.
- The backup contains customer names, addresses and users: never put it in a
  repository, a chat or a shared folder unencrypted.

### 1.3 Hosting with a managed Postgres

If the database is managed (Neon, a Postgres from your cloud), use its backups and
also your own `pg_dump` outside the provider: free plans often have no
scheduled backups or have recovery windows of hours.

### 1.4 Encrypted, undeletable off-site backup (recommended)

The backup from 1.1 lives on the same server: if an attacker gets in as root
or ransomware encrypts the disk, it takes that too. The
`backup-externo` service solves this with two locks the server can't open:

1. **Public-key encryption (age).** The server only has the public
   key: it can encrypt, not decrypt. You keep the private key offline
   (password manager, a USB drive in a safe, paper).
2. **Object Lock in COMPLIANCE mode.** Each file is uploaded with a retention
   date; until that date nobody can delete or change it, not even with the
   account's master key. It works with Backblaze B2, Wasabi, AWS S3 or a
   MinIO in another building.

Set it up once (from your computer, not from the server):

```bash
age-keygen -o almacen-respaldos.key    # prints "Public key: age1..."
# Keep almacen-respaldos.key OFF the server. Without it nothing can be decrypted.
```

At your storage provider:

- Create a bucket **with Object Lock turned on** (it can only be done when creating it).
- Create an access key for the server that **can only upload**
  (in B2: capabilities `writeFiles` and `writeFileRetentions`, without `deleteFiles`;
  in AWS: `s3:PutObject` and `s3:PutObjectRetention`, without `s3:DeleteObject*` or
  `s3:PutBucketObjectLockConfiguration`).
- Create another **read-only** key for verifying (section 2); that one doesn't go on the server.

In the server's `.env` (see `.env.example`): `BACKUP_AGE_RECIPIENTS` (the public
key `age1...`), `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION`,
`BACKUP_S3_ACCESS_KEY_ID`, `BACKUP_S3_SECRET_ACCESS_KEY` and
`BACKUP_RETENTION_DAYS` (35 by default). Then:

```bash
docker compose --profile backup --profile backup-externo up -d
docker compose logs backup-externo     # it must say "subido ... bloqueado hasta ..." (uploaded ... locked until ...)
```

It uploads an encrypted `pg_dump` every 24 h to `dumps/`. If the bucket doesn't have Object
Lock, the upload fails on purpose: it's better to find out than to have a deletable
backup. To recover to an exact minute, add PITR (section 2.2).

**The 3-2-1 rule.** Three copies of the data (the live database, the local backup from
1.1 and the off-site one), on two different media (the server's disk and
object storage), one of them off-site. Here the off-site one
is also immutable and encrypted, which is what makes it useful against
ransomware: an attacker who encrypts or wipes the server can't reach that copy.

## 2. Restore (and prove the backup works)

A backup that has never been restored isn't tested. CI tests it on every
change (`respaldo` job); you test it every month with your data.

### 2.1 Restoring a dump

`scripts/restaurar-respaldo.sh` **always restores into a new database** (it never
writes over an existing one) and at the end runs the integrity check.

With Docker Compose:

```bash
docker compose cp backups/almacen-20261219-0300.dump db:/tmp/r.dump
docker compose exec db createdb -U postgres almacen_restaurada
docker compose exec db pg_restore -U postgres -d almacen_restaurada --exit-on-error /tmp/r.dump
docker compose exec app sh -c 'DATABASE_URL=postgres://wms_app:$WMS_APP_PASSWORD@db:5432/almacen_restaurada node dist/cli/check.js'
```

The check (`check.js`) must say `OK` on three lines:

1. Audit chain with no gaps or altered rows.
2. Balances against movements: 0 differences.
3. The app user can't delete or truncate tables.

To **put the restored database into production** (after an incident): stop
the app, change `DATABASE_URL` and `MIGRATION_DATABASE_URL` to the restored database
(or rename it), start it and run `check.js` again. The Postgres
tools must be the same version as the server (16).

### 2.2 Point-in-time recovery (PITR)

A daily dump takes you back to last night. If the attack was at 14:05, with PITR
you go back to 14:04 and only lose one minute.

Turning it on with Docker Compose (in addition to 1.4):

```bash
docker compose -f docker-compose.yml -f docker-compose.pitr.yml --profile backup-externo up -d
```

With that, Postgres archives the WAL (the log of every change) to the
`wal-archive` volume at least every 5 minutes, and `backup-externo` uploads each
encrypted segment to `wal/` and a daily base backup to `base/`, all with Object Lock.
If you installed before this change, the `docker/postgres-pitr/pg_hba.conf` file
already includes the replication line `pg_basebackup` needs; you don't have to touch
the database.

Restoring to a point in time (on a clean server, never on top of the original):

```bash
# 1. Download from the bucket the most recent base backup BEFORE the point in time, and the WAL from that day on.
# 2. Decrypt them with your private key:
age -d -i almacen-respaldos.key -o base.tar base/almacen-20261223-030000.tar.age
mkdir wal && for f in wal-cifrado/*.age; do age -d -i almacen-respaldos.key -o "wal/$(basename "$f" .age)" "$f"; done
# 3. Bring up a copy at that point in time (Postgres 16 installed; run as the postgres user):
scripts/restaurar-a-un-instante.sh base.tar wal '2026-12-23 14:04:00-06' /srv/restaurada 55433
# 4. Check: psql -h /srv/restaurada -p 55433 -U postgres -d almacen
#    and run check.js against that database before putting it into production.
```

CI's `pitr` job does all of this on every change with a test
database: it creates data, takes a base backup, simulates an attack (`DROP TABLE` and
an `UPDATE` of balances), restores to the moment before and compares counts
(`scripts/prueba-pitr.sh`). You can run it the same way on your test server.

### 2.3 Verifying the off-site backup every month

From a machine that is NOT the server (the only one that has the private key):

```bash
BACKUP_AGE_IDENTITY=almacen-respaldos.key BACKUP_S3_BUCKET=... BACKUP_S3_ENDPOINT=... \
AWS_ACCESS_KEY_ID=<llave de solo lectura> AWS_SECRET_ACCESS_KEY=... \
PGHOST=localhost PGUSER=postgres PGPASSWORD=... \
scripts/verificar-respaldo-externo.sh
```

(On the third line, put the read-only key.) It checks that the latest backup is still locked, decrypts it, restores it into a
new database and runs the three `check.js` checks. CI's
`respaldo-externo` job does the same against a MinIO with Object Lock and
also tries to delete the backup with the server's credentials to
prove that it can't.

## 3. Monitoring

### 3.1 Health

- `GET /api/health` responds `{ "ok": true }` if the app and the database respond.
  The image already has a `HEALTHCHECK` on that route; connect it to your external monitor
  (any service that makes a request every minute and alerts if it fails).
- `GET /api/doctor` (with the `view.security_alerts` permission) warns if the app
  connects with a user that can delete, as a superuser, or if there's a
  `SETUP_TOKEN` set. It also says which observability is turned on and, in
  production, warns if `/metrics` doesn't require `METRICS_TOKEN`.
- `GET /metrics` (Prometheus format, with `METRICS_TOKEN`): latency per
  command, errors, outbox and job queue, and worker health. With
  `docker compose --profile observabilidad up -d` you get Prometheus, Grafana
  with a ready-made dashboard and Jaeger for traces
  ([technical manual, 16.2](manuales/tecnico/estandar.md#162-observability)).

### 3.2 What to check every week

| Where | What to look for | What to do |
|---|---|---|
| **Errors** screen (`support.view`) | Repeating failures (count, last time), errors from the web app, the RF scanner and the equipment gateway | Look up the trace code ([administration manual, 17.4](manuales/administracion/estandar.md#174-find-an-error-with-the-trace-code)); once it's fixed, **Resolve** |
| **Security** screen (`view.security_alerts`) | Users frozen for a burst of destructive actions, revoked keys, `anomaly_*` alerts (many adjustments, archives, permission changes, exports or failed sign-ins) | Check what they did in Audit; if it was legitimate, `user.unfreeze` or `security_alert.resolve`; if not, section 8 |
| **Integrations** screen (`view.inbox`) | Failed messages and their reason | Fix the mapping or the data and `integration.reprocess` |
| `view.webhooks` | Subscriptions that are failing | Check the destination's URL and certificate |
| **Not sent** screen on each terminal | Commands left in conflict while offline | Have supervisors review them; they're never lost silently |
| **Approvals** screen | Old requests not yet decided | Decide or reject |
| Database, `wms.job` table | Jobs in `failed` | See `last_error`; most are webhooks to destinations that are down |
| Database, `wms.outbox_event` table | Events without `published_at` from more than a few minutes ago | The worker is stopped or a subscriber is failing: check the log |

Useful queries (as the database owner, read-only):

```sql
SELECT kind, status, count(*) FROM wms.job GROUP BY 1, 2 ORDER BY 1, 2;
SELECT count(*) AS sin_publicar, min(created_at) AS desde FROM wms.outbox_event WHERE published_at IS NULL;
SELECT command_name, error_code, count(*) FROM wms.command_failure
  WHERE created_at > now() - interval '7 days' GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20;
```

The last one says which commands fail most and why: the same `invalid` repeated
is usually a screen or an integration sending a bad value.

### 3.3 Audit

Verify the chain from the **Audit** screen or with
`POST /api/audit/verify`. If it says a row doesn't match its hash, someone
changed the database outside the app: treat it as a security incident (section 8).

### 3.4 Logs

The app writes one JSON line per event to standard output
(`docker compose logs app`): time, level, message, trace code
(`traceId`), organization, user (internal id), command, duration and
result. Unexpected errors go out with their details in the log and with a
generic message and their **Trace code** to the user. Passwords, tokens,
emails and whatever the person entered are never written.

To see everything about an action someone reported:

```bash
docker compose logs app | grep 4f3a9c1e      # the code they read out to you (or the full one)
docker compose logs app | grep '"level":"error"'
```

At the `info` level (the normal one), rejections, failures and slow commands
are logged (`comando_lento`, 500 ms or more; `LOG_SLOW_COMMAND_MS`).
`LOG_LEVEL=debug` adds every command, request and query (a lot of volume and
somewhat slower: only for investigating); `LOG_LEVEL=warn` keeps only warnings and errors; `LOG_FORMAT=texto`
makes it readable in a terminal.

## 4. Upgrade

1. Read the new version's notes (migrations, new settings and their
   default values in [DECISIONES.md](DECISIONES.md)).
2. Take a manual backup: `docker compose exec db pg_dump -U postgres -d almacen -Fc -f /tmp/antes.dump`
   and copy it out of the container with `docker compose cp db:/tmp/antes.dump backups/`.
3. Pull the code and rebuild:

   ```bash
   git pull
   docker compose up -d --build
   ```

   On startup, the app applies the new migrations (each one in its own
   transaction, with a lock so two instances don't migrate at the same time) and
   removes the delete permission from the app's role again.
4. Check: `curl -sf http://localhost:8080/api/health`,
   `docker compose exec app node dist/cli/check.js` and a short walk-through on the
   RF terminal.
5. If something goes wrong: migrations have no "down". Go back to the previous version
   of the code and restore the backup from step 2 into a new database
   (section 2).

If you customized in `apps/server/src/local/`, those files don't collide with the
core; run `pnpm test` on your branch before building the image.

## 5. Keys, passwords and secrets

They all live in environment variables (`.env` or your hosting's secrets
manager). Never in the repository or in the audit log; CI looks for secrets
with gitleaks.

### 5.1 Integration API keys

`apikey.rotate` creates a new key with the same permissions and keeps the
old one alive for only a few hours, so you can change it in the ERP without interrupting
service. The key is shown only once. If you suspect it leaked:
`apikey.revoke` (immediate effect) and then `apikey.create`.

### 5.2 Endpoint signing secrets

Each endpoint says which variable holds its HMAC secret (`secretEnv`, 16+
characters). To rotate it: agree on a time with the partner, change the variable,
restart the app (`docker compose up -d`) and confirm that their next message
passes the signature check. In the meantime, messages rejected for their signature stay in the
inbox with the reason and the partner can resend them (the id prevents duplicates).

### 5.3 Database passwords

```bash
docker compose exec db psql -U postgres -d almacen -c "ALTER ROLE wms_app PASSWORD 'nueva-contraseña-larga'"
# change WMS_APP_PASSWORD in .env and restart the app
docker compose up -d app
```

The same for `POSTGRES_PASSWORD`, with `ALTER ROLE postgres`. The password in
`.env` is only used when the database is first created; after that, the role's
password is the one that counts.

### 5.4 Users

- Someone who leaves: `user.archive` (their records stay; they can't sign in).
- Forgotten password: `user.reset_password` (it asks them to change it at sign-in).
  Changing the password revokes their sessions.
- MFA required for admin by default; extend it to supervisors in
  `security.mfa_required_roles`.

## 6. Recover

| What happened | What to do |
|---|---|
| An entry error (quantity, location, lot) | `movement.correct` on the movement: it creates the linked reverse and counts it as human error, not as a shortage |
| A migration batch went wrong | `import.revert` (with approval): it returns the inventory through reverse movements and archives what was created |
| A custom rule is stopping operations | Pause it (`rule.set_status` to `paused`); in an emergency, `rules.enabled = false` turns them all off |
| A user was frozen | Check in Audit what they did; if it was legitimate, `user.unfreeze` |
| An integration sent bad data | Fix the mapping (new version) and reprocess; whatever was already applied is corrected with its commands |
| The terminal has commands in conflict | Not sent screen: the server says why; supervisors decide |
| The audit doesn't verify or the balances don't add up | Incident: freeze access (cut the network or stop the app), back up the database as it is, restore the last good backup into a new database and compare with `check.js` |
| The server was lost | New server, same code version, `.env` from your secrets manager, restore the latest backup (section 2), `check.js` |
| The server was encrypted (ransomware) or someone got in as root | Section 8 |
| Lost admin password | Another administrator runs `user.reset_password`. On purpose there's no console back door: that's why it's best to always have two administrators |

After any incident: write down what happened, what was done and what changes, and
check whether a setting or a rule would have prevented it.

## 7. Hardening (once, when installing)

Summary of [docs/seguridad.md](seguridad.md):

1. Long, distinct passwords for `POSTGRES_PASSWORD` and `WMS_APP_PASSWORD`.
2. The app connects as `wms_app`; `/api/doctor` confirms it.
3. Organization created from the console; `SETUP_TOKEN` empty.
4. HTTPS with a proxy (Caddy, Nginx or your hosting's) and `TRUST_PROXY=true`
   only in that case. Don't expose port 5432 to the internet.
5. Encrypted off-site backup with Object Lock turned on (1.4) and, if you can, PITR (2.2).
6. MFA for all staff with supervisor permissions.
7. At least two administrators.

## 8. Incident response plan: if the server is encrypted or taken over

Written to be followed in a hurry. Don't negotiate with the attacker before you know
whether your off-site backups work (they almost always do: that's why they exist).

**1. Isolate (minutes).**
- Disconnect the server from the network (cable, cloud security group, or
  shut down the interface). Don't power it off yet if you can avoid it: memory and
  processes are evidence.
- From ANOTHER machine, revoke what the server could use: integration
  API keys (`apikey.revoke` on the restored copy or in the ERP),
  the bucket's upload key (in the provider's console), email
  or VPN passwords that lived in `.env`.
- Let operations know: work continues on paper or on the offline terminal; the
  terminals' commands stay in their queue and are sent later (Not sent
  screen).

**2. Preserve evidence.**
- If you can, copy the disk as it is (an image) before touching anything. Write down the
  time it was noticed and what was seen (ransom note, `.encrypted` files).
- Don't restore on top of the compromised server: it may still be infected.

**3. Restore on a clean server.**
- New server, freshly installed system, same code version
  (`git checkout <versión>`), `.env` from your secrets manager with
  NEW passwords (the old ones are considered stolen).
- From your machine with the private key, download the last good backup from the
  bucket and decrypt it (section 2.3 does both).
- Dump: `scripts/restaurar-respaldo.sh respaldo.dump almacen` into the new database.
  With PITR: `scripts/restaurar-a-un-instante.sh` to the minute before the first
  sign of the attack (section 2.2).

**4. Verify before opening.**
- `node dist/cli/check.js` (or `pnpm --filter @almacen/server check`) must give
  OK on all three lines:
  1. audit chain (`verifyAudit`): no gaps or altered rows;
  2. balances against movements: 0 differences;
  3. the app user has minimal permissions.
- On the **Audit** screen (or `POST /api/audit/verify`), review the last
  actions before the cutoff: are there users, roles or keys that nobody
  recognizes? Archive them.
- Review the `anomaly_*` and `destructive_burst` alerts before the attack: they tell you
  which user they got in with and since when.

**5. Get back to operating.**
- Change all administrators' passwords and require MFA for everyone
  with supervisor permissions (`security.mfa_required_roles`).
- Rotate the integration signing secrets (5.2) and the API keys (5.1);
  ask partners to resend what they sent since the restored time (the
  message identifier prevents duplicates).
- Enter into the system what was done on paper during the outage.

**6. Afterwards.**
- Write down what happened, when it was detected, what was lost (the minutes between the
  restored point and the attack) and what changes.
- Find out how they got in (reused password, exposed port, unpatched
  system) and close it before putting the server back online.

The chained audit log detects changes made outside the app, but an
attacker with the database owner user could recompute the whole chain.
That's why the definitive comparison is against the immutable backup: the chain
restored from the bucket is the version the attacker couldn't touch.
