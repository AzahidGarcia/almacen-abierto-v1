<!-- fuente: docs/manuales/usuario/frio.md 15c93f893ef1 -->
# Benutzerhandbuch · Kühllager (Cumbre Fría)

[Español](../../../manuales/usuario/frio.md) · [English](../../../en/manuales/usuario/frio.md) · [简体中文](../../../zh-CN/manuales/usuario/frio.md) · [日本語](../../../ja/manuales/usuario/frio.md) · [Português](../../../pt-BR/manuales/usuario/frio.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** wie almacen-abierto in einem Kühllager läuft (Beispiel „Cumbre Fría“): nur das, was vom Standardhandbuch abweicht, etwa Annahme mit Temperatur, der richtige Kühlraum, variables Gewicht, FEFO und Arbeiten ohne Empfang.
- **Direkt zu:** [2. Was anders ist](#2-was-gegenüber-dem-standard-anders-ist) · [6. Mit Temperatur annehmen](#6-mit-temperatur-annehmen) · [9. Variables Gewicht](#9-kilo-und-variables-gewicht) · [13. Ausnahmen](#13-ausnahmen-in-der-kühlkette)

Dieses Handbuch zeigt, wie sich almacen-abierto an ein **Lager für gekühlte und
tiefgekühlte Lebensmittel** anpasst. Es erklärt nur, was gegenüber dem
Standardprodukt **anders ist oder dazukommt**. Für alles Übrige (Anmeldung, Seite
Lagerhalle, Packen, Beladen, Korrekturen) gilt das [Standardhandbuch](estandar.md).

> [!NOTE]
> **Cumbre Fría** ist eine erfundene Marke. Das Beispiellager heißt **CFR ·
> Frigorífico de alimentos (demo)** und nutzt das Thema **Glaciar** (Eisblau und
> Cyan, geometrische Schrift). Du lädst es mit `pnpm seed:nicho frio`. Die Produkte
> sind echt (Milchprodukte, Hähnchen und Tiefkühlware von Marken, die in Mexiko
> verkauft werden), mit der Packungsgröße laut Quelle; die Barcodes sind interne
> Codes der Demo (sie beginnen mit 29).

---

## Inhalt

1. [So sieht es aus](#1-so-sieht-es-aus)
2. [Was gegenüber dem Standard anders ist](#2-was-gegenüber-dem-standard-anders-ist)
3. [Produkte im Beispiel](#3-produkte-im-beispiel)
4. [Die Kühlräume](#4-die-kühlräume)
5. [Ein Tag im Kühllager](#5-ein-tag-im-kühllager)
6. [Mit Temperatur annehmen](#6-mit-temperatur-annehmen)
7. [Zu warme Tiefkühlware: gesperrt bis zum Prüfentscheid](#7-zu-warme-tiefkühlware-gesperrt-bis-zum-prüfentscheid)
8. [Im richtigen Kühlraum einlagern](#8-im-richtigen-kühlraum-einlagern)
9. [Kilo und variables Gewicht](#9-kilo-und-variables-gewicht)
10. [Kommissionieren mit FEFO und Mindestrestlaufzeit je Warengruppe](#10-kommissionieren-mit-fefo-und-mindestrestlaufzeit-je-warengruppe)
11. [Schwund durch Ablauf](#11-schwund-durch-ablauf)
12. [Im Kühlraum ohne Empfang arbeiten](#12-im-kühlraum-ohne-empfang-arbeiten)
13. [Ausnahmen in der Kühlkette](#13-ausnahmen-in-der-kühlkette)
14. [So wurde es eingerichtet (zum Nachbauen)](#14-so-wurde-es-eingerichtet-zum-nachbauen)
15. [Eine KI bitten, es an dein Kühllager anzupassen](#15-eine-ki-bitten-es-an-dein-kühllager-anzupassen)

---

## 1. So sieht es aus

| Anmeldung | Menü der Lagerhalle |
|---|---|
| ![Anmeldung mit der Marke Cumbre Fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/login.png?raw=true) | ![Menü der Lagerhalle mit dem Thema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-menu.png?raw=true) |

| Handy: Menü | Handy: Annehmen |
|---|---|
| ![Menü am Handy mit dem Thema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/menu-celular.png?raw=true) | ![Annehmen am Handy mit dem Thema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

> [!TIP]
> In beschlagenen Kühlräumen oder mit dicken Handschuhen hilft **Hoher Kontrast** unter
> **Mein Profil**. Die Administration kann die **Schriftgröße** unter **Anpassen** nur für
> dieses Lager erhöhen.

Benutzer im Beispiel: `cfr_operador`, `cfr_supervisor` und `cfr_calidad`.

---

## 2. Was gegenüber dem Standard anders ist

| Thema | Standard | Im Kühllager |
|---|---|---|
| Temperatur bei der Annahme | Nur, wenn der Artikel sie verlangt. | **Jede Position** wird mit ihrer Temperatur angenommen: Kühlware **0 bis 4 °C**, Tiefkühlware **-30 bis -15 °C**. |
| Außerhalb des Bereichs | Abweisen. | Kühlware **wird** am Tor **abgewiesen**; zu warme Tiefkühlware **kommt gesperrt** in die Tiefkühl-Quarantäne, und die Qualität entscheidet. |
| Wo es gelagert wird | Wo das System es vorschlägt. | Kühlware nur im Kühlraum **REF**, Tiefkühlware nur in **CON**. Nie umgekehrt. |
| Lagerplätze | Je nach Konfiguration. | Palettenplätze mit **nur einem Artikel und nur einer Charge**, damit FEFO genau stimmt. Eingelagert wird auf leeren Plätzen. |
| Verbrauchsfolge | FIFO. | **FEFO**. |
| Mindestrestlaufzeit beim Kommissionieren | Kein Minimum. | Je Warengruppe: Milchprodukte **5 Tage**, Frischfleisch **3 Tage**, Tiefkühlware **30 Tage**. |
| Einheit | Stück. | Frisches Hähnchen läuft **nach Kilo**, mit Nachkommastellen (85,4 kg). |
| Abgelaufenes | Bestandskorrektur. | **Schwund durch Ablauf** mit dem Grund `CADUCIDAD`. |

---

## 3. Produkte im Beispiel

| SKU | Produkt | Packung | Warengruppe | Einheit |
|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala frische Vollmilch | Karton mit 1 L | Milchprodukte | PZA |
| FRI-YOPLAIT-NAT-1KG | Yoplait Naturjoghurt, gerührt | 1 kg | Milchprodukte | PZA |
| FRI-LALA-OAXACA-400 | Lala Oaxaca-Käse | 400 g | Milchprodukte | PZA |
| FRI-LALA-OAXACA-L-400 | Lala Oaxaca-Käse light | 400 g | Milchprodukte | PZA |
| FRI-BACHOCO-PECHUGA-KG | Bachoco Hähnchenbrust, frisch | Nach Kilo | Frischfleisch | **KG** |
| FRI-BACHOCO-FILETE-KG | Bachoco Hähnchenbrustfilet | Nach Kilo | Frischfleisch | **KG** |
| FRI-LAHUERTA-COMB-500 | La Huerta Gemüsemischung | Beutel mit 500 g | Tiefkühlware | PZA |
| FRI-BACHOCO-NUGGETS-500 | Bachoco Hähnchenbrust-Nuggets | 500 g | Tiefkühlware | PZA |
| FRI-PECHUGA-CONG-KG | Hähnchenbrust ohne Knochen, tiefgekühlt | Nach Kilo | Tiefkühlware | **KG** |

Alle mit **Charge** und **MHD**. Die Quellen stehen in `docs/procesos/nichos.md`,
Abschnitt 4.3.

---

## 4. Die Kühlräume

```mermaid
flowchart LR
  REC["REC-01<br/>Tor mit Schleuse"] -->|0 bis 4 °C| REF["Kühlraum REF<br/>F1-.. und F2-..<br/>Kühlung"]
  REC -->|-15 °C oder kälter| CON["Tiefkühlraum CON<br/>C1-..<br/>Tiefkühlung"]
  REC -->|zu warme Tiefkühlware| CCUA["C-CUA<br/>Tiefkühl-Quarantäne"]
  CCUA -->|freigegeben| CON
  CCUA -->|abgelehnt| CM["C-MERMA / beschädigt"]
  REF --> PREP[PREP-01]
  CON --> PREP
  PREP --> EMB[EMB-01]
```

| Zone | Lagerplätze | Regel |
|---|---|---|
| Kühlraum 0 bis 4 °C (REF) | F1-01-01-01 …, F2-01-01-01 … | Temperatur *gekühlt*; Palette mit einem Artikel und einer Charge. |
| Tiefkühlraum -18 °C (CON) | C1-01-01-01 … | Temperatur *tiefgekühlt*; Palette mit einem Artikel und einer Charge. |
| Tiefkühl-Quarantäne | C-CUA | Was zu warm ankommt, bis die Qualität entscheidet. |
| Tiefkühl-Schwund | C-MERMA | Was vernichtet wird, ohne die Kühlkette zu unterbrechen. |
| Tore, Bereitstellung, Retouren | REC-01, PREP-01, EMB-01, DEV-01 | Wie im Standard. |

Warengruppen:

```mermaid
flowchart TD
  R["CFR-REFRIG · Kühlware<br/>0 bis 4 °C, abweisen"] --> L["CFR-LACTEO · Milchprodukte<br/>Mindestrestlaufzeit 5 Tage"]
  R --> C["CFR-CARNE · Frischfleisch<br/>Mindestrestlaufzeit 3 Tage"]
  G["CFR-CONG · Tiefkühlware<br/>-30 bis -15 °C, sperren<br/>Mindestrestlaufzeit 30 Tage"]
```

![Lagerplätze im Kühllager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

---

## 5. Ein Tag im Kühllager

```mermaid
sequenceDiagram
  participant P as Lieferant
  participant O as Lagerpersonal (cfr_operador)
  participant C as Qualität (cfr_calidad)
  participant S as Schichtleitung (cfr_supervisor)
  P->>O: Kommt mit Lieferavis (Charge und MHD)
  O->>O: Annehmen: Temperatur bei jeder Position
  Note over O: Nuggets mit -12 °C: kommen gesperrt rein
  O-->>P: Weist Joghurt aus einem anderen Lkw mit 9 °C ab
  O->>O: Lagert ein: Kühlware in REF, Tiefkühlware in CON
  C->>C: Nuggets mit Eiskristallen: abgelehnt (beschädigt)
  S->>S: Aufträge: Milch, Joghurt, 10,5 kg Hähnchenbrust, Gemüse
  O->>O: Kommissioniert FEFO, Milch mit 3 Tagen Restlaufzeit bleibt da
  S->>S: Schwund durch Ablauf für diese Milch
  S->>O: Permanente Inventur im Tiefkühlraum
```

---

## 6. Mit Temperatur annehmen

Grunddiagramm: [Annehmen im Standard](estandar.md#71-ware-annehmen). Das ist in der Kühlkette anders:

```mermaid
flowchart TD
  A(["Position unter Annehmen"]) --> B["Charge, MHD und<br/>Temperatur: Pflicht"]
  B --> C{"Was ist es?"}
  C -->|Kühlware| D{"Zwischen 0 und 4 °C?"}
  D -->|nein| X1(["Keine Annahme: Am Tor<br/>abweisen, 6.1"])
  D -->|ja| OK(["Angenommen"])
  C -->|Tiefkühlware| E{"-15 °C oder kälter?"}
  E -->|ja| OK
  E -->|nein| X2(["Kommt gesperrt nach C-CUA<br/>zum Prüfentscheid, 7"])
```

Angenommen wird mit **Annehmen** aus dem [Standard](estandar.md#71-ware-annehmen). Die Unterschiede:

1. **Charge** und **MHD** sind Pflicht.
2. *Temperatur °C* ist bei **allen** Produkten Pflicht. Miss im Kern des Produkts
   (Einstechthermometer im am stärksten exponierten Karton, nah an der Lkw-Tür) oder
   lies den Datenlogger ab. Bei Tiefkühlware tippst du das Minuszeichen mit: `-20`.
3. Vergisst du sie: *Für FRI-LALA-ENTERA-1L muss die Temperatur erfasst werden
   (Bereich 0 bis 4 °C).*

| Computer | Handy |
|---|---|
| ![Annehmen im Kühllager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-recibir.png?raw=true) | ![Annehmen am Handy, Thema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true) |

### 6.1 Zu warme Kühlware: wird abgewiesen

Beispiel aus dem Szenario: Ein anderer Lkw bringt Joghurt mit **9 °C**.

1. Du erfasst `9`.
2. In Rot erscheint: *FRI-YOPLAIT-NAT-1KG kam mit 9 °C an, außerhalb des Bereichs 0 bis
   4 °C. Keine Annahme: Erfasse es als Abweisung am Tor (receipt.refuse).*
3. Öffne **Am Tor abweisen**: Artikel `FRI-YOPLAIT-NAT-1KG`, Menge `40`, Grund
   **Temperatur**, Notiz „Kam mit 9 °C an“.

> [!NOTE]
> Dass Kühlware über 4 °C abgewiesen wird, folgt der mexikanischen Norm
> NOM-251-SSA1-2009 (Hygienepraxis). Dein Lager kann den Bereich je Warengruppe oder je
> Artikel ändern.

---

## 7. Zu warme Tiefkühlware: gesperrt bis zum Prüfentscheid

```mermaid
flowchart LR
  A(["Tiefkühlware wärmer als -15 °C"]) --> B["Kommt in Quarantäne C-CUA<br/>mit Prüfung und Abweichung"]
  B --> C["Die Qualität öffnet einen Karton"]
  C --> D{"Eiskristalle<br/>im Beutel?"}
  D -->|ja| E(["Abgelehnt: gilt als beschädigt und<br/>wird mit Nachweis vernichtet"])
  D -->|nein| F(["Freigegeben: wird im<br/>Tiefkühlraum CON eingelagert"])
```

Tiefkühlware, die wärmer als -15 °C ist, wird nicht automatisch abgewiesen: Es kann sein,
dass nur die äußere Schicht betroffen ist. Sie kommt **gesperrt** rein, und die Qualität
entscheidet.

Beispiel aus dem Szenario: Die Nuggets kommen mit **-12 °C** an.

1. Du erfasst `-12`. Es erscheint **Erledigt.**: Die Position ist **in Quarantäne**, hat eine
   Prüfnummer (INS-…) und wird nach `C-CUA` eingelagert.
2. Unter **Wareneingang** erscheinen die Abweichung *Temperatur* und die offene Prüfung.
3. Die Qualität öffnet einen Karton und sieht nach. Sind **Eiskristalle** im Beutel, war die
   Ware angetaut.
4. Prüfentscheid (Karte **Prüfen** oder **Wareneingang → Ablehnen**): **Abgelehnt**, Abgelehntes geht
   nach **Beschädigt**, Notiz „Probe mit Eiskristallen: Ware war angetaut“.
5. Ist alles in Ordnung: **Freigegeben**, und die Ware wird im Tiefkühlraum CON eingelagert.

![Wareneingang mit der Prüfung der zu warmen Tiefkühlware](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true)

> [!WARNING]
> Ein aufgetautes Produkt wird für den Verkauf **nicht wieder eingefroren**. Lehnt die Qualität
> es ab, gilt es als beschädigt und wird mit Nachweis vernichtet.

---

## 8. Im richtigen Kühlraum einlagern

Grunddiagramm: [Einlagern im Standard](estandar.md#74-einlagern). Das ist anders:

```mermaid
flowchart LR
  A(["Ziel scannen"]) --> B{"Kühlraum mit passender Temperatur?"}
  B -->|nein| X1["Rote Meldung: Tiefkühlware im<br/>Kühlraum oder umgekehrt"]
  B -->|ja| C{"Ist der Platz leer oder<br/>liegt dort dieselbe Charge?"}
  C -->|nein| X2["Chargen dürfen nicht gemischt werden"]
  C -->|ja| D(["Eingelagert"])
  X1 --> A
  X2 --> A
```

Eingelagert wird mit **Einlagern** oder **Palette einlagern** aus dem Standard. Das System
schlägt einen **leeren Platz** im passenden Kühlraum vor.

Beispiel aus dem Szenario: Der Staplerfahrer will das Tiefkühlgemüse in den Kühlraum stellen,
„weil der näher am Tor ist“:

- Er scannt `F2-01-01-01` und gibt den Grund ein.
- In Rot erscheint: *FRI-LAHUERTA-COMB-500 ist Tiefkühlware und der Lagerplatz F2-01-01-01 ist
  gekühlt.*
- Bewegt wurde nichts. Bring es auf den vorgeschlagenen Lagerplatz in `C1-…`.

Eine andere häufige Meldung: *Auf dem Lagerplatz F1-01-01-01 dürfen keine Chargen gemischt
werden.* Auf jedem Platz liegt nur eine Charge, damit die Verbrauchsfolge genau stimmt.

> [!TIP]
> Lagere **zuerst** ein, was angekommen ist, und kommissioniere danach: Mit jeder Minute am Tor
> steigt die Temperatur. Wie lange es dauert, misst **Vom Tor zum Lagerplatz** unter **Kennzahlen**.

---

## 9. Kilo und variables Gewicht

```mermaid
flowchart LR
  A(["Artikel"]) --> B{"Wie wird er geführt?"}
  B -->|nach Kilo| C["Menge mit Nachkommastellen beim<br/>Annehmen, Kommissionieren und Zählen"]
  B -->|Stück mit variablem Gewicht| D["Tatsächliches Gewicht in kg<br/>zusätzlich zur Menge"]
  B -->|normales Stück| E["Ganze Menge"]
  C --> F(["Der Saldo steht in Kilo"])
  D --> F
```

Hähnchenbrust und Hähnchenfilet laufen **nach Kilo** (Basiseinheit `KG`):

- Beim Annehmen hat *Menge* Nachkommastellen: `85.4`.
- Beim Kommissionieren nennt die Aufgabe die Kilo (zum Beispiel `10.5`), und unter *Menge* gibst
  du ein, was die Waage angezeigt hat.
- Beim Zählen steht *Gezählte Menge* in Kilo.

Für Produkte, die pro Stück verkauft werden, bei denen aber jedes Stück anders wiegt (Käse am Stück,
verpackte Fleischstücke), kann dein Lager am Artikel **variables Gewicht** einschalten. Dann füllst du
beim Annehmen und Kommissionieren den freiwilligen Schritt *Tatsächliches Gewicht (kg) bei variablem
Gewicht* aus (bei allen anderen Artikeln überspringst du ihn).

| Kommissionieren am Computer | Kommissionieren am Handy |
|---|---|
| ![Kommissionieren im Kühllager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-surtir.png?raw=true) | ![Kommissionieren am Handy, Thema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-surtir.png?raw=true) |

---

## 10. Kommissionieren mit FEFO und Mindestrestlaufzeit je Warengruppe

Grunddiagramm: [Kommissionieren im Standard](estandar.md#75-kommissionieren). Anders ist, welche Charge rausgeht:

```mermaid
flowchart LR
  A(["Zuteilen"]) --> B{"Ist die Restlaufzeit mindestens so lang<br/>wie das Minimum der Warengruppe?"}
  B -->|"nein: Milchprodukte 5, Fleisch 3,<br/>Tiefkühlware 30 Tage"| C["Wird nicht zugeteilt:<br/>nächste Charge"]
  C --> B
  B -->|ja| D(["Die mit dem frühesten Ablauf"])
  C -.->|es gibt keine andere Charge| E(["Der Auftrag bleibt unvollständig:<br/>die Schichtleitung entscheidet"])
```

Kommissioniert wird wie im [Standard](estandar.md#75-kommissionieren). Anders ist, welche Charge rausgeht:

- Immer die, die **zuerst abläuft**.
- Eine Charge geht nicht raus, wenn ihre Restlaufzeit unter dem Minimum ihrer Warengruppe liegt
  (Milchprodukte 5 Tage, Fleisch 3, Tiefkühlware 30). Im Szenario wird eine Charge Milch, die in 3
  Tagen abläuft, **nicht zugeteilt**: Das System nimmt die nächste.

Die Aufträge im Beispiel (Tienda Lomas und Cocina Industrial Sur) enthalten Milch, Joghurt,
Hähnchenbrust nach Kilo und Gemüse in derselben Welle. Beim Vorschlagen von Kartons mischt das System
Tiefkühlware nicht mit Kühlware.

---

## 11. Schwund durch Ablauf

```mermaid
flowchart TD
  A(["Charge, die nicht mehr rausdarf"]) --> B{"Ist das MHD<br/>richtig erfasst?"}
  B -->|nein| C(["inventory.lot_update:<br/>ist eine Korrektur, kein Schwund"])
  B -->|ja| D["inventory.adjust: shrinkage,<br/>CADUCIDAD, negatives delta"]
  D --> E["Probelauf und Ausführen"]
  E --> F{"Über dem Schwellenwert?"}
  F -->|ja| G["Freigabe offen"]
  F -->|nein| H(["Schwund gebucht"])
  G --> H
```

Was nicht mehr rausdarf, wird als **Schwund** ausgebucht, nicht als Fehler.

1. Die Schichtleitung sucht den Saldo unter **Bestand** (im Beispiel Milch, Charge `LECHE-ANT` auf
   `F1-01-01-01`, 48 Stück).
2. Sie öffnet **Befehle → inventory.adjust** und füllt aus: Lager `CFR`, Lagerplatz, SKU, Charge,
   **delta** `-48`, **category** `shrinkage` (Schwund), **reasonCode** `CADUCIDAD`, Notiz „Läuft in 3
   Tagen ab; der Kunde verlangt 5 Tage Mindestrestlaufzeit“.
3. **Probelauf (speichert nicht)**, prüfen und **Ausführen**. Liegt es über dem Schwellenwert, wartet es
   auf Freigabe.

> [!IMPORTANT]
> Schwund ist ein echter Verlust: Du siehst ihn unter **Kennzahlen → Korrekturen nach Art**. Auch eine
> Charge, die noch nicht abgelaufen ist, zählt als Schwund, wenn sie die Mindestrestlaufzeit nicht mehr
> erfüllt und deshalb nicht rausdarf. Ist nur das MHD falsch erfasst, ist es kein Schwund: Das Datum
> korrigierst du mit `inventory.lot_update` (siehe [Standard, Abschnitt 13](estandar.md#13-einen-fehler-korrigieren-ohne-dass-er-als-fehlmenge-endet)).

---

## 12. Im Kühlraum ohne Empfang arbeiten

Grunddiagramm: [Ohne Netz im Standard](estandar.md#122-ohne-netz-und-konflikt-beim-synchronisieren). Im Kühlraum:

```mermaid
flowchart LR
  A(["Mit Empfang: Aufgaben übernehmen"]) --> B["In den Kühlraum gehen"]
  B --> C["Kommissionieren oder zählen: wird gespeichert"]
  C --> D["Rausgehen: wird von selbst gesendet"]
  D --> E(["Die Wolke leert sich"])
  B -.->|vorher keine Aufgaben übernommen| X["Ohne Empfang gibt es keine neuen Aufgaben"]
```

In Kühlräumen fällt das WLAN gern aus. Das Terminal arbeitet mit den gespeicherten Aufgaben weiter
(siehe [Standard, 12.2](estandar.md#122-ohne-netz-und-konflikt-beim-synchronisieren)):

1. Übernimm deine Aufgaben, **bevor** du in den Kühlraum gehst (mit Empfang).
2. Drinnen kommissionierst oder zählst du wie immer; du siehst *Kein Empfang: Gespeichert, wird von
   selbst gesendet, sobald das Netz wieder da ist.*
3. Gehst du raus, leert sich die Wolke oben von selbst.

| Zählen am Computer | Zählen am Handy |
|---|---|
| ![Zählen im Kühllager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/rf-contar.png?raw=true) | ![Zählen am Handy, Thema Glaciar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true) |

---

## 13. Ausnahmen in der Kühlkette

| Das ist passiert | Meldung oder Anzeichen | Was du tust |
|---|---|---|
| Kühlware über 4 °C | *… kam mit 9 °C an, außerhalb des Bereichs 0 bis 4 °C. Keine Annahme …* | Am Tor abweisen, Grund **Temperatur**. |
| Tiefkühlware wärmer als -15 °C | Kommt in Quarantäne (`C-CUA`) | Die Qualität sieht nach Eiskristallen und entscheidet. |
| Tiefkühlware in den Kühlraum (oder umgekehrt) | *… ist Tiefkühlware und der Lagerplatz … ist gekühlt.* | Im richtigen Raum einlagern. |
| Zwei Chargen auf einem Platz | *Auf dem Lagerplatz … dürfen keine Chargen gemischt werden.* | Einen anderen leeren Platz nehmen. |
| Restlaufzeit für den Kunden zu kurz | Wird nicht zugeteilt; eine andere Charge wird genommen | Gibt es keine andere, bleibt der Auftrag unvollständig und die Schichtleitung entscheidet. |
| Abgelaufenes Produkt im Kühlraum | — | Schwund mit `inventory.adjust`, `shrinkage`, `CADUCIDAD`. |
| Ein Kühlraum fällt aus | — | Jeden betroffenen Platz nach **Lagerplatz** unter **Inventur und Kontrolle → Sperren** sperren, solange die Qualität prüft. |
| Kilo falsch erfasst | — | Mit `movement.correct` korrigieren (menschlicher Fehler, kein Schwund). |

> [!NOTE]
> Bisher liest das System keine Temperatursensoren in Kühlräumen aus und kann auch keine ganze Zone in
> einem Schritt sperren; was noch fehlt, steht in `docs/procesos/nichos.md`.

---

## 14. So wurde es eingerichtet (zum Nachbauen)

| Regel | Einstellung | Ebene | Wert |
|---|---|---|---|
| Verbrauchsfolge | `outbound.allocation_strategy` | Lager CFR | `FEFO` |
| Einlagern auf leeren Plätzen | `inbound.putaway_strategy` | Lager CFR | `empty_location` |
| Zonen je Warengruppe | `inbound.putaway_zone_codes` | Warengruppe | Kühlware `REF`, Tiefkühlware `CON` |
| Bereich Kühlware | `inbound.temperature_range_c` | CFR-REFRIG | 0 bis 4 |
| Aktion Kühlware | `inbound.temperature_out_of_range_action` | CFR-REFRIG | `reject` |
| Bereich Tiefkühlware | `inbound.temperature_range_c` | CFR-CONG | -30 bis -15 |
| Aktion Tiefkühlware | `inbound.temperature_out_of_range_action` | CFR-CONG | `quarantine` |
| Mindestrestlaufzeit | `outbound.min_remaining_shelf_life_days` | Milchprodukte / Fleisch / Tiefkühlware | 5 / 3 / 30 |
| Thema | `ui.theme` | Lager CFR | Glaciar, „Cumbre Fría“ |

Die Plätze wurden bereichsweise als einfache Palettenplätze erzeugt, mit Temperaturklasse und ohne
Mischung von Artikeln oder Chargen. Nützliche eigene Regeln (siehe
[Handbuch für eigene Regeln](../../../manual-reglas-propias.md)): „Temperatur ist bei Kühlware Pflicht“ und
„Zwei Klassen nicht auf demselben Lagerplatz mischen“ (roh und gegart).

---

## 15. Eine KI bitten, es an dein Kühllager anzupassen

```text
Hier sind das Standardhandbuch von almacen-abierto und das für Kühllager. Passe es
an mein Lager an: Lohnhersteller für Speiseeis mit einem Tiefkühlraum bei -25 °C,
einem Gefriertunnel und einem gekühlten Tor. Meine Produkte: Vanilleeis im
10-L-Behälter, Wassereis am Stiel im 24er-Karton, Schokoladenhörnchen im 12er-Karton.
Nutze nur die Buttons und Meldungen aus dem Handbuch. Ändere die Temperaturbereiche
und die Mindestrestlaufzeit auf das, was für Speiseeis gilt, und liste am Ende die
Einstellungen und eigenen Regeln auf, die ich anlegen müsste, Schritt für Schritt.
```

Für alles Übrige gilt das [Standardhandbuch](estandar.md).
