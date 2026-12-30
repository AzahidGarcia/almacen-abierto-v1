<!-- fuente: docs/manuales/usuario/refacciones.md 6bef6700d530 -->
# Benutzerhandbuch · Autoteile (El Pistón)

[Español](../../../manuales/usuario/refacciones.md) · [English](../../../en/manuales/usuario/refacciones.md) · [简体中文](../../../zh-CN/manuales/usuario/refacciones.md) · [日本語](../../../ja/manuales/usuario/refacciones.md) · [Português](../../../pt-BR/manuales/usuario/refacciones.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

Dieses Handbuch zeigt, wie sich almacen-abierto an einen **Großhandel für
Autoteile** anpasst: viele Kleinteile, Reifen, Batterien (Gefahrgut) und
Altbatterien, die Werkstätten zurückbringen. Es erklärt nur, was gegenüber dem
Standardprodukt **anders ist oder dazukommt**. Für alles Übrige gilt das
[Standardhandbuch](estandar.md).

> [!NOTE]
> **El Pistón** ist eine erfundene Marke. Das Beispiellager heißt **REF ·
> Distribuidora de refacciones (demo)** und nutzt das Thema **Taller** (Stahlgrau
> und Sicherheitsgelb, schmale Schrift und kompakte Seiten, die sich am Handscanner
> schnell lesen lassen). Du lädst es mit `pnpm seed:nicho refacciones`. Die Produkte
> sind echt (LTH-Batterien, NGK-Zündkerzen, Nissan-Bremsbeläge, FRAM-Filter,
> Michelin-Reifen); die Barcodes sind interne Codes der Demo (sie beginnen mit 29).

---

## Inhalt

1. [So sieht es aus](#1-so-sieht-es-aus)
2. [Was gegenüber dem Standard anders ist](#2-was-gegenüber-dem-standard-anders-ist)
3. [Produkte im Beispiel](#3-produkte-im-beispiel)
4. [Das Lager](#4-das-lager)
5. [Ein Tag im Großhandel](#5-ein-tag-im-großhandel)
6. [Annehmen: Die Charge ist das Herstellungsdatum](#6-annehmen-die-charge-ist-das-herstellungsdatum)
7. [Batterien: nur in der Zone für ätzende Stoffe](#7-batterien-nur-in-der-zone-für-ätzende-stoffe)
8. [Mit Fehlmenge kommissionieren und versenden](#8-mit-fehlmenge-kommissionieren-und-versenden)
9. [Altbatterien: annehmen und an den Hersteller zurücksenden](#9-altbatterien-annehmen-und-an-den-hersteller-zurücksenden)
10. [Ausnahmen bei Autoteilen](#10-ausnahmen-bei-autoteilen)
11. [So wurde es eingerichtet (zum Nachbauen)](#11-so-wurde-es-eingerichtet-zum-nachbauen)

---

## 1. So sieht es aus

| Anmeldung | Menü der Lagerhalle |
|---|---|
| ![Anmeldung mit der Marke El Pistón](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/login.png?raw=true) | ![Menü der Lagerhalle mit dem Thema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-menu.png?raw=true) |

| Handy: Menü | Handy: Kommissionieren |
|---|---|
| ![Menü am Handy mit dem Thema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/menu-celular.png?raw=true) | ![Kommissionieren am Handy mit dem Thema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

Benutzer im Beispiel: `ref_operador`, `ref_supervisor` und `ref_calidad`.

---

## 2. Was gegenüber dem Standard anders ist

| Thema | Standard | Bei Autoteilen |
|---|---|---|
| Charge | Je nach Artikel. | **Alles** wird mit Charge geführt: Die Charge ist das **Herstellungsdatum** (beim Reifen Woche und Jahr aus dem DOT-Code). |
| Verbrauchsfolge | FIFO. | **FIFO nach Herstellung**: Eine alte Batterie verliert Ladung, und ein Reifen altert auch unbenutzt. |
| Gefahrgut | Je nach Konfiguration. | Batterien (Klasse 8, ätzend) kommen nur auf Lagerplätze, die **für Gefahrgut zugelassen** sind, und weit weg von Entzündlichem und Aerosolen. |
| Kapazität | Je nach Konfiguration. | Reifenregal: **8 Reifen pro Platz**; Batterieregal: **300 kg pro Platz**. |
| Fehlmenge beim Kommissionieren | Fehlmengenregel. | Hält den Auftrag nicht auf: Versendet wird, was da ist (**Teillieferung**). |
| Retouren | RMA des Kunden. | Zusätzlich bringen Werkstätten das **Altteil** (die gebrauchte Batterie) zurück, damit es an den Hersteller geht. |

---

## 3. Produkte im Beispiel

| SKU | Produkt | Packung | Worauf es ankommt |
|---|---|---|---|
| REF-LTH-24F-710 | LTH Batterie L-24F-710 AGM 12 V 70 Ah | Stück, 16,77 kg, 27,8 × 17,4 × 21,9 cm | Klasse 8 (ätzend). |
| REF-LTH-47-660 | LTH Batterie L-47(LN2)-660 AGM 12 V 60 Ah | Stück, 17,35 kg | Klasse 8. |
| REF-LTH-24R-530 | LTH Batterie L-24R-530 | Stück, 17,37 kg | Klasse 8. |
| REF-NGK-BKR6E11 | NGK Zündkerze BKR6E-11 | Stück, 46 g | Kleinteil. |
| REF-NGK-IZFR6B | NGK Iridium-Zündkerze IZFR6B | Stück, 49 g | Kleinteil. |
| REF-NIS-410602581R | Nissan Bremsbeläge vorn 410602581R | Satz, 1,26 kg | Kleinteil. |
| REF-NIS-41060ZC025 | Nissan Satz Scheibenbremsbeläge 41060ZC025 | Satz, 2,22 kg | Kleinteil. |
| REF-FRAM-PH3593A | FRAM Ölfilter Extra Guard PH3593A | Stück | Kleinteil. |
| REF-MICH-2055516-P4 | Michelin Primacy 4 205/55 R16 91W | Stück, 63,2 cm Durchmesser × 20,5 cm | Charge = DOT-Code. |
| REF-CASCO-ACUM | Altbatterie (gebraucht) | Stück, 16 kg als Richtwert | Altteil, geht zurück an den Hersteller. |

---

## 4. Das Lager

```mermaid
flowchart LR
  REC["REC-01<br/>Tor"] --> CHI["CHI: A-..<br/>Kleinteile im Fachbodenregal"]
  REC --> LLA["LLA: L-..<br/>Reifenregal, 8 pro Platz"]
  REC --> BAT["BAT: B-..<br/>Batterien, zugelassen für Klasse 8<br/>300 kg pro Platz"]
  TALLER["Werkstatt bringt Altbatterie zurück"] --> CAS["CASCOS-01<br/>Bodenplatz, zugelassen für Klasse 8"]
  CAS -->|Rücksendung an Lieferanten| EMB[EMB-01]
  CHI --> PREP[PREP-01]
  LLA --> PREP
  BAT --> PREP
  PREP --> EMB
```

![Lagerplätze im Großhandel für Autoteile](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

---

## 5. Ein Tag im Großhandel

1. Der Großhändler liefert mit Lieferavis: Zündkerzen, Bremsbeläge, Filter, Reifen und Batterien.
2. Angenommen wird mit dem Herstellungsdatum als Charge, dann kommt jede Warengruppe in ihre Zone.
   Eine Batterie, die jemand zu den Kleinteilen stellen wollte, wird abgelehnt.
3. Aufträge von Taller Norte, Taller Sur und Flotilla Centro gehen ein.
4. Beim Kommissionieren liegen die Bremsbeläge nicht in ihrem Fach: Die Fehlmenge wird gemeldet, und
   der Auftrag geht als Teillieferung raus.
5. Die Werkstatt, die die Batterie gekauft hat, bringt die alte zurück; sie wird angenommen und geht
   für die Gutschrift an den Hersteller.
6. Zählung von Reifen und Batterien (hoher Wert).

---

## 6. Annehmen: Die Charge ist das Herstellungsdatum

Grunddiagramm: [Annehmen im Standard](estandar.md#71-ware-annehmen). Das ist anders:

```mermaid
flowchart LR
  A(["Position unter Annehmen"]) --> B{"Welcher Artikel?"}
  B -->|Reifen| C["Charge: Woche und Jahr aus dem DOT"]
  B -->|anderer| D["Charge: Herstellungsdatum"]
  C --> E["MHD: wird nicht abgefragt"]
  D --> E
  E --> F(["Angenommen"])
  A -.->|ohne Charge| X["Wird mit Charge geführt:<br/>Gib die Charge ein"]
```

Mit **Annehmen** aus dem [Standard](estandar.md#71-ware-annehmen):

- *Charge*: Pflicht. Gib das Herstellungsdatum vom Etikett ein (im Beispiel `F20261119` für den 19.
  November 2026). Bei Reifen sind es die letzten vier Ziffern des DOT-Codes an der Seitenwand (Woche und
  Jahr: `4726` ist Woche 47 im Jahr 2026). Im Lieferavis der Demo steht `DOT126`, eine
  Beispielcharge, die diesem Format nicht folgt.
- *MHD*: Gibt es hier nicht, deshalb erscheint der Schritt nicht. Nur ohne Netz siehst du ihn; tippe
  dann auf **Überspringen**.

| Computer | Handy |
|---|---|
| ![Annehmen im Großhandel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-recibir.png?raw=true) | ![Annehmen am Handy, Thema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-recibir.png?raw=true) |

---

## 7. Batterien: nur in der Zone für ätzende Stoffe

```mermaid
flowchart TD
  A(["Ziel für eine Batterie"]) --> B{"Lagerplatz für<br/>Gefahrgut zugelassen?"}
  B -->|nein| X1["Rote Meldung: Klasse 8, und der<br/>Lagerplatz ist nicht zugelassen"]
  B -->|ja| C{"Trägt er das Gewicht?"}
  C -->|nein| X2["Es wären mehr als 300 kg"]
  C -->|ja| D{"Liegt Klasse 3 oder 2.1<br/>auf dem Lagerplatz?"}
  D -->|ja| X3["Unverträglich: trennen"]
  D -->|nein| E(["Auf B-… eingelagert"])
  X1 --> A
  X2 --> A
  X3 --> A
```

Batterien enthalten Säure (Klasse 8). Sie dürfen nur auf Lagerplätzen liegen, die als **für Gefahrgut
zugelassen** markiert sind (`B-…` und `CASCOS-01`).

Beispiel aus dem Szenario: Der Staplerfahrer will eine Batterie zu den Kleinteilen stellen, „weil bei den
Batterien kein Platz ist“:

- Er scannt `A-01-01-01` und gibt den Grund ein.
- In Rot erscheint: *REF-LTH-24F-710 ist Gefahrgut (Klasse 8), und der Lagerplatz A-01-01-01 ist nicht als
  für Gefahrgut zugelassen markiert.*
- Bring sie auf den vorgeschlagenen Lagerplatz in `B-…` oder sag der Schichtleitung Bescheid, wenn dort
  wirklich kein Platz ist.

Weitere Meldungen in dieser Zone:

- *Der Lagerplatz B-01-01-01 trägt das Gewicht nicht: Es wären 301,86 kg bei erlaubten 300 kg.* (17
  Batterien zu je 16,77 kg passen, die 18. nicht mehr).
- Kommen entzündliche Additive (Klasse 3) oder Aerosole (Klasse 2.1) dazu: *… (Klasse 8) ist unverträglich
  mit … (Klasse 3), das schon auf … liegt*. Die Trennungstabelle ist bereits geladen.

> [!WARNING]
> Eine auslaufende Batterie behandelst du als **Artikel beschädigt**: Fass sie nicht ohne Handschuhe an und
> stell sie nicht in ein gewöhnliches Regal.

---

## 8. Mit Fehlmenge kommissionieren und versenden

Grunddiagramm: [Kommissionieren im Standard](estandar.md#75-kommissionieren). Das ist bei einer Fehlmenge anders:

```mermaid
flowchart TD
  A(["Aufgabe mit der ältesten Charge"]) --> B{"Liegt sie im Fach?"}
  B -->|ja| C(["Normal kommissionieren"])
  B -->|nein| D["Fehlmenge melden: 0"]
  D --> E{"Gibt es einen anderen Lagerplatz?"}
  E -->|ja| F(["Wird neu zugeteilt"])
  E -->|nein| G["Position unvollständig, Fach wird gezählt"]
  G --> H{"Ist eine Teillieferung vereinbart?"}
  H -->|ja| I(["shipment.ship mit allowPartial"])
  H -->|nein| J(["Der Auftrag wartet: Er ist nicht vollständig"])
```

Kommissioniert wird mit **Kommissionieren** aus dem [Standard](estandar.md#75-kommissionieren). Die Aufgabe nennt die älteste Charge
(FIFO nach Herstellung).

Beispiel aus dem Szenario: Die Bremsbeläge liegen nicht in ihrem Fach.

1. Tippe in der Aufgabe auf **Fehlmenge melden**.
2. *Wie viele Stück hast du auf A-… gefunden?*: `0`.
3. Das System sucht einen anderen Lagerplatz; gibt es keinen, bleibt die Position unvollständig und für das
   Fach wird eine Zählung angefordert.

Der Auftrag bleibt **in Kommissionierung** (unvollständig), deshalb fehlt unter **Aufträge** der Button
**Versenden**. Die Schichtleitung versendet, was da ist, über **Befehle → shipment.ship** mit dem Auftrag und
aktiviertem **allowPartial**. Ohne das erscheint *Der Auftrag … ist nicht vollständig. Nutze „Teillieferung“,
wenn ihr das so vereinbart habt.*

| Computer | Handy |
|---|---|
| ![Kommissionieren im Großhandel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/rf-surtir.png?raw=true) | ![Kommissionieren am Handy, Thema Taller](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true) |

---

## 9. Altbatterien: annehmen und an den Hersteller zurücksenden

```mermaid
flowchart LR
  A(["Blindannahme der Altbatterien"]) --> B["Auf CASCOS-01 einlagern"]
  B --> C["Schichtleitung: rtv.create"]
  C --> D["Lagerpersonal: rtv.pick nach EMB-01"]
  D --> E(["Schichtleitung: Rücksendung an<br/>den Lieferanten versenden"])
```

1. **Annehmen** ohne Lieferavis und ohne Bestellung (tippe bei beiden auf **Überspringen**: Es ist eine
   Blindannahme): Artikel `REF-CASCO-ACUM` und Menge.
2. **Einlagern** auf `CASCOS-01` (Bodenplatz, zugelassen für ätzende Stoffe).
3. Die Schichtleitung legt die Rücksendung an den Hersteller unter **Befehle → rtv.create** an (Lieferant,
   Grund „Rücksendung von Altbatterien zur Gutschrift“, Positionen).
4. Das Lagerpersonal kommissioniert sie mit `rtv.pick` (Lagerplatz, Artikel, Menge und Bereitstellung
   `EMB-01`).
5. Die Schichtleitung versendet sie unter **Retouren → Rücksendungen an Lieferanten → Versenden**.

---

## 10. Ausnahmen bei Autoteilen

| Das ist passiert | Meldung oder Anzeichen | Was du tust |
|---|---|---|
| Batterie außerhalb der zugelassenen Zone | *… ist Gefahrgut (Klasse 8), und der Lagerplatz … ist nicht als für Gefahrgut zugelassen markiert …* | Auf `B-…` bringen. |
| Platz überladen | *Der Lagerplatz … trägt das Gewicht nicht: Es wären … bei erlaubten 300 kg.* | Einen anderen Platz nehmen. |
| Reifenregal voll | *Der Lagerplatz … hat keine Kapazität: 8 von 8 Einheiten sind belegt …* | Anderer Platz. |
| Ätzendes neben Entzündlichem | *… ist unverträglich mit …* | Trennen. |
| Fehlmenge beim Kommissionieren | — | **Fehlmenge melden**; Teillieferung. |
| Charge nicht erfasst | *… wird mit Charge geführt: Gib die Charge ein.* | Gib das Herstellungsdatum ein. |
| Auslaufende Batterie | — | **Artikel beschädigt**; nur mit Schutzausrüstung anfassen. |

---

## 11. So wurde es eingerichtet (zum Nachbauen)

| Regel | Einstellung oder Angabe | Ebene | Wert |
|---|---|---|---|
| Verbrauchsfolge | `outbound.allocation_strategy` | Lager REF | `FIFO` |
| Gefahrgut nur auf zugelassenen Plätzen | `location.hazmat_requires_approved_location` | Lager REF | `true` |
| Zonen je Warengruppe | `inbound.putaway_zone_codes` | Warengruppe | Kleinteile `CHI`, Reifen `LLA`, Batterien und Altbatterien `BAT` |
| Trennung | Tabelle der Unverträglichkeiten | Organisation | 8 mit 3 und 8 mit 2.1: je Lagerplatz |
| Kapazität | Lagerplätze | LLA / BAT | 8 Einheiten / 300 kg pro Platz und für Gefahrgut zugelassen |
| Thema | `ui.theme` | Lager REF | Taller, „El Pistón“ |

Für die Regel „Schweres kommt nach unten“ (Batterien und Reifen auf die unteren Ebenen) nimm die Vorlage
**Schweres kommt nach unten** aus dem [Handbuch für eigene Regeln](../../../manual-reglas-propias.md); dort
findest du ein vollständiges Beispiel für Autoteile.

Für alles Übrige gilt das [Standardhandbuch](estandar.md).
