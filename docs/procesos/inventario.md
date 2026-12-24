# Control de inventario: conteos, ajustes, estados, retenciones, traspasos y reabasto

Este documento describe los procesos de control de inventario que un almacén real necesita, cómo se
comportan cuando algo sale mal en piso y qué cubre almacen-abierto. Está escrito desde la experiencia
de implementación: lo que importa no es el camino feliz sino qué pasa cuando el conteo no cuadra, el
camión llega incompleto o alguien capturó mal.

Principio que atraviesa todo el bloque: **un error humano se corrige sin terminar como faltante y todo
queda auditado**. Nada se borra; se revierte con un movimiento ligado al original, se libera, se
cierra o se archiva.

## 1. Catálogo de procesos

### 1.1 Conteo físico total (inventario de fin de año o de zona)

- **Qué es:** contar todas las ubicaciones de un almacén o de algunas zonas con la operación detenida.
- **Quién:** supervisión prepara y cierra; operación cuenta; otra persona aprueba diferencias grandes.
- **Variantes:** almacén completo o por zonas; ciego (lo normal) o con cantidad a la vista.
- **Pasos:** terminar o cancelar el trabajo abierto (surtido, acomodo, reabasto) → congelar ubicaciones →
  contar (incluidas las vacías) → reconteo de diferencias → aplicar o rechazar diferencias → cerrar y descongelar.
- **Excepciones:**
  - Hay trabajo abierto en las ubicaciones a congelar → no se congela sin confirmación explícita.
  - Alguien intenta mover, recibir o surtir en una ubicación congelada → la base de datos lo impide con
    un mensaje claro (solo pasan los ajustes del propio inventario).
  - Dos inventarios físicos sobre las mismas ubicaciones → no se permite.
  - Quedan ubicaciones sin contar al cerrar → se rechaza el cierre salvo confirmación; las no contadas
    quedan listadas en la auditoría.
  - Quedan diferencias sin decidir → no se cierra.
  - Se pospone el inventario → se cancela: se cancelan tareas, se descartan diferencias sin aplicar y se descongela.
- **Configura:** zonas, ciego/visible, tolerancias de reconteo y umbrales de aprobación (ver 1.6).

### 1.2 Conteo cíclico por programa ABC

- **Qué es:** contar cada artículo con una frecuencia según su clase: A (alto movimiento) más seguido, C menos.
- **Quién:** supervisión define el programa; el sistema genera los conteos del día; operación cuenta.
- **Variantes:** por ubicaciones, zona, artículos o clase; límite de ubicaciones por día.
- **Excepciones:**
  - Programa mal definido (A menos frecuente que B) → se rechaza.
  - Generar dos veces el mismo día → no duplica.
  - Más vencidos que capacidad diaria → se toma el límite; lo demás sigue vencido y entra después.
  - Artículo nunca contado → toca de inmediato.
- **Configura:** días por clase, ventana para calcular ABC, máximo de ubicaciones por día, ciego.

### 1.3 Conteo disparado por evento

- **Eventos:** ubicación vacía al surtir, saldo en cero, saldo bajo el mínimo, diferencia en surtido
  (faltante), sobrante en un traspaso, y a pedido de supervisión.
- **Excepciones:** ya hay un conteo abierto en la ubicación → no duplica; el evento está apagado para ese
  almacén o zona → no se crea; conteos sueltos (los que crea un faltante en surtido) se cuelgan del plan
  de eventos del día para poder registrarse.
- **Configura:** qué eventos están activos por organización, almacén o zona.

### 1.4 Conteo ciego o con cantidad a la vista, y reconteo

- Ciego: quien cuenta no ve lo que dice el sistema (evita "contar para que cuadre").
- Con cantidad a la vista: más rápido para verificaciones; el resultado regresa sistema y diferencia.
- **Reconteo:** si la diferencia pasa la tolerancia (unidades o valor), se pide reconteo ciego
  **por otra persona**. Si el reconteo sigue con diferencia, queda para decisión de supervisión.
