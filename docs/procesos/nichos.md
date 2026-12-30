# Nichos: cómo opera cada tipo de almacén y qué cubre almacen-abierto

Este documento amplía el research de procesos (ubicaciones, entradas, surtido, carga, patio, labor, inventario, devoluciones/VAS y escalas) mirando el almacén por **tipo de operación**. Un mismo WMS se configura muy distinto para una farmacia que para un frigorífico o una mueblería: cambian las zonas, las unidades de medida, la rotación, lo que se rechaza en el andén y lo que nunca se puede mezclar. Aquí está, para cada nicho, cómo opera su almacén, sus procesos y excepciones, la regulación que lo toca, sus reglas de almacenaje, sus indicadores y qué de almacen-abierto lo cubre hoy, con evidencia.

No es asesoría legal: las normas se citan para entender qué exige la operación y qué tiene que poder registrar el sistema. Cada empresa confirma con su responsable sanitario, de seguridad o legal lo que le aplica.

Leyenda de cobertura: **cumple** (hay comando o regla y prueba), **parcial** (se puede con lo que hay, pero con trabajo manual o sin el control completo), **falta** (no existe).

Base revisada: rama `fase-9` (commit 28560e6) más lo que agrega esta rama (`ola2-nichos`).

---

## 1. Lo que comparten todos los nichos

### 1.1 Medidas reales con que se trabaja

- **Tarima americana (GMA o "ISO")**: 48 x 40 in = 121.9 x 101.6 cm; carga dinámica de 900 a 1,270 kg y estática de 1,100 a 2,100 kg (Mecalux). Es la más común en México por el comercio con Estados Unidos.
- **Tarima europea**: 120 x 80 cm (Mecalux). En México también circula la de 120 x 100 cm entre fabricantes y distribuidores (tarimeras locales la venden a la medida); confírmala con cada cliente antes de configurar posiciones de rack.
- La demo da de alta las dos primeras en el catálogo de cajas y tarimas (`carton.type_set`, códigos `TAR-GMA` y `TAR-EUR`). La **altura máxima de carga** (150 cm) y el **peso máximo** (900 kg) que se capturan ahí son política de la demo: cada almacén pone lo que deja pasar el claro de su rack y lo que aguanta su tarima.
- **Unidades de medida**: casi todo nicho maneja al menos pieza, caja y tarima; algunos tienen más (la varilla se vende por pieza de 12 m, por metro o por tonelada; el pollo fresco por kilo; el agua por botella y por paquete de 6). En almacen-abierto la jerarquía vive en `item.uom_set` / `item.create` (`uoms` con nivel, factor, medidas y código por nivel) y las cantidades aceptan decimales para unidades de peso.
- **Códigos de barras**: los productos reales traen su GTIN del fabricante. La demo **no** los usa como propios: genera EAN-13 con prefijo GS1 **29** (reservado para uso interno) y dígito verificador correcto (`codigoInterno` en `src/demo/nichos/productos.ts`).

### 1.2 Reglas de rotación y de mezcla

| Regla | Dónde se usa | Cómo se configura hoy |
|---|---|---|
| FIFO (primero en entrar) | Refacciones, construcción, abarrotes sin caducidad corta | `outbound.allocation_strategy` = FIFO (por almacén, clase, artículo, dueño) |
| FEFO (primero en caducar) | Farmacia, alimentos, cosméticos, bebidas, agrícola | `outbound.allocation_strategy` = FEFO |
| Vida mínima para el cliente | Alimentos, farmacia | `outbound.min_remaining_shelf_life_days` por clase o cliente |
| Vida mínima para recibir | Farmacia, alimentos | `inbound.min_shelf_life_days` + `inbound.short_shelf_life_action` (rechazar, retener o aprobar) |
| Un artículo por hueco | Farmacia (presentaciones parecidas), moda (tallas), partes chicas | atributo de ubicación `allowMixedItems: false` |
| Un lote por posición | Frigorífico, farmacia de alto volumen | `allowMixedLots: false` |
| Una caducidad por posición | Alimentos | `allowMixedExpiry: false` |
| Un dueño por ubicación | 3PL, plaza comercial | `allowMixedOwners: false` y `inventory.location_owner_codes` por zona |
| Temperatura | Frío, farmacia, cosméticos | `temperatureClass` en artículo y ubicación + `location.enforce_temperature_class` |
| Controlados | Farmacia, hospital | `controlled` en artículo y ubicación |
| Peligrosos | Químicos, agrícola, refacciones, electrónica | `hazardClass` + `hazmatApproved` + tabla `hazard.incompatibility_set` (misma ubicación o misma zona) |
| Familias que no se mezclan (húmedo con seco, alimento con químico) | Abarrotes, mascotas, agrícola, tienda mixta | **falta** como regla general: hoy solo por zonas de acomodo por clase (`inbound.putaway_zone_codes`) y por clase de riesgo. Lo trabaja el bloque "reglas" de esta misma ola |

### 1.3 Cómo se lee cada ficha

Cada nicho tiene: cómo opera, procesos particulares, excepciones típicas (lo que sale mal en piso), regulación, reglas de almacenaje, indicadores (KPI), cobertura de almacen-abierto y qué ajustes o reglas convendrá configurar cuando se integren los bloques "lpn", "reglas", "motor" y "admin" de esta ola.

---

## 2. Resumen por nicho

| Nicho | Lo que lo hace distinto | Cobertura hoy | Escenario `seed:nicho` |
|---|---|---|---|
| Abarrotes y consumo masivo | Alto volumen de cajas, tarima mixta, FEFO suave, separación de químicos de limpieza | parcial | no (ver tienda en `seed:escala`) |
| Refrigerados y congelados | Temperatura en cada paso, rechazo en andén, FEFO, peso variable | parcial alto | **frio** |
| Bebidas | Pesado, capas y tarimas mixtas, envase retornable | parcial | no |
| Farmacia y dispositivos | Cuarentena con liberación sanitaria, red fría, controlados, retiro de lote | parcial alto | **farmacia** |
| Hospital | Niveles par por piso, consignación, dosis unitaria | parcial | no |
| Químicos e industriales | Segregación por clase, hojas de seguridad, derrames | parcial | no |
| Refacciones automotrices | Muchos SKU chicos, llantas, acumuladores, cascos, equivalencias | parcial alto | **refacciones** |
| Electrónica y alto valor | Serie por pieza, jaula, baterías de litio | parcial | no |
| Moda y calzado | Matriz estilo-color-talla, temporada, devoluciones altas | parcial alto | **moda** |
| E-commerce de pieza suelta | Pedidos de 1-2 piezas, hora de corte, empaque por pieza | parcial alto | **moda** |
| 3PL multicliente | Dueños aislados, cobro por evento, reglas por cliente | parcial alto | no (ver plaza en `seed:escala`) |
| Tienda de conveniencia | Trastienda chica, reabasto de piso, merma | cumple (escala) | `seed:escala tienda` |
| Plaza comercial con inquilinos | Muelle compartido, inquilinos aislados, cobro | cumple (escala) | `seed:escala plaza` |
| Mueblería y voluminosos | Una pieza = varias cajas, piso, dos personas | falta lo central | no |
| Materiales de construcción | Patio a la intemperie, peso, unidades raras (tonelada, metro) | parcial | no |
| Cosméticos | Lote y caducidad, aerosoles inflamables, muestras | parcial | no |
| Libros y papelería | Consignación, devoluciones a editorial, ISBN | parcial | no |
| Agrícola (fertilizantes, semillas, agroquímicos) | Oxidantes, plaguicidas aislados, temporada | parcial | no |
| Mascotas | Bultos pesados, alimento y medicamento veterinario | parcial | no |

---

## 3. Fichas por nicho

### 3.1 Abarrotes y consumo masivo (CEDIS de distribuidor o de cadena)

**Cómo opera.** Recibe tarimas completas de fabricantes (muchas con ASN y SSCC), guarda en rack selectivo o doble fondo y surte a tiendas por caja y, para tiendas chicas, por pieza. El pedido de la tienda llega en ola por ruta de reparto; se arma tarima mixta (pesado abajo, frágil arriba) y se carga en orden inverso de paradas.

**Procesos particulares.** Recepción por tarima completa; cross-dock de promociones; surtido por caja y por capa; reabasto de huecos de surtido; armado de tarima mixta por ruta; devolución de mercancía de tienda (caducados, maltratados); conciliación de bonificaciones con el fabricante.

**Excepciones típicas.** Caja golpeada o húmeda en la tarima (se separa la caja, no se rechaza la tarima); el ASN trae otro lote; producto de limpieza junto a alimento; tarima mal armada que se cae en el camión; la tienda devuelve producto caducado que el CEDIS vendió con poca vida.

**Regulación.** NOM-251-SSA1-2009 (prácticas de higiene): almacenar por naturaleza e identificado para aplicar PEPS (5.6.9), sobre tarimas o anaqueles y no en el piso (5.4.3), detergentes y tóxicos en área separada y delimitada (5.4.2), plaguicidas en área aislada y de acceso restringido (5.10.10).

**Reglas de almacenaje.** Químicos de limpieza en zona propia; alimentos a granel separados de empacados; pesado abajo; FEFO en lo perecedero y FIFO en lo demás; capacidad de rack por peso.

**KPI.** Nivel de servicio por línea y por caja (fill rate), exactitud de inventario (IRA), cajas surtidas por hora, mermas por caducidad, devoluciones de tienda.

**Cobertura.**
- Recepción por tarima con LPN: cumple (`receipt.receive_lpn`, prueba "recepción ciega y tarima completa (LPN)").
- Surtido por caja o por pieza: cumple (`outbound.pick_by_uom`).
- FEFO / FIFO por clase: cumple (`outbound.allocation_strategy`, prueba "asigna FEFO, surte por ola").
- Reabasto de huecos: cumple (`replenish.generate`, `seed:escala tienda`).
- Tarima mixta por ruta con regla de pesado abajo: **parcial** (hay `pack.nest` y cargas con paradas, pero no hay regla de secuencia por peso o fragilidad).
- Separar químicos de alimento: **parcial** (zonas de acomodo por clase; no hay una regla de "familias incompatibles" fuera de clases de riesgo).
- Surtido por capa: **falta**.

