<!-- fuente: docs/procesos/nichos.md 9f09d1496dd1 -->
# Nichos: como opera cada tipo de armazém e o que o almacen-abierto cobre

[Español](../../procesos/nichos.md) · [English](../../en/procesos/nichos.md) · [简体中文](../../zh-CN/procesos/nichos.md) · [日本語](../../ja/procesos/nichos.md) · **Português** · [Deutsch](../../de/procesos/nichos.md)

Este documento amplia a pesquisa de processos (endereços, entradas, separação, carregamento, pátio, mão de obra, estoque, devoluções/VAS e escalas) olhando o armazém por **tipo de operação**. Um mesmo WMS é configurado de forma muito diferente para uma farmácia e para um frigorífico ou uma loja de móveis: mudam as zonas, as unidades de medida, a rotação, o que se recusa na doca e o que nunca pode ser misturado. Aqui está, para cada nicho, como o armazém opera, seus processos e exceções, a regulação que o afeta, suas regras de armazenagem, seus indicadores e o que do almacen-abierto o cobre hoje, com evidência.

Não é assessoria jurídica: as normas são citadas para entender o que a operação exige e o que o sistema precisa poder registrar. Cada empresa confirma com seu responsável técnico, de segurança ou jurídico o que se aplica a ela. A maioria das normas citadas é mexicana (NOM, COFEPRIS).

Legenda de cobertura: **atende** (há comando ou regra e teste), **parcial** (é possível com o que existe, mas com trabalho manual ou sem o controle completo), **falta** (não existe).

Base revisada: branch `fase-9` (commit 28560e6) mais o que esta branch acrescenta (`ola2-nichos`).

---

## 1. O que todos os nichos compartilham

### 1.1 Medidas reais com que se trabalha

- **Palete americano (GMA ou "ISO")**: 48 x 40 in = 121,9 x 101,6 cm; carga dinâmica de 900 a 1.270 kg e estática de 1.100 a 2.100 kg (Mecalux). É o mais comum no México pelo comércio com os Estados Unidos.
- **Palete europeu**: 120 x 80 cm (Mecalux). No México também circula o de 120 x 100 cm entre fabricantes e distribuidores (fabricantes locais de paletes o vendem sob medida); confirme com cada cliente antes de configurar posições de porta-paletes.
- A demonstração cadastra os dois primeiros no catálogo de caixas e paletes (`carton.type_set`, códigos `TAR-GMA` e `TAR-EUR`). A **altura máxima de carga** (150 cm) e o **peso máximo** (900 kg) registrados ali são política da demonstração: cada armazém coloca o que o vão livre do seu porta-paletes deixa passar e o que o seu palete aguenta.
- **Unidades de medida**: quase todo nicho trabalha pelo menos com unidade, caixa e palete; alguns têm mais (o vergalhão é vendido por barra de 12 m, por metro ou por tonelada; o frango fresco, por quilo; a água, por garrafa e por fardo de 6). No almacen-abierto, a hierarquia vive em `item.uom_set` / `item.create` (`uoms` com nível, fator, medidas e código por nível) e as quantidades aceitam decimais para unidades de peso.
- **Códigos de barras**: os produtos reais trazem o GTIN do fabricante. A demonstração **não** os usa como próprios: gera EAN-13 com prefixo GS1 **29** (reservado para uso interno) e dígito verificador correto (`codigoInterno` em `src/demo/nichos/productos.ts`).

### 1.2 Regras de rotação e de mistura

| Regra | Onde é usada | Como se configura hoje |
|---|---|---|
| FIFO (primeiro a entrar) | Autopeças, construção, mercearia sem validade curta | `outbound.allocation_strategy` = FIFO (por armazém, classe, item, depositante) |
| FEFO (primeiro a vencer) | Farmácia, alimentos, cosméticos, bebidas, agrícola | `outbound.allocation_strategy` = FEFO |
| Validade mínima para o cliente | Alimentos, farmácia | `outbound.min_remaining_shelf_life_days` por classe ou cliente |
| Validade mínima para receber | Farmácia, alimentos | `inbound.min_shelf_life_days` + `inbound.short_shelf_life_action` (recusar, bloquear ou aprovar) |
| Um item por posição | Farmácia (apresentações parecidas), moda (tamanhos), peças pequenas | atributo de endereço `allowMixedItems: false` |
| Um lote por posição | Frigorífico, farmácia de alto volume | `allowMixedLots: false` |
| Uma validade por posição | Alimentos | `allowMixedExpiry: false` |
| Um depositante por endereço | 3PL, shopping center | `allowMixedOwners: false` e `inventory.location_owner_codes` por zona |
| Temperatura | Frio, farmácia, cosméticos | `temperatureClass` no item e no endereço + `location.enforce_temperature_class` |
| Controlados | Farmácia, hospital | `controlled` no item e no endereço |
| Perigosos | Químicos, agrícola, autopeças, eletrônicos | `hazardClass` + `hazmatApproved` + tabela `hazard.incompatibility_set` (mesmo endereço ou mesma zona) |
| Famílias que não se misturam (úmido com seco, alimento com químico) | Mercearia, pets, agrícola, loja mista | **falta** como regra geral: hoje, só por zonas de endereçamento por classe (`inbound.putaway_zone_codes`) e por classe de risco. O bloco "regras" desta mesma onda trabalha nisso |

### 1.3 Como ler cada ficha

Cada nicho tem: como opera, processos particulares, exceções típicas (o que dá errado no galpão), regulação, regras de armazenagem, indicadores (KPI), cobertura do almacen-abierto e que configurações ou regras convirá definir quando os blocos "lpn", "regras", "motor" e "admin" desta onda forem integrados.

---

## 2. Resumo por nicho

| Nicho | O que o torna diferente | Cobertura hoje | Cenário `seed:nicho` |
|---|---|---|---|
| Mercearia e bens de consumo | Alto volume de caixas, palete misto, FEFO leve, separação de químicos de limpeza | parcial | não (ver loja em `seed:escala`) |
| Refrigerados e congelados | Temperatura em cada passo, recusa na doca, FEFO, peso variável | parcial alto | **frio** |
| Bebidas | Pesado, camadas e paletes mistos, vasilhame retornável | parcial | não |
| Farmácia e dispositivos | Quarentena com liberação sanitária, cadeia fria, controlados, recall de lote | parcial alto | **farmacia** |
| Hospital | Níveis par por andar, consignação, dose unitária | parcial | não |
| Químicos e industriais | Segregação por classe, fichas de segurança, derramamentos | parcial | não |
| Autopeças | Muitos SKUs pequenos, pneus, baterias, cascos, equivalências | parcial alto | **refacciones** |
| Eletrônicos e alto valor | Série por unidade, gaiola, baterias de lítio | parcial | não |
| Moda e calçados | Matriz estilo-cor-tamanho, coleção, devoluções altas | parcial alto | **moda** |
| E-commerce de unidade avulsa | Pedidos de 1-2 unidades, horário de corte, embalagem por unidade | parcial alto | **moda** |
| 3PL multicliente | Depositantes isolados, cobrança por evento, regras por cliente | parcial alto | não (ver shopping em `seed:escala`) |
| Loja de conveniência | Estoque dos fundos pequeno, ressuprimento da área de vendas, perdas | atende (escala) | `seed:escala tienda` |
| Shopping center com lojistas | Doca compartilhada, lojistas isolados, cobrança | atende (escala) | `seed:escala plaza` |
| Móveis e volumosos | Uma unidade = várias caixas, piso, duas pessoas | falta o essencial | não |
| Materiais de construção | Pátio a céu aberto, peso, unidades incomuns (tonelada, metro) | parcial | não |
| Cosméticos | Lote e validade, aerossóis inflamáveis, amostras | parcial | não |
| Livros e papelaria | Consignação, devoluções à editora, ISBN | parcial | não |
| Agrícola (fertilizantes, sementes, agroquímicos) | Oxidantes, agrotóxicos isolados, safra | parcial | não |
| Pets | Sacos pesados, ração e medicamento veterinário | parcial | não |

---

## 3. Fichas por nicho

### 3.1 Mercearia e bens de consumo (CD de distribuidor ou de rede)

**Como opera.** Recebe paletes completos de fabricantes (muitos com ASN e SSCC), guarda em porta-paletes seletivo ou dupla profundidade e separa para lojas por caixa e, para lojas pequenas, por unidade. O pedido da loja chega em onda por rota de entrega; monta-se palete misto (pesado embaixo, frágil em cima) e carrega-se na ordem inversa das paradas.

**Processos particulares.** Recebimento por palete completo; cross-dock de promoções; separação por caixa e por camada; ressuprimento das posições de separação; montagem de palete misto por rota; devolução de mercadoria da loja (vencidos, maltratados); conciliação de bonificações com o fabricante.

**Exceções típicas.** Caixa amassada ou úmida no palete (separa-se a caixa, não se recusa o palete); o ASN traz outro lote; produto de limpeza junto de alimento; palete mal montado que cai no caminhão; a loja devolve produto vencido que o CD vendeu com pouca validade.

**Regulação.** NOM-251-SSA1-2009 (norma mexicana de práticas de higiene): armazenar por natureza e identificado para aplicar PEPS, ou seja, FIFO (5.6.9), sobre paletes ou prateleiras e não no chão (5.4.3), detergentes e tóxicos em área separada e delimitada (5.4.2), agrotóxicos em área isolada e de acesso restrito (5.10.10).

**Regras de armazenagem.** Químicos de limpeza em zona própria; alimentos a granel separados de embalados; pesado embaixo; FEFO no perecível e FIFO no restante; capacidade do porta-paletes por peso.

**KPI.** Nível de serviço por linha e por caixa (fill rate), acurácia do estoque (IRA), caixas separadas por hora, perdas por validade, devoluções das lojas.

