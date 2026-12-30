<!-- fuente: apps/device-contract/README.md 9bb45a1ee12c -->
# Contrato de equipamentos (apps/device-contract)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

Esquemas zod comuns ao servidor, ao gateway e ao SDK: quais eventos um equipamento envia ao WMS e quais ordens recebe, com o id único de cada um para não ser processado duas vezes.

## Como rodar

Não roda sozinho: é uma biblioteca importada por `apps/server`, `apps/gateway` e `apps/device-sdk` (`@almacen/device-contract`).

```bash
pnpm --filter @almacen/device-contract build   # compila em dist/ (usado pela imagem Docker)
```

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `src/index.ts` | Tipos de equipamento, eventos (leitura, peso, RFID, desvio, luz, voz, robô…), ordens, ack e rotas da API de equipamentos |

Uma mudança aqui muda o formato no cabo de todos os equipamentos: publique-a junto com o servidor, o gateway e o SDK, e gere de novo a referência (`pnpm docs:generate` escreve `docs/referencia/eventos.md`).

## Testes

Não tem testes próprios: o contrato é testado onde é usado (`apps/server/test/equipos.test.ts`, `apps/server/test/equipos-cable.test.ts`, `apps/gateway/test/` e `apps/device-sdk/test/`).

```bash
pnpm --filter @almacen/device-contract typecheck
```

## Leia mais

- [Referência de eventos e contrato de equipamentos](../../docs/referencia/eventos.md) (gerada).
- [ADR 0010 Equipamentos externos](../../docs/pt-BR/adr/0010-equipos-externos.md): por que um contrato e um gateway.
