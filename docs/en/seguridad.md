<!-- fuente: docs/seguridad.md 3ae11f3d552b -->
# Security in almacen-abierto

[Español](../seguridad.md) · **English** · [简体中文](../zh-CN/seguridad.md) · [日本語](../ja/seguridad.md) · [Português](../pt-BR/seguridad.md) · [Deutsch](../de/seguridad.md)

Security isn't a phase of the project: each module closes it out with its own
controls, and CI doesn't let anything be merged into `main` with high or critical findings.

## Threat model

| Threat | Example | Control | Where it lives |
| --- | --- | --- | --- |
| Compromised account | An admin with a leaked password tries to empty a warehouse | No `DELETE` for the app, two-person approval, MFA, freeze on bursts | `001_core.sql`, `core/bus.ts`, `modules/security.ts` |
| Privilege escalation | An operator calls a supervisor command directly | Permission per command and scope per warehouse/owner in the bus; nobody grants more than they have | `core/authz.ts`, `core/bus.ts` |
| Fake or replayed external instruction | Someone resends an order or fabricates one | HMAC signature per connector, idempotency by `message_id`, keys with minimal permissions | `integrations/` (phase 6) |
| Injection | SQL or scripts in imports or EDI | Always-parameterized queries, schema validation, strict CSP | `postgres.js`, `zod`, `http/security.ts` |
| Tampering with history | Erasing the traces of an adjustment | Immutable movement ledger, chained sealed audit log | `001_core.sql`, `core/audit.ts` |
| Ransomware or losing the server | Provider outage, encrypted disk | Backups encrypted with a public key on storage with Object Lock, PITR, tested restore | `scripts/respaldo-externo.sh`, `docker-compose.pitr.yml`, `docs/OPERACION.md`, CI jobs `respaldo`, `respaldo-externo` and `pitr` |
| Exposed secrets | Keys in the repo or in logs | Environment variables only, gitleaks scanning in CI, the password never goes into the audit log | `.env.example`, CI |
| Vulnerable dependencies | Compromised npm package | Exact versions with a lockfile, `pnpm audit` in CI, minimal dependencies, CycloneDX SBOM | `.npmrc`, CI (jobs `security` and `sbom`) |
| AI abuse | A prompt that tries to write | AI off by default, it only proposes commands, read-only reads | `modules/ai.ts` (phase 7) |
| Brute force | Guessing passwords | scrypt, lockout after 5 attempts, per-IP limit, generic message | `http/app.ts` |
| CSRF / clickjacking | Another site triggers actions with the cookie | `SameSite=Strict` cookie + `x-almacen-csrf` header, `frame-ancestors 'none'` | `http/app.ts` |

## If an attacker gets in: what stops them at each level of access

The owner's question: "many warehouses have been hijacked and even had
data deleted, even though the system runs on their own servers; how does this one
defend itself?". The short answer: in layers. Each level of access an attacker
gains runs into a different defense, and the last one (encrypted,
undeletable backups off the server) holds up even if the attacker is root.

Columns: **what stops them today** (with the file that proves it), **what's missing**
(said plainly) and **wave 4** (what was added in this round).

