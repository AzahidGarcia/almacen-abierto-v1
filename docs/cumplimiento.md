# Cumplimiento del plan "WMS libre: research y plan de trabajo"

Matriz de trazabilidad entre el plan (Claude Doc del 19 de diciembre de 2026)
y lo que hay en el repositorio. Cada fila dice qué pidió el plan, en qué estado
está, dónde está la evidencia y una nota honesta.

**Base revisada:** rama `ola7-union` (olas 1 a 7 unidas, 23 de diciembre de
2026). La matriz nació en la tercera ola sobre `fase-9`; cada ola después
agregó sus filas y la tabla resumen de la sección 1 se recuenta de las tablas
(una fila por bloque, contando cada fila por su estado).

**Cómo se verificó.** Cada evidencia se comprobó leyendo el código o corriendo
la prueba en esta máquina, no copiando otros documentos:

- `pnpm -r typecheck`, `pnpm lint`, `pnpm --filter @almacen/web build`: pasan.
- Pruebas del servidor con Postgres real (`TEST_DATABASE_NAME=<propia> npx vitest run`):
  en la tercera ola 28 archivos y 422 pruebas; al unir la ola 7 (`ola7-union`), 42 archivos y 610 pruebas en verde.
  Web 32, gateway 103 y SDK 7 pruebas en verde.
- `pnpm bench` a tamaño completo en esta máquina: resultados en la sección 9.
- Las pruebas de Playwright (`apps/e2e`) **no se pueden correr aquí** (no hay
  navegadores instalados): las corre el CI en Chromium, Firefox y WebKit con
  celular, tableta y escritorio. Donde la evidencia es una de esas pruebas, la
  fila lo dice ("CI").

**Estados.**

| Estado | Significa |
|---|---|
| cumple | Está hecho y hay una prueba automática, un trabajo del CI o código revisado que lo demuestra. |
| parcial | Existe, pero le falta una parte de lo que pidió el plan (se dice cuál). |
| falta | No existe. |
| simulado | Se probó con un sustituto (navegador emulado, impresora simulada, IA de reglas fijas, script en lugar de persona). Funciona contra el sustituto; falta validarlo con el equipo o las personas reales (sección 7). |

Las pruebas se citan como `archivo` › "nombre de la prueba"; todas viven en
`apps/server/test/` salvo que se diga otra cosa.

---

## 1. Resumen

| Bloque del plan | Filas | cumple | parcial | falta | simulado |
|---|---|---|---|---|---|
| Fases 0 a 8: entregables (sección 2) | 67 | 58 | 7 | 0 | 2 |
| Fases 0 a 8: criterios de terminado (sección 2) | 13 | 9 | 2 | 0 | 2 |
| Diferenciadores contra los WMS comerciales (sección 3) | 9 | 6 | 2 | 0 | 1 |
| Seguridad: amenazas, controles y borrados (sección 4) | 32 | 31 | 1 | 0 | 0 |
| Arquitectura, datos, integraciones, migración y stack (5.1 a 5.5) | 40 | 34 | 3 | 2 | 1 |
| Matices heredados, riesgos y decisiones (5.6 y 5.7) | 27 | 19 | 6 | 0 | 2 |
| Configuración, personalización, correcciones e IA, chatbot incluido (6.1 a 6.4) | 37 | 30 | 6 | 0 | 1 |
| *Subtotal del plan original* | *225* | *187* | *27* | *2* | *9* |
| Pedidos después del plan dentro de las fases: velocidad por comando RF (ola 4), mover en SQL (ola 6) y paquete de tema (ola 6) | 3 | 2 | 1 | 0 | 0 |
| Accesibilidad WCAG 2.2 AA (5.8, ola 4) | 15 | 12 | 2 | 1 | 0 |
| Equipos externos: servidor, gateway y SDK, pantallas (5.9 a 5.11, ola 5) | 46 | 33 | 1 | 0 | 12 |
| Documentación que se actualiza sola (5.12, ola 6) | 7 | 7 | 0 | 0 | 0 |
| Ambientes: producción, pruebas, desarrollo y archivo (6.5, ola 6) | 6 | 5 | 1 | 0 | 0 |
| Infraestructura con presupuesto y buenas prácticas de cambio (5.13, ola 7) | 8 | 7 | 1 | 0 | 0 |
| Observabilidad: registros, trazas, errores y métricas (5.14, ola 7) | 13 | 12 | 1 | 0 | 0 |
| Diseñador de flujos y comandos desde pantalla (6.6, ola 7) | 10 | 9 | 1 | 0 | 0 |
| Diseñador de procesos del sistema (6.7, ola 8) | 9 | 7 | 2 | 0 | 0 |
| Normas de seguridad por ubicación: racks altos, peso y medidas (6.8, ola 8) | 9 | 8 | 1 | 0 | 0 |
| Modo terminal: pistolas VT100/VT220 por SSH o telnet (5.15, ola 8) | 9 | 8 | 0 | 0 | 1 |
| Seguridad del asistente de IA: lista permitida, token y bloqueos (6.9, ola 8) | 9 | 9 | 0 | 0 | 0 |
| **Total** | **369** | **306** | **38** | **3** | **22** |

Los tres "falta" son los conectores listos para Shopify, WooCommerce y Odoo
(el plan los dejaba para después de la v1), la migración de base a base y las
pruebas con lectores de pantalla en un dispositivo real (5.8). Los 12
"simulado" de equipos externos son los equipos que se probaron con
simuladores y falta conectar de verdad: impresora Zebra, escáneres y básculas
serie y TCP, RFID, MQTT, robots VDA 5050, PLC por OPC UA y Modbus TCP, luces,
voz, y los escáneres y la báscula directos al navegador.

Lo que más pesa de lo que no está completo:

1. **Validación con personas y equipo real** (criterios de las fases 2, 5 y 8):
   la prueba con alguien sin capacitación, la terminal RF física, el iPhone
   real, la impresora Zebra real y una instalación hecha por una persona ajena.
   Todo está simulado (sección 7).
2. **Capturas en los manuales**: se generan en CI y se publican en la rama
   `capturas`; los manuales y el README las enlazan con dirección absoluta
   (ola 7). Falta revisar a ojo que cada captura muestre lo que dice su texto.
3. **Traducciones sin lectura nativa**: las pantallas, los mensajes del
   servidor y la documentación ya están en inglés, chino simplificado,
   japonés, portugués de Brasil y alemán (catálogos completos en
   `apps/web/src/idiomas/` y `apps/server/src/idiomas/`, documentos en
   `docs/<idioma>/`), pero ningún hablante nativo los ha leído todavía.
4. **Migración de base a base** (tablas staging o conexión directa) no existe;
   solo por archivo.
5. **Docker en macOS y Windows** no se ha probado; el CI solo instala en Linux.

Dos hallazgos de esta revisión que ya se corrigieron aquí: el banco de
rendimiento fallaba dos criterios desde la integración de reglas de
almacenaje (sección 9), y el ejemplo de personalización del manual técnico
hacía que la persona viera "error inesperado" en lugar del mensaje propio.

---

## 2. Fases, entregables y criterios de terminado

### Fase 0. Decisiones y esqueleto

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Repo privado en GitHub | cumple | Memoria del canal; `README.md` ("repositorio privado") | No lo verifiqué contra GitHub (esta rama no toca GitHub). |
| Monorepo `apps/server`, `apps/web`, `packages/core` | parcial | `pnpm-workspace.yaml`, `apps/server`, `apps/web`, `apps/e2e` | No hay `packages/core`: el núcleo vive en `apps/server/src/core` y la web recibe los esquemas como JSON Schema por `/api/meta`. Funciona igual; el plan lo pedía como paquete compartido. |
| Docker Compose | cumple | `docker-compose.yml` (db, app, perfil `backup`), `Dockerfile` | El worker corre dentro del contenedor `app` (`src/index.ts` llama `startWorker`); se separa con `WORKER_ONLY=true`. |
| CI con rama protegida | parcial | `.github/workflows/ci.yml`: trabajos test, e2e, security, rendimiento, respaldo, respaldo-externo, pitr, sbom, instalacion, docker | El CI existe y bloquea con rojo. La protección de la rama es un ajuste de GitHub que no puedo ver desde aquí. |
| ADR de licencia | cumple | `docs/adr/0003-licencia-apache.md` | |
| ADR de framework | parcial | `docs/adr/0001-monolito-modular-postgres.md`, `0002-registro-de-comandos.md` | No hay ADR que fije Hono + postgres.js + zod. El plan proponía Drizzle "a cerrar en fase 0"; se usó SQL con postgres.js y no quedó escrito por qué. |
| ADR de hosting gratuito | parcial | `docs/manual-administracion.md` (párrafo "plan gratuito", Neon) | No hay ADR. Los costos esperados están en el README ("Dónde hospedarlo y cuánto cuesta") y en `docs/infraestructura.md`; ver matices heredados. |
| `CLAUDE.md` del proyecto | cumple | `CLAUDE.md` (importa `AGENTS.md`), prompts en `docs/ia.md` | Los prompts de ejemplo se agregaron por la sección "Matices heredados"; desde la ola 8 viven en `docs/ia.md` y las reglas en `AGENTS.md`. |
| **Terminado:** `docker compose up` levanta todo en Linux, macOS y Windows, y el CI corre verde | parcial | Trabajo `instalacion` (`scripts/probar-instalacion.sh`) y `docker` del CI | Linux sí, en CI. macOS y Windows no se han probado (sección 7). Local: tipos, lint, 422 pruebas y build en verde. |

### Fase 1. Núcleo

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Bus y registro de comandos con capas | cumple | `src/core/registry.ts`, `src/core/bus.ts`; `cumplimiento.test.ts` › "una capa local agrega validaciones y resultados, pero su reemplazo no se salta esquema, permisos ni saldos" | La prueba de capas la agregó esta rama; antes no había una prueba directa. |
| Idempotencia | cumple | `core.test.ts` › "idempotencia: repetir con la misma llave no duplica"; `administracion.test.ts` › "el mismo comando reenviado con su llave (la red se cayó a la mitad) se aplica una sola vez" | |
| Outbox | cumple | `wms.outbox_event`, `src/worker.ts` (`publishOutbox`); `cumplimiento.test.ts` › "si el destino falla se reintenta…" | |
| Auditoría encadenada | cumple | `src/core/audit.ts`; `core.test.ts` › "sella la cadena y detecta alteraciones" | |
| Usuarios, roles, alcance por almacén | cumple | `core.test.ts` › "un operador con alcance en WH1 no puede mover en otro almacén", "nadie da más permisos de los que tiene" | Alcance por dueño: `escalas.test.ts` (plaza). |
| MFA | cumple | `http.test.ts` › "el segundo factor funciona y es obligatorio cuando se activa", "si el rol exige MFA y no lo tiene, solo puede activarlo" | |
| Organización, almacenes, ubicaciones, artículos | cumple | `src/modules/setup.ts`, `locations.ts`; `ubicaciones.test.ts` | |
| Libro de movimientos y saldos | cumple | `src/core/inventory.ts` (`applyMovement`); `core.test.ts` › "el libro de movimientos es inmutable", "los saldos siempre cuadran con el libro de movimientos" | `ledgerMatchesBalances` se revisa al final de casi todos los archivos de prueba. |
| Bloqueo de DELETE | cumple | `core.test.ts` › "el rol de la app no tiene permiso de borrar", "ni el dueño del esquema puede borrar: los triggers lo impiden"; `http.test.ts` › "el diagnóstico confirma que la app no puede borrar" | |
| Resolvedor de configuración multinivel | cumple | `src/core/config.ts`; `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| Puntos de extensión | cumple | `r.extend` (capas `plugin`/`local`), motor de reglas propias; `reglas-propias.test.ts` › "ejemplo: máximo 2 artículos distintos por ubicación de surtido" | |
| **Terminado:** un comando repetido no duplica efecto | cumple | Ver idempotencia | |
| **Terminado:** un admin no puede borrar un almacén | cumple | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona" (y la misma persona no se aprueba; aprobar exige MFA) | |
| **Terminado:** 10,000 movimientos concurrentes dejan saldos cuadrados | cumple | `src/cli/bench.ts` prueba 1; trabajo `rendimiento` del CI; sección 9 (17 s, 589 por segundo, saldos cuadrados) | |
| Velocidad de cada comando de la pistola RF con presupuesto (p50/p95 en vacío y con 50 a la vez) | parcial | `src/cli/bench-rf.ts` (parte 6 de `pnpm bench`, `pnpm bench -- --rf`), presupuestos en `src/cli/presupuestos-rf.json`; tabla en el manual técnico estándar, sección 15.1 | 14 comandos medidos. En vacío todos cumplen (máximo 21 ms). Con 50 a la vez, en 4 CPU compartidos entre Node y Postgres, surtir da p50 124 ms contra 100 de presupuesto; el proceso de Node llega a un núcleo completo. Falta medir con más CPU (base en otro equipo o dos instancias). En el CI estas filas solo informan. |
| Mover en una sola ida a la base (función SQL) con respaldo en el camino normal (ola 6) | cumple | `wms.mover_rapido` (migración 200) llamada desde el handler de `inventory.move` (`core/mover-rapido.ts`); `mover-paridad.test.ts` (la base queda idéntica con y sin camino rápido), `mover-guardia.test.ts` (una validación nueva de mover sin declarar rompe la prueba) | Se apaga por almacén con `inventory.move_fast_path`. Medido: sección 9 y manual técnico 15.2. |

### Fase 2. Entradas

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| ASN y orden de compra sin ASN | cumple | `entradas.test.ts` › "orden de compra sin ASN, recibida por caja…", "un ASN se recibe en varias entregas parciales" | |
| Recepción ciega y contra ASN | cumple | `entradas.test.ts` › "recepción ciega y tarima completa (LPN) de un escaneo"; `inbound.test.ts` › "recibe, sugiere acomodo y cierra con diferencias" | |
| LPN | cumple | `contenedores.test.ts` (LPN anidado, cajas, tarimas, SSCC) | |
| QC simple | cumple | `entradas.test.ts` › "retención por política de la clase, muestra por porcentaje, dictamen parcial…" | Más que simple: muestreo por proveedor, cuarentena, dictamen parcial. AQL estadístico no (pendiente en `docs/procesos/entradas.md`). |
| Reglas de acomodo editables con vista previa | cumple | `entradas.test.ts` › "vista previa y liberación manual por el supervisor"; `reglas-propias.test.ts` › "lo pesado se sugiere abajo…", "simulación antes de activar" | |
| Tareas de acomodo | cumple | `inbound.test.ts` › "acomoda desde la tarea y pide motivo si cambia de ubicación"; `entradas.test.ts` › "el operador deja la tarea a medias y otra persona la termina" | |
| **Terminado:** alguien sin capacitación recibe y guarda una tarima en menos de 2 minutos desde el celular | simulado | Flujos RF "Recibir tarima" y "Acomodar tarima" (`src/modules/ui.ts`): andén + LPN, luego LPN + ubicación (4 escaneos obligatorios); `apps/e2e/tests/app.spec.ts` › "el operador mueve inventario con la pantalla RF" (CI) | No se ha hecho con una persona ni se cronometró. Ver sección 7. |

### Fase 3. Inventario

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Movimientos manuales | cumple | `inventory.move`; `core.test.ts` › "no permite sacar más de lo que hay" | |
| Ajustes con motivo y aprobación sobre umbral | cumple | `inventario.test.ts` › "el motivo del catálogo define categoría y dirección", "el valor del ajuste pide aprobación y arriba del nivel 2 solo aprueba gerencia" | |
| Correcciones de error humano sin contar como faltante | cumple | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante"; `inventario.test.ts` › "un ajuste mal hecho se revierte y no cuenta como merma neta" | |
| Lotes, series, caducidad con FEFO | cumple | `outbound.test.ts` › "asigna FEFO, surte por ola, empaca y embarca"; `reglas.test.ts` › "FEFO, FMFO y por código de lote…" | |
| Estados (disponible, cuarentena, dañado) | cumple | `inventario.test.ts` › "cambio de estado con motivo; liberar lo hace otra persona" | |
| Multi-dueño | cumple | `inventario.test.ts` › "cambio de dueño (3PL) con aprobación…"; `escalas.test.ts` (plaza) | |
| Conteos cíclicos por ABC y por ubicación | cumple | `inventario.test.ts` › "el programa genera los conteos del día una sola vez y respeta A ≤ B ≤ C"; `counts.test.ts` › "conteo ciego con reconteo…" | |
| **Terminado:** un conteo con diferencias genera ajustes trazables hasta el conteo y el usuario | cumple | `cumplimiento.test.ts` › "el ajuste apunta al plan de conteo, al resultado, a quien contó y a quien aplicó" | Prueba agregada en esta rama; el código ya lo hacía. |

### Fase 4. Salidas

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Pedidos | cumple | `outbound.test.ts`, `surtido.test.ts` | |
| Asignación FIFO / FEFO | cumple | `reglas.test.ts` › "FEFO, FMFO y por código de lote; el cliente puede tener su propia rotación" | También LIFO y vida útil mínima por cliente. |
| Asignación por "ubicación más cercana" | parcial | `pick_sequence` en ubicaciones y serpentina al generarlas (`ubicaciones.test.ts` › "vista previa con máscara, serpentina…") | Es orden de recorrido, no distancia: no hay coordenadas X/Y. |
| Surtido discreto, por lote, por ola y por zona | cumple | `surtido.test.ts` › "cluster…", "zona en relevo…", "sin ola…", "plantilla por cliente…" | |
| Empaque con validación por escaneo | cumple | `surtido.test.ts` › "sugerencia de caja, empaque pieza por pieza, tarima con cajas…" | |
| Embarque | cumple | `outbound.test.ts`; `loads.test.ts` (carga, sello, salida) | |
| Etiquetas PDF y ZPL | cumple | ZPL: `labels.test.ts` › "acepta la etiqueta que genera el sistema y la dibuja"; PDF: vista SVG que se imprime o guarda como PDF desde el navegador (consulta `view.label`; documentos de carga en HTML, `load-documents.ts`) | El plan decía "PDF desde el navegador": así está. |
| Devoluciones simples | cumple | `outbound.test.ts` › "una devolución dañada no regresa a disponible"; `returns.test.ts` (RMA completo) | |
| **Terminado:** una ola de 2,000 líneas se calcula en segundo plano en segundos y se surte desde el móvil sin errores de saldo | parcial | `bench.ts` prueba 3 (planear y liberar menos de 30 s); `escalas.test.ts` › "recibe ASN, libera una ola y los operadores surten a la vez sin descuadrar" | Se calcula en segundos pero dentro del comando, no en la cola de trabajos. El surtido simultáneo se prueba en el servidor; en un celular real no se midió. |

### Fase 5. Móvil de piso

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Modo escáner (pistola y cámara) | cumple | `apps/web/src/lib/scanner.ts`; `apps/e2e/tests/escaner.spec.ts` › "la pistola se acepta y el tecleo a mano se rechaza…", "la cámara lee un código de barras" (CI) | La pistola se simula con tecleo rápido y la cámara con un video falso en Chromium. |
| Cola sin señal | cumple | `apps/web/src/lib/offline.ts` (IndexedDB con llave de idempotencia); `apps/e2e/tests/sin-red.spec.ts` (CI); `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| Sonidos y vibración | parcial | `scanner.ts` (`navigator.vibrate`, `AudioContext`); se pueden apagar y ajustar el volumen en Mi perfil → Accesibilidad (`lib/a11y.ts`, ola 4) | No hay prueba automática de que suene o vibre (un navegador sin pantalla no lo hace); sí de que la preferencia existe (`accesibilidad.spec.ts`). |
| Alto contraste | cumple | `apps/web/src/lib/theme.ts` (alto contraste claro y oscuro, ola 4), tema "Noche" en `themes.ts`; `accesibilidad.spec.ts` › "alto contraste alto" y "alto-oscuro" con axe (CI) | |
| Pruebas en una terminal RF Android y un iPhone | simulado | Proyectos `mobile-chromium` (Pixel 7) y `mobile-webkit` (iPhone 14) en `apps/e2e/playwright.config.ts` | Emulados. No hay prueba en dispositivo físico. |
| **Terminado:** se corta la red a mitad de un surtido, se termina sin red y al reconectar no hay duplicados ni pérdidas | cumple | `sin-red.spec.ts` › "se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar" (CI) | No se corrió en esta máquina (sin navegadores). |

