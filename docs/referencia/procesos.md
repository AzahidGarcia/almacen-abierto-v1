# Procesos del sistema (referencia generada)

<!-- GENERADO con "pnpm docs:generate". No lo edites a mano: el CI revisa que esté al día. -->

Estos son los procesos de fábrica: los que valen mientras una organización no publique otra versión
con el diseñador (pestaña "Procesos del sistema"). Cada etapa usa comandos que ya existen; desde el
diseñador no se programa lógica.

Cómo leer el diagrama: las cajas son etapas en orden (punteadas las opcionales, grises las apagadas),
los hexágonos son disparadores automáticos y los paralelogramos son los eventos que salen a otros sistemas.

La columna **Efecto** dice qué cambia de verdad al publicar y qué solo documenta. Con efecto real hoy:

- Recepción: etapa "Inspección de calidad" (se lee en `modules/inbound-core.ts, qaPolicyFor`).
- Recepción: disparador "Acomodo listo al recibir" (se lee en `modules/inbound-core.ts, createPutawayTask`).
- Acomodo: etapa "Llevar a zona intermedia (dos pasos)" (se lee en `modules/inbound-core.ts, createPutawayTask`).
- Conteo cíclico: disparador "Ubicación vacía al surtir" (se lee en `modules/counts.ts, triggerCount`).
- Conteo cíclico: disparador "Saldo en cero" (se lee en `modules/counts.ts, triggerCount`).
- Conteo cíclico: disparador "Diferencia al surtir o reabastecer" (se lee en `modules/counts.ts, triggerCount`).
- Conteo cíclico: disparador "Saldo bajo el mínimo" (se lee en `modules/counts.ts, triggerCount`).
- Surtido y embarque: etapa "Sello al cerrar la carga" (se lee en `modules/loads.ts, load.close`).
- Surtido y embarque: disparador "Etiqueta al cerrar la caja" (se lee en `modules/devices-core.ts, printOnPackClose`).
- Devoluciones: etapa "Inspeccionar" (se lee en `modules/returns.ts, rma.receive_line`).

Ver el [manual técnico](../manuales/tecnico/estandar.md) (sección del diseñador) y [cumplimiento](../cumplimiento.md).

