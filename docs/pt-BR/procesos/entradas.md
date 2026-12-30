<!-- fuente: docs/procesos/entradas.md 11d0ae567a04 -->
# Entradas: recebimento, qualidade e endereçamento

[Español](../../procesos/entradas.md) · [English](../../en/procesos/entradas.md) · [简体中文](../../zh-CN/procesos/entradas.md) · [日本語](../../ja/procesos/entradas.md) · **Português** · [Deutsch](../../de/procesos/entradas.md)

Documento de processo do bloco de entradas do almacen-abierto. Está escrito
como um consultor de implantação o deixaria depois de levantar o processo
no galpão: o que acontece em uma doca real, o que dá errado, quem resolve e o que se
configura. No fim estão a matriz de lacunas contra o código e o que fica
pendente.

Todo o design é próprio. As fontes públicas da seção 6 foram usadas só
para contrastar o catálogo de processos e exceções.

---

## 1. Perfis

| Perfil | O que faz nas entradas | Permissões típicas no almacen-abierto |
|---|---|---|
| Conferente / operador de doca | Abre o recebimento, escaneia, registra lote, validade, série, temperatura e avarias; recusa na doca; recebe o desconhecido | `receipt.receive_line`, `receipt.open`, `receipt.close` (perfil `operator`) |
| Operador de empilhadeira / endereçador | Leva o recebido ao endereço dele; avisa se está cheio; deixa pela metade | `putaway.confirm` (perfil `operator`) |
| Supervisor de recebimento | Fecha com falta, aprova exceções, resolve divergências e investigações, revisa e libera o endereçamento | `asn.*`, `receipt.*`, `approval.decide` (perfil `supervisor`) |
| Qualidade (QA) | Dá parecer sobre o que está bloqueado: aprova, rejeita ou parcial; manda para devolução | `receipt.inspection_decide`, `receipt.return_to_vendor` (hoje dentro de `receipt.*`; pode ser dado a um perfil próprio de qualidade) |
| Compras / dados mestres | Cria ordens de compra e itens; trata faltas e itens desconhecidos | `asn.create`, `item.create` |
| Sistemas externos (ERP, EDI) | Enviam ASN, ordens de compra e transferências | perfil `integration` (`asn.create`) |

Regra dos quatro olhos: o que ultrapassa uma política (receber a mais, item não
esperado, validade curta, descarregar sem agendamento, corrigir o que outra pessoa fez) é
aprovado por alguém diferente de quem pediu.

---

## 2. Catálogo de processos e variantes

### 2.1 Documentos esperados

| Processo | Variante | Como se faz | Comando |
|---|---|---|---|
| Aviso de chegada (ASN) | Do fornecedor, por EDI/API/importação; com linhas por lote e validade e, opcionalmente, com a etiqueta de cada palete (LPN/SSCC) | Registra-se o que vem | `asn.create` (`docKind: asn`) |
| Ordem de compra sem ASN | Fornecedor que não envia aviso (comum em lojas, autopeças, fornecedores pequenos) | Recebe-se contra a OC | `asn.create` (`docKind: purchase_order`) e `receipt.open` com `poNumber` |
| Transferência entre armazéns | O armazém de origem expede e o de destino recebe | Gancho: o bloco de transferências chama `asn.expect_transfer`; ao fechar, emite-se `transfer.received` com as diferenças | `asn.expect_transfer`, `receipt.open` com `transferNumber` |
| Recebimento às cegas | Sem documento (lojas de conveniência, entregas diretas, devoluções de rota) | Abre-se o recebimento sem número | `receipt.open` sem documento |
| Cancelamento | O documento não vai mais chegar | Só se o recebimento não começou | `asn.cancel` |

### 2.2 Recebimento na doca

1. **Chegada do caminhão.** Busca-se o agendamento do documento. Resultado: no horário,
   atrasado, adiantado ou sem agendamento. O agendamento fica como "chegou". Se a política pedir,
   descarregar sem agendamento precisa de aprovação.
2. **Abertura** em uma doca (endereço do tipo recebimento).
3. **Registro por linha:** por unidade, por caixa (unidade de medida ou código de
   barras da caixa) ou por palete completo (uma leitura da etiqueta LPN
   recebe todas as linhas que o ASN anuncia para esse palete).
