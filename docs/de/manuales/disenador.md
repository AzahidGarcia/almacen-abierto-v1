<!-- fuente: docs/manuales/disenador.md 2f3eae2d3eef -->
# Designer für Abläufe und Prozesse

[Español](../../manuales/disenador.md) · [English](../../en/manuales/disenador.md) · [简体中文](../../zh-CN/manuales/disenador.md) · [日本語](../../ja/manuales/disenador.md) · [Português](../../pt-BR/manuales/disenador.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

## Auf einen Blick

- **Was es ist:** Handbuch zum Designer (`/disenador`): ohne Programmieren die Abläufe am RF-Handscanner und die Systemprozesse ändern, prüfen, als Entwurf speichern, veröffentlichen und auf eine Version zurücksetzen, mit einem Screenshot pro Funktion.
- **Direkt zu:** [1. Wer was darf](#1-wer-was-darf) · [2. Handscanner (RF)](#2-handscanner-rf-funktion-für-funktion) · [3. Zusammengesetzte Befehle und Texte](#3-zusammengesetzte-befehle-und-texte) · [4. Systemprozesse](#4-systemprozesse) · [7. Für die Technik](#7-für-die-technik)

Mit dem **Designer** (Menü **Ablauf-Designer**, Route `/disenador`) siehst und
änderst du ohne Programmieren, wie das System arbeitet:

- **Handscanner (RF)**: jeder Ablauf am Terminal der Bedienperson (Annehmen,
  Kommissionieren, Umlagern, Palette abschließen …) als Diagramm, dazu die
  **zusammengesetzten Befehle** (Makros) und die **Texte der Befehle**.
- **Systemprozesse**: die vollständigen Prozesse des Lagers (Wareneingang,
  Einlagerung, permanente Inventur, Kommissionierung und Versand, Nachschub,
  Retouren, Umlagerungen, Integrationen und Ereignisse) mit ihren Etappen.

Jede Änderung wird **vor dem Speichern geprüft**: Würde etwas den Ablauf
kaputt machen, zeigt die Prüfung das am Schritt mit dem Grund an und lässt
nicht speichern. Gespeichert wird ein **Entwurf**, der nichts ändert, bis er
**veröffentlicht** wird, und jede veröffentlichte Version lässt sich
**zurücksetzen**. Über die Oberfläche wird nie Code ausgeführt: Gespeichert
werden Daten, die der Server gegen die bestehenden Befehle prüft.

Dieses Handbuch geht Funktion für Funktion vor, mit einem Screenshot zu jeder.
Was jede Regel im Detail prüft, steht im
[Handbuch für Administration, 12.5](administracion/estandar.md#125-ablauf-designer-die-abläufe-des-handscanners-ansehen-und-ändern),
und die Gewohnheiten, um Änderungen einzuführen, ohne den Betrieb zu stören,
in der [bewährten Praxis](buenas-practicas.md).

> Die Screenshots stammen aus der Standarddemo (Lager ALI, erfundene Daten)
> am Desktop; es gibt sie auch für Tablet (ersetze in der Bildadresse
> `escritorio` durch `tableta`). Die CI nimmt sie bei jeder Änderung auf
> (`apps/e2e/capturas/asistente-disenador.capturas.ts`).

**Inhalt:** [1. Wer was darf](#1-wer-was-darf) ·
[2. Handscanner (RF), Funktion für Funktion](#2-handscanner-rf-funktion-für-funktion) ·
[3. Zusammengesetzte Befehle und Texte](#3-zusammengesetzte-befehle-und-texte) ·
[4. Systemprozesse](#4-systemprozesse) ·
[5. Mit dem Assistenten](#5-mit-dem-assistenten) ·
[6. Bewährte Praxis](#6-bewährte-praxis) ·
[7. Für die Technik](#7-für-die-technik)

---

## 1. Wer was darf

Die Berechtigungen kommen über die Rolle (Seite **Rollen und
Berechtigungen**). Mit den Standardrollen:

| Rolle | Was sie darf | Was sie NICHT darf |
|---|---|---|
| **Administration** (`*`) | Abläufe und Prozesse ansehen, prüfen, als Entwurf speichern, veröffentlichen und zurücksetzen; Makros und Befehlstexte anlegen | Etwas mit Fehlern veröffentlichen; einen physischen Scan entfernen, ohne den Grund einzutragen (landet im Audit-Log); Befehle in ein Makro packen, die löschen, archivieren, korrigieren oder eine Freigabe verlangen; Code schreiben |
| **Schichtleitung** und **Audit** (`view.*`) | Die Diagramme, die Versionen und die Dokumentation jedes Ablaufs ansehen | Prüfen, speichern, veröffentlichen oder zurücksetzen: Die Seite erscheint für sie **nur lesend**, mit dem Hinweis, welche Berechtigung sie anfordern müssen |
| **Lagerpersonal**, **Hof**, **Technischer Support** | Nichts im Designer (erscheint nicht in ihrem Menü) | Nutzen die veröffentlichten Abläufe am Handscanner |

Berechtigungen für den Handscanner: `view.flows` (ansehen), `flow.validate`
(prüfen), `flow.edit` (Entwurf speichern), `flow.publish` (veröffentlichen und
zurücksetzen). Makros: `macro.edit`, `macro.publish`, `macro.run`. Texte:
`command_text.publish`. Die Systemprozesse haben eigene Befehle `process.*`
mit denselben Regeln wie die des Handscanners (vollständige Liste in der
[Referenz der Berechtigungen](../../referencia/permisos.md)).

Wenn mehrere Personen entwerfen, aktiviere die Einstellung
`flows.publish_requires_approval`: Veröffentlichen und Zurücksetzen werden zu
Anfragen, die eine andere Person unter **Freigaben** freigibt.

## 2. Handscanner (RF), Funktion für Funktion

```mermaid
flowchart TD
  A(["Designer → Handscanner (RF)"]) --> B["Wähle einen Ablauf aus der Liste"]
  B --> C["Diagramm: Start, Seiten,<br/>Befehl und grüner Hinweis"]
  C --> D["Schritte hinzufügen, verschieben, einrichten oder entfernen"]
  D --> E["Automatische Prüfung<br/>(flow.validate)"]
  E --> F{"Gibt es Fehler?"}
  F -->|ja| G["Werden am Schritt angezeigt<br/>und verhindern das Speichern"]
  G --> D
  F -->|nein| H["Entwurf speichern<br/>(Handscanner ändert sich nicht)"]
  H --> I["Veröffentlichen<br/>(Handscanner nutzt ihn)"]
  I --> J["Versionen"]
  J -.->|etwas ging schief| K(["Zu dieser Version zurück<br/>oder zum Standard ab Werk"])
```

### 2.1 Liste der Abläufe

Wenn du den Designer öffnest, zeigt der Tab **Handscanner (RF)** links die
Liste **Abläufe**: jeden Ablauf mit seinem Icon, seiner Herkunft (**ab
Werk**, **der Organisation** oder **des Lagers**) und seiner veröffentlichten
Version oder seinem Entwurf. Oben wählst du, ob die Änderung für die **ganze
Organisation** oder **nur für das gewählte Lager** gilt (was für das Lager
gilt, hat Vorrang vor dem der Organisation, und das wiederum vor dem Standard
ab Werk).

![Liste der Abläufe am Handscanner](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-flujos.png?raw=true)

### 2.2 Das Diagramm

Tippe auf einen Ablauf (im Screenshot **Umlagern**), um sein Diagramm zu
sehen: von oben nach unten der Start, jede Seite mit dem, was sie abfragt
(Scan, Zahl, Text, Datum oder Auswahl), der Befehl, der am Ende gesendet wird,
und der grüne Hinweis. Unter jeder Seite steht, ob sie übersprungen werden
kann, ob sie nur unter einer Bedingung erscheint oder ob sie unter **Mehr
Angaben** liegt. Über dem Diagramm steht **Keine Probleme: Der Ablauf ist in
Ordnung.** oder die Liste dessen, was zu korrigieren ist. Das Diagramm kommt
aus derselben Logik, die den Handscanner antreibt: Was du siehst, passiert in
der Halle.

![Diagramm des Ablaufs Umlagern](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-diagrama.png?raw=true)

### 2.3 Einen Schritt hinzufügen

Zwischen zwei Schritten gibt es einen Button **+ Schritt hinzufügen**. Der
neue Schritt erscheint mit geöffnetem Formular **Schritt … einrichten**: Du
wählst das **Feld des Befehls** (die Liste zeigt, welche Pflicht sind), den
**Text, den die Person sieht**, die Art, ob er übersprungen werden kann, den
vorgeschlagenen Wert, wann er abgefragt wird, und seine Prüfung am
Handscanner. Solange das Feld im Befehl nicht existiert, markiert die Prüfung
das als Fehler.

![Neuer Schritt mit seinem Formular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-agregar-paso.png?raw=true)

### 2.4 Schritte verschieben

**↑ Nach oben** und **↓ Nach unten** ändern die Reihenfolge (du kannst den
Schritt auch ziehen). Mit der Tastatur: Tab bis zum Button und Enter; der
Fokus bleibt auf dem Schritt, und der Screenreader sagt seine neue Position
an. Im Screenshot ist „Scanne den Quell-Lagerplatz“ auf Schritt 2
nach unten gerutscht.

![Mit Nach unten verschobener Schritt](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-mover-pasos.png?raw=true)

### 2.5 Die Prüfung zeigt Kollisionen an

Jede Änderung wird beim Bearbeiten automatisch mit dem Server geprüft. Im
Screenshot wurde **Scanne den Ziel-Lagerplatz** aus dem Ablauf Umlagern
entfernt: Die Prüfung meldet, dass `inventory.move` `toLocationCode`
verlangt und kein Schritt es erfasst, dass dieser Scan eine physische Prüfung
war, und lässt **Entwurf speichern** deaktiviert. Jedes Problem hat einen Link
**Zu Schritt …**. **Änderungen verwerfen** lässt alles, wie es war.

![Prüfung mit einer Kollision](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true)

Was geprüft wird, mit Beispielen (Pflichtfelder, Typen, unerreichbare
Schritte, physische Scans, Anzahl der Schritte, eigene Regeln und Kollisionen
mit anderen Versionen oder mit Anpassen), steht in der Tabelle im
[Handbuch für Administration, 12.5](administracion/estandar.md#125-ablauf-designer-die-abläufe-des-handscanners-ansehen-und-ändern).

### 2.6 Entwurf speichern

Ist die Prüfung sauber, speichert **Entwurf speichern** eine neue Version,
**ohne den Handscanner zu ändern**. Im Screenshot wurde nur der Text des ersten
Schritts von **Palette abschließen** geändert; der Hinweis sagt **Erledigt.**,
die Liste markiert den Entwurf, und **Entwurf … veröffentlichen** wird aktiv.
Hat jemand anderes während deiner Bearbeitung eine andere Version gespeichert,
zeigt die Prüfung das an, damit ihr euch nicht gegenseitig überschreibt.

![Gespeicherter Entwurf](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-borrador.png?raw=true)

### 2.7 Veröffentlichen

**Entwurf … veröffentlichen** sorgt dafür, dass der Handscanner diese Version
nutzt, und erzeugt ihre Dokumentation neu (Tab **Dokumentation**). Hat die
Prüfung Hinweise hinterlassen, hakst du zuerst **Ich habe die … Hinweise
geprüft und bin einverstanden** an. Der Titel zeigt **Version …
veröffentlicht**, und der Ablauf gehört nun **der Organisation** (oder dem
Lager).

![Veröffentlichter Ablauf](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-publicar.png?raw=true)

### 2.8 Versionen und zurücksetzen

Der Tab **Versionen** listet jede Version mit Status, Notiz, Hinweisen und
Datum; nichts wird gelöscht. Trag den **Grund für das Zurückgehen** ein (landet
im Audit-Log) und nutze **Zu dieser zurück** bei einer alten Version oder
**Zurück zum Standard ab Werk (oder zu dem der Organisation)**, um die
veröffentlichte zurückzuziehen.

![Versionen mit eingetragenem Grund](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-versiones.png?raw=true)

Nach dem Zurücksetzen ist die veröffentlichte Version zurückgezogen, und der
Handscanner nutzt wieder den Standard ab Werk:

![Ablauf zurück auf Standard ab Werk](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-regresar.png?raw=true)

Weitere Tabs des Ablaufs: **Probelauf** (du gibst ein, was die Person
erfassen würde, und siehst, welche Seiten erscheinen und was der Server
antworten würde, ohne etwas zu speichern) und **Dokumentation** (die Seite des
heute aktiven Ablaufs, mit ihrem Mermaid-Diagramm, zum Kopieren in dein
Handbuch). Für alle, die nicht aus der Technik kommen, gibt es den
**Assistenten Schritt für Schritt** (welcher Ablauf, was du tun willst, die
Details und prüfen).

## 3. Zusammengesetzte Befehle und Texte

```mermaid
flowchart LR
  A(["Designer → Handscanner (RF)"]) --> B{"Was willst du?"}
  B -->|"Befehle verketten"| C["Zusammengesetzte Befehle"]
  C --> D["Code, Name, abgefragte Daten<br/>und Schritte mit ihren Feldern"]
  D --> E["Prüfen (macro.validate)"]
  E --> F["Entwurf speichern → Veröffentlichen → Ausführen<br/>(mit Probelauf)"]
  B -->|"Ändern, wie ein Befehl heißt"| G["Texte der Befehle"]
  G --> H["Bezeichnung, Beschreibung und Hilfe"]
  H --> I["Texte veröffentlichen"]
  I -.->|"wenn es nicht gefällt"| J(["Zurück zu den Texten ab Werk"])
```

### 3.1 Zusammengesetzte Befehle (Makros)

Ein Makro verkettet bestehende Befehle der Reihe nach in einer einzigen
Operation: Schlägt ein Schritt fehl, bleibt nichts halb erledigt. Jedes Feld
eines Schritts kommt aus einem **festen Wert**, aus einer **Angabe, die beim
Ausführen abgefragt wird**, oder aus **dem, was ein früherer Schritt
zurückgegeben hat**. **Prüfen** sagt, was fehlt und welche Berechtigungen die
ausführende Person braucht. Im Screenshot: `cerrar_tarima_medida`, ein
Schritt `lpn.close` mit festem Lager und der Palette als Angabe; die Prüfung
ergibt **Keine Probleme.** und weist darauf hin, dass die ausführende Person
`lpn.close` braucht.

![Geprüftes Makro](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-macros.png?raw=true)

Befehle, die löschen, archivieren, korrigieren oder eine Freigabe verlangen,
sind nicht erlaubt, ebenso wenig die der Administration. Für neue Logik
(Berechnungen, Bedingungen, Schleifen) muss programmiert werden: siehe das
[technische Handbuch](tecnico/estandar.md).

### 3.2 Texte der Befehle

Ändert, wie ein Befehl in der App heißt und erklärt wird (**Bezeichnung**,
**Beschreibung** und **Hilfe**; nur Text, ohne HTML oder Links). Was der Befehl
tut, ändert sich nicht. **Texte veröffentlichen** übernimmt sie, **Zurück zu
den Texten ab Werk** entfernt sie.

![Veröffentlichte Texte eines Befehls](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-textos.png?raw=true)

## 4. Systemprozesse

> [!NOTE]
> **Neu in Welle 8.** Dieser Teil beschreibt den Tab **Systemprozesse**
> anhand seines Seitenvertrags (Namen der Liste, Regionen und Buttons). Die
> genauen Regeln, die jeder Prozess prüft, stehen in der generierten Referenz
> der Befehle `process.validate`, `process.save_draft`, `process.publish` und
> `process.rollback` und der Abfragen `view.processes` und
> `view.process_versions` ([Referenz](../../referencia/README.md)). Ändert sich
> die Seite, werden dieser Abschnitt und seine Screenshots gemeinsam
> aktualisiert.

Der Tab **Systemprozesse** (oder die Adresse `/disenador?vista=procesos`)
zeichnet die vollständigen Prozesse des Lagers, nicht nur das, was am
Handscanner passiert. Er funktioniert wie der Handscanner: Es wird geprüft,
als Entwurf gespeichert, veröffentlicht und zurückgesetzt, mit denselben
Regeln und derselben Versionshistorie.

```mermaid
flowchart TD
  A(["Designer → Systemprozesse"]) --> B["Liste Prozesse:<br/>Wareneingang, Einlagerung, permanente Inventur,<br/>Kommissionierung und Versand, Nachschub, Retouren,<br/>Umlagerungen, Integrationen und Ereignisse"]
  B --> C["Diagramm des Prozesses"]
  C --> D["Schritte des Prozesses:<br/>Schritt hinzufügen, Nach oben, Nach unten, Entfernen"]
  D --> E["Prüfen"]
  E --> F{"Meldet die Prüfung Probleme?"}
  F -->|ja| D
  F -->|nein| G["Entwurf speichern"]
  G --> H["Veröffentlichen"]
  H -.->|etwas ging schief| I(["Zu einer Version zurückkehren"])
```

### 4.1 Liste der Prozesse

Links steht die Liste **Prozesse**. Wähle einen aus, um sein Diagramm zu
sehen.

![Liste der Systemprozesse](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-lista.png?raw=true)

### 4.2 Diagramm eines Prozesses

Die Region **Diagramm des Prozesses** zeichnet die Etappen der Reihe nach. Im
Screenshot **Wareneingang**.

![Diagramm des Prozesses Wareneingang](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true)

### 4.3 Eine Etappe hinzufügen

Im Bereich **Schritte des Prozesses** legt **Schritt hinzufügen** eine neue
Etappe an; **↑ Nach oben** und **↓ Nach unten** ordnen sie ein, und
**Entfernen** nimmt sie aus dem Entwurf.

![Neue Etappe im Prozess](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-agregar.png?raw=true)

### 4.4 Prüfung

**Prüfen** schickt den Prozess an den Server, und die Probleme erscheinen in
der Region **Prüfung**. Im Screenshot wurde eine unvollständige Etappe
hinzugefügt und auf **Prüfen** getippt: Was zu korrigieren ist, steht dort.
Solange es Fehler gibt, wird nicht veröffentlicht.

![Prüfung eines Prozesses mit einem Problem](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-revision.png?raw=true)

### 4.5 Speichern, veröffentlichen und zurücksetzen

**Entwurf speichern** speichert eine neue Version, ohne am Betrieb etwas zu
ändern; **Veröffentlichen** setzt sie in Kraft; **Zu einer Version
zurückkehren** geht auf eine frühere zurück. Im Screenshot wurde
**Retouren** unverändert veröffentlicht.

![Veröffentlichter Prozess](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-publicar.png?raw=true)

## 5. Mit dem Assistenten

Auch der [Assistent (Chatbot)](chatbot.md) entwirft Abläufe für den
Handscanner: Im Modus **Ablauf entwerfen** bittest du ihn um die Änderung
(„ändere den Ablauf move so, dass …“), er prüft sie mit demselben
`flow.validate` und schlägt dir, wenn sie fehlerfrei ist, per Button vor, sie
**als Entwurf zu speichern**. **Er veröffentlicht nie und setzt nie zurück**:
Das passiert hier unter Versionen. Mit dem Modus **Szenarien testen** prüfst
du in Test oder Entwicklung, ob sich ein neuer Ablauf oder eine neue Regel wie
erwartet verhält, bevor du sie veröffentlichst
([Anleitung mit Screenshots](chatbot.md#anleitung-mit-screenshots-jede-funktion-schritt-für-schritt)).

## 6. Bewährte Praxis

- **Zuerst in Test.** Entwirf, prüfe im Probelauf und veröffentliche in der
  Testumgebung; veröffentlichte Entwürfe reisen im Konfigurationspaket in die
  Produktion ([Umgebungen](ambientes.md)).
- **Eine Änderung nach der anderen**, mit einer Notiz, die sagt, warum.
- **Fang mit einem Lager an** und veröffentliche für die Organisation, wenn
  es eine Schicht lang in der Halle funktioniert hat.
- **Entferne keine physischen Scans**, außer du hast eine andere Möglichkeit,
  das Richtige zu prüfen.
- **Achte auf die Anzahl der Schritte**: Jede zusätzliche Seite kostet bei
  jeder Aufgabe Zeit.
- **Namen**: neue Abläufe `x_` + was sie tun (`x_mover_a_cuarentena`), Makros
  mit Verb und Objekt (`cerrar_tarima_medida`), Texte mit dem Verb am Anfang
  („Palette abschließen“).
- **Sag der Halle Bescheid**, bevor du eine Änderung veröffentlichst, die man
  am Handscanner sieht.

Der ganze Weg (Entwicklung → Test → Produktion, wer freigibt, Änderungsfenster
und die Checkliste) steht in der
[bewährten Praxis für Änderungen](buenas-practicas.md).

## 7. Für die Technik

- Seite: `apps/web/src/pages/Disenador.tsx` (und `DisenadorComandos.tsx`
  für Makros und Texte).
- Server: `apps/server/src/modules/flow-design.ts` (Prüfung),
  `flows.ts` (Befehle `flow.validate`, `flow.save_draft`, `flow.publish`,
  `flow.rollback`, `flow.rehearse`; Abfragen `view.flows`,
  `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`),
  `command-designs.ts` (Makros und Texte). Die Systemprozesse nutzen
  `process.*`, `view.processes` und `view.process_versions`.
- Versionen: Tabelle `wms.design_version` (Migration 260), eine Zeile pro
  Version; `kind` sagt, was es ist: `flow`, `macro` oder `command_text`, und
  seit Welle 8 `process` für die Systemprozesse. Die Definition einer Version
  ändert sich nie (nur ihr Status); Veröffentlichen zieht die vorherige
  zurück.
- Der Handscanner führt das Veröffentlichte mit derselben reinen Logik
  (`rf-engine.ts`) aus, mit der das Diagramm gezeichnet wird.
- Screenshots dieses Handbuchs: `apps/e2e/capturas/asistente-disenador.capturas.ts`
  (Liste der Namen in `recorrido.ts`, `CAPTURAS_DISENADOR`). Jede Größe
  veröffentlicht einen anderen Ablauf und setzt ihn am Ende auf den Standard
  ab Werk zurück.
