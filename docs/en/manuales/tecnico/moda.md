<!-- fuente: docs/manuales/tecnico/moda.md bd580013d10a -->
# Industry technical manual · Fashion and e-commerce

[Español](../../../manuales/tecnico/moda.md) · **English** · [简体中文](../../../zh-CN/manuales/tecnico/moda.md) · [日本語](../../../ja/manuales/tecnico/moda.md) · [Português](../../../pt-BR/manuales/tecnico/moda.md) · [Deutsch](../../../de/manuales/tecnico/moda.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

How almacen-abierto is adapted to an apparel and footwear e-commerce center:
what was configured without programming, what would need to be programmed (above all sizes
as variants of a style) and how to seed and test the scenario. Read
the [standard technical manual](estandar.md) first. The process and its sources are in
[docs/procesos/nichos.md, sections 3.9 and 3.10](../../../procesos/nichos.md#39-moda-y-calzado).

The **Paso Firme** brand, the customers, tracking numbers and quantities are fictional; the
products are real (Flexi footwear and Levi's 501 jeans, with their source in
`src/demo/nichos/productos.ts`).

| Orders of one or two pieces | Piece-by-piece packing |
|---|---|
| ![Online orders](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | ![Packing in fashion](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true) |

## 1. What the industry needs and how the system covers it

| Need | How it's covered | Type |
|---|---|---|
| One SKU per style + color + size | 11 SKUs of style 415306 brown (sizes 25 to 30 with half sizes), with `attributes: { estilo, color, talla, temporada }` | data |
| One SKU per slot so sizes don't get mixed up | `PICK` zone with `allowMixedItems: false` | data |
| Short walk between slots | `pickPath: 'serpentine'` when generating locations | data |
| Reserve in master cases | `RES` zone (`kind: case`) and `inbound.putaway_zone_codes = ["RES"]` | setting |
| Many orders of one or two pieces | Wave by order, picking by scan | core |
| Mandatory packing, scanning each piece | `outbound.require_packing = true`, `outbound.pack_scan_each = true` | setting |
| Shipping box from the catalog | `carton.type_set` ECO-ZAP (36×24×14 cm, 5 kg) and ECO-MED (40×30×25 cm, 10 kg) | data |
| Empty location when picking | `pick.location_empty`: asks for a count and reallocates from another location | core |
| Wrong size when packing | `pack.add` rejects what isn't part of the order | core |
| High returns | RMA (`rma.create`, `rma.receive_*`, `rma.inspect` with `restock`) and `returns.window_days = 30` | core + setting |
| Style as the parent of the matrix (creating a size run, stock per style) | Partial with families; a command and a query are missing (see 3.1) | to be programmed |
| Choose the box according to the order | Rule in code (see 3.2) | to be programmed (example ready) |
| Hanging garments, put-wall | Missing (see 3.3) | to be programmed |

## 2. What was configured (without programming)

Source: `apps/server/src/demo/nichos/moda.ts`, with commands only.

### 2.1 Zones and locations

| Zone | Code | Locations | Attributes |
|---|---|---|---|
| Piece-by-piece picking | `PICK` | aisles P1 and P2, 4 levels, 3 positions | `kind: shelf`, role `pick`, one SKU per slot, serpentine path |
| Reserve (master cases) | `RES` | aisle R1, 3 levels, 2 positions | `kind: case`, role `storage` |

### 2.2 Classes and settings

Classes `MOD-CALZADO` and `MOD-ROPA`.

| Setting | Level | Value | Effect |
|---|---|---|---|
| `outbound.require_packing` | MOD warehouse | `true` | Nothing ships without a closed box |
| `outbound.pack_scan_each` | MOD warehouse | `true` | Each scan is one piece; quantities aren't typed |
| `inbound.putaway_zone_codes` | MOD warehouse | `["RES"]` | What's received goes to reserve |
| `returns.window_days` | MOD warehouse | 30 | Past the window, the RMA requires approval |
| `ui.theme` | MOD warehouse | preset `pasarela` | Paso Firme plum |

The starting inventory (each SKU in its slot) is loaded the way a real
migration would: `inventory.load` from a CSV, with a dry run and approval.

### 2.3 Style with what already exists

Without programming you can group by style using the family hierarchy
(department → family → subfamily):

```text
item_family.create { code: "CALZ", name: "Calzado", level: "department" }
item_family.create { code: "SNEAKER", name: "Sneaker casual", level: "family", parentCode: "CALZ" }
item_family.create { code: "EST-415306", name: "Estilo 415306 café", level: "subfamily", parentCode: "SNEAKER" }
item.family_assign { familyCode: "EST-415306", skus: ["MOD-FX-415306-CAF-25", "MOD-FX-415306-CAF-25.5", "..."] }
```

With that, a setting or a rule is set once for the style and its sizes
inherit it, and the `estilo` attribute can be used in rules (`item.attr.estilo`) and in
reports. `item.family_assign` accepts up to 5,000 SKUs in one call.

### 2.4 Useful custom rules in fashion

- `rule.create_from_template { template: "cliente_urgente", … }` to raise the
  priority of express orders (`task.assign`).
- Block shipping orders without a tracking number, in `ship.validate`:

```json
{
  "code": "MOD-SIN-GUIA", "name": "No embarcar sin guía", "hook": "ship.validate", "onError": "block",
  "definition": {
    "when": { "field": "input.trackingNumber", "op": "empty" },
    "then": [{ "action": "block", "message": "Captura la guía de la paquetería antes de embarcar." }]
  }
}
```

## 3. What would need to be programmed

### 3.1 Sizes as variants of a style

Proposal (not programmed):

```mermaid
flowchart LR
  A(["style.create_matrix:<br/>style, sizes, colors"]) -.-> B{"Does any size already exist?"}
  B -.->|yes| X(["Everything fails: no half-created SKUs"])
  B -.->|no| C["One item.create per size<br/>in one transaction"]
  C -.-> D(["view.style_stock: size × color"])
```

What the floor asks for: create a style's complete size run in one step,
see stock per style in a size × color table and pick or count "the
run". A proposal without a migration, with pieces that exist:

1. A `style.create_matrix` command in a new module (or in `src/local/` if
   it's only for your installation) that receives the style, colors and sizes, and calls
   `item.create` for each combination with `ctx.call`, all in one transaction
   (if one size fails, the run isn't left half done):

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

   (Documentation example: check the fields of `item.create` and
   `item.family_assign` in `GET /api/meta` before using it.) Since each item
   goes through `item.create`, its validations, its required custom fields
   and its audit apply.

2. A `view.style_stock { warehouseCode, style }` query that groups
   `inventory_balance` by `item.attributes->>'color'` and `->>'talla'`, and a
   size × color table on the Inventory screen.
3. If the volume grows (thousands of styles), move the style to a column or a table
   of its own with a migration, so it can be indexed.

### 3.2 Box according to the order

Documentation example (rule in code in `pack.validate`, not turned on):

```mermaid
flowchart LR
  A(["pack.validate"]) --> B{"Single-piece order?"}
  B -->|no| Z(["Continues"])
  B -->|yes| C{"ECO-ZAP box?"}
  C -->|yes| Z
  C -->|no| D(["warn at first;<br/>block once they're used to it"])
```

Rule in code in `pack.validate` (documentation example): if the order is
a single piece, the box must be `ECO-ZAP`.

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

Start with `warn`; once the team gets used to it, switch to `block`. The ideal
in the medium term is the automatic cartonization that already exists by volume and
weight (see [docs/procesos/surtido.md](../../../procesos/surtido.md)) using the
dimensions of each pair.

### 3.3 What's missing for this industry

- **Hanging garments** (hangers on a rail): a location type and a container type of
  their own, and capacity by hangers instead of units.
- **Put-wall** for multi-piece orders: today picking is by order or to
  a cart; the wall with a slot per order and its RF flow are missing.
- **Grading of returns** (A, B, C) and a reason from a catalog: today the reason
  is free text and the disposition is restock, damaged, destruction or
  return to supplier (see [docs/procesos/devoluciones-vas.md](../../../procesos/devoluciones-vas.md)).

## 4. Seed the scenario

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["New season to reserve"]
  B --> C["Web orders of 1 or 2 pieces"]
  C --> D["Picking, piece-by-piece packing,<br/>shipping with a tracking number"]
  D --> E["Return for a size exchange<br/>and count of the size run"]
  E --> F(["Summary of steps and exceptions"])
  D -.->|empty slot, size 30<br/>that isn't in the order| X["Exceptions"]
```

```bash
pnpm seed:nicho moda                 # NICHO-MODA organization
pnpm seed:nicho moda -- --completo   # 10 racks, 200 orders, 120 pairs per size
```

Users: `admin_moda`, `mod_supervisor`, `mod_operador` and `mod_calidad`; the
passwords are printed once and must be changed on first sign-in.

| Step of the day | What happens | Exception the system stops or resolves |
|---|---|---|
| Season arrival | New ankle boot and restock of sizes 26, 27 and 28 to reserve | — |
| Online orders | One or two pieces, each to its end customer | — |
| Picking | Wave by order | The size 27 slot is empty: `pick.location_empty` asks for a count and reallocates to reserve |
| Packing | ECO-ZAP or ECO-MED box, scanning each pair | Size 30 that isn't in the order: rejected |
| Shipping | One shipment per order with its tracking number | — |
| Return | RMA "size exchange", the pair arrives in good condition and goes back to its slot | — |
| Count | Sizes 25, 25.5 and 26 of the best-selling style | — |

## 5. Test it

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t moda"]) --> B["Setup and one day"]
  B --> C{"Empty location resolved, wrong scan<br/>rejected, no boxes left open<br/>and balances against the ledger?"}
  C -->|yes| D(["Green"])
  C -->|no| E(["Red with the step that failed"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_moda npx vitest run test/nichos.test.ts -t "moda"
```

"moda y e-commerce > se monta" checks the 11 SKUs of style 415306; "un día"
checks one empty location resolved, one wrong scan rejected, all
orders shipped, the return restocked, that no boxes were left open and
that the balances match the ledger.

If you add `style.create_matrix`, its test must cover: the complete run
in one transaction, that a repeated size makes everything fail without leaving SKUs
half created, and the negative permissions test (without `item.create` it can't be done).

## 6. Screenshots for this industry

They come from `pnpm seed:nicho moda` with the pasarela (Runway) theme, on
the `capturas` branch (`moda/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` copies them to `docs/img/`.

| Phone: pick | Phone: tasks | Desktop: returns |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="200" alt="Pick on a phone, fashion"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/tareas.png?raw=true" width="200" alt="Tasks on a phone, fashion"> | ![Returns in fashion](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true) |