**Cuando se integren los otros bloques.** Con "reglas": familias Alimento, Limpieza y Granel con segregación por zona. Con "lpn": tarima mixta con su contenido por caja (sub-LPN). Con "motor": regla propia "caja con menos de N días de vida no va a la tienda X".

### 3.2 Alimentos refrigerados y congelados (cadena fría)

**Cómo opera.** Cámaras de refrigeración (0 a 4 °C para lácteos y cárnicos) y congelación (-18 °C o menos), andenes con sello y túnel; cada línea se recibe con su temperatura; se acomoda rápido para no romper la cadena; FEFO estricto con vida mínima por cliente; mucho producto de peso variable.

**Procesos particulares.** Medición de temperatura en recepción; inspección de congelados (cristales de hielo = descongelado); acomodo prioritario; surtido en cámara con rotación de personal por el frío; peso real por caja (pollo, queso, carne); merma por caducidad; retiro de lote.

**Excepciones típicas.** Camión llega caliente; congelado con señales de descongelamiento; el montacarguista deja un congelado en refrigeración "porque estaba más cerca"; lote con poca vida para el cliente; caja con peso fuera de tolerancia; falla del equipo de frío (todo el inventario de una cámara queda en duda).

**Regulación.** NOM-251-SSA1-2009: refrigeración máximo 7 °C (5.5.2) y congelación que mantenga el producto congelado (5.5.3); termómetro o registrador visible (5.2.5); registro de temperaturas con fecha, hora y equipo (6.6.1); criterios de rechazo al recibir: refrigerados arriba de 4 °C y congelados con señales de descongelamiento (5.6.7 y tabla 1); lo rechazado se marca y separa (7.4.3).

**Reglas de almacenaje.** Congelado nunca en refrigeración ni al revés; un lote por posición para que FEFO sea exacto; crudo separado de cocido (5.5.5); nada en el piso.

**KPI.** Excursiones de temperatura, tiempo de andén a cámara, merma por caducidad, exactitud por peso, cumplimiento de vida mínima por cliente.

**Cobertura.**
- Temperatura obligatoria al recibir, rango por clase y acción (rechazar o retener): cumple (`inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action`; escenario **frio**, prueba "un día: temperatura al recibir, congelado tibio retenido y rechazado...").
- Clase de temperatura en ubicación y artículo, con bloqueo: cumple (escenario **frio**, excepción "VEGETALES es congelado y la ubicación F2-01-01-01 es refrigerado").
- Dictamen de calidad sobre lo retenido: cumple (`receipt.inspection_decide`).
- FEFO con vida mínima por familia: cumple (el lote de leche que vence en 3 días no se asigna; la familia pide 5).
- Peso variable: cumple (`catchWeight` + `actualWeightKg`, pruebas en `ubicaciones.test.ts`). En la demo el pollo fresco se maneja por kilo (cantidades con decimales).
- Merma por caducidad con motivo: cumple (`inventory.adjust` categoría shrinkage).
- Registro continuo de temperatura de cámaras (sensores) y alerta: **falta**.
- Tiempo máximo fuera de frío entre andén y cámara: **falta**.
- Lectura de GS1-128 (lote, caducidad y peso en el código de la caja): **parcial** (`parseGs1` en la pistola llena artículo, lote, caducidad, serie, cantidad y SSCC de un escaneo; falta el peso, AI 310n).
- Falla de cámara: retener todo lo de una zona de un golpe: **parcial** (`inventory.hold_place` por ubicación; no por zona en un solo paso).

**Cuando se integren los otros bloques.** "reglas": familias Lácteos, Cárnicos y Congelados con segregación crudo/cocido. "motor": regla "si la temperatura del camión pasó de X por más de Y minutos, todo a cuarentena". "admin": reporte de temperaturas por recepción.

### 3.3 Bebidas

**Cómo opera.** Producto pesado y de alta rotación (refrescos, agua, cerveza, jugos); se recibe por tarima completa de planta; se surte por capa o por caja; la ruta reparte a tiendas y recoge envase retornable vacío.

**Procesos particulares.** Surtido por capa; tarima mixta; control del envase retornable como activo que sale lleno y regresa vacío; inspección y clasificación de envases; FEFO por fecha de consumo preferente.

**Excepciones típicas.** Tarima que se colapsa (vidrio roto); envase que regresa sucio o despostillado; el cliente regresa menos envase del que se llevó; lote con fecha corta que la cadena no acepta.

**Regulación.** NOM-251-SSA1-2009 para higiene; bebidas alcohólicas con restricción de venta (es regla del cliente o la tienda, no del almacén).

**Reglas de almacenaje.** Vidrio no se estiba como PET; peso máximo por posición (una tarima de agua pesa cerca de una tonelada); envase vacío en zona propia (no es inventario vendible).

**KPI.** Cajas por hora, roturas, recuperación de envase, cumplimiento de ventana de reparto.

**Cobertura.**
- FEFO, tarima completa, carga por paradas: cumple.
- Capacidad por peso de la ubicación: cumple (prueba "mover a ubicación llena por peso se rechaza").
- Envase retornable como activo por cliente (préstamo y regreso con saldo por cliente): **falta**. Se puede aproximar con un artículo "envase vacío" y devoluciones, pero sin saldo por cliente.
- Surtido por capa: **falta**.

### 3.4 Farmacia y dispositivos médicos (distribuidor o CEDIS de cadena)

**Cómo opera.** Todo entra a cuarentena hasta que el responsable sanitario revisa documentos y certificado y lo libera; áreas de recepción, cuarentena, aprobado, rechazado, devoluciones y controlados separadas; red fría de 2 a 8 °C para insulinas y vacunas; FEFO estricto; trazabilidad por lote hasta el cliente; retiro de lote en horas.

**Procesos particulares.** Liberación sanitaria por otra persona; recepción con temperatura para red fría; resguardo de controlados (estupefacientes y psicotrópicos) en jaula con acceso restringido; surtido FEFO con vida mínima por cliente; retiro de lote (por alerta sanitaria, falsificación o robo); devoluciones de farmacia con inspección; destrucción con evidencia.

**Excepciones típicas.** Insulina que llega fuera de rango; lote con vida corta; producto de un lote con alerta; controlado acomodado fuera de la jaula; diferencia de conteo en controlados (se investiga, no se ajusta sin más). Caso real: la alerta 368-2024 de Invima (Colombia) sobre el lote M24J477 de Electrolit, 12,000 piezas robadas: los distribuidores deben abstenerse de distribuirlo.

**Regulación.** Ley General de Salud, Reglamento de Insumos para la Salud, Suplemento de la FEUM para establecimientos, NOM-059 y NOM-241 (los cita la Alta Directiva Sanitaria de COFEPRIS de 2022 para distribuidores, que además pide registrar lote y caducidad en cada transacción, conservar los registros 3 años, procedimiento de devoluciones, separar el producto sospechoso y trazabilidad para retiros). El formato de verificación de COFEPRIS para almacenes de distribución revisa áreas restringidas, cuarentena, rechazados separados y control de temperatura. La insulina Humulin N se conserva de 2 a 8 °C y no se congela (información para prescribir).

**Reglas de almacenaje.** Cuarentena fría para lo frío y cuarentena controlada para lo controlado (la cuarentena también es una ubicación de almacenaje); un producto por hueco para evitar confusiones entre presentaciones; FEFO; rechazados y devoluciones separados.

**KPI.** Exactitud por lote, tiempo de liberación de cuarentena, excursiones de temperatura, tiempo de respuesta a un retiro, entregas completas y a tiempo, merma por caducidad.

**Cobertura.**
- Recibir a cuarentena y liberación por otra persona con dictamen: cumple (`inbound.receive_to_quarantine`, `receipt.inspection_decide`; escenario **farmacia**: 11 de 11 líneas a cuarentena y liberadas por el responsable de calidad).
- Rechazo por temperatura y por vida corta en el andén, como discrepancia: cumple (escenario **farmacia**).
- Controlados solo en ubicación controlada: cumple (excepción "FAR-RIVOTRIL-2-30 es un artículo controlado: solo se guarda en ubicaciones controladas...").
- Retención de lote que deja de asignarse: cumple (`lot.hold`; la prueba verifica que el lote retenido no se asignó a ningún pedido).
- FEFO con vida mínima: cumple.
- Destrucción con evidencia y aprobación: cumple (`disposal.create`).
- Libro de control de controlados (entradas, salidas y existencias por receta o factura) como reporte: **parcial** (los movimientos están; falta el reporte con el formato).
- Trazabilidad hacia adelante de un lote (a qué clientes salió) en una consulta: **falta**. Hoy se reconstruye con `view.movements` y los pedidos.
- Validar receta o permiso del cliente para vender controlados: **falta**.
- Monitoreo de temperatura de cámaras: **falta**.

**Cuando se integren los otros bloques.** "reglas": familias Medicamentos, Red fría, Controlados, Dispositivos (en la demo ya son clases con clase padre). "admin": rol "Responsable sanitario" con permiso de liberar y retener; reporte de libro de controlados; campo "registro sanitario" en el artículo. "motor": regla "un controlado solo se surte a clientes con licencia vigente".

### 3.5 Hospital

**Cómo opera.** Almacén central y subalmacenes en piso; los servicios piden por nivel par (cantidad objetivo por ubicación); dosis unitaria en farmacia hospitalaria; implantes y material de osteosíntesis en consignación del proveedor (se paga al usarse).

**Procesos particulares.** Reabasto por nivel par o dos cajones; surtido a servicios por carro; consignación con reporte de consumo al proveedor; controlados con doble firma; caducidad de material estéril.

**Excepciones típicas.** Servicio que acapara material (sobre inventario); faltante de algo que sí está en otro piso; material caducado escondido en un cajón; implante usado que no se reportó.

**Regulación.** Las mismas de farmacia para medicamentos y controlados; reglas internas del hospital para consignación.

