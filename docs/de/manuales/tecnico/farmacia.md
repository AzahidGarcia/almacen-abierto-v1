<!-- fuente: docs/manuales/tecnico/farmacia.md c6a83d58abfa -->
# Technisches Branchenhandbuch · Apotheke (Pharma-Distributionszentrum)

[Español](../../../manuales/tecnico/farmacia.md) · [English](../../../en/manuales/tecnico/farmacia.md) · [简体中文](../../../zh-CN/manuales/tecnico/farmacia.md) · [日本語](../../../ja/manuales/tecnico/farmacia.md) · [Português](../../../pt-BR/manuales/tecnico/farmacia.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

Wie almacen-abierto an ein Distributionszentrum für Arzneimittel angepasst wird:
was ohne Code konfiguriert wurde, was programmiert werden müsste und wie man das Szenario
sät und testet. Lies zuerst das [technische Standardhandbuch](estandar.md);
hier steht nur, was zur Branche gehört. Geschäftsprozess, Regulierung und
Quellen stehen in [docs/procesos/nichos.md, Abschnitt 3.4](../../procesos/nichos.md#34-apotheke-und-medizinprodukte-großhändler-oder-distributionszentrum-einer-kette).

Die Marke **Botica Alameda** und alle Daten (Kunden, Chargen, Mengen)
sind erfunden. Die Produkte sind echt (Marke und Darreichungsform öffentlich, mit ihrer
Quelle in `src/demo/nichos/productos.ts`); die Barcodes sind nicht die
echten. Nichts davon ist eine regulatorische Beratung.

| Wareneingang mit Quarantäne | Bestand im Käfig für Kontrollpflichtiges |
|---|---|
| ![Wareneingang im Pharma-Distributionszentrum](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | ![Bestand der Apotheke](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true) |

## 1. Was die Branche verlangt und wie das System es abdeckt

| Anforderung | Wie es abgedeckt wird | Art |
|---|---|---|
| Alles kommt in Quarantäne, bis die fachlich verantwortliche Person (in Mexiko *responsable sanitario*) es freigibt | `inbound.receive_to_quarantine = true` (Lager) und Prüfung mit `receipt.inspection_decide`; wer annimmt, kann nicht freigeben | Einstellung + Kern |
| Die Quarantäne ist je nach Produkt auch gekühlt oder kontrolliert | Lagerplätze `R-CUA` (gekühlt) und `K-CUA` (kontrolliert) zusätzlich zu `CUA-01/02` | Daten |
| Kühlkette 2 bis 8 °C; außerhalb des Bereichs kommt nichts herein | `inbound.temperature_range_c = {min:2,max:8}` und `inbound.temperature_out_of_range_action = reject` in der Klasse `FAR-REDFRIA` | Einstellung pro Klasse |
| Gekühltes nur auf gekühlten Lagerplätzen | `temperatureClass: 'refrigerated'` am Artikel und an den Lagerplätzen; geprüft von `core/location-rules.ts` | Kern |
| Kontrollpflichtige Arzneimittel nur im Käfig, auch ihre Quarantäne | `controlled: true` an Artikel und Lagerplatz; geprüft von `applyMovement` | Kern |
| Keine Chargen mit weniger als 180 Tagen Restlaufzeit annehmen | `inbound.min_shelf_life_days = 180` (Lager) | Einstellung |
| FEFO und mindestens 90 Tage beim Kommissionieren für Apotheken | `outbound.allocation_strategy = FEFO`, `outbound.min_remaining_shelf_life_days = 90` | Einstellung |
| Ein Produkt pro Fach (ähnliche Darreichungsformen) | `allowMixedItems: false` beim Erzeugen der Lagerplätze; Chargen desselben Produkts dürfen gemischt werden | Daten |
| Chargenrückruf (Gesundheitswarnung, Diebstahl) | `lot.hold` mit Grund; die gesperrte Charge wird nicht mehr zugeteilt | Kern |
| Kontrollbuch für Kontrollpflichtiges | Teilweise: eigener Bericht über Bewegungen; das vollständige Format fehlt (siehe 3.1) | zu programmieren |
| Kontrollpflichtiges nur an Kunden mit gültiger Lizenz verkaufen | Regel im Code mit einem eigenen Feld des Kunden (siehe 3.2) | zu programmieren (Beispiel fertig) |
| Vorwärts-Rückverfolgung einer Charge | Es fehlt eine eigene Abfrage (siehe 3.3) | zu programmieren |

## 2. Was konfiguriert wurde (ohne Programmieren)

Alles kommt aus `apps/server/src/demo/nichos/farmacia.ts`, das das Lager
**nur mit Befehlen** aufbaut, genau wie es eine Person über die Seite
Befehle, die Migration oder die API tun würde.

### 2.1 Zonen und Lagerplätze

| Zone | Code | Typ | Lagerplätze | Attribute |
|---|---|---|---|---|
| Quarantäne Umgebungstemperatur | `CUA` | `quarantine` | `CUA-01`, `CUA-02` | Rolle `quarantine` |
| Allgemeines Lager 15 bis 25 °C | `GEN` | `storage` | Gänge A und B, 3 Ebenen, 2 Fächer | `kind: shelf`, `allowMixedItems: false`, `allowMixedLots: true` |
| Kühlkette 2 bis 8 °C | `RED` | `cold` | Gang R + `R-CUA` (gekühlte Quarantäne) | `temperatureClass: refrigerated` |
| Käfig für Kontrollpflichtiges | `CTRL` | `controlled` | Gang K + `K-CUA` (kontrollierte Quarantäne) | `controlled: true` |

### 2.2 Klassen (Warengruppen) und Einstellungen

Klassen: `FAR-MED` Arzneimittel, mit den Unterklassen `FAR-REDFRIA` Kühlkette und `FAR-CTRL`
Kontrollpflichtige (sie erben die Einstellungen der übergeordneten Klasse außer den eigenen), und `FAR-DISP`
Medizinprodukte.

| Einstellung | Ebene | Wert | Wirkung |
|---|---|---|---|
| `outbound.allocation_strategy` | Lager FAR | `FEFO` | Was zuerst abläuft, geht zuerst raus |
| `outbound.min_remaining_shelf_life_days` | Lager FAR | 90 | Eine Charge mit weniger als 90 Tagen wird nicht kommissioniert |
| `inbound.receive_to_quarantine` | Lager FAR | `true` | Alles kommt zur Prüfung gesperrt herein |
| `inbound.min_shelf_life_days` | Lager FAR | 180 | Eine kurze Charge wird am Tor abgewiesen |
| `inbound.putaway_zone_codes` | Lager FAR | `["GEN","CUA"]` | Standardzonen für die Einlagerung |
| `inbound.putaway_zone_codes` | Klasse FAR-REDFRIA | `["RED"]` | Gekühltes nur in die Kühlkette |
| `inbound.putaway_zone_codes` | Klasse FAR-CTRL | `["CTRL"]` | Kontrollpflichtiges nur in den Käfig |
| `inbound.temperature_range_c` | Klasse FAR-REDFRIA | `{"min":2,"max":8}` | Die Temperatur wird verlangt und geprüft |
| `inbound.temperature_out_of_range_action` | Klasse FAR-REDFRIA | `reject` | Außerhalb des Bereichs kommt nichts herein |
| `ui.theme` | Lager FAR | Preset `botica` | Botica-Alameda-Grün auf allen Seiten |

Weil die Auflösung vom Spezifischen zum Allgemeinen geht, nimmt das Insulin seinen
Bereich aus der Klasse `FAR-REDFRIA` und seine FEFO-Strategie vom Lager. Die Seite
Einstellungen zeigt, woher jeder Wert stammt.

### 2.3 Empfohlene eigene Regeln (JSON, ohne Programmieren)

Das Szenario aktiviert sie nicht, damit der Test nur den Kern misst; sie werden
aus Vorlagen unter **Eigene Regeln** oder per API angelegt:

```text
rule.create_from_template { template: "controlado_doble_escaneo", code: "FAR-DOBLE" }
role.copy { fromCode: "supervisor", code: "responsable_sanitario", name: "Responsable sanitario" }
rule.create_from_template { template: "controlado_solo_rol", code: "FAR-ROL", params: { role: "responsable_sanitario" } }
rule.set_status { code: "FAR-DOBLE", status: "testing" }   # eine Woche nur warnen, dann "active"
```

- `controlado_doble_escaneo` (`pick.validate`): Der zweite Scan muss
  mit der SKU oder einem Code des kontrollpflichtigen Arzneimittels übereinstimmen (`require_field` mit
  `mustMatch: item.codes`).
- `controlado_solo_rol` (`task.assign`): Aufgaben mit Kontrollpflichtigem übernimmt nur
  die angegebene Rolle.
- Eine eigene JSON-Regel für berechtigte Kunden über eine feste Liste:

```json
{
  "code": "FAR-CTRL-CLIENTES", "name": "Controlados solo a farmacias autorizadas", "hook": "pick.validate", "onError": "block",
  "definition": {
    "when": { "all": [
      { "field": "item.controlled", "op": "eq", "value": true },
      { "not": { "field": "order.customer", "op": "in", "value": ["FAR-FARMACIACENTRO"] } }
    ] },
    "then": [{ "action": "block", "message": "{order.customer} no está autorizado para recibir controlados." }]
  }
}
```

Die feste Liste reicht für den Anfang; gibt es Dutzende Kunden mit Lizenzen,
die ablaufen, ist die Regel im Code aus 3.2 besser.

## 3. Was programmiert werden müsste

### 3.1 Kontrollbuch für Kontrollpflichtiges

Vorschlag (nicht programmiert; die gestrichelten Kästen sind, was fehlt):

```mermaid
flowchart LR
  A(["Bewegungen eines kontrollpflichtigen Arzneimittels"]) --> B["Eigener Bericht:<br/>erste Version ohne Programmieren"]
  A -.-> C["view.controlled_ledger:<br/>vollständiges Format"]
  C -.-> D["controlled_ledger.close<br/>mit needsApproval"]
  D -.-> E(["Eine andere Person unterschreibt"])
```

Heute sind die Daten vollständig (jeder Eingang, Ausgang und jede Korrektur eines kontrollpflichtigen Arzneimittels
ist eine unveränderliche Bewegung mit Charge, Benutzer und Referenz), aber es gibt keinen
Bericht im Format des Buchs.

Erste Version ohne Programmieren, unter **Eigene Berichte** (`report.save`):

```json
{
  "source": "movements",
  "columns": ["created_at", "movement_type", "sku", "description", "lot", "from_location", "to_location", "qty", "user", "is_correction"],
  "filters": [{ "column": "item_class", "op": "eq", "value": "FAR-CTRL" },
              { "column": "day", "op": "between", "value": "2026-12-01", "value2": "2026-12-31" }],
  "sort": [{ "column": "created_at", "dir": "asc" }]
}
```

Was für das vollständige Format fehlt, als eigene Abfrage
(`view.controlled_ledger` in einem neuen Modul oder in `modules/reports.ts`):
Anfangs- und Endbestand pro Produkt und Zeitraum, die Nummer der Rechnung oder des
Rezepts jedes Ausgangs (heute wird die Referenz auf den Auftrag gespeichert) und die Unterschrift der
fachlich verantwortlichen Person beim Abschluss des Zeitraums. Letzteres wäre ein Befehl
`controlled_ledger.close` mit `needsApproval`, damit eine andere Person unterschreibt.

### 3.2 Kontrollpflichtiges nur an Kunden mit gültiger Lizenz

Vorschlag (Regel im Code in `src/local/`, nicht aktiviert):

```mermaid
flowchart LR
  A(["pick.validate"]) --> B{"Kontrollpflichtiger Artikel?"}
  B -->|nein| Z(["Weiter"])
  B -->|ja| C{"Hat der Kunde eine gültige Lizenz<br/>in seinem eigenen Feld?"}
  C -->|ja| Z
  C -->|nein oder abgelaufen| X(["block mit Meldung"])
  A -.->|die Regel scheitert| Y["onError entscheidet"]
```

Sie wird aus Bausteinen gebaut, die es schon gibt:

1. Ein **eigenes Feld** des Kunden (ohne Programmieren):
   `custom_field.define { entity: "partner", code: "licencia_vence", label: "Licencia sanitaria vence", dataType: "date" }`
   und sein Wert bei jeder Apotheke mit `custom_field.set_values`.
2. Eine **Regel im Code** in `src/local/`, die es liest. Dokumentations-
   beispiel (nicht im Repository):

```ts
// src/local/farmacia-licencia.ts
// Blockiert das Kommissionieren eines kontrollpflichtigen Arzneimittels für einen Kunden ohne gültige Lizenz.
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import { getCustomValues } from '../core/custom-fields.js';
import type { ModuleRegistrar } from '../modules/index.js';

export const reglaLicenciaControlados: ModuleRegistrar = () => {
  unregisterCodeRule('local.far_licencia');
  registerCodeRule({
    code: 'local.far_licencia',
    name: 'Controlados solo a clientes con licencia vigente',
    hook: 'pick.validate',
    priority: 10,
    onError: 'block', // im Zweifel wird kein Kontrollpflichtiges kommissioniert
    async evaluate({ get, db, orgId }) {
      if ((await get('item.controlled')) !== true) return null;
      const cliente = (await get('order.customer')) as string | null;
      if (!cliente) return [{ action: 'block', message: 'Un controlado solo se surte a un cliente identificado.' }];
      const [p] = await db<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${orgId} AND code = ${cliente}`;
      const vence = p ? (await getCustomValues(db, orgId, 'partner', p.id)).licencia_vence : null;
      const hoy = new Date().toISOString().slice(0, 10);
      if (typeof vence !== 'string' || vence < hoy) {
        return [{ action: 'block', message: `La licencia sanitaria de ${cliente} no está vigente: no se surten controlados.` }];
      }
      return null;
    },
  });
};
```

3. Sie in `loadLocalModules()` in `src/local/index.ts` aufnehmen und testen wie in
   `test/reglas-propias.test.ts` („regla en código“): ein Kunde ohne Feld, einer
   mit abgelaufener und einer mit gültiger Lizenz.

### 3.3 Vorwärts-Rückverfolgung einer Charge

Vorschlag (nicht programmiert):

```mermaid
flowchart LR
  A(["view.lot_trace: SKU und Charge"]) -.-> B["inventory_movement<br/>pick und ship"]
  B -.-> C["allocation und outbound_order"]
  C -.-> D(["Kunden, Aufträge und<br/>Versände der Charge"])
