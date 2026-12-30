<!-- fuente: docs/procesos/reglas-almacenaje.md d1c866644951 -->
# Regras de armazenagem: famílias, segregação, subdivisão de endereços, endereçamento e rotação

[Español](../../procesos/reglas-almacenaje.md) · [English](../../en/procesos/reglas-almacenaje.md) · [简体中文](../../zh-CN/procesos/reglas-almacenaje.md) · [日本語](../../ja/procesos/reglas-almacenaje.md) · **Português** · [Deutsch](../../de/procesos/reglas-almacenaje.md)

## Em uma tela

- **O que é:** pesquisa e estado das regras de armazenagem: famílias e grupos de mercadoria, segregação, compartimentos, medidas, regras de endereçamento, rotação e normas de segurança por endereço.
- **O essencial:** as regras são escritas sobre tipos de mercadoria, não sobre itens. São aplicadas em cada movimentação a partir de `apps/server/src/core/location-rules.ts`; as normas de peso, medidas e altura vivem em `apps/server/src/core/location-safety.ts`.
- **Vá direto para:** [0. Como um armazém real pensa](#0-como-um-armazém-real-pensa-o-modelo-que-foi-implementado) · [1.2 Segregação](#12-segregação-por-tipo-de-mercadoria-o-que-se-separa-do-quê) · [1.9 Normas de segurança por endereço](#19-normas-de-segurança-por-endereço-onda-8) · [3. Matriz de lacunas](#3-matriz-de-lacunas)

Bloco da segunda onda de desenvolvimento. Amplia `docs/procesos/ubicaciones.md` (que já cobriu hierarquia física, capacidades, temperatura, controlados, perigosos por classe ONU com tabela de incompatibilidade, misturas, slots e bloqueios) com o que faltava para que o sistema decida **o que pode ser guardado junto com o quê**, **em que parte de um endereço**, **a que distância**, **em que ordem se endereça** e **em que ordem sai**.

Branch: `ola2-reglas`. Testes: `apps/server/test/reglas.test.ts` (33 testes). Migração: `110_reglas_almacenaje.sql`. Código: `src/core/storage-groups.ts` (novo), `src/core/location-rules.ts`, `src/core/putaway.ts`, `src/core/putaway-rules.ts`, `src/modules/outbound-core.ts`, `src/modules/reglas.ts` (novo). Tela: `apps/web/src/pages/Reglas.tsx`, rota `/reglas`.

---

## 0. Como um armazém real pensa (o modelo que foi implementado)

No galpão, ninguém diz "este SKU não vai com aquele SKU". Diz-se "o úmido não vai com o seco", "o cloro não vai acima da comida", "o cru sempre embaixo", "as pilhas de lítio na gaiola delas", "o pesado embaixo e o que mais sai na altura da cintura". Ou seja, as regras são escritas sobre **tipos de mercadoria**, não sobre itens. Por isso o modelo tem três camadas:

1. **Classificação do item.**
   - *Família comercial* (departamento > família > subfamília): como compras e vendas a veem. "Mercearia > Grãos > Arroz".
   - *Classe* (já existia): como a operação a vê, com hierarquia própria.
   - *Grupos de armazenagem*: etiquetas de risco ou de cuidado ("Seco", "Úmido", "Alérgeno: amendoim", "Químico de limpeza", "Aerossol", "Bateria de lítio", "Alto valor", "Cru", "Pronto para consumo"). Um item pode ter vários. Herda-os da família e da classe, e o item pode **remover** um herdado (o tomate está em Mercearia, que é "Seco", mas o tomate é "Úmido").
2. **Regras entre grupos** (a matriz de compatibilidade), com o **nível de separação** que a regra real exige:
   - `location`: não no mesmo endereço (cada compartimento conta separadamente).
   - `adjacent`: nem em endereços vizinhos: a mesma coluna do porta-paletes (acima e abaixo, por gotejamento), os vãos vizinhos do mesmo nível e os compartimentos irmãos.
   - `aisle`: não no mesmo corredor.
   - `zone`: não na mesma zona (sala, câmara, galpão).
   - `below`: A sempre abaixo de B na mesma coluna (cru abaixo de pronto para consumo; líquidos abaixo de sólidos).
   - `none`: permitido. Serve para que uma zona ou armazém **anule** uma regra geral.
   A regra pode ser da organização, de um armazém ou de uma zona; vence a mais específica.
3. **Restrições do lugar**: uma zona, endereço ou compartimento "só aceita" certos grupos (lado seco da prateleira: só "Seco") ou "não aceita" outros (zona de alimentos: não aceita "Químico").

Tudo é validado em `applyMovement`; assim, vale igualmente para receber, endereçar, mover, separar, ressuprir, contar, devolver ou importar, e o sugeridor de endereçamento usa as mesmas funções para não sugerir o que depois seria recusado.

---

## 1. Catálogo de processos

### 1.1 Famílias e grupos de itens

**O que é.** Classificar o catálogo para que as regras sejam escritas uma vez por tipo, e não por SKU. Em um varejo misto de 20.000 SKUs, ninguém configura item por item.

**Quem.** Dados mestres (cadastro de itens), com a qualidade / segurança dos alimentos ou a segurança do trabalho para os grupos de risco. O gerente do armazém revisa as zonas preferidas.

**Variantes.**
- Família comercial de 3 níveis (departamento > família > subfamília), a mais comum no varejo e no autosserviço.
- Classe operacional com hierarquia livre (já existia) para comportamentos: FEFO, quarentena ao receber, registro de temperatura.
- Grupos que vêm do catálogo do fornecedor (alérgenos declarados no rótulo, classe ONU da ficha de segurança).
- Exceções no nível do item: o produto que não segue a sua família.

**O que se configura.** `item_family.create` (com nível e pai), `item.family_assign`, `storage_group.create` (categoria e zonas preferidas), `storage_group.assign` com `mode: include | exclude` sobre item, classe ou família. Qualquer configuração multinível que vale por classe também vale por família (nível `item_family`), com esta ordem de herança: item → classe → família → endereço → zona → depositante → armazém → organização.

**Exceções.**
- Família com o nível do pai errado (subfamília pendurada em um departamento): é recusada.
- Departamento com pai ou família sem departamento: é recusado.
- Arquivar uma família com subfamílias ou itens: é recusado; é preciso reatribuir primeiro.
- Atribuir a uma família arquivada: é recusado.
- Item que não deve herdar um grupo (tomate em Mercearia): `mode: exclude`; remover a exclusão o faz voltar a herdar.
- Grupo arquivado: deixa de se aplicar em heranças, regras e restrições, e o comando avisa quantas regras e restrições deixam de se aplicar.

### 1.2 Segregação por tipo de mercadoria (o que se separa do quê)

Esta tabela é a base para configurar a matriz. A coluna "nível" usa os níveis do sistema. Onde a fonte não dá uma distância, isso é dito; o nível sugerido é critério de implantação e deve ser validado por quem opera, com sua norma e suas fichas de segurança.

| Mercadoria | Separa-se de | Nível sugerido | Por quê / fonte |
|---|---|---|---|
| Alimentos (todos) | Detergentes, agentes de limpeza, químicos, tóxicos | `zone` (lugar separado e delimitado); no mínimo `adjacent` | NOM-251-SSA1-2009 (norma mexicana de higiene na produção de alimentos), 5.4.2: armazenar em lugar separado e delimitado das áreas de matérias-primas e alimentos. Logistics Cluster: "always store food separately from chemicals". |
| Alimentos | Agrotóxicos | `zone` + restrição de zona "só agrotóxicos" e acesso restrito | NOM-251, 5.10.10: área, contêiner ou móvel isolado, de acesso restrito. |
| Alimentos e medicamentos | Combustíveis | `zone` (fora do prédio, a 10 m ou mais) | Logistics Cluster: combustível fora do prédio principal, a pelo menos 10 m. |
| Alimentos | Medicamentos e insumos médicos | `zone` | Logistics Cluster: insumos médicos separados de químicos, alimentos e perigosos. |
| Cru de origem animal | Pronto para consumo (cozido, frutas e verduras lavadas) | `below` (cru sempre embaixo) ou `adjacent` | Código de alimentos (WAC 246-215-03306, baseado no Food Code da FDA): separar cru de pronto para consumo na armazenagem; exceção: congelado processado e embalado. |
| Carne bovina, frango, peixe, suína entre si | Entre si | `location` | Mesma fonte: separar tipos de proteína crua, salvo se combinados como ingredientes. |
| Produto processado | Não processado (mesmo que peçam a mesma temperatura) | `location` | NOM-251, 5.5.5. |
| Seco (grãos, farinhas, biscoitos) | Úmido (frutas, verduras, queijos frescos, pães doces) | `location` ou compartimentos | Prática de segurança dos alimentos: a umidade e o mofo passam para o seco; a NOM-251 5.4.4 pede circulação de ar e a 5.4.1, condições adequadas ao tipo de produto. O exemplo do dono do projeto. |
| Alérgeno líquido (ovo líquido, leite) | Produtos sem esse alérgeno | `below` (abaixo de tudo) | GCCA, boletim de alérgenos: alérgenos líquidos no nível mais baixo do porta-paletes para que não gotejem. |
| Alérgeno em embalagem não hermética (sacos, a granel) | Produtos sem esse alérgeno | `zone` ou endereço designado com restrição "só esse alérgeno" | GCCA: locais designados para alérgenos em embalagem não hermética (risco por correntes de ar). |
| Alérgeno em embalagem hermética | — | sem regra ou `location` | GCCA: o risco principal é a embalagem aberta; manter registro de qual é hermética. |
| Oxidantes (5.1) | Inflamáveis (3, 2.1, 4.x) | `zone` ou 5 m | Safe Work Australia: sempre incompatíveis; separar. |
| Ácidos | Bases (álcalis) | `location` a 3 m; nunca compartilhar contenção | Safe Work Australia: ácidos e bases incompatíveis; distância mínima geral de 3 m a partir da borda do dique; não compartilhar dique nem drenagem. |
| Líquidos perigosos | Sólidos | `below` (líquidos embaixo) | Safe Work Australia: os líquidos não são armazenados em cima de sólidos. |
| Peróxidos orgânicos e autorreativos (5.2, 4.1) | Tudo | restrição de zona "só 5.2" (isolar) | Safe Work Australia: isolar em armazenamento ou armário dedicado. |
| Gases comprimidos | Inflamáveis e calor | `zone` (área externa coberta, presos) | Safe Work Australia e Logistics Cluster: longe do calor, presos ou deitados. |
| Aerossóis nível 2 e 3 | Resto da mercadoria; líquidos inflamáveis | restrição de zona "só aerossóis" (gaiola) | Código de incêndio (NYC FC cap. 28): armazenamento segregado em áreas só de aerossóis, tela de aço do piso ao teto, mercadoria de alto risco a 8 pés (2,4 m) da tela, limites de peso por área se não houver segregação. |
| Baterias de lítio de alta capacidade | Resto; danificadas | restrição de zona "só baterias" (bloco separado); danificadas em zona de quarentena externa | IUMI (2026): blocos separados para alta capacidade, carga de 30% ou menos, baterias danificadas ou devolvidas fora do prédio. A FM Global publica a sua própria ficha técnica. |
| Medicamento em quarentena, rejeitado, recolhido, falsificado, vencido | Estoque vendável | status + zona de quarentena; restrição "só quarentena" | OMS TRS 1025 anexo 7, 9.2, 10.5, 12.18, 12.26, 20.3: áreas separadas e restritas ou sistema eletrônico com segurança equivalente. A COFEPRIS (autoridade sanitária do México), no seu formulário de verificação, pede o mesmo aos distribuidores. |
| Entorpecentes e alto risco (radioativos, inflamáveis) | Tudo | endereço controlado (já existia) + grupo | OMS TRS 1025, 12.28 e 12.31: área dedicada com medidas de segurança adicionais. |
| Cadeia fria farmacêutica | Ambiente | classe de temperatura (já existia) | OMS TRS 1025, apêndice 1: ambiente controlado 15–25 °C, refrigerado 5 ± 3 °C, congelado −20 ± 5 °C, ultracongelado −70 ± 10 °C, seco ≤ 60% UR. |
| Eletrônicos sensíveis à eletricidade estática (ESDS) | Plásticos e materiais que se carregam; fora da área protegida | restrição de zona "só ESD" (área protegida) | NASA-HDBK-8739.21, 8.1.1: manusear só em áreas protegidas; fora delas, em embalagem blindada dentro de contêiner protetor; 30–70% UR na área. |
| Têxteis, papel, papelão | Zonas úmidas; químicos com odor | `zone` ou `adjacent` | Prática do setor: absorvem umidade e odores. Sem norma citada. |
| Alimentos (para pessoas) | Ração para pets, forragem, fertilizante | `adjacent` (pets) / `zone` (fertilizante) | Fertilizante: Logistics Cluster (químicos). Pets: prática do varejo para evitar confusão de rótulos e pragas; sem norma citada. |
| Produtos de odor forte (detergentes, sabonetes perfumados, inseticidas, café, especiarias) | Produtos que absorvem odor (farinhas, biscoitos, arroz, têxteis) | `adjacent` ou `aisle` | NOM-251 5.4.2 para limpeza; o restante: prática (transferência de odor). |
| Alto valor (celulares, perfumes, bebidas destiladas) | Resto | endereço controlado + restrição "só alto valor" (gaiola) | 21 CFR 1301.72 descreve gaiola/cofre para controlados; usa-se igual para alto valor. |
| Pesados (≥ 23 kg por unidade) | Níveis altos | regra de altura máxima por configuração | Ergonomia (Cisco-Eagle): pesados de baixo giro na altura do joelho ou abaixo. O limite de 23 kg é o limite de carga recomendado mais citado em ergonomia; é configurável. |
| Volumosos | Porta-paletes | preferência pelo piso | Cisco-Eagle: o grande e leve de baixo giro em cima; o volumoso de alto giro na zona de ouro ou no piso. |
| Frágeis | Pesados em cima | `below` (o frágil nunca abaixo do pesado; configura-se como "pesado abaixo de frágil") | Prática de empilhamento; o Logistics Cluster limita alturas de empilhamento (cimento, 15 sacos). |
| Produto vencido ou infestado | Tudo o que é vendável | status `hold`/`damaged` (já existia) + zona | Logistics Cluster: quarentena imediata de alimento infestado; vencidos à parte até o descarte. NOM-251 6.1.1: áreas para rejeitados, devoluções e vencidos. |

### 1.3 Por nicho: como se configura

| Nicho | Grupos típicos | Regras típicas | Rotação |
|---|---|---|---|
| Loja de conveniência (estoque dos fundos) | Seco, Úmido, Refrigerado, Congelado, Químico, Alto valor (cigarros, cartões) | Químico `adjacent` Alimento; Seco `location` Úmido; cigarros em endereço controlado | FEFO em perecíveis, FIFO no restante |
| Shopping center (doca compartilhada por lojistas) | Pelo ramo do lojista: Alimento, Químico, Aerossol | Restrições por zona da doca; depositante por loja (já existia) | Por depositante |
| Autosserviço / varejo misto | Famílias de 3 níveis; Alérgeno: amendoim, glúten, leite; Cru; Pronto; Odor forte | Cru `below` Pronto; Químico `zone` Alimento; Odor forte `aisle` Absorve odor | FEFO por cliente com validade mínima em % |
| CD de alimentos | Seco, Úmido, Cru, Pronto, Alérgenos (não herméticos), Pets | Alérgeno não hermético com zona "só esse alérgeno"; alérgeno líquido `below` tudo | FEFO, FMFO para produção própria |
| Farmácia / distribuidora | Quarentena, Rejeitado, Vencido, Controlado, Cadeia fria, Falsificado | Restrição "só quarentena"; controlados em gaiola; vencidos em zona à parte | FEFO obrigatório; exceção documentada (fora da rotação com motivo) |
| Autopeças | Pesado, Volumoso, Bateria chumbo-ácido (8), Óleos, Aerossóis, Pneus | Ácido `location` Base; aerossóis em gaiola; pneus no piso | FIFO; por lote em baterias (data de carga) |
| Ferragens e construção | Cimento (não empilhar mais de 15), Tintas (3), Solventes, Fertilizante, Ferramentas | Inflamável `zone` Oxidante; cimento longe de paredes e de úmidos | FIFO |
| E-commerce / 3PL | Alto valor, Frágil, Bateria de lítio, Aerossol, Por depositante | Lítio em bloco; aerossóis segregados; frágil nunca abaixo de pesado | Por cliente (FIFO, FEFO ou lote) |
| Eletrônicos | ESD, Lítio, Alto valor | Restrição "só ESD" em área protegida | FIFO / por série |
| Têxtil e calçados | Têxtil, Absorve odor | Têxtil `adjacent` Químico e Odor forte; zona seca | FIFO / coleção |
| Cosméticos e perfumaria | Inflamável (perfumes), Aerossol, Alto valor | Aerossol em gaiola; perfumes em endereço controlado | FEFO (PAO / validade) |
| Agro (sementes, fertilizantes, agrotóxicos) | Semente, Fertilizante oxidante (5.1), Agrotóxico | Agrotóxico em zona isolada; Oxidante `zone` Inflamável; semente `zone` Agrotóxico | FEFO (germinação) |
| Bebidas e destilados | Vidro (frágil), Alto valor, Inflamável (alto teor) | Frágil `below` (pesado embaixo); destilados em endereço controlado | FEFO em cerveja e lácteos |
| Pets | Ração para pets, Medicamento veterinário | Pets `adjacent` Alimento humano; medicamento veterinário como farmácia | FEFO |

### 1.4 Subdivisão de endereços (compartimentos)

**O que é.** Um endereço físico é dividido em compartimentos que o sistema trata como endereços: uma prateleira com lado seco e lado úmido, um espaço de piso com duas posições de palete, uma prateleira com divisórias, uma gaiola com bandejas.

**Quem.** Engenharia de armazém ou gerente do armazém; a segurança dos alimentos, quando a divisão é por risco.

**Como ficou.** `location.subdivide` cria endereços filhos (`R-01-S`, `R-01-H`) que herdam zona, uso, corredor, vão, nível, temperatura, marcas de controle, porta-paletes e altura a partir do piso; cada um com suas medidas e os grupos que aceita ou recusa. O endereço pai deixa de receber estoque ("O endereço R-01 está dividido em compartimentos: guarde em R-01-H, R-01-S"). A ocupação conta por compartimento. `location.merge_compartments` desfaz a divisão.

**Exceções.** Dividir com estoque (é recusado: o estoque deve ficar em um compartimento); dividir um compartimento (não se aninha); dividir de novo (primeiro unir); medidas dos compartimentos que somam mais que o endereço; sufixos repetidos; unir compartimentos com estoque; tarefas abertas com destino ao endereço dividido (avisa-se).

### 1.5 Medidas do armazém

**O que é.** O modelo físico: galpão (comprimento, largura, pé-direito livre, área útil, resistência do piso), corredores (largura livre, comprimento, equipamento que circula, sentido) e porta-paletes (tipo, altura, frente, profundidade, níveis, posições por nível, carga por nível e por vão, altura de cada nível), ligados aos endereços.

**Exemplos reais.**
- Palete mexicano de 1,20 × 1,00 m e americano GMA de 48 × 40 polegadas (1,22 × 1,02 m). O bloco de nichos traz o detalhe das embalagens.
- Porta-paletes seletivo: longarina de 96" para dois paletes de 40" de frente ou de 108" para dois de 48"; folga de 3" a 6" entre paletes e de 4" a 6" entre a carga e a longarina (guia de porta-paletes seletivo da Interlake Mecalux). No mercado, vendem-se kits de 108 × 42 × 96 polegadas (Uline): montante de 42" para palete de 48" de profundidade.
- Corredores: a largura real sai da ficha técnica do equipamento (raio de giro + comprimento da carga + folga de 200 mm, Toyota). Regra geral: corredor de mão única pelo menos 600 mm mais largo que o maior veículo ou carga, de mão dupla 900 mm, e 500 mm livres acima da altura máxima de elevação (Mecalux, norma espanhola NTP 852 e EN 15620). Como **aviso**, o sistema usa referências típicas por equipamento (contrabalançada 3,5 m, retrátil 2,7 m, VNA 1,6 m, empilhadeira patolada 2,4 m, paleteira 1,8 m, a pé 0,9 m); não bloqueia, porque o dado correto é o da ficha técnica.

**O que se configura.** `warehouse.dimensions_set`, `aisle.set`, `rack.create` (gera os endereços `pasillo-bahía-nivel-posición` (corredor-vão-nível-posição) com altura útil, frente, profundidade, altura a partir do piso e peso máximo por posição; o nível do piso fica como tipo "piso"), `rack.archive`. A altura a partir do piso também pode ser registrada em qualquer endereço (`floorHeightCm`).

**Exceções.**
- Área útil maior que comprimento × largura: é recusada.
- Porta-paletes mais alto que o pé-direito livre do galpão: é recusado; e não é possível reduzir o pé-direito livre abaixo de um porta-paletes existente.
- Alturas de nível fora de ordem ou que encostam no montante: é recusado.
- Carga por nível × níveis maior que a carga do vão: aviso (não será possível encher todos ao máximo).
- Corredor mais estreito que a referência do equipamento, ou mais comprido que o galpão: aviso.
- Endereço já existente com o código que o porta-paletes geraria: é ligado ao porta-paletes (não se duplica); se pertencer a outro porta-paletes, é recusado.
- **Ao mover**: o nível do porta-paletes não aguenta (soma de todas as posições dele) ou o vão não aguenta: é recusado, com o peso que ficaria.
- Arquivar um porta-paletes com estoque: é recusado.
- Dados da placa do fabricante e normas de segurança por endereço: seção 1.9.

### 1.6 Regras de endereçamento

**O que é.** Onde sugerir o que foi recebido. Soma-se ao que já existia (endereço fixo, consolidar, primeiro vazio, qualquer um, zonas por item ou classe, ABC por zona, transbordo, dois passos).

**Regras novas (todas configuráveis por nível).**
1. **Zona preferida por grupo**: o grupo "Seco" prefere a zona SECOS; "Químico", a zona QUIM. É preferência: se não couber, busca em outras, sempre respeitando a matriz.
2. **Ergonomia** (`inbound.putaway_ergonomics`):
   - Pesados (unidade ≥ `location.heavy_item_kg`, 23 kg por padrão) no endereço mais baixo disponível.
   - Volumosos (unidade ≥ `inbound.putaway_bulky_m3`, 0,5 m³) em endereços de piso.
   - Classe A (atributo `abc_class` ou pelas unidades separadas em 90 dias) na **zona de ouro** (`inbound.putaway_golden_zone_cm`, 70–140 cm a partir do piso: da cintura aos ombros, Cisco-Eagle).
3. **Pesados nunca acima de X cm ou do nível N** (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`): regra rígida, não só preferência; um supervisor pode autorizar uma exceção com motivo (seção 1.9).
4. **Consolidar com o mesmo lote** (estratégia `consolidate_lot`), diferente de consolidar com o mesmo item.
5. **Não misturar validades na separação** (`location.pick_forbid_mixed_expiry`): mesmo que o endereço permita misturar, na separação o operador pega o que está à mão e o FEFO é quebrado.
6. **Primeiro os parcialmente cheios ou primeiro os vazios** (`inbound.putaway_fill_preference`).
7. A busca por zonas ABC (da primeira onda) agora verifica **todas** as regras de destino; antes, só unidades e misturas, e podia sugerir um endereço que depois era recusado por temperatura ou grupo.

**Exceções.** Sem endereço compatível: transbordo ou tarefa sem destino (já existia). Endereço dividido: o pai nunca é sugerido. Matriz violada pelo que já está lá: o candidato é pulado.

### 1.7 Rotação

**O que é.** A ordem em que o estoque sai.
- **FIFO**: pela data de recebimento do lote (ou do saldo, se não houver lote).
- **FEFO**: pela validade; o recebimento desempata.
- **LIFO**: o recebimento mais recente (útil em granel não perecível, ou para o carregamento de veículos, segundo a OMS).
- **FMFO** (novo): pela data de fabricação (produção própria, vinhos, sementes).
- **LOT** (novo): pelo código de lote crescente (lotes com data juliana).
- **Lote específico**: a linha do pedido pede um lote (já existia).
- **Por cliente** (novo): `customer.rotation_set` define a estratégia do cliente, os dias mínimos de validade e a **porcentagem mínima de validade restante** (regra típica das redes: receber com 2/3 ou 3/4 da validade). A validade mínima que se aplica é a maior entre a da configuração e a do cliente.

**Exceção: fora da rotação.** O guia europeu de boas práticas de distribuição pede que as exceções à rotação sejam documentadas (gmp-compliance.org). Ficou assim:
- Ao separar, se for escaneado um lote que quebra a rotação, o sistema o recusa e diz que um supervisor pode autorizá-lo.
- Com `rotationOverrideReason` e a permissão `pick.rotation_override` (a supervisão tem; a operação não), é aceito e fica no log `wms.rotation_override` (imutável) e na auditoria.
- Antes de separar, `allocation.force_lot` realoca a linha para outro lote com motivo (por exemplo, o cliente aceita um lote mais curto para uma promoção).
- **Nunca** são pulados: lotes bloqueados, validade mínima, lote pedido pelo cliente.
- `view.rotation_overrides` lista quem, quando, que lote cabia, qual foi pego e por quê.

### 1.8 Regras próprias (ganchos para o motor de regras do usuário)

Cada ponto de decisão tem uma função documentada para que o motor de regras do usuário se conecte com uma única linha:
- `registerDestinationRule(fn)` em `core/location-rules.ts`: roda no fim de `destinationViolation`; vale para toda movimentação e para o endereçamento.
- `registerPutawayRanker(fn)` em `core/putaway.ts`: reordena ou filtra candidatos antes de validá-los (não pode pular as regras).
- `registerAllocationOrder(fn)` em `modules/outbound-core.ts`: reordena ou filtra o estoque candidato de uma linha depois da ordem de rotação (não pode inventar saldos).

---

### 1.9 Normas de segurança por endereço (onda 8)

**O que é.** O que evita que algo muito pesado ou muito alto fique onde não deve em um porta-paletes alto. As normas vivem em `core/location-safety.ts` e rodam em cada movimentação e no endereçamento sugerido. Guia de uso: manual de administração padrão, seção 2.11; design: manual técnico padrão, seção 6.5.

**Como um armazém real pensa.** A placa do porta-paletes diz quanto aguenta cada par de longarinas e cada montante, e essa carga é sempre respeitada. A empilhadeira tem a sua própria placa: quanto mais alto, menos peso (capacidade residual). O que se levanta à mão tem um limite de peso e convém que não fique acima dos ombros. Um palete alto demais fica instável, mesmo que caiba. E, se o dado não existe, o supervisor quer saber antes que algo aconteça.

**Normas.**

| Norma | Tipo | Configuração ou dado | De fábrica |
|---|---|---|---|
| Que a unidade caiba (unidade avulsa, caixa ou palete com sua base), girando-a sobre a base; deitar só se permitido | limite físico | `location.fit_check`, `location.fit_clearance_cm`, `location.pallet_base_height_cm`, `item.this_side_up`, "este lado para cima" da caixa | ativa; 0 cm; 15 cm; não |
| Peso por altura do equipamento (capacidade residual) | limite físico | `location.max_unit_kg_by_height` (faixas `upToCm` / `maxKg`) | vazia |
| Carga por par de longarinas de cada nível e por montante | limite físico | `rack.set_load_data` (`levelLoadsKg`, `frameLoadKg`) | conforme o porta-paletes |
| Pesados por altura e por nível | política | `location.heavy_max_floor_height_cm`, `location.heavy_max_level` | 0 (sem limite) |
| Altura máxima de empilhamento | política | `location.max_load_height_cm` | 0 (sem limite) |
| Dados ausentes (peso, medidas, placa, nível) | política | `location.safety_missing_data`: `ignore`, `warn`, `block` | `warn` |

**Exceções.**
- Um limite físico recusado: mensagem com o endereço que serve e "é um limite físico: não admite exceção". Não há como autorizá-lo, nem por comando nem por SQL (`CHECK` da tabela).
- Uma norma de política recusada: mensagem com o endereço sugerido e como pedir a exceção. Um supervisor a autoriza com `safety_exception.grant` (motivo obrigatório, horas e usos); cada uso fica na auditoria e aparece em `view.safety_exceptions`; é retirada com `safety_exception.revoke`.
- O endereçamento sugerido nunca usa exceções e conta o que está a caminho (endereçamentos sugeridos não confirmados), para não oferecer duas vezes o mesmo espaço.
- Contagens e correções registram o que já está lá: as normas só avisam.
- "Por que não cabe aqui?": `view.location_safety` explica sem mover nada.

## 2. Fontes públicas consultadas

Foram usadas só para entender as regras; o design e os textos são próprios.

1. NOM-251-SSA1-2009, práticas de higiene para o processo de alimentos (armazenamento separado de químicos, PEPS, isto é, FIFO, áreas para rejeitados e vencidos): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. WAC 246-215-03306, código de alimentos do estado de Washington baseado no Food Code da FDA (separar cru de pronto para consumo, proteínas cruas entre si): https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-03306.htm
3. Global Cold Chain Alliance, boletim de manuseio de alérgenos em armazéns refrigerados (alérgenos líquidos embaixo, locais designados para embalagem não hermética): https://www.gcca.org/system/files/AllergenBulletin_Final_5_0.pdf
4. Safe Work Australia, "Managing risks of storing chemicals in the workplace" (classes, separação de 3 m e 5 m, oxidantes contra inflamáveis, ácidos contra bases, líquidos não em cima de sólidos, cilindros): https://www.safeworkaustralia.gov.au/system/files/documents/1902/managing-risks-of-storing-chemicals-in-the-workplace_0.pdf
5. FDNY, Código de incêndio, capítulo 28, aerossóis (armazenamento segregado, tela, corredores, limites por área): https://www.nyc.gov/assets/fdny/downloads/pdf/about/Chapter-28.pdf
6. IUMI, recomendações para armazenar baterias de íon-lítio (blocos separados, 30% de carga, danificadas fora do prédio): https://iumi.com/?p=20330
7. OMS, TRS 1025 anexo 7, boas práticas de armazenagem e distribuição de produtos médicos (quarentena, rejeitados, recolhidos, falsificados, FEFO, temperaturas): https://www.gmp-compliance.org/files/guidemgr/TRS1025_Annex7.pdf
8. GMP-Compliance, "FIFO, FEFO, LIFO: What is the meaning?" (FEFO preferido, exceções documentadas): https://gmp-compliance.org/gmp-news/fifo-fefo-lifo-what-is-the-meaning
9. Logistics Cluster, diretrizes gerais de armazenagem (comida separada de químicos, combustível a 10 m, cimento até 15 sacos, FEFO e FIFO): https://log.logcluster.org/en/general-storage-guidelines
10. NASA-HDBK-8739.21, controle de descargas eletrostáticas (manuseio só em áreas protegidas, embalagem blindada, umidade 30–70%): https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/nasa-hdbk-873921.pdf
11. Cisco-Eagle, ergonomia de armazenagem e zona de ouro: https://www.cisco-eagle.com/blog/2021/04/15/warehouse-ergonomics
12. Interlake Mecalux, guia de porta-paletes seletivo (longarinas de 96" e 108", folgas): https://argo.webstaurantstore.com/documents/pdf/buying_guide/interlake_mecalux_-_selective_pallet_rack_guide.pdf
13. Uline, kit de porta-paletes de 108 × 42 × 96 polegadas (medidas comerciais): https://www.uline.com/product/detail/h-6187/pallet-racks/2-shelf-pallet-rack-starter-unit-108-x-42-x-96
14. Mecalux, largura de corredor e altura para empilhadeiras (600 / 900 mm além do veículo, 500 mm acima da elevação): https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width
15. Toyota Material Handling, guia de largura de corredor (fórmulas por tipo de equipamento, folga de 200 mm): https://baltic.toyota-forklifts.eu/guides/aisle-width-guide/
16. NIOSH, equação revisada de levantamento (constante de carga de 23 kg para levantar à mão): origem do valor de fábrica de `location.heavy_item_kg`.
17. OSHA 29 CFR 1910.176(b): o que se empilha deve ficar estável e com altura limitada, para que não deslize nem caia (norma de altura máxima de empilhamento).
18. OSHA 29 CFR 1910.178: placa de capacidade da empilhadeira, que não é excedida (norma de peso por altura do equipamento).
19. ANSI MH16.1 (especificação de porta-paletes de aço do RMI) e EN 15635 (uso e manutenção de porta-paletes): placa de carga visível com a carga por nível e por vão (dados de `rack.set_load_data`).

---

## 3. Matriz de lacunas

"Antes": branch base `fase-9` (commit 28560e6). "Depois": esta branch, com a evidência. Os testes são de `test/reglas.test.ts`, salvo indicação. Os nomes dos testes ficam em espanhol, como estão no código.

| Processo / exceção | Antes | Depois | Evidência |
|---|---|---|---|
| Família departamento > família > subfamília | Falta (só classe) | Atende | `item_family.create`; teste "jerarquía departamento > familia > subfamilia" |
| Nível do pai errado, departamento com pai, família sem pai, código repetido | Falta | Atende | mesmo teste |
| Configuração definida na família é herdada pelos itens dela | Falta | Atende (nível `item_family` na configuração multinível) | teste "un ajuste de la familia lo heredan..." |
| Configuração não configurável por classe também não é por família | n/a | Atende | mesmo teste |
| Arquivar família com filhos ou itens | n/a | Atende (é recusado) | teste "no se archiva una familia..." |
| Grupos de armazenagem múltiplos por item | Falta | Atende | `storage_group.*`; teste "el perfil del artículo..." |
| Herança de grupos por família e classe, com exclusão no item | Falta | Atende | função SQL `wms.item_storage_groups`; testes "el perfil..." e "quitar la exclusión..." |
| Seco contra úmido no mesmo endereço | Falta | Atende | teste "misma ubicación: seco y húmedo..." |
| Químicos contra alimentos em vizinhos (coluna e vão vizinho) | Falta | Atende | teste "contiguas: químicos..." |
| Separação por corredor e por zona | Parcial (só perigosos por zona) | Atende | teste "pasillo y zona..." |
| Regra de zona ou armazém que anula a geral | Falta | Atende | mesmo teste (`none` na zona QUIM) |
| Aviso do que já está junto ao endurecer uma regra | Parcial (só perigosos) | Atende | `currentConflicts`; mesmo teste |
| Cru sempre abaixo de pronto para consumo | Falta | Atende | teste "siempre abajo..." |
| Restrição por zona (não aceita) e por endereço (só aceita) | Falta | Atende | testes "restricción por zona..." e "divide una repisa..." |
| Estoque que hoje viola as regras | Falta | Atende | `view.storage_conflicts`; teste "restricción por zona..." |
| Desativar a regra de grupos por nível | n/a | Atende | configuração `location.enforce_storage_groups`; mesmo teste |
| A matriz não se aplica na doca nem na preparação | n/a | Atende | teste "misma ubicación..." (STG-01) |
| Permissões: a operação não altera matriz, grupos nem famílias | n/a | Atende | teste "permisos..." |
| Dividir endereço em compartimentos com grupos por lado | Falta | Atende | `location.subdivide`; teste "divide una repisa..." |
| Endereço dividido não recebe estoque | n/a | Atende | mesmo teste |
| Dividir com estoque, aninhar, medidas que não cabem, sufixo repetido, dividir de novo, unir com estoque | n/a | Atende | teste "excepciones: con inventario..." |
| Medidas do galpão com validação | Falta | Atende | `warehouse.dimensions_set`; teste "nave..." |
| Corredores com largura e equipamento, aviso de largura | Falta | Atende | `aisle.set`; teste "pasillo..." |
| Porta-paletes com níveis, posições, carga; gera endereços com medidas e altura | Falta (geração por faixas sem medidas por nível) | Atende | `rack.create`; teste "rack selectivo..." |
| Porta-paletes mais alto que o galpão; reduzir o pé-direito livre abaixo de um porta-paletes | n/a | Atende | mesmo teste |
| Endereço existente é ligado ao porta-paletes | n/a | Atende | mesmo teste |
| Carga por nível e por vão ao mover | Falta | Atende | regra `rack_level_load` / `rack_bay_load`; teste "carga por nivel y por bahía" |
| Pesados não acima de certa altura | Falta | Atende, configurável | teste "pesados no arriba..." |
| Que a unidade física caiba em altura livre, largura e profundidade, girando-a (onda 8) | Parcial (só volume total) | Atende | regra `fit_dimensions`; `normas-seguridad.test.ts` › "que la unidad quepa" |
| Pesados por nível, além de por cm; altura do nível tirada do porta-paletes (onda 8) | Falta | Atende, configurável | regra `heavy_level`; `normas-seguridad.test.ts` › "pesados abajo por nivel" |
| Altura máxima de empilhamento (onda 8) | Falta (só ao montar paletes) | Atende, configurável | regra `load_height`; `normas-seguridad.test.ts` › "alto máximo de estiba" |
| Peso por altura da empilhadeira (onda 8) | Falta | Atende, configurável | regra `unit_weight_height`; mesmo teste |
| Placa do porta-paletes por nível e por montante (onda 8) | Parcial (uma carga por nível e uma por vão) | Atende | `rack.set_load_data`; teste "carga por nivel de la placa y por marco" |
| Aviso ou bloqueio se faltarem dados para verificar (onda 8) | Falta (sem peso, não contava) | Atende, configurável | regra `safety_data_missing`; teste "sin datos de placa avisa..." |
| Exceção de supervisor com motivo, usos e auditoria; nunca em limites físicos (onda 8) | Falta | Atende | `safety_exception.*`; teste "solo supervisión autoriza..." |
| O endereçamento conta o que está a caminho (onda 8) | Falta (só mistura de itens) | Atende | `inTransit`; teste "cuenta lo que ya va en camino..." |
| Ocupação por posição e por volume (zona, corredor, porta-paletes) | Parcial (por endereço) | Atende | `view.warehouse_occupancy`; teste "ocupación..." |
| Arquivar porta-paletes com estoque | n/a | Atende | teste "no se archiva un rack..." |
| Endereçamento pela zona preferida do grupo | Falta | Atende | teste "zona preferida del grupo..." |
| O endereçamento respeita a matriz | Falta | Atende | mesmo teste |
| Pesados embaixo, volumosos no piso, classe A na zona de ouro | Falta (ABC só por zona) | Atende, configurável | teste "pesados abajo..." |
| Primeiro parcialmente cheios / primeiro vazios | Falta | Atende | teste "primero parcialmente llenas..." |
| Consolidar com o mesmo lote | Parcial (mesmo item) | Atende | estratégia `consolidate_lot`; teste "consolidar con el mismo lote" |
| Nunca misturar validades na separação | Parcial (por endereço) | Atende, por configuração | teste "nunca mezclar caducidades..." |
| A busca por zonas ABC respeita todas as regras | Falta (só unidades e misturas) | Atende | `putaway-rules.ts` usa `destinationViolation` |
| FIFO, FEFO, LIFO | Atende | Atende (desempate pelo recebimento) | testes existentes de separação |
| FMFO e por código de lote | Falta | Atende | teste "FEFO, FMFO y por código de lote..." |
| Rotação própria do cliente | Falta | Atende | `customer.rotation_set`; mesmo teste |
| Validade mínima do cliente em dias e em % | Falta (só configuração em dias) | Atende | teste "vida útil mínima del cliente en porcentaje..." |
| Separar fora da rotação com motivo e permissão | Falta (era sempre recusado) | Atende | `rotationOverrideReason` em `pick.confirm`; teste "surtir fuera de rotación..." |
| Alocar lote fora da rotação antes de separar | Falta | Atende | `allocation.force_lot`; teste "asignar un lote fuera de rotación..." |
| Não pular bloqueados nem validade ao forçar lote | n/a | Atende | mesmo teste |
| Log de fora da rotação | Falta | Atende | `wms.rotation_override`, `view.rotation_overrides` |
| Ganchos para regras próprias (destino, endereçamento, alocação) | Falta | Atende | testes "puntos de enganche..." |
| Tela de administração | Falta | Atende | `apps/web/src/pages/Reglas.tsx`, rota `/reglas` |
| O livro de movimentações fecha com os saldos | Atende | Atende | teste final |

---

## 4. O que fica pendente (com honestidade)

- **Matriz padrão.** Nenhuma regra nem grupo de fábrica é carregado, igual à tabela de perigosos: depende da norma e das fichas de segurança de cada operação. O bloco de nichos deveria semear os grupos e regras da seção 1.3 nos dados de demonstração.
- **Distâncias em metros.** As fontes de químicos pedem 3 m ou 5 m. O sistema mede por relação (mesmo endereço, vizinhos, corredor, zona), não por coordenadas. Para 3 m, usa-se `adjacent` ou `aisle` conforme o layout; medir distâncias reais exige coordenadas X/Y por endereço (não existem).
- **Vizinhança pelo número do vão.** Os vãos vizinhos são detectados quando o código do vão é numérico; com vãos com letras, só contam a mesma coluna e os compartimentos irmãos. Também não se modela o corredor da frente (costas com costas).
- **Desempenho em escala.** A regra de zona e corredor calcula os grupos de cada saldo da zona com uma função SQL; em armazéns com dezenas de milhares de saldos por zona, convém materializar os grupos por item (tabela ou coluna mantida por trigger).
- **Ocupação por volume** depende de que os endereços tenham medidas e os itens (ou suas embalagens) também; sem medidas, o endereço conta em posições, mas não em volume.
- **Aerossóis e lítio por peso total da área** (limites do código de incêndio para cada 50.000 pés²): não são modelados; usa-se a restrição de zona.
- **RF.** Não foi acrescentado um fluxo RF novo: a separação fora da rotação é registrada no mesmo fluxo de separar, com o motivo; falta o passo opcional "motivo de fora da rotação" na tela RF.
- **Manual.** A tela e os comandos estão descritos aqui; falta incorporá-los ao manual de administração com capturas dos quatro nichos (coordenado pelo bloco de manuais).
- **Playwright.** A rota `/reglas` foi acrescentada a `apps/e2e/tests/pantallas.spec.ts`, mas não foi rodada neste ambiente.
