<!-- fuente: docs/procesos/patio.md 1ef8551fad82 -->
# Pátio e docas (yard management)

[Español](../../procesos/patio.md) · [English](../../en/procesos/patio.md) · [简体中文](../../zh-CN/procesos/patio.md) · [日本語](../../ja/procesos/patio.md) · **Português** · [Deutsch](../../de/procesos/patio.md)

Bloco: pátio, docas e mão de obra · Branch: `bloque-patio` · Código: `apps/server/src/modules/patio.ts`, `yard.ts` · Testes: `apps/server/test/patio.test.ts`

## Por que importa

Em quase todas as implantações, o pátio é a zona cega: o WMS sabe o que há dentro do armazém, mas a carreta que espera do lado de fora vive em um caderno na portaria. Os custos que não se veem são reais: estadia cobrada pela transportadora, docas ocupadas por carretas já descarregadas, motoristas esperando porque ninguém sabe onde a carreta ficou e produto refrigerado em uma vaga sem energia. Um pátio bem gerido responde quatro perguntas a qualquer momento: que veículo está dentro, onde está, há quanto tempo está lá e o que falta para ele sair.

## Perfis

| Perfil | O que faz | No almacen-abierto |
|---|---|---|
| Portaria (vigilante) | Registra entrada e saída, lê lacre, placa e motorista, valida o agendamento | perfil `yard`: `yard.check_in`, `yard.check_out`, `yard.seal_record` |
| Manobrista (spotter, jockey) | Move carretas entre vagas e docas com o cavalo mecânico de pátio | perfil `yard`: `yard.move_claim`, `yard.move_confirm`, `yard.correct_location` |
| Supervisor de pátio / tráfego | Agenda horários, decide docas, libera bloqueados, bloqueia docas, acompanha a estadia | perfil `supervisor`: `yard.*`, `dock.*` |
| Recebimento / expedição | Descarrega e carrega na doca; avisa quando a carreta fica vazia ou a carga é fechada | `yard.set_load_state`, `yard.load_update` (chamado pelo módulo de cargas) |

## Catálogo de processos

### 1. Configuração do pátio
- **Áreas**: entrada/espera, saída, estacionamento de carregados, vazios, lavagem. Cada área tem vagas com código próprio.
- **Vagas**: um veículo por vaga; algumas com tomada para a unidade de refrigeração (reefer).
- **Docas**: são endereços de doca do armazém com atributos de pátio: sentido (entrada, saída, ambos), refrigerada, bloqueada com motivo.
- Variantes: pátios sem vagas (só docas), pátio compartilhado entre armazéns (pendente), docas que mudam de sentido por turno (ajusta-se com `yard.door_set`).
- Exceções: código de vaga que coincide com um endereço (a leitura seria ambígua), arquivar uma vaga com veículo ou reservada, bloquear uma doca com movimentações a caminho ou com veículo dentro.
- Configura: áreas, vagas, docas, todas as configurações `yard.*`.

### 2. Agendamentos de doca
- Agendamento por doca e horário, sem conflitos; transportadora, referência (ASN ou expedição), veículo e lacre esperados.
- Estados: agendado → chegou (ativo) → concluído; ou cancelado / não compareceu.
- Exceções: conflito de horário, não chegou (no-show), chegou com outro veículo, agendamento concluído com o veículo ainda na doca, veículo em uma doca diferente da do agendamento, veículo errado na doca de um agendamento ativo.

### 3. Entrada pela portaria (check-in)
- Com agendamento: busca-se pelo id, pela referência ou automaticamente pela transportadora + veículo do dia; o agendamento fica ativo.
- Sem agendamento (walk-in): conforme a configuração, entra normalmente, entra em espera ou não entra.
- Registra-se: tipo de veículo (carreta, contêiner, cavalo mecânico, caminhão), transportadora e número, carregado ou vazio, refrigerado, motorista, placa, lacre de chegada.
- Atribui-se uma vaga: a que a portaria indicar ou a sugerida (bloqueados e em espera vão para a entrada; vazios, para vazios; carregados, para o estacionamento; refrigerados, para vaga com energia).
- Exceções:
  - Veículo já dentro do pátio (mesma transportadora e número): é recusado e o sistema diz onde ele está e desde quando.
  - Agendamento de outro dia, antes ou depois da tolerância: permitir, espera ou recusa, conforme a configuração.
  - Agendamento cancelado, já usado ou marcado como não compareceu: não serve para entrar.
  - Veículo diferente do agendado ou de outra transportadora: fica em espera.
  - Lacre diferente do esperado: bloqueado. Carregado sem lacre: bloqueado (configurável).
  - Sem vaga livre: fica na portaria e aparece nos alertas.

