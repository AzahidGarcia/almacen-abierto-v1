# Devoluciones, servicios de valor agregado (VAS), kits y cobro 3PL

Bloque "vas" de almacen-abierto. Este documento describe los procesos como se
viven en piso, con sus excepciones, quién los hace y qué se configura; después,
qué tenía el sistema antes de este trabajo, qué tiene ahora y qué falta.

Escrito desde cero a partir de experiencia de implementación y de las fuentes
públicas listadas al final. No se copió texto, pantallas ni código de ningún
proveedor.

---

## 1. Catálogo de procesos

### 1.1 Devolución de cliente (RMA)

Una devolución tiene tres momentos que casi siempre ocurren en días distintos y
los hacen personas distintas: alguien **autoriza**, alguien **recibe** y alguien
**inspecciona y decide**. Un WMS que junta los tres en una sola captura (como
estaba antes) obliga a que quien abre la caja decida el destino financiero de la
pieza, y no deja rastro de qué se autorizó contra qué llegó.

| Paso | Rol | Qué pasa | Comando |
|---|---|---|---|
| Autorizar | Servicio a clientes o supervisor | Se crea la RMA con el pedido original, artículos, cantidades, motivo y vigencia. No se autoriza más de lo embarcado (menos lo ya autorizado en otras RMA). Una serie autorizada debe haber salido en ese pedido. | `rma.create` |
| Extender | Supervisor | Si el cliente se retrasa, se extiende la vigencia con motivo (queda en auditoría). | `rma.extend` |
| Recibir | Operador de devoluciones (RF) | Escanea la mesa y la RMA, luego cada pieza: artículo, cantidad, lote, caducidad, serie y cómo llegó (buen estado, abierto, dañado). Entra a cuarentena hasta inspeccionar. | `rma.receive_open`, `rma.receive_line`, `rma.receive_close` |
| Inspeccionar y decidir | Inspector de calidad (RF o escritorio) | Por pieza o cantidad: reacomodar a disponible, reacondicionar (crea trabajo VAS), devolver al proveedor, destruir o dejar en cuarentena. | `rma.inspect` |
| Cerrar | Automático o supervisor | Se cierra sola cuando todo lo autorizado llegó y se inspeccionó; a mano si el cliente no mandó todo. No se cierra con piezas sin inspeccionar. Emite `rma.closed` con el resultado por artículo. | `rma.close`, `rma.cancel` |
| Reembolso | Fuera del WMS | Ventas o el ERP reembolsa, repone o rechaza con el evento `rma.closed`. El WMS no maneja dinero del cliente. | evento |

**Variantes**

- *Con inspección* (farmacia, electrónica, 3PL): todo entra a cuarentena.
- *Sin inspección* (tienda de conveniencia, ropa básica): lo que llega en buen
  estado regresa directo a disponible y se crea el acomodo; lo dañado, vencido o
  con serie desconocida sigue yendo a inspección aunque la tienda no inspeccione.
- *Sin RMA* (paquetería que llega sin papeles): se rechaza o, si el almacén lo
  permite, se crea una RMA "ciega" que no se cierra sola y que un supervisor revisa.
- *Sin pedido original* (devoluciones de mostrador, consignación): solo si el
  ajuste lo permite.

**Excepciones de piso y qué hace el sistema**

