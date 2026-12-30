# Manual de usuario · Moda y e-commerce (Paso Firme)

**Español** · [English](../../en/manuales/usuario/moda.md) · [简体中文](../../zh-CN/manuales/usuario/moda.md) · [日本語](../../ja/manuales/usuario/moda.md) · [Português](../../pt-BR/manuales/usuario/moda.md) · [Deutsch](../../de/manuales/usuario/moda.md)

## En una pantalla

- **Qué es:** cómo se opera almacen-abierto en un centro de e-commerce de calzado y ropa (ejemplo "Paso Firme"): solo lo que cambia respecto al manual estándar, como surtir y empacar pieza por pieza y las devoluciones con cambio de talla.
- **Ve directo a:** [2. Qué cambia](#2-qué-cambia-respecto-al-estándar) · [7. Surtir pieza por pieza](#7-surtir-pieza-por-pieza) · [9. Devoluciones y cambios de talla](#9-devoluciones-y-cambios-de-talla) · [11. Excepciones](#11-excepciones-propias-de-moda)

Este manual muestra cómo se adapta almacen-abierto a un **centro de
e-commerce de calzado y ropa**: muchos pedidos de una o dos piezas, un SKU por
talla, empaque pieza por pieza y muchas devoluciones. Solo explica lo que
**cambia o se agrega** respecto al producto estándar; para lo demás sigue el
[manual estándar](estandar.md).

> [!NOTE]
> **Paso Firme** es una marca ficticia. El almacén de ejemplo es **MOD ·
> Centro de e-commerce de moda (demo)** con el tema **Pasarela** (ciruela y
> coral sobre marfil, letra geométrica). Se carga con `pnpm seed:nicho moda`.
> Los productos (calzado Flexi y Quirelli, jeans Levi's 501) son reales, con su
> estilo, color y talla según la tienda en línea de la marca; los códigos de
> barras son internos de la demo (empiezan con 29).

---

## Índice

1. [Cómo se ve](#1-cómo-se-ve)
2. [Qué cambia respecto al estándar](#2-qué-cambia-respecto-al-estándar)
3. [Productos y tallas del ejemplo](#3-productos-y-tallas-del-ejemplo)
4. [El almacén: huecos y reserva](#4-el-almacén-huecos-y-reserva)
5. [Un día de e-commerce](#5-un-día-de-e-commerce)
6. [Recibir la temporada](#6-recibir-la-temporada)
7. [Surtir pieza por pieza](#7-surtir-pieza-por-pieza)
8. [Empacar pieza por pieza](#8-empacar-pieza-por-pieza)
9. [Devoluciones y cambios de talla](#9-devoluciones-y-cambios-de-talla)
10. [Contar una corrida de tallas](#10-contar-una-corrida-de-tallas)
11. [Excepciones propias de moda](#11-excepciones-propias-de-moda)
12. [Cómo se configuró (para replicarlo)](#12-cómo-se-configuró-para-replicarlo)
13. [Pedirle a una IA que lo adapte a tu tienda](#13-pedirle-a-una-ia-que-lo-adapte-a-tu-tienda)

---

## 1. Cómo se ve

| Inicio de sesión | Menú de piso |
|---|---|
| ![Inicio de sesión con la marca Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/login.png?raw=true) | ![Menú de piso con el tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-menu.png?raw=true) |

| Celular: menú | Celular: surtir |
|---|---|
| ![Menú en celular con el tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/menu-celular.png?raw=true) | ![Surtir en celular con el tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

Usuarios del ejemplo: `mod_operador`, `mod_supervisor` y `mod_calidad`.

---

## 2. Qué cambia respecto al estándar

| Tema | Estándar | En moda y e-commerce |
|---|---|---|
| Artículo | Un SKU por producto. | Un SKU por **estilo + color + talla** (la matriz). El estilo 415306 café son 11 SKU. |
| Datos del artículo | Descripción. | Atributos **estilo**, **color**, **talla**, **ancho**, **corte**, **temporada**. |
| Pedidos | Varias líneas, cajas completas. | Muchos pedidos de **una o dos piezas**, cada uno a un cliente final con dirección. |
| Ubicaciones | Según configuración. | **Un SKU por hueco** en surtido (que no se confundan tallas) y reserva en cajas master. |
| Empaque | Opcional, con cantidad. | **Obligatorio y pieza por pieza**: cada escaneo es una pieza. |
| Caja de envío | Libre. | Catálogo: **ECO-ZAP** (un par) y **ECO-MED** (mediana). |
| Devoluciones | Ocasionales. | Altas (en ropa en línea rondan una de cada cuatro); plazo de **30 días**. |
| Lote y caducidad | Según el artículo. | No aplica. |

---

## 3. Productos y tallas del ejemplo

**La corrida del estilo 415306** (Flexi, sneaker casual hombre, café, ancho
EEE, corte sintético, par en caja individual):

| Talla | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SKU `MOD-FX-415306-CAF-` | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |

Otros artículos (talla 27 de ejemplo):

| SKU | Producto | Presentación |
|---|---|---|
| MOD-FX-415307-CAF-27 | Flexi sneaker slip on 415307 café | Par en caja individual |
| MOD-FX-419801-NEG-27 | Flexi sneaker casual 419801 negro | Par en caja individual |
| MOD-FX-421503-NEG-27 | Flexi slip on semivestir piel 421503 negro | Par en caja individual |
| MOD-FX-419409-CAF-27 | Flexi botín casual de piel 419409 café (otoño-invierno) | Par en caja individual |
| MOD-FX-420903-CAF-27 | Flexi sneaker chunky 420903 café | Par en caja individual |
| MOD-QUI-88701-NEG-27 | Quirelli zapato casual de oficina 88701 negro | Par en caja individual |
| MOD-LEV-501-0193-3232 | Levi's 501 Original 00501-0193 azul, cintura 32 largo 32 | Pieza doblada |
| MOD-LEV-501-0193-3832 | Levi's 501 Original 00501-0193 azul, cintura 38 largo 32 | Pieza doblada |

> [!TIP]
> Lee el SKU de derecha a izquierda: la **talla** va al final. Así,
> `MOD-FX-415306-CAF-27` y `MOD-FX-415306-CAF-27.5` son casi iguales en la
> etiqueta: por eso cada talla tiene su propio hueco.

---

## 4. El almacén: huecos y reserva

```mermaid
flowchart LR
  REC[REC-01<br/>andén] --> RES[RES: R1-..<br/>reserva en caja master]
  RES -->|reabasto| PICK[PICK: P1-.. y P2-..<br/>un SKU por hueco<br/>recorrido en serpentina]
  PICK --> PREP[PREP-01<br/>empaque]
  PREP --> EMB[EMB-01<br/>paquetería]
  DEV[DEV-01<br/>mesa de devoluciones] -->|buen estado| PICK
```

| Zona | Ubicaciones | Regla |
|---|---|---|
| Surtido pieza por pieza (PICK) | P1-01-01-01 …, P2-… (anaquel, 4 niveles, 3 posiciones) | Un SKU por hueco; las tareas salen en serpentina (un pasillo de ida, el siguiente de regreso). |
| Reserva (RES) | R1-01-01-01 … | Cajas master; aquí se acomoda lo que llega. |
| Andenes, preparación, devoluciones | REC-01, PREP-01, EMB-01, DEV-01 | Como en el estándar. |

Familias: **MOD-CALZADO** (Calzado) y **MOD-ROPA** (Ropa).

![Inventario de moda: cada talla en su hueco](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 5. Un día de e-commerce

```mermaid
sequenceDiagram
  participant P as Proveedor
  participant O as Operador (mod_operador)
  participant S as Supervisor (mod_supervisor)
  participant C as Cliente final
  P->>O: Llega la temporada: botín nuevo y resurtido de tallas 26, 27 y 28
  O->>O: Recibir y acomodar a la reserva
  S->>S: Entran pedidos web de 1 o 2 piezas
  S->>O: Ola de surtido
  O->>O: Surte, un hueco de la talla 27 está vacío
  O->>O: Empaca pieza por pieza (rechaza una talla equivocada)
  S->>C: Embarca con guía de paquetería
  C->>S: Pide cambio de talla (RMA)
  O->>O: Recibe la devolución, la inspecciona y regresa a su hueco
  O->>O: Cuenta la corrida 25, 25.5 y 26
```

---

## 6. Recibir la temporada

Diagrama base: [Recibir del estándar](estandar.md#71-recibir-mercancía). Lo que cambia en moda:

```mermaid
flowchart LR
  A(["Andén y ASN"]) --> B["Escanear la caja del par<br/>o la caja master"]
  B --> C{"¿La talla está dada de alta?"}
  C -->|no| X1["Artículo desconocido"]
  C -->|sí| D["Cantidad; sin lote ni caducidad"]
  D --> E["Cerrar recibo"]
  E --> F{"¿La master traía otra corrida?"}
  F -->|sí| G(["Faltante de una talla y sobrante<br/>de otra en Recepción"])
  F -->|no| H(["Acomodar a la reserva R1-…"])
```

Se recibe con **Recibir** del [estándar](estandar.md#71-recibir-mercancía). En
moda no hay lote ni caducidad: esos pasos no aparecen (solo salen sin red; ahí
toca **Saltar**).

1. Andén `REC-01`, aviso `ASN-MOD-1`.
2. Escanea la caja individual de cada par (o la caja master si está dada de
   alta con su factor) y la cantidad.
3. **Cerrar recibo**. Si la caja master traía otra corrida de tallas que la
   anunciada, verás las diferencias (faltante de una talla, sobrante de otra)
   en **Recepción**.
4. Acomoda a la reserva `R1-…` con **Acomodar**.

| Computadora | Celular |
|---|---|
| ![Recibir en el centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-recibir.png?raw=true) | ![Recibir en celular, tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-recibir.png?raw=true) |

> [!WARNING]
> Si una caja trae una talla que no está dada de alta (por ejemplo la 31),
> recíbela con **Artículo desconocido**; no la metas como "la 30, que es
> parecida".

---

## 7. Surtir pieza por pieza

Diagrama base: [Surtir del estándar](estandar.md#75-surtir). Lo que cambia:

```mermaid
flowchart LR
  A(["Ola con carrito o<br/>hora de corte"]) --> B["Escanear hueco y caja del par"]
  B --> C(["Surtida 1 pieza; siguiente tarea"])
  B -.->|hueco vacío| D["Tarjeta Ubicación vacía"]
  D --> E(["Conteo del hueco y la tarea<br/>se reasigna a la reserva"])
```

Los pedidos web son de una o dos piezas, con número `WEB-MOD-1-0001`, etc.

1. El supervisor arma la ola en **Olas**. Para muchos pedidos de una pieza,
   el método **Carrito (cluster, un contenedor por pedido)** ahorra
   recorridos; con **Hora de corte** separas lo que debe salir hoy.
2. El surtidor usa **Surtir** o **Surtir a carrito** del
   [estándar](estandar.md#75-surtir). En la tarea verás el hueco y la talla.
3. Escanea el hueco, escanea la caja del par y confirma `1`.

| Computadora | Celular |
|---|---|
| ![Surtir en el centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-surtir.png?raw=true) | ![Surtir en celular, tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

**Hueco vacío.** Ejemplo del escenario: llegas al hueco de la talla 27 y no hay
nada (el par quedó mal acomodado).

1. Toca **Atrás** y abre la tarjeta **Ubicación vacía**.
2. Toca la **misma tarea** en la lista.
3. *Escanea la ubicación vacía* (la de la tarea) y un comentario.
4. **Hecho.** El sistema pide conteo de ese hueco y reasigna la tarea (y las
   demás que apuntaban ahí) a otra ubicación con existencia, por ejemplo la
   reserva recién recibida.

---

## 8. Empacar pieza por pieza

Diagrama base: [Empacar del estándar](estandar.md#710-empacar). Lo que cambia:

```mermaid
flowchart TD
  A(["Pedido surtido"]) --> B["Sugerir cajas: ECO-ZAP o ECO-MED"]
  B --> C["Abrir caja"]
  C --> D["Escanear cada pieza, cantidad 1"]
  D --> E{"¿Es del pedido?"}
  E -->|otra talla| X1["No está surtido para<br/>este pedido: revisa la etiqueta"]
  X1 --> D
  E -->|sí| F["Cerrar caja e imprimir"]
  D -.->|teclearon otra cantidad| X2["Empaque pieza por pieza"]
  F --> G{"¿Cuadra con lo surtido?"}
  G -->|no| X3["Dice qué falta"]
  X3 --> C
  G -->|sí| H(["Terminar pedido y embarcar<br/>con su guía"])
```

En este almacén el empaque es **obligatorio** y **pieza por pieza**: no se
teclean cantidades, cada escaneo es un par o una prenda.

1. **Empaque** → toca el pedido surtido.
2. **Sugerir cajas**: te dice qué caja del catálogo usar. Un par cabe en
   **ECO-ZAP** (caja de envío para un par, 36 × 24 × 14 cm, hasta 5 kg); dos
   piezas van en **ECO-MED** (40 × 30 × 25 cm, hasta 10 kg).
3. **Abrir caja**.
4. Escanea el par → en *Cantidad de …* deja el `1` y presiona **Enter**.
   Repite por cada pieza.
5. **Cerrar caja** → imprime la etiqueta.
6. **Terminar pedido**.

![Empaque pieza por pieza](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true)

Mensajes que verás:

- Escaneaste una talla que no es del pedido: *MOD-FX-415306-CAF-30 no está
  surtido para este pedido (o ya está todo empacado).* Revisa la etiqueta del
  par: es el error más caro de e-commerce (el cliente devuelve y pide otra vez).
- Cambiaste la cantidad: *Empaque pieza por pieza: escanea cada pieza, sin
  capturar cantidad.* Deja el `1`.
- Faltó escanear algo al terminar: *El empaque no cuadra con lo surtido…* con
  lo que falta.

El supervisor embarca cada pedido con su guía de paquetería (la pone la
integración con la paquetería, o se captura en **Comandos → shipment.ship**,
campo `trackingNumber`).

---

## 9. Devoluciones y cambios de talla

Diagrama base: [Devoluciones del estándar](estandar.md#88-devoluciones-vas-y-kits). Lo que cambia:

```mermaid
flowchart TD
  A(["RMA: cambio de talla"]) --> B{"¿Dentro de 30 días?"}
  B -->|no| B1["Pendiente de aprobación"]
  B -->|sí| C["Recibir devolución en DEV-01"]
  B1 --> C
  C --> D{"¿Cómo llegó?"}
  D -->|buen estado| E["Inspeccionar"]
  D -->|abierto| E
  D -->|dañado o usado| F(["Reacondicionar, cuarentena<br/>o destrucción"])
  E --> G{"Destino"}
  G -->|sin uso| H(["Reacomodar al hueco de su talla"])
  G -->|caja o etiqueta| I(["Reacondicionar: trabajo VAS"])
  G -->|duda| J(["Cuarentena"])
```

Ejemplo del escenario: el cliente del primer pedido pidió otra talla.

**Supervisor: autorizar (RMA).**

1. **Devoluciones → Autorizar devolución (RMA)**.
2. *Pedido original*: `WEB-MOD-1-0001`.
3. *Motivo*: "Cambio de talla".
4. *Artículos*: `MOD-FX-415306-CAF-25, 1`.
5. Crea la RMA. Fuera de los **30 días** pide aprobación.

**Operador: recibir.** Tarjeta **Recibir devolución**:

1. *Escanea la mesa de devoluciones*: `DEV-01`.
2. *Escanea la RMA*.
3. Escanea el par, cantidad `1`, *¿Cómo llegó?* **Buen estado** (o
   **Abierto** si la caja viene abierta, **Dañado** si está usado o roto).
4. **Cerrar recepción**. El par queda en cuarentena hasta inspeccionarlo.

**Inspeccionar.** Tarjeta **Inspeccionar devolución** o **Devoluciones → Por
inspeccionar → Inspeccionar**:

1. Revisa suela, caja y etiquetas.
2. *Destino*: **Reacomodar** (a disponible) si está sin uso; **Reacondicionar**
   si solo hay que cambiar la caja o re-etiquetar (crea trabajo VAS);
   **Cuarentena** si hay duda.
3. *Ubicación destino*: el hueco de esa talla (búscalo en **Inventario**).
4. Motivo: "Caja y par sin uso".

![Devoluciones en el centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

> [!IMPORTANT]
> Un par dañado o con señales de uso no puede volver a disponible. Va a
> reacondicionar, a cuarentena o a destrucción con evidencia.

---

## 10. Contar una corrida de tallas

Diagrama base: [Contar del estándar](estandar.md#77-contar). Lo que cambia:

```mermaid
flowchart LR
  A(["Contar tallas vecinas<br/>de un estilo juntas"]) --> B{"¿El par es de la talla del hueco?"}
  B -->|sí| C["Contarlo"]
  B -->|no| D["Escanear su etiqueta real"]
  D --> E["Faltante en un hueco,<br/>sobrante en el otro"]
  E --> F(["Supervisor: Rechazar diferencias<br/>y Mover el par, no ajustar"])
```

Se cuenta con **Contar** del [estándar](estandar.md#77-contar). El error
típico de moda es la **talla cruzada**: la 26 en el hueco de la 25.5. Por eso
se cuentan juntas las tallas vecinas de un estilo (en el ejemplo 25, 25.5 y 26).

| Computadora | Celular |
|---|---|
| ![Contar en el centro de moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-contar.png?raw=true) | ![Contar en celular, tema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-contar.png?raw=true) |

Si encuentras un par de otra talla en el hueco, **no lo cuentes como esa
talla**: escanea la etiqueta real del par. El conteo mostrará faltante en un
hueco y sobrante en el otro; el supervisor **Rechaza** las diferencias y
mueve el par a su hueco con **Mover**, en lugar de ajustar.

---

## 11. Excepciones propias de moda

| Pasó esto | Mensaje o señal | Qué haces |
|---|---|---|
| Hueco vacío al surtir | — | Tarjeta **Ubicación vacía**. |
| Talla equivocada al empacar | *… no está surtido para este pedido…* | Revisa la etiqueta; vuelve a escanear el par correcto. |
| Cantidad tecleada en empaque | *Empaque pieza por pieza: escanea cada pieza…* | Deja el `1`. |
| Dos tallas en un hueco | *La ubicación … no admite mezclar artículos (ya tiene …).* | Usa otro hueco. |
| Caja master con otra corrida | Faltante y sobrante en **Recepción** | El supervisor lo atiende con el proveedor. |
| Talla no dada de alta | *No encontré el artículo…* | **Artículo desconocido**. |
| Cliente devuelve algo usado | — | **Dañado** al recibir; a cuarentena o destrucción. |
| Devolución fuera de plazo | Queda pendiente de aprobación | El supervisor decide. |
| Talla cruzada en conteo | Faltante en un hueco, sobrante en otro | Rechazar diferencias y **Mover**. |

---

## 12. Cómo se configuró (para replicarlo)

| Regla | Ajuste o dato | Nivel | Valor |
|---|---|---|---|
| Empaque obligatorio | `outbound.require_packing` | almacén MOD | `true` |
| Pieza por pieza | `outbound.pack_scan_each` | almacén MOD | `true` |
| Acomodo a reserva | `inbound.putaway_zone_codes` | almacén MOD | `RES` |
| Plazo de devolución | `returns.window_days` | almacén MOD | `30` |
| Cajas de envío | Catálogo de cajas (`carton.type_set`) | organización | ECO-ZAP, ECO-MED |
| Un SKU por hueco | Ubicaciones generadas sin mezclar artículos | zona PICK | — |
| Recorrido | Ruta en serpentina al generar | zona PICK | `serpentine` |
| Tema | `ui.theme` | almacén MOD | Pasarela, "Paso Firme" |

Las tallas se dieron de alta como un SKU cada una con sus atributos (estilo,
color, talla, temporada). Si quieres que la pistola pida **escanear siempre**
(sin teclear) en las pantallas de piso, como Surtir, Administración lo activa en
**Personalizar → Pantallas RF**. Para reglas como "las devoluciones de la
temporada pasada van directo a liquidación", ve al
[manual de reglas propias](../../manual-reglas-propias.md).

---

## 13. Pedirle a una IA que lo adapte a tu tienda

```text
Te paso el manual estándar de almacen-abierto y el de moda. Adáptalo a mi
bodega: tienda en línea de ropa deportiva de mujer, tallas CH, M, G y XG,
prendas dobladas en bolsa y algunas colgadas, envíos por paquetería y
devoluciones en tienda física que llegan a la bodega cada semana. Usa los
botones y mensajes del manual, sin inventar pantallas. Ejemplos: leggings
modelo 2201 negro (CH a XG) y sudadera 3105 gris (CH a XG). Al final, dime
qué ajustes y reglas propias tendría que dar de alta, paso a paso.
```

Para lo demás sigue el [manual estándar](estandar.md).
