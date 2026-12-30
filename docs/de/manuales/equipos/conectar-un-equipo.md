<!-- fuente: docs/manuales/equipos/conectar-un-equipo.md 402bcea1753f -->
# Ein Gerät verbinden (Anleitung für alle, die nicht aus der Technik kommen)

[Español](../../../manuales/equipos/conectar-un-equipo.md) · [English](../../../en/manuales/equipos/conectar-un-equipo.md) · [简体中文](../../../zh-CN/manuales/equipos/conectar-un-equipo.md) · [日本語](../../../ja/manuales/equipos/conectar-un-equipo.md) · [Português](../../../pt-BR/manuales/equipos/conectar-un-equipo.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** Anleitung für alle, die nicht aus der Technik kommen: einen Scanner, Drucker, eine Waage, einen RFID-Leser, ein Förderband, Sprache, Lichter oder Roboter mit dem Assistenten **Gerät verbinden** in fünf Schritten anbinden, und was zu tun ist, wenn etwas schiefgeht.
- **Direkt zu:** [1. Bevor du anfängst](#1-bevor-du-anfängst) · [2. Schritt 1](#2-schritt-1-was-für-ein-gerät-ist-es) · [6. Testen](#6-schritt-5-testen) · [9. Wenn etwas nicht funktioniert](#9-was-tun-wenn-etwas-nicht-funktioniert) · [10. Sicherheit](#10-sicherheit-worauf-du-achten-musst)

Diese Anleitung erklärt, wie du einen Scanner, einen Etikettendrucker, eine
Waage, einen RFID-Leser, ein Förderband oder einen Sorter, ein Sprachsystem,
Kommissionierlichter oder Roboter mit dem Lager verbindest, mit dem
Assistenten **Gerät verbinden**. Du musst dich mit Netzwerken nicht
auskennen: Der Assistent fragt in einfachen Worten, und wenn du etwas nicht
weißt, gibt es die Option **Weiß ich nicht**, die dir sagt, wie du es
herausfindest.

Für den technischen Teil (Gateway installieren, Geräte-API, einen Adapter
schreiben) gibt es das [technische Standardhandbuch](../tecnico/estandar.md),
Abschnitt zu externen Geräten.

> Die Screenshots dieser Anleitung stehen noch aus. Jeder ist so markiert:
> **[Screenshot ausstehend: …]**, mit dem, was er zeigen soll.

## Inhalt

1. [Bevor du anfängst](#1-bevor-du-anfängst)
2. [Schritt 1: Was für ein Gerät ist es?](#2-schritt-1-was-für-ein-gerät-ist-es)
3. [Schritt 2: Wie wird es verbunden?](#3-schritt-2-wie-wird-es-verbunden)
4. [Schritt 3: Angaben zum Gerät](#4-schritt-3-angaben-zum-gerät)
5. [Schritt 4: Registrieren und das Token speichern](#5-schritt-4-registrieren-und-das-token-speichern)
6. [Schritt 5: Testen](#6-schritt-5-testen)
7. [Scanner oder Waage direkt am Handscanner oder Computer](#7-scanner-oder-waage-direkt-am-handscanner-oder-computer)
8. [Die Seite Geräte](#8-die-seite-geräte)
9. [Was tun, wenn etwas nicht funktioniert](#9-was-tun-wenn-etwas-nicht-funktioniert)
10. [Sicherheit: worauf du achten musst](#10-sicherheit-worauf-du-achten-musst)

---

## 1. Bevor du anfängst

Der ganze Assistent, von Anfang bis Ende:

```mermaid
flowchart TD
  A(["Daten → Geräte → Gerät verbinden"]) --> B["Schritt 1: Was für ein Gerät ist es?"]
  B --> C["Schritt 2: Eine oder zwei Fragen<br/>wählen die Verbindung"]
  C --> D["Schritt 3: Name, Code und<br/>Verbindungsdaten"]
  D --> E{"Angaben vollständig und richtig geschrieben?"}
  E -->|nein| D
  E -->|ja| F["Schritt 4: registrieren; das Token<br/>wird einmal angezeigt"]
  F --> G{"Wie wird es verbunden?"}
  G -->|direkt am Browser| H["Schritt 5: auf dieser Seite<br/>verbinden und testen"]
  G -->|mit Gateway| I["gateway.yaml und Token<br/>auf dem PC des Gateways einfügen"]
  G -->|API einer anderen Marke| J["Token und URL dem<br/>externen System geben"]
  I --> K["Schritt 5: Jetzt testen"]
  J --> K
  K --> L{"Ergebnis"}
  L -->|Fertig| M(["Verbunden"])
  L -->|niemand hat den Test abgeholt| N["Gateway, yaml und Token prüfen: 9"]
  L -->|Grund vom Gerät| O["Beheben: zum Beispiel<br/>keine Etiketten"]
  H --> M
  K -.->|Später testen| P(["Bleibt registriert;<br/>Test unter Geräte"])
```

- Du brauchst einen Benutzer, der **Geräte verbinden** darf (der
  Administrator darf das schon; andere Rollen bekommen die Berechtigung
  `device.register`).
- Halte das Gerät eingeschaltet und griffbereit. Ist es ein Netzwerkgerät
  (Drucker, RFID-Leser), halte sein **Konfigurationsblatt** bereit: Dort steht
  seine IP-Adresse.
- Wähle oben rechts das richtige Lager: Das Gerät wird in diesem Lager
  registriert.

So öffnest du den Assistenten: **Daten → Geräte → Gerät verbinden**.

**[Screenshot ausstehend: Menü mit Daten → Geräte und dem Button „Gerät verbinden“ oben rechts]**

## 2. Schritt 1: Was für ein Gerät ist es?

Wähle die Karte mit dem Bild deines Geräts und drück auf **Weiter**.

| Karte | Wofür |
|---|---|
| Scanner oder Handscanner | Liest Barcodes. |
| Etikettendrucker | Druckt Etiketten für Kartons, Paletten und Lagerplätze. |
| Waage | Wiegt Kartons oder Ware. |
| RFID-Leser | Liest viele Etiketten auf einmal, ohne Sichtkontakt. |
| Förderband oder Sorter | Bewegt Kartons und leitet sie auf ihre Bahn. |
| Pick-by-Voice | Ein Headset sagt, was zu tun ist, und hört auf die Antwort. |
| Lichter (Pick- oder Put-to-Light) | Ein Licht zeigt, wo und wie viele Stück du entnimmst oder ablegst. |
| Lagerroboter | Mobile Roboter (AMR oder AGV), die Ware transportieren. |
| Anderes Gerät | Etwas, das nicht in der Liste steht. |

Mit der Tastatur: **Tab** führt zu den Karten, die **Pfeiltasten** wechseln
die Karte, und ein weiteres **Tab** führt zu **Weiter**.

**[Screenshot ausstehend: Schritt 1 mit den neun Karten und „Etikettendrucker“ ausgewählt]**

## 3. Schritt 2: Wie wird es verbunden?

```mermaid
flowchart TD
  A(["Art des Geräts"]) --> B{"Welches?"}
  B -->|Scanner| C{"Schreibt er von selbst in ein Feld?"}
  C -->|ja| T(["Tastatur: nichts zu installieren"])
  C -->|nein| U["USB, Bluetooth, Netzwerk oder<br/>an einen anderen Computer"]
  B -->|Drucker| D{"Hat er eine IP?"}
  D -->|ja| R(["Netzwerk mit Gateway"])
  D -->|nein| S(["Kabel zum PC des Gateways"])
  D -->|weiß ich nicht| H["Konfigurationsblatt drucken"]
  H --> D
  B -->|Waage| E{"Per USB an diesem Computer?"}
  E -->|ja| N(["Direkt am Browser"])
  E -->|nein| R
  B -->|Sprache| F{"Im Handscanner?"}
  F -->|ja| P(["Mein Profil → Barrierefreiheit"])
  F -->|nein| Q(["API einer anderen Marke"])
  B -->|Roboter| G{"VDA 5050?"}
  G -->|ja| R
  G -->|nein| Q
  B -->|Förderband, Lichter oder RFID| R
```

Der Assistent stellt eine oder zwei Fragen und wählt anhand deiner Antworten
die Verbindungsart (das „Protokoll“). Am Ende sagt er dir in einem Satz, wie
es verbunden wird, zum Beispiel *Verbindung: Netzwerk (IP-Adresse).* Hast du
dich vertan, tippe auf **Antworten ändern**.

Die Fragen je nach Gerät:

| Gerät | Er fragt dich | Was mit deiner Antwort passiert |
|---|---|---|
| Scanner | Erscheint der Code beim Scannen von selbst in einem Textfeld? | **Ja**: Er arbeitet wie eine Tastatur, es muss nichts installiert werden. **Nein**: Er fragt, ob es über USB, Bluetooth, Netzwerk oder an einen anderen Computer geht. |
| Drucker | Hat er eine Netzwerkadresse (IP)? | **Ja**: Verbindung über das Netzwerk. **Nein**: per Kabel an einen Computer mit dem Gateway. **Weiß ich nicht**: Er sagt dir, wie du sein Konfigurationsblatt druckst. |
| Waage | Wie wird sie verbunden? | **USB an diesem Computer**: direkt am Browser. **Netzwerk** oder **Kabel an einen anderen Computer**: mit Gateway. |
| RFID-Leser | Hat er eine IP? Erwähnt sein Handbuch MQTT? | Netzwerk oder MQTT mit Gateway. |
| Förderband oder Sorter | Leitet es Kartons auf Bahnen? Wie spricht seine Steuerung (SPS)? | Die zweite Frage ist für die Technik des Förderbands: OPC UA, Modbus oder MQTT. |
| Sprache | Im Handscanner oder mit einem System einer anderen Marke? | **Im Handscanner**: Es muss nichts registriert werden (wird unter Mein Profil → Barrierefreiheit eingeschaltet). **Andere Marke**: Verbindung über API. |
| Lichter | Über MQTT, Modbus oder anders? | Mit Gateway. |
| Roboter | Spricht sein System VDA 5050? | **Ja**: VDA 5050 mit Gateway. **Nein**: über seine eigene API. |

**[Screenshot ausstehend: Schritt 2 beim Drucker mit der Frage „Hat der Drucker eine Netzwerkadresse (IP)?“ und geöffneter Hilfe zu „Weiß ich nicht“]**

**[Screenshot ausstehend: Schritt 2 mit dem Satz „Verbindung: Netzwerk (IP-Adresse).“ und dem Hinweis, dass das Gateway nötig ist]**

## 4. Schritt 3: Angaben zum Gerät

Er fragt immer zwei Angaben ab:

- **Name**: zum Wiedererkennen, zum Beispiel *Drucker Packplatz 1*.
- **Code**: kurz und eindeutig, zum Beispiel *IMP-01*. Der Assistent schlägt
  einen vor.

Und je nach Verbindung eine oder zwei weitere:

| Verbindung | Was du eingibst | Beispiel |
|---|---|---|
| Netzwerk (IP) | IP-Adresse und Port | 192.168.1.50 und 9100 (Drucker nutzen fast immer 9100) |
| Kabel an einen anderen Computer | Port und Baudrate | COM3 oder /dev/ttyUSB0, 9600 |
| USB direkt (Waage) | Baudrate | 9600 (die häufigste) |
| MQTT oder VDA 5050 | Adresse des MQTT-Servers und Topic (optional) | mqtt://192.168.1.30:1883 |
| SPS über OPC UA | Adresse | opc.tcp://192.168.1.20:4840 |
| Externes System über API | Adresse des Systems (optional) | https://flota.ejemplo.local |

Fehlt etwas oder ist es falsch geschrieben, wird das Feld beim Drücken auf
**Weiter** rot markiert, der Cursor springt zum ersten, das korrigiert werden
muss, und darunter steht, was hineingehört. Hier werden keine Passwörter
eingegeben: nur Verbindungsdaten.

**[Screenshot ausstehend: Schritt 3 mit rot markiertem Feld „IP-Adresse“ und seiner Meldung]**

## 5. Schritt 4: Registrieren und das Token speichern

Drück auf **Gerät registrieren**. Das Lager gibt dir das **Token** des Geräts:
einen langen Schlüssel, mit dem das Gerät mit dem Lager spricht.

- **Es wird nur einmal angezeigt.** Drück auf **Kopieren** und füg es dort
  ein, wo du es übergibst (im Gateway oder im System des Lieferanten). Das
  Lager speichert nur einen Fingerabdruck des Tokens, nicht das Token selbst:
  Niemand kann es noch einmal sehen.
- Verlierst du es, ist das nicht schlimm: Nutze unter **Geräte** die Funktion
  **Token erneuern** und trag das neue ein. Das alte gilt ab diesem Moment
  nicht mehr.

Wie es weitergeht, hängt von der Verbindung ab:

- **Direkt am Browser** (Scanner als Tastatur, USB- oder Ringscanner,
  USB-Waage): Es muss nichts installiert werden. Das Token bleibt in einem
  aufklappbaren Bereich, falls du es eines Tages mit Gateway verbindest.
- **Mit Gateway** (Netzwerk, Kabel an einen anderen Computer, MQTT, SPS,
  VDA 5050): Der Assistent zeigt vier kurze Schritte, fertig zum Kopieren:
  1. Installiere das Gateway auf einem Computer neben dem Gerät oder im selben
     Netz, der eingeschaltet bleibt (die Schritte für die IT stehen im
     [Handbuch Geräte, Abschnitt 3](README.md#3-das-gateway-als-dienst-installieren)).
  2. Speichere den angezeigten Text als `gateway.yaml`. Er enthält schon die
     Adresse des Lagers (`servidor.url`), den Code des Geräts (`codigo`), den
     Namen der Variable, in die das Token kommt (`token_env`, zum Beispiel
     `ALMACEN_TOKEN_IMP_01`), und den Adapter mit der IP, dem Port oder dem
     Kabel, das du eingegeben hast. **Das Token gehört nicht in diese Datei**:
     Das Gateway startet nicht, wenn es dort eines findet.
  3. Leg das kopierte Token in dieser Variable auf dem Computer des Gateways
     ab (der Assistent zeigt, wie das unter Linux und Windows geht).
  4. Prüf es mit `--check` und starte es; wenn es „verbunden“ meldet, geh
     zurück zum Assistenten und teste.
  Ein Gateway kann mehrere Geräte bedienen: Jedes hat seinen Block unter
  `equipos:` und seine eigene Variable mit seinem Token. Bei Förderbändern und
  Sortern mit SPS und bei Robotern sagt der Assistent, was noch mit der Person
  zu klären ist, die das Gerät programmiert hat
  ([Automatisierung](automatizacion.md)).
- **System einer anderen Marke über API** (Sprache, Roboter mit eigener API):
  Gib dem Lieferanten die Adresse des Lagers, den Code und das Token. Er soll
  das Token als Geheimnis speichern, nie in einer unverschlüsselten E-Mail.

**[Screenshot ausstehend: Schritt 4 mit dem Token, dem Button Kopieren, dem Hinweis „nur einmal“ und den Anweisungen für das Gateway]**

## 6. Schritt 5: Testen

Der Assistent testet das Gerät und sagt dir **Fertig** oder was du prüfen
musst.

| Gerät | So wird getestet |
|---|---|
| Scanner als Tastatur | Du scannst einen Code in das Feld. Wurde er von Hand getippt oder fehlt am Ende das Enter, sagt er dir das. |
| USB- oder Ringscanner | Du drückst auf **USB-Scanner verbinden** oder **Ringscanner suchen**, wählst das Gerät im Browserfenster und scannst etwas. |
| USB-Waage | Du drückst auf **Waage verbinden**, wählst sie aus und legst etwas darauf. Das Gewicht erscheint (zum Beispiel *1.250 kg*). |
| Drucker | Du drückst auf **Jetzt testen**: Das Gateway fragt den Drucker nach seinem Status (es druckt nichts). Hat er Etiketten, Farbband und ist die Klappe zu, sagt er **Fertig**; sonst sagt er, was fehlt (zum Beispiel „keine Etiketten“). |
| Scanner, Waage oder RFID mit Gateway | **Jetzt testen** prüft, ob es antwortet, und bittet dich dann zu scannen, zu wiegen oder ein Etikett hinzuhalten. Wartet bis zu einer Minute. |
| Förderband, Lichter, Roboter, externe Sprache | **Jetzt testen** prüft, ob es antwortet. |

Der Test wartet bis zu 10 Sekunden auf die Antwort des Geräts. Ist das Gateway
nicht eingeschaltet, sagt er, dass **niemand den Test abgeholt hat**, und was
zu prüfen ist.

Hast du das Gateway noch nicht installiert, tippe auf **Später testen**: Das
Gerät bleibt registriert, und du testest es später unter **Geräte → Ansehen →
Testen**.

**[Screenshot ausstehend: Schritt 5 bei der Waage mit „Fertig: Die Waage zeigt 1.250 kg.“]**

**[Screenshot ausstehend: Schritt 5 beim Drucker mit „Noch nicht.“ und der Liste dessen, was zu prüfen ist]**

## 7. Scanner oder Waage direkt am Handscanner oder Computer

```mermaid
flowchart LR
  A(["Lagerhalle oder Packen → Scanner<br/>oder Waage verbinden"]) --> B{"Chrome oder Edge?"}
  B -->|nein: Safari| X(["Geht nicht: Scanner im<br/>Tastaturmodus nutzen"])
  B -->|ja| C["USB, Ring oder Waage<br/>im Browserfenster wählen"]
  C --> D(["Oben: verbunden oder das Gewicht;<br/>Gelesenes landet im selben Feld"])
  D -.->|wird getrennt| E["Hinweis auf dem Bildschirm und<br/>an den Screenreader"]
```

Für einen USB-Scanner, einen Ringscanner oder eine Waage an der Seite, an der
du arbeitest, brauchst du den Assistenten nicht:

1. Öffne in der **Lagerhalle** (Handscanner) oder unter **Packen** den Punkt
   **Scanner oder Waage mit dieser Seite verbinden**.
2. Tippe auf **USB-Scanner**, **Ringscanner (Bluetooth)** oder **USB-Waage**
   und wähle das Gerät im Browserfenster. Bei der Waage wählst du vorher die
   Baudrate (wenn du sie nicht kennst: 9600).
3. Oben erscheint, was verbunden ist, zum Beispiel *USB-Scanner: verbunden*
   oder *Waage: 1.250 kg (stabil)*.

Gut zu wissen:

- **Funktioniert in Chrome und Edge** (Computer und Android). Safari (iPhone,
  iPad) und Firefox erlauben es nicht; stell den Scanner dort auf
  **Tastaturmodus**, dann funktioniert es genauso. Kann der Browser es nicht,
  sagt die Seite das und bietet diese Möglichkeit an.
- **Die Berechtigung wird gespeichert.** Wenn du die App in diesem Browser das
  nächste Mal öffnest, verbinden sich USB-Scanner und Waage von selbst (wenn
  sie eingesteckt sind). Der Bluetooth-Ring wird per Button neu verbunden.
- **Der Scanner schreibt ins selbe Feld** wie immer: Was er liest, erscheint
  im Schritt am Handscanner, als wäre es ein Handscanner im Tastaturmodus, mit
  seinem Signalton.
- **Die Waage beim Packen**: Hast du beim Schließen des Kartons das Feld
  **Gewicht des Kartons** leer gelassen, wird das Gewicht der Waage verwendet
  (nur wenn es stabil ist). Das Lager vergleicht es mit dem erwarteten Gewicht
  und meldet, wenn es nicht passt. Du kannst auch auf **Gewicht der Waage
  übernehmen** tippen oder es von Hand eingeben.
- Wird die Verbindung getrennt, meldet die Seite das (auch dem Screenreader),
  und du kannst im Tastaturmodus oder mit von Hand eingegebenem Gewicht
  weiterarbeiten.

**[Screenshot ausstehend: Handscanner mit der Anzeige „Waage: 1.250 kg (stabil)“ oben und geöffnetem Verbindungsbereich]**

**[Screenshot ausstehend: Packen mit dem Feld „Gewicht des Kartons“ und dem Text „Die Waage zeigt 1.250 kg“]**

## 8. Die Seite Geräte

**Daten → Geräte** zeigt alle Geräte des Lagers mit:

- **Status**: *Verbunden* (hat in den letzten 2 Minuten ein Signal gesendet),
  *Kein Signal*, *Im Browser* (wird an jedem Handscanner oder Computer
  verbunden, sendet kein Signal an den Server) oder *Archiviert*.
- **Letztes Signal**: wie lange es her ist, dass man von ihm gehört hat.
- Oben die Zusammenfassung: wie viele verbunden, ohne Signal und im Browser.

Die Liste aktualisiert sich alle 30 Sekunden von selbst. Wie jede Tabelle im
System hat sie eine Suche, CSV-Export und gespeicherte Ansichten.

Tippst du bei einem Gerät auf **Ansehen**, öffnen sich die Details:

- **Testen**: schickt einen Test und sagt, ob und wie schnell es geantwortet
  hat, oder was zu prüfen ist.
- **Token erneuern**: erzeugt ein neues (wird nur einmal angezeigt), und das
  alte gilt nicht mehr.
- **Archivieren**: fragt nach dem Grund. Das Gerät wird nicht mehr verwendet,
  aber seine Historie bleibt erhalten (nichts wird gelöscht).
- **Letzte Aktivität**: was das Gerät gesendet hat (Scans, Gewichte,
  Lesungen) und was von ihm verlangt wurde (drucken, ausschleusen, Licht
  einschalten), mit dem Ergebnis.

**[Screenshot ausstehend: Geräte mit drei Geräten (eins verbunden, eins ohne Signal, eins im Browser)]**

**[Screenshot ausstehend: Details eines Druckers mit Testen, Token erneuern, Archivieren und seiner Aktivität]**

## 9. Was tun, wenn etwas nicht funktioniert

```mermaid
flowchart TD
  A(["Etwas funktioniert nicht"]) --> B{"Was steht da?"}
  B -->|kann sich nicht direkt verbinden| C["Chrome oder Edge, oder Tastaturmodus"]
  B -->|wurde von Hand getippt| D["Tastaturmodus mit Enter-Suffix"]
  B -->|Waage sendet kein Gewicht| E["Baudrate und Dauerbetrieb"]
  B -->|niemand hat den Test abgeholt| F["PC des Gateways an, yaml<br/>mit dem Code und Token in seiner Variable"]
  B -->|Grund vom Gerät| G["Eingeschaltet, selbes Netz, richtige IP;<br/>beim Drucker, was fehlt"]
  C --> H(["Noch einmal testen"])
  D --> H
  E --> H
  F --> H
  G --> H
```

| Was du siehst | Was du prüfen solltest |
|---|---|
| *Dieser Browser kann sich nicht direkt mit USB- oder Bluetooth-Geräten verbinden* | Nutze Chrome oder Edge, oder stell den Scanner auf Tastaturmodus. |
| *Das sieht nach Tippen von Hand aus* beim Testen eines Scanners | Dass er im Tastaturmodus (USB HID keyboard) mit Enter-Suffix (CR) läuft. Die Codes zum Einstellen stehen im Handbuch des Scanners. |
| *Die Waage sendet kein Gewicht* | Die Baudrate (versuche 9600 oder den Wert aus ihrem Handbuch) und ob die Waage dauerhaft sendet oder auf „Drucken“ steht. |
| *Dieser Ringscanner hat keinen seriellen Bluetooth-Anschluss* | Kopple ihn in den Bluetooth-Einstellungen des Geräts: Er läuft dann im Tastaturmodus. |
| *Noch nicht* und *niemand hat den Test abgeholt* | Ob der Computer des Gateways eingeschaltet und das Gateway gestartet ist; ob seine `gateway.yaml` den Code dieses Geräts enthält und die Variable aus `token_env` sein Token; ob `--check` kein FALLA (Fehler) meldet. |
| *Noch nicht* mit einem Grund vom Gerät | Ob das Gerät eingeschaltet und im selben Netz ist und die IP stimmt. Bei einem Drucker sagt der Grund, was fehlt (*keine Etiketten*, *Druckkopf offen*, *kein Farbband*, *pausiert*). |
| Der Drucker sagte *Fertig*, aber bei der Arbeit kommen keine Etiketten | Ob der Drucker auf ZPL steht (fast alle Etikettendrucker können das; bei manchen muss man es im Menü umstellen) und ob er der gewählte Drucker für diesen Tisch oder dieses Lager ist (Handbuch für Administration, 13.3). |
| *Innerhalb einer Minute ist nichts angekommen.* | Dass du scannst, wiegst oder das Etikett hinhältst, solange *Warten auf den Scan oder Messwert…* angezeigt wird; dass das Gateway läuft. |
| Ein Gerät steht unter Geräte auf *Kein Signal* | Dasselbe wie oben. Wurde das Gerät entfernt, archiviere es. |

Bleibt es gleich, bitte die IT um Hilfe und nenn ihr den **technischen
Grund**, der unter der Liste steht.

## 10. Sicherheit: worauf du achten musst

- **Das Token ist wie ein Schlüssel.** Wer es hat, kann im Namen dieses Geräts
  Scans oder Gewichte senden. Schick es nicht per Chat oder unverschlüsselter
  E-Mail; wenn du glaubst, dass jemand es gesehen hat, **erneuere das Token**.
- **Jedes Gerät hat sein eigenes.** Geht eins verloren oder wird gestohlen,
  wird nur dieses archiviert oder erneuert.
- **Alles wird protokolliert**: wer jedes Gerät registriert, getestet,
  erneuert oder archiviert hat, und jeder Scan, jedes Gewicht und jeder Befehl
  mit seinem Ergebnis.
- Im Assistenten werden nie Passwörter des Geräts oder des WLANs eingegeben:
  nur Verbindungsdaten (IP, Port, Baudrate).
