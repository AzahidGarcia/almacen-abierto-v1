<!-- fuente: docs/procesos/labor.md 4c12623ede83 -->
# Mão de obra: padrões, desempenho e tempo indireto

[Español](../../procesos/labor.md) · [English](../../en/procesos/labor.md) · [简体中文](../../zh-CN/procesos/labor.md) · [日本語](../../ja/procesos/labor.md) · **Português** · [Deutsch](../../de/procesos/labor.md)

Bloco: pátio, docas e mão de obra · Branch: `bloque-patio` · Código: `apps/server/src/modules/labor.ts` · Testes: `apps/server/test/labor.test.ts`

## Por que importa

A mão de obra costuma ser o maior custo de um centro de distribuição. Contar "tarefas por hora" (o que `view.productivity` já fazia) não serve para comparar pessoas: separar 40 unidades de um endereço não pesa o mesmo que 2 unidades de 5 endereços. Um sistema de mão de obra compara contra um **padrão**: quanto essa tarefa em particular deveria levar. Assim, 100 % significa "trabalhou no ritmo esperado", não importa o que coube a cada um, e o supervisor pode treinar ou redistribuir com dados, não com impressões.

## Perfis

| Perfil | O que faz | No almacen-abierto |
|---|---|---|
| Engenharia / melhoria contínua | Define e revisa padrões por tipo de tarefa | `labor.standard_set`, `labor.standard_archive` (supervisor) |
| Supervisor de turno | Revisa o desempenho por pessoa e turno, registra tempo indireto de grupo (reuniões), anula registros errados | `view.labor_performance`, `labor.indirect_log`, `labor.indirect_void` |
| Operador / manobrista | Pega tarefas (começa a contar o tempo dele), marca o próprio tempo indireto | `task.claim`, `yard.move_claim`, `labor.indirect_start` / `stop` |

## Catálogo de processos

### 1. Padrões por tipo de tarefa
- Padrão = segundos fixos por tarefa + segundos por unidade + segundos por endereço visitado, por armazém e tipo de tarefa (`putaway`, `pick`, `count`, `replenish`, `move`, `yard_move` e os que outros módulos adicionarem).
- Uma alteração não reescreve a história: o padrão anterior é arquivado e o novo vale a partir desse momento. Cada tarefa é avaliada com o padrão vigente quando terminou.
- Variantes reais que ficam pendentes: padrão por zona, por tipo de equipamento (empilhadeira vs paleteira), por faixa de quantidade e tempos de deslocamento por distância.
- Exceções: tipo de tarefa sem padrão (a tarefa conta, mas não entra na porcentagem e é informada como "sem padrão"); remover um padrão que não existe.

### 2. Tempo real das tarefas
- Início = quando a pessoa pega a tarefa (`task.claim`, `yard.move_claim`). Fim = quando ela é concluída.
- Exceções:
  - Tarefa confirmada sem ter sido pega (sem início): o tempo dela é estimado a partir da atividade anterior da mesma pessoa no mesmo turno, com teto (`labor.max_gap_minutes`). É informada como "estimada".
  - Sem atividade anterior: a tarefa fica "sem tempo" e não entra na porcentagem, para não inflá-la.
  - Tarefa liberada sem avançar: o início dela é apagado para não ser atribuído a quem a pegar depois.

### 3. Turnos
- Turnos por armazém com horário local de início e fim (`labor.shifts`); um turno pode passar da meia-noite e conta no dia em que começou.
- Exceção: atividade fora de qualquer turno é agrupada como "sem turno".

### 4. Tempo indireto
- Tempo pago que não produz tarefas: reunião, limpeza, espera, treinamento, manutenção, descanso, outro (lista configurável `labor.indirect_reasons`).
- A pessoa o abre e o fecha; o supervisor pode registrá-lo depois, com início e fim.
- Exceções: motivo que não existe, dois abertos ao mesmo tempo, registros que se sobrepõem, fim antes do início ou no futuro, registro feito para a pessoa errada (é anulado com motivo; não é apagado).

### 5. Desempenho por pessoa e turno (visão do supervisor)
- Por pessoa, data do turno e turno: tarefas, unidades, endereços, minutos ganhos, minutos reais, minutos indiretos por motivo, minutos sem registro (do primeiro ao último registro, o que não é tarefa nem indireto) e **desempenho % = ganho ÷ real** das tarefas com padrão e tempo.
- Detalhamento por tipo de tarefa, com sua própria porcentagem.
- Tela `Labor` (`/labor`): indicadores do período, tabela por pessoa e turno, padrões com cadastro rápido, tempo indireto com anulação e botões para marcar o próprio tempo indireto.

## Relação com o que já existia

`view.productivity` (analytics.ts) calcula a média de minutos por tarefa e de tarefas por hora usando `finished_at - started_at`. Ao revisá-lo, descobriu-se que a maioria das tarefas gravava `started_at` no mesmo instante que `finished_at` (era definido ao confirmar), por isso a média saía zero. Agora `task.claim` marca o início, o que também corrige esse relatório. `view.productivity` ficou igual; `view.labor_performance` é a nova visão contra o padrão.

## Configurações

