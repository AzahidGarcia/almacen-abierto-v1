# Fluxos do coletor (referência gerada)

<!-- GERADO com "pnpm docs:generate". Não edite à mão: o CI verifica se está em dia. -->

> Traduzido com o catálogo do servidor (`apps/server/src/idiomas/`). O que ainda não tem tradução aparece em espanhol.

Estes são os fluxos de fábrica: os que o coletor roda enquanto não for publicado outro design com o Editor de fluxos. Cada diagrama sai do mesmo motor que o coletor usa (`apps/server/src/modules/rf-engine.ts`), então o que está desenhado é o que roda.

Como ler o diagrama: as caixas são telas, os losangos são condições (o passo só aparece se for cumprida), as caixas duplas são o comando que é enviado e as linhas tracejadas são exceções (não coincide, o servidor rejeita, botões como "Informar falta") ou repetições (próxima linha ou tarefa). Os atalhos são os de fábrica (configuração `ui.rf_speed`).

Quando uma organização publica um design próprio, a documentação dele é gerada ao publicar: consulte `view.flow_doc` ou o botão "Documentação" do Editor de fluxos. Veja o [manual de administração](../manuales/administracion/estandar.md) e o [manual técnico](../manuales/tecnico/estandar.md).

| Fluxo | Id | Comando | Telas |
|---|---|---|---|
| 📥 [Receber](#flujo-receive) | `receive` | `receipt.receive_line` | 11 |
| 🧱 [Receber palete](#flujo-receive-pallet) | `receive_pallet` | `receipt.receive_lpn` | 2 |
| ⛔ [Recusar na doca](#flujo-refuse) | `refuse` | `receipt.refuse` | 4 |
| ❓ [Item desconhecido](#flujo-receive-unknown) | `receive_unknown` | `receipt.receive_unknown` | 3 |
| 🏗️ [Endereçar palete](#flujo-putaway-pallet) | `putaway_pallet` | `putaway.confirm_lpn` | 3 |
| 🔬 [Inspecionar](#flujo-inspect) | `inspect` | `receipt.inspection_decide` | 6 |
| 📦 [Endereçar](#flujo-putaway) | `putaway` | `putaway.confirm` | 3 |
| 🛒 [Separar](#flujo-pick) | `pick` | `pick.confirm` | 5 |
| 🛒 [Separar no carrinho](#flujo-pick-cluster) | `pick_cluster` | `pick.confirm` | 5 |
| ➕ [Separei a mais](#flujo-pick-over) | `pick_over` | `pick.confirm` | 5 |
| 🕳️ [Endereço vazio](#flujo-pick-empty) | `pick_empty` | `pick.location_empty` | 2 |
| 💥 [Item avariado](#flujo-pick-damaged) | `pick_damaged` | `pick.damaged` | 4 |
| ↪️ [Separar de outro endereço](#flujo-pick-alternate) | `pick_alternate` | `pick.from_alternate` | 4 |
| 🔄 [Substituir item](#flujo-pick-substitute) | `pick_substitute` | `pick.substitute` | 5 |
| ↩️ [Desfazer separação](#flujo-pick-undo) | `pick_undo` | `pick.undo` | 2 |
| 🔁 [Ressuprir](#flujo-replenish) | `replenish` | `replenish.confirm` | 1 |
| 🔢 [Contar](#flujo-count) | `count` | `count.submit` | 3 |
| 🚚 [Receber transferência](#flujo-transfer-receive) | `transfer_receive` | `inventory.transfer_receive` | 5 |
| 🚚 [Carregar caminhão](#flujo-load) | `load` | `load.scan` | 1 |
| 🧱 [Montar palete](#flujo-lpn-build) | `lpn_build` | `lpn.build` | 6 |
| 📦 [Caixa no palete](#flujo-lpn-nest) | `lpn_nest` | `lpn.nest` | 2 |
| 🚜 [Mover palete completo](#flujo-lpn-move) | `lpn_move` | `lpn.move` | 2 |
| 🔒 [Fechar palete](#flujo-lpn-close) | `lpn_close` | `lpn.close` | 3 |
| 🪓 [Desmontar palete](#flujo-lpn-dismantle) | `lpn_dismantle` | `lpn.dismantle` | 2 |
| ↔️ [Mover](#flujo-move) | `move` | `inventory.move` | 5 |
| 🚛 [Portaria](#flujo-yard-check-in) | `yard_check_in` | `yard.check_in` | 8 |
| 🚚 [Mover carreta](#flujo-yard-move) | `yard_move` | `yard.move_confirm` | 4 |
| ↩️ [Receber devolução](#flujo-return-receive) | `return_receive` | `rma.receive_line` | 7 |
| 🔍 [Inspecionar devolução](#flujo-return-inspect) | `return_inspect` | `rma.inspect` | 8 |
| 🧩 [Levar componentes](#flujo-kit-stage) | `kit_stage` | `kit.stage` | 5 |
| 🎁 [Montar kit](#flujo-kit-build) | `kit_build` | `kit.build` | 3 |

<a id="flujo-receive"></a>

## 📥 Receber (`receive`)

Comando chamado no final: `receipt.receive_line` · permissão `receipt.receive_line` · repete sem sair.

Passo prévio (uma vez): Escaneie a doca → Aviso de chegada (ASN), se houver → Ordem de compra, se não houver ASN e abra com `receipt.open`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o item | `sku` | Escanear | — |
| 2 | Quantidade | `qty` | Capturar número | sugere o dado do item; sugerido: 1 |
| 3 | Unidade de medida (PZA, CAJA…), se não for avulsa | `uom` | Digitar | pode ser pulado; atrás de "Mais dados" |
| 4 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado; sugere o dado do item |
| 5 | Validade | `expiryDate` | Capturar data | só se o item controla validade; pode ser pulado; sugere o dado do item |
| 6 | Número de série | `serial` | Escanear | só se o item controla série; pode ser pulado |
| 7 | Etiqueta de palete (LPN) | `lpnCode` | Escanear | pode ser pulado; atrás de "Mais dados" |
| 8 | Temperatura °C | `temperatureC` | Capturar número | só se o item pede temperatura; pode ser pulado |
| 9 | Peso real (kg), se for de peso variável | `actualWeightKg` | Capturar número | só se o item é de peso variável; pode ser pulado |
| 10 | Quantas vêm avariadas | `damagedQty` | Capturar número | pode ser pulado; atrás de "Mais dados" |
| 11 | Motivo da avaria | `damageReason` | Escolher | só se damagedQty é maior que zero; pode ser pulado |

Ao terminar, diz: *Recebidas {qty} de {sku}[ lote {lotCode}][ no palete {lpnCode}][ ({damagedQty} avariadas)].*

```mermaid
flowchart TD
  inicio(["Toque em Recibir"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode ser pulado)"]
  previo2["Ordem de compra, se não houver ASN (pode ser pulado)"]
  previo_cmd[["Abra com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  p1["Capturar número: Quantidade · sugere o dado do item · sugerido: 1"]
  d2{"Tocou em 'Mais dados'?"}
  p2["Digitar: Unidade de medida (PZA, CAJA…), se não for avulsa · pode ser pulado · atrás de 'Mais dados'"]
  d3{"¿o item controla lote?"}
  p3["Escanear: Lote · pode ser pulado · sugere o dado do item"]
  d4{"¿o item controla validade?"}
  p4["Capturar data: Validade · pode ser pulado · sugere o dado do item"]
  d5{"¿o item controla série?"}
  p5["Escanear: Número de série · pode ser pulado"]
  d6{"Tocou em 'Mais dados'?"}
  p6["Escanear: Etiqueta de palete (LPN) · pode ser pulado · atrás de 'Mais dados'"]
  d7{"¿o item pede temperatura?"}
  p7["Capturar número: Temperatura °C · pode ser pulado"]
  d8{"¿o item é de peso variável?"}
  p8["Capturar número: Peso real (kg), se for de peso variável · pode ser pulado"]
  d9{"Tocou em 'Mais dados'?"}
  p9["Capturar número: Quantas vêm avariadas · pode ser pulado · atrás de 'Mais dados'"]
  d10{"¿damagedQty é maior que zero?"}
  p10["Escolher: Motivo da avaria · pode ser pulado"]
  comando[["Envia receipt.receive_line"]]
  fin(["Aviso verde: Recebidas «qty» de «sku» lote «lotCode» no palete «lpnCode» («damagedQty» avariadas)."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sim"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sim"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"sim"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"sim"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"sim"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"sim"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"sim"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"sim"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p10
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-receive-pallet"></a>

## 🧱 Receber palete (`receive_pallet`)

Comando chamado no final: `receipt.receive_lpn` · permissão `receipt.receive_line` · repete sem sair.

Passo prévio (uma vez): Escaneie a doca → Aviso de chegada (ASN), se houver → Ordem de compra, se não houver ASN e abra com `receipt.open`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a etiqueta do palete (LPN) | `lpnCode` | Escanear | — |
| 2 | Temperatura °C | `temperatureC` | Capturar número | pode ser pulado |

Ao terminar, diz: *Palete {lpnCode} recebido.*

```mermaid
flowchart TD
  inicio(["Toque em Recibir tarima"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode ser pulado)"]
  previo2["Ordem de compra, se não houver ASN (pode ser pulado)"]
  previo_cmd[["Abra com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie a etiqueta do palete (LPN)"]
  p1["Capturar número: Temperatura °C · pode ser pulado"]
  comando[["Envia receipt.receive_lpn"]]
  fin(["Aviso verde: Palete «lpnCode» recebido."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p1
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-refuse"></a>

## ⛔ Recusar na doca (`refuse`)

Comando chamado no final: `receipt.refuse` · permissão `receipt.receive_line` · repete sem sair.

Passo prévio (uma vez): Escaneie a doca → Aviso de chegada (ASN), se houver → Ordem de compra, se não houver ASN e abra com `receipt.open`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o item | `sku` | Escanear | — |
| 2 | Quantidade rejeitada | `qty` | Capturar número | — |
| 3 | Motivo | `reason` | Escolher | — |
| 4 | Observação | `note` | Digitar | pode ser pulado; atrás de "Mais dados" |

Ao terminar, diz: *Recusadas {qty} de {sku} ({reason}).*

```mermaid
flowchart TD
  inicio(["Toque em Rechazar en andén"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode ser pulado)"]
  previo2["Ordem de compra, se não houver ASN (pode ser pulado)"]
  previo_cmd[["Abra com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  p1["Capturar número: Quantidade rejeitada"]
  p2["Escolher: Motivo"]
  d3{"Tocou em 'Mais dados'?"}
  p3["Digitar: Observação · pode ser pulado · atrás de 'Mais dados'"]
  comando[["Envia receipt.refuse"]]
  fin(["Aviso verde: Recusadas «qty» de «sku» («reason»)."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sim"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p3
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-receive-unknown"></a>

## ❓ Item desconhecido (`receive_unknown`)

Comando chamado no final: `receipt.receive_unknown` · permissão `receipt.receive_line` · repete sem sair.

Passo prévio (uma vez): Escaneie a doca → Aviso de chegada (ASN), se houver → Ordem de compra, se não houver ASN e abra com `receipt.open`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie ou digite o que diz a etiqueta | `scannedCode` | Escanear | — |
| 2 | Quantidade | `qty` | Capturar número | — |
| 3 | Descreva a mercadoria (cor, marca, embalagem) | `description` | Digitar | — |

Ao terminar, diz: *Registradas {qty} de "{scannedCode}" como item desconhecido.*

```mermaid
flowchart TD
  inicio(["Toque em Artículo desconocido"])
  previo0["Escaneie a doca"]
  previo1["Aviso de chegada (ASN), se houver (pode ser pulado)"]
  previo2["Ordem de compra, se não houver ASN (pode ser pulado)"]
  previo_cmd[["Abra com receipt.open (uma vez)"]]
  p0["Escanear: Escaneie ou digite o que diz a etiqueta"]
  p1["Capturar número: Quantidade"]
  p2["Digitar: Descreva a mercadoria (cor, marca, embalagem)"]
  comando[["Envia receipt.receive_unknown"]]
  fin(["Aviso verde: Registradas «qty» de '«scannedCode»' como item desconhecido."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p2
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-putaway-pallet"></a>

## 🏗️ Endereçar palete (`putaway_pallet`)

Comando chamado no final: `putaway.confirm_lpn` · permissão `putaway.confirm` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o palete (LPN) | `lpnCode` | Escanear | — |
| 2 | Escaneie o endereço de destino | `toLocationCode` | Escanear | — |
| 3 | Motivo, se não for o sugerido | `overrideReason` | Digitar | pode ser pulado |

Ao terminar, diz: *Palete {lpnCode} endereçado em {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Acomodar tarima"])
  p0["Escanear: Escaneie o palete (LPN)"]
  p1["Escanear: Escaneie o endereço de destino"]
  p2["Digitar: Motivo, se não for o sugerido · pode ser pulado"]
  comando[["Envia putaway.confirm_lpn"]]
  fin(["Aviso verde: Palete «lpnCode» endereçado em «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p2
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-inspect"></a>

## 🔬 Inspecionar (`inspect`)

Comando chamado no final: `receipt.inspection_decide` · permissão `receipt.inspection_decide` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a inspeção (INS-…) | `inspectionNumber` | Escanear | — |
| 2 | Parecer | `result` | Escolher | — |
| 3 | Quantidade aprovada (se for parcial) | `acceptedQty` | Capturar número | só se result é partial; pode ser pulado |
| 4 | Quantidade rejeitada (se for parcial) | `rejectedQty` | Capturar número | só se result é partial; pode ser pulado |
| 5 | O rejeitado vai para | `disposition` | Escolher | só se result é rejected ou partial; pode ser pulado |
| 6 | Motivo / observação | `note` | Digitar | pode ser pulado; atrás de "Mais dados" |

Ao terminar, diz: *Inspeção {inspectionNumber}: {result}.*

```mermaid
flowchart TD
  inicio(["Toque em Inspeccionar"])
  p0["Escanear: Escaneie a inspeção (INS-…)"]
  p1["Escolher: Parecer"]
  d2{"¿result é partial?"}
  p2["Capturar número: Quantidade aprovada (se for parcial) · pode ser pulado"]
  d3{"¿result é partial?"}
  p3["Capturar número: Quantidade rejeitada (se for parcial) · pode ser pulado"]
  d4{"¿result é rejected ou partial?"}
  p4["Escolher: O rejeitado vai para · pode ser pulado"]
  d5{"Tocou em 'Mais dados'?"}
  p5["Digitar: Motivo / observação · pode ser pulado · atrás de 'Mais dados'"]
  comando[["Envia receipt.inspection_decide"]]
  fin(["Aviso verde: Inspeção «inspectionNumber»: «result»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sim"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sim"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"sim"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p5
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-putaway"></a>

## 📦 Endereçar (`putaway`)

Comando chamado no final: `putaway.confirm` · permissão `putaway.confirm` · trabalha com tarefas de putaway.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço de destino | `toLocationCode` | Escanear | — |
| 2 | Quantidade | `qty` | Capturar número | pode ser pulado; aceita-se o que vem da tarefa sem perguntar |
| 3 | Motivo, se não for o sugerido | `overrideReason` | Digitar | só se toLocationCode não é o que a tarefa pedia; pode ser pulado |

Ao terminar, diz: *Endereçadas {qty|task.qty} de {task.sku} em {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Acomodar"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço de destino"]
  p1["Capturar número: Quantidade · pode ser pulado · aceita-se o que vem da tarefa sem perguntar"]
  d2{"¿toLocationCode não é o que a tarefa pedia?"}
  p2["Digitar: Motivo, se não for o sugerido · pode ser pulado"]
  comando[["Envia putaway.confirm"]]
  fin(["Aviso verde: Endereçadas «qty ou task.qty» de «task.sku» em «toLocationCode»."])
  salida(["Sair para o menu"])
  x0>"Endereço cheio (putaway.report_full)"]
  x1>"Deixar pela metade (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p2
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
  p0 -.->|"botão"| x1
  x1 -.-> salida
```

<a id="flujo-pick"></a>

## 🛒 Separar (`pick`)

Comando chamado no final: `pick.confirm` · permissão `pick.confirm` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço | `locationCode` | Escanear | — |
| 2 | Escaneie o item | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | só se a tarefa traz lot code; pode ser pulado |
| 4 | Quantidade | `qty` | Capturar número | se a tarefa pedir 1, não pergunta |
| 5 | Peso real (kg), se for de peso variável | `actualWeightKg` | Capturar número | só se a tarefa traz catch weight; pode ser pulado |

Ao terminar, diz: *Separadas {qty} de {sku} de {locationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Surtir"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item"]
  d2{"¿a tarefa traz lot code?"}
  p2["Escanear: Lote · pode ser pulado"]
  p3["Capturar número: Quantidade · se a tarefa pedir 1, não pergunta"]
  d4{"¿a tarefa traz catch weight?"}
  p4["Capturar número: Peso real (kg), se for de peso variável · pode ser pulado"]
  comando[["Envia pick.confirm"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> p1
  p1 -.->|"não coincide: aviso e escaneia de novo"| p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 -.->|"não coincide: aviso e escaneia de novo"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"sim"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-cluster"></a>

## 🛒 Separar no carrinho (`pick_cluster`)

Comando chamado no final: `pick.confirm` · permissão `pick.confirm` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço | `locationCode` | Escanear | — |
| 2 | Escaneie o item | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | só se a tarefa traz lot code; pode ser pulado |
| 4 | Quantidade | `qty` | Capturar número | se a tarefa pedir 1, não pergunta |
| 5 | Escaneie o contêiner do pedido | `containerCode` | Escanear | — |

Ao terminar, diz: *Separadas {qty} de {sku} de {locationCode} no contêiner {containerCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Surtir a carrito"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item"]
  d2{"¿a tarefa traz lot code?"}
  p2["Escanear: Lote · pode ser pulado"]
  p3["Capturar número: Quantidade · se a tarefa pedir 1, não pergunta"]
  p4["Escanear: Escaneie o contêiner do pedido"]
  comando[["Envia pick.confirm"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode» no contêiner «containerCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> p1
  p1 -.->|"não coincide: aviso e escaneia de novo"| p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 -.->|"não coincide: aviso e escaneia de novo"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"não coincide: aviso e escaneia de novo"| p4
  p4 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-over"></a>

## ➕ Separei a mais (`pick_over`)

Comando chamado no final: `pick.confirm` · permissão `pick.confirm` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço | `locationCode` | Escanear | — |
| 2 | Escaneie o item | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | só se a tarefa traz lot code; pode ser pulado |
| 4 | Quantidade que você pegou | `qty` | Capturar número | é informado duas vezes |
| 5 | Confirma que você pegou a mais? | `confirmOverPick` | Escolher | — |

Ao terminar, diz: *Separadas {qty} de {sku} de {locationCode} (a mais, confirmado).*

```mermaid
flowchart TD
  inicio(["Toque em Surtí de más"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item"]
  d2{"¿a tarefa traz lot code?"}
  p2["Escanear: Lote · pode ser pulado"]
  p3["Capturar número: Quantidade que você pegou · é informado duas vezes"]
  p4["Escolher: Confirma que você pegou a mais?"]
  comando[["Envia pick.confirm"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode» (a mais, confirmado)."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> p1
  p1 -.->|"não coincide: aviso e escaneia de novo"| p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 -.->|"não coincide: aviso e escaneia de novo"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-empty"></a>

## 🕳️ Endereço vazio (`pick_empty`)

Comando chamado no final: `pick.location_empty` · permissão `pick.location_empty` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço vazio | `locationCode` | Escanear | — |
| 2 | Comentário | `reason` | Digitar | pode ser pulado; atrás de "Mais dados" |

Ao terminar, diz: *Endereço {locationCode} informado como vazio.*

```mermaid
flowchart TD
  inicio(["Toque em Ubicación vacía"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço vazio"]
  d1{"Tocou em 'Mais dados'?"}
  p1["Digitar: Comentário · pode ser pulado · atrás de 'Mais dados'"]
  comando[["Envia pick.location_empty"]]
  fin(["Aviso verde: Endereço «locationCode» informado como vazio."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p1
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-damaged"></a>

## 💥 Item avariado (`pick_damaged`)

Comando chamado no final: `pick.damaged` · permissão `pick.damaged` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço | `locationCode` | Escanear | — |
| 2 | Escaneie o item avariado | `sku` | Escanear | — |
| 3 | Unidades avariadas | `damagedQty` | Capturar número | — |
| 4 | Qual é a avaria | `reason` | Digitar | — |

Ao terminar, diz: *Informadas {damagedQty} de {sku} avariadas em {locationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Artículo dañado"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço"]
  p1["Escanear: Escaneie o item avariado"]
  p2["Capturar número: Unidades avariadas"]
  p3["Digitar: Qual é a avaria"]
  comando[["Envia pick.damaged"]]
  fin(["Aviso verde: Informadas «damagedQty» de «sku» avariadas em «locationCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> p1
  p1 -.->|"não coincide: aviso e escaneia de novo"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p3
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-alternate"></a>

## ↪️ Separar de outro endereço (`pick_alternate`)

Comando chamado no final: `pick.from_alternate` · permissão `pick.from_alternate` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço de onde pega | `locationCode` | Escanear | — |
| 2 | Escaneie o item | `sku` | Escanear | — |
| 3 | Quantidade | `qty` | Capturar número | se a tarefa pedir 1, não pergunta |
| 4 | Motivo | `reason` | Digitar | — |

Ao terminar, diz: *Separadas {qty} de {sku} de {locationCode} (endereço alternativo).*

```mermaid
flowchart TD
  inicio(["Toque em Surtir de otra ubicación"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço de onde pega"]
  p1["Escanear: Escaneie o item"]
  p2["Capturar número: Quantidade · se a tarefa pedir 1, não pergunta"]
  p3["Digitar: Motivo"]
  comando[["Envia pick.from_alternate"]]
  fin(["Aviso verde: Separadas «qty» de «sku» de «locationCode» (endereço alternativo)."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"não coincide: aviso e escaneia de novo"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p3
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-substitute"></a>

## 🔄 Substituir item (`pick_substitute`)

Comando chamado no final: `pick.substitute` · permissão `pick.substitute` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço do substituto | `locationCode` | Escanear | — |
| 2 | Escaneie o substituto | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 4 | Quantidade do substituto | `qty` | Capturar número | — |
| 5 | Motivo | `reason` | Digitar | — |

Ao terminar, diz: *Substituído: {qty} de {sku} de {locationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Sustituir artículo"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço do substituto"]
  p1["Escanear: Escaneie o substituto"]
  d2{"¿o item controla lote?"}
  p2["Escanear: Lote · pode ser pulado"]
  p3["Capturar número: Quantidade do substituto"]
  p4["Digitar: Motivo"]
  comando[["Envia pick.substitute"]]
  fin(["Aviso verde: Substituído: «qty» de «sku» de «locationCode»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-pick-undo"></a>

## ↩️ Desfazer separação (`pick_undo`)

Comando chamado no final: `pick.undo` · permissão `pick.undo` · trabalha com tarefas de pick.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Quantidade que você devolve ao endereço | `qty` | Capturar número | é informado duas vezes |
| 2 | O que aconteceu | `reason` | Digitar | — |

Ao terminar, diz: *Devolvidas {qty} de {task.sku} a {task.from_location}.*

```mermaid
flowchart TD
  inicio(["Toque em Deshacer surtido"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Capturar número: Quantidade que você devolve ao endereço · é informado duas vezes"]
  p1["Digitar: O que aconteceu"]
  comando[["Envia pick.undo"]]
  fin(["Aviso verde: Devolvidas «qty» de «task.sku» a «task.from_location»."])
  salida(["Sair para o menu"])
  x0>"Informar falta (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p1
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-replenish"></a>

## 🔁 Ressuprir (`replenish`)

Comando chamado no final: `replenish.confirm` · permissão `replenish.confirm` · trabalha com tarefas de replenish.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço de separação | `toLocationCode` | Escanear | — |

Ao terminar, diz: *Ressuprido {task.sku} em {toLocationCode}[: {result.qty|task.qty} un.].*

```mermaid
flowchart TD
  inicio(["Toque em Reabastecer"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o endereço de separação"]
  comando[["Envia replenish.confirm"]]
  fin(["Aviso verde: Ressuprido «task.sku» em «toLocationCode»: «result.qty ou task.qty» un.."])
  salida(["Sair para o menu"])
  x0>"Origem sem saldo (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p0
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
  p0 -.->|"botão"| x0
  x0 -.-> salida
```

<a id="flujo-count"></a>

## 🔢 Contar (`count`)

Comando chamado no final: `count.submit` · permissão `count.submit` · trabalha com tarefas de count.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o item | `sku` | Escanear | — |
| 2 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 3 | Quantidade contada | `qty` | Capturar número | — |

Ao terminar, diz: *Contagem de {task.from_location|task.to_location} enviada: {lineCount} linhas.*

```mermaid
flowchart TD
  inicio(["Toque em Contar"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie o item"]
  d1{"¿o item controla lote?"}
  p1["Escanear: Lote · pode ser pulado"]
  p2["Capturar número: Quantidade contada"]
  comando[["Concluir: envia count.submit com todas as linhas"]]
  fin(["Aviso verde: Contagem de «task.from_location ou task.to_location» enviada: «lineCount» linhas."])
  salida(["Sair para o menu"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"outra linha"| p0
  p2 -->|"Concluir"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p2
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
```

<a id="flujo-transfer-receive"></a>

## 🚚 Receber transferência (`transfer_receive`)

Comando chamado no final: `inventory.transfer_receive` · permissão `inventory.transfer_receive` · repete sem sair.

Passo prévio (uma vez): Escaneie o nº da transferência e abra com `inventory.transfer_receipt_start`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o item | `sku` | Escanear | — |
| 2 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 3 | Quantidade | `qty` | Capturar número | sugerido: 1 |
| 4 | Escaneie onde vai deixar | `toLocationCode` | Escanear | — |
| 5 | Estado: digite bueno (bom) ou dañado (avariado) | `condition` | Digitar | pode ser pulado; atrás de "Mais dados"; sugerido: bueno |

Ao terminar, diz: *Recebidas {qty} de {sku}[ lote {lotCode}] da transferência em {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Recibir traspaso"])
  previo0["Escaneie o nº da transferência"]
  previo_cmd[["Abra com inventory.transfer_receipt_start (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  d1{"¿o item controla lote?"}
  p1["Escanear: Lote · pode ser pulado"]
  p2["Capturar número: Quantidade · sugerido: 1"]
  p3["Escanear: Escaneie onde vai deixar"]
  d4{"Tocou em 'Mais dados'?"}
  p4["Digitar: Estado: digite bueno (bom) ou dañado (avariado) · pode ser pulado · atrás de 'Mais dados' · sugerido: bueno"]
  comando[["Envia inventory.transfer_receive"]]
  fin(["Aviso verde: Recebidas «qty» de «sku» lote «lotCode» da transferência em «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"sim"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-load"></a>

## 🚚 Carregar caminhão (`load`)

Comando chamado no final: `load.scan` · permissão `load.scan` · repete sem sair.

Passo prévio (uma vez): Escaneie a carga → Escaneie a doca e abra com `load.start`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a caixa ou palete que carrega | `containerCode` | Escanear | — |

Ao terminar, diz: *{containerCode} carregado na carga.*

```mermaid
flowchart TD
  inicio(["Toque em Cargar camión"])
  previo0["Escaneie a carga"]
  previo1["Escaneie a doca"]
  previo_cmd[["Abra com load.start (uma vez)"]]
  p0["Escanear: Escaneie a caixa ou palete que carrega"]
  comando[["Envia load.scan"]]
  fin(["Aviso verde: «containerCode» carregado na carga."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p0
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-lpn-build"></a>

## 🧱 Montar palete (`lpn_build`)

Comando chamado no final: `lpn.build` · permissão `lpn.build` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço onde monta | `locationCode` | Escanear | — |
| 2 | Escaneie a etiqueta do palete (vazio = novo) | `lpnCode` | Escanear | pode ser pulado |
| 3 | Tipo de palete (GMA-48X40, EUR-1200X800…) | `typeCode` | Digitar | pode ser pulado; atrás de "Mais dados" |
| 4 | Escaneie o item ou a caixa | `sku` | Escanear | — |
| 5 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 6 | Quantidade (na unidade lida) | `qty` | Capturar número | é informado duas vezes |

Ao terminar, diz: *Adicionadas {qty} de {sku} ao palete {lpnCode|result.lpnCode|result.code}.*

```mermaid
flowchart TD
  inicio(["Toque em Armar tarima"])
  p0["Escanear: Escaneie o endereço onde monta"]
  p1["Escanear: Escaneie a etiqueta do palete (vazio = novo) · pode ser pulado"]
  d2{"Tocou em 'Mais dados'?"}
  p2["Digitar: Tipo de palete (GMA-48X40, EUR-1200X800…) · pode ser pulado · atrás de 'Mais dados'"]
  p3["Escanear: Escaneie o item ou a caixa"]
  d4{"¿o item controla lote?"}
  p4["Escanear: Lote · pode ser pulado"]
  p5["Capturar número: Quantidade (na unidade lida) · é informado duas vezes"]
  comando[["Envia lpn.build"]]
  fin(["Aviso verde: Adicionadas «qty» de «sku» ao palete «lpnCode ou result.lpnCode ou result.code»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"sim"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p5
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-lpn-nest"></a>

## 📦 Caixa no palete (`lpn_nest`)

Comando chamado no final: `lpn.nest` · permissão `lpn.nest` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o palete | `parentLpnCode` | Escanear | — |
| 2 | Escaneie a caixa que carrega | `lpnCode` | Escanear | — |

Ao terminar, diz: *Caixa {lpnCode} colocada no palete {parentLpnCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Caja a tarima"])
  p0["Escanear: Escaneie o palete"]
  p1["Escanear: Escaneie a caixa que carrega"]
  comando[["Envia lpn.nest"]]
  fin(["Aviso verde: Caixa «lpnCode» colocada no palete «parentLpnCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p1
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-lpn-move"></a>

## 🚜 Mover palete completo (`lpn_move`)

Comando chamado no final: `lpn.move` · permissão `lpn.move` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o palete (LPN) | `lpnCode` | Escanear | — |
| 2 | Escaneie o endereço de destino | `toLocationCode` | Escanear | — |

Ao terminar, diz: *Palete {lpnCode} movido para {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Mover tarima completa"])
  p0["Escanear: Escaneie o palete (LPN)"]
  p1["Escanear: Escaneie o endereço de destino"]
  comando[["Envia lpn.move"]]
  fin(["Aviso verde: Palete «lpnCode» movido para «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p1
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-lpn-close"></a>

## 🔒 Fechar palete (`lpn_close`)

Comando chamado no final: `lpn.close` · permissão `lpn.close` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o palete | `lpnCode` | Escanear | — |
| 2 | Altura medida (cm), se você mediu | `heightCm` | Capturar número | pode ser pulado; atrás de "Mais dados" |
| 3 | Peso da balança (kg), se você pesou | `weightKg` | Capturar número | pode ser pulado; atrás de "Mais dados" |

Ao terminar, diz: *Palete {lpnCode} fechado.*

```mermaid
flowchart TD
  inicio(["Toque em Cerrar tarima"])
  p0["Escanear: Escaneie o palete"]
  d1{"Tocou em 'Mais dados'?"}
  p1["Capturar número: Altura medida (cm), se você mediu · pode ser pulado · atrás de 'Mais dados'"]
  d2{"Tocou em 'Mais dados'?"}
  p2["Capturar número: Peso da balança (kg), se você pesou · pode ser pulado · atrás de 'Mais dados'"]
  comando[["Envia lpn.close"]]
  fin(["Aviso verde: Palete «lpnCode» fechado."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> d1
  d1 -->|"sim"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"sim"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p2
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-lpn-dismantle"></a>

## 🪓 Desmontar palete (`lpn_dismantle`)

Comando chamado no final: `lpn.dismantle` · permissão `lpn.dismantle` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o palete a desmontar | `lpnCode` | Escanear | — |
| 2 | Motivo | `reason` | Digitar | — |

Ao terminar, diz: *Palete {lpnCode} desmontado.*

```mermaid
flowchart TD
  inicio(["Toque em Desarmar tarima"])
  p0["Escanear: Escaneie o palete a desmontar"]
  p1["Digitar: Motivo"]
  comando[["Envia lpn.dismantle"]]
  fin(["Aviso verde: Palete «lpnCode» desmontado."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p1
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-move"></a>

## ↔️ Mover (`move`)

Comando chamado no final: `inventory.move` · permissão `inventory.move` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o endereço de origem | `fromLocationCode` | Escanear | — |
| 2 | Escaneie o item | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 4 | Quantidade | `qty` | Capturar número | — |
| 5 | Escaneie o endereço de destino | `toLocationCode` | Escanear | — |

Ao terminar, diz: *Movidas {result.qty|qty} un. de {sku}[ lote {lotCode}] de {fromLocationCode} para {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Mover"])
  p0["Escanear: Escaneie o endereço de origem"]
  p1["Escanear: Escaneie o item"]
  d2{"¿o item controla lote?"}
  p2["Escanear: Lote · pode ser pulado"]
  p3["Capturar número: Quantidade"]
  p4["Escanear: Escaneie o endereço de destino"]
  comando[["Envia inventory.move"]]
  fin(["Aviso verde: Movidas «result.qty ou qty» un. de «sku» lote «lotCode» de «fromLocationCode» para «toLocationCode»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-yard-check-in"></a>

## 🚛 Portaria (`yard_check_in`)

Comando chamado no final: `yard.check_in` · permissão `yard.check_in` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie ou digite o número da carreta | `number` | Escanear | — |
| 2 | Transportadora | `carrierCode` | Escanear | pode ser pulado |
| 3 | Chegou carregada ou vazia? | `loadState` | Escolher | — |
| 4 | Escaneie o lacre | `sealNumber` | Escanear | pode ser pulado |
| 5 | Referência do agendamento (ASN ou expedição), se houver | `appointmentReference` | Escanear | pode ser pulado |
| 6 | Placa | `plate` | Digitar | pode ser pulado |
| 7 | Nome do motorista | `driverName` | Digitar | pode ser pulado |
| 8 | Tipo de veículo | `kind` | Escolher | sugerido: trailer |

Ao terminar, diz: *Entrada registrada: {number} ({loadState}).*

```mermaid
flowchart TD
  inicio(["Toque em Caseta"])
  p0["Escanear: Escaneie ou digite o número da carreta"]
  p1["Escanear: Transportadora · pode ser pulado"]
  p2["Escolher: Chegou carregada ou vazia?"]
  p3["Escanear: Escaneie o lacre · pode ser pulado"]
  p4["Escanear: Referência do agendamento (ASN ou expedição), se houver · pode ser pulado"]
  p5["Digitar: Placa · pode ser pulado"]
  p6["Digitar: Nome do motorista · pode ser pulado"]
  p7["Escolher: Tipo de veículo · sugerido: trailer"]
  comando[["Envia yard.check_in"]]
  fin(["Aviso verde: Entrada registrada: «number» («loadState»)."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p7
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-yard-move"></a>

## 🚚 Mover carreta (`yard_move`)

Comando chamado no final: `yard.move_confirm` · permissão `yard.move_confirm` · trabalha com tarefas de yard_move.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a carreta | `number` | Escanear | — |
| 2 | Escaneie onde está (vaga ou doca) | `fromCode` | Escanear | — |
| 3 | Escaneie onde deixou | `toCode` | Escanear | — |
| 4 | Motivo, se não for o destino da tarefa | `overrideReason` | Digitar | só se toCode não é o que a tarefa pedia; pode ser pulado |

Ao terminar, diz: *Carreta {number} movida para {toCode}.*

```mermaid
flowchart TD
  inicio(["Toque em Mover remolque"])
  tarea["Pega a tarefa da lista (ou ela chega sozinha ao concluir a anterior)"]
  p0["Escanear: Escaneie a carreta"]
  p1["Escanear: Escaneie onde está (vaga ou doca)"]
  p2["Escanear: Escaneie onde deixou"]
  d3{"¿toCode não é o que a tarefa pedia?"}
  p3["Digitar: Motivo, se não for o destino da tarefa · pode ser pulado"]
  comando[["Envia yard.move_confirm"]]
  fin(["Aviso verde: Carreta «number» movida para «toCode»."])
  salida(["Sair para o menu"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"não coincide: aviso e escaneia de novo"| p0
  p0 --> p1
  p1 -.->|"não coincide: aviso e escaneia de novo"| p1
  p1 --> p2
  p2 -.->|"não coincide: aviso e escaneia de novo"| p2
  p2 --> d3
  d3 -->|"sim"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p3
  comando --> fin
  fin -.->|"próxima tarefa"| tarea
  fin --> salida
```

<a id="flujo-return-receive"></a>

## ↩️ Receber devolução (`return_receive`)

Comando chamado no final: `rma.receive_line` · permissão `rma.receive_line` · repete sem sair.

Passo prévio (uma vez): Escaneie a mesa de devoluções → Escaneie a RMA e abra com `rma.receive_open`.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie o item | `sku` | Escanear | — |
| 2 | Quantidade | `qty` | Capturar número | sugerido: 1 |
| 3 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 4 | Validade | `expiryDate` | Capturar data | só se o item controla validade; pode ser pulado |
| 5 | Número de série | `serial` | Escanear | só se o item controla série; pode ser pulado |
| 6 | Como chegou? | `condition` | Escolher | sugerido: good |
| 7 | Observação | `note` | Digitar | pode ser pulado; atrás de "Mais dados" |

Ao terminar, diz: *Recebidas {qty} de {sku} na devolução ({condition}).*

```mermaid
flowchart TD
  inicio(["Toque em Recibir devolución"])
  previo0["Escaneie a mesa de devoluções"]
  previo1["Escaneie a RMA (pode ser pulado)"]
  previo_cmd[["Abra com rma.receive_open (uma vez)"]]
  p0["Escanear: Escaneie o item"]
  p1["Capturar número: Quantidade · sugerido: 1"]
  d2{"¿o item controla lote?"}
  p2["Escanear: Lote · pode ser pulado"]
  d3{"¿o item controla validade?"}
  p3["Capturar data: Validade · pode ser pulado"]
  d4{"¿o item controla série?"}
  p4["Escanear: Número de série · pode ser pulado"]
  p5["Escolher: Como chegou? · sugerido: good"]
  d6{"Tocou em 'Mais dados'?"}
  p6["Digitar: Observação · pode ser pulado · atrás de 'Mais dados'"]
  comando[["Envia rma.receive_line"]]
  fin(["Aviso verde: Recebidas «qty» de «sku» na devolução («condition»)."])
  salida(["Sair para o menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sim"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sim"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"sim"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p6
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-return-inspect"></a>

## 🔍 Inspecionar devolução (`return_inspect`)

Comando chamado no final: `rma.inspect` · permissão `rma.inspect` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a RMA | `rmaNumber` | Escanear | — |
| 2 | Escaneie o item | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 4 | Número de série | `serial` | Escanear | só se o item controla série; pode ser pulado |
| 5 | Quantidade | `qty` | Capturar número | sugerido: 1 |
| 6 | Destino | `disposition` | Escolher | — |
| 7 | Endereço de destino (se voltar a ficar disponível) | `toLocationCode` | Escanear | só se disposition é restock; pode ser pulado |
| 8 | Motivo | `reason` | Digitar | pode ser pulado; atrás de "Mais dados" |

Ao terminar, diz: *Devolução {rmaNumber}: {qty} de {sku} para {disposition}.*

```mermaid
flowchart TD
  inicio(["Toque em Inspeccionar devolución"])
  p0["Escanear: Escaneie a RMA"]
  p1["Escanear: Escaneie o item"]
  d2{"¿o item controla lote?"}
  p2["Escanear: Lote · pode ser pulado"]
  d3{"¿o item controla série?"}
  p3["Escanear: Número de série · pode ser pulado"]
  p4["Capturar número: Quantidade · sugerido: 1"]
  p5["Escolher: Destino"]
  d6{"¿disposition é restock?"}
  p6["Escanear: Endereço de destino (se voltar a ficar disponível) · pode ser pulado"]
  d7{"Tocou em 'Mais dados'?"}
  p7["Digitar: Motivo · pode ser pulado · atrás de 'Mais dados'"]
  comando[["Envia rma.inspect"]]
  fin(["Aviso verde: Devolução «rmaNumber»: «qty» de «sku» para «disposition»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sim"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sim"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"sim"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"sim"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p7
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-kit-stage"></a>

## 🧩 Levar componentes (`kit_stage`)

Comando chamado no final: `kit.stage` · permissão `kit.stage` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a ordem de montagem | `woNumber` | Escanear | — |
| 2 | Escaneie o endereço de origem | `fromLocationCode` | Escanear | — |
| 3 | Escaneie o componente | `sku` | Escanear | — |
| 4 | Lote | `lotCode` | Escanear | só se o item controla lote; pode ser pulado |
| 5 | Quantidade | `qty` | Capturar número | — |

Ao terminar, diz: *Levadas {qty} de {sku} para a ordem {woNumber}.*

```mermaid
flowchart TD
  inicio(["Toque em Llevar componentes"])
  p0["Escanear: Escaneie a ordem de montagem"]
  p1["Escanear: Escaneie o endereço de origem"]
  p2["Escanear: Escaneie o componente"]
  d3{"¿o item controla lote?"}
  p3["Escanear: Lote · pode ser pulado"]
  p4["Capturar número: Quantidade"]
  comando[["Envia kit.stage"]]
  fin(["Aviso verde: Levadas «qty» de «sku» para a ordem «woNumber»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sim"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p4
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

<a id="flujo-kit-build"></a>

## 🎁 Montar kit (`kit_build`)

Comando chamado no final: `kit.build` · permissão `kit.build` · repete sem sair.

| # | Tela | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escaneie a ordem de montagem | `woNumber` | Escanear | — |
| 2 | Kits montados | `qty` | Capturar número | sugerido: 1 |
| 3 | Lote do kit | `kitLotCode` | Escanear | pode ser pulado |

Ao terminar, diz: *Montados {qty} kits da ordem {woNumber}.*

```mermaid
flowchart TD
  inicio(["Toque em Armar kit"])
  p0["Escanear: Escaneie a ordem de montagem"]
  p1["Capturar número: Kits montados · sugerido: 1"]
  p2["Escanear: Lote do kit · pode ser pulado"]
  comando[["Envia kit.build"]]
  fin(["Aviso verde: Montados «qty» kits da ordem «woNumber»."])
  salida(["Sair para o menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"o servidor recusa: aviso vermelho e corrige"| p2
  comando --> fin
  fin -.->|"próxima"| p0
  fin --> salida
```

