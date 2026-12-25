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
