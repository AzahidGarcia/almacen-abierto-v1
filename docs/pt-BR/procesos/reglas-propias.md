<!-- fuente: docs/procesos/reglas-propias.md dbd20e097089 -->
# Regras próprias: pesquisa, lacunas e estado

[Español](../../procesos/reglas-propias.md) · [English](../../en/procesos/reglas-propias.md) · [简体中文](../../zh-CN/procesos/reglas-propias.md) · [日本語](../../ja/procesos/reglas-propias.md) · **Português** · [Deutsch](../../de/procesos/reglas-propias.md)

Bloco: motor de regras próprias. O dono do projeto pediu que, além das
regras predefinidas, o sistema "se adapte e seja flexível para regras
próprias", explicado nos manuais. A queixa de origem dele com os WMS
comerciais: as personalizações de telas e comandos quebravam os fluxos.
Por isso o design busca regras **poderosas, mas incapazes de quebrar o
sistema**: linguagem declarativa de catálogo fechado, simulação exigida pelo
ciclo de vida, versões com volta em um passo e proteções que uma regra não
pode desligar.

Branch: `ola2-motor`. Testes: `apps/server/test/reglas-propias.test.ts` (28).
Motor: `apps/server/src/core/custom-rules.ts`; linguagem e catálogo:
`core/custom-rules-schema.ts`; modelos: `core/custom-rule-templates.ts`;
comandos: `modules/rules.ts`; tela: `apps/web/src/pages/Reglas.tsx`;
manual: `docs/manual-reglas-propias.md`.

Este documento não repete a pesquisa de endereços, entradas ou separação; ele
se apoia nela (regras de núcleo de `location-rules.ts`, endereçamento de
`putaway.ts`/`putaway-rules.ts`, alocação de `outbound-core.ts`).

---

## 1. Catálogo de processos

### 1.1 Definir uma regra própria

**O que é.** Uma política do armazém que o sistema não traz e que combina
dados: do produto (classe e suas classes pai, família, grupos, atributos próprios,
temperatura, risco, controlado, peso), do lote (validade, dias restantes),
do endereço (zona, uso, tipo físico, corredor, nível, conteúdo, o que há
acima e abaixo no mesmo porta-paletes), do depositante, do cliente, do pedido, da
quantidade, da hora e do dia, e de quem executa.

**Quem.** O gerente do armazém ou da qualidade a pede; a administração do sistema
(ou o implantador) a configura; a supervisão a consulta.

**Variantes que se veem no galpão** (agrupadas pelo ponto do fluxo em que
devem atuar, porque uma regra no lugar errado ou não é cumprida ou
atrapalha):
- *Segregação e compatibilidade ao guardar*: químicos nunca acima de
  alimentos nem ao lado deles (norma sanitária de armazenamento de tóxicos);
  úmidos e secos separados; alergênicos separados; frágil fora do piso;
  depositantes que não compartilham posição; máximo de SKUs diferentes em uma face de
  separação.
- *Endereçamento dirigido*: pesado embaixo (ergonomia), giro rápido perto da doca,
  excluir níveis altos para certo item, preferir uma zona para um depositante.
- *Rotação e alocação*: FEFO com validade mínima na entrega para certo
  cliente (exigência contratual das redes varejistas: o lote deve chegar com N dias),
  preferir separação a pulmão, excluir uma zona.
- *Validações de processo*: temperatura obrigatória ao receber refrigerados,
  dupla conferência de controlados ao separar, ajustes grandes ou fora do
  horário com aprovação, dado obrigatório ao embalar para um cliente.
- *Atribuição de tarefas*: prioridade para um cliente urgente, tarefas de
  controlados só para um perfil, tarefas enviadas a uma zona de trabalho.

**O que se configura.** Ponto de engate, condições (todas / qualquer /
negação, aninháveis), ações de um catálogo fechado por ponto, escopo
(organização, armazém, depositante, zona), prioridade e comportamento se a regra
falhar (ignorar ou parar).

**Exceções.**
- Campo inexistente, mal escrito ou que não existe nesse ponto; operador que
  não se aplica ao tipo; valor com formato errado (data, lista, número);
  ação de outro ponto; mensagem com um campo inexistente: é recusada ao
  salvar, com a lista de problemas no idioma da pessoa.
