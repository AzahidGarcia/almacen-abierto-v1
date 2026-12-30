<!-- fuente: docs/manuales/accesibilidad.md 6471291243f7 -->
# Handbuch Barrierefreiheit

[Español](../../manuales/accesibilidad.md) · [English](../../en/manuales/accesibilidad.md) · [简体中文](../../zh-CN/manuales/accesibilidad.md) · [日本語](../../ja/manuales/accesibilidad.md) · [Português](../../pt-BR/manuales/accesibilidad.md) · **Deutsch**

Ziel von almacen-abierto ist **WCAG 2.2 Stufe AA** im Web und auf dem
RF-Handscanner. Dieses Handbuch zeigt, welche Bedienhilfen es gibt, wie du sie
einschaltest, wie sie getestet werden und was auf echten Geräten noch zu
prüfen ist.

Für wen: Lagerpersonal, Schichtleitung und alle, die die Installation
verwalten. Das Technische (Dateien und Tests) steht am Ende.

## 1. Wo du welche Hilfe einschaltest

```mermaid
flowchart LR
  A(["Mein Profil → Barrierefreiheit"]) --> B["Kontrast, Schrift, Animationen,<br/>Signalton, Vibration, Sprache, Sitzungshinweis"]
  B --> C["Sofort sichtbar"]
  C --> D{"Netz da?"}
  D -->|ja| E(["Für die Person gespeichert:<br/>folgt ihr auf jedes Gerät"])
  D -->|nein| F["Auf dem Gerät gespeichert"]
  F --> E
```

Fast alles findest du unter **Mein Profil → Barrierefreiheit** (Menü *Du → Mein
Profil* oder der Link „Bedienhilfen“ unten im Menü der Lagerhalle). Jede
Änderung ist sofort sichtbar und wird für die Person gespeichert: Sie folgt ihr
auf jeden Handscanner, jedes Handy und jeden Computer, an dem sie sich anmeldet.
Ohne Netz bleibt sie auf dem Gerät gespeichert und wird später hochgeladen.

| Hilfe | Wofür | Standard | So schaltest du sie ein |
|---|---|---|---|
| Kontrast | Hoher Kontrast hell (Schwarz auf Weiß) oder dunkel (Weiß und Gelb auf Schwarz), zusätzlich zu den Themen der Organisation. Dicke Rahmen, unterstrichene Links, sehr deutlicher Fokus. | Wie das Betriebssystem: Verlangt das Handy oder der Computer mehr Kontrast, schaltet er sich von selbst ein | Mein Profil → Barrierefreiheit → Kontrast |
| Schriftgröße | Vergrößert alle Schrift und alle Buttons bis aufs Doppelte, zusätzlich zur Größe, die die Organisation festgelegt hat. Berücksichtigt auch die Schriftgröße des Handys oder Browsers. | 100 % | Mein Profil → Barrierefreiheit → Schriftgröße |
| Animationen ausschalten | Keine Übergänge, keine Bewegung | Wie das Betriebssystem | Mein Profil → Barrierefreiheit |
| Signalton beim Scannen | Hoch und kurz = Scan in Ordnung. Zwei tiefe Töne = Fehler. Erkennbar, ohne auf den Bildschirm zu schauen. | An | Mein Profil → Barrierefreiheit → Handscanner: Ton und Vibration (mit Lautstärke und Test-Buttons) |
| Vibration | Kurz bei gutem Scan, dreimal bei Fehler | An | Gleiche Stelle. Safari auf dem iPhone lässt Webseiten nicht vibrieren: Dort gibt es nur den Ton |
| Sprache: Anweisung vorlesen | Jeder Schritt am Handscanner wird laut vorgelesen („Scanne den Lagerplatz A 01 02“) | Aus | Mein Profil → Barrierefreiheit → Handscanner: Sprache. Mit einstellbarem Tempo und Button „Stimme testen“ |
| Sprache: per Sprache bestätigen | Statt zu scannen die Prüfziffer des Lagerplatzes, die letzten 4 Stellen des Artikels, die Menge oder „fertig“ sagen | Aus. Erscheint nur, wenn der Browser zuhören kann | Gleiche Stelle |
| Sitzungshinweis | Warnt, bevor die Sitzung endet, und lässt dich per Button angemeldet bleiben | Was die Organisation festlegt (5 Minuten) | Mein Profil → Barrierefreiheit → Sitzungsdauer |

Wer administriert, legt für die ganze Organisation unter **Einstellungen** fest:

