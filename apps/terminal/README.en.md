<!-- fuente: apps/terminal/README.md b8f420f74dae -->
# Terminal mode (apps/terminal)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

The same RF scanner flows over SSH (or telnet, off by default) for old scanners with a VT100/VT220 emulator, without a browser; it uses the same engine and the same commands as the web RF scanner.

## How to run it

It needs the WMS server running. Everything is configured with environment variables (full list in `src/config.ts`); it keeps no secrets in the repository.

```bash
TERMINAL_API_URL=http://localhost:8080 pnpm --filter @almacen/terminal start   # SSH on port 2222
ssh -p 2222 20x16@localhost    # the SSH user picks the screen profile; the person signs in with their WMS username
```

With Docker Compose: the `terminal` profile (`docker/terminal/Dockerfile`). Telnet only with `TERMINAL_TELNET=true` and on an isolated network: it travels unencrypted.

## Entry files

| File | What it does |
|---|---|
| `src/cli.ts` | Starts the server with the environment's configuration |
| `src/servidor.ts` | Listens on SSH (`servidor-ssh.ts`) and, if turned on, telnet (`servidor-telnet.ts`) |
| `src/sesion.ts` | One person on the scanner: sign in, pick a flow, capture each step and send the command (engine `apps/server/src/modules/rf-engine.ts`) |
| `src/pantalla.ts` | Draws the screen in 20x16, 16x8, 40x8 and 80x24 profiles |
| `src/textos.ts`, `src/idiomas/` | Each scanner's language (F7) and its catalogs; double width for Chinese and Japanese in `src/pantalla.ts` |
| `src/teclas.ts` | Key map (F1 help, F3 back…), changeable with `TERMINAL_TECLAS` |
| `src/registro.ts` | Resumes the task in progress if the scanner loses signal |
| `src/api.ts` | WMS client with an idempotency key per command |

## Tests

```bash
pnpm --filter @almacen/terminal test    # screens, keys, flows, resume and telnet (vitest)
pnpm --filter @almacen/terminal bench   # how much it adds to each screen compared with the web RF scanner
```

`test/flujos.test.ts` uses a local Postgres with the server's helpers (`TEST_DATABASE_NAME`); the bench uses `BENCH_DATABASE_NAME`.

## Read more

- [Technical manual 13.10 Terminal mode](../../docs/en/manuales/tecnico/estandar.md#1310-terminal-mode-vt100vt220-scanners-without-a-browser): design, security and measurement.
- [Administration manual 13.5](../../docs/en/manuales/administracion/estandar.md#135-terminal-mode-scanners-with-a-vt100vt220-emulator-ssh-or-telnet): setting up the scanners.
