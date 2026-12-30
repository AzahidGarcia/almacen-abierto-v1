# Manual de usuario · Refacciones (El Pistón)

**Español** · [English](../../en/manuales/usuario/refacciones.md) · [简体中文](../../zh-CN/manuales/usuario/refacciones.md) · [日本語](../../ja/manuales/usuario/refacciones.md) · [Português](../../pt-BR/manuales/usuario/refacciones.md) · [Deutsch](../../de/manuales/usuario/refacciones.md)

Este manual muestra cómo se adapta almacen-abierto a una **distribuidora de
refacciones automotrices**: muchas partes chicas, llantas, acumuladores
(material peligroso) y cascos que regresan los talleres. Solo explica lo que
**cambia o se agrega** respecto al producto estándar; para lo demás sigue el
[manual estándar](estandar.md).

> [!NOTE]
> **El Pistón** es una marca ficticia. El almacén de ejemplo es **REF ·
> Distribuidora de refacciones (demo)** con el tema **Taller** (gris acero y
> amarillo de seguridad, letra condensada y pantallas compactas para leer
> rápido en la pistola). Se carga con `pnpm seed:nicho refacciones`. Los
> productos son reales (acumuladores LTH, bujías NGK, balatas Nissan, filtro
> FRAM, llanta Michelin); los códigos de barras son internos de la demo
> (empiezan con 29).

---

## Índice

