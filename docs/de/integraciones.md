<!-- fuente: docs/integraciones.md e6712c80e611 -->
# Leitfaden für Integrationen

[Español](../integraciones.md) · [English](../en/integraciones.md) · [简体中文](../zh-CN/integraciones.md) · [日本語](../ja/integraciones.md) · [Português](../pt-BR/integraciones.md) · **Deutsch**

## Die Idee

Jedes externe System (ERP, Onlineshop, EDI-Partner) ist ein **Endpoint**.
Was es schickt, landet mit seinem Umschlag in einem **Posteingang**, wird über eine
**versionierte Zuordnung** (Mapping) in einen Befehl des WMS übersetzt und bleibt mit dem Ergebnis verknüpft. Was
das WMS meldet, geht als **signierter Webhook** raus. So wird eine externe Anweisung nie
mit einer anderen verwechselt:

1. Pflichtumschlag: Endpoint, `X-Almacen-Message-Id` (eindeutig) und
   `X-Almacen-Message-Type` mit Version (`pedido@1`).
2. Der Typ wählt die exakte Zuordnung. Ohne Zuordnung schlägt die Nachricht mit
   Begründung fehl; geraten wird nie.
3. Dieselbe ID wird einmal verarbeitet. Kommt sie mit anderem Inhalt noch einmal, wird sie
   abgelehnt.
4. HMAC-Signatur mit Zeitstempel (wenn der Endpoint sie verlangt); das Geheimnis liegt in einer
   Umgebungsvariable.
5. Der Befehl läuft mit den Berechtigungen des API-Schlüssels des Endpoints. Eine
   Integration kann keine destruktiven Befehle auslösen.

## Schritt für Schritt

```text
apikey.create   { name: "erp", permissions: ["order.create", "asn.create"] }
endpoint.create { code: "ERP", name: "ERP", secretEnv: "ERP_SECRET", apiKeyName: "erp" }
mapping.publish { endpointCode: "ERP", messageType: "pedido@1", targetCommand: "order.create", mapping: {...} }
```

Setze `ERP_SECRET` (16+ Zeichen) in der Umgebung des Servers.

## Deklarative Zuordnung

```json
{
  "fields": {
    "warehouseCode": { "const": "CDMX" },
    "orderNumber": { "path": "$.id", "required": true },
    "shipTo.name": "$.cliente.nombre",
    "priority": { "path": "$.urgente", "map": { "true": 10 }, "default": 50 }
  },
  "arrays": {
    "lines": { "from": "$.partidas", "fields": { "sku": "$.sku", "qty": { "path": "$.cantidad", "type": "number" } } }
  }
}
```

Typen: `string`, `number`, `boolean`, `date`. Optionen: `const`, `map`,
`default`, `required`, `trim`, `upper`. Unter Integrationen → Neue Zuordnung
testest du sie vor dem Veröffentlichen gegen eine Beispielnachricht. Jede Veröffentlichung ist
eine neue Version; fehlgeschlagene Nachrichten werden mit der jeweils gültigen Version erneut verarbeitet.

## Eine Nachricht schicken

```bash
BODY='{"id":"WEB-1001","partidas":[{"sku":"A1","cantidad":2}]}'
TS=$(date +%s)
SIG="sha256=$(printf '%s.%s' "$TS" "$BODY" | openssl dgst -sha256 -hmac "$ERP_SECRET" | cut -d' ' -f2)"
curl -X POST https://tu-almacen/api/integrations/ERP/messages \
  -H "Authorization: Bearer $LLAVE_API" -H 'Content-Type: application/json' \
  -H 'X-Almacen-Message-Id: WEB-1001' -H 'X-Almacen-Message-Type: pedido@1' \
  -H "X-Almacen-Timestamp: $TS" -H "X-Almacen-Signature: $SIG" --data "$BODY"
```

Antworten: 201 verarbeitet, 200 Wiederholung (liefert das ursprüngliche Ergebnis),
409 gleiche ID mit anderem Inhalt, 422 fehlgeschlagen (mit Begründung), 403 Signatur.

## EDI X12

- Eingehend: **940** (Versandauftrag → Auftrag) und **943** (Versandavis →
  ASN). `mapping.install_x12_defaults` installiert die Zuordnungen für ein Lager.
  Schick die Datei mit `Content-Type: application/edi-x12`; fehlt
  `X-Almacen-Message-Id`, werden die Kontrollnummern der Datei verwendet.
- Ausgehend per Webhook mit `format: "x12"`: **945** (`order.shipped`), **856**
  (`order.shipped`), **944** (`receipt.closed`) und **846**
  (`inventory.snapshot`, veröffentlicht von `inventory.publish_snapshot`).
- Der Parser ist streng: Stimmen die Zählungen SE/GE/IEA nicht, lehnt er die
  ganze Datei ab.
- **SFTP**: Binde das SFTP des Partners über das Betriebssystem ein (rclone, sshfs),
  unter `EDI_INBOX_DIR/<ORG>/<ENDPOINT>/`. Jede Datei wird verarbeitet und nach
  `procesados/` oder `fallidos/` verschoben; nichts wird gelöscht. Der Endpoint braucht einen
  zugewiesenen API-Schlüssel und `requireSignature: false` (ihn schützt der SFTP-Kanal).

## Webhooks

`webhook.subscribe { endpointCode, url, eventTypes: ["order.shipped"], format }`.
Nur `https`, nie ins interne Netz (außer mit `WEBHOOK_ALLOW_PRIVATE=true`),
ohne Weiterleitungen zu folgen. Jede Benachrichtigung trägt `X-Almacen-Event-Id`,
`X-Almacen-Event-Type`, `X-Almacen-Timestamp` und `X-Almacen-Signature`
(gleiche Formel wie oben). Wiederholt wird mit wachsender Wartezeit; nutze die ID des
Ereignisses, um Wiederholungen zu ignorieren.

Ereignisse: `order.created`, `order.cancelled`, `order.shipped`, `wave.released`,
`pick.short`, `asn.created`, `receipt.closed`, `receipt.voided`,
`return.received`, `inventory.corrected`, `inventory.snapshot`, `lot.held`,
`item.created`, `crossdock.done`, `approval.executed`, `approval.rejected`.