```

Um einen Rückruf innerhalb von Stunden zu beantworten: an welche Kunden, mit welchen Aufträgen und Versänden eine
Charge rausging. Die Daten existieren (`wms.allocation` verknüpft Charge und Auftragsposition; die
Bewegungen `ship` sagen, wann sie rausging). Es fehlt eine Abfrage
`view.lot_trace { sku, lotCode }`, die `inventory_movement` (Art `pick` und
`ship`), `allocation`, `outbound_order` und `partner` verbindet, und ihr Button auf der Seite
Bestand. Sie hat Priorität 1 in [nichos.md, Abschnitt 7](../../procesos/nichos.md#7-was-für-diese-branche-fehlt-alle-branchen-priorisiert).

### 3.4 Temperaturüberwachung der Kühlkette

Wie im Kühllager: Sensormessungen per Integration und eine Tabelle mit
Messungen. Das Rezept steht im [Handbuch Kühlkette](frio.md#31-laufende-überwachung-der-kühlräume).

## 4. Das Szenario säen

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Aufbau nur mit Befehlen"]
  B --> C["Lieferavis → Annahme in Quarantäne →<br/>Freigabe → Einlagerung"]
  C --> D["Chargenrückruf → FEFO-Aufträge →<br/>Packen → Zählung"]
  D --> E(["Gibt aus, wie oft jeder Schritt lief,<br/>und die Meldungen jeder Ausnahme"])
  C -.->|Insulin bei 11 °C, Amoxil mit<br/>60 Tagen, Rivotril außerhalb des Käfigs| X["Gestoppte Ausnahmen"]
```