- Regra enorme ou com aninhamento profundo (por erro ou abuso): limites de 16
  KB, 6 níveis, 60 condições e 10 ações.
- Tentativa de colocar código ou expressões regulares (`regex`, funções):
  não existem na linguagem; o esquema estrito recusa.
- Escopo além do próprio (alguém de um só armazém querendo uma regra para
  toda a organização): é recusado.

### 1.2 Testar e simular antes de ativar

**O que é.** Saber quem a regra afetaria antes que ela atue no galpão.

**Quem.** Quem a configura e quem a aprova.

**Variantes.** Caso escrito à mão (valores de campos); amostra real conforme
o ponto: últimas movimentações para endereços, últimos comandos do processo,
recebimentos recentes (sugestão de endereçamento com e sem a regra), pedidos
abertos (alocação com e sem a regra) e tarefas abertas (prioridade, perfil ou
zona que ela atribuiria). Além disso, o estado *em teste*: a regra roda na
operação real, mas só avisa o que teria feito e registra isso no seu log.

**Exceções.**
- A simulação não deve gravar nada, mesmo que a alocação reserve
  estoque: tudo roda dentro de um *savepoint* que é desfeito (igual a
  `wave.preview`); testado contando alocações e eventos antes e depois.
- Dados de amostra com o conteúdo *atual* dos endereços (não o
  histórico): isso é dito na nota do resultado.
- Uma regra em teste que bloquearia não para o trabalho: só avisa.

### 1.3 Ativar, pausar, arquivar

**O que é.** Ciclo de vida: rascunho → em teste → ativa → pausada →
arquivada (e de arquivada para rascunho).

**Quem.** Administração; a ativação de uma regra que bloqueia, pede
aprovação ou pede dados é aprovada por outra pessoa (configurável com
`rules.activation_requires_approval`).

**Exceções.**
- Transição inválida (arquivada → ativa): é recusada com mensagem.
- Quem ativa não pode aprovar a própria solicitação.
- Emergência: `rules.enabled = false` desliga todas as regras próprias da
  organização sem mexer em cada uma.

### 1.4 Operar com regras no galpão

**O que é.** O que a pessoa vê quando uma regra se aplica.

**Variantes e exceções.**
- *Bloqueio*: mensagem clara com o código da regra ("… (regra SEG-QUIM)");
  código de erro estável `rule_blocked` para integrações.
- *Aviso*: o trabalho continua; o resultado do comando traz `ruleWarnings` e a
  tela o mostra como aviso.
- *Pedir dado* (`rule_needs_data`): o coletor RF pede o dado e reenvia;
  pela API, reenvia-se com `ruleData`. Dado que não coincide (segunda leitura
  errada): é bloqueado, pedindo para escanear de novo.
- *Pedir aprovação* (`rule_needs_approval`): cria-se a solicitação do comando
  completo em Aprovações; ao aprová-la, ele é executado como foi pedido (com os
  dados extras). Na simulação sem salvar (*dry run*), não se cria solicitação: apenas se avisa.
- *Contagens, correções e anulações*: nenhuma regra própria as bloqueia
  (registrar a realidade e desfazer erros humanos sempre deve ser
  possível).
- *Sugestão de endereçamento sem lugar* porque as regras excluíram tudo: não se
  sugere um endereço que quebre a regra; aplica-se o transbordo do núcleo.

### 1.5 Alterar uma regra e voltar a uma versão

**O que é.** Cada alteração grava uma versão nova imutável, com nota e autor;
"voltar para esta" cria uma versão nova igual à escolhida.

**Exceções.** Editar uma regra ativa que bloqueia pede a mesma aprovação
que ativá-la; as versões não podem ser editadas nem apagadas (o banco
impede).

### 1.6 Uma regra que falha

**O que é.** Erro ao avaliar (regra em código com erro, tempo esgotado,
ação inválida devolvida pelo código).

**Exceções.** É registrada no log da regra com o motivo; conforme
a configuração dela, é ignorada (o trabalho continua) ou para com "não foi possível avaliar…
peça que a revisem". Tempo máximo por ponto: `rules.eval_budget_ms`.

### 1.7 Regras em código (programadores)