**Cobertura.**
- Recebimento por palete com LPN: atende (`receipt.receive_lpn`, teste "recepción ciega y tarima completa (LPN)").
- Separação por caixa ou por unidade: atende (`outbound.pick_by_uom`).
- FEFO / FIFO por classe: atende (`outbound.allocation_strategy`, teste "asigna FEFO, surte por ola").
- Ressuprimento das posições: atende (`replenish.generate`, `seed:escala tienda`).
- Palete misto por rota com regra de pesado embaixo: **parcial** (há `pack.nest` e cargas com paradas, mas não há regra de sequência por peso ou fragilidade).
- Separar químicos de alimento: **parcial** (zonas de endereçamento por classe; não há uma regra de "famílias incompatíveis" fora das classes de risco).
- Separação por camada: **falta**.

**Quando os outros blocos forem integrados.** Com "regras": famílias Alimento, Limpeza e Granel com segregação por zona. Com "lpn": palete misto com seu conteúdo por caixa (sub-LPN). Com "motor": regra própria "caixa com menos de N dias de validade não vai para a loja X".

### 3.2 Alimentos refrigerados e congelados (cadeia fria)

**Como opera.** Câmaras de refrigeração (0 a 4 °C para laticínios e carnes) e de congelamento (-18 °C ou menos), docas com vedação e túnel; cada linha é recebida com sua temperatura; endereça-se rápido para não quebrar a cadeia; FEFO estrito com validade mínima por cliente; muito produto de peso variável.

**Processos particulares.** Medição de temperatura no recebimento; inspeção de congelados (cristais de gelo = descongelado); endereçamento prioritário; separação na câmara com rodízio de pessoal por causa do frio; peso real por caixa (frango, queijo, carne); perda por validade; recall de lote.

**Exceções típicas.** O caminhão chega quente; congelado com sinais de descongelamento; o operador de empilhadeira deixa um congelado na refrigeração "porque estava mais perto"; lote com pouca validade para o cliente; caixa com peso fora da tolerância; falha do equipamento de frio (todo o estoque de uma câmara fica sob suspeita).

**Regulação.** NOM-251-SSA1-2009: refrigeração de no máximo 7 °C (5.5.2) e congelamento que mantenha o produto congelado (5.5.3); termômetro ou registrador visível (5.2.5); registro de temperaturas com data, hora e equipamento (6.6.1); critérios de recusa no recebimento: refrigerados acima de 4 °C e congelados com sinais de descongelamento (5.6.7 e tabela 1); o recusado é marcado e separado (7.4.3).

**Regras de armazenagem.** Congelado nunca na refrigeração nem o contrário; um lote por posição para que o FEFO seja exato; cru separado de cozido (5.5.5); nada no chão.

**KPI.** Desvios de temperatura, tempo da doca à câmara, perda por validade, acurácia por peso, cumprimento da validade mínima por cliente.

**Cobertura.**
- Temperatura obrigatória ao receber, faixa por classe e ação (recusar ou bloquear): atende (`inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action`; cenário **frio**, teste "un día: temperatura al recibir, congelado tibio retenido y rechazado...").
- Classe de temperatura no endereço e no item, com bloqueio: atende (cenário **frio**, exceção "VEGETALES es congelado y la ubicación F2-01-01-01 es refrigerado").
- Parecer de qualidade sobre o bloqueado: atende (`receipt.inspection_decide`).
- FEFO com validade mínima por família: atende (o lote de leite que vence em 3 dias não é alocado; a família pede 5).
- Peso variável: atende (`catchWeight` + `actualWeightKg`, testes em `ubicaciones.test.ts`). Na demonstração, o frango fresco é controlado por quilo (quantidades com decimais).
- Perda por validade com motivo: atende (`inventory.adjust` categoria shrinkage).
- Registro contínuo de temperatura das câmaras (sensores) e alerta: **falta**.
- Tempo máximo fora do frio entre a doca e a câmara: **falta**.
- Leitura de GS1-128 (lote, validade e peso no código da caixa): **parcial** (`parseGs1` no coletor RF preenche item, lote, validade, série, quantidade e SSCC em uma leitura; falta o peso, AI 310n).
- Falha de câmara: bloquear tudo de uma zona de uma vez: **parcial** (`inventory.hold_place` por endereço; não por zona em um único passo).

**Quando os outros blocos forem integrados.** "regras": famílias Laticínios, Carnes e Congelados com segregação cru/cozido. "motor": regra "se a temperatura do caminhão passou de X por mais de Y minutos, tudo para quarentena". "admin": relatório de temperaturas por recebimento.

### 3.3 Bebidas

**Como opera.** Produto pesado e de alto giro (refrigerantes, água, cerveja, sucos); é recebido em palete completo da fábrica; separa-se por camada ou por caixa; a rota entrega nas lojas e recolhe o vasilhame retornável vazio.

**Processos particulares.** Separação por camada; palete misto; controle do vasilhame retornável como ativo que sai cheio e volta vazio; inspeção e classificação de vasilhames; FEFO pela data de consumo preferencial.

**Exceções típicas.** Palete que desmorona (vidro quebrado); vasilhame que volta sujo ou lascado; o cliente devolve menos vasilhame do que levou; lote com data curta que a rede não aceita.

**Regulação.** NOM-251-SSA1-2009 para higiene; bebidas alcoólicas com restrição de venda (é regra do cliente ou da loja, não do armazém).

**Regras de armazenagem.** Vidro não se empilha como PET; peso máximo por posição (um palete de água pesa perto de uma tonelada); vasilhame vazio em zona própria (não é estoque vendável).

**KPI.** Caixas por hora, quebras, recuperação de vasilhame, cumprimento da janela de entrega.

**Cobertura.**
- FEFO, palete completo, carga por paradas: atende.
- Capacidade por peso do endereço: atende (teste "mover a ubicación llena por peso se rechaza").
- Vasilhame retornável como ativo por cliente (empréstimo e devolução com saldo por cliente): **falta**. É possível aproximar com um item "vasilhame vazio" e devoluções, mas sem saldo por cliente.
- Separação por camada: **falta**.

### 3.4 Farmácia e dispositivos médicos (distribuidor ou CD de rede)

**Como opera.** Tudo entra em quarentena até que o responsável técnico revise documentos e certificado e o libere; áreas de recebimento, quarentena, aprovado, rejeitado, devoluções e controlados separadas; cadeia fria de 2 a 8 °C para insulinas e vacinas; FEFO estrito; rastreabilidade por lote até o cliente; recall de lote em horas.

**Processos particulares.** Liberação sanitária por outra pessoa; recebimento com temperatura para a cadeia fria; guarda de controlados (entorpecentes e psicotrópicos) em gaiola com acesso restrito; separação FEFO com validade mínima por cliente; recall de lote (por alerta sanitário, falsificação ou roubo); devoluções de farmácia com inspeção; destruição com evidência.

**Exceções típicas.** Insulina que chega fora da faixa; lote com validade curta; produto de um lote com alerta; controlado endereçado fora da gaiola; diferença de contagem em controlados (investiga-se, não se ajusta simplesmente). Caso real: o alerta 368-2024 do Invima (Colômbia) sobre o lote M24J477 de Electrolit, 12.000 unidades roubadas: os distribuidores devem se abster de distribuí-lo.

**Regulação.** Ley General de Salud, Reglamento de Insumos para la Salud, Suplemento da FEUM (Farmacopeia mexicana) para estabelecimentos, NOM-059 e NOM-241 (citados pela Alta Directiva Sanitaria da COFEPRIS, a autoridade sanitária mexicana, de 2022 para distribuidores, que também pede registrar lote e validade em cada transação, conservar os registros por 3 anos, procedimento de devoluções, separar o produto suspeito e rastreabilidade para recalls). O formulário de verificação da COFEPRIS para armazéns de distribuição revisa áreas restritas, quarentena, rejeitados separados e controle de temperatura. A insulina Humulin N é conservada entre 2 e 8 °C e não pode ser congelada (bula para o profissional).

**Regras de armazenagem.** Quarentena fria para o que é frio e quarentena controlada para o controlado (a quarentena também é um endereço de armazenagem); um produto por posição para evitar confusão entre apresentações; FEFO; rejeitados e devoluções separados.

**KPI.** Acurácia por lote, tempo de liberação da quarentena, desvios de temperatura, tempo de resposta a um recall, entregas completas e no prazo, perda por validade.

**Cobertura.**
- Receber em quarentena e liberação por outra pessoa com parecer: atende (`inbound.receive_to_quarantine`, `receipt.inspection_decide`; cenário **farmacia**: 11 de 11 linhas em quarentena e liberadas pelo responsável da qualidade).
- Recusa por temperatura e por validade curta na doca, como divergência: atende (cenário **farmacia**).
- Controlados só em endereço controlado: atende (exceção "FAR-RIVOTRIL-2-30 es un artículo controlado: solo se guarda en ubicaciones controladas...").
- Bloqueio de lote que deixa de ser alocado: atende (`lot.hold`; o teste verifica que o lote bloqueado não foi alocado a nenhum pedido).
- FEFO com validade mínima: atende.
- Destruição com evidência e aprovação: atende (`disposal.create`).
- Livro de controle de controlados (entradas, saídas e estoque por receita ou nota fiscal) como relatório: **parcial** (as movimentações estão lá; falta o relatório com o formato).
- Rastreabilidade para frente de um lote (para quais clientes saiu) em uma consulta: **falta**. Hoje se reconstrói com `view.movements` e os pedidos.
- Validar receita ou licença do cliente para vender controlados: **falta**.
- Monitoramento de temperatura das câmaras: **falta**.

**Quando os outros blocos forem integrados.** "regras": famílias Medicamentos, Cadeia fria, Controlados, Dispositivos (na demonstração, já são classes com classe pai). "admin": perfil "Responsável técnico" com permissão de liberar e bloquear; relatório de livro de controlados; campo "registro sanitário" no item. "motor": regra "um controlado só é separado para clientes com licença vigente".

### 3.5 Hospital

**Como opera.** Almoxarifado central e subalmoxarifados nos andares; os serviços pedem por nível par (quantidade-alvo por endereço); dose unitária na farmácia hospitalar; implantes e material de osteossíntese em consignação do fornecedor (paga-se ao usar).

