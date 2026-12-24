# Ubicaciones e ítems: research, brechas y estado

Bloque: configuración de ubicaciones (el "mapa" físico del almacén) y del maestro de artículo, más las reglas que deciden qué puede ir dónde. Es la base de todos los demás procesos: si una ubicación no sabe cuánto aguanta, a qué temperatura está o si está bloqueada, recibir, acomodar, surtir y contar operan a ciegas y el sistema solo funciona en el camino feliz.

Rama: `bloque-ubicaciones`. Pruebas del bloque: `apps/server/test/ubicaciones.test.ts` (26 pruebas). Reglas centralizadas en `apps/server/src/core/location-rules.ts`, llamadas desde `applyMovement` (`core/inventory.ts`) y desde el sugeridor de acomodo (`core/putaway.ts`).

---

## 1. Catálogo de procesos

### 1.1 Modelado del almacén (jerarquía)

**Qué es.** Describir el edificio como árbol: almacén > zona > pasillo > rack o bahía > nivel > posición. El código de ubicación es la "dirección" que se imprime en la etiqueta y se escanea en piso, y debe poder leerse sin sistema (A-12-03-02: pasillo A, bahía 12, nivel 3, posición 2).

**Quién.** Implementador o administrador del sistema al arranque; jefe de almacén cuando se reacomoda una nave o se agregan racks.

**Variantes que se ven en piso.**
- Numeración con ceros (A-01-02) o sin ellos; niveles con número o con letra (A-01-C-02).
- Pasillos con lado par e impar (izquierda par, derecha impar) para que el recorrido sea en zigzag dentro del pasillo.
- Recorrido en serpentina: un pasillo se recorre de ida y el siguiente de regreso, para no volver al cabezal en cada pasillo.
- Secuencia de surtido distinta a la de acomodo (por ejemplo, acomodar de atrás hacia adelante y surtir de adelante hacia atrás).
- Dejar huecos en la numeración (pasillo 10, 20, 30) para crecer sin renumerar.
- Ubicaciones sueltas que no siguen el patrón: andenes, preparación, cuarentena, devoluciones, virtuales (en tránsito, merma por investigar).

**Qué se configura.** Máscara del código y su relleno, rangos por segmento, sentido del recorrido, secuencia inicial (para continuar una nave), uso (almacenaje, surtido, recepción, preparación, embarque, devoluciones, cuarentena, virtual) y tipo físico.

**Excepciones.**
- La máscara produce códigos repetidos (falta una marca): se rechaza antes de crear nada.
- Generar sobre ubicaciones que ya existen: se omiten y se reporta cuántas.
- Generación enorme por error (un cero de más): tope por operación y vista previa con el total.
- Renumerar una nave con inventario: no se borra ni se cambia el código de una ubicación con saldo; se archiva vacía y se crea la nueva (pendiente: comando de "renombrar" con movimiento de todo su contenido).

### 1.2 Tipos de ubicación y atributos físicos

**Qué es.** Cada ubicación tiene forma física (tarima simple, doble profundidad, caja, anaquel, piso o bulk, flow rack, preparación, andén, cuarentena, devoluciones, virtual) y medidas útiles (alto, ancho, fondo). De eso salen sus capacidades: unidades, peso, volumen y "cuántas tarimas caben".

**Quién.** Ingeniería de almacén o implementador; supervisión cuando corrige una ubicación mal dada de alta.

**Excepciones.**
- Mover a una ubicación llena por unidades, peso, volumen o tarimas.
- Una tarima incompleta ocupa la posición de tarima completa (1.2 tarimas usan 2 lugares).
- El artículo no tiene peso o medidas en el maestro: el almacén decide si eso se rechaza (estricto) o si no cuenta para el límite.
- Bajar la capacidad de una ubicación que ya tiene más de lo nuevo: se permite pero se avisa, porque el inventario físico no desaparece.

### 1.3 Restricciones de contenido (mezclas)

**Qué es.** Reglas de qué puede convivir en la misma ubicación: artículos distintos, lotes distintos, caducidades distintas, dueños distintos (3PL). Es lo que evita, por ejemplo, que un surtidor tome el lote equivocado o que la mercancía de dos clientes de un 3PL se confunda.

**Quién.** Implementador, con el cliente; en 3PL lo pide el contrato.

