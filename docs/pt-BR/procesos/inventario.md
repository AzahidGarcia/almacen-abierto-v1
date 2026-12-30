<!-- fuente: docs/procesos/inventario.md 2912454442be -->
# Controle de estoque: contagens, ajustes, status, bloqueios, transferências e ressuprimento

[Español](../../procesos/inventario.md) · [English](../../en/procesos/inventario.md) · [简体中文](../../zh-CN/procesos/inventario.md) · [日本語](../../ja/procesos/inventario.md) · **Português** · [Deutsch](../../de/procesos/inventario.md)

Este documento descreve os processos de controle de estoque de que um armazém real precisa, como eles
se comportam quando algo dá errado no galpão e o que o almacen-abierto cobre. Foi escrito a partir da experiência
de implantação: o que importa não é o caminho feliz, mas o que acontece quando a contagem não fecha, o
caminhão chega incompleto ou alguém digitou errado.

Princípio que atravessa todo o bloco: **um erro humano é corrigido sem virar falta e tudo
fica auditado**. Nada é apagado; reverte-se com uma movimentação vinculada à original, libera-se,
fecha-se ou arquiva-se.

## 1. Catálogo de processos

### 1.1 Inventário geral (inventário de fim de ano ou de zona)

- **O que é:** contar todos os endereços de um armazém ou de algumas zonas com a operação parada.
- **Quem:** a supervisão prepara e fecha; a operação conta; outra pessoa aprova diferenças grandes.
- **Variantes:** armazém completo ou por zonas; às cegas (o normal) ou com a quantidade visível.
- **Passos:** concluir ou cancelar o trabalho aberto (separação, endereçamento, ressuprimento) → congelar endereços →
  contar (inclusive os vazios) → recontagem das diferenças → aplicar ou rejeitar diferenças → fechar e descongelar.
- **Exceções:**
  - Há trabalho aberto nos endereços a congelar → não se congela sem confirmação explícita.
  - Alguém tenta mover, receber ou separar em um endereço congelado → o banco de dados impede, com
    uma mensagem clara (só passam os ajustes do próprio inventário).
  - Dois inventários gerais sobre os mesmos endereços → não é permitido.
  - Ficam endereços sem contar ao fechar → o fechamento é recusado, salvo confirmação; os não contados
    ficam listados na auditoria.
  - Ficam diferenças sem decisão → não se fecha.
  - O inventário é adiado → é cancelado: as tarefas são canceladas, as diferenças não aplicadas são descartadas e tudo é descongelado.
- **Configura:** zonas, às cegas/visível, tolerâncias de recontagem e limites de aprovação (ver 1.6).

### 1.2 Inventário rotativo por programa ABC

- **O que é:** contar cada item com uma frequência conforme sua classe: A (alto giro) com mais frequência, C com menos.
- **Quem:** a supervisão define o programa; o sistema gera as contagens do dia; a operação conta.
- **Variantes:** por endereços, zona, itens ou classe; limite de endereços por dia.
- **Exceções:**
  - Programa mal definido (A menos frequente que B) → é recusado.
  - Gerar duas vezes no mesmo dia → não duplica.
  - Mais contagens vencidas que a capacidade diária → usa-se o limite; o restante continua vencido e entra depois.
  - Item nunca contado → entra imediatamente.
- **Configura:** dias por classe, janela para calcular o ABC, máximo de endereços por dia, às cegas.

### 1.3 Contagem disparada por evento

- **Eventos:** endereço vazio ao separar, saldo zerado, saldo abaixo do mínimo, diferença na separação
  (falta), sobra em uma transferência e a pedido da supervisão.
- **Exceções:** já há uma contagem aberta no endereço → não duplica; o evento está desativado para esse
  armazém ou zona → não é criada; contagens avulsas (as que uma falta na separação cria) são penduradas no plano
  de eventos do dia para poderem ser registradas.
- **Configura:** quais eventos estão ativos por organização, armazém ou zona.