**Datos públicos útiles.** Un artículo de Canon BPO sobre niveles par reporta ubicaciones mal administradas con hasta 30% de productos por encima de seis meses de consumo (riesgo de caducidad) y 20 a 30% más esfuerzo para contar, surtir y entregar.

**KPI.** Faltantes por servicio, días de inventario, caducados, consumo de consignación conciliado.

**Cobertura.**
- Nivel par por ubicación: cumple como mínimo y máximo (`replenish.rule_set`, `location.slot_set`).
- Subalmacenes como almacenes o zonas con traspasos: cumple (`inventory.transfer_*`).
- Consignación (dueño = proveedor, cobro al consumir): **parcial** (dueño por inventario y `inventory.owner_change` con aprobación; falta el reporte de consumo al proveedor).
- Dosis unitaria (desarmar caja en piezas con su lote): **parcial** (kits y desarmado, `kit.unbuild`).

### 3.6 Químicos e industriales

**Cómo opera.** Tambores, cubetas, porrones e IBC; cada sustancia con su hoja de datos de seguridad; segregación por clase de riesgo; áreas con ventilación y contención de derrames; cantidades máximas por área.

**Procesos particulares.** Recepción con revisión de etiqueta y hoja de seguridad; acomodo según tabla de segregación; surtido por envase completo o fraccionado (trasvase); control de derrames.

**Excepciones típicas.** Envase golpeado o con fuga; etiqueta ilegible; dos clases incompatibles en la misma posición; cantidad en un área que excede el máximo del estudio de riesgo.

**Regulación.** NOM-005-STPS-1998: zonas específicas para almacenar sustancias peligrosas (9.6), recipientes identificados (9.7) y cerrados (9.8), llenado máximo de 90% (9.2), contención de derrames (5.10), cantidades máximas por área según estudio de riesgo (8 c) y hojas de seguridad de todo lo almacenado (8 a). NOM-018-STPS-2015: identificación y comunicación de peligros con el Sistema Globalmente Armonizado (SGA).

**Reglas de almacenaje.** Tabla de segregación por clase (por ejemplo, oxidantes lejos de inflamables, corrosivos lejos de inflamables); peligrosos solo en ubicaciones aptas; nada de peligrosos sobre el nivel de los ojos si es líquido corrosivo (práctica común).

**KPI.** Incidentes y derrames, cumplimiento de segregación en auditoría, inventario contra máximo permitido.

**Cobertura.**
- Clase de riesgo, ubicación apta y tabla de incompatibilidades por ubicación o zona: cumple (pruebas "peligrosos incompatibles juntos se rechazan..." y "peligrosos solo en ubicaciones aptas").
- Ver lo que ya viola una incompatibilidad recién declarada: cumple (`hazard.incompatibility_set` regresa los conflictos actuales).
- Cantidad máxima por zona o área (por clase): **falta**.
- Hoja de seguridad ligada al artículo y a la recepción: **parcial** (se puede guardar como atributo; no se exige).
- Envase con fuga al recibir: cumple como dañado (`damagedQty`).

### 3.7 Refacciones automotrices

**Cómo opera.** Decenas de miles de SKU, la mayoría chicos y de baja rotación; llantas en su rack; acumuladores en zona para corrosivos; mostrador y talleres que piden poco y urgente; equivalencias entre números de parte; cascos (núcleos) que regresan para crédito.

**Procesos particulares.** Acomodo por tamaño (gaveta, anaquel, cantiliver para escapes, rack de llantas); slotting por rotación (A en la "zona dorada" de cintura a hombro); kits de servicio (frenos); equivalencias y sustitutos; devolución de cascos al fabricante; conteo de A cada semana, B cada mes y C cada trimestre (Cleverence).

**Excepciones típicas.** No está en el hueco (mal acomodado); número de parte sustituido por otro; taller devuelve una pieza que no le quedó; acumulador descargado por viejo; llanta con varios años de fabricación.

**Regulación.** Acumuladores de plomo-ácido: residuo peligroso al terminar su vida (el casco se devuelve al fabricante o a un reciclador autorizado). En transporte, una batería "no derramable" puede quedar exenta si pasa la prueba correspondiente: confírmalo con la hoja del fabricante.

**Reglas de almacenaje.** Acumuladores abajo y en anaquel reforzado apto para corrosivos; aceites y aerosoles en gabinete; pesado abajo; familias juntas (balatas, discos y herrajes en la misma zona).

**KPI.** Disponibilidad al primer intento (fill rate de mostrador), exactitud por hueco, rotación, devoluciones de talleres.

**Cobertura.**
- Peligrosos solo en ubicación apta: cumple (escenario **refacciones**, excepción "REF-LTH-24F-710 es material peligroso (clase 8) y la ubicación A-01-01-01 no está marcada como apta").
- FIFO por fecha de fabricación (lote): cumple.
- Faltante al surtir, conteo del hueco y embarque parcial: cumple (`pick.short`, escenario **refacciones**).
- Cascos: recepción ciega, zona propia y devolución al fabricante: cumple (`rtv.create`/`rtv.pick`/`rtv.ship` en el escenario).
- Sustitutos: cumple (`order.substitute_set`, `pick.substitute`).
- Kits de servicio: cumple (`kit.*`).
- Slotting por rotación: **parcial** (`view.slotting` sugiere; no mueve solo).
- Equivalencias de número de parte (supersesión: el número viejo se convierte en el nuevo): **falta** como relación de maestro; hoy solo como sustituto.
- Compatibilidad por vehículo (año, marca, modelo): **falta** (es del sistema de ventas, no del WMS, pero se pide).

### 3.8 Electrónica y alto valor

**Cómo opera.** Serie por pieza (IMEI en teléfonos), jaula de alto valor con acceso restringido, conteos frecuentes, empaque con sello y peso, baterías de litio.

**Procesos particulares.** Captura de serie al recibir, surtir y empacar; jaula; verificación de peso de la caja; devolución con validación de serie; baterías de ion de litio dentro del equipo (ONU 3481, clase 9).

**Excepciones típicas.** Serie repetida o que no salió de este almacén (devolución fraudulenta); caja que pesa menos de lo esperado; pieza dañada en la jaula.

**Regulación.** Transporte de baterías de litio: ONU 3480 (sueltas), 3481 (en el equipo o con él), 3090 y 3091 (litio metálico), todas clase 9 (DSV).

**KPI.** Exactitud por serie, mermas (robo), tiempo en jaula, devoluciones con serie inválida.

**Cobertura.**
- Serie por pieza, sin duplicados al recibir: cumple (prueba "serie duplicada o faltante").
- Devolución con serie desconocida: cumple (prueba "una serie que no salió de este almacén se rechaza...").
- Verificación de peso de la caja: cumple (`outbound.pack_weight_check`).
- Jaula como ubicación con acceso restringido por persona: **parcial** (ubicación controlada y bloqueos; no hay permiso por ubicación).
- Clase 9 de litio en segregación: cumple como clase de riesgo.

### 3.9 Moda y calzado

**Cómo opera.** Un SKU por estilo, color y talla (la matriz); temporadas que entran y salen; ropa doblada y colgada; devoluciones altas (24.4% en ropa en línea según NetSuite); servicios de etiquetado y precio.

**Procesos particulares.** Alta de la corrida de tallas; recepción de temporada por caja master; acomodo un SKU por hueco; surtido por pieza; empaque con escaneo por pieza; devolución con inspección (nueva, abierta, dañada); liquidación de fin de temporada; VAS de etiquetado.

**Excepciones típicas.** Talla equivocada en el hueco; cliente devuelve otra talla o algo usado; caja master con corrida distinta a la anunciada; ubicación vacía al surtir.

**Regulación.** Etiquetado comercial de textiles y calzado (lo hace el proveedor; el almacén verifica que venga).

**KPI.** Exactitud por talla, tiempo de procesar devoluciones, porcentaje reacomodado, pedidos a tiempo.

**Cobertura.**
- Matriz de tallas como SKU con atributos (estilo, color, talla, temporada): cumple (escenario **moda**: 11 SKU del estilo 415306).
- Un SKU por hueco, empaque pieza por pieza, escaneo equivocado rechazado: cumple (escenario **moda**).
- Ubicación vacía al surtir con conteo y reasignación: cumple (`pick.location_empty`).
- Devolución con RMA y reacomodo: cumple (escenario **moda**).
- VAS de etiquetado que bloquea el cierre de caja: cumple (prueba "bloquea el cierre de la caja hasta terminar el VAS").
- Estilo como entidad padre (dar de alta la corrida de un golpe, ver existencias por estilo): **falta** (hoy se generan los SKU uno por uno con atributos).
- Prendas colgadas (ubicación de colgado y conversión colgado/doblado): **falta**.
- Liquidación por temporada (marcar y mover todo lo de una temporada): **parcial** (por atributo y movimientos manuales).

### 3.10 E-commerce de pieza suelta

**Cómo opera.** Miles de pedidos de una o dos piezas al día con hora de corte por paquetería; surtido por lote de pedidos (batch) o por ola; empaque con caja sugerida; guía de paquetería; devoluciones.

**Procesos particulares.** Hora de corte; olas por paquetería; surtido por lotes con carrito; empaque con caja sugerida por volumen; impresión de guía; devoluciones.

**Excepciones típicas.** Pedido cancelado después de surtir; dirección inválida; caja sugerida no alcanza; producto sin medidas en el maestro.

**KPI.** Pedidos enviados antes del corte, pedidos por hora, precisión de empaque, costo de caja por pedido.

**Cobertura.**
- Olas con plantillas y criterios (paquetería, hora de corte): cumple (`wave.template_set`).
- Sugerencia de caja por volumen y peso: cumple (`pack.suggest`).
- Cancelación con reacomodo de lo surtido: cumple (`order.cancel`).
- Número de guía al embarcar: cumple (`shipment.ship` con `trackingNumber`).
- Generar la guía con la paquetería (integración): **falta**.

### 3.11 3PL multicliente

**Cómo opera.** Varios dueños en un almacén; cada cliente con sus reglas (FEFO o FIFO, vida mínima, VAS), su catálogo y su cobro (almacenaje por tarima o posición, entradas, salidas por pedido o línea, VAS, mínimos mensuales).

