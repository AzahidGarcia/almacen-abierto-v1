<!-- fuente: docs/procesos/administracion.md 39981cfaa40c -->
# Administration ohne Programmieren: Berichte, Rollen, eigene Felder und Betrieb ohne Netz

[Español](../../procesos/administracion.md) · [English](../../en/procesos/administracion.md) · [简体中文](../../zh-CN/procesos/administracion.md) · [日本語](../../ja/procesos/administracion.md) · [Português](../../pt-BR/procesos/administracion.md) · **Deutsch**

Block der zweiten Welle. Er deckt ab, was eine Administration oder
Schichtleitung konfigurieren muss, ohne jemanden aus der Programmierung um etwas
zu bitten, und was in der Lagerhalle passiert, wenn das Netz ausfällt. Basis:
Branch `fase-9` (Commit 28560e6). Arbeits-Branch: `ola2-admin`.

## 1. Warum es wichtig ist (aus Sicht einer echten Implementierung)

Bei einer WMS-Implementierung tun nicht die Wochen am meisten weh, in denen
Lagerplätze konfiguriert werden, sondern die mit „uns fehlt eine Angabe“: die
Zulassungsnummer des Arzneimittels, die Saison des Spielzeugs, die
Herstellerteilenummer eines Bremsbelags, die Kostenstelle des Auftrags. Wenn
jede neue Angabe eine Codeänderung verlangt, hinkt das System dem Betrieb
hinterher. Dasselbe gilt für Berichte („ich brauche, was in 30 Tagen abläuft, pro
Gang, in Excel, jeden Montag“) und für Rollen („die Nachtschichtleitung darf
keine Korrekturen freigeben“).

Kommerzielle WMS lösen das mit generischen Feldern (mehrere fügen zum Beispiel
fünf „freie Felder“ an LPN und Palette an), Berichtseditoren und nach Prozess
gruppierten Rollen. Hier wurde es von Grund auf mit derselben Absicht entworfen,
ohne Seiten oder Texte von irgendjemandem zu kopieren.

## 2. Prozesskatalog

### 2.1 Ein eigenes Feld definieren
- **Wer**: Administration (`custom_field.define`).
- **Was konfiguriert wird**: Entität (Artikel, Lagerplatz, Mandant, Partner,
  Auftrag, Auftragsposition, ASN, Wareneingang, LPN), stabiler Code, Bezeichnung,
  Typ (Text mit Höchstlänge, Zahl mit Minimum und Maximum, Datum, Werteliste,
  Ja/Nein), Pflichtfeld, Hilfetext für die erfassende Person, Reihenfolge.
- **Varianten**: Pflichtfeld nur für Neues; geschlossene Werteliste; Feld, das
  erst später ausgefüllt wird (zum Beispiel das Kennzeichen beim Öffnen des
  Wareneingangs).
- **Ausnahmen und was das System tut**:
  - Der Typ eines Felds, das schon Werte hat, soll geändert werden → wird mit
    der Anzahl vorhandener Werte abgelehnt; der Ausweg ist, ein anderes Feld
    anzulegen und das alte zu archivieren.
  - Ein Wert, den Datensätze schon verwenden, wird aus der Liste entfernt → wird
    abgelehnt, mit der Anzahl.
  - Ein neues Feld wird bei Tausenden vorhandenen Artikeln als Pflichtfeld
    markiert → wird angenommen, mit dem Hinweis, dass es ab diesem Moment
    verlangt wird (das Bearbeiten anderer Dinge an alten Datensätzen wird nicht
    gesperrt).
  - Liste mit doppelten Werten (wegen Groß- und Kleinschreibung) → wird abgelehnt.
  - Ein Feld wird archiviert → es wird nicht mehr abgefragt und nicht mehr
    angezeigt; die Werte bleiben erhalten und kommen zurück, wenn es erneut
    definiert wird.

### 2.2 Werte erfassen
- **Wer**: wer anlegt (Schichtleitung, Integrationen, Migration); einzelne
  Korrekturen durch die Schichtleitung (`custom_field.set_values`).
