<!-- fuente: docs/adr/0006-hospedaje.md bf8b0d882859 -->
# ADR 0006：用 Docker Compose 自行托管，不依赖任何服务商

[Español](../../adr/0006-hospedaje.md) · [English](../../en/adr/0006-hospedaje.md) · **简体中文** · [日本語](../../ja/adr/0006-hospedaje.md) · [Português](../../pt-BR/adr/0006-hospedaje.md) · [Deutsch](../../de/adr/0006-hospedaje.md)

日期：2026-12-19 · 状态：已采纳

## 背景
安装的人可能是一家拿着旧笔记本的店铺、一座在现场有服务器的购物中心，
也可能是一家用云的 3PL。系统保存的是一家企业的库存：丢失库存数据，或被一家服务商绑定，
都是经营风险。WMS 还有持续运行的工作（封存审计、发布事件、读取
EDI 文件夹），所以不适合那种没人访问就让进程休眠的套餐。

## 决定
- 参考安装方式：**Docker Compose**，两个服务
  （`db` Postgres 16，以及包含 API + Web + worker 的 `app`），外加一个可选的 profile
  `backup`，每天做一次 `pg_dump`。CI 就是从零开始测试这种方式
  （`scripts/probar-instalacion.sh`）。
- 镜像以无特权用户运行，并在 `/api/health` 上设有 `HEALTHCHECK`。
- 在自己的服务器、任何云的虚拟机，或托管的 Postgres 上（配好 `DATABASE_URL` 和 `MIGRATION_DATABASE_URL`）
  都一样能用。
- 不使用某一家云的专有服务（队列、对象存储、函数）。Postgres 是唯一的依赖。
- README 列出免费档和低成本的选项，写明它们的真实限制和查阅日期；
  托管在哪里由运维的人决定。

## 后果
- 把系统从一个托管迁到另一个，就是 `pg_dump` 加 `pg_restore`。
- 安装的人负责 HTTPS（代理）、放在服务器之外的备份，以及升级
  （见 docs/OPERACION.md）。
- 让进程休眠或 30 天后删除数据库的免费套餐不能用于生产；README 里明确写了这一点。