- **Excepciones:** quien contó primero intenta recontar → se rechaza (configurable); artículo con lote
  contado sin lote → se rechaza; aparece un lote que el sistema no conocía → se registra.

### 1.5 Exactitud de inventario (IRA)

- **IRA por renglones:** renglones exactos (dentro de tolerancia %) entre renglones contados.
- **Exactitud en unidades y en valor:** 1 − Σ|diferencia| / Σ sistema.
- Por almacén, zona o persona que contó, en el periodo elegido. Solo cuenta el resultado final de cada
  conteo (el primer intento que pidió reconteo no se cuenta dos veces).

### 1.6 Aprobación de diferencias y ajustes por cantidad y valor

- **Nivel 1:** si la diferencia pasa el umbral en unidades o en valor (costo unitario × unidades),
  otra persona con permiso del comando aprueba.
- **Nivel 2:** arriba de un segundo umbral, quien aprueba necesita además el permiso
  `approval.high_value` (por ejemplo gerencia). Si aprueba alguien sin ese permiso, nada se ejecuta y la
  solicitud sigue pendiente.
- **Rechazar:** la diferencia se descarta (el sistema se queda igual) con nota, opcionalmente con reconteo.
- **Configura (multinivel):** costo unitario (artículo, clase, dueño), umbrales en unidades y valor de
  ambos niveles (organización, almacén, clase, artículo).

### 1.7 Ajustes de inventario y su reversa

- **Catálogo de motivos** por organización o por almacén (el del almacén sustituye): cada motivo dice su
  categoría (merma, daño, hallazgo, error humano, diferencia de conteo, operativo), si solo suma, solo
  resta o ambas, y si siempre requiere aprobación.
- **Excepciones:** motivo de salida usado para sumar → se rechaza; motivo fuera del catálogo cuando el
  almacén lo exige → se rechaza; texto libre sin categoría → se pide la categoría.
- **Reversa de un ajuste mal hecho:** `movement.correct` revierte el movimiento original (y opcionalmente
  registra el correcto). El reporte de ajustes marca el par y **no lo cuenta en la merma neta**, así un
  error de captura no aparece como faltante.

### 1.8 Estados de inventario

- Estados: disponible, cuarentena, dañado, retenido, **en inspección**.
- Cambio de estado en su lugar, con motivo, auditado. Regresar a disponible lo hace **otra persona**
  distinta a quien bloqueó (configurable).

### 1.9 Retenciones

- Por lote, artículo (opcionalmente de un dueño), dueño o ubicación, en un almacén o en todos.
- Lo retenido **no se asigna a pedidos ni se usa como origen de reabasto**, incluido lo que llegue después
  de la retención (la regla vive en la base: `wms.stock_on_hold`).
- **Excepciones:** retener lo que ya estaba asignado → se avisa cuánto y dónde (no se desasigna solo);
  retención duplicada → se rechaza; liberar quien la puso → se rechaza (cuatro ojos, también en la base).
- `lot.hold` / `lot.release` son retenciones de tipo lote.

### 1.10 Traspasos entre almacenes

- **Flujo:** orden de traspaso → envío desde origen a la ubicación de **tránsito** del origen (un LPN por
  traspaso, visible en el inventario) → recepción en destino contra la orden → cierre con diferencias explicadas.
- **Excepciones:**
  - Recibir antes de enviar, o enviar de más contra la línea → se rechaza.
  - Llega menos: al cerrar se explica como **pérdida en tránsito** (merma, con aprobación por valor) o
    **regreso a origen** (vuelve a una ubicación del origen).
  - Llega dañado → entra a destino con estado dañado y queda en la línea.
  - Llega de más → entra como hallazgo en destino, queda en la línea y **se pide contar la ubicación de
    origen** (casi siempre es un error de captura allá).
  - Llega un artículo que no viene en el traspaso → se rechaza con la indicación de registrarlo como hallazgo.
  - Cancelar un traspaso ya enviado → no; se cierra explicando.
