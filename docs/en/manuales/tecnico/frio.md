<!-- fuente: docs/manuales/tecnico/frio.md 5e110bfdd4c4 -->
# Industry technical manual · Cold chain (food cold storage)

[Español](../../../manuales/tecnico/frio.md) · **English** · [简体中文](../../../zh-CN/manuales/tecnico/frio.md) · [日本語](../../../ja/manuales/tecnico/frio.md) · [Português](../../../pt-BR/manuales/tecnico/frio.md) · [Deutsch](../../../de/manuales/tecnico/frio.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

How almacen-abierto is adapted to a cold storage facility with a refrigeration chamber and a
freezer chamber: what was configured without programming, which integration and which code
would be needed and how to seed and test the scenario. Read the
[standard technical manual](estandar.md) first. The process, the standard (NOM-251-SSA1-2009, Mexico's food hygiene standard)
and the sources are in [docs/procesos/nichos.md, section 3.2](../../procesos/nichos.md#32-refrigerated-and-frozen-food-cold-chain).

The **Cumbre Fría** brand, the customers, lots and quantities are fictional; the
products are real (public brand and pack size, source in
`src/demo/nichos/productos.ts`).

| Receiving with temperature per line | Inventory per chamber |
|---|---|
| ![Receiving at the cold storage](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true) | ![Cold storage inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) |

## 1. What the industry needs and how the system covers it

| Need | How it's covered | Type |
|---|---|---|
| Two chambers: refrigeration 0 to 4 °C and freezing -18 °C or below | Zones `REF` and `CON` with `temperatureClass` refrigerated and frozen locations | data |
| A frozen item never goes to refrigeration or the other way around | Temperature validation in `core/location-rules.ts` on every movement, even with an exception reason | core |
| Warm dairy and meat are refused at the dock | `inbound.temperature_range_c {0,4}` and `action = reject` on the `CFR-REFRIG` class | setting per class |
| A warm frozen item comes in on hold and quality decides | `inbound.temperature_range_c {-30,-15}` and `action = quarantine` on `CFR-CONG`; decision with `receipt.inspection_decide` | setting per class |
| FEFO with a different minimum shelf life per family | `outbound.allocation_strategy = FEFO` (warehouse); `outbound.min_remaining_shelf_life_days` 5 dairy, 3 meat, 30 frozen | setting per class |
| One lot per pallet so FEFO is exact | `allowMixedItems: false`, `allowMixedLots: false` on the positions | data |
| Fresh chicken by the kilo | Base unit `KG` with decimal quantities; actual weight with `actualWeightKg` | core |
| Shrinkage due to expiration, with a reason | `inventory.adjust` with `category: shrinkage` and `reasonCode: CADUCIDAD` | core |
| Raw kept apart from cooked | Storage groups and compatibility matrix (see 2.3) | data |
| Continuous chamber temperature log | Missing: sensor integration (see 3.1) | to be programmed |
| Time out of the cold at the dock | Missing (see 3.2) | to be programmed |

## 2. What was configured (without programming)

Source: `apps/server/src/demo/nichos/frio.ts`, with commands only.

### 2.1 Zones and locations

| Zone | Code | Locations | Attributes |
|---|---|---|---|
| Refrigeration chamber 0 to 4 °C | `REF` | aisles F1 and F2, 2 levels, 2 positions | `kind: pallet_single`, `refrigerated`, one item and one lot |
| Freezer chamber -18 °C | `CON` | aisle C1 + `C-CUA` (frozen quarantine) + `C-MERMA` | `frozen`, one item and one lot |

The frozen quarantine and shrinkage locations are **inside** the chamber: a
held product still needs cold.

### 2.2 Families and settings

Classes: `CFR-REFRIG` Refrigerated, with children `CFR-LACTEO` Dairy and
`CFR-CARNE` Fresh meat; `CFR-CONG` Frozen.

| Setting | Level | Value |
|---|---|---|
| `outbound.allocation_strategy` | CFR warehouse | `FEFO` |
| `inbound.putaway_strategy` | CFR warehouse | `["empty_location"]` (pallet to an empty position) |
| `inbound.putaway_zone_codes` | CFR-REFRIG / CFR-CONG class | `["REF"]` / `["CON"]` |
| `inbound.temperature_range_c` | CFR-REFRIG class | `{"min":0,"max":4}` |
| `inbound.temperature_out_of_range_action` | CFR-REFRIG class | `reject` |
| `inbound.temperature_range_c` | CFR-CONG class | `{"min":-30,"max":-15}` |
| `inbound.temperature_out_of_range_action` | CFR-CONG class | `quarantine` |
| `outbound.min_remaining_shelf_life_days` | CFR-LACTEO / CFR-CARNE / CFR-CONG | 5 / 3 / 30 |
| `ui.theme` | CFR warehouse | preset `glaciar` |

The same setting with two values on two classes is what makes yogurt at
9 °C get refused and nuggets at -12 °C come in on hold: the business difference
lives in the configuration, not in the code.

### 2.3 Raw and cooked don't mix (storage rules)

The base scenario doesn't seed it; it's added like this (the **Storage
rules** screen or through the API):

```text
storage_group.create  { code: "CRUDO",  name: "Cárnico crudo",  category: "food_safety", preferredZoneCodes: ["REF"] }
storage_group.create  { code: "COCIDO", name: "Listo para comer", category: "food_safety" }
storage_group.assign  { groupCode: "CRUDO",  targetKind: "item_class", targetCode: "CFR-CARNE" }
storage_group.assign  { groupCode: "COCIDO", targetKind: "item", targetCode: "FRI-BACHOCO-NUGGETS-500" }
storage_group.rule_set { groupA: "CRUDO", groupB: "COCIDO", separation: "below", warehouseCode: "CFR",
                         note: "Lo listo para comer siempre arriba de lo crudo (goteo)" }
```

(The groups are "raw meat" and "ready to eat"; the note says ready-to-eat goes
always above raw, because of drips.)

`separation` accepts `location`, `adjacent`, `aisle`, `zone` and `below` (group A always below group B). It's
checked by `applyMovement` on every movement, like temperature.

### 2.4 Useful custom rules in cold storage

- Template `temperatura_al_recibir` (`receive.validate`): requires entering the
  temperature of every refrigerated or frozen item, even if its class doesn't
  have a range.
- JSON rule "if the truck arrived warm, the whole receipt goes to quarantine":
  today the range is checked per line; for the whole vehicle you need the
  truck's reading. It can be requested with `require_field` in `receive.validate`
  (`data.temp_caja_c`) and block or require approval above 4 °C:

```json
{
  "code": "CFR-CAJA-CALIENTE", "name": "Caja del camión arriba de 4 °C", "hook": "receive.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] },
    "then": [{ "action": "require_field", "field": "data.temp_caja_c", "label": "Temperatura de la caja del camión (°C)" }]
  }
}
```

  Comparing that reading against 4 °C and sending the line to quarantine is a rule in
  code (JSON doesn't compare an entered value against a number and change the
  destination); see 3.2.

## 3. What would need to be programmed

### 3.1 Continuous chamber monitoring

Proposal (not programmed; the dotted arrows are what's missing):

```mermaid
flowchart LR
  S(["Sensor or gateway"]) -.->|signed lectura@1 message| A["Integrations inbox"]
  A -.-> B["camera.reading_record"]
  B -.-> C[("wms.camera_reading")]
  B -.->|out of range| D["camera.out_of_range event"]
  D -.-> E["onEvents subscriber:<br/>hold the zone and notify"]
  C -.-> F(["Chart per chamber"])
```

Today temperature is measured on receiving. A chamber that warms up at night
affects everything it holds. What would be needed, with the system's pieces:

1. **Migration** `NNN_lecturas_camara.sql` with `wms.camera_reading` (zone,
   sensor, date, °C), protected, immutable and with RLS. The full SQL is in
   the [standard manual, 17.5](estandar.md#175-a-migration).
2. **Command** `camera.reading_record { warehouseCode, zoneCode, sensorCode, readAt, celsius }`
   that inserts the reading and, if it falls outside the zone's range (a new
   `camera.range_c` setting per zone, for example `{min:-25,max:-18}` in CON),
   emits `camera.out_of_range`.
3. **Sensor integration**: Wi-Fi data loggers or a gateway
   send each reading to the inbox, an endpoint with its API key limited
   to `camera.reading_record` and a mapping:

```text
apikey.create   { name: "sensores", permissions: ["camera.reading_record"] }
endpoint.create { code: "SENSORES", name: "Sensores de cámaras", secretEnv: "SENSORES_SECRET", apiKeyName: "sensores" }
mapping.publish { endpointCode: "SENSORES", messageType: "lectura@1", targetCommand: "camera.reading_record",
                  mapping: { "fields": { "warehouseCode": { "const": "CFR" }, "zoneCode": "$.camara",
                                         "sensorCode": "$.sensor", "readAt": "$.fecha",
                                         "celsius": { "path": "$.temp", "type": "number" } } } }
```

   Each message carries `X-Almacen-Message-Id` (sensor + date), so a resend
   from the gateway doesn't duplicate the reading.
4. **Reaction**: an `onEvents` subscriber that, on a sustained `camera.out_of_range`
   (for example three readings in a row), enqueues a job that calls
   `camera.excursion_hold` (example in the [standard manual, 17.1](estandar.md#171-a-command))
   to hold that chamber's lots until quality decides, and notifies
   by webhook.
5. **Screen**: a chart per chamber in Metrics or a page of its own, and the
   route in `pantallas.spec.ts`.

Until that exists, the honest recommendation is to keep the log in the
data logger manufacturer's system and, on an excursion, hold the
lots with `lot.hold`.

### 3.2 Time out of the cold and the truck's box

Proposal (rule in code, not turned on):

```mermaid
flowchart LR
  A(["receive.validate"]) --> B{"Does it have data.temp_caja_c?"}
  B -->|no| C["require_field: temperature<br/>of the truck's box"]
  B -->|yes| D{"Above the limit?"}
  D -->|yes| E(["Warning or approval"])
  D -->|no| F(["Continues"])
```

- Store on the receipt the temperature of the truck's box and the time the
  door was opened (a custom field on `receipt` works for
  capturing them without programming).
- A rule in code in `receive.validate` that reads `data.temp_caja_c` and, above
  the limit, returns `require_approval` (quality decides) instead of blocking.
- Measure the time between receiving and putting away each cold pallet (the
  `receive` and `putaway` movements already have a time) and act with
  `task.assign`/`set_priority` so cold putaway goes first:

```json
{
  "code": "CFR-FRIO-PRIMERO", "name": "Acomodar lo frío primero", "hook": "task.assign",
  "definition": {
    "when": { "all": [{ "field": "task.kind", "op": "eq", "value": "putaway" },
                      { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] }] },
    "then": [{ "action": "set_priority", "value": 5 }]
  }
}
```

  This last one already works today without programming.

### 3.3 Weight in the balance

The actual weight of each movement is stored in `actual_weight_kg`, but the balance
stays in pieces or in kilos depending on the base unit. For variable-weight
products sold by the piece (a wheel of cheese, a pork leg) what's missing is keeping the
accumulated weight per balance (see [docs/procesos/ubicaciones.md](../../procesos/ubicaciones.md)).

## 4. Seed the scenario

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Migration with milk about to expire"]
  B --> C["Receiving with temperature per line"]
  C --> D["Putaway, decision, FEFO orders,<br/>shrinkage and count"]
  D --> E(["Summary of steps and exceptions"])
  C -.->|nuggets at -12 °C held,<br/>yogurt at 9 °C refused| X["Exceptions"]
```

```bash
pnpm seed:nicho frio                 # NICHO-FRIO organization
pnpm seed:nicho frio -- --completo   # 8 racks per aisle, 30 orders, 8 pallets per line
```

Users: `admin_frio`, `cfr_supervisor`, `cfr_operador` and `cfr_calidad`; the
passwords are printed once and must be changed on first sign-in.

| Step of the day | What happens | Exception the system stops or resolves |
|---|---|---|
| Start by migration | A lot of milk `LECHE-ANT` that expires in 3 days, loaded with `inventory.load` | — |
| Receiving | Temperature per line (3 °C refrigerated, -20 °C frozen) | Nuggets at -12 °C: they come in on hold to `C-CUA` |
| | | Yogurt at 9 °C: "outside the 0 to 4 °C range", refusal at the dock |
| Putaway | Pallet to an empty position in its chamber | Frozen vegetables to `F2-01-01-01` (refrigeration) with a reason: blocked anyway |
| Decision | Quality rejects the nuggets (ice crystals) and they move to damaged | — |
| Orders | Milk, yogurt, chicken breast by the kilo (10.5 kg) and vegetables; FEFO wave | The milk with 3 days isn't allocated (dairy requires 5) |
| Shrinkage | The milk is adjusted for expiration with reason `CADUCIDAD` | — |
| Count | Cycle count of frozen goods | — |

## 5. Test it

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t cadena fría"]) --> B["One day of the scenario"]
  B --> C{"Hold, refusal, shrinkage,<br/>FEFO and kilos right?"}
  C -->|yes| D(["Green"])
  C -->|no| E(["Red with the step that failed"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_frio npx vitest run test/nichos.test.ts -t "cadena fría"
```

"cadena fría > un día" checks one hold and one refusal for temperature, the
block of a frozen item in refrigeration, the quality decision, one shrinkage (category
`shrinkage`), that the milk about to expire wasn't allocated, that the chicken was picked with
decimals (10.5 kg per order) and that the balances match the ledger.

For the sensor integration (3.1), the natural test is in
`test/integrations.test.ts`: send the same message twice and check there's a single
reading; send one out of range and check the event.

## 6. Screenshots for this industry

They come from `pnpm seed:nicho frio` with the glaciar (Glacier) theme, on
the `capturas` branch (`frio/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` copies them to `docs/img/`.

| Phone: receive with temperature | Phone: count | Desktop: settings per class |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="200" alt="Receive on a phone, cold storage"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true" width="200" alt="Count on a phone, cold storage"> | ![Cold storage settings](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true) |
