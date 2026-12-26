<!-- fuente: docs/manuales/usuario/frio.md 15c93f893ef1 -->
# User manual · Cold storage (Cumbre Fría)

[Español](../../../manuales/usuario/frio.md) · **English** · [简体中文](../../../zh-CN/manuales/usuario/frio.md) · [日本語](../../../ja/manuales/usuario/frio.md) · [Português](../../../pt-BR/manuales/usuario/frio.md) · [Deutsch](../../../de/manuales/usuario/frio.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** how almacen-abierto runs in a cold storage warehouse (example: "Cumbre Fría"). It covers only what changes from the standard manual, such as receiving with temperature, the right cold room, variable weight, FEFO and working without a signal.
- **Go straight to:** [2. What changes](#2-what-changes-from-the-standard) · [6. Receiving with temperature](#6-receiving-with-temperature) · [9. Variable weight](#9-kilos-and-variable-weight) · [13. Exceptions](#13-exceptions-specific-to-cold-storage)

This manual shows how almacen-abierto adapts to a **cold storage warehouse for
refrigerated and frozen food**. It only explains what **changes or is added** compared
with the standard product; for everything else (signing in, floor screen, packing,
loading, corrections), follow the [standard manual](estandar.md).

> [!NOTE]
> **Cumbre Fría** is a fictional brand. The sample warehouse is **CFR · Frigorífico de
> alimentos (demo)** (food cold storage) with the **Glacier** theme (ice blue and cyan,
> geometric typeface). You load it with `pnpm seed:nicho frio`. The products are real
> (dairy, chicken and frozen foods from brands sold in Mexico), with their pack size
> according to the source; the barcodes are internal to the demo (they start with 29).

---

## Contents

1. [What it looks like](#1-what-it-looks-like)
2. [What changes from the standard](#2-what-changes-from-the-standard)
3. [Sample products](#3-sample-products)
4. [The cold rooms](#4-the-cold-rooms)
5. [A day in cold storage](#5-a-day-in-cold-storage)
6. [Receiving with temperature](#6-receiving-with-temperature)
7. [Warm frozen goods: hold and decision](#7-warm-frozen-goods-hold-and-decision)
8. [Putting away in the right cold room](#8-putting-away-in-the-right-cold-room)
9. [Kilos and variable weight](#9-kilos-and-variable-weight)
10. [Picking with FEFO and minimum shelf life by family](#10-picking-with-fefo-and-minimum-shelf-life-by-family)
11. [Shrinkage from expired goods](#11-shrinkage-from-expired-goods)
12. [Working in the cold room without a signal](#12-working-in-the-cold-room-without-a-signal)
13. [Exceptions specific to cold storage](#13-exceptions-specific-to-cold-storage)
14. [How it was set up (so you can replicate it)](#14-how-it-was-set-up-so-you-can-replicate-it)
15. [Ask an AI to adapt it to your cold storage warehouse](#15-ask-an-ai-to-adapt-it-to-your-cold-storage-warehouse)

---

## 1. What it looks like

| Sign-in | Floor menu |
|---|---|
| ![Sign-in with the Cumbre Fría brand](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/login.png?raw=true) | ![Floor menu with the Glacier theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-menu.png?raw=true) |

| Phone: menu | Phone: receive |
|---|---|
| ![Menu on a phone with the Glacier theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/menu-celular.png?raw=true) | ![Receive on a phone with the Glacier theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

> [!TIP]
> In cold rooms that fog up, or with thick gloves on, turn on **High contrast** in **My
> profile**. Administration can increase the **Font size** in **Customize** for this
> warehouse only.

Sample users: `cfr_operador`, `cfr_supervisor` and `cfr_calidad`.

---

## 2. What changes from the standard

| Topic | Standard | In cold storage |
|---|---|---|
| Temperature when receiving | Only if the item requires it. | **Every line** is received with its temperature: refrigerated **0 to 4 °C**, frozen **-30 to -15 °C**. |
| Out of range | Refuse. | Refrigerated goods **are refused** at the dock; warm frozen goods **come in on hold** to the frozen quarantine and quality decides. |
| Where it's stored | Wherever the system suggests. | Refrigerated goods only in the **REF** cold room, frozen goods only in **CON**. Never the other way around. |
| Locations | Depends on the setup. | Pallet positions with **a single item and a single lot**, so FEFO is exact. Goods are put away in empty positions. |
| Rotation | FIFO. | **FEFO**. |
| Minimum shelf life when picking | No minimum. | By family: dairy **5 days**, fresh meat **3 days**, frozen **30 days**. |
| Unit | Pieces. | Fresh chicken is handled **by the kilo**, with decimals (85.4 kg). |
| Expired goods | Adjustment. | **Shrinkage from expired goods** with the reason `CADUCIDAD`. |

---

## 3. Sample products

| SKU | Product | Pack size | Family | Unit |
|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala fresh whole milk | 1 L carton | Dairy | PZA |
| FRI-YOPLAIT-NAT-1KG | Yoplait plain stirred yogurt | 1 kg | Dairy | PZA |
| FRI-LALA-OAXACA-400 | Lala Oaxaca cheese | 400 g | Dairy | PZA |
| FRI-LALA-OAXACA-L-400 | Lala light Oaxaca cheese | 400 g | Dairy | PZA |
| FRI-BACHOCO-PECHUGA-KG | Bachoco fresh chicken breast | By the kilo | Fresh meat | **KG** |
| FRI-BACHOCO-FILETE-KG | Bachoco chicken breast fillet | By the kilo | Fresh meat | **KG** |
| FRI-LAHUERTA-COMB-500 | La Huerta mixed vegetables | 500 g bag | Frozen | PZA |
| FRI-BACHOCO-NUGGETS-500 | Bachoco chicken breast nuggets | 500 g | Frozen | PZA |
| FRI-PECHUGA-CONG-KG | Frozen boneless chicken breast | By the kilo | Frozen | **KG** |

All of them have a **lot** and an **expiration date**. The sources are in
`docs/procesos/nichos.md`, section 4.3.

---

## 4. The cold rooms

```mermaid
flowchart LR
  REC[REC-01<br/>dock with tunnel] -->|0 to 4 °C| REF[REF cold room<br/>F1-.. and F2-..<br/>refrigeration]
  REC -->|-15 °C or below| CON[CON cold room<br/>C1-..<br/>freezing]
  REC -->|warm frozen goods| CCUA[C-CUA<br/>frozen quarantine]
  CCUA -->|approved| CON
  CCUA -->|rejected| CM[C-MERMA / damaged]
  REF --> PREP[PREP-01]
  CON --> PREP
  PREP --> EMB[EMB-01]
```

| Zone | Locations | Rule |
|---|---|---|
| Refrigerated room 0 to 4 °C (REF) | F1-01-01-01 …, F2-01-01-01 … | *Refrigerated* temperature; pallet with one item and one lot. |
| Freezer room -18 °C (CON) | C1-01-01-01 … | *Frozen* temperature; pallet with one item and one lot. |
| Frozen quarantine | C-CUA | Whatever arrives warm, while quality decides. |
| Frozen shrinkage | C-MERMA | What will be destroyed, without breaking the cold chain. |
| Dock doors, staging, returns | REC-01, PREP-01, EMB-01, DEV-01 | As in the standard. |

Families:

```mermaid
flowchart TD
  R[CFR-REFRIG · Refrigerated<br/>0 to 4 °C, refuse] --> L[CFR-LACTEO · Dairy<br/>minimum shelf life 5 days]
  R --> C[CFR-CARNE · Fresh meat<br/>minimum shelf life 3 days]
  G[CFR-CONG · Frozen<br/>-30 to -15 °C, hold<br/>minimum shelf life 30 days]
```

![Locations in the cold storage warehouse](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

---

## 5. A day in cold storage

```mermaid
sequenceDiagram
  participant P as Supplier
  participant O as Operator (cfr_operador)
  participant C as Quality (cfr_calidad)
  participant S as Supervisor (cfr_supervisor)
  P->>O: Arrives with ASN (lot and expiration date)
  O->>O: Receive: temperature on every line
  Note over O: Nuggets at -12 °C: they come in on hold
  O-->>P: Refuses yogurt from another truck at 9 °C
  O->>O: Puts away: refrigerated in REF, frozen in CON
  C->>C: Nuggets with ice crystals: rejected (damaged)
  S->>S: Orders: milk, yogurt, 10.5 kg of chicken breast, vegetables
  O->>O: Picks by FEFO, the milk that expires in 3 days doesn't go out
  S->>S: Shrinkage from expired goods for that milk
  S->>O: Cycle count of the freezer room
```

---

## 6. Receiving with temperature

Base diagram: [Receive in the standard manual](estandar.md#71-receive-goods). What changes in cold storage:

```mermaid
flowchart TD
  A(["Line in Receive"]) --> B["Lot, expiration date and<br/>temperature: required"]
  B --> C{"What is it?"}
  C -->|refrigerated| D{"Between 0 and 4 °C?"}
  D -->|no| X1(["Don't receive it: Refuse<br/>at dock, 6.1"])
  D -->|yes| OK(["Received"])
  C -->|frozen| E{"At -15 °C or below?"}
  E -->|yes| OK
  E -->|no| X2(["Comes in on hold to C-CUA<br/>for a decision, 7"])
```

You receive with the [standard](estandar.md#71-receive-goods) **Receive** card. The differences:

1. **Lot** and **Expiration date** are required.
2. *Temperature °C* is required for **all** products. Measure the center of the product
   (probe thermometer in the most exposed case, near the truck's door) or read the
   recorder. For frozen goods, type the minus sign: `-20`.
3. If you forget it: *FRI-LALA-ENTERA-1L requires a temperature (range 0 to 4 °C).*

| Computer | Phone |
|---|---|
| ![Receive in cold storage](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-recibir.png?raw=true) | ![Receive on a phone, Glacier theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

### 6.1 Refrigerated goods that arrive warm: refuse them

Example from the scenario: another truck brings yogurt at **9 °C**.

1. You enter `9`.
2. You see in red: *FRI-YOPLAIT-NAT-1KG arrived at 9 °C, outside the range 0 to 4 °C. Don't
   receive it: record it as refused at the dock (receipt.refuse).*
3. Open **Refuse at dock**: item `FRI-YOPLAIT-NAT-1KG`, quantity `40`, reason
   **Temperature**, note "Arrived at 9 °C".

> [!NOTE]
> Refusing refrigerated goods above 4 °C follows NOM-251-SSA1-2009 (Mexico's standard for
> hygiene practices). Your warehouse can change the range by family or by item.

---

## 7. Warm frozen goods: hold and decision

```mermaid
flowchart LR
  A(["Frozen goods above -15 °C"]) --> B["Go into quarantine C-CUA<br/>with an inspection and a discrepancy"]
  B --> C["Quality opens a case"]
  C --> D{"Ice crystals<br/>inside the bag?"}
  D -->|yes| E(["Rejected: goes to damaged<br/>and is destroyed with evidence"])
  D -->|no| F(["Approved: put away<br/>in the CON cold room"])
```

Frozen goods above -15 °C aren't refused automatically: it may only be the outer layer.
They come in **on hold** and quality decides.

Example from the scenario: the nuggets arrive at **-12 °C**.

1. You enter `-12`. You see **Done.**: the line went **into quarantine** with an inspection
   number (INS-…), and its putaway goes to `C-CUA`.
2. The *Temperature* discrepancy and the pending inspection appear in **Receiving**.
3. Quality opens a case and checks it. If there are **ice crystals** inside the bag, it
   thawed at some point.
4. Decision (**Inspect** card or **Receiving → Reject**): **Rejected**, rejected goods go to
   **Damaged**, note "Sample with ice crystals: it had thawed".
5. If it was fine: **Approved**, and it's put away in the CON cold room.

![Receiving with the inspection of warm frozen goods](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true)

> [!WARNING]
> A product that has thawed is **not refrozen** for sale. If quality rejects it, it goes to
> damaged and is destroyed with evidence.

---

## 8. Putting away in the right cold room

Base diagram: [Put away in the standard manual](estandar.md#74-put-away). What changes:

```mermaid
flowchart LR
  A(["Scan the destination"]) --> B{"Is it the cold room for its temperature?"}
  B -->|no| X1["Red message: frozen goods in<br/>refrigeration or the other way around"]
  B -->|yes| C{"Is the position empty, or<br/>does it have the same lot?"}
  C -->|no| X2["Doesn't allow mixed lots"]
  C -->|yes| D(["Put away"])
  X1 --> A
  X2 --> A
```

You put away with the standard **Put away** or **Put away pallet** cards. The system
suggests an **empty position** in the right cold room.

Example from the scenario: the forklift operator wants to leave the frozen vegetables in
refrigeration "because it's closer to the dock":

- They scan `F2-01-01-01` and type the reason.
- In red: *FRI-LAHUERTA-COMB-500 is frozen and location F2-01-01-01 is refrigerated.*
- Nothing was moved. Take it to the suggested location in `C1-…`.

Another common message: *Location F1-01-01-01 doesn't allow mixed lots.* Each position
holds a single lot so that rotation is exact.

> [!TIP]
> Put away what arrived **first**, before you pick: every minute on the dock raises the
> temperature. The **Dock to stock** indicator in **Metrics** measures how long it takes.

---

## 9. Kilos and variable weight

```mermaid
flowchart LR
  A(["Item"]) --> B{"How is it handled?"}
  B -->|by the kilo| C["Quantity with decimals when<br/>you receive, pick and count"]
  B -->|variable-weight piece| D["Actual weight in kg as well<br/>as the quantity"]
  B -->|regular piece| E["Whole-number quantity"]
  C --> F(["The balance is kept in kilos"])
  D --> F
```

Chicken breast and fillet are handled **by the kilo** (base unit `KG`):

- When you receive, *Quantity* has decimals: `85.4`.
- When you pick, the task says how many kilos (for example `10.5`) and in *Quantity* you
  enter what the scale showed.
- In a count, *Quantity counted* is in kilos.

For products sold by the piece where each piece weighs something different (whole cheeses,
packaged cuts), your warehouse can turn on **variable weight** for the item: then you fill
in the optional step *Actual weight (kg), if variable-weight* when you receive and pick
(for all other items, you skip it).

| Pick on a computer | Pick on a phone |
|---|---|
| ![Pick in cold storage](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-surtir.png?raw=true) | ![Pick on a phone, Glacier theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-surtir.png?raw=true) |

---

## 10. Picking with FEFO and minimum shelf life by family

Base diagram: [Pick in the standard manual](estandar.md#75-pick). What changes is which lot goes out:

```mermaid
flowchart LR
  A(["Allocate"]) --> B{"Is the remaining shelf life at least<br/>the minimum for its family?"}
  B -->|no: dairy 5, meat 3,<br/>frozen 30 days| C["Not allocated:<br/>next lot"]
  C --> B
  B -->|yes| D(["The one that expires first"])
  C -.->|there's no other lot| E(["The order is short:<br/>the supervisor decides"])
```

You pick as in the [standard](estandar.md#75-pick). What changes is which lot goes out:

- Always the one that **expires first**.
- A lot doesn't go out if it has less shelf life left than the minimum for its family
  (dairy 5 days, meat 3, frozen 30). In the scenario, a lot of milk that expires in 3 days
  **isn't allocated**: the system takes the next lot.

The sample orders (Tienda Lomas and Cocina Industrial Sur) include milk, yogurt, chicken
breast by the kilo and vegetables in the same wave. The system doesn't combine frozen and
refrigerated goods when it suggests boxes.

---

## 11. Shrinkage from expired goods

```mermaid
flowchart TD
  A(["Lot that can't go out anymore"]) --> B{"Was the expiration date<br/>entered correctly?"}
  B -->|no| C(["inventory.lot_update:<br/>it's a correction, not shrinkage"])
  B -->|yes| D["inventory.adjust: shrinkage,<br/>CADUCIDAD, negative delta"]
  D --> E["Dry run, then Run"]
  E --> F{"Is it over the threshold?"}
  F -->|yes| G["Pending approval"]
  F -->|no| H(["Shrinkage recorded"])
  G --> H
```

What can't go out anymore is written off as **shrinkage**, not as an error.

1. The supervisor finds the balance in **Inventory** (in the example, milk lot `LECHE-ANT`
   in `F1-01-01-01`, 48 pieces).
2. They go to **Commands → inventory.adjust** and fill in: warehouse `CFR`, location, SKU,
   lot, **delta** `-48`, **category** `shrinkage`, **reasonCode** `CADUCIDAD`, note
   "Expires in 3 days; the customer requires at least 5 days of shelf life".
3. **Dry run (no save)**, check it, and **Run**. If it's over the threshold, it waits for
   approval.

> [!IMPORTANT]
> Shrinkage is a real loss: you can see it in **Metrics → Adjustments by type**. A lot
> that hasn't expired yet is also shrinkage if it no longer meets the minimum shelf life and
> can't go out. If the expiration date was simply entered wrong, it isn't shrinkage: correct the
> date with `inventory.lot_update` (see
> [standard manual, section 13](estandar.md#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage)).

---

## 12. Working in the cold room without a signal

Base diagram: [No network in the standard manual](estandar.md#122-no-network-and-sync-conflicts). In the cold room:

```mermaid
flowchart LR
  A(["With a signal: take your tasks"]) --> B["Go into the cold room"]
  B --> C["Pick or count: it's saved"]
  C --> D["Come out: it's sent on its own"]
  D --> E(["The cloud clears"])
  B -.->|you didn't take tasks beforehand| X["Without a signal there are no new tasks"]
```

Wi-Fi often fails inside cold rooms. The terminal keeps working with the saved tasks (see
[standard manual, 12.2](estandar.md#122-no-network-and-sync-conflicts)):

1. Take your tasks **before** you go into the cold room (with a signal).
2. Inside, pick or count as usual; you'll see *No signal: saved and will be sent
   automatically when back online.*
3. When you come out, the cloud at the top clears on its own.

| Count on a computer | Count on a phone |
|---|---|
| ![Count in cold storage](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-contar.png?raw=true) | ![Count on a phone, Glacier theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true) |

---

## 13. Exceptions specific to cold storage

| This happened | Message or sign | What you do |
|---|---|---|
| Refrigerated goods above 4 °C | *…arrived at 9 °C, outside the range 0 to 4 °C. Don't receive it…* | Refuse at dock, reason **Temperature**. |
| Frozen goods above -15 °C | They go into quarantine (`C-CUA`) | Quality checks for ice crystals and decides. |
| Frozen goods into refrigeration (or the other way around) | *…is frozen and location … is refrigerated.* | Put them away in the right cold room. |
| Two lots in one position | *Location … doesn't allow mixed lots.* | Use another empty position. |
| Lot with too little shelf life for the customer | Not allocated; another lot is taken | If there's no other, the order is short and the supervisor decides. |
| Expired product in the cold room | — | Shrinkage with `inventory.adjust`, `shrinkage`, `CADUCIDAD`. |
| A cold room breaks down | — | Hold each affected position by **Location** in **Counts and control → Holds** while quality checks it. |
| Kilos entered wrong | — | Correct with `movement.correct` (it's human error, not shrinkage). |

> [!NOTE]
> Today the system doesn't read temperature sensors in the cold rooms, and it can't put an
> entire zone on hold in a single step; see what's still pending in
> `docs/procesos/nichos.md`.

---

## 14. How it was set up (so you can replicate it)

| Rule | Setting | Level | Value |
|---|---|---|---|
| Rotation | `outbound.allocation_strategy` | warehouse CFR | `FEFO` |
| Putaway in empty positions | `inbound.putaway_strategy` | warehouse CFR | `empty_location` |
| Zones by family | `inbound.putaway_zone_codes` | family | Refrigerated `REF`, Frozen `CON` |
| Refrigerated range | `inbound.temperature_range_c` | CFR-REFRIG | 0 to 4 |
| Refrigerated action | `inbound.temperature_out_of_range_action` | CFR-REFRIG | `reject` |
| Frozen range | `inbound.temperature_range_c` | CFR-CONG | -30 to -15 |
| Frozen action | `inbound.temperature_out_of_range_action` | CFR-CONG | `quarantine` |
| Minimum shelf life | `outbound.min_remaining_shelf_life_days` | Dairy / Meat / Frozen | 5 / 3 / 30 |
| Theme | `ui.theme` | warehouse CFR | Glacier, "Cumbre Fría" |

The positions were generated by range as single-pallet positions, with a temperature class
and no mixing of items or lots. Custom rules that are useful here (see the
[custom rules manual](../../../manual-reglas-propias.md)): "Temperature required for
refrigerated goods" and "Don't mix two classes in the same location" (raw and cooked).

---

## 15. Ask an AI to adapt it to your cold storage warehouse

```text
Here are the standard manual for almacen-abierto and the cold storage one.
Adapt it to my warehouse: a contract ice cream manufacturer with one cold room
at -25 °C, a freezing tunnel and a refrigerated dock. My products: vanilla ice
cream in 10 L tubs, ice pops in cases of 24, chocolate cones in cases of 12.
Use only the manual's buttons and messages. Change the temperature ranges and
the minimum shelf life to what applies to ice cream, and at the end list the
settings and custom rules I would have to create, step by step.
```

For everything else, follow the [standard manual](estandar.md).