### 4. Movimentações de pátio
- Tarefa para o manobrista: da vaga para a doca, da doca para a vaga ou entre vagas. O destino fica reservado enquanto a tarefa está aberta.
- Doca sugerida: livre, não bloqueada, não reservada, do sentido correto (conforme o agendamento; sem agendamento, carregado = descarregar, vazio = carregar), refrigerada se o veículo traz carga refrigerada e, de preferência, a doca do seu agendamento.
- O manobrista pega a tarefa (começa a contar o tempo dele) e confirma lendo o veículo, a origem e o destino.
- Movimentações sem tarefa são permitidas ou não conforme a configuração; ficam registradas do mesmo jeito.
- Exceções:
  - Doca ocupada, reservada para outro veículo ou bloqueada.
  - Doca de outro sentido (entrada vs saída).
  - Veículo bloqueado ou em espera: não vai para a doca (pode, sim, ser movido entre vagas).
  - O veículo não está onde o sistema diz: é recusado com o local registrado; corrige-se com `yard.correct_location` e motivo (nada é apagado).
  - Doca ou vaga errada: sem motivo, é recusada; com motivo, fica como exceção e o destino real é validado do mesmo jeito.
  - Tarefa pega por outra pessoa.
  - Bloqueio de doca com movimentações a caminho: são canceladas com motivo.

### 5. Lacres
- Conferir (comparar o lido com o registrado; se não coincidir, bloqueia), aplicar lacre novo ao fechar a carga, retirar ao descarregar, informar lacre rompido (bloqueia).
- Exceções: lacre diferente, rompido, ausente ao sair carregado.

### 6. Saída pela portaria (check-out)
- Vazio: sai sem lacre.
- Carregado: só com a carga fechada, o lacre registrado e o lacre lido igual ao registrado.
- Carregado com o mesmo que trouxe (recusa ou devolução sem descarregar): pede motivo.
- O agendamento deve estar fechado, ou é fechado na saída se a configuração permitir.
- As tarefas pendentes do veículo são canceladas na saída; libera a vaga ou a doca.
- Exceções: bloqueado, sem lacre, lacre diferente, carga aberta, agendamento ativo.

### 7. Tempos e alertas
- Permanência (dwell): da chegada até agora ou até a saída.
- Estadia: tempo livre da transportadora (geral ou por transportadora); corre desde a chegada, ou desde o horário do agendamento se chegou antes.
- Alertas: permanência longa, estadia correndo, agendamento que não chegou, bloqueados, em espera, sem vaga, veículo errado na doca, veículo em doca diferente da do agendamento, agendamento concluído com veículo na doca, doca bloqueada com veículo dentro.
- Marcação de no-show em lote (`yard.mark_no_shows`) para rodar no fim do turno ou por tarefa agendada.

## Configurações (multinível: organização → armazém)

| Configuração | Padrão | Para quê |
|---|---|---|
| `yard.appointment_early_minutes` | 60 | Tolerância de chegada antecipada |
| `yard.appointment_late_minutes` | 30 | Tolerância de chegada atrasada e limite de no-show |
| `yard.off_window_action` | wait | Fora do horário ou outro dia: allow / wait / reject |
| `yard.walk_in_action` | wait | Sem agendamento: allow / wait / reject |
| `yard.require_seal_when_loaded` | true | Carregado sem lacre fica bloqueado |
| `yard.allow_unplanned_moves` | true | Movimentações sem tarefa |
| `yard.close_appointment_on_checkout` | false | A saída fecha o agendamento ou o exige fechado |
| `yard.dwell_alert_hours` | 48 | Alerta de permanência longa |
| `yard.detention_free_hours` | 2 | Tempo livre antes da estadia |
| `yard.detention_free_hours_by_carrier` | {} | Tempo livre por código de transportadora |