- **Quién:** origen envía; destino recibe desde RF ("Recibir traspaso"); supervisión cierra.

### 1.11 Cambios administrativos

- **Cambio de dueño (3PL):** traspasa inventario de un cliente a otro sin moverlo; siempre con aprobación;
  exige que el artículo exista en el catálogo del nuevo dueño; conserva lote y caducidad.
- **Atributos de lote:** corrige caducidad o fabricación con antes/después en auditoría; un artículo con
  control de caducidad no puede quedar sin fecha; la fabricación no puede ser posterior a la caducidad.
- **LPN:** re-etiquetar (código nuevo, mismo contenido), dividir (incluye paletizar inventario suelto),
  unir (no si hay unidades asignadas).
- **Consolidación:** sugerencias de ubicaciones de almacenaje medio vacías con el mismo artículo, lote y
  dueño, y tarea de movimiento que se confirma en RF.

### 1.12 Reabasto de ubicaciones de surtido

- **Min/max** (ya existía) con dos mejoras: si la ubicación está vacía la tarea sale **urgente**; con
  **caja completa** la cantidad se redondea a cajas.
- **Urgente a pedido:** `replenish.urgent` para una ubicación (por ejemplo al quedar vacía al surtir); sube
  la prioridad de lo que ya estaba en camino en vez de duplicar.
- **Excepciones:** sin origen con saldo → se reporta y se emite el evento `replenish.no_source`; el origen
  no tenía lo esperado al confirmar (`replenish.short`) → se mueve lo que hay, se pide conteo del origen y
  se busca otro origen; lo retenido, lo que está en conteo y lo congelado nunca es origen.

## 2. Fuentes públicas consultadas

Solo para entender los procesos; no se copió texto, pantallas ni código.

1. NetSuite, *Using inventory control software for cycle counting*: frecuencias ABC, conteos por evento
   (bajo umbral, faltante en surtido) y fórmulas de IRA. https://www.netsuite.com/portal/resource/articles/inventory-management/using-inventory-control-software-for-cycle-counting.shtml
2. Infor WMS, *Using inventory holds*: retenciones por ubicación y su efecto en la asignación.
   https://docs.infor.com/wms/2026.x/en-us/wmsolh/xgr1612893982995.html
3. Infor, *Transfer exception receipts*: faltantes, sobrantes y dañados al recibir un traspaso.
   https://docs.infor.com/sxe/2021.x/en-us/sxolh/fcx1503926159209.html
4. SAP Help, *Stock transfer between plants in two steps*: inventario en tránsito visible entre salida y entrada.
   https://help.sap.com/doc/0065bd534f22b44ce10000000a174cb4/2.6/en-US/c1d5bb53707db44ce10000000a174cb4.html
5. Microsoft Learn, *Perform quarantine management*: inventario bloqueado por calidad y su liberación.
   https://learn.microsoft.com/en-us/training/modules/configure-work-quality-control-dyn365-supply-chain-mgmt/6-quarantine
6. Microsoft Learn, *Replenishment overview*: min/max, por demanda de ola, inmediato y unidad de reabasto.
   https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/replenishment
7. AccountingTools, *Inventory count procedure*: preparación, congelar movimientos, equipos de conteo y conciliación.
   https://www.accountingtools.com/articles/inventory-count-procedure

## 3. Matriz de brechas