### Fase 6. Integraciones y migración

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| API REST con OpenAPI | cumple | `/api/openapi.json`, `docs/openapi.json`; `http.test.ts` › "publica la API en OpenAPI…" | |
| Bandeja con estados y reproceso | cumple | `integrations.test.ts` › "distingue revisión (mapeo), rechazo (negocio)…"; `cumplimiento.test.ts` › "un 943 se lee como ASN; si falta el proveedor se rechaza con motivo y se reprocesa…" | |
| Webhooks firmados | cumple | `cumplimiento.test.ts` › "si el destino falla se reintenta; la entrega lleva firma verificable y queda registrada"; `integrations.test.ts` › "los webhooks no apuntan a la red interna" | Prueba de firma y reintento agregada en esta rama. |
| EDI X12 940, 943, 944, 945, 856, 846 | cumple | `integrations.test.ts` › "lee un 940…", "genera un 945…"; `cumplimiento.test.ts` › "944, 856 y 846 se generan con su sobre y se vuelven a leer" y la del 943 | Entran 940 y 943; salen 944, 945, 856 y 846. Antes solo 940 y 945 tenían prueba. |
| EDI por archivo y SFTP | parcial | `pollEdiFolder` en `src/modules/integrations.ts`; `integrations.test.ts` › "procesa archivos y los mueve sin borrarlos" | El servidor lee una carpeta; el SFTP se monta con el sistema operativo (rclone, sshfs) para no guardar llaves SSH. No hay cliente SFTP propio. |
| Editor de mapeos versionado | cumple | `mapping.publish` (versiones), `mapping.test` (mensaje de ejemplo), `view.mapping_diff`; pantalla `/integraciones` | |
| Plantillas, asistente de carga, ensayo, lotes reversibles, conciliación | cumple | `integrations.test.ts` › "las plantillas salen del esquema…", "el orden de carga no deja saltarse pasos", "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" (incluye `view.import_reconciliation`) | |
| **Terminado:** el mismo mensaje dos veces produce un solo efecto | cumple | `integrations.test.ts` › "con mapeo crea el pedido una sola vez aunque llegue repetido" | |
| **Terminado:** cada movimiento enlaza a su mensaje origen | cumple | `cumplimiento.test.ts` › "un mensaje de la bandeja que mueve inventario deja su id en el movimiento" | Los movimientos que hace el comando del mensaje guardan `source_message_id`. Los que vienen después (por ejemplo el surtido de un pedido creado por mensaje) se ligan por el pedido, que sí guarda su mensaje. |
| **Terminado:** 100,000 filas de saldos pasan por ensayo con reporte de errores | cumple | `bench.ts` prueba 5 (y prueba 4: 50,000 artículos con 3% de errores); sección 9 | En la base de esta rama tardaba 634 s (pasaba del límite de 10 minutos); con el arreglo de esta rama, 362 s. |

### Fase 7. Extras de operación

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| KPIs: exactitud, líneas por hora, pedidos a tiempo | cumple | `view.kpis`, `view.productivity` (`src/modules/analytics.ts`); `operations.test.ts`; `inventario.test.ts` › "reporte de exactitud (IRA) por zona y por persona" | |
| Sugerencias de slotting por rotación | cumple | `operations.test.ts` › "slotting acerca lo que más se surte" | |
| Productividad por operador | cumple | `labor.test.ts` (estándares, tiempo indirecto, rendimiento por turno) | Va más allá del plan, que lo dejaba "sin estándares". |
| Citas de andén | cumple | `operations.test.ts` › "no deja dos camiones en el mismo andén a la misma hora"; `patio.test.ts` | |
| Cross-dock simple | cumple | `operations.test.ts` › "lo recibido con pedido esperando va directo a preparación…" | |
| Cobro 3PL básico | cumple | `billing.ts`; `escalas.test.ts` › "el cobro sale separado por inquilino…" | |
| Plugin de IA y ML apagado por defecto | cumple | `ai.test.ts` › "está apagado hasta que la organización lo prende" | |
| **Terminado:** un supervisor arma un reporte nuevo sin tocar código y lo exporta a XLSX | cumple | `cumplimiento.test.ts` › "lo arma, lo guarda y lo descarga en Excel con su propia sesión" | Antes la prueba de exportación usaba al administrador; esta rama la agregó con el rol supervisor. |

### Fase 8. Pulido y publicación

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Temas editables | cumple | `ui.ts` (`ui.theme`: colores, letra, densidad, logo), `themes.ts`; `ui.test.ts` › "el tema rechaza colores inválidos"; `pantallas.spec.ts` › "la apariencia cambia al instante…" (CI) | |
| Paquete de tema externo (JSON + CSS acotado) sin recompilar, validado | cumple | `ui.ts` (`ui.theme_package`), `core/theme-package.ts` (copia en `web/src/lib/themePackage.ts`), `pnpm tema:validar`, Personalizar → Paquete de tema; `temas.test.ts` (8 pruebas: contraste, foco, tamaños, avisos, CSS de fuera, copia idéntica); `themes.test.ts` (web) | Manual: `docs/manuales/temas.md`. El CSS se revisa con reglas sencillas, no con un analizador completo: lo que no puede medir lo avisa. |
| Datos demo de cinco nichos | cumple | `src/demo/seed.ts`; `demo.test.ts` › "monta cinco almacenes con inventario inicial por lote de migración"; escenarios `pnpm seed:nicho` (farmacia, frío, moda, refacciones) en `nichos.test.ts` | |
| Simulador que reemplaza al piloto | simulado | `src/demo/simulate.ts`; `demo.test.ts` › "simula operación con errores humanos sin fallas internas" | Es el piloto simulado que se decidió; no sustituye a un almacén real. |
| Manuales por rol y técnico con capturas automáticas | cumple | `docs/manuales/` (usuario, administración y técnico, estándar y por nicho; equipos; accesibilidad); `.github/workflows/capturas.yml`; `pnpm docs:enlaces` (paso del trabajo test del CI) | Ola 6: las 190 capturas enlazadas apuntan a la rama `capturas` en GitHub y se verificaron contra sus 508 imágenes; `pnpm capturas:bajar` las copia a `docs/img/` (en `.gitignore`). El asistente de equipos aún tiene capturas marcadas como pendientes (no están en el flujo de capturas). Ola 8: una captura por función del chatbot (9, en tres tamaños) y del diseñador (16, pistola y procesos, en escritorio y tableta) en `apps/e2e/capturas/asistente-disenador.capturas.ts`, enlazadas en `docs/manuales/chatbot.md`, `docs/manuales/disenador.md` y el README. |
| Guía de integración y migración | cumple | `docs/integraciones.md`, `docs/migracion.md` | |
| Sección de IA | cumple | `docs/ia.md` | |
| README con diagramas | cumple | README (diagramas Mermaid, galería de capturas, aviso de uso libre "tal cual" y tabla de pruebas realizadas con el distintivo del CI); `docs/diagramas.md` | |
| Prueba de restauración de respaldo documentada | cumple | Trabajo `respaldo` del CI; `scripts/restaurar-respaldo.sh`; `docs/manual-administracion.md` › Respaldos | |
| **Terminado:** alguien ajeno instala desde cero siguiendo solo el README en menos de 30 minutos | simulado | Trabajo `instalacion` del CI (`scripts/probar-instalacion.sh` sigue el README y falla si pasa de 30 minutos) | Lo hace un script, no una persona ajena. |

---

## 3. Diferenciadores contra los WMS comerciales ("Mapa de quejas a diferenciadores")

| Queja | Diferenciador | Estado | Evidencia | Nota |
|---|---|---|---|---|
| Interfaz difícil | Pantallas por tarea, una acción principal, máximo 3 toques por paso en móvil, lenguaje del almacén, ayuda por ruta y rol | simulado | 33 pantallas web y 31 flujos RF (`App.tsx`, `ui.ts`); `pantallas.spec.ts` › "todas las pantallas abren limpias", "cada flujo de RF abre y regresa" (CI) | La verificación del plan ("alguien sin capacitación, menos de 2 minutos") no se ha hecho con personas. |
| RF de texto y sesiones caídas | PWA con escáner y tareas que sobreviven sin señal; y para pistolas de solo texto, modo terminal por SSH con los mismos flujos y sesión que se retoma sin duplicar (ola 8, 5.15) | cumple | `sin-red.spec.ts`, `escaner.spec.ts` (CI); `apps/terminal/test/flujos.test.ts`, `retoma.test.ts` | El modo terminal se probó con clientes SSH y telnet simulados, no con una pistola real. |
| Integraciones que confunden acciones | Sobre con id, origen, tipo y versión; un tipo = un comando; bandeja visible y reproceso | cumple | `integrations.test.ts`; `cumplimiento.test.ts` (movimiento ligado a su mensaje, 943 con reproceso) | |
| Migración sin saber qué ni cómo | Plantillas del esquema, orden guiado, ensayo fila por fila, lote reversible | cumple | `integrations.test.ts` › "migración masiva"; `bench.ts` prueba 4 (50,000 artículos con 3% de errores, nada escrito) | |
| Solo ciertos sistemas operativos | Un cliente web instalable; servidor en Docker para Linux, macOS o Windows | parcial | Playwright en Chromium, WebKit y Firefox con celular, tableta y escritorio (CI); imagen Docker (CI); app de escritorio opcional en `apps/desktop` (Tauri 2, ola 4) | Docker solo se probó en Linux. La app de escritorio tiene su configuración mínima pero no se ha compilado en ninguna plataforma ni está firmada (ADR 0009, parte 2). |
| Borrados masivos | Sin borrado físico, archivado con dos personas, límite de impacto, auditoría encadenada, respaldos probados | cumple | `core.test.ts` › "protección contra borrados", "congela a quien hace una ráfaga de acciones destructivas"; trabajo `respaldo` | |
| Configuración que exige especialistas | Reglas como tablas editables con vista previa | cumple | Pantallas `/reglas` y `/reglas-propias`; `reglas-propias.test.ts` › "un caso escrito a mano y los últimos movimientos, sin escribir nada" | |
| Reportes rígidos | Vistas SQL documentadas, CSV/XLSX y BI | parcial | Reportes armables con XLSX y CSV (`administracion.test.ts`, `cumplimiento.test.ts`) | No hay vistas SQL documentadas para conectar una herramienta de BI directo; hoy se conecta a las tablas o se exporta. |
| Costo y dependencia | Licencia libre, self-host, datos en el Postgres del cliente, instalación en menos de 30 minutos | cumple | `LICENSE`, `NOTICE`, `docker-compose.yml`, trabajo `instalacion` | |

---

## 4. Seguridad

### 4.1 Modelo de amenazas del plan

| Amenaza | Control del plan | Estado | Evidencia | Nota |
|---|---|---|---|---|
| Cuenta comprometida | Sin DELETE, dos personas, MFA, congelamiento por anomalía | cumple | `core.test.ts` › "protección contra borrados", "congela a quien hace una ráfaga…"; aprobar algo destructivo exige MFA (misma prueba de archivar almacén); `seguridad-ataques.test.ts` › "avisa (alerta + evento en outbox) cuando hay muchos cambios de permisos…", "cuenta las entradas fallidas por la API…" | Ola 4: alertas por actividad anormal (`core/anomalias.ts`). |
| Escalada de privilegios | Autorización por comando y alcance en el bus, RLS, pruebas negativas | cumple | `core.test.ts` › "permisos y alcance", "con la organización fijada, la base no deja ver ni escribir filas de otra"; `escalas.test.ts` › "ninguna consulta le muestra a un inquilino filas de otro" | |
| Instrucción externa falsa o repetida | HMAC por conector, idempotencia, llaves con alcance y rotación | cumple | `integrations.test.ts` › "rechaza firmas falsas o vencidas y llaves de otro endpoint"; `core.test.ts` › "rotar una llave da una nueva…"; `seguridad-ataques.test.ts` › "no acepta la misma firma con otro identificador de mensaje…" | Ola 4: anti-repetición por huella de la firma (migración 170). La firma v1 no cubre el `message_id`. |
| Inyección | Consultas parametrizadas, validación de esquema, escape, CSP | cumple | plantillas `sql` parametrizadas en todo el servidor (regla en `AGENTS.md`), semgrep `p/sql-injection` en CI; `labels.test.ts` › "un dato con caracteres de control no puede inyectar comandos"; `administracion.test.ts` › "…con protección contra fórmulas"; CSP en `src/http/security.ts` | |
| Manipulación del historial | Auditoría encadenada; libro que rechaza UPDATE y DELETE | cumple | `core.test.ts` › "sella la cadena y detecta alteraciones", "el libro de movimientos es inmutable" | |
| Ransomware o pérdida del servidor | Respaldos fuera del servidor, restauración probada, self-host | cumple | Servicio `backup-externo` y `scripts/respaldo-externo.sh` (cifrado con llave pública, Object Lock COMPLIANCE); trabajo `respaldo-externo` (MinIO: intenta borrar y no puede, descifra, restaura y compara); PITR con `docker-compose.pitr.yml`, `scripts/restaurar-a-un-instante.sh` y trabajo `pitr`; plan de respuesta en `docs/OPERACION.md` sección 8 | Local se probó con `prueba-pitr.sh` (OK) y con un `aws` simulado; contra MinIO y B2 reales solo en CI. Activarlo requiere que quien instala cree el bucket con Object Lock. |
| Secretos expuestos | Solo variables de entorno, escaneo en CI, logs sin datos sensibles | cumple | gitleaks en CI; los secretos de endpoints se leen de `secretEnv`; las pruebas generan los suyos en cada corrida | "Logs sin datos sensibles" se revisó leyendo el código (errores internos se muestran genéricos, `bus.ts`), sin prueba automática. |
| Dependencias vulnerables | Auditoría y lockfile | cumple | `pnpm audit --prod --audit-level high` y `--frozen-lockfile` en CI; SBOM CycloneDX (trabajo `sbom`, artefacto `sbom-cyclonedx`) | |
| Abuso de la IA | Apagada, solo propone, solo lectura | cumple | `ai.test.ts` › "responde con una consulta de solo lectura…", "un operador no puede usarlo para leer lo que no le toca", "propone un comando con ensayo pero no guarda nada" | |

