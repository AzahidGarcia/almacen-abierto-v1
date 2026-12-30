# Referencia de comandos y consultas

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

> **Generado desde el código** (registro de comandos, `apps/server/src/modules`) con `pnpm docs:generate`. No lo edites a mano: se reescribe solo y el CI falla si queda viejo.

Una página por módulo (el archivo que registra cada comando). Toda escritura es un comando en `POST /api/commands/{nombre}` y toda lectura una consulta en `POST /api/queries/{nombre}`.
Errores comunes a todos: `400` entrada inválida (el mensaje dice qué campo), `401` sin sesión, `403` sin permiso o fuera de tu alcance, `409` conflicto con el estado actual. Mandar `Idempotency-Key` evita duplicar un reintento y `dryRun: true` ensaya sin guardar.
Resumen en una tabla: [MAPA.md](../../MAPA.md). API completa: [openapi.json](../../openapi.json).

| Módulo | Archivo | Comandos | Consultas |
|---|---|---|---|
| [Accesibilidad](accessibility.md) | `modules/accessibility.ts` | 1 | 1 |
| [Administración: campos, roles y reportes](admin.md) | `modules/admin.ts` | 5 | 5 |
| [ai-registro](ai-registro.md) | `modules/ai-registro.ts` | 2 | 2 |
| [Análisis e indicadores](analytics.md) | `modules/analytics.ts` | 0 | 5 |
| [Cobro 3PL](billing.md) | `modules/billing.ts` | 2 | 1 |
| [command-designs](command-designs.md) | `modules/command-designs.ts` | 7 | 3 |
| [Contenedores: LPN, cajas y tarimas](containers.md) | `modules/containers.ts` | 11 | 4 |
| [Conteos](counts.md) | `modules/counts.ts` | 11 | 7 |
| [Equipos externos](devices.md) | `modules/devices.ts` | 13 | 6 |
| [environment](environment.md) | `modules/environment.ts` | 0 | 2 |
| [flows](flows.md) | `modules/flows.ts` | 5 | 5 |
| [idioma](idioma.md) | `modules/idioma.ts` | 2 | 0 |
| [Carga masiva (Excel y CSV)](imports.md) | `modules/imports.ts` | 5 | 5 |
| [Entradas: avisos y recepción](inbound.md) | `modules/inbound.ts` | 14 | 7 |
| [Acomodo](inbound-putaway.md) | `modules/inbound-putaway.ts` | 5 | 1 |
| [Calidad en entradas](inbound-quality.md) | `modules/inbound-quality.ts` | 2 | 1 |
| [Integraciones, EDI y webhooks](integrations.md) | `modules/integrations.ts` | 8 | 7 |
| [Inventario](inventory.md) | `modules/inventory.ts` | 6 | 3 |
| [Control de inventario: retenciones, ajustes y traspasos](inventory-control.md) | `modules/inventory-control.ts` | 9 | 4 |
| [Labor](labor.md) | `modules/labor.ts` | 6 | 4 |
| [Carga de camión](loads.md) | `modules/loads.ts` | 15 | 3 |
| [location-safety](location-safety.md) | `modules/location-safety.ts` | 3 | 2 |
| [Ubicaciones](locations.md) | `modules/locations.ts` | 9 | 6 |
| [observabilidad](observabilidad.md) | `modules/observabilidad.ts` | 1 | 2 |
| [Salidas: pedidos y olas](outbound.md) | `modules/outbound.ts` | 14 | 4 |
| [Empaque y embarque](packing.md) | `modules/packing.ts` | 9 | 3 |
| [Patio](patio.md) | `modules/patio.ts` | 20 | 6 |
| [Surtido](picking.md) | `modules/picking.ts` | 12 | 3 |
| [processes](processes.md) | `modules/processes.ts` | 4 | 2 |
| [Reglas de almacenaje](reglas.md) | `modules/reglas.ts` | 21 | 10 |
| [Reabasto](replenish.md) | `modules/replenish.ts` | 5 | 1 |
| [Reportes guardados](reports.md) | `modules/reports.ts` | 2 | 3 |
| [Devoluciones y RTV](returns.md) | `modules/returns.ts` | 14 | 5 |
| [Reglas propias](rules.md) | `modules/rules.ts` | 6 | 4 |
| [Seguridad: usuarios, roles, llaves y aprobaciones](security.md) | `modules/security.ts` | 14 | 8 |
| [Configuración base: almacenes, artículos y ajustes](setup.md) | `modules/setup.ts` | 19 | 9 |
| [Tareas de piso](tasks.md) | `modules/tasks.ts` | 5 | 2 |
| [Traspasos](transfers.md) | `modules/transfers.ts` | 6 | 2 |
| [Pantallas y pistola RF](ui.md) | `modules/ui.ts` | 0 | 3 |
| [Kits y servicios de valor agregado](vas.md) | `modules/vas.ts` | 12 | 4 |
| [Vistas personalizadas](view-prefs.md) | `modules/view-prefs.ts` | 2 | 1 |
| [Andenes y citas](yard.md) | `modules/yard.ts` | 3 | 2 |
