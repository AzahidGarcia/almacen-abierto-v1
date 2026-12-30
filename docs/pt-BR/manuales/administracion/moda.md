<!-- fuente: docs/manuales/administracion/moda.md df62da2c04e7 -->
# Manual de administração: moda, calçados e e-commerce

[Español](../../../manuales/administracion/moda.md) · [English](../../../en/manuales/administracion/moda.md) · [简体中文](../../../zh-CN/manuales/administracion/moda.md) · [日本語](../../../ja/manuales/administracion/moda.md) · **Português** · [Deutsch](../../../de/manuales/administracion/moda.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** variante de nicho do manual de administração para um centro de e-commerce de moda e calçados: o que se configura, com que valores e por quê (layout, grade de tamanhos, configurações, devoluções, regras próprias, campos e tema).
- **Vá direto para:** [0. Carregar o exemplo](#0-carregar-o-exemplo) · [2. Grade de tamanhos](#2-itens-a-grade-de-tamanhos) · [5. Regras próprias de moda](#5-regras-próprias-de-moda) · [9. O que ainda não cobre](#9-o-que-ainda-não-cobre-com-honestidade)

Variante de nicho do [manual padrão](estandar.md). Diz **o que se configura
em um centro de e-commerce de moda, com que valores e por quê**; os passos
gerais de cada tela estão no padrão.

Armazém de exemplo: **centro de e-commerce da marca fictícia "Paso Firme"**
(código `MOD`, tema **Pasarela**), que atende pedidos online de uma ou duas
peças. Produtos reais: calçados Flexi (o estilo 415306 café em 11 tamanhos
do 25 ao 30 com meios números, a botina 419409 e outros estilos), um sapato
Quirelli e calças Levi's 501 (fontes em `docs/procesos/nichos.md` §4.4).

![Estoque da Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 0. Carregar o exemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["Organização e usuário<br/>do nicho"]
  B --> C["Armazém MOD: posições, pulmão,<br/>grade de tamanhos e caixas de envio"]
  C --> D["Um dia de pedidos web, posição vazia,<br/>embalagem peça por peça e uma devolução"]
  D --> E(["Capturas e manual; o que está marcado<br/>como seu você adiciona depois"])
```

```bash
pnpm seed:nicho moda                # organização NICHO-MODA, usuário admin_moda
pnpm seed:nicho moda -- --completo  # 200 pedidos
```

Cada bloco diz se **vem no cenário** ou se **você adiciona**. As
capturas saem do cenário.

**O que muda em relação a um armazém padrão**

| Tema | Padrão | Moda e e-commerce |
|---|---|---|
| Item | Um SKU por produto | **Um SKU por estilo + cor + tamanho** (a grade): o estilo 415306 café são 11 SKU |
| Endereço de separação | Mistura permitida | **Um SKU por posição**, para não confundir tamanhos; percurso em **serpentina** |
| Pedidos | Poucos e grandes | Muitos, de **uma ou duas peças**, com horário de corte |
| Embalagem | Opcional, por quantidade | **Obrigatória** e **peça por peça** (escaneia-se cada par), na caixa de envio que couber |
| Devoluções | Poucas | Altas (24,4% em roupa online, segundo a NetSuite): RMA, inspeção e volta à posição |
| Lote e validade | Conforme o produto | Não se aplicam; a **coleção** e o estilo viajam como dados do item |

---

## 1. Layout: posições de separação e pulmão

![Endereços de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ubicaciones.png?raw=true)

*Vem no cenário.*

| Zona | kind | Endereços | Atributos | Por quê |
|---|---|---|---|---|
| `PICK` Separação peça por peça | pick | corredores `P1`, `P2`, 4 níveis × 3 posições, estante | `allowMixedItems: false`, percurso `serpentine` | Um SKU (um tamanho) por posição; o separador sobe por um corredor e desce pelo seguinte |
| `RES` Pulmão (caixas master) | storage | corredor `R1`, 3 níveis × 2 posições | tipo `case` | O que foi recebido da coleção espera em caixa |

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 10, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

Use a **Prévia** em **Gerar por intervalos** para ver que a sequência do
corredor `P2` corre ao contrário da de `P1`.

**Endereços fixos e ressuprimento (você adiciona).** Os tamanhos que mais vendem (26 a 28)
são dedicados à sua posição com mínimo e máximo, e o ressuprimento sai do pulmão:

```json
{ "warehouseCode": "MOD", "locationCode": "P1-01-02-02", "sku": "MOD-FX-415306-CAF-27", "minQty": 2, "maxQty": 6 }
```

(No cenário, o tamanho 27 fica em `P1-01-02-02`; confirme antes em
**Estoque**, porque um endereço fixo não pode ser definido em uma posição que guarda outro
item.)

---

## 2. Itens: a grade de tamanhos

![Regras de armazenagem de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas.png?raw=true)

### 2.1 Classes (vêm no cenário)

`MOD-CALZADO` e `MOD-ROPA`. Em moda convém, além disso, uma **família** comercial
(Calçados > Masculino > Casual) para relatórios de compras; as classes ficam
para comportamentos.

### 2.2 Um SKU por tamanho

Cada tamanho é seu próprio SKU, com seus dados de estilo, cor, tamanho e coleção.
É assim que o cenário o cadastra:

```json
{ "sku": "MOD-FX-415306-CAF-27", "description": "Flexi Sneaker casual hombre estilo 415306 café talla 27 (Par en caja individual)",
  "itemClassCode": "MOD-CALZADO", "baseUom": "PZA",
  "attributes": { "estilo": "415306", "color": "Café", "talla": "27", "ancho": "EEE", "corte": "sintético", "temporada": "Permanente" } }
```

Os `attributes` são livres e não são validados. Se você quer que **sejam validados e
apareçam como colunas em relatórios**, transforme-os em campos personalizados
(seção 6).

### 2.3 Catálogo de caixas de envio (vem no cenário)

| Código | Uso | Medidas internas | Peso máximo | Tara |
|---|---|---|---|---|
| `ECO-ZAP` | Um par | 36 × 24 × 14 cm | 5 kg | 0,25 kg |
| `ECO-MED` | Duas peças | 40 × 30 × 25 cm | 10 kg | 0,4 kg |

As medidas são política da demo (`carton.type_set`). `pack.suggest`
propõe a caixa por volume, medidas e peso.

### 2.4 Grupos (você adiciona, quando precisar)

A roupa e o calçado de couro absorvem odores e umidade. Se você adicionar limpador
de calçados em aerossol ou graxa:

1. Grupos `MOD-G-ABSORBE` (categoria `odor`) atribuído a `MOD-ROPA` e
   `MOD-CALZADO`, e `MOD-G-OLOR` (categoria `odor`) atribuído aos
   limpadores.
2. Regra `MOD-G-OLOR` ↔ `MOD-G-ABSORBE` = `adjacent` no armazém.
3. Se o limpador for aerossol inflamável (classe 2.1), também a classe de
   risco dele e o endereço apto (padrão §3.7).

---

## 3. Configurações

![Configurações de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ajustes.png?raw=true)

| Configuração | Nível | Valor | Por quê | Origem |
|---|---|---|---|---|
| `outbound.require_packing` | armazém `MOD` | `true` | Nada é expedido sem passar pela embalagem | cenário |
| `outbound.pack_scan_each` | armazém `MOD` | `true` | Escaneia-se cada par; não se digitam quantidades | cenário |
| `inbound.putaway_zone_codes` | armazém `MOD` | `["RES"]` | O que é recebido vai para o pulmão; a posição é abastecida por ressuprimento | cenário |
| `returns.window_days` | armazém `MOD` | `30` | Prazo para devolver | cenário |
| `ui.theme` | armazém `MOD` | tema Pasarela | Seção 7 | cenário |
| `returns.require_original_order` | armazém `MOD` | `true` (padrão) | Toda RMA sai de um pedido real | você adiciona (revisar) |
| `returns.restock_opened` | classe `MOD-CALZADO` | `true` | Par provado em casa com a caixa completa volta à posição | você adiciona |
| `returns.restock_opened` | classe `MOD-ROPA` | `false` | Peça de roupa aberta vai para inspeção, não direto para a posição | você adiciona |
| `outbound.pack_weight_check` | armazém `MOD` | `"warn"` | Muitas caixas de uma peça: avisar sem parar a linha | você adiciona |
| `count.event_triggers` | armazém `MOD` | `["empty_on_pick","pick_variance"]` | Contar a posição quando o separador a encontra vazia | você adiciona |

**Modelo de onda com horário de corte (você adiciona)**: os pedidos que entram
antes das 14:00 saem no mesmo dia, em carrinho de 6 pedidos.

```json
{ "warehouseCode": "MOD", "code": "WEB-CORTE", "name": "Tienda en línea, corte 14:00", "pickMethod": "cluster",
  "stagingLocationCode": "PREP-01", "customerCode": "MOD-TIENDA", "cutoffTime": "14:00", "clusterSize": 6, "maxOrders": 300 }
```

---

## 4. Devoluções

Diagrama de operação: [devoluções no manual do usuário de moda](../usuario/moda.md#9-devoluções-e-trocas-de-tamanho). Que configuração decide cada passo:

```mermaid
flowchart LR
  A(["Pacote do cliente"]) --> B{"Traz RMA?"}
  B -->|não| C{"returns.allow_without_rma"}
  C -->|desativada| X(["Não é recebido"])
  C -->|ativada| D
  B -->|sim| E{"Dentro de returns.window_days?"}
  E -->|não| F["Aprovação"]
  E -->|sim| D["Receber em DEV-01"]
  F --> D
  D --> G{"returns.inspection_required"}
  G -->|sim| H["Inspecionar"]
  G -->|não| I(["Voltar ao estoque"])
  H -->|aberta e returns.restock_opened<br/>desativada na sua classe| J(["Não volta à venda"])
  H -->|bom estado| I
```

![Devoluções de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

O cenário roda uma devolução completa: o cliente pediu outro tamanho,
cria-se a RMA (`rma.create` com motivo `TALLA`), o par chega a `DEV-01` em bom
estado e é inspecionado com destinação **voltar ao estoque** na sua posição. O que
você configura para que isso funcione:

| O quê | Onde |
|---|---|
| Prazo e validade da RMA | `returns.window_days`, `returns.rma_valid_days` |
| Se é inspecionado antes de voltar ao estoque | `returns.inspection_required` |
| Se uma peça aberta volta à venda | `returns.restock_opened` por classe |
| Receber sem RMA (pacote sem aviso) | `returns.allow_without_rma` (desativada: recomendado) |
| Endereço de devoluções | zona `DEV`, endereço `DEV-01` com uso `returns` |

---

## 5. Regras próprias de moda

Cada regra segue o ciclo do padrão: [rascunho, simular, em teste e ativar](estandar.md#93-criar-uma-regra-passo-a-passo). Onde cada uma atua:

```mermaid
flowchart LR
  A["Movimentação"] --> B["Tarefas"] --> C["Alocação"] --> D["Expedir"]
  R1["5.1 Roupa não no nível do piso"] -.-> A
  R3["5.3 Expresso primeiro"] -.-> B
  R4["5.4 Liquidação fora da loja"] -.-> C
  R2["5.2 Sem código de rastreio não sai"] -.-> D
```

![Regras próprias de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas-propias.png?raw=true)

*Você adiciona.* Ciclo do padrão (seção 9): rascunho → simular → em
teste → ativar.

### 5.1 A roupa não é guardada no nível do piso

```mermaid
flowchart LR
  A(["Mover ou endereçar roupa"]) --> B{"Nível 1 ou menos?"}
  B -->|sim| C(["Bloqueado com mensagem"])
  B -->|não| D(["É feito"])
```

O tecido absorve poeira e umidade do piso.

1. **Nova regra**, código `MOD-ROPA-PISO`, *Movimentação para um endereço*.
2. **Se…** (todas): `item.classes` contém `MOD-ROPA`; `location.level_num`
   menor ou igual a `1`.
3. **Então…**: *Bloquear* com mensagem.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "MOD-ROPA" },
                        { "field": "location.level_num", "op": "lte", "value": 1 } ] },
     "then": [ { "action": "block", "message": "{item.sku} es ropa y {location.code} está a nivel de piso: súbela al nivel 2 o más." } ] }
   ```
4. **Simular** com **movimentações** recentes: diz quantos endereçamentos das
   Levi's 501 ela teria barrado e em quais posições. Deixe-a **em teste** por uma
   semana e depois **Ativar** (pede aprovação porque bloqueia).

### 5.2 Nenhum pedido da loja virtual sai sem código de rastreio

```mermaid
flowchart LR
  A(["Expedir pedido de MOD-TIENDA"]) --> B{"Traz código de rastreio?"}
  B -->|sim| C(["Expedido"])
  B -->|não| D["Pede o código de rastreio"]
  D --> C
```

*Ao expedir*, pedir o código de rastreio se o comando não o trouxer:

```json
{ "code": "MOD-GUIA", "name": "Pedido web sin guía no sale", "hook": "ship.validate", "priority": 20,
  "scope": { "kind": "warehouse", "code": "MOD" },
  "definition": {
    "when": { "all": [ { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
                       { "field": "input.trackingNumber", "op": "not_exists" } ] },
    "then": [ { "action": "require_field", "field": "input.trackingNumber", "label": "Número de guía de la paquetería" } ] } }
```

Ao expedir vários pedidos juntos, a regra olha o primeiro da lista: em
e-commerce convém expedir pedido por pedido, cada um com seu código de rastreio (é assim
que o cenário faz).

### 5.3 Pedidos expressos primeiro

```mermaid
flowchart LR
  A(["Tarefa de separação"]) --> B{"Pedido com prioridade 1 ou 2?"}
  B -->|sim| C(["Prioridade 1"])
  B -->|não| D(["Sua prioridade normal"])
```

Os pedidos com prioridade 1 ou 2 (envio expresso) são separados antes:

```json
{ "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "pick" },
                     { "field": "order.priority", "op": "lte", "value": 2 } ] },
  "then": [ { "action": "set_priority", "value": 1 } ] }
```

Ponto *Atribuição de tarefas*. Simule com **tarefas abertas**.

### 5.4 O que foi separado para liquidação não é vendido a preço cheio

```mermaid
flowchart LR
  A(["Alocar pedido"]) --> B{"Cliente MOD-TIENDA?"}
  B -->|sim| C["Exclui a zona LIQ"]
  B -->|não| D["Todas as zonas"]
  C --> E(["Lote e endereço alocados"])
  D --> E
```

No fim da coleção, cria-se a zona `LIQ` e para lá se move o que vai para o
outlet. Esta regra impede que a loja virtual o pegue:

```json
{ "when": { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
  "then": [ { "action": "exclude_locations", "where": { "zones": ["LIQ"] } } ] }
```

Ponto *Ordem de alocação na separação*. A simulação com **pedidos abertos**
mostra quais linhas pegavam um par de `LIQ` e de onde sairiam com a regra.

---

## 6. Campos e relatórios

![Campos de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/campos.png?raw=true)

*Você adiciona.*

| Entidade | Código | Tipo | Para quê |
|---|---|---|---|
| Item | `estilo` | texto, obrigatório | Agrupar os tamanhos de um estilo |
| Item | `talla` | texto | Tamanho MEX (25, 25.5…) ou de roupa |
| Item | `temporada` | lista: Permanente, Otoño-Invierno 2026, Primavera-Verano 2027 | Liquidação e relatórios |
| Pedido | `canal` | lista: Loja própria, Marketplace | Medir devoluções por canal |
| Pedido | `regalo` | sim/não | Embalagem sem preço |

```json
{ "entity": "item", "code": "temporada", "label": "Temporada", "dataType": "list",
  "options": ["Permanente", "Otoño-Invierno 2026", "Primavera-Verano 2027"] }
```

Para passar os `attributes` que os itens já têm para campos validados:
**Preencher ou corrigir valores** um por um, ou por Migração com a coluna
`customFields.estilo`.

![Relatórios de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reportes.png?raw=true)

**"Estoque por estilo e tamanho"**: fonte *Estoque*; colunas `estilo`,
`talla`, SKU, Endereço, Disponível; agrupar por `estilo` e `talla` com soma
de Disponível. Mostra num relance a grade quebrada (tamanhos zerados).

**"Devoluções do mês"**: fonte *Movimentações*; filtro *Tipo* igual a
`return`; agrupar por SKU com soma de Quantidade.

---

## 7. Tema Pasarela

![Aparência Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/apariencia.png?raw=true)

*Vem no cenário.* Ameixa e coral sobre marfim, letra geométrica e
cantos bem arredondados:

```json
{ "preset": "pasarela", "brandName": "Paso Firme", "primary": "#6d2851", "accent": "#d9485f",
  "background": "#faf6f3", "surface": "#ffffff", "text": "#24141d", "nav": "#3f1430",
  "font": "geometrica", "radius": 14, "density": "comfortable", "fontScale": 1 }
```

A embalagem peça por peça é feita em tablet, na mesa de embalagem:

![Embalagem na Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/tableta/empaque.png?raw=true)

**Tela RF de separação só com leitura (você adiciona)**: em
**Personalizar → Telas RF**, para o armazém `MOD`:

```json
[ { "flow": "pick", "title": "Surtir pieza", "requireScan": true,
    "steps": [ { "field": "locationCode" }, { "field": "sku" } ] } ]
```

---

## 8. O que o sistema barra no dia de exemplo

| Exceção | O que o sistema faz | Configuração que causa isso |
|---|---|---|
| O separador chega à posição do tamanho 27 e ela está vazia | `pick.location_empty`: pede contagem da posição e realoca a partir do pulmão | contagem por evento; alocação a partir da armazenagem |
| Escaneia-se um tamanho 30 que não é do pedido | Recusa a peça ao embalar | embalagem peça por peça |
| Cliente devolve por tamanho | RMA, inspeção e volta à sua posição | configurações de devoluções |

## 9. O que ainda não cobre (com honestidade)

- O estilo como entidade pai: cadastrar a grade de tamanhos de uma vez
  e ver o estoque por estilo sem montar relatório.
- Roupas penduradas (endereço de cabide e conversão pendurado/dobrado).
- Liquidação por coleção em um só passo (marcar e mover tudo de uma
  coleção).
- As regras próprias ainda não leem os campos personalizados do pedido
  (`canal`, `regalo`): eles servem para registro e relatórios.
