# Manual técnico por nicho · Cadena fría (frigorífico de alimentos)

Cómo se adapta almacen-abierto a un frigorífico con cámara de refrigeración y
de congelación: qué se configuró sin programar, qué integración y qué código
harían falta y cómo sembrar y probar el escenario. Lee primero el
[manual técnico estándar](estandar.md). El proceso, la norma (NOM-251-SSA1-2009)
y las fuentes están en [docs/procesos/nichos.md, sección 3.2](../../procesos/nichos.md#32-alimentos-refrigerados-y-congelados-cadena-fría).

La marca **Cumbre Fría**, los clientes, lotes y cantidades son ficticios; los
productos son reales (marca y presentación públicas, fuente en
`src/demo/nichos/productos.ts`).

| Recepción con temperatura por línea | Inventario por cámara |
|---|---|
| ![Recepción en el frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true) | ![Inventario del frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) |

## 1. Lo que pide el nicho y cómo lo cubre el sistema

| Necesidad | Cómo se cubre | Tipo |
|---|---|---|
| Dos cámaras: refrigeración 0 a 4 °C y congelación -18 °C o menos | Zonas `REF` y `CON` con ubicaciones `temperatureClass` refrigerated y frozen | datos |
| Un congelado nunca va a refrigeración ni al revés | Validación de temperatura de `core/location-rules.ts` en cada movimiento, incluso con motivo de excepción | núcleo |
| Lácteos y cárnicos tibios se rechazan en el andén | `inbound.temperature_range_c {0,4}` y `action = reject` en la clase `CFR-REFRIG` | ajuste por clase |
| Un congelado tibio entra retenido y calidad dictamina | `inbound.temperature_range_c {-30,-15}` y `action = quarantine` en `CFR-CONG`; dictamen con `receipt.inspection_decide` | ajuste por clase |
| FEFO con vida mínima distinta por familia | `outbound.allocation_strategy = FEFO` (almacén); `outbound.min_remaining_shelf_life_days` 5 lácteos, 3 cárnicos, 30 congelados | ajuste por clase |
| Un lote por tarima para que FEFO sea exacto | `allowMixedItems: false`, `allowMixedLots: false` en las posiciones | datos |
| Pollo fresco por kilo | Unidad base `KG` con cantidades decimales; peso real con `actualWeightKg` | núcleo |
| Merma por caducidad con motivo | `inventory.adjust` con `category: shrinkage` y `reasonCode: CADUCIDAD` | núcleo |
| Crudo separado de cocido | Grupos de almacenaje y matriz de compatibilidad (ver 2.3) | datos |
| Registro continuo de temperatura de cámaras | Falta: integración de sensores (ver 3.1) | por programar |
| Tiempo fuera de frío en andén | Falta (ver 3.2) | por programar |

## 2. Qué se configuró (sin programar)

Fuente: `apps/server/src/demo/nichos/frio.ts`, solo con comandos.

### 2.1 Zonas y ubicaciones

| Zona | Código | Ubicaciones | Atributos |
|---|---|---|---|
| Cámara de refrigeración 0 a 4 °C | `REF` | pasillos F1 y F2, 2 niveles, 2 posiciones | `kind: pallet_single`, `refrigerated`, un artículo y un lote |
| Cámara de congelación -18 °C | `CON` | pasillo C1 + `C-CUA` (cuarentena congelada) + `C-MERMA` | `frozen`, un artículo y un lote |

La cuarentena y la merma de congelados están **dentro** de la cámara: un
producto retenido sigue necesitando frío.

### 2.2 Familias y ajustes

Clases: `CFR-REFRIG` Refrigerados, con hijas `CFR-LACTEO` Lácteos y
`CFR-CARNE` Cárnicos frescos; `CFR-CONG` Congelados.

| Ajuste | Nivel | Valor |
|---|---|---|
| `outbound.allocation_strategy` | almacén CFR | `FEFO` |
| `inbound.putaway_strategy` | almacén CFR | `["empty_location"]` (tarima a posición vacía) |
| `inbound.putaway_zone_codes` | clase CFR-REFRIG / CFR-CONG | `["REF"]` / `["CON"]` |
| `inbound.temperature_range_c` | clase CFR-REFRIG | `{"min":0,"max":4}` |
| `inbound.temperature_out_of_range_action` | clase CFR-REFRIG | `reject` |
| `inbound.temperature_range_c` | clase CFR-CONG | `{"min":-30,"max":-15}` |
| `inbound.temperature_out_of_range_action` | clase CFR-CONG | `quarantine` |
| `outbound.min_remaining_shelf_life_days` | CFR-LACTEO / CFR-CARNE / CFR-CONG | 5 / 3 / 30 |
| `ui.theme` | almacén CFR | preset `glaciar` |

El mismo ajuste con dos valores en dos clases es lo que hace que el yogur a
9 °C se rechace y los nuggets a -12 °C entren retenidos: la diferencia de
negocio vive en la configuración, no en el código.

### 2.3 Crudo y cocido no se mezclan (reglas de almacenaje)

El escenario base no lo siembra; se agrega así (pantalla **Reglas de
almacenaje** o por API):

```text
storage_group.create  { code: "CRUDO",  name: "Cárnico crudo",  category: "food_safety", preferredZoneCodes: ["REF"] }
storage_group.create  { code: "COCIDO", name: "Listo para comer", category: "food_safety" }
storage_group.assign  { groupCode: "CRUDO",  targetKind: "item_class", targetCode: "CFR-CARNE" }
storage_group.assign  { groupCode: "COCIDO", targetKind: "item", targetCode: "FRI-BACHOCO-NUGGETS-500" }
storage_group.rule_set { groupA: "CRUDO", groupB: "COCIDO", separation: "below", warehouseCode: "CFR",
                         note: "Lo listo para comer siempre arriba de lo crudo (goteo)" }
```

`separation` acepta `location`, `adjacent`, `aisle`, `zone` y `below` (el grupo A
siempre abajo del B). Lo revisa `applyMovement` en cada movimiento, como la temperatura.

### 2.4 Reglas propias útiles en frío

- Plantilla `temperatura_al_recibir` (`receive.validate`): exige capturar la
  temperatura de todo artículo refrigerado o congelado, aunque su clase no
  tenga rango.
- Regla JSON "si el camión llegó caliente, toda la recepción a cuarentena":
  hoy el rango se revisa por línea; para la unidad completa se necesita el dato
  del camión. Se puede pedir con `require_field` en `receive.validate`
  (`data.temp_caja_c`) y bloquear o pedir aprobación arriba de 4 °C:

```json
{
  "code": "CFR-CAJA-CALIENTE", "name": "Caja del camión arriba de 4 °C", "hook": "receive.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] },
    "then": [{ "action": "require_field", "field": "data.temp_caja_c", "label": "Temperatura de la caja del camión (°C)" }]
  }
}
```

  Comparar ese dato contra 4 °C y mandar la línea a cuarentena es una regla en
  código (el JSON no compara un dato capturado contra un número y cambia el
  destino); ver 3.2.

## 3. Qué haría falta programar

### 3.1 Monitoreo continuo de cámaras

Propuesta (no está programado; las flechas punteadas son lo que falta):

```mermaid
flowchart LR
  S(["Sensor o pasarela"]) -.->|mensaje lectura@1 firmado| A["Bandeja de integraciones"]
  A -.-> B["camera.reading_record"]
  B -.-> C[("wms.camera_reading")]
  B -.->|fuera de rango| D["Evento camera.out_of_range"]
  D -.-> E["Suscriptor onEvents:<br/>retener la zona y avisar"]
  C -.-> F(["Gráfica por cámara"])
```

Hoy la temperatura se mide al recibir. Una cámara que se calienta de noche
afecta todo lo que guarda. Lo que haría falta, con las piezas del sistema:

1. **Migración** `NNN_lecturas_camara.sql` con `wms.camera_reading` (zona,
   sensor, fecha, °C), protegida, inmutable y con RLS. El SQL completo está en
   el [manual estándar, 17.5](estandar.md#175-una-migración).
2. **Comando** `camera.reading_record { warehouseCode, zoneCode, sensorCode, readAt, celsius }`
   que inserte la lectura y, si sale del rango de la zona (un ajuste nuevo
   `camera.range_c` por zona, por ejemplo `{min:-25,max:-18}` en CON),
   emita `camera.out_of_range`.
3. **Integración de sensores**: los registradores con Wi-Fi o una pasarela
   mandan cada lectura a la bandeja, un endpoint con su llave de API limitada
   a `camera.reading_record` y un mapeo:

```text
apikey.create   { name: "sensores", permissions: ["camera.reading_record"] }
endpoint.create { code: "SENSORES", name: "Sensores de cámaras", secretEnv: "SENSORES_SECRET", apiKeyName: "sensores" }
mapping.publish { endpointCode: "SENSORES", messageType: "lectura@1", targetCommand: "camera.reading_record",
                  mapping: { "fields": { "warehouseCode": { "const": "CFR" }, "zoneCode": "$.camara",
                                         "sensorCode": "$.sensor", "readAt": "$.fecha",
                                         "celsius": { "path": "$.temp", "type": "number" } } } }
```

   Cada mensaje trae `X-Almacen-Message-Id` (sensor + fecha), así un reenvío
   de la pasarela no duplica la lectura.
4. **Reacción**: un suscriptor `onEvents` que, ante `camera.out_of_range`
   sostenido (por ejemplo tres lecturas seguidas), encole un trabajo que llame
   `camera.excursion_hold` (ejemplo en el [manual estándar, 17.1](estandar.md#171-un-comando))
   para retener los lotes de esa cámara hasta que calidad dictamine, y avise
   por webhook.
5. **Pantalla**: gráfica por cámara en Indicadores o una página propia, y la
   ruta en `pantallas.spec.ts`.

Mientras no exista, la recomendación honesta es llevar el registro en el
sistema del fabricante del registrador y, ante una excursión, retener los
lotes con `lot.hold`.

### 3.2 Tiempo fuera de frío y caja del camión

Propuesta (regla en código, no viene activada):

```mermaid
flowchart LR
  A(["receive.validate"]) --> B{"¿Trae data.temp_caja_c?"}
  B -->|no| C["require_field: temperatura<br/>de la caja del camión"]
  B -->|sí| D{"¿Arriba del límite?"}
  D -->|sí| E(["Aviso o aprobación"])
  D -->|no| F(["Sigue"])
```

- Guardar en la recepción la temperatura de la caja del camión y la hora en
  que se abrió la puerta (un campo personalizado de `receipt` sirve para
  capturarlos sin programar).
- Una regla en código en `receive.validate` que lea `data.temp_caja_c` y, arriba
  del límite, devuelva `require_approval` (calidad decide) en vez de bloquear.
- Medir el tiempo entre recibir y acomodar de cada tarima fría (los
  movimientos `receive` y `putaway` ya tienen hora) y avisar con
  `task.assign`/`set_priority` para que el acomodo de lo frío vaya primero:

```json
{
  "code": "CFR-FRIO-PRIMERO", "name": "Acomodar lo frío primero", "hook": "task.assign",
  "definition": {
    "when": { "all": [{ "field": "task.kind", "op": "eq", "value": "putaway" },
                      { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] }] },
    "then": [{ "action": "set_priority", "value": 5 }]
  }
}
```

  Esta última ya funciona hoy sin programar.

### 3.3 Peso en el saldo

El peso real de cada movimiento queda en `actual_weight_kg`, pero el saldo
sigue en piezas o en kilos según la unidad base. Para producto de peso
variable vendido por pieza (pieza de queso, pierna de cerdo) falta llevar el
peso acumulado por saldo (ver [docs/procesos/ubicaciones.md](../../procesos/ubicaciones.md)).

## 4. Sembrar el escenario

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["Migración con leche por vencer"]
  B --> C["Recepción con temperatura por línea"]
  C --> D["Acomodo, dictamen, pedidos FEFO,<br/>merma y conteo"]
  D --> E(["Resumen de pasos y excepciones"])
  C -.->|nuggets a -12 °C retenidos,<br/>yogur a 9 °C rechazado| X["Excepciones"]
```

```bash
pnpm seed:nicho frio                 # organización NICHO-FRIO
pnpm seed:nicho frio -- --completo   # 8 racks por pasillo, 30 pedidos, 8 tarimas por línea
```

Usuarios: `admin_frio`, `cfr_supervisor`, `cfr_operador` y `cfr_calidad`; las
contraseñas se imprimen una vez y se piden cambiar al entrar.

| Paso del día | Qué pasa | Excepción que el sistema detiene o resuelve |
|---|---|---|
| Arranque por migración | Un lote de leche `LECHE-ANT` que vence en 3 días, cargado con `inventory.load` | — |
| Recepción | Temperatura por línea (3 °C refrigerado, -20 °C congelado) | Nuggets a -12 °C: entran retenidos a `C-CUA` |
| | | Yogur a 9 °C: "fuera del rango 0 a 4 °C", rechazo en andén |
| Acomodo | Tarima a posición vacía de su cámara | Vegetales congelados a `F2-01-01-01` (refrigeración) con motivo: bloqueado igual |
| Dictamen | Calidad rechaza los nuggets (cristales de hielo) y pasan a dañado | — |
| Pedidos | Leche, yogur, pechuga por kilo (10.5 kg) y vegetales; ola FEFO | La leche con 3 días no se asigna (lácteos piden 5) |
| Merma | Se ajusta la leche por caducidad con motivo `CADUCIDAD` | — |
| Conteo | Conteo cíclico de congelados | — |

## 5. Probarlo

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t cadena fría"]) --> B["Un día del escenario"]
  B --> C{"¿Retención, rechazo, merma,<br/>FEFO y kilos bien?"}
  C -->|sí| D(["Verde"])
  C -->|no| E(["Rojo con el paso que falló"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_frio npx vitest run test/nichos.test.ts -t "cadena fría"
```

"cadena fría > un día" revisa una retención y un rechazo por temperatura, el
bloqueo de congelado en refrigeración, el dictamen, una merma (categoría
`shrinkage`), que la leche por vencer no se asignó, que el pollo se surtió con
decimales (10.5 kg por pedido) y que los saldos cuadran con el libro.

Para la integración de sensores (3.1), la prueba natural está en
`test/integrations.test.ts`: manda dos veces el mismo mensaje y revisa una sola
lectura; manda una fuera de rango y revisa el evento.

## 6. Capturas de este nicho

Salen de `pnpm seed:nicho frio` con el tema glaciar, en
la rama `capturas` (`frio/<escritorio|tableta|celular>/<pantalla>.png`); `pnpm capturas:bajar` las copia a `docs/img/`.

| Celular: recibir con temperatura | Celular: contar | Escritorio: ajustes por clase |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="200" alt="Recibir en celular, frigorífico"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true" width="200" alt="Contar en celular, frigorífico"> | ![Ajustes del frigorífico](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true) |
