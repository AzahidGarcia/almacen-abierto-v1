# Empaque y embarque

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/packing.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 9 · Consultas: 3

## Comandos

### `carton.type_set`

Registra o actualiza un tipo de contenedor del catálogo (caja, tote, jaula, tarima o contenedor): medidas interiores (en tarimas: largo y ancho de la cubierta y alto de la tarima vacía), peso máximo, peso vacío, altura máxima cargada y de dónde salen las medidas.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `carton.type_set` | no | no | sí, paso 15: Tipos de caja y tarima | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (1 a 64 caracteres) | sí |  |
| `name` | texto (1 a 80 caracteres) | sí |  |
| `kind` | uno de: `box`, `pallet`, `tote`, `cage`, `container` | no | `"box"` |
| `lengthCm` | número (> 0) | sí |  |
| `widthCm` | número (> 0) | sí |  |
| `heightCm` | número (> 0) | sí |  |
| `maxWeightKg` | número (> 0) | sí |  |
| `tareKg` | número (≥ 0) | no | `0` |
| `maxLoadHeightCm` | número (> 0) | no |  |
| `overhangCm` | número (≥ 0) | no | `0` |
| `nestRank` | entero (≥ 1, ≤ 9) | no |  |
| `standard` | texto (hasta 600 caracteres) | no |  |
| `archive` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/carton.type_set
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "name": "Nombre de ejemplo",
    "lengthCm": 1,
    "widthCm": 1,
    "heightCm": 1,
    "maxWeightKg": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): La altura máxima cargada (… cm) debe ser mayor que la tarima vacía (… cm).

### `pack.finish`

Termina el empaque de un pedido verificando a ciegas: todo lo surtido debe estar escaneado en cajas cerradas. Si algo falta o sobra, dice qué.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.finish` | no | no | no | core → plugin |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.finish
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): El empaque no cuadra con lo surtido. ….

### `pack.move`

Reempaque: pasa piezas de una caja a otra del mismo pedido (ambas abiertas).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.move` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `fromContainerId` | texto (formato uuid) | sí |
| `toContainerId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.move
Content-Type: application/json

{
  "input": {
    "fromContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "toContainerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Solo se reempaca entre cajas del mismo pedido.
- `conflict` (409): La caja … no está abierta.

### `pack.nest`

Pone una caja sobre una tarima abierta (o la deja suelta si no se indica tarima). Revisa qué se puede juntar en la tarima (pedido, cliente y parada), en qué cama va, que lo de abajo aguante la estiba y que lo pesado vaya abajo.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.nest` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `containerId` | texto (formato uuid) | sí |  |
| `palletCode` | texto (1 a 64 caracteres) o vacío (null) | no | `null` |
| `layer` | entero (> 0) | no |  |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.nest
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): Una tarima no va encima de otra.
- `conflict` (409): La caja … está ….
- `conflict` (409): La caja … va en la tarima …, que está cerrada: reábrela para quitarla.

### `pack.remove`

Saca piezas de una caja abierta (desempaque parcial). La línea anterior queda anulada en el historial.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.remove` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `containerId` | texto (formato uuid) | sí |
| `sku` | texto (1 a 64 caracteres) | sí |
| `qty` | número (> 0) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.remove
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "sku": "SKU-001",
    "qty": 1,
    "reason": "Nota de ejemplo"
  }
}
```

### `pack.reopen`

Reabre una caja o tarima cerrada (por ejemplo para corregir su contenido). Una caja embarcada no se reabre.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.reopen` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `containerId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.reopen
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La caja … está …: solo se reabre una caja cerrada.

### `pack.suggest`

Sugiere en qué cajas del catálogo empacar lo surtido de un pedido: por volumen, medidas y peso, sin mezclar temperaturas ni clases de riesgo incompatibles, con lo que va solo en su propia caja y el orden de acomodo (pesado abajo, frágil arriba). No cambia nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.suggest` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.suggest
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `invalid` (422): No hay nada surtido pendiente de empacar en este pedido.
- `invalid` (422): No hay tipos de caja en el catálogo: regístralos primero.

### `pack.unpack`

Desempaca una caja completa (abierta o cerrada): su contenido vuelve a quedar surtido sin empacar y la caja se cancela.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pack.unpack` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `containerId` | texto (formato uuid) | sí |
| `reason` | texto (3 a 200 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pack.unpack
Content-Type: application/json

{
  "input": {
    "containerId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427",
    "reason": "Nota de ejemplo"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `conflict` (409): La caja … está ….

### `pallet.rule_set`

Límites de tarima que pide un cliente o un transportista: tipo de tarima, altura y peso máximos (con todo y tarima) y si acepta tarimas mixtas. Se revisan al cerrar la tarima, junto con los del tipo de tarima y del almacén; gana el más estricto.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `pallet.rule_set` | no | no | sí, paso 18: Reglas de tarima por cliente o transportista | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `partnerKind` | uno de: `customer`, `carrier` | sí |  |
| `partnerCode` | texto (1 a 64 caracteres) | sí |  |
| `palletTypeCode` | texto (1 a 64 caracteres) | no |  |
| `maxHeightCm` | número (> 0) | no |  |
| `maxWeightKg` | número (> 0) | no |  |
| `allowMixedItems` | sí/no | no | `true` |
| `note` | texto (hasta 300 caracteres) | no |  |
| `archive` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/pallet.rule_set
Content-Type: application/json

{
  "input": {
    "partnerKind": "customer",
    "partnerCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el … "…".
- `invalid` (422): … no es un tipo de tarima.

## Consultas (solo lectura)

### `view.carton_types`

Catálogo de tipos de contenedor: cajas, totes, jaulas, tarimas y contenedores, con medidas, pesos y de dónde salen.

Solo lectura. Permiso: `view.carton_types`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.carton_types
Content-Type: application/json

{
  "input": {}
}
```

### `view.packing_list`

Lista de empaque de un pedido (para imprimir): cajas, tarimas y su contenido con lotes y series.

Solo lectura. Permiso: `view.packing_list`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderId` | texto (formato uuid) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.packing_list
Content-Type: application/json

{
  "input": {
    "orderId": "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
  }
}
```

### `view.pallet_plan`

Propuesta de armado de tarimas de salida para uno o varios pedidos (una parada): tarimas completas por artículo con su TI×HI y tarimas mixtas con lo pesado abajo y lo frágil arriba, contra los límites del tipo de tarima, del almacén y del cliente.

Solo lectura. Permiso: `view.pallet_plan`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `orderIds` | lista de texto (formato uuid) (mínimo 1, máximo 200) | sí |
| `palletTypeCode` | texto (1 a 64 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.pallet_plan
Content-Type: application/json

{
  "input": {
    "orderIds": [
      "1b4e28ba-2fa1-41d2-883f-0016d3cca427"
    ],
    "palletTypeCode": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré alguno de los pedidos.
- `invalid` (422): Los pedidos son de almacenes distintos.
- `invalid` (422): … no es un tipo de tarima.
