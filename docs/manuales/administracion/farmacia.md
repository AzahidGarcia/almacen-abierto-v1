# Manual de administración: farmacia y dispositivos médicos

## En una pantalla

- **Qué es:** variante de nicho del manual de administración para un CEDIS farmacéutico: qué se configura, con qué valores y por qué (zonas con cuarentena, clases, ajustes, responsable sanitario, reglas propias, campos y tema).
- **Ve directo a:** [0. Cargar el ejemplo](#0-cargar-el-ejemplo) · [4. Responsable sanitario](#4-roles-el-responsable-sanitario) · [5. Reglas propias de farmacia](#5-reglas-propias-de-farmacia) · [9. Lo que todavía no cubre](#9-lo-que-todavía-no-cubre-con-honestidad)

Variante de nicho del [manual estándar](estandar.md). Aquí no se repite cómo
funciona cada pantalla: se dice **qué se configura en un CEDIS farmacéutico,
con qué valores y por qué**, y cómo se ve. Los pasos generales (cómo fijar un
ajuste, cómo simular una regla) están en el estándar; aquí se enlazan.

Almacén de ejemplo: **CEDIS farmacéutico de la marca ficticia "Botica
Alameda"** (código `FAR`, tema **Botica**), que surte a dos farmacias. Los
productos son reales (Tempra, Amoxil, Rivotril, Humulin N, Electrolit, BD
Plastipak…) con su fuente en `docs/procesos/nichos.md` §4.2.

![Inventario de Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true)

---

## 0. Cargar el ejemplo

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["Organización NICHO-FARMACIA<br/>y usuario admin_farmacia"]
  B --> C["Almacén FAR con zonas, clases,<br/>artículos y ajustes: solo comandos"]
  C --> D["Un día de operación con<br/>sus excepciones"]
  D --> E(["Lo que viene: capturas y manual.<br/>Lo que agregas tú: secciones marcadas"])
```

```bash
pnpm seed:nicho farmacia            # organización NICHO-FARMACIA, usuario admin_farmacia
pnpm seed:nicho farmacia -- --completo
```

El escenario monta el almacén **solo con comandos** y corre un día de
operación con sus excepciones. En este manual cada bloque dice si **viene en
el escenario** o si **lo agregas tú** siguiendo los pasos. Las capturas salen
del escenario: lo que agregas tú aparece en tus pantallas cuando lo configures.

**Qué cambia frente a un almacén estándar**

| Tema | Estándar | Farmacia |
|---|---|---|
| Recepción | Disponible al recibir | Todo a **cuarentena**; libera el responsable sanitario, que no es quien recibió |
| Temperatura | Ambiente | **Red fría 2 a 8 °C** con cuarentena fría; fuera de rango se rechaza en el andén |
| Controlados | — | Solo en la **jaula**, incluida su cuarentena; doble escaneo; los trabaja un rol |
| Rotación | FIFO | **FEFO** estricto; no se recibe con menos de 180 días ni se surte con menos de 90 |
| Ubicación | Mezcla permitida | **Un producto por hueco** (evita confundir presentaciones parecidas) |
| Retiro de lote | Ocasional | En horas: `lot.hold` y el lote deja de asignarse |

Base normativa (resumen de `docs/procesos/nichos.md` §3.4): Ley General de
Salud, Reglamento de Insumos para la Salud, Suplemento de la FEUM para
establecimientos y la Alta Directiva Sanitaria de COFEPRIS para distribuidores
(registrar lote y caducidad en cada transacción, conservar registros 3 años,
separar el producto sospechoso, trazabilidad para retiros). La guía de la OMS
(TRS 1025, anexo 7) pide áreas separadas para cuarentena, rechazado y
controlados, o un sistema electrónico con seguridad equivalente.

---

## 1. Layout: zonas con su propia cuarentena

![Ubicaciones de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

*Viene en el escenario.* La idea clave: **la cuarentena también es una
ubicación de almacenaje**, así que lo frío necesita cuarentena fría y lo
controlado, cuarentena controlada.

| Zona | kind | Ubicaciones | Atributos | Por qué |
|---|---|---|---|---|
| `AND`, `SAL`, `DEV` | dock, staging, storage | `REC-01`, `PREP-01`, `EMB-01`, `DEV-01` | — | Comunes a todo almacén |
| `CUA` Cuarentena (ambiente) | quarantine | `CUA-01`, `CUA-02` | uso y tipo `quarantine` | Lo recibido espera dictamen |
| `GEN` General 15 a 25 °C | storage | `A`/`B`-rack-nivel-posición, 3 niveles × 2 posiciones, anaquel | `allowMixedItems: false`, `allowMixedLots: true` | Un producto por hueco; lotes del mismo producto sí |
| `RED` Red fría 2 a 8 °C | cold | `R-01-01-01`… y `R-CUA` | `temperatureClass: refrigerated`, un producto por hueco | Insulinas; `R-CUA` es la cuarentena fría |
| `CTRL` Jaula de controlados | controlled | `K-01-01-01`… y `K-CUA` | `controlled: true` | Psicotrópicos; `K-CUA` es la cuarentena controlada |

Comando con que se genera el almacén general (sección 2.5 del estándar):

```json
{ "warehouseCode": "FAR", "zoneCode": "GEN", "role": "storage", "aisles": ["A", "B"],
  "racks": 6, "levels": 3, "positions": 2, "kind": "shelf",
  "allowMixedItems": false, "allowMixedLots": true }
```

Y la cuarentena fría, una sola ubicación con la temperatura de la cámara:

```json
{ "warehouseCode": "FAR", "zoneCode": "RED", "code": "R-CUA", "role": "quarantine",
  "kind": "quarantine", "temperatureClass": "refrigerated" }
```

---

## 2. Clases, grupos y artículos

![Reglas de almacenaje de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas.png?raw=true)

### 2.1 Clases (vienen en el escenario)

| Clase | Padre | Artículos |
|---|---|---|
| `FAR-MED` Medicamentos | — | Tempra, Aspirina, Amoxil, Omeprazol, Metformina, Electrolit |
| `FAR-REDFRIA` Red fría (2 a 8 °C) | `FAR-MED` | Humulin N frasco y KwikPen |
| `FAR-CTRL` Controlados | `FAR-MED` | Rivotril (clonazepam 2 mg) |
| `FAR-DISP` Dispositivos médicos | — | Jeringa BD Plastipak 3 ml |

Las subclases heredan lo de `FAR-MED` (FEFO, vida mínima) y fijan solo lo
suyo (zona, temperatura).

### 2.2 Artículos

Ejemplo real: la insulina Humulin N se conserva de 2 a 8 °C y no se congela
(información para prescribir). Se da de alta con lote, caducidad y
temperatura:

```json
{ "sku": "FAR-HUMULIN-N-10ML", "description": "Humulin N (Lilly) Insulina humana isófana 100 UI/ml (Frasco ámpula de 10 ml)",
  "itemClassCode": "FAR-REDFRIA", "baseUom": "PZA", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

Y el clonazepam como controlado: `"controlled": true`, clase `FAR-CTRL`.

### 2.3 Grupos y restricciones (los agregas tú)

Las clases ya mandan a cada producto a su zona; los grupos hacen que **la zona
no acepte nada más**, para que nadie llene la cámara fría con producto de
ambiente "porque había lugar".

1. **Reglas de almacenaje → Grupos → Nuevo grupo**:
   ```json
   { "code": "FAR-G-FRIO", "name": "Red fría", "category": "temperature", "preferredZoneCodes": ["RED"] }
   { "code": "FAR-G-CTRL", "name": "Controlado", "category": "pharma", "preferredZoneCodes": ["CTRL"] }
   ```
2. **Asignar o quitar un grupo**: `FAR-G-FRIO` a la clase `FAR-REDFRIA`;
   `FAR-G-CTRL` a la clase `FAR-CTRL`.
3. **Compatibilidad → Restricciones por zona**: zona `RED` **solo acepta**
   `FAR-G-FRIO`; zona `CTRL` **solo acepta** `FAR-G-CTRL`.
   ```json
   { "warehouseCode": "FAR", "zoneCode": "RED", "groupCode": "FAR-G-FRIO", "mode": "only" }
   ```
4. Pestaña **Por artículo** con `FAR-HUMULIN-N-PEN`: debe decir que tiene
   `FAR-G-FRIO` heredado de la clase `FAR-REDFRIA` y zona preferida `RED`.

El núcleo ya impide que un controlado salga de la jaula: en el escenario,
mover el Rivotril a `A-01-01-01` se rechaza con "FAR-RIVOTRIL-2-30 es un
artículo controlado: solo se guarda en ubicaciones controladas…".

---

## 3. Ajustes

![Ajustes de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ajustes.png?raw=true)

En **Ajustes**, escribe `FAR-HUMULIN-N-PEN` en "Ver para el artículo": la
columna **origen** muestra qué viene del almacén y qué de la clase.

| Ajuste | Nivel | Valor | Por qué | Origen |
|---|---|---|---|---|
| `outbound.allocation_strategy` | almacén `FAR` | `"FEFO"` | Sale primero lo que caduca primero | escenario |
| `outbound.min_remaining_shelf_life_days` | almacén `FAR` | `90` | Política de las farmacias cliente | escenario |
| `inbound.receive_to_quarantine` | almacén `FAR` | `true` | Todo espera la liberación sanitaria | escenario |
| `inbound.min_shelf_life_days` | almacén `FAR` | `180` | No se recibe un lote con menos de 180 días | escenario |
| `inbound.putaway_zone_codes` | almacén `FAR` | `["GEN","CUA"]` | Zonas de acomodo por defecto | escenario |
| `inbound.putaway_zone_codes` | clase `FAR-REDFRIA` | `["RED"]` | Lo frío a la cámara | escenario |
| `inbound.putaway_zone_codes` | clase `FAR-CTRL` | `["CTRL"]` | Lo controlado a la jaula | escenario |
| `inbound.temperature_range_c` | clase `FAR-REDFRIA` | `{"min":2,"max":8}` | Rango de la red fría | escenario |
| `inbound.temperature_out_of_range_action` | clase `FAR-REDFRIA` | `"reject"` | Fuera de rango no entra | escenario |
| `ui.theme` | almacén `FAR` | tema Botica | Ver sección 7 | escenario |
| `inbound.require_temperature` | clase `FAR-REDFRIA` | `true` | Que nadie reciba insulina sin capturar temperatura | agregas tú |
| `inbound.allow_keyed_entry` | clase `FAR-CTRL` | `false` | En controlados se escanea, no se teclea | agregas tú |
| `lpn.allow_mixed_lots` | almacén `FAR` | `false` | Una tarima o caja, un lote: el retiro es exacto | agregas tú |
| `location.pick_forbid_mixed_expiry` | almacén `FAR` | `true` | En surtido, una sola caducidad por hueco | agregas tú |
| `security.mfa_required_roles` | organización | `["admin","supervisor","responsable_sanitario"]` | Quien libera y retiene, con segundo factor | agregas tú |

Resultado en piso (escenario): una segunda entrega de insulina a **11 °C** se
rechaza en el andén y se registra con `receipt.refuse` motivo `temperature`;
un Amoxil que caduca en **60 días** se rechaza por vida corta.

---

## 4. Roles: el responsable sanitario

```mermaid
flowchart LR
  A(["Copiar Supervisión como<br/>responsable_sanitario"]) --> B["Dejar ver, inspeccionar,<br/>retener y liberar"]
  B --> C["user.set_roles con alcance<br/>solo al almacén FAR"]
  C --> D(["Libera cuarentenas"])
  D -.->|lo recibió esa misma persona| X["No puede liberarlo"]
```

![Roles de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/roles.png?raw=true)

*Lo agregas tú.* En el escenario el responsable de calidad usa el rol
Supervisión; en una farmacia real conviene un rol propio, con lo justo:

1. **Roles y permisos → Nuevo rol** (o **Copiar como…** desde Supervisión y
   quitar lo que sobra).
2. Código `responsable_sanitario`, nombre "Responsable sanitario".
3. Permisos:
   ```json
   { "code": "responsable_sanitario", "name": "Responsable sanitario",
     "permissions": ["me.*", "view.*", "report.run", "approval.decide",
       "receipt.inspection_decide", "lot.hold", "lot.release",
       "inventory.hold_place", "inventory.hold_release", "inventory.change_status",
       "disposal.create", "count.plan_create", "count.submit"] }
   ```
4. Asígnalo a la persona (`user.set_roles`) con alcance solo al almacén `FAR`.

Cuatro ojos que ya trae el sistema y que esta operación necesita: quien
recibió no puede liberar la cuarentena; liberar un lote retenido lo hace otra
persona (`inventory.release_requires_other_person`); la destrucción
(`disposal.create`) siempre pide aprobación y deja método, testigo y folio.

---

## 5. Reglas propias de farmacia

Cada regla sigue el ciclo del estándar: [borrador, simular, en prueba y activar](estandar.md#93-crear-una-regla-paso-a-paso). Dónde actúa cada una:

```mermaid
flowchart LR
  A["Asignación"] --> B["Tareas"] --> C["Surtir"] --> D["Ajustar"]
  R3["5.3 Farmacia Centro: 120 días"] -.-> A
  R2["5.2 Controlados solo al responsable"] -.-> B
  R1["5.1 Doble escaneo de controlados"] -.-> C
  R4["5.4 Ajuste de controlados con aprobación"] -.-> D
```

![Reglas propias de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true)

*Las agregas tú.* Cuatro reglas, del ciclo completo: crear, simular, probar y
activar (sección 9 del estándar).

### 5.1 Doble escaneo de controlados al surtir

```mermaid
flowchart LR
  A(["Surtir"]) --> B{"¿Artículo controlado?"}
  B -->|no| Z(["Sigue normal"])
  B -->|sí| C["La pistola pide un segundo escaneo"]
  C --> D{"¿Coincide con el SKU o<br/>un código del artículo?"}
  D -->|sí| Z
  D -->|no| C
  B -.->|la regla falla| X["Detener por seguridad"]
```

1. **Reglas propias → Plantillas → Controlados con doble escaneo al surtir**.
2. Código `FAR-CTRL-2ESC`, **Aplica a**: almacén `FAR`.
   ```json
   { "template": "controlado_doble_escaneo", "code": "FAR-CTRL-2ESC", "scope": { "kind": "warehouse", "code": "FAR" } }
   ```
   La plantilla ya trae *detener por seguridad* si la regla falla.
3. **Simular** con un caso a mano: `item.controlled = true`. El resultado
   debe decir que la regla pediría el segundo escaneo.
4. **Probar** dos días; en **Historial → Lo que ha hecho** verás cada surtido
   de Rivotril que la habría disparado.
5. **Activar**. Como pide un dato, otra persona aprueba la activación en
   **Aprobaciones**. Desde ahí, al surtir un controlado la pistola pide un
   segundo escaneo que debe coincidir con el SKU o un código de barras del
   artículo.

### 5.2 Los controlados solo los trabaja el responsable

```mermaid
flowchart LR
  A(["Se crea una tarea"]) --> B{"¿Artículo controlado?"}
  B -->|sí| C(["Reservada al rol<br/>responsable_sanitario"])
  B -->|no| D(["Para cualquier operador"])
```

Plantilla **Controlados solo los trabaja un rol**:

```json
{ "template": "controlado_solo_rol", "code": "FAR-CTRL-ROL", "params": { "role": "responsable_sanitario" },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simula con fuente **tareas abiertas**: lista qué tareas cambiarían de dueño.
Ojo al activarla: el operador ya no verá las tareas de Rivotril en
"siguiente tarea", así que el responsable debe estar en turno.

### 5.3 Farmacia Centro pide 120 días de vida

```mermaid
flowchart LR
  A(["Asignar un pedido"]) --> B{"¿Cliente Farmacia Centro?"}
  B -->|sí| C["Vida mínima 120 días"]
  B -->|no| D["Vida mínima 90 días"]
  C --> E["Gana la más exigente"]
  D --> E
  E --> F{"¿Hay lote que cumpla?"}
  F -->|sí| G(["Lote FEFO que cumple"])
  F -->|no| H(["La línea queda sin inventario"])
```

La política general es 90 días; un cliente puede pedir más:

```json
{ "template": "cliente_fefo_dias", "code": "FAR-CENTRO-120", "params": { "customerCode": "FAR-FARMACIACENTRO", "minDays": 120 },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

Simula con **pedidos abiertos**: la pantalla muestra, por línea, qué lote
salía antes y cuál saldría con la regla, y qué líneas se quedarían sin
inventario. Otra forma sin regla: `customer.rotation_set` con
`minShelfLifeDays: 120` (gana la vida mínima más exigente).

### 5.4 Un ajuste en controlados siempre lo aprueba otra persona

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"¿Artículo controlado?"}
  B -->|no| C(["Umbrales normales"])
  B -->|sí| D(["Pendiente: lo aprueba<br/>el responsable sanitario"])
  E(["count.submit o movement.correct"]) --> F(["Nunca se bloquean"])
```

Una diferencia en controlados se investiga, no se ajusta sin más. Regla nueva
(no es plantilla):

1. **Nueva regla**, código `FAR-CTRL-AJUSTE`, **Cuándo se revisa**: *Al
   ajustar*.
2. **Si…**: `item.controlled` igual a `true`.
3. **Entonces…**: *Pedir aprobación de otra persona* con el mensaje
   `Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario.`
   ```json
   { "when": { "field": "item.controlled", "op": "eq", "value": true },
     "then": [ { "action": "require_approval", "message": "Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario." } ] }
   ```
4. **Simular** con el caso `item.controlled = true`, `command.name =
   inventory.adjust`. Activar con aprobación.

El conteo (`count.submit`) y la corrección de errores (`movement.correct`)
nunca se bloquean: siempre se puede registrar lo que hay.

---

## 6. Campos y reportes

![Campos personalizados de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/campos.png?raw=true)

*Los agregas tú.*

| Entidad | Código | Tipo | Para qué |
|---|---|---|---|
| Artículo | `registro_sanitario` | texto, obligatorio | Número de registro ante COFEPRIS |
| Artículo | `tipo_controlado` | lista: Psicotrópico, Estupefaciente, No aplica | Clasificar el libro de controlados |
| Socio (cliente) | `licencia_sanitaria` | texto | Licencia o aviso de la farmacia cliente |
| Recepción | `certificado_analisis` | texto | Folio del certificado que revisa el responsable |

```json
{ "entity": "item", "code": "registro_sanitario", "label": "Registro sanitario", "dataType": "text", "required": true, "maxLength": 40 }
```

Un obligatorio nuevo se exige a los artículos que se den de alta desde ese
momento; los existentes se completan con **Capturar o corregir valores**.

![Reportes de FAR](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reportes.png?raw=true)

**Reporte "Libro de controlados"**: fuente *Movimientos de inventario*;
columnas Fecha y hora, Tipo, SKU, Lote, Desde, Hacia, Cantidad, Usuario;
filtro *Clase de artículo* igual a `FAR-CTRL`; orden por fecha. Compartirlo con
`responsable_sanitario` y bajarlo a Excel cada mes.

**Reporte "Caducidades a 180 días"**: fuente *Inventario*; filtro *Días para
caducar* menor o igual que 180; columnas Ubicación, SKU, Lote, Caducidad,
Disponible.

---

## 7. Tema Botica

![Apariencia Botica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/apariencia.png?raw=true)

*Viene en el escenario* (`ui.theme` a nivel almacén `FAR`), así que solo
quien entra a `FAR` lo ve:

```json
{ "preset": "botica", "brandName": "Botica Alameda", "primary": "#0f5c4d", "accent": "#c2410c",
  "background": "#f3f7f6", "surface": "#ffffff", "text": "#10201c", "nav": "#0b3d34",
  "font": "humanista", "radius": 8, "density": "comfortable", "fontScale": 1 }
```

Verde farmacia con acento terracota y letra humanista. Para cambiarlo:
**Personalizar → Aplicar a: Solo el almacén FAR → Temas listos → Botica**, y
ajusta color por color. Así se ve en la terminal:

![RF en Botica Alameda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true)

---

## 8. Lo que el sistema detiene en el día de ejemplo

| Excepción | Qué hace el sistema | Configuración que lo causa |
|---|---|---|
| Insulina a 11 °C | Rechaza la línea; se registra como discrepancia | rango y acción de `FAR-REDFRIA` |
| Amoxil con 60 días de vida | Rechaza la línea | `inbound.min_shelf_life_days = 180` |
| Clonazepam a un anaquel general | Rechaza el movimiento | ubicación `controlled` |
| Alerta sanitaria de un lote de Electrolit (caso real: lote M24J477, reportado como robado) | `lot.hold`; el lote no se asigna a ningún pedido | retención de lote |
| Quien recibió intenta liberar | No puede: libera el responsable | cuarentena con dictamen |

## 9. Lo que todavía no cubre (con honestidad)

- Trazabilidad hacia adelante de un lote (a qué clientes salió) en una sola
  consulta: hoy se reconstruye con movimientos y pedidos.
- Validar la receta o licencia del cliente antes de surtir un controlado (el
  campo `licencia_sanitaria` lo guarda, pero ninguna regla puede comparar su
  vigencia todavía).
- Monitoreo continuo de temperatura de cámaras.
- El libro de controlados con el formato oficial (el reporte armable da los
  datos, no el formato).