| Excepción | Comportamiento | Prueba |
|---|---|---|
| Llega sin RMA | Se rechaza con mensaje claro; con `returns.allow_without_rma` se crea RMA ciega con línea `SIN_RMA`. | `returns.test.ts` › sin RMA se rechaza… |
| Artículo que no está en la RMA | Se rechaza: "sepáralo y pide que corrijan la RMA". | › recibe lo autorizado… |
| Cantidad mayor a la autorizada | Se rechaza diciendo cuántas quedan por recibir. | › recibe lo autorizado… |
| Autorizar más de lo embarcado o un artículo que no vino en el pedido | Se rechaza al crear la RMA. | › se autoriza contra el pedido original… |
| Pedido no embarcado | No se autoriza devolución. | › no autoriza devolver un pedido que no se ha embarcado |
| Fuera del plazo de devolución | La RMA pide aprobación de otra persona (no se rechaza: garantías y clientes clave son decisiones de negocio). | › fuera de plazo necesita la aprobación… |
| RMA vencida (la mercancía llegó tarde) | Se rechaza la recepción; un supervisor la extiende con `rma.extend`. | › una RMA cerrada o vencida no recibe más |
| RMA cerrada o cancelada | Se rechaza la recepción. | › una RMA cerrada o vencida… |
| Serie que no salió de este almacén, que salió en otro pedido o que ya había regresado | Se rechaza, o con `returns.unknown_serial_action = quarantine` entra marcada y no puede volver a disponible. | › una serie que no salió de este almacén… |
| Lote vencido | Entra marcado `expired`; no puede reacomodarse; se manda a proveedor o a destrucción. | › un lote vencido entra marcado… |
| Lote retenido (recall) | Entra marcado; no puede reacomodarse mientras siga retenido. | (regla en `rma.inspect`) |
| Pieza dañada | Entra como `damaged`; no se reacomoda; se reacondiciona, devuelve o destruye. | › reacomodar regresa a disponible… una pieza dañada no |
| Empaque abierto | Se reacomoda o no según `returns.restock_opened` (desactivar en farmacia y alimentos). | (regla en `rma.inspect`) |
| Inspeccionar más de lo pendiente | Se rechaza. | › reacomodar… Solo quedan 1 |
| Cerrar con piezas sin inspeccionar | Se rechaza. | › no se cierra una RMA con piezas sin inspeccionar… |
| Cancelar una RMA con mercancía recibida | Se rechaza: se cierra, no se cancela. | › una RMA con mercancía recibida no se cancela |
| Error de captura en la recepción o la inspección | Se corrige con `movement.correct` (movimiento inverso, categoría error humano). Nada se borra. | (comando existente) |

### 1.2 Destrucción (scrap)

Sacar inventario por destrucción es una pérdida contable y, en farmacia y
alimentos, un acto regulado. Por eso: **siempre** aprobación de otra persona,
**siempre** evidencia (método, testigo y folio de acta, foto o certificado del
destructor), y nunca desde "disponible" (primero se marca dañado, para que el
libro explique por qué salió).

| Paso | Rol | Comando |
|---|---|---|
| Destruir una pieza devuelta | Inspector pide, supervisor aprueba | `rma.inspect` con `disposition: destroy` |
| Destruir inventario dañado, en cuarentena o retenido de cualquier origen | Supervisor pide, otra persona aprueba | `disposal.create` |
| Consultar | Auditoría | `view.disposals` |

Excepciones probadas: sin evidencia no se ejecuta aunque se apruebe; quien pide no
aprueba; desde disponible se rechaza; el operador no tiene el permiso; la fila de
evidencia es inmutable (`returns.test.ts` › destruir…).

### 1.3 Devolución a proveedor (RTV)

| Paso | Rol | Qué pasa | Comando |
|---|---|---|---|
| Crear | Compras o supervisor | Proveedor, número de autorización del proveedor, motivo y líneas. Avisa (no bloquea) si hoy no hay suficiente en cuarentena/dañado/retenido. | `rtv.create` |
| Surtir | Operador | Desde ubicaciones en cuarentena, dañado o retenido hacia la mesa de embarque. **Conserva el estado**: nunca se convierte en disponible ni se mezcla con lo vendible. | `rtv.pick` |
| Corregir surtido | Supervisor | Regresa lo surtido a una ubicación con su mismo estado. | `rtv.unpick` |
| Embarcar | Embarques | Sale del almacén (movimiento `rtv`) y emite `rtv.shipped` para que compras reclame la nota de crédito. | `rtv.ship` |
| Cancelar | Supervisor | Si ya se surtió, exige a dónde regresarlo. | `rtv.cancel` |

Excepciones probadas (`returns.test.ts` › devolución a proveedor): surtir desde
disponible se rechaza; embarcar sin nada surtido; embarque parcial sin
autorización; corrección de surtido; volver a embarcar una RTV embarcada; cancelar
a medias regresa con el mismo estado.

### 1.4 Kits: armado y desarmado

