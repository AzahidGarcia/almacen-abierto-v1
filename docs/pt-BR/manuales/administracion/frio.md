<!-- fuente: docs/manuales/administracion/frio.md 37cffc928ae7 -->
# Manual de administração: cadeia fria (refrigerados e congelados)

[Español](../../../manuales/administracion/frio.md) · [English](../../../en/manuales/administracion/frio.md) · [简体中文](../../../zh-CN/manuales/administracion/frio.md) · [日本語](../../../ja/manuales/administracion/frio.md) · **Português** · [Deutsch](../../../de/manuales/administracion/frio.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** variante de nicho do manual de administração para um frigorífico de alimentos: o que se configura, com que valores e por quê (duas câmaras, famílias, configurações por família, qualidade, regras próprias, campos e tema).
- **Vá direto para:** [0. Carregar o exemplo](#0-carregar-o-exemplo) · [3. Configurações por família](#3-configurações-por-família) · [5. Regras próprias de cadeia fria](#5-regras-próprias-de-cadeia-fria) · [9. O que ainda não cobre](#9-o-que-ainda-não-cobre-com-honestidade)

Variante de nicho do [manual padrão](estandar.md). Diz **o que se configura
em um frigorífico de alimentos, com que valores e por quê**; os passos
gerais de cada tela estão no padrão.

Armazém de exemplo: **frigorífico da marca fictícia "Cumbre Fría"** (código
`CFR`, tema **Glaciar**), que abastece uma loja e uma cozinha industrial.
Produtos reais: leite Lala de 1 L, iogurte Yoplait de 1 kg, queijo Oaxaca
Lala de 400 g, vegetais congelados La Huerta de 500 g, nuggets e peito de
frango Bachoco (fontes em `docs/procesos/nichos.md` §4.3).

![Estoque da Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true)

---

## 0. Carregar o exemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Organização e usuário<br/>do nicho"]
  B --> C["Armazém CFR: câmaras, famílias,<br/>itens e configurações por família"]
  C --> D["Um dia com temperatura fora da faixa,<br/>congelado morno e perda"]
  D --> E(["Capturas e manual; o que está marcado<br/>como seu você adiciona depois"])
```

```bash
pnpm seed:nicho frio                # organização NICHO-FRIO, usuário admin_frio
pnpm seed:nicho frio -- --completo
```

Cada bloco diz se **vem no cenário** ou se **você adiciona**. As
capturas saem do cenário.

**O que muda em relação a um armazém padrão**

| Tema | Padrão | Cadeia fria |
|---|---|---|
| Endereços | Mistura permitida | **Um item e um lote por palete**, para que o FEFO seja exato |
| Temperatura | Ambiente | Duas câmaras: **0 a 4 °C** e **-18 °C ou menos**; um congelado nunca vai para a refrigeração nem o contrário |
| Recebimento | Sem temperatura | **Temperatura por linha**: refrigerado morno é recusado; congelado morno entra **bloqueado** e a qualidade emite o parecer |
| Giro | FIFO | **FEFO** com validade mínima diferente por família (laticínios 5 dias, cárneos 3, congelados 30) |
| Unidade | Unidade | O frango fresco **por quilo**, com decimais |
| Perda | Ocasional | Diária, por vencimento, com motivo |

Base normativa (resumo de `docs/procesos/nichos.md` §3.2): NOM-251-SSA1-2009 (norma sanitária mexicana),
refrigeração a 7 °C no máximo (5.5.2), congelamento que mantenha o
produto congelado (5.5.3), termômetro ou registrador visível (5.2.5), registro
de temperaturas (6.6.1), critério de recusa ao receber: refrigerados acima de
4 °C e congelados com sinais de descongelamento (5.6.7 e tabela 1), e
separar produto processado de não processado (5.5.5).

---

## 1. Layout: duas câmaras

![Endereços de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

*Vem no cenário.*

| Zona | kind | Endereços | Atributos |
|---|---|---|---|
| `REF` Câmara de refrigeração 0 a 4 °C | cold | corredores `F1`, `F2`, 2 níveis × 2 posições | `pallet_single`, `refrigerated`, `allowMixedItems: false`, `allowMixedLots: false` |
| `CON` Câmara de congelamento -18 °C | cold | corredor `C1`, 2 níveis × 2 posições | `pallet_single`, `frozen`, sem misturas |
| `CON` | | `C-CUA` quarentena congelada; `C-MERMA` perda congelada | `frozen` |

```json
{ "warehouseCode": "CFR", "zoneCode": "REF", "role": "storage", "aisles": ["F1", "F2"],
  "racks": 8, "levels": 2, "positions": 2, "kind": "pallet_single",
  "temperatureClass": "refrigerated", "allowMixedItems": false, "allowMixedLots": false }
```

A quarentena e a perda também são congeladas: um congelado bloqueado continua
sendo um congelado enquanto a qualidade decide.

Com `location.enforce_temperature_class` ativada (valor padrão), o
cenário mostra o erro típico: o operador de empilhadeira quer deixar os
vegetais congelados em `F2-01-01-01` "porque estava mais perto da doca" e o
sistema recusa ("FRI-LAHUERTA-COMB-500 é congelado e o endereço
F2-01-01-01 é refrigerado").

---

## 2. Famílias, grupos e itens

![Regras de armazenagem de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas.png?raw=true)

### 2.1 Classes (vêm no cenário)

| Classe | Pai | Itens |
|---|---|---|
| `CFR-REFRIG` Refrigerados | — | — |
| `CFR-LACTEO` Laticínios | `CFR-REFRIG` | Leite Lala, Yoplait, queijo Oaxaca |
| `CFR-CARNE` Cárneos frescos | `CFR-REFRIG` | Peito e filé Bachoco por quilo |
| `CFR-CONG` Congelados | — | Vegetais La Huerta, nuggets Bachoco, peito congelado |

### 2.2 Item por quilo

O peito fresco é guardado e contado em quilos (unidade base `KG`), e
separado com decimais (um pedido de 10,5 kg):

```json
{ "sku": "FRI-BACHOCO-PECHUGA-KG", "description": "Bachoco Pechuga de pollo fresca (Por kilo)",
  "itemClassCode": "CFR-CARNE", "baseUom": "KG", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

Se preferir controlá-lo por unidade com peso real, use `catchWeight: true` com seu
peso nominal e a tolerância `item.catch_weight_tolerance_pct` (padrão §3.6).

### 2.3 Cru sempre abaixo do pronto para consumo (você adiciona)

Na câmara de refrigeração convivem frango cru e laticínios prontos para
consumo. O Food Code da FDA pede separar o cru de origem animal do
pronto para consumo, com o cru embaixo para que não pingue em cima.

1. **Grupos → Novo grupo**:
   ```json
   { "code": "CFR-G-CRUDO", "name": "Crudo de origen animal", "category": "food_safety" }
   { "code": "CFR-G-LISTO", "name": "Listo para comer", "category": "food_safety" }
   ```
2. **Atribuir**: `CFR-G-CRUDO` à classe `CFR-CARNE`; `CFR-G-LISTO` à classe
   `CFR-LACTEO`.
3. **Compatibilidade → Definir uma regra**, só para a zona `REF`:
   ```json
   { "groupA": "CFR-G-CRUDO", "groupB": "CFR-G-LISTO", "separation": "below",
     "warehouseCode": "CFR", "zoneCode": "REF", "note": "Crudo abajo de listo para comer (Food Code); NOM-251 5.5.5" }
   ```
4. Ao salvar, a tela avisa se hoje há frango acima de algum laticínio; a
   seção **Estoque fora da regra** o lista para movê-lo.

Resultado: endereçar peito no nível 2 de uma coluna que tem iogurte no
nível 1 é recusado; no nível 1, passa.

---

## 3. Configurações por família

![Configurações de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true)

A chave deste nicho é que **cada família decide sua faixa, sua ação e sua
validade mínima**. Em **Configurações**, escreva `FRI-BACHOCO-NUGGETS-500` e depois
`FRI-LALA-ENTERA-1L`: a coluna **origem** muda entre `CFR-CONG` e
`CFR-LACTEO`.

| Configuração | Nível | Valor | Por quê | Origem |
|---|---|---|---|---|
| `outbound.allocation_strategy` | armazém `CFR` | `"FEFO"` | Sai primeiro o que vence primeiro | cenário |
| `inbound.putaway_strategy` | armazém `CFR` | `["empty_location"]` | Um lote por palete: sempre para posição vazia | cenário |
| `inbound.putaway_zone_codes` | classe `CFR-REFRIG` | `["REF"]` | O refrigerado para a sua câmara (Laticínios e Cárneos herdam) | cenário |
| `inbound.putaway_zone_codes` | classe `CFR-CONG` | `["CON"]` | O congelado para a sua | cenário |
| `inbound.temperature_range_c` | classe `CFR-REFRIG` | `{"min":0,"max":4}` | Critério de recusa da NOM-251 | cenário |
| `inbound.temperature_out_of_range_action` | classe `CFR-REFRIG` | `"reject"` | Laticínio ou frango morno não entra | cenário |
| `inbound.temperature_range_c` | classe `CFR-CONG` | `{"min":-30,"max":-15}` | Congelado | cenário |
| `inbound.temperature_out_of_range_action` | classe `CFR-CONG` | `"quarantine"` | Congelado morno entra **bloqueado**; a qualidade procura cristais de gelo | cenário |
| `outbound.min_remaining_shelf_life_days` | classe `CFR-LACTEO` | `5` | Validade mínima para o cliente | cenário |
| `outbound.min_remaining_shelf_life_days` | classe `CFR-CARNE` | `3` | | cenário |
| `outbound.min_remaining_shelf_life_days` | classe `CFR-CONG` | `30` | | cenário |
| `ui.theme` | armazém `CFR` | tema Glaciar | Seção 7 | cenário |
| `inbound.require_temperature` | classes `CFR-REFRIG` e `CFR-CONG` | `true` | Que não se receba sem medir | você adiciona |
| `lpn.allow_mixed_lots` | armazém `CFR` | `false` | Palete de um lote | você adiciona |
| `outbound.over_pick_tolerance_pct` | classe `CFR-CARNE` | `3` | Por quilo nunca dá exato: até 3% a mais é aceito | você adiciona |
| `inventory.require_reason_catalog` | armazém `CFR` | `true` | Toda perda com um motivo do catálogo | você adiciona |

Para a última, cadastre o motivo de perda por vencimento antes de
ativá-la:

```json
{ "code": "CADUCIDAD", "category": "shrinkage", "direction": "out", "requiresApproval": false, "warehouseCode": "CFR" }
```

---

## 4. Qualidade e aprovações

```mermaid
flowchart TD
  A(["Congelado morno"]) --> B["quarantine em CFR-CONG:<br/>entra bloqueado em C-CUA"]
  B --> C["receipt.inspection_decide<br/>por alguém que não recebeu"]
  C --> D{"Parecer"}
  D -->|rejeitado| E(["Avariado: destruição<br/>com aprovação"])
  D -->|aprovado| F(["Endereçamento para a câmara"])
  G(["Lote sem validade suficiente"]) --> H["Não é alocado"]
  H --> I["inventory.adjust shrinkage, CADUCIDAD"]
  I -->|passa do limite| J(["Aprovação"])
  K(["Falha de uma câmara"]) --> L(["inventory.hold_place por endereço"])
```

![Aprovações de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/aprobaciones.png?raw=true)

No cenário, o responsável pela qualidade usa o perfil Supervisão. O que ele faz
e onde se configura:

| Momento | Comando | Configuração |
|---|---|---|
| Nuggets chegam a -12 °C | Entram bloqueados em `C-CUA` com uma inspeção pendente | `temperature_out_of_range_action = quarantine` em `CFR-CONG` |
| A qualidade vê cristais de gelo | `receipt.inspection_decide` rejeitado, destinação avariado | quatro olhos: quem recebeu não decide |
| Leite que vence em 3 dias (pede 5) | Não é alocado; sai como perda `inventory.adjust` categoria `shrinkage`, motivo `CADUCIDAD` | validade mínima de `CFR-LACTEO`; limite de aprovação de ajustes |
| Falha de uma câmara | Bloquear o que há em cada endereço com `inventory.hold_place` | (falta bloquear uma zona inteira de uma vez; veja a seção 9) |

Se quiser um perfil próprio, copie **Supervisão** como "Qualidade" e deixe
`receipt.inspection_decide`, `inventory.hold_place`, `inventory.hold_release`,
`lot.hold`, `lot.release`, `disposal.create` e as consultas.

---

## 5. Regras próprias de cadeia fria

Cada regra segue o ciclo do padrão: [rascunho, simular, em teste e ativar](estandar.md#93-criar-uma-regra-passo-a-passo). Onde cada uma atua:

```mermaid
flowchart LR
  A["Receber"] --> B["Tarefas"] --> C["Alocação"]
  R1["5.1 Temperatura obrigatória"] -.-> A
  R2["5.2 Aviso no limite"] -.-> A
  R3["5.3 Endereçamento de frio primeiro"] -.-> B
  R4["5.4 Cozinha industrial: 7 dias"] -.-> C
```

![Regras próprias de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas-propias.png?raw=true)

*Você adiciona.* O ciclo é o do padrão (seção 9): rascunho →
simular → em teste → ativar.

### 5.1 Temperatura obrigatória ao receber

```mermaid
flowchart LR
  A(["Receber refrigerado ou congelado"]) --> B{"Traz temperatura?"}
  B -->|sim| C(["Segue para a revisão da faixa"])
  B -->|não| D{"Status da regra"}
  D -->|em teste| E(["Só avisa: teria pedido o dado"])
  D -->|ativa| F["O coletor pede a temperatura"]
  F --> C
```

Modelo **Temperatura obrigatória para refrigerados** (refrigerados e
congelados), código `CFR-TEMP`, aplicado ao armazém `CFR`:

```json
{ "template": "temperatura_al_recibir", "code": "CFR-TEMP", "scope": { "kind": "warehouse", "code": "CFR" } }
```

Faz o mesmo que `inbound.require_temperature`, mas como regra: serve para
testar por alguns dias (em teste só avisa) antes de torná-la obrigatória.

### 5.2 Aviso quando a temperatura está no limite

```mermaid
flowchart LR
  A(["Receber refrigerado"]) --> B{"3,5 °C ou mais?"}
  B -->|não| C(["Sem aviso"])
  B -->|sim| D(["É recebido com aviso:<br/>confira o registrador"])
```

Um laticínio a 3,8 °C entra (a faixa é de 0 a 4), mas convém conferir o
registrador do caminhão. Regra nova:

1. **Nova regra**, código `CFR-LIMITE`, **Quando é verificada**: *Ao receber*.
2. **Se…** (todas): `item.classes` contém `CFR-REFRIG`; `input.temperatureC`
   maior ou igual a `3.5`.
3. **Então…**: *Só advertir*.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "CFR-REFRIG" },
                        { "field": "input.temperatureC", "op": "gte", "value": 3.5 } ] },
     "then": [ { "action": "warn", "message": "{item.sku} llegó en el límite de temperatura: revisa el registrador del camión." } ] }
   ```
4. **Simular** com **recebimentos** recentes: diz quantas linhas teriam
   avisado. Como só adverte, a ativação não pede aprovação.

### 5.3 O endereçamento de frio vem primeiro

```mermaid
flowchart LR
  A(["Uma tarefa é criada"]) --> B{"Endereçamento de refrigerado<br/>ou congelado?"}
  B -->|sim| C(["Prioridade 1"])
  B -->|não| D(["Sua prioridade normal"])
