<!-- fuente: docs/adr/0005-framework-web.md 97d08d6afeda -->
# ADR 0005: Hono no servidor e React com Vite como PWA no cliente

[Español](../../adr/0005-framework-web.md) · [English](../../en/adr/0005-framework-web.md) · [简体中文](../../zh-CN/adr/0005-framework-web.md) · [日本語](../../ja/adr/0005-framework-web.md) · **Português** · [Deutsch](../../de/adr/0005-framework-web.md)

Data: 2026-12-19 · Status: aceita

## Contexto
O sistema é usado no galpão com coletores Android, celulares baratos e tablets,
com Wi-Fi que cai entre racks metálicos e dentro de câmaras frias, e
no desktop para supervisão. É instalado por PMEs no próprio servidor, às vezes
em um mini PC. As telas quase sempre chamam um comando e mostram o
resultado; a lógica fica no servidor.

Opções consideradas:
- Framework de servidor com páginas geradas no servidor (Next.js, Remix).
- Aplicativo nativo por plataforma (Android, iOS, Windows).
- API pequena + aplicativo web instalável (PWA) que funciona sem rede.

## Decisão
- **Servidor: Hono** sobre `@hono/node-server`. É pequeno, sem dependências
  pesadas, com middleware simples para cabeçalhos de segurança, limites e
  sessão. A API é genérica (`/api/commands/:nombre`, `/api/queries/:nombre`)
  porque os comandos se descrevem sozinhos; não são necessárias centenas de rotas.
- **Validação: zod 4**, que fornece o esquema, as mensagens em espanhol e o JSON
  Schema com que são gerados formulários, OpenAPI, modelos de migração e
  o catálogo da IA.
- **Cliente: React 19 + Vite 6 + vite-plugin-pwa**, servido pelo mesmo
  processo. Instala-se como app no Android, iOS, Windows, macOS e Linux sem
  lojas, atualiza-se sozinho e guarda uma fila de comandos no IndexedDB.
- **Telas RF como dados** (`BASE_FLOWS`), desenhadas por um único motor
  (`RfRunner`), para que uma empresa crie variantes sem programar.

## Consequências
- Uma única implantação e uma única linguagem (TypeScript) de ponta a ponta.
- O PWA funciona em qualquer navegador moderno, inclusive nos coletores Zebra
  e Honeywell com Android (o coletor digita como um teclado).
- Não há renderização no servidor: o primeiro carregamento depende de JavaScript. É
  aceitável para uma ferramenta de trabalho com login; não é um site público.
- Sem acesso a hardware que o navegador não expõe (impressão direta por USB,
  leitores Bluetooth fora do modo teclado). As impressoras são usadas pela rede
  (ZPL na porta 9100) e os leitores no modo teclado.
