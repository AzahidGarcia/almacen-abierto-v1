# Processos do sistema (referência gerada)

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

Estes são os processos de fábrica: os que valem enquanto uma organização não publicar outra versão com o editor (aba "Processos do sistema"). Cada etapa usa comandos que já existem; no editor não se programa lógica.

Como ler o diagrama: as caixas são etapas em ordem (tracejadas as opcionais, cinza as desativadas), os hexágonos são gatilhos automáticos e os paralelogramos são os eventos que saem para outros sistemas.

A coluna **Efeito** diz o que muda de verdade ao publicar e o que só documenta. Com efeito real hoje:

- Recebimento: etapa "Inspeção de qualidade" (lida em `modules/inbound-core.ts, qaPolicyFor`).
- Recebimento: gatilho "Endereçamento pronto ao receber" (lido em `modules/inbound-core.ts, createPutawayTask`).
- Endereçamento: etapa "Levar para a zona intermediária (duas etapas)" (lida em `modules/inbound-core.ts, createPutawayTask`).
- Inventário rotativo: gatilho "Endereço vazio ao separar" (lido em `modules/counts.ts, triggerCount`).
- Inventário rotativo: gatilho "Saldo zerado" (lido em `modules/counts.ts, triggerCount`).
- Inventário rotativo: gatilho "Diferença ao separar ou ressuprir" (lido em `modules/counts.ts, triggerCount`).
- Inventário rotativo: gatilho "Saldo abaixo do mínimo" (lido em `modules/counts.ts, triggerCount`).
- Separação e expedição: etapa "Lacre ao fechar a carga" (lida em `modules/loads.ts, load.close`).
- Separação e expedição: gatilho "Etiqueta ao fechar a caixa" (lido em `modules/devices-core.ts, printOnPackClose`).
- Devoluções: etapa "Inspecionar" (lida em `modules/returns.ts, rma.receive_line`).

Veja o [manual técnico](../manuales/tecnico/estandar.md) (seção do editor) e [conformidade](../cumplimiento.md).

