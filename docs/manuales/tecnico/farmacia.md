# Manual técnico por nicho · Farmacia (CEDIS farmacéutico)

Cómo se adapta almacen-abierto a un centro de distribución de medicamentos:
qué se configuró sin tocar código, qué haría falta programar y cómo sembrar y
probar el escenario. Lee primero el [manual técnico estándar](estandar.md);
aquí solo va lo propio del nicho. El proceso de negocio, la regulación y las
fuentes están en [docs/procesos/nichos.md, sección 3.4](../../procesos/nichos.md#34-farmacia-y-dispositivos-médicos-distribuidor-o-cedis-de-cadena).

La marca **Botica Alameda** y todos los datos (clientes, lotes, cantidades)
son ficticios. Los productos son reales (marca y presentación públicas, con su
fuente en `src/demo/nichos/productos.ts`); los códigos de barras no son los
reales. Nada de esto es asesoría regulatoria.

| Recepción con cuarentena | Inventario en la jaula de controlados |
|---|---|
| ![Recepción en el CEDIS farmacéutico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | ![Inventario de farmacia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true) |

## 1. Lo que pide el nicho y cómo lo cubre el sistema

| Necesidad | Cómo se cubre | Tipo |
|---|---|---|
| Todo entra a cuarentena hasta que el responsable sanitario lo libera | `inbound.receive_to_quarantine = true` (almacén) e inspección con `receipt.inspection_decide`; quien recibe no puede liberar | ajuste + núcleo |
| La cuarentena también es fría o controlada según el producto | Ubicaciones `R-CUA` (refrigerada) y `K-CUA` (controlada) además de `CUA-01/02` | datos |
| Red fría 2 a 8 °C; fuera de rango no entra | `inbound.temperature_range_c = {min:2,max:8}` y `inbound.temperature_out_of_range_action = reject` en la clase `FAR-REDFRIA` | ajuste por clase |
| Lo frío solo en ubicaciones refrigeradas | `temperatureClass: 'refrigerated'` en el artículo y en las ubicaciones; lo valida `core/location-rules.ts` | núcleo |
| Controlados solo en la jaula, incluida su cuarentena | `controlled: true` en artículo y ubicación; lo valida `applyMovement` | núcleo |
| No recibir lotes con menos de 180 días de vida | `inbound.min_shelf_life_days = 180` (almacén) | ajuste |
| FEFO y 90 días mínimos al surtir a farmacias | `outbound.allocation_strategy = FEFO`, `outbound.min_remaining_shelf_life_days = 90` | ajuste |
| Un producto por hueco (presentaciones parecidas) | `allowMixedItems: false` al generar ubicaciones; lotes del mismo producto sí se mezclan | datos |
| Retiro de lote (alerta sanitaria, robo) | `lot.hold` con motivo; el lote retenido deja de asignarse | núcleo |
| Libro de control de controlados | Parcial: reporte armable de movimientos; falta el formato completo (ver 3.1) | por programar |
| Vender controlados solo a clientes con licencia vigente | Regla en código con un campo personalizado del cliente (ver 3.2) | por programar (ejemplo listo) |
| Trazabilidad hacia adelante de un lote | Falta una consulta propia (ver 3.3) | por programar |

## 2. Qué se configuró (sin programar)

Todo sale de `apps/server/src/demo/nichos/farmacia.ts`, que monta el almacén
**solo con comandos**, igual que lo haría una persona desde la pantalla
Comandos, la migración o la API.

### 2.1 Zonas y ubicaciones

| Zona | Código | Tipo | Ubicaciones | Atributos |
|---|---|---|---|---|
| Cuarentena ambiente | `CUA` | `quarantine` | `CUA-01`, `CUA-02` | rol `quarantine` |
| Almacén general 15 a 25 °C | `GEN` | `storage` | pasillos A y B, 3 niveles, 2 posiciones | `kind: shelf`, `allowMixedItems: false`, `allowMixedLots: true` |
| Red fría 2 a 8 °C | `RED` | `cold` | pasillo R + `R-CUA` (cuarentena fría) | `temperatureClass: refrigerated` |
| Jaula de controlados | `CTRL` | `controlled` | pasillo K + `K-CUA` (cuarentena controlada) | `controlled: true` |

### 2.2 Clases (familias) y ajustes

Clases: `FAR-MED` Medicamentos, con hijas `FAR-REDFRIA` Red fría y `FAR-CTRL`
Controlados (heredan los ajustes del padre salvo los propios), y `FAR-DISP`
Dispositivos médicos.

| Ajuste | Nivel | Valor | Efecto |
|---|---|---|---|
| `outbound.allocation_strategy` | almacén FAR | `FEFO` | Sale primero lo que caduca primero |
| `outbound.min_remaining_shelf_life_days` | almacén FAR | 90 | No se surte un lote con menos de 90 días |
| `inbound.receive_to_quarantine` | almacén FAR | `true` | Todo entra retenido para inspección |
| `inbound.min_shelf_life_days` | almacén FAR | 180 | Un lote corto se rechaza en el andén |
| `inbound.putaway_zone_codes` | almacén FAR | `["GEN","CUA"]` | Zonas de acomodo por defecto |
| `inbound.putaway_zone_codes` | clase FAR-REDFRIA | `["RED"]` | Lo frío solo a la red fría |
| `inbound.putaway_zone_codes` | clase FAR-CTRL | `["CTRL"]` | Lo controlado solo a la jaula |
| `inbound.temperature_range_c` | clase FAR-REDFRIA | `{"min":2,"max":8}` | Se exige y se revisa la temperatura |
| `inbound.temperature_out_of_range_action` | clase FAR-REDFRIA | `reject` | Fuera de rango no entra |
| `ui.theme` | almacén FAR | preset `botica` | Verde Botica Alameda en todas las pantallas |

Como la resolución va de lo específico a lo general, la insulina toma su
rango de la clase `FAR-REDFRIA` y su estrategia FEFO del almacén. La pantalla
Ajustes muestra de dónde sale cada valor.

### 2.3 Reglas propias recomendadas (JSON, sin programar)

El escenario no las activa para que la prueba mida solo el núcleo; se crean
desde plantillas en **Reglas propias** o por API:

```text
rule.create_from_template { template: "controlado_doble_escaneo", code: "FAR-DOBLE" }
role.copy { fromCode: "supervisor", code: "responsable_sanitario", name: "Responsable sanitario" }
rule.create_from_template { template: "controlado_solo_rol", code: "FAR-ROL", params: { role: "responsable_sanitario" } }
rule.set_status { code: "FAR-DOBLE", status: "testing" }   # una semana avisando, luego "active"
```

- `controlado_doble_escaneo` (`pick.validate`): el segundo escaneo debe
  coincidir con el SKU o un código del controlado (`require_field` con
  `mustMatch: item.codes`).
- `controlado_solo_rol` (`task.assign`): las tareas con controlados solo las
  toma el rol indicado.
- Una regla JSON propia para clientes autorizados por lista fija:

```json
{
  "code": "FAR-CTRL-CLIENTES", "name": "Controlados solo a farmacias autorizadas", "hook": "pick.validate", "onError": "block",
  "definition": {
    "when": { "all": [
      { "field": "item.controlled", "op": "eq", "value": true },
      { "not": { "field": "order.customer", "op": "in", "value": ["FAR-FARMACIACENTRO"] } }
    ] },
    "then": [{ "action": "block", "message": "{order.customer} no está autorizado para recibir controlados." }]
  }
}
```

La lista fija sirve para empezar; cuando hay decenas de clientes con licencias
que vencen, conviene la regla en código de 3.2.

## 3. Qué haría falta programar

### 3.1 Libro de control de controlados

Propuesta (no está programado; las cajas punteadas son lo que falta):

```mermaid
flowchart LR
  A(["Movimientos de un controlado"]) --> B["Reporte armable:<br/>primera versión sin programar"]
  A -.-> C["view.controlled_ledger:<br/>formato completo"]
  C -.-> D["controlled_ledger.close<br/>con needsApproval"]
  D -.-> E(["Lo firma otra persona"])
```

Hoy los datos están completos (cada entrada, salida y ajuste de un controlado
es un movimiento inmutable con lote, usuario y referencia), pero no hay un
reporte con el formato del libro.

Primera versión sin programar, en **Reportes armables** (`report.save`):

```json
{
  "source": "movements",
  "columns": ["created_at", "movement_type", "sku", "description", "lot", "from_location", "to_location", "qty", "user", "is_correction"],
  "filters": [{ "column": "item_class", "op": "eq", "value": "FAR-CTRL" },
              { "column": "day", "op": "between", "value": "2026-12-01", "value2": "2026-12-31" }],
  "sort": [{ "column": "created_at", "dir": "asc" }]
}
```

Lo que falta para el formato completo, como consulta propia
(`view.controlled_ledger` en un módulo nuevo o en `modules/reports.ts`):
existencia inicial y final por producto y periodo, el folio de la factura o
receta de cada salida (hoy se guarda la referencia al pedido) y la firma del
responsable sanitario al cerrar el periodo. Esto último sería un comando
`controlled_ledger.close` con `needsApproval` para que lo firme otra persona.

### 3.2 Controlados solo a clientes con licencia vigente

Propuesta (regla en código en `src/local/`, no viene activada):

```mermaid
flowchart LR
  A(["pick.validate"]) --> B{"¿Artículo controlado?"}
  B -->|no| Z(["Sigue"])
  B -->|sí| C{"¿El cliente tiene licencia<br/>vigente en su campo personalizado?"}
  C -->|sí| Z
  C -->|no o vencida| X(["block con mensaje"])
  A -.->|la regla falla| Y["onError decide"]
```

Se arma con piezas que ya existen:

1. Un **campo personalizado** del cliente (sin programar):
   `custom_field.define { entity: "partner", code: "licencia_vence", label: "Licencia sanitaria vence", dataType: "date" }`
   y su valor en cada farmacia con `custom_field.set_values`.
2. Una **regla en código** en `src/local/` que lo lee. Ejemplo de
   documentación (no está en el repositorio):

```ts
// src/local/farmacia-licencia.ts
// Bloquea surtir un controlado a un cliente sin licencia vigente.
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import { getCustomValues } from '../core/custom-fields.js';
import type { ModuleRegistrar } from '../modules/index.js';

export const reglaLicenciaControlados: ModuleRegistrar = () => {
  unregisterCodeRule('local.far_licencia');
  registerCodeRule({
    code: 'local.far_licencia',
    name: 'Controlados solo a clientes con licencia vigente',
    hook: 'pick.validate',
    priority: 10,
    onError: 'block', // ante la duda, no se surte un controlado
    async evaluate({ get, db, orgId }) {
      if ((await get('item.controlled')) !== true) return null;
      const cliente = (await get('order.customer')) as string | null;
      if (!cliente) return [{ action: 'block', message: 'Un controlado solo se surte a un cliente identificado.' }];
      const [p] = await db<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${orgId} AND code = ${cliente}`;
      const vence = p ? (await getCustomValues(db, orgId, 'partner', p.id)).licencia_vence : null;
      const hoy = new Date().toISOString().slice(0, 10);
      if (typeof vence !== 'string' || vence < hoy) {
        return [{ action: 'block', message: `La licencia sanitaria de ${cliente} no está vigente: no se surten controlados.` }];
      }
      return null;
    },
  });
};
```

3. Agregarla a `loadLocalModules()` en `src/local/index.ts` y probarla como en
   `test/reglas-propias.test.ts` ("regla en código"): un cliente sin campo, uno
   vencido y uno vigente.

### 3.3 Trazabilidad hacia adelante de un lote

Propuesta (no está programado):

```mermaid
flowchart LR
  A(["view.lot_trace: SKU y lote"]) -.-> B["inventory_movement<br/>pick y ship"]
  B -.-> C["allocation y outbound_order"]
  C -.-> D(["Clientes, pedidos y<br/>embarques del lote"])
