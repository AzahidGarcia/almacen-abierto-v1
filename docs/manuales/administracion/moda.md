# Manual de administración: moda, calzado y e-commerce

## En una pantalla

- **Qué es:** variante de nicho del manual de administración para un centro de e-commerce de moda y calzado: qué se configura, con qué valores y por qué (layout, matriz de tallas, ajustes, devoluciones, reglas propias, campos y tema).
- **Ve directo a:** [0. Cargar el ejemplo](#0-cargar-el-ejemplo) · [2. Matriz de tallas](#2-artículos-la-matriz-de-tallas) · [5. Reglas propias de moda](#5-reglas-propias-de-moda) · [9. Lo que todavía no cubre](#9-lo-que-todavía-no-cubre-con-honestidad)

Variante de nicho del [manual estándar](estandar.md). Dice **qué se configura
en un centro de e-commerce de moda, con qué valores y por qué**; los pasos
generales de cada pantalla están en el estándar.

Almacén de ejemplo: **centro de e-commerce de la marca ficticia "Paso Firme"**
(código `MOD`, tema **Pasarela**), que surte pedidos en línea de una o dos
piezas. Productos reales: calzado Flexi (el estilo 415306 café en 11 tallas
del 25 al 30 con medios números, el botín 419409 y otros estilos), un zapato
Quirelli y pantalones Levi's 501 (fuentes en `docs/procesos/nichos.md` §4.4).

![Inventario de Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 0. Cargar el ejemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["Organización y usuario<br/>del nicho"]
  B --> C["Almacén MOD: huecos, reserva,<br/>matriz de tallas y cajas de envío"]
  C --> D["Un día de pedidos web, hueco vacío,<br/>empaque pieza por pieza y una devolución"]
  D --> E(["Capturas y manual; lo marcado<br/>como tuyo lo agregas después"])
```

```bash
pnpm seed:nicho moda                # organización NICHO-MODA, usuario admin_moda
pnpm seed:nicho moda -- --completo  # 200 pedidos
```

Cada bloque dice si **viene en el escenario** o si **lo agregas tú**. Las
capturas salen del escenario.

**Qué cambia frente a un almacén estándar**

| Tema | Estándar | Moda y e-commerce |
|---|---|---|
| Artículo | Un SKU por producto | **Un SKU por estilo + color + talla** (la matriz): el estilo 415306 café son 11 SKU |
| Ubicación de surtido | Mezcla permitida | **Un SKU por hueco**, para no confundir tallas; recorrido en **serpentina** |
| Pedidos | Pocos y grandes | Muchos, de **una o dos piezas**, con hora de corte |
| Empaque | Opcional, por cantidad | **Obligatorio** y **pieza por pieza** (se escanea cada par), en la caja de envío que toque |
| Devoluciones | Pocas | Altas (24.4% en ropa en línea según NetSuite): RMA, inspección y regreso al hueco |
| Lote y caducidad | Según el producto | No aplican; la **temporada** y el estilo viajan como datos del artículo |

---

## 1. Layout: huecos de surtido y reserva

![Ubicaciones de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ubicaciones.png?raw=true)

*Viene en el escenario.*

| Zona | kind | Ubicaciones | Atributos | Por qué |
|---|---|---|---|---|
| `PICK` Surtido pieza por pieza | pick | pasillos `P1`, `P2`, 4 niveles × 3 posiciones, anaquel | `allowMixedItems: false`, recorrido `serpentine` | Un SKU (una talla) por hueco; el surtidor sube por un pasillo y baja por el siguiente |
| `RES` Reserva (cajas master) | storage | pasillo `R1`, 3 niveles × 2 posiciones | tipo `case` | Lo recibido de temporada espera en caja |

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 10, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

Usa **Vista previa** en **Generar por rangos** para ver que la secuencia del
pasillo `P2` corre al revés que la de `P1`.

**Slots y reabasto (lo agregas tú).** Las tallas que más se venden (26 a 28)
se dedican a su hueco con mínimo y máximo, y el reabasto sale de la reserva:

```json
{ "warehouseCode": "MOD", "locationCode": "P1-01-02-02", "sku": "MOD-FX-415306-CAF-27", "minQty": 2, "maxQty": 6 }
```

(En el escenario la talla 27 queda en `P1-01-02-02`; confírmalo en
**Inventario** antes, porque un slot no se fija en un hueco que guarda otro
artículo.)

---

## 2. Artículos: la matriz de tallas

![Reglas de almacenaje de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas.png?raw=true)

### 2.1 Clases (vienen en el escenario)

`MOD-CALZADO` y `MOD-ROPA`. En moda conviene además una **familia** comercial
(Calzado > Caballero > Casual) para reportes de compras; las clases quedan
para comportamientos.

### 2.2 Un SKU por talla

Cada talla es su propio SKU con sus datos de estilo, color, talla y temporada.
Así lo da de alta el escenario:

```json
{ "sku": "MOD-FX-415306-CAF-27", "description": "Flexi Sneaker casual hombre estilo 415306 café talla 27 (Par en caja individual)",
  "itemClassCode": "MOD-CALZADO", "baseUom": "PZA",
  "attributes": { "estilo": "415306", "color": "Café", "talla": "27", "ancho": "EEE", "corte": "sintético", "temporada": "Permanente" } }
```

Los `attributes` son libres y no se validan. Si quieres que **se validen y
aparezcan como columnas en reportes**, conviértelos en campos personalizados
(sección 6).

### 2.3 Catálogo de cajas de envío (viene en el escenario)

| Código | Uso | Medidas interiores | Peso máximo | Tara |
|---|---|---|---|---|
| `ECO-ZAP` | Un par | 36 × 24 × 14 cm | 5 kg | 0.25 kg |
| `ECO-MED` | Dos piezas | 40 × 30 × 25 cm | 10 kg | 0.4 kg |

Las medidas son política de la demo (`carton.type_set`). `pack.suggest`
propone la caja por volumen, medidas y peso.

### 2.4 Grupos (los agregas tú, cuando los necesites)

La ropa y el calzado de piel absorben olores y humedad. Si agregas limpiador
de calzado en aerosol o betún:

1. Grupos `MOD-G-ABSORBE` (categoría `odor`) asignado a `MOD-ROPA` y
   `MOD-CALZADO`, y `MOD-G-OLOR` (categoría `odor`) asignado a los
   limpiadores.
2. Regla `MOD-G-OLOR` ↔ `MOD-G-ABSORBE` = `adjacent` en el almacén.
3. Si el limpiador es aerosol inflamable (clase 2.1), además su clase de
   riesgo y su ubicación apta (estándar §3.7).

---

## 3. Ajustes

![Ajustes de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ajustes.png?raw=true)

| Ajuste | Nivel | Valor | Por qué | Origen |
|---|---|---|---|---|
| `outbound.require_packing` | almacén `MOD` | `true` | Nada se embarca sin pasar por empaque | escenario |
| `outbound.pack_scan_each` | almacén `MOD` | `true` | Se escanea cada par; no se teclean cantidades | escenario |
| `inbound.putaway_zone_codes` | almacén `MOD` | `["RES"]` | Lo recibido va a la reserva; el hueco se llena por reabasto | escenario |
| `returns.window_days` | almacén `MOD` | `30` | Plazo para devolver | escenario |
| `ui.theme` | almacén `MOD` | tema Pasarela | Sección 7 | escenario |
| `returns.require_original_order` | almacén `MOD` | `true` (por defecto) | Toda RMA sale de un pedido real | agregas tú (revisar) |
| `returns.restock_opened` | clase `MOD-CALZADO` | `true` | Par probado en casa con caja completa vuelve al hueco | agregas tú |
| `returns.restock_opened` | clase `MOD-ROPA` | `false` | Prenda abierta va a inspección, no directo al hueco | agregas tú |
| `outbound.pack_weight_check` | almacén `MOD` | `"warn"` | Muchas cajas de una pieza: avisar sin detener la línea | agregas tú |
| `count.event_triggers` | almacén `MOD` | `["empty_on_pick","pick_variance"]` | Contar el hueco cuando el surtidor lo encuentra vacío | agregas tú |

**Plantilla de ola con hora de corte (lo agregas tú)**: los pedidos que entran
antes de las 14:00 salen el mismo día, en carrito de 6 pedidos.

```json
{ "warehouseCode": "MOD", "code": "WEB-CORTE", "name": "Tienda en línea, corte 14:00", "pickMethod": "cluster",
  "stagingLocationCode": "PREP-01", "customerCode": "MOD-TIENDA", "cutoffTime": "14:00", "clusterSize": 6, "maxOrders": 300 }
```

---

## 4. Devoluciones

Diagrama de operación: [devoluciones en el manual de usuario de moda](../usuario/moda.md#9-devoluciones-y-cambios-de-talla). Qué ajuste decide cada paso:

```mermaid
flowchart LR
  A(["Paquete del cliente"]) --> B{"¿Trae RMA?"}
  B -->|no| C{"returns.allow_without_rma"}
  C -->|apagado| X(["No se recibe"])
  C -->|prendido| D
  B -->|sí| E{"¿Dentro de returns.window_days?"}
  E -->|no| F["Aprobación"]
  E -->|sí| D["Recibir en DEV-01"]
  F --> D
  D --> G{"returns.inspection_required"}
  G -->|sí| H["Inspeccionar"]
  G -->|no| I(["Reacomodar"])
  H -->|abierta y returns.restock_opened<br/>apagado en su clase| J(["No vuelve a venta"])
  H -->|buen estado| I
```

![Devoluciones de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

El escenario corre una devolución completa: el cliente pidió otra talla, se
crea la RMA (`rma.create` con motivo `TALLA`), el par llega a `DEV-01` en buen
estado y se inspecciona con disposición **reacomodar** a su hueco. Lo que
configuras para que eso funcione:

| Qué | Dónde |
|---|---|
| Plazo y vigencia de la RMA | `returns.window_days`, `returns.rma_valid_days` |
| Si se inspecciona antes de reacomodar | `returns.inspection_required` |
| Si una pieza abierta vuelve a venta | `returns.restock_opened` por clase |
| Recibir sin RMA (paquete sin aviso) | `returns.allow_without_rma` (apagado: recomendado) |
| Ubicación de devoluciones | zona `DEV`, ubicación `DEV-01` con uso `returns` |

---

## 5. Reglas propias de moda

Cada regla sigue el ciclo del estándar: [borrador, simular, en prueba y activar](estandar.md#93-crear-una-regla-paso-a-paso). Dónde actúa cada una:

```mermaid
flowchart LR
  A["Movimiento"] --> B["Tareas"] --> C["Asignación"] --> D["Embarcar"]
  R1["5.1 Ropa no a nivel de piso"] -.-> A
  R3["5.3 Express primero"] -.-> B
  R4["5.4 Liquidación fuera de la tienda"] -.-> C
  R2["5.2 Sin guía no sale"] -.-> D
```

![Reglas propias de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas-propias.png?raw=true)

*Las agregas tú.* Ciclo del estándar (sección 9): borrador → simular → en
prueba → activar.

### 5.1 La ropa no se guarda a nivel de piso

```mermaid
flowchart LR
  A(["Mover o acomodar ropa"]) --> B{"¿Nivel 1 o menos?"}
  B -->|sí| C(["Bloqueado con mensaje"])
  B -->|no| D(["Se hace"])
```

El textil absorbe polvo y humedad del piso.

1. **Nueva regla**, código `MOD-ROPA-PISO`, *Movimiento hacia una ubicación*.
2. **Si…** (todas): `item.classes` contiene `MOD-ROPA`; `location.level_num`
   menor o igual que `1`.
3. **Entonces…**: *Bloquear* con mensaje.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "MOD-ROPA" },
                        { "field": "location.level_num", "op": "lte", "value": 1 } ] },
     "then": [ { "action": "block", "message": "{item.sku} es ropa y {location.code} está a nivel de piso: súbela al nivel 2 o más." } ] }
   ```
4. **Simular** con **movimientos** recientes: dice cuántos acomodos de los
   Levi's 501 habría detenido y en qué huecos. Déjala **en prueba** una
   semana y luego **Activar** (pide aprobación porque bloquea).

### 5.2 Ningún pedido de la tienda en línea sale sin guía

```mermaid
flowchart LR
  A(["Embarcar pedido de MOD-TIENDA"]) --> B{"¿Trae número de guía?"}
  B -->|sí| C(["Embarcado"])
  B -->|no| D["Pide el número de guía"]
  D --> C
```

*Al embarcar*, pedir el número de guía si el comando no lo trae:

```json
{ "code": "MOD-GUIA", "name": "Pedido web sin guía no sale", "hook": "ship.validate", "priority": 20,
  "scope": { "kind": "warehouse", "code": "MOD" },
  "definition": {
    "when": { "all": [ { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
                       { "field": "input.trackingNumber", "op": "not_exists" } ] },
    "then": [ { "action": "require_field", "field": "input.trackingNumber", "label": "Número de guía de la paquetería" } ] } }
```

Al embarcar varios pedidos juntos, la regla mira el primero de la lista: en
e-commerce conviene embarcar pedido por pedido, cada uno con su guía (así lo
hace el escenario).

### 5.3 Pedidos express primero

```mermaid
flowchart LR
  A(["Tarea de surtido"]) --> B{"¿Pedido con prioridad 1 o 2?"}
  B -->|sí| C(["Prioridad 1"])
  B -->|no| D(["Su prioridad normal"])
```

Los pedidos con prioridad 1 o 2 (envío express) se surten antes:

```json
{ "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "pick" },
                     { "field": "order.priority", "op": "lte", "value": 2 } ] },
  "then": [ { "action": "set_priority", "value": 1 } ] }
```

Punto *Asignación de tareas*. Simula con **tareas abiertas**.

### 5.4 Lo separado para liquidación no se vende a precio completo

```mermaid
flowchart LR
  A(["Asignar pedido"]) --> B{"¿Cliente MOD-TIENDA?"}
  B -->|sí| C["Excluye la zona LIQ"]
  B -->|no| D["Todas las zonas"]
  C --> E(["Lote y ubicación asignados"])
  D --> E
```

Al cierre de temporada se crea la zona `LIQ` y se mueve ahí lo que irá a
outlet. Esta regla evita que la tienda en línea lo tome:

```json
{ "when": { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
  "then": [ { "action": "exclude_locations", "where": { "zones": ["LIQ"] } } ] }
```

Punto *Orden de asignación al surtir*. La simulación con **pedidos abiertos**
muestra qué líneas tomaban un par de `LIQ` y de dónde saldrían con la regla.

---

## 6. Campos y reportes

![Campos de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/campos.png?raw=true)

*Los agregas tú.*

| Entidad | Código | Tipo | Para qué |
|---|---|---|---|
| Artículo | `estilo` | texto, obligatorio | Agrupar las tallas de un estilo |
| Artículo | `talla` | texto | Talla MEX (25, 25.5…) o de prenda |
| Artículo | `temporada` | lista: Permanente, Otoño-Invierno 2026, Primavera-Verano 2027 | Liquidación y reportes |
| Pedido | `canal` | lista: Tienda propia, Marketplace | Medir devoluciones por canal |
| Pedido | `regalo` | sí/no | Empaque sin precio |

```json
{ "entity": "item", "code": "temporada", "label": "Temporada", "dataType": "list",
  "options": ["Permanente", "Otoño-Invierno 2026", "Primavera-Verano 2027"] }
```

Para pasar los `attributes` que ya tienen los artículos a campos validados:
**Capturar o corregir valores** uno por uno, o por Migración con la columna
`customFields.estilo`.

![Reportes de MOD](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reportes.png?raw=true)

**"Existencias por estilo y talla"**: fuente *Inventario*; columnas `estilo`,
`talla`, SKU, Ubicación, Disponible; agrupar por `estilo` y `talla` con suma
de Disponible. Muestra de un vistazo la corrida rota (tallas en cero).

**"Devoluciones del mes"**: fuente *Movimientos*; filtro *Tipo* igual a
`return`; agrupar por SKU con suma de Cantidad.

---

## 7. Tema Pasarela

![Apariencia Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/apariencia.png?raw=true)

*Viene en el escenario.* Ciruela y coral sobre marfil, letra geométrica y
esquinas muy redondeadas:

```json
{ "preset": "pasarela", "brandName": "Paso Firme", "primary": "#6d2851", "accent": "#d9485f",
  "background": "#faf6f3", "surface": "#ffffff", "text": "#24141d", "nav": "#3f1430",
  "font": "geometrica", "radius": 14, "density": "comfortable", "fontScale": 1 }
```

El empaque pieza por pieza se hace en tableta, en la mesa de empaque:

![Empaque en Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/tableta/empaque.png?raw=true)

**Pantalla RF de surtido solo con escaneo (lo agregas tú)**: en
**Personalizar → Pantallas RF**, para el almacén `MOD`:

```json
[ { "flow": "pick", "title": "Surtir pieza", "requireScan": true,
    "steps": [ { "field": "locationCode" }, { "field": "sku" } ] } ]
```

---

## 8. Lo que el sistema detiene en el día de ejemplo

| Excepción | Qué hace el sistema | Configuración que lo causa |
|---|---|---|
| El surtidor llega al hueco de la talla 27 y está vacío | `pick.location_empty`: pide conteo del hueco y reasigna de la reserva | conteo por evento; asignación desde almacenaje |
| Se escanea una talla 30 que no es del pedido | Rechaza la pieza al empacar | empaque pieza por pieza |
| Cliente devuelve por talla | RMA, inspección y regreso a su hueco | ajustes de devoluciones |

## 9. Lo que todavía no cubre (con honestidad)

- El estilo como entidad padre: dar de alta la corrida de tallas de un golpe
  y ver existencias por estilo sin reporte armado.
- Prendas colgadas (ubicación de colgado y conversión colgado/doblado).
- Liquidación por temporada en un solo paso (marcar y mover todo lo de una
  temporada).
- Las reglas propias no leen todavía los campos personalizados del pedido
  (`canal`, `regalo`): sirven para captura y reportes.
