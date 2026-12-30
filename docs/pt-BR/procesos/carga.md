<!-- fuente: docs/procesos/carga.md f3d0c08f64ef -->
# Carregamento do caminhão e expedição

[Español](../../procesos/carga.md) · [English](../../en/procesos/carga.md) · [简体中文](../../zh-CN/procesos/carga.md) · [日本語](../../ja/procesos/carga.md) · **Português** · [Deutsch](../../de/procesos/carga.md)

Bloco: planejamento da carga (load building), carregamento físico por leitura, fechamento com lacre, saída, documentos e aviso de expedição.

Este documento foi escrito a partir da experiência de implantação de WMS no galpão: o que as pessoas fazem na doca, o que dá errado e o que o sistema tem que dizer quando isso acontece. As fontes públicas do final foram usadas só para comparar o processo; nenhum texto, tela ou código vem de um fornecedor.

## 1. Onde fica no sistema

- Módulo `apps/server/src/modules/loads.ts` (comandos `load.*` e consultas `view.loads`, `view.load`, `view.load_documents`).
- Documentos para impressão em `apps/server/src/modules/load-documents.ts`.
- 856 da carga completa em `apps/server/src/integrations/x12-load.ts`, conectado às assinaturas X12 856 existentes.
- Migração `050_loads.sql`: tabelas `load`, `load_stop`, `load_order`, `load_container`.
- Tela `apps/web/src/pages/Cargas.tsx` (menu Operação → Cargas) e fluxo RF "Carregar caminhão" em `ui.ts`.
- Testes: `apps/server/test/loads.test.ts`.

Decisão de design importante: **carregar não movimenta estoque**. O que foi embalado continua no seu endereço de preparação até que `load.ship` chame `shipment.ship`, que é quem baixa o estoque. Assim, cancelar ou reabrir uma carga não deixa movimentações a reverter e o livro continua batendo.

Segunda decisão: **um pedido viaja completo em uma única carga e em uma única parada**. A atribuição é por pedido (mesmo que seja pedida escaneando uma das suas caixas) porque `shipment.ship` expede tudo o que foi separado do pedido; dividir um pedido entre dois caminhões deixaria o estoque errado. Ver pendências.

## 2. Catálogo de processos

### 2.1 Planejamento da carga (load building)

Quem: planejador de transporte ou supervisor de expedição.

O que se informa:
- Número da carga (automático `CAR-000001` ou o do sistema de transporte).
- Transportadora, motorista.
- Tipo de veículo: baú seco, baú refrigerado, plataforma ou utilitário, com a sua capacidade de peso (kg), volume (m³) e posições de palete. Se um limite não for informado, ele não é verificado.
- Número da carreta e placa como texto. Fica um campo `trailer_id` livre para vincular depois ao controle de pátio.
- Doca (endereço de expedição ou de preparação).
- Janela de saída (a partir de / no máximo até).
- Paradas com a sua sequência de entrega (1 é entregue primeiro). É possível adicionar paradas e mudar a ordem.

Variantes:
- Rota de entrega com várias paradas (loja de conveniência, farmácia, autopeças).
- Carga completa para um único destino (centro de distribuição de um cliente, 3PL).
- Utilitário de última milha sem lacre (o lacre se torna opcional por configuração).
- Planejar antes de separar: pedidos abertos são atribuídos e o peso é estimado com o peso dos itens; quando são embalados, conta o peso real das caixas.

Atribuição: pedidos a uma parada, por número ou escaneando um dos seus contêineres. Ao atribuir, peso, volume e posições são recalculados e comparados com o veículo.

Configurável (multinível, `setting.set`):
- `load.capacity_rule`: `block` (padrão) ou `warn` quando a capacidade do veículo é excedida.
- `load.allow_partial_orders`: se é possível carregar um pedido separado pela metade (por armazém ou por depositante).

