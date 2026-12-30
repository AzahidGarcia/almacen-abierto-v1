<!-- fuente: docs/procesos/ubicaciones.md 9ae424c3f0fd -->
# Endereços e itens: pesquisa, lacunas e estado

[Español](../../procesos/ubicaciones.md) · [English](../../en/procesos/ubicaciones.md) · [简体中文](../../zh-CN/procesos/ubicaciones.md) · [日本語](../../ja/procesos/ubicaciones.md) · **Português** · [Deutsch](../../de/procesos/ubicaciones.md)

Bloco: configuração de endereços (o "mapa" físico do armazém) e do cadastro mestre de itens, mais as regras que decidem o que pode ir para onde. É a base de todos os outros processos: se um endereço não sabe quanto aguenta, em que temperatura está ou se está bloqueado, receber, endereçar, separar e contar funcionam às cegas e o sistema só funciona no caminho feliz.

Branch: `bloque-ubicaciones`. Testes do bloco: `apps/server/test/ubicaciones.test.ts` (26 testes). Regras centralizadas em `apps/server/src/core/location-rules.ts`, chamadas por `applyMovement` (`core/inventory.ts`) e pelo sugeridor de endereçamento (`core/putaway.ts`).

---

## 1. Catálogo de processos

### 1.1 Modelagem do armazém (hierarquia)

**O que é.** Descrever o prédio como uma árvore: armazém > zona > corredor > porta-paletes ou vão > nível > posição. O código do endereço é o "endereço postal" que se imprime na etiqueta e se escaneia no galpão, e deve poder ser lido sem o sistema (A-12-03-02: corredor A, vão 12, nível 3, posição 2).

**Quem.** O implantador ou o administrador do sistema no início; o gerente do armazém quando um galpão é reorganizado ou porta-paletes são acrescentados.

**Variantes que se veem no galpão.**
- Numeração com zeros (A-01-02) ou sem eles; níveis com número ou com letra (A-01-C-02).
- Corredores com lado par e ímpar (esquerda par, direita ímpar) para que o percurso seja em zigue-zague dentro do corredor.
- Percurso em serpentina: um corredor é percorrido na ida e o seguinte na volta, para não voltar à cabeceira em cada corredor.
- Sequência de separação diferente da de endereçamento (por exemplo, endereçar de trás para a frente e separar da frente para trás).
- Deixar lacunas na numeração (corredor 10, 20, 30) para crescer sem renumerar.
- Endereços avulsos que não seguem o padrão: docas, preparação, quarentena, devoluções, virtuais (em trânsito, perda a investigar).

**O que se configura.** Máscara do código e seu preenchimento, faixas por segmento, sentido do percurso, sequência inicial (para continuar um galpão), uso (armazenagem, separação, recebimento, preparação, expedição, devoluções, quarentena, virtual) e tipo físico.

**Exceções.**
- A máscara produz códigos repetidos (falta uma marca): é recusada antes de criar qualquer coisa.
- Gerar sobre endereços que já existem: são ignorados e informa-se quantos.
- Geração enorme por engano (um zero a mais): teto por operação e prévia com o total.
- Renumerar um galpão com estoque: não se apaga nem se troca o código de um endereço com saldo; ele é arquivado vazio e o novo é criado (pendente: comando de "renomear" com movimentação de todo o conteúdo).

### 1.2 Tipos de endereço e atributos físicos

**O que é.** Cada endereço tem uma forma física (palete simples, dupla profundidade, caixa, estante, piso ou granel, flow rack, preparação, doca, quarentena, devoluções, virtual) e medidas úteis (altura, largura, profundidade). Delas saem suas capacidades: unidades, peso, volume e "quantos paletes cabem".

**Quem.** Engenharia de armazém ou implantador; a supervisão, quando corrige um endereço cadastrado errado.

**Exceções.**
- Mover para um endereço cheio por unidades, peso, volume ou paletes.
- Um palete incompleto ocupa a posição de um palete completo (1,2 palete usa 2 lugares).
- O item não tem peso ou medidas no cadastro mestre: o armazém decide se isso é recusado (estrito) ou se não conta para o limite.
- Reduzir a capacidade de um endereço que já tem mais que o novo valor: é permitido, mas avisa-se, porque o estoque físico não desaparece.

### 1.3 Restrições de conteúdo (misturas)

