<!-- fuente: apps/device-contract/README.md 9bb45a1ee12c -->
# Equipment contract (apps/device-contract)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

zod schemas shared by the server, the gateway and the SDK: which events a device sends to the WMS and which commands it receives, each with a unique id so it isn't processed twice.

## How to run it

It doesn't run on its own: it's a library imported by `apps/server`, `apps/gateway` and `apps/device-sdk` (`@almacen/device-contract`).

```bash
pnpm --filter @almacen/device-contract build   # compiles to dist/ (used by the Docker image)
```

## Entry files

| File | What it does |
|---|---|
| `src/index.ts` | Device types, events (scan, weight, RFID, divert, light, voice, robot…), commands, ack and the equipment API routes |

A change here changes the wire format for every device: ship it together with the server, the gateway and the SDK, and regenerate the reference (`pnpm docs:generate` writes `docs/referencia/eventos.md`).

## Tests

It has no tests of its own: the contract is tested where it's used (`apps/server/test/equipos.test.ts`, `apps/server/test/equipos-cable.test.ts`, `apps/gateway/test/` and `apps/device-sdk/test/`).

```bash
pnpm --filter @almacen/device-contract typecheck
```

## Read more

- [Events reference and equipment contract](../../docs/referencia/eventos.md) (generated).
- [ADR 0010 External equipment](../../docs/en/adr/0010-equipos-externos.md): why a contract and a gateway.
