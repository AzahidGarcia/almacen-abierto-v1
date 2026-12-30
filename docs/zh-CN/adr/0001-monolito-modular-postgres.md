<!-- fuente: docs/adr/0001-monolito-modular-postgres.md 593b26972b11 -->
# ADR 0001：基于 Postgres 的模块化单体

[Español](../../adr/0001-monolito-modular-postgres.md) · [English](../../en/adr/0001-monolito-modular-postgres.md) · **简体中文** · [日本語](../../ja/adr/0001-monolito-modular-postgres.md) · [Português](../../pt-BR/adr/0001-monolito-modular-postgres.md) · [Deutsch](../../de/adr/0001-monolito-modular-postgres.md)

日期：2026-12-19 · 状态：已采纳

## 背景
大型商业 WMS 用微服务来扩展到成千上万的 SaaS 客户。
almacen-abierto 面向的是自己安装一套的中小企业和中小型 3PL。

## 决定
只有一个部署单元（API + worker + Web 应用），模块按文件夹分开；
Postgres 是唯一必需的基础设施：数据、任务队列和 outbox 都在里面。

## 后果
- 一个容器加一个数据库就能装好；免费套餐或一台迷你主机上都能跑。
- 事务都是本地的：一条命令把变更、库存流水、审计和事件一起写入。
- 将来真要扩展，模块已经分开，事件也已经经由 outbox 发出。