| Proceso | Id | Etapas | Disparadores | Eventos |
|---|---|---|---|---|
| [Recepción](#proceso-recepcion) | `recepcion` | 8 | 2 | 7 |
| [Acomodo](#proceso-acomodo) | `acomodo` | 4 | 1 | 3 |
| [Conteo cíclico](#proceso-conteo-ciclico) | `conteo_ciclico` | 5 | 4 | 2 |
| [Surtido y embarque](#proceso-surtido-embarque) | `surtido_embarque` | 9 | 2 | 7 |
| [Reabasto](#proceso-reabasto) | `reabasto` | 5 | 1 | 2 |
| [Devoluciones](#proceso-devoluciones) | `devoluciones` | 5 | 0 | 6 |
| [Traspasos](#proceso-traspasos) | `traspasos` | 4 | 1 | 3 |
| [Integraciones y eventos](#proceso-integraciones) | `integraciones` | 5 | 1 | 4 |

<a id="proceso-recepcion"></a>

## Recepción (`recepcion`)

Desde la cita del camión hasta cerrar la recepción (modules/inbound.ts, inbound-core.ts e inbound-quality.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Cita de andén | `dock.schedule` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 2 | Aviso de llegada (ASN u orden de compra) | `asn.create` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 3 | Abrir recepción en andén | `receipt.open` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 4 | Recibir líneas | `receipt.receive_line`, `receipt.receive_lpn`, `receipt.receive_unknown`, `receipt.refuse` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 5 | Etiquetar tarima (LPN) | `lpn.create`, `lpn.print` | opcional | activa | operator |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 6 | Inspección de calidad | `receipt.inspection_decide`, `receipt.return_to_vendor` | opcional | activa | supervisor |  | Efecto real: activa, el ajuste inbound.qa_inspection decide los detalles. |
| 7 | Cerrar recepción | `receipt.close` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 8 | Resolver diferencias | `receipt.resolve_discrepancy`, `asn.close_short` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Acomodo listo al recibir | Recibir líneas | Tareas de acomodo listas para trabajar en cuanto se recibe | encendido | Efecto real: encendido, el ajuste inbound.putaway_release decide los detalles. |
| Ofrecer cross-dock | Recibir líneas | Si un pedido espera lo recibido, se ofrece mandarlo directo a preparación | encendido | Solo documenta. Lo decide el ajuste inbound.crossdock_mode. |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `asn.created` | Aviso de llegada (ASN u orden de compra) | webhooks suscritos (si hay) |
| `receipt.arrival_exception` | Abrir recepción en andén | webhooks suscritos (si hay) |
| `receipt.discrepancy` | Recibir líneas | webhooks suscritos (si hay) |
| `inspection.created` | Recibir líneas | webhooks suscritos (si hay) |
| `inspection.decided` | Inspección de calidad | webhooks suscritos (si hay) |
| `receipt.closed` | Cerrar recepción | webhooks suscritos (si hay) |
| `asn.discrepancies` | Cerrar recepción | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Recepción"])
  e0["1. Cita de andén<br/>dock.schedule<br/>opcional, rol supervisor"]
  e1["2. Aviso de llegada (ASN u orden de compra)<br/>asn.create<br/>opcional, rol supervisor"]
  e2["3. Abrir recepción en andén<br/>receipt.open<br/>obligatoria, rol operator"]
  e3["4. Recibir líneas<br/>receipt.receive_line, receipt.receive_lpn, receipt.receive_unknown, receipt.refuse<br/>obligatoria, rol operator"]
  e4["5. Etiquetar tarima (LPN)<br/>lpn.create, lpn.print<br/>opcional, rol operator"]
  e5["6. Inspección de calidad<br/>receipt.inspection_decide, receipt.return_to_vendor<br/>opcional, rol supervisor"]
  e6["7. Cerrar recepción<br/>receipt.close<br/>obligatoria, rol operator"]
  e7["8. Resolver diferencias<br/>receipt.resolve_discrepancy, asn.close_short<br/>opcional, rol supervisor"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> fin
  d0{{"Acomodo listo al recibir<br/>Tareas de acomodo listas para trabajar en cuanto se recibe"}}
  e3 -.->|dispara| d0
  d1{{"Ofrecer cross-dock<br/>Si un pedido espera lo recibido, se ofrece mandarlo directo a preparación"}}
  e3 -.->|dispara| d1
  v0[/"asn.created"/]
  e1 -.->|evento| v0
  v1[/"receipt.arrival_exception"/]
  e2 -.->|evento| v1
  v2[/"receipt.discrepancy"/]
  e3 -.->|evento| v2
  v3[/"inspection.created"/]
  e3 -.->|evento| v3
  v4[/"inspection.decided"/]
  e5 -.->|evento| v4
  v5[/"receipt.closed"/]
  e6 -.->|evento| v5
  v6[/"asn.discrepancies"/]
  e6 -.->|evento| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4,e5,e7 opcional
```

<a id="proceso-acomodo"></a>

## Acomodo (`acomodo`)

De la zona de recibo a la ubicación de almacenaje (modules/inbound-putaway.ts y core/putaway-rules.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Vista previa y liberación | `receipt.release_putaway` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 2 | Llevar a zona intermedia (dos pasos) | `putaway.confirm` | opcional | activa | operator |  | Efecto real: activa, el ajuste inbound.putaway_two_step decide los detalles. |
| 3 | Confirmar en la ubicación | `putaway.confirm`, `putaway.confirm_lpn` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 4 | Ubicación llena o pausa | `putaway.report_full`, `putaway.pause` | opcional | activa | operator |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Tarea al destino final | Llevar a zona intermedia (dos pasos) | Al dejarlo en la zona intermedia se crea la tarea a la ubicación final | encendido | Solo documenta. Es parte del acomodo en dos pasos: se apaga junto con esa etapa. |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `putaway.released` | Vista previa y liberación | webhooks suscritos (si hay) |
| `putaway.overflow` | Confirmar en la ubicación | webhooks suscritos (si hay) |
| `putaway.no_location` | Ubicación llena o pausa | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Acomodo"])
  e0["1. Vista previa y liberación<br/>receipt.release_putaway<br/>opcional, rol supervisor"]
  e1["2. Llevar a zona intermedia (dos pasos)<br/>putaway.confirm<br/>opcional, rol operator"]
  e2["3. Confirmar en la ubicación<br/>putaway.confirm, putaway.confirm_lpn<br/>obligatoria, rol operator"]
  e3["4. Ubicación llena o pausa<br/>putaway.report_full, putaway.pause<br/>opcional, rol operator"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Tarea al destino final<br/>Al dejarlo en la zona intermedia se crea la tarea a la ubicación final"}}
  e1 -.->|dispara| d0
  v0[/"putaway.released"/]
  e0 -.->|evento| v0
  v1[/"putaway.overflow"/]
  e2 -.->|evento| v1
  v2[/"putaway.no_location"/]
  e3 -.->|evento| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e3 opcional
```

<a id="proceso-conteo-ciclico"></a>

## Conteo cíclico (`conteo_ciclico`)

Conteos programados (ABC, por zona o artículo) y disparados por eventos, con revisión de diferencias (modules/counts.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Programar conteos | `count.program_set`, `count.program_generate`, `count.plan_create` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 2 | Conteos por evento | `count.trigger`, `count.scan_triggers` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 3 | Contar | `count.submit` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 4 | Revisar y aplicar diferencias | `count.apply_variances`, `count.reject_variances` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 5 | Cerrar el plan | `count.plan_close` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Ubicación vacía al surtir | Conteos por evento | Conteo de la ubicación (empty_on_pick) | encendido | Efecto real: encendido, el ajuste count.event_triggers decide los detalles. |
| Saldo en cero | Conteos por evento | Conteo de la ubicación (zero_balance) | encendido | Efecto real: encendido, el ajuste count.event_triggers decide los detalles. |
| Diferencia al surtir o reabastecer | Conteos por evento | Conteo de la ubicación (pick_variance) | encendido | Efecto real: encendido, el ajuste count.event_triggers decide los detalles. |
| Saldo bajo el mínimo | Conteos por evento | Conteo de la ubicación (below_min) | encendido | Efecto real: encendido, el ajuste count.event_triggers decide los detalles. |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `count.triggered` | Conteos por evento | webhooks suscritos (si hay) |
| `inventory.moved` | Revisar y aplicar diferencias | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Conteo cíclico"])
  e0["1. Programar conteos<br/>count.program_set, count.program_generate, count.plan_create<br/>opcional, rol supervisor"]
  e1["2. Conteos por evento<br/>count.trigger, count.scan_triggers<br/>opcional, rol supervisor"]
  e2["3. Contar<br/>count.submit<br/>obligatoria, rol operator"]
  e3["4. Revisar y aplicar diferencias<br/>count.apply_variances, count.reject_variances<br/>obligatoria, rol supervisor"]
  e4["5. Cerrar el plan<br/>count.plan_close<br/>opcional, rol supervisor"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Ubicación vacía al surtir<br/>Conteo de la ubicación (empty_on_pick)"}}
  e1 -.->|dispara| d0
  d1{{"Saldo en cero<br/>Conteo de la ubicación (zero_balance)"}}
  e1 -.->|dispara| d1
  d2{{"Diferencia al surtir o reabastecer<br/>Conteo de la ubicación (pick_variance)"}}
  e1 -.->|dispara| d2
  d3{{"Saldo bajo el mínimo<br/>Conteo de la ubicación (below_min)"}}
  e1 -.->|dispara| d3
  v0[/"count.triggered"/]
  e1 -.->|evento| v0
  v1[/"inventory.moved"/]
  e3 -.->|evento| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e1,e4 opcional
```

<a id="proceso-surtido-embarque"></a>

## Surtido y embarque (`surtido_embarque`)

Del pedido al camión: asignación, ola, surtido, empaque, carga y embarque (modules/outbound*.ts, picking.ts, packing.ts y loads.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Recibir pedido | `order.create` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 2 | Asignar inventario | `order.allocate` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 3 | Planear la carga | `load.create`, `load.assign` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 4 | Liberar (por ola o por pedido) | `wave.plan`, `wave.release`, `order.release` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 5 | Surtir | `pick.confirm`, `pick.short`, `pick.location_empty`, `pick.substitute` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 6 | Empacar | `pack.open`, `pack.add`, `pack.close`, `pack.finish` | opcional | activa | operator |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 7 | Cargar el camión | `load.start`, `load.scan` | opcional | activa | operator |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 8 | Sello al cerrar la carga | `load.close` | opcional | activa | supervisor |  | Efecto real: activa, el ajuste load.require_seal decide los detalles. |
| 9 | Embarcar | `shipment.ship`, `load.ship` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Etiqueta al cerrar la caja | Empacar | Manda la etiqueta de la caja a la impresora configurada | encendido | Efecto real: encendido, el ajuste devices.print_on_pack_close decide los detalles. |
| Reabasto antes de surtir | Liberar (por ola o por pedido) | Tareas de reabasto para lo que la ola necesita | encendido | Solo documenta. Lo decide la plantilla de ola (opción "reabastecer primero"). |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `order.created` | Recibir pedido | webhooks suscritos (si hay) |
| `wave.released` | Liberar (por ola o por pedido) | webhooks suscritos (si hay) |
| `pick.short` | Surtir | webhooks suscritos (si hay) |
| `order.line_short` | Surtir | webhooks suscritos (si hay) |
| `load.closed` | Sello al cerrar la carga | webhooks suscritos (si hay) |
| `load.shipped` | Embarcar | webhooks suscritos (si hay) |
| `order.shipped` | Embarcar | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Surtido y embarque"])
  e0["1. Recibir pedido<br/>order.create<br/>obligatoria, rol supervisor"]
  e1["2. Asignar inventario<br/>order.allocate<br/>obligatoria, rol supervisor"]
  e2["3. Planear la carga<br/>load.create, load.assign<br/>opcional, rol supervisor"]
  e3["4. Liberar (por ola o por pedido)<br/>wave.plan, wave.release, order.release<br/>obligatoria, rol supervisor"]
  e4["5. Surtir<br/>pick.confirm, pick.short, pick.location_empty, pick.substitute<br/>obligatoria, rol operator"]
  e5["6. Empacar<br/>pack.open, pack.add, pack.close, pack.finish<br/>opcional, rol operator"]
  e6["7. Cargar el camión<br/>load.start, load.scan<br/>opcional, rol operator"]
  e7["8. Sello al cerrar la carga<br/>load.close<br/>opcional, rol supervisor"]
  e8["9. Embarcar<br/>shipment.ship, load.ship<br/>obligatoria, rol supervisor"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> e5
  e5 --> e6
  e6 --> e7
  e7 --> e8
  e8 --> fin
  d0{{"Etiqueta al cerrar la caja<br/>Manda la etiqueta de la caja a la impresora configurada"}}
  e5 -.->|dispara| d0
  d1{{"Reabasto antes de surtir<br/>Tareas de reabasto para lo que la ola necesita"}}
  e3 -.->|dispara| d1
  v0[/"order.created"/]
  e0 -.->|evento| v0
  v1[/"wave.released"/]
  e3 -.->|evento| v1
  v2[/"pick.short"/]
  e4 -.->|evento| v2
  v3[/"order.line_short"/]
  e4 -.->|evento| v3
  v4[/"load.closed"/]
  e7 -.->|evento| v4
  v5[/"load.shipped"/]
  e8 -.->|evento| v5
  v6[/"order.shipped"/]
  e8 -.->|evento| v6
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e5,e6,e7 opcional
```

<a id="proceso-reabasto"></a>

## Reabasto (`reabasto`)

Llenar las ubicaciones de surtido desde almacenaje: mínimo y máximo, urgente y faltante en el origen (modules/replenish.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Reglas de mínimo y máximo | `replenish.rule_set` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 2 | Generar tareas | `replenish.generate` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 3 | Reabasto urgente | `replenish.urgent` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 4 | Confirmar reabasto | `replenish.confirm` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 5 | Faltante en el origen | `replenish.short` | opcional | activa | operator |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Conteo del origen | Faltante en el origen | Conteo de la ubicación de origen | encendido | Solo documenta. Lo controla el disparador "Diferencia al surtir o reabastecer" del proceso Conteo cíclico. |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `replenish.no_source` | Generar tareas | webhooks suscritos (si hay) |
| `count.triggered` | Faltante en el origen | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Reabasto"])
  e0["1. Reglas de mínimo y máximo<br/>replenish.rule_set<br/>obligatoria, rol supervisor"]
  e1["2. Generar tareas<br/>replenish.generate<br/>obligatoria, rol supervisor"]
  e2["3. Reabasto urgente<br/>replenish.urgent<br/>opcional, rol supervisor"]
  e3["4. Confirmar reabasto<br/>replenish.confirm<br/>obligatoria, rol operator"]
  e4["5. Faltante en el origen<br/>replenish.short<br/>opcional, rol operator"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Conteo del origen<br/>Conteo de la ubicación de origen"}}
  e4 -.->|dispara| d0
  v0[/"replenish.no_source"/]
  e1 -.->|evento| v0
  v1[/"count.triggered"/]
  e4 -.->|evento| v1
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e4 opcional
```

<a id="proceso-devoluciones"></a>

## Devoluciones (`devoluciones`)

Devoluciones de cliente (RMA), inspección pieza por pieza, destrucción y devolución a proveedor (modules/returns.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Autorizar la devolución (RMA) | `rma.create` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 2 | Recibir en la mesa de devoluciones | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 3 | Inspeccionar | `rma.inspect` | opcional | activa | operator |  | Efecto real: activa, el ajuste returns.inspection_required decide los detalles. |
| 4 | Destruir o devolver al proveedor | `disposal.create`, `rtv.create`, `rtv.pick`, `rtv.ship` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 5 | Cerrar la devolución | `rma.close` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `rma.created` | Autorizar la devolución (RMA) | webhooks suscritos (si hay) |
| `rma.line_received` | Recibir en la mesa de devoluciones | webhooks suscritos (si hay) |
| `rma.inspected` | Inspeccionar | webhooks suscritos (si hay) |
| `inventory.disposed` | Destruir o devolver al proveedor | webhooks suscritos (si hay) |
| `rtv.shipped` | Destruir o devolver al proveedor | webhooks suscritos (si hay) |
| `rma.closed` | Cerrar la devolución | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Devoluciones"])
  e0["1. Autorizar la devolución (RMA)<br/>rma.create<br/>opcional, rol supervisor"]
  e1["2. Recibir en la mesa de devoluciones<br/>rma.receive_open, rma.receive_line, rma.receive_close<br/>obligatoria, rol operator"]
  e2["3. Inspeccionar<br/>rma.inspect<br/>opcional, rol operator"]
  e3["4. Destruir o devolver al proveedor<br/>disposal.create, rtv.create, rtv.pick, rtv.ship<br/>opcional, rol supervisor"]
  e4["5. Cerrar la devolución<br/>rma.close<br/>obligatoria, rol supervisor"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  v0[/"rma.created"/]
  e0 -.->|evento| v0
  v1[/"rma.line_received"/]
  e1 -.->|evento| v1
  v2[/"rma.inspected"/]
  e2 -.->|evento| v2
  v3[/"inventory.disposed"/]
  e3 -.->|evento| v3
  v4[/"rtv.shipped"/]
  e3 -.->|evento| v4
  v5[/"rma.closed"/]
  e4 -.->|evento| v5
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e0,e2,e3 opcional
```

<a id="proceso-traspasos"></a>

## Traspasos (`traspasos`)

Entre almacenes de la misma organización, con inventario en tránsito visible (modules/transfers.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Crear el traspaso | `inventory.transfer_create` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 2 | Enviar | `inventory.transfer_ship` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |
| 3 | Recibir en el destino | `inventory.transfer_receipt_start`, `inventory.transfer_receive` | obligatoria | activa | operator |  | Siempre ocurre: es parte del sistema. |
| 4 | Cerrar y explicar diferencias | `inventory.transfer_close` | obligatoria | activa | supervisor |  | Siempre ocurre: es parte del sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Conteo por sobrante | Recibir en el destino | Conteo de la ubicación de origen cuando llega de más | encendido | Solo documenta. Siempre se pide: un sobrante casi siempre es un error de captura en el origen. |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `transfer.shipped` | Enviar | webhooks suscritos (si hay) |
| `transfer.received` | Recibir en el destino | webhooks suscritos (si hay) |
| `transfer.closed` | Cerrar y explicar diferencias | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Traspasos"])
  e0["1. Crear el traspaso<br/>inventory.transfer_create<br/>obligatoria, rol supervisor"]
  e1["2. Enviar<br/>inventory.transfer_ship<br/>obligatoria, rol supervisor"]
  e2["3. Recibir en el destino<br/>inventory.transfer_receipt_start, inventory.transfer_receive<br/>obligatoria, rol operator"]
  e3["4. Cerrar y explicar diferencias<br/>inventory.transfer_close<br/>obligatoria, rol supervisor"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> fin
  d0{{"Conteo por sobrante<br/>Conteo de la ubicación de origen cuando llega de más"}}
  e2 -.->|dispara| d0
  v0[/"transfer.shipped"/]
  e1 -.->|evento| v0
  v1[/"transfer.received"/]
  e2 -.->|evento| v1
  v2[/"transfer.closed"/]
  e3 -.->|evento| v2
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
```

<a id="proceso-integraciones"></a>

## Integraciones y eventos (`integraciones`)

Lo que entra por la bandeja (cada mensaje se vuelve un comando por su mapeo) y lo que sale por webhooks desde la outbox (modules/integrations.ts). Versión de fábrica.

| # | Etapa | Comandos | Tipo | Estado | Rol | Condición | Efecto |
|---|---|---|---|---|---|---|---|
| 1 | Publicar el mapeo de mensajes | `mapping.publish` | obligatoria | activa | admin |  | Siempre ocurre: es parte del sistema. |
| 2 | Recibir mensaje en la bandeja | `order.create`, `asn.create`, `item.create` | obligatoria | activa | integration |  | Siempre ocurre: es parte del sistema. |
| 3 | Reprocesar con error | `integration.reprocess` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 4 | Suscribir webhooks | `webhook.subscribe` | opcional | activa | admin |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |
| 5 | Publicar foto de inventario | `inventory.publish_snapshot` | opcional | activa | supervisor |  | Solo documenta: apagarla, cambiar su rol o su condición no cambia lo que hace el sistema. |

| Disparador | Etapa | Qué crea | Estado | Efecto |
|---|---|---|---|---|
| Entrega a webhooks | Suscribir webhooks | Cada evento de la outbox se manda a los webhooks suscritos, con reintentos | encendido | Solo documenta. Siempre activo: se controla con las suscripciones (webhook.subscribe y webhook.deactivate). |

| Evento | Etapa | Quién lo lee |
|---|---|---|
| `order.created` | Recibir mensaje en la bandeja | webhooks suscritos (si hay) |
| `asn.created` | Recibir mensaje en la bandeja | webhooks suscritos (si hay) |
| `item.created` | Recibir mensaje en la bandeja | webhooks suscritos (si hay) |
| `inventory.snapshot` | Publicar foto de inventario | webhooks suscritos (si hay) |

```mermaid
flowchart TD
  inicio(["Inicio: Integraciones y eventos"])
  e0["1. Publicar el mapeo de mensajes<br/>mapping.publish<br/>obligatoria, rol admin"]
  e1["2. Recibir mensaje en la bandeja<br/>order.create, asn.create, item.create<br/>obligatoria, rol integration"]
  e2["3. Reprocesar con error<br/>integration.reprocess<br/>opcional, rol supervisor"]
  e3["4. Suscribir webhooks<br/>webhook.subscribe<br/>opcional, rol admin"]
  e4["5. Publicar foto de inventario<br/>inventory.publish_snapshot<br/>opcional, rol supervisor"]
  fin(["Fin"])
  inicio --> e0
  e0 --> e1
  e1 --> e2
  e2 --> e3
  e3 --> e4
  e4 --> fin
  d0{{"Entrega a webhooks<br/>Cada evento de la outbox se manda a los webhooks suscritos, con reintentos"}}
  e3 -.->|dispara| d0
  v0[/"order.created"/]
  e1 -.->|evento| v0
  v1[/"asn.created"/]
  e1 -.->|evento| v1
  v2[/"item.created"/]
  e1 -.->|evento| v2
  v3[/"inventory.snapshot"/]
  e4 -.->|evento| v3
  classDef opcional stroke-dasharray: 5 5
  classDef apagada fill:#eeeeee,stroke:#777777,color:#333333,stroke-dasharray: 2 4
  class e2,e3,e4 opcional
```

