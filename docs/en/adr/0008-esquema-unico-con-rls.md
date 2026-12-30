<!-- fuente: docs/adr/0008-esquema-unico-con-rls.md 4c49e1b8f164 -->
# ADR 0008: A single schema with RLS per organization and per owner

[Español](../../adr/0008-esquema-unico-con-rls.md) · **English** · [简体中文](../../zh-CN/adr/0008-esquema-unico-con-rls.md) · [日本語](../../ja/adr/0008-esquema-unico-con-rls.md) · [Português](../../pt-BR/adr/0008-esquema-unico-con-rls.md) · [Deutsch](../../de/adr/0008-esquema-unico-con-rls.md)

Date: 2026-12-19 · Status: accepted

## Context
An installation can have several organizations (demos, companies in a
group, a provider hosting several customers) and, within an
organization, several inventory owners sharing a warehouse: a 3PL's
clients or the tenants of a shopping center with a shared dock.

Options considered:
- One database per organization: strong isolation, but migrations, backups and
  connections multiply.
- One schema per organization: the same on a smaller scale, plus queries that cross
  schemas.
- One schema with `org_id` on every table and filtering only in code: simple,
  but a forgotten `WHERE` leaks another company's data.

## Decision
- **One `wms` schema**, `org_id` on every table and **Row Level Security** on
  all of them (`007_rls.sql`, policy `org_isolation`). The bus sets
  `wms.org_id` in each transaction; the database returns only that
  organization's rows even if the code forgets to filter.
- **Per owner**, read-only RESTRICTIVE policies (`090_owner_rls.sql`)
  that apply when the user is limited to certain owners (`wms.owner_ids`).
- Commands don't filter by owner in the database, because they need to see other owners'
  physical stock to validate capacity and mixing in a shared location; the
  per-owner scope is checked in code (`core/owner-scope.ts`, from
  `applyMovement`).
- Every new table copies the pattern in `011_import_column_maps.sql`.

## Consequences
- Defense in depth: both code and database filter.
- A single migration, a single backup and a single connection pool.
- Child tables (order lines, allocations) without `owner_id` are reached
  only through their parent document, which is filtered; a future query that
  reads them directly must filter (noted in docs/procesos/escalas.md).
- Also separating commands by owner remains an open decision
  (docs/DECISIONES.md).