Du brauchst Postgres und die installierten Abhängigkeiten (siehe README).

```bash
pnpm seed:nicho farmacia              # Organisation NICHO-FARMACIA, kleine Größe
pnpm seed:nicho farmacia -- --completo   # 6 Regale pro Gang, 20 Aufträge, 10 Kartons pro Position
pnpm dev                              # mit admin_farmacia und dem ausgegebenen Passwort anmelden
```

Am Ende gibt es aus, wie oft jeder Schritt des Tages lief, und die Meldung, mit der
das System jede Ausnahme gestoppt hat:

| Schritt des Tages | Was passiert | Ausnahme, die das System stoppt |
|---|---|---|
| Lieferavis des Labors | Jedes Produkt mit Charge und Verfallsdatum; Electrolit in zwei Chargen | — |
| Wareneingang | Alles kommt in Quarantäne (Umgebung, gekühlt oder kontrolliert) | Insulin bei 11 °C: „außerhalb des Bereichs 2 bis 8 °C“, wird als Abweisung am Tor erfasst |
| | | Amoxil mit 60 Tagen Restlaufzeit: abgewiesen (mindestens 180) |
| Freigabe | Der Qualitätsbenutzer gibt die Prüfungen frei (nicht wer angenommen hat) | — |
| Einlagerung | Ins allgemeine Lager, in die Kühlkette oder in den Käfig, je nach Klasse | Clonazepam aus dem Käfig nach `A-01-01-01` umlagern: blockiert, weil kontrollpflichtig |
| Rückruf | `lot.hold` der Charge M24J477 (Warnung wegen gestohlener Charge) | Die gesperrte Charge wird keinem Auftrag zugeteilt |
| Aufträge | Zwei Apotheken, FEFO-Welle, Packen und Versand | — |
| Zählung | Permanente Inventur von Kontrollpflichtigem und Insulin, ohne Differenzen | — |

