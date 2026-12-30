<!-- fuente: docs/manuales/tecnico/pruebas-de-pantallas.md 188320ad74a4 -->
# Screen tests (Playwright): details

[Español](../../../manuales/tecnico/pruebas-de-pantallas.md) · **English** · [简体中文](../../../zh-CN/manuales/tecnico/pruebas-de-pantallas.md) · [日本語](../../../ja/manuales/tecnico/pruebas-de-pantallas.md) · [Português](../../../pt-BR/manuales/tecnico/pruebas-de-pantallas.md) · [Deutsch](../../../de/manuales/tecnico/pruebas-de-pantallas.md)

Details of [apps/e2e](../../../../apps/e2e/README.en.md). Paths like `tests/…`,
`scripts/…` and `capturas/…` are relative to the `apps/e2e/` folder.

They open almacen-abierto in real browsers and use it the way a
person would: they install, sign in with a second factor, move inventory on the RF
terminal, scan with a scanner and with the camera, lose the network in the middle of picking and
go through every screen. Separately, the same package takes the manuals'
screenshots.

## What's tested

| File | What it does |
|---|---|
| `tests/seed.setup.ts` | Installs from scratch with `SETUP_TOKEN`: organization `E2E`, an administrator with MFA (TOTP), an operator, warehouses `CDMX` and `ESC` and starting inventory. It saves the sessions in `.auth/` |
| `tests/app.spec.ts` | The operator moves inventory on the RF screen; wrong data shows the server's error and moves nothing; the administrator signs in with a second factor and sees audit and customization |
| `tests/escaner.spec.ts` | Simulated scanner: the scanner is accepted and typing by hand is rejected where scanning is required; the camera reads a barcode |
| `tests/sin-red.spec.ts` | The network is cut in the middle of picking, scanning continues and, when it comes back, it syncs without duplicating; what another person already took shows up as a clear conflict |
| `tests/accesibilidad.spec.ts` | WCAG 2.2 AA with axe (`@axe-core/playwright`): fails on serious or critical violations on the sign-in page, 14 screens, the scanner screen, the session warning and the two high-contrast modes (axe only on Chromium). Also: 44 px on the scanner screen, text at 200% without horizontal scrolling, the scanner screen with the keyboard only, and "Seguir conectado" (Stay signed in). See `docs/manuales/accesibilidad.md` |
| `tests/pantallas.spec.ts` | Each screen in the `RUTAS` list opens without JavaScript errors, shows its title and doesn't overflow horizontally; the phone menu; the appearance changes instantly and warns if a color isn't readable; each RF flow opens and goes back; the simulated assistant answers |

Each test runs in five combinations (`playwright.config.ts`):

| Project | Browser | Screen |
|---|---|---|
| `desktop-chromium` | Chromium | Desktop, with a fake camera |
| `desktop-firefox` | Firefox | Desktop |
| `tablet-webkit` | WebKit (Safari's engine) | iPad (gen 7) |
| `mobile-chromium` | Chromium | Pixel 7, with a fake camera |
| `mobile-webkit` | WebKit | iPhone 14 |

In CI they run in the `e2e` job of `.github/workflows/ci.yml`; if something
fails, the HTML report is uploaded as an artifact for 7 days.

## Running them on your computer

You need Node 22, pnpm 10 and a local Postgres 16 where the
`TEST_ADMIN_DATABASE_URL` user can create databases.

```bash
pnpm install
pnpm build                                   # the server and the web app built (the tests use dist/)
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e               # all five combinations
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # Android phone only
pnpm --filter @almacen/e2e exec playwright show-report                                      # view the report
```

`scripts/start-server.mjs` starts the server for you: it **drops and creates** the
`almacen_e2e` database (with `TEST_ADMIN_DATABASE_URL`, by default
`postgres://postgres:postgres@localhost:5432/postgres`), listens on port
8091, generates a `SETUP_TOKEN` per run, raises the request limits (the
tests sign in many times from the same IP) and uses `AI_PROVIDER=simulado`
so the assistant answers without keys or network. Never point it at a database
with real data.

The tests share the database and run serially (`workers: 1`); each test
creates its own data with a per-project suffix so they don't clash.

## Simulated scanner

- **RF scanner** (Zebra with DataWedge, Honeywell or any reader in keyboard
  mode): the test types the code with 5 ms between keys and sends Enter,
  just like a real scanner.
- **Person typing**: 120 ms between keys. In a warehouse where the flow
  requires scanning (`ESC`), the screen responds "You need to scan here, not
  type." The threshold is in `apps/web/src/rf/ScanField.tsx` (a scanner
  takes less than about 35 ms per key).

