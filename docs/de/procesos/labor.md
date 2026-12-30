<!-- fuente: docs/procesos/labor.md 4c12623ede83 -->
# Personalleistung: Zeitvorgaben, Leistung und indirekte Zeit

[Español](../../procesos/labor.md) · [English](../../en/procesos/labor.md) · [简体中文](../../zh-CN/procesos/labor.md) · [日本語](../../ja/procesos/labor.md) · [Português](../../pt-BR/procesos/labor.md) · **Deutsch**

Block: Hof, Tore und Personalleistung · Branch: `bloque-patio` · Code: `apps/server/src/modules/labor.ts` · Tests: `apps/server/test/labor.test.ts`

## Warum das wichtig ist

Personal ist in einem Distributionszentrum meist der größte Kostenblock. „Aufgaben pro Stunde“ zu zählen (was `view.productivity` schon tat) taugt nicht, um Personen zu vergleichen: 40 Stück von einem Lagerplatz zu kommissionieren wiegt nicht dasselbe wie 2 Stück von 5 Lagerplätzen. Ein System für Personalleistung vergleicht mit einer **Zeitvorgabe**: wie lange genau diese Aufgabe dauern sollte. So heißt 100 % „hat im erwarteten Tempo gearbeitet“, egal welche Aufgaben jemand bekommen hat, und die Schichtleitung kann mit Daten statt nach Eindruck schulen oder umverteilen.

## Rollen

| Rolle | Was sie tut | In almacen-abierto |
|---|---|---|
| Industrial Engineering / kontinuierliche Verbesserung | Legt Zeitvorgaben pro Aufgabenart fest und überprüft sie | `labor.standard_set`, `labor.standard_archive` (Schichtleitung) |
| Schichtleitung | Prüft die Leistung pro Person und Schicht, erfasst indirekte Zeit für Gruppen (Besprechungen), storniert fehlerhafte Erfassungen | `view.labor_performance`, `labor.indirect_log`, `labor.indirect_void` |
| Lagerpersonal / Rangierfahrer | Übernimmt Aufgaben (startet damit die eigene Zeit), erfasst die eigene indirekte Zeit | `task.claim`, `yard.move_claim`, `labor.indirect_start` / `stop` |

## Prozesskatalog

### 1. Zeitvorgaben pro Aufgabenart
- Zeitvorgabe = feste Sekunden pro Aufgabe + Sekunden pro Einheit + Sekunden pro besuchtem Lagerplatz, pro Lager und Aufgabenart (`putaway`, `pick`, `count`, `replenish`, `move`, `yard_move` und alle, die andere Module ergänzen).
- Eine Änderung schreibt die Vergangenheit nicht um: Die alte Zeitvorgabe wird archiviert, die neue gilt ab diesem Moment. Jede Aufgabe wird mit der Zeitvorgabe bewertet, die beim Abschluss galt.
- Echte Varianten, die noch offen sind: Zeitvorgabe pro Zone, pro Gerätetyp (Gabelstapler oder Hubwagen), pro Mengenbereich und Wegzeiten nach Entfernung.
- Ausnahmen: Aufgabenart ohne Zeitvorgabe (die Aufgabe zählt, fließt aber nicht in den Prozentwert ein und wird als „ohne Zeitvorgabe“ ausgewiesen); eine Zeitvorgabe entfernen, die es nicht gibt.

### 2. Tatsächliche Dauer der Aufgaben
- Beginn = wenn die Person die Aufgabe übernimmt (`task.claim`, `yard.move_claim`). Ende = wenn sie abgeschlossen wird.
- Ausnahmen:
  - Aufgabe bestätigt, ohne sie zu übernehmen (kein Beginn): Ihre Dauer wird ab der vorherigen Tätigkeit derselben Person in derselben Schicht geschätzt, mit Obergrenze (`labor.max_gap_minutes`). Sie wird als „geschätzt“ ausgewiesen.
  - Keine vorherige Tätigkeit: Die Aufgabe bleibt „ohne Zeit“ und fließt nicht in den Prozentwert ein, damit er nicht aufgebläht wird.
  - Aufgabe ohne Fortschritt zurückgegeben: Ihr Beginn wird gelöscht, damit er nicht der Person angerechnet wird, die sie danach übernimmt.

### 3. Schichten
- Schichten pro Lager mit lokaler Start- und Endzeit (`labor.shifts`); eine Schicht kann über Mitternacht gehen und zählt für den Tag, an dem sie begonnen hat.
- Ausnahme: Tätigkeit außerhalb jeder Schicht wird als „ohne Schicht“ gruppiert.

