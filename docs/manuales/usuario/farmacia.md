# Manual de usuario · Farmacia (Botica Alameda)

**Español** · [English](../../en/manuales/usuario/farmacia.md) · [简体中文](../../zh-CN/manuales/usuario/farmacia.md) · [日本語](../../ja/manuales/usuario/farmacia.md) · [Português](../../pt-BR/manuales/usuario/farmacia.md) · [Deutsch](../../de/manuales/usuario/farmacia.md)

## En una pantalla

- **Qué es:** cómo se opera almacen-abierto en un CEDIS farmacéutico (ejemplo "Botica Alameda"): solo lo que cambia respecto al manual estándar, como cuarentena y liberación sanitaria, controlados, retiro de lote y FEFO con vida mínima.
- **Ve directo a:** [2. Qué cambia](#2-qué-cambia-respecto-al-estándar) · [7. Cuarentena](#7-cuarentena-y-liberación-sanitaria) · [9. Retiro de lote](#9-retiro-de-lote-alerta-sanitaria) · [12. Excepciones](#12-excepciones-propias-de-farmacia)

Este manual muestra cómo se adapta almacen-abierto a un **centro de
distribución farmacéutico**. Solo explica lo que **cambia o se agrega**
respecto al producto estándar; para entrar, la pantalla de piso, surtir,
empacar, cargar y corregir errores, sigue el
[manual estándar](estandar.md).

> [!NOTE]
> **Botica Alameda** es una marca ficticia. El almacén de ejemplo es **FAR ·
> CEDIS farmacéutico (demo)** con el tema **Botica** (verde farmacia con acento
> terracota y letra humanista). Se carga con `pnpm seed:nicho farmacia`. Los
> productos son reales, con su presentación tal como la publica la fuente
> (ver [Productos del ejemplo](#3-productos-del-ejemplo)); los códigos de barras
> son internos de la demo (empiezan con 29), no los EAN de los fabricantes.

---

## Índice

1. [Cómo se ve](#1-cómo-se-ve)
2. [Qué cambia respecto al estándar](#2-qué-cambia-respecto-al-estándar)
3. [Productos del ejemplo](#3-productos-del-ejemplo)
4. [El almacén: zonas y familias](#4-el-almacén-zonas-y-familias)
5. [Un día en el CEDIS](#5-un-día-en-el-cedis)
6. [Recibir medicamento y red fría](#6-recibir-medicamento-y-red-fría)
7. [Cuarentena y liberación sanitaria](#7-cuarentena-y-liberación-sanitaria)
8. [Controlados en jaula](#8-controlados-en-jaula)
9. [Retiro de lote (alerta sanitaria)](#9-retiro-de-lote-alerta-sanitaria)
10. [Surtir con FEFO y vida mínima](#10-surtir-con-fefo-y-vida-mínima)
11. [Conteo de controlados](#11-conteo-de-controlados)
12. [Excepciones propias de farmacia](#12-excepciones-propias-de-farmacia)
13. [Cómo se configuró (para replicarlo)](#13-cómo-se-configuró-para-replicarlo)
14. [Pedirle a una IA que lo adapte a tu farmacia](#14-pedirle-a-una-ia-que-lo-adapte-a-tu-farmacia)

---

## 1. Cómo se ve

El mismo sistema, con otra marca y otros colores. Los botones y pasos son los
del estándar.

| Inicio de sesión | Menú de piso |
|---|---|
| ![Inicio de sesión con la marca Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/login.png?raw=true) | ![Menú de piso con el tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-menu.png?raw=true) |

| Celular: menú | Celular: recibir |
|---|---|
| ![Menú en celular con el tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/menu-celular.png?raw=true) | ![Recibir en celular con el tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

Usuarios del ejemplo: `far_operador` (Operación de piso), `far_supervisor`
(Supervisión) y `far_calidad` (responsable sanitario; en la demo tiene el rol
Supervisión).

---

## 2. Qué cambia respecto al estándar

| Tema | Estándar | En farmacia |
|---|---|---|
| Al recibir | Lo recibido va a acomodo. | **Todo** entra a **cuarentena** hasta que el responsable sanitario lo libera. |
| Vida útil al recibir | Sin mínimo. | No se recibe un lote con **menos de 180 días** de vida. |
| Temperatura | Solo si el artículo la pide. | La insulina (red fría) se recibe con temperatura de **2 a 8 °C**; fuera de rango se **rechaza** en el andén. |
| Dónde se guarda | Donde sugiera el sistema. | Cada familia en su zona: general (15 a 25 °C), red fría, **jaula de controlados**. Cada zona tiene su propia cuarentena. |
| Mezclas | Según la ubicación. | **Un producto por hueco** (evita confundir presentaciones), se pueden mezclar lotes del mismo producto. |
| Rotación al surtir | FIFO de fábrica. | **FEFO** (primero en caducar, primero en salir). |
| Vida mínima al surtir | Sin mínimo. | A las farmacias no se les surte con **menos de 90 días** de vida. |
| Retiro de lote | Opcional. | Diario: un lote se retiene en minutos y deja de surtirse. |
| Quién libera | Supervisión. | El **responsable sanitario**, nunca quien recibió. |

---

## 3. Productos del ejemplo

| SKU | Producto | Presentación | Lo que importa en el almacén |
|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra paracetamol 500 mg | Caja con 20 tabletas | Lote y caducidad. |
| FAR-ASPIRINA-500-40 | Aspirina 500 mg | Caja con 40 tabletas | Lote y caducidad. |
| FAR-AMOXIL-500-12 | Amoxil amoxicilina 500 mg | Caja con 12 cápsulas | Antibiótico (receta). |
| FAR-OMEPRAZOL-20-14 | Avivia omeprazol 20 mg | Caja con 14 cápsulas | Lote y caducidad. |
| FAR-METFORMINA-850-30 | Alpharma metformina 850 mg | Caja con 30 tabletas | Lote y caducidad. |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche) clonazepam 2 mg | Caja con 30 tabletas | **Controlado**: solo en jaula. |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly) insulina 100 UI/ml | Frasco ámpula de 10 ml (1,000 UI), caja con 1 | **Red fría** 2 a 8 °C, no congelar. |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen 100 UI/ml | Caja con 5 plumas de 3 ml | **Red fría** 2 a 8 °C. |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa) maracuyá | Frasco de 625 ml | Lote con alerta sanitaria en el ejemplo. |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak jeringa 3 ml, aguja 22G × 32 mm | Paquete con 5 | Dispositivo médico estéril: lote y caducidad de esterilización. |

Las fuentes de cada producto están en `docs/procesos/nichos.md`, sección 4.2.

---

## 4. El almacén: zonas y familias

```mermaid
flowchart LR
  REC[REC-01<br/>andén] --> CUA[CUA-01 / CUA-02<br/>cuarentena ambiente]
  REC --> RCUA[R-CUA<br/>cuarentena fría]
  REC --> KCUA[K-CUA<br/>cuarentena controlada]
  CUA -->|liberado| GEN[GEN: A-.. y B-..<br/>general 15 a 25 °C]
  RCUA -->|liberado| RED[RED: R-..<br/>red fría 2 a 8 °C]
  KCUA -->|liberado| CTRL[CTRL: K-..<br/>jaula de controlados]
  GEN --> PREP[PREP-01<br/>preparación]
  RED --> PREP
  CTRL --> PREP
  PREP --> EMB[EMB-01<br/>embarque]
```

| Zona | Ubicaciones | Regla |
|---|---|---|
| Andenes (AND) | REC-01 | Recepción. |
| Cuarentena (CUA) | CUA-01, CUA-02 | Cuarentena de lo de ambiente. |
| Almacén general (GEN) | A-01-01-01 … B-0n-03-02 | 15 a 25 °C, un producto por hueco. |
| Red fría (RED) | R-01-01-01 … y R-CUA | Refrigerado; su cuarentena también es fría. |
| Jaula de controlados (CTRL) | K-01-01-01 … y K-CUA | Solo controlados; su cuarentena también es controlada. |
| Preparación y embarque (SAL) | PREP-01, EMB-01 | Salida. |
| Devoluciones y rechazos (DEV) | DEV-01 | Devoluciones de farmacias. |

Las **familias** (clases de artículo) llevan sus propias reglas y heredan de
su familia padre:

```mermaid
flowchart TD
  MED[FAR-MED · Medicamentos] --> RF[FAR-REDFRIA · Red fría 2 a 8 °C]
  MED --> CT[FAR-CTRL · Controlados]
  DISP[FAR-DISP · Dispositivos médicos]
```

![Ubicaciones del CEDIS farmacéutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

---

## 5. Un día en el CEDIS

```mermaid
sequenceDiagram
  participant L as Laboratorio
  participant O as Operador (far_operador)
  participant C as Calidad (far_calidad)
  participant S as Supervisor (far_supervisor)
  L->>O: Llega con ASN (lote y caducidad por línea)
  O->>O: Recibir: insulina con temperatura
  O-->>L: Rechaza insulina a 11 °C y amoxicilina con 60 días
  O->>O: Acomoda a su cuarentena (ambiente, fría o jaula)
  C->>C: Revisa certificados y libera (Inspeccionar)
  O->>O: Acomoda lo liberado a GEN, RED o CTRL
  C->>C: Alerta sanitaria: retiene el lote de Electrolit
  S->>S: Pedidos de Farmacia Centro y Norte, ola FEFO
  O->>O: Surte, empaca por farmacia y embarca
  S->>O: Conteo cíclico de controlados e insulina
```

---

## 6. Recibir medicamento y red fría

Diagrama base: [Recibir del estándar](estandar.md#71-recibir-mercancía). Lo que cambia en farmacia:

```mermaid
flowchart TD
  A(["Línea en Recibir"]) --> B["Lote y caducidad: obligatorios"]
  B --> C{"¿Es insulina u otro<br/>de red fría?"}
  C -->|sí| D["Temperatura °C obligatoria"]
  C -->|no| E
  D --> D1{"¿Entre 2 y 8 °C?"}
  D1 -->|no| X1["No se recibe: Rechazar en<br/>andén por Temperatura, 6.1"]
  D1 -->|sí| E{"¿Vida útil de 180 días o más?"}
  E -->|no| X2["No se recibe: Rechazar en<br/>andén por Vida corta, 6.2"]
  E -->|sí| F["Hecho: entra en cuarentena<br/>con su inspección INS-…"]
  F --> G(["Tarea de acomodo a su cuarentena:<br/>CUA, R-CUA o K-CUA"])
```

Se recibe con la tarjeta **Recibir** del [estándar](estandar.md#71-recibir-mercancía),
con estos cambios:

1. **Lote** y **Caducidad** son obligatorios en todos los productos. Si no los
   capturas: *FAR-TEMPRA-500-20 se controla por lote: captura el lote.*
2. En **FAR-HUMULIN-N-10ML** y **FAR-HUMULIN-N-PEN**, mide la temperatura de la
   caja térmica con el termómetro de punzón o lee el registrador del camión, y
   captúrala en *Temperatura °C*. Si no la capturas: *FAR-HUMULIN-N-PEN
   requiere capturar la temperatura (rango 2 a 8 °C).*
3. Al terminar cada línea sale **Hecho.**: la línea quedó **en cuarentena** con
   su número de inspección (INS-…) y una tarea de acomodo a la cuarentena que
   le toca.

| Computadora | Celular |
|---|---|
| ![Recibir en el CEDIS farmacéutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-recibir.png?raw=true) | ![Recibir en celular, tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

### 6.1 Insulina fuera de rango

Ejemplo real del escenario: una segunda entrega de plumas llega a **11 °C** (el
registrador del camión marcó 3 horas fuera de rango).

1. Capturas la temperatura `11`.
2. Sale en rojo: *FAR-HUMULIN-N-PEN llegó a 11 °C, fuera del rango 2 a 8 °C.
   No se recibe: regístralo como rechazo en andén (receipt.refuse).*
3. Toca **Atrás** hasta el menú y abre **Rechazar en andén**.
4. Artículo `FAR-HUMULIN-N-PEN`, cantidad `5`, motivo **Temperatura**, nota
   "Llegó a 11 °C; el registrador del camión marcó 3 h fuera de rango".
5. **Hecho.** El rechazo aparece en **Recepción → Discrepancias e
   investigaciones** como *Rechazado en andén* para el reclamo al laboratorio.

> [!WARNING]
> No "enfríes y recibas". Una insulina que pasó horas fuera de 2 a 8 °C puede
> perder potencia aunque se vea bien. El rechazo protege al paciente.

### 6.2 Vida útil corta

Una amoxicilina llega con **60 días** de vida y el mínimo para recibir es 180:

- Sale: *FAR-AMOXIL-500-12 lote AMOX1C caduca en 60 días y el mínimo para
  recibir es 180. No se recibe: regístralo como rechazo en andén (receipt.refuse).*
- Recházala con motivo **Vida corta** y nota "Caduca en 60 días".

Al terminar el camión, **Cerrar recibo** como en el estándar.

---

## 7. Cuarentena y liberación sanitaria

Diagrama base: [dictaminar del estándar](estandar.md#101-dictaminar-una-inspección-en-la-pistola). Lo que cambia:

```mermaid
flowchart LR
  A(["En cuarentena"]) --> B["Responsable sanitario revisa<br/>certificado y documentos"]
  B --> C{"Dictamen"}
  C -->|Aprobada| D(["Tarea de acomodo a GEN, RED o CTRL"])
  C -->|Rechazada o Parcial| E(["Dañado o devolución al laboratorio"])
  O["Operador de piso"] -.->|intenta dictaminar| X["Sin permiso: quien recibe<br/>no libera"]
```

Todo lo recibido queda en cuarentena. El operador lo acomoda en la cuarentena
que corresponde (el sistema la sugiere): Tempra a `CUA-01`, insulina a
`R-CUA`, Rivotril a `K-CUA`.

Después, el responsable sanitario revisa el certificado de análisis y la
documentación del lote y libera:

**En la pistola** (tarjeta **Inspeccionar**):

1. *Escanea la inspección (INS-…)*.
2. *Dictamen*: **Aprobada** si todo está bien.
3. *Motivo / nota*: por ejemplo "Certificado de análisis revisado". Está detrás de
   **Más datos**: tócalo antes de elegir el *Dictamen*.
4. **Hecho.** Se crea la tarea para acomodar lo liberado a su zona (GEN, RED o CTRL).

**En la computadora**: **Recepción → Inspecciones de calidad pendientes →
Aprobar**, o **Rechazar** / **Parcial** como en el
[estándar](estandar.md#10-calidad-e-inspección).

![Recepción con inspecciones pendientes en el CEDIS](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true)

> [!IMPORTANT]
> El rol Operación de piso no puede dictaminar: así quien recibe nunca libera
> lo que recibió. Te conviene crear un rol **Responsable sanitario** en
> **Roles y permisos** (copia Supervisión y deja solo ver, inspeccionar,
> retener y liberar) para no darle de más a calidad.

---

## 8. Controlados en jaula

```mermaid
flowchart LR
  A(["Mover, acomodar, recibir o<br/>reabastecer un controlado"]) --> B{"¿El destino es una<br/>ubicación controlada?"}
  B -->|sí: K-… o K-CUA| C(["Se hace"])
  B -->|no| D["Aviso rojo: solo se guarda<br/>en ubicaciones controladas"]
  D --> E(["No se movió nada: regresarlo<br/>a la jaula y avisar"])
  C -.->|regla propia de doble escaneo| F["La pistola pide el segundo escaneo"]
```

FAR-RIVOTRIL-2-30 es **controlado**: solo puede estar en ubicaciones marcadas
como controladas (la jaula `K-…` y su cuarentena `K-CUA`). El sistema lo
impide en recibir, acomodar, mover, reabastecer y en tarimas.

Ejemplo del escenario: alguien intenta mover una caja de la jaula a un anaquel
general con **Mover**:

- Sale en rojo: *FAR-RIVOTRIL-2-30 es un artículo controlado: solo se guarda en
  ubicaciones controladas y A-01-01-01 no lo es.*
- No se movió nada. Regresa la caja a la jaula y avisa al supervisor.

> [!TIP]
> Si tu almacén quiere un **segundo escaneo** al surtir
> controlados, se arma como regla propia (plantilla **Controlados con doble escaneo al surtir**); la
> pistola pedirá el dato extra en pantalla. Ver el
> [manual de reglas propias](../../manual-reglas-propias.md), ejemplo de farmacia.

---

## 9. Retiro de lote (alerta sanitaria)

```mermaid
flowchart TD
  A(["Alerta sanitaria"]) --> B["Calidad: Retenciones → Lote → Retener"]
  B --> C["El lote no se asigna a pedidos;<br/>se surte el otro lote"]
  C --> D{"Resultado de la alerta"}
  D -->|se descarta| E{"¿Libera otra persona?"}
  E -->|sí| F(["Liberado con motivo"])
  E -->|no| X["No se permite"]
  D -->|se destruye| G(["Destrucción con evidencia<br/>y aprobación"])
```

Caso real que usa el escenario: la alerta 368-2024 de Invima (Colombia) avisó
del robo de 12,000 frascos del lote **M24J477** de Electrolit maracuyá 625 ml;
los distribuidores deben dejar de distribuirlo. En el ejemplo, el lote
retenido es `M24J4771` (el número del día va al final).

1. Calidad entra a **Conteos y control → Retenciones**.
2. Tipo **Lote**, SKU `FAR-ELECTROLIT-MAR-625`, lote `M24J4771`.
3. Motivo: "Alerta sanitaria: lote reportado como robado".
4. **Retener**.

Desde ese momento el lote **no se asigna** a ningún pedido: el sistema surte
el otro lote de Electrolit aunque caduque después. El lote sigue en su
ubicación, visible en **Inventario** como retenido.

![Retenciones en el CEDIS farmacéutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/control.png?raw=true)

Para soltarlo (por ejemplo, si la alerta se descarta), **Liberar** con el
motivo; debe hacerlo otra persona distinta a quien retuvo. Si el lote se va a
destruir, se hace desde **Devoluciones → Destrucciones** con evidencia y
aprobación.

---

## 10. Surtir con FEFO y vida mínima

Diagrama base: [Surtir del estándar](estandar.md#75-surtir). Lo que cambia es qué lote trae la tarea:

```mermaid
flowchart LR
  A(["Asignar el pedido"]) --> B["Lotes sin retener"]
  B --> C{"¿Le quedan 90 días o más?"}
  C -->|no| D["No se asigna a farmacias"]
  C -->|sí| E["El que caduca primero: FEFO"]
  E --> F(["Tarea con ese lote"])
  F -.->|escaneas otro lote| G["Solo se acepta si<br/>respeta la rotación"]
```

Se surte igual que en el [estándar](estandar.md#75-surtir). Lo distinto es qué
lote te toca:

- La tarea siempre trae el **lote que caduca primero** (FEFO). Escanéalo: si
  escaneas otro, el sistema solo lo acepta si respeta la rotación.
- Un lote con menos de **90 días** de vida no se asigna a las farmacias.
- Un lote **retenido** nunca aparece en una tarea.

Los pedidos de ejemplo (Farmacia Centro y Farmacia Norte) llevan Electrolit,
insulina, Rivotril y Tempra en la misma ola. Se empacan en un contenedor por
farmacia y se embarcan.

| Computadora | Celular |
|---|---|
| ![Surtir en el CEDIS farmacéutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-surtir.png?raw=true) | ![Surtir en celular, tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true) |

> [!NOTE]
> La insulina se surte de la red fría y se empaca en su propia caja térmica: el
> sistema no junta refrigerado con ambiente al sugerir cajas.

---

## 11. Conteo de controlados

Diagrama base: [Contar del estándar](estandar.md#77-contar). Lo que cambia con una diferencia:

```mermaid
flowchart LR
  A(["Diferencia en controlados"]) --> B["Rechazar y pedir reconteo"]
  B --> C["Revisar los movimientos del lote"]
  C --> D{"¿Qué fue?"}
  D -->|error de captura| E(["movement.correct"])
  D -->|pérdida real| F(["Ajuste con su acta<br/>y aprobación"])
```

Los controlados y la insulina se cuentan seguido (conteo cíclico). Se cuenta
con la tarjeta **Contar** del [estándar](estandar.md#77-contar).

| Computadora | Celular |
|---|---|
| ![Contar en el CEDIS farmacéutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-contar.png?raw=true) | ![Contar en celular, tema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-contar.png?raw=true) |

> [!WARNING]
> Una diferencia en controlados **no se ajusta sin investigar**. En
> **Diferencias por aprobar**, **Rechaza** y pide reconteo; revisa los
> movimientos del lote (**Reportes armables → Movimientos de inventario**) y,
> si fue error de captura, corrígelo con `movement.correct`
> ([estándar, sección 13](estandar.md#13-corregir-un-error-sin-que-termine-como-faltante)).
> Solo una pérdida real se aplica como ajuste, con su acta.

---

## 12. Excepciones propias de farmacia

| Pasó esto | Mensaje | Qué haces |
|---|---|---|
| Insulina fuera de 2 a 8 °C | *…llegó a 11 °C, fuera del rango 2 a 8 °C. No se recibe…* | Rechazar en andén, motivo **Temperatura**. |
| Lote con poca vida | *…caduca en 60 días y el mínimo para recibir es 180…* | Rechazar en andén, motivo **Vida corta**. |
| Lote caducado | *El lote … está caducado… No se recibe* | Rechazar en andén, motivo **Caducado**. |
| Controlado fuera de la jaula | *…es un artículo controlado: solo se guarda en ubicaciones controladas…* | Regresarlo a `K-…` y avisar. |
| Insulina a un anaquel de ambiente | *…es refrigerado y la ubicación … es de ambiente.* | Acomodar en `R-…`. |
| Dos presentaciones en el mismo hueco | *La ubicación … no admite mezclar artículos (ya tiene …).* | Usar otro hueco. |
| Alerta sanitaria de un lote | — | Calidad: **Retenciones → Lote → Retener**. |
| Lote distinto al del aviso | Discrepancia *Lote distinto al anunciado* | Se recibe; el supervisor lo revisa con el laboratorio. |
| Diferencia en conteo de controlados | Reconteo | Investigar antes de aplicar. |
| Devolución de farmacia | — | Recibir devolución; inspeccionar; lo dudoso a **Cuarentena** o destruir con evidencia. |

---

## 13. Cómo se configuró (para replicarlo)

Todo esto se hizo con ajustes y familias, sin programar. Lo configura
Administración en **Ajustes** (nivel almacén o familia) y **Ubicaciones**:

| Regla | Ajuste | Nivel | Valor |
|---|---|---|---|
| Rotación | `outbound.allocation_strategy` | almacén FAR | `FEFO` |
| Vida mínima para surtir | `outbound.min_remaining_shelf_life_days` | almacén FAR | `90` |
| Todo a cuarentena | `inbound.receive_to_quarantine` | almacén FAR | `true` |
| Vida mínima para recibir | `inbound.min_shelf_life_days` | almacén FAR | `180` |
| Zonas de acomodo | `inbound.putaway_zone_codes` | almacén / familia | `GEN, CUA` / red fría `RED` / controlados `CTRL` |
| Rango de temperatura | `inbound.temperature_range_c` | familia FAR-REDFRIA | 2 a 8 |
| Qué hacer fuera de rango | `inbound.temperature_out_of_range_action` | familia FAR-REDFRIA | `reject` |
| Tema | `ui.theme` | almacén FAR | Botica, "Botica Alameda" |

Las ubicaciones se generaron por rangos con "un artículo por hueco" y las de
la jaula marcadas como **controladas**. Para agregar tus propias reglas (por
ejemplo, "un controlado solo se surte a clientes con licencia vigente"), ve al
[manual de reglas propias](../../manual-reglas-propias.md).

---

## 14. Pedirle a una IA que lo adapte a tu farmacia

```text
Te paso el manual estándar de almacen-abierto y el de farmacia. Adáptalo a mi
almacén: farmacia hospitalaria con 1 andén, cuarto frío de 2 a 8 °C,
refrigerador de vacunas, gabinete de controlados con llave y área de
oncológicos. Usa los nombres de botones del manual sin inventar pantallas.
Mis productos de ejemplo: Paracetamol 1 g IV frasco 100 ml, Heparina 5,000 UI
frasco ámpula, Morfina 10 mg ampolleta (controlado). Al final, lista los
ajustes que tendría que cambiar (vida mínima, zonas, temperatura) y qué
reglas propias recomiendas, explicadas paso a paso para quien no programa.
```

Para lo demás (entrar, segundo factor, sin red, correcciones, glosario) sigue
el [manual estándar](estandar.md).
