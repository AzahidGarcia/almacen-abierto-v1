# Katalog der Einstellungen (mehrstufige Konfiguration)

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`defineSetting(...)` in `apps/server/src`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

Einstellungen: 153. Jede hat einen Standardwert und kann auf den Ebenen geändert werden, die sie zulässt. Beim Auflösen gewinnt die spezifischste Ebene mit Wert, in dieser Reihenfolge: Artikel im Lager → Artikel → Klasse → Warengruppe → Lagerplatz → Lagerplatztyp → Zone → Mandant → Lager → Organisation → Standardwert. Geändert werden sie mit dem Befehl `setting.set` (Seite Konfiguration), und jede Änderung steht im Audit-Log.
Wie es genutzt wird: [Administrationshandbuch](../manuales/administracion/estandar.md); wie man eine hinzufügt: [technisches Handbuch, 17.3](../../manuales/tecnico/estandar.md#173-un-ajuste).

## ai

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `ai.allow_user_choice` | Jede Person kann ihren KI-Anbieter wählen | ja/nein | `false` | Organisation | Ist das eingeschaltet, kann jede Person im Bereich des Assistenten Anbieter und Modell wählen. |
| `ai.api_key_env` | Umgebungsvariable mit dem Schlüssel des Anbieters | Text | `""` | Organisation | Nur der NAME der Variablen (zum Beispiel AI_KEY_MI_EMPRESA), nie der Schlüssel. Leer = ANTHROPIC_API_KEY oder AI_API_KEY. |
| `ai.base_url` | Adresse des OpenAI-kompatiblen Anbieters | Text (bis zu 300 Zeichen) | `""` | Organisation | Zum Beispiel http://ollama.interno:11434/v1. Muss in AI_URLS_PERMITIDAS des Servers stehen. Leer = AI_BASE_URL. |
| `ai.daily_limit_org` | Nachrichten an den Assistenten pro Organisation und Tag | Ganzzahl (≥ 0, ≤ 10000000) | `2000` | Organisation | Obergrenze der ganzen Organisation in 24 Stunden. |
| `ai.daily_limit_user` | Nachrichten an den Assistenten pro Person und Tag | Ganzzahl (≥ 0, ≤ 100000) | `200` | Organisation | Wie viele Nachrichten jede Person in 24 Stunden senden darf. Schont die Kosten beim Anbieter. |
| `ai.enabled` | KI-Assistent | ja/nein | `false` | Organisation | Ermöglicht Fragen in natürlicher Sprache und Befehlsvorschläge. Der Anbieter muss auf dem Server eingerichtet sein. |
| `ai.minute_limit_user` | Nachrichten an den Assistenten pro Person und Minute | Ganzzahl (≥ 1, ≤ 1000) | `20` | Organisation | Obergrenze für Spitzen: wie viele Nachrichten (und Sperren) jede Person in 60 Sekunden schicken kann. |
| `ai.model` | Modell des Assistenten | Text (bis zu 120 Zeichen) | `""` | Organisation | Name des Modells. Leer = das des Servers (bei Anthropic: claude-opus-5-5). |
| `ai.prod_confirmation` | Zusätzliche Bestätigung des Assistenten in Produktion | eines von: `escribir`, `aprobacion` | `"escribir"` | Organisation | „escribir“: Die Person tippt CONFIRMAR, bevor ausgeführt wird. „aprobacion“: Es wird eine Anfrage angelegt, die eine andere Person freigibt. |
| `ai.provider` | Anbieter des KI-Assistenten | eines von: `servidor`, `anthropic`, `openai-compatible`, `simulado` | `"servidor"` | Organisation | „servidor“ nimmt den, den die Person bei der Installation konfiguriert hat (AI_PROVIDER). Außerdem: anthropic, openai-compatible (OpenAI, Ollama, vLLM, llama.cpp) oder simulado. |
| `ai.send_data_external` | Ich erlaube, Daten an einen externen KI-Anbieter zu senden | ja/nein | `false` | Organisation | Liegt der Anbieter außerhalb deines Servers oder Netzwerks, funktioniert der Assistent nur, wenn das eingeschaltet ist. Mit einem lokalen Modell (Ollama in deinem Netzwerk) ist es nicht nötig. |

## count

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `count.accuracy_tolerance_pct` | Toleranz für die Genauigkeit (IRA, %) | Zahl (≥ 0, ≤ 100) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Eine gezählte Position gilt als genau, wenn ihre Differenz diesen Prozentsatz des Systembestands nicht überschreitet. |
| `count.event_triggers` | Ereignisse, die eine Zählung auslösen | Liste von eines von: `empty_on_pick`, `zero_balance`, `pick_variance`, `below_min`, `manual` | `["empty_on_pick","zero_balance","pick_variance","below_min"]` | Zone, Lager, Organisation | Welche Ereignisse eine Zählung des Lagerplatzes anlegen: leer beim Kommissionieren, Saldo null, unter Mindestbestand oder Differenz beim Kommissionieren. |
| `count.recount_by_other_person` | Nachzählung durch eine andere Person | ja/nein | `true` | Zone, Lager, Organisation | Ist das aktiv, macht die Nachzählung einer Differenz eine andere Person als die, die zuerst gezählt hat. |
| `count.recount_tolerance_units` | Differenz, die eine Nachzählung verlangt | Zahl (≥ 0) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Weicht eine Zählung um mehr als so viele Einheiten vom System ab, wird vor der Korrektur eine zweite Zählung angefordert. |
| `count.recount_tolerance_value` | Wertdifferenz, die eine Nachzählung verlangt | Zahl (≥ 0) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Ist die Differenz mehr wert als dieser Betrag, wird eine Nachzählung angefordert, auch wenn sie in Einheiten innerhalb der Toleranz liegt (0 = wird nicht genutzt). |

## devices

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `devices.ack_timeout_seconds` | Zeit, in der ein Gerät einen Auftrag bestätigen muss (Sekunden) | Ganzzahl (≥ 5, ≤ 86400) | `120` | Lager, Organisation | Bestätigt das Gerät (ack) einen Auftrag nicht innerhalb dieser Zeit, wird der Auftrag als abgelaufen markiert und eine Ausnahme zur Prüfung eröffnet. |
| `devices.label_printer` | Etikettendrucker (Gerätecode) | Text (bis zu 64 Zeichen, Muster `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | Lagerplatz, Zone, Mandant, Lager, Organisation | Druckergerät, das die Kartonetiketten druckt. Leer = keines. Lässt sich pro Lager, Zone, Station (Lagerplatz) oder Mandant festlegen. |
| `devices.light_module` | Lichtmodul (Pick-to-Light) | Text (bis zu 64 Zeichen, Muster `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | Lagerplatz, Zone, Lager, Organisation | Lichtgerät, das am Lagerplatz aufleuchtet, wenn die Kommissionierung freigegeben wird. Wird pro Zone oder pro Lagerplatz (Station) festgelegt. Leer = ohne Lichter. |
| `devices.print_on_pack_close` | Etikett beim Schließen des Kartons drucken | ja/nein | `false` | Mandant, Lager, Organisation | Beim Schließen eines Packkartons wird sein Etikett an den in devices.label_printer konfigurierten Drucker gesendet. |
| `devices.robot_fleet` | Roboterflotte (Gerätecode) | Text (bis zu 64 Zeichen, Muster `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | Zone, Lager, Organisation | Nachschub- und Umlagerungsaufgaben, die aus dieser Zone kommen, gehen an die Roboterflotte statt an eine Person. Leer = ohne Roboter. |
| `devices.sorter` | Ausgangssorter (Gerätecode) | Text (bis zu 64 Zeichen, Muster `^$\|^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$`) | `""` | Zone, Lager, Organisation | Wenn ein Karton geschlossen oder im Tunnel des Förderbands gelesen wird, wird dieser Sorter gebeten, ihn auf seine Bahn auszuschleusen. Leer = ohne Sorter. |
| `devices.sorter_lanes` | Sorterbahnen pro Spediteur | Objekt | `{}` | Lager, Organisation | Bahn jedes Spediteurs (sein Code) im Sorter, zum Beispiel {"DHL": "3", "*": "9"}. „*“ ist die Bahn für alle anderen; ohne Bahn geht der Karton auf die Ausnahmebahn „EXC“. |

## flows

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `flows.publish_requires_approval` | Veröffentlichen von Abläufen und Makros verlangt Freigabe | ja/nein | `false` | Organisation | Ist das aktiv, braucht das Veröffentlichen oder Zurücksetzen eines Handscanner-Ablaufs oder eines zusammengesetzten Befehls die Freigabe durch eine andere Person. |

## inbound

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `inbound.allow_keyed_entry` | Code eintippen erlauben, wenn der Scan nicht liest | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Wenn der Barcode nicht liest, kann die SKU eingetippt werden. Das wird erfasst, um neu zu etikettieren oder beim Lieferanten zu reklamieren. |
| `inbound.appointment_policy` | Ankünfte ohne Zeitfenster | eines von: `none`, `warn`, `approve` | `"warn"` | Mandant, Lager, Organisation | none = keine Prüfung; warn = wird angenommen und erfasst; approve = Annehmen ohne Zeitfenster braucht Freigabe. |
| `inbound.arrival_tolerance_minutes` | Ankunftstoleranz (Minuten) | Ganzzahl (≥ 0) | `30` | Lager, Organisation | Minuten vor oder nach dem Zeitfenster, in denen die Ankunft als pünktlich gilt. |
| `inbound.crossdock_mode` | Beim Annehmen Cross-Docking anbieten | eines von: `off`, `suggest` | `"suggest"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | suggest = Kommt etwas an, auf das ein Auftrag wartet, wird angeboten, es direkt in die Bereitstellung zu schicken; off = wird nicht angeboten. |
| `inbound.min_remaining_shelf_life_days` | Mindestrestlaufzeit beim Annehmen (Tage) | Ganzzahl (≥ 0, ≤ 3650) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Restlaufzeit in Tagen, die eine Charge bei der Annahme haben muss. Läuft sie früher ab, wird die Annahme abgelehnt. |
| `inbound.min_shelf_life_days` | Mindestrestlaufzeit zum Annehmen (Tage) | Ganzzahl (≥ 0) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Chargen, deren MHD früher als in so vielen Tagen abläuft, werden nicht als verfügbar angenommen. 0 = keine Prüfung (Abgelaufenes wird nie angenommen). |
| `inbound.over_receipt_action` | Was bei Übermenge im Wareneingang passiert | eines von: `approve`, `reject` | `"approve"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Wenn die Toleranz für Überlieferung beim Annehmen überschritten wird: approve = verlangt die Freigabe einer anderen Person; reject = wird nicht angenommen. |
| `inbound.over_receipt_tolerance_pct` | Toleranz für Übermenge im Wareneingang (%) | Zahl (≥ 0, ≤ 100) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Wie viel über der im Lieferavis erwarteten Menge angenommen werden darf, bevor eine Freigabe nötig ist. |
| `inbound.putaway_abc_zones` | Einlagerungszonen nach Umschlagshäufigkeit (ABC) | Objekt | `{}` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Zonen, in denen je nach ABC-Klasse des Artikels zuerst gesucht wird (nach kommissionierten Einheiten in 90 Tagen oder dem Attribut abc_class). Beispiel: {"A":["PICK"],"B":["STO"],"C":["ALTO"]}. Leer = wird nicht genutzt. |
| `inbound.putaway_bulky_m3` | Volumen, ab dem ein Stück sperrig ist (m³) | Zahl (> 0) | `0.5` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Ein Stück mit diesem Volumen oder mehr wird zuerst auf Bodenplätzen (Bulk) eingelagert. |
| `inbound.putaway_ergonomics` | Ergonomische Einlagerung | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Sperriges auf den Boden, Schweres auf untere Ebenen und A-Artikel in die Goldene Zone (braucht die Höhe der Lagerplätze über dem Boden). |
| `inbound.putaway_fill_preference` | Füllgrad beim Einlagern | eines von: `sequence`, `partial_first`, `empty_first` | `"sequence"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Bei der Strategie „beliebiger mit Kapazität“: sequence = in Laufwegreihenfolge; partial_first = zuerst die, in denen schon etwas liegt (schließt Lücken und macht ganze Plätze frei); empty_first = zuerst die leeren. |
| `inbound.putaway_golden_zone_cm` | Goldene Zone (cm über dem Boden) | Objekt | `{"min":70,"max":140}` | Zone, Lager, Organisation | Höhen der Lagerplatzbasis zwischen Hüfte und Schultern. Dort wird zuerst eingelagert, was am meisten kommissioniert wird (Klasse A). |
| `inbound.putaway_overflow_location` | Überlaufplatz | Text (bis zu 64 Zeichen) | `""` | Lager, Organisation | Code des Lagerplatzes, auf den das Angenommene kommt, wenn im Lagerbereich kein Platz ist. Leer = die Aufgabe bleibt ohne Ziel, und es wird gewarnt. |
| `inbound.putaway_release` | Freigabe der Einlagerung | eines von: `immediate`, `manual` | `"immediate"` | Mandant, Lager, Organisation | immediate: Die Einlagerung kann sofort nach dem Annehmen bearbeitet werden. manual: Die Schichtleitung prüft die Vorschau und gibt sie frei. |
| `inbound.putaway_staging_location` | Zwischenplatz für die Einlagerung | Text (bis zu 64 Zeichen) | `""` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Code des Zwischen-Lagerplatzes für die Einlagerung in zwei Schritten. |
| `inbound.putaway_strategy` | Einlagerungsstrategie | Liste von eines von: `fixed_location`, `consolidate_lot`, `consolidate`, `empty_location`, `any_location` (mindestens 1) | `["fixed_location","consolidate","empty_location"]` | Artikel im Lager, Artikel, Klasse, Warengruppe, Zone, Mandant, Lager, Organisation | Reihenfolge für den Lagerplatzvorschlag: fester Lagerplatz, mit gleicher Charge zusammenlegen, mit gleichem Artikel zusammenlegen, erster leerer Lagerplatz oder irgendeiner mit Kapazität. |
| `inbound.putaway_two_step` | Einlagerung in zwei Schritten | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Wird zuerst in eine Zwischenzone gebracht (zum Beispiel vor dem Gang) und dann auf den endgültigen Lagerplatz. |
| `inbound.putaway_zone_codes` | Bevorzugte Einlagerungszonen | Liste von Text | `[]` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Zonencodes, in denen Lagerplätze für diesen Artikel oder diese Klasse gesucht werden (leer = jeder Lagerbereich). |
| `inbound.qa_inspection` | Qualitätsprüfung beim Annehmen | Objekt | `{"required":false,"sampleMode":"percent","sampleValue":10}` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Ist required true, bleibt das Angenommene gesperrt (Quarantäne), bis die Qualität entscheidet. Die Stichprobe ist ein Prozentsatz oder eine feste Menge. |
| `inbound.qa_inspection_by_supplier` | Qualitätsprüfung pro Lieferant | Liste von Objekte | `[]` | Lager, Organisation | Regeln pro Lieferant. Haben Vorrang vor Mandant, Lager und Organisation; verlieren gegen eine Regel am Artikel oder an seiner Klasse. |
| `inbound.receive_to_quarantine` | In Quarantäne annehmen | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Ist das aktiv, kommt Angenommenes mit Status Quarantäne herein, bis die Qualitätskontrolle es freigibt. |
| `inbound.require_temperature` | Beim Annehmen Temperatur abfragen | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Eigene Funktion des Artikels oder seiner Klasse: Beim Annehmen muss die Temperatur erfasst werden (Kühlkette). |
| `inbound.short_shelf_life_action` | Was bei kurzer Restlaufzeit passiert | eines von: `reject`, `quarantine`, `approve` | `"reject"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | reject = wird nicht angenommen; quarantine = kommt für die Qualität gesperrt herein; approve = wird mit Freigabe angenommen. |
| `inbound.temperature_out_of_range_action` | Was bei Temperatur außerhalb des Bereichs passiert | eines von: `reject`, `quarantine` | `"reject"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | reject = wird nicht angenommen (Ablehnung am Tor); quarantine = kommt gesperrt herein, damit die Qualität entscheidet. |
| `inbound.temperature_range_c` | Temperaturbereich beim Annehmen (°C) | Objekt oder leer (null) | `null` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Zulässige Temperatur beim Annehmen, zum Beispiel {"min":0,"max":5} für gekühlte Ware. Leer = keine Prüfung. |
| `inbound.unexpected_item_action` | Artikel, der nicht im Dokument steht | eines von: `reject`, `approve`, `accept` | `"reject"` | Mandant, Lager, Organisation | reject = wird nicht angenommen; approve = wird mit Freigabe angenommen; accept = wird angenommen und als Abweichung erfasst. |
| `inbound.unknown_item_location` | Klärungsplatz (unbekannter Artikel) | Text (bis zu 64 Zeichen) | `""` | Lager, Organisation | Code des Lagerplatzes, auf dem abgelegt wird, was ohne Anlage im Artikelstamm ankommt. Leer = bleibt am Tor. |

## inventory

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `inventory.adjust_approval_threshold_units` | Freigabeschwelle für Korrekturen (Einheiten) | Zahl (≥ 0) | `50` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Korrekturen über dieser Menge brauchen die Freigabe einer anderen Person. |
| `inventory.adjust_approval_threshold_value` | Freigabeschwelle für Korrekturen (Wert) | Zahl (≥ 0) | `10000` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Korrekturen oder Zähldifferenzen mit einem Wert über diesem Betrag brauchen die Freigabe einer anderen Person (Stufe 1). |
| `inventory.correction_window_hours` | Korrekturfenster ohne Freigabe (Stunden) | Zahl (≥ 0) | `12` | Lager, Organisation | Zeit, in der jemand eine selbst erfasste Bewegung korrigieren kann, ohne dass eine andere Person freigibt. |
| `inventory.high_approval_threshold_units` | Freigabeschwelle Stufe 2 (Einheiten) | Zahl (≥ 0) | `500` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Über dieser Menge braucht die freigebende Person zusätzlich die Berechtigung approval.high_value (zum Beispiel die Geschäftsleitung). |
| `inventory.high_approval_threshold_value` | Freigabeschwelle Stufe 2 (Wert) | Zahl (≥ 0) | `100000` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Über diesem Betrag braucht die freigebende Person zusätzlich die Berechtigung approval.high_value. |
| `inventory.location_owner_codes` | Mandanten, die auf dem Lagerplatz lagern dürfen | Liste von Text | `[]` | Lagerplatz, Zone, Lager, Organisation | Mandantencodes, deren Bestand in diese Zone oder auf diesen Lagerplatz darf (zum Beispiel die Fläche eines Mieters). Leer = jeder Mandant (zum Beispiel die gemeinsame Rampe). |
| `inventory.move_fast_path` | Schnellweg beim Umlagern | ja/nein | `true` | Lager, Organisation | Ist das aktiv, wird eine gewöhnliche Umlagerung (ohne Charge, Seriennummer, Sperren oder besondere Regeln) in einem einzigen Datenbankaufruf erfasst, am Handscanner viel schneller. Sonderfälle laufen weiter über den normalen Weg mit denselben Prüfungen. Schalt es in einem Lager nur aus, wenn der Support das zur Prüfung eines Problems verlangt. |
| `inventory.release_requires_other_person` | Sperren aufheben: eine andere Person | ja/nein | `true` | Lager, Organisation | Wer eine Sperre setzt oder Bestand in Quarantäne, Prüfung oder Sperre schickt, kann ihn nicht freigeben; das macht eine andere Person. |
| `inventory.require_reason_catalog` | Grund aus dem Katalog bei Korrekturen verlangen | ja/nein | `false` | Lager, Organisation | Ist das aktiv, akzeptiert eine Korrektur nur Gründe aus dem Katalog (kein freier Text). |
| `inventory.unit_cost` | Stückkosten zur Bewertung von Differenzen | Zahl (≥ 0) | `0` | Artikel, Klasse, Warengruppe, Mandant, Organisation | Kosten (oder Preis) pro Basiseinheit, mit denen Korrekturen und Zähldifferenzen bewertet werden. Kann pro Artikel, Klasse oder Mandant gesetzt werden. |

## item

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `item.catch_weight_capture` | Erfassung des tatsächlichen Gewichts | eines von: `required`, `optional` | `"required"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Für Artikel mit variablem Gewicht: ob das tatsächliche Gewicht beim Annehmen und Kommissionieren Pflicht ist oder ob das Nenngewicht gilt, wenn keins erfasst wird. |
| `item.catch_weight_tolerance_pct` | Toleranz bei variablem Gewicht (%) | Zahl (≥ 0, ≤ 100) | `10` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Wie stark das tatsächliche Gewicht pro Einheit vom Nenngewicht des Artikels abweichen darf, bevor die Erfassung abgelehnt wird. |
| `item.this_side_up` | Das Stück wird nicht hingelegt | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Ist das aktiv, wird das Stück nur auf seiner Grundfläche gedreht (diese Seite oben). Kartons nutzen ihre eigene Markierung auf der Verpackung, und Paletten werden nie gekippt. |

## kit

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `kit.allow_create_with_shortage` | Montageaufträge mit Fehlmengen anlegen | ja/nein | `false` | Mandant, Lager, Organisation | Ist das aktiv, wird ein Montageauftrag auch dann angelegt, wenn die Komponenten heute nicht reichen (mit Hinweis). Sonst wird er mit der Liste der Fehlmengen abgelehnt. |

## labor

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `labor.indirect_reasons` | Gründe für indirekte Zeit | Liste von Text (1 bis 40 Zeichen) (mindestens 1, maximal 40) | `["junta","limpieza","espera","capacitacion","mantenimiento","descanso","otro"]` | Lager, Organisation | Zulässige Gründe, um Zeit zu erfassen, die keine Aufgabenzeit ist. |
| `labor.max_gap_minutes` | Obergrenze für die Zeitschätzung von Aufgaben ohne Start (Minuten) | Zahl (≥ 1, ≤ 240) | `30` | Lager, Organisation | Wurde eine Aufgabe bestätigt, ohne sie vorher zu übernehmen, wird ihre Zeit ab der vorherigen Tätigkeit geschätzt, bis zu dieser Obergrenze. |
| `labor.shifts` | Schichten | Liste von Objekte (mindestens 1, maximal 10) | `[{"code":"T1","start":"06:00","end":"14:00"},{"code":"T2","start":"14:00","end"…` | Lager, Organisation | Schichten des Lagers mit Beginn und Ende (Ortszeit). Eine Schicht kann über Mitternacht gehen (22:00 bis 06:00). |

## load

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `load.allow_partial_orders` | Halb kommissionierte Aufträge verladen | ja/nein | `false` | Mandant, Lager, Organisation | Ist das aktiv, darf ein nicht vollständig kommissionierter Auftrag geladen werden (die Fehlmenge bleibt offen). Sonst muss der Auftrag vollständig kommissioniert und gepackt sein. |
| `load.capacity_rule` | Kapazität des Fahrzeugs überschritten | eines von: `warn`, `block` | `"block"` | Lager, Organisation | Was passiert, wenn das einer Beladung Zugeteilte Gewicht, Volumen oder Palettenplätze des Fahrzeugs überschreitet: warnen oder sperren. |
| `load.require_seal` | Plombe beim Abschließen der Beladung verlangen | ja/nein | `true` | Lager, Organisation | Ist das aktiv, wird eine Beladung nur mit Plombennummer abgeschlossen (Lieferwagen haben manchmal keine). |
| `load.seal_pattern` | Format der Plombennummer | Text (1 bis 100 Zeichen) | `"^[A-Z0-9-]{4,20}$"` | Lager, Organisation | Regulärer Ausdruck, den die Plombennummer erfüllen muss (standardmäßig 4 bis 20 Großbuchstaben, Ziffern oder Bindestriche). |
| `load.stop_sequence_rule` | Stoppreihenfolge beim Beladen | eines von: `off`, `warn`, `block` | `"warn"` | Lager, Organisation | Die letzte Lieferung kommt ganz nach hinten in den Lkw. Wenn etwas von einem früheren Stopp aufgeladen wird, während Ladeeinheiten eines späteren fehlen: nicht prüfen, warnen oder blockieren. |

## location

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `location.capacity_requires_item_data` | Gewicht und Maße zur Kapazitätsprüfung verlangen | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Zone, Lager, Organisation | Ist das aktiv und hat der Lagerplatz eine Grenze für Gewicht, Volumen oder Paletten, wird ein Artikel ohne diese Angabe in den Stammdaten abgelehnt. Sonst zählt ein Artikel ohne Angabe für diese Grenze nicht. |
| `location.enforce_storage_groups` | Lagergruppen einhalten | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Zone, Lager, Organisation | Ist das aktiv, gelten die Gruppeneinschränkungen pro Zone oder Lagerplatz (nur / nimmt nicht an) und die Verträglichkeitsmatrix zwischen Gruppen (trocken und feucht, Allergene, Chemikalien und Lebensmittel...). |
| `location.enforce_temperature_class` | Temperaturklasse einhalten | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Zone, Lager, Organisation | Ist das aktiv, wird ein gekühlter oder tiefgekühlter Artikel nur auf Lagerplätzen derselben Temperaturklasse gelagert (und ein Artikel mit Raumtemperatur kommt nicht in eine Kühlzelle). |
| `location.fit_check` | Prüfen, ob die Einheit passt | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Lagerplatztyp, Zone, Lager, Organisation | Ist das aktiv, muss die eingehende Einheit (Stück, Karton oder Palette) in die lichte Höhe, Breite und Tiefe des Lagerplatzes passen. Geprüft wird nur, wenn der Lagerplatz irgendein Maß hat und der Artikel oder seine Verpackung eigene Maße haben. |
| `location.fit_clearance_cm` | Freiraum über der Ladung (cm) | Zahl (≥ 0, ≤ 100) | `0` | Lagerplatz, Lagerplatztyp, Zone, Lager, Organisation | Freiraum, der zwischen der Oberkante der Ladung und der Traverse darüber bleiben muss. 0 = die Maße des Lagerplatzes sind schon lichte Maße (die von rack.create erzeugten ziehen Traverse und Spiel schon ab). |
| `location.hazmat_requires_approved_location` | Gefahrgut nur auf geeigneten Lagerplätzen | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Zone, Lager, Organisation | Ist das aktiv, wird ein Artikel mit Gefahrklasse nur auf Lagerplätzen gelagert, die für Gefahrgut freigegeben sind. |
| `location.heavy_item_kg` | Gewicht, ab dem ein Artikel als schwer gilt (kg) | Zahl (> 0, ≤ 5000) | `23` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lager, Organisation | Ein Stück (Basiseinheit), das so viel oder mehr wiegt, gilt als schwer: Die Einlagerung schickt es auf untere Ebenen, und wenn eine maximale Höhe oder Ebene eingestellt ist, wird es weiter oben nicht angenommen. |
| `location.heavy_max_floor_height_cm` | Maximale Höhe für Schweres (cm) | Zahl (≥ 0, ≤ 5000) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Zone, Lager, Organisation | Ein schwerer Artikel wird nicht auf Lagerplätzen gelagert, deren Basis höher als diese Höhe über dem Boden liegt (die des Lagerplatzes oder die seiner Regalebene). Die Schichtleitung kann eine Ausnahme genehmigen. 0 = ohne Grenze. |
| `location.heavy_max_level` | Höchste Ebene für Schweres | Ganzzahl (≥ 0, ≤ 30) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatztyp, Zone, Lager, Organisation | Ein schwerer Artikel (siehe „Gewicht, ab dem ein Artikel als schwer gilt“) wird nicht über dieser Regalebene gelagert (1 = die unterste). Ergänzt die maximale Höhe in cm. 0 = ohne Grenze. |
| `location.max_load_height_cm` | Maximale Stapelhöhe (cm) | Zahl (≥ 0, ≤ 1000) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Lagerplatztyp, Zone, Lager, Organisation | Eine Palette (inklusive leerer Palette) darf nicht höher sein als dieser Wert, auch wenn auf dem Lagerplatz Platz ist. Das ist eine Stabilitätsnorm: Die Schichtleitung kann eine Ausnahme genehmigen. 0 = ohne Grenze. |
| `location.max_unit_kg_by_height` | Maximales Gewicht nach Höhe (Gerät) | Liste von Objekte (maximal 20) | `[]` | Lagerplatz, Lagerplatztyp, Zone, Lager, Organisation | Was der Stapler in jeder Höhe trägt (sein Resttragfähigkeitsschild). Liste von Abschnitten: bis zu welcher Höhe der Lagerplatzbasis (upToCm) und wie viel er auf einmal heben kann (maxKg). Über dem letzten Abschnitt gilt der letzte. Leer = ohne Prüfung. |
| `location.pallet_base_height_cm` | Höhe der leeren Palette (cm) | Zahl (≥ 0, ≤ 50) | `15` | Lagerplatz, Lagerplatztyp, Zone, Lager, Organisation | Wird zur Ladehöhe addiert, wenn das Eingehende auf einer Palette steht (Palettenplätze oder aufgebaute Palette ohne Höhe in den Stammdaten). Enthält die Palettenhöhe in den Artikelstammdaten sie schon, wird sie nicht noch einmal addiert. |
| `location.pick_forbid_mixed_expiry` | Keine MHD mischen bei der Kommissionierung | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Zone, Lager, Organisation | Auf Kommissionierplätzen werden keine Chargen desselben Artikels mit unterschiedlichem MHD zusammengelegt (die kommissionierende Person würde die nächstbeste nehmen, und FEFO bräche). Gilt auch, wenn der Lagerplatz gemischte MHD erlaubt. |
| `location.safety_missing_data` | Wenn Daten für die Sicherheitsprüfung fehlen | eines von: `ignore`, `warn`, `block` | `"warn"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Lagerplatz, Lagerplatztyp, Zone, Lager, Organisation | Was passiert, wenn dem Lagerplatz oder dem Artikel die Daten zur Prüfung der Normen fehlen (Artikelgewicht, Maße, Typenschilddaten des Regals, Ebene): ignore = nichts, warn = Hinweis in der Antwort und durchlassen, block = nicht durchlassen (die Schichtleitung kann eine Ausnahme genehmigen). |

## lpn

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `lpn.allow_mixed_items` | LPN mit mehreren Artikeln | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Erlaubt, dass dieselbe LPN (Palette oder Karton) verschiedene Artikel enthält. Schalt es aus, um sortenreine Paletten zu verlangen. |
| `lpn.allow_mixed_lots` | LPN mit mehreren Chargen desselben Artikels | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Erlaubt, dass eine LPN zwei Chargen desselben Artikels enthält. Apotheken und Lebensmittelbetriebe schalten das meist aus, um MHDs nicht zu verwechseln. |
| `lpn.allow_mixed_owners` | LPN mit Ware mehrerer Mandanten | ja/nein | `false` | Lager, Organisation | Erlaubt, dass eine Palette (mit allem, was darin ist) Bestand von zwei Mandanten hat. Bei einem 3PL fast nie erlaubt. |
| `lpn.label_format` | Format des LPN-Etiketts | eines von: `free`, `sscc` | `"free"` | Lager, Organisation | free: der gescannte Code oder die interne laufende Nummer; sscc: 18-stellige GS1-SSCC mit Prüfziffer (verlangt das GS1-Firmenpräfix). |
| `lpn.sscc_company_prefix` | GS1-Firmenpräfix (für SSCC) | Text (Muster `^(\d{6,12})?$`) | `""` | Lager, Organisation | Das Präfix, das GS1 dem Unternehmen zugeteilt hat (6 bis 12 Ziffern). Ohne es lassen sich keine SSCC erzeugen. |
| `lpn.sscc_extension_digit` | Erweiterungsziffer der SSCC | Ganzzahl (≥ 0, ≤ 9) | `0` | Lager, Organisation | Erste Ziffer der SSCC (0 bis 9). Die Firma legt sie fest; damit lässt sich zum Beispiel unterscheiden, welches Lager das Etikett erzeugt hat. |

## outbound

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `outbound.allocation_strategy` | Zuteilungsstrategie | eines von: `FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT` | `"FIFO"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Welcher Bestand bei der Zuteilung zu Aufträgen zuerst genommen wird: der zuerst eingegangene (FIFO, nach Eingangsdatum der Charge), der früher ablaufende (FEFO), der neueste (LIFO), der zuerst hergestellte (FMFO) oder nach aufsteigendem Chargencode (LOT). Der Kunde kann seine eigene Verbrauchsfolge haben. |
| `outbound.allow_lot_swap` | Kommissionieren aus einer anderen Charge erlauben | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Scannt der Kommissionierer eine andere als die zugeteilte Charge, wird sie akzeptiert, wenn sie die Strategie (FEFO/FIFO) und die Mindestrestlaufzeit erfüllt. |
| `outbound.allow_pick_from_storage` | Direkt aus der Lagerung kommissionieren | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Ist das aktiv, wird aus der Lagerung zugeteilt, wenn die Kommissionierplätze nicht reichen. |
| `outbound.allow_substitution` | Ersatzartikel beim Kommissionieren erlauben | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Ist das aktiv, kann der Kommissionierer einen erfassten Ersatzartikel nehmen, wenn das Original fehlt. Der Kunde kann das verbieten. |
| `outbound.carton_fill_pct` | Maximaler Füllgrad des Kartons (%) | Zahl (≥ 10, ≤ 100) | `85` | Lager, Organisation | Anteil des Innenvolumens eines Kartons, der beim Kartonvorschlag genutzt wird (lässt Spielraum zum Einpacken und Polstern). |
| `outbound.min_remaining_shelf_life_days` | Mindestrestlaufzeit zum Kommissionieren (Tage) | Ganzzahl (≥ 0) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Chargen, die früher als in so vielen Tagen ablaufen, werden nicht zugeteilt. |
| `outbound.over_pick_excess` | Was mit zu viel Kommissioniertem passiert | eines von: `return_to_location`, `keep_if_customer_accepts` | `"return_to_location"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Innerhalb der Toleranz: Der Überschuss kommt zurück an den Lagerplatz oder bleibt im Auftrag, wenn der Kunde Übermengen annimmt. |
| `outbound.over_pick_tolerance_pct` | Toleranz für Überkommissionierung (%) | Zahl (≥ 0, ≤ 100) | `0` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Wie viel über die Menge der Aufgabe hinaus kommissioniert werden darf. 0 = Überkommissionierung wird nicht akzeptiert. |
| `outbound.pack_scan_each` | Packen Stück für Stück | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Beim Packen zählt jeder Scan genau ein Stück (oder eine ganze Verpackungseinheit, wenn deren Code gescannt wird). Mengen werden nicht getippt. |
| `outbound.pack_weight_check` | Kartongewicht prüfen | eines von: `off`, `warn`, `block` | `"block"` | Mandant, Lager, Organisation | Vergleicht das beim Schließen erfasste Gewicht mit dem erwarteten (Artikel + Karton): nicht prüfen, nur warnen oder blockieren. |
| `outbound.pack_weight_tolerance_pct` | Toleranz beim Kartongewicht (%) | Zahl (≥ 0, ≤ 100) | `5` | Mandant, Lager, Organisation | Zulässige Differenz zwischen dem Gewicht der Waage und dem erwarteten Gewicht. |
| `outbound.pick_by_uom` | Nach Mengeneinheit kommissionieren | ja/nein | `false` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Teilt jede Position in ganze Paletten und Kartons (bevorzugt aus dem Lagerbereich) und lose Stücke (von Kommissionierplätzen). |
| `outbound.require_packing` | Packen vor dem Versand verlangen | ja/nein | `false` | Mandant, Lager, Organisation | Ist das aktiv, wird ein Auftrag erst versendet, wenn alles Kommissionierte in abgeschlossenen Kartons ist. |
| `outbound.shortage_action` | Entscheidung bei Fehlmenge | eines von: `ship_partial`, `backorder`, `cancel_line` | `"ship_partial"` | Mandant, Lager, Organisation | Wenn eine Position nicht vollständig erfüllt werden kann: teilweise versenden, den Rest offen lassen (Rückstand) oder die ganze Position stornieren. Der Kunde kann eine eigene Regel haben. |

## pack

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `pack.box_capacity_check` | Karton beim Abschließen prüfen | eines von: `off`, `warn`, `block` | `"block"` | Mandant, Lager, Organisation | Beim Schließen eines Kartons: Gewicht gegen das Maximum der Kartonart, Volumen gegen ihren Innenraum, Artikel, die allein gehen müssen, und unverträgliche (Temperatur und Gefahrklasse). Nicht prüfen, warnen oder blockieren. |

## pallet

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `pallet.heavy_bottom` | Schweres unten, Zerbrechliches oben | eines von: `off`, `warn`, `block` | `"warn"` | Mandant, Lager, Organisation | Wenn ein Karton auf eine höhere Lage kommt: warnen oder blockieren, wenn er mehr wiegt als ein Karton darunter oder wenn darunter etwas Zerbrechliches liegt. |
| `pallet.layer_fill_pct` | Füllgrad der Lage (%) | Zahl (≥ 50, ≤ 100) | `90` | Lager, Organisation | Welcher Anteil der Palettenfläche pro Lage als nutzbar gilt, weil Kartons verschiedener Größe nicht perfekt ineinanderpassen. |
| `pallet.limit_check` | Palette über Höhe oder Gewicht | eines von: `warn`, `block` | `"block"` | Mandant, Lager, Organisation | Was passiert, wenn eine Palette beim Abschließen die maximale Höhe oder das maximale Gewicht überschreitet: nur warnen oder das Abschließen verhindern. |
| `pallet.max_height_cm` | Maximale Palettenhöhe (cm) | Zahl (> 0) oder leer (null) | `null` | Mandant, Lager, Organisation | Maximale Höhe einer beladenen Palette, einschließlich der Palette selbst. Kommt zu den Grenzen der Palettenart und des Kunden oder Spediteurs hinzu: Die strengste gewinnt. Leer = ohne eigene Grenze. |
| `pallet.max_weight_kg` | Maximales Palettengewicht (kg) | Zahl (> 0) oder leer (null) | `null` | Mandant, Lager, Organisation | Maximales Gewicht einer beladenen Palette, inklusive Palette. Leer = keine eigene Grenze. |
| `pallet.mix_scope` | Was auf einer Ausgangspalette zusammen darf | eines von: `order`, `customer`, `any` | `"order"` | Mandant, Lager, Organisation | order: nur Kartons desselben Auftrags; customer: Aufträge desselben Kunden und derselben Adresse (Palette pro Stopp); any: jeder Auftrag des Lagers. |

## report

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `report.max_rows` | Maximale Zeilen pro Bericht | Ganzzahl (≥ 100, ≤ 200000) | `50000` | Organisation | Obergrenze an Zeilen, die ein eigener Bericht zurückgibt oder exportiert. Schützt die Datenbank vor riesigen Abfragen. |
| `report.timeout_seconds` | Maximale Laufzeit eines Berichts (Sekunden) | Ganzzahl (≥ 1, ≤ 20) | `15` | Organisation | Dauert die Abfrage länger, wird sie mit einem Hinweis abgebrochen, damit stärker gefiltert wird. |

## returns

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `returns.allow_without_rma` | Retouren ohne RMA annehmen | ja/nein | `false` | Mandant, Lager, Organisation | Ist das aktiv, wird eine Retoure ohne Genehmigung angenommen, indem eine „blinde“ RMA angelegt wird, die später geprüft wird. Sonst wird sie abgelehnt. |
| `returns.inspection_required` | Retouren prüfen | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Ist das aktiv, kommt Zurückgegebenes bis zur Prüfung in Quarantäne. Sonst geht, was in gutem Zustand ankommt, direkt wieder in den verfügbaren Bestand (zum Beispiel bei einem Laden, der nicht prüft). |
| `returns.require_original_order` | Die RMA verlangt den ursprünglichen Auftrag | ja/nein | `true` | Mandant, Lager, Organisation | Ist das aktiv, muss jede RMA angeben, aus welchem versendeten Auftrag sie stammt, und darf nicht mehr genehmigen, als versendet wurde. |
| `returns.restock_opened` | Geöffnete Stücke wieder einlagern | ja/nein | `true` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Ist das aktiv, kann ein zurückgegebenes Stück mit geöffneter Verpackung wieder in den verfügbaren Bestand. Schalt es für Apotheken oder Lebensmittel aus. |
| `returns.rma_valid_days` | Gültigkeit der RMA (Tage) | Ganzzahl (≥ 1) | `30` | Mandant, Lager, Organisation | Tage, die der Kunde nach der Genehmigung hat, damit die Retoure im Lager ankommt. |
| `returns.unknown_serial_action` | Seriennummer, die nicht aus diesem Lager kam | eines von: `reject`, `quarantine` | `"reject"` | Artikel im Lager, Artikel, Klasse, Warengruppe, Mandant, Lager, Organisation | Was passiert, wenn eine Seriennummer ankommt, die wir nicht versendet haben (oder die mit einem anderen Auftrag rausging): ablehnen oder in Quarantäne annehmen, zur Klärung markiert. |
| `returns.window_days` | Rückgabefrist (Tage) | Ganzzahl (≥ 0) | `30` | Mandant, Lager, Organisation | Tage ab dem Versand, in denen der Kunde zurückgeben kann. Außerhalb der Frist braucht die RMA die Freigabe einer anderen Person. 0 = ohne Grenze. |

## rules

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `rules.activation_requires_approval` | Blockierende Regeln zu aktivieren braucht eine Freigabe | ja/nein | `true` | Organisation | Ist das aktiv, braucht das Aktivieren (oder Ändern im aktiven Zustand) einer Regel, die sperrt, eine Freigabe verlangt oder eine Angabe verlangt, die Freigabe durch eine andere Person. |
| `rules.enabled` | Eingeschaltete eigene Regeln | ja/nein | `true` | Organisation | Hauptschalter: Ist er aus, wird in der Organisation keine eigene Regel (JSON oder Code) ausgewertet. Für den Notfall. |
| `rules.eval_budget_ms` | Maximale Auswertungszeit für Regeln (ms) | Ganzzahl (≥ 10, ≤ 5000) | `300` | Organisation | Maximale Zeit, die eigene Regeln an einem Einhängepunkt brauchen dürfen. Was darüber liegt, gilt als fehlgeschlagene Regel. |

## security

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `security.anomaly_max_adjustments` | Warnung: Bestandskorrekturen im Zeitfenster | Ganzzahl (≥ 0) | `40` | Organisation | Mehr Korrekturen, Berichtigungen oder übernommene Zähldifferenzen als diese Zahl im Zeitfenster lösen eine Warnung aus (0 = keine Prüfung). |
| `security.anomaly_max_archives` | Warnung: Archivierungen im Zeitfenster | Ganzzahl (≥ 0) | `20` | Organisation | Mehr Archivierungen (Lager, Artikel, Lagerplätze, Benutzer...) als diese Zahl im Zeitfenster lösen eine Warnung aus (0 = keine Prüfung). |
| `security.anomaly_max_exports` | Warnung: Exporte im Zeitfenster | Ganzzahl (≥ 0) | `15` | Organisation | Mehr Berichtsexporte (Excel oder CSV) als diese Zahl im Zeitfenster lösen eine Warnung aus (0 = keine Prüfung). |
| `security.anomaly_max_failed_logins` | Warnung: fehlgeschlagene Anmeldungen im Zeitfenster | Ganzzahl (≥ 0) | `20` | Organisation | Mehr fehlgeschlagene Anmeldeversuche als diese Zahl im Zeitfenster lösen eine Warnung aus (0 = keine Prüfung). |
| `security.anomaly_max_permission_changes` | Warnung: Änderungen an Berechtigungen im Zeitfenster | Ganzzahl (≥ 0) | `10` | Organisation | Mehr Änderungen an Benutzern, Rollen, Freigabebereich, API-Schlüsseln oder Sicherheitseinstellungen als diese Zahl im Zeitfenster lösen eine Warnung aus (0 = keine Prüfung). |
| `security.anomaly_window_minutes` | Zeitfenster zur Erkennung ungewöhnlicher Aktivität (Minuten) | Ganzzahl (≥ 1, ≤ 1440) | `15` | Organisation | Zeitraum, in dem Korrekturen, Archivierungen, Berechtigungsänderungen, Exporte und fehlgeschlagene Anmeldeversuche gezählt werden. |
| `security.bulk_archive_threshold` | Massenarchivierung, die eine Freigabe braucht | Ganzzahl (≥ 1) | `20` | Organisation | Wer in einer einzigen Aktion mehr Datensätze als diese Zahl archiviert, braucht die Freigabe einer anderen Person. |
| `security.mfa_required_roles` | Rollen, die MFA verlangen | Liste von Text | `["admin","*"]` | Organisation | Benutzer mit diesen Rollen müssen den zweiten Faktor aktivieren, um arbeiten zu können. „*“ = jeder Benutzer mit allen Berechtigungen, egal wie seine Rolle heißt. |
| `security.session_hours` | Sitzungsdauer (Stunden) | Ganzzahl (≥ 1, ≤ 24) | `12` | Organisation | Wie viele Stunden eine Sitzung dauert, ab der Anmeldung oder Verlängerung. Bevor sie abläuft, warnt die Seite und bietet an, mit einem einzigen Button angemeldet zu bleiben (WCAG 2.2.1). Ohne Konfiguration gilt die Servervariable SESSION_HOURS (standardmäßig 12). |
| `security.session_warning_minutes` | Hinweis, bevor die Sitzung abläuft (Minuten) | Ganzzahl (≥ 1, ≤ 120) | `5` | Organisation | Wie viele Minuten vor Sitzungsende der Hinweis zum Verlängern erscheint. Jede Person kann unter Mein Profil → Barrierefreiheit mehr Vorlaufzeit verlangen (zum Beispiel bei Screenreader oder Schaltersteuerung). |

## ui

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `ui.language` | Standardsprache der Plattform | eines von: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` oder leer (null) | `null` | Organisation | Sprache der Bildschirme für alle, die in ihrem Profil keine gewählt haben: es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT oder de. null = die der Installation (VITE_IDIOMA im Web, TERMINAL_IDIOMA auf den Handscannern). Jede Person kann ihre eigene wählen, außer die Administration hat sie festgelegt. |
| `ui.rf_speed` | Abkürzungen am RF-Handscanner | Objekt | `{"skipIrrelevant":true,"extrasOnDemand":true,"gs1":true,"qtyOneAuto":true,"skip…` | Lager, Organisation | Welche Schritte der Handscanner von selbst überspringt: Charge, MHD, Seriennummer, Gewicht und Temperatur nur, wenn der Artikel sie führt (skipIrrelevant); Ausnahmedaten hinter „Mehr Angaben“ (extrasOnDemand); GS1-128-Etiketten, die mit einem Scan mehrere Angaben füllen (gs1); Menge 1 der Aufgabe ohne Nachfrage (qtyOneAuto); Menge der Aufgabe ohne eigene Seite (skipPrefilledQty); Auswahl mit nur einer Option (autoSingleChoice); die nächste Aufgabe automatisch übernehmen (chainNextTask). Lässt sich pro Ablauf in „flows“ ändern. |
| `ui.rf_variants` | Varianten der RF-Seiten | Liste von Objekte (maximal 50) | `[]` | Lager, Organisation | Ändert Reihenfolge, Texte, Standardwerte und sichtbare Schritte der RF-Seiten, ohne den Ablauf zu brechen. |
| `ui.theme` | Design | Objekt | `{"preset":"grafito","brandName":"almacen-abierto","primary":"#1f3a4d","accent":…` | Lager, Organisation | Farben, Name, Schriftgröße und Dichte der App. |
| `ui.theme_package` | Design-Paket | beliebig | `null` | Lager, Organisation | Variablen und CSS des Erscheinungsbilds, die ohne Neukompilieren geladen werden (Format in docs/manuales/temas.md). Zum Entfernen setting.clear verwenden. |

## vas

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `vas.order_defaults` | VAS je Auftrag | Liste von Objekte (maximal 20) | `[]` | Mandant, Lager, Organisation | Leistungen, die allen Aufträgen des Kunden hinzugefügt werden (zum Beispiel Preisetiketten anbringen). Werden mit vas.apply_defaults oder beim Abschließen des Packens angewendet. |

## yard

| Schlüssel | Name | Art | Standard | Zulässige Ebenen | Beschreibung |
|---|---|---|---|---|---|
| `yard.allow_unplanned_moves` | Bewegungen ohne Aufgabe erlauben | ja/nein | `true` | Lager, Organisation | Ist das aktiv, kann der Rangierfahrer einen Anhänger auch ohne Aufgabe umsetzen; es wird trotzdem erfasst. |
| `yard.appointment_early_minutes` | Toleranz für frühe Ankunft (Minuten) | Ganzzahl (≥ 0, ≤ 1440) | `60` | Lager, Organisation | Wie viele Minuten vor seinem Zeitfenster ein Lkw ankommen darf, ohne dass es als außerhalb der Zeit gilt. |
| `yard.appointment_late_minutes` | Toleranz für verspätete Ankunft (Minuten) | Ganzzahl (≥ 0, ≤ 1440) | `30` | Lager, Organisation | Wie viele Minuten nach seinem Zeitfenster ein Lkw ankommen darf. Danach gilt er als verspätet und, wenn er nicht kam, als nicht erschienen. |
| `yard.close_appointment_on_checkout` | Zeitfenster bei der Ausfahrt schließen | ja/nein | `false` | Lager, Organisation | Ist das aktiv, schließt die Ausfahrt das Zeitfenster als abgeschlossen. Sonst muss das Zeitfenster vorher geschlossen werden, und die Ausfahrt wird abgelehnt. |
| `yard.detention_free_hours` | Freie Zeit vor Standzeit (Stunden) | Zahl (≥ 0) | `2` | Lager, Organisation | Stunden, die der Spediteur kostenlos gewährt; danach läuft die Standzeit. Gezählt ab der Ankunft oder ab dem Zeitfenster, wenn er früher kam. |
| `yard.detention_free_hours_by_carrier` | Freie Zeit pro Spediteur (Stunden) | Objekt | `{}` | Lager, Organisation | Ausnahmen bei der freien Zeit pro Spediteurcode, zum Beispiel {"TRANS1": 4}. |
| `yard.dwell_alert_hours` | Warnung bei langem Aufenthalt (Stunden) | Zahl (≥ 0) | `48` | Lager, Organisation | Fahrzeuge, die länger als diese Stunden im Hof stehen, erscheinen in den Warnungen. |
| `yard.off_window_action` | Ankunft außerhalb der Zeit oder an einem anderen Tag | eines von: `allow`, `wait`, `reject` | `"wait"` | Lager, Organisation | Was passiert, wenn der Lkw außerhalb der Toleranz seines Zeitfensters ankommt: allow = fährt normal ein, wait = fährt in den Wartebereich, bis er freigegeben wird, reject = fährt nicht ein. |
| `yard.require_seal_when_loaded` | Plombe bei beladen ankommenden Fahrzeugen verlangen | ja/nein | `true` | Lager, Organisation | Ist das aktiv, wird ein Anhänger oder Container, der beladen und ohne Plombe ankommt, bis zur Prüfung festgehalten. |
| `yard.walk_in_action` | Ankunft ohne Zeitfenster | eines von: `allow`, `wait`, `reject` | `"wait"` | Lager, Organisation | Was mit einem Lkw ohne Zeitfenster passiert: allow = fährt normal ein, wait = fährt in den Wartebereich, bis er freigegeben wird, reject = fährt nicht ein. |