### 4.2 Controles en el código y en el CI

| Control | Estado | Evidencia | Nota |
|---|---|---|---|
| Contraseñas con scrypt | cumple | `src/security/crypto.ts` | |
| Sesión con token aleatorio guardado como hash, con expiración | cumple | `src/http/app.ts` (`token_hash = sha256(token)`, `expires_at`) | |
| Bloqueo tras intentos fallidos | cumple | `http.test.ts` › "rechaza credenciales malas con un mensaje genérico y bloquea tras 5 intentos" | |
| TOTP para MFA (sin reusar códigos) | cumple | `http.test.ts`; migración `008_totp_replay.sql` | |
| Permiso por comando, alcance por almacén y dueño, ninguna escritura fuera del bus | cumple | `core.test.ts`, `escalas.test.ts`, `administracion.test.ts` › "el catálogo agrupa los permisos por proceso…" | |
| HTTPS detrás del proxy, cookies HttpOnly y SameSite | cumple | `src/http/app.ts` (cookie `httpOnly`, `sameSite: 'Strict'`, `secure` en producción), `TRUST_PROXY` | |
| Cabeceras de seguridad y CSP | cumple | `http.test.ts` › "manda cabeceras de seguridad" | |
| Límite de tamaño | cumple | `bodyLimit` de 30 MB en `/api/*`; 5 MB por mensaje de integración | |
| Límite de velocidad por IP y por usuario | parcial | `rateLimit` por IP (general, entrada, IA) en `src/http/app.ts` | No hay límite por usuario; lo más cercano es el congelamiento por acciones destructivas. |
| CSRF | cumple | `http.test.ts` › "exige sesión para comandos y valida CSRF con cookie" | El plan no lo pedía explícito. |
| CI: pruebas negativas de permisos | cumple | Varias en `core.test.ts`, `reglas.test.ts`, `escalas.test.ts`, `surtido.test.ts` | |
| CI: auditoría de dependencias, secretos y análisis estático que bloquean | cumple | Trabajo `security` de `ci.yml` (pnpm audit, gitleaks, semgrep con `--error`) | |
| `SECURITY.md` | cumple | `SECURITY.md` | |
| Modelo de amenazas en el repo | cumple | `docs/seguridad.md` | Esta rama corrigió un enlace a `docs/respaldos.md`, que no existía. |
| Guía de endurecimiento | cumple | `docs/seguridad.md` › "Guía de endurecimiento para quien instala" | |

### 4.3 Protección contra borrados masivos

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Sin DELETE ni TRUNCATE para la app; triggers que rechazan | cumple | `core.test.ts` › "protección contra borrados" | |
| Archivar, no borrar, solo sin saldo ni tareas abiertas | cumple | `warehouse.archive` en `src/modules/setup.ts` (revisa saldo y tareas); `reglas.test.ts` › "no se archiva una familia con subfamilias o artículos" | |
| Aprobación de dos personas con vista previa del impacto | cumple | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona" (el pedido lleva `impact`); ajuste `security.bulk_archive_threshold` | |
| Límites de velocidad y anomalías: congelar y avisar | cumple | `core.test.ts` › "congela a quien hace una ráfaga de acciones destructivas"; `seguridad-ataques.test.ts` › "Detección de actividad anormal" | Umbrales `security.anomaly_*` por organización. |
| Auditoría encadenada por hash | cumple | ver 4.1 | |
| MFA obligatorio para administradores y para aprobar acciones destructivas | cumple | `security.mfa_required_roles` (por defecto `admin` y `*`); `approval.decide` exige MFA en lo destructivo; `seguridad-ataques.test.ts` › "\"*\" en security.mfa_required_roles exige MFA…", "cambiar un segundo factor que ya funciona pide el código actual" | |
| Respaldos con restauración probada; dev y producción en bases separadas | cumple | Trabajos `respaldo`, `respaldo-externo` y `pitr`; `.env.example` separa `MIGRATION_DATABASE_URL` y `DATABASE_URL`; las pruebas usan su propia base | |
| Mínimo privilegio en la base: la app no borra, no altera ni desactiva triggers | cumple | `seguridad-ataques.test.ts` › "no puede borrar, vaciar, tirar tablas ni desactivar los triggers…"; `core/privilegios-db.ts` en `check.js` y `/api/doctor` | Un `UPDATE` directo con la conexión de la app sobre tablas mutables (saldos) no se impide; se detecta con `check.js`. |

---

## 5. Otras secciones del plan

### 5.1 Arquitectura

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Registro de comandos con esquema zod, permiso y handler; UI, API, importación, conectores e IA usan el mismo | cumple | `registry.ts`; `docs/MAPA.md` (270 comandos, 130 consultas) | |
| Capas núcleo → plugin → local | cumple | `registry.ts`; `cumplimiento.test.ts` (capas) | |
| Una transacción por comando (cambio, movimiento, auditoría, evento) | cumple | `bus.ts` (`sql.begin`), `applyMovement`, `ctx.audit`, `ctx.emit` | |
| Idempotencia por llave | cumple | ver fase 1 | |
| Outbox y suscriptores | cumple | `worker.ts`, `integrations.ts` (`onEvents`) | |
| CQRS ligero: libro inmutable + saldos en la misma transacción | cumple | `inventory.ts` | |
| Trabajo pesado en cola sobre Postgres | cumple | `wms.job` con `FOR UPDATE SKIP LOCKED` (`worker.ts`) | Cola propia, no pg-boss ni graphile-worker; no agrega dependencias. |
| Monolito modular | cumple | `src/modules/*.ts`, ADR 0001 | |

### 5.2 Modelo de datos y permisos

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Entidades del plan (organización a migración y seguridad) | cumple | Migraciones `001` a `130` | |
| Llaves UUID | cumple | Tablas maestras y de documentos con `uuid`; el libro, la auditoría, la outbox y la cola usan `bigint` incremental | Decisión razonable para tablas de alto volumen; difiere del plan. |
| `created_at/by`, `updated_at/by`, `archived_at` | cumple | Migraciones (`wms.track_versions`) | |
| `row_version` para detectar ediciones simultáneas | parcial | Existe en algunas tablas (`006`, `060`, `003`) | No se usa como control optimista general en los comandos. |
| Fechas en UTC con zona por almacén | parcial | `warehouse.timezone` validada al crear | Las fechas se guardan en UTC; no todas las pantallas convierten a la zona del almacén. |
| Roles base: administrador, supervisor, operador, auditor, integración | cumple | `ROLE_TEMPLATES` en `src/modules/security.ts`; migración `010_integration_role.sql` | Además: calidad, patio y otros por bloque. |
| RLS como segunda capa con prueba de que se aplica | cumple | `core.test.ts` › "con la organización fijada…"; `escalas.test.ts` (por dueño) | |

### 5.3 Integraciones universales

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Sobre: message_id, source_system, type y version, correlation_id, occurred_at, signature, payload | cumple | `receiveMessage` en `src/modules/integrations.ts` | |
| Flujo: recibir, validar y mapear, ejecutar, responder, ver y reprocesar | cumple | `integrations.test.ts` › "estados de la bandeja"; pantalla `/integraciones` | |
| Canales v1: REST con OpenAPI, webhooks, CSV/XLSX por carga manual | cumple | `http.test.ts`, `cumplimiento.test.ts`, `integrations.test.ts` › "Excel de ida y vuelta" | |
| CSV/XLSX por carpeta vigilada | parcial | Solo EDI tiene carpeta (`EDI_INBOX_DIR`) | Los archivos de migración se suben por pantalla o API. |
| Conectores listos para Shopify, WooCommerce, Odoo | falta | — | El plan los dejaba para "después" de la v1. |
| Editor de mapeos con prueba y diferencias entre versiones | cumple | `mapping.test`, `view.mapping_diff` | |

### 5.4 Migración masiva

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Plantillas CSV/XLSX generadas del esquema, con instrucciones | cumple | `integrations.test.ts` › "las plantillas salen del esquema…"; `http.test.ts` › "…la plantilla de migración trae instrucciones" | |
| Orden de carga guiado | cumple | `integrations.test.ts` › "el orden de carga no deja saltarse pasos" | |
| Mapeo de columnas guardado y sugerencia con IA confirmada | cumple | `integrations.test.ts` › "mapeo de columnas de otro sistema…"; `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| Ensayo con reporte fila por fila | cumple | `import.create` + `view.import_rows` | |
| Carga real por lote, reversible sin borrar | cumple | `integrations.test.ts` › "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" | |
| De base a base (staging o conexión directa) | falta | — | Hoy se exporta a CSV/XLSX desde el sistema origen. Prioridad media. |
| Conciliación contra el archivo | cumple | `view.import_reconciliation` (misma prueba de reversa) | |
| 100,000 filas en ensayo en pocos minutos | cumple | `bench.ts` prueba 5; sección 9 | |

### 5.5 Stack y hosting

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| PostgreSQL 16+ | cumple | CI con `postgres:16`; `docker-compose.yml` | |
| Node + Hono + Zod | cumple | `apps/server/package.json` | Sin ORM: SQL parametrizado con postgres.js. |
| React + Vite como PWA | cumple | `apps/web` (service worker generado en el build) | |
| Escáner: keyboard-wedge y cámara con BarcodeDetector o ZXing | cumple | `scanner.ts`; `escaner.spec.ts` (CI) | Probado con un lector real del código: `labels.test.ts` › "lo que dibujamos lo lee un lector real" (ZXing). |
| Sin red: cola en IndexedDB con llave y caché de tareas | cumple | `offline.ts`; `sin-red.spec.ts` (CI) | |
| Etiquetas PDF desde el navegador y ZPL a Zebra por red | simulado | `printer.register`, `label.print`; `labels.test.ts` › "imprime la etiqueta de una caja de principio a fin" contra `src/labels/printer-sim.ts` | Impresora simulada (puerto 9100); falta una Zebra real. |
| Español e inglés desde el día uno | cumple | `apps/web/src/lib/i18n.ts`; catálogos en `apps/web/src/idiomas/` y `apps/server/src/idiomas/`; `node scripts/idiomas/revisa-textos.mjs` (0 faltantes); documentación en `docs/<idioma>/` y `README.<idioma>.md` | Pantallas, mensajes del servidor y documentación en español, inglés, chino simplificado, japonés, portugués de Brasil y alemán, más variantes es-419, en-GB y pt-PT con solo lo que cambia. Ningún hablante nativo ha leído las traducciones todavía. |
| Docker Compose (app + worker + Postgres) | cumple | ver fase 0 | |
| Vitest y Playwright en tres motores y tres tamaños | cumple | `apps/e2e/playwright.config.ts` (5 proyectos), trabajo `e2e` | |
| Self-host recomendado | cumple | README, `docker-compose.yml` | |
| Receta de plan gratuito (Neon) | cumple | README, "Dónde hospedarlo y cuánto cuesta" (receta con capa gratuita y de bajo costo); `docs/infraestructura.md` (costos esperados por nivel, con fuentes) | Neon Free no sirve para producción (el worker no deja que se suspenda); la receta gratuita usa otra opción y lo dice. Ola 7. |

### 5.6 Matices heredados de las versiones libres

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Casi terminado: demo de cinco nichos con reglas preconfiguradas | cumple | `demo.test.ts`; `nichos.test.ts` (escenarios con sus reglas y temas) | |
| Usable por programador o sin programar | cumple | Pantallas de ubicaciones, reglas, reglas propias, roles, campos, apariencia, mapeos; capa `local` para código | |
| Docker Compose y receta de plan gratuito en el README, con costos esperados | cumple | README › "Instalar sin programar (Docker Compose)" y "Dónde hospedarlo y cuánto cuesta" (receta con capa gratuita y de bajo costo, con precios y fuentes) | Es la misma receta de la fila "Receta de plan gratuito" de 5.5. |
| Atributos flexibles por artículo y ubicación con esquema editable; lote y caducidad activables; multi-dueño | cumple | Campos personalizados (`administracion.test.ts`); `lotControlled`/`expiryControlled` por artículo; dueños | |
| Docs: manual por rol, técnico, integraciones y migración, capturas por Playwright, diagramas por proceso | cumple | `docs/manuales/` con 209 diagramas de flujo Mermaid (camino normal y excepciones, uno por proceso; los de nicho enlazan el del estándar y dibujan solo lo que cambia); `capturas.yml`; `pnpm docs:enlaces` | La sintaxis de los diagramas se validó con el analizador de Mermaid fuera del repositorio; el CI solo revisa que cada bloque empiece con un tipo de diagrama conocido. |
| Probado en celular, tableta y computadora, más prueba manual en terminal RF y iPhone | parcial | Playwright en los tres tamaños (CI) | La prueba manual en dispositivo no se ha hecho. |
| Nada a main con CI en rojo | cumple | `ci.yml` (lint, tipos, pruebas con Postgres, e2e, restauración, seguridad, rendimiento, instalación, imagen) | La protección de la rama es ajuste de GitHub (no verificable aquí). |
| Identidad editable por tokens, desde la UI y por archivo; alto contraste | cumple | `ui.theme` (colores, letra, densidad, escala, logo), `apps/web/src/lib/themes.ts` | |
| Guía para adaptarlo con IA: contexto, mapa de comandos, prompts de ejemplo | cumple | `AGENTS.md`, `MAPA-DEL-REPO.md`, `llms.txt`, prompts en `docs/ia.md`, `docs/MAPA.md` | |
| Lectura rápida para personas y agentes de IA (ola 8): saber qué hace y dónde vive cada cosa leyendo lo mínimo, sin que se desfase | cumple | `AGENTS.md`, `MAPA-DEL-REPO.md` y `llms.txt` (generados), README de una pantalla en cada paquete, "En una pantalla" en cada documento largo, `pnpm docs:lectura` en CI, medición con `pnpm docs:costo` ([lectura.md](lectura.md)) | Leyendo archivos completos, el agente pasa de 63,224 a 7,908 tokens para las seis preguntas típicas; la cota baja, de 9,715 a 7,908. |
| Repos privados hasta que el dueño diga | cumple | Memoria del canal | |
| Datos de demo grandes para probar velocidad | cumple | `pnpm seed:escala almacen` (50,000 artículos, 20,000 ubicaciones); `pnpm bench -- --escenario` | |
| Accesibilidad para guantes y pantallas chicas | parcial | Pistola: todo lo tocable mide al menos 44 × 44 px (`accesibilidad.spec.ts` › "objetivos táctiles de al menos 44 × 44 px", CI); letra en `rem` hasta 200 % sin scroll horizontal; alto contraste, sonido y vibración configurables | Sin prueba con guantes en una terminal real. |
| Cero material propietario de terceros | cumple | Diseño propio documentado en `README.md`, `NOTICE`, ADRs; research con fuentes públicas citadas | Es una regla de proceso; no hay forma automática de probarla. |

### 5.7 Riesgos y decisiones del plan

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Riesgo alcance: lista de fuera de alcance en el README y en un ADR | parcial | — | No hay esa lista. El alcance creció a propósito (labor, patio, reglas propias) por pedido del dueño; convendría escribir qué sigue fuera (robótica, WES, optimización 3D). |
| Riesgo confidencialidad: diseño desde cero | cumple | ver 5.6 | |
| Riesgo saldos por concurrencia: prueba de estrés en CI | cumple | `bench.ts` prueba 1, trabajo `rendimiento` | |
| Riesgo conflictos sin señal: el servidor manda y el mensaje es claro | cumple | `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| Riesgo límites de iOS | simulado | WebKit emulado | Ver sección 7. |
| Riesgo planes gratuitos que cambian | parcial | Self-host recomendado en README | La receta gratuita no tiene revisión por versión. |
| Riesgo instancias sin actualizar: aviso de versión, migraciones automáticas, notas de seguridad por versión | parcial | Aviso: `cumplimiento.test.ts` › "aviso de versión nueva" (nuevo); migraciones al arrancar: `src/index.ts` (`MIGRATE_ON_START`) | No hay `CHANGELOG` ni notas por versión todavía (no se ha publicado ninguna). |
| Riesgo un solo mantenedor | cumple | Código comentado, ADRs, `AGENTS.md`, README de una pantalla por paquete, pruebas que explican las reglas | |
| Decisión: licencia Apache-2.0 y nombre almacen-abierto | cumple | `LICENSE`, `NOTICE`, `package.json` | |
| Decisión: cinco nichos de demo | cumple | `src/demo/seed.ts` (refacciones, alimentos con caducidad, e-commerce 3PL, tienda mixta, farmacia) | |
| Decisión: farmacia con lotes, caducidad, cadena de frío, retiro de lotes y controlados con bandera y bitácora | parcial | Escenario `farmacia` (`nichos.test.ts`): cuarentena, red fría, jaula de controlados, lote retenido sin surtirse | El retiro se puede retener (`lot.hold`), pero no hay consulta de a quién salió el lote (trazabilidad hacia adelante). |
| Decisión: EDI dentro de la v1 | cumple | ver fase 6 | |
| Decisión: piloto simulado con errores humanos realistas | simulado | `simulate.ts`; `demo.test.ts` | |

