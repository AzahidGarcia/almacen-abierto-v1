# Manual de administración: refacciones automotrices

Variante de nicho del [manual estándar](estandar.md). Dice **qué se configura
en una distribuidora de refacciones, con qué valores y por qué**; los pasos
generales de cada pantalla están en el estándar.

Almacén de ejemplo: **distribuidora de la marca ficticia "El Pistón"** (código
`REF`, tema **Taller**), que surte a dos talleres y una flotilla. Productos
reales: acumuladores LTH L-24F-710 (16.77 kg, 27.8 × 17.4 × 21.9 cm, clase 8)
y L-47-660, bujías NGK BKR6E-11 e IZFR6B, balatas Nissan originales, filtro
FRAM PH3593A y llanta Michelin Primacy 4 205/55 R16 (fuentes en
`docs/procesos/nichos.md` §4.1).

![Inventario de El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true)

---

## 0. Cargar el ejemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho refacciones"]) --> B["Organización y usuario<br/>del nicho"]
  B --> C["Almacén con baterías, llantas,<br/>partes chicas y cascos"]
  C --> D["Un día con acumulador fuera de zona,<br/>faltante con embarque parcial y cascos"]
  D --> E(["Capturas y manual; lo marcado<br/>como tuyo lo agregas después"])
```

```bash
pnpm seed:nicho refacciones          # organización NICHO-REFACCIONES, usuario admin_refacciones
pnpm seed:nicho refacciones -- --completo
```

Cada bloque dice si **viene en el escenario** o si **lo agregas tú**.

**Qué cambia frente a un almacén estándar**

| Tema | Estándar | Refacciones |
|---|---|---|
| Ubicaciones | Un tipo de rack | Anaquel de **partes chicas** (un SKU por hueco), **rack de llantas** (8 por posición) y **anaquel reforzado para acumuladores** (apto para corrosivos, 300 kg por entrepaño) |
| Peligrosos | — | Acumulador **clase 8** solo en ubicación apta; incompatible con inflamables (3) y aerosoles (2.1) |
| Rotación | FIFO por recepción | Por **fecha de fabricación** (el lote): un acumulador viejo pierde carga y una llanta envejece aunque no se use |
| Faltantes | Detienen | El pedido **sale parcial**; el hueco se cuenta |
| Devoluciones | Del cliente | **Cascos** (acumulador usado) que el taller regresa y se devuelven al fabricante por crédito |

---

## 1. Layout

![Ubicaciones de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

*Viene en el escenario.*

| Zona | Ubicaciones | Atributos |
|---|---|---|
| `CHI` Partes chicas | pasillo `A`, 4 niveles × 4 posiciones, anaquel, uso `pick` | `allowMixedItems: false` |
| `LLA` Rack de llantas | pasillo `L`, 2 niveles × 2 posiciones | `maxUnits: 8`, sin mezclas |
| `BAT` Acumuladores (clase 8) | pasillo `B`, 2 niveles × 2 posiciones, y `CASCOS-01` de piso | `hazmatApproved: true`, `maxWeightKg: 300` |

```json
{ "warehouseCode": "REF", "zoneCode": "BAT", "role": "storage", "aisles": ["B"], "racks": 1,
  "levels": 2, "positions": 2, "kind": "shelf", "hazmatApproved": true, "maxWeightKg": 300 }
```

La capacidad de 8 llantas y los 300 kg por entrepaño son política de la demo:
usa la ficha de tu rack. Con 300 kg caben 17 acumuladores L-24F-710 por
entrepaño por peso; el volumen decide antes.

---

## 2. Artículos, clases y peligrosos

![Reglas de almacenaje de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas.png?raw=true)

**Clases (escenario)**: `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM` y `REF-CASCOS`.

**Acumulador** (clase ONU 8, lote = fecha de fabricación):

```json
{ "sku": "REF-LTH-24F-710", "description": "LTH Acumulador L-24F-710 AGM 12 V 70 Ah (Pieza, grupo BCI 24F)",
  "itemClassCode": "REF-ACUM", "lotControlled": true, "hazardClass": "8",
  "weightKg": 16.77, "lengthCm": 27.8, "widthCm": 17.4, "heightCm": 21.9,
  "attributes": { "grupo_bci": "24F", "cca": 710 } }
