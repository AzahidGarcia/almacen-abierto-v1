# App de escritorio (apps/desktop)

Envoltura nativa con Tauri 2 de la misma PWA para Windows, macOS y Linux: la ventana carga la PWA que sirve tu servidor, así que se actualiza sola y la sesión funciona igual que en el navegador.

Estado: configuración mínima, **sin compilar todavía en ninguna plataforma** (la máquina donde se escribió no tiene GTK ni WebKit). Las dependencias de Rust sí se resolvieron (`src-tauri/Cargo.lock`). Decisión y costos: [ADR 0009](../../docs/adr/0009-rust-rutas-calientes.md), parte 2.

Qué hace hoy: pide una vez la dirección del servidor (solo `https://`, o `http://localhost` para pruebas) y la recuerda; opción "Abrir al iniciar sesión"; una sola instancia; las páginas del servidor no tienen acceso a funciones nativas; rechaza certificados que el sistema no reconoce, igual que el navegador.

## Cómo correrlo

Necesitas Rust (https://rustup.rs), `cargo install tauri-cli --version "^2" --locked` y las dependencias de sistema de https://v2.tauri.app/start/prerequisites/ (en Debian/Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`; en macOS, `xcode-select --install`; en Windows, C++ Build Tools y WebView2).

```bash
cd apps/desktop/src-tauri
cargo tauri dev      # abre la app para probar
cargo tauri build    # instaladores en src-tauri/target/release/bundle/ (.msi/.exe, .app/.dmg, .deb/.rpm/.AppImage)
```

Cada instalador se compila en su propio sistema; no hay compilación cruzada práctica para macOS. Íconos: `cargo tauri icon ../../web/public/icon-512.png`.

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `ui/index.html`, `ui/app.js` | Pantalla local de conexión (dirección del servidor y arranque automático) |
| `src-tauri/tauri.conf.json` | Ventana, identificador e instaladores |
| `src-tauri/capabilities/default.json` | Permisos nativos: solo para la pantalla local |
| `src-tauri/src/` | Código Rust: plugins de una sola instancia y autostart |

## Pruebas

No tiene pruebas automáticas todavía: se prueba a mano con `cargo tauri dev` contra un servidor de pruebas.

## Leer más

Antes de repartirla: cambia el identificador provisional `org.almacenabierto.escritorio` de `tauri.conf.json` por uno de un dominio propio (después ya no se puede sin perder ajustes) y firma el código (sin firma, Windows muestra SmartScreen y macOS la bloquea). Si se agrega el actualizador de Tauri, su llave de firma va por variable de entorno en el CI, nunca en el repositorio. Costos y opciones: [ADR 0009](../../docs/adr/0009-rust-rutas-calientes.md), parte 2. Manual técnico: [13.6 App de escritorio](../../docs/manuales/tecnico/estandar.md#136-app-de-escritorio-opcional).