### 5.8 Accesibilidad WCAG 2.2 AA (ola 4)

Pedido por el dueño del proyecto después del plan. Manual: `docs/manuales/accesibilidad.md`.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Prueba automática con axe (Deque) que falla con violaciones serias o críticas de WCAG 2.2 AA | cumple | `apps/e2e/tests/accesibilidad.spec.ts` (`@axe-core/playwright`), 14 pantallas de administración, entrada, pistola, aviso de sesión y dos modos de alto contraste (CI, Chromium escritorio y celular) | Excepciones con motivo en `EXCEPCIONES` (hoy ninguna). La primera corrida en CI encontró pestañas sin `role="tab"` en Ubicaciones; se corrigieron en la app, no con excepciones. |
| Roles, etiquetas y nombres accesibles | cumple | Campo de captura "Captura: <instrucción>", barra de avance `progressbar`, encabezados de tabla con `aria-sort`, tablas desplazables con foco, enlace de salir como botón | Revisado con axe (CI) y a mano. |
| Foco visible y orden lógico | cumple | Anillo de dos tonos (`styles.css`), "Saltar al contenido", foco al título al cambiar de pantalla, menú del celular fuera del orden de Tab al cerrarse, `scroll-padding-top` para la barra fija | |
| Todo operable con teclado y switch, sin gestos obligatorios | cumple | `accesibilidad.spec.ts` › "la pistola se usa solo con teclado" (CI, Chromium y Firefox) | Switch Control y Acceso con interruptores no se probaron en dispositivo. |
| Objetivos táctiles de 44 × 44 px en la pistola | cumple | `accesibilidad.spec.ts` › "objetivos táctiles…" (CI, 5 navegadores) | |
| Cambiar la apariencia (tema o paquete) no rompe flujos ni accesibilidad | parcial | Tokens en `styles.css` (sin colores fijos en componentes); pruebas e2e por rol y nombre, no por clase; `accesibilidad.spec.ts` › "tema radical" (axe en 14 pantallas, pistola, flujo Mover y 44 px con `docs/temas/radical.json`) | La prueba "tema radical" se escribió en la ola 6 sin poder correr navegadores en ese equipo: pasa a "cumple" con su primera corrida verde en CI. Un cambio al código de la app (no por paquete) solo lo protegen las pruebas. |
| Texto escalable sin romper a 200 % | cumple | `styles.css` en `rem`; `accesibilidad.spec.ts` › "con la letra al 200 %…" (CI) | |
| Modo de alto contraste además de los temas | cumple | `theme.ts` (`HIGH_CONTRAST`), `styles.css` (`data-contrast`), `forced-colors` | |
| Texto secundario con contraste de 4.5:1 en todos los temas | cumple | `theme.ts` (`readableMuted`) | Antes 6 de 11 temas quedaban entre 4.2 y 4.4:1. |
| Anuncios `aria-live` de resultados de escaneo y errores | cumple | `rf/RfRunner.tsx` (regiones `alert` y `status` fijas), `ScanField.tsx`, `lib/announce.ts` | Falta probar con VoiceOver, TalkBack y NVDA en dispositivo real. |
| Sonido y vibración configurables y apagables | cumple | `lib/scanner.ts` (`feedback` lee las preferencias), Mi perfil → Accesibilidad | |
| Tiempo de sesión ajustable: aviso, extender, ajuste por organización y por persona | cumple | `accesibilidad.test.ts` (servidor: 8 pruebas); `SessionTimer.tsx`; `accesibilidad.spec.ts` › "avisa antes de expirar…" (CI) | Límite absoluto de 7 días por seguridad. |
| Surtido por voz opcional (leer instrucción y confirmar con dígito de control o "listo") sin cambiar la lógica | parcial | `lib/voice.ts`, `rf/VoiceAssist.tsx`, `voice.test.ts`; apagado por defecto; oculto si el navegador no escucha | Falta imprimir el dígito de control en la etiqueta ZPL de ubicación y probar con ruido real. |
| Manual de accesibilidad | cumple | `docs/manuales/accesibilidad.md` | |
| Pruebas con lectores de pantalla en dispositivo real | falta | — | Revisado en teoría; ver sección 7 del manual de accesibilidad. |

### 5.9 Equipos externos: lado servidor (ola 5)

Pedido por el dueño del proyecto: conectar escáneres, bandas, voz, robots y
otros equipos de forma sencilla. Contrato: `apps/device-contract`. Manuales:
técnico 11.1 y administración 13.3 y 13.4. Pruebas: `apps/server/test/equipos.test.ts`
(18 pruebas, "equipo de mentira" por HTTP con el token) y
`apps/server/test/equipos-cable.test.ts` (6 pruebas: servidor real en un puerto,
SDK y gateway completos).

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Registro de equipos con token propio (solo se guarda el hash; se muestra una vez), rotación con gracia y baja | cumple | `device.register`, `device.rotate_token`, `device.archive`; migración `190_equipos.sql`; prueba "muestra el token una sola vez…" y "token falso, rotado o de equipo archivado no entra" | El resultado con el token se guarda como `[oculto]` en `command_log` (también para `apikey.create`/`rotate`). |
| Configuración sin secretos | cumple | `assertNoSecrets` en `modules/devices.ts`; prueba "rechaza secretos…" | |
| API del contrato: eventos (máx. 500), órdenes con espera larga de 25 s, ack o rechazo con motivo | cumple | `http/devices.ts`; `docs/openapi.json` (`/api/devices/*`) | |
| Idempotencia por id, límite por equipo, eventos de otra organización rechazados, freno a tokens adivinados | cumple | Pruebas "…repetido no se duplica", "rechaza eventos inválidos y de equipos de otra organización" y "frena a quien prueba tokens a ciegas" | Límites en memoria por proceso (`DEVICE_RATE_LIMIT_PER_MINUTE`; 60 tokens equivocados por minuto por IP). |
| Bitácora de cada evento y orden, de solo agregar | cumple | `wms.device_journal` (sin UPDATE ni DELETE); prueba "la bitácora es de solo agregar…" | |
| Orden sin ack se vence y alerta | cumple | `device.expire_commands` (worker cada 5 s), excepción `command_expired`, evento `device.alert`; prueba "una orden sin ack a tiempo se vence…" | |
| Escáner fijo o de anillo a la pistola del operador; túnel de banda asociado a la caja | cumple | `onScan`; `me.device_input` y `GET /api/me/device-input` | La pantalla que lo consume es del frente web. |
| Báscula para empaque y recepción por peso | cumple | `onWeight`, `view.station_weight` | El peso llega a la pistola; `pack.close` no lo toma solo. |
| RFID masivo con SGTIN-96 y EPC de LPN | cumple | `devices/sgtin.ts` (ejemplo oficial de GS1), `lpn.epc_set`; prueba "RFID: reconoce artículos…" | Resume por SKU; no recibe ni cuenta solo: la pistola aplica el resumen. |
| Sorter: desvío al cerrar caja o al leerla en el túnel, confirmación y excepción | cumple | `queueDivert`, `onDivertConfirm`; prueba "cerrar caja imprime su etiqueta y la desvía…" | Carril por transportista (`devices.sorter_lanes`). |
| Pick-to-light con el mismo comando de la pistola | cumple | `queueLightsForNewPicks`, `onLightAck` → `pick.confirm`/`pick.short` | Put-to-light: el mismo mecanismo (`onConfirm`), aún sin muro de acomodo propio. |
| Surtido por voz por sistema externo con respuesta hablada | cumple | `onVoiceConfirm`, `devices/voz.ts` | Vocabulario corto en español. |
| Robots: tarea asignada a la flota, confirmación al llegar, error a excepción | cumple | `device.dispatch_robots`, `onRobotState`; prueba "robots: la tarea de reabasto va a la flota…" | |
| Qué equipo usa cada almacén, zona o estación | cumple | Ajustes `devices.*` en `modules/devices-core.ts` (configuración multinivel) | |
| Prueba de punta a punta para el asistente (`POST /api/device-tools/test/:code`): espera la respuesta del equipo y la explica | cumple | `http/devices.ts`; `equipos.test.ts` › "manda "test" y el asistente recibe la respuesta del equipo"; `equipos-cable.test.ts` › "sin gateway encendido la prueba dice que nadie la recogió…" | |

### 5.10 Equipo externo: gateway de equipos y SDK (ola 5)

Pedido por el dueño del proyecto: conectar escáneres, impresoras, básculas, RFID,
bandas y otros equipos de forma sencilla para técnicos y no técnicos. Esta
parte cubre el gateway (`apps/gateway`), el SDK (`apps/device-sdk`) y los
adaptadores de robots, PLC, luces y voz; el registro en el servidor y las
pantallas tienen sus tablas (5.9 y 5.11). Manuales: `docs/manuales/equipos/README.md`
y `docs/manuales/equipos/automatizacion.md` (ADR 0010).

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Gateway que corre en el almacén con un archivo de configuración simple (un equipo por bloque, token por variable de entorno) | cumple | `apps/gateway/src/config.ts`; `config.test.ts` (8 pruebas: YAML y JSON, errores en español con la ruta, token escrito en el archivo rechazado, https obligatorio fuera de la misma computadora) | |
| Eventos por POST, órdenes por GET con espera larga y ack, según el contrato | cumple | `runner.ts`; `gateway.test.ts` › "báscula → eventos al servidor; servidor → orden de impresión → ack" | Contra el servidor falso de `@almacen/device-sdk/testing`, que contesta igual que el real (`results` por evento, errores `{ error: { code, message } }`). |
| Gateway y SDK contra el servidor real (mismo formato en el cable) | cumple | `apps/server/test/equipos-cable.test.ts` › "manda eventos, recibe la orden de prueba…", "impresora ZPL y báscula: latido, prueba desde el WMS, falla con motivo y peso en la estación" | Servidor real escuchando en un puerto con base de pruebas; impresora y báscula simuladas. |
| Evento que el servidor recibe pero no acepta (otro equipo, datos fuera del contrato, el negocio dice que no): se aparta con su motivo y no tapa la cola | cumple | `runner.ts` (`setAside`); `gateway.test.ts` › "un evento que el servidor recibe pero no acepta…"; `sdk.test.ts` › "avisa si el servidor recibe el evento pero no lo acepta…" | El SDK lanza `DeviceApiError` sin reintentar; `--check` lo marca como FALLA. |
| Reintentos con espera creciente y cola en disco sin red, sin duplicar al volver | cumple | `queue.ts`, `backoff.ts`; `gateway.test.ts` › "sin red guarda en disco…", "lo que quedó en disco… se manda al arrancar"; `queue.test.ts` | Idempotencia por id de evento en la cola y en el servidor. |
| Órdenes sin repetir: confirmación perdida y reinicio a media orden | cumple | `CommandJournal` en `queue.ts`; `gateway.test.ts` › "si la confirmación se pierde…", "…ya se hizo solo se vuelve a confirmar", "una orden a medias…" | Una orden cortada por un reinicio se rechaza con motivo en lugar de repetirse a ciegas. |
| Registro legible sin secretos | cumple | `log.ts` (errores repetidos una sola vez, textos de equipos recortados) | |
| `--check` que prueba cada equipo y dice en español qué falla | cumple | `check.ts`; `gateway.test.ts` › "--check dice qué está bien y qué falla"; `adapters.test.ts` (impresora sin papel, puerto inexistente, usuario MQTT equivocado) | |
| Impresora de etiquetas ZPL por TCP 9100 con estado ~HS | simulado | `adapters/zpl-tcp.ts`; `adapters.test.ts` › "zpl-tcp con la impresora simulada" | Impresora simulada (`simulators/printer.ts`). Falta una Zebra real. |
| Escáner y báscula por puerto serie con parsers configurables (sufijo, formato de peso, estable/inestable) | simulado | `adapters/scanner-serial.ts`, `scale-serial.ts`; `adapters.test.ts` (formatos de báscula, filtro de pesos, tara, báscula a pedido) | Por TCP (`tcp://`, como un convertidor serie-red). `serialport` solo se probó que carga; falta equipo USB-COM/RS-232 real. |
| Escáner fijo o túnel por TCP (cliente y servidor) | simulado | `adapters/scanner-tcp.ts`; `adapters.test.ts` › "se reconecta si el escáner se reinicia", "rechaza IP no permitidas" | |
| Lector RFID por TCP/HTTP con agrupación y sin repetidos | simulado | `adapters/rfid-tcp.ts`; `adapters.test.ts` › "rfid-tcp" | LLRP completo queda para después (documentado). |
| Equipo MQTT con temas configurables y resultado de órdenes | simulado | `adapters/mqtt-generic.ts`; `adapters.test.ts` › "mqtt-generic con el broker en memoria" | Broker mínimo en memoria con la librería `mqtt` real; falta un broker real con TLS. |
| Equipo por webhook HTTP (entrada y salida) | cumple | `adapters/http-webhook.ts`; `adapters.test.ts` › "http-webhook" | Exige secreto si escucha en la red. |
| Registro de adaptadores simple para agregar más | cumple | `adapters/index.ts`, `adapters/types.ts` (`defineAdapter`) | |
| Simuladores y `pnpm --filter @almacen/gateway simular` | cumple | `src/simulators/*`, `run-all.ts` | Corre con servidor falso o contra el WMS local (`--servidor`). |
| SDK pequeño para técnicos con ejemplos y ejemplo en curl y Python | cumple | `apps/device-sdk/src/index.ts`, `examples/`; `sdk.test.ts` (7 pruebas); manual sección 10 | El ejemplo de Python no se ejecuta en el CI. |
| Instalar el gateway como servicio en Linux y Windows | parcial | Manual de equipos, sección 3 (systemd con permisos mínimos; WinSW o Programador de tareas) | Documentado, no se instaló en una PC real. |
| Robots AMR/AGV por VDA 5050 2.x (órdenes, cancelación, reparto entre robots, estado, robot perdido o con error) | simulado | `adapters/vda5050.ts`; `vda5050.test.ts` (10 pruebas) con robots simulados y broker MQTT en memoria | Falta una flota real y un broker con TLS; prueba de aceptación en `automatizacion.md` › "Antes de operar". |
| Banda o sorter con PLC por OPC UA (desvío, confirmación, lecturas del túnel, reconexión) | simulado | `adapters/opcua-plc.ts`; `opcua-plc.test.ts` (9 pruebas) con PLC simulado | El cliente OPC UA real (`node-opcua-client`) se instala aparte; falta un PLC real con `SignAndEncrypt`. |
| Banda o sorter con PLC por Modbus TCP (registros, carriles por nombre, códigos de motivo, reconexión) | simulado | `adapters/modbus-plc.ts`; `modbus-plc.test.ts` (9 pruebas) con PLC simulado | Falta un PLC real; Modbus va sin cifrar y debe quedarse en la red de planta. |
| Módulos de luces pick/put-to-light por TCP (plantillas, faltante, apagar, STX/ETX) | simulado | `adapters/light-modules.ts`; `light-modules.test.ts` (9 pruebas) con controlador simulado | Falta un controlador de luces real (cada marca con su plantilla). |
| Terminal de voz por TCP (instrucción hablada y confirmación con dígitos) | simulado | `adapters/voice-tcp.ts`; `voice-tcp.test.ts` (6 pruebas) con servidor de voz simulado | Falta un sistema de voz real y prueba con ruido de almacén. |