**O que é.** Para o que a linguagem não alcança (contar, somar, comparar
campos). São registradas na camada local com `registerCodeRule` e usam os
mesmos pontos, ações e proteções. Exemplo real: no máximo dois SKUs
diferentes por endereço de separação (`src/local/ejemplo-regla.ts`).

---

## 2. Fontes públicas consultadas

Só para entender processos e riscos; nada foi copiado.

1. Oracle Warehouse Management, *Rules Engine* (guia pública de implantação): tipos de regra (endereçamento, separação, tipo de tarefa, etiqueta), restrições, critérios de ordenação, estratégias, peso ou prioridade e a recomendação de testar com volumes reais. https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210921.htm
2. Washington Administrative Code 246-215-07200 (código alimentar): os materiais tóxicos são separados dos alimentos e **não são guardados acima** deles. Base do modelo "químicos sobre alimentos". https://lawfilesext.leg.wa.gov/law/WAC/WAC%20246%20%20TITLE/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-07200.htm
3. Racklify, *How to check minimum remaining shelf life at retail delivery*: validade mínima na entrega como exigência do comprador (exemplo "90 dias ao receber") e seleção de lotes com margem. Base de "cliente com FEFO e dias mínimos". https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
4. Minnesota Board of Pharmacy, guia de leitura de código de barras ao separar e reabastecer medicamentos (leitura em dois ou mais pontos, dupla conferência independente para alto risco). Base de "controlados com dupla leitura". https://mn.gov/boards/assets/Guidance%20Concerning%20the%20Use%20of%20Medication%20Bar%20Code%20Scanning%20During%20Stocking%20of%20Automated%20Drug%20Distribution%20Systems%20in%20Hospitals_tcm21-308316.pdf
5. *A JSON DSL doesn't make your rules no-code* (DEV Community): uma linguagem de regras em JSON precisa de esquema, validação de campos contra um catálogo, avaliador de operadores fechados (nunca `eval`), versões, permissões e volta testada. Guiou a validação ao salvar. https://dev.to/snehasishkonger/a-json-dsl-doesnt-make-your-rules-no-code-it-just-moves-the-code-into-json-1fb5
6. json-logic-engine (GitHub): referência de regras lógicas em JSON com operadores fechados; aproveitou-se a ideia, não o formato. https://github.com/json-logic/json-logic-engine
7. SCMR, *Can AI help simplify put-away rule configuration in WMS?*: a configuração de regras de endereçamento é das partes mais caras de uma implantação. https://www.scmr.com/article/can-ai-help-simplify-put-away-rule-configuration-in-wms/Artificial_Intelligence

---

## 3. Matriz de lacunas

