<!-- fuente: docs/adr/0007-worker-de-trabajos-en-postgres.md cdb2f2dc1f0c -->
# ADR 0007: Job queue and outbox in Postgres, with the worker in the same process

[Español](../../adr/0007-worker-de-trabajos-en-postgres.md) · **English** · [简体中文](../../zh-CN/adr/0007-worker-de-trabajos-en-postgres.md) · [日本語](../../ja/adr/0007-worker-de-trabajos-en-postgres.md) · [Português](../../pt-BR/adr/0007-worker-de-trabajos-en-postgres.md) · [Deutsch](../../de/adr/0007-worker-de-trabajos-en-postgres.md)

Date: 2026-12-19 · Status: accepted

## Context
Some work shouldn't happen inside the request: delivering webhooks with
retries, validating and applying migration batches of tens of thousands of rows,
reprocessing integration messages, sealing the audit log, taking storage
snapshots for 3PL billing and reading the EDI folder. And an event ("order
shipped") must never go out for something that wasn't saved, nor get lost if it
was saved.

Options considered: Redis with a queue library, a broker (RabbitMQ,
Kafka), or tables in the same Postgres.

## Decision
- **Outbox**: `ctx.emit` inserts into `wms.outbox_event` inside the
  command's transaction. The event exists if and only if the change exists.
- **Queue**: `wms.job` with status, attempts, `run_at` and last error. Jobs are claimed with
  `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`; several
  workers don't collide. Retries with increasing backoff (up to 1 hour) and a
  `failed` status when attempts run out.
- **Worker in the same process** (`worker.ts`) for simplicity; it's split out with
  `WORKER_ONLY=true` and turned off in a process with `WORKER=false`.
- Periodic tasks with `registerPeriodic` and subscribers with `onEvents`.

## Consequences
- A single piece of infrastructure to back up, monitor and secure.
- Enqueuing from a command is an `INSERT` with `ctx.tx`: if the command is
  rolled back, the job doesn't exist.
- Deliveries are "at least once": consumers must use
  `X-Almacen-Event-Id` to ignore repeats (documented in integrations).
- Performance is enough for the measured volumes (see `pnpm bench`); if
  thousands of events per second are ever needed, the outbox already allows
  plugging in a broker without changing the commands.
