<!-- fuente: docs/manuales/usuario/moda.md 0742ffb8fb04 -->
# Benutzerhandbuch · Mode und E-Commerce (Paso Firme)

[Español](../../../manuales/usuario/moda.md) · [English](../../../en/manuales/usuario/moda.md) · [简体中文](../../../zh-CN/manuales/usuario/moda.md) · [日本語](../../../ja/manuales/usuario/moda.md) · [Português](../../../pt-BR/manuales/usuario/moda.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** wie almacen-abierto in einem E-Commerce-Lager für Schuhe und Kleidung läuft (Beispiel „Paso Firme“): nur das, was vom Standardhandbuch abweicht, etwa Kommissionieren und Packen Stück für Stück und Retouren mit Größentausch.
- **Direkt zu:** [2. Was anders ist](#2-was-gegenüber-dem-standard-anders-ist) · [7. Stück für Stück kommissionieren](#7-stück-für-stück-kommissionieren) · [9. Retouren und Größentausch](#9-retouren-und-größentausch) · [11. Ausnahmen](#11-ausnahmen-in-der-mode)

Dieses Handbuch zeigt, wie sich almacen-abierto an ein **E-Commerce-Lager für
Schuhe und Kleidung** anpasst: viele Aufträge mit ein oder zwei Teilen, eine SKU
pro Größe, Packen Stück für Stück und viele Retouren. Es erklärt nur, was
gegenüber dem Standardprodukt **anders ist oder dazukommt**. Für alles Übrige gilt
das [Standardhandbuch](estandar.md).

> [!NOTE]
> **Paso Firme** ist eine erfundene Marke. Das Beispiellager heißt **MOD · Centro
> de e-commerce de moda (demo)** und nutzt das Thema **Pasarela** (Pflaume und
> Koralle auf Elfenbein, geometrische Schrift). Du lädst es mit
> `pnpm seed:nicho moda`. Die Produkte (Schuhe von Flexi und Quirelli, Jeans Levi's
> 501) sind echt, mit Modell, Farbe und Größe laut Onlineshop der Marke; die Barcodes
> sind interne Codes der Demo (sie beginnen mit 29).

---

## Inhalt

1. [So sieht es aus](#1-so-sieht-es-aus)
2. [Was gegenüber dem Standard anders ist](#2-was-gegenüber-dem-standard-anders-ist)
3. [Produkte und Größen im Beispiel](#3-produkte-und-größen-im-beispiel)
4. [Das Lager: Fächer und Reserve](#4-das-lager-fächer-und-reserve)
5. [Ein Tag im E-Commerce](#5-ein-tag-im-e-commerce)
6. [Die neue Saison annehmen](#6-die-neue-saison-annehmen)
7. [Stück für Stück kommissionieren](#7-stück-für-stück-kommissionieren)
8. [Stück für Stück packen](#8-stück-für-stück-packen)
9. [Retouren und Größentausch](#9-retouren-und-größentausch)
10. [Eine Größenreihe zählen](#10-eine-größenreihe-zählen)
11. [Ausnahmen in der Mode](#11-ausnahmen-in-der-mode)
12. [So wurde es eingerichtet (zum Nachbauen)](#12-so-wurde-es-eingerichtet-zum-nachbauen)
13. [Eine KI bitten, es an deinen Shop anzupassen](#13-eine-ki-bitten-es-an-deinen-shop-anzupassen)

---

## 1. So sieht es aus

| Anmeldung | Menü der Lagerhalle |
|---|---|
| ![Anmeldung mit der Marke Paso Firme](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/login.png?raw=true) | ![Menü der Lagerhalle mit dem Thema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-menu.png?raw=true) |

| Handy: Menü | Handy: Kommissionieren |
|---|---|
| ![Menü am Handy mit dem Thema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/menu-celular.png?raw=true) | ![Kommissionieren am Handy mit dem Thema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

Benutzer im Beispiel: `mod_operador`, `mod_supervisor` und `mod_calidad`.

---

## 2. Was gegenüber dem Standard anders ist

| Thema | Standard | In Mode und E-Commerce |
|---|---|---|
| Artikel | Eine SKU pro Produkt. | Eine SKU pro **Modell + Farbe + Größe** (die Matrix). Das Modell 415306 in Braun sind 11 SKU. |
| Artikeldaten | Beschreibung. | Merkmale **Modell**, **Farbe**, **Größe**, **Weite**, **Obermaterial**, **Saison**. |
| Aufträge | Mehrere Positionen, ganze Kartons. | Viele Aufträge mit **ein oder zwei Teilen**, jeder für einen Endkunden mit Adresse. |
| Lagerplätze | Je nach Konfiguration. | **Eine SKU pro Fach** auf den Kommissionierplätzen (damit niemand Größen verwechselt), Reserve in Umkartons. |
| Packen | Optional, mit Menge. | **Pflicht und Stück für Stück**: Jeder Scan ist ein Teil. |
| Versandkarton | Frei wählbar. | Katalog: **ECO-ZAP** (ein Paar) und **ECO-MED** (mittel). |
| Retouren | Gelegentlich. | Viele (bei Kleidung im Onlinehandel etwa eine von vier); Frist **30 Tage**. |
| Charge und MHD | Je nach Artikel. | Gibt es hier nicht. |

---

## 3. Produkte und Größen im Beispiel

**Die Größenreihe des Modells 415306** (Flexi, legerer Herren-Sneaker, Braun, Weite
EEE, synthetisches Obermaterial, Paar im Einzelkarton):

| Größe | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SKU `MOD-FX-415306-CAF-` | 25 | 25.5 | 26 | 26.5 | 27 | 27.5 | 28 | 28.5 | 29 | 29.5 | 30 |

Weitere Artikel (Größe 27 als Beispiel):

| SKU | Produkt | Packung |
|---|---|---|
| MOD-FX-415307-CAF-27 | Flexi Slip-on-Sneaker 415307, Braun | Paar im Einzelkarton |
| MOD-FX-419801-NEG-27 | Flexi legerer Sneaker 419801, Schwarz | Paar im Einzelkarton |
| MOD-FX-421503-NEG-27 | Flexi halbeleganter Slip-on aus Leder 421503, Schwarz | Paar im Einzelkarton |
| MOD-FX-419409-CAF-27 | Flexi legere Stiefelette aus Leder 419409, Braun (Herbst/Winter) | Paar im Einzelkarton |
| MOD-FX-420903-CAF-27 | Flexi Chunky-Sneaker 420903, Braun | Paar im Einzelkarton |
| MOD-QUI-88701-NEG-27 | Quirelli legerer Büroschuh 88701, Schwarz | Paar im Einzelkarton |
| MOD-LEV-501-0193-3232 | Levi's 501 Original 00501-0193 Blau, Bundweite 32, Länge 32 | Einzelteil, gefaltet |
| MOD-LEV-501-0193-3832 | Levi's 501 Original 00501-0193 Blau, Bundweite 38, Länge 32 | Einzelteil, gefaltet |

> [!TIP]
> Lies die SKU von rechts nach links: Die **Größe** steht am Ende. So sehen
> `MOD-FX-415306-CAF-27` und `MOD-FX-415306-CAF-27.5` auf dem Etikett fast gleich aus;
> deshalb hat jede Größe ihr eigenes Fach.

---

## 4. Das Lager: Fächer und Reserve

```mermaid
flowchart LR
  REC["REC-01<br/>Tor"] --> RES["RES: R1-..<br/>Reserve im Umkarton"]
  RES -->|Nachschub| PICK["PICK: P1-.. und P2-..<br/>eine SKU pro Fach<br/>Laufweg in Schlangenlinie"]
  PICK --> PREP["PREP-01<br/>Packplatz"]
  PREP --> EMB["EMB-01<br/>Paketdienst"]
  DEV["DEV-01<br/>Retourentisch"] -->|guter Zustand| PICK
```

| Zone | Lagerplätze | Regel |
|---|---|---|
| Kommissionierung Stück für Stück (PICK) | P1-01-01-01 …, P2-… (Fachbodenregal, 4 Ebenen, 3 Fächer) | Eine SKU pro Fach; die Aufgaben kommen in Schlangenlinie (einen Gang hin, den nächsten zurück). |
| Reserve (RES) | R1-01-01-01 … | Umkartons; hier wird eingelagert, was ankommt. |
| Tore, Bereitstellung, Retouren | REC-01, PREP-01, EMB-01, DEV-01 | Wie im Standard. |

Warengruppen: **MOD-CALZADO** (Schuhe) und **MOD-ROPA** (Kleidung).

![Bestand in der Mode: jede Größe in ihrem Fach](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 5. Ein Tag im E-Commerce

```mermaid
sequenceDiagram
  participant P as Lieferant
  participant O as Lagerpersonal (mod_operador)
  participant S as Schichtleitung (mod_supervisor)
  participant C as Endkunde
  P->>O: Die neue Saison kommt: neue Stiefelette und Nachlieferung der Größen 26, 27 und 28
  O->>O: Annehmen und in die Reserve einlagern
  S->>S: Web-Aufträge mit 1 oder 2 Teilen gehen ein
  S->>O: Kommissionierwelle
  O->>O: Kommissioniert, ein Fach mit Größe 27 ist leer
  O->>O: Packt Stück für Stück (eine falsche Größe wird abgelehnt)
  S->>C: Versendet mit Sendungsnummer des Paketdienstes
  C->>S: Möchte eine andere Größe (RMA)
  O->>O: Nimmt die Retoure an, prüft sie und legt sie zurück in ihr Fach
  O->>O: Zählt die Reihe 25, 25.5 und 26
```

---

## 6. Die neue Saison annehmen

Grunddiagramm: [Annehmen im Standard](estandar.md#71-ware-annehmen). Das ist in der Mode anders:

```mermaid
flowchart LR
  A(["Tor und Lieferavis"]) --> B["Karton des Paars oder<br/>Umkarton scannen"]
  B --> C{"Ist die Größe angelegt?"}
  C -->|nein| X1["Unbekannter Artikel"]
  C -->|ja| D["Menge; ohne Charge und MHD"]
  D --> E["Wareneingang abschließen"]
  E --> F{"War im Umkarton eine andere Größenreihe?"}
  F -->|ja| G(["Fehlmenge bei einer Größe, Übermenge<br/>bei einer anderen unter Wareneingang"])
  F -->|nein| H(["In die Reserve R1-… einlagern"])
```

Angenommen wird mit **Annehmen** aus dem [Standard](estandar.md#71-ware-annehmen). In der Mode gibt es weder Charge
noch MHD, deshalb erscheinen diese Schritte nicht. Nur ohne Netz siehst du sie; tippe dann auf **Überspringen**.

1. Tor `REC-01`, Lieferavis `ASN-MOD-1`.
2. Scanne den Einzelkarton jedes Paars (oder den Umkarton, wenn er mit seinem Faktor angelegt
   ist) und gib die Menge ein.
3. **Wareneingang abschließen**. War im Umkarton eine andere Größenreihe als angekündigt, siehst du
   die Differenzen (Fehlmenge bei einer Größe, Übermenge bei einer anderen) unter **Wareneingang**.
4. Lagere mit **Einlagern** in die Reserve `R1-…` ein.

| Computer | Handy |
|---|---|
| ![Annehmen im Modelager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-recibir.png?raw=true) | ![Annehmen am Handy, Thema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-recibir.png?raw=true) |

> [!WARNING]
> Ist in einem Karton eine Größe, die nicht angelegt ist (zum Beispiel 31), nimm sie mit
> **Unbekannter Artikel** an; buche sie nicht als „die 30, die ist ja ähnlich“.

---

## 7. Stück für Stück kommissionieren

Grunddiagramm: [Kommissionieren im Standard](estandar.md#75-kommissionieren). Das ist anders:

```mermaid
flowchart LR
  A(["Welle mit Wagen oder<br/>Annahmeschluss"]) --> B["Fach und Karton des Paars scannen"]
  B --> C(["1 Stück entnommen; nächste Aufgabe"])
  B -.->|Fach leer| D["Karte Lagerplatz leer"]
  D --> E(["Das Fach wird gezählt und die Aufgabe<br/>der Reserve neu zugeteilt"])
```

Web-Aufträge haben ein oder zwei Teile und Nummern wie `WEB-MOD-1-0001`.

1. Die Schichtleitung stellt die Welle unter **Wellen** zusammen. Bei vielen Aufträgen mit einem
   Teil spart die Methode **Wagen (Cluster, ein Behälter pro Auftrag)** Wege; mit
   **Annahmeschluss** trennst du ab, was heute rausmuss.
2. Kommissioniert wird mit **Kommissionieren** oder **Auf Wagen kommissionieren** aus dem
   [Standard](estandar.md#75-kommissionieren). In der Aufgabe siehst du Fach und Größe.
3. Scanne das Fach, scanne den Karton des Paars und bestätige `1`.

| Computer | Handy |
|---|---|
| ![Kommissionieren im Modelager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-surtir.png?raw=true) | ![Kommissionieren am Handy, Thema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true) |

**Leeres Fach.** Beispiel aus dem Szenario: Du kommst zum Fach mit Größe 27, und es ist nichts da
(das Paar wurde falsch eingelagert).

1. Tippe auf **Zurück** und öffne die Karte **Lagerplatz leer**.
2. Tippe in der Liste **dieselbe Aufgabe** an.
3. *Scanne den leeren Lagerplatz* (den aus der Aufgabe) und gib einen Kommentar ein.
4. **Erledigt.** Das System fordert eine Zählung für das Fach an und teilt die Aufgabe (und alle
   anderen, die darauf zeigten) einem anderen Lagerplatz mit Bestand zu, zum Beispiel der gerade
   aufgefüllten Reserve.

---

## 8. Stück für Stück packen

Grunddiagramm: [Packen im Standard](estandar.md#710-packen). Das ist anders:

```mermaid
flowchart TD
  A(["Kommissionierter Auftrag"]) --> B["Kartons vorschlagen: ECO-ZAP oder ECO-MED"]
  B --> C["Karton öffnen"]
  C --> D["Jedes Teil scannen, Menge 1"]
  D --> E{"Gehört es zum Auftrag?"}
  E -->|andere Größe| X1["Für diesen Auftrag nicht<br/>kommissioniert: Etikett prüfen"]
  X1 --> D
  E -->|ja| F["Karton schließen und drucken"]
  D -.->|andere Menge eingetippt| X2["Packen Stück für Stück"]
  F --> G{"Stimmt es mit dem Kommissionierten überein?"}
  G -->|nein| X3["Sagt, was fehlt"]
  X3 --> C
  G -->|ja| H(["Auftrag abschließen und mit<br/>Sendungsnummer versenden"])
```

In diesem Lager ist das Packen **Pflicht** und läuft **Stück für Stück**: Mengen werden nicht
eingetippt, jeder Scan ist ein Paar oder ein Kleidungsstück.

1. **Packen** → tippe den kommissionierten Auftrag an.
2. **Kartons vorschlagen**: sagt dir, welcher Karton aus dem Katalog passt. Ein Paar passt in
   **ECO-ZAP** (Versandkarton für ein Paar, 36 × 24 × 14 cm, bis 5 kg); zwei Teile kommen in
   **ECO-MED** (40 × 30 × 25 cm, bis 10 kg).
3. **Karton öffnen**.
4. Scanne das Paar → lass unter *Menge von …* die `1` stehen und drücke **Enter**. Wiederhole das
   für jedes Teil.
5. **Karton schließen** → drucke das Etikett.
6. **Auftrag abschließen**.

![Packen Stück für Stück](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true)

Diese Meldungen wirst du sehen:

- Du hast eine Größe gescannt, die nicht zum Auftrag gehört: *MOD-FX-415306-CAF-30 ist für diesen
  Auftrag nicht kommissioniert (oder schon vollständig gepackt).* Prüfe das Etikett des Paars: Das ist
  der teuerste Fehler im E-Commerce (der Kunde schickt zurück und bestellt neu).
- Du hast die Menge geändert: *Packen Stück für Stück: Scanne jedes Stück, ohne eine Menge
  einzugeben.* Lass die `1` stehen.
- Beim Abschließen fehlt noch ein Scan: *Das Gepackte stimmt nicht mit dem Kommissionierten überein …*
  mit dem, was fehlt.

Die Schichtleitung versendet jeden Auftrag mit der Sendungsnummer des Paketdienstes (sie kommt über
die Anbindung an den Paketdienst oder wird unter **Befehle → shipment.ship** im Feld `trackingNumber`
eingetragen).

---

## 9. Retouren und Größentausch

Grunddiagramm: [Retouren im Standard](estandar.md#88-retouren-vas-und-sets). Das ist anders:

```mermaid
flowchart TD
  A(["RMA: Größentausch"]) --> B{"Innerhalb von 30 Tagen?"}
  B -->|nein| B1["Freigabe offen"]
  B -->|ja| C["Retoure in DEV-01 annehmen"]
  B1 --> C
  C --> D{"Wie kam es an?"}
  D -->|guter Zustand| E["Prüfen"]
  D -->|offen| E
  D -->|beschädigt oder getragen| F(["Aufbereiten, Quarantäne<br/>oder Vernichtung"])
  E --> G{"Verwendung"}
  G -->|ungetragen| H(["Zurück ins Fach seiner Größe"])
  G -->|Karton oder Etikett| I(["Aufbereiten: VAS-Arbeit"])
  G -->|Zweifel| J(["Quarantäne"])
```

Beispiel aus dem Szenario: Der Kunde des ersten Auftrags möchte eine andere Größe.

**Schichtleitung: genehmigen (RMA).**

1. **Retouren → Retoure genehmigen (RMA)**.
2. *Ursprünglicher Auftrag*: `WEB-MOD-1-0001`.
3. *Grund*: „Größentausch“.
4. *Artikel*: `MOD-FX-415306-CAF-25, 1`.
5. Leg die RMA an. Nach Ablauf der **30 Tage** braucht sie eine Freigabe.

**Lagerpersonal: annehmen.** Karte **Retoure annehmen**:

1. *Scanne den Retourentisch*: `DEV-01`.
2. *Scanne die RMA*.
3. Scanne das Paar, Menge `1`, *Wie kam es an?* **Guter Zustand** (oder **Offen**, wenn der Karton
   geöffnet ist, **Beschädigt**, wenn das Paar getragen oder kaputt ist).
4. **Annahme abschließen**. Bis zur Prüfung bleibt das Paar in Quarantäne.

**Prüfen.** Karte **Retoure prüfen** oder **Retouren → Zu prüfen → Prüfen**:

1. Sieh dir Sohle, Karton und Etiketten an.
2. *Verwendung*: **Wieder einlagern** (verfügbar), wenn es ungetragen ist; **Aufbereiten**, wenn nur der
   Karton getauscht oder neu etikettiert werden muss (legt eine VAS-Arbeit an); **Quarantäne**, wenn du
   dir nicht sicher bist.
3. *Ziel-Lagerplatz*: das Fach dieser Größe (such es unter **Bestand**).
4. Grund: „Karton und Paar unbenutzt“.

![Retouren im Modelager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

> [!IMPORTANT]
> Ein beschädigtes Paar oder eines mit Tragespuren darf nicht zurück in den verfügbaren Bestand. Es wird
> aufbereitet, kommt in Quarantäne oder wird mit Nachweis vernichtet.

---

## 10. Eine Größenreihe zählen

Grunddiagramm: [Zählen im Standard](estandar.md#77-zählen). Das ist anders:

```mermaid
flowchart LR
  A(["Benachbarte Größen eines<br/>Modells zusammen zählen"]) --> B{"Hat das Paar die Größe des Fachs?"}
  B -->|ja| C["Mitzählen"]
  B -->|nein| D["Sein echtes Etikett scannen"]
  D --> E["Fehlmenge in einem Fach,<br/>Übermenge im anderen"]
  E --> F(["Schichtleitung: Differenzen ablehnen<br/>und das Paar umlagern, nicht korrigieren"])
```

Gezählt wird mit **Zählen** aus dem [Standard](estandar.md#77-zählen). Der typische Fehler in der Mode ist die
**vertauschte Größe**: die 26 im Fach der 25.5. Deshalb zählt man benachbarte Größen eines Modells
zusammen (im Beispiel 25, 25.5 und 26).

| Computer | Handy |
|---|---|
| ![Zählen im Modelager](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/rf-contar.png?raw=true) | ![Zählen am Handy, Thema Pasarela](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-contar.png?raw=true) |

Findest du im Fach ein Paar in einer anderen Größe, **zähle es nicht als diese Größe**: Scanne das echte
Etikett des Paars. Die Zählung zeigt dann eine Fehlmenge in einem Fach und eine Übermenge im anderen; die
Schichtleitung wählt bei den Differenzen **Ablehnen** und bringt das Paar mit **Umlagern** in sein Fach,
statt den Bestand zu korrigieren.

---

## 11. Ausnahmen in der Mode

| Das ist passiert | Meldung oder Anzeichen | Was du tust |
|---|---|---|
| Fach beim Kommissionieren leer | — | Karte **Lagerplatz leer**. |
| Falsche Größe beim Packen | *… ist für diesen Auftrag nicht kommissioniert …* | Prüfe das Etikett und scanne das richtige Paar. |
| Menge beim Packen eingetippt | *Packen Stück für Stück: Scanne jedes Stück …* | Lass die `1` stehen. |
| Zwei Größen in einem Fach | *Auf dem Lagerplatz … dürfen keine Artikel gemischt werden (dort liegt schon …).* | Nimm ein anderes Fach. |
| Umkarton mit anderer Größenreihe | Fehl- und Übermenge unter **Wareneingang** | Die Schichtleitung klärt es mit dem Lieferanten. |
| Größe nicht angelegt | *Artikel nicht gefunden …* | **Unbekannter Artikel**. |
| Kunde schickt etwas Getragenes zurück | — | Bei der Annahme **Beschädigt**; in Quarantäne oder zur Vernichtung. |
| Retoure nach Ablauf der Frist | Wartet auf Freigabe | Die Schichtleitung entscheidet. |
| Vertauschte Größe bei der Zählung | Fehlmenge in einem Fach, Übermenge in einem anderen | Differenzen ablehnen und **Umlagern**. |

---

## 12. So wurde es eingerichtet (zum Nachbauen)

| Regel | Einstellung oder Angabe | Ebene | Wert |
|---|---|---|---|
| Packen ist Pflicht | `outbound.require_packing` | Lager MOD | `true` |
| Stück für Stück | `outbound.pack_scan_each` | Lager MOD | `true` |
| Einlagern in die Reserve | `inbound.putaway_zone_codes` | Lager MOD | `RES` |
| Rückgabefrist | `returns.window_days` | Lager MOD | `30` |
| Versandkartons | Kartonkatalog (`carton.type_set`) | Organisation | ECO-ZAP, ECO-MED |
| Eine SKU pro Fach | Lagerplätze ohne Artikelmischung erzeugt | Zone PICK | — |
| Laufweg | Beim Erzeugen Route in Schlangenlinie | Zone PICK | `serpentine` |
| Thema | `ui.theme` | Lager MOD | Pasarela, „Paso Firme“ |

Jede Größe wurde als eigene SKU mit ihren Merkmalen angelegt (Modell, Farbe, Größe, Saison). Soll der
Handscanner auf den Seiten für die Halle, etwa beim Kommissionieren, **immer einen Scan verlangen** (ohne
Tippen), schaltet die Administration das unter **Anpassen → RF-Seiten** ein. Für Regeln wie „Retouren der
letzten Saison gehen direkt in den Ausverkauf“ lies das
[Handbuch für eigene Regeln](../../../manual-reglas-propias.md).

---

## 13. Eine KI bitten, es an deinen Shop anzupassen

```text
Hier sind das Standardhandbuch von almacen-abierto und das für Mode. Passe es an mein
Lager an: Onlineshop für Damen-Sportbekleidung, Größen S, M, L und XL, Teile gefaltet
im Beutel und einige hängend, Versand per Paketdienst und Rückgaben im Ladengeschäft,
die jede Woche ins Lager kommen. Nutze die Buttons und Meldungen aus dem Handbuch und
erfinde keine Seiten. Beispiele: Leggings Modell 2201 Schwarz (S bis XL) und
Sweatshirt 3105 Grau (S bis XL). Sag mir am Ende, welche Einstellungen und eigenen
Regeln ich anlegen müsste, Schritt für Schritt.
```

Für alles Übrige gilt das [Standardhandbuch](estandar.md).