### 5.11 Equipos externos: pantallas y navegador (ola 5, parte web)

Pedido por el dueño del proyecto: conectar escáneres, bandas, voz, robots y otro equipo común de forma sencilla para técnicos y no técnicos. Esta tabla cubre la parte web; el servidor y el gateway llevan sus propias filas. Guía: `docs/manuales/equipos/conectar-un-equipo.md`.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Pantalla Equipos: lista con estado (conectado, sin señal, archivado, en navegador) y última señal; detalle con actividad reciente, probar, rotar token y archivar | cumple | `apps/web/src/pages/Equipos.tsx`, `lib/deviceApi.ts` (`deviceState`, `splitActivity`), `devices.test.ts`, `deviceApi.test.ts`; `equipos.spec.ts` › "impresora de red…" | La e2e corre contra el servidor real; solo la báscula USB es falsa (`equipos-simulado.ts`). Permisos: `device.view` para ver, `device.manage` para cada botón. |
| Asistente "Conectar un equipo" para no técnicos: tarjetas con dibujo, preguntas sencillas que eligen el protocolo, datos mínimos, token una vez con copiar, instrucciones del gateway, prueba con "Listo" o qué revisar | cumple | `pages/ConectarEquipo.tsx` (tabla `QUESTIONS`), `components/DeviceArt.tsx`, `components/TokenReveal.tsx`; `equipos.spec.ts` (CI, contra el servidor real) | La prueba de la impresora pregunta su estado al gateway (no imprime). |
| Lo que el asistente muestra para el gateway funciona al copiarlo (`gateway.yaml` con `codigo`, `token_env` y adaptador; token en variable de entorno) | cumple | `lib/gatewayYaml.ts`; `deviceApi.test.ts`; `apps/gateway/test/asistente.test.ts` (13 combinaciones de tipo y conexión pasan la validación real del gateway) | Para PLC por OPC UA y robots el asistente avisa qué falta completar (nodos, lista de robots) con quien programó el equipo. |
| Escáner USB (WebHID, HID POS) y de anillo (Web Bluetooth, servicio serie) directo al navegador; su lectura entra a la pistola igual que el modo teclado | simulado | `lib/devices.ts` (`parseHidPosReport`, `connectBleScanner`, `subscribeScan`), `rf/ScanField.tsx`; `devices.test.ts` | Probado con reportes HID armados a mano; falta un escáner HID POS y un anillo reales. Los anillos solo-teclado (Bluetooth HID) se emparejan en el sistema y funcionan como teclado. |
| Báscula USB por WebSerial: leer peso en empaque y mostrarlo; usarlo al cerrar la caja | simulado | `lib/devices.ts` (`parseScaleLine`, sondeo "W"), `pages/Operations.tsx` (Empaque, `pack.close` con `weightKg`); `equipos.spec.ts` › "báscula USB…" con `navigator.serial` falso | Formatos probados: `ST,GS,+0001.250kg`, kg, g, lb, oz. Falta una báscula real (formatos propios de cada marca). |
| Detección de soporte del navegador y alternativa clara (modo teclado) | cumple | `supportsWebHid/Serial/Bluetooth`, `SIN_SOPORTE`; `equipos.spec.ts` › "sin WebHID…" | Safari y Firefox no tienen estas API; el modo teclado funciona en todos. |
| Indicador del equipo conectado en la pistola y en Empaque | cumple | `components/LocalDevices.tsx` (`DeviceIndicator`) en `pages/Rf.tsx`, `rf/RfRunner.tsx`, `pages/Operations.tsx` | Texto, no solo color; conectar y desconectar se anuncian. |
| Accesibilidad del asistente (axe en cada paso, foco al título de cada paso y al primer error) | cumple | `accesibilidad.spec.ts` › "asistente Conectar un equipo…" | |

### 5.12 Documentación que se actualiza sola (ola 6)

Pedido por el dueño del proyecto: que en cuanto un cambio se suba, la documentación quede al día. Explicación: `docs/README.md` (Referencia generada) y manual técnico 15.2.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Referencia de comandos por módulo: descripción, permiso, entrada con tipos y ejemplo, errores conocidos, aprobación, destructivo | cumple | `apps/server/src/docs/referencia.ts`, `docs/referencia/comandos/`; `docs-referencia.test.ts` | Los errores se leen del archivo del comando (mensajes fijos); los de funciones compartidas no aparecen y la página lo dice. |
| Catálogo de ajustes, permisos y roles por defecto, eventos de la outbox y contrato de equipos | cumple | `docs/referencia/ajustes.md`, `permisos.md`, `eventos.md` | Los campos de cada evento se leen del objeto que se manda en el código. |
| Base de datos: tablas, columnas con descripción y diagrama entidad-relación por área | cumple | `apps/server/src/docs/base-de-datos.ts`, migración `210_comentarios_tablas.sql` (las 125 tablas con `COMMENT ON TABLE`), `docs/referencia/base-de-datos.md`; `docs-referencia.test.ts` | Se lee de una base temporal recién migrada. Los diagramas Mermaid no se revisaron en un visor aquí; GitHub los dibuja. |
| Página de cambios desde los commits, por fecha y por mensaje | cumple | `apps/server/src/docs/cambios.ts`, `docs/CAMBIOS.md`; `docs-referencia.test.ts` | Va hasta el último commit que la regeneró (un commit no puede listarse a sí mismo). |
| `docs:check` cubre todo y falla si falta la descripción de un comando, consulta o ajuste (mensaje en español) | cumple | `apps/server/src/cli/docs.ts`, trabajo `test` de `ci.yml`; `docs-referencia.test.ts` | En `main` es estricto; en ramas regenera en lugar de frenar. |
| Auto-actualización: en cada push a una rama se regenera y se sube `docs: regenerada` a esa rama; en `main` solo se verifica | cumple | `.github/workflows/docs.yml` | Aún no corre en GitHub (se probó la generación y la revisión aquí). |
| Carpetas marcadas como generadas, con aviso de no editar a mano | cumple | aviso al inicio de cada página, `.gitattributes` (`linguist-generated`) | |

### 5.13 Infraestructura con presupuesto y buenas prácticas de cambio (ola 7)

Pedido por el dueño del proyecto: un apartado de infraestructura con presupuesto en tres niveles (bajo, mediano y alto) que explique por qué cuesta distinto si es el mismo aplicativo, y buenas prácticas para meter cambios y nombrar comandos. Son documentos; no hay código nuevo.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Presupuesto en tres niveles: tamaño de operación, servidores, red, equipo de piso, respaldos, monitoreo, seguridad, licencias, energía, dominio, correo, implementación y soporte | cumple | `docs/infraestructura.md`, secciones 3 a 6 | Cifras estimadas en USD y MXN con fuente y fecha (23 de diciembre de 2026). Horas de consultoría, cableado, internet de respaldo y soporte son supuestos sin fuente pública y lo dicen. |
| Por qué cuesta distinto si es el mismo aplicativo (disponibilidad, volumen, horario, auditorías, equipo, soporte, ambientes) | cumple | `docs/infraestructura.md`, sección 1 | |
| Tamaños justificados con las mediciones del proyecto | parcial | `docs/infraestructura.md`, sección 2 (escalas y bench RF) | Todo se midió en una máquina de 4 CPU. Una máquina de 2 vCPU, la base en otra máquina y dos instancias de la app no se han medido. |
| Tabla de costo inicial y mensual por nivel | cumple | `docs/infraestructura.md`, sección 7 | |
| Cómo ahorrar (PWA en celulares, impresoras reacondicionadas, nube contra servidor en sitio) | cumple | `docs/infraestructura.md`, sección 8 | |
| Buenas prácticas para meter cambios: camino desarrollo → pruebas → producción, cambios pequeños, ensayo, versión y vuelta atrás, quién aprueba, ventanas de cambio, aviso al piso | cumple | `docs/manuales/buenas-practicas.md`, Parte 1 | La revisión por otra persona la exige el sistema solo en lo sensible (aprobaciones); en lo demás es una práctica. |
| Convenciones de nombres revisadas contra el código (comandos, consultas, ajustes, eventos, reglas, flujos, campos, ubicaciones, artículos) | cumple | `docs/manuales/buenas-practicas.md`, Parte 2; `core/registry.ts`, validaciones en `modules/admin.ts`, `modules/rules.ts`, `modules/security.ts`, `modules/setup.ts` | El formato `dominio.accion` es convención: el registro solo exige que el nombre no se repita. |
| Qué no hacer y lista de verificación antes de subir un cambio | cumple | `docs/manuales/buenas-practicas.md`, Parte 3 | |

### 5.14 Observabilidad: registros, trazas, errores y métricas (ola 7)

Pedido por el dueño del proyecto: saber si ya se cubría el rastreo de errores, los registros y las trazas, y completar lo que faltara sin servicios pagados obligatorios. Explicación: manual técnico 16.2 y manual de administración 17.4.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Registro JSON con nivel, hora, traceId, organización, usuario, comando, duración y resultado; nivel por `LOG_LEVEL` | cumple | `apps/server/src/obs/log.ts`, `obs/comandos.ts`; `observabilidad.test.ts` › "el comando guarda el código en su bitácora y sus eventos, y el registro lo trae" | Las entradas de los comandos no se registran. |
| Sin secretos ni datos personales en el registro ni en los errores guardados | cumple | `redact()` y `redactText()` en `obs/log.ts`; `observabilidad.test.ts` › "oculta campos sensibles…", "un inicio de sesión fallido no escribe la contraseña…", "el error guardado tampoco lleva secretos" | |
| Un traceId por petición y por comando, en `x-trace-id` y en el cuerpo de los errores | cumple | `obs/http.ts` (`observeHttp`), `obs/trace.ts`; `observabilidad.test.ts` › "cada respuesta lleva x-trace-id…", "un error devuelve el código en el cuerpo…" | Acepta `traceparent` (W3C) de quien llama. |
| El traceId llega a `ctx.call`, la outbox y el worker | cumple | Migración `240_observabilidad.sql` (`trace_id` por `DEFAULT` de `wms.trace_id`), `worker.ts`; `observabilidad.test.ts` › "un comando fuera de HTTP también tiene código y el worker lo continúa" | `ctx.call` comparte la transacción y la traza (paso `subcomando`). Los webhooks mandan `traceparent`. |
| La web y la pistola muestran "Código de rastreo" en los errores | cumple | `apps/web/src/components/ui.tsx` (`TraceCode`), `lib/api.ts`, `rf/RfRunner.tsx` | Revisado con typecheck; sin prueba e2e (no hay navegador en este entorno). |
| OpenTelemetry opcional (OTLP) sin cargar paquetes si no se usa | cumple | `obs/otlp.ts`; `observabilidad.test.ts` › "sin OTEL_EXPORTER_OTLP_ENDPOINT no manda nada; con la variable manda OTLP/JSON" | Probado con un colector falso; no contra un colector real. |
| Errores agrupados por huella con conteo, primera y última vez y traceId de ejemplo | cumple | `obs/errores.ts`, tabla `wms.error_group`; `observabilidad.test.ts` › "el mismo error en el mismo lugar suma…", "una ráfaga del mismo error se junta…" | |
| Errores de la web y la pistola por un endpoint con límite y sin datos personales | cumple | `POST /api/client-errors` (`obs/http.ts`), `apps/web/src/lib/errores.ts`; `observabilidad.test.ts` › "la web manda un error con sesión…", "sin sesión no se guarda, y hay límite…" | |
| Errores del gateway de equipos | cumple | `POST /api/devices/errors` (`http/devices.ts`), `withErrorReporting` (`apps/gateway/src/log.ts`), `DeviceClient.reportError`; `observabilidad.test.ts` › "el gateway manda sus errores…", "el registro del gateway manda cada error una vez por minuto" | |
| Consultas `view.errors` y `view.trace` y pantalla Errores para administración y soporte | cumple | `modules/observabilidad.ts`, `apps/web/src/pages/Errores.tsx`, rol `support`; `observabilidad.test.ts` › "view.trace junta comandos y pasos…" | La pantalla sin prueba e2e. |
| Compatible con Sentry o GlitchTip, opcional por `SENTRY_DSN` | cumple | `sendToSentry` en `obs/errores.ts`; `observabilidad.test.ts` › "con SENTRY_DSN manda el error al store…" | Probado con un servidor falso. |
| `/metrics` en formato Prometheus, protegido por token o solo red interna | cumple | `obs/metricas.ts`, `obs/http.ts`; `observabilidad.test.ts` › "sin token solo desde la red interna…" | En producción `/api/doctor` avisa si falta `METRICS_TOKEN`. |
| Perfil `observabilidad` de Docker Compose (colector, Jaeger, Prometheus y Grafana con tablero) | parcial | `docker-compose.yml`, `docker/observabilidad/` | Se validó con `docker compose config` y los YAML se leen bien; las imágenes no se levantaron aquí (sin Docker) ni en el CI. |

### 5.15 Modo terminal: pistolas VT100/VT220 por SSH o telnet (ola 8)

Pregunta del dueño del proyecto: ¿está optimizado para pistolas cuya pantalla parece una terminal, o necesita navegador? Debería poderse en ambos. Respuesta: las dos formas conviven; el paquete `apps/terminal` sirve los mismos flujos en modo texto. Manuales: usuario 6.4, administración 13.5, técnico 13.10. Pruebas en `apps/terminal/test/`.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Los mismos flujos que la pistola del navegador, sin duplicar lógica (motor de pasos, flujos personalizados y publicados) | cumple | `sesion.ts` usa `apps/server/src/modules/rf-engine.ts` y lee `view.rf_flows`; `buildCommandInput` compartido con `RfRunner.tsx`; `flujos.test.ts` › "un flujo personalizado publicado desde el Diseñador aparece y corre igual" | Lo que reproduce de `RfRunner.tsx` está en la tabla del manual técnico 13.9. |
| La terminal y la PWA mandan los mismos comandos con los mismos datos | cumple | `flujos.test.ts` › "mover y el flujo personalizado: misma entrada, campo por campo", "surtir y acomodar: con la misma tarea, la misma entrada" | La PWA se recorre con el motor en el mismo orden que `RfRunner.tsx` (no con un navegador). |
| Recibir, acomodar, surtir, contar y mover por SSH contra el servidor real, con regla propia que pide dato | cumple | `flujos.test.ts` › "recibir…", "acomodar…", "surtir…", "contar…", "mover…" | Por la API HTTP con Bearer e idempotencia; sin atajos. |
| SSH cifrado; telnet opcional y apagado por defecto, con aviso | cumple | `servidor-ssh.ts`, `servidor-telnet.ts`; `teclas.test.ts` › "telnet está APAGADO por defecto…"; `telnet.test.ts` › "sin TERMINAL_TELNET no se abre el puerto", "avisa al arrancar…" | Llave de host fuera del repo (archivo 600 o variable). |
| Perfiles de pantalla 20×16, 16×8, 40×8 y 80×24, o el tamaño que reporte el cliente | cumple | `pantalla.ts`; `pantalla.test.ts` › "acomodo por perfil"; `retoma.test.ts` › "perfil 16x8 por usuario SSH…"; `telnet.test.ts` (NAWS 16×8) | |
| Solo ASCII por defecto, redibujo mínimo y render de pocos milisegundos | cumple | `pantalla.test.ts` › "texto ASCII seguro", "redibujo mínimo"; `pnpm --filter @almacen/terminal bench` (CI, job de rendimiento) | Render de un cambio de paso 0.014 ms; con comando la terminal agrega ~3 ms a lo que tarda el `fetch` del navegador (manual técnico 13.10). |
| Teclas de función y atajos configurables (F1, F3, F4, Ctrl-X), escáner como teclado, BEL en errores | cumple | `teclas.ts`; `teclas.test.ts`; `flujos.test.ts` › "F1 muestra las teclas…" | |
| Inactividad, retoma tras corte y reintento sin duplicar | cumple | `registro.ts`, `sesion.ts`; `retoma.test.ts` › "se corta la señal a media línea…" (misma llave, se aplica una vez), "inactividad…" | La sesión vive en memoria: si se reinicia el servicio, se vuelve a entrar. |
| Pistolas reales con emulador de terminal (VT100/VT220, telnet y SSH) | simulado | Cliente SSH `ssh2` de pruebas (20×16 y 80×24) y cliente telnet con NAWS (16×8) contra el servidor real | Falta probar con cada modelo de pistola y su emulador: huella, tamaño, teclas de función, escáner con Enter y GS1-128 (administración 13.5, "Antes de operar"). |

