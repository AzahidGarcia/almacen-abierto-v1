<!-- fuente: docs/manuales/tecnico/frio.md 5e110bfdd4c4 -->
# Technisches Branchenhandbuch · Kühlkette (Kühlhaus für Lebensmittel)

[Español](../../../manuales/tecnico/frio.md) · [English](../../../en/manuales/tecnico/frio.md) · [简体中文](../../../zh-CN/manuales/tecnico/frio.md) · [日本語](../../../ja/manuales/tecnico/frio.md) · [Português](../../../pt-BR/manuales/tecnico/frio.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

Wie almacen-abierto an ein Kühlhaus mit Kühl- und
Tiefkühlraum angepasst wird: was ohne Programmieren konfiguriert wurde, welche Integration und welcher Code
nötig wären und wie man das Szenario sät und testet. Lies zuerst das
[technische Standardhandbuch](estandar.md). Der Prozess, die Norm (NOM-251-SSA1-2009, die
mexikanische Hygienenorm für Lebensmittel) und die Quellen stehen in [docs/procesos/nichos.md, Abschnitt 3.2](../../procesos/nichos.md#32-gekühlte-und-tiefgekühlte-lebensmittel-kühlkette).

Die Marke **Cumbre Fría**, die Kunden, Chargen und Mengen sind erfunden; die
Produkte sind echt (Marke und Darreichungsform öffentlich, Quelle in
`src/demo/nichos/productos.ts`).

| Wareneingang mit Temperatur pro Position | Bestand pro Kühlraum |
|---|---|
| ![Wareneingang im Kühlhaus](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true) | ![Bestand des Kühlhauses](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) |

## 1. Was die Branche verlangt und wie das System es abdeckt

| Anforderung | Wie es abgedeckt wird | Art |
|---|---|---|
| Zwei Räume: Kühlung 0 bis 4 °C und Tiefkühlung -18 °C oder kälter | Zonen `REF` und `CON` mit Lagerplätzen mit `temperatureClass` refrigerated und frozen | Daten |
| Tiefkühlware kommt nie in die Kühlung und umgekehrt | Temperaturprüfung von `core/location-rules.ts` bei jeder Bewegung, auch mit Ausnahmegrund | Kern |
| Warme Molkerei- und Fleischprodukte werden am Tor abgewiesen | `inbound.temperature_range_c {0,4}` und `action = reject` in der Klasse `CFR-REFRIG` | Einstellung pro Klasse |
| Warme Tiefkühlware kommt gesperrt herein, und die Qualität entscheidet | `inbound.temperature_range_c {-30,-15}` und `action = quarantine` in `CFR-CONG`; Prüfentscheid mit `receipt.inspection_decide` | Einstellung pro Klasse |
| FEFO mit unterschiedlicher Mindestrestlaufzeit pro Warengruppe | `outbound.allocation_strategy = FEFO` (Lager); `outbound.min_remaining_shelf_life_days` 5 Molkereiprodukte, 3 Fleisch, 30 Tiefkühlware | Einstellung pro Klasse |
| Eine Charge pro Palette, damit FEFO exakt ist | `allowMixedItems: false`, `allowMixedLots: false` in den Fächern | Daten |
| Frisches Hähnchen nach Kilo | Basiseinheit `KG` mit Dezimalmengen; tatsächliches Gewicht mit `actualWeightKg` | Kern |
| Schwund durch Ablauf mit Grund | `inventory.adjust` mit `category: shrinkage` und `reasonCode: CADUCIDAD` | Kern |
| Rohes getrennt von Gegartem | Lagergruppen und Verträglichkeitsmatrix (siehe 2.3) | Daten |
| Laufende Temperaturaufzeichnung der Kühlräume | Fehlt: Integration von Sensoren (siehe 3.1) | zu programmieren |
| Zeit außerhalb der Kühlung am Tor | Fehlt (siehe 3.2) | zu programmieren |

## 2. Was konfiguriert wurde (ohne Programmieren)

Quelle: `apps/server/src/demo/nichos/frio.ts`, nur mit Befehlen.

### 2.1 Zonen und Lagerplätze

| Zone | Code | Lagerplätze | Attribute |
|---|---|---|---|
| Kühlraum 0 bis 4 °C | `REF` | Gänge F1 und F2, 2 Ebenen, 2 Fächer | `kind: pallet_single`, `refrigerated`, ein Artikel und eine Charge |
| Tiefkühlraum -18 °C | `CON` | Gang C1 + `C-CUA` (Tiefkühl-Quarantäne) + `C-MERMA` | `frozen`, ein Artikel und eine Charge |

Quarantäne und Schwund der Tiefkühlware liegen **im** Kühlraum: Ein
gesperrtes Produkt braucht weiter Kälte.

### 2.2 Warengruppen und Einstellungen

Klassen: `CFR-REFRIG` Kühlware, mit den Unterklassen `CFR-LACTEO` Molkereiprodukte und
`CFR-CARNE` Frischfleisch; `CFR-CONG` Tiefkühlware.

| Einstellung | Ebene | Wert |
|---|---|---|
| `outbound.allocation_strategy` | Lager CFR | `FEFO` |
| `inbound.putaway_strategy` | Lager CFR | `["empty_location"]` (Palette auf leeres Fach) |
| `inbound.putaway_zone_codes` | Klasse CFR-REFRIG / CFR-CONG | `["REF"]` / `["CON"]` |
| `inbound.temperature_range_c` | Klasse CFR-REFRIG | `{"min":0,"max":4}` |
| `inbound.temperature_out_of_range_action` | Klasse CFR-REFRIG | `reject` |
| `inbound.temperature_range_c` | Klasse CFR-CONG | `{"min":-30,"max":-15}` |
| `inbound.temperature_out_of_range_action` | Klasse CFR-CONG | `quarantine` |
| `outbound.min_remaining_shelf_life_days` | CFR-LACTEO / CFR-CARNE / CFR-CONG | 5 / 3 / 30 |
| `ui.theme` | Lager CFR | Preset `glaciar` |

Dieselbe Einstellung mit zwei Werten in zwei Klassen sorgt dafür, dass der Joghurt bei
9 °C abgewiesen wird und die Nuggets bei -12 °C gesperrt hereinkommen: Der fachliche
Unterschied steckt in der Konfiguration, nicht im Code.

### 2.3 Rohes und Gegartes werden nicht gemischt (Lagerregeln)

Das Basisszenario sät das nicht; es wird so ergänzt (Seite **Lagerregeln**
oder per API):

```text
storage_group.create  { code: "CRUDO",  name: "Rohes Fleisch",  category: "food_safety", preferredZoneCodes: ["REF"] }
storage_group.create  { code: "COCIDO", name: "Verzehrfertig", category: "food_safety" }
storage_group.assign  { groupCode: "CRUDO",  targetKind: "item_class", targetCode: "CFR-CARNE" }
storage_group.assign  { groupCode: "COCIDO", targetKind: "item", targetCode: "FRI-BACHOCO-NUGGETS-500" }
storage_group.rule_set { groupA: "CRUDO", groupB: "COCIDO", separation: "below", warehouseCode: "CFR",
                         note: "Verzehrfertiges immer über Rohem (Tropfen)" }
```

`separation` akzeptiert `location`, `adjacent`, `aisle`, `zone` und `below` (Gruppe A immer unter Gruppe B). Geprüft
wird das von `applyMovement` bei jeder Bewegung, wie die Temperatur.

### 2.4 Nützliche eigene Regeln in der Kühlkette

- Vorlage `temperatura_al_recibir` (`receive.validate`): verlangt, die
  Temperatur jedes gekühlten oder tiefgekühlten Artikels zu erfassen, auch wenn seine Klasse
  keinen Bereich hat.
- JSON-Regel „wenn der Lkw warm angekommen ist, der ganze Wareneingang in Quarantäne“:
  Heute wird der Bereich pro Position geprüft; für die ganze Einheit braucht man die Angabe
  zum Lkw. Sie lässt sich mit `require_field` in `receive.validate` abfragen
  (`data.temp_caja_c`), und über 4 °C kann man blockieren oder eine Freigabe verlangen:

```json
{
  "code": "CFR-CAJA-CALIENTE", "name": "Caja del camión arriba de 4 °C", "hook": "receive.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] },
    "then": [{ "action": "require_field", "field": "data.temp_caja_c", "label": "Temperatura de la caja del camión (°C)" }]
  }
}
```

  Diese Angabe mit 4 °C zu vergleichen und die Position in Quarantäne zu schicken, ist eine Regel im
  Code (das JSON vergleicht keine erfasste Angabe mit einer Zahl und ändert das
  Ziel); siehe 3.2.

## 3. Was programmiert werden müsste

### 3.1 Laufende Überwachung der Kühlräume

Vorschlag (nicht programmiert; die gestrichelten Pfeile sind, was fehlt):

```mermaid
flowchart LR
  S(["Sensor oder Gateway"]) -.->|signierte Nachricht lectura@1| A["Eingangskorb der Integrationen"]
  A -.-> B["camera.reading_record"]
  B -.-> C[("wms.camera_reading")]
  B -.->|außerhalb des Bereichs| D["Ereignis camera.out_of_range"]
  D -.-> E["Abonnent onEvents:<br/>Zone sperren und warnen"]
  C -.-> F(["Diagramm pro Kühlraum"])
```

Heute wird die Temperatur beim Annehmen gemessen. Ein Kühlraum, der sich nachts erwärmt,
betrifft alles, was er lagert. Was nötig wäre, mit den Bausteinen des Systems:

1. **Migration** `NNN_lecturas_camara.sql` mit `wms.camera_reading` (Zone,
   Sensor, Datum, °C), geschützt, unveränderlich und mit RLS. Das vollständige SQL steht im
   [Standardhandbuch, 17.5](estandar.md#175-eine-migration).
2. **Befehl** `camera.reading_record { warehouseCode, zoneCode, sensorCode, readAt, celsius }`,
   der die Messung einfügt und, wenn sie den Bereich der Zone verlässt (eine neue Einstellung
   `camera.range_c` pro Zone, zum Beispiel `{min:-25,max:-18}` in CON),
   `camera.out_of_range` sendet.
3. **Integration der Sensoren**: Die Datenlogger mit WLAN oder ein Gateway
   senden jede Messung an den Eingangskorb, einen Endpoint mit seinem API-Schlüssel, beschränkt
   auf `camera.reading_record`, und eine Zuordnung:

```text
apikey.create   { name: "sensores", permissions: ["camera.reading_record"] }
endpoint.create { code: "SENSORES", name: "Kühlraumsensoren", secretEnv: "SENSORES_SECRET", apiKeyName: "sensores" }
mapping.publish { endpointCode: "SENSORES", messageType: "lectura@1", targetCommand: "camera.reading_record",
                  mapping: { "fields": { "warehouseCode": { "const": "CFR" }, "zoneCode": "$.camara",
                                         "sensorCode": "$.sensor", "readAt": "$.fecha",
                                         "celsius": { "path": "$.temp", "type": "number" } } } }
```

   Jede Nachricht trägt `X-Almacen-Message-Id` (Sensor + Datum), so dupliziert ein erneutes Senden
   des Gateways die Messung nicht.
4. **Reaktion**: ein Abonnent `onEvents`, der bei anhaltendem `camera.out_of_range`
   (zum Beispiel drei Messungen hintereinander) einen Job einreiht, der
   `camera.excursion_hold` aufruft (Beispiel im [Standardhandbuch, 17.1](estandar.md#171-ein-befehl)),
   um die Chargen dieses Kühlraums zu sperren, bis die Qualität entscheidet, und per Webhook
   warnt.
5. **Seite**: Diagramm pro Kühlraum unter Kennzahlen oder auf einer eigenen Seite, und die
   Route in `pantallas.spec.ts`.

Solange das nicht existiert, lautet die ehrliche Empfehlung, die Aufzeichnung im
System des Herstellers des Datenloggers zu führen und bei einer Abweichung die
Chargen mit `lot.hold` zu sperren.

### 3.2 Zeit außerhalb der Kühlung und Laderaum des Lkw

Vorschlag (Regel im Code, nicht aktiviert):

```mermaid
flowchart LR
  A(["receive.validate"]) --> B{"Ist data.temp_caja_c dabei?"}
  B -->|nein| C["require_field: Temperatur<br/>des Laderaums"]
  B -->|ja| D{"Über dem Limit?"}
  D -->|ja| E(["Warnung oder Freigabe"])
  D -->|nein| F(["Weiter"])
```

- Im Wareneingang die Temperatur des Laderaums und die Uhrzeit speichern, zu der
  die Tür geöffnet wurde (ein eigenes Feld von `receipt` reicht, um sie
  ohne Programmieren zu erfassen).
- Eine Regel im Code in `receive.validate`, die `data.temp_caja_c` liest und
  über dem Limit `require_approval` liefert (die Qualität entscheidet), statt zu blockieren.
- Die Zeit zwischen Annehmen und Einlagern jeder gekühlten Palette messen (die
  Bewegungen `receive` und `putaway` haben schon eine Uhrzeit) und mit
  `task.assign`/`set_priority` warnen, damit die Einlagerung der Kühlware zuerst kommt:

```json
{
  "code": "CFR-FRIO-PRIMERO", "name": "Acomodar lo frío primero", "hook": "task.assign",
  "definition": {
    "when": { "all": [{ "field": "task.kind", "op": "eq", "value": "putaway" },
                      { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] }] },
    "then": [{ "action": "set_priority", "value": 5 }]
  }
}
```

  Letztere funktioniert schon heute ohne Programmieren.

### 3.3 Gewicht im Saldo

Das tatsächliche Gewicht jeder Bewegung landet in `actual_weight_kg`, aber der Saldo
bleibt je nach Basiseinheit in Stück oder Kilo. Für Ware mit variablem Gewicht,
die pro Stück verkauft wird (Käselaib, Schweinekeule), fehlt das
aufsummierte Gewicht pro Saldo (siehe [docs/procesos/ubicaciones.md](../../procesos/ubicaciones.md)).

## 4. Das Szenario säen

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Migration mit bald ablaufender Milch"]
  B --> C["Wareneingang mit Temperatur pro Position"]
  C --> D["Einlagerung, Prüfentscheid, FEFO-Aufträge,<br/>Schwund und Zählung"]
  D --> E(["Zusammenfassung der Schritte und Ausnahmen"])
  C -.->|Nuggets bei -12 °C gesperrt,<br/>Joghurt bei 9 °C abgewiesen| X["Ausnahmen"]
```

```bash
pnpm seed:nicho frio                 # Organisation NICHO-FRIO
pnpm seed:nicho frio -- --completo   # 8 Regale pro Gang, 30 Aufträge, 8 Paletten pro Position
```

Benutzer: `admin_frio`, `cfr_supervisor`, `cfr_operador` und `cfr_calidad`; die
Passwörter werden einmal ausgegeben und müssen bei der Anmeldung geändert werden.

| Schritt des Tages | Was passiert | Ausnahme, die das System stoppt oder löst |
|---|---|---|
| Start per Migration | Eine Milchcharge `LECHE-ANT`, die in 3 Tagen abläuft, geladen mit `inventory.load` | — |
| Wareneingang | Temperatur pro Position (3 °C gekühlt, -20 °C tiefgekühlt) | Nuggets bei -12 °C: kommen gesperrt nach `C-CUA` |
| | | Joghurt bei 9 °C: „außerhalb des Bereichs 0 bis 4 °C“, Abweisung am Tor |
| Einlagerung | Palette auf ein leeres Fach ihres Kühlraums | Tiefkühlgemüse nach `F2-01-01-01` (Kühlung) mit Grund: trotzdem blockiert |
| Prüfentscheid | Die Qualität lehnt die Nuggets ab (Eiskristalle), sie werden als beschädigt geführt | — |
| Aufträge | Milch, Joghurt, Hähnchenbrust nach Kilo (10,5 kg) und Gemüse; FEFO-Welle | Die Milch mit 3 Tagen wird nicht zugeteilt (Molkereiprodukte verlangen 5) |
| Schwund | Die Milch wird wegen Ablaufs mit dem Grund `CADUCIDAD` korrigiert | — |
| Zählung | Permanente Inventur der Tiefkühlware | — |

## 5. Testen

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t cadena fría"]) --> B["Ein Tag des Szenarios"]
  B --> C{"Sperre, Abweisung, Schwund,<br/>FEFO und Kilo in Ordnung?"}
  C -->|ja| D(["Grün"])
  C -->|nein| E(["Rot mit dem fehlgeschlagenen Schritt"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_frio npx vitest run test/nichos.test.ts -t "cadena fría"
```

„cadena fría > un día“ prüft eine Sperre und eine Abweisung wegen Temperatur, die
Blockade von Tiefkühlware in der Kühlung, den Prüfentscheid, einen Schwund (Kategorie
`shrinkage`), dass die bald ablaufende Milch nicht zugeteilt wurde, dass das Hähnchen mit
Dezimalstellen kommissioniert wurde (10,5 kg pro Auftrag) und dass die Salden mit dem Journal übereinstimmen.

Für die Integration der Sensoren (3.1) gehört der Test natürlicherweise in
`test/integrations.test.ts`: dieselbe Nachricht zweimal senden und prüfen, dass es nur eine
Messung gibt; eine außerhalb des Bereichs senden und das Ereignis prüfen.

## 6. Screenshots dieser Branche

Sie kommen aus `pnpm seed:nicho frio` mit dem Thema glaciar, im
Branch `capturas` (`frio/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` kopiert sie nach `docs/img/`.

| Handy: Annahme mit Temperatur | Handy: Zählen | Desktop: Einstellungen pro Klasse |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="200" alt="Annehmen auf dem Handy, Kühlhaus"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true" width="200" alt="Zählen auf dem Handy, Kühlhaus"> | ![Einstellungen des Kühlhauses](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true) |
