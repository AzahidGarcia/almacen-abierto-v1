<!-- fuente: docs/DECISIONES.md 5323116b6814 -->
# Decisões de design

[Español](../DECISIONES.md) · [English](../en/DECISIONES.md) · [简体中文](../zh-CN/DECISIONES.md) · [日本語](../ja/DECISIONES.md) · **Português** · [Deutsch](../de/DECISIONES.md)

Por que o almacen-abierto é feito como é e vem configurado como vem,
e quais decisões continuam abertas para o dono do projeto. As grandes decisões de
arquitetura têm o seu ADR em [docs/adr](../adr/); aqui vai o resumo e
o que não justifica um ADR. Regra geral: **o valor padrão é o mais
seguro** e quem opera decide se o abre.

## 1. Arquitetura

| # | Decisão | Por quê | Onde |
|---|---|---|---|
| A1 | Monolito modular sobre Postgres | Instala-se em um contêiner e um banco; as transações são locais | [ADR 0001](adr/0001-monolito-modular-postgres.md) |
| A2 | Toda escrita é um comando registrado | Um único caminho de escrita: uma única superfície de segurança e rastreabilidade completa | [ADR 0002](adr/0002-registro-de-comandos.md) |
| A3 | Licença Apache-2.0 | Que qualquer um possa usá-lo, inclusive empresas que recusam copyleft | [ADR 0003](adr/0003-licencia-apache.md) |
| A4 | Segurança como eixo | Sem apagar no banco, quatro olhos, auditoria selada, CI que bloqueia | [ADR 0004](adr/0004-seguridad-como-eje.md) |
| A5 | Hono + React/Vite como PWA | Leve, uma linguagem, instalável sem lojas e com fila sem rede | [ADR 0005](adr/0005-framework-web.md) |
| A6 | Hospedagem própria com Docker Compose | Sem ficar preso a um provedor; mudar é `pg_dump`/`pg_restore` | [ADR 0006](adr/0006-hospedaje.md) |
| A7 | Fila de trabalhos e outbox no Postgres | Um evento existe se e somente se a sua alteração existe; uma peça de infraestrutura | [ADR 0007](adr/0007-worker-de-trabajos-en-postgres.md) |
| A8 | Um esquema com RLS por organização e depositante | Defesa em profundidade sem multiplicar bancos | [ADR 0008](adr/0008-esquema-unico-con-rls.md) |

## 2. Modelo de dados

**O estoque é um livro, não uma tabela que se edita.** Cada mudança de saldo
é um movimento imutável feito por `applyMovement`. Qualquer saldo é
explicado somando movimentos, e o `check.js` comprova isso. Custo: corrigir um
erro é outro movimento, não um `UPDATE`; em troca, ninguém consegue "consertar" uma
falta sem deixar rastro.

**As correções de erro humano são uma categoria própria.** `movement.correct`
cria o movimento inverso ligado ao original com a categoria `human_error`. Assim
um erro de digitação não aparece como perda nem como falta nos indicadores,
o que era uma queixa concreta de quem usa WMS comerciais.

**Nada é apagado.** Arquiva-se, cancela-se com um estado ou reverte-se. O role
do app não tem `DELETE` nem `TRUNCATE` e cada tabela tem triggers que os
recusam. Isso inclui a migração: reverter um lote arquiva o que ele criou e
devolve o estoque com movimentos inversos.

**O detalhe do LPN são os saldos com esse LPN** (não uma tabela à parte), e um
único catálogo de tipos de contêiner serve para estoque e para embalagem. Um
LPN fica em um único endereço. Detalhes em [procesos/contenedores.md](procesos/contenedores.md).

**Carregar um caminhão não movimenta estoque**: o que foi embalado continua em preparação
até a expedição; cancelar ou reabrir uma carga não deixa movimentos a reverter.
E um pedido viaja completo em uma carga (ver pendências). Detalhes em
[procesos/carga.md](procesos/carga.md).

**Campos personalizados em tabela própria** (`custom_field_value`) e não dentro de
`attributes`: não é preciso alterar tabelas de outros módulos, cada valor guarda
quem e quando, e fica isolado por depositante. Detalhes em
[procesos/administracion.md](procesos/administracion.md).

**Relatórios personalizados sem SQL do usuário**: cada fonte é um `FROM` fixo com
colunas de uma lista permitida; o usuário escolhe colunas, filtros e agrupamento.

## 3. Personalização

**O que é ajustável é uma configuração multinível**, não um valor fixo: tolerâncias,
rotação, validade mínima, temperatura, misturas. Ela é resolvida do mais específico
(item naquele armazém) ao mais geral (organização) e a tela diz
de onde saiu o valor. Assim um CD faz FEFO nos perecíveis e FIFO no
resto sem código.

**Regras próprias em JSON e em código, sobre os mesmos ganchos.** O JSON
cobre o comum sem programar; o código, o que precisa contar ou comparar. Uma
regra só adiciona restrições: roda depois do núcleo e nunca bloqueia
contagens nem correções, porque sempre deve ser possível registrar a realidade e
desfazer um erro. Ativar uma regra que bloqueia pede aprovação por padrão.