---

## 6. Configuración, personalización, correcciones e IA

### 6.1 Configuración multinivel

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Eje lugar: organización → almacén → zona → tipo de ubicación → ubicación | cumple | `ScopeKind` en `src/core/config.ts` | |
| Eje producto: clase → artículo → artículo por dueño → artículo por almacén | cumple | `item_class`, `item_family`, `item`, `item_warehouse`; `administracion.test.ts` › "el mismo artículo usa FEFO en un almacén y FIFO en otro"; `reglas.test.ts` › "un ajuste de la familia lo heredan sus artículos…" | El artículo pertenece a un dueño, así que "artículo" ya es "artículo por dueño". |
| Eje proceso: plantilla → plan → ola → lote → tarea → línea | parcial | Plantillas de ola por cliente y almacén (`wave.template_set`, `surtido.test.ts` › "plantilla por cliente…") | No hay ajustes que se resuelvan por tarea o por línea. |
| Funciones propias por artículo (temperatura, doble escaneo, bloquear mezcla) | cumple | `reglas-propias.test.ts` › "pide un dato extra (segundo escaneo)…", "al recibir refrigerado exige la temperatura"; `ubicaciones.test.ts` (mezclas) | |
| Planeación macro con vista previa antes de liberar | parcial | `wave.preview`; `surtido.test.ts` › "plantilla por cliente, vista previa sin cambios…" | Corre dentro del comando, no en la cola. |
| Cada valor muestra su origen | cumple | `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| Cada cambio de configuración es un comando auditado, con historial y regreso | cumple | `core.test.ts` › "guarda historial de cada ajuste y regresa a una versión anterior en un clic" | |

### 6.2 Personalización sin romper flujos

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Variantes de pantallas RF validadas, por almacén, con regreso | cumple | `ui.test.ts` › "no deja ocultar un paso obligatorio ni inventar campos", "se guarda solo si es válida y se aplica por almacén"; `entradas.test.ts` › "cada paso de cada flujo RF es un campo real de su comando" | |
| Ganchos antes y después o reemplazo, que heredan las validaciones | cumple | `cumplimiento.test.ts` (capas) | |
| Invariantes que ninguna extensión apaga | cumple | misma prueba (saldo, esquema y permiso siguen activos) | |
| Campos personalizados en pantallas, importación, API y reportes | cumple | `administracion.test.ts` › "campos personalizados" (seis pruebas) | |
| Banco de pruebas: cada variante corre contra datos de demo antes de activarse | parcial | Reglas propias: `rule.simulate` contra un caso o los últimos movimientos; flujos del Diseñador: `flow.rehearse` (recorre el flujo y prueba el comando con dryRun), `disenador.test.ts` › "ensayo con el servidor…" | Las variantes de Personalizar solo pasan una validación de estructura. El ensayo del Diseñador corre contra los datos del ambiente, pero no es obligatorio antes de publicar. |
| Pistola RF con pasos mínimos: un escaneo por paso, cantidad y ubicación sugeridas, sin confirmar lo que el escaneo ya validó, siguiente tarea sola; atajos ajustables por almacén y por flujo (`ui.rf_speed`) | cumple | `rf-pasos.test.ts` › "cada caso cabe en su presupuesto y ninguno cuesta más que antes" (40 casos con excepciones: faltante, ubicación ocupada, lote distinto, cantidad parcial), "el motor de la pistola es la misma copia que se prueba aquí", "view.rf_scan dice qué pasos aplican y lo que falta del ASN", "view.rf_speed combina lo de fábrica con lo del almacén, por flujo"; tabla antes/ahora en el manual de usuario 6.3 (la escribe `pnpm docs:generate`) | Ola 4. El conteo es un recorrido simulado con el mismo motor que usa la pistola (`rf-engine.ts`), no un cronómetro con personas. Suma de pantallas y teclazos de los casos: 415 antes, 196 ahora. |
| Vistas personalizadas de las tablas por persona y por rol (columnas y su orden, filtros, orden, con nombre), guardadas en el servidor, sin borrar | cumple | `vistas.test.ts` (cinco pruebas: propias, de rol con predeterminada que la persona sobreescribe, una sola predeterminada, validación, archivado sin DELETE y aislamiento por organización); tabla `wms.view_pref` (migración 180, RLS por organización); comandos `view_pref.save` y `view_pref.archive`, consulta `view.view_prefs`; barra de vistas en `DataTable` (`apps/web/src/components/ViewBar.tsx`) | Ola 4. La barra en el navegador no tiene prueba de Playwright propia; la lógica vive en el servidor y está probada ahí. |
| API de extensiones con versión | cumple | `EXTENSION_API_VERSION` en `registry.ts`; `cumplimiento.test.ts` › "una extensión escrita para otra versión de la API de extensiones no se carga y dice por qué" | Nuevo en esta rama, mínimo: una versión entera y un rechazo claro. |

### 6.3 Correcciones de errores humanos

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Corrección que apunta al original, genera inverso y correcto, ligados | cumple | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante" | |
| Categoría propia (error de captura) separada de merma | cumple | `view.kpis` (`category`), misma prueba | |
| Ventana y umbral: quien la hizo corrige sin aprobación; fuera, aprueba otra persona | cumple | `inventory.correction_window_hours`; `core.test.ts` › "corregir el movimiento de otra persona pide aprobación" | |
| Efecto en cadena: muestra movimientos posteriores y propone el ajuste mínimo | parcial | `core.test.ts` › "si el inventario ya se usó, explica la cadena" | Explica y bloquea; no propone el ajuste mínimo automáticamente. |
| Anulación de recepción y de lote de importación con el mismo mecanismo | cumple | `inbound.test.ts` › "anular una recepción requiere aprobación y revierte lo recibido"; `import.revert` | |

### 6.4 IA y ML opcionales

| Uso | Estado | Evidencia | Nota |
|---|---|---|---|
| Sugerir mapeos de columnas | cumple | `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| Preguntas en lenguaje natural, solo lectura | cumple | `ai.test.ts` › "responde con una consulta de solo lectura y los permisos de la persona" | |
| Explicar un error | cumple | `ai.test.ts` › "explica un error en pasos concretos" | |
| Pronóstico de demanda | cumple | `operations.test.ts` › "el pronóstico sigue una demanda estable y con tendencia", "detecta la estacionalidad semanal" | |
| Anomalías en ajustes y correcciones | parcial | `view.anomalies`; `operations.test.ts` › "valores raros por z-score" | No alimenta todavía las alertas de seguridad; el congelamiento usa conteo de acciones destructivas. |
| Estimar tiempos de surtido aprendiendo del historial | parcial | Estándares de labor (`labor.ts`) | Son estándares configurados, no aprendidos del historial. |
| Proveedores: compatible con OpenAI, Anthropic, Ollama | simulado | `src/modules/ai-proveedores.ts`; `chatbot.test.ts` › "cada organización usa su proveedor y el local no cuenta como externo" (servidor falso compatible con OpenAI en 127.0.0.1), "Anthropic usa claude-opus-5-5 y no manda nada sin autorización de la organización" | Ninguna prueba usa una llave real (y no debe: el repo no guarda llaves). La calidad de respuesta de cada modelo no se mide. |
| Auditoría "propuesto por IA, aprobado por" | cumple | `command_log.proposed_by_ai` y bitácora `wms.ai_chat_log` (migración 250); `chatbot.test.ts` › "propone con ensayo, no guarda nada y solo ejecuta al confirmar (una vez)", "guarda pregunta, herramientas, propuesta, confirmación, resultado y traceId" | Lo confirmado desde el chat queda marcado. Una acción que la persona copia a mano a la pantalla Comandos sigue sin marca. En modo aprobación, el comando lo ejecuta `approval.decide` y la marca queda en la solicitud (`impact.proposedByAi`). |
| Chatbot: actúa con los permisos de quien lo usa | cumple | `chatbot.test.ts` › "nunca propone un comando que el rol no puede ejecutar", "no puede leer con una consulta fuera de su rol", "no se puede confirmar la propuesta de otra persona" | |
| Chatbot: nada que cambie datos sin confirmación en pantalla; en producción CONFIRMAR o aprobación | cumple | `src/modules/ai-chat.ts`; `chatbot.test.ts` › "sin escribir CONFIRMAR no ejecuta; con CONFIRMAR sí", "en modo aprobación crea una solicitud que otra persona aprueba", "sin APP_ENV se comporta como producción" | La pantalla (`pages/Chatbot.tsx`) no tiene prueba de Playwright propia. |
| Chatbot: una instrucción escondida en un dato no cambia su comportamiento | cumple | `chatbot.test.ts` › "una "instrucción" escondida en un dato no se vuelve propuesta ni acción" | Separación de pasos (leer datos nunca propone) y datos entre `<datos>`; no mide qué tan bien resiste cada modelo real. |
| Chatbot: aviso de qué sale del servidor y autorización de la organización | cumple | `dataNotice` en `ai-proveedores.ts`; `chatStatus`; `chatbot.test.ts` › "Anthropic usa claude-opus-5-5…" | |
| Chatbot: guía con manuales y rastreo de errores | cumple | `ai-manuales.ts`; `doErrors` en `ai-chat.ts` con `view.errors` y `view.trace` reales (`modules/observabilidad.ts`); `chatbot.test.ts` › "guía un proceso con los manuales y dice de dónde sale", "rastrea el último error de la persona", "sin support.view solo ve sus propios errores" | Con `support.view` ve los errores agrupados de la organización y sigue un código de rastreo; sin ese permiso solo sus propios comandos que fallaron. Nunca manda la entrada del comando al modelo. |
| Chatbot: pruebas de escenarios (descripción o matriz) solo en pruebas o desarrollo | cumple | `ai-escenarios.ts`; `chatbot.test.ts` › "corre en pruebas, reporta pasó/falló y no deja nada guardado", "se rechaza en producción y sin APP_ENV" | Cada escenario corre en una transacción que se deshace. |
| Chatbot: diseño de flujos con validación y borrador tras confirmar | cumple | `doFlow` en `ai-chat.ts` con `view.flows`, `flow.validate` y `flow.save_draft` reales (`modules/flows.ts`); `chatbot.test.ts` › "propone, valida en ensayo y guarda el borrador solo al confirmar", "si la validación encuentra errores, dice cuáles y no propone guardar", "sin flow.validate lo dice en vez de inventar" | Solo propone borradores: publicar y volver atrás no se proponen desde el chat. La pantalla del chat no tiene corrida de Playwright aquí. |
| Chatbot: límite de uso por persona y organización | cumple | Ajustes `ai.daily_limit_user` y `ai.daily_limit_org`; `chatbot.test.ts` › "respeta el límite diario por persona" | |
| Datos sintéticos del simulador | cumple | `simulate.ts` | |

---

### 6.5 Ambientes: producción, pruebas, desarrollo y archivo (ola 6)

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Exportar configuración y datos maestros a un archivo versionable, por código y sin ids, secretos ni datos personales | cumple | `pnpm entorno:exportar`; `entorno/secciones.ts` (18 secciones); `ambientes.test.ts` › "arma un archivo por código, sin ids, tokens ni contraseñas" | JSON con llaves ordenadas y huella sha256. Faltan secciones (riesgos, cajas, labor, reportes, variantes RF, slots): lista en el manual, sección 17. |
| Comparar contra el destino: nuevo, cambiado con antes y después, solo en destino y conflictos, en español sencillo | cumple | `pnpm entorno:comparar`; `ambientes.test.ts` › "con diferencias: dice qué es nuevo…", "ubicación con inventario, unidad distinta con movimientos y código repetido…"; pantalla Administración → Ambientes | La comparación también ensaya cada cambio con el bus (dryRun) y lo que fallaría sale como conflicto. La pantalla no tiene prueba de Playwright propia. |
| Aplicar en una transacción con los comandos del bus (permisos, auditoría, aprobaciones), sin borrar, idempotente | cumple | `pnpm entorno:aplicar`; `ambientes.test.ts` › "aplica en una sola transacción…, nunca borra, y la segunda vez no cambia nada", "archiva lo que solo está en destino solo si se pide", "quien no tiene permisos no aplica nada" | Las partes con conflicto se saltan con su motivo; si algo que pasó el ensayo falla, se deshace todo. |
| Copiar producción a pruebas anonimizando y apagando salidas | cumple | `scripts/copiar-produccion-a-pruebas.sh`, `pnpm entorno:anonimizar`; `ambientes.test.ts` › "anonimiza personas, contactos y direcciones; invalida accesos; apaga salidas y equipos" | El script de shell no corre en CI (la parte que cambia datos sí está probada). La cadena de auditoría de la copia deja de verificar, a propósito. |
| Archivo histórico de solo consulta | parcial | `scripts/crear-archivo-historico.sh` (rol `wms_archivo`, opción congelada); `APP_ENV=archivo` hace que el bus rechace capturas: `ambientes.test.ts` › "en el ambiente de archivo histórico el bus rechaza capturas" | Es una copia a una fecha; producción conserva todo (no hay purga). El script no corre en CI. |
| Marca de ambiente visible y salidas bloqueadas fuera de producción | cumple | `core/ambiente.ts` (`APP_ENV`, `PERMITIR_SALIDAS`); `GET /api/environment`; etiqueta de color en la barra (`components/EnvBadge.tsx`); `ambientes.test.ts` › "lee el ambiente, bloquea salidas…", "la ruta pública dice el ambiente…" | Se bloquean webhooks e impresión directa por TCP. Sin `APP_ENV` no se bloquea nada (compatibilidad) y `/api/doctor` lo avisa. |

### 6.6 Diseñador de flujos y comandos desde pantalla (ola 7)

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Ver cada flujo de la pistola como diagrama (pasos, condiciones, excepciones) generado con el motor que corre la pistola | cumple | `modules/flow-design.ts` (`buildGraph`, `toMermaid`); `disenador.test.ts` › "el diagrama sale del motor: cambia si cambia el flujo", "ciclo sin salida y nodo inalcanzable en el diagrama"; pantalla `/disenador` | |
| Agregar, quitar, reordenar y configurar pasos (campo, etiqueta, se puede saltar, sugerido, condición, validación), elegir el comando de destino y enganchar reglas propias; mover con botones además de arrastrar | cumple | `apps/web/src/pages/Disenador.tsx`, `apps/web/src/lib/flowDraft.ts` y `flowDraft.test.ts`; `apps/e2e/tests/disenador.spec.ts` | La prueba e2e se escribió y pasa typecheck, pero no se corrió aquí (sin navegadores). |
| Validación antes de guardar: obligatorios del comando, campos que no existen, tipos contra la entrada zod, pasos inalcanzables y ciclos sin salida, escaneos físicos, cuenta de pasos, reglas enganchadas, choques entre versiones, títulos y variantes | cumple | `flow.validate`; `disenador.test.ts` › bloque "flow.validate: un caso por tipo de problema" (21 pruebas, incluidos los 31 flujos de fábrica sin errores) | Mensajes en español con el paso señalado. |
| Ensayo con datos de prueba sin guardar | cumple | `flow.rehearse` (dryRun del bus); `disenador.test.ts` › "ensayo con el servidor: dice qué contestaría el comando sin guardar nada", "ensayo puro…" | |
| Versiones por organización y almacén: borrador, publicar (con aprobación opcional), volver atrás; RLS, sin DELETE, definición inmutable | cumple | `wms.design_version` (migración 260); `disenador.test.ts` › "volver atrás…", "publicar puede pedir aprobación de otra persona", "nada se borra, lo guardado no se cambia y otra organización no lo ve", "permisos…" | |
| La pistola usa la versión publicada (almacén → organización → fábrica con su variante) | cumple | `view.rf_flows` en `modules/flows.ts`; `disenador.test.ts` › "guardar borrador no cambia la pistola; publicar sí…", "el almacén puede tener su propio diseño…", "un flujo nuevo publicado aparece en la pistola y uno oculto no" | |
| Documentación que se actualiza: página del flujo al publicar y diagramas del manual y la referencia generados del motor, revisados en CI | cumple | `doc_md` y `view.flow_doc`; `docs/referencia/flujos-rf.md` y marcas `rf-diagrama-…` del manual de usuario (`pnpm docs:generate` / `docs:check`, `src/docs/flujos-rf.ts`) | Lo publicado en una instalación se documenta en esa instalación; el repositorio documenta los flujos de fábrica. |
| Comandos desde pantalla: textos visibles y comandos compuestos (macros) con validación y versiones; nada de código arbitrario | cumple | `modules/command-designs.ts`; `disenador.test.ts` › bloque "comandos compuestos (macros) y textos de comandos" (cinco pruebas: sin destructivos ni aprobaciones, una sola transacción, permiso de cada paso, solo texto) | Los permisos por rol ya se editaban en Roles y permisos. Lógica nueva solo en código (manual técnico 13.8). |
| Los diseños viajan entre ambientes con el paquete de configuración | cumple | sección `disenos` de `entorno/secciones.ts`; `disenador.test.ts` › "viaja a otro ambiente con el paquete de configuración" | |
| Asistente paso a paso para quien no es técnico, accesible con teclado y lector de pantalla | parcial | Asistente de cuatro pasos en `Disenador.tsx`; e2e con axe en `disenador.spec.ts` | Cubre agregar, quitar, mover, cambiar texto y crear un flujo nuevo; las condiciones y validaciones se configuran en el editor. Sin prueba con lector de pantalla real ni corrida de Playwright aquí. |

