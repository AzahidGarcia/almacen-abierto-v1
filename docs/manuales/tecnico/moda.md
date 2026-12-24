# Manual técnico por nicho · Moda y e-commerce

Cómo se adapta almacen-abierto a un centro de e-commerce de ropa y calzado:
qué se configuró sin programar, qué haría falta programar (sobre todo tallas
como variantes de un estilo) y cómo sembrar y probar el escenario. Lee primero
el [manual técnico estándar](estandar.md). El proceso y sus fuentes están en
[docs/procesos/nichos.md, secciones 3.9 y 3.10](../../procesos/nichos.md#39-moda-y-calzado).

La marca **Paso Firme**, los clientes, guías y cantidades son ficticios; los
productos son reales (calzado Flexi y pantalón Levi's 501, con su fuente en
`src/demo/nichos/productos.ts`).

| Pedidos de una o dos piezas | Empaque pieza por pieza |
|---|---|
| ![Pedidos en línea](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | ![Empaque en moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true) |

## 1. Lo que pide el nicho y cómo lo cubre el sistema

| Necesidad | Cómo se cubre | Tipo |
|---|---|---|
| Un SKU por estilo + color + talla | 11 SKU del estilo 415306 café (tallas 25 a 30 con medios números), con `attributes: { estilo, color, talla, temporada }` | datos |
| Un SKU por hueco para no confundir tallas | Zona `PICK` con `allowMixedItems: false` | datos |
| Recorrido corto entre huecos | `pickPath: 'serpentine'` al generar ubicaciones | datos |
| Reserva en cajas master | Zona `RES` (`kind: case`) y `inbound.putaway_zone_codes = ["RES"]` | ajuste |
| Muchos pedidos de una o dos piezas | Ola por pedidos, surtido por escaneo | núcleo |
| Empaque obligatorio, escaneando cada pieza | `outbound.require_packing = true`, `outbound.pack_scan_each = true` | ajuste |
| Caja de envío del catálogo | `carton.type_set` ECO-ZAP (36×24×14 cm, 5 kg) y ECO-MED (40×30×25 cm, 10 kg) | datos |
| Ubicación vacía al surtir | `pick.location_empty`: pide conteo y reasigna de otra ubicación | núcleo |
| Talla equivocada al empacar | `pack.add` rechaza lo que no es del pedido | núcleo |
| Devoluciones altas | RMA (`rma.create`, `rma.receive_*`, `rma.inspect` con `restock`) y `returns.window_days = 30` | núcleo + ajuste |
| Estilo como padre de la matriz (alta de corrida, existencia por estilo) | Parcial con familias; falta comando y consulta (ver 3.1) | por programar |
| Elegir caja según el pedido | Regla en código (ver 3.2) | por programar (ejemplo listo) |
| Prendas colgadas, put-wall | Falta (ver 3.3) | por programar |

## 2. Qué se configuró (sin programar)

Fuente: `apps/server/src/demo/nichos/moda.ts`, solo con comandos.

### 2.1 Zonas y ubicaciones

| Zona | Código | Ubicaciones | Atributos |
|---|---|---|---|
| Surtido pieza por pieza | `PICK` | pasillos P1 y P2, 4 niveles, 3 posiciones | `kind: shelf`, rol `pick`, un SKU por hueco, recorrido en serpentina |
| Reserva (cajas master) | `RES` | pasillo R1, 3 niveles, 2 posiciones | `kind: case`, rol `storage` |

### 2.2 Clases y ajustes

Clases `MOD-CALZADO` y `MOD-ROPA`.

| Ajuste | Nivel | Valor | Efecto |
|---|---|---|---|
| `outbound.require_packing` | almacén MOD | `true` | No se embarca sin caja cerrada |
| `outbound.pack_scan_each` | almacén MOD | `true` | Cada escaneo es una pieza; no se teclean cantidades |
| `inbound.putaway_zone_codes` | almacén MOD | `["RES"]` | Lo recibido va a reserva |
| `returns.window_days` | almacén MOD | 30 | Fuera de plazo, la RMA pide aprobación |
| `ui.theme` | almacén MOD | preset `pasarela` | Ciruela Paso Firme |

El inventario de arranque (cada SKU en su hueco) se carga como lo haría una
migración real: `inventory.load` desde un CSV, con ensayo y aprobación.

### 2.3 Estilo con lo que ya existe

Sin programar se puede agrupar por estilo usando la jerarquía de familias
(departamento → familia → subfamilia):

```text
item_family.create { code: "CALZ", name: "Calzado", level: "department" }
item_family.create { code: "SNEAKER", name: "Sneaker casual", level: "family", parentCode: "CALZ" }
item_family.create { code: "EST-415306", name: "Estilo 415306 café", level: "subfamily", parentCode: "SNEAKER" }
item.family_assign { familyCode: "EST-415306", skus: ["MOD-FX-415306-CAF-25", "MOD-FX-415306-CAF-25.5", "..."] }
```

Con eso un ajuste o una regla se fija una vez para el estilo y lo heredan sus
tallas, y el atributo `estilo` sirve en reglas (`item.attr.estilo`) y en
reportes. `item.family_assign` acepta hasta 5,000 SKU en una llamada.

### 2.4 Reglas propias útiles en moda

- `rule.create_from_template { template: "cliente_urgente", … }` para subir la
  prioridad de los pedidos exprés (`task.assign`).
- Bloquear el embarque de pedidos sin guía, en `ship.validate`:

```json
{
  "code": "MOD-SIN-GUIA", "name": "No embarcar sin guía", "hook": "ship.validate", "onError": "block",
  "definition": {
    "when": { "field": "input.trackingNumber", "op": "empty" },
    "then": [{ "action": "block", "message": "Captura la guía de la paquetería antes de embarcar." }]
  }
}
```

## 3. Qué haría falta programar

### 3.1 Tallas como variantes de un estilo

Propuesta (no está programado):

```mermaid
flowchart LR
  A(["style.create_matrix:<br/>estilo, tallas, colores"]) -.-> B{"¿Alguna talla ya existe?"}
  B -.->|sí| X(["Falla todo: ningún SKU a medias"])
  B -.->|no| C["Un item.create por talla<br/>en una transacción"]
  C -.-> D(["view.style_stock: talla × color"])
```

Lo que pide el piso: dar de alta la corrida completa de un estilo en un paso,
ver la existencia por estilo en una tabla talla × color y surtir o contar "la
corrida". Propuesta sin migración, con piezas que existen:

1. Un comando `style.create_matrix` en un módulo nuevo (o en `src/local/` si
   es solo para tu instalación) que recibe el estilo, colores y tallas, y llama
   `item.create` por cada combinación con `ctx.call`, todo en una transacción
   (si una talla falla, no queda la corrida a medias):

```ts
r.command({
  name: 'style.create_matrix',
  description: 'Da de alta la corrida de un estilo: un SKU por color y talla, con atributos y familia.',
  permission: 'item.create',
  input: z.object({
    style: z.string().min(1).max(30), description: z.string().min(1).max(120), familyCode: code.optional(),
    colors: z.array(z.object({ code: z.string().max(6), name: z.string().max(30) })).min(1).max(30),
    sizes: z.array(z.string().max(8)).min(1).max(40), season: z.string().max(30).optional(),
  }),
  async handler(ctx, i) {
    const skus: string[] = [];
    for (const c of i.colors) {
      for (const t of i.sizes) {
        const sku = `${i.style}-${c.code}-${t}`;
        await ctx.call('item.create', {
          sku, description: `${i.description} ${c.name} talla ${t}`,
          attributes: { estilo: i.style, color: c.name, talla: t, temporada: i.season ?? null },
        });
        skus.push(sku);
      }
    }
    if (i.familyCode) await ctx.call('item.family_assign', { familyCode: i.familyCode, skus });
    await ctx.audit('style.create_matrix', 'item', null, null, { style: i.style, skus: skus.length });
    return { created: skus.length, skus };
  },
});
```

   (Ejemplo de documentación: revisa los campos de `item.create` y
   `item.family_assign` en `GET /api/meta` antes de usarlo.) Como cada alta
   pasa por `item.create`, valen sus validaciones, sus campos personalizados
   obligatorios y su auditoría.

2. Una consulta `view.style_stock { warehouseCode, style }` que agrupe
   `inventory_balance` por `item.attributes->>'color'` y `->>'talla'`, y una
   tabla talla × color en la pantalla Inventario.
3. Si el volumen crece (miles de estilos), pasar el estilo a columna o tabla
   propia con una migración, para indexarlo.

### 3.2 Caja según el pedido

Ejemplo de documentación (regla en código en `pack.validate`, no viene activada):

```mermaid
flowchart LR
  A(["pack.validate"]) --> B{"¿Pedido de una pieza?"}
  B -->|no| Z(["Sigue"])
  B -->|sí| C{"¿Caja ECO-ZAP?"}
  C -->|sí| Z
  C -->|no| D(["warn al principio;<br/>block cuando se acostumbren"])
```

Regla en código en `pack.validate` (ejemplo de documentación): si el pedido es
de una pieza, la caja debe ser `ECO-ZAP`.

```ts
registerCodeRule({
  code: 'local.mod_caja_una_pieza',
  name: 'Pedido de una pieza va en caja ECO-ZAP',
  hook: 'pack.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get, db, orgId }) {
    if ((await get('command.name')) !== 'pack.open') return null;
    const caja = await get('input.cartonTypeCode');
    const pedido = await get('order.number');
    if (!pedido || !caja) return null;
    const [o] = await db<{ piezas: number }[]>`
      SELECT coalesce(sum(l.qty), 0)::float AS piezas FROM wms.outbound_order o
      JOIN wms.order_line l ON l.order_id = o.id WHERE o.org_id = ${orgId} AND o.order_number = ${pedido}`;
    if (o && o.piezas === 1 && caja !== 'ECO-ZAP') {
      return [{ action: 'warn', message: `El pedido ${pedido} es de una pieza: usa la caja ECO-ZAP.` }];
    }
    return null;
  },
});
```

Empieza con `warn`; cuando el equipo se acostumbre, cambia a `block`. Lo ideal
a mediano plazo es la cartonización automática que ya existe por volumen y
peso (ver [docs/procesos/surtido.md](../../procesos/surtido.md)) usando las
medidas de cada par.

### 3.3 Lo que falta en el nicho

- **Prendas colgadas** (ganchos en riel): un tipo de ubicación y de contenedor
  propio, y capacidad por ganchos en vez de unidades.
- **Put-wall** para pedidos de varias piezas: hoy se surte por pedido o a
  carrito; falta el muro con huecos por pedido y su flujo RF.
- **Graduación de devoluciones** (A, B, C) y motivo de catálogo: hoy el motivo
  es texto libre y la disposición es reacomodar, dañado, destrucción o
  devolución a proveedor (ver [docs/procesos/devoluciones-vas.md](../../procesos/devoluciones-vas.md)).

## 4. Sembrar el escenario

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["Temporada nueva a reserva"]
  B --> C["Pedidos web de 1 o 2 piezas"]
  C --> D["Surtido, empaque pieza por pieza,<br/>embarque con guía"]
  D --> E["Devolución por cambio de talla<br/>y conteo de la corrida"]
  E --> F(["Resumen de pasos y excepciones"])
  D -.->|hueco vacío, talla 30<br/>que no es del pedido| X["Excepciones"]
```

```bash
pnpm seed:nicho moda                 # organización NICHO-MODA
pnpm seed:nicho moda -- --completo   # 10 racks, 200 pedidos, 120 pares por talla
```

Usuarios: `admin_moda`, `mod_supervisor`, `mod_operador` y `mod_calidad`; las
contraseñas se imprimen una vez y se piden cambiar al entrar.

| Paso del día | Qué pasa | Excepción que el sistema detiene o resuelve |
|---|---|---|
| Llegada de temporada | Botín nuevo y resurtido de tallas 26, 27 y 28 a reserva | — |
| Pedidos en línea | De una o dos piezas, cada uno a su cliente final | — |
| Surtido | Ola por pedidos | El hueco de la talla 27 está vacío: `pick.location_empty` pide conteo y reasigna a la reserva |
| Empaque | Caja ECO-ZAP o ECO-MED, escaneando cada par | Talla 30 que no es del pedido: rechazada |
| Embarque | Un embarque por pedido con su guía | — |
| Devolución | RMA "cambio de talla", el par llega bien y vuelve a su hueco | — |
| Conteo | Corrida 25, 25.5 y 26 del estilo más vendido | — |

## 5. Probarlo

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t moda"]) --> B["Se monta y un día"]
  B --> C{"¿Ubicación vacía resuelta, escaneo<br/>equivocado rechazado, sin cajas abiertas<br/>y saldos contra el libro?"}
  C -->|sí| D(["Verde"])
  C -->|no| E(["Rojo con el paso que falló"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_moda npx vitest run test/nichos.test.ts -t "moda"
```

"moda y e-commerce > se monta" revisa los 11 SKU del estilo 415306; "un día"
revisa una ubicación vacía resuelta, un escaneo equivocado rechazado, todos los
pedidos embarcados, la devolución reacomodada, que no quedaron cajas abiertas y
que los saldos cuadran con el libro.

Si agregas `style.create_matrix`, su prueba debe cubrir: la corrida completa
en una transacción, que una talla repetida haga fallar todo sin dejar SKU a
medias, y la prueba negativa de permisos (sin `item.create` no se puede).

## 6. Capturas de este nicho

Salen de `pnpm seed:nicho moda` con el tema pasarela, en
la rama `capturas` (`moda/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` las copia a `docs/img/`.

| Celular: surtir | Celular: tareas | Escritorio: devoluciones |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="200" alt="Surtir en celular, moda"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/tareas.png?raw=true" width="200" alt="Tareas en celular, moda"> | ![Devoluciones en moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true) |
