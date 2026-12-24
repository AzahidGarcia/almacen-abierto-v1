# ADR 0002: Registro central de comandos con capas

Fecha: 2026-12-19 · Estado: aceptada

## Contexto
En los WMS empresariales las acciones viven en un repositorio de comandos que se
invocan por nombre y se pueden sobrescribir por niveles. Es lo que permite
personalizar sin reescribir, pero también la fuente de muchos flujos rotos cuando
una personalización se salta validaciones.

## Decisión
- Toda escritura es un comando registrado (`modulo.accion`) con esquema, permiso y handler.
- UI, API, importación, conectores e IA llaman al mismo bus.
- Capas `core` → `plugin` → `local`: ganchos antes/después o reemplazo del handler.
- Las invariantes (esquema, permisos, alcance, saldos no negativos, auditoría) viven fuera
  del handler y ninguna capa las puede desactivar.
- Idempotencia por llave en `command_log`.

## Consecuencias
Un solo camino de escritura: trazabilidad completa y una sola superficie de seguridad.
