<!-- fuente: docs/procesos/contenedores.md 79b38cb634a1 -->
# Contêineres: LPN aninhado, unidades de medida, caixas e montagem de paletes

[Español](../../procesos/contenedores.md) · [English](../../en/procesos/contenedores.md) · [简体中文](../../zh-CN/procesos/contenedores.md) · [日本語](../../ja/procesos/contenedores.md) · **Português** · [Deutsch](../../de/procesos/contenedores.md)

## Em uma tela

- **O que é:** pesquisa e estado do bloco de contêineres: unidades de medida e hierarquia de embalagem, tipos de caixa e palete, LPN aninhado, cubagem, montagem de paletes e etiquetas.
- **Vá direto para:** [1. Onde fica no sistema](#1-onde-fica-no-sistema) · [3. Catálogo de processos](#3-catálogo-de-processos) · [4. Exceções](#4-exceções-o-que-dá-errado-no-galpão) · [8. Matriz de lacunas](#8-matriz-de-lacunas) · [10. Pendente](#10-pendente-dito-com-honestidade-e-decisões-abertas)

Bloco: tudo o que tem a ver com "em que vem" a mercadoria. A unidade vem em um inner, o inner em uma caixa, a caixa em um palete e o palete, às vezes, em um contêiner. Cada um desses níveis é contado, pesado, medido, etiquetado e movimentado. Se o WMS só sabe de "unidades em um endereço", o armazém opera com papel para todo o resto: quantas caixas cabem por camada, se o palete passa da altura do porta-palete ou do caminhão, qual caixa vai em cima de qual, o que há dentro de um palete filmado sem abri-lo.

Branch: `ola2-lpn` (base `fase-9`, 28560e6). Testes do bloco: `apps/server/test/contenedores.test.ts` (27 testes). Comando de seed: `pnpm seed:productos`.

---

## 1. Onde fica no sistema

| Peça | Arquivo | O que faz |
|---|---|---|
| Regras de LPN | `apps/server/src/core/lpn.ts` | Estado do LPN, um único endereço, misturas (itens, lotes, depositantes), SSCC e cadastro de etiquetas. `applyMovement` a chama quando uma movimentação coloca mercadoria em um LPN. |
| Cálculos de palete | `apps/server/src/core/pallet.ts` | Funções puras: caixas por camada (TI), camadas (HI), padrão reduzido por altura, peso e empilhamento, plano de paletes mistos, validação contra limites. |
| Comandos de LPN | `apps/server/src/modules/containers.ts` | `lpn.create`, `lpn.nest`, `lpn.unnest`, `lpn.move`, `lpn.build`, `lpn.close`, `lpn.reopen`, `lpn.dismantle`, `lpn.empty`, `lpn.print`, `item.handling_set`; consultas `view.lpn`, `view.lpns`, `view.lpn_label`, `view.pallet_pattern`. |
| Utilitários de LPN (bloco de estoque, estendidos) | `apps/server/src/modules/inventory-control.ts` | `inventory.lpn_split`, `inventory.lpn_merge`, `inventory.lpn_relabel` agora respeitam estado, etiquetas usadas, SSCC, sub-LPN e deixam histórico. |
| Embalagem e paletes de saída | `apps/server/src/modules/packing.ts` | Catálogo de tipos de contêiner (`carton.type_set`), regras de palete por cliente ou transportadora (`pallet.rule_set`), caixas sobre paletes (`pack.nest`, `pack.open` com palete), verificação ao fechar (`pack.close`), cubagem com regras (`pack.suggest`), plano de paletes (`view.pallet_plan`). |
| Hierarquia de embalagem | `apps/server/src/modules/locations.ts` (`item.uom_set`) | Agora também TI, HI, empilhamento (`stackLimit`) e "este lado para cima". |
| Etiquetas | `apps/server/src/labels/code128.ts`, `zpl.ts` | GS1-128 (Code 128 conjunto C com FNC1) para o SSCC; o validador e a prévia entendem `^BC…,D`. |
| Dados reais | `apps/server/src/demo/productos-reales.ts`, `src/cli/seed-productos.ts` | 18 produtos e 4 paletes com a sua fonte. |
| Tela | `apps/web/src/pages/Contenedores.tsx` (`/contenedores`) | Árvore do LPN, histórico, ações e calculadora de palete com visão de altura e peso. |
| RF | `apps/server/src/modules/ui.ts` | Fluxos "Montar palete", "Caixa no palete", "Mover palete completo", "Fechar palete", "Desmontar palete". |
| Banco | `apps/server/src/db/migrations/100_contenedores.sql` | Colunas novas de `lpn`, `carton_type`, `item_uom`, `item`, `container`; tabelas `lpn_event` e `pallet_rule`; gatilho diferido "um LPN, um endereço". |

**Decisão de design: o detalhe do LPN não é outra tabela.** Nos WMS comerciais costuma haver três níveis de registro: o LPN (a etiqueta), o sub-LPN (outra etiqueta dentro) e o "detalhe" (qual item, lote e quantidade ele traz). Aqui o LPN e o sub-LPN são linhas de `wms.lpn` com `parent_lpn_id`, e o detalhe são os saldos de `wms.inventory_balance` com esse `lpn_id`. Assim não há um segundo livro que possa deixar de bater: o detalhe é sempre o que dizem as movimentações. `view.lpn` mostra os três níveis juntos.

**Decisão: um único catálogo de tipos de contêiner.** `wms.carton_type` já existia para as caixas de embalagem; agora é o catálogo de tudo o que contém: caixa, tote, gaiola, palete e contêiner, com medidas, tara, peso máximo, altura máxima carregada, nível para aninhar e a fonte das suas medidas. É usado tanto pelos LPN de estoque quanto pelas caixas e paletes de saída.

---

## 2. Perfis

| Perfil | O que faz neste bloco |
|---|---|
| Recebedor e operador de empilhadeira | Monta paletes com o que foi recebido, etiqueta-os, coloca caixas em paletes, move paletes completos. |
| Montador de paletes (expedição) | Coloca as caixas dos pedidos sobre o palete, fecha-o, pesa-o e mede-o. |
| Embalador | Escolhe a caixa (ou segue a sugestão), embala, fecha com peso. |
| Supervisor | Reabre, desmonta, une e divide LPN, corrige etiquetas, revisa o histórico de um LPN. |
| Engenharia ou implantador | Cadastra tipos de palete e caixa, hierarquia de embalagem com TI×HI, empilhamento e orientação, e as regras de palete de cada cliente ou transportadora. |
| Qualidade (farmácia, alimentos) | Decide se um LPN pode levar vários lotes e o que não se mistura em uma caixa (temperaturas, classes de risco). |

---

## 3. Catálogo de processos

### 3.1 Unidades de medida e hierarquia de embalagem

**O que é.** Cada item tem uma unidade base (a unidade que se conta) e unidades de embalagem com o seu fator: inner (pacote de 6 ou 8), caixa (master), palete. Cada nível tem medidas, peso bruto e código de barras próprio (o GTIN-14 da caixa não é o EAN da unidade). Na caixa se guarda ainda quantas caixas ela aguenta em cima (empilhamento; 0 = "não empilhar") e se é "este lado para cima". No palete se guarda o padrão: caixas por camada (TI) e camadas (HI).

**Regras.**
- Os fatores vão crescendo e cada nível é múltiplo exato do anterior (já existia).
- TI × HI × unidades por caixa = fator do palete. Se não bater, é recusado com a conta: "10 caixas por camada × 4 camadas × 8 unidades = 320, não 328".
- Escanear o código de uma caixa converte para unidades no recebimento, na separação, na contagem, **nos ajustes, nas mudanças de estado e nas mudanças de depositante** (estes três não faziam isso).

**Variantes por nicho.** Bebidas: inner de 6 ou 8 latas, caixa de 24, paletes de 10×10. Mercearia: caixas pesadas (latas de 116 oz, 22,6 kg por caixa) contra caixas leves e volumosas (salgadinhos, 2,3 kg). Farmácia: a "unidade" é a caixa de 100 comprimidos e a caixa de expedição traz 48. Roupas: a caixa muda por tamanho (72 em S–2XL, 36 em 3XL, 12 em 4XL–5XL), por isso cada tamanho é um SKU próprio. Autopeças: peças vendidas na sua própria caixa (um banco de mecânico de 91 cm).

**Exceções.**
- TI×HI que não bate com o fator (recusa).
- TI ou HI sem o outro (recusa).
- TI×HI informado em uma unidade que não é de palete (recusa).
- A ficha do fornecedor não bate (exemplo real: 100 × 0,44 oz não são 11,684 lb). É carregada como está e a verificação de peso ao fechar a caixa torna isso visível.
- O mesmo modelo com outra embalagem por mercado (exemplo real: um carregador com caixa de 30 em uma ficha e de 24 em outra). Resolve-se com o cadastro por depositante (3PL) ou com a regra de que o GTIN da caixa manda.
- Faltam medidas ou pesos: os cálculos dizem isso ("A caixa CAJA de AQF-20-24 não tem medidas") e não inventam.

### 3.2 Tipos de contêiner (catálogo)

`carton.type_set` com `kind` caixa, tote, gaiola, palete ou contêiner; medidas internas (em paletes: comprimento e largura do tabuleiro e altura do palete vazio), peso vazio, peso máximo, altura máxima carregada, quanto a carga pode sobressair, nível para aninhar e `standard` (de onde vêm as medidas). É importável.

Paletes reais carregados por `pnpm seed:productos` (seção 6.2).

### 3.3 LPN: ciclo de vida

| Processo | Comando | O que faz | Exceções |
|---|---|---|---|
| Criar e etiquetar | `lpn.create` | LPN vazio em um endereço, com tipo; etiqueta escaneada, SSCC gerado ou sequencial `LPN-…`. Pode nascer dentro de outro. | Etiqueta repetida; etiqueta já usada (LPN expedido ou anulado); SSCC inválido com o dígito esperado; SSCC sem prefixo GS1 configurado. |
| Aninhar | `lpn.nest` | Caixa dentro de palete, palete dentro de contêiner. | Dentro de si mesmo; dentro de algo que ele contém (círculo); de nível maior ou igual (palete dentro de caixa); destino fechado ou dentro de algo fechado; em outro endereço; depositantes diferentes; item diferente se o palete for monoproduto; já aninhado ali. |
| Desaninhar | `lpn.unnest` | A caixa sai do palete e fica solta no mesmo endereço. | Não está aninhado; o de fora está fechado. |
| Mover completo | `lpn.move` | Uma leitura move a árvore: atualiza o endereço de todos os nós e deixa **uma movimentação de estoque por saldo**, assim o livro bate. | Vai dentro de outro (move o de fora ou indica tirá-lo); parte reservada a um pedido (diz quais pedidos); expedido ou anulado; já está ali. |
| Montar (paletizar) | `lpn.build` | Coloca estoque solto de um endereço em um LPN novo ou existente, FEFO, na unidade escaneada; verifica padrão e limites. | Não há estoque solto livre suficiente; passa da altura, do peso, do TI×HI ou do empilhamento; LPN fechado; misturas não permitidas. |
| Dividir | `inventory.lpn_split` | Passa uma quantidade a outro LPN (novo ou existente). | Origem fechada ou anulada; destino em outro endereço; destino fechado. |
| Unir | `inventory.lpn_merge` | Todo o conteúdo de um passa para outro; os seus sub-LPN passam também; a etiqueta do primeiro é anulada. | Fechados; um dentro do outro; sub-LPN em outro endereço; reservado. |
| Reetiquetar | `inventory.lpn_relabel` | Muda a etiqueta; deixa histórico. | Expedido ou anulado; etiqueta repetida ou já usada; SSCC inválido. |
| Fechar | `lpn.close` | Filmado: nada entra nem sai, mas é movido completo. Valida altura (medida ou calculada por camadas), peso (balança ou calculado), TI×HI e empilhamento. | Vazio; já fechado; fora dos limites (bloqueia ou avisa conforme `pallet.limit_check`). |
| Reabrir | `lpn.reopen` | Para corrigir conteúdo, com motivo. | Não está fechado; expedido ou anulado. |
| Desmontar | `lpn.dismantle` | As caixas de dentro ficam soltas (ou dentro do de fora), o estoque próprio fica solto no endereço e a etiqueta é anulada. | Reservado; o de fora fechado. |
| Esvaziar | `lpn.empty` | O estoque fica solto (no mesmo ou em outro endereço); o tote fica vazio para ser reutilizado ou é retirado. | Traz LPN dentro (desmontar primeiro); fechado; reservado; já vazio. |
| Consultar | `view.lpn`, `view.lpns` | Árvore (do que faz parte, o que cada nível traz com lote, validade, número de série, depositante, quantidade e caixas + unidades soltas), medidas, histórico de estrutura (`lpn_event`) e movimentações. | — |
| Imprimir | `lpn.print`, `view.lpn_label` | Etiqueta ZPL com conteúdo, endereço e código (GS1-128 com `(00)` se for SSCC). | Impressora não cadastrada; etiqueta inválida. |

**Um LPN, um endereço.** Isso é garantido em duas camadas:
1. Na hora (`core/lpn.ts` a partir de `applyMovement`): se uma movimentação coloca mercadoria em um LPN que tem estoque em outro lugar, é recusada com "O LPN TAR-100 está em B-01-01-01: não pode ficar também em A-01-02-02".
2. Como garantia no banco: um gatilho diferido sobre os saldos verifica, ao terminar a transação, que todo o estoque do LPN (e do que ele traz dentro, e do que o contém) esteja em um único lugar. Mesmo que um processo futuro erre, o banco não deixa gravar. Escolheu-se diferido porque mover um palete completo são várias movimentações e, no meio, ele está sim "em dois lugares".

**A leitura do coletor.** Uma etiqueta GS1-128 de palete é lida como `(00)356…` ou `00356…` (20 dígitos). Todos os comandos aceitam essas formas e buscam o SSCC de 18.

### 3.4 Montagem de paletes de estoque

Para um item em um palete, `view.pallet_pattern` dá o padrão:
- Se o cadastro traz TI e HI (o que o fornecedor combinou), eles são usados; se não, são calculados: testa-se a caixa em pé e, se não disser "este lado para cima", deitada, nas duas orientações sobre o palete, e ganha a forma que dá mais caixas por palete.
- Reduz-se pela altura máxima (a mais restritiva entre a do tipo de palete, a do armazém ou depositante e a do cliente), pelo peso máximo e pelo empilhamento da caixa (empilhamento N ⇒ N + 1 camadas; "não empilhar" ⇒ uma camada).
- Exemplo real: Van Camp's 8 oz, o fornecedor diz 9×15 = 135 caixas; sobre um GMA de 907 kg de carga dinâmica (o mínimo publicado), com caixas de 6,739 kg cabem 14 camadas = 126 caixas, 125,2 cm e 867,6 kg. `lpn.build` com 136 caixas é recusado pelas duas coisas: o peso e o padrão.

### 3.5 Criação de caixas (cubagem)

`pack.suggest` sugere caixas do catálogo para o que foi separado de um pedido:
1. Separa em grupos o que pode ir junto: mesma temperatura (ambiente, refrigerado, congelado) e sem classes de risco incompatíveis (a tabela `hazard_incompatibility` do bloco de endereços). O que "é enviado na sua própria caixa" vai uma unidade por caixa.
2. Preenche cada grupo da unidade mais volumosa para a menor; escolhe a menor caixa onde cabe tudo o que resta; verifica que cada unidade caiba pelas medidas (lado maior contra lado maior) e que não passe do peso máximo; usa só a porcentagem de preenchimento configurada.
3. Para cada caixa, dá a ordem de arrumação: o pesado embaixo, o frágil em cima.

Ao fechar (`pack.close`), conforme `pack.box_capacity_check`: peso (balança ou calculado) contra o máximo do tipo de caixa, volume do conteúdo contra o interior, item que vai sozinho misturado, temperaturas misturadas e classes de risco incompatíveis. Bloqueia, avisa ou não verifica.

### 3.6 Montagem de paletes de saída

- **O que se junta** (`pallet.mix_scope`): só caixas do mesmo pedido; ou pedidos do mesmo cliente e do mesmo endereço de entrega (palete por parada); ou qualquer um. Nunca dois clientes, salvo "qualquer um".
- **Em que camada vai a caixa**: por superfície. Se a base da caixa já não cabe na camada de cima (com o preenchimento de camada configurado, 90% por padrão), ela sobe para a seguinte. É possível indicar a camada manualmente.
- **Empilhamento**: uma caixa que traz algo "não empilhar" não leva nada em cima; uma que aguenta N caixas não leva mais de N camadas em cima. É recusado ao colocar a caixa.
- **Pesado embaixo, frágil em cima** (`pallet.heavy_bottom`): avisa ou bloqueia se uma caixa vai em cima de outra mais leve ou de uma com itens frágeis.
- **Ao fechar o palete**: altura medida ou calculada (palete vazio + a caixa mais alta de cada camada) e peso de balança ou calculado contra os limites do tipo de palete, do armazém ou depositante, e de cada cliente e transportadora do que vai em cima; o tipo de palete que o cliente exige; se o cliente aceita paletes mistos.
- **Plano** (`view.pallet_plan`): para um ou vários pedidos, primeiro paletes completos monoproduto com o seu TI×HI e depois mistos com o pesado embaixo e o frágil ou "não empilhar" em cima; as unidades que não completam caixa são listadas à parte.

### 3.7 Etiquetas

- LPN: armazém, tipo, conteúdo (um item: SKU, descrição, quantidade, lote e validade; misto: as primeiras linhas), endereço e código de barras.
- Formato `lpn.label_format`: livre ou SSCC. SSCC = dígito de extensão + prefixo de empresa GS1 + referência serial + dígito verificador (módulo 10 com pesos 3 e 1), 18 dígitos. É impresso em GS1-128: Code 128 conjunto C com FNC1 no início e o identificador de aplicação (00).

---

## 4. Exceções (o que dá errado no galpão)

| # | Exceção | O que o sistema faz | Quem | Teste |
|---|---|---|---|---|
| X1 | Aninhar um LPN dentro de si mesmo | Recusa | Montador | "excepciones al anidar…" |
| X2 | Aninhar dentro de algo que ele contém (círculo) | Recusa e diz quem está dentro de quem | Montador | idem |
| X3 | Palete dentro de caixa | Recusa por nível (caixa < gaiola < palete < contêiner; ajustável por tipo) | Montador | idem |
| X4 | LPN em dois endereços | Recusa na hora; o banco recusa ao terminar, mesmo que se escreva direto | Qualquer um | "un LPN no queda en dos ubicaciones…" |
| X5 | Colocar ou tirar de um LPN fechado | Recusa; reabrir com motivo permite; fechado, pode ser movido completo | Montador, supervisor | "cerrado, embarcado y anulado…" |
| X6 | LPN expedido ou anulado | Não recebe mercadoria, não é movido, não é reetiquetado | — | idem, "etiqueta repetida…" |
| X7 | Mistura de depositantes | Nunca na mesma árvore (salvo configuração) | — | "mezclas…" |
| X8 | Mistura de lotes | Conforme `lpn.allow_mixed_lots` (por item, classe, depositante, armazém) | Qualidade | idem |
| X9 | Mistura de itens | Conforme `lpn.allow_mixed_items` (palete monoproduto) | — | idem |
| X10 | Mover, desmontar ou esvaziar com parte reservada | Recusa e diz os pedidos | Supervisor | "no se mueve, desarma ni vacía…" |
| X11 | Etiqueta duplicada ou já usada | Recusa ("já existe" / "já foi usada: não é reutilizada") | Recebedor | "etiqueta repetida…" |
| X12 | SSCC digitado errado | Recusa com o dígito verificador esperado | Recebedor | "con formato SSCC…" |
| X13 | Palete acima da altura | Bloqueia ou avisa (`pallet.limit_check`) e diz de quem é o limite | Montador | "cierre de tarima…", "cajas sobre tarima…" |
| X14 | Palete acima do peso | Igual, com peso de balança ou calculado | Montador | "arma una tarima monoproducto…" |
| X15 | Palete com mais caixas que o seu TI×HI | Bloqueia ou avisa | Montador | idem |
| X16 | Caixa que não pode ser empilhada em cima de outra | Recusa ao colocar a caixa; ao fechar um LPN, avisa que não cabe em um único palete | Montador | "cajas sobre tarima…", "una tarima con cajas que no se estiban…" |
| X17 | O pesado em cima do leve ou do frágil | Avisa ou bloqueia (`pallet.heavy_bottom`) | Montador | "pesado abajo…" |
| X18 | Mistura de clientes em um palete | Recusa; por parada, só mesmo cliente e endereço | Montador | "mezcla de clientes…" |
| X19 | Tipo de palete diferente do que o cliente pede | Recusa ao fechar | Montador | "cajas sobre tarima…" |
| X20 | Caixa acima do peso, do volume, item que vai sozinho, temperaturas ou riscos misturados | Bloqueia, avisa ou não verifica (`pack.box_capacity_check`) | Embalador | "cierre de caja…" |
| X21 | TI×HI que não bate com o fator | Recusa com a conta | Implantador | "TI×HI debe cuadrar…" |
| X22 | Escanear a caixa em um ajuste | Converte para unidades (antes contava caixas como unidades) | Estoque | "el ajuste por código de caja…" |
| X23 | Faltam medidas ou pesos no cadastro | Diz isso; não calcula com dados inventados | Implantador | "patrón de tarima…" |
| X24 | Desmontar ou esvaziar por engano | A mercadoria fica solta com movimentações; é montada de novo com `lpn.build`; nada é apagado | Supervisor | "desarmar suelta las cajas…" |

---

## 5. Configuração (multinível) e regras próprias

| Configuração | O que decide | Níveis | Valor de fábrica |
|---|---|---|---|
| `lpn.allow_mixed_items` | Palete ou caixa com vários itens | org, armazém, depositante, classe, item | sim |
| `lpn.allow_mixed_lots` | Vários lotes do mesmo item em um LPN | org, armazém, depositante, classe, item | sim |
| `lpn.allow_mixed_owners` | Dois depositantes em uma árvore de LPN | org, armazém | não |
| `lpn.label_format` | Etiqueta livre ou SSCC | org, armazém | livre |
| `lpn.sscc_company_prefix` | Prefixo GS1 da empresa | org, armazém | vazio |
| `lpn.sscc_extension_digit` | Dígito de extensão do SSCC | org, armazém | 0 |
| `pallet.max_height_cm` | Altura máxima carregada própria | org, armazém, depositante | sem limite |
| `pallet.max_weight_kg` | Peso máximo carregado próprio | org, armazém, depositante | sem limite |
| `pallet.limit_check` | Palete fora do limite: avisar ou bloquear | org, armazém, depositante | bloquear |
| `pallet.mix_scope` | O que se junta em um palete de saída | org, armazém, depositante | por pedido |
| `pallet.heavy_bottom` | Pesado embaixo, frágil em cima | org, armazém, depositante | avisar |
| `pallet.layer_fill_pct` | Superfície utilizável por camada | org, armazém | 90 % |
| `pack.box_capacity_check` | Verificação da caixa ao fechar | org, armazém, depositante | bloquear |

**Regras próprias sem programar.**
- Por cliente ou transportadora: `pallet.rule_set` (tipo de palete exigido, altura e peso máximos já com o palete, se aceita mistos). Ganha o limite mais restritivo entre tipo de palete, armazém e cliente, e a mensagem diz de quem é.
- Por item: `item.uom_set` (TI, HI, empilhamento, este lado para cima) e `item.handling_set` (frágil, enviado na sua própria caixa). Ambos importáveis pela migração em massa.
- Por tipo de contêiner: `carton.type_set` com `nestRank` para mudar o que vai dentro do quê (por exemplo, uma gaiola de nível 2 que pode ir sobre palete).

Como fica por nicho:
- **Alimentos e mercearia**: `lpn.allow_mixed_lots = false` por classe de perecíveis; `pallet.heavy_bottom = block`; latas pesadas embaixo e salgadinhos (frágil) em cima no plano.
- **Farmácia**: `lpn.allow_mixed_lots = false` no nível da organização, SSCC obrigatório, verificação de caixa em bloquear (temperatura).
- **E-commerce / 3PL**: `lpn.allow_mixed_owners = false` (já é assim), `pallet.mix_scope = customer` para paletes por parada, regra de palete para cada cliente de varejo.
- **Autopeças**: empilhamento e "enviado na sua própria caixa" para peças grandes; totes reutilizáveis com `lpn.empty`.
- **Loja de conveniência**: quase não usa LPN; usa sim a hierarquia de embalagem (receber e ajustar por caixa) e os totes de entrega.

---

## 6. Dados reais usados

Regra: o dado é guardado como a fonte o publica (com a sua unidade) e convertido com funções na visão (`inToCm`, `lbToKg`). O que a fonte não publica fica vazio e é listado. O peso por unidade do sistema é **derivado** (peso bruto da caixa dividido pelas unidades). As fichas da Conagra não dizem as unidades; verificou-se que são polegadas, libras e pés cúbicos porque o volume publicado bate (16,125 × 10,938 × 3,125 in = 0,319 ft³) e o líquido também (24 × 8 oz = 12 lb).

### 6.1 Produtos (18, sete tipos)

| SKU demo | Nicho | Produto | Inner | Caixa | Medidas da caixa | kg caixa | kg unidade (derivado) | Palete | O que a fonte não publica |
|---|---|---|---|---|---|---|---|---|---|
| VC-PB-8 | mercearia | Van Camp's Pork and Beans 8 oz | — | 24 | 40,96×27,78×7,94 cm | 6,739 | 0,281 | 9×15 (3.240 un.) | medidas da lata; GTIN |
| LC-NOOD-12 | mercearia | La Choy Chow Mein Noodles 12 oz | — | 12 | 50,48×29,53×22,86 cm | 4,567 | 0,381 | 8×5 (480) | medidas do pacote; GTIN |
| SJ-044 | mercearia | Slim Jim Original 0.44 oz | — | 100 | 35,72×21,59×24,61 cm | 6,303 | 0,063 | 14×4 (5.600) | GTIN; unidades reais por caixa (a ficha não bate) |
| AC-HOT-8 | mercearia | Andy Capp's Hot Fries 8 oz | — | 8 | 39,05×31,12×26,99 cm | 2,252 | 0,282 | 10×4 (320) | GTIN |
| DH-LEMON-116 | mercearia | Duncan Hines recheio de limão 116 oz | — | 6 | 47,63×31,75×18,1 cm | 22,589 | 3,765 | 8×7 (336) | SKU; GTIN |
| JONES-BL-24 | bebidas | Jones Soda Berry Lemonade 12 oz (3×8) | 8 | 24 | 38,79×26,34×12,29 cm | 9,525 | 0,397 | 10×10 (2.400) | medidas do pacote de 8; vida útil |
| JONES-DC-24 | bebidas | Jones Soda Diet Cola 12 oz (3×8) | 8 | 24 | 38,79×26,34×12,29 cm | 9,525 | 0,397 | 10×10 (2.400) | idem |
| AQF-20-24 | bebidas | Aquafina 20 fl oz | — | 24 | sem dado | sem dado | sem dado | — | medidas e peso da caixa; TI×HI |
| PF5-500 | descartáveis | Copo Frost-Flex PF5 5 oz (20 mangas de 25) | 25 | 500 | 32,39×26,04×26,04 cm | 4,082 | 0,008 | 14×4 (28.000) | GTIN; medidas da manga |
| PH-DLP2620 | eletrônicos | Carregador Philips DLP2620/05 | 5 | 30 | 52×33,6×22,5 cm | 4,54 | 0,083 (ficha) | — | TI×HI |
| PH-DLP2407 | eletrônicos | Carregador Philips DLP2407/37 | 2 | 8 | 34,8×21,34×13,46 cm | 0,85 | 0,06 (ficha) | — | TI×HI |
| PH-DLP1352 | eletrônicos | Carregador Philips DLP1352NB/94 | 6 | 36 | sem dado | sem dado | sem dado | — | peso; medidas do inner e da caixa; TI×HI |
| TYL-500-100 | farmácia | Tylenol Extra Strength 500 mg, 100 cápsulas | — | 48 | sem dado | sem dado | sem dado | — | medidas e pesos; TI×HI |
| GLV-NIT-M | farmácia | Luvas de nitrilo tamanho M, caixa com 100 | — | 10 | sem dado | sem dado | sem dado | — | medidas e pesos; TI×HI; GTIN |
| GILDAN-5000-M | roupas | Camiseta Gildan 5000 tamanho M | — | 72 | sem dado | sem dado | sem dado | — | medidas e peso da caixa |
| TRU-GAV3 | autopeças | Gaveta empilhável nº 3 Truper | 6 | 48 | sem dado | sem dado | sem dado | 384 un. | peso; medidas da master; TI×HI |
| TRU-CATA36 | autopeças | Banco de mecânico 36" Truper | — | 1 | sem dado | sem dado | sem dado | 26 un. | peso; medidas da caixa; TI×HI |
| FRAM-PH3593A | autopeças | Filtro de óleo Fram PH3593A (3,02 in × 3,39 in) | — | — | — | — | sem dado | — | peso; unidades por caixa; medidas da caixa; TI×HI |

Padrões que `pnpm seed:productos` calcula sobre GMA com 160 cm máximos (saída real desta branch): Van Camp's 9×14 (reduzido por peso), La Choy 8×5, Duncan Hines 8×4 (por peso: caixas de 22,6 kg), Jones 10×9 (por peso: 100 caixas passariam dos 907 kg), carregador DLP2620 6×6 calculado (149 cm).

### 6.2 Paletes

| Código | Medida | Altura | Tara | Carga usada | Fonte e observações |
|---|---|---|---|---|---|
| GMA-48X40 | 48×40 in (1219×1016 mm) | 14 cm (5,5–6 in) | 18,5 kg (ponto médio de 15–22 kg) | 907 kg (mínimo da faixa dinâmica de 2.000–2.800 lb) | Interlake Mecalux, "GMA pallet" |
| EUR-1200X800 | 1200×800 mm (EN 13698-1) | 14 cm | 5,4 kg | 1.000 kg dinâmica | Medida EUR/EPAL segundo a Mecalux; modelo de plástico TAEXP-03 do catálogo Alveo 2026 |
| ISO-1200X1000 | 1200×1000 mm (ISO 6780) | 14 cm | 9 kg | 1.250 kg dinâmica (800 no porta-palete) | Catálogo Alveo 2026, modelo TAR-01 vazado |
| MX-1200X1000-RACK | 1,20×1,00 m | 15 cm | 21 kg | 1.000 kg no porta-palete (1.200 dinâmica) | Catálogo Alveo 2026, STD1011 |

Sobre "o palete mexicano mais comum": **não encontrei uma fonte pública que diga isso**. No catálogo mexicano consultado, 1200×1000 mm é a medida com mais modelos para porta-palete, e o próprio catálogo descreve o STD1011 (1200×1000) como "medida americana"; o GMA estrito é 1219×1016. Deixo isso como decisão aberta (seção 10).

### 6.3 Regra de cliente real (exemplo)

Um fabricante pede aos seus fornecedores: GMA 48×40 ou 1200×1000, carga de menos de 48 in sem contar o palete, menos de 1.000 lb (455 kg), sem sobressair, o pesado embaixo, sem misturar destinos, e etiqueta de carga mista. `pnpm seed:productos` a carrega como regra do cliente `CLI-48IN` (135,9 cm com palete de 14 cm, 455 kg, GMA) e os testes a usam.

---

## 7. Fontes públicas consultadas

1. Interlake Mecalux, "GMA pallet" (medidas, altura, tara, cargas): https://www.interlakemecalux.com/blog/gma-pallet
2. Mecalux, "Euro pallet vs US pallet" (EUR 1200×800, EN 13698-1, ISO 6780, 1200×1000): https://www.mecalux.com/blog/euro-pallet-vs-us-pallet
3. Alveo, catálogo de paletes de plástico 2026 (modelos mexicanos 1200×800, 1200×1000, cargas estática, dinâmica e no porta-palete): https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf
4. Snap-on, Standard for Pallet and Unit Loads (altura, peso, sem sobressair, pesado embaixo, cargas mistas): https://Snapon.com/Snap-on-Files/Suppliers/Packaging-and-Labeling-Guidelines/StandardforPalletandUnitLoads.pdf
5. GS1 Austrália, SSCC (estrutura, AI 00): https://www.gs1au.org/standards/id-keys/sscc ; GS1 Suécia, "Create SSCC": https://gs1.se/en/guides/how-to-guides/create-sscc/
6. Guia de validação de SSCC com o algoritmo módulo 10 e o exemplo 356012345000000012: https://birth1mark.github.io/sscc-check/guide.html
7. Fichas de produto (dados de embalagem): Conagra Foodservice (Van Camp's, La Choy, Slim Jim, Andy Capp's, Duncan Hines), guia de foodservice da Jones Soda, ficha de especificação Frost-Flex PF5 (WebstaurantStore), fichas de produto Philips (DLP2620/05, DLP2407/37, DLP1352NB/94), McKesson (Tylenol 500 mg), Imperial Brady (Aquafina, luvas MND202), ficha da Gildan 5000, fichas técnicas Truper (GAV-3, CATA-36X), Plumbers Stock (Fram PH3593A). Cada URL está no seu registro em `apps/server/src/demo/productos-reales.ts`.
8. Liverpool, manual de volumetria para fornecedores (como as caixas são medidas, simbologia de orientação, empilhamento e limite de empilhamento, altura máxima de 2,60 m em um CD): https://portal-servicios.liverpool.com.mx/irj/go/km/docs/documents/Anonymous/Est%c3%a1ndares%20de%20Entrega/Volumetria/Manual%20de%20proveedor%20-%20Volumetr%23a%20Soft%20Line%2c%20Hard%20Line%20y%20Big%20Ticket%20V5.2%2020190129.pdf

Foram usadas só para entender processos e tomar medidas; não se copiou texto, telas nem código de nenhum fornecedor de WMS.

---

## 8. Matriz de lacunas

Estado "antes" contra a branch base `fase-9` (28560e6).

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| LPN aninhado (palete > caixa) | Falta (LPN plano) | Cumpre | `lpn.nest`; teste "arma cajas, las anida…" |
| Detalhe do LPN por item, lote, validade, número de série, depositante | Parcial (saldos sem visão) | Cumpre | `view.lpn` (nós com linhas e caixas + soltas) |
| Tipos de contêiner com medidas e tara | Parcial (só caixas e palete de embalagem) | Cumpre | `carton.type_set` com gaiola, contêiner, altura máxima, nível, fonte |
| Mover a árvore com uma leitura, uma movimentação por saldo | Parcial (`putaway.confirm_lpn` só tarefas de endereçamento, sem sub-LPN) | Cumpre | `lpn.move`; o teste conta movimentações e livro |
| Criar, desaninhar, dividir, unir, reetiquetar, desmontar, esvaziar | Parcial (dividir, unir e reetiquetar planos) | Cumpre | comandos de 3.3; testes do bloco |
| Histórico do LPN | Falta | Cumpre | `wms.lpn_event` + movimentações em `view.lpn` |
| X1–X3 aninhar (si mesmo, círculo, palete em caixa) | Falta | Cumpre | "excepciones al anidar…" |
| X4 LPN em dois endereços | Parcial (só ao receber) | Cumpre (na hora e garantia no banco) | "un LPN no queda en dos ubicaciones…" |
| X5–X6 fechado, expedido, anulado | Falta | Cumpre | "cerrado, embarcado y anulado…" |
| X7–X9 misturas em LPN | Falta | Cumpre (configuráveis) | "mezclas…" |
| X10 mover com parte reservada | Parcial (só ao unir) | Cumpre, diz os pedidos | "no se mueve, desarma ni vacía…" |
| X11–X12 etiqueta duplicada, usada, SSCC | Parcial (duplicada ao reetiquetar) | Cumpre | "etiqueta repetida…", "con formato SSCC…" |
| Hierarquia com TI, HI, empilhamento, este lado para cima | Parcial (fator, medidas, peso) | Cumpre | `item.uom_set`; "TI×HI debe cuadrar…" |
| Conversão por fator em ajustes, estado e depositante | Falta (contava caixas como unidades) | Cumpre | "el ajuste por código de caja…" |
| Padrão de palete (TI×HI) calculado e reduzido | Falta | Cumpre | `view.pallet_pattern`; testes de padrão |
| Montagem de palete de estoque com validação | Falta | Cumpre | `lpn.build`; "arma una tarima monoproducto…" |
| Fechamento de palete com altura e peso | Falta | Cumpre | `lpn.close`, `pack.close`; X13–X15 |
| Limites por cliente ou transportadora | Falta | Cumpre | `pallet.rule_set`; "cajas sobre tarima…" |
| Palete misto por pedido ou parada, mistura de clientes | Falta (só mesmo pedido) | Cumpre | `pallet.mix_scope`; "mezcla de clientes…" |
| Camadas, empilhamento, pesado embaixo no palete de saída | Falta | Cumpre | `pack.nest`/`pack.open`; X16–X17 |
| Plano de paletes para um pedido ou parada | Falta | Cumpre | `view.pallet_plan`; "plan de tarimas…" |
| Cubagem com incompatíveis, vai sozinho, ordem de arrumação | Parcial (volume e peso) | Cumpre | `pack.suggest`; "cartonización…" |
| Validação da caixa ao fechar (peso, volume, misturas) | Parcial (peso contra o esperado) | Cumpre | "cierre de caja…" |
| Etiqueta de LPN e SSCC GS1-128 | Falta | Cumpre | `view.lpn_label`, `lpn.print`; "con formato SSCC…" |
| Produtos e paletes reais citados | Falta | Cumpre (18 produtos, 4 paletes, 1 regra) | `productos-reales.ts`, `pnpm seed:productos` |
| Tela de contêineres | Falta | Cumpre | `/contenedores` |
| RF montar, aninhar, mover, fechar, desmontar | Parcial (receber e endereçar palete) | Cumpre | `ui.ts`; teste de fluxos RF existente |

---

## 9. Mudanças em arquivos compartilhados

- `core/inventory.ts` (`applyMovement`): 4 linhas que chamam `assertLpnAccepts` quando uma movimentação coloca mercadoria em um LPN vinda de fora dele.
- `core/errors.ts`: o código do banco `WM409` (regras com mensagem própria, como "um LPN em dois endereços") é traduzido para conflito com a sua mensagem.
- `modules/inventory.ts`: `inventory.adjust` e `inventory.change_status` multiplicam pelo fator da unidade escaneada; `inventory-control.ts`: o mesmo em `inventory.owner_change` e nos três utilitários de LPN.
- `modules/outbound.ts`: `pack.open` com palete passa por `placeOnPallet`; `pack.close` aceita `heightCm` e chama `checkContainerOnClose`.
- `modules/locations.ts`: `item.uom_set` com TI, HI, empilhamento e orientação; `view.item_packaging` os mostra.
- `modules/security.ts`: permissões `lpn.*` e `pallet.*` na supervisão e as do galpão na operação (a migração as adiciona às organizações existentes).
- `labels/code128.ts`, `labels/zpl.ts`: GS1-128.
- `test/inventario.test.ts`: uma linha. Reetiquetar com o código de um LPN que foi unido (e por isso anulado) agora diz "já foi usada" em vez de "já existe".

---

## 10. Pendente (dito com honestidade) e decisões abertas

1. **Carregar um palete de saída no caminhão não carrega as suas caixas.** `load.scan` (bloco de carga) registra só o contêiner escaneado; se as caixas vão sobre um palete, hoje elas são escaneadas uma a uma. O natural é que escanear o palete carregue as suas caixas (e que descarregá-lo as descarregue). Não mudei isso porque é do bloco de carga e mexe na sua contagem de "esperados"; é uma mudança pequena.
2. **Os paletes de saída misturados por parada continuam pendurados em um pedido.** `wms.container.order_id` é obrigatório; um palete por parada é do pedido com o qual foi aberto e leva caixas de outros pedidos do mesmo cliente. O romaneio dos outros pedidos mostra as suas caixas com "no palete X". Um palete sem pedido exigiria mexer em cargas e expedição.
3. **Os LPN de estoque e as caixas de saída são dois mundos.** Ao separar, a mercadoria sai do LPN e vai para a área de preparação sem LPN; a embalagem registra as suas caixas em `wms.container`. Separar um palete completo (LPN) direto para a expedição sem desmontá-lo está pendente (o bloco de separação já o anotou como pendência 7).
4. **Contagem de estoque dentro de LPN.** `count.submit` continua contando só o que não está em LPN (pendência do bloco de estoque); contar "por LPN" (escaneio a etiqueta e confirmo o conteúdo sem abri-la) é o próximo passo.
5. **Arrumação das caixas na camada.** O cálculo de camadas é por superfície com uma porcentagem de preenchimento, não uma arrumação geométrica exata (não desenha onde vai cada caixa nem padrões amarrados). É o honesto para uma proposta ao montador; um otimizador 3D seria outra rodada.
6. **O empilhamento no palete de saída** usa o empilhamento da unidade caixa dos itens que a caixa de embalagem traz; uma caixa de embalagem com um item "não empilhar" herda essa restrição.
7. **Etiqueta**: um único modelo de LPN (4×6 in). Modelos por cliente (etiqueta de palete com dados do cliente, como o varejo pede) ficam para o bloco de personalização.
8. **E2E**: adicionei `/contenedores` a `pantallas.spec.ts`, mas não executei o Playwright nesta máquina.

**Decisões para o dono do projeto.**
- Qual palete tomamos como "padrão mexicano" na demo? Proponho 1200×1000 mm (MX-1200X1000-RACK) enquanto não houver uma fonte que diga outra coisa; se você conhecer uma norma ou associação mexicana que o fixe, eu a cito.
- Valores de fábrica: escolhi bloquear ao fechar um palete fora do limite e ao fechar uma caixa acima do peso ou com misturas incompatíveis, e só avisar em "pesado embaixo". Assim para todos os nichos?
- O catálogo usa produtos de marcas dos Estados Unidos porque são as que publicam fichas logísticas completas (TI×HI, peso e medidas da caixa). Se você tiver acesso a fichas logísticas mexicanas públicas (de autosserviço ou de fabricantes), eu as substituo.