```

Na doca o produto esquenta: as tarefas de endereçamento de frio recebem a
prioridade mais alta.

```json
{ "code": "CFR-ACOMODO-1", "name": "Acomodo de frío primero", "hook": "task.assign", "priority": 10,
  "scope": { "kind": "warehouse", "code": "CFR" },
  "definition": {
    "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "putaway" },
                       { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] } ] },
    "then": [ { "action": "set_priority", "value": 1 } ] } }
```

Simule com **tarefas abertas**: mostra quais tarefas subiriam de prioridade.

### 5.4 A cozinha industrial pede 7 dias de validade

```mermaid
flowchart LR
  A(["Alocar pedido da cozinha"]) --> B["Validade mínima: a mais exigente<br/>entre família e cliente"]
  B -->|laticínios| C(["7 dias: vence o cliente"])
  B -->|congelados| D(["30 dias: vence a família"])
```

```json
{ "template": "cliente_fefo_dias", "code": "CFR-COCINA-7", "params": { "customerCode": "CFR-COCINAINDUSTRIALSUR", "minDays": 7 },
  "scope": { "kind": "warehouse", "code": "CFR" } }
```

Vence a validade mínima mais exigente: para os laticínios desse cliente valem 7
dias (mais que os 5 da família); para os congelados continuam 30.

---

## 6. Campos e relatórios

![Campos de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/campos.png?raw=true)

*Você adiciona.*

| Entidade | Código | Tipo | Para quê |
|---|---|---|---|
| Recebimento | `registrador_en_rango` | sim/não, obrigatório | O registrador do caminhão não marcou desvios |
| Recebimento | `placas` | texto | Placa do baú refrigerado |
| Recebimento | `temp_caja_c` | número, -30 a 30 | Temperatura do baú do caminhão ao abrir |
| Item | `vida_util_dias` | número | Vida útil de fábrica, para calcular o % de validade |

```json
{ "entity": "receipt", "code": "registrador_en_rango", "label": "Registrador del camión en rango", "dataType": "boolean", "required": true }
```

![Relatórios de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reportes.png?raw=true)

**"Temperaturas por recebimento"**: fonte *Recebimentos*; colunas Recebimento,
Fornecedor, SKU, Lote, Temperatura °C, Recebido e o campo
`registrador_en_rango`; ordem por data. É o registro que a NOM-251 pede
(6.6.1).

**"Perda por vencimento"**: fonte *Movimentações*; filtro *Motivo* igual a
`CADUCIDAD`; agrupar por SKU com soma de Quantidade; por mês.

---

## 7. Tema Glaciar

![Aparência Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/apariencia.png?raw=true)

*Vem no cenário.* Azul-gelo com ciano, letra geométrica e cantos
arredondados:

```json
{ "preset": "glaciar", "brandName": "Cumbre Fría", "primary": "#155e8a", "accent": "#0e7490",
  "background": "#eef5fa", "surface": "#ffffff", "text": "#0c1d2b", "nav": "#0b2a40",
  "font": "geometrica", "radius": 12, "density": "comfortable", "fontScale": 1 }
