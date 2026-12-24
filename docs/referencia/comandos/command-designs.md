# command-designs

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (`apps/server/src/modules/command-designs.ts`) con `pnpm docs:generate`.
> No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

[Índice de la referencia](README.md) · Comandos: 7 · Consultas: 3

## Comandos

### `command_text.publish`

Cambia la etiqueta, la descripción o la ayuda que ve la gente de un comando en la app (solo texto, sin HTML ni enlaces). El nombre del comando y lo que hace no cambian. Cada cambio es una versión nueva.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `command_text.publish` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `command` | texto (3 a 80 caracteres) | sí |
| `texto` | cualquiera | sí |
| `nota` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/command_text.publish
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "texto": null
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré el comando "…".

### `command_text.rollback`

Vuelve atrás los textos de un comando: a una versión anterior o, sin versión, a los textos de fábrica.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `command_text.publish` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `command` | texto (3 a 80 caracteres) | sí |
| `toVersion` | entero (≥ 1) | no |
| `motivo` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/command_text.rollback
Content-Type: application/json

{
  "input": {
    "command": "texto",
    "motivo": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … de los textos de ….

### `macro.publish`

Publica una versión de un comando compuesto (macro): desde ese momento se puede correr con macro.run. Si hay avisos, hay que aceptarlos. Puede pedir aprobación (flows.publish_requires_approval).

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `macro.publish` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (patrón `^[a-z][a-z0-9_]{2,40}$`) | sí |  |
| `version` | entero (≥ 1) o exactamente "ultima" | sí |  |
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `aceptoAvisos` | sí/no | no | `false` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/macro.publish
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "version": 1
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … de la macro ….
- `conflict` (409): La versión … ya está publicada.
- `invalid` (422): Revisa los avisos antes de publicar: …

### `macro.rollback`

Vuelve atrás un comando compuesto (macro): publica otra vez una versión anterior o, sin versión, la retira (deja de poderse correr). Puede pedir aprobación.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `macro.publish` | puede pedirla | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (patrón `^[a-z][a-z0-9_]{2,40}$`) | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `toVersion` | entero (≥ 1) | no |
| `motivo` | texto (5 a 300 caracteres) | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/macro.rollback
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "motivo": "texto"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré la versión … de la macro ….

### `macro.run`

Corre un comando compuesto (macro) publicado: llama sus pasos en orden dentro de una sola transacción (si uno falla, no queda nada a medias). Cada paso revisa los permisos de quien la corre. Con ensayo (dryRun) no guarda nada.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `macro.run` | no | no | no | core |

| Campo | Tipo | Obligatorio | Por defecto |
|---|---|---|---|
| `code` | texto (patrón `^[a-z][a-z0-9_]{2,40}$`) | sí |  |
| `warehouseCode` | texto (1 a 64 caracteres) | no |  |
| `params` | objeto | no | `{}` |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/macro.run
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

Errores que se ven en su código (puede haber otros, por ejemplo de reglas compartidas o de la base):

- `not_found` (404): No encontré una macro publicada con el código ….
- `invalid` (422): Falta el dato "…".
- `invalid` (422): "…" debe ser ….
- `invalid` (422): Paso … (…): …

### `macro.save_draft`

Guarda un comando compuesto (macro) como borrador, en una versión nueva. No se guarda si tiene errores.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `macro.edit` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (patrón `^[a-z][a-z0-9_]{2,40}$`) | sí |
| `definicion` | cualquiera | sí |
| `warehouseCode` | texto (1 a 64 caracteres) | no |
| `nota` | texto (hasta 500 caracteres) | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/macro.save_draft
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

### `macro.validate`

Revisa un comando compuesto (macro) sin guardarlo: que cada paso sea un comando existente que se puede encadenar, que reciba sus datos obligatorios y que los tipos coincidan. Dice qué permisos necesita quien la corra.

| Permiso | Aprobación de otra persona | Destructivo | Carga por archivo | Capas |
|---|---|---|---|---|
| `macro.edit` | no | no | no | core |

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (patrón `^[a-z][a-z0-9_]{2,40}$`) | sí |
| `definicion` | cualquiera | sí |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/commands/macro.validate
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1",
    "definicion": null
  }
}
```

## Consultas (solo lectura)

### `view.command_texts`

Etiquetas, descripciones y ayudas propias de los comandos (las que cambió la organización desde pantalla), con su versión.

Solo lectura. Permiso: `me.view`.

No lleva datos de entrada.

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.command_texts
Content-Type: application/json

{
  "input": {}
}
```

### `view.macro_versions`

Historial de versiones de un comando compuesto (macro).

Solo lectura. Permiso: `view.flows`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `code` | texto (3 a 41 caracteres) | sí |
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.macro_versions
Content-Type: application/json

{
  "input": {
    "code": "CODIGO-1"
  }
}
```

### `view.macros`

Comandos compuestos (macros): versión publicada, último borrador, definición, parámetros que piden y permisos que necesita quien los corre.

Solo lectura. Permiso: `view.flows`.

| Campo | Tipo | Obligatorio |
|---|---|---|
| `warehouseCode` | texto | no |

Ejemplo mínimo (solo los campos obligatorios):

```http
POST /api/queries/view.macros
Content-Type: application/json

{
  "input": {}
}
```
