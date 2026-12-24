# Diagramas de almacen-abierto

Diagramas en Mermaid (GitHub los dibuja solos). Describen cómo está hecho el
sistema hoy; si cambias el flujo, cambia también el diagrama.

## 1. Un solo camino para escribir

Todo lo que cambia datos, venga de donde venga, es un comando con nombre que
corre en una sola transacción.

```mermaid
flowchart LR
  P[Pantallas web] --> BUS
  RF[Terminal RF / celular<br/>con cola sin señal] --> BUS
  API[API REST + llaves] --> BUS
  IMP[Migración<br/>plantilla + ensayo] --> BUS
  INT[Bandeja de integraciones<br/>JSON y EDI X12] --> BUS
  IA[Asistente de IA<br/>solo propone con ensayo] -.-> BUS
  BUS{{Bus de comandos<br/>esquema, permiso, alcance,<br/>idempotencia, aprobación}}
  BUS --> TX
  subgraph TX[Una transacción de Postgres]
    C[Cambio en tablas]
    M[Movimiento inmutable<br/>applyMovement]
    A[Auditoría]
    O[Evento en outbox]
  end
  TX --> W[Worker: sella la auditoría,<br/>publica eventos, corre la cola]
  W --> WH[Webhooks firmados<br/>con reintentos]
```

Las capas `plugin` y `local` se enganchan antes, después o en lugar del
handler, pero el esquema, los permisos, la aprobación y las reglas de
inventario se aplican igual (prueba: `test/cumplimiento.test.ts`, "capas de
comandos").

## 2. Una instrucción externa

```mermaid
flowchart TD
  E[Mensaje con sobre:<br/>id, tipo@versión, firma] --> F{¿Firma válida<br/>y a tiempo?}
  F -- no --> R1[Se rechaza en la puerta]
  F -- sí --> D{¿Ya llegó ese id?}
  D -- mismo contenido --> R2[Devuelve el resultado original]
  D -- otro contenido --> R3[Conflicto: no se procesa]
  D -- nuevo --> G[Se guarda tal cual: recibido]
  G --> MP{¿Hay mapeo activo<br/>para ese tipo?}
  MP -- no --> NR[Requiere revisión]
  MP -- sí --> V{¿La entrada es válida<br/>para SU comando?}
  V -- no --> NR
  V -- sí --> X[Ejecuta un solo comando<br/>con el id como llave]
  X -- ok --> EX[Ejecutado: cada movimiento<br/>guarda el id del mensaje]
  X -- regla de negocio --> RJ[Rechazado con motivo claro]
  X -- pide aprobación --> PA[Pendiente de aprobación]
  NR --> RP[Corregir mapeo o dato maestro<br/>y reprocesar]
  RJ --> RP
  RP --> MP
```

## 3. El recorrido de la mercancía

```mermaid
flowchart LR
  ASN[ASN / orden de compra<br/>o recepción ciega] --> REC[Recepción en andén<br/>lote, caducidad, serie,<br/>temperatura, LPN]
  REC -->|calidad| QC[Inspección /<br/>cuarentena]
  QC --> PUT
  REC -->|pedido esperando| XD[Cross-dock]
  REC --> PUT[Acomodo dirigido<br/>reglas y vista previa]
  PUT --> ALM[(Almacenaje)]
  ALM --> REA[Reabasto mín/máx<br/>o urgente]
  REA --> PICKLOC[(Ubicación de surtido)]
  ALM --> OLA
  PICKLOC --> OLA[Olas / sin ola<br/>asignación FIFO-FEFO]
  OLA --> SUR[Surtido RF<br/>discreto, lote, cluster, zona]
  SUR --> EMP[Empaque y cajas<br/>etiquetas ZPL / GS1-128]
  XD --> EMP
  EMP --> CAR[Carga de camión<br/>sello y patio]
  CAR --> EMB[Embarque<br/>945 / 856]
  ALM -.-> CON[Conteos cíclicos,<br/>ABC y físico]
  EMB -.-> DEV[Devoluciones RMA,<br/>RTV y destrucción]
  DEV -.-> ALM
```

## 4. Ajuste contra corrección de error humano

```mermaid
flowchart TD
  Q{¿La diferencia existe<br/>físicamente?}
  Q -- sí: merma, daño, robo --> AJ[inventory.adjust<br/>con motivo del catálogo]
  AJ --> AP1{¿Supera umbral<br/>de unidades o valor?}
  AP1 -- sí --> APR[Aprueba otra persona<br/>con segundo factor]
  AP1 -- no --> OK1[Aplicado: cuenta en exactitud]
  Q -- no: dedo equivocado,<br/>artículo o ubicación mal --> CO[movement.correct<br/>apunta al movimiento original]
  CO --> AP2{¿Es suyo, dentro de la<br/>ventana y bajo el umbral?}
  AP2 -- sí --> OK2[Inverso + movimiento correcto,<br/>ligados; cuenta como error de captura]
  AP2 -- no --> APR
  CO --> CH[Si ya se usó el inventario:<br/>muestra la cadena de movimientos]
```

## 5. Ciclo de una regla propia

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: probar (solo advierte)
  testing --> active: activar (si bloquea, aprueba otra persona)
  active --> paused
  paused --> active
  testing --> draft
  active --> testing
  draft --> archived
  testing --> archived
  active --> archived
  paused --> archived
  archived --> draft
  note right of testing
    rule.simulate corre un caso a mano
    o los últimos movimientos, sin escribir
  end note
```

Detalle de cada flujo: [manual de operación](manual-operacion.md),
[manual de administración](manual-administracion.md),
[reglas propias](manual-reglas-propias.md), [integraciones](integraciones.md)
y la [matriz de cumplimiento del plan](cumplimiento.md).
