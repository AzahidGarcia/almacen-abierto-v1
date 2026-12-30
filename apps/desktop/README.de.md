<!-- fuente: apps/desktop/README.md fc7a8ef19a53 -->
# Desktop-App (apps/desktop)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Native Hülle mit Tauri 2 um dieselbe PWA für Windows, macOS und Linux: Das Fenster lädt die PWA, die dein Server ausliefert, also aktualisiert sie sich selbst, und die Sitzung funktioniert genauso wie im Browser.

Status: Minimalkonfiguration, **bisher auf keiner Plattform kompiliert** (auf dem Rechner, auf dem sie geschrieben wurde, gibt es weder GTK noch WebKit). Die Rust-Abhängigkeiten wurden aufgelöst (`src-tauri/Cargo.lock`). Entscheidung und Kosten: [ADR 0009](../../docs/de/adr/0009-rust-rutas-calientes.md), Teil 2.

Was sie heute kann: fragt einmal nach der Serveradresse (nur `https://`, oder `http://localhost` für Tests) und merkt sie sich; Option „Abrir al iniciar sesión“ (beim Anmelden am Rechner öffnen); nur eine Instanz; die Seiten des Servers haben keinen Zugriff auf native Funktionen; lehnt Zertifikate ab, die das System nicht kennt, genau wie der Browser.

## So startest du es

Du brauchst Rust (https://rustup.rs), `cargo install tauri-cli --version "^2" --locked` und die Systemabhängigkeiten von https://v2.tauri.app/start/prerequisites/ (unter Debian/Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`; unter macOS `xcode-select --install`; unter Windows C++ Build Tools und WebView2).

```bash
cd apps/desktop/src-tauri
cargo tauri dev      # öffnet die App zum Testen
cargo tauri build    # Installer in src-tauri/target/release/bundle/ (.msi/.exe, .app/.dmg, .deb/.rpm/.AppImage)
```

Jeder Installer wird auf seinem eigenen System kompiliert; für macOS gibt es keine praktikable Cross-Kompilierung. Icons: `cargo tauri icon ../../web/public/icon-512.png`.

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `ui/index.html`, `ui/app.js` | Lokaler Verbindungsbildschirm (Serveradresse und Autostart) |
| `src-tauri/tauri.conf.json` | Fenster, Kennung und Installer |
| `src-tauri/capabilities/default.json` | Native Berechtigungen: nur für den lokalen Bildschirm |
| `src-tauri/src/` | Rust-Code: Plugins für Einzelinstanz und Autostart |

## Tests

Automatische Tests gibt es noch nicht: Getestet wird von Hand mit `cargo tauri dev` gegen einen Testserver.

## Weiterlesen

Bevor du sie verteilst: Ersetze die vorläufige Kennung `org.almacenabierto.escritorio` in `tauri.conf.json` durch eine mit eigener Domain (später geht das nicht mehr, ohne Einstellungen zu verlieren), und signiere den Code (ohne Signatur zeigt Windows SmartScreen an, und macOS blockiert sie). Kommt der Tauri-Updater dazu, gehört sein Signaturschlüssel als Umgebungsvariable in die CI, niemals ins Repository. Kosten und Optionen: [ADR 0009](../../docs/de/adr/0009-rust-rutas-calientes.md), Teil 2. Technisches Handbuch: [13.6 Desktop-App](../../docs/de/manuales/tecnico/estandar.md#136-desktop-app-optional).