```

Una batería AGM "no derramable" puede quedar exenta en transporte si pasa la
prueba correspondiente: confírmalo con la hoja del fabricante. Para el
almacenaje se trata como corrosivo.

**Tabla de segregación (escenario)**, lista para cuando entren aditivos
inflamables y aerosoles:

```json
{ "classA": "8", "classB": "3", "separation": "location", "note": "Corrosivos lejos de inflamables" }
{ "classA": "8", "classB": "2.1", "separation": "location", "note": "Corrosivos lejos de aerosoles inflamables" }
```

Más `location.hazmat_requires_approved_location = true` en el almacén. En el
escenario, acomodar el acumulador en el anaquel de partes chicas se rechaza:
"REF-LTH-24F-710 es material peligroso (clase 8) y la ubicación A-01-01-01 no
está marcada como apta".

**Llantas solo en su rack (lo agregas tú):** grupo `REF-G-LLANTA` (categoría
`size`) asignado a la clase `REF-LLANTAS`, y la zona `LLA` **solo acepta**
`REF-G-LLANTA`, para que nadie use el rack de llantas como bodega.

---

## 3. Ajustes

![Ajustes de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ajustes.png?raw=true)

| Ajuste | Nivel | Valor | Por qué | Origen |
|---|---|---|---|---|
| `outbound.allocation_strategy` | almacén `REF` | `"FIFO"` | Lo más viejo sale primero | escenario |
| `location.hazmat_requires_approved_location` | almacén `REF` | `true` | Clase 8 solo en ubicación apta | escenario |
| `inbound.putaway_zone_codes` | clases `REF-CHICAS`, `REF-LLANTAS`, `REF-ACUM`, `REF-CASCOS` | `["CHI"]`, `["LLA"]`, `["BAT"]`, `["BAT"]` | Cada familia a su zona | escenario |
| `ui.theme` | almacén `REF` | tema Taller | Sección 6 | escenario |
| `outbound.allocation_strategy` | clase `REF-ACUM` | `"LOT"` | El lote es la fecha de fabricación `F` + AAAAMMDD, que ordena bien como texto: sale el más viejo de fábrica aunque haya llegado después | agregas tú |
| `location.heavy_item_kg` | clase `REF-ACUM` | `15` | Con 16.77 kg el acumulador no llega al umbral general de 23 kg; así cuenta como pesado y el acomodo ergonómico lo baja | agregas tú |
| `outbound.allow_substitution` | almacén `REF` | `true` | Con los sustitutos dados de alta (`order.substitute_set`), el surtidor puede tomar el equivalente | agregas tú |
| `outbound.shortage_action` | almacén `REF` | `"ship_partial"` (por defecto) | El taller prefiere recibir lo que hay | revisar |

Ojo con las llantas: el código DOT trae semana y año (`WWYY`, por ejemplo
`0126` = semana 1 de 2026), que **no** ordena bien como texto. Si vas a usar
`LOT` en llantas, captura el lote como año y semana (`2601`); si no, quédate
con FIFO.

**Conteo cíclico ABC (lo agregas tú)**: A cada semana, B cada mes, C cada
trimestre (práctica citada en `docs/procesos/nichos.md` §3.7):

```json
{ "warehouseCode": "REF", "name": "ABC refacciones", "aDays": 7, "bDays": 30, "cDays": 90, "blind": true }
```

---

## 4. Reglas propias

Cada regla sigue el ciclo del estándar: [borrador, simular, en prueba y activar](estandar.md#93-crear-una-regla-paso-a-paso). Dónde actúa cada una:

```mermaid
flowchart LR
  A["Sugerencia de acomodo"] --> B["Movimiento"] --> C["Ajustar"]
  R1["4.1 Pesado abajo"] -.-> A
  R2["4.2 Cascos solo en CASCOS-01"] -.-> B
  R3["4.3 Ajuste de más de 10 piezas"] -.-> C
```

![Reglas propias de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas-propias.png?raw=true)

*Las agregas tú.* Ciclo del estándar (sección 9).

### 4.1 Lo pesado se acomoda abajo

```mermaid
flowchart LR
  A(["Sugerir acomodo"]) --> B{"¿Pesa más de 15 kg?"}
  B -->|no| C(["Sugerencia normal"])
  B -->|sí| D["Prefiere nivel 1 y<br/>excluye niveles 3 y 4"]
  D --> E(["Sugerencia abajo"])
