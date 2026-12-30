<!-- fuente: docs/manual-operacion.md bee095bba8f4 -->
# Operations manual (floor and supervisors)

[Español](../manual-operacion.md) · **English** · [简体中文](../zh-CN/manual-operacion.md) · [日本語](../ja/manual-operacion.md) · [Português](../pt-BR/manual-operacion.md) · [Deutsch](../de/manual-operacion.md)

This manual is for whoever receives, puts away, picks, packs, counts and ships.
The app works the same on an Android RF scanner, a phone, a tablet or
a computer. It opens in the browser and can be installed as an app
(browser menu → "Install" or "Add to Home screen").

## Before you start

- Sign in with your username. The first time, it asks you to change the temporary password.
- At the top (or on the left on a computer) you choose the warehouse.
- The green dot means there's signal. If it turns red, you can keep
  entering data: what you do is saved on the device and sent automatically when
  the signal comes back. You can see it in "Not sent".
- To enter data, scan with the RF scanner (it types by itself and presses Enter), type, or
  tap 📷 to use the camera.

## Floor (RF)

Each card is a flow. You only see the ones your role allows. Your company can
change the order of the steps or the texts; what can't be done is skip a
required piece of data.

### Receive
1. Scan the dock door and, if there is one, the advance ship notice (ASN).
2. For each item: scan it, enter the quantity and, if it asks, the lot,
   expiration date, serial number or temperature.
3. When you're done, tap **Close receipt**. The system compares against the ASN and flags
   differences.

If you receive more than the ASN says (beyond the tolerance), the line
is held pending a supervisor's approval. If the item requires a
temperature and you don't enter it, it won't let you receive.

### Put away
Choose a task: it says what to take and to which location. Scan the destination
location. If the suggested location is full you can leave it in another one, but it
asks you for the reason and it's recorded.

### Pick
Choose or take the next task (they come in travel-path order). Scan the
location, the item and, if it applies, the lot; confirm the quantity.
If you scan a different location, the system won't let you continue. If
what the task says isn't there, tap **Report shortage** and say how many you found:
what's there is taken, what wasn't found is released, another location is searched and
a count of that location is created.

### Count
Counts are blind: you don't see how much the system says. Scan each item and
enter what's there; tap **Finish count**. If the difference is large, it will
ask you for a recount.

### Move
Source, item, lot, quantity and destination. If you got the quantity wrong,
no problem: your supervisor or you (within the correction window) use
**Commands → movement.correct** with the movement number and the correct
quantity; it's recorded as an entry error, not as a shortage.

### Replenish
Take what the task says from reserve to the picking location.

### Packing (Packing screen)
Choose a picked order, open a box, scan items and quantities, close the
box and print the label (registered Zebra printer or download the ZPL).

### Pallets and cases (LPN)
Every pallet, case or tote with a label is an **LPN**. A pallet can hold
cases with their own label inside.
- **Build pallet**: scan the location, the label (or leave it blank for a
  new one), the item or its case and the quantity. If you scan the case, the
  quantity is in cases. The system checks that you don't exceed cases per layer ×
  layers (TI×HI), the height or the weight.
- **Case to pallet**: scan the pallet and then each case you add. You can't
  put a pallet inside a case, or a case from another owner, or add to
  a closed pallet.
- **Move full pallet**: one scan moves the pallet with everything on it.
  If something is reserved for an order, it tells you which one and doesn't move it.
- **Close pallet**: once it's stretch-wrapped. Enter the height and weight if
  you measured them; if it goes over the limit (the warehouse's, the pallet type's or the
  customer's), it tells you which one and whose it is.
- **Break down pallet**: the cases become loose, the goods stay in the
  location and the label is no longer used.
The **Containers** screen shows an LPN's tree, its history and the
pallet calculator. When building outbound pallets in **Packing**, the system
places each case on its layer and warns you if a heavy case goes on top of a light or
fragile one, or if there's something underneath that can't be stacked on.

## Supervisors (desktop)

- **Orders**: allocate inventory, plan waves (by order, by batch or by zone)
  and release them to create the picking tasks. Ship what's been picked.
- **Tasks**: what's open and who has it; you can cancel.
- **Approvals**: anything that could delete, archive or move a lot of inventory
  needs another person's approval. Nobody approves their own.
- **Dock doors**: schedule appointments per dock door; the system doesn't allow two trucks at the
  same time at the same dock door.
- **Metrics**: on time, fill rate, perfect lines, inventory
  accuracy, dock-to-stock time, productivity, relocation
  suggestions (what's picked most goes closest), demand forecast and
  unusual adjustments.

## Common mistakes and what to do

| This happened | Do this |
| --- | --- |
| I entered the wrong quantity | movement.correct (it's reversed and the correct one is recorded) |
| I left it in another location | Move, or put away with a reason |
| I can't find the product when picking | Report shortage: it's reallocated and a count is requested |
| I lost signal | Keep going; check "Not sent" when it comes back |
| Something is "pending approval" | Ask your supervisor to review it in Approvals |
