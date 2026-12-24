# App web (apps/web)

PWA en React 19 + Vite: las pantallas de escritorio, la pistola RF en el navegador del celular, la cola sin red y el escáner (pistola o cámara).

## Cómo correrlo

```bash
pnpm --filter @almacen/server dev   # la API en :8080
pnpm --filter @almacen/web dev      # la web en :5173 (manda /api al :8080)
pnpm --filter @almacen/web build    # compila a dist/, que sirve el servidor
```

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `src/main.tsx` | Arranque de React y del service worker |
| `src/App.tsx` | Menú y rutas: cada pantalla es una ruta (`/rf`, `/inventario`, `/disenador`…) |
| `src/pages/` | Una pantalla por archivo (`Disenador.tsx`, `Chatbot.tsx`, `ConectarEquipo.tsx`…) |
| `src/rf/RfRunner.tsx` | La pistola RF: corre los flujos que da `view.rf_flows` |
| `src/rf/engine.ts` | Motor de pasos RF. **Copia exacta** de `apps/server/src/modules/rf-engine.ts`: si cambias uno, copia el otro |
| `src/lib/api.ts` | Llamadas a comandos y consultas del servidor |
| `src/lib/offline.ts` | Cola sin red con llave de idempotencia |
| `src/lib/themes.ts` | Temas y colores |

## Pruebas

```bash
pnpm --filter @almacen/web test        # utilidades en src/lib/*.test.ts (vitest)
pnpm --filter @almacen/web typecheck
```

Las pantallas completas se prueban en navegadores reales en [apps/e2e](../e2e/README.md). Al agregar una ruta, súmala a `RUTAS` en `apps/e2e/tests/pantallas.spec.ts`.

## Leer más

- [Manual técnico 13. App web](../../docs/manuales/tecnico/estandar.md#13-app-web-pwa) y [17.6 Una pantalla](../../docs/manuales/tecnico/estandar.md#176-una-pantalla).
- [Temas](../../docs/manuales/temas.md) y [accesibilidad](../../docs/manuales/accesibilidad.md).
