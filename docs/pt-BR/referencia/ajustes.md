# Catálogo de configurações (configuração em vários níveis)

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> **Gerado a partir do código** (`defineSetting(...)` em `apps/server/src`) com `pnpm docs:generate`. Não edite à mão: é reescrito sozinho e o CI falha se ficar desatualizado.
>
> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

Configurações: 153. Cada uma tem um valor padrão e pode ser mudada nos níveis que admite. Ao resolver, vale o nível mais específico que tiver valor, nesta ordem: item no armazém → item → classe → família → endereço → tipo de endereço → zona → depositante → armazém → organização → valor padrão. São mudadas com o comando `setting.set` (tela Configurações) e cada mudança fica na auditoria.
Como é usado: [manual de administração](../manuales/administracion/estandar.md); como adicionar um: [manual técnico, 17.3](../../manuales/tecnico/estandar.md#173-un-ajuste).

## ai

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `ai.allow_user_choice` | Cada pessoa pode escolher seu provedor de IA | sim/não | `false` | organização | Se estiver ativado, cada pessoa pode escolher provedor e modelo no painel do assistente. |
| `ai.api_key_env` | Variável de ambiente com a chave do provedor | texto | `""` | organização | Só o NOME da variável (por exemplo, AI_KEY_MI_EMPRESA), nunca a chave. Vazio = ANTHROPIC_API_KEY ou AI_API_KEY. |
| `ai.base_url` | Endereço do provedor compatível com OpenAI | texto (até 300 caracteres) | `""` | organização | Por exemplo, http://ollama.interno:11434/v1. Deve estar em AI_URLS_PERMITIDAS do servidor. Vazio = AI_BASE_URL. |
| `ai.daily_limit_org` | Mensagens ao assistente por organização por dia | inteiro (≥ 0, ≤ 10000000) | `2000` | organização | Limite de toda a organização em 24 horas. |
| `ai.daily_limit_user` | Mensagens ao assistente por pessoa por dia | inteiro (≥ 0, ≤ 100000) | `200` | organização | Quantas mensagens cada pessoa pode enviar em 24 horas. Controla o custo do provedor. |
| `ai.enabled` | Assistente de IA | sim/não | `false` | organização | Permite perguntas em linguagem natural e propostas de comandos. Requer configurar o provedor no servidor. |
| `ai.minute_limit_user` | Mensagens ao assistente por pessoa por minuto | inteiro (≥ 1, ≤ 1000) | `20` | organização | Limite de rajada: quantas mensagens (e bloqueios) cada pessoa pode enviar em 60 segundos. |
| `ai.model` | Modelo do assistente | texto (até 120 caracteres) | `""` | organização | Nome do modelo. Vazio = o do servidor (com Anthropic: claude-opus-5-5). |
| `ai.prod_confirmation` | Confirmação extra do assistente em produção | um de: `escribir`, `aprobacion` | `"escribir"` | organização | "escribir": a pessoa digita CONFIRMAR antes de executar. "aprobacion": é criada uma solicitação que outra pessoa aprova. |
| `ai.provider` | Provedor do assistente de IA | um de: `servidor`, `anthropic`, `openai-compatible`, `simulado` | `"servidor"` | organização | "servidor" usa o que foi configurado por quem instalou (AI_PROVIDER). Também: anthropic, openai-compatible (OpenAI, Ollama, vLLM, llama.cpp) ou simulado. |
| `ai.send_data_external` | Autorizo enviar dados para um provedor externo de IA | sim/não | `false` | organização | Se o provedor estiver fora do seu servidor ou da sua rede, o assistente só funciona com isto ativado. Com um modelo local (Ollama na sua rede), não é necessário. |

## count

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `count.accuracy_tolerance_pct` | Tolerância para acurácia (IRA, %) | número (≥ 0, ≤ 100) | `0` | item no armazém, item, classe, família, armazém, organização | Uma linha contada conta como exata se a diferença dela não passar desta porcentagem do que o sistema dizia. |
| `count.event_triggers` | Eventos que disparam contagem | lista de um de: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | `["empty_on_pick","zero_balance","pick_variance","below_min"]` | zona, armazém, organização | Quais eventos criam uma contagem do endereço: vazio ao separar, saldo zerado, abaixo do mínimo ou diferença na separação. |
| `count.recount_by_other_person` | Recontagem por outra pessoa | sim/não | `true` | zona, armazém, organização | Se estiver ativo, a recontagem de uma diferença é feita por uma pessoa diferente de quem contou primeiro. |
| `count.recount_tolerance_units` | Diferença que pede recontagem | número (≥ 0) | `0` | item no armazém, item, classe, família, armazém, organização | Se uma contagem diferir do sistema em mais do que estas unidades, pede-se uma segunda contagem antes de ajustar. |
| `count.recount_tolerance_value` | Diferença em valor que pede recontagem | número (≥ 0) | `0` | item no armazém, item, classe, família, armazém, organização | Se a diferença valer mais do que este valor, pede-se recontagem mesmo que esteja dentro da tolerância em unidades (0 = não é usado). |

## devices

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `devices.ack_timeout_seconds` | Tempo para um equipamento confirmar uma ordem (segundos) | inteiro (≥ 5, ≤ 86400) | `120` | armazém, organização | Se o equipamento não confirmar (ack) uma ordem neste tempo, a ordem é marcada como vencida e abre-se uma exceção para revisá-la. |
| `devices.label_printer` | Impressora de etiquetas (código do equipamento) | texto (até 64 caracteres, padrão `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | endereço, zona, depositante, armazém, organização | Equipamento do tipo impressora que imprime as etiquetas de caixa. Vazio = nenhuma. Pode ser definido por armazém, zona, estação (endereço) ou depositante. |
| `devices.light_module` | Módulo de luzes (pick-to-light) | texto (até 64 caracteres, padrão `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | endereço, zona, armazém, organização | Equipamento de luzes que acende no endereço ao liberar a separação. É definido por zona ou por endereço (estação). Vazio = sem luzes. |
| `devices.print_on_pack_close` | Imprimir a etiqueta ao fechar a caixa | sim/não | `false` | depositante, armazém, organização | Ao fechar uma caixa de embalagem, a etiqueta dela é enviada para a impressora configurada em devices.label_printer. |
| `devices.robot_fleet` | Frota de robôs (código do equipamento) | texto (até 64 caracteres, padrão `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | zona, armazém, organização | As tarefas de ressuprimento e de movimentação que saem desta zona são enviadas à frota de robôs em vez de a uma pessoa. Vazio = sem robôs. |
| `devices.sorter` | Sorter de saída (código do equipamento) | texto (até 64 caracteres, padrão `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | zona, armazém, organização | Ao fechar uma caixa ou lê-la no túnel da esteira, este sorter recebe o pedido de desviá-la para a sua faixa. Vazio = sem sorter. |
| `devices.sorter_lanes` | Faixas do sorter por transportadora | objeto | `{}` | armazém, organização | Faixa de cada transportadora (pelo código dela) no sorter, por exemplo {"DHL": "3", "*": "9"}. "*" é a faixa das demais; sem faixa, a caixa vai para a faixa de exceções "EXC". |

## flows

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `flows.publish_requires_approval` | Publicar fluxos e macros pede aprovação | sim/não | `false` | organização | Se estiver ativo, publicar ou voltar atrás um fluxo do coletor ou um comando composto precisa da aprovação de outra pessoa. |

## inbound

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `inbound.allow_keyed_entry` | Permitir digitar o código se não ler | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Se o código de barras não ler, é possível digitar o SKU. Fica registrado para reetiquetar ou reclamar com o fornecedor. |
| `inbound.appointment_policy` | Chegadas sem agendamento | um de: `none`, `warn`, `approve` | `"warn"` | depositante, armazém, organização | none = não verifica; warn = é recebido e fica registrado; approve = receber sem agendamento precisa de aprovação. |
| `inbound.arrival_tolerance_minutes` | Tolerância de chegada (minutos) | inteiro (≥ 0) | `30` | armazém, organização | Minutos antes ou depois do agendamento em que a chegada conta como no prazo. |
| `inbound.crossdock_mode` | Oferecer cross-dock ao receber | um de: `off`, `suggest` | `"suggest"` | item no armazém, item, classe, família, depositante, armazém, organização | suggest = ao receber algo que um pedido espera, oferece-se mandá-lo direto para a preparação; off = não se oferece. |
| `inbound.min_remaining_shelf_life_days` | Validade mínima ao receber (dias) | inteiro (≥ 0, ≤ 3650) | `0` | item no armazém, item, classe, família, depositante, armazém, organização | Dias de validade que um lote deve ter ao ser recebido. Se vencer antes, o recebimento é rejeitado. |
| `inbound.min_shelf_life_days` | Validade mínima para receber (dias) | inteiro (≥ 0) | `0` | item no armazém, item, classe, família, depositante, armazém, organização | Lotes que vencem antes desta quantidade de dias não são recebidos como disponíveis. 0 = não verifica (o que está vencido nunca é recebido). |
| `inbound.over_receipt_action` | O que fazer ao receber a mais | um de: `approve`, `reject` | `"approve"` | item no armazém, item, classe, família, depositante, armazém, organização | Quando a tolerância de recebimento a mais é ultrapassada: approve = pede aprovação de outra pessoa; reject = não é recebido. |
| `inbound.over_receipt_tolerance_pct` | Tolerância de recebimento a mais (%) | número (≥ 0, ≤ 100) | `0` | item no armazém, item, classe, família, depositante, armazém, organização | Quanto pode ser recebido acima do esperado no ASN antes de pedir aprovação. |
| `inbound.putaway_abc_zones` | Zonas de endereçamento por giro (ABC) | objeto | `{}` | item no armazém, item, classe, família, depositante, armazém, organização | Zonas onde se procura primeiro de acordo com a classe ABC do item (por unidades separadas em 90 dias ou o atributo abc_class). Exemplo: {"A":["PICK"],"B":["STO"],"C":["ALTO"]}. Vazio = não é usado. |
| `inbound.putaway_bulky_m3` | Volume a partir do qual uma unidade é volumosa (m³) | número (> 0) | `0.5` | item no armazém, item, classe, família, armazém, organização | Uma unidade com este volume ou mais é endereçada primeiro em endereços de chão (bulk). |
| `inbound.putaway_ergonomics` | Endereçamento ergonômico | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Volumosos no chão, pesados em níveis baixos e os da classe A na zona de ouro (requer a altura a partir do chão dos endereços). |
| `inbound.putaway_fill_preference` | Preenchimento ao endereçar | um de: `sequence`, `partial_first`, `empty_first` | `"sequence"` | item no armazém, item, classe, família, depositante, armazém, organização | Com a estratégia "qualquer um com capacidade": sequence = na ordem do percurso; partial_first = primeiro os que já têm algo (fecha buracos e libera posições completas); empty_first = primeiro os vazios. |
| `inbound.putaway_golden_zone_cm` | Zona de ouro (cm a partir do chão) | objeto | `{"min":70,"max":140}` | zona, armazém, organização | Alturas da base do endereço que ficam entre a cintura e os ombros. Ali é endereçado primeiro o que mais é separado (classe A). |
| `inbound.putaway_overflow_location` | Endereço de transbordo | texto (até 64 caracteres) | `""` | armazém, organização | Código do endereço para onde vai o que foi recebido quando não há lugar na armazenagem. Vazio = a tarefa fica sem destino e é avisado. |
| `inbound.putaway_release` | Liberação do endereçamento | um de: `immediate`, `manual` | `"immediate"` | depositante, armazém, organização | immediate: o endereçamento pode ser trabalhado assim que é recebido. manual: o supervisor revisa a prévia e o libera. |
| `inbound.putaway_staging_location` | Endereço intermediário de endereçamento | texto (até 64 caracteres) | `""` | item no armazém, item, classe, família, depositante, armazém, organização | Código do endereço intermediário para o endereçamento em duas etapas. |
| `inbound.putaway_strategy` | Estratégia de endereçamento | lista de um de: `fixed_location`, `consolidate_lot`, `consolidate`, `empty_location`, `any_location` (mínimo 1) | `["fixed_location","consolidate","empty_location"]` | item no armazém, item, classe, família, zona, depositante, armazém, organização | Ordem de preferência para sugerir endereço: endereço fixo, consolidar com o mesmo lote, consolidar com o mesmo item, primeiro endereço vazio ou qualquer um com capacidade. |
| `inbound.putaway_two_step` | Endereçamento em duas etapas | sim/não | `false` | item no armazém, item, classe, família, depositante, armazém, organização | Primeiro é levado para uma zona intermediária (por exemplo, em frente ao corredor) e depois para o endereço final. |
| `inbound.putaway_zone_codes` | Zonas preferidas de endereçamento | lista de texto | `[]` | item no armazém, item, classe, família, depositante, armazém, organização | Códigos de zona onde são buscados endereços para este item ou classe (vazio = qualquer uma de armazenagem). |
| `inbound.qa_inspection` | Inspeção de qualidade ao receber | objeto | `{"required":false,"sampleMode":"percent","sampleValue":10}` | item no armazém, item, classe, família, depositante, armazém, organização | Se required for true, o que for recebido fica bloqueado (quarentena) até que a qualidade dê o parecer. A amostra é uma porcentagem ou uma quantidade fixa. |
| `inbound.qa_inspection_by_supplier` | Inspeção de qualidade por fornecedor | lista de objetos | `[]` | armazém, organização | Regras por fornecedor. Prevalecem sobre depositante, armazém e organização; perdem para uma regra aplicada no item ou na classe dele. |
| `inbound.receive_to_quarantine` | Receber em quarentena | sim/não | `false` | item no armazém, item, classe, família, depositante, armazém, organização | Se estiver ativo, o que for recebido entra com estado quarentena até que o controle de qualidade o libere. |
| `inbound.require_temperature` | Pedir temperatura ao receber | sim/não | `false` | item no armazém, item, classe, família, armazém, organização | Função própria do item ou da classe dele: ao receber, é preciso registrar a temperatura (cadeia fria). |
| `inbound.short_shelf_life_action` | O que fazer com validade curta | um de: `reject`, `quarantine`, `approve` | `"reject"` | item no armazém, item, classe, família, depositante, armazém, organização | reject = não é recebido; quarantine = entra bloqueado para a qualidade; approve = é recebido com aprovação. |
| `inbound.temperature_out_of_range_action` | O que fazer com temperatura fora da faixa | um de: `reject`, `quarantine` | `"reject"` | item no armazém, item, classe, família, armazém, organização | reject = não é recebido (é recusado na doca); quarantine = entra bloqueado para que a qualidade dê o parecer. |
| `inbound.temperature_range_c` | Faixa de temperatura ao receber (°C) | objeto ou vazio (null) | `null` | item no armazém, item, classe, família, armazém, organização | Temperatura aceitável ao receber, por exemplo {"min":0,"max":5} para refrigerados. Vazio = não verifica. |
| `inbound.unexpected_item_action` | Item que não está no documento | um de: `reject`, `approve`, `accept` | `"reject"` | depositante, armazém, organização | reject = não é recebido; approve = é recebido com aprovação; accept = é recebido e fica como divergência. |
| `inbound.unknown_item_location` | Endereço de pendências (item desconhecido) | texto (até 64 caracteres) | `""` | armazém, organização | Código do endereço onde fica o que chega sem cadastro. Vazio = fica na doca. |

## inventory

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `inventory.adjust_approval_threshold_units` | Limite de aprovação de ajustes (unidades) | número (≥ 0) | `50` | item no armazém, item, classe, família, armazém, organização | Ajustes ou correções maiores que esta quantidade precisam da aprovação de outra pessoa. |
| `inventory.adjust_approval_threshold_value` | Limite de aprovação de ajustes (valor) | número (≥ 0) | `10000` | item no armazém, item, classe, família, armazém, organização | Ajustes ou diferenças de contagem com valor maior que este montante precisam da aprovação de outra pessoa (nível 1). |
| `inventory.correction_window_hours` | Janela de correção sem aprovação (horas) | número (≥ 0) | `12` | armazém, organização | Tempo em que quem registrou uma movimentação pode corrigi-la sem a aprovação de outra pessoa. |
| `inventory.high_approval_threshold_units` | Limite de aprovação de nível 2 (unidades) | número (≥ 0) | `500` | item no armazém, item, classe, família, armazém, organização | Acima desta quantidade, quem aprova também precisa da permissão approval.high_value (por exemplo, a gerência). |
| `inventory.high_approval_threshold_value` | Limite de aprovação de nível 2 (valor) | número (≥ 0) | `100000` | item no armazém, item, classe, família, armazém, organização | Acima deste valor, quem aprova também precisa da permissão approval.high_value. |
| `inventory.location_owner_codes` | Depositantes que podem guardar no endereço | lista de texto | `[]` | endereço, zona, armazém, organização | Códigos de depositante cujo estoque pode entrar nesta zona ou endereço (por exemplo, a loja de um lojista). Vazio = qualquer depositante (por exemplo, a doca compartilhada). |
| `inventory.move_fast_path` | Caminho rápido ao mover | sim/não | `true` | armazém, organização | Se estiver ativo, uma movimentação comum (sem lote, série, bloqueios nem regras especiais) é registrada em uma única chamada ao banco, muito mais rápido no coletor. Os casos especiais seguem pelo caminho normal com as mesmas validações. Desative em um armazém só se o suporte pedir para investigar um problema. |
| `inventory.release_requires_other_person` | Liberar bloqueios: outra pessoa | sim/não | `true` | armazém, organização | Quem aplica um bloqueio ou manda estoque para quarentena, inspeção ou bloqueado não pode liberá-lo; outra pessoa libera. |
| `inventory.require_reason_catalog` | Exigir motivo do catálogo nos ajustes | sim/não | `false` | armazém, organização | Se estiver ativo, um ajuste só aceita motivos cadastrados no catálogo (não texto livre). |
| `inventory.unit_cost` | Custo unitário para valorizar diferenças | número (≥ 0) | `0` | item, classe, família, depositante, organização | Custo (ou preço) por unidade base com que são valorizados ajustes e diferenças de contagem. Pode ser definido por item, classe ou depositante. |

## item

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `item.catch_weight_capture` | Registro de peso real | um de: `required`, `optional` | `"required"` | item no armazém, item, classe, família, depositante, armazém, organização | Para itens de peso variável: se o peso real é obrigatório ao receber e ao separar, ou se é usado o nominal quando ele não é informado. |
| `item.catch_weight_tolerance_pct` | Tolerância de peso variável (%) | número (≥ 0, ≤ 100) | `10` | item no armazém, item, classe, família, depositante, armazém, organização | Quanto o peso real por unidade pode variar em relação ao peso nominal do item antes de rejeitar o registro. |
| `item.this_side_up` | A unidade não vai deitada | sim/não | `false` | item no armazém, item, classe, família, armazém, organização | Se estiver ativo, a unidade só gira sobre a própria base (este lado para cima). As caixas usam a marcação da própria embalagem e os paletes nunca são deitados. |

## kit

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `kit.allow_create_with_shortage` | Criar ordens de montagem com faltas | sim/não | `false` | depositante, armazém, organização | Se estiver ativo, uma ordem de montagem é criada mesmo que hoje os componentes não sejam suficientes (com aviso). Se não, é recusada com a lista de faltas. |

## labor

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `labor.indirect_reasons` | Motivos de tempo indireto | lista de texto (1 a 40 caracteres) (mínimo 1, máximo 40) | `["junta","limpieza","espera","capacitacion","mantenimiento","descanso","otro"]` | armazém, organização | Motivos válidos para registrar tempo que não é de tarefas. |
| `labor.max_gap_minutes` | Limite para estimar o tempo de tarefas sem início (minutos) | número (≥ 1, ≤ 240) | `30` | armazém, organização | Se uma tarefa foi confirmada sem ter sido pega antes, o tempo dela é estimado a partir da atividade anterior, até este limite. |
| `labor.shifts` | Turnos | lista de objetos (mínimo 1, máximo 10) | `[{"code":"T1","start":"06:00","end":"14:00"},{"code":"T2","start":"14:00","end"…` | armazém, organização | Turnos do armazém com hora de início e fim (hora local). Um turno pode atravessar a meia-noite (22:00 a 06:00). |

## load

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `load.allow_partial_orders` | Carregar pedidos separados pela metade | sim/não | `false` | depositante, armazém, organização | Se estiver ativo, é possível carregar um pedido que não foi separado por completo (o que falta fica pendente). Se não, o pedido deve estar separado e embalado por completo. |
| `load.capacity_rule` | Capacidade do veículo excedida | um de: `warn`, `block` | `"block"` | armazém, organização | O que fazer quando o que foi atribuído a uma carga passa do peso, volume ou posições de palete do veículo: avisar ou bloquear. |
| `load.require_seal` | Exigir lacre ao fechar a carga | sim/não | `true` | armazém, organização | Se estiver ativo, uma carga só é fechada com número de lacre (os utilitários de entrega às vezes não têm). |
| `load.seal_pattern` | Formato do número do lacre | texto (1 a 100 caracteres) | `"^[A-Z0-9-]{4,20}$"` | armazém, organização | Expressão regular que o número do lacre deve cumprir (por padrão, de 4 a 20 letras maiúsculas, números ou hífens). |
| `load.stop_sequence_rule` | Sequência de paradas ao carregar | um de: `off`, `warn`, `block` | `"warn"` | armazém, organização | A última entrega vai lá no fundo do caminhão. Se algo de uma parada anterior for carregado enquanto faltam contêineres de uma posterior: não verificar, avisar ou bloquear. |

## location

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `location.capacity_requires_item_data` | Exigir peso e medidas para validar a capacidade | sim/não | `false` | item no armazém, item, classe, família, endereço, zona, armazém, organização | Se estiver ativo e o endereço tiver limite de peso, volume ou paletes, é recusado o item que não tiver esse dado no cadastro. Se não, o item sem o dado não conta para esse limite. |
| `location.enforce_storage_groups` | Respeitar grupos de armazenagem | sim/não | `true` | item no armazém, item, classe, família, endereço, zona, armazém, organização | Se estiver ativo, aplicam-se as restrições de grupos por zona ou endereço (somente / não aceita) e a matriz de compatibilidade entre grupos (seco e úmido, alérgenos, químicos e alimentos...). |
| `location.enforce_temperature_class` | Respeitar classe de temperatura | sim/não | `true` | item no armazém, item, classe, família, endereço, zona, armazém, organização | Se estiver ativo, um item refrigerado ou congelado só é guardado em endereços da mesma classe de temperatura (e um de temperatura ambiente não vai para a câmara). |
| `location.fit_check` | Verificar se a unidade cabe | sim/não | `true` | item no armazém, item, classe, família, endereço, tipo de endereço, zona, armazém, organização | Se estiver ativo, a unidade que entra (unidade, caixa ou palete) deve caber na altura livre, largura e profundidade do endereço. Só é verificado quando o endereço tem alguma medida e o item ou a embalagem dele têm as suas. |
| `location.fit_clearance_cm` | Folga acima da carga (cm) | número (≥ 0, ≤ 100) | `0` | endereço, tipo de endereço, zona, armazém, organização | Espaço livre que deve ficar entre o topo da carga e a longarina de cima. 0 = as medidas do endereço já são livres (as geradas por rack.create já descontam longarina e folga). |
| `location.hazmat_requires_approved_location` | Perigosos só em endereços aptos | sim/não | `false` | item no armazém, item, classe, família, zona, armazém, organização | Se estiver ativo, um item com classe de risco só é guardado em endereços marcados como aptos para perigosos. |
| `location.heavy_item_kg` | Peso a partir do qual um item é pesado (kg) | número (> 0, ≤ 5000) | `23` | item no armazém, item, classe, família, armazém, organização | Uma unidade (unidade base) que pesa isto ou mais é considerada pesada: o endereçamento a manda para níveis baixos e, se for configurada uma altura ou um nível máximo, não é aceita mais acima. |
| `location.heavy_max_floor_height_cm` | Altura máxima para pesados (cm) | número (≥ 0, ≤ 5000) | `0` | item no armazém, item, classe, família, zona, armazém, organização | Um item pesado não é guardado em endereços cuja base esteja acima desta altura a partir do chão (a do endereço ou a do nível dele no porta-paletes). Um supervisor pode autorizar uma exceção. 0 = sem limite. |
| `location.heavy_max_level` | Nível máximo para pesados | inteiro (≥ 0, ≤ 30) | `0` | item no armazém, item, classe, família, tipo de endereço, zona, armazém, organização | Um item pesado (veja "Peso a partir do qual um item é pesado") não é guardado acima deste nível do porta-paletes (1 = o de baixo). Complementa a altura máxima em cm. 0 = sem limite. |
| `location.max_load_height_cm` | Altura máxima de empilhamento (cm) | número (≥ 0, ≤ 1000) | `0` | item no armazém, item, classe, família, endereço, tipo de endereço, zona, armazém, organização | Um palete (incluindo o palete vazio) não pode medir mais do que isto, mesmo que o endereço tenha espaço. É uma norma de estabilidade: um supervisor pode autorizar uma exceção. 0 = sem limite. |
| `location.max_unit_kg_by_height` | Peso máximo por altura (equipamento) | lista de objetos (máximo 20) | `[]` | endereço, tipo de endereço, zona, armazém, organização | O que a empilhadeira aguenta em cada altura (a placa de capacidade residual dela). Lista de faixas: até que altura da base do endereço (upToCm) e quanto pode levantar de uma vez (maxKg). Acima da última faixa, vale a última. Vazia = sem verificar. |
| `location.pallet_base_height_cm` | Altura do palete vazio (cm) | número (≥ 0, ≤ 50) | `15` | endereço, tipo de endereço, zona, armazém, organização | Soma-se à altura da carga quando o que entra vai sobre palete (posições de palete ou palete montado sem altura no cadastro). Se a altura do palete no cadastro do item já o inclui, não se soma de novo. |
| `location.pick_forbid_mixed_expiry` | Não misturar validades na separação | sim/não | `false` | item no armazém, item, classe, família, endereço, zona, armazém, organização | Em endereços de separação não se juntam lotes do mesmo item com validades diferentes (o separador pegaria o que estivesse à mão e o FEFO seria quebrado). Vale mesmo que o endereço permita misturar validades. |
| `location.safety_missing_data` | Se faltarem dados para verificar a segurança | um de: `ignore`, `warn`, `block` | `"warn"` | item no armazém, item, classe, família, endereço, tipo de endereço, zona, armazém, organização | O que fazer quando o endereço ou o item não têm os dados para verificar as normas (peso do item, medidas, dados da placa do porta-paletes, nível): ignore = nada, warn = avisa na resposta e deixa passar, block = não deixa passar (um supervisor pode autorizar uma exceção). |

## lpn

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `lpn.allow_mixed_items` | LPN com vários itens | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Permite que um mesmo LPN (palete ou caixa) contenha itens diferentes. Desative para exigir paletes monoproduto. |
| `lpn.allow_mixed_lots` | LPN com vários lotes do mesmo item | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Permite que um LPN contenha dois lotes do mesmo item. Farmácia e alimentos costumam desativar isso para não confundir validades. |
| `lpn.allow_mixed_owners` | LPN com mercadoria de vários depositantes | sim/não | `false` | armazém, organização | Permite que um palete (com tudo o que tem dentro) tenha estoque de dois depositantes. Em um 3PL quase nunca é permitido. |
| `lpn.label_format` | Formato da etiqueta de LPN | um de: `free`, `sscc` | `"free"` | armazém, organização | free: o código que for escaneado ou o sequencial interno; sscc: SSCC GS1 de 18 dígitos com dígito verificador (pede o prefixo de empresa GS1). |
| `lpn.sscc_company_prefix` | Prefixo de empresa GS1 (para SSCC) | texto (padrão `^(\d{6,12})?$`) | `""` | armazém, organização | O prefixo que a GS1 atribuiu à empresa (de 6 a 12 dígitos). Sem ele, não é possível gerar SSCC. |
| `lpn.sscc_extension_digit` | Dígito de extensão do SSCC | inteiro (≥ 0, ≤ 9) | `0` | armazém, organização | Primeiro dígito do SSCC (0 a 9). A empresa escolhe; serve, por exemplo, para distinguir o armazém que gerou a etiqueta. |

## outbound

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `outbound.allocation_strategy` | Estratégia de alocação | um de: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` | `"FIFO"` | item no armazém, item, classe, família, depositante, armazém, organização | Qual estoque é usado primeiro ao alocar pedidos: o que entrou primeiro (FIFO, pela data de recebimento do lote), o que vence antes (FEFO), o mais recente (LIFO), o fabricado primeiro (FMFO) ou por código de lote crescente (LOT). O cliente pode ter o próprio giro. |
| `outbound.allow_lot_swap` | Permitir separar outro lote | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Se o separador escanear um lote diferente do alocado, ele é aceito quando cumpre a estratégia (FEFO/FIFO) e a validade mínima. |
| `outbound.allow_pick_from_storage` | Separar direto da armazenagem | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Se estiver ativo, quando os endereços de separação não são suficientes, aloca-se a partir da armazenagem. |
| `outbound.allow_substitution` | Permitir substitutos na separação | sim/não | `false` | item no armazém, item, classe, família, depositante, armazém, organização | Se estiver ativo, o separador pode pegar um item substituto registrado quando falta o original. O cliente pode proibir. |
| `outbound.carton_fill_pct` | Preenchimento máximo da caixa (%) | número (≥ 10, ≤ 100) | `85` | armazém, organização | Porcentagem do volume interno da caixa usada ao sugerir caixas (deixa folga para acomodação e enchimento). |
| `outbound.min_remaining_shelf_life_days` | Validade mínima para separar (dias) | inteiro (≥ 0) | `0` | item no armazém, item, classe, família, depositante, armazém, organização | Não são alocados lotes que vençam antes desta quantidade de dias. |
| `outbound.over_pick_excess` | O que acontece com o que foi separado a mais | um de: `return_to_location`, `keep_if_customer_accepts` | `"return_to_location"` | item no armazém, item, classe, família, depositante, armazém, organização | Dentro da tolerância: o excedente volta ao endereço, ou fica no pedido se o cliente aceitar receber a mais. |
| `outbound.over_pick_tolerance_pct` | Tolerância de separação a mais (%) | número (≥ 0, ≤ 100) | `0` | item no armazém, item, classe, família, depositante, armazém, organização | Quanto pode ser separado a mais sobre o que a tarefa pede. 0 = não se aceita separar a mais. |
| `outbound.pack_scan_each` | Embalagem unidade por unidade | sim/não | `false` | item no armazém, item, classe, família, depositante, armazém, organização | Ao embalar, cada leitura conta uma única unidade (ou uma embalagem completa se o código dela for lido). Não se digitam quantidades. |
| `outbound.pack_weight_check` | Validar peso da caixa | um de: `off`, `warn`, `block` | `"block"` | depositante, armazém, organização | Compara o peso registrado ao fechar com o esperado (itens + caixa): não validar, só avisar ou bloquear. |
| `outbound.pack_weight_tolerance_pct` | Tolerância de peso da caixa (%) | número (≥ 0, ≤ 100) | `5` | depositante, armazém, organização | Diferença aceita entre o peso da balança e o peso esperado. |
| `outbound.pick_by_uom` | Separar por unidade de medida | sim/não | `false` | item no armazém, item, classe, família, depositante, armazém, organização | Divide cada linha em paletes e caixas completas (de preferência da armazenagem) e unidades soltas (de endereços de separação). |
| `outbound.require_packing` | Exigir embalagem antes de expedir | sim/não | `false` | depositante, armazém, organização | Se estiver ativo, um pedido só é expedido quando tudo o que foi separado estiver em caixas fechadas. |
| `outbound.shortage_action` | Decisão diante de falta | um de: `ship_partial`, `backorder`, `cancel_line` | `"ship_partial"` | depositante, armazém, organização | Quando uma linha não pode ser completada: expedir parcial, deixar o que falta pendente (backorder) ou cancelar a linha inteira. O cliente pode ter sua própria regra. |

## pack

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `pack.box_capacity_check` | Verificar a caixa ao fechá-la | um de: `off`, `warn`, `block` | `"block"` | depositante, armazém, organização | Ao fechar uma caixa: peso contra o máximo do tipo de caixa, volume contra o interior dela, itens que devem ir sozinhos e incompatíveis (temperatura e classe de risco). Não verificar, avisar ou bloquear. |

## pallet

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `pallet.heavy_bottom` | Pesado embaixo, frágil em cima | um de: `off`, `warn`, `block` | `"warn"` | depositante, armazém, organização | Ao colocar uma caixa em uma camada mais alta: avisar ou bloquear se pesar mais que uma caixa de baixo ou se embaixo houver algo frágil. |
| `pallet.layer_fill_pct` | Preenchimento da camada (%) | número (≥ 50, ≤ 100) | `90` | armazém, organização | Qual porcentagem da superfície do palete conta como utilizável por camada, porque caixas de medidas diferentes não se encaixam perfeitamente. |
| `pallet.limit_check` | Palete fora de altura ou peso | um de: `warn`, `block` | `"block"` | depositante, armazém, organização | O que fazer ao fechar um palete que passa da altura ou do peso máximo: só avisar ou não deixar fechar. |
| `pallet.max_height_cm` | Altura máxima do palete (cm) | número (> 0) ou vazio (null) | `null` | depositante, armazém, organização | Altura máxima de um palete carregado, incluindo o palete. Soma-se aos limites do tipo de palete e do cliente ou transportadora: vale o mais rigoroso. Vazio = sem limite próprio. |
| `pallet.max_weight_kg` | Peso máximo do palete (kg) | número (> 0) ou vazio (null) | `null` | depositante, armazém, organização | Peso máximo de um palete carregado, incluindo o palete. Vazio = sem limite próprio. |
| `pallet.mix_scope` | O que pode ir junto em um palete de saída | um de: `order`, `customer`, `any` | `"order"` | depositante, armazém, organização | order: só caixas do mesmo pedido; customer: pedidos do mesmo cliente e do mesmo endereço de entrega (palete por parada); any: qualquer pedido do armazém. |

## report

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `report.max_rows` | Máximo de linhas por relatório | inteiro (≥ 100, ≤ 200000) | `50000` | organização | Limite de linhas que um relatório personalizado devolve ou exporta. Protege o banco de consultas enormes. |
| `report.timeout_seconds` | Tempo máximo de um relatório (segundos) | inteiro (≥ 1, ≤ 20) | `15` | organização | Se a consulta demorar mais, ela é interrompida com um aviso para filtrar mais. |

## returns

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `returns.allow_without_rma` | Receber devoluções sem RMA | sim/não | `false` | depositante, armazém, organização | Se estiver ativo, uma devolução que chega sem autorização é recebida criando uma RMA "às cegas" que é revisada depois. Se não, é recusada. |
| `returns.inspection_required` | Inspecionar devoluções | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Se estiver ativo, o que for devolvido entra em quarentena até ser inspecionado. Se não, o que chega em bom estado volta direto para disponível (por exemplo, uma loja que não inspeciona). |
| `returns.require_original_order` | A RMA exige o pedido original | sim/não | `true` | depositante, armazém, organização | Se estiver ativo, toda RMA deve dizer de qual pedido expedido vem e não pode autorizar mais do que foi expedido. |
| `returns.restock_opened` | Voltar ao estoque unidades abertas | sim/não | `true` | item no armazém, item, classe, família, depositante, armazém, organização | Se estiver ativo, uma unidade devolvida com a embalagem aberta pode voltar para disponível. Desative para farmácia ou alimentos. |
| `returns.rma_valid_days` | Validade da RMA (dias) | inteiro (≥ 1) | `30` | depositante, armazém, organização | Dias que o cliente tem para que a devolução chegue ao armazém depois de autorizada. |
| `returns.unknown_serial_action` | Série que não saiu deste armazém | um de: `reject`, `quarantine` | `"reject"` | item no armazém, item, classe, família, depositante, armazém, organização | O que fazer se chegar uma série que não expedimos (ou que saiu em outro pedido): recusá-la ou recebê-la em quarentena marcada para investigar. |
| `returns.window_days` | Prazo para devolver (dias) | inteiro (≥ 0) | `30` | depositante, armazém, organização | Dias desde a expedição em que o cliente pode devolver. Fora do prazo, a RMA precisa da aprovação de outra pessoa. 0 = sem limite. |

## rules

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `rules.activation_requires_approval` | Ativar regras que bloqueiam pede aprovação | sim/não | `true` | organização | Se estiver ativo, ativar (ou alterar estando ativa) uma regra que bloqueia, pede aprovação ou pede um dado precisa da aprovação de outra pessoa. |
| `rules.enabled` | Regras próprias ativas | sim/não | `true` | organização | Chave geral: se for desligada, nenhuma regra própria (JSON ou código) é avaliada na organização. Serve para uma emergência. |
| `rules.eval_budget_ms` | Tempo máximo de avaliação de regras (ms) | inteiro (≥ 10, ≤ 5000) | `300` | organização | Tempo máximo que as regras próprias podem levar em um ponto de engate. O que passar disso é tratado como uma regra que falhou. |

## security

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `security.anomaly_max_adjustments` | Alerta: ajustes de estoque na janela | inteiro (≥ 0) | `40` | organização | Mais ajustes, correções ou aplicações de diferenças de contagem do que este número na janela geram um alerta (0 = não verificar). |
| `security.anomaly_max_archives` | Alerta: arquivamentos na janela | inteiro (≥ 0) | `20` | organização | Mais ações de arquivar (armazéns, itens, endereços, usuários...) do que este número na janela geram um alerta (0 = não verificar). |
| `security.anomaly_max_exports` | Alerta: exportações na janela | inteiro (≥ 0) | `15` | organização | Mais exportações de relatórios (Excel ou CSV) do que este número na janela geram um alerta (0 = não verificar). |
| `security.anomaly_max_failed_logins` | Alerta: acessos sem sucesso na janela | inteiro (≥ 0) | `20` | organização | Mais tentativas de login sem sucesso do que este número na janela geram um alerta (0 = não verificar). |
| `security.anomaly_max_permission_changes` | Alerta: mudanças de permissões na janela | inteiro (≥ 0) | `10` | organização | Mais alterações de usuários, perfis, alcance, chaves de API ou configurações de segurança do que este número na janela geram um alerta (0 = não verificar). |
| `security.anomaly_window_minutes` | Janela para detectar atividade anormal (minutos) | inteiro (≥ 1, ≤ 1440) | `15` | organização | Período em que são contados ajustes, arquivamentos, alterações de permissões, exportações e tentativas de entrada sem sucesso. |
| `security.bulk_archive_threshold` | Arquivamento em massa pede aprovação | inteiro (≥ 1) | `20` | organização | Arquivar mais registros que este número em uma única ação exige aprovação de outra pessoa. |
| `security.mfa_required_roles` | Perfis que exigem MFA | lista de texto | `["admin","*"]` | organização | Usuários com estes perfis devem ativar o segundo fator para operar. "*" = qualquer usuário com todas as permissões, seja qual for o nome do perfil. |
| `security.session_hours` | Duração da sessão (horas) | inteiro (≥ 1, ≤ 24) | `12` | organização | Quantas horas dura uma sessão desde que a pessoa entra ou a estende. Antes de expirar, a tela avisa e oferece continuar conectado com um único botão (WCAG 2.2.1). Se não for configurado, é usada a variável SESSION_HOURS do servidor (12 por padrão). |
| `security.session_warning_minutes` | Aviso antes de a sessão expirar (minutos) | inteiro (≥ 1, ≤ 120) | `5` | organização | Quantos minutos antes de a sessão terminar aparece o aviso para estendê-la. Cada pessoa pode pedir mais tempo de aviso em Minha conta → Acessibilidade (por exemplo, se usa leitor de tela ou acionador). |

## ui

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `ui.language` | Idioma padrão da plataforma | um de: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` ou vazio (null) | `null` | organização | Idioma das telas para quem não escolheu um no perfil: es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT ou de. null = o da instalação (VITE_IDIOMA na web, TERMINAL_IDIOMA nos coletores). Cada pessoa pode escolher o seu, a menos que a administração o tenha definido. |
| `ui.rf_speed` | Atalhos do coletor RF | objeto | `{"skipIrrelevant":true,"extrasOnDemand":true,"gs1":true,"qtyOneAuto":true,"skip…` | armazém, organização | Quais passos o coletor pula sozinho: lote, validade, série, peso e temperatura só se o item os controla (skipIrrelevant); dados de exceção atrás de "Mais dados" (extrasOnDemand); etiquetas GS1-128 que preenchem vários dados em uma leitura (gs1); quantidade 1 da tarefa sem perguntar (qtyOneAuto); quantidade da tarefa sem tela (skipPrefilledQty); escolhas com uma só opção (autoSingleChoice); pegar sozinho a próxima tarefa (chainNextTask). Pode ser alterado por fluxo em "flows". |
| `ui.rf_variants` | Variantes de telas RF | lista de objetos (máximo 50) | `[]` | armazém, organização | Muda ordem, textos, valores padrão e passos visíveis das telas RF sem quebrar o fluxo. |
| `ui.theme` | Tema visual | objeto | `{"preset":"grafito","brandName":"almacen-abierto","primary":"#1f3a4d","accent":…` | armazém, organização | Cores, nome, tamanho da letra e densidade do app. |
| `ui.theme_package` | Pacote de tema | qualquer | `null` | armazém, organização | Variáveis e CSS de aparência carregados sem recompilar (formato em docs/manuales/temas.md). Para removê-lo, use setting.clear. |

## vas

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `vas.order_defaults` | VAS de cada pedido | lista de objetos (máximo 20) | `[]` | depositante, armazém, organização | Serviços adicionados a todos os pedidos do cliente (por exemplo, etiquetar com preço). São aplicados com vas.apply_defaults ou ao fechar a embalagem. |

## yard

| Chave | Nome | Tipo | Padrão | Níveis permitidos | Descrição |
|---|---|---|---|---|---|
| `yard.allow_unplanned_moves` | Permitir movimentações sem tarefa | sim/não | `true` | armazém, organização | Se estiver ativo, o manobrista pode mover uma carreta mesmo sem tarefa; fica registrado do mesmo jeito. |
| `yard.appointment_early_minutes` | Tolerância de chegada antecipada (minutos) | inteiro (≥ 0, ≤ 1440) | `60` | armazém, organização | Quantos minutos antes do agendamento um caminhão pode chegar sem contar como fora do horário. |
| `yard.appointment_late_minutes` | Tolerância de chegada atrasada (minutos) | inteiro (≥ 0, ≤ 1440) | `30` | armazém, organização | Quantos minutos depois do agendamento um caminhão pode chegar. Passado isso, conta como atrasado e, se não chegou, como não compareceu. |
| `yard.close_appointment_on_checkout` | Fechar o agendamento ao sair | sim/não | `false` | armazém, organização | Se estiver ativo, a saída fecha o agendamento como concluído. Se não, o agendamento deve ser fechado antes e a saída é recusada. |
| `yard.detention_free_hours` | Tempo livre antes da estadia (horas) | número (≥ 0) | `2` | armazém, organização | Horas que a transportadora dá sem cobrar; passado isso, corre a estadia. É contado desde a chegada ou desde o agendamento, se chegou antes. |
| `yard.detention_free_hours_by_carrier` | Tempo livre por transportadora (horas) | objeto | `{}` | armazém, organização | Exceções ao tempo livre por código de transportadora, por exemplo {"TRANS1": 4}. |
| `yard.dwell_alert_hours` | Alerta de permanência longa (horas) | número (≥ 0) | `48` | armazém, organização | Veículo que estiver há mais que estas horas dentro do pátio aparece nos alertas. |
| `yard.off_window_action` | Chegada fora do horário ou de outro dia | um de: `allow`, `wait`, `reject` | `"wait"` | armazém, organização | O que fazer se o caminhão chegar fora da tolerância do agendamento: allow = entra normalmente, wait = entra em espera até ser liberado, reject = não entra. |
| `yard.require_seal_when_loaded` | Exigir lacre no que chega carregado | sim/não | `true` | armazém, organização | Se estiver ativo, uma carreta ou um contêiner que chega carregado e sem lacre fica bloqueado até ser revisado. |
| `yard.walk_in_action` | Chegada sem agendamento | um de: `allow`, `wait`, `reject` | `"wait"` | armazém, organização | O que fazer com um caminhão que chega sem agendamento: allow = entra normalmente, wait = entra em espera até ser liberado, reject = não entra. |
