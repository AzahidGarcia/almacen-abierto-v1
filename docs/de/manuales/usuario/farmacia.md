<!-- fuente: docs/manuales/usuario/farmacia.md 032f7e74c878 -->
# Benutzerhandbuch · Apotheke (Botica Alameda)

[Español](../../../manuales/usuario/farmacia.md) · [English](../../../en/manuales/usuario/farmacia.md) · [简体中文](../../../zh-CN/manuales/usuario/farmacia.md) · [日本語](../../../ja/manuales/usuario/farmacia.md) · [Português](../../../pt-BR/manuales/usuario/farmacia.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** wie almacen-abierto in einem Distributionszentrum für Arzneimittel läuft (Beispiel „Botica Alameda“): nur das, was vom Standardhandbuch abweicht, etwa Quarantäne und Freigabe durch die fachlich verantwortliche Person, kontrollpflichtige Arzneimittel, Chargenrückruf und FEFO mit Mindestrestlaufzeit.
- **Direkt zu:** [2. Was anders ist](#2-was-gegenüber-dem-standard-anders-ist) · [7. Quarantäne](#7-quarantäne-und-fachliche-freigabe) · [9. Chargenrückruf](#9-chargenrückruf-behördliche-warnung) · [12. Ausnahmen](#12-ausnahmen-in-der-apotheke)

Dieses Handbuch zeigt, wie sich almacen-abierto an ein **Distributionszentrum für
Arzneimittel** anpasst. Es erklärt nur, was gegenüber dem Standardprodukt **anders
ist oder dazukommt**. Für die Anmeldung, die Seite Lagerhalle, Kommissionieren,
Packen, Beladen und das Korrigieren von Fehlern gilt das
[Standardhandbuch](estandar.md).

> [!NOTE]
> **Botica Alameda** ist eine erfundene Marke. Das Beispiellager heißt **FAR ·
> CEDIS farmacéutico (demo)** und nutzt das Thema **Botica** (Apothekengrün mit
> Terrakotta-Akzent und humanistischer Schrift). Du lädst es mit
> `pnpm seed:nicho farmacia`. Die Produkte sind echt, mit der Packungsgröße laut
> Quelle (siehe [Produkte im Beispiel](#3-produkte-im-beispiel)); die Barcodes sind interne Codes der
> Demo (sie beginnen mit 29) und nicht die EAN der Hersteller.

---

## Inhalt

1. [So sieht es aus](#1-so-sieht-es-aus)
2. [Was gegenüber dem Standard anders ist](#2-was-gegenüber-dem-standard-anders-ist)
3. [Produkte im Beispiel](#3-produkte-im-beispiel)
4. [Das Lager: Zonen und Warengruppen](#4-das-lager-zonen-und-warengruppen)
5. [Ein Tag im Distributionszentrum](#5-ein-tag-im-distributionszentrum)
6. [Arzneimittel und Kühlware annehmen](#6-arzneimittel-und-kühlware-annehmen)
7. [Quarantäne und fachliche Freigabe](#7-quarantäne-und-fachliche-freigabe)
8. [Kontrollpflichtige Arzneimittel im Sicherheitskäfig](#8-kontrollpflichtige-arzneimittel-im-sicherheitskäfig)
9. [Chargenrückruf (behördliche Warnung)](#9-chargenrückruf-behördliche-warnung)
10. [Kommissionieren mit FEFO und Mindestrestlaufzeit](#10-kommissionieren-mit-fefo-und-mindestrestlaufzeit)
11. [Kontrollpflichtige Arzneimittel zählen](#11-kontrollpflichtige-arzneimittel-zählen)
12. [Ausnahmen in der Apotheke](#12-ausnahmen-in-der-apotheke)
13. [So wurde es eingerichtet (zum Nachbauen)](#13-so-wurde-es-eingerichtet-zum-nachbauen)
14. [Eine KI bitten, es an deine Apotheke anzupassen](#14-eine-ki-bitten-es-an-deine-apotheke-anzupassen)

---

## 1. So sieht es aus

Dasselbe System mit anderer Marke und anderen Farben. Buttons und Schritte sind
die aus dem Standard.

| Anmeldung | Menü der Lagerhalle |
|---|---|
| ![Anmeldung mit der Marke Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/login.png?raw=true) | ![Menü der Lagerhalle mit dem Thema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-menu.png?raw=true) |

| Handy: Menü | Handy: Annehmen |
|---|---|
| ![Menü am Handy mit dem Thema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/menu-celular.png?raw=true) | ![Annehmen am Handy mit dem Thema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

Benutzer im Beispiel: `far_operador` (Lagerpersonal), `far_supervisor`
(Schichtleitung) und `far_calidad` (fachlich verantwortliche Person, in Mexiko
*responsable sanitario*; in der Demo hat sie die Rolle Schichtleitung).

---

## 2. Was gegenüber dem Standard anders ist

| Thema | Standard | In der Apotheke |
|---|---|---|
| Bei der Annahme | Angenommenes geht in die Einlagerung. | **Alles** kommt in **Quarantäne**, bis die fachlich verantwortliche Person es freigibt. |
| Restlaufzeit bei der Annahme | Kein Minimum. | Eine Charge mit **weniger als 180 Tagen** Restlaufzeit wird nicht angenommen. |
| Temperatur | Nur, wenn der Artikel sie verlangt. | Insulin (Kühlware) wird mit einer Temperatur von **2 bis 8 °C** angenommen; außerhalb des Bereichs wird es am Tor **abgewiesen**. |
| Wo es gelagert wird | Wo das System es vorschlägt. | Jede Warengruppe in ihrer Zone: allgemein (15 bis 25 °C), Kühlware, **Sicherheitskäfig**. Jede Zone hat ihre eigene Quarantäne. |
| Mischungen | Je nach Lagerplatz. | **Ein Produkt pro Fach** (damit niemand Packungsgrößen verwechselt); Chargen desselben Produkts dürfen gemischt werden. |
| Verbrauchsfolge beim Kommissionieren | Ab Werk FIFO. | **FEFO** (was zuerst abläuft, geht zuerst raus). |
| Mindestrestlaufzeit beim Kommissionieren | Kein Minimum. | Apotheken bekommen nichts mit **weniger als 90 Tagen** Restlaufzeit. |
| Chargenrückruf | Optional. | Alltag: Eine Charge ist in Minuten gesperrt und wird nicht mehr kommissioniert. |
| Wer freigibt | Schichtleitung. | Die **fachlich verantwortliche Person**, nie wer angenommen hat. |

---

## 3. Produkte im Beispiel

| SKU | Produkt | Packung | Worauf es im Lager ankommt |
|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra Paracetamol 500 mg | Packung mit 20 Tabletten | Charge und Verfallsdatum. |
| FAR-ASPIRINA-500-40 | Aspirina 500 mg | Packung mit 40 Tabletten | Charge und Verfallsdatum. |
| FAR-AMOXIL-500-12 | Amoxil Amoxicillin 500 mg | Packung mit 12 Kapseln | Antibiotikum (rezeptpflichtig). |
| FAR-OMEPRAZOL-20-14 | Avivia Omeprazol 20 mg | Packung mit 14 Kapseln | Charge und Verfallsdatum. |
| FAR-METFORMINA-850-30 | Alpharma Metformin 850 mg | Packung mit 30 Tabletten | Charge und Verfallsdatum. |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche) Clonazepam 2 mg | Packung mit 30 Tabletten | **Kontrollpflichtig**: nur im Sicherheitskäfig. |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly) Insulin 100 IE/ml | Durchstechflasche mit 10 ml (1.000 IE), Packung mit 1 | **Kühlware** 2 bis 8 °C, nicht einfrieren. |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen 100 IE/ml | Packung mit 5 Pens zu 3 ml | **Kühlware** 2 bis 8 °C. |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa) Maracuja | Flasche mit 625 ml | Im Beispiel gibt es für eine Charge eine behördliche Warnung. |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak Spritze 3 ml, Nadel 22G × 32 mm | Packung mit 5 | Steriles Medizinprodukt: Charge und Ablaufdatum der Sterilisation. |

Die Quellen zu jedem Produkt stehen in `docs/procesos/nichos.md`, Abschnitt 4.2.

---

## 4. Das Lager: Zonen und Warengruppen

```mermaid
flowchart LR
  REC["REC-01<br/>Tor"] --> CUA["CUA-01 / CUA-02<br/>Quarantäne Raumtemperatur"]
  REC --> RCUA["R-CUA<br/>Quarantäne gekühlt"]
  REC --> KCUA["K-CUA<br/>Quarantäne kontrollpflichtig"]
  CUA -->|freigegeben| GEN["GEN: A-.. und B-..<br/>allgemein 15 bis 25 °C"]
  RCUA -->|freigegeben| RED["RED: R-..<br/>Kühlware 2 bis 8 °C"]
  KCUA -->|freigegeben| CTRL["CTRL: K-..<br/>Sicherheitskäfig"]
  GEN --> PREP["PREP-01<br/>Bereitstellung"]
  RED --> PREP
  CTRL --> PREP
  PREP --> EMB["EMB-01<br/>Versand"]
```

| Zone | Lagerplätze | Regel |
|---|---|---|
| Tore (AND) | REC-01 | Wareneingang. |
| Quarantäne (CUA) | CUA-01, CUA-02 | Quarantäne für Ware bei Raumtemperatur. |
| Allgemeines Lager (GEN) | A-01-01-01 … B-0n-03-02 | 15 bis 25 °C, ein Produkt pro Fach. |
| Kühlware (RED) | R-01-01-01 … und R-CUA | Gekühlt; auch die Quarantäne ist gekühlt. |
| Sicherheitskäfig (CTRL) | K-01-01-01 … und K-CUA | Nur kontrollpflichtige Arzneimittel; auch die Quarantäne ist gesichert. |
| Bereitstellung und Versand (SAL) | PREP-01, EMB-01 | Warenausgang. |
| Retouren und Abgelehntes (DEV) | DEV-01 | Retouren von Apotheken. |

Die **Warengruppen** (Artikelklassen) haben eigene Regeln und erben die ihrer
übergeordneten Gruppe:

```mermaid
flowchart TD
  MED["FAR-MED · Arzneimittel"] --> RF["FAR-REDFRIA · Kühlware 2 bis 8 °C"]
  MED --> CT["FAR-CTRL · Kontrollpflichtig"]
  DISP["FAR-DISP · Medizinprodukte"]
```

![Lagerplätze im Distributionszentrum für Arzneimittel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

---

## 5. Ein Tag im Distributionszentrum

```mermaid
sequenceDiagram
  participant L as Hersteller
  participant O as Lagerpersonal (far_operador)
  participant C as Qualität (far_calidad)
  participant S as Schichtleitung (far_supervisor)
  L->>O: Kommt mit Lieferavis (Charge und Verfallsdatum je Position)
  O->>O: Annehmen: Insulin mit Temperatur
  O-->>L: Weist Insulin mit 11 °C und Amoxicillin mit 60 Tagen ab
  O->>O: Lagert in die passende Quarantäne ein (Raumtemperatur, gekühlt oder Käfig)
  C->>C: Prüft Zertifikate und gibt frei (Prüfen)
  O->>O: Lagert Freigegebenes in GEN, RED oder CTRL ein
  C->>C: Behördliche Warnung: sperrt die Charge Electrolit
  S->>S: Aufträge von Farmacia Centro und Norte, FEFO-Welle
  O->>O: Kommissioniert, packt je Apotheke und versendet
  S->>O: Permanente Inventur für Kontrollpflichtiges und Insulin
```

---

## 6. Arzneimittel und Kühlware annehmen

Grunddiagramm: [Annehmen im Standard](estandar.md#71-ware-annehmen). Das ist in der Apotheke anders:

```mermaid
flowchart TD
  A(["Position unter Annehmen"]) --> B["Charge und Verfallsdatum: Pflicht"]
  B --> C{"Ist es Insulin oder<br/>andere Kühlware?"}
  C -->|ja| D["Temperatur °C ist Pflicht"]
  C -->|nein| E
  D --> D1{"Zwischen 2 und 8 °C?"}
  D1 -->|nein| X1["Keine Annahme: Am Tor abweisen<br/>wegen Temperatur, 6.1"]
  D1 -->|ja| E{"Restlaufzeit 180 Tage oder mehr?"}
  E -->|nein| X2["Keine Annahme: Am Tor abweisen<br/>wegen kurzer Restlaufzeit, 6.2"]
  E -->|ja| F["Erledigt: kommt in Quarantäne<br/>mit Prüfung INS-…"]
  F --> G(["Einlageraufgabe in die passende<br/>Quarantäne: CUA, R-CUA oder K-CUA"])
```

Angenommen wird mit der Karte **Annehmen** aus dem [Standard](estandar.md#71-ware-annehmen), mit diesen
Unterschieden:

1. **Charge** und **MHD** (hier das Verfallsdatum) sind bei allen Produkten Pflicht.
   Fehlt etwas: *FAR-TEMPRA-500-20 wird mit Charge geführt: Gib die Charge ein.*
2. Bei **FAR-HUMULIN-N-10ML** und **FAR-HUMULIN-N-PEN** misst du die Temperatur der
   Kühlbox mit dem Einstechthermometer oder liest den Datenlogger im Lkw ab und
   trägst sie unter *Temperatur °C* ein. Lässt du sie weg: *Für FAR-HUMULIN-N-PEN
   muss die Temperatur erfasst werden (Bereich 2 bis 8 °C).*
3. Nach jeder Position erscheint **Erledigt.**: Sie liegt jetzt **in Quarantäne**, mit
   ihrer Prüfnummer (INS-…) und einer Einlageraufgabe in die passende Quarantäne.

| Computer | Handy |
|---|---|
| ![Annehmen im Distributionszentrum für Arzneimittel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-recibir.png?raw=true) | ![Annehmen am Handy, Thema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true) |

### 6.1 Insulin außerhalb des Bereichs

Ein echtes Beispiel aus dem Szenario: Eine zweite Lieferung Pens kommt mit **11 °C**
an (der Datenlogger im Lkw zeigte 3 Stunden außerhalb des Bereichs).

1. Du erfasst die Temperatur `11`.
2. In Rot erscheint: *FAR-HUMULIN-N-PEN kam mit 11 °C an, außerhalb des Bereichs 2 bis
   8 °C. Keine Annahme: Erfasse es als Abweisung am Tor (receipt.refuse).*
3. Tippe auf **Zurück** bis zum Menü und öffne **Am Tor abweisen**.
4. Artikel `FAR-HUMULIN-N-PEN`, Menge `5`, Grund **Temperatur**, Notiz „Kam mit 11 °C
   an; der Datenlogger im Lkw zeigte 3 Std. außerhalb des Bereichs“.
5. **Erledigt.** Die Abweisung steht unter **Wareneingang → Abweichungen und Klärungen** als *Am Tor
   abgewiesen*, für die Reklamation beim Hersteller.

> [!WARNING]
> Nicht „nachkühlen und dann annehmen“. Insulin, das stundenlang außerhalb von 2 bis
> 8 °C lag, kann an Wirkung verlieren, auch wenn es gut aussieht. Die Abweisung schützt
> die Patientinnen und Patienten.

### 6.2 Kurze Restlaufzeit

Ein Amoxicillin kommt mit **60 Tagen** Restlaufzeit an, für die Annahme sind mindestens
180 nötig:

- Es erscheint: *FAR-AMOXIL-500-12 Charge AMOX1C läuft in 60 Tagen ab, für die Annahme
  sind mindestens 180 nötig. Keine Annahme: Erfasse es als Abweisung am Tor (receipt.refuse).*
- Weise es mit dem Grund **Kurze Restlaufzeit** und der Notiz „Läuft in 60 Tagen ab“ ab.

Ist der Lkw fertig, folgt **Wareneingang abschließen** wie im Standard.

---

## 7. Quarantäne und fachliche Freigabe

Grunddiagramm: [Prüfung entscheiden im Standard](estandar.md#101-eine-prüfung-am-handscanner-entscheiden). Das ist anders:

```mermaid
flowchart LR
  A(["In Quarantäne"]) --> B["Fachlich verantwortliche Person<br/>prüft Zertifikat und Papiere"]
  B --> C{"Prüfentscheid"}
  C -->|Freigegeben| D(["Einlageraufgabe nach GEN, RED oder CTRL"])
  C -->|Abgelehnt oder Teilweise| E(["Beschädigt oder zurück an den Hersteller"])
  O["Lagerpersonal"] -.->|versucht zu entscheiden| X["Keine Berechtigung: Wer annimmt,<br/>gibt nicht frei"]
```

Alles Angenommene bleibt in Quarantäne. Das Lagerpersonal bringt es in die passende
Quarantäne (das System schlägt sie vor): Tempra nach `CUA-01`, Insulin nach `R-CUA`,
Rivotril nach `K-CUA`.

Danach prüft die fachlich verantwortliche Person das Analysenzertifikat und die Papiere
der Charge und gibt frei:

**Am Handscanner** (Karte **Prüfen**):

1. *Scanne die Prüfung (INS-…)*.
2. *Prüfentscheid*: **Freigegeben**, wenn alles stimmt.
3. *Grund / Notiz*: zum Beispiel „Analysenzertifikat geprüft“. Das Feld steckt hinter
   **Mehr Angaben**: Tippe darauf, bevor du den *Prüfentscheid* auswählst.
4. **Erledigt.** Es entsteht die Aufgabe, das Freigegebene in seine Zone einzulagern (GEN,
   RED oder CTRL).

**Am Computer**: **Wareneingang → Offene Qualitätsprüfungen → Freigeben** oder **Ablehnen** /
**Teilweise** wie im [Standard](estandar.md#10-qualität-und-prüfung).

![Wareneingang mit offenen Prüfungen im Distributionszentrum](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true)

> [!IMPORTANT]
> Die Rolle Lagerpersonal kann keine Prüfungen entscheiden: So gibt niemand frei, was er
> selbst angenommen hat. Leg am besten unter **Rollen und Berechtigungen** eine Rolle
> **Fachlich verantwortliche Person** an (kopiere Schichtleitung und lass nur ansehen,
> prüfen, sperren und freigeben übrig), damit die Qualität nicht mehr Rechte bekommt als nötig.

---

## 8. Kontrollpflichtige Arzneimittel im Sicherheitskäfig

```mermaid
flowchart LR
  A(["Kontrollpflichtiges umlagern, einlagern,<br/>annehmen oder nachfüllen"]) --> B{"Ist das Ziel ein<br/>gesicherter Lagerplatz?"}
  B -->|"ja: K-… oder K-CUA"| C(["Wird ausgeführt"])
  B -->|nein| D["Rote Meldung: nur auf<br/>gesicherten Lagerplätzen erlaubt"]
  D --> E(["Nichts wurde bewegt: zurück in den<br/>Käfig bringen und Bescheid geben"])
  C -.->|eigene Regel für doppelten Scan| F["Der Handscanner verlangt den zweiten Scan"]
```

FAR-RIVOTRIL-2-30 ist **kontrollpflichtig**: Es darf nur auf Lagerplätzen liegen, die als
gesichert markiert sind (der Käfig `K-…` und seine Quarantäne `K-CUA`). Das System achtet
darauf beim Annehmen, Einlagern, Umlagern, beim Nachschub und bei Paletten.

Beispiel aus dem Szenario: Jemand versucht, eine Packung mit **Umlagern** aus dem Käfig in
ein allgemeines Regal zu bringen:

- In Rot erscheint: *FAR-RIVOTRIL-2-30 ist ein kontrollpflichtiger Artikel: Er darf nur auf
  gesicherten Lagerplätzen liegen, und A-01-01-01 ist keiner.*
- Bewegt wurde nichts. Leg die Packung in den Käfig zurück und sag der Schichtleitung Bescheid.

> [!TIP]
> Möchte dein Lager beim Kommissionieren von Kontrollpflichtigem einen **zweiten Scan**,
> richtest du das als eigene Regel ein (Vorlage **Kontrollpflichtiges mit doppeltem Scan beim
> Kommissionieren**); der Handscanner fragt dann auf dem Bildschirm nach der zusätzlichen Angabe.
> Siehe [Handbuch für eigene Regeln](../../../manual-reglas-propias.md), Beispiel Apotheke.

---

## 9. Chargenrückruf (behördliche Warnung)

```mermaid
flowchart TD
  A(["Behördliche Warnung"]) --> B["Qualität: Sperren → Charge → Sperren"]
  B --> C["Die Charge wird keinem Auftrag zugeteilt;<br/>die andere Charge wird kommissioniert"]
  C --> D{"Was ergab die Warnung?"}
  D -->|hat sich erledigt| E{"Gibt eine andere Person frei?"}
  E -->|ja| F(["Freigegeben mit Grund"])
  E -->|nein| X["Nicht erlaubt"]
  D -->|wird vernichtet| G(["Vernichtung mit Nachweis<br/>und Freigabe"])
```

Das Szenario beruht auf einem echten Fall: Die Warnung 368-2024 der Behörde Invima
(Kolumbien) meldete den Diebstahl von 12.000 Flaschen der Charge **M24J477** von Electrolit
Maracuja 625 ml; Händler sollen sie nicht weiter vertreiben. Im Beispiel heißt die gesperrte
Charge `M24J4771` (am Ende steht die Nummer des Tages).

1. Die Qualität öffnet **Inventur und Kontrolle → Sperren**.
2. Art **Charge**, SKU `FAR-ELECTROLIT-MAR-625`, Charge `M24J4771`.
3. Grund: „Behördliche Warnung: Charge als gestohlen gemeldet“.
4. **Sperren**.

Ab diesem Moment wird die Charge **keinem** Auftrag mehr zugeteilt: Das System nimmt die
andere Charge Electrolit, auch wenn sie später abläuft. Die gesperrte Charge bleibt auf ihrem
Lagerplatz und ist unter **Bestand** als gesperrt zu sehen.

![Sperren im Distributionszentrum für Arzneimittel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/control.png?raw=true)

Zum Aufheben (zum Beispiel, wenn sich die Warnung erledigt hat) wählst du **Freigeben** und gibst
den Grund an; das muss eine andere Person tun als die, die gesperrt hat. Soll die Charge vernichtet
werden, geht das über **Retouren → Vernichtungen**, mit Nachweis und Freigabe.

---

## 10. Kommissionieren mit FEFO und Mindestrestlaufzeit

Grunddiagramm: [Kommissionieren im Standard](estandar.md#75-kommissionieren). Anders ist, welche Charge in der Aufgabe steht:

```mermaid
flowchart LR
  A(["Auftrag zuteilen"]) --> B["Chargen ohne Sperre"]
  B --> C{"Noch 90 Tage oder mehr?"}
  C -->|nein| D["Wird Apotheken nicht zugeteilt"]
  C -->|ja| E["Die mit dem frühesten Ablauf: FEFO"]
  E --> F(["Aufgabe mit dieser Charge"])
  F -.->|du scannst eine andere Charge| G["Nur erlaubt, wenn sie die<br/>Verbrauchsfolge einhält"]
```

Kommissioniert wird wie im [Standard](estandar.md#75-kommissionieren). Anders ist, welche Charge du bekommst:

- Die Aufgabe nennt immer die **Charge, die zuerst abläuft** (FEFO). Scanne sie: Eine andere
  akzeptiert das System nur, wenn sie die Verbrauchsfolge einhält.
- Eine Charge mit weniger als **90 Tagen** Restlaufzeit wird Apotheken nicht zugeteilt.
- Eine **gesperrte** Charge taucht nie in einer Aufgabe auf.

Die Aufträge im Beispiel (Farmacia Centro und Farmacia Norte) enthalten Electrolit, Insulin, Rivotril
und Tempra in derselben Welle. Gepackt wird in einen Behälter pro Apotheke, dann wird versendet.

| Computer | Handy |
|---|---|
| ![Kommissionieren im Distributionszentrum für Arzneimittel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-surtir.png?raw=true) | ![Kommissionieren am Handy, Thema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true) |

> [!NOTE]
> Insulin wird aus der Kühlzone kommissioniert und in einer eigenen Kühlbox verpackt: Beim
> Vorschlagen von Kartons mischt das System Gekühltes nicht mit Ware bei Raumtemperatur.

---

## 11. Kontrollpflichtige Arzneimittel zählen

Grunddiagramm: [Zählen im Standard](estandar.md#77-zählen). Das ist bei einer Differenz anders:

```mermaid
flowchart LR
  A(["Differenz bei Kontrollpflichtigem"]) --> B["Ablehnen und Nachzählung anfordern"]
  B --> C["Bewegungen der Charge prüfen"]
  C --> D{"Was war es?"}
  D -->|Eingabefehler| E(["movement.correct"])
  D -->|echter Verlust| F(["Bestandskorrektur mit Protokoll<br/>und Freigabe"])
```

Kontrollpflichtige Arzneimittel und Insulin werden häufig gezählt (permanente Inventur), und zwar
mit der Karte **Zählen** aus dem [Standard](estandar.md#77-zählen).

| Computer | Handy |
|---|---|
| ![Zählen im Distributionszentrum für Arzneimittel](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/rf-contar.png?raw=true) | ![Zählen am Handy, Thema Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-contar.png?raw=true) |

> [!WARNING]
> Eine Differenz bei Kontrollpflichtigem wird **nicht ohne Nachforschung gebucht**. Wähle unter
> **Differenzen zur Freigabe** die Option **Ablehnen** und fordere eine Nachzählung an; prüfe die
> Bewegungen der Charge (**Eigene Berichte → Bestandsbewegungen**), und war es ein Eingabefehler,
> korrigiere ihn mit `movement.correct` ([Standard, Abschnitt 13](estandar.md#13-einen-fehler-korrigieren-ohne-dass-er-als-fehlmenge-endet)). Nur ein echter Verlust wird
> als Bestandskorrektur gebucht, mit Protokoll.

---

## 12. Ausnahmen in der Apotheke

| Das ist passiert | Meldung | Was du tust |
|---|---|---|
| Insulin außerhalb von 2 bis 8 °C | *… kam mit 11 °C an, außerhalb des Bereichs 2 bis 8 °C. Keine Annahme …* | Am Tor abweisen, Grund **Temperatur**. |
| Charge mit kurzer Restlaufzeit | *… läuft in 60 Tagen ab, für die Annahme sind mindestens 180 nötig …* | Am Tor abweisen, Grund **Kurze Restlaufzeit**. |
| Abgelaufene Charge | *Die Charge … ist abgelaufen … Keine Annahme* | Am Tor abweisen, Grund **Abgelaufen**. |
| Kontrollpflichtiges außerhalb des Käfigs | *… ist ein kontrollpflichtiger Artikel: Er darf nur auf gesicherten Lagerplätzen liegen …* | Nach `K-…` zurückbringen und Bescheid geben. |
| Insulin in ein Regal bei Raumtemperatur | *… ist Kühlware und der Lagerplatz … hat Raumtemperatur.* | Auf `R-…` einlagern. |
| Zwei Packungsgrößen im selben Fach | *Auf dem Lagerplatz … dürfen keine Artikel gemischt werden (dort liegt schon …).* | Ein anderes Fach nehmen. |
| Behördliche Warnung zu einer Charge | — | Qualität: **Sperren → Charge → Sperren**. |
| Andere Charge als im Lieferavis | Abweichung *Andere Charge als angekündigt* | Wird angenommen; die Schichtleitung klärt es mit dem Hersteller. |
| Differenz bei der Zählung von Kontrollpflichtigem | Nachzählung | Vor dem Übernehmen nachforschen. |
| Retoure einer Apotheke | — | Retoure annehmen; prüfen; Zweifelhaftes in **Quarantäne** oder mit Nachweis vernichten. |

---

## 13. So wurde es eingerichtet (zum Nachbauen)

All das geht mit Einstellungen und Warengruppen, ohne Programmieren. Die Administration richtet es
unter **Einstellungen** (auf Ebene Lager oder Warengruppe) und **Lagerplätze** ein:

| Regel | Einstellung | Ebene | Wert |
|---|---|---|---|
| Verbrauchsfolge | `outbound.allocation_strategy` | Lager FAR | `FEFO` |
| Mindestrestlaufzeit beim Kommissionieren | `outbound.min_remaining_shelf_life_days` | Lager FAR | `90` |
| Alles in Quarantäne | `inbound.receive_to_quarantine` | Lager FAR | `true` |
| Mindestrestlaufzeit bei der Annahme | `inbound.min_shelf_life_days` | Lager FAR | `180` |
| Einlagerzonen | `inbound.putaway_zone_codes` | Lager / Warengruppe | `GEN, CUA` / Kühlware `RED` / Kontrollpflichtiges `CTRL` |
| Temperaturbereich | `inbound.temperature_range_c` | Warengruppe FAR-REDFRIA | 2 bis 8 |
| Was außerhalb des Bereichs passiert | `inbound.temperature_out_of_range_action` | Warengruppe FAR-REDFRIA | `reject` |
| Thema | `ui.theme` | Lager FAR | Botica, „Botica Alameda“ |

Die Lagerplätze wurden bereichsweise mit „ein Artikel pro Fach“ erzeugt, die im Käfig als
**gesichert** markiert. Willst du eigene Regeln ergänzen (zum Beispiel „Kontrollpflichtiges geht nur an
Kunden mit gültiger Lizenz“), lies das [Handbuch für eigene Regeln](../../../manual-reglas-propias.md).

---

## 14. Eine KI bitten, es an deine Apotheke anzupassen

```text
Hier sind das Standardhandbuch von almacen-abierto und das für Apotheken. Passe es
an mein Lager an: Krankenhausapotheke mit 1 Tor, Kühlraum mit 2 bis 8 °C,
Impfstoffkühlschrank, abschließbarem Schrank für kontrollpflichtige Arzneimittel
und einem Bereich für Onkologika. Nutze die Namen der Buttons aus dem Handbuch und
erfinde keine Seiten. Meine Beispielprodukte: Paracetamol 1 g i. v. Flasche 100 ml,
Heparin 5.000 IE Durchstechflasche, Morphin 10 mg Ampulle (kontrollpflichtig). Liste
am Ende auf, welche Einstellungen ich ändern müsste (Mindestrestlaufzeit, Zonen,
Temperatur) und welche eigenen Regeln du empfiehlst, Schritt für Schritt erklärt für
jemanden, der nicht programmiert.
```

Für alles Übrige (Anmeldung, zweiter Faktor, ohne Netz, Korrekturen, Glossar) gilt das
[Standardhandbuch](estandar.md).