**Procesos particulares.** Alta de cliente; reglas por dueño; personal con alcance por cliente; cobro por evento y por periodo; reportes por cliente.

**Excepciones típicas.** Inventario de un cliente en la ubicación de otro; usuario que ve lo de otro cliente; cobro que se repite; tarifa que cambia a medio mes.

**Datos públicos.** Extensiv describe modelos por transacción (por tarima, pedido, unidad), fijo mensual, híbrido con mínimo (ejemplo de 2,000 dólares que cubre almacenaje y los primeros 200 pedidos) y cargos accesorios (kitting, devoluciones, empaque especial).

**Cobertura.**
- Dueños, alcance por dueño y aislamiento: cumple (`seed:escala plaza`, prueba "el encargado de un inquilino no ve ni aprueba solicitudes de otro").
- Ajustes por dueño (estrategia, vida mínima, VAS por defecto): cumple (nivel `owner` de la configuración).
- Cobro por evento sin repetir y por periodo: cumple (prueba "cobra tarimas y cajas recibidas, líneas surtidas, VAS y kits, sin repetir").
- Mínimo mensual y tarifas escalonadas: **falta**.
- Portal del cliente (que el cliente vea lo suyo): **parcial** (usuario con alcance de dueño y rol de solo lectura).

### 3.12 Tienda de conveniencia

Ya está investigada y probada en `docs/procesos/escalas.md` (sección 2.1) y en `pnpm seed:escala tienda`: trastienda, piso de venta con frentes fijos, recepción de CEDIS con ASN y de proveedor directo a ciegas, reabasto de piso, venta como salida por caja, conteo cíclico, merma por caducidad y corrección de errores. Cobertura: **cumple** para la operación de una o dos personas. Pendiente propio del nicho: integración con el punto de venta y pedido sugerido al CEDIS (`view.forecast` existe pero no genera el pedido).

### 3.13 Plaza comercial con inquilinos

Investigada en `docs/procesos/escalas.md` (sección 2.2) y probada con `pnpm seed:escala plaza`: muelle compartido, cada inquilino como dueño con su local, personal con alcance por inquilino y cobro por recibir y guardar. Cobertura: **cumple**. Pendiente: citas de muelle por inquilino con horario de la plaza (hay citas de andén; falta la regla de horario por inquilino).

### 3.14 Mueblería y voluminosos

**Cómo opera.** Una pieza de venta llega en varias cajas (el librero BILLY de 200 x 28 x 237 cm de IKEA son 6 paquetes; el KALLAX de 147 x 147 cm, 2 paquetes de 17.5 y 19.36 kg); se guarda en piso o rack de carga larga; se manipula entre dos personas o con equipo; se entrega con flete dedicado y a veces se arma.

**Procesos particulares.** Recibir y acomodar todas las cajas de una pieza; reservar y surtir el juego completo; verificar que salen todas; entrega con cita; armado como servicio.

**Excepciones típicas.** Llega una caja de las seis; una caja golpeada inutiliza la pieza; el cliente devuelve solo una caja; la pieza no cabe por la puerta del cliente.

**Datos públicos.** UPS y FedEx aceptan paquetes de hasta 150 lb y 9 pies de largo; lo que excede va como carga consolidada (Flexport).

**KPI.** Juegos completos al embarcar, daños, entregas a tiempo, metros cuadrados por pieza.

**Cobertura.**
- Medidas y peso por paquete como niveles de empaque: **parcial** (la jerarquía de empaque es de cantidades, no de "partes distintas de una pieza").
- Kits como juego de cajas: **parcial** (un kit puede tener como componentes las cajas, pero el acomodo y el surtido no obligan a que salgan juntas).
- Ubicaciones de piso por metro cuadrado o por tarimas: cumple (`capacityUom`, `maxVolumeM3`).
- "Pieza de varias cajas" que se recibe, guarda, surte y embarca como juego completo: **falta**. Es lo central del nicho.

### 3.15 Materiales de construcción

**Cómo opera.** Bultos de 25 y 50 kg (cemento, mortero, grava), varilla por tonelada, tableros, cubetas de 19 L; mucho patio a la intemperie; venta por unidades raras (tonelada, metro, m²); flete propio.