### 1.4 Contagem às cegas ou com a quantidade visível, e recontagem

- Às cegas: quem conta não vê o que o sistema diz (evita "contar para fechar").
- Com a quantidade visível: mais rápida para conferências; o resultado devolve o sistema e a diferença.
- **Recontagem:** se a diferença passa da tolerância (unidades ou valor), pede-se uma recontagem às cegas
  **por outra pessoa**. Se a recontagem continua com diferença, fica para decisão da supervisão.
- **Exceções:** quem contou primeiro tenta recontar → é recusado (configurável); item com lote
  contado sem lote → é recusado; aparece um lote que o sistema não conhecia → é registrado.

### 1.5 Acurácia do estoque (IRA)

- **IRA por linhas:** linhas exatas (dentro da tolerância %) dividido pelas linhas contadas.
- **Acurácia em unidades e em valor:** 1 − Σ|diferença| / Σ sistema.
- Por armazém, zona ou pessoa que contou, no período escolhido. Só conta o resultado final de cada
  contagem (a primeira tentativa que pediu recontagem não é contada duas vezes).

### 1.6 Aprovação de diferenças e ajustes por quantidade e valor

- **Nível 1:** se a diferença passa do limite em unidades ou em valor (custo unitário × unidades),
  outra pessoa com permissão do comando aprova.
- **Nível 2:** acima de um segundo limite, quem aprova precisa também da permissão
  `approval.high_value` (por exemplo, a gerência). Se alguém sem essa permissão aprovar, nada é executado e a
  solicitação continua pendente.
- **Rejeitar:** a diferença é descartada (o sistema fica igual) com nota, opcionalmente com recontagem.
- **Configura (multinível):** custo unitário (item, classe, depositante), limites em unidades e valor dos
  dois níveis (organização, armazém, classe, item).

### 1.7 Ajustes de estoque e sua reversão

- **Catálogo de motivos** por organização ou por armazém (o do armazém substitui): cada motivo diz sua
  categoria (perda, avaria, achado, erro humano, diferença de contagem, operacional), se só soma, só
  subtrai ou ambos, e se sempre exige aprovação.
- **Exceções:** motivo de saída usado para somar → é recusado; motivo fora do catálogo quando o
  armazém o exige → é recusado; texto livre sem categoria → pede-se a categoria.
- **Reversão de um ajuste mal feito:** `movement.correct` reverte a movimentação original (e opcionalmente
  registra a correta). O relatório de ajustes marca o par e **não o conta na perda líquida**; assim, um
  erro de digitação não aparece como falta.

### 1.8 Status do estoque

- Status: disponível, quarentena, avariado, bloqueado, **em inspeção**.
- Mudança de status no lugar, com motivo, auditada. A volta a disponível é feita por **outra pessoa**,
  diferente de quem bloqueou (configurável).

### 1.9 Bloqueios

- Por lote, item (opcionalmente de um depositante), depositante ou endereço, em um armazém ou em todos.
- O que está bloqueado **não é alocado a pedidos nem usado como origem de ressuprimento**, inclusive o que chegar depois
  do bloqueio (a regra vive no banco: `wms.stock_on_hold`).
- **Exceções:** bloquear o que já estava alocado → avisa-se quanto e onde (não é desalocado automaticamente);
  bloqueio duplicado → é recusado; liberação por quem o colocou → é recusada (quatro olhos, também no banco).
- `lot.hold` / `lot.release` são bloqueios do tipo lote.

### 1.10 Transferências entre armazéns

- **Fluxo:** ordem de transferência → envio da origem para o endereço de **trânsito** da origem (um LPN por
  transferência, visível no estoque) → recebimento no destino contra a ordem → fechamento com as diferenças explicadas.
