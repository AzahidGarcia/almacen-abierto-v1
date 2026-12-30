<!-- fuente: README.md b19fe9443688 -->
# almacen-abierto

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

> Diese README, die Handbücher und die App gibt es auf Deutsch. Die Screenshots
> sind vorerst noch auf Spanisch. Klingt hier etwas schief? Dann eröffne bitte ein
> Issue mit deinem Korrekturvorschlag.

![Ein Lager mit Gabelstapler und Regalen, daneben die Bestandsansicht mit dem Assistenten, der eine Bewegung vorschlägt und sie ohne Speichern durchspielt](docs/portada.png)

**Almacén Abierto (spanisch für „offenes Lager“) ist ein freies WMS, mit dem du
Ware auf jedem Gerät annimmst, einlagerst, zählst, kommissionierst und
versendest**, lückenlos rückverfolgbar und ohne dass jemand dein Lager löschen
kann. Es passt für ein Distributionszentrum genauso wie für einen
Logistikdienstleister (3PL) mit mehreren Kunden, ein Einkaufszentrum mit
gemeinsamer Rampe oder einen Nachbarschaftsladen mit einem einzigen Handy. Per
Konfiguration stellst du es auf Apotheke, Kühlkette, Mode, Autoteile und andere
Branchen ein.

## Auf einen Blick

