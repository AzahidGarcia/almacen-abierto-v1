# ADR 0001: Monolito modular sobre Postgres

Fecha: 2026-12-19 · Estado: aceptada

## Contexto
Los WMS comerciales grandes usan microservicios para escalar a miles de clientes SaaS.
almacen-abierto apunta a PyMEs y 3PL pequeños y medianos que instalan su propia copia.

## Decisión
Un solo despliegue (API + worker + app web) con módulos separados por carpeta, y
Postgres como única pieza de infraestructura obligatoria: datos, cola de trabajos y outbox.

## Consecuencias
- Instalación en un contenedor y una base; funciona en tier gratuito o en un mini PC.
- Las transacciones son locales: un comando escribe cambio, movimiento, auditoría y evento juntos.
- Si algún día hace falta escalar, los módulos ya están separados y los eventos ya salen por outbox.
