# Referenz der Befehle und Abfragen

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (Befehlsregister, `apps/server/src/modules`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

Eine Seite pro Modul (die Datei, die jeden Befehl registriert). Jedes Schreiben ist ein Befehl in `POST /api/commands/{nombre}` und jedes Lesen eine Abfrage in `POST /api/queries/{nombre}`.
Gemeinsame Fehler aller: `400` ungültige Eingabe (die Meldung sagt, welches Feld), `401` ohne Sitzung, `403` ohne Berechtigung oder außerhalb deiner Reichweite, `409` Konflikt mit dem aktuellen Zustand. `Idempotency-Key` mitzuschicken verhindert, dass ein Wiederholungsversuch doppelt zählt, und `dryRun: true` testet im Probelauf, ohne zu speichern.
Übersicht in einer Tabelle: [MAPA.md](../../../MAPA.md). Vollständige API: [openapi.json](../../../openapi.json).

| Modul | Datei | Befehle | Abfragen |
|---|---|---|---|
| [Barrierefreiheit](accessibility.md) | `modules/accessibility.ts` | 1 | 1 |
| [Administration: Felder, Rollen und Berichte](admin.md) | `modules/admin.ts` | 5 | 5 |
| [ai-registro](ai-registro.md) | `modules/ai-registro.ts` | 2 | 2 |
| [Auswertung und Kennzahlen](analytics.md) | `modules/analytics.ts` | 0 | 5 |
| [3PL-Abrechnung](billing.md) | `modules/billing.ts` | 2 | 1 |
| [command-designs](command-designs.md) | `modules/command-designs.ts` | 7 | 3 |
| [Ladeeinheiten: LPN, Kartons und Paletten](containers.md) | `modules/containers.ts` | 11 | 4 |
| [Zählungen](counts.md) | `modules/counts.ts` | 11 | 7 |
| [Externe Geräte](devices.md) | `modules/devices.ts` | 13 | 6 |
| [environment](environment.md) | `modules/environment.ts` | 0 | 2 |
| [flows](flows.md) | `modules/flows.ts` | 5 | 5 |
| [idioma](idioma.md) | `modules/idioma.ts` | 2 | 0 |
| [Massenimport (Excel und CSV)](imports.md) | `modules/imports.ts` | 5 | 5 |
| [Eingänge: Lieferavise und Annahme](inbound.md) | `modules/inbound.ts` | 14 | 7 |
| [Einlagerung](inbound-putaway.md) | `modules/inbound-putaway.ts` | 5 | 1 |
| [Qualität im Wareneingang](inbound-quality.md) | `modules/inbound-quality.ts` | 2 | 1 |
| [Integrationen, EDI und Webhooks](integrations.md) | `modules/integrations.ts` | 8 | 7 |
| [Bestand](inventory.md) | `modules/inventory.ts` | 6 | 3 |
| [Bestandskontrolle: Sperren, Korrekturen und Umlagerungen](inventory-control.md) | `modules/inventory-control.ts` | 9 | 4 |
| [Personalleistung](labor.md) | `modules/labor.ts` | 6 | 4 |
| [Lkw-Beladung](loads.md) | `modules/loads.ts` | 15 | 3 |
| [location-safety](location-safety.md) | `modules/location-safety.ts` | 3 | 2 |
| [Lagerplätze](locations.md) | `modules/locations.ts` | 9 | 6 |
| [observabilidad](observabilidad.md) | `modules/observabilidad.ts` | 1 | 2 |
| [Warenausgang: Aufträge und Wellen](outbound.md) | `modules/outbound.ts` | 14 | 4 |
| [Packen und Versand](packing.md) | `modules/packing.ts` | 9 | 3 |
| [Hof](patio.md) | `modules/patio.ts` | 20 | 6 |
| [Kommissionierung](picking.md) | `modules/picking.ts` | 12 | 3 |
| [processes](processes.md) | `modules/processes.ts` | 4 | 2 |
| [Lagerregeln](reglas.md) | `modules/reglas.ts` | 21 | 10 |
| [Nachschub](replenish.md) | `modules/replenish.ts` | 5 | 1 |
| [Gespeicherte Berichte](reports.md) | `modules/reports.ts` | 2 | 3 |
| [Retouren und RTV](returns.md) | `modules/returns.ts` | 14 | 5 |
| [Eigene Regeln](rules.md) | `modules/rules.ts` | 6 | 4 |
| [Sicherheit: Benutzer, Rollen, Schlüssel und Freigaben](security.md) | `modules/security.ts` | 14 | 8 |
| [Grundkonfiguration: Lager, Artikel und Einstellungen](setup.md) | `modules/setup.ts` | 19 | 9 |
| [Aufgaben in der Lagerhalle](tasks.md) | `modules/tasks.ts` | 5 | 2 |
| [Umlagerungen](transfers.md) | `modules/transfers.ts` | 6 | 2 |
| [Seiten und RF-Handscanner](ui.md) | `modules/ui.ts` | 0 | 3 |
| [Sets und Mehrwertdienste](vas.md) | `modules/vas.ts` | 12 | 4 |
| [Eigene Ansichten](view-prefs.md) | `modules/view-prefs.ts` | 2 | 1 |
| [Tore und Zeitfenster](yard.md) | `modules/yard.ts` | 3 | 2 |
