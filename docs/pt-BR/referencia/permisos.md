# Permissões e perfis padrão

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`DEFAULT_ROLES` em `apps/server/src/modules/security.ts` e o registro de comandos) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

Uma permissão é o nome de um comando ou de uma consulta (`inventory.move`, `view.inventory`). Um perfil é uma lista de permissões que aceita curingas: `*` (tudo) e `modulo.*` (tudo o que começa com `modulo.`). Além da permissão, cada usuário tem um alcance (quais armazéns e quais depositantes pode mexer).
Os perfis abaixo são os que uma organização nova traz; podem ser copiados e editados em Administração → Perfis (veja o [manual de administração](../manuales/administracion/estandar.md)).

## Perfis padrão

| Perfil | Nome | Comandos que permite | Consultas que permite | Permissões (padrões) |
|---|---|---|---|---|
| `admin` | Administração | 310 de 310 | 158 de 158 | `*` |
| `supervisor` | Supervisão | 203 de 310 | 152 de 158 | `me.*` `view.*` `asn.*` `receipt.*` `putaway.*` `inventory.*` `movement.*` `lot.*` `count.*` `order.*` `wave.*` `pick.*` `pack.*` `shipment.*` `return.*` `task.*` `approval.decide` `dock.*` `crossdock.*` `load.*` `replenish.*` `import.*` `report.*` `integration.reprocess` `billing.run` `ai.ask` `ai.propose` `yard.*` `labor.*` `rma.*` `rtv.*` `kit.*` `vas.*` `disposal.*` `lpn.*` `pallet.*` `safety_exception.*` `custom_field.set_values` `device.view` `device.resolve` |
| `operator` | Operação do galpão | 72 de 310 | 48 de 158 | `me.*` `view.inventory` `view.items` `view.locations` `view.tasks` `view.my_tasks` `view.receipts` `view.asns` `view.orders` `view.order` `view.label` `view.warehouses` `view.lookup` `view.packing_list` `receipt.receive_line` `receipt.open` `receipt.close` `putaway.confirm` `putaway.suggest` `inventory.move` `movement.correct` `pick.confirm` `pick.short` `pick.substitute` `pick.location_empty` `pick.damaged` `pick.from_alternate` `pick.undo` `pack.*` `count.submit` `replenish.confirm` `replenish.short` `task.claim` `task.release` `return.receive` `inventory.transfer_receipt_start` `inventory.transfer_receive` `load.start` `load.scan` `load.unload_container` `view.loads` `view.load` `view.load_documents` `labor.indirect_start` `labor.indirect_stop` `rma.receive_open` `rma.receive_line` `rma.receive_close` `rma.inspect` `view.rmas` `view.rma` `view.return_pending` `rtv.pick` `view.rtvs` `kit.stage` `kit.unstage` `kit.build` `kit.unbuild` `view.work_orders` `view.work_order` `vas.task_start` `vas.task_complete` `view.vas_tasks` `lpn.create` `lpn.nest` `lpn.unnest` `lpn.move` `lpn.build` `lpn.close` `lpn.reopen` `lpn.dismantle` `lpn.empty` `lpn.print` `view.lpn` `view.lpns` `view.lpn_label` `view.pallet_pattern` `view.station_weight` |
| `yard` | Pátio (portaria e manobrista) | 15 de 310 | 17 de 158 | `me.*` `view.yard` `view.yard_equipment` `view.yard_moves` `view.yard_alerts` `view.yard_history` `view.dock_schedule` `yard.check_in` `yard.check_out` `yard.move_claim` `yard.move_confirm` `yard.seal_record` `yard.correct_location` `labor.indirect_start` `labor.indirect_stop` |
| `auditor` | Auditoria (somente leitura) | 9 de 310 | 139 de 158 | `me.*` `view.*` `audit.verify` `report.*` `ai.ask` |
| `support` | Suporte técnico | 8 de 310 | 14 de 158 | `me.*` `support.*` `view.audit` `view.warehouses` |
| `integration` | Integração (sistemas externos) | 6 de 310 | 5 de 158 | `order.create` `order.cancel` `asn.create` `asn.cancel` `item.create` `view.inventory` `view.orders` `view.order` `view.asns` `view.warehouses` |

## Todas as permissões

Colunas de perfis: `admin`, `supervisor`, `operator`, `yard`, `auditor`, `support`, `integration` ("sim" = o perfil padrão tem).

### Entradas: agendamentos, recebimento, qualidade e endereçamento

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `asn.cancel` | comando | Cancela um documento esperado cujo recebimento ainda não começou. | sim | sim |  |  |  |  | sim |
| `asn.close_short` | comando | Fecha um documento mesmo que falte mercadoria (o fornecedor não vai mais enviá-la). Registra cada falta e avisa por evento. | sim | sim |  |  |  |  |  |
| `asn.create` | comando | Registra o que se espera receber: aviso de chegada (ASN) do fornecedor ou ordem de compra sem ASN (docKind purchase_order). | sim | sim |  |  |  |  | sim |
| `asn.expect_transfer` | comando | Registra uma transferência que vem de outro armazém para recebê-la aqui. Quem chama é o processo de transferências ao expedir. | sim | sim |  |  |  |  |  |
| `crossdock.direct` | comando | Passa o que foi recebido direto para a preparação de um pedido: fica alocado e separado, pronto para embalar ou expedir. (cobre: `crossdock.direct`, `view.crossdock_opportunities`) | sim | sim |  |  |  |  |  |
| `putaway.confirm` | comando | Confirma o endereçamento lendo o endereço de destino. Se não for o sugerido, pede motivo e valida se serve. (cobre: `putaway.confirm`, `putaway.confirm_lpn`, `putaway.pause`, `putaway.report_full`) | sim | sim | sim |  |  |  |  |
| `receipt.close` | comando | Fecha o recebimento e informa diferenças contra o documento. Se já chegou tudo, fecha o documento; se faltar, o documento fica aberto para outra entrega ou para ser fechado com falta (asn.close_short). | sim | sim | sim |  |  |  |  |
| `receipt.inspection_decide` | comando | Parecer de qualidade sobre o que está bloqueado: aprovado, rejeitado ou parcial. O rejeitado vai para avariado ou para devolução ao fornecedor. | sim | sim |  |  |  |  |  |
| `receipt.open` | comando | Abre um recebimento em uma doca: contra ASN, pedido de compra, transferência ou às cegas. Verifica o agendamento (atrasado, adiantado, sem agendamento). | sim | sim | sim |  |  |  |  |
| `receipt.receive_line` | comando | Corrige uma linha recebida errado (quantidade, item, lote, validade, série): reverte o que foi recebido e, se indicado, recebe o correto. Fica como erro humano e na auditoria; nada é apagado. (cobre: `receipt.correct_line`, `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse`) | sim | sim | sim |  |  |  |  |
| `receipt.release_putaway` | comando | O supervisor revisa a prévia do endereçamento, muda destinos se quiser e o libera para ser trabalhado. | sim | sim |  |  |  |  |  |
| `receipt.resolve_discrepancy` | comando | Marca uma divergência de recebimento como resolvida, com o que foi feito (reclamação ao fornecedor, reetiquetagem etc.). | sim | sim |  |  |  |  |  |
| `receipt.resolve_unknown` | comando | Fecha a investigação de um item desconhecido: identifica-o (já cadastrado) e o manda para endereçamento, ou o devolve ao fornecedor. | sim | sim |  |  |  |  |  |
| `receipt.return_to_vendor` | comando | Retira do armazém o que a qualidade rejeitou para devolver ao fornecedor. | sim | sim |  |  |  |  |  |
| `receipt.void` | comando | Anula um recebimento lançado por erro: reverte o que foi recebido (se ainda estiver na doca) e cancela os endereçamentos dele. Exige aprovação. | sim | sim |  |  |  |  |  |