- **Wo**: beim Anlegen und Bearbeiten jeder Entität (`customFields`), in der
  Migrationsvorlage (`customFields.<codigo>`, `lines.customFields.<codigo>`) und
  einzeln für das, was keine Bearbeitungsseite hat (LPN, Auftragsposition).
- **Ausnahmen**:
  - Beim Anlegen fehlt ein Pflichtfeld → es wird nichts angelegt (dieselbe
    Transaktion).
  - Wert außerhalb der Liste oder des Bereichs, unmögliches Datum (30. Februar),
    zu langer Text, „vielleicht“ bei Ja/Nein → Meldung mit dem Wert und dem
    Zulässigen.
  - Falsch geschriebener Feldcode → wird mit der Liste gültiger Codes abgelehnt
    (verhindert Daten, die still verloren gehen).
  - Ein Pflichtfeld beim Bearbeiten leeren → wird abgelehnt.
  - Benutzer eines Mandanten versucht, einen Datensatz eines anderen Mandanten
    zu ändern → außerhalb des Zugriffsbereichs.
  - Wert, der aus Excel als Datums-Seriennummer oder als „sí“ kommt → wird
    umgewandelt.

### 2.3 Einen Bericht zusammenstellen, speichern, teilen und exportieren
- **Wer**: Die Schichtleitung stellt zusammen und teilt (`report.save`); wer
  `report.run` hat, führt das mit seiner Rolle Geteilte aus.
- **Was konfiguriert wird**: Quelle, Spalten (einschließlich eigener Felder),
  Filter, Gruppierung und Summen, Sortierung, Name, Rollen, mit denen geteilt
  wird; Obergrenzen `report.max_rows` und `report.timeout_seconds`.
- **Ausnahmen**:
  - Spalte, Quelle oder Operator, die nicht in der erlaubten Liste stehen →
    werden beim Probelauf und beim Speichern abgelehnt (erreichen nie die
    Datenbank).
  - Filterwert mit Anführungszeichen, `%` oder Injektionsversuchen → geht als
    Parameter und wird wörtlich gesucht.
  - Eine Textspalte summieren oder mitteln → wird abgelehnt.
  - Nach einer Spalte sortieren, die nicht im Bericht ist → wird erklärt.
  - Riesiger Bericht → wird an der Obergrenze abgeschnitten, mit dem Hinweis
    „füge Filter hinzu“; langsame Abfrage → wird nach Zeit abgebrochen, mit
    demselben Rat.
  - Benutzer, der auf ein Lager oder einen Mandanten beschränkt ist → Datenbank
    und Berichtsgenerator filtern; er sieht nie fremde Zeilen, auch wenn der
    geteilte Bericht diesen Filter nicht hat.
  - Bericht nicht mit meiner Rolle geteilt → erscheint nicht und läuft nicht.
  - Eine andere Schichtleitung will meinen Bericht ändern → kann sie nicht; sie
    speichert ihn als eigenen.
  - Text, der in einer CSV wie eine Excel-Formel aussieht → bekommt einen
    Apostroph vorangestellt.

### 2.4 Rollen pflegen
- **Wer**: Administration (und wer `role.upsert` hat).
- **Was konfiguriert wird**: Code, Name, wofür sie dient, Berechtigungen pro
  Prozess oder einzeln, Platzhalter pro Prozess (`pick.*`).
- **Ausnahmen**:
  - Die letzte Administratorin oder der letzte Administrator entzieht sich die
    Rolle, der Administrationsrolle wird `*` entzogen oder sie wird archiviert →
    die ganze Änderung wird abgelehnt.
  - Eine Rolle mit Benutzern archivieren → wird mit der Liste der Benutzer
    abgelehnt.
  - Eine archivierte Rolle zuweisen → wird abgelehnt.
  - Jemand ohne Administrationsrolle versucht, die Administrationsrolle zu
    vergeben oder zu ändern → wird abgelehnt.
  - Ein neuer Befehl aus einem Plugin → erscheint von selbst im Katalog mit
    seiner Beschreibung (oder unter „Sonstige“, wenn sein Präfix zu keinem
    bekannten Prozess gehört).

