<!-- fuente: apps/gateway/README.md a78eeb92c011 -->
# Geräte-Gateway (apps/gateway)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · **Deutsch**

Programm, das im Lager läuft und zwischen jedem Gerät (Drucker, Scanner, Waagen, RFID, MQTT, SPS, Leuchten, Sprache, Roboter) und dem Gerätevertrag des WMS übersetzt, mit Warteschlange auf der Festplatte für Zeiten ohne Netz.

## So startest du es

```bash
cp apps/gateway/examples/gateway.ejemplo.yaml gateway.yaml                     # Geräte und Tokens bearbeiten (per Umgebungsvariable)
pnpm --filter @almacen/gateway start -- --config gateway.yaml --check         # prüft die Verbindung zu jedem Gerät und zum WMS
pnpm --filter @almacen/gateway start -- --config gateway.yaml                 # lässt es dauerhaft laufen
pnpm --filter @almacen/gateway start -- --adaptadores                         # listet die Adapter auf
pnpm --filter @almacen/gateway simular                                        # Simulatoren, um ohne Hardware zu testen
```

## Einstiegsdateien

| Datei | Was sie macht |
|---|---|
| `src/cli.ts` | Das Programm: liest die Konfiguration, prüft (`--check`) oder startet |
| `src/config.ts` | Liest und validiert das YAML; die Tokens kommen aus Umgebungsvariablen |
| `src/gateway.ts` | Startet einen `DeviceRunner` (`src/runner.ts`) pro Gerät |
| `src/queue.ts` | Ereigniswarteschlange auf der Festplatte und Protokoll der Aufträge (ohne Netz geht nichts verloren) |
| `src/adapters/index.ts` | Liste der Adapter; wie du einen hinzufügst, steht im Dateikopf |
| `src/simulators/` | Simulatoren für Drucker, Waage, Scanner, RFID, MQTT, SPS, Leuchten, Sprache und Roboter |

Der Vertrag (Ereignisse und Aufträge) liegt in [apps/device-contract](../device-contract/README.de.md).

## Tests

```bash
pnpm --filter @almacen/gateway test    # Adapter gegen ihre Simulatoren, Konfiguration, Warteschlange und Assistent (vitest)
```

Die gesamte Hardware ist nur mit Simulatoren getestet; was mit echten Geräten noch getestet werden muss, steht im Gerätehandbuch, Abschnitt 13.

## Weiterlesen

- [Gerätehandbuch](../../docs/de/manuales/equipos/README.md): als Dienst installieren, jeder Adapter, Format auf der Leitung, einen Adapter hinzufügen.
- [Gerät verbinden](../../docs/de/manuales/equipos/conectar-un-equipo.md): Leitfaden für Menschen ohne Technikhintergrund.
- [Automatisierung](../../docs/de/manuales/equipos/automatizacion.md): Roboter, Förderbänder, Leuchten und Sprache.
