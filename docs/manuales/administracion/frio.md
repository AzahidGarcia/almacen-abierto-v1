# Manual de administración: cadena fría (refrigerados y congelados)

## En una pantalla

- **Qué es:** variante de nicho del manual de administración para un frigorífico de alimentos: qué se configura, con qué valores y por qué (dos cámaras, familias, ajustes por familia, calidad, reglas propias, campos y tema).
- **Ve directo a:** [0. Cargar el ejemplo](#0-cargar-el-ejemplo) · [3. Ajustes por familia](#3-ajustes-por-familia) · [5. Reglas propias de cadena fría](#5-reglas-propias-de-cadena-fría) · [9. Lo que todavía no cubre](#9-lo-que-todavía-no-cubre-con-honestidad)

Variante de nicho del [manual estándar](estandar.md). Dice **qué se configura
en un frigorífico de alimentos, con qué valores y por qué**; los pasos
generales de cada pantalla están en el estándar.

Almacén de ejemplo: **frigorífico de la marca ficticia "Cumbre Fría"** (código
`CFR`, tema **Glaciar**), que surte a una tienda y a una cocina industrial.
Productos reales: leche Lala de 1 L, yoghurt Yoplait de 1 kg, queso Oaxaca
Lala de 400 g, vegetales congelados La Huerta de 500 g, nuggets y pechuga de
pollo Bachoco (fuentes en `docs/procesos/nichos.md` §4.3).

![Inventario de Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true)

---

## 0. Cargar el ejemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Organización y usuario<br/>del nicho"]
  B --> C["Almacén CFR: cámaras, familias,<br/>artículos y ajustes por familia"]
  C --> D["Un día con temperatura fuera de rango,<br/>congelado tibio y merma"]
  D --> E(["Capturas y manual; lo marcado<br/>como tuyo lo agregas después"])
```

```bash
pnpm seed:nicho frio                # organización NICHO-FRIO, usuario admin_frio
pnpm seed:nicho frio -- --completo
```

Cada bloque dice si **viene en el escenario** o si **lo agregas tú**. Las
capturas salen del escenario.

**Qué cambia frente a un almacén estándar**

| Tema | Estándar | Cadena fría |
|---|---|---|
| Ubicaciones | Mezcla permitida | **Un artículo y un lote por tarima**, para que FEFO sea exacto |
| Temperatura | Ambiente | Dos cámaras: **0 a 4 °C** y **-18 °C o menos**; un congelado nunca va a refrigeración ni al revés |
| Recepción | Sin temperatura | **Temperatura por línea**: refrigerado tibio se rechaza; congelado tibio entra **retenido** y calidad dictamina |
| Rotación | FIFO | **FEFO** con vida mínima distinta por familia (lácteos 5 días, cárnicos 3, congelados 30) |
| Unidad | Pieza | El pollo fresco **por kilo**, con decimales |
| Merma | Ocasional | Diaria, por caducidad, con motivo |

Base normativa (resumen de `docs/procesos/nichos.md` §3.2): NOM-251-SSA1-2009,
refrigeración a 7 °C como máximo (5.5.2), congelación que mantenga el
producto congelado (5.5.3), termómetro o registrador visible (5.2.5), registro
de temperaturas (6.6.1), criterio de rechazo al recibir: refrigerados arriba de
4 °C y congelados con señales de descongelamiento (5.6.7 y tabla 1), y
separar producto procesado de no procesado (5.5.5).

---

## 1. Layout: dos cámaras

![Ubicaciones de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

*Viene en el escenario.*

| Zona | kind | Ubicaciones | Atributos |
|---|---|---|---|
| `REF` Cámara de refrigeración 0 a 4 °C | cold | pasillos `F1`, `F2`, 2 niveles × 2 posiciones | `pallet_single`, `refrigerated`, `allowMixedItems: false`, `allowMixedLots: false` |
| `CON` Cámara de congelación -18 °C | cold | pasillo `C1`, 2 niveles × 2 posiciones | `pallet_single`, `frozen`, sin mezclas |
| `CON` | | `C-CUA` cuarentena congelada; `C-MERMA` merma congelada | `frozen` |

```json
{ "warehouseCode": "CFR", "zoneCode": "REF", "role": "storage", "aisles": ["F1", "F2"],
  "racks": 8, "levels": 2, "positions": 2, "kind": "pallet_single",
  "temperatureClass": "refrigerated", "allowMixedItems": false, "allowMixedLots": false }
```

La cuarentena y la merma también son congeladas: un congelado retenido sigue
siendo un congelado mientras calidad decide.

Con `location.enforce_temperature_class` encendido (valor por defecto), el
escenario muestra el error típico: el montacarguista quiere dejar los
vegetales congelados en `F2-01-01-01` "porque estaba más cerca del andén" y el
sistema lo rechaza ("FRI-LAHUERTA-COMB-500 es congelado y la ubicación
F2-01-01-01 es refrigerado").

---

## 2. Familias, grupos y artículos

![Reglas de almacenaje de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas.png?raw=true)

### 2.1 Clases (vienen en el escenario)

| Clase | Padre | Artículos |
|---|---|---|
| `CFR-REFRIG` Refrigerados | — | — |
| `CFR-LACTEO` Lácteos | `CFR-REFRIG` | Leche Lala, Yoplait, queso Oaxaca |
| `CFR-CARNE` Cárnicos frescos | `CFR-REFRIG` | Pechuga y filete Bachoco por kilo |
| `CFR-CONG` Congelados | — | Vegetales La Huerta, nuggets Bachoco, pechuga congelada |

### 2.2 Artículo por kilo

La pechuga fresca se guarda y se cuenta en kilos (unidad base `KG`), y se
surte con decimales (un pedido de 10.5 kg):

```json
{ "sku": "FRI-BACHOCO-PECHUGA-KG", "description": "Bachoco Pechuga de pollo fresca (Por kilo)",
  "itemClassCode": "CFR-CARNE", "baseUom": "KG", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

Si prefieres manejarla por pieza con peso real, usa `catchWeight: true` con su
peso nominal y la tolerancia `item.catch_weight_tolerance_pct` (estándar §3.6).

### 2.3 Crudo siempre abajo de lo listo para comer (lo agregas tú)

En la cámara de refrigeración conviven pollo crudo y lácteos listos para
consumir. El Food Code de la FDA pide separar lo crudo de origen animal de lo
listo para comer, con lo crudo abajo para que no gotee encima.

1. **Grupos → Nuevo grupo**:
   ```json
   { "code": "CFR-G-CRUDO", "name": "Crudo de origen animal", "category": "food_safety" }
   { "code": "CFR-G-LISTO", "name": "Listo para comer", "category": "food_safety" }
   ```
2. **Asignar**: `CFR-G-CRUDO` a la clase `CFR-CARNE`; `CFR-G-LISTO` a la clase
   `CFR-LACTEO`.
3. **Compatibilidad → Fijar una regla**, solo para la zona `REF`:
   ```json
   { "groupA": "CFR-G-CRUDO", "groupB": "CFR-G-LISTO", "separation": "below",
     "warehouseCode": "CFR", "zoneCode": "REF", "note": "Crudo abajo de listo para comer (Food Code); NOM-251 5.5.5" }
   ```
4. Al guardar, la pantalla avisa si hoy hay pollo arriba de algún lácteo; la
   sección **Inventario fuera de regla** lo lista para moverlo.

Resultado: acomodar pechuga en el nivel 2 de una columna que tiene yoghurt en
el nivel 1 se rechaza; en el nivel 1 pasa.

---

## 3. Ajustes por familia

![Ajustes de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true)

La clave de este nicho es que **cada familia decide su rango, su acción y su
vida mínima**. En **Ajustes**, escribe `FRI-BACHOCO-NUGGETS-500` y luego
`FRI-LALA-ENTERA-1L`: la columna **origen** cambia entre `CFR-CONG` y
`CFR-LACTEO`.

| Ajuste | Nivel | Valor | Por qué | Origen |
|---|---|---|---|---|
| `outbound.allocation_strategy` | almacén `CFR` | `"FEFO"` | Sale primero lo que caduca primero | escenario |
| `inbound.putaway_strategy` | almacén `CFR` | `["empty_location"]` | Un lote por tarima: siempre a posición vacía | escenario |
| `inbound.putaway_zone_codes` | clase `CFR-REFRIG` | `["REF"]` | Lo refrigerado a su cámara (lo heredan Lácteos y Cárnicos) | escenario |
| `inbound.putaway_zone_codes` | clase `CFR-CONG` | `["CON"]` | Lo congelado a la suya | escenario |
| `inbound.temperature_range_c` | clase `CFR-REFRIG` | `{"min":0,"max":4}` | Criterio de rechazo de la NOM-251 | escenario |
| `inbound.temperature_out_of_range_action` | clase `CFR-REFRIG` | `"reject"` | Lácteo o pollo tibio no entra | escenario |
| `inbound.temperature_range_c` | clase `CFR-CONG` | `{"min":-30,"max":-15}` | Congelado | escenario |
| `inbound.temperature_out_of_range_action` | clase `CFR-CONG` | `"quarantine"` | Congelado tibio entra **retenido**; calidad revisa cristales de hielo | escenario |
| `outbound.min_remaining_shelf_life_days` | clase `CFR-LACTEO` | `5` | Vida mínima al cliente | escenario |
| `outbound.min_remaining_shelf_life_days` | clase `CFR-CARNE` | `3` | | escenario |
| `outbound.min_remaining_shelf_life_days` | clase `CFR-CONG` | `30` | | escenario |
| `ui.theme` | almacén `CFR` | tema Glaciar | Sección 7 | escenario |
| `inbound.require_temperature` | clases `CFR-REFRIG` y `CFR-CONG` | `true` | Que no se reciba sin medir | agregas tú |
| `lpn.allow_mixed_lots` | almacén `CFR` | `false` | Tarima de un lote | agregas tú |
| `outbound.over_pick_tolerance_pct` | clase `CFR-CARNE` | `3` | Por kilo nunca da exacto: hasta 3% de más se acepta | agregas tú |
| `inventory.require_reason_catalog` | almacén `CFR` | `true` | Toda merma con un motivo del catálogo | agregas tú |

Para el último, da de alta el motivo de merma por caducidad antes de
encenderlo:

```json
{ "code": "CADUCIDAD", "category": "shrinkage", "direction": "out", "requiresApproval": false, "warehouseCode": "CFR" }
```

---

## 4. Calidad y aprobaciones

```mermaid
flowchart TD
  A(["Congelado tibio"]) --> B["quarantine en CFR-CONG:<br/>entra retenido a C-CUA"]
  B --> C["receipt.inspection_decide<br/>por alguien que no recibió"]
  C --> D{"Dictamen"}
  D -->|rechazado| E(["Dañado: destrucción<br/>con aprobación"])
  D -->|aprobado| F(["Acomodo a la cámara"])
  G(["Lote sin vida suficiente"]) --> H["No se asigna"]
  H --> I["inventory.adjust shrinkage, CADUCIDAD"]
  I -->|pasa el umbral| J(["Aprobación"])
  K(["Falla de una cámara"]) --> L(["inventory.hold_place por ubicación"])
```

![Aprobaciones de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/aprobaciones.png?raw=true)

En el escenario el responsable de calidad usa el rol Supervisión. Lo que hace
y dónde se configura:

| Momento | Comando | Configuración |
|---|---|---|
| Nuggets llegan a -12 °C | Entran retenidos a `C-CUA` con una inspección pendiente | `temperature_out_of_range_action = quarantine` en `CFR-CONG` |
| Calidad ve cristales de hielo | `receipt.inspection_decide` rechazado, disposición dañado | cuatro ojos: no lo decide quien recibió |
| Leche que vence en 3 días (pide 5) | No se asigna; sale como merma `inventory.adjust` categoría `shrinkage`, motivo `CADUCIDAD` | vida mínima de `CFR-LACTEO`; umbral de aprobación de ajustes |
| Falla de una cámara | Retener lo de cada ubicación con `inventory.hold_place` | (falta retener toda una zona de un golpe; ver sección 9) |

Si quieres un rol propio, copia **Supervisión** como "Calidad" y deja
`receipt.inspection_decide`, `inventory.hold_place`, `inventory.hold_release`,
`lot.hold`, `lot.release`, `disposal.create` y las consultas.

---

## 5. Reglas propias de cadena fría

Cada regla sigue el ciclo del estándar: [borrador, simular, en prueba y activar](estandar.md#93-crear-una-regla-paso-a-paso). Dónde actúa cada una:

```mermaid
flowchart LR
  A["Recibir"] --> B["Tareas"] --> C["Asignación"]
  R1["5.1 Temperatura obligatoria"] -.-> A
  R2["5.2 Aviso en el límite"] -.-> A
  R3["5.3 Acomodo de frío primero"] -.-> B
  R4["5.4 Cocina industrial: 7 días"] -.-> C
```

![Reglas propias de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas-propias.png?raw=true)

*Las agregas tú.* El ciclo es el del estándar (sección 9): borrador →
simular → en prueba → activar.

### 5.1 Temperatura obligatoria al recibir

```mermaid
flowchart LR
  A(["Recibir refrigerado o congelado"]) --> B{"¿Trae temperatura?"}
  B -->|sí| C(["Sigue a la revisión de rango"])
  B -->|no| D{"Estado de la regla"}
  D -->|en prueba| E(["Solo avisa: habría pedido el dato"])
  D -->|activa| F["La pistola pide la temperatura"]
  F --> C
```

Plantilla **Temperatura obligatoria para refrigerados** (refrigerados y
congelados), código `CFR-TEMP`, aplica al almacén `CFR`:

```json
{ "template": "temperatura_al_recibir", "code": "CFR-TEMP", "scope": { "kind": "warehouse", "code": "CFR" } }
```

Hace lo mismo que `inbound.require_temperature`, pero como regla: sirve para
probar unos días (en prueba solo avisa) antes de volverlo obligatorio.

### 5.2 Aviso cuando la temperatura está en el límite

```mermaid
flowchart LR
  A(["Recibir refrigerado"]) --> B{"¿3.5 °C o más?"}
  B -->|no| C(["Sin aviso"])
  B -->|sí| D(["Se recibe con aviso:<br/>revisa el registrador"])
```

Un lácteo a 3.8 °C entra (el rango es 0 a 4), pero conviene revisar el
registrador del camión. Regla nueva:

1. **Nueva regla**, código `CFR-LIMITE`, **Cuándo se revisa**: *Al recibir*.
2. **Si…** (todas): `item.classes` contiene `CFR-REFRIG`; `input.temperatureC`
   mayor o igual que `3.5`.
3. **Entonces…**: *Solo advertir*.
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "CFR-REFRIG" },
                        { "field": "input.temperatureC", "op": "gte", "value": 3.5 } ] },
     "then": [ { "action": "warn", "message": "{item.sku} llegó en el límite de temperatura: revisa el registrador del camión." } ] }
   ```
4. **Simular** con **recepciones** recientes: dice cuántas líneas habrían
   avisado. Como solo advierte, la activación no pide aprobación.

### 5.3 El acomodo de frío va primero

```mermaid
flowchart LR
  A(["Se crea una tarea"]) --> B{"¿Acomodo de refrigerado<br/>o congelado?"}
  B -->|sí| C(["Prioridad 1"])
  B -->|no| D(["Su prioridad normal"])
