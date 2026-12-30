<!-- fuente: apps/server/README.md 72b9fe4fe00a -->
# Server (apps/server)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

The WMS API, command bus, worker and scripts: everything that writes to the database goes through here as a registered command that runs in a single transaction.

## How to run it

It needs Postgres 16 and the variables in `.env.example` (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `PORT`).

```bash
pnpm db:migrate                      # applies the migrations
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm --filter @almacen/server dev    # API on :8080 (reloads by itself)
pnpm db:seed                         # demo with five warehouses (optional)
```

## Entry files

| File | What it does |
|---|---|
| `src/index.ts` | Startup: migrates, brings up the API, serves the built web app and starts the worker |
| `src/core/bus.ts` | The only door for writing: validates, checks permissions, transaction, idempotency, approvals and audit |
| `src/core/registry.ts` | Registry of commands and queries, with `core`, `plugin` and `local` layers |
| `src/modules/index.ts` | Builds the registry with all the modules (`src/modules/*.ts`, one per area) |
| `src/core/inventory.ts` | `applyMovement()`: the only way to change inventory |
| `src/core/location-rules.ts` | What can go into or out of a location (called by `applyMovement`) |
| `src/http/app.ts` | HTTP routes: `POST /api/commands/:nombre` and `POST /api/queries/:nombre` |
| `src/local/index.ts` | Customizations by whoever installs it, without touching the core |
| `src/db/migrations/` | Numbered SQL; a published one is never edited |

What lives in each folder: [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md#dentro-de-appsserversrc). List of commands: [docs/MAPA.md](../../docs/MAPA.md).

## Tests

Against a real Postgres (it creates and migrates its own database). Use your own database name if several copies run at the same time.

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run                  # all of them (serially)
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run test/core.test.ts # just one
```

`TEST_ADMIN_DATABASE_URL` (by default `postgres://postgres:postgres@localhost:5432/postgres`) must be able to create databases. Helpers in `test/helpers.ts`: `createTestEnv`, `run`, `query`, `basicWarehouse`, `makeUser`. Every new command comes with its test, plus a negative permissions test if it's sensitive.

Documentation and measurement scripts: `pnpm docs:generate`, `pnpm docs:check`, `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm docs:lectura`, `pnpm docs:costo`, `pnpm bench`.

## Read more

- [Technical manual](../../docs/en/manuales/tecnico/estandar.md): architecture, bus, data, recipes for adding things.
- [AGENTS.md](../../AGENTS.md): rules that aren't broken and which file to go to depending on the change.
- [Generated reference](../../docs/referencia/README.md): commands, settings, permissions, events and tables.
