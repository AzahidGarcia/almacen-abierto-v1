<!-- fuente: docs/procesos/escalas.md 3c130311c5e4 -->
# Escalas de operação: loja, shopping e armazém

[Español](../../procesos/escalas.md) · [English](../../en/procesos/escalas.md) · [简体中文](../../zh-CN/procesos/escalas.md) · [日本語](../../ja/procesos/escalas.md) · **Português** · [Deutsch](../../de/procesos/escalas.md)

## Em uma tela

- **O que é:** o que foi testado para usar o sistema em uma loja de conveniência, em um shopping center com vários lojistas e em um armazém grande, como se testa e que números saíram.
- **Vá direto para:** [2. Como os três casos operam](#2-como-os-três-casos-operam) · [3. Como cada escala foi modelada](#3-como-cada-escala-foi-modelada-no-almacen-abierto) · [6. Resultados reais](#6-resultados-reais-nesta-máquina) · [7. O que fica pendente](#7-o-que-fica-pendente-com-honestidade)

Pergunta do dono do projeto: "está testado para ser usado em uma loja
de conveniência, assim como em um shopping center e também em um armazém?".
Este documento responde com o que foi realmente testado, como se testa agora e
que números saíram nesta máquina.

## 1. O que tinha sido realmente testado antes deste trabalho

Revisão feita lendo `apps/server/src/demo/`, `apps/server/src/cli/bench.ts`
e `apps/server/test/` na branch base (commit `4703d90`), sem alterar código.

**Demonstração de cinco nichos (`src/demo/niches.ts`, `seed.ts`, `simulate.ts`).**
Monta uma organização com cinco armazéns (autopeças, alimentos com
validade, e-commerce 3PL, loja mista e farmácia), tudo com comandos. Cada
armazém é minúsculo: de 3 a 5 itens e de 30 a 60 endereços. O
simulador roda "dias" com erros humanos (quantidade digitada errada, endereçamento em
outro lugar, falta na separação, diferenças de contagem) e `test/demo.test.ts`
verifica que não haja erros internos e que o livro feche com os saldos.
O que demonstra: que os comandos bastam para montar e operar cinco tipos
de armazém e que os erros humanos são corrigidos sem apagar nada. O que não
demonstra: nada de volume, nada de concorrência, nada de isolamento entre
depositantes.

- "Loja mista" (MIX) parece uma loja, mas foi modelada como um armazém
  que separa pedidos para "Sucursal 1" e "Sucursal 2", não como uma loja que
  recebe de um CD, ressupre a área de vendas e vende. Não há venda, não
  há ressuprimento da área de vendas, não há um único usuário com celular fazendo tudo.
- O nicho e-commerce 3PL tem dois depositantes (MARCA1 e MARCA2), mas todos os
  usuários da demonstração veem todos os depositantes. Ninguém testou que um usuário de
  MARCA2 não veja o que é de MARCA1.
- Não existe nada parecido com um shopping center (lojistas que compartilham
  doca e cobrança por lojista).

**Teste de desempenho (`src/cli/bench.ts`, `pnpm bench`).** Um único armazém
com 1.000 endereços e 200 itens, um único usuário administrador. Mede:
10.000 movimentações com 50 ao mesmo tempo (os saldos fecham, mediana de resposta), uma
onda de 2.000 linhas, validar 50.000 itens em simulação (não os grava) e
validar 100.000 linhas de saldos em simulação. O que demonstra: que o núcleo de
movimentações aguenta concorrência sem desbalancear e que a importação valida
muito volume. O que não demonstra:

- 200 itens não é um armazém grande: as consultas de tela nunca foram
  medidas com dezenas de milhares de itens ou endereços realmente gravados
  (os 50.000 itens são validados em simulação e não ficam no banco).
- Não mede nenhuma tela (consultas `view.*`), só um comando.
- Os 50 "operadores" são o mesmo administrador; não há tarefas pegas por
  pessoas diferentes nem conflitos pela mesma tarefa.
- Não tem parâmetro de cenário: não há loja nem shopping.

**Testes automáticos (`apps/server/test/`, 92 casos).** Cobrem regras por
módulo com dados mínimos (um armazém de teste de 8 endereços). Sobre
escopo, há só dois casos: um operador limitado a WH1 não movimenta em outro
armazém, e o isolamento entre organizações por RLS. Nenhum teste cria um
usuário limitado por depositante (`ownerCodes`), embora `user.create` e
`user.set_scope` permitam.

**O que se encontrou ao ler o código (antes de testar):**

- O escopo por depositante é gravado (`wms.user_scope.owner_id`) e carregado no
  ator, mas só é verificado pelos comandos cujo `scope()` devolve `ownerId`
  (ASN, recebimento, pedidos, correção de movimentações) e por duas consultas
  (`view.inventory`, `view.orders`). `inventory.move`, `inventory.adjust`,
  `inventory.change_status`, as contagens, o ressuprimento e a cobrança só verificam
  o armazém. Consultas como `view.movements`, `view.lookup`, `view.items`,
  `view.tasks`, `view.asns`, `view.receipts`, `view.count_results`,
  `view.billing` e os indicadores não filtram por depositante.
- Conclusão: antes deste trabalho, em um shopping com lojistas no mesmo
  armazém, um usuário de um lojista podia ver e movimentar o estoque de outro.
  Funcionava para um armazém de um só depositante ou para um 3PL em que todo o
  pessoal é do operador logístico, não para lojistas com usuários próprios.

Resposta curta à pergunta: antes deste trabalho, **não**. Tinha sido
testado um armazém pequeno por nicho e o núcleo de movimentações com
concorrência; nem a loja de conveniência nem o shopping tinham sido testados, e o
armazém grande tinha sido testado só no núcleo, não nas telas.

## 2. Como os três casos operam

Resumo feito com fontes públicas (seção 9) e com o que se vê no galpão em
implantações de WMS. Nenhum texto, tela ou dado vem de um
fornecedor de software; os números de tamanho são faixas típicas, não de uma
empresa em particular.

### 2.1 Loja de conveniência

Formato de menos de 500 m² (a definição do setor fala em menos de
5.000 ft² e pelo menos 500 SKUs; uma loja típica trabalha com 1.500 a 4.000),
aberta muitas horas ou 24/7, com um estoque nos fundos pequeno e a área de vendas em
gôndolas, geladeiras e balcão. Trabalham uma ou duas pessoas por turno,
com um celular ou um coletor de mão.

| Processo | Variantes | Exceções no galpão | Quem | O que se configura |
|---|---|---|---|---|
| Recebimento do centro de distribuição | Com aviso (ASN) e entrega por contêiner ou caixa; janela de entrega fixa | Falta ou sobra contra o aviso; caixa avariada; item que não vinha; o motorista tem pressa e não se conta tudo | Encarregado ou auxiliar | Tolerância de recebimento; receber em quarentena ou não |
| Recebimento de fornecedor direto (pão, leite, refrigerantes, salgadinhos) | Sem aviso (recebimento às cegas), com a nota de entrega do motorista; às vezes o fornecedor abastece a gôndola | Validade curta ou vencida (é recusado); quantidade diferente da nota; produto não autorizado; o fornecedor quer levar a perda | Encarregado (quem recebe não deve ser quem endereça, para controle) | Pedir lote e validade por classe de item; validade mínima para aceitar |
| Endereçamento | Direto na frente da gôndola (perecíveis) ou no estoque dos fundos (mercearia em caixa) | Não cabe na frente; endereço errado; fica no corredor | Auxiliar | Endereço fixo por item; zonas preferidas por classe |
| Ressuprimento da área de vendas | Por mínimo e máximo da frente; por ronda de turno | Não há nos fundos (falta real); há, mas não se encontra; sobe-se a mais | Auxiliar | Mínimo e máximo por item e frente |
| Venda | Feita pelo ponto de venda (PDV); o WMS recebe a venda do turno para baixar | Venda de algo que o sistema não tem na área de vendas (diferença); devolução no caixa | Operador de caixa (fora do WMS) | Que a venda saia só da área de vendas, não dos fundos |
| Contagens | Cíclicas diárias de poucos itens; por categoria; inventário geral mensal | Diferença; recontagem; erro de digitação de quem conta | O auxiliar conta, o encarregado aprova | Tolerância de recontagem; contagem às cegas |
| Validades e perdas | Revisão diária do que vence; retirada para perda ou devolução ao fornecedor | Lote retirado pela autoridade sanitária; produto avariado ou roubado | Encarregado | FEFO; dias mínimos de validade por classe |

### 2.2 Shopping ou centro comercial

Várias lojas (lojistas) em um mesmo imóvel. Os caminhões entram por
acessos controlados e uma doca ou pátio de manobras comum, com janelas de
entrega restritas definidas pela administração; os estoques dos fundos das
lojas são pequenos e não foram feitos para guardar carga. Alguns shoppings
operam um armazém ou centro de consolidação comum que recebe por todos e
distribui para as lojas.

| Processo | Variantes | Exceções | Quem | O que se configura |
|---|---|---|---|---|
| Agendamento e recebimento na doca compartilhada | Agendamento por janela; recebimento pelo pessoal do shopping em nome do lojista; ou o lojista recebe na doca | Chega sem agendamento; chega para uma loja que não existe; a carga de dois lojistas fica junta na doca | Pessoal da doca (do shopping) | Docas e horários; quem pode receber em nome de quem |
| Entrega na loja | O lojista retira na doca e guarda na sua loja; ou o shopping distribui | É guardado na loja de outro; fica dias na doca (cobrança de armazenagem) | Pessoal do lojista | Que a loja de um lojista só aceite o que é dele |
| Operação da loja | Igual à loja: ressuprimento, venda, contagem, perda | Igual à loja | Pessoal do lojista | O mesmo que a loja, por lojista |
| Confidencialidade | Cada lojista vê só o próprio estoque, os próprios recebimentos e a própria cobrança | Um usuário de uma loja vê, movimenta ou conta o que é de outra; um encarregado aprova o que é de outro | Administração do shopping | Escopo de cada usuário por depositante |
| Cobrança dos lojistas | Por receber, por guardar (dias na doca ou no armazém comum), por movimentações | Cobrança cruzada; cobrar duas vezes | Administração | Tarifas por lojista e conceito |

### 2.3 Armazém ou centro de distribuição

Dezenas de milhares de itens e endereços; a migração inicial vem de
arquivos; as saídas são agrupadas em ondas (ou em fluxo contínuo) e separadas por
dezenas de pessoas ao mesmo tempo sobre a mesma fila de tarefas. A regra do
ofício: a separação é mais da metade do custo de operação e a maior
parte do tempo do separador é caminhando; por isso importam a ordem de
percurso e o endereçamento por giro.

| Processo | Variantes | Exceções | Quem | O que se configura |
|---|---|---|---|---|
| Migração | Itens, endereços, saldos e regras por arquivo, validados em simulação | Linhas com erro; carga pela metade; reverter | Implantação | Ordem de carga; aprovação de saldos |
| Recebimento em massa | Vários ASN em várias docas ao mesmo tempo | Igual ao anterior, em volume | Conferentes | Tolerâncias; docas |
| Ondas | Discreta, por lotes, por zona; onda por transportadora ou por horário de corte | Falta em uma zona trava a onda; a onda não fecha; duas pessoas pegam a mesma tarefa | O supervisor planeja; os separadores executam | Tamanho da onda; método de separação |
| Separação concorrente | 20 a 100 pessoas sobre a mesma fila | Conflito pela mesma tarefa; falta; endereço vazio | Separadores | Quem pode pegar o quê |
| Ressuprimento | Por mínimo e máximo depois da onda | Origem sem saldo | Operadores de empilhadeira | Regras por frente |
| Telas | Estoque, tarefas, pedidos, indicadores com volume | Telas lentas ou enormes | Todos | Paginação e filtros |

## 3. Como cada escala foi modelada no almacen-abierto

Código: `apps/server/src/demo/escalas.ts`. Tudo é montado e operado com
comandos (catálogo, saldos iniciais e regras de ressuprimento por lote de
migração, igual a uma implantação real).

- **Loja** (armazém `TDA`): `REC-01` (porta de recebimento), `MERMA-01`,
  `CAJA-01` (saída por venda), estoque dos fundos `T-…` (64 a 256 endereços) e
  área de vendas como endereços de separação por gôndola, módulo, nível e
  frente (1.000 até o tamanho completo). Cada item tem sua frente fixa, um
  mínimo e um máximo. Configurações: a venda só sai da área de vendas
  (`outbound.allow_pick_from_storage = false` no armazém); a mercearia é
  endereçada nos fundos consolidando, e os perecíveis (classe com FEFO e
  validade mínima), direto na sua frente. Dois usuários: encarregado (supervisor)
  e auxiliar (operador). A venda do turno entra como um pedido que sai pelo
  caixa; é o que o ponto de venda enviaria por integração.
- **Shopping** (armazém `PLZ`): doca compartilhada (`MUE-01…`), saída comum e uma
  loja por lojista (zona `L01…` com estoque dos fundos e área de vendas). Cada lojista é
  um depositante de estoque (`owner`). Sua loja só aceita o que é dele
  (`inventory.location_owner_codes` na zona) e o que é dele é endereçado na sua
  loja (`inbound.putaway_zone_codes` no depositante). Usuários: administração
  do shopping (supervisor, todos os depositantes), pessoal da doca (operador,
  todos os depositantes) e, por lojista, um operador e um encarregado limitados ao
  seu depositante com `ownerCodes`. Tarifas por lojista para receber e guardar.
- **Armazém** (armazém `CDA`): docas, expedição, porta-paletes seletivo `S…` (16.000
  endereços) e separação de unidades `P…` (4.000), 50.000 itens, saldos e
  4.000 regras de ressuprimento carregados por migração, um supervisor e 50
  operadores.

Como rodar:

```
pnpm seed:escala tienda|plaza|almacen            # demonstração em uma organização própria
pnpm seed:escala tienda -- --ci --dia            # pequena e com um dia de operação
pnpm bench -- --escenario tienda|plaza|almacen   # desempenho em tamanho completo
BENCH_SCALE=0.1 pnpm bench -- --escenario plaza  # versão curta para o CI
```

## 4. O que foi alterado no sistema para que as três escalas funcionem

Os testes do shopping falharam contra a branch base (7 de 8 testes do
shopping; durante o "dia", os lojistas chegavam a pegar e fechar tarefas de
outros). As alterações, todas pequenas e comentadas:

1. **Consultas isoladas por depositante no banco**
   (`db/migrations/090_owner_rls.sql`, `core/queries.ts`). Se o usuário não
   tem todos os depositantes, cada consulta define `wms.owner_ids` e políticas
   RLS restritivas somente leitura filtram itens, saldos,
   movimentações, tarefas, ASN, recebimentos, pedidos, resultados de contagem,
   tarifas, cobranças, fotos de armazenagem e o catálogo de depositantes. Assim, nenhuma
   tela atual ou futura pode esquecer o filtro; os indicadores
   (`view.kpis`) também ficam por lojista. Os comandos não usam essa regra
   de propósito: precisam ver o físico dos outros (capacidade e mistura em um
   endereço compartilhado).
2. **Movimentações com escopo por depositante** (`core/owner-scope.ts`, chamado a partir de
   `applyMovement`). Toda movimentação verifica se o depositante está no escopo de
   quem executa; assim, nenhum comando (atual ou novo) move, ajusta, endereça,
   separa, ressupre ou conta estoque de outro. Configuração nova
   `inventory.location_owner_codes` (organização, armazém, zona, endereço):
   a loja de um lojista não recebe estoque de outro; vazio = sem
   restrição (a doca).
3. **Fechamentos pontuais de escopo**: tarefas (`task.claim/release/assign/cancel`
   verificam o depositante da tarefa), `count.submit` (só compara contra o
   saldo dos depositantes de quem conta e não aceita itens de outro; antes, um
   lojista que contava a doca gerava "faltas" do vizinho),
   `replenish.generate` (só regras dos seus depositantes), `receipt.open` (sem depositante
   indicado, usa o único depositante do usuário; verifica o escopo) e `receipt.close`,
   `wave.plan` (só pedidos dos seus depositantes), `shipment.ship` (verifica cada
   pedido, não só o primeiro), `billing.run` e `billing.rate_set` (por depositante)
   e `approval.decide` (um aprovador limitado a certos depositantes não aprova para
   quem pode mexer em outros).
4. **Erro de concorrência nas ondas** (`modules/outbound.ts`): se dois
   operadores confirmavam ao mesmo tempo as duas últimas tarefas, cada um via a
   do outro aberta e a onda ficava "liberada" para sempre. Foi encontrado
   pelo teste do armazém com vários operadores (falhou em 1 de cada 3 execuções).
   Agora a onda é travada antes de verificar se já terminou.
5. **Estoque no celular** (`apps/web/src/pages/Operations.tsx`): com 4.000
   itens, a tela de estoque baixava 500 saldos (164 KB). Em
   telas estreitas, agora baixa 100; para o restante, há o buscador.

## 5. Matriz de lacunas

Estado "antes" contra a branch base (`4703d90`); "depois" com a evidência.
Testes em `apps/server/test/escalas.test.ts` (tamanho reduzido, roda no CI). Os nomes dos testes ficam em espanhol, como estão no código.

| Processo ou exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Loja: recebimento do CD com ASN | atende (sem testar em loja) | atende | `diaTienda` passo 1; teste "un día completo…" |
| Loja: fornecedor direto sem aviso, com lote e validade | atende (sem testar em loja) | atende | `diaTienda` passo 2 |
| Loja: perecíveis direto na frente, mercearia nos fundos | parcial (era preciso saber combinar configurações) | atende, configurado por classe | `seedTienda` (`inbound.putaway_strategy`/`putaway_zone_codes` por classe) |
| Loja: ressuprimento da área de vendas por mínimo e máximo | atende (sem testar em loja) | atende | `reabastecido > 0` no teste |
| Loja: a venda sai só da área de vendas | parcial (a configuração existia, sem teste) | atende | teste: nenhum `pick` a partir de endereço que não seja da área de vendas |
| Loja: venda do ponto de venda | falta (não há comando de "venda") | parcial: a venda do turno entra como pedido e sai pelo caixa | `diaTienda` passo 4; ver pendentes |
| Loja: contagem com diferença, recontagem e ajuste de contagem | atende | atende | `reconteo = 1`, `count_variance = 1` |
| Loja: perda por validade | atende | atende | `shrinkage = 1` |
| Loja: erro de digitação corrigido sem falta | atende | atende | `human_error ≥ 2` |
| Loja: telas no celular com 4.000 itens | sem medir | atende: todas p95 < 300 ms | seção 6.1 |
| Shopping: lojista como depositante com usuários limitados | parcial (podia ser configurado, nada respeitava) | atende | teste "se monta con un dueño…" |
| Shopping: um lojista não vê o que é de outro em nenhuma consulta | falta | atende (RLS por depositante) | teste "ninguna consulta…" (10 consultas, operador e encarregado) e "por la API HTTP…" |
| Shopping: vê só o que é seu na doca compartilhada | falta | atende | teste "comparten muelle…" (`view.inventory` e `view.lookup` de `MUE-01`) |
| Shopping: não movimenta, ajusta nem muda o status do que é de outro | falta | atende | teste "un inquilino no mueve…" |
| Shopping: não pega nem confirma tarefas de outro | falta | atende | mesmo teste (`task.claim`, `putaway.confirm`) |
| Shopping: não recebe em nome de outro nem fecha o recebimento dele | falta | atende | mesmo teste (`receipt.open`, `receipt.close`) |
| Shopping: recebimento às cegas sem depositante fica em nome do lojista | falta (ficava em nome do depositante padrão) | atende | mesmo teste |
| Shopping: não conta o que é de outro nem gera diferenças para ele | falta | atende | mesmo teste (`count.submit`) |
| Shopping: a onda e a expedição só pegam os seus pedidos | falta | atende | mesmo teste (`wave.plan`, `shipment.ship`) |
| Shopping: o seu estoque não entra na loja de outro | falta | atende (`inventory.location_owner_codes`) | mesmo teste |
| Shopping: um encarregado não aprova o que é de outro lojista | falta | atende | teste "el encargado de un inquilino no aprueba…" |
| Shopping: cobrança separada por lojista e ninguém roda a de outro | parcial (a cobrança por depositante existia; sem escopo) | atende | teste "el cobro sale separado…" |
| Shopping: 50 lojistas, 20 pessoas ao mesmo tempo | sem medir | atende (p95 85 ms) | seção 6.2 |
| Armazém: migração de 50.000 itens e saldos | parcial (só simulação de 50.000) | atende, gravados de verdade | seção 6.3 |
| Armazém: vários operadores sobre a mesma fila sem conflitos | falta (não havia "próxima tarefa") | atende com `task.next` (0 conflitos com 50 ao mesmo tempo) | teste "recibe ASN, libera una ola…"; seção 6.3 |
| Armazém: a onda é concluída com separação concorrente | falha (condição de corrida) | atende | mesmo teste; `outbound.ts` `maybeCompleteWave` |
| Armazém: telas com 50.000 itens e 20.000 endereços | sem medir | atende (p95 ≤ 240 ms) | seção 6.3 |
| Armazém: 50 operadores separando ao mesmo tempo | sem medir | atende após os ajustes da seção 6.4 | seções 6.3 e 6.4 |
| Loja: estoque no celular com 4.000 itens | 500 saldos, 164 KB | 100 saldos em tela estreita | `apps/web/src/pages/Operations.tsx` |

## 6. Resultados reais nesta máquina

Máquina: 4 núcleos, 15 GB de RAM, Postgres 16 na mesma máquina que o
app; ao mesmo tempo, rodavam outros agentes com seus testes (a carga chegou a
33 durante a primeira execução do armazém); por isso, os tempos são
conservadores e variam entre execuções. Rodou-se com
`pnpm bench -- --escenario tienda|plaza|almacen` em 2026-12-19, já com as
alterações da seção 4 e as de desempenho (índices e RLS, seção 6.4).

### 6.1 Loja de conveniência (4.000 itens, 1.000 frentes, 1 celular)

| Teste | Resultado | Meta | Atende |
|---|---|---|---|
| Montar a loja por migração (catálogo, 8.000 saldos, 4.000 regras de ressuprimento) | 54 s | < 5 min | sim |
| Um dia com duas pessoas | 7 s, 1.266 comandos: 300 linhas do CD, 30 do fornecedor direto, 330 endereçamentos, 250 separações de venda, 220 ressuprimentos, 121 endereços contados (com recontagem), 1 perda por validade, 1 correção | sem erros | sim |
| Comandos do dia | mediana 3 ms, p95 28 ms, máximo 558 ms | p95 < 300 ms | sim |
| Telas do celular (21 consultas, 20 vezes cada uma) | a mais lenta: movimentações, p95 46 ms; estoque completo p95 33 ms, mas 164 KB | todas p95 < 300 ms | sim |

### 6.2 Shopping center (50 lojistas, 4.000 itens, 102 usuários, 20 ao mesmo tempo)

| Teste | Resultado | Meta | Atende |
|---|---|---|---|
| Montar o shopping (50 lojas, tarifas, usuários, catálogo, saldos e regras) | 62 s | < 5 min | sim |
| Dia dos 50 lojistas, 20 operando ao mesmo tempo sobre a doca compartilhada | 3,7 s, 1.950 comandos; mediana 24 ms, p95 85 ms, máximo 232 ms | p95 < 500 ms | sim |
| Isolamento: 5 telas por lojista, 27.700 linhas revisadas | 0 linhas de outro lojista; p95 41 ms | 0 linhas de outro | sim |
| Cobrança dos 50 lojistas | 0,6 s; 0 cobranças com depositante cruzado | cada cobrança para o seu lojista | sim |

### 6.3 Armazém (50.000 itens, 20.000 endereços, 50 operadores)

| Teste | Resultado | Meta | Atende |
|---|---|---|---|
| Montar o CD por migração (50.000 itens, 54.000 saldos, 4.000 regras, validados e aplicados) | 501 s (itens 149 s) | < 30 min | sim |
| Receber e endereçar 20 ASN de 50 linhas, 20 operadores ao mesmo tempo | 3,8 s; mediana 32 ms, p95 66 ms | p95 < 500 ms | sim |
| Onda de 1.000 pedidos e 5.000 linhas | planejar e liberar 29,5 s (14,4 s na primeira execução, com outra carga); 0 faltas | < 60 s | sim |
| 50 operadores separam a onda ao mesmo tempo | 5.000 tarefas em 15,8 s (317 por segundo), 0 conflitos; mediana 144 ms, p95 233 ms | mediana < 150 ms | sim, no limite |
| "Minhas tarefas" durante a separação | mediana 58 ms, p95 121 ms | p95 < 1 s | sim |
| A onda fica concluída | completed | completed | sim |
| Telas com o armazém cheio (17 consultas) | a mais lenta: movimentações, p95 240 ms; estoque completo p95 211 ms | p95 < 1 s | sim |

### 6.4 A primeira execução do armazém não atendeu (e o que foi alterado)

Antes dos ajustes de desempenho, com os mesmos dados:

| Teste | Primeira execução | Depois |
|---|---|---|
| 50 operadores separam | 16 tarefas por segundo, 6.718 conflitos, mediana 527 ms, p95 935 ms: **NÃO** | 317 por segundo, 0 conflitos, mediana 144 ms |
| "Minhas tarefas" durante a separação | mediana 1.028 ms, p95 1.967 ms: **NÃO** | mediana 58 ms, p95 121 ms |
| Telas | movimentações 481 ms, itens 408 ms, estoque 388 ms | 240, 41 e 211 ms |

Causas encontradas medindo (log de instruções SQL lentas do Postgres e um
experimento sem conflitos):

1. Não havia como pedir "minha próxima tarefa": 50 pessoas viam a mesma
   lista e pegavam as mesmas tarefas. Novo comando `task.next` (pega a
   próxima livre com `FOR UPDATE SKIP LOCKED`, respeita o escopo por
   depositante e devolve a que você já tem, se tiver uma). Usa a permissão
   `task.claim`; assim, os perfis existentes não mudam.
2. A correção da onda (seção 4, item 4) travava a onda em cada
   confirmação e colocava os 50 em fila. Agora ela só é travada quando
   restam menos de 500 tarefas abertas.
3. As políticas RLS avaliavam `wms.current_org()` em cada linha. Envolvê-la em
   `(SELECT …)` faz com que seja calculada uma vez por consulta, com o mesmo
   significado (`091_escala_rendimiento.sql`); uma leitura de 63.000
   movimentações passou de 145 ms para 20 ms. As políticas por depositante já nasceram assim.
4. Índices que faltavam: tarefas abertas por onda ou plano, próxima tarefa,
   códigos de barras por item, pedidos por onda e livro por armazém.

Achado que não foi corrigido: `view.abc` devolve os 50.000 itens em uma
resposta de 4,4 MB (141 ms no servidor). Para a tela de análise no
desktop, é aceitável, mas conviria paginá-la ou resumi-la.

### 6.5 Corrigido depois: solicitações de aprovação (2026-12-24)

`view.approvals` mostrava as solicitações de todos os depositantes do armazém a um
encarregado limitado a um, embora ele já não pudesse aprová-las. Agora mostra só o
que ele pode decidir: solicitações de pessoas que trabalham com os mesmos depositantes e
armazéns, mais as que ele pediu. Teste: `escalas.test.ts` › "el encargado de
un inquilino no ve ni aprueba solicitudes de otro".

## 7. O que fica pendente (com honestidade)

- **Venda do ponto de venda.** Não existe um comando de "venda" que dê baixa
  por cupom a partir da frente; a venda do turno é modelada como um pedido que
  sai pelo caixa. Funciona e fica rastreado, mas uma loja real ia querer uma
  integração com seu ponto de venda que envie a venda a cada poucos minutos e
  um comando de consumo direto (sem onda nem tarefa de separação). É trabalho do
  bloco de saídas ou de integrações.
- **Mesmo código de barras em dois lojistas.** `wms.item_barcode` é único
  por organização: duas lojas do shopping que vendem o mesmo refrigerante não
  podem registrar o mesmo EAN. No cenário, isso foi evitado com códigos
  diferentes. Mudá-lo para único por depositante é uma decisão de design (ver
  seção 8).
- **Mesmo SKU em dois lojistas.** É permitido (único por depositante), mas os
  comandos que recebem só `sku` (separação, contagem, movimentações) pedem "indique
  o depositante" quando há dois. Com usuários limitados a um depositante, conviria que
  o SKU fosse resolvido dentro do escopo dele. No cenário, cada lojista
  usa seu prefixo.
- **Tarefas de contagem sem depositante.** São por endereço: um lojista vê em "minhas
  tarefas" as contagens de outras lojas (só o endereço, não o estoque) e,
  com `task.next`, poderia pegar uma. Contá-la não lhe mostra nem lhe altera nada
  do vizinho (a contagem só compara contra o que é dele), mas a deixa pega.
  Falta vincular o plano de contagem ao depositante ou aos depositantes permitidos da zona.
- **Tabelas filhas sem regra por depositante** (linhas de ASN, recebimento e pedido,
  alocações, lotes). Só se chega a elas pelo documento pai, que está, sim,
  filtrado (`view.receipt` e `view.order` de outro lojista dizem "não
  encontrei"). Se uma consulta futura as ler diretamente, terá que filtrar.
- **Coletor de mão.** `task.next` existe e é usado pelos testes e pelo bench,
  mas os fluxos RF de `ui.ts` continuam mostrando a lista e pegando a tarefa;
  ligar o botão "próxima tarefa" fica para o bloco de RF.
- **Consultas com filtros opcionais.** Várias consultas usam o padrão
  `(${x}::text IS NULL OR col = ${x})`; com prepared statements, o banco
  monta um plano genérico que não aproveita índices (por exemplo, o estoque por
  SKU leva ~230 ms com 50.000 itens, quando a busca sozinha leva 2 ms).
  Atende a meta, mas é a próxima otimização se crescer mais.
- **Teste em dispositivo real.** As metas de celular foram medidas no
  servidor (tempo de consulta e tamanho da resposta). Os testes de
  telas em três tamanhos (`apps/e2e`) continuam sendo com a demonstração pequena; não
  foram rodados com a loja de 4.000 itens em um telefone real.

## 8. Decisões para o dono do projeto

1. O código de barras deve ser único por depositante (shopping, 3PL) em vez de por
   organização? É preciso uma migração e que a busca por código use o
   escopo do usuário.
2. A venda do ponto de venda deve entrar como comando próprio de consumo
   (sem onda) para lojas? Hoje entra como pedido.
3. As políticas RLS por depositante só se aplicam a consultas; os comandos são
   protegidos no código (`applyMovement` e escopos). Escolheu-se assim porque os
   comandos precisam ver o físico dos outros para validar capacidade e mistura.
   Se preferir também nos comandos, seria preciso separar essas validações em
   funções com permissões próprias.

## 9. Fontes públicas consultadas

Só para entender os processos; não foram copiados textos, telas nem código.

- NACS, "What Is a Convenience Store?" (tamanho, número mínimo de SKUs, horário): https://www.convenience.org/stay-current/convenience-store-fast-facts-and-stats/what-is-a-convenience-store
- NACS, "Transforming Store Operations: From Backroom to Storefront" (recebimento com pouco pessoal, validades): https://www.convenience.org/stay-current/news/2026/july/17/transforming-store-operations-from-backroom-to-storefront
- "Best practices for checking in vendor deliveries at the back door" (recebimento de fornecedor direto, diferenças, separação de funções): https://fintech.com/blog/best-practices-for-checking-in-vendor-deliveries-at-the-back-door
- Total Retail, "The Mall Supply Chain: Why Retail's Most Visible Channel is the Most Operationally Fragile" (doca e acessos compartilhados, janelas de entrega, estoques dos fundos pequenos): https://www.mytotalretail.com/article/the-mall-supply-chain-why-retails-most-visible-channel-is-the-most-operationally-fragile
- Mobiledock, "Retail Mall Deliveries" (congestionamento e segurança nas docas de shoppings): https://www.mobiledock.com/blog/retail-mall-deliveries-revenue-congestion-wait-time-security-and-safety
- DC Velocity, "Smoothing the waves" (ondas, fechamento de onda, fluxo contínuo): https://dcvelocity.com/articles/23504-smoothing-the-waves
- NetSuite, "Warehouse order picking tips" (métodos de separação, peso da separação no custo, tempo de percurso): https://www.netsuite.com/portal/resource/articles/ecommerce/warehouse-order-picking-tips.shtml
