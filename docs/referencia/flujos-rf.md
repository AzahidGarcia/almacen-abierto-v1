# Flujos de la pistola (referencia generada)

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

Estos son los flujos de fábrica: los que corre la pistola mientras no se publique otro diseño
con el Diseñador de flujos. Cada diagrama sale del mismo motor que usa la pistola
(`apps/server/src/modules/rf-engine.ts`), así que lo dibujado es lo que corre.

Cómo leer el diagrama: las cajas son pantallas, los rombos son condiciones (el paso solo se muestra
si se cumple), las cajas dobles son el comando que se manda y las líneas punteadas son excepciones
(no coincide, el servidor rechaza, botones como "Reportar faltante") o repeticiones (siguiente línea o tarea).
Los atajos son los de fábrica (ajuste `ui.rf_speed`).

Cuando una organización publica un diseño propio, su documentación se genera al publicar:
consulta `view.flow_doc` o el botón "Documentación" del Diseñador. Ver el
[manual de administración](../manuales/administracion/estandar.md) y el [manual técnico](../manuales/tecnico/estandar.md).

| Flujo | Id | Comando | Pantallas |
|---|---|---|---|
| 📥 [Recibir](#flujo-receive) | `receive` | `receipt.receive_line` | 11 |
| 🧱 [Recibir tarima](#flujo-receive-pallet) | `receive_pallet` | `receipt.receive_lpn` | 2 |
| ⛔ [Rechazar en andén](#flujo-refuse) | `refuse` | `receipt.refuse` | 4 |
| ❓ [Artículo desconocido](#flujo-receive-unknown) | `receive_unknown` | `receipt.receive_unknown` | 3 |
| 🏗️ [Acomodar tarima](#flujo-putaway-pallet) | `putaway_pallet` | `putaway.confirm_lpn` | 3 |
| 🔬 [Inspeccionar](#flujo-inspect) | `inspect` | `receipt.inspection_decide` | 6 |
| 📦 [Acomodar](#flujo-putaway) | `putaway` | `putaway.confirm` | 3 |
| 🛒 [Surtir](#flujo-pick) | `pick` | `pick.confirm` | 5 |
| 🛒 [Surtir a carrito](#flujo-pick-cluster) | `pick_cluster` | `pick.confirm` | 5 |
| ➕ [Surtí de más](#flujo-pick-over) | `pick_over` | `pick.confirm` | 5 |
| 🕳️ [Ubicación vacía](#flujo-pick-empty) | `pick_empty` | `pick.location_empty` | 2 |
| 💥 [Artículo dañado](#flujo-pick-damaged) | `pick_damaged` | `pick.damaged` | 4 |
| ↪️ [Surtir de otra ubicación](#flujo-pick-alternate) | `pick_alternate` | `pick.from_alternate` | 4 |
| 🔄 [Sustituir artículo](#flujo-pick-substitute) | `pick_substitute` | `pick.substitute` | 5 |
| ↩️ [Deshacer surtido](#flujo-pick-undo) | `pick_undo` | `pick.undo` | 2 |
| 🔁 [Reabastecer](#flujo-replenish) | `replenish` | `replenish.confirm` | 1 |
| 🔢 [Contar](#flujo-count) | `count` | `count.submit` | 3 |
| 🚚 [Recibir traspaso](#flujo-transfer-receive) | `transfer_receive` | `inventory.transfer_receive` | 5 |
| 🚚 [Cargar camión](#flujo-load) | `load` | `load.scan` | 1 |
| 🧱 [Armar tarima](#flujo-lpn-build) | `lpn_build` | `lpn.build` | 6 |
| 📦 [Caja a tarima](#flujo-lpn-nest) | `lpn_nest` | `lpn.nest` | 2 |
| 🚜 [Mover tarima completa](#flujo-lpn-move) | `lpn_move` | `lpn.move` | 2 |
| 🔒 [Cerrar tarima](#flujo-lpn-close) | `lpn_close` | `lpn.close` | 3 |
| 🪓 [Desarmar tarima](#flujo-lpn-dismantle) | `lpn_dismantle` | `lpn.dismantle` | 2 |
| ↔️ [Mover](#flujo-move) | `move` | `inventory.move` | 5 |
| 🚛 [Caseta](#flujo-yard-check-in) | `yard_check_in` | `yard.check_in` | 8 |
| 🚚 [Mover remolque](#flujo-yard-move) | `yard_move` | `yard.move_confirm` | 4 |
| ↩️ [Recibir devolución](#flujo-return-receive) | `return_receive` | `rma.receive_line` | 7 |
| 🔍 [Inspeccionar devolución](#flujo-return-inspect) | `return_inspect` | `rma.inspect` | 8 |
| 🧩 [Llevar componentes](#flujo-kit-stage) | `kit_stage` | `kit.stage` | 5 |
| 🎁 [Armar kit](#flujo-kit-build) | `kit_build` | `kit.build` | 3 |

<a id="flujo-receive"></a>

## 📥 Recibir (`receive`)

Comando que llama al final: `receipt.receive_line` · permiso `receipt.receive_line` · se repite sin salir.

Paso previo (una vez): Escanea el andén → Aviso de llegada (ASN), si hay → Orden de compra, si no hay ASN y abre con `receipt.open`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea el artículo | `sku` | Escanear | — |
| 2 | Cantidad | `qty` | Capturar número | sugiere el dato del artículo; sugerido: 1 |
| 3 | Unidad (PZA, CAJA…) si no es pieza | `uom` | Escribir | se puede saltar; detrás de "Más datos" |
| 4 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar; sugiere el dato del artículo |
| 5 | Caducidad | `expiryDate` | Capturar fecha | solo si el artículo maneja caducidad; se puede saltar; sugiere el dato del artículo |
| 6 | Serie | `serial` | Escanear | solo si el artículo maneja serie; se puede saltar |
| 7 | Etiqueta de tarima (LPN) | `lpnCode` | Escanear | se puede saltar; detrás de "Más datos" |
| 8 | Temperatura °C | `temperatureC` | Capturar número | solo si el artículo pide temperatura; se puede saltar |
| 9 | Peso real (kg), si es de peso variable | `actualWeightKg` | Capturar número | solo si el artículo es de peso variable; se puede saltar |
| 10 | Cuántas vienen dañadas | `damagedQty` | Capturar número | se puede saltar; detrás de "Más datos" |
| 11 | Motivo del daño | `damageReason` | Elegir | solo si damagedQty es mayor que cero; se puede saltar |

Al terminar dice: *Recibidas {qty} de {sku}[ lote {lotCode}][ en la tarima {lpnCode}][ ({damagedQty} dañadas)].*

```mermaid
flowchart TD
  inicio(["Toca Recibir"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  p1["Capturar número: Cantidad · sugiere el dato del artículo · sugerido: 1"]
  d2{"¿Tocó 'Más datos'?"}
  p2["Escribir: Unidad (PZA, CAJA…) si no es pieza · se puede saltar · detrás de 'Más datos'"]
  d3{"¿el artículo maneja lote?"}
  p3["Escanear: Lote · se puede saltar · sugiere el dato del artículo"]
  d4{"¿el artículo maneja caducidad?"}
  p4["Capturar fecha: Caducidad · se puede saltar · sugiere el dato del artículo"]
  d5{"¿el artículo maneja serie?"}
  p5["Escanear: Serie · se puede saltar"]
  d6{"¿Tocó 'Más datos'?"}
  p6["Escanear: Etiqueta de tarima (LPN) · se puede saltar · detrás de 'Más datos'"]
  d7{"¿el artículo pide temperatura?"}
  p7["Capturar número: Temperatura °C · se puede saltar"]
  d8{"¿el artículo es de peso variable?"}
  p8["Capturar número: Peso real (kg), si es de peso variable · se puede saltar"]
  d9{"¿Tocó 'Más datos'?"}
  p9["Capturar número: Cuántas vienen dañadas · se puede saltar · detrás de 'Más datos'"]
  d10{"¿damagedQty es mayor que cero?"}
  p10["Elegir: Motivo del daño · se puede saltar"]
  comando[["Manda receipt.receive_line"]]
  fin(["Aviso verde: Recibidas «qty» de «sku» lote «lotCode» en la tarima «lpnCode» («damagedQty» dañadas)."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sí"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"sí"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"sí"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"sí"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"sí"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"sí"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"sí"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p10
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-receive-pallet"></a>

## 🧱 Recibir tarima (`receive_pallet`)

Comando que llama al final: `receipt.receive_lpn` · permiso `receipt.receive_line` · se repite sin salir.

Paso previo (una vez): Escanea el andén → Aviso de llegada (ASN), si hay → Orden de compra, si no hay ASN y abre con `receipt.open`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la etiqueta de la tarima (LPN) | `lpnCode` | Escanear | — |
| 2 | Temperatura °C | `temperatureC` | Capturar número | se puede saltar |

Al terminar dice: *Tarima {lpnCode} recibida.*

```mermaid
flowchart TD
  inicio(["Toca Recibir tarima"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea la etiqueta de la tarima (LPN)"]
  p1["Capturar número: Temperatura °C · se puede saltar"]
  comando[["Manda receipt.receive_lpn"]]
  fin(["Aviso verde: Tarima «lpnCode» recibida."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-refuse"></a>

## ⛔ Rechazar en andén (`refuse`)

Comando que llama al final: `receipt.refuse` · permiso `receipt.receive_line` · se repite sin salir.

Paso previo (una vez): Escanea el andén → Aviso de llegada (ASN), si hay → Orden de compra, si no hay ASN y abre con `receipt.open`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea el artículo | `sku` | Escanear | — |
| 2 | Cantidad rechazada | `qty` | Capturar número | — |
| 3 | Motivo | `reason` | Elegir | — |
| 4 | Nota | `note` | Escribir | se puede saltar; detrás de "Más datos" |

Al terminar dice: *Rechazadas {qty} de {sku} ({reason}).*

```mermaid
flowchart TD
  inicio(["Toca Rechazar en andén"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  p1["Capturar número: Cantidad rechazada"]
  p2["Elegir: Motivo"]
  d3{"¿Tocó 'Más datos'?"}
  p3["Escribir: Nota · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda receipt.refuse"]]
  fin(["Aviso verde: Rechazadas «qty» de «sku» («reason»)."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sí"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-receive-unknown"></a>

## ❓ Artículo desconocido (`receive_unknown`)

Comando que llama al final: `receipt.receive_unknown` · permiso `receipt.receive_line` · se repite sin salir.

Paso previo (una vez): Escanea el andén → Aviso de llegada (ASN), si hay → Orden de compra, si no hay ASN y abre con `receipt.open`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea o escribe lo que dice la etiqueta | `scannedCode` | Escanear | — |
| 2 | Cantidad | `qty` | Capturar número | — |
| 3 | Describe la mercancía (color, marca, empaque) | `description` | Escribir | — |

Al terminar dice: *Registradas {qty} de "{scannedCode}" como artículo desconocido.*

```mermaid
flowchart TD
  inicio(["Toca Artículo desconocido"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea o escribe lo que dice la etiqueta"]
  p1["Capturar número: Cantidad"]
  p2["Escribir: Describe la mercancía (color, marca, empaque)"]
  comando[["Manda receipt.receive_unknown"]]
  fin(["Aviso verde: Registradas «qty» de '«scannedCode»' como artículo desconocido."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-putaway-pallet"></a>

## 🏗️ Acomodar tarima (`putaway_pallet`)

Comando que llama al final: `putaway.confirm_lpn` · permiso `putaway.confirm` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la tarima (LPN) | `lpnCode` | Escanear | — |
| 2 | Escanea la ubicación destino | `toLocationCode` | Escanear | — |
| 3 | Motivo si no es la sugerida | `overrideReason` | Escribir | se puede saltar |

Al terminar dice: *Tarima {lpnCode} acomodada en {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Acomodar tarima"])
  p0["Escanear: Escanea la tarima (LPN)"]
  p1["Escanear: Escanea la ubicación destino"]
  p2["Escribir: Motivo si no es la sugerida · se puede saltar"]
  comando[["Manda putaway.confirm_lpn"]]
  fin(["Aviso verde: Tarima «lpnCode» acomodada en «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-inspect"></a>

## 🔬 Inspeccionar (`inspect`)

Comando que llama al final: `receipt.inspection_decide` · permiso `receipt.inspection_decide` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la inspección (INS-…) | `inspectionNumber` | Escanear | — |
| 2 | Dictamen | `result` | Elegir | — |
| 3 | Cantidad aprobada (si es parcial) | `acceptedQty` | Capturar número | solo si result es partial; se puede saltar |
| 4 | Cantidad rechazada (si es parcial) | `rejectedQty` | Capturar número | solo si result es partial; se puede saltar |
| 5 | Lo rechazado va a | `disposition` | Elegir | solo si result es rejected o partial; se puede saltar |
| 6 | Motivo / nota | `note` | Escribir | se puede saltar; detrás de "Más datos" |

Al terminar dice: *Inspección {inspectionNumber}: {result}.*

```mermaid
flowchart TD
  inicio(["Toca Inspeccionar"])
  p0["Escanear: Escanea la inspección (INS-…)"]
  p1["Elegir: Dictamen"]
  d2{"¿result es partial?"}
  p2["Capturar número: Cantidad aprobada (si es parcial) · se puede saltar"]
  d3{"¿result es partial?"}
  p3["Capturar número: Cantidad rechazada (si es parcial) · se puede saltar"]
  d4{"¿result es rejected o partial?"}
  p4["Elegir: Lo rechazado va a · se puede saltar"]
  d5{"¿Tocó 'Más datos'?"}
  p5["Escribir: Motivo / nota · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda receipt.inspection_decide"]]
  fin(["Aviso verde: Inspección «inspectionNumber»: «result»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sí"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"sí"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p5
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-putaway"></a>

## 📦 Acomodar (`putaway`)

Comando que llama al final: `putaway.confirm` · permiso `putaway.confirm` · trabaja con tareas de putaway.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación destino | `toLocationCode` | Escanear | — |
| 2 | Cantidad | `qty` | Capturar número | se puede saltar; se acepta lo de la tarea sin preguntar |
| 3 | Motivo si no es la sugerida | `overrideReason` | Escribir | solo si toLocationCode no es lo que pedía la tarea; se puede saltar |

Al terminar dice: *Acomodadas {qty|task.qty} de {task.sku} en {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Acomodar"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación destino"]
  p1["Capturar número: Cantidad · se puede saltar · se acepta lo de la tarea sin preguntar"]
  d2{"¿toLocationCode no es lo que pedía la tarea?"}
  p2["Escribir: Motivo si no es la sugerida · se puede saltar"]
  comando[["Manda putaway.confirm"]]
  fin(["Aviso verde: Acomodadas «qty o task.qty» de «task.sku» en «toLocationCode»."])
  salida(["Salir al menú"])
  x0>"Ubicación llena (putaway.report_full)"]
  x1>"Dejar a medias (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
  p0 -.->|"botón"| x1
  x1 -.-> salida
```

<a id="flujo-pick"></a>

## 🛒 Surtir (`pick`)

Comando que llama al final: `pick.confirm` · permiso `pick.confirm` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación | `locationCode` | Escanear | — |
| 2 | Escanea el artículo | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | solo si la tarea trae lot code; se puede saltar |
| 4 | Cantidad | `qty` | Capturar número | si la tarea pide 1, no se pregunta |
| 5 | Peso real (kg), si es de peso variable | `actualWeightKg` | Capturar número | solo si la tarea trae catch weight; se puede saltar |

Al terminar dice: *Surtidas {qty} de {sku} de {locationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Surtir"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿la tarea trae lot code?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad · si la tarea pide 1, no se pregunta"]
  d4{"¿la tarea trae catch weight?"}
  p4["Capturar número: Peso real (kg), si es de peso variable · se puede saltar"]
  comando[["Manda pick.confirm"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» de «locationCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"sí"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-cluster"></a>

## 🛒 Surtir a carrito (`pick_cluster`)

Comando que llama al final: `pick.confirm` · permiso `pick.confirm` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación | `locationCode` | Escanear | — |
| 2 | Escanea el artículo | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | solo si la tarea trae lot code; se puede saltar |
| 4 | Cantidad | `qty` | Capturar número | si la tarea pide 1, no se pregunta |
| 5 | Escanea el contenedor del pedido | `containerCode` | Escanear | — |

Al terminar dice: *Surtidas {qty} de {sku} de {locationCode} al contenedor {containerCode}.*

```mermaid
flowchart TD
  inicio(["Toca Surtir a carrito"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿la tarea trae lot code?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad · si la tarea pide 1, no se pregunta"]
  p4["Escanear: Escanea el contenedor del pedido"]
  comando[["Manda pick.confirm"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» de «locationCode» al contenedor «containerCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"no coincide: aviso y vuelve a escanear"| p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-over"></a>

## ➕ Surtí de más (`pick_over`)

Comando que llama al final: `pick.confirm` · permiso `pick.confirm` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación | `locationCode` | Escanear | — |
| 2 | Escanea el artículo | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | solo si la tarea trae lot code; se puede saltar |
| 4 | Cantidad que tomaste | `qty` | Capturar número | se captura dos veces |
| 5 | ¿Confirmas que tomaste de más? | `confirmOverPick` | Elegir | — |

Al terminar dice: *Surtidas {qty} de {sku} de {locationCode} (de más, confirmado).*

```mermaid
flowchart TD
  inicio(["Toca Surtí de más"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿la tarea trae lot code?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad que tomaste · se captura dos veces"]
  p4["Elegir: ¿Confirmas que tomaste de más?"]
  comando[["Manda pick.confirm"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» de «locationCode» (de más, confirmado)."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-empty"></a>

## 🕳️ Ubicación vacía (`pick_empty`)

Comando que llama al final: `pick.location_empty` · permiso `pick.location_empty` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación vacía | `locationCode` | Escanear | — |
| 2 | Comentario | `reason` | Escribir | se puede saltar; detrás de "Más datos" |

Al terminar dice: *Ubicación {locationCode} reportada vacía.*

```mermaid
flowchart TD
  inicio(["Toca Ubicación vacía"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación vacía"]
  d1{"¿Tocó 'Más datos'?"}
  p1["Escribir: Comentario · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda pick.location_empty"]]
  fin(["Aviso verde: Ubicación «locationCode» reportada vacía."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-damaged"></a>

## 💥 Artículo dañado (`pick_damaged`)

Comando que llama al final: `pick.damaged` · permiso `pick.damaged` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación | `locationCode` | Escanear | — |
| 2 | Escanea el artículo dañado | `sku` | Escanear | — |
| 3 | Piezas dañadas | `damagedQty` | Capturar número | — |
| 4 | Qué daño tiene | `reason` | Escribir | — |

Al terminar dice: *Reportadas {damagedQty} de {sku} dañadas en {locationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Artículo dañado"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo dañado"]
  p2["Capturar número: Piezas dañadas"]
  p3["Escribir: Qué daño tiene"]
  comando[["Manda pick.damaged"]]
  fin(["Aviso verde: Reportadas «damagedQty» de «sku» dañadas en «locationCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-alternate"></a>

## ↪️ Surtir de otra ubicación (`pick_alternate`)

Comando que llama al final: `pick.from_alternate` · permiso `pick.from_alternate` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación de donde tomas | `locationCode` | Escanear | — |
| 2 | Escanea el artículo | `sku` | Escanear | — |
| 3 | Cantidad | `qty` | Capturar número | si la tarea pide 1, no se pregunta |
| 4 | Motivo | `reason` | Escribir | — |

Al terminar dice: *Surtidas {qty} de {sku} desde {locationCode} (ubicación alterna).*

```mermaid
flowchart TD
  inicio(["Toca Surtir de otra ubicación"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación de donde tomas"]
  p1["Escanear: Escanea el artículo"]
  p2["Capturar número: Cantidad · si la tarea pide 1, no se pregunta"]
  p3["Escribir: Motivo"]
  comando[["Manda pick.from_alternate"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» desde «locationCode» (ubicación alterna)."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-substitute"></a>

## 🔄 Sustituir artículo (`pick_substitute`)

Comando que llama al final: `pick.substitute` · permiso `pick.substitute` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación del sustituto | `locationCode` | Escanear | — |
| 2 | Escanea el sustituto | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 4 | Cantidad del sustituto | `qty` | Capturar número | — |
| 5 | Motivo | `reason` | Escribir | — |

Al terminar dice: *Sustituido: {qty} de {sku} desde {locationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Sustituir artículo"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación del sustituto"]
  p1["Escanear: Escanea el sustituto"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad del sustituto"]
  p4["Escribir: Motivo"]
  comando[["Manda pick.substitute"]]
  fin(["Aviso verde: Sustituido: «qty» de «sku» desde «locationCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-pick-undo"></a>

## ↩️ Deshacer surtido (`pick_undo`)

Comando que llama al final: `pick.undo` · permiso `pick.undo` · trabaja con tareas de pick.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Cantidad que regresas a la ubicación | `qty` | Capturar número | se captura dos veces |
| 2 | Qué pasó | `reason` | Escribir | — |

Al terminar dice: *Regresadas {qty} de {task.sku} a {task.from_location}.*

```mermaid
flowchart TD
  inicio(["Toca Deshacer surtido"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Capturar número: Cantidad que regresas a la ubicación · se captura dos veces"]
  p1["Escribir: Qué pasó"]
  comando[["Manda pick.undo"]]
  fin(["Aviso verde: Regresadas «qty» de «task.sku» a «task.from_location»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-replenish"></a>

## 🔁 Reabastecer (`replenish`)

Comando que llama al final: `replenish.confirm` · permiso `replenish.confirm` · trabaja con tareas de replenish.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación de surtido | `toLocationCode` | Escanear | — |

Al terminar dice: *Reabastecido {task.sku} en {toLocationCode}[: {result.qty|task.qty} pzas].*

```mermaid
flowchart TD
  inicio(["Toca Reabastecer"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación de surtido"]
  comando[["Manda replenish.confirm"]]
  fin(["Aviso verde: Reabastecido «task.sku» en «toLocationCode»: «result.qty o task.qty» pzas."])
  salida(["Salir al menú"])
  x0>"Origen sin saldo (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p0
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

<a id="flujo-count"></a>

## 🔢 Contar (`count`)

Comando que llama al final: `count.submit` · permiso `count.submit` · trabaja con tareas de count.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea el artículo | `sku` | Escanear | — |
| 2 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 3 | Cantidad contada | `qty` | Capturar número | — |

Al terminar dice: *Conteo de {task.from_location|task.to_location} enviado: {lineCount} líneas.*

```mermaid
flowchart TD
  inicio(["Toca Contar"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea el artículo"]
  d1{"¿el artículo maneja lote?"}
  p1["Escanear: Lote · se puede saltar"]
  p2["Capturar número: Cantidad contada"]
  comando[["Terminar: manda count.submit con todas las líneas"]]
  fin(["Aviso verde: Conteo de «task.from_location o task.to_location» enviado: «lineCount» líneas."])
  salida(["Salir al menú"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"otra línea"| p0
  p2 -->|"Terminar"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
```

<a id="flujo-transfer-receive"></a>

## 🚚 Recibir traspaso (`transfer_receive`)

Comando que llama al final: `inventory.transfer_receive` · permiso `inventory.transfer_receive` · se repite sin salir.

Paso previo (una vez): Escanea el número del traspaso y abre con `inventory.transfer_receipt_start`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea el artículo | `sku` | Escanear | — |
| 2 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 3 | Cantidad | `qty` | Capturar número | sugerido: 1 |
| 4 | Escanea dónde lo dejas | `toLocationCode` | Escanear | — |
| 5 | Estado: bueno o dañado | `condition` | Escribir | se puede saltar; detrás de "Más datos"; sugerido: bueno |

Al terminar dice: *Recibidas {qty} de {sku}[ lote {lotCode}] del traspaso en {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Recibir traspaso"])
  previo0["Escanea el número del traspaso"]
  previo_cmd[["Abre con inventory.transfer_receipt_start (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  d1{"¿el artículo maneja lote?"}
  p1["Escanear: Lote · se puede saltar"]
  p2["Capturar número: Cantidad · sugerido: 1"]
  p3["Escanear: Escanea dónde lo dejas"]
  d4{"¿Tocó 'Más datos'?"}
  p4["Escribir: Estado: bueno o dañado · se puede saltar · detrás de 'Más datos' · sugerido: bueno"]
  comando[["Manda inventory.transfer_receive"]]
  fin(["Aviso verde: Recibidas «qty» de «sku» lote «lotCode» del traspaso en «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"sí"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-load"></a>

## 🚚 Cargar camión (`load`)

Comando que llama al final: `load.scan` · permiso `load.scan` · se repite sin salir.

Paso previo (una vez): Escanea la carga → Escanea el andén y abre con `load.start`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la caja o tarima que subes | `containerCode` | Escanear | — |

Al terminar dice: *Subido {containerCode} a la carga.*

```mermaid
flowchart TD
  inicio(["Toca Cargar camión"])
  previo0["Escanea la carga"]
  previo1["Escanea el andén"]
  previo_cmd[["Abre con load.start (una vez)"]]
  p0["Escanear: Escanea la caja o tarima que subes"]
  comando[["Manda load.scan"]]
  fin(["Aviso verde: Subido «containerCode» a la carga."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p0
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-lpn-build"></a>

## 🧱 Armar tarima (`lpn_build`)

Comando que llama al final: `lpn.build` · permiso `lpn.build` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación donde armas | `locationCode` | Escanear | — |
| 2 | Escanea la etiqueta de la tarima (vacío = nueva) | `lpnCode` | Escanear | se puede saltar |
| 3 | Tipo de tarima (GMA-48X40, EUR-1200X800…) | `typeCode` | Escribir | se puede saltar; detrás de "Más datos" |
| 4 | Escanea el artículo o su caja | `sku` | Escanear | — |
| 5 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 6 | Cantidad (en la unidad escaneada) | `qty` | Capturar número | se captura dos veces |

Al terminar dice: *Agregadas {qty} de {sku} a la tarima {lpnCode|result.lpnCode|result.code}.*

```mermaid
flowchart TD
  inicio(["Toca Armar tarima"])
  p0["Escanear: Escanea la ubicación donde armas"]
  p1["Escanear: Escanea la etiqueta de la tarima (vacío = nueva) · se puede saltar"]
  d2{"¿Tocó 'Más datos'?"}
  p2["Escribir: Tipo de tarima (GMA-48X40, EUR-1200X800…) · se puede saltar · detrás de 'Más datos'"]
  p3["Escanear: Escanea el artículo o su caja"]
  d4{"¿el artículo maneja lote?"}
  p4["Escanear: Lote · se puede saltar"]
  p5["Capturar número: Cantidad (en la unidad escaneada) · se captura dos veces"]
  comando[["Manda lpn.build"]]
  fin(["Aviso verde: Agregadas «qty» de «sku» a la tarima «lpnCode o result.lpnCode o result.code»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"sí"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p5
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-lpn-nest"></a>

## 📦 Caja a tarima (`lpn_nest`)

Comando que llama al final: `lpn.nest` · permiso `lpn.nest` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la tarima | `parentLpnCode` | Escanear | — |
| 2 | Escanea la caja que subes | `lpnCode` | Escanear | — |

Al terminar dice: *Caja {lpnCode} subida a la tarima {parentLpnCode}.*

```mermaid
flowchart TD
  inicio(["Toca Caja a tarima"])
  p0["Escanear: Escanea la tarima"]
  p1["Escanear: Escanea la caja que subes"]
  comando[["Manda lpn.nest"]]
  fin(["Aviso verde: Caja «lpnCode» subida a la tarima «parentLpnCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-lpn-move"></a>

## 🚜 Mover tarima completa (`lpn_move`)

Comando que llama al final: `lpn.move` · permiso `lpn.move` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la tarima (LPN) | `lpnCode` | Escanear | — |
| 2 | Escanea la ubicación destino | `toLocationCode` | Escanear | — |

Al terminar dice: *Tarima {lpnCode} movida a {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Mover tarima completa"])
  p0["Escanear: Escanea la tarima (LPN)"]
  p1["Escanear: Escanea la ubicación destino"]
  comando[["Manda lpn.move"]]
  fin(["Aviso verde: Tarima «lpnCode» movida a «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-lpn-close"></a>

## 🔒 Cerrar tarima (`lpn_close`)

Comando que llama al final: `lpn.close` · permiso `lpn.close` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la tarima | `lpnCode` | Escanear | — |
| 2 | Altura medida (cm), si la mediste | `heightCm` | Capturar número | se puede saltar; detrás de "Más datos" |
| 3 | Peso de báscula (kg), si la pesaste | `weightKg` | Capturar número | se puede saltar; detrás de "Más datos" |

Al terminar dice: *Tarima {lpnCode} cerrada.*

```mermaid
flowchart TD
  inicio(["Toca Cerrar tarima"])
  p0["Escanear: Escanea la tarima"]
  d1{"¿Tocó 'Más datos'?"}
  p1["Capturar número: Altura medida (cm), si la mediste · se puede saltar · detrás de 'Más datos'"]
  d2{"¿Tocó 'Más datos'?"}
  p2["Capturar número: Peso de báscula (kg), si la pesaste · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda lpn.close"]]
  fin(["Aviso verde: Tarima «lpnCode» cerrada."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"sí"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-lpn-dismantle"></a>

## 🪓 Desarmar tarima (`lpn_dismantle`)

Comando que llama al final: `lpn.dismantle` · permiso `lpn.dismantle` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la tarima que desarmas | `lpnCode` | Escanear | — |
| 2 | Motivo | `reason` | Escribir | — |

Al terminar dice: *Tarima {lpnCode} desarmada.*

```mermaid
flowchart TD
  inicio(["Toca Desarmar tarima"])
  p0["Escanear: Escanea la tarima que desarmas"]
  p1["Escribir: Motivo"]
  comando[["Manda lpn.dismantle"]]
  fin(["Aviso verde: Tarima «lpnCode» desarmada."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-move"></a>

## ↔️ Mover (`move`)

Comando que llama al final: `inventory.move` · permiso `inventory.move` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la ubicación origen | `fromLocationCode` | Escanear | — |
| 2 | Escanea el artículo | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 4 | Cantidad | `qty` | Capturar número | — |
| 5 | Escanea la ubicación destino | `toLocationCode` | Escanear | — |

Al terminar dice: *Movidas {result.qty|qty} pzas de {sku}[ lote {lotCode}] de {fromLocationCode} a {toLocationCode}.*

```mermaid
flowchart TD
  inicio(["Toca Mover"])
  p0["Escanear: Escanea la ubicación origen"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad"]
  p4["Escanear: Escanea la ubicación destino"]
  comando[["Manda inventory.move"]]
  fin(["Aviso verde: Movidas «result.qty o qty» pzas de «sku» lote «lotCode» de «fromLocationCode» a «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-yard-check-in"></a>

## 🚛 Caseta (`yard_check_in`)

Comando que llama al final: `yard.check_in` · permiso `yard.check_in` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea o escribe el número del remolque | `number` | Escanear | — |
| 2 | Transportista | `carrierCode` | Escanear | se puede saltar |
| 3 | ¿Viene cargado o vacío? | `loadState` | Elegir | — |
| 4 | Escanea el sello | `sealNumber` | Escanear | se puede saltar |
| 5 | Referencia de la cita (ASN o embarque), si hay | `appointmentReference` | Escanear | se puede saltar |
| 6 | Placas | `plate` | Escribir | se puede saltar |
| 7 | Nombre del operador | `driverName` | Escribir | se puede saltar |
| 8 | Tipo de equipo | `kind` | Elegir | sugerido: trailer |

Al terminar dice: *Entrada registrada: {number} ({loadState}).*

```mermaid
flowchart TD
  inicio(["Toca Caseta"])
  p0["Escanear: Escanea o escribe el número del remolque"]
  p1["Escanear: Transportista · se puede saltar"]
  p2["Elegir: ¿Viene cargado o vacío?"]
  p3["Escanear: Escanea el sello · se puede saltar"]
  p4["Escanear: Referencia de la cita (ASN o embarque), si hay · se puede saltar"]
  p5["Escribir: Placas · se puede saltar"]
  p6["Escribir: Nombre del operador · se puede saltar"]
  p7["Elegir: Tipo de equipo · sugerido: trailer"]
  comando[["Manda yard.check_in"]]
  fin(["Aviso verde: Entrada registrada: «number» («loadState»)."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p7
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-yard-move"></a>

## 🚚 Mover remolque (`yard_move`)

Comando que llama al final: `yard.move_confirm` · permiso `yard.move_confirm` · trabaja con tareas de yard_move.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea el remolque | `number` | Escanear | — |
| 2 | Escanea dónde está (cajón o puerta) | `fromCode` | Escanear | — |
| 3 | Escanea dónde lo dejaste | `toCode` | Escanear | — |
| 4 | Motivo si no es el destino de la tarea | `overrideReason` | Escribir | solo si toCode no es lo que pedía la tarea; se puede saltar |

Al terminar dice: *Remolque {number} movido a {toCode}.*

```mermaid
flowchart TD
  inicio(["Toca Mover remolque"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea el remolque"]
  p1["Escanear: Escanea dónde está (cajón o puerta)"]
  p2["Escanear: Escanea dónde lo dejaste"]
  d3{"¿toCode no es lo que pedía la tarea?"}
  p3["Escribir: Motivo si no es el destino de la tarea · se puede saltar"]
  comando[["Manda yard.move_confirm"]]
  fin(["Aviso verde: Remolque «number» movido a «toCode»."])
  salida(["Salir al menú"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> d3
  d3 -->|"sí"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
```

<a id="flujo-return-receive"></a>

## ↩️ Recibir devolución (`return_receive`)

Comando que llama al final: `rma.receive_line` · permiso `rma.receive_line` · se repite sin salir.

Paso previo (una vez): Escanea la mesa de devoluciones → Escanea la RMA y abre con `rma.receive_open`.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea el artículo | `sku` | Escanear | — |
| 2 | Cantidad | `qty` | Capturar número | sugerido: 1 |
| 3 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 4 | Caducidad | `expiryDate` | Capturar fecha | solo si el artículo maneja caducidad; se puede saltar |
| 5 | Serie | `serial` | Escanear | solo si el artículo maneja serie; se puede saltar |
| 6 | ¿Cómo llegó? | `condition` | Elegir | sugerido: good |
| 7 | Nota | `note` | Escribir | se puede saltar; detrás de "Más datos" |

Al terminar dice: *Recibidas {qty} de {sku} en la devolución ({condition}).*

```mermaid
flowchart TD
  inicio(["Toca Recibir devolución"])
  previo0["Escanea la mesa de devoluciones"]
  previo1["Escanea la RMA (se puede saltar)"]
  previo_cmd[["Abre con rma.receive_open (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  p1["Capturar número: Cantidad · sugerido: 1"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  d3{"¿el artículo maneja caducidad?"}
  p3["Capturar fecha: Caducidad · se puede saltar"]
  d4{"¿el artículo maneja serie?"}
  p4["Escanear: Serie · se puede saltar"]
  p5["Elegir: ¿Cómo llegó? · sugerido: good"]
  d6{"¿Tocó 'Más datos'?"}
  p6["Escribir: Nota · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda rma.receive_line"]]
  fin(["Aviso verde: Recibidas «qty» de «sku» en la devolución («condition»)."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sí"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"sí"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p6
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-return-inspect"></a>

## 🔍 Inspeccionar devolución (`return_inspect`)

Comando que llama al final: `rma.inspect` · permiso `rma.inspect` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la RMA | `rmaNumber` | Escanear | — |
| 2 | Escanea el artículo | `sku` | Escanear | — |
| 3 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 4 | Serie | `serial` | Escanear | solo si el artículo maneja serie; se puede saltar |
| 5 | Cantidad | `qty` | Capturar número | sugerido: 1 |
| 6 | Destino | `disposition` | Elegir | — |
| 7 | Ubicación destino (si regresa a disponible) | `toLocationCode` | Escanear | solo si disposition es restock; se puede saltar |
| 8 | Motivo | `reason` | Escribir | se puede saltar; detrás de "Más datos" |

Al terminar dice: *Devolución {rmaNumber}: {qty} de {sku} a {disposition}.*

```mermaid
flowchart TD
  inicio(["Toca Inspeccionar devolución"])
  p0["Escanear: Escanea la RMA"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  d3{"¿el artículo maneja serie?"}
  p3["Escanear: Serie · se puede saltar"]
  p4["Capturar número: Cantidad · sugerido: 1"]
  p5["Elegir: Destino"]
  d6{"¿disposition es restock?"}
  p6["Escanear: Ubicación destino (si regresa a disponible) · se puede saltar"]
  d7{"¿Tocó 'Más datos'?"}
  p7["Escribir: Motivo · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda rma.inspect"]]
  fin(["Aviso verde: Devolución «rmaNumber»: «qty» de «sku» a «disposition»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"sí"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"sí"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p7
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-kit-stage"></a>

## 🧩 Llevar componentes (`kit_stage`)

Comando que llama al final: `kit.stage` · permiso `kit.stage` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la orden de armado | `woNumber` | Escanear | — |
| 2 | Escanea la ubicación origen | `fromLocationCode` | Escanear | — |
| 3 | Escanea el componente | `sku` | Escanear | — |
| 4 | Lote | `lotCode` | Escanear | solo si el artículo maneja lote; se puede saltar |
| 5 | Cantidad | `qty` | Capturar número | — |

Al terminar dice: *Llevadas {qty} de {sku} a la orden {woNumber}.*

```mermaid
flowchart TD
  inicio(["Toca Llevar componentes"])
  p0["Escanear: Escanea la orden de armado"]
  p1["Escanear: Escanea la ubicación origen"]
  p2["Escanear: Escanea el componente"]
  d3{"¿el artículo maneja lote?"}
  p3["Escanear: Lote · se puede saltar"]
  p4["Capturar número: Cantidad"]
  comando[["Manda kit.stage"]]
  fin(["Aviso verde: Llevadas «qty» de «sku» a la orden «woNumber»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sí"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

<a id="flujo-kit-build"></a>

## 🎁 Armar kit (`kit_build`)

Comando que llama al final: `kit.build` · permiso `kit.build` · se repite sin salir.

| # | Pantalla | Campo | Tipo | Notas |
|---|---|---|---|---|
| 1 | Escanea la orden de armado | `woNumber` | Escanear | — |
| 2 | Kits armados | `qty` | Capturar número | sugerido: 1 |
| 3 | Lote del kit | `kitLotCode` | Escanear | se puede saltar |

Al terminar dice: *Armados {qty} kits de la orden {woNumber}.*

```mermaid
flowchart TD
  inicio(["Toca Armar kit"])
  p0["Escanear: Escanea la orden de armado"]
  p1["Capturar número: Kits armados · sugerido: 1"]
  p2["Escanear: Lote del kit · se puede saltar"]
  comando[["Manda kit.build"]]
  fin(["Aviso verde: Armados «qty» kits de la orden «woNumber»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

