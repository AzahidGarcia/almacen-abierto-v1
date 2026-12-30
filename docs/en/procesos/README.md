<!-- fuente: docs/procesos/README.md 633952877956 -->
# Warehouse processes: research index and gaps

[Español](../../procesos/README.md) · **English** · [简体中文](../../zh-CN/procesos/README.md) · [日本語](../../ja/procesos/README.md) · [Português](../../pt-BR/procesos/README.md) · [Deutsch](../../de/procesos/README.md)

This is the process research, done block by block the way an implementation
consultant would: each document describes the block's processes with their
floor variants and exceptions, who does them, what gets configured, the public
sources consulted, and a gap matrix with the before and after status and its
evidence (test, command or screen).

The matrix against the project's full plan is in
[../cumplimiento.md](../cumplimiento.md). The system diagrams are in
[../diagramas.md](../diagramas.md).

## 1. Index

| Block | Document | What it covers |
|---|---|---|
| Locations and items | [ubicaciones.md](ubicaciones.md) | Building-zone-aisle-rack-level-position hierarchy, generation from a mask, capacity by weight, volume and units, mixing, product-location compatibility (temperature, controlled substances, hazmat), fixed slots, blocks, item master and packaging |
| Inbound | [entradas.md](entradas.md) | ASN and purchase order, blind and per-pallet receiving, quality and quarantine, directed putaway, cross-docking at receiving and 20+ dock exceptions |
| Picking and packing | [surtido.md](surtido.md) | Allocation, waves and templates, discrete, batch, cluster, pick-and-pass and waveless picking, picking exceptions, shortage decision, packing and cartonization |
| Truck loading | [carga.md](carga.md) | Building the load, scan on loading, stop sequence, seal, documents and 856 |
| Yard and dock doors | [patio.md](patio.md) | Areas and slots, gatehouse, appointments, yard driver moves, seals, check-out and time alerts |
| Labor | [labor.md](labor.md) | Standards by task type, actual time, shifts, indirect time and performance |
| Inventory control | [inventario.md](inventario.md) | Physical and cycle counts (ABC, event-based, blind), accuracy, adjustments and their approval by quantity and value, statuses, holds, transfers, administrative changes and replenishment |
| Returns, VAS and 3PL billing | [devoluciones-vas.md](devoluciones-vas.md) | RMA, destruction, return to supplier, kits, value-added services and per-event billing |
| Operating scales | [escalas.md](escalas.md) | Convenience store, shopping center with tenants and a 50,000-item distribution center, with real measurements |
| Storage rules | [reglas-almacenaje.md](reglas-almacenaje.md) | Families and groups, segregation (wet-dry, chemical-food, raw-cooked), compartments, building and rack dimensions, putaway and rotation rules (FIFO, FEFO, FMFO, by lot) |
| Custom rules | [reglas-propias.md](reglas-propias.md) | How a company creates, tests, simulates, turns on and versions its own rules without coding |
| Containers | [contenedores.md](contenedores.md) | Units of measure and packaging hierarchy, nested LPNs (sub-LPN and detail), pallet building, cases, SSCC and GS1-128, with real pallets and products |
| No-code administration | [administracion.md](administracion.md) | Custom fields, report builder with XLSX, editable roles, item-warehouse settings and offline picking |
| Industries | [nichos.md](nichos.md) | 19 warehouse types (pharma, cold chain, fashion, spare parts, construction, furniture…), their regulations, rules, metrics and coverage; 85 real products with sources and four demo scenarios |

## 2. Consolidated gap matrix

