<!-- fuente: docs/procesos/surtido.md 68641c33087b -->
# Separação e embalagem

[Español](../../procesos/surtido.md) · [English](../../en/procesos/surtido.md) · [简体中文](../../zh-CN/procesos/surtido.md) · [日本語](../../ja/procesos/surtido.md) · **Português** · [Deutsch](../../de/procesos/surtido.md)

Bloco de saídas do almacen-abierto que vai de "o pedido está alocado" a "a caixa está fechada e conferida". Cobre alocação por unidade de medida, ondas, métodos de separação, exceções do galpão, decisão diante de falta e embalagem. A expedição e o carregamento do caminhão são de outro bloco, que chama `shipment.ship` sem alterá-lo.

Está escrito como um consultor de implantação o deixaria ao fechar o design: que processos existem, que variantes e exceções cada um tem, quem os executa, o que se configura, o que o sistema atende hoje e o que falta.

## 1. Perfis

| Perfil | O que faz neste bloco |
|---|---|
| Planejador ou supervisor de saídas | Monta e revisa ondas, decide o que liberar, resolve faltas, define modelos, substitutos e políticas por cliente. Cancela ondas. |
| Separador (operador do galpão) | Separa com coletor de mão. Informa exceções: falta, endereço vazio, avaria, endereço alternativo, outro lote, separação a mais e substituto. Desfaz o próprio erro. |
| Operador de ressuprimento | Leva produto da armazenagem para o endereço de separação antes ou durante a onda. |
| Embalador | Escaneia unidade por unidade, escolhe a caixa, pesa, fecha, monta paletes e imprime o romaneio e as etiquetas. |
| Qualidade | Decide o que acontece com o que foi marcado como avariado no endereço. |
| Administração | Mantém o catálogo de caixas e as configurações por armazém, depositante, classe ou item. |

## 2. Catálogo de processos

### 2.1 Alocação (reserva de estoque)

O que faz: para cada linha, busca estoque disponível e o reserva sem movê-lo.

- Estratégias: FIFO, FEFO ou LIFO, validade mínima, lotes bloqueados de fora e lote pedido pelo cliente. Os endereços de separação vêm primeiro e, se for permitido, depois os de armazenagem.
- **Por unidade de medida.** Uma linha de 500 unidades, com palete de 480 e caixa de 12, é dividida em 1 palete, 1 caixa e 8 unidades. As unidades completas são buscadas primeiro na armazenagem (palete ou caixa fechada) e as unidades avulsas no endereço de separação. Se não houver um palete completo, essa quantidade passa para caixas, e o que não completa uma caixa passa para unidades. Cada tarefa diz "pegue 1 TARIMA" (o código da unidade de medida, aqui o palete).
- Exceções:
  - Não é suficiente: a linha fica alocada em parte. Resolve-se com a decisão diante de falta (2.5).
  - Endereço com contagem pendente: não se aloca dali até que seja contado.
  - Outro processo pegou o saldo ao mesmo tempo: passa-se ao próximo candidato.

Configuração: `outbound.allocation_strategy`, `outbound.min_remaining_shelf_life_days`, `outbound.allow_pick_from_storage` e `outbound.pick_by_uom`. Todas se ajustam por organização, armazém, depositante, classe ou item.

### 2.2 Ondas

