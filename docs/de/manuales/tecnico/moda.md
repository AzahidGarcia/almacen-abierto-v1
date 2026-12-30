<!-- fuente: docs/manuales/tecnico/moda.md bd580013d10a -->
# Technisches Branchenhandbuch · Mode und E-Commerce

[Español](../../../manuales/tecnico/moda.md) · [English](../../../en/manuales/tecnico/moda.md) · [简体中文](../../../zh-CN/manuales/tecnico/moda.md) · [日本語](../../../ja/manuales/tecnico/moda.md) · [Português](../../../pt-BR/manuales/tecnico/moda.md) · **Deutsch**

> Die Screenshots zeigen die App auf Spanisch. Klingt hier etwas schief? Dann
> eröffne bitte ein Issue mit deinem Korrekturvorschlag.

Wie almacen-abierto an ein E-Commerce-Zentrum für Bekleidung und Schuhe angepasst wird:
was ohne Programmieren konfiguriert wurde, was programmiert werden müsste (vor allem Größen
als Varianten eines Modells) und wie man das Szenario sät und testet. Lies zuerst
das [technische Standardhandbuch](estandar.md). Der Prozess und seine Quellen stehen in
[docs/procesos/nichos.md, Abschnitte 3.9 und 3.10](../../../procesos/nichos.md#39-moda-y-calzado).

Die Marke **Paso Firme**, die Kunden, Sendungsnummern und Mengen sind erfunden; die
Produkte sind echt (Schuhe von Flexi und Levi's-501-Hose, mit ihrer Quelle in
`src/demo/nichos/productos.ts`).

| Aufträge mit einem oder zwei Stück | Packen Stück für Stück |
|---|---|
| ![Online-Aufträge](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | ![Packen in der Mode](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true) |

## 1. Was die Branche verlangt und wie das System es abdeckt

| Anforderung | Wie es abgedeckt wird | Art |
|---|---|---|
| Eine SKU pro Modell + Farbe + Größe | 11 SKU des Modells 415306 braun (Größen 25 bis 30 mit halben Nummern), mit `attributes: { estilo, color, talla, temporada }` | Daten |
| Eine SKU pro Fach, damit Größen nicht verwechselt werden | Zone `PICK` mit `allowMixedItems: false` | Daten |
| Kurzer Weg zwischen den Fächern | `pickPath: 'serpentine'` beim Erzeugen der Lagerplätze | Daten |
| Reserve in Umkartons | Zone `RES` (`kind: case`) und `inbound.putaway_zone_codes = ["RES"]` | Einstellung |
| Viele Aufträge mit einem oder zwei Stück | Welle pro Auftrag, Kommissionierung per Scan | Kern |
| Packen ist Pflicht, jedes Stück wird gescannt | `outbound.require_packing = true`, `outbound.pack_scan_each = true` | Einstellung |
| Versandkarton aus dem Katalog | `carton.type_set` ECO-ZAP (36×24×14 cm, 5 kg) und ECO-MED (40×30×25 cm, 10 kg) | Daten |
| Leerer Lagerplatz beim Kommissionieren | `pick.location_empty`: verlangt eine Zählung und teilt von einem anderen Lagerplatz neu zu | Kern |
| Falsche Größe beim Packen | `pack.add` lehnt ab, was nicht zum Auftrag gehört | Kern |
| Viele Retouren | RMA (`rma.create`, `rma.receive_*`, `rma.inspect` mit `restock`) und `returns.window_days = 30` | Kern + Einstellung |
| Modell als übergeordnetes Element der Matrix (Anlage einer Größenreihe, Bestand pro Modell) | Teilweise mit Warengruppen; Befehl und Abfrage fehlen (siehe 3.1) | zu programmieren |
| Karton passend zum Auftrag wählen | Regel im Code (siehe 3.2) | zu programmieren (Beispiel fertig) |
| Hängeware, Put-Wall | Fehlt (siehe 3.3) | zu programmieren |

## 2. Was konfiguriert wurde (ohne Programmieren)

Quelle: `apps/server/src/demo/nichos/moda.ts`, nur mit Befehlen.

### 2.1 Zonen und Lagerplätze

| Zone | Code | Lagerplätze | Attribute |
|---|---|---|---|
| Kommissionierung Stück für Stück | `PICK` | Gänge P1 und P2, 4 Ebenen, 3 Fächer | `kind: shelf`, Rolle `pick`, eine SKU pro Fach, Schlangenlinien-Weg |
| Reserve (Umkartons) | `RES` | Gang R1, 3 Ebenen, 2 Fächer | `kind: case`, Rolle `storage` |

### 2.2 Klassen und Einstellungen

Klassen `MOD-CALZADO` und `MOD-ROPA`.

| Einstellung | Ebene | Wert | Wirkung |
|---|---|---|---|
| `outbound.require_packing` | Lager MOD | `true` | Ohne geschlossenen Karton wird nicht versendet |
| `outbound.pack_scan_each` | Lager MOD | `true` | Jeder Scan ist ein Stück; Mengen werden nicht getippt |
| `inbound.putaway_zone_codes` | Lager MOD | `["RES"]` | Angenommenes kommt in die Reserve |
| `returns.window_days` | Lager MOD | 30 | Außerhalb der Frist verlangt die RMA eine Freigabe |
| `ui.theme` | Lager MOD | Preset `pasarela` | Pflaumenfarbe von Paso Firme |

Der Anfangsbestand (jede SKU in ihrem Fach) wird so geladen, wie es eine echte
Migration tun würde: `inventory.load` aus einer CSV-Datei, mit Probelauf und Freigabe.

### 2.3 Modell mit dem, was es schon gibt

Ohne Programmieren lässt sich mit der Hierarchie der Warengruppen nach Modell gruppieren
(Abteilung → Warengruppe → Untergruppe):

```text
item_family.create { code: "CALZ", name: "Schuhe", level: "department" }
item_family.create { code: "SNEAKER", name: "Freizeit-Sneaker", level: "family", parentCode: "CALZ" }
item_family.create { code: "EST-415306", name: "Modell 415306 braun", level: "subfamily", parentCode: "SNEAKER" }
item.family_assign { familyCode: "EST-415306", skus: ["MOD-FX-415306-CAF-25", "MOD-FX-415306-CAF-25.5", "..."] }
```

Damit wird eine Einstellung oder Regel einmal für das Modell gesetzt, und seine
Größen erben sie; das Attribut `estilo` dient in Regeln (`item.attr.estilo`) und in
Berichten. `item.family_assign` akzeptiert bis zu 5.000 SKU in einem Aufruf.

### 2.4 Nützliche eigene Regeln in der Mode

- `rule.create_from_template { template: "cliente_urgente", … }`, um die
  Priorität der Expressaufträge zu erhöhen (`task.assign`).
- Den Versand von Aufträgen ohne Sendungsnummer blockieren, in `ship.validate`:

```json
{
  "code": "MOD-SIN-GUIA", "name": "No embarcar sin guía", "hook": "ship.validate", "onError": "block",
  "definition": {
    "when": { "field": "input.trackingNumber", "op": "empty" },
    "then": [{ "action": "block", "message": "Captura la guía de la paquetería antes de embarcar." }]
  }
}
```

## 3. Was programmiert werden müsste

### 3.1 Größen als Varianten eines Modells

Vorschlag (nicht programmiert):

```mermaid
flowchart LR
  A(["style.create_matrix:<br/>Modell, Größen, Farben"]) -.-> B{"Gibt es eine Größe schon?"}
  B -.->|ja| X(["Alles scheitert: keine halb angelegten SKU"])
  B -.->|nein| C["Ein item.create pro Größe<br/>in einer Transaktion"]
  C -.-> D(["view.style_stock: Größe × Farbe"])
```

Was die Lagerhalle verlangt: die komplette Größenreihe eines Modells in einem Schritt anlegen,
den Bestand pro Modell in einer Tabelle Größe × Farbe sehen und „die
Größenreihe“ kommissionieren oder zählen. Vorschlag ohne Migration, mit Bausteinen, die es gibt:

1. Ein Befehl `style.create_matrix` in einem neuen Modul (oder in `src/local/`, wenn
   er nur für deine Installation ist), der Modell, Farben und Größen bekommt und für jede
   Kombination `item.create` mit `ctx.call` aufruft, alles in einer Transaktion
   (scheitert eine Größe, bleibt die Größenreihe nicht halb angelegt):

```ts
r.command({
  name: 'style.create_matrix',
  description: 'Da de alta la corrida de un estilo: un SKU por color y talla, con atributos y familia.',
  permission: 'item.create',
  input: z.object({
    style: z.string().min(1).max(30), description: z.string().min(1).max(120), familyCode: code.optional(),
    colors: z.array(z.object({ code: z.string().max(6), name: z.string().max(30) })).min(1).max(30),
    sizes: z.array(z.string().max(8)).min(1).max(40), season: z.string().max(30).optional(),
  }),
  async handler(ctx, i) {
    const skus: string[] = [];
    for (const c of i.colors) {
      for (const t of i.sizes) {
        const sku = `${i.style}-${c.code}-${t}`;
        await ctx.call('item.create', {
          sku, description: `${i.description} ${c.name} talla ${t}`,
          attributes: { estilo: i.style, color: c.name, talla: t, temporada: i.season ?? null },
        });
        skus.push(sku);
      }
    }
    if (i.familyCode) await ctx.call('item.family_assign', { familyCode: i.familyCode, skus });
    await ctx.audit('style.create_matrix', 'item', null, null, { style: i.style, skus: skus.length });
    return { created: skus.length, skus };
  },
});
```

   (Dokumentationsbeispiel: Prüf die Felder von `item.create` und
   `item.family_assign` in `GET /api/meta`, bevor du es nutzt.) Weil jede Anlage
   durch `item.create` läuft, gelten seine Prüfungen, seine eigenen Pflichtfelder
   und sein Audit-Log.

2. Eine Abfrage `view.style_stock { warehouseCode, style }`, die
   `inventory_balance` nach `item.attributes->>'color'` und `->>'talla'` gruppiert, und eine
   Tabelle Größe × Farbe auf der Seite Bestand.
3. Wächst das Volumen (Tausende Modelle), das Modell per Migration in eine Spalte oder eine eigene
   Tabelle überführen, um es zu indizieren.

### 3.2 Karton passend zum Auftrag

Dokumentationsbeispiel (Regel im Code in `pack.validate`, nicht aktiviert):

```mermaid
flowchart LR
  A(["pack.validate"]) --> B{"Auftrag mit einem Stück?"}
  B -->|nein| Z(["Weiter"])
  B -->|ja| C{"Karton ECO-ZAP?"}
  C -->|ja| Z
  C -->|nein| D(["warn am Anfang;<br/>block, wenn sich alle daran gewöhnt haben"])
```

Regel im Code in `pack.validate` (Dokumentationsbeispiel): Hat der Auftrag
ein Stück, muss der Karton `ECO-ZAP` sein.

```ts
registerCodeRule({
  code: 'local.mod_caja_una_pieza',
  name: 'Pedido de una pieza va en caja ECO-ZAP',
  hook: 'pack.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get, db, orgId }) {
    if ((await get('command.name')) !== 'pack.open') return null;
    const caja = await get('input.cartonTypeCode');
    const pedido = await get('order.number');
    if (!pedido || !caja) return null;
    const [o] = await db<{ piezas: number }[]>`
      SELECT coalesce(sum(l.qty), 0)::float AS piezas FROM wms.outbound_order o
      JOIN wms.order_line l ON l.order_id = o.id WHERE o.org_id = ${orgId} AND o.order_number = ${pedido}`;
    if (o && o.piezas === 1 && caja !== 'ECO-ZAP') {
      return [{ action: 'warn', message: `El pedido ${pedido} es de una pieza: usa la caja ECO-ZAP.` }];
    }
    return null;
  },
});
```

Fang mit `warn` an; wenn sich das Team daran gewöhnt hat, stell auf `block` um. Mittelfristig
ideal ist die automatische Kartonauswahl, die es nach Volumen und
Gewicht schon gibt (siehe [docs/procesos/surtido.md](../../../procesos/surtido.md)), mit den
Maßen jedes Paars.

### 3.3 Was in der Branche fehlt

- **Hängeware** (Bügel auf Schienen): ein eigener Lagerplatz- und Ladeeinheitstyp
  und Kapazität nach Bügeln statt nach Einheiten.
- **Put-Wall** für Aufträge mit mehreren Stücken: Heute wird pro Auftrag oder auf
  Wagen kommissioniert; es fehlen die Wand mit Fächern pro Auftrag und ihr RF-Ablauf.
- **Klassifizierung von Retouren** (A, B, C) und Grund aus einem Katalog: Heute ist der Grund
  Freitext, und der Verwendungsentscheid ist wieder einlagern, beschädigt, Vernichtung oder
  Rücksendung an den Lieferanten (siehe [docs/procesos/devoluciones-vas.md](../../../procesos/devoluciones-vas.md)).

## 4. Das Szenario säen

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["Neue Saison in die Reserve"]
  B --> C["Webaufträge mit 1 oder 2 Stück"]
  C --> D["Kommissionierung, Packen Stück für Stück,<br/>Versand mit Sendungsnummer"]
  D --> E["Retoure wegen Größentausch<br/>und Zählung der Größenreihe"]
  E --> F(["Zusammenfassung der Schritte und Ausnahmen"])
  D -.->|leeres Fach, Größe 30,<br/>die nicht zum Auftrag gehört| X["Ausnahmen"]
```

```bash
pnpm seed:nicho moda                 # Organisation NICHO-MODA
pnpm seed:nicho moda -- --completo   # 10 Regale, 200 Aufträge, 120 Paar pro Größe
```

Benutzer: `admin_moda`, `mod_supervisor`, `mod_operador` und `mod_calidad`; die
Passwörter werden einmal ausgegeben und müssen bei der Anmeldung geändert werden.

| Schritt des Tages | Was passiert | Ausnahme, die das System stoppt oder löst |
|---|---|---|
| Ankunft der Saison | Neue Stiefelette und Nachschub der Größen 26, 27 und 28 in die Reserve | — |
| Online-Aufträge | Mit einem oder zwei Stück, jeder an seine Endkundin oder seinen Endkunden | — |
| Kommissionierung | Welle pro Auftrag | Das Fach der Größe 27 ist leer: `pick.location_empty` verlangt eine Zählung und teilt aus der Reserve neu zu |
| Packen | Karton ECO-ZAP oder ECO-MED, jedes Paar wird gescannt | Größe 30, die nicht zum Auftrag gehört: abgelehnt |
| Versand | Ein Versand pro Auftrag mit seiner Sendungsnummer | — |
| Retoure | RMA „Größentausch“, das Paar kommt in gutem Zustand an und geht zurück in sein Fach | — |
| Zählung | Größen 25, 25,5 und 26 des meistverkauften Modells | — |

## 5. Testen

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t moda"]) --> B["Aufbau und ein Tag"]
  B --> C{"Leerer Lagerplatz gelöst, falscher Scan<br/>abgelehnt, keine offenen Kartons<br/>und Salden gegen das Journal?"}
  C -->|ja| D(["Grün"])
  C -->|nein| E(["Rot mit dem fehlgeschlagenen Schritt"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_moda npx vitest run test/nichos.test.ts -t "moda"
```

„moda y e-commerce > se monta“ prüft die 11 SKU des Modells 415306; „un día“
prüft einen gelösten leeren Lagerplatz, einen abgelehnten falschen Scan, dass alle
Aufträge versendet wurden, die wieder eingelagerte Retoure, dass keine Kartons offen blieben und
dass die Salden mit dem Journal übereinstimmen.

Ergänzt du `style.create_matrix`, muss sein Test abdecken: die komplette Größenreihe
in einer Transaktion, dass eine doppelte Größe alles scheitern lässt, ohne halb angelegte SKU
zu hinterlassen, und den negativen Berechtigungstest (ohne `item.create` geht es nicht).

## 6. Screenshots dieser Branche

Sie kommen aus `pnpm seed:nicho moda` mit dem Thema pasarela, im
Branch `capturas` (`moda/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` kopiert sie nach `docs/img/`.

| Handy: Kommissionieren | Handy: Aufgaben | Desktop: Retouren |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="200" alt="Kommissionieren auf dem Handy, Mode"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/tareas.png?raw=true" width="200" alt="Aufgaben auf dem Handy, Mode"> | ![Retouren in der Mode](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true) |