| Attacker | What stops them today | What's missing | Wave 4 |
| --- | --- | --- | --- |
| **With a user's credentials** (a stolen operator or supervisor) | Permission per command and scope per warehouse and owner (`core/authz.ts`, `core/bus.ts`); destructive actions require another person's approval; freeze if they make a burst of destructive actions (`core/bus.ts` › `checkDestructiveRate`); lockout after 5 wrong passwords and per-IP limit (`http/app.ts`, `http/security.ts`); nothing is deleted (triggers `no_delete`/`no_truncate`, `001_core.sql`) | A stolen session stays alive until it expires or is revoked; there's no "new device" check | Unusual activity detector: many adjustments, archives, permission changes, exports or failed sign-ins in a short time leave an alert and a `security.anomaly` event (`core/anomalias.ts`, `170_seguridad_ataques.sql`). Every failed sign-in and every export is recorded in `wms.security_event` |
| **With app administrator access** | MFA required for `admin` (`http/app.ts` › `enforceMfa`); nobody approves what they requested; approving something destructive requires having signed in with MFA (`modules/security.ts` › `approval.decide`); the organization is never left without an administrator; hash-chained audit log (`core/audit.ts`) | An administrator can create a second user and approve with it: that isn't prevented, it's **detected** (permission-change alert) | `security.mfa_required_roles` accepts `"*"` = any role with all permissions, even if it isn't called `admin` (it already ships that way by default); changing an MFA that already works requires the current code, so a stolen session can't replace it; alert on permission changes |
| **With database access using the app's connection** (a stolen `DATABASE_URL` or SQL injection) | The `wms_app` role doesn't have `DELETE` or `TRUNCATE` and doesn't own anything: it can't `DROP`, `ALTER`, or disable triggers; RLS per organization (`007_rls.sql`); immutable movements and failures; the audit log accepts its seal only once | It can `UPDATE` tables the app needs to change (for example balances): that isn't prevented, it's **detected** with `check.js` (balances against movements) and the audit log | `TRIGGER`, `REFERENCES` and `CREATE` on the schemas are also revoked (`db/migrate.ts`); `check.js` and `/api/doctor` check for superuser, table owner, `BYPASSRLS`, `CREATEROLE`/`CREATEDB` and `CREATE` (`core/privilegios-db.ts`); a test that tries all of it (`test/seguridad-ataques.test.ts`) |
| **With the database owner user** (`MIGRATION_DATABASE_URL` or `postgres`) | Triggers stop an accidental `DELETE`; the audit chain exposes rows changed or deleted by hand (`verifyAudit`) | The owner can disable triggers and rewrite everything, even recompute the audit chain (it has no secret key). Anchoring the head of the chain outside the server is still missing | Point-in-time recovery (PITR): with the base backup and the archived WAL you go back to the minute before the attack (`scripts/restaurar-a-un-instante.sh`, `pitr` job) |
| **With root on the server** | Nothing inside the server resists root: that's why the defense is **outside** | — | Backups encrypted with the age **public** key (the server can't decrypt them) and uploaded to S3 with Object Lock in COMPLIANCE mode: not even the account key can delete them before their date (`scripts/respaldo-externo.sh`, `backup-externo` service, `respaldo-externo` job that tries to delete and checks that it can't) |
| **Ransomware that encrypts the disk** | Same as root | Detecting the encryption itself isn't the app's job (an antivirus or the server monitor does that) | Step-by-step response plan in `docs/OPERACION.md` section 8: isolate, restore from the immutable backup (or to a point in time with PITR) on a clean server, verify the audit chain and the balances |
| **Insider who deletes or alters** | Deleting doesn't exist: things are archived; errors are corrected with the linked reverse movement; large adjustments require approval; everything is in the audit log with who and when | Someone with permission can make many small adjustments below the approval threshold | The detector counts adjustments and archives across the whole organization, regardless of the size of each one, and warns; bulk exports too |
| **Fake integration** (someone sends orders in the ERP's name) | API key per connector with minimal permissions and tied to its endpoint; HMAC signature compared in constant time (`security/crypto.ts` › `safeEqual`) with a 5-minute window; idempotency by `message_id`; a mapping can't point to a destructive command (`modules/integrations.ts`) | The signature (v1) doesn't cover the message identifier: a version 2 signature should include it | Anti-replay: a signature already used isn't accepted with a different identifier (`signature_sha256` column with a unique index) |
| **Compromised dependency** | Lockfile with exact versions, `pnpm audit` in CI, semgrep, gitleaks | Signing and provenance of the Docker image | CycloneDX SBOM on every CI run (`sbom-cyclonedx` artifact): with it you can answer "do we have the compromised version installed?" in minutes |

### Unusual activity detection

It runs every minute in the worker. It counts, within the
`security.anomaly_window_minutes` window (15 min by default), per organization:

| Setting (threshold) | Default | What it counts |
| --- | --- | --- |
| `security.anomaly_max_adjustments` | 40 | `inventory.adjust*`, `movement.correct`, `count.apply_variances` |
| `security.anomaly_max_archives` | 20 | Any `*.archive` or `*_archive` command |
| `security.anomaly_max_permission_changes` | 10 | Users, roles, scope, API keys and `setting.*` |
| `security.anomaly_max_exports` | 15 | Report exports (Excel/CSV) |
| `security.anomaly_max_failed_logins` | 20 | Failed sign-in attempts (password, nonexistent user, locked out, wrong MFA) |

When a threshold is crossed, it creates an alert in **Security** (with who did the most of
those actions) and a `security.anomaly` event in the outbox. Subscribe a
webhook to that event so the warning leaves the server (email, chat,
SIEM): that way it arrives even if the attacker controls the app. It doesn't repeat the alert
while there's an open one of the same type. `0` turns a check off. The
`view.security_activity` query shows the current counts against their thresholds.

### Backups the attacker can't delete

See `docs/OPERACION.md` sections 1.4 (off-site backup) and 2.2 (PITR). The
3-2-1 rule: three copies, on two different media, one off-site; here the off-site
one is also immutable and encrypted with a key the server doesn't have.

## Controls per layer

**Database**
- Two roles: the schema owner (only migrates) and `wms_app` (the app), without `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` or `CREATE`, and without owning anything (it can't `DROP`, `ALTER` or disable triggers).
- `no_delete` and `no_truncate` triggers on every table: not even the owner can delete without deliberately disabling them.
- `inventory_movement` and `command_failure` reject `UPDATE`; `audit_log` accepts its seal only once.
- Balances with `CHECK (qty >= 0)` and `allocated_qty <= qty`.

**Application**
- Centralized authorization in the bus: no endpoint writes outside it.
- Four-eyes rule: `approval_request` prevents the requester from approving.
- Automatic freeze if a user performs more than `SECURITY_DESTRUCTIVE_MAX` destructive actions within `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`.
- MFA (TOTP) required for the roles in `security.mfa_required_roles` (by default `admin` and `*`, which is any role with all permissions).
- Unusual activity alerts (see above) on top of the burst freeze.
- Sessions with a random token stored as a hash; they expire and are revoked when the password changes.
  The organization sets the duration (`security.session_hours`, 1 to 24 h) and the person can
  extend their own session from the advance warning (accessibility, WCAG 2.2.1), but never beyond
  7 days from when they signed in; each extension is audited (`auth.session_extend`).

**HTTP**
- Strict CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS in production.
- Body size limit and per-IP request limit; a special limit on login.

**CI**
- Negative permission tests (`apps/server/test`).
- `pnpm audit --prod --audit-level high`.
- gitleaks (secrets) and semgrep (TypeScript, Node, SQL injection, secrets).
- CycloneDX SBOM (`sbom` job), an off-site backup with Object Lock that tries to delete itself (`respaldo-externo`) and point-in-time recovery (`pitr`).

## Hardening guide for whoever installs it

1. Use long, distinct passwords in `.env` for `POSTGRES_PASSWORD` and `WMS_APP_PASSWORD`.
2. The app must connect as `wms_app`. Check in **Security → Installation diagnostics** (`GET /api/doctor`) that it says it can't delete.
3. Create the organization from the console (`pnpm org:create`); leave `SETUP_TOKEN` empty.
4. Put the app behind HTTPS (Caddy, Nginx or your hosting's proxy) and set `TRUST_PROXY=true` only in that case.
5. Turn on the encrypted off-site backup with Object Lock (`--profile backup-externo`) and, if you can, PITR (`docker-compose.pitr.yml`). Verify the restore every month from another machine (`scripts/verificar-respaldo-externo.sh`).
6. Turn on MFA for all staff with supervisor permissions.
7. Review the security alerts every week and subscribe a webhook to `security.anomaly` to receive them outside the server.
8. If you want the app to tell you about new versions (with security patches), set `UPDATE_CHECK_URL` to an https address that publishes the latest version; the notice shows up in **Security**. It's off by default: without that variable the server doesn't call out to the internet.