| Processo | Variantes e detalhes |
|---|---|
| Modelo de onda | É salvo por armazém com depositante, cliente, transportadora, prioridade máxima, dias até a data de expedição, horário de corte, método, endereço de preparação, pedidos por carrinho e se pede ressuprimento prévio. O modelo dá os valores, e o que for informado ao planejar os substitui. |
| Planejar | Por critérios ou por modelo. Os pedidos que chegaram depois do corte de hoje, no horário do armazém, ficam para a próxima onda. Os pedidos liberados sem onda não entram. |
| Prévia | Antes de liberar, mostra pedidos, linhas, unidades, faltas previstas por pedido e item, tarefas e unidades por zona, e carrinhos. Simula o planejamento e a liberação completos dentro de um ponto de salvamento e depois os desfaz. O resultado é exato, mas nada fica salvo. |
| Ressuprimento prévio | Se a onda pedir, primeiro roda o ressuprimento por mínimos (`replenish.generate`, sem alterações) e depois cria tarefas de ressuprimento vinculadas à onda, para cada item cujo slot não cobre a demanda. Cada tarefa traz o que falta ou enche até o máximo do slot, o que for maior. A onda fica "ressuprindo" e não é liberada até essas tarefas terminarem. O supervisor pode liberá-la sem esperar. |
| Liberar | Aloca e cria as tarefas em ordem de percurso conforme o método. Devolve o resumo: faltas e tarefas por zona. |
| Acompanhar | Detalhe da onda com pedidos, tarefas por zona, faltas e exceções de separação (faltas, separações a mais, trocas de lote ou endereço, substitutos). |
| Cancelar ou desfazer | Libera as reservas e cancela as tarefas não iniciadas. O que já foi separado volta ao endereço com tarefas de reendereçamento, e as caixas ou contêineres são cancelados. Os pedidos ficam abertos e livres para outra onda. Uma onda só planejada apenas solta seus pedidos. |
| Sem onda (contínua) | `order.release` pega os pedidos abertos por prioridade e data, e cria as tarefas deles imediatamente. Serve para e-commerce ou loja, onde os pedidos chegam o dia todo e pode ser chamado a cada poucos minutos. |

### 2.3 Métodos de separação

| Método | Como funciona aqui |
|---|---|
| Discreta | Uma tarefa por alocação, em ordem de percurso. |
| Por lote (batch) | Uma tarefa por endereço, item, lote e unidade, com vários pedidos. A distribuição por pedido é feita ao confirmar. |
| Por zona | Tarefas ordenadas por zona: cada zona separa a sua parte e consolida-se na preparação. |
| Zona em revezamento (pick-and-pass) | Cada pedido tem um contêiner que passa de zona em zona, na ordem do código de zona. Uma zona não pode separar até que as anteriores terminem ("o contêiner continua na zona FRI"). Ao terminar, o coletor diz para qual zona passá-lo ou que vai para a embalagem. |
| Cluster (pick-to-cart) | Até N pedidos por carrinho, com um contêiner por pedido e uma posição no carrinho. As tarefas são percorridas por carrinho e endereço. O coletor diz em que contêiner vai cada unidade e recusa o contêiner errado. O que foi separado fica embalado nesse contêiner. |
| Palete ou caixa completa vs unidade | Pela divisão por unidade de medida de 2.1. |

### 2.4 Execução da separação e suas exceções

Caminho normal: escanear endereço, item, lote (se aplicável), quantidade e, no cluster ou no revezamento, o contêiner. O estoque se move do endereço para a preparação com uma movimentação imutável e a reserva é baixada.