Estado **antes** contra la rama base (commit 4703d90) y **después** de este bloque. Las pruebas están en
`apps/server/test/inventario.test.ts` (salvo donde se indica).

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Conteo cíclico por ubicación, zona, artículo, ABC | cumple | cumple | `count.plan_create`; counts.test |
| Conteo ciego | cumple | cumple | counts.test |
| Conteo con cantidad a la vista | parcial (solo al terminar) | cumple (antes de contar y al terminar) | `view.count_task`, prueba "cantidad a la vista" |
| Reconteo cuando pasa tolerancia en unidades | cumple | cumple | counts.test |
| Reconteo por tolerancia en valor | falta | cumple | `count.recount_tolerance_value` |
| Reconteo por **otra persona** | falta | cumple (configurable) | counts.test, prueba "reconteo por la misma persona" |
| Programa ABC con frecuencias y calendario | falta | cumple | `count.program_set`, `count.program_generate`, `view.count_calendar` |
| Generar dos veces el mismo día | — | no duplica | prueba "programa" |
| Límite diario de ubicaciones | falta | cumple | prueba "programa" |
| Inventario físico con operación detenida | falta | cumple | `count.physical_start`, trigger `count_freeze` |
| Mover/ajustar en ubicación congelada | falta (no existía congelar) | bloqueado en la base | prueba "inventario físico" |
| Congelar con trabajo abierto | — | rechazado salvo confirmación | prueba "inventario físico" |
| Cerrar con ubicaciones sin contar o diferencias pendientes | falta | rechazado / confirmación | `count.plan_close` |
| Cancelar un conteo y descongelar | falta | cumple | `count.plan_cancel` |
| Conteo por evento (vacía al surtir, saldo cero, bajo mínimo) | falta | cumple | `count.trigger`, `count.scan_triggers` |
| Conteo creado por faltante en surtido (sin plan) | **falla**: no se podía registrar (plan obligatorio) | cumple | prueba "conteo suelto" |
| Evento apagado por configuración | — | cumple | `count.event_triggers` |
| Aprobación de diferencias por cantidad | cumple (total del plan) | cumple (por renglón o total) | `count.apply_variances` con `resultIds` |
| Aprobación por valor | falta | cumple | prueba "valor del ajuste" |
| Aprobación nivel 2 (`approval.high_value`) | falta | cumple | pruebas de nivel 2 en ajuste y conteo |
| Rechazar diferencia (con reconteo) | falta | cumple | `count.reject_variances` |
| IRA por zona y persona, en unidades y valor | parcial (KPI global) | cumple | `view.count_accuracy` |
| Catálogo de motivos por nivel | falta (texto libre) | cumple | `inventory.reason_set`, `view.adjust_reasons` |
| Motivo con dirección y aprobación obligatoria | falta | cumple | prueba "motivo" |
| Exigir catálogo por almacén | falta | cumple | `inventory.require_reason_catalog` |
| Reversa de ajuste mal hecho sin merma neta | parcial (se revertía, el reporte lo contaba) | cumple | `view.adjustments` (`netByCategory`) |
| Estado "en inspección" | falta | cumple | migración 070, prueba de estados |
| Liberar estado bloqueado por otra persona | falta | cumple (configurable) | prueba de estados |
| Retención por lote | parcial (sin cuatro ojos) | cumple | `lot.hold` / `lot.release` |
| Retención por artículo, dueño, ubicación | falta | cumple | `inventory.hold_place` |
| Lo retenido nunca se asigna (incluso lo que llega después) | parcial (solo lote) | cumple | prueba "retenido por artículo" |
| Lo retenido no es origen de reabasto | parcial (solo lote) | cumple | `replenish.ts` |
| Aviso de retención sobre lo ya asignado | falta | cumple | prueba "retención por lote" |
| Traspaso: orden, envío, tránsito visible | falta | cumple | `inventory.transfer_*`, prueba "traspasos" |
| Traspaso: faltante (pérdida con aprobación / regreso a origen) | falta | cumple | prueba "traspasos" |
| Traspaso: dañado, sobrante, artículo ajeno | falta | cumple | prueba "traspasos" |
| Traspaso: sobrante pide contar origen | falta | cumple | prueba "traspasos" |
| Cambio de dueño con aprobación | falta | cumple | `inventory.owner_change` |
| Corrección de caducidad auditada | falta | cumple | `inventory.lot_update` |
| Re-etiquetar, dividir (paletizar), unir LPN | falta | cumple | `inventory.lpn_*` |
| Consolidar ubicaciones medio vacías | falta | cumple | `view.consolidation`, `inventory.consolidation_task` |
| Reabasto min/max | cumple | cumple | counts.test |
| Reabasto urgente (slot vacío / a pedido) | falta | cumple | `replenish.urgent`, prioridad 5 |
| Reabasto por caja completa | falta | cumple | `case_qty` |
| Reabasto sin origen | falta (silencioso) | cumple (lista + evento) | `noSource`, `replenish.no_source` |
| Origen sin saldo al confirmar | falta | cumple | `replenish.short` |
| Pantalla de supervisión | falta | cumple | `/control` (`Control.tsx`) |
| RF: contar / reconteo | cumple / parcial | cumple (muestra motivo, reconteo y sistema si no es ciego) | `RfRunner.tsx` |
| RF: recibir traspaso | falta | cumple | flujo `transfer_receive` en `ui.ts` |
| RF: origen sin saldo en reabasto | falta | cumple | botón en `RfRunner.tsx` |

