# Guía de migración

## Orden de carga

La pantalla Migración (o `view.import_plan`) muestra el orden y las columnas:
almacenes → dueños → proveedores/clientes/transportistas → clases de
artículo → zonas → ubicaciones → artículos → reglas de reabasto → inventario
inicial → ASN → pedidos. Cargar en otro orden falla con un mensaje claro
(por ejemplo "no existe la ubicación").

## Plantillas

Descarga la plantilla Excel o CSV de cada paso. Salen del mismo esquema que
valida los comandos, así que no pueden quedar desfasadas. Reglas:

- Las columnas con `*` en el formulario son obligatorias.
- Listas simples (por ejemplo varios códigos de barras) van separadas con `|`.
- Objetos van como `shipTo.city`, `shipTo.name`…
- Pedidos y ASN: una fila por línea (`lines.sku`, `lines.qty`); las filas con
  el mismo encabezado se juntan en un solo pedido.
- Fechas `AAAA-MM-DD` (las fechas de Excel se convierten solas).
- Máximo 20 000 filas por archivo.

## Validar, aplicar y revertir

1. Sube el archivo: se lee y se muestra una vista previa. Columnas
   desconocidas se rechazan (así un error de encabezado no se pierde).
2. **Crear lote y validar**: cada fila corre en ensayo; nada se guarda. Verás
   qué filas fallan y por qué, con su número.
3. **Aplicar**: corre cada fila como su comando normal, con su llave de
   idempotencia (reintentar no duplica). El inventario inicial lo aprueba otra
   persona.
4. **Revertir** (con aprobación): el inventario regresa con movimientos
   inversos, artículos y ubicaciones se archivan y pedidos y ASN se cancelan.
   Nada se borra y todo queda en la auditoría.

Por API: `POST /api/import/parse` `{ command, fileName, contentBase64 }` →
`import.create` → `import.apply` → `import.revert`.