| Exceção | O que acontece no galpão | O que o sistema faz | Comando |
|---|---|---|---|
| Falta (encontra menos) | Pega o que há | Move o que foi encontrado e libera o restante. Pede uma contagem do endereço, que fica bloqueado para alocação. Realoca a partir de outro endereço com o mesmo método da onda. Se não houver mais, aplica a decisão diante de falta do pedido. | `pick.short` |
| Endereço vazio ao chegar | Confirma que está vazio | Igual à falta com zero. Além disso, realoca as outras tarefas ativas do mesmo item que apontavam para esse endereço. | `pick.location_empty` |
| Separação a mais | Pegou a mais | Sem tolerância, é recusada. Dentro da tolerância, e com confirmação para evitar erros de digitação, o excedente volta para o endereço (o sistema só move o que é da tarefa e diz "devolva 1 a P-04"). Se a configuração for "fica se o cliente aceitar" e a porcentagem dele for suficiente, o excedente sai do estoque livre, nunca do que está reservado para outros, e é expedido no pedido. Fora da tolerância, é recusada e o sistema diz quanto devolver. | `pick.confirm` |
| Substituição | O original não existe ou está errado | Só com uma regra registrada (item, substituto e, opcionalmente, cliente, com proporção) e se a configuração do depositante ou do item e a política do cliente permitirem. O original fica "coberto por substituto" e o substituto vai em uma linha nova vinculada, que é separada no mesmo passo. | `pick.substitute` |
| Avaria no endereço | Encontra unidades quebradas | Passa-as para o status avariado no mesmo endereço (movimentação de status, categoria avaria) para que a qualidade decida. Libera essa parte da tarefa e a realoca. | `pick.damaged` |
| Endereço ou item errado | Escaneia outra coisa | É recusado, dizendo o que foi escaneado e o que a tarefa pede. A tentativa fica registrada no log de falhas. | `pick.confirm` |
| Lote diferente do alocado | Pega outro lote | É aceito se a configuração permitir, o lote existir e não estiver bloqueado, cumprir a estratégia (FEFO: não vence depois do alocado; FIFO: não é mais novo), cumprir a validade mínima e o cliente não tiver pedido um lote específico. A reserva passa para o lote escaneado em uma tarefa nova. Se não cumprir, é recusado com o motivo. | `pick.confirm` |
| Endereço alternativo | Pega de outro lugar, com motivo | A reserva passa para o endereço escaneado, se ele tiver o mesmo item, depositante e lote livres e não estiver em contagem, e separa-se no mesmo passo. | `pick.from_alternate` |
| Desfazer uma separação | Errou e devolve a unidade | Movimentação de estorno da preparação para o endereço original, categoria erro humano, código PICK_UNDO. A unidade volta a ficar reservada para o pedido e a tarefa fica pendente. Não é possível se já está embalada (primeiro se desembala) ou expedida (é devolução). Outro separador não pode desfazer a tarefa alheia; um supervisor pode. | `pick.undo` |
| Solta a tarefa pela metade | Termina o turno ou muda de atividade | O que foi separado já está na preparação. A tarefa volta para a fila com o pendente e outra pessoa a termina. Enquanto está pega, ninguém mais pode trabalhar nela. | `task.release` |
| Pedido cancelado durante a separação | Chega o cancelamento | Libera o pendente (também a parte do pedido em tarefas por lote). O que foi separado volta com uma tarefa de reendereçamento da preparação para o endereço original, e suas caixas e contêineres são cancelados. | `order.cancel` |

### 2.5 Decisão diante de falta no nível do pedido

Quando uma linha não pode mais ser completada (ao separar, ou quando o supervisor a resolve com `order.resolve_shortage`):

- **Expedir parcial** (padrão): o que falta fica como falta e o pedido é expedido com o que há.
- **Backorder**: o que falta passa para um pedido pendente vinculado (`PED-1-BO1`), com o mesmo cliente, destino e prioridade, pronto para outra onda.
- **Cancelar a linha**: cancela-se a linha inteira e o que já havia sido separado dela volta para o endereço.

Configura-se com `outbound.shortage_action` por organização, armazém ou depositante. A política do cliente (`order.customer_policy_set`) prevalece sobre a configuração, e o supervisor pode forçar uma ação ao resolver. Cada decisão deixa auditoria e o evento `order.line_short` para avisar o ERP.

### 2.6 Embalagem

