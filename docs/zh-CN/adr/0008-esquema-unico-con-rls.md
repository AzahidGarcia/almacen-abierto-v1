<!-- fuente: docs/adr/0008-esquema-unico-con-rls.md 4c49e1b8f164 -->
# ADR 0008：单一 schema，按组织和按货主做 RLS

[Español](../../adr/0008-esquema-unico-con-rls.md) · [English](../../en/adr/0008-esquema-unico-con-rls.md) · **简体中文** · [日本語](../../ja/adr/0008-esquema-unico-con-rls.md) · [Português](../../pt-BR/adr/0008-esquema-unico-con-rls.md) · [Deutsch](../../de/adr/0008-esquema-unico-con-rls.md)

日期：2026-12-19 · 状态：已采纳

## 背景
一套安装里可以有多个组织（演示、同一集团的几家公司、
为多个客户托管的服务商），而在一个组织内，又可以有多个共用仓库的库存货主：
3PL 的客户，或共用装卸区的购物中心里的各家商户。

考虑过的方案：
- 每个组织一个数据库：隔离很强，但迁移、备份和连接数都成倍增加。
- 每个组织一个 schema：同样的问题，规模小一些，而且查询要跨 schema。
- 一个 schema，每张表都有 `org_id`，只在代码里过滤：简单，
  但忘写一个 `WHERE` 就会把别家公司的数据带出来。

## 决定
- **一个 schema `wms`**，每张表都有 `org_id`，并且全部启用 **Row Level Security**
  （`007_rls.sql`，策略 `org_isolation`）。总线在每个事务里设置
  `wms.org_id`；即使代码忘了过滤，数据库也只返回该组织的行。
- **按货主**，用只读的 RESTRICTIVE 策略（`090_owner_rls.sql`），
  在用户被限定为某些货主时生效（`wms.owner_ids`）。
- 命令在数据库层不按货主过滤，因为它们必须看到其他货主的实物，
  才能校验共用库位的容量和混放；按货主的范围在代码里检查
  （`core/owner-scope.ts`，从 `applyMovement` 调用）。
- 每张新表都照搬 `011_import_column_maps.sql` 的模式。

## 后果
- 纵深防御：代码和数据库都做过滤。
- 一次迁移、一份备份、一个连接池。
- 没有 `owner_id` 的子表（订单行、库存分配）只能通过它们的父单据访问，
  而父单据是过滤过的；将来直接读取这些子表的查询必须自己过滤
  （记在 docs/procesos/escalas.md 里）。
- 命令是否也按货主拆分，仍是一项待定决策
  （docs/DECISIONES.md）。
