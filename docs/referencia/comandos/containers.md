# Contenedores: LPN, cajas y tarimas

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/containers.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 11 · Consultas: 4

## Comandos

### `item.handling_set`

Manejo físico de un artículo: frágil (va arriba, nunca abajo de algo pesado) y "envía en su propia caja" (no se mezcla con nada). La estiba, la orientación y el TI×HI van en las unidades de empaque (item.uom_set).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `item.handling_set` | no | no | sí, paso 42: Manejo físico de artículos | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `fragile` | sí/no | no |
| `shipAlone` | sí/no | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/item.handling_set
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001"
  }
}
```

### `lpn.build`

Arma una tarima (o caja) con inventario suelto de una ubicación: crea el LPN o usa uno vacío, mete la cantidad y revisa el patrón TI×HI del artículo, la altura y el peso contra los límites. La cantidad va en la unidad escaneada (si escaneas la caja, son cajas).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.build` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | sí |  |
| `sku` | texto (1 a 64 caracteres) | sí |  |
| `qty` | número (> 0) | sí |  |
| `lotCode` | texto (1 a 64 caracteres) | no |  |
| `ownerCode` | texto (1 a 64 caracteres) | no |  |
| `lpnCode` | texto (1 a 64 caracteres) | no |  |
| `typeCode` | texto (1 a 64 caracteres) | no |  |
| `kind` | uno de: `pallet`, `box`, `tote`, `cage`, `container` | no | `"pallet"` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.build
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1",
    "sku": "SKU-001",
    "qty": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): En … hay … piezas sueltas libres de …${i.lotCode ?

### `lpn.close`

Cierra (emplaya) un LPN: ya no se le mete ni se le saca nada, pero se mueve completo. En tarimas valida la altura (medida o calculada por camas) y el peso (de báscula o calculado) contra el tipo de tarima y los límites del almacén, el patrón TI×HI y la estiba; en cajas, el peso y el volumen. Según pallet.limit_check, bloquea o solo avisa.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.close` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `weightKg` | número (> 0) | no |
| `heightCm` | número (> 0) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.close
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El LPN … ya está cerrado.
- `invalid` (422): El LPN … está vacío: no hay nada que cerrar.

### `lpn.create`

Da de alta un LPN vacío (tarima, caja, tote, jaula o contenedor) en una ubicación, con la etiqueta escaneada o una nueva (SSCC si el almacén lo usa). Opcionalmente lo mete en otro LPN (una caja en su tarima).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.create` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `locationCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | no |
| `typeCode` | texto (1 a 64 caracteres) | no |
| `kind` | uno de: `pallet`, `box`, `tote`, `cage`, `container` | no |
| `parentLpnCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.create
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "locationCode": "A-01-01-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): El tipo … es …, no ….

### `lpn.dismantle`

Desarma un LPN: lo que trae adentro (cajas o sub-LPN) queda suelto como LPN independiente, su inventario propio queda suelto en la misma ubicación y la etiqueta se anula. No se desarma con parte reservada a un pedido.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.dismantle` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.dismantle
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): … va dentro de …, que está cerrada: reábrela primero.

### `lpn.empty`

Vacía un LPN: su inventario queda suelto (en la misma ubicación o en otra) y el contenedor queda vacío para reusarse (un tote o una jaula) o se anula su etiqueta. Si trae otros LPN adentro, desármalo primero.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.empty` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `lpnCode` | texto (1 a 64 caracteres) | sí |  |
| `toLocationCode` | texto (1 a 64 caracteres) | no |  |
| `retire` | sí/no | no | `false` |
| `reason` | texto (3 a 300 caracteres) | sí |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.empty
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El LPN … está cerrado: reábrelo para vaciarlo.
- `conflict` (409): … trae … LPN adentro (…): desármalo primero.
- `invalid` (422): El LPN … ya está vacío.

### `lpn.move`

Mueve un LPN completo con todo lo que trae adentro: un escaneo mueve el árbol y queda un movimiento de inventario por cada saldo, para que el libro cuadre. No se mueve si tiene parte reservada a un pedido. Si va dentro de otro, se mueve el de afuera (o se indica sacarlo).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.move` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `lpnCode` | texto (1 a 64 caracteres) | sí |  |
| `toLocationCode` | texto (1 a 64 caracteres) | sí |  |
| `unnest` | sí/no | no | `false` |
| `reason` | texto (3 a 300 caracteres) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.move
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "toLocationCode": "B-02-03-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): … va dentro de …: mueve … completa o saca … primero.
- `conflict` (409): … va dentro de …, que está cerrada: reábrela para sacarlo.
- `invalid` (422): … ya está en ….

### `lpn.nest`

Mete un LPN dentro de otro (una caja en su tarima, una tarima en un contenedor). Revisa círculos, tamaños, ubicación, estado y mezclas.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.nest` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `parentLpnCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.nest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "parentLpnCode": "LPN000001"
  }
}
```

### `lpn.print`

Imprime la etiqueta de un LPN (código de barras; GS1-128 con el SSCC si aplica) en una impresora registrada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.print` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `printerCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.print
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "printerCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la impresora "…".
- `invalid` (422): La etiqueta no es válida: …

### `lpn.reopen`

Reabre un LPN cerrado para corregir su contenido. Un LPN embarcado o anulado no se reabre.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.reopen` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.reopen
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El LPN … no está cerrado.

### `lpn.unnest`

Saca un LPN del que lo contiene (la caja se baja de la tarima). Queda suelto en la misma ubicación. El de afuera no puede estar cerrado.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `lpn.unnest` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |
| `reason` | texto (3 a 300 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/lpn.unnest
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no está dentro de otro LPN.
- `conflict` (409): … va dentro de …, que está cerrada: reábrela para sacarlo.

## Consultas (solo lectura)

### `view.lpn`

Árbol de un LPN: de qué LPN forma parte, qué trae adentro (cada nivel con su detalle por artículo, lote, caducidad, serie, dueño y cantidad), cuánto mide y pesa, y su historia (estructura y movimientos de inventario).

Solo lectura. Permiso: `view.lpn`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.lpn
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpn_label`

Etiqueta de un LPN en ZPL y su vista previa (SVG) para imprimir desde el navegador.

Solo lectura. Permiso: `view.lpn_label`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |
| `lpnCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.lpn_label
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS",
    "lpnCode": "LPN000001"
  }
}
```

### `view.lpns`

Lista de LPN de un almacén: por ubicación, estado, tipo o parte del código, con cuántas piezas y LPN trae cada uno.

Solo lectura. Permiso: `view.lpns`.

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `warehouseCode` | texto (1 a 64 caracteres) | sí |  |
| `locationCode` | texto (1 a 64 caracteres) | no |  |
| `status` | uno de: `active`, `closed`, `shipped`, `void` | no |  |
| `kind` | uno de: `pallet`, `box`, `tote`, `cage`, `container` | no |  |
| `q` | texto (hasta 64 caracteres) | no |  |
| `topOnly` | sí/no | no | `true` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.lpns
Content-Type: application/json

{
  "input": {
    "warehouseCode": "CEDIS"
  }
}
```

### `view.pallet_pattern`

Patrón de tarima de un artículo sobre un tipo de tarima: cajas por cama (TI), camas (HI), piezas por tarima completa, altura y peso, recortado por la altura y el peso máximos y por lo que aguanta la caja encima.

Solo lectura. Permiso: `view.pallet_pattern`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `sku` | texto (1 a 64 caracteres) | sí |
| `ownerCode` | texto (1 a 64 caracteres) | no |
| `palletTypeCode` | texto (1 a 64 caracteres) | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.pallet_pattern
Content-Type: application/json

{
  "input": {
    "sku": "SKU-001",
    "palletTypeCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): … no es un tipo de tarima.
- `conflict` (409): La impresora …:… no respondió.
- `conflict` (409): No pude conectar con la impresora …:….
