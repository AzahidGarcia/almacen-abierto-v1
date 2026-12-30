<!-- fuente: docs/manuales/administracion/estandar.md 0e8f484189df -->
# Manual de administração e configuração: produto padrão

[Español](../../../manuales/administracion/estandar.md) · [English](../../../en/manuales/administracion/estandar.md) · [简体中文](../../../zh-CN/manuales/administracion/estandar.md) · [日本語](../../../ja/manuales/administracion/estandar.md) · **Português** · [Deutsch](../../../de/manuales/administracion/estandar.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** como deixar um armazém pronto, da instalação às regras próprias: armazéns e layout, itens, usuários e permissões, aprovações, configurações multinível, regras, campos, relatórios, aparência, integrações, cobrança 3PL, pátio e segurança.
- **Para quem:** quem configura; não é preciso programar. O que não tiver botão se faz em **Administração → Comandos**.
- **Vá direto para:** [1. Primeira instalação](#1-primeira-instalação-e-organização) · [2. Armazéns e layout](#2-armazéns-e-seu-layout) · [5. Usuários e permissões](#5-usuários-perfis-e-permissões) · [7. Configurações multinível](#7-configurações-multinível) · [9. Regras próprias](#9-regras-próprias) · [19. Lista de partida](#19-lista-de-partida)

Este manual explica como deixar um armazém pronto no almacen-abierto, da
instalação às regras próprias, com passos numerados e capturas. É a
versão **padrão**: usa a demo geral (`pnpm db:seed`, tema Grafite). As
mesmas telas têm outra cara e outra configuração em cada tipo de armazém; para
isso há quatro manuais de nicho que partem deste:

| Manual | Armazém de exemplo | Tema | O que ensina |
|---|---|---|---|
| **Padrão** (este) | Demo geral: autopeças, alimentos, 3PL, loja mista e farmácia | Grafite | Todas as telas e comandos de administração |
| [Farmácia](farmacia.md) | CD farmacêutico "Botica Alameda" (`FAR`) | Botica | Quarentena com liberação sanitária, cadeia fria, medicamentos controlados, FEFO com validade mínima |
| [Cadeia fria](frio.md) | Frigorífico "Cumbre Fría" (`CFR`) | Glaciar | Duas câmaras, temperatura por linha, cru abaixo do pronto, validade mínima por família |
| [Moda e e-commerce](moda.md) | Centro de e-commerce "Paso Firme" (`MOD`) | Pasarela | Grade de tamanhos, um SKU por posição, embalagem unidade por unidade, devoluções |
| [Autopeças](refacciones.md) | Distribuidora "El Pistón" (`REF`) | Taller | Perigosos classe 8, pneus, FIFO por data de fabricação, cascos |

As marcas dos nichos são fictícias. Os produtos dos exemplos são
reais e a fonte deles está em `docs/procesos/nichos.md` e
`docs/procesos/contenedores.md`.

**Como ler este manual.**
- *Tela* é o que você vê no menu (por exemplo, **Administração →
  Endereços**). *Comando* é o nome exato da ação (`location.generate`).
  Tudo o que uma tela faz é um comando, então o que não tiver botão se
  faz em **Administração → Comandos**, que monta o formulário do comando e
  tem o botão **Simular** (roda tudo sem salvar nada).
- Os valores escritos em JSON (configurações, regras) aparecem nos exemplos
  exatamente como são: você pode copiá-los.
- A lista completa de comandos e consultas, com a permissão de cada um, está em
  [`docs/MAPA.md`](../../../MAPA.md).
- As capturas ficam na branch `capturas` do repositório
  (`<variante>/<tamaño>/<pantalla>.png`) e podem ser vistas no GitHub; para vê-las sem
  conexão, rode `pnpm capturas:bajar` ([docs/README.md](../../README.md#onde-estão-as-capturas)).
  Este manual usa a variante `estandar`; os de nicho usam a deles.
- Cada processo traz seu **fluxograma**: o caminho normal e, com setas
  rotuladas, as principais exceções.

---

## Conteúdo

1. [Primeira instalação e organização](#1-primeira-instalação-e-organização)
2. [Armazéns e seu layout](#2-armazéns-e-seu-layout)
3. [Itens](#3-itens)
4. [Depositantes e parceiros](#4-depositantes-e-parceiros)
5. [Usuários, perfis e permissões](#5-usuários-perfis-e-permissões)
6. [Aprovações e quatro olhos](#6-aprovações-e-quatro-olhos)
7. [Configurações multinível](#7-configurações-multinível)
8. [Regras de armazenagem](#8-regras-de-armazenagem)
9. [Regras próprias](#9-regras-próprias)
10. [Campos personalizados](#10-campos-personalizados)
11. [Relatórios personalizados](#11-relatórios-personalizados)
12. [Aparência, temas e telas RF](#12-aparência-temas-e-telas-rf)
13. [Integrações, migração e equipamentos externos](#13-integrações-e-migração)
14. [Cobrança 3PL](#14-cobrança-3pl)
15. [Pátio e docas](#15-pátio-e-docas)
16. [Mão de obra](#16-mão-de-obra)
17. [Segurança, auditoria e backups](#17-segurança-auditoria-e-backups)
18. [Como pedir a uma IA que configure seu armazém](#18-como-pedir-a-uma-ia-que-configure-seu-armazém)
19. [Lista de partida](#19-lista-de-partida)

---

## 1. Primeira instalação e organização

![Tela de entrada](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true)

### 1.1 Instalar com Docker

```mermaid
flowchart TD
  A(["Copiar .env.example para .env"]) --> B["Trocar todas as senhas"]
  B --> C["docker compose up -d"]
  C --> D{"O banco e o app subiram?"}
  D -->|não| D1["Revisar variáveis e logs:<br/>manual técnico, 16"]
  D1 --> C
  D -->|sim| E["create-org: organização e<br/>primeiro administrador"]
  E --> F["Entrar com esse usuário"]
  F --> G["Ativar segundo fator: 5.4"]
  G --> H{"O diagnóstico diz que o app<br/>não pode apagar?"}
  H -->|não| H1["Conectar o app como wms_app,<br/>não como dono do esquema"]
  H1 --> H
  H -->|sim| I(["Pronto para configurar: 1.3"])
```

1. Copie o arquivo de variáveis e troque **todas** as senhas:
   ```bash
   cp .env.example .env
   ```
2. Suba o banco e o app:
   ```bash
   docker compose up -d
   ```
3. Crie sua organização e o primeiro administrador dela:
   ```bash
   docker compose exec -it app node dist/cli/create-org.js --org MIEMPRESA --name "Mi empresa" --admin admin
   ```
   O comando pede a senha do administrador no terminal (ela não fica no
   histórico). Sem Docker, o equivalente é `pnpm org:create`.
4. Entre com esse usuário. O perfil `admin` exige segundo fator: o app leva você
   para **Minha conta** para ativá-lo com um app autenticador antes de deixar
   continuar (veja [5.4](#54-segundo-fator-mfa)).

O banco roda com dois usuários: o dono do esquema (só migra) e `wms_app`,
com o qual o app roda e que **não pode apagar nem esvaziar tabelas**. Na nuvem,
serve qualquer Postgres 16 gerenciado: `MIGRATION_DATABASE_URL` com o dono
e `DATABASE_URL` com o usuário sem DELETE (`docker/postgres-init/01-app-role.sh`).
O guia de hardening está em [`docs/seguridad.md`](../../seguridad.md).

### 1.2 Testar com dados antes de configurar o seu

```mermaid
flowchart LR
  A(["Banco de testes"]) --> B["pnpm db:seed:<br/>demo de cinco armazéns"]
  B --> C["pnpm simulate:<br/>dias com erros humanos"]
  A --> D["pnpm seed:nicho:<br/>um armazém por nicho"]
  C --> E(["Testar fluxos e regras<br/>antes de carregar o seu"])
  D --> E
```

| Comando | O que carrega |
|---|---|
| `pnpm db:seed` | Organização DEMO com cinco armazéns (autopeças, alimentos com validade, e-commerce 3PL, loja mista e farmácia), usuários por perfil e estoque. É a variante `estandar` das capturas. |
| `pnpm simulate -- --rounds 5` | Roda dias de operação com erros humanos sobre a demo. |
| `pnpm seed:productos` | 18 produtos e 4 paletes reais, com a fonte de cada dado. |
| `pnpm seed:nicho farmacia \| frio \| moda \| refacciones \| todos` | Um armazém por nicho com suas regras, seu tema e um dia de operação com exceções. É o que os manuais de nicho usam. |

### 1.3 Ordem recomendada para configurar

```mermaid
flowchart TD
  A(["Armazém e galpão"]) --> B["Zonas, corredores, porta-paletes<br/>e endereços"]
  B --> C["Depositantes e parceiros"]
  C --> D["Classes, famílias e grupos"]
  D --> E["Itens, embalagens<br/>e códigos de barras"]
  E --> F["Regras de armazenagem e configurações"]
  F --> G["Usuários, perfis e alcance"]
  G --> H["Estoque inicial:<br/>migração com aprovação"]
  H --> I(["Regras próprias, campos,<br/>relatórios e aparência"])
  B -.->|falta a zona| X["É recusado: cada passo<br/>usa o anterior"]
```

A ordem importa porque cada passo usa o anterior (um endereço precisa da sua
zona; um item, da sua classe):

1. Armazém e galpão → zonas → corredores e porta-paletes → endereços.
2. Depositantes e parceiros (fornecedores, clientes, transportadoras).
3. Classes, famílias e grupos de armazenagem.
4. Itens com embalagens e códigos de barras.
5. Regras de armazenagem e configurações.
6. Usuários, perfis e alcance.
7. Estoque inicial (por migração, com aprovação).
8. Regras próprias, campos, relatórios e aparência.

É a mesma ordem que a tela **Migração** segue se você carregar tudo por
arquivo (seção [13](#13-integrações-e-migração)).

---

## 2. Armazéns e seu layout

![Endereços: hierarquia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

Um armazém é modelado do maior para o menor: **armazém → galpão → zona →
corredor → porta-paletes (vão) → nível → posição**, e, se for preciso, uma posição se
divide em **compartimentos**. Cada endereço (posição no armazém) sabe seu uso (armazenagem,
separação, doca...), seu tipo físico, suas medidas e capacidades e o que aceita.

### 2.1 Criar o armazém e medir o galpão

```mermaid
flowchart LR
  A(["warehouse.create:<br/>código, nome, fuso horário"]) --> B["Medir o galpão"]
  B --> C["Zonas: 2.2"]
  C --> D["Corredores: 2.3"]
  D --> E["Porta-paletes: 2.4"]
  E --> F(["Endereços: 2.5"])
```

1. **Comandos → `warehouse.create`**: código, nome e fuso horário
   (`America/Mexico_City` por padrão). O fuso horário importa: as regras
   por horário e os turnos de mão de obra o usam.
2. **Administração → Regras de armazenagem → aba Medidas e ocupação →
   Galpão**: comprimento, largura, pé-direito livre, área útil e resistência do piso
   (`warehouse.dimensions_set`).

O sistema recusa uma área útil maior que comprimento × largura e não deixa baixar
o pé-direito livre para menos que um porta-paletes já cadastrado.

### 2.2 Zonas

**Comandos → `zone.create`** com `kind`:

| kind | Para quê |
|---|---|
| `storage` | Armazenagem (pulmão) |
| `pick` | Separação |
| `bulk` | Piso ou granel |
| `dock` | Docas |
| `staging` | Preparação e expedição |
| `returns` | Devoluções |
| `quarantine` | Quarentena |
| `cold` | Câmaras frias |
| `controlled` | Gaiola ou área restrita |

Todo armazém precisa de pelo menos doca de recebimento, preparação, expedição e
devoluções. Exemplo da demo de nichos (cada cenário a cria):

```json
{ "warehouseCode": "FAR", "code": "AND", "name": "Andenes", "kind": "dock" }
```

### 2.3 Corredores

**Regras de armazenagem → Medidas e ocupação → Corredores** (`aisle.set`):
largura livre, comprimento, o maior equipamento que circula e se é de mão única.

Equipamentos: `manual`, `pallet_jack` (paleteira), `walkie_stacker` (empilhadeira patolada),
`counterbalance` (empilhadeira contrabalançada), `reach_truck` (retrátil),
`order_picker`, `vna_turret` (corredor muito estreito), `other`.

O sistema **avisa** (não bloqueia) se o corredor for mais estreito que a
referência típica do equipamento (contrabalançada 3,5 m, retrátil 2,7 m, VNA 1,6 m,
patolada 2,4 m, paleteira 1,8 m, a pé 0,9 m): o dado que vale é a ficha do
equipamento. Regra geral de projeto: corredor de mão única pelo menos 600 mm mais largo
que o veículo ou a carga maior (Mecalux, NTP 852).

### 2.4 Porta-paletes

```mermaid
flowchart LR
  A(["Porta-paletes com níveis,<br/>alturas e cargas"]) --> B{"Cabe no galpão e os<br/>níveis estão em ordem?"}
  B -->|não| C["É recusado com o motivo"]
  B -->|sim| D(["Porta-paletes criado"])
  D -.->|ao mover estoque| E["É recusado o que passar da carga<br/>do nível ou do vão"]
```

**Regras de armazenagem → Medidas e ocupação → Porta-paletes** (`rack.create`):

1. Zona, corredor e código do vão.
2. Tipo: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`,
   `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block`.
3. Altura, frente e profundidade em cm; níveis; posições por nível; kg por nível e
   por vão; alturas de cada nível (opcional) e folga (15 cm por padrão).
   Da placa de carga do fabricante também: kg de cada nível (`levelLoadsKg`), kg
   por quadro (coluna), marca e número de série (podem ser informados depois com
   `rack.set_load_data`, seção 2.11).
4. Com "gerar endereços" ativado, cria `pasillo-bahía-nivel-posición` (corredor-vão-nível-posição)
   com altura útil, medidas, altura a partir do piso e peso máximo; o nível do
   piso fica como tipo `floor`.

Exemplo real: porta-paletes seletivo com longarina de 108" para dois paletes de 48" de
frente e quadro de 42" de profundidade (conjunto de 108 × 42 × 96 in que a Uline vende),
com 3" a 6" de folga entre paletes (guia da Interlake Mecalux).

É recusado um porta-paletes mais alto que o galpão ou com níveis fora de ordem; ao mover
estoque, é recusado o que passaria da carga do nível, do vão ou do
quadro, com o peso que ficaria. Um porta-paletes sem dados de placa gera um aviso em
cada movimentação até que eles sejam informados. As demais normas de segurança (que
caiba, pesados embaixo, empilhamento, equipamento) estão na seção 2.11.

### 2.5 Endereços por intervalos (máscara e serpentina)

```mermaid
flowchart TD
  A(["Endereços → Gerar por intervalos"]) --> B["Zona, uso e tipo físico"]
  B --> C["Corredores, porta-paletes, níveis, posições"]
  C --> D["Máscara do código e percurso:<br/>mesma direção ou serpentina"]
  D --> E["Atributos comuns"]
  E --> F["Prévia: códigos e sequência"]
  F --> G{"Está tudo certo?"}
  G -->|não| C
  G -->|sim| H["Gerar"]
  H --> I{"Alguns já existem?"}
  I -->|sim| J["São ignorados"]
  I -->|não| K(["Endereços criados"])
  J --> K
  H -.->|mais de 20.000| X["É recusado: divida"]
```

![Gerar por intervalos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/tableta/ubicaciones.png?raw=true)

Para cadastrar centenas de endereços de uma vez:

1. **Administração → Endereços → aba Gerar por intervalos**.
2. Escolha zona, uso (`storage`, `pick`, `receiving`, `staging`, `shipping`,
   `returns`, `quarantine`, `virtual`) e tipo físico (`pallet_single`,
   `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`,
   `quarantine`, `returns`, `virtual`).
3. Escreva os corredores (`A, B, C`) e quantos porta-paletes, níveis e posições.
4. **Máscara** do código. Marcadores: `{aisle}`, `{bay}`, `{level}`, `{position}`;
   `:2` preenche com zeros até 2 dígitos e `:L` usa letras (1 = A, 2 = B).
   Sem máscara, monta-se `{aisle}-{bay:2}-{level:2}-{position:2}` →
   `A-01-01-01`. Exemplo com níveis em letra: `{aisle}{bay:3}{level:L}{position}`
   → `A001A1`.
5. **Percurso**: `same_direction` (todos os corredores no mesmo sentido) ou `serpentine`
   (um corredor na ida e o seguinte na volta). Define a sequência de
   separação e de endereçamento.
6. Os atributos que você puser (medidas, capacidade, temperatura, controlado, apto
   para perigosos, misturas) se aplicam a todos.
7. **Prévia** (`view.location_generate_preview`) mostra os códigos e
   a sequência antes de criar qualquer coisa. Depois, **Gerar**.

Os que já existem são ignorados; o limite é de 20.000 por operação. Exemplo do
cenário de moda (posições de separação de um SKU em serpentina):

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 3, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

### 2.6 Atributos, medidas e capacidades de um endereço

Em **Endereços → Hierarquia**, abra um endereço e mude os dados dele
(`location.update`; vários de uma vez por lista, zona ou corredor com
`location.update_many`):

| Atributo | Para quê |
|---|---|
| `heightCm`, `widthCm`, `depthCm`, `maxVolumeM3`, `maxWeightKg` | Capacidade física; o núcleo recusa o que não cabe |
| `maxUnits`, `capacityUom` + `capacityUomQty` | Capacidade em unidades ou em caixas ("8 pneus", "4 caixas") |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `controlled` | Gaiola: só guarda itens controlados |
| `hazmatApproved` | Apto para perigosos |
| `allowMixedItems`, `allowMixedLots`, `allowMixedOwners`, `allowMixedExpiry` | O que pode ser misturado |
| `floorHeightCm` | Altura a partir do piso: usada pela zona de ouro e pelas normas de pesados e de peso por altura (se faltar, vale a do nível no porta-paletes) |
| `kind` | Tipo físico: em `pallet_single` e `pallet_double` o que entra vai sobre palete (seção 2.11) |
| `pickSequence`, `putawaySequence` | Ordem de percurso |

Mensagem típica do núcleo: "O endereço X não tem capacidade: ocupa 40 de 50."

### 2.7 Compartimentos (subdividir um endereço)

```mermaid
flowchart LR
  A(["Endereço"]) --> B["Dividir em compartimentos"]
  B --> C(["Cada compartimento conta à parte"])
  C --> D["Unir compartimentos"]
  D --> E{"Estão vazios?"}
  E -->|não| X["É recusado: esvazie antes"]
  E -->|sim| A
  C -.->|dividir de novo sem unir| Y["É recusado"]
```

Uma prateleira com lado seco e lado úmido, uma posição de piso com dois lugares ou
uma gaiola com bandejas:

1. **Regras de armazenagem → aba Compatibilidade → Dividir um endereço em
   compartimentos** (`location.subdivide`).
2. Escreva o endereço (deve estar vazio) e os compartimentos: sufixo,
   medidas, peso ou unidades máximas, e quais grupos aceita ou recusa. Forma
   curta na tela: `S:SECO, H:HUMEDO`.
3. São criados `R-01-S` e `R-01-H`, que herdam zona, nível, temperatura e
   sinalizadores. O endereço-mãe deixa de receber estoque ("O endereço R-01
   está dividido em compartimentos: guarde em R-01-H, R-01-S").

Para desfazer: `location.merge_compartments` (os compartimentos devem estar
vazios). Não se divide um compartimento nem se divide de novo sem unir antes.

### 2.8 Endereços fixos e ressuprimento

```mermaid
flowchart LR
  A(["location.slot_set:<br/>item, mínimo e máximo"]) --> B{"Você informou mínimo e máximo?"}
  B -->|sim| C["Também cria a regra de ressuprimento"]
  B -->|não| D["Só dedica o endereço"]
  C --> E(["Ao cair abaixo do mínimo,<br/>tarefa de ressuprimento"])
```

**Endereços → abra o endereço → Endereços fixos** (`location.slot_set`): dedica
o endereço a um item com mínimo e máximo. Se você informar os dois, também cria a
regra de ressuprimento (`replenish.rule_set`, que aceita ainda a quantidade por caixa).
`location.slot_clear` a remove.

### 2.9 Bloqueios

```mermaid
flowchart LR
  A(["location.lock:<br/>direção e motivo"]) --> B{"Direção"}
  B -->|inbound| C["Não entra"]
  B -->|outbound| D["Não sai"]
  B -->|both| E["Nem entra nem sai"]
  B -->|frozen| F["Ninguém mexe em nada"]
  C --> G["location.unlock com observação"]
  D --> G
  E --> G
  F --> G
  G --> H(["Livre"])
```

![Bloqueios](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

**Endereços → aba Bloqueios** (`location.lock` / `location.unlock`):

- Direção: `inbound` (não entra), `outbound` (não sai), `both`, `frozen`
  (congelado: ninguém mexe em nada, como em um inventário geral).
- Motivo: `damaged`, `count`, `maintenance`, `quality`, `security`, `other`.
- Liberar pede observação (mínimo de 5 letras); se você indicar o motivo, só libera os
  desse motivo.

### 2.10 Tipos de endereço

`location_type.create` (por exemplo, "Porta-paletes seletivo", "Piso", "Câmara"). Serve
para fixar configurações por tipo de endereço (nível `location_type` em Configurações).

### 2.11 Normas de segurança por endereço (porta-paletes altos, peso e medidas)

A pergunta: em um armazém com porta-paletes enormes, o que impede que algo muito pesado ou
muito alto fique lá em cima? Resposta curta: toda movimentação (receber direto
no endereço, endereçar, mover, ressuprir, importar, ajustar) passa pelas
mesmas regras de destino, e o endereçamento sugerido usa essas mesmas regras. Há
dois tipos de norma:

- **Limites físicos**: nunca são excedidos e não têm exceção. Peso, volume e
  unidades do endereço; carga por par de longarinas (nível) e por vão ou
  quadro conforme a placa de carga do fabricante; que a unidade caiba na posição; e o
  que a empilhadeira aguenta naquela altura.
- **Normas de política**: pesados embaixo (por altura em cm ou por nível), altura
  máxima de empilhamento e dados faltantes no modo bloquear. Um supervisor pode
  autorizar uma exceção com motivo, por algumas horas e um número de usos; cada
  uso fica na auditoria.

```mermaid
flowchart TD
  A(["Algo vai entrar em um endereço"]) --> B{"Passa na capacidade: peso, volume,<br/>unidades e paletes do endereço?"}
  B -->|não| X["É recusado: limite físico.<br/>A mensagem diz qual endereço serve"]
  B -->|sim| C{"Passa na carga do porta-paletes:<br/>nível, vão e quadro da placa?"}
  C -->|não| X
  C -->|sim| D{"A unidade cabe girando-a<br/>e o equipamento aguenta essa altura?"}
  D -->|não| X
  D -->|sim| E{"Cumpre pesados embaixo<br/>e altura máxima de empilhamento?"}
  E -->|não| F{"Há exceção vigente<br/>autorizada por um supervisor?"}
  F -->|não| Y["É recusado com o endereço sugerido<br/>e como pedir a exceção"]
  F -->|sim| G["A exceção é usada:<br/>um uso a menos e fica na auditoria"]
  E -->|sim| H{"Faltam dados para revisar?<br/>peso, medidas, placa ou nível"}
  G --> H
  H -->|não| OK(["Entra"])
  H -->|sim, modo avisar| W(["Entra com aviso na resposta"])
  H -->|sim, modo bloquear| F
```

O que cada norma revisa, de onde tira o dado e seu valor de fábrica:

| Norma (código) | Tipo | Dado que usa | Configuração e valor de fábrica |
|---|---|---|---|
| Peso do endereço (`capacity_weight`) | físico | `maxWeightKg` do endereço; `rack.create` o calcula como carga do nível dividida pelas posições | Sempre ativa |
| Carga do nível (`rack_level_load`) | físico | Carga por par de longarinas: a desse nível na placa (`levelLoadsKg`) ou a geral (`levelLoadKg`) | Sempre ativa se o porta-paletes tiver o dado |
| Carga do vão ou do quadro (`rack_bay_load`) | físico | A menor entre `bayLoadKg` e `frameLoadKg` | Sempre ativa se o porta-paletes tiver o dado |
| Que caiba (`fit_dimensions`) | físico | Altura livre, largura e profundidade do endereço contra a unidade que entra (unidade, caixa ou palete, com a altura do palete) | `location.fit_check` = sim; `location.fit_clearance_cm` = 0; `location.pallet_base_height_cm` = 15 |
| Peso por altura do equipamento (`unit_weight_height`) | físico | Peso do que se eleva de uma vez (no máximo um palete) contra a placa de capacidade da empilhadeira | `location.max_unit_kg_by_height` = vazia (não revisa) |
| Pesados por altura (`heavy_height`) | política | Unidade de `location.heavy_item_kg` (23 kg) ou mais; base do endereço ou do seu nível no porta-paletes | `location.heavy_max_floor_height_cm` = 0 (sem limite) |
| Pesados por nível (`heavy_level`) | política | Nível do endereço: `01` = 1, `A` = 1 | `location.heavy_max_level` = 0 (sem limite) |
| Altura de empilhamento (`load_height`) | política | Altura da carga com o palete vazio | `location.max_load_height_cm` = 0 (sem limite) |
| Dados faltantes (`safety_data_missing`) | política | Item sem peso ou medidas, porta-paletes sem placa, endereço sem altura nem nível | `location.safety_missing_data` = `warn` (avisa e deixa passar) |

Todas as configurações são multinível (seção 7): organização, armazém, zona, tipo
de endereço e endereço; as de pesados e empilhamento também por classe, família e
item. As do porta-paletes (placa) ficam no próprio porta-paletes.

**Por que esses valores de fábrica.** "Que caiba" vem ativa porque só
revisa quando o endereço e o item têm medidas: se não tiverem, não
recusa nada, só avisa. "Dados faltantes" vem em avisar para que você veja o que
falta sem parar a operação no primeiro dia. As normas de pesados, empilhamento e
equipamento vêm desativadas porque dependem do seu porta-paletes, da sua empilhadeira e do seu jeito de
trabalhar: um nível 3 de estante pode estar a 90 cm e o de um porta-paletes de
paletes, a 4 m. Ativá-las de fábrica recusaria endereçamentos válidos.

**Como ativar uma norma conservadora** (recomendado ao começar):

1. Informe a placa de cada porta-paletes (abaixo). Sem ela, o sistema não sabe quanto
   aguenta e avisa você em cada movimentação.
2. Pesados à mão: `location.heavy_max_level` = 2 ou
   `location.heavy_max_floor_height_cm` = 150 no armazém, com
   `location.heavy_item_kg` = 23 (a constante de carga da equação de
   levantamento do NIOSH). Ajuste o número à altura real dos seus níveis:
   a ideia é que o que se levanta à mão não fique acima dos ombros.
3. Empilhadeira: copie a placa de capacidade residual do equipamento que trabalha na
   zona, por exemplo, para uma retrátil:

   ```json
   { "key": "location.max_unit_kg_by_height", "scopeKind": "zone", "scopeCode": "RACK", "warehouseCode": "CDMX1",
     "value": [ { "upToCm": 450, "maxKg": 1600 }, { "upToCm": 800, "maxKg": 1200 }, { "upToCm": 1050, "maxKg": 900 } ] }
   ```

   Acima da última faixa, vale a última. Deixe margem: o sistema soma o
   peso do produto, não o do palete vazio.
4. Altura de empilhamento: `location.max_load_height_cm` com a do seu palete e do seu
   transporte (por exemplo, 180).
5. Quando tudo tiver dados, passe `location.safety_missing_data` para `block` nas
   zonas de porta-paletes alto.

**A demo as traz ativadas; o de fábrica continua desativado.** Uma instalação
nova começa com as normas de pesados, empilhamento e equipamento desativadas (tabela
acima). A demo (`pnpm db:seed`) as ativa com os valores desta lista,
com `setting.set` e `rack.create`, como faria um administrador:

| O quê | Valor na demo | Onde |
|---|---|---|
| `location.heavy_item_kg` | 23 | organização `DEMO` |
| `location.heavy_max_level` | 2 (nos porta-paletes da demo o nível 2 começa a 150 cm, a outra forma de dizer isso) | organização `DEMO` |
| `location.max_load_height_cm` | 180 | organização `DEMO` |
| `location.max_unit_kg_by_height` | a placa da retrátil do passo 3: 1.600 kg até 450 cm, 1.200 até 800 e 900 até 1.050 | zonas de porta-paletes: `STO` de `REF` e `SECO` de `ALI` |
| Placa de cada porta-paletes (`rack.create`) | vão de 270 x 110 cm e 450 cm de altura, 3 níveis com base a 0, 150 e 300 cm; `levelLoadsKg` 2.000 / 2.000 / 1.500 e `frameLoadKg` 5.500 | os 10 vãos dessas zonas |
| `location.safety_missing_data` | `warn` (o de fábrica) | |

Usa-se o nível e não os 150 cm porque as estantes da demo não têm
altura informada: com a altura, cada movimentação para uma estante avisaria que
falta o dado. Todos os itens da demo trazem peso e medidas da unidade,
e dois são pesados de propósito: `ALI-AZUCAR-50K` (saco de 50 kg) e
`REF-TAMBOR-CAM` (tambor de freio de 45 kg). O estoque inicial os coloca nos
níveis 1 e 2 do porta-paletes, porque a carga inicial também passa pelas normas.
Os cenários por nicho (`pnpm seed:nicho`) ativam as mesmas três normas
por armazém, sem placa de empilhadeira porque as estantes deles não têm altura;
ali, para um item cuja ficha pública não dá o peso, a movimentação para um nível
alto deixa o aviso de dados faltantes. Os cenários de escala
(`pnpm seed:escala`) ficam como de fábrica: são a régua com que se mede
o desempenho.

É assim que fica. O operador tenta subir um saco para o nível 3 e o coletor o
recusa com o endereço que serve, embaixo, que é o mesmo que o
endereçamento sugerido daria:

![Coletor: o saco de 50 kg não entra no nível 3 e sugere um de baixo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/normas-seguridad-rechazo.png?raw=true)

O texto completo da recusa é: "ALI-AZUCAR-50K é pesado (50 kg por unidade)
e S-01-03-01 é nível 3; os pesados vão do nível 2 para baixo. Sugestão:
S-04-01-01 aceita. Se for mesmo necessário, um supervisor pode
autorizar uma exceção com motivo (safety_exception.grant)." O endereço
sugerido depende de onde o saco estiver naquele dia; é sempre do nível 2 para
baixo.

A mesma revisão, sem mover nada, em Regras › Segurança por endereço ›
"Cabe aqui?":

![Regras: Segurança por endereço, cabe aqui?](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-seguridad-ubicacion.png?raw=true)

**Placa de carga do fabricante do porta-paletes** (`rack.set_load_data`, também em `rack.create`):

```json
{ "warehouseCode": "CDMX1", "aisleCode": "P", "code": "01",
  "levelLoadsKg": [2000, 2000, 1500, 1200], "bayLoadKg": 6000, "frameLoadKg": 5500,
  "manufacturer": "Marca del rack", "plateReference": "Folio de la placa" }
```

`levelLoadsKg` vai de baixo para cima; se faltar um nível, usa-se
`levelLoadKg`. Um quadro carrega metade de cada vão que toca; por isso o
vão nunca passa do que um quadro aguenta, e assim nenhum quadro é excedido. Os
endereços do porta-paletes sem peso máximo recebem a carga do seu nível dividida pelas suas
posições. A mudança fica na auditoria com o valor anterior.

**Que a unidade caiba.** Entra a maior unidade completa que cabe na
quantidade: mover um palete de 400 unidades revisa o palete; 40 unidades com caixa
de 20 revisam a caixa; 5 unidades, a unidade. Em uma posição de palete, o que não
é palete vai sobre um (soma-se a altura dele e, com o padrão TI × HI, as camadas que
as caixas ocupam). Sempre se gira sobre a base; só se deita se o
item permitir (`item.this_side_up` para a unidade, "este lado para cima" para
a caixa; um palete nunca se deita). Se uma medida estiver errada, a mensagem pede
corrigir o cadastro: não há exceção para algo que fisicamente não entra.

**Exceções** (supervisão; permissão `safety_exception.*`):

```json
{ "warehouseCode": "CDMX1", "locationCode": "P-01-03-02", "rule": "heavy_level", "sku": "MANCUERNA-25",
  "reason": "Se sube con montacargas y canastilla certificada", "hours": 8, "maxUses": 1 }
```

- `rule` só aceita `heavy_height`, `heavy_level`, `load_height` e
  `safety_data_missing`. Pedir uma para um limite físico responde "é um limite
  físico: nunca é excedido e não tem exceção".
- Sem `sku`, vale para qualquer item nesse endereço.
- O motivo é obrigatório (10 letras ou mais); vence após as horas indicadas (8
  por padrão, 72 no máximo) ou ao esgotar os usos.
- `view.safety_exceptions` mostra quem a deu, por quê, quantas vezes foi usada
  e se continua vigente; `safety_exception.revoke` a retira com motivo.
- O endereçamento sugerido nunca usa exceções: só sugere o que passa sem elas.

**"Por que não entra aqui?"** `view.location_safety` revisa, sem mover nada, uma
quantidade de um item contra um endereço: que unidade entra e suas medidas,
a altura e o nível do endereço, a regra que a recusa, se admite
exceção e os avisos de dados faltantes.

As contagens e as correções de erros registram o que já está ali: estas
normas não as barram, só deixam o aviso para que se reendereçe.

---

## 3. Itens

### 3.1 Classe, família e grupo: qual é qual

No galpão ninguém diz "este SKU não vai com aquele"; diz-se "o úmido não vai com o
seco". Por isso um item é classificado de três formas:

| | O que é | Exemplo | Comando |
|---|---|---|---|
| **Classe** | Como a operação o vê; hierarquia livre. Define comportamentos (FEFO, quarentena, temperatura). | Medicamentos > Cadeia fria | `item_class.create` (com `parentCode`) |
| **Família** | Como compras e vendas o veem: departamento > família > subfamília. | Mercearia > Grãos > Arroz | `item_family.create`, `item.family_assign` |
| **Grupo de armazenagem** | Etiqueta de cuidado ou risco; um item pode ter vários. As regras de segregação são escritas entre grupos. | Seco, Úmido, Químico, Alérgeno: amendoim | `storage_group.create`, `storage_group.assign` |

Um item herda as configurações da sua classe e da sua família, e os grupos da sua
classe e da sua família. É possível **remover** um grupo herdado
(`storage_group.assign` com `mode: "exclude"`): o tomate está em Mercearia,
que é "Seco", mas o tomate é "Úmido".

![Regras de armazenagem: famílias](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

**Passo a passo (tela Regras de armazenagem):**
1. Aba **Famílias** → **Nova**: nível (departamento, família ou
   subfamília), código, nome e pai do nível imediatamente superior. Uma
   subfamília pendurada em um departamento é recusada.
2. **Atribuir itens**: lista de SKU e a família.
3. Aba **Grupos** → **Novo grupo**: código, nome, categoria
   (`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`,
   `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`,
   `other`) e zonas preferidas de endereçamento.
4. **Atribuir ou remover um grupo** de um item, classe ou família.
5. Aba **Por item**: escreva um SKU e a tela diz quais grupos
   ele tem, de onde os herda e suas preferências de endereçamento ("Por que este
   item vai onde vai?").

### 3.2 Cadastro de um item

```mermaid
flowchart TD
  A(["item.create ou Migração, passo 40"]) --> B["SKU, descrição, depositante e classe"]
  B --> C["Unidade base, controles:<br/>lote, validade, série"]
  C --> D["Medidas, peso, temperatura,<br/>perigoso, controlado"]
  D --> E["Embalagens e códigos de barras"]
  E --> F["Simular"]
  F --> G{"Válido?"}
  G -->|validade sem lote, peso variável<br/>sem peso nominal, campo obrigatório<br/>que falta| H["É recusado com o motivo"]
  H --> B
  G -->|sim| I(["Executar: item criado"])
```

**Comandos → `item.create`** (ou por arquivo em Migração, passo 40):

| Campo | Para quê |
|---|---|
| `sku`, `description` | Identidade |
| `ownerCode` | Depositante (em um 3PL, o cliente); sem ele, o depositante padrão |
| `itemClassCode` | Classe |
| `baseUom` | Unidade em que se conta (`PZA`, `KG`...) |
| `lotControlled`, `expiryControlled`, `serialControlled` | Controles; validade exige lote |
| `weightKg`, `lengthCm`, `widthCm`, `heightCm` | Medidas da unidade base |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `hazardClass` | Classe ONU ("3", "5.1", "8") |
| `controlled` | Controlado (psicotrópicos, alto valor em gaiola) |
| `catchWeight` | Peso variável (precisa de `weightKg` nominal) |
| `barcodes` | Códigos da unidade; por arquivo, separados com `\|` |
| `uoms` | Embalagens (seção 3.3) |
| `attributes` | Dados livres (`{"talla": "27", "temporada": "Permanente"}`) |
| `customFields` | Campos personalizados validados (seção 10) |

Mudanças depois: `item.update`. Arquivar (sem estoque): `item.archive`.

### 3.3 Embalagens: unidade, inner, caixa e palete com TI × HI

```mermaid
flowchart LR
  A(["Unidade"]) --> B["Inner: N unidades"]
  B --> C["Caixa: N inners"]
  C --> D["Palete: TI caixas por camada<br/>× HI camadas"]
  D --> E{"TI × HI, altura e peso<br/>batem com o palete?"}
  E -->|não| F["É recusado ou avisa ao montar"]
  E -->|sim| G(["Pronto para receber e montar"])
```

**Comandos → `item.uom_set`** (ou no cadastro, em `uoms`). Cada nível leva
fator (unidades que contém), medidas, peso bruto e seu próprio código de barras
(o GTIN-14 da caixa não é o EAN da unidade).

- **Caixa**: `stackLimit` (quantas caixas aguenta em cima; 0 = não empilhar) e
  `thisSideUp` ("este lado para cima").
- **Palete**: `ti` (caixas por camada) e `hi` (camadas). O sistema exige que
  TI × HI × unidades por caixa = fator do palete e, se não bater, mostra a
  conta: "10 caixas por camada × 4 camadas × 8 unidades = 320, não 328".
- Os fatores crescem e cada nível é múltiplo exato do anterior.

Exemplo real (Van Camp's Pork and Beans 8 oz, ficha do fabricante em
`docs/procesos/contenedores.md`): caixa de 24 latas de 40,96 × 27,78 × 7,94 cm e
6,739 kg; palete de 9 × 15 caixas = 3.240 latas.

```json
{ "sku": "VC-PB-8", "uom": "CJA", "factor": 24, "level": "case",
  "lengthCm": 40.96, "widthCm": 27.78, "heightCm": 7.94, "weightKg": 6.739 }
{ "sku": "VC-PB-8", "uom": "TAR", "factor": 3240, "level": "pallet", "ti": 9, "hi": 15 }
```

Escanear o código da caixa converte para unidades no recebimento, na separação,
na contagem, nos ajustes e nas mudanças de status e de depositante. A visão
`view.item_packaging` mostra a hierarquia; **Contêineres → Montar palete:
padrão TI × HI** calcula o padrão contra a altura e o peso máximos.

### 3.4 Códigos de barras

`item.barcode_add`: adiciona um código ligado a uma unidade (unidade, caixa, palete).
Um mesmo código não pode pertencer a dois itens. Se o operador não conseguir
ler, a configuração `inbound.allow_keyed_entry` decide se ele pode digitá-lo (sim por
padrão; desative-a por classe para controlados).

### 3.5 Lote, série e validade

- **Lote**: é informado ao receber; as configurações de giro decidem qual sai.
- **Validade**: exige lote. Validade mínima para receber
  (`inbound.min_shelf_life_days`) e para separar
  (`outbound.min_remaining_shelf_life_days`), e o que fazer se chegar curta
  (`inbound.short_shelf_life_action`).
- **Série**: uma unidade por número de série; o núcleo recusa séries duplicadas ou
  faltantes. Nas devoluções, `returns.unknown_serial_action` decide o que
  fazer com uma série que não saiu deste armazém.
- Corrigir uma validade informada errada: `inventory.lot_update` (o
  antes e o depois ficam na auditoria).

### 3.6 Peso variável

Frango, queijo ou carne por quilo: `catchWeight: true` com seu peso nominal. Ao
separar, informa-se o peso real (`item.catch_weight_capture`: `required` por
padrão) e ele é comparado com a tolerância `item.catch_weight_tolerance_pct`
(10%). Outra opção, a do cenário de cadeia fria: unidade base `KG` e
quantidades com decimais.

### 3.7 Perigosos

1. Ponha a classe ONU no item (`hazardClass`).
2. Marque os endereços aptos (`hazmatApproved`).
3. Ative `location.hazmat_requires_approved_location` (desativada por
   padrão) no armazém, zona, classe ou item.
4. Declare as incompatibilidades entre classes com
   `hazard.incompatibility_set` (`separation`: `location` ou `zone`). Ao
   salvá-la, avisa o que já está junto e a viola.

Mensagem do núcleo (cenário de autopeças): "REF-LTH-24F-710 é material
perigoso (classe 8) e o endereço A-01-01-01 não está marcado como apto".

### 3.8 Temperatura

Item e endereço têm classe de temperatura; com
`location.enforce_temperature_class` (ativada) um congelado não entra em um
endereço refrigerado. Ao receber: `inbound.require_temperature`,
`inbound.temperature_range_c` (`{"min": 2, "max": 8}`) e
`inbound.temperature_out_of_range_action` (`reject` ou `quarantine`).

### 3.9 Controlados

Item com `controlled: true` só é guardado em endereços `controlled`
(a quarentena dele também). Combine com as regras próprias de leitura dupla e de
"só um perfil" (seção [9.8](#98-modelos-incluídos)).

### 3.10 Manuseio físico e contêineres

- `item.handling_set`: frágil (vai em cima, nunca embaixo de algo pesado) e
  "envia na própria caixa".
- Catálogo de contêineres (`carton.type_set`): caixas, totes, gaiolas, paletes e
  contêineres com medidas internas, tara, peso máximo, altura máxima
  carregada, quanto pode ultrapassar a borda e de onde saem as medidas
  (`standard`). `nestRank` decide o que vai dentro do quê.
- Paletes reais do catálogo: GMA 48 × 40 in (1219 × 1016 mm), europeu
  1200 × 800 mm (EN 13698-1) e ISO 1200 × 1000 mm (`pnpm seed:productos`).
- Configurações de LPN e palete: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots`,
  `lpn.allow_mixed_owners`, `lpn.label_format` (`free` ou SSCC) com
  `lpn.sscc_company_prefix` e `lpn.sscc_extension_digit`,
  `pallet.max_height_cm`, `pallet.max_weight_kg`, `pallet.limit_check`
  (bloquear ou avisar), `pallet.mix_scope`, `pallet.heavy_bottom`,
  `pallet.layer_fill_pct`, `pack.box_capacity_check`,
  `outbound.carton_fill_pct`.

O LPN (palete ou caixa com etiqueta) pode levar outros LPN dentro: um palete
com suas caixas (sub-LPN), cada uma com seu detalhe por item e lote. Isso se
opera em **Contêineres** e é explicado em `docs/procesos/contenedores.md`.

---

## 4. Depositantes e parceiros

### 4.1 Donos do estoque (3PL e lojistas)

```mermaid
flowchart LR
  A(["owner.create"]) --> B["Usuários com alcance a esse depositante"]
  B --> C(["Cada um vê só o seu:<br/>isolamento no banco"])
  A -.->|trocar de depositante ou arquivá-lo| D["Sempre pede aprovação"]
```

Um **depositante** é o dono do estoque: a própria empresa, cada cliente de
um operador logístico (3PL) ou cada loja de um centro comercial que compartilha
a doca e o depósito.

1. **Comandos → `owner.create`**: código e nome.
2. Cadastre os itens com o `ownerCode` deles. Cada item pertence a um
   só depositante, então o nível "item" das configurações já é
   "item-depositante".
3. Para que uma loja do centro comercial só guarde nas suas gaiolas: configuração
   `inventory.location_owner_codes` no endereço ou na zona, com a lista de
   depositantes permitidos.
4. Os endereços misturam depositantes só se `allowMixedOwners`; os LPN, só
   com `lpn.allow_mixed_owners`.
5. Para passar estoque de um depositante a outro sem movê-lo:
   `inventory.owner_change` (sempre com aprovação).
6. Arquivar um depositante (sem estoque): `owner.archive`, sempre com
   aprovação.

### 4.2 Parceiros: fornecedores, clientes e transportadoras

`partner.create` com `kind` `supplier`, `customer` ou `carrier`. O que cada
cliente exige é configurado à parte:

| Exigência | Comando |
|---|---|
| Giro próprio, dias mínimos de validade e % mínimo de validade restante (por exemplo, 75 = deve chegar com 3/4 da vida útil) | `customer.rotation_set` |
| % de separação a mais que aceita, decisão em caso de falta (`ship_partial`, `backorder`, `cancel_line`) e se aceita substitutos | `order.customer_policy_set` |
| Substitutos permitidos de um item (para todos ou um cliente) | `order.substitute_set` |
| Tipo de palete, altura e peso máximos e se aceita paletes mistos (também por transportadora) | `pallet.rule_set` |

Exemplo real de regra de palete de um fabricante para seus fornecedores: GMA 48 × 40
ou 1200 × 1000, carga de menos de 48 in sem o palete, menos de 1.000 lb (455
kg), sem ultrapassar a borda e o pesado embaixo. Carrega-se assim:

```json
{ "partnerKind": "customer", "partnerCode": "CLI-48IN", "palletTypeCode": "GMA-48X40",
  "maxHeightCm": 135.9, "maxWeightKg": 455, "allowMixedItems": true }
```

---

## 5. Usuários, perfis e permissões

![Perfis e permissões](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/roles.png?raw=true)

### 5.1 Perfis

```mermaid
flowchart TD
  A(["Perfis e permissões"]) --> B{"Novo ou cópia?"}
  B -->|Novo perfil| C["Marcar permissões por processo"]
  B -->|Copiar como…| C
  C --> D["Salvar perfil"]
  D --> E{"Proteções?"}
  E -->|mexe no perfil admin ou usa * sem ser admin| X1["É recusado"]
  E -->|deixaria sem administrador ativo| X2["É recusado"]
  E -->|ok| F(["Perfil salvo"])
  F -.->|arquivar com usuários| X3["É recusado: tire os usuários dele"]
```

Perfis base: `admin` (tudo), `supervisor`, `operator`, `yard` (portaria e
manobrista), `auditor` (vê tudo, não muda nada) e `integration` (sistemas
externos).

**Administração → Perfis e permissões:**
1. **Novo perfil** ou **Copiar como…** a partir de um existente ("Supervisão
   turno da noite" a partir de "Supervisão").
2. Marque permissões agrupadas por processo (entradas, estoque, saídas, pátio,
   devoluções...). "Todo o processo" salva o curinga (`pick.*`) e inclui
   o que for adicionado depois.
3. **Salvar perfil** (`role.upsert`). A tela lista quem tem cada perfil.

Proteções: não é possível deixar a organização sem um administrador ativo,
não se arquiva um perfil com usuários (`role.archive`) e só um administrador
mexe no perfil `admin` ou cria perfis com `*`. O catálogo de permissões sai de
`view.permission_catalog`.

### 5.2 Usuários

```mermaid
flowchart LR
  A(["user.create: usuário, nome,<br/>senha temporária, perfis"]) --> B["Alcance: 5.3"]
  B --> C["Primeiro acesso: troca a senha"]
  C --> D{"O perfil dele exige segundo fator?"}
  D -->|sim| E["Ativa em Minha conta"]
  D -->|não| F(["Opera"])
  E --> F
  F -.->|esqueceu a senha| G["user.reset_password"]
  F -.->|congelado por segurança| H["user.unfreeze"]
  F -.->|vai embora| I["user.archive"]
```

`user.create`: usuário (minúsculas, número, ponto, hífen, arroba), nome,
senha de pelo menos 10 caracteres, perfis e alcance. Por padrão a
senha é temporária e pede-se que seja trocada ao entrar. Outros comandos:
`user.set_roles`, `user.reset_password`, `user.archive`, `user.unfreeze`.

### 5.3 Alcance por armazém e por depositante

```mermaid
flowchart LR
  A(["user.set_scope"]) --> B{"Todos os armazéns?"}
  B -->|não| C["Lista de armazéns"]
  B -->|sim| D
  C --> D{"Todos os depositantes?"}
  D -->|não| E["Lista de depositantes"]
  D -->|sim| F
  E --> F(["Só vê e opera o que está no seu alcance:<br/>estoque, pedidos, relatórios, cobrança"])
```

No cadastro ou com `user.set_scope`:
- `warehouseCodes` + `allWarehouses`: quais armazéns vê e opera.
- `ownerCodes` + `allOwners`: quais depositantes (clientes 3PL) vê e opera.

Um usuário com alcance limitado não vê estoque, pedidos, relatórios nem cobrança
de outros depositantes, e só cria regras próprias do seu armazém ou depositante.

```json
{ "username": "ana.cliente1", "warehouseCodes": ["3PL"], "ownerCodes": ["CLIENTE1"], "allOwners": false }
```

### 5.4 Segundo fator (MFA)

```mermaid
flowchart TD
  A(["Entrar"]) --> B{"Perfil em security.mfa_required_roles?"}
  B -->|sim e sem MFA| C["Minha conta: ativá-lo antes de continuar"]
  B -->|não| D(["Opera"])
  C --> D
  A -.->|5 tentativas sem sucesso| E["Bloqueado por 15 minutos<br/>e alerta em Segurança"]
  D -.->|trocar o segundo fator| F["Pede o código atual"]
  D -.->|aprovar algo destrutivo| G{"Entrou com MFA?"}
  G -->|não| H["Não pode aprovar"]
  G -->|sim| I(["Aprova"])
```

- Obrigatório para os perfis em `security.mfa_required_roles` (por padrão
  `["admin", "*"]`; `"*"` é qualquer perfil com todas as permissões, mesmo que
  você o tenha chamado de outro jeito). Recomendado: adicione `supervisor`.
- Para trocar um segundo fator que já funciona é preciso digitar o código
  atual: uma sessão roubada não consegue substituí-lo.
- Cada pessoa o ativa em **Minha conta** (`me.mfa_begin` e `me.mfa_confirm`).
  Um código não é aceito duas vezes.
- Cinco tentativas sem sucesso bloqueiam o usuário por 15 minutos e geram alerta.

### 5.4.1 Alertas de atividade anormal

```mermaid
flowchart LR
  A(["A cada minuto"]) --> B["Conta os últimos 15 min:<br/>ajustes, arquivamentos, permissões,<br/>exportações, acessos sem sucesso"]
  B --> C{"Passa do limite?"}
  C -->|não| A
  C -->|sim| D["Alerta em Segurança e<br/>evento security.anomaly"]
  D --> E["Webhook para e-mail ou chat<br/>fora do servidor"]
  D --> F(["Revisar e resolver com observação"])
```

A cada minuto o sistema conta, nos últimos 15 minutos, quantos ajustes,
arquivamentos, mudanças de permissões, exportações de relatórios e tentativas de
acesso sem sucesso houve na organização. Se algum passar do seu limite, aparece
um alerta em **Segurança** que diz quantos foram e quem fez mais, e sai
o evento `security.anomaly` para os webhooks inscritos (convém mandá-lo para
um e-mail ou chat fora do servidor). Ajuste os limites à sua operação: um
fechamento de inventário anual faz muitos ajustes legítimos; aumente-o nesse dia ou
resolva o alerta com uma observação. A consulta `view.security_activity` mostra
as contagens atuais contra seus limites.

**Duração da sessão.** `security.session_hours` (1 a 24 horas, por
padrão 12) define quanto dura uma sessão desde que se entra ou se prorroga, e
`security.session_warning_minutes` (por padrão 5) quantos minutos antes
aparece o aviso com "Continuar conectado". Cada pessoa pode pedir mais aviso em
Minha conta → Acessibilidade. Nenhuma sessão passa de 7 dias, mesmo que seja prorrogada.
Detalhes no [manual de acessibilidade](../accesibilidad.md).

### 5.5 Chaves de API

```mermaid
flowchart LR
  A(["apikey.create: permissões mínimas,<br/>armazém e vencimento"]) --> B["É mostrada uma única vez"]
  B --> C(["O sistema externo a usa"])
  C -.->|troca programada| D["apikey.rotate: a anterior<br/>continua por algumas horas"]
  D --> C
  C -.->|vazou| E(["apikey.revoke: é cortada na hora"])
```

Para sistemas externos: `apikey.create` com permissões mínimas (não aceita `*`
para quem não é admin), armazém opcional e vencimento (365 dias por
padrão). A chave é mostrada **uma única vez**. `apikey.rotate` cria uma nova
e deixa a anterior viva por algumas horas; `apikey.revoke` a corta imediatamente.

### 5.6 Visões de tabela por perfil

```mermaid
flowchart LR
  A(["Organizar a tabela"]) --> B["Salvar como… → Para: todo o perfil"]
  B --> C{"Você tem view_pref.role_default?"}
  C -->|não| X["É recusado: peça a permissão"]
  C -->|sim| D["Marcar: abrir por padrão<br/>para o perfil"]
  D --> E(["Abre para todo o perfil;<br/>cada pessoa pode ter a sua"])
```

Cada pessoa pode salvar visões das tabelas do app (colunas visíveis e
sua ordem, filtros, busca e ordenação; veja o manual do usuário, seção 4.1).
A administração pode, além disso, preparar visões **para um perfil** e marcar uma como
a que abre ao entrar:

1. Abra a tabela (por exemplo, **Pedidos**) e organize-a: **Colunas**,
   **Filtros**, clique no título para ordenar.
2. **Salvar como…** → nome → **Para: Todo o perfil …** → marque *Abrir por padrão
   para o perfil* → **Salvar visão**.
3. Todas as pessoas com esse perfil a veem em **Visão → Do perfil** e ela abre
   para elas ao entrar. Cada pessoa pode substituí-la **para si** (salvando uma
   própria como inicial); a do perfil não muda.

Ordem ao entrar em uma tabela: a inicial da pessoa → a inicial de algum dos
seus perfis (o primeiro por código) → a tabela no formato padrão.

| Comando / consulta | Para quê | Permissão |
|---|---|---|
| `view_pref.save` | Salva ou muda uma visão. Com `roleCode` é do perfil; com `isDefault` é a inicial. | `me.view_pref` (todos os perfis com `me.*`); para `roleCode`, também `view_pref.role_default` |
| `view_pref.archive` | Arquiva uma visão (não é apagada). As do perfil só são arquivadas por quem tem `view_pref.role_default`. | `me.view_pref` |
| `view.view_prefs` | As visões da pessoa e dos seus perfis, e qual abre em cada tabela. | `me.view` |

A permissão `view_pref.role_default` é do `admin` (por `*`). Para que uma
supervisão prepare visões da sua equipe, adicione-a ao perfil dela em **Perfis e
permissões**. Cada salvamento e arquivamento fica na auditoria; cada tabela admite
até 30 visões por pessoa ou perfil.

```json
{ "viewKey": "pedidos", "name": "Urgentes del día", "roleCode": "supervisor", "isDefault": true,
  "config": { "order": ["order_number", "status", "lines"], "hidden": ["created_at"],
              "filters": { "status": "released" }, "search": "", "sort": { "col": "priority", "dir": 1 } } }
```

### 5.7 Idioma da plataforma e de cada pessoa

```mermaid
flowchart TD
  A(["Em que idioma a tela aparece?"]) --> B{"A pessoa tem idioma<br/>na conta dela?"}
  B -->|sim| Z(["Esse vale"])
  B -->|não| C{"A organização tem a<br/>configuração ui.language?"}
  C -->|sim| Z
  C -->|não| D{"A instalação<br/>define um idioma?"}
  D -->|sim| Z
  D -->|não| E(["Espanhol do México"])
  B -.->|bloqueado pela administração| X["A pessoa não pode mudá-lo"]
```

O aplicativo funciona em seis línguas, com nove opções: `es-MX` (espanhol do
México), `es-419` (espanhol da América Latina), `en`, `en-GB`, `zh-CN`, `ja`,
`pt-BR`, `pt-PT` e `de`. Vale o idioma mais específico, nesta ordem:

1. **O da pessoa.** Ela o escolhe na tela de entrada, no seletor no fim do menu ou
   em **Minha conta → Idioma**; no coletor por SSH, com F7 (ou Ctrl-G). Ele fica
   guardado na conta dela e a acompanha em qualquer aparelho: outro navegador, outro
   celular ou um coletor compartilhado, que ao entrar assume o idioma de quem entrou
   e não herda o da pessoa anterior. O que ela escolheu na tela de entrada antes de
   entrar é guardado na conta dela ao entrar.
2. **O da plataforma**, que a administração define para quem ainda não escolheu um
   idioma.
3. **O da instalação**: `VITE_IDIOMA` ao gerar o build da web, `TERMINAL_IDIOMA`
   nos coletores por SSH e `IDIOMA_POR_DEFECTO` no servidor.
4. **Espanhol do México**, se não houver nenhum dos anteriores.

Antes de entrar ainda não há conta: vale o que foi escolhido naquele aparelho e,
depois, o idioma da instalação. O aplicativo não tenta adivinhar o idioma pelo
navegador.

**Idioma da plataforma.** Em **Administração → Configurações**, o bloco **Idioma**
fica no alto da página. Escolha o idioma padrão: ele é guardado como a configuração
`ui.language` no nível da organização (é a mesma que você pode definir com
`setting.set`). Para voltar ao idioma da instalação, remova-a com `setting.clear`.
Você precisa da permissão `setting.set`. Só vale para quem não escolheu um idioma.

**Idioma de uma pessoa.** No mesmo bloco, em **Idioma de uma pessoa**:

1. Escolha a pessoa e o idioma. **Seguir o da plataforma** remove o idioma que ela
   tiver.
2. Se não quiser que ela o mude, marque **Não deixar que mude**. A pessoa verá o
   seletor de idioma desativado, com o aviso de que a administração definiu o idioma
   dela, e o coletor a avisará quando ela pressionar F7.
3. Salve. Sem bloqueio, a pessoa pode mudar o idioma depois.

O mesmo por comando, com `user.set_language` (`null` em `idioma` = seguir o da
plataforma):

```json
{ "username": "ana.cliente1", "idioma": "en", "bloquear": true }
```

| Comando | Para quê | Permissão |
|---|---|---|
| `me.set_language` | A pessoa guarda o idioma na conta dela. É recusado se a administração o bloqueou. | `me.set_language` (incluída em `me.*`) |
| `user.set_language` | Define o idioma de uma pessoa e, se você quiser, o bloqueia. | `user.set_language`: o perfil de fábrica `admin` tem; `supervisor` não |
| `setting.set` e `setting.clear` com `ui.language` | Define ou remove o idioma padrão da plataforma. | `setting.set` |

Para que a supervisão defina o idioma da equipe, adicione `user.set_language` ao
perfil dela em **Perfis e permissões**. Cada mudança de idioma fica na auditoria. O
que é guardado (auditoria, eventos) continua em espanhol, e o texto fixo das
etiquetas ZPL sai no idioma da instalação, não no da pessoa.

---

## 6. Aprovações e quatro olhos

```mermaid
flowchart TD
  A(["Comando que pede aprovação"]) --> B["Solicitação em Aprovações;<br/>ainda não é executado"]
  B --> C{"Quem decide?"}
  C -->|quem pediu| X1["Não é permitido"]
  C -->|outra pessoa com permissão| D{"É destrutivo ou de nível 2?"}
  D -->|sim, sem MFA ou sem<br/>approval.high_value| X2["Não pode aprovar"]
  D -->|não, ou cumpre| E{"Decisão"}
  E -->|Aprovar| F(["É executado exatamente como foi pedido"])
  E -->|Rejeitar com motivo| G(["Nada acontece; fica na auditoria"])
```

![Aprovações](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true)

As ações grandes ou sensíveis não são executadas ao serem pedidas: criam uma
solicitação em **Operação → Aprovações**. Quando outra pessoa a aprova
(`approval.decide`), o comando é executado nesse momento, exatamente como foi pedido.
**Ninguém aprova o próprio pedido.**

| O que pede aprovação | Quando | Configura-se com |
|---|---|---|
| Ajuste de estoque | Acima do limite em unidades ou valor | `inventory.adjust_approval_threshold_units` (50), `..._value` (10.000) |
| Ajuste grande (nível 2) | Acima do segundo limite: aprova alguém com `approval.high_value` | `inventory.high_approval_threshold_units` (500), `..._value` (100.000) |
| Correção de um erro de digitação | Fora da janela | `inventory.correction_window_hours` (12) |
| Diferenças de contagem | Por quantidade ou valor | mesmos limites |
| Arquivar muitos registros | A partir de N de uma vez | `security.bulk_archive_threshold` (20) |
| Troca de depositante, destruição, arquivar depositante | Sempre | — |
| Carga de estoque inicial e reversão de uma migração | Sempre | — |
| Fechamento parcial ou reabertura de uma carga; cancelar uma carga com algo carregado | Sempre | — |
| Ativar uma regra própria que bloqueia, pede aprovação ou pede um dado | Por padrão | `rules.activation_requires_approval` |
| Regra própria com ação "pedir aprovação" | Quando a regra é cumprida | a regra |
| Motivo de ajuste marcado como "requer aprovação" | Sempre que esse motivo for usado | `inventory.reason_set` |

Outras regras de quatro olhos que não passam por Aprovações mas exigem outra
pessoa: liberar um bloqueio ou um lote (`inventory.release_requires_other_person`),
liberar da quarentena por qualidade, voltar para disponível o que alguém
bloqueou, e a recontagem (`count.recount_by_other_person`).

---

## 7. Configurações multinível

```mermaid
flowchart TD
  A(["Que valor esta configuração usa?"]) --> B{"Item neste armazém"}
  B -->|tem valor| Z(["Esse vence"])
  B -->|não| C{"Item"}
  C -->|tem valor| Z
  C -->|não| D{"Classe e seus pais"}
  D -->|tem valor| Z
  D -->|não| E{"Família"}
  E -->|tem valor| Z
  E -->|não| F{"Endereço, tipo de<br/>endereço, zona"}
  F -->|tem valor| Z
  F -->|não| G{"Depositante, armazém,<br/>organização"}
  G -->|tem valor| Z
  G -->|não| H(["Valor padrão"])
```

![Configurações](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ajustes.png?raw=true)

Cada regra ajustável do sistema é uma **configuração** com um valor padrão que
pode ser fixado em vários níveis. Na hora de decidir, vence **o nível mais específico
que tiver valor**, nesta ordem:

1. **Item neste armazém** (`item_warehouse`)
2. **Item** (`item`), que também é item-depositante
3. **Classe** do item e depois suas classes pai (`item_class`)
4. **Família**: subfamília → família → departamento (`item_family`)
5. **Endereço** (`location`)
6. **Tipo de endereço** (`location_type`)
7. **Zona** (`zone`)
8. **Depositante** (`owner`)
9. **Armazém** (`warehouse`)
10. **Organização** (`org`)
11. Valor padrão

Nem todas as configurações admitem todos os níveis: cada uma informa os seus (a
família vale onde vale a classe; item-armazém, onde valem item e
armazém).

### 7.1 Ver de onde sai um valor

1. **Administração → Configurações**. No topo, você escolhe o armazém.
2. Escreva um SKU e, se quiser, um endereço em "Ver para o item" e "e
   o endereço".
3. A tabela mostra cada configuração com seu valor vigente e a coluna **origem**
   (de que nível saiu: `item_class`, `warehouse`, `default`...).

### 7.2 Mudar um valor

```mermaid
flowchart LR
  A(["Configurações → Trocar"]) --> B["Nível e código"]
  B --> C["Valor em JSON"]
  C --> D["Simular"]
  D --> E{"Válido?"}
  E -->|valor inválido ou nível<br/>que não admite| F["É recusado com o motivo"]
  F --> B
  E -->|sim| G(["Salvar: fica na auditoria"])
  G -.->|removê-lo| H["setting.clear: volta a herdar, 7.3"]
  G -.->|desfazer| I["setting.revert, 7.4"]
```

1. Na linha da configuração, **Trocar**.
2. Escolha o **Nível** e o **código** do nível (código de classe, de zona, SKU...).
   Para zona e endereço, usa-se o armazém escolhido no topo.
3. Escreva o valor em JSON: um número (`90`), texto entre aspas
   (`"FEFO"`), `true`/`false`, lista (`["GEN","CUA"]`) ou objeto
   (`{"min": 2, "max": 8}`).
4. **Simular (não salva)** o valida sem salvar; **Salvar** o aplica
   (`setting.set`). Um valor inválido é recusado com o motivo, e um nível que
   a configuração não admite também ("não se configura no nível zone").

Exemplo da demo: a loja mista usa FIFO, mas sua classe "Perecíveis" usa
FEFO com validade mínima de 3 dias:

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "value": "FIFO" }
{ "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": "FEFO" }
{ "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": 3 }
```

(Na demo, o código de cada classe leva o do armazém na frente:
`MIX-PEREC`.)

Exemplo de item-armazém: o mesmo SKU sai em FEFO no CD que abastece
lojas e em FIFO no depósito de autopeças. Nível `item_warehouse`, código =
o SKU (o armazém é o que você tem escolhido).

### 7.3 Remover um valor para voltar a herdar

`setting.clear` com a chave, o nível e o código: o nível deixa de ter
valor e herda do de cima.

### 7.4 Histórico e volta a um valor anterior

```mermaid
flowchart LR
  A(["view.setting_history"]) --> B["Escolher a mudança pelo número"]
  B --> C["setting.revert"]
  C --> D{"Antes herdava?"}
  D -->|sim| E(["Volta a herdar"])
  D -->|não| F(["Volta o valor anterior"])
```

Cada mudança fica na auditoria com o valor de antes e o de depois.

1. **Comandos → `view.setting_history`** com `key`, `scopeKind` e
   `scopeCode`: lista quem, quando, valor anterior e novo, com o número
   (`id`).
2. **Comandos → `setting.revert`** com os mesmos dados e `auditId` = o número
   da mudança que você quer desfazer. Volta o valor que havia antes dessa
   mudança; se antes herdava, volta a herdar. A volta também fica
   na auditoria.

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "auditId": 1842 }
```

### 7.5 Configurações mais usadas, por processo

A lista completa (com descrição e níveis) está na
tela. Estas são as que quase todo armazém revisa na partida:

| Processo | Configuração | Padrão |
|---|---|---|
| Recebimento | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` | 0, `approve` |
| | `inbound.unexpected_item_action`, `inbound.unknown_item_location` | `reject`, — |
| | `inbound.receive_to_quarantine`, `inbound.qa_inspection` | não, sem inspeção |
| | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` | 0, `reject` |
| | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` | não, —, `reject` |
| | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` | `warn`, 30 |
| Endereçamento | `inbound.putaway_strategy` | `["fixed_location","consolidate","empty_location"]` |
| | `inbound.putaway_zone_codes`, `inbound.putaway_abc_zones` | — |
| | `inbound.putaway_ergonomics`, `inbound.putaway_golden_zone_cm`, `inbound.putaway_bulky_m3` | sim, 70–140 cm, 0,5 m³ |
| | `inbound.putaway_fill_preference`, `inbound.putaway_two_step`, `inbound.putaway_overflow_location` | `sequence`, não, — |
| Endereços | `location.heavy_item_kg`, `location.heavy_max_floor_height_cm` | 23 kg, 0 (sem limite) |
| | `location.pick_forbid_mixed_expiry`, `location.enforce_storage_groups`, `location.enforce_temperature_class` | não, sim, sim |
| Separação | `outbound.allocation_strategy` (`FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT`) | `FIFO` |
| | `outbound.min_remaining_shelf_life_days`, `outbound.allow_lot_swap` | 0, sim |
| | `outbound.over_pick_tolerance_pct`, `outbound.shortage_action`, `outbound.allow_substitution` | 0, `ship_partial`, não |
| Embalagem | `outbound.require_packing`, `outbound.pack_scan_each`, `outbound.pack_weight_check`, `outbound.pack_weight_tolerance_pct` | não, não, `block`, 5% |
| Estoque | `count.recount_tolerance_units`, `count.recount_by_other_person`, `count.event_triggers` | 0, sim, os quatro eventos |
| | `inventory.require_reason_catalog`, `inventory.unit_cost` | não, 0 |
| Devoluções | `returns.window_days`, `returns.rma_valid_days`, `returns.inspection_required`, `returns.restock_opened` | 30, 30, sim, sim |
| Carga | `load.require_seal`, `load.seal_pattern`, `load.capacity_rule`, `load.stop_sequence_rule` | sim, `^[A-Z0-9-]{4,20}$`, `block`, `warn` |
| Segurança | `security.mfa_required_roles`, `security.bulk_archive_threshold` | `["admin", "*"]`, 20 |
| Alertas de atividade anormal | `security.anomaly_window_minutes`, `security.anomaly_max_adjustments`, `security.anomaly_max_archives`, `security.anomaly_max_permission_changes`, `security.anomaly_max_exports`, `security.anomaly_max_failed_logins` | 15 min, 40, 20, 10, 15, 20 (0 desativa cada um) |
| Regras próprias | `rules.enabled`, `rules.activation_requires_approval`, `rules.eval_budget_ms` | sim, sim, 300 ms |
| Coletor RF | `ui.rf_speed` (atalhos: quais passos são pulados sozinhos; veja 12.3) | todos ativados, menos `skipPrefilledQty` (só em Endereçar) |

---

## 8. Regras de armazenagem

![Matriz de compatibilidade](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

As regras de armazenagem decidem **o que pode ser guardado junto com o quê**, **em que
parte de um endereço**, **a que distância**, **em que ordem se endereça** e
**em que ordem sai**. São validadas em cada movimentação (receber, endereçar,
mover, separar, ressuprir, devolver, importar) e o sugeridor de endereçamento usa
as mesmas funções, então não sugere o que depois recusaria.

### 8.1 Segregação: a matriz de compatibilidade

```mermaid
flowchart TD
  A(["Definir regra entre dois grupos"]) --> B["Separação: mesmo endereço,<br/>contíguos, corredor, zona ou embaixo"]
  B --> C["Alcance: organização,<br/>armazém ou zona"]
  C --> D["Salvar"]
  D --> E{"Já há estoque<br/>que a viola?"}
  E -->|sim| F["Aviso e Estoque fora da<br/>regra para separá-lo"]
  E -->|não| G
  F --> G(["Cada movimentação é validada<br/>com a regra mais específica"])
```

**Regras de armazenagem → aba Compatibilidade → Definir uma regra**
(`storage_group.rule_set`). Para cada par de grupos, você escolhe:

| Separação | Significa |
|---|---|
| `none` | Permitido (serve para que uma zona ou armazém anule uma regra geral) |
| `location` | Não no mesmo endereço (cada compartimento conta à parte) |
| `adjacent` | Nem em contíguos: mesma coluna do porta-paletes (em cima e embaixo, por gotejamento), vãos vizinhos do mesmo nível e compartimentos irmãos |
| `aisle` | Não no mesmo corredor |
| `zone` | Não na mesma zona (sala, câmara, galpão) |
| `below` | A sempre embaixo de B na mesma coluna |

A regra pode ser de toda a organização, de um armazém (`warehouseCode`) ou
de uma zona (`zoneCode`); vence a mais específica. Ao salvar, a tela
avisa o que **já está guardado** e viola a regra; a seção **Estoque
fora da regra** (`view.storage_conflicts`) o lista para separá-lo.

Base para decidir (detalhes e fontes em `docs/procesos/reglas-almacenaje.md`):

| Mercadoria | Separa-se de | Nível sugerido | Fonte |
|---|---|---|---|
| Alimentos | Limpeza e químicos | `zone`, mínimo `adjacent` | NOM-251-SSA1-2009 (norma sanitária mexicana), 5.4.2 |
| Cru de origem animal | Pronto para consumo | `below` | Food Code (FDA) |
| Seco | Úmido | `location` ou compartimentos | NOM-251 5.4.1 e 5.4.4; prática de segurança dos alimentos |
| Alérgeno líquido | O que não tem esse alérgeno | `below` | GCCA |
| Oxidantes (5.1) | Inflamáveis | `zone` | Safe Work Australia |
| Ácidos | Bases | `location` | Safe Work Australia |
| Aerossóis nível 2 e 3 | Demais | zona "só aerossóis" | NYC Fire Code cap. 28 |
| Medicamento em quarentena ou rejeitado | Vendável | status + zona "só quarentena" | OMS TRS 1025 anexo 7 |

### 8.2 Restrições do local

Na mesma aba (`storage_group.restrict`): uma zona ou endereço "só
aceita" (`only`) certos grupos ou "não aceita" (`deny`) outros. Exemplos: o lado
seco da prateleira só aceita "Seco"; a zona de alimentos não aceita
"Químico". `storage_group.unrestrict` remove a restrição.

### 8.3 Endereçamento

```mermaid
flowchart TD
  A(["Linha recebida"]) --> B["Estratégias em ordem: endereço fixo,<br/>consolidar, lote, vazio, qualquer"]
  B --> C["Zonas preferidas, ABC<br/>e ergonomia"]
  C --> D["Regras próprias de endereçamento"]
  D --> E{"Há endereço que passe<br/>em todas as regras duras?"}
  E -->|sim| F(["Tarefa de endereçamento com<br/>o endereço sugerido"])
  E -->|não| G{"Há transbordo configurado?"}
  G -->|sim| H(["Sugere o transbordo e abre<br/>um aviso para o supervisor"])
  G -->|não| I(["Tarefa sem destino e aviso<br/>ao supervisor"])
  F -.->|dois passos| J["Primeiro para a preparação,<br/>depois para o seu lugar"]
```

Configurações (seção 7) que decidem para onde se sugere levar o que foi recebido:

1. **Estratégias em ordem** (`inbound.putaway_strategy`): `fixed_location`
   (seu endereço fixo), `consolidate` (onde já há do mesmo item),
   `consolidate_lot` (onde já há do mesmo lote), `empty_location`,
   `any_location`.
2. **Zonas preferidas** por item, classe ou depositante (`inbound.putaway_zone_codes`)
   e por grupo (zonas preferidas do grupo).
3. **ABC por zona** (`inbound.putaway_abc_zones`).
4. **Ergonomia** (`inbound.putaway_ergonomics`): pesados (≥
   `location.heavy_item_kg`, 23 kg) no mais baixo; volumosos (≥ 0,5 m³) no
   piso; classe A na zona de ouro (70 a 140 cm do piso, da cintura aos
   ombros).
5. **Pesados nunca acima de X cm ou do nível N**
   (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`) e as
   demais normas de segurança (seção 2.11): o endereçamento nunca sugere um
   endereço que as quebre e conta o que já está a caminho de cada endereço
   (endereçamentos sugeridos sem confirmar).
6. **Preenchimento** (`inbound.putaway_fill_preference`): primeiro os parcialmente
   cheios ou primeiro os vazios.
7. **Transbordo e dois passos**: `inbound.putaway_overflow_location`,
   `inbound.putaway_two_step` com `inbound.putaway_staging_location`.

Para ver o que o sistema sugeriria sem mover nada: `view.putaway_preview`.

### 8.4 Giro

```mermaid
flowchart TD
  A(["Alocar um pedido"]) --> B["Estratégia: FIFO, FEFO,<br/>LIFO, FMFO ou LOT"]
  B --> C["Validade mínima: a mais exigente<br/>entre configuração e cliente"]
  C --> D["Pulam-se lotes bloqueados<br/>e os que não cumprem"]
  D --> E(["Lote alocado"])
  E -.->|separar outro lote| F{"Tem pick.rotation_override?"}
  F -->|não| G["É recusado"]
  F -->|sim| H(["Aceita com motivo e<br/>fica no log"])
```

`outbound.allocation_strategy`: **FIFO** (data de recebimento), **FEFO**
(validade), **LIFO** (recebimento mais recente), **FMFO** (data de
fabricação) e **LOT** (código de lote crescente). Por cliente:
`customer.rotation_set` (estratégia, dias e % mínimo de validade; vence a validade
mínima mais exigente entre configuração e cliente).

Separar fora do giro: o sistema recusa; um supervisor com a permissão
`pick.rotation_override` aceita com motivo, ou realoca antes com
`allocation.force_lot`. Nunca se pulam lotes bloqueados, a validade mínima nem o
lote que o cliente pediu. O log `view.rotation_overrides` diz quem,
quando, que lote era a vez e qual foi pego.

### 8.5 Exemplo completo: loja mista de perecíveis e não perecíveis

Uma loja de conveniência ou o depósito de um centro comercial guarda no mesmo
porta-paletes mercearia, laticínios e limpeza.

1. Grupos: `SECO` (moisture), `HUMEDO` (moisture), `QUIMICO` (chemical),
   `ALIMENTO` (food_safety).
2. Atribuir: `ALIMENTO` à família Mercearia e à classe Laticínios; `SECO` à
   família Mercearia; `HUMEDO` a Laticínios; `QUIMICO` à família Limpeza.
   Do tomate (em Mercearia) remove-se `SECO` e põe-se `HUMEDO`.
3. Regras: `QUIMICO` ↔ `ALIMENTO` = `adjacent` no armazém (nem na mesma
   coluna, por gotejamento); `SECO` ↔ `HUMEDO` = `location`.
4. A prateleira R-01 é dividida em `S:SECO, H:HUMEDO`.
5. Giro: FIFO no armazém, FEFO com 3 dias mínimos na classe de
   perecíveis (seção 7.2).

Resultado no galpão: mover a água sanitária para uma prateleira que está acima do arroz é
recusado com o nome da regra; em outro porta-paletes sem alimentos, passa.

---

## 9. Regras próprias

![Regras próprias](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true)

Cada armazém tem regras que nenhum sistema traz de fábrica: "a água sanitária nunca
acima do arroz", "para a rede X só mandamos lotes com 60 dias de validade",
"o controlado é escaneado duas vezes". O almacen-abierto deixa você **adicioná-las sem
programar**, testá-las contra seus dados antes de ativá-las e voltar a uma
versão anterior.

O que uma regra própria **não** pode fazer, mesmo mal configurada: pular
as regras do núcleo, ver ou mexer em outra organização ou outro depositante, apagar
dados, impedir uma contagem ou a correção de um erro humano, nem travar o
sistema (não há código nem expressões; há limites de tamanho e de tempo).

### 9.1 Regra própria, configuração ou regra do núcleo?

| Preciso… | Use |
|---|---|
| Mudar um valor que já existe (FEFO em vez de FIFO, tolerância, dias de validade) para um item, classe, depositante ou armazém | **Configurações** (seção 7) |
| Uma restrição física padrão (temperatura, perigosos, capacidade, misturas, endereço fixo, bloqueios) | **Endereços** e cadastro do item: o núcleo valida |
| O que é guardado junto com o quê | **Regras de armazenagem** (seção 8) |
| Algo próprio que combina dados ("cliente X só FEFO com 60 dias", "ajustes de mais de 20 unidades com aprovação", "segunda leitura em controlados") | **Regras próprias** (esta seção) |
| Algo que a linguagem não alcança (contar, somar, comparar dois campos) | **Regra em código** (9.11) |

### 9.2 As peças de uma regra

**Quando é verificada (ponto de engate):**

| Ponto | Código | É verificada… | O que pode fazer |
|---|---|---|---|
| Movimentação para um endereço | `location.validate` | em cada movimentação que entra em um endereço | bloquear, pedir aprovação, pedir um dado, advertir, permitir |
| Sugestão de endereçamento | `putaway.suggest` | ao sugerir para onde levar o que foi recebido | preferir ou excluir zonas, níveis, tipos, usos, corredores ou endereços |
| Ordem de alocação na separação | `allocation.order` | ao alocar estoque a um pedido | giro (FIFO, FEFO, LIFO), dias mínimos, preferir ou excluir endereços |
| Ao receber | `receive.validate` | recebimento, devoluções, transferências | bloquear, aprovação, dado, advertir, permitir |
| Ao separar | `pick.validate` | ao confirmar uma separação | igual |
| Ao embalar | `pack.validate` | ao colocar, fechar ou concluir caixas | igual |
| Ao expedir | `ship.validate` | ao fechar ou expedir cargas e pedidos | igual |
| Ao ajustar | `adjust.validate` | ajustes, mudanças de status ou de depositante | igual |
| Atribuição de tarefas | `task.assign` | ao ser criada uma tarefa | prioridade, reservá-la a um perfil, mandá-la para uma zona |

**Condições ("Se…")**: cada uma compara um campo com um valor; você pede que se
cumpram *todas* ou *qualquer uma*. Sem condições, a regra se aplica sempre.
Campos disponíveis (conforme o ponto):
- Item: `item.sku`, `item.description`, `item.class`, `item.classes`
  (classe e seus pais), `item.family`, `item.groups`,
  `item.temperature_class`, `item.hazard_class`, `item.controlled`,
  `item.lot_controlled`, `item.serial_controlled`, `item.weight_kg`,
  `item.volume_m3`, `item.base_uom`, `item.barcodes`, `item.codes`, e qualquer
  atributo próprio `item.attr.<nombre>`.
- Lote: `lot.code`, `lot.expiry_date`, `lot.days_left`, `lot.on_hold`.
- Endereço: `location.code`, `.zone`, `.zone_kind`, `.role`, `.kind`,
  `.aisle`, `.level`, `.level_num`, `.temperature_class`, `.controlled`,
  `.hazmat_approved`, `.units`, `location.contents.skus`, `.classes`,
  `.owners`, `.hazard_classes`, e **o que há embaixo e em cima** no mesmo
  corredor e porta-paletes: `location.below.classes`, `location.above.classes`.
- Origem (`from_location.code`, `.zone`, `.role`), `movement.type`,
  `movement.status`.
- Pedido (`order.number`, `.priority`, `.customer`, `.carrier`,
  `.ship_date`), tarefa (`task.kind`, `task.priority`), `owner.code`,
  `warehouse.code`, `qty`, `time.hour`, `time.weekday` (1 segunda … 7 domingo),
  `time.date`, `actor.roles`, `actor.kind`, `command.name`, dados do comando
  (`input.<campo>`) e dados extras pedidos por uma regra (`data.<nombre>`).

**Operadores**: igual / diferente (`eq`, `neq`), algum de / nenhum de (`in`,
`not_in`), maior / menor / entre (`gt`, `gte`, `lt`, `lte`, `between`),
contém / não contém, começa / termina com, tem algum de / nenhum de
(`intersects`, `not_intersects` para listas), tem valor / não tem
(`exists`, `not_exists`), vazia / não vazia. Os textos são comparados sem
diferenciar maiúsculas. Se um dado não existir, as comparações "positivas" dão
falso e as "negativas", verdadeiro.

**Ações ("Então…")**: `block`, `require_approval`, `warn`,
`require_field` (com `mustMatch` opcional), `allow`, `exclude_locations`,
`prefer_locations`, `rotation`, `min_days_left`, `set_priority`,
`assign_role`, `assign_zone`. Cada ponto aceita só as suas. As mensagens
podem levar campos entre chaves: `No cabe {item.sku} en {location.code}`.

**Aplica-se a**: toda a organização, um armazém, um depositante (cliente 3PL ou
lojista) ou uma zona. **Prioridade**: 1 é verificada primeiro. **Se a regra
falhar ao ser verificada**: *ignorar e continuar* (fica no histórico) ou *parar
por segurança*.

### 9.3 Criar uma regra passo a passo

Ciclo de vida completo de uma regra própria (9.3 a 9.6):

```mermaid
flowchart TD
  A(["Nova regra ou modelo"]) --> B["Ponto de engate, Se… e Então…"]
  B --> C["Salvar como rascunho:<br/>não faz nada"]
  C --> D{"Campos, operadores<br/>e ações válidos?"}
  D -->|não| B
  D -->|sim| E["Simular contra seus dados: 9.4"]
  E --> F{"Afeta o que você esperava?"}
  F -->|não| B
  F -->|sim| G["Em teste: só avisa, 9.5"]
  G --> H{"Alguns dias sem surpresas?"}
  H -->|não| B
  H -->|sim| I["Ativar"]
  I --> J{"Bloqueia, pede aprovação<br/>ou pede um dado?"}
  J -->|sim| K["Outra pessoa aprova a ativação"]
  J -->|não| L(["Ativa"])
  K --> L
  L -.->|Editar| M["Versão nova com observação"]
  L -.->|Voltar a uma versão| N["rule.revert"]
  L -.->|Pausar ou arquivar| O["É desligada sem se perder"]
```

1. **Administração → Regras próprias → Nova regra**, ou escolha um dos
   **Modelos prontos para usar**.
2. Escreva código e nome, e escolha **Quando é verificada**.
3. Em **Se…** adicione condições; em **Então…**, ações. "Ver JSON"
   mostra exatamente o que será salvo.
4. **Salvar como rascunho** (`rule.create`). Um rascunho não faz nada.

### 9.4 Simular

1. Na regra, **Simular** (`rule.simulate`). Também dá para simular o que
   você tem no editor sem salvar.
2. Escolha contra o quê: últimas movimentações, comandos, recebimentos, pedidos
   abertos ou tarefas abertas (até 500) e, opcionalmente, um **caso escrito à
   mão** (`item.classes = QUIM`, `location.below.classes = ALIM`).
3. A tela diz quantos registros revisou, quantos afetaria, quais
   itens e endereços e, na alocação, que lote saía antes e qual
   sairia com a regra. **Não salva nada**: tudo é desfeito ao terminar.

```json
POST /api/commands/rule.simulate
{ "input": { "code": "CADENA-FEFO", "sample": { "source": "open_orders", "limit": 200 } } }
```

### 9.5 Testar na operação real

**Testar** (status *em teste*): a regra roda no galpão, mas só avisa: "Em
teste, a regra X teria bloqueado: …". Revise por alguns dias o **Histórico →
O que ela já fez**. Uma regra em teste nunca barra nada.

### 9.6 Ativar, mudar, voltar, pausar

1. **Ativar**. Se a regra bloqueia, pede aprovação ou pede um dado, outra
   pessoa deve aprovar a ativação (configuração
   `rules.activation_requires_approval`): ela aparece em **Aprovações**.
2. Para mudá-la: **Editar** → versão nova com observação (`rule.update`).
3. Para voltar: **Histórico → Versões → Voltar para esta** (`rule.revert`).
   Nada é apagado: cada versão fica guardada.
4. **Pausar** a desliga sem perdê-la; **Arquivar** a retira; **Para rascunho**
   a devolve para editá-la com calma (`rule.set_status`).
5. Emergência: `rules.enabled = false` na organização desliga todas as
   regras próprias.

Modo avançado: "Modo avançado (JSON)" permite grupos aninhados
(`{"all": [...]}`, `{"any": [...]}`, `{"not": {...}}`). Ao salvar, o servidor recusa
um campo inexistente, um operador que não serve para esse campo, uma
ação que não se aplica nesse ponto, uma mensagem com um campo que não existe, mais
de 6 níveis, mais de 60 condições ou mais de 16 KB, e diz o que corrigir.

### 9.7 Como várias regras se combinam

```mermaid
flowchart TD
  A(["Um comando chega a um ponto"]) --> B["Núcleo primeiro:<br/>suas regras não são puladas"]
  B --> C["Regras próprias por prioridade"]
  C --> D{"Alguma diz Permitir?"}
  D -->|sim| E(["As seguintes param"])
  D -->|não| F{"A mais severa vence"}
  F -->|bloquear| G(["Não é feito"])
  F -->|pedir aprovação| H(["Pendente em Aprovações"])
  F -->|pedir um dado| I["Tela com o dado ou 422<br/>rule_needs_data por API"]
  I --> A
  F -->|advertir| J(["É feito com aviso"])
  C -.->|a regra falha ou demora<br/>mais de 300 ms| K["É ignorada ou para,<br/>conforme seu onError"]
```

- São verificadas por prioridade (1 primeiro; com prioridade igual, por código).
- Nas validações vence a mais severa: **bloquear** > **pedir aprovação** >
  **pedir um dado** > **advertir**, com a mensagem da primeira regra com essa
  severidade.
- **Permitir** para as seguintes: serve para exceções (prioridade 10
  "MUESTRAS-01 permite tudo", prioridade 20 "o frágil não vai no piso").
- No endereçamento e na alocação, as exclusões se somam, as preferências se
  aplicam em ordem, o giro é definido pela primeira regra que o disser e, dos
  dias mínimos, vence o mais exigente.
- Nas tarefas, vence a primeira regra que define prioridade, perfil ou zona.

**Pedir um dado extra**: `require_field` barra o comando até que se
informe `data.<nombre>` ou um campo do comando (`input.temperatureC`). No
coletor RF aparece uma tela com o que pede; por API a resposta é
`422` com `error.code = "rule_needs_data"` e se reenvia com
`"ruleData": {"segundo_escaneo": "..."}`. Com **Deve coincidir com**
`item.codes` se faz a leitura dupla.

**Segurança do motor**: catálogo fechado (sem código nem expressões
regulares do usuário); 16 KB, 6 níveis, 60 condições, 10 ações e 2.000
passos por regra; tempo máximo por ponto `rules.eval_budget_ms` (300 ms);
rodam depois do núcleo; contagens, correções e anulações nunca são
bloqueadas. Permissões: `rule.create`, `rule.update`, `rule.set_status`,
`rule.revert`, `rule.simulate` (administração); `view.rules`, `view.rule`,
`view.rule_events`, `view.rule_catalog` (supervisão).

### 9.8 Modelos incluídos

São criados pela tela ou com `rule.create_from_template` (ficam como
rascunho):

| Modelo (`template`) | Ponto | Parâmetros | Nicho |
|---|---|---|---|
| `quimicos_sobre_alimentos` | Movimentação | `chemicalClass`, `foodClass` | Loja mista, mercearia |
| `no_mezclar_clases` | Movimentação | `classA`, `classB` | Alimentos, centro comercial |
| `fragil_no_en_piso` | Movimentação | `attribute`, `floorLevel` | E-commerce, vidro |
| `cliente_fefo_dias` | Alocação | `customerCode`, `minDays` | Alimentos, farmácia |
| `ajuste_mayor_supervisor` | Ao ajustar | `units` | Todos |
| `ajustes_fuera_de_horario` | Ao ajustar | `fromHour`, `toHour` | Todos |
| `controlado_doble_escaneo` | Ao separar | — | Farmácia |
| `temperatura_al_recibir` | Ao receber | — | Alimentos, farmácia |
| `pesado_niveles_bajos` | Endereçamento | `weightKg`, `lowLevels`, `highLevels` | Autopeças, bebidas |
| `cliente_urgente` | Tarefas | `customerCode`, `priority` | E-commerce 3PL |
| `controlado_solo_rol` | Tarefas | `role` | Farmácia |

```json
{ "template": "cliente_fefo_dias", "code": "CADENA-FEFO",
  "params": { "customerCode": "CADENA1", "minDays": 60 },
  "scope": { "kind": "warehouse", "code": "ALI" } }
```

### 9.9 Exemplo: loja mista (químicos nunca acima de alimentos)

Classes `ALIM` (pai) com `ALIM-SEC` e `ALIM-HUM`; `QUIM` (água sanitária
de 1 L, desengordurante). Modelo **Nada de químicos acima de alimentos**:

```json
{
  "when": { "any": [
    { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
               { "any": [ { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["ALIM"] } ] } ] },
    { "all": [ { "field": "item.classes", "op": "contains", "value": "ALIM" },
               { "any": [ { "field": "location.above.classes", "op": "intersects", "value": ["QUIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["QUIM"] } ] } ] }
  ] },
  "then": [ { "action": "block", "message": "Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}." } ]
}
```

Mover a água sanitária para A-01-02-01 (nível 2) quando em A-01-01-01 há arroz é
recusado; como `ALIM-SEC` é filha de `ALIM`, cobre todas as subclasses.

### 9.10 Exemplo: e-commerce 3PL (regras de um só cliente)

1. **O frágil não vai no nível do piso**, com o atributo `fragil` do
   item:
   ```json
   { "when": { "all": [ { "field": "item.attr.fragil", "op": "eq", "value": true },
                        { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                        { "any": [ { "field": "location.level_num", "op": "lte", "value": 1 },
                                   { "field": "location.kind", "op": "eq", "value": "floor" } ] } ] },
     "then": [ { "action": "block", "message": "{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto." } ] }
   ```
2. **Tarefas de um cliente urgente primeiro** (prioridade 5).
3. Regra com **Aplica-se a: um depositante**: "as caixas da loja X levam
   cartão-presente" → ponto *Ao embalar*, condição
   `command.name eq pack.close`, ação `require_field` `data.tarjeta_regalo`.
   Só afeta esse depositante.

Os exemplos de farmácia, cadeia fria, moda e autopeças estão nos
manuais deles.

### 9.11 Regras em código (para programadores)

Quando a linguagem não alcança, escreve-se em TypeScript na camada local, com
o mesmo ponto de engate, as mesmas ações e as mesmas proteções (o
que retorna é validado; se lançar erro, aplica-se seu `onError`; roda depois
do núcleo).

```ts
// apps/server/src/local/ejemplo-regla.ts (resumo)
registerCodeRule({
  code: 'local.max_skus_surtido',
  name: 'Máximo 2 artículos distintos por ubicación de surtido',
  hook: 'location.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get }) {
    if ((await get('location.role')) !== 'pick') return null;
    const sku = (await get('item.sku')) as string;
    const skus = (await get('location.contents.skus')) as string[];
    if (skus.includes(sku) || skus.length < 2) return null;
    return [{ action: 'block', message: `La ubicación ya tiene ${skus.length} artículos distintos.` }];
  },
});
```

1. Copie `src/local/ejemplo-regla.ts` e altere-o.
2. Adicione-o a `loadLocalModules()` em `src/local/index.ts`.
3. Teste-o como em `test/reglas-propias.test.ts` ("regla en código").
4. Ele aparece na tela como regra "Em código" (somente leitura).

Para regras de armazenagem há ainda `registerDestinationRule`,
`registerPutawayRanker` e `registerAllocationOrder` (veja
`docs/procesos/reglas-almacenaje.md` e [`docs/manual-tecnico.md`](../../manual-tecnico.md)).

---

## 10. Campos personalizados

```mermaid
flowchart LR
  A(["Definir um campo:<br/>entidade, código, tipo"]) --> B["Simular"]
  B --> C["Salvar campo"]
  C --> D["Aparece em formulários,<br/>migração e relatórios"]
  D --> E{"Valor válido?"}
  E -->|obrigatório vazio ou<br/>fora da lista| F["É recusado"]
  E -->|sim| G(["Salvo"])
  C -.->|já tem valores| H["O tipo não muda;<br/>arquivar o oculta"]
```

![Campos personalizados](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/campos.png?raw=true)

Dados de que sua operação precisa e o sistema não traz, validados como qualquer
outro dado.

1. **Administração → Campos personalizados → Definir um campo**
   (`custom_field.define`).
2. Escolha a entidade: item, endereço, depositante, parceiro, pedido, linha de
   pedido, ASN ou ordem de compra, recebimento ou LPN.
3. Código (minúsculas, números e sublinhado, começando com letra), rótulo,
   tipo (`text` com comprimento máximo, `number` com mínimo e máximo, `date`, `list`
   com seus valores, `boolean`), se é obrigatório e uma ajuda.
4. **Simular** e depois **Salvar campo**.

Como são usados:
- Aparecem sozinhos nos formulários (`item.create`, `location.update`,
  `order.create`...). Por API: `customFields: {"registro_sanitario": "123M2009 SSA"}`.
  Um obrigatório que falta ou um valor fora da lista é recusado.
- Registros sem tela própria (um LPN, uma linha de pedido): **Preencher ou
  corrigir valores de um registro** (`custom_field.set_values`).
- Migração: uma coluna por campo, `customFields.<codigo>` (em pedidos e ASN,
  `lines.customFields.<codigo>`).
- Relatórios personalizados: cada campo é uma coluna com seu filtro.
- Regras em código: `wms.custom_values('item', item_id)` em SQL ou
  `getCustomValues()` no servidor.

Cuidados: um obrigatório novo é exigido do que for criado a partir desse momento;
não se muda o tipo de um campo com valores nem se remove um valor de lista em
uso; arquivar (`custom_field.archive`) oculta o campo e conserva seus valores.
Definir é da administração; preencher valores está na supervisão.

| Nicho | Entidade | Campo | Tipo |
|---|---|---|---|
| Farmácia | Item | `registro_sanitario` | texto, obrigatório |
| Alimentos | Endereço | `humedad` (seca / úmida / refrigerada) | lista |
| Autopeças | Item | `numero_parte_fabricante` | texto |
| Loja mista | Item | `temporada` (O ano todo / Natal / Volta às aulas) | lista |
| 3PL e-commerce | Pedido | `centro_costos` | texto, obrigatório |
| Qualquer um | Recebimento | `placas` do caminhão | texto |
| Qualquer um | LPN | `tipo_tarima` (Americano 48 × 40 / Europeu 1,20 × 0,80) | lista |

---

## 11. Relatórios personalizados

```mermaid
flowchart LR
  A(["Novo relatório"]) --> B["Fonte"]
  B --> C["Colunas, filtros, agrupar e ordem"]
  C --> D["Prévia"]
  D --> E{"Passa de 50.000 linhas<br/>ou de 15 s?"}
  E -->|sim| F["Adicione filtros"]
  F --> C
  E -->|não| G["Salvar e compartilhar com perfis"]
  G --> H(["Baixar Excel ou CSV"])
```

![Relatórios personalizados](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

1. **Administração → Relatórios personalizados → Novo relatório**.
2. Fonte: estoque, movimentações, pedidos, linhas de pedido, tarefas,
   recebimentos, contagens ou cobrança 3PL.
3. Colunas (incluindo seus campos personalizados), **Filtros** (igual,
   contém, começa com, maior/menor, entre, é um de, vazio), **Agrupar e
   totalizar** (quantos, soma, média, mínimo, máximo) e ordem.
4. **Prévia** e **Salvar e compartilhar** com nome e perfis
   (`report.save`).
5. **Baixar Excel** (planilha "Dados" e planilha "Relatório" com os filtros usados) ou
   **Baixar CSV**.

Exemplo (alimentos): fonte Estoque; colunas Endereço, SKU, Lote,
Validade, Dias para vencer, Quantidade; filtro "Dias para vencer menor ou igual
a 30"; ordem por Validade. Salvar como "Validades próximas" e compartilhar
com Supervisão.

Segurança: não se escreve SQL; cada pessoa vê só seus armazéns e depositantes; limite
de linhas `report.max_rows` (50.000) e de tempo `report.timeout_seconds` (15
s); o CSV protege contra fórmulas. Montar exige `report.save`; rodar os
compartilhados, `report.run`.

---

## 12. Aparência, temas e telas RF

![Aparência](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

### 12.1 Tema visual

```mermaid
flowchart LR
  A(["Personalizar"]) --> B["Aplicar a: organização<br/>ou um armazém"]
  B --> C["Tema pronto, marca, cores,<br/>letra e densidade"]
  C --> D["Prévia na hora"]
  D --> E{"Contraste de 4,5:1 ou mais?"}
  E -->|não| F["Salvar desativado:<br/>diz qual cor"]
  F --> C
  E -->|sim| G(["Salvar aparência"])
  C -.->|logo SVG ou de mais de 150 KB| X["É recusado"]
```

1. **Administração → Personalizar**. Em **Aplicar a**, escolha "Toda a
   organização" ou "Só o armazém X" (cada armazém pode ter outra aparência).
2. **Temas prontos**: Grafite, Bosque, Oceano, Areia, Noite e os de nicho
   Botica, Glaciar, Pasarela, Taller, Obra e Mercado.
3. **Marca**: nome exibido e logo (PNG, JPEG ou WebP de até 150 KB;
   SVG não é aceito porque pode levar código).
4. **Cores** (principal, destaque, menu lateral, fundo, cartões, texto),
   **Letra e forma** (tipografia, tamanho da letra de 0,85× a 1,6×, arredondamento) e
   **Densidade** (confortável para telas de toque e luvas, ou compacta).
5. A **Prévia** muda na hora. **Salvar aparência** salva a
   configuração `ui.theme`; se uma cor não for legível (contraste menor que 4,5:1, WCAG
   AA), o botão é desativado e diz qual é.

Os temas de nicho aparecem nos manuais deles: [farmácia](farmacia.md),
[cadeia fria](frio.md), [moda](moda.md) e [autopeças](refacciones.md).

**Pacote de tema (arquivo .json):** na mesma página, **Pacote de tema**
carrega um arquivo feito por um designer ou por uma IA, revisa-o (contraste, foco,
tamanhos do coletor, avisos) e oferece **Testar só neste dispositivo** ou
**Salvar pacote para todos** (configuração `ui.theme_package`). Como fazer e o que
pode ser mudado: [manual de temas](../temas.md).

### 12.2 Telas RF sem quebrar o fluxo

```mermaid
flowchart LR
  A(["Telas RF"]) --> B["Reordenar, textos, valores<br/>padrão, ocultar, Mais dados"]
  B --> C["Validar"]
  C --> D{"Oculta um dado obrigatório sem<br/>valor ou inventa um campo?"}
  D -->|sim| E["É recusado com o motivo"]
  E --> B
  D -->|não| F(["Salvar: o coletor a usa"])
```

Na mesma página, **Telas RF** (`ui.rf_variants`, por organização ou
armazém): reordenar passos, mudar textos, pôr valores padrão, ocultar
passos opcionais e obrigar a escanear. **Validar** antes de **Salvar**. É
recusada uma variante que oculte um dado obrigatório sem valor padrão ou que
invente um campo.

```json
[ { "flow": "pick", "title": "Surtir (solo escaneo)", "requireScan": true,
    "steps": [ { "field": "sku" }, { "field": "locationCode" }, { "field": "lotCode", "hidden": true } ] } ]
```

Uma variante também pode mandar um passo opcional para trás de **Mais dados**
(`"extra": true`) ou trazê-lo para o caminho normal (`"extra": false`), e mudar a
mensagem que o coletor dá ao terminar (`"done"`, com `{campo}` do que foi
informado, `{task.campo}` da tarefa e `{result.campo}` do que o
servidor devolveu; o que vai entre `[ ]` é omitido se faltar um dado). Um dado
obrigatório não pode ficar atrás de **Mais dados**.

```json
[ { "flow": "move", "done": "Listo: {qty} de {sku} a {toLocationCode}.",
    "steps": [ { "field": "lotCode", "extra": true } ] } ]
```

### 12.3 Atalhos do coletor (menos telas e menos teclas)

```mermaid
flowchart LR
  A(["Passo do fluxo"]) --> B{"Um atalho o pula?"}
  B -->|não se aplica ao item, quantidade 1,<br/>uma só opção, GS1| C["É respondido sozinho"]
  B -->|não| D["É perguntado"]
  C --> E(["O servidor valida do mesmo jeito"])
  D --> E
  A -.->|sem rede| F["Todos os passos são perguntados"]
```

`ui.rf_speed` (por organização ou armazém, e por fluxo) decide quais passos são
pulados sozinhos. Nenhum tira validações: o servidor revisa tudo do mesmo jeito. A
tabela de telas e teclas de cada fluxo, antes e com os atalhos, está no
manual do usuário (seção 6.3).

| Atalho | O que faz | De fábrica |
|---|---|---|
| `skipIrrelevant` | Lote, validade, série, peso real e temperatura só se o item os controlar; na separação, o lote só se a tarefa trouxer um; o motivo da troca de endereço só se outro tiver sido escaneado; na inspeção, as quantidades só se o parecer for parcial. | sim |
| `extrasOnDemand` | Dados de exceção (avaria, unidade, LPN no recebimento, observações, status) atrás do botão **Mais dados**. | sim |
| `gs1` | Uma etiqueta GS1-128 preenche item, lote, validade, série e quantidade (e o SSCC como LPN) em uma leitura. | sim |
| `qtyOneAuto` | Se a tarefa pede 1 unidade, escanear o item basta. | sim |
| `skipPrefilledQty` | Aceita a quantidade da tarefa sem tela; a parcial vai por **Mais dados**. | não; sim em Endereçar |
| `autoSingleChoice` | Uma escolha com uma só opção é respondida sozinha (as confirmações nunca). | sim |
| `chainNextTask` | Ao terminar uma tarefa, a seguinte da rota já fica atribuída. | sim |

```json
{ "chainNextTask": true,
  "flows": { "pick": { "qtyOneAuto": false }, "putaway": { "skipPrefilledQty": false } } }
```

Exemplos: na farmácia, onde cada unidade é confirmada, desative `qtyOneAuto` para
Separar; se na sua operação as pessoas escolhem a ordem das tarefas, desative
`chainNextTask`. Sem rede, o coletor não consegue perguntar o que o item controla
e então pergunta todos os passos.

### 12.4 Terminal sem rede

```mermaid
flowchart LR
  A(["O sinal cai"]) --> B["Cópia local de fluxos e tarefas"]
  B --> C["O que foi registrado fica na fila<br/>com sua chave de idempotência"]
  C --> D["A rede volta: é enviado sozinho"]
  D --> E{"Outra pessoa pegou a tarefa?"}
  E -->|não| F(["Aplicado uma única vez"])
  E -->|sim| G(["Conflito: revisar com o supervisor"])
```

O terminal (PWA) guarda uma cópia dos fluxos e das tarefas atribuídas. Se
o sinal cair, o operador continua: o que ele registra fica na fila do
dispositivo (**Você → Não enviados**) com sua chave de idempotência e é enviado sozinho
quando a rede volta, sem duplicar. Se outra pessoa pegou a mesma tarefa, aparece
"Conflito ao sincronizar", o estoque não é movido e o registro fica em Não enviados para
revisar com o supervisor.

### 12.5 Editor de fluxos: ver e mudar os fluxos do coletor

No menu **Editor de fluxos** (permissão `view.flows` para ver, `flow.edit`
para salvar rascunhos e `flow.publish` para publicar), cada fluxo do
coletor aparece como diagrama: de cima para baixo, o início, cada tela, o
comando que é enviado e o aviso verde. Embaixo de cada tela se vê se ela
pode ser pulada, se só aparece com uma condição, se fica atrás de **Mais dados**
ou se é comparada com a tarefa. O diagrama sai do mesmo motor que roda o
coletor: o que você vê é o que acontece no galpão.

```mermaid
flowchart TD
  A(["Editor de fluxos"]) --> B["Escolha o fluxo e o nível:<br/>organização ou armazém"]
  B --> C["Adicione, remova, mova ou configure passos"]
  C --> D["É revisado sozinho enquanto você edita<br/>(flow.validate)"]
  D --> E{"Há erros?"}
  E -->|sim| F["São apontados no passo<br/>com o motivo"]
  F --> C
  E -->|não| G["Simulação com dados de teste<br/>(não salva nada)"]
  G --> H["Salvar rascunho<br/>(o coletor não muda)"]
  H --> I{"Há avisos?"}
  I -->|sim| J["Revisei os avisos"]
  I -->|não| K
  J --> K{"A configuração pede aprovação?"}
  K -->|sim| L["Outra pessoa aprova<br/>em Aprovações"]
  K -->|não| M
  L --> M(["Publicado: o coletor o usa<br/>e sua documentação é regenerada"])
  M -.->|algo deu errado| N(["Versões → Voltar para esta<br/>ou Voltar ao de fábrica"])
```

O que você pode fazer em cada passo do diagrama:

- **+ Adicionar passo** entre dois passos: você escolhe o campo do comando (a lista já
  diz quais são obrigatórios), o texto que a pessoa vê e o tipo
  (escanear, número, texto, data ou escolher).
- **Subir** e **Descer** movem o passo (também dá para arrastar). Pelo
  teclado: Tab até o botão e Enter; o leitor de tela anuncia a nova
  posição.
- **Configurar**: se pode ser pulado, valor sugerido, quando é perguntado (por
  exemplo, "se o item controla lote" ou "se a quantidade avariada for maior que
  zero"), comparar ou sugerir com a tarefa, atrás de **Mais dados**, informar
  duas vezes e uma **validação no coletor** (formato com uma expressão
  regular, mínimo, máximo, comprimento máximo e a mensagem se não cumprir).
- **Remover**.
- No topo: o nome no coletor, o ícone, **o comando que ele chama no final**
  (dentre os registrados que podem ser usados no coletor), a mensagem ao
  terminar, obrigar a escanear, ocultar o fluxo e as **regras próprias** que
  este fluxo usa.

O que é revisado antes de salvar (cada problema diz em que passo está):

| Revisão | Exemplo do que barra | Nível |
|---|---|---|
| Cada campo que o comando pede é informado ou tem valor | Remover "Escaneie o endereço de destino" de Mover | erro |
| O comando conhece cada campo | Um passo "carrinho" em Mover | erro |
| Tipos e valores como o comando os revisa | Quantidade como texto; uma opção "meio" onde só aceita carregada ou vazia; um valor sugerido inválido | erro |
| Não há passos inalcançáveis nem ciclos sem saída | Um passo que depende de "avariadas > 0" colocado antes de informar as avariadas | erro |
| Leituras que são validação física | Pôr valor padrão em "Escaneie o endereço" em Separar | erro, a menos que você o marque em **Leituras removidas** com o motivo |
| Contagem de passos | Um passo obrigatório a mais em Mover sobe de 4 para 5 telas | aviso |
| Regras próprias engatadas | Uma regra de "Ao separar" no fluxo Mover; uma regra pausada | erro ou aviso |
| Conflitos | Outro fluxo com o mesmo nome no armazém; alguém salvou outra versão enquanto você editava; uma variante de Personalizar para o mesmo fluxo; armazéns com seu próprio desenho | erro ou aviso |

**Simulação**: escreva o que a pessoa informaria e toque em **Simular**. Aparecem
as telas que surgiriam (quais são respondidas sozinhas e quais são puladas)
e o que o servidor responderia ao enviar o comando, sem salvar nada
(`flow.rehearse` usa a simulação `dryRun` do barramento). Para fluxos com tarefa, ponha o
id de uma tarefa de teste; para receber, o id do recebimento aberto.

**Versões**: cada salvamento é uma versão nova; nada é apagado. Publicar
retira a versão anterior. **Voltar para esta** publica de novo uma versão
antiga (como versão nova, para que o histórico seja lido em ordem) e **Voltar
ao de fábrica** retira a publicada. O que é publicado para um armazém prevalece sobre
o da organização, e este sobre o de fábrica. Se o fluxo tinha uma
variante em Personalizar (12.2), ela deixa de valer enquanto houver um desenho
publicado.

Se você quer que publicar ou voltar atrás seja aprovado por outra pessoa, ative a
configuração `flows.publish_requires_approval` (seção 6).

**Assistente passo a passo**: para quem não é técnico. Quatro passos com
perguntas simples (que fluxo, o que você quer fazer, os detalhes e revisar).
O que ele monta é salvo como rascunho; publica-se pelo editor.

**Documentação**: a aba **Documentação** dá a página do fluxo que
roda hoje (telas, notas e diagrama Mermaid). É gerada sozinha ao publicar;
copie-a para o seu manual interno. Os fluxos de fábrica estão na
[referência de fluxos](../../../referencia/flujos-rf.md), gerada com o mesmo
motor.

Um fluxo novo (por exemplo, "Mover para quarentena") é criado com o assistente
("Criar um fluxo novo a partir deste"): seu id começa com `x_` e pega a
tarefa e o passo anterior do fluxo em que se baseia.

Guia com uma captura de cada função (lista, diagrama, adicionar, mover,
revisão, rascunho, publicar, versões e voltar, macros, textos e os
processos do sistema), quem pode o quê e boas práticas:
[manual do Editor de fluxos](../disenador.md).

### 12.6 Comandos pela tela: macros e textos

No mesmo Editor de fluxos:

- **Comandos compostos (macros)**: encadeiam comandos que já existem, em
  ordem e em uma só operação (se um passo falhar, nada fica pela metade).
  Cada dado de um passo é um valor fixo, um dado que é pedido ao rodá-la ou algo
  que um passo anterior devolveu. São revisadas, salvas, publicadas e voltam
  atrás do mesmo jeito que os fluxos (`macro.validate`, `macro.save_draft`,
  `macro.publish`, `macro.rollback`) e rodam com `macro.run` (com simulação).
  Não admitem comandos que apagam, arquivam ou ajustam, nem os que pedem
  aprovação (dentro de uma macro essa aprovação seria pulada), nem os de
  administração ou segurança. Quem roda a macro precisa da permissão de cada
  comando que ela chama.
- **Textos de comandos**: muda o rótulo, a descrição e uma ajuda que
  aparecem no app (só texto, sem HTML nem links) com
  `command_text.publish`; volta-se com `command_text.rollback`. O que o
  comando faz não muda.
- **Permissões de cada comando por perfil**: já são mudadas em **Perfis e
  permissões** (seção 5.1).

```mermaid
flowchart LR
  A(["Macro"]) --> B["Passo 1: comando existente<br/>com dados fixos ou pedidos"]
  B --> C["Passo 2: usa o que o passo 1 devolveu"]
  C --> D{"Algum passo falha?"}
  D -->|sim| E(["Nada fica pela metade"])
  D -->|não| F(["Feito, na auditoria"])
```

### 12.7 O que se muda pela tela e o que só por arquivo

| O quê | Pela tela | Só por arquivo (código) |
|---|---|---|
| Passos, ordem, textos, valores sugeridos, condições e validação dos fluxos do coletor | Editor de fluxos (e as variantes de Personalizar) | — |
| Comando que um fluxo chama | Editor de fluxos, dentre os registrados | Um comando novo |
| Atalhos do coletor | Configurações (`ui.rf_speed`) | — |
| Regras de negócio sem código | Regras próprias | Regras que precisam de cálculos próprios (seção 9.11) |
| Colunas, filtros e ordem das tabelas | Visões salvas (pessoais e por perfil) | — |
| Campos personalizados | Campos personalizados | — |
| Rótulo e descrição visível de um comando | Editor de fluxos → Textos de comandos | — |
| Encadear comandos existentes | Editor de fluxos → Comandos compostos | Lógica nova, cálculos, condições ou ciclos |
| Permissões por perfil | Perfis e permissões | — |
| Tema e aparência | Personalizar → Aparência e pacote de tema | Componentes novos |
| Lógica de um comando (o que valida, o que move) | — | Camada `local` (`apps/server/src/local/`) ou um módulo novo; veja o manual técnico 3.3 e 17 |

Pela tela nunca se executa código: tudo o que é salvo são dados que
o servidor valida contra os comandos que já existem.

### 12.8 Boas práticas para fazer mudanças

```mermaid
flowchart LR
  A(["Mudança"]) --> B["Em test ou dev:<br/>rascunho e simulação"]
  B --> C["Publicar em um armazém piloto"]
  C --> D["Um turno no galpão"]
  D --> E{"Funcionou?"}
  E -->|não| F["Voltar atrás"]
  E -->|sim| G["Publicar para a organização<br/>ou levar o pacote para produção"]
```

- **Teste primeiro fora de produção.** Desenhe e simule no ambiente de
  testes; os desenhos publicados viajam no pacote de configuração
  (seção `disenos`, veja o [manual de ambientes](../ambientes.md)).
- **Uma mudança por vez**, com uma observação que diga por quê (aparece em Versões).
- **Comece por um armazém** e publique para toda a organização quando já
  tiver funcionado no galpão.
- **Não remova leituras físicas**, a menos que tenha outra forma de comprovar o
  correto; se fizer isso, o motivo fica na auditoria.
- **Cuide da contagem de passos**: cada tela a mais se paga em cada tarefa.
  Prefira pôr os dados raros atrás de **Mais dados**.
- **Nomes**: fluxos novos `x_` + o que fazem, em minúsculas
  (`x_recibir_frio`, `x_mover_a_cuarentena`); macros com verbo e objeto
  (`recibir_y_acomodar`); textos de comandos com verbo no início ("Mover
  unidades", "Informar falta"). Um nome novo nunca reutiliza o de um
  fluxo que já existe. Os comandos em código seguem `modulo.accion` em
  inglês (manual técnico 17.1).
- **Ative a aprovação** (`flows.publish_requires_approval`) quando várias
  pessoas desenham.

---

## 13. Integrações e migração

![Migração](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/migracion.png?raw=true)

### 13.1 Migração por arquivo

```mermaid
flowchart TD
  A(["Migração: escolher o passo"]) --> B["Baixar a planilha modelo"]
  B --> C["Enviar o arquivo"]
  C --> D{"Colunas conhecidas?"}
  D -->|não| E["É recusado ou se salva<br/>um mapeamento de colunas"]
  E --> C
  D -->|sim| F["Criar lote e validar:<br/>cada linha em simulação"]
  F --> G{"Linhas com erro?"}
  G -->|sim| H["Corrigir o arquivo"]
  H --> C
  G -->|não| I["Aplicar"]
  I --> J{"É estoque inicial?"}
  J -->|sim| K["Outra pessoa aprova"]
  J -->|não| L(["Aplicado"])
  K --> L
  L -.->|Reverter, com aprovação| M(["Movimentações inversas; arquiva<br/>e cancela o que foi carregado"])
```

**Dados → Migração**. Ordem: armazéns → depositantes → parceiros → classes → zonas →
endereços → itens → regras de ressuprimento → estoque inicial → ASN →
pedidos (`view.import_plan`).

1. Baixe a planilha modelo em Excel ou CSV do passo (sai do mesmo esquema que valida
   o comando: não fica defasada).
2. Envie o arquivo; colunas desconhecidas são recusadas. Se o seu arquivo tem outros
   cabeçalhos, salve o mapeamento com `import.column_map_save` para reutilizá-lo.
3. **Criar lote e validar** (`import.create`): cada linha roda em simulação.
4. **Aplicar** (`import.apply`); o estoque inicial é aprovado por outra pessoa.
5. **Reverter** (`import.revert`, com aprovação): devolve o estoque com
   movimentações inversas, arquiva itens e endereços e cancela pedidos.

Detalhes: [`docs/migracion.md`](../../migracion.md).

### 13.2 Sistemas externos

```mermaid
flowchart TD
  A(["endpoint.create: assinatura e nome<br/>da variável do segredo"]) --> B["mapping.publish e mapping.test"]
  B --> C["webhook.subscribe"]
  C --> D(["Chegam mensagens"])
  D --> E{"Assinatura válida e mensagem nova?"}
  E -->|não| F["Recusada ou devolve<br/>o resultado original"]
  E -->|sim| G{"Há mapeamento e dados mestres?"}
  G -->|não| H["Requer revisão"]
  H --> I["Corrigir mapeamento ou cadastrar<br/>e reprocessar"]
  I --> G
  G -->|sim| J(["Executa um comando"])
```

![Integrações](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/integraciones.png?raw=true)

1. `endpoint.create`: código, nome, se exige assinatura e o **nome da
   variável de ambiente** onde fica o segredo (`secretEnv`; o segredo nunca
   vai no banco nem no repositório), chave de API e, para EDI, os ID X12.
2. `mapping.publish`: como cada tipo de mensagem é convertido em um comando
   (versionado); `mapping.test` o testa com um exemplo. EDI pronto:
   `mapping.install_x12_defaults` (940 pedido, 943 aviso de chegada).
3. `webhook.subscribe`: para onde avisar cada evento, em JSON ou X12 (944, 945,
   856, 846).
4. **Dados → Integrações** mostra cada mensagem com seu status e o comando
   que gerou; uma que falhou é reprocessada (`integration.reprocess`) depois de
   corrigir o mapeamento ou cadastrar o item.

Detalhes: [`docs/integraciones.md`](../../integraciones.md).

### 13.3 Equipamentos externos: registrar, testar e trocar o token

```mermaid
flowchart TD
  A(["device.register: armazém, código,<br/>tipo e protocolo"]) --> B{"A configuração traz<br/>senhas ou chaves?"}
  B -->|sim| X["É recusado: vão no gateway"]
  B -->|não| C["Token aad_ uma única vez:<br/>copiá-lo para o gateway ou equipamento"]
  C --> D["Testar: até 10 s"]
  D --> E{"Resultado"}
  E -->|respondeu| F(["Conectado"])
  E -->|não a recolheu| G["Conferir gateway ligado<br/>e token correto"]
  E -->|motivo do equipamento| H["Resolver: por exemplo,<br/>sem etiquetas"]
  G --> D
  H --> D
  F -.->|token exposto ou troca de gateway| I["Trocar token, com ou sem carência"]
  F -.->|sorter, robô ou confirmação atrasada| J["Exceção: tratar e encerrar"]
  F -.->|baixa| K(["Arquivar: token inválido,<br/>ordens canceladas"])
```

Um **equipamento** é o que se conecta ao WMS de fora do app: leitor fixo ou
de anel, impressora de etiquetas, balança, leitor RFID, esteira ou sorter,
sistema de voz, módulo de luzes (pick-to-light) ou frota de robôs. Registrá-los
é da administração (permissão `device.manage`); a supervisão pode vê-los e
tratar suas exceções (`device.view`, `device.resolve`).

**Registrar um equipamento** (`device.register`):

1. Escolha o **armazém**, um **código** curto (por exemplo, `BAS-EMP-01`) e um
   nome que o pessoal do galpão reconheça ("Balança mesa 1 da embalagem").
2. Escolha o **tipo** (leitor, impressora, balança, RFID, esteira, sorter, voz,
   luzes, robôs ou outro) e **como se conecta** (protocolo: TCP, serial, MQTT,
   OPC UA, Modbus TCP, HTTP, VDA 5050…). Se você não souber o protocolo, o
   fornecedor do equipamento ou o técnico do gateway informam.
3. Configuração: só dados de conexão que não sejam segredos (IP, porta,
   rampa, modo). **Nunca** ponha senhas nem chaves: o sistema as
   recusa; elas vão nas variáveis de ambiente do gateway.
4. Opcional: **operador atribuído** (um leitor de anel ou a balança da sua
   mesa mandam o que leem para o coletor dessa pessoa), **estação** (o
   endereço onde está, por exemplo, `PACK-01`) e **gateway** (se um gateway
   conecta vários equipamentos com um só token).
5. Ao salvar, aparece o **token** do equipamento (começa com `aad_`). **Ele é
   mostrado uma única vez**: copie-o nesse momento para o gateway ou o equipamento. Se
   for perdido, não pode ser recuperado: troque-o.

**Testar.** O botão **Testar** da tela Equipamentos (e o passo 5 do
assistente) manda uma ordem de teste (`device.test`) e espera até 10
segundos pela resposta: "O equipamento respondeu: está conectado", ou diz se ele não
a recolheu (confira se o gateway está ligado e com o token correto), se
a recebeu mas não respondeu, ou o motivo que o equipamento deu (por exemplo, uma
impressora "sem etiquetas"). O teste de uma impressora pergunta o status dela; não
imprime.

**Trocar o token** (`device.rotate_token`): quando você troca de gateway, alguém
viu o token ou por calendário (recomendado: a cada 6 meses). Com
`graceMinutes: 0`, o token anterior deixa de valer na hora; com, por
exemplo, `graceMinutes: 30`, o anterior continua por meia hora para trocá-lo sem
parar a operação. O novo também é mostrado uma única vez.

**Que equipamento cada lugar usa** (Configurações multinível, seção 7):

| Configuração | Para quê | Onde se define |
|---|---|---|
| `devices.print_on_pack_close` e `devices.label_printer` | Imprimir a etiqueta ao fechar a caixa, e em qual impressora | armazém, zona, estação (endereço) ou depositante |
| `devices.sorter` e `devices.sorter_lanes` | Sorter de saída e rampa por transportadora (`{"DHL": "3", "*": "9"}`; sem rampa vai para `EXC`) | armazém ou zona |
| `devices.light_module` | Luzes que acendem ao liberar a separação | zona ou endereço |
| `devices.robot_fleet` | Robôs que fazem o ressuprimento, o endereçamento e as movimentações que saem dessa zona | armazém ou zona |
| `devices.ack_timeout_seconds` | Quanto esperar até que um equipamento confirme uma ordem (120 s por padrão) | organização ou armazém |

**Exceções.** Se o sorter não conseguiu desviar uma caixa, um robô relata um
erro ou um equipamento não confirmou uma ordem a tempo, aparece uma exceção em
`view.device_exceptions` (e o evento `device.alert` para avisar por webhook).
Trate-a e encerre-a com o que foi feito (`device.exception_resolve`).

**Atividade.** `view.device_activity` mostra cada evento recebido e cada
ordem (na fila, enviada, confirmada, vencida) com seu resultado. Só aceita
acréscimos: ninguém pode alterá-la nem apagá-la.

**Dar baixa** (`device.archive`, com motivo): o token deixa de valer na
hora e suas ordens pendentes são canceladas. Nada é apagado.

**Etiquetas RFID de paletes.** Para que um portal RFID reconheça um palete
completo, grave o EPC dele no LPN com `lpn.epc_set`. Os itens com etiqueta
SGTIN-96 são reconhecidos sozinhos pelo GTIN (o mesmo código de barras do
item).

### 13.4 Equipamentos externos pela tela (leitores, impressoras, balanças, RFID, esteiras, voz, luzes, robôs)

```mermaid
flowchart LR
  A(["Dados → Equipamentos → Conectar"]) --> B{"Como se conecta?"}
  B -->|teclado, USB ou anel| C["No navegador do coletor,<br/>sem instalar nada"]
  B -->|impressora, balança de rede,<br/>RFID, esteira, voz, robôs| D["Assistente: registrar e<br/>gateway.yaml pronto"]
  B -->|sistema de outra marca| E["API de equipamentos com seu token"]
  D --> F["Testar"]
  E --> F
  F --> G(["Status: conectado,<br/>sem sinal ou arquivado"])
```

**Dados → Equipamentos** (consulta `view.devices`). O que cada ação faz está
em 13.3; aqui, onde ela está na tela.

- **Conectar um equipamento** abre um assistente de cinco passos pensado para
  pessoas não técnicas: o que é, como se conecta (perguntas simples que escolhem
  o protocolo), dados mínimos, registrar (o token é mostrado uma única vez e,
  se o equipamento usa gateway, o bloco de `gateway.yaml` pronto para copiar) e
  testar. O guia completo, com o que conferir quando algo falha, está em
  [Conectar um equipamento](../equipos/conectar-un-equipo.md). Os leitores como
  teclado, USB (WebHID) ou de anel (Web Bluetooth) e as balanças USB
  (WebSerial) se conectam no navegador do coletor ou do computador, sem
  instalar nada; os demais passam pelo gateway
  ([manual de equipamentos](../equipos/README.md)) ou, se forem sistemas de outra
  marca, pela API de equipamentos com seu token.
- A lista mostra o **status** de cada equipamento (*conectado* se mandou sinal nos
  últimos 2 minutos, *sem sinal*, *no navegador*, *arquivado*) e seu
  último sinal. **Ver** abre o detalhe com **Testar**, **Trocar token**,
  **Arquivar** e a **atividade recente** (`view.device_activity`): o que o
  equipamento mandou e as ordens que recebeu, com seu resultado.

Permissões: `device.view` para ver a tela e a atividade (vem no perfil de
supervisão); `device.manage` para conectar, testar, trocar o token e arquivar
(administração). Testar sem poder trocar o token nem arquivar não é uma permissão à parte:
se um supervisor de turno precisa testar equipamentos, peça à administração que
faça isso ou dê a ele `device.manage`, sabendo que também poderá trocar o token e arquivar.

### 13.5 Modo terminal: coletores com emulador VT100/VT220 (SSH ou telnet)

Muitos coletores robustos ou de modelos anteriores não rodam um navegador:
trazem um **emulador de terminal** (VT100/VT220, por telnet ou SSH) com
telas de 20×16, 16×8, 40×8 ou 80×24 caracteres e teclado físico. Para
eles existe o **modo terminal**: um serviço à parte que conversa com o WMS como
qualquer outro cliente e mostra a eles **os mesmos fluxos** que o coletor do
navegador. Não é preciso escolher: as duas formas convivem e cada coletor usa a
que puder.

- **Os mesmos fluxos.** O terminal lê os fluxos de `view.rf_flows` (os de
  fábrica, com suas mudanças de **Personalizar → Telas RF** e os que
  você publicar no **Editor de fluxos**) e decide cada passo com o mesmo
  motor que o coletor do navegador. Um fluxo novo aparece ao voltar ao menu.
- **As mesmas validações.** Cada comando passa pelo servidor com permissões,
  regras próprias (incluindo as que pedem um dado extra), auditoria e
  aprovações. Não há atalhos: o terminal é só mais um cliente.
- **Sem duplicar.** Cada comando leva sua chave de idempotência. Se o sinal
  cair no meio de uma tarefa, a sessão é guardada e a pessoa a retoma ao entrar
  de novo; um comando que ficou sem resposta é repetido com a mesma chave.

```mermaid
flowchart LR
  P1["Coletor com emulador<br/>VT100/VT220"] -->|"SSH criptografado, porta 2222"| T["Serviço terminal<br/>(perfil Docker terminal)"]
  P2["Coletor antigo sem SSH<br/>(só rede isolada)"] -.->|"telnet sem criptografia, desativado de fábrica"| T
  T -->|"API HTTP: entrar, consultas<br/>e comandos com idempotência"| W["Servidor do WMS"]
  B["Coletor com navegador (PWA)"] -->|"HTTPS"| W
  W --> DB[("Banco de dados")]
```

**1. Ligar o serviço.** Com Docker Compose:

```bash
docker compose --profile terminal up -d
docker compose logs terminal   # mostra a impressão digital da chave de host
```

Sem o perfil `terminal` nada sobe e nenhuma variável é pedida. Na
primeira vez é criada a **chave de host SSH** no volume `terminal-llaves`.
Anote a **impressão digital** que sai no log (`SHA256:…`): na primeira vez que
um coletor se conectar, o emulador dele vai mostrar essa impressão digital para você aceitar.
Se um dia o coletor avisar que a impressão digital mudou e ninguém trocou a chave, não
continue: pode ser um equipamento se passando pelo servidor.

Sem Docker: `pnpm --filter @almacen/terminal start` com as variáveis abaixo
(`TERMINAL_API_URL` aponta para o WMS).

**2. Configurar o coletor.** No emulador de terminal do coletor:

| Dado | Valor |
|---|---|
| Protocolo | **SSH** (SSH2). Telnet só se o coletor não tiver SSH (veja abaixo). |
| Host | O endereço do servidor onde o serviço terminal roda |
| Porta | `2222` (ou a que você puser em `TERMINAL_SSH_PUERTO`) |
| Usuário SSH | Qualquer um; ou o **perfil de tela**: `20x16`, `16x8`, `40x8` ou `80x24` |
| Senha SSH | Vazia, a menos que você defina `TERMINAL_SSH_CLAVE` (uma senha comum dos equipamentos) |
| Tipo de terminal | VT100 ou VT220 |
| Conjunto de caracteres | ASCII (ou UTF-8 se você ativou os acentos) |
| Leitor | Modo teclado com sufixo Enter (CR). O separador GS do GS1-128 é respeitado. |

Depois a pessoa entra **com seu usuário e senha do WMS** na
tela do terminal, igual ao navegador. A camada SSH só criptografa; se
você quer mais uma barreira para que ninguém de fora chegue a essa tela, defina
`TERMINAL_SSH_CLAVE`. Um usuário com segundo fator (MFA) digita seu código de
6 dígitos no terminal; a troca de senha obrigatória é feita uma vez
no navegador.

**3. Tamanho da tela.** Com `TERMINAL_PERFIL=auto` (de fábrica), usa-se o
tamanho que o coletor informa (o SSH o manda ao conectar; o telnet, com NAWS) e,
se não informar, 80×24. Se um coletor informar errado o tamanho, fixe-o com o
usuário SSH (`20x16`, `16x8`, `40x8`, `80x24`) ou, para todos, com
`TERMINAL_PERFIL`. A tela só manda o que muda: uma tecla são uns 15
bytes e uma mudança de passo uns 80 a 120, útil em enlaces lentos.

**4. Teclas.** De fábrica: F1 ajuda, F2 pular, F3 voltar, F4 sair, F5 mais
dados, F6 exceções, F7 idioma, F9 concluir contagem ou fechar recebimento, Ctrl-X
cancelar e Ctrl-L redesenhar, com atalhos Ctrl para coletores sem teclas de função (tabela
no [manual do usuário, 6.4](../usuario/estandar.md#64-coletores-com-tela-de-terminal-modo-texto)).
São aceitas as teclas de função do VT100 (`ESC O P`), do VT220 (`ESC [ 11 ~`) e
do console Linux. Para mudá-las:

```bash
TERMINAL_TECLAS="salir=F10,Ctrl-E;ayuda=F1"
```

O que você não mencionar fica igual. O serviço não inicia se uma tecla estiver
repetida, se for uma que o terminal usa (Enter, Tab, Apagar, Ctrl-S e Ctrl-Q
de pausa) ou se `salir` ficar sem tecla.

**5. Telnet (não recomendado).** O telnet manda tudo **sem criptografia**, senhas
incluídas. Vem **desativado**. Ative-o só para coletores que não têm SSH e
só em uma rede isolada (uma VLAN de coletores sem saída para outras redes):

```bash
TERMINAL_TELNET=true
TERMINAL_TELNET_PUBLICAR=0.0.0.0:2323   # de fábrica só escuta neste computador
```

Ao iniciar com telnet ativado, o log avisa com *ATENCION: telnet esta
ENCENDIDO*. Planeje trocar esses coletores por outros com SSH.

**6. Limites e tempos.** Todos os coletores do modo terminal chegam ao WMS
pelo endereço do serviço terminal, então o WMS os vê como um só:

- Aumente `RATE_LIMIT_PER_MINUTE` (de fábrica 600 por minuto por endereço): umas
  30 por coletor ativo. Com 40 coletores, 1200.
- Aumente `LOGIN_RATE_LIMIT` (de fábrica 20 acessos a cada 15 minutos por
  endereço): na troca de turno muita gente entra ao mesmo tempo. Com 40 pessoas, 60.
- A proteção contra adivinhar senhas não se perde: o serviço terminal
  limita as tentativas sem sucesso **por coletor** (`TERMINAL_INTENTOS_MAX`, 10 a cada
  15 minutos), derruba uma conexão após 5 falhas e o WMS continua bloqueando a
  conta após várias tentativas.

| Variável | De fábrica | O que faz |
|---|---|---|
| `TERMINAL_SSH_PUERTO` | 2222 | Porta SSH |
| `TERMINAL_PERFIL` | auto | `auto`, `20x16`, `16x8`, `40x8` ou `80x24` |
| `TERMINAL_ACENTOS` | false | `true` manda acentos e ñ (UTF-8); de fábrica, só ASCII |
| `TERMINAL_IDIOMA` | es-MX | Idioma com que o coletor começa, antes de alguém entrar: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT` ou `de`. Ao entrar, ele assume o da conta da pessoa (ou o da plataforma, veja [5.7](#57-idioma-da-plataforma-e-de-cada-pessoa)). Cada pessoa o muda com F7, e ele fica guardado na conta dela. Em chinês e japonês a tela é enviada em UTF-8 mesmo com `TERMINAL_ACENTOS` desativado |
| `TERMINAL_SONIDO` | true | Bipe (BEL) em erros e avisos |
| `TERMINAL_INACTIVIDAD_MIN` | 10 | Minutos sem teclas antes de fechar a conexão (0 = nunca) |
| `TERMINAL_RETOMA_MIN` | 30 | Minutos em que a tarefa em andamento fica guardada se o sinal cair; depois a tarefa é liberada e a sessão é encerrada |
| `TERMINAL_INTENTOS_MAX` | 10 | Tentativas de acesso sem sucesso por coletor a cada 15 minutos |
| `TERMINAL_TECLAS` | (vazia) | Mudanças de teclas |
| `TERMINAL_SSH_CLAVE` | (vazia) | Senha SSH comum dos equipamentos (opcional) |
| `TERMINAL_SSH_LLAVE` ou `TERMINAL_SSH_LLAVE_ARCHIVO` | arquivo no volume | Chave de host: em texto (gerenciador de segredos) ou arquivo fora do repositório |
| `TERMINAL_TELNET` | false | Ativa o telnet (sem criptografia) |
| `TERMINAL_TELNET_PUBLICAR` | 127.0.0.1:2323 | Onde o Docker publica a porta telnet |

**Antes de operar.** O modo terminal foi **testado só com simuladores**: um
cliente SSH de testes que pede telas de 20×16 e 80×24, e um cliente telnet
de 16×8 com NAWS, contra o servidor real. Antes de usá-lo no galpão, teste com
cada modelo de coletor: que aceite a impressão digital da chave, que o tamanho da
tela apareça completo, que as teclas F1, F3 e F4 (ou seus Ctrl) funcionem,
que o leitor mande Enter no final e que uma etiqueta GS1-128 preencha lote e
validade. Anote no registro de mudanças qual perfil e quais teclas cada
modelo usa.

---

## 14. Cobrança 3PL

```mermaid
flowchart LR
  A(["billing.rate_set: tarifas por cliente<br/>com data de início"]) --> B["Escolher cliente, armazém e período"]
  B --> C["billing.run"]
  C --> D["Sai do livro de movimentações<br/>e da foto diária do estoque"]
  D --> E(["Cobrança"])
  E -.->|rodar de novo| F["O já cobrado não se repete"]
  E -.->|tarifa nova| G["Não muda o já cobrado"]
```

![Cobrança 3PL](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cobro.png?raw=true)

1. Tarifas por cliente (depositante) com `billing.rate_set`: evento, tarifa,
   moeda (MXN por padrão) e data a partir da qual vale. Eventos:
   `receive_unit`, `receive_case`, `receive_pallet`, `putaway_unit`,
   `pick_unit`, `pick_line`, `pack_container`, `ship_order`,
   `storage_unit_day`, `return_unit`, `rma_received`, `rtv_order`,
   `vas_task`, `vas_unit`, `kit_unit`, `disposal_unit`.
2. **Análise → Cobrança 3PL**: escolha cliente, armazém e período e rode a
   cobrança (`billing.run`). Dá para rodar várias vezes: o que já foi cobrado não se
   repete, e uma tarifa nova não muda o que foi cobrado.
3. A cobrança sai do livro de movimentações; a armazenagem diária usa a foto
   do estoque de cada dia. Cada usuário só cobra os depositantes do seu
   alcance. Para exportá-la: relatório personalizado com fonte "cobrança 3PL".

---

## 15. Pátio e docas

```mermaid
flowchart LR
  A(["Áreas, vagas e docas"]) --> B["Configurações de chegada: sem agendamento,<br/>fora de horário, lacre, permanência"]
  B --> C["Agendamentos de doca"]
  C --> D{"Choca com outro agendamento<br/>na mesma doca?"}
  D -->|sim| E["É recusado"]
  D -->|não| F(["Agendado: a portaria<br/>o valida na chegada"])
```

![Pátio](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

**Pátio** (portaria e manobrista):
1. Áreas com `yard.area_create` (`entry`, `exit`, `parking`, `empty`,
   `wash`) e vagas com `yard.slot_create` (refrigeradas, se for o caso).
2. Docas com `yard.door_set` (entrada, saída ou ambas;
   refrigerada).
3. Configurações: chegada sem agendamento (`yard.walk_in_action`), fora de horário
   (`yard.off_window_action`), tolerâncias de adiantamento e atraso
   (`yard.appointment_early_minutes` 60, `yard.appointment_late_minutes` 30),
   lacre obrigatório no que chega carregado, alerta de permanência longa (48 h),
   tempo livre antes da estadia (2 h; também por transportadora).

**Docas** (**Operação → Docas**): agendamentos com `dock.schedule` (doca,
entrada ou saída, horário, minutos, transportadora, veículo e lacre esperados). São
recusados choques de horário na mesma doca. A política de chegadas sem
agendamento no recebimento é `inbound.appointment_policy`.

---

## 16. Mão de obra

```mermaid
flowchart LR
  A(["Turnos e motivos<br/>de tempo indireto"]) --> B["Padrões por tipo de tarefa"]
  B --> C["Tarefas e tempo indireto<br/>que o galpão registra"]
  C --> D(["Desempenho por pessoa<br/>e turno contra o padrão"])
  C -.->|registro mal feito| E["Anular com motivo"]
```

![Mão de obra](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

1. Turnos (`labor.shifts`) e motivos de tempo indireto
   (`labor.indirect_reasons`) em Configurações.
2. **Análise → Mão de obra → Padrões**: por armazém e tipo de tarefa
   (`pick`, `putaway`, `count`, `replenish`, `yard_move`…), segundos fixos,
   por unidade e por endereço visitado (`labor.standard_set`). O anterior é
   conservado para o histórico.
3. A tela mostra o desempenho por pessoa e turno contra o padrão, e
   o tempo indireto (reuniões, limpeza, espera), que o supervisor pode
   registrar ou anular com motivo.

---

## 17. Segurança, auditoria e backups

![Segurança](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/seguridad.png?raw=true)

### 17.1 Segurança

```mermaid
flowchart LR
  A(["Ações destrutivas seguidas"]) --> B{"Passa de SECURITY_DESTRUCTIVE_MAX<br/>na janela?"}
  B -->|não| C(["Continua"])
  B -->|sim| D["Usuário congelado e alerta"]
  D --> E["Revisar em Segurança"]
  E --> F{"Legítimo?"}
  F -->|sim| G(["user.unfreeze"])
  F -->|não| H(["Trocar credenciais e revisar:<br/>OPERACION.md"])
```

- **Administração → Segurança**: alertas de atividade incomum, sessões
  congeladas e chaves de API. Um alerta é encerrado com
  `security_alert.resolve`.
- Se alguém faz ações destrutivas demais em sequência
  (`SECURITY_DESTRUCTIVE_MAX` em `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`), o
  usuário é congelado e há aviso; é descongelado com `user.unfreeze`.
- O app não pode apagar: confira em **Segurança → Diagnóstico**
  (`GET /api/doctor`) que isso se confirme.
- Modelo de ameaças e guia de hardening:
  [`docs/seguridad.md`](../../seguridad.md) e `SECURITY.md`.

### 17.2 Auditoria

![Auditoria](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

Cada mudança fica no log com quem, quando, antes e depois, selada em
cadeia (cada registro leva o resumo do anterior). Em **Administração →
Auditoria → Verificar a cadeia** se detecta qualquer alteração feita
diretamente no banco. O perfil `auditor` vê tudo e não pode mudar nada.

### 17.3 Backups

```mermaid
flowchart LR
  A(["pg_dump diário"]) --> B["Cópia fora do servidor"]
  B --> C["Todo mês: restaurar em<br/>um banco de teste"]
  C --> D["pnpm check"]
  D --> E{"Cadeia, saldos e permissões ok?"}
  E -->|sim| F(["Backup testado"])
  E -->|não| G(["Investigar antes de<br/>confiar nesse backup"])
```

`docker compose --profile backup up -d` roda `pg_dump` diariamente. Teste
restaurar pelo menos uma vez por mês:

```bash
createdb almacen_prueba && pg_restore -d almacen_prueba respaldo.dump
DATABASE_URL=postgres://wms_app:...@host/almacen_prueba pnpm --filter @almacen/server check
```

`check` revisa a cadeia de auditoria, se os saldos batem com as
movimentações e se o app não consegue apagar. Também diz quantos erros não
resolvidos há na tela Erros.

### 17.4 Buscar um erro com o código de rastreamento

Quando algo falha, a tela (ou o coletor) mostra embaixo da mensagem um
**Código de rastreamento**, por exemplo, `4f3a9c1e`. Esse código junta tudo o que
aconteceu nessa ação: o comando, quem o fez, quanto tempo cada passo levou, os
eventos e trabalhos que saíram e o erro técnico.

```mermaid
flowchart TD
  A(["A pessoa vê um erro<br/>com seu código de rastreamento"]) --> B["Ela dita os 8 caracteres<br/>ou toca no código para copiá-lo"]
  B --> C["Administração → Erros:<br/>digite o código e Buscar"]
  C --> D{"Encontrou?"}
  D -->|vários começam igual| E["Escolha o completo<br/>na lista"]
  E --> F
  D -->|sim| F["Leia Falhas e Erro técnico:<br/>que comando, quem e por quê"]
  D -->|não| G(["Confira se é desta<br/>organização e dos últimos dias"])
  F --> H{"É uma recusa de negócio?<br/>(sem saldo, sem permissão)"}
  H -->|sim| I(["Explique à pessoa ou<br/>ajuste a regra ou a permissão"])
  H -->|não, é uma falha| J["Veja na tabela se se repete<br/>(contagem, primeira e última vez)"]
  J --> K["Passe o código para quem<br/>mantém o sistema"]
  K --> L(["Já corrigido: Resolver,<br/>com uma observação"])
```

Passo a passo:

1. Peça à pessoa o **Código de rastreamento** que saiu com o erro. Na
   web, ele vem em letra pequena embaixo da mensagem; ao tocá-lo, é copiado completo.
   No coletor, fica embaixo do erro em vermelho. Bastam os primeiros 8
   caracteres.
2. Entre em **Administração → Erros** (quem a vê tem a permissão
   `support.view`: administração e o perfil **Suporte técnico**).
3. Digite o código em **Código de rastreamento** e pressione **Buscar**. Também
   dá para abrir direto `/errores?rastreo=4f3a9c1e`.
4. Leia o detalhe:
   - **Falhas**: o comando que foi recusado e a mensagem que a pessoa viu.
   - **Erro técnico**: a mensagem do sistema quando foi uma falha (não uma
     recusa de negócio).
   - **Comandos**: o que foi executado, quem e quanto tempo levou.
   - **Passos e tempos**: quanto tempo cada parte levou (preparar, regra do
     comando, salvar). Serve quando a queixa é "está lento". Os passos ficam
     guardados por algumas horas na memória do servidor; se não estiverem mais lá, quem
     instalou pode guardá-los por mais tempo com OpenTelemetry
     ([manual técnico, 16.2](../tecnico/estandar.md#162-observabilidade)).
   - **Eventos** e **Trabalhos**: o que saiu depois para outros sistemas.
5. Na tabela **Erros agrupados**, o mesmo erro no mesmo lugar é uma
   só linha com quantas vezes aconteceu. Filtre por **Nível**: *Falhas* (o
   que não devia acontecer) ou *Recusas de negócio* (o sistema disse não de
   propósito: se uma se repete muito, talvez falte treinamento ou ajustar
   uma regra). Filtre por **Origem**: servidor, worker, web, coletor ou gateway
   de equipamentos (um leitor ou impressora que não abre).
6. Quando estiver corrigido, pressione **Resolver** e escreva o que foi feito. Se o
   erro voltar a acontecer, a linha volta sozinha.

O que **não** é guardado: o que a pessoa escreveu, senhas, tokens,
e-mails nem telefones. O registro e os erros são limpos antes de serem guardados.

---

## 18. Como pedir a uma IA que configure seu armazém

Configurar um armazém é, no fundo, escrever uma lista de comandos com seus
dados. Uma IA faz isso bem se você der três coisas: **o que você tem** (seu layout e
seus produtos), **que regras você quer** e **o catálogo exato** de comandos que
ela pode usar. Você mantém o controle porque tudo é simulado antes de salvar e
o que é grande pede aprovação de outra pessoa.

### 18.1 Dois caminhos

| Caminho | Para quê | Como |
|---|---|---|
| **Assistente integrado** (Análise → Assistente → "Propor uma ação") | Uma ação por vez ("crie a zona FRIO refrigerada em TDA") | Propõe **um** comando, **simula**-o e mostra o resultado; não salva nada. Você o executa em Comandos. Nunca lhe são oferecidos comandos destrutivos nem de usuários, perfis ou chaves. É ativado com `ai.enabled` e as permissões `ai.ask` / `ai.propose` (veja [`docs/ia.md`](../../ia.md)). |
| **Chat do assistente** (botão **Assistente** da barra, em qualquer tela) | Perguntar, receber orientação com os manuais, rastrear erros, propor ações e fluxos, testar cenários em testes | Cada ação é um cartão com um botão; em produção pede para digitar CONFIRMAR ou a aprovação de outra pessoa (`ai.prod_confirmation`). Provedor, privacidade e limites em **Configurações → Assistente de IA**. Tudo no [manual do chatbot](../chatbot.md), com [capturas de cada função](../chatbot.md#guia-com-capturas-cada-função-passo-a-passo). |
| **IA externa** (Claude, ChatGPT, um modelo local) | Toda a configuração inicial de um armazém | Você pede a lista de comandos em JSON ou as planilhas modelo de Migração preenchidas; você as simula e aplica. |

### 18.2 Exemplo real: o depósito dos fundos de uma loja de conveniência

**O que você dá à IA**: `docs/MAPA.md` (comandos e permissões), a lista de
configurações deste manual (seção 7.5) e a tabela de modelos de regras
(seção 9.8). Se ela puder ler arquivos, também `docs/openapi.json` (o esquema
exato de cada comando).

**A mensagem** (copie e troque pelos seus dados):

```text
Você é consultor de implantação de WMS. Vai configurar o almacen-abierto
usando SOMENTE os comandos de MAPA.md com os campos exatos de openapi.json.
Não invente comandos, campos nem valores de enum. Se faltar um dado, pergunte.

Meu armazém: depósito dos fundos de uma loja de conveniência, código TDA, nome
"Trastienda Sucursal Centro", Cidade do México.
- Estante de secos: 1 corredor (A), 3 porta-paletes, 4 níveis, 2 posições por nível.
- Geladeira de laticínios e frios: 1 corredor (F), 1 porta-paletes, 3 níveis, 2 posições.
- Estante de limpeza: 1 corredor (Q), 1 porta-paletes, 3 níveis, 2 posições.
- Doca de recebimento REC-01, preparação PREP-01, devoluções DEV-01.
Regras:
- Os químicos de limpeza nunca na mesma zona que os alimentos.
- O seco e o úmido não compartilham endereço.
- Perecíveis (classe PEREC) saem em FEFO e não são separados com menos de 3 dias de validade;
  o resto em FIFO.
- O refrigerado é recebido com temperatura de 0 a 4 °C; fora da faixa, é recusado.

Entregue-me uma lista JSON de { "command": ..., "input": ... } na ordem em que
devem ser executados e, no final, uma tabela com qual regra cada comando cobre.
```

**O que ela deve devolver** (resposta revisada contra os esquemas; é assim que fica
uma boa resposta):

```json
[
  { "command": "warehouse.create", "input": { "code": "TDA", "name": "Trastienda Sucursal Centro", "timezone": "America/Mexico_City" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "AND", "name": "Andén", "kind": "dock" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "AND", "code": "REC-01", "role": "receiving" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SAL", "name": "Preparación", "kind": "staging" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "SAL", "code": "PREP-01", "role": "staging" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "DEV", "name": "Devoluciones", "kind": "returns" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "DEV", "code": "DEV-01", "role": "returns" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SECOS", "name": "Anaquel de secos", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "SECOS", "role": "storage", "aisles": ["A"], "racks": 3, "levels": 4, "positions": 2, "kind": "shelf" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "FRIO", "name": "Refrigerador 0 a 4 °C", "kind": "cold" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "FRIO", "role": "storage", "aisles": ["F"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf", "temperatureClass": "refrigerated" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "QUIM", "name": "Limpieza", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "role": "storage", "aisles": ["Q"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf" } },
  { "command": "item_class.create", "input": { "code": "PEREC", "name": "Perecederos" } },
  { "command": "storage_group.create", "input": { "code": "ALIMENTO", "name": "Alimento", "category": "food_safety", "preferredZoneCodes": ["SECOS", "FRIO"] } },
  { "command": "storage_group.create", "input": { "code": "QUIMICO", "name": "Químico de limpieza", "category": "chemical", "preferredZoneCodes": ["QUIM"] } },
  { "command": "storage_group.create", "input": { "code": "SECO", "name": "Seco", "category": "moisture" } },
  { "command": "storage_group.create", "input": { "code": "HUMEDO", "name": "Húmedo", "category": "moisture" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "QUIMICO", "groupB": "ALIMENTO", "separation": "zone", "warehouseCode": "TDA", "note": "NOM-251-SSA1-2009 5.4.2" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "SECO", "groupB": "HUMEDO", "separation": "location", "warehouseCode": "TDA" } },
  { "command": "storage_group.restrict", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "groupCode": "QUIMICO", "mode": "only" } },
  { "command": "storage_group.assign", "input": { "groupCode": "HUMEDO", "targetKind": "item_class", "targetCode": "PEREC" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "TDA", "value": "FIFO" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "FEFO" } },
  { "command": "setting.set", "input": { "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "PEREC", "value": 3 } },
  { "command": "setting.set", "input": { "key": "inbound.require_temperature", "scopeKind": "item_class", "scopeCode": "PEREC", "value": true } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_range_c", "scopeKind": "item_class", "scopeCode": "PEREC", "value": { "min": 0, "max": 4 } } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_out_of_range_action", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "reject" } }
]
```

Repare em três coisas que uma boa resposta faz e uma ruim não: usa os
valores exatos dos enums (`cold`, `refrigerated`, `food_safety`), respeita
a ordem (a zona antes dos seus endereços, a classe antes das suas configurações) e
explica de onde sai cada regra. Faltam de propósito os itens e seus
grupos `SECO`, `ALIMENTO` e `QUIMICO`: eles são atribuídos quando as classes ou
famílias existirem, e a IA deve dizer isso em vez de inventá-las.

### 18.3 Simular e aplicar o que a IA propôs

```mermaid
flowchart TD
  A(["Proposta da IA"]) --> B{"Quanto é?"}
  B -->|alguns comandos| C["Comandos: Simular"]
  B -->|vários por API| D["Chave mínima e dryRun"]
  B -->|centenas| E["Planilhas modelo de Migração"]
  C --> F{"Passa na simulação?"}
  D --> F
  E --> F
  F -->|não| G["Corrigir ou pedir à IA<br/>que conserte"]
  G --> F
  F -->|sim| H(["Executar"])
  A -.->|regras próprias| I["Rascunho, simular e em teste:<br/>9.3"]
```

1. **Um por um, na tela**: **Administração → Comandos**, procure o
   comando e preencha o formulário com os valores do `input` (as listas e
   objetos são escritos em JSON, como no exemplo). Pressione **Simular (não
   salva)**; se passar, **Executar**.
2. **Tudo junto, por API**, com uma chave de API de permissões mínimas e
   vencimento curto (`apikey.create`; nunca dê à IA nem a um script uma
   chave com `*`). Primeiro em simulação:
   ```bash
   curl -s -X POST "$WMS_URL/api/commands/zone.create" \
     -H "Authorization: Bearer $WMS_LLAVE" -H "Content-Type: application/json" \
     -d '{"input":{"warehouseCode":"TDA","code":"FRIO","name":"Refrigerador 0 a 4 °C","kind":"cold"},"dryRun":true}'
   ```
   e, quando todos passarem, de novo sem `"dryRun": true`.
3. **Por arquivo**, para o que é massivo (centenas de itens ou endereços): peça
   à IA que preencha as **planilhas modelo de Migração** a partir da sua planilha
   de cálculo. A validação do lote roda cada linha em simulação, e o lote pode
   ser revertido.
4. As regras próprias que ela propuser, crie como **rascunho**, **simule**
   (seção 9.4) e deixe por alguns dias **em teste** antes de ativá-las.

### 18.4 Para mudar o código, não a configuração

Se o que você pede já não é configuração, mas uma função nova, o `AGENTS.md` na
raiz do repositório explica a qualquer assistente de código as regras que não
se quebram (tudo é um comando, o estoque se movimenta e não se edita, nada se
apaga) e pede que ele trabalhe na camada `local` para não mexer no núcleo.

---

## 19. Lista de partida

Antes de operar no primeiro dia:

- [ ] Senhas do `.env` trocadas; app conectado como `wms_app`; o diagnóstico diz que ele não pode apagar.
- [ ] MFA ativo para a administração (e para a supervisão, recomendado).
- [ ] Armazém com galpão, zonas, corredores, porta-paletes e endereços; a prévia da geração revisada.
- [ ] Doca de recebimento, preparação, expedição, devoluções e quarentena criadas.
- [ ] Depositantes, fornecedores, clientes e transportadoras.
- [ ] Classes, famílias e grupos; matriz de compatibilidade e restrições.
- [ ] Itens com medidas, peso, embalagens (TI × HI que bata) e códigos de barras.
- [ ] Configurações de recebimento, endereçamento, giro, embalagem e aprovações revisadas em **Configurações** com um SKU de teste.
- [ ] Usuários com perfis e alcance mínimos.
- [ ] Estoque inicial carregado por Migração e aprovado por outra pessoa; contagem de partida.
- [ ] Regras próprias simuladas e em teste; as que bloqueiam, ativadas com aprovação.
- [ ] Tema e telas RF do armazém.
- [ ] Backup diário ativo e uma restauração de teste feita.