### 4. Indirekte Zeit
- Bezahlte Zeit, in der keine Aufgaben entstehen: Besprechung, Reinigung, Warten, Schulung, Wartung, Pause, Sonstiges (anpassbare Liste `labor.indirect_reasons`).
- Die Person startet und beendet sie selbst; die Schichtleitung kann sie nachträglich mit Beginn und Ende erfassen.
- Ausnahmen: Grund, den es nicht gibt, zwei gleichzeitig offen, sich überschneidende Einträge, Ende vor dem Beginn oder in der Zukunft, Erfassung bei der falschen Person (wird mit Grund storniert, nicht gelöscht).

### 5. Leistung pro Person und Schicht (Sicht der Schichtleitung)
- Pro Person, Schichtdatum und Schicht: Aufgaben, Einheiten, Lagerplätze, verdiente Minuten, tatsächliche Minuten, indirekte Minuten pro Grund, nicht erfasste Minuten (vom ersten bis zum letzten Eintrag alles, was weder Aufgabe noch indirekte Zeit ist) und **Leistung % = verdient ÷ tatsächlich** der Aufgaben mit Zeitvorgabe und Zeit.
- Aufschlüsselung nach Aufgabenart mit eigenem Prozentwert.
- Seite `Labor` (`/labor`): Kennzahlen des Zeitraums, Tabelle pro Person und Schicht, Zeitvorgaben mit Schnellanlage, indirekte Zeit mit Stornierung und Buttons, um die eigene indirekte Zeit zu erfassen.

## Bezug zu dem, was es schon gab

`view.productivity` (analytics.ts) mittelt Minuten pro Aufgabe und Aufgaben pro Stunde mit `finished_at - started_at`. Bei der Prüfung zeigte sich, dass die meisten Aufgaben `started_at` im selben Augenblick wie `finished_at` speicherten (es wurde beim Bestätigen gesetzt), sodass der Mittelwert bei null lag. Jetzt setzt `task.claim` den Beginn, was auch diesen Bericht korrigiert. `view.productivity` blieb unverändert; `view.labor_performance` ist die neue Sicht gegen die Zeitvorgabe.

## Einstellungen

| Einstellung | Standard | Ebenen |
|---|---|---|
| `labor.shifts` | T1 06–14, T2 14–22, T3 22–06 | Organisation, Lager |
| `labor.indirect_reasons` | junta, limpieza, espera, capacitacion, mantenimiento, descanso, otro (Besprechung, Reinigung, Warten, Schulung, Wartung, Pause, Sonstiges) | Organisation, Lager |
| `labor.max_gap_minutes` | 30 | Organisation, Lager |

## Öffentliche Quellen

1. Infios (Glossar), „Engineered labor standards“ (Zeitvorgaben aus Zeitstudien, Zerlegung in Bewegungen und Zuschläge): https://www.infios.com/en/knowledge-center/glossary/wms-engineered-labor-standards
2. Oracle E-Business Suite, Labor Management (Zeitvorgaben mit Transaktions-, Wege- und Leerlaufzeit; Transaktionen ohne Zeitvorgabe vom Ergebnis ausgeschlossen; Vergleich Ist gegen Soll): https://docs.oracle.com/cd/E26401_01/doc.122/e48830/T211976T457707.htm
3. Umbrex, „Labor Management and Productivity Optimization“ (Leistung gegen Zeitvorgabe, Ursachen bei der Person von strukturellen trennen, Routinen zu Beginn, Mitte und Ende der Schicht): https://umbrex.com/resources/warehouse-management-system-playbook/labor-management-and-productivity-optimization/
4. SAP Help, Labor Management im Lagermonitor (geplante gegen ausgeführte Arbeit, direkte und indirekte Arbeit, indirekte Aufgaben, jede Person sieht nur ihre eigenen Daten und die Schichtleitung die ihrer Gruppe): https://help.sap.com/saphelp_ewm2007/helpdata/en/46/24f405795d4255e10000000a1553f6/content.htm
5. Oracle E-Business Suite, Yard Management (auch Fahrten im Hof werden als Arbeit gemessen): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm

Sie dienten nur dazu, den Prozess zu verstehen; Formeln und Design sind eigene Arbeit und im Code erklärt.

## Lückenmatrix