### Estoque: movimentações, lotes, bloqueios, contagens e ressuprimento

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `count.apply_variances` | comando | Aplica diferenças revisadas de um plano como ajustes de contagem (todas ou as indicadas). Pede aprovação por quantidade ou valor; acima do nível 2, aprova alguém com a permissão approval.high_value. | sim | sim |  |  |  |  |  |
| `count.physical_start` | comando | Inicia um inventário geral do armazém inteiro ou de algumas zonas: cria uma tarefa por endereço (inclusive vazios) e CONGELA esses endereços: ninguém pode movimentar estoque ali até fechar o inventário. | sim | sim |  |  |  |  |  |
| `count.plan_cancel` | comando | Cancela um plano de contagem: cancela as tarefas abertas dele, descarta as diferenças não aplicadas e descongela. O que já foi aplicado fica. | sim | sim |  |  |  |  |  |
| `count.plan_close` | comando | Fecha um plano de contagem (e descongela se era inventário geral). Exige que não fiquem diferenças por decidir; os endereços não contados só são cancelados se você confirmar e ficam no relatório. | sim | sim |  |  |  |  |  |
| `count.plan_create` | comando | Cria um plano de inventário rotativo (por endereços, zona, itens ou classe ABC) e uma tarefa por endereço a contar. | sim | sim |  |  |  |  |  |
| `count.program_generate` | comando | Gera as contagens do dia dos programas ativos do armazém: os itens cuja data de contagem já chegou conforme a classe ABC. Se já foi gerado nesse dia, não duplica. | sim | sim |  |  |  |  |  |
| `count.program_set` | comando | Define o programa de inventário rotativo ABC de um armazém: a cada quantos dias cada classe é contada e quantos endereços por dia no máximo. | sim | sim |  |  |  |  |  |
| `count.reject_variances` | comando | Rejeita diferenças (o sistema fica como está), por exemplo porque a mercadoria foi encontrada em outro lugar. Opcionalmente, pede outra contagem desses endereços. | sim | sim |  |  |  |  |  |
| `count.scan_triggers` | comando | Busca eventos que pedem contagem nas últimas horas: endereços que esvaziaram ao separar ou ficaram em zero, endereços de separação abaixo do mínimo e contagens avulsas de faltas na separação. Feito para rodar a cada hora. | sim | sim |  |  |  |  |  |
| `count.submit` | comando | Registra o que foi contado em um endereço. Se a diferença passar da tolerância (unidades ou valor), pede recontagem, feita por outra pessoa. Na contagem com quantidade à vista, devolve o que o sistema diz. (cobre: `count.submit`, `view.count_task`) | sim | sim | sim |  |  |  |  |
| `count.trigger` | comando | Pede a contagem de um endereço por um evento (vazio ao separar, saldo zerado, abaixo do mínimo, diferença na separação ou a pedido). Se já houver uma contagem aberta ali, não duplica. | sim | sim |  |  |  |  |  |
| `inventory.adjust` | comando | Ajusta o estoque por uma diferença física real (perda, avaria, achado). O motivo pode vir do catálogo (que diz a categoria e se exige aprovação). Para erros de digitação, use movement.correct. | sim | sim |  |  |  |  |  |
| `inventory.change_status` | comando | Muda o status do estoque no lugar (disponível, quarentena, avariado, bloqueado, em inspeção) com motivo. Voltar a disponível é feito por uma pessoa diferente de quem bloqueou. | sim | sim |  |  |  |  |  |
| `inventory.consolidation_task` | comando | Cria uma tarefa de movimentação para consolidar (é confirmada no RF como ressuprimento/movimentação lendo o destino). | sim | sim |  |  |  |  |  |
| `inventory.hold_place` | comando | Bloqueia estoque por lote, item, depositante ou endereço (qualidade, recall sanitário, disputa com o cliente). O que está bloqueado não é alocado a pedidos nem usado para ressuprir, inclusive o que chegar depois. | sim | sim |  |  |  |  |  |
| `inventory.hold_release` | comando | Libera um bloqueio. É liberado por uma pessoa diferente de quem o colocou; fica na auditoria quem e por quê. | sim | sim |  |  |  |  |  |
| `inventory.load` | comando | Carrega o estoque inicial de uma migração (só dentro de um lote de importação). | sim | sim |  |  |  |  |  |
| `inventory.location_lock` | comando | Bloqueia endereços para entradas, saídas, ambas, ou os congela, com um motivo (avariado, contagem, manutenção...). | sim | sim |  |  |  |  |  |
| `inventory.location_unlock` | comando | Libera os bloqueios de endereços deixando nota do porquê. Se você indicar o motivo, só libera os desse motivo. | sim | sim |  |  |  |  |  |
| `inventory.lot_update` | comando | Corrige atributos de um lote (validade ou data de fabricação registradas errado). O antes e o depois ficam na auditoria. | sim | sim |  |  |  |  |  |
| `inventory.lpn_merge` | comando | Une dois LPN ou paletes: todo o conteúdo do primeiro passa para o segundo (no endereço do segundo) e a etiqueta do primeiro é anulada. Se o primeiro tiver caixas (sub-LPN) dentro, elas passam para o segundo; para isso, devem estar no mesmo endereço. | sim | sim |  |  |  |  |  |
| `inventory.lpn_relabel` | comando | Muda a etiqueta (código) de um LPN ou palete, por exemplo, se a etiqueta foi danificada. O conteúdo não se move. Se o armazém usa SSCC, a etiqueta nova deve ser um SSCC válido; uma etiqueta já usada não é reaproveitada. | sim | sim |  |  |  |  |  |
| `inventory.lpn_split` | comando | Divide um LPN: passa uma quantidade de um item para outro LPN (novo ou existente). Sem LPN de origem, monta um LPN com estoque solto de um endereço (paletizar). Um LPN fechado não é dividido: reabra-o primeiro. | sim | sim |  |  |  |  |  |
| `inventory.move` | comando | Move estoque de um endereço para outro dentro do mesmo armazém. | sim | sim | sim |  |  |  |  |
| `inventory.owner_change` | comando | Transfere estoque de um cliente para outro (por exemplo, uma venda entre clientes de um 3PL) sem movê-lo fisicamente. Sempre requer aprovação de outra pessoa. | sim | sim |  |  |  |  |  |
| `inventory.publish_snapshot` | comando | Publica o estoque disponível por item (evento inventory.snapshot; em X12 sai como 846). | sim | sim |  |  |  |  |  |
| `inventory.reason_set` | comando | Cadastra ou muda um motivo de ajuste: a categoria (perda, avaria, achado, erro humano), o sentido e se exige aprovação. Sem armazém, vale para toda a organização; com armazém, o substitui só ali. | sim | sim |  |  |  |  |  |
| `inventory.transfer_cancel` | comando | Cancela uma transferência que ainda não foi enviada. | sim | sim |  |  |  |  |  |
| `inventory.transfer_close` | comando | Fecha uma transferência. O que continuar em trânsito é explicado: perdido em trânsito (registrado como perda) ou devolvido à origem. Uma falta grande pede aprovação. As sobras e avarias ficam no resumo. | sim | sim |  |  |  |  |  |
| `inventory.transfer_create` | comando | Cria uma ordem de transferência entre dois armazéns da organização. | sim | sim |  |  |  |  |  |
| `inventory.transfer_receipt_start` | comando | Começa a receber uma transferência no armazém de destino (tela RF: leia o número da transferência). | sim | sim | sim |  |  |  |  |
| `inventory.transfer_receive` | comando | Recebe no destino contra a transferência: o que chega sai de trânsito e entra no endereço indicado, em bom estado ou avariado. Se chegar mais do que foi enviado, o excedente entra como sobra (achado) e é explicado ao fechar. | sim | sim | sim |  |  |  |  |
| `inventory.transfer_ship` | comando | Envia linhas de uma transferência: o estoque sai do endereço na origem e fica em trânsito com o número da transferência. | sim | sim |  |  |  |  |  |
| `lot.hold` | comando | Bloqueia um lote (por exemplo, um recall sanitário): ele deixa de ser alocado a pedidos. É um bloqueio do tipo lote. | sim | sim |  |  |  |  |  |
| `lot.release` | comando | Libera um lote bloqueado (todos os bloqueios ativos dele). É liberado por uma pessoa diferente de quem o bloqueou. | sim | sim |  |  |  |  |  |
| `lpn.build` | comando | Monta um palete (ou caixa) com estoque solto de um endereço: cria o LPN ou usa um vazio, coloca a quantidade e verifica o padrão TI×HI do item, a altura e o peso contra os limites. A quantidade vai na unidade lida (se você ler a caixa, são caixas). | sim | sim | sim |  |  |  |  |
| `lpn.close` | comando | Fecha (envolve com filme stretch) um LPN: nada mais entra nem sai dele, mas ele se move completo. Em paletes, valida a altura (medida ou calculada por camadas) e o peso (da balança ou calculado) contra o tipo de palete e os limites do armazém, o padrão TI×HI e o empilhamento; em caixas, o peso e o volume. Conforme pallet.limit_check, bloqueia ou só avisa. | sim | sim | sim |  |  |  |  |
| `lpn.create` | comando | Cadastra um LPN vazio (palete, caixa, tote, gaiola ou contêiner) em um endereço, com a etiqueta lida ou uma nova (SSCC se o armazém usar). Opcionalmente o coloca dentro de outro LPN (uma caixa no palete dela). | sim | sim | sim |  |  |  |  |
| `lpn.dismantle` | comando | Desmonta um LPN: o que ele tem dentro (caixas ou sub-LPN) fica solto como LPN independente, o estoque próprio dele fica solto no mesmo endereço e a etiqueta é anulada. Não é desmontado com parte reservada a um pedido. | sim | sim | sim |  |  |  |  |
| `lpn.empty` | comando | Esvazia um LPN: o estoque dele fica solto (no mesmo endereço ou em outro) e o contêiner fica vazio para ser reutilizado (um tote ou uma gaiola) ou a etiqueta dele é anulada. Se tiver outros LPN dentro, desmonte-o primeiro. | sim | sim | sim |  |  |  |  |
| `lpn.epc_set` | comando | Grava o EPC (etiqueta RFID) de um LPN, para reconhecer paletes e caixas completas em uma leitura RFID. EPC vazio = removê-lo. | sim | sim |  |  |  |  |  |
| `lpn.move` | comando | Move um LPN completo com tudo o que tem dentro: uma leitura move a árvore e fica uma movimentação de estoque para cada saldo, para que o livro feche. Não se move se tiver parte reservada para um pedido. Se estiver dentro de outro, move-se o de fora (ou indica-se retirá-lo). | sim | sim | sim |  |  |  |  |
| `lpn.nest` | comando | Coloca um LPN dentro de outro (uma caixa no seu palete, um palete em um contêiner). Verifica ciclos, tamanhos, endereço, estado e misturas. | sim | sim | sim |  |  |  |  |
| `lpn.print` | comando | Imprime a etiqueta de um LPN (código de barras; GS1-128 com o SSCC, se for o caso) em uma impressora registrada. | sim | sim | sim |  |  |  |  |
| `lpn.reopen` | comando | Reabre um LPN fechado para corrigir o conteúdo. Um LPN expedido ou anulado não é reaberto. | sim | sim | sim |  |  |  |  |
| `lpn.unnest` | comando | Retira um LPN de dentro do que o contém (a caixa sai do palete). Fica solto no mesmo endereço. O de fora não pode estar fechado. | sim | sim | sim |  |  |  |  |
| `movement.correct` | comando | Corrige um erro de digitação: reverte a movimentação original e, se indicado, registra a correta. É informado como erro humano, não como falta. Fora da janela de correção ou acima do limite, pede aprovação. | sim | sim | sim |  |  |  |  |
| `replenish.confirm` | comando | Confirma uma tarefa de ressuprimento (ou de movimentação) lendo o destino. | sim | sim | sim |  |  |  |  |
| `replenish.generate` | comando | Verifica os endereços de separação abaixo do mínimo e cria tarefas de ressuprimento a partir da armazenagem. Os que estão vazios saem como urgentes. Avisa quais não têm de onde ressuprir. | sim | sim |  |  |  |  |  |
| `replenish.rule_set` | comando | Define mínimo, máximo e (opcional) quantidade por caixa de um item em um endereço de separação. | sim | sim |  |  |  |  |  |
| `replenish.short` | comando | Informa que a origem do ressuprimento não tem o esperado: move o que há, fecha a tarefa, pede contagem da origem e procura outra origem para o que falta. | sim | sim | sim |  |  |  |  |
| `replenish.urgent` | comando | Ressuprimento urgente de um endereço de separação (por exemplo, ficou vazio ao separar): enche até o máximo mesmo que não tenha baixado do mínimo e a tarefa sai com prioridade alta. | sim | sim |  |  |  |  |  |

### Tarefas do galpão

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `task.assign` | comando | Atribui uma tarefa a uma pessoa. | sim | sim |  |  |  |  |  |
| `task.cancel` | comando | Cancela uma tarefa aberta (não move estoque). | sim | sim |  |  |  |  |  |
| `task.claim` | comando | Você pega uma tarefa: ela fica atribuída a você. (cobre: `task.claim`, `task.next`) | sim | sim | sim |  |  |  |  |
| `task.release` | comando | Você solta uma tarefa para que outra pessoa a pegue. | sim | sim | sim |  |  |  |  |

