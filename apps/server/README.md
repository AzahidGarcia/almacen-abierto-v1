# Servidor (apps/server)

API, bus de comandos, worker y scripts del WMS: todo lo que escribe en la base pasa por aquí como un comando registrado que corre en una sola transacción.

## Cómo correrlo

Necesita Postgres 16 y las variables de `.env.example` (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `PORT`).

```bash
pnpm db:migrate                      # aplica las migraciones
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm --filter @almacen/server dev    # API en :8080 (recarga sola)
pnpm db:seed                         # demo con cinco almacenes (opcional)
```

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `src/index.ts` | Arranque: migra, levanta la API, sirve la web compilada y arranca el worker |
| `src/core/bus.ts` | La única puerta para escribir: valida, revisa permisos, transacción, idempotencia, aprobaciones y auditoría |
| `src/core/registry.ts` | Registro de comandos y consultas, con capas `core`, `plugin` y `local` |
| `src/modules/index.ts` | Arma el registro con todos los módulos (`src/modules/*.ts`, uno por área) |
| `src/core/inventory.ts` | `applyMovement()`: la única forma de cambiar inventario |
| `src/core/location-rules.ts` | Qué puede entrar o salir de una ubicación (las llama `applyMovement`) |
| `src/http/app.ts` | Rutas HTTP: `POST /api/commands/:nombre` y `POST /api/queries/:nombre` |
| `src/local/index.ts` | Personalizaciones de quien instala, sin tocar el núcleo |
| `src/db/migrations/` | SQL numerado; nunca se edita uno publicado |

Qué vive en cada carpeta: [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md#dentro-de-appsserversrc). Lista de los comandos: [docs/MAPA.md](../../docs/MAPA.md).

## Pruebas

Contra un Postgres real (crea y migra una base propia). Usa tu propio nombre de base si corren varias copias a la vez.

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run                  # todas (en serie)
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run test/core.test.ts # una
```

`TEST_ADMIN_DATABASE_URL` (por defecto `postgres://postgres:postgres@localhost:5432/postgres`) debe poder crear bases. Ayudantes en `test/helpers.ts`: `createTestEnv`, `run`, `query`, `basicWarehouse`, `makeUser`. Cada comando nuevo lleva su prueba, y una negativa de permisos si es sensible.

Scripts de documentación y medición: `pnpm docs:generate`, `pnpm docs:check`, `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm docs:lectura`, `pnpm docs:costo`, `pnpm bench`.

## Leer más

- [Manual técnico](../../docs/manuales/tecnico/estandar.md): arquitectura, bus, datos, recetas para agregar cosas.
- [AGENTS.md](../../AGENTS.md): reglas que no se rompen y a qué archivo ir según el cambio.
- [Referencia generada](../../docs/referencia/README.md): comandos, ajustes, permisos, eventos y tablas.
