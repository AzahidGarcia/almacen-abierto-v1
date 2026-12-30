<!-- fuente: apps/web/README.md 75e0a0179049 -->
# Web app (apps/web)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

A PWA in React 19 + Vite: the desktop screens, the RF scanner in the phone's browser, the offline queue and the barcode scanner (handheld or camera).

## How to run it

```bash
pnpm --filter @almacen/server dev   # the API on :8080
pnpm --filter @almacen/web dev      # the web app on :5173 (sends /api to :8080)
pnpm --filter @almacen/web build    # compiles to dist/, which the server serves
```

## Entry files

| File | What it does |
|---|---|
| `src/main.tsx` | Starts React and the service worker |
| `src/App.tsx` | Menu and routes: each screen is a route (`/rf`, `/inventario`, `/disenador`…) |
| `src/pages/` | One screen per file (`Disenador.tsx`, `Chatbot.tsx`, `ConectarEquipo.tsx`…) |
| `src/rf/RfRunner.tsx` | The RF scanner: runs the flows that `view.rf_flows` provides |
| `src/rf/engine.ts` | RF step engine. **Exact copy** of `apps/server/src/modules/rf-engine.ts`: if you change one, copy it to the other |
| `src/lib/api.ts` | Calls to the server's commands and queries |
| `src/lib/offline.ts` | Offline queue with an idempotency key |
| `src/lib/themes.ts` | Themes and colors |

## Tests

```bash
pnpm --filter @almacen/web test        # utilities in src/lib/*.test.ts (vitest)
pnpm --filter @almacen/web typecheck
```

Full screens are tested in real browsers in [apps/e2e](../e2e/README.en.md). When you add a route, add it to `RUTAS` in `apps/e2e/tests/pantallas.spec.ts`.

## Read more

- [Technical manual 13. Web app](../../docs/en/manuales/tecnico/estandar.md#13-web-app-pwa) and [17.6 A screen](../../docs/en/manuales/tecnico/estandar.md#176-a-screen).
- [Themes](../../docs/en/manuales/temas.md) and [accessibility](../../docs/en/manuales/accesibilidad.md).