### Saídas: pedidos, ondas, separação, embalagem e expedição

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `label.print` | comando | Imprime a etiqueta de uma caixa em uma impressora registrada. | sim |  |  |  |  |  |  |
| `order.allocate` | comando | Reserva estoque para um pedido conforme a estratégia configurada. | sim | sim |  |  |  |  |  |
| `order.cancel` | comando | Cancela um pedido não expedido: libera reservas e tarefas; o que já foi separado volta ao endereço com tarefas de reendereçamento. | sim | sim |  |  |  |  | sim |
| `order.create` | comando | Giro e validade mínima que um cliente exige: estratégia própria (FIFO, FEFO, LIFO, FMFO, LOT), dias mínimos de validade e porcentagem mínima de validade restante (por exemplo, 75 = o produto deve chegar com 3/4 da validade). Vazio = usa a configuração. (cobre: `customer.rotation_set`, `order.create`) | sim | sim |  |  |  |  | sim |
| `order.customer_policy_set` | comando | Define o que um cliente aceita: porcentagem de separação a mais, decisão diante de falta e se aceita substitutos. Vazio = é usada a configuração geral. | sim | sim |  |  |  |  |  |
| `order.release` | comando | Liberação contínua sem onda: pega os pedidos abertos por prioridade, aloca estoque e cria as tarefas de separação na hora. | sim | sim |  |  |  |  |  |
| `order.resolve_shortage` | comando | Resolve as linhas de um pedido que não conseguiram estoque: tenta alocar de novo e, ao que continuar faltando, aplica a decisão (expedir parcial, backorder ou cancelar a linha). | sim | sim |  |  |  |  |  |
| `order.substitute_set` | comando | Registra (ou arquiva) um substituto permitido para um item, opcionalmente só para um cliente. | sim | sim |  |  |  |  |  |
| `pack.add` | comando | Coloca na caixa o que foi escaneado; valida que seja do pedido e que já esteja separado. Com embalagem unidade por unidade, cada leitura é uma unidade. | sim | sim | sim |  |  |  |  |
| `pack.close` | comando | Fecha a caixa. Se o peso for registrado, é comparado com o esperado (itens + caixa) com a tolerância configurada. | sim | sim | sim |  |  |  |  |
| `pack.finish` | comando | Conclui a embalagem de um pedido conferindo às cegas: tudo o que foi separado deve estar escaneado em caixas fechadas. Se algo faltar ou sobrar, diz o quê. | sim | sim | sim |  |  |  |  |
| `pack.move` | comando | Reembalagem: passa unidades de uma caixa para outra do mesmo pedido (ambas abertas). | sim | sim | sim |  |  |  |  |
| `pack.nest` | comando | Coloca uma caixa sobre um palete aberto (ou a deixa solta se não for indicado palete). Verifica o que pode ser juntado no palete (pedido, cliente e parada), em qual camada vai, se o que está embaixo aguenta o empilhamento e se o pesado vai embaixo. | sim | sim | sim |  |  |  |  |
| `pack.open` | comando | Abre uma caixa ou palete para embalar um pedido. Uma caixa pode ir em cima de um palete do mesmo pedido. | sim | sim | sim |  |  |  |  |
| `pack.remove` | comando | Retira unidades de uma caixa aberta (desembalagem parcial). A linha anterior fica anulada no histórico. | sim | sim | sim |  |  |  |  |
| `pack.reopen` | comando | Reabre uma caixa ou um palete fechado (por exemplo, para corrigir o conteúdo). Uma caixa expedida não é reaberta. | sim | sim | sim |  |  |  |  |
| `pack.suggest` | comando | Sugere em quais caixas do catálogo embalar o que foi separado de um pedido: por volume, medidas e peso, sem misturar temperaturas nem classes de risco incompatíveis, com o que vai sozinho em caixa própria e a ordem de acomodação (pesado embaixo, frágil em cima). Não muda nada. | sim | sim | sim |  |  |  |  |
| `pack.unpack` | comando | Desembala uma caixa inteira (aberta ou fechada): o conteúdo dela volta a ficar separado sem embalar e a caixa é cancelada. | sim | sim | sim |  |  |  |  |
| `pick.confirm` | comando | Confirma o que foi separado lendo endereço e item; move para a área de preparação. Aceita outro lote se cumprir a estratégia e separação a mais dentro da tolerância. | sim | sim | sim |  |  |  |  |
| `pick.damaged` | comando | Item avariado no endereço: passa-o para o status avariado (mesmo lugar, para a qualidade decidir), libera essa parte e a realoca de outro estoque. | sim | sim | sim |  |  |  |  |
| `pick.from_alternate` | comando | Separa de um endereço diferente do alocado (com motivo): passa a reserva para esse endereço e confirma a separação. | sim | sim | sim |  |  |  |  |
| `pick.location_empty` | comando | O separador chega e o endereço está vazio: cria contagem do endereço, realoca a partir de outro endereço esta tarefa e as demais que apontavam para lá e, se não houver mais, aplica a decisão diante de falta. | sim | sim | sim |  |  |  |  |
| `pick.rotation_override` | comando | Atribui a uma linha de pedido um lote fora da rotação (por exemplo, o cliente aceita um lote com validade mais curta ou é preciso tirar um lote com embalagem avariada). Pede motivo e a permissão pick.rotation_override; fica no log. Não passa por cima de bloqueios nem da validade mínima. | sim | sim |  |  |  |  |  |
| `pick.short` | comando | Informa falta na separação: pega o que há, libera o resto, pede contagem do endereço, procura outro endereço e, se não houver mais, aplica a decisão em caso de falta. | sim | sim | sim |  |  |  |  |
| `pick.substitute` | comando | Separa um item substituto registrado quando falta o original, se o depositante e o cliente permitirem. O original fica coberto na linha e o substituto vai em uma linha nova vinculada. | sim | sim | sim |  |  |  |  |
| `pick.undo` | comando | Desfaz uma separação (por erro do separador): devolve a quantidade da preparação ao endereço dela com uma movimentação de estorno auditada e a tarefa volta a ficar pendente. | sim | sim | sim |  |  |  |  |
| `printer.register` | comando | Registra uma impressora de etiquetas em rede (ZPL, porta 9100). | sim |  |  |  |  |  |  |
| `shipment.ship` | comando | Expede pedidos separados: tira o estoque do armazém e avisa por evento (por exemplo, EDI 945). | sim | sim |  |  |  |  |  |
| `wave.cancel` | comando | Cancela ou desfaz uma onda: libera reservas, cancela as tarefas pendentes dela, devolve o que já foi separado com tarefas de reendereçamento e deixa os pedidos livres para outra onda. | sim | sim |  |  |  |  |  |
| `wave.plan` | comando | Agrupa pedidos abertos em uma onda segundo critérios ou um modelo de onda. Para ver antes o que sairia, use wave.preview. | sim | sim |  |  |  |  |  |
| `wave.preview` | comando | Prévia de uma onda antes de liberá-la: pedidos, linhas, unidades, faltas previstas e tarefas por zona. Simula o planejamento e a liberação e desfaz tudo; não muda nada. | sim | sim |  |  |  |  |  |
| `wave.release` | comando | Libera uma onda: aloca estoque e cria as tarefas de separação na ordem do percurso. Se a onda pedir ressuprimento prévio, primeiro cria as tarefas de ressuprimento e espera que sejam concluídas. | sim | sim |  |  |  |  |  |
| `wave.template_set` | comando | Cria ou atualiza um modelo de onda: critérios salvos (depositante, cliente, transportadora, prioridade, dias, horário de corte), método e endereço de preparação. | sim | sim |  |  |  |  |  |

### Carregamento do caminhão

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `load.assign` | comando | Atribui pedidos a uma parada da carga, por número de pedido ou lendo um dos contêineres dele. Um pedido viaja completo em uma única carga. Verifica a capacidade do veículo. | sim | sim |  |  |  |  |  |
| `load.cancel` | comando | Cancela uma carga que não saiu. Os pedidos e contêineres dela ficam livres para outra carga (continuam em preparação). Se já havia algo em cima, pede aprovação. | sim | sim |  |  |  |  |  |
| `load.change_dock` | comando | Muda a doca da carga (por exemplo, o caminhão mudou de doca). O que já foi carregado continua em cima. | sim | sim |  |  |  |  |  |
| `load.change_vehicle` | comando | Muda o veículo (tipo, capacidade, carreta ou placa). Se já havia contêineres em cima, eles ficam para ser lidos de novo no veículo novo. | sim | sim |  |  |  |  |  |
| `load.close` | comando | Fecha a carga com o número do lacre. Se faltarem contêineres, não deixa fechar, exceto fechamento parcial com motivo e aprovação de outra pessoa. | sim | sim |  |  |  |  |  |
| `load.create` | comando | Planeja uma carga: transportadora, veículo com sua capacidade, carreta ou placa, doca, janela de saída e paradas. | sim | sim |  |  |  |  |  |
| `load.reopen` | comando | Reabre uma carga fechada que ainda não saiu. O lacre é dado como rompido (fica no histórico). Requer motivo e aprovação. | sim | sim |  |  |  |  |  |
| `load.scan` | comando | Carrega um contêiner (caixa ou palete) no caminhão escaneando-o. Recusa contêineres de outra carga, não prontos ou repetidos, e verifica a sequência de paradas. | sim | sim | sim |  |  |  |  |
| `load.ship` | comando | Expede uma carga fechada: chama a expedição de pedidos para cada parada e depositante, e avisa com o detalhe por parada (EDI 856). | sim | sim |  |  |  |  |  |
| `load.start` | comando | Começa a carregar um caminhão no coletor: leia a carga e a doca onde ele está. | sim | sim | sim |  |  |  |  |
| `load.stop_add` | comando | Adiciona uma parada (entrega) à carga. A sequência é a ordem de entrega: 1 é entregue primeiro. | sim | sim |  |  |  |  |  |
| `load.stop_resequence` | comando | Muda a ordem de entrega das paradas. Só antes de carregar contêineres, porque muda o que vai lá no fundo. | sim | sim |  |  |  |  |  |
| `load.unassign` | comando | Remove um pedido da carga (com motivo). Se ele já tiver contêineres carregados no caminhão, primeiro é preciso descarregá-los. | sim | sim |  |  |  |  |  |
| `load.unload_container` | comando | Descarrega um contêiner que já tinha sido carregado (descarga parcial). Fica registrado quem, quando e por quê. | sim | sim | sim |  |  |  |  |
| `load.update` | comando | Muda transportadora, motorista, janela de saída ou notas de uma carga que ainda não saiu. | sim | sim |  |  |  |  |  |