### 2.5 Einstellungen je Artikel und Lager
- **Fall**: Dieselbe SKU wird je nach Lager unterschiedlich behandelt (FEFO im
  Distributionszentrum, das Läden beliefert, FIFO im Nebenlager;
  unterschiedliche Mindestrestlaufzeit je Kanal).
- **Was konfiguriert wird**: jede Einstellung, die schon Artikel und Lager
  zulässt, auf der Ebene `item_warehouse`.
- **Ausnahmen**: Eine Einstellung, die diese Ebene nicht zulässt → wird
  abgelehnt; das Lager ergibt sich aus dem Lagerplatz, wenn die Regel nur den
  Lagerplatz kennt; das Entfernen der Einstellung führt wieder zur Vererbung.
- **Artikel und Mandant**: In diesem Modell gehört jeder Artikel einem Mandanten
  (`item.owner_id`, eindeutig pro Mandant und SKU), also ist „Artikel“ bereits
  „Artikel je Mandant“. Es wurde keine weitere Ebene hinzugefügt.

### 2.6 Kommissionierung ohne Netz
- **Echter Fall**: Das Signal geht in Gängen mit Metallregalen, in Kühlräumen
  oder ganz hinten im Hof verloren.
- **Ablauf**: Mit Netz speichert das Terminal die Abläufe und die Aufgabenliste;
  ohne Netz zeigt es sie weiter an (mit Hinweis und Uhrzeit der Kopie), lässt
  Aufgaben übernehmen und bestätigen und stellt jeden Befehl mit seinem
  Idempotenzschlüssel in die Warteschlange; sobald das Netz zurück ist, schickt
  es die Warteschlange der Reihe nach.
- **Ausnahmen**:
  - Die Antwort des Servers geht verloren, aber der Server hat angewendet → die
    Warteschlange sendet mit demselben Schlüssel erneut, und der Server gibt das
    ursprüngliche Ergebnis zurück (keine Dopplung).
  - Eine andere Person hat die Aufgabe übernommen, während kein Netz da war →
    `task_taken`; das Terminal zeigt „Conflicto al sincronizar“
    („Konflikt beim Synchronisieren“) mit den Details; es wird kein Bestand bewegt.
  - Eine andere Person hat die Aufgabe schon beendet → `task_closed`, wie oben.
  - Eine Aufgabe mit Bestätigung in der Warteschlange → wird in der Liste
    ausgeblendet, damit sie nicht zweimal kommissioniert wird.
  - Der Server lehnt aus einem anderen Grund ab (Bestand, Lagerplatz) → bleibt
    als Fehler unter „Nicht gesendet“, geht nie still verloren.

## 3. Herangezogene öffentliche Quellen

Nur genutzt, um gängige Praktiken zu verstehen; nichts aus ihrem Text, ihren
Seiten oder ihrem Code wurde kopiert.

1. Oracle WMS Cloud 25A, eigene Felder in eingehender und ausgehender LPN und
   in der Palette (fünf freie Felder, Verwendung in Regeln, API und Export):
   https://docs.oracle.com/en/cloud/saas/readiness/logistics/25a/wms25a/25A-wms-wn-f36617.htm
2. NetSuite, Berechtigungen von Warehouse Management nach Prozess gruppiert
   (Wareneingang, Bestand, Warenausgang) mit Rollen für Leitung und Bedienung:
   https://docs.oracle.com/en/cloud/saas/netsuite/ns-online-help/section_156520480478.html
3. Microsoft Dynamics 365, Konfiguration der Felder der mobilen Lager-App
   (Erfassungsmodus, Eingabetyp):
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/configure-app-field-names-priorities-warehouse
4. Cleverence, Wareneingang ohne Netz: lokale Warteschlange,
   Idempotenzschlüssel pro Transaktion, deterministische Konfliktregeln und
   Vorabladen der Daten:
   https://www.cleverence.com/articles/business-blogs/offline-warehouse-receiving-4837/
5. OWASP, Formelinjektion in CSV (Zeichen, die sie auslösen, und Abhilfe):
   https://community.owasp.org/attacks/CSV_Injection
