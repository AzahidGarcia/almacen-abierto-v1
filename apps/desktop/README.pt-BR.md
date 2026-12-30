<!-- fuente: apps/desktop/README.md fc7a8ef19a53 -->
# App desktop (apps/desktop)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

Invólucro nativo com Tauri 2 do mesmo PWA para Windows, macOS e Linux: a janela carrega o PWA servido pelo seu servidor, então ele se atualiza sozinho e a sessão funciona igual à do navegador.

Status: configuração mínima, **ainda sem compilar em nenhuma plataforma** (a máquina em que foi escrito não tem GTK nem WebKit). As dependências de Rust foram resolvidas (`src-tauri/Cargo.lock`). Decisão e custos: [ADR 0009](../../docs/pt-BR/adr/0009-rust-rutas-calientes.md), parte 2.

O que faz hoje: pede uma vez o endereço do servidor (só `https://`, ou `http://localhost` para testes) e o memoriza; opção "Abrir ao iniciar a sessão"; uma única instância; as páginas do servidor não têm acesso a funções nativas; recusa certificados que o sistema não reconhece, igual ao navegador.

## Como rodar

Você precisa do Rust (https://rustup.rs), de `cargo install tauri-cli --version "^2" --locked` e das dependências de sistema de https://v2.tauri.app/start/prerequisites/ (no Debian/Ubuntu: `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`; no macOS, `xcode-select --install`; no Windows, C++ Build Tools e WebView2).

```bash
cd apps/desktop/src-tauri
cargo tauri dev      # abre o app para testar
cargo tauri build    # instaladores em src-tauri/target/release/bundle/ (.msi/.exe, .app/.dmg, .deb/.rpm/.AppImage)
```

Cada instalador é compilado no próprio sistema; não há compilação cruzada prática para macOS. Ícones: `cargo tauri icon ../../web/public/icon-512.png`.

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `ui/index.html`, `ui/app.js` | Tela local de conexão (endereço do servidor e inicialização automática) |
| `src-tauri/tauri.conf.json` | Janela, identificador e instaladores |
| `src-tauri/capabilities/default.json` | Permissões nativas: só para a tela local |
| `src-tauri/src/` | Código Rust: plugins de instância única e autostart |

## Testes

Ainda não tem testes automáticos: é testado à mão com `cargo tauri dev` contra um servidor de testes.

## Leia mais

Antes de distribuí-lo: troque o identificador provisório `org.almacenabierto.escritorio` do `tauri.conf.json` por um de domínio próprio (depois não dá mais para trocar sem perder as configurações) e assine o código (sem assinatura, o Windows mostra o SmartScreen e o macOS o bloqueia). Se o atualizador do Tauri for adicionado, a chave de assinatura dele vai por variável de ambiente no CI, nunca no repositório. Custos e opções: [ADR 0009](../../docs/pt-BR/adr/0009-rust-rutas-calientes.md), parte 2. Manual técnico: [13.6 App desktop](../../docs/pt-BR/manuales/tecnico/estandar.md#136-app-desktop-opcional).