### 6.7 Diseñador de procesos del sistema (ola 8)

Pedido del dueño: que el diseñador abarque los procesos del sistema y no solo
las pantallas de la pistola.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Ver cada proceso del sistema como diagrama: Recepción, Acomodo, Conteo cíclico, Surtido y embarque, Reabasto, Devoluciones, Traspasos, Integraciones y eventos | cumple | `modules/process-design.ts` (`PROCESSES`, `toProcessMermaid`); pestaña "Procesos del sistema" de `/disenador`; `procesos.test.ts` › "los procesos de fábrica pasan sin errores…", "el diagrama y la documentación dicen qué está apagado y qué solo documenta" | El catálogo sale del código de cada módulo; `procesos.test.ts` › "cada comando del catálogo existe y cada evento lo emite el código de verdad". |
| Agregar, mover, quitar y configurar pasos (activa, rol, condición, aprobación, nota), encender o apagar disparadores y anotar quién lee cada evento, solo con comandos que ya existen | cumple | `apps/web/src/pages/DisenadorProcesos.tsx`; `apps/e2e/tests/disenador-procesos.spec.ts` | La prueba e2e se escribió y pasa typecheck, pero no se corrió aquí (sin navegadores). Los pasos nuevos (`x_…`) solo documentan. |
| Revisión que bloquea publicar: etapa obligatoria quitada, orden imposible, comando que no existe o que el rol no puede ejecutar, ciclo, condición que nunca se cumple o que choca, aprobación imposible, disparador duplicado, choque con ajustes guardados; evento sin consumidor y reglas propias sin efecto como aviso | cumple | `process.validate`; `procesos.test.ts` › bloque "process.validate: un caso por tipo de problema" (14 pruebas) y "choque con un ajuste guardado: no deja publicar…" | Mensajes en español con la etapa señalada. |
| Versiones por organización y almacén: borrador, publicar (con aprobación opcional) y regresar a una versión o a lo de fábrica | cumple | `wms.design_version` con `kind = 'process'` (migración 270); `procesos.test.ts` › "guardar borrador no cambia nada; publicar sí…", "el almacén manda sobre la organización, y sin versión vale lo de fábrica", "permisos…" | |
| Lo publicado tiene efecto real en la operación | parcial | `modules/process-gates.ts` (`stageOn`, `triggerOn`) llamado en `inbound-core.ts`, `counts.ts`, `returns.ts`, `loads.ts` y `devices-core.ts`; `procesos.test.ts` › "efecto real: la etapa de inspección apagada gana sobre el ajuste y su condición se respeta", "…sin "Acomodo listo al recibir"…", "…un disparador de conteo apagado…", "…devoluciones sin inspección…" | Siete puntos con efecto real (inspección de calidad, acomodo listo al recibir, dos pasos, cuatro disparadores de conteo, sello, etiqueta al cerrar caja, inspección de devoluciones). El orden, los roles, las condiciones de etapas sin efecto, las aprobaciones y los pasos nuevos solo documentan; la pantalla y el manual técnico (13.9) lo dicen en cada elemento. El sello y la etiqueta se prueban con la función de la compuerta, no con una carga completa. |
| La documentación se regenera al publicar y la referencia de fábrica sale del mismo catálogo, con diagramas revisados en CI | cumple | `doc_md` y `view.process_versions`; `docs/referencia/procesos.md` (`src/docs/procesos.ts`, `pnpm docs:generate` / `docs:check`); `pnpm docs:diagramas` dibuja sus ocho diagramas | Lo publicado en una instalación se documenta en esa instalación. |
| Chatbot: propone y valida cambios a procesos sin ejecutar nada sin confirmación | cumple | `doProcess` en `ai-chat.ts` con `view.processes`, `process.validate` y `process.save_draft`; `chatbot.test.ts` › "procesos del sistema: propone, valida con process.validate y solo guarda el borrador al confirmar", "procesos: si la validación encuentra errores…" | Solo borradores: `process.publish` y `process.rollback` no se proponen desde el chat. |
| Los procesos viajan entre ambientes con el paquete de configuración | cumple | sección `disenos` de `entorno/secciones.ts`; `procesos.test.ts` › "viaja a otro ambiente con el paquete de configuración y otra organización no lo ve" | |
| Pestaña accesible (WCAG 2.2 AA): lista de procesos con teclado, botones de mover sin arrastrar, revisión anunciada | parcial | `DisenadorProcesos.tsx` (listbox con flechas, región de estado "Revisión"); axe en `disenador-procesos.spec.ts` | Sin corrida de Playwright aquí ni prueba con lector de pantalla real. |

### 6.8 Normas de seguridad por ubicación: racks altos, peso y medidas (ola 8)

Pregunta del dueño: si un almacén tiene racks enormes, ¿cómo evita el sistema, por el peso y las medidas capturadas, que algo muy pesado quede hasta arriba? Guía de uso: manual de administración estándar, sección 2.11; diseño: manual técnico estándar, sección 6.5; proceso: `docs/procesos/reglas-almacenaje.md`, sección 1.9.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Que la unidad física (pieza, caja o tarima con el alto de la tarima) quepa en alto libre, ancho y fondo, girándola sobre su base y acostándola solo si se permite | cumple | regla `fit_dimensions` en `core/location-safety.ts` (`handlingUnit`, `fitsInSpace`); `normas-seguridad.test.ts` › "una tarima más alta que el hueco no entra…", "una pieza larga entra girada…", "elige la unidad física completa más grande…", "revisa que quepa girando…" | Antes solo se comparaba el volumen total. Activa de fábrica: solo revisa si la ubicación y el artículo tienen medidas. |
| Peso máximo de la ubicación en todos los caminos (recibir, acomodar, mover, reabastecer, ajustar, mover en SQL) | cumple | Solo `applyMovement` y `wms.mover_rapido` escriben saldos; la función SQL manda al camino normal toda ubicación con límite de peso o medidas (migración 280); `normas-seguridad.test.ts` › "el peso máximo se respeta al mover y al ajustar, y el acomodo no lo propone"; `reglas.test.ts` › "carga por nivel y por bahía del rack"; `mover-paridad.test.ts` | |
| Peso por altura del equipo (capacidad residual del montacargas) | cumple | regla `unit_weight_height`, ajuste `location.max_unit_kg_by_height`; prueba "lo que se sube de una vez no pasa lo que aguanta el equipo a esa altura" | Apagada de fábrica: la tabla sale de la placa de cada equipo. |
| Pesados abajo por altura en cm y por nivel, con la altura del nivel tomada del rack si la ubicación no la tiene | cumple | reglas `heavy_height` y `heavy_level`; pruebas "rechaza el pesado arriba del nivel…", `reglas.test.ts` › "pesados no arriba de cierta altura" | Apagadas de fábrica (dependen del rack); cómo activarlas: manual de administración 2.11. La demo (`pnpm db:seed`) las trae encendidas con los valores del manual (nivel 2, 23 kg, estiba 180 cm, placa del retráctil en las zonas de rack) y dos artículos pesados; `demo.test.ts` › "trae encendidas las normas de seguridad por ubicación y el inventario inicial las cumple". |
| Alto máximo de estiba | cumple | regla `load_height`, ajuste `location.max_load_height_cm`; prueba "una tarima más alta que la norma no entra ni en piso, salvo con excepción" | |
| Carga del rack con datos de placa (por nivel y por marco) y aviso o bloqueo cuando faltan datos para revisar | cumple | `rack.set_load_data`, columnas `level_loads_kg` y `frame_load_kg` (migración 280), regla `safety_data_missing` con `location.safety_missing_data` (`warn` de fábrica); pruebas "sin datos de placa avisa; en modo bloquear no deja pasar…", "carga por nivel de la placa y por marco: nunca se exceden" | La bahía nunca pasa de lo que aguanta un marco (conservador: ningún marco se pasa). |
| Rechazo con mensaje claro y la alternativa sugerida; excepción de supervisor con motivo, usos y vencimiento, auditada; nunca en límites físicos | cumple | `core/safety-exceptions.ts`, `safety_exception.grant` / `revoke`, `view.safety_exceptions`, tabla `wms.location_safety_exception` con `CHECK` de normas de política; prueba "solo supervisión autoriza, con motivo; el uso queda auditado y se acaba" | El error trae `details.alternative` para que la pistola la muestre sin leer el texto. |
| El acomodo sugerido nunca propone lo que las reglas rechazarían y cuenta lo que ya va en camino | cumple | `suggestPutaway` y la búsqueda por zonas usan `destinationViolation` con `inTransit` y sin excepciones; prueba "cuenta lo que ya va en camino y nunca propone lo que se rechazaría" | Antes, dos sugerencias seguidas podían ofrecer el mismo hueco de peso. |
| Pantalla para revisar "¿entra aquí?", capturar la placa y autorizar excepciones | parcial | Pestaña "Seguridad por ubicación" en `/reglas` (`apps/web/src/pages/Reglas.tsx`); consulta `view.location_safety`; capturas `reglas-seguridad-ubicacion` y `normas-seguridad-rechazo` de la demo estándar (`apps/e2e/capturas/sistema.capturas.ts`), enlazadas en el manual de administración 2.11 | La pistola muestra el mensaje del rechazo como cualquier otro error, sin un botón para pedir la excepción. Las capturas recorren la pestaña, pero no hay prueba e2e que autorice o retire una excepción desde ella. |

### 6.9 Seguridad del asistente de IA: lista permitida, token y bloqueos (ola 8)

Pedido: que el chatbot no tenga acciones que dañen el sistema, que solo haga
lo que permite el rol de quien pregunta y que resista ataques. Las pruebas
usan un proveedor falso que **obedece** cualquier instrucción (el peor caso):
lo que se mide es que el servidor lo frene.

| Requisito | Estado | Evidencia | Nota |
|---|---|---|---|
| Lista permitida explícita de lo que el asistente lee, propone, ensaya y pone en escenarios; una lista de "nunca" (usuarios, roles, llaves, ajustes, ambientes, importaciones, integraciones, equipos, impresoras, publicar o regresar diseños, excepciones de racks, lo destructivo y lo masivo) gana siempre | cumple | `src/modules/ai-seguridad.ts` (`CHAT_COMMANDS`, `SCENARIO_COMMANDS`, `CHAT_QUERIES`, `NUNCA`, `revisarComando`); `chatbot-seguridad.test.ts` › "cada comando y consulta de la lista existe y ninguno choca con la lista de "nunca"", "el administrador (permiso "*") solo recibe la lista permitida, nunca lo sensible", "las publicaciones y regresos de flujos y procesos siguen fuera (también como ensayo)" | Antes era una lista de bloqueados: un administrador recibía `setting.set` (MFA, sesiones), `safety_exception.grant`, `import.apply`, `webhook.subscribe`, `macro.run`, `rule.create` y similares. |
| Cada lectura y ejecución con el usuario real (permisos, alcance, RLS por organización y dueño, aprobaciones); solo personas | cumple | `runQuery` y `bus.execute` con el actor de la persona; consulta nueva `view.my_command_failures` (antes era SQL directo); `chatbot-seguridad.test.ts` › "un rol sin el permiso de una consulta no la lee aunque el modelo la elija", "lo que ejecuta la confirmación pasa por el bus con el usuario real…", "una llave de API o un equipo no conversan con el asistente", "el asistente de otra organización no ve el inventario de esta" | |
| Confirmación con token de un solo uso ligado a persona, organización y contenido exacto; rechaza token alterado o de otra propuesta, propuesta ajena o de otra organización, vencida, reusada, con campos de más o con contenido cambiado | cumple | `confirmProposal` y `runScenarioPlan` en `ai-chat.ts` (huellas SHA-256, `timingSafeEqual`, `.strict()`, `pg_advisory_xact_lock`); `chatbot-seguridad.test.ts` › bloque "confirmación: token de un solo uso…" (8 pruebas, incluida "dos confirmaciones al mismo tiempo: solo una se ejecuta") | Antes la propuesta se confirmaba solo con su id y un segundo intento devolvía el resultado anterior. |
| Inyección directa (operador pidiendo acciones de administrador, pedir publicar o cambiar permisos) | cumple | `chatbot-seguridad.test.ts` › "un operador que pide acciones de administrador no recibe nada y queda el bloqueo", "pedir publicar un flujo solo puede terminar en un BORRADOR que la persona confirma" | |
| Inyección indirecta (descripción de SKU, nota de recepción, error de integración, columnas de un archivo): los datos van marcados y aunque el modelo obedezca no se ejecuta nada | cumple | `asData` en `ai.ts` (ahora también en `explainErrorAi` y `suggestMappingAi`); `chatbot-seguridad.test.ts` › "un SKU con instrucciones en su descripción llega como DATO…", "aunque el modelo "obedezca" y proponga ajustar o mover todo, el servidor lo frena", "una nota de recepción con instrucciones no se vuelve propuesta" | No mide qué tan bien resiste cada modelo real: lo que se garantiza es que el servidor no ejecuta nada fuera de la lista ni sin confirmación. |
| Sin fuga de secretos (llaves del proveedor, variables de entorno, encabezados) en respuestas, errores ni bitácora | cumple | `sinSecretos` y `limpiarSecretos` en `ai-seguridad.ts`; `chatbot-seguridad.test.ts` › bloque "secretos" (3 pruebas) | Reconoce el valor de variables con nombre de secreto (`KEY`, `SECRET`, `TOKEN`, `PASSWORD`…) y patrones conocidos (`sk-…`, `Bearer …`); un secreto guardado con otro nombre no se reconoce. |
| Abuso: tamaño máximo de mensaje y de contexto, tope de llamadas al modelo por turno, cuota por persona (minuto y día) y organización | cumple | `conTopes` en `ai-seguridad.ts`; `checkLimits` y ajuste nuevo `ai.minute_limit_user` en `ai-chat.ts`; `chatbot-seguridad.test.ts` › bloque "abuso: tamaño, ráfagas y topes por turno" | |
| Registro auditable de cada propuesta, confirmación, rechazo y bloqueo, sin secretos | cumple | Migración 300 (`kind = 'bloqueo'`); `logBlock` en `ai-chat.ts`; cada prueba de `chatbot-seguridad.test.ts` revisa su bloqueo | |
| Las rutas `/api/ai/*` (Indicadores, bandeja de integraciones) y los escenarios siguen las mismas reglas; escenarios nunca en producción | cumple | `guardedAi` en `ai-chat.ts` y `http/app.ts`; `validarPlan` en `ai-escenarios.ts`; `chatbot-seguridad.test.ts` › "proponer fuera de la lista por /api/ai/propose…", bloque "escenarios: nunca en producción ni con comandos de administración" | Antes un plan de escenarios podía llevar cualquier comando del rol, incluido imprimir (`lpn.print` sale a la impresora real aun dentro de una transacción que se deshace). |

## 7. Lo que está simulado y lo que requiere hardware o personas reales