| Einstellung | Was sie tut | Standardwert |
|---|---|---|
| `security.session_hours` | Stunden, die eine Sitzung ab Anmeldung oder Verlängerung dauert (1 bis 24) | 12 (oder die Variable `SESSION_HOURS`) |
| `security.session_warning_minutes` | Minuten vor Ablauf, zu denen der Hinweis erscheint (1 bis 120). Jede Person kann einen anderen Wert wählen | 5 |

Eine Sitzung dauert nie länger als 7 Tage ab der Anmeldung, auch wenn sie oft
verlängert wird. Jede Verlängerung landet im Audit-Log (`auth.session_extend`).

## 2. RF-Handscanner

- **Eins nach dem anderen.** Jeder Schritt fragt nur eine Angabe ab. Das
  Eingabefeld bekommt den Fokus von selbst, so schreibt der Handscanner (der
  wie eine Tastatur arbeitet) dort hinein, ohne dass du den Bildschirm
  berührst.
- **Große Buttons.** Alles, was du am Handscanner antippst, misst mindestens
  44 × 44 px (WCAG verlangt 24; 44 ist unser Ziel für Handschuhe). Ein
  automatischer Test misst das.
- **Keine Pflichtgesten.** Du musst weder wischen noch zoomen noch lange
  drücken. Alles geht mit einem Tippen, mit der Tastatur oder mit einem
  Schalter (Switch).
- **Das Ergebnis wird angesagt.** „Erledigt.“, Hinweise und Fehler liest der
  Screenreader vor, sobald sie erscheinen (Fehler unterbrechen). Der Name des
  Felds enthält die Anweisung: „Eingabe: Scanne den Lagerplatz A-01“.
- **Fortschritt.** Die Fortschrittsleiste meldet dem Screenreader „Schritt 2
  von 4“.
- **Verbundene Geräte.** Oben am Handscanner steht, als Text und nicht nur als
  Farbe, welcher Scanner oder welche Waage verbunden ist (*Waage: 1.250 kg
  (stabil)*). Verbinden und Trennen werden angesagt; das Gewicht nicht (es
  ändert sich mehrmals pro Sekunde, und man würde sonst nichts anderes mehr
  hören). Was ein USB- oder Ringscanner liest, landet im selben Feld, mit
  demselben Signalton. Siehe
  [Ein Gerät verbinden](equipos/conectar-un-equipo.md).

### Pick-by-Voice

```mermaid
flowchart TD
  A(["Schritt am Handscanner"]) --> B["Wird laut vorgelesen"]
  B --> C{"Sprachbestätigung an und<br/>der Ablauf verlangt keinen Scan?"}
  C -->|nein| S["Wie immer scannen"]
  C -->|ja| D["Hört zu: Prüfziffer, letzte 4,<br/>Menge, fertig oder Option"]
  D --> E{"Passt es?"}
  E -->|ja| F(["Derselbe Befehl wie mit Scanner;<br/>der Server prüft genauso"])
  E -->|nein| G["Fehlerton und der Grund"]
  G --> D
  G -.-> S
  S --> F
  A -.->|Alt+R| B
```

1. Mein Profil → Barrierefreiheit → Handscanner: Sprache → setze das Häkchen
   bei „Jede Anweisung vorlesen“. Teste mit „Stimme testen“ und stell das
   Tempo ein.
2. Wenn der Browser zuhören kann, erscheint „Per Sprache bestätigen“. Setze das
   Häkchen.
3. Am Handscanner wird jeder Schritt von selbst vorgelesen. Danach hört er zu.
   Sag:
   - bei einem Lagerplatz: seine **Prüfziffer** (zwei Ziffern, gedruckt auf
     dem Regaletikett) oder den vollständigen Code;
   - bei einem Artikel, einer Charge oder einer Ladeeinheit: die **letzten 4
     Zeichen** oder den vollständigen Code;
   - bei einer Menge: die Zahl („zwölf“ oder „eins zwei“) oder **„fertig“**,
     um die Menge zu übernehmen, die die Aufgabe vorschlägt;
   - bei einer Auswahl (Grund, Zustand): den Namen der Option.
4. Passt es nicht, ertönt der Fehlerton und der Grund wird angesagt. Du kannst
   mit „Per Sprache bestätigen“ noch einmal sprechen oder einfach scannen.
5. **Alt+R** (oder der Button „Anweisung wiederholen“) liest den Schritt noch
   einmal vor.

Regeln, die sich mit der Sprache nicht ändern:

- Sprache ist nur ein anderer Weg, **dieselbe Angabe** einzugeben. Der Befehl,
  der beim Server ankommt, ist identisch, und der Server prüft ihn wie immer.