```

Plantilla **Lo pesado se acomoda abajo** con 15 kg, nivel 1 preferido y
niveles 3 y 4 prohibidos (el anaquel de partes chicas tiene 4 niveles):

```json
{ "template": "pesado_niveles_bajos", "code": "REF-PESADO-ABAJO",
  "params": { "weightKg": 15, "lowLevels": ["1"], "highLevels": ["3", "4"] },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

**Simular** con 200 recepciones: por cada una, la ubicación que se sugería y
la que se sugeriría con la regla. Como solo cambia sugerencias, la activación
no pide aprobación.

### 4.2 Los cascos solo en su lugar

```mermaid
flowchart LR
  A(["Mover un casco"]) --> B{"¿Destino de almacenaje o surtido<br/>distinto de CASCOS-01?"}
  B -->|sí| C(["Bloqueado: va a CASCOS-01"])
  B -->|no: CASCOS-01, andén<br/>o embarque| D(["Se hace"])
```

Los acumuladores usados (cascos) se juntan en `CASCOS-01` para devolverlos al
fabricante; mezclados con los nuevos, alguien vende uno usado.

```json
{ "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "REF-CASCOS" },
                     { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                     { "field": "location.code", "op": "neq", "value": "CASCOS-01" } ] },
  "then": [ { "action": "block", "message": "{item.sku} es un casco usado: va a CASCOS-01, no a {location.code}." } ] }
```

Punto *Movimiento hacia una ubicación*. La condición de uso deja pasar el
andén y el embarque, por donde el casco entra y sale.

### 4.3 Ajustes grandes los aprueba un supervisor

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"¿Más de 10 piezas?"}
  B -->|sí| C(["Pendiente de aprobación"])
  B -->|no| D(["Se aplica"])
```

```json
{ "template": "ajuste_mayor_supervisor", "code": "REF-AJUSTE-10", "params": { "units": 10 },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

Diez piezas de bujías es poco; diez acumuladores o llantas es mucho dinero. Si
quieres distinguirlo por valor, usa mejor `inventory.adjust_approval_threshold_value`
con el costo unitario (`inventory.unit_cost`) por clase.

---

## 5. Campos y reportes

![Campos de REF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/campos.png?raw=true)

| Entidad | Código | Tipo | Para qué |
|---|---|---|---|
| Artículo | `numero_parte_fabricante` | texto | El número que trae la caja (410602581R) |
| Artículo | `requiere_casco` | sí/no | El taller debe regresar el acumulador usado |
| Socio (cliente) | `tipo_cliente` | lista: Taller, Flotilla, Mostrador | Reportes por tipo de cliente |

**"Cascos por regresar"**: fuente *Inventario*; filtro *Clase de artículo*
igual a `REF-CASCOS`; columnas Ubicación, SKU, Cantidad.

**"Faltantes al surtir"**: fuente *Líneas de pedido*; filtro *Faltante*
mayor que 0; agrupar por SKU con suma de Faltante. Es la base para revisar el
mínimo de cada hueco.

---

## 6. Tema Taller

![Apariencia Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/apariencia.png?raw=true)

*Viene en el escenario.* Gris acero y amarillo de seguridad, letra condensada
para leer rápido en la terminal y densidad **compacta** (más filas en
pantalla en el mostrador):

```json
{ "preset": "taller", "brandName": "El Pistón", "primary": "#334155", "accent": "#ca8a04",
  "background": "#f1f2f4", "surface": "#ffffff", "text": "#111827", "nav": "#1f2937",
  "font": "condensada", "radius": 4, "density": "compact", "fontScale": 1 }
```

![Surtir en El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true)

---

## 7. Lo que el sistema detiene en el día de ejemplo

| Excepción | Qué hace el sistema | Configuración que lo causa |
|---|---|---|
| Acumulador al anaquel común | Rechaza el acomodo | `hazmat_requires_approved_location` y ubicación sin `hazmatApproved` |
| Balatas que no están en el hueco | `pick.short`: pide conteo y el pedido sale parcial | `outbound.shortage_action` |
| Casco que regresa el taller | Recepción ciega a `CASCOS-01` y devolución al fabricante (`rtv.create`, `rtv.pick`, `rtv.ship`) | zona y clase de cascos |

## 8. Lo que todavía no cubre (con honestidad)

- Supersesión de número de parte (el número viejo se convierte en el nuevo)
  como relación del maestro; hoy solo como sustituto.
- Compatibilidad por vehículo (año, marca, modelo): suele vivir en el sistema
  de ventas.
- Slotting por rotación que mueva solo: `view.slotting` sugiere, no mueve.
- Edad del acumulador en meses como condición de una regla ("no se vende con
  más de 6 meses sin recarga"): las reglas leen la caducidad del lote, no su
  fecha de fabricación.
