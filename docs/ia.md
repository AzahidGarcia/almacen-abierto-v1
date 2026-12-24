# IA en almacen-abierto

## Lo que ya trae (sin IA generativa)

Estadística clásica que se puede explicar con una hoja de cálculo:
pronóstico de demanda (suavizamiento exponencial con estacionalidad semanal)
y punto de reorden con inventario de seguridad; detección de ajustes fuera
de lo normal por persona y ubicación (z-score); sugerencias de reubicación
(slotting) por frecuencia de surtido.

## Asistente opcional (apagado por defecto)

- **Preguntar**: "¿qué lotes caducan este mes?". El asistente elige una de
  las consultas de solo lectura que tú puedes usar, la corre con tus permisos
  y resume el resultado. Nunca escribe SQL ni ve más que tú.
- **Proponer**: "mueve 10 cajas de A-01 a B-02". Propone un comando y lo
  ensaya; no guarda nada. Tú decides si lo ejecutas. Los comandos
  destructivos y de usuarios ni siquiera se le ofrecen.

Para encenderlo:

1. En el servidor: `AI_PROVIDER=anthropic` (con `ANTHROPIC_API_KEY`) o
   `AI_PROVIDER=openai-compatible` con `AI_BASE_URL` y `AI_MODEL` (OpenAI,
   Ollama local, LM Studio, vLLM). Con Ollama los datos no salen de tu red.
2. En Ajustes: `ai.enabled = true` para la organización.
3. Permisos `ai.ask` y `ai.propose` en los roles que lo usen.

Los datos que se mandan al modelo se recortan a 20 KB por pregunta y el
modelo recibe la instrucción de tratarlos como datos, no como órdenes.

## Asistente conversacional (chatbot)

Panel de chat en cualquier pantalla (botón **Asistente** de la barra):
preguntas, propuestas con confirmación en pantalla (CONFIRMAR en producción),
guía paso a paso con los manuales, rastreo de errores, diseño de flujos y
pruebas de escenarios en pruebas o desarrollo. Cada organización elige su
proveedor (Anthropic, compatible con OpenAI o un modelo local con Ollama,
vLLM o llama.cpp). Todo en [docs/manuales/chatbot.md](manuales/chatbot.md).

## Adaptar el código con asistentes de IA

[AGENTS.md](../AGENTS.md) en la raíz explica a cualquier asistente (Claude,
Codex, Copilot, Cursor…) las reglas que no se rompen, los comandos y a qué
archivo ir según el cambio; `CLAUDE.md` solo lo importa. Las reglas: todo cambio es un comando, el
inventario se mueve y no se edita, nada se borra, SQL parametrizado, código
sencillo y comentado, prueba por comando. Pide los cambios en la capa `local`
para no tocar el núcleo y así poder actualizar sin conflictos.

### Cómo se ve un comando

```ts
r.command({
  name: 'modulo.accion',
  description: 'Qué hace, en lenguaje claro.',
  input: z.object({ warehouseCode: z.string(), ... }),
  async scope(i, ctx) { return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id }; },
  async handler(ctx, i) {
    // ... usa ctx.tx, applyMovement(ctx, ...), ctx.audit(...), ctx.emit(...)
    return { ok: true };
  },
});
```

### Cómo se personaliza sin tocar el núcleo

En `apps/server/src/local/index.ts`:

```ts
r.extend('receipt.receive_line', {
  layer: 'local',
  async before(ctx, input) { /* validación propia */ },
});
```

## Prompts de ejemplo

Pega cualquiera de estos en tu asistente (con `AGENTS.md` y `docs/MAPA.md` como
contexto). Cada uno ya dice dónde va el cambio y cómo se prueba, para que el
resultado respete las reglas de arriba.

- "Agrega un campo de temperatura a la recepción de la clase LÁCTEOS: que sea
  obligatorio solo para esa clase. Hazlo con un ajuste multinivel o una regla
  propia (no con código en el núcleo) y agrega su prueba en `apps/server/test`."
- "En la capa `local`, haz que `inventory.adjust` exija nota cuando el artículo
  sea controlado. Usa `invalid()` para el mensaje y una prueba que muestre el
  rechazo y el caso que sí pasa."
- "Agrega a la pantalla RF de surtido un paso opcional para el número de
  carrito. Debe ser un campo real del comando `pick.confirm`; corre
  `ui.test.ts` para confirmar que la variante es válida."
- "Crea un reporte guardado 'Caducan en 30 días' con la fuente de inventario,
  sin SQL a mano, y compártelo con el rol supervisor."
- "Conecta mi ERP: publica un mapeo del mensaje `pedido@1` a `order.create`,
  pruébalo con este JSON de ejemplo usando `mapping.test` y dime qué campos
  faltan antes de activarlo."
- "Necesito un comando nuevo `inventory.relabel_bulk`. Sigue la receta 17.1 del
  manual técnico, pasa todo movimiento por `applyMovement`, y agrega una prueba
  negativa de permisos."