| Processo | Detalhes |
|---|---|
| Abrir caixa ou palete | Com tipo de caixa do catálogo, opcionalmente sobre um palete do mesmo pedido. |
| Conferência por leitura (embalagem às cegas) | Cada leitura é validada contra o que foi separado: não entra o que não é do pedido nem mais do que foi separado. Com `outbound.pack_scan_each`, cada leitura é uma unidade e não se digitam quantidades (um código de caixa conta a caixa inteira). |
| Sugestão de caixa (cubagem) | First-fit decrescente por volume útil (`outbound.carton_fill_pct`), medidas (lado maior contra lado maior) e peso máximo com tara. Diz que caixas usar e o que vai em cada uma, o que não cabe em nenhuma e que itens não têm medidas ou peso. |
| Validação de peso | Ao fechar com peso, compara-se com itens mais tara mais caixas por cima (se for palete). Conforme `outbound.pack_weight_check`, não se valida, só se avisa ou se bloqueia, com a tolerância de `outbound.pack_weight_tolerance_pct`. Se faltar o peso de algum item, não se valida. |
| Reabrir, retirar, reembalar e desembalar | `pack.reopen`, `pack.remove`, `pack.move` e `pack.unpack`. Nada é apagado: as linhas de caixa são anuladas com data, pessoa e motivo, e o que fica vai em uma linha nova. |
| Várias caixas e paletes por pedido | Caixas sobre paletes (`pack.open` com palete, ou `pack.nest`). O peso do palete soma o das caixas dele. |
| Fechamento do pedido | `pack.finish` compara às cegas o separado contra o embalado. Se algo falta ou sobra, ou se há caixas abertas, diz exatamente o quê. |
| Romaneio | `view.packing_list`: cabeçalho, caixas e paletes com seu conteúdo, lotes e séries, e totais. É impresso a partir da tela de Embalagem. |

### 2.7 Configurações do bloco

| Chave | O que controla | Níveis |
|---|---|---|
| `outbound.pick_by_uom` | Divide em palete, caixa e unidade | org, armazém, depositante, classe, item |
| `outbound.over_pick_tolerance_pct` | Tolerância de separação a mais | org, armazém, depositante, classe, item |
| `outbound.over_pick_excess` | Volta, ou fica se o cliente aceitar | org, armazém, depositante, classe, item |
| `outbound.allow_lot_swap` | Aceita outro lote se cumprir a estratégia | org, armazém, depositante, classe, item |
| `outbound.allow_substitution` | Permite substitutos | org, armazém, depositante, classe, item |
| `outbound.shortage_action` | Decisão diante de falta | org, armazém, depositante (e o cliente, por política) |
| `outbound.pack_scan_each` | Embalagem unidade por unidade | org, armazém, depositante, classe, item |
| `outbound.pack_weight_check` e `outbound.pack_weight_tolerance_pct` | Validação de peso | org, armazém, depositante |
| `outbound.carton_fill_pct` | Ocupação útil da caixa | org, armazém |

Por cliente (`wms.customer_outbound_policy`): separação a mais aceita (%), decisão diante de falta e se aceita substitutos. Por item e cliente: substitutos permitidos (`wms.item_substitute`).

## 3. Fontes públicas consultadas

Foram usadas só para entender os processos. Não foram copiados textos, telas nem código.

1. Kardex, "An In-Depth Guide to Warehouse Picking Methods": discreta, por lote, cluster, pick-and-pass, por zona e por onda. https://kardex.com/en-us/blog/warehouse-picking-methods
2. NetSuite, "Wave picking": critérios de agrupamento, cortes, horários da transportadora e ressuprimento antes da onda. https://www.netsuite.com/portal/resource/articles/inventory-management/wave-picking.shtml
3. Wikipedia, "Waveless order fulfillment": liberação contínua vs ondas. https://en.wikipedia.org/wiki/Waveless_order_fulfillment
4. Microsoft Learn, "Set up short picking item reallocation": realocação automática ou manual diante de falta, contagem automática do endereço e redução da expedição. https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/tasks/set-up-short-picking-item-reallocation
5. IBM Docs, "Pick Exceptions": falta com endereço alternativo e estoque não encontrado. https://www.ibm.com/docs/SS73R8_9.4.0/com.ibm.help.wms.implement.doc/Pick_Exceptions.html
6. Oracle, documentação de cubagem: contêineres com capacidade de peso e volume, escolha da menor caixa que cabe, ocupação mínima e embalagem multinível (caixas sobre paletes). https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210726.htm
7. Modern Materials Handling, "The catch in going waveless": considerações ao deixar as ondas. https://www.mmh.com/article/the_catch_in_going_waveless