- **Benutzen:** [Benutzerhandbuch](docs/de/manuales/usuario/estandar.md) (Lagerhalle und Schichtleitung) und [Administrationshandbuch](docs/de/manuales/administracion/estandar.md) (Lager, Regeln, Benutzer). [Mit Docker Compose installieren](#installieren-ohne-programmieren-docker-compose).
- **Selbst programmieren oder eine KI ändern lassen:** [AGENTS.md](AGENTS.md) (Regeln, Befehle, welche Datei wofür) und [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md) (was wo liegt). Jedes Paket in `apps/` hat ein README, das auf eine Bildschirmseite passt.
- **Die gesamte Dokumentation:** [docs/README.md](docs/de/README.md) für Menschen und [llms.txt](llms.txt) für KI-Assistenten.
- **So funktioniert es:** Jede Änderung ist ein Befehl mit Berechtigungen, Audit-Log und eigener Transaktion. Bestand wird nur bewegt, nichts wird gelöscht ([in einer Minute](#in-einer-minute-erklärt)).

| Desktop: Bestand | Handy: kommissionieren mit dem RF-Terminal |
|---|---|
| ![Bestandsansicht am Desktop](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true" width="260" alt="Kommissionieren am Handy"> |

[![CI](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)
[![Lizenz Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue)](LICENSE)

> [!IMPORTANT]
> **Freie Software zur freien Nutzung, ohne Gewährleistung.** almacen-abierto
> steht unter der Lizenz [Apache-2.0](LICENSE): Du darfst es benutzen, kopieren,
> ändern und verkaufen, für dein eigenes Lager oder für deine Kunden, ohne etwas
> zu bezahlen. Du bekommst es **„wie besehen“**, ohne jede Gewährleistung
> (Abschnitt 7 der Lizenz). **Bevor du es produktiv einsetzt, teste es in einer
> Testumgebung mit deinen eigenen Daten** (echte Artikel, Lagerplätze, Aufträge
> und Geräte) und mit den Leuten, die damit arbeiten werden. Kein Ergebnis auf
> dieser Seite ersetzt diesen Test.

<a id="pruebas-realizadas"></a>
**Durchgeführte Tests, offen einsehbar:**

| Was | Wo du es findest |
|---|---|
| Bei jeder Änderung laufen: Typprüfung, Linting, Servertests gegen ein echtes Postgres, Build, Oberflächentests in Chromium, Firefox und WebKit (Handy, Tablet und Desktop), Prüfung der Abhängigkeiten, Suche nach Secrets, Sicherheitsanalyse und Wiederherstellung von Backups | [CI-Läufe in GitHub Actions](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml) (das Badge oben zeigt, ob `main` grün ist) · [was jeder Job macht](docs/de/manuales/tecnico/estandar.md#15-ci) |
| Jeder Punkt des Plans mit seinem Stand (erfüllt, teilweise, fehlt oder simuliert) und dem Test, der ihn belegt | [docs/cumplimiento.md](docs/de/cumplimiento.md) |
| Gemessene Leistung: Tempo jedes Befehls am Handscanner und Größenordnungen für Laden, Einkaufszentrum und Distributionszentrum | [Technisches Handbuch, Leistung](docs/de/manuales/tecnico/estandar.md#151-leistung-geschwindigkeit-des-rf-handscanners) · [Größenordnungen](docs/de/procesos/escalas.md) · [gemessen auf dem Entwicklungsrechner](docs/de/cumplimiento.md#9-auf-diesem-rechner-gemessene-leistung) |
| Was **nur mit Simulatoren** getestet wurde (Handscanner, Kamera, Drucker, Waagen, RFID, Förderbänder, Roboter, KI) und noch mit echten Geräten geprüft werden muss | [Simuliert und echt](#was-simuliert-ist-und-was-echte-hardware-braucht) · [externe Geräte](docs/de/manuales/equipos/README.md#13-was-getestet-und-was-simuliert-ist) · [Erfüllungsstand, Abschnitt 7](docs/de/cumplimiento.md#7-was-simuliert-ist-und-was-echte-hardware-oder-echte-personen-braucht) |

> Die Screenshots sind echt und zeigen erfundene Daten. Die Produkte in den
> Branchenszenarien gibt es wirklich (öffentlich bekannte Marke und
> Packungsgröße, mit Quelle), ihre Barcodes sind fiktiv. Die Screenshots liegen
> im Branch `capturas` und werden auf GitHub angezeigt; für offline gibt es
> `pnpm capturas:bajar` ([wo sie liegen](docs/de/README.md#wo-die-screenshots-liegen)).

**Inhalt:** [Das Neueste](#neu-assistent-und-designer) · [Durchgeführte Tests](#pruebas-realizadas) · [Für wen](#für-wen-es-gedacht-ist) · [Funktionen](#was-alles-dabei-ist) ·
[Galerie](#galerie) · [Branchen](#ein-system-viele-branchen) ·
[Erscheinungsbild](#dein-eigenes-erscheinungsbild) · [So funktioniert es](#in-einer-minute-erklärt) ·
[Handbücher](#handbücher) · [Installieren ohne Programmieren](#installieren-ohne-programmieren-docker-compose) ·
[Für die Entwicklung](#für-die-entwicklung) · [Hosting und Kosten](#wo-du-es-hosten-kannst-und-was-es-kostet) ·
[Voraussetzungen und Geräte](#voraussetzungen-und-geräte) · [Simuliert und echt](#was-simuliert-ist-und-was-echte-hardware-braucht) ·
[Sicherheit](#sicherheit) · [Mit KI-Hilfe](#mit-hilfe-einer-ki-anpassen) · [Lizenz](#lizenz)

---

## Neu: Assistent und Designer

**Assistent (Chatbot).** Ein Chatfenster auf jeder Seite, das mit deinen Daten
antwortet, dich anhand der Handbücher anleitet, einen Fehler über seinen Code
zurückverfolgt und Aktionen vorschlägt, mit Vorschau und Probelauf ohne
Speichern. Nichts wird ausgeführt, bevor du den Button drückst; in der
Produktivumgebung tippst du zusätzlich CONFIRMAR ein (spanisch für
„bestätigen“). Er spielt auch Szenarien aus einer Beschreibung oder einer Matrix
durch, allerdings nur in Test- oder Entwicklungsumgebungen. Er läuft mit einem
Cloud-Anbieter, mit einem eigenen Modell in deinem Netz oder simuliert.
[Chatbot-Handbuch mit Screenshots](docs/de/manuales/chatbot.md#anleitung-mit-screenshots-jede-funktion-schritt-für-schritt).

**Designer für Abläufe und Prozesse.** Jeden Ablauf am Handscanner und jeden
Prozess im System (Wareneingang, Einlagerung, Kommissionierung, Retouren …)
siehst du als Diagramm, das du ohne Programmieren änderst: Schritte hinzufügen,
verschieben oder entfernen. Eine Prüfung zeigt Konflikte, bevor du speicherst.
Dazu kommen Entwürfe, Veröffentlichen und die Rückkehr zu jeder früheren
Version. [Designer-Handbuch mit Screenshots](docs/de/manuales/disenador.md).

| Assistent: Vorschlag mit Vorschau und Probelauf | Assistent: Szenarien aus einer Matrix, in der Testumgebung |
|---|---|
| ![Vorschlag des Assistenten mit Vorschau](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-propuesta.png?raw=true) | ![Szenarien aus einer Matrix mit Bericht](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-escenarios-matriz.png?raw=true) |
| **Designer: Die Prüfung zeigt einen Konflikt am Handscanner** | **Designer: Prozess Wareneingang (*Recepción*)** |
| ![Prüfung, die einen Konflikt im Ablauf Umlagern anzeigt](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true) | ![Diagramm des Prozesses Wareneingang](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true) |

---

## Für wen es gedacht ist

| Du betreibst … | Dafür kannst du es nutzen | Getestet mit |
|---|---|---|
| ein Distributionszentrum oder Lager | Wareneingang mit Lieferavis (ASN), gesteuerte Einlagerung, Wellen, Kommissionierung per Scan, Verpackung, Lkw-Beladung, Hof und Tore, permanente Inventur, Personalleistung | Szenario mit 50.000 Artikeln, 20.000 Lagerplätzen und 50 Personen gleichzeitig (`pnpm bench -- --escenario almacen`) |
| 3PL-Logistik für mehrere Kunden | Bestand je Mandant, in der Datenbank voneinander getrennt, Abrechnung nach Tätigkeit und Lagerung, EDI mit Partnern | Demo für E-Commerce-Fulfillment mit zwei Marken |
| ein Einkaufszentrum | Gemeinsame Rampe und gemeinsamer Hof; jeder Mieter sieht nur seine eigenen Daten | 50 Mieter, 20 Personen gleichzeitig, keine einzige Zeile eines anderen Mieters (`--escenario plaza`) |
| einen Kiosk oder kleinen Supermarkt | Lieferungen an der Hintertür annehmen, MHD überwachen, zählen und Nachschub holen, alles am Handy | 4.000 Artikel, zwei Personen, jede Seite in unter 300 ms (`--escenario tienda`) |
| eine Branche mit eigenen Regeln | Apotheke (Quarantäne, Kühlware, kontrollpflichtige Arzneimittel), Kühlkette (Temperatur, FEFO je Warengruppe), Mode (Größen, Einzelstücke, Retouren), Autoteile (Gefahrgut, Altteile) | Ein Betriebstag je Branche samt Ausnahmen (`pnpm seed:nicho`) |
| Softwareentwicklung oder Integration | Eine getestete Basis: 270 Befehle und 130 Abfragen mit OpenAPI-Schnittstelle, dazu Schichten für Anpassungen, die den Kern heil lassen | Tests gegen ein echtes Postgres und in 5 Browserprofilen (Chromium, Firefox und WebKit) |

Details zu jeder Größenordnung stehen in [docs/procesos/escalas.md](docs/de/procesos/escalas.md),
Details zu jeder Branche (19 Lagertypen mit Vorschriften und Quellen) in
[docs/procesos/nichos.md](docs/de/procesos/nichos.md).

---

## Was alles dabei ist

Die Prozesse eines Lagers, vom Eingangstor bis zum Ausgangstor, und alles, was
sie trägt:

```mermaid
flowchart LR
  subgraph Entradas["Wareneingang"]
    A1[Zeitfenster für Tor und Hof] --> A2["Annahme mit Lieferavis oder blind<br/>Charge, MHD, Seriennummer, Temperatur"]
    A2 --> A3[Qualität und Quarantäne]
    A3 --> A4["Gesteuerte Einlagerung<br/>nach Regeln und Warengruppen"]
  end
  subgraph Almacenaje["Lagerung"]
    B1["Bestand nach Lagerplatz, LPN,<br/>Charge und Status"]
    B2[Permanente Inventur und Stichtagsinventur]
    B3["Nachschub nach Min/Max und dringend"]
    B4[Sperren, Umlagerungen, Sets und VAS]
  end
  subgraph Salidas["Warenausgang"]
    C1["Auftrag und Zuteilung<br/>FIFO, FEFO, LIFO"] --> C2["Wellen und Kommissionierung<br/>per Scan"]
    C2 --> C3["Verpackung, Kartonauswahl<br/>und ZPL/SSCC-Etiketten"]
    C3 --> C4["Lkw-Beladung,<br/>Plombe und Versand"]
  end
  A4 --> B1
  B1 --> C1
  C4 --> D1[Retouren mit RMA]
  D1 --> B1
```

| Prozess | Was dabei ist | Welche Ausnahmen es löst |
|---|---|---|
| **Hof und Tore** | Zeitfenster ohne Überschneidung, Pforte, Stellplätze, Fahrten des Rangierfahrers, Standzeiten | Fahrzeug ohne Zeitfenster, belegtes Tor, zurückgehaltener Anhänger |
| **Wareneingang** | Lieferavis oder Bestellung, Annahme pro Position oder pro Palette (LPN), Quarantäne und Prüfung, gesteuerte Einlagerung, Cross-Docking | Fehl- und Übermengen mit Toleranz, unbekannter Artikel, Beschädigung, kurze Restlaufzeit, falsche Temperatur, Abweisung am Tor |
| **Lagerplätze und Artikel** | Zonen, Gänge, Regale, Ebenen und Fächer; Maße und Kapazität nach Stückzahl, Volumen und Gewicht; Mengeneinheiten (Stück, Karton, Palette); Warengruppen und Artikelgruppen | Gemischte Artikel oder Chargen, Gefahrgut, kontrollpflichtige Ware, Temperatur, Zerbrechliches, Schweres nach unten |
| **Ladungsträger** | Verschachtelte LPN (Palette > Karton > Einzelteil), Katalog für Kartons und Paletten mit echten Maßen, Palettenaufbau nach TI×HI (Kartons pro Lage × Lagen), SSCC-Etiketten (NVE) | Palette zu hoch oder zu schwer, Karton zu schwer, unzulässige Mischungen |
| **Bestand** | Unveränderliches Bewegungsjournal, Status (verfügbar, Quarantäne, beschädigt, gesperrt), Sperren von Chargen, Umlagerungen | Tippfehler wird als menschlicher Fehler korrigiert, nicht als Fehlmenge |
| **Inventur und Nachschub** | Permanente Inventur als Blindzählung mit Nachzählung durch eine zweite Person, ABC, Stichtagsinventur mit Bestandssperre, Min/Max | Differenzen mit Freigabe nach Menge oder Wert |
| **Warenausgang** | Zuteilung nach Verbrauchsfolge und Mindestrestlaufzeit je Kunde, Wellen, Kommissionierung auf den Wagen, in Staffeln oder gesammelt (Batch), Verpackung Stück für Stück | Leerer Lagerplatz, Fehlmenge mit Entscheidung des Kunden, zu viel entnommen, Ersatzartikel, Beschädigung, Rückgängig machen |
| **Beladung und Versand** | Beladung nach Stopps, Plombe, Versanddokument, EDI 856 | Fehlender Karton, Kapazität des Fahrzeugs |
| **Retouren und VAS** | RMA mit Frist, Prüfung und Entscheidung über die Verwendung, Rücksendung an Lieferanten, Sets, Etikettierung und Mehrwertdienste mit Packsperre | Frist überschritten mit Freigabe, Vernichtung mit Nachweis |
| **3PL** | Mehrere Mandanten pro Lager, Abrechnung nach Tätigkeit und Lagerung | Tarife mit Gültigkeitsdatum, ohne bereits Abgerechnetes zu ändern |
| **Personalleistung** | Zeitvorgaben je Aufgabe, Leistung je Person und Schicht, indirekte Zeiten | Aufgaben ohne Vorgabe oder ohne Zeit |
| **Eigene Regeln** | Regeln als JSON oder Code an 9 Stellen im Prozess, mit Test, Simulation, Versionen und Freigabe | Eine fehlerhafte Regel lässt die Arbeit in der Halle nie halb fertig stehen |
| **Administration** | Rollen und Berechtigungen, eigene Felder, selbst gebaute Berichte mit Excel-Export, mehrstufige Einstellungen | Das letzte Administrationskonto ist geschützt |
| **Integrationen und Migration** | Eingangskorb mit Signaturprüfung, versionierte Mappings, EDI X12, SFTP, Webhooks; Excel-/CSV-Vorlagen mit Probelauf und umkehrbaren Importen | Doppelte Nachricht, fehlendes Mapping, fehlerhafte Zeilen |
| **Kennzahlen und optionale KI** | Pünktlichkeit, Erfüllungsgrad, Genauigkeit, Produktivität, Prognose, Auffälligkeiten; Assistent standardmäßig aus | — |

Zu jedem Prozess gibt es eine Recherche mit Ausnahmen, Quellen und einer
Übersicht der Lücken in
[docs/procesos](docs/de/README.md#lagerprozesse-recherche-und-stand).

---

## Galerie

**Schichtleitung und Büro (Desktop)**

| Wareneingang (*Recepción*) | Wellen (*Olas*) | Beladungen (*Cargas*) |
|---|---|---|
| ![Wareneingang](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true) | ![Wellen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true) | ![Beladungen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) |
| **Eigene Regeln (*Reglas propias*)** | **Kennzahlen (*Indicadores*)** | **Freigaben (*Aprobaciones*)** |
| ![Eigene Regeln](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true) | ![Kennzahlen](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Freigaben](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) |

**Lagerhalle (Handy oder RF-Terminal)**

| RF-Menü | Annehmen (*Recibir*) | Zählen (*Contar*) | Umlagern (*Mover*), Schritt für Schritt | Menü am Handy |
|---|---|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="150" alt="RF-Menü"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true" width="150" alt="Annehmen"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true" width="150" alt="Zählen"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="150" alt="Umlagern"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true" width="150" alt="Menü am Handy"> |

Alle Seiten sind im [Benutzerhandbuch](docs/de/manuales/usuario/estandar.md)
Schritt für Schritt erklärt.

---

## Ein System, viele Branchen

Der Code bleibt derselbe, du passt ihn per Konfiguration an: Zonen,
Einstellungen je Artikelklasse, eigene Regeln und ein optisches Thema. Für jede
Branche gibt es ein Szenario, das du mit `pnpm seed:nicho <nombre>` anlegst. Es
spielt einen Betriebstag mit den typischen Ausnahmen durch. Die Marken sind
erfunden.

| Branche | Thema und Marke | Desktop | Handy | Was es zeigt |
|---|---|---|---|---|
| Apotheke | botica · Botica Alameda | ![Apotheke](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="140" alt="Apotheke am Handy"> | Quarantäne mit Freigabe durch die fachlich verantwortliche Person (in Mexiko *responsable sanitario*), Kühlware bei 2 bis 8 °C, Sicherheitskäfig für kontrollpflichtige Arzneimittel, Chargenrückruf |
| Kühlkette | glaciar · Cumbre Fría | ![Kühlkette](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="140" alt="Kühlkette am Handy"> | Temperatur je Position, zu warme Tiefkühlware wird gesperrt, FEFO mit Mindestrestlaufzeit je Warengruppe, Schwund |
| Mode und E-Commerce | pasarela · Paso Firme | ![Mode](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="140" alt="Mode am Handy"> | Größenmatrix, Aufträge mit nur einem Teil, Verpackung Stück für Stück, Retouren |
| Autoteile | taller · El Pistón | ![Autoteile](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true" width="140" alt="Autoteile am Handy"> | Batterien in der Zone für ätzende Stoffe, Reifenregal, Fehlmenge mit Teillieferung, Altteile |

---

## Dein eigenes Erscheinungsbild

Wähle ein Thema und passe es unter **Anpassen** (*Personalizar*) an deine Marke
an, ganz ohne Programmieren: sechs Farben, Schrift, Ecken und Dichte, pro
Organisation oder pro Lager. Der Editor zeigt das Ergebnis vor dem Speichern und
lehnt Kombinationen ab, die man nicht lesen kann (Kontrast unter 4,5:1).

![Editor für das Erscheinungsbild](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| Wer | Was sich ändern lässt | Wo |
|---|---|---|
| Ohne Programmieren | Thema (grafito, bosque, océano, arena, noche und die Branchenthemen botica, glaciar, pasarela, taller, obra, mercado), Farben, Schrift, Ecken, Dichte; Texte und Reihenfolge der Schritte auf den RF-Seiten | Anpassen ([Administrationshandbuch](docs/de/manuales/administracion/estandar.md)) |
| Mit Programmieren | Neue Themen | `apps/web/src/lib/themes.ts` und `themeSchema` in `apps/server/src/modules/ui.ts` ([technisches Handbuch, 13.5](docs/de/manuales/tecnico/estandar.md#135-themen)) |

---

## In einer Minute erklärt

```mermaid
flowchart TB
  subgraph Entradas["Wer schreibt"]
    P[Oberfläche und RF-Terminal]
    API[REST-API / OpenAPI]
    INT[Integrationen: JSON, EDI X12, CSV, XLSX]
    MIG[Migration per Datei]
    IA[KI: schlägt nur vor]
  end
  BUS["Befehlsbus<br/>Validierung, Berechtigung und Geltungsbereich, Idempotenz,<br/>Freigabe durch eine zweite Person, eine Transaktion"]
  subgraph Capas["Schichten des Befehls"]
    CORE[core: was das System mitbringt]
    PLUG[plugin: optionale Module]
    LOC[local: deine Anpassungen]
  end
  REGLAS["Eigene Regeln als JSON oder Code<br/>und mehrstufige Einstellungen"]
  INV["applyMovement<br/>unveränderliche Bewegung + Saldo"]
  DB[("Postgres: RLS nach Organisation und Mandant,<br/>kein DELETE, versiegeltes Audit-Log")]
  OUT[(Outbox für Ereignisse)]
  W[Worker]
  EXT["ERP, Onlineshop,<br/>EDI-Partner, Paketdienste"]
  P --> BUS
  API --> BUS
  INT --> BUS
  MIG --> BUS
  IA -->|ein Mensch bestätigt| BUS
  BUS --> CORE --> PLUG --> LOC
  LOC --> REGLAS --> INV --> DB
  BUS --> OUT
  W --> OUT
  W -->|signierte Webhooks, EDI 945, 856, 944, 846| EXT
```

1. **Jeder Schreibvorgang ist ein Befehl** mit einem Namen
   (`receipt.receive_line`). Oberfläche, API, Migration, Integrationen und KI
   benutzen denselben.
2. **Ein Befehl ist eine Transaktion:** Die Änderung, ihre Bewegungen, ihr
   Audit-Eintrag und ihre Ereignisse werden zusammen gespeichert oder gar nicht.
   Wiederholst du ihn mit demselben Schlüssel, entsteht nichts doppelt. Deshalb
   kannst du ohne Empfang arbeiten und Integrationen erneut senden.
3. **Der Bestand ist ein Journal:** Der Saldo wird nie direkt bearbeitet, er
   ändert sich nur durch Bewegungen, die niemand löschen kann. Einen Fehler
   korrigierst du mit einer weiteren Bewegung.
4. **Anpassungen machen keine Abläufe kaputt:** Die Schichten `plugin` und
   `local` und die eigenen Regeln fügen Prüfungen hinzu, aber keine davon
   schaltet Berechtigungen, Freigaben, das Audit-Log oder die Regeln der
   Datenbank ab.

Mehr dazu im [technischen Handbuch](docs/de/manuales/tecnico/estandar.md#1-architektur-auf-einer-seite).

---

## Sprachen

Die App gibt es in sechs Sprachen mit neun Varianten: Spanisch aus Mexiko (`es-MX`)
und aus Lateinamerika (`es-419`), Englisch (`en`, `en-GB`), vereinfachtes Chinesisch
(`zh-CN`), Japanisch (`ja`), Portugiesisch (`pt-BR`, `pt-PT`) und Deutsch (`de`). Die
Sprache wird auf drei Ebenen festgelegt, und die genaueste gewinnt:

1. **Jede Person** wählt ihre eigene bei der Anmeldung, im Menü, unter Mein Profil
   oder mit F7 am Handscanner; sie wird in ihrem Konto gespeichert und begleitet sie
   auf jedes Gerät.
2. **Die Administration** legt die Sprache der Plattform unter Einstellungen →
   Sprache fest. Sie kann auch die Sprache einer einzelnen Person festlegen und auf
   Wunsch sperren, damit die Person sie nicht ändert.
3. **Die Installation** bringt eine Standardsprache mit (`VITE_IDIOMA`,
   `TERMINAL_IDIOMA`, `IDIOMA_POR_DEFECTO`); ist nichts davon gesetzt, gilt Spanisch
   aus Mexiko.

Details und Berechtigungen im [Administrationshandbuch](docs/de/manuales/administracion/estandar.md#57-sprache-der-plattform-und-jeder-person).

---

## Handbücher

Jedes Handbuch gibt es in einer Standardfassung und in vier Branchenfassungen
(beim technischen Handbuch fehlt die für Autoteile). Sie zeigen mit eigenen Screenshots, wie sich das System anpasst.

| Handbuch | Für wen | Standard | Apotheke | Kühlkette | Mode | Autoteile |
|---|---|---|---|---|---|---|
| Benutzung | Lagerhalle und Schichtleitung: jede Seite und jeder RF-Ablauf | [Standard](docs/de/manuales/usuario/estandar.md) | [Apotheke](docs/de/manuales/usuario/farmacia.md) | [Kühlkette](docs/de/manuales/usuario/frio.md) | [Mode](docs/de/manuales/usuario/moda.md) | [Autoteile](docs/de/manuales/usuario/refacciones.md) |
| Administration | Wer Lager, eigene Regeln, Rollen, Felder und Berichte einrichtet | [Standard](docs/de/manuales/administracion/estandar.md) | [Apotheke](docs/de/manuales/administracion/farmacia.md) | [Kühlkette](docs/de/manuales/administracion/frio.md) | [Mode](docs/de/manuales/administracion/moda.md) | [Autoteile](docs/de/manuales/administracion/refacciones.md) |
| Technik | Wer installiert, wartet oder programmiert | [Standard](docs/de/manuales/tecnico/estandar.md) | [Apotheke](docs/de/manuales/tecnico/farmacia.md) | [Kühlkette](docs/de/manuales/tecnico/frio.md) | [Mode](docs/de/manuales/tecnico/moda.md) | — |

Außerdem: [Produktivbetrieb](docs/de/OPERACION.md) ·
[Designentscheidungen](docs/de/DECISIONES.md) · [Integrationen und EDI](docs/de/integraciones.md) ·
[Migration](docs/de/migracion.md) · [KI](docs/de/ia.md) · [Sicherheit](docs/de/seguridad.md) ·
[Befehlsübersicht](docs/MAPA.md) · [Gesamtverzeichnis](docs/de/README.md).

**Infrastruktur und Budget in drei Stufen (klein, mittel, groß), mit Quellen:** [docs/infraestructura.md](docs/de/infraestructura.md)
**Gute Praxis: Änderungen einspielen und Befehle, Einstellungen und Codes benennen, ohne den Betrieb zu stören:** [docs/manuales/buenas-practicas.md](docs/de/manuales/buenas-practicas.md)
**Assistent (Chatbot) und Designer für Abläufe und Prozesse, ein Screenshot pro Funktion:** [docs/manuales/chatbot.md](docs/de/manuales/chatbot.md) · [docs/manuales/disenador.md](docs/de/manuales/disenador.md)

---

## Installieren ohne Programmieren (Docker Compose)

Du brauchst einen Computer oder Server mit **Docker** (Docker Desktop unter
Windows oder macOS, Docker Engine mit dem Compose-Plugin unter Linux) und rund
2 GB freien Arbeitsspeicher. Die CI führt genau diese Schritte bei jeder Änderung
aus und schlägt fehl, wenn sie länger als 30 Minuten dauern
(`scripts/probar-instalacion.sh`).

1. **Lade das Projekt herunter** (Button *Code → Download ZIP* oder `git clone`)
   und öffne ein Terminal im Projektordner.
2. **Lege deine Konfigurationsdatei an** und ändere **alle** Passwörter:

   ```bash
   cp .env.example .env
   # .env bearbeiten: POSTGRES_PASSWORD und WMS_APP_PASSWORD, lang und verschieden
   ```
3. **Starte das System**:

   ```bash
   docker compose up -d
   ```

   Beim ersten Mal werden das Image gebaut und die Datenbank angelegt. Sobald
   `http://localhost:8080/api/health` mit `{"ok":true}` antwortet, ist alles
   bereit.
4. **Lege deine Organisation und das erste Administrationskonto an** (du wirst
   nach dem Passwort gefragt, mindestens 10 Zeichen):

   ```bash
   docker compose exec app node dist/cli/create-org.js --org MIEMPRESA --name "Mi Empresa"
   ```
5. **Melde dich an:** `http://localhost:8080`, Benutzer `admin`. Das System
   fordert dich auf, den zweiten Faktor einzurichten (eine Authenticator-App auf
   deinem Handy); für die Administrationsrolle ist er Pflicht.
6. **Richte dein Lager ein**, am besten mit dem
   [Administrationshandbuch](docs/de/manuales/administracion/estandar.md):
   Lager, Zonen und Lagerplätze, Artikel, Benutzer. Oder übernimm vorhandene
   Daten über **Migration** (*Migración*, mit Excel-Vorlagen).
7. **Schalte die täglichen Backups ein** und kopiere sie auf ein System
   außerhalb des Servers ([OPERACION.md](docs/de/OPERACION.md)):

   ```bash
   docker compose --profile backup up -d
   ```
8. **Für den Zugriff von außerhalb deines Netzes** stelle es hinter HTTPS (Caddy,
   Nginx oder den Proxy deines Hosters) und setze `TRUST_PROXY=true` in `.env`.
   Mach den Port der Datenbank nicht von außen erreichbar.

Du willst es vorher mit Daten sehen? Dann lies [Die Demo ausprobieren](#die-demo-ausprobieren).

---

## Für die Entwicklung

Voraussetzungen: Node 22, pnpm 10 und Postgres 16.

```bash
pnpm install
cp .env.example .env                      # Passwörter und URLs anpassen
createdb almacen
psql -d almacen -c "CREATE ROLE wms_app LOGIN PASSWORD 'la-de-WMS_APP_PASSWORD'"
set -a && . ./.env && set +a              # der Server liest die Umgebung; .env lädt er nicht selbst
pnpm db:migrate
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm dev                                  # API auf :8080, Web auf :5173
```

Was in jedem Ordner und Paket liegt (Server, Web, Terminalmodus, Gateway und SDK
für Geräte, Oberflächentests, Desktop), steht in [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md).
Die Datei wird aus den READMEs der einzelnen Pakete erzeugt, damit sie nicht
veraltet.

Bevor du Code änderst, lies [AGENTS.md](AGENTS.md) (unverrückbare Regeln und
Befehle) und das [technische Handbuch](docs/de/manuales/tecnico/estandar.md#17-rezepte-wie-man-dinge-ergänzt)
(wie du einen Befehl, einen RF-Ablauf, eine Einstellung, eine Regel, eine
Migration oder eine Seite hinzufügst). Prüfung vor jedem Commit:

```bash
pnpm -r typecheck && pnpm lint && pnpm test && pnpm build
pnpm docs:generate        # falls du Befehle geändert hast: aktualisiert docs/MAPA.md und docs/openapi.json
```

### Die Demo ausprobieren

```bash
pnpm db:seed                          # Organisation DEMO: 5 Lager und Benutzer je Rolle
pnpm simulate -- --rounds 5           # Betriebstage mit menschlichen Fehlern
pnpm seed:nicho farmacia              # oder frio, moda, refacciones, todos
pnpm seed:escala tienda -- --dia      # oder plaza, almacen
```

Die fünf Lager der Demo: Autoteile, Lebensmittel mit MHD, 3PL für E-Commerce mit
zwei Marken, ein gemischter Laden (Frischware und Trockensortiment) und eine
Apotheke mit kontrollpflichtigen Arzneimitteln. Die Passwörter werden einmal
ausgegeben und müssen bei der ersten Anmeldung geändert werden.

---

## Wo du es hosten kannst und was es kostet

Du entscheidest, wo es läuft: auf jedem Rechner mit Docker und rund 2 GB
Arbeitsspeicher oder mit Node 22 und einem Postgres 16. Das System arbeitet
ständig im Hintergrund (es versiegelt das Audit-Log, veröffentlicht Ereignisse
und liest den EDI-Ordner), deshalb **braucht es einen Prozess, der nicht
einschläft**. Das sagen die Anbieter heute (abgerufen am **19. Dezember 2026**;
Preise ändern sich, prüfe sie vor dem Buchen):

| Option | Was auf der Seite steht | Geeignet? | Quelle |
|---|---|---|---|
| Oracle Cloud Always Free (Ampere A1) | Insgesamt 2 OCPU und 12 GB Arbeitsspeicher, 200 GB Speicherplatz und 5 Volume-Backups, kostenlos. Eine Instanz kann zurückgefordert werden, wenn CPU (95. Perzentil), Netzwerk und Arbeitsspeicher 7 Tage lang unter 20 % liegen | Ja, für den Einstieg oder einen Laden. Achtung: Ein kleines Lager kommt eventuell nicht auf 20 % und die Instanz könnte zurückgefordert werden; lege Backups woanders ab | [docs.oracle.com, Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) |
| DigitalOcean Droplet Basic | 1 GiB / 1 vCPU / 25 GiB: 6 USD im Monat; 2 GiB / 1 vCPU / 50 GiB: 12 USD im Monat. Automatische Backups: +20 % (wöchentlich) oder +30 % (täglich) | Ja. Empfohlen sind 2 GiB für App und Datenbank auf derselben Maschine: rund 14,40 USD im Monat mit wöchentlichem Backup | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| Hetzner Cloud CX23 | 2 vCPU, 4 GB, 40 GB: 5,99 EUR im Monat ohne MwSt. Beim Abruf waren die Tarife auf der Seite als derzeit nicht verfügbar markiert | Ja, sofern verfügbar | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Neon Free (nur die Datenbank) | 1 GB pro Projekt, 100 Rechenstunden im Monat (rund 400 h mit 0,25 CU), Pause nach 5 Minuten ohne Nutzung, Wiederherstellung bis 6 h zurück, keine geplanten Backups | Nicht für den Produktivbetrieb: Der Worker fragt die Datenbank jede Sekunde ab, sie pausiert also nie, und 400 h reichen nicht für einen Monat mit 730 h | [neon.com/docs/introduction/free-plan](https://neon.com/docs/introduction/free-plan) |
| Render Free | Der Webdienst schläft nach 15 Minuten ohne Zugriffe ein; die kostenlose Datenbank (1 GB) läuft nach 30 Tagen ab; kostenlose Worker gibt es nicht | Nicht für den Produktivbetrieb; für eine Demo von ein paar Tagen reicht es | [render.com/docs/free](https://render.com/docs/free) |

**Rezept mit kostenlosem Tarif (0 USD im Monat):**

1. Lege ein Konto bei Oracle Cloud und eine Ampere-A1-Instanz (zum Beispiel 2 OCPU
   und 12 GB) mit Ubuntu in deiner Heimatregion an.
2. Installiere Docker und folge [Installieren ohne Programmieren](#installieren-ohne-programmieren-docker-compose).
3. Richte HTTPS mit Caddy ein, wenn du eine Domain hast (kostenlos, mit
   automatischem Zertifikat von Let's Encrypt); die Domain bezahlst du extra.
4. Schalte das Profil `backup` ein und kopiere die verschlüsselten Backups an
   einen anderen Ort (eine andere Cloud oder deinen Computer): Der kostenlose
   Tarif garantiert dir deine Instanz nicht.

**Günstiges Rezept (rund 12 bis 15 USD im Monat):** eine Maschine mit 2 GB
(DigitalOcean für 12 USD + 20 % für das wöchentliche Backup oder Hetzner CX23,
sofern verfügbar), dieselben Schritte und Backups außerhalb des Anbieters. Für
ein Distributionszentrum mit Dutzenden Beschäftigten gib der Datenbank eine
eigene Maschine oder ein kostenpflichtiges verwaltetes Postgres und miss mit
`pnpm bench -- --escenario almacen` nach.

Konten anzulegen und die Bedingungen der Anbieter zu akzeptieren, entscheidet
jeder Betreiber selbst; dieses Projekt empfiehlt keinen bestimmten Anbieter.

Das vollständige Budget (Server, Netzwerk, Handscanner, Drucker, Backups, Support) je Betriebsgröße: [docs/infraestructura.md](docs/de/infraestructura.md).

---

## Voraussetzungen und Geräte

**Zum Benutzen.** Es ist eine installierbare Web-App (PWA): Du öffnest sie im
Browser und kannst sie unter Android, iOS und iPadOS, Windows, macOS und Linux
auf dem Startbildschirm „installieren“, ganz ohne App-Store. Sie funktioniert
ohne Empfang und synchronisiert, sobald die Verbindung wieder da ist.

| Gerät | Was du brauchst | Stand |
|---|---|---|
| Android-Handy oder -Tablet | Aktuelles Chrome. Die Kamera liest Codes mit der Erkennung des Browsers | Getestet in der Emulation eines Pixel 7 (Chromium) |
| iPhone oder iPad | Aktuelles Safari. Die Kamera liest Codes mit ZXing | Getestet in der Emulation von iPhone 14 und iPad (WebKit) |
| Computer | Aktuelles Chrome, Edge, Firefox oder Safari | Getestet in Chromium und Firefox am Desktop |
| MDE-Gerät (RF-Terminal) mit Scanner (Zebra mit DataWedge, Honeywell, andere mit Android) | Scanner im **Tastaturmodus**, der am Ende Enter sendet; Chrome auf dem Gerät | Getestet mit simuliertem Handscanner; der Test auf einem echten Gerät fehlt noch |
| USB- oder Bluetooth-Scanner für den Schreibtisch | Tastaturmodus (HID) | Funktioniert wie eine Tastatur; nicht mit echtem Gerät getestet |
| Zebra-Etikettendrucker (oder ZPL-kompatibel) | Im Netzwerk angeschlossen, Port 9100, Etikett 4×6 Zoll für LPN | Getestet mit dem Druckersimulator; der echte Drucker fehlt noch |

Der Build der App zielt auf Chrome/Edge 87+, Firefox 78+ und Safari 14+
(Standardziel von Vite 6); die Tests laufen mit den aktuellen Versionen jeder
Engine. Empfehlung: Halte deinen Browser aktuell.

Mit der Kamera liest die App Code 128, EAN-13, EAN-8, UPC-A, QR, Data Matrix,
Code 39 und ITF, mit dem Handscanner alles, was dein Scanner lesen kann.

**Zum Hosten.** Docker mit Compose oder Node 22 und Postgres 16, unter Linux,
macOS oder Windows, x64 oder ARM64 (das Image baut auf `node:22-alpine` auf).

---

## Was simuliert ist und was echte Hardware braucht

| Baustein | In Tests und Demo | Im Produktivbetrieb |
|---|---|---|
| RF-Handscanner | Tastendrücke im Abstand von 5 ms mit Enter (Playwright) | Jeder Scanner im Tastaturmodus; stelle Enter als Suffix ein |
| Kamera | Video eines Code-128-Barcodes als simulierte Kamera in Chromium | Rückkamera des Handys |
| Etikettendrucker | `pnpm --filter @almacen/server printer:sim` lauscht auf Port 9100, prüft das ZPL und speichert jedes Etikett als `.zpl` und `.svg` | ZPL-Drucker im Netzwerk; du registrierst ihn mit `printer.register` |
| WLAN-Empfang | `context.setOffline` kappt das Netz mitten in der Kommissionierung | Die Offline-Warteschlange arbeitet genauso |
| EDI- und ERP-Partner | Signierte Testnachrichten und X12-Beispieldateien | API-Schlüssel, Signaturgeheimnis und Mapping je Partner; SFTP eingebunden in `EDI_INBOX_DIR` |
| KI-Assistent | `AI_PROVIDER=simulado`, feste Regeln ohne Netz | Anthropic, OpenAI oder lokales Ollama, standardmäßig aus |
| Temperatursensoren in Kühlräumen | Gibt es noch nicht | Die Temperatur wird bei der Annahme erfasst; zur laufenden Überwachung siehe [Handbuch Kühlkette](docs/de/manuales/tecnico/frio.md#31-laufende-überwachung-der-kühlräume) |
| Waagen | Simulierte Waage per TCP im Gateway (Format `ST,GS`) und von Hand erfasstes Gewicht | Echte Waage per USB-COM oder RS-232 über das Gateway; der Test mit echtem Gerät fehlt noch |
| Fest montierte Scanner, RFID, Förderbänder, Lichtanzeigen, Sprache und Roboter (Geräte-Gateway) | Simulatoren in `apps/gateway/src/simulators/` (Scanner, RFID, MQTT, Lichtanzeigen, Sprache, VDA 5050, OPC UA und Modbus) | **Sämtliche externe Hardware wurde nur mit Simulatoren getestet**; siehe [was je Gerät noch fehlt](docs/de/manuales/equipos/README.md#13-was-getestet-und-was-simuliert-ist) und [Automatisierung](docs/de/manuales/equipos/automatizacion.md) |
| Paketdienste | Sendungsnummer wird beim Versand eingetragen | Keine Anbindung an Paketdienste (läuft über ERP oder Webhook) |

---

## Sicherheit

| Risiko | Schutz | Wo |
|---|---|---|
| Jemand löscht das Lager (gestohlenes Konto, Fehler, Ransomware) | Die Datenbank erlaubt der App weder `DELETE` noch `TRUNCATE`; Trigger weisen beides ab; Backups, deren Wiederherstellung in der CI getestet wird | `db/migrate.ts`, `wms.protect_table`, [OPERACION.md](docs/de/OPERACION.md) |
| Jemand aus der Belegschaft „regelt“ eine Fehlmenge | Unveränderliche Bewegungen; große Korrekturen nur mit Freigabe durch eine zweite Person; Korrekturen sind mit dem Original verknüpft | `core/inventory.ts`, `approval.decide` |
| Die Historie wird manipuliert | Audit-Log als versiegelte Kette mit SHA-256, überprüfbar | `core/audit.ts`, `check.js` |
| Eine Firma sieht Daten einer anderen oder ein Mieter die seiner Nachbarn | RLS nach Organisation und Mandant in der Datenbank, zusätzlich zum Filter im Code | `007_rls.sql`, `090_owner_rls.sql` |
| Rechteausweitung | Berechtigung pro Befehl und Geltungsbereich nach Lager und Mandant, geprüft im Bus | `core/authz.ts`, `core/bus.ts` |
| Viele zerstörerische Aktionen auf einmal | Friert das Benutzerkonto ein oder widerruft den Schlüssel und schlägt Alarm | `core/bus.ts` |
| Erratene Passwörter | scrypt, Sperre nach Fehlversuchen, Limit pro IP, MFA-Pflicht für Admins | `http/app.ts`, `modules/security.ts` |
| Gefälschte oder wiederholte Anweisung von außen | HMAC-Signatur mit Datum, eindeutige ID pro Nachricht, Schlüssel mit minimalen Rechten, keine zerstörerischen Befehle | [Integrationen](docs/de/integraciones.md) |
| Injection | SQL immer parametrisiert, Schemavalidierung, strikte CSP | `postgres.js`, `zod`, `http/security.ts` |
| Durchgesickerte Secrets | Nur Umgebungsvariablen; gitleaks in der CI | `.env.example`, CI |
| Verwundbare Abhängigkeiten | Exakte Versionen, `pnpm audit` und semgrep in der CI | `.github/workflows/ci.yml` |
| Die KI schreibt etwas | Standardmäßig aus; sie schlägt nur vor und spielt durch; ein Mensch bestätigt | [ia.md](docs/de/ia.md) |

Details und eine Anleitung zum Härten: [docs/seguridad.md](docs/de/seguridad.md).
So meldest du eine Sicherheitslücke: [SECURITY.md](SECURITY.de.md).

---

## Mit Hilfe einer KI anpassen

Jeder Assistent (Claude, ChatGPT, Gemini, Copilot, Cursor) kann dir helfen,
Regeln, Seiten oder Integrationen zu ändern, wenn du ihm Kontext gibst: was für
ein Lager du hast, was du ändern willst und die passenden Dateien. Gib ihm immer
[AGENTS.md](AGENTS.md) mit. Dort steht, was unangetastet bleibt und welche Datei
wofür zuständig ist (Claude Code lädt sie über `CLAUDE.md` von allein).

| Ich möchte … | Dateien, die du mitgibst |
|---|---|
| eine Regel für mein Lager ohne Programmieren („keine Chemikalien über Lebensmitteln“) | `docs/procesos/reglas-propias.md`, `docs/manual-reglas-propias.md` und ein Beispiel für das, was du verhindern willst |
| eine Regel im Code | `AGENTS.md`, `apps/server/src/local/ejemplo-regla.ts`, `apps/server/src/core/custom-rules-schema.ts` |
| eine zusätzliche Prüfung in einem Prozess | `AGENTS.md`, `apps/server/src/local/index.ts`, das Modul des Prozesses und seinen Test |
| einen Befehl oder eine Seite | `AGENTS.md`, `docs/MAPA.md`, das ähnlichste Modul oder die ähnlichste Seite samt Test |
| die Schritte am RF-Terminal ändern | Ohne Programmieren: Anpassen. Mit Programmieren: `apps/server/src/modules/ui.ts` |
| Farben und Marke | `apps/web/src/lib/themes.ts` |
| mein ERP oder meinen Onlineshop anbinden | `docs/integraciones.md`, eine echte Beispielnachricht und das Schema des Zielbefehls (`/api/meta`) |
| meinen Bestand aus einem anderen System übernehmen | `docs/migracion.md` und die ersten Zeilen deiner Datei |

Beispielanweisungen zum Kopieren:

- „Lies AGENTS.md. In meinem Lager sollen Bestandskorrekturen für die Klasse
  CONTROLADOS nur mit einer Notiz möglich sein. Setze das in der Schicht local um,
  ohne den Kern anzufassen, und schreib den Test dazu.“
- „Schreib mir anhand von docs/manual-reglas-propias.md das JSON für eine Regel,
  die verhindert, dass feuchte und trockene Lebensmittel auf demselben Lagerplatz
  landen. Ich will sie auf der Seite Reglas propias anlegen und im Testmodus
  ausprobieren.“
- „Das ist eine Bestellung aus meinem Onlineshop (ich füge das JSON ein). Bau mir
  anhand von docs/integraciones.md das Mapping für den Befehl order.create.“

Bevor du die Änderungen übernimmst: Sieh dir den Diff an, führe `pnpm -r typecheck`,
`pnpm lint` und `pnpm test` aus und probiere alles in einem Branch mit der Demo
aus. Die vollständige Anleitung:
[technisches Handbuch, 19](docs/de/manuales/tecnico/estandar.md#19-mit-hilfe-einer-ki-anpassen).

---

## Lizenz

Autor: **Adrian Azahid García Galicia** ([@AzahidGarcia](https://github.com/AzahidGarcia)),
entwickelt mit Unterstützung von KI (Claude von Anthropic). Zum Zitieren siehe
[CITATION.cff](CITATION.cff).

[Apache-2.0](LICENSE). Von Grund auf neu entworfen, ohne proprietäres Material
eines WMS-Anbieters. Siehe [NOTICE](NOTICE).

Das ist freie Software zur freien Nutzung: Du darfst sie benutzen, ändern und
weitergeben, auch kommerziell, solange der Lizenzhinweis erhalten bleibt. Du
bekommst sie „wie besehen“, ohne Gewährleistung. Wer sie installiert, ist dafür
verantwortlich, sie vor dem Einsatz in einer Testumgebung mit eigenen Daten zu
testen (siehe [Durchgeführte Tests](#pruebas-realizadas) weiter oben).