- **Exceções:**
  - Receber antes de enviar, ou enviar a mais contra a linha → é recusado.
  - Chega menos: ao fechar, explica-se como **perda em trânsito** (perda, com aprovação por valor) ou
    **volta à origem** (retorna a um endereço da origem).
  - Chega avariado → entra no destino com status avariado e fica registrado na linha.
  - Chega a mais → entra como achado no destino, fica registrado na linha e **pede-se contar o endereço de
    origem** (quase sempre é um erro de digitação lá).
  - Chega um item que não faz parte da transferência → é recusado, com a indicação de registrá-lo como achado.
  - Cancelar uma transferência já enviada → não; ela é fechada com explicação.
- **Quem:** a origem envia; o destino recebe pelo RF ("Receber transferência"); a supervisão fecha.

### 1.11 Alterações administrativas

- **Troca de depositante (3PL):** transfere estoque de um cliente para outro sem movê-lo; sempre com aprovação;
  exige que o item exista no catálogo do novo depositante; conserva lote e validade.
- **Atributos do lote:** corrige validade ou fabricação com antes/depois na auditoria; um item com
  controle de validade não pode ficar sem data; a fabricação não pode ser posterior à validade.
- **LPN:** reetiquetar (código novo, mesmo conteúdo), dividir (inclui paletizar estoque solto),
  unir (não se houver unidades alocadas).
- **Consolidação:** sugestões de endereços de armazenagem meio vazios com o mesmo item, lote e
  depositante, e tarefa de movimentação que se confirma no RF.

### 1.12 Ressuprimento dos endereços de separação

- **Mín./máx.** (já existia) com duas melhorias: se o endereço está vazio, a tarefa sai **urgente**; com
  **caixa completa**, a quantidade é arredondada para caixas.
- **Urgente sob demanda:** `replenish.urgent` para um endereço (por exemplo, quando fica vazio na separação); aumenta
  a prioridade do que já estava a caminho em vez de duplicar.
- **Exceções:** sem origem com saldo → é informado e emite-se o evento `replenish.no_source`; a origem
  não tinha o esperado ao confirmar (`replenish.short`) → move-se o que há, pede-se contagem da origem e
  busca-se outra origem; o que está bloqueado, o que está em contagem e o que está congelado nunca é origem.

## 2. Fontes públicas consultadas

Só para entender os processos; não foram copiados textos, telas nem código.

1. NetSuite, *Using inventory control software for cycle counting*: frequências ABC, contagens por evento
   (abaixo do limite, falta na separação) e fórmulas de IRA. https://www.netsuite.com/portal/resource/articles/inventory-management/using-inventory-control-software-for-cycle-counting.shtml
2. Infor WMS, *Using inventory holds*: bloqueios por endereço e seu efeito na alocação.
   https://docs.infor.com/wms/2026.x/en-us/wmsolh/xgr1612893982995.html
3. Infor, *Transfer exception receipts*: faltas, sobras e avarias ao receber uma transferência.
   https://docs.infor.com/sxe/2021.x/en-us/sxolh/fcx1503926159209.html
4. SAP Help, *Stock transfer between plants in two steps*: estoque em trânsito visível entre a saída e a entrada.
   https://help.sap.com/doc/0065bd534f22b44ce10000000a174cb4/2.6/en-US/c1d5bb53707db44ce10000000a174cb4.html
5. Microsoft Learn, *Perform quarantine management*: estoque bloqueado pela qualidade e sua liberação.
   https://learn.microsoft.com/en-us/training/modules/configure-work-quality-control-dyn365-supply-chain-mgmt/6-quarantine
6. Microsoft Learn, *Replenishment overview*: mín./máx., por demanda de onda, imediato e unidade de ressuprimento.
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/replenishment
7. AccountingTools, *Inventory count procedure*: preparação, congelamento de movimentações, equipes de contagem e conciliação.
   https://www.accountingtools.com/articles/inventory-count-procedure

## 3. Matriz de lacunas

