<!-- fuente: docs/adr/0004-seguridad-como-eje.md 5216f68fecd1 -->
# ADR 0004: Security as the core, not as a phase

[Español](../../adr/0004-seguridad-como-eje.md) · **English** · [简体中文](../../zh-CN/adr/0004-seguridad-como-eje.md) · [日本語](../../ja/adr/0004-seguridad-como-eje.md) · [Português](../../pt-BR/adr/0004-seguridad-como-eje.md) · [Deutsch](../../de/adr/0004-seguridad-como-eje.md)

Date: 2026-12-19 · Status: accepted

## Decision
- The database blocks deletes, even with the app's credentials.
- Destructive or bulk actions: two-person approval.
- Sealed, chained audit log that can be verified.
- CI with dependency auditing, secret scanning and static analysis; a high or critical finding blocks.

Details in [docs/seguridad.md](../seguridad.md).