**O que é.** Regras sobre o que pode conviver no mesmo endereço: itens diferentes, lotes diferentes, validades diferentes, depositantes diferentes (3PL). É o que evita, por exemplo, que um separador pegue o lote errado ou que a mercadoria de dois clientes de um 3PL se confunda.

**Quem.** O implantador, com o cliente; no 3PL, o contrato exige.

**Exceções.**
- Misturar depositantes onde não é permitido.
- Misturar validades do mesmo item onde não é permitido (a mesma data em outro lote pode).
- Misturar lotes ou itens onde não é permitido.

### 1.4 Compatibilidade produto-endereço

**O que é.** O produto exige condições do endereço.
- **Temperatura:** ambiente, refrigerado, congelado. Um refrigerado em ambiente estraga; um de ambiente em congelamento também pode se danificar.
- **Controlados:** medicamentos controlados (e, em geral, alto valor) só em gaiola ou cofre com acesso restrito. A norma sanitária pede áreas identificadas, de acesso restrito e separadas para quarentena, rejeitados e vencidos.
- **Perigosos:** cada item tem uma classe de risco; há classes que não podem ficar juntas (por exemplo, oxidantes junto a inflamáveis, ácidos junto a bases). Para alguns pares basta separá-los de endereço; outros devem ficar em zonas diferentes. Além disso, muitos armazéns só permitem perigosos em endereços aptos (armários, gaiolas ou depósitos com contenção).

**Quem.** O responsável pela qualidade ou pela segurança do trabalho define a tabela de segregação com base nas fichas de segurança e na norma aplicável; o implantador a carrega.

**Exceções.**
- Refrigerado ou congelado em endereço de ambiente (e vice-versa).
- Controlado fora de endereço controlado.
- Perigosos incompatíveis no mesmo endereço ou na mesma zona.
- Perigoso em endereço não apto.
- Produto da cadeia fria que passa pela doca de recebimento ou pela preparação: esses endereços são de passagem e não são validados por temperatura; a regra se aplica em armazenagem, separação, quarentena e devoluções.
- Declara-se uma incompatibilidade nova quando já há produto junto: o sistema avisa onde, para separá-lo.

### 1.5 Slot fixo (endereço dedicado)

**O que é.** Um endereço de separação atribuído a um item, com mínimo e máximo. É ressuprido a partir do pulmão quando fica abaixo do mínimo. É típico em loja, farmácia e e-commerce de alto giro.

**Quem.** Engenharia de armazém (slotting) e supervisão.

**Exceções.**
- Colocar outro item no slot de um: é recusado.
- Dedicar um endereço que ainda tem outros itens: é recusado até esvaziá-lo.
- Dois itens disputando o mesmo slot exclusivo: é recusado.
- Remover um slot: ele também deixa de ser ressuprido (ou a regra é mantida, se pedido).

### 1.6 Bloqueios de endereço

**O que é.** Tirar um endereço da operação temporariamente, com motivo: avariado (longarina empenada, piso quebrado), contagem, manutenção, qualidade, segurança. Pode bloquear entradas, saídas, ambas, ou congelá-lo.

**Quem.** A supervisão bloqueia; a supervisão ou a qualidade desbloqueia com nota. A operação do galpão informa, mas não bloqueia.

**Exceções.**
- Mover para um endereço bloqueado para entradas, ou a partir de um bloqueado para saídas.
- Há tarefas abertas nesse endereço quando ele é bloqueado: avisa-se quantas, porque vão falhar ao serem confirmadas.
- Um erro de digitação ficou dentro de um endereço que depois foi bloqueado: a correção (reversão) passa, sim, para não transformar um erro humano em falta.
- Endereço congelado para contagem: nada se move, nem mesmo mudanças de status, mas o ajuste da contagem é registrado.
- Desbloquear sem explicação: não é permitido; a nota fica na auditoria.
- Bloquear duas vezes a mesma coisa: não duplica.

### 1.7 Cadastro mestre de itens

**O que é.** O que o armazém precisa saber do item para movimentá-lo: unidade base e hierarquia de embalagem (unidade, embalagem interna, caixa, palete) com fatores, medidas e peso por nível; códigos de barras por nível; controle por lote, série e validade; validade mínima ao receber e ao separar; classe de temperatura, classe de risco, controlado; peso variável.