6. AWS Prescriptive Guidance, Empfehlungen zur Sicherheit auf Zeilenebene (RLS)
   in mandantenfähigem PostgreSQL:
   https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/rls.html

## 4. Lückenmatrix

Stand gegen `fase-9` (vorher) und gegen diesen Branch (nachher). Tests in
`apps/server/test/administracion.test.ts`, sofern nicht anders angegeben.

| Prozess / Ausnahme | Vorher | Nachher | Nachweis |
|---|---|---|---|
| Felder je Entität definieren (9 Entitäten, 5 Typen) | fehlt | erfüllt | `custom_field.define`; Test "define campos de cada tipo…" |
| Pflichtfeld beim Anlegen (legt nichts an, wenn es fehlt) | fehlt | erfüllt | derselbe Test |
| Wert außerhalb von Liste / Bereich / Datum / Ja-Nein / falsch geschriebener Code | fehlt | erfüllt | "rechaza valores fuera de la lista…" |
| Teilweise Bearbeitung, optionales Feld leeren, Pflichtfeld nicht leeren, Audit | teilweise (`attributes` frei, ohne Prüfung) | erfüllt | "en edición solo cambia lo que viene…" |
| Felder in Lagerplatz, Partner, Auftrag, Positionen, ASN, Wareneingang | fehlt | erfüllt | "ubicación, dueño, socio, pedido…" |
| Einzelerfassung (LPN) und Trennung nach Mandant | fehlt | erfüllt | "captura valores sueltos de un LPN…" (RLS `owner_isolation`) |
| Typänderung / genutzten Wert entfernen / archivieren | fehlt | erfüllt | "no deja romper datos guardados…" |
| Felder in Migrationsvorlage und Import | fehlt | erfüllt | "la plantilla de migración trae una columna por campo…"; `/api/import/template` |
| Felder in Anlage- und Bearbeitungsformularen | fehlt | erfüllt | `components/CustomFields.tsx` in `SchemaForm`; Seite `/campos` |
| Zugriff von Regeln auf Felder | fehlt | erfüllt | `wms.custom_values()`, `getCustomValues()`, `getCustomValuesMany()` |
| Berichte: Quellen, Spalten, Filter, Sortierung | fehlt (nur feste KPIs) | erfüllt | "arma un reporte de inventario…" |
| Berichte: gruppieren und summieren | fehlt | erfüllt | "agrupa y totaliza…" |
| Berichte: erlaubte Liste / Injektion / `%` wörtlich | fehlt | erfüllt | "solo acepta columnas y operadores…" |
| Berichte: Zugriffsbereich nach Mandant und Lager, Zeilenobergrenze | fehlt | erfüllt | "respeta el alcance por dueño y por almacén…" |
| Berichte: speichern, mit Rolle teilen, fremde Änderungen, archivieren | fehlt | erfüllt | "guarda, comparte con un rol…" |
| XLSX und CSV exportieren (mit Formelschutz) | teilweise (CSV von Tabellen im Browser) | erfüllt | "exporta a XLSX y a CSV por HTTP…"; `/api/reports/export` |
| Zeitlimit für Berichte | teilweise (20 s allgemein) | erfüllt | `report.timeout_seconds` (ohne automatischen Test: siehe offene Punkte) |
| Rollen: Katalog nach Prozess mit Beschreibung | fehlt | erfüllt | "el catálogo agrupa los permisos…" (jeder Befehl erscheint) |
| Rollen: kopieren, bearbeiten, Benutzer je Rolle, archivieren | teilweise (`role.upsert` per API) | erfüllt | "copia un rol, lo edita…"; Seite `/roles` |
| Organisation nie ohne Administration lassen | fehlt | erfüllt | "nunca deja a la organización sin administrador" |
| Einstellungen je Artikel und Lager | fehlt | erfüllt | "el mismo artículo usa FEFO en un almacén y FIFO en otro" |
| Einstellungen je Artikel und Mandant | erfüllt (der Artikel gehört einem Mandanten) | erfüllt | Datenmodell `item.owner_id` |
| Ohne Netz: Warteschlange mit Idempotenz | erfüllt (Warteschlange) / fehlt (Aufgaben ohne Netz) | erfüllt | `lib/offline.ts`; "el mismo comando reenviado con su llave…" |
| Ohne Netz: Kopie von Aufgaben und Abläufen | fehlt | erfüllt | `cachedQuery`, `useCachedQuery`; `apps/e2e/tests/sin-red.spec.ts` |
| Ohne Netz: sichtbarer Konflikt | teilweise (allgemeiner Fehler unter „Nicht gesendet“) | erfüllt | `reason` task_taken/task_closed; Banner im RF; "si otra persona tomó la tarea…" |
| E2E-Test mit unterbrochenem Netz | fehlt | geschrieben (hier nicht ausgeführt) | `apps/e2e/tests/sin-red.spec.ts` |