**Excepciones.**
- Mezclar dueños donde no se permite.
- Mezclar caducidades del mismo artículo donde no se permite (la misma fecha en otro lote sí puede).
- Mezclar lotes o artículos donde no se permite.

### 1.4 Compatibilidad producto-ubicación

**Qué es.** El producto exige condiciones a la ubicación.
- **Temperatura:** ambiente, refrigerado, congelado. Un refrigerado en ambiente se echa a perder; uno de ambiente en congelación también puede dañarse.
- **Controlados:** medicamentos controlados (y en general alto valor) solo en jaula o bóveda con acceso restringido. La norma sanitaria pide áreas identificadas, de acceso restringido y separadas para cuarentena, rechazos y caducos.
- **Peligrosos:** cada artículo tiene clase de riesgo; hay clases que no pueden estar juntas (por ejemplo oxidantes junto a inflamables, ácidos junto a bases). Algunas parejas basta separarlas de ubicación; otras deben estar en zonas distintas. Además, muchos almacenes solo permiten peligrosos en ubicaciones aptas (gabinetes, jaulas o bodegas con contención).

**Quién.** Responsable de calidad o de seguridad e higiene define la tabla de segregación con base en las hojas de seguridad y la norma aplicable; el implementador la carga.

**Excepciones.**
- Refrigerado o congelado en ubicación de ambiente (y al revés).
- Controlado fuera de ubicación controlada.
- Peligrosos incompatibles en la misma ubicación o en la misma zona.
- Peligroso en ubicación no apta.
- Producto de cadena fría que pasa por el andén de recepción o por preparación: esas ubicaciones son de paso y no se validan por temperatura; la regla se aplica en almacenaje, surtido, cuarentena y devoluciones.
- Se declara una incompatibilidad nueva cuando ya hay producto junto: el sistema avisa dónde, para separarlo.

### 1.5 Slot fijo (ubicación dedicada)

**Qué es.** Una ubicación de surtido asignada a un artículo, con mínimo y máximo. Se reabastece desde reserva cuando baja del mínimo. Es típico en tienda, farmacia y e-commerce de alta rotación.

**Quién.** Ingeniería de almacén (slotting) y supervisión.

**Excepciones.**
- Meter otro artículo en el slot de uno: se rechaza.
- Dedicar una ubicación que todavía tiene otros artículos: se rechaza hasta vaciarla.
- Dos artículos peleando el mismo slot exclusivo: se rechaza.
- Quitar un slot: también deja de reabastecerse (o se conserva la regla si se pide).

### 1.6 Bloqueos de ubicación

**Qué es.** Sacar una ubicación de operación temporalmente, con motivo: dañada (viga doblada, piso roto), conteo, mantenimiento, calidad, seguridad. Puede bloquear entradas, salidas, ambas, o congelarla.

**Quién.** Supervisión bloquea; supervisión o calidad desbloquea con nota. Operación de piso reporta pero no bloquea.

**Excepciones.**
- Mover hacia una ubicación bloqueada para entradas, o desde una bloqueada para salidas.
- Hay tareas abiertas en esa ubicación cuando se bloquea: se avisa cuántas, porque fallarán al confirmarse.
- Un error de captura quedó dentro de una ubicación que luego se bloqueó: la corrección (reversa) sí pasa, para no convertir un error humano en faltante.
- Ubicación congelada para conteo: no se mueve nada, ni siquiera cambios de estado, pero el ajuste del conteo sí se registra.
- Desbloquear sin explicación: no se permite; la nota queda en auditoría.
- Bloquear dos veces lo mismo: no se duplica.

### 1.7 Maestro de artículo

**Qué es.** Lo que el almacén necesita saber del artículo para moverlo: unidad base y jerarquía de empaque (pieza, inner, caja, tarima) con factores, medidas y peso por nivel; códigos de barras por nivel; control por lote, serie y caducidad; vida útil mínima al recibir y al surtir; clase de temperatura, clase de riesgo, controlado; peso variable.

**Peso variable (catch weight).** Se maneja en piezas pero cada pieza pesa distinto (piernas de jamón, quesos, cortes). Se define un peso nominal por pieza y una tolerancia; el peso real se captura al recibir y al surtir, y se rechaza lo que cae fuera de la tolerancia (probable error de captura o de báscula).

**Quién.** Datos maestros (compras o el cliente del 3PL); calidad para vida útil y temperatura.