## 4. Configuración nueva (multinivel)

| Ajuste | Por defecto | Niveles |
|---|---|---|
| `inventory.unit_cost` | 0 | org, dueño, clase, artículo |
| `inventory.adjust_approval_threshold_value` | 10,000 | org, almacén, clase, artículo |
| `inventory.high_approval_threshold_units` / `_value` | 500 / 100,000 | org, almacén, clase, artículo |
| `inventory.require_reason_catalog` | no | org, almacén |
| `inventory.release_requires_other_person` | sí | org, almacén |
| `count.recount_by_other_person` | sí | org, almacén, zona |
| `count.recount_tolerance_value` | 0 (apagado) | org, almacén, clase, artículo |
| `count.event_triggers` | todos menos manual | org, almacén, zona |
| `count.accuracy_tolerance_pct` | 0 | org, almacén, clase, artículo |

## 5. Pendiente para otra pasada (dicho con honestidad)

- **Disparo automático en tiempo real:** los conteos por evento se crean con `count.trigger` (que puede
  llamar quien quiera) o con el barrido `count.scan_triggers`; falta programarlo como trabajo periódico
  en la cola y llamarlo desde `pick.confirm` al vaciar una ubicación (outbound.ts es de otro bloque).
- **Reabasto urgente desde surtido:** existe `replenish.urgent`, pero `pick.confirm` todavía no lo llama
  solo al vaciar el slot. Falta también el reabasto **por demanda de ola** con cajas completas (hoy la
  ola usa lo que hay; el min/max no mira la demanda liberada).
- **Conteo de saldos con serie, LPN o estados distintos de disponible:** `count.submit` solo compara lo
  disponible sin serie ni LPN. Un físico no ajusta cuarentena, dañado ni tarimas con LPN.
- **Congelado y asignación:** mientras un físico está abierto y la ubicación ya se contó, la asignación
  podría reservar ahí (la reserva no es movimiento); el surtido fallará hasta cerrar. Conviene excluir
  ubicaciones de planes congelados en `allocateOrder`.
- **Retenciones sobre lo ya asignado:** se avisa, pero no hay comando para desasignar en bloque.
- **Reconteo por otra persona en la lista de tareas:** se valida al registrar; `view.my_tasks`
  (tasks.ts) todavía muestra el reconteo a quien contó primero.
- **Costo unitario:** vive como ajuste multinivel `inventory.unit_cost`. Si el catálogo de artículos
  gana un campo de costo, conviene leerlo de ahí primero.
- **Permisos:** operación puede recibir traspasos y reportar origen sin saldo; paletizar y dividir LPN
  quedaron para supervisión. El permiso `approval.high_value` no está en ningún rol base salvo admin
  (`*`); hay que dárselo a quien corresponda.
- **Etiqueta del LPN re-etiquetado:** el cambio de código no imprime la etiqueta nueva.
