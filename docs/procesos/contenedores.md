# Contenedores: LPN anidado, unidades de medida, cajas y armado de tarimas

## En una pantalla

- **Qué es:** research y estado del bloque de contenedores: unidades de medida y jerarquía de empaque, tipos de caja y tarima, LPN anidado, cartonización, armado de tarimas y etiquetas.
- **Ve directo a:** [1. Dónde vive en el sistema](#1-dónde-vive-en-el-sistema) · [3. Catálogo de procesos](#3-catálogo-de-procesos) · [4. Excepciones](#4-excepciones-lo-que-sale-mal-en-piso) · [8. Matriz de brechas](#8-matriz-de-brechas) · [10. Pendiente](#10-pendiente-dicho-con-honestidad-y-decisiones-abiertas)

Bloque: todo lo que tiene que ver con "en qué viene" la mercancía. La pieza viene en un inner, el inner en una caja, la caja en una tarima y la tarima, a veces, en un contenedor. Cada uno de esos niveles se cuenta, se pesa, se mide, se etiqueta y se mueve. Si el WMS solo sabe de "piezas en una ubicación", el almacén opera con papel para todo lo demás: cuántas cajas caben por cama, si la tarima pasa la altura del rack o del camión, qué caja va encima de cuál, qué hay adentro de una tarima emplayada sin abrirla.

Rama: `ola2-lpn` (base `fase-9`, 28560e6). Pruebas del bloque: `apps/server/test/contenedores.test.ts` (27 pruebas). Comando de semilla: `pnpm seed:productos`.

---

## 1. Dónde vive en el sistema

| Pieza | Archivo | Qué hace |
|---|---|---|
| Reglas de LPN | `apps/server/src/core/lpn.ts` | Estado del LPN, una sola ubicación, mezclas (artículos, lotes, dueños), SSCC y alta de etiquetas. `applyMovement` la llama cuando un movimiento mete mercancía a un LPN. |
| Cálculos de tarima | `apps/server/src/core/pallet.ts` | Funciones puras: cajas por cama (TI), camas (HI), patrón recortado por altura, peso y estiba, plan de tarimas mixtas, validación contra límites. |
| Comandos de LPN | `apps/server/src/modules/containers.ts` | `lpn.create`, `lpn.nest`, `lpn.unnest`, `lpn.move`, `lpn.build`, `lpn.close`, `lpn.reopen`, `lpn.dismantle`, `lpn.empty`, `lpn.print`, `item.handling_set`; consultas `view.lpn`, `view.lpns`, `view.lpn_label`, `view.pallet_pattern`. |
| Utilidades de LPN (bloque de inventario, extendidas) | `apps/server/src/modules/inventory-control.ts` | `inventory.lpn_split`, `inventory.lpn_merge`, `inventory.lpn_relabel` ahora respetan estado, etiquetas usadas, SSCC, sub-LPN y dejan historia. |
| Empaque y tarimas de salida | `apps/server/src/modules/packing.ts` | Catálogo de tipos de contenedor (`carton.type_set`), reglas de tarima por cliente o transportista (`pallet.rule_set`), cajas sobre tarimas (`pack.nest`, `pack.open` con tarima), revisión al cerrar (`pack.close`), cartonización con reglas (`pack.suggest`), plan de tarimas (`view.pallet_plan`). |
| Jerarquía de empaque | `apps/server/src/modules/locations.ts` (`item.uom_set`) | Ahora también TI, HI, estiba (`stackLimit`) y "este lado arriba". |
| Etiquetas | `apps/server/src/labels/code128.ts`, `zpl.ts` | GS1-128 (Code 128 juego C con FNC1) para el SSCC; el validador y la vista previa entienden `^BC…,D`. |
| Datos reales | `apps/server/src/demo/productos-reales.ts`, `src/cli/seed-productos.ts` | 18 productos y 4 tarimas con su fuente. |
| Pantalla | `apps/web/src/pages/Contenedores.tsx` (`/contenedores`) | Árbol del LPN, historia, acciones y calculadora de tarima con vista de altura y peso. |
| RF | `apps/server/src/modules/ui.ts` | Flujos "Armar tarima", "Caja a tarima", "Mover tarima completa", "Cerrar tarima", "Desarmar tarima". |
| Base | `apps/server/src/db/migrations/100_contenedores.sql` | Columnas nuevas de `lpn`, `carton_type`, `item_uom`, `item`, `container`; tablas `lpn_event` y `pallet_rule`; disparador diferido "un LPN, una ubicación". |

**Decisión de diseño: el detalle del LPN no es otra tabla.** En los WMS comerciales suele haber tres niveles de registro: el LPN (la etiqueta), el sub-LPN (otra etiqueta dentro) y el "detalle" (qué artículo, lote y cantidad trae). Aquí el LPN y el sub-LPN son filas de `wms.lpn` con `parent_lpn_id`, y el detalle son los saldos de `wms.inventory_balance` con ese `lpn_id`. Así no hay un segundo libro que se pueda descuadrar: el detalle siempre es lo que dicen los movimientos. `view.lpn` muestra los tres niveles juntos.

**Decisión: un solo catálogo de tipos de contenedor.** `wms.carton_type` ya existía para las cajas de empaque; ahora es el catálogo de todo lo que contiene: caja, tote, jaula, tarima y contenedor, con medidas, tara, peso máximo, altura máxima cargada, rango para anidar y la fuente de sus medidas. Lo usan tanto los LPN de inventario como las cajas y tarimas de salida.

---

## 2. Roles

| Rol | Qué hace en este bloque |
|---|---|
| Recibidor y montacarguista | Arma tarimas con lo recibido, las etiqueta, sube cajas a tarimas, mueve tarimas completas. |
| Armador de tarimas (embarque) | Pone las cajas de los pedidos sobre la tarima, la cierra, la pesa y la mide. |
| Empacador | Elige caja (o sigue la sugerencia), empaca, cierra con peso. |
| Supervisor | Reabre, desarma, une y divide LPN, corrige etiquetas, revisa la historia de un LPN. |
| Ingeniería o implementador | Da de alta tipos de tarima y caja, jerarquía de empaque con TI×HI, estiba y orientación, y las reglas de tarima de cada cliente o transportista. |
| Calidad (farmacia, alimentos) | Decide si un LPN puede llevar varios lotes y qué no se mezcla en una caja (temperaturas, clases de riesgo). |

---

## 3. Catálogo de procesos

### 3.1 Unidades de medida y jerarquía de empaque

**Qué es.** Cada artículo tiene una unidad base (la pieza que se cuenta) y unidades de empaque con su factor: inner (paquete de 6 u 8), caja (master), tarima. Cada nivel tiene medidas, peso bruto y código de barras propio (el GTIN-14 de la caja no es el EAN de la pieza). En la caja se guarda además cuántas cajas aguanta encima (estiba; 0 = "no estibar") y si es "este lado arriba". En la tarima se guarda el patrón: cajas por cama (TI) y camas (HI).

**Reglas.**
- Los factores van creciendo y cada nivel es múltiplo exacto del anterior (ya existía).
- TI × HI × piezas por caja = factor de la tarima. Si no cuadra, se rechaza con la cuenta: "10 cajas por cama × 4 camas × 8 piezas = 320, no 328".
- Escanear el código de una caja convierte a piezas en recepción, surtido, conteo, **ajustes, cambios de estado y cambios de dueño** (estos tres no lo hacían).

**Variantes por nicho.** Bebidas: inner de 6 u 8 latas, caja de 24, tarimas de 10×10. Abarrotes: cajas pesadas (latas de 116 oz, 22.6 kg por caja) contra cajas ligeras y voluminosas (botanas, 2.3 kg). Farmacia: la "pieza" es la caja de 100 tabletas y la caja de embarque trae 48. Ropa: la caja cambia por talla (72 en S–2XL, 36 en 3XL, 12 en 4XL–5XL), por eso cada talla es su propio SKU. Refacciones: piezas que se venden en su propia caja (un banco de mecánico de 91 cm).

**Excepciones.**
- TI×HI que no cuadra con el factor (rechazo).
- TI o HI sin el otro (rechazo).
- TI×HI capturado en una unidad que no es de tarima (rechazo).
- La ficha del proveedor no cuadra (ejemplo real: 100 × 0.44 oz no son 11.684 lb). Se carga tal cual y la revisión de peso al cerrar la caja lo hace visible.
- El mismo modelo con otro empaque por mercado (ejemplo real: un cargador con caja de 30 en una hoja y de 24 en otra). Se resuelve con el maestro por dueño (3PL) o con la regla de que el GTIN de la caja manda.
- Faltan medidas o pesos: los cálculos lo dicen ("La caja CAJA de AQF-20-24 no tiene medidas") y no inventan.

### 3.2 Tipos de contenedor (catálogo)

`carton.type_set` con `kind` caja, tote, jaula, tarima o contenedor; medidas interiores (en tarimas: largo y ancho de cubierta y alto de la tarima vacía), peso vacío, peso máximo, altura máxima cargada, cuánto puede sobresalir la carga, rango para anidar y `standard` (de dónde salen las medidas). Es importable.

Tarimas reales cargadas por `pnpm seed:productos` (sección 6.2).

### 3.3 LPN: ciclo de vida

| Proceso | Comando | Qué hace | Excepciones |
|---|---|---|---|
| Crear y etiquetar | `lpn.create` | LPN vacío en una ubicación, con tipo; etiqueta escaneada, SSCC generado o consecutivo `LPN-…`. Puede nacer dentro de otro. | Etiqueta repetida; etiqueta ya usada (LPN embarcado o anulado); SSCC inválido con el dígito esperado; SSCC sin prefijo GS1 configurado. |
| Anidar | `lpn.nest` | Caja dentro de tarima, tarima dentro de contenedor. | Dentro de sí mismo; dentro de algo que él contiene (círculo); de rango mayor o igual (tarima dentro de caja); destino cerrado o dentro de algo cerrado; en otra ubicación; dueños distintos; artículo distinto si la tarima es monoproducto; ya anidado ahí. |
| Desanidar | `lpn.unnest` | La caja baja de la tarima y queda suelta en la misma ubicación. | No está anidado; el de afuera está cerrado. |
| Mover completo | `lpn.move` | Un escaneo mueve el árbol: actualiza la ubicación de todos los nodos y deja **un movimiento de inventario por saldo**, así el libro cuadra. | Va dentro de otro (mueve el de afuera o indica sacarlo); parte reservada a un pedido (dice qué pedidos); embarcado o anulado; ya está ahí. |
| Armar (paletizar) | `lpn.build` | Mete inventario suelto de una ubicación a un LPN nuevo o existente, FEFO, en la unidad escaneada; revisa patrón y límites. | No hay suficiente suelto libre; pasa altura, peso, TI×HI o estiba; LPN cerrado; mezclas no permitidas. |
| Dividir | `inventory.lpn_split` | Pasa una cantidad a otro LPN (nuevo o existente). | Origen cerrado o anulado; destino en otra ubicación; destino cerrado. |
| Unir | `inventory.lpn_merge` | Todo el contenido de uno pasa a otro; sus sub-LPN pasan también; la etiqueta del primero se anula. | Cerrados; uno dentro del otro; sub-LPN en otra ubicación; reservado. |
| Re-etiquetar | `inventory.lpn_relabel` | Cambia la etiqueta; deja historia. | Embarcado o anulado; etiqueta repetida o ya usada; SSCC inválido. |
| Cerrar | `lpn.close` | Emplayada: no se le mete ni saca nada, pero se mueve completa. Valida altura (medida o calculada por camas), peso (báscula o calculado), TI×HI y estiba. | Vacío; ya cerrado; fuera de límites (bloquea o avisa según `pallet.limit_check`). |
| Reabrir | `lpn.reopen` | Para corregir contenido, con motivo. | No está cerrado; embarcado o anulado. |
| Desarmar | `lpn.dismantle` | Las cajas de adentro quedan sueltas (o dentro del de afuera), el inventario propio queda suelto en la ubicación y la etiqueta se anula. | Reservado; el de afuera cerrado. |
| Vaciar | `lpn.empty` | El inventario queda suelto (misma u otra ubicación); el tote queda vacío para reusarse o se retira. | Trae LPN adentro (desarmar primero); cerrado; reservado; ya vacío. |
| Consultar | `view.lpn`, `view.lpns` | Árbol (de qué forma parte, qué trae cada nivel con lote, caducidad, serie, dueño, cantidad y cajas + piezas sueltas), medidas, historia de estructura (`lpn_event`) y movimientos. | — |
| Imprimir | `lpn.print`, `view.lpn_label` | Etiqueta ZPL con contenido, ubicación y código (GS1-128 con `(00)` si es SSCC). | Impresora no registrada; etiqueta inválida. |

**Un LPN, una ubicación.** Se cuida en dos capas:
1. Al momento (`core/lpn.ts` desde `applyMovement`): si un movimiento mete mercancía a un LPN que tiene inventario en otro lado, se rechaza con "El LPN TAR-100 está en B-01-01-01: no puede quedar también en A-01-02-02".
2. Como respaldo en la base: un disparador diferido sobre los saldos revisa al terminar la transacción que todo el inventario del LPN (y de lo que trae adentro, y de lo que lo contiene) esté en un solo lugar. Aunque un proceso futuro se equivoque, la base no lo deja grabar. Se eligió diferido porque mover una tarima completa son varios movimientos y a la mitad sí está "en dos lados".

**La lectura de la pistola.** Una etiqueta GS1-128 de tarima se lee como `(00)356…` o `00356…` (20 dígitos). Todos los comandos aceptan esas formas y buscan el SSCC de 18.

### 3.4 Armado de tarimas de inventario

Para un artículo en una tarima, `view.pallet_pattern` da el patrón:
- Si el maestro trae TI y HI (lo que acordó el proveedor), se usan; si no, se calcula: se prueba la caja parada y, si no dice "este lado arriba", acostada, en las dos orientaciones sobre la tarima, y gana la forma que da más cajas por tarima.
- Se recorta por la altura máxima (la más estricta entre la del tipo de tarima, la del almacén o dueño y la del cliente), por el peso máximo y por la estiba de la caja (estiba N ⇒ N + 1 camas; "no estibar" ⇒ una cama).
- Ejemplo real: Van Camp's 8 oz, el proveedor dice 9×15 = 135 cajas; sobre una GMA de 907 kg de carga dinámica (el mínimo publicado), con cajas de 6.739 kg caben 14 camas = 126 cajas, 125.2 cm y 867.6 kg. `lpn.build` con 136 cajas se rechaza por las dos cosas: el peso y el patrón.

### 3.5 Creación de cajas (cartonización)

`pack.suggest` sugiere cajas del catálogo para lo surtido de un pedido:
1. Separa en grupos lo que puede ir junto: misma temperatura (ambiente, refrigerado, congelado) y sin clases de riesgo incompatibles (la tabla `hazard_incompatibility` del bloque de ubicaciones). Lo que "se envía en su propia caja" va una pieza por caja.
2. Llena cada grupo de la pieza más voluminosa a la menor; elige la caja más chica donde cabe todo lo que queda; revisa que cada pieza quepa por medidas (lado mayor contra lado mayor) y que no pase el peso máximo; usa solo el porcentaje de llenado configurado.
3. Para cada caja da el orden de acomodo: lo pesado abajo, lo frágil hasta arriba.

Al cerrar (`pack.close`), según `pack.box_capacity_check`: peso (báscula o calculado) contra el máximo del tipo de caja, volumen del contenido contra el interior, artículo que va solo mezclado, temperaturas mezcladas y clases de riesgo incompatibles. Bloquea, avisa o no revisa.

### 3.6 Armado de tarimas de salida

- **Qué se junta** (`pallet.mix_scope`): solo cajas del mismo pedido; o pedidos del mismo cliente y la misma dirección (tarima por parada); o cualquiera. Nunca dos clientes salvo "cualquiera".
- **En qué cama va la caja**: por superficie. Si la base de la caja ya no cabe en la cama de arriba (con el llenado de cama configurado, 90% por defecto), sube a la siguiente. Se puede indicar la cama a mano.
- **Estiba**: una caja que trae algo "no estibar" no lleva nada encima; una que aguanta N cajas no lleva más de N camas encima. Se rechaza al poner la caja.
- **Pesado abajo, frágil arriba** (`pallet.heavy_bottom`): avisa o bloquea si una caja va encima de otra más ligera o de una con artículos frágiles.
- **Al cerrar la tarima**: altura medida o calculada (tarima vacía + la caja más alta de cada cama) y peso de báscula o calculado contra los límites del tipo de tarima, del almacén o dueño, y de cada cliente y transportista de lo que va encima; el tipo de tarima que exige el cliente; si el cliente acepta tarimas mixtas.
- **Plan** (`view.pallet_plan`): para uno o varios pedidos, primero tarimas completas monoproducto con su TI×HI y luego mixtas con lo pesado abajo y lo frágil o "no estibar" arriba; las piezas que no completan caja se listan aparte.

### 3.7 Etiquetas

- LPN: almacén, tipo, contenido (un artículo: SKU, descripción, cantidad, lote y caducidad; mixta: los primeros renglones), ubicación y código de barras.
- Formato `lpn.label_format`: libre o SSCC. SSCC = dígito de extensión + prefijo de empresa GS1 + referencia serial + dígito verificador (módulo 10 con pesos 3 y 1), 18 dígitos. Se imprime en GS1-128: Code 128 juego C con FNC1 al inicio y el identificador de aplicación (00).

---

## 4. Excepciones (lo que sale mal en piso)

| # | Excepción | Qué hace el sistema | Quién | Prueba |
|---|---|---|---|---|
| X1 | Anidar un LPN dentro de sí mismo | Rechaza | Armador | "excepciones al anidar…" |
| X2 | Anidar dentro de algo que él contiene (círculo) | Rechaza y dice quién está dentro de quién | Armador | idem |
| X3 | Tarima dentro de caja | Rechaza por rango (caja < jaula < tarima < contenedor; ajustable por tipo) | Armador | idem |
| X4 | LPN en dos ubicaciones | Rechaza al momento; la base lo rechaza al terminar aunque se escriba directo | Cualquiera | "un LPN no queda en dos ubicaciones…" |
| X5 | Meter o sacar de un LPN cerrado | Rechaza; reabrir con motivo lo permite; cerrado sí se mueve completo | Armador, supervisor | "cerrado, embarcado y anulado…" |
| X6 | LPN embarcado o anulado | No recibe mercancía, no se mueve, no se re-etiqueta | — | idem, "etiqueta repetida…" |
| X7 | Mezcla de dueños | Nunca en el mismo árbol (salvo ajuste) | — | "mezclas…" |
| X8 | Mezcla de lotes | Según `lpn.allow_mixed_lots` (por artículo, clase, dueño, almacén) | Calidad | idem |
| X9 | Mezcla de artículos | Según `lpn.allow_mixed_items` (tarima monoproducto) | — | idem |
| X10 | Mover, desarmar o vaciar con parte reservada | Rechaza y dice los pedidos | Supervisor | "no se mueve, desarma ni vacía…" |
| X11 | Etiqueta duplicada o ya usada | Rechaza ("ya existe" / "ya se usó: no se reutiliza") | Recibidor | "etiqueta repetida…" |
| X12 | SSCC mal capturado | Rechaza con el dígito verificador esperado | Recibidor | "con formato SSCC…" |
| X13 | Tarima excedida en altura | Bloquea o avisa (`pallet.limit_check`) y dice de quién es el límite | Armador | "cierre de tarima…", "cajas sobre tarima…" |
| X14 | Tarima excedida en peso | Igual, con peso de báscula o calculado | Armador | "arma una tarima monoproducto…" |
| X15 | Tarima con más cajas que su TI×HI | Bloquea o avisa | Armador | idem |
| X16 | Caja que no estiba encima de otra | Rechaza al poner la caja; al cerrar un LPN, avisa que no cabe en una sola tarima | Armador | "cajas sobre tarima…", "una tarima con cajas que no se estiban…" |
| X17 | Lo pesado encima de lo ligero o de lo frágil | Avisa o bloquea (`pallet.heavy_bottom`) | Armador | "pesado abajo…" |
| X18 | Mezcla de clientes en una tarima | Rechaza; por parada solo mismo cliente y dirección | Armador | "mezcla de clientes…" |
| X19 | Tipo de tarima distinto al que pide el cliente | Rechaza al cerrar | Armador | "cajas sobre tarima…" |
| X20 | Caja pasada de peso, volumen, artículo que va solo, temperaturas o riesgos mezclados | Bloquea, avisa o no revisa (`pack.box_capacity_check`) | Empacador | "cierre de caja…" |
| X21 | TI×HI que no cuadra con el factor | Rechaza con la cuenta | Implementador | "TI×HI debe cuadrar…" |
| X22 | Escanear la caja en un ajuste | Convierte a piezas (antes contaba cajas como piezas) | Inventarios | "el ajuste por código de caja…" |
| X23 | Faltan medidas o pesos en el maestro | Lo dice; no calcula con datos inventados | Implementador | "patrón de tarima…" |
| X24 | Desarmar o vaciar por error | La mercancía queda suelta con movimientos; se vuelve a armar con `lpn.build`; nada se borra | Supervisor | "desarmar suelta las cajas…" |

---

## 5. Configuración (multinivel) y reglas propias

| Ajuste | Qué decide | Niveles | Valor de fábrica |
|---|---|---|---|
| `lpn.allow_mixed_items` | Tarima o caja con varios artículos | org, almacén, dueño, clase, artículo | sí |
| `lpn.allow_mixed_lots` | Varios lotes del mismo artículo en un LPN | org, almacén, dueño, clase, artículo | sí |
| `lpn.allow_mixed_owners` | Dos dueños en un árbol de LPN | org, almacén | no |
| `lpn.label_format` | Etiqueta libre o SSCC | org, almacén | libre |
| `lpn.sscc_company_prefix` | Prefijo GS1 de la empresa | org, almacén | vacío |
| `lpn.sscc_extension_digit` | Dígito de extensión del SSCC | org, almacén | 0 |
| `pallet.max_height_cm` | Altura máxima cargada propia | org, almacén, dueño | sin límite |
| `pallet.max_weight_kg` | Peso máximo cargado propio | org, almacén, dueño | sin límite |
| `pallet.limit_check` | Tarima fuera de límite: avisar o bloquear | org, almacén, dueño | bloquear |
| `pallet.mix_scope` | Qué se junta en una tarima de salida | org, almacén, dueño | por pedido |
| `pallet.heavy_bottom` | Pesado abajo, frágil arriba | org, almacén, dueño | avisar |
| `pallet.layer_fill_pct` | Superficie usable por cama | org, almacén | 90 % |
| `pack.box_capacity_check` | Revisión de la caja al cerrar | org, almacén, dueño | bloquear |

**Reglas propias sin programar.**
- Por cliente o transportista: `pallet.rule_set` (tipo de tarima exigido, altura y peso máximos con todo y tarima, si acepta mixtas). Gana el límite más estricto entre tipo de tarima, almacén y cliente, y el mensaje dice de quién es.
- Por artículo: `item.uom_set` (TI, HI, estiba, este lado arriba) e `item.handling_set` (frágil, envía en su propia caja). Ambos importables desde la migración masiva.
- Por tipo de contenedor: `carton.type_set` con `nestRank` para cambiar qué va dentro de qué (por ejemplo, una jaula de rango 2 que sí va sobre tarima).

Cómo queda por nicho:
- **Alimentos y abarrotes**: `lpn.allow_mixed_lots = false` por clase de perecederos; `pallet.heavy_bottom = block`; latas pesadas abajo y botanas (frágil) arriba en el plan.
- **Farmacia**: `lpn.allow_mixed_lots = false` a nivel organización, SSCC obligatorio, revisión de caja en bloquear (temperatura).
- **E-commerce / 3PL**: `lpn.allow_mixed_owners = false` (ya es así), `pallet.mix_scope = customer` para tarimas por parada, regla de tarima por cada cliente de retail.
- **Refacciones**: estiba y "envía en su propia caja" para piezas grandes; totes reutilizables con `lpn.empty`.
- **Tienda de conveniencia**: casi no usa LPN; sí usa la jerarquía de empaque (recibir y ajustar por caja) y los totes de reparto.

---

## 6. Datos reales usados

Regla: el dato se guarda como lo publica la fuente (con su unidad) y se convierte con funciones a la vista (`inToCm`, `lbToKg`). Lo que la fuente no publica queda vacío y se lista. El peso por pieza del sistema se **deriva** (peso bruto de la caja entre piezas). Las fichas de Conagra no dicen unidades; se verificó que son pulgadas, libras y pies cúbicos porque el volumen publicado cuadra (16.125 × 10.938 × 3.125 in = 0.319 ft³) y el neto también (24 × 8 oz = 12 lb).

### 6.1 Productos (18, siete tipos)

| SKU demo | Nicho | Producto | Inner | Caja | Medidas caja | kg caja | kg pieza (derivado) | Tarima | Lo que la fuente no publica |
|---|---|---|---|---|---|---|---|---|---|
| VC-PB-8 | abarrotes | Van Camp's Pork and Beans 8 oz | — | 24 | 40.96×27.78×7.94 cm | 6.739 | 0.281 | 9×15 (3,240 pzas) | medidas de la lata; GTIN |
| LC-NOOD-12 | abarrotes | La Choy Chow Mein Noodles 12 oz | — | 12 | 50.48×29.53×22.86 cm | 4.567 | 0.381 | 8×5 (480) | medidas de la bolsa; GTIN |
| SJ-044 | abarrotes | Slim Jim Original 0.44 oz | — | 100 | 35.72×21.59×24.61 cm | 6.303 | 0.063 | 14×4 (5,600) | GTIN; piezas reales por caja (la ficha no cuadra) |
| AC-HOT-8 | abarrotes | Andy Capp's Hot Fries 8 oz | — | 8 | 39.05×31.12×26.99 cm | 2.252 | 0.282 | 10×4 (320) | GTIN |
| DH-LEMON-116 | abarrotes | Duncan Hines relleno de limón 116 oz | — | 6 | 47.63×31.75×18.1 cm | 22.589 | 3.765 | 8×7 (336) | SKU; GTIN |
| JONES-BL-24 | bebidas | Jones Soda Berry Lemonade 12 oz (3×8) | 8 | 24 | 38.79×26.34×12.29 cm | 9.525 | 0.397 | 10×10 (2,400) | medidas del paquete de 8; vida útil |
| JONES-DC-24 | bebidas | Jones Soda Diet Cola 12 oz (3×8) | 8 | 24 | 38.79×26.34×12.29 cm | 9.525 | 0.397 | 10×10 (2,400) | idem |
| AQF-20-24 | bebidas | Aquafina 20 fl oz | — | 24 | sin dato | sin dato | sin dato | — | medidas y peso de la caja; TI×HI |
| PF5-500 | desechables | Vaso Frost-Flex PF5 5 oz (20 mangas de 25) | 25 | 500 | 32.39×26.04×26.04 cm | 4.082 | 0.008 | 14×4 (28,000) | GTIN; medidas de la manga |
| PH-DLP2620 | electrónica | Cargador Philips DLP2620/05 | 5 | 30 | 52×33.6×22.5 cm | 4.54 | 0.083 (ficha) | — | TI×HI |
| PH-DLP2407 | electrónica | Cargador Philips DLP2407/37 | 2 | 8 | 34.8×21.34×13.46 cm | 0.85 | 0.06 (ficha) | — | TI×HI |
| PH-DLP1352 | electrónica | Cargador Philips DLP1352NB/94 | 6 | 36 | sin dato | sin dato | sin dato | — | peso; medidas de inner y caja; TI×HI |
| TYL-500-100 | farmacia | Tylenol Extra Strength 500 mg, 100 cápsulas | — | 48 | sin dato | sin dato | sin dato | — | medidas y pesos; TI×HI |
| GLV-NIT-M | farmacia | Guantes de nitrilo talla M, caja de 100 | — | 10 | sin dato | sin dato | sin dato | — | medidas y pesos; TI×HI; GTIN |
| GILDAN-5000-M | ropa | Playera Gildan 5000 talla M | — | 72 | sin dato | sin dato | sin dato | — | medidas y peso de la caja |
| TRU-GAV3 | refacciones | Gaveta apilable #3 Truper | 6 | 48 | sin dato | sin dato | sin dato | 384 pzas | peso; medidas de la master; TI×HI |
| TRU-CATA36 | refacciones | Banco de mecánico 36" Truper | — | 1 | sin dato | sin dato | sin dato | 26 pzas | peso; medidas de la caja; TI×HI |
| FRAM-PH3593A | refacciones | Filtro de aceite Fram PH3593A (3.02 in × 3.39 in) | — | — | — | — | sin dato | — | peso; piezas por caja; medidas de caja; TI×HI |

Patrones que calcula `pnpm seed:productos` sobre GMA con 160 cm máximos (salida real de esta rama): Van Camp's 9×14 (recortado por peso), La Choy 8×5, Duncan Hines 8×4 (por peso: cajas de 22.6 kg), Jones 10×9 (por peso: 100 cajas pasarían los 907 kg), cargador DLP2620 6×6 calculado (149 cm).

### 6.2 Tarimas

| Código | Medida | Alto | Tara | Carga usada | Fuente y notas |
|---|---|---|---|---|---|
| GMA-48X40 | 48×40 in (1219×1016 mm) | 14 cm (5.5–6 in) | 18.5 kg (punto medio de 15–22 kg) | 907 kg (mínimo del rango dinámico 2,000–2,800 lb) | Interlake Mecalux, "GMA pallet" |
| EUR-1200X800 | 1200×800 mm (EN 13698-1) | 14 cm | 5.4 kg | 1,000 kg dinámica | Medida EUR/EPAL según Mecalux; modelo de plástico TAEXP-03 del catálogo Alveo 2026 |
| ISO-1200X1000 | 1200×1000 mm (ISO 6780) | 14 cm | 9 kg | 1,250 kg dinámica (800 en rack) | Catálogo Alveo 2026, modelo TAR-01 calada |
| MX-1200X1000-RACK | 1.20×1.00 m | 15 cm | 21 kg | 1,000 kg en rack (1,200 dinámica) | Catálogo Alveo 2026, STD1011 |

Sobre "la tarima mexicana más común": **no encontré una fuente pública que lo diga**. En el catálogo mexicano consultado, 1200×1000 mm es la medida con más modelos para rack, y el propio catálogo describe la STD1011 (1200×1000) como "medida americana"; la GMA estricta es 1219×1016. Lo dejo como decisión abierta (sección 10).

### 6.3 Regla de cliente real (ejemplo)

Un fabricante pide a sus proveedores: GMA 48×40 o 1200×1000, carga de menos de 48 in sin contar la tarima, menos de 1,000 lb (455 kg), sin sobresalir, lo pesado abajo, sin mezclar destinos, y etiqueta de carga mixta. `pnpm seed:productos` lo carga como regla del cliente `CLI-48IN` (135.9 cm con tarima de 14 cm, 455 kg, GMA) y las pruebas lo usan.

---

## 7. Fuentes públicas consultadas

1. Interlake Mecalux, "GMA pallet" (medidas, alto, tara, cargas): https://www.interlakemecalux.com/blog/gma-pallet
2. Mecalux, "Euro pallet vs US pallet" (EUR 1200×800, EN 13698-1, ISO 6780, 1200×1000): https://www.mecalux.com/blog/euro-pallet-vs-us-pallet
3. Alveo, Catálogo de tarimas de plástico 2026 (modelos mexicanos 1200×800, 1200×1000, cargas estática, dinámica y en rack): https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf
4. Snap-on, Standard for Pallet and Unit Loads (altura, peso, sin sobresalir, pesado abajo, cargas mixtas): https://Snapon.com/Snap-on-Files/Suppliers/Packaging-and-Labeling-Guidelines/StandardforPalletandUnitLoads.pdf
5. GS1 Australia, SSCC (estructura, AI 00): https://www.gs1au.org/standards/id-keys/sscc ; GS1 Suecia, "Create SSCC": https://gs1.se/en/guides/how-to-guides/create-sscc/
6. Guía de validación de SSCC con el algoritmo módulo 10 y ejemplo 356012345000000012: https://birth1mark.github.io/sscc-check/guide.html
7. Fichas de producto (datos de empaque): Conagra Foodservice (Van Camp's, La Choy, Slim Jim, Andy Capp's, Duncan Hines), guía de foodservice de Jones Soda, hoja de especificación Frost-Flex PF5 (WebstaurantStore), hojas de producto Philips (DLP2620/05, DLP2407/37, DLP1352NB/94), McKesson (Tylenol 500 mg), Imperial Brady (Aquafina, guantes MND202), hoja de Gildan 5000, fichas técnicas Truper (GAV-3, CATA-36X), Plumbers Stock (Fram PH3593A). Cada URL está en su registro de `apps/server/src/demo/productos-reales.ts`.
8. Liverpool, manual de proveedor de volumetría (cómo se miden las cajas, simbología de orientación, estiba y límite de estiba, altura máxima de 2.60 m en un CEDIS): https://portal-servicios.liverpool.com.mx/irj/go/km/docs/documents/Anonymous/Est%c3%a1ndares%20de%20Entrega/Volumetria/Manual%20de%20proveedor%20-%20Volumetr%23a%20Soft%20Line%2c%20Hard%20Line%20y%20Big%20Ticket%20V5.2%2020190129.pdf

Se usaron solo para entender procesos y tomar medidas; no se copió texto, pantallas ni código de ningún proveedor de WMS.

---

## 8. Matriz de brechas

Estado "antes" contra la rama base `fase-9` (28560e6).

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| LPN anidado (tarima > caja) | Falta (LPN plano) | Cumple | `lpn.nest`; prueba "arma cajas, las anida…" |
| Detalle del LPN por artículo, lote, caducidad, serie, dueño | Parcial (saldos sin vista) | Cumple | `view.lpn` (nodos con líneas y cajas + sueltas) |
| Tipos de contenedor con medidas y tara | Parcial (solo cajas y tarima de empaque) | Cumple | `carton.type_set` con jaula, contenedor, altura máxima, rango, fuente |
| Mover el árbol con un escaneo, un movimiento por saldo | Parcial (`putaway.confirm_lpn` solo tareas de acomodo, sin sub-LPN) | Cumple | `lpn.move`; prueba cuenta movimientos y libro |
| Crear, desanidar, partir, unir, re-etiquetar, desarmar, vaciar | Parcial (partir, unir y re-etiquetar planos) | Cumple | comandos de 3.3; pruebas del bloque |
| Historia del LPN | Falta | Cumple | `wms.lpn_event` + movimientos en `view.lpn` |
| X1–X3 anidar (sí mismo, círculo, tarima en caja) | Falta | Cumple | "excepciones al anidar…" |
| X4 LPN en dos ubicaciones | Parcial (solo al recibir) | Cumple (al momento y respaldo en base) | "un LPN no queda en dos ubicaciones…" |
| X5–X6 cerrado, embarcado, anulado | Falta | Cumple | "cerrado, embarcado y anulado…" |
| X7–X9 mezclas en LPN | Falta | Cumple (ajustables) | "mezclas…" |
| X10 mover con parte reservada | Parcial (solo al unir) | Cumple, dice los pedidos | "no se mueve, desarma ni vacía…" |
| X11–X12 etiqueta duplicada, usada, SSCC | Parcial (duplicada al re-etiquetar) | Cumple | "etiqueta repetida…", "con formato SSCC…" |
| Jerarquía con TI, HI, estiba, este lado arriba | Parcial (factor, medidas, peso) | Cumple | `item.uom_set`; "TI×HI debe cuadrar…" |
| Conversión por factor en ajustes, estado y dueño | Falta (contaba cajas como piezas) | Cumple | "el ajuste por código de caja…" |
| Patrón de tarima (TI×HI) calculado y recortado | Falta | Cumple | `view.pallet_pattern`; pruebas de patrón |
| Armado de tarima de inventario con validación | Falta | Cumple | `lpn.build`; "arma una tarima monoproducto…" |
| Cierre de tarima con altura y peso | Falta | Cumple | `lpn.close`, `pack.close`; X13–X15 |
| Límites por cliente o transportista | Falta | Cumple | `pallet.rule_set`; "cajas sobre tarima…" |
| Tarima mixta por pedido o parada, mezcla de clientes | Falta (solo mismo pedido) | Cumple | `pallet.mix_scope`; "mezcla de clientes…" |
| Camas, estiba, pesado abajo en tarima de salida | Falta | Cumple | `pack.nest`/`pack.open`; X16–X17 |
| Plan de tarimas para un pedido o parada | Falta | Cumple | `view.pallet_plan`; "plan de tarimas…" |
| Cartonización con incompatibles, va sola, orden de acomodo | Parcial (volumen y peso) | Cumple | `pack.suggest`; "cartonización…" |
| Validación de caja al cerrar (peso, volumen, mezclas) | Parcial (peso contra esperado) | Cumple | "cierre de caja…" |
| Etiqueta de LPN y SSCC GS1-128 | Falta | Cumple | `view.lpn_label`, `lpn.print`; "con formato SSCC…" |
| Productos y tarimas reales citados | Falta | Cumple (18 productos, 4 tarimas, 1 regla) | `productos-reales.ts`, `pnpm seed:productos` |
| Pantalla de contenedores | Falta | Cumple | `/contenedores` |
| RF armar, anidar, mover, cerrar, desarmar | Parcial (recibir y acomodar tarima) | Cumple | `ui.ts`; prueba de flujos RF existente |

---

## 9. Cambios en archivos compartidos

- `core/inventory.ts` (`applyMovement`): 4 líneas que llaman `assertLpnAccepts` cuando un movimiento mete mercancía a un LPN desde fuera de él.
- `core/errors.ts`: el código de la base `WM409` (reglas con mensaje propio, como "un LPN en dos ubicaciones") se traduce a conflicto con su mensaje.
- `modules/inventory.ts`: `inventory.adjust` y `inventory.change_status` multiplican por el factor de la unidad escaneada; `inventory-control.ts`: lo mismo en `inventory.owner_change`, y las tres utilidades de LPN.
- `modules/outbound.ts`: `pack.open` con tarima pasa por `placeOnPallet`; `pack.close` acepta `heightCm` y llama `checkContainerOnClose`.
- `modules/locations.ts`: `item.uom_set` con TI, HI, estiba y orientación; `view.item_packaging` los muestra.
- `modules/security.ts`: permisos `lpn.*` y `pallet.*` en supervisión y los de piso en operación (la migración los agrega a organizaciones existentes).
- `labels/code128.ts`, `labels/zpl.ts`: GS1-128.
- `test/inventario.test.ts`: una línea. Re-etiquetar con el código de un LPN que se unió (y por eso se anuló) ahora dice "ya se usó" en vez de "ya existe".

---

## 10. Pendiente (dicho con honestidad) y decisiones abiertas

1. **Cargar una tarima de salida en el camión no sube sus cajas.** `load.scan` (bloque de carga) registra solo el contenedor escaneado; si las cajas van sobre una tarima, hoy se escanean una por una. Lo natural es que escanear la tarima suba sus cajas (y que bajarla las baje). No lo cambié porque es del bloque de carga y toca su conteo de "esperados"; es un cambio chico.
2. **Las tarimas de salida mezcladas por parada siguen colgando de un pedido.** `wms.container.order_id` es obligatorio; una tarima por parada es del pedido con el que se abrió y lleva cajas de otros pedidos del mismo cliente. La lista de empaque de los otros pedidos muestra sus cajas con "en tarima X". Una tarima sin pedido pediría tocar cargas y embarque.
3. **Los LPN de inventario y las cajas de salida son dos mundos.** Al surtir, la mercancía sale del LPN y va al área de preparación sin LPN; el empaque registra sus cajas en `wms.container`. Surtir una tarima completa (LPN) directo a embarque sin desarmarla está pendiente (el bloque de surtido ya lo anotó como pendiente 7).
4. **Conteo de inventario dentro de LPN.** `count.submit` sigue contando solo lo que no está en LPN (pendiente del bloque de inventario); contar "por LPN" (escaneo la etiqueta y confirmo el contenido sin abrirla) es lo que sigue.
5. **Acomodo de cajas en la cama.** El cálculo de camas es por superficie con un porcentaje de llenado, no un acomodo geométrico exacto (no dibuja dónde va cada caja ni patrones entrelazados). Es lo honesto para una propuesta al armador; un optimizador 3D sería otra pasada.
6. **Estiba en tarima de salida** usa la estiba de la unidad caja de los artículos que trae la caja de empaque; una caja de empaque con un artículo "no estibar" hereda esa restricción.
7. **Etiqueta**: una sola plantilla de LPN (4×6 in). Plantillas por cliente (etiqueta de tarima con datos del cliente, como pide el retail) quedan para el bloque de personalización.
8. **E2E**: agregué `/contenedores` a `pantallas.spec.ts`, pero no corrí Playwright en esta máquina.

**Decisiones para el dueño del proyecto.**
- ¿Qué tarima tomamos como "estándar mexicana" en la demo? Propongo 1200×1000 mm (MX-1200X1000-RACK) mientras no haya una fuente que diga otra; si conoces una norma o asociación mexicana que la fije, la cito.
- Valores de fábrica: elegí bloquear al cerrar una tarima fuera de límite y al cerrar una caja pasada de peso o con mezclas incompatibles, y solo avisar en "pesado abajo". ¿Así para todos los nichos?
- El catálogo usa productos de marcas de Estados Unidos porque son las que publican fichas logísticas completas (TI×HI, peso y medidas de caja). Si tienes acceso a fichas logísticas mexicanas públicas (de autoservicio o de fabricantes), las sustituyo.
