<!-- fuente: apps/gateway/README.md a78eeb92c011 -->
# Equipment gateway (apps/gateway)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

A program that runs in the warehouse and translates between each device (printers, scanners, scales, RFID, MQTT, PLC, lights, voice, robots) and the WMS equipment contract, with an on-disk queue for when the network is down.

## How to run it

```bash
cp apps/gateway/examples/gateway.ejemplo.yaml gateway.yaml                     # edit devices and tokens (via environment variables)
pnpm --filter @almacen/gateway start -- --config gateway.yaml --check         # checks the connection to each device and to the WMS
pnpm --filter @almacen/gateway start -- --config gateway.yaml                 # leaves it running
pnpm --filter @almacen/gateway start -- --adaptadores                         # lists the adapters
pnpm --filter @almacen/gateway simular                                        # simulators for testing without hardware
```

## Entry files

| File | What it does |
|---|---|
| `src/cli.ts` | The program: reads the configuration, checks (`--check`) or starts |
| `src/config.ts` | Reads and validates the YAML; tokens come from environment variables |
| `src/gateway.ts` | Starts one `DeviceRunner` (`src/runner.ts`) per device |
| `src/queue.ts` | On-disk event queue and command log (nothing is lost while offline) |
| `src/adapters/index.ts` | List of adapters; how to add one is in its header comment |
| `src/simulators/` | Simulators for printer, scale, scanner, RFID, MQTT, PLC, lights, voice and robots |

The contract (events and commands) lives in [apps/device-contract](../device-contract/README.en.md).

## Tests

```bash
pnpm --filter @almacen/gateway test    # adapters against their simulators, configuration, queue and wizard (vitest)
```

All the hardware has been tested only with simulators; what still needs testing with real equipment is in the equipment manual, section 13.

## Read more

- [Equipment manual](../../docs/en/manuales/equipos/README.md): installing it as a service, each adapter, wire format, adding an adapter.
- [Connecting a device](../../docs/en/manuales/equipos/conectar-un-equipo.md): a guide for non-technical people.
- [Automation](../../docs/en/manuales/equipos/automatizacion.md): robots, conveyors, lights and voice.
