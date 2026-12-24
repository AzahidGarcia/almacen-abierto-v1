# Contrato de equipos (apps/device-contract)

Esquemas zod comunes al servidor, al gateway y al SDK: qué eventos manda un equipo al WMS y qué órdenes recibe, con su id único para no procesarse dos veces.

## Cómo correrlo

No corre solo: es una biblioteca que importan `apps/server`, `apps/gateway` y `apps/device-sdk` (`@almacen/device-contract`).

```bash
pnpm --filter @almacen/device-contract build   # compila a dist/ (lo usa la imagen Docker)
```

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `src/index.ts` | Tipos de equipo, eventos (escaneo, peso, RFID, desvío, luz, voz, robot…), órdenes, ack y rutas de la API de equipos |

Un cambio aquí cambia el cable de todos los equipos: súbelo junto con el servidor, el gateway y el SDK, y regenera la referencia (`pnpm docs:generate` escribe `docs/referencia/eventos.md`).

## Pruebas

No tiene pruebas propias: el contrato se prueba donde se usa (`apps/server/test/equipos.test.ts`, `apps/server/test/equipos-cable.test.ts`, `apps/gateway/test/` y `apps/device-sdk/test/`).

```bash
pnpm --filter @almacen/device-contract typecheck
```

## Leer más

- [Referencia de eventos y contrato de equipos](../../docs/referencia/eventos.md) (generada).
- [ADR 0010 Equipos externos](../../docs/adr/0010-equipos-externos.md): por qué un contrato y un gateway.