```

En el andén el producto se calienta: las tareas de acomodo de frío toman la
prioridad más alta.

```json
{ "code": "CFR-ACOMODO-1", "name": "Acomodo de frío primero", "hook": "task.assign", "priority": 10,
  "scope": { "kind": "warehouse", "code": "CFR" },
  "definition": {
    "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "putaway" },
                       { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] } ] },
    "then": [ { "action": "set_priority", "value": 1 } ] } }
```

Simula con **tareas abiertas**: muestra qué tareas subirían de prioridad.

### 5.4 La cocina industrial pide 7 días de vida

```mermaid
flowchart LR
  A(["Asignar pedido de la cocina"]) --> B["Vida mínima: la más exigente<br/>entre familia y cliente"]
  B -->|lácteos| C(["7 días: gana el cliente"])
  B -->|congelados| D(["30 días: gana la familia"])
```

```json
{ "template": "cliente_fefo_dias", "code": "CFR-COCINA-7", "params": { "customerCode": "CFR-COCINAINDUSTRIALSUR", "minDays": 7 },
  "scope": { "kind": "warehouse", "code": "CFR" } }
```

Gana la vida mínima más exigente: para los lácteos de ese cliente aplican 7
días (más que los 5 de la familia); para los congelados siguen 30.

---

## 6. Campos y reportes

![Campos de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/campos.png?raw=true)

*Los agregas tú.*

| Entidad | Código | Tipo | Para qué |
|---|---|---|---|
| Recepción | `registrador_en_rango` | sí/no, obligatorio | El registrador del camión no marcó excursiones |
| Recepción | `placas` | texto | Placas de la caja refrigerada |
| Recepción | `temp_caja_c` | número, -30 a 30 | Temperatura de la caja del camión al abrir |
| Artículo | `vida_util_dias` | número | Vida útil de fábrica, para calcular el % de vida |

```json
{ "entity": "receipt", "code": "registrador_en_rango", "label": "Registrador del camión en rango", "dataType": "boolean", "required": true }
```

![Reportes de CFR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reportes.png?raw=true)

**"Temperaturas por recepción"**: fuente *Recepciones*; columnas Recibo,
Proveedor, SKU, Lote, Temperatura °C, Recibido y el campo
`registrador_en_rango`; orden por fecha. Es el registro que pide la NOM-251
(6.6.1).

**"Merma por caducidad"**: fuente *Movimientos*; filtro *Motivo* igual a
`CADUCIDAD`; agrupar por SKU con suma de Cantidad; por mes.

---

## 7. Tema Glaciar

![Apariencia Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/apariencia.png?raw=true)

*Viene en el escenario.* Azul hielo con cian, letra geométrica y esquinas
redondeadas:

```json
{ "preset": "glaciar", "brandName": "Cumbre Fría", "primary": "#155e8a", "accent": "#0e7490",
  "background": "#eef5fa", "surface": "#ffffff", "text": "#0c1d2b", "nav": "#0b2a40",
  "font": "geometrica", "radius": 12, "density": "comfortable", "fontScale": 1 }
