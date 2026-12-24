# ADR 0007: Cola de trabajos y outbox en Postgres, con el worker en el mismo proceso

Fecha: 2026-12-19 · Estado: aceptada

## Contexto
Hay trabajo que no debe hacerse dentro de la petición: entregar webhooks con
reintentos, validar y aplicar lotes de migración de decenas de miles de filas,
reprocesar mensajes de integraciones, sellar la auditoría, tomar fotos de
almacenaje para el cobro 3PL y leer la carpeta EDI. Y un evento ("pedido
embarcado") nunca debe salir para algo que no se guardó, ni perderse si se
guardó.

Opciones consideradas: Redis con una librería de colas, un broker (RabbitMQ,
Kafka), o tablas en el mismo Postgres.

## Decisión
- **Outbox**: `ctx.emit` inserta en `wms.outbox_event` dentro de la
  transacción del comando. El evento existe si y solo si el cambio existe.
- **Cola**: `wms.job` con estado, intentos, `run_at` y último error. Se toma con
  `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`; varios
  workers no chocan. Reintento con espera creciente (hasta 1 hora) y estado
  `failed` al agotar intentos.
- **Worker en el mismo proceso** (`worker.ts`) por simplicidad; se separa con
  `WORKER_ONLY=true` y se apaga en un proceso con `WORKER=false`.
- Tareas periódicas con `registerPeriodic` y suscriptores con `onEvents`.

## Consecuencias
- Una sola pieza de infraestructura que respaldar, monitorear y asegurar.
- Encolar desde un comando es un `INSERT` con `ctx.tx`: si el comando se
  deshace, el trabajo no existe.
- Las entregas son "al menos una vez": los consumidores deben usar
  `X-Almacen-Event-Id` para ignorar repetidos (documentado en integraciones).
- El rendimiento alcanza para los volúmenes medidos (ver `pnpm bench`); si
  algún día se necesitan miles de eventos por segundo, la outbox ya permite
  conectar un broker sin cambiar los comandos.