**Excepciones.**
- Jerarquía de empaque incongruente: tarima que no es múltiplo de caja, caja con menos piezas que el inner, dos unidades con el mismo nivel.
- Código de barras repetido entre artículos o entre unidades.
- Escanear el código de la caja: debe contar como las piezas de la caja.
- Lote que llega con menos vida útil que el mínimo pactado: se rechaza en recepción.
- Peso variable sin peso real capturado, o fuera de tolerancia.
- Artículo de peso variable sin peso nominal: no se deja dar de alta.

---

## 2. Fuentes públicas consultadas

Se usaron solo para entender los procesos; el diseño y los textos son propios.

1. Microsoft Learn, "Warehouse configuration overview" (perfiles de ubicación, tipos, límites de estiba, zonas): https://learn.microsoft.com/en-nz/dynamics365/supply-chain/warehousing/warehouse-configuration
2. Microsoft Learn, "Configure locations in a WMS-enabled warehouse" (formatos por segmentos, generación por rangos, límites de estiba, ubicaciones fijas): https://learn.microsoft.com/en-in/dynamics365/supply-chain/warehousing/tasks/configure-locations-wms-enabled-warehouse
3. Microsoft Learn, "Catch weight processing" (peso nominal, tolerancia mínima y máxima, captura al recibir, surtir y contar): https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing
4. Cleverence, "Warehouse aisle numbering best practices" (código pasillo-bahía-nivel-posición, pares e impares, serpentina, relleno con ceros, huecos para crecer): https://www.cleverence.com/articles/for-business/warehouse-aisle-numbering-4827/
5. UC Berkeley EH&S, "Segregate incompatibles" (clases de riesgo y parejas que deben separarse): https://ehs.berkeley.edu/node/1663
6. 21 CFR 1301.72 (Cornell LII), requisitos físicos de almacenamiento de sustancias controladas (bóveda, jaula, acceso restringido): https://www.law.cornell.edu/cfr/text/21/1301.72
7. COFEPRIS, formato de verificación de almacenes de distribución de medicamentos (áreas restringidas, cuarentena, rechazados separados, control de temperatura): https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf

---

## 3. Matriz de brechas

