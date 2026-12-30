<!-- fuente: docs/manuales/equipos/conectar-un-equipo.md 402bcea1753f -->
# Connect a device (guide for non-technical people)

[Español](../../../manuales/equipos/conectar-un-equipo.md) · **English** · [简体中文](../../../zh-CN/manuales/equipos/conectar-un-equipo.md) · [日本語](../../../ja/manuales/equipos/conectar-un-equipo.md) · [Português](../../../pt-BR/manuales/equipos/conectar-un-equipo.md) · [Deutsch](../../../de/manuales/equipos/conectar-un-equipo.md)

## At a glance

- **What it is:** a guide for non-technical people: connecting a scanner, printer, scale, RFID reader, conveyor, voice, lights or robots with the **Connect a device** wizard, in five steps, and what to do if something fails.
- **Go straight to:** [1. Before you start](#1-before-you-start) · [2. Step 1](#2-step-1-what-device-it-is) · [6. Test](#6-step-5-test) · [9. If something doesn't work](#9-what-to-do-if-something-doesnt-work) · [10. Security](#10-security-what-to-watch-out-for)

This guide explains how to connect a scanner, a label
printer, a scale, an RFID reader, a conveyor or sorter, a voice system,
picking lights or robots to the warehouse, using the **Connect a device** wizard. You don't
need to know about networks: the wizard asks in simple words and, when
you don't know something, it has an **I don't know** option that tells you how to find out.

For the technical part (installing the gateway, the devices API, writing an
adapter) there's the [standard technical manual](../tecnico/estandar.md), external
devices section.

> The screenshots for this guide are pending. Each one is marked like this:
> **[Screenshot pending: …]**, with what it should show.

## Contents

1. [Before you start](#1-before-you-start)
2. [Step 1: what device it is](#2-step-1-what-device-it-is)
3. [Step 2: how it connects](#3-step-2-how-it-connects)
4. [Step 3: device details](#4-step-3-device-details)
5. [Step 4: register and save the token](#5-step-4-register-and-save-the-token)
6. [Step 5: test](#6-step-5-test)
7. [Scanner or scale straight to the RF scanner or computer](#7-scanner-or-scale-straight-to-the-rf-scanner-or-computer)
8. [The Devices screen](#8-the-devices-screen)
9. [What to do if something doesn't work](#9-what-to-do-if-something-doesnt-work)
10. [Security: what to watch out for](#10-security-what-to-watch-out-for)

---

## 1. Before you start

The whole wizard, from start to finish:

```mermaid
flowchart TD
  A(["Data → Devices → Connect a device"]) --> B["Step 1: what device it is"]
  B --> C["Step 2: one or two questions<br/>choose the connection"]
  C --> D["Step 3: name, code and<br/>connection details"]
  D --> E{"Details complete and correctly typed?"}
  E -->|no| D
  E -->|yes| F["Step 4: register; the token<br/>is shown once"]
  F --> G{"How does it connect?"}
  G -->|straight to the browser| H["Step 5: connect and test<br/>on this screen"]
  G -->|with gateway| I["Paste gateway.yaml and the token<br/>on the gateway PC"]
  G -->|another brand's API| J["Give the token and URL<br/>to the external system"]
  I --> K["Step 5: Test now"]
  J --> K
  K --> L{"Result"}
  L -->|Done| M(["Connected"])
  L -->|nobody picked up the test| N["Check gateway, yaml and token: 9"]
  L -->|the device's reason| O["Deal with it: for example<br/>out of labels"]
  H --> M
  K -.->|Test later| P(["It stays registered;<br/>tested in Devices"])
```

- You need a user who can **connect devices** (the administrator already
  can; other roles are given the `device.register` permission).
- Have the device on and close at hand. If it's a network device (printer, RFID reader),
  have its **configuration sheet** handy: its IP address is on it.
- Choose the right warehouse at the top right: the device is registered in
  that warehouse.

To open the wizard: **Data → Devices → Connect a device**.

**[Screenshot pending: menu with Data → Devices and the "Connect a device" button at the top right]**

## 2. Step 1: what device it is

Choose the card with the picture of your device and press **Next**.

| Card | What it's for |
|---|---|
| Scanner | Reads barcodes. |
| Label printer | Prints labels for boxes, pallets and locations. |
| Scale | Weighs boxes or product. |
| RFID reader | Reads many tags at once, without seeing them. |
| Conveyor or sorter | Moves boxes and diverts them to their lane. |
| Voice picking | A headset says what to do and listens to the answer. |
| Lights (pick or put to light) | A light marks where to take or leave and how many pieces. |
| Warehouse robots | Mobile robots (AMR or AGV) that carry goods. |
| Other device | Something that's not on the list. |

With the keyboard: **Tab** reaches the cards, the **arrows** change cards
and **Tab** again reaches **Next**.

**[Screenshot pending: step 1 with the nine cards and "Label printer" selected]**

## 3. Step 2: how it connects

```mermaid
flowchart TD
  A(["Device type"]) --> B{"Which one?"}
  B -->|scanner| C{"Does it type into a field by itself?"}
  C -->|yes| T(["Keyboard: nothing to install"])
  C -->|no| U["USB, Bluetooth, network or<br/>to another computer"]
  B -->|printer| D{"Does it have an IP?"}
  D -->|yes| R(["Network with gateway"])
  D -->|no| S(["Cable to the gateway PC"])
  D -->|I don't know| H["Print its configuration sheet"]
  H --> D
  B -->|scale| E{"USB to this computer?"}
  E -->|yes| N(["Straight to the browser"])
  E -->|no| R
  B -->|voice| F{"On the RF scanner?"}
  F -->|yes| P(["My profile → Accessibility"])
  F -->|no| Q(["Another brand's API"])
  B -->|robots| G{"VDA 5050?"}
  G -->|yes| R
  G -->|no| Q
  B -->|conveyor, lights or RFID| R
```

The wizard asks one or two questions and uses your answers to choose how it
connects (the "protocol"). At the end it tells you in one sentence how it will be set up, for
example *It will connect: Network (IP address)*. If you made a mistake, tap
**Change answers**.

The questions by device:

| Device | It asks you | What happens with your answer |
|---|---|---|
| Scanner | When you scan, does the code appear typed by itself in a text field? | **Yes**: it works as a keyboard, nothing to install. **No**: it asks whether it goes over USB, Bluetooth, the network or to another computer. |
| Printer | Does it have a network address (IP)? | **Yes**: it connects over the network. **No**: it goes by cable to a computer with the gateway. **I don't know**: it tells you how to print its configuration sheet. |
| Scale | How does it connect? | **USB to this computer**: straight to the browser. **Network** or **cable to another computer**: with gateway. |
| RFID reader | Does it have an IP? Does its manual mention MQTT? | Network or MQTT with gateway. |
| Conveyor or sorter | Does it divert boxes to lanes? How does its control panel (PLC) talk? | The second question is for the conveyor's technician: OPC UA, Modbus or MQTT. |
| Voice | On the RF scanner or with another brand's system? | **On the RF scanner**: nothing to register (it's turned on in My profile → Accessibility). **Another brand**: it connects through an API. |
| Lights | Over MQTT, Modbus or something else? | With gateway. |
| Robots | Does their system speak VDA 5050? | **Yes**: VDA 5050 with gateway. **No**: through their own API. |

**[Screenshot pending: the printer's step 2 with the question "Does the printer have a network address (IP)?" and the "I don't know" help open]**

**[Screenshot pending: step 2 with the sentence "It will connect: Network (IP address)" and the notice that the gateway is needed]**

## 4. Step 3: device details

It always asks for two things:

- **Name**: to recognize it, for example *Packing printer 1*.
- **Code**: short and unique, for example *IMP-01*. The wizard suggests one.

And, depending on how it connects, one or two more:

| Connection | What you type | Example |
|---|---|---|
| Network (IP) | IP address and port | 192.168.1.50 and 9100 (printers almost always use 9100) |
| Cable to another computer | Port and speed | COM3 or /dev/ttyUSB0, 9600 |
| Direct USB (scale) | Speed | 9600 (the most common) |
| MQTT or VDA 5050 | MQTT server address and topic (optional) | mqtt://192.168.1.30:1883 |
| PLC over OPC UA | Address | opc.tcp://192.168.1.20:4840 |
| External system through an API | The system's address (optional) | https://flota.ejemplo.local |

If something's missing or typed wrong, when you press **Next** the field is marked
in red, the cursor goes to the first one that needs fixing and below it says what to enter.
No passwords are typed here: only connection details.

**[Screenshot pending: step 3 with the "IP address" field marked in red and its message]**

## 5. Step 4: register and save the token

Press **Register device**. The warehouse gives you the device's **token**: a
long key the device uses to talk to the warehouse.

- **It's shown only once.** Press **Copy** and paste it where you're going to
  give it (the gateway or the supplier's system). The warehouse only keeps a
  fingerprint of the token, not the token itself: nobody can see it again.
- If you lose it, it's not a big deal: in **Devices** use **Rotate token** and
  put in the new one. The old one stops working at that moment.

What comes next depends on how it connects:

- **Straight to the browser** (scanner as keyboard, USB or ring scanner,
  USB scale): nothing to install. The token is kept in a drop-down in
  case you ever connect it with a gateway.
- **With gateway** (network, cable to another computer, MQTT, PLC, VDA 5050): the
  wizard shows four short steps, ready to copy:
  1. On a computer next to the device or on the same network, one that stays
     on, install the gateway (the steps for IT are in the
     [devices manual, section 3](README.md#3-installing-the-gateway-as-a-service)).
  2. Save the text it shows you as `gateway.yaml`. It already has the
     warehouse's address (`servidor.url`), the device's code (`codigo`), the name
     of the variable that holds the token (`token_env`, for example
     `ALMACEN_TOKEN_IMP_01`) and the adapter with the IP, port or cable you
     typed. **The token doesn't go in that file**: the gateway won't start if it
     finds it there.
  3. Put the token you copied in that variable on the gateway computer
     (the wizard shows how on Linux and on Windows).
  4. Check it with `--check` and start it; when it says “connected”, go back to the
     wizard to test.
  One gateway can handle several devices: each one gets its own block under
  `equipos:` and its own variable with its token. For conveyors and sorters with a PLC
  and for robots, the wizard tells you what still needs to be completed with whoever programmed the
  equipment ([automation](automatizacion.md)).
- **Another brand's system through an API** (voice, robots with their own API): give the
  supplier the warehouse's address, the code and the token. They should keep the
  token as a secret, never in an unencrypted email.

**[Screenshot pending: step 4 with the token, the Copy button, the "only time" notice and the gateway instructions]**

## 6. Step 5: test

The wizard tests the device and tells you **Done** or what to check.

| Device | How it's tested |
|---|---|
| Scanner as keyboard | You scan a code into the field. If it was typed by hand or without Enter at the end, it tells you. |
| USB or ring scanner | You press **Connect USB scanner** or **Find ring scanner**, choose the device in the browser's window and scan something. |
| USB scale | You press **Connect scale**, choose it and put something on it. The weight appears (for example *1.250 kg*). |
| Printer | You press **Test now**: the gateway asks the printer for its status (it doesn't print anything). If it has labels, ribbon and the lid closed, it says **Done**; if not, it says what's missing (for example “out of labels”). |
| Scanner, scale or RFID with gateway | **Test now** checks that it answers and then asks you to scan, weigh or bring a tag close. It waits up to a minute. |
| Conveyor, lights, robots, external voice | **Test now** checks that it answers. |

The test waits up to 10 seconds for the device's answer. If the gateway isn't
running, it says **nobody picked up the test** and what to check.

If you haven't installed the gateway yet, tap **Test later**: the device stays
registered and you test it later in **Devices → View → Test**.

**[Screenshot pending: the scale's step 5 with "Done: the scale shows 1.250 kg"]**

**[Screenshot pending: the printer's step 5 with "Not yet" and the list of what to check]**

## 7. Scanner or scale straight to the RF scanner or computer

```mermaid
flowchart LR
  A(["Floor or Packing → Connect<br/>a scanner or scale"]) --> B{"Chrome or Edge?"}
  B -->|no: Safari| X(["Not possible: use the scanner<br/>in keyboard mode"])
  B -->|yes| C["Choose USB, ring or scale<br/>in the browser's window"]
  C --> D(["At the top: connected or the weight;<br/>what's read goes into the same field"])
  D -.->|it disconnects| E["Notice on screen and to the<br/>screen reader"]
```

You don't need the wizard to connect a USB scanner, a ring scanner
or a scale to the screen you're working on:

1. In **Floor** (the RF scanner) or in **Packing**, open **Connect a scanner or
   scale to this screen**.
2. Tap **USB scanner**, **Ring scanner (Bluetooth)** or **USB scale**
   and choose the device in the browser's window. For the scale, first choose
   the speed (if you don't know, 9600).
3. What's connected appears at the top, for example *USB scanner: connected* or
   *Scale: 1.250 kg (stable)*.

Things worth knowing:

- **It works in Chrome and Edge** (computer and Android). Safari (iPhone, iPad)
  and Firefox don't allow it; there, put the scanner in **keyboard mode** and it works
  the same. If the browser can't do it, the screen says so and offers that option.
- **The permission is remembered.** The next time you open the app in that
  browser, the USB scanner and the scale reconnect by themselves (if they're
  plugged in). The Bluetooth ring is reconnected with the button.
- **The scanner goes into the same field** as always: what it reads shows up in the
  scanner step as if it were an RF scanner in keyboard mode, with its beep.
- **The scale in Packing**: when you close the box, if you left the
  **Box weight** field empty, the scale's weight is used (only if it's stable). The
  warehouse compares it against the expected weight and warns if it doesn't match. You can also
  tap **Use scale weight** or type it by hand.
- If it disconnects, the screen warns you (also through the screen reader) and
  you can carry on in keyboard mode or by typing the weight.

**[Screenshot pending: RF scanner with the "Scale: 1.250 kg (stable)" pill at the top and the connection panel open]**

**[Screenshot pending: Packing with the "Box weight" field and the text "The scale shows 1.250 kg"]**

## 8. The Devices screen

**Data → Devices** shows all the warehouse's devices with:

- **Status**: *connected* (sent a signal in the last 2 minutes), *no signal*,
  *in browser* (it connects on each RF scanner or computer and doesn't send a signal to the
  server) or *archived*.
- **Last signal**: how long ago it was last heard from.
- At the top, the summary: how many are connected, with no signal and in the browser.

The list refreshes by itself every 30 seconds. Like every table in the system,
it has search, CSV export and saved views.

Tapping **View** on a device opens its details:

- **Test**: sends it a test and says whether it responded and how fast, or
  what to check.
- **Rotate token**: generates a new one (shown only once) and the old one
  stops working.
- **Archive**: asks for the reason. The device is no longer used, but its history is
  kept (nothing is deleted).
- **Recent activity**: what the device sent (scans, weights, reads) and
  what it was asked to do (print, divert, turn on a light), with the result.

**[Screenshot pending: Devices with three devices (one connected, one with no signal, one in the browser)]**

**[Screenshot pending: a printer's details with Test, Rotate token, Archive and its activity]**

## 9. What to do if something doesn't work

```mermaid
flowchart TD
  A(["Something doesn't work"]) --> B{"What does it say?"}
  B -->|can't connect directly| C["Chrome or Edge, or keyboard mode"]
  B -->|it was typed by hand| D["Keyboard mode with an Enter suffix"]
  B -->|the scale doesn't send a weight| E["Speed and continuous mode"]
  B -->|nobody picked up the test| F["Gateway PC on, yaml<br/>with the code and token in its variable"]
  B -->|the device's reason| G["On, same network, correct IP;<br/>for a printer, what it's missing"]
  C --> H(["Test again"])
  D --> H
  E --> H
  F --> H
  G --> H
```

| What you see | What to check |
|---|---|
| *This browser can't connect directly to USB or Bluetooth devices* | Use Chrome or Edge, or put the scanner in keyboard mode. |
| *It looks like it was typed by hand* when testing a scanner | That it's in keyboard mode (USB HID keyboard) with an Enter (CR) suffix. The scanner's manual has the codes to set it up. |
| *The scale isn't sending a weight* | The speed (try 9600 or the one in its manual) and that the scale is in continuous or "print" mode. |
| *This ring scanner has no Bluetooth serial port* | Pair it in the device's Bluetooth settings: it will work in keyboard mode. |
| *Not yet* and *nobody picked up the test* | That the gateway computer is on and the gateway is running; that its `gateway.yaml` has this device's code and that the `token_env` variable holds its token; that `--check` doesn't show FALLA (fail). |
| *Not yet* with a reason from the device | That the device is on and on the same network, and that the IP is correct. For a printer, the reason says what it's missing (*out of labels*, *head open*, *out of ribbon*, *paused*). |
| The printer said *Done* but no labels come out during work | That the printer is set to the ZPL language (almost all label printers accept it; on some you have to change it in their menu) and that it's the printer chosen for that table or warehouse (administration manual, 13.3). |
| *No reading arrived within a minute* | That you scan, weigh or bring the tag close while it says *Waiting for the reading…*; that the gateway is running. |
| A device shows *no signal* in Devices | Same as above. If the device was removed, archive it. |

If it stays the same, ask IT for help and give them the **technical reason** that appears
below the list.

## 10. Security: what to watch out for

- **The token is like a key.** Whoever has it can send scans or
  weights in that device's name. Don't send it by chat or unencrypted email; if
  you think someone saw it, **rotate the token**.
- **Each device has its own.** If one is lost or stolen, only that one is archived or
  rotated.
- **Everything is recorded**: who registered, tested, rotated or archived each
  device, and every scan, weight or command with its result.
- In the wizard you never type the device's or the wifi's passwords: only
  connection details (IP, port, speed).