| Paso | Rol | Qué pasa | Comando |
|---|---|---|---|
| Lista de materiales | Ingeniería de producto o 3PL | Componentes y cantidad por kit. Cada cambio crea una versión; las órdenes ya creadas siguen con la suya. Rechaza que un kit se contenga a sí mismo, componentes repetidos y ciclos. | `kit.bom_set` |
| Orden de armado o desarmado | Supervisor | Kit, cantidad y estación. Al armar revisa disponibilidad (sin contar lotes retenidos) y lista faltantes. | `kit.order_create` |
| Llevar componentes | Operador (RF) | De su ubicación a la estación; ahí quedan **retenidos** para que ningún pedido los tome. Rechaza lotes retenidos, componentes ajenos y de más. | `kit.stage` |
| Corregir | Operador | Regresa componentes de la estación a disponible. | `kit.unstage` |
| Armar | Operador (RF) | Revisa primero que alcance todo (no consume a medias); luego un movimiento `kit_consume` por componente/lote y uno `kit_produce` del kit. | `kit.build` |
| Desarmar | Operador | Consume el kit y produce los componentes (pide el lote de los que lo controlan). | `kit.unbuild` |
| Cancelar a medias | Supervisor | Lo armado se queda; lo que quedó en la estación vuelve a disponible. | `kit.order_cancel` |

Excepciones probadas (`vas.test.ts` › armado de kits): faltante al crear (con
lista), lote retenido al llevar, componente ajeno, de más, faltante en estación al
armar (sin consumir nada), lote que se retiene después de llevarlo a la estación,
cancelación a medias, orden terminada no admite más, desarmado sin lote.

### 1.5 VAS en pedidos

Etiquetar, re-etiquetar, envolver para regalo, ensamble ligero. Ocurre **entre
surtido y empaque**. El riesgo típico es que el pedido se empaque y salga sin el
servicio que el cliente pagó.

| Paso | Rol | Comando |
|---|---|---|
| Agregar instrucción a un pedido o a una línea | Servicio a clientes / supervisor | `vas.instruction_add` |
| Servicios que el cliente pide siempre | Configuración por dueño (`vas.order_defaults`) | `vas.apply_defaults` (y automático al cerrar caja) |
| Hacer el trabajo | Operador de VAS | `vas.task_start`, `vas.task_complete` |
| Cancelar (el cliente lo quitó) | Supervisor | `vas.task_cancel` |
| Reacondicionar devoluciones | Operador de VAS; decide restock (apta) o scrap (dañada) | `vas.task_complete` con `outcome` |

Excepciones probadas (`vas.test.ts` › VAS en pedidos): VAS de lo no surtido se
rechaza; la caja no se cierra con VAS pendiente (dice cuál y su avance); los VAS
por defecto del cliente se agregan solos y bloquean; cancelar requiere permiso de
supervisor; no se agrega VAS a un pedido empacado o embarcado; un reacondicionado
no se cancela (se termina con su resultado para que la pieza no quede retenida).

### 1.6 Cobro 3PL por evento

Además de lo que ya existía (unidad recibida, acomodada, surtida, pedido
embarcado, caja empacada, unidad-día de almacenaje, unidad devuelta):

| Concepto | Cómo se cuenta |
|---|---|
| `receive_pallet` | Cada tarima (LPN) recibida. |
| `receive_case` | Unidades recibidas ÷ factor de la caja más chica del artículo (redondeo hacia arriba). Si el artículo no tiene caja, no aplica. |
| `pick_line` | Cada línea de pedido surtida, de pedidos embarcados. |
| `vas_task` / `vas_unit` | Cada tarea de VAS terminada / cada pieza procesada. |
| `kit_unit` | Cada kit armado (el desarmado no cuenta como armado). |
| `rma_received` | Cada RMA con mercancía recibida (manejo de devolución). |
| `rtv_order` | Cada devolución a proveedor embarcada. |
| `disposal_unit` | Cada pieza destruida. |

Tarifas por dueño y con vigencia (`billing.rate_set`); nunca se cobra dos veces la
misma actividad. Prueba: `vas.test.ts` › cobro 3PL por evento.

---

## 2. Configuración (multinivel)

| Ajuste | Por defecto | Niveles | Para qué |
|---|---|---|---|
| `returns.allow_without_rma` | no | org, almacén, dueño | Recibir sin autorización como RMA ciega. |
| `returns.require_original_order` | sí | org, almacén, dueño | Exigir pedido embarcado en la RMA. |
| `returns.window_days` | 30 (0 = sin límite) | org, almacén, dueño | Fuera de plazo pide aprobación. |
| `returns.rma_valid_days` | 30 | org, almacén, dueño | Vigencia de la RMA para que llegue la mercancía. |
| `returns.unknown_serial_action` | reject | org … artículo | Serie ajena: rechazar o cuarentena marcada. |
| `returns.inspection_required` | sí | org … artículo | Tienda que no inspecciona. |
| `returns.restock_opened` | sí | org … artículo | Farmacia/alimentos: no reacomodar abiertos. |
| `kit.allow_create_with_shortage` | no | org, almacén, dueño | Crear órdenes de armado con faltantes (avisa). |
| `vas.order_defaults` | vacío | org, almacén, dueño | VAS que el cliente pide en todos sus pedidos. |