- Wo das Lager einen Scan verlangt (Variante mit `requireScan`), liest die
  Sprachführung die Anweisung vor, nimmt aber **keine** gesprochenen
  Bestätigungen an.
- **Prüfziffer.** Das sind zwei Ziffern, berechnet aus dem Code des
  Lagerplatzes (Funktion `checkDigits` in `apps/web/src/lib/voice.ts`). Du
  siehst sie unter **Lagerplätze** (Spalte `control_voz`), und sie stehen im
  CSV, damit du sie auf die Regaletiketten drucken kannst. Sie sind nicht
  geheim: Sie verhindern nur, dass jemand aus dem Gedächtnis bestätigt, ohne
  vor dem Lagerplatz zu stehen.
- **Datenschutz.** In Chrome, Edge und Android schickt die Spracherkennung das
  Audio meist an den Dienst des Browser-Herstellers. Wenn eure Richtlinie das
  nicht erlaubt, lass die Sprachbestätigung ausgeschaltet (das Vorlesen
  passiert auf dem Gerät selbst).

| Browser | Vorlesen | Per Sprache bestätigen |
|---|---|---|
| Chrome / Edge (Desktop und Android, auch RF-Terminals mit Android) | Ja | Ja |
| Safari (iPhone, iPad, Mac) | Ja | Ja in neueren Versionen; gibt es das nicht, erscheint die Option nicht |
| Firefox | Ja | Nein: Die Option erscheint nicht, und alles läuft weiter per Scan |

## 3. Tastatur, Schalter (Switch) und Fokus

```mermaid
flowchart LR
  A(["Neue Seite"]) --> B["Fokus auf den Titel"]
  B --> C["Erstes Tab: zum Inhalt springen"]
  C --> D["Tab zwischen Bedienelementen in Lesereihenfolge"]
  D --> E["Enter oder Leertaste lösen aus"]
  E --> F(["Der Schalter durchläuft dasselbe wie Tab"])
  D -.->|Sitzungshinweis| G["Alt+X: angemeldet bleiben"]
```

Alles lässt sich ohne Maus und ohne Touchscreen bedienen.

| Taste | Was sie tut |
|---|---|
| Tab / Umschalt+Tab | Nächstes / vorheriges Bedienelement, in der Reihenfolge, in der die Seite gelesen wird |
| Erstes Tab auf jeder Seite | „Zum Inhalt springen“: überspringt das Menü |
| Enter | Bestätigt die Eingabe (der Handscanner schickt es selbst); löst Links und Buttons aus |
| Leertaste | Löst den Button oder das Kontrollkästchen mit Fokus aus |
| Pfeiltasten | Bewegen sich in Listen, Leisten und Tabellen mit Fokus (lange Tabellen scrollen mit den Pfeiltasten) |
| Esc | Schließt das Handy-Menü und gibt den Fokus an den Menü-Button zurück |
| Alt+R | Handscanner: Anweisung wiederholen (Sprache und Screenreader) |
| Alt+X | Angemeldet bleiben, wenn der Sitzungshinweis erscheint |

Weitere Details:

- Der Fokus ist immer sichtbar: ein zweifarbiger Ring (dunkel und
  Akzentfarbe), der auf hellen und dunklen Hintergründen erkennbar ist. Die
  fixierte obere Leiste verdeckt das Element mit Fokus nicht.
- Beim Seitenwechsel springt der Fokus auf den Titel der neuen Seite.
- Die Tabellenköpfe sind Buttons: Sie sortieren mit Enter oder Leertaste, und
  der Screenreader sagt, ob auf- oder absteigend sortiert ist.
- Ist das Handy-Menü geschlossen, fallen seine Links aus der Tab-Reihenfolge.
- **Schalter (Switch).** Schaltersteuerungen (Schaltersteuerung in iOS,
  Schalterzugriff in Android) durchlaufen dieselben Bedienelemente wie Tab und
  lösen sie wie Enter aus; sie funktionieren also genauso.

## 4. Screenreader

| Screenreader | Plattform | Stand |
|---|---|---|
| NVDA | Windows, mit Chrome oder Firefox | Theoretisch geprüft (Rollen, Namen, Live-Regionen nach WAI-ARIA und axe). **Test mit einer Person, die ihn nutzt, steht noch aus.** |
| JAWS | Windows | Wie NVDA. **Test steht noch aus.** |
| VoiceOver | macOS (Safari) und iPhone/iPad | Theoretisch geprüft. **Test auf einem echten Gerät steht noch aus**, vor allem für den Sitzungshinweis und wiederholtes „Erledigt.“. |
| TalkBack | Android und RF-Terminals mit Android | Theoretisch geprüft. **Test auf einem echten RF-Terminal steht noch aus**, während der Handscanner ins Feld schreibt und TalkBack spricht. |
| Sprachausgabe | Windows | Nicht geprüft. |