## 4. Matriz de lacunas

Estado **antes** contra a branch base (`4703d90`) e **depois** em `bloque-surtido`. Os testes estão em `apps/server/test/surtido.test.ts`, salvo indicação. Os nomes dos testes ficam em espanhol, como estão no código.

| Processo ou exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Separação discreta | atende | atende | `outbound.test.ts` (ciclo completo) |
| Separação por lote | atende | atende | teste "plantilla por cliente…" (uma visita, dois pedidos) |
| Separação por zona | parcial (só ordena por zona) | atende | `zone` continua igual; revezamento abaixo |
| Zona em revezamento (pick-and-pass) | falta | atende | "zona en relevo: el contenedor pasa de zona en zona…" |
| Cluster / pick-to-cart | falta | atende | "cluster: varios pedidos en un carrito…" |
| Por onda | parcial (planejamento e liberação básicos) | atende | "plantilla por cliente, vista previa…" |
| Sem onda (liberação contínua por prioridade) | falta | atende | "sin ola: liberación continua por prioridad" |
| Palete ou caixa completa vs unidade | falta | atende | "por unidad de medida…" |
| Modelos de onda por nível | falta | atende | `wave.template_set`, teste de ondas |
| Horário de corte | falta | atende | modelo com `cutoffTime` no teste de ondas |
| Prévia (pedidos, linhas, unidades, faltas e tarefas por zona) | parcial (simulação de `wave.plan`: só pedidos) | atende, sem deixar alterações | teste de ondas (compara contagens antes e depois) |
| Ressuprimento prévio à onda | falta | atende | teste de ondas (`replenishing`, tarefa de 8, espera) |
| Cancelar ou desfazer onda devolvendo tudo | falta | atende | teste de ondas (`wave.cancel` e reendereçamento) |
| Falta (short pick) | atende (contagem e realocação) | atende, com decisão diante de falta e o mesmo método da onda | `outbound.test.ts` e "un faltante al surtir aplica la decisión del cliente…" |
| Separação a mais com tolerância e destino do excedente | falta (recusa fixa) | atende | "sobre-surtido: …" |
| Substituição (tabela por item e cliente, regra) | falta | atende | "sustitución: …" |
| Endereço vazio (contagem e realocação) | parcial (via falta com 0; outras tarefas continuavam apontando para lá) | atende | "ubicación vacía: …" |
| Item avariado no endereço | falta | atende | "artículo dañado en la ubicación…" |
| Endereço ou item errado | atende (recusa) | atende, a mensagem diz o que era esperado | "escanear el artículo equivocado…" e `outbound.test.ts` |
| Lote diferente do alocado | parcial (recusa fixa) | atende (aceita se cumprir FEFO/FIFO, validade e lote do cliente; senão, recusa) | "lote distinto al asignado…" |
| Endereço alternativo com motivo | falta | atende | "surtir de una ubicación alterna con motivo" |
| Desfazer separação com estorno auditado | falta (só `movement.correct`, que não corrige reserva nem pedido) | atende | "deshacer un surtido…" |
| Operador solta a tarefa pela metade | atende (`task.release`) | atende, testado | "el operador suelta la tarea a medias…" |
| Pedido cancelado durante a separação | falta (era recusado) | atende | "pedido cancelado mientras se surte…" |
| Decisão diante de falta: parcial, backorder ou cancelar linha, por depositante ou cliente | falta | atende | três testes de "decisión ante faltante" |
| Embalagem conferida por leitura | parcial (valida contra o separado) | atende (unidade por unidade e fechamento às cegas) | teste de embalagem |
| Sugestão de caixa (cubagem) | falta | atende (simples) | teste de embalagem e "cartonización: lo que no cabe…" |
| Validação de peso com tolerância | falta (só era registrado) | atende | teste de embalagem (recusa 9 kg contra 6,5 esperados) |
| Reembalagem e desembalagem de caixa fechada | falta | atende | teste de embalagem (`pack.reopen`, `remove`, `move` e `unpack`) |
| Vários paletes e caixas por pedido | parcial (várias caixas, sem paletes) | atende | teste de embalagem (2 caixas sobre 1 palete) |
| Romaneio imprimível | falta | atende | `view.packing_list` e tela de Embalagem |
| Permissões (o operador não altera modelos nem políticas) | — | atende | "el operador no puede cambiar plantillas…" |
| O livro de movimentações fecha | atende | atende | "el libro de movimientos cuadra con los saldos" |
| Tela de ondas | parcial (planejar e liberar em Pedidos) | atende | `apps/web/src/pages/Olas.tsx`, rota `/olas` |
| Fluxos RF (carrinho, separação a mais, substituição, vazio, avaria, alternativo e desfazer) | falta | atende | `ui.ts`; o teste de cluster revisa os fluxos e o contêiner esperado |