**Processos particulares.** Ressuprimento por nível par ou duas gavetas; separação para os serviços por carrinho; consignação com relatório de consumo ao fornecedor; controlados com dupla assinatura; validade de material estéril.

**Exceções típicas.** Serviço que acumula material (excesso de estoque); falta de algo que existe em outro andar; material vencido escondido em uma gaveta; implante usado que não foi informado.

**Regulação.** As mesmas da farmácia para medicamentos e controlados; regras internas do hospital para consignação.

**Dados públicos úteis.** Um artigo da Canon BPO sobre níveis par relata endereços mal administrados com até 30% dos produtos acima de seis meses de consumo (risco de vencimento) e 20 a 30% mais esforço para contar, separar e entregar.

**KPI.** Faltas por serviço, dias de estoque, vencidos, consumo de consignação conciliado.

**Cobertura.**
- Nível par por endereço: atende como mínimo e máximo (`replenish.rule_set`, `location.slot_set`).
- Subalmoxarifados como armazéns ou zonas com transferências: atende (`inventory.transfer_*`).
- Consignação (depositante = fornecedor, cobrança ao consumir): **parcial** (depositante por estoque e `inventory.owner_change` com aprovação; falta o relatório de consumo ao fornecedor).
- Dose unitária (desmontar caixa em unidades com seu lote): **parcial** (kits e desmontagem, `kit.unbuild`).

### 3.6 Químicos e industriais

**Como opera.** Tambores, baldes, bombonas e IBC; cada substância com sua ficha de dados de segurança; segregação por classe de risco; áreas com ventilação e contenção de derramamentos; quantidades máximas por área.

**Processos particulares.** Recebimento com revisão do rótulo e da ficha de segurança; endereçamento conforme a tabela de segregação; separação por embalagem completa ou fracionada (transvase); controle de derramamentos.

**Exceções típicas.** Embalagem amassada ou com vazamento; rótulo ilegível; duas classes incompatíveis na mesma posição; quantidade em uma área que excede o máximo do estudo de risco.

**Regulação.** NOM-005-STPS-1998 (norma mexicana de segurança no trabalho com substâncias perigosas): zonas específicas para armazenar substâncias perigosas (9.6), recipientes identificados (9.7) e fechados (9.8), enchimento máximo de 90% (9.2), contenção de derramamentos (5.10), quantidades máximas por área segundo o estudo de risco (8 c) e fichas de segurança de tudo o que está armazenado (8 a). NOM-018-STPS-2015: identificação e comunicação de perigos com o Sistema Globalmente Harmonizado (GHS).

**Regras de armazenagem.** Tabela de segregação por classe (por exemplo, oxidantes longe de inflamáveis, corrosivos longe de inflamáveis); perigosos só em endereços aptos; nada de perigosos acima do nível dos olhos se for líquido corrosivo (prática comum).

**KPI.** Incidentes e derramamentos, cumprimento da segregação na auditoria, estoque contra o máximo permitido.

**Cobertura.**
- Classe de risco, endereço apto e tabela de incompatibilidades por endereço ou zona: atende (testes "peligrosos incompatibles juntos se rechazan..." e "peligrosos solo en ubicaciones aptas").
- Ver o que já viola uma incompatibilidade recém-declarada: atende (`hazard.incompatibility_set` devolve os conflitos atuais).
- Quantidade máxima por zona ou área (por classe): **falta**.
- Ficha de segurança vinculada ao item e ao recebimento: **parcial** (pode ser guardada como atributo; não é exigida).
- Embalagem com vazamento ao receber: atende como avariado (`damagedQty`).

### 3.7 Autopeças

**Como opera.** Dezenas de milhares de SKUs, a maioria pequenos e de baixo giro; pneus no porta-paletes deles; baterias em zona para corrosivos; balcão e oficinas que pedem pouco e com urgência; equivalências entre números de peça; cascos (núcleos) que voltam para gerar crédito.

**Processos particulares.** Endereçamento por tamanho (gaveta, estante, cantilever para escapamentos, porta-pneus); slotting por giro (A na "zona de ouro", da cintura ao ombro); kits de serviço (freios); equivalências e substitutos; devolução de cascos ao fabricante; contagem dos A toda semana, dos B todo mês e dos C a cada trimestre (Cleverence).

**Exceções típicas.** Não está na posição (endereçado errado); número de peça substituído por outro; a oficina devolve uma peça que não serviu; bateria descarregada por ser velha; pneu com vários anos de fabricação.

**Regulação.** Baterias de chumbo-ácido: resíduo perigoso no fim da vida útil (o casco é devolvido ao fabricante ou a um reciclador autorizado). No transporte, uma bateria "não derramável" pode ficar isenta se passar no ensaio correspondente: confirme com a ficha do fabricante.

**Regras de armazenagem.** Baterias embaixo e em estante reforçada apta para corrosivos; óleos e aerossóis em armário; pesado embaixo; famílias juntas (pastilhas, discos e ferragens na mesma zona).

**KPI.** Disponibilidade na primeira tentativa (fill rate do balcão), acurácia por posição, giro, devoluções das oficinas.

**Cobertura.**
- Perigosos só em endereço apto: atende (cenário **refacciones**, exceção "REF-LTH-24F-710 es material peligroso (clase 8) y la ubicación A-01-01-01 no está marcada como apta").
- FIFO por data de fabricação (lote): atende.
- Falta na separação, contagem da posição e expedição parcial: atende (`pick.short`, cenário **refacciones**).
- Cascos: recebimento às cegas, zona própria e devolução ao fabricante: atende (`rtv.create`/`rtv.pick`/`rtv.ship` no cenário).
- Substitutos: atende (`order.substitute_set`, `pick.substitute`).
- Kits de serviço: atende (`kit.*`).
- Slotting por giro: **parcial** (`view.slotting` sugere; não move sozinho).
- Equivalências de número de peça (substituição definitiva: o número antigo vira o novo): **falta** como relação no cadastro mestre; hoje, só como substituto.
- Compatibilidade por veículo (ano, marca, modelo): **falta** (é do sistema de vendas, não do WMS, mas é pedida).

### 3.8 Eletrônicos e alto valor

**Como opera.** Série por unidade (IMEI em telefones), gaiola de alto valor com acesso restrito, contagens frequentes, embalagem com lacre e peso, baterias de lítio.

**Processos particulares.** Registro de série ao receber, separar e embalar; gaiola; conferência do peso da caixa; devolução com validação de série; baterias de íon-lítio dentro do equipamento (ONU 3481, classe 9).

**Exceções típicas.** Série repetida ou que não saiu deste armazém (devolução fraudulenta); caixa que pesa menos que o esperado; unidade avariada na gaiola.

**Regulação.** Transporte de baterias de lítio: ONU 3480 (soltas), 3481 (no equipamento ou com ele), 3090 e 3091 (lítio metálico), todas classe 9 (DSV).

**KPI.** Acurácia por série, perdas (roubo), tempo na gaiola, devoluções com série inválida.

**Cobertura.**
- Série por unidade, sem duplicados ao receber: atende (teste "serie duplicada o faltante").
- Devolução com série desconhecida: atende (teste "una serie que no salió de este almacén se rechaza...").
- Conferência do peso da caixa: atende (`outbound.pack_weight_check`).
- Gaiola como endereço com acesso restrito por pessoa: **parcial** (endereço controlado e bloqueios; não há permissão por endereço).
- Classe 9 de lítio na segregação: atende como classe de risco.

### 3.9 Moda e calçados

**Como opera.** Um SKU por estilo, cor e tamanho (a matriz); coleções que entram e saem; roupa dobrada e pendurada; devoluções altas (24,4% em roupa online segundo a NetSuite); serviços de etiquetagem e preço.

**Processos particulares.** Cadastro da grade de tamanhos; recebimento de coleção por caixa master; endereçamento de um SKU por posição; separação por unidade; embalagem com leitura por unidade; devolução com inspeção (nova, aberta, avariada); liquidação de fim de coleção; VAS de etiquetagem.

**Exceções típicas.** Tamanho errado na posição; o cliente devolve outro tamanho ou algo usado; caixa master com grade diferente da anunciada; endereço vazio ao separar.

**Regulação.** Etiquetagem comercial de têxteis e calçados (feita pelo fornecedor; o armazém verifica se vem).

**KPI.** Acurácia por tamanho, tempo para processar devoluções, porcentagem que volta ao estoque, pedidos no prazo.

**Cobertura.**
- Matriz de tamanhos como SKU com atributos (estilo, cor, tamanho, coleção): atende (cenário **moda**: 11 SKUs do estilo 415306).
- Um SKU por posição, embalagem unidade por unidade, leitura errada recusada: atende (cenário **moda**).
- Endereço vazio ao separar com contagem e realocação: atende (`pick.location_empty`).
- Devolução com RMA e retorno ao estoque: atende (cenário **moda**).
- VAS de etiquetagem que bloqueia o fechamento da caixa: atende (teste "bloquea el cierre de la caja hasta terminar el VAS").
- Estilo como entidade pai (cadastrar a grade de uma vez, ver o estoque por estilo): **falta** (hoje os SKUs são gerados um por um com atributos).
- Peças penduradas (endereço de cabide e conversão pendurado/dobrado): **falta**.
- Liquidação por coleção (marcar e mover tudo de uma coleção): **parcial** (por atributo e movimentações manuais).

### 3.10 E-commerce de unidade avulsa

**Como opera.** Milhares de pedidos de uma ou duas unidades por dia com horário de corte por transportadora; separação por lote de pedidos (batch) ou por onda; embalagem com caixa sugerida; código de rastreio da transportadora; devoluções.

**Processos particulares.** Horário de corte; ondas por transportadora; separação por lotes com carrinho; embalagem com caixa sugerida por volume; impressão da etiqueta de envio; devoluções.

**Exceções típicas.** Pedido cancelado depois de separado; endereço inválido; a caixa sugerida não comporta; produto sem medidas no cadastro mestre.