```

Para responder un retiro en horas: a qué clientes, pedidos y embarques salió
un lote. Los datos existen (`wms.allocation` liga lote y línea de pedido; los
movimientos `ship` dicen cuándo salió). Falta una consulta
`view.lot_trace { sku, lotCode }` que una `inventory_movement` (tipo `pick` y
`ship`), `allocation`, `outbound_order` y `partner`, y su botón en la pantalla
Inventario. Es prioridad 1 en [nichos.md, sección 7](../../procesos/nichos.md#7-qué-falta-para-este-nicho-todos-los-nichos-priorizado).

### 3.4 Monitoreo de temperatura de la red fría

Igual que en cadena fría: lecturas de sensores por integración y una tabla de
lecturas. La receta está en el [manual de cadena fría](frio.md#31-monitoreo-continuo-de-cámaras).

## 4. Sembrar el escenario

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Montaje solo con comandos"]
  B --> C["ASN → recepción a cuarentena →<br/>liberación → acomodo"]
  C --> D["Retiro de lote → pedidos FEFO →<br/>empaque → conteo"]
  D --> E(["Imprime cuántas veces pasó cada paso<br/>y los mensajes de cada excepción"])
  C -.->|insulina a 11 °C, Amoxil con<br/>60 días, Rivotril fuera de la jaula| X["Excepciones detenidas"]
```

