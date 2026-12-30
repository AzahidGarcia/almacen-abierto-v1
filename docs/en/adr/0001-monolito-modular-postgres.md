<!-- fuente: docs/adr/0001-monolito-modular-postgres.md 593b26972b11 -->
# ADR 0001: Modular monolith on Postgres

[Español](../../adr/0001-monolito-modular-postgres.md) · **English** · [简体中文](../../zh-CN/adr/0001-monolito-modular-postgres.md) · [日本語](../../ja/adr/0001-monolito-modular-postgres.md) · [Português](../../pt-BR/adr/0001-monolito-modular-postgres.md) · [Deutsch](../../de/adr/0001-monolito-modular-postgres.md)

Date: 2026-12-19 · Status: accepted

## Context
Large commercial WMSs use microservices to scale to thousands of SaaS customers.
almacen-abierto targets SMBs and small and mid-sized 3PLs that install their own copy.

## Decision
A single deployment (API + worker + web app) with modules separated by folder, and
Postgres as the only required piece of infrastructure: data, job queue and outbox.

## Consequences
- Installation is one container and one database; it runs on a free tier or on a mini PC.
- Transactions are local: a command writes the change, the movement, the audit entry and the event together.
- If scaling is ever needed, the modules are already separated and events already go out through the outbox.