### Pátio e docas

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `dock.schedule` | comando | Agenda um horário de doca. Rejeita conflitos de horário na mesma doca. | sim | sim |  |  |  |  |  |
| `dock.update` | comando | Marca um agendamento como chegou, concluído, cancelado ou não compareceu. | sim | sim |  |  |  |  |  |
| `yard.area_create` | comando | Cria uma área do pátio: entrada, saída, estacionamento, vazios ou lavagem. | sim | sim |  |  |  |  |  |
| `yard.check_in` | comando | Entrada pela portaria: registra o veículo, o motorista, a placa e o lacre; liga-o ao agendamento (que fica ativo) e atribui uma vaga. Se algo não bater (sem agendamento, fora do horário, lacre diferente), fica em espera ou bloqueado conforme as configurações. | sim | sim |  | sim |  |  |  |
| `yard.check_out` | comando | Saída pela portaria. Um veículo carregado só sai com a carga fechada e o lacre registrado (o lido deve coincidir); um vazio sai sem lacre. Não sai se estiver bloqueado ou se o agendamento ainda estiver ativo. | sim | sim |  | sim |  |  |  |
| `yard.correct_location` | comando | Corrige onde está um veículo quando o sistema o tem em outro lugar (erro de registro ou movimentação não registrada). Fica no log com motivo. | sim | sim |  | sim |  |  |  |
| `yard.door_block` | comando | Bloqueia uma doca (rampa avariada, limpeza, manutenção). Cancela as movimentações que iam para ela. | sim | sim |  |  |  |  |  |
| `yard.door_set` | comando | Cadastra ou muda uma doca: sentido (entrada, saída ou ambos) e se é refrigerada. A doca é um endereço de doca existente. | sim | sim |  |  |  |  |  |
| `yard.door_unblock` | comando | Libera uma doca bloqueada. | sim | sim |  |  |  |  |  |
| `yard.hold` | comando | Bloqueia um veículo (inspeção, documentos, lacre duvidoso): não vai para a doca nem sai até ser liberado. | sim | sim |  |  |  |  |  |
| `yard.load_update` | comando | Ligação com o carregamento do caminhão: o módulo de cargas informa o número da carga e se está aberta (loading) ou fechada (closed). Ao fechar, o veículo fica carregado. | sim | sim |  |  |  |  |  |
| `yard.mark_no_shows` | comando | Marca como "não compareceu" os agendamentos pendentes cujo horário mais a tolerância já passou (para rodar no fim de cada turno ou por um trabalho agendado). | sim | sim |  |  |  |  |  |
| `yard.move_cancel` | comando | Cancela uma movimentação pendente e libera o destino reservado. | sim | sim |  |  |  |  |  |
| `yard.move_claim` | comando | O manobrista pega uma movimentação: ela fica atribuída a ele e o tempo dela começa a contar. | sim | sim |  | sim |  |  |  |
| `yard.move_confirm` | comando | O manobrista confirma uma movimentação lendo o veículo, onde o pegou e onde o deixou. Rejeita docas ocupadas ou bloqueadas; se o destino não for o da tarefa, pede motivo. (cobre: `yard.move_confirm`, `view.yard_my_moves`) | sim | sim |  | sim |  |  |  |
| `yard.move_release` | comando | O manobrista libera uma movimentação para que outra pessoa a pegue. | sim | sim |  |  |  |  |  |
| `yard.move_request` | comando | Cria uma tarefa para o manobrista: mover um veículo para uma doca ou uma vaga. Com toDoorCode="auto", sugere a doca livre adequada (sentido, refrigerada, a do agendamento). | sim | sim |  |  |  |  |  |
| `yard.release` | comando | Libera um veículo em espera ou bloqueado (por exemplo, depois de conferir o lacre) para que possa ir a uma doca. | sim | sim |  |  |  |  |  |
| `yard.seal_record` | comando | Registra o lacre: verify = compara o que é lido com o registrado (se não coincidir, bloqueia); apply = lacre novo ao terminar de carregar; remove = foi cortado para descarregar; broken = chegou rompido (bloqueia). | sim | sim |  | sim |  |  |  |
| `yard.set_load_state` | comando | Muda se o veículo está carregado ou vazio (por exemplo, ao terminar de descarregar). | sim | sim |  |  |  |  |  |
| `yard.slot_archive` | comando | Arquiva uma vaga do pátio. Não é possível se houver um veículo nela ou uma movimentação para ela. | sim | sim |  |  |  |  |  |
| `yard.slot_create` | comando | Cria vagas em uma área do pátio (um ou vários códigos). Uma vaga não pode ter o mesmo nome que um endereço do armazém. | sim | sim |  |  |  |  |  |

### Devoluções, VAS e kits

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `disposal.create` | comando | Destrói estoque avariado, em quarentena ou bloqueado. Sempre pede aprovação de outra pessoa e deixa evidência (método, testemunha e número de controle). | sim | sim |  |  |  |  |  |
| `kit.bom_set` | comando | Define a lista de materiais de um kit. Se já tinha uma, ela é arquivada e esta fica como versão nova. | sim | sim |  |  |  |  |  |
| `kit.build` | comando | Monta kits: consome da estação os componentes da lista de materiais e produz o kit. Cada consumo e cada produção é uma movimentação imutável. | sim | sim | sim |  |  |  |  |
| `kit.order_cancel` | comando | Cancela uma ordem de montagem mesmo pela metade: o que foi montado fica, e os componentes que ficaram na estação voltam a disponível. | sim | sim |  |  |  |  |  |
| `kit.order_create` | comando | Cria uma ordem de montagem (kit) ou desmontagem (dekit) em uma estação. Ao montar, verifica se os componentes são suficientes e lista as faltas. | sim | sim |  |  |  |  |  |
| `kit.stage` | comando | Leva um componente para a estação de montagem. Fica bloqueado (não é alocado a pedidos). Não aceita lotes bloqueados pela qualidade. | sim | sim | sim |  |  |  |  |
| `kit.unbuild` | comando | Desmonta kits: consome o kit do endereço dele e produz os componentes disponíveis na estação. | sim | sim | sim |  |  |  |  |
| `kit.unstage` | comando | Devolve um componente da estação a um endereço, disponível de novo (corrige um componente errado ou que sobrou). | sim | sim | sim |  |  |  |  |
| `return.receive` | comando | Recebe uma devolução de cliente e decide o destino: voltar ao estoque, quarentena ou avariado. | sim | sim | sim |  |  |  |  |
| `rma.cancel` | comando | Cancela uma RMA da qual ainda não se recebeu nada. | sim | sim |  |  |  |  |  |
| `rma.close` | comando | Fecha uma RMA mesmo que falte mercadoria por chegar. Não pode ser fechada com unidades sem inspecionar. Emite o resultado para reembolso. | sim | sim |  |  |  |  |  |
| `rma.create` | comando | Autoriza uma devolução de cliente (RMA) contra o pedido original: itens, quantidades e motivo. Fora do prazo de devolução, pede aprovação. | sim | sim |  |  |  |  |  |
| `rma.extend` | comando | Estende a validade de uma RMA vencida ou a vencer (fica na auditoria quem e por quê). | sim | sim |  |  |  |  |  |
| `rma.inspect` | comando | Decide o destino de unidades devolvidas: reendereçar como disponível, recondicionar (cria serviço VAS), devolver ao fornecedor, destruir (com evidência e aprovação de outra pessoa) ou deixar em quarentena. | sim | sim | sim |  |  |  |  |
| `rma.receive_close` | comando | Conclui o recebimento de uma devolução (a RMA continua aberta se faltar mercadoria ou inspeção). | sim | sim | sim |  |  |  |  |
| `rma.receive_line` | comando | Recebe uma unidade ou quantidade devolvida contra a RMA. Valida item, quantidade, série e validade; fica em quarentena até ser inspecionada. | sim | sim | sim |  |  |  |  |
| `rma.receive_open` | comando | Abre o recebimento de uma devolução na mesa ou doca de devoluções, lendo a RMA. Sem RMA, só se o armazém permitir. | sim | sim | sim |  |  |  |  |
| `rtv.cancel` | comando | Cancela uma devolução ao fornecedor; se algo já foi separado, devolve ao endereço indicado com o mesmo status. | sim | sim |  |  |  |  |  |
| `rtv.create` | comando | Cria uma ordem de devolução ao fornecedor com o que é devolvido a ele (por padrão, é tirado de quarentena, avariado ou bloqueado). | sim | sim |  |  |  |  |  |
| `rtv.pick` | comando | Separa o que é devolvido ao fornecedor a partir do endereço dele (quarentena, avariado ou bloqueado) para a mesa de expedição. Mantém o estado: nunca se mistura com disponível. | sim | sim | sim |  |  |  |  |
| `rtv.ship` | comando | Expede a devolução ao fornecedor: tira do armazém o que foi separado e emite "rtv.shipped" para que compras reclame a nota de crédito. | sim | sim |  |  |  |  |  |
| `rtv.unpick` | comando | Corrige uma separação de RTV errada: devolve o que está na mesa de expedição para um endereço, com o mesmo status. | sim | sim |  |  |  |  |  |
| `vas.apply_defaults` | comando | Adiciona a um pedido os serviços de valor agregado que o cliente dele sempre pede (configuração vas.order_defaults). | sim | sim |  |  |  |  |  |
| `vas.instruction_add` | comando | Adiciona um serviço de valor agregado a um pedido ou a uma das linhas dele (etiquetar, reetiquetar, embrulhar para presente, montagem leve). Bloqueia a embalagem até ser concluído. | sim | sim |  |  |  |  |  |
| `vas.task_cancel` | comando | Cancela uma tarefa de VAS (por exemplo, o cliente não a quer mais). Um recondicionamento não é cancelado: é concluído com o resultado dele. | sim | sim |  |  |  |  |  |
| `vas.task_complete` | comando | Registra o que foi concluído de uma tarefa de VAS. Em um pedido, só é possível fazer VAS do que já foi separado. Ao recondicionar, indique se fica apta (restock) ou não (scrap). | sim | sim | sim |  |  |  |  |
| `vas.task_start` | comando | Você pega uma tarefa de VAS: ela fica atribuída a você e em andamento. | sim | sim | sim |  |  |  |  |