Was angesagt wird:

- Das Ergebnis jedes Befehls am Handscanner („Erledigt.“, „Kein Empfang:
  Gespeichert …“, Fehler vom Server). Fehler: sofort. Alles andere: sobald der
  Screenreader mit dem fertig ist, was er gerade sagt.
- „Gelesen: X, das passt nicht zur Vorgabe“, „Hier musst du scannen, nicht
  tippen.“
- Der Hinweis, dass die Sitzung bald endet, die letzte Minute und „Sitzung
  verlängert bis …“.

## 5. Schrift, Zoom und Farben

- Alle Größen sind in `rem` angegeben: Sie berücksichtigen die Schriftgröße
  des Handys oder Browsers und Zoom bis 200 %, ohne Text abzuschneiden oder
  horizontales Scrollen zu erzeugen (ein automatischer Test prüft doppelte
  Schriftgröße am Handscanner und in Mein Profil).
- Der Sekundärtext (grau) wird so berechnet, dass er in keinem Thema unter
  4.5:1 gegenüber dem Hintergrund fällt. Früher lagen sechs der elf Themen
  zwischen 4.2 und 4.4:1.
- Die Seite Erscheinungsbild (Anpassen) hat schon gewarnt, wenn ein eigenes
  Thema unlesbar wird, und der Server lehnt Kontraste unter 4.5:1 ab.
- Windows im Systemmodus „Hoher Kontrast“: Die App nutzt die Systemfarben für
  den Fokus und die Fortschrittsleiste.
- Wenn du den persönlichen hohen Kontrast eingeschaltet hast, siehst du die
  Vorschau unter Anpassen → Erscheinungsbild mit deinem Kontrast, nicht mit
  dem Thema, das du gerade bearbeitest. Um ein Thema zu prüfen, stell Kontrast
  auf „Normal“.

## 6. So wird getestet

```mermaid
flowchart LR
  A(["Jede CI"]) --> B["axe WCAG 2.2 A und AA auf Seiten,<br/>Handscanner, hohem Kontrast und Assistent"]
  B --> C["44 px, Schrift auf 200 %,<br/>nur Tastatur, Sitzungshinweis"]
  C --> D{"Ernster oder kritischer Verstoß?"}
  D -->|ja und nicht in EXCEPCIONES| X(["CI rot"])
  D -->|nein| E(["Grün"])
  E -.->|axe sieht die Hälfte| F["Tests mit Menschen: Abschnitt 7"]
```

- **Automatisch (jede CI):** `apps/e2e/tests/accesibilidad.spec.ts` nutzt
  `@axe-core/playwright` (die axe-Engine von Deque) mit den Regeln von WCAG
  2.0, 2.1 und 2.2 A und AA. Der Test schlägt bei jedem Verstoß mit ernster
  oder kritischer Auswirkung fehl, und zwar auf: Anmeldung, Lagerhalle,
  Aufgaben, Bestand, Wareneingang, Aufträge, Wellen, Lagerplätze,
  Einstellungen, Anpassen, Audit-Log, Berichte, Rollen, Befehle, Mein Profil,
  dem Handscanner (Menü, Ablauf Umlagern und ein Fehler), dem Sitzungshinweis,
  den beiden Modi mit hohem Kontrast, der Seite Geräte und jedem Schritt des
  Assistenten „Ein Gerät verbinden“ (Karten, Frage mit Hilfe, Angaben mit
  Fehlern, Token und Waagentest). Außerdem misst er die 44 px am
  Handscanner, die Schrift auf 200 %, die vollständige Bedienung des
  Handscanners nur mit der Tastatur und den Sitzungshinweis mit „Angemeldet
  bleiben“.
- **Mit einem anderen Thema (Welle 6):** Dieselbe Prüfung läuft noch einmal
  mit einem „radikalen“ Thema (`docs/temas/radical.json`: dunkel,
  Schreibmaschinenschrift, eckige Ecken, eigenes CSS) auf den 14 Seiten, dem
  Handscanner und dem vollständigen Ablauf Umlagern, um zu zeigen, dass ein
  anderes Erscheinungsbild weder Abläufe noch Barrierefreiheit kaputt macht.
  Die Tests suchen Rollen, Beschriftungen und Texte, keine CSS-Klassen. Die
  Themenpakete durchlaufen einen Validator, der alles ablehnt, was diese
  Regeln verletzen würde: [Handbuch Themen](temas.md).
