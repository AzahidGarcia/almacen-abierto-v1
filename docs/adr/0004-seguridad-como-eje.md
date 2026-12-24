# ADR 0004: Seguridad como eje, no como fase

Fecha: 2026-12-19 · Estado: aceptada

## Decisión
- La base de datos impide borrar, aun con credenciales de la app.
- Acciones destructivas o masivas: aprobación de dos personas.
- Auditoría sellada en cadena, verificable.
- CI con auditoría de dependencias, escaneo de secretos y análisis estático; un hallazgo alto o crítico bloquea.

Detalle en [docs/seguridad.md](../seguridad.md).