| Configuração | Padrão | Níveis |
|---|---|---|
| `labor.shifts` | T1 06–14, T2 14–22, T3 22–06 | organização, armazém |
| `labor.indirect_reasons` | junta, limpieza, espera, capacitacion, mantenimiento, descanso, otro | organização, armazém |
| `labor.max_gap_minutes` | 30 | organização, armazém |

Os motivos de tempo indireto são os códigos gravados no sistema (reunião, limpeza, espera, treinamento, manutenção, descanso, outro).

## Fontes públicas consultadas

1. Infios (glossário), "Engineered labor standards" (padrões por estudo de tempos, decomposição em movimentos e tolerâncias): https://www.infios.com/en/knowledge-center/glossary/wms-engineered-labor-standards
2. Oracle E-Business Suite, Labor Management (padrões com tempo de transação, deslocamento e ociosidade; transações sem padrão excluídas da pontuação; comparação do real contra o esperado): https://docs.oracle.com/cd/E26401_01/doc.122/e48830/T211976T457707.htm
3. Umbrex, "Labor Management and Productivity Optimization" (desempenho contra o padrão, separar causas do trabalhador e estruturais, rotinas de início, meio e fim de turno): https://umbrex.com/resources/warehouse-management-system-playbook/labor-management-and-productivity-optimization/
4. SAP Help, Labor Management no monitor do armazém (trabalho planejado vs executado, mão de obra direta e indireta, tarefas indiretas, cada um vê só os próprios dados e o supervisor os do seu grupo): https://help.sap.com/saphelp_ewm2007/helpdata/en/46/24f405795d4255e10000000a1553f6/content.htm
5. Oracle E-Business Suite, Yard Management (as movimentações do pátio também são medidas como trabalho): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm

Foram usadas só para entender o processo; as fórmulas e o design são próprios e estão explicados no código.

## Matriz de lacunas

Base: commit `4703d90` (ponto de partida da branch `bloque-patio`). Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Padrão por tipo de tarefa e armazém (fixo + unidade + endereço) | falta | atende | `labor.standard_set`; teste "un cambio de estándar conserva el anterior…" |
| Histórico de padrões (cada tarefa com o vigente ao terminar) | falta | atende | mesmo teste + cálculo com dois padrões de separação |
| Validação de tipo de tarefa e permissões | falta | atende | teste "valida el tipo de tarea y los permisos" |
| Início da tarefa ao pegá-la | parcial (início = fim) | atende | `task.claim`; teste "tomar una tarea marca el inicio…" |
| Liberar sem avançar apaga o início | falta | atende | mesmo teste |
| Tarefa sem início: estimada com teto | falta | atende | teste "calcula ganado contra real…" (2 estimadas) |
| Tarefa sem início nem atividade anterior não infla | falta | atende | teste "una tarea sin inicio ni actividad anterior…" |
| Tarefa sem padrão é informada à parte | falta | atende | teste "calcula ganado contra real…" |
| Turnos configuráveis, turno noturno | falta | atende | testes de `shiftOf` e "los turnos se configuran por almacén" |
| Desempenho por pessoa e turno (%) | falta (só tarefas/hora) | atende | `view.labor_performance`; teste com tempos simulados |
| Detalhamento por tipo de tarefa | parcial | atende | mesmo teste (`byKind`) |
| Tempo sem registro | falta | atende | mesmo teste (10 min) |
| Tempo indireto com motivo (abrir / fechar) | falta | atende | teste "se abre y se cierra con motivo válido…" |
| Motivo inválido / dois abertos | falta | atende | mesmo teste |
| Registro do supervisor sem sobreposição | falta | atende | teste "el supervisor registra tiempo pasado…" |
| Anular registro errado (sem apagar) | falta | atende | mesmo teste |
| Movimentações do manobrista contam como mão de obra | falta | atende | `yard_move` em `view.labor_performance` (coberto pelo código; os testes de mão de obra usam tarefas do galpão) |
| O operador não vê o desempenho dos outros | n/a | atende | teste "el operador no ve el rendimiento…" |
| Cada um vê só o próprio desempenho | falta | atende | `view.my_labor`; teste "el operador no ve el rendimiento de los demás, solo el suyo" |
| Visão para o supervisor | falta | atende | `apps/web/src/pages/Labor.tsx`, rota `/labor`, e2e `pantallas.spec.ts` |

## Pendente (com honestidade)

- **Registro de entrada e saída (relógio de ponto)**: o "tempo sem registro" é medido entre o primeiro e o último registro do turno, não contra o tempo pago. Com entrada/saída, seria possível medir a utilização real (tempo direto ÷ tempo pago).
- **Padrões mais finos**: por zona, por equipamento, por faixa de quantidade, por distância percorrida (exige coordenadas dos endereços) e tolerâncias (PF&D) explícitas.
- **Classificação e painel de incentivos**: não há níveis (excelente, padrão, lento) nem pagamento por desempenho; é decisão de cada empresa e tem implicações trabalhistas.
- **Tempo indireto sobreposto a tarefas**: se alguém confirma uma tarefa enquanto tem um indireto aberto, os dois contam; falta avisar ou fechá-lo automaticamente.
- **Planejamento de pessoal** (quantas pessoas preciso amanhã segundo o trabalho pendente e os padrões).
- **Teste de desempenho** do cálculo com meses de histórico: hoje o cálculo é feito em memória por período; para períodos longos, conviria uma tabela-resumo diária.