**Variantes RF validadas**: uma empresa muda a ordem, os textos e os passos de uma
tela do coletor, mas não pode tirar um dado obrigatório nem inventar
campos. É a resposta a "personalizações que quebram fluxos".

**Camada `local` para o código de quem instala**: estende comandos sem mexer
no núcleo, então é possível atualizar sem conflitos.

## 4. Valores padrão e por quê

| Configuração ou variável | Padrão | Por quê | Como se muda |
|---|---|---|---|
| `security.mfa_required_roles` | `["admin", "*"]` | Uma conta de administrador roubada é o pior cenário; `"*"` cobre perfis de administração com outro nome | Configurações; a demo o desativa para testar rápido |
| `security.anomaly_*` (janela de 15 min; 40 ajustes, 20 arquivamentos, 10 mudanças de permissões, 15 exportações, 20 logins com falha) | ativado | Um atacante com credenciais roubadas deixa esse padrão; avisar não para a operação | Configurações por organização; 0 desativa cada verificação |
| `BACKUP_LOCK_MODE` / `BACKUP_RETENTION_DAYS` | `COMPLIANCE` / 35 | Que nem a chave da conta consiga apagar um backup antes de um mês | `.env` do serviço `backup-externo` |
| `SETUP_TOKEN` | vazio | A organização inicial é criada pelo console, sem expor nada na web | `.env` |
| `ai.enabled` | desativado | Enviar dados a um modelo é decisão de quem opera; além disso, funciona com Ollama local | Configurações e `AI_PROVIDER` |
| `outbound.allocation_strategy` | FIFO | O mais comum; o FEFO é ativado por classe ou armazém onde há validade | Configurações |
| `outbound.shortage_action` | `ship_partial` | Enviar o que há e avisar é o que a maioria dos clientes pede | Configurações ou política do cliente |
| `inbound.receive_to_quarantine` | desativado | Só farmácia e alimentos precisam disso para tudo | Configurações por armazém ou classe |
| `inbound.temperature_out_of_range_action` | `reject` | Na dúvida, o refrigerado fora da faixa não entra | Configurações por classe (`quarantine` para congelados) |
| `inventory.adjust_approval_threshold_units` | 50 | Um ajuste grande é aprovado por outra pessoa | Configurações |
| `inventory.adjust_approval_threshold_value` | 10.000 | O mesmo por valor | Configurações |
| `rules.activation_requires_approval` | ativado | Uma regra que bloqueia pode parar a operação | Configurações |
| `rules.eval_budget_ms` | 300 | Uma regra lenta não deve travar o galpão | Configurações |
| `returns.window_days` | 30 | Fora do prazo pede aprovação, não é recusada: garantias e clientes-chave são decisão de negócio | Configurações |
| `SECURITY_DESTRUCTIVE_MAX` | 30 em 10 min | Uma rajada de ações destrutivas congela o usuário | `.env` |
| `WEBHOOK_ALLOW_PRIVATE` | `false` | Evita que um webhook seja usado para chegar à rede interna | `.env` |
| Matriz de segregação de perigosos | nenhuma carregada | Depende da norma e das fichas de segurança de cada operação; uma padrão poderia ser incorreta e perigosa | Regras de armazenagem |
| Fechamento de palete fora do limite ou caixa acima do peso | bloqueia | Segurança no galpão e no transporte; "pesado embaixo" só avisa | Configurações de contêineres |

## 5. Demo e manuais

- Os dados da demo são inventados; os produtos dos cenários de nicho
  são reais (marca e apresentação públicas, com a fonte), mas os códigos
  de barras não são os reais.
- Quatro nichos têm cenário (`pnpm seed:nicho`): farmácia, frio, moda e
  autopeças; cada um define o seu tema visual com uma marca fictícia.
- As capturas de tela são tiradas pelo CI e guardadas no branch `capturas`, nunca na
  `main`; quem mantém o projeto as copia em um commit normal.

## 6. Decisões abertas para o dono do projeto

Elas foram deixadas pelos blocos de trabalho nos seus documentos de processo. Cada
uma diz de onde vem e o que se propõe.