## 5. Pendente para outra rodada

Com honestidade, em ordem de impacto:

1. **Reendereçamento de itens com série.** As tarefas de reendereçamento (de pedido cancelado, onda cancelada ou linha cancelada) são confirmadas com `replenish.confirm`, que não envia a série. Para itens seriados, isso falha. É preciso um comando de confirmação de reendereçamento que receba a série, ou ajustar `replenish.confirm`, que é de outro módulo.
2. **Falta ao liberar a onda.** Se, ao liberar, o estoque não for suficiente, a linha fica alocada em parte e a decisão diante de falta é aplicada quando o supervisor roda `order.resolve_shortage`, ou automaticamente se a falta aparecer na separação. Falta uma opção no modelo para aplicá-la de uma vez ao liberar.
3. **Cluster com uma visita por endereço.** Hoje há uma tarefa por pedido. Se dois pedidos do carrinho levam o mesmo item do mesmo endereço, são duas tarefas seguidas nesse endereço, não uma com "2 na posição 1 e 3 na 4". Também não há put-wall nem luzes.
4. **Rota das zonas em revezamento.** A ordem é alfabética pelo código de zona. Falta uma sequência de zonas configurável.
5. **Desfazer pelo coletor.** O fluxo RF só vê tarefas ativas. Uma tarefa já concluída é desfeita em Comandos (supervisor). Falta uma busca por endereço e item.
6. **Cubagem 3D.** É por volume, lado maior contra lado maior e peso, e já separa em caixas diferentes o que não pode ir junto (temperatura ou classes de risco incompatíveis) e o que é enviado em caixa própria. Não acomoda unidades no espaço nem atribui tipos de caixa por grupo de itens. As medidas do item vêm das colunas do item (`length_cm`, `width_cm`, `height_cm`); `item.attributes` (`lengthCm`, `widthCm`, `heightCm`) fica só como reserva. Se o item tiver `volumeL` nos atributos, esse volume é usado antes do calculado pelas colunas.
7. **Palete completo por LPN.** A divisão por unidade de medida usa o papel do endereço (armazenagem para unidades completas). Não há um papel de "separação de caixas" nem se separa um LPN completo escaneando o código dele.
8. **Separação a mais em tarefas por lote.** Com vários pedidos na tarefa, o excedente sempre volta, porque não há a quem alocá-lo.
9. **Substituição em tarefas por lote.** Só se substitui em tarefas de um pedido.
10. **Prévia.** Consome um número de onda da sequência (aparece uma lacuna na numeração); todo o resto é desfeito.
11. **Avaria.** Fica avariado no mesmo endereço. Falta uma tarefa automática para que a qualidade o mova para a zona dela.
12. **Testes de telas.** A rota `/olas` está em `pantallas.spec.ts`, mas neste ambiente não há navegadores do Playwright: os testes e2e não foram rodados aqui.
