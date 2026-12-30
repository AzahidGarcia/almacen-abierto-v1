<!-- fuente: docs/lectura.md 0f0fd9ef204f -->
# Schnell lesen: das Projekt verstehen und dabei so wenig wie möglich lesen

[Español](../lectura.md) · [English](../en/lectura.md) · [简体中文](../zh-CN/lectura.md) · [日本語](../ja/lectura.md) · [Português](../pt-BR/lectura.md) · **Deutsch**

Dieses Dokument erklärt, wie almacen-abierto geordnet ist, damit eine neue
Person oder ein KI-Assistent weiß, was es tut, wo was liegt und wie man es
ändert, ohne Zeit oder Tokens mit unnötigem Lesen zu verschwenden; wie gemessen wird, was
dieses Lesen kostet, und was die CI prüft, damit es nicht veraltet.

## Was du zuerst liest

| Datei | Für wen | Was drinsteht |
|---|---|---|
| [AGENTS.md](../../AGENTS.md) | Wer programmiert, und jeder KI-Agent (Codex, Cursor, Copilot …) | Regeln, die nicht gebrochen werden, wichtige Befehle und welche Datei je nach Änderung die richtige ist. Absichtlich kurz: wird bei jeder Aufgabe gelesen |
| [CLAUDE.md](../../CLAUDE.md) | Claude Code | Importiert nur AGENTS.md (`@AGENTS.md`); Claude Code lädt sie automatisch |
| [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | Alle | Eine Bildschirmseite: wo du je nach Aufgabe anfängst, Pakete und Ordner des Servers. **Generiert** |
| [llms.txt](../../llms.txt) | KI-Assistenten | Verzeichnis der gesamten Dokumentation im Format von [llmstxt.org](https://llmstxt.org/): eine Zeile pro Dokument. **Generiert** |
| `apps/*/README.md` | Wer ein Paket anfasst | Jeweils eine Bildschirmseite, immer mit denselben Abschnitten: was es tut, So startest du es, Einstiegsdateien, Tests, Weiterlesen |
| „Auf einen Blick“ | Wer ein langes Dokument öffnet | Jedes Dokument mit mehr als 300 Zeilen beginnt mit einer Zusammenfassung: was es ist und zu welchem Abschnitt du direkt springst |

Die wichtigen Dateien des Servers beginnen mit einem Kommentar von 3 bis 6 Zeilen,
der sagt, was die Datei tut und wer sie aufruft, damit du sie nicht ganz
lesen oder nach ihren Verwendungen suchen musst.

## Wie gemessen wird

`pnpm docs:costo` (Skript `apps/server/src/cli/costo-lectura.ts`) zählt,
wie viel man lesen muss, wenn man den Verweisen im Repository selbst folgt, um
sechs typische Fragen zu beantworten:

| Frage | Wo die Antwort steht |
|---|---|
| Wie läuft ein Befehl? | `apps/server/src/core/bus.ts` |
| Wo wird ein Lagerplatz geprüft? | `apps/server/src/core/location-rules.ts` oder `location-safety.ts` |
| Wie füge ich einen RF-Ablauf hinzu? | `apps/server/src/modules/ui.ts` (`BASE_FLOWS`) oder Rezept 17.2 im technischen Handbuch |
| Wie verbinde ich ein Gerät? | `docs/manuales/equipos/conectar-un-equipo.md` |
| Wie starte ich die Tests? | Jedes Dokument, das sagt, mit welcher Variable die Testdatenbank gewählt wird (`TEST_ADMIN_DATABASE_URL` oder `TEST_DATABASE_NAME`) |
| Was macht der Terminalmodus? | `apps/terminal/README.md` oder ein Abschnitt über den Terminalmodus in irgendeinem Dokument |

Methode:

1. **Verweisgraph.** Jede Textdatei im Repository (`.md`,
   `.txt`, `.ts`, `.tsx`, `.yml` und `package.json`) verweist auf eine andere, wenn sie
   sie verlinkt (`[texto](ruta)`) oder ihren Pfad nennt (`core/bus.ts`).
2. **Zwei Leser.** Der *Agent* zahlt immer die automatische Ladung
   (`CLAUDE.md` und was sie importiert, vollständig, bei jeder Aufgabe) und folgt von dort
   den Verweisen. Die *Person* öffnet `README.md` und liest von oben nach unten.
3. **Zwei Leseweisen.** *Bis zum Verweis*: Jede Datei wird von oben
   nach unten nur bis zu der Zeile gelesen, die zur nächsten führt (ein Link mit Anker
   beginnt bei dieser Überschrift). *Ganze Dateien*: Jede Datei auf dem Weg wird
   komplett gelesen, so wie wenn ein Werkzeug die ganze Datei zurückgibt.
4. **Der billigste Weg.** Für jede Frage wird der Weg mit den geringsten
   Kosten gesucht (Dijkstra). Das ist eine untere Schranke: Sie nimmt an, dass der Leser immer den
   richtigen Link wählt. Ein echter Leser, der den Weg nicht kennt, liest mehr.
5. **Tokens ≈ Zeichen / 4.** Das ist eine Näherung; jedes Modell zählt
   anders. Zeilen und Dateien sind dagegen exakt.
6. **Ankommen genügt.** Ist die Antwort eine Codedatei, beendet das Erreichen
   der Datei die Suche (sie zu lesen ist die Arbeit, nicht die Suche). Ist sie ein
   Text in einem Dokument, wird bis zur Zeile gezählt, die antwortet.

Fragen und Antworten sind im Skript fest vorgegeben: Sie werden nicht geändert, um
eine Zahl zu verbessern, denn das ändert die Messung und nicht die Dokumentation.

## Ergebnisse

Gemessen mit demselben Skript im selben Repository: **vorher** ist die Basis
dieses Branches (Commit `42e1d65`, die Zusammenführung von Welle 8, mit dem darüber kopierten
Skript); **nachher** ist dieser Branch. Zum Wiederholen: `pnpm docs:costo` (mit
`--ruta` zeigt es den Weg jeder Frage, mit `--json` die Ausgabe zum
Vergleichen).

Automatische Ladung des Agenten: vorher `CLAUDE.md` (87 Zeilen, etwa 939 Tokens);
nachher `CLAUDE.md` + `AGENTS.md` (54 lange Zeilen, etwa 1.318 Tokens). Sie ist
in jeder Zahl des Agenten enthalten, deshalb zählt der Agent 2 Dateien.

### Lesen bis zum Verweis (untere Schranke)

| Frage | Agent vorher | Agent nachher | Person vorher | Person nachher |
|---|---|---|---|---|
| Wie läuft ein Befehl? | 1 Dat. · 87 Z. · 939 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 5 Dat. · 125 Z. · 1.549 Tok. | 2 Dat. · 20 Z. · 352 Tok. |
| Wo wird ein Lagerplatz geprüft? | 4 Dat. · 127 Z. · 1.560 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 7 Dat. · 126 Z. · 1.611 Tok. | 2 Dat. · 30 Z. · 515 Tok. |
| Wie füge ich einen RF-Ablauf hinzu? | 6 Dat. · 153 Z. · 2.366 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 6 Dat. · 127 Z. · 1.651 Tok. | 2 Dat. · 31 Z. · 552 Tok. |
| Wie verbinde ich ein Gerät? | 5 Dat. · 135 Z. · 1.750 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 2 Dat. · 90 Z. · 1.773 Tok. | 2 Dat. · 32 Z. · 590 Tok. |
| Wie starte ich die Tests? | 1 Dat. · 87 Z. · 939 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 2 Dat. · 49 Z. · 816 Tok. | 3 Dat. · 40 Z. · 680 Tok. |
| Was macht der Terminalmodus? | 6 Dat. · 192 Z. · 2.161 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 8 Dat. · 207 Z. · 2.476 Tok. | 2 Dat. · 34 Z. · 645 Tok. |
| **Tokens gesamt** | 9.715 | 7.908 (−19 %) | 9.876 | 3.334 (−66 %) |

### Ganze Dateien lesen

| Frage | Agent vorher | Agent nachher | Person vorher | Person nachher |
|---|---|---|---|---|
| Wie läuft ein Befehl? | 1 Dat. · 87 Z. · 939 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 1 Dat. · 520 Z. · 8.981 Tok. | 1 Dat. · 524 Z. · 9.072 Tok. |
| Wo wird ein Lagerplatz geprüft? | 2 Dat. · 342 Z. · 4.406 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 2 Dat. · 786 Z. · 12.435 Tok. | 3 Dat. · 607 Z. · 10.121 Tok. |
| Wie füge ich einen RF-Ablauf hinzu? | 4 Dat. · 702 Z. · 9.207 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 1 Dat. · 520 Z. · 8.981 Tok. | 1 Dat. · 524 Z. · 9.072 Tok. |
| Wie verbinde ich ein Gerät? | 6 Dat. · 857 Z. · 12.238 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 2 Dat. · 697 Z. · 12.291 Tok. | 2 Dat. · 574 Z. · 10.315 Tok. |
| Wie starte ich die Tests? | 1 Dat. · 87 Z. · 939 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 2 Dat. · 607 Z. · 9.920 Tok. | 3 Dat. · 607 Z. · 10.121 Tok. |
| Was macht der Terminalmodus? | 4 Dat. · 2.852 Z. · 35.495 Tok. | 2 Dat. · 54 Z. · 1.318 Tok. | 2 Dat. · 1.375 Z. · 37.999 Tok. | 2 Dat. · 574 Z. · 10.315 Tok. |
| **Tokens gesamt** | 63.224 | 7.908 (−87 %) | 90.607 | 59.016 (−35 %) |

So liest du die Tabellen:

- **Agent.** Vorher führte der Weg, außer bei den zwei Fragen, die `CLAUDE.md` schon beantwortete,
  über die Befehlsübersicht, das alte technische Handbuch und ein oder
  zwei Handbücher mit Tausenden Zeilen (Terminalmodus: etwa 35.000 Tokens
  beim Lesen ganzer Dateien). Jetzt führt `AGENTS.md` bei allen sechs Fragen
  direkt zur Datei. Der Preis: Die automatische Ladung ist um etwa 380 Tokens gewachsen,
  also kosten die Fragen, die schon billig waren, etwas mehr.
- **Person.** Das README beginnt jetzt mit „Auf einen Blick“ und führt in seinen ersten Zeilen zu
  `AGENTS.md` und `MAPA-DEL-REPO.md`. Beim Lesen ganzer Dateien
  ist das README selbst die Untergrenze (etwa 520 Zeilen, etwa 9.000 Tokens):
  Wer es ohnehin ganz liest, zahlt das.
- **Untere Schranke.** Vorher war der billigste Weg manchmal einer, dem niemand
  folgen würde (zum Beispiel README → CI-Abschnitt des technischen Handbuchs →
  `ci.yml` → Referenz → `bus.ts`); die untere Schranke für „vorher“ ist optimistisch.

## Was die CI prüft

`pnpm docs:lectura` (Skript `apps/server/src/cli/lectura-docs.ts`, Regeln in
`apps/server/src/docs/lectura.ts`) läuft im Test-Job von
`.github/workflows/ci.yml`, auf allen Branches, und schlägt fehl, wenn:

- ein Paket in `apps/` kein `README.md` hat, länger als 80 Zeilen ist oder ihm
  einer seiner Abschnitte fehlt (im spanischen Original: Cómo correrlo, Archivos de entrada, Pruebas, Leer
  más) oder es einen Pfad nennt, den es nicht gibt;
- `AGENTS.md` fehlt, länger als 90 Zeilen ist oder einen Pfad nennt, den es nicht gibt;
  `CLAUDE.md` `AGENTS.md` nicht importiert;
- `MAPA-DEL-REPO.md` oder `llms.txt` nicht mit dem übereinstimmen, was
  `pnpm docs:generate` erzeugt, oder auf eine Datei verlinken, die es nicht gibt;
- ein neuer Ordner in `apps/server/src/` oder `docs/` keine eigene Zeile in
  der Übersicht hat;
- ein Dokument in `docs/` (oder das `README.md`) mit mehr als 300 Zeilen in seinen ersten 60 Zeilen
  kein `## En una pantalla` (oder `## Resumen`) enthält. Die
  generierte Referenz zählt nicht.

Außerdem prüft `pnpm docs:enlaces` Dateien und Anker der Links in
`AGENTS.md`, `CLAUDE.md`, `MAPA-DEL-REPO.md`, `llms.txt` und jedem README eines
Pakets, und `pnpm docs:check` (auf `main`) verlangt, dass das Generierte aktuell ist.

## Wie du das pflegst

- **Neues Paket in `apps/`:** sein `README.md` von einer Bildschirmseite mit den vier
  Abschnitten. Der erste Absatz ist die Zeile, die in der Übersicht und in
  `llms.txt` erscheint.
- **Neuer Ordner in `apps/server/src/` oder `docs/`:** seine Zeile in
  `CARPETAS_SERVIDOR` oder `CARPETAS_DOCS` von `apps/server/src/docs/lectura.ts`.
- **Dokument mit mehr als 300 Zeilen:** sein `## En una pantalla` direkt unter
  dem Titel, mit `- **Qué es:**` (dieser Satz ist seine Zeile in `llms.txt`) und
  `- **Ve directo a:**` mit Links zu seinen Abschnitten. (In den deutschen Übersetzungen heißt der Abschnitt „Auf einen Blick“.)
- **Neue Projektregel:** in `AGENTS.md`, in einer Zeile. Passt sie nicht hinein, kommt sie
  ins technische Handbuch, und AGENTS.md verlinkt sie.
- Danach: `pnpm docs:generate` (baut die Übersicht und `llms.txt` neu),
  `pnpm docs:lectura` und, wenn du die Wirkung sehen willst, `pnpm docs:costo`.
