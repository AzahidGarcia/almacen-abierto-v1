<!-- fuente: docs/infraestructura.md be94be6cbc86 -->
# Infrastruktur und Budget: drei Stufen für dasselbe System

[Español](../infraestructura.md) · [English](../en/infraestructura.md) · [简体中文](../zh-CN/infraestructura.md) · [日本語](../ja/infraestructura.md) · [Português](../pt-BR/infraestructura.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** Infrastrukturbudget, um almacen-abierto in drei Stufen (niedrig, mittel und hoch) zu betreiben: Server, Netz, Geräte für die Lagerhalle, Backups, Überwachung, Sicherheit und Support, mit Anfangs- und Monatskosten.
- **Das Wichtigste:** Das System kostet keine Lizenz; zwischen den Stufen ändern sich Größe, Verfügbarkeit und Support, nicht die Anwendung. Jede Stufe beginnt mit der billigsten Option, die funktioniert.
- **Spring direkt zu:** [3. Die drei Stufen](#3-die-drei-stufen-in-einer-tabelle) · [7. Anfangs- und Monatskosten](#7-anfangs--und-monatskosten-pro-stufe) · [8. Wie man spart](#8-wie-man-spart) · [9. Was nicht getestet wurde](#9-was-nicht-getestet-wurde-ehrlich)

almacen-abierto kostet keine Lizenz (Apache-2.0). Was kostet, ist **das
Drumherum**: der Server, auf dem es läuft, das Netz im Lager, die Handscanner und
Drucker, die Backups, die Leute, die es installieren und betreuen. Dieses Dokument
stellt dieses Budget in drei Stufen (niedrig, mittel und hoch) zusammen, sagt, was
jede enthält und warum sie unterschiedlich viel kostet, obwohl die Anwendung exakt dieselbe ist.

Der Schwerpunkt liegt darauf, **die Kosten niedrig zu halten**: Jede Stufe beginnt mit der billigsten
Option, die funktioniert, und sagt, wann es sich lohnt, mehr zu zahlen. Am Ende gibt es einen
Abschnitt [Wie man spart](#8-wie-man-spart).

> **So liest du die Zahlen.** Alle sind **geschätzt**. Jeder Preis hat seine
> öffentliche Quelle (offizielle Preisseite des Anbieters oder ein Shop) und wurde
> am **23. Dezember 2026** abgerufen; die Quellentabelle steht in
> [Abschnitt 10](#10-quellen-und-abrufdatum). Preise ändern sich: Prüfe sie
> vor dem Kauf. Wo es keine verlässliche öffentliche Quelle gibt (Beratungsstunden,
> Verkabelung, ein zweiter Internetanschluss), steht bei der Zahl **Annahme**, und sie ist
> eine Spanne zur Planung, kein Angebot. Preise aus Shops in den USA enthalten
> weder Versand noch Einfuhr noch die mexikanische Mehrwertsteuer (IVA, 16 %).
>
> **Umrechnung.** 1 USD ≈ 20 MXN (FIX-Wechselkurs der Banxico, der mexikanischen Zentralbank: 19,96 Pesos pro
> Dollar am 22. Dezember 2026) und 1 EUR ≈ 21,36 MXN ≈ 1,07 USD (Banxico,
> gleiches Datum). Pesobeträge sind gerundet.

Inhalt:

1. [Warum es unterschiedlich kostet, obwohl es dieselbe Anwendung ist](#1-warum-es-unterschiedlich-kostet-obwohl-es-dieselbe-anwendung-ist)
2. [Woher die Größen stammen (was tatsächlich gemessen wurde)](#2-woher-die-größen-stammen-was-tatsächlich-gemessen-wurde)
3. [Die drei Stufen in einer Tabelle](#3-die-drei-stufen-in-einer-tabelle)
4. [Niedrige Stufe: Laden oder kleines Lager](#4-niedrige-stufe-laden-oder-kleines-lager)
5. [Mittlere Stufe: Distributionszentrum mit einem bis drei Lagern](#5-mittlere-stufe-distributionszentrum-mit-einem-bis-drei-lagern)
6. [Hohe Stufe: mehrere Distributionszentren, 24/7, Audits](#6-hohe-stufe-mehrere-distributionszentren-247-audits)
7. [Anfangs- und Monatskosten pro Stufe](#7-anfangs--und-monatskosten-pro-stufe)
8. [Wie man spart](#8-wie-man-spart)
9. [Was nicht getestet wurde (ehrlich)](#9-was-nicht-getestet-wurde-ehrlich)
10. [Quellen und Abrufdatum](#10-quellen-und-abrufdatum)

---

## 1. Warum es unterschiedlich kostet, obwohl es dieselbe Anwendung ist

Code, Bildschirme und Regeln sind in einem Laden an der Ecke und in einem
Distributionszentrum mit drei Schichten gleich. Was sich ändert, ist, **was ein Ausfall kostet** und
**wie viele Menschen und Geräte drumherum sind**:

| Was sich ändert | Niedrig | Mittel | Hoch | Warum die Kosten steigen |
|---|---|---|---|---|
| **Verfügbarkeit** | Ein Server. Fällt er aus, wird aus dem Backup wiederhergestellt (Stunden) | Ein starker Server plus eine Standby-Kopie oder Wiederherstellung auf die Minute (PITR) | Zwei oder mehr App-Server und eine Datenbank mit Replikat in einer anderen Zone; Umschalten in Minuten | Jede heiße Kopie ist eine weitere bezahlte Maschine, und jemand, der sie überwacht |
| **Volumen** | Dutzende bis Hunderte Aufträge pro Tag | Tausende Positionen pro Tag, Dutzende Bediener gleichzeitig | Zehntausende Positionen, hundert oder mehr Bediener | Bei 50 Bedienern gleichzeitig bestimmt die CPU ([Abschnitt 2](#2-woher-die-größen-stammen-was-tatsächlich-gemessen-wurde)): App und Datenbank müssen getrennt werden |
| **Arbeitszeit** | Eine Schicht; für Backups oder Updates kann man anhalten | Zwei Schichten; Änderungsfenster nachts | 24/7; es gibt keine „tote“ Stunde | Ohne freies Fenster muss ohne Anhalten aktualisiert werden, und es braucht Bereitschaftsdienste |
| **Audits und Compliance** | Die des Inhabers selbst | 3PL-Kunden, die Nachweise verlangen | Apotheke (COFEPRIS, mexikanische Gesundheitsbehörde), Lebensmittel, Zoll, externe Prüfer | Lange Aufbewahrung von Backups, historisches Archiv, Funktionstrennung, Berichte |
| **Menge an Geräten** | 2 bis 8 Handys, 1 Drucker | 15 bis 50 Handscanner, mehrere Drucker und Waagen | 60 bis 200 Handscanner, RFID, Förderbänder, Roboter | Die Geräte für die Lagerhalle sind mit Abstand der teuerste Posten |
| **Support** | Jemand aus dem Unternehmen mit den Handbüchern | Stundenkontingent bei einem Techniker | Bereitschaft mit zugesagter Reaktionszeit | Eine Reaktionszeit von 1 Stunde um 3 Uhr morgens kostet Geld |
| **Umgebungen** | Produktion und, wenn überhaupt, Test auf derselben Maschine | Produktion und Test getrennt | Produktion, Test, Entwicklung und historisches Archiv (siehe [Umgebungen](manuales/ambientes.md)) | Jede Umgebung ist eine vollständige Installation mit eigenem Server und eigener Datenbank |

```mermaid
flowchart LR
    A(["Gleiche Anwendung:<br/>gleicher Code und gleiche Regeln"]) --> B["Niedrig<br/>1 Server, externes Backup"]
    A --> C["Mittel<br/>App und Datenbank getrennt,<br/>PITR, Test separat"]
    A --> D["Hoch<br/>Hochverfügbarkeit,<br/>4 Umgebungen, Bereitschaft 24/7"]
    B --> E(["Bezahlt wird für:<br/>Verfügbarkeit, Volumen,<br/>Arbeitszeit, Geräte und Support"])
    C --> E
    D --> E
```

## 2. Woher die Größen stammen (was tatsächlich gemessen wurde)

Die Servergrößen jeder Stufe stammen aus den Leistungstests des
Projekts selbst, nicht aus einer generischen Tabelle. Alle liefen auf **einem einzigen
Entwicklungsrechner**: 4 CPU (Intel Xeon mit 2,1 GHz), 15 bis 16 GB RAM,
Linux, Postgres 16 auf derselben Maschine wie die App, geteilt mit anderen
Prozessen (Details im [technischen Handbuch, 15.1](manuales/tecnico/estandar.md#151-leistung-geschwindigkeit-des-rf-handscanners)
und in [Größenordnungen, Abschnitt 6](procesos/escalas.md#6-echte-ergebnisse-auf-dieser-maschine)).

| Gemessenes Szenario | Ergebnis auf dieser Maschine | Was es für die Größe bedeutet |
|---|---|---|
| Laden: 4.000 Artikel, 1.000 Regalfronten, ein Tag mit zwei Personen | 1.266 Befehle in 7 s; p95 der Befehle 28 ms | Ein Laden nutzt nur einen winzigen Bruchteil von 4 CPU: 2 vCPU und 4 GB reichen locker |
| Einkaufszentrum: 50 Mieter, 102 Benutzer, 20 gleichzeitig | 1.950 Befehle in 3,7 s; p95 85 ms; 0 Zeilen zwischen Mietern vermischt | 20 gleichzeitige Benutzer passen bequem auf eine Maschine mit 4 CPU |
| Distributionszentrum: 50.000 Artikel, 20.000 Lagerplätze | Welle mit 1.000 Aufträgen und 5.000 Positionen in 29,5 s geplant; 50 Bediener kommissionieren 317 Aufgaben pro Sekunde, Median 144 ms, p95 233 ms | Mit 50 gleichzeitig stößt die Maschine mit 4 CPU an ihre Grenze |
| RF-Handscanner, 14 Befehle mit 50 Bedienern gleichzeitig | Im Leerlauf alle ≤ 21 ms Median; mit 50 gleichzeitig kommt Node auf einen vollen Kern, und Kommissionieren landet bei 124 ms (Budget 100 ms) | Für 50 oder mehr Bediener: Datenbank auf einer anderen Maschine oder zwei Instanzen der App |

Was das bedeutet:

- **Niedrig (bis etwa 10 Benutzer gleichzeitig):** 2 vCPU und 4 GB mit App und Datenbank
  zusammen. Das ist eine Extrapolation nach unten aus dem Gemessenen; auf einer
  Maschine mit 2 vCPU wurde nicht gemessen. Bevor du in Betrieb gehst, führe
  `pnpm bench -- --escenario tienda` auf deinem Server aus.
- **Mittel (20 bis 60 gleichzeitig):** die Datenbank auf einer eigenen Maschine (4 vCPU,
  16 GB oder mehr) und die App auf einer anderen (2 bis 4 vCPU), oder ein dedizierter Server mit 8
  Kernen, der Postgres und zwei App-Instanzen jeweils eigene CPU gibt. Die
  App ist schon für mehrere Instanzen bereit: Die Migrationen haben eine Sperre, und
  der Worker holt Jobs mit `FOR UPDATE SKIP LOCKED`, sodass zwei Worker sich nicht
  in die Quere kommen. Das steht im Code, aber **zwei gleichzeitige Instanzen wurden noch
  nicht gemessen**.
- **Hoch (hundert oder mehr gleichzeitig, mehrere Lager):** zwei oder mehr Instanzen
  der App hinter dem Proxy, Postgres mit Replikat und eine Maschine pro Umgebung.
  Nichts auf dieser Stufe wurde gemessen: Es ist eine Architekturempfehlung, die
  mit `pnpm bench -- --escenario almacen` auf der echten Hardware validiert werden muss.

Die Roundtrips zur Datenbank fallen ins Gewicht, wenn die Datenbank auf einer anderen Maschine liegt:
Jeder kostet so viel, wie das Netz braucht (0,5 bis 2 ms im lokalen Netz). Deshalb müssen App und
Datenbank **im selben Rechenzentrum oder im selben lokalen Netz** liegen, nie
die eine vor Ort und die andere in der Cloud.

## 3. Die drei Stufen in einer Tabelle

| | Niedrig | Mittel | Hoch |
|---|---|---|---|
| **Beispiel** | Laden, Autoteilehandel, Apotheke im Viertel, Lager mit nur einer Halle | Regionales Distributionszentrum, kleiner 3PL, Einkaufszentrum | Netz von Distributionszentren, 3PL mit vielen Kunden, Apotheke oder Lebensmittel mit Audits |
| **Lager** | 1 | 1 bis 3 | 3 oder mehr |
| **Benutzer** | 3 bis 15 (bis etwa 10 gleichzeitig) | 20 bis 80 (20 bis 60 gleichzeitig) | 100 oder mehr |
| **Handscanner oder Handys** | 2 bis 8 | 15 bis 50 | 60 bis 200 |
| **Aufträge oder Positionen pro Tag** | Bis etwa 500 Aufträge (etwa 2.000 Positionen) | 1.000 bis 5.000 Aufträge (5.000 bis 20.000 Positionen) | Mehr als 5.000 Aufträge (mehr als 20.000 Positionen) |
| **Arbeitszeit** | 1 Schicht | 2 Schichten | 24/7 |
| **Server** | Einer, Cloud oder vor Ort | App und Datenbank getrennt, oder ein starker dedizierter Server | Mehrere Maschinen, Replikat, andere Zone |
| **Umgebungen** | Produktion (Test optional) | Produktion und Test | Produktion, Test, Entwicklung und Archiv |
| **Support** | Intern, mit den Handbüchern | Stundenkontingent | Bereitschaft mit Reaktionszeit |

Die Auftragsspannen sind eine Orientierung, keine Grenze des Systems: Was
die Stufe bestimmt, ist, wie viele Personen **gleichzeitig** arbeiten und was
eine Stunde ohne System kostet.

## 4. Niedrige Stufe: Laden oder kleines Lager

```mermaid
flowchart LR
    subgraph Piso["Lager oder Laden"]
      C1["Handys mit der PWA<br/>(Kamera oder Scanner)"]
      P1["Etikettendrucker"]
      AP["1 bis 2 WLAN-Access-Points"]
      R["Router mit Firewall<br/>und USV"]
    end
    subgraph Nube["Cloud (oder ein PC vor Ort)"]
      S["1 Server: App + Postgres<br/>Docker Compose"]
    end
    B[("Verschlüsseltes Backup<br/>mit Object Lock<br/>bei einem anderen Anbieter")]
    C1 --- AP --- R -->|HTTPS| S
    P1 --- AP
    S -->|täglich + PITR| B
```

**Server.** Das Billigste, was funktioniert:

| Option | Was es ist | Geschätzte Kosten | Wann wählen |
|---|---|---|---|
| Cloud im kostenlosen Tarif | Oracle Cloud Always Free (2 OCPU, 12 GB), siehe [README](../../README.de.md#wo-du-es-hosten-kannst-und-was-es-kostet) | 0 USD pro Monat | Für den Anfang oder einen Laden; die Instanz kann bei geringer Nutzung zurückgefordert werden, deshalb ist das externe Backup Pflicht |
| Günstige Cloud | Hetzner Cloud CX23 (2 vCPU, 4 GB, 40 GB) | 5,99 EUR pro Monat ohne MwSt. (etwa 6,40 USD, 128 MXN), sofern verfügbar | Die billigste kostenpflichtige |
| Günstige Cloud mit Festplatten-Backup | DigitalOcean Basic 4 GiB / 2 vCPU | 24 USD pro Monat + 20 % für das wöchentliche Backup = 28,80 USD (etwa 576 MXN) | Wenn du einen Anbieter mit einfachem Panel und inklusive Festplatten-Backups willst |
| Vor Ort | Ein PC oder Mini-PC, den du schon hast, mit 4 GB oder mehr und SSD | 0 USD, wenn schon vorhanden | Wenn das Internet im Laden schlecht ist; braucht USV und externes Backup |

- **Datenbank:** Postgres 16 auf demselben Server (so ist es in
  `docker-compose.yml` vorgesehen). Keine Replikate.
- **Netz:** Ein oder zwei Büro-Access-Points reichen für einen Laden oder eine
  kleine Halle ohne hohe Regale. Referenz: Ubiquiti U7 Pro für je 4.680 MXN
  (offizieller Shop in Mexiko), ein Gateway mit Firewall Cloud Gateway Ultra für
  2.588 MXN und ein Switch mit 8 Ports und PoE für 109 USD (etwa 2.180 MXN).
  Verkabelung: **Annahme** 100 bis 300 USD (2.000 bis 6.000 MXN) für wenige
  Anschlüsse. **Backup-Internet:** eine zweite Leitung eines anderen Anbieters oder ein
  Mobilfunkmodem; **Annahme** 300 bis 700 MXN pro Monat (aktuelle Tarife im
  öffentlichen Register der IFT, der mexikanischen Telekommunikationsbehörde, [tarifas.ift.org.mx](https://tarifas.ift.org.mx)).
  Mit der Cloud lässt sich ohne Internet nicht online arbeiten; die PWA erfasst ohne
  Netz weiter und synchronisiert, wenn es zurück ist ([technisches Handbuch, 13.3](manuales/tecnico/estandar.md#133-offline-warteschlange)).
- **Geräte für die Lagerhalle:** gewöhnliche Android-Handys mit der PWA und der Kamera als
  Scanner, oder ein robustes Handy wie das Samsung Galaxy XCover7 Pro (599,99 USD,
  offizieller Shop in den USA). Ein Etikettendrucker: Zebra ZD420
  generalüberholt mit einem Jahr Garantie für 311,99 USD oder ein neuer ZD421 für
  789,96 USD. Eine Waage nur, wenn du beim Annehmen oder Packen wiegst.
- **Backups:** das tägliche Profil `backup` plus das verschlüsselte externe Backup mit
  Object Lock ([OPERACION.md, 1.4](OPERACION.md#14-verschlüsseltes-unlöschbares-externes-backup-empfohlen))
  und, wenn möglich, PITR ([OPERACION.md, 2.2](OPERACION.md#22-auf-einen-zeitpunkt-wiederherstellen-pitr)).
  Bei Backblaze B2 kostet das 6,95 USD pro TB und Monat: Eine kleine Datenbank mit ihren
  WAL-Segmenten passt in weniger als 100 GB, also **weniger als 1 USD pro Monat**.
- **Überwachung und Logs:** `GET /api/health`, überwacht von einem kostenlosen Monitor, den
  du selbst installierst (zum Beispiel Uptime Kuma), oder vom kostenlosen Tarif von Grafana Cloud
  (10.000 Metrik-Serien, 50 GB Logs und 50 GB Traces pro Monat, 14 Tage
  Aufbewahrung). Die Logs der App gehen auf die Standardausgabe
  ([OPERACION.md, 3.4](OPERACION.md#34-logs)).
- **Sicherheit:** HTTPS mit Caddy und Let's Encrypt (kostenlos), die Firewall des
  Gateways, MFA mit einer Authenticator-App (für `admin` schon Pflicht,
  siehe [seguridad.md](seguridad.md)). Optional: ein Hardware-Schlüssel für die
  Administration (YubiKey 5 NFC, 68,78 USD).
- **Strom:** eine Line-Interactive-USV für Router, Access-Point
  und, falls vor Ort, den Server: APC Back-UPS Pro 1000 VA für 257 USD.
  Sie gibt ein paar Minuten, um geordnet herunterzufahren, nicht, um stundenlang weiterzuarbeiten.
- **Domain und E-Mail:** Eine Domain kostet, was die Registrierungsstelle verlangt (Cloudflare
  verkauft sie zum Großhandelspreis); **geschätzt** 10 bis 15 USD pro Jahr für eine
  `.com`. Das System **verschickt heute keine E-Mails**; ein Dienst für Transaktions-E-Mails
  ist nur für die Alarme der Überwachung nötig (Amazon SES:
  0,10 USD pro tausend E-Mails, ohne Mindestbetrag).
- **Screenshots und Fotos:** Die Screenshots der Handbücher liegen im Branch
  `capturas` auf GitHub, kostenlos. Das System speichert Verweise (Nummer eines
  Protokolls, eines Fotos oder eines Zertifikats), keine Dateien, also braucht es
  keinen zusätzlichen Speicher für Fotos.
- **Einführung:** Mit den Handbüchern kann jemand aus dem Unternehmen es
  in wenigen Tagen installieren und konfigurieren ([Administrationshandbuch](manuales/administracion/estandar.md)).
  Wenn man es beauftragt: **Annahme** 20 bis 60 Stunden zu 25 bis 80 USD pro Stunde
  (500 bis 4.800 USD), inklusive einem Tag Schulung.

## 5. Mittlere Stufe: Distributionszentrum mit einem bis drei Lagern

```mermaid
flowchart LR
    subgraph Piso["Distributionszentrum"]
      G["Handscanner oder robuste<br/>Handys"]
      I["Drucker, Waagen,<br/>RFID optional"]
      W["WLAN mit mehreren Access-<br/>Points (Ausleuchtungsmessung)"]
      GW["Geräte-Gateway<br/>apps/gateway"]
    end
    subgraph Prod["Produktion"]
      APP["App (1 oder 2 Instanzen)"]
      DB[("Postgres auf eigener<br/>Maschine, PITR")]
    end
    T["Test: kleiner separater Server"]
    B[("Unveränderliches externes Backup")]
    G --- W --> APP
    I --- GW --> APP
    APP --- DB
    DB -->|WAL alle 5 Min. + täglich Basis| B
    Prod -.->|anonymisierte Kopie| T
```

**Server.** Die Datenbank zieht von der Maschine der App weg (das hat die
Messung mit 50 Bedienern verlangt). Drei Wege, von den niedrigsten zu den höchsten Monatskosten:

| Option | Was es ist | Geschätzte Kosten pro Monat | Kommentar |
|---|---|---|---|
| Ein starker dedizierter Server | Hetzner AX42: 8 Kerne, 64 GB ECC, 2 × 512 GB NVMe | 99 EUR ohne MwSt. (etwa 106 USD, 2.115 MXN) + 49 EUR Einrichtung | Postgres und zwei App-Instanzen haben CPU im Überfluss; die Festplatten sind gespiegelt. Rechenzentren in Europa: Miss die Latenz von deinem Lager aus |
| Zwei Maschinen in der Cloud | Hetzner Cloud CCX23 (4 dedizierte vCPU, 16 GB) für die Datenbank + CCX13 (2 vCPU, 8 GB) für die App, in Ashburn, USA | 87,99 + 43,99 = 131,98 EUR (etwa 141 USD, 2.820 MXN) | Dedizierte CPU, näher an Mexiko |
| Zwei Maschinen in der Cloud, Anbieter mit Festplatten-Backups | DigitalOcean General Purpose 16 GiB / 4 vCPU (Datenbank, 126 USD) + Basic 8 GiB / 4 vCPU (App, 48 USD), + 20 % für das wöchentliche Backup | etwa 209 USD (4.180 MXN) | Einfaches Panel; Alternative: deren verwaltetes Postgres (mit Standby-Knoten) |
| Vor Ort | Tower-Server Dell PowerEdge T160 (ab 3.499 USD; Xeon E-2436 mit 6 Kernen, 16 GB ECC; RAM aufstocken) | 0 Miete; einmaliger Kauf | Läuft weiter, auch wenn das Internet ausfällt; braucht USV, Klimatisierung und externes Backup. Wartung in Eigenregie |

- **Datenbank:** Postgres 16 mit PITR (`docker-compose.pitr.yml`). Standby-Replikat
  optional: Mit PITR stellst du auf die genaue Minute auf einer neuen Maschine wieder her,
  was für zwei Schichten meist reicht. Kostet eine Stunde ohne System mehr
  als eine zweite Maschine pro Monat, richte das Replikat ein.
- **Test:** ein kleiner separater Server (zum Beispiel DigitalOcean Basic
  4 GiB für 24 USD) mit einer anonymisierten Kopie der Produktion
  ([Umgebungen, 14](manuales/ambientes.md#14-produktion-nach-test-kopieren-anonymisiert)).
- **Netz:** Hier entscheidet das Netz, ob der Handscanner schnell antwortet. Bei hohen Regalen,
  Kühlräumen oder Blechhallen **lass vor dem Kauf eine Ausleuchtungsmessung machen**: Die
  Anzahl der Access-Points entscheidet die Messung, nicht ein
  Katalog. Referenz für die Planung: 4 bis 10 Access-Points (U7 Pro,
  je 4.680 MXN: 18.720 bis 46.800 MXN, etwa 936 bis 2.340 USD), ein oder zwei
  Switches mit PoE und ein Gateway mit Firewall. Verkabelung und Kabelkanäle:
  **Annahme** 1.000 bis 3.000 USD. Access-Points für außen oder für
  Kühlräume kosten mehr; lass sie mit der Messung anbieten. Internet: zwei Leitungen
  verschiedener Anbieter (**Annahme** 600 bis 1.600 MXN pro Monat für beide).
- **Geräte für die Lagerhalle:**
  - Handscanner: Zebra TC22 (Android, integrierter 2D-Scanner, IP68) für 1.529,24 USD
    ohne Servicevertrag (der für 3 Jahre kostet 372 bis 647 USD mehr).
  - Günstigere Alternative: robustes Handy (XCover7 Pro, 599,99 USD) mit
    der Kamera als Scanner oder mit einem Bluetooth-Scanner im Tastaturmodus.
  - Drucker: 3 bis 6 Zebra ZD421 (789,96 USD) oder generalüberholte (311,99 USD).
  - Waagen: Ohaus Defender 3000 Plattformwaage mit RS-232 für 1.099 USD, angeschlossen
    über das Geräte-Gateway ([Gerät verbinden](manuales/equipos/conectar-un-equipo.md)).
  - RFID, falls nötig: stationäres Lesegerät Zebra FX9600 mit 4 Ports für 1.479,97 USD pro
    Gate, plus Antennen und Kabel.
- **Strom:** APC Smart-UPS 1500 VA (Sinuswelle, Netzwerkkarte optional)
  für 732,99 USD für den Netzwerkschrank und, falls vor Ort, den Server.
- **Backups:** extern mit Object Lock und PITR. 500 GB bis 1 TB bei B2:
  3,50 bis 6,95 USD pro Monat. Monatliche Prüfung des Backups
  ([OPERACION.md, 2.3](OPERACION.md#23-das-externe-backup-jeden-monat-prüfen)).
- **Überwachung und Logs:** dasselbe wie bei der niedrigen Stufe, oder Grafana Cloud Pro ab
  19 USD pro Monat plus Nutzung, wenn du längere Aufbewahrung willst.
- **Sicherheit:** MFA für Schichtleitung und Administration, Hardware-Schlüssel für
  die Administration (5 × 68,78 USD), Firewall des Gateways, API-Schlüssel pro
  Integration mit Rotation ([OPERACION.md, 5](OPERACION.md#5-schlüssel-passwörter-und-geheimnisse)).
- **Einführung:** **Annahme** 120 bis 300 Stunden zu 25 bis 80 USD
  (3.000 bis 24.000 USD): Prozessaufnahme, Laden von Lagerplätzen und
  Artikeln mit der [Migration](migracion.md), Regeln, Integration mit dem ERP,
  Tests in der Testumgebung und Schulung pro Schicht (2 bis 5 Tage).
- **Support:** Kontingent von 10 bis 20 Stunden pro Monat (**Annahme** 250 bis 1.600 USD).

## 6. Hohe Stufe: mehrere Distributionszentren, 24/7, Audits

```mermaid
flowchart TB
    subgraph ZA["Zone A"]
      LB["Proxy mit HTTPS"]
      A1["App 1"]
      A2["App 2"]
      P[("Primäres Postgres")]
    end
    subgraph ZB["Zone B"]
      S[("Standby-Postgres")]
      A3["Reserve-App"]
    end
    subgraph Otros["Separate Umgebungen"]
      T["Test"]
      D["Entwicklung"]
      H["Historisches Archiv<br/>(nur Abfrage)"]
    end
    B[("Unveränderliches externes Backup<br/>in anderer Region und bei anderem Anbieter")]
    LB --> A1 & A2
    A1 & A2 --- P
    P -->|Replikat| S
    P -->|WAL + täglich Basis| B
```

- **Server:** zwei oder mehr Instanzen der App hinter einem Proxy, primäres
  Postgres mit einem Replikat in einer anderen Zone und verwaltetem Failover (verwaltetes Postgres
  mit Hochverfügbarkeit oder ein Werkzeug wie Patroni, betrieben
  von deinem Team). Beispiele zur Dimensionierung:
  - Cloud: 2 × Hetzner CCX33 (8 vCPU, 32 GB; je 141,49 EUR in
    Ashburn) für Primär und Replikat + 2 × CCX13 für die App (je 43,99 EUR)
    = 370,96 EUR pro Monat (etwa 397 USD, 7.930 MXN).
  - Dedizierte Server: 3 × Hetzner AX42 (je 99 EUR) = 297 EUR pro Monat (etwa
    318 USD) plus 147 EUR Einrichtung.
  - Verwaltetes Postgres mit Standby-Knoten (DigitalOcean): Jeder Standby-Knoten
    kostet so viel wie der primäre; die Seite nennt den
    Hochverfügbarkeitstarif ab 30 USD für den Knoten mit 2 GiB, und für dieses Volumen
    braucht es viel größere Knoten (im Preisrechner kalkulieren).
  - Test, Entwicklung und historisches Archiv auf separaten, kleineren Maschinen:
    **geschätzt** 70 bis 150 USD pro Monat für alle drei zusammen.
  - Monatliche Spanne für Server: **etwa 400 bis 1.200 USD** (8.000 bis 24.000 MXN).
- **Netz:** Ausleuchtungsmessung pro Lager; 20 bis 60 Access-Points (U7 Pro für
  4.680 MXN: 93.600 bis 280.800 MXN, etwa 4.680 bis 14.040 USD) oder Industriegeräte,
  wo es Kälte, Staub oder Höhe gibt; redundantes Gateway; strukturierte
  Verkabelung (**Annahme** 5.000 bis 20.000 USD pro Standort). Zwei Internetanbieter
  pro Standort.
- **Geräte für die Lagerhalle:** 60 bis 200 Handscanner Zebra TC22 (1.529,24 USD:
  91.750 bis 305.850 USD) mit Servicevertrag; 10 bis 30 Drucker;
  RFID-Gates (FX9600, je 1.479,97 USD); Förderbänder, Leuchten oder Roboter mit dem
  Gateway ([Automatisierung](manuales/equipos/automatizacion.md)).
- **Strom:** Smart-UPS pro Schrank und, am Serverstandort, falls vorhanden,
  ein Notstromaggregat (lokales Angebot, hier ohne Zahl).
- **Backups:** extern und unveränderlich in einer anderen Region bei einem anderen Anbieter, PITR,
  Aufbewahrung je nach Audit (zum Beispiel 35 Tage PITR und monatliche Backups
  über Jahre im Archiv). 2 bis 5 TB bei B2: 13,90 bis 34,75 USD pro
  Monat.
- **Überwachung und Logs:** Grafana Cloud Pro (ab 19 USD pro Monat plus Nutzung;
  **geschätzt** 50 bis 300 USD pro Monat bei diesem Volumen) oder ein eigener Stack;
  Alarme an die Bereitschaft; die Sicherheitsalarme des Systems werden aus dem
  Server hinausgeschickt.
- **Sicherheit:** Hardware-Schlüssel für alle Beschäftigten mit Administrationsrechten,
  vierteljährliche Zugriffsprüfung, jährliche Penetrationstests
  (separates Angebot), Funktionstrennung mit Freigaben.
- **Umgebungen:** alle vier, mit dem Ablauf aus [Umgebungen](manuales/ambientes.md)
  und der dort vorgeschlagenen CI/CD (Abschnitt 16).
- **Einführung:** **Annahme** 400 bis 1.200 Stunden (10.000 bis 96.000 USD),
  in Wellen von Lagern, mit Pilotprojekt und begleitetem Start in der Lagerhalle.
- **Support 24/7 mit Reaktionszeit:** eigene oder beauftragte Bereitschaft;
  **Annahme** 2.000 bis 8.000 USD pro Monat je nach Reaktionszeit.

## 7. Anfangs- und Monatskosten pro Stufe

Alles in USD, mit ungefährem Gegenwert in MXN (× 20). „Annahme“ markiert
die Posten ohne öffentliche Quelle; der Rest stammt aus
[Abschnitt 10](#10-quellen-und-abrufdatum). Auf der hohen Stufe gelten Netz und
Verkabelung für **einen Standort**: Rechne sie für jedes Lager dazu.

**Anfangskosten (einmaliger Kauf):**

| Posten | Niedrig | Mittel | Hoch |
|---|---|---|---|
| Server vor Ort (optional; in der Cloud 0) | 0 | 0 bis 3.499 | 0 bis 10.500 (3 Tower) |
| Netz: Access-Points, Gateway, Switch | 470 bis 710 | 1.300 bis 3.000 | 6.000 bis 18.000 |
| Verkabelung (Annahme) | 100 bis 300 | 1.000 bis 3.000 | 5.000 bis 20.000 |
| Handscanner oder Handys | 300 bis 4.800 | 9.000 bis 76.500 | 91.750 bis 305.850 |
| Etikettendrucker | 312 bis 790 | 940 bis 4.740 | 7.900 bis 23.700 |
| Waagen | 0 bis 1.099 | 1.099 bis 3.300 | 3.300 bis 11.000 |
| RFID (falls nötig) | 0 | 0 bis 3.000 | 5.900 bis 14.800 + Antennen |
| USV | 257 | 733 bis 2.200 | 2.200 bis 7.300 |
| Hardware-Schlüssel für die Administration | 0 bis 140 | 345 | 690 bis 1.400 |
| Einführung und Schulung (Annahme) | 0 bis 4.800 | 3.000 bis 24.000 | 10.000 bis 96.000 |
| **Geschätzte Anfangskosten gesamt** | **etwa 1.400 bis 12.900 USD** (28.000 bis 258.000 MXN) | **etwa 17.400 bis 123.600 USD** (348.000 bis 2,5 Millionen MXN) | **etwa 132.700 bis 508.600 USD** (2,7 bis 10,2 Millionen MXN) |

**Monatliche Kosten:**

| Posten | Niedrig | Mittel | Hoch |
|---|---|---|---|
| Produktionsserver | 0 bis 29 | 106 bis 209 | 318 bis 1.050 |
| Server für Test, Entwicklung und Archiv | 0 | 24 bis 29 | 70 bis 150 |
| Externes Backup mit Object Lock | weniger als 1 | 4 bis 7 | 14 bis 35 |
| Backup-Internet (Annahme) | 15 bis 35 | 30 bis 80 | 100 bis 300 pro Standort |
| Überwachung und Logs | 0 | 0 bis 50 | 50 bis 300 |
| Domain und E-Mail für Alarme | 1 bis 2 | 1 bis 2 | 2 bis 5 |
| Support (Annahme) | 0 (intern) | 250 bis 1.600 | 2.000 bis 8.000 |
| **Geschätzte Monatskosten gesamt** | **etwa 16 bis 67 USD** (320 bis 1.340 MXN) | **etwa 415 bis 1.980 USD** (8.300 bis 39.600 MXN) | **etwa 2.550 bis 9.840 USD** (51.000 bis 197.000 MXN) |

Lizenz des WMS auf allen drei Stufen: **0**. Die Serviceverträge für die
Handscanner (zum Beispiel 372 bis 647 USD pro Gerät für 3 Jahre beim TC22) stehen nicht
in der Monatstabelle: Rechne sie dazu, wenn du sie kaufst.

```mermaid
flowchart LR
    Q1{"Wie viele Personen<br/>arbeiten gleichzeitig?"} -->|bis 10| B["Niedrige Stufe"]
    Q1 -->|10 bis 60| Q2{"Läuft der Betrieb 24/7 oder<br/>gibt es externe Audits?"}
    Q1 -->|mehr als 60| A["Hohe Stufe"]
    Q2 -->|nein| M["Mittlere Stufe"]
    Q2 -->|ja| Q3{"Was kostet<br/>eine Stunde ohne System?"}
    Q3 -->|weniger als eine zusätzliche<br/>Maschine pro Monat| M
    Q3 -->|mehr| A
```

## 8. Wie man spart

Geordnet danach, wie viel es spart:

1. **Handys mit der PWA statt Handscannern.** Der Handscanner ist der teuerste
   Posten. Die PWA läuft auf jedem Android oder iPhone mit der Kamera als
   Scanner; ein robustes Handy kostet weniger als die Hälfte eines Handscanners
   (599,99 gegenüber 1.529,24 USD in den Quellen dieses Dokuments). Kauf
   Handscanner nur für die, die Hunderte Male pro Schicht scannen, wo der
   dedizierte Scanner wirklich Zeit spart, und nutze Handys für Schichtleitung,
   Inventuren und Wareneingang. Teste zuerst in der Lagerhalle: Die Bildschirme haben Buttons
   ab 44 px und funktionieren mit dünnen Handschuhen
   ([Barrierefreiheit](manuales/accesibilidad.md)).
2. **Generalüberholte Drucker mit Garantie.** Ein generalüberholter ZD420 mit
   einem Jahr Garantie kostet 311,99 USD gegenüber 789,96 USD für einen neuen ZD421.
   Kauf bei jemandem, der eine schriftliche Garantie gibt; meide ungetestete Gebrauchtgeräte.
3. **Server in einer günstigen Cloud oder vor Ort, je nach Fall.** Für ein
   kleines Lager mit gutem Internet ist eine Maschine für 6 bis 29 USD pro Monat
   billiger, als einen Server zu kaufen und zu warten. Für ein Distributionszentrum mit schlechtem Internet
   oder vielen Jahren vor sich kann ein Server vor Ort (einmaliger Kauf) plus ein
   externes Backup für ein paar Dollar im Monat über 3 Jahre billiger sein;
   rechne mit Strom, USV und wer ihn betreut.
4. **Zahl nicht für Hochverfügbarkeit, bevor du sie brauchst.** PITR mit externem
   Backup stellt auf die Minute auf einer neuen Maschine wieder her. Zahl für das Replikat, wenn eine
   Stunde ohne System mehr kostet als die zusätzliche Maschine.
5. **Ein einziger Testserver für alles.** Test und Entwicklung können
   auf derselben kleinen Maschine laufen, solange das Team klein ist; das historische
   Archiv kann eine Kopie sein, die nur bei einem Audit eingeschaltet wird.
6. **Kostenlose Überwachung und Zertifikate.** Caddy mit Let's Encrypt, Uptime Kuma
   oder der kostenlose Tarif von Grafana Cloud reichen für die niedrige und die
   mittlere Stufe.
7. **Ausleuchtungsmessung vor dem WLAN-Kauf.** Zu viele Access-Points oder
   den falschen Typ zu kaufen ist teuer; ein schlecht platzierter macht den
   Handscanner langsam, auch wenn der Server schnell ist.
8. **Einführung mit den Handbüchern und der Demo.** Die Administrationshandbücher
   und die Branchendemo (`pnpm seed:nicho`) ermöglichen, dass
   jemand aus dem Unternehmen einen großen Teil der Konfiguration erledigt; beauftrage Stunden
   für das Schwierige (Integration mit dem ERP, Regeln, Start in der Lagerhalle).
9. **Migriere mit Vorlagen, nicht von Hand.** Die [Migration](migracion.md) mit Probelauf
   erspart Stunden der Erfassung und Fehler, die später Bestand kosten.

## 9. Was nicht getestet wurde (ehrlich)

- Keine dieser Konfigurationen wurde beim genannten Anbieter gemessen. Die
  Messungen stammen von einem Entwicklungsrechner mit 4 CPU
  ([Abschnitt 2](#2-woher-die-größen-stammen-was-tatsächlich-gemessen-wurde)).
- Zwei gleichzeitige Instanzen der App und die Datenbank auf einer anderen Maschine sind
  im Code vorgesehen (Sperre der Migrationen, Worker mit
  `SKIP LOCKED`), wurden aber **nicht gemessen**.
- Hochverfügbarkeit von Postgres (Replikat mit Failover) ist nicht Teil des
  Projekts: Sie kommt vom Anbieter oder aus einem separaten Werkzeug und wurde nicht
  mit diesem System getestet.
- Alle Geräte für die Lagerhalle (Handscanner, Drucker, Waagen, RFID) wurden mit
  Simulatoren getestet ([Geräte](manuales/equipos/README.md)).
- Beratungsstunden, Verkabelung, Backup-Internet und Support
  sind Annahmen ohne öffentliche Quelle: Hol mindestens drei Angebote ein.

## 10. Quellen und Abrufdatum

Alle abgerufen am **23. Dezember 2026**. Preise ohne MwSt., sofern die
Quelle nichts anderes angibt.

| Posten | Verwendeter Preis | Quelle |
|---|---|---|
| Wechselkurs USD | 19,9640 MXN pro USD (FIX, 22. Dez. 2026) | [banxico.org.mx, Wechselkurs FIX](https://www.banxico.org.mx/tipcamb/tipCamMIAction.do?idioma=sp) |
| Wechselkurs EUR | 21,3585 MXN pro EUR (22. Dez. 2026) | [banxico.org.mx, andere Währungen](https://www.banxico.org.mx/tipcamb/otrasDivAction.do?idioma=sp) |
| DigitalOcean Droplets | Basic 4 GiB/2 vCPU 24 USD; Basic 8 GiB/4 vCPU 48 USD; General Purpose 16 GiB/4 vCPU 126 USD; Backup +20 % wöchentlich oder +30 % täglich | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| DigitalOcean verwaltetes Postgres | Einzelknoten ab 15 USD; Hochverfügbarkeit ab 30 USD für den Knoten mit 2 GiB; jeder Standby-Knoten kostet so viel wie der primäre | [docs.digitalocean.com, PostgreSQL pricing](https://docs.digitalocean.com/products/databases/postgresql/details/pricing/) |
| Hetzner Cloud CCX | CCX13 43,99 EUR, CCX23 87,99 EUR, CCX33 141,49 EUR (Ashburn) | [hetzner.com/cloud/general-purpose](https://www.hetzner.com/cloud/general-purpose) |
| Hetzner Cloud CX23 | 5,99 EUR (Abruf für das README, 19. Dez. 2026) | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Hetzner AX42 (dediziert) | 99 EUR pro Monat + 49 EUR Einrichtung | [hetzner.com/dedicated-rootserver/ax42](https://hetzner.com/dedicated-rootserver/ax42) |
| Dell PowerEdge T160 | Ab 3.499 USD | [dell.com, PowerEdge T160](https://www.dell.com/en-us/shop/ipovw/poweredge-t160) |
| Backblaze B2 | 6,95 USD pro TB und Monat; Egress kostenlos bis zum Dreifachen der gespeicherten Menge | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Ubiquiti U7 Pro (Mexiko) | 4.680 MXN (5.157 mit Aufschlag bei Rechnung auf RFC, die mexikanische Steuernummer) | [mx.store.ui.com, U7 Pro](https://mx.store.ui.com/mx/en/products/u7-pro) |
| Ubiquiti Cloud Gateway Ultra (Mexiko) | 2.588 MXN (2.851 mit Aufschlag bei Rechnung auf RFC) | [mx.store.ui.com, UCG Ultra](https://mx.store.ui.com/mx/en/products/ucg-ultra) |
| Ubiquiti USW Lite 8 PoE | 109 USD | [store.ui.com, Lite 8 PoE](https://store.ui.com/products/usw-lite-8-poe) |
| Samsung Galaxy XCover7 Pro | 599,99 USD, entsperrt, 128 GB | [samsung.com/us, XCover7 Pro](https://www.samsung.com/us/business/smartphones/galaxy-xcover7-pro/buy) |
| Zebra TC22 | 1.529,24 USD; Service für 3 Jahre 372,13 bis 647,13 USD | [barcodesinc.com, TC22](https://www.barcodesinc.com/zebra/part-wlmt0-t22b6cbc2-na.htm) |
| Zebra ZD421 (neu, 203 dpi) | 789,96 USD | [barcodesinc.com, ZD421](https://www.barcodesinc.com/zebra/part-zd4a042-301x01ez.htm) |
| Zebra ZD420 generalüberholt | 311,99 USD, ein Jahr Garantie | [pcliquidations.com, ZD420](https://www.pcliquidations.com/p112478-zebra-zd420-usb-wifi) |
| Waage Ohaus Defender 3000 | 1.099 USD, RS-232 inklusive | [globalindustrial.com, Defender 3000](https://www.globalindustrial.com/p/defender153-3000-ntep-bench-scale-150-lb-x-002-lb) |
| RFID-Lesegerät Zebra FX9600 (4 Ports) | 1.479,97 USD | [barcodesinc.com, FX9600](https://www.barcodesinc.com/zebra/part-fx9600-42325a56-wr.htm) |
| USV APC Back-UPS Pro 1000 VA | 257 USD | [dell.com, Back-UPS Pro 1000](https://dell.com/en-us/shop/apc-back-ups-pro-br-ups-ac-120-v-600-watt-1000-va-usb-serial-output-connectors-10-black/apd/aa041414/power-cooling-data-center-infrastructure) |
| USV APC Smart-UPS 1500 VA | 732,99 USD | [cdw.com, SMT1500C](https://www.cdw.com/product/APC-Smart-UPS-1500VA-LCD-UPS/1934415) |
| Schlüssel YubiKey 5 NFC | 68,78 USD | [staples.com, YubiKey 5 NFC](https://www.staples.com/yubico-yubikey-5-nfc-security-key-usb-a-nfc-black-100870/product_IM1910J38) |
| Grafana Cloud | Kostenlos: 10.000 Serien, 50 GB Logs und 50 GB Traces, 14 Tage; Pro ab 19 USD pro Monat | [grafana.com, pricing](https://grafana.com/products/cloud/pricing/) |
| Amazon SES | 0,10 USD pro tausend E-Mails (ohne Tarif, ohne Mindestbetrag) | [aws.amazon.com/ses/pricing](https://aws.amazon.com/ses/pricing/) |
| Domain | Großhandelspreis der Registrierungsstelle, ohne Aufschlag bei Verlängerung | [cloudflare.com, .com-Domains](https://www.cloudflare.com/application-services/products/registrar/buy-com-domains) |
| Internettarife in Mexiko | Öffentliches Tarifregister | [tarifas.ift.org.mx](https://tarifas.ift.org.mx) |

Die Namen von Anbietern und Modellen sind Beispiele mit öffentlichem Preis, damit sich
rechnen lässt; dieses Projekt empfiehlt keinen davon und steht mit keinem in Verbindung.
Nimm das Gegenstück, das du mit Garantie in deiner Stadt bekommst.