Benutzer: `admin_farmacia`, `far_supervisor`, `far_operador` und `far_calidad` (gibt
die Quarantäne frei). Die Passwörter werden nur einmal angezeigt und müssen bei der
Anmeldung geändert werden. Die Demo
schaltet die MFA-Pflicht ab, um schnell zu testen; lass sie in Produktion eingeschaltet.

## 5. Testen

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t farmacia"]) --> B["Ein Tag des Szenarios<br/>in einer Testdatenbank"]
  B --> C{"Quarantäne, Freigabe, Sperren<br/>und Salden gegen das Journal?"}
  C -->|ja| D(["Grün"])
  C -->|nein| E(["Rot: sagt, welcher Schritt fehlschlug"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_far npx vitest run test/nichos.test.ts -t farmacia
```

Der Test „farmacia > un día“ prüft: alles in Quarantäne und alles freigegeben, eine
Abweisung wegen Temperatur und eine wegen kurzer Restlaufzeit, die Sperre des Kontrollpflichtigen, alle
Aufträge versendet, dass die gesperrte Charge nicht zugeteilt wurde, dass das Insulin
nie einen Lagerplatz mit Umgebungstemperatur berührt hat, dass die Abweisungen als
Abweichungen `temperature` und `short_shelf_life` erfasst wurden und dass die Salden mit
dem Bewegungsjournal übereinstimmen.

Ergänzt du die Regel aus 3.2, schreib ihren Test in eine eigene Datei
(`test/local-farmacia.test.ts`) mit eigenem `createTestEnv`.

## 6. Screenshots dieser Branche

Sie kommen aus `pnpm seed:nicho farmacia` mit dem Thema botica, im
Branch `capturas` (`farmacia/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` kopiert sie nach `docs/img/`.

| Handy: Annahme mit Temperatur | Handy: Kommissionieren | Desktop: eigene Regeln |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="200" alt="Annehmen auf dem Handy, Apotheke"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true" width="200" alt="Kommissionieren auf dem Handy, Apotheke"> | ![Eigene Regeln in der Apotheke](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true) |
