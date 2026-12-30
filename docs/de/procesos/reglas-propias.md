<!-- fuente: docs/procesos/reglas-propias.md dbd20e097089 -->
# Eigene Regeln: Recherche, Lücken und Stand

[Español](../../procesos/reglas-propias.md) · [English](../../en/procesos/reglas-propias.md) · [简体中文](../../zh-CN/procesos/reglas-propias.md) · [日本語](../../ja/procesos/reglas-propias.md) · [Português](../../pt-BR/procesos/reglas-propias.md) · **Deutsch**

Block: Engine für eigene Regeln. Der Projektinhaber wollte, dass sich das System
zusätzlich zu den vordefinierten Regeln „anpasst und flexibel für eigene
Regeln ist“, erklärt in den Handbüchern. Sein ursprünglicher Kritikpunkt an kommerziellen
WMS: Anpassungen an Seiten und Befehlen haben die Abläufe zerschossen.
Deshalb zielt das Design auf Regeln, die **mächtig sind, das System aber
nicht kaputt machen können**: deklarative Sprache mit geschlossenem Katalog, Simulation, die der
Lebenszyklus erzwingt, Versionen mit Rückkehr in einem Schritt und Schutzmechanismen, die eine
Regel nicht ausschalten kann.

Branch: `ola2-motor`. Tests: `apps/server/test/reglas-propias.test.ts` (28).
Engine: `apps/server/src/core/custom-rules.ts`; Sprache und Katalog:
`core/custom-rules-schema.ts`; Vorlagen: `core/custom-rule-templates.ts`;
Befehle: `modules/rules.ts`; Seite: `apps/web/src/pages/Reglas.tsx`;
Handbuch: `docs/manual-reglas-propias.md`.

Dieses Dokument wiederholt nicht die Recherche zu Lagerplätzen, Wareneingang oder Kommissionierung; es
stützt sich darauf (Kernregeln aus `location-rules.ts`, Einlagerung aus
`putaway.ts`/`putaway-rules.ts`, Zuteilung aus `outbound-core.ts`).

---

## 1. Prozesskatalog

### 1.1 Eine eigene Regel festlegen

**Was es ist.** Eine Richtlinie des Lagers, die das System nicht mitbringt und die
Daten kombiniert: zum Produkt (Klasse und ihre übergeordneten Klassen, Warengruppe, Gruppen, eigene Attribute,
Temperatur, Gefahr, kontrollpflichtig, Gewicht), zur Charge (MHD, Resttage),
zum Lagerplatz (Zone, Nutzung, physischer Typ, Gang, Ebene, Inhalt, was
darüber und darunter im selben Regal liegt), zum Mandanten, zum Kunden, zum Auftrag, zur
Menge, zur Uhrzeit und zum Tag und dazu, wer ausführt.

**Wer.** Die Lager- oder Qualitätsleitung fordert sie an; die Systemadministration
(oder die Implementierung) konfiguriert sie; die Schichtleitung schaut sie nach.

**Varianten, die man in der Halle sieht** (gruppiert nach der Stelle im Ablauf, an der
sie greifen müssen, denn eine Regel an der falschen Stelle wird entweder nicht eingehalten oder
stört):
- *Trennung und Verträglichkeit beim Einlagern*: Chemikalien nie über
  Lebensmitteln oder daneben (Hygienevorschrift zur Lagerung giftiger Stoffe);
  feuchte und trockene Ware getrennt; Allergene getrennt; Zerbrechliches nicht auf dem Boden;
  Mandanten, die sich kein Fach teilen; Höchstzahl verschiedener SKUs an einer
  Kommissionierfront.
- *Gesteuerte Einlagerung*: Schweres nach unten (Ergonomie), Schnelldreher nah ans Tor,
  hohe Ebenen für bestimmte Artikel ausschließen, eine Zone für einen Mandanten bevorzugen.
- *Verbrauchsfolge und Zuteilung*: FEFO mit Mindestrestlaufzeit bei Lieferung für einen bestimmten
  Kunden (vertragliche Anforderung von Handelsketten: Die Charge muss mit N Tagen ankommen),
  Kommissionierplatz vor Reserve bevorzugen, eine Zone ausschließen.
- *Prozessprüfungen*: Temperatur Pflicht bei der Annahme von Kühlware,
  doppelte Prüfung von Kontrollpflichtigem beim Kommissionieren, große oder Korrekturen außerhalb der
  Arbeitszeit mit Freigabe, Pflichtangabe beim Packen für einen Kunden.