**Procesos particulares.** Conversión de unidades (la varilla de 3/8" de 12 m pesa 0.560 kg/m, 6.72 kg por pieza y se vende por tonelada de cerca de 149 piezas, según Home Depot México); despacho por báscula; FIFO para cemento (se endurece con la humedad); patio con cajones.

**Excepciones típicas.** Bulto roto o húmedo; diferencia de peso en báscula; tonelada que no da las piezas esperadas (varía); impermeabilizante congelado.

**KPI.** Exactitud por peso, mermas por humedad, despachos por hora.

**Cobertura.**
- Unidades con factor y cantidades con decimales: cumple.
- Peso por ubicación: cumple.
- Factor variable (una tonelada no siempre son 149 piezas): **parcial** (peso variable por unidad sí, factor variable entre unidades no).
- Patio como ubicaciones del almacén: cumple (ubicaciones de piso; el patio de camiones es otro módulo).
- Despacho por báscula (peso bruto y tara del camión): **falta**.

### 3.16 Cosméticos

**Cómo opera.** Lote y caducidad visibles; productos parecidos a medicamento pero con regulación propia; aerosoles inflamables; muestras y probadores; mucho VAS (kits de regalo, temporada).

**Regulación.** NOM-141-SSA1/SCFI-2012 (etiquetado de cosméticos), NOM-259-SSA1-2022 (buenas prácticas de fabricación de cosméticos). La guía de verificación de Puebla para venta y distribución de cosméticos pide separación física entre familias de producto, lote visible en el empaque y registros de salidas por lote y destino.

**Reglas.** Aerosoles (clase 2.1) separados de oxidantes y de calor; FEFO; probadores fuera del inventario vendible.

**Cobertura.** Lote, caducidad, FEFO, kits y VAS: cumple. Aerosoles en segregación: cumple como clase de riesgo. Registro de salidas por lote y destino: **parcial** (movimientos; falta la consulta de trazabilidad hacia adelante, igual que en farmacia).

### 3.17 Libros y papelería

**Cómo opera.** ISBN como código; venta en consignación a librerías; devoluciones altas (estándar de la industria de 30% según Publishers Weekly) que empiezan unos seis meses después de publicado y pueden seguir más de un año; lo dañado ("hurts") no se revende.

**Cobertura.** Código de barras por artículo: cumple. Devoluciones con inspección y destino: cumple. Consignación en el cliente (inventario que ya salió pero no se ha vendido): **falta** (el WMS sabe lo que salió, no lo que el cliente vendió). Papelería por temporada escolar: igual que moda.

### 3.18 Agrícola (fertilizantes, semillas y agroquímicos)

**Cómo opera.** Temporada muy marcada; bultos de 25 a 50 kg; fertilizantes oxidantes (el nitrato de amonio es clase 5.1); plaguicidas en área aislada; semillas con lote, germinación y tratamiento.

**Regulación.** NOM-232-SSA1-2009 (envase, embalaje y etiquetado de plaguicidas); la guía sanitaria de Puebla para establecimientos que comercializan plaguicidas y nutrientes vegetales pide áreas separadas e identificadas, equipo de protección, que el producto permanezca en su envase original y etiquetas con registro sanitario, caducidad y lote. NOM-251 pide plaguicidas en área aislada y de acceso restringido (5.10.10).

**Reglas.** Oxidantes lejos de inflamables y de combustibles; plaguicidas lejos de alimento y semilla; FEFO en agroquímicos.

**Cobertura.** Clases de riesgo, segregación, lote y caducidad: cumple. Semilla con porcentaje de germinación y fecha de análisis: **parcial** (atributo de lote no existe; solo del artículo). Envase vacío de agroquímico (triple lavado y acopio): **falta**.

### 3.19 Mascotas

**Cómo opera.** Bultos de alimento pesados (hasta 20 kg o más), mucha rotación en e-commerce por suscripción, medicamento veterinario con receta, accesorios de muchas tallas.

**Reglas.** Alimento separado de antipulgas y químicos; medicamento veterinario como farmacia (lote, caducidad, a veces red fría); pesado abajo.

**Cobertura.** Igual que abarrotes y farmacia. Pedido recurrente por suscripción: **falta** (es del sistema de ventas; el WMS solo recibe el pedido).

---

## 4. Productos reales por nicho

Catálogo completo en `apps/server/src/demo/nichos/productos.ts`, con la fuente de cada dato. Consultado en diciembre de 2026. Regla: si la fuente no publica una medida o un peso, la celda queda vacía y la nota lo dice; ninguna medida se inventó. Donde la fuente da el contenido neto (400 g) se usa como peso y se aclara que es neto. En dos casos el dato se calculó a partir de lo publicado y se explica en la nota (diámetro de la llanta a partir de su medida nominal; filtro de pulgadas a centímetros).

Estado honesto: refacciones, farmacia, frío, moda, construcción, muebles y bebidas tienen 10 o más productos; **electrónica tiene 6** (las fichas públicas de fabricantes dan medidas del equipo, no de la caja; faltan accesorios y televisores). Las tiendas en línea mexicanas casi nunca publican medidas de caja ni piezas por caja: en una implementación real esos datos se levantan al recibir (con báscula y medidor) y se cargan con `item.uom_set`.

### 4.1 Refacciones automotrices (10)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| REF-LTH-24F-710 | LTH: Acumulador L-24F-710 AGM 12 V 70 Ah | Pieza (grupo BCI 24F) | 16.77 | 27.8 x 17.4 x 21.9 | lote | clase 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/24f-agm) |
| REF-LTH-47-660 | LTH: Acumulador L-47(LN2)-660 AGM 12 V 60 Ah | Pieza (grupo 47 / LN2) | 17.35 | 24.1 x 17.4 x 18.9 | lote | clase 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/lth-evolution/47-agm) |
| REF-LTH-24R-530 | LTH: Acumulador L-24R-530 | Pieza (grupo BCI 24R) | 17.373 | 27.8 x 17.4 x 22 | lote | clase 8 | [sites.google.com](https://sites.google.com/view/pg-acumuladores/baterias-lth/24r) |
| REF-NGK-BKR6E11 | NGK: Bujía BKR6E-11 | Pieza | 0.046 |  |  |  | [partsouq.com](https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439) |
| REF-NGK-IZFR6B | NGK: Bujía de iridio IZFR6B | Pieza | 0.049 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551) |
| REF-NGK-BPR6E02 | NGK: Bujía BPR6E/02 (número de existencia 6464) | Según el listado |  |  |  |  | [partsouq.com](https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876) |
| REF-NIS-410602581R | Nissan (original): Balatas delanteras 410602581R | Juego | 1.255 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107) |
| REF-NIS-41060ZC025 | Nissan (original): Juego de balatas de disco 41060ZC025 | Juego | 2.224 |  |  |  | [partsouq.com](https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571) |
| REF-FRAM-PH3593A | FRAM: Filtro de aceite Extra Guard PH3593A (rosca 20 x 1.5 mm) | Pieza |  | 7.67 x 7.67 x 8.61 |  |  | [plumbersstock.com](https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html) |
| REF-MICH-2055516-P4 | Michelin: Llanta Primacy 4 205/55 R16 91W | Pieza |  | 63.2 x 63.2 x 20.5 |  |  | [muchoneumatico.com](https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- REF-LTH-24F-710: Peso con electrolito. Clase 8 (corrosivo) para la segregación de la demo; una batería AGM "no derramable" puede quedar exenta en transporte si pasa la prueba correspondiente: confírmalo con la hoja del fabricante. El lote es la fecha de fabricación (rotación FIFO para no venderla descargada).
- REF-LTH-24R-530: La fuente no publica los Ah.
- REF-NGK-BKR6E11: La fuente no da medidas del empaque.
- REF-NGK-IZFR6B: Sin medidas en la fuente.
- REF-NGK-BPR6E02: El listado dice 2.083 kg, que no corresponde a una bujía suelta (probablemente un empaque múltiple). No se usa hasta confirmar el empaque.
- REF-FRAM-PH3593A: La fuente da 3.02 in de diámetro por 3.39 in de largo; aquí en cm y como caja que lo envuelve. Sin peso en la fuente.
- REF-MICH-2055516-P4: La fuente da ancho 205 mm, rin 16" e índice 91 (615 kg). El diámetro total (632 mm) se calcula de la medida: 406.4 mm de rin + 2 x 112.75 mm de costado (55% de 205). Sin peso en la fuente. La DOT trae semana y año de fabricación: se maneja como lote.

### 4.2 Farmacia y dispositivos médicos (10)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| FAR-TEMPRA-500-20 | Tempra: Paracetamol 500 mg | Caja con 20 tabletas |  |  | lote, cad. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/tempra-500mg-con-20-tabletas-paracetamol) |
| FAR-ASPIRINA-500-40 | Aspirina: Ácido acetilsalicílico 500 mg | Caja con 40 tabletas |  |  | lote, cad. |  | [wecarepharma.mx](https://wecarepharma.mx/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico) |
| FAR-AMOXIL-500-12 | Amoxil: Amoxicilina 500 mg (antibiótico) | Caja con 12 cápsulas |  |  | lote, cad. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/amoxil-500mg-con-12-capsulas-amoxicilina) |
| FAR-OMEPRAZOL-20-14 | Avivia: Omeprazol 20 mg | Caja con 14 cápsulas |  |  | lote, cad. |  | [wecarepharma.mx](https://wecarepharma.mx/products/omeprazol-20mg-con-14-avivia-capsulas) |
| FAR-METFORMINA-850-30 | Alpharma: Metformina 850 mg | Caja con 30 tabletas |  |  | lote, cad. |  | [wecarepharma.mx](https://wecarepharma.mx/en/products/metformina-850mg-con-30-alpharma-tabletas) |
| FAR-RIVOTRIL-2-30 | Rivotril (Roche): Clonazepam 2 mg | Caja con 30 tabletas |  |  | lote, cad. | controlado | [wecarepharma.mx](https://wecarepharma.mx/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30) |
| FAR-HUMULIN-N-10ML | Humulin N (Lilly): Insulina humana isófana 100 UI/ml | Frasco ámpula de 10 ml (1,000 UI), caja con 1 |  |  | lote, cad. | Refrigerado | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-HUMULIN-N-PEN | Humulin N KwikPen (Lilly): Insulina humana isófana 100 UI/ml, pluma prellenada 3 ml | Caja con 5 plumas |  |  | lote, cad. | Refrigerado | [medicamentosplm.com](https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201) |
| FAR-ELECTROLIT-MAR-625 | Electrolit (Pisa): Electrolitos orales sabor maracuyá | Frasco de 625 ml |  |  | lote, cad. |  | [app.invima.gov.co](https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf) |
| FAR-JER-PLASTIPAK-3ML | BD Plastipak: Jeringa 3 ml con aguja 22G x 32 mm (dispositivo médico) | Paquete con 5 |  |  | lote, cad. |  | [wecarepharma.mx](https://wecarepharma.mx/products/jeringa-plastipak-3ml-22gx32mm-con-5) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- FAR-TEMPRA-500-20: Sin medidas ni peso en la fuente.
- FAR-RIVOTRIL-2-30: La fuente dice "sujeto a control sanitario especial" y venta solo con receta. Se guarda en jaula controlada.
- FAR-HUMULIN-N-10ML: Conservar de 2 a 8 °C, no congelar (la fuente). Red fría desde el andén.
- FAR-ELECTROLIT-MAR-625: La alerta 368-2024 de Invima (Colombia) avisa del robo de 12,000 piezas del lote M24J477: la demo lo usa como retención de un lote.
- FAR-JER-PLASTIPAK-3ML: Estéril: lote y caducidad de la esterilización.

### 4.3 Alimentos refrigerados y congelados (10)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| FRI-LALA-ENTERA-1L | Lala: Leche entera fresca | Cartón de 1 L |  |  | lote, cad. | Refrigerado | [chedraui.com.mx](https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p) |
| FRI-YOPLAIT-NAT-1KG | Yoplait: Yoghurt batido natural | 1 kg | 1 |  | lote, cad. | Refrigerado | [chedraui.com.mx](https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p) |
| FRI-LALA-OAXACA-400 | Lala: Queso Oaxaca | 400 g | 0.4 |  | lote, cad. | Refrigerado | [soriana.com](https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html) |
| FRI-LALA-OAXACA-L-400 | Lala: Queso Oaxaca light | 400 g | 0.4 |  | lote, cad. | Refrigerado | [soriana.com](https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html) |
| FRI-FUD-OAXACA | Fud: Queso Oaxaca | No indicada en la fuente |  |  | lote, cad. | Refrigerado | [lacomer.com.mx](https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34) |
| FRI-LAHUERTA-COMB-500 | La Huerta: Combinado de vegetales congelados | Bolsa de 500 g | 0.5 |  | lote, cad. | Congelado | [chedraui.com.mx](https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p) |
| FRI-BACHOCO-NUGGETS-500 | Bachoco: Nuggets de pechuga de pollo | 500 g | 0.5 |  | lote, cad. | Congelado | [walmart.com.mx](https://www.walmart.com.mx/opiniones/productos/00750110154633) |
| FRI-BACHOCO-PECHUGA-KG | Bachoco: Pechuga de pollo fresca | Por kilo |  |  | lote, cad. | Refrigerado | [soriana.com](https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html) |
| FRI-BACHOCO-FILETE-KG | Bachoco: Filete de pechuga de pollo | Por kilo |  |  | lote, cad. | Refrigerado | [soriana.com](https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html) |
| FRI-PECHUGA-CONG-KG | Sin marca en la fuente: Pechuga de pollo sin hueso congelada | Por kilo |  |  | lote, cad. | Congelado | [chedraui.com.mx](https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- FRI-LALA-ENTERA-1L: La fuente no da medidas, peso bruto ni piezas por caja.
- FRI-YOPLAIT-NAT-1KG: Peso neto.
- FRI-FUD-OAXACA: La fuente solo da el nombre; falta la presentación.
- FRI-BACHOCO-PECHUGA-KG: Se vende por kilo: la unidad base es KG y la cantidad lleva decimales.

### 4.4 Moda y calzado (19)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| MOD-FX-415306-CAF-25 | Flexi: Sneaker casual hombre estilo 415306 café talla 25 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-25.5 | Flexi: Sneaker casual hombre estilo 415306 café talla 25.5 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26 | Flexi: Sneaker casual hombre estilo 415306 café talla 26 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-26.5 | Flexi: Sneaker casual hombre estilo 415306 café talla 26.5 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27 | Flexi: Sneaker casual hombre estilo 415306 café talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-27.5 | Flexi: Sneaker casual hombre estilo 415306 café talla 27.5 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28 | Flexi: Sneaker casual hombre estilo 415306 café talla 28 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-28.5 | Flexi: Sneaker casual hombre estilo 415306 café talla 28.5 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29 | Flexi: Sneaker casual hombre estilo 415306 café talla 29 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-29.5 | Flexi: Sneaker casual hombre estilo 415306 café talla 29.5 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415306-CAF-30 | Flexi: Sneaker casual hombre estilo 415306 café talla 30 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe) |
| MOD-FX-415307-CAF-27 | Flexi: Sneaker casual slip on estilo 415307 café talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe) |
| MOD-FX-419801-NEG-27 | Flexi: Sneaker casual estilo 419801 negro talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro) |
| MOD-FX-421503-NEG-27 | Flexi: Calzado slip on semivestir piel estilo 421503 negro talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro) |
| MOD-FX-419409-CAF-27 | Flexi: Botín casual de piel estilo 419409 café talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe) |
| MOD-FX-420903-CAF-27 | Flexi: Sneaker chunky estilo 420903 café talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe) |
| MOD-QUI-88701-NEG-27 | Quirelli: Zapato casual de oficina estilo 88701 negro talla 27 | Par en caja individual |  |  |  |  | [flexi.com.mx](https://www.flexi.com.mx/es/producto/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro) |
| MOD-LEV-501-0193-3232 | Levi's: Jeans 501 Original 00501-0193 azul 32x32 | Pieza doblada |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |
| MOD-LEV-501-0193-3832 | Levi's: Jeans 501 Original 00501-0193 azul 38x32 | Pieza doblada |  |  |  |  | [levi.com.mx](https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- MOD-FX-415306-CAF-25: Tallas 25 a 30 con medios según la fuente. Sin peso ni medidas de la caja.
- MOD-FX-415307-CAF-27: La talla 27 es de ejemplo dentro del rango de la marca; no se verificó la corrida de este estilo.
- MOD-FX-419409-CAF-27: La temporada es de ejemplo (la fuente no la da).
- MOD-LEV-501-0193-3232: La fuente muestra 32x32 (modelo) y 38x32; no publica la corrida completa ni el peso.

### 4.5 Materiales de construcción (10)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| CON-CEMEX-EXTRA-50 | Cemex: Cemento Extra gris CPC 30R RS | Saco de 50 kg | 50 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373) |
| CON-CEMEX-EXTRA-25 | Cemex: Cemento Extra gris CPC 30R RS | Saco de 25 kg | 25 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420) |
| CON-CEMEX-IMPERCEM-50 | Cemex: Cemento Impercem gris | Saco de 50 kg | 50 |  | lote |  | [pro.homedepot.com.mx](https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693) |
| CON-CEMEX-MORTERO-50 | Cemex: Mortero de albañilería de alta adherencia | Saco de 50 kg | 50 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862) |
| CON-CEMEX-OPTIMO-25 | Cemex: Mortero Óptimo | Saco de 25 kg | 25 |  | lote |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/cemex-mortero-optimo-cemex-25kg-534833) |
| CON-GRAVA-VOLC-50 | Sin marca en la fuente: Grava volcánica gris | Bulto de 50 kg | 50 |  |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/grava-volcanica-gris-50-kg-380620-380620) |
| CON-VARILLA-38-12M | Sin marca en la fuente: Varilla corrugada recta R-42 3/8" (9.5 mm) de 12 m | Se vende por tonelada (~149 piezas) | 6.72 | 1200 x 0.95 x 0.95 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788) |
| CON-USG-DUROCK-1244 | USG Durock Forte: Tablero de cemento DKNG13244 de 12.7 mm | Tablero de 1.22 x 2.44 m | 38.99 | 244 x 122 x 1.27 |  |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783) |
| CON-FESTER-IMPERF4-19 | Fester: Impermeabilizante Imperfácil Total 4 años blanco | Cubeta de 19 L |  |  | lote, cad. |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110) |
| CON-FESTERBOND-19 | Fester: Festerbond (adhesivo) | Cubeta de 19 L |  |  | lote, cad. |  | [homedepot.com.mx](https://www.homedepot.com.mx/p/fester-festerbond-cubeta-19-lts-festerbond-458756) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- CON-CEMEX-EXTRA-50: Sin medidas del saco en la fuente. El lote (fecha de envasado) sirve para rotar FIFO: el cemento se endurece con la humedad.
- CON-VARILLA-38-12M: Tres unidades de medida para el mismo artículo: pieza de 12 m (6.72 kg), metro (0.560 kg) y tonelada (~149 piezas, varía). Guardado en cantiliver o en piso con separadores.
- CON-USG-DUROCK-1244: La ficha muestra también 127 cm de ancho, que no cuadra con el título; se usan las medidas del título (1.22 x 2.44 m).
- CON-FESTER-IMPERF4-19: Sin peso ni medidas de la cubeta en la fuente. Se protege de heladas.

### 4.6 Mueblería y voluminosos (10)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| MUE-IKEA-BILLY-59581515 | IKEA: BILLY librero 200 x 28 x 237 cm (595.815.15) | 6 paquetes |  | 200 x 28 x 237 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/billy-librero-s59581515/) |
| | ↳ paquete: 2 x BILLY librero 205.220.46 | | 39.95 | 207 x 30 x 13 | | | |
| | ↳ paquete: 1 x BILLY librero 505.220.40 | | 25.28 | 206 x 39 x 7 | | | |
| | ↳ paquete: 1 x BILLY extensión de altura 405.252.75 | | 4.96 | 38 x 38 x 8 | | | |
| | ↳ paquete: 2 x BILLY extensión de altura 805.252.78 | | 7.65 | 78 x 38 x 6 | | | |
| MUE-IKEA-KALLAX-30275861 | IKEA: KALLAX estante blanco 147 x 39 x 146.5 cm (302.758.61) | 2 paquetes |  | 147 x 39 x 146.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/p/kallax-estante-blanco-30275861/) |
| | ↳ paquete: 1 x Paquete 1 | | 17.5 | 151 x 41 x 17 | | | |
| | ↳ paquete: 1 x Paquete 2 | | 19.36 | 144 x 40 x 11 | | | |
| MUE-IKEA-MALM-C2-80214549 | IKEA: MALM cómoda 2 cajones blanco (802.145.49) | Mueble para armar |  | 40 x 48 x 55 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C3-90473151 | IKEA: MALM cómoda 3 cajones blanco (904.731.51) | Mueble para armar |  | 80 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C4-30473154 | IKEA: MALM cómoda 4 cajones blanco (304.731.54) | Mueble para armar |  | 80 x 48 x 100 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-C6-60360476 | IKEA: MALM cómoda 6 cajones blanco (603.604.76) | Mueble para armar |  | 80 x 48 x 123 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-D6-30360468 | IKEA: MALM cómoda doble 6 cajones blanco (303.604.68) | Mueble para armar |  | 160 x 48 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-TOC-10203610 | IKEA: MALM tocador blanco (102.036.10) | Mueble para armar |  | 120 x 41 x 78 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-ESC-60214159 | IKEA: MALM escritorio blanco (602.141.59) | Mueble para armar |  | 140 x 65 x 72 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |
| MUE-IKEA-MALM-CAJA-00252719 | IKEA: MALM caja de almacenamiento para cama blanco (002.527.19) | Mueble para armar |  | 95 x 62 x 20.5 |  |  | [ikea.com](https://www.ikea.com/mx/es/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- MUE-IKEA-BILLY-59581515: Medidas del mueble armado; los paquetes son los que se guardan y embarcan juntos.
- MUE-IKEA-MALM-C2-80214549: Medidas del mueble armado (ancho x fondo x alto). La guía no publica paquetes ni pesos: se capturan al recibir.

### 4.7 Bebidas (10)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| BEB-COCA-600 | Coca-Cola: Refresco Coca-Cola | Botella de 600 ml |  |  | lote, cad. |  | [walmart.com.mx](https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761) |
| BEB-COCA-2500 | Coca-Cola: Refresco Coca-Cola original | Botella de 2.5 L |  |  | lote, cad. |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524) |
| BEB-SPRITE-600 | Sprite: Refresco lima limón | Botella de 600 ml |  |  | lote, cad. |  | [chedraui.com.mx](https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p) |
| BEB-CIEL-1L-6 | Ciel: Agua natural purificada | Paquete de 6 botellas de 1 L |  |  | lote, cad. |  | [chedraui.com.mx](https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543) |
| BEB-CIEL-600 | Ciel: Agua natural purificada | Botella de 600 ml |  |  | lote, cad. |  | [chedraui.com.mx](https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p) |
| BEB-TOPOCHICO-355-4 | Topo Chico: Agua mineral (vidrio) | 4 pack de 355 ml |  |  | lote, cad. |  | [super.walmart.com.mx](https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037) |
| BEB-CORONA-LATA-12 | Corona Extra: Cerveza clara | 12 latas de 355 ml |  |  | lote, cad. |  | [soriana.com](https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html) |
| BEB-CORONA-BOT-12 | Corona Extra: Cerveza clara no retornable | 12 botellas de 355 ml |  |  | lote, cad. |  | [walmart.com.mx](https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132) |
| BEB-ENVASE-PET-RET | Coca-Cola: Envase retornable PET (vacío) | Pieza |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |
| BEB-ENVASE-VID-RET | Coca-Cola: Envase retornable de vidrio (vacío) | Pieza |  |  |  |  | [coca-cola.com](https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- BEB-CIEL-1L-6: Pieza = botella, paquete = 6: dos unidades de medida.
- BEB-TOPOCHICO-355-4: Vidrio: frágil, no se estiba como PET.
- BEB-CORONA-LATA-12: Bebida alcohólica: venta restringida por edad y horario (reglas del cliente, no del almacén).
- BEB-ENVASE-PET-RET: Se reusa de 20 a 25 veces según la fuente. Es un activo que regresa: se cuenta y se concilia con el cliente.
- BEB-ENVASE-VID-RET: Se reusa de 35 a 50 veces según la fuente.

### 4.8 Electrónica y alto valor (6)

| SKU demo | Marca y producto | Presentación | Peso kg | L x A x H cm | Lote / cad. / serie | Temp. / riesgo / control | Fuente |
|---|---|---|---|---|---|---|---|
| ELE-LEN-E14G6-INTEL | Lenovo: ThinkPad E14 Gen 6 (Intel) 21M7 | Pieza en caja | 1.44 | 31.3 x 21.93 x 1.8 | serie | clase 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf) |
| ELE-LEN-E14G6-AMD | Lenovo: ThinkPad E14 Gen 6 (AMD) | Pieza en caja | 1.44 | 31.3 x 21.93 x 1.8 | serie | clase 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf) |
| ELE-LEN-SLIM3-15IAN8 | Lenovo: IdeaPad Slim 3 15IAN8 | Pieza en caja | 1.55 | 35.93 x 23.5 x 1.79 | serie | clase 9 | [psref.lenovo.com](https://psref.lenovo.com/syspool/Sys/PDF/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf) |
| ELE-SAM-A16-128-NEG | Samsung: Galaxy A16 SM-A165M 128 GB negro | Pieza en caja | 0.2 | 16.44 x 7.79 x 0.79 | serie | clase 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-VCL | Samsung: Galaxy A16 SM-A165M 128 GB verde claro | Pieza en caja | 0.2 | 16.44 x 7.79 x 0.79 | serie | clase 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |
| ELE-SAM-A16-128-GRI | Samsung: Galaxy A16 SM-A165M 128 GB gris | Pieza en caja | 0.2 | 16.44 x 7.79 x 0.79 | serie | clase 9 | [samsung.com](https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/) |

Notas (lo que la fuente no da o cómo se obtuvo el dato):

- ELE-LEN-E14G6-INTEL: Medidas y peso del equipo, no de la caja (PSREF no los da). Batería de ion de litio de 47 o 57 Wh dentro del equipo: ONU 3481, clase 9.
- ELE-LEN-SLIM3-15IAN8: Batería de 47 Wh.
- ELE-SAM-A16-128-NEG: Medidas del teléfono, no de la caja. La serie es el IMEI.

---

## 5. Escenarios de demostración (`pnpm seed:nicho`)

```
pnpm seed:nicho farmacia | frio | moda | refacciones   # un nicho en su propia organización
pnpm seed:nicho todos                                  # los cuatro en una organización
pnpm seed:nicho moda -- --completo                     # tamaño grande (200 pedidos en moda)
```

Cada escenario monta el almacén (zonas, ubicaciones con sus atributos, familias, ajustes del nicho, tema visual, socios), da de alta los productos reales del catálogo y corre un día de operación con sus excepciones, **solo con comandos** (lo mismo que haría la gente en piso). Al terminar imprime cuántas veces pasó cada paso y el mensaje con que el sistema detuvo cada excepción. Código en `apps/server/src/demo/nichos/`; pruebas en `apps/server/test/nichos.test.ts` (tamaño reducido). Con `--completo` los cuatro nichos cargan en unos 12 segundos en la máquina de desarrollo.

| Nicho | Almacén | Montaje | Día de operación | Excepciones que el sistema detiene o resuelve |
|---|---|---|---|---|
| farmacia | FAR | Cuarentenas ambiente, fría y controlada; almacén general un producto por hueco; red fría 2-8 °C; jaula de controlados; clases con clase padre; FEFO, vida mínima de 180 días para recibir y 90 para surtir | ASN del laboratorio con lotes, todo a cuarentena, liberación por el responsable sanitario, acomodo, pedidos de dos farmacias, ola FEFO, empaque, embarque, conteo de controlados | Insulina a 11 °C rechazada en andén; antibiótico con 60 días de vida rechazado; clonazepam fuera de la jaula bloqueado; lote con alerta (robado) retenido y sin asignarse |
| frio | CFR | Cámara de refrigeración y de congelación (un lote por tarima), cuarentena y merma congeladas; familias Lácteos y Cárnicos (hijas de Refrigerados) y Congelados con rango, acción y vida mínima propios; lote de leche por vencer cargado por migración | Recepción con temperatura por línea, acomodo, dictamen de calidad, pedidos con pollo por kilo, ola FEFO, embarque, merma, conteo de congelados | Yogur a 9 °C rechazado; nuggets a -12 °C retenidos y dictaminados como perdidos; congelado a cámara de refrigeración bloqueado; leche con 3 días no se surte (pide 5) y sale como merma |
| moda | MOD | Huecos de surtido de un SKU en serpentina y reserva; 19 SKU (11 tallas de un estilo); empaque pieza por pieza obligatorio; cajas de envío del catálogo; inventario inicial por migración | Llegada de temporada a reserva, pedidos en línea de 1-2 piezas, ola, empaque escaneando cada par, embarque con guía, devolución con RMA y reacomodo, conteo de tallas | Ubicación vacía al surtir (conteo y reasignación a la reserva); talla que no es del pedido rechazada al empacar |
| refacciones | REF | Anaquel de partes chicas (un SKU por hueco), rack de llantas (8 por posición), anaquel de acumuladores apto para clase 8 con 300 kg por entrepaño; tabla de segregación 8-3 y 8-2.1; FIFO por fecha de fabricación | Recepción del mayorista, acomodo, pedidos de tres talleres, ola, embarque parcial, cascos recibidos a ciegas y devueltos al fabricante, conteo de alto valor | Acumulador a anaquel común bloqueado; balatas que no están en el hueco (faltante, conteo y embarque parcial) |

Lo que el escenario **no** inventa: medidas y pesos de productos (salen del catálogo con fuente). Lo que sí es de la demo, y se dice en el código: medidas interiores de las cajas de envío, altura y peso máximo de las tarimas, capacidad de los entrepaños, nombres de clientes y proveedores, cantidades, lotes y fechas.

### 5.1 Lo que los escenarios descubrieron (y se corrigió)

Al correr los cuatro días apareció un hueco real del acomodo dirigido: la sugerencia no tomaba en cuenta los acomodos que ya iban en camino. Con ubicaciones de un solo artículo (farmacia, moda, refacciones, frigorífico), dos líneas recibidas seguidas recibían el mismo hueco vacío y la segunda chocaba al confirmar ("La ubicación A-01-01-01 no admite mezclar artículos"). Se corrigió en `src/core/putaway.ts`: un hueco que no admite mezcla y que espera la tarima de un artículo ya no se sugiere para otro. Prueba: "acomodo: un hueco que espera su tarima no se sugiere a otro artículo" en `test/nichos.test.ts`.

---

## 6. Tema visual por nicho (para los manuales)

Los manuales de nicho salen con el aspecto de su almacén: cada escenario fija el tema con `setting.set` (`ui.theme` a nivel almacén), así que las capturas de FAR salen verdes y las de MOD ciruela sin tocar nada más. Los presets se agregaron a `apps/web/src/lib/themes.ts` y al esquema de `src/modules/ui.ts`, que valida contraste WCAG AA (4.5:1) de texto sobre fondo y tarjetas, botones y menú. Las marcas son ficticias y genéricas; antes de usarlas fuera de la demo conviene buscarlas en el registro de marcas (IMPI).

| Preset | Nicho | Marca ficticia | Principal / acento / menú | Fondo | Tipografía | Logo sugerido (descripción) |
|---|---|---|---|---|---|---|
| botica | Farmacia | Botica Alameda | #0f5c4d / #c2410c / #0b3d34 | #f3f7f6 | humanista, radio 8 | Hoja de álamo dentro de un mortero, trazo simple de una línea |
| glaciar | Cadena fría | Cumbre Fría | #155e8a / #0e7490 / #0b2a40 | #eef5fa | geométrica, radio 12 | Pico de montaña con un copo de nieve en la cima |
| pasarela | Moda y e-commerce | Paso Firme | #6d2851 / #d9485f / #3f1430 | #faf6f3 | geométrica, radio 14 | Huella de zapato estilizada formando una "P" |
| taller | Refacciones | El Pistón | #334155 / #ca8a04 / #1f2937 | #f1f2f4 | condensada, compacta, radio 4 | Pistón de perfil con una llave cruzada |
| obra | Construcción | La Cimbra | #7c2d12 / #ea580c / #292524 | #f5f3f0 | condensada, radio 2 | Tres bloques apilados en escalón |
| mercado | Abarrotes y tiendas | La Milpa | #3f6212 / #b45309 / #26330f | #f7f7ef | humanista, radio 10 | Mazorca dentro de una canasta |

Los temas `obra` y `mercado` todavía no tienen escenario: quedan listos para los manuales de construcción y de abarrotes/tienda (la tienda de `seed:escala` puede usar `mercado`).

---

## 7. Qué falta para este nicho (todos los nichos, priorizado)

Prioridad 1 es lo que impide operar el nicho o lo deja sin control obligatorio; 2, lo que se hace a mano con riesgo; 3, mejora.

| Prio | Qué falta | Nichos | Por qué importa |
|---|---|---|---|
| 1 | **Trazabilidad de lote hacia adelante** (a qué clientes, pedidos y embarques salió un lote) en una consulta y exportable | farmacia, hospital, alimentos, cosméticos, bebidas, agrícola | Un retiro se responde en horas; hoy se reconstruye con movimientos y pedidos |
| 1 | **Pieza de varias cajas** (juego que se recibe, guarda, surte y embarca completo) | muebles, electrodomésticos, refacciones grandes | Sin esto se embarcan juegos incompletos |
| 1 | **Familias que no se mezclan** fuera de las clases de riesgo (húmedo con seco, alimento con químico, crudo con cocido) | abarrotes, frío, mascotas, agrícola, tienda mixta | Lo pide la NOM-251; hoy solo se logra separando zonas de acomodo (bloque "reglas") |
| 2 | **Peso dentro de la etiqueta GS1-128** (AI 310n; lote, caducidad, serie, cantidad y SSCC ya se leen) | frío, alimentos, 3PL | Sin esto el peso real de cada caja de peso variable se teclea |
| 2 | Libro de control de controlados (reporte con formato) y validación del cliente para vender controlados | farmacia, hospital | Control sanitario especial |
| 2 | Registro continuo de temperatura de cámaras y tiempo fuera de frío | frío, farmacia | Hoy solo se mide al recibir |
| 2 | Envase retornable con saldo por cliente | bebidas, gas, químicos en tambor | Es dinero que se pierde |
| 2 | Cantidad máxima por zona y por clase de riesgo | químicos, agrícola | NOM-005-STPS pide máximos por área |
| 2 | Estilo como padre de la matriz de tallas (alta de corrida de un golpe, existencia por estilo) y prendas colgadas | moda | Alta y consulta de miles de SKU |
| 2 | Supersesión de números de parte (el viejo se vuelve el nuevo) | refacciones | Hoy solo como sustituto por pedido |
| 2 | Despacho por báscula y factor variable entre unidades (tonelada a piezas) | construcción, granos | Se vende por peso |
| 2 | Mínimo mensual y tarifas escalonadas en el cobro | 3PL | Contratos reales |
| 3 | Surtido por capa | bebidas, abarrotes | Productividad |
| 3 | Permiso por ubicación (jaula de alto valor) | electrónica, farmacia | Hoy por zona y bloqueo |
| 3 | Consignación en cliente (lo que el cliente vendió) | libros, hospital | Es del sistema de ventas; el WMS podría recibir el reporte |
| 3 | Atributos de lote (germinación, análisis) | agrícola, químicos | Hoy solo hay atributos de artículo |
| 3 | Escenarios `seed:nicho` para construcción, muebles, bebidas, abarrotes, 3PL y químicos | todos | Los productos ya están en el catálogo; falta montar su día |

---

## 8. Ajustes y reglas para cuando se integren los otros bloques de esta ola

Los escenarios usan solo lo que existe en la rama base. Al integrar:

- **"reglas" (familias, grupos y segregación).** Convertir las clases de la demo en familias con segregación: farmacia (Medicamentos > Red fría, Controlados; Dispositivos), frío (Refrigerados > Lácteos, Cárnicos; Congelados; segregar crudo de cocido), refacciones (Partes chicas, Llantas, Acumuladores, Cascos; Acumuladores incompatibles con Aditivos y Aerosoles), moda (Calzado, Ropa). Agregar a abarrotes y mascotas la segregación Alimento / Limpieza / Plaguicida.
- **"lpn" (contenedores y empaques).** Recibir por tarima con su LPN y sub-LPN por caja en frío y farmacia; tarima mixta por ruta en abarrotes y bebidas; en muebles, las cajas de una pieza como sub-LPN del juego. Revisar que su catálogo de productos de ejemplo no duplique estos (los de aquí son por nicho, con SKU que empiezan con el prefijo del nicho).
- **"motor" (reglas propias).** Reglas de ejemplo por nicho para los manuales: "un controlado solo se surte a clientes con licencia vigente" (farmacia); "si el camión llegó arriba de 4 °C, toda la recepción a cuarentena" (frío); "pedido de una pieza va a caja ECO-ZAP" (moda); "acumulador con más de 6 meses de fabricado no se vende sin recarga" (refacciones).
- **"admin" (reportes, roles y campos).** Rol "Responsable sanitario" (liberar cuarentena, retener y liberar lotes); campos de maestro "registro sanitario", "número de parte del fabricante", "estilo", "temporada", "ONU"; reportes de trazabilidad de lote y de controlados.

---

## 9. Matriz de brechas de este bloque (antes y después de esta rama)

| Proceso o excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Base de conocimiento por nicho (19 nichos) | falta | cumple | este documento |
| Productos reales con fuente (8 nichos, 85 productos) | falta (la demo usaba productos inventados) | cumple | `src/demo/nichos/productos.ts`; prueba "cada producto cita su fuente..." |
| Escenario farmacia con cuarentena, red fría, controlados y retiro | parcial (demo FAR sin excepciones) | cumple | `seed:nicho farmacia`; prueba "farmacia > un día..." |
| Escenario cadena fría con temperatura, dictamen y vida mínima por familia | parcial | cumple | `seed:nicho frio`; prueba "cadena fría > un día..." |
| Escenario moda/e-commerce con matriz de tallas, empaque por pieza y RMA | parcial | cumple | `seed:nicho moda`; prueba "moda y e-commerce > un día..." |
| Escenario refacciones con peligrosos, faltante y cascos | parcial | cumple | `seed:nicho refacciones`; prueba "refacciones > un día..." |
| Acomodo: dos líneas no chocan en el mismo hueco de un solo artículo | falta (fallaba al confirmar) | cumple | `src/core/putaway.ts`; prueba "acomodo: un hueco que espera su tarima..." |
| Tarimas reales en el catálogo de cajas (GMA y europea) | falta | cumple | `catalogoTarimas` en `src/demo/nichos/comun.ts` |
| Tema visual por nicho con marca ficticia | falta | cumple | presets botica, glaciar, pasarela, taller, obra, mercado; prueba de contraste |
| Escenarios de construcción, muebles, bebidas, abarrotes, 3PL, químicos | falta | falta | ver sección 7 |

---

## 10. Pendiente (dicho con honestidad)

- Electrónica tiene 6 productos, no 10: las fichas de fabricante (Lenovo PSREF, Samsung) dan medidas del equipo y no de la caja, y no se encontró una fuente pública con medidas de empaque de accesorios en el tiempo disponible.
- Casi ningún producto de abarrotes, farmacia o moda tiene medidas ni peso bruto de caja en fuentes públicas mexicanas. En vez de inventarlos se dejaron vacíos: los escenarios funcionan porque esas ubicaciones no limitan por volumen. Para capturas de manuales con medidas completas convienen muebles (IKEA publica cada paquete), acumuladores, construcción y electrónica.
- La regulación se resumió de fuentes públicas oficiales y guías de verificación; no se revisaron todas las normas a texto completo (por ejemplo NOM-059, NOM-241 y el Suplemento de la FEUM no son de acceso libre completo). Ninguna afirmación es asesoría legal.
- Las fichas de hospital, químicos, libros, agrícola, mascotas y cosméticos se basan en menos fuentes que las de los cuatro nichos con escenario; están marcadas así en la cobertura ("parcial" donde no se probó).
- Los escenarios corren un día. No hay todavía un escenario de semanas (temporadas, caducidades que llegan solas, conteos ABC por calendario).

## 11. Decisiones para el dueño del proyecto

1. ¿Se mantienen marcas reales en los productos de la demo y los manuales (marca y presentación son públicas; los códigos de barras no son los reales)? Alternativa: misma ficha con marca genérica ("Acumulador 24F AGM 12 V 70 Ah").
2. ¿Las marcas ficticias de los temas (Botica Alameda, Cumbre Fría, Paso Firme, El Pistón, La Cimbra, La Milpa) quedan así? Son genéricas; conviene buscarlas en el IMPI antes de publicar.
3. Orden para los siguientes escenarios: propuesta abarrotes/tienda mixta (usa `mercado`), muebles (cuando exista "pieza de varias cajas") y construcción.
4. Prioridad de las brechas de la sección 7: propuesta trazabilidad de lote primero (toca seis nichos), luego pieza de varias cajas. La lectura GS1-128 ya existe; solo le falta el peso.

---

## 12. Fuentes públicas consultadas

Solo para entender los procesos y tomar datos de producto; el diseño y los textos son propios.

Regulación y guías oficiales
1. NOM-251-SSA1-2009, prácticas de higiene para el proceso de alimentos (temperaturas, PEPS, rechazo al recibir, químicos separados): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. COFEPRIS, Alta Directiva Sanitaria para establecimientos de distribución y comercialización de insumos para la salud (2022): https://www.gob.mx/cms/uploads/attachment/file/856687/Alta_Directiva_Sanitaria_para_establecimientos_dedicados_a_distribucion_y_comercializacion_de_insumos_para_salud.pdf
3. COFEPRIS, formato de verificación de almacenes de distribución de medicamentos: https://www.gob.mx/cms/uploads/attachment/file/172746/AC-05-F-02_Almacenes_distribucion_Acond._2o.pdf
4. NOM-005-STPS-1998, manejo, transporte y almacenamiento de sustancias químicas peligrosas: https://www.gob.mx/cms/uploads/attachment/file/680152/NOM-005-STPS-1998.pdf
5. NOM-018-STPS-2015 (ficha del catálogo de normas): https://platiica.economia.gob.mx/normalizacion/nom-018-stps-2015/
6. Secretaría de Salud de Puebla, guía para establecimientos que comercializan plaguicidas, nutrientes vegetales y sustancias tóxicas: https://ss.puebla.gob.mx/images/areas/dpris/Guias/BSYP/002%20Establecimientos%20que%20Comercializan%20Plaguicidas%2C%20Nutrientes%20Vegetales%20y%20Sustancias%20T%C3%B3xicas.pdf
7. Secretaría de Salud de Puebla, guía para establecimientos de venta y distribución de cosméticos: https://ss.puebla.gob.mx/images/areas/dpris/Guias/Bienesyservicios/012%20Para%20Establecimientos%20de%20Venta%20y%20Distribuci%C3%B3n%20de%20Cosm%C3%A9ticos.pdf
8. Invima, alerta sanitaria 368-2024, Electrolit maracuyá lote M24J477: https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf

Procesos por nicho
9. Mecalux, tarima americana (medidas y capacidad) y tarima europea: https://www.mecalux.com/blog/american-pallet
10. Infios, gestión de cadena fría en un WMS: https://www.infios.com/en/knowledge-center/glossary/wms-cold-chain-management
11. NetSuite, almacenamiento de ropa (matriz de variantes, colgado y doblado, devoluciones de 24.4%): https://www.netsuite.com/portal/resource/articles/inventory-management/apparel-warehousing.shtml
12. Cleverence, almacenamiento de refacciones (gavetas, cantiliver, cascos, conteo A/B/C): https://www.cleverence.com/articles/business-blogs/auto-parts-storage-3761/
13. Extensiv, cobro de un 3PL (tipos de cargo y modelos): https://www.extensiv.com/blog/warehouse-billing-complete-guide-to-3pl-invoicing-and-cost-management
14. DSV, baterías de litio clase 9 (ONU 3480, 3481, 3090, 3091): https://www.dsv.com/en-gb/our-solutions/modes-of-transport/value-added-services/transporting-dangerous-goods/9-classes-of-dangerous-goods/class-9a-lithium-batteries
15. Flexport, retos de muebles y artículos para el hogar: https://www.flexport.com/blog/unique-fulfillment-challenges-for-home-goods-brands/
16. Swisslog, almacenes de bebidas: https://www.swisslog.com/en-us/blog/2025/10/smart-technologies-beverage-warehousing
17. Coca-Cola México, botella retornable (reusos de PET y vidrio): https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella
18. Publishers Weekly, cómo funcionan las devoluciones de libros: https://www.publishersweekly.com/pw/by-topic/authors/pw-select/article/71886-returns-101-what-new-authors-need-to-know.html
19. Canon BPO, administración de niveles par en hospitales: https://cbps.canon.com/blog/poor-par-level-management

Datos de productos: la fuente de cada producto está en su fila de la sección 4 (fabricantes como IKEA, Lenovo PSREF, Samsung y Flexi; fichas de distribuidores; tiendas en línea como Home Depot México, Chedraui, Soriana, Walmart México y WeCare Pharma; información para prescribir de PLM).
