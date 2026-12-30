<!-- fuente: apps/e2e/capturas/README.md 70239f41d719 -->
# Screenshots for the README and the manuals

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

These tests walk through the app with demo data and save one image per screen. They don't test features (that's what `tests/` does), but they do fail if a screen shows an error or is empty when it should show data, so that a manual never shows a blank screen.

They're taken by the `.github/workflows/capturas.yml` workflow when a change to the app or the demo reaches `main` (or by hand with "Run workflow"), and they're stored on the repository's `capturas` branch (never on `main`). The maintainer copies them to `docs/img/` in a normal commit.

## How they're named

```
docs/img/<variante>/<tamaño>/<nombre>.png
```

That is: variant, size and screen name.

| Variant | What it is | Warehouse | Theme | Seeded with |
|---|---|---|---|---|
| `estandar` | General demo, a food warehouse with expiration dates | ALI | Grafito | `pnpm db:seed` + `pnpm simulate` |
| `farmacia` | "Botica Alameda" pharmaceutical distribution center | FAR | Botica | `pnpm seed:nicho farmacia` |
| `frio` | "Cumbre Fría" cold storage | CFR | Glaciar | `pnpm seed:nicho frio` |
| `moda` | "Paso Firme" fashion e-commerce | MOD | Pasarela | `pnpm seed:nicho moda` |
| `refacciones` | "El Pistón" auto parts store | REF | Taller | `pnpm seed:nicho refacciones` |

The brands are fictional. Each industry goes in its own organization inside the same database, so its users only see their warehouse.

Sizes: `escritorio` (desktop, 1366 x 860), `tableta` (tablet, iPad Mini) and `celular` (phone, Pixel 7). All with Chromium.

Names:

- `login`: sign-in. Before signing in the warehouse isn't known yet, so it's shown with the default theme in every variant.
- `rf-menu`, `rf-recibir`, `rf-surtir`, `rf-contar`, `rf-mover` and `rf-mover-paso` (a move halfway through being entered): the operator's terminal screens.
- `menu-celular`: the open menu, on phone only.
- `apariencia`: Customize as a full page, desktop and tablet only.
- `tema-bosque`, `tema-oceano`, `tema-arena`, `tema-noche`: preview of those themes over Metrics, only in the `estandar` variant, on desktop and tablet.
- One per screen, named after its route without the slash: `inventario`, `tareas`, `pedidos`, `empaque`, `recepcion`, `control`, `olas`, `andenes`, `cargas`, `patio`, `labor`, `devoluciones`, `trabajo-vas`, `aprobaciones`, `indicadores`, `cobro`, `asistente`, `migracion`, `integraciones`, `ubicaciones`, `reglas`, `reglas-propias`, `contenedores` (with the tree of pallet `TAR-<almacén>-001` open), `reportes`, `roles`, `campos`, `ajustes`, `personalizar`, `disenador`, `auditoria`, `seguridad`, `comandos`, `pendientes`, `perfil`.

On desktop and tablet all of them are taken. On phone only the floor ones: `login`, `menu-celular`, `rf-*`, `inventario`, `tareas`, `pedidos`, `recepcion`, `control`, `cargas`, `patio`, `aprobaciones`, `indicadores` and `contenedores`.

Safety standards per location, only in the `estandar` variant (the demo has them turned on and has a 50 kg sack, `ALI-AZUCAR-50K`; see `pesado` in `variantes.ts`):

- `normas-seguridad-rechazo`, in all three sizes: the RF scanner refuses to put a sack up on level 3 (`S-01-03-01`) and suggests a lower location. It doesn't move anything.
- `reglas-seguridad-ubicacion`, on desktop and tablet: Storage rules › Safety by location › "Does it fit here?" with the same sack and the same location.

Assistant and designer, one screenshot per feature, only in the `estandar` variant (`asistente-disenador.capturas.ts`; the list lives in `recorrido.ts`):