Estado "antes" contra a branch base (`fase-9`, 28560e6). Evidência: teste em
`test/reglas-propias.test.ts`, salvo indicação. Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Regras sem programar (JSON de catálogo fechado) | falta | atende | `rule.create`; "rechaza campos que no existen…" |
| Validação ao salvar com mensagens no idioma da pessoa | falta | atende | "el comando rule.create explica los problemas…" |
| Sem código nem regex do usuário; limites de tamanho e aninhamento | falta | atende | "rechaza código, expresiones y reglas demasiado grandes" |
| Ponto: movimentação para endereço (bloquear / advertir / aprovar / dado) | falta | atende | "bloquea químico arriba de alimentos…", "prioridad y conflictos" |
| Conteúdo do endereço e níveis acima/abaixo como condição | falta | atende | `location.contents.*`, `location.below/above.classes` |
| Classes pai contam (ALIM-SEC dentro de ALIM) | falta | atende | "húmedos y secos no comparten ubicación" |
| Ponto: sugestão de endereçamento (preferir / excluir) | falta (só configurações de zona e ABC) | atende | "lo pesado se sugiere abajo…" |
| O endereçamento evita o que uma regra de movimentação bloquearia | falta | atende | mesmo teste (NO-ESA) |
| Sem lugar por causa das regras: não sugere algo que quebre a regra | falta | atende | mesmo teste (`toBeNull`) |
| Ponto: ordem de alocação (rotação, dias mínimos, preferir/excluir) por cliente | parcial (configuração por depositante/item, não por cliente) | atende | "cliente con FEFO y 60 días mínimos" |
| Ponto: validações ao receber | falta | atende | "al recibir refrigerado exige la temperatura" |
| Ponto: validações ao ajustar (aprovação) | parcial (limite fixo do núcleo) | atende | "la regla propia pide aprobación aunque el núcleo no la pida" |
| Ponto: separar (dupla leitura), embalar (dado ao fechar caixa), expedir (bloqueio por cliente) | falta | atende | "doble escaneo al surtir, dato al cerrar caja y bloqueo al embarcar" |
| Pedir dado extra / segunda leitura; dado que não coincide | falta | atende | "pide un dato extra (segundo escaneo)…", "la API responde qué dato falta" |
| Aprovação pedida por uma regra e execução ao aprovar | falta | atende | "la regla propia pide aprobación…" |
| Ponto: atribuição de tarefas (prioridade, perfil, zona) | falta | atende | "cambia la prioridad y reserva para un rol" |
| task.next / task.claim respeitam o perfil reservado | falta | atende | mesmo teste |
| Simulação com caso à mão | falta | atende | "un caso escrito a mano y los últimos movimientos" |
| Simulação contra dados reais (movimentações, comandos, recebimentos, pedidos, tarefas) sem gravar | falta | atende | mesmo teste e "cliente con FEFO…" (conta alocações) |
| Estado em teste (só avisa e registra) | falta | atende | "en prueba solo advierte…" |
| Versões imutáveis e volta em um passo | falta | atende | "cada cambio es una versión…" |
| Ativar regra que bloqueia pede aprovação (configurável) | falta | atende | "activar una regla que bloquea pide aprobación…" |
| Transições inválidas | falta | atende | "archivada no puede pasar a activa" |
| Prioridade explícita, "permitir" como exceção, vence o mais severo | falta | atende | "la de menor número va primero…" |
| Regra que falha: ignorar ou parar | falta | atende | "una regla de código que falla…" |
| Tempo máximo de avaliação | falta | atende | "respeta el tiempo máximo de evaluación" |
| Ações inválidas devolvidas pelo código são recusadas | falta | atende | "lo que devuelve una regla de código pasa por el catálogo" |
| Contagens e correções nunca bloqueadas | n/a | atende | `movement.correct` no teste de segregação |
| Isolamento por organização e escopo de quem cria | parcial (núcleo) | atende | "permisos, alcance y aislamiento por organización" |
| Escopo por armazém (e depositante, zona) | falta | atende | "una regla con alcance de almacén no toca otro almacén" |
| Chave geral | falta | atende | "el interruptor general apaga todas las reglas" |
| Nada é apagado (regras, versões, log) | n/a | atende | `protect_table` + triggers; teste de DELETE/UPDATE |
| Regras em TypeScript na camada local, com exemplo e teste | parcial (só `extend` de comandos) | atende | "ejemplo: máximo 2 artículos distintos…" |
| Modelos comuns | falta | atende (11) | "todas las plantillas producen reglas válidas" |
| Tela: lista, editor guiado, JSON avançado, simulação, histórico, ativar/pausar | falta | atende | `apps/web/src/pages/Reglas.tsx`, rota `/reglas` |
| RF: pedir o dado da regra e reenviar | falta | atende (sem teste e2e) | `apps/web/src/rf/RfRunner.tsx` |
| Manual com exemplos por nicho | falta | atende (texto; capturas pendentes) | `docs/manual-reglas-propias.md` |

---

## 4. Design, em resumo

- **Linguagem.** `{ when?, then[] }`; folhas `{ field, op, value }`; grupos
  `all` / `any` / `not`. Campos de um catálogo com tipo e pontos em que
  existem; dinâmicos só com prefixo conhecido e nome simples
  (`item.attr.x`, `location.attr.x`, `input.x`, `data.x`). Operadores
  fechados; a avaliação é uma comparação, nunca código.
- **Fatos preguiçosos.** Cada campo é consultado só se uma regra o usa, uma
  vez por avaliação. As regras vivas são lidas uma vez por transação.
- **Combinação.** Prioridade crescente; severidade bloquear > aprovar > dado > advertir;
  `allow` interrompe as seguintes; em teste, só avisa.
- **Simulação.** `AsyncLocalStorage` acrescenta ou retira a regra candidata só
  dentro da chamada (para endereçamento e alocação) e um savepoint desfaz
  tudo; o log não é gravado na simulação nem em transações somente
  leitura.