## Fake camera

`scripts/camara-falsa.mjs` generates `.camara/codigo.y4m`: a 640×480 video
with a Code 128 barcode that reads `A-01`, drawn with the same encoder as
the server's labels (`apps/server/dist/labels/code128.js`). Chromium receives it
as if it were the phone's camera:

```
--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
--use-file-for-fake-video-capture=.camara/codigo.y4m
```

The test opens "Move", taps **Camera** and waits for the flow to advance on its own to the
next step. It only runs on Chromium: Firefox and WebKit don't accept a video
as a simulated camera (the test is skipped there with a reason). On a real
phone, Chrome on Android uses `BarcodeDetector` and Safari uses ZXing.

## Offline

`tests/sin-red.spec.ts` uses `context.setOffline(true)` to cut the
browser's network in the middle of picking, as happens between metal racks or in cold
chambers. It checks that:

1. With network, the terminal saves its tasks.
2. If the server's response is lost, the command stays in the queue with the
   **same idempotency key** and isn't duplicated when it's resent (a single
   pick movement).
3. Without network, the saved tasks can still be seen and what's confirmed stays
   in the queue.
4. If, in the meantime, another person took the same task, when the network comes back the
   command shows up as a clear conflict in **Not sent**; it isn't lost.

## Adding a screen to the tests

When you create a route in `apps/web/src/App.tsx`, add it to `RUTAS` in
`tests/pantallas.spec.ts` with an expression that finds its title:

```ts
['/mi-pantalla', /mi pantalla/i],
```

With that, it's tested in all five combinations.

## Screenshots for the manuals

`playwright.capturas.config.ts` doesn't test anything: it walks the seeded app and
saves images. Sizes: `escritorio` (desktop, 1366×860), `tableta` (tablet, iPad Mini) and
`celular` (phone, Pixel 7). The manuals' convention:

```
docs/img/<variante>/<tamaño>/<nombre>.png
  variante: estandar | farmacia | frio | moda | refacciones
```

`estandar` comes from the general demo (`pnpm db:seed` and `pnpm simulate`) and each
industry from `pnpm seed:nicho <nombre>`, with its visual theme. They're taken by the
`.github/workflows/capturas.yml` workflow and left on the `capturas` branch, never on
`main`. By hand:

```bash
createdb almacen_demo
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_demo
export DEMO_SEED_OUTPUT=$PWD/apps/e2e/.demo-passwords.json
pnpm build
pnpm db:seed && pnpm simulate -- --rounds 4 --seed 7
PORT=8092 WEB_DIST=$PWD/apps/web/dist RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js &
pnpm --filter @almacen/e2e exec playwright install chromium webkit
pnpm --filter @almacen/e2e exec playwright test -c playwright.capturas.config.ts
```

The screenshots of each assistant and designer feature
(`capturas/asistente-disenador.capturas.ts`, only in `estandar`) need
two more servers on the same database, one in testing and one in production:
the configuration starts them by itself on ports 8093 and 8094 (details and
the list of names in [capturas/README.md](../../../../apps/e2e/capturas/README.en.md)).

`capturas/sesiones.setup.ts` signs in with the demo's temporary passwords
(it reads them from `DEMO_SEED_OUTPUT`), changes them to random ones and saves the
sessions. The data is made up; review the images before publishing them.

Files that `.gitignore` keeps out of the repository: `.auth/`, `.camara/`,
`.claves/`, `.demo-passwords.json`, `.e2e-secrets.json`, `playwright-report/` and
`test-results/`. Even so, `.demo-passwords.json` and `.claves/` hold temporary
passwords: delete them when you're done or keep them outside the repository
folder (`DEMO_SEED_OUTPUT=/tmp/...`).
