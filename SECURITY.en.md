<!-- fuente: SECURITY.md 50efaf0fcedb -->
# Security policy

[Español](SECURITY.md) · **English** · [简体中文](SECURITY.zh-CN.md) · [日本語](SECURITY.ja.md) · [Português](SECURITY.pt-BR.md) · [Deutsch](SECURITY.de.md)

## Reporting a vulnerability

Don't open a public issue. Write to the project maintainer through a
private channel (GitHub's Security tab → "Report a vulnerability") with:

- what you found and in which version,
- steps to reproduce it,
- the impact you think it has.

We reply within 5 business days at most and agree with you on a
disclosure date once a fix exists.

## What the project guarantees

- The application can't delete operational data: its database role doesn't
  have `DELETE` or `TRUNCATE`, and on top of that every table has triggers that block it.
- Every write goes through the command bus, which checks permission and scope.
- Destructive or bulk actions require approval from a second person.
- The audit log is chained with SHA-256 and can be verified at any time.
- No secret lives in the repository; CI scans for secrets on every push.

The full threat model and the hardening guide are in
[docs/seguridad.md](docs/en/seguridad.md).