| Processo | Id | Etapas | Gatilhos | Eventos |
|---|---|---|---|---|
| [Recebimento](#proceso-recepcion) | `recepcion` | 8 | 2 | 7 |
| [Endereçamento](#proceso-acomodo) | `acomodo` | 4 | 1 | 3 |
| [Inventário rotativo](#proceso-conteo-ciclico) | `conteo_ciclico` | 5 | 4 | 2 |
| [Separação e expedição](#proceso-surtido-embarque) | `surtido_embarque` | 9 | 2 | 7 |
| [Ressuprimento](#proceso-reabasto) | `reabasto` | 5 | 1 | 2 |
| [Devoluções](#proceso-devoluciones) | `devoluciones` | 5 | 0 | 6 |
| [Transferências](#proceso-traspasos) | `traspasos` | 4 | 1 | 3 |
| [Integrações e eventos](#proceso-integraciones) | `integraciones` | 5 | 1 | 4 |

<a id="proceso-recepcion"></a>

## Recebimento (`recepcion`)

Do agendamento do caminhão até fechar o recebimento (modules/inbound.ts, inbound-core.ts e inbound-quality.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Agendamento de doca | `dock.schedule` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 2 | Aviso de chegada (ASN ou pedido de compra) | `asn.create` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 3 | Abrir recebimento na doca | `receipt.open` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 4 | Receber linhas | `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 5 | Etiquetar palete (LPN) | `lpn.create`, `lpn.print` | opcional | ativa | operator |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 6 | Inspeção de qualidade | `receipt.inspection_decide`, `receipt.return_to_vendor` | opcional | ativa | supervisor |  | Efeito real: ativa, a configuração inbound.qa_inspection decide os detalhes. |
| 7 | Fechar recebimento | `receipt.close` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 8 | Resolver diferenças | `receipt.resolve_discrepancy`, `asn.close_short` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Endereçamento pronto ao receber | Receber linhas | Tarefas de endereçamento prontas para trabalhar assim que é recebido | ativado | Efeito real: ligado, a configuração inbound.putaway_release decide os detalhes. |
| Oferecer cross-dock | Receber linhas | Se um pedido estiver esperando o que foi recebido, oferece-se mandá-lo direto para a preparação | ativado | Só documenta. É decidido pela configuração inbound.crossdock_mode. |

| Evento | Etapa | Quem lê |
|---|---|---|
| `asn.created` | Aviso de chegada (ASN ou pedido de compra) | webhooks inscritos (se houver) |
| `receipt.arrival_exception` | Abrir recebimento na doca | webhooks inscritos (se houver) |
| `receipt.discrepancy` | Receber linhas | webhooks inscritos (se houver) |
| `inspection.created` | Receber linhas | webhooks inscritos (se houver) |
| `inspection.decided` | Inspeção de qualidade | webhooks inscritos (se houver) |
| `receipt.closed` | Fechar recebimento | webhooks inscritos (se houver) |
| `asn.discrepancies` | Fechar recebimento | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Recebimento"])
  e0["1. Agendamento de doca<br/>dock.schedule<br/>opcional, perfil supervisor"]
  e1["2. Aviso de chegada (ASN ou pedido de compra)<br/>asn.create<br/>opcional, perfil supervisor"]
  e2["3. Abrir recebimento na doca<br/>receipt.open<br/>obrigatória, perfil operator"]
  e3["4. Receber linhas<br/>receipt.receive_line, receipt.receive_lpn, receipt.receive_unknown, receipt.refuse<br/>obrigatória, perfil operator"]
  e4["5. Etiquetar palete (LPN)<br/>lpn.create, lpn.print<br/>opcional, perfil operator"]
  e5["6. Inspeção de qualidade<br/>receipt.inspection_decide, receipt.return_to_vendor<br/>opcional, perfil supervisor"]
  e6["7. Fechar recebimento<br/>receipt.close<br/>obrigatória, perfil operator"]
  e7["8. Resolver diferenças<br/>receipt.resolve_discrepancy, asn.close_short<br/>opcional, perfil supervisor"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> fin
  d0{{"Endereçamento pronto ao receber<br/>Tarefas de endereçamento prontas para trabalhar assim que é recebido"}}
  e3 -.->|dispara| d0
  d1{{"Oferecer cross-dock<br/>Se um pedido estiver esperando o que foi recebido, oferece-se mandá-lo direto para a preparação"}}
  e3 -.->|dispara| d1
  v0[/"asn.created"/]
  e1 -.->|evento| v0
  v1[/"receipt.arrival_exception"/]
  e2 -.->|evento| v1
  v2[/"receipt.discrepancy"/]
  e3 -.->|evento| v2
  v3[/"inspection.created"/]
  e3 -.->|evento| v3
  v4[/"inspection.decided"/]
  e5 -.->|evento| v4
  v5[/"receipt.closed"/]
  e6 -.->|evento| v5
  v6[/"asn.discrepancies"/]
  e6 -.->|evento| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4,e5,e7 opcional
```

<a id="proceso-acomodo"></a>

## Endereçamento (`acomodo`)

Da área de recebimento ao endereço de armazenagem (modules/inbound-putaway.ts e core/putaway-rules.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Prévia e liberação | `receipt.release_putaway` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 2 | Levar para a zona intermediária (duas etapas) | `putaway.confirm` | opcional | ativa | operator |  | Efeito real: ativa, a configuração inbound.putaway_two_step decide os detalhes. |
| 3 | Confirmar no endereço | `putaway.confirm`, `putaway.confirm_lpn` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 4 | Endereço cheio ou pausa | `putaway.report_full`, `putaway.pause` | opcional | ativa | operator |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Tarefa para o destino final | Levar para a zona intermediária (duas etapas) | Ao deixá-lo na zona intermediária, é criada a tarefa para o endereço final | ativado | Só documenta. Faz parte do endereçamento em duas etapas: é desativado junto com essa etapa. |

| Evento | Etapa | Quem lê |
|---|---|---|
| `putaway.released` | Prévia e liberação | webhooks inscritos (se houver) |
| `putaway.overflow` | Confirmar no endereço | webhooks inscritos (se houver) |
| `putaway.no_location` | Endereço cheio ou pausa | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Endereçamento"])
  e0["1. Prévia e liberação<br/>receipt.release_putaway<br/>opcional, perfil supervisor"]
  e1["2. Levar para a zona intermediária (duas etapas)<br/>putaway.confirm<br/>opcional, perfil operator"]
  e2["3. Confirmar no endereço<br/>putaway.confirm, putaway.confirm_lpn<br/>obrigatória, perfil operator"]
  e3["4. Endereço cheio ou pausa<br/>putaway.report_full, putaway.pause<br/>opcional, perfil operator"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Tarefa para o destino final<br/>Ao deixá-lo na zona intermediária, é criada a tarefa para o endereço final"}}
  e1 -.->|dispara| d0
  v0[/"putaway.released"/]
  e0 -.->|evento| v0
  v1[/"putaway.overflow"/]
  e2 -.->|evento| v1
  v2[/"putaway.no_location"/]
  e3 -.->|evento| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e3 opcional
```

<a id="proceso-conteo-ciclico"></a>

## Inventário rotativo (`conteo_ciclico`)

Contagens programadas (ABC, por zona ou item) e disparadas por eventos, com revisão de diferenças (modules/counts.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Programar contagens | `count.program_set`, `count.program_generate`, `count.plan_create` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 2 | Contagens por evento | `count.trigger`, `count.scan_triggers` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 3 | Contar | `count.submit` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 4 | Revisar e aplicar diferenças | `count.apply_variances`, `count.reject_variances` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 5 | Fechar o plano | `count.plan_close` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Endereço vazio ao separar | Contagens por evento | Conteo de la ubicación (empty_on_pick) | ativado | Efeito real: ligado, a configuração count.event_triggers decide os detalhes. |
| Saldo zerado | Contagens por evento | Conteo de la ubicación (zero_balance) | ativado | Efeito real: ligado, a configuração count.event_triggers decide os detalhes. |
| Diferença ao separar ou ressuprir | Contagens por evento | Conteo de la ubicación (pick_variance) | ativado | Efeito real: ligado, a configuração count.event_triggers decide os detalhes. |
| Saldo abaixo do mínimo | Contagens por evento | Conteo de la ubicación (below_min) | ativado | Efeito real: ligado, a configuração count.event_triggers decide os detalhes. |

| Evento | Etapa | Quem lê |
|---|---|---|
| `count.triggered` | Contagens por evento | webhooks inscritos (se houver) |
| `inventory.moved` | Revisar e aplicar diferenças | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Inventário rotativo"])
  e0["1. Programar contagens<br/>count.program_set, count.program_generate, count.plan_create<br/>opcional, perfil supervisor"]
  e1["2. Contagens por evento<br/>count.trigger, count.scan_triggers<br/>opcional, perfil supervisor"]
  e2["3. Contar<br/>count.submit<br/>obrigatória, perfil operator"]
  e3["4. Revisar e aplicar diferenças<br/>count.apply_variances, count.reject_variances<br/>obrigatória, perfil supervisor"]
  e4["5. Fechar o plano<br/>count.plan_close<br/>opcional, perfil supervisor"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Endereço vazio ao separar<br/>Conteo de la ubicación (empty_on_pick)"}}
  e1 -.->|dispara| d0
  d1{{"Saldo zerado<br/>Conteo de la ubicación (zero_balance)"}}
  e1 -.->|dispara| d1
  d2{{"Diferença ao separar ou ressuprir<br/>Conteo de la ubicación (pick_variance)"}}
  e1 -.->|dispara| d2
  d3{{"Saldo abaixo do mínimo<br/>Conteo de la ubicación (below_min)"}}
  e1 -.->|dispara| d3
  v0[/"count.triggered"/]
  e1 -.->|evento| v0
  v1[/"inventory.moved"/]
  e3 -.->|evento| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4 opcional
```

<a id="proceso-surtido-embarque"></a>

## Separação e expedição (`surtido_embarque`)

Do pedido ao caminhão: alocação, onda, separação, embalagem, carregamento e expedição (modules/outbound*.ts, picking.ts, packing.ts e loads.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Receber pedido | `order.create` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 2 | Alocar estoque | `order.allocate` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 3 | Planejar a carga | `load.create`, `load.assign` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 4 | Liberar (por onda ou por pedido) | `wave.plan`, `wave.release`, `order.release` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 5 | Separar | `pick.confirm`, `pick.short`, `pick.location_empty`, `pick.substitute` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 6 | Embalar | `pack.open`, `pack.add`, `pack.close`, `pack.finish` | opcional | ativa | operator |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 7 | Carregar o caminhão | `load.start`, `load.scan` | opcional | ativa | operator |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 8 | Lacre ao fechar a carga | `load.close` | opcional | ativa | supervisor |  | Efeito real: ativa, a configuração load.require_seal decide os detalhes. |
| 9 | Expedir | `shipment.ship`, `load.ship` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Etiqueta ao fechar a caixa | Embalar | Envia a etiqueta da caixa para a impressora configurada | ativado | Efeito real: ligado, a configuração devices.print_on_pack_close decide os detalhes. |
| Ressuprimento antes de separar | Liberar (por onda ou por pedido) | Tarefas de ressuprimento para o que a onda precisa | ativado | Só documenta. É decidido pelo modelo de onda (opção "ressuprir primeiro"). |

| Evento | Etapa | Quem lê |
|---|---|---|
| `order.created` | Receber pedido | webhooks inscritos (se houver) |
| `wave.released` | Liberar (por onda ou por pedido) | webhooks inscritos (se houver) |
| `pick.short` | Separar | webhooks inscritos (se houver) |
| `order.line_short` | Separar | webhooks inscritos (se houver) |
| `load.closed` | Lacre ao fechar a carga | webhooks inscritos (se houver) |
| `load.shipped` | Expedir | webhooks inscritos (se houver) |
| `order.shipped` | Expedir | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Separação e expedição"])
  e0["1. Receber pedido<br/>order.create<br/>obrigatória, perfil supervisor"]
  e1["2. Alocar estoque<br/>order.allocate<br/>obrigatória, perfil supervisor"]
  e2["3. Planejar a carga<br/>load.create, load.assign<br/>opcional, perfil supervisor"]
  e3["4. Liberar (por onda ou por pedido)<br/>wave.plan, wave.release, order.release<br/>obrigatória, perfil supervisor"]
  e4["5. Separar<br/>pick.confirm, pick.short, pick.location_empty, pick.substitute<br/>obrigatória, perfil operator"]
  e5["6. Embalar<br/>pack.open, pack.add, pack.close, pack.finish<br/>opcional, perfil operator"]
  e6["7. Carregar o caminhão<br/>load.start, load.scan<br/>opcional, perfil operator"]
  e7["8. Lacre ao fechar a carga<br/>load.close<br/>opcional, perfil supervisor"]
  e8["9. Expedir<br/>shipment.ship, load.ship<br/>obrigatória, perfil supervisor"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> e8
  e8 --> fin
  d0{{"Etiqueta ao fechar a caixa<br/>Envia a etiqueta da caixa para a impressora configurada"}}
  e5 -.->|dispara| d0
  d1{{"Ressuprimento antes de separar<br/>Tarefas de ressuprimento para o que a onda precisa"}}
  e3 -.->|dispara| d1
  v0[/"order.created"/]
  e0 -.->|evento| v0
  v1[/"wave.released"/]
  e3 -.->|evento| v1
  v2[/"pick.short"/]
  e4 -.->|evento| v2
  v3[/"order.line_short"/]
  e4 -.->|evento| v3
  v4[/"load.closed"/]
  e7 -.->|evento| v4
  v5[/"load.shipped"/]
  e8 -.->|evento| v5
  v6[/"order.shipped"/]
  e8 -.->|evento| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e5,e6,e7 opcional
```

<a id="proceso-reabasto"></a>

## Ressuprimento (`reabasto`)

Abastecer os endereços de separação a partir da armazenagem: mínimo e máximo, urgente e falta na origem (modules/replenish.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Regras de mínimo e máximo | `replenish.rule_set` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 2 | Gerar tarefas | `replenish.generate` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 3 | Ressuprimento urgente | `replenish.urgent` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 4 | Confirmar ressuprimento | `replenish.confirm` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 5 | Falta na origem | `replenish.short` | opcional | ativa | operator |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Contagem da origem | Falta na origem | Contagem do endereço de origem | ativado | Só documenta. É controlado pelo gatilho "Diferença ao separar ou ressuprir" do processo Inventário rotativo. |

| Evento | Etapa | Quem lê |
|---|---|---|
| `replenish.no_source` | Gerar tarefas | webhooks inscritos (se houver) |
| `count.triggered` | Falta na origem | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Ressuprimento"])
  e0["1. Regras de mínimo e máximo<br/>replenish.rule_set<br/>obrigatória, perfil supervisor"]
  e1["2. Gerar tarefas<br/>replenish.generate<br/>obrigatória, perfil supervisor"]
  e2["3. Ressuprimento urgente<br/>replenish.urgent<br/>opcional, perfil supervisor"]
  e3["4. Confirmar ressuprimento<br/>replenish.confirm<br/>obrigatória, perfil operator"]
  e4["5. Falta na origem<br/>replenish.short<br/>opcional, perfil operator"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Contagem da origem<br/>Contagem do endereço de origem"}}
  e4 -.->|dispara| d0
  v0[/"replenish.no_source"/]
  e1 -.->|evento| v0
  v1[/"count.triggered"/]
  e4 -.->|evento| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e4 opcional
```

<a id="proceso-devoluciones"></a>

## Devoluções (`devoluciones`)

Devoluções de cliente (RMA), inspeção unidade por unidade, destruição e devolução ao fornecedor (modules/returns.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Autorizar a devolução (RMA) | `rma.create` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 2 | Receber na mesa de devoluções | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 3 | Inspecionar | `rma.inspect` | opcional | ativa | operator |  | Efeito real: ativa, a configuração returns.inspection_required decide os detalhes. |
| 4 | Destruir ou devolver ao fornecedor | `disposal.create`, `rtv.create`, `rtv.pick`, `rtv.ship` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 5 | Fechar a devolução | `rma.close` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |

| Evento | Etapa | Quem lê |
|---|---|---|
| `rma.created` | Autorizar a devolução (RMA) | webhooks inscritos (se houver) |
| `rma.line_received` | Receber na mesa de devoluções | webhooks inscritos (se houver) |
| `rma.inspected` | Inspecionar | webhooks inscritos (se houver) |
| `inventory.disposed` | Destruir ou devolver ao fornecedor | webhooks inscritos (se houver) |
| `rtv.shipped` | Destruir ou devolver ao fornecedor | webhooks inscritos (se houver) |
| `rma.closed` | Fechar a devolução | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Devoluções"])
  e0["1. Autorizar a devolução (RMA)<br/>rma.create<br/>opcional, perfil supervisor"]
  e1["2. Receber na mesa de devoluções<br/>rma.receive_open, rma.receive_line, rma.receive_close<br/>obrigatória, perfil operator"]
  e2["3. Inspecionar<br/>rma.inspect<br/>opcional, perfil operator"]
  e3["4. Destruir ou devolver ao fornecedor<br/>disposal.create, rtv.create, rtv.pick, rtv.ship<br/>opcional, perfil supervisor"]
  e4["5. Fechar a devolução<br/>rma.close<br/>obrigatória, perfil supervisor"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  v0[/"rma.created"/]
  e0 -.->|evento| v0
  v1[/"rma.line_received"/]
  e1 -.->|evento| v1
  v2[/"rma.inspected"/]
  e2 -.->|evento| v2
  v3[/"inventory.disposed"/]
  e3 -.->|evento| v3
  v4[/"rtv.shipped"/]
  e3 -.->|evento| v4
  v5[/"rma.closed"/]
  e4 -.->|evento| v5
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e2,e3 opcional
```

<a id="proceso-traspasos"></a>

## Transferências (`traspasos`)

Entre armazéns da mesma organização, com estoque em trânsito visível (modules/transfers.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Criar a transferência | `inventory.transfer_create` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 2 | Enviar | `inventory.transfer_ship` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |
| 3 | Receber no destino | `inventory.transfer_receipt_start`, `inventory.transfer_receive` | obrigatória | ativa | operator |  | Sempre acontece: faz parte do sistema. |
| 4 | Fechar e explicar diferenças | `inventory.transfer_close` | obrigatória | ativa | supervisor |  | Sempre acontece: faz parte do sistema. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Contagem por sobra | Receber no destino | Contagem do endereço de origem quando chega a mais | ativado | Só documenta. Sempre é pedido: uma sobra quase sempre é um erro de digitação na origem. |

| Evento | Etapa | Quem lê |
|---|---|---|
| `transfer.shipped` | Enviar | webhooks inscritos (se houver) |
| `transfer.received` | Receber no destino | webhooks inscritos (se houver) |
| `transfer.closed` | Fechar e explicar diferenças | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Transferências"])
  e0["1. Criar a transferência<br/>inventory.transfer_create<br/>obrigatória, perfil supervisor"]
  e1["2. Enviar<br/>inventory.transfer_ship<br/>obrigatória, perfil supervisor"]
  e2["3. Receber no destino<br/>inventory.transfer_receipt_start, inventory.transfer_receive<br/>obrigatória, perfil operator"]
  e3["4. Fechar e explicar diferenças<br/>inventory.transfer_close<br/>obrigatória, perfil supervisor"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Contagem por sobra<br/>Contagem do endereço de origem quando chega a mais"}}
  e2 -.->|dispara| d0
  v0[/"transfer.shipped"/]
  e1 -.->|evento| v0
  v1[/"transfer.received"/]
  e2 -.->|evento| v1
  v2[/"transfer.closed"/]
  e3 -.->|evento| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
```

<a id="proceso-integraciones"></a>

## Integrações e eventos (`integraciones`)

O que entra pela caixa de entrada (cada mensagem vira um comando pelo mapeamento dela) e o que sai por webhooks a partir da outbox (modules/integrations.ts). Versão de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Perfil | Condição | Efeito |
|---|---|---|---|---|---|---|---|
| 1 | Publicar o mapeamento de mensagens | `mapping.publish` | obrigatória | ativa | admin |  | Sempre acontece: faz parte do sistema. |
| 2 | Receber mensagem na caixa de entrada | `order.create`, `asn.create`, `item.create` | obrigatória | ativa | integration |  | Sempre acontece: faz parte do sistema. |
| 3 | Reprocessar com erro | `integration.reprocess` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 4 | Inscrever webhooks | `webhook.subscribe` | opcional | ativa | admin |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |
| 5 | Publicar foto do estoque | `inventory.publish_snapshot` | opcional | ativa | supervisor |  | Só documenta: desativá-la, alterar o perfil ou a condição dela não muda o que o sistema faz. |

| Gatilho | Etapa | O que cria | Estado | Efeito |
|---|---|---|---|---|
| Entrega a webhooks | Inscrever webhooks | Cada evento da outbox é enviado aos webhooks inscritos, com novas tentativas | ativado | Só documenta. Sempre ativo: é controlado pelas inscrições (webhook.subscribe e webhook.deactivate). |

| Evento | Etapa | Quem lê |
|---|---|---|
| `order.created` | Receber mensagem na caixa de entrada | webhooks inscritos (se houver) |
| `asn.created` | Receber mensagem na caixa de entrada | webhooks inscritos (se houver) |
| `item.created` | Receber mensagem na caixa de entrada | webhooks inscritos (se houver) |
| `inventory.snapshot` | Publicar foto do estoque | webhooks inscritos (se houver) |

```mermaid
flowchart TD
  inicio(["Início: Integrações e eventos"])
  e0["1. Publicar o mapeamento de mensagens<br/>mapping.publish<br/>obrigatória, perfil admin"]
  e1["2. Receber mensagem na caixa de entrada<br/>order.create, asn.create, item.create<br/>obrigatória, perfil integration"]
  e2["3. Reprocessar com erro<br/>integration.reprocess<br/>opcional, perfil supervisor"]
  e3["4. Inscrever webhooks<br/>webhook.subscribe<br/>opcional, perfil admin"]
  e4["5. Publicar foto do estoque<br/>inventory.publish_snapshot<br/>opcional, perfil supervisor"]
  fin(["Fim"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Entrega a webhooks<br/>Cada evento da outbox é enviado aos webhooks inscritos, com novas tentativas"}}
  e3 -.->|dispara| d0
  v0[/"order.created"/]
  e1 -.->|evento| v0
  v1[/"asn.created"/]
  e1 -.->|evento| v1
  v2[/"item.created"/]
  e1 -.->|evento| v2
  v3[/"inventory.snapshot"/]
  e4 -.->|evento| v3
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e3,e4 opcional
```

