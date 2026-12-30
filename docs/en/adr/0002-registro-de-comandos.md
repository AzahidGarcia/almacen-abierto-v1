<!-- fuente: docs/adr/0002-registro-de-comandos.md 11ff4e21f754 -->
# ADR 0002: Central command registry with layers

[Español](../../adr/0002-registro-de-comandos.md) · **English** · [简体中文](../../zh-CN/adr/0002-registro-de-comandos.md) · [日本語](../../ja/adr/0002-registro-de-comandos.md) · [Português](../../pt-BR/adr/0002-registro-de-comandos.md) · [Deutsch](../../de/adr/0002-registro-de-comandos.md)

Date: 2026-12-19 · Status: accepted

## Context
In enterprise WMSs, actions live in a command repository; they're invoked
by name and can be overridden by level. That's what makes it possible to
customize without rewriting, but it's also the source of many broken flows when
a customization skips validations.

## Decision
- Every write is a registered command (`modulo.accion`) with a schema, a permission and a handler.
- UI, API, import, connectors and AI call the same bus.
- Layers `core` → `plugin` → `local`: before/after hooks or replacing the handler.
- Invariants (schema, permissions, scope, non-negative balances, audit) live outside
  the handler and no layer can turn them off.
- Idempotency by key in `command_log`.

## Consequences
A single write path: full traceability and a single security surface.