Estado "antes" contra la rama base (commit 4703d90). "Después" con la evidencia. Las pruebas están en `test/ubicaciones.test.ts` salvo que se diga otra cosa.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Jerarquía pasillo/bahía/nivel/posición guardada por ubicación | Falta (solo el código de texto) | Cumple | columnas `aisle, bay, level, position`; `view.location_tree`; prueba "vista previa con máscara…" |
| Generación masiva por rangos | Parcial (patrón fijo A-01-02-03, sin atributos) | Cumple | `location.generate` con `rackStart`, `positionStart`, `sequenceStart` y atributos comunes |
| Máscara de nombre configurable (ceros, letras) | Falta | Cumple | `mask: '{aisle}{bay:3}-{level:L}'`; prueba de máscara |
| Vista previa antes de generar | Falta | Cumple | `view.location_generate_preview`; pantalla Ubicaciones → Generar |
| Máscara que repite códigos o marca desconocida | Falta | Cumple | prueba "rechaza máscaras…" |
| Generar sobre existentes | Cumple (omitía) | Cumple, y reporta primera y última | prueba de generación (`skipped: 1`) |
| Secuencia de surtido en serpentina | Falta (siempre mismo sentido) | Cumple | `pickPath: 'serpentine'`; prueba compara el orden C001…D001 |
| Secuencia de acomodo separada de la de surtido | Falta | Cumple | `putaway_sequence`; `putaway.ts` ordena por ella |
| Tipo físico de ubicación | Falta (tabla `location_type` solo con nombre) | Cumple | columna `kind` (11 tipos) |
| Dimensiones y capacidad por volumen | Falta | Cumple | `height_cm/width_cm/depth_cm/max_volume_m3`; prueba "llena por volumen" |
| Capacidad por peso | Parcial (columna `max_weight_kg` sin validar) | Cumple | prueba "llena por peso" |
| Capacidad por unidades | Cumple | Cumple (mensaje más claro) | regla `capacity_units` |
| Capacidad por unidad de medida (máx. 2 tarimas) | Falta | Cumple | `capacity_uom/capacity_uom_qty`; prueba "máximo 2 tarimas" |
| Artículo sin peso/medidas contra ubicación con límite | Falta | Cumple, ajustable | ajuste `location.capacity_requires_item_data`; prueba "sin peso en el maestro" |
| Bajar capacidad por debajo de lo guardado | Falta | Cumple (aviso) | `location.update` devuelve `warnings`; prueba |
| Mezcla de artículos / lotes | Cumple | Cumple | regla `mixed_items`, `mixed_lots` |
| Mezcla de dueños (3PL) | Falta | Cumple | `allow_mixed_owners`; prueba "mezclar dueños" |
| Mezcla de caducidades | Falta | Cumple | `allow_mixed_expiry`; prueba "mezclar caducidades" |
| Temperatura producto vs ubicación | Falta (zona `cold` sin efecto) | Cumple, ajustable por nivel | prueba "congelado en ambiente" y "refrigerado en ambiente"; ajuste `location.enforce_temperature_class` |
| Cadena fría pasa por andén | n/a | Cumple (andén y preparación no validan temperatura) | misma prueba |
| Controlados solo en ubicación controlada | Falta (zona `controlled` sin efecto) | Cumple | prueba "controlado fuera…" |
| Segregación de peligrosos por ubicación | Falta | Cumple | `hazard.incompatibility_set`; prueba "peligrosos incompatibles" |
| Segregación de peligrosos por zona | Falta | Cumple | `separation: 'zone'`; misma prueba |
| Aviso de lo que ya está junto al declarar incompatibilidad | Falta | Cumple | `currentConflicts`; misma prueba |
| Peligrosos solo en ubicaciones aptas | Falta | Cumple, ajustable | `hazmat_approved` + ajuste `location.hazmat_requires_approved_location`; prueba |
| Slot fijo con mínimo y máximo | Parcial (atributo `fixed_location` para sugerir, sin exclusividad) | Cumple | `location.slot_set`; prueba "slot fijo" |
| Slot fijo con otro artículo | Falta | Cumple | misma prueba |
| Slot se integra con reabasto | Parcial (regla aparte) | Cumple | `slot_set` con min/max crea `replenish_rule`; `slot_clear` la archiva |
| Bloqueo por entrada / salida / ambos con motivo | Falta | Cumple | `location.lock`; prueba "bloqueo de entrada y de salida" |
| Desbloqueo auditado con nota | Falta | Cumple | `location.unlock` (nota obligatoria, auditoría); misma prueba |
| Permiso: operación no bloquea | Falta | Cumple | permisos `inventory.location_lock` / `inventory.location_unlock` (supervisión los tiene por `inventory.*`); misma prueba |
| Aviso de tareas abiertas al bloquear | Falta | Cumple | `openTasks` en el resultado |
| Corrección de error humano en ubicación bloqueada | n/a | Cumple | prueba "un error humano se puede corregir…" |
| Ubicación congelada | Falta | Cumple (solo pasa el ajuste del conteo) | prueba "ubicación congelada" con `count.apply_variances` |
| Acomodo respeta capacidad, temperatura, bloqueos y slots | Parcial (solo unidades) | Cumple | pruebas "el acomodo sugerido…" (peso, congelado, slot, bloqueo) |
| Jerarquía de empaque con factores, medidas y peso | Parcial (solo factor) | Cumple | `item.uom_set`, `level/length/width/height/weight` en `item_uom`; prueba "jerarquía de empaque" |
| Empaque incongruente (no múltiplo, menor) | Falta | Cumple | misma prueba |
| Códigos de barras por nivel | Parcial (al crear) | Cumple | `item.barcode_add`; escanear la caja mueve 24 piezas |
| Código de barras repetido | Parcial (error de base de datos) | Cumple (mensaje claro) | misma prueba |
| Lote / serie / caducidad | Cumple | Cumple | sin cambio |
| Vida útil mínima al surtir | Cumple (`outbound.min_remaining_shelf_life_days`) | Cumple | sin cambio |
| Vida útil mínima al recibir | Falta | Cumple, ajustable por artículo | ajuste `inbound.min_remaining_shelf_life_days`; prueba "vida útil mínima al recibir" |
| Peso variable: peso real al recibir | Falta | Cumple | `actualWeightKg` en `receipt.receive_line`; prueba "captura el peso real al recibir" |
| Peso variable: peso real al surtir | Falta | Cumple | `actualWeightKg` en `pick.confirm` y `pick.short`; prueba "al surtir también…" |
| Peso variable fuera de tolerancia | Falta | Cumple, tolerancia ajustable | ajuste `item.catch_weight_tolerance_pct` |
| Peso variable sin captura | Falta | Cumple (obligatorio u opcional por nivel) | ajuste `item.catch_weight_capture` |
| RF pide el peso real | Falta | Cumple (paso opcional en Recibir y Surtir) | `ui.ts`; prueba "las pantallas RF…" |
| Pantalla de administración de ubicaciones | Falta (solo Comandos genérico) | Cumple | `apps/web/src/pages/Ubicaciones.tsx`, ruta `/ubicaciones` |
| Edición masiva de atributos | Falta | Cumple | `location.update_many` (por códigos, zona o pasillo) |

