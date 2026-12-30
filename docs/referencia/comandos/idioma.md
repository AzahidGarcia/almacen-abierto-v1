# idioma

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/idioma.ts`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 2 · Consultas: 0

## Comandos

### `me.set_language`

Guarda tu idioma en tu cuenta: te sigue a cualquier equipo, web o pistola. null = usar el de la plataforma. No se puede si administración te lo fijó.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `me.set_language` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `idioma` | uno de: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` o vacío (null) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/me.set_language
Content-Type: application/json

{
  "input": {
    "idioma": "es-MX"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `forbidden` (403): Solo para personas.
- `forbidden` (403): Administración fijó tu idioma: pídele que lo cambie.

### `user.set_language`

Fija el idioma de una persona (null = que siga el de la plataforma). Con bloquear = true, ella ya no lo puede cambiar.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `user.set_language` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `username` | texto (al menos 1 caracteres) | sí |  |
| `idioma` | uno de: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT`, `de` o vacío (null) | sí |  |
| `bloquear` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/user.set_language
Content-Type: application/json

{
  "input": {
    "username": "operador1",
    "idioma": "es-MX"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el usuario "…".
