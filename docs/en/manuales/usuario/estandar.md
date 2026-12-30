<!-- fuente: docs/manuales/usuario/estandar.md 0ae44a4bb572 -->
# User manual · almacen-abierto (standard product)

[Español](../../../manuales/usuario/estandar.md) · **English** · [简体中文](../../../zh-CN/manuales/usuario/estandar.md) · [日本語](../../../ja/manuales/usuario/estandar.md) · [Português](../../../pt-BR/manuales/usuario/estandar.md) · [Deutsch](../../../de/manuales/usuario/estandar.md)

> The screenshots in this manual show the app in Spanish. If something reads oddly, open an issue with your correction.

## At a glance

- **What it is:** a daily guide to running the warehouse without coding: the floor screen (RF), the tasks for floor staff and supervisors, gatehouse and yard, quality, auditing, and what to do in each exception.
- **Go straight to:** [6. The floor screen (RF)](#6-how-the-floor-screen-rf-works) · [7. Floor operations](#7-floor-operations-daily-tasks) · [8. Supervisors](#8-supervisors-daily-tasks) · [12. Floor exceptions](#12-what-to-do-in-each-floor-exception) · [13. Correcting a mistake](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage) · [16. Frequently asked questions](#16-frequently-asked-questions)

A guide to everyday work in the warehouse, written for people who **don't
code**. Each task is explained step by step, with the button names and messages
exactly as they appear on screen, and with screenshots from a computer and a phone.

> [!NOTE]
> The screenshots in this manual come from the general demo: the warehouse **ALI ·
> Alimentos con caducidad** (food with expiration dates) with the **Graphite**
> theme. The products (rice, tuna, yogurt, cheese) and the usernames are examples.
> In your warehouse the name, the colors, the products and some of the rules will
> be different, but the buttons and steps are the same. To see how it looks and
> adapts in other industries, open the manual for each type of warehouse:
> [pharma](farmacia.md) · [cold storage](frio.md) · [fashion and e-commerce](moda.md) · [spare parts](refacciones.md).

---

## Contents

1. [How to read this manual](#1-how-to-read-this-manual)
2. [Before you start](#2-before-you-start)
3. [The system in one picture](#3-the-system-in-one-picture)
4. [Screen map](#4-screen-map)
5. [Roles: who can do what](#5-roles-who-can-do-what)
6. [How the floor screen (RF) works](#6-how-the-floor-screen-rf-works)
7. [Floor operations: daily tasks](#7-floor-operations-daily-tasks)
8. [Supervisors: daily tasks](#8-supervisors-daily-tasks)
9. [Gatehouse and yard](#9-gatehouse-and-yard)
10. [Quality and inspection](#10-quality-and-inspection)
11. [Auditing](#11-auditing)
12. [What to do in each floor exception](#12-what-to-do-in-each-floor-exception)
13. [Correcting a mistake so it doesn't end up as a shortage](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage)
14. [Themes and rules for your warehouse](#14-themes-and-rules-for-your-warehouse)
15. [How to ask an AI to adapt this manual or the system](#15-how-to-ask-an-ai-to-adapt-this-manual-or-the-system)
16. [Frequently asked questions](#16-frequently-asked-questions)
17. [Glossary](#17-glossary)

---

## 1. How to read this manual

| If you are… | Read first | Then |
|---|---|---|
| A floor operator (receiving, putaway, picking, counting, loading) | [2](#2-before-you-start), [6](#6-how-the-floor-screen-rf-works) and [7](#7-floor-operations-daily-tasks) | [12. Exceptions](#12-what-to-do-in-each-floor-exception) |
| A shift supervisor | [5. Roles](#5-roles-who-can-do-what) and [8](#8-supervisors-daily-tasks) | [12](#12-what-to-do-in-each-floor-exception) and [13](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage) |
| Gatehouse staff or a yard driver | [2](#2-before-you-start) and [9](#9-gatehouse-and-yard) | [12. Exceptions](#12-what-to-do-in-each-floor-exception) |
| Quality staff or the responsible person for health compliance (*responsable sanitario*, a legal role in Mexico) | [10](#10-quality-and-inspection) | [farmacia.md](farmacia.md) and [frio.md](frio.md) |
| An auditor or controller | [11](#11-auditing) | [13. Corrections](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage) |

What the highlighted notes mean:

> [!TIP]
> A shortcut or a good practice.

> [!IMPORTANT]
> Something you shouldn't overlook.

> [!WARNING]
> Something that can cause an inventory, money or safety problem if it's done wrong.

The screenshots come in three sizes: computer (1366 × 860), tablet (iPad Mini)
and phone (Pixel 7). When a task is done on the RF scanner or on a phone, you'll
see both side by side. They display when you open the manual on GitHub; to see
them offline, run `pnpm capturas:bajar` ([where they are](../../README.md#where-the-screenshots-are)).

Each process starts with its **flowchart**: boxes are steps, diamonds are
questions, and arrows that are dotted or carry text are the exceptions
(shortage, location occupied, no network, pending approval…). Ovals are the
beginning or the end.

---

## 2. Before you start

### 2.1 Sign in

```mermaid
flowchart TD
  A(["Open the system's address"]) --> B["Username and password → Sign in"]
  B --> C{"Are they correct?"}
  C -->|no| C1["Message; after several attempts<br/>the user is locked for a while"]
  C1 --> B
  B -.->|no signal| X["Couldn't connect:<br/>check the Wi-Fi"]
  C -->|yes| D{"Does your account have<br/>a second factor?"}
  D -->|yes| E["6-digit code → Sign in"]
  D -->|no| F{"Temporary password?"}
  E --> F
  F -->|yes| G["Change it: 2.2"]
  F -->|no| H{"Does your role require a second<br/>factor you don't have yet?"}
  G --> H
  H -->|yes| I["Turn it on: 2.3"]
  H -->|no| J["Check the warehouse at the top: 2.4"]
  I --> J
  J --> K(["Menu"])
```

1. Open the address your administrator gave you in the browser (Chrome, Edge,
   Safari or the one on your Android scanner).
2. Type your **Username** and your **Password**.
3. Tap **Sign in**.
4. If your account has a second factor, the **6-digit code** field appears:
   type the code shown in your authenticator app and tap **Sign in** again.

| Computer | Phone |
|---|---|
| ![Sign-in screen on a computer](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true) | ![Sign-in screen on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/login.png?raw=true) |

On the left (on a computer) you'll see an introduction to the system; on the
right, the **Sign in** box.

> [!NOTE]
> If you see **New installation** instead of **Sign in**, the system doesn't have
> an organization yet. Whoever installs it takes care of that, just once; see the
> administration manual.

If you get **Couldn't connect to the server.**, check your signal or Wi-Fi. If
the password is wrong, don't keep trying over and over: after several attempts you
get *User temporarily locked after failed attempts. Try again later.* Wait a few
minutes or ask your supervisor for help.

### 2.2 Change your password

```mermaid
flowchart LR
  A(["Message: temporary password"]) --> B["Current password and a new one<br/>with 10 or more characters"]
  B --> C{"Accepted?"}
  C -->|no| B
  C -->|yes| D(["Password changed; your<br/>other sessions are closed"])
```

The first time you sign in, your password is **temporary** and the system won't
let you go on until you change it. You'll see the message *Your password is
temporary: change it to continue.*

1. In **Current password**, type the temporary one.
2. In **New password (at least 10 characters)**, type your own.
3. Tap **Save**.
4. You see *Password changed. Your other sessions were closed.* and you're in.

To change it later: menu **You → My profile**, **Change password** box.

![My profile: language, high contrast, second factor and password](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/perfil.png?raw=true)

### 2.3 Second factor (MFA)

```mermaid
flowchart LR
  A(["My profile → Second factor → Turn on"]) --> B["Scan the QR code or<br/>type the key"]
  B --> C["6-digit code → Confirm"]
  C --> D{"Is the code correct?"}
  D -->|no, or it already changed| C
  D -->|yes| E(["Second factor turned on"])
  P["You lost your phone, or switched<br/>without moving it over"] -.-> Q(["Only Administration<br/>can reset it"])
```

The second factor is a code on your phone that changes every 30 seconds. If your
role requires it (by default, Administration does), you'll see *Your role requires
a second factor. Turn it on to continue.* Even if it isn't required, it's a good
idea to turn it on, and you must have it to **approve** major actions (deleting,
archiving, large adjustments).

1. Install an authenticator app: Google Authenticator, Microsoft
   Authenticator, Aegis or 1Password.
2. Go to **My profile → Second factor (MFA)** and tap **Turn on**.
3. Scan the QR code with the app. If you can't, type the key shown below the
   QR code.
4. Type the **6-digit code** the app shows and tap **Confirm**.
5. You see *Second factor turned on.*

> [!WARNING]
> If you switch phones, turn on the second factor on the new one **before** you
> delete the app from the old one. If you lose it, only Administration can
> reset it.

### 2.4 Choose the warehouse

```mermaid
flowchart LR
  A(["You're signed in"]) --> B{"How many warehouses<br/>are in your scope?"}
  B -->|none| C(["There are no warehouses in your scope yet:<br/>ask your supervisor for access"])
  B -->|one| D["It's already selected"]
  B -->|several| E["Choose it from the list at the top"]
  D --> F{"Is it the one you're standing in?"}
  E --> F
  F -->|no| E
  F -->|yes| G(["Scan"])
```

At the top right there's a list of the warehouses you have access to, for example
**ALI · Alimentos con caducidad**. Everything you see and enter belongs to the
selected warehouse. If you only have one, it's already selected.

> [!IMPORTANT]
> Before you scan, check that the warehouse at the top is the one you're standing
> in. If you don't have any, you see *There are no warehouses in your scope yet*:
> ask your supervisor to give you access.

Next to the warehouse is the **signal**: a green dot for **Online** or a red dot
for **Offline**. If anything you entered is saved but not sent yet, a cloud
appears with the number of pending items (see [No network](#122-no-network-and-sync-conflicts)).

### 2.5 Phone, tablet and RF scanner

The system is a web page that works the same on all three. You don't have to
install anything, but you can add it to the home screen:

- **Android (scanner or phone)**: browser menu (⋮) → **Install app** or
  **Add to Home screen**.
- **iPhone or iPad**: share button → **Add to Home Screen**.

How to enter a code:

| With… | Do this |
|---|---|
| An RF scanner (Zebra, Honeywell, Urovo…) | Aim and pull the trigger. The scanner types the code and presses Enter by itself. |
| A phone without a scanner | Tap the **camera** button next to the field and point it at the code. |
| A keyboard | Type the code and press **Enter** or tap **Next**. |
| A scanner with a terminal screen (text only, no browser) | You sign in with the same username and password and work the same way: you scan, and the scanner presses Enter by itself. The keys are different (F1 help, F3 back, F4 exit): see [6.4](#64-scanners-with-a-terminal-screen-text-mode). |
| A USB or ring scanner, a USB scale | In **Floor**, open **Connect a scanner or scale to this screen** and choose the device (Chrome or Edge). At the top you'll see *USB scanner: connected* or the weight on the scale. Whatever it reads goes into the same field, just like the RF scanner. Step by step: [Connect a device](../equipos/conectar-un-equipo.md#7-scanner-or-scale-straight-to-the-rf-scanner-or-computer). |

On a phone the menu is hidden: tap the three lines (**Open menu**) at the top
left.

![Menu open on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true)

You change the language when you sign in, at the bottom of the menu or in **My profile →
Language**: each language appears with its name in that language. It's saved to your
account and follows you to any device: another browser, another phone or a shared
scanner. If administration set your language, the selector is disabled and shows a
notice; ask administration to change it. What people typed (products, notes) isn't
translated.

To make things more comfortable, in **My profile → Accessibility** you can turn on light
or dark **High contrast** (useful in direct sun in the yard or in cold rooms that fog
up), use larger text, turn off or adjust the beep and the vibration, have the scanner
**read each instruction aloud** and, if your browser can listen, **confirm by speaking**
(the location's check digit or "ready"). All of that, plus the keyboard shortcuts, is in
the [accessibility manual](../accesibilidad.md).

---

## 3. The system in one picture

Everything that enters and leaves the warehouse follows the same path. Each arrow
is a movement that is recorded and that no one can delete.

```mermaid
flowchart LR
  subgraph Patio["Yard"]
    C["Gatehouse: truck check-in"] --> P[Slot or door]
  end
  P --> R[Receive at the dock]
  R -->|all good| A[Put away]
  R -->|bad condition, out of temperature,<br/>expired, not ordered| RZ[Refuse at dock]
  R -->|on hold| Q[Quarantine and inspection]
  Q -->|approved| A
  Q -->|rejected| DP[Damaged or return to supplier]
  A --> U[(Locations<br/>reserve and picking)]
  U -->|replenishment| U
  U --> S[Pick]
  S --> E[Pack in a box or on a pallet]
  E --> CG[Load truck]
  CG --> EB[Ship]
  EB --> SA["Gatehouse: check-out with seal"]
  U -.-> CT[Cycle counts<br/>and physical count]
  CT -.->|difference approved| U
  DV["Customer return (RMA)"] --> I2[Inspect return]
  I2 -->|good condition| U
  I2 -->|recondition, supplier,<br/>quarantine or destroy| X[Other destination]
```

What's worth knowing about this path:

- **Nothing is deleted.** If someone makes a mistake, it's corrected with a
  movement that reverses the earlier one (see [section 13](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage)).
- **The system checks things on the server**, not on the scanner. Even if a screen
  lets you type something, if it breaks a rule (a location with a different
  temperature, capacity, an expired lot), a red message appears and nothing moves.
- **Big things need another person.** Large adjustments, voiding a receipt or
  destroying goods stay *pending approval* until someone else reviews them. No one
  approves their own request.

---

## 4. Screen map

The menu is grouped by type of work. You only see what your role can use.

| Group | Screen | What it's for |
|---|---|---|
| Floor | **Floor (RF)** | All the scanner tasks: receive, put away, pick, count, move, pallets, loading, yard, returns. |
| Floor | **Tasks** | Pending work and who has it. |
| Floor | **Packing** | Pack picked orders by scanning each piece. |
| Operations | **Receiving** | Dock board: open receipts, discrepancies, inspections and putaways waiting to be released. |
| Operations | **Inventory** | Balances by location, item, lot and status; "What is this code?" search. |
| Operations | **Containers** | Pallets, boxes and totes (LPN): tree, history and pallet calculator. |
| Operations | **Counts and control** | Counts, differences to approve, accuracy, holds, transfers and replenishment. |
| Operations | **Orders** | Outbound orders: allocate, plan a quick wave, ship. |
| Operations | **Waves** | Plan, review and release picking waves; templates. |
| Operations | **Dock doors** | Loading and unloading appointments. |
| Operations | **Loads** | Build trucks by stop, close with a seal and ship. |
| Operations | **Yard** | Trailers between the gatehouse and the doors. |
| Operations | **Returns** | Customer RMAs, inspection, returns to supplier and destructions. |
| Operations | **VAS work** | Labeling, gift wrap, light assembly and kits. |
| Operations | **Approvals** | What someone else requested and is waiting for your approval. |
| Analysis | **Metrics**, **3PL billing**, **Labor**, **Assistant** | Measuring, billing, times and questions in plain language. |
| Data | **Migration**, **Integrations** | Upload files and see messages from other systems. |
| Administration | **Locations**, **Storage rules**, **Custom rules**, **Settings**, **Customize**, **Audit**, **Report builder**, **Roles and permissions**, **Custom fields**, **Security**, **Commands** | Set up and review (explained in the administration manual). |
| You | **Not sent**, **My profile** | What you entered without a network, and your account. |

### 4.1 Custom table views

```mermaid
flowchart TD
  A(["You open a table"]) --> B{"Do you have an<br/>opening view of your own?"}
  B -->|yes| V1["Your view opens"]
  B -->|no| C{"Does your role have an<br/>opening view?"}
  C -->|yes| V2["The role's view opens"]
  C -->|no| V3["It opens with the default"]
  V1 --> D["Columns, filters and sort order"]
  V2 --> D
  V3 --> D
  D --> E{"Whose view is it?"}
  E -->|yours| F(["Save changes"])
  E -->|the role's or none| G(["Save as…: you get your own copy"])
```

Almost all the tables on the computer (inventory, tasks, orders, waves,
receipts…) have a **View** bar at the top. Use it to arrange the table your way
and save it with a name so you don't have to do it again every day:

| Button | What it does |
|---|---|
| **View** (list) | Switches between *Default*, **My views** and the **From your role** views prepared by administration. The one marked *(opens first)* is the one that opens on its own. |
| **Columns** | Check the columns you want to see and reorder them with ↑ and ↓. |
| **Filters** | Opens a row of filters below the headings: type part of the value (for example `A-` for the location). |
| Click a heading | Sorts by that column; another click reverses the order. |
| **Save as…** | Saves what you see (columns, sort order, filters and search) with a name. Check *Always open with this view* if you want it to open first. |
| **Save changes** | Appears when you've changed something in one of your views. *Discard changes* goes back to the saved version. |
| **Always open with this one** / **Stop opening with this one** | Chooses which view opens when you go to that table. If you choose one from your role, a copy is saved as yours. |
| **Archive** | Removes one of your views from the list. It isn't deleted: it stays in the audit log. |

When you go to a table, this is what opens, in order: **your opening view**; if you
don't have one, **your role's opening view**; if there isn't one either, the table
with its **default**. You can't change the role's views (they belong to
administration), but you can save them under your own name and change them however
you like.

> [!NOTE]
> Your views are saved on the server: they follow you to any computer or tablet
> where you sign in with your username. No one else sees them. **Export CSV**
> exports the rows left after your filters.

---

## 5. Roles: who can do what

The system comes with these roles. Administration can copy and adjust them in
**Roles and permissions** (for example, to create a "Quality" role).

| Role | Who it's for | The essentials |
|---|---|---|
| **Floor operations** | Receivers, forklift operators, pickers, packers, loaders | Floor (RF) screen, Packing, viewing inventory and tasks, correcting their own recent mistakes. |
| **Supervisor** | Shift supervisors, receiving and shipping managers | Everything operational, plus approving, releasing, adjusting, planning waves and loads, inspecting and placing holds. |
| **Yard (gatehouse and yard driver)** | Gatehouse security and the driver of the yard tractor | Check-ins, check-outs, seals and trailer moves. |
| **Quality** (not included out of the box) | Quality staff or the responsible person for health compliance | Deciding inspections, holding and releasing lots. For now, use Supervisor or a role of your own. |
| **Audit (read only)** | Internal or external auditor, controller's office | View everything, verify the audit log, run reports. Doesn't change anything. |
| **Administration** | Whoever sets up the system | Everything, including settings, roles and security. |

### Who can do what?

| Action | Floor | Supervisor | Yard | Audit |
|---|:-:|:-:|:-:|:-:|
| Receive, refuse at dock, unknown item | ✓ | ✓ | | |
| Put away, pick, count, move, replenish | ✓ | ✓ | | |
| Report a shortage, an empty location or damage; pick from another location | ✓ | ✓ | | |
| Build, close, move and break down pallets | ✓ | ✓ | | |
| Pack and load trucks | ✓ | ✓ | | |
| Correct **their own** movement within the time window | ✓ | ✓ | | |
| Correct someone else's movement, an old one or a large one | requires approval | requires approval | | |
| Decide inspections, hold and release | | ✓ | | |
| Plan and release waves, allocate orders, ship | | ✓ | | |
| Create and close loads, apply the seal | | ✓ | | |
| Approve what someone else requested | | ✓ | | |
| Gatehouse: check-in, check-out, seal; move trailers | | ✓ | ✓ | |
| Release a trailer on hold, request yard moves | | ✓ | | |
| View the audit log, verify the chain, reports | | ✓ | | ✓ |

> [!IMPORTANT]
> **No one approves their own request.** If you ask for something that needs
> approval, someone else has to approve it. And to approve something major
> (destructive), that person must have signed in with a second factor.

> [!NOTE]
> Your scope can also be limited by **warehouse** and by inventory **owner** (in a
> 3PL, an operator may only see the goods of certain clients). If you don't see
> something you expected, it's probably outside your scope.

---

## 6. How the floor screen (RF) works

```mermaid
flowchart TD
  A(["Tap a card in Floor (RF)"]) --> T{"Is it a flow with tasks?"}
  T -->|yes| L["List: tap a task<br/>and it's assigned to you"]
  T -->|no| P
  L --> P["Step: scan or type → Enter"]
  P --> V{"Does it match what's expected?"}
  V -->|no| R["Warning: scan again, or<br/>read it once more to continue"]
  R --> P
  V -->|yes| M{"Any steps left?"}
  M -->|yes| P
  M -->|no| S{"The command is sent"}
  S -->|it worked| OK["Green message: what was done"]
  S -->|a rule prevents it| NO["Red message with the reason:<br/>nothing was moved"]
  S -->|no network| Q["It stays in Not sent and goes<br/>out when the signal returns: 12.2"]
  S -->|requires approval| AP["Waits in Approvals"]
  NO --> P
  OK --> N{"Is there another task on your route?"}
  N -->|yes| P
  N -->|no| L
```

Go to **Floor (RF)**. You'll see a card for each task your role can do.

| Computer | Phone |
|---|---|
| ![Floor menu with a card for each flow](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-menu.png?raw=true) | ![Floor menu on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true) |

All the floor screens work the same way:

1. **One thing at a time.** The top tells you what to enter (for example *Scan the
   location*). Scan or type, and press **Enter** or **Next**.
2. The **progress bar** below the title shows which step you're on.
3. When the step has an expected value (the task's location, the item), it appears
   **in large type** below the question so you can find it.
4. **Back** returns to the previous screen. **Skip** only works on optional steps;
   on required ones it's turned off.
5. When you finish, a green message **tells you what was done**, for example
   *Moved 12 pcs of TOR-001 from A-01-01 to B-02-03.* or *Picked 6 of TOR-001 from
   A-01-01.*, and the screen is ready for the next one.
6. If something can't be done, a red message gives the reason in plain words.
   Nothing was moved: correct it and enter it again.
7. The **Back** button at the top right takes you out of the flow (if you had taken
   a task, it lets go of it so someone else can take it).

Flows with **tasks** (Put away, Pick, Count, Replenish, Move trailer) show a list
first: each row says where from, where to, which item and how many pieces. Tap one
to take it; it's assigned to you. **When you finish a task, the next one on your
route is taken automatically**: you don't go back to the list. If you want a
different one, tap **Back** (at the top) to let go of it and choose.

![List of picking tasks](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-surtir.png?raw=true)

### 6.1 Fewer screens: the scanner only asks what applies

Every extra screen adds seconds per line, and over a shift that adds up to hours.
That's why the scanner skips whatever isn't needed, **without removing any
checks**: the server still checks everything when it receives the command.

| Shortcut | What you see on the floor |
|---|---|
| **Only what applies to the item** | When you scan the item, the scanner asks the server what it tracks. Lot, expiration date, serial number, actual weight and temperature **only appear if that item uses them**. In picking, the lot is only requested if the task has an allocated lot. Without a network there's no way to know, so everything is asked. |
| **Suggested quantity** | When you receive against an ASN, the proposed quantity is **what's still missing of that item on the ASN** (and the lot, if the ASN has it): just press Enter. In tasks, the quantity is the task's. |
| **Quantity 1 without asking** | If the task calls for 1 piece, scanning the item is enough. |
| **Putaway without a quantity** | When you put away, the quantity is the task's and isn't asked; to put away only part of it, tap **More details** before you scan the location. |
| **More details** | The details for exceptions (damaged pieces, a unit other than each, pallet, notes, condition) no longer get in the way on every line: tap **More details** and they appear. |
| **Reason only if you changed it** | The reason for *it's not the suggested location* is only requested if you really did scan a different one. |
| **Only one option** | If a choice step has only one possible answer, it answers itself (except for confirmations such as *Do you confirm that you took too many?*). |
| **The item's barcode** | In picking, if you scan the barcode of a single piece of the item instead of the SKU, it's accepted the first time. If it's the barcode of a **case**, the scanner warns you (so you don't pick 12 instead of 1). |
| **Next task on its own** | When you finish a task, the next one on the route is already yours. |

Your warehouse can turn each shortcut on or off (the administration manual explains
how, under the **RF scanner shortcuts** setting). If your scanner asks for something
this manual says is skipped, that's why.

### 6.2 Supplier GS1-128 labels: one scan, several values

```mermaid
flowchart LR
  A(["Scan the GS1-128 label"]) --> B{"Where did you scan it?"}
  B -->|where it asks for the item| C["Fills in item, lot, expiration date,<br/>serial number and quantity"]
  B -->|where it asks for the pallet| D["Takes the SSCC as the LPN"]
  C --> E["Skips those screens"]
  E --> F{"Is the quantity in cases?"}
  F -->|yes| G["It's multiplied by the<br/>pieces per case"]
  F -->|no| H(["The flow continues"])
  G --> H
  D --> H
```

Many supplier cases and pallets carry a GS1-128 label with several values in a
single barcode: item (GTIN), lot, expiration date, serial number and quantity. If
you scan that label where the scanner asks for the item, it **fills in everything
at once** and skips those screens. Where it asks for the pallet (LPN), it takes the
SSCC from the label. It works with the scanner in GS1 mode (it sends the separator
between values) or with the text as printed, with parentheses:
`(01)07501234567890(10)L-77(17)270131(37)24`.

> [!NOTE]
> The quantity on the label is **in the unit of the barcode you scanned**: if the
> GTIN is for a case of 12 and the label says 2, that's 24 pieces.

### 6.3 Screens, scans and keystrokes by flow (before and now)

The table compares each flow before the shortcuts and with the shortcuts the system
comes with. **Keystrokes** counts Enter, Skip, buttons and every digit typed; a scan
doesn't count as a keystroke. In flows with tasks, *now* already assumes that the
task comes up on its own (except in the case *First task of the shift*). The system
calculates the table with the same engine the scanner uses (`pnpm docs:generate`),
and an automated test checks that no flow grows by accident.

<!-- rf-pasos:inicio -->
| Flow | Case | Before: screens / scans / keystrokes | Now | Screens saved |
|---|---|---|---|---|
| Receive | Open receipt with ASN (once per truck) | 3 / 2 / 1 | 2 / 2 / 0 | −1 |
| Receive | Line without a lot, ASN quantity | 11 / 1 / 10 | 2 / 1 / 1 | −9 |
| Receive | Line with lot and expiration date | 11 / 2 / 17 | 4 / 2 / 10 | −7 |
| Receive | GS1-128 label (item, lot, expiration date and quantity) | 11 / 2 / 17 | 1 / 1 / 0 | −10 |
| Receive | Partial quantity (fewer arrived) | 11 / 1 / 12 | 2 / 1 / 3 | −9 |
| Receive | Some pieces arrived damaged | 11 / 1 / 12 | 6 / 1 / 7 | −5 |
| Receive pallet | Pallet on the ASN | 2 / 1 / 1 | 2 / 1 / 1 | = |
| Put away | To the suggested location | 4 / 1 / 3 | 1 / 1 / 0 | −3 |
| Put away | Location occupied (ask for another and scan) | 4 / 1 / 4 | 1 / 1 / 1 | −3 |
| Put away | A location other than the suggested one | 4 / 2 / 7 | 2 / 2 / 5 | −2 |
| Put away | Partial quantity | 4 / 1 / 5 | 2 / 1 / 3 | −2 |
| Put away pallet | Full pallet | 3 / 2 / 1 | 3 / 2 / 1 | = |
| Pick | 1 piece | 6 / 2 / 4 | 2 / 2 / 0 | −4 |
| Pick | 6 pieces (suggested quantity) | 6 / 2 / 4 | 3 / 2 / 1 | −3 |
| Pick | With an allocated lot | 6 / 3 / 3 | 4 / 3 / 1 | −2 |
| Pick | Lot different from the allocated one | 6 / 4 / 3 | 4 / 4 / 1 | −2 |
| Pick | Partial quantity | 6 / 2 / 5 | 3 / 2 / 2 | −3 |
| Pick | Shortage (button and pieces found) | 2 / 1 / 4 | 1 / 1 / 3 | −1 |
| Pick | First task of the shift (from the list) | 6 / 2 / 4 | 4 / 2 / 2 | −2 |
| Pick to cart | Into the order's container | 6 / 3 / 3 | 3 / 3 / 0 | −3 |
| Replenish | Replenishment | 2 / 1 / 1 | 1 / 1 / 0 | −1 |
| Replenish | Source out of stock | 2 / 0 / 4 | 1 / 0 / 3 | −1 |
| Count | Line without a lot | 4 / 1 / 6 | 2 / 1 / 4 | −2 |
| Count | Line with a lot | 4 / 2 / 5 | 3 / 2 / 4 | −1 |
| Move | Item without a lot | 5 / 3 / 4 | 4 / 3 / 3 | −1 |
| Move | Item with a lot | 5 / 4 / 3 | 5 / 4 / 3 | = |
| Move | GS1-128 label (item, lot and quantity) | 5 / 4 / 3 | 3 / 3 / 0 | −2 |
| Move full pallet | Full pallet | 2 / 2 / 0 | 2 / 2 / 0 | = |
| Build pallet | Add an item without a lot | 7 / 2 / 9 | 5 / 2 / 7 | −2 |
| Close pallet | Close without measuring | 3 / 1 / 2 | 1 / 1 / 0 | −2 |
| Load truck | Open load (once per truck) | 2 / 2 / 0 | 2 / 2 / 0 | = |
| Load truck | Load each box or pallet | 1 / 1 / 0 | 1 / 1 / 0 | = |
| Receive transfer | Line without a lot | 5 / 2 / 8 | 3 / 2 / 1 | −2 |
| Receive return | Return in good condition | 7 / 1 / 6 | 3 / 1 / 2 | −4 |
| Inspect return | Goes back to available | 8 / 3 / 5 | 5 / 3 / 2 | −3 |
| Inspect return | To quarantine | 8 / 2 / 6 | 4 / 2 / 2 | −4 |
| Inspect | Approved | 6 / 1 / 5 | 2 / 1 / 1 | −4 |
| Inspect | Partial | 6 / 1 / 7 | 5 / 1 / 6 | −1 |
| Move trailer | To the task's destination | 5 / 3 / 2 | 3 / 3 / 0 | −2 |
| Stage components | Component without a lot | 5 / 3 / 4 | 4 / 3 / 3 | −1 |

Total screens and keystrokes across all cases: 415 before, 194 now (53% fewer). Scans don't go down: each scan is a physical check.
<!-- rf-pasos:fin -->

Good practices the scanner follows: one scan per step; no typing what can be
scanned; suggested values (quantity, location) that you accept with Enter; no
asking for confirmation when the scan has already checked it; and a single tap (or
none) to get to the next task.

> [!TIP]
> Your company can change the order of the steps and the text, set default values
> or hide optional steps (in **Customize → RF screens**). What it can never do is
> skip a required value that has no default. If your screen looks a little
> different from the one in this manual, that's why.

> [!NOTE]
> Some screens may require you to **scan** instead of type. If you type by hand,
> you see *You need to scan here, not type.* A scanner types in milliseconds and a
> person doesn't: this keeps people from entering codes from memory.

### 6.4 Scanners with a terminal screen (text mode)

Some scanners, especially rugged ones or older models, don't open a browser: they
show a **text-only** screen, like a terminal (for example 20 columns by 16 rows, or
16×8). The system works there too, with **the same flows, the same steps and the
same checks** as in the browser. If your company changed a flow with the Designer,
the change shows up on the text screen as well.

```mermaid
flowchart TD
  A(["Turn on the scanner"]) --> U["Username and password<br/>(the same as in the browser)"]
  U --> M["Menu: flow number + Enter"]
  M --> T{"Flow with tasks?"}
  T -->|yes| L["List: task number + Enter"]
  T -->|no| P
  L --> P["Step: scan (Enter is automatic)<br/>or type and press Enter"]
  P --> V{"Any steps left?"}
  V -->|yes| P
  V -->|no| C["The command is sent:<br/>the message says what was done"]
  C --> P
  P -->|F4| M
  M -->|F4| X(["Session closed"])
```

This is the Move flow on a 20×16 screen, right after sending a movement (the screen
is already set for the next one):

```text
MOVER            1/4
Escanea la ubicacion
origen







Movidas 12 pzas de
TOR-001 de
A-01-01-01 a
B-02-03-01.
>
F1 Ayuda F3 Atras
```

And this is a 16×8 screen when you scan a location different from the task's (the
message is cut off with `~` if it doesn't fit):

```text
SURTIR       1/2
Escanea la     >
* Leiste
A-01-01-02, no
coincide.
Escanea otra ve~
>
F1 Ayuda F3 Atr
```

- At the top is the **flow** and, on the right, **which step you're on** (1 of 4).
- Below that, **what to enter**. If the task expects a value (the task's location),
  it appears with an arrow: `-> A-01-01-01`.
- Above the input line is the **message**: what was done, or the reason if something
  couldn't be done (it starts with `!` and the scanner beeps; a warning starts with
  `*`). If the message is long, it ends with `~`.
- The line that starts with `>` is what you're typing. If it already has a value
  (the task's quantity), **Enter accepts it** and the first key you press replaces
  it.
- At the bottom, the **keys** that work on that screen.
- Accents and the ñ aren't shown (*ubicacion*, *articulo*): older terminal screens
  don't understand them. Your company can turn them on if the scanner does display
  them.

**Keys.** If your scanner has no function keys, use the Ctrl combinations. Your
company can change them; the **F1** key always shows the ones currently in use.

| Key | Ctrl | What it does |
|---|---|---|
| Enter | | Accepts what you entered (the scanner sends it by itself). On an empty optional step, it skips it. |
| Backspace | | Deletes the last character (or the entire proposed value). |
| F1 | Ctrl-A | Help: shows all the keys. Press any key to go back. |
| F2 | Ctrl-N | Skip an optional step. |
| F3 | Ctrl-B | Back: returns to the previous step without losing what you entered. On the first step, it exits the flow. |
| F4 | Ctrl-E | Exit: from the step to the task list (lets go of the task), from the list to the menu, and from the menu it closes your session. |
| F5 | Ctrl-D | **More details**: shows the exception steps (damage, unit, pallet, notes) for this line. |
| F6 | Ctrl-O | The task's **exceptions**: report shortage, location full, leave unfinished, source out of stock. |
| F7 | Ctrl-G | Scanner **language**: at sign-in, in the warehouse list and in the menu. It's saved to your account: next time you sign in, on this scanner or another one, it comes up in your language. If administration set your language, it tells you so and doesn't change it. |
| F9 | Ctrl-T | **Finish**: sends the count with its lines, or closes the receipt. |
| | Ctrl-X | Cancel: clears what you typed. If there was nothing, it cancels the line (nothing is sent). |
| | Ctrl-L | Redraws the screen if it looks strange. |

**Menus and lists.** The menu and the task lists are numbered: type the number and
press Enter. If they don't fit, the top right shows the page (`1/3`) and **Enter
without a number** goes to the next one. On the last page, Enter reads the list
again (that's how a new flow or a task that was just released shows up).

**If the signal drops.** It's fine: the screen you were on, with what you had
already entered, is kept for a while (30 minutes by default). Reconnect, sign in
with your username and you'll see *Session resumed where you left off*. If the
signal dropped right while you were sending something, you see *No connection… Enter
retries (it won't be duplicated)*: press Enter. The system recognizes that it's the
same submission and **doesn't apply it twice**.

**Other things worth knowing:**

- If you don't press a key for a while (10 minutes by default), the connection
  closes. Your task is kept, just as if the signal had dropped.
- If you sign in with your username on another scanner, the first one closes with
  the message *You signed in from another terminal*, and you pick up on the new one
  where you were.
- The password is never shown: you see asterisks.
- After several failed attempts, the scanner stops accepting passwords for a while.
  Let your supervisor know.
- If a step requires scanning and you type by hand, you see *You need to scan here,
  not type* (the same as in the browser).

---

## 7. Floor operations: daily tasks

### 7.1 Receive goods

```mermaid
flowchart TD
  A(["Receive"]) --> B["Scan the dock door"]
  B --> C{"Does it come with an ASN?"}
  C -->|yes| D["Scan the ASN"]
  C -->|no| E{"Does it come with a purchase order?"}
  E -->|yes| F["Scan the order"]
  E -->|no| G["Blind receiving"]
  D --> H["Scan the item or GS1-128"]
  F --> H
  G --> H
  H --> I{"Does the code exist?"}
  I -->|no| X1["Unknown item: 7.3"]
  I -->|yes| J["Quantity and only what applies:<br/>lot, expiration date, serial number,<br/>temperature, weight"]
  J --> K{"Accepted?"}
  K -->|yes| L["Green message: received"]
  K -->|expired or out<br/>of temperature| X2["It doesn't come in: Refuse at dock, 7.2"]
  K -->|short shelf life| X3["Refused, held or sent for<br/>approval, depending on your warehouse"]
  K -->|too many, or not<br/>on the ASN| X4["Pending approval,<br/>or depending on your warehouse"]
  K -->|repeated serial number| X5["Don't receive it: let someone know"]
  L --> M{"More items?"}
  X3 --> M
  X4 --> M
  M -->|yes| H
  M -->|no| N["Close receipt"]
  N --> O(["Shortages and overages are<br/>recorded for the supervisor"])
```

Use it when a truck arrives with goods from a supplier.

1. In **Floor (RF)**, tap **Receive**.
2. *Scan the dock door*: scan the label of the dock door where the truck is (in
   the demo, `DOCK-01`).
3. *Advance ship notice (ASN), if any*: scan the number on the notice the driver
   brings. If there isn't one, tap **Skip**.
4. *Purchase order, if there's no ASN*: only appears if you didn't scan a notice.
   Scan the order or tap **Skip** (if there's neither a notice nor an order, it's
   **blind receiving**).
5. For each item (the scanner only asks for what that item tracks):
   1. *Scan the item* (barcode of the piece or of the case). If the case has a
      supplier **GS1-128** label, scan that: it fills in item, lot, expiration date
      and quantity in one scan and skips those screens
      ([section 6.2](#62-supplier-gs1-128-labels-one-scan-several-values)).
   2. *Quantity*: it comes filled in with **what's still missing of that item on the
      notice**; press Enter if it all arrived, or type how many you're receiving.
      Without a notice, it comes filled in as 1.
   3. *Lot* and *Expiration date*: only if the item tracks them (the tuna and the
      rice in the demo do). If the notice has the lot, it's already filled in.
   4. *Serial number*: only items with serial numbers (one piece per scan).
   5. *Temperature °C*: only for refrigerated goods or where your warehouse asks for
      it (the yogurt and the cheese in the demo).
   6. *Actual weight (kg)*: only variable-weight items (meat, cheese by the piece).
   7. **More details** (button): tap it before you finish the line if you counted in
      **cases** (*Unit*, for example `CJA`), if it goes on a **labeled pallet**
      (*LPN*) or if any piece is **damaged** (*How many are damaged* and, if you
      entered any, *Damage reason*: impact, wet, open, crushed, other).
6. A green message tells you what was received (for example *Received 24 of
   ALI-ATUN lot L-77.*) and the screen goes back to *Scan the item*.
7. When you finish the truck, tap **Close receipt**. The system compares it with the
   notice and records the differences (shortages and overages) for the supervisor.

| Computer | Phone |
|---|---|
| ![Receive: first step, scan the dock door](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-recibir.png?raw=true) | ![Receive on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true) |

What can happen while receiving, and what to do:

| Message (summary) | What it means | What you do |
|---|---|---|
| *ALI-YOG-1L requires a temperature…* | It's refrigerated. | Measure it with the thermometer and enter it. |
| *…arrived at 9 °C, outside the range… Don't receive it: record it as refused at the dock* | The cold chain was broken. | Use [Refuse at dock](#72-refuse-at-dock). |
| *Lot … is expired… Don't receive it* | It's already past its date. | Refuse at dock with the reason **Expired**. |
| *…expires in N days and the minimum to receive is M* | Short shelf life. | Depending on your warehouse, it's refused, held or sent for approval: follow what the message says. |
| *Waiting for approval by another person. Receive 130 of … when the ASN expects 120 (tolerance 5%)* | Too many arrived. | Carry on with the rest; the supervisor decides in **Approvals**. |
| *… is not on the ASN…* | It wasn't announced. | Let the supervisor know; depending on your warehouse, it's received blind, refused or sent for approval. |
| *I couldn't find the item "…". If it isn't registered, receive it as unknown* | The code doesn't exist. | Use [Unknown item](#73-unknown-item). |
| *… doesn't have the unit CJA. Valid units: PZA and the registered ones* | The unit isn't registered. | Enter the quantity in pieces or ask for the unit to be registered. |
| *Serial number … already exists in the warehouse* | Repeated label. | Don't receive it: let the supervisor know. |

> [!TIP]
> If the code on the case won't scan and you type it in, the system receives it but
> records *Code typed in (didn't scan)* so the supervisor can check the label. Your
> warehouse can forbid typing for certain items.

#### Receive a full pallet

If the supplier sends labeled pallets (LPN or SSCC) and the notice says what's on
each one:

1. Tap **Receive pallet**, scan the dock door and the notice.
2. *Scan the pallet label (LPN)*.
3. *Temperature °C* if it applies (if not, **Skip**).
4. You see *Pallet … received.*: everything the notice says is on that pallet comes
   in.

If you see *Blind receiving doesn't know what's on the pallet: receive it piece by
piece*, use **Receive**. Do the same if you see *The pallet has items with serial
numbers: scan each one*.

<!-- rf-diagrama-recibir:inicio -->
<details>
<summary>"Receive" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Receive"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan the item"]
  p1["Enter number: Quantity · suggests the item's value · suggested: 1"]
  d2{"Tapped 'More details'?"}
  p2["Type: Unit (PZA, CAJA…) if not each · can be skipped · behind 'More details'"]
  d3{"does the item use lots?"}
  p3["Scan: Lot · can be skipped · suggests the item's value"]
  d4{"does the item use expiration dates?"}
  p4["Enter date: Expiration date · can be skipped · suggests the item's value"]
  d5{"does the item use serial numbers?"}
  p5["Scan: Serial number · can be skipped"]
  d6{"Tapped 'More details'?"}
  p6["Scan: Pallet label (LPN) · can be skipped · behind 'More details'"]
  d7{"does the item require a temperature?"}
  p7["Enter number: Temperature °C · can be skipped"]
  d8{"is the item variable-weight?"}
  p8["Enter number: Actual weight (kg), if variable-weight · can be skipped"]
  d9{"Tapped 'More details'?"}
  p9["Enter number: How many are damaged · can be skipped · behind 'More details'"]
  d10{"is damagedQty greater than zero?"}
  p10["Choose: Damage reason · can be skipped"]
  comando[["Sends receipt.receive_line"]]
  fin(["Green message: Received «qty» of «sku» lot «lotCode» on pallet «lpnCode» («damagedQty» damaged)."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"yes"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"yes"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"yes"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"yes"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"yes"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"yes"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"yes"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p10
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-receive).

</details>

<details>
<summary>"Receive pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Receive pallet"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan the pallet label (LPN)"]
  p1["Enter number: Temperature °C · can be skipped"]
  comando[["Sends receipt.receive_lpn"]]
  fin(["Green message: Pallet «lpnCode» received."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-receive-pallet).

</details>
<!-- rf-diagrama-recibir:fin -->

### 7.2 Refuse at dock

```mermaid
flowchart LR
  A(["Refuse at dock"]) --> B["Dock door and notice"]
  B --> C["Item"]
  C --> D["Quantity refused"]
  D --> E["More details: note, optional"]
  E --> F["Reason"]
  F --> G["Refused: it doesn't enter<br/>inventory, the claim is on record"]
  G --> H{"Another refusal?"}
  H -->|yes| C
  H -->|no| I(["Close the receipt in Receive<br/>or in Receiving"])
```

What you refuse **doesn't enter** inventory, but it's recorded for the claim with
the supplier.

1. Tap **Refuse at dock**, scan the dock door and the notice.
2. *Scan the item*.
3. *Quantity refused*.
4. *Reason*: one button per reason: Damaged, Expired, Short shelf life, Temperature,
   Not ordered, Wrong item or Other.
5. To leave a note (for example "arrived at 9 °C, the truck's recorder showed 3 h out
   of range"), tap **More details** before you choose the reason.
6. You see *Refused … (reason).* Tap **Start another** for another refusal. The receipt is closed
   from **Receive → Close receipt** or from the **Receiving** screen.

<!-- rf-diagrama-rechazar:inicio -->
<details>
<summary>"Refuse at dock" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Refuse at dock"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan the item"]
  p1["Enter number: Quantity refused"]
  p2["Choose: Reason"]
  d3{"Tapped 'More details'?"}
  p3["Type: Note · can be skipped · behind 'More details'"]
  comando[["Sends receipt.refuse"]]
  fin(["Green message: Refused «qty» of «sku» («reason»)."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"yes"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p3
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-refuse).

</details>
<!-- rf-diagrama-rechazar:fin -->

### 7.3 Unknown item

```mermaid
flowchart LR
  A(["Unknown item"]) --> B["Dock door and notice"]
  B --> C["What the label says"]
  C --> D["Quantity and description"]
  D --> E["It's held in the pending location<br/>and an investigation is opened"]
  E --> F{"Supervisor in Receiving"}
  F -->|Identify| G(["It's received with its real SKU<br/>in the same place"])
  F -->|Return| H(["It leaves as a return<br/>to the supplier"])
```

Something arrived with a code that isn't registered.

1. Tap **Unknown item**, scan the dock door and the notice.
2. *Scan or type what the label says*.
3. *Quantity*.
4. *Describe the goods (color, brand, packaging)*.
5. **Done.** The goods are **on hold** in the location for pending items and an
   investigation is opened. The supervisor identifies them or returns them from
   **Receiving → Discrepancies and investigations**.

> [!WARNING]
> Don't receive it with the code of another "similar" item. That does end up as an
> inventory difference.

<!-- rf-diagrama-desconocido:inicio -->
<details>
<summary>"Unknown item" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Unknown item"])
  previo0["Scan the dock door"]
  previo1["Advance ship notice (ASN), if any (can be skipped)"]
  previo2["Purchase order, if there's no ASN (can be skipped)"]
  previo_cmd[["Opens with receipt.open (once)"]]
  p0["Scan: Scan or type what the label says"]
  p1["Enter number: Quantity"]
  p2["Type: Describe the goods (color, brand, packaging)"]
  comando[["Sends receipt.receive_unknown"]]
  fin(["Green message: Recorded «qty» of '«scannedCode»' as an unknown item."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-receive-unknown).

</details>
<!-- rf-diagrama-desconocido:fin -->

### 7.4 Put away

```mermaid
flowchart TD
  A(["Put away"]) --> B["Take a task from the list"]
  B --> P{"Putting away only part of it?"}
  P -->|yes| Q["More details → Quantity"]
  P -->|no| C
  Q --> C["Scan the destination location"]
  C --> D{"Is it the suggested one?"}
  D -->|no| E["Reason for the change"]
  D -->|yes| F
  E --> F{"Does the location work?"}
  F -->|no: temperature, capacity,<br/>mixing or weight| G["Red message with the reason"]
  G --> C
  F -->|yes| H["Put away: the next<br/>task is already yours"]
  H --> C
  B -.->|Location full| I["The system suggests another<br/>and records it"]
  I --> C
  B -.->|Leave unfinished| J(["What's left is free<br/>for someone else"])
```

Each line received creates a putaway task with a suggested location.

1. Tap **Put away**. You'll see the list of tasks (from where → item × quantity
   · to where).
2. Tap a task to take it. At the top is the card with the item, *From DOCK-01 to
   S-01-02-02 · 20 pcs* and, if it applies, the lot.
3. *Scan the destination location*: the suggested one is shown in large type. And
   that's it: the quantity is the task's.
4. If you're putting away **only part of it**, tap **More details** *before* you scan
   the location: *Quantity* appears so you can type how many you're leaving there.
5. *Reason if it's not the suggested one*: only appears if you scanned a different
   location; explain why.
6. You see *Put away 20 of … in S-01-02-02.* and **the next task on your route is
   already yours**; if there are no more, the list comes back.

Exception buttons inside the task:

- **Location full**: the suggested one is occupied, full or damaged. The system
  suggests another and the card changes its destination. It's recorded.
- **Leave unfinished**: end of shift or equipment breakdown. It asks *Why are you
  leaving the putaway unfinished?* ("End of shift" is already filled in); what's left
  is free for someone else.

If you scan a location that doesn't work for that item, the message says why, for
example:

- *ALI-YOG-1L is refrigerated and location S-01-01-01 is ambient.*
- *Location S-02-01-01 doesn't have enough capacity: 40 of 50 units are in use and 20 are coming in.*
- *Location S-02-01-02 doesn't allow mixed items (it already has ALI-ATUN).*
- *Location … can't take the weight: it would hold 1,040 kg of 1,000 kg.*
- *The pallet (TARIMA) of … (120 × 100 × 160 cm) doesn't fit in P-01-02-01 (clear height 135 cm…).*
- *MANCUERNA is heavy (25 kg per piece) and P-01-03-02 is level 3; heavy items go on level 2 or below.*

When it's rejected for safety (weight, rack load, it doesn't fit, heavy items up
high, stacking height), the message ends with the location that does work
(*Suggestion: P-01-01-02 does accept it.*) and says whether it's a physical limit (no
exceptions) or a rule a supervisor can override. If you really need it, ask your
supervisor: they authorize it with a reason, and then you scan the same location
again.

Look for another location or tap **Location full** so the system suggests one.

#### Put away a full pallet

1. Tap **Put away pallet**.
2. *Scan the pallet (LPN)*.
3. *Scan the destination location*.
4. *Reason if it's not the suggested one*, or **Skip**.
5. You see *Pallet … put away in ….*

All the tasks for that pallet are confirmed with a single scan.

<!-- rf-diagrama-acomodar:inicio -->
<details>
<summary>"Put away" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Put away"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the destination location"]
  p1["Enter number: Quantity · can be skipped · the task's value is accepted without asking"]
  d2{"is toLocationCode different from what the task asked for?"}
  p2["Type: Reason if it's not the suggested one · can be skipped"]
  comando[["Sends putaway.confirm"]]
  fin(["Green message: Put away «qty or task.qty» of «task.sku» in «toLocationCode»."])
  salida(["Exit to the menu"])
  x0>"Location full (putaway.report_full)"]
  x1>"Leave unfinished (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p2
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
  p0 -.->|"button"| x1
  x1 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-putaway).

</details>

<details>
<summary>"Put away pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Put away pallet"])
  p0["Scan: Scan the pallet (LPN)"]
  p1["Scan: Scan the destination location"]
  p2["Type: Reason if it's not the suggested one · can be skipped"]
  comando[["Sends putaway.confirm_lpn"]]
  fin(["Green message: Pallet «lpnCode» put away in «toLocationCode»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-putaway-pallet).

</details>
<!-- rf-diagrama-acomodar:fin -->

### 7.5 Pick

```mermaid
flowchart TD
  A(["Pick"]) --> B["Take a task"]
  B --> C["Scan the location"]
  C --> C1{"Is it the task's location?"}
  C1 -->|no| C2["No match: scan again;<br/>any other location is rejected"]
  C2 --> C
  C1 -->|yes| D["Scan the item"]
  D --> E{"Does the task have a lot?"}
  E -->|yes| F["Scan the lot"]
  E -->|no| G
  F --> G{"Is it 1 piece?"}
  G -->|no| H["Quantity"]
  G -->|yes| I
  H --> I["Picked: it's now in staging"]
  I --> J(["Next task on the route"])
  C1 -.->|there are fewer| X1["Report shortage:<br/>how many you found"]
  X1 --> X2(["Takes what's there, looks for another location<br/>and requests a count; if there's none, the order's<br/>shortage decision applies"])
  B -.->|other exception| X3(["Separate cards: empty location,<br/>picked too many, damaged, another location,<br/>substitute or undo: section 12"])
```

Picking tasks appear when the supervisor releases a wave. They come in route order
so you walk as little as possible.

1. Tap **Pick** and take a task from the list (for example
   **S-01-02-02 → ALI-ARROZ-1K × 10**, *Rice 1 kg · lot LALI21 · to SHIP-01*).
2. *Scan the location*: the expected one is shown in large type.
3. *Scan the item* (the SKU or the barcode on the piece).
4. *Lot*: only if the task has an allocated lot; scan the lot of the piece you're
   taking.
5. *Quantity*: the task's quantity is filled in; press Enter. If the task is for **1
   piece**, it isn't asked: scanning the item is enough.
6. *Actual weight (kg)*: only variable-weight items.
7. You see *Picked 10 of ALI-ARROZ-1K from S-01-02-02.* The goods are now in staging
   (in the demo, `SHIP-01`) and **the next task on your route is already on
   screen**.

| Computer | Phone |
|---|---|
| ![Pick: task list](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-surtir.png?raw=true) | ![Pick on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true) |

If you scan something different from what's expected, you see *You read X, which
doesn't match what's expected. Scan again, or read X once more to continue anyway
(the system will check it).* If you really are at a different location, the system
rejects it with *You scanned a different location: report the shortage at the location
shown in the task.*

Inside the task is the **Report shortage** button. The other picking exceptions are
**separate cards** on the Floor menu: open the card, tap the **same task** in the list
and follow the steps. They're all explained in [section 12](#12-what-to-do-in-each-floor-exception):

| Card | When |
|---|---|
| **Picked too many** | You took more pieces than the task calls for. |
| **Empty location** | You get there and there's nothing. |
| **Damaged item** | The piece is broken, wet or open. |
| **Pick from another location** | You found it in a different spot. |
| **Substitute item** | The original is missing and there's an authorized substitute. |
| **Undo pick** | You picked by mistake and you're putting it back. |

#### Pick to cart (several orders at once)

The same as Pick, with one more step at the end: *Scan the order's container*. The
task tells you which tote or box on the cart each piece goes in (*goes in T-03*). If
you scan a different container, the system catches it.

<!-- rf-diagrama-surtir:inicio -->
<details>
<summary>"Pick" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Pick"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the item"]
  d2{"does the task have a lot code?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity · not asked if the task calls for 1"]
  d4{"does the task have a catch weight?"}
  p4["Enter number: Actual weight (kg), if variable-weight · can be skipped"]
  comando[["Sends pick.confirm"]]
  fin(["Green message: Picked «qty» of «sku» from «locationCode»."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> p1
  p1 -.->|"no match: warning, scan again"| p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 -.->|"no match: warning, scan again"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"yes"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick).

</details>

<details>
<summary>"Pick to cart" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Pick to cart"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the item"]
  d2{"does the task have a lot code?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity · not asked if the task calls for 1"]
  p4["Scan: Scan the order's container"]
  comando[["Sends pick.confirm"]]
  fin(["Green message: Picked «qty» of «sku» from «locationCode» into container «containerCode»."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> p1
  p1 -.->|"no match: warning, scan again"| p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 -.->|"no match: warning, scan again"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"no match: warning, scan again"| p4
  p4 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-cluster).

</details>

<details>
<summary>"Picked too many" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Picked too many"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the item"]
  d2{"does the task have a lot code?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity you took · entered twice"]
  p4["Choose: Do you confirm that you took too many?"]
  comando[["Sends pick.confirm"]]
  fin(["Green message: Picked «qty» of «sku» from «locationCode» (over the quantity, confirmed)."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> p1
  p1 -.->|"no match: warning, scan again"| p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 -.->|"no match: warning, scan again"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-over).

</details>

<details>
<summary>"Empty location" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Empty location"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the empty location"]
  d1{"Tapped 'More details'?"}
  p1["Type: Comment · can be skipped · behind 'More details'"]
  comando[["Sends pick.location_empty"]]
  fin(["Green message: Location «locationCode» reported empty."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p1
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-empty).

</details>

<details>
<summary>"Damaged item" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Damaged item"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the location"]
  p1["Scan: Scan the damaged item"]
  p2["Enter number: Damaged pieces"]
  p3["Type: What the damage is"]
  comando[["Sends pick.damaged"]]
  fin(["Green message: Reported «damagedQty» of «sku» damaged in «locationCode»."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> p1
  p1 -.->|"no match: warning, scan again"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p3
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-damaged).

</details>

<details>
<summary>"Pick from another location" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Pick from another location"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the location you're taking from"]
  p1["Scan: Scan the item"]
  p2["Enter number: Quantity · not asked if the task calls for 1"]
  p3["Type: Reason"]
  comando[["Sends pick.from_alternate"]]
  fin(["Green message: Picked «qty» of «sku» from «locationCode» (alternate location)."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"no match: warning, scan again"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p3
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-alternate).

</details>

<details>
<summary>"Substitute item" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Substitute item"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the substitute's location"]
  p1["Scan: Scan the substitute"]
  d2{"does the item use lots?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Substitute quantity"]
  p4["Type: Reason"]
  comando[["Sends pick.substitute"]]
  fin(["Green message: Substituted: «qty» of «sku» from «locationCode»."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-substitute).

</details>

<details>
<summary>"Undo pick" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Undo pick"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Enter number: Quantity you're returning to the location · entered twice"]
  p1["Type: What happened"]
  comando[["Sends pick.undo"]]
  fin(["Green message: Returned «qty» of «task.sku» to «task.from_location»."])
  salida(["Exit to the menu"])
  x0>"Report shortage (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p1
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-pick-undo).

</details>
<!-- rf-diagrama-surtir:fin -->

### 7.6 Replenish

```mermaid
flowchart LR
  A(["Replenish"]) --> B["Take a task"]
  B --> C{"Is what the task says<br/>in the reserve?"}
  C -->|yes| D["Scan the picking location"]
  D --> E(["Replenished; next task"])
  C -->|no, or fewer| F["Source out of stock:<br/>how many you found"]
  F --> G(["Moves what's there, requests a count<br/>of the source and looks for another"])
```

The supervisor (or the system) creates tasks to bring goods down from the reserve to
the picking location.

1. Tap **Replenish** and take a task.
2. *Scan the picking location* (the destination).
3. You see *Replenished … in …* and the next task is already yours.

If you get to the reserve and what the task says isn't there, tap **Source out of
stock** and type how many pieces you found: what's there is moved, a count of the
source is requested and the system looks for another source.

<!-- rf-diagrama-reabastecer:inicio -->
<details>
<summary>"Replenish" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Replenish"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the picking location"]
  comando[["Sends replenish.confirm"]]
  fin(["Green message: Replenished «task.sku» in «toLocationCode»: «result.qty or task.qty» pcs."])
  salida(["Exit to the menu"])
  x0>"Source out of stock (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p0
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
  p0 -.->|"button"| x0
  x0 -.-> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-replenish).

</details>
<!-- rf-diagrama-reabastecer:fin -->

### 7.7 Count

```mermaid
flowchart TD
  A(["Count"]) --> B["Take a task: one location"]
  B --> C["Scan the item"]
  C --> D["Lot, if it applies"]
  D --> E["Quantity counted"]
  E --> F{"More items?"}
  F -->|yes| C
  F -->|no| G["Finish count"]
  B -.->|empty location| Z["Scan the item shown on<br/>the card and enter 0"]
  Z --> G
  G --> H{"Any difference from the system?"}
  H -->|none| I(["It matches"])
  H -->|large, first count| J["Recount by someone else"]
  J --> B
  H -->|small, or already a recount| K(["Differences to approve:<br/>the supervisor applies or rejects, 8.5"])
```

Counts are **blind**: you don't see how much the system says there is, so that you
really count.

1. Tap **Count** and take a task (one location).
2. For each item you find in that location:
   1. *Scan the item*.
   2. *Lot*: only if the item is tracked by lot.
   3. *Quantity counted*.
   4. The line is saved and you're back at *Scan the item*.
3. When you finish the location, tap **Finish count (N lines)**. You see *Count of …
   sent: N lines.* and the next location is already yours.

| Computer | Phone |
|---|---|
| ![Count: counting tasks](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-contar.png?raw=true) | ![Count on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true) |

> [!IMPORTANT]
> An item that's in the location and that you don't scan counts as **zero**. If the
> location is empty, the **Finish count** button isn't enabled without lines: scan
> the item shown on the card and enter `0`. If the card doesn't show an item, let
> your supervisor know.

If the card says **Recount**, someone already counted and there was a large
difference: the system is asking for a different person to count again. If your
warehouse counts with the quantity in view, you'll see *System: ALI-ATUN lot … · 96*.

<!-- rf-diagrama-contar:inicio -->
<details>
<summary>"Count" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Count"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the item"]
  d1{"does the item use lots?"}
  p1["Scan: Lot · can be skipped"]
  p2["Enter number: Quantity counted"]
  comando[["Finish: sends count.submit with all the lines"]]
  fin(["Green message: Count of «task.from_location or task.to_location» sent: «lineCount» lines."])
  salida(["Exit to the menu"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"another line"| p0
  p2 -->|"Finish"| comando
  comando -.->|"the server rejects it: red message, correct it"| p2
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-count).

</details>
<!-- rf-diagrama-contar:fin -->

### 7.8 Move

```mermaid
flowchart LR
  A(["Move"]) --> B["Source location"]
  B --> C["Item or GS1-128"]
  C --> D["Lot, if it applies"]
  D --> E["Quantity"]
  E --> F["Destination location"]
  F --> G{"Is it allowed?"}
  G -->|part of it is reserved<br/>for an order| H["Only lets you move what's free"]
  H --> E
  G -->|the destination doesn't work| I["Red message with the reason"]
  I --> F
  G -->|yes| J(["Moved"])
```

To move loose goods from one location to another.

1. Tap **Move**.
2. *Scan the source location*.
3. *Scan the item* (or its GS1-128 label: it fills in lot and quantity).
4. *Lot*: only if the item is tracked by lot.
5. *Quantity*.
6. *Scan the destination location*.
7. You see *Moved 12 pcs of … from A-01-01 to B-02-03.*

| Computer | Phone |
|---|---|
| ![Move: first step](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-mover.png?raw=true) | ![Move on a phone, halfway through the flow](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true) |

If something in that location is reserved for an order, the system only lets you move
what's free.

<!-- rf-diagrama-mover:inicio -->
<details>
<summary>"Move" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Move"])
  p0["Scan: Scan the source location"]
  p1["Scan: Scan the item"]
  d2{"does the item use lots?"}
  p2["Scan: Lot · can be skipped"]
  p3["Enter number: Quantity"]
  p4["Scan: Scan the destination location"]
  comando[["Sends inventory.move"]]
  fin(["Green message: Moved «result.qty or qty» pcs of «sku» lot «lotCode» from «fromLocationCode» to «toLocationCode»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-move).

</details>
<!-- rf-diagrama-mover:fin -->

### 7.9 Pallets, cases and LPNs

```mermaid
flowchart TD
  A(["Build pallet"]) --> B["Location, label and pallet type"]
  B --> C["Item or case, lot and<br/>quantity twice"]
  C --> D{"Within TI × HI,<br/>height and weight?"}
  D -->|no| E["Warning: which limit and whose"]
  E --> C
  D -->|yes| F{"More?"}
  F -->|yes| C
  F -->|no| G["Close pallet: height and weight"]
  G --> H{"Within the limit?"}
  H -->|no| I["Take off a layer or change<br/>the pallet type"]
  I --> G
  H -->|yes| J(["Pallet closed"])
  J --> K["Move full pallet"]
  K -->|something is reserved| L["Doesn't move it: says which order"]
  J -.->|Break down with a reason| M(["Loose cases; the label<br/>is no longer used"])
```

Every labeled pallet, case or tote is an **LPN**. An LPN can hold others inside it: a
pallet (parent LPN) with cases (child LPNs or sub-LPNs), each with its **detail**:
item, lot and quantity.

```mermaid
flowchart TD
  T["Pallet LPN-000123<br/>(GMA 48 x 40 in)"] --> C1["Case LPN-000124"]
  T --> C2["Case LPN-000125"]
  T --> S["Loose on the pallet:<br/>ALI-ARROZ-1K lot L1 · 40 pcs"]
  C1 --> D1["ALI-ATUN lot L7 · 48 pcs"]
  C2 --> D2["ALI-ATUN lot L7 · 48 pcs"]
```

| Card | Steps | What the system checks |
|---|---|---|
| **Build pallet** | Location where you're building → pallet label (blank = new) → *Pallet type (GMA-48X40, EUR-1200X800…)*, optional and behind **More details** → item **or its case** → lot → quantity (asked **twice**). If you scanned the case, the quantity is in cases. | That you don't exceed cases per layer × layers (TI × HI), the height or the weight. |
| **Case to pallet** | Pallet → each case you add. | You can't put a pallet inside a case, or add a case from another owner, or add to a closed pallet. |
| **Move full pallet** | Pallet → destination location. | If something is reserved for an order, it tells you which one and doesn't move the pallet. |
| **Close pallet** | Pallet → measured height (cm) → scale weight (kg), if you have them. Both are behind **More details**: tap it before you scan the pallet. | If it goes over the limit of the warehouse, the pallet type or the customer, it says which limit and whose it is. |
| **Break down pallet** | Pallet → reason. | The cases are loose again, the goods stay in the location and the label is no longer used. |

The **Containers** screen shows an LPN's tree with its pieces, calculated weight and
height, its history, and the calculator **Build pallet: TI × HI pattern**.

![Containers: LPN tree and pallet calculator](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/contenedores.png?raw=true)

> [!TIP]
> Reference sizes that are usually registered: the American GMA pallet, 48 × 40
> inches (121.9 × 101.6 cm), and the European pallet, 120 × 80 cm. Your warehouse
> sets the height and weight limits based on its racks.

<!-- rf-diagrama-tarimas:inicio -->
<details>
<summary>"Build pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Build pallet"])
  p0["Scan: Scan the location where you're building"]
  p1["Scan: Scan the pallet label (blank = new) · can be skipped"]
  d2{"Tapped 'More details'?"}
  p2["Type: Pallet type (GMA-48X40, EUR-1200X800…) · can be skipped · behind 'More details'"]
  p3["Scan: Scan the item or its case"]
  d4{"does the item use lots?"}
  p4["Scan: Lot · can be skipped"]
  p5["Enter number: Quantity (in the unit you scanned) · entered twice"]
  comando[["Sends lpn.build"]]
  fin(["Green message: Added «qty» of «sku» to pallet «lpnCode or result.lpnCode or result.code»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"yes"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p5
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-lpn-build).

</details>

<details>
<summary>"Case to pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Case to pallet"])
  p0["Scan: Scan the pallet"]
  p1["Scan: Scan the case you're adding"]
  comando[["Sends lpn.nest"]]
  fin(["Green message: Case «lpnCode» added to pallet «parentLpnCode»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-lpn-nest).

</details>

<details>
<summary>"Move full pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Move full pallet"])
  p0["Scan: Scan the pallet (LPN)"]
  p1["Scan: Scan the destination location"]
  comando[["Sends lpn.move"]]
  fin(["Green message: Pallet «lpnCode» moved to «toLocationCode»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-lpn-move).

</details>

<details>
<summary>"Close pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Close pallet"])
  p0["Scan: Scan the pallet"]
  d1{"Tapped 'More details'?"}
  p1["Enter number: Measured height (cm), if you measured it · can be skipped · behind 'More details'"]
  d2{"Tapped 'More details'?"}
  p2["Enter number: Scale weight (kg), if you weighed it · can be skipped · behind 'More details'"]
  comando[["Sends lpn.close"]]
  fin(["Green message: Pallet «lpnCode» closed."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"yes"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-lpn-close).

</details>

<details>
<summary>"Break down pallet" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Break down pallet"])
  p0["Scan: Scan the pallet you're breaking down"]
  p1["Type: Reason"]
  comando[["Sends lpn.dismantle"]]
  fin(["Green message: Pallet «lpnCode» broken down."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p1
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-lpn-dismantle).

</details>
<!-- rf-diagrama-tarimas:fin -->

### 7.10 Pack

```mermaid
flowchart TD
  A(["Packing: picked order"]) --> B["Suggest boxes, optional"]
  B --> C["Open box or pallet"]
  C --> D["Scan item and quantity"]
  D --> E{"Was it picked for this order<br/>and not packed yet?"}
  E -->|no| F["Message: it hasn't been picked<br/>or it's already packed"]
  F --> D
  E -->|yes| G{"More in this box?"}
  G -->|yes| D
  G -->|no| H["Weight: scale or by hand"]
  H --> I{"Does the weight match?"}
  I -->|no| J["Warning: check the contents"]
  I -->|yes| K["Close box and print label"]
  J --> K
  K --> L{"Another box?"}
  L -->|yes| C
  L -->|no| M["Finish order"]
  M --> N{"Is everything picked<br/>in closed boxes?"}
  N -->|no| O["Says what's missing or extra"]
  O --> C
  N -->|yes| P(["Order packed"])
```

On the **Packing** screen (not on an RF card):

1. Tap the picked order in the list (*There are no picked orders to pack.* if there
   are none).
2. Optional: **Suggest boxes** (tells you which boxes from the catalog to use, by
   volume and weight) or **Packing list**.
3. Tap **Open box** (or **Open pallet** if the order ships on a pallet).
4. *Scan the item* → *Quantity of …* (1 is filled in) → Enter. Repeat for each item.
5. If a scale is connected (the top shows *Scale: … kg*), put the box on it: its
   weight is taken when you close the box, but only if it's stable. You can also type
   it in **Box weight** or tap **Use scale weight**. If the weight doesn't match
   what's expected, a warning appears so you can check the contents.
   Tap **Close box**. *Label ready* appears: type the **Printer code** and tap
   **Print**, or download the label.
6. **Another box** if the order needs more; **Back to the order** if you're done.
7. Tap **Finish order**: the system runs a blind check that everything picked is in
   closed boxes.

> **Label language.** The fixed text on a printed label comes out in the
> installation's language, not the one you chose. The built-in font on Zebra
> printers has no Chinese or Japanese, and the system always uses that font: in a
> Chinese or Japanese installation the fixed text comes out in English, and any data
> written in Chinese or Japanese characters (warehouse, customer, address) prints
> blank or as boxes, even if the on-screen preview looks fine. Print a test label
> before you use data with those characters.

![Packing](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/empaque.png?raw=true)

Typical messages: *ALI-ATUN hasn't been picked for this order (or it's all packed
already).*, *Only 4 of ALI-ATUN are picked and not packed.*, *The packing doesn't match
what was picked…* (it says what's missing or extra) and, if your warehouse packs piece
by piece, *Piece-by-piece packing: scan each piece, without entering a quantity.*

### 7.11 Load truck

```mermaid
flowchart TD
  A(["Load truck"]) --> B["Scan the load"]
  B --> C["Scan the dock door"]
  C --> C1{"Is it the load's dock door?"}
  C1 -->|no| C2["Message: the load is at another dock door"]
  C1 -->|yes| D["Scan the box or pallet"]
  D --> E{"Can it be loaded?"}
  E -->|it belongs to another load| X1["Don't load it: says<br/>which load and stop"]
  E -->|it's already on board| X2["Don't scan it twice"]
  E -->|it's still open| X3["Close it in packing"]
  E -->|out of stop<br/>order| X4["Blocks it or only warns,<br/>depending on your warehouse"]
  E -->|yes| F["Done"]
  F --> G{"More?"}
  G -->|yes| D
  G -->|no| H(["Tell the supervisor, who<br/>closes it with a seal: 8.7"])
```

1. Tap **Load truck**.
2. *Scan the load* (the number your supervisor gave you).
3. *Scan the dock door*.
4. *Scan the box or pallet you're loading*, one by one. Each scan shows
   **Done.**
5. When you finish, tell the supervisor so they can close the load with the seal.

The system rejects what doesn't belong: *Container … belongs to load … (stop 2): don't
load it on this truck.*, *… is already on this truck… Don't scan it twice.*, *… is
still open: close it in packing before you load it.*, *You're at dock door …, but load
… is at another dock door.*

Loading order: what's delivered last goes all the way inside the truck, so it's loaded
**first**; what's for the first stop stays near the doors. If your warehouse has this
set to "block", loading out of order shows a red message: *Reversed sequence: stop 3 is
delivered later and still has 2 pending; that goes all the way inside, load it first.*
With the default value ("warn"), the warning is recorded on the load for the
supervisor.

<!-- rf-diagrama-cargar:inicio -->
<details>
<summary>"Load truck" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Load truck"])
  previo0["Scan the load"]
  previo1["Scan the dock door"]
  previo_cmd[["Opens with load.start (once)"]]
  p0["Scan: Scan the box or pallet you're loading"]
  comando[["Sends load.scan"]]
  fin(["Green message: «containerCode» added to the load."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p0
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-load).

</details>
<!-- rf-diagrama-cargar:fin -->

### 7.12 Customer returns

```mermaid
flowchart TD
  A(["Receive return"]) --> B["Returns table and RMA"]
  B --> C["Per piece: item, quantity,<br/>lot, serial number and condition"]
  C --> D["Close receiving"]
  D --> E["Everything goes to quarantine"]
  E --> F(["Inspect return"])
  F --> G{"Destination"}
  G --> H["Restock as available"]
  G --> I["Recondition"]
  G --> J["Return to supplier"]
  G --> K["Leave in quarantine"]
  H -.->|damaged, expired or<br/>unknown serial number| X["It can't go back<br/>to available"]
```

**Receive return**: *Scan the returns table* → *Scan the RMA* (if there is one) → for
each piece: item, quantity, lot, expiration date, serial number, *What condition is it
in?* (**Good condition**, **Opened**, **Damaged**) and note → when you finish, **Close
receiving**. Everything stays in quarantine until it's inspected.

**Inspect return**: RMA → item → lot → serial number → quantity → *Destination*
(**Restock**, **Recondition**, **Return to supplier**, **Quarantine**) → destination
location if it goes back to available → reason. A piece that's damaged, expired or has
an unknown serial number can't go back to available.

<!-- rf-diagrama-devoluciones:inicio -->
<details>
<summary>"Receive return" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Receive return"])
  previo0["Scan the returns table"]
  previo1["Scan the RMA (can be skipped)"]
  previo_cmd[["Opens with rma.receive_open (once)"]]
  p0["Scan: Scan the item"]
  p1["Enter number: Quantity · suggested: 1"]
  d2{"does the item use lots?"}
  p2["Scan: Lot · can be skipped"]
  d3{"does the item use expiration dates?"}
  p3["Enter date: Expiration date · can be skipped"]
  d4{"does the item use serial numbers?"}
  p4["Scan: Serial number · can be skipped"]
  p5["Choose: What condition is it in? · suggested: good"]
  d6{"Tapped 'More details'?"}
  p6["Type: Note · can be skipped · behind 'More details'"]
  comando[["Sends rma.receive_line"]]
  fin(["Green message: Received «qty» of «sku» in the return («condition»)."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"yes"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"yes"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p6
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-return-receive).

</details>

<details>
<summary>"Inspect return" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Inspect return"])
  p0["Scan: Scan the RMA"]
  p1["Scan: Scan the item"]
  d2{"does the item use lots?"}
  p2["Scan: Lot · can be skipped"]
  d3{"does the item use serial numbers?"}
  p3["Scan: Serial number · can be skipped"]
  p4["Enter number: Quantity · suggested: 1"]
  p5["Choose: Destination"]
  d6{"is disposition restock?"}
  p6["Scan: Destination location (if it goes back to available) · can be skipped"]
  d7{"Tapped 'More details'?"}
  p7["Type: Reason · can be skipped · behind 'More details'"]
  comando[["Sends rma.inspect"]]
  fin(["Green message: Return «rmaNumber»: «qty» of «sku» to «disposition»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"yes"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"yes"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p7
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-return-inspect).

</details>
<!-- rf-diagrama-devoluciones:fin -->

### 7.13 Receive a transfer from another warehouse

```mermaid
flowchart LR
  A(["Receive transfer"]) --> B["Transfer number"]
  B --> C["Item, lot and quantity"]
  C --> D["Where you're leaving it"]
  D --> E{"Condition"}
  E -->|good| F["Available"]
  E -->|damaged| G["Damaged"]
  F --> H{"More items?"}
  G --> H
  H -->|yes| C
  H -->|no| I(["The supervisor closes what didn't<br/>arrive: lost or returning"])
```

1. **Receive transfer** → *Scan the transfer number*.
2. For each item: item, lot, quantity, *Scan where you're leaving it*, *Condition:
   good or damaged* (it comes filled in with "bueno", Spanish for good). Type one of
   these exact words: "good" or "damaged" ("bueno" and "dañado" also work); words in other
   languages aren't accepted. The condition is behind **More details**: if something arrived
   damaged, tap it before you scan where you're leaving it.

<!-- rf-diagrama-traspaso:inicio -->
<details>
<summary>"Receive transfer" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Receive transfer"])
  previo0["Scan the transfer number"]
  previo_cmd[["Opens with inventory.transfer_receipt_start (once)"]]
  p0["Scan: Scan the item"]
  d1{"does the item use lots?"}
  p1["Scan: Lot · can be skipped"]
  p2["Enter number: Quantity · suggested: 1"]
  p3["Scan: Scan where you're leaving it"]
  d4{"Tapped 'More details'?"}
  p4["Type: Condition: good or damaged · can be skipped · behind 'More details' · suggested: bueno"]
  comando[["Sends inventory.transfer_receive"]]
  fin(["Green message: Received «qty» of «sku» lot «lotCode» from the transfer in «toLocationCode»."])
  salida(["Exit to the menu"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"yes"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"yes"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-transfer-receive).

</details>
<!-- rf-diagrama-traspaso:fin -->

### 7.14 Kits and assembly

```mermaid
flowchart LR
  S(["The supervisor creates the order<br/>in VAS work"]) --> A["Stage components: order,<br/>source, component, lot, quantity"]
  A --> B["Build kit: order, kits<br/>built and kit lot"]
  B --> C(["Kits in inventory"])
```

**Stage components**: kit order → source → component → lot → quantity. **Build kit**:
kit order → *Kits built* → kit lot. The supervisor creates the orders in **VAS
work**.

<!-- rf-diagrama-kits:inicio -->
<details>
<summary>"Stage components" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Stage components"])
  p0["Scan: Scan the kit order"]
  p1["Scan: Scan the source location"]
  p2["Scan: Scan the component"]
  d3{"does the item use lots?"}
  p3["Scan: Lot · can be skipped"]
  p4["Enter number: Quantity"]
  comando[["Sends kit.stage"]]
  fin(["Green message: Staged «qty» of «sku» for order «woNumber»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"yes"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p4
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-kit-stage).

</details>

<details>
<summary>"Build kit" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Build kit"])
  p0["Scan: Scan the kit order"]
  p1["Enter number: Kits built · suggested: 1"]
  p2["Scan: Kit lot · can be skipped"]
  comando[["Sends kit.build"]]
  fin(["Green message: Built «qty» kits for order «woNumber»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p2
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-kit-build).

</details>
<!-- rf-diagrama-kits:fin -->

### 7.15 Indirect time (labor)

```mermaid
flowchart LR
  A(["Labor → My indirect time"]) --> B["Reason"]
  B --> C["Start"]
  C --> D["When you're back: Finish"]
  D --> E(["It counts toward your performance"])
  D -.->|it was recorded wrong| F(["The supervisor voids it"])
```

When you're not on a task in the system (meeting, cleaning, waiting, training,
maintenance, break), record it so your productivity is measured properly: **Labor → My
indirect time**, choose the reason, **Start** and, when you're back, **Finish**. Under
**My performance today** you can see your tasks and times.

---

## 8. Supervisors: daily tasks

### 8.1 Start of shift (quick list)

```mermaid
flowchart LR
  P["Yard"] --> R["Receiving"] --> AP["Approvals"] --> C["Today's ABC counts"] --> O["Waves for the shift"] --> T["Stuck tasks"]
```

1. **Yard**: what's at the gatehouse, which doors are free, urgent alerts.
2. **Receiving**: open receipts, discrepancies and pending inspections.
3. **Approvals**: what your team left waiting.
4. **Counts and control → Counts**: generate **Today's counts (ABC program)**.
5. **Waves**: plan and release the ones for the shift.
6. **Tasks**: who has what, and what's stuck.

### 8.2 Receiving board

```mermaid
flowchart TD
  A(["Open receipt"]) --> B["Putaway preview"]
  B --> C{"Destinations OK?"}
  C -->|no| D["Change destination"]
  D --> C
  C -->|yes| E["Release putaway"]
  A --> F["Close receipt"]
  F --> G{"Any differences?"}
  G -->|no| H(["Closed"])
  G -->|yes| I["Discrepancies and investigations"]
  I -->|unknown item| J(["Identify or Return"])
  I -->|shortage, overage, damaged…| K(["Resolved: write what was done"])
  A -.->|the document is waiting for<br/>another delivery| L(["Close with shortage and a reason"])
  A -.->|pending inspection| M(["Quality: section 10"])
```

![Receiving: the supervisor's board](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true)

At the top are the indicators: **Open receipts**, **Pending documents**, **Open
discrepancies**, **Pending inspections** and **Pending putaways**. Below, five blocks:

| Block | What you do |
|---|---|
| **Open receipts** | **Putaway** opens the putaway preview; **Close** closes the receipt and records differences. |
| **Pending documents** | Notices and orders waiting for another delivery. **Preview**, or **Close with shortage** (it asks for the reason, for example *The supplier won't send what's pending*). |
| **Putaway for …** (preview) | Check each destination; change the **Destination location** and tap **Change destination**; when you're done, **Release putaway**. |
| **Discrepancies and investigations** | Each type has a clear name: *Shortage*, *Overage*, *Not on the document*, *Unknown item*, *Damaged*, *Refused at dock*, *Code typed in (didn't scan)*, *Arrived late*, *Short shelf life*, *Temperature*, *Lot different from the one announced*… An unknown item is closed with **Identify** (type the SKU it has now been registered with) or **Return**; everything else with **Resolved** (write what was done). |
| **Pending quality inspections** | **Approve**, **Reject** or **Partial** (see [section 10](#10-quality-and-inspection)). |

On a phone:

![Receiving on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/recepcion.png?raw=true)

### 8.3 Orders and waves

```mermaid
flowchart TD
  A(["Open orders"]) --> C["Plan wave: template, method,<br/>customer, cutoff time"]
  C --> D["Preview"]
  D --> E{"Expected shortages?"}
  E -->|yes| F["Check replenishment or the<br/>shortage decision"]
  F --> G
  E -->|no| G["Plan wave: allocates by<br/>FIFO, FEFO or your rule"]
  G --> H{"Waiting for replenishment?"}
  H -->|no| I["Release: creates the picking tasks"]
  H -->|yes| J["Wait, or release without<br/>waiting for replenishment"]
  J --> I
  I --> K(["Picking, packing and shipping"])
  G -.->|Cancel with a reason| M(["What was picked goes back<br/>through return-to-stock tasks"])
  A -.->|no waves| N["Continuous release"]
  N --> I
```

**Orders** shows each order with its status. Buttons on each row: **Allocate**
(reserves inventory by FIFO, FEFO or your warehouse's rule) and **Ship** (once it's
picked or packed). At the top there's a quick **Plan wave**: *Staging location*,
*Method* (**By order**, **Batch (several orders together)**, **By zone**) and **Plan
with open orders**.

| Computer | Phone |
|---|---|
| ![Orders](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/pedidos.png?raw=true) | ![Orders on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/pedidos.png?raw=true) |

The **Waves** screen gives you more control:

1. In **Plan a wave**, choose a **Template** (or fill in the fields): *Staging
   location*, *Method* (by order, batch, **Pick-and-pass**, **Cart (cluster, one
   container per order)**), *Customer*, *Cutoff time*, *Maximum orders*.
2. Tap **Preview**: you'll see tasks by zone and **Expected shortages**. If there are
   any, you get *Shortages are expected: check replenishment or the shortage decision
   before you release.*
3. Tap **Plan wave**.
4. In the **Waves** list: **Release** creates the picking tasks. If the wave is waiting
   for replenishment, **Release without waiting for replenishment**. **Details** shows
   tasks by zone, shortages, picking exceptions and orders.
5. To **Cancel** a wave you have to give a reason; what was picked goes back to its
   location through return-to-stock tasks.

You can also work without waves with **Continuous release (no wave) → Release next
orders**, and save **Wave templates** (code, name, staging, method, customer, cutoff
time, orders per cart).

![Waves](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true)

### 8.4 Tasks

```mermaid
flowchart LR
  A(["Task created"]) --> B["Open"]
  B --> C["Taken by someone"]
  C --> D(["Done"])
  C -.->|Back or end of shift| B
  B -.->|it won't be done anymore| E(["Cancel"])
```

**Tasks** lists the open work with type, status, priority, source, destination, item,
lot, quantity, done and who has it. Filter by type (the list shows the keys: `putaway`,
`pick` for picking, `count` for counts, `replenish` for replenishment and `move` for
movements).
**Cancel** cancels a task that won't be done anymore.

| Computer | Phone |
|---|---|
| ![Tasks](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/tareas.png?raw=true) | ![Tasks on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/tareas.png?raw=true) |

### 8.5 Counts and inventory control

```mermaid
flowchart TD
  A(["Today's ABC counts, event-based<br/>or physical count"]) --> B["Counting tasks sent to the floor"]
  A -.->|physical count| F["Locations frozen<br/>until you close it"]
  B --> C["Differences to approve"]
  C --> D{"Is there another explanation?<br/>another location, data entry error"}
  D -->|yes| E["Reject, request another count<br/>or correct: section 13"]
  D -->|no| G["Apply: it's a real adjustment"]
  G -->|large in quantity or value| H(["Requires approval"])
  G --> I(["Inventory adjusted"])
```

The **Counts and control** screen has tabs:

| Tab | What it's for | Buttons |
|---|---|---|
| **Counts** | ABC program and physical count | **Today's counts (ABC program)**, **Find event-based counts**, **Start physical count** (freezes the locations: *no one will be able to move inventory there until you close it*); on each plan, **Close** and **Cancel**. |
| **Differences to approve** | What was counted against the system | **Apply** (note "Count difference reviewed") or **Reject** (it asks whether to request another count). |
| **Accuracy (IRA)** | How accurate the inventory is | Read only. |
| **Holds** | Stop an item, lot, owner or location | **Hold** (reason with 5 letters or more) and **Release** (a different person). |
| **Transfers** | Shipments between warehouses | **Close: lost**, **Close: returning**, **Cancel**. |
| **Replenishment** | Bring goods down from reserve to picking | **Generate replenishment**, **Urgent**; **Consolidate half-empty locations → Create task**. |

| Computer | Phone |
|---|---|
| ![Counts and control](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/control.png?raw=true) | ![Counts and control on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/control.png?raw=true) |

> [!IMPORTANT]
> Before you **Apply** a difference, check whether the goods are in another location
> or there was a data entry error. Applying a difference is an **adjustment** (a real
> loss or find). If it was human error, **Reject** it and correct the movement (see
> [section 13](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage)).

### 8.6 Approvals

```mermaid
flowchart TD
  A(["Someone requests something<br/>that needs approval"]) --> B["It waits in Approvals"]
  B --> C["Read the reason and the impact"]
  C --> D{"Who approves?"}
  D -->|whoever requested it| X1["You can't approve your<br/>own request"]
  D -->|someone else| E{"Is it destructive?"}
  E -->|yes, and no second factor| X2["Sign in with a second factor"]
  X2 --> E
  E -->|no, or with a second factor| F{"Decision"}
  F -->|Approve| G(["It runs right then"])
  F -->|Reject with a reason| H(["Nothing is done"])
```

This is where you find what other people requested and needs approval: receiving more
than expected, large adjustments, voiding a receipt, destroying goods, corrections
outside the time window, partial load closes.

1. Read the reason and the **impact** (how many pieces, worth how much).
2. **Approve** (with an optional note) or **Reject** (it asks why).
3. When you approve, the action runs right then.

| Computer | Phone |
|---|---|
| ![Approvals](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) | ![Approvals on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/aprobaciones.png?raw=true) |

If you see *You can't approve your own request: it has to be someone else.*, pass it to
another supervisor. If you see *To approve a destructive action, you must have signed
in with a second factor (MFA)*, turn on the second factor, sign out and sign in again.

### 8.7 Dock doors and loads

```mermaid
flowchart TD
  A(["Schedule appointment in Dock doors"]) -->|dock door taken at that time| A
  A --> B["Create load with stops<br/>in delivery order"]
  B --> C["Assign orders to each stop"]
  C --> D["Load truck on the floor: 7.11"]
  D --> E["Seal number → Close load"]
  E --> F{"Is the seal valid and new?"}
  F -->|no| X1["Different format or seal<br/>already used: another seal"]
  X1 --> E
  F -->|yes| G{"Are all the containers<br/>on board?"}
  G -->|no| X2["Partial close with a reason<br/>and approval"]
  G -->|yes| H["Ship"]
  X2 --> H
  H --> I(["Manifest, bill of lading and loading list"])
  E -.->|Reopen| R["Breaks the seal: use a new one"]
```

**Dock doors**: choose *Day*, *Dock door*, *Type*, *Time*, *Minutes* and *Reference*
(the notice or shipment) and tap **Schedule**. The system won't allow two trucks at the
same dock door at the same time.

![Dock doors](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/andenes.png?raw=true)

**Loads**:

1. Create the load: *Number (blank = automatic)*, *Carrier (code)*, *Vehicle* (**Dry
   van**, **Reefer**, **Flatbed**, **Van**), *Maximum weight (kg)*, *Maximum volume
   (m³)*, *Pallet positions*, *Earliest departure*, *Latest departure* and the **Stops,
   one per line, in delivery order (the first one is delivered first)**. Tap **Create
   load**.
2. Open the load with **View**. At the top you see **Containers on board**, **Weight**,
   **Pallet positions** and **Orders**.
3. **Assign to stop**: choose the *Stop* and type the *Orders (separated by commas)*.
4. The loader puts the containers on the truck with **Load truck** in RF.
5. Type the **Seal number** and tap **Close load**. If containers are missing, it can
   only be closed with a *Reason for partial close* and approval.
6. **Ship**. Print the **Manifest**, **Bill of lading (BOL)** (*Carta Porte* in Mexico) or **Loading list** with
   **Print or save PDF**.

Other buttons: **Unload container** (with a reason), **Change dock door**, **Add
stop**, **Reopen (breaks the seal)** and **Cancel load** (the orders are free for
another one).

| Computer | Phone |
|---|---|
| ![Loads](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) | ![Loads on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/cargas.png?raw=true) |

Seal messages: *Enter the seal number to close the load.*, *Seal … doesn't have the
expected format…*, *Seal … was already used on load … A seal can't be reused*, *… was
already broken when this load was reopened: use a new seal.*

### 8.8 Returns, VAS and kits

```mermaid
flowchart TD
  A(["Authorize RMA: order,<br/>reason and items"]) --> B{"Within the return window?"}
  B -->|no| B1["Requires approval"]
  B -->|yes| C["It arrives and is received: 7.12"]
  B1 --> C
  C --> D["To inspect"]
  D --> E{"Destination"}
  E --> F(["Restock as available"])
  E --> G(["Recondition: creates VAS work"])
  E --> H(["Return to supplier → Ship"])
  E --> I(["Leave in quarantine"])
  E --> J["Destroy"]
  J --> K(["Method, witness, certificate number or photo,<br/>and approval by another person"])
```

**Returns**:

1. **Authorize return (RMA)**: *Original order*, *Reason* and *Items: one line per
   item, "SKU, quantity"*. Outside the return window, it requires approval.
2. **To inspect**: **Inspect** → quantity, *Destination* (**Restock as available**,
   **Recondition (creates VAS work)**, **Return to supplier**, **Leave in quarantine**,
   **Destroy (requires approval and evidence)**), reason, destination location → **Save
   decision**. To destroy, it asks for *Destruction method*, *Witness* and *Certificate
   number or photo*.
3. **RMA**: **Close** (even if goods are missing) or **Cancel**.
4. **Returns to supplier**: **Ship**.

![Returns](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/devoluciones.png?raw=true)

**VAS work**: **Label**, **Relabel**, **Gift wrap** and **Light assembly** tasks with
**Start**, **Passed**, **Failed**, **Finish**. **Add VAS to an order** (order, line,
service, instructions). **Kit build and breakdown orders**.

![VAS work](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/trabajo-vas.png?raw=true)

### 8.9 Inventory and "What is this code?"

```mermaid
flowchart LR
  A(["Type or scan a code"]) --> B{"What is it?"}
  B -->|location| C["What's in it"]
  B -->|item| D["Where it is and how much"]
  B -->|LPN| E["Its contents and history"]
  B -->|nothing| F["Not found"]
```

In **Inventory**, type any code (location, item or LPN) in **What is this code?
(location, item or LPN)** and tap **Search**. Below is the table of balances with a
search box and **Export CSV**.

| Computer | Phone |
|---|---|
| ![Inventory](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | ![Inventory on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/inventario.png?raw=true) |

On a phone, the first 100 balances are loaded; use the search box for the rest.

### 8.10 Metrics and labor

**Metrics** shows **Orders shipped**, **On time**, **Fill rate**, **Perfect lines**,
**Inventory accuracy**, **Dock to stock**, **Open orders** and **Open tasks**, plus
adjustments by type, people and relocation suggestions.

| Computer | Phone |
|---|---|
| ![Metrics](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Metrics on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/indicadores.png?raw=true) |

**Labor** shows performance **By person and shift**, the **Standards** (fixed seconds,
per unit and per location for each task type) and **Indirect time** (with **Void** if it
was recorded wrong).

![Labor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

---

## 9. Gatehouse and yard

The yard is the space between the entrance gatehouse and the dock doors. Trailers and
containers park there in **slots**, and the **yard driver** takes them to the door when
it's time to load or unload.

```mermaid
flowchart LR
  E[The truck arrives] --> CI["Gatehouse: check-in"]
  CI -->|appointment, seal and time OK| CJ[Slot assigned]
  CI -->|no appointment or off schedule| ES[Waiting]
  CI -->|different seal, or loaded without a seal| RT[On hold]
  ES -->|supervisor releases| CJ
  RT -->|supervisor checks and releases| CJ
  CJ -->|yard driver's task| PU[Dock door]
  PU -->|unload or load| CJ
  CJ --> SA["Gatehouse: check-out with seal"]
```

### 9.1 Record a check-in at the gatehouse (RF)

1. In **Floor (RF)**, tap **Gatehouse**.
2. *Scan or type the trailer number*.
3. *Carrier* (code), or **Skip**.
4. *Is it loaded or empty?*: **Loaded** or **Empty**.
5. *Scan the seal* (if it's loaded, there almost always is one).
6. *Appointment reference (ASN or shipment), if any*.
7. *License plate* and *Driver's name*.
8. *Equipment type*: **Trailer**, **Container**, **Tractor** or **Truck**.
9. **Done.** The system assigns it a slot, or leaves it at the gatehouse if there's no
   room (*No slot is available: the equipment stays at the gatehouse until one opens
   up.*).

If something doesn't add up, the equipment comes in but stays **waiting** or **on
hold**:

| Situation | Result |
|---|---|
| *Arrived without an appointment.* | Waiting, refused or allowed, depending on your warehouse. |
| *Arrived 45 min late for its appointment (tolerance 30 min).* / *Arrived … early…* / *Appointment … is for …, not today* | Same: depends on your warehouse. |
| *The appointment expected equipment … and … arrived* / *The appointment belongs to another carrier.* | Waiting. |
| *Seal 1234567 is different from the expected 1234576.* | **On hold.** It doesn't go to a door or leave until a supervisor checks it. |
| *Arrived loaded and without a seal.* | **On hold** (if your warehouse requires a seal). |

> [!WARNING]
> A different seal can be a data entry error or a sign that someone opened the trailer
> on the way. Don't cut the seal or unload: tell the supervisor, who compares it with
> the documents and releases it in **Yard → Equipment on site → Release**.

<!-- rf-diagrama-caseta:inicio -->
<details>
<summary>"Gatehouse" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Gatehouse"])
  p0["Scan: Scan or type the trailer number"]
  p1["Scan: Carrier · can be skipped"]
  p2["Choose: Is it loaded or empty?"]
  p3["Scan: Scan the seal · can be skipped"]
  p4["Scan: Appointment reference (ASN or shipment), if any · can be skipped"]
  p5["Type: License plate · can be skipped"]
  p6["Type: Driver's name · can be skipped"]
  p7["Choose: Equipment type · suggested: trailer"]
  comando[["Sends yard.check_in"]]
  fin(["Green message: Check-in recorded: «number» («loadState»)."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"the server rejects it: red message, correct it"| p7
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-yard-check-in).

</details>
<!-- rf-diagrama-caseta:fin -->

### 9.2 Move a trailer (yard driver)

```mermaid
flowchart LR
  A(["Move trailer"]) --> B["Take a move"]
  B --> C["Scan the trailer"]
  C --> D["Where it is"]
  D --> E["Where you left it"]
  E --> F{"Is the door free?"}
  F -->|occupied or blocked| G["Rejected: choose another"]
  G --> E
  F -->|yes| H{"Is it the task's destination?"}
  H -->|no| I["Reason"]
  H -->|yes| J(["Moved"])
  I --> J
```

1. Tap **Move trailer** and take a move from the list.
2. *Scan the trailer*.
3. *Scan where it is (slot or door)*.
4. *Scan where you left it*.
5. *Reason if it's not the task's destination*, or **Skip**.

The system rejects doors that are occupied or blocked.

<!-- rf-diagrama-patiero:inicio -->
<details>
<summary>"Move trailer" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Move trailer"])
  tarea["Take the task from the list (or it comes up on its own when you finish the previous one)"]
  p0["Scan: Scan the trailer"]
  p1["Scan: Scan where it is (slot or door)"]
  p2["Scan: Scan where you left it"]
  d3{"is toCode different from what the task asked for?"}
  p3["Type: Reason if it's not the task's destination · can be skipped"]
  comando[["Sends yard.move_confirm"]]
  fin(["Green message: Trailer «number» moved to «toCode»."])
  salida(["Exit to the menu"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no match: warning, scan again"| p0
  p0 --> p1
  p1 -.->|"no match: warning, scan again"| p1
  p1 --> p2
  p2 -.->|"no match: warning, scan again"| p2
  p2 --> d3
  d3 -->|"yes"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p3
  comando --> fin
  fin -.->|"next task"| tarea
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-yard-move).

</details>
<!-- rf-diagrama-patiero:fin -->

### 9.3 The Yard screen

```mermaid
flowchart TD
  A(["Check-out: number and seal"]) --> B{"Is it leaving loaded?"}
  B -->|no| E(["Check-out recorded"])
  B -->|yes| C{"Is the load closed, and does the seal<br/>match the one on record?"}
  C -->|yes| E
  C -->|no| D["Don't let it leave: check it"]
  R(["Equipment waiting or on hold"]) --> L["Supervisor: Release with a reason"]
  L --> P["Slot or door"]
```

![Yard: doors, slots, alerts and moves](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

At the top: **Equipment in yard**, **Open doors**, **Pending moves** and **Urgent
alerts**. Then **Alerts**, **Doors** (with their status, whether they're refrigerated,
and their appointment), **Yard areas** (occupied slots) and **At the gatehouse, no
slot**. Below are the forms:

- **Check-in**: the same as the Gatehouse card → **Record check-in**.
- **Request move** (supervisors): *Number* and *Destination (door, slot or "auto")* →
  **Create task for the yard driver**. With `auto`, the system chooses the right free
  door.
- **Check-out**: *Number*, *Seal* and, if it leaves still loaded with what it brought,
  *Reason* → **Record check-out**. Loaded equipment only leaves with its load closed and
  the seal you read matching the one on record: otherwise, *The seal you read … doesn't
  match the one on record …: check it before you let it leave.*
- **Block or release door**: *Door*, *Reason* → **Block** / **Release** (damaged ramp,
  cleaning).
- **Pending moves** with **Cancel**, and **Equipment on site** with **Release** (for
  equipment that's waiting or on hold; it asks for a reason).

![Yard on a phone](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/patio.png?raw=true)

---

## 10. Quality and inspection

Quality decides what happens to whatever is **on hold**: goods that went into
quarantine, goods that arrived with a short shelf life or too warm (if your warehouse
holds them instead of refusing them), or customer returns.

> [!IMPORTANT]
> Whoever receives shouldn't be the one who releases. The Floor operations role can't
> decide inspections; give Quality a role with inspection permission (Supervisor, or a
> "Quality" role created in **Roles and permissions**).

### 10.1 Decide an inspection on the scanner

```mermaid
flowchart TD
  A(["Inspect"]) --> B["Scan the inspection INS-…"]
  B --> C{"Is it already decided, or is the<br/>putaway halfway done?"}
  C -->|yes| X["Message: it can't be decided"]
  C -->|no| D{"Decision"}
  D -->|approved| E(["Leaves quarantine with<br/>its putaway task"])
  D -->|partial| F["Quantity approved and rejected:<br/>they add up to what was inspected"]
  D -->|rejected| G["Rejected goods go to: damaged<br/>or return to supplier"]
  F --> G
  G --> H["Reason is required"]
  H --> I(["Rejected goods are damaged or<br/>ready to return"])
  F -.-> E
```

1. Tap **Inspect**.
2. *Scan the inspection (INS-…)*: the label or the number given at receiving.
3. *Decision*: the buttons are **Approved**, **Rejected** and **Partial**.
4. If it's partial: *Quantity approved* and *Quantity rejected* (they must add up to
   what was inspected, and neither can be zero).
5. *Rejected goods go to*: **Damaged** or **Return to supplier**.
6. *Reason / note*: required if you reject anything. It's behind **More details**: tap it
   before you choose the *Decision*, and the note comes up at the end.
7. **Done.** What was approved leaves quarantine with its putaway task; what was rejected
   is marked as damaged or ready to return.

<!-- rf-diagrama-inspeccion:inicio -->
<details>
<summary>"Inspect" screens, step by step (generated from the RF scanner engine)</summary>

```mermaid
flowchart TD
  inicio(["Tap Inspect"])
  p0["Scan: Scan the inspection (INS-…)"]
  p1["Choose: Decision"]
  d2{"is result partial?"}
  p2["Enter number: Quantity approved (if partial) · can be skipped"]
  d3{"is result partial?"}
  p3["Enter number: Quantity rejected (if partial) · can be skipped"]
  d4{"is result rejected or partial?"}
  p4["Choose: Rejected goods go to · can be skipped"]
  d5{"Tapped 'More details'?"}
  p5["Type: Reason / note · can be skipped · behind 'More details'"]
  comando[["Sends receipt.inspection_decide"]]
  fin(["Green message: Inspection «inspectionNumber»: «result»."])
  salida(["Exit to the menu"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"yes"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"yes"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"yes"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"yes"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"the server rejects it: red message, correct it"| p5
  comando --> fin
  fin -.->|"next"| p0
  fin --> salida
```

Details of each screen in the [flow reference](../../../referencia/flujos-rf.md#flujo-inspect).

</details>
<!-- rf-diagrama-inspeccion:fin -->

### 10.2 Decide from the computer

It's the same flow as in [10.1](#101-decide-an-inspection-on-the-scanner), from **Receiving → Pending quality
inspections**.

```mermaid
flowchart LR
  A(["Pending inspection"]) --> B{"Button"}
  B -->|Approve| C(["Leaves quarantine"])
  B -->|Reject| D{"Return it to the supplier?"}
  D -->|yes| E(["Ready to return"])
  D -->|no| F(["Damaged"])
  B -->|Partial| G(["Quantities approved and rejected"])
```

In **Receiving → Pending quality inspections**: **Approve**, **Reject** (it asks *Return
it to the supplier? (Cancel = mark as damaged)* and the reason) or **Partial**.

Messages: *Inspection INS-… has already been decided*, *The putaway for INS-… is halfway
done: finish it before you decide or return.*, *Say what to do with the rejected
goods…*, *Explain the reason for the rejection in the note.*

### 10.3 Hold and release

```mermaid
flowchart LR
  A(["Holds"]) --> B["Type: item, lot,<br/>owner or location"]
  B --> C["Code and reason"]
  C --> D["Hold: it stops being allocated<br/>to orders"]
  D --> E{"Who releases it?"}
  E -->|whoever placed the hold| X["Not allowed"]
  E -->|someone else| F(["Release with a reason"])
```

To stop something from shipping without moving it (lot recall, suspected contamination,
customer claim):

1. **Counts and control → Holds**.
2. Choose the type: **Item**, **Lot**, **Owner** or **Location**.
3. Type the code (and the lot) and the **Reason**.
4. **Hold**. Whatever is on hold stops being allocated to orders.
5. To lift it: **Release** and answer *Why is it being released?* It must be done by
   **someone other** than the person who placed the hold.

### 10.4 Returns and destruction

```mermaid
flowchart LR
  A(["Destroy"]) --> B["Method, witness and<br/>certificate number or photo"]
  B --> C{"Does another person approve?"}
  C -->|yes| D(["Destroyed, with evidence"])
  C -->|no| E(["Not destroyed"])
```

Inspecting returns is explained in [8.8](#88-returns-vas-and-kits). Destroying always requires evidence
(method, witness, certificate number or photo) and approval by another person.

---

## 11. Auditing

The **Audit (read only)** role sees everything and can't change anything.

### 11.1 The audit log and its chain

```mermaid
flowchart LR
  A(["Audit"]) --> B["Filter and export"]
  A --> C["Verify the chain"]
  C --> D{"Is it intact?"}
  D -->|yes| E(["Chain intact"])
  D -->|no| F(["Says which record broke it:<br/>tell Administration"])
```

**Audit** shows who did what and when. Each record is chained to the one before it: if
someone alters the history, the verification detects it.

1. Go to **Audit**. The table shows the last 300 records: date, person, action, what was
   touched, and how it was before and after.
2. Filter by person, action or date with the table's search box, and download what you
   need with **Export CSV**.
3. Tap **Verify the chain**. The result says whether the chain is intact or which record
   broke it.

![Audit](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

### 11.2 What to check

| Question | Where |
|---|---|
| How much inventory was adjusted, and why? | **Report builder** → source *Inventory movements*, filter by category. |
| How many corrections were human error and not a shortage? | The same report: column *Is correction* and category `human_error`. |
| How accurate is the inventory? | **Counts and control → Accuracy (IRA)** and **Metrics**. |
| Who approved what? | **Approvals** and **Audit**. |
| Did anyone sign in at odd hours or get many passwords wrong? | **Security → Open alerts**. |
| What changed in the warehouse's rules? | **Settings** (each value says which level it came from) and the history in **Custom rules**. |

![Report builder](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

In **Report builder** you choose the source, columns and filters, see the **Preview** and
download **Excel** or **CSV**. Tap **Open** to open a saved report.

---

## 12. What to do in each floor exception

### 12.1 Quick table

The picking exceptions, which are the most common ones, in a single tree:

```mermaid
flowchart TD
  A(["You go to pick and something isn't right"]) --> B{"What happened?"}
  B -->|there are fewer| C["Report shortage, in the task"]
  B -->|there's nothing| D["Empty location card"]
  B -->|I took too many| E["Picked too many card"]
  B -->|it's damaged| F["Damaged item card"]
  B -->|it's in another spot| G["Pick from another location card"]
  B -->|there's none, but there's a substitute| H["Substitute item card"]
  B -->|I picked by mistake| I["Undo pick card"]
  C --> Z(["The system reassigns, requests a count<br/>and records everything"])
  D --> Z
  F --> Z
  G --> Z
  E -->|over the tolerance| E1(["Return the extra<br/>to the location"])
  H -->|the customer doesn't accept substitutes| H1(["It isn't substituted"])
  I --> I1(["It goes back to its location and<br/>the task is pending again"])
```

| This happened | Do this | What the system does |
|---|---|---|
| **Shortage while picking**: there are fewer than the task calls for | In the task, **Report shortage** and answer *How many pieces did you find in …?* | Takes what's there, frees up the rest, looks for another location, requests a count of that location and, if there's none left, applies the shortage decision (ship partial, backorder or cancel the line). |
| **Empty location** | **Empty location** card → same task → scan the location → comment. | Creates a count, and reassigns this task and any others that pointed there. It only accepts the task's location. |
| **Over-pick**: you took too many | **Picked too many** card → same task → location, item, lot, *Quantity you took* (twice) → **yes**. | If your warehouse has a tolerance, it accepts it and records the excess. Physically return whatever isn't part of the order to the same location (in the system it never left); it only stays in the order if the customer accepts receiving extra. Without a tolerance you see *Only N left to pick in this task.*; if you go over the tolerance, *…the over-pick tolerance is X: return the extra to the location.* In both cases, return the extra and confirm the right quantity in **Pick**. |
| **You picked by mistake** (another order, another quantity) | **Undo pick** card → same task → quantity you're returning (twice) → what happened. | Returns the quantity to its location with a reversing movement, and the task is pending again. If it's already packed, take it out of the box first. |
| **Damaged item** in the location | **Damaged item** card → same task → location, item, damaged pieces, what the damage is. | Changes it to damaged status in the same place (quality decides) and reassigns from other inventory. |
| **You found it in another spot** | **Pick from another location** card → same task → location you're taking from, item, quantity, reason. | Moves the reservation to that location and confirms. |
| **The item is missing and there's a substitute** | **Substitute item** card → substitute's location, substitute, lot, quantity, reason. | Only if the substitute is registered and the customer accepts it (*This order's customer doesn't accept substitutes.*). |
| **Unknown item** when receiving | **Unknown item** card. | Puts it on hold and opens an investigation. |
| **It arrived damaged** | In **Receive**: *How many are damaged* and the reason; if you don't accept it, **Refuse at dock** with the reason **Damaged**. | Damaged goods come in as damaged, or don't come in and stay on record as a claim. |
| **Location full** when putting away | In the task, **Location full**. | Suggests another and records it. |
| **The location doesn't work** (temperature, hazardous, mixing, weight) | Read the message and look for another location. | Doesn't move anything. |
| **Source out of stock** in replenishment | In the task, **Source out of stock**. | Moves what's there, requests a count, looks for another source. |
| **End of shift, halfway through** | **Leave unfinished** (putaway) or **Back** (lets go of the task). | What's left is free for someone else. |
| **The code won't scan** | Type the code; if it says *You need to scan here…*, use the camera or ask for a new label. | At receiving, it records it as *Code typed in (didn't scan)*. |
| **You scanned something different from what's expected** | Scan again; if you're sure, scan it once more. | The server checks it and rejects it if it doesn't belong. |
| **Different seal** at the gatehouse | Don't cut the seal. Tell the supervisor. | Keeps the equipment on hold until it's released. |
| **Container from another load** | Don't load it. | Tells you which load and stop it belongs to. |
| **The packing doesn't match** | Read what's missing or extra; open the right box. | Doesn't finish the order until it matches. |
| **Large difference in a count** | Nothing: someone else will recount. | Requests a recount. |
| **It's pending approval** | Carry on with the rest and tell your supervisor. | It waits in **Approvals**. |
| **One of your warehouse's rules asks for an extra value** (for example a second scan) | Enter what the screen asks for. | Resends it with the value. This doesn't work without a network. |
| **Pallet over the height or weight limit** when you close it | Take off a layer or change the pallet type. | Says which limit and whose it is. |

### 12.2 No network and sync conflicts

```mermaid
flowchart TD
  A(["The signal drops"]) --> B["Red dot: Offline"]
  B --> C["You carry on with your saved tasks"]
  C --> D["Each confirmation waits in Not sent"]
  D --> E{"Is the signal back?"}
  E -->|no| C
  E -->|yes| F["It's sent on its own, without duplicates"]
  F --> G{"Did someone else take or<br/>finish that task?"}
  G -->|no| H(["Applied"])
  G -->|yes| I["Sync conflict:<br/>the inventory didn't move twice"]
  I --> J(["Check with the supervisor<br/>and Remove from list"])
  C -.->|open a new receipt, a value for<br/>a custom rule, or approve| K["Needs a network: wait for the signal"]
```

If the signal drops (cold room, back of the warehouse, yard):

1. The dot at the top turns red: **Offline**.
2. **Keep working.** The tasks you had already saved appear with the message *No network:
   you're working with your tasks saved at 10:42. What you confirm is sent automatically
   when the signal returns.*
3. Each confirmation shows in yellow: *No signal: saved and will be sent automatically
   when back online.*
4. The cloud appears at the top with the number of pending items.
5. When the signal returns, everything is sent on its own and is **never duplicated**. If
   you want to force it, go to **Not sent → Retry now**.

![Not sent: what was entered without a signal](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/pendientes.png?raw=true)

**Sync conflict.** If someone else took or finished the same task while you had no signal,
when you reconnect you'll see in red *Sync conflict. A confirmation wasn't applied: someone
else already took or finished that task. The inventory didn't move twice.* with the details
(item and location).

1. Don't pick that task again.
2. Check with your supervisor what happened to the goods you're holding (if you took them,
   they go back to the location or you use **Undo pick**).
3. In **Not sent**, tap **Remove from list** on the conflict.

> [!NOTE]
> Without a network, steps that need to check something on the server at that moment don't
> work: opening a new receipt, the extra value a custom rule asks for, or approving.
> Everything else is saved and sent later.

---

## 13. Correcting a mistake so it doesn't end up as a shortage

A data entry error (you typed 100 instead of 10, scanned the wrong lot, left it in another
location) **isn't a shortage**. If it's adjusted as a loss, the inventory matches but the
metrics lie, and someone ends up paying for shrinkage that never happened. That's why the
system keeps them apart:

| Type | When | How it's recorded |
|---|---|---|
| **Correction** (human error) | The physical goods are fine; what was entered isn't. | The original movement is reversed and the right one is recorded. Category *human error*, linked to the original movement. |
| **Adjustment** (real difference) | Goods were lost, broken or turned up. | Adjustment with a reason (shrinkage, damage, found). Above a certain quantity or value, it requires approval. |

### 13.1 Choose the right tool

| Mistake | Tool | Who |
|---|---|---|
| You moved, put away or received the wrong quantity, lot, item or location | **Commands → movement.correct** | You, if it's yours and recent; if not, it requires approval. |
| You picked too many, too few or for the wrong order | **Undo pick** card | You (if you picked it) or a supervisor. |
| You received a line wrong and it's still at the dock | **Commands → receipt.correct_line** | Supervisors. |
| You entered an entire receipt by mistake | **Commands → receipt.void** (requires approval) | Supervisors. |
| Expiration or manufacturing date entered wrong | **Commands → inventory.lot_update** | Supervisors. |
| You counted wrong | **Differences to approve → Reject** and request another count | Supervisors. |
| You put something in the wrong box | **pack.remove**, **pack.move** or **pack.unpack** in Commands | Packing or supervisors. |
| You loaded a container on the wrong truck | **Loads → Unload container** | Supervisors (the loader can also do it with `load.unload_container`). |
| The system shows a trailer in another slot | **Commands → yard.correct_location** | Yard or supervisors. |
| Pallet built wrong | **Break down pallet**, or **Commands → lpn.reopen** / **lpn.unnest** | Floor or supervisors. |

### 13.2 Correct a movement step by step

```mermaid
flowchart TD
  A(["Data entry error"]) --> B["Movement ID"]
  B --> C["Commands → movement.correct:<br/>reason and correct value"]
  C --> D["Dry run: nothing is saved"]
  D --> E{"Is the result what you expected?"}
  E -->|no| C
  E -->|yes| F["Run"]
  F --> G{"Is it yours, less than 12 h old<br/>and 50 units or fewer?"}
  G -->|yes| H(["Done: original reversed<br/>and the right one recorded"])
  G -->|no| I["Pending approval<br/>by another person"]
  I --> H
  F -.->|it's a correction, or<br/>it was already corrected| X(["Message: correct the original"])
```

Example: you moved 100 cans of tuna from `S-01-01-01` to `S-02-01-01` and there were
actually 10.

1. Get the **movement ID**. Your supervisor can see it in **Report builder → Inventory
   movements** (*Movement ID* column) by filtering by your username, item and time. If you
   made the movement in **Commands**, the ID is in the result (`movementId`).
2. Go to **Commands** and type `movement.correct` in the search box.
3. In the form:
   - **movementId**: the ID.
   - **reason**: what happened, in 5 letters or more ("I entered 100 instead of 10").
   - **replacement → qty**: `10` (the correct value). If the mistake was the destination,
     use **toLocationCode**; if it was the lot, **lotCode**; if it was the item, **sku**.
4. Tap **Dry run (no save)** and check that the result is what you expect.
5. Tap **Run**.
6. If you see **Done.**, the original movement was reversed and the right one recorded. If
   you see *Waiting for approval by another person. Correct movement 4812 (entered by
   someone else)*, wait for the approval.

![Commands: a command's form with Dry run and Run](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

When it requires approval (default values; your warehouse can change them):

- The movement was entered by **someone else**.
- More than **12 hours** have passed (correction window).
- It's more than **50 units**.

Messages: *That movement is already a correction; correct the original.* and *Movement …
has already been corrected.*

> [!WARNING]
> Don't use **Adjustment** to fix a data entry error, or **Correction** to hide a real
> loss. Both stay in the audit log with who, when and why.

---

## 14. Themes and rules for your warehouse

**Appearance.** In **Customize**, Administration chooses a theme or creates its own: name
and logo, colors, **Typeface**, **Font size**, **Corners** and **Density**, for the whole
organization or for a single warehouse. The system won't save combinations that can't be
read (it checks the contrast).

![Customize: appearance and RF screens](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| Theme | Designed for | Manual with that theme |
|---|---|---|
| Graphite | General (this manual) | This one |
| Drugstore | Pharma | [farmacia.md](farmacia.md) |
| Glacier | Cold chain | [frio.md](frio.md) |
| Runway | Fashion and e-commerce | [moda.md](moda.md) |
| Workshop | Spare parts | [refacciones.md](refacciones.md) |
| Forest, Ocean, Sand, Night, Construction, Market | Other industries and night shifts | — |

**RF screens.** In **Customize → RF screens** you change the order of the steps, the text,
the default values and which optional steps are shown, and you tap **Validate** before you
save.

**Rules.** What varies between warehouses (FIFO or FEFO, minimum shelf life per customer,
tolerances, temperature, what's stored next to what) is set up in **Settings**, **Storage
rules** and **Custom rules**, without coding. How to create, test and turn on a custom rule
is in the [custom rules manual](../../manual-reglas-propias.md); users, settings and backups
are in the [administration manual](../../manual-administracion.md).

---

## 15. How to ask an AI to adapt this manual or the system

You can give this manual (and, if you like, the one for the industry closest to yours) to an
AI such as Claude and ask it to adapt it to your warehouse. It works better if you give it
specific details and ask it not to make up buttons.

Sample instructions:

```text
Here are the standard user manual for almacen-abierto and the cold storage one.
Adapt it for my warehouse: a grocery and beverage distributor in Monterrey,
2 dock doors, selective racking with 48x40 American pallets, an alcoholic
beverage area with a cage, and returnable bottles that come back from the stores.

Rules:
- Use the button names and messages exactly as they are in the manual; don't make
  up screens. If something in my operation isn't in the manual, mark it as
  "to be configured" in a list at the end.
- Replace the examples with my products: Coca-Cola 600 ml (case of 24),
  Ciel water 1 L (pack of 6), Corona can 355 ml (12 pack).
- Write it for operators with no technical training, with short numbered steps.
- Add a section called "What changes in my warehouse" with the rules that would
  have to be created in Settings or Custom rules (FEFO, minimum shelf life,
  alcohol area), explained step by step.
```

To adapt the **system** (not just the manual), ask the AI to suggest the settings and custom
rules, and try them first with **Dry run (no save)** or with the simulation in **Custom
rules** before you turn them on. The **Assistant** in the Analysis menu also answers
questions about your data (*Which lots expire this month?*) and, if it suggests a change, it
only does a dry run: you decide. The **Assistant** button in the top bar opens the same
assistant as a chat on any screen: it also walks you through this manual step by step and
helps you understand an error (see [the chatbot manual](../chatbot.md), which has a
[guide with screenshots of each feature](../chatbot.md#guide-with-screenshots-each-feature-step-by-step)).
Administrators change the scanner flows and the system processes in the
[Designer](../disenador.md): if you see a change on your scanner, that's where it came from,
and it can be rolled back.

> [!WARNING]
> Don't paste passwords, keys or customers' personal data into an outside AI. To adapt the
> manual, product names, measurements and rules are enough.

---

## 16. Frequently asked questions

**Can I delete a movement I got wrong?**
No. Nothing is deleted. It's corrected with a movement that reverses the earlier one
([section 13](#13-correcting-a-mistake-so-it-doesnt-end-up-as-a-shortage)).

**Why don't I see the Receive card (or any other)?**
Your role doesn't have it, or you don't have the right warehouse selected at the top.

**The system says "Done." but I don't see the change in Inventory.**
If you had no signal, it's in **Not sent** and goes out when the network returns. If it's
pending approval, it's applied once it's approved.

**Why won't it let me put away in the location I want?**
Because it breaks a rule (temperature, capacity, mixing, hazardous). The message says which
one. If you really want another valid location, enter the reason.

**Which is better, scanning the piece or the case?**
Whatever your warehouse has registered. If you scan the case and it's registered with its
factor (for example `CJA` = 48 cans), the quantity is in cases.

**Why doesn't the count tell me how much there should be?**
Because it's blind: if you knew the number, you'd be inclined to "find" it.

**I got a recount. Did I do something wrong?**
Not necessarily. There was a difference larger than the tolerance and someone else has to
confirm it.

**Can I work with my personal phone?**
Technically, yes; if your company allows it, use the camera to scan.

**How do I change the language or make the text larger?**
**My profile** for the language (it's saved to your account) and high contrast. Administration changes the font size in
**Customize**.

**Who sees what I do?**
Your supervisor sees your tasks and times, and Audit sees everything that changes data, with
the time and the user.

---

## 17. Glossary

| Term | What it means |
|---|---|
| **ABC** | Classification of items by importance (A for the ones that move the most or are worth the most). It defines how often they're counted. |
| **Adjustment** | Inventory change due to a real physical difference (shrinkage, damage, found goods). |
| **Dock door** | Warehouse door where a truck is loaded or unloaded. |
| **ASN** | Advance ship notice: the supplier tells you what they're sending, how much, on which pallets and with which lots. |
| **Slot** | Place in the yard where a trailer parks. |
| **Load** | A truck with its stops and the containers that go on it. |
| **Gatehouse** | Vehicle entrance and exit, where the seal, license plate and appointment are checked. |
| **Cluster (cart)** | Picking several orders in one trip, each in its own container. |
| **Blind count** | Counting without seeing how much the system says there is. |
| **Correction** | Reversal of a data entry error; it doesn't count as a shortage. |
| **Cross-docking** | Goods that come in and go out without being stored. |
| **Quarantine** | Status or location where goods wait for a decision; they can't be picked. |
| **LPN detail** | What an LPN holds: item, lot, expiration date, serial number and quantity. |
| **Owner** | Who the inventory belongs to (in a 3PL, each client). |
| **FEFO** | First expired, first out. |
| **FIFO** | First in, first out. |
| **IRA** | Inventory record accuracy: what percentage of what was counted matched the system. |
| **Lot** | Group of pieces made together; tracked for recalls. |
| **LPN** | Label of a container (pallet, case, tote). It can hold other LPNs inside. |
| **Child LPN (sub-LPN)** | An LPN that goes inside another, such as a case on its pallet. |
| **Shrinkage** | Real loss of inventory (it expired, broke or was lost). |
| **Wave** | Group of orders released together for picking. |
| **Yard driver** | The person who moves trailers in the yard. |
| **Staging** | Place where picked goods are gathered before packing or loading. |
| **Replenishment** | Bringing goods down from the reserve to the picking location. |
| **Hold** | Block on an item, lot, owner or location so it isn't picked. |
| **RF** | Radio frequency terminal: the handheld with a barcode reader. Here, the Floor screen. |
| **RMA** | Authorization for a customer return. |
| **RTV** | Return to supplier (return to vendor). |
| **Seal** | Numbered plastic or metal lock that closes the truck's trailer. |
| **SKU** | The item's code. |
| **SSCC** | 18-digit number that identifies a pallet or case (GS1 standard). |
| **Task** | Work that can be assigned: put away, pick, count, replenish, move a trailer. |
| **TI × HI** | Cases per layer (TI) by number of layers (HI) on a pallet. |
| **Tolerance** | How much over or under is accepted without asking for approval. |
| **Unit of measure (UOM)** | PZA, CJA, KG… Each item has a base unit and others with their factor. |
| **VAS** | Value-added services: labeling, wrapping, building kits. |