**KPI.** Pedidos enviados antes do corte, pedidos por hora, precisão da embalagem, custo de caixa por pedido.

**Cobertura.**
- Ondas com modelos e critérios (transportadora, horário de corte): atende (`wave.template_set`).
- Sugestão de caixa por volume e peso: atende (`pack.suggest`).
- Cancelamento com reendereçamento do que foi separado: atende (`order.cancel`).
- Código de rastreio ao expedir: atende (`shipment.ship` com `trackingNumber`).
- Gerar a etiqueta de envio com a transportadora (integração): **falta**.

### 3.11 3PL multicliente

**Como opera.** Vários depositantes em um armazém; cada cliente com suas regras (FEFO ou FIFO, validade mínima, VAS), seu catálogo e sua cobrança (armazenagem por palete ou posição, entradas, saídas por pedido ou linha, VAS, mínimos mensais).

**Processos particulares.** Cadastro do cliente; regras por depositante; pessoal com escopo por cliente; cobrança por evento e por período; relatórios por cliente.

**Exceções típicas.** Estoque de um cliente no endereço de outro; usuário que vê o que é de outro cliente; cobrança que se repete; tarifa que muda no meio do mês.

**Dados públicos.** A Extensiv descreve modelos por transação (por palete, pedido, unidade), fixo mensal, híbrido com mínimo (exemplo de 2.000 dólares que cobre a armazenagem e os primeiros 200 pedidos) e cobranças acessórias (kitting, devoluções, embalagem especial).

**Cobertura.**
- Depositantes, escopo por depositante e isolamento: atende (`seed:escala plaza`, teste "el encargado de un inquilino no ve ni aprueba solicitudes de otro").
- Configurações por depositante (estratégia, validade mínima, VAS padrão): atende (nível `owner` da configuração).
- Cobrança por evento sem repetir e por período: atende (teste "cobra tarimas y cajas recibidas, líneas surtidas, VAS y kits, sin repetir").
- Mínimo mensal e tarifas escalonadas: **falta**.
- Portal do cliente (que o cliente veja o que é seu): **parcial** (usuário com escopo de depositante e perfil somente leitura).

### 3.12 Loja de conveniência

Já pesquisada e testada em `docs/procesos/escalas.md` (seção 2.1) e em `pnpm seed:escala tienda`: estoque dos fundos, área de vendas com frentes fixas, recebimento do CD com ASN e de fornecedor direto às cegas, ressuprimento da área de vendas, venda como saída pelo caixa, contagem cíclica, perda por validade e correção de erros. Cobertura: **atende** para a operação de uma ou duas pessoas. Pendente próprio do nicho: integração com o ponto de venda e pedido sugerido ao CD (`view.forecast` existe, mas não gera o pedido).

### 3.13 Shopping center com lojistas

Pesquisado em `docs/procesos/escalas.md` (seção 2.2) e testado com `pnpm seed:escala plaza`: doca compartilhada, cada lojista como depositante com sua loja, pessoal com escopo por lojista e cobrança por receber e guardar. Cobertura: **atende**. Pendente: agendamentos de doca por lojista com o horário do shopping (há agendamentos de doca; falta a regra de horário por lojista).

### 3.14 Móveis e volumosos

**Como opera.** Uma unidade de venda chega em várias caixas (a estante BILLY de 200 x 28 x 237 cm da IKEA são 6 volumes; a KALLAX de 147 x 147 cm, 2 volumes de 17,5 e 19,36 kg); guarda-se no piso ou em porta-paletes para cargas longas; é manuseada por duas pessoas ou com equipamento; é entregue com frete dedicado e às vezes montada.

**Processos particulares.** Receber e endereçar todas as caixas de uma unidade; reservar e separar o conjunto completo; verificar que todas saem; entrega com agendamento; montagem como serviço.

**Exceções típicas.** Chega uma caixa das seis; uma caixa amassada inutiliza a unidade; o cliente devolve só uma caixa; a unidade não passa pela porta do cliente.

**Dados públicos.** UPS e FedEx aceitam pacotes de até 150 lb e 9 pés de comprimento; o que passa disso vai como carga consolidada (Flexport).

**KPI.** Conjuntos completos na expedição, avarias, entregas no prazo, metros quadrados por unidade.

**Cobertura.**
- Medidas e peso por volume como níveis de embalagem: **parcial** (a hierarquia de embalagem é de quantidades, não de "partes diferentes de uma unidade").
- Kits como conjunto de caixas: **parcial** (um kit pode ter as caixas como componentes, mas o endereçamento e a separação não obrigam que saiam juntas).
- Endereços de piso por metro quadrado ou por paletes: atende (`capacityUom`, `maxVolumeM3`).
- "Unidade de várias caixas" que se recebe, guarda, separa e expede como conjunto completo: **falta**. É o essencial do nicho.

### 3.15 Materiais de construção

**Como opera.** Sacos de 25 e 50 kg (cimento, argamassa, brita), vergalhão por tonelada, chapas, baldes de 19 L; muito pátio a céu aberto; venda por unidades incomuns (tonelada, metro, m²); frete próprio.

