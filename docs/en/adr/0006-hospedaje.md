<!-- fuente: docs/adr/0006-hospedaje.md bf8b0d882859 -->
# ADR 0006: Self-hosting with Docker Compose, without depending on a provider

[Español](../../adr/0006-hospedaje.md) · **English** · [简体中文](../../zh-CN/adr/0006-hospedaje.md) · [日本語](../../ja/adr/0006-hospedaje.md) · [Português](../../pt-BR/adr/0006-hospedaje.md) · [Deutsch](../../de/adr/0006-hospedaje.md)

Date: 2026-12-19 · Status: accepted

## Context
Whoever installs it might be a store with an old laptop, a shopping center
with an on-site server or a 3PL with a cloud. The system holds a company's
inventory: losing it or getting locked into a provider is a business risk.
A WMS also has continuous work (sealing the audit log, publishing events, reading
the EDI folder), so it doesn't fit plans that put the process to sleep when there are no visits.

## Decision
- Reference installation: **Docker Compose** with two services
  (`db` Postgres 16 and `app` with API + web + worker) and an optional
  `backup` profile with a daily `pg_dump`. That's what CI tests from scratch
  (`scripts/probar-instalacion.sh`).
- The image runs as an unprivileged user and has a `HEALTHCHECK` on
  `/api/health`.
- It works the same on your own server, a virtual machine on any cloud
  or a managed Postgres (with `DATABASE_URL` and `MIGRATION_DATABASE_URL`).
- No cloud-proprietary services are used (queues, object
  storage, functions). Postgres is the only dependency.
- The README documents free-tier and low-cost options with their
  real limits and the date they were checked; the decision of where to host belongs to
  whoever runs it.

## Consequences
- Moving the system from one host to another is `pg_dump` and `pg_restore`.
- Whoever installs it is responsible for HTTPS (proxy), off-server backups
  and upgrades (see docs/OPERACION.md).
- Free plans that put the process to sleep or delete the database after 30 days
  aren't fit for production; the README says so explicitly.