Estado **antes**, contra a branch base (commit 4703d90), e **depois** deste bloco. Os testes estão em
`apps/server/test/inventario.test.ts` (salvo indicação). Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Inventário rotativo por endereço, zona, item, ABC | atende | atende | `count.plan_create`; counts.test |
| Contagem às cegas | atende | atende | counts.test |
| Contagem com a quantidade visível | parcial (só ao concluir) | atende (antes de contar e ao concluir) | `view.count_task`, teste "cantidad a la vista" |
| Recontagem quando passa da tolerância em unidades | atende | atende | counts.test |
| Recontagem por tolerância em valor | falta | atende | `count.recount_tolerance_value` |
| Recontagem por **outra pessoa** | falta | atende (configurável) | counts.test, teste "reconteo por la misma persona" |
| Programa ABC com frequências e calendário | falta | atende | `count.program_set`, `count.program_generate`, `view.count_calendar` |
| Gerar duas vezes no mesmo dia | — | não duplica | teste "programa" |
| Limite diário de endereços | falta | atende | teste "programa" |
| Inventário geral com a operação parada | falta | atende | `count.physical_start`, trigger `count_freeze` |
| Mover/ajustar em endereço congelado | falta (não existia congelar) | bloqueado no banco | teste "inventario físico" |
| Congelar com trabalho aberto | — | recusado, salvo confirmação | teste "inventario físico" |
| Fechar com endereços sem contar ou diferenças pendentes | falta | recusado / confirmação | `count.plan_close` |
| Cancelar uma contagem e descongelar | falta | atende | `count.plan_cancel` |
| Contagem por evento (vazio ao separar, saldo zerado, abaixo do mínimo) | falta | atende | `count.trigger`, `count.scan_triggers` |
| Contagem criada por falta na separação (sem plano) | **falha**: não era possível registrá-la (plano obrigatório) | atende | teste "conteo suelto" |
| Evento desativado pela configuração | — | atende | `count.event_triggers` |
| Aprovação de diferenças por quantidade | atende (total do plano) | atende (por linha ou total) | `count.apply_variances` com `resultIds` |
| Aprovação por valor | falta | atende | teste "valor del ajuste" |
| Aprovação nível 2 (`approval.high_value`) | falta | atende | testes de nível 2 em ajuste e contagem |
| Rejeitar diferença (com recontagem) | falta | atende | `count.reject_variances` |
| IRA por zona e pessoa, em unidades e valor | parcial (KPI global) | atende | `view.count_accuracy` |
| Catálogo de motivos por nível | falta (texto livre) | atende | `inventory.reason_set`, `view.adjust_reasons` |
| Motivo com sentido e aprovação obrigatória | falta | atende | teste "motivo" |
| Exigir catálogo por armazém | falta | atende | `inventory.require_reason_catalog` |
| Reversão de ajuste mal feito sem perda líquida | parcial (era revertido, o relatório o contava) | atende | `view.adjustments` (`netByCategory`) |
| Status "em inspeção" | falta | atende | migração 070, teste de status |
| Liberação de status bloqueado por outra pessoa | falta | atende (configurável) | teste de status |
| Bloqueio por lote | parcial (sem quatro olhos) | atende | `lot.hold` / `lot.release` |
| Bloqueio por item, depositante, endereço | falta | atende | `inventory.hold_place` |
| O que está bloqueado nunca é alocado (inclusive o que chega depois) | parcial (só lote) | atende | teste "retenido por artículo" |
| O que está bloqueado não é origem de ressuprimento | parcial (só lote) | atende | `replenish.ts` |
| Aviso de bloqueio sobre o que já está alocado | falta | atende | teste "retención por lote" |
| Transferência: ordem, envio, trânsito visível | falta | atende | `inventory.transfer_*`, teste "traspasos" |
| Transferência: falta (perda com aprovação / volta à origem) | falta | atende | teste "traspasos" |
| Transferência: avaria, sobra, item alheio | falta | atende | teste "traspasos" |
| Transferência: sobra pede contar a origem | falta | atende | teste "traspasos" |
| Troca de depositante com aprovação | falta | atende | `inventory.owner_change` |
| Correção de validade auditada | falta | atende | `inventory.lot_update` |
| Reetiquetar, dividir (paletizar), unir LPN | falta | atende | `inventory.lpn_*` |
| Consolidar endereços meio vazios | falta | atende | `view.consolidation`, `inventory.consolidation_task` |
| Ressuprimento mín./máx. | atende | atende | counts.test |
| Ressuprimento urgente (slot vazio / sob demanda) | falta | atende | `replenish.urgent`, prioridade 5 |
| Ressuprimento por caixa completa | falta | atende | `case_qty` |
| Ressuprimento sem origem | falta (silencioso) | atende (lista + evento) | `noSource`, `replenish.no_source` |
| Origem sem saldo ao confirmar | falta | atende | `replenish.short` |
| Tela de supervisão | falta | atende | `/control` (`Control.tsx`) |
| RF: contar / recontagem | atende / parcial | atende (mostra motivo, recontagem e sistema se não for às cegas) | `RfRunner.tsx` |
| RF: receber transferência | falta | atende | fluxo `transfer_receive` em `ui.ts` |
| RF: origem sem saldo no ressuprimento | falta | atende | botão em `RfRunner.tsx` |

