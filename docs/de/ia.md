<!-- fuente: docs/ia.md 996544d93d5f -->
# KI in almacen-abierto

[Español](../ia.md) · [English](../en/ia.md) · [简体中文](../zh-CN/ia.md) · [日本語](../ja/ia.md) · [Português](../pt-BR/ia.md) · **Deutsch**

## Was schon drin ist (ohne generative KI)

Klassische Statistik, die sich mit einer Tabellenkalkulation erklären lässt:
Bedarfsprognose (exponentielle Glättung mit Wochensaisonalität)
und Meldebestand mit Sicherheitsbestand; Erkennung ungewöhnlicher
Bestandskorrekturen pro Person und Lagerplatz (z-Score); Vorschläge zur Umplatzierung
(Slotting) nach Kommissionierhäufigkeit.

## Optionaler Assistent (standardmäßig aus)

- **Fragen**: „Welche Chargen laufen diesen Monat ab?“ Der Assistent wählt eine der
  Nur-Lese-Abfragen, die du nutzen darfst, führt sie mit deinen Berechtigungen aus
  und fasst das Ergebnis zusammen. Er schreibt nie SQL und sieht nie mehr als du.
- **Vorschlagen**: „Lagere 10 Kartons von A-01 nach B-02 um.“ Er schlägt einen Befehl vor und spielt ihn
  als Probelauf durch; gespeichert wird nichts. Du entscheidest, ob du ihn ausführst. Destruktive Befehle
  und Benutzerbefehle werden ihm gar nicht erst angeboten.

So schaltest du ihn ein:

1. Auf dem Server: `AI_PROVIDER=anthropic` (mit `ANTHROPIC_API_KEY`) oder
   `AI_PROVIDER=openai-compatible` mit `AI_BASE_URL` und `AI_MODEL` (OpenAI,
   lokales Ollama, LM Studio, vLLM). Mit Ollama verlassen die Daten dein Netz nicht.
2. In den Einstellungen: `ai.enabled = true` für die Organisation.
3. Berechtigungen `ai.ask` und `ai.propose` in den Rollen, die ihn nutzen.

Die Daten, die an das Modell gehen, werden auf 20 KB pro Frage gekürzt, und das
Modell bekommt die Anweisung, sie als Daten zu behandeln, nicht als Befehle.

## Dialogassistent (Chatbot)

Chatfenster auf jedem Bildschirm (Button **Assistent** in der Leiste):
Fragen, Vorschläge mit Bestätigung auf dem Bildschirm (CONFIRMAR in Produktion),
Schritt-für-Schritt-Anleitung anhand der Handbücher, Fehlerverfolgung, Ablaufdesign und
Szenariotests in Test- oder Entwicklungsumgebung. Jede Organisation wählt ihren
Anbieter (Anthropic, OpenAI-kompatibel oder ein lokales Modell mit Ollama,
vLLM oder llama.cpp). Alles in [docs/manuales/chatbot.md](manuales/chatbot.md).

## Den Code mit KI-Assistenten anpassen

[AGENTS.md](../../AGENTS.md) im Stammverzeichnis erklärt jedem Assistenten (Claude,
Codex, Copilot, Cursor …) die Regeln, die nicht gebrochen werden, die Befehle und welche
Datei je nach Änderung die richtige ist; `CLAUDE.md` importiert sie nur. Die Regeln: Jede Änderung ist ein Befehl, der
Bestand wird bewegt und nicht bearbeitet, nichts wird gelöscht, parametrisiertes SQL, einfacher
und kommentierter Code, ein Test pro Befehl. Verlange Änderungen in der Schicht `local`,
damit der Kern unberührt bleibt und du ohne Konflikte aktualisieren kannst.

### So sieht ein Befehl aus

```ts
r.command({
  name: 'modulo.accion',
  description: 'Qué hace, en lenguaje claro.',
  input: z.object({ warehouseCode: z.string(), ... }),
  async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
  async handler(ctx, i) {
    // ... nutzt ctx.tx, applyMovement(ctx, ...), ctx.audit(...), ctx.emit(...)
    return { ok: true };
  },
});
```

### So passt du an, ohne den Kern anzufassen

In `apps/server/src/local/index.ts`:

```ts
r.extend('receipt.receive_line', {
  layer: 'local',
  async before(ctx, input) { /* validación propia */ },
});
```

## Beispiel-Prompts

Füge einen davon in deinen Assistenten ein (mit `AGENTS.md` und `docs/MAPA.md` als
Kontext). Jeder sagt schon, wo die Änderung hingehört und wie sie getestet wird, damit das
Ergebnis die Regeln oben einhält.

- „Füge dem Wareneingang der Klasse LÁCTEOS ein Temperaturfeld hinzu: Es soll
  nur für diese Klasse Pflicht sein. Mach das mit einer mehrstufigen Einstellung oder einer eigenen
  Regel (nicht mit Code im Kern) und ergänze den Test dazu in `apps/server/test`.“
- „Sorge in der Schicht `local` dafür, dass `inventory.adjust` eine Notiz verlangt, wenn der Artikel
  kontrollpflichtig ist. Nutze `invalid()` für die Meldung und einen Test, der die
  Ablehnung und den Fall zeigt, der durchgeht.“
- „Füge dem RF-Kommissionierbildschirm einen optionalen Schritt für die Nummer des
  Kommissionierwagens hinzu. Es muss ein echtes Feld des Befehls `pick.confirm` sein; lass
  `ui.test.ts` laufen, um zu bestätigen, dass die Variante gültig ist.“
- „Leg einen gespeicherten Bericht ‚Laufen in 30 Tagen ab‘ mit der Quelle Bestand an,
  ohne handgeschriebenes SQL, und teile ihn mit der Rolle Schichtleitung.“
- „Binde mein ERP an: Veröffentliche eine Zuordnung der Nachricht `pedido@1` auf `order.create`,
  teste sie mit diesem Beispiel-JSON über `mapping.test` und sag mir, welche Felder
  fehlen, bevor ich sie aktiviere.“
- „Ich brauche einen neuen Befehl `inventory.relabel_bulk`. Folge Rezept 17.1 im
  technischen Handbuch, lass jede Bewegung über `applyMovement` laufen und ergänze einen
  Negativtest für die Berechtigungen.“
