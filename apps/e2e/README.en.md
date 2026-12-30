<!-- fuente: apps/e2e/README.md 2734e1c791e9 -->
# Screen tests (apps/e2e)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

Playwright uses almacen-abierto in real browsers the way a person would (RF scanner, barcode scanner, offline, accessibility, every screen) and takes the screenshots for the manuals.

## How to run it

It needs Node 22, pnpm 10 and a Postgres 16 where the `TEST_ADMIN_DATABASE_URL` user can create databases. The test server is started by `scripts/start-server.mjs` on the `almacen_e2e` database, which it **drops and recreates** on every run: never point it at a database with real data.

```bash
pnpm build                                                    # the tests use the server's and the web app's dist/
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e                                # all five combinations
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # Android phone only
```

## Entry files

| File | What it does |
|---|---|
| `playwright.config.ts` | Five combinations: desktop Chromium and Firefox, iPad WebKit, Pixel 7 Chromium, iPhone 14 WebKit |
| `tests/seed.setup.ts` | Installs from scratch: `E2E` organization, administrator with a second factor, operator and inventory |
| `tests/pantallas.spec.ts` | Each route in `RUTAS` opens without errors; **add every new screen there** |
| `tests/*.spec.ts` | RF scanner, barcode scanner, offline, accessibility, chatbot, designer and equipment |
| `scripts/start-server.mjs` | Test server on port 8091 with simulated AI |
| `playwright.capturas.config.ts` | Doesn't test: takes the screenshots for the manuals (`capturas/`) |

## Tests

In CI they run in the `e2e` job of `.github/workflows/ci.yml`; if something fails, the HTML report is kept as an artifact for 7 days. Locally: `pnpm --filter @almacen/e2e exec playwright show-report`. The screenshots are published by `.github/workflows/capturas.yml` to the `capturas` branch.

## Read more

- [Details: simulated scanner, fake camera, offline, adding a screen and taking screenshots by hand](../../docs/en/manuales/tecnico/pruebas-de-pantallas.md).
- [Screenshots of the assistant and the designer](capturas/README.en.md).
- [Technical manual 14. Tests](../../docs/en/manuales/tecnico/estandar.md#14-tests) and [18. Screenshots](../../docs/en/manuales/tecnico/estandar.md#18-screenshots-for-the-manuals).