**Peso variável (catch weight).** É controlado em unidades, mas cada unidade pesa diferente (pernis de presunto, queijos, cortes). Define-se um peso nominal por unidade e uma tolerância; o peso real é registrado ao receber e ao separar, e recusa-se o que fica fora da tolerância (provável erro de digitação ou de balança).

**Quem.** Dados mestres (compras ou o cliente do 3PL); a qualidade, para validade e temperatura.

**Exceções.**
- Hierarquia de embalagem incoerente: palete que não é múltiplo da caixa, caixa com menos unidades que a embalagem interna, duas unidades com o mesmo nível.
- Código de barras repetido entre itens ou entre unidades.
- Escanear o código da caixa: deve contar como as unidades da caixa.
- Lote que chega com menos validade que o mínimo combinado: é recusado no recebimento.
- Peso variável sem peso real registrado, ou fora da tolerância.
- Item de peso variável sem peso nominal: o cadastro não é permitido.

---

## 2. Fontes públicas consultadas

Foram usadas só para entender os processos; o design e os textos são próprios.

1. Microsoft Learn, "Warehouse configuration overview" (perfis de endereço, tipos, limites de empilhamento, zonas): https://learn.microsoft.com/en-nz/dynamics365/supply-chain/warehousing/warehouse-configuration
2. Microsoft Learn, "Configure locations in a WMS-enabled warehouse" (formatos por segmentos, geração por faixas, limites de empilhamento, endereços fixos): https://learn.microsoft.com/en-in/dynamics365/supply-chain/warehousing/tasks/configure-locations-wms-enabled-warehouse
3. Microsoft Learn, "Catch weight processing" (peso nominal, tolerância mínima e máxima, registro ao receber, separar e contar): https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing
4. Cleverence, "Warehouse aisle numbering best practices" (código corredor-vão-nível-posição, pares e ímpares, serpentina, preenchimento com zeros, lacunas para crescer): https://www.cleverence.com/articles/for-business/warehouse-aisle-numbering-4827/
5. UC Berkeley EH&S, "Segregate incompatibles" (classes de risco e pares que devem ser separados): https://ehs.berkeley.edu/node/1663
6. 21 CFR 1301.72 (Cornell LII), requisitos físicos de armazenamento de substâncias controladas (cofre, gaiola, acesso restrito): https://www.law.cornell.edu/cfr/text/21/1301.72
7. COFEPRIS (a autoridade sanitária do México), formulário de verificação de armazéns de distribuição de medicamentos (áreas restritas, quarentena, rejeitados separados, controle de temperatura): https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf

---

## 3. Matriz de lacunas