4. **Revisão automática** de cada linha (ver exceções).
5. **Entrada no estoque** na doca com uma movimentação imutável; nasce a
   tarefa de endereçamento com o endereço sugerido e o motivo.
6. **Fechamento do recebimento.** Se já chegou tudo, o documento é fechado. Se
   falta algo, o documento fica "em recebimento" para outra entrega (recebimentos
   parciais em várias visitas) ou para que o supervisor o feche com falta.
7. **Fechamento do documento.** Cada falta e cada sobra ficam registradas como
   divergência e são avisadas por evento (`asn.discrepancies`) a compras, ao
   fornecedor ou ao armazém de origem.

### 2.3 Qualidade

- **Bloqueio para inspeção (QA hold):** o recebido entra no status
  quarentena e nasce uma inspeção (`INS-000001`). A política é configurada por
  item, classe, depositante, armazém ou organização, e por fornecedor.
- **Amostragem:** porcentagem (arredondada para cima, mínimo 1) ou quantidade fixa.
- **Parecer:** aprovado (tudo para disponível e para endereçamento), rejeitado (tudo para
  avariado ou para bloqueado para devolver) ou parcial (uma parte e outra).
- **Devolução ao fornecedor:** tira do armazém o que foi rejeitado com uma movimentação
  de saída com motivo `return_to_vendor`.
- **Bloqueios por exceção:** temperatura fora da faixa ou validade curta,
  quando o armazém assim configura, também criam inspeção com seu motivo.

### 2.4 Endereçamento dirigido

Ordem em que o endereço é buscado:

1. **Por status:** avariado ou bloqueado vai para devoluções ou quarentena; quarentena
   vai para quarentena. Nunca para armazenagem.
2. **Mesmo palete junto:** o que vem no mesmo LPN vai para o mesmo destino.
3. **Giro ABC:** zonas por classe A, B ou C (atributo `abc_class` ou
   unidades separadas em 90 dias).
4. **Estratégia normal** (já existia): endereço fixo do item, consolidar
   com o mesmo item/lote, primeiro vazio na ordem de percurso (o mais
   próximo), qualquer um com capacidade; com zonas preferidas por item ou classe.
5. **Transbordo:** se não há lugar, vai para o endereço de transbordo do armazém, e
   avisa-se. Se também não há transbordo, a tarefa fica sem destino e avisa-se.

Variantes: endereçamento em um passo; em dois passos (zona intermediária e depois a final);
endereçamento de palete completo com uma leitura; liberação imediata ou manual
(o supervisor revisa a prévia, troca destinos e libera).

### 2.5 Cross-dock no recebimento

Ao receber algo disponível que um pedido aberto espera, a resposta traz os
pedidos candidatos (`crossdock`). O supervisor ou o operador o manda direto para a
preparação com `crossdock.direct` (bloco de pátio). Pode ser desativado por nível.

---

## 3. Exceções (o que dá errado no galpão) e como são tratadas

