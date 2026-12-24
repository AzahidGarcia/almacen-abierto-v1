# Accesibilidad

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/accessibility.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 1 · Consultas: 1

## Comandos

### `me.set_accessibility`

Guarda tus preferencias de accesibilidad (contraste, letra, sonido, vibración, voz y aviso de sesión). Solo cambia cómo se ve y se oye tu pantalla.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.set_accessibility` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `prefs` | objeto | sí |  |
| `prefs.contrast` | uno de: `normal`, `alto`, `alto-oscuro` | no |  |
| `prefs.textScale` | número (≥ 1, ≤ 2) | no |  |
| `prefs.reduceMotion` | sí/no | no |  |
| `prefs.sound` | sí/no | no |  |
| `prefs.soundVolume` | número (≥ 0.1, ≤ 1) | no |  |
| `prefs.vibration` | sí/no | no |  |
| `prefs.voice` | sí/no | no |  |
| `prefs.voiceConfirm` | sí/no | no |  |
| `prefs.voiceRate` | número (≥ 0.5, ≤ 2) | no |  |
| `prefs.sessionWarningMinutes` | entero (≥ 1, ≤ 120) | no |  |
| `replace` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/me.set_accessibility
Content-Type: application/json

{
  "input": {
    "prefs": {}
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Solo para personas.

## Consultas (solo lectura)

### `view.my_accessibility`

Tus preferencias de accesibilidad y los tiempos de sesión de tu organización.

Solo lectura. Permiso: `me.view`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.my_accessibility
Content-Type: application/json

{
  "input": {}
}
```