**Processos particulares.** Conversão de unidades (o vergalhão de 3/8" de 12 m pesa 0,560 kg/m, 6,72 kg por barra e é vendido por tonelada de cerca de 149 barras, segundo a Home Depot México); despacho por balança; FIFO para cimento (endurece com a umidade); pátio com baias.

**Exceções típicas.** Saco rasgado ou úmido; diferença de peso na balança; tonelada que não dá as barras esperadas (varia); impermeabilizante congelado.

**KPI.** Acurácia por peso, perdas por umidade, despachos por hora.

**Cobertura.**
- Unidades com fator e quantidades com decimais: atende.
- Peso por endereço: atende.
- Fator variável (uma tonelada nem sempre são 149 barras): **parcial** (peso variável por unidade, sim; fator variável entre unidades, não).
- Pátio como endereços do armazém: atende (endereços de piso; o pátio de caminhões é outro módulo).
- Despacho por balança (peso bruto e tara do caminhão): **falta**.

### 3.16 Cosméticos

**Como opera.** Lote e validade visíveis; produtos parecidos com medicamentos, mas com regulação própria; aerossóis inflamáveis; amostras e testadores; muito VAS (kits de presente, sazonais).

**Regulação.** NOM-141-SSA1/SCFI-2012 (rotulagem de cosméticos), NOM-259-SSA1-2022 (boas práticas de fabricação de cosméticos), ambas normas mexicanas. O guia de verificação de Puebla para venda e distribuição de cosméticos pede separação física entre famílias de produto, lote visível na embalagem e registros de saídas por lote e destino.

**Regras.** Aerossóis (classe 2.1) separados de oxidantes e do calor; FEFO; testadores fora do estoque vendável.

**Cobertura.** Lote, validade, FEFO, kits e VAS: atende. Aerossóis na segregação: atende como classe de risco. Registro de saídas por lote e destino: **parcial** (movimentações; falta a consulta de rastreabilidade para frente, igual à farmácia).

### 3.17 Livros e papelaria

**Como opera.** ISBN como código; venda em consignação para livrarias; devoluções altas (padrão do setor de 30%, segundo a Publishers Weekly) que começam uns seis meses depois da publicação e podem continuar por mais de um ano; o avariado ("hurts") não é revendido.

**Cobertura.** Código de barras por item: atende. Devoluções com inspeção e destino: atende. Consignação no cliente (estoque que já saiu, mas ainda não foi vendido): **falta** (o WMS sabe o que saiu, não o que o cliente vendeu). Papelaria por volta às aulas: igual à moda.

### 3.18 Agrícola (fertilizantes, sementes e agroquímicos)

**Como opera.** Safra muito marcada; sacos de 25 a 50 kg; fertilizantes oxidantes (o nitrato de amônio é classe 5.1); agrotóxicos em área isolada; sementes com lote, germinação e tratamento.

**Regulação.** NOM-232-SSA1-2009 (embalagem e rotulagem de agrotóxicos, norma mexicana); o guia sanitário de Puebla para estabelecimentos que comercializam agrotóxicos e nutrientes vegetais pede áreas separadas e identificadas, equipamento de proteção, que o produto permaneça na embalagem original e rótulos com registro sanitário, validade e lote. A NOM-251 pede agrotóxicos em área isolada e de acesso restrito (5.10.10).

**Regras.** Oxidantes longe de inflamáveis e de combustíveis; agrotóxicos longe de alimento e de semente; FEFO em agroquímicos.

**Cobertura.** Classes de risco, segregação, lote e validade: atende. Semente com porcentagem de germinação e data de análise: **parcial** (o atributo de lote não existe; só do item). Embalagem vazia de agroquímico (tríplice lavagem e recolhimento): **falta**.

### 3.19 Pets

**Como opera.** Sacos de ração pesados (até 20 kg ou mais), muito giro no e-commerce por assinatura, medicamento veterinário com receita, acessórios de muitos tamanhos.

**Regras.** Ração separada de antipulgas e químicos; medicamento veterinário como farmácia (lote, validade, às vezes cadeia fria); pesado embaixo.

**Cobertura.** Igual à mercearia e à farmácia. Pedido recorrente por assinatura: **falta** (é do sistema de vendas; o WMS só recebe o pedido).

---

## 4. Produtos reais por nicho

Catálogo completo em `apps/server/src/demo/nichos/productos.ts`, com a fonte de cada dado. Consultado em dezembro de 2026. Regra: se a fonte não publica uma medida ou um peso, a célula fica vazia e a nota diz isso; nenhuma medida foi inventada. Onde a fonte dá o conteúdo líquido (400 g), ele é usado como peso e esclarece-se que é líquido. Em dois casos, o dado foi calculado a partir do que foi publicado e isso é explicado na nota (diâmetro do pneu a partir da medida nominal; filtro de polegadas para centímetros).

Estado honesto: autopeças, farmácia, frio, moda, construção, móveis e bebidas têm 10 ou mais produtos; **eletrônicos tem 6** (as fichas públicas dos fabricantes dão medidas do equipamento, não da caixa; faltam acessórios e televisores). As lojas online mexicanas quase nunca publicam medidas de caixa nem unidades por caixa: em uma implantação real, esses dados são levantados ao receber (com balança e medidor) e carregados com `item.uom_set`.

### 4.1 Autopeças (10)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| REF-LTH-24F-710 | LTH: Bateria L-24F-710 AGM 12 V 70 Ah | Unidade (grupo BCI 24F) | 16,77 | 27,8 x 17,4 x 21,9 | lote | classe 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/24f-agm) |
| REF-LTH-47-660 | LTH: Bateria L-47(LN2)-660 AGM 12 V 60 Ah | Unidade (grupo 47 / LN2) | 17,35 | 24,1 x 17,4 x 18,9 | lote | classe 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/47-agm) |
| REF-LTH-24R-530 | LTH: Bateria L-24R-530 | Unidade (grupo BCI 24R) | 17,373 | 27,8 x 17,4 x 22 | lote | classe 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/baterias-lth/24r) |
| REF-NGK-BKR6E11 | NGK: Vela de ignição BKR6E-11 | Unidade | 0,046 |  |  |  | [partsouq.com](https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439) |
| REF-NGK-IZFR6B | NGK: Vela de ignição de irídio IZFR6B | Unidade | 0,049 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551) |
| REF-NGK-BPR6E02 | NGK: Vela de ignição BPR6E/02 (número de estoque 6464) | Conforme o anúncio |  |  |  |  | [partsouq.com](https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876) |
| REF-NIS-410602581R | Nissan (original): Pastilhas de freio dianteiras 410602581R | Jogo | 1,255 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107) |
| REF-NIS-41060ZC025 | Nissan (original): Jogo de pastilhas de freio a disco 41060ZC025 | Jogo | 2,224 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571) |
| REF-FRAM-PH3593A | FRAM: Filtro de óleo Extra Guard PH3593A (rosca 20 x 1,5 mm) | Unidade |  | 7,67 x 7,67 x 8,61 |  |  | [plumbersstock.com](https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html) |
| REF-MICH-2055516-P4 | Michelin: Pneu Primacy 4 205/55 R16 91W | Unidade |  | 63,2 x 63,2 x 20,5 |  |  | [muchoneumatico.com](https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- REF-LTH-24F-710: Peso com eletrólito. Classe 8 (corrosivo) para a segregação da demonstração; uma bateria AGM "não derramável" pode ficar isenta no transporte se passar no ensaio correspondente: confirme com a ficha do fabricante. O lote é a data de fabricação (rotação FIFO para não vendê-la descarregada).
- REF-LTH-24R-530: A fonte não publica os Ah.
- REF-NGK-BKR6E11: A fonte não dá medidas da embalagem.
- REF-NGK-IZFR6B: Sem medidas na fonte.
- REF-NGK-BPR6E02: O anúncio diz 2,083 kg, o que não corresponde a uma vela avulsa (provavelmente uma embalagem múltipla). Não é usado até confirmar a embalagem.
- REF-FRAM-PH3593A: A fonte dá 3,02 in de diâmetro por 3,39 in de comprimento; aqui, em cm e como uma caixa que o envolve. Sem peso na fonte.
- REF-MICH-2055516-P4: A fonte dá largura de 205 mm, aro 16" e índice 91 (615 kg). O diâmetro total (632 mm) é calculado a partir da medida: 406,4 mm de aro + 2 x 112,75 mm de lateral (55% de 205). Sem peso na fonte. O DOT traz a semana e o ano de fabricação: é tratado como lote.

### 4.2 Farmácia e dispositivos médicos (10)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra: Paracetamol 500 mg | Caixa com 20 comprimidos |  |  | lote, val. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/tempra-500mg-con-20-tabletas-paracetamol) |
| FAR-ASPIRINA-500-40 | Aspirina: Ácido acetilsalicílico 500 mg | Caixa com 40 comprimidos |  |  | lote, val. |  | [wecarepharma.mx](https://wecarepharma.mx/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico) |
| FAR-AMOXIL-500-12 | Amoxil: Amoxicilina 500 mg (antibiótico) | Caixa com 12 cápsulas |  |  | lote, val. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/amoxil-500mg-con-12-capsulas-amoxicilina) |
| FAR-OMEPRAZOL-20-14 | Avivia: Omeprazol 20 mg | Caixa com 14 cápsulas |  |  | lote, val. |  | [wecarepharma.mx](https://wecarepharma.mx/products/omeprazol-20mg-con-14-avivia-capsulas) |
| FAR-METFORMINA-850-30 | Alpharma: Metformina 850 mg | Caixa com 30 comprimidos |  |  | lote, val. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/metformina-850mg-con-30-alpharma-tabletas) |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche): Clonazepam 2 mg | Caixa com 30 comprimidos |  |  | lote, val. | controlado | [wecarepharma.mx](https://wecarepharma.mx/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30) |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly): Insulina humana isófana 100 UI/ml | Frasco-ampola de 10 ml (1.000 UI), caixa com 1 |  |  | lote, val. | Refrigerado | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen (Lilly): Insulina humana isófana 100 UI/ml, caneta preenchida de 3 ml | Caixa com 5 canetas |  |  | lote, val. | Refrigerado | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa): Eletrólitos orais sabor maracujá | Frasco de 625 ml |  |  | lote, val. |  | [app.invima.gov.co](https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf) |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak: Seringa de 3 ml com agulha 22G x 32 mm (dispositivo médico) | Pacote com 5 |  |  | lote, val. |  | [wecarepharma.mx](https://wecarepharma.mx/products/jeringa-plastipak-3ml-22gx32mm-con-5) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- FAR-TEMPRA-500-20: Sem medidas nem peso na fonte.
- FAR-RIVOTRIL-2-30: A fonte diz "sujeito a controle sanitário especial" e venda só com receita. É guardado em gaiola controlada.
- FAR-HUMULIN-N-10ML: Conservar entre 2 e 8 °C, não congelar (a fonte). Cadeia fria desde a doca.
- FAR-ELECTROLIT-MAR-625: O alerta 368-2024 do Invima (Colômbia) avisa do roubo de 12.000 unidades do lote M24J477: a demonstração o usa como bloqueio de um lote.
- FAR-JER-PLASTIPAK-3ML: Estéril: lote e validade da esterilização.

### 4.3 Alimentos refrigerados e congelados (10)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala: Leite integral fresco | Caixinha de 1 L |  |  | lote, val. | Refrigerado | [chedraui.com.mx](https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p) |
| FRI-YOPLAIT-NAT-1KG | Yoplait: Iogurte batido natural | 1 kg | 1 |  | lote, val. | Refrigerado | [chedraui.com.mx](https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p) |
| FRI-LALA-OAXACA-400 | Lala: Queijo Oaxaca | 400 g | 0,4 |  | lote, val. | Refrigerado | [soriana.com](https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html) |
| FRI-LALA-OAXACA-L-400 | Lala: Queijo Oaxaca light | 400 g | 0,4 |  | lote, val. | Refrigerado | [soriana.com](https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html) |
| FRI-FUD-OAXACA | Fud: Queijo Oaxaca | Não indicada na fonte |  |  | lote, val. | Refrigerado | [lacomer.com.mx](https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34) |
| FRI-LAHUERTA-COMB-500 | La Huerta: Mix de legumes congelados | Pacote de 500 g | 0,5 |  | lote, val. | Congelado | [chedraui.com.mx](https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p) |
| FRI-BACHOCO-NUGGETS-500 | Bachoco: Nuggets de peito de frango | 500 g | 0,5 |  | lote, val. | Congelado | [walmart.com.mx](https://www.walmart.com.mx/opiniones/productos/00750110154633) |
| FRI-BACHOCO-PECHUGA-KG | Bachoco: Peito de frango fresco | Por quilo |  |  | lote, val. | Refrigerado | [soriana.com](https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html) |
| FRI-BACHOCO-FILETE-KG | Bachoco: Filé de peito de frango | Por quilo |  |  | lote, val. | Refrigerado | [soriana.com](https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html) |
| FRI-PECHUGA-CONG-KG | Sem marca na fonte: Peito de frango sem osso congelado | Por quilo |  |  | lote, val. | Congelado | [chedraui.com.mx](https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- FRI-LALA-ENTERA-1L: A fonte não dá medidas, peso bruto nem unidades por caixa.
- FRI-YOPLAIT-NAT-1KG: Peso líquido.
- FRI-FUD-OAXACA: A fonte só dá o nome; falta a apresentação.
- FRI-BACHOCO-PECHUGA-KG: É vendido por quilo: a unidade base é KG e a quantidade leva decimais.

### 4.4 Moda e calçados (19)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| MOD-FX-415306-CAF-25 | Flexi: Tênis casual masculino estilo 415306 café tamanho 25 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-25.5 | Flexi: Tênis casual masculino estilo 415306 café tamanho 25,5 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26 | Flexi: Tênis casual masculino estilo 415306 café tamanho 26 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26.5 | Flexi: Tênis casual masculino estilo 415306 café tamanho 26,5 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27 | Flexi: Tênis casual masculino estilo 415306 café tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27.5 | Flexi: Tênis casual masculino estilo 415306 café tamanho 27,5 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28 | Flexi: Tênis casual masculino estilo 415306 café tamanho 28 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28.5 | Flexi: Tênis casual masculino estilo 415306 café tamanho 28,5 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29 | Flexi: Tênis casual masculino estilo 415306 café tamanho 29 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29.5 | Flexi: Tênis casual masculino estilo 415306 café tamanho 29,5 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-30 | Flexi: Tênis casual masculino estilo 415306 café tamanho 30 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415307-CAF-27 | Flexi: Tênis casual slip on estilo 415307 café tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe) |
| MOD-FX-419801-NEG-27 | Flexi: Tênis casual estilo 419801 preto tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro) |
| MOD-FX-421503-NEG-27 | Flexi: Sapato slip on esporte fino de couro estilo 421503 preto tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro) |
| MOD-FX-419409-CAF-27 | Flexi: Botina casual de couro estilo 419409 café tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe) |
| MOD-FX-420903-CAF-27 | Flexi: Tênis chunky estilo 420903 café tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe) |
| MOD-QUI-88701-NEG-27 | Quirelli: Sapato casual de escritório estilo 88701 preto tamanho 27 | Par em caixa individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro) |
| MOD-LEV-501-0193-3232 | Levi's: Jeans 501 Original 00501-0193 azul 32x32 | Peça dobrada |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |
| MOD-LEV-501-0193-3832 | Levi's: Jeans 501 Original 00501-0193 azul 38x32 | Peça dobrada |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- MOD-FX-415306-CAF-25: Tamanhos 25 a 30 com meios números, segundo a fonte (numeração mexicana, em cm). Sem peso nem medidas da caixa.
- MOD-FX-415307-CAF-27: O tamanho 27 é de exemplo dentro da faixa da marca; a grade deste estilo não foi verificada.
- MOD-FX-419409-CAF-27: A coleção é de exemplo (a fonte não a informa).
- MOD-LEV-501-0193-3232: A fonte mostra 32x32 (modelo) e 38x32; não publica a grade completa nem o peso.