Exceções de planejamento:
| Exceção | O que o sistema faz |
|---|---|
| Janela de saída invertida | Recusa: "A janela de saída termina antes de começar." |
| Doca que não é de expedição | Recusa. |
| Parada com sequência repetida | Recusa. |
| Pedido já nesta carga ou em outra | Recusa e diz em qual carga e parada ele está. |
| Pedido cancelado ou já expedido | Recusa. |
| Pedido com o mesmo número em dois depositantes (3PL) | Pede para atribuí-lo escaneando uma caixa. |
| Excede peso, volume ou posições | Bloqueia ou avisa conforme `load.capacity_rule`, com o dado exato ("pesa 20 kg e o baú seco aguenta 15 kg"). |
| Mudança de rota (ordem das paradas) | `load.stop_resequence` com motivo; só se não houver nada em cima do caminhão. |
| Remover um pedido | `load.unassign` com motivo; se tiver caixas carregadas, primeiro é preciso descarregá-las. |

### 2.2 Carregamento físico (leitura)

Quem: operador de empilhadeira ou carregador com o coletor; o supervisor trata as exceções.

Fluxo RF "Carregar caminhão": escaneia a carga, escaneia a doca e depois cada caixa ou palete que vai carregando. A lista de carregamento impressa diz em que ordem carregar e onde está cada contêiner.

Regra de ouro: a última entrega vai no fundo do caminhão (é carregada primeiro); a primeira entrega fica junto às portas.

Exceções do galpão:
| Exceção | O que o sistema faz |
|---|---|
| Doca errada ao iniciar | Recusa e diz em qual doca está a carga. |
| Doca diferente ao escanear | Recusa. |
| Contêiner de outra carga | Recusa: "é da carga X (parada N): não o coloque neste caminhão." |
| Contêiner em cima de outro caminhão | Recusa e informa a carga. |
| Contêiner sem carga atribuída | Recusa e pede que o supervisor atribua o seu pedido. |
| Contêiner que não existe | Recusa. |
| Caixa aberta, pedido sem embalagem completa, pedido separado pela metade ou cancelado | Recusa com o motivo concreto. Pela metade só é permitido com `load.allow_partial_orders`. |
| Leitura duplicada | Recusa e diz a que horas e quem o carregou. |
| Sequência invertida | Conforme `load.stop_sequence_rule`: `off`, `warn` (padrão; o aviso fica salvo na leitura) ou `block`. |
| Algo foi carregado por engano | `load.unload_container` com motivo (descarga parcial); ficam registrados quem, quando e por quê. Com `removeOrder` também tira o pedido da carga. |
| O caminhão muda de doca | `load.change_dock` com motivo; o que já foi carregado continua em cima. |
| O veículo muda no meio do carregamento (quebra) | `load.change_vehicle` com motivo; verifica a capacidade contra o veículo novo e deixa tudo o que estava em cima para ser escaneado de novo ao passá-lo. |

Cada recusa fica no log de falhas (`command_failure`) com quem tentou.

### 2.3 Fechamento com lacre

Quem: supervisor de expedição (verifica e coloca o lacre com uma testemunha).

- `load.close` verifica que todos os contêineres dos pedidos atribuídos estejam em cima e que cada pedido esteja pronto.
- O lacre é obrigatório conforme `load.require_seal`, deve atender a `load.seal_pattern` (expressão regular, por padrão `^[A-Z0-9-]{4,20}$`), é salvo em maiúsculas com quem e quando, e não pode se repetir em outra carga nem reaproveitar um rompido.
- Ao fechar, emite `load.closed` com o detalhe por parada.

Exceções de fechamento:
| Exceção | O que o sistema faz |
|---|---|
| Nada em cima | Recusa. |
| Faltam contêineres ou um pedido não está pronto | Recusa e lista o que falta. |
| Fechamento parcial combinado | Com `partialReason`, pede aprovação de outra pessoa; quando aprovado, tira da carga os pedidos que não subiram. |
| Pedido com umas caixas em cima e outras embaixo em fechamento parcial | Recusa (um pedido dividido não é expedido). |
| Pedido cancelado depois de atribuído, sem nada em cima | É removido sozinho ao fechar. |
| Lacre não informado, com formato inválido, repetido ou rompido antes | Recusa com o motivo. |
| Peso real excede o veículo | Bloqueia ou avisa conforme `load.capacity_rule`. |