Estado "antes" contra a branch base (commit 4703d90). "Depois" com a evidência. Os testes estão em `test/ubicaciones.test.ts`, salvo indicação. Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Hierarquia corredor/vão/nível/posição gravada por endereço | Falta (só o código de texto) | Atende | colunas `aisle, bay, level, position`; `view.location_tree`; teste "vista previa con máscara…" |
| Geração em massa por faixas | Parcial (padrão fixo A-01-02-03, sem atributos) | Atende | `location.generate` com `rackStart`, `positionStart`, `sequenceStart` e atributos comuns |
| Máscara de nome configurável (zeros, letras) | Falta | Atende | `mask: '{aisle}{bay:3}-{level:L}'`; teste de máscara |
| Prévia antes de gerar | Falta | Atende | `view.location_generate_preview`; tela Endereços → Gerar |
| Máscara que repete códigos ou marca desconhecida | Falta | Atende | teste "rechaza máscaras…" |
| Gerar sobre existentes | Atende (ignorava) | Atende, e informa o primeiro e o último | teste de geração (`skipped: 1`) |
| Sequência de separação em serpentina | Falta (sempre o mesmo sentido) | Atende | `pickPath: 'serpentine'`; o teste compara a ordem C001…D001 |
| Sequência de endereçamento separada da de separação | Falta | Atende | `putaway_sequence`; `putaway.ts` ordena por ela |
| Tipo físico de endereço | Falta (tabela `location_type` só com nome) | Atende | coluna `kind` (11 tipos) |
| Dimensões e capacidade por volume | Falta | Atende | `height_cm/width_cm/depth_cm/max_volume_m3`; teste "llena por volumen" |
| Capacidade por peso | Parcial (coluna `max_weight_kg` sem validação) | Atende | teste "llena por peso" |
| Capacidade por unidades | Atende | Atende (mensagem mais clara) | regra `capacity_units` |
| Capacidade por unidade de medida (máx. 2 paletes) | Falta | Atende | `capacity_uom/capacity_uom_qty`; teste "máximo 2 tarimas" |
| Item sem peso/medidas contra endereço com limite | Falta | Atende, configurável | configuração `location.capacity_requires_item_data`; teste "sin peso en el maestro" |
| Reduzir a capacidade abaixo do que está guardado | Falta | Atende (aviso) | `location.update` devolve `warnings`; teste |
| Mistura de itens / lotes | Atende | Atende | regra `mixed_items`, `mixed_lots` |
| Mistura de depositantes (3PL) | Falta | Atende | `allow_mixed_owners`; teste "mezclar dueños" |
| Mistura de validades | Falta | Atende | `allow_mixed_expiry`; teste "mezclar caducidades" |
| Temperatura produto vs endereço | Falta (zona `cold` sem efeito) | Atende, configurável por nível | testes "congelado en ambiente" e "refrigerado en ambiente"; configuração `location.enforce_temperature_class` |
| Cadeia fria passa pela doca | n/a | Atende (doca e preparação não validam temperatura) | mesmo teste |
| Controlados só em endereço controlado | Falta (zona `controlled` sem efeito) | Atende | teste "controlado fuera…" |
| Segregação de perigosos por endereço | Falta | Atende | `hazard.incompatibility_set`; teste "peligrosos incompatibles" |
| Segregação de perigosos por zona | Falta | Atende | `separation: 'zone'`; mesmo teste |
| Aviso do que já está junto ao declarar incompatibilidade | Falta | Atende | `currentConflicts`; mesmo teste |
| Perigosos só em endereços aptos | Falta | Atende, configurável | `hazmat_approved` + configuração `location.hazmat_requires_approved_location`; teste |
| Slot fixo com mínimo e máximo | Parcial (atributo `fixed_location` para sugerir, sem exclusividade) | Atende | `location.slot_set`; teste "slot fijo" |
| Slot fixo com outro item | Falta | Atende | mesmo teste |
| Slot integrado ao ressuprimento | Parcial (regra à parte) | Atende | `slot_set` com min/max cria `replenish_rule`; `slot_clear` a arquiva |
| Bloqueio por entrada / saída / ambos com motivo | Falta | Atende | `location.lock`; teste "bloqueo de entrada y de salida" |
| Desbloqueio auditado com nota | Falta | Atende | `location.unlock` (nota obrigatória, auditoria); mesmo teste |
| Permissão: a operação não bloqueia | Falta | Atende | permissões `inventory.location_lock` / `inventory.location_unlock` (a supervisão as tem por `inventory.*`); mesmo teste |
| Aviso de tarefas abertas ao bloquear | Falta | Atende | `openTasks` no resultado |
| Correção de erro humano em endereço bloqueado | n/a | Atende | teste "un error humano se puede corregir…" |
| Endereço congelado | Falta | Atende (só passa o ajuste da contagem) | teste "ubicación congelada" com `count.apply_variances` |
| O endereçamento respeita capacidade, temperatura, bloqueios e slots | Parcial (só unidades) | Atende | testes "el acomodo sugerido…" (peso, congelado, slot, bloqueio) |
| Hierarquia de embalagem com fatores, medidas e peso | Parcial (só fator) | Atende | `item.uom_set`, `level/length/width/height/weight` em `item_uom`; teste "jerarquía de empaque" |
| Embalagem incoerente (não múltiplo, menor) | Falta | Atende | mesmo teste |
| Códigos de barras por nível | Parcial (na criação) | Atende | `item.barcode_add`; escanear a caixa move 24 unidades |
| Código de barras repetido | Parcial (erro do banco de dados) | Atende (mensagem clara) | mesmo teste |
| Lote / série / validade | Atende | Atende | sem alteração |
| Validade mínima ao separar | Atende (`outbound.min_remaining_shelf_life_days`) | Atende | sem alteração |
| Validade mínima ao receber | Falta | Atende, configurável por item | configuração `inbound.min_remaining_shelf_life_days`; teste "vida útil mínima al recibir" |
| Peso variável: peso real ao receber | Falta | Atende | `actualWeightKg` em `receipt.receive_line`; teste "captura el peso real al recibir" |
| Peso variável: peso real ao separar | Falta | Atende | `actualWeightKg` em `pick.confirm` e `pick.short`; teste "al surtir también…" |
| Peso variável fora da tolerância | Falta | Atende, tolerância configurável | configuração `item.catch_weight_tolerance_pct` |
| Peso variável sem registro | Falta | Atende (obrigatório ou opcional por nível) | configuração `item.catch_weight_capture` |
| O RF pede o peso real | Falta | Atende (passo opcional em Receber e Separar) | `ui.ts`; teste "las pantallas RF…" |
| Tela de administração de endereços | Falta (só Comandos genérico) | Atende | `apps/web/src/pages/Ubicaciones.tsx`, rota `/ubicaciones` |
| Edição em massa de atributos | Falta | Atende | `location.update_many` (por códigos, zona ou corredor) |