```

En la cámara se trabaja con guantes: deja la densidad **cómoda** y sube el
tamaño de letra a 1.15× si las terminales son chicas. Así se ve la recepción
con temperatura en la terminal:

![Recibir en Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true)

---

## 8. Lo que el sistema detiene en el día de ejemplo

| Excepción | Qué hace el sistema | Configuración que lo causa |
|---|---|---|
| Yoghurt a 9 °C | Rechaza la línea; `receipt.refuse` motivo `temperature` | rango y acción de `CFR-REFRIG` |
| Nuggets a -12 °C | Entran retenidos; calidad los dictamina como dañados | acción `quarantine` de `CFR-CONG` |
| Congelado a la cámara de refrigeración | Rechaza el acomodo | temperatura de ubicación y artículo |
| Leche con 3 días de vida (pide 5) | No se surte; sale como merma con motivo | vida mínima de `CFR-LACTEO` |

## 9. Lo que todavía no cubre (con honestidad)

- Registro continuo de temperatura de las cámaras (sensores) y alerta.
- Tiempo máximo fuera de frío entre andén y cámara.
- Leer el peso del código GS1-128 de la caja (lote y caducidad ya se leen).
- Retener todo lo de una cámara de un golpe si falla el equipo: hoy es por
  ubicación (`inventory.hold_place`).
- El campo `vida_util_dias` de este manual es informativo: ninguna regla lo
  usa todavía. Para exigir un porcentaje de vida a un cliente usa
  `customer.rotation_set` con `minShelfLifePct`.