| # | Exceção | O que o sistema faz | Quem resolve | Configuração |
|---|---|---|---|---|
| E1 | Receber a mais | Dentro da tolerância, recebe-se; ao fechar, fica como "sobra". Acima da tolerância: pede aprovação ou é recusado | O supervisor aprova | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` |
| E2 | Receber a menos | O documento fica em recebimento; o supervisor o fecha com falta; cada falta fica registrada e emite-se `asn.discrepancies` | Supervisor, compras | — |
| E3 | Item que não vem no documento | É recusado (padrão), pede aprovação ou é aceito com divergência aberta | Supervisor | `inbound.unexpected_item_action` |
| E4 | Item desconhecido (sem cadastro) | `receipt.receive_unknown`: fica bloqueado no endereço de pendentes com um item curinga `DESCONOCIDO` e abre-se uma investigação. Fecha-se identificando-o (reclassifica para o item real e cria o endereçamento dele) ou devolvendo-o | Supervisor, dados mestres | `inbound.unknown_item_location` |
| E5 | Código de barras que não lê | Digita-se o SKU (`keyed`); fica uma divergência aberta para reetiquetar ou reclamar. Pode ser proibido por item. No RF, só é marcado quando o SKU não foi escaneado | Conferente, supervisor | `inbound.allow_keyed_entry` |
| E6 | Falta lote ou validade | Não se recebe até registrá-los | Conferente | Controles do item |
| E7 | Produto vencido | Não se recebe; registra-se como recusa na doca | Conferente | — |
| E8 | Validade abaixo da mínima | É recusado, bloqueado para a qualidade ou pede aprovação | Supervisor/qualidade | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` |
| E9 | Lote diferente do anunciado | É recebido e fica uma divergência aberta para revisar com o fornecedor | Supervisor | — |
| E10 | Série duplicada, faltando ou mais de uma unidade por série | Não se recebe, com uma mensagem que diz onde está a série repetida | Conferente | Controle por série do item |
| E11 | Mercadoria avariada | Separa-se a quantidade avariada com motivo; ela entra no status avariado, vai para devoluções e conta no documento (recebido e avariado) | Conferente, supervisor | — |
| E12 | Temperatura ausente ou fora da faixa | Sem temperatura, não se recebe; fora da faixa, é recusado ou bloqueado para a qualidade | Conferente, qualidade | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` |
| E13 | Recusa na doca | `receipt.refuse`: não entra no estoque, fica uma divergência com motivo e conta como recusado no documento | Conferente | — |
| E14 | Chegada atrasada, adiantada ou sem agendamento | É registrada e emite-se `receipt.arrival_exception`; sem agendamento, pode pedir aprovação | Supervisor | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` |
| E15 | Linha recebida errado (quantidade, item, lote, validade, série) | `receipt.correct_line`: reversão com movimentação de erro humano, a linha fica anulada com motivo e recebe-se a correta; o documento é ajustado. Fora da janela ou de outra pessoa, pede aprovação. O que já foi endereçado não é corrigido por aqui | Conferente / supervisor | `inventory.correction_window_hours`, `inventory.adjust_approval_threshold_units` |
| E16 | Recebimento completo registrado por engano | `receipt.void` (já existia) com aprovação; agora também cancela inspeções e fecha investigações | Supervisor | — |
| E17 | Palete com etiqueta repetida | Um LPN com estoque em outro lugar não pode ser reutilizado | Conferente | — |
| E18 | Endereço sugerido cheio ou ocupado | `putaway.report_full` sugere outro e registra isso; o operador também pode escanear outro com motivo, e o sistema valida que o tipo de endereço serve para esse status | Endereçador | — |
| E19 | Sem endereço disponível | Vai para o transbordo e avisa (`putaway.overflow`); sem transbordo, tarefa sem destino e aviso (`putaway.no_location`) | Supervisor | `inbound.putaway_overflow_location` |
| E20 | Operador deixa a tarefa pela metade | `putaway.pause` com motivo: o que foi feito fica, o que falta fica livre para outra pessoa | Endereçador | — |
| E21 | Endereçamento de algo bloqueado dividido em dois lugares | É impedido: o que está bloqueado vai completo para um endereço, para que a qualidade o encontre | Endereçador | — |
| E22 | Parecer com o endereçamento pela metade | É impedido até concluir o endereçamento | Qualidade | — |

---

## 4. Configuração (multinível)

Todas se ajustam com `setting.set` no nível que se aplica (item, classe,
depositante, armazém ou organização) e aparecem em Configurações.

| Configuração | Padrão | Para quê |
|---|---|---|
| `inbound.over_receipt_tolerance_pct` | 0 | Tolerância de receber a mais |
| `inbound.over_receipt_action` | approve | Acima da tolerância: aprovar ou recusar |
| `inbound.unexpected_item_action` | reject | Item que não vem no documento |
| `inbound.min_shelf_life_days` | 0 | Validade mínima para receber |
| `inbound.short_shelf_life_action` | reject | Recusar, bloquear ou aprovar |
| `inbound.require_temperature` | false | Pedir temperatura |
| `inbound.temperature_range_c` | (vazio) | Faixa aceitável |
| `inbound.temperature_out_of_range_action` | reject | Recusar ou bloquear |
| `inbound.allow_keyed_entry` | true | Permitir digitar se não ler |
| `inbound.appointment_policy` | warn | Chegadas sem agendamento |
| `inbound.arrival_tolerance_minutes` | 30 | Janela de "no horário" |
| `inbound.receive_to_quarantine` | false | Tudo entra bloqueado (já existia; agora cria inspeção) |
| `inbound.qa_inspection` | não exigida | Inspeção por item, classe, depositante, armazém |
| `inbound.qa_inspection_by_supplier` | [] | Inspeção e amostra por fornecedor |
| `inbound.unknown_item_location` | (doca) | Onde o desconhecido é deixado |
| `inbound.crossdock_mode` | suggest | Oferecer cross-dock |
| `inbound.putaway_strategy`, `inbound.putaway_zone_codes` | — | Estratégia normal (já existiam) |
| `inbound.putaway_abc_zones` | {} | Zonas por giro |
| `inbound.putaway_overflow_location` | (vazio) | Transbordo |
| `inbound.putaway_two_step`, `inbound.putaway_staging_location` | false | Endereçamento em dois passos |
| `inbound.putaway_release` | immediate | Liberação manual pelo supervisor |