- **Aprovações.** Uma regra que pede aprovação lança `RuleApprovalNeeded`;
  o bus cria a solicitação em uma transação nova e `approval.decide`
  executa com `approvalId` (a regra deixa passar) e os `ruleData`.

### Linhas acrescentadas em arquivos compartilhados (para a integração)

- `core/inventory.ts` (`applyMovement`), depois de `assertDestinationAllows`:
  `await applyLocationRules(ctx, { type, itemId, ownerId, lotId, qty, toLocationId, fromLocationId, status, warehouseId });` + o import dele.
- `core/putaway.ts` (`suggestPutaway`, primeira linha de `firstAllowed`):
  `rows = await rankPutawayCandidates(db, orgId, { warehouseId, itemId, ownerId, lotId, qty, status }, rows);` + import.
- `core/putaway-rules.ts` (`searchZones`): `const list = [...rows];` passou a
  `const list = await rankPutawayCandidates(db, null, { warehouseId, itemId, lotId, qty }, [...rows]);` + import.
- `modules/outbound-core.ts` (`allocateOrder`), antes de `const portions = …`:
  `candidates.splice(0, candidates.length, ...(await applyAllocationRules(ctx, { orderId, warehouseId, ownerId, itemId, qty }, candidates)));` + import.
- `core/bus.ts`: `ExecuteOptions.ruleData`; `ctx.ruleData`; após `runLayers`,
  `applyTaskAssignRules(ctx)` e `ruleWarnings` no resultado; em `execute`,
  `RuleApprovalNeeded` → `requestRuleApproval` (novo método privado).
- `core/types.ts`: `CommandContext.ruleData?`.
- `http/app.ts`: o corpo de `/api/commands/:name` aceita `ruleData`
  (limpo com `sanitizeRuleData`).
- `modules/security.ts` (`approval.decide`): lê `impact` e passa
  `ruleData` ao executar o que foi aprovado.
- `modules/tasks.ts` (`task.next`): entrada opcional `workZone` e filtro por
  `payload.requiredRole` / `payload.workZone`.
- `modules/index.ts`: `registerRules` no fim de `coreModules`.
- Web: `App.tsx` (rota `/reglas` e item de menu), `lib/api.ts`
  (`ruleData`), `components/ui.tsx` (`ruleWarnings` como aviso),
  `rf/RfRunner.tsx` (tela do dado pedido), e2e `pantallas.spec.ts`.
- Migração `120_reglas_propias.sql` (tabelas `custom_rule`,
  `custom_rule_version`, `custom_rule_event`; índice `task_created`).

---

## 5. Pendente para outra rodada (com honestidade)

- **Famílias e grupos.** O bloco "regras" desta onda está modelando isso;
  aqui `item.family` e `item.groups` leem os atributos `family`/`groups` do
  item. Na integração, convém que leiam as tabelas que esse bloco criar (uma
  alteração em `Facts.get`).
- **Capturas do manual** por nicho: o texto e os JSON estão prontos; faltam as
  imagens (gerá-las com `apps/e2e` quando a demonstração trouxer regras de exemplo).
  O Playwright não foi rodado aqui (não há navegadores instalados e o banco e a
  porta do e2e são compartilhados).
- **Fatos históricos na simulação**: usa-se o conteúdo atual dos
  endereços, não o da data da movimentação.
- **Mais campos**: dimensões livres do endereço, peso total por nível,
  janela de agendamento da doca, transportadora no recebimento, LPN e tipo de
  contêiner. São acrescentados no catálogo e em `Facts.get`.
- **Editor guiado** de um só nível ("todas" ou "qualquer"); o aninhado é
  escrito no modo avançado.
- **Ganchos por processo**: as validações de embalagem e expedição usam o
  gancho genérico (entrada do comando); falta expor campos próprios do
  contêiner (peso fechado, tipo de caixa) e da carga (placa, lacre).
- **Perfil da tarefa ao atribuir**: `task.assign` verifica o perfil; `task.next` o
  filtra; falta refletir a reserva nas telas de Tarefas e Mão de obra.
- **Log**: os eventos de uma operação bloqueada são desfeitos com ela
  (fica o registro de falha do comando com a mensagem e o código da
  regra); se quiser contar bloqueios por regra, é preciso gravá-los
  fora da transação.
