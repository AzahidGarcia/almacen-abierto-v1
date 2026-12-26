# AGENTS.md · almacen-abierto

WMS libre (Apache-2.0). Monorepo pnpm, Node 22, servidor Hono + Postgres. Qué vive dónde: [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md); índice de docs: [llms.txt](llms.txt); cada paquete de `apps/` trae un README de una pantalla.

## Reglas que no se rompen

1. **Toda escritura es un comando** registrado en `apps/server/src/modules/` que corre el bus (`apps/server/src/core/bus.ts`): una transacción con permisos, auditoría, outbox, idempotencia y aprobaciones.
2. **El inventario se mueve, no se edita**: solo `applyMovement()` de `apps/server/src/core/inventory.ts`; los movimientos son inmutables.
3. **Nada se borra**: nunca `DELETE` ni `TRUNCATE` en la app; archiva (`archived_at`) o corrige con `movement.correct`.
4. **SQL parametrizado** con plantillas `sql` de postgres.js; `sql.unsafe` solo en migraciones con valores validados.
5. **Secretos solo por variables de entorno**: nunca en el repo, los logs ni la auditoría.
6. **Migraciones numeradas** en `apps/server/src/db/migrations/` (`NNN_nombre.sql`); nunca edites una publicada, crea otra.
7. **El motor RF está copiado tal cual** en `apps/server/src/modules/rf-engine.ts` y `apps/web/src/rf/engine.ts`: si cambias uno, copia el otro (`apps/server/test/rf-pasos.test.ts` lo revisa).
8. **Lo generado no se edita a mano**: `docs/MAPA.md`, `docs/openapi.json`, `docs/referencia/`, `docs/CAMBIOS.md`, `MAPA-DEL-REPO.md`, `llms.txt` y las regiones entre marcas `<!-- x:inicio -->`. Se rehacen con `pnpm docs:generate`.
9. **Cada comando nuevo lleva prueba** en `apps/server/test/`, y una negativa de permisos si toca algo sensible.
10. **Nada a `main` con CI en rojo.** Código sencillo y comentado en español (nombres en inglés); personalizaciones de una instalación en `apps/server/src/local/index.ts`, no en el núcleo.
11. **Autoría de los commits**: autor `Adrian Azahid García Galicia <92194706+AzahidGarcia@users.noreply.github.com>`; si una IA ayudó, su línea `Co-Authored-By` va al final del mensaje.

## Comandos

| Para | Corre |
|---|---|
| Instalar | `pnpm install --frozen-lockfile` |
| Tipos y estilo | `pnpm -r typecheck` y `pnpm lint` |
| Pruebas del servidor | `cd apps/server && TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run` (para uno solo, agrega su ruta dentro de `apps/server/test/`) |
| Pruebas de otro paquete | `pnpm --filter @almacen/terminal test` (igual con `gateway`, `device-sdk`, `web`) |
| Docs generadas | `pnpm docs:generate` si cambiaste comandos, ajustes, migraciones o un README de paquete; `pnpm docs:check` las revisa |
| Revisar docs | `pnpm docs:enlaces`, `pnpm docs:diagramas` (cada bloque Mermaid compila) y `pnpm docs:lectura` |
| Todo lo del CI, local | `scripts/puerta-local.sh` (lo mismo que revisa el CI, sin gastar minutos de Actions) |
| Levantar | `docker compose up -d db`, `pnpm db:migrate`, `pnpm dev` (API :8080, web :5173), demo con `pnpm db:seed` |

Las pruebas usan un Postgres real: `TEST_ADMIN_DATABASE_URL` (por defecto `postgres://postgres:postgres@localhost:5432/postgres`) crea la base `TEST_DATABASE_NAME`; usa un nombre propio si corren varias copias a la vez.

## A dónde ir según el cambio

| Cambio | Empieza en | Receta |
|---|---|---|
| Un comando o consulta | el módulo de su área en `apps/server/src/modules/` (`docs/referencia/comandos/` dice qué archivo registra cada uno) | [técnico 17.1](docs/manuales/tecnico/estandar.md#171-un-comando) |
| Qué entra en una ubicación | `apps/server/src/core/location-rules.ts`; peso, medidas y altura en `apps/server/src/core/location-safety.ts` | [técnico 6.5](docs/manuales/tecnico/estandar.md#65-normas-de-seguridad-por-ubicación) |
| Un flujo RF de fábrica | `BASE_FLOWS` en `apps/server/src/modules/ui.ts` | [técnico 17.2](docs/manuales/tecnico/estandar.md#172-un-flujo-rf) |
| Diseñador de flujos y procesos | `apps/server/src/modules/flow-design.ts` y `process-design.ts`, `apps/web/src/pages/Disenador.tsx` | [técnico 13.8](docs/manuales/tecnico/estandar.md#138-diseñador-de-flujos-formato-validación-y-versiones) |
| Un ajuste multinivel | `apps/server/src/core/config.ts` | [técnico 17.3](docs/manuales/tecnico/estandar.md#173-un-ajuste) |
| Una regla de una instalación | `apps/server/src/local/index.ts` | [técnico 17.4](docs/manuales/tecnico/estandar.md#174-una-regla-en-código) |
| Una migración | `apps/server/src/db/migrations/` | [técnico 17.5](docs/manuales/tecnico/estandar.md#175-una-migración) |
| Una pantalla web | `apps/web/src/pages/` y la ruta en `apps/web/src/App.tsx` | [técnico 17.6](docs/manuales/tecnico/estandar.md#176-una-pantalla) |
| El chatbot | `apps/server/src/modules/ai-chat.ts`, `apps/server/src/http/chatbot.ts`; lo que puede leer y proponer en `ai-seguridad.ts` (lista permitida) | [chatbot](docs/manuales/chatbot.md#seguridad-qué-puede-y-qué-no-por-rol) |
| Un equipo o adaptador | `apps/gateway/src/adapters/index.ts`, contrato en `apps/device-contract/src/index.ts` | [conectar](docs/manuales/equipos/conectar-un-equipo.md), [equipos](docs/manuales/equipos/README.md) |
| El modo terminal | `apps/terminal/src/sesion.ts` | [apps/terminal](apps/terminal/README.md) |
| La apariencia | `apps/web/src/lib/themes.ts` | [temas](docs/manuales/temas.md) |
| Un texto que ve la persona | `t('Texto en español')`, nunca escrito directo; revisa con `node scripts/idiomas/sin-traducir.mjs` | [idiomas](scripts/idiomas/README.md#pantallas) |

Antes de terminar: `pnpm -r typecheck`, `pnpm lint`, las pruebas del paquete y `pnpm docs:generate` si aplica. Prompts de ejemplo: [docs/ia.md](docs/ia.md#prompts-de-ejemplo).
