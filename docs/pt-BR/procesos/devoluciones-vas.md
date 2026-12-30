<!-- fuente: docs/procesos/devoluciones-vas.md d00f342acdf8 -->
# Devoluções, serviços de valor agregado (VAS), kits e cobrança 3PL

[Español](../../procesos/devoluciones-vas.md) · [English](../../en/procesos/devoluciones-vas.md) · [简体中文](../../zh-CN/procesos/devoluciones-vas.md) · [日本語](../../ja/procesos/devoluciones-vas.md) · **Português** · [Deutsch](../../de/procesos/devoluciones-vas.md)

Bloco "vas" do almacen-abierto. Este documento descreve os processos como são
vividos no galpão, com as suas exceções, quem os executa e o que se configura;
depois, o que o sistema tinha antes deste trabalho, o que tem agora e o que falta.

Escrito do zero a partir da experiência de implantação e das fontes públicas
listadas no final. Não se copiou texto, telas nem código de nenhum fornecedor.

---

## 1. Catálogo de processos

### 1.1 Devolução de cliente (RMA)

Uma devolução tem três momentos que quase sempre acontecem em dias diferentes e
são feitos por pessoas diferentes: alguém **autoriza**, alguém **recebe** e
alguém **inspeciona e decide**. Um WMS que junta os três em um único registro
(como era antes) obriga quem abre a caixa a decidir o destino financeiro da
unidade, e não deixa rastro do que foi autorizado contra o que chegou.