- *Aufgabenverteilung*: Priorität für einen eiligen Kunden, Aufgaben mit
  Kontrollpflichtigem nur für eine Rolle, Aufgaben, die einer Arbeitszone zugewiesen werden.

**Was konfiguriert wird.** Andockpunkt, Bedingungen (alle / beliebige /
Negation, verschachtelbar), Aktionen aus einem geschlossenen Katalog pro Punkt, Geltungsbereich
(Organisation, Lager, Mandant, Zone), Priorität und Verhalten, wenn die Regel
fehlschlägt (ignorieren oder anhalten).

**Ausnahmen.**
- Feld existiert nicht, ist falsch geschrieben oder existiert an diesem Punkt nicht; Operator,
  der nicht zum Typ passt; Wert in falscher Form (Datum, Liste, Zahl);
  Aktion eines anderen Punkts; Meldung mit einem nicht existierenden Feld: wird beim
  Speichern mit der Liste der Probleme auf Spanisch abgewiesen.
- Riesige Regel oder tiefe Verschachtelung (aus Versehen oder Missbrauch): Grenzen von 16
  KB, 6 Ebenen, 60 Bedingungen und 10 Aktionen.
- Versuch, Code oder reguläre Ausdrücke einzuschleusen (`regex`, Funktionen):
  gibt es in der Sprache nicht; das strenge Schema weist es ab.
- Geltungsbereich außerhalb des eigenen (jemand mit nur einem Lager will eine Regel für
  die ganze Organisation): wird abgewiesen.

### 1.2 Testen und simulieren vor dem Aktivieren

**Was es ist.** Wissen, wen die Regel treffen würde, bevor sie in der Halle greift.

**Wer.** Wer sie konfiguriert und wer sie freigibt.

**Varianten.** Von Hand geschriebener Fall (Feldwerte); echte Stichprobe je nach
Punkt: letzte Bewegungen auf Lagerplätze, letzte Befehle des Prozesses,
jüngste Wareneingänge (Einlagerungsvorschlag mit und ohne Regel), offene Aufträge
(Zuteilung mit und ohne Regel) und offene Aufgaben (Priorität, Rolle oder
Zone, die sie bekämen). Dazu der Status *im Test*: Die Regel läuft im echten
Betrieb, meldet aber nur, was sie getan hätte, und schreibt es in ihr Protokoll.

**Ausnahmen.**
- Die Simulation darf nichts schreiben, auch wenn die Zuteilung Bestand
  reserviert: Alles läuft in einem *Savepoint*, der zurückgesetzt wird (wie bei
  `wave.preview`); getestet durch Zählen von Zuteilungen und Ereignissen vorher und nachher.
- Stichprobendaten mit dem *aktuellen* Inhalt der Lagerplätze (nicht dem
  historischen): Das steht in der Notiz zum Ergebnis.
- Eine Regel im Test, die blockieren würde, hält die Arbeit nicht an: Sie meldet nur.

### 1.3 Aktivieren, pausieren, archivieren

**Was es ist.** Lebenszyklus: Entwurf → im Test → aktiv → pausiert →
archiviert (und von archiviert zurück zu Entwurf).

**Wer.** Administration; die Aktivierung einer Regel, die blockiert, eine Freigabe verlangt oder
Daten verlangt, gibt eine andere Person frei (einstellbar mit
`rules.activation_requires_approval`).

**Ausnahmen.**
- Ungültiger Übergang (archiviert → aktiv): wird mit Meldung abgewiesen.
- Wer aktiviert, kann die eigene Anfrage nicht freigeben.
- Notfall: `rules.enabled = false` schaltet alle eigenen Regeln der
  Organisation aus, ohne jede einzeln anzufassen.

### 1.4 Mit Regeln in der Lagerhalle arbeiten

**Was es ist.** Was die Person sieht, wenn eine Regel greift.

**Varianten und Ausnahmen.**
- *Blockieren*: klare Meldung mit dem Code der Regel („… (regla SEG-QUIM)“);
  stabiler Fehlercode `rule_blocked` für Integrationen.
- *Warnen*: Die Arbeit läuft weiter; das Ergebnis des Befehls enthält `ruleWarnings`, und die
  Seite zeigt es als Warnung.
- *Angabe verlangen* (`rule_needs_data`): Das RF-Terminal fragt die Angabe ab und sendet erneut;
  per API wird mit `ruleData` erneut gesendet. Angabe stimmt nicht (falscher zweiter
  Scan): Es wird blockiert und ein neuer Scan verlangt.
