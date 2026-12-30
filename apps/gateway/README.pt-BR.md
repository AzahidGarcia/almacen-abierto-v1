<!-- fuente: apps/gateway/README.md a78eeb92c011 -->
# Gateway de equipamentos (apps/gateway)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

Programa que roda no armazém e traduz entre cada equipamento (impressoras, leitores, balanças, RFID, MQTT, CLP, luzes, voz, robôs) e o contrato de equipamentos do WMS, com fila em disco sem rede.

## Como rodar

```bash
cp apps/gateway/examples/gateway.ejemplo.yaml gateway.yaml                     # edite equipamentos e tokens (por variável de ambiente)
pnpm --filter @almacen/gateway start -- --config gateway.yaml --check         # verifica a conexão com cada equipamento e com o WMS
pnpm --filter @almacen/gateway start -- --config gateway.yaml                 # deixa rodando
pnpm --filter @almacen/gateway start -- --adaptadores                         # lista os adaptadores
pnpm --filter @almacen/gateway simular                                        # simuladores para testar sem hardware
```

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `src/cli.ts` | O programa: lê a configuração, verifica (`--check`) ou inicia |
| `src/config.ts` | Lê e valida o YAML; os tokens vêm de variáveis de ambiente |
| `src/gateway.ts` | Inicia um `DeviceRunner` (`src/runner.ts`) por equipamento |
| `src/queue.ts` | Fila de eventos em disco e log de ordens (nada se perde sem rede) |
| `src/adapters/index.ts` | Lista de adaptadores; como adicionar um está no cabeçalho |
| `src/simulators/` | Simuladores de impressora, balança, leitor, RFID, MQTT, CLP, luzes, voz e robôs |

O contrato (eventos e ordens) fica em [apps/device-contract](../device-contract/README.pt-BR.md).

## Testes

```bash
pnpm --filter @almacen/gateway test    # adaptadores contra seus simuladores, configuração, fila e assistente (vitest)
```

Todo o hardware foi testado só com simuladores; o que falta testar com equipamento real está no manual de equipamentos, seção 13.

## Leia mais

- [Manual de equipamentos](../../docs/pt-BR/manuales/equipos/README.md): instalá-lo como serviço, cada adaptador, formato no cabo, adicionar um adaptador.
- [Conectar um equipamento](../../docs/pt-BR/manuales/equipos/conectar-un-equipo.md): guia para pessoas não técnicas.
- [Automação](../../docs/pt-BR/manuales/equipos/automatizacion.md): robôs, esteiras, luzes e voz.