Basis: Commit `4703d90` (Ausgangspunkt des Branches `bloque-patio`).

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Zeitvorgabe pro Aufgabenart und Lager (fest + Einheit + Lagerplatz) | fehlt | erfüllt | `labor.standard_set`; Test „un cambio de estándar conserva el anterior…“ |
| Historie der Zeitvorgaben (jede Aufgabe mit der beim Abschluss gültigen) | fehlt | erfüllt | derselbe Test + Berechnung mit zwei Zeitvorgaben für die Kommissionierung |
| Prüfung von Aufgabenart und Berechtigungen | fehlt | erfüllt | Test „valida el tipo de tarea y los permisos“ |
| Beginn der Aufgabe beim Übernehmen | teilweise (Beginn = Ende) | erfüllt | `task.claim`; Test „tomar una tarea marca el inicio…“ |
| Zurückgeben ohne Fortschritt löscht den Beginn | fehlt | erfüllt | derselbe Test |
| Aufgabe ohne Beginn: geschätzt mit Obergrenze | fehlt | erfüllt | Test „calcula ganado contra real…“ (2 geschätzte) |
| Aufgabe ohne Beginn und ohne vorherige Tätigkeit bläht nicht auf | fehlt | erfüllt | Test „una tarea sin inicio ni actividad anterior…“ |
| Aufgabe ohne Zeitvorgabe wird gesondert ausgewiesen | fehlt | erfüllt | Test „calcula ganado contra real…“ |
| Konfigurierbare Schichten, Nachtschicht | fehlt | erfüllt | Tests von `shiftOf` und „los turnos se configuran por almacén“ |
| Leistung pro Person und Schicht (%) | fehlt (nur Aufgaben/Stunde) | erfüllt | `view.labor_performance`; Test mit simulierten Zeiten |
| Aufschlüsselung nach Aufgabenart | teilweise | erfüllt | derselbe Test (`byKind`) |
| Nicht erfasste Zeit | fehlt | erfüllt | derselbe Test (10 Min.) |
| Indirekte Zeit mit Grund (starten / beenden) | fehlt | erfüllt | Test „se abre y se cierra con motivo válido…“ |
| Ungültiger Grund / zwei offen | fehlt | erfüllt | derselbe Test |
| Erfassung durch die Schichtleitung ohne Überschneidung | fehlt | erfüllt | Test „el supervisor registra tiempo pasado…“ |
| Fehlerhafte Erfassung stornieren (ohne Löschen) | fehlt | erfüllt | derselbe Test |
| Fahrten des Rangierfahrers zählen als Personalleistung | fehlt | erfüllt | `yard_move` in `view.labor_performance` (durch Code abgedeckt; die Tests zur Personalleistung nutzen Aufgaben aus der Lagerhalle) |
| Lagerpersonal sieht die Leistung anderer nicht | n/a | erfüllt | Test „el operador no ve el rendimiento…“ |
| Jede Person sieht nur die eigene Leistung | fehlt | erfüllt | `view.my_labor`; Test „el operador no ve el rendimiento de los demás, solo el suyo“ |
| Sicht für die Schichtleitung | fehlt | erfüllt | `apps/web/src/pages/Labor.tsx`, Route `/labor`, E2E `pantallas.spec.ts` |

## Offen (ehrlich gesagt)

- **Kommen und Gehen erfassen (Stempeluhr)**: Die „nicht erfasste Zeit“ wird zwischen dem ersten und dem letzten Eintrag der Schicht gemessen, nicht gegen die bezahlte Zeit. Mit Kommen/Gehen ließe sich die echte Auslastung messen (direkte Zeit ÷ bezahlte Zeit).
- **Feinere Zeitvorgaben**: pro Zone, pro Gerät, pro Mengenbereich, pro zurückgelegter Strecke (braucht Koordinaten der Lagerplätze) und ausdrückliche Zuschläge (PF&D).
- **Bewertung und Anreiz-Dashboard**: Es gibt keine Stufen (ausgezeichnet, Standard, langsam) und keine leistungsabhängige Bezahlung; das entscheidet jedes Unternehmen selbst, und es hat arbeitsrechtliche Folgen.
- **Indirekte Zeit überschneidet sich mit Aufgaben**: Bestätigt jemand eine Aufgabe, während indirekte Zeit offen ist, zählen beide; es fehlt eine Warnung oder ein automatisches Beenden.
- **Personalplanung** (wie viele Personen brauche ich morgen nach offener Arbeit und Zeitvorgaben).
- **Performancetest** der Berechnung mit Monaten an Historie: Heute wird pro Zeitraum im Speicher gerechnet; für lange Zeiträume wäre eine tägliche Zusammenfassungstabelle sinnvoll.