| # | Pergunta | Proposta | Origem |
|---|---|---|---|
| D1 | Quando o repositório se torna público? | Depois de revisar as marcas (D7) e de uma passada de segurança com as capturas reais | memória do projeto |
| D2 | Apache-2.0 ou AGPL-3.0? Com Apache, alguém poderia oferecer uma versão fechada como serviço | Manter Apache-2.0 (adoção); a mudança só é fácil antes da publicação | [ADR 0003](adr/0003-licencia-apache.md) |
| D3 | O código de barras deve ser único por depositante (shopping, 3PL) e não por organização? | Sim para shoppings; requer migração e que a busca use o alcance do usuário | [procesos/escalas.md, 8](procesos/escalas.md#8-decisões-para-o-dono-do-projeto) |
| D4 | A venda do ponto de venda entra como comando próprio de consumo (sem onda) para lojas? | Sim, com integração com o ponto de venda a cada poucos minutos | [procesos/escalas.md, 8](procesos/escalas.md#8-decisões-para-o-dono-do-projeto) |
| D5 | RLS por depositante também nos comandos? Hoje só nas consultas | Deixar no código (os comandos precisam ver o físico dos outros); rever se um cliente exigir | [procesos/escalas.md, 8](procesos/escalas.md#8-decisões-para-o-dono-do-projeto) |
| D6 | Marcas reais nos produtos da demo e nos manuais, ou fichas com marca genérica? | Manter as marcas reais com fonte (são públicas) e códigos de barras fictícios | [procesos/nichos.md, 11](procesos/nichos.md#11-decisões-para-o-dono-do-projeto) |
| D7 | Ficam as marcas fictícias dos temas (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa)? | Procurá-las no registro de marcas (IMPI, o instituto mexicano de propriedade industrial) antes da publicação | [procesos/nichos.md, 11](procesos/nichos.md#11-decisões-para-o-dono-do-projeto) |
| D8 | Ordem dos próximos cenários de nicho | Mercearia/loja mista, depois móveis, depois construção | [procesos/nichos.md, 11](procesos/nichos.md#11-decisões-para-o-dono-do-projeto) |
| D9 | Prioridade das lacunas de nicho | Rastreabilidade de lote primeiro (afeta seis nichos), depois item de vários volumes; a leitura GS1-128 já existe e só falta o peso (AI 310n) | [procesos/nichos.md, 7](procesos/nichos.md#7-o-que-falta-para-este-nicho-todos-os-nichos-priorizado) |
| D10 | Qual palete é o "padrão mexicano" na demo? | 1200×1000 mm enquanto não houver uma norma ou associação que o defina | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pendente-dito-com-honestidade-e-decisões-abertas) |
| D11 | Bloquear ao fechar palete fora do limite e caixa acima do peso, e só avisar "pesado embaixo", em todos os nichos? | Sim como valor padrão; cada armazém ajusta | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pendente-dito-com-honestidade-e-decisões-abertas) |
| D12 | Fichas logísticas mexicanas em vez de marcas dos EUA no catálogo de contêineres? | Substituí-las se houver fichas públicas de redes de varejo ou fabricantes | [procesos/contenedores.md, 10](procesos/contenedores.md#10-pendente-dito-com-honestidade-e-decisões-abertas) |
| D13 | A quem se dá a permissão `approval.high_value` (diferenças de contagem de alto valor)? Hoje só admin | Criar o perfil "Gerência de estoque" com essa permissão | [procesos/inventario.md, 5](procesos/inventario.md#5-pendente-para-outra-rodada-com-honestidade) |
| D14 | Unificar as tarefas VAS e de investigação de recebimento na fila geral `wms.task`? | Sim, em uma passada que amplie `task.kind` com `extend_in_check` | [procesos/devoluciones-vas.md, 5](procesos/devoluciones-vas.md#5-pendente-para-outra-rodada-dito-com-honestidade) e [procesos/entradas.md, 8](procesos/entradas.md#8-pendente-para-outra-rodada-com-honestidade) |
| D15 | Dividir um pedido entre caminhões (expedição por contêiner)? | Sim, é a lacuna de carga mais pedida; afeta `shipment.ship` | [procesos/carga.md, 4](procesos/carga.md#4-pendente-para-outra-rodada-honesto) |
| D16 | Emitir a Carta Porte (CFDI com complemento, o documento fiscal eletrônico mexicano do transporte) a partir do WMS? | Não: integra-se com o sistema de faturamento ou um PAC (provedor autorizado de certificação); o WMS fornece os dados da expedição | [procesos/carga.md, 4](procesos/carga.md#4-pendente-para-outra-rodada-honesto) |
| D17 | Avaliação de desempenho e incentivos em Mão de obra? | Não por padrão: é decisão de cada empresa e tem implicações trabalhistas | [procesos/labor.md](procesos/labor.md#pendente-com-honestidade) |
| D18 | Receitas de hospedagem com provedores concretos no README? | Sim, com limites reais e data da consulta, sem recomendar nenhum (a decisão é de quem opera) | README, [ADR 0006](adr/0006-hospedaje.md) |

## 7. Pendências técnicas que vale a pena conhecer

Não são decisões abertas, mas trabalho identificado; cada documento de
processo tem a sua seção "Pendente" com os detalhes. As de maior impacto:

- Rastreabilidade de lote para a frente em uma consulta (recall em horas).
- Leitura do peso (AI 310n) do GS1-128; lote, validade, número de série, quantidade e SSCC já são lidos.
- Item de vários volumes (móveis, eletrodomésticos).
- Contagem de saldos com LPN, número de série ou estados diferentes de disponível.
- Ressuprimento urgente e contagem disparados sozinhos a partir de `pick.confirm`.
- Saldo em peso para itens de peso variável.
- Registro contínuo da temperatura das câmaras.
- Testes e2e rodados em um celular real com a loja de 4.000 itens.
