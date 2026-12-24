# ADR 0006: Hospedaje propio con Docker Compose, sin depender de un proveedor

Fecha: 2026-12-19 · Estado: aceptada

## Contexto
Quien instala puede ser una tienda con una laptop vieja, una plaza comercial
con un servidor en sitio o un 3PL con una nube. El sistema guarda el inventario
de una empresa: perderlo o quedar atado a un proveedor es un riesgo de negocio.
Un WMS además tiene trabajo continuo (sellar auditoría, publicar eventos, leer
la carpeta EDI), así que no encaja en planes que duermen el proceso sin visitas.

## Decisión
- Forma de instalación de referencia: **Docker Compose** con dos servicios
  (`db` Postgres 16 y `app` con API + web + worker) y un perfil opcional
  `backup` con `pg_dump` diario. Es lo que el CI prueba desde cero
  (`scripts/probar-instalacion.sh`).
- La imagen corre como usuario sin privilegios y tiene `HEALTHCHECK` en
  `/api/health`.
- Funciona igual en un servidor propio, una máquina virtual de cualquier nube
  o un Postgres administrado (con `DATABASE_URL` y `MIGRATION_DATABASE_URL`).
- No se usan servicios propietarios de una nube (colas, almacenamiento de
  objetos, funciones). Postgres es la única dependencia.
- El README documenta opciones de capa gratuita y de bajo costo con sus
  límites reales y la fecha de consulta; la decisión de dónde hospedar es de
  quien opera.

## Consecuencias
- Mover el sistema de un hospedaje a otro es `pg_dump` y `pg_restore`.
- Quien instala es responsable de HTTPS (proxy), respaldos fuera del servidor
  y actualizaciones (ver docs/OPERACION.md).
- Los planes gratuitos que duermen el proceso o borran la base a los 30 días
  no sirven para producción; se dice explícitamente en el README.
