# Reglas de almacenaje: familias, segregación, subdivisión de ubicaciones, acomodo y rotación

## En una pantalla

- **Qué es:** research y estado de las reglas de almacenaje: familias y grupos de mercancía, segregación, compartimentos, medidas, reglas de acomodo, rotación y normas de seguridad por ubicación.
- **Lo esencial:** las reglas se escriben sobre tipos de mercancía, no sobre artículos. Se aplican en cada movimiento desde `apps/server/src/core/location-rules.ts`; las normas de peso, medidas y altura viven en `apps/server/src/core/location-safety.ts`.
- **Ve directo a:** [0. Cómo piensa un almacén real](#0-cómo-piensa-un-almacén-real-el-modelo-que-se-implementó) · [1.2 Segregación](#12-segregación-por-tipo-de-mercancía-qué-se-separa-de-qué) · [1.9 Normas de seguridad por ubicación](#19-normas-de-seguridad-por-ubicación-ola-8) · [3. Matriz de brechas](#3-matriz-de-brechas)

Bloque de la segunda ola. Amplía `docs/procesos/ubicaciones.md` (que ya cubrió jerarquía física, capacidades, temperatura, controlados, peligrosos por clase ONU con tabla de incompatibilidad, mezclas, slots y bloqueos) con lo que faltaba para que el sistema decida **qué puede guardarse junto a qué**, **en qué parte de una ubicación**, **a qué distancia**, **en qué orden se acomoda** y **en qué orden sale**.

Rama: `ola2-reglas`. Pruebas: `apps/server/test/reglas.test.ts` (33 pruebas). Migración: `110_reglas_almacenaje.sql`. Código: `src/core/storage-groups.ts` (nuevo), `src/core/location-rules.ts`, `src/core/putaway.ts`, `src/core/putaway-rules.ts`, `src/modules/outbound-core.ts`, `src/modules/reglas.ts` (nuevo). Pantalla: `apps/web/src/pages/Reglas.tsx`, ruta `/reglas`.

---

## 0. Cómo piensa un almacén real (el modelo que se implementó)

En piso nadie dice "este SKU no va con aquel SKU". Se dice "lo húmedo no va con lo seco", "el cloro no va arriba de la comida", "lo crudo siempre abajo", "las pilas de litio en su jaula", "lo pesado abajo y lo que más sale a la altura de la cintura". Es decir, las reglas se escriben sobre **tipos de mercancía**, no sobre artículos. Por eso el modelo tiene tres capas:

1. **Clasificación del artículo.**
   - *Familia comercial* (departamento > familia > subfamilia): como la ve compras y ventas. "Abarrotes > Granos > Arroz".
   - *Clase* (ya existía): como la ve operación, con su propia jerarquía.
   - *Grupos de almacenamiento*: etiquetas de riesgo o de cuidado ("Seco", "Húmedo", "Alérgeno: cacahuate", "Químico de limpieza", "Aerosol", "Batería de litio", "Alto valor", "Crudo", "Listo para comer"). Un artículo puede tener varios. Los hereda de su familia y de su clase, y el artículo puede **quitarse** uno heredado (el jitomate está en Abarrotes, que es "Seco", pero el jitomate es "Húmedo").
2. **Reglas entre grupos** (la matriz de compatibilidad), con el **nivel de separación** que exige la regla real:
   - `location`: no en la misma ubicación (cada compartimento cuenta aparte).
   - `adjacent`: ni en ubicaciones contiguas: la misma columna del rack (arriba y abajo, por goteo), las bahías vecinas del mismo nivel y los compartimentos hermanos.
   - `aisle`: no en el mismo pasillo.
   - `zone`: no en la misma zona (sala, cámara, nave).
   - `below`: A siempre abajo de B en la misma columna (crudo abajo de listo para comer; líquidos abajo de sólidos).
   - `none`: permitido. Sirve para que una zona o almacén **anule** una regla general.
   La regla puede ser de la organización, de un almacén o de una zona; gana la más específica.
3. **Restricciones del lugar**: una zona, ubicación o compartimento "solo acepta" ciertos grupos (lado seco de la repisa: solo "Seco") o "no acepta" otros (zona de alimentos: no acepta "Químico").

Todo se valida en `applyMovement`, así que aplica igual a recibir, acomodar, mover, surtir, reabastecer, contar, devolver o importar, y el sugeridor de acomodo usa las mismas funciones para no sugerir lo que después se rechazaría.

---

## 1. Catálogo de procesos

### 1.1 Familias y grupos de artículos

**Qué es.** Clasificar el catálogo para que las reglas se escriban una vez por tipo y no por SKU. En un retail mixto de 20,000 SKU nadie configura artículo por artículo.

**Quién.** Datos maestros (alta de artículos), con calidad / inocuidad o seguridad e higiene para los grupos de riesgo. El jefe de almacén revisa las zonas preferidas.

**Variantes.**
- Familia comercial de 3 niveles (departamento > familia > subfamilia), la más común en retail y autoservicio.
- Clase operativa con jerarquía libre (ya existía) para comportamientos: FEFO, cuarentena al recibir, captura de temperatura.
- Grupos que vienen del catálogo del proveedor (alérgenos declarados en la etiqueta, clase ONU de la hoja de seguridad).
- Excepciones a nivel artículo: el producto que no sigue a su familia.

**Qué se configura.** `item_family.create` (con nivel y padre), `item.family_assign`, `storage_group.create` (categoría y zonas preferidas), `storage_group.assign` con `mode: include | exclude` sobre artículo, clase o familia. Cualquier ajuste multinivel que vale por clase también vale por familia (nivel `item_family`), con orden de herencia: artículo → clase → familia → ubicación → zona → dueño → almacén → organización.

**Excepciones.**
- Familia con el nivel de padre equivocado (subfamilia colgada de un departamento): se rechaza.
- Departamento con padre o familia sin departamento: se rechaza.
- Archivar una familia con subfamilias o artículos: se rechaza, hay que reasignar primero.
- Asignar a una familia archivada: se rechaza.
- Artículo que no debe heredar un grupo (jitomate en Abarrotes): `mode: exclude`; quitar la exclusión lo hace volver a heredar.
- Grupo archivado: deja de aplicar en herencias, reglas y restricciones, y el comando avisa cuántas reglas y restricciones dejan de aplicar.

### 1.2 Segregación por tipo de mercancía (qué se separa de qué)

Esta tabla es la base para configurar la matriz. La columna "nivel" usa los niveles del sistema. Donde la fuente no da una distancia, se dice; el nivel sugerido es criterio de implementación y debe validarlo quien opera con su norma y sus hojas de seguridad.

| Mercancía | Se separa de | Nivel sugerido | Por qué / fuente |
|---|---|---|---|
| Alimentos (todo) | Detergentes, agentes de limpieza, químicos, tóxicos | `zone` (lugar separado y delimitado); mínimo `adjacent` | NOM-251-SSA1-2009, 5.4.2: almacenar en lugar separado y delimitado de las áreas de materias primas y alimentos. Logistics Cluster: "always store food separately from chemicals". |
| Alimentos | Plaguicidas | `zone` + restricción de zona "solo plaguicidas" y acceso restringido | NOM-251, 5.10.10: área, contenedor o mueble aislado, de acceso restringido. |
| Alimentos y medicinas | Combustibles | `zone` (fuera del edificio, a 10 m o más) | Logistics Cluster: combustible fuera del edificio principal, al menos 10 m. |
| Alimentos | Medicinas e insumos médicos | `zone` | Logistics Cluster: insumos médicos separados de químicos, alimentos y peligrosos. |
| Crudo de origen animal | Listo para comer (cocinado, frutas y verduras lavadas) | `below` (crudo siempre abajo) o `adjacent` | Código de alimentos (WAC 246-215-03306, basado en el Food Code de la FDA): separar crudo de listo para comer en almacenamiento; excepción: congelado procesado y empacado. |
| Res, pollo, pescado, cerdo entre sí | Entre sí | `location` | Misma fuente: separar tipos de proteína cruda salvo que se combinen como ingredientes. |
| Producto procesado | No procesado (aunque pidan la misma temperatura) | `location` | NOM-251, 5.5.5. |
| Seco (granos, harinas, galletas) | Húmedo (frutas, verduras, quesos frescos, pan dulce) | `location` o compartimentos | Práctica de inocuidad: la humedad y el moho pasan al seco; NOM-251 5.4.4 pide circulación de aire y 5.4.1 condiciones adecuadas al tipo de producto. El ejemplo del dueño del proyecto. |
| Alérgeno líquido (huevo líquido, leche) | Productos sin ese alérgeno | `below` (abajo de todo) | GCCA, boletín de alérgenos: alérgenos líquidos en el nivel más bajo del rack para que no goteen. |
| Alérgeno en empaque no hermético (costales, a granel) | Productos sin ese alérgeno | `zone` o ubicación designada con restricción "solo ese alérgeno" | GCCA: sitios designados para alérgenos en empaque no hermético (riesgo por corrientes de aire). |
| Alérgeno en empaque hermético | — | sin regla o `location` | GCCA: el riesgo principal es el empaque abierto; llevar registro de cuál es hermético. |
| Oxidantes (5.1) | Inflamables (3, 2.1, 4.x) | `zone` o 5 m | Safe Work Australia: siempre incompatibles; separar. |
| Ácidos | Bases (álcalis) | `location` a 3 m; nunca compartir contención | Safe Work Australia: ácidos y bases incompatibles; distancia mínima general de 3 m desde el borde del dique; no compartir dique ni drenaje. |
| Líquidos peligrosos | Sólidos | `below` (líquidos abajo) | Safe Work Australia: los líquidos no se almacenan encima de sólidos. |
| Peróxidos orgánicos y autorreactivos (5.2, 4.1) | Todo | restricción de zona "solo 5.2" (aislar) | Safe Work Australia: aislar en almacenamiento o gabinete dedicado. |
| Gases comprimidos | Inflamables y calor | `zone` (exterior techado, sujetos) | Safe Work Australia y Logistics Cluster: lejos de calor, sujetos o acostados. |
| Aerosoles nivel 2 y 3 | Resto de la mercancía; líquidos inflamables | restricción de zona "solo aerosoles" (jaula) | Código de incendios (NYC FC cap. 28): almacenamiento segregado en áreas solo de aerosoles, malla de acero de piso a techo, mercancía de alto riesgo a 8 pies (2.4 m) de la malla, límites de peso por área si no se segrega. |
| Baterías de litio de alta capacidad | Resto; dañadas | restricción de zona "solo baterías" (bloque separado); dañadas en zona de cuarentena exterior | IUMI (2026): bloques separados para alta capacidad, carga de 30% o menos, baterías dañadas o devueltas fuera del edificio. FM Global publica su propia hoja de datos. |
| Medicamento en cuarentena, rechazado, retirado, falsificado, caduco | Stock vendible | estado + zona de cuarentena; restricción "solo cuarentena" | OMS TRS 1025 anexo 7, 9.2, 10.5, 12.18, 12.26, 20.3: áreas separadas y restringidas o sistema electrónico con seguridad equivalente. COFEPRIS (formato de verificación) pide lo mismo para distribuidores. |
| Narcóticos y alto riesgo (radiactivos, inflamables) | Todo | ubicación controlada (ya existía) + grupo | OMS TRS 1025, 12.28 y 12.31: área dedicada con medidas de seguridad adicionales. |
| Cadena fría farmacéutica | Ambiente | clase de temperatura (ya existía) | OMS TRS 1025, apéndice 1: ambiente controlado 15–25 °C, refrigerado 5 ± 3 °C, congelado −20 ± 5 °C, ultracongelado −70 ± 10 °C, seco ≤ 60% HR. |
| Electrónicos sensibles a estática (ESDS) | Plásticos y materiales que se cargan; fuera del área protegida | restricción de zona "solo ESD" (área protegida) | NASA-HDBK-8739.21, 8.1.1: manejar solo en áreas protegidas; fuera, en empaque blindado dentro de contenedor protector; 30–70% HR en el área. |
| Textiles, papel, cartón | Zonas húmedas; químicos con olor | `zone` o `adjacent` | Práctica de la industria: absorben humedad y olores. Sin norma citada. |
| Alimentos (para personas) | Alimento para mascotas, forraje, fertilizante | `adjacent` (mascotas) / `zone` (fertilizante) | Fertilizante: Logistics Cluster (químicos). Mascotas: práctica de retail para evitar confusiones de etiqueta y plagas; sin norma citada. |
| Productos de olor fuerte (detergentes, jabones perfumados, insecticidas, café, especias) | Productos que absorben olor (harinas, galletas, arroz, textiles) | `adjacent` o `aisle` | NOM-251 5.4.2 para limpieza; resto: práctica (transferencia de olor). |
| Alto valor (celulares, perfumes, licores) | Resto | ubicación controlada + restricción "solo alto valor" (jaula) | 21 CFR 1301.72 describe jaula/bóveda para controlados; se usa igual para alto valor. |
| Pesados (≥ 23 kg por pieza) | Niveles altos | regla de altura máxima por ajuste | Ergonomía (Cisco-Eagle): pesados de poca rotación a la altura de la rodilla o abajo. El umbral de 23 kg es el límite de carga recomendado más citado en ergonomía; es ajustable. |
| Voluminosos | Racks de tarima | preferencia a piso | Cisco-Eagle: lo grande y ligero de poca rotación arriba; lo voluminoso de mucho movimiento en zona de oro o piso. |
| Frágiles | Pesados encima | `below` (lo frágil nunca abajo de lo pesado, se configura como "pesado abajo de frágil") | Práctica de estiba; Logistics Cluster limita alturas de estiba (cemento, 15 bultos). |
| Producto caduco o infestado | Todo lo vendible | estado `hold`/`damaged` (ya existía) + zona | Logistics Cluster: cuarentena inmediata de alimento infestado; caducos aparte hasta su disposición. NOM-251 6.1.1: áreas para rechazados, devoluciones y caducos. |

### 1.3 Por nicho: cómo se configura

| Nicho | Grupos típicos | Reglas típicas | Rotación |
|---|---|---|---|
| Tienda de conveniencia (trastienda) | Seco, Húmedo, Refrigerado, Congelado, Químico, Alto valor (cigarros, tarjetas) | Químico `adjacent` Alimento; Seco `location` Húmedo; cigarros en ubicación controlada | FEFO en perecederos, FIFO en el resto |
| Plaza comercial (muelle compartido por inquilinos) | Por giro del inquilino: Alimento, Químico, Aerosol | Restricciones por zona del muelle; dueño por local (ya existía) | Por dueño |
| Autoservicio / retail mixto | Familias de 3 niveles; Alérgeno: cacahuate, gluten, leche; Crudo; Listo; Olor fuerte | Crudo `below` Listo; Químico `zone` Alimento; Olor fuerte `aisle` Absorbe olor | FEFO por cliente con vida mínima en % |
| CEDIS de alimentos | Seco, Húmedo, Crudo, Listo, Alérgenos (no herméticos), Mascotas | Alérgeno no hermético con zona "solo ese alérgeno"; alérgeno líquido `below` todo | FEFO, FMFO para producción propia |
| Farmacia / distribuidora | Cuarentena, Rechazado, Caduco, Controlado, Cadena fría, Falsificado | Restricción "solo cuarentena"; controlados en jaula; caducos en zona aparte | FEFO obligatorio; excepción documentada (fuera de rotación con motivo) |
| Refacciones automotrices | Pesado, Voluminoso, Batería plomo-ácido (8), Aceites, Aerosoles, Llantas | Ácido `location` Base; aerosoles en jaula; llantas a piso | FIFO; por lote en baterías (fecha de carga) |
| Ferretería y construcción | Cemento (no estibar más de 15), Pinturas (3), Solventes, Fertilizante, Herramienta | Inflamable `zone` Oxidante; cemento lejos de muros y húmedos | FIFO |
| E-commerce / 3PL | Alto valor, Frágil, Batería de litio, Aerosol, Por dueño | Litio en bloque; aerosoles segregados; frágil nunca abajo de pesado | Por cliente (FIFO, FEFO o lote) |
| Electrónica | ESD, Litio, Alto valor | Restricción "solo ESD" en área protegida | FIFO / por serie |
| Textil y calzado | Textil, Absorbe olor | Textil `adjacent` Químico y Olor fuerte; zona seca | FIFO / temporada |
| Cosméticos y perfumería | Inflamable (perfumes), Aerosol, Alto valor | Aerosol en jaula; perfumes en ubicación controlada | FEFO (PAO / caducidad) |
| Agro (semillas, fertilizantes, plaguicidas) | Semilla, Fertilizante oxidante (5.1), Plaguicida | Plaguicida en zona aislada; Oxidante `zone` Inflamable; semilla `zone` Plaguicida | FEFO (germinación) |
| Bebidas y licores | Vidrio (frágil), Alto valor, Inflamable (alto grado) | Frágil `below` (pesado abajo); licor en controlado | FEFO en cerveza y lácteos |
| Mascotas | Alimento de mascota, Medicamento veterinario | Mascota `adjacent` Alimento humano; medicamento veterinario como farmacia | FEFO |

### 1.4 Subdivisión de ubicaciones (compartimentos)

**Qué es.** Una ubicación física se parte en compartimentos que el sistema trata como ubicaciones: una repisa con lado seco y lado húmedo, un hueco de piso con dos posiciones de tarima, un entrepaño con divisores, una jaula con charolas.

**Quién.** Ingeniería de almacén o jefe de almacén; inocuidad cuando la división es por riesgo.

**Cómo quedó.** `location.subdivide` crea ubicaciones hijas (`R-01-S`, `R-01-H`) que heredan zona, uso, pasillo, bahía, nivel, temperatura, banderas de control, rack y altura desde el piso; cada una con sus medidas y los grupos que acepta o rechaza. La ubicación padre deja de recibir inventario ("La ubicación R-01 está dividida en compartimentos: guarda en R-01-H, R-01-S"). La ocupación cuenta por compartimento. `location.merge_compartments` deshace la división.

**Excepciones.** Dividir con inventario (se rechaza: el inventario debe quedar en un compartimento); dividir un compartimento (no se anida); volver a dividir (primero unir); medidas de los compartimentos que suman más que la ubicación; sufijos repetidos; unir compartimentos con inventario; tareas abiertas con destino a la ubicación dividida (se avisa).

### 1.5 Medidas del almacén

**Qué es.** El modelo físico: nave (largo, ancho, altura libre, superficie útil, resistencia del piso), pasillos (ancho libre, largo, equipo que circula, sentido) y racks (tipo, alto, frente, fondo, niveles, posiciones por nivel, carga por nivel y por bahía, altura de cada nivel), ligados a las ubicaciones.

**Ejemplos reales.**
- Tarima mexicana de 1.20 × 1.00 m y americana GMA de 48 × 40 pulgadas (1.22 × 1.02 m). El bloque de nichos lleva el detalle de empaques.
- Rack selectivo: larguero de 96" para dos tarimas de 40" de frente o de 108" para dos de 48"; holgura de 3" a 6" entre tarimas y de 4" a 6" entre carga y larguero (guía de rack selectivo de Interlake Mecalux). En el mercado se venden juegos de 108 × 42 × 96 pulgadas (Uline): marco de 42" para tarima de 48" de fondo.
- Pasillos: el ancho real sale de la ficha del equipo (radio de giro + largo de la carga + holgura de 200 mm, Toyota). Regla general: pasillo de un sentido al menos 600 mm más ancho que el vehículo o carga más grande, de doble sentido 900 mm, y 500 mm libres sobre la altura máxima de elevación (Mecalux, norma española NTP 852 y EN 15620). Como **aviso** el sistema usa referencias típicas por equipo (contrapeso 3.5 m, retráctil 2.7 m, VNA 1.6 m, apilador 2.4 m, patín 1.8 m, a pie 0.9 m); no bloquea porque el dato correcto es el de la ficha técnica.

**Qué se configura.** `warehouse.dimensions_set`, `aisle.set`, `rack.create` (genera las ubicaciones `pasillo-bahía-nivel-posición` con alto útil, frente, fondo, altura desde el piso y peso máximo por posición; el nivel de piso queda como tipo "piso"), `rack.archive`. La altura desde el piso también se puede capturar en cualquier ubicación (`floorHeightCm`).

**Excepciones.**
- Superficie útil mayor que largo × ancho: se rechaza.
- Rack más alto que la altura libre de la nave: se rechaza; y no se puede bajar la altura libre por debajo de un rack existente.
- Alturas de nivel desordenadas o que tocan el marco: se rechaza.
- Carga por nivel × niveles mayor que la carga de la bahía: aviso (no se podrán llenar todos al máximo).
- Pasillo más angosto que la referencia del equipo, o más largo que la nave: aviso.
- Ubicación ya existente con el código que generaría el rack: se liga al rack (no se duplica); si pertenece a otro rack, se rechaza.
- **Al mover**: el nivel del rack no aguanta (suma de todas sus posiciones) o la bahía no aguanta: se rechaza con el peso que quedaría.
- Archivar un rack con inventario: se rechaza.
- Datos de la placa del fabricante y normas de seguridad por ubicación: sección 1.9.

### 1.6 Reglas de acomodo

**Qué es.** Dónde sugerir lo recibido. Se suma a lo que ya existía (ubicación fija, consolidar, primera vacía, cualquiera, zonas por artículo o clase, ABC por zona, desborde, dos pasos).

**Reglas nuevas (todas ajustables por nivel).**
1. **Zona preferida por grupo**: el grupo "Seco" prefiere la zona SECOS; "Químico", la zona QUIM. Es preferencia: si no cabe, busca en otras, siempre respetando la matriz.
2. **Ergonomía** (`inbound.putaway_ergonomics`):
   - Pesados (pieza ≥ `location.heavy_item_kg`, 23 kg por defecto) a la ubicación más baja disponible.
   - Voluminosos (pieza ≥ `inbound.putaway_bulky_m3`, 0.5 m³) a ubicaciones de piso.
   - Clase A (atributo `abc_class` o por unidades surtidas en 90 días) a la **zona de oro** (`inbound.putaway_golden_zone_cm`, 70–140 cm desde el piso: de la cintura a los hombros, Cisco-Eagle).
3. **Pesados nunca arriba de X cm o del nivel N** (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`): regla dura, no solo preferencia; un supervisor puede autorizar una excepción con motivo (sección 1.9).
4. **Consolidar con el mismo lote** (estrategia `consolidate_lot`), distinta de consolidar con el mismo artículo.
5. **No mezclar caducidades en surtido** (`location.pick_forbid_mixed_expiry`): aunque la ubicación permita mezclar, en surtido el operador toma lo que tiene a la mano y se rompe FEFO.
6. **Primero parcialmente llenas o primero vacías** (`inbound.putaway_fill_preference`).
7. La búsqueda por zonas ABC (de la primera ola) ahora revisa **todas** las reglas de destino; antes solo unidades y mezclas, y podía sugerir una ubicación que luego se rechazaba por temperatura o grupo.

**Excepciones.** Sin ubicación compatible: desborde o tarea sin destino (ya existía). Ubicación dividida: nunca se sugiere el padre. Matriz violada por lo que ya está: se salta la candidata.

### 1.7 Rotación

**Qué es.** El orden en que sale el inventario.
- **FIFO**: por fecha de recepción del lote (o del saldo si no hay lote).
- **FEFO**: por caducidad; desempata la recepción.
- **LIFO**: la recepción más reciente (útil en granel no perecedero, o para la carga de vehículos según la OMS).
- **FMFO** (nuevo): por fecha de fabricación (producción propia, vinos, semillas).
- **LOT** (nuevo): por código de lote ascendente (lotes con fecha juliana).
- **Lote específico**: la línea del pedido pide un lote (ya existía).
- **Por cliente** (nuevo): `customer.rotation_set` fija la estrategia del cliente, días mínimos de vida y **porcentaje mínimo de vida restante** (regla típica de cadenas: recibir con 2/3 o 3/4 de vida). La vida mínima que aplica es la mayor entre la del ajuste y la del cliente.

**Excepción: fuera de rotación.** La guía europea de buenas prácticas de distribución pide que las excepciones a la rotación se documenten (gmp-compliance.org). Quedó así:
- Al surtir, si se escanea un lote que rompe la rotación, el sistema lo rechaza y dice que un supervisor puede autorizarlo.
- Con `rotationOverrideReason` y el permiso `pick.rotation_override` (supervisión lo tiene; operación no), se acepta y queda en la bitácora `wms.rotation_override` (inmutable) y en auditoría.
- Antes de surtir, `allocation.force_lot` reasigna la línea a otro lote con motivo (por ejemplo, el cliente acepta un lote más corto para una promoción).
- **Nunca** se saltan: lotes retenidos, vida útil mínima, lote pedido por el cliente.
- `view.rotation_overrides` lista quién, cuándo, qué lote tocaba, cuál se tomó y por qué.

### 1.8 Reglas propias (enganches para el motor de reglas del usuario)

Cada punto de decisión tiene una función documentada para que el motor de reglas del usuario se enganche con una sola línea:
- `registerDestinationRule(fn)` en `core/location-rules.ts`: corre al final de `destinationViolation`; aplica a todo movimiento y al acomodo.
- `registerPutawayRanker(fn)` en `core/putaway.ts`: reordena o filtra candidatas antes de validarlas (no puede saltarse las reglas).
- `registerAllocationOrder(fn)` en `modules/outbound-core.ts`: reordena o filtra el inventario candidato de una línea después del orden de rotación (no puede inventar saldos).

---

### 1.9 Normas de seguridad por ubicación (ola 8)

**Qué es.** Lo que evita que algo muy pesado o muy alto quede donde no debe en un rack alto. Las normas viven en `core/location-safety.ts` y corren en cada movimiento y en el acomodo sugerido. Guía de uso: manual de administración estándar, sección 2.11; diseño: manual técnico estándar, sección 6.5.

**Cómo piensa un almacén real.** La placa del rack dice cuánto aguanta cada par de largueros y cada marco, y esa carga se respeta siempre. El montacargas tiene su propia placa: a más altura, menos peso (capacidad residual). Lo que se levanta a mano tiene un límite de peso y conviene que no quede arriba de los hombros. Una tarima demasiado alta se vuelve inestable aunque quepa. Y si el dato no existe, el supervisor quiere saberlo antes de que pase algo.

**Normas.**

| Norma | Tipo | Ajuste o dato | De fábrica |
|---|---|---|---|
| Que quepa la unidad (pieza, caja o tarima con su tarima), girándola sobre su base; acostar solo si se permite | límite físico | `location.fit_check`, `location.fit_clearance_cm`, `location.pallet_base_height_cm`, `item.this_side_up`, "este lado arriba" de la caja | activa; 0 cm; 15 cm; no |
| Peso por altura del equipo (capacidad residual) | límite físico | `location.max_unit_kg_by_height` (tramos `upToCm` / `maxKg`) | vacía |
| Carga por par de largueros de cada nivel y por marco | límite físico | `rack.set_load_data` (`levelLoadsKg`, `frameLoadKg`) | según el rack |
| Pesados por altura y por nivel | política | `location.heavy_max_floor_height_cm`, `location.heavy_max_level` | 0 (sin límite) |
| Alto máximo de estiba | política | `location.max_load_height_cm` | 0 (sin límite) |
| Datos faltantes (peso, medidas, placa, nivel) | política | `location.safety_missing_data`: `ignore`, `warn`, `block` | `warn` |

**Excepciones.**
- Un límite físico rechazado: mensaje con la ubicación que sí sirve y "es un límite físico: no tiene excepción". No hay forma de autorizarlo, ni por comando ni por SQL (`CHECK` de la tabla).
- Una norma de política rechazada: mensaje con la ubicación sugerida y cómo pedir la excepción. Un supervisor la autoriza con `safety_exception.grant` (motivo obligatorio, horas y usos); cada uso queda en la auditoría y se ve en `view.safety_exceptions`; se retira con `safety_exception.revoke`.
- El acomodo sugerido nunca usa excepciones y cuenta lo que va en camino (acomodos sugeridos sin confirmar), para no ofrecer dos veces el mismo hueco.
- Conteos y correcciones registran lo que ya está ahí: las normas solo avisan.
- "¿Por qué no entra aquí?": `view.location_safety` lo explica sin mover nada.

## 2. Fuentes públicas consultadas

Se usaron solo para entender las reglas; el diseño y los textos son propios.

1. NOM-251-SSA1-2009, prácticas de higiene para el proceso de alimentos (almacenamiento separado de químicos, PEPS, áreas para rechazados y caducos): https://www.gob.mx/cms/uploads/attachment/file/130964/NOM-251.pdf
2. WAC 246-215-03306, código de alimentos del estado de Washington basado en el Food Code de la FDA (separar crudo de listo para comer, proteínas crudas entre sí): https://lawfilesext.leg.wa.gov/Law/WACArchive/2024/htm/WAC%20246%20-215%20%20CHAPTER/WAC%20246%20-215%20-03306.htm
3. Global Cold Chain Alliance, boletín de manejo de alérgenos en almacenes refrigerados (alérgenos líquidos abajo, sitios designados para empaque no hermético): https://www.gcca.org/system/files/AllergenBulletin_Final_5_0.pdf
4. Safe Work Australia, "Managing risks of storing chemicals in the workplace" (clases, separación de 3 m y 5 m, oxidantes contra inflamables, ácidos contra bases, líquidos no encima de sólidos, cilindros): https://www.safeworkaustralia.gov.au/system/files/documents/1902/managing-risks-of-storing-chemicals-in-the-workplace_0.pdf
5. FDNY, Código de incendios capítulo 28, aerosoles (almacenamiento segregado, malla, pasillos, límites por área): https://www.nyc.gov/assets/fdny/downloads/pdf/about/Chapter-28.pdf
6. IUMI, recomendaciones para almacenar baterías de ion de litio (bloques separados, 30% de carga, dañadas fuera del edificio): https://iumi.com/?p=20330
7. OMS, TRS 1025 anexo 7, buenas prácticas de almacenamiento y distribución de productos médicos (cuarentena, rechazados, retirados, falsificados, FEFO, temperaturas): https://www.gmp-compliance.org/files/guidemgr/TRS1025_Annex7.pdf
8. GMP-Compliance, "FIFO, FEFO, LIFO: What is the meaning?" (FEFO preferido, excepciones documentadas): https://gmp-compliance.org/gmp-news/fifo-fefo-lifo-what-is-the-meaning
9. Logistics Cluster, lineamientos generales de almacenamiento (comida separada de químicos, combustible a 10 m, cemento hasta 15 bultos, FEFO y FIFO): https://log.logcluster.org/en/general-storage-guidelines
10. NASA-HDBK-8739.21, control de descargas electrostáticas (manejo solo en áreas protegidas, empaque blindado, humedad 30–70%): https://standards.nasa.gov/sites/default/files/standards/NASA/Baseline/0/nasa-hdbk-873921.pdf
11. Cisco-Eagle, ergonomía de almacenamiento y zona de oro: https://www.cisco-eagle.com/blog/2021/04/15/warehouse-ergonomics
12. Interlake Mecalux, guía de rack selectivo (largueros de 96" y 108", holguras): https://argo.webstaurantstore.com/documents/pdf/buying_guide/interlake_mecalux_-_selective_pallet_rack_guide.pdf
13. Uline, juego de rack de 108 × 42 × 96 pulgadas (medidas comerciales): https://www.uline.com/product/detail/h-6187/pallet-racks/2-shelf-pallet-rack-starter-unit-108-x-42-x-96
14. Mecalux, ancho de pasillo y altura para montacargas (600 / 900 mm sobre el vehículo, 500 mm sobre la elevación): https://www.mecalux.com/warehouse-manual/warehouse-design/forklift-aisle-width
15. Toyota Material Handling, guía de ancho de pasillo (fórmulas por tipo de equipo, holgura de 200 mm): https://baltic.toyota-forklifts.eu/guides/aisle-width-guide/
16. NIOSH, ecuación revisada de levantamiento (constante de carga de 23 kg para levantar a mano): origen del valor de fábrica de `location.heavy_item_kg`.
17. OSHA 29 CFR 1910.176(b): lo que se estiba debe quedar estable y limitado en altura para que no se deslice ni se caiga (norma de alto máximo de estiba).
18. OSHA 29 CFR 1910.178: placa de capacidad del montacargas, que no se excede (norma de peso por altura del equipo).
19. ANSI MH16.1 (especificación de racks de acero del RMI) y EN 15635 (uso y mantenimiento de racks): placa de carga visible con la carga por nivel y por bahía (datos de `rack.set_load_data`).

---

## 3. Matriz de brechas

"Antes": rama base `fase-9` (commit 28560e6). "Después": esta rama, con la evidencia. Las pruebas son de `test/reglas.test.ts` salvo que se diga otra cosa.

| Proceso / excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Familia departamento > familia > subfamilia | Falta (solo clase) | Cumple | `item_family.create`; prueba "jerarquía departamento > familia > subfamilia" |
| Nivel de padre equivocado, departamento con padre, familia sin padre, código repetido | Falta | Cumple | misma prueba |
| Ajuste configurado en la familia lo heredan sus artículos | Falta | Cumple (nivel `item_family` en la configuración multinivel) | prueba "un ajuste de la familia lo heredan..." |
| Ajuste no configurable por clase tampoco por familia | n/a | Cumple | misma prueba |
| Archivar familia con hijos o artículos | n/a | Cumple (se rechaza) | prueba "no se archiva una familia..." |
| Grupos de almacenamiento múltiples por artículo | Falta | Cumple | `storage_group.*`; prueba "el perfil del artículo..." |
| Herencia de grupos por familia y clase, con exclusión en el artículo | Falta | Cumple | función SQL `wms.item_storage_groups`; pruebas "el perfil..." y "quitar la exclusión..." |
| Seco contra húmedo en la misma ubicación | Falta | Cumple | prueba "misma ubicación: seco y húmedo..." |
| Químicos contra alimentos en contiguas (columna y bahía vecina) | Falta | Cumple | prueba "contiguas: químicos..." |
| Separación por pasillo y por zona | Parcial (solo peligrosos por zona) | Cumple | prueba "pasillo y zona..." |
| Regla de zona o almacén que anula la general | Falta | Cumple | misma prueba (`none` en la zona QUIM) |
| Aviso de lo que ya está junto al endurecer una regla | Parcial (solo peligrosos) | Cumple | `currentConflicts`; misma prueba |
| Crudo siempre abajo de listo para comer | Falta | Cumple | prueba "siempre abajo..." |
| Restricción por zona (no acepta) y por ubicación (solo acepta) | Falta | Cumple | pruebas "restricción por zona..." y "divide una repisa..." |
| Inventario que hoy viola las reglas | Falta | Cumple | `view.storage_conflicts`; prueba "restricción por zona..." |
| Apagar la regla de grupos por nivel | n/a | Cumple | ajuste `location.enforce_storage_groups`; misma prueba |
| La matriz no aplica en andén ni preparación | n/a | Cumple | prueba "misma ubicación..." (STG-01) |
| Permisos: operación no cambia matriz, grupos ni familias | n/a | Cumple | prueba "permisos..." |
| Dividir ubicación en compartimentos con grupos por lado | Falta | Cumple | `location.subdivide`; prueba "divide una repisa..." |
| Ubicación dividida no recibe inventario | n/a | Cumple | misma prueba |
| Dividir con inventario, anidar, medidas que no caben, sufijo repetido, volver a dividir, unir con inventario | n/a | Cumple | prueba "excepciones: con inventario..." |
| Medidas de la nave con validación | Falta | Cumple | `warehouse.dimensions_set`; prueba "nave..." |
| Pasillos con ancho y equipo, aviso de ancho | Falta | Cumple | `aisle.set`; prueba "pasillo..." |
| Rack con niveles, posiciones, carga; genera ubicaciones con medidas y altura | Falta (generación por rangos sin medidas por nivel) | Cumple | `rack.create`; prueba "rack selectivo..." |
| Rack más alto que la nave; bajar altura libre bajo un rack | n/a | Cumple | misma prueba |
| Ubicación existente se liga al rack | n/a | Cumple | misma prueba |
| Carga por nivel y por bahía al mover | Falta | Cumple | regla `rack_level_load` / `rack_bay_load`; prueba "carga por nivel y por bahía" |
| Pesados no arriba de cierta altura | Falta | Cumple, ajustable | prueba "pesados no arriba..." |
| Que la unidad física quepa en alto libre, ancho y fondo, girándola (ola 8) | Parcial (solo volumen total) | Cumple | regla `fit_dimensions`; `normas-seguridad.test.ts` › "que la unidad quepa" |
| Pesados por nivel además de por cm; altura del nivel tomada del rack (ola 8) | Falta | Cumple, ajustable | regla `heavy_level`; `normas-seguridad.test.ts` › "pesados abajo por nivel" |
| Alto máximo de estiba (ola 8) | Falta (solo al armar tarimas) | Cumple, ajustable | regla `load_height`; `normas-seguridad.test.ts` › "alto máximo de estiba" |
| Peso por altura del montacargas (ola 8) | Falta | Cumple, ajustable | regla `unit_weight_height`; misma prueba |
| Placa del rack por nivel y por marco (ola 8) | Parcial (una carga por nivel y una por bahía) | Cumple | `rack.set_load_data`; prueba "carga por nivel de la placa y por marco" |
| Aviso o bloqueo si faltan datos para revisar (ola 8) | Falta (sin peso, no contaba) | Cumple, ajustable | regla `safety_data_missing`; prueba "sin datos de placa avisa..." |
| Excepción de supervisor con motivo, usos y auditoría; nunca en límites físicos (ola 8) | Falta | Cumple | `safety_exception.*`; prueba "solo supervisión autoriza..." |
| El acomodo cuenta lo que va en camino (ola 8) | Falta (solo mezcla de artículos) | Cumple | `inTransit`; prueba "cuenta lo que ya va en camino..." |
| Ocupación por posición y por volumen (zona, pasillo, rack) | Parcial (por ubicación) | Cumple | `view.warehouse_occupancy`; prueba "ocupación..." |
| Archivar rack con inventario | n/a | Cumple | prueba "no se archiva un rack..." |
| Acomodo por zona preferida del grupo | Falta | Cumple | prueba "zona preferida del grupo..." |
| Acomodo respeta la matriz | Falta | Cumple | misma prueba |
| Pesados abajo, voluminosos a piso, clase A en zona de oro | Falta (ABC solo por zona) | Cumple, ajustable | prueba "pesados abajo..." |
| Primero parcialmente llenas / primero vacías | Falta | Cumple | prueba "primero parcialmente llenas..." |
| Consolidar con el mismo lote | Parcial (mismo artículo) | Cumple | estrategia `consolidate_lot`; prueba "consolidar con el mismo lote" |
| Nunca mezclar caducidades en surtido | Parcial (por ubicación) | Cumple, por ajuste | prueba "nunca mezclar caducidades..." |
| Búsqueda por zonas ABC respeta todas las reglas | Falta (solo unidades y mezclas) | Cumple | `putaway-rules.ts` usa `destinationViolation` |
| FIFO, FEFO, LIFO | Cumple | Cumple (desempate por recepción) | pruebas existentes de surtido |
| FMFO y por código de lote | Falta | Cumple | prueba "FEFO, FMFO y por código de lote..." |
| Rotación propia del cliente | Falta | Cumple | `customer.rotation_set`; misma prueba |
| Vida útil mínima del cliente en días y en % | Falta (solo ajuste en días) | Cumple | prueba "vida útil mínima del cliente en porcentaje..." |
| Surtir fuera de rotación con motivo y permiso | Falta (se rechazaba siempre) | Cumple | `rotationOverrideReason` en `pick.confirm`; prueba "surtir fuera de rotación..." |
| Asignar lote fuera de rotación antes de surtir | Falta | Cumple | `allocation.force_lot`; prueba "asignar un lote fuera de rotación..." |
| No saltar retenidos ni vida útil al forzar lote | n/a | Cumple | misma prueba |
| Bitácora de fuera de rotación | Falta | Cumple | `wms.rotation_override`, `view.rotation_overrides` |
| Enganches para reglas propias (destino, acomodo, asignación) | Falta | Cumple | pruebas "puntos de enganche..." |
| Pantalla de administración | Falta | Cumple | `apps/web/src/pages/Reglas.tsx`, ruta `/reglas` |
| Libro de movimientos cuadra con saldos | Cumple | Cumple | prueba final |

---

## 4. Lo que queda pendiente (con honestidad)

- **Matriz por defecto.** No se carga ninguna regla ni grupo de fábrica, igual que la tabla de peligrosos: depende de la norma y las hojas de seguridad de cada operación. El bloque de nichos debería sembrar los grupos y reglas de la sección 1.3 en los datos demo.
- **Distancias en metros.** Las fuentes de químicos piden 3 m o 5 m. El sistema mide por relación (misma ubicación, contiguas, pasillo, zona), no por coordenadas. Para 3 m se usa `adjacent` o `aisle` según el layout; medir distancias reales requiere coordenadas X/Y por ubicación (no existen).
- **Contigüidad por número de bahía.** Las bahías vecinas se detectan cuando el código de bahía es numérico; con bahías con letras solo cuenta la misma columna y los compartimentos hermanos. Tampoco se modela el pasillo de enfrente (espalda con espalda).
- **Rendimiento a escala.** La regla de zona y pasillo calcula los grupos de cada saldo de la zona con una función SQL; en almacenes de decenas de miles de saldos por zona conviene materializar los grupos por artículo (tabla o columna mantenida por disparador).
- **Ocupación por volumen** depende de que las ubicaciones tengan medidas y los artículos (o sus empaques) también; sin medidas, la ubicación cuenta en posiciones pero no en volumen.
- **Aerosoles y litio por peso total del área** (límites del código de incendios por cada 50,000 pies²): no se modelan; se usa la restricción de zona.
- **RF.** No se agregó un flujo RF nuevo: el surtido fuera de rotación se captura en el mismo flujo de surtir con el motivo; falta el paso opcional "motivo de fuera de rotación" en la pantalla RF.
- **Manual.** La pantalla y los comandos están descritos aquí; falta incorporarlos al manual de administración con capturas de los cuatro nichos (lo coordina el bloque de manuales).
- **Playwright.** La ruta `/reglas` se agregó a `apps/e2e/tests/pantallas.spec.ts`, pero no se corrió en este entorno.