### 4.5 Materiais de construção (10)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| CON-CEMEX-EXTRA-50 | Cemex: Cimento Extra cinza CPC 30R RS | Saco de 50 kg | 50 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373) |
| CON-CEMEX-EXTRA-25 | Cemex: Cimento Extra cinza CPC 30R RS | Saco de 25 kg | 25 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420) |
| CON-CEMEX-IMPERCEM-50 | Cemex: Cimento Impercem cinza | Saco de 50 kg | 50 |  | lote |  | [pro.homedepot.com.mx](https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693) |
| CON-CEMEX-MORTERO-50 | Cemex: Argamassa de alvenaria de alta aderência | Saco de 50 kg | 50 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862) |
| CON-CEMEX-OPTIMO-25 | Cemex: Argamassa Óptimo | Saco de 25 kg | 25 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-optimo-cemex-25kg-534833) |
| CON-GRAVA-VOLC-50 | Sem marca na fonte: Brita vulcânica cinza | Saco de 50 kg | 50 |  |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/grava-volcanica-gris-50-kg-380620-380620) |
| CON-VARILLA-38-12M | Sem marca na fonte: Vergalhão nervurado reto R-42 3/8" (9,5 mm) de 12 m | Vendido por tonelada (~149 barras) | 6,72 | 1200 x 0,95 x 0,95 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788) |
| CON-USG-DUROCK-1244 | USG Durock Forte: Placa cimentícia DKNG13244 de 12,7 mm | Placa de 1,22 x 2,44 m | 38,99 | 244 x 122 x 1,27 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783) |
| CON-FESTER-IMPERF4-19 | Fester: Impermeabilizante Imperfácil Total 4 anos branco | Balde de 19 L |  |  | lote, val. |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110) |
| CON-FESTERBOND-19 | Fester: Festerbond (adesivo) | Balde de 19 L |  |  | lote, val. |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-festerbond-cubeta-19-lts-festerbond-458756) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- CON-CEMEX-EXTRA-50: Sem medidas do saco na fonte. O lote (data de ensacamento) serve para a rotação FIFO: o cimento endurece com a umidade.
- CON-VARILLA-38-12M: Três unidades de medida para o mesmo item: barra de 12 m (6,72 kg), metro (0,560 kg) e tonelada (~149 barras, varia). Guardado em cantilever ou no piso com separadores.
- CON-USG-DUROCK-1244: A ficha mostra também 127 cm de largura, o que não bate com o título; usam-se as medidas do título (1,22 x 2,44 m).
- CON-FESTER-IMPERF4-19: Sem peso nem medidas do balde na fonte. É protegido de geadas.

### 4.6 Móveis e volumosos (10)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| MUE-IKEA-BILLY-59581515 | IKEA: BILLY estante 200 x 28 x 237 cm (595.815.15) | 6 volumes |  | 200 x 28 x 237 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/billy-librero-s59581515/) |
| | ↳ volume: 2 x BILLY estante 205.220.46 | | 39,95 | 207 x 30 x 13 | | | |
| | ↳ volume: 1 x BILLY estante 505.220.40 | | 25,28 | 206 x 39 x 7 | | | |
| | ↳ volume: 1 x BILLY extensão de altura 405.252.75 | | 4,96 | 38 x 38 x 8 | | | |
| | ↳ volume: 2 x BILLY extensão de altura 805.252.78 | | 7,65 | 78 x 38 x 6 | | | |
| MUE-IKEA-KALLAX-30275861 | IKEA: KALLAX estante branca 147 x 39 x 146,5 cm (302.758.61) | 2 volumes |  | 147 x 39 x 146,5 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/kallax-estante-blanco-30275861/) |
| | ↳ volume: 1 x Volume 1 | | 17,5 | 151 x 41 x 17 | | | |
| | ↳ volume: 1 x Volume 2 | | 19,36 | 144 x 40 x 11 | | | |
| MUE-IKEA-MALM-C2-80214549 | IKEA: MALM cômoda 2 gavetas branca (802.145.49) | Móvel para montar |  | 40 x 48 x 55 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C3-90473151 | IKEA: MALM cômoda 3 gavetas branca (904.731.51) | Móvel para montar |  | 80 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C4-30473154 | IKEA: MALM cômoda 4 gavetas branca (304.731.54) | Móvel para montar |  | 80 x 48 x 100 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C6-60360476 | IKEA: MALM cômoda 6 gavetas branca (603.604.76) | Móvel para montar |  | 80 x 48 x 123 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-D6-30360468 | IKEA: MALM cômoda dupla 6 gavetas branca (303.604.68) | Móvel para montar |  | 160 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-TOC-10203610 | IKEA: MALM penteadeira branca (102.036.10) | Móvel para montar |  | 120 x 41 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-ESC-60214159 | IKEA: MALM escrivaninha branca (602.141.59) | Móvel para montar |  | 140 x 65 x 72 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-CAJA-00252719 | IKEA: MALM caixa de armazenamento para cama branca (002.527.19) | Móvel para montar |  | 95 x 62 x 20,5 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- MUE-IKEA-BILLY-59581515: Medidas do móvel montado; os volumes são os que se guardam e se expedem juntos.
- MUE-IKEA-MALM-C2-80214549: Medidas do móvel montado (largura x profundidade x altura). O guia não publica volumes nem pesos: são registrados ao receber.

### 4.7 Bebidas (10)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| BEB-COCA-600 | Coca-Cola: Refrigerante Coca-Cola | Garrafa de 600 ml |  |  | lote, val. |  | [walmart.com.mx](https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761) |
| BEB-COCA-2500 | Coca-Cola: Refrigerante Coca-Cola original | Garrafa de 2,5 L |  |  | lote, val. |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524) |
| BEB-SPRITE-600 | Sprite: Refrigerante de limão | Garrafa de 600 ml |  |  | lote, val. |  | [chedraui.com.mx](https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p) |
| BEB-CIEL-1L-6 | Ciel: Água natural purificada | Fardo de 6 garrafas de 1 L |  |  | lote, val. |  | [chedraui.com.mx](https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543) |
| BEB-CIEL-600 | Ciel: Água natural purificada | Garrafa de 600 ml |  |  | lote, val. |  | [chedraui.com.mx](https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p) |
| BEB-TOPOCHICO-355-4 | Topo Chico: Água mineral (vidro) | Pack com 4 de 355 ml |  |  | lote, val. |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037) |
| BEB-CORONA-LATA-12 | Corona Extra: Cerveja clara | 12 latas de 355 ml |  |  | lote, val. |  | [soriana.com](https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html) |
| BEB-CORONA-BOT-12 | Corona Extra: Cerveja clara não retornável | 12 garrafas de 355 ml |  |  | lote, val. |  | [walmart.com.mx](https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132) |
| BEB-ENVASE-PET-RET | Coca-Cola: Vasilhame retornável PET (vazio) | Unidade |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |
| BEB-ENVASE-VID-RET | Coca-Cola: Vasilhame retornável de vidro (vazio) | Unidade |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- BEB-CIEL-1L-6: Unidade = garrafa, fardo = 6: duas unidades de medida.
- BEB-TOPOCHICO-355-4: Vidro: frágil, não se empilha como PET.
- BEB-CORONA-LATA-12: Bebida alcoólica: venda restrita por idade e horário (regras do cliente, não do armazém).
- BEB-ENVASE-PET-RET: É reutilizado de 20 a 25 vezes, segundo a fonte. É um ativo que volta: é contado e conciliado com o cliente.
- BEB-ENVASE-VID-RET: É reutilizado de 35 a 50 vezes, segundo a fonte.

### 4.8 Eletrônicos e alto valor (6)

| SKU demo | Marca e produto | Apresentação | Peso kg | C x L x A cm | Lote / val. / série | Temp. / risco / controle | Fonte |
|---|---|---|---|---|---|---|---|
| ELE-LEN-E14G6-INTEL | Lenovo: ThinkPad E14 Gen 6 (Intel) 21M7 | Unidade em caixa | 1,44 | 31,3 x 21,93 x 1,8 | série | classe 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf) |
| ELE-LEN-E14G6-AMD | Lenovo: ThinkPad E14 Gen 6 (AMD) | Unidade em caixa | 1,44 | 31,3 x 21,93 x 1,8 | série | classe 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf) |
| ELE-LEN-SLIM3-15IAN8 | Lenovo: IdeaPad Slim 3 15IAN8 | Unidade em caixa | 1,55 | 35,93 x 23,5 x 1,79 | série | classe 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf) |
| ELE-SAM-A16-128-NEG | Samsung: Galaxy A16 SM-A165M 128 GB preto | Unidade em caixa | 0,2 | 16,44 x 7,79 x 0,79 | série | classe 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-VCL | Samsung: Galaxy A16 SM-A165M 128 GB verde-claro | Unidade em caixa | 0,2 | 16,44 x 7,79 x 0,79 | série | classe 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-GRI | Samsung: Galaxy A16 SM-A165M 128 GB cinza | Unidade em caixa | 0,2 | 16,44 x 7,79 x 0,79 | série | classe 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |

Notas (o que a fonte não dá ou como o dado foi obtido):

- ELE-LEN-E14G6-INTEL: Medidas e peso do equipamento, não da caixa (o PSREF não os dá). Bateria de íon-lítio de 47 ou 57 Wh dentro do equipamento: ONU 3481, classe 9.
- ELE-LEN-SLIM3-15IAN8: Bateria de 47 Wh.
- ELE-SAM-A16-128-NEG: Medidas do telefone, não da caixa. A série é o IMEI.

---

## 5. Cenários de demonstração (`pnpm seed:nicho`)

```
pnpm seed:nicho farmacia | frio | moda | refacciones   # um nicho em uma organização própria
pnpm seed:nicho todos                                  # os quatro em uma organização
pnpm seed:nicho moda -- --completo                     # tamanho grande (200 pedidos em moda)
```

Cada cenário monta o armazém (zonas, endereços com seus atributos, famílias, configurações do nicho, tema visual, parceiros), cadastra os produtos reais do catálogo e roda um dia de operação com suas exceções, **só com comandos** (o mesmo que as pessoas fariam no galpão). Ao terminar, imprime quantas vezes cada passo aconteceu e a mensagem com que o sistema parou cada exceção. Código em `apps/server/src/demo/nichos/`; testes em `apps/server/test/nichos.test.ts` (tamanho reduzido). Com `--completo`, os quatro nichos carregam em uns 12 segundos na máquina de desenvolvimento.

| Nicho | Armazém | Montagem | Dia de operação | Exceções que o sistema para ou resolve |
|---|---|---|---|---|
| farmacia | FAR | Quarentenas ambiente, fria e controlada; armazém geral com um produto por posição; cadeia fria 2-8 °C; gaiola de controlados; classes com classe pai; FEFO, validade mínima de 180 dias para receber e de 90 para separar | ASN do laboratório com lotes, tudo para quarentena, liberação pelo responsável técnico, endereçamento, pedidos de duas farmácias, onda FEFO, embalagem, expedição, contagem de controlados | Insulina a 11 °C recusada na doca; antibiótico com 60 dias de validade recusado; clonazepam fora da gaiola bloqueado; lote com alerta (roubado) bloqueado e sem ser alocado |
| frio | CFR | Câmara de refrigeração e de congelamento (um lote por palete), quarentena e perdas congeladas; famílias Laticínios e Carnes (filhas de Refrigerados) e Congelados com faixa, ação e validade mínima próprias; lote de leite perto do vencimento carregado por migração | Recebimento com temperatura por linha, endereçamento, parecer de qualidade, pedidos com frango por quilo, onda FEFO, expedição, perda, contagem de congelados | Iogurte a 9 °C recusado; nuggets a -12 °C bloqueados e com parecer de perda; congelado para câmara de refrigeração bloqueado; leite com 3 dias não é separado (pede 5) e sai como perda |
| moda | MOD | Posições de separação de um SKU em serpentina e pulmão; 19 SKUs (11 tamanhos de um estilo); embalagem unidade por unidade obrigatória; caixas de envio do catálogo; estoque inicial por migração | Chegada da coleção ao pulmão, pedidos online de 1-2 unidades, onda, embalagem lendo cada par, expedição com código de rastreio, devolução com RMA e retorno ao estoque, contagem de tamanhos | Endereço vazio ao separar (contagem e realocação para o pulmão); tamanho que não é do pedido recusado ao embalar |
| refacciones | REF | Estante de peças pequenas (um SKU por posição), porta-pneus (8 por posição), estante de baterias apta para classe 8 com 300 kg por prateleira; tabela de segregação 8-3 e 8-2.1; FIFO pela data de fabricação | Recebimento do atacadista, endereçamento, pedidos de três oficinas, onda, expedição parcial, cascos recebidos às cegas e devolvidos ao fabricante, contagem de alto valor | Bateria para estante comum bloqueada; pastilhas que não estão na posição (falta, contagem e expedição parcial) |

O que o cenário **não** inventa: medidas e pesos dos produtos (saem do catálogo com fonte). O que é, sim, da demonstração, e isso é dito no código: medidas internas das caixas de envio, altura e peso máximo dos paletes, capacidade das prateleiras, nomes de clientes e fornecedores, quantidades, lotes e datas.

### 5.1 O que os cenários descobriram (e foi corrigido)

Ao rodar os quatro dias, apareceu uma falha real do endereçamento dirigido: a sugestão não levava em conta os endereçamentos que já estavam a caminho. Com endereços de um só item (farmácia, moda, autopeças, frigorífico), duas linhas recebidas em sequência recebiam a mesma posição vazia e a segunda dava conflito ao confirmar ("O endereço A-01-01-01 não admite misturar itens"). Corrigiu-se em `src/core/putaway.ts`: uma posição que não admite mistura e que espera o palete de um item não é mais sugerida para outro. Teste: "acomodo: un hueco que espera su tarima no se sugiere a otro artículo" em `test/nichos.test.ts`.

---

## 6. Tema visual por nicho (para os manuais)

Os manuais de nicho saem com o visual do seu armazém: cada cenário define o tema com `setting.set` (`ui.theme` no nível do armazém); assim, as capturas de FAR saem verdes e as de MOD cor de ameixa sem mexer em mais nada. Os presets foram acrescentados a `apps/web/src/lib/themes.ts` e ao esquema de `src/modules/ui.ts`, que valida o contraste WCAG AA (4,5:1) do texto sobre o fundo e os cartões, botões e menu. As marcas são fictícias e genéricas; antes de usá-las fora da demonstração, convém buscá-las no registro de marcas (o IMPI, instituto mexicano de propriedade industrial).

| Preset | Nicho | Marca fictícia | Principal / destaque / menu | Fundo | Tipografia | Logo sugerido (descrição) |
|---|---|---|---|---|---|---|
| botica | Farmácia | Botica Alameda | #0f5c4d / #c2410c / #0b3d34 | #f3f7f6 | humanista, raio 8 | Folha de álamo dentro de um pilão, traço simples de uma linha |
| glaciar | Cadeia fria | Cumbre Fría | #155e8a / #0e7490 / #0b2a40 | #eef5fa | geométrica, raio 12 | Pico de montanha com um floco de neve no topo |
| pasarela | Moda e e-commerce | Paso Firme | #6d2851 / #d9485f / #3f1430 | #faf6f3 | geométrica, raio 14 | Pegada de sapato estilizada formando um "P" |
| taller | Autopeças | El Pistón | #334155 / #ca8a04 / #1f2937 | #f1f2f4 | condensada, compacta, raio 4 | Pistão de perfil com uma chave cruzada |
| obra | Construção | La Cimbra | #7c2d12 / #ea580c / #292524 | #f5f3f0 | condensada, raio 2 | Três blocos empilhados em degrau |
| mercado | Mercearia e lojas | La Milpa | #3f6212 / #b45309 / #26330f | #f7f7ef | humanista, raio 10 | Espiga de milho dentro de uma cesta |

Os temas `obra` e `mercado` ainda não têm cenário: ficam prontos para os manuais de construção e de mercearia/loja (a loja de `seed:escala` pode usar `mercado`).

---

## 7. O que falta para este nicho (todos os nichos, priorizado)

Prioridade 1 é o que impede operar o nicho ou o deixa sem um controle obrigatório; 2, o que se faz à mão com risco; 3, melhoria.

| Prio | O que falta | Nichos | Por que importa |
|---|---|---|---|
| 1 | **Rastreabilidade de lote para frente** (para quais clientes, pedidos e expedições um lote saiu) em uma consulta e exportável | farmácia, hospital, alimentos, cosméticos, bebidas, agrícola | Um recall é respondido em horas; hoje se reconstrói com movimentações e pedidos |
| 1 | **Unidade de várias caixas** (conjunto que se recebe, guarda, separa e expede completo) | móveis, eletrodomésticos, autopeças grandes | Sem isso, expedem-se conjuntos incompletos |
| 1 | **Famílias que não se misturam** fora das classes de risco (úmido com seco, alimento com químico, cru com cozido) | mercearia, frio, pets, agrícola, loja mista | A NOM-251 exige; hoje só se consegue separando zonas de endereçamento (bloco "regras") |
| 2 | **Peso dentro da etiqueta GS1-128** (AI 310n; lote, validade, série, quantidade e SSCC já são lidos) | frio, alimentos, 3PL | Sem isso, o peso real de cada caixa de peso variável é digitado |
| 2 | Livro de controle de controlados (relatório com formato) e validação do cliente para vender controlados | farmácia, hospital | Controle sanitário especial |
| 2 | Registro contínuo de temperatura das câmaras e tempo fora do frio | frio, farmácia | Hoje só se mede ao receber |
| 2 | Vasilhame retornável com saldo por cliente | bebidas, gás, químicos em tambor | É dinheiro que se perde |
| 2 | Quantidade máxima por zona e por classe de risco | químicos, agrícola | A NOM-005-STPS pede máximos por área |
| 2 | Estilo como pai da matriz de tamanhos (cadastro da grade de uma vez, estoque por estilo) e peças penduradas | moda | Cadastro e consulta de milhares de SKUs |
| 2 | Substituição definitiva de números de peça (o antigo vira o novo) | autopeças | Hoje, só como substituto por pedido |
| 2 | Despacho por balança e fator variável entre unidades (tonelada para barras) | construção, grãos | É vendido por peso |
| 2 | Mínimo mensal e tarifas escalonadas na cobrança | 3PL | Contratos reais |
| 3 | Separação por camada | bebidas, mercearia | Produtividade |
| 3 | Permissão por endereço (gaiola de alto valor) | eletrônicos, farmácia | Hoje, por zona e bloqueio |
| 3 | Consignação no cliente (o que o cliente vendeu) | livros, hospital | É do sistema de vendas; o WMS poderia receber o relatório |
| 3 | Atributos de lote (germinação, análise) | agrícola, químicos | Hoje só há atributos de item |
| 3 | Cenários `seed:nicho` para construção, móveis, bebidas, mercearia, 3PL e químicos | todos | Os produtos já estão no catálogo; falta montar o dia deles |

