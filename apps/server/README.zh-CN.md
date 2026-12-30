<!-- fuente: apps/server/README.md 72b9fe4fe00a -->
# 服务端（apps/server）

[Español](README.md) · [English](README.en.md) · **简体中文** · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

WMS 的 API、命令总线、worker 和脚本：所有写入数据库的操作都以已注册命令的形式经过这里，并在单个事务中执行。

## 怎样运行

需要 Postgres 16 和 `.env.example` 中的变量（`DATABASE_URL`、`MIGRATION_DATABASE_URL`、`PORT`）。

```bash
pnpm db:migrate                      # 执行迁移
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm --filter @almacen/server dev    # API 在 :8080（自动重载）
pnpm db:seed                         # 带五个仓库的演示数据（可选）
```

## 入口文件

| 文件 | 作用 |
|---|---|
| `src/index.ts` | 启动：执行迁移、启动 API、提供编译好的 Web 并启动 worker |
| `src/core/bus.ts` | 唯一的写入入口：校验、检查权限、事务、幂等、审批和审计 |
| `src/core/registry.ts` | 命令和查询的注册表，分 `core`、`plugin` 和 `local` 三层 |
| `src/modules/index.ts` | 用所有模块组装注册表（`src/modules/*.ts`，每个业务领域一个） |
| `src/core/inventory.ts` | `applyMovement()`：改变库存的唯一方式 |
| `src/core/location-rules.ts` | 什么可以进出一个库位（由 `applyMovement` 调用） |
| `src/http/app.ts` | HTTP 路由：`POST /api/commands/:nombre` 和 `POST /api/queries/:nombre` |
| `src/local/index.ts` | 安装方的定制，不碰核心 |
| `src/db/migrations/` | 编号的 SQL；已发布的绝不修改 |

每个文件夹里放什么：[MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md#dentro-de-appsserversrc)。命令列表：[docs/MAPA.md](../../docs/MAPA.md)。

## 测试

连接真实的 Postgres（会自己建库并执行迁移）。如果同时运行多份副本，请用你自己的数据库名。

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run                  # 全部（串行）
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run test/core.test.ts # 单个
```

`TEST_ADMIN_DATABASE_URL`（默认 `postgres://postgres:postgres@localhost:5432/postgres`）必须能建库。`test/helpers.ts` 里的辅助函数：`createTestEnv`、`run`、`query`、`basicWarehouse`、`makeUser`。每条新命令都要有自己的测试；如果涉及敏感操作，还要有一个权限被拒的反向测试。

文档和测量脚本：`pnpm docs:generate`、`pnpm docs:check`、`pnpm docs:enlaces`、`pnpm docs:diagramas`、`pnpm docs:lectura`、`pnpm docs:costo`、`pnpm bench`。

## 延伸阅读

- [技术手册](../../docs/zh-CN/manuales/tecnico/estandar.md)：架构、总线、数据、添加功能的配方。
- [AGENTS.md](../../AGENTS.md)：不能打破的规则，以及每种改动该去哪个文件。
- [生成的参考文档](../../docs/referencia/README.md)：命令、设置、权限、事件和表。