Necesitas Postgres y las dependencias instaladas (ver el README).

```bash
pnpm seed:nicho farmacia              # organización NICHO-FARMACIA, tamaño chico
pnpm seed:nicho farmacia -- --completo   # 6 racks por pasillo, 20 pedidos, 10 cajas por línea
pnpm dev                              # entra con admin_farmacia y la contraseña que se imprimió
```

Al terminar imprime cuántas veces pasó cada paso del día y el mensaje con que
el sistema detuvo cada excepción:

| Paso del día | Qué pasa | Excepción que el sistema detiene |
|---|---|---|
| ASN del laboratorio | Cada producto con lote y caducidad; Electrolit en dos lotes | — |
| Recepción | Todo entra a cuarentena (ambiente, fría o controlada) | Insulina a 11 °C: "fuera del rango 2 a 8 °C", se registra rechazo en andén |
| | | Amoxil con 60 días de vida: rechazado (mínimo 180) |
| Liberación | El usuario de calidad libera las inspecciones (no quien recibió) | — |
| Acomodo | A general, red fría o jaula según la clase | Mover clonazepam de la jaula a `A-01-01-01`: bloqueado por controlado |
| Retiro | `lot.hold` del lote M24J477 (alerta de lote robado) | El lote retenido no se asigna a ningún pedido |
| Pedidos | Dos farmacias, ola FEFO, empaque y embarque | — |
| Conteo | Conteo cíclico de controlados e insulina, sin diferencias | — |

