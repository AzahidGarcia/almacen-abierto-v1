# Labor: estándares, rendimiento y tiempo indirecto

Bloque: patio, andenes y labor · Rama: `bloque-patio` · Código: `apps/server/src/modules/labor.ts` · Pruebas: `apps/server/test/labor.test.ts`

## Por qué importa

La mano de obra suele ser el costo más grande de un centro de distribución. Contar "tareas por hora" (lo que ya hacía `view.productivity`) no sirve para comparar personas: surtir 40 piezas de una ubicación no pesa lo mismo que 2 piezas de 5 ubicaciones. Un sistema de labor compara contra un **estándar**: cuánto debería tardar esa tarea en particular. Así el 100 % significa "trabajó al ritmo esperado" sin importar qué le tocó, y el supervisor puede entrenar o redistribuir con datos y no con impresiones.

## Roles

| Rol | Qué hace | En almacen-abierto |
|---|---|---|
| Ingeniería / mejora continua | Define y revisa estándares por tipo de tarea | `labor.standard_set`, `labor.standard_archive` (supervisor) |
| Supervisor de turno | Revisa rendimiento por persona y turno, registra tiempo indirecto de grupo (juntas), anula capturas erróneas | `view.labor_performance`, `labor.indirect_log`, `labor.indirect_void` |
| Operador / patiero | Toma tareas (empieza su tiempo), marca su propio tiempo indirecto | `task.claim`, `yard.move_claim`, `labor.indirect_start` / `stop` |

## Catálogo de procesos

### 1. Estándares por tipo de tarea
- Estándar = segundos fijos por tarea + segundos por unidad + segundos por ubicación visitada, por almacén y tipo de tarea (`putaway`, `pick`, `count`, `replenish`, `move`, `yard_move` y los que agreguen otros módulos).
- Un cambio no reescribe la historia: el estándar anterior se archiva y el nuevo vale desde ese momento. Cada tarea se evalúa con el estándar vigente cuando terminó.
- Variantes reales que quedan pendientes: estándar por zona, por tipo de equipo (montacargas vs patín), por rango de cantidad, y tiempos de recorrido por distancia.
- Excepciones: tipo de tarea sin estándar (la tarea cuenta, pero no suma al porcentaje y se reporta como "sin estándar"); quitar un estándar que no existe.

### 2. Tiempo real de las tareas
- Inicio = cuando la persona toma la tarea (`task.claim`, `yard.move_claim`). Fin = cuando se termina.
- Excepciones:
  - Tarea confirmada sin tomarla (sin inicio): su tiempo se estima desde la actividad anterior de la misma persona en el mismo turno, con tope (`labor.max_gap_minutes`). Se reporta como "estimada".
  - Sin actividad anterior: la tarea queda "sin tiempo" y no entra al porcentaje, para no inflarlo.
  - Tarea soltada sin avanzar: se borra su inicio para que no se le cargue a quien la tome después.

### 3. Turnos
- Turnos por almacén con hora local de inicio y fin (`labor.shifts`); un turno puede cruzar la medianoche y cuenta en el día en que empezó.
- Excepción: actividad fuera de todo turno se agrupa como "sin turno".

### 4. Tiempo indirecto
- Tiempo pagado que no produce tareas: junta, limpieza, espera, capacitación, mantenimiento, descanso, otro (lista ajustable `labor.indirect_reasons`).
- La persona lo abre y lo cierra; el supervisor puede registrarlo después con inicio y fin.
- Excepciones: motivo que no existe, dos abiertos a la vez, registros que se enciman, fin antes del inicio o en el futuro, captura a la persona equivocada (se anula con motivo; no se borra).

### 5. Rendimiento por persona y turno (vista del supervisor)
- Por persona, fecha de turno y turno: tareas, unidades, ubicaciones, minutos ganados, minutos reales, minutos indirectos por motivo, minutos sin registrar (del primer al último registro, lo que no es tarea ni indirecto) y **rendimiento % = ganado ÷ real** de las tareas con estándar y tiempo.
- Desglose por tipo de tarea con su propio porcentaje.
- Pantalla `Labor` (`/labor`): indicadores del periodo, tabla por persona y turno, estándares con alta rápida, tiempo indirecto con anulación, y botones para marcar el propio tiempo indirecto.

## Relación con lo que ya existía

`view.productivity` (analytics.ts) promedia minutos por tarea y tareas por hora usando `finished_at - started_at`. Al revisarlo se encontró que la mayoría de las tareas guardaban `started_at` en el mismo instante que `finished_at` (se fijaba al confirmar), así que el promedio salía en cero. Ahora `task.claim` marca el inicio, lo que también corrige ese reporte. `view.productivity` se dejó igual; `view.labor_performance` es la vista nueva contra estándar.

## Ajustes

| Ajuste | Por defecto | Niveles |
|---|---|---|
| `labor.shifts` | T1 06–14, T2 14–22, T3 22–06 | organización, almacén |
| `labor.indirect_reasons` | junta, limpieza, espera, capacitacion, mantenimiento, descanso, otro | organización, almacén |
| `labor.max_gap_minutes` | 30 | organización, almacén |