### Como fica para cada tipo de operação

- **Loja de conveniência / shopping (recebimento na loja):** quase tudo
  chega sem ASN. Recebimento às cegas ou ordem de compra; `appointment_policy: none`;
  `putaway_release: immediate`; endereçamento direto na estante com endereço fixo;
  faixa de temperatura em laticínios e congelados; validade mínima por classe.
- **Armazém de distribuição:** ASN por EDI com LPN por palete; agendamentos com
  `appointment_policy: warn` ou `approve`; tolerância por classe; endereçamento por
  ABC, dois passos em galpões grandes, transbordo configurado.
- **3PL:** tudo o que foi dito acima, por depositante (cliente). Inspeção por fornecedor,
  liberação manual do endereçamento para clientes sensíveis.
- **Farmácia / alimentos:** inspeção obrigatória por classe com amostra em
  porcentagem, validade mínima com bloqueio, faixa de temperatura com
  bloqueio para a qualidade, devolução ao fornecedor.

Testes de que esses cenários funcionam: `apps/server/test/entradas.test.ts`
(29 casos) e o simulador de demonstração dos cinco nichos (`test/demo.test.ts`).

---

## 5. Eventos emitidos

`asn.created`, `receipt.arrival_exception`, `receipt.discrepancy` (cada
registro), `receipt.refused`, `receipt.unknown_item`, `receipt.line_corrected`,
`receipt.closed` (agora com `documentStatus`), `asn.discrepancies`,
`transfer.received`, `inspection.created`, `inspection.decided`,
`inbound.returned_to_vendor`, `putaway.overflow`, `putaway.no_location`,
`putaway.released`.

---

## 6. Fontes públicas consultadas

Só para contrastar o catálogo; não foram copiados textos nem telas.

1. Hopstack, *Warehouse Receiving Process: Steps, Best Practices & Optimization Guide* — tipos de recebimento e exceções de doca (OS&D, códigos, séries, temperatura). https://www.hopstack.io/blog/improve-the-warehouse-receiving-process
2. SPS Commerce, *HEAR Framework: How Warehouse Receiving Actually Works* — dependência do ASN e erros de documento. https://www.spscommerce.com/community/articles/hear-framework-how-warehouse-receiving-actually-works
3. Racklify, *Warehouse Putaway: Choose Locations, Confirm Moves and Handle Exceptions* — endereçamento dirigido, fixo e flexível; endereço cheio, transbordo, etiqueta que não lê. https://racklify.com/encyclopedia/warehouse-putaway-choose-locations-confirm-moves-and-handle-exceptions/
4. Extensiv, *Understanding Directed Putaway Logic* — ordem das regras, mistura de itens/lotes, o que acontece sem endereço. https://help.extensiv.com/en_US/3pl-warehouse-manager-inventory-management/understanding-directed-putaway-logic
5. Microsoft Learn, *Quality acceptance sampling* — amostra por quantidade ou porcentagem, ordens de qualidade. https://learn.microsoft.com/en-us/dynamics365/supply-chain/inventory/quality-acceptance-sampling
6. iFactory, *Incoming Inspection Process with AI Sampling and Skip Lots* — planos de amostragem, regras por fornecedor, pareceres e devolução. https://ifactoryapp.com/quality-control-management/incoming-inspection-process-ai-sampling-skip-lots
7. Racklify, *How to Check Minimum Remaining Shelf Life at Retail Delivery* — validade mínima no recebimento. https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
8. Governo de Victoria (Austrália), *Receiving food deliveries* — temperatura de recebimento e recusa de entregas inseguras. https://dofoodsafely.health.vic.gov.au/index.php/en/component/topics/section/receiving-food-deliveries

