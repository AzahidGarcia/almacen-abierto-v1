<!-- fuente: docs/adr/0007-worker-de-trabajos-en-postgres.md cdb2f2dc1f0c -->
# ADR 0007：任务队列和 outbox 放在 Postgres 里，worker 跑在同一个进程中

[Español](../../adr/0007-worker-de-trabajos-en-postgres.md) · [English](../../en/adr/0007-worker-de-trabajos-en-postgres.md) · **简体中文** · [日本語](../../ja/adr/0007-worker-de-trabajos-en-postgres.md) · [Português](../../pt-BR/adr/0007-worker-de-trabajos-en-postgres.md) · [Deutsch](../../de/adr/0007-worker-de-trabajos-en-postgres.md)

日期：2026-12-19 · 状态：已采纳

## 背景
有些工作不应该在请求里完成：带重试地投递 webhook、校验并应用
几万行的迁移批次、重新处理集成消息、封存审计、为 3PL 计费拍
存储快照，以及读取 EDI 文件夹。而一个事件（“订单已发运”）
绝不能为没保存的东西发出去，也不能在已保存后丢失。

考虑过的方案：Redis 加一个队列库、消息代理（RabbitMQ、
Kafka），或者就在同一个 Postgres 里建表。

## 决定
- **Outbox**：`ctx.emit` 在命令的事务内插入 `wms.outbox_event`。
  事件存在，当且仅当变更存在。
- **队列**：`wms.job`，带状态、尝试次数、`run_at` 和最近一次错误。领取方式是
  `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`；多个
  worker 不会冲突。重试间隔逐渐拉长（最长 1 小时），次数用完后进入
  `failed` 状态。
- **worker 跑在同一个进程中**（`worker.ts`），图的是简单；用
  `WORKER_ONLY=true` 可以把它单独拆出来，用 `WORKER=false` 可以在某个进程里关掉它。
- 定时任务用 `registerPeriodic`，订阅者用 `onEvents`。

## 后果
- 只有一样基础设施需要备份、监控和加固。
- 在命令里入队就是用 `ctx.tx` 做一次 `INSERT`：命令回滚，
  任务也就不存在。
- 投递是“至少一次”：消费方必须用
  `X-Almacen-Event-Id` 忽略重复（在集成文档里有说明）。
- 性能足以应付实测的业务量（见 `pnpm bench`）；如果哪天需要每秒几千个事件，
  outbox 已经允许接入消息代理而不用改命令。
