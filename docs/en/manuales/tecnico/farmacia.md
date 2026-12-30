<!-- fuente: docs/manuales/tecnico/farmacia.md c6a83d58abfa -->
# Industry technical manual · Pharma (pharmaceutical distribution center)

[Español](../../../manuales/tecnico/farmacia.md) · **English** · [简体中文](../../../zh-CN/manuales/tecnico/farmacia.md) · [日本語](../../../ja/manuales/tecnico/farmacia.md) · [Português](../../../pt-BR/manuales/tecnico/farmacia.md) · [Deutsch](../../../de/manuales/tecnico/farmacia.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

How almacen-abierto is adapted to a medicine distribution center:
what was configured without touching code, what would need to be programmed and how to seed and
test the scenario. Read the [standard technical manual](estandar.md) first;
only what's specific to this industry is here. The business process, the regulations and the
sources are in [docs/procesos/nichos.md, section 3.4](../../procesos/nichos.md#34-pharmacy-and-medical-devices-distributor-or-chain-distribution-center).

The **Botica Alameda** brand and all the data (customers, lots, quantities)
are fictional. The products are real (public brand and pack size, with their
source in `src/demo/nichos/productos.ts`); the barcodes aren't the
real ones. None of this is regulatory advice.

| Receiving with quarantine | Inventory in the controlled substances cage |
|---|---|
| ![Receiving at the pharmaceutical distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | ![Pharma inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true) |

## 1. What the industry needs and how the system covers it

| Need | How it's covered | Type |
|---|---|---|
| Everything goes into quarantine until the responsible person (*responsable sanitario*) releases it | `inbound.receive_to_quarantine = true` (warehouse) and inspection with `receipt.inspection_decide`; whoever receives can't release | setting + core |
| Quarantine is also cold or controlled depending on the product | Locations `R-CUA` (refrigerated) and `K-CUA` (controlled) besides `CUA-01/02` | data |
| Cold chain 2 to 8 °C; out of range doesn't come in | `inbound.temperature_range_c = {min:2,max:8}` and `inbound.temperature_out_of_range_action = reject` on the `FAR-REDFRIA` class | setting per class |
| Cold goods only in refrigerated locations | `temperatureClass: 'refrigerated'` on the item and on the locations; `core/location-rules.ts` validates it | core |
| Controlled substances only in the cage, including their quarantine | `controlled: true` on item and location; `applyMovement` validates it | core |
| Don't receive lots with less than 180 days of shelf life | `inbound.min_shelf_life_days = 180` (warehouse) | setting |
| FEFO and a 90-day minimum when picking for pharmacies | `outbound.allocation_strategy = FEFO`, `outbound.min_remaining_shelf_life_days = 90` | setting |
| One product per slot (similar-looking pack sizes) | `allowMixedItems: false` when generating locations; lots of the same product can mix | data |
| Lot recall (health alert, theft) | `lot.hold` with a reason; the held lot stops being allocated | core |
| Controlled substances register | Partial: report builder report of movements; the full format is missing (see 3.1) | to be programmed |
| Sell controlled substances only to customers with a current license | Rule in code with a custom field on the customer (see 3.2) | to be programmed (example ready) |
| Forward traceability of a lot | Its own query is missing (see 3.3) | to be programmed |

## 2. What was configured (without programming)

Everything comes from `apps/server/src/demo/nichos/farmacia.ts`, which sets up the warehouse
**with commands only**, just as a person would from the Commands
screen, the migration or the API.

### 2.1 Zones and locations

| Zone | Code | Type | Locations | Attributes |
|---|---|---|---|---|
| Ambient quarantine | `CUA` | `quarantine` | `CUA-01`, `CUA-02` | role `quarantine` |
| General storage 15 to 25 °C | `GEN` | `storage` | aisles A and B, 3 levels, 2 positions | `kind: shelf`, `allowMixedItems: false`, `allowMixedLots: true` |
| Cold chain 2 to 8 °C | `RED` | `cold` | aisle R + `R-CUA` (cold quarantine) | `temperatureClass: refrigerated` |
| Controlled substances cage | `CTRL` | `controlled` | aisle K + `K-CUA` (controlled quarantine) | `controlled: true` |

### 2.2 Classes (families) and settings

Classes: `FAR-MED` Medicines, with children `FAR-REDFRIA` Cold chain and `FAR-CTRL`
Controlled substances (they inherit the parent's settings except their own), and `FAR-DISP`
Medical devices.

| Setting | Level | Value | Effect |
|---|---|---|---|
| `outbound.allocation_strategy` | FAR warehouse | `FEFO` | What expires first ships first |
| `outbound.min_remaining_shelf_life_days` | FAR warehouse | 90 | A lot with less than 90 days isn't picked |
| `inbound.receive_to_quarantine` | FAR warehouse | `true` | Everything comes in on hold for inspection |
| `inbound.min_shelf_life_days` | FAR warehouse | 180 | A short-dated lot is refused at the dock |
| `inbound.putaway_zone_codes` | FAR warehouse | `["GEN","CUA"]` | Default putaway zones |
| `inbound.putaway_zone_codes` | FAR-REDFRIA class | `["RED"]` | Cold goods only to the cold chain zone |
| `inbound.putaway_zone_codes` | FAR-CTRL class | `["CTRL"]` | Controlled goods only to the cage |
| `inbound.temperature_range_c` | FAR-REDFRIA class | `{"min":2,"max":8}` | Temperature is required and checked |
| `inbound.temperature_out_of_range_action` | FAR-REDFRIA class | `reject` | Out of range doesn't come in |
| `ui.theme` | FAR warehouse | preset `botica` | Botica Alameda green on every screen |

Since resolution goes from specific to general, insulin takes its
range from the `FAR-REDFRIA` class and its FEFO strategy from the warehouse. The
Settings screen shows where each value comes from.

### 2.3 Recommended custom rules (JSON, without programming)

The scenario doesn't turn them on, so the test measures only the core; they're created
from templates in **Custom rules** or through the API:

```text
rule.create_from_template { template: "controlado_doble_escaneo", code: "FAR-DOBLE" }
role.copy { fromCode: "supervisor", code: "responsable_sanitario", name: "Responsable sanitario" }
rule.create_from_template { template: "controlado_solo_rol", code: "FAR-ROL", params: { role: "responsable_sanitario" } }
rule.set_status { code: "FAR-DOBLE", status: "testing" }   # one week of warnings, then "active"
```

- `controlado_doble_escaneo` (`pick.validate`): the second scan must
  match the SKU or one of the controlled item's codes (`require_field` with
  `mustMatch: item.codes`).
- `controlado_solo_rol` (`task.assign`): tasks with controlled substances are only
  taken by the given role.
- Your own JSON rule for customers authorized by a fixed list:

```json
{
  "code": "FAR-CTRL-CLIENTES", "name": "Controlados solo a farmacias autorizadas", "hook": "pick.validate", "onError": "block",
  "definition": {
    "when": { "all": [
      { "field": "item.controlled", "op": "eq", "value": true },
      { "not": { "field": "order.customer", "op": "in", "value": ["FAR-FARMACIACENTRO"] } }
    ] },
    "then": [{ "action": "block", "message": "{order.customer} no está autorizado para recibir controlados." }]
  }
}
```

The fixed list is fine to start with; when there are dozens of customers with licenses
that expire, the rule in code from 3.2 is the better fit.

## 3. What would need to be programmed

### 3.1 Controlled substances register

Proposal (not programmed; the dotted boxes are what's missing):

```mermaid
flowchart LR
  A(["Movements of a controlled item"]) --> B["Report builder:<br/>first version without coding"]
  A -.-> C["view.controlled_ledger:<br/>full format"]
  C -.-> D["controlled_ledger.close<br/>with needsApproval"]
  D -.-> E(["Signed off by another person"])
```

Today the data is complete (every receipt, issue and adjustment of a controlled item
is an immutable movement with lot, user and reference), but there's no
report in the register's format.

First version without programming, in **Report builder** (`report.save`):

```json
{
  "source": "movements",
  "columns": ["created_at", "movement_type", "sku", "description", "lot", "from_location", "to_location", "qty", "user", "is_correction"],
  "filters": [{ "column": "item_class", "op": "eq", "value": "FAR-CTRL" },
              { "column": "day", "op": "between", "value": "2026-12-01", "value2": "2026-12-31" }],
  "sort": [{ "column": "created_at", "dir": "asc" }]
}
```

What's missing for the full format, as a query of its own
(`view.controlled_ledger` in a new module or in `modules/reports.ts`):
opening and closing stock per product and period, the invoice or
prescription number of each issue (today the reference to the order is stored) and the
responsible person's signature when closing the period. That last part would be a
`controlled_ledger.close` command with `needsApproval` so another person signs it off.

### 3.2 Controlled substances only to customers with a current license

Proposal (rule in code in `src/local/`, not turned on):

```mermaid
flowchart LR
  A(["pick.validate"]) --> B{"Controlled item?"}
  B -->|no| Z(["Continues"])
  B -->|yes| C{"Does the customer have a current<br/>license in its custom field?"}
  C -->|yes| Z
  C -->|no or expired| X(["block with a message"])
  A -.->|the rule fails| Y["onError decides"]
```

It's built from pieces that already exist:

1. A **custom field** on the customer (without programming):
   `custom_field.define { entity: "partner", code: "licencia_vence", label: "Licencia sanitaria vence", dataType: "date" }`
   and its value on each pharmacy with `custom_field.set_values`.
2. A **rule in code** in `src/local/` that reads it. Documentation
   example (it's not in the repository):

```ts
// src/local/farmacia-licencia.ts
// Blocks picking a controlled item for a customer without a current license.
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import { getCustomValues } from '../core/custom-fields.js';
import type { ModuleRegistrar } from '../modules/index.js';

export const reglaLicenciaControlados: ModuleRegistrar = () => {
  unregisterCodeRule('local.far_licencia');
  registerCodeRule({
    code: 'local.far_licencia',
    name: 'Controlados solo a clientes con licencia vigente',
    hook: 'pick.validate',
    priority: 10,
    onError: 'block', // when in doubt, a controlled item isn't picked
    async evaluate({ get, db, orgId }) {
      if ((await get('item.controlled')) !== true) return null;
      const cliente = (await get('order.customer')) as string | null;
      if (!cliente) return [{ action: 'block', message: 'Un controlado solo se surte a un cliente identificado.' }];
      const [p] = await db<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${orgId} AND code = ${cliente}`;
      const vence = p ? (await getCustomValues(db, orgId, 'partner', p.id)).licencia_vence : null;
      const hoy = new Date().toISOString().slice(0, 10);
      if (typeof vence !== 'string' || vence < hoy) {
        return [{ action: 'block', message: `La licencia sanitaria de ${cliente} no está vigente: no se surten controlados.` }];
      }
      return null;
    },
  });
};
```

3. Add it to `loadLocalModules()` in `src/local/index.ts` and test it as in
   `test/reglas-propias.test.ts` ("regla en código"): a customer without the field, one
   expired and one current.

### 3.3 Forward traceability of a lot

Proposal (not programmed):

```mermaid
flowchart LR
  A(["view.lot_trace: SKU and lot"]) -.-> B["inventory_movement<br/>pick and ship"]
  B -.-> C["allocation and outbound_order"]
  C -.-> D(["The lot's customers, orders<br/>and shipments"])
```

To answer a recall within hours: which customers, orders and shipments a
lot went out to. The data exists (`wms.allocation` links lot and order line; the
`ship` movements say when it went out). What's missing is a query
`view.lot_trace { sku, lotCode }` that joins `inventory_movement` (types `pick` and
`ship`), `allocation`, `outbound_order` and `partner`, and its button on the
Inventory screen. It's priority 1 in [nichos.md, section 7](../../procesos/nichos.md#7-whats-missing-per-industry-all-industries-prioritized).

### 3.4 Cold chain temperature monitoring

Same as in cold chain: sensor readings through an integration and a readings
table. The recipe is in the [cold chain manual](frio.md#31-continuous-chamber-monitoring).

## 4. Seed the scenario

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Setup with commands only"]
  B --> C["ASN → receiving into quarantine →<br/>release → putaway"]
  C --> D["Lot recall → FEFO orders →<br/>packing → count"]
  D --> E(["Prints how many times each step happened<br/>and the message for each exception"])
  C -.->|insulin at 11 °C, Amoxil with<br/>60 days, Rivotril outside the cage| X["Exceptions stopped"]
```

You need Postgres and the dependencies installed (see the README).

```bash
pnpm seed:nicho farmacia              # NICHO-FARMACIA organization, small size
pnpm seed:nicho farmacia -- --completo   # 6 racks per aisle, 20 orders, 10 cases per line
pnpm dev                              # sign in with admin_farmacia and the password that was printed
```

When it finishes, it prints how many times each step of the day happened and the message with which
the system stopped each exception:

| Step of the day | What happens | Exception the system stops |
|---|---|---|
| The lab's ASN | Each product with lot and expiration date; Electrolit in two lots | — |
| Receiving | Everything goes into quarantine (ambient, cold or controlled) | Insulin at 11 °C: "outside the 2 to 8 °C range", a refusal at the dock is recorded |
| | | Amoxil with 60 days of shelf life: refused (minimum 180) |
| Release | The quality user releases the inspections (not whoever received) | — |
| Putaway | To general, cold chain or cage depending on the class | Moving clonazepam from the cage to `A-01-01-01`: blocked as a controlled substance |
| Recall | `lot.hold` of lot M24J477 (stolen lot alert) | The held lot isn't allocated to any order |
| Orders | Two pharmacies, FEFO wave, packing and shipping | — |
| Count | Cycle count of controlled substances and insulin, no differences | — |

Users: `admin_farmacia`, `far_supervisor`, `far_operador` and `far_calidad` (who
releases the quarantine). The passwords are shown only once and must be
changed on first sign-in. The demo
turns off mandatory MFA to try it quickly; in production, leave it on.

## 5. Test it

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t farmacia"]) --> B["One day of the scenario<br/>in a test database"]
  B --> C{"Quarantine, release, blocks<br/>and balances against the ledger?"}
  C -->|yes| D(["Green"])
  C -->|no| E(["Red: says which step failed"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_far npx vitest run test/nichos.test.ts -t farmacia
```

The test "farmacia > un día" checks: everything into quarantine and everything released, one
refusal for temperature and one for short shelf life, the controlled substance block, all
orders shipped, that the held lot wasn't allocated, that the insulin
never touched an ambient location, that the refusals were recorded as
`temperature` and `short_shelf_life` discrepancies, and that the balances match
the movement ledger.

If you add the rule from 3.2, add its test in a file of its own
(`test/local-farmacia.test.ts`) with its own `createTestEnv`.

## 6. Screenshots for this industry

They come from `pnpm seed:nicho farmacia` with the botica (Drugstore) theme, on
the `capturas` branch (`farmacia/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` copies them to `docs/img/`.

| Phone: receive with temperature | Phone: pick | Desktop: custom rules |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="200" alt="Receive on a phone, pharma"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true" width="200" alt="Pick on a phone, pharma"> | ![Custom rules in pharma](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true) |