---

## 7. Matriz de lacunas

Estado **antes** = branch base (`inbound.ts` original). Estado **depois** = esta
branch. Evidência: teste em `apps/server/test/entradas.test.ts` (salvo indicação
em contrário), comando ou tela. Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Recebimento contra ASN | Atende | Atende | `inbound.test.ts` "recibe, sugiere acomodo..." |
| Recebimento contra ordem de compra sem ASN | Falta | Atende | "orden de compra sin ASN, recibida por caja" |
| Recebimento às cegas | Atende | Atende | "recepción ciega y tarima completa" |
| Recebimento de transferência (gancho) | Falta | Atende (gancho) | "traspaso entre almacenes"; `asn.expect_transfer`, evento `transfer.received` |
| Por unidade / caixa (unidade de medida explícita) | Parcial (só pelo código da caixa) | Atende | "orden de compra sin ASN..." (uom CAJA e código da caixa; unidade inexistente recusada) |
| Palete completo com LPN em uma leitura | Falta | Atende | `receipt.receive_lpn`; "recepción ciega y tarima completa" |
| Recebimentos parciais em várias visitas | Falta (o ASN era fechado ao fechar o primeiro) | Atende | "un ASN se recibe en varias entregas parciales" |
| E1 Recebimento a mais com tolerância e aprovação | Atende (só aprovar) | Atende (aprovar ou recusar; sobra registrada) | "sobre-recepción..." |
| E2 Recebimento a menos e fechamento com falta + aviso | Parcial (diferenças no evento, sem registro nem fechamento controlado) | Atende | "cierre con faltante..."; `asn.close_short` |
| E3 Item fora do ASN | Parcial (só recusa) | Atende | "artículo que no viene en el ASN..." |
| E4 Item desconhecido + investigação | Falta | Atende | "artículo desconocido..."; `receipt.receive_unknown`, `receipt.resolve_unknown` |
| E5 Código que não lê | Falta | Atende | "código que no lee..."; o RF marca o que foi digitado |
| E6 Lote ou validade ausente | Atende | Atende | "lote o caducidad faltante..." |
| E7 Vencido | Falta | Atende | idem |
| E8 Validade abaixo da mínima | Falta | Atende (recusar, bloquear ou aprovar) | idem |
| E9 Lote diferente do anunciado | Falta | Atende | "lote distinto al que anuncia el ASN" |
| E10 Série duplicada | Parcial (erro genérico depois de mover) | Atende | "serie duplicada o faltante" |
| E11 Avariado com motivo | Falta | Atende | "mercancía dañada..." |
| E12 Temperatura fora da faixa | Parcial (só exigir o registro) | Atende | "temperatura fuera de rango..." |
| E13 Recusa na doca | Falta | Atende | "rechazo en andén..."; `receipt.refuse` |
| E14 Chegada atrasada ou sem agendamento | Falta | Atende | "llegada tarde, sin cita..." |
| E15 Correção de linha com reversão auditada | Parcial (só anular tudo ou `movement.correct` sem ajustar documento nem linha) | Atende | "corregir una línea mal recibida..." |
| E16 Anular recebimento | Atende | Atende (mais limpeza de inspeções e investigações) | `inbound.test.ts` "anular una recepción..." |
| E17 LPN repetido | Falta | Atende | "recepción ciega y tarima completa" |
| Bloqueio para inspeção (QA hold) | Parcial (quarentena sem registro de inspeção) | Atende | "retención por política de la clase..." |
| Amostragem por item ou classe (porcentagem) | Falta | Atende | idem |
| Amostragem por fornecedor (quantidade fixa) | Falta | Atende | "muestreo por proveedor..." |
| Parecer aprovado / rejeitado / parcial | Falta (mudança de status manual) | Atende | idem |
| Liberação, passagem para avariado, devolução ao fornecedor | Parcial (`inventory.change_status` manual) | Atende | idem; `receipt.return_to_vendor` |
| Regras de endereçamento editáveis por nível | Parcial (fixo, consolidar, vazio, zonas) | Atende | `core/putaway-rules.ts` |
| Zona preferencial por classe | Atende | Atende | `inbound.putaway_zone_codes` (existente) |
| Endereço vazio mais próximo | Parcial (ordem de percurso) | Parcial (igual: ordem de percurso, sem coordenadas) | `core/putaway.ts` |
| Por giro ABC | Falta | Atende | "velocidad ABC..." |
| Por status (avariado para devoluções) | Falta | Atende | "mercancía dañada..." (sugere DEV-01 e recusa armazenagem) |
| Prévia antes de liberar | Parcial (sugestão por item) | Atende | "vista previa y liberación manual..."; tela Recebimento |
| Endereçamento em dois passos | Falta | Atende | "acomodo en dos pasos..." |
| Endereçamento de LPN completo | Falta | Atende | `putaway.confirm_lpn`; "recepción ciega y tarima completa" |
| E18 Endereço sugerido cheio / outro endereço validado | Parcial (motivo livre, sem validar o tipo) | Atende | "ubicación sugerida llena..." |
| E19 Sem endereço: transbordo e aviso | Parcial (tarefa sem destino, sem aviso) | Atende | "sin ubicación disponible..." |
| E20 Tarefa pela metade | Parcial (`task.release` sem motivo) | Atende | "el operador deja la tarea a medias..." |
| Cross-dock oferecido ao receber | Parcial (só consulta à parte) | Atende | "al recibir algo que un pedido espera..." |
| Tela do supervisor | Falta | Atende | `apps/web/src/pages/Recepcion.tsx`, rota `/recepcion`; "el tablero del supervisor..." |
| Fluxos RF (receber, palete, recusa, desconhecido, endereçamento de palete, inspeção) | Parcial (receber e endereçar) | Atende | `modules/ui.ts`; "cada paso de cada flujo RF es un campo real..." |