---

## 4. Design, em resumo

- **Um só lugar para as regras.** `core/location-rules.ts` tem `assertLocksAllow`, `destinationViolation`, `assertCatchWeight` e `assertInboundShelfLife`. `applyMovement` as chama sempre; assim, elas se aplicam a receber, endereçar, mover, separar, ressuprir, contar, importar e corrigir sem que esses módulos façam nada.
- **As mesmas regras para sugerir.** `suggestPutaway` filtra em SQL o que é barato (bloqueios, temperatura, controlados, slots alheios) e revisa cada candidato com `destinationViolation`; assim, não sugere o que depois seria recusado.
- **Configurações multinível** (todas com `defineSetting` em `location-rules.ts`): `location.enforce_temperature_class`, `location.hazmat_requires_approved_location`, `location.capacity_requires_item_data`, `item.catch_weight_tolerance_pct`, `item.catch_weight_capture`, `inbound.min_remaining_shelf_life_days`.
- **O que cada bloqueio dispensa.** Bloqueio de entrada, saída ou ambos: passam os ajustes de contagem e as correções (`correct`, `void`). Congelado: só passa o ajuste de contagem. Uma mudança de status no mesmo endereço não é entrada nem saída física, mas um endereço congelado a recusa.
- **Nada é apagado.** Os bloqueios são liberados (`released_at`), slots e incompatibilidades são arquivados. As três tabelas novas têm proteção contra exclusão e RLS por organização.

---

## 5. Pendente para outra rodada (com honestidade)

- **Saldo em peso para peso variável.** Hoje o peso real fica em cada movimentação (`actual_weight_kg`), mas o saldo continua só em unidades. Falta manter o peso acumulado por saldo, o ajuste de diferenças de peso na contagem e o relatório de peso em estoque.
- **Atributos por tipo de endereço.** A tabela `location_type` continua sendo só nome. O natural é que o tipo dê valores padrão (medidas, capacidade, paletes) e que os endereços os herdem; hoje são usadas a geração com atributos comuns e a edição em massa.
- **Lado par e ímpar dentro do corredor** e percurso em zigue-zague por lado: não foi modelado; a serpentina é entre corredores.
- **Renomear ou reestruturar um galpão com estoque** (trocar códigos movendo todo o conteúdo): não existe; hoje o endereço é arquivado vazio e o novo é criado.
- **Capacidade por LPN/palete físico** (contar paletes por LPN em vez de pelo fator de embalagem): usa-se o fator da unidade de medida.
- **Avisos ao alterar o cadastro mestre de itens** (por exemplo, torná-lo congelado quando há estoque em ambiente): `location.update` avisa, `item.update` ainda não.
- **Matriz de segregação padrão.** Nenhuma é carregada: deve ser definida por quem opera, com as fichas de segurança e a norma que se aplique. Dar uma padrão poderia ser incorreto e perigoso.
- **`inventory.adjust` não multiplica pelo fator do código de barras** (se uma caixa for escaneada em um ajuste, conta 1 unidade). É do bloco de estoque; ficou documentado aqui porque foi notado ao testar códigos por nível.
- **Demonstração e manuais.** Os cinco nichos da demonstração ainda não usam temperatura, controlados, slots nem bloqueios; e o manual de administração não descreve a tela nova.
- **Teste de telas em celular, tablet e desktop.** A rota `/ubicaciones` foi acrescentada a `apps/e2e/tests/pantallas.spec.ts`, mas o Playwright não foi rodado neste ambiente.
