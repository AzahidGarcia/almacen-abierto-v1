<!-- fuente: docs/manuales/buenas-practicas.md f0c74d0c4e71 -->
# Bewährte Praxis: Änderungen einführen, ohne den Betrieb zu stören

[Español](../../manuales/buenas-practicas.md) · [English](../../en/manuales/buenas-practicas.md) · [简体中文](../../zh-CN/manuales/buenas-practicas.md) · [日本語](../../ja/manuales/buenas-practicas.md) · [Português](../../pt-BR/manuales/buenas-practicas.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** wie du eine Änderung (Einstellung, Regel, Ablauf, Befehl) einführst, ohne den Betrieb zu stören: der Weg Entwicklung → Test → Produktion, Probelauf, Versionen und Zurücksetzen, wer freigibt, Änderungsfenster und wie du Befehle, Einstellungen und Codes benennst.
- **Direkt zu:** [1. Die goldene Regel](#1-die-goldene-regel) · [2. Der Weg einer Änderung](#2-der-weg-einer-änderung-entwicklung--test--produktion) · [5. Version und Zurücksetzen](#5-version-und-zurücksetzen) · [9. Übersicht](#9-übersicht) · [15. Checkliste](#15-checkliste-bevor-du-eine-änderung-einspielst)

almacen-abierto ist zum Anpassen gemacht: Einstellungen pro Lager, eigene
Regeln, RF-Seiten mit Varianten, eigene Felder, eigene Befehle in der lokalen
Schicht. Das alles ist Macht, und falsch eingesetzte Macht legt ein Lager am
Vormittag lahm. Dieses Handbuch zeigt, wie du eine Änderung so einführst, dass
ein Fehler in Test auffällt und nicht in der Halle, und wie du Dinge so
benennst, dass in einem Jahr jemand anderes versteht, was jedes davon tut.

- **Teil 1, für alle:** der Weg einer Änderung, Probelauf, Zurücksetzen, wer
  freigibt, wann geändert wird und wie die Halle Bescheid bekommt.
- **Teil 2, Namenskonventionen:** die, an die sich der Code wirklich hält
  (Befehle, Abfragen, Einstellungen, Ereignisse, Regeln, Abläufe, Codes von
  Lagerplätzen und Artikeln, eigene Felder).
- **Teil 3, was du lassen solltest** und die **Checkliste**, bevor du eine
  Änderung einspielst.

Verwandt: [Umgebungen](ambientes.md) (wie die Konfiguration von einer
Umgebung in eine andere kommt), [Erscheinungsbild und Themen](temas.md), das
[Handbuch für Administration](administracion/estandar.md) und die
[Rezepte im technischen Handbuch](tecnico/estandar.md#17-rezepte-wie-man-dinge-ergänzt).

---

# Teil 1 · Für alle

## 1. Die goldene Regel

> **Nichts wird zum ersten Mal in der Produktion geändert.** Jede Änderung
> wird in einer anderen Umgebung getestet, im Probelauf gegen realitätsnahe
> Daten geprüft, hat einen bekannten Weg zurück, und jemand anderes als die
> Person, die sie gemacht hat, prüft sie.

Eine Änderung, die klein aussieht (eine Toleranz, ein ausgeblendeter Schritt
am Handscanner), vervielfacht sich mit jeder Bedienperson und jedem Scan des
Tages. Deshalb bringt das System schon Sicherungen mit: Jede
Konfigurationsänderung ist ein auditierter Befehl mit Historie und Weg zurück;
eigene Regeln werden vor dem Aktivieren simuliert; Seitenvarianten werden vor
dem Speichern validiert. Dieses Handbuch erklärt, wie du sie der Reihe nach
nutzt.

## 2. Der Weg einer Änderung: Entwicklung → Test → Produktion

Die Reihenfolge ist die aus dem [Handbuch Umgebungen](ambientes.md#3-der-typische-ablauf):
**Entwicklung** (dort wird programmiert oder die Änderung mit Demodaten
aufgebaut), **Test** (dort prüft die Schichtleitung sie mit einer
anonymisierten Kopie der Produktion) und **Produktion** (echter Betrieb). Eine
reine Konfigurationsänderung (eine Einstellung, eine Regel, eine
Seitenvariante) kann direkt in Test entstehen; eine Codeänderung beginnt immer
in Entwicklung.

```mermaid
flowchart LR
    I(["Idee oder Problem<br/>in der Halle"]) --> D["Entwicklung<br/>Änderung wird aufgebaut"]
    D --> E["Probelauf (dryRun)<br/>und automatische Tests"]
    E --> P["Test<br/>Schichtleitung nutzt sie mit<br/>realitätsnahen Daten"]
    P --> R{"Hat jemand anderes<br/>sie freigegeben?"}
    R -- "nein" --> D
    R -- "ja" --> V["Änderungsfenster<br/>und Info an die Halle"]
    V --> X["Produktion<br/>vergleichen → übernehmen"]
    X --> O{"Erste Schicht<br/>ohne Probleme?"}
    O -- "ja" --> F(["Änderung abschließen"])
    O -- "nein" --> B["Zurücksetzen<br/>(Abschnitt 5)"]
    B --> D
```

In Worten:

1. **Schreib auf, was du erreichen willst und woran du merkst, dass es
   funktioniert.** „Niemand lagert Chemikalien über Lebensmitteln ein; das
   merkt man daran, dass der Handscanner es mit einer klaren Meldung sperrt.“
2. **Bau es in Entwicklung oder in Test auf**, nie in der Produktion.
3. **Probelauf und Test** (Abschnitt 4).
4. **Bitte jemand anderen um ein Review** (Abschnitt 6).
5. **Bring es im vereinbarten Fenster in die Produktion** (Abschnitt 7), mit
   dem Konfigurationspaket: vergleichen, Bericht prüfen, übernehmen
   ([Umgebungen, 3.1](ambientes.md#31-so-kommt-eine-änderung-von-test-in-die-produktion)).
6. **Sag der Halle vorher Bescheid** und begleite die erste Schicht
   (Abschnitt 8).
7. **Wenn etwas schiefgeht, setz zuerst zurück** und forsche danach
   (Abschnitt 5).

## 3. Kleine Änderungen, eine nach der anderen

- **Eine Änderung, ein Zweck.** Misch nicht „Toleranz für Mehrlieferungen
  erhöhen“ mit „Chargenschritt ausblenden“: Geht etwas schief, weißt du nicht,
  was es war.
- **Von der kleinsten zur größten Ebene.** Die Konfiguration ist mehrstufig
  (Organisation, Lager, Zone, Lagerplatztyp, Lagerplatz; Klasse, Warengruppe,
  Artikel). Teste die Änderung in einem Lager oder einer Zone, bevor du sie
  für die ganze Organisation setzt.
- **Neue eigene Regel: zuerst nur warnen.** Eine Regel, die warnt (`warn`),
  hält niemanden auf; wenn du in ihrem Protokoll siehst, dass sie warnt, was
  sie soll, und sonst nichts, stell sie auf Sperren (`block`) um.
- **Wenig pro Paket.** Ein Konfigurationspaket mit drei Änderungen ist in
  Minuten geprüft; eines mit dreihundert prüft in Wahrheit niemand.

## 4. Immer mit Probelauf und Test

**Probelauf (`dryRun`).** Jeder Befehl lässt sich „trocken“ ausführen: Er tut
alles (prüft, wendet Regeln an, bewegt Bestand innerhalb der Transaktion) und
macht es am Ende rückgängig. Was du siehst, ist genau das, was passieren würde,
ohne dass etwas geschrieben bleibt
([technisches Handbuch, 4.3](tecnico/estandar.md#43-probelauf-dryrun)). So nutzt
du ihn:

| Was du änderst | So machst du den Probelauf |
|---|---|
| Eine Einstellung | Führe in Test die Befehle, die sie nutzen, im Probelauf aus (zum Beispiel einen Wareneingang mit Mehrlieferung) |
| Eine eigene Regel | **Simulieren** auf der Seite Eigene Regeln (`rule.simulate`) gegen einen konstruierten Fall oder gegen die letzten Bewegungen ([Administration, 9.4](administracion/estandar.md#94-simulieren)) |
| Eine Variante einer RF-Seite | **Validieren** vor dem **Speichern** ([Administration, 12.2](administracion/estandar.md#122-rf-seiten-ohne-den-ablauf-zu-brechen)) und den Ablauf in Test mit einem Handscanner oder Handy durchgehen |
| Ein Konfigurationspaket | `pnpm entorno:comparar`: prüft jede Änderung im Probelauf gegen das Ziel, und was fehlschlagen würde, erscheint als Konflikt ([Umgebungen, 9](ambientes.md#9-befehle)) |
| Eine Massenladung | Der Import prüft Zeile für Zeile im Probelauf, bevor er übernimmt ([Migration](../migracion.md)) |
| Code (Befehl, Erweiterung, Regel im Code) | Automatische Servertests und grüne CI ([technisches Handbuch, 14](tecnico/estandar.md#14-tests)) |
| Erscheinungsbild (Thema) | `pnpm tema:validar` und in Test prüfen ([Themen](temas.md)) |

**Teste mit echten Fällen, auch den Ausnahmen.** Der Normalfall reicht nicht:
Teste die Fehlmenge, den vollen Lagerplatz, die falsche Charge, die
Teilmenge, den Benutzer ohne Berechtigung. Betrifft die Änderung den
Handscanner, teste mit dem echten Handscanner des Lagers, nicht nur am
Computer.

## 5. Version und Zurücksetzen

Bevor du etwas änderst, musst du wissen, wie du es zurücksetzt. Das System
speichert schon die Historie von fast allem; so setzt du jedes Ding zurück:

| Was du geändert hast | So setzt du es zurück | Wo es erklärt ist |
|---|---|---|
| Eine Einstellung | `setting.revert` mit der Nummer der Änderung (stellt den vorherigen Wert wieder her oder erbt wieder) | [Administration, 7.4](administracion/estandar.md#74-verlauf-und-rückkehr-zu-einem-früheren-wert) |
| Eine eigene Regel | Pausieren (`rule.set_status`) oder auf ihre vorherige Version zurücksetzen (`rule.revert`) | [Administration, 9.6](administracion/estandar.md#96-aktivieren-ändern-zurückkehren-pausieren) |
| Eine Variante einer RF-Seite | Das ist die Einstellung `ui.rf_variants`: wird wie jede Einstellung mit `setting.revert` zurückgesetzt | [Administration, 12.2](administracion/estandar.md#122-rf-seiten-ohne-den-ablauf-zu-brechen) |
| Eine Massenladung | `import.revert` des Stapels | [Migration](../migracion.md) |
| Eine falsch erfasste Bewegung | `movement.correct` (Korrektur, die mit dem Original verknüpft ist, zählt nicht als Schwund) | [technisches Handbuch, 6.4](tecnico/estandar.md#64-unveränderliche-bewegungen-und-saldo) |
| Ein Konfigurationspaket | Das vorherige Paket übernehmen (bewahre sie mit Datum oder in git auf) | [Umgebungen, 16](ambientes.md#16-vorgeschlagenes-cicd) |
| Eine gespeicherte Tabellenansicht | Archivieren (`view_pref.archive`) | [technisches Handbuch, 13.2.1](tecnico/estandar.md#1321-eigene-ansichten-der-tabellen) |
| Code oder Systemversion | Zum vorherigen Image oder Commit zurück und neu starten; Migrationen werden nie bearbeitet, eine alte Version „migriert“ also nicht zurück: Deshalb muss jede Migration abwärtskompatibel sein | [technisches Handbuch, 17.5](tecnico/estandar.md#175-eine-migration) und [OPERACION.md, 4](../OPERACION.md#4-aktualisieren) |

Wenn deine Version den **Ablauf-Designer** hat, hat jeder veröffentlichte
Ablauf seine Versionen (`view.flow_versions`) und wird mit `flow.rollback`
zurückgesetzt; vor dem Veröffentlichen sagt `flow.validate`, ob die Änderung
kollidiert oder den Ablauf unvollständig lässt.

```mermaid
flowchart TD
    A(["Nach einer Änderung<br/>ging etwas schief"]) --> B["1. Schaden stoppen:<br/>Regel pausieren oder Einstellung zurücksetzen"]
    B --> C["2. Halle und Freigebende informieren"]
    C --> D["3. Audit-Log und Protokoll prüfen<br/>(was passiert ist, seit wann, bei wem)"]
    D --> E{"Gab es falsche<br/>Bewegungen?"}
    E -- "ja" --> F["Mit movement.correct korrigieren<br/>(nie löschen)"]
    E -- "nein" --> G["4. In Test nachstellen"]
    F --> G
    G --> H(["5. Beheben und den Weg<br/>neu beginnen"])
```

Erst wird zurückgesetzt, dann untersucht. Ein stillstehendes Lager kostet mehr
als eine Stunde ohne die neue Änderung.

## 6. Wer freigibt

Wer eine Änderung macht, sollte sie nicht selbst freigeben. Bei Sensiblem
verlangt das System das schon (niemand gibt frei, was er selbst beantragt hat;
das Aktivieren von Regeln kann mit `rules.activation_requires_approval` eine
Freigabe verlangen), und es lohnt sich, das bei allem anderen zur Gewohnheit
zu machen:

| Art der Änderung | Wer sie vorschlägt | Wer sie freigibt | Wer sie in der Produktion übernimmt |
|---|---|---|---|
| Einstellung eines Lagers oder einer Zone | Schichtleitung des Lagers | Lagerleitung | Administration |
| Einstellung der ganzen Organisation | Administration | Leitung Betrieb | Administration |
| Neue oder sperrende eigene Regel | Schichtleitung oder Administration | Leitung Betrieb (und Qualität, wenn sie Chargen, MHD oder kontrollpflichtige Ware betrifft) | Administration |
| Variante einer RF-Seite | Schichtleitung | Lagerleitung, nachdem sie mit dem Lagerpersonal getestet wurde | Administration |
| Rollen, Berechtigungen, MFA | Administration | Eine andere Person aus Administration oder Geschäftsleitung | Administration |
| Code, Erweiterungen, Migrationen | Wer programmiert | Eine andere Person, die programmiert (Review der Änderung), und der Betrieb für die Wirkung in der Halle | Technik, mit grüner CI |

Die Stellenbezeichnungen sind Beispiele: Wichtig ist, dass es immer zwei
Personen sind und schriftlich festgehalten wird, wer freigegeben hat.

## 7. Änderungsfenster

- **Ändere, wenn im Lager Ruhe ist:** außerhalb der Schicht oder in der
  Stunde mit der geringsten Last. Nie zur Spitze (Versandschluss,
  Monatsabschluss, Stichtagsinventur, Hochsaison).
- **Friere Änderungen ein** in der Hochsaison und während einer
  Stichtagsinventur; nur dringende Korrekturen kommen rein, mit demselben
  Review.
- **Plane Zeit zum Zurücksetzen** im Fenster ein: Ist das Fenster eine Stunde
  lang, muss die Änderung in 30 Minuten übernommen und geprüft sein.
- **24/7:** Gibt es keine ruhige Stunde, übernimm pro Lager oder pro Zone,
  eins nach dem anderen, beginnend mit dem mit dem geringsten Volumen.
- **Backup direkt davor.** Bei großen Änderungen (eine neue Version, eine
  Migration, ein großes Paket) prüfe, dass das letzte externe Backup existiert
  und lesbar ist ([OPERACION.md, 2.3](../OPERACION.md#23-das-externe-backup-jeden-monat-prüfen)).

## 8. Die Halle informieren

Eine Änderung, mit der die Bedienperson nicht gerechnet hat, fühlt sich wie
ein Fehler an, auch wenn sie gut gemacht ist.

- **Vorher:** eine kurze Info in den Worten der Halle: was sich ändert, ab
  wann, was am Handscanner anders aussieht und was zu tun ist, wenn etwas
  Seltsames passiert. „Ab Montag sagt dir der Handscanner Nein, wenn du eine
  Chemikalie über Lebensmitteln einlagern willst, und schlägt dir einen
  anderen Lagerplatz vor.“
- **Zum Schichtbeginn:** fünf Minuten mit dem Team, den Handscanner in der
  Hand.
- **Die erste Schicht:** jemand, der die Änderung kennt, ist in der Halle und
  ansprechbar.
- **Danach:** Frag in der Halle, wie es lief, und prüfe das Protokoll der
  Regel oder die Fehlermeldungen des Tages.
- **Ein Kanal für Meldungen:** Alle sollen wissen, wem sie „das lässt mich
  nicht arbeiten“ sagen, und diese Person muss die Änderung zurücksetzen
  können.

---

# Teil 2 · Namenskonventionen

Ein guter Name vermeidet Kollisionen mit dem, was eine neue Systemversion
mitbringt, erlaubt es, Berechtigungen zu gruppieren, und macht das Audit-Log
selbsterklärend. Das sind die Konventionen, an die sich **der Code schon
hält** (geprüft in `core/registry.ts`, `modules/` und deren Validierungen); wo
das System das Format prüft, steht es dabei.

## 9. Übersicht

| Was | Form | Beispiele (aus dem Code, außer den markierten) | Prüft es das System? |
|---|---|---|---|
| Befehl | `dominio.accion`, Englisch, Kleinbuchstaben, Unterstrich | `inventory.move`, `receipt.receive_line`, `lpn.build`, `pick.confirm` | Eindeutiger Name (die Registry lässt keine Wiederholung zu); das Format ist Konvention |
| Befehl der lokalen Schicht oder eines Plugins | `<prefijo>_<dominio>.<accion>` | `acme_camera.excursion_hold` (Beispiel) | Konvention |
| Abfrage | `view.<cosa>` | `view.items`, `view.load`, `view.setting_history` | Konvention |
| Einstellung | `dominio.nombre` | `inbound.over_receipt_tolerance_pct`, `outbound.allocation_strategy`, `ui.rf_variants` | Eindeutiger Schlüssel; das Format ist Konvention |
| Ereignis der Outbox | `dominio.hecho` (Partizip) | `inventory.moved`, `asn.created`, `approval.requested` | Konvention |
| Berechtigung | Der Name des Befehls; Platzhalter pro Domäne | `inventory.move`, `inventory.*` | Ja, über den Namen |
| Rolle | Kleinbuchstaben, Ziffern, Bindestrich und Unterstrich | `operator`, `admin` | Ja: `^[a-z0-9_-]+$` |
| Eigene Regel | Kurzer Code in Großbuchstaben mit Bindestrich | `ALIM-SEC`, `AJ-GRANDE` | Ja: 2 bis 60 Buchstaben, Ziffern, Punkt, Bindestrich oder Unterstrich |
| RF-Ablauf | `snake_case` auf Englisch | `move`, `pick_cluster`, `receive_pallet` | Eindeutig; eine Variante kann nur auf einen bestehenden Ablauf zeigen |
| Eigenes Feld | `snake_case`, beginnt mit einem Buchstaben | `alta_cofepris`, `centro_costos`, `controlado_receta` | Ja: `^[a-z][a-z0-9_]{0,39}$` |
| Gespeicherte Tabellenansicht | Name auf Spanisch; den Schlüssel der Tabelle setzt die Seite | „Por caducar esta semana“ (MHD läuft diese Woche ab; Beispiel) | Name mit 1 bis 60 Zeichen |
| Lagerplatz | Teile mit fester Breite, durch Bindestrich getrennt | `A-01-01-01` | Ja: Buchstaben, Ziffern, `. _ / -`, bis 64 |
| Artikel (SKU) | Präfix der Warengruppe und kurzer Name | `REF-BALATA-D`, `REF-FILTRO-AC` | Ja: Buchstaben, Ziffern, `. _ / -`, bis 64; eindeutig pro Mandant |
| Migration | `NNN_nombre.sql` mit der nächsten Nummer | `190_equipos.sql`, `200_mover_rapido.sql` | Werden der Reihe nach angewendet |

## 10. Befehle

```mermaid
flowchart LR
    A(["Das System soll<br/>etwas Neues tun"]) --> B{"Gibt es schon einen Befehl,<br/>der es fast tut?"}
    B -- "ja" --> C["In der lokalen Schicht erweitern:<br/>r.extend('inventory.adjust', …)<br/>(den Befehl nicht kopieren)"]
    B -- "nein" --> D["Neuer Befehl:<br/>dominio.accion"]
    D --> E{"Gehört er in den Kern<br/>oder ist er deiner?"}
    E -- "Kern (Beitrag)" --> F["Bestehende Domäne<br/>inventory, receipt, pick…"]
    E -- "deiner" --> G["Eigenes Präfix:<br/>acme_camera.excursion_hold"]
```

- **`dominio` ist ein Substantiv im Singular** aus dem Prozess: `inventory`,
  `receipt`, `putaway`, `pick`, `pack`, `load`, `lpn`, `location`, `item`,
  `rule`, `setting`, `device`. Bei zwei Wörtern mit Unterstrich:
  `item_family`, `storage_group`, `custom_field`.
- **`accion` ist ein Verb**, manchmal mit Ergänzung: `create`, `update`,
  `archive`, `move`, `confirm`, `close`, `reopen`, `cancel`, `release`,
  `receive_line`, `report_full`. Die Verben, die im Code immer wieder
  vorkommen und die du wiederverwenden solltest:
  - `create`, `update`, `archive` (**nie** `delete`: Das System löscht nicht,
    es archiviert).
  - `*_set` und `*_clear` zum Setzen und Entfernen einer Konfiguration
    (`billing.rate_set`, `replenish.rule_set`, `setting.clear`).
  - `open` und `close` (und `reopen`) für alles mit einem Lebenszyklus:
    Wareneingänge, Kartons, Beladungen, LPN.
  - `confirm` für den Schritt in der Halle, der abgeschlossen wird
    (`pick.confirm`, `putaway.confirm`).
  - `revert` zum Zurücksetzen einer Version (`setting.revert`, `rule.revert`,
    `import.revert`) und `correct` zum Korrigieren von Erfassungen
    (`movement.correct`).
- **Auf Englisch und in Kleinbuchstaben**, wie alle bestehenden. Die Texte,
  die Menschen sehen (die `description`, die Fehlermeldungen, die Titel am
  Handscanner), sind auf Spanisch.
- **Die Domäne entscheidet, wo die Berechtigung erscheint.** Die Rollenseite
  gruppiert die Berechtigungen nach dem Teil vor dem Punkt (`PROCESS_GROUPS`
  in `modules/admin.ts`): `inventory.*` landet unter Bestand, `pick.*` unter
  Warenausgang. Eine Domäne, die nicht in dieser Liste steht, erscheint als
  „Sonstige (Domäne)“. Wenn du eine neue Domäne zum Kern beiträgst, nimm sie
  in die Liste auf.
- **Lokale Schicht oder Plugin: mit eigenem Präfix.** Ein Befehl von dir
  verwendet als Domäne `<prefijo>_<dominio>`, wobei das Präfix kurz und deins
  ist (das deiner Firma oder deines Plugins): `acme_camera.excursion_hold`,
  `acme_quality.release_lot`. So kollidiert er nie mit einem Befehl, den der
  Kern später hinzufügt (die Registry startet nicht, wenn zwei Befehle gleich
  heißen), und auf der Rollenseite erscheint er als „Sonstige (acme_camera)“,
  was sagt, wem er gehört. Ein Plugin, das ein ganzes Modul ist, kann seinen
  eigenen Namen als Domäne verwenden, wie es `ai.*` tut.
- **Kopier keinen Befehl, um ihn zu ändern:** Erweitere ihn mit `before`,
  `after` oder `replace` in `src/local/index.ts`. Die Prüfungen des Kerns
  (Schema, Berechtigungen, Salden, Audit-Log) bleiben aktiv, und im Protokoll
  sieht man, dass deine Schicht gelaufen ist
  ([technisches Handbuch, 3.3](tecnico/estandar.md#33-schichten-core-plugin-und-local)).
- **Jede Beschreibung in klarer Sprache.** `pnpm docs:check` schlägt fehl,
  wenn ein Befehl, eine Abfrage oder eine Einstellung keine Beschreibung hat,
  denn daraus entsteht ihre Referenzseite.

## 11. Abfragen, Einstellungen und Ereignisse

**Abfragen: `view.<cosa>`.** Im Plural, wenn sie eine Liste liefern
(`view.items`, `view.loads`, `view.devices`), im Singular, wenn sie eins
liefern (`view.load`, `view.lpn`, `view.asn`). Eine Abfrage ändert nie Daten;
musst du etwas ändern, ist es ein Befehl. Deine lokalen Abfragen:
`view.acme_<cosa>`.

**Einstellungen: `dominio.nombre`.** Die Domäne ist der Prozess (`inbound`,
`outbound`, `inventory`, `count`, `yard`, `load`, `devices`, `security`,
`ui`), und der Name sagt, was sie steuert. Muster, die der Code schon nutzt:

| Muster | Wofür | Echte Beispiele |
|---|---|---|
| Einheitensuffix | Damit die Zahl sagt, worin sie gemessen ist | `_pct` (`inbound.over_receipt_tolerance_pct`), `_days`, `_hours`, `_minutes`, `_seconds`, `_kg`, `_cm`, `_units`, `_value` |
| `allow_`, `require_`, `enforce_` | Ja oder nein | `outbound.allow_substitution`, `load.require_seal`, `location.enforce_storage_groups` |
| `_action` | Was bei einer Ausnahme zu tun ist | `inbound.over_receipt_action`, `outbound.shortage_action` |
| `_strategy`, `_rule`, `_policy` | Wie ausgewählt wird | `outbound.allocation_strategy`, `load.capacity_rule`, `inbound.appointment_policy` |

Wähle sorgfältig, auf welchen Ebenen sie gesetzt werden kann (`scopes`): Wenn
die Leute sie einmal auf einer Ebene gesetzt haben, musst du ihre Werte
verschieben, falls du die Ebene später entfernst. Deine lokalen
Einstellungen: `acme_<dominio>.nombre`.

**Ereignisse der Outbox: `dominio.hecho`**, mit dem Verb im Partizip
(`inventory.moved`, `asn.created`, `count.triggered`). Ein Ereignis berichtet
etwas, das schon passiert ist; externe Systeme (Webhooks) hängen von seinem
Namen und seinen Feldern ab, deshalb werden sie **nicht umbenannt**: Ändert
sich die Bedeutung, wird ein neues angelegt und angekündigt
([Ereignisse](../../referencia/eventos.md)).

## 12. Eigene Regeln, Abläufe, Varianten und Felder

- **Eigene Regeln:** ein kurzer Code in Großbuchstaben, der Prozess und
  Absicht nennt (`ALIM-SEC` und `AJ-GRANDE` stammen aus den Tests;
  `REC-TEMP-FRIO` wäre einer für die Annahme von Kühlware); der lange Name und
  die Beschreibung auf Spanisch sagen, warum. Der Code wird nicht für eine
  andere Regel wiederverwendet: Ändert sich die Absicht, ist es eine andere
  Regel.
- **RF-Abläufe:** `id` in `snake_case` und auf Englisch, wie die bestehenden
  (`move`, `pick_cluster`, `receive_pallet`); der Titel, den die Bedienperson
  sieht, auf Spanisch. Um einen Ablauf an dein Lager anzupassen, leg
  keinen neuen an: Mach eine **Variante** (`ui.rf_variants`), die auf die `id`
  des Ablaufs zeigt; das System lehnt eine Variante ab, die eine Pflichtangabe
  ohne Wert ausblendet oder ein Feld erfindet. Schreib in den Titel der
  Variante, was sie unterscheidet („Kommissionieren (nur Scan)“).
- **Abläufe des Designers** (wenn deine Version ihn hat): Die `flowId` folgt
  derselben Form wie die RF-Abläufe; speichere Entwürfe mit einem Namen, der
  die Änderung nennt, und veröffentliche nur, was `flow.validate` bestanden
  hat.
- **Eigene Felder:** der Code in `snake_case`, in der Sprache des Lagers, mit
  einem Buchstaben am Anfang (`alta_cofepris`, `centro_costos`); die
  Beschriftung in natürlichem Spanisch. Den Code verwenden Import, API und
  Berichte: Ändere ihn später nicht; wird er nicht mehr gebraucht, archiviere
  ihn (`custom_field.archive`) und leg einen neuen an.
- **Gespeicherte Tabellenansichten:** der Name, den die Leute sehen, auf
  Spanisch („Por caducar esta semana“); eine Ansicht für eine Rolle sollte das
  sagen („Supervisión: por caducar“).
- **Rollen:** kurzer Code in Kleinbuchstaben (zum Beispiel
  `supervisor_frio`) und ein Name auf Spanisch.

## 13. Codes für Lagerplätze und Artikel

Codes werden gescannt und bleiben im Audit-Log: Sie sind für immer.

**Lagerplätze.**

- Teile mit **fester Breite und führenden Nullen**, vom Großen zum Kleinen,
  durch Bindestrich getrennt: Zone oder Gang, Regal, Ebene, Fach
  (`A-01-01-01`). Mit fester Breite sortieren sie sich richtig, und die
  Schlangenlinie bei der Erzeugung nach Bereichen kommt in der richtigen
  Reihenfolge heraus
  ([Administration, 2.5](administracion/estandar.md#25-lagerplätze-nach-bereichen-maske-und-schlangenlinie)).
- Ohne Leerzeichen und ohne Akzente; das System akzeptiert Buchstaben,
  Ziffern, Punkt, Unterstrich, Schrägstrich und Bindestrich, bis 64 Zeichen.
  Immer Großbuchstaben, damit Etikett und Handeingabe übereinstimmen.
- Der Code trägt keine Bedeutung, die sich ändern kann (Mandant, Produktart,
  Temperatur): Das sind Attribute des Lagerplatzes, die sich ändern lassen,
  ohne den Code anzufassen.
- Druck das Etikett mit demselben Code, der im System steht.

**Artikel.**

- Die SKU ist pro Mandant eindeutig und lässt sich nach dem Anlegen nicht mehr
  ändern. Ein kurzes Präfix der Warengruppe hilft beim Lesen
  (`REF-BALATA-D`), aber pack keine Daten in die SKU, die sich ändern
  (Lieferant, Preis, Lagerplatz).
- Die Barcodes des Lieferanten sind nicht die SKU: Erfasse sie als Barcodes
  des Artikels (`item.barcode_add`), pro Mengeneinheit.
- Die **Basiseinheit** (die kleinste, die gezählt wird, zum Beispiel `PZA`)
  wird beim Anlegen des Artikels festgelegt und nicht mehr geändert; Kartons
  und Paletten sind zusätzliche Einheiten mit ihrem Faktor
  ([Administration, 3.3](administracion/estandar.md#33-verpackungseinheiten-stück-inner-karton-und-palette-mit-ti--hi)).

---

# Teil 3 · Was du lassen solltest und Checkliste

## 14. Was du lassen solltest

| Lass das | Warum | Was du stattdessen tust |
|---|---|---|
| **Einen Code mit Historie umbenennen** (Lagerplatz, SKU, Regel, Feld, Ereignis) | Bricht die Verbindung zu gedruckten Etiketten, Integrationen, alten Berichten und dem Audit-Log. Das System lässt den Code eines Lagerplatzes und die SKU eines Artikels nicht ändern | Neuen anlegen, Bestand per Befehl umlagern (`inventory.move`), alten archivieren |
| **Einen archivierten Code** für etwas anderes **wiederverwenden** | Die Historie des alten und des neuen vermischt sich in Berichten und Audits. Das System verhindert es: Der Code bleibt reserviert, auch wenn er archiviert ist | Einen neuen Code verwenden |
| **Die Basiseinheit bei vorhandenem Bestand ändern** | Alle Salden und Bewegungen sind in dieser Einheit; eine Änderung würde die Bedeutung jeder Zahl ändern. Das System lässt es nicht zu, und der Umgebungsvergleich markiert es als Konflikt | Neuer Artikel mit der richtigen Einheit und Umlagerung des Bestands |
| **Direkt in der Produktion ändern**, „weil es schneller geht“ | Kein Probelauf, kein Review, kein klarer Weg zurück | Der Weg aus Abschnitt 2, auch wenn er kurz ist |
| **Eine schon angewendete Migration bearbeiten** | Datenbanken, die sie schon ausgeführt haben, führen sie nicht noch einmal aus; sie laufen auseinander | Eine neue Migration |
| **Direkt in die Datenbank schreiben** (`UPDATE`, `DELETE`) | Umgeht Berechtigungen, Regeln, Salden und Audit-Log; der App-Benutzer hat nicht einmal `DELETE` | Ein Befehl (oder ein neuer in der lokalen Schicht) |
| **Einen Befehl des Kerns kopieren**, um eine Zeile zu ändern | Beim Update veraltet deine Kopie und bekommt keine Korrekturen mehr | `r.extend` in der lokalen Schicht |
| **`replace` verwenden, wenn `before` oder `after` reicht** | Ein Ersatz muss die ganze Logik des Originals mittragen | In `before` prüfen, in `after` reagieren |
| **Die Ausgänge in Test einschalten**, um „zu sehen, was passiert“ | Ein Testauftrag kann im echten ERP oder an einem Drucker in der Halle landen | Simulatoren und Test-Webhooks |
| **Eine sperrende Regel ohne Simulation aktivieren** | Kann in Minuten die ganze Kommissionierung stoppen | Simulieren, dann warnen (`warn`), dann sperren |
| **Viele Änderungen auf einmal einspielen** | Geht etwas schief, weiß niemand, welche es war | Eine nach der anderen |
| **Geheimnisse im Repository oder in einem Konfigurationspaket** | Bleiben für immer in der Historie | Umgebungsvariablen; das Paket schließt sie schon aus |

## 15. Checkliste, bevor du eine Änderung einspielst

Kopier sie in den Änderungsantrag und hak jeden Punkt ab.

**Für alle:**

- [ ] Es steht schriftlich fest, was sich ändert, warum und woran wir merken, dass es funktioniert.
- [ ] Es ist eine einzige Änderung (oder wenige, zusammenhängende).
- [ ] Sie wurde in Entwicklung oder Test aufgebaut, nicht in der Produktion.
- [ ] Sie lief im Probelauf (simulieren, validieren oder `dryRun`) und wurde
      mit Ausnahmefällen getestet, mit dem echten Handscanner, wenn sie die
      Halle betrifft.
- [ ] Ich weiß genau, wie sie zurückgesetzt wird (Abschnitt 5), und habe es in Test ausprobiert.
- [ ] Jemand anderes als die Person, die sie gemacht hat, hat sie geprüft und freigegeben.
- [ ] Es gibt ein vereinbartes Änderungsfenster, außerhalb der Spitze, mit Zeit zum Zurücksetzen.
- [ ] Die Halle weiß, was anders aussehen wird und wem sie Bescheid sagt.
- [ ] Neue Namen folgen Teil 2 und verwenden keine alten Codes wieder.
- [ ] Ich habe vor dem Übernehmen auf die Farbe der Leiste geschaut: Es ist die richtige Umgebung.

**Zusätzlich, wenn es Code ist:**

- [ ] Neuer Befehl mit Namen `dominio.accion` (mit eigenem Präfix, wenn er aus
      der lokalen Schicht kommt), Beschreibung auf Spanisch, Berechtigung und
      Negativtest für Berechtigungen.
- [ ] Bewegt er Bestand, läuft er über `applyMovement`; liest er eine
      einstellbare Regel, über `resolveSetting`.
- [ ] Neue Migration (nicht bearbeitet), kompatibel mit der vorherigen
      Codeversion.
- [ ] `pnpm -r typecheck`, `pnpm lint` und die Servertests grün.
- [ ] `pnpm docs:generate` ausgeführt, wenn sich ein Befehl, eine Abfrage oder
      eine Einstellung geändert hat; `pnpm docs:check` und `pnpm docs:enlaces` grün.
- [ ] Das passende Handbuch (Benutzer, Administration oder Technik) beschreibt
      das Neue, in derselben Änderung.
- [ ] CI grün vor dem Merge nach `main`.

```mermaid
flowchart TD
    A(["Änderung fertig"]) --> B{"Liste für alle<br/>vollständig?"}
    B -- "nein" --> X(["Wird noch nicht eingespielt"])
    B -- "ja" --> C{"Enthält sie Code?"}
    C -- "nein" --> E["Konfigurationspaket:<br/>vergleichen → prüfen → übernehmen"]
    C -- "ja" --> D{"Code-Liste vollständig<br/>und CI grün?"}
    D -- "nein" --> X
    D -- "ja" --> F["Nach main mergen und<br/>im Fenster ausrollen"]
    E --> G(["Erste Schicht begleitet"])
    F --> G
```