## Fuentes públicas consultadas

1. Infios (glosario), "Engineered labor standards" (estándares por estudio de tiempos, descomposición en movimientos y holguras): https://www.infios.com/en/knowledge-center/glossary/wms-engineered-labor-standards
2. Oracle E-Business Suite, Labor Management (estándares con tiempo de transacción, recorrido y ocio; transacciones sin estándar excluidas del puntaje; comparación real contra esperado): https://docs.oracle.com/cd/E26401_01/doc.122/e48830/T211976T457707.htm
3. Umbrex, "Labor Management and Productivity Optimization" (desempeño contra estándar, separar causas del trabajador y estructurales, rutinas de inicio, mitad y cierre de turno): https://umbrex.com/resources/warehouse-management-system-playbook/labor-management-and-productivity-optimization/
4. SAP Help, Labor Management en el monitor del almacén (trabajo planeado vs ejecutado, labor directa e indirecta, tareas indirectas, que cada quien vea solo sus datos y el supervisor los de su grupo): https://help.sap.com/saphelp_ewm2007/helpdata/en/46/24f405795d4255e10000000a1553f6/content.htm
5. Oracle E-Business Suite, Yard Management (los movimientos del patio también se miden como trabajo): https://docs.oracle.com/cd/E26401_01/doc.122/e53453/T632044T632632.htm

Se usaron solo para entender el proceso; las fórmulas y el diseño son propios y están explicados en el código.

## Matriz de brechas

Base: commit `4703d90` (punto de partida de la rama `bloque-patio`).

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Estándar por tipo de tarea y almacén (fijo + unidad + ubicación) | falta | cumple | `labor.standard_set`; prueba "un cambio de estándar conserva el anterior…" |
| Historia de estándares (cada tarea con el vigente al terminar) | falta | cumple | misma prueba + cálculo con dos estándares de surtido |
| Validación de tipo de tarea y permisos | falta | cumple | prueba "valida el tipo de tarea y los permisos" |
| Inicio de tarea al tomarla | parcial (inicio = fin) | cumple | `task.claim`; prueba "tomar una tarea marca el inicio…" |
| Soltar sin avanzar borra el inicio | falta | cumple | misma prueba |
| Tarea sin inicio: estimada con tope | falta | cumple | prueba "calcula ganado contra real…" (2 estimadas) |
| Tarea sin inicio ni actividad previa no infla | falta | cumple | prueba "una tarea sin inicio ni actividad anterior…" |
| Tarea sin estándar se reporta aparte | falta | cumple | prueba "calcula ganado contra real…" |
| Turnos configurables, turno nocturno | falta | cumple | pruebas de `shiftOf` y "los turnos se configuran por almacén" |
| Rendimiento por persona y turno (%) | falta (solo tareas/hora) | cumple | `view.labor_performance`; prueba con tiempos simulados |
| Desglose por tipo de tarea | parcial | cumple | misma prueba (`byKind`) |
| Tiempo sin registrar | falta | cumple | misma prueba (10 min) |
| Tiempo indirecto con motivo (abrir / cerrar) | falta | cumple | prueba "se abre y se cierra con motivo válido…" |
| Motivo inválido / dos abiertos | falta | cumple | misma prueba |
| Registro del supervisor sin encimarse | falta | cumple | prueba "el supervisor registra tiempo pasado…" |
| Anular captura errónea (sin borrar) | falta | cumple | misma prueba |
| Movimientos del patiero cuentan como labor | falta | cumple | `yard_move` en `view.labor_performance` (cubierto por código; las pruebas de labor usan tareas de piso) |
| El operador no ve el rendimiento de otros | n/a | cumple | prueba "el operador no ve el rendimiento…" |
| Cada quien ve solo su rendimiento | falta | cumple | `view.my_labor`; prueba "el operador no ve el rendimiento de los demás, solo el suyo" |
| Vista para supervisor | falta | cumple | `apps/web/src/pages/Labor.tsx`, ruta `/labor`, e2e `pantallas.spec.ts` |

## Pendiente (con honestidad)

- **Registro de entrada y salida (reloj checador)**: el "tiempo sin registrar" se mide entre el primer y el último registro del turno, no contra el tiempo pagado. Con entrada/salida se podría medir utilización real (tiempo directo ÷ tiempo pagado).
- **Estándares más finos**: por zona, por equipo, por rango de cantidad, por distancia recorrida (requiere coordenadas de ubicaciones) y holguras (PF&D) explícitas.
- **Calificación y tablero de incentivos**: no hay niveles (excelente, estándar, lento) ni pago por desempeño; es decisión de cada empresa y tiene implicaciones laborales.
- **Tiempo indirecto encimado con tareas**: si alguien confirma una tarea mientras tiene indirecto abierto, ambos cuentan; falta advertirlo o cerrarlo solo.
- **Planeación de personal** (cuántas personas necesito mañana según el trabajo pendiente y los estándares).
- **Prueba de rendimiento** del cálculo con meses de historia: hoy se calcula en memoria por periodo; para periodos largos convendría una tabla resumen diaria.