- *Freigabe verlangen* (`rule_needs_approval`): Die Anfrage für den vollständigen Befehl
  wird unter Freigaben angelegt; nach der Freigabe wird er wie beantragt ausgeführt (mit den
  zusätzlichen Angaben). Im Probelauf (*Dry Run*) wird keine Anfrage angelegt: Es wird gewarnt.
- *Zählungen, Korrekturen und Stornierungen*: Keine eigene Regel blockiert sie
  (die Realität erfassen und menschliche Fehler rückgängig machen muss immer möglich
  sein).
- *Einlagerungsvorschlag ohne Platz*, weil die Regeln alles ausgeschlossen haben: Es wird kein
  Lagerplatz vorgeschlagen, der die Regel bricht; es greift der Überlauf des Kerns.

### 1.5 Eine Regel ändern und zu einer Version zurückkehren

**Was es ist.** Jede Änderung speichert eine neue, unveränderliche Version mit Notiz und Autor;
„zu dieser zurück“ legt eine neue Version an, die der gewählten gleicht.

**Ausnahmen.** Eine aktive, blockierende Regel zu bearbeiten verlangt dieselbe Freigabe
wie das Aktivieren; Versionen lassen sich weder bearbeiten noch löschen (das verhindert die
Datenbank).

### 1.6 Eine Regel, die fehlschlägt

**Was es ist.** Fehler bei der Auswertung (Regel im Code mit einem Fehler, Zeit abgelaufen,
ungültige vom Code zurückgegebene Aktion).

**Ausnahmen.** Wird im Protokoll der Regel mit Grund erfasst; je nach
Einstellung wird es ignoriert (die Arbeit läuft weiter) oder angehalten mit „konnte nicht ausgewertet werden …
lass sie prüfen“. Höchstzeit pro Punkt: `rules.eval_budget_ms`.

### 1.7 Regeln im Code (für Programmierer)

**Was es ist.** Für das, was die Sprache nicht schafft (zählen, summieren, Felder
vergleichen). Sie werden in der lokalen Schicht mit `registerCodeRule` registriert und nutzen die
gleichen Punkte, Aktionen und Schutzmechanismen. Echtes Beispiel: höchstens zwei verschiedene SKUs
pro Kommissionierplatz (`src/local/ejemplo-regla.ts`).

---

## 2. Öffentliche Quellen

Nur, um Prozesse und Risiken zu verstehen; nichts wurde kopiert.

1. Oracle Warehouse Management, *Rules Engine* (öffentlicher Implementierungsleitfaden): Regelarten (Einlagerung, Kommissionierung, Aufgabenart, Etikett), Einschränkungen, Sortierkriterien, Strategien, Gewicht oder Priorität und die Empfehlung, mit echten Volumen zu testen. https://docs.oracle.com/cd/E26401_01/doc.122/e48828/T210618T210921.htm
2. Washington Administrative Code 246-215-07200 (Lebensmittelrecht): Giftige Stoffe werden von Lebensmitteln getrennt und **nicht über** ihnen gelagert. Grundlage der Vorlage „Chemikalien über Lebensmitteln“. https://lawfilesext.leg.wa.gov/law/WAC/WAC%20246%20%20TITLE/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-07200.htm
3. Racklify, *How to check minimum remaining shelf life at retail delivery*: Mindestrestlaufzeit bei Lieferung als Anforderung des Käufers (Beispiel „90 Tage bei Annahme“) und Auswahl von Chargen mit Puffer. Grundlage von „Kunde mit FEFO und Mindesttagen“. https://racklify.com/encyclopedia/how-to-check-minimum-remaining-shelf-life-at-retail-delivery/
4. Minnesota Board of Pharmacy, Leitfaden zum Barcode-Scan beim Kommissionieren und Nachfüllen von Arzneimitteln (Scan an zwei oder mehr Punkten, unabhängige Doppelprüfung bei hohem Risiko). Grundlage von „Kontrollpflichtiges mit doppeltem Scan“. https://mn.gov/boards/assets/Guidance%20Concerning%20the%20Use%20of%20Medication%20Bar%20Code%20Scanning%20During%20Stocking%20of%20Automated%20Drug%20Distribution%20Systems%20in%20Hospitals_tcm21-308316.pdf
5. *A JSON DSL doesn't make your rules no-code* (DEV Community): Eine Regelsprache in JSON braucht Schema, Prüfung der Felder gegen einen Katalog, einen Auswerter mit geschlossenen Operatoren (nie `eval`), Versionen, Berechtigungen und getestete Rückkehr. Leitete die Prüfung beim Speichern. https://dev.to/snehasishkonger/a-json-dsl-doesnt-make-your-rules-no-code-it-just-moves-the-code-into-json-1fb5
6. json-logic-engine (GitHub): Referenz für logische Regeln in JSON mit geschlossenen Operatoren; übernommen wurde die Idee, nicht das Format. https://github.com/json-logic/json-logic-engine
7. SCMR, *Can AI help simplify put-away rule configuration in WMS?*: Die Konfiguration von Einlagerungsregeln gehört zum Teuersten an einer Implementierung. https://www.scmr.com/article/can-ai-help-simplify-put-away-rule-configuration-in-wms/Artificial_Intelligence