## 4. Configuração nova (multinível)

| Configuração | Padrão | Níveis |
|---|---|---|
| `inventory.unit_cost` | 0 | org, depositante, classe, item |
| `inventory.adjust_approval_threshold_value` | 10.000 | org, armazém, classe, item |
| `inventory.high_approval_threshold_units` / `_value` | 500 / 100.000 | org, armazém, classe, item |
| `inventory.require_reason_catalog` | não | org, armazém |
| `inventory.release_requires_other_person` | sim | org, armazém |
| `count.recount_by_other_person` | sim | org, armazém, zona |
| `count.recount_tolerance_value` | 0 (desativado) | org, armazém, classe, item |
| `count.event_triggers` | todos menos manual | org, armazém, zona |
| `count.accuracy_tolerance_pct` | 0 | org, armazém, classe, item |

## 5. Pendente para outra rodada (com honestidade)

- **Disparo automático em tempo real:** as contagens por evento são criadas com `count.trigger` (que qualquer um pode
  chamar) ou com a varredura `count.scan_triggers`; falta agendá-la como tarefa periódica
  na fila e chamá-la a partir de `pick.confirm` ao esvaziar um endereço (outbound.ts é de outro bloco).
- **Ressuprimento urgente a partir da separação:** `replenish.urgent` existe, mas `pick.confirm` ainda não o chama
  automaticamente ao esvaziar o slot. Falta também o ressuprimento **por demanda de onda** com caixas completas (hoje a
  onda usa o que há; o mín./máx. não olha a demanda liberada).
- **Contagem de saldos com série, LPN ou status diferentes de disponível:** `count.submit` só compara o
  disponível sem série nem LPN. Um inventário geral não ajusta quarentena, avariado nem paletes com LPN.
- **Congelamento e alocação:** enquanto um inventário geral está aberto e o endereço já foi contado, a alocação
  poderia reservar ali (a reserva não é movimentação); a separação vai falhar até fechar. Convém excluir
  endereços de planos congelados em `allocateOrder`.
- **Bloqueios sobre o que já está alocado:** avisa-se, mas não há comando para desalocar em bloco.
- **Recontagem por outra pessoa na lista de tarefas:** é validada ao registrar; `view.my_tasks`
  (tasks.ts) ainda mostra a recontagem para quem contou primeiro.
- **Custo unitário:** vive como configuração multinível `inventory.unit_cost`. Se o catálogo de itens
  ganhar um campo de custo, convém lê-lo de lá primeiro.
- **Permissões:** a operação pode receber transferências e informar origem sem saldo; paletizar e dividir LPN
  ficaram para a supervisão. A permissão `approval.high_value` não está em nenhum perfil base, exceto admin
  (`*`); é preciso dá-la a quem couber.
- **Etiqueta do LPN reetiquetado:** a troca de código não imprime a etiqueta nova.