---

## 8. Configurações e regras para quando os outros blocos desta onda forem integrados

Os cenários usam só o que existe na branch base. Na integração:

- **"regras" (famílias, grupos e segregação).** Converter as classes da demonstração em famílias com segregação: farmácia (Medicamentos > Cadeia fria, Controlados; Dispositivos), frio (Refrigerados > Laticínios, Carnes; Congelados; segregar cru de cozido), autopeças (Peças pequenas, Pneus, Baterias, Cascos; Baterias incompatíveis com Aditivos e Aerossóis), moda (Calçados, Roupa). Acrescentar à mercearia e aos pets a segregação Alimento / Limpeza / Agrotóxico.
- **"lpn" (contêineres e embalagens).** Receber por palete com seu LPN e sub-LPN por caixa no frio e na farmácia; palete misto por rota na mercearia e nas bebidas; nos móveis, as caixas de uma unidade como sub-LPN do conjunto. Verificar que o catálogo de produtos de exemplo desse bloco não duplique estes (os daqui são por nicho, com SKUs que começam com o prefixo do nicho).
- **"motor" (regras próprias).** Regras de exemplo por nicho para os manuais: "um controlado só é separado para clientes com licença vigente" (farmácia); "se o caminhão chegou acima de 4 °C, todo o recebimento vai para quarentena" (frio); "pedido de uma unidade vai na caixa ECO-ZAP" (moda); "bateria com mais de 6 meses de fabricação não é vendida sem recarga" (autopeças).
- **"admin" (relatórios, perfis e campos).** Perfil "Responsável técnico" (liberar quarentena, bloquear e liberar lotes); campos do cadastro mestre "registro sanitário", "número de peça do fabricante", "estilo", "coleção", "ONU"; relatórios de rastreabilidade de lote e de controlados.

---

## 9. Matriz de lacunas deste bloco (antes e depois desta branch)

Os nomes dos testes ficam em espanhol, como estão no código.

| Processo ou exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Base de conhecimento por nicho (19 nichos) | falta | atende | este documento |
| Produtos reais com fonte (8 nichos, 85 produtos) | falta (a demonstração usava produtos inventados) | atende | `src/demo/nichos/productos.ts`; teste "cada producto cita su fuente..." |
| Cenário farmácia com quarentena, cadeia fria, controlados e recall | parcial (demonstração FAR sem exceções) | atende | `seed:nicho farmacia`; teste "farmacia > un día..." |
| Cenário cadeia fria com temperatura, parecer e validade mínima por família | parcial | atende | `seed:nicho frio`; teste "cadena fría > un día..." |
| Cenário moda/e-commerce com matriz de tamanhos, embalagem por unidade e RMA | parcial | atende | `seed:nicho moda`; teste "moda y e-commerce > un día..." |
| Cenário autopeças com perigosos, falta e cascos | parcial | atende | `seed:nicho refacciones`; teste "refacciones > un día..." |
| Endereçamento: duas linhas não entram em conflito na mesma posição de um só item | falta (falhava ao confirmar) | atende | `src/core/putaway.ts`; teste "acomodo: un hueco que espera su tarima..." |
| Paletes reais no catálogo de caixas (GMA e europeu) | falta | atende | `catalogoTarimas` em `src/demo/nichos/comun.ts` |
| Tema visual por nicho com marca fictícia | falta | atende | presets botica, glaciar, pasarela, taller, obra, mercado; teste de contraste |
| Cenários de construção, móveis, bebidas, mercearia, 3PL, químicos | falta | falta | ver seção 7 |

---

## 10. Pendente (com honestidade)

- Eletrônicos tem 6 produtos, não 10: as fichas dos fabricantes (Lenovo PSREF, Samsung) dão medidas do equipamento e não da caixa, e não se encontrou uma fonte pública com medidas de embalagem de acessórios no tempo disponível.
- Quase nenhum produto de mercearia, farmácia ou moda tem medidas nem peso bruto da caixa em fontes públicas mexicanas. Em vez de inventá-los, foram deixados vazios: os cenários funcionam porque esses endereços não limitam por volume. Para capturas de manuais com medidas completas, convêm móveis (a IKEA publica cada volume), baterias, construção e eletrônicos.
- A regulação foi resumida a partir de fontes públicas oficiais e guias de verificação; nem todas as normas foram revisadas em texto completo (por exemplo, a NOM-059, a NOM-241 e o Suplemento da FEUM não são de acesso livre completo). Nenhuma afirmação é assessoria jurídica.
- As fichas de hospital, químicos, livros, agrícola, pets e cosméticos se baseiam em menos fontes que as dos quatro nichos com cenário; estão marcadas assim na cobertura ("parcial" onde não se testou).
- Os cenários rodam um dia. Ainda não há um cenário de semanas (coleções, validades que vencem sozinhas, contagens ABC por calendário).

## 11. Decisões para o dono do projeto

1. Mantêm-se marcas reais nos produtos da demonstração e nos manuais (marca e apresentação são públicas; os códigos de barras não são os reais)? Alternativa: a mesma ficha com marca genérica ("Bateria 24F AGM 12 V 70 Ah").
2. As marcas fictícias dos temas (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa) ficam assim? São genéricas; convém buscá-las no IMPI antes de publicar.
3. Ordem para os próximos cenários: proposta mercearia/loja mista (usa `mercado`), móveis (quando existir "unidade de várias caixas") e construção.
4. Prioridade das lacunas da seção 7: proposta rastreabilidade de lote primeiro (afeta seis nichos), depois unidade de várias caixas. A leitura GS1-128 já existe; só falta o peso.

---

## 12. Fontes públicas consultadas

Só para entender os processos e tirar dados de produto; o design e os textos são próprios.

Regulação e guias oficiais
1. NOM-251-SSA1-2009, práticas de higiene para o processo de alimentos (temperaturas, PEPS, recusa ao receber, químicos separados): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. COFEPRIS, Alta Directiva Sanitaria para estabelecimentos de distribuição e comercialização de insumos para a saúde (2022): https://www.gob.mx/cms/uploads/attachment/file/856687/Alta_Directiva_Sanitaria_para_establecimientos_dedicados_a_distribucion_y_comercializacion_de_insumos_para_salud.pdf
3. COFEPRIS, formulário de verificação de armazéns de distribuição de medicamentos: https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf
4. NOM-005-STPS-1998, manuseio, transporte e armazenamento de substâncias químicas perigosas: https://www.gob.mx/cms/uploads/attachment/file/680152/NOM-005-STPS-1998.pdf
5. NOM-018-STPS-2015 (ficha do catálogo de normas): https://platiica.economia.gob.mx/normalizacion/nom-018-stps-2015/
6. Secretaria de Saúde de Puebla, guia para estabelecimentos que comercializam agrotóxicos, nutrientes vegetais e substâncias tóxicas: https://ss.puebla.gob.mx/images/areas/dpris/Guias/BSYP/002%20Establecimientos%20que%20Comercializan%20Plaguicidas%2C%20Nutrientes%20Vegetales%20y%20Sustancias%20T%C3%B3xicas.pdf
7. Secretaria de Saúde de Puebla, guia para estabelecimentos de venda e distribuição de cosméticos: https://ss.puebla.gob.mx/images/areas/dpris/Guias/Bienesyservicios/012%20Para%20Establecimientos%20de%20Venta%20y%20Distribuci%C3%B3n%20de%20Cosm%C3%A9ticos.pdf
8. Invima, alerta sanitário 368-2024, Electrolit maracujá lote M24J477: https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf

Processos por nicho
9. Mecalux, palete americano (medidas e capacidade) e palete europeu: https://www.mecalux.com/blog/american-pallet
10. Infios, gestão da cadeia fria em um WMS: https://www.infios.com/en/knowledge-center/glossary/wms-cold-chain-management
11. NetSuite, armazenagem de roupas (matriz de variantes, pendurado e dobrado, devoluções de 24,4%): https://www.netsuite.com/portal/resource/articles/inventory-management/apparel-warehousing.shtml
12. Cleverence, armazenagem de autopeças (gavetas, cantilever, cascos, contagem A/B/C): https://www.cleverence.com/articles/business-blogs/auto-parts-storage-3761/
13. Extensiv, cobrança de um 3PL (tipos de cobrança e modelos): https://www.extensiv.com/blog/warehouse-billing-complete-guide-to-3pl-invoicing-and-cost-management
14. DSV, baterias de lítio classe 9 (ONU 3480, 3481, 3090, 3091): https://www.dsv.com/en-gb/our-solutions/modes-of-transport/value-added-services/transporting-dangerous-goods/9-classes-of-dangerous-goods/class-9a-lithium-batteries
15. Flexport, desafios de móveis e artigos para o lar: https://www.flexport.com/blog/unique-fulfillment-challenges-for-home-goods-brands/
16. Swisslog, armazéns de bebidas: https://www.swisslog.com/en-us/blog/2025/10/smart-technologies-beverage-warehousing
17. Coca-Cola México, garrafa retornável (reutilizações de PET e vidro): https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella
18. Publishers Weekly, como funcionam as devoluções de livros: https://www.publishersweekly.com/pw/by-topic/authors/pw-select/article/71886-returns-101-what-new-authors-need-to-know.html
19. Canon BPO, gestão de níveis par em hospitais: https://cbps.canon.com/blog/poor-par-level-management

Dados de produtos: a fonte de cada produto está na sua linha da seção 4 (fabricantes como IKEA, Lenovo PSREF, Samsung e Flexi; fichas de distribuidores; lojas online como Home Depot México, Chedraui, Soriana, Walmart México e WeCare Pharma; bulas para o profissional da PLM).