---

## 3. Lückenmatrix

Stand „vorher“ gegen den Basis-Branch (`fase-9`, 28560e6). Nachweis: Test in
`test/reglas-propias.test.ts`, sofern nicht anders angegeben.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Regeln ohne Programmieren (JSON mit geschlossenem Katalog) | fehlt | erfüllt | `rule.create`; „rechaza campos que no existen…“ |
| Prüfung beim Speichern mit Meldungen auf Spanisch | fehlt | erfüllt | „el comando rule.create explica los problemas…“ |
| Kein Code und kein Regex von Nutzern; Grenzen für Größe und Verschachtelung | fehlt | erfüllt | „rechaza código, expresiones y reglas demasiado grandes“ |
| Punkt: Bewegung auf einen Lagerplatz (blockieren / warnen / Freigabe / Angabe) | fehlt | erfüllt | „bloquea químico arriba de alimentos…“, „prioridad y conflictos“ |
| Inhalt des Lagerplatzes und Ebenen darüber/darunter als Bedingung | fehlt | erfüllt | `location.contents.*`, `location.below/above.classes` |
| Übergeordnete Klassen zählen (ALIM-SEC innerhalb von ALIM) | fehlt | erfüllt | „húmedos y secos no comparten ubicación“ |
| Punkt: Einlagerungsvorschlag (bevorzugen / ausschließen) | fehlt (nur Einstellungen für Zone und ABC) | erfüllt | „lo pesado se sugiere abajo…“ |
| Die Einlagerung meidet, was eine Bewegungsregel blockieren würde | fehlt | erfüllt | derselbe Test (NO-ESA) |
| Kein Platz wegen Regeln: schlägt nichts vor, was die Regel bricht | fehlt | erfüllt | derselbe Test (`toBeNull`) |
| Punkt: Zuteilungsreihenfolge (Verbrauchsfolge, Mindesttage, bevorzugen/ausschließen) pro Kunde | teilweise (Einstellung pro Mandant/Artikel, nicht pro Kunde) | erfüllt | „cliente con FEFO y 60 días mínimos“ |
| Punkt: Prüfungen bei der Annahme | fehlt | erfüllt | „al recibir refrigerado exige la temperatura“ |
| Punkt: Prüfungen bei Korrekturen (Freigabe) | teilweise (feste Schwelle im Kern) | erfüllt | „la regla propia pide aprobación aunque el núcleo no la pida“ |
| Punkt: Kommissionieren (doppelter Scan), Packen (Angabe beim Schließen des Kartons), Versenden (Blockieren pro Kunde) | fehlt | erfüllt | „doble escaneo al surtir, dato al cerrar caja y bloqueo al embarcar“ |
| Zusätzliche Angabe / zweiten Scan verlangen; Angabe stimmt nicht | fehlt | erfüllt | „pide un dato extra (segundo escaneo)…“, „la API responde qué dato falta“ |
| Von einer Regel verlangte Freigabe und Ausführung nach Freigabe | fehlt | erfüllt | „la regla propia pide aprobación…“ |
| Punkt: Aufgabenverteilung (Priorität, Rolle, Zone) | fehlt | erfüllt | „cambia la prioridad y reserva para un rol“ |
| task.next / task.claim beachten die reservierte Rolle | fehlt | erfüllt | derselbe Test |
| Simulation mit handgeschriebenem Fall | fehlt | erfüllt | „un caso escrito a mano y los últimos movimientos“ |
| Simulation gegen echte Daten (Bewegungen, Befehle, Wareneingänge, Aufträge, Aufgaben) ohne zu schreiben | fehlt | erfüllt | derselbe Test und „cliente con FEFO…“ (zählt Zuteilungen) |
| Status im Test (meldet und protokolliert nur) | fehlt | erfüllt | „en prueba solo advierte…“ |
| Unveränderliche Versionen und Rückkehr in einem Schritt | fehlt | erfüllt | „cada cambio es una versión…“ |
| Aktivieren einer blockierenden Regel verlangt Freigabe (einstellbar) | fehlt | erfüllt | „activar una regla que bloquea pide aprobación…“ |
| Ungültige Übergänge | fehlt | erfüllt | „archivada no puede pasar a activa“ |
| Ausdrückliche Priorität, „erlauben“ als Ausnahme, das Strengste gewinnt | fehlt | erfüllt | „la de menor número va primero…“ |
| Regel, die fehlschlägt: ignorieren oder anhalten | fehlt | erfüllt | „una regla de código que falla…“ |
| Höchstzeit für die Auswertung | fehlt | erfüllt | „respeta el tiempo máximo de evaluación“ |
| Ungültige, vom Code zurückgegebene Aktionen werden abgewiesen | fehlt | erfüllt | „lo que devuelve una regla de código pasa por el catálogo“ |
| Zählungen und Korrekturen nie blockiert | n/a | erfüllt | `movement.correct` im Trennungstest |
| Trennung nach Organisation und Geltungsbereich der anlegenden Person | teilweise (Kern) | erfüllt | „permisos, alcance y aislamiento por organización“ |
| Geltungsbereich pro Lager (und Mandant, Zone) | fehlt | erfüllt | „una regla con alcance de almacén no toca otro almacén“ |
| Hauptschalter | fehlt | erfüllt | „el interruptor general apaga todas las reglas“ |
| Nichts wird gelöscht (Regeln, Versionen, Protokoll) | n/a | erfüllt | `protect_table` + Trigger; Test für DELETE/UPDATE |
| Regeln in TypeScript in der lokalen Schicht, mit Beispiel und Test | teilweise (nur `extend` für Befehle) | erfüllt | „ejemplo: máximo 2 artículos distintos…“ |
| Gängige Vorlagen | fehlt | erfüllt (11) | „todas las plantillas producen reglas válidas“ |
| Seite: Liste, geführter Editor, JSON für Fortgeschrittene, Simulation, Verlauf, aktivieren/pausieren | fehlt | erfüllt | `apps/web/src/pages/Reglas.tsx`, Route `/reglas` |
| RF: Angabe der Regel abfragen und erneut senden | fehlt | erfüllt (ohne E2E-Test) | `apps/web/src/rf/RfRunner.tsx` |
| Handbuch mit Beispielen pro Branche | fehlt | erfüllt (Text; Screenshots offen) | `docs/manual-reglas-propias.md` |