### 2.4 Reabertura, cancelamento e saída

- `load.reopen`: só cargas fechadas que ainda não saíram; motivo e aprovação de outra pessoa. O lacre fica como rompido no histórico (`voided_seals`).
- `load.cancel`: com motivo; se já havia algo em cima ou ela estava fechada, pede aprovação. Libera os pedidos para outra carga e devolve a lista de contêineres a descarregar e devolver à preparação (o estoque nunca se movimentou).
- `load.ship`: só cargas fechadas. Verifica que nada tenha mudado desde o fechamento (por exemplo, uma caixa nova para um pedido da carga) e chama `shipment.ship` com `ctx.call` uma vez por parada e depositante (cada cliente 3PL recebe a sua expedição, o seu aviso e a sua cobrança). Salva os números de expedição por parada, marca tudo como expedido, calcula os minutos de atraso contra a janela e emite `load.shipped`.

### 2.5 Documentos

`view.load_documents` devolve HTML para imprimir (ou salvar como PDF pelo navegador) e texto simples:
- Manifesto de carga: cabeçalho (veículo, carreta, placa, motorista, doca, janela, lacre e quem lacrou), contêineres por parada com conteúdo, unidades, peso e se já subiu; totais e assinaturas em branco.
- Carta porte / bill of lading: remetente, destinatário e endereço por parada, pedidos, volumes, unidades, peso, descrição, assinaturas do remetente, da transportadora e do destinatário. Leva a observação de que não é comprovante fiscal.
- Lista de carregamento para o operador de empilhadeira: em ordem inversa de paradas, com o endereço de preparação de cada contêiner e uma casa para marcar.

Todo dado é escapado antes de ser colocado no HTML; a prévia na tela é exibida em um iframe sem scripts.

### 2.6 Eventos e EDI

- `load.planned`, `load.container_unloaded`, `load.closed`, `load.reopened`, `load.shipped`, `load.cancelled`.
- `load.closed` e `load.shipped` trazem o detalhe por parada: pedidos, número de expedição, contêineres com peso e itens com lote.
- Uma assinatura X12 856 que receba esses eventos envia um 856 da carga completa (hierarquia expedição → pedido → contêiner → item, com TD1 de volumes e peso, TD5 da transportadora, TD3 com carreta e lacre). Os eventos `order.shipped` de cada pedido continuam saindo como antes (945 ou 856 por pedido).

### 2.7 Permissões

- Supervisão: `load.*`.
- Operação do galpão: `load.start`, `load.scan`, `load.unload_container` (sempre com motivo) e as consultas de cargas e documentos.
- A migração 050 adiciona essas permissões aos perfis base das organizações que já existiam.

## 3. Matriz de lacunas

Estado antes: contra a branch base (`4703d90`). Estado depois: esta branch.