### Mão de obra (tempos e produtividade)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `labor.indirect_log` | comando | O supervisor registra tempo indireto de uma pessoa com início e fim (por exemplo, uma reunião de turno que ninguém marcou). Não pode se sobrepor a outro registro da mesma pessoa. | sim | sim |  |  |  |  |  |
| `labor.indirect_start` | comando | Você começa um tempo indireto (reunião, limpeza, espera...) com o motivo. Fica aberto até você terminá-lo. | sim | sim | sim | sim |  |  |  |
| `labor.indirect_stop` | comando | Você encerra o seu tempo indireto aberto. | sim | sim | sim | sim |  |  |  |
| `labor.indirect_void` | comando | Anula um registro de tempo indireto lançado por erro (não é apagado: fica anulado com motivo). | sim | sim |  |  |  |  |  |
| `labor.standard_archive` | comando | Remove o padrão vigente de um tipo de tarefa (as tarefas dele ficam como "sem padrão"). | sim | sim |  |  |  |  |  |
| `labor.standard_set` | comando | Define o padrão de um tipo de tarefa em um armazém: segundos fixos por tarefa, por unidade e por endereço visitado. O anterior é mantido para o histórico. | sim | sim |  |  |  |  |  |

### Catálogos: armazéns, endereços, itens, depositantes e parceiros

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `hazard.incompatibility_set` | comando | Remove uma incompatibilidade entre duas classes de risco. (cobre: `hazard.incompatibility_clear`, `hazard.incompatibility_set`) | sim |  |  |  |  |  |  |
| `item.archive` | comando | Arquiva itens sem estoque. Muitos de uma vez exigem aprovação. | sim |  |  |  |  |  |  |
| `item.barcode_add` | comando | Adiciona um código de barras a um item, ligado a uma unidade de medida (unidade, caixa, palete). | sim |  |  |  |  |  |  |
| `item.create` | comando | Cria um item com seus controles (lote, série, validade), unidades e códigos de barras. | sim |  |  |  |  |  | sim |
| `item.family_assign` | comando | Atribui uma família (departamento, família ou subfamília) a um ou vários itens. As regras e grupos dela são herdados. | sim |  |  |  |  |  |  |
| `item.handling_set` | comando | Manuseio físico de um item: frágil (vai em cima, nunca embaixo de algo pesado) e "envia em caixa própria" (não se mistura com nada). O empilhamento, a orientação e o TI×HI ficam nas unidades de embalagem (item.uom_set). | sim |  |  |  |  |  |  |
| `item.uom_set` | comando | Cria ou muda uma unidade de embalagem do item (inner, caixa, palete) com fator, medidas, peso e código de barras. Na caixa: quantas caixas aguenta em cima (0 = não empilhar) e "este lado para cima". No palete: caixas por camada (TI) e camadas (HI). | sim |  |  |  |  |  |  |
| `item.update` | comando | Muda descrição, classe, peso, medidas, temperatura, classe de risco, controlado, peso variável ou atributos de um item. | sim |  |  |  |  |  |  |
| `item_class.create` | comando | Cria uma classe de item; pode ficar dentro de outra classe (hierarquia). | sim |  |  |  |  |  |  |
| `location.archive` | comando | Arquiva endereços vazios. Muitos de uma vez exigem aprovação. (cobre: `location.archive`, `rack.archive`) | sim |  |  |  |  |  |  |
| `location.create` | comando | Cria um endereço com sua hierarquia (corredor, porta-paletes, nível, posição), tipo físico, medidas, capacidades e restrições. | sim |  |  |  |  |  |  |
| `location.generate` | comando | Gera endereços em série por faixas (corredores x porta-paletes x níveis x posições) com máscara de nome configurável, sequência de percurso em serpentina opcional e os mesmos atributos para todos. Os que já existem são ignorados. (cobre: `location.generate`, `rack.create`, `view.location_generate_preview`) | sim |  |  |  |  |  |  |
| `location.slot_set` | comando | Remove o slot fixo de um item em um endereço (e a regra de ressuprimento dele, se tiver). (cobre: `location.slot_clear`, `location.slot_set`) | sim |  |  |  |  |  |  |
| `location.update` | comando | Cria ou muda um corredor: largura livre, comprimento e o maior equipamento que circula. Avisa se a largura for menor que a de referência do equipamento. (cobre: `aisle.set`, `location.merge_compartments`, `location.subdivide`, `location.update`) | sim |  |  |  |  |  |  |
| `location.update_many` | comando | Muda os mesmos atributos de vários endereços: por lista de códigos, por zona ou por corredor. | sim |  |  |  |  |  |  |
| `location_type.create` | comando | Cria um tipo de endereço (por exemplo, porta-paletes seletivo, piso, refrigerado). | sim |  |  |  |  |  |  |
| `owner.archive` | comando | Arquiva um depositante sem estoque. Sempre exige aprovação. | sim |  |  |  |  |  |  |
| `owner.create` | comando | Cria um depositante (cliente em um 3PL ou a própria empresa). | sim |  |  |  |  |  |  |
| `partner.create` | comando | Cria um fornecedor, cliente ou transportadora. | sim |  |  |  |  |  |  |
| `warehouse.archive` | comando | Arquiva um armazém vazio. Sempre exige aprovação de outra pessoa. | sim |  |  |  |  |  |  |
| `warehouse.create` | comando | Cria um armazém. | sim |  |  |  |  |  |  |
| `warehouse.update` | comando | Registra as medidas do galpão: comprimento, largura, altura livre, área útil e resistência do piso. (cobre: `warehouse.dimensions_set`, `warehouse.update`) | sim |  |  |  |  |  |  |
| `zone.create` | comando | Cria uma zona dentro de um armazém. | sim |  |  |  |  |  |  |

### Administração e segurança

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `apikey.create` | comando | Cria uma chave de API com permissões mínimas. A chave aparece uma única vez. | sim |  |  |  |  |  |  |
| `apikey.revoke` | comando | Revoga uma chave de API imediatamente. | sim |  |  |  |  |  |  |
| `apikey.rotate` | comando | Rotaciona uma chave de API: cria uma nova com as mesmas permissões e mantém a anterior viva só por algumas horas para trocá-la sem interromper o serviço. | sim |  |  |  |  |  |  |
| `approval.decide` | comando | Aprova ou rejeita uma solicitação de outra pessoa. Ao aprovar, o comando é executado nesse momento. | sim | sim |  |  |  |  |  |
| `audit.verify` | especial | É verificado pelo código em `http/app.ts`. | sim |  |  |  | sim |  |  |
| `custom_field.archive` | comando | Arquiva um campo personalizado: ele deixa de ser pedido e exibido. Os valores dele são mantidos e voltam se ele for definido de novo. | sim |  |  |  |  |  |  |
| `custom_field.define` | comando | Cria ou muda um campo personalizado de uma entidade (item, endereço, pedido...): tipo, se é obrigatório e valores permitidos. | sim |  |  |  |  |  |  |
| `custom_field.set_values` | comando | Registra ou corrige campos personalizados de um registro existente (por exemplo, um LPN ou uma linha de pedido). Um valor vazio o remove, exceto se for obrigatório. | sim | sim |  |  |  |  |  |
| `me.device_input` | consulta | O que seus equipamentos (leitor de anel, balança, leitor RFID) enviaram ao seu coletor nos últimos minutos, depois do último id que você já viu. | sim | sim | sim | sim | sim | sim |  |
| `me.labor` | consulta | Seu próprio desempenho por turno (cada pessoa vê só o seu). | sim | sim | sim | sim | sim | sim |  |
| `me.mfa_begin` | comando | Gera um segredo TOTP para ativar o segundo fator com um app autenticador. Se já estava ativo, pede o código atual. | sim | sim | sim | sim | sim | sim |  |
| `me.mfa_confirm` | comando | Confirma o segundo fator com o código do app. | sim | sim | sim | sim | sim | sim |  |
| `me.set_accessibility` | comando | Salva suas preferências de acessibilidade (contraste, letra, som, vibração, voz e aviso de sessão). Só muda como sua tela aparece e soa. | sim | sim | sim | sim | sim | sim |  |
| `me.set_ai_provider` | comando | Escolha seu provedor e modelo de IA para o assistente (só se sua organização permitir). Vazio = o da organização. | sim | sim | sim | sim | sim | sim |  |
| `me.set_language` | comando | Salva o seu idioma na sua conta: vai com você para qualquer equipamento, web ou coletor. null = usar o da plataforma. Não é possível se a administração o definiu para você. | sim | sim | sim | sim | sim | sim |  |
| `me.view` | consulta | Seu usuário, permissões e alcance. (cobre: `view.me`, `view.view_prefs`, `view.rf_speed`, `view.theme`, `view.rf_flows`, `view.command_texts`, `view.my_accessibility`, `view.my_command_failures`) | sim | sim | sim | sim | sim | sim |  |
| `me.view_pref` | comando | Arquiva uma visualização salva (deixa de aparecer; não é apagada). As de um perfil só são arquivadas pela administração. (cobre: `view_pref.archive`, `view_pref.save`) | sim | sim | sim | sim | sim | sim |  |
| `role.upsert` | comando | Arquiva um perfil que ninguém usa mais. Não é possível se ainda tiver usuários. (cobre: `role.archive`, `role.copy`, `role.upsert`) | sim |  |  |  |  |  |  |
| `security_alert.resolve` | comando | Marca um alerta de segurança como revisado. | sim |  |  |  |  |  |  |
| `setting.clear` | comando | Remove uma configuração de um nível para que volte a herdar do nível superior. | sim |  |  |  |  |  |  |
| `setting.set` | comando | Volta uma configuração ao valor que tinha antes de uma alteração do histórico. A volta também fica auditada. (cobre: `setting.revert`, `setting.set`) | sim |  |  |  |  |  |  |
| `user.archive` | comando | Desativa um usuário e encerra as sessões dele. Exige aprovação. | sim |  |  |  |  |  |  |
| `user.create` | comando | Cria um usuário com seus perfis e seu alcance (armazéns e depositantes). | sim |  |  |  |  |  |  |
| `user.reset_password` | comando | Define uma senha temporária; o usuário deve trocá-la ao entrar. | sim |  |  |  |  |  |  |
| `user.set_language` | comando | Define o idioma de uma pessoa (null = seguir o da plataforma). Com bloquear = true, ela não pode mais mudá-lo. | sim |  |  |  |  |  |  |
| `user.set_roles` | comando | Substitui os perfis de um usuário. | sim |  |  |  |  |  |  |
| `user.set_scope` | comando | Define a quais armazéns e depositantes um usuário tem acesso. | sim |  |  |  |  |  |  |
| `user.unfreeze` | comando | Libera um usuário congelado por segurança, depois de revisar o alerta. | sim |  |  |  |  |  |  |

