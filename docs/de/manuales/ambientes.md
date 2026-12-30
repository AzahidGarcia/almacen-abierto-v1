<!-- fuente: docs/manuales/ambientes.md 90e0ee4ee2a4 -->
# Umgebungen: Produktion, Test, Entwicklung und Archiv

[Español](../../manuales/ambientes.md) · [English](../../en/manuales/ambientes.md) · [简体中文](../../zh-CN/manuales/ambientes.md) · [日本語](../../ja/manuales/ambientes.md) · [Português](../../pt-BR/manuales/ambientes.md) · **Deutsch**

## Auf einen Blick

- **Was es ist:** Umgebungen (Produktion, Test, Entwicklung und Archiv): wie du erkennst, in welcher du bist, und wie du die Konfiguration von einer in die andere bringst, mit einem Paket, das exportiert, verglichen und übernommen wird.
- **Direkt zu:** [3. Der typische Ablauf](#3-der-typische-ablauf) · [4. Was im Paket mitreist](#4-was-reist-im-paket-mit-und-was-nicht) · [5. Den Vergleichsbericht lesen](#5-so-liest-du-den-vergleichsbericht) · [9. Befehle](#9-befehle) · [14. Produktion nach Test kopieren](#14-produktion-nach-test-kopieren-anonymisiert) · [17. Was fehlt](#17-was-fehlt-oder-simuliert-ist-ehrlich)

Fast jedes Unternehmen hat mehr als eine Kopie des Systems. In einer wird
wirklich gearbeitet, in den anderen wird getestet, programmiert oder Altes
nachgeschlagen. Dieses Handbuch erklärt, wozu jede da ist und wie du die
Konfiguration von einer in die andere bringst, ohne etwas kaputt zu machen.

- **Teil 1, für alle** (IT-Wissen ist nicht nötig): was jede Umgebung ist, wie
  du erkennst, in welcher du bist, der typische Ablauf und was du tun und
  lassen solltest.
- **Teil 2, für die Technik**: Variablen, Befehle, Dateiformat, Konflikte und
  wie man sie löst, anonymisierte Kopie, Archiv und CI/CD.

---

# Teil 1 · Für alle

## 1. Was ist eine Umgebung?

Denk an ein Restaurant. In der **Küche im Service** entstehen die Gerichte,
die bezahlt werden: Dort wird nicht experimentiert. Bevor ein neues Gericht
auf die Karte kommt, probiert der Küchenchef es in einer **Versuchsküche** mit
denselben Zutaten aus. Und die Bons vom letzten Jahr liegen in einem
**Aktenschrank**, falls jemand nachfragt.

Mit almacen-abierto ist es genauso. Jede Umgebung ist eine vollständige
Installation (eigener Server, eigene Datenbank) mit einem anderen Zweck:

| Umgebung | Farbe in der Leiste | Wofür | Wer sich anmeldet | Daten | Geht etwas nach außen? |
|---|---|---|---|---|---|
| **Produktion** | Grün | Betrieb: wirklich annehmen, kommissionieren, versenden | Das ganze Personal | Die echten | Ja: Aufträge ans ERP, Etiketten an die Drucker, Befehle an die Geräte |
| **Test** | Bernstein | Eine Änderung (eine Regel, einen neuen Lagerplatz, eine Einstellung) testen, bevor sie in die Produktion geht; schulen | Schichtleitung, Administration, wer schult | Kopie der Produktion **ohne personenbezogene Daten** | Nein (gesperrt), außer jemand aus der Technik gibt es bewusst frei |
| **Entwicklung** | Lila | Programmieren und experimentieren | Wer programmiert | Erfunden oder aus der Demo | Nein (gesperrt) |
| **Archiv** | Grau | Alten Betrieb nachschlagen (Audits, Reklamationen, frühere Jahre) | Wer nachschlägt | Ein fester Stand zu einem Datum | Nein, und außerdem **lässt sich nichts erfassen** |

Du kannst mehr haben (zum Beispiel eine für Schulungen): Jeder Name, der nicht
einer der vier ist, wird als **Test** behandelt; das ist das Sicherste.

## 2. Woran erkenne ich, wo ich bin?

Oben rechts in der App steht ein farbiges Etikett mit dem Namen der Umgebung:
**PRODUKTION** in Grün, **TEST** in Bernstein, **ENTWICKLUNG** in Lila oder
**ARCHIV** in Grau. Außerhalb der Produktion erscheint zusätzlich ein dünner
Streifen in derselben Farbe am oberen Bildschirmrand.

Siehst du kein Etikett, gibt der Server nicht an, in welcher Umgebung er
läuft: Sag der Person Bescheid, die ihn installiert hat (es fehlt die Variable
`APP_ENV`, siehe Teil 2).

> Goldene Regel: **Bevor du etwas Wichtiges erfasst, schau auf die Farbe.**
> Wenn du einen echten Lkw annehmen willst und die Leiste bernsteinfarben ist,
> bist du in Test.

## 3. Der typische Ablauf

```mermaid
flowchart LR
    D["Entwicklung<br/>(wird programmiert und kurz getestet)"] -->|"Konfigurationspaket"| P["Test<br/>(Schichtleitung prüft mit realitätsnahen Daten)"]
    P -->|"Konfigurationspaket<br/>vergleichen → prüfen → übernehmen"| R["Produktion<br/>(echter Betrieb)"]
    R -->|"tägliches Backup, anonymisiert"| P
    R -->|"Backup zu einem Datum, nur lesen"| A["Archiv"]
```

In Worten:

1. Jemand bereitet eine Änderung der **Konfiguration** vor (zum Beispiel neue
   Lagerplätze, eine Regel „keine Chemikalien über Lebensmitteln“ oder eine
   neue Rolle), in Entwicklung oder direkt in Test.
2. Sie wird in Test **getestet**: Testaufträge werden angenommen und
   kommissioniert, um zu sehen, ob die Regel tut, was sie soll.
3. Aus Test wird eine Datei mit der Konfiguration **heruntergeladen** (das
   „Paket“).
4. In der Produktion wird diese Datei **verglichen**: Das System sagt, was neu
   ist, was sich ändert (mit vorher und nachher) und was kollidiert. Noch wird
   nichts gespeichert.
5. Eine Person prüft den Bericht, und wenn sie einverstanden ist, **übernimmt**
   ihn jemand aus der Technik. Alles geht auf einmal hinein oder gar nichts,
   und es landet im Audit-Log.
6. Ab und zu wird Test mit einer Kopie der Produktion ohne personenbezogene
   Daten **aufgefrischt**, damit Test der Wirklichkeit ähnelt.
7. Beim Jahresabschluss (oder wann immer nötig) kommt eine Kopie der
   Produktion ins **Archiv**, um sie getrennt nachschlagen zu können.

### 3.1 So kommt eine Änderung von Test in die Produktion

```mermaid
flowchart TD
    A["In Test: Administration → Umgebungen → Datei herunterladen"] --> B["In der Produktion: Administration → Umgebungen → Datei wählen"]
    B --> C{"Hat der Bericht Konflikte?"}
    C -- "Ja" --> D["Den Grund für jeden lesen.<br/>In Test beheben oder in der Produktion von Hand"]
    D --> A
    C -- "Nein, oder es sind Teile, die wir nicht mitnehmen wollen" --> E{"Sind die Änderungen die erwarteten?"}
    E -- "Nein" --> F["Nicht übernehmen. Prüfen, was sich in Test geändert hat"]
    E -- "Ja" --> G["Jemand aus der Technik führt aus: pnpm entorno:aplicar archivo.json"]
    G --> H["Alles in einer einzigen Transaktion, mit Berechtigungen, Audit-Log und Freigaben"]
    H --> I{"Hat etwas eine Freigabe verlangt?"}
    I -- "Ja" --> J["Eine andere Person gibt es unter Freigaben frei"]
    I -- "Nein" --> K["Fertig. Ein neuer Vergleich ergibt 'nichts zu übernehmen'"]
    J --> K
```

## 4. Was reist im Paket mit und was nicht?

**Reist mit** (die Konfiguration und die Stammdaten):

- Mehrstufige Einstellungen (Organisation, Lager, Zone, Lagerplatz, Klasse, Warengruppe, Artikel, Mandant).
- Rollen und ihre Berechtigungen.
- Regeln: Warengruppen, Lagergruppen und ihre Zuordnungen,
  Verträglichkeitsmatrix (nass gegen trocken, Chemikalien gegen Lebensmittel),
  eigene Regeln (mit ihrem Status: Entwurf, im Test, aktiv …).
- Lager, Zonen, Lagerplatztypen und Lagerplätze.
- Artikel mit ihren Einheiten (Stück, Karton, Palette, TI×HI), Barcodes und physischer Handhabung.
- Bestandsmandanten.
- Wellenvorlagen.
- Externe Geräte (Drucker, Scanner, Waagen …) **ohne ihr Token**.
- Gespeicherte Ansichten pro Rolle.
- Eigene Felder (die Definition, nicht die Werte).

**Reist nicht mit** (gehört zu jeder Umgebung selbst):

- Bestand, Bewegungen, Aufträge, Wareneingänge, Zählungen, Beladungen: Der
  **Betrieb** wird nie mit dem Paket kopiert.
- Benutzer, Passwörter, zweiter Faktor, Sitzungen und API-Schlüssel.
- Geräte-Tokens (in jeder Umgebung wird ein neues vergeben) und Geheimnisse jeder Art.
- Personenbezogene Daten: Kontakte von Kunden und Lieferanten, Lieferadressen, Fahrer.
- Persönliche Ansichten jeder Person.

Alles läuft **über Codes** („Lager WH1“, „Lagerplatz A-01-01-01“, „Artikel
LECHE-1L“), nie über interne Nummern: Diese Nummern ändern sich von Umgebung zu
Umgebung, die Codes nicht.

## 5. So liest du den Vergleichsbericht

Der Bericht beginnt mit einer kurzen Zusammenfassung, danach folgen die Details:

| Wort | Was es bedeutet | Was passiert beim Übernehmen? |
|---|---|---|
| **Neu** | Steht in der Datei, aber nicht in dieser Umgebung | Wird angelegt |
| **Ändert** | Steht in beiden, mit unterschiedlichen Daten. Gezeigt wird vorher → nachher | Wird aktualisiert |
| **Gleich** | Steht in beiden, identisch | Wird nicht angefasst |
| **Nur im Ziel** | Steht in dieser Umgebung, aber nicht in der Datei | **Wird nicht gelöscht.** Es gibt nur einen Hinweis (oder es wird archiviert, wenn jemand aus der Technik das ausdrücklich verlangt) |
| **Konflikt** | Dieser Teil lässt sich nicht ohne Risiko übernehmen. Der Grund wird genannt | Dieser Teil wird **nicht übernommen**; der Rest schon |

Beispielbericht:

```text
## Kurz gesagt
- 12 neue Dinge, die angelegt werden.
- 3 Dinge, die schon existieren und sich ändern.
- 420 gleiche Dinge (werden nicht angefasst).
- 1 Ding, das nur im Ziel existiert (wird nicht gelöscht; es wird nur darauf hingewiesen).
- 2 mit Konflikt: Diese Teile werden NICHT übernommen. Den Grund für jeden findest du unten.

## Konflikte (werden nicht übernommen)
- Lagerplätze · WH1/A-01-01-01: Der Lagerplatz hat in dieser Umgebung 24 Einheiten: maxWeightKg wird nicht geändert. Leere ihn oder ändere es von Hand.
- Artikel und ihre Einheiten · DEMO/LECHE-1L: Die Einheit CAJA ändert sich von 12 auf 6 Stück und hat in dieser Umgebung schon 24 Einheiten: Diese Änderung wird abgelehnt. Lege eine andere Einheit an (zum Beispiel CAJA2).

## Änderungen (vorher → nachher)
- Lager · WH1
  - name: Nombre viejo → Almacén WH1
```

## 6. Was du tun solltest und was nicht

**Ja:**

- Schau vor dem Erfassen auf die Farbe der Leiste.
- Teste jede Änderung an Regeln oder Lagerplätzen in Test, bevor sie in die Produktion geht.
- Vergleiche immer vor dem Übernehmen und lies die Konflikte.
- Bewahre die Konfigurationsdateien mit Datum auf (oder in git, siehe Teil 2): Sie sind die Historie, was wann übertragen wurde.
- Frische Test regelmäßig mit einer anonymisierten Kopie der Produktion auf.

**Nein:**

- Erfasse keinen echten Betrieb in Test und keine Tests in der Produktion.
- Bring keine Personendaten (Kunden, Fahrer, Benutzer) nach Test, außer über die anonymisierte Kopie.
- Gib die Ausgänge von Test (Nachrichten ans ERP, Drucker in der Halle) nicht „zum Ausprobieren“ frei: Ein Testauftrag kann im echten ERP landen.
- Nutze das Archiv nicht zum Erfassen (es lässt das nicht zu) und nicht für den Betrieb.
- Übernimm kein Paket, wenn der Bericht Änderungen enthält, die niemand erwartet hat.

## 7. Seite Umgebungen (Administration → Umgebungen)

Wer die Berechtigung hat, sieht im Menü **Administration** den Eintrag
**Umgebungen** (neben Einstellungen). Dort:

1. **Du bist in**: die Umgebung dieses Servers und ob Nachrichten und Ausdrucke nach außen gehen.
2. **Konfiguration dieser Umgebung herunterladen**: lädt die Datei (das Paket) herunter.
3. **Ansehen, was sich hier ändern würde**: Du wählst eine Datei, die du aus
   einer anderen Umgebung heruntergeladen hast, und siehst die Zusammenfassung
   (neu, ändert sich, gleich, nur hier, mit Konflikt), die Liste der Konflikte
   mit ihrem Grund, die Änderungen mit vorher und nachher und das Neue. Es
   wird verglichen **und ein Probelauf gemacht**, ohne etwas zu speichern.

Übernommen wird bewusst nicht im Web: Das ist eine große Änderung, die jemand
aus der Technik mit einem Befehl ausführt (Teil 2), damit sie in einer
einzigen Transaktion läuft und ihr Bericht gespeichert wird.

---

# Teil 2 · Für die Technik

## 8. Umgebungskennzeichnung: `APP_ENV`

Jeder Server gibt seine Umgebung mit einer Umgebungsvariable an:

| Variable | Werte | Wirkung |
|---|---|---|
| `APP_ENV` | `produccion`, `pruebas`, `desarrollo`, `archivo` (nimmt auch `prod`, `test`, `qa`, `staging`, `dev`, `archive` … an; jeder andere Wert = `pruebas`) | Etikett und Farbe in der Leiste (`GET /api/environment`, öffentlich); Sperre der Ausgänge außerhalb der Produktion; bei `archivo` lehnt der Bus jede Erfassung ab |
| `PERMITIR_SALIDAS` | kommagetrennte Liste: `webhooks`, `impresoras` oder `todas` | Gibt diese Ausgänge außerhalb der Produktion bewusst frei |

Was außerhalb der Produktion gesperrt wird (Code in `apps/server/src/core/ambiente.ts`):

- **Webhooks** (`webhook.deliver`, `modules/integrations.ts`): Es wird nichts
  gesendet; die Zustellung wird mit Grund als fehlgeschlagen protokolliert,
  ohne neue Versuche.
- **Direktdruck** per TCP an registrierte Drucker (`label.print`,
  `lpn.print`): Der Befehl antwortet mit einem klaren Konflikt. Druck über das
  Geräte-Gateway wird hier nicht gesperrt: In einer anonymisierten Kopie sind
  die Geräte deaktiviert und haben ein neues Token, sodass sich das Gateway der
  Halle nicht verbinden kann.
- In **archivo** lehnt der Bus außerdem jeden Befehl ab, außer den
  persönlichen (`me.*`, eigene Ansichten), damit man sich anmelden und
  nachschlagen kann.

Ohne `APP_ENV` verhält sich der Server wie bisher (ohne Etikett und ohne
Sperre), damit bestehende Installationen nicht kaputtgehen, und `/api/doctor`
(Seite Sicherheit) weist darauf hin, dass sie fehlt. **Setze sie auf allen
Servern.**

## 9. Befehle

Alle arbeiten mit der Datenbank aus `DATABASE_URL` (der Umgebung, in der sie
laufen): **Exportiert wird in der Quelle**, **verglichen und übernommen im
Ziel**.

```bash
# In der QUELLE (zum Beispiel Test): erzeugt das Paket
pnpm entorno:exportar -- --org MIEMPRESA --salida config/paquete.json
pnpm entorno:exportar -- --secciones ubicaciones,articulos --salida solo-maestros.json

# Im ZIEL (zum Beispiel Produktion): vergleicht und macht einen Probelauf, ohne etwas zu speichern
pnpm entorno:comparar config/paquete.json -- --reporte comparacion.md --json comparacion.json

# Im ZIEL: vergleicht, macht einen Probelauf, fragt nach und übernimmt in einer einzigen Transaktion
pnpm entorno:aplicar config/paquete.json -- --usuario admin --reporte aplicado.md
```

Im Docker-Image (ohne `tsx`): `docker compose exec app node dist/cli/entorno.js comparar /ruta/paquete.json`.

Optionen:

| Option | Wofür |
|---|---|
| `--org CODIGO` | Organisation. Hat die Datenbank nur eine, ist sie nicht nötig |
| `--usuario NOMBRE` | Wer übernimmt (standardmäßig `admin`). Es gelten die Berechtigungen und der Bereich dieser Person, und jede Änderung landet auf ihren Namen im Audit-Log |
| `--secciones a,b` | Beim Export nur diese Abschnitte |
| `--salida`, `--reporte`, `--json` | Ausgabedateien (Pfade relativ zu dem Ort, an dem du den Befehl eintippst) |
| `--archivar-sobrantes` | Archiviert, was nur im Ziel existiert (standardmäßig gibt es nur einen Hinweis). Löscht nie |
| `--si` | Übernimmt ohne Rückfrage (CI) |
| `--falla-si-conflictos` | Exit-Code 2, wenn es Konflikte gibt (CI) |

Auch per API (Berechtigungen `environment.export` und `environment.compare`;
die Rolle admin hat sie; sie erscheinen im Katalog unter Rollen):

- `GET /api/environment/export` lädt das Paket herunter (läuft über die
  Abfrage `view.environment_export`, die den Mandantenbereich der Person
  berücksichtigt, die herunterlädt).
- `POST /api/environment/compare` mit `{ "paquete": {...}, "archivarSobrantes": false }`
  vergleicht **und macht einen Probelauf**. Gibt `{ informe, texto }` zurück.
- Die Abfrage `view.environment_compare` vergleicht ohne Probelauf (nur lesend).

## 10. So funktioniert es intern

Code: `apps/server/src/entorno/secciones.ts` (was gelesen wird und welche
Befehle jeder Abschnitt ausführt) und `apps/server/src/entorno/paquete.ts`
(exportieren, vergleichen, Probelauf, übernehmen, Bericht).

1. **Planen.** In einer nur lesenden Transaktion im Ziel wird jeder Abschnitt
   gelesen, den das Paket mitbringt, und über den Schlüssel (Code) abgeglichen.
   Jeder Datensatz kommt als `nuevo`, `cambiado` (Liste der Felder mit vorher
   und nachher), `igual` oder `solo_destino` heraus. Jeder Abschnitt
   entscheidet, welche Befehle des Bus er ausführt und welche Teile er sperrt
   (mit Grund).
2. **Probelauf.** Alle Befehle laufen mit `dryRun` in einer Transaktion, die
   am Ende zurückgerollt wird, jeder Datensatz in seinem eigenen Savepoint.
   Was fehlschlägt (Berechtigungen, Bereich, fachliche Prüfungen, eigene
   Regeln, Verweise, die es nicht gibt), wird als Konflikt notiert und aus dem
   Plan genommen; das wiederholt sich, bis alles durchgeht (was von etwas
   Fehlgeschlagenem abhing, fällt ebenfalls heraus).
3. **Übernehmen.** Was den Probelauf bestanden hat, läuft mit
   `bus.executeInTx` in **einer einzigen Transaktion**: Jeder Befehl prüft
   seine Eingabe, Berechtigung und seinen Bereich, schreibt sein `command_log`
   und sein Audit-Log, löst seine Ereignisse aus und legt, falls verlangt,
   seine Freigabeanfrage an. Schlägt irgendein Befehl fehl, wird alles
   zurückgerollt, und der Bericht sagt, warum.
4. **Idempotenz.** Wer dieselbe Datei zweimal übernimmt, ändert beim zweiten
   Mal nichts: Der Vergleich ergibt überall „gleich“, und es gibt keine
   Befehle auszuführen (das prüft `ambientes.test.ts`). Feste
   Idempotenzschlüssel werden bewusst nicht verwendet: Hat jemand das Ziel von
   Hand geändert, wird erneut mit dem verglichen, was heute da ist.

Reihenfolge: Rollen, Mandanten, Klassen, Warengruppen, Lagerplatztypen, Lager,
Zonen, Lagerplätze, Artikel, Gruppen, Gruppenzuordnungen, Verträglichkeit,
eigene Felder, Einstellungen, eigene Regeln, Wellenvorlagen, Geräte und
Ansichten pro Rolle. Was archiviert wird, kommt zuletzt und in umgekehrter
Reihenfolge.

## 11. Dateiformat

JSON mit sortierten Schlüsseln (wird immer gleich geschrieben: lässt sich in
git versionieren und als Diff ansehen). Gekürztes Beispiel:

```json
{
  "formato": "almacen-abierto/paquete-configuracion",
  "version": 1,
  "generado": "2026-12-23T20:00:00.000Z",
  "origen": { "ambiente": "pruebas", "organizacion": "MIEMPRESA" },
  "huella": "5b1c…",
  "secciones": {
    "almacenes": [{ "address": {}, "code": "WH1", "name": "Almacén WH1", "timezone": "America/Mexico_City" }],
    "ubicaciones": [{ "warehouseCode": "WH1", "code": "A-01-01-01", "zoneCode": "STO", "role": "storage", "maxWeightKg": 900, "pickSequence": 5, "...": "..." }],
    "articulos": [{ "ownerCode": "MIEMPRESA", "sku": "LECHE-1L", "baseUom": "PZA",
                    "uoms": [{ "uom": "CAJA", "factor": 12, "level": "case", "...": "..." }],
                    "barcodes": [{ "barcode": "7501055300013", "uom": "PZA" }], "...": "..." }],
    "ajustes": [{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "WH1", "warehouseCode": null, "value": "FEFO" }]
  }
}
```

`huella` ist der sha256 von `secciones`: Zwei Dateien mit demselben Fingerabdruck
enthalten genau dasselbe. Ein Server lehnt Pakete einer neueren Version als
seiner eigenen ab, ebenso Abschnitte, die er nicht kennt.

| Abschnitt | Schlüssel | Verwendete Befehle |
|---|---|---|
| `roles` | Code | `role.upsert` · archivieren: `role.archive` |
| `duenos` | Code | `owner.create` · archivieren: `owner.archive` (braucht Freigabe) |
| `clases` | Code | `item_class.create` |
| `familias` | Code | `item_family.create`, `item_family.update` · archivieren: `item_family.archive` |
| `tipos_ubicacion` | Code | `location_type.create` |
| `almacenes` | Code | `warehouse.create`, `warehouse.update` · archivieren: `warehouse.archive` (braucht Freigabe) |
| `zonas` | Lager/Code | `zone.create` |
| `ubicaciones` | Lager/Code | `location.create`, `location.update` · archivieren: `location.archive` |
| `articulos` | Mandant/SKU | `item.create`, `item.update`, `item.uom_set`, `item.barcode_add`, `item.family_assign`, `item.handling_set` · archivieren: `item.archive` |
| `grupos_almacenaje` | Code | `storage_group.create`, `storage_group.update` · archivieren: `storage_group.archive` |
| `grupos_asignaciones` | Gruppe/Typ/Mandant/Code | `storage_group.assign` · archivieren: `storage_group.unassign` |
| `compatibilidad` | Gruppenpaar/Lager/Zone | `storage_group.rule_set` · archivieren: `storage_group.rule_clear` |
| `campos_personalizados` | Entität/Code | `custom_field.define` · archivieren: `custom_field.archive` |
| `ajustes` | Schlüssel@Ebene:Lager/Code | `setting.set` · archivieren: `setting.clear` (erbt wieder) |
| `reglas_propias` | Code | `rule.create`, `rule.update`, `rule.set_status` (Aktivieren kann eine Freigabe verlangen) |
| `plantillas_ola` | Lager/Code | `wave.template_set` |
| `equipos` | Code | `device.register` (neues Token im Ziel), `device.update` · archivieren: `device.archive` |
| `vistas_por_rol` | Rolle/Tabelle/Name | `view_pref.save` · archivieren: `view_pref.archive` |
| `disenos` | Typ/Lager/Schlüssel (nur Veröffentlichtes: Abläufe am Handscanner, Makros und Befehlstexte) | `flow.save_draft` + `flow.publish`, `macro.save_draft` + `macro.publish`, `command_text.publish` (werden gegen die Befehle und Regeln des Ziels geprüft; die Hinweise wurden schon in der Quelle akzeptiert) · archivieren: `flow.rollback`, `macro.rollback`, `command_text.rollback` |

## 12. Unterschiede in den Daten zwischen Umgebungen

Umgebungen sind nie identisch. Was du wissen musst:

- **IDs taugen nicht zwischen Umgebungen**; deshalb läuft alles über Codes.
  Ändert sich ein Code (zum Beispiel ein umbenannter Lagerplatz), ist das für
  das Paket ein neuer Lagerplatz, und der alte steht als „nur im Ziel“ da.
- **Der Standardmandant heißt wie die Organisation.** Verwende in allen
  Umgebungen denselben Organisationscode (`pnpm org:create -- --org
  MIEMPRESA`); sonst erscheinen die Artikel des Standardmandanten als neue
  Artikel eines anderen Mandanten.
- **Das Ziel hat Betrieb, die Quelle vielleicht nicht.** Deshalb werden
  riskante Änderungen bei vorhandenem Bestand gesperrt (Abschnitt 13).
- **Das Ziel kann mehr haben.** Zusätzliche Verpackungen oder Barcodes an
  einem Artikel zählen nicht als Änderung (es gibt keinen Befehl, sie zu
  entfernen, und sie stören nicht). Ganze zusätzliche Datensätze erscheinen
  als „nur im Ziel“.
- **Manche Befehle fügen nur hinzu oder ändern, sie entfernen nicht.** Ein
  leerer Wert im Paket für ein Feld, das im Ziel einen Wert hat (zum Beispiel
  die Beschreibung einer Gruppe), zählt in den so gekennzeichneten Abschnitten
  nicht als Änderung (Rollen, Warengruppen, Lager, Gruppen).
- **Unterschiedliche Benutzer.** Ansichten pro Rolle reisen mit, persönliche
  nicht. Die einem Gerät zugewiesene Bedienperson reist nicht mit.

## 13. Konflikte und wie du sie löst

| Konflikt | Warum er gesperrt wird | So löst du ihn |
|---|---|---|
| „Der Lagerplatz … hat N Einheiten: … wird nicht geändert“ | Kapazität, Rolle, Temperatur oder Mischung bei eingelagerter Ware zu ändern kann die Ware dort lassen, wo sie nicht mehr hineinpasst oder nicht hingehört. Kommissionier- und Einlagerungsreihenfolgen werden dagegen geändert | Leere den Lagerplatz (umlagern) und übernimm erneut, oder ändere es im Ziel von Hand, wenn du dir sicher bist |
| „… ändert seine Basiseinheit … und hat schon Bewegungen“ | Die gespeicherten Mengen würden etwas anderes bedeuten (aus 24 Stück würden 24 Liter) | Lege einen neuen Artikel mit anderer SKU an und archiviere den alten, sobald er leer ist |
| „Die Einheit CAJA … ändert sich von 12 auf 6 Stück und hat schon …“ | Was in Kartons gezählt wurde, hätte plötzlich eine andere Menge | Lege in Test eine andere Einheit an (CAJA2) und exportiere erneut |
| „Doppelter Code: … gehört schon zum Artikel …“ | Ein Barcode kann nur zu einem Artikel gehören | Entferne den Code im Ziel beim anderen Artikel oder korrigiere das Paket |
| „Doppelter Code in der Datei“ | Derselbe Code steht zweimal im Paket (Datei von Hand bearbeitet) | Lass nur einen stehen |
| „Es gibt keinen Befehl, um … zu ändern“ (Name von Mandant, Zone, Klasse, Lagerplatztyp; Zone oder Typ eines Lagerplatzes; Chargen-, Seriennummern- oder MHD-Führung) | Das System hat diese Änderung nicht als Befehl: Sie würde an den Regeln vorbei passieren | Mach es im Ziel von Hand, wenn es wirklich geändert werden muss, oder leg etwas Neues an |
| „Die Warengruppe … wechselt die Ebene“ / „Die Regel … wechselt den Andockpunkt“ / „Das Gerät … wechselt Lager, Typ oder Protokoll“ | Das sind Änderungen der Identität | Leg etwas Neues mit anderem Code an |
| „Im Probelauf schlägt es fehl: …“ | Ein Befehl des Bus hat es abgelehnt: Berechtigung, Bereich, Prüfung, eigene Regel, etwas, das es im Ziel nicht gibt | Lies die Meldung: Es ist dieselbe, die du auf der Seite sehen würdest |
| „Es gibt keinen Befehl zum Archivieren von …“ | Mit `--archivar-sobrantes`: Dieser Abschnitt kennt kein Archivieren (Zonen, Klassen, Lagerplatztypen) | Es bleibt; archiviere es bei Bedarf von Hand |

Was die Freigabe einer anderen Person braucht (einen Mandanten oder ein Lager
archivieren, eine sperrende Regel aktivieren), wird als Anfrage unter
**Freigaben** angelegt, und der Bericht führt es unter „Brauchen eine Freigabe“
auf.

## 14. Produktion nach Test kopieren (anonymisiert)

```bash
PGPASSWORD=... PRUEBAS_ADMIN_PASSWORD='una-contraseña-larga-de-pruebas' \
scripts/copiar-produccion-a-pruebas.sh backups/almacen-20261223-0300.dump almacen_pruebas_20261223 admin
```

1. Stellt das tägliche Backup (`pg_dump -Fc`, das aus `docs/OPERACION.md`) mit
   `scripts/restaurar-respaldo.sh` in einer **neuen** Datenbank wieder her
   (schreibt nie über eine bestehende Datenbank; fasst die Produktion nie an).
   Ist das Backup das mit age verschlüsselte aus `respaldo-externo.sh`,
   entschlüssle es vorher.
2. Führt `pnpm entorno:anonimizar -- --es-una-copia --conservar-usuario admin`
   mit dem Eigentümer der Datenbank aus (`MIGRATION_DATABASE_URL`). Verweigert
   den Dienst, wenn `APP_ENV` gleich `produccion` oder nicht gesetzt ist. Das
   passiert:
   - **Personen:** Benutzer werden zu `usuario-N` / „Usuario N“ (außer dem,
     der erhalten bleibt); Passwörter, zweiter Faktor, Sitzungen und
     API-Schlüssel aus der Produktion werden ungültig. Der erhaltene Benutzer
     meldet sich mit `PRUEBAS_ADMIN_PASSWORD` an und muss seinen zweiten
     Faktor neu aktivieren.
   - **Personenbezogene Daten:** Kontakte der Geschäftspartner leer; von den
     Lieferadressen bleiben nur Stadt, Bundesland, Postleitzahl und Land;
     Fahrer, Kennzeichen, Zeugen und IPs anonymisiert.
   - **Ausgänge:** Webhooks ausgeschaltet, externe Systeme archiviert, Geräte
     deaktiviert und mit neuem Token (das Gateway der Halle verbindet sich
     nicht mehr), Drucker zeigen auf eine Adresse, die es nicht gibt, offene
     Zustellungen storniert.
   - **Historie:** Im Audit-Log, im Befehlsprotokoll, in empfangenen
     Nachrichten, Ereignissen, Freigaben, Importen und Jobs wird der Wert der
     personenbezogenen Schlüssel ersetzt (`shipTo`, `contact`, `username`,
     `displayName`, `email`, `phone`, `address`, `driverName`, `plates` …). Der
     Inhalt empfangener Nachrichten wird komplett ersetzt.
3. Starte den Testserver mit `APP_ENV=pruebas` und richte ihn auf die neue
   Datenbank.

Was du wissen musst:

- **Die Audit-Kette der Kopie lässt sich nicht mehr verifizieren** (die
  Historie wurde geändert). Das ist so gewollt; die der Produktion bleibt
  unberührt.
- Die Namen von Artikeln, Kunden (Firmenname) und Lagern bleiben: Das sind
  Geschäftsdaten, keine Personendaten. Ist bei dir ein Kunde eine natürliche
  Person, bleibt ihr Name stehen: Füge den Schlüssel zum Array
  `LLAVES_PERSONALES` hinzu oder leere `wms.partner.name` in deinem eigenen
  Skript.
- Eigene Felder mit personenbezogenen Daten (falls du welche definiert hast)
  werden nicht von selbst geleert: Prüfe sie.

## 15. Archiv

almacen-abierto **löscht nie**: Die Produktion behält alles. Das Archiv ist ein
fester Stand zum getrennten Nachschlagen (zum Beispiel beim Jahresabschluss),
ohne die Produktion zu belasten oder Änderungen zu riskieren.

```bash
# Aus einem täglichen Backup:
scripts/crear-archivo-historico.sh backups/almacen-20261231-0300.dump almacen_archivo_2026

# Aus einem exakten Zeitpunkt (PITR, siehe docs/OPERACION.md):
scripts/restaurar-a-un-instante.sh base.tar wal/ '2026-12-31 23:59:00-06' /srv/archivo-2026
scripts/crear-archivo-historico.sh --solo-preparar almacen   # auf dieser wiederhergestellten Datenbank

# Eingefroren (nur lesend für alle; Abfrage per SQL oder BI, das Web öffnet keine Sitzungen):
CONGELAR=1 scripts/crear-archivo-historico.sh backups/....dump almacen_archivo_2026
```

Das Skript legt die Rolle `wms_archivo` an (nur `SELECT`) für Berichte oder
ein BI-Werkzeug. Um es im Web nachzuschlagen, starte einen Server mit
`APP_ENV=archivo MIGRATE_ON_START=false WORKER=false`: Die Leiste wird grau,
und der Bus lehnt jeden Erfassungsbefehl ab.

```mermaid
flowchart LR
    P["Produktion<br/>(löscht nie)"] -->|"tägliches Backup oder PITR zu einem Datum"| R["Neue wiederhergestellte Datenbank"]
    R -->|"crear-archivo-historico.sh"| A["Archiv<br/>APP_ENV=archivo<br/>Rolle wms_archivo nur lesend"]
    A --> W["Web: nur Nachschlagen"]
    A --> B["SQL / BI mit wms_archivo"]
```

## 16. Vorgeschlagenes CI/CD

Die Konfiguration lässt sich wie Code behandeln: Das Paket liegt in git, und
jede Änderung durchläuft ein Review.

```mermaid
flowchart LR
    T["Test"] -->|"entorno:exportar (täglich oder von Hand)"| G["PR im Konfigurations-Repo<br/>(lesbarer Diff des JSON)"]
    G -->|"CI: entorno:comparar --falla-si-conflictos gegen Produktion"| C["Bericht im PR"]
    C -->|"Freigabe durch eine Person (GitHub-Environment mit Reviewern)"| A["entorno:aplicar --si in der Produktion"]
    A --> K["Bericht als Artefakt speichern"]
```

Beispiel-Job für GitHub Actions (in einem **privaten** Konfigurations-Repo;
Zugangsdaten gehören in *Secrets*, nie ins Repo):

```yaml
name: Configuración a producción
on:
  pull_request: { paths: ['config/paquete.json'] }
  push: { branches: [main], paths: ['config/paquete.json'] }
jobs:
  comparar:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js comparar /config/paquete.json
               --usuario despliegue --reporte /config/comparacion.md --falla-si-conflictos
      - uses: actions/upload-artifact@v4
        with: { name: comparacion, path: config/comparacion.md }
  aplicar:
    if: github.event_name == 'push'
    runs-on: ubuntu-latest
    environment: produccion   # verlangt vor dem Start die Freigabe durch einen Reviewer
    steps:
      - uses: actions/checkout@v4
      - run: docker run --rm -v "$PWD/config:/config" -e DATABASE_URL="${{ secrets.PROD_DATABASE_URL }}" -e APP_ENV=produccion
               ghcr.io/TU_ORG/almacen-abierto:VERSION node dist/cli/entorno.js aplicar /config/paquete.json
               --usuario despliegue --si --reporte /config/aplicado.md
```

Empfehlungen:

- Ein eigener Benutzer für Deployments (`despliegue`) mit einer Rolle, die nur
  die Konfigurationsberechtigungen hat: So steht im Audit-Log, dass es das
  Deployment war und keine Person.
- Mit dem App-Benutzer (`wms_app`) vergleichen: Der Probelauf schreibt in einer
  Transaktion, die zurückgerollt wird, braucht also dieselben Rechte wie die
  App. Gib ihm keine Eigentümerrechte an der Datenbank.
- Ist die Produktion aus der CI nicht erreichbar, führe dieselben Befehle auf
  dem Produktionsserver mit der aus dem PR heruntergeladenen Datei aus.
- Die Serverversion muss im Ziel dieselbe (oder neuer) sein wie in der Quelle;
  ein Paket einer neueren Version wird abgelehnt.

## 17. Was fehlt oder simuliert ist (ehrlich)

- Noch nicht mit dabei: Unverträglichkeiten von Gefahrklassen, Katalog der
  Kartons und Paletten, Palettenregeln, Zeitvorgaben der Personalleistung,
  gespeicherte Berichte, Varianten der RF-Seiten, feste Kommissionierplätze und
  Nachschubregeln, Regale und Gänge mit Geometrie, Fächer, Werte eigener
  Felder, Lieferanten/Kunden/Spediteure und Integrations-Mappings (Letztere
  unterscheiden sich bewusst je Umgebung). Sie kommen als neue Abschnitte in
  `entorno/secciones.ts` dazu.
- Eine Umbenennung eines Codes erscheint als „neu + nur im Ziel“; Umbenennungen
  werden nicht erkannt.
- Jeder Datensatz ist ein Befehl: 20.000 neue Lagerplätze dauern Minuten
  (Probelauf und Übernahme). Für große Erstbefüllungen ist die Migration per
  Datei weiterhin besser (`docs/migracion.md`).
- Die Seite Umgebungen hat keinen eigenen Playwright-Test; der Server
  (exportieren, vergleichen, übernehmen, Konflikte, Idempotenz,
  Anonymisierung, Kennzeichnung und Sperre der Ausgänge, Archiv) ist in
  `apps/server/test/ambientes.test.ts` getestet.
- Die Kopier- und Archivskripte (`scripts/*.sh`) laufen nicht in der CI; sie
  nutzen `restaurar-respaldo.sh`, das in der CI einen eigenen Backup-Job hat.