Permisos nuevos: supervisión tiene `rma.*`, `rtv.*`, `kit.*`, `vas.*`,
`disposal.*`; operación tiene recibir e inspeccionar devoluciones, surtir RTV,
llevar/regresar componentes, armar y desarmar, y trabajar tareas VAS. La
destrucción, crear RMA/RTV/órdenes y cancelar son de supervisión.

## 3. Fuentes públicas consultadas

1. Microsoft Learn, proceso de devoluciones de cliente (autorización, motivos, disposición, llegada, cuarentena): https://learn.microsoft.com/en-us/training/modules/configure-manage-order-cash-dyn365-supply-chain-mgmt/7-customer-returns
2. Infios, glosario de procesamiento de devoluciones en WMS: https://www.infios.com/en/knowledge-center/glossary/wms-returns-processing
3. Infios, glosario de servicios de valor agregado: https://www.infios.com/en/knowledge-center/glossary/wms-value-added-services
4. Red Stag Fulfillment, proceso de devolución a proveedor (RTV): https://redstagfulfillment.com/return-to-vendor/
5. Oracle WMS Cloud, configuración del proceso de kitting (estación de ensamble, órdenes de trabajo): https://docs.oracle.com/en/cloud/saas/warehouse-management/25d/owmol/configure-kitting-process.html
6. Racklify, conceptos de cobro 3PL (recepción por tarima/caja, surtido por línea, kitting, almacenaje): https://racklify.com/encyclopedia/what-is-3pl-pricing-fee-types-how-theyre-calculated-and-common-line-items/

Se usaron solo para contrastar el catálogo de procesos y excepciones; el diseño,
los nombres y el texto son propios.

## 4. Matriz de brechas

Estado "antes" contra la rama base (`4703d90`); "después" contra esta rama.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Autorización de devolución (RMA) | Falta | Cumple | `rma.create`; prueba "se autoriza contra el pedido original" |
| Validar contra pedido original y cantidad embarcada | Falta (el número de pedido era opcional y no se validaba) | Cumple | idem |
| Devolución fuera de plazo | Falta | Cumple (aprobación) | prueba "fuera de plazo…" |
| Recepción contra RMA | Parcial (`return.receive` sin RMA, una línea por comando) | Cumple | `rma.receive_open/line/close`; flujo RF "Recibir devolución" |
| Devolución sin RMA (permitir/rechazar) | Falta (siempre se aceptaba) | Cumple | prueba "sin RMA se rechaza…" |
| Artículo o cantidad que no corresponde | Falta | Cumple | prueba "recibe lo autorizado…" |
| Serie que no salió de este almacén | Falta | Cumple (rechazo o cuarentena) | prueba "una serie que no salió…" |
| Lote vencido | Falta | Cumple | prueba "un lote vencido…" |
| Pieza dañada | Parcial (estado dañado) | Cumple (no se reacomoda) | prueba "reacomodar… una pieza dañada no" |
| RMA cerrada / vencida | Falta | Cumple | prueba "una RMA cerrada o vencida…" |
| Inspección con disposición por pieza | Falta (se decidía al recibir) | Cumple | `rma.inspect`; pantalla Devoluciones; flujo RF "Inspeccionar devolución" |
| Reacomodar | Parcial | Cumple | prueba "reacomodar regresa a disponible…" |
| Reacondicionar (genera VAS) | Falta | Cumple | prueba "reacondicionar retiene la pieza…" |
| Destruir con aprobación y evidencia | Falta | Cumple | `disposal.create`, `rma.inspect`; pruebas de destrucción |
| Cuarentena | Parcial | Cumple | `rma.inspect` |
| Evento de resultado para reembolso | Parcial (`return.received` por pieza) | Cumple (`rma.closed` por artículo y disposición) | prueba "un lote vencido…" y "no se cierra una RMA…" |
| Devolución a proveedor (RTV) | Falta | Cumple | `rtv.*`; pruebas RTV |
| Surtido RTV sin mezclar con disponible | Falta | Cumple | prueba "surte desde retenido o dañado…" |
| Corrección de surtido RTV / cancelación a medias | Falta | Cumple | pruebas RTV |
| Lista de materiales con versiones | Falta | Cumple | `kit.bom_set`; prueba "lista de materiales" |
| Orden de armado con faltantes | Falta | Cumple | prueba "lista los componentes faltantes…" |
| Consumo y producción inmutables | Falta | Cumple | prueba "arma: consume componentes…" |
| Componente en lote retenido | Falta | Cumple | pruebas "lleva componentes…" y "un lote que se retiene después…" |
| Cancelar a medias devolviendo componentes | Falta | Cumple | prueba "cancelar a medias…" |
| Desarmado (dekit) | Falta | Cumple | prueba "desarma un kit…" |
| Instrucciones de VAS en pedidos | Falta | Cumple | `vas.instruction_add`; pantalla Trabajo VAS |
| VAS bloquea el empaque | Falta | Cumple con el gancho conectado (ver §5) | prueba "bloquea el cierre de la caja…" |
| VAS por defecto del cliente | Falta | Cumple | prueba "el VAS que el cliente pide siempre…" |
| Cobro por tarima, caja, línea, VAS, kit, RMA, RTV, destrucción | Falta | Cumple | prueba "cobra tarimas y cajas recibidas…" |
| Cobro por unidad devuelta, almacenaje | Cumple | Cumple | (existente) |
| Pantallas de supervisor | Falta | Cumple | `/devoluciones`, `/trabajo-vas` (agregadas a `pantallas.spec.ts`) |
| Flujos RF | Falta | Cumple | `return_receive`, `return_inspect`, `kit_stage`, `kit_build`; prueba "cada paso de los flujos nuevos existe…" |

