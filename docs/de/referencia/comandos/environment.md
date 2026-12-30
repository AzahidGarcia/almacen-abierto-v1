# environment

<!-- ERZEUGT mit „pnpm docs:generate“. Bearbeite es nicht von Hand: Die CI prüft, ob es aktuell ist. -->

> **Aus dem Code erzeugt** (`apps/server/src/modules/environment.ts`) mit `pnpm docs:generate`. Bearbeite es nicht von Hand: Es wird automatisch neu geschrieben, und die CI schlägt fehl, wenn es veraltet ist.
>
> Übersetzt mit dem Katalog des Servers (`apps/server/src/idiomas/`). Was noch keine Übersetzung hat, erscheint auf Spanisch.

[Index der Referenz](README.md) · Befehle: 0 · Abfragen: 2

## Abfragen (nur Lesezugriff)

### `view.environment_compare`

Vergleicht ein Konfigurationspaket mit dieser Umgebung: neu, geändert (vorher und nachher), nur im Ziel und Konflikte. Ohne Probelauf; die Route POST /api/environment/compare und `pnpm entorno:comparar` testen zusätzlich jede Änderung im Probelauf.

Nur Lesezugriff. Berechtigung: `environment.compare`.

| Feld | Art | Pflichtfeld | Standard |
|---|---|---|---|
| `paquete` | beliebig | ja |  |
| `archivarSobrantes` | ja/nein | nein | `false` |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.environment_compare
Content-Type: application/json

{
  "input": {
    "paquete": null
  }
}
```

### `view.environment_export`

Konfiguration und Stammdaten dieser Umgebung als Paket nach Code (ohne IDs, Tokens oder personenbezogene Daten), um sie in eine andere Umgebung zu übertragen. Abschnitte: roles, duenos, clases, familias, tipos_ubicacion, almacenes, zonas, ubicaciones, articulos, grupos_almacenaje, grupos_asignaciones, compatibilidad, campos_personalizados, ajustes, reglas_propias, plantillas_ola, equipos, vistas_por_rol, disenos.

Nur Lesezugriff. Berechtigung: `environment.export`.

| Feld | Art | Pflichtfeld |
|---|---|---|
| `secciones` | Liste von Text | nein |

Minimales Beispiel (nur die Pflichtfelder):

```http
POST /api/queries/view.environment_export
Content-Type: application/json

{
  "input": {}
}
```