## 5. Designentscheidungen

- **Werte in eigener Tabelle** (`custom_field_value`) und nicht in `attributes`:
  Nur Artikel und Lagerplatz haben `attributes`, und dort liegen Schlüssel des
  Kerns (`abc_class`, `fixed_location`); es müssen keine neun Tabellen geändert
  werden, die auch andere Blöcke ändern; jeder Wert speichert, wer und wann;
  die Trennung nach Mandant erfolgt in der Datenbank. Kosten: ein zusätzlicher
  Lesezugriff pro Datensatz (in Berichten ein `LATERAL` pro verwendeter Entität).
- **Berichte ohne SQL vom Benutzer**: Jede Quelle ist ein festes `FROM` mit
  festen Spalten; eigene Felder kommen mit ihrem Code als Parameter hinein.
  Zusammengesetzt wird mit `unsafe` nur mit Text aus der erlaubten Liste und
  Werten `$n`.
- **Spontanes Zusammenstellen verlangt `report.save`**: Wer nur Berichte
  ausführt, kann keine vollständigen Quellen erkunden, nur das, was mit ihm
  geteilt wurde.
- **Die letzte Administration** wird nach der Änderung in derselben Transaktion
  geprüft: Bleibt null übrig, wird alles zurückgerollt.

## 6. Offen (ehrlich gesagt)

- **Der E2E-Test ohne Netz lief hier nicht**: Dieser Rechner hat keine Browser.
  Er wurde für die CI geschrieben (Chromium, Firefox, WebKit, Handy und Tablet),
  und es wurde geprüft, dass Playwright ihn auflistet; die Serverlogik dahinter
  ist getestet.
- **LPN als Pflichtfeld beim Anlegen**: LPN entstehen implizit beim Annehmen
  oder Umlagern; ein Pflichtfeld der LPN wird dort nicht verlangt (es wird nur
  mit `custom_field.set_values` erfasst). Wenn der Block „lpn“ seinen
  Anlagebefehl ergänzt, reichen `customFields: customFieldsInput('lpn')` und
  `saveCustomFields(...)`.
- **Bei der Blindannahme spontan angelegte Artikel** verlangen keine Pflichtfelder.
- **Felder im RF-Terminal**: Es wurde kein Schritt ergänzt, um eigene Felder in
  den Abläufen der Lagerhalle zu erfassen (zum Beispiel das Kennzeichen beim
  Öffnen des Wareneingangs).
- **Geplante Berichte** (die Excel-Datei jeden Montag per E-Mail schicken):
  nicht umgesetzt; dafür braucht es den E-Mail-Kanal und die Jobwarteschlange.
- **Das Zeitlimit des Berichts** hat keinen automatischen Test (eine langsame
  Abfrage in der CI zu erzwingen ist fragil).
- **Ohne Netz ist die Kopie der Aufgaben** die letzte Ansicht mit Netz; eine neue
  Aufgabe, die freigegeben wird, während kein Signal da ist, erscheint erst nach
  dem Wiederverbinden.
- **Fehlmenge ohne Netz** (`pick.short`) braucht weiterhin Netz: Sie fordert
  eine Zählung an und sucht auf dem Server einen anderen Lagerplatz.
