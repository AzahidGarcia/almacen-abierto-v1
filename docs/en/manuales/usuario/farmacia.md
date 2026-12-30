<!-- fuente: docs/manuales/usuario/farmacia.md 032f7e74c878 -->
# User manual · Pharma (Botica Alameda)

[Español](../../../manuales/usuario/farmacia.md) · **English** · [简体中文](../../../zh-CN/manuales/usuario/farmacia.md) · [日本語](../../../ja/manuales/usuario/farmacia.md) · [Português](../../../pt-BR/manuales/usuario/farmacia.md) · [Deutsch](../../../de/manuales/usuario/farmacia.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** how almacen-abierto runs in a pharmaceutical distribution center (example: "Botica Alameda"). It covers only what changes from the standard manual, such as quarantine and health release, controlled substances, lot recalls and FEFO with a minimum shelf life.
- **Go straight to:** [2. What changes](#2-what-changes-from-the-standard) · [7. Quarantine](#7-quarantine-and-health-release) · [9. Lot recall](#9-lot-recall-health-alert) · [12. Exceptions](#12-exceptions-specific-to-pharma)

This manual shows how almacen-abierto adapts to a **pharmaceutical distribution
center**. It only explains what **changes or is added** compared with the standard
product; for signing in, the floor screen, picking, packing, loading and correcting
mistakes, follow the [standard manual](estandar.md).

> [!NOTE]
> **Botica Alameda** is a fictional brand. The sample warehouse is **FAR · CEDIS
> farmacéutico (demo)** (pharmaceutical distribution center) with the **Drugstore**
> theme (pharmacy green with a terracotta accent and a humanist typeface). You load it
> with `pnpm seed:nicho farmacia`. The products are real, with their pack size as
> published by the source (see [Sample products](#3-sample-products)); the barcodes are internal to the
> demo (they start with 29), not the manufacturers' EANs.

---

## Contents

1. [What it looks like](#1-what-it-looks-like)
2. [What changes from the standard](#2-what-changes-from-the-standard)
3. [Sample products](#3-sample-products)
4. [The warehouse: zones and families](#4-the-warehouse-zones-and-families)
5. [A day at the distribution center](#5-a-day-at-the-distribution-center)
6. [Receiving medicines and refrigerated products](#6-receiving-medicines-and-refrigerated-products)
7. [Quarantine and health release](#7-quarantine-and-health-release)
8. [Controlled substances in the cage](#8-controlled-substances-in-the-cage)
9. [Lot recall (health alert)](#9-lot-recall-health-alert)
10. [Picking with FEFO and minimum shelf life](#10-picking-with-fefo-and-minimum-shelf-life)
11. [Counting controlled substances](#11-counting-controlled-substances)
12. [Exceptions specific to pharma](#12-exceptions-specific-to-pharma)
13. [How it was set up (so you can replicate it)](#13-how-it-was-set-up-so-you-can-replicate-it)
14. [Ask an AI to adapt it to your pharmacy](#14-ask-an-ai-to-adapt-it-to-your-pharmacy)

---

## 1. What it looks like

The same system, with a different brand and different colors. The buttons and steps are
the standard ones.

| Sign-in | Floor menu |
|---|---|
| ![Sign-in with the Botica Alameda brand](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/login.png?raw=true) | ![Floor menu with the Drugstore theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-menu.png?raw=true) |

| Phone: menu | Phone: receive |
|---|---|
| ![Menu on a phone with the Drugstore theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/menu-celular.png?raw=true) | ![Receive on a phone with the Drugstore theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

Sample users: `far_operador` (Floor operations), `far_supervisor` (Supervisor) and
`far_calidad` (the responsible person for health compliance, *responsable sanitario*, a
legal role in Mexico; in the demo this user has the Supervisor role).

---

## 2. What changes from the standard

| Topic | Standard | In pharma |
|---|---|---|
| When receiving | What you receive goes to putaway. | **Everything** goes into **quarantine** until the responsible person releases it. |
| Shelf life when receiving | No minimum. | A lot with **less than 180 days** of shelf life isn't received. |
| Temperature | Only if the item requires it. | Insulin (refrigerated) is received at **2 to 8 °C**; out of range, it's **refused** at the dock. |
| Where it's stored | Wherever the system suggests. | Each family in its own zone: general (15 to 25 °C), refrigerated, **controlled substance cage**. Each zone has its own quarantine. |
| Mixing | Depends on the location. | **One product per slot** (so pack sizes don't get confused); lots of the same product can be mixed. |
| Rotation when picking | FIFO by default. | **FEFO** (first expired, first out). |
| Minimum shelf life when picking | No minimum. | Pharmacies aren't sent anything with **less than 90 days** of shelf life. |
| Lot recall | Optional. | Daily: a lot is put on hold in minutes and is no longer picked. |
| Who releases | Supervisors. | The **responsible person**, never whoever received it. |

---

## 3. Sample products

| SKU | Product | Pack size | What matters in the warehouse |
|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra paracetamol (acetaminophen) 500 mg | Box of 20 tablets | Lot and expiration date. |
| FAR-ASPIRINA-500-40 | Aspirina (aspirin) 500 mg | Box of 40 tablets | Lot and expiration date. |
| FAR-AMOXIL-500-12 | Amoxil amoxicillin 500 mg | Box of 12 capsules | Antibiotic (prescription). |
| FAR-OMEPRAZOL-20-14 | Avivia omeprazole 20 mg | Box of 14 capsules | Lot and expiration date. |
| FAR-METFORMINA-850-30 | Alpharma metformin 850 mg | Box of 30 tablets | Lot and expiration date. |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche) clonazepam 2 mg | Box of 30 tablets | **Controlled**: only in the cage. |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly) insulin 100 IU/ml | 10 ml vial (1,000 IU), box of 1 | **Refrigerated** 2 to 8 °C, do not freeze. |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen 100 IU/ml | Box of 5 pens, 3 ml each | **Refrigerated** 2 to 8 °C. |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa) passion fruit | 625 ml bottle | Lot under a health alert in the example. |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak 3 ml syringe, 22G × 32 mm needle | Pack of 5 | Sterile medical device: lot and sterility expiration date. |

The sources for each product are in `docs/procesos/nichos.md`, section 4.2.

---

## 4. The warehouse: zones and families

```mermaid
flowchart LR
  REC[REC-01<br/>dock] --> CUA[CUA-01 / CUA-02<br/>ambient quarantine]
  REC --> RCUA[R-CUA<br/>refrigerated quarantine]
  REC --> KCUA[K-CUA<br/>controlled quarantine]
  CUA -->|released| GEN[GEN: A-.. and B-..<br/>general 15 to 25 °C]
  RCUA -->|released| RED[RED: R-..<br/>refrigerated 2 to 8 °C]
  KCUA -->|released| CTRL[CTRL: K-..<br/>controlled substance cage]
  GEN --> PREP[PREP-01<br/>staging]
  RED --> PREP
  CTRL --> PREP
  PREP --> EMB[EMB-01<br/>shipping]
```

| Zone | Locations | Rule |
|---|---|---|
| Dock doors (AND) | REC-01 | Receiving. |
| Quarantine (CUA) | CUA-01, CUA-02 | Quarantine for ambient goods. |
| General storage (GEN) | A-01-01-01 … B-0n-03-02 | 15 to 25 °C, one product per slot. |
| Refrigerated storage (RED) | R-01-01-01 … and R-CUA | Refrigerated; its quarantine is refrigerated too. |
| Controlled substance cage (CTRL) | K-01-01-01 … and K-CUA | Controlled substances only; its quarantine is controlled too. |
| Staging and shipping (SAL) | PREP-01, EMB-01 | Outbound. |
| Returns and refusals (DEV) | DEV-01 | Returns from pharmacies. |

The **families** (item classes) carry their own rules and inherit from their parent
family:

```mermaid
flowchart TD
  MED[FAR-MED · Medicines] --> RF[FAR-REDFRIA · Refrigerated 2 to 8 °C]
  MED --> CT[FAR-CTRL · Controlled substances]
  DISP[FAR-DISP · Medical devices]
```

![Locations in the pharmaceutical distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

---

## 5. A day at the distribution center

```mermaid
sequenceDiagram
  participant L as Laboratory
  participant O as Operator (far_operador)
  participant C as Quality (far_calidad)
  participant S as Supervisor (far_supervisor)
  L->>O: Arrives with ASN (lot and expiration date per line)
  O->>O: Receive: insulin with its temperature
  O-->>L: Refuses insulin at 11 °C and amoxicillin with 60 days left
  O->>O: Puts away in the right quarantine (ambient, refrigerated or cage)
  C->>C: Checks certificates and releases (Inspect)
  O->>O: Puts away what was released in GEN, RED or CTRL
  C->>C: Health alert: puts the Electrolit lot on hold
  S->>S: Orders from Farmacia Centro and Norte, FEFO wave
  O->>O: Picks, packs by pharmacy and ships
  S->>O: Cycle count of controlled substances and insulin
```

---

## 6. Receiving medicines and refrigerated products

Base diagram: [Receive in the standard manual](estandar.md#71-receive-goods). What changes in pharma:

```mermaid
flowchart TD
  A(["Line in Receive"]) --> B["Lot and expiration date: required"]
  B --> C{"Is it insulin or another<br/>refrigerated product?"}
  C -->|yes| D["Temperature °C is required"]
  C -->|no| E
  D --> D1{"Between 2 and 8 °C?"}
  D1 -->|no| X1["Don't receive it: Refuse at<br/>dock for Temperature, 6.1"]
  D1 -->|yes| E{"Shelf life of 180 days or more?"}
  E -->|no| X2["Don't receive it: Refuse at<br/>dock for Short shelf life, 6.2"]
  E -->|yes| F["Done: goes into quarantine<br/>with its inspection INS-…"]
  F --> G(["Putaway task to its quarantine:<br/>CUA, R-CUA or K-CUA"])
```

You receive with the [standard](estandar.md#71-receive-goods) **Receive** card, with these changes:

1. **Lot** and **Expiration date** are required for every product. If you don't enter
   them: *FAR-TEMPRA-500-20 is tracked by lot: enter the lot.*
2. For **FAR-HUMULIN-N-10ML** and **FAR-HUMULIN-N-PEN**, measure the temperature of the
   insulated box with the probe thermometer or read the truck's recorder, and enter it in
   *Temperature °C*. If you don't enter it: *FAR-HUMULIN-N-PEN requires a temperature
   (range 2 to 8 °C).*
3. At the end of each line you see **Done.**: the line is **in quarantine** with its
   inspection number (INS-…) and a putaway task to the quarantine it belongs in.

| Computer | Phone |
|---|---|
| ![Receive in the pharmaceutical distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-recibir.png?raw=true) | ![Receive on a phone, Drugstore theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

### 6.1 Insulin out of range

A real example from the scenario: a second delivery of pens arrives at **11 °C** (the
truck's recorder showed 3 hours out of range).

1. You enter the temperature `11`.
2. You see in red: *FAR-HUMULIN-N-PEN arrived at 11 °C, outside the range 2 to 8 °C. Don't
   receive it: record it as refused at the dock (receipt.refuse).*
3. Tap **Back** until you reach the menu, and open **Refuse at dock**.
4. Item `FAR-HUMULIN-N-PEN`, quantity `5`, reason **Temperature**, note "Arrived at 11 °C;
   the truck's recorder showed 3 h out of range".
5. **Done.** The refusal appears in **Receiving → Discrepancies and investigations** as *Refused at dock* for
   the claim with the laboratory.

> [!WARNING]
> Don't "cool it down and receive it". Insulin that spent hours outside 2 to 8 °C can lose
> potency even if it looks fine. Refusing it protects the patient.

### 6.2 Short shelf life

An amoxicillin arrives with **60 days** of shelf life, and the minimum to receive is 180:

- You see: *FAR-AMOXIL-500-12 lot AMOX1C expires in 60 days and the minimum to receive
  is 180. Don't receive it: record it as refused at the dock (receipt.refuse).*
- Refuse it with the reason **Short shelf life** and the note "Expires in 60 days".

When you finish the truck, **Close receipt** as in the standard.

---

## 7. Quarantine and health release

Base diagram: [deciding an inspection in the standard manual](estandar.md#101-decide-an-inspection-on-the-scanner). What changes:

```mermaid
flowchart LR
  A(["In quarantine"]) --> B["The responsible person checks the<br/>certificate and documents"]
  B --> C{"Decision"}
  C -->|Approved| D(["Putaway task to GEN, RED or CTRL"])
  C -->|Rejected or Partial| E(["Damaged or return to the laboratory"])
  O["Floor operator"] -.->|tries to decide| X["No permission: whoever receives<br/>doesn't release"]
```

Everything received stays in quarantine. The operator puts it away in the right
quarantine (the system suggests it): Tempra in `CUA-01`, insulin in `R-CUA`, Rivotril in
`K-CUA`.

Then the responsible person checks the certificate of analysis and the lot's
documentation, and releases it:

**On the scanner** (**Inspect** card):

1. *Scan the inspection (INS-…)*.
2. *Decision*: **Approved** if everything is fine.
3. *Reason / note*: for example "Certificate of analysis checked". It's behind
   **More details**: tap it before you choose the *Decision*.
4. **Done.** A task is created to put away what was released in its zone (GEN, RED or CTRL).

**On the computer**: **Receiving → Pending quality inspections → Approve**, or **Reject** /
**Partial** as in the [standard](estandar.md#10-quality-and-inspection).

![Receiving with pending inspections in the distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true)

> [!IMPORTANT]
> The Floor operations role can't decide inspections: that way, whoever receives never
> releases what they received. It's a good idea to create a **Responsible person** role in
> **Roles and permissions** (copy Supervisor and leave only view, inspect, hold and
> release) so quality doesn't get more access than it needs.

---

## 8. Controlled substances in the cage

```mermaid
flowchart LR
  A(["Move, put away, receive or<br/>replenish a controlled substance"]) --> B{"Is the destination a<br/>controlled location?"}
  B -->|yes: K-… or K-CUA| C(["It's done"])
  B -->|no| D["Red message: it's only stored<br/>in controlled locations"]
  D --> E(["Nothing was moved: return it<br/>to the cage and let someone know"])
  C -.->|custom double-scan rule| F["The scanner asks for the second scan"]
```

FAR-RIVOTRIL-2-30 is a **controlled substance**: it can only be in locations marked as
controlled (the cage `K-…` and its quarantine `K-CUA`). The system blocks anything else
when you receive, put away, move, replenish and work with pallets.

Example from the scenario: someone tries to move a box from the cage to a general shelf
with **Move**:

- You see in red: *FAR-RIVOTRIL-2-30 is a controlled item: it's only stored in controlled
  locations, and A-01-01-01 isn't one.*
- Nothing was moved. Return the box to the cage and tell the supervisor.

> [!TIP]
> If your warehouse wants a **second scan** when picking controlled substances, set it up
> as a custom rule (template **Double scan when picking controlled substances**); the
> scanner will ask for the extra value on screen. See the
> [custom rules manual](../../../manual-reglas-propias.md), pharma example.

---

## 9. Lot recall (health alert)

```mermaid
flowchart TD
  A(["Health alert"]) --> B["Quality: Holds → Lot → Hold"]
  B --> C["The lot isn't allocated to orders;<br/>the other lot is picked"]
  C --> D{"Outcome of the alert"}
  D -->|dismissed| E{"Does someone else release it?"}
  E -->|yes| F(["Released with a reason"])
  E -->|no| X["Not allowed"]
  D -->|it's destroyed| G(["Destruction with evidence<br/>and approval"])
```

The scenario uses a real case: alert 368-2024 from Invima (Colombia's health authority)
reported the theft of 12,000 bottles of lot **M24J477** of Electrolit passion fruit 625 ml;
distributors must stop distributing it. In the example, the lot on hold is `M24J4771` (the
day number goes at the end).

1. Quality goes to **Counts and control → Holds**.
2. Type **Lot**, SKU `FAR-ELECTROLIT-MAR-625`, lot `M24J4771`.
3. Reason: "Health alert: lot reported as stolen".
4. **Hold**.

From that moment on, the lot **isn't allocated** to any order: the system picks the other
lot of Electrolit even if it expires later. The lot stays in its location, visible in
**Inventory** as on hold.

![Holds in the pharmaceutical distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/control.png?raw=true)

To lift the hold (for example, if the alert is dismissed), **Release** with the reason; it
must be done by someone other than the person who placed it. If the lot is going to be
destroyed, that's done from **Returns → Destructions** with evidence and approval.

---

## 10. Picking with FEFO and minimum shelf life

Base diagram: [Pick in the standard manual](estandar.md#75-pick). What changes is which lot the task has:

```mermaid
flowchart LR
  A(["Allocate the order"]) --> B["Lots not on hold"]
  B --> C{"Does it have 90 days or more left?"}
  C -->|no| D["Not allocated to pharmacies"]
  C -->|yes| E["The one that expires first: FEFO"]
  E --> F(["Task with that lot"])
  F -.->|you scan another lot| G["Only accepted if it<br/>respects the rotation"]
```

You pick the same way as in the [standard](estandar.md#75-pick). The difference is which lot
you get:

- The task always has the **lot that expires first** (FEFO). Scan it: if you scan another
  one, the system only accepts it if it respects the rotation.
- A lot with less than **90 days** of shelf life isn't allocated to pharmacies.
- A lot **on hold** never appears in a task.

The sample orders (Farmacia Centro and Farmacia Norte) include Electrolit, insulin,
Rivotril and Tempra in the same wave. They're packed in one container per pharmacy and
shipped.

| Computer | Phone |
|---|---|
| ![Pick in the pharmaceutical distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-surtir.png?raw=true) | ![Pick on a phone, Drugstore theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true) |

> [!NOTE]
> Insulin is picked from refrigerated storage and packed in its own insulated box: the
> system doesn't combine refrigerated and ambient goods when it suggests boxes.

---

## 11. Counting controlled substances

Base diagram: [Count in the standard manual](estandar.md#77-count). What changes when there's a difference:

```mermaid
flowchart LR
  A(["Difference in controlled substances"]) --> B["Reject and request a recount"]
  B --> C["Check the lot's movements"]
  C --> D{"What was it?"}
  D -->|data entry error| E(["movement.correct"])
  D -->|real loss| F(["Adjustment with its report<br/>and approval"])
```

Controlled substances and insulin are counted often (cycle count). You count with the
**Count** card from the [standard](estandar.md#77-count).

| Computer | Phone |
|---|---|
| ![Count in the pharmaceutical distribution center](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-contar.png?raw=true) | ![Count on a phone, Drugstore theme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-contar.png?raw=true) |

> [!WARNING]
> A difference in controlled substances **isn't adjusted without investigating**. In
> **Differences to approve**, **Reject** it and request a recount; check the lot's
> movements (**Report builder → Inventory movements**) and, if it was a data entry error,
> correct it with `movement.correct`
> ([standard manual, section 13](estandar.md#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage)). Only a real loss is applied as an
> adjustment, with its official report.

---

## 12. Exceptions specific to pharma

| This happened | Message | What you do |
|---|---|---|
| Insulin outside 2 to 8 °C | *…arrived at 11 °C, outside the range 2 to 8 °C. Don't receive it…* | Refuse at dock, reason **Temperature**. |
| Lot with little shelf life left | *…expires in 60 days and the minimum to receive is 180…* | Refuse at dock, reason **Short shelf life**. |
| Expired lot | *Lot … is expired… Don't receive it* | Refuse at dock, reason **Expired**. |
| Controlled substance outside the cage | *…is a controlled item: it's only stored in controlled locations…* | Return it to `K-…` and let someone know. |
| Insulin on an ambient shelf | *…is refrigerated and location … is ambient.* | Put it away in `R-…`. |
| Two pack sizes in the same slot | *Location … doesn't allow mixed items (it already has …).* | Use another slot. |
| Health alert on a lot | — | Quality: **Holds → Lot → Hold**. |
| Lot different from the one on the notice | Discrepancy *Lot different from the one announced* | It's received; the supervisor checks it with the laboratory. |
| Difference when counting controlled substances | Recount | Investigate before you apply it. |
| Return from a pharmacy | — | Receive return; inspect; anything doubtful goes to **Quarantine** or is destroyed with evidence. |

---

## 13. How it was set up (so you can replicate it)

All of this was done with settings and families, without coding. Administration sets it up
in **Settings** (warehouse or family level) and **Locations**:

| Rule | Setting | Level | Value |
|---|---|---|---|
| Rotation | `outbound.allocation_strategy` | warehouse FAR | `FEFO` |
| Minimum shelf life for picking | `outbound.min_remaining_shelf_life_days` | warehouse FAR | `90` |
| Everything to quarantine | `inbound.receive_to_quarantine` | warehouse FAR | `true` |
| Minimum shelf life for receiving | `inbound.min_shelf_life_days` | warehouse FAR | `180` |
| Putaway zones | `inbound.putaway_zone_codes` | warehouse / family | `GEN, CUA` / refrigerated `RED` / controlled `CTRL` |
| Temperature range | `inbound.temperature_range_c` | family FAR-REDFRIA | 2 to 8 |
| What to do out of range | `inbound.temperature_out_of_range_action` | family FAR-REDFRIA | `reject` |
| Theme | `ui.theme` | warehouse FAR | Drugstore, "Botica Alameda" |

The locations were generated by range with "one item per slot", and the ones in the cage
were marked as **controlled**. To add your own rules (for example, "a controlled substance
is only picked for customers with a valid license"), go to the
[custom rules manual](../../../manual-reglas-propias.md).

---

## 14. Ask an AI to adapt it to your pharmacy

```text
Here are the standard manual for almacen-abierto and the pharma one. Adapt it
to my warehouse: a hospital pharmacy with 1 dock door, a cold room at 2 to 8 °C,
a vaccine refrigerator, a locked cabinet for controlled substances and an
oncology drug area. Use the manual's button names and don't make up screens.
My sample products: Paracetamol 1 g IV 100 ml bottle, Heparin 5,000 IU vial,
Morphine 10 mg ampoule (controlled). At the end, list the settings I would have
to change (minimum shelf life, zones, temperature) and which custom rules you
recommend, explained step by step for someone who doesn't code.
```

For everything else (signing in, second factor, no network, corrections, glossary), follow
the [standard manual](estandar.md).
