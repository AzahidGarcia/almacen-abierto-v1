<!-- fuente: docs/adr/0007-worker-de-trabajos-en-postgres.md cdb2f2dc1f0c -->
# ADR 0007: Fila de trabalhos e outbox no Postgres, com o worker no mesmo processo

[Español](../../adr/0007-worker-de-trabajos-en-postgres.md) · [English](../../en/adr/0007-worker-de-trabajos-en-postgres.md) · [简体中文](../../zh-CN/adr/0007-worker-de-trabajos-en-postgres.md) · [日本語](../../ja/adr/0007-worker-de-trabajos-en-postgres.md) · **Português** · [Deutsch](../../de/adr/0007-worker-de-trabajos-en-postgres.md)

Data: 2026-12-19 · Status: aceita

## Contexto
Há trabalho que não deve ser feito dentro da requisição: entregar webhooks com
novas tentativas, validar e aplicar lotes de migração de dezenas de milhares de linhas,
reprocessar mensagens de integrações, selar a auditoria, tirar fotos da
armazenagem para a cobrança 3PL e ler a pasta EDI. E um evento ("pedido
expedido") nunca deve sair por algo que não foi salvo, nem se perder se foi
salvo.

Opções consideradas: Redis com uma biblioteca de filas, um broker (RabbitMQ,
Kafka) ou tabelas no mesmo Postgres.

## Decisão
- **Outbox**: `ctx.emit` insere em `wms.outbox_event` dentro da
  transação do comando. O evento existe se e somente se a alteração existe.
- **Fila**: `wms.job` com estado, tentativas, `run_at` e último erro. É consumida com
  `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`; vários
  workers não colidem. Nova tentativa com espera crescente (até 1 hora) e estado
  `failed` quando as tentativas se esgotam.
- **Worker no mesmo processo** (`worker.ts`) por simplicidade; separa-se com
  `WORKER_ONLY=true` e desliga-se em um processo com `WORKER=false`.
- Tarefas periódicas com `registerPeriodic` e assinantes com `onEvents`.

## Consequências
- Uma única peça de infraestrutura para fazer backup, monitorar e proteger.
- Enfileirar a partir de um comando é um `INSERT` com `ctx.tx`: se o comando
  é desfeito, o trabalho não existe.
- As entregas são "pelo menos uma vez": os consumidores devem usar
  `X-Almacen-Event-Id` para ignorar repetidos (documentado em integrações).
- O desempenho basta para os volumes medidos (ver `pnpm bench`); se
  um dia forem necessários milhares de eventos por segundo, o outbox já permite
  conectar um broker sem mudar os comandos.