### Integrações e migração

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `import.apply` | comando | Aplica um lote já validado. A carga de estoque é aprovada por outra pessoa. | sim | sim |  |  |  |  |  |
| `import.create` | comando | Salva um mapeamento de colunas (coluna do modelo → coluna do arquivo) para reutilizar. Cada mudança é uma versão nova. (cobre: `import.column_map_save`, `import.create`, `view.import_plan`, `view.import_column_maps`, `view.import_reconciliation`, `view.import_batches`, `view.import_rows`) | sim | sim |  |  |  |  |  |
| `import.revert` | comando | Reverte um lote aplicado sem apagar nada: devolve estoque, arquiva itens ou endereços e cancela pedidos. | sim | sim |  |  |  |  |  |
| `integration.reprocess` | comando | Processa de novo uma mensagem com falha usando o mapeamento vigente (por exemplo, depois de corrigir o mapeamento ou cadastrar o item). | sim | sim |  |  |  |  |  |
| `mapping.install_x12_defaults` | comando | Instala mapeamentos prontos para EDI 940 (pedido de saída) e 943 (aviso de chegada). | sim |  |  |  |  |  |  |
| `mapping.publish` | comando | Publica uma versão nova do mapeamento de um tipo de mensagem para um comando. As versões anteriores são mantidas. (cobre: `mapping.publish`, `mapping.test`) | sim |  |  |  |  |  |  |
| `webhook.deactivate` | comando | Deixa de enviar os avisos de uma inscrição. | sim |  |  |  |  |  |  |
| `webhook.subscribe` | comando | Avisa um sistema externo quando algo acontece (por exemplo, order.shipped). Os avisos vão assinados. | sim |  |  |  |  |  |  |

### Relatórios, cobrança 3PL e IA

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `ai.propose` | comando | Converte uma proposta do assistente em uma solicitação de aprovação para outra pessoa (produção com ai.prod_confirmation = "aprobacion"). | sim | sim |  |  |  |  |  |
| `billing.rate_set` | comando | Define uma tarifa para um cliente 3PL a partir de uma data. As tarifas anteriores não mudam o que já foi cobrado. | sim |  |  |  |  |  |  |
| `billing.run` | comando | Calcula as cobranças de um período para um cliente. Pode ser rodado várias vezes: o que já foi cobrado não se repete. (cobre: `billing.run`, `view.billing`) | sim | sim |  |  |  |  |  |
| `report.anomalies` | consulta | Aponta ajustes fora do normal por pessoa e endereço (mais de 3 desvios da média). | sim | sim |  |  | sim |  |  |
| `report.archive` | comando | Arquiva um relatório salvo (deixa de aparecer; não é apagado). | sim | sim |  |  | sim |  |  |
| `report.forecast` | consulta | Previsão de demanda diária por item (suavização exponencial) e ponto de reposição sugerido. | sim | sim |  |  | sim |  |  |
| `report.kpis` | consulta | Indicadores do armazém: atendimento, no prazo, acurácia de estoque, tempo da doca ao endereço e perdas. | sim | sim |  |  | sim |  |  |
| `report.labor` | consulta | Desempenho por pessoa e turno: tempo padrão ganho contra tempo real trabalhado (%), tempo indireto por motivo e tempo sem registro. | sim | sim |  |  | sim |  |  |
| `report.productivity` | consulta | Produtividade por pessoa: tarefas, unidades e minutos médios por tarefa. | sim | sim |  |  | sim |  |  |
| `report.run` | consulta | Fontes dos relatórios personalizados com suas colunas (incluindo os campos personalizados), operadores de filtro e totais. (cobre: `view.report_sources`, `report.run`, `view.reports`) | sim | sim |  |  | sim |  |  |
| `report.save` | comando | Salva (ou atualiza) um relatório personalizado com nome e o compartilha com perfis. Antes de salvar, é validado contra a lista permitida. | sim | sim |  |  | sim |  |  |
| `report.slotting` | consulta | Sugere quais itens aproximar: o que é mais separado deve ficar nos endereços mais próximos. | sim | sim |  |  | sim |  |  |

