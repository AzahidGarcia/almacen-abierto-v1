<!-- fuente: apps/device-sdk/README.md c048f94bb34f -->
# Equipment SDK (apps/device-sdk)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

A small client for connecting your own device or program to the WMS without installing the gateway: it sends events, receives commands with long polling and confirms them.

## How to run it

It's a library. The examples run with the token the WMS gives you when you register the device (it's shown only once; it goes in an environment variable):

```bash
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
```

## Entry files

| File | What it does |
|---|---|
| `src/index.ts` | `connectDevice()`: `send`, `onCommand` and retries; the header comment explains the wire format |
| `src/testing.ts` | Fake server for testing a device without the WMS |
| `examples/` | Sending readings and listening for commands |

It retries in memory; if you need an on-disk queue while offline, use [apps/gateway](../gateway/README.en.md).

## Tests

```bash
pnpm --filter @almacen/device-sdk test   # test/sdk.test.ts (vitest)
```

## Read more

- [Equipment manual 9. SDK](../../docs/en/manuales/equipos/README.md#9-sdk-connecting-your-own-device) and [10. Wire format](../../docs/en/manuales/equipos/README.md#10-wire-format).
- Events and commands contract: [apps/device-contract](../device-contract/README.en.md).
