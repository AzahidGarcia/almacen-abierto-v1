# Gateway de equipos (apps/gateway)

Programa que corre en el almacén y traduce entre cada equipo (impresoras, escáneres, básculas, RFID, MQTT, PLC, luces, voz, robots) y el contrato de equipos del WMS, con cola en disco sin red.

## Cómo correrlo

```bash
cp apps/gateway/examples/gateway.ejemplo.yaml gateway.yaml                     # edita equipos y tokens (por variable de entorno)
pnpm --filter @almacen/gateway start -- --config gateway.yaml --check         # revisa conexión con cada equipo y con el WMS
pnpm --filter @almacen/gateway start -- --config gateway.yaml                 # lo deja corriendo
pnpm --filter @almacen/gateway start -- --adaptadores                         # lista los adaptadores
pnpm --filter @almacen/gateway simular                                        # simuladores para probar sin hardware
```

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `src/cli.ts` | El programa: lee la configuración, revisa (`--check`) o arranca |
| `src/config.ts` | Lee y valida el YAML; los tokens salen de variables de entorno |
| `src/gateway.ts` | Arranca un `DeviceRunner` (`src/runner.ts`) por equipo |
| `src/queue.ts` | Cola de eventos en disco y bitácora de órdenes (nada se pierde sin red) |
| `src/adapters/index.ts` | Lista de adaptadores; cómo agregar uno está en su encabezado |
| `src/simulators/` | Simuladores de impresora, báscula, escáner, RFID, MQTT, PLC, luces, voz y robots |

El contrato (eventos y órdenes) vive en [apps/device-contract](../device-contract/README.md).

## Pruebas

```bash
pnpm --filter @almacen/gateway test    # adaptadores contra sus simuladores, configuración, cola y asistente (vitest)
```

Todo el hardware está probado solo con simuladores; lo que falta probar con equipo real está en el manual de equipos, sección 13.

## Leer más

- [Manual de equipos](../../docs/manuales/equipos/README.md): instalarlo como servicio, cada adaptador, formato en el cable, agregar un adaptador.
- [Conectar un equipo](../../docs/manuales/equipos/conectar-un-equipo.md): guía para personas no técnicas.
- [Automatización](../../docs/manuales/equipos/automatizacion.md): robots, bandas, luces y voz.
