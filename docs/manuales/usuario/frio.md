# Manual de usuario · Frigorífico (Cumbre Fría)

**Español** · [English](../../en/manuales/usuario/frio.md) · [简体中文](../../zh-CN/manuales/usuario/frio.md) · [日本語](../../ja/manuales/usuario/frio.md) · [Português](../../pt-BR/manuales/usuario/frio.md) · [Deutsch](../../de/manuales/usuario/frio.md)

## En una pantalla

- **Qué es:** cómo se opera almacen-abierto en un frigorífico (ejemplo "Cumbre Fría"): solo lo que cambia respecto al manual estándar, como recibir con temperatura, la cámara correcta, peso variable, FEFO y trabajar sin señal.
- **Ve directo a:** [2. Qué cambia](#2-qué-cambia-respecto-al-estándar) · [6. Recibir con temperatura](#6-recibir-con-temperatura) · [9. Peso variable](#9-kilos-y-peso-variable) · [13. Excepciones](#13-excepciones-propias-del-frío)

Este manual muestra cómo se adapta almacen-abierto a un **frigorífico de
alimentos refrigerados y congelados**. Solo explica lo que **cambia o se
agrega** respecto al producto estándar; para lo demás (entrar, pantalla de
piso, empaque, carga, correcciones) sigue el [manual estándar](estandar.md).

> [!NOTE]
> **Cumbre Fría** es una marca ficticia. El almacén de ejemplo es **CFR ·
> Frigorífico de alimentos (demo)** con el tema **Glaciar** (azul hielo y cian,
> letra geométrica). Se carga con `pnpm seed:nicho frio`. Los productos son
> reales (lácteos, pollo y congelados de marcas que se venden en México) con
> su presentación según la fuente; los códigos de barras son internos de la
> demo (empiezan con 29).

---

## Índice

1. [Cómo se ve](#1-cómo-se-ve)
2. [Qué cambia respecto al estándar](#2-qué-cambia-respecto-al-estándar)
3. [Productos del ejemplo](#3-productos-del-ejemplo)
4. [Las cámaras](#4-las-cámaras)
5. [Un día en el frigorífico](#5-un-día-en-el-frigorífico)
6. [Recibir con temperatura](#6-recibir-con-temperatura)
7. [Congelado tibio: retenido y dictamen](#7-congelado-tibio-retenido-y-dictamen)
8. [Acomodar en la cámara correcta](#8-acomodar-en-la-cámara-correcta)
9. [Kilos y peso variable](#9-kilos-y-peso-variable)
10. [Surtir con FEFO y vida mínima por familia](#10-surtir-con-fefo-y-vida-mínima-por-familia)
11. [Merma por caducidad](#11-merma-por-caducidad)
12. [Trabajar en la cámara sin señal](#12-trabajar-en-la-cámara-sin-señal)
13. [Excepciones propias del frío](#13-excepciones-propias-del-frío)
14. [Cómo se configuró (para replicarlo)](#14-cómo-se-configuró-para-replicarlo)
15. [Pedirle a una IA que lo adapte a tu frigorífico](#15-pedirle-a-una-ia-que-lo-adapte-a-tu-frigorífico)

---

## 1. Cómo se ve

| Inicio de sesión | Menú de piso |
|---|---|
| ![Inicio de sesión con la marca Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/login.png?raw=true) | ![Menú de piso con el tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-menu.png?raw=true) |

| Celular: menú | Celular: recibir |
|---|---|
| ![Menú en celular con el tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/menu-celular.png?raw=true) | ![Recibir en celular con el tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

> [!TIP]
> En cámaras con vaho o con guantes gruesos, activa **Alto contraste** en
> **Mi perfil**. Administración puede subir el **Tamaño de letra** en
> **Personalizar** solo para este almacén.

Usuarios del ejemplo: `cfr_operador`, `cfr_supervisor` y `cfr_calidad`.

---

## 2. Qué cambia respecto al estándar

| Tema | Estándar | En el frigorífico |
|---|---|---|
| Temperatura al recibir | Solo si el artículo la pide. | **Cada línea** se recibe con su temperatura: refrigerados **0 a 4 °C**, congelados **-30 a -15 °C**. |
| Fuera de rango | Rechazar. | Refrigerado **se rechaza** en el andén; congelado tibio **entra retenido** a la cuarentena de congelación y calidad dictamina. |
| Dónde se guarda | Donde sugiera el sistema. | Refrigerados solo en la cámara **REF**, congelados solo en **CON**. Nunca al revés. |
| Ubicaciones | Según configuración. | Posiciones de tarima con **un solo artículo y un solo lote**, para que FEFO sea exacto. Se acomoda en posiciones vacías. |
| Rotación | FIFO. | **FEFO**. |
| Vida mínima al surtir | Sin mínimo. | Por familia: lácteos **5 días**, cárnicos frescos **3 días**, congelados **30 días**. |
| Unidad | Piezas. | El pollo fresco se maneja **por kilo**, con decimales (85.4 kg). |
| Caducados | Ajuste. | **Merma por caducidad** con motivo `CADUCIDAD`. |

---

## 3. Productos del ejemplo

| SKU | Producto | Presentación | Familia | Unidad |
|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala leche entera fresca | Cartón de 1 L | Lácteos | PZA |
| FRI-YOPLAIT-NAT-1KG | Yoplait yoghurt batido natural | 1 kg | Lácteos | PZA |
| FRI-LALA-OAXACA-400 | Lala queso Oaxaca | 400 g | Lácteos | PZA |
| FRI-LALA-OAXACA-L-400 | Lala queso Oaxaca light | 400 g | Lácteos | PZA |
| FRI-BACHOCO-PECHUGA-KG | Bachoco pechuga de pollo fresca | Por kilo | Cárnicos frescos | **KG** |
| FRI-BACHOCO-FILETE-KG | Bachoco filete de pechuga | Por kilo | Cárnicos frescos | **KG** |
| FRI-LAHUERTA-COMB-500 | La Huerta combinado de vegetales | Bolsa de 500 g | Congelados | PZA |
| FRI-BACHOCO-NUGGETS-500 | Bachoco nuggets de pechuga | 500 g | Congelados | PZA |
| FRI-PECHUGA-CONG-KG | Pechuga sin hueso congelada | Por kilo | Congelados | **KG** |

Todos con **lote** y **caducidad**. Las fuentes están en
`docs/procesos/nichos.md`, sección 4.3.

---

## 4. Las cámaras

```mermaid
flowchart LR
  REC[REC-01<br/>andén con túnel] -->|0 a 4 °C| REF[Cámara REF<br/>F1-.. y F2-..<br/>refrigeración]
  REC -->|-15 °C o menos| CON[Cámara CON<br/>C1-..<br/>congelación]
  REC -->|congelado tibio| CCUA[C-CUA<br/>cuarentena congelada]
  CCUA -->|aprobado| CON
  CCUA -->|rechazado| CM[C-MERMA / dañado]
  REF --> PREP[PREP-01]
  CON --> PREP
  PREP --> EMB[EMB-01]
```

| Zona | Ubicaciones | Regla |
|---|---|---|
| Cámara de refrigeración 0 a 4 °C (REF) | F1-01-01-01 …, F2-01-01-01 … | Temperatura *refrigerado*; tarima de un artículo y un lote. |
| Cámara de congelación -18 °C (CON) | C1-01-01-01 … | Temperatura *congelado*; tarima de un artículo y un lote. |
| Cuarentena congelada | C-CUA | Lo que llega tibio, mientras calidad decide. |
| Merma congelada | C-MERMA | Lo que se va a destruir sin romper la cadena. |
| Andenes, preparación, devoluciones | REC-01, PREP-01, EMB-01, DEV-01 | Como en el estándar. |

Familias:

```mermaid
flowchart TD
  R[CFR-REFRIG · Refrigerados<br/>0 a 4 °C, rechazar] --> L[CFR-LACTEO · Lácteos<br/>vida mínima 5 días]
  R --> C[CFR-CARNE · Cárnicos frescos<br/>vida mínima 3 días]
  G[CFR-CONG · Congelados<br/>-30 a -15 °C, retener<br/>vida mínima 30 días]
```

![Ubicaciones del frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

---

## 5. Un día en el frigorífico

```mermaid
sequenceDiagram
  participant P as Proveedor
  participant O as Operador (cfr_operador)
  participant C as Calidad (cfr_calidad)
  participant S as Supervisor (cfr_supervisor)
  P->>O: Llega con ASN (lote y caducidad)
  O->>O: Recibir: temperatura en cada línea
  Note over O: Nuggets a -12 °C: entran retenidos
  O-->>P: Rechaza yogur de otro camión a 9 °C
  O->>O: Acomoda: refrigerado a REF, congelado a CON
  C->>C: Nuggets con cristales de hielo: rechazado (dañado)
  S->>S: Pedidos: leche, yogur, 10.5 kg de pechuga, vegetales
  O->>O: Surte FEFO, la leche que vence en 3 días no sale
  S->>S: Merma por caducidad de esa leche
  S->>O: Conteo cíclico de la cámara de congelación
```

---

## 6. Recibir con temperatura

Diagrama base: [Recibir del estándar](estandar.md#71-recibir-mercancía). Lo que cambia en el frío:

```mermaid
flowchart TD
  A(["Línea en Recibir"]) --> B["Lote, caducidad y<br/>temperatura: obligatorios"]
  B --> C{"¿Qué es?"}
  C -->|refrigerado| D{"¿Entre 0 y 4 °C?"}
  D -->|no| X1(["No se recibe: Rechazar<br/>en andén, 6.1"])
  D -->|sí| OK(["Recibido"])
  C -->|congelado| E{"¿A -15 °C o menos?"}
  E -->|sí| OK
  E -->|no| X2(["Entra retenido a C-CUA<br/>para dictamen, 7"])
```

Se recibe con **Recibir** del [estándar](estandar.md#71-recibir-mercancía).
Lo distinto:

1. **Lote** y **Caducidad** obligatorios.
2. *Temperatura °C* obligatoria en **todos** los productos. Mide el centro del
   producto (termómetro de punzón en la caja más expuesta, cerca de la puerta
   del camión) o lee el registrador. Para congelados escribe el signo menos:
   `-20`.
3. Si la olvidas: *FRI-LALA-ENTERA-1L requiere capturar la temperatura (rango
   0 a 4 °C).*

| Computadora | Celular |
|---|---|
| ![Recibir en el frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-recibir.png?raw=true) | ![Recibir en celular, tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

### 6.1 Refrigerado caliente: se rechaza

Ejemplo del escenario: otro camión trae yogur a **9 °C**.

1. Capturas `9`.
2. Sale en rojo: *FRI-YOPLAIT-NAT-1KG llegó a 9 °C, fuera del rango 0 a 4 °C.
   No se recibe: regístralo como rechazo en andén (receipt.refuse).*
3. Abre **Rechazar en andén**: artículo `FRI-YOPLAIT-NAT-1KG`, cantidad `40`,
   motivo **Temperatura**, nota "Llegó a 9 °C".

> [!NOTE]
> El criterio de rechazo de refrigerados arriba de 4 °C sigue la
> NOM-251-SSA1-2009 (prácticas de higiene). Tu almacén puede cambiar el
> rango por familia o por artículo.

---

## 7. Congelado tibio: retenido y dictamen

```mermaid
flowchart LR
  A(["Congelado arriba de -15 °C"]) --> B["Entra en cuarentena C-CUA<br/>con inspección y discrepancia"]
  B --> C["Calidad abre una caja"]
  C --> D{"¿Cristales de hielo<br/>dentro de la bolsa?"}
  D -->|sí| E(["Rechazada: va a dañado<br/>y se destruye con evidencia"])
  D -->|no| F(["Aprobada: se acomoda<br/>en la cámara CON"])
```

Un congelado arriba de -15 °C no se rechaza en automático: puede ser solo la
capa de afuera. Entra **retenido** y calidad decide.

Ejemplo del escenario: los nuggets llegan a **-12 °C**.

1. Capturas `-12`. Sale **Hecho.**: la línea entró **en cuarentena** con
   número de inspección (INS-…) y su acomodo va a `C-CUA`.
2. En **Recepción** aparece la discrepancia *Temperatura* y la inspección pendiente.
3. Calidad abre una caja y revisa. Si hay **cristales de hielo** dentro de la
   bolsa, hubo descongelamiento.
4. Dictamen (tarjeta **Inspeccionar** o **Recepción → Rechazar**):
   **Rechazada**, lo rechazado va a **Dañado**, nota "Muestra con cristales de
   hielo: hubo descongelamiento".
5. Si estaba bien: **Aprobada** y se acomoda en la cámara CON.

![Recepción con la inspección del congelado tibio](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true)

> [!WARNING]
> Un producto descongelado **no se vuelve a congelar** para venta. Si calidad
> lo rechaza, va a dañado y se destruye con evidencia.

---

## 8. Acomodar en la cámara correcta

Diagrama base: [Acomodar del estándar](estandar.md#74-acomodar). Lo que cambia:

```mermaid
flowchart LR
  A(["Escanear destino"]) --> B{"¿Cámara de su temperatura?"}
  B -->|no| X1["Aviso rojo: congelado en<br/>refrigeración o al revés"]
  B -->|sí| C{"¿La posición está vacía<br/>o tiene el mismo lote?"}
  C -->|no| X2["No admite mezclar lotes"]
  C -->|sí| D(["Acomodado"])
  X1 --> A
  X2 --> A
```

Se acomoda con **Acomodar** o **Acomodar tarima** del estándar. El sistema
sugiere una **posición vacía** de la cámara que corresponde.

Ejemplo del escenario: el montacarguista quiere dejar los vegetales
congelados en refrigeración "porque está más cerca del andén":

- Escanea `F2-01-01-01` y escribe el motivo.
- Sale en rojo: *FRI-LAHUERTA-COMB-500 es congelado y la ubicación
  F2-01-01-01 es refrigerado.*
- No se movió nada. Llévalo a la ubicación sugerida en `C1-…`.

Otro mensaje frecuente: *La ubicación F1-01-01-01 no admite mezclar lotes.*
Cada posición lleva un solo lote para que la rotación sea exacta.

> [!TIP]
> Acomoda **primero** lo que llegó, antes de surtir: cada minuto en el andén
> sube la temperatura. El indicador **Andén a ubicación** en **Indicadores**
> mide cuánto tardan.

---

## 9. Kilos y peso variable

```mermaid
flowchart LR
  A(["Artículo"]) --> B{"¿Cómo se maneja?"}
  B -->|por kilo| C["Cantidad con decimales<br/>al recibir, surtir y contar"]
  B -->|pieza de peso variable| D["Peso real en kg además<br/>de la cantidad"]
  B -->|pieza normal| E["Cantidad entera"]
  C --> F(["El saldo queda en kilos"])
  D --> F
```

La pechuga y el filete de pollo se manejan **por kilo** (unidad base `KG`):

- Al recibir, *Cantidad* lleva decimales: `85.4`.
- Al surtir, la tarea dice cuántos kilos (por ejemplo `10.5`) y en *Cantidad*
  capturas lo que pesó la báscula.
- En el conteo, *Cantidad contada* es en kilos.

Para productos que se venden por pieza pero cada pieza pesa distinto (queso
por pieza, cortes empacados), tu almacén puede activar **peso variable** en el
artículo: entonces llenas el paso opcional *Peso real (kg), si es de peso
variable* al recibir y al surtir (en los demás artículos lo saltas).

| Surtir en computadora | Surtir en celular |
|---|---|
| ![Surtir en el frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-surtir.png?raw=true) | ![Surtir en celular, tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-surtir.png?raw=true) |

---

## 10. Surtir con FEFO y vida mínima por familia

Diagrama base: [Surtir del estándar](estandar.md#75-surtir). Lo que cambia es qué lote sale:

```mermaid
flowchart LR
  A(["Asignar"]) --> B{"¿Vida restante mayor o igual a la<br/>mínima de su familia?"}
  B -->|no: lácteos 5, cárnicos 3,<br/>congelados 30 días| C["No se asigna:<br/>siguiente lote"]
  C --> B
  B -->|sí| D(["El que caduca primero"])
  C -.->|no hay otro lote| E(["El pedido queda corto:<br/>decide el supervisor"])
```

Se surte como en el [estándar](estandar.md#75-surtir). Lo que cambia es qué
lote sale:

- Siempre el que **caduca primero**.
- Un lote no sale si le queda menos vida que la mínima de su familia (lácteos
  5 días, cárnicos 3, congelados 30). En el escenario, un lote de leche que
  vence en 3 días **no se asigna**: el sistema toma el siguiente lote.

Los pedidos de ejemplo (Tienda Lomas y Cocina Industrial Sur) llevan leche,
yogur, pechuga por kilo y vegetales en la misma ola. El sistema no junta
congelado con refrigerado al sugerir cajas.

---

## 11. Merma por caducidad

```mermaid
flowchart TD
  A(["Lote que ya no puede salir"]) --> B{"¿La caducidad está<br/>bien capturada?"}
  B -->|no| C(["inventory.lot_update:<br/>es corrección, no merma"])
  B -->|sí| D["inventory.adjust: shrinkage,<br/>CADUCIDAD, delta negativo"]
  D --> E["Ensayar y Ejecutar"]
  E --> F{"¿Pasa del umbral?"}
  F -->|sí| G["Pendiente de aprobación"]
  F -->|no| H(["Merma registrada"])
  G --> H
```

Lo que ya no puede salir se da de baja como **merma**, no como error.

1. El supervisor busca el saldo en **Inventario** (en el ejemplo, leche lote
   `LECHE-ANT` en `F1-01-01-01`, 48 piezas).
2. Entra a **Comandos → inventory.adjust** y llena: almacén `CFR`, ubicación,
   SKU, lote, **delta** `-48`, **category** `shrinkage` (merma),
   **reasonCode** `CADUCIDAD`, nota "Vence en 3 días; el cliente pide 5 de
   vida mínima".
3. **Ensayar (no guarda)**, revisa, y **Ejecutar**. Si pasa del umbral, queda
   pendiente de aprobación.

> [!IMPORTANT]
> La merma sí es pérdida real: se ve en **Indicadores → Ajustes por tipo**. Un
> lote que aún no vence también es merma si ya no cumple la vida mínima y no
> puede salir. Si lo que pasó es que se capturó mal la caducidad, no es merma:
> se corrige la fecha con `inventory.lot_update` (ver
> [estándar, sección 13](estandar.md#13-corregir-un-error-sin-que-termine-como-faltante)).

---

## 12. Trabajar en la cámara sin señal

Diagrama base: [Sin red del estándar](estandar.md#122-sin-red-y-conflicto-al-sincronizar). En la cámara:

```mermaid
flowchart LR
  A(["Con señal: tomar tus tareas"]) --> B["Entrar a la cámara"]
  B --> C["Surtir o contar: queda guardado"]
  C --> D["Salir: se envía solo"]
  D --> E(["La nube se vacía"])
  B -.->|no tomaste tareas antes| X["Sin señal no hay tareas nuevas"]
```

Dentro de las cámaras el wifi suele fallar. La terminal sigue funcionando con
las tareas guardadas (ver [estándar, 12.2](estandar.md#122-sin-red-y-conflicto-al-sincronizar)):

1. Toma tus tareas **antes** de entrar a la cámara (con señal).
2. Adentro, surte o cuenta normal; verás *Sin señal: quedó guardado y se
   enviará solo al volver la red.*
3. Al salir, la nube de arriba se vacía sola.

| Contar en computadora | Contar en celular |
|---|---|
| ![Contar en el frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-contar.png?raw=true) | ![Contar en celular, tema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true) |

---

## 13. Excepciones propias del frío

| Pasó esto | Mensaje o señal | Qué haces |
|---|---|---|
| Refrigerado arriba de 4 °C | *…llegó a 9 °C, fuera del rango 0 a 4 °C. No se recibe…* | Rechazar en andén, motivo **Temperatura**. |
| Congelado arriba de -15 °C | Entra a cuarentena (`C-CUA`) | Calidad revisa cristales de hielo y dictamina. |
| Congelado a refrigeración (o al revés) | *…es congelado y la ubicación … es refrigerado.* | Acomodar en su cámara. |
| Dos lotes en una posición | *La ubicación … no admite mezclar lotes.* | Usar otra posición vacía. |
| Lote con poca vida para el cliente | No se asigna; se toma otro lote | Si no hay otro, el pedido queda corto y el supervisor decide. |
| Producto caducado en cámara | — | Merma con `inventory.adjust`, `shrinkage`, `CADUCIDAD`. |
| Falla de una cámara | — | Retener por **Ubicación** en **Conteos y control → Retenciones** cada posición afectada mientras calidad revisa. |
| Kilos mal capturados | — | Corregir con `movement.correct` (es error humano, no merma). |

> [!NOTE]
> Hoy el sistema no lee sensores de temperatura de las cámaras ni retiene una
> zona entera de un solo paso; ver lo pendiente en `docs/procesos/nichos.md`.

---

## 14. Cómo se configuró (para replicarlo)

| Regla | Ajuste | Nivel | Valor |
|---|---|---|---|
| Rotación | `outbound.allocation_strategy` | almacén CFR | `FEFO` |
| Acomodo en vacías | `inbound.putaway_strategy` | almacén CFR | `empty_location` |
| Zonas por familia | `inbound.putaway_zone_codes` | familia | Refrigerados `REF`, Congelados `CON` |
| Rango refrigerados | `inbound.temperature_range_c` | CFR-REFRIG | 0 a 4 |
| Acción refrigerados | `inbound.temperature_out_of_range_action` | CFR-REFRIG | `reject` |
| Rango congelados | `inbound.temperature_range_c` | CFR-CONG | -30 a -15 |
| Acción congelados | `inbound.temperature_out_of_range_action` | CFR-CONG | `quarantine` |
| Vida mínima | `outbound.min_remaining_shelf_life_days` | Lácteos / Cárnicos / Congelados | 5 / 3 / 30 |
| Tema | `ui.theme` | almacén CFR | Glaciar, "Cumbre Fría" |

Las posiciones se generaron por rangos como tarima sencilla, con clase de
temperatura y sin mezclar artículos ni lotes. Reglas propias útiles aquí
(ver [manual de reglas propias](../../manual-reglas-propias.md)): "Temperatura
obligatoria para refrigerados" y "No mezclar dos clases en la misma
ubicación" (crudo y cocido).

---

## 15. Pedirle a una IA que lo adapte a tu frigorífico

```text
Te paso el manual estándar de almacen-abierto y el de frigorífico. Adáptalo a
mi almacén: maquiladora de helados con una cámara de -25 °C, un túnel de
congelación y un andén refrigerado. Mis productos: helado de vainilla en
garrafa de 10 L, paletas de agua caja de 24, cono de chocolate caja de 12.
Usa solo los botones y mensajes del manual. Cambia los rangos de temperatura
y la vida mínima a lo que aplica al helado, y al final lista los ajustes y
reglas propias que tendría que dar de alta, paso a paso.
```

Para lo demás sigue el [manual estándar](estandar.md).