---

## 4. Diseño, en corto

- **Un solo lugar para las reglas.** `core/location-rules.ts` tiene `assertLocksAllow`, `destinationViolation`, `assertCatchWeight` y `assertInboundShelfLife`. `applyMovement` las llama siempre, así que aplican a recibir, acomodar, mover, surtir, reabastecer, contar, importar y corregir sin que esos módulos hagan nada.
- **Mismas reglas para sugerir.** `suggestPutaway` filtra en SQL lo barato (bloqueos, temperatura, controlados, slots ajenos) y revisa cada candidata con `destinationViolation`, así que no sugiere lo que luego se rechazaría.
- **Ajustes multinivel** (todos con `defineSetting` en `location-rules.ts`): `location.enforce_temperature_class`, `location.hazmat_requires_approved_location`, `location.capacity_requires_item_data`, `item.catch_weight_tolerance_pct`, `item.catch_weight_capture`, `inbound.min_remaining_shelf_life_days`.
- **Qué exime cada bloqueo.** Bloqueo de entrada, salida o ambos: pasan los ajustes de conteo y las correcciones (`correct`, `void`). Congelada: solo pasa el ajuste de conteo. Un cambio de estado en la misma ubicación no es entrada ni salida física, pero una ubicación congelada lo rechaza.
- **Nada se borra.** Bloqueos se liberan (`released_at`), slots e incompatibilidades se archivan. Las tres tablas nuevas tienen protección contra borrado y RLS por organización.

---

## 5. Pendiente para otra pasada (con honestidad)

- **Saldo en peso para peso variable.** Hoy el peso real queda en cada movimiento (`actual_weight_kg`), pero el saldo sigue solo en piezas. Falta llevar el peso acumulado por saldo, el ajuste de diferencias de peso en conteo y el reporte de peso en existencia.
- **Atributos por tipo de ubicación.** La tabla `location_type` sigue siendo solo nombre. Lo natural es que el tipo dé valores por defecto (medidas, capacidad, tarimas) y que las ubicaciones los hereden; hoy se usan la generación con atributos comunes y la edición masiva.
- **Lado par e impar dentro del pasillo** y recorrido en zigzag por lado: no se modeló; la serpentina es entre pasillos.
- **Renombrar o reestructurar una nave con inventario** (cambiar códigos moviendo todo el contenido): no existe; hoy se archiva vacía y se crea la nueva.
- **Capacidad por LPN/tarima física** (contar tarimas por LPN en vez de por factor de empaque): se usa el factor de la unidad de medida.
- **Avisos al cambiar el maestro de artículo** (por ejemplo, volverlo congelado cuando hay existencias en ambiente): `location.update` avisa, `item.update` todavía no.
- **Matriz de segregación por defecto.** No se carga ninguna: la debe definir quien opera con las hojas de seguridad y la norma que le aplique. Dar una por defecto podría ser incorrecta y peligrosa.
- **`inventory.adjust` no multiplica por el factor del código de barras** (si se escanea una caja en un ajuste cuenta 1 pieza). Es del bloque de inventario; se dejó documentado aquí porque se notó al probar códigos por nivel.
- **Demo y manuales.** Los cinco nichos de la demo no usan todavía temperatura, controlados, slots ni bloqueos; y el manual de administración no describe la pantalla nueva.
- **Prueba de pantallas en celular, tableta y escritorio.** La ruta `/ubicaciones` se agregó a `apps/e2e/tests/pantallas.spec.ts`, pero no se corrió Playwright en este entorno.