---

## 8. Pendente para outra rodada (com honestidade)

- **Peso variável (catch weight)**: o peso real já é registrado ao receber
  (`actualWeightKg` em `receipt.receive_line`) e validado contra o peso
  nominal com sua tolerância. Falta lê-lo da etiqueta GS1-128 (AI 310n).
- **Capacidade com o peso real**: a sugestão já valida peso e volume do
  destino (`core/location-rules.ts`, a partir de `core/putaway.ts`), mas com o
  peso e as medidas do cadastro: um item de peso variável conta com seu peso
  nominal, não com o registrado.
- **"Mais próximo" de verdade**, por distância ou coordenadas: hoje é a ordem de
  percurso (`pick_sequence`).
- **Amostragem estatística** (tabelas AQL, níveis de inspeção, pular lotes
  conforme o histórico do fornecedor): hoje é porcentagem ou quantidade fixa.
- **Fotos e evidências** de avaria ou do desconhecido: não há anexos.
- **Indicadores de fornecedor** (cumprimento do ASN, faltas, avarias, cobranças
  ao fornecedor): os dados já ficam em `receipt_discrepancy`; falta o relatório.
- **Etiquetagem** de LPN ao receber (imprimir a etiqueta do palete montado
  na doca) e **intercalação de tarefas** (endereçar e separar na mesma viagem).
- **Cross-dock automático** sem confirmação, e cross-dock do que vem em
  palete: `crossdock.direct` (yard.ts) move sem LPN; por isso, hoje falha com
  mercadoria recebida com LPN. Isso deve ser ajustado pelo bloco de pátio.
- **Correção de linha cuja substituição precisa de aprovação** (por exemplo,
  passa da tolerância): hoje é recusada com uma mensagem clara; falta pedir uma
  única aprovação que cubra as duas coisas.
- **Política de agendamento em recebimentos às cegas:** hoje só é verificada quando há
  documento.
- **O simulador de demonstração** libera a quarentena com `inventory.change_status`;
  por isso, deixa inspeções pendentes na demonstração. Convém trocá-lo para
  `receipt.inspection_decide` (arquivo do simulador, fora deste bloco).
- **Tarefas de investigação:** vivem em `receipt_discrepancy` (com status e
  responsável), não na fila `wms.task`, para não mexer no `CHECK` de tipos de
  tarefa que outros blocos também usam. Se a fila for unificada, migra-se.