| Processo ou exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Criar carga com transportadora, veículo, capacidade, carreta/placa, doca, janela e paradas | falta | cumpre | `load.create`; teste "crea la carga con paradas…" |
| Carreta vinculável ao pátio | falta | parcial | Texto + `trailer_id` sem chave; o vínculo é feito pelo bloco de pátio |
| Adicionar e reordenar paradas | falta | cumpre | `load.stop_add`, `load.stop_resequence`; testes de planejamento |
| Atribuir pedidos por número ou por contêiner | falta | cumpre | `load.assign`; teste "asigna pedidos por número o por contenedor…" |
| Planejar antes de separar (peso estimado) | falta | cumpre | Mesmo teste (PL-3) |
| Pedido em duas cargas | falta | cumpre | Índice único + mensagem; mesmo teste |
| Capacidade de peso, volume e posições (aviso ou bloqueio) | falta | cumpre | `load.capacity_rule`; teste "valida la capacidad…" |
| Remover pedido com motivo | falta | cumpre | `load.unassign`; teste de atribuição |
| Pedido cancelado ao atribuir | falta | cumpre | Teste "no asigna pedidos cancelados…" |
| Leitura do carregamento físico com progresso | falta | cumpre | `load.start`, `load.scan`; teste "carga en orden inverso…" |
| Doca errada | falta | cumpre | Mesmo teste e "cambia andén y unidad…" |
| Contêiner de outra carga / sem atribuição / inexistente | falta | cumpre | Teste "rechaza contenedores de otra carga…" |
| Contêiner não pronto (aberto, sem embalar, pela metade) | falta | cumpre | Mesmo teste |
| Duplicado | falta | cumpre | Teste "carga en orden inverso…" |
| Sequência de paradas invertida (aviso ou bloqueio) | falta | cumpre | `load.stop_sequence_rule`; mesmo teste |
| Descarga parcial auditada | falta | cumpre | `load.unload_container`; mesmo teste (auditoria e linha com motivo) |
| Faltam contêineres ao fechar | falta | cumpre | Teste "no deja cerrar con faltantes…" |
| Fechamento parcial com motivo e aprovação de outra pessoa | falta | cumpre | Mesmo teste (pendente de aprovação, autoaprovação recusada) |
| Pedido dividido em fechamento parcial | falta | cumpre (bloqueia) | Mesmo teste |
| Mudança de doca no meio do carregamento | falta | cumpre | `load.change_dock`; teste "cambia andén y unidad…" |
| Mudança de veículo no meio do carregamento | falta | cumpre | `load.change_vehicle`; mesmo teste |
| Lacre obrigatório, formato, quem e quando | falta | cumpre | `load.close`; teste "carga en orden inverso…" |
| Lacre repetido ou reaproveitado | falta | cumpre | Testes de fechamento e de reabertura |
| Reabrir carga fechada com motivo e aprovação | falta | cumpre | `load.reopen`; teste "reabre una carga cerrada…" |
| Cancelar carga e liberar contêineres | falta | cumpre | `load.cancel`; teste "cancela una carga…" |
| Pedido cancelado depois de atribuído | falta | cumpre | Teste "un pedido cancelado sin nada arriba…" |
| Expedição chamando `shipment.ship` por parada e depositante | parcial (só expedição por pedidos, sem carga) | cumpre | `load.ship`; teste "carga en orden inverso…" (o livro bate) |
| Mudanças depois do fechamento detectadas ao expedir | falta | cumpre | `load.ship` verifica de novo; teste "al embarcar detecta lo que cambió…" |
| Atraso contra a janela de saída | falta | parcial | `lateMinutes` no resultado e no evento; não há alerta |
| Manifesto, carta porte / BOL, lista de carregamento em ordem inversa | falta | cumpre | `view.load_documents`; teste "genera manifiesto…" (inclui escape de HTML) |
| Evento de carga fechada e expedida com detalhe por parada | falta | cumpre | `load.closed`, `load.shipped`; testes |
| EDI 856 da carga | parcial (856 por pedido) | cumpre | `build856Load`; teste com o evento real |
| Tela de cargas | falta | cumpre | `Cargas.tsx`, rota `/cargas`, em `pantallas.spec.ts` |
| Fluxo RF Carregar caminhão | falta | cumpre | `ui.ts`; teste "el operador escanea…" |
| Permissões por perfil | falta | cumpre | Mesmo teste (operador não cria, não fecha, não expede) |
| Escopo por armazém nas consultas | falta | cumpre | Mesmo teste (usuário de outro armazém) |

## 4. Pendente para outra rodada (honesto)