## 5. Pendiente para otra pasada (dicho con honestidad)

1. **Conectar el bloqueo de empaque en `pack.close`.** `outbound.ts` es de otro
   bloque. Hoy el bloqueo funciona registrando `vasPackCloseGuard` como capa
   (las pruebas lo hacen). Para dejarlo fijo: al inicio del handler de
   `pack.close`, `await assertVasDoneForContainer(ctx, i.containerId)`, o en
   `modules/index.ts`, después de registrar `vas`, `r.extend('pack.close', vasPackCloseGuard)`.
   Usar una sola de las dos.
2. **VAS por defecto se aplican tarde.** Se agregan con `vas.apply_defaults` o al
   intentar cerrar la caja. Lo ideal es al crear el pedido o al liberar la ola
   (gancho en `order.create`/`wave.release`, de otro bloque).
3. **Las tareas VAS viven en su propia tabla** (`wms.vas_task`), no en la cola
   general `wms.task`. Funciona y bloquea, pero no aparecen en "Tareas" ni en el
   indicador de productividad por persona. Unificar requiere ampliar `task.kind`
   y `view.tasks` (de otro bloque).
4. **Kits:** no se reservan componentes al crear la orden (solo se revisa
   disponibilidad); no se generan tareas de surtido hacia la estación (se llevan
   con `kit.stage`); dos órdenes en la misma estación comparten el saldo retenido
   de un componente; kits controlados por serie no están soportados; el lote y la
   caducidad del kit se capturan a mano (lo correcto sería heredar la caducidad
   más próxima de sus componentes); no hay genealogía de lotes componente→kit.
5. **Devoluciones:** no hay catálogo de motivos (texto libre), ni graduación A/B/C,
   ni disposición "regresar al cliente" (garantía rechazada), ni generación de
   pedido de reposición (se deja al ERP con el evento). La destrucción no se puede
   pedir desde RF (necesita evidencia). Una RTV no se arma sola con lo
   inspeccionado como "rtv"; se crea con `rtv.create`. El comando anterior
   `return.receive` sigue existiendo (es de otro bloque): convendría
   reemplazarlo por el flujo de RMA o dejarlo solo como "devolución rápida".
6. **Cobro:** `receive_case` es una aproximación (no se guarda con qué empaque se
   escaneó); no hay mínimos mensuales, tarifas por tipo de VAS ni cargos manuales.
7. **E2E:** no se corrió Playwright localmente (usa puerto y base fijos que
   comparten los otros bloques que corren al mismo tiempo); las rutas nuevas ya
   están en `pantallas.spec.ts`.