### Consultas (somente leitura)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `view.abc` | consulta | Classificação ABC de itens por unidades separadas. | sim | sim |  |  | sim |  |  |
| `view.adjust_reasons` | consulta | Catálogo de motivos de ajuste (os do armazém substituem os da organização). | sim | sim |  |  | sim |  |  |
| `view.adjustments` | consulta | Ajustes e diferenças de contagem com motivo, categoria e valor. Os ajustes revertidos por erro são marcados e não entram no líquido. | sim | sim |  |  | sim |  |  |
| `view.ai_chat_log` | consulta | Log do assistente: perguntas, ferramentas usadas, propostas, confirmações, resultados e bloqueios (o que o servidor barrou). Sem a permissão de auditoria, você só vê o que é seu. | sim | sim |  |  | sim |  |  |
| `view.api_keys` | consulta | Chaves de API (sem o segredo). | sim | sim |  |  | sim |  |  |
| `view.approvals` | consulta | Solicitações de aprovação dentro do seu alcance (armazéns e depositantes), mais as que você pediu. | sim | sim |  |  | sim |  |  |
| `view.asn` | consulta | Detalhe de um documento esperado. | sim | sim |  |  | sim |  |  |
| `view.asns` | consulta | Documentos esperados (ASN, pedidos de compra, transferências) com andamento de recebimento. | sim | sim | sim |  | sim |  | sim |
| `view.audit` | consulta | Log de auditoria. | sim | sim |  |  | sim | sim |  |
| `view.carton_types` | consulta | Catálogo de tipos de contêiner: caixas, totes, gaiolas, paletes e contêineres, com medidas, pesos e de onde saem. | sim | sim |  |  | sim |  |  |
| `view.consolidation` | consulta | Sugere consolidar: o mesmo item, lote e depositante espalhado em vários endereços de armazenagem com pouco estoque. Propõe passar do que tem menos para o que tem mais, se couber. | sim | sim |  |  | sim |  |  |
| `view.count_accuracy` | consulta | Acurácia de estoque (IRA): linhas contadas corretas sobre linhas contadas, acurácia em unidades e em valor, por armazém, zona ou pessoa que contou. | sim | sim |  |  | sim |  |  |
| `view.count_calendar` | consulta | Calendário do programa de contagem: classe ABC de cada item, última contagem, próxima data e se já está na hora. | sim | sim |  |  | sim |  |  |
| `view.count_plans` | consulta | Planos de contagem com seu andamento, diferenças e se congelam endereços. | sim | sim |  |  | sim |  |  |
| `view.count_results` | consulta | Resultados de um plano de contagem. | sim | sim |  |  | sim |  |  |
| `view.count_review` | consulta | Diferenças de contagem a aprovar no armazém, com o valor. | sim | sim |  |  | sim |  |  |
| `view.custom_fields` | consulta | Campos personalizados definidos, por entidade, com quantos registros têm valor. (cobre: `view.custom_fields`, `view.custom_values`, `view.custom_field_check`) | sim | sim |  |  | sim |  |  |
| `view.disposals` | consulta | Destruições de estoque com evidência e aprovação. | sim | sim |  |  | sim |  |  |
| `view.dock_schedule` | consulta | Agenda de docas de um dia. | sim | sim |  | sim | sim |  |  |
| `view.endpoints` | consulta | Sistemas externos registrados. | sim | sim |  |  | sim |  |  |
| `view.flows` | consulta | Fluxos do coletor para o Editor de fluxos: de onde sai cada um (fábrica, organização ou armazém), a versão publicada, se há um rascunho mais novo e a definição editável. (cobre: `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`, `view.macros`, `view.macro_versions`) | sim | sim |  |  | sim |  |  |
| `view.holds` | consulta | Bloqueios ativos (ou todos) com o que bloqueiam e quem os aplicou ou liberou. | sim | sim |  |  | sim |  |  |
| `view.inbox` | consulta | Mensagens recebidas com seu estado, para revisar e reprocessar. | sim | sim |  |  | sim |  |  |
| `view.inbox_message` | consulta | Detalhe de uma mensagem: corpo original, entrada traduzida e resultado. | sim | sim |  |  | sim |  |  |
| `view.inspections` | consulta | Inspeções de qualidade de entradas. | sim | sim |  |  | sim |  |  |
| `view.inventory` | consulta | Saldos de estoque com filtros. | sim | sim | sim |  | sim |  | sim |
| `view.item_classes` | consulta | Classes de item com a classe pai. | sim | sim |  |  | sim |  |  |
| `view.item_families` | consulta | Departamentos, famílias e subfamílias com o pai e quantos itens têm. | sim | sim |  |  | sim |  |  |
| `view.items` | consulta | Catálogo de itens. (cobre: `view.items`, `view.hazard_incompatibilities`, `view.item_packaging`, `view.item_storage_profile`) | sim | sim | sim |  | sim |  |  |
| `view.kit_boms` | consulta | Listas de materiais em vigor dos kits. | sim | sim |  |  | sim |  |  |
| `view.label` | consulta | Etiqueta de uma caixa em ZPL (impressoras Zebra) ou dados para imprimir em PDF pelo navegador. | sim | sim | sim |  | sim |  |  |
| `view.labor_indirect` | consulta | Registros de tempo indireto de um período, com motivo e minutos. | sim | sim |  |  | sim |  |  |
| `view.labor_standards` | consulta | Padrões de mão de obra em vigor (ou também os anteriores) de um armazém. | sim | sim |  |  | sim |  |  |
| `view.load` | consulta | Detalhe de uma carga: paradas, pedidos, contêineres (carregados ou pendentes), peso e capacidade. | sim | sim | sim |  | sim |  |  |
| `view.load_documents` | consulta | Documentos da carga para imprimir: manifesto, carta porte / bill of lading e lista de carga para o operador de empilhadeira (HTML e texto). | sim | sim | sim |  | sim |  |  |
| `view.loads` | consulta | Cargas de um armazém com o andamento do carregamento. | sim | sim | sim |  | sim |  |  |
| `view.location_safety` | consulta | Verifica, sem mover nada, se uma quantidade de um item pode entrar em um endereço com todas as regras (capacidade, carga do porta-paletes e normas de segurança). Diz qual unidade física entra (unidade, caixa ou palete e suas medidas), a altura e o nível do endereço, a regra que o recusa (se houver), se admite exceção e os avisos de dados faltantes. | sim | sim |  |  | sim |  |  |
| `view.locations` | consulta | Endereços de um armazém com sua ocupação, atributos e bloqueios. (cobre: `view.locations`, `view.location_tree`, `view.location_detail`, `view.location_locks`, `view.warehouse_layout`, `view.warehouse_occupancy`) | sim | sim | sim |  | sim |  |  |
| `view.lookup` | consulta | Diz o que é um código lido: endereço, item, lote ou LPN. (cobre: `view.lookup`, `view.rf_scan`) | sim | sim | sim |  | sim |  |  |
| `view.lpn` | consulta | Árvore de um LPN: de qual LPN faz parte, o que contém (cada nível com o detalhe por item, lote, validade, série, depositante e quantidade), quanto mede e pesa, e o histórico (estrutura e movimentações de estoque). | sim | sim | sim |  | sim |  |  |
| `view.lpn_label` | consulta | Etiqueta de um LPN em ZPL e a prévia dela (SVG) para imprimir pelo navegador. | sim | sim | sim |  | sim |  |  |
| `view.lpns` | consulta | Lista de LPN de um armazém: por endereço, status, tipo ou parte do código, com quantas unidades e LPN cada um tem. | sim | sim | sim |  | sim |  |  |
| `view.mapping_diff` | consulta | Diferenças entre duas versões de um mapeamento: quais campos foram adicionados, removidos ou mudados. | sim | sim |  |  | sim |  |  |
| `view.mappings` | consulta | Mapeamentos publicados por endpoint e tipo de mensagem. | sim | sim |  |  | sim |  |  |
| `view.movements` | consulta | Livro de movimentações, com as correções ligadas à original. | sim | sim |  |  | sim |  |  |
| `view.my_tasks` | consulta | Tarefas atribuídas a você ou que você pode pegar, na ordem do percurso. | sim | sim | sim |  | sim |  |  |
| `view.order` | consulta | Detalhe de um pedido com linhas, alocações e caixas. | sim | sim | sim |  | sim |  | sim |
| `view.orders` | consulta | Pedidos de saída com seu andamento. | sim | sim | sim |  | sim |  | sim |
| `view.owners` | consulta | Depositantes. | sim | sim |  |  | sim |  |  |
| `view.packing_list` | consulta | Lista de embalagem de um pedido (para imprimir): caixas, paletes e o conteúdo deles com lotes e séries. | sim | sim | sim |  | sim |  |  |
| `view.pallet_pattern` | consulta | Padrão de paletização de um item sobre um tipo de palete: caixas por camada (TI), camadas (HI), unidades por palete completo, altura e peso, limitado pela altura e pelo peso máximos e pelo que a caixa aguenta em cima. | sim | sim | sim |  | sim |  |  |
| `view.pallet_plan` | consulta | Proposta de montagem de paletes de saída para um ou vários pedidos (uma parada): paletes completos por item com seu TI×HI e paletes mistos com o pesado embaixo e o frágil em cima, contra os limites do tipo de palete, do armazém e do cliente. | sim | sim |  |  | sim |  |  |
| `view.partners` | consulta | Fornecedores, clientes e transportadoras. | sim | sim |  |  | sim |  |  |
| `view.processes` | consulta | Processos do sistema para o editor: de onde vem cada um (fábrica, organização ou armazém), sua versão publicada, se há um rascunho mais novo, sua definição editável, o catálogo de fábrica (o que é obrigatório, a ordem mínima e o que tem efeito real) e a documentação com o diagrama. (cobre: `view.processes`, `view.process_versions`) | sim | sim |  |  | sim |  |  |
| `view.putaway_preview` | consulta | Prévia do endereçamento: para onde iria cada coisa de um recebimento (ou de um documento antes de recebê-lo) e por quê. | sim | sim |  |  | sim |  |  |
| `view.putaway_suggestion` | consulta | Sugere um endereço para endereçar um item e explica por quê. | sim | sim |  |  | sim |  |  |
| `view.receipt` | consulta | Detalhe de um recebimento com linhas, inspeções e tarefas de endereçamento. | sim | sim |  |  | sim |  |  |
| `view.receipt_discrepancies` | consulta | Divergências e investigações de recebimento (faltas, sobras, rejeições, desconhecidos, avariados, chegadas). | sim | sim |  |  | sim |  |  |
| `view.receipts` | consulta | Recebimentos do armazém. | sim | sim | sim |  | sim |  |  |
| `view.receiving_board` | consulta | Painel do supervisor de recebimento: recebimentos abertos, documentos pendentes, divergências, inspeções e endereçamento. | sim | sim |  |  | sim |  |  |
| `view.replenish_rules` | consulta | Regras de ressuprimento com saldo atual, o que está pendente em tarefas e se está abaixo do mínimo. | sim | sim |  |  | sim |  |  |
| `view.return_pending` | consulta | Unidades devolvidas que aguardam inspeção, com seus alertas (vencido, avariado, série desconhecida). | sim | sim | sim |  | sim |  |  |
| `view.rma` | consulta | Detalhe de uma RMA: linhas autorizadas, o que foi recebido, inspeções e resultado. | sim | sim | sim |  | sim |  |  |
| `view.rmas` | consulta | Devoluções de cliente (RMA) com o andamento de recebimento e inspeção. | sim | sim | sim |  | sim |  |  |
| `view.roles` | consulta | Perfis e permissões. (cobre: `view.roles`, `view.permission_catalog`, `view.role_users`) | sim | sim |  |  | sim |  |  |
| `view.rotation_overrides` | consulta | Log de lotes separados ou alocados fora da rotação configurada, com motivo e quem autorizou. | sim | sim |  |  | sim |  |  |
| `view.rtvs` | consulta | Ordens de devolução ao fornecedor com seu andamento. | sim | sim | sim |  | sim |  |  |
| `view.rule` | consulta | Detalhe de uma regra própria: definição em vigor, versões e o que ela fez por último. | sim | sim |  |  | sim |  |  |
| `view.rule_catalog` | consulta | Catálogo da linguagem de regras: pontos de engate, campos com seus operadores, ações e modelos. É usado pelo editor guiado. | sim | sim |  |  | sim |  |  |
| `view.rule_events` | consulta | Log das regras próprias: avisos, bloqueios, o que uma regra em teste teria feito, falhas ao avaliar e dados capturados. | sim | sim |  |  | sim |  |  |
| `view.rules` | consulta | Regras próprias com seu estado, versão, alcance e o que fizeram nos últimos 7 dias. Inclui as regras escritas em código (somente leitura). | sim | sim |  |  | sim |  |  |
| `view.safety_exceptions` | consulta | Exceções de segurança de um armazém: quem as autorizou, por quê, quantas vezes foram usadas e se continuam em vigor. | sim | sim |  |  | sim |  |  |
| `view.security_activity` | consulta | Atividade sensível dos últimos minutos comparada com os limites de alerta (configurações, arquivamentos, permissões, exportações, acessos sem sucesso). | sim | sim |  |  | sim |  |  |
| `view.security_alerts` | consulta | Alertas de segurança. | sim | sim |  |  | sim |  |  |
| `view.settings` | consulta | Histórico de mudanças de uma configuração em um nível: quem, quando, valor anterior e novo. (cobre: `view.setting_history`, `view.settings`) | sim | sim |  |  | sim |  |  |
| `view.station_weight` | consulta | Último peso de uma balança (por exemplo, a da mesa de embalagem ou a do recebimento por peso), em kg, e se estava estável. | sim | sim | sim |  | sim |  |  |
| `view.storage_groups` | consulta | Grupos de armazenagem com categoria, zonas preferidas e a quantos itens, classes e famílias são atribuídos. (cobre: `view.storage_groups`, `view.storage_group_members`, `view.storage_group_matrix`, `view.storage_group_restrictions`, `view.storage_conflicts`) | sim | sim |  |  | sim |  |  |
| `view.substitutes` | consulta | Substitutos permitidos por item (e cliente). | sim | sim |  |  | sim |  |  |
| `view.tasks` | consulta | Tarefas de um armazém. | sim | sim | sim |  | sim |  |  |
| `view.transfer` | consulta | Detalhe de uma transferência por linha. | sim | sim |  |  | sim |  |  |
| `view.transfers` | consulta | Transferências em que o armazém é origem ou destino, com unidades enviadas, recebidas e em trânsito. | sim | sim |  |  | sim |  |  |
| `view.users` | consulta | Usuários, perfis e estado de segurança. | sim | sim |  |  | sim |  |  |
| `view.vas_tasks` | consulta | Tarefas de serviços de valor agregado (VAS) com seu pedido e andamento. | sim | sim | sim |  | sim |  |  |
| `view.warehouses` | consulta | Armazéns ao seu alcance. | sim | sim | sim |  | sim | sim | sim |
| `view.wave_detail` | consulta | Detalhe de uma onda: pedidos, faltas, tarefas por zona e exceções de separação. | sim | sim |  |  | sim |  |  |
| `view.wave_templates` | consulta | Modelos de onda de um armazém. | sim | sim |  |  | sim |  |  |
| `view.waves` | consulta | Ondas de separação com andamento. | sim | sim |  |  | sim |  |  |
| `view.webhooks` | consulta | Inscrições de notificações e suas últimas entregas. | sim | sim |  |  | sim |  |  |
| `view.work_order` | consulta | Detalhe de uma ordem de montagem: componentes necessários, na estação, consumidos e devolvidos. | sim | sim | sim |  | sim |  |  |
| `view.work_orders` | consulta | Ordens de montagem e desmontagem de kits com seu andamento. | sim | sim | sim |  | sim |  |  |
| `view.yard` | consulta | Mapa do pátio: áreas com suas vagas, docas com seu estado (livre, ocupada, reservada, bloqueada) e o que está na portaria. | sim | sim |  | sim | sim |  |  |
| `view.yard_alerts` | consulta | Alertas do pátio: permanência longa, estadia correndo, agendamentos que não chegaram, bloqueados e em espera, veículo errado na doca, veículo em uma doca diferente da do agendamento, agendamento concluído com o veículo ainda na doca e docas bloqueadas com veículo. | sim | sim |  | sim | sim |  |  |
| `view.yard_equipment` | consulta | Veículos no pátio (ou também os que já saíram) com permanência, tempo livre e minutos de estadia. | sim | sim |  | sim | sim |  |  |
| `view.yard_history` | consulta | Log do pátio: chegada, movimentações, lacres, bloqueios e saída de um veículo (ou de todo o pátio). | sim | sim |  | sim | sim |  |  |
| `view.yard_moves` | consulta | Movimentações do pátio: pendentes (por prioridade) ou concluídas recentemente. | sim | sim |  | sim | sim |  |  |
| `view.zones` | consulta | Zonas de um armazém. | sim | sim |  |  | sim |  |  |