Count of each document's matrix rows, in the "after" column. "Meets" includes
rows that describe the expected behavior ("refused unless confirmed", "blocked
in the database"). Rows marked "written, not run here" are Playwright tests that
the CI runs.

| Block | Rows | Meets | Partial | Missing | What isn't complete |
|---|---|---|---|---|---|
| [Locations](ubicaciones.md) | 49 | 49 | 0 | 0 | — |
| [Inbound](entradas.md) | 43 | 42 | 1 | 0 | "Nearest location" is walk sequence, with no coordinates |
| [Picking and packing](surtido.md) | 35 | 35 | 0 | 0 | — |
| [Loading](carga.md) | 36 | 34 | 2 | 0 | Trailer linked to the yard (later closed by the integration: `integracion.test.ts` › "the trailer registered at the gatehouse is linked to the load…"); late load alert (only reported at shipping) |
| [Yard](patio.md) | 42 | 42 | 0 | 0 | — |
| [Labor](labor.md) | 20 | 20 | 0 | 0 | — |
| [Inventory control](inventario.md) | 50 | 50 | 0 | 0 | — |
| [Returns and VAS](devoluciones-vas.md) | 32 | 32 | 0 | 0 | — |
| [Scales](escalas.md) | 29 | 28 | 1 | 0 | The point-of-sale sale comes in as an order, not as direct consumption |
| [Storage rules](reglas-almacenaje.md) | 48 | 48 | 0 | 0 | — |
| [Custom rules](reglas-propias.md) | 37 | 37 | 0 | 0 | — |
| [Containers](contenedores.md) | 27 | 27 | 0 | 0 | — |
| [Administration](administracion.md) | 26 | 25 | 0 | 0 | Offline e2e test: the CI runs it; it wasn't run on the block's machine |
| [Industries](nichos.md) | 10 | 9 | 0 | 1 | Construction, furniture, beverages, groceries, 3PL and chemicals scenarios |
| **Total** | **484** | **478** | **4** | **1** | plus 1 e2e test that only runs in CI |

What this table does **not** say: each block measured against what it
researched itself. The gaps each document left in its "Pending" section don't
always have a row in its matrix; they're summarized below.

(Test names are translated here; in the code they are in Spanish.)

### 2.1 Coverage by industry

From [nichos.md](nichos.md), section 2, checked against the current code:

| Coverage | Industries |
|---|---|
| meets (with a scale scenario) | Convenience store (`seed:escala tienda`), shopping center (`seed:escala plaza`) |
| high partial (with a `seed:nicho` scenario) | Refrigerated and frozen (`frio`), pharma and medical devices (`farmacia`), spare parts (`refacciones`), fashion, footwear and single-piece e-commerce (`moda`), multi-client 3PL (with the shopping center) |
| partial | Groceries, beverages, hospital, chemicals, electronics, construction, cosmetics, books, agriculture, pets |
| core missing | Furniture and bulky goods (multi-box pieces are missing) |

Since that profile was written, the integration closed one of its priority 1
gaps: **families that don't mix** (wet with dry, food with chemicals, raw with
cooked) now exist (`reglas.test.ts` › "same location: dry and wet don't go
together…", "always below: raw never above ready-to-eat…"). The GS1-128 label
is already generated and read as well: on scan, `parseGs1` fills item, lot,
expiration date, serial number, quantity and SSCC; only the weight inside the
code (AI 310n) is missing, and it moved to priority 2.

### 2.2 Pending items from the blocks, grouped by topic

Summary of each document's "Pending" sections. Priority 1 prevents operating an
industry or leaves a mandatory control done by hand; 2 is done by hand with
risk; 3 is an improvement. Where something was closed later, it says so.

| Prio | Topic | What's missing | Document |
|---|---|---|---|
| 1 | Traceability | Forward lot trace: which customers, orders and shipments a lot went out to, in one exportable query (product recall) | [nichos](nichos.md) |
| 1 | Bulky goods | Multi-box piece (a set that is received, stored, picked and shipped complete) | [nichos](nichos.md) |
| 2 | Code reading | Read the weight inside the GS1-128 label on scan (AI 310n); lot, expiration date, serial number, quantity and SSCC are already read | [nichos](nichos.md) |
| 2 | Variable weight | Balance in weight as well as pieces, weight differences in counts, receiving by weight | [ubicaciones](ubicaciones.md), [entradas](entradas.md) |
| 2 | Containers and picking | Pick a full LPN without breaking it down; count inside an LPN; loading a pallet loads its cases; mixed pallet with no single order | [contenedores](contenedores.md), [surtido](surtido.md), [inventario](inventario.md) |
| 2 | Automatic triggers | Event-based counts and urgent replenishment called on their own from `pick.confirm`; replenishment by wave demand | [inventario](inventario.md) |
| 2 | Loading | Order split across trucks, actual volume of what's packed, seal per stop, pre-cooling, delay alert | [carga](carga.md) |
| 2 | Quality at receiving | AQL sampling, photo evidence, supplier metrics | [entradas](entradas.md) |
| 2 | 3PL billing | Monthly minimum, tiered and per-VAS-type rates, manual charges; yard detention billing | [devoluciones-vas](devoluciones-vas.md), [patio](patio.md), [nichos](nichos.md) |
| 2 | Returns and kits | Reason catalog and A/B/C grading, kit component reservation, component→kit lot genealogy | [devoluciones-vas](devoluciones-vas.md) |
| 2 | Store | Point-of-sale sale as direct consumption; same barcode at two tenants | [escalas](escalas.md) |
| 2 | Industry regulations | Controlled substances log, continuous temperature logging of chambers, returnable packaging per customer, maximum quantity per zone and hazard class | [nichos](nichos.md) |
| 3 | Physical space | X/Y coordinates (distances in meters, a real "nearest"), even and odd side, renaming a building with inventory | [ubicaciones](ubicaciones.md), [reglas-almacenaje](reglas-almacenaje.md) |
| 3 | Yard | Tractor and trailer in tandem, gate-in inspection with a checklist, washing, graphical map | [patio](patio.md) |
| 3 | Labor | Time clock, standards by zone or distance, staff planning | [labor](labor.md) |
| 3 | RF terminal | "Next task" button in the flows, capturing custom fields on the floor, out-of-rotation reason, undo by search | [escalas](escalas.md), [administracion](administracion.md), [reglas-almacenaje](reglas-almacenaje.md), [surtido](surtido.md) |
| 3 | Reports | Scheduled reports by email | [administracion](administracion.md) |
| — | Closed later | VAS block when closing the box (`integracion.test.ts` › "the box doesn't close while the order has pending VAS"); yard trailer linked to the load; families and groups read from the master in custom rules | [devoluciones-vas](devoluciones-vas.md), [carga](carga.md), [reglas-propias](reglas-propias.md) |

In every block, the Playwright screen tests were added to
`apps/e2e/tests/pantallas.spec.ts` but weren't run on the block's machine (it has
no browsers): the CI runs them.

## 3. Decisions pending from the project owner

Grouped by topic. In parentheses, the document that raised it.

### Demo data and brands

1. Do the demo products and the manuals keep real brands, or switch to generic
   ones? The barcodes are no longer the real ones. ([nichos](nichos.md))
2. Do the themes' fictional brands stay (Botica Alameda, Cumbre Fría,
   Paso Firme, El Pistón, La Cimbra, La Milpa)? It's worth searching for them at
   IMPI (Mexico's trademark office) before publishing. ([nichos](nichos.md))
3. Which pallet is the demo's "Mexican standard"? Proposal: 1200×1000 mm until
   a standard says otherwise. ([contenedores](contenedores.md))
4. The catalog uses logistics spec sheets from US brands because they're the
   ones that publish case dimensions and TI×HI. Are there public Mexican sheets
   to replace them? ([contenedores](contenedores.md))

### Priorities

5. Order of the next industry scenarios. Proposal: groceries and mixed store,
   then furniture (once multi-box pieces exist), then construction. ([nichos](nichos.md))
6. Order of the big gaps. Proposal: lot traceability first (it affects six
   industries), then multi-box pieces. GS1-128 reading already exists; only
   weight is missing. ([nichos](nichos.md))

### System design

7. Should the barcode be unique per owner (shopping center, 3PL) rather than
   per organization? It needs a migration and for search to use the user's
   scope. ([escalas](escalas.md))
8. Should the point-of-sale sale come in as its own consumption command, with
   no wave or task? Today it comes in as an order. ([escalas](escalas.md))
9. Per-owner security in the database (RLS) applies to queries; commands are
   guarded in code because they need to see other owners' physical stock to
   validate capacity and mixing. Does it stay that way? ([escalas](escalas.md))

### Defaults worth confirming

10. Closing an out-of-limit pallet and an overweight box or one with
    incompatible mixes is blocked; for "heavy at the bottom" it only warns. Is
    that right for every industry? ([contenedores](contenedores.md))
11. No segregation matrix or hazmat table is loaded by default, because it
    depends on each operation's standard and safety data sheets. Confirmed?
    ([reglas-almacenaje](reglas-almacenaje.md), [ubicaciones](ubicaciones.md))
12. The permission to approve level 2 adjustments (`approval.high_value`) is held
    only by the administrator. Which base role should get it? ([inventario](inventario.md))
13. Performance incentives: people weren't rated (excellent, standard, slow)
    because of the labor implications. Is it left out? ([labor](labor.md))
14. The Carta Porte (Mexico's CFDI e-invoice with the transport complement) isn't
    issued; the document is a shipping document. Is it left out of the WMS? ([carga](carga.md))

### From the plan, at the project level

15. When to make the repository public.
16. Whether to publish an address for the new-version notice
    (`UPDATE_CHECK_URL`), for example GitHub's "latest release" once the repo is
    public. It's off by default. ([../cumplimiento.md](../cumplimiento.md))
