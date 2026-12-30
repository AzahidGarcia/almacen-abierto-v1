<!-- fuente: docs/manuales/usuario/moda.md 0742ffb8fb04 -->
# User manual · Fashion and e-commerce (Paso Firme)

[Español](../../../manuales/usuario/moda.md) · **English** · [简体中文](../../../zh-CN/manuales/usuario/moda.md) · [日本語](../../../ja/manuales/usuario/moda.md) · [Português](../../../pt-BR/manuales/usuario/moda.md) · [Deutsch](../../../de/manuales/usuario/moda.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** how almacen-abierto runs in an e-commerce center for shoes and clothing (example: "Paso Firme"). It covers only what changes from the standard manual, such as picking and packing piece by piece, and returns with size exchanges.
- **Go straight to:** [2. What changes](#2-what-changes-from-the-standard) · [7. Picking piece by piece](#7-picking-piece-by-piece) · [9. Returns and size exchanges](#9-returns-and-size-exchanges) · [11. Exceptions](#11-exceptions-specific-to-fashion)

This manual shows how almacen-abierto adapts to an **e-commerce center for shoes and
clothing**: many orders of one or two pieces, one SKU per size, piece-by-piece packing and
a lot of returns. It only explains what **changes or is added** compared with the standard
product; for everything else, follow the [standard manual](estandar.md).

> [!NOTE]
> **Paso Firme** is a fictional brand. The sample warehouse is **MOD · Centro de
> e-commerce de moda (demo)** (fashion e-commerce center) with the **Runway** theme (plum
> and coral on ivory, geometric typeface). You load it with `pnpm seed:nicho moda`. The
> products (Flexi and Quirelli shoes, Levi's 501 jeans) are real, with their style, color
> and size taken from the brand's online store; the barcodes are internal to the demo
> (they start with 29).

---

## Contents

1. [What it looks like](#1-what-it-looks-like)
2. [What changes from the standard](#2-what-changes-from-the-standard)
3. [Sample products and sizes](#3-sample-products-and-sizes)
4. [The warehouse: slots and reserve](#4-the-warehouse-slots-and-reserve)
5. [A day of e-commerce](#5-a-day-of-e-commerce)
6. [Receiving the season](#6-receiving-the-season)
7. [Picking piece by piece](#7-picking-piece-by-piece)
8. [Packing piece by piece](#8-packing-piece-by-piece)
9. [Returns and size exchanges](#9-returns-and-size-exchanges)
10. [Counting a size run](#10-counting-a-size-run)
11. [Exceptions specific to fashion](#11-exceptions-specific-to-fashion)
12. [How it was set up (so you can replicate it)](#12-how-it-was-set-up-so-you-can-replicate-it)
13. [Ask an AI to adapt it to your store](#13-ask-an-ai-to-adapt-it-to-your-store)

---

## 1. What it looks like

| Sign-in | Floor menu |
|---|---|
| ![Sign-in with the Paso Firme brand](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/login.png?raw=true) | ![Floor menu with the Runway theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-menu.png?raw=true) |

| Phone: menu | Phone: pick |
|---|---|
| ![Menu on a phone with the Runway theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/menu-celular.png?raw=true) | ![Pick on a phone with the Runway theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

Sample users: `mod_operador`, `mod_supervisor` and `mod_calidad`.

---

## 2. What changes from the standard

| Topic | Standard | In fashion and e-commerce |
|---|---|---|
| Item | One SKU per product. | One SKU per **style + color + size** (the matrix). Style 415306 in brown is 11 SKUs. |
| Item data | Description. | Attributes: **style**, **color**, **size**, **width**, **upper**, **season**. |
| Orders | Several lines, full cases. | Many orders of **one or two pieces**, each going to an end customer with an address. |
| Locations | Depends on the setup. | **One SKU per slot** in picking (so sizes don't get mixed up) and a reserve in master cases. |
| Packing | Optional, with a quantity. | **Required, and piece by piece**: each scan is one piece. |
| Shipping box | Any. | Catalog: **ECO-ZAP** (one pair) and **ECO-MED** (medium). |
| Returns | Occasional. | High (for clothing sold online, around one in four); **30-day** window. |
| Lot and expiration date | Depends on the item. | Doesn't apply. |

---

## 3. Sample products and sizes

**The size run for style 415306** (Flexi, men's casual sneaker, brown, EEE width, synthetic
upper, one pair per box; sizes are Mexican):

| Size | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SKU `MOD-FX-415306-CAF-` | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |

Other items (size 27 as the example):

| SKU | Product | Pack size |
|---|---|---|
| MOD-FX-415307-CAF-27 | Flexi slip-on sneaker 415307 brown | One pair per box |
| MOD-FX-419801-NEG-27 | Flexi casual sneaker 419801 black | One pair per box |
| MOD-FX-421503-NEG-27 | Flexi leather smart-casual slip-on 421503 black | One pair per box |
| MOD-FX-419409-CAF-27 | Flexi casual leather ankle boot 419409 brown (fall-winter) | One pair per box |
| MOD-FX-420903-CAF-27 | Flexi chunky sneaker 420903 brown | One pair per box |
| MOD-QUI-88701-NEG-27 | Quirelli casual office shoe 88701 black | One pair per box |
| MOD-LEV-501-0193-3232 | Levi's 501 Original 00501-0193 blue, waist 32 length 32 | Folded piece |
| MOD-LEV-501-0193-3832 | Levi's 501 Original 00501-0193 blue, waist 38 length 32 | Folded piece |

> [!TIP]
> Read the SKU from right to left: the **size** comes at the end. `MOD-FX-415306-CAF-27`
> and `MOD-FX-415306-CAF-27.5` look almost the same on the label: that's why each size has
> its own slot.

---

## 4. The warehouse: slots and reserve

```mermaid
flowchart LR
  REC[REC-01<br/>dock] --> RES[RES: R1-..<br/>reserve in master cases]
  RES -->|replenishment| PICK[PICK: P1-.. and P2-..<br/>one SKU per slot<br/>serpentine route]
  PICK --> PREP[PREP-01<br/>packing]
  PREP --> EMB[EMB-01<br/>parcel carrier]
  DEV[DEV-01<br/>returns table] -->|good condition| PICK
```

| Zone | Locations | Rule |
|---|---|---|
| Piece picking (PICK) | P1-01-01-01 …, P2-… (shelving, 4 levels, 3 positions) | One SKU per slot; tasks come out in a serpentine route (up one aisle, back down the next). |
| Reserve (RES) | R1-01-01-01 … | Master cases; whatever arrives is put away here. |
| Dock doors, staging, returns | REC-01, PREP-01, EMB-01, DEV-01 | As in the standard. |

Families: **MOD-CALZADO** (Shoes) and **MOD-ROPA** (Clothing).

![Fashion inventory: each size in its own slot](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 5. A day of e-commerce

```mermaid
sequenceDiagram
  participant P as Supplier
  participant O as Operator (mod_operador)
  participant S as Supervisor (mod_supervisor)
  participant C as End customer
  P->>O: The season arrives: new ankle boot and a restock of sizes 26, 27 and 28
  O->>O: Receive and put away in the reserve
  S->>S: Web orders of 1 or 2 pieces come in
  S->>O: Picking wave
  O->>O: Picks, a slot for size 27 is empty
  O->>O: Packs piece by piece (a wrong size is rejected)
  S->>C: Ships with the parcel carrier's tracking number
  C->>S: Asks for a size exchange (RMA)
  O->>O: Receives the return, inspects it and puts it back in its slot
  O->>O: Counts sizes 25, 25.5 and 26
```

---

## 6. Receiving the season

Base diagram: [Receive in the standard manual](estandar.md#71-receive-goods). What changes in fashion:

```mermaid
flowchart LR
  A(["Dock door and ASN"]) --> B["Scan the pair's box<br/>or the master case"]
  B --> C{"Is the size registered?"}
  C -->|no| X1["Unknown item"]
  C -->|yes| D["Quantity; no lot or expiration date"]
  D --> E["Close receipt"]
  E --> F{"Did the master case have another size run?"}
  F -->|yes| G(["Shortage of one size and overage<br/>of another in Receiving"])
  F -->|no| H(["Put away in the reserve R1-…"])
```

You receive with the [standard](estandar.md#71-receive-goods) **Receive** card. In fashion there's no
lot or expiration date, so those steps don't appear (you only see them offline; tap **Skip** there).

1. Dock door `REC-01`, notice `ASN-MOD-1`.
2. Scan the individual box of each pair (or the master case, if it's registered with its
   factor) and the quantity.
3. **Close receipt**. If the master case had a different size run from the one announced,
   you'll see the differences (shortage of one size, overage of another) in **Receiving**.
4. Put it away in the reserve `R1-…` with **Put away**.

| Computer | Phone |
|---|---|
| ![Receive in the fashion center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-recibir.png?raw=true) | ![Receive on a phone, Runway theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-recibir.png?raw=true) |

> [!WARNING]
> If a case has a size that isn't registered (for example 31), receive it with **Unknown
> item**; don't enter it as "a 30, which is close enough".

---

## 7. Picking piece by piece

Base diagram: [Pick in the standard manual](estandar.md#75-pick). What changes:

```mermaid
flowchart LR
  A(["Wave with a cart or<br/>a cutoff time"]) --> B["Scan the slot and the pair's box"]
  B --> C(["1 piece picked; next task"])
  B -.->|empty slot| D["Empty location card"]
  D --> E(["Count of the slot, and the task<br/>is reassigned to the reserve"])
```

Web orders have one or two pieces, and are numbered `WEB-MOD-1-0001`, etc.

1. The supervisor builds the wave in **Waves**. For many single-piece orders, the **Cart
   (cluster, one container per order)** method saves walking; with **Cutoff time** you
   separate what has to go out today.
2. The picker uses **Pick** or **Pick to cart** from the
   [standard](estandar.md#75-pick). The task shows the slot and the size.
3. Scan the slot, scan the pair's box and confirm `1`.

| Computer | Phone |
|---|---|
| ![Pick in the fashion center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-surtir.png?raw=true) | ![Pick on a phone, Runway theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

**Empty slot.** Example from the scenario: you get to the slot for size 27 and there's
nothing there (the pair was put away in the wrong place).

1. Tap **Back** and open the **Empty location** card.
2. Tap the **same task** in the list.
3. *Scan the empty location* (the task's) and add a comment.
4. **Done.** The system requests a count of that slot and reassigns the task (and any others
   that pointed there) to another location with stock, for example the reserve you just
   received.

---

## 8. Packing piece by piece

Base diagram: [Pack in the standard manual](estandar.md#710-pack). What changes:

```mermaid
flowchart TD
  A(["Picked order"]) --> B["Suggest boxes: ECO-ZAP or ECO-MED"]
  B --> C["Open box"]
  C --> D["Scan each piece, quantity 1"]
  D --> E{"Does it belong to the order?"}
  E -->|another size| X1["It hasn't been picked for<br/>this order: check the label"]
  X1 --> D
  E -->|yes| F["Close box and print"]
  D -.->|another quantity was typed| X2["Piece-by-piece packing"]
  F --> G{"Does it match what was picked?"}
  G -->|no| X3["Says what's missing"]
  X3 --> C
  G -->|yes| H(["Finish order and ship<br/>with its tracking number"])
```

In this warehouse, packing is **required** and done **piece by piece**: you don't type
quantities, each scan is one pair or one garment.

1. **Packing** → tap the picked order.
2. **Suggest boxes**: it tells you which box from the catalog to use. One pair fits in
   **ECO-ZAP** (shipping box for one pair, 36 × 24 × 14 cm, up to 5 kg); two pieces go in
   **ECO-MED** (40 × 30 × 25 cm, up to 10 kg).
3. **Open box**.
4. Scan the pair → in *Quantity of …* leave the `1` and press **Enter**. Repeat for each
   piece.
5. **Close box** → print the label.
6. **Finish order**.

![Piece-by-piece packing](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true)

Messages you'll see:

- You scanned a size that isn't on the order: *MOD-FX-415306-CAF-30 hasn't been picked for
  this order (or it's all packed already).* Check the label on the pair: this is the most
  expensive mistake in e-commerce (the customer returns it and orders again).
- You changed the quantity: *Piece-by-piece packing: scan each piece, without entering a
  quantity.* Leave the `1`.
- Something wasn't scanned when you finished: *The packing doesn't match what was picked…*
  with what's missing.

The supervisor ships each order with its parcel tracking number (it's filled in by the
integration with the parcel carrier, or entered in **Commands → shipment.ship**, field
`trackingNumber`).

---

## 9. Returns and size exchanges

Base diagram: [Returns in the standard manual](estandar.md#88-returns-vas-and-kits). What changes:

```mermaid
flowchart TD
  A(["RMA: size exchange"]) --> B{"Within 30 days?"}
  B -->|no| B1["Pending approval"]
  B -->|yes| C["Receive return at DEV-01"]
  B1 --> C
  C --> D{"What condition is it in?"}
  D -->|good condition| E["Inspect"]
  D -->|open| E
  D -->|damaged or worn| F(["Recondition, quarantine<br/>or destruction"])
  E --> G{"Destination"}
  G -->|unworn| H(["Restock in the slot for its size"])
  G -->|box or label| I(["Recondition: VAS work"])
  G -->|in doubt| J(["Quarantine"])
```

Example from the scenario: the customer of the first order asked for another size.

**Supervisor: authorize (RMA).**

1. **Returns → Authorize return (RMA)**.
2. *Original order*: `WEB-MOD-1-0001`.
3. *Reason*: "Size exchange".
4. *Items*: `MOD-FX-415306-CAF-25, 1`.
5. Create the RMA. After **30 days**, it requires approval.

**Operator: receive.** **Receive return** card:

1. *Scan the returns table*: `DEV-01`.
2. *Scan the RMA*.
3. Scan the pair, quantity `1`, *What condition is it in?* **Good condition** (or **Open**
   if the box has been opened, **Damaged** if it's worn or broken).
4. **Close receiving**. The pair stays in quarantine until it's inspected.

**Inspect.** **Inspect return** card, or **Returns → To inspect → Inspect**:

1. Check the sole, the box and the labels.
2. *Destination*: **Restock** (as available) if it's unworn; **Recondition** if it only needs
   a new box or label (creates VAS work); **Quarantine** if there's any doubt.
3. *Destination location*: the slot for that size (look it up in **Inventory**).
4. Reason: "Box and pair unused".

![Returns in the fashion center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

> [!IMPORTANT]
> A pair that's damaged or shows signs of wear can't go back to available. It goes to
> recondition, quarantine or destruction with evidence.

---

## 10. Counting a size run

Base diagram: [Count in the standard manual](estandar.md#77-count). What changes:

```mermaid
flowchart LR
  A(["Count neighboring sizes<br/>of a style together"]) --> B{"Is the pair the size of the slot?"}
  B -->|yes| C["Count it"]
  B -->|no| D["Scan its real label"]
  D --> E["Shortage in one slot,<br/>overage in the other"]
  E --> F(["Supervisor: Reject the differences<br/>and Move the pair, don't adjust"])
```

You count with the [standard](estandar.md#77-count) **Count** card. The typical mistake in fashion
is **swapped sizes**: a 26 in the slot for 25.5. That's why neighboring sizes of a style are
counted together (in the example, 25, 25.5 and 26).

| Computer | Phone |
|---|---|
| ![Count in the fashion center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-contar.png?raw=true) | ![Count on a phone, Runway theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-contar.png?raw=true) |

If you find a pair of another size in the slot, **don't count it as that size**: scan the
pair's real label. The count will show a shortage in one slot and an overage in the other;
the supervisor **rejects** the differences and moves the pair to its slot with **Move**,
instead of adjusting.

---

## 11. Exceptions specific to fashion

| This happened | Message or sign | What you do |
|---|---|---|
| Empty slot when picking | — | **Empty location** card. |
| Wrong size when packing | *… hasn't been picked for this order…* | Check the label; scan the right pair. |
| Quantity typed in packing | *Piece-by-piece packing: scan each piece…* | Leave the `1`. |
| Two sizes in one slot | *Location … doesn't allow mixed items (it already has …).* | Use another slot. |
| Master case with another size run | Shortage and overage in **Receiving** | The supervisor handles it with the supplier. |
| Size not registered | *I couldn't find the item…* | **Unknown item**. |
| The customer returns something worn | — | **Damaged** when you receive it; to quarantine or destruction. |
| Return outside the window | It waits for approval | The supervisor decides. |
| Swapped sizes in a count | Shortage in one slot, overage in another | Reject the differences and **Move**. |

---

## 12. How it was set up (so you can replicate it)

| Rule | Setting or data | Level | Value |
|---|---|---|---|
| Packing required | `outbound.require_packing` | warehouse MOD | `true` |
| Piece by piece | `outbound.pack_scan_each` | warehouse MOD | `true` |
| Putaway in the reserve | `inbound.putaway_zone_codes` | warehouse MOD | `RES` |
| Return window | `returns.window_days` | warehouse MOD | `30` |
| Shipping boxes | Box catalog (`carton.type_set`) | organization | ECO-ZAP, ECO-MED |
| One SKU per slot | Locations generated with no mixed items | PICK zone | — |
| Route | Serpentine route when generating | PICK zone | `serpentine` |
| Theme | `ui.theme` | warehouse MOD | Runway, "Paso Firme" |

Each size was registered as its own SKU with its attributes (style, color, size, season). If
you want the scanner to **always require scanning** (no typing) on the floor screens, such as
Pick, Administration turns that on in **Customize → RF screens**. For rules such as "returns
from last season go straight to clearance", go to the
[custom rules manual](../../../manual-reglas-propias.md).

---

## 13. Ask an AI to adapt it to your store

```text
Here are the standard manual for almacen-abierto and the fashion one. Adapt it
to my warehouse: an online store for women's sportswear, sizes S, M, L and XL,
garments folded in bags and some on hangers, shipped by parcel carrier, with
returns at a physical store that reach the warehouse every week. Use the
manual's buttons and messages, without making up screens. Examples: leggings
style 2201 black (S to XL) and sweatshirt 3105 gray (S to XL). At the end, tell
me which settings and custom rules I would have to create, step by step.
```

For everything else, follow the [standard manual](estandar.md).
