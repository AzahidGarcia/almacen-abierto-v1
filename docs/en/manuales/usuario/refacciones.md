<!-- fuente: docs/manuales/usuario/refacciones.md 6bef6700d530 -->
# User manual · Spare parts (El Pistón)

[Español](../../../manuales/usuario/refacciones.md) · **English** · [简体中文](../../../zh-CN/manuales/usuario/refacciones.md) · [日本語](../../../ja/manuales/usuario/refacciones.md) · [Português](../../../pt-BR/manuales/usuario/refacciones.md) · [Deutsch](../../../de/manuales/usuario/refacciones.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

This manual shows how almacen-abierto adapts to an **auto parts distributor**: lots of
small parts, tires, vehicle batteries (hazardous goods) and cores (used batteries that
repair shops send back for credit). It only explains what **changes or is added** compared
with the standard product; for everything else, follow the
[standard manual](estandar.md).

> [!NOTE]
> **El Pistón** is a fictional brand. The sample warehouse is **REF · Distribuidora de
> refacciones (demo)** (auto parts distributor) with the **Workshop** theme (steel gray and
> safety yellow, a condensed typeface and compact screens for quick reading on the
> scanner). You load it with `pnpm seed:nicho refacciones`. The products are real (LTH
> batteries, NGK spark plugs, Nissan brake pads, FRAM filter, Michelin tire); the barcodes
> are internal to the demo (they start with 29).

---

## Contents

1. [What it looks like](#1-what-it-looks-like)
2. [What changes from the standard](#2-what-changes-from-the-standard)
3. [Sample products](#3-sample-products)
4. [The warehouse](#4-the-warehouse)
5. [A day at the distributor](#5-a-day-at-the-distributor)
6. [Receiving: the lot is the manufacturing date](#6-receiving-the-lot-is-the-manufacturing-date)
7. [Batteries: only in the corrosives zone](#7-batteries-only-in-the-corrosives-zone)
8. [Picking and shipping with a shortage](#8-picking-and-shipping-with-a-shortage)
9. [Cores: receiving them and returning them to the manufacturer](#9-cores-receiving-them-and-returning-them-to-the-manufacturer)
10. [Exceptions specific to spare parts](#10-exceptions-specific-to-spare-parts)
11. [How it was set up (so you can replicate it)](#11-how-it-was-set-up-so-you-can-replicate-it)

---

## 1. What it looks like

| Sign-in | Floor menu |
|---|---|
| ![Sign-in with the El Pistón brand](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/login.png?raw=true) | ![Floor menu with the Workshop theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-menu.png?raw=true) |

| Phone: menu | Phone: pick |
|---|---|
| ![Menu on a phone with the Workshop theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/menu-celular.png?raw=true) | ![Pick on a phone with the Workshop theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

Sample users: `ref_operador`, `ref_supervisor` and `ref_calidad`.

---

## 2. What changes from the standard

| Topic | Standard | In spare parts |
|---|---|---|
| Lot | Depends on the item. | **Everything** is tracked by lot: the lot is the **manufacturing date** (for tires, the week and year from the DOT code). |
| Rotation | FIFO. | **FIFO by manufacturing date**: an old battery loses its charge, and a tire ages even if it's never used. |
| Hazardous goods | Depends on the setup. | Batteries (class 8, corrosive) only go in locations **approved for hazardous goods**, away from flammables and aerosols. |
| Capacity | Depends on the setup. | Tire rack: **8 tires per position**; battery shelving: **300 kg per position**. |
| Shortage when picking | Shortage decision. | It doesn't stop the order: what's there is shipped (**partial shipment**). |
| Returns | Customer RMA. | In addition, repair shops send back the **core** (used battery) so it can be returned to the manufacturer. |

---

## 3. Sample products

| SKU | Product | Pack size | What matters |
|---|---|---|---|
| REF-LTH-24F-710 | LTH battery L-24F-710 AGM 12 V 70 Ah | Each, 16.77 kg, 27.8 × 17.4 × 21.9 cm | Class 8 (corrosive). |
| REF-LTH-47-660 | LTH battery L-47(LN2)-660 AGM 12 V 60 Ah | Each, 17.35 kg | Class 8. |
| REF-LTH-24R-530 | LTH battery L-24R-530 | Each, 17.37 kg | Class 8. |
| REF-NGK-BKR6E11 | NGK spark plug BKR6E-11 | Each, 46 g | Small part. |
| REF-NGK-IZFR6B | NGK iridium spark plug IZFR6B | Each, 49 g | Small part. |
| REF-NIS-410602581R | Nissan front brake pads 410602581R | Set, 1.26 kg | Small part. |
| REF-NIS-41060ZC025 | Nissan disc brake pad set 41060ZC025 | Set, 2.22 kg | Small part. |
| REF-FRAM-PH3593A | FRAM Extra Guard oil filter PH3593A | Each | Small part. |
| REF-MICH-2055516-P4 | Michelin Primacy 4 205/55 R16 91W | Each, 63.2 cm diameter × 20.5 cm | Lot = DOT code. |
| REF-CASCO-ACUM | Used battery core | Each, 16 kg for reference | Core to return to the manufacturer. |

---

## 4. The warehouse

```mermaid
flowchart LR
  REC[REC-01<br/>dock] --> CHI[CHI: A-..<br/>small parts on shelving]
  REC --> LLA[LLA: L-..<br/>tire rack, 8 per position]
  REC --> BAT[BAT: B-..<br/>batteries, approved for class 8<br/>300 kg per position]
  TALLER[Repair shop returns a core] --> CAS[CASCOS-01<br/>floor, approved for class 8]
  CAS -->|return to supplier| EMB[EMB-01]
  CHI --> PREP[PREP-01]
  LLA --> PREP
  BAT --> PREP
  PREP --> EMB
```

![Locations at the auto parts distributor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

---

## 5. A day at the distributor

1. The wholesaler arrives with a notice: spark plugs, brake pads, filter, tires and
   batteries.
2. Everything is received with its manufacturing lot, and each family is put away in its
   zone. A battery that someone tried to leave with the small parts is rejected.
3. Orders come in from Taller Norte, Taller Sur and Flotilla Centro.
4. When picking, the brake pads aren't in their slot: a shortage is reported and the order
   goes out partial.
5. The shop that bought the battery sends back the old one as a core; it's received and
   returned to the manufacturer for a credit note.
6. Count of tires and batteries (high value).

---

## 6. Receiving: the lot is the manufacturing date

Base diagram: [Receive in the standard manual](estandar.md#71-receive-goods). What changes:

```mermaid
flowchart LR
  A(["Line in Receive"]) --> B{"Which item?"}
  B -->|tire| C["Lot: week and year from the DOT code"]
  B -->|other| D["Lot: manufacturing date"]
  C --> E["Expiration date: not asked"]
  D --> E
  E --> F(["Received"])
  A -.->|no lot| X["It's tracked by lot:<br/>enter the lot"]
```

With the [standard](estandar.md#71-receive-goods) **Receive** card:

- *Lot*: required. Type the manufacturing date shown on the label (in the example,
  `F20261119` for November 19, 2026). For tires, the last four digits of the DOT code on the
  sidewall (week and year: `4726` is week 47 of 2026). The demo's notice uses
  `DOT126`, a sample lot that doesn't follow that format.
- *Expiration date*: doesn't apply, so the step doesn't appear (you only see it offline; tap
  **Skip** there).

| Computer | Phone |
|---|---|
| ![Receive at the distributor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-recibir.png?raw=true) | ![Receive on a phone, Workshop theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-recibir.png?raw=true) |

---

## 7. Batteries: only in the corrosives zone

```mermaid
flowchart TD
  A(["Destination of a battery"]) --> B{"Is the location approved<br/>for hazardous goods?"}
  B -->|no| X1["Red message: class 8, and the location<br/>isn't approved"]
  B -->|yes| C{"Can it take the weight?"}
  C -->|no| X2["It would hold more than 300 kg"]
  C -->|yes| D{"Is there class 3 or 2.1<br/>in the location?"}
  D -->|yes| X3["Incompatible: keep them apart"]
  D -->|no| E(["Put away in B-…"])
  X1 --> A
  X2 --> A
  X3 --> A
```

Batteries contain acid (class 8). They're only stored in locations marked as **approved for
hazardous goods** (`B-…` and `CASCOS-01`).

Example from the scenario: the forklift operator wants to leave one with the small parts
"because there's no room in batteries":

- They scan `A-01-01-01` and give the reason.
- In red: *REF-LTH-24F-710 is hazardous (class 8) and location A-01-01-01 isn't marked as
  approved for hazardous goods.*
- Take it to the suggested location in `B-…`, or tell the supervisor if there really is no
  room.

Other messages in this zone:

- *Location B-01-01-01 can't take the weight: it would hold 301.86 kg of 300 kg.* (17
  batteries of 16.77 kg fit; the 18th doesn't).
- If flammable additives (class 3) or aerosols (class 2.1) come in: *… (class 8) is
  incompatible with … (class 3), which is already in …*. The segregation table is already
  loaded.

> [!WARNING]
> A leaking battery is handled as a **Damaged item**: don't move it without gloves or leave
> it on an ordinary shelf.

---

## 8. Picking and shipping with a shortage

Base diagram: [Pick in the standard manual](estandar.md#75-pick). What changes with a shortage:

```mermaid
flowchart TD
  A(["Task with the oldest lot"]) --> B{"Is it in the slot?"}
  B -->|yes| C(["Pick as usual"])
  B -->|no| D["Report shortage: 0"]
  D --> E{"Is there another location?"}
  E -->|yes| F(["It's reassigned"])
  E -->|no| G["Short line, and a count of the slot"]
  G --> H{"Was a partial shipment agreed?"}
  H -->|yes| I(["shipment.ship with allowPartial"])
  H -->|no| J(["The order waits: it isn't complete"])
```

You pick with the [standard](estandar.md#75-pick) **Pick** card. The task has the oldest lot
(FIFO by manufacturing date).

Example from the scenario: the brake pads aren't in their slot.

1. In the task, **Report shortage**.
2. *How many pieces did you find in A-…?*: `0`.
3. The system looks for another location; if there isn't one, the line is short and it
   requests a count of that slot.

The order stays **in picking** (incomplete), so the **Ship** button doesn't appear in
**Orders**. The supervisor ships what's there from **Commands → shipment.ship** with the
order and **allowPartial** turned on. Without that, you see *Order … isn't complete. Use
"partial shipment" if that's what was agreed.*

| Computer | Phone |
|---|---|
| ![Pick at the distributor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-surtir.png?raw=true) | ![Pick on a phone, Workshop theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

---

## 9. Cores: receiving them and returning them to the manufacturer

```mermaid
flowchart LR
  A(["Blind receiving of cores"]) --> B["Put away in CASCOS-01"]
  B --> C["Supervisor: rtv.create"]
  C --> D["Operator: rtv.pick to EMB-01"]
  D --> E(["Supervisor: Ship the<br/>return to supplier"])
```

1. **Receive** without a notice or an order (tap **Skip** on both: it's blind receiving):
   item `REF-CASCO-ACUM` and quantity.
2. **Put away** in `CASCOS-01` (floor, approved for corrosives).
3. The supervisor creates the return to the manufacturer in **Commands → rtv.create**
   (supplier, reason "Core return for credit", lines).
4. The operator picks it with `rtv.pick` (location, item, quantity and staging `EMB-01`).
5. The supervisor ships it in **Returns → Returns to supplier → Ship**.

---

## 10. Exceptions specific to spare parts

| This happened | Message or sign | What you do |
|---|---|---|
| Battery outside the approved zone | *… is hazardous (class 8) and location … isn't marked as approved…* | Take it to `B-…`. |
| Overloaded position | *Location … can't take the weight: it would hold … of 300 kg.* | Use another position. |
| Tire rack full | *Location … doesn't have enough capacity: 8 of 8 units are in use…* | Another position. |
| Corrosive next to a flammable | *… is incompatible with …* | Keep them apart. |
| Shortage when picking | — | **Report shortage**; partial shipment. |
| Lot not entered | *… is tracked by lot: enter the lot.* | Enter the manufacturing date. |
| Leaking battery | — | **Damaged item**; handle it with protective equipment. |

---

## 11. How it was set up (so you can replicate it)

| Rule | Setting or data | Level | Value |
|---|---|---|---|
| Rotation | `outbound.allocation_strategy` | warehouse REF | `FIFO` |
| Hazardous goods in an approved location | `location.hazmat_requires_approved_location` | warehouse REF | `true` |
| Zones by family | `inbound.putaway_zone_codes` | family | Small parts `CHI`, Tires `LLA`, Batteries and Cores `BAT` |
| Segregation | Incompatibility table | organization | 8 with 3 and 8 with 2.1: by location |
| Capacity | Locations | LLA / BAT | 8 units / 300 kg per position and approved for hazardous goods |
| Theme | `ui.theme` | warehouse REF | Workshop, "El Pistón" |

For the rule "heavy items go at the bottom" (batteries and tires on the lower levels), use the
**Heavy items go at the bottom** template from the
[custom rules manual](../../../manual-reglas-propias.md), which includes a complete spare parts
example.

For everything else, follow the [standard manual](estandar.md).