Usuarios: `admin_farmacia`, `far_supervisor`, `far_operador` y `far_calidad` (quien
libera la cuarentena). Las contraseñas se muestran una sola vez y se piden
cambiar al entrar. La demo
apaga el MFA obligatorio para probar rápido; en producción déjalo encendido.

## 5. Probarlo

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t farmacia"]) --> B["Un día del escenario<br/>en una base de prueba"]
  B --> C{"¿Cuarentena, liberación, bloqueos<br/>y saldos contra el libro?"}
  C -->|sí| D(["Verde"])
  C -->|no| E(["Rojo: dice qué paso falló"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_far npx vitest run test/nichos.test.ts -t farmacia
```

La prueba "farmacia > un día" revisa: todo a cuarentena y todo liberado, un
rechazo por temperatura y uno por vida corta, el bloqueo del controlado, todos
los pedidos embarcados, que el lote retenido no se asignó, que la insulina
nunca tocó una ubicación de ambiente, que los rechazos quedaron como
discrepancias `temperature` y `short_shelf_life`, y que los saldos cuadran con
el libro de movimientos.

Si agregas la regla de 3.2, agrega su prueba en un archivo propio
(`test/local-farmacia.test.ts`) con su propio `createTestEnv`.

## 6. Capturas de este nicho

Salen de `pnpm seed:nicho farmacia` con el tema botica, en
la rama `capturas` (`farmacia/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` las copia a `docs/img/`.

| Celular: recibir con temperatura | Celular: surtir | Escritorio: reglas propias |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="200" alt="Recibir en celular, farmacia"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true" width="200" alt="Surtir en celular, farmacia"> | ![Reglas propias en farmacia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true) |
