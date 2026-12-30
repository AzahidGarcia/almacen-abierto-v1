<!-- fuente: docs/adr/0001-monolito-modular-postgres.md 593b26972b11 -->
# ADR 0001: Monolito modular sobre Postgres

[Español](../../adr/0001-monolito-modular-postgres.md) · [English](../../en/adr/0001-monolito-modular-postgres.md) · [简体中文](../../zh-CN/adr/0001-monolito-modular-postgres.md) · [日本語](../../ja/adr/0001-monolito-modular-postgres.md) · **Português** · [Deutsch](../../de/adr/0001-monolito-modular-postgres.md)

Data: 2026-12-19 · Status: aceita

## Contexto
Os grandes WMS comerciais usam microsserviços para escalar a milhares de clientes SaaS.
O almacen-abierto mira PMEs e operadores logísticos (3PL) pequenos e médios que instalam a própria cópia.

## Decisão
Uma única implantação (API + worker + app web) com módulos separados por pasta, e
Postgres como a única peça de infraestrutura obrigatória: dados, fila de trabalhos e outbox.

## Consequências
- Instalação em um contêiner e um banco; funciona em plano gratuito ou em um mini PC.
- As transações são locais: um comando grava a alteração, o movimento, a auditoria e o evento juntos.
- Se um dia for preciso escalar, os módulos já estão separados e os eventos já saem pelo outbox.
