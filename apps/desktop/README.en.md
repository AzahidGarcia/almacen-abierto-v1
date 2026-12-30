<!-- fuente: apps/desktop/README.md fc7a8ef19a53 -->
# Desktop app (apps/desktop)

[Español](README.md) · **English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

A native Tauri 2 wrapper around the same PWA for Windows, macOS and Linux: the window loads the PWA your server serves, so it updates itself and the session works the same as in the browser.

Status: minimal configuration, **not yet built on any platform** (the machine where it was written doesn't have GTK or WebKit). The Rust dependencies did resolve (`src-tauri/Cargo.lock`). Decision and costs: [ADR 0009](../../docs/en/adr/0009-rust-rutas-calientes.md), part 2.

What it does today: it asks once for the server address (only `https://`, or `http://localhost` for testing) and remembers it; an "Open at login" option; a single instance; the server's pages have no access to native features; it rejects certificates the system doesn't recognize, just like the browser.

## How to run it

You need Rust (https://rustup.rs), `cargo install tauri-cli --version "^2" --locked` and the system dependencies from https://v2.tauri.app/start/prerequisites/ (on Debian/Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`; on macOS, `xcode-select --install`; on Windows, C++ Build Tools and WebView2).

```bash
cd apps/desktop/src-tauri
cargo tauri dev      # opens the app for testing
cargo tauri build    # installers in src-tauri/target/release/bundle/ (.msi/.exe, .app/.dmg, .deb/.rpm/.AppImage)
```

Each installer is built on its own system; there's no practical cross-compilation for macOS. Icons: `cargo tauri icon ../../web/public/icon-512.png`.

## Entry files

| File | What it does |
|---|---|
| `ui/index.html`, `ui/app.js` | Local connection screen (server address and auto-start) |
| `src-tauri/tauri.conf.json` | Window, identifier and installers |
| `src-tauri/capabilities/default.json` | Native permissions: only for the local screen |
| `src-tauri/src/` | Rust code: single-instance and autostart plugins |

## Tests

It has no automated tests yet: it's tested by hand with `cargo tauri dev` against a test server.

## Read more

Before distributing it: change the placeholder identifier `org.almacenabierto.escritorio` in `tauri.conf.json` to one from your own domain (later you can't without losing settings) and sign the code (unsigned, Windows shows SmartScreen and macOS blocks it). If the Tauri updater is added, its signing key goes in an environment variable in CI, never in the repository. Costs and options: [ADR 0009](../../docs/en/adr/0009-rust-rutas-calientes.md), part 2. Technical manual: [13.6 Desktop app](../../docs/en/manuales/tecnico/estandar.md#136-desktop-app-optional).