---

## 4. Design, kurz gefasst

- **Sprache.** `{ when?, then[] }`; Blätter `{ field, op, value }`; Gruppen
  `all` / `any` / `not`. Felder aus einem Katalog mit Typ und den Punkten, an denen sie
  existieren; dynamische nur mit bekanntem Präfix und einfachem Namen
  (`item.attr.x`, `location.attr.x`, `input.x`, `data.x`). Geschlossene
  Operatoren; die Auswertung ist ein Vergleich, nie Code.
- **Lazy Facts.** Jedes Feld wird nur abgefragt, wenn eine Regel es nutzt, einmal
  pro Auswertung. Die aktiven Regeln werden einmal pro Transaktion gelesen.
- **Kombination.** Priorität aufsteigend; Schwere blockieren > Freigabe > Angabe > warnen;
  `allow` schneidet die folgenden ab; im Test wird nur gewarnt.
- **Simulation.** `AsyncLocalStorage` fügt die Kandidatenregel nur
  innerhalb des Aufrufs hinzu oder entfernt sie (für Einlagerung und Zuteilung), und ein Savepoint macht
  alles rückgängig; das Protokoll wird weder in der Simulation noch in Nur-Lese-Transaktionen
  geschrieben.
- **Freigaben.** Eine Regel, die eine Freigabe verlangt, wirft `RuleApprovalNeeded`;
  der Bus legt die Anfrage in einer neuen Transaktion an, und `approval.decide`
  führt mit `approvalId` (die Regel lässt es durch) und den `ruleData` aus.

### In gemeinsam genutzten Dateien ergänzte Zeilen (für die Integration)