### Outros (carton)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `carton.type_set` | comando | Registra ou atualiza um tipo de contêiner do catálogo (caixa, tote, gaiola, palete ou contêiner): medidas internas (em paletes: comprimento e largura do tampo e altura do palete vazio), peso máximo, peso vazio, altura máxima carregada e de onde vêm as medidas. | sim |  |  |  |  |  |  |

### Outros (command_text)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `command_text.publish` | comando | Muda o rótulo, a descrição ou a ajuda que as pessoas veem de um comando no app (só texto, sem HTML nem links). O nome do comando e o que ele faz não mudam. Cada mudança é uma versão nova. (cobre: `command_text.publish`, `command_text.rollback`) | sim |  |  |  |  |  |  |

### Outros (device)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `device.io` | comando | O equipamento confirma (ok) ou rejeita (com motivo) uma ordem. Só é usado pela rota POST /api/devices/commands/:id/ack. (cobre: `device.command_ack`, `device.commands_take`, `device.event`, `device.say`) | sim |  |  |  |  |  |  |
| `device.manage` | comando | Arquiva um equipamento: o token dele deixa de funcionar na hora e as ordens pendentes dele são canceladas. Nada é apagado. (cobre: `device.archive`, `device.dispatch_robots`, `device.expire_commands`, `device.register`, `device.rotate_token`, `device.test`, `device.update`) | sim |  |  |  |  |  |  |
| `device.resolve` | comando | Fecha uma exceção de equipamento (desvio que falhou, ordem vencida, robô com erro) com o que foi feito. | sim | sim |  |  |  |  |  |
| `device.view` | consulta | Equipamentos registrados com status, último sinal, último peso, ordens pendentes e exceções abertas. Nunca mostra tokens. (cobre: `view.devices`, `view.device_activity`, `view.device_command`, `view.device_exceptions`) | sim | sim |  |  |  |  |  |

### Outros (endpoint)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `endpoint.archive` | comando | Desativa um sistema externo: deixa de aceitar as mensagens dele. | sim |  |  |  |  |  |  |
| `endpoint.create` | comando | Registra um sistema externo (ERP, loja, parceiro EDI) que envia ou recebe mensagens. | sim |  |  |  |  |  |  |

### Outros (environment)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `environment.compare` | consulta | Compara um pacote de configuração com este ambiente: novo, alterado (antes e depois), só no destino e conflitos. Sem simulação; a rota POST /api/environment/compare e `pnpm entorno:comparar` também simulam cada mudança. | sim |  |  |  |  |  |  |
| `environment.export` | consulta | Configuração e dados mestres deste ambiente como pacote por código (sem ids, tokens nem dados pessoais) para levá-la a outro ambiente. Seções: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos. | sim |  |  |  |  |  |  |

### Outros (flow)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `flow.edit` | comando | Salva um fluxo do coletor como rascunho (versão nova). Não é salvo se tiver erros; os avisos ficam anotados para serem revisados ao publicar. | sim |  |  |  |  |  |  |
| `flow.publish` | comando | Publica uma versão de um fluxo do coletor: a partir desse momento o coletor a usa nesse armazém (ou em toda a organização) e a documentação dele é regenerada. Se houver avisos, é preciso aceitá-los. Pode pedir aprovação (configuração flows.publish_requires_approval). (cobre: `flow.publish`, `flow.rollback`) | sim |  |  |  |  |  |  |
| `flow.validate` | comando | Simulação de um fluxo: percorre-o com dados de teste como o coletor e testa o comando de destino sem salvar nada (dryRun). Diz quais telas seriam vistas e o que o servidor responderia. (cobre: `flow.rehearse`, `flow.validate`) | sim |  |  |  |  |  |  |

### Outros (item_family)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `item_family.create` | comando | Arquiva uma família. Não é possível se ela tiver subfamílias ativas ou itens atribuídos: reatribua-os primeiro. (cobre: `item_family.archive`, `item_family.create`, `item_family.update`) | sim |  |  |  |  |  |  |

### Outros (macro)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `macro.edit` | comando | Salva um comando composto (macro) como rascunho, em uma versão nova. Não é salvo se tiver erros. (cobre: `macro.save_draft`, `macro.validate`) | sim |  |  |  |  |  |  |
| `macro.publish` | comando | Publica uma versão de um comando composto (macro): a partir desse momento ela pode ser executada com macro.run. Se houver avisos, é preciso aceitá-los. Pode pedir aprovação (flows.publish_requires_approval). (cobre: `macro.publish`, `macro.rollback`) | sim |  |  |  |  |  |  |
| `macro.run` | comando | Executa um comando composto (macro) publicado: chama os passos dele em ordem dentro de uma única transação (se um falhar, nada fica pela metade). Cada passo verifica as permissões de quem o executa. Com simulação (dryRun), não salva nada. | sim |  |  |  |  |  |  |

### Outros (pallet)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `pallet.rule_set` | comando | Limites de palete que um cliente ou uma transportadora exige: tipo de palete, altura e peso máximos (incluindo o palete) e se aceita paletes mistos. São verificados ao fechar o palete, junto com os do tipo de palete e do armazém; vale o mais rigoroso. | sim | sim |  |  |  |  |  |

### Outros (process)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `process.edit` | comando | Salva um processo do sistema como rascunho (versão nova). Não é salvo se tiver erros; os avisos ficam anotados para serem revisados ao publicar. Um rascunho não muda nada na operação. | sim |  |  |  |  |  |  |
| `process.publish` | comando | Publica uma versão de um processo do sistema em um armazém ou em toda a organização: as etapas e os gatilhos com efeito real passam a ser lidos a partir desse momento e a documentação dele é regenerada. Se houver avisos, é preciso aceitá-los. Pode pedir aprovação (configuração flows.publish_requires_approval). (cobre: `process.publish`, `process.rollback`) | sim |  |  |  |  |  |  |
| `process.validate` | comando | Revisa um processo do sistema (recebimento, endereçamento, contagem, separação e expedição…) antes de salvá-lo: etapas obrigatórias, ordem, comandos e perfis, condições, aprovações, gatilhos, eventos sem consumidor e conflitos com configurações e regras próprias. Devolve problemas, diagrama e o que tem efeito real. Não salva nada. | sim |  |  |  |  |  |  |

### Outros (rack)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rack.set_load_data` | comando | Registra os dados da placa do fabricante de um porta-paletes: carga por par de longarinas (a mesma ou uma por nível), carga do vão, carga por montante, marca e número da placa. Os endereços do porta-paletes sem peso máximo recebem o do nível dividido entre as posições. | sim |  |  |  |  |  |  |

### Outros (rule)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `rule.create` | comando | Cria uma regra própria (fica como rascunho). Leva condições e ações de um catálogo fechado; é validada ao salvar. (cobre: `rule.create`, `rule.create_from_template`) | sim |  |  |  |  |  |  |
| `rule.revert` | comando | Volta uma regra para uma versão anterior em um passo. Não apaga nada: salva uma versão nova igual à escolhida. | sim |  |  |  |  |  |  |
| `rule.set_status` | comando | Muda o status de uma regra: em teste (só avisa o que faria), ativa, pausada, arquivada ou de volta a rascunho. Ativar uma regra que bloqueia pode pedir aprovação de outra pessoa. | sim |  |  |  |  |  |  |
| `rule.simulate` | comando | Testa uma regra sem ativá-la: contra um caso escrito à mão e/ou contra dados reais (últimas movimentações, comandos, recebimentos, pedidos abertos ou tarefas abertas). Diz quem seria afetado e o que mudaria. Desfaz tudo no final; não muda nada. | sim |  |  |  |  |  |  |
| `rule.update` | comando | Muda uma regra própria. Cada mudança salva uma versão nova; a anterior fica para voltar a ela. Se a regra estiver ativa e bloquear, pode pedir aprovação. | sim |  |  |  |  |  |  |

### Outros (safety_exception)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `safety_exception.grant` | comando | Um supervisor autoriza, com motivo, que uma norma de segurança de política (pesados em cima por altura ou por nível, altura de empilhamento, dados faltantes) não impeça movimentações para um endereço: para um item ou qualquer um, por algumas horas e um número de usos. Os limites físicos (carga do porta-paletes, peso ou volume do endereço, não caber, peso por altura do equipamento) não têm exceção. | sim | sim |  |  |  |  |  |
| `safety_exception.revoke` | comando | Retira uma exceção de segurança antes que ela vença ou seja usada. Fica na auditoria com o motivo. | sim | sim |  |  |  |  |  |

### Outros (storage_group)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `storage_group.assign` | comando | Atribui um grupo a um item, classe ou família (os de baixo herdam), ou com mode=exclude o remove de um nível que o herdaria. (cobre: `storage_group.assign`, `storage_group.unassign`) | sim |  |  |  |  |  |  |
| `storage_group.create` | comando | Arquiva um grupo: ele deixa de valer em regras, restrições e heranças (que ficam no histórico). (cobre: `storage_group.archive`, `storage_group.create`, `storage_group.update`) | sim |  |  |  |  |  |  |
| `storage_group.restrict` | comando | Restringe uma zona ou endereço por grupo: only = só aceita itens destes grupos (por exemplo, o lado seco de uma prateleira), deny = não aceita itens deste grupo. Vale para toda movimentação e para o endereçamento sugerido. (cobre: `storage_group.restrict`, `storage_group.unrestrict`) | sim |  |  |  |  |  |  |
| `storage_group.rule_set` | comando | Remove uma regra de compatibilidade entre dois grupos em um âmbito; volta a valer a do âmbito mais geral, se houver. (cobre: `storage_group.rule_clear`, `storage_group.rule_set`) | sim |  |  |  |  |  |  |

### Outros (support)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `support.resolve` | comando | Marca um grupo de erros como resolvido, com uma observação. Se o erro voltar a acontecer, o grupo é reaberto sozinho. | sim |  |  |  |  | sim |  |
| `support.view` | consulta | Erros recentes agrupados por impressão digital (mesmo erro, mesmo lugar): quantas vezes, primeira e última vez, código de rastreamento de exemplo, comando ou tela, usuário e mensagem. (cobre: `view.errors`, `view.trace`) | sim |  |  |  |  | sim |  |

### Outros (x)

| Permissão | Tipo | O que permite | admin | supervisor | operator | yard | auditor | support | integration |
|---|---|---|---|---|---|---|---|---|---|
| `x` | especial | É verificado pelo código em `docs/referencia.ts`. | sim |  |  |  |  |  |  |