1. **Pedido dividido entre caminhões.** `shipment.ship` expede tudo o que foi separado do pedido; por isso um pedido não pode ser dividido entre cargas nem expedir só as caixas que subiram. Falta uma expedição por contêiner em `outbound.ts` (dono: bloco de separação).
2. **Volume e posições reais.** Hoje são estimativas que quem planeja informa. Falta que a embalagem registre o tipo de contêiner (caixa ou palete) e as medidas ao fechar a caixa (bloco de separação/embalagem); com isso a capacidade seria calculada sozinha.
3. **Lacre por parada** (vários lacres em um caminhão com entregas que são abertas na rota) e registro do estoque de lacres (log de lacres entregues, usados e rompidos).
4. **Pátio:** vincular `trailer_id` à tabela de carretas, chegada e saída pela portaria, e relacionar a carga ao seu agendamento de doca (`dock_appointment`). Isso é feito pelo bloco de pátio; aqui fica o campo.
5. **Veículo refrigerado:** informar a temperatura de pré-resfriamento do baú antes de carregar e bloquear se não estiver na faixa.
6. **Distribuição de peso por eixo e mapa de carga** (frente, centro, portas). Hoje só a ordem por parada é controlada.
7. **Balança e evidência:** peso de balança na saída, fotos do veículo lacrado.
8. **Carta Porte fiscal (CFDI, o documento fiscal eletrônico mexicano, com complemento):** não é emitida nem certificada; o documento é de expedição. A integração com faturamento ou com um PAC (provedor autorizado que certifica o CFDI) fica de fora.
9. **Alerta de carga atrasada** contra a janela de saída (hoje só é informado ao expedir).
10. **Entrega do 856 de carga de ponta a ponta:** o documento é testado montando-o com o evento real; a entrega por webhook usa o mesmo caminho que o bloco de integrações já testa, mas não há teste específico.
11. **Leitura sem conexão:** o coletor enfileira `load.scan` se não houver rede (comportamento geral do motor RF). Se, ao sincronizar, a leitura for recusada, o aviso chega tarde; para o carregamento, conviria exigir conexão.
12. **Testes de telas (Playwright)** não foram executados nesta máquina (não há navegadores instalados e a porta é compartilhada); a rota `/cargas` ficou adicionada à lista para que a integração os execute.

## 5. Fontes públicas consultadas

1. Supply Chain 24/7, "Plan trailer loading before warehouse picking" (carregamento por paradas em ordem inversa, preparação por parada, verificar faltas antes de meio caminhão): https://www.supplychain247.com/article/plan-trailer-loading-before-warehouse-picking/loading_dock
2. Guia de procedimentos de lacres CTPAT (quem coloca o lacre, testemunha, registro no bill of lading, verificação "ver, verificar, girar, puxar", lacres rompidos e controle do estoque de lacres): https://www.cummins.com/sites/default/files/2024-07/CTPAT-Job-Aid-Seal-Security-Procedures-October-2021.pdf
3. Agência de Serviços de Fronteira do Canadá, uso de lacres de carga (ISO 17712, registro no manifesto, divergências e log de lacres): https://cbsa-asfc.gc.ca/services/security-securite/business-affaires/ttp-pndc/pip-pep/seals-scelles-eng.html
4. NMFTA, "Everything you need to know about a bill of lading" (campos e funções do BOL): https://nmfta.org/everything-you-need-to-know-about-a-bill-of-lading/
5. Guia público de RF de um WMS comercial, capítulo de expedição (abrir carreta, carregar, descarregar, fechar com advertências de contêineres faltantes, lacre por destino): https://docs.oracle.com/cd/E12456_01/rwms/pdf/141/html/rf_ug/ch9_shipping.htm
6. BBVA México, "Carta Porte 3.1: qué es, quién debe emitirla y cómo cumplir" (complemento do CFDI, dados da mercadoria, veículo, placa e motorista): https://www.bbva.com/es/mx/empresas/carta-porte-3-1-que-es-quien-debe-emitirla-y-como-cumplir-con-sus-requisitos/
7. NOM-012-SCT-2-2017 (norma oficial mexicana), pesos e dimensões máximos do transporte rodoviário (por que a capacidade do veículo deve bloquear por padrão): https://platiica.economia.gob.mx/normalizacion/nom-012-sct-2-2017/