```

Na câmara se trabalha de luvas: deixe a densidade **confortável** e aumente o
tamanho da letra para 1,15× se os terminais forem pequenos. Assim fica o recebimento
com temperatura no terminal:

![Receber na Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true)

---

## 8. O que o sistema barra no dia de exemplo

| Exceção | O que o sistema faz | Configuração que causa isso |
|---|---|---|
| Iogurte a 9 °C | Recusa a linha; `receipt.refuse` motivo `temperature` | faixa e ação de `CFR-REFRIG` |
| Nuggets a -12 °C | Entram bloqueados; a qualidade dá o parecer de avariados | ação `quarantine` de `CFR-CONG` |
| Congelado para a câmara de refrigeração | Recusa o endereçamento | temperatura do endereço e do item |
| Leite com 3 dias de validade (pede 5) | Não é separado; sai como perda com motivo | validade mínima de `CFR-LACTEO` |

## 9. O que ainda não cobre (com honestidade)

- Registro contínuo da temperatura das câmaras (sensores) e alerta.
- Tempo máximo fora do frio entre a doca e a câmara.
- Ler o peso do código GS1-128 da caixa (lote e validade já são lidos).
- Bloquear tudo o que há em uma câmara de uma vez se o equipamento falhar: hoje é por
  endereço (`inventory.hold_place`).
- O campo `vida_util_dias` deste manual é informativo: nenhuma regra o
  usa ainda. Para exigir uma porcentagem de validade de um cliente, use
  `customer.rotation_set` com `minShelfLifePct`.
