<!-- fuente: apps/terminal/README.md b8f420f74dae -->
# Modo terminal (apps/terminal)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

Os mesmos fluxos RF do coletor por SSH (ou telnet, desativado por padrão) para coletores antigos com emulador VT100/VT220, sem navegador; usa o mesmo motor e os mesmos comandos que o coletor web.

## Como rodar

Precisa do servidor do WMS rodando. Tudo é configurado com variáveis de ambiente (lista completa em `src/config.ts`); não leva segredos no repositório.

```bash
TERMINAL_API_URL=http://localhost:8080 pnpm --filter @almacen/terminal start   # SSH na porta 2222
ssh -p 2222 20x16@localhost    # o usuário SSH escolhe o perfil de tela; a pessoa entra com o usuário dela no WMS
```

Com Docker Compose: perfil `terminal` (`docker/terminal/Dockerfile`). Telnet só com `TERMINAL_TELNET=true` e em rede isolada: trafega sem criptografia.

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `src/cli.ts` | Inicia o servidor com a configuração do ambiente |
| `src/servidor.ts` | Escuta SSH (`servidor-ssh.ts`) e, se ligado, telnet (`servidor-telnet.ts`) |
| `src/sesion.ts` | Uma pessoa no coletor: entrar, escolher o fluxo, digitar cada passo e enviar o comando (motor `apps/server/src/modules/rf-engine.ts`) |
| `src/pantalla.ts` | Desenha a tela nos perfis 20x16, 16x8, 40x8 e 80x24 |
| `src/textos.ts`, `src/idiomas/` | Idioma de cada coletor (F7) e seus catálogos; largura dupla de chinês e japonês em `src/pantalla.ts` |
| `src/teclas.ts` | Mapa de teclas (F1 ajuda, F3 voltar…), alterável com `TERMINAL_TECLAS` |
| `src/registro.ts` | Retoma a tarefa em andamento se o coletor perde o sinal |
| `src/api.ts` | Cliente do WMS com chave de idempotência por comando |

## Testes

```bash
pnpm --filter @almacen/terminal test    # telas, teclas, fluxos, retomada e telnet (vitest)
pnpm --filter @almacen/terminal bench   # quanto adiciona a cada tela em relação ao coletor web
```

`test/flujos.test.ts` usa um Postgres local com os auxiliares do servidor (`TEST_DATABASE_NAME`); o bench usa `BENCH_DATABASE_NAME`.

## Leia mais

- [Manual técnico 13.10 Modo terminal](../../docs/pt-BR/manuales/tecnico/estandar.md#1310-modo-terminal-coletores-vt100vt220-sem-navegador): design, segurança e medição.
- [Manual de administração 13.5](../../docs/pt-BR/manuales/administracion/estandar.md#135-modo-terminal-coletores-com-emulador-vt100vt220-ssh-ou-telnet): configurar os coletores.
