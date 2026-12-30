<!-- fuente: apps/device-sdk/README.md c048f94bb34f -->
# SDK de equipamentos (apps/device-sdk)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

Cliente pequeno para conectar um equipamento ou programa próprio ao WMS sem instalar o gateway: envia eventos, recebe ordens com long polling e as confirma.

## Como rodar

É uma biblioteca. Os exemplos rodam com o token que o WMS fornece ao cadastrar o equipamento (é mostrado uma única vez; vai por variável de ambiente):

```bash
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
```

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `src/index.ts` | `connectDevice()`: `send`, `onCommand` e novas tentativas; o cabeçalho explica o formato no cabo |
| `src/testing.ts` | Servidor falso para testar um equipamento sem o WMS |
| `examples/` | Enviar leituras e escutar ordens |

As novas tentativas ficam em memória; se você precisa de fila em disco sem rede, use o [apps/gateway](../gateway/README.pt-BR.md).

## Testes

```bash
pnpm --filter @almacen/device-sdk test   # test/sdk.test.ts (vitest)
```

## Leia mais

- [Manual de equipamentos 9. SDK](../../docs/pt-BR/manuales/equipos/README.md#9-sdk-conectar-seu-próprio-equipamento) e [10. Formato no cabo](../../docs/pt-BR/manuales/equipos/README.md#10-formato-no-fio).
- Contrato de eventos e ordens: [apps/device-contract](../device-contract/README.pt-BR.md).