## Ligação com o carregamento do caminhão

O módulo de cargas (outro bloco) não depende deste, nem o contrário. O contrato é por número de carreta e texto:

- `yard.load_update { warehouseCode, number, carrierCode?, loadReference, status: loading | closed | none }`.
- Ao fechar (`closed`), o veículo fica carregado; a saída exige lacre registrado e que o lido coincida.
- Enquanto estiver `loading`, a saída é recusada por carga aberta.

Na integração, o fechamento da carga deveria chamar `ctx.call('yard.load_update', ...)` dentro da sua transação.

## Fontes públicas consultadas

1. Oracle E-Business Suite, Yard Management (conceitos: áreas, spots, veículo por SCAC + número, gate in/out, moves, lacres, estadia, exceções): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm
2. Infor Yard Management, Gate management (dados registrados na portaria, atribuição de destino, tarefa direcionada ao motorista): https://docs.infor.com/yms/2021.x/en-us/ymsug/bci1586444674849.html
3. Inbound Logistics, "YMS Update: Turning Yards Into Strategic Ground" (visibilidade, dwell, estadia, programação de docas, tarefas do jockey): https://www.inboundlogistics.com/articles/yms-update-turning-yards-into-strategic-ground/
4. FarEye, "What is detention time in trucking" (tempo livre típico de 1 a 2 horas, causas): https://fareye.com/resources/blogs/what-is-detention-trucking-time
5. DHL, "Demurrage, detention and storage charges" (diferença entre demurrage/detention e tempo livre em contêineres): https://www.dhl.com/gb-en/home/global-forwarding/freight-forwarding-education-center/demurrage-detention-and-storage-charges.html

Foram usadas só para entender os processos. O design, os nomes e o código são próprios.

## Matriz de lacunas