- Assistant (chatbot), in all three sizes: `chatbot-panel`, `chatbot-pregunta`, `chatbot-propuesta` (with the command's exact input open), `chatbot-confirmar` (CONFIRMAR typed in), `chatbot-ejecutado`, `chatbot-error-traza`, `chatbot-escenarios-descripcion`, `chatbot-escenarios-matriz` and `chatbot-escenarios-produccion` (the blocked plan). They're taken in the demo's `REF` warehouse, which has items without lots so that the proposed move can be dry-run.
- Designer, on desktop and tablet. Scanner (RF) tab: `disenador-rf-flujos`, `disenador-rf-diagrama`, `disenador-rf-agregar-paso`, `disenador-rf-mover-pasos`, `disenador-rf-revision`, `disenador-rf-borrador`, `disenador-rf-publicar`, `disenador-rf-versiones`, `disenador-rf-regresar`, `disenador-macros` and `disenador-textos`. System processes tab: `disenador-procesos-lista`, `disenador-procesos-recepcion`, `disenador-procesos-agregar`, `disenador-procesos-revision` and `disenador-procesos-publicar`.

What these tests publish is left as it was: the published flow and texts are reset to the factory defaults, and each size uses a different flow, command and process so they don't collide when they run at the same time. The move the assistant runs is for one piece in `REF`, which doesn't show up in other screenshots.

### Assistant servers

The assistant behaves differently depending on the environment: in production, running something asks you to type CONFIRMAR and scenario tests are refused; in testing they do run. That's why `playwright.capturas.config.ts` starts, besides the main server, two servers on the same database (`DATABASE_URL`), without migrations or worker: `APP_ENV=pruebas` on port 8093 and `APP_ENV=produccion` on 8094 (`SERVIDORES_ASISTENTE` in `variantes.ts`). The saved session works on all three because the `localhost` cookie doesn't depend on the port. If you already have them up, they're reused; to use others, set `CAPTURAS_PRUEBAS_URL` and `CAPTURAS_PRODUCCION_URL`. The setup for the standard variant turns on the assistant (`ai.enabled`) with the simulated provider.

The list lives in `recorrido.ts`: to add a screen, add its row there (with what must appear for it not to be empty, and the query that feeds it). To add a variant, add it in `variantes.ts` and seed it in the workflow.

## Where the data comes from

Each variant's seed leaves a warehouse with its day's operations. Then `pnpm demo:pantallas` fills out that warehouse so every screen has something real to show, using only system commands (`apps/server/src/demo/pantallas.ts`): a half-received receipt and an ASN still to arrive, an open count plan, a wave template, a picked order waiting for a box, an order with labeling (VAS) on a load with two stops, the yard with two doors, an appointment and two trailers, labor standards and an indirect time entry, an RMA received for inspection, a GMA (48 × 40 in) pallet with two cases built on it, a location blocked for maintenance, a large adjustment waiting for approval, rates and the month's billing, an ERP entry point, two custom fields, a saved report, storage families and groups, and two custom rules (one in testing and one in draft).

## How to run them on your machine

You need Postgres and Playwright's Chromium (`pnpm --filter @almacen/e2e exec playwright install chromium`).

1. Build and seed a new database. Each seed leaves the temporary passwords in a file only you can read (permissions 600) and doesn't print them:

   ```sh
   pnpm build
   export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_capturas
   export CAPTURAS_CLAVES=$PWD/apps/e2e/.claves
   createdb -h localhost -U postgres almacen_capturas
   mkdir -p "$CAPTURAS_CLAVES" && chmod 700 "$CAPTURAS_CLAVES"

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/estandar.json" pnpm db:seed
   pnpm simulate -- --rounds 4 --seed 7
   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/farmacia.json" pnpm seed:nicho farmacia
   pnpm demo:pantallas -- --almacen FAR --admin admin_farmacia --supervisor far_supervisor --operador far_operador
   # same for frio (CFR, cfr_*), moda (MOD, mod_*) and refacciones (REF, ref_*)
   ```

2. Start the server with the built app:

   ```sh
   PORT=8092 WEB_DIST=$PWD/apps/web/dist SETUP_TOKEN=$(openssl rand -hex 16) \
     RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js
   ```

3. In another terminal, take the screenshots (with the same `DATABASE_URL` and the built app: Playwright starts the two assistant servers by itself, see "Assistant servers"):

   ```sh
   cd apps/e2e
   CAPTURAS_CLAVES=$PWD/.claves npx playwright test -c playwright.capturas.config.ts
   ```

   To go faster you can pick variants and sizes: `CAPTURAS_VARIANTES=estandar,farmacia CAPTURAS_TAMANOS=escritorio`. Only seed the variants you're going to capture. Other options: `WEB_URL` (another server) and `CAPTURAS_WORKERS` (browsers in parallel, 2 by default).

The temporary passwords work only once: the setup signs in with them, changes them to random ones and saves the session in `.auth/`. To run the setup again, seed a new database again. If you only want to repeat the screenshots with the sessions already saved, add `--no-deps`.

## What it checks and what it says when it fails

- Each variant's setup (`sesiones.setup.ts`, it doesn't use a browser) checks through the API that the warehouse has its theme and that every screen that should have data has it. If something is missing, it fails with the list: `Variante frio (almacén CFR): estas pantallas quedarían vacías o con error: /cargas: view.loads no regresó datos`.
- Each screen is a test (`[farmacia-tableta] › pantalla /patio`). It fails if the API responded with an error or there was a JavaScript error when opening it, if what it should show didn't appear (`la pantalla quedó vacía (no apareció "main tbody tr")`) or if the warehouse's theme wasn't applied. The screenshot is saved even if it fails, so you can see what happened.
- Screens that can be empty without it being an error (forms or lists that depend on the day): `cobro`, `asistente`, `migracion`, `personalizar`, `seguridad`, `comandos`, `pendientes`, `perfil`.

When a screen is empty, usually a step is missing in `apps/server/src/demo/pantallas.ts` or the industry's scenario changed; run `pnpm demo:pantallas` by hand against your database and read its message, which names the warehouse and the command that failed.