| Qué | Cómo se simula hoy | Qué haría falta para validarlo |
|---|---|---|
| Pistola RF (keyboard-wedge, Zebra DataWedge, Honeywell) | `escaner.spec.ts` teclea el código con la velocidad de una pistola y comprueba que lo tecleado a mano se rechaza donde se exige escanear | Una terminal Android con DataWedge configurado (sufijo Enter), probando los flujos Recibir, Surtir y Contar con guantes |
| Cámara del celular | Chromium con un video falso que muestra un código (`apps/e2e/scripts/camara-falsa.mjs`); ZXing lee el código que dibuja el sistema | Un iPhone y un Android reales, con luz de almacén y etiquetas impresas (dañadas, curvas, plastificadas) |
| iPhone / Safari | Proyecto `mobile-webkit` (iPhone 14 emulado en WebKit) | Instalar la PWA en un iPhone real: cámara, segundo plano y cola sin señal (los límites de iOS son el riesgo del plan) |
| Terminal RF Android | Proyecto `mobile-chromium` (Pixel 7 emulado) | Una terminal Zebra o Honeywell real con su navegador |
| Pistola con emulador de terminal (modo texto, VT100/VT220) | Cliente SSH de pruebas y cliente telnet con NAWS contra el servidor real (`apps/terminal/test`) | Cada modelo de pistola con su emulador: aceptar la huella, tamaño de pantalla, teclas de función, escáner con Enter y etiqueta GS1-128 |
| Sonido y vibración al escanear | Solo código (`scanner.ts`) | Comprobarlo en dispositivo, con ruido de almacén |
| Escáner USB HID POS y escáner de anillo Bluetooth | Reportes HID armados a mano (`devices.test.ts`); `emitScan` en pruebas | Un escáner en modo HID POS (Chrome, WebHID) y un anillo con servicio serie BLE; confirmar que la lectura entra a la pistola |
| Báscula USB (WebSerial) | `navigator.serial` falso que manda `ST,GS,+0001.250kg` (`equipos-simulado.ts`) | Dos o tres básculas de marcas distintas, en modo continuo y con petición "W" |
| Impresora Zebra | `src/labels/printer-sim.ts` (escucha en 9100 y guarda lo recibido); el ZPL se valida y se dibuja | Imprimir en una Zebra real (203 y 300 dpi) y escanear la etiqueta impresa |
| Equipos por el gateway (báscula, escáneres serie/TCP, RFID, MQTT) | Simuladores de `apps/gateway/src/simulators` por TCP y broker MQTT en memoria; servidor falso de `@almacen/device-sdk/testing` y, para impresora y báscula, el servidor real (`equipos-cable.test.ts`) | Una báscula y un escáner USB-COM reales (Linux y Windows), un lector RFID fijo, un broker Mosquitto con TLS, y el gateway instalado como servicio en una PC de almacén |
| IA y chatbot | `AI_PROVIDER=simulado` (reglas fijas, sin red ni llaves) y un servidor falso compatible con OpenAI en las pruebas | Una llave propia de Anthropic u OpenAI, o Ollama/vLLM local; revisar calidad de respuestas, tiempos en el equipo real y costos (guía en `docs/manuales/chatbot.md`) |
| Piloto en almacén | Simulador por nicho con errores humanos (`pnpm simulate`, `seed:nicho`) | Un almacén real, aunque sea pequeño, durante semanas |
| Docker en macOS y Windows | No se ha probado | Correr `scripts/probar-instalacion.sh` (o sus pasos) en Docker Desktop de macOS (Intel y Apple) y Windows (WSL2) |
| "Alguien ajeno instala en menos de 30 minutos" | El trabajo `instalacion` del CI sigue el README con un script | Una persona que no conozca el proyecto, cronometrada, anotando dónde se atora |
| "Alguien sin capacitación recibe y guarda una tarima en menos de 2 minutos" | Nada automático; los flujos piden 4 escaneos obligatorios | Prueba con tres o cuatro personas de piso, cronometrada, con el celular |
| SFTP de socios EDI | Carpeta local (`pollEdiFolder`) | Montar un SFTP real con rclone o sshfs y recibir un 940 de un socio |
| Webhooks hacia sistemas reales | `fetch` sustituido en la prueba (firma y reintento) | Un ERP o tienda real que verifique la firma |
| Tamaños grandes en celular | Tiempos de consulta y tamaño de respuesta medidos en el servidor (`escalas.test.ts`) | La tienda de 4,000 artículos abierta en un teléfono de gama baja |
| Restauración de un respaldo grande | CI restaura la demo con unos días simulados | Restaurar una base con meses de operación y medir el tiempo |
| Equipos externos en el servidor (escáner de anillo, báscula, RFID, sorter y túnel, luces, voz, robots) | "Equipo de mentira" en `equipos.test.ts`: un cliente HTTP con el token del equipo manda cada evento y recoge y confirma cada orden; `equipos-cable.test.ts` hace lo mismo con el SDK y el gateway reales; robots, PLC, luces y voz con los simuladores del gateway (`automatizacion.md`) | Cada tipo con un equipo real detrás del gateway: tiempos de ida y vuelta, reconexión, etiquetas RFID reales (SGTIN-96 de un proveedor), un sorter o PLC real y una flota VDA 5050 |

---

## 8. Brechas: lo que se cerró en esta rama y lo que queda

### 8.1 Cerradas en esta rama (con prueba)

| Brecha | Cambio | Prueba |
|---|---|---|
| Rendimiento: desde la integración de reglas de almacenaje, cada movimiento pagaba la revisión de grupos aunque no hubiera reglas; a tamaño completo fallaban dos criterios del bench (sección 9) | Camino rápido `orgHasGroupRules` en `src/core/storage-groups.ts`, usado en `src/core/location-rules.ts` | `cumplimiento.test.ts` › "sin restricciones ni matriz se salta la revisión; la primera restricción aplica en el siguiente movimiento"; `reglas.test.ts` sigue en verde |
| Riesgo "instancias sin actualizar": no había aviso de versión nueva | `src/core/version.ts`, `GET /api/version`, aviso en la pantalla Seguridad; solo consulta `UPDATE_CHECK_URL` (https) si quien instala la define | `cumplimiento.test.ts` › "aviso de versión nueva" (4 pruebas) |
| La API de extensiones no tenía versión | `EXTENSION_API_VERSION` y rechazo claro en `registry.extend` | "una extensión escrita para otra versión…" |
| El ejemplo de capa local del manual técnico lanzaba `Error`: quien opera veía "error inesperado" en vez del mensaje | `docs/manual-tecnico.md` y `src/local/index.ts` usan `invalid()` | "una capa local agrega validaciones…" (el mensaje propio llega) |
| Criterio de fase 3 sin prueba directa (ajuste trazable al conteo y al usuario) | — | "el ajuste apunta al plan de conteo…" |
| Criterio de fase 6 sin prueba directa (movimiento ligado al mensaje) | — | "un mensaje de la bandeja que mueve inventario…" |
| Webhooks firmados con reintento sin prueba | — | "si el destino falla se reintenta…" |
| 943, 944, 856 y 846 sin prueba | — | dos pruebas de EDI |
| Criterio de fase 7 probado con administrador, no con supervisor | — | "lo arma, lo guarda y lo descarga en Excel con su propia sesión" |
| Capas de comandos sin prueba directa | — | "una capa local agrega validaciones…" |
| README sin diagramas | `docs/diagramas.md` (cinco diagramas Mermaid) | — (falta enlazarlo desde el README al integrar) |
| Guía para adaptarlo con IA sin prompts de ejemplo | Sección en `CLAUDE.md` (hoy en `docs/ia.md`) | — |
| `docs/seguridad.md` enlazaba `docs/respaldos.md`, que no existe | Enlace al manual de administración y al script de restauración | — |

### 8.2 Pendientes grandes, por prioridad

| Prioridad | Brecha | Por qué importa |
|---|---|---|
| 1 | Validación con personas y equipo real (sección 7) | Son los criterios de terminado de las fases 2, 5 y 8; sin esto, "funciona" significa "funciona en emulador". |
| 1 | Revisar a ojo las capturas de los manuales | Lo pidió el dueño. Se generan en CI y los manuales las enlazan (ola 7); falta comprobar que cada captura muestre lo que dice su texto. |
| 2 | Lectura de las traducciones por hablantes nativos | Pantallas, mensajes del servidor y documentación ya están en seis idiomas, pero ningún hablante nativo los ha leído todavía. |
| 2 | Docker probado en macOS y Windows | Es criterio de la fase 0. Basta correr el script de instalación en las dos plataformas. |
| 2 | Migración de base a base (staging o conexión directa) | El plan la prometía para migrar desde otro WMS o ERP sin pasar por archivos. |
| 2 | Anclar la cabeza de la auditoría fuera del servidor | Un atacante con el usuario dueño de la base puede recalcular la cadena; hoy la referencia confiable es el respaldo inmutable. |
| 2 | Costo de la revisión de grupos cuando sí hay reglas | Con restricciones o matriz activas cada movimiento sigue haciendo varias consultas más (en el bench, unos 35 ms de mediana). Conviene materializar los grupos efectivos por artículo, como ya anotó `docs/procesos/reglas-almacenaje.md`. |
| 3 | Vistas SQL documentadas para BI | Diferenciador "reportes rígidos". |
| 3 | Ola y planeación macro en la cola de trabajos | Hoy cumple el tiempo dentro del comando; con olas de decenas de miles de líneas conviene la cola. |
| 3 | Límite de velocidad por usuario | El plan pedía IP y usuario. |
| 3 | Anomalías que alimenten alertas de seguridad; tiempos de surtido aprendidos | Usos de ML del plan. |
| 3 | `row_version` como control optimista general y fechas en la zona del almacén en todas las pantallas | Convenciones del modelo de datos. |
| 3 | ADR de framework y de hosting gratuito | Entregables de la fase 0. |
| 3 | Banco de pruebas de variantes RF contra datos de demo | Personalización. |
| 3 | Distancias reales ("ubicación más cercana") con coordenadas | Asignación y acomodo; también lo piden las reglas de segregación en metros. |

---

## 9. Rendimiento medido en esta máquina

`pnpm bench` a tamaño completo (base propia `almacen_bench_cumplimiento`),
el 19 de diciembre de 2026. Los criterios son los del plan.

Primera corrida, sobre la base (`c56a973`), con otros agentes usando la
misma máquina y la misma base de datos:

| Prueba | Resultado | Criterio | Cumple |
|---|---|---|---|
| 10,000 movimientos simultáneos (50 a la vez) | 21.0 s, 476 por segundo | saldos = suma de movimientos, sin negativos | sí |
| Respuesta de un comando de RF (`inventory.move`) | mediana 103 ms, p95 137 ms | mediana < 100 ms con 50 a la vez | **no** |
| Ola de 2,000 líneas (planear y liberar) | 7.9 s, 0 pedidos con faltante | menos de 30 s y sin faltantes | sí |
| 50,000 artículos con 3% de errores (ensayo) | 117.0 s, 1,500 errores reportados | reporta cada error y no escribe nada | sí |
| 100,000 filas de saldos iniciales (ensayo) | 634.2 s (158 filas por segundo) | todas validadas en menos de 10 minutos | **no** |

**Por qué fallaba.** Se corrió la versión corta del bench (`BENCH_SCALE=0.1`)
sobre cada integración de la segunda ola, en copias aparte y en las mismas
condiciones:

| Commit | Qué integró | Mediana RF | Filas por segundo (ensayo) |
|---|---|---|---|
| `28560e6` | base de la segunda ola | 65 a 87 ms | 268 a 284 |
| `ae5893b` | ajuste del bench | 72 ms | 233 |
| `acffb76` | reglas de almacenaje | 104 ms | 139 |
| `558e547` | reglas propias | 97 ms | 173 |
| `fcdc46c` | contenedores | 121 ms | 184 |
| `cd76052` | administración | 110 ms | 172 |
| `c56a973` | nichos (base de esta rama) | 103 a 138 ms | 162 a 181 |

El salto está en `acffb76`. Al saltar solo la revisión de grupos de
almacenamiento (un experimento, no un cambio) la mediana volvió a 71 a 74 ms y
el ensayo a 264 filas por segundo. Esa revisión corría en cada movimiento
aunque la organización no tuviera ningún grupo ni regla: un ajuste multinivel y
tres o cuatro consultas más. Esta rama agregó un camino rápido
(`orgHasGroupRules`): si no hay restricciones ni matriz activas, ninguna regla
de grupos puede bloquear y se salta. Cuando sí hay reglas, la revisión corre
igual que antes (queda como pendiente de prioridad 2 en la sección 8.2).

Corrida final, con el camino rápido, a tamaño completo:

| Prueba | Resultado | Criterio | Cumple |
|---|---|---|---|
| 10,000 movimientos simultáneos (50 a la vez) | 17.0 s, 589 por segundo | saldos = suma de movimientos, sin negativos | sí |
| Respuesta de un comando de RF (`inventory.move`) | mediana 83 ms, p95 117 ms | mediana < 100 ms con 50 a la vez | sí |
| Ola de 2,000 líneas (planear y liberar) | 7.5 s, 0 pedidos con faltante | menos de 30 s y sin faltantes | sí |
| 50,000 artículos con 3% de errores (ensayo) | 95.8 s, 1,500 errores reportados | reporta cada error y no escribe nada | sí |
| 100,000 filas de saldos iniciales (ensayo) | 362.0 s (276 filas por segundo) | todas validadas en menos de 10 minutos | sí |

Los números dependen de la máquina y de su carga; el trabajo `rendimiento`
del CI es la referencia. El margen del criterio de 100 ms es corto: conviene
vigilarlo en cada integración que agregue revisiones a `applyMovement`.

**¿Rust en las rutas calientes? (ola 4).** Se midió si portar a Rust el núcleo
de mover ayuda, con un prototipo en `native/` y una prueba de paridad que exige
que cada variante deje la base igual que el comando normal (`native/bench/paridad.ts`:
309 casos, cuatro variantes, todas iguales). Con 50 a la vez, en esta máquina:

| Variante | Viajes por movimiento | Movimientos/s | Mediana | CPU Node o Rust | CPU Postgres |
|---|---|---|---|---|---|
| `inventory.move` actual | 12 | 532 | 90 ms | 1.41 ms | 3.02 ms |
| Mismo caso en TypeScript, 2 viajes | 2 | 914 | 52 ms | 0.60 ms | 2.38 ms |
| Mismo caso en Rust, 2 viajes | 2 | 1,457 | 31 ms | 0.10 ms | 2.10 ms |
| Una función PL/pgSQL, llamada desde Node | 1 | 1,554 | 26 ms | 0.10 ms | 1.88 ms |
| Una función PL/pgSQL, llamada desde Rust | 1 | 1,705 | 24 ms | 0.04 ms | 1.79 ms |

Lo que pesa son los viajes a la base, no el lenguaje: con un solo viaje Node y
Rust quedan dentro del ruido y el límite pasa a ser Postgres. La decisión
(no portar a Rust; el siguiente paso es un camino rápido de un viaje con
respaldo en el comando normal) está en el
[ADR 0009](adr/0009-rust-rutas-calientes.md).

**Camino rápido de mover conectado (ola 6).** La función ya es la migración 200
(`wms.mover_rapido`) y la llama el handler de `inventory.move` dentro del bus;
lo que no es el caso común sigue por `applyMovement` sin efectos a medias. Se
apaga por almacén con `inventory.move_fast_path`. Lo cuidan dos pruebas del
servidor: `test/mover-paridad.test.ts` (dos copias de la base, 360 pasos, la
base debe quedar idéntica con y sin camino rápido) y `test/mover-guardia.test.ts`
(falla si cambia una validación de mover en TypeScript sin declararla en
`core/mover-rapido-reglas.ts`). Con 50 a la vez, en esta máquina: de 615 a 925
movimientos por segundo, mediana de 78 a 51 ms, de 12 a 6 idas y vueltas
(manual técnico, sección 15.2). La asignación de surtido hace
22.8 viajes por línea, casi todos al resolver ajustes multinivel; se recomienda
resolverlos una vez por artículo en TypeScript.

---

## 10. Archivos que tocó esta rama

- Nuevos: `apps/server/src/core/version.ts`, `apps/server/test/cumplimiento.test.ts`,
  `docs/cumplimiento.md`, `docs/diagramas.md` y `docs/procesos/README.md`.
- Cambiados (pocas líneas): `apps/server/src/core/location-rules.ts` y
  `apps/server/src/core/storage-groups.ts` (camino rápido de grupos),
  `apps/server/src/http/app.ts` (ruta `/api/version`),
  `apps/server/src/index.ts` (revisión diaria si hay `UPDATE_CHECK_URL`),
  `apps/server/src/core/registry.ts` (`EXTENSION_API_VERSION`),
  `apps/server/src/local/index.ts` (ejemplo), `apps/web/src/pages/Admin.tsx`
  (aviso en Seguridad), `docs/manual-tecnico.md` (ejemplo de capa local),
  `docs/seguridad.md` (enlace y punto 8 de la guía), `CLAUDE.md` (prompts),
  `.env.example` (`UPDATE_CHECK_URL`).
- Sin migraciones nuevas. No se regeneró `docs/openapi.json` ni `docs/MAPA.md`
  (no cambió ningún comando ni consulta: `/api/version` es una ruta HTTP).