| Passo | Perfil | O que acontece | Comando |
|---|---|---|---|
| Autorizar | Atendimento ao cliente ou supervisor | A RMA é criada com o pedido original, itens, quantidades, motivo e validade. Não se autoriza mais do que foi expedido (menos o já autorizado em outras RMA). Um número de série autorizado deve ter saído nesse pedido. | `rma.create` |
| Prorrogar | Supervisor | Se o cliente atrasar, a validade é prorrogada com motivo (fica na auditoria). | `rma.extend` |
| Receber | Operador de devoluções (RF) | Escaneia a mesa e a RMA, depois cada unidade: item, quantidade, lote, validade, número de série e como chegou (bom estado, aberto, avariado). Entra em quarentena até a inspeção. | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` |
| Inspecionar e decidir | Inspetor de qualidade (RF ou escritório) | Por unidade ou quantidade: voltar ao estoque disponível, recondicionar (cria serviço VAS), devolver ao fornecedor, destruir ou deixar em quarentena. | `rma.inspect` |
| Fechar | Automático ou supervisor | Fecha sozinha quando tudo o que foi autorizado chegou e foi inspecionado; manualmente se o cliente não mandou tudo. Não fecha com unidades sem inspeção. Emite `rma.closed` com o resultado por item. | `rma.close`, `rma.cancel` |
| Reembolso | Fora do WMS | Vendas ou o ERP reembolsa, repõe ou recusa com o evento `rma.closed`. O WMS não lida com dinheiro do cliente. | evento |

**Variantes**

- *Com inspeção* (farmácia, eletrônicos, 3PL): tudo entra em quarentena.
- *Sem inspeção* (loja de conveniência, roupas básicas): o que chega em bom
  estado volta direto ao disponível e o endereçamento é criado; o avariado,
  vencido ou com número de série desconhecido continua indo para inspeção,
  mesmo que a loja não inspecione.
- *Sem RMA* (transportadora que chega sem papéis): é recusada ou, se o armazém
  permitir, é criada uma RMA "às cegas" que não fecha sozinha e que um
  supervisor revisa.
- *Sem pedido original* (devoluções de balcão, consignação): só se a
  configuração permitir.

**Exceções do galpão e o que o sistema faz**

| Exceção | Comportamento | Teste |
|---|---|---|
| Chega sem RMA | É recusada com mensagem clara; com `returns.allow_without_rma` é criada uma RMA às cegas com a linha `SIN_RMA`. | `returns.test.ts` › sin RMA se rechaza… |
| Item que não está na RMA | É recusado: "separe-o e peça que corrijam a RMA". | › recibe lo autorizado… |
| Quantidade maior que a autorizada | É recusada, dizendo quantas faltam receber. | › recibe lo autorizado… |
| Autorizar mais do que foi expedido ou um item que não veio no pedido | É recusado ao criar a RMA. | › se autoriza contra el pedido original… |
| Pedido não expedido | A devolução não é autorizada. | › no autoriza devolver un pedido que no se ha embarcado |
| Fora do prazo de devolução | A RMA pede aprovação de outra pessoa (não é recusada: garantias e clientes-chave são decisões de negócio). | › fuera de plazo necesita la aprobación… |
| RMA vencida (a mercadoria chegou tarde) | O recebimento é recusado; um supervisor a prorroga com `rma.extend`. | › una RMA cerrada o vencida no recibe más |
| RMA fechada ou cancelada | O recebimento é recusado. | › una RMA cerrada o vencida… |
| Número de série que não saiu deste armazém, que saiu em outro pedido ou que já tinha voltado | É recusado ou, com `returns.unknown_serial_action = quarantine`, entra marcado e não pode voltar ao disponível. | › una serie que no salió de este almacén… |
| Lote vencido | Entra marcado `expired`; não pode voltar ao estoque; é mandado ao fornecedor ou para destruição. | › un lote vencido entra marcado… |
| Lote bloqueado (recall) | Entra marcado; não pode voltar ao estoque enquanto continuar bloqueado. | (regra em `rma.inspect`) |
| Unidade avariada | Entra como `damaged`; não volta ao estoque; é recondicionada, devolvida ou destruída. | › reacomodar regresa a disponible… una pieza dañada no |
| Embalagem aberta | Volta ou não ao estoque conforme `returns.restock_opened` (desativar em farmácia e alimentos). | (regra em `rma.inspect`) |
| Inspecionar mais do que o pendente | É recusado. | › reacomodar… Solo quedan 1 |
| Fechar com unidades sem inspeção | É recusado. | › no se cierra una RMA con piezas sin inspeccionar… |
| Cancelar uma RMA com mercadoria recebida | É recusado: ela é fechada, não cancelada. | › una RMA con mercancía recibida no se cancela |
| Erro de digitação no recebimento ou na inspeção | É corrigido com `movement.correct` (movimentação inversa, categoria erro humano). Nada é apagado. | (comando existente) |

### 1.2 Destruição (scrap)

Tirar estoque por destruição é uma perda contábil e, em farmácia e alimentos,
um ato regulado. Por isso: **sempre** aprovação de outra pessoa, **sempre**
evidência (método, testemunha e número do termo, foto ou certificado de quem
destrói), e nunca a partir do "disponível" (primeiro marca-se como avariado,
para que o livro explique por que saiu).

| Passo | Perfil | Comando |
|---|---|---|
| Destruir uma unidade devolvida | O inspetor pede, o supervisor aprova | `rma.inspect` com `disposition: destroy` |
| Destruir estoque avariado, em quarentena ou bloqueado de qualquer origem | O supervisor pede, outra pessoa aprova | `disposal.create` |
| Consultar | Auditoria | `view.disposals` |

Exceções testadas: sem evidência não é executada, mesmo que aprovada; quem pede
não aprova; a partir do disponível é recusada; o operador não tem a permissão; a
linha de evidência é imutável (`returns.test.ts` › destruir…).

### 1.3 Devolução ao fornecedor (RTV)

| Passo | Perfil | O que acontece | Comando |
|---|---|---|---|
| Criar | Compras ou supervisor | Fornecedor, número de autorização do fornecedor, motivo e linhas. Avisa (não bloqueia) se hoje não houver o suficiente em quarentena/avariado/bloqueado. | `rtv.create` |
| Separar | Operador | De endereços em quarentena, avariado ou bloqueado para a mesa de expedição. **Mantém o estado**: nunca vira disponível nem se mistura com o que é vendável. | `rtv.pick` |
| Corrigir separação | Supervisor | Devolve o que foi separado a um endereço com o mesmo estado. | `rtv.unpick` |
| Expedir | Expedição | Sai do armazém (movimentação `rtv`) e emite `rtv.shipped` para que compras reclame a nota de crédito. | `rtv.ship` |
| Cancelar | Supervisor | Se já foi separado, exige para onde devolvê-lo. | `rtv.cancel` |

Exceções testadas (`returns.test.ts` › devolución a proveedor): separar a
partir do disponível é recusado; expedir sem nada separado; expedição parcial
sem autorização; correção de separação; expedir de novo uma RTV já expedida;
cancelar pela metade devolve com o mesmo estado.

### 1.4 Kits: montagem e desmontagem

| Passo | Perfil | O que acontece | Comando |
|---|---|---|---|
| Lista de materiais | Engenharia de produto ou 3PL | Componentes e quantidade por kit. Cada mudança cria uma versão; as ordens já criadas seguem com a sua. Recusa que um kit contenha a si mesmo, componentes repetidos e ciclos. | `kit.bom_set` |
| Ordem de montagem ou desmontagem | Supervisor | Kit, quantidade e estação. Ao montar, verifica a disponibilidade (sem contar lotes bloqueados) e lista as faltas. | `kit.order_create` |
| Levar componentes | Operador (RF) | Do seu endereço para a estação; ali ficam **bloqueados** para que nenhum pedido os pegue. Recusa lotes bloqueados, componentes alheios e a mais. | `kit.stage` |
| Corrigir | Operador | Devolve componentes da estação ao disponível. | `kit.unstage` |
| Montar | Operador (RF) | Verifica primeiro que haja de tudo (não consome pela metade); depois, uma movimentação `kit_consume` por componente/lote e uma `kit_produce` do kit. | `kit.build` |
| Desmontar | Operador | Consome o kit e produz os componentes (pede o lote dos que o controlam). | `kit.unbuild` |
| Cancelar pela metade | Supervisor | O que foi montado fica; o que ficou na estação volta ao disponível. | `kit.order_cancel` |

Exceções testadas (`vas.test.ts` › armado de kits): falta ao criar (com
lista), lote bloqueado ao levar, componente alheio, a mais, falta na estação ao
montar (sem consumir nada), lote bloqueado depois de levado à estação,
cancelamento pela metade, ordem concluída não aceita mais, desmontagem sem lote.

### 1.5 VAS em pedidos

Etiquetar, reetiquetar, embrulhar para presente, montagem leve. Acontece
**entre a separação e a embalagem**. O risco típico é o pedido ser embalado e
sair sem o serviço que o cliente pagou.

| Passo | Perfil | Comando |
|---|---|---|
| Adicionar instrução a um pedido ou a uma linha | Atendimento ao cliente / supervisor | `vas.instruction_add` |
| Serviços que o cliente pede sempre | Configuração por depositante (`vas.order_defaults`) | `vas.apply_defaults` (e automático ao fechar a caixa) |
| Fazer o trabalho | Operador de VAS | `vas.task_start`, `vas.task_complete` |
| Cancelar (o cliente o removeu) | Supervisor | `vas.task_cancel` |
| Recondicionar devoluções | Operador de VAS; decide restock (apta) ou scrap (avariada) | `vas.task_complete` com `outcome` |

Exceções testadas (`vas.test.ts` › VAS en pedidos): VAS do que não foi separado
é recusado; a caixa não fecha com VAS pendente (diz qual e o seu andamento); os
VAS padrão do cliente são adicionados sozinhos e bloqueiam; cancelar exige
permissão de supervisor; não se adiciona VAS a um pedido embalado ou expedido;
um recondicionamento não é cancelado (é concluído com o seu resultado para que a
unidade não fique bloqueada).

### 1.6 Cobrança 3PL por evento

Além do que já existia (unidade recebida, endereçada, separada, pedido
expedido, caixa embalada, unidade-dia de armazenagem, unidade devolvida):

| Conceito | Como é contado |
|---|---|
| `receive_pallet` | Cada palete (LPN) recebido. |
| `receive_case` | Unidades recebidas ÷ fator da menor caixa do item (arredondando para cima). Se o item não tem caixa, não se aplica. |
| `pick_line` | Cada linha de pedido separada, de pedidos expedidos. |
| `vas_task` / `vas_unit` | Cada tarefa de VAS concluída / cada unidade processada. |
| `kit_unit` | Cada kit montado (a desmontagem não conta como montagem). |
| `rma_received` | Cada RMA com mercadoria recebida (manuseio de devolução). |
| `rtv_order` | Cada devolução ao fornecedor expedida. |
| `disposal_unit` | Cada unidade destruída. |

Tarifas por depositante e com vigência (`billing.rate_set`); a mesma atividade
nunca é cobrada duas vezes. Teste: `vas.test.ts` › cobro 3PL por evento.

---

## 2. Configuração (multinível)

| Configuração | Padrão | Níveis | Para quê |
|---|---|---|---|
| `returns.allow_without_rma` | não | org, armazém, depositante | Receber sem autorização como RMA às cegas. |
| `returns.require_original_order` | sim | org, armazém, depositante | Exigir pedido expedido na RMA. |
| `returns.window_days` | 30 (0 = sem limite) | org, armazém, depositante | Fora do prazo pede aprovação. |
| `returns.rma_valid_days` | 30 | org, armazém, depositante | Validade da RMA para a mercadoria chegar. |
| `returns.unknown_serial_action` | reject | org … item | Número de série alheio: recusar ou quarentena marcada. |
| `returns.inspection_required` | sim | org … item | Loja que não inspeciona. |
| `returns.restock_opened` | sim | org … item | Farmácia/alimentos: não voltar abertos ao estoque. |
| `kit.allow_create_with_shortage` | não | org, armazém, depositante | Criar ordens de montagem com faltas (avisa). |
| `vas.order_defaults` | vazio | org, armazém, depositante | VAS que o cliente pede em todos os seus pedidos. |

Permissões novas: a supervisão tem `rma.*`, `rtv.*`, `kit.*`, `vas.*`,
`disposal.*`; a operação tem receber e inspecionar devoluções, separar RTV,
levar/devolver componentes, montar e desmontar, e trabalhar tarefas VAS. A
destruição, criar RMA/RTV/ordens e cancelar são da supervisão.

## 3. Fontes públicas consultadas

1. Microsoft Learn, processo de devoluções de cliente (autorização, motivos, disposição, chegada, quarentena): https://learn.microsoft.com/en-us/training/modules/configure-manage-order-cash-dyn365-supply-chain-mgmt/7-customer-returns
2. Infios, glossário de processamento de devoluções em WMS: https://www.infios.com/en/knowledge-center/glossary/wms-returns-processing
3. Infios, glossário de serviços de valor agregado: https://www.infios.com/en/knowledge-center/glossary/wms-value-added-services
4. Red Stag Fulfillment, processo de devolução ao fornecedor (RTV): https://redstagfulfillment.com/return-to-vendor/
5. Oracle WMS Cloud, configuração do processo de kitting (estação de montagem, ordens de trabalho): https://docs.oracle.com/en/cloud/saas/warehouse-management/25d/owmol/configure-kitting-process.html
6. Racklify, conceitos de cobrança 3PL (recebimento por palete/caixa, separação por linha, kitting, armazenagem): https://racklify.com/encyclopedia/what-is-3pl-pricing-fee-types-how-theyre-calculated-and-common-line-items/

Foram usadas só para comparar o catálogo de processos e exceções; o design, os
nomes e o texto são próprios.

## 4. Matriz de lacunas

Estado "antes" contra a branch base (`4703d90`); "depois" contra esta branch.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Autorização de devolução (RMA) | Falta | Cumpre | `rma.create`; teste "se autoriza contra el pedido original" |
| Validar contra o pedido original e a quantidade expedida | Falta (o número do pedido era opcional e não era validado) | Cumpre | idem |
| Devolução fora do prazo | Falta | Cumpre (aprovação) | teste "fuera de plazo…" |
| Recebimento contra RMA | Parcial (`return.receive` sem RMA, uma linha por comando) | Cumpre | `rma.receive_open/line/close`; fluxo RF "Receber devolução" |
| Devolução sem RMA (permitir/recusar) | Falta (sempre era aceita) | Cumpre | teste "sin RMA se rechaza…" |
| Item ou quantidade que não corresponde | Falta | Cumpre | teste "recibe lo autorizado…" |
| Número de série que não saiu deste armazém | Falta | Cumpre (recusa ou quarentena) | teste "una serie que no salió…" |
| Lote vencido | Falta | Cumpre | teste "un lote vencido…" |
| Unidade avariada | Parcial (estado avariado) | Cumpre (não volta ao estoque) | teste "reacomodar… una pieza dañada no" |
| RMA fechada / vencida | Falta | Cumpre | teste "una RMA cerrada o vencida…" |
| Inspeção com disposição por unidade | Falta (decidia-se ao receber) | Cumpre | `rma.inspect`; tela Devoluções; fluxo RF "Inspecionar devolução" |
| Voltar ao estoque | Parcial | Cumpre | teste "reacomodar regresa a disponible…" |
| Recondicionar (gera VAS) | Falta | Cumpre | teste "reacondicionar retiene la pieza…" |
| Destruir com aprovação e evidência | Falta | Cumpre | `disposal.create`, `rma.inspect`; testes de destruição |
| Quarentena | Parcial | Cumpre | `rma.inspect` |
| Evento de resultado para reembolso | Parcial (`return.received` por unidade) | Cumpre (`rma.closed` por item e disposição) | teste "un lote vencido…" e "no se cierra una RMA…" |
| Devolução ao fornecedor (RTV) | Falta | Cumpre | `rtv.*`; testes RTV |
| Separação RTV sem misturar com o disponível | Falta | Cumpre | teste "surte desde retenido o dañado…" |
| Correção de separação RTV / cancelamento pela metade | Falta | Cumpre | testes RTV |
| Lista de materiais com versões | Falta | Cumpre | `kit.bom_set`; teste "lista de materiales" |
| Ordem de montagem com faltas | Falta | Cumpre | teste "lista los componentes faltantes…" |
| Consumo e produção imutáveis | Falta | Cumpre | teste "arma: consume componentes…" |
| Componente em lote bloqueado | Falta | Cumpre | testes "lleva componentes…" e "un lote que se retiene después…" |
| Cancelar pela metade devolvendo componentes | Falta | Cumpre | teste "cancelar a medias…" |
| Desmontagem (dekit) | Falta | Cumpre | teste "desarma un kit…" |
| Instruções de VAS em pedidos | Falta | Cumpre | `vas.instruction_add`; tela Serviços VAS |
| VAS bloqueia a embalagem | Falta | Cumpre com o gancho conectado (ver §5) | teste "bloquea el cierre de la caja…" |
| VAS padrão do cliente | Falta | Cumpre | teste "el VAS que el cliente pide siempre…" |
| Cobrança por palete, caixa, linha, VAS, kit, RMA, RTV, destruição | Falta | Cumpre | teste "cobra tarimas y cajas recibidas…" |
| Cobrança por unidade devolvida, armazenagem | Cumpre | Cumpre | (existente) |
| Telas de supervisor | Falta | Cumpre | `/devoluciones`, `/trabajo-vas` (adicionadas a `pantallas.spec.ts`) |
| Fluxos RF | Falta | Cumpre | `return_receive`, `return_inspect`, `kit_stage`, `kit_build`; teste "cada paso de los flujos nuevos existe…" |

## 5. Pendente para outra rodada (dito com honestidade)

1. **Conectar o bloqueio de embalagem em `pack.close`.** `outbound.ts` é de
   outro bloco. Hoje o bloqueio funciona registrando `vasPackCloseGuard` como
   camada (os testes fazem isso). Para deixá-lo fixo: no início do handler de
   `pack.close`, `await assertVasDoneForContainer(ctx, i.containerId)`, ou em
   `modules/index.ts`, depois de registrar `vas`, `r.extend('pack.close', vasPackCloseGuard)`.
   Usar só uma das duas.
2. **Os VAS padrão são aplicados tarde.** São adicionados com
   `vas.apply_defaults` ou ao tentar fechar a caixa. O ideal é ao criar o pedido
   ou ao liberar a onda (gancho em `order.create`/`wave.release`, de outro
   bloco).
3. **As tarefas VAS ficam na sua própria tabela** (`wms.vas_task`), não na fila
   geral `wms.task`. Funciona e bloqueia, mas elas não aparecem em "Tarefas" nem
   no indicador de produtividade por pessoa. Unificar exige ampliar `task.kind`
   e `view.tasks` (de outro bloco).
4. **Kits:** os componentes não são reservados ao criar a ordem (só se verifica
   a disponibilidade); não são geradas tarefas de separação para a estação (eles
   são levados com `kit.stage`); duas ordens na mesma estação compartilham o
   saldo bloqueado de um componente; kits controlados por número de série não
   são suportados; o lote e a validade do kit são informados manualmente (o
   correto seria herdar a validade mais próxima dos seus componentes); não há
   genealogia de lotes componente→kit.
5. **Devoluções:** não há catálogo de motivos (texto livre), nem classificação
   A/B/C, nem disposição "devolver ao cliente" (garantia recusada), nem geração
   de pedido de reposição (fica para o ERP com o evento). A destruição não pode
   ser pedida pelo RF (precisa de evidência). Uma RTV não é montada sozinha com
   o que foi inspecionado como "rtv"; é criada com `rtv.create`. O comando
   anterior `return.receive` continua existindo (é de outro bloco): conviria
   substituí-lo pelo fluxo de RMA ou deixá-lo só como "devolução rápida".
6. **Cobrança:** `receive_case` é uma aproximação (não se guarda com qual
   embalagem se escaneou); não há mínimos mensais, tarifas por tipo de VAS nem
   cobranças manuais.
7. **E2E:** o Playwright não foi executado localmente (usa porta e banco fixos
   que os outros blocos que rodam ao mesmo tempo compartilham); as rotas novas
   já estão em `pantallas.spec.ts`.
