# Idiomas

El español es el original. Cada traducción vive en su lugar:

| Original | Traducción |
|---|---|
| `README.md` | `README.<idioma>.md` |
| `docs/x/y.md` | `docs/<idioma>/x/y.md` |

Idiomas: `en`, `zh-CN`, `ja`, `pt-BR` y `de`. Los documentos que se traducen están en `documentos.json`.

- **Revisar:** `node scripts/idiomas/revisa-idiomas.mjs`. Compara cada traducción con el original: comandos, rutas, enlaces, tablas, diagramas y anclas deben coincidir. También avisa si el original cambió después de traducir.
- **Traducir o actualizar:** copia los enlaces tal como están en el original y corre `node scripts/idiomas/revisa-idiomas.mjs docs/ja/x.md --sellar`: pone la barra de idiomas y acomoda los enlaces.
- **Vocabulario:** `glosario/<idioma>.json`. Úsalo para que las palabras sean las mismas en todo el proyecto.

Se tradujeron con ayuda de IA y falta que las lea una persona nativa. Si algo suena raro, abre un issue con la corrección.

## Pantallas

Todo texto que ve una persona sale de un catálogo. La clave es el propio texto en español; si falta la traducción, sale el español.

| Escribe | Clave en el catálogo |
|---|---|
| `t('Guardar cambios')` | `"Guardar cambios"` |
| `t('Faltan {n} piezas', { n })` | `"Faltan {n} piezas"` (la traducción lleva las mismas `{variables}`) |
| `t('Abierto', undefined, 'estado del recibo')` | `"Abierto\|\|estado del recibo"` (mismo texto, otro sentido) |
| `tn(n, 'Hay {n} pedido', 'Hay {n} pedidos')` | `"Hay {n} pedido\|Hay {n} pedidos"` → `{ "one": "…", "other": "…" }`; chino y japonés solo `other` |
| `<Trans t="Abre <1>Ajustes</1>" partes={[<b />]} />` | `"Abre <1>Ajustes</1>"` (`<1>…</1>` envuelve; `<2/>` pone el elemento tal cual) |
| `m('Tarima')` o `marcas([...], 'contexto')` en una constante | Solo marca: se traduce al pintar con `t(valor)` |

Reglas: frases completas (nunca pedazos sumados ni `${}` en la clave); nada de `t()` al cargar un archivo; los datos que escribió la gente y los valores internos no se traducen, solo su etiqueta. Nombres de columnas, estados y valores de lista de las tablas: `apps/web/src/lib/palabras.ts`.

**Catálogos:** `apps/web/src/idiomas/`, `apps/terminal/src/idiomas/`, `apps/desktop/ui/idiomas/` y `apps/server/src/idiomas/`, un `<idioma>.json` cada uno. Las variantes `es-419`, `en-GB` y `pt-PT` solo llevan lo que cambia; `pt-PT` cae a `pt-BR` y luego al español.

```bash
node scripts/idiomas/extrae-textos.mjs                       # reescribe textos.<paquete>.json (clave → archivos)
node scripts/idiomas/extrae-textos.mjs --faltan ja --paquete web   # lo que falta traducir, listo para llenar
node scripts/idiomas/extrae-textos.mjs --unir ja traducido.json --paquete web   # lo agrega al catálogo, en orden
node scripts/idiomas/revisa-textos.mjs                       # faltantes, sobrantes, variables, marcas y plurales
node scripts/idiomas/sin-traducir.mjs                        # texto visible que no pasa por el traductor
```

**Para traducir:** saca lo que falta (`--faltan de --paquete web > de.json`), llena los valores sin tocar las claves, únelo con `--unir` y corre `revisa-textos.mjs`. Lo que quede en blanco cuenta como faltante. Lo que va después de `||` en la clave es contexto: no se traduce.

Todas aceptan `--paquete web,terminal,desktop,server`. Lo que a propósito no se traduce está en `excepciones.json` con su razón.

**Idioma por defecto:** gana el más específico. 1) El de la persona, guardado en su cuenta (`me.set_language`, o `user.set_language` si administración se lo fija y, si quiere, lo bloquea); 2) el ajuste `ui.language` de la organización (Ajustes → Idioma); 3) el de la instalación: `VITE_IDIOMA` al construir la web (`--build-arg VITE_IDIOMA=en` en Docker), `TERMINAL_IDIOMA` en la terminal e `IDIOMA_POR_DEFECTO` en el servidor; 4) `es-MX`. La cookie `idioma` solo cuenta antes de entrar, cuando aún no hay cuenta; al entrar, lo que se eligió ahí se guarda en la cuenta. No se usa el idioma del navegador. Para administración: [manual de administración, 5.7](../../docs/manuales/administracion/estandar.md#57-idioma-de-la-plataforma-y-de-cada-persona).

**Modo de prueba:** con `pnpm dev`, elige "Pseudo" en el selector (o `TERMINAL_IDIOMA=pseudo`). Alarga los textos 35 % y los pone entre corchetes: lo que se vea sin corchetes no pasa por el catálogo.

**Servidor:** lo que se guarda (base, auditoría, eventos, idempotencia) va siempre en español o por código; se traduce al responder (`apps/server/src/idiomas/`). El gateway y el SDK de equipos mandan al WMS sus motivos en español con `t()` de su `src/textos.ts`: esas frases viven en el catálogo del servidor, que las traduce al mostrarlas. Su registro y `--check` se quedan en español.

**Referencia por idioma:** `pnpm docs:generate` arma `docs/<idioma>/referencia/` con el catálogo del servidor de ese idioma. Si el catálogo está vacío no se genera (sería una carpeta en otro idioma con todo en español); a medias sí, y lo que falta sale en español, como en la app.

**Copias exactas:** `rf/engine.ts` y `lib/themePackage.ts` deben ser idénticos a los del servidor, así que no llaman al traductor; sus mensajes se traducen en `rf/textos-motor.ts` y `lib/textosTema.ts`.
