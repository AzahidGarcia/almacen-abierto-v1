# SDK de equipos (apps/device-sdk)

Cliente pequeño para conectar un equipo o programa propio al WMS sin instalar el gateway: manda eventos, recibe órdenes con espera larga y las confirma.

## Cómo correrlo

Es una biblioteca. Los ejemplos se corren con el token que da el WMS al registrar el equipo (se muestra una sola vez; va por variable de entorno):

```bash
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
```

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `src/index.ts` | `connectDevice()`: `send`, `onCommand` y reintentos; el encabezado explica el formato en el cable |
| `src/testing.ts` | Servidor falso para probar un equipo sin el WMS |
| `examples/` | Mandar lecturas y escuchar órdenes |

Reintenta en memoria; si necesitas cola en disco sin red, usa [apps/gateway](../gateway/README.md).

## Pruebas

```bash
pnpm --filter @almacen/device-sdk test   # test/sdk.test.ts (vitest)
```

## Leer más

- [Manual de equipos 9. SDK](../../docs/manuales/equipos/README.md#9-sdk-conectar-tu-propio-equipo) y [10. Formato en el cable](../../docs/manuales/equipos/README.md#10-formato-en-el-cable).
- Contrato de eventos y órdenes: [apps/device-contract](../device-contract/README.md).