- **Erster Lauf in der CI (Welle 4):** axe fand Tabs ohne `role="tab"` unter
  Lagerplätze (und dasselbe Muster unter Regeln → Belegung). Das wurde in der
  App behoben: Jeder Tab sagt, welcher gerade offen ist (`aria-selected`). In
  derselben Prüfung bekam die Liste unter Befehle (die scrollt) den Fokus,
  jeder Befehl wurde ein Button, und die Vorschau unter Erscheinungsbild hat
  `role="group"`, damit ihr Name gültig ist.
- **Ausnahmen:** Wenn sich eine Regel noch nicht erfüllen lässt, kommt sie mit
  Begründung in die Liste `EXCEPCIONES` dieses Tests; sie erscheint als
  Anmerkung im Bericht jedes Laufs. Heute ist die Liste leer.
- **Server:** `apps/server/test/accesibilidad.test.ts` (Einstellungen pro
  Person, Validierung, Audit-Log, Dauer und Verlängerung der Sitzung, Grenze
  von 7 Tagen). **Web:** `apps/web/src/lib/voice.test.ts` (wie das Gesagte
  interpretiert wird) und `apps/web/src/lib/devices.test.ts` (Lesen von Waagen
  und HID-Scannern). Der Geräte-Assistent wird außerdem in
  `apps/e2e/tests/equipos.spec.ts` mit der Tastatur durchlaufen (der Fokus
  springt auf den Titel jedes Schritts und auf das erste Feld mit Fehler).
- axe findet rund die Hälfte der Barrierefreiheitsprobleme. Für den Rest
  braucht es Menschen: siehe Abschnitt 7.

## 7. Was in der echten Welt noch zu prüfen ist

- Je eine Person, die einen der Screenreader aus der Tabelle in Abschnitt 4
  nutzt, geht Wareneingang, Kommissionierung und Zählung durch.
- Echtes Android-RF-Terminal (Zebra, Honeywell oder ähnlich) mit Handschuhen,
  TalkBack und Signalton in einem lauten Lager. Prüfen, ob die Lautstärke
  reicht.
- Pick-by-Voice mit Staplerlärm und regionalen Akzenten; messen, wie viele
  gesprochene Bestätigungen beim ersten Mal verstanden werden.
- Die Prüfziffer auf die Regaletiketten drucken (heute steht sie auf der Seite
  Lagerplätze und in deren CSV; die ZPL-Vorlage für Lagerplatzetiketten
  enthält sie noch nicht).
- Screenreader mit dem Sitzungshinweis, während der Handscanner schreibt.
- Die Seiten, die nicht auf der axe-Liste stehen (zum Beispiel Eigene Regeln,
  Integrationen, Migration), wurden nur von Hand geprüft; es lohnt sich, sie
  aufzunehmen.

## 8. Für Entwicklerinnen und Entwickler

| Baustein | Datei |
|---|---|
| Einstellungen (Gerät und Server) | `apps/web/src/lib/a11y.ts` |
| Ansagen (`aria-live`-Regionen) | `apps/web/src/lib/announce.ts` |
| Sprache: vorlesen, zuhören, Prüfziffer | `apps/web/src/lib/voice.ts`, `apps/web/src/rf/VoiceAssist.tsx` |
| Sitzungshinweis | `apps/web/src/components/SessionTimer.tsx` |
| Seite mit den Einstellungen | `apps/web/src/components/AccessibilityPrefs.tsx` |
| Farben für hohen Kontrast und lesbarer Sekundärtext | `apps/web/src/lib/theme.ts`, `apps/web/src/styles.css` (Abschnitt „Accesibilidad“) |
| Befehl und Abfrage | `me.set_accessibility`, `view.my_accessibility` in `apps/server/src/modules/accessibility.ts` |
| Sitzung | `GET /api/auth/session`, `POST /api/auth/session/extend` in `apps/server/src/http/app.ts` |
| Spalte für die Einstellungen | Migration `150_accesibilidad.sql` (`wms.app_user.a11y_prefs`) |

Regeln für neue Seiten: jedes Feld mit `<label>` oder `aria-label`; Buttons
nur mit Icon bekommen `aria-label`; Hinweise mit `Notice` (ist schon eine
Live-Region); kein `px` für Schrift; vor dem Abschluss mit Tab testen; und die
Seite in der Barrierefreiheitsprüfung zu `PANTALLAS_ADMIN` hinzufügen.