1. [Cómo se ve](#1-cómo-se-ve)
2. [Qué cambia respecto al estándar](#2-qué-cambia-respecto-al-estándar)
3. [Productos del ejemplo](#3-productos-del-ejemplo)
4. [El almacén](#4-el-almacén)
5. [Un día en la distribuidora](#5-un-día-en-la-distribuidora)
6. [Recibir: el lote es la fecha de fabricación](#6-recibir-el-lote-es-la-fecha-de-fabricación)
7. [Acumuladores: solo en zona para corrosivos](#7-acumuladores-solo-en-zona-para-corrosivos)
8. [Surtir y embarcar con faltante](#8-surtir-y-embarcar-con-faltante)
9. [Cascos: recibir y devolver al fabricante](#9-cascos-recibir-y-devolver-al-fabricante)
10. [Excepciones propias de refacciones](#10-excepciones-propias-de-refacciones)
11. [Cómo se configuró (para replicarlo)](#11-cómo-se-configuró-para-replicarlo)

---

## 1. Cómo se ve

| Inicio de sesión | Menú de piso |
|---|---|
| ![Inicio de sesión con la marca El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/login.png?raw=true) | ![Menú de piso con el tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-menu.png?raw=true) |

| Celular: menú | Celular: surtir |
|---|---|
| ![Menú en celular con el tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/menu-celular.png?raw=true) | ![Surtir en celular con el tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

Usuarios del ejemplo: `ref_operador`, `ref_supervisor` y `ref_calidad`.

---

## 2. Qué cambia respecto al estándar

| Tema | Estándar | En refacciones |
|---|---|---|
| Lote | Según el artículo. | **Todo** se controla por lote: el lote es la **fecha de fabricación** (en la llanta, la semana y año del código DOT). |
| Rotación | FIFO. | **FIFO por fabricación**: un acumulador viejo pierde carga y una llanta envejece aunque no se use. |
| Material peligroso | Según configuración. | El acumulador (clase 8, corrosivo) solo va en ubicaciones **aptas para peligrosos**, y lejos de inflamables y aerosoles. |
| Capacidad | Según configuración. | Rack de llantas: **8 llantas por posición**; anaquel de acumuladores: **300 kg por posición**. |
| Faltante al surtir | Decisión ante faltante. | No detiene el pedido: se embarca lo que hay (**embarque parcial**). |
| Devoluciones | RMA del cliente. | Además, los talleres regresan el **casco** (acumulador usado) para devolverlo al fabricante. |

---

## 3. Productos del ejemplo

| SKU | Producto | Presentación | Lo que importa |
|---|---|---|---|
| REF-LTH-24F-710 | LTH acumulador L-24F-710 AGM 12 V 70 Ah | Pieza, 16.77 kg, 27.8 × 17.4 × 21.9 cm | Clase 8 (corrosivo). |
| REF-LTH-47-660 | LTH acumulador L-47(LN2)-660 AGM 12 V 60 Ah | Pieza, 17.35 kg | Clase 8. |
| REF-LTH-24R-530 | LTH acumulador L-24R-530 | Pieza, 17.37 kg | Clase 8. |
| REF-NGK-BKR6E11 | NGK bujía BKR6E-11 | Pieza, 46 g | Parte chica. |
| REF-NGK-IZFR6B | NGK bujía de iridio IZFR6B | Pieza, 49 g | Parte chica. |
| REF-NIS-410602581R | Nissan balatas delanteras 410602581R | Juego, 1.26 kg | Parte chica. |
| REF-NIS-41060ZC025 | Nissan juego de balatas de disco 41060ZC025 | Juego, 2.22 kg | Parte chica. |
| REF-FRAM-PH3593A | FRAM filtro de aceite Extra Guard PH3593A | Pieza | Parte chica. |
| REF-MICH-2055516-P4 | Michelin Primacy 4 205/55 R16 91W | Pieza, 63.2 cm de diámetro × 20.5 cm | Lote = código DOT. |
| REF-CASCO-ACUM | Casco de acumulador usado | Pieza, 16 kg de referencia | Núcleo por regresar al fabricante. |

---

## 4. El almacén

```mermaid
flowchart LR
  REC[REC-01<br/>andén] --> CHI[CHI: A-..<br/>partes chicas en anaquel]
  REC --> LLA[LLA: L-..<br/>rack de llantas, 8 por posición]
  REC --> BAT[BAT: B-..<br/>acumuladores, apto clase 8<br/>300 kg por posición]
  TALLER[Taller regresa casco] --> CAS[CASCOS-01<br/>piso, apto clase 8]
  CAS -->|devolución a proveedor| EMB[EMB-01]
  CHI --> PREP[PREP-01]
  LLA --> PREP
  BAT --> PREP
  PREP --> EMB
```

![Ubicaciones de la distribuidora de refacciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

---

## 5. Un día en la distribuidora

1. Llega el mayorista con aviso: bujías, balatas, filtro, llantas y acumuladores.
2. Se recibe con lote de fabricación y se acomoda cada familia en su zona. Un
   acumulador que alguien quiso dejar en partes chicas es rechazado.
3. Entran pedidos de Taller Norte, Taller Sur y Flotilla Centro.
4. Al surtir, las balatas no están en su hueco: se reporta faltante y el
   pedido sale parcial.
5. El taller que compró el acumulador regresa el casco del viejo; se recibe y
   se devuelve al fabricante para su nota de crédito.
6. Conteo de llantas y acumuladores (alto valor).

---

## 6. Recibir: el lote es la fecha de fabricación

Diagrama base: [Recibir del estándar](estandar.md#71-recibir-mercancía). Lo que cambia:

```mermaid
flowchart LR
  A(["Línea en Recibir"]) --> B{"¿Qué artículo?"}
  B -->|llanta| C["Lote: semana y año del DOT"]
  B -->|otro| D["Lote: fecha de fabricación"]
  C --> E["Caducidad: no se pregunta"]
  D --> E
  E --> F(["Recibido"])
  A -.->|sin lote| X["Se controla por lote:<br/>captura el lote"]
```

Con **Recibir** del [estándar](estandar.md#71-recibir-mercancía):

- *Lote*: obligatorio. Escribe la fecha de fabricación que trae la etiqueta
  (en el ejemplo, `F20261119` para el 19 de noviembre de 2026). En llantas,
  los cuatro dígitos del final del código DOT en el costado (semana y año:
  `4726` es la semana 47 de 2026). El aviso de la demo trae `DOT126`, un lote
  de ejemplo que no sigue ese formato.
- *Caducidad*: no aplica y el paso no aparece (solo sale sin red; ahí toca
  **Saltar**).

| Computadora | Celular |
|---|---|
| ![Recibir en la distribuidora](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-recibir.png?raw=true) | ![Recibir en celular, tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-recibir.png?raw=true) |

---

## 7. Acumuladores: solo en zona para corrosivos

```mermaid
flowchart TD
  A(["Destino de un acumulador"]) --> B{"¿Ubicación apta<br/>para peligrosos?"}
  B -->|no| X1["Aviso rojo: clase 8 y la ubicación<br/>no es apta"]
  B -->|sí| C{"¿Aguanta el peso?"}
  C -->|no| X2["Quedaría con más de 300 kg"]
  C -->|sí| D{"¿Hay clase 3 o 2.1<br/>en la ubicación?"}
  D -->|sí| X3["Incompatible: separar"]
  D -->|no| E(["Acomodado en B-…"])
  X1 --> A
  X2 --> A
  X3 --> A
```

El acumulador trae ácido (clase 8). Solo se guarda en ubicaciones marcadas
como **aptas para peligrosos** (`B-…` y `CASCOS-01`).

Ejemplo del escenario: el montacarguista quiere dejarlo en partes chicas
"porque no hay lugar en baterías":

- Escanea `A-01-01-01` con el motivo.
- Sale en rojo: *REF-LTH-24F-710 es material peligroso (clase 8) y la
  ubicación A-01-01-01 no está marcada como apta para peligrosos.*
- Llévalo a la ubicación sugerida en `B-…`, o avisa al supervisor si de verdad
  no hay lugar.

Otros mensajes de esta zona:

- *La ubicación B-01-01-01 no aguanta el peso: quedaría con 301.86 kg de 300
  kg.* (caben 17 acumuladores de 16.77 kg; el 18 ya no).
- Si entran aditivos inflamables (clase 3) o aerosoles (clase 2.1): *… (clase
  8) es incompatible con … (clase 3) que ya está en …*. La tabla de
  segregación ya está cargada.

> [!WARNING]
> Un acumulador con fuga se trata como **Artículo dañado**: no lo muevas sin
> guantes ni lo dejes en anaquel común.

---

## 8. Surtir y embarcar con faltante

Diagrama base: [Surtir del estándar](estandar.md#75-surtir). Lo que cambia con un faltante:

```mermaid
flowchart TD
  A(["Tarea con el lote más viejo"]) --> B{"¿Está en el hueco?"}
  B -->|sí| C(["Surtir normal"])
  B -->|no| D["Reportar faltante: 0"]
  D --> E{"¿Hay otra ubicación?"}
  E -->|sí| F(["Se reasigna"])
  E -->|no| G["Línea corta y conteo del hueco"]
  G --> H{"¿Acordaron embarque parcial?"}
  H -->|sí| I(["shipment.ship con allowPartial"])
  H -->|no| J(["El pedido espera: no está completo"])
```

Se surte con **Surtir** del [estándar](estandar.md#75-surtir). La tarea trae
el lote más viejo (FIFO por fabricación).

Ejemplo del escenario: las balatas no están en su hueco.

1. En la tarea, **Reportar faltante**.
2. *¿Cuántas piezas encontraste en A-…?*: `0`.
3. El sistema busca otra ubicación; si no hay, la línea queda corta y pide
   conteo de ese hueco.

El pedido queda **en surtido** (incompleto), así que en **Pedidos** no aparece
el botón **Embarcar**. El supervisor embarca lo que hay desde **Comandos →
shipment.ship** con el pedido y **allowPartial** activado. Sin eso sale *El
pedido … no está completo. Usa "embarque parcial" si así lo acordaron.*

| Computadora | Celular |
|---|---|
| ![Surtir en la distribuidora](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-surtir.png?raw=true) | ![Surtir en celular, tema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

---

## 9. Cascos: recibir y devolver al fabricante

```mermaid
flowchart LR
  A(["Recepción ciega de cascos"]) --> B["Acomodar a CASCOS-01"]
  B --> C["Supervisor: rtv.create"]
  C --> D["Operador: rtv.pick a EMB-01"]
  D --> E(["Supervisor: Embarcar la<br/>devolución a proveedor"])
```

1. **Recibir** sin aviso ni orden (toca **Saltar** en los dos: es una
   recepción ciega): artículo `REF-CASCO-ACUM` y cantidad.
2. **Acomodar** a `CASCOS-01` (piso, apto para corrosivos).
3. El supervisor crea la devolución al fabricante en **Comandos →
   rtv.create** (proveedor, motivo "Devolución de cascos para crédito", líneas).
4. El operador la surte con `rtv.pick` (ubicación, artículo, cantidad y
   preparación `EMB-01`).
5. El supervisor la embarca en **Devoluciones → Devoluciones a proveedor →
   Embarcar**.

---

## 10. Excepciones propias de refacciones

| Pasó esto | Mensaje o señal | Qué haces |
|---|---|---|
| Acumulador fuera de zona apta | *… es material peligroso (clase 8) y la ubicación … no está marcada como apta…* | Llevarlo a `B-…`. |
| Posición sobrecargada | *La ubicación … no aguanta el peso: quedaría con … de 300 kg.* | Usar otra posición. |
| Rack de llantas lleno | *La ubicación … no tiene capacidad: ocupa 8 de 8 unidades…* | Otra posición. |
| Corrosivo junto a inflamable | *… es incompatible con …* | Separar. |
| Faltante al surtir | — | **Reportar faltante**; embarque parcial. |
| Lote sin capturar | *… se controla por lote: captura el lote.* | Captura la fecha de fabricación. |
| Acumulador con fuga | — | **Artículo dañado**; manejo con equipo de protección. |

---

## 11. Cómo se configuró (para replicarlo)

| Regla | Ajuste o dato | Nivel | Valor |
|---|---|---|---|
| Rotación | `outbound.allocation_strategy` | almacén REF | `FIFO` |
| Peligrosos en ubicación apta | `location.hazmat_requires_approved_location` | almacén REF | `true` |
| Zonas por familia | `inbound.putaway_zone_codes` | familia | Partes chicas `CHI`, Llantas `LLA`, Acumuladores y Cascos `BAT` |
| Segregación | Tabla de incompatibilidades | organización | 8 con 3 y 8 con 2.1: por ubicación |
| Capacidad | Ubicaciones | LLA / BAT | 8 unidades / 300 kg por posición y apta para peligrosos |
| Tema | `ui.theme` | almacén REF | Taller, "El Pistón" |

Para la regla "lo pesado se acomoda abajo" (acumuladores y llantas en los
niveles bajos), usa la plantilla **Lo pesado se acomoda abajo** del
[manual de reglas propias](../../manual-reglas-propias.md), que trae un ejemplo
completo de refacciones.

Para lo demás sigue el [manual estándar](estandar.md).