- `core/inventory.ts` (`applyMovement`), nach `assertDestinationAllows`:
  `await applyLocationRules(ctx, { type, itemId, ownerId, lotId, qty, toLocationId, fromLocationId, status, warehouseId });` + sein Import.
- `core/putaway.ts` (`suggestPutaway`, erste Zeile von `firstAllowed`):
  `rows = await rankPutawayCandidates(db, orgId, { warehouseId, itemId, ownerId, lotId, qty, status }, rows);` + Import.
- `core/putaway-rules.ts` (`searchZones`): Aus `const list = [...rows];` wurde
  `const list = await rankPutawayCandidates(db, null, { warehouseId, itemId, lotId, qty }, [...rows]);` + Import.
- `modules/outbound-core.ts` (`allocateOrder`), vor `const portions = …`:
  `candidates.splice(0, candidates.length, ...(await applyAllocationRules(ctx, { orderId, warehouseId, ownerId, itemId, qty }, candidates)));` + Import.
- `core/bus.ts`: `ExecuteOptions.ruleData`; `ctx.ruleData`; nach `runLayers`
  `applyTaskAssignRules(ctx)` und `ruleWarnings` im Ergebnis; in `execute`
  `RuleApprovalNeeded` → `requestRuleApproval` (neue private Methode).
- `core/types.ts`: `CommandContext.ruleData?`.
- `http/app.ts`: Der Body von `/api/commands/:name` nimmt `ruleData` an
  (bereinigt mit `sanitizeRuleData`).
- `modules/security.ts` (`approval.decide`): liest `impact` und gibt
  `ruleData` beim Ausführen des Freigegebenen weiter.
- `modules/tasks.ts` (`task.next`): optionale Eingabe `workZone` und Filter nach
  `payload.requiredRole` / `payload.workZone`.
- `modules/index.ts`: `registerRules` am Ende von `coreModules`.
- Web: `App.tsx` (Route `/reglas` und Menüeintrag), `lib/api.ts`
  (`ruleData`), `components/ui.tsx` (`ruleWarnings` als Warnung),
  `rf/RfRunner.tsx` (Seite für die verlangte Angabe), E2E `pantallas.spec.ts`.
- Migration `120_reglas_propias.sql` (Tabellen `custom_rule`,
  `custom_rule_version`, `custom_rule_event`; Index `task_created`).

---

## 5. Offen für eine nächste Runde (ehrlich gesagt)

- **Warengruppen und Gruppen.** Der Block „Regeln“ dieser Welle modelliert sie gerade;
  hier lesen `item.family` und `item.groups` die Attribute `family`/`groups` des
  Artikels. Bei der Integration sollten sie die Tabellen lesen, die dieser Block anlegt (eine
  Änderung in `Facts.get`).
- **Screenshots im Handbuch** pro Branche: Text und JSON sind da; die
  Bilder fehlen (mit `apps/e2e` erzeugen, sobald die Demo Beispielregeln mitbringt).
  Playwright wurde hier nicht ausgeführt (keine Browser installiert, und Datenbank und
  Port für E2E werden geteilt).
- **Historische Fakten in der Simulation**: Es wird der aktuelle Inhalt der
  Lagerplätze genutzt, nicht der zum Datum der Bewegung.
- **Mehr Felder**: freie Maße des Lagerplatzes, Gesamtgewicht pro Ebene,
  Zeitfenster am Tor, Spediteur bei der Annahme, LPN und Behältertyp.
  Sie kommen in den Katalog und in `Facts.get`.
- **Geführter Editor** mit nur einer Ebene („alle“ oder „beliebige“); Verschachteltes wird
  im Modus für Fortgeschrittene geschrieben.
- **Hooks pro Prozess**: Die Prüfungen beim Packen und Versenden nutzen den
  allgemeinen Hook (Eingabe des Befehls); es fehlt, eigene Felder des
  Behälters (Gewicht beim Schließen, Kartontyp) und der Beladung (Kennzeichen, Plombe) bereitzustellen.
- **Rolle der Aufgabe bei der Zuteilung**: `task.assign` prüft die Rolle; `task.next`
  filtert danach; es fehlt, die Reservierung auf den Seiten Aufgaben und Personalleistung anzuzeigen.
- **Protokoll**: Die Ereignisse eines blockierten Vorgangs werden mit ihm zurückgerollt
  (es bleibt der Fehlereintrag des Befehls mit Meldung und Code der
  Regel); will man Blockierungen pro Regel zählen, müssen sie
  außerhalb der Transaktion geschrieben werden.