Base: commit `4703d90` (ponto de partida da branch `bloque-patio`), em que `yard.ts` tinha só `dock.schedule`, `dock.update`, `view.dock_schedule` e cross-dock. Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Áreas de pátio (entrada, saída, estacionamento, vazios, lavagem) | falta | atende | `yard.area_create`; teste "crea áreas, cajones y puertas…" |
| Vagas com código, refrigeradas | falta | atende | `yard.slot_create`; mesmo teste |
| Código de vaga que coincide com endereço / repetido | falta | atende | mesmo teste (`Ya hay ubicaciones`, `repetidos`) |
| Arquivar vaga ocupada / reservada | falta | atende | `yard.slot_archive`; teste "un cajón con equipo no se archiva" |
| Docas com sentido e refrigeradas | parcial (doca = endereço) | atende | `yard.door_set`; teste de configuração |
| Doca bloqueada / liberada | falta | atende | `yard.door_block`, `yard.door_unblock`; testes "bloquear una puerta…" |
| Bloqueio cancela movimentações a caminho | falta | atende | teste "bloquear una puerta cancela lo que iba hacia ella" |
| Agendamento com veículo e lacre esperados | parcial (sem esperado) | atende | `dock.schedule` + migração 060 |
| Entrada com agendamento, que fica ativo | parcial (manual com dock.update) | atende | `yard.check_in`; teste "con cita a tiempo" |
| Veículo já dentro do pátio | falta | atende | índice único + teste "el mismo equipo no entra dos veces" |
| Mesmo número de outra transportadora | falta | atende | mesmo teste |
| Sem agendamento: permitir / espera / recusa | falta | atende | teste "sin cita: según el ajuste…" |
| Agendamento atrasado / antecipado / de outro dia com tolerância | falta | atende | teste "cita tarde, temprano o de otro día…" |
| Agendamento cancelado ou já usado | falta | atende | teste "una cita ya usada, cancelada…" |
| Veículo diferente do agendado | falta | atende | teste "llega un equipo distinto al de la cita" |
| Lacre diferente do esperado / carregado sem lacre | falta | atende | teste "sello distinto al esperado…" |
| Refrigerado para vaga com energia | falta | atende | teste "refrigerado prefiere cajón con corriente" |
| Sem vaga livre | falta | atende (fica na portaria + alerta `no_slot`) | `view.yard_alerts`; coberto pelo código, sem teste dedicado |
| Tarefa do manobrista com doca sugerida e reserva | falta | atende | `yard.move_request` auto; teste "sugiere la puerta de la cita…" |
| Pegar tarefa / tarefa de outro | falta | atende | `yard.move_claim`; mesmo teste |
| Doca ocupada / bloqueada / de outro sentido | falta | atende | teste "puerta ocupada, bloqueada o de otra dirección" |
| Bloqueado ou em espera não vai para a doca | falta | atende | mesmo teste |
| Veículo que não está onde o sistema diz + correção | falta | atende | teste "equipo que no está donde dice…" |
| Doca errada (com e sem motivo) | falta | atende | teste "puerta equivocada…" |
| Movimentação sem tarefa (permitida ou não) | falta | atende | teste "movimiento sin tarea…" |
| Veículo errado na doca de um agendamento ativo | falta | atende | mesmo teste (alerta `wrong_equipment_at_door`) |
| Veículo em doca diferente da do agendamento | falta | atende | mesmo teste (alerta `appointment_door_mismatch`) |
| Lacres: conferir, aplicar, retirar, rompido | falta | atende (rompido sem teste dedicado) | `yard.seal_record`; testes de saída |
| Mudança carregado/vazio | falta | atende | `yard.set_load_state` |
| Ligação com a carga por número de carreta | falta | atende (contrato por texto) | `yard.load_update`; teste "carga de salida…" |
| Saída de bloqueado | falta | atende | teste "retenido no sale…" |
| Saída carregado com o que trouxe | falta | atende | mesmo teste |
| Saída com agendamento ativo / fechamento automático | falta | atende | testes de saída |
| Saída com carga aberta / sem lacre / lacre diferente | falta | atende | teste "carga de salida…" |
| Agendamento concluído com veículo na doca | falta | atende | teste "retenido no sale…" (alerta) |
| Permanência e estadia por transportadora | falta | atende | `view.yard_equipment`; teste "estancia larga y detención…" |
| No-show: alerta e marcação | parcial (manual) | atende | `yard.mark_no_shows`; teste "cita que no llegó…" |
| Log imutável do pátio | falta | atende | teste "la bitácora del patio no se puede borrar…" |
| Isolamento por organização | n/a | atende | teste "otra organización no ve el patio" |
| Permissões: portaria vs supervisor vs operador | falta | atende | teste "un patiero no puede cambiar la configuración" |
| Tela de pátio (mapa, alertas, ações) | falta | atende | `apps/web/src/pages/Patio.tsx`, rota `/patio`, e2e `pantallas.spec.ts` |
| RF Portaria e Mover carreta | falta | atende | `ui.ts` (`yard_check_in`, `yard_move`); teste "pantallas RF del patio" |

## Pendente (com honestidade)

- **Cavalo mecânico e carreta em conjunto / drop and hook**: hoje cada unidade é registrada separadamente; não há ligação "este cavalo trouxe esta carreta" nem saída "bobtail" do cavalo vinculada à entrada.
- **Inspeção de entrada** (checklist da unidade: pneus, assoalho, odor, temperatura do reefer) com fotos: não existe; só é possível bloquear com motivo.
- **Lavagem**: a área existe, mas não há tarefa de lavagem nem estado "lavado/pendente de lavar" do veículo.
- **Cobrança de estadia**: é calculada, mas não gera cobrança no módulo de cobrança 3PL nem fatura para a transportadora.
- **Mapa gráfico** com coordenadas: a tela é uma lista por área e doca, como foi pedido.
- **Pátio compartilhado entre armazéns** e transferências entre pátios.
- **Importação em massa** de áreas, vagas e docas: ficou de fora para não conflitar com a ordem de carga da migração; hoje são cadastradas por comando (o de vagas aceita uma lista).
- **Reservar docas por agendamento com horário** (o agendamento valida conflitos; a sugestão de doca não olha os agendamentos futuros dessa doca, só se está livre agora).
- **Integração real com o módulo de cargas**: falta o fechamento da carga chamar `yard.load_update`.
- **Dados de demonstração** do pátio em `demo/seed.ts`.
