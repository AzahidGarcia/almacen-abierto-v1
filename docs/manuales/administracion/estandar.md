# Manual de administración y configuración: producto estándar

## En una pantalla

- **Qué es:** cómo dejar listo un almacén, de la instalación a las reglas propias: almacenes y layout, artículos, usuarios y permisos, aprobaciones, ajustes multinivel, reglas, campos, reportes, apariencia, integraciones, cobro 3PL, patio y seguridad.
- **Para quién:** quien configura; no hace falta programar. Lo que no tenga botón se hace en **Administración → Comandos**.
- **Ve directo a:** [1. Primera instalación](#1-primera-instalación-y-organización) · [2. Almacenes y layout](#2-almacenes-y-su-layout) · [5. Usuarios y permisos](#5-usuarios-roles-y-permisos) · [7. Ajustes multinivel](#7-ajustes-multinivel) · [9. Reglas propias](#9-reglas-propias) · [19. Lista de arranque](#19-lista-de-arranque)

Este manual explica cómo dejar listo un almacén en almacen-abierto, desde la
instalación hasta las reglas propias, con pasos numerados y capturas. Es la
versión **estándar**: usa la demo general (`pnpm db:seed`, tema Grafito). Las
mismas pantallas se ven y se configuran distinto en cada tipo de almacén; para
eso hay cuatro manuales de nicho que parten de este:

| Manual | Almacén de ejemplo | Tema | Qué enseña |
|---|---|---|---|
| **Estándar** (este) | Demo general: refacciones, alimentos, 3PL, tienda mixta y farmacia | Grafito | Todas las pantallas y comandos de administración |
| [Farmacia](farmacia.md) | CEDIS farmacéutico "Botica Alameda" (`FAR`) | Botica | Cuarentena con liberación sanitaria, red fría, controlados, FEFO con vida mínima |
| [Cadena fría](frio.md) | Frigorífico "Cumbre Fría" (`CFR`) | Glaciar | Dos cámaras, temperatura por línea, crudo abajo de lo listo, vida mínima por familia |
| [Moda y e-commerce](moda.md) | Centro de e-commerce "Paso Firme" (`MOD`) | Pasarela | Matriz de tallas, un SKU por hueco, empaque pieza por pieza, devoluciones |
| [Refacciones](refacciones.md) | Distribuidora "El Pistón" (`REF`) | Taller | Peligrosos clase 8, llantas, FIFO por fecha de fabricación, cascos |

Las marcas de los nichos son ficticias. Los productos de los ejemplos son
reales y su fuente está en `docs/procesos/nichos.md` y
`docs/procesos/contenedores.md`.

**Cómo leer este manual.**
- *Pantalla* es lo que ves en el menú (por ejemplo **Administración →
  Ubicaciones**). *Comando* es el nombre exacto de la acción (`location.generate`).
  Todo lo que hace una pantalla es un comando, así que lo que no tenga botón se
  hace en **Administración → Comandos**, que arma el formulario del comando y
  tiene el botón **Ensayar** (corre todo sin guardar nada).
- Los valores que se escriben en JSON (ajustes, reglas) van tal cual en los
  ejemplos: puedes copiarlos.
- La lista completa de comandos y consultas, con su permiso, está en
  [`docs/MAPA.md`](../../MAPA.md).
- Las capturas viven en la rama `capturas` del repositorio
  (`<variante>/<tamaño>/<pantalla>.png`) y se ven en GitHub; para verlas sin
  conexión corre `pnpm capturas:bajar` ([docs/README.md](../../README.md#dónde-están-las-capturas)).
  Este manual usa la variante `estandar`; los de nicho usan la suya.
- Cada proceso trae su **diagrama de flujo**: el camino normal y, con flechas
  rotuladas, las excepciones principales.

---

## Contenido

1. [Primera instalación y organización](#1-primera-instalación-y-organización)
2. [Almacenes y su layout](#2-almacenes-y-su-layout)
3. [Artículos](#3-artículos)
4. [Dueños y socios](#4-dueños-y-socios)
5. [Usuarios, roles y permisos](#5-usuarios-roles-y-permisos)
6. [Aprobaciones y cuatro ojos](#6-aprobaciones-y-cuatro-ojos)
7. [Ajustes multinivel](#7-ajustes-multinivel)
8. [Reglas de almacenaje](#8-reglas-de-almacenaje)
9. [Reglas propias](#9-reglas-propias)
10. [Campos personalizados](#10-campos-personalizados)
11. [Reportes armables](#11-reportes-armables)
12. [Apariencia, temas y pantallas RF](#12-apariencia-temas-y-pantallas-rf)
13. [Integraciones, migración y equipos externos](#13-integraciones-y-migración)
14. [Cobro 3PL](#14-cobro-3pl)
15. [Patio y andenes](#15-patio-y-andenes)
16. [Labor](#16-labor)
17. [Seguridad, auditoría y respaldos](#17-seguridad-auditoría-y-respaldos)
18. [Cómo pedirle a una IA que configure tu almacén](#18-cómo-pedirle-a-una-ia-que-configure-tu-almacén)
19. [Lista de arranque](#19-lista-de-arranque)

---

## 1. Primera instalación y organización

![Pantalla de entrada](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true)

### 1.1 Instalar con Docker

```mermaid
flowchart TD
  A(["Copiar .env.example a .env"]) --> B["Cambiar todas las contraseñas"]
  B --> C["docker compose up -d"]
  C --> D{"¿Levantó la base y la app?"}
  D -->|no| D1["Revisar variables y logs:<br/>manual técnico, 16"]
  D1 --> C
  D -->|sí| E["create-org: organización y<br/>primer administrador"]
  E --> F["Entrar con ese usuario"]
  F --> G["Activar segundo factor: 5.4"]
  G --> H{"¿Diagnóstico dice que la app<br/>no puede borrar?"}
  H -->|no| H1["Conectar la app como wms_app,<br/>no como dueño del esquema"]
  H1 --> H
  H -->|sí| I(["Listo para configurar: 1.3"])
```

1. Copia el archivo de variables y cambia **todas** las contraseñas:
   ```bash
   cp .env.example .env
   ```
2. Levanta la base y la app:
   ```bash
   docker compose up -d
   ```
3. Crea tu organización y su primer administrador:
   ```bash
   docker compose exec -it app node dist/cli/create-org.js --org MIEMPRESA --name "Mi empresa" --admin admin
   ```
   El comando pide la contraseña del administrador en la terminal (no queda en
   el historial). Sin Docker, el equivalente es `pnpm org:create`.
4. Entra con ese usuario. El rol `admin` exige segundo factor: la app te lleva
   a **Perfil** para activarlo con una app autenticadora antes de dejarte
   seguir (ver [5.4](#54-segundo-factor-mfa)).

La base corre con dos usuarios: el dueño del esquema (solo migra) y `wms_app`,
con el que corre la app y que **no puede borrar ni vaciar tablas**. En la nube
sirve cualquier Postgres 16 administrado: `MIGRATION_DATABASE_URL` con el dueño
y `DATABASE_URL` con el usuario sin DELETE (`docker/postgres-init/01-app-role.sh`).
La guía de endurecimiento está en [`docs/seguridad.md`](../../seguridad.md).

### 1.2 Probar con datos antes de configurar lo tuyo

```mermaid
flowchart LR
  A(["Base de pruebas"]) --> B["pnpm db:seed:<br/>demo de cinco almacenes"]
  B --> C["pnpm simulate:<br/>días con errores humanos"]
  A --> D["pnpm seed:nicho:<br/>un almacén por nicho"]
  C --> E(["Probar flujos y reglas<br/>antes de cargar lo tuyo"])
  D --> E
```

| Comando | Qué carga |
|---|---|
| `pnpm db:seed` | Organización DEMO con cinco almacenes (refacciones, alimentos con caducidad, e-commerce 3PL, tienda mixta y farmacia), usuarios por rol e inventario. Es la variante `estandar` de las capturas. |
| `pnpm simulate -- --rounds 5` | Corre días de operación con errores humanos sobre la demo. |
| `pnpm seed:productos` | 18 productos y 4 tarimas reales, con la fuente de cada dato. |
| `pnpm seed:nicho farmacia \| frio \| moda \| refacciones \| todos` | Un almacén por nicho con sus reglas, su tema y un día de operación con excepciones. Es lo que usan los manuales de nicho. |

### 1.3 Orden recomendado para configurar

```mermaid
flowchart TD
  A(["Almacén y nave"]) --> B["Zonas, pasillos, racks<br/>y ubicaciones"]
  B --> C["Dueños y socios"]
  C --> D["Clases, familias y grupos"]
  D --> E["Artículos, empaques<br/>y códigos de barras"]
  E --> F["Reglas de almacenaje y ajustes"]
  F --> G["Usuarios, roles y alcance"]
  G --> H["Inventario inicial:<br/>migración con aprobación"]
  H --> I(["Reglas propias, campos,<br/>reportes y apariencia"])
  B -.->|falta la zona| X["Se rechaza: cada paso<br/>usa el anterior"]
```

El orden importa porque cada paso usa lo anterior (una ubicación necesita su
zona; un artículo, su clase):

1. Almacén y nave → zonas → pasillos y racks → ubicaciones.
2. Dueños y socios (proveedores, clientes, transportistas).
3. Clases, familias y grupos de almacenamiento.
4. Artículos con empaques y códigos de barras.
5. Reglas de almacenaje y ajustes.
6. Usuarios, roles y alcance.
7. Inventario inicial (por migración, con aprobación).
8. Reglas propias, campos, reportes y apariencia.

Es el mismo orden que sigue la pantalla **Migración** si cargas todo por
archivo (sección [13](#13-integraciones-y-migración)).

---

## 2. Almacenes y su layout

![Ubicaciones: jerarquía](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

Un almacén se modela de lo grande a lo chico: **almacén → nave → zona →
pasillo → rack (bahía) → nivel → posición**, y si hace falta, una posición se
parte en **compartimentos**. Cada ubicación sabe su uso (almacenaje,
surtido, andén...), su tipo físico, sus medidas y capacidades y qué acepta.

### 2.1 Crear el almacén y medir la nave

```mermaid
flowchart LR
  A(["warehouse.create:<br/>código, nombre, zona horaria"]) --> B["Medir la nave"]
  B --> C["Zonas: 2.2"]
  C --> D["Pasillos: 2.3"]
  D --> E["Racks: 2.4"]
  E --> F(["Ubicaciones: 2.5"])
```

1. **Comandos → `warehouse.create`**: código, nombre y zona horaria
   (`America/Mexico_City` por defecto). La zona horaria importa: las reglas
   por hora y los turnos de labor la usan.
2. **Administración → Reglas de almacenaje → pestaña Medidas y ocupación →
   Nave**: largo, ancho, altura libre, superficie útil y resistencia del piso
   (`warehouse.dimensions_set`).

El sistema rechaza una superficie útil mayor que largo × ancho y no deja bajar
la altura libre por debajo de un rack ya dado de alta.

### 2.2 Zonas

**Comandos → `zone.create`** con `kind`:

| kind | Para qué |
|---|---|
| `storage` | Almacenaje (reserva) |
| `pick` | Surtido |
| `bulk` | Piso o granel |
| `dock` | Andenes |
| `staging` | Preparación y embarque |
| `returns` | Devoluciones |
| `quarantine` | Cuarentena |
| `cold` | Cámaras de frío |
| `controlled` | Jaula o área restringida |

Todo almacén necesita al menos andén de recepción, preparación, embarque y
devoluciones. Ejemplo de la demo de nichos (lo crea cada escenario):

```json
{ "warehouseCode": "FAR", "code": "AND", "name": "Andenes", "kind": "dock" }
```

### 2.3 Pasillos

**Reglas de almacenaje → Medidas y ocupación → Pasillos** (`aisle.set`):
ancho libre, largo, el equipo más grande que circula y si es de un sentido.

Equipos: `manual`, `pallet_jack` (patín), `walkie_stacker` (apilador),
`counterbalance` (montacargas de contrapeso), `reach_truck` (retráctil),
`order_picker`, `vna_turret` (pasillo muy angosto), `other`.

El sistema **avisa** (no bloquea) si el pasillo es más angosto que la
referencia típica del equipo (contrapeso 3.5 m, retráctil 2.7 m, VNA 1.6 m,
apilador 2.4 m, patín 1.8 m, a pie 0.9 m): el dato que manda es la ficha del
equipo. Regla general de diseño: pasillo de un sentido al menos 600 mm más ancho
que el vehículo o la carga más grande (Mecalux, NTP 852).

### 2.4 Racks

```mermaid
flowchart LR
  A(["Rack con niveles,<br/>alturas y cargas"]) --> B{"¿Cabe en la nave y los<br/>niveles van en orden?"}
  B -->|no| C["Se rechaza con el motivo"]
  B -->|sí| D(["Rack creado"])
  D -.->|al mover inventario| E["Se rechaza lo que pase la carga<br/>del nivel o de la bahía"]
```

**Reglas de almacenaje → Medidas y ocupación → Racks** (`rack.create`):

1. Zona, pasillo y código de la bahía.
2. Tipo: `selective`, `double_deep`, `drive_in`, `push_back`, `pallet_flow`,
   `carton_flow`, `cantilever`, `shelving`, `mezzanine`, `mobile`, `floor_block`.
3. Alto, frente y fondo en cm; niveles; posiciones por nivel; kg por nivel y
   por bahía; alturas de cada nivel (opcional) y holgura (15 cm por defecto).
   De la placa del fabricante también: kg de cada nivel (`levelLoadsKg`), kg
   por marco, marca y folio (se pueden capturar después con
   `rack.set_load_data`, sección 2.11).
4. Con "generar ubicaciones" encendido crea `pasillo-bahía-nivel-posición`
   con alto útil, medidas, altura desde el piso y peso máximo; el nivel de
   piso queda como tipo `floor`.

Ejemplo real: rack selectivo con larguero de 108" para dos tarimas de 48" de
frente y marco de 42" de fondo (juego de 108 × 42 × 96 in que vende Uline),
con 3" a 6" de holgura entre tarimas (guía de Interlake Mecalux).

Se rechaza un rack más alto que la nave o con niveles desordenados; al mover
inventario se rechaza lo que pasaría la carga del nivel, de la bahía o del
marco, con el peso que quedaría. Un rack sin datos de placa genera un aviso en
cada movimiento hasta que se capturen. Las demás normas de seguridad (que
quepa, pesados abajo, estiba, equipo) están en la sección 2.11.

### 2.5 Ubicaciones por rangos (máscara y serpentina)

```mermaid
flowchart TD
  A(["Ubicaciones → Generar por rangos"]) --> B["Zona, uso y tipo físico"]
  B --> C["Pasillos, racks, niveles, posiciones"]
  C --> D["Máscara del código y recorrido:<br/>misma dirección o serpentina"]
  D --> E["Atributos comunes"]
  E --> F["Vista previa: códigos y secuencia"]
  F --> G{"¿Se ve bien?"}
  G -->|no| C
  G -->|sí| H["Generar"]
  H --> I{"¿Ya existen algunas?"}
  I -->|sí| J["Se omiten"]
  I -->|no| K(["Ubicaciones creadas"])
  J --> K
  H -.->|más de 20,000| X["Se rechaza: divídelo"]
```

![Generar por rangos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/tableta/ubicaciones.png?raw=true)

Para dar de alta cientos de ubicaciones de un golpe:

1. **Administración → Ubicaciones → pestaña Generar por rangos**.
2. Elige zona, uso (`storage`, `pick`, `receiving`, `staging`, `shipping`,
   `returns`, `quarantine`, `virtual`) y tipo físico (`pallet_single`,
   `pallet_double`, `case`, `shelf`, `floor`, `flow_rack`, `staging`, `dock`,
   `quarantine`, `returns`, `virtual`).
3. Escribe los pasillos (`A, B, C`), cuántos racks, niveles y posiciones.
4. **Máscara** del código. Marcas: `{aisle}`, `{bay}`, `{level}`, `{position}`;
   `:2` rellena con ceros a 2 dígitos y `:L` usa letras (1 = A, 2 = B).
   Sin máscara se arma `{aisle}-{bay:2}-{level:2}-{position:2}` →
   `A-01-01-01`. Ejemplo con niveles en letra: `{aisle}{bay:3}{level:L}{position}`
   → `A001A1`.
5. **Recorrido**: `same_direction` (todos los pasillos de ida) o `serpentine`
   (un pasillo de ida y el siguiente de regreso). Define la secuencia de
   surtido y acomodo.
6. Los atributos que pongas (medidas, capacidad, temperatura, controlada, apta
   para peligrosos, mezclas) se aplican a todas.
7. **Vista previa** (`view.location_generate_preview`) muestra los códigos y
   la secuencia antes de crear nada. Luego **Generar**.

Las que ya existen se omiten; el tope es 20,000 por operación. Ejemplo del
escenario de moda (huecos de surtido de un SKU en serpentina):

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 3, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

### 2.6 Atributos, medidas y capacidades de una ubicación

En **Ubicaciones → Jerarquía**, abre una ubicación y cambia sus datos
(`location.update`; varias a la vez por lista, zona o pasillo con
`location.update_many`):

| Atributo | Para qué |
|---|---|
| `heightCm`, `widthCm`, `depthCm`, `maxVolumeM3`, `maxWeightKg` | Capacidad física; el núcleo rechaza lo que no cabe |
| `maxUnits`, `capacityUom` + `capacityUomQty` | Capacidad en unidades o en cajas ("8 llantas", "4 cajas") |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `controlled` | Jaula: solo guarda artículos controlados |
| `hazmatApproved` | Apta para peligrosos |
| `allowMixedItems`, `allowMixedLots`, `allowMixedOwners`, `allowMixedExpiry` | Qué se puede mezclar |
| `floorHeightCm` | Altura desde el piso: la usan la zona de oro y las normas de pesados y de peso por altura (si falta, se toma la del nivel en su rack) |
| `kind` | Tipo físico: en `pallet_single` y `pallet_double` lo que entra va sobre tarima (sección 2.11) |
| `pickSequence`, `putawaySequence` | Orden de recorrido |

Mensaje típico del núcleo: "La ubicación X no tiene capacidad: ocupa 40 de 50."

### 2.7 Compartimentos (subdividir una ubicación)

```mermaid
flowchart LR
  A(["Ubicación"]) --> B["Dividir en compartimentos"]
  B --> C(["Cada compartimento cuenta aparte"])
  C --> D["Unir compartimentos"]
  D --> E{"¿Están vacíos?"}
  E -->|no| X["Se rechaza: vacíalos primero"]
  E -->|sí| A
  C -.->|volver a dividir sin unir| Y["Se rechaza"]
```

Una repisa con lado seco y lado húmedo, un hueco de piso con dos posiciones o
una jaula con charolas:

1. **Reglas de almacenaje → pestaña Compatibilidad → Dividir una ubicación en
   compartimentos** (`location.subdivide`).
2. Escribe la ubicación (debe estar vacía) y los compartimentos: sufijo,
   medidas, peso o unidades máximas, y qué grupos acepta o rechaza. Forma
   corta en la pantalla: `S:SECO, H:HUMEDO`.
3. Se crean `R-01-S` y `R-01-H`, que heredan zona, nivel, temperatura y
   banderas. La ubicación madre deja de recibir inventario ("La ubicación R-01
   está dividida en compartimentos: guarda en R-01-H, R-01-S").

Para deshacer: `location.merge_compartments` (los compartimentos deben estar
vacíos). No se divide un compartimento ni se vuelve a dividir sin unir antes.

### 2.8 Slots fijos y reabasto

```mermaid
flowchart LR
  A(["location.slot_set:<br/>artículo, mínimo y máximo"]) --> B{"¿Diste mínimo y máximo?"}
  B -->|sí| C["También crea la regla de reabasto"]
  B -->|no| D["Solo dedica la ubicación"]
  C --> E(["Al bajar del mínimo,<br/>tarea de reabasto"])
```

**Ubicaciones → abre la ubicación → Slots fijos** (`location.slot_set`): dedica
la ubicación a un artículo con mínimo y máximo. Si das los dos, también crea la
regla de reabasto (`replenish.rule_set`, que acepta además la cantidad por caja).
`location.slot_clear` lo quita.

### 2.9 Bloqueos

```mermaid
flowchart LR
  A(["location.lock:<br/>dirección y motivo"]) --> B{"Dirección"}
  B -->|inbound| C["No entra"]
  B -->|outbound| D["No sale"]
  B -->|both| E["Ni entra ni sale"]
  B -->|frozen| F["Nadie mueve nada"]
  C --> G["location.unlock con nota"]
  D --> G
  E --> G
  F --> G
  G --> H(["Libre"])
```

![Bloqueos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

**Ubicaciones → pestaña Bloqueos** (`location.lock` / `location.unlock`):

- Dirección: `inbound` (no entra), `outbound` (no sale), `both`, `frozen`
  (congelada: nadie mueve nada, como en un inventario físico).
- Motivo: `damaged`, `count`, `maintenance`, `quality`, `security`, `other`.
- Liberar pide nota (mínimo 5 letras); si indicas el motivo, solo libera los
  de ese motivo.

### 2.10 Tipos de ubicación

`location_type.create` (por ejemplo "Rack selectivo", "Piso", "Cámara"). Sirve
para fijar ajustes por tipo de ubicación (nivel `location_type` en Ajustes).

### 2.11 Normas de seguridad por ubicación (racks altos, peso y medidas)

La pregunta: en un almacén con racks enormes, ¿qué evita que algo muy pesado o
muy alto quede hasta arriba? Respuesta corta: cada movimiento (recibir directo
a ubicación, acomodar, mover, reabastecer, importar, ajustar) pasa por las
mismas reglas de destino, y el acomodo sugerido usa esas mismas reglas. Hay
dos clases de norma:

- **Límites físicos**: nunca se exceden y no tienen excepción. Peso, volumen y
  unidades de la ubicación; carga por par de largueros (nivel) y por bahía o
  marco según la placa del fabricante; que la unidad quepa en el hueco; y lo
  que el montacargas aguanta a esa altura.
- **Normas de política**: pesados abajo (por altura en cm o por nivel), alto
  máximo de estiba y datos faltantes en modo bloquear. Un supervisor puede
  autorizar una excepción con motivo, por unas horas y un número de usos; cada
  uso queda en la auditoría.

```mermaid
flowchart TD
  A(["Algo va a entrar a una ubicación"]) --> B{"¿Pasa la capacidad: peso, volumen,<br/>unidades y tarimas de la ubicación?"}
  B -->|no| X["Se rechaza: límite físico.<br/>El mensaje dice qué ubicación sí sirve"]
  B -->|sí| C{"¿Pasa la carga del rack:<br/>nivel, bahía y marco de la placa?"}
  C -->|no| X
  C -->|sí| D{"¿La unidad cabe girándola<br/>y el equipo aguanta esa altura?"}
  D -->|no| X
  D -->|sí| E{"¿Cumple pesados abajo<br/>y alto máximo de estiba?"}
  E -->|no| F{"¿Hay excepción vigente<br/>autorizada por un supervisor?"}
  F -->|no| Y["Se rechaza con la ubicación sugerida<br/>y cómo pedir la excepción"]
  F -->|sí| G["Se usa la excepción:<br/>un uso menos y queda en la auditoría"]
  E -->|sí| H{"¿Faltan datos para revisar?<br/>peso, medidas, placa o nivel"}
  G --> H
  H -->|no| OK(["Entra"])
  H -->|sí, modo avisar| W(["Entra con aviso en la respuesta"])
  H -->|sí, modo bloquear| F
```

Qué revisa cada norma, de dónde saca el dato y su valor de fábrica:

| Norma (código) | Tipo | Dato que usa | Ajuste y valor de fábrica |
|---|---|---|---|
| Peso de la ubicación (`capacity_weight`) | físico | `maxWeightKg` de la ubicación; `rack.create` lo calcula como carga del nivel entre posiciones | Siempre activo |
| Carga del nivel (`rack_level_load`) | físico | Carga por par de largueros: la de ese nivel en la placa (`levelLoadsKg`) o la general (`levelLoadKg`) | Siempre activo si el rack tiene el dato |
| Carga de bahía o marco (`rack_bay_load`) | físico | La menor entre `bayLoadKg` y `frameLoadKg` | Siempre activo si el rack tiene el dato |
| Que quepa (`fit_dimensions`) | físico | Alto libre, ancho y fondo de la ubicación contra la unidad que entra (pieza, caja o tarima, con el alto de la tarima) | `location.fit_check` = sí; `location.fit_clearance_cm` = 0; `location.pallet_base_height_cm` = 15 |
| Peso por altura del equipo (`unit_weight_height`) | físico | Peso de lo que se sube de una vez (una tarima a lo más) contra la placa de capacidad del montacargas | `location.max_unit_kg_by_height` = vacía (no revisa) |
| Pesados por altura (`heavy_height`) | política | Pieza de `location.heavy_item_kg` (23 kg) o más; base de la ubicación o de su nivel en el rack | `location.heavy_max_floor_height_cm` = 0 (sin límite) |
| Pesados por nivel (`heavy_level`) | política | Nivel de la ubicación: `01` = 1, `A` = 1 | `location.heavy_max_level` = 0 (sin límite) |
| Alto de estiba (`load_height`) | política | Alto de la tarima con la tarima vacía | `location.max_load_height_cm` = 0 (sin límite) |
| Datos faltantes (`safety_data_missing`) | política | Artículo sin peso o medidas, rack sin placa, ubicación sin altura ni nivel | `location.safety_missing_data` = `warn` (avisa y deja pasar) |

Todos los ajustes son multinivel (sección 7): organización, almacén, zona, tipo
de ubicación y ubicación; las de pesados y estiba también por clase, familia y
artículo. Los del rack (placa) van en el propio rack.

**Por qué esos valores de fábrica.** "Que quepa" viene activo porque solo
revisa cuando la ubicación y el artículo tienen medidas: si no las tienen no
rechaza nada, solo avisa. "Datos faltantes" viene en avisar para que veas qué
falta sin detener la operación el primer día. Las normas de pesados, estiba y
equipo vienen apagadas porque dependen de tu rack, tu montacargas y tu forma de
trabajar: un nivel 3 de estantería puede estar a 90 cm y el de un rack de
tarimas a 4 m. Encenderlas de fábrica rechazaría acomodos válidos.

**Cómo activar una norma conservadora** (recomendado al arrancar):

1. Captura la placa de cada rack (abajo). Sin ella el sistema no sabe cuánto
   aguanta y te avisa en cada movimiento.
2. Pesados a mano: `location.heavy_max_level` = 2 o
   `location.heavy_max_floor_height_cm` = 150 en el almacén, con
   `location.heavy_item_kg` = 23 (la constante de carga de la ecuación de
   levantamiento de NIOSH). Ajusta el número a la altura real de tus niveles:
   la idea es que lo que se levanta a mano no quede arriba de los hombros.
3. Montacargas: copia la placa de capacidad residual del equipo que trabaja la
   zona, por ejemplo para un retráctil:

   ```json
   { "key": "location.max_unit_kg_by_height", "scopeKind": "zone", "scopeCode": "RACK", "warehouseCode": "CDMX1",
     "value": [ { "upToCm": 450, "maxKg": 1600 }, { "upToCm": 800, "maxKg": 1200 }, { "upToCm": 1050, "maxKg": 900 } ] }
   ```

   Arriba del último tramo vale el último. Deja margen: el sistema suma el
   peso del producto, no el de la tarima vacía.
4. Alto de estiba: `location.max_load_height_cm` con el de tu tarima y tu
   transporte (por ejemplo 180).
5. Cuando todo tenga datos, sube `location.safety_missing_data` a `block` en
   las zonas de rack alto.

**La demo las trae encendidas; lo de fábrica sigue apagado.** Una instalación
nueva arranca con las normas de pesados, estiba y equipo apagadas (tabla de
arriba). La demo (`pnpm db:seed`) las enciende con los valores de esta lista,
con `setting.set` y `rack.create` como lo haría un administrador:

| Qué | Valor en la demo | Dónde |
|---|---|---|
| `location.heavy_item_kg` | 23 | organización `DEMO` |
| `location.heavy_max_level` | 2 (en los racks de la demo el nivel 2 empieza a 150 cm, la otra forma de decirlo) | organización `DEMO` |
| `location.max_load_height_cm` | 180 | organización `DEMO` |
| `location.max_unit_kg_by_height` | la placa del retráctil del paso 3: 1,600 kg hasta 450 cm, 1,200 hasta 800 y 900 hasta 1,050 | zonas de rack: `STO` de `REF` y `SECO` de `ALI` |
| Placa de cada rack (`rack.create`) | bahía de 270 x 110 cm y 450 cm de alto, 3 niveles con base a 0, 150 y 300 cm; `levelLoadsKg` 2,000 / 2,000 / 1,500 y `frameLoadKg` 5,500 | las 10 bahías de esas zonas |
| `location.safety_missing_data` | `warn` (el de fábrica) | |

Se usa el nivel y no los 150 cm porque los anaqueles de la demo no tienen
altura capturada: con la altura, cada movimiento a un anaquel avisaría que
falta el dato. Todos los artículos de la demo traen peso y medidas de pieza,
y dos son pesados a propósito: `ALI-AZUCAR-50K` (saco de 50 kg) y
`REF-TAMBOR-CAM` (tambor de freno de 45 kg). El inventario inicial los pone en
los niveles 1 y 2 del rack, porque la carga inicial también pasa por las normas.
Los escenarios por nicho (`pnpm seed:nicho`) encienden las mismas tres normas
por almacén, sin placa de montacargas porque sus anaqueles no tienen altura;
ahí, a un artículo cuya ficha pública no da el peso, el movimiento a un nivel
alto le deja el aviso de datos faltantes. Los escenarios de escala
(`pnpm seed:escala`) se dejan como de fábrica: son la vara con la que se mide
el rendimiento.

Así se ve. El operador intenta subir un saco al nivel 3 y la pistola lo
rechaza con la ubicación que sí sirve, abajo, que es la misma que daría el
acomodo sugerido:

![Pistola: el saco de 50 kg no entra en el nivel 3 y sugiere uno de abajo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/normas-seguridad-rechazo.png?raw=true)

El texto completo del rechazo es: "ALI-AZUCAR-50K es pesado (50 kg por pieza)
y S-01-03-01 es nivel 3; los pesados van del nivel 2 hacia abajo. Sugerencia:
S-04-01-01 sí lo acepta. Si de verdad hace falta, un supervisor puede
autorizar una excepción con motivo (safety_exception.grant)." La ubicación
sugerida depende de dónde esté el saco ese día; siempre es del nivel 2 hacia
abajo.

La misma revisión, sin mover nada, en Reglas › Seguridad por ubicación ›
"¿Entra aquí?":

![Reglas: Seguridad por ubicación, ¿entra aquí?](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-seguridad-ubicacion.png?raw=true)

**Placa del fabricante del rack** (`rack.set_load_data`, también en `rack.create`):

```json
{ "warehouseCode": "CDMX1", "aisleCode": "P", "code": "01",
  "levelLoadsKg": [2000, 2000, 1500, 1200], "bayLoadKg": 6000, "frameLoadKg": 5500,
  "manufacturer": "Marca del rack", "plateReference": "Folio de la placa" }
```

`levelLoadsKg` va de abajo hacia arriba; si falta un nivel se usa
`levelLoadKg`. Un marco carga la mitad de cada bahía que toca; por eso la
bahía nunca pasa de lo que aguanta un marco y así ningún marco se pasa. Las
ubicaciones del rack sin peso máximo toman la carga de su nivel entre sus
posiciones. El cambio queda en la auditoría con el valor anterior.

**Que la unidad quepa.** Entra la unidad completa más grande que cabe en la
cantidad: mover una tarima de 400 piezas revisa la tarima; 40 piezas con caja
de 20 revisan la caja; 5 piezas, la pieza. En una posición de tarima lo que no
es tarima va sobre una (se suma su alto y, con el patrón TI × HI, las camas que
ocupan las cajas). Se gira sobre su base siempre; se acuesta solo si el
artículo lo permite (`item.this_side_up` para la pieza, "este lado arriba" para
la caja; una tarima nunca se acuesta). Si una medida está mal, el mensaje pide
corregir el maestro: no hay excepción para algo que físicamente no entra.

**Excepciones** (supervisión; permiso `safety_exception.*`):

```json
{ "warehouseCode": "CDMX1", "locationCode": "P-01-03-02", "rule": "heavy_level", "sku": "MANCUERNA-25",
  "reason": "Se sube con montacargas y canastilla certificada", "hours": 8, "maxUses": 1 }
```

- `rule` solo acepta `heavy_height`, `heavy_level`, `load_height` y
  `safety_data_missing`. Pedir una para un límite físico responde "es un límite
  físico: nunca se excede y no tiene excepción".
- Sin `sku`, vale para cualquier artículo en esa ubicación.
- El motivo es obligatorio (10 letras o más); vence a las horas indicadas (8
  por defecto, 72 como máximo) o al agotar sus usos.
- `view.safety_exceptions` muestra quién la dio, por qué, cuántas veces se usó
  y si sigue vigente; `safety_exception.revoke` la retira con motivo.
- El acomodo sugerido nunca usa excepciones: solo sugiere lo que pasa sin ellas.

**"¿Por qué no entra aquí?"** `view.location_safety` revisa sin mover nada una
cantidad de un artículo contra una ubicación: qué unidad entra y sus medidas,
la altura y el nivel de la ubicación, la regla que la rechaza, si admite
excepción y los avisos de datos faltantes.

Los conteos y las correcciones de errores registran lo que ya está ahí: estas
normas no los detienen, solo dejan el aviso para que se reacomode.

---

## 3. Artículos

### 3.1 Clase, familia y grupo: cuál es cuál

En piso nadie dice "este SKU no va con aquel"; se dice "lo húmedo no va con lo
seco". Por eso un artículo se clasifica de tres formas:

| | Qué es | Ejemplo | Comando |
|---|---|---|---|
| **Clase** | Cómo lo ve operación; jerarquía libre. Define comportamientos (FEFO, cuarentena, temperatura). | Medicamentos > Red fría | `item_class.create` (con `parentCode`) |
| **Familia** | Cómo lo ve compras y ventas: departamento > familia > subfamilia. | Abarrotes > Granos > Arroz | `item_family.create`, `item.family_assign` |
| **Grupo de almacenamiento** | Etiqueta de cuidado o riesgo; un artículo puede tener varios. Las reglas de segregación se escriben entre grupos. | Seco, Húmedo, Químico, Alérgeno: cacahuate | `storage_group.create`, `storage_group.assign` |

Un artículo hereda los ajustes de su clase y de su familia, y los grupos de su
clase y de su familia. Puede **quitarse** un grupo heredado
(`storage_group.assign` con `mode: "exclude"`): el jitomate está en Abarrotes,
que es "Seco", pero el jitomate es "Húmedo".

![Reglas de almacenaje: familias](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

**Paso a paso (pantalla Reglas de almacenaje):**
1. Pestaña **Familias** → **Nueva**: nivel (departamento, familia o
   subfamilia), código, nombre y padre del nivel inmediato superior. Una
   subfamilia colgada de un departamento se rechaza.
2. **Asignar artículos**: lista de SKU y la familia.
3. Pestaña **Grupos** → **Nuevo grupo**: código, nombre, categoría
   (`temperature`, `moisture`, `food_safety`, `allergen`, `chemical`,
   `hazard`, `odor`, `value`, `fragile`, `size`, `pharma`, `status`,
   `other`) y zonas preferidas de acomodo.
4. **Asignar o quitar un grupo** a un artículo, clase o familia.
5. Pestaña **Por artículo**: escribe un SKU y la pantalla dice qué grupos
   tiene, de dónde los hereda y sus preferencias de acomodo ("¿Por qué este
   artículo va donde va?").

### 3.2 Alta de un artículo

```mermaid
flowchart TD
  A(["item.create o Migración, paso 40"]) --> B["SKU, descripción, dueño y clase"]
  B --> C["Unidad base, controles:<br/>lote, caducidad, serie"]
  C --> D["Medidas, peso, temperatura,<br/>peligroso, controlado"]
  D --> E["Empaques y códigos de barras"]
  E --> F["Ensayar"]
  F --> G{"¿Válido?"}
  G -->|caducidad sin lote, peso variable<br/>sin peso nominal, campo obligatorio<br/>que falta| H["Se rechaza con el motivo"]
  H --> B
  G -->|sí| I(["Ejecutar: artículo creado"])
```

**Comandos → `item.create`** (o por archivo en Migración, paso 40):

| Campo | Para qué |
|---|---|
| `sku`, `description` | Identidad |
| `ownerCode` | Dueño (en un 3PL, el cliente); sin él, el dueño por defecto |
| `itemClassCode` | Clase |
| `baseUom` | Unidad en que se cuenta (`PZA`, `KG`...) |
| `lotControlled`, `expiryControlled`, `serialControlled` | Controles; caducidad exige lote |
| `weightKg`, `lengthCm`, `widthCm`, `heightCm` | Medidas de la unidad base |
| `temperatureClass` | `ambient`, `refrigerated`, `frozen` |
| `hazardClass` | Clase ONU ("3", "5.1", "8") |
| `controlled` | Controlado (psicotrópicos, alto valor en jaula) |
| `catchWeight` | Peso variable (necesita `weightKg` nominal) |
| `barcodes` | Códigos de la pieza; por archivo, separados con `\|` |
| `uoms` | Empaques (sección 3.3) |
| `attributes` | Datos libres (`{"talla": "27", "temporada": "Permanente"}`) |
| `customFields` | Campos personalizados validados (sección 10) |

Cambios después: `item.update`. Archivar (sin inventario): `item.archive`.

### 3.3 Empaques: pieza, inner, caja y tarima con TI × HI

```mermaid
flowchart LR
  A(["Pieza"]) --> B["Inner: N piezas"]
  B --> C["Caja: N inners"]
  C --> D["Tarima: TI cajas por cama<br/>× HI camas"]
  D --> E{"¿TI × HI, altura y peso<br/>cuadran con la tarima?"}
  E -->|no| F["Se rechaza o avisa al armar"]
  E -->|sí| G(["Listo para recibir y armar"])
```

**Comandos → `item.uom_set`** (o en el alta, en `uoms`). Cada nivel lleva
factor (piezas que contiene), medidas, peso bruto y su propio código de barras
(el GTIN-14 de la caja no es el EAN de la pieza).

- **Caja**: `stackLimit` (cuántas cajas aguanta encima; 0 = no estibar) y
  `thisSideUp` ("este lado arriba").
- **Tarima**: `ti` (cajas por cama) y `hi` (camas). El sistema exige que
  TI × HI × piezas por caja = factor de la tarima, y si no cuadra dice la
  cuenta: "10 cajas por cama × 4 camas × 8 piezas = 320, no 328".
- Los factores crecen y cada nivel es múltiplo exacto del anterior.

Ejemplo real (Van Camp's Pork and Beans 8 oz, ficha del fabricante en
`docs/procesos/contenedores.md`): caja de 24 latas de 40.96 × 27.78 × 7.94 cm y
6.739 kg; tarima de 9 × 15 cajas = 3,240 latas.

```json
{ "sku": "VC-PB-8", "uom": "CJA", "factor": 24, "level": "case",
  "lengthCm": 40.96, "widthCm": 27.78, "heightCm": 7.94, "weightKg": 6.739 }
{ "sku": "VC-PB-8", "uom": "TAR", "factor": 3240, "level": "pallet", "ti": 9, "hi": 15 }
```

Escanear el código de la caja convierte a piezas en recepción, surtido,
conteo, ajustes, cambios de estado y de dueño. La vista
`view.item_packaging` muestra la jerarquía; **Contenedores → Armar tarima:
patrón TI × HI** calcula el patrón contra la altura y el peso máximos.

### 3.4 Códigos de barras

`item.barcode_add`: agrega un código ligado a una unidad (pieza, caja, tarima).
Un mismo código no puede pertenecer a dos artículos. Si el operador no logra
leer, el ajuste `inbound.allow_keyed_entry` decide si puede teclearlo (sí por
defecto; apágalo por clase para controlados).

### 3.5 Lote, serie y caducidad

- **Lote**: se captura al recibir; los ajustes de rotación deciden cuál sale.
- **Caducidad**: exige lote. Vida mínima para recibir
  (`inbound.min_shelf_life_days`) y para surtir
  (`outbound.min_remaining_shelf_life_days`), y qué hacer si llega corta
  (`inbound.short_shelf_life_action`).
- **Serie**: una pieza por serie; el núcleo rechaza series duplicadas o
  faltantes. En devoluciones, `returns.unknown_serial_action` decide qué
  hacer con una serie que no salió de este almacén.
- Corregir una caducidad mal capturada: `inventory.lot_update` (queda el
  antes y el después en la auditoría).

### 3.6 Peso variable

Pollo, queso o carne por kilo: `catchWeight: true` con su peso nominal. Al
surtir se captura el peso real (`item.catch_weight_capture`: `required` por
defecto) y se compara con la tolerancia `item.catch_weight_tolerance_pct`
(10%). Otra opción, la del escenario de cadena fría: unidad base `KG` y
cantidades con decimales.

### 3.7 Peligrosos

1. Pon la clase ONU en el artículo (`hazardClass`).
2. Marca las ubicaciones aptas (`hazmatApproved`).
3. Enciende `location.hazmat_requires_approved_location` (apagado por
   defecto) en el almacén, zona, clase o artículo.
4. Declara las incompatibilidades entre clases con
   `hazard.incompatibility_set` (`separation`: `location` o `zone`). Al
   guardarla avisa lo que ya está junto y la viola.

Mensaje del núcleo (escenario de refacciones): "REF-LTH-24F-710 es material
peligroso (clase 8) y la ubicación A-01-01-01 no está marcada como apta".

### 3.8 Temperatura

Artículo y ubicación tienen clase de temperatura; con
`location.enforce_temperature_class` (encendido) un congelado no entra a una
ubicación refrigerada. Al recibir: `inbound.require_temperature`,
`inbound.temperature_range_c` (`{"min": 2, "max": 8}`) y
`inbound.temperature_out_of_range_action` (`reject` o `quarantine`).

### 3.9 Controlados

Artículo con `controlled: true` solo se guarda en ubicaciones `controlled`
(también su cuarentena). Combínalo con las reglas propias de doble escaneo y de
"solo un rol" (sección [9.8](#98-plantillas-incluidas)).

### 3.10 Manejo físico y contenedores

- `item.handling_set`: frágil (va arriba, nunca abajo de algo pesado) y
  "envía en su propia caja".
- Catálogo de contenedores (`carton.type_set`): cajas, totes, jaulas, tarimas y
  contenedores con medidas interiores, tara, peso máximo, altura máxima
  cargada, cuánto puede sobresalir y de dónde salen las medidas
  (`standard`). `nestRank` decide qué va dentro de qué.
- Tarimas reales del catálogo: GMA 48 × 40 in (1219 × 1016 mm), europea
  1200 × 800 mm (EN 13698-1) e ISO 1200 × 1000 mm (`pnpm seed:productos`).
- Ajustes de LPN y tarima: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots`,
  `lpn.allow_mixed_owners`, `lpn.label_format` (`free` o SSCC) con
  `lpn.sscc_company_prefix` y `lpn.sscc_extension_digit`,
  `pallet.max_height_cm`, `pallet.max_weight_kg`, `pallet.limit_check`
  (bloquear o avisar), `pallet.mix_scope`, `pallet.heavy_bottom`,
  `pallet.layer_fill_pct`, `pack.box_capacity_check`,
  `outbound.carton_fill_pct`.

El LPN (tarima o caja con etiqueta) puede llevar otros LPN adentro: una tarima
con sus cajas (sub-LPN), cada una con su detalle por artículo y lote. Eso se
opera en **Contenedores** y se explica en `docs/procesos/contenedores.md`.

---

## 4. Dueños y socios

### 4.1 Dueños de inventario (3PL e inquilinos)

```mermaid
flowchart LR
  A(["owner.create"]) --> B["Usuarios con alcance a ese dueño"]
  B --> C(["Cada quien ve solo lo suyo:<br/>aislamiento en la base"])
  A -.->|cambiar de dueño o archivarlo| D["Siempre pide aprobación"]
```

Un **dueño** es de quién es el inventario: la propia empresa, cada cliente de
un operador logístico (3PL) o cada local de una plaza comercial que comparte
el muelle y la bodega.

1. **Comandos → `owner.create`**: código y nombre.
2. Da de alta los artículos con su `ownerCode`. Cada artículo pertenece a un
   solo dueño, así que el nivel "artículo" de los ajustes ya es
   "artículo-dueño".
3. Para que un local de la plaza solo guarde en sus jaulas: ajuste
   `inventory.location_owner_codes` en la ubicación o zona, con la lista de
   dueños permitidos.
4. Las ubicaciones mezclan dueños solo si `allowMixedOwners`; los LPN, solo
   con `lpn.allow_mixed_owners`.
5. Para pasar inventario de un dueño a otro sin moverlo:
   `inventory.owner_change` (siempre con aprobación).
6. Archivar un dueño (sin inventario): `owner.archive`, siempre con
   aprobación.

### 4.2 Socios: proveedores, clientes y transportistas

`partner.create` con `kind` `supplier`, `customer` o `carrier`. Lo que cada
cliente exige se configura aparte:

| Exigencia | Comando |
|---|---|
| Rotación propia, días mínimos de vida y % mínimo de vida restante (por ejemplo 75 = debe llegar con 3/4 de su vida) | `customer.rotation_set` |
| % de sobre-surtido que acepta, decisión ante faltante (`ship_partial`, `backorder`, `cancel_line`) y si acepta sustitutos | `order.customer_policy_set` |
| Sustitutos permitidos de un artículo (para todos o un cliente) | `order.substitute_set` |
| Tipo de tarima, altura y peso máximos y si acepta tarimas mixtas (también por transportista) | `pallet.rule_set` |

Ejemplo real de regla de tarima de un fabricante a sus proveedores: GMA 48 × 40
o 1200 × 1000, carga de menos de 48 in sin la tarima, menos de 1,000 lb (455
kg), sin sobresalir y lo pesado abajo. Se carga así:

```json
{ "partnerKind": "customer", "partnerCode": "CLI-48IN", "palletTypeCode": "GMA-48X40",
  "maxHeightCm": 135.9, "maxWeightKg": 455, "allowMixedItems": true }
```

---

## 5. Usuarios, roles y permisos

![Roles y permisos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/roles.png?raw=true)

### 5.1 Roles

```mermaid
flowchart TD
  A(["Roles y permisos"]) --> B{"¿Nuevo o copia?"}
  B -->|Nuevo rol| C["Marcar permisos por proceso"]
  B -->|Copiar como…| C
  C --> D["Guardar rol"]
  D --> E{"¿Protecciones?"}
  E -->|toca el rol admin o usa * sin ser admin| X1["Se rechaza"]
  E -->|dejaría sin administrador activo| X2["Se rechaza"]
  E -->|bien| F(["Rol guardado"])
  F -.->|archivar con usuarios| X3["Se rechaza: quítale los usuarios"]
```

Roles base: `admin` (todo), `supervisor`, `operator`, `yard` (caseta y
patiero), `auditor` (ve todo, no cambia nada) e `integration` (sistemas
externos).

**Administración → Roles y permisos:**
1. **Nuevo rol** o **Copiar como…** a partir de uno existente ("Supervisión
   turno noche" a partir de "Supervisión").
2. Marca permisos agrupados por proceso (entradas, inventario, salidas, patio,
   devoluciones...). "Todo el proceso" guarda el comodín (`pick.*`) e incluye
   lo que se agregue después.
3. **Guardar rol** (`role.upsert`). La pantalla lista quién tiene cada rol.

Protecciones: no se puede dejar a la organización sin un administrador activo,
no se archiva un rol con usuarios (`role.archive`) y solo un administrador
toca el rol `admin` o crea roles con `*`. El catálogo de permisos sale de
`view.permission_catalog`.

### 5.2 Usuarios

```mermaid
flowchart LR
  A(["user.create: usuario, nombre,<br/>contraseña temporal, roles"]) --> B["Alcance: 5.3"]
  B --> C["Primer ingreso: cambia la contraseña"]
  C --> D{"¿Su rol exige segundo factor?"}
  D -->|sí| E["Lo activa en Perfil"]
  D -->|no| F(["Opera"])
  E --> F
  F -.->|olvidó la contraseña| G["user.reset_password"]
  F -.->|congelado por seguridad| H["user.unfreeze"]
  F -.->|se va| I["user.archive"]
```

`user.create`: usuario (minúsculas, número, punto, guion, arroba), nombre,
contraseña de al menos 10 caracteres, roles y alcance. Por defecto la
contraseña es temporal y se pide cambiarla al entrar. Otros comandos:
`user.set_roles`, `user.reset_password`, `user.archive`, `user.unfreeze`.

### 5.3 Alcance por almacén y por dueño

```mermaid
flowchart LR
  A(["user.set_scope"]) --> B{"¿Todos los almacenes?"}
  B -->|no| C["Lista de almacenes"]
  B -->|sí| D
  C --> D{"¿Todos los dueños?"}
  D -->|no| E["Lista de dueños"]
  D -->|sí| F
  E --> F(["Solo ve y opera lo de su alcance:<br/>inventario, pedidos, reportes, cobro"])
```

En el alta o con `user.set_scope`:
- `warehouseCodes` + `allWarehouses`: qué almacenes ve y opera.
- `ownerCodes` + `allOwners`: qué dueños (clientes 3PL) ve y opera.

Un usuario con alcance limitado no ve inventario, pedidos, reportes ni cobro
de otros dueños, y solo crea reglas propias de su almacén o dueño.

```json
{ "username": "ana.cliente1", "warehouseCodes": ["3PL"], "ownerCodes": ["CLIENTE1"], "allOwners": false }
```

### 5.4 Segundo factor (MFA)

```mermaid
flowchart TD
  A(["Entrar"]) --> B{"¿Rol en security.mfa_required_roles?"}
  B -->|sí y sin MFA| C["Perfil: activarlo antes de seguir"]
  B -->|no| D(["Opera"])
  C --> D
  A -.->|5 intentos fallidos| E["Bloqueado 15 minutos<br/>y alerta en Seguridad"]
  D -.->|cambiar el segundo factor| F["Pide el código actual"]
  D -.->|aprobar algo destructivo| G{"¿Entró con MFA?"}
  G -->|no| H["No puede aprobar"]
  G -->|sí| I(["Aprueba"])
```

- Obligatorio para los roles en `security.mfa_required_roles` (por defecto
  `["admin", "*"]`; `"*"` es cualquier rol con todos los permisos, aunque lo
  hayas llamado distinto). Recomendado: agrega `supervisor`.
- Para cambiar un segundo factor que ya funciona hay que escribir el código
  actual: una sesión robada no puede reemplazarlo.
- Cada quien lo activa en **Perfil** (`me.mfa_begin` y `me.mfa_confirm`).
  Un código no se acepta dos veces.
- Cinco intentos fallidos bloquean al usuario 15 minutos y generan alerta.

### 5.4.1 Alertas de actividad anormal

```mermaid
flowchart LR
  A(["Cada minuto"]) --> B["Cuenta los últimos 15 min:<br/>ajustes, archivados, permisos,<br/>exportaciones, entradas fallidas"]
  B --> C{"¿Pasa su umbral?"}
  C -->|no| A
  C -->|sí| D["Alerta en Seguridad y<br/>evento security.anomaly"]
  D --> E["Webhook a correo o chat<br/>fuera del servidor"]
  D --> F(["Revisar y resolver con nota"])
```

Cada minuto el sistema cuenta, en los últimos 15 minutos, cuántos ajustes,
archivados, cambios de permisos, exportaciones de reportes e intentos de
entrada fallidos hubo en la organización. Si alguno pasa su umbral, aparece
una alerta en **Seguridad** que dice cuántos fueron y quién hizo más, y sale
el evento `security.anomaly` para los webhooks suscritos (conviene mandarlo a
un correo o chat fuera del servidor). Ajusta los umbrales a tu operación: un
cierre de inventario anual hace muchos ajustes legítimos; súbelo ese día o
resuelve la alerta con una nota. La consulta `view.security_activity` muestra
los conteos actuales contra sus umbrales.

**Duración de la sesión.** `security.session_hours` (1 a 24 horas, por
defecto 12) fija cuánto dura una sesión desde que se entra o se extiende, y
`security.session_warning_minutes` (por defecto 5) cuántos minutos antes
aparece el aviso con "Seguir conectado". Cada persona puede pedir más aviso en
Mi perfil → Accesibilidad. Ninguna sesión pasa de 7 días aunque se extienda.
Detalle en el [manual de accesibilidad](../accesibilidad.md).

### 5.5 Llaves de API

```mermaid
flowchart LR
  A(["apikey.create: permisos mínimos,<br/>almacén y vencimiento"]) --> B["Se muestra una sola vez"]
  B --> C(["El sistema externo la usa"])
  C -.->|cambio programado| D["apikey.rotate: la anterior<br/>sigue unas horas"]
  D --> C
  C -.->|filtrada| E(["apikey.revoke: se corta al instante"])
```

Para sistemas externos: `apikey.create` con permisos mínimos (no acepta `*`
para quien no es admin), almacén opcional y vencimiento (365 días por
defecto). La llave se muestra **una sola vez**. `apikey.rotate` crea una nueva
y deja la anterior viva unas horas; `apikey.revoke` la corta de inmediato.

### 5.6 Vistas de tabla por rol

```mermaid
flowchart LR
  A(["Acomodar la tabla"]) --> B["Guardar como… → Para: todo el rol"]
  B --> C{"¿Tienes view_pref.role_default?"}
  C -->|no| X["Se rechaza: pide el permiso"]
  C -->|sí| D["Marcar: que sea la que<br/>se abre para el rol"]
  D --> E(["Se abre a todo el rol;<br/>cada quien puede tener la suya"])
```

Cada persona puede guardar vistas de las tablas de la app (columnas visibles y
su orden, filtros, búsqueda y orden; ver el manual de usuario, sección 4.1).
Administración puede además preparar vistas **para un rol** y marcar una como
la que se abre al entrar:

1. Abre la tabla (por ejemplo **Pedidos**) y acomódala: **Columnas**,
   **Filtros**, clic en el título para ordenar.
2. **Guardar como…** → nombre → **Para: Todo el rol …** → marca *Que sea la que
   se abre para el rol* → **Guardar vista**.
3. Todas las personas con ese rol la ven en **Vista → Del rol** y se les abre
   al entrar. Cada quien puede sobreescribirla **para sí** (guardando una
   propia como inicial); la del rol no cambia.

Orden al entrar a una tabla: la inicial de la persona → la inicial de alguno de
sus roles (el primero por código) → la tabla como viene.

| Comando / consulta | Para qué | Permiso |
|---|---|---|
| `view_pref.save` | Guarda o cambia una vista. Con `roleCode` es del rol; con `isDefault` es la inicial. | `me.view_pref` (todos los roles con `me.*`); para `roleCode` además `view_pref.role_default` |
| `view_pref.archive` | Archiva una vista (no se borra). Las del rol solo las archiva quien tiene `view_pref.role_default`. | `me.view_pref` |
| `view.view_prefs` | Las vistas de la persona y de sus roles, y cuál se abre por tabla. | `me.view` |

El permiso `view_pref.role_default` lo tiene `admin` (por `*`). Para que una
supervisión prepare vistas de su equipo, agrégalo a su rol en **Roles y
permisos**. Cada guardado y archivado queda en la auditoría; cada tabla admite
hasta 30 vistas por persona o rol.

```json
{ "viewKey": "pedidos", "name": "Urgentes del día", "roleCode": "supervisor", "isDefault": true,
  "config": { "order": ["order_number", "status", "lines"], "hidden": ["created_at"],
              "filters": { "status": "released" }, "search": "", "sort": { "col": "priority", "dir": 1 } } }
```

### 5.7 Idioma de la plataforma y de cada persona

```mermaid
flowchart TD
  A(["¿En qué idioma se muestra la pantalla?"]) --> B{"¿La persona tiene<br/>idioma en su cuenta?"}
  B -->|sí| Z(["Ese gana"])
  B -->|no| C{"¿La organización tiene<br/>ajuste ui.language?"}
  C -->|sí| Z
  C -->|no| D{"¿La instalación<br/>trae idioma?"}
  D -->|sí| Z
  D -->|no| E(["Español de México"])
  B -.->|bloqueado por administración| X["La persona no lo puede cambiar"]
```

La app se usa en seis lenguas, con nueve opciones: `es-MX` (español de
México), `es-419` (español de Latinoamérica), `en`, `en-GB`, `zh-CN`, `ja`,
`pt-BR`, `pt-PT` y `de`. Gana el idioma más específico, en este orden:

1. **El de la persona.** Lo elige en la pantalla de entrada, en el selector al
   final del menú o en **Mi perfil → Idioma**; en la pistola por SSH, con F7
   (o Ctrl-G). Se guarda en su cuenta y la sigue a cualquier equipo: otro
   navegador, otro celular o una pistola compartida, que al entrar toma el
   idioma de quien entró y no hereda el de la persona anterior. Lo que eligió
   en la pantalla de entrada antes de entrar se guarda en su cuenta al entrar.
2. **El de la plataforma**, que fija administración para quien no ha elegido
   idioma.
3. **El de la instalación**: `VITE_IDIOMA` al construir la web,
   `TERMINAL_IDIOMA` en las pistolas por SSH e `IDIOMA_POR_DEFECTO` en el
   servidor.
4. **Español de México**, si no hay ninguno de los anteriores.

Antes de entrar todavía no hay cuenta: cuenta lo que se eligió en ese equipo y
después el idioma de la instalación. La app no adivina el idioma por el
navegador.

**Idioma de la plataforma.** En **Administración → Ajustes**, el bloque
**Idioma** está arriba de la página. Elige el idioma por defecto: se guarda
como el ajuste `ui.language` a nivel organización (es el mismo que puedes fijar
con `setting.set`). Para volver al idioma de la instalación, quítalo con
`setting.clear`. Necesitas el permiso `setting.set`. Solo aplica a quien no ha
elegido idioma.

**Idioma de una persona.** En el mismo bloque, en **Idioma de una persona**:

1. Elige a la persona y el idioma. **Que siga el de la plataforma** le quita el
   idioma que tenga.
2. Si no quieres que lo cambie, marca **No dejar que lo cambie**. La persona
   verá el selector de idioma desactivado con el aviso de que administración
   fijó su idioma, y la pistola le avisará cuando presione F7.
3. Guarda. Sin bloqueo, la persona puede cambiar su idioma después.

Lo mismo por comando, con `user.set_language` (`null` en `idioma` = que siga el
de la plataforma):

```json
{ "username": "ana.cliente1", "idioma": "en", "bloquear": true }
```

| Comando | Para qué | Permiso |
|---|---|---|
| `me.set_language` | La persona guarda su idioma en su cuenta. Se rechaza si administración lo bloqueó. | `me.set_language` (incluido en `me.*`) |
| `user.set_language` | Fija el idioma de una persona y, si quieres, lo bloquea. | `user.set_language`: lo tiene el rol de fábrica `admin`; `supervisor` no |
| `setting.set` y `setting.clear` con `ui.language` | Fija o quita el idioma por defecto de la plataforma. | `setting.set` |

Para que una supervisión fije el idioma de su equipo, agrega
`user.set_language` a su rol en **Roles y permisos**. Cada cambio de idioma
queda en la auditoría. Lo que se guarda (auditoría, eventos) sigue en español,
y el texto fijo de las etiquetas ZPL sale en el idioma de la instalación, no en
el de la persona.

---

## 6. Aprobaciones y cuatro ojos

```mermaid
flowchart TD
  A(["Comando que pide aprobación"]) --> B["Solicitud en Aprobaciones;<br/>no se ejecuta todavía"]
  B --> C{"¿Quién decide?"}
  C -->|quien lo pidió| X1["No se permite"]
  C -->|otra persona con permiso| D{"¿Es destructivo o de nivel 2?"}
  D -->|sí, sin MFA o sin<br/>approval.high_value| X2["No puede aprobar"]
  D -->|no, o cumple| E{"Decisión"}
  E -->|Aprobar| F(["Se ejecuta tal como se pidió"])
  E -->|Rechazar con motivo| G(["No pasa nada; queda en la auditoría"])
```

![Aprobaciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true)

Las acciones grandes o sensibles no se ejecutan al pedirlas: crean una
solicitud en **Operación → Aprobaciones**. Cuando otra persona la aprueba
(`approval.decide`), el comando se ejecuta en ese momento, tal como se pidió.
**Nadie aprueba lo suyo.**

| Qué pide aprobación | Cuándo | Se ajusta con |
|---|---|---|
| Ajuste de inventario | Arriba del umbral en unidades o valor | `inventory.adjust_approval_threshold_units` (50), `..._value` (10,000) |
| Ajuste grande (nivel 2) | Arriba del segundo umbral: aprueba alguien con `approval.high_value` | `inventory.high_approval_threshold_units` (500), `..._value` (100,000) |
| Corrección de un error de captura | Fuera de la ventana | `inventory.correction_window_hours` (12) |
| Diferencias de conteo | Por cantidad o valor | mismos umbrales |
| Archivar muchos registros | Desde N a la vez | `security.bulk_archive_threshold` (20) |
| Cambio de dueño, destrucción, archivar dueño | Siempre | — |
| Carga de inventario inicial y reversa de una migración | Siempre | — |
| Cierre parcial o reapertura de una carga; cancelar una carga con algo arriba | Siempre | — |
| Activar una regla propia que bloquea, pide aprobación o pide un dato | Por defecto | `rules.activation_requires_approval` |
| Regla propia con acción "pedir aprobación" | Cuando la regla se cumple | la regla |
| Motivo de ajuste marcado "requiere aprobación" | Siempre que se use ese motivo | `inventory.reason_set` |

Otras reglas de cuatro ojos que no pasan por Aprobaciones pero exigen otra
persona: liberar una retención o un lote (`inventory.release_requires_other_person`),
liberar de cuarentena por calidad, regresar a disponible lo que alguien
bloqueó, y el reconteo (`count.recount_by_other_person`).

---

## 7. Ajustes multinivel

```mermaid
flowchart TD
  A(["¿Qué valor usa este ajuste?"]) --> B{"Artículo en este almacén"}
  B -->|tiene valor| Z(["Ese gana"])
  B -->|no| C{"Artículo"}
  C -->|tiene valor| Z
  C -->|no| D{"Clase y sus padres"}
  D -->|tiene valor| Z
  D -->|no| E{"Familia"}
  E -->|tiene valor| Z
  E -->|no| F{"Ubicación, tipo de<br/>ubicación, zona"}
  F -->|tiene valor| Z
  F -->|no| G{"Dueño, almacén,<br/>organización"}
  G -->|tiene valor| Z
  G -->|no| H(["Valor por defecto"])
```

![Ajustes](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ajustes.png?raw=true)

Cada regla ajustable del sistema es un **ajuste** con un valor por defecto que
se puede fijar en varios niveles. Al decidir, gana **el nivel más específico
que tenga valor**, en este orden:

1. **Artículo en este almacén** (`item_warehouse`)
2. **Artículo** (`item`), que es también artículo-dueño
3. **Clase** del artículo y luego sus clases padre (`item_class`)
4. **Familia**: subfamilia → familia → departamento (`item_family`)
5. **Ubicación** (`location`)
6. **Tipo de ubicación** (`location_type`)
7. **Zona** (`zone`)
8. **Dueño** (`owner`)
9. **Almacén** (`warehouse`)
10. **Organización** (`org`)
11. Valor por defecto

No todos los ajustes admiten todos los niveles: cada uno dice los suyos (la
familia vale donde vale la clase; artículo-almacén, donde valen artículo y
almacén).

### 7.1 Ver de dónde sale un valor

1. **Administración → Ajustes**. Arriba eliges el almacén.
2. Escribe un SKU y, si quieres, una ubicación en "Ver para el artículo" y "y
   la ubicación".
3. La tabla muestra cada ajuste con su valor vigente y la columna **origen**
   (de qué nivel salió: `item_class`, `warehouse`, `default`...).

### 7.2 Cambiar un valor

```mermaid
flowchart LR
  A(["Ajustes → Cambiar"]) --> B["Nivel y código"]
  B --> C["Valor en JSON"]
  C --> D["Ensayar"]
  D --> E{"¿Válido?"}
  E -->|valor inválido o nivel<br/>que no admite| F["Se rechaza con el motivo"]
  F --> B
  E -->|sí| G(["Guardar: queda en la auditoría"])
  G -.->|quitarlo| H["setting.clear: vuelve a heredar, 7.3"]
  G -.->|deshacer| I["setting.revert, 7.4"]
```

1. En la fila del ajuste, **Cambiar**.
2. Elige el **Nivel** y el **código** del nivel (código de clase, de zona, SKU...).
   Para zona y ubicación se toma el almacén elegido arriba.
3. Escribe el valor en JSON: un número (`90`), texto entre comillas
   (`"FEFO"`), `true`/`false`, lista (`["GEN","CUA"]`) u objeto
   (`{"min": 2, "max": 8}`).
4. **Ensayar (no guarda)** lo valida sin guardar; **Guardar** lo aplica
   (`setting.set`). Un valor inválido se rechaza con el motivo, y un nivel que
   el ajuste no admite también ("no se configura a nivel zone").

Ejemplo de la demo: la tienda mixta usa FIFO, pero su clase "Perecederos" usa
FEFO con vida mínima de 3 días:

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "value": "FIFO" }
{ "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": "FEFO" }
{ "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": 3 }
```

(En la demo, el código de cada clase lleva el del almacén al frente:
`MIX-PEREC`.)

Ejemplo de artículo-almacén: el mismo SKU sale en FEFO en el CEDIS que surte
tiendas y en FIFO en la bodega de refacciones. Nivel `item_warehouse`, código =
el SKU (el almacén es el que tienes elegido).

### 7.3 Quitar un valor para volver a heredar

`setting.clear` con la clave, el nivel y el código: el nivel deja de tener
valor y hereda del de arriba.

### 7.4 Historial y regreso a un valor anterior

```mermaid
flowchart LR
  A(["view.setting_history"]) --> B["Elegir el cambio por su número"]
  B --> C["setting.revert"]
  C --> D{"¿Antes heredaba?"}
  D -->|sí| E(["Vuelve a heredar"])
  D -->|no| F(["Vuelve el valor anterior"])
```

Cada cambio queda en la auditoría con el valor de antes y el de después.

1. **Comandos → `view.setting_history`** con `key`, `scopeKind` y
   `scopeCode`: lista quién, cuándo, valor anterior y nuevo, con su número
   (`id`).
2. **Comandos → `setting.revert`** con los mismos datos y `auditId` = el número
   del cambio que quieres deshacer. Regresa el valor que había antes de ese
   cambio; si antes heredaba, vuelve a heredar. El regreso también queda
   auditado.

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "auditId": 1842 }
```

### 7.5 Ajustes más usados, por proceso

La lista completa (con su descripción y niveles) está en la
pantalla. Estos son los que casi todo almacén revisa en el arranque:

| Proceso | Ajuste | Por defecto |
|---|---|---|
| Recepción | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` | 0, `approve` |
| | `inbound.unexpected_item_action`, `inbound.unknown_item_location` | `reject`, — |
| | `inbound.receive_to_quarantine`, `inbound.qa_inspection` | no, sin inspección |
| | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` | 0, `reject` |
| | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` | no, —, `reject` |
| | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` | `warn`, 30 |
| Acomodo | `inbound.putaway_strategy` | `["fixed_location","consolidate","empty_location"]` |
| | `inbound.putaway_zone_codes`, `inbound.putaway_abc_zones` | — |
| | `inbound.putaway_ergonomics`, `inbound.putaway_golden_zone_cm`, `inbound.putaway_bulky_m3` | sí, 70–140 cm, 0.5 m³ |
| | `inbound.putaway_fill_preference`, `inbound.putaway_two_step`, `inbound.putaway_overflow_location` | `sequence`, no, — |
| Ubicaciones | `location.heavy_item_kg`, `location.heavy_max_floor_height_cm` | 23 kg, 0 (sin tope) |
| | `location.pick_forbid_mixed_expiry`, `location.enforce_storage_groups`, `location.enforce_temperature_class` | no, sí, sí |
| Surtido | `outbound.allocation_strategy` (`FIFO`, `FEFO`, `LIFO`, `FMFO`, `LOT`) | `FIFO` |
| | `outbound.min_remaining_shelf_life_days`, `outbound.allow_lot_swap` | 0, sí |
| | `outbound.over_pick_tolerance_pct`, `outbound.shortage_action`, `outbound.allow_substitution` | 0, `ship_partial`, no |
| Empaque | `outbound.require_packing`, `outbound.pack_scan_each`, `outbound.pack_weight_check`, `outbound.pack_weight_tolerance_pct` | no, no, `block`, 5% |
| Inventario | `count.recount_tolerance_units`, `count.recount_by_other_person`, `count.event_triggers` | 0, sí, los cuatro eventos |
| | `inventory.require_reason_catalog`, `inventory.unit_cost` | no, 0 |
| Devoluciones | `returns.window_days`, `returns.rma_valid_days`, `returns.inspection_required`, `returns.restock_opened` | 30, 30, sí, sí |
| Carga | `load.require_seal`, `load.seal_pattern`, `load.capacity_rule`, `load.stop_sequence_rule` | sí, `^[A-Z0-9-]{4,20}$`, `block`, `warn` |
| Seguridad | `security.mfa_required_roles`, `security.bulk_archive_threshold` | `["admin", "*"]`, 20 |
| Alertas de actividad anormal | `security.anomaly_window_minutes`, `security.anomaly_max_adjustments`, `security.anomaly_max_archives`, `security.anomaly_max_permission_changes`, `security.anomaly_max_exports`, `security.anomaly_max_failed_logins` | 15 min, 40, 20, 10, 15, 20 (0 apaga cada una) |
| Reglas propias | `rules.enabled`, `rules.activation_requires_approval`, `rules.eval_budget_ms` | sí, sí, 300 ms |
| Pistola RF | `ui.rf_speed` (atajos: qué pasos se saltan solos; ver 12.3) | todos prendidos salvo `skipPrefilledQty` (solo en Acomodar) |

---

## 8. Reglas de almacenaje

![Matriz de compatibilidad](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

Las reglas de almacenaje deciden **qué puede guardarse junto a qué**, **en qué
parte de una ubicación**, **a qué distancia**, **en qué orden se acomoda** y
**en qué orden sale**. Se validan en cada movimiento (recibir, acomodar,
mover, surtir, reabastecer, devolver, importar) y el sugeridor de acomodo usa
las mismas funciones, así que no sugiere lo que después rechazaría.

### 8.1 Segregación: la matriz de compatibilidad

```mermaid
flowchart TD
  A(["Fijar regla entre dos grupos"]) --> B["Separación: misma ubicación,<br/>contiguas, pasillo, zona o abajo"]
  B --> C["Alcance: organización,<br/>almacén o zona"]
  C --> D["Guardar"]
  D --> E{"¿Ya hay inventario<br/>que la viola?"}
  E -->|sí| F["Aviso e Inventario fuera de<br/>regla para separarlo"]
  E -->|no| G
  F --> G(["Cada movimiento se valida<br/>con la regla más específica"])
```

**Reglas de almacenaje → pestaña Compatibilidad → Fijar una regla**
(`storage_group.rule_set`). Para cada par de grupos eliges:

| Separación | Significa |
|---|---|
| `none` | Permitido (sirve para que una zona o almacén anule una regla general) |
| `location` | No en la misma ubicación (cada compartimento cuenta aparte) |
| `adjacent` | Ni en contiguas: misma columna del rack (arriba y abajo, por goteo), bahías vecinas del mismo nivel y compartimentos hermanos |
| `aisle` | No en el mismo pasillo |
| `zone` | No en la misma zona (sala, cámara, nave) |
| `below` | A siempre abajo de B en la misma columna |

La regla puede ser de toda la organización, de un almacén (`warehouseCode`) o
de una zona (`zoneCode`); gana la más específica. Al guardar, la pantalla
avisa lo que **ya está guardado** y viola la regla; la sección **Inventario
fuera de regla** (`view.storage_conflicts`) lo lista para separarlo.

Base para decidir (detalle y fuentes en `docs/procesos/reglas-almacenaje.md`):

| Mercancía | Se separa de | Nivel sugerido | Fuente |
|---|---|---|---|
| Alimentos | Limpieza y químicos | `zone`, mínimo `adjacent` | NOM-251-SSA1-2009, 5.4.2 |
| Crudo de origen animal | Listo para comer | `below` | Food Code (FDA) |
| Seco | Húmedo | `location` o compartimentos | NOM-251 5.4.1 y 5.4.4; práctica de inocuidad |
| Alérgeno líquido | Lo que no tiene ese alérgeno | `below` | GCCA |
| Oxidantes (5.1) | Inflamables | `zone` | Safe Work Australia |
| Ácidos | Bases | `location` | Safe Work Australia |
| Aerosoles nivel 2 y 3 | Resto | zona "solo aerosoles" | NYC Fire Code cap. 28 |
| Medicamento en cuarentena o rechazado | Vendible | estado + zona "solo cuarentena" | OMS TRS 1025 anexo 7 |

### 8.2 Restricciones del lugar

En la misma pestaña (`storage_group.restrict`): una zona o ubicación "solo
acepta" (`only`) ciertos grupos o "no acepta" (`deny`) otros. Ejemplos: el lado
seco de la repisa solo acepta "Seco"; la zona de alimentos no acepta
"Químico". `storage_group.unrestrict` lo quita.

### 8.3 Acomodo

```mermaid
flowchart TD
  A(["Línea recibida"]) --> B["Estrategias en orden: slot fijo,<br/>consolidar, lote, vacía, cualquiera"]
  B --> C["Zonas preferidas, ABC<br/>y ergonomía"]
  C --> D["Reglas propias de acomodo"]
  D --> E{"¿Hay ubicación que pase<br/>todas las reglas duras?"}
  E -->|sí| F(["Tarea de acomodo con<br/>la ubicación sugerida"])
  E -->|no| G{"¿Hay desborde configurado?"}
  G -->|sí| H(["Sugiere el desborde y abre<br/>un aviso para el supervisor"])
  G -->|no| I(["Tarea sin destino y aviso<br/>al supervisor"])
  F -.->|dos pasos| J["Primero a preparación,<br/>luego a su lugar"]
```

Ajustes (sección 7) que deciden a dónde se sugiere llevar lo recibido:

1. **Estrategias en orden** (`inbound.putaway_strategy`): `fixed_location`
   (su slot), `consolidate` (donde ya hay del mismo artículo),
   `consolidate_lot` (donde ya hay del mismo lote), `empty_location`,
   `any_location`.
2. **Zonas preferidas** por artículo, clase o dueño (`inbound.putaway_zone_codes`)
   y por grupo (zonas preferidas del grupo).
3. **ABC por zona** (`inbound.putaway_abc_zones`).
4. **Ergonomía** (`inbound.putaway_ergonomics`): pesados (≥
   `location.heavy_item_kg`, 23 kg) a lo más bajo; voluminosos (≥ 0.5 m³) a
   piso; clase A a la zona de oro (70 a 140 cm del piso, de la cintura a los
   hombros).
5. **Pesados nunca arriba de X cm o del nivel N**
   (`location.heavy_max_floor_height_cm`, `location.heavy_max_level`) y las
   demás normas de seguridad (sección 2.11): el acomodo nunca sugiere una
   ubicación que las rompa y cuenta lo que ya va en camino a cada ubicación
   (acomodos sugeridos sin confirmar).
6. **Llenado** (`inbound.putaway_fill_preference`): primero las parcialmente
   llenas o primero las vacías.
7. **Desborde y dos pasos**: `inbound.putaway_overflow_location`,
   `inbound.putaway_two_step` con `inbound.putaway_staging_location`.

Para ver qué sugeriría el sistema sin mover nada: `view.putaway_preview`.

### 8.4 Rotación

```mermaid
flowchart TD
  A(["Asignar un pedido"]) --> B["Estrategia: FIFO, FEFO,<br/>LIFO, FMFO o LOT"]
  B --> C["Vida mínima: la más exigente<br/>entre ajuste y cliente"]
  C --> D["Se saltan lotes retenidos<br/>y los que no cumplen"]
  D --> E(["Lote asignado"])
  E -.->|surtir otro lote| F{"¿Tiene pick.rotation_override?"}
  F -->|no| G["Se rechaza"]
  F -->|sí| H(["Acepta con motivo y<br/>queda en la bitácora"])
```

`outbound.allocation_strategy`: **FIFO** (fecha de recepción), **FEFO**
(caducidad), **LIFO** (recepción más reciente), **FMFO** (fecha de
fabricación) y **LOT** (código de lote ascendente). Por cliente:
`customer.rotation_set` (estrategia, días y % mínimo de vida; gana la vida
mínima más exigente entre ajuste y cliente).

Surtir fuera de rotación: el sistema lo rechaza; un supervisor con el permiso
`pick.rotation_override` lo acepta con motivo, o reasigna antes con
`allocation.force_lot`. Nunca se saltan lotes retenidos, la vida mínima ni el
lote que pidió el cliente. La bitácora `view.rotation_overrides` dice quién,
cuándo, qué lote tocaba y cuál se tomó.

### 8.5 Ejemplo completo: tienda mixta de perecederos y no perecederos

Una tienda de conveniencia o la bodega de un centro comercial guarda en el mismo
rack abarrotes, lácteos y limpieza.

1. Grupos: `SECO` (moisture), `HUMEDO` (moisture), `QUIMICO` (chemical),
   `ALIMENTO` (food_safety).
2. Asignar: `ALIMENTO` a la familia Abarrotes y a la clase Lácteos; `SECO` a
   la familia Abarrotes; `HUMEDO` a Lácteos; `QUIMICO` a la familia Limpieza.
   El jitomate (en Abarrotes) se quita `SECO` y se le pone `HUMEDO`.
3. Reglas: `QUIMICO` ↔ `ALIMENTO` = `adjacent` en el almacén (ni en la misma
   columna, por goteo); `SECO` ↔ `HUMEDO` = `location`.
4. La repisa R-01 se divide en `S:SECO, H:HUMEDO`.
5. Rotación: FIFO en el almacén, FEFO con 3 días mínimos en la clase de
   perecederos (sección 7.2).

Resultado en piso: mover el cloro a una repisa que está arriba del arroz se
rechaza con el nombre de la regla; en otro rack sin alimentos pasa.

---

## 9. Reglas propias

![Reglas propias](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true)

Cada almacén tiene reglas que ningún sistema trae de fábrica: "el cloro nunca
arriba del arroz", "a la cadena X solo le mandamos lotes con 60 días de vida",
"el controlado se escanea dos veces". almacen-abierto te deja **agregarlas sin
programar**, probarlas contra tus datos antes de activarlas y regresar a una
versión anterior.

Lo que una regla propia **no** puede hacer, aunque se configure mal: saltarse
las reglas del núcleo, ver o tocar otra organización u otro dueño, borrar
datos, impedir un conteo o la corrección de un error humano, ni colgar el
sistema (no hay código ni expresiones; hay límites de tamaño y de tiempo).

### 9.1 ¿Regla propia, ajuste o regla del núcleo?

| Necesito… | Usa |
|---|---|
| Cambiar un valor que ya existe (FEFO en vez de FIFO, tolerancia, días de vida) para un artículo, clase, dueño o almacén | **Ajustes** (sección 7) |
| Una restricción física estándar (temperatura, peligrosos, capacidad, mezclas, slot, bloqueos) | **Ubicaciones** y maestro de artículo: la valida el núcleo |
| Qué se guarda junto a qué | **Reglas de almacenaje** (sección 8) |
| Algo propio que combina datos ("cliente X solo FEFO con 60 días", "ajustes de más de 20 piezas con aprobación", "segundo escaneo en controlados") | **Reglas propias** (esta sección) |
| Algo que el lenguaje no alcanza (contar, sumar, comparar dos campos) | **Regla en código** (9.11) |

### 9.2 Las piezas de una regla

**Cuándo se revisa (punto de enganche):**

| Punto | Código | Se revisa… | Qué puede hacer |
|---|---|---|---|
| Movimiento hacia una ubicación | `location.validate` | en cada movimiento que entra a una ubicación | bloquear, pedir aprobación, pedir un dato, advertir, permitir |
| Sugerencia de acomodo | `putaway.suggest` | al sugerir a dónde llevar lo recibido | preferir o excluir zonas, niveles, tipos, usos, pasillos o ubicaciones |
| Orden de asignación al surtir | `allocation.order` | al asignar inventario a un pedido | rotación (FIFO, FEFO, LIFO), días mínimos, preferir o excluir ubicaciones |
| Al recibir | `receive.validate` | recepción, devoluciones, traspasos | bloquear, aprobación, dato, advertir, permitir |
| Al surtir | `pick.validate` | al confirmar un surtido | igual |
| Al empacar | `pack.validate` | al meter, cerrar o terminar cajas | igual |
| Al embarcar | `ship.validate` | al cerrar o embarcar cargas y pedidos | igual |
| Al ajustar | `adjust.validate` | ajustes, cambios de estado o de dueño | igual |
| Asignación de tareas | `task.assign` | al crearse una tarea | prioridad, reservarla a un rol, mandarla a una zona |

**Condiciones ("Si…")**: cada una compara un campo con un valor; pides que se
cumplan *todas* o *cualquiera*. Sin condiciones, la regla aplica siempre.
Campos disponibles (según el punto):
- Artículo: `item.sku`, `item.description`, `item.class`, `item.classes`
  (clase y sus padres), `item.family`, `item.groups`,
  `item.temperature_class`, `item.hazard_class`, `item.controlled`,
  `item.lot_controlled`, `item.serial_controlled`, `item.weight_kg`,
  `item.volume_m3`, `item.base_uom`, `item.barcodes`, `item.codes`, y cualquier
  atributo propio `item.attr.<nombre>`.
- Lote: `lot.code`, `lot.expiry_date`, `lot.days_left`, `lot.on_hold`.
- Ubicación: `location.code`, `.zone`, `.zone_kind`, `.role`, `.kind`,
  `.aisle`, `.level`, `.level_num`, `.temperature_class`, `.controlled`,
  `.hazmat_approved`, `.units`, `location.contents.skus`, `.classes`,
  `.owners`, `.hazard_classes`, y **lo que hay abajo y arriba** en el mismo
  pasillo y rack: `location.below.classes`, `location.above.classes`.
- Origen (`from_location.code`, `.zone`, `.role`), `movement.type`,
  `movement.status`.
- Pedido (`order.number`, `.priority`, `.customer`, `.carrier`,
  `.ship_date`), tarea (`task.kind`, `task.priority`), `owner.code`,
  `warehouse.code`, `qty`, `time.hour`, `time.weekday` (1 lunes … 7 domingo),
  `time.date`, `actor.roles`, `actor.kind`, `command.name`, datos del comando
  (`input.<campo>`) y datos extra pedidos por una regla (`data.<nombre>`).

**Operadores**: igual / distinto (`eq`, `neq`), alguno de / ninguno de (`in`,
`not_in`), mayor / menor / entre (`gt`, `gte`, `lt`, `lte`, `between`),
contiene / no contiene, empieza / termina con, tiene alguno de / ninguno de
(`intersects`, `not_intersects` para listas), tiene valor / no tiene
(`exists`, `not_exists`), vacía / no vacía. Los textos se comparan sin
importar mayúsculas. Si un dato no existe, las comparaciones "positivas" dan
falso y las "negativas" verdadero.

**Acciones ("Entonces…")**: `block`, `require_approval`, `warn`,
`require_field` (con `mustMatch` opcional), `allow`, `exclude_locations`,
`prefer_locations`, `rotation`, `min_days_left`, `set_priority`,
`assign_role`, `assign_zone`. Cada punto acepta solo las suyas. Los mensajes
pueden llevar campos entre llaves: `No cabe {item.sku} en {location.code}`.

**Aplica a**: toda la organización, un almacén, un dueño (cliente 3PL o
inquilino) o una zona. **Prioridad**: 1 se revisa primero. **Si la regla
falla al revisarse**: *ignorarla y seguir* (queda en el historial) o *detener
por seguridad*.

### 9.3 Crear una regla paso a paso

Ciclo de vida completo de una regla propia (9.3 a 9.6):

```mermaid
flowchart TD
  A(["Nueva regla o plantilla"]) --> B["Punto de enganche, Si… y Entonces…"]
  B --> C["Guardar como borrador:<br/>no hace nada"]
  C --> D{"¿Campos, operadores<br/>y acciones válidos?"}
  D -->|no| B
  D -->|sí| E["Simular contra tus datos: 9.4"]
  E --> F{"¿Afecta lo que esperabas?"}
  F -->|no| B
  F -->|sí| G["En prueba: solo avisa, 9.5"]
  G --> H{"¿Unos días sin sorpresas?"}
  H -->|no| B
  H -->|sí| I["Activar"]
  I --> J{"¿Bloquea, pide aprobación<br/>o pide un dato?"}
  J -->|sí| K["Otra persona aprueba la activación"]
  J -->|no| L(["Activa"])
  K --> L
  L -.->|Editar| M["Versión nueva con nota"]
  L -.->|Volver a una versión| N["rule.revert"]
  L -.->|Pausar o archivar| O["Se apaga sin perderse"]
```

1. **Administración → Reglas propias → Nueva regla**, o elige una de las
   **Plantillas listas para usar**.
2. Escribe código y nombre, y elige **Cuándo se revisa**.
3. En **Si…** agrega condiciones; en **Entonces…**, acciones. "Ver JSON"
   muestra exactamente lo que se guardará.
4. **Guardar como borrador** (`rule.create`). Un borrador no hace nada.

### 9.4 Simular

1. En la regla, **Simular** (`rule.simulate`). También puedes simular lo que
   tienes en el editor sin guardarlo.
2. Elige contra qué: últimos movimientos, comandos, recepciones, pedidos
   abiertos o tareas abiertas (hasta 500), y opcionalmente un **caso escrito a
   mano** (`item.classes = QUIM`, `location.below.classes = ALIM`).
3. La pantalla dice cuántos registros revisó, a cuántos afectaría, qué
   artículos y ubicaciones, y en asignación qué lote salía antes y cuál
   saldría con la regla. **No guarda nada**: todo se deshace al terminar.

```json
POST /api/commands/rule.simulate
{ "input": { "code": "CADENA-FEFO", "sample": { "source": "open_orders", "limit": 200 } } }
```

### 9.5 Probar en operación real

**Probar** (estado *en prueba*): la regla corre en piso pero solo avisa: "En
prueba, la regla X habría bloqueado: …". Revisa unos días el **Historial →
Lo que ha hecho**. Una regla en prueba nunca detiene nada.

### 9.6 Activar, cambiar, regresar, pausar

1. **Activar**. Si la regla bloquea, pide aprobación o pide un dato, otra
   persona debe aprobar la activación (ajuste
   `rules.activation_requires_approval`): aparece en **Aprobaciones**.
2. Para cambiarla: **Editar** → versión nueva con nota (`rule.update`).
3. Para regresar: **Historial → Versiones → Volver a esta** (`rule.revert`).
   Nada se borra: cada versión queda guardada.
4. **Pausar** la apaga sin perderla; **Archivar** la retira; **A borrador**
   la regresa para editarla con calma (`rule.set_status`).
5. Emergencia: `rules.enabled = false` en la organización apaga todas las
   reglas propias.

Modo avanzado: "Modo avanzado (JSON)" permite grupos anidados
(`{"all": [...]}`, `{"any": [...]}`, `{"not": {...}}`). El servidor rechaza al
guardar un campo inexistente, un operador que no sirve para ese campo, una
acción que no aplica en ese punto, un mensaje con un campo que no existe, más
de 6 niveles, más de 60 condiciones o más de 16 KB, y dice qué corregir.

### 9.7 Cómo se combinan varias reglas

```mermaid
flowchart TD
  A(["Un comando llega a un punto"]) --> B["Núcleo primero:<br/>sus reglas no se saltan"]
  B --> C["Reglas propias por prioridad"]
  C --> D{"¿Alguna dice Permitir?"}
  D -->|sí| E(["Se detienen las siguientes"])
  D -->|no| F{"Lo más severo gana"}
  F -->|bloquear| G(["No se hace"])
  F -->|pedir aprobación| H(["Pendiente en Aprobaciones"])
  F -->|pedir un dato| I["Pantalla con el dato o 422<br/>rule_needs_data por API"]
  I --> A
  F -->|advertir| J(["Se hace con aviso"])
  C -.->|la regla falla o tarda<br/>más de 300 ms| K["Se ignora o detiene,<br/>según su onError"]
```

- Se revisan por prioridad (1 primero; a igual prioridad, por código).
- En validaciones gana lo más severo: **bloquear** > **pedir aprobación** >
  **pedir un dato** > **advertir**, con el mensaje de la primera regla con esa
  severidad.
- **Permitir** detiene las siguientes: sirve para excepciones (prioridad 10
  "MUESTRAS-01 permite todo", prioridad 20 "lo frágil no va al piso").
- En acomodo y asignación las exclusiones se suman, las preferencias se
  aplican en orden, la rotación la fija la primera regla que la diga y de los
  días mínimos gana el más exigente.
- En tareas, la primera regla que fija prioridad, rol o zona gana.

**Pedir un dato extra**: `require_field` detiene el comando hasta que se
capture `data.<nombre>` o un campo del comando (`input.temperatureC`). En la
terminal RF aparece una pantalla con lo que pide; por API la respuesta es
`422` con `error.code = "rule_needs_data"` y se reenvía con
`"ruleData": {"segundo_escaneo": "..."}`. Con **Debe coincidir con**
`item.codes` se hace el doble escaneo.

**Seguridad del motor**: catálogo cerrado (sin código ni expresiones
regulares del usuario); 16 KB, 6 niveles, 60 condiciones, 10 acciones y 2,000
pasos por regla; tiempo máximo por punto `rules.eval_budget_ms` (300 ms);
corren después del núcleo; conteos, correcciones y anulaciones nunca se
bloquean. Permisos: `rule.create`, `rule.update`, `rule.set_status`,
`rule.revert`, `rule.simulate` (administración); `view.rules`, `view.rule`,
`view.rule_events`, `view.rule_catalog` (supervisión).

### 9.8 Plantillas incluidas

Se crean desde la pantalla o con `rule.create_from_template` (quedan como
borrador):

| Plantilla (`template`) | Punto | Parámetros | Nicho |
|---|---|---|---|
| `quimicos_sobre_alimentos` | Movimiento | `chemicalClass`, `foodClass` | Tienda mixta, abarrotes |
| `no_mezclar_clases` | Movimiento | `classA`, `classB` | Alimentos, plaza |
| `fragil_no_en_piso` | Movimiento | `attribute`, `floorLevel` | E-commerce, vidrio |
| `cliente_fefo_dias` | Asignación | `customerCode`, `minDays` | Alimentos, farmacia |
| `ajuste_mayor_supervisor` | Al ajustar | `units` | Todos |
| `ajustes_fuera_de_horario` | Al ajustar | `fromHour`, `toHour` | Todos |
| `controlado_doble_escaneo` | Al surtir | — | Farmacia |
| `temperatura_al_recibir` | Al recibir | — | Alimentos, farmacia |
| `pesado_niveles_bajos` | Acomodo | `weightKg`, `lowLevels`, `highLevels` | Refacciones, bebidas |
| `cliente_urgente` | Tareas | `customerCode`, `priority` | E-commerce 3PL |
| `controlado_solo_rol` | Tareas | `role` | Farmacia |

```json
{ "template": "cliente_fefo_dias", "code": "CADENA-FEFO",
  "params": { "customerCode": "CADENA1", "minDays": 60 },
  "scope": { "kind": "warehouse", "code": "ALI" } }
```

### 9.9 Ejemplo: tienda mixta (químicos nunca arriba de alimentos)

Clases `ALIM` (padre) con `ALIM-SEC` y `ALIM-HUM`; `QUIM` (blanqueador con
cloro de 1 L, desengrasante). Plantilla **Nada de químicos sobre alimentos**:

```json
{
  "when": { "any": [
    { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
               { "any": [ { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["ALIM"] } ] } ] },
    { "all": [ { "field": "item.classes", "op": "contains", "value": "ALIM" },
               { "any": [ { "field": "location.above.classes", "op": "intersects", "value": ["QUIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["QUIM"] } ] } ] }
  ] },
  "then": [ { "action": "block", "message": "Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}." } ]
}
```

Mover el cloro a A-01-02-01 (nivel 2) cuando en A-01-01-01 hay arroz se
rechaza; como `ALIM-SEC` es hija de `ALIM`, cubre todas las subclases.

### 9.10 Ejemplo: e-commerce 3PL (reglas de un solo cliente)

1. **Lo frágil no va en nivel de piso** con el atributo `fragil` del
   artículo:
   ```json
   { "when": { "all": [ { "field": "item.attr.fragil", "op": "eq", "value": true },
                        { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                        { "any": [ { "field": "location.level_num", "op": "lte", "value": 1 },
                                   { "field": "location.kind", "op": "eq", "value": "floor" } ] } ] },
     "then": [ { "action": "block", "message": "{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto." } ] }
   ```
2. **Tareas de un cliente urgente primero** (prioridad 5).
3. Regla con **Aplica a: un dueño**: "las cajas de la tienda X llevan
   tarjeta de regalo" → punto *Al empacar*, condición
   `command.name eq pack.close`, acción `require_field` `data.tarjeta_regalo`.
   Solo afecta a ese dueño.

Los ejemplos de farmacia, cadena fría, moda y refacciones están en sus
manuales.

### 9.11 Reglas en código (para programadores)

Cuando el lenguaje no alcanza, se escribe en TypeScript en la capa local, con
el mismo punto de enganche, las mismas acciones y las mismas protecciones (lo
que devuelve se valida; si lanza error se aplica su `onError`; corre después
del núcleo).

```ts
// apps/server/src/local/ejemplo-regla.ts (resumen)
registerCodeRule({
  code: 'local.max_skus_surtido',
  name: 'Máximo 2 artículos distintos por ubicación de surtido',
  hook: 'location.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get }) {
    if ((await get('location.role')) !== 'pick') return null;
    const sku = (await get('item.sku')) as string;
    const skus = (await get('location.contents.skus')) as string[];
    if (skus.includes(sku) || skus.length < 2) return null;
    return [{ action: 'block', message: `La ubicación ya tiene ${skus.length} artículos distintos.` }];
  },
});
```

1. Copia `src/local/ejemplo-regla.ts` y cámbialo.
2. Agrégalo a `loadLocalModules()` en `src/local/index.ts`.
3. Pruébalo como en `test/reglas-propias.test.ts` ("regla en código").
4. Aparece en la pantalla como regla "En código" (solo lectura).

Para reglas de almacenaje hay además `registerDestinationRule`,
`registerPutawayRanker` y `registerAllocationOrder` (ver
`docs/procesos/reglas-almacenaje.md` y [`docs/manual-tecnico.md`](../../manual-tecnico.md)).

---

## 10. Campos personalizados

```mermaid
flowchart LR
  A(["Definir un campo:<br/>entidad, código, tipo"]) --> B["Ensayar"]
  B --> C["Guardar campo"]
  C --> D["Aparece en formularios,<br/>migración y reportes"]
  D --> E{"¿Valor válido?"}
  E -->|obligatorio vacío o<br/>fuera de la lista| F["Se rechaza"]
  E -->|sí| G(["Guardado"])
  C -.->|ya tiene valores| H["No se cambia el tipo;<br/>archivar lo oculta"]
```

![Campos personalizados](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/campos.png?raw=true)

Datos que tu operación necesita y el sistema no trae, validados como cualquier
otro dato.

1. **Administración → Campos personalizados → Definir un campo**
   (`custom_field.define`).
2. Elige la entidad: artículo, ubicación, dueño, socio, pedido, línea de
   pedido, ASN u orden de compra, recepción o LPN.
3. Código (minúsculas, números y guion bajo, empieza con letra), etiqueta,
   tipo (`text` con largo máximo, `number` con mínimo y máximo, `date`, `list`
   con sus valores, `boolean`), si es obligatorio y una ayuda.
4. **Ensayar** y luego **Guardar campo**.

Cómo se usan:
- Aparecen solos en los formularios (`item.create`, `location.update`,
  `order.create`...). Por API: `customFields: {"registro_sanitario": "123M2009 SSA"}`.
  Un obligatorio que falta o un valor fuera de la lista se rechaza.
- Registros sin pantalla propia (un LPN, una línea de pedido): **Capturar o
  corregir valores de un registro** (`custom_field.set_values`).
- Migración: una columna por campo, `customFields.<codigo>` (en pedidos y ASN,
  `lines.customFields.<codigo>`).
- Reportes armables: cada campo es una columna con su filtro.
- Reglas en código: `wms.custom_values('item', item_id)` en SQL o
  `getCustomValues()` en el servidor.

Cuidados: un obligatorio nuevo se exige a lo que se cree desde ese momento;
no se cambia el tipo de un campo con valores ni se quita un valor de lista en
uso; archivar (`custom_field.archive`) oculta el campo y conserva sus valores.
Definir es de administración; capturar valores está en supervisión.

| Nicho | Entidad | Campo | Tipo |
|---|---|---|---|
| Farmacia | Artículo | `registro_sanitario` | texto, obligatorio |
| Alimentos | Ubicación | `humedad` (seca / húmeda / refrigerada) | lista |
| Refacciones | Artículo | `numero_parte_fabricante` | texto |
| Tienda mixta | Artículo | `temporada` (Todo el año / Navidad / Regreso a clases) | lista |
| 3PL e-commerce | Pedido | `centro_costos` | texto, obligatorio |
| Cualquiera | Recepción | `placas` del camión | texto |
| Cualquiera | LPN | `tipo_tarima` (Americana 48 × 40 / Europea 1.20 × 0.80) | lista |

---

## 11. Reportes armables

```mermaid
flowchart LR
  A(["Nuevo reporte"]) --> B["Fuente"]
  B --> C["Columnas, filtros, agrupar y orden"]
  C --> D["Vista previa"]
  D --> E{"¿Pasa de 50,000 filas<br/>o de 15 s?"}
  E -->|sí| F["Agrega filtros"]
  F --> C
  E -->|no| G["Guardar y compartir con roles"]
  G --> H(["Bajar Excel o CSV"])
```

![Reportes armables](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

1. **Administración → Reportes armables → Nuevo reporte**.
2. Fuente: inventario, movimientos, pedidos, líneas de pedido, tareas,
   recepciones, conteos o cobro 3PL.
3. Columnas (incluidos tus campos personalizados), **Filtros** (igual,
   contiene, empieza con, mayor/menor, entre, es uno de, vacío), **Agrupar y
   totalizar** (cuántos, suma, promedio, mínimo, máximo) y orden.
4. **Vista previa**, y **Guardar y compartir** con nombre y roles
   (`report.save`).
5. **Bajar Excel** (hoja "Datos" y hoja "Reporte" con los filtros usados) o
   **Bajar CSV**.

Ejemplo (alimentos): fuente Inventario; columnas Ubicación, SKU, Lote,
Caducidad, Días para caducar, Cantidad; filtro "Días para caducar menor o igual
que 30"; orden por Caducidad. Guardar como "Caducidades próximas" y compartir
con Supervisión.

Seguridad: no se escribe SQL; cada quien ve solo sus almacenes y dueños; tope
de filas `report.max_rows` (50,000) y de tiempo `report.timeout_seconds` (15
s); el CSV protege contra fórmulas. Armar requiere `report.save`; correr los
compartidos, `report.run`.

---

## 12. Apariencia, temas y pantallas RF

![Apariencia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

### 12.1 Tema visual

```mermaid
flowchart LR
  A(["Personalizar"]) --> B["Aplicar a: organización<br/>o un almacén"]
  B --> C["Tema listo, marca, colores,<br/>letra y densidad"]
  C --> D["Vista previa al instante"]
  D --> E{"¿Contraste de 4.5:1 o más?"}
  E -->|no| F["Guardar desactivado:<br/>dice qué color"]
  F --> C
  E -->|sí| G(["Guardar apariencia"])
  C -.->|logo SVG o de más de 150 KB| X["Se rechaza"]
```

1. **Administración → Personalizar**. En **Aplicar a** elige "Toda la
   organización" o "Solo el almacén X" (cada almacén puede verse distinto).
2. **Temas listos**: Grafito, Bosque, Océano, Arena, Noche y los de nicho
   Botica, Glaciar, Pasarela, Taller, Obra y Mercado.
3. **Marca**: nombre que se muestra y logo (PNG, JPEG o WebP de hasta 150 KB;
   no se acepta SVG porque puede llevar código).
4. **Colores** (principal, acento, menú lateral, fondo, tarjetas, texto),
   **Letra y forma** (tipografía, tamaño de letra 0.85× a 1.6×, redondeo) y
   **Densidad** (cómoda para pantallas táctiles y guantes, o compacta).
5. La **Vista previa** cambia al instante. **Guardar apariencia** guarda el
   ajuste `ui.theme`; si un color no se lee (contraste menor a 4.5:1, WCAG
   AA) el botón se desactiva y dice cuál.

Los temas de nicho se ven en sus manuales: [farmacia](farmacia.md),
[cadena fría](frio.md), [moda](moda.md) y [refacciones](refacciones.md).

**Paquete de tema (archivo .json):** en la misma página, **Paquete de tema**
carga un archivo hecho por un diseñador o una IA, lo revisa (contraste, foco,
tamaños de la pistola, avisos) y deja **Probar solo en este dispositivo** o
**Guardar paquete para todos** (ajuste `ui.theme_package`). Cómo hacerlo y qué
se puede cambiar: [manual de temas](../temas.md).

### 12.2 Pantallas RF sin romper el flujo

```mermaid
flowchart LR
  A(["Pantallas RF"]) --> B["Reordenar, textos, valores<br/>por defecto, ocultar, Más datos"]
  B --> C["Validar"]
  C --> D{"¿Oculta un dato obligatorio sin<br/>valor o inventa un campo?"}
  D -->|sí| E["Se rechaza con el motivo"]
  E --> B
  D -->|no| F(["Guardar: la pistola la usa"])
```

En la misma página, **Pantallas RF** (`ui.rf_variants`, por organización o
almacén): reordenar pasos, cambiar textos, poner valores por defecto, ocultar
pasos opcionales y obligar a escanear. **Validar** antes de **Guardar**. Se
rechaza una variante que oculte un dato obligatorio sin valor por defecto o que
invente un campo.

```json
[ { "flow": "pick", "title": "Surtir (solo escaneo)", "requireScan": true,
    "steps": [ { "field": "sku" }, { "field": "locationCode" }, { "field": "lotCode", "hidden": true } ] } ]
```

Una variante también puede mandar un paso opcional detrás de **Más datos**
(`"extra": true`) o traerlo al camino normal (`"extra": false`), y cambiar el
mensaje que dice la pistola al terminar (`"done"`, con `{campo}` de lo
capturado, `{task.campo}` de la tarea y `{result.campo}` de lo que regresó el
servidor; lo que va entre `[ ]` se omite si falta un dato). Un dato
obligatorio no puede ir detrás de **Más datos**.

```json
[ { "flow": "move", "done": "Listo: {qty} de {sku} a {toLocationCode}.",
    "steps": [ { "field": "lotCode", "extra": true } ] } ]
```

### 12.3 Atajos de la pistola (menos pantallas y teclazos)

```mermaid
flowchart LR
  A(["Paso del flujo"]) --> B{"¿Un atajo lo salta?"}
  B -->|no aplica al artículo, cantidad 1,<br/>una sola opción, GS1| C["Se contesta solo"]
  B -->|no| D["Se pregunta"]
  C --> E(["El servidor valida igual"])
  D --> E
  A -.->|sin red| F["Se preguntan todos los pasos"]
```

`ui.rf_speed` (por organización o almacén, y por flujo) decide qué pasos se
saltan solos. Ninguno quita validaciones: el servidor revisa todo igual. La
tabla de pantallas y teclazos de cada flujo, antes y con los atajos, está en el
manual de usuario (sección 6.3).

| Atajo | Qué hace | De fábrica |
|---|---|---|
| `skipIrrelevant` | Lote, caducidad, serie, peso real y temperatura solo si el artículo los maneja; en surtido, el lote solo si la tarea trae uno; el motivo de cambio de ubicación solo si se escaneó otra; en inspección, las cantidades solo si el dictamen es parcial. | sí |
| `extrasOnDemand` | Datos de excepción (daño, unidad, LPN en recibo, notas, estado) detrás del botón **Más datos**. | sí |
| `gs1` | Una etiqueta GS1-128 llena artículo, lote, caducidad, serie y cantidad (y el SSCC como LPN) de un escaneo. | sí |
| `qtyOneAuto` | Si la tarea pide 1 pieza, escanear el artículo basta. | sí |
| `skipPrefilledQty` | Acepta la cantidad de la tarea sin pantalla; la parcial va por **Más datos**. | no; sí en Acomodar |
| `autoSingleChoice` | Una elección con una sola opción se contesta sola (las confirmaciones nunca). | sí |
| `chainNextTask` | Al terminar una tarea, la siguiente de la ruta queda tomada. | sí |

```json
{ "chainNextTask": true,
  "flows": { "pick": { "qtyOneAuto": false }, "putaway": { "skipPrefilledQty": false } } }
```

Ejemplos: en farmacia, donde cada pieza se confirma, apaga `qtyOneAuto` para
Surtir; si en tu operación las personas eligen el orden de sus tareas, apaga
`chainNextTask`. Sin red la pistola no puede preguntar qué maneja el artículo
y entonces pregunta todos los pasos.

### 12.4 Terminal sin red

```mermaid
flowchart LR
  A(["Se corta la señal"]) --> B["Copia local de flujos y tareas"]
  B --> C["Lo capturado queda en la cola<br/>con su llave de idempotencia"]
  C --> D["Vuelve la red: se manda solo"]
  D --> E{"¿Otra persona tomó la tarea?"}
  E -->|no| F(["Aplicado una sola vez"])
  E -->|sí| G(["Conflicto: revisar con el supervisor"])
```

La terminal (PWA) guarda una copia de los flujos y de las tareas asignadas. Si
la señal se corta, el operador sigue: lo que captura queda en la cola del
dispositivo (**Tú → Sin enviar**) con su llave de idempotencia y se manda solo
al volver la red, sin duplicar. Si otra persona tomó la misma tarea, aparece
"Conflicto al sincronizar", no se mueve inventario y queda en Sin enviar para
revisarlo con el supervisor.

### 12.5 Diseñador de flujos: ver y cambiar los flujos de la pistola

En el menú **Diseñador de flujos** (permiso `view.flows` para ver, `flow.edit`
para guardar borradores y `flow.publish` para publicar) cada flujo de la
pistola se ve como diagrama: de arriba abajo, el inicio, cada pantalla, el
comando que se manda y el aviso verde. Debajo de cada pantalla se ve si se
puede saltar, si solo aparece con una condición, si va detrás de **Más datos**
o si se compara con la tarea. El diagrama sale del mismo motor que corre la
pistola: lo que ves es lo que pasa en piso.

```mermaid
flowchart TD
  A(["Diseñador de flujos"]) --> B["Elige el flujo y el nivel:<br/>organización o almacén"]
  B --> C["Agrega, quita, mueve o configura pasos"]
  C --> D["Se revisa solo mientras editas<br/>(flow.validate)"]
  D --> E{"¿Hay errores?"}
  E -->|sí| F["Se señalan en el paso<br/>con el motivo"]
  F --> C
  E -->|no| G["Ensayo con datos de prueba<br/>(no guarda nada)"]
  G --> H["Guardar borrador<br/>(la pistola no cambia)"]
  H --> I{"¿Hay avisos?"}
  I -->|sí| J["Revisé los avisos"]
  I -->|no| K
  J --> K{"¿El ajuste pide aprobación?"}
  K -->|sí| L["Otra persona aprueba<br/>en Aprobaciones"]
  K -->|no| M
  L --> M(["Publicado: la pistola lo usa<br/>y su documentación se regenera"])
  M -.->|algo salió mal| N(["Versiones → Volver a esta<br/>o Volver a lo de fábrica"])
```

Qué puedes hacer en cada paso del diagrama:

- **+ Agregar paso** entre dos pasos: eliges el campo del comando (la lista ya
  dice cuáles son obligatorios), el texto que ve la persona y el tipo
  (escanear, número, texto, fecha o elegir).
- **Subir** y **Bajar** mueven el paso (también se puede arrastrar). Con
  teclado: Tab hasta el botón y Enter; el lector de pantalla anuncia la nueva
  posición.
- **Configurar**: si se puede saltar, valor sugerido, cuándo se pregunta (por
  ejemplo "si el artículo maneja lote" o "si la cantidad dañada es mayor que
  cero"), comparar o sugerir con la tarea, detrás de **Más datos**, capturar
  dos veces y una **validación en la pistola** (forma con una expresión
  regular, mínimo, máximo, largo máximo y el mensaje si no cumple).
- **Quitar**.
- Arriba: el nombre en la pistola, el ícono, **el comando que llama al final**
  (de los registrados que se pueden usar desde la pistola), el mensaje al
  terminar, obligar a escanear, ocultar el flujo y las **reglas propias** que
  usa este flujo.

Qué revisa antes de guardar (cada problema dice en qué paso está):

| Revisión | Ejemplo de lo que detiene | Nivel |
|---|---|---|
| Cada campo que pide el comando se captura o tiene valor | Quitar "Escanea la ubicación destino" de Mover | error |
| El comando conoce cada campo | Un paso "carrito" en Mover | error |
| Tipos y valores como los revisa el comando | Cantidad como texto; una opción "medio" donde solo acepta cargado o vacío; un valor sugerido inválido | error |
| No hay pasos inalcanzables ni ciclos sin salida | Un paso que depende de "dañadas > 0" puesto antes de capturar las dañadas | error |
| Escaneos que son validación física | Poner valor por defecto a "Escanea la ubicación" en Surtir | error, salvo que lo marques en **Escaneos quitados** con el motivo |
| Cuenta de pasos | Un paso obligatorio más en Mover sube de 4 a 5 pantallas | aviso |
| Reglas propias enganchadas | Una regla de "Al surtir" en el flujo Mover; una regla pausada | error o aviso |
| Choques | Otro flujo con el mismo nombre en el almacén; alguien guardó otra versión mientras editabas; una variante de Personalizar para el mismo flujo; almacenes con su propio diseño | error o aviso |

**Ensayo**: escribe lo que capturaría la persona y toca **Ensayar**. Se ven
las pantallas que aparecerían (cuáles se contestan solas y cuáles se saltan)
y lo que contestaría el servidor al mandar el comando, sin guardar nada
(`flow.rehearse` usa el ensayo `dryRun` del bus). Para flujos con tarea, pon el
id de una tarea de prueba; para recibir, el id del recibo abierto.

**Versiones**: cada guardado es una versión nueva; nada se borra. Publicar
retira la versión anterior. **Volver a esta** publica otra vez una versión
vieja (como versión nueva, para que el historial se lea en orden) y **Volver a
lo de fábrica** retira la publicada. Lo publicado para un almacén manda sobre
lo de la organización, y esto sobre lo de fábrica. Si el flujo tenía una
variante en Personalizar (12.2), deja de aplicarse mientras haya un diseño
publicado.

Si quieres que publicar o volver atrás lo apruebe otra persona, activa el
ajuste `flows.publish_requires_approval` (sección 6).

**Asistente paso a paso**: para quien no es técnico. Cuatro pasos con
preguntas sencillas (qué flujo, qué quieres hacer, los detalles y revisar).
Lo que arma se guarda como borrador; se publica desde el editor.

**Documentación**: la pestaña **Documentación** da la página del flujo que
corre hoy (pantallas, notas y diagrama Mermaid). Se genera sola al publicar;
cópiala a tu manual interno. Los flujos de fábrica están en la
[referencia de flujos](../../referencia/flujos-rf.md), generada con el mismo
motor.

Un flujo nuevo (por ejemplo "Mover a cuarentena") se crea con el asistente
("Crear un flujo nuevo a partir de este"): su id empieza con `x_` y toma la
tarea y el paso previo del flujo en que se basa.

Guía con una captura de cada función (lista, diagrama, agregar, mover,
revisión, borrador, publicar, versiones y regresar, macros, textos y los
procesos del sistema), quién puede qué y buenas prácticas:
[manual del Diseñador](../disenador.md).

### 12.6 Comandos desde pantalla: macros y textos

En el mismo Diseñador:

- **Comandos compuestos (macros)**: encadenan comandos que ya existen, en
  orden y en una sola operación (si un paso falla, no queda nada a medias).
  Cada dato de un paso es un valor fijo, un dato que se pide al correrla o algo
  que regresó un paso anterior. Se revisan, se guardan, se publican y se vuelven
  atrás igual que los flujos (`macro.validate`, `macro.save_draft`,
  `macro.publish`, `macro.rollback`) y se corren con `macro.run` (con ensayo).
  No admiten comandos que borran, archivan o ajustan, ni los que piden
  aprobación (dentro de una macro se saltaría esa aprobación), ni los de
  administración o seguridad. Quien corre la macro necesita el permiso de cada
  comando que llama.
- **Textos de comandos**: cambia la etiqueta, la descripción y una ayuda que
  se ven en la app (solo texto, sin HTML ni enlaces) con
  `command_text.publish`; se regresa con `command_text.rollback`. Lo que hace el
  comando no cambia.
- **Permisos de cada comando por rol**: ya se cambian desde **Roles y
  permisos** (sección 5.1).

```mermaid
flowchart LR
  A(["Macro"]) --> B["Paso 1: comando existente<br/>con datos fijos o pedidos"]
  B --> C["Paso 2: usa lo que regresó el paso 1"]
  C --> D{"¿Algún paso falla?"}
  D -->|sí| E(["No queda nada a medias"])
  D -->|no| F(["Hecho, en la auditoría"])
```

### 12.7 Qué se cambia desde pantalla y qué solo desde archivo

| Qué | Desde pantalla | Solo desde archivo (código) |
|---|---|---|
| Pasos, orden, textos, valores sugeridos, condiciones y validación de los flujos de la pistola | Diseñador de flujos (y las variantes de Personalizar) | — |
| Comando que llama un flujo | Diseñador, de entre los registrados | Un comando nuevo |
| Atajos de la pistola | Ajustes (`ui.rf_speed`) | — |
| Reglas de negocio sin código | Reglas propias | Reglas que necesitan cálculos propios (sección 9.11) |
| Columnas, filtros y orden de las tablas | Vistas guardadas (personales y por rol) | — |
| Campos personalizados | Campos personalizados | — |
| Etiqueta y descripción visible de un comando | Diseñador → Textos de comandos | — |
| Encadenar comandos existentes | Diseñador → Comandos compuestos | Lógica nueva, cálculos, condiciones o ciclos |
| Permisos por rol | Roles y permisos | — |
| Tema y apariencia | Personalizar → Apariencia y paquete de tema | Componentes nuevos |
| Lógica de un comando (qué valida, qué mueve) | — | Capa `local` (`apps/server/src/local/`) o un módulo nuevo; ver el manual técnico 3.3 y 17 |

Desde pantalla nunca se ejecuta código: todo lo que se guarda son datos que
el servidor valida contra los comandos que ya existen.

### 12.8 Buenas prácticas para meter cambios

```mermaid
flowchart LR
  A(["Cambio"]) --> B["En test o dev:<br/>borrador y ensayo"]
  B --> C["Publicar en un almacén piloto"]
  C --> D["Un turno en piso"]
  D --> E{"¿Funcionó?"}
  E -->|no| F["Volver atrás"]
  E -->|sí| G["Publicar para la organización<br/>o llevar el paquete a producción"]
```

- **Prueba primero fuera de producción.** Diseña y ensaya en el ambiente de
  pruebas; los diseños publicados viajan en el paquete de configuración
  (sección `disenos`, ver el [manual de ambientes](../ambientes.md)).
- **Un cambio a la vez**, con una nota que diga por qué (aparece en Versiones).
- **Empieza por un almacén** y publica para toda la organización cuando ya
  funcionó en piso.
- **No quites escaneos físicos** salvo que tengas otra forma de comprobar lo
  correcto; si lo haces, el motivo queda en la auditoría.
- **Cuida la cuenta de pasos**: cada pantalla de más se paga en cada tarea.
  Prefiere poner los datos raros detrás de **Más datos**.
- **Nombres**: flujos nuevos `x_` + qué hacen, en minúsculas
  (`x_recibir_frio`, `x_mover_a_cuarentena`); macros con verbo y objeto
  (`recibir_y_acomodar`); textos de comandos con verbo al inicio ("Mover
  piezas", "Reportar faltante"). Un nombre nuevo nunca reutiliza el de un
  flujo que ya existe. Los comandos en código siguen `modulo.accion` en
  inglés (manual técnico 17.1).
- **Activa la aprobación** (`flows.publish_requires_approval`) cuando varias
  personas diseñan.

---

## 13. Integraciones y migración

![Migración](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/migracion.png?raw=true)

### 13.1 Migración por archivo

```mermaid
flowchart TD
  A(["Migración: elegir el paso"]) --> B["Bajar la plantilla"]
  B --> C["Subir el archivo"]
  C --> D{"¿Columnas conocidas?"}
  D -->|no| E["Se rechaza o se guarda<br/>un mapeo de columnas"]
  E --> C
  D -->|sí| F["Crear lote y validar:<br/>cada fila en ensayo"]
  F --> G{"¿Filas con error?"}
  G -->|sí| H["Corregir el archivo"]
  H --> C
  G -->|no| I["Aplicar"]
  I --> J{"¿Es inventario inicial?"}
  J -->|sí| K["Otra persona aprueba"]
  J -->|no| L(["Aplicado"])
  K --> L
  L -.->|Revertir, con aprobación| M(["Movimientos inversos; archiva<br/>y cancela lo cargado"])
```

**Datos → Migración**. Orden: almacenes → dueños → socios → clases → zonas →
ubicaciones → artículos → reglas de reabasto → inventario inicial → ASN →
pedidos (`view.import_plan`).

1. Descarga la plantilla Excel o CSV del paso (sale del mismo esquema que valida
   el comando: no se desfasa).
2. Sube el archivo; columnas desconocidas se rechazan. Si tu archivo tiene otros
   encabezados, guarda el mapeo con `import.column_map_save` para reusarlo.
3. **Crear lote y validar** (`import.create`): cada fila corre en ensayo.
4. **Aplicar** (`import.apply`); el inventario inicial lo aprueba otra persona.
5. **Revertir** (`import.revert`, con aprobación): regresa inventario con
   movimientos inversos, archiva artículos y ubicaciones y cancela pedidos.

Detalle: [`docs/migracion.md`](../../migracion.md).

### 13.2 Sistemas externos

```mermaid
flowchart TD
  A(["endpoint.create: firma y nombre<br/>de la variable del secreto"]) --> B["mapping.publish y mapping.test"]
  B --> C["webhook.subscribe"]
  C --> D(["Llegan mensajes"])
  D --> E{"¿Firma válida y mensaje nuevo?"}
  E -->|no| F["Rechazado o devuelve<br/>el resultado original"]
  E -->|sí| G{"¿Hay mapeo y datos maestros?"}
  G -->|no| H["Requiere revisión"]
  H --> I["Corregir mapeo o dar de alta<br/>y reprocesar"]
  I --> G
  G -->|sí| J(["Ejecuta un comando"])
```

![Integraciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/integraciones.png?raw=true)

1. `endpoint.create`: código, nombre, si exige firma y el **nombre de la
   variable de entorno** donde vive el secreto (`secretEnv`; el secreto nunca
   va en la base ni en el repo), llave de API y, para EDI, los ID X12.
2. `mapping.publish`: cómo se convierte cada tipo de mensaje a un comando
   (versionado); `mapping.test` lo prueba con un ejemplo. EDI listo:
   `mapping.install_x12_defaults` (940 pedido, 943 aviso de llegada).
3. `webhook.subscribe`: a dónde avisar cada evento, en JSON o X12 (944, 945,
   856, 846).
4. **Datos → Integraciones** muestra cada mensaje con su estado y el comando
   que generó; un fallido se reprocesa (`integration.reprocess`) después de
   corregir el mapeo o dar de alta el artículo.

Detalle: [`docs/integraciones.md`](../../integraciones.md).

### 13.3 Equipos externos: registrar, probar y rotar el token

```mermaid
flowchart TD
  A(["device.register: almacén, código,<br/>tipo y protocolo"]) --> B{"¿La configuración trae<br/>contraseñas o llaves?"}
  B -->|sí| X["Se rechaza: van en el gateway"]
  B -->|no| C["Token aad_ una sola vez:<br/>copiarlo al gateway o equipo"]
  C --> D["Probar: hasta 10 s"]
  D --> E{"Resultado"}
  E -->|respondió| F(["Conectado"])
  E -->|no la recogió| G["Revisar gateway encendido<br/>y token correcto"]
  E -->|motivo del equipo| H["Atender: por ejemplo<br/>sin etiquetas"]
  G --> D
  H --> D
  F -.->|token visto o cambio de gateway| I["Rotar token, con o sin gracia"]
  F -.->|sorter, robot o confirmación tarde| J["Excepción: atender y cerrar"]
  F -.->|baja| K(["Archivar: token sin servir,<br/>órdenes canceladas"])
```

Un **equipo** es lo que se conecta al WMS desde fuera de la app: escáner fijo o
de anillo, impresora de etiquetas, báscula, lector RFID, banda o sorter,
sistema de voz, módulo de luces (pick-to-light) o flota de robots. Registrarlos
es de administración (permiso `device.manage`); supervisión puede verlos y
atender sus excepciones (`device.view`, `device.resolve`).

**Registrar un equipo** (`device.register`):

1. Elige el **almacén**, un **código** corto (por ejemplo `BAS-EMP-01`) y un
   nombre que reconozca la gente de piso ("Báscula mesa 1 de empaque").
2. Elige el **tipo** (escáner, impresora, báscula, RFID, banda, sorter, voz,
   luces, robots u otro) y **cómo se conecta** (protocolo: TCP, serie, MQTT,
   OPC UA, Modbus TCP, HTTP, VDA 5050…). Si no sabes el protocolo, el
   proveedor del equipo o el técnico del gateway te lo dicen.
3. Configuración: solo datos de conexión que no sean secretos (IP, puerto,
   carril, modo). **Nunca** pongas contraseñas ni llaves: el sistema las
   rechaza; van en las variables de entorno del gateway.
4. Opcional: **operador asignado** (un escáner de anillo o la báscula de su
   mesa mandan lo que leen a la pistola de esa persona), **estación** (la
   ubicación donde está, por ejemplo `PACK-01`) y **gateway** (si un gateway
   conecta varios equipos con un solo token).
5. Al guardar aparece el **token** del equipo (empieza con `aad_`). **Se
   muestra una sola vez**: cópialo en ese momento al gateway o al equipo. Si
   se pierde, no se puede recuperar: rótalo.

**Probar.** El botón **Probar** de la pantalla Equipos (y el paso 5 del
asistente) manda una orden de prueba (`device.test`) y espera hasta 10
segundos la respuesta: "El equipo respondió: está conectado", o te dice si no
la recogió (revisa que el gateway esté encendido y con el token correcto), si
la recibió pero no contestó, o el motivo que dio el equipo (por ejemplo, una
impresora "sin etiquetas"). La prueba de una impresora pregunta su estado; no
imprime.

**Rotar el token** (`device.rotate_token`): cuando cambias de gateway, alguien
vio el token o por calendario (recomendado: cada 6 meses). Con
`graceMinutes: 0` el token anterior deja de servir al instante; con, por
ejemplo, `graceMinutes: 30` el anterior sigue media hora para cambiarlo sin
detener la operación. El nuevo también se muestra una sola vez.

**Qué equipo usa cada lugar** (Ajustes multinivel, sección 7):

| Ajuste | Para qué | Dónde se fija |
|---|---|---|
| `devices.print_on_pack_close` y `devices.label_printer` | Imprimir la etiqueta al cerrar la caja, y en qué impresora | almacén, zona, estación (ubicación) o dueño |
| `devices.sorter` y `devices.sorter_lanes` | Sorter de salida y carril por transportista (`{"DHL": "3", "*": "9"}`; sin carril va a `EXC`) | almacén o zona |
| `devices.light_module` | Luces que se prenden al liberar el surtido | zona o ubicación |
| `devices.robot_fleet` | Robots que hacen el reabasto, acomodo y movimientos que salen de esa zona | almacén o zona |
| `devices.ack_timeout_seconds` | Cuánto esperar a que un equipo confirme una orden (120 s por omisión) | organización o almacén |

**Excepciones.** Si el sorter no pudo desviar una caja, un robot reporta un
error o un equipo no confirmó una orden a tiempo, aparece una excepción en
`view.device_exceptions` (y el evento `device.alert` para avisar por webhook).
Atiéndela y ciérrala con lo que se hizo (`device.exception_resolve`).

**Actividad.** `view.device_activity` muestra cada evento recibido y cada
orden (en cola, enviada, confirmada, vencida) con su resultado. Es de solo
agregar: nadie la puede cambiar ni borrar.

**Dar de baja** (`device.archive`, con motivo): el token deja de servir al
instante y sus órdenes pendientes se cancelan. No se borra nada.

**Etiquetas RFID de tarimas.** Para que un portal RFID reconozca una tarima
completa, graba su EPC en el LPN con `lpn.epc_set`. Los artículos con etiqueta
SGTIN-96 se reconocen solos por su GTIN (el mismo código de barras del
artículo).

### 13.4 Equipos externos desde la pantalla (escáneres, impresoras, básculas, RFID, bandas, voz, luces, robots)

```mermaid
flowchart LR
  A(["Datos → Equipos → Conectar"]) --> B{"¿Cómo se conecta?"}
  B -->|teclado, USB o anillo| C["En el navegador de la pistola,<br/>sin instalar nada"]
  B -->|impresora, báscula de red,<br/>RFID, banda, voz, robots| D["Asistente: registrar y<br/>gateway.yaml listo"]
  B -->|sistema de otra marca| E["API de equipos con su token"]
  D --> F["Probar"]
  E --> F
  F --> G(["Estado: conectado,<br/>sin señal o archivado"])
```

**Datos → Equipos** (consulta `view.devices`). Lo que hace cada acción está
en 13.3; aquí, dónde está en la pantalla.

- **Conectar un equipo** abre un asistente de cinco pasos pensado para
  personas no técnicas: qué es, cómo se conecta (preguntas sencillas que eligen
  el protocolo), datos mínimos, registrar (el token se muestra una sola vez y,
  si el equipo usa gateway, el bloque de `gateway.yaml` listo para copiar) y
  probar. La guía completa, con qué revisar cuando algo falla, está en
  [Conectar un equipo](../equipos/conectar-un-equipo.md). Los escáneres como
  teclado, USB (WebHID) o de anillo (Web Bluetooth) y las básculas USB
  (WebSerial) se conectan en el navegador de la pistola o la computadora, sin
  instalar nada; los demás pasan por el gateway
  ([manual de equipos](../equipos/README.md)) o, si son sistemas de otra
  marca, por la API de equipos con su token.
- La lista muestra el **estado** de cada equipo (*conectado* si mandó señal en
  los últimos 2 minutos, *sin señal*, *en el navegador*, *archivado*) y su
  última señal. **Ver** abre el detalle con **Probar**, **Rotar token**,
  **Archivar** y la **actividad reciente** (`view.device_activity`): lo que
  mandó el equipo y las órdenes que recibió, con su resultado.

Permisos: `device.view` para ver la pantalla y la actividad (lo trae el rol de
supervisión); `device.manage` para conectar, probar, rotar el token y archivar
(administración). Probar sin poder rotar ni archivar no es un permiso aparte:
si un supervisor de turno debe probar equipos, pide a administración que lo
haga o dale `device.manage` sabiendo que también podrá rotar y archivar.

### 13.5 Modo terminal: pistolas con emulador VT100/VT220 (SSH o telnet)

Muchas pistolas rugerizadas o de modelos anteriores no corren un navegador:
traen un **emulador de terminal** (VT100/VT220, por telnet o SSH) con
pantallas de 20×16, 16×8, 40×8 u 80×24 caracteres y teclado físico. Para
ellas está el **modo terminal**: un servicio aparte que habla con el WMS como
cualquier otro cliente y les muestra **los mismos flujos** que la pistola del
navegador. No hay que elegir: las dos formas conviven y cada pistola usa la
que pueda.

- **Los mismos flujos.** La terminal lee los flujos de `view.rf_flows` (los de
  fábrica, con tus cambios de **Personalizar → Pantallas RF** y los que
  publiques en el **Diseñador de flujos**) y decide cada paso con el mismo
  motor que la pistola del navegador. Un flujo nuevo aparece al volver al menú.
- **Las mismas validaciones.** Cada comando pasa por el servidor con permisos,
  reglas propias (incluidas las que piden un dato extra), auditoría y
  aprobaciones. No hay atajos: la terminal es un cliente más.
- **Sin duplicar.** Cada comando lleva su llave de idempotencia. Si se corta la
  señal a media tarea, la sesión se guarda y la persona la retoma al volver a
  entrar; un comando que se quedó sin respuesta se reintenta con la misma llave.

```mermaid
flowchart LR
  P1["Pistola con emulador<br/>VT100/VT220"] -->|"SSH cifrado, puerto 2222"| T["Servicio terminal<br/>(perfil Docker terminal)"]
  P2["Pistola vieja sin SSH<br/>(solo red aislada)"] -.->|"telnet sin cifrar, apagado de fábrica"| T
  T -->|"API HTTP: entrar, consultas<br/>y comandos con idempotencia"| W["Servidor del WMS"]
  B["Pistola con navegador (PWA)"] -->|"HTTPS"| W
  W --> DB[("Base de datos")]
```

**1. Encender el servicio.** Con Docker Compose:

```bash
docker compose --profile terminal up -d
docker compose logs terminal   # muestra la huella de la llave de host
```

Sin el perfil `terminal` no se levanta nada y no se pide ninguna variable. La
primera vez se crea la **llave de host SSH** en el volumen `terminal-llaves`.
Anota la **huella** que sale en el registro (`SHA256:…`): la primera vez que
una pistola se conecte, su emulador mostrará esa huella para que la aceptes.
Si un día la pistola avisa que la huella cambió y nadie cambió la llave, no
continúes: puede ser un equipo haciéndose pasar por el servidor.

Sin Docker: `pnpm --filter @almacen/terminal start` con las variables de abajo
(`TERMINAL_API_URL` apunta al WMS).

**2. Configurar la pistola.** En el emulador de terminal de la pistola:

| Dato | Valor |
|---|---|
| Protocolo | **SSH** (SSH2). Telnet solo si la pistola no tiene SSH (ver abajo). |
| Host | La dirección del servidor donde corre el servicio terminal |
| Puerto | `2222` (o el que pongas en `TERMINAL_SSH_PUERTO`) |
| Usuario SSH | Cualquiera; o el **perfil de pantalla**: `20x16`, `16x8`, `40x8` u `80x24` |
| Contraseña SSH | Vacía, salvo que definas `TERMINAL_SSH_CLAVE` (una contraseña común de los equipos) |
| Tipo de terminal | VT100 o VT220 |
| Juego de caracteres | ASCII (o UTF-8 si encendiste los acentos) |
| Escáner | Modo teclado con sufijo Enter (CR). El separador GS de GS1-128 se respeta. |

La persona entra después **con su usuario y contraseña del WMS** en la
pantalla de la terminal, igual que en el navegador. La capa SSH solo cifra; si
quieres una barrera más para que nadie ajeno llegue a esa pantalla, define
`TERMINAL_SSH_CLAVE`. Un usuario con segundo factor (MFA) escribe su código de
6 dígitos en la terminal; el cambio de contraseña obligatorio se hace una vez
en el navegador.

**3. Tamaño de pantalla.** Con `TERMINAL_PERFIL=auto` (de fábrica) se usa el
tamaño que reporta la pistola (SSH lo manda al conectar; telnet con NAWS) y,
si no reporta, 80×24. Si una pistola reporta mal su tamaño, fíjalo con el
usuario SSH (`20x16`, `16x8`, `40x8`, `80x24`) o para todas con
`TERMINAL_PERFIL`. La pantalla solo manda lo que cambia: una tecla son unos 15
bytes y un cambio de paso unos 80 a 120, útil en enlaces lentos.

**4. Teclas.** De fábrica: F1 ayuda, F2 saltar, F3 atrás, F4 salir, F5 más
datos, F6 excepciones, F7 idioma, F9 terminar conteo o cerrar recibo, Ctrl-X
cancelar y Ctrl-L redibujar, con atajos Ctrl para pistolas sin teclas de función (tabla
en el [manual de usuario, 6.4](../usuario/estandar.md#64-pistolas-con-pantalla-de-terminal-modo-texto)).
Se aceptan las teclas de función de VT100 (`ESC O P`), VT220 (`ESC [ 11 ~`) y
de consola Linux. Para cambiarlas:

```bash
TERMINAL_TECLAS="salir=F10,Ctrl-E;ayuda=F1"
```

Lo que no menciones queda igual. El servicio no arranca si una tecla está
repetida, si es una que usa la terminal (Enter, Tab, Borrar, Ctrl-S y Ctrl-Q
de pausa) o si `salir` se queda sin tecla.

**5. Telnet (no recomendado).** Telnet manda todo **sin cifrar**, contraseñas
incluidas. Viene **apagado**. Enciéndelo solo para pistolas que no tienen SSH y
solo en una red aislada (una VLAN de pistolas sin salida a otras redes):

```bash
TERMINAL_TELNET=true
TERMINAL_TELNET_PUBLICAR=0.0.0.0:2323   # de fábrica solo escucha en esta computadora
```

Al arrancar con telnet encendido, el registro avisa con *ATENCION: telnet esta
ENCENDIDO*. Planea cambiar esas pistolas por unas con SSH.

**6. Límites y tiempos.** Todas las pistolas del modo terminal llegan al WMS
desde la dirección del servicio terminal, así que el WMS las ve como una sola:

- Sube `RATE_LIMIT_PER_MINUTE` (de fábrica 600 por minuto por dirección): unas
  30 por pistola activa. Con 40 pistolas, 1200.
- Sube `LOGIN_RATE_LIMIT` (de fábrica 20 entradas cada 15 minutos por
  dirección): al cambio de turno entra mucha gente a la vez. Con 40 personas, 60.
- La protección contra adivinar contraseñas no se pierde: el servicio terminal
  limita los intentos fallidos **por pistola** (`TERMINAL_INTENTOS_MAX`, 10 cada
  15 minutos), cuelga una conexión tras 5 fallos y el WMS sigue bloqueando la
  cuenta tras varios intentos.

| Variable | De fábrica | Qué hace |
|---|---|---|
| `TERMINAL_SSH_PUERTO` | 2222 | Puerto SSH |
| `TERMINAL_PERFIL` | auto | `auto`, `20x16`, `16x8`, `40x8` u `80x24` |
| `TERMINAL_ACENTOS` | false | `true` manda acentos y ñ (UTF-8); de fábrica solo ASCII |
| `TERMINAL_IDIOMA` | es-MX | Idioma con el que empieza la pistola, antes de que alguien entre: `es-MX`, `es-419`, `en`, `en-GB`, `zh-CN`, `ja`, `pt-BR`, `pt-PT` o `de`. Al entrar, toma el de la cuenta de la persona (o el de la plataforma, ver [5.7](#57-idioma-de-la-plataforma-y-de-cada-persona)). Cada persona lo cambia con F7 y se guarda en su cuenta. En chino y japonés la pantalla se manda en UTF-8 aunque `TERMINAL_ACENTOS` esté apagado |
| `TERMINAL_SONIDO` | true | Pitido (BEL) en errores y avisos |
| `TERMINAL_INACTIVIDAD_MIN` | 10 | Minutos sin teclas antes de cerrar la conexión (0 = nunca) |
| `TERMINAL_RETOMA_MIN` | 30 | Minutos que se guarda la tarea en curso si se corta la señal; después se suelta la tarea y se cierra la sesión |
| `TERMINAL_INTENTOS_MAX` | 10 | Intentos fallidos de entrada por pistola cada 15 minutos |
| `TERMINAL_TECLAS` | (vacía) | Cambios de teclas |
| `TERMINAL_SSH_CLAVE` | (vacía) | Contraseña SSH común de los equipos (opcional) |
| `TERMINAL_SSH_LLAVE` o `TERMINAL_SSH_LLAVE_ARCHIVO` | archivo en el volumen | Llave de host: en texto (gestor de secretos) o archivo fuera del repositorio |
| `TERMINAL_TELNET` | false | Enciende telnet (sin cifrar) |
| `TERMINAL_TELNET_PUBLICAR` | 127.0.0.1:2323 | Dónde publica Docker el puerto telnet |

**Antes de operar.** El modo terminal se **probó solo con simuladores**: un
cliente SSH de pruebas que pide pantallas de 20×16 y 80×24, y un cliente telnet
de 16×8 con NAWS, contra el servidor real. Antes de usarlo en piso, prueba con
cada modelo de pistola: que acepte la huella de la llave, que el tamaño de
pantalla se vea completo, que las teclas F1, F3 y F4 (o sus Ctrl) funcionen,
que el escáner mande Enter al final y que una etiqueta GS1-128 llene lote y
caducidad. Anota en el registro de cambios qué perfil y qué teclas usa cada
modelo.

---

## 14. Cobro 3PL

```mermaid
flowchart LR
  A(["billing.rate_set: tarifas por cliente<br/>con fecha de inicio"]) --> B["Elegir cliente, almacén y periodo"]
  B --> C["billing.run"]
  C --> D["Sale del libro de movimientos<br/>y la foto diaria de inventario"]
  D --> E(["Cobro"])
  E -.->|correrlo otra vez| F["Lo ya cobrado no se repite"]
  E -.->|tarifa nueva| G["No cambia lo ya cobrado"]
```

![Cobro 3PL](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cobro.png?raw=true)

1. Tarifas por cliente (dueño) con `billing.rate_set`: evento, tarifa,
   moneda (MXN por defecto) y fecha desde la que vale. Eventos:
   `receive_unit`, `receive_case`, `receive_pallet`, `putaway_unit`,
   `pick_unit`, `pick_line`, `pack_container`, `ship_order`,
   `storage_unit_day`, `return_unit`, `rma_received`, `rtv_order`,
   `vas_task`, `vas_unit`, `kit_unit`, `disposal_unit`.
2. **Análisis → Cobro 3PL**: elige cliente, almacén y periodo y corre el
   cobro (`billing.run`). Se puede correr varias veces: lo ya cobrado no se
   repite, y una tarifa nueva no cambia lo cobrado.
3. El cobro sale del libro de movimientos; el almacenaje diario usa la foto
   de inventario de cada día. Cada usuario solo cobra a los dueños de su
   alcance. Para exportarlo: reporte armable con fuente "cobro 3PL".

---

## 15. Patio y andenes

```mermaid
flowchart LR
  A(["Áreas, cajones y puertas"]) --> B["Ajustes de llegada: sin cita,<br/>fuera de horario, sello, estancia"]
  B --> C["Citas de andén"]
  C --> D{"¿Choca con otra cita<br/>en el mismo andén?"}
  D -->|sí| E["Se rechaza"]
  D -->|no| F(["Agendada: la caseta<br/>la valida al llegar"])
```

![Patio](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

**Patio** (caseta y patiero):
1. Áreas con `yard.area_create` (`entry`, `exit`, `parking`, `empty`,
   `wash`) y cajones con `yard.slot_create` (refrigerados si aplica).
2. Puertas de andén con `yard.door_set` (entrada, salida o ambas;
   refrigerada).
3. Ajustes: llegada sin cita (`yard.walk_in_action`), fuera de horario
   (`yard.off_window_action`), tolerancias temprano y tarde
   (`yard.appointment_early_minutes` 60, `yard.appointment_late_minutes` 30),
   sello obligatorio a lo que llega cargado, alerta de estancia larga (48 h),
   tiempo libre antes de detención (2 h; también por transportista).

**Andenes** (**Operación → Andenes**): citas con `dock.schedule` (andén,
entrada o salida, hora, minutos, transportista, equipo y sello esperados). Se
rechazan choques de horario en el mismo andén. La política de llegadas sin
cita en recepción es `inbound.appointment_policy`.

---

## 16. Labor

```mermaid
flowchart LR
  A(["Turnos y motivos<br/>de tiempo indirecto"]) --> B["Estándares por tipo de tarea"]
  B --> C["Tareas y tiempo indirecto<br/>que registra el piso"]
  C --> D(["Rendimiento por persona<br/>y turno contra el estándar"])
  C -.->|registro mal hecho| E["Anular con motivo"]
```

![Labor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

1. Turnos (`labor.shifts`) y motivos de tiempo indirecto
   (`labor.indirect_reasons`) en Ajustes.
2. **Análisis → Labor → Estándares**: por almacén y tipo de tarea
   (`pick`, `putaway`, `count`, `replenish`, `yard_move`…), segundos fijos,
   por unidad y por ubicación visitada (`labor.standard_set`). El anterior se
   conserva para la historia.
3. La pantalla muestra rendimiento por persona y turno contra el estándar, y
   el tiempo indirecto (juntas, limpieza, espera), que el supervisor puede
   registrar o anular con motivo.

---

## 17. Seguridad, auditoría y respaldos

![Seguridad](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/seguridad.png?raw=true)

### 17.1 Seguridad

```mermaid
flowchart LR
  A(["Acciones destructivas seguidas"]) --> B{"¿Pasa SECURITY_DESTRUCTIVE_MAX<br/>en la ventana?"}
  B -->|no| C(["Sigue"])
  B -->|sí| D["Usuario congelado y alerta"]
  D --> E["Revisar en Seguridad"]
  E --> F{"¿Legítimo?"}
  F -->|sí| G(["user.unfreeze"])
  F -->|no| H(["Rotar credenciales y revisar:<br/>OPERACION.md"])
```

- **Administración → Seguridad**: alertas de actividad inusual, sesiones
  congeladas y llaves de API. Una alerta se cierra con
  `security_alert.resolve`.
- Si alguien hace demasiadas acciones destructivas seguidas
  (`SECURITY_DESTRUCTIVE_MAX` en `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`), su
  usuario se congela y se avisa; se descongela con `user.unfreeze`.
- La app no puede borrar: revisa en **Seguridad → Diagnóstico**
  (`GET /api/doctor`) que lo confirme.
- Modelo de amenazas y guía de endurecimiento:
  [`docs/seguridad.md`](../../seguridad.md) y `SECURITY.md`.

### 17.2 Auditoría

![Auditoría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

Cada cambio queda en la bitácora con quién, cuándo, antes y después, sellada en
cadena (cada registro lleva el resumen del anterior). En **Administración →
Auditoría → Verificar la cadena** se detecta cualquier alteración hecha
directamente en la base. El rol `auditor` ve todo y no puede cambiar nada.

### 17.3 Respaldos

```mermaid
flowchart LR
  A(["pg_dump diario"]) --> B["Copia fuera del servidor"]
  B --> C["Cada mes: restaurar en<br/>una base de prueba"]
  C --> D["pnpm check"]
  D --> E{"¿Cadena, saldos y permisos bien?"}
  E -->|sí| F(["Respaldo probado"])
  E -->|no| G(["Investigar antes de<br/>confiar en ese respaldo"])
```

`docker compose --profile backup up -d` corre `pg_dump` diario. Prueba
restaurar al menos una vez al mes:

```bash
createdb almacen_prueba && pg_restore -d almacen_prueba respaldo.dump
DATABASE_URL=postgres://wms_app:...@host/almacen_prueba pnpm --filter @almacen/server check
```

`check` revisa la cadena de auditoría, que los saldos cuadren con los
movimientos y que la app no pueda borrar. También dice cuántos errores sin
resolver hay en la pantalla Errores.

### 17.4 Buscar un error con el código de rastreo

Cuando algo falla, la pantalla (o la pistola) muestra debajo del mensaje un
**Código de rastreo**, por ejemplo `4f3a9c1e`. Ese código une todo lo que
pasó en esa acción: el comando, quién lo hizo, cuánto tardó cada paso, los
eventos y trabajos que salieron y el error técnico.

```mermaid
flowchart TD
  A(["La persona ve un error<br/>con su código de rastreo"]) --> B["Te dicta los 8 caracteres<br/>o toca el código para copiarlo"]
  B --> C["Administración → Errores:<br/>escribe el código y Buscar"]
  C --> D{"¿Lo encontró?"}
  D -->|varios empiezan igual| E["Elige el completo<br/>de la lista"]
  E --> F
  D -->|sí| F["Lee Fallas y Error técnico:<br/>qué comando, quién y por qué"]
  D -->|no| G(["Revisa que sea de esta<br/>organización y de los últimos días"])
  F --> H{"¿Es un rechazo de negocio?<br/>(sin saldo, sin permiso)"}
  H -->|sí| I(["Explica a la persona o<br/>ajusta la regla o el permiso"])
  H -->|no, es una falla| J["Mira en la tabla si se repite<br/>(conteo, primera y última vez)"]
  J --> K["Pasa el código a quien<br/>mantiene el sistema"]
  K --> L(["Ya arreglado: Resolver,<br/>con una nota"])
```

Paso a paso:

1. Pide a la persona el **Código de rastreo** que salió con el error. En la
   web viene en letra chica debajo del mensaje; al tocarlo se copia completo.
   En la pistola está debajo del error en rojo. Bastan los primeros 8
   caracteres.
2. Entra a **Administración → Errores** (la ve quien tiene el permiso
   `support.view`: administración y el rol **Soporte técnico**).
3. Escribe el código en **Código de rastreo** y presiona **Buscar**. También
   puedes abrir directo `/errores?rastreo=4f3a9c1e`.
4. Lee el detalle:
   - **Fallas**: el comando que se rechazó y el mensaje que vio la persona.
   - **Error técnico**: el mensaje del sistema cuando fue una falla (no un
     rechazo de negocio).
   - **Comandos**: qué se ejecutó, quién y cuánto tardó.
   - **Pasos y tiempos**: cuánto tardó cada parte (preparar, regla del
     comando, guardar). Sirve cuando la queja es "está lento". Los pasos se
     guardan unas horas en la memoria del servidor; si ya no están, quien
     instaló puede guardarlos más tiempo con OpenTelemetry
     ([manual técnico, 16.2](../tecnico/estandar.md#162-observabilidad)).
   - **Eventos** y **Trabajos**: lo que salió hacia otros sistemas después.
5. En la tabla **Errores agrupados** el mismo error en el mismo lugar es un
   solo renglón con cuántas veces pasó. Filtra por **Nivel**: *Fallas* (lo
   que no debía pasar) o *Rechazos de negocio* (el sistema dijo que no a
   propósito: si uno se repite mucho, quizá hace falta capacitación o ajustar
   una regla). Filtra por **Origen**: servidor, worker, web, pistola o gateway
   de equipos (un escáner o impresora que no abre).
6. Cuando quede arreglado, presiona **Resolver** y escribe qué se hizo. Si el
   error vuelve a pasar, el renglón regresa solo.

Lo que **no** se guarda: lo que la persona escribió, contraseñas, tokens,
correos ni teléfonos. El registro y los errores se limpian antes de guardarse.

---

## 18. Cómo pedirle a una IA que configure tu almacén

Configurar un almacén es, en el fondo, escribir una lista de comandos con sus
datos. Una IA lo hace bien si le das tres cosas: **qué tienes** (tu layout y
tus productos), **qué reglas quieres** y **el catálogo exacto** de comandos que
puede usar. Tú conservas el control porque todo se ensaya antes de guardar y
lo grande pide aprobación de otra persona.

### 18.1 Dos caminos

| Camino | Para qué | Cómo |
|---|---|---|
| **Asistente integrado** (Análisis → Asistente → "Proponer una acción") | Una acción a la vez ("crea la zona FRIO refrigerada en TDA") | Propone **un** comando, lo **ensaya** y te muestra el resultado; no guarda nada. Tú lo ejecutas en Comandos. Nunca se le ofrecen comandos destructivos ni de usuarios, roles o llaves. Se enciende con `ai.enabled` y los permisos `ai.ask` / `ai.propose` (ver [`docs/ia.md`](../../ia.md)). |
| **Chat del asistente** (botón **Asistente** de la barra, en cualquier pantalla) | Preguntar, que te guíe con los manuales, rastrear errores, proponer acciones y flujos, probar escenarios en pruebas | Cada acción es una tarjeta con un botón; en producción pide escribir CONFIRMAR o la aprobación de otra persona (`ai.prod_confirmation`). Proveedor, privacidad y límites en **Ajustes → Asistente de IA**. Todo en [el manual del chatbot](../chatbot.md), con [capturas de cada función](../chatbot.md#guía-con-capturas-cada-función-paso-a-paso). |
| **IA externa** (Claude, ChatGPT, un modelo local) | Toda la configuración inicial de un almacén | Le pides la lista de comandos en JSON o las plantillas de Migración llenas; tú las ensayas y aplicas. |

### 18.2 Ejemplo real: la trastienda de una tienda de conveniencia

**Lo que le das a la IA**: `docs/MAPA.md` (comandos y permisos), la lista de
ajustes de este manual (sección 7.5) y la tabla de plantillas de reglas
(sección 9.8). Si puede leer archivos, también `docs/openapi.json` (el esquema
exacto de cada comando).

**El mensaje** (cópialo y cambia tus datos):

```text
Eres consultor de implementación de WMS. Vas a configurar almacen-abierto
usando SOLO los comandos de MAPA.md con los campos exactos de openapi.json.
No inventes comandos, campos ni valores de enum. Si te falta un dato, pregunta.

Mi almacén: trastienda de una tienda de conveniencia, código TDA, nombre
"Trastienda Sucursal Centro", Ciudad de México.
- Anaquel de secos: 1 pasillo (A), 3 racks, 4 niveles, 2 posiciones por nivel.
- Refrigerador de lácteos y carnes frías: 1 pasillo (F), 1 rack, 3 niveles, 2 posiciones.
- Anaquel de limpieza: 1 pasillo (Q), 1 rack, 3 niveles, 2 posiciones.
- Andén de recepción REC-01, preparación PREP-01, devoluciones DEV-01.
Reglas:
- Los químicos de limpieza nunca en la misma zona que los alimentos.
- Lo seco y lo húmedo no comparten ubicación.
- Perecederos (clase PEREC) salen FEFO y no se surten con menos de 3 días de vida;
  el resto FIFO.
- Lo refrigerado se recibe con temperatura de 0 a 4 °C; fuera de rango se rechaza.

Entrégame una lista JSON de { "command": ..., "input": ... } en el orden en que
deben ejecutarse, y al final una tabla con qué regla cubre cada comando.
```

**Lo que debe regresar** (respuesta revisada contra los esquemas; así se ve
una buena respuesta):

```json
[
  { "command": "warehouse.create", "input": { "code": "TDA", "name": "Trastienda Sucursal Centro", "timezone": "America/Mexico_City" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "AND", "name": "Andén", "kind": "dock" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "AND", "code": "REC-01", "role": "receiving" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SAL", "name": "Preparación", "kind": "staging" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "SAL", "code": "PREP-01", "role": "staging" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "DEV", "name": "Devoluciones", "kind": "returns" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "DEV", "code": "DEV-01", "role": "returns" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SECOS", "name": "Anaquel de secos", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "SECOS", "role": "storage", "aisles": ["A"], "racks": 3, "levels": 4, "positions": 2, "kind": "shelf" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "FRIO", "name": "Refrigerador 0 a 4 °C", "kind": "cold" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "FRIO", "role": "storage", "aisles": ["F"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf", "temperatureClass": "refrigerated" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "QUIM", "name": "Limpieza", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "role": "storage", "aisles": ["Q"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf" } },
  { "command": "item_class.create", "input": { "code": "PEREC", "name": "Perecederos" } },
  { "command": "storage_group.create", "input": { "code": "ALIMENTO", "name": "Alimento", "category": "food_safety", "preferredZoneCodes": ["SECOS", "FRIO"] } },
  { "command": "storage_group.create", "input": { "code": "QUIMICO", "name": "Químico de limpieza", "category": "chemical", "preferredZoneCodes": ["QUIM"] } },
  { "command": "storage_group.create", "input": { "code": "SECO", "name": "Seco", "category": "moisture" } },
  { "command": "storage_group.create", "input": { "code": "HUMEDO", "name": "Húmedo", "category": "moisture" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "QUIMICO", "groupB": "ALIMENTO", "separation": "zone", "warehouseCode": "TDA", "note": "NOM-251-SSA1-2009 5.4.2" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "SECO", "groupB": "HUMEDO", "separation": "location", "warehouseCode": "TDA" } },
  { "command": "storage_group.restrict", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "groupCode": "QUIMICO", "mode": "only" } },
  { "command": "storage_group.assign", "input": { "groupCode": "HUMEDO", "targetKind": "item_class", "targetCode": "PEREC" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "TDA", "value": "FIFO" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "FEFO" } },
  { "command": "setting.set", "input": { "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "PEREC", "value": 3 } },
  { "command": "setting.set", "input": { "key": "inbound.require_temperature", "scopeKind": "item_class", "scopeCode": "PEREC", "value": true } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_range_c", "scopeKind": "item_class", "scopeCode": "PEREC", "value": { "min": 0, "max": 4 } } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_out_of_range_action", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "reject" } }
]
```

Fíjate en tres cosas que una buena respuesta hace y una mala no: usa los
valores exactos de los enums (`cold`, `refrigerated`, `food_safety`), respeta
el orden (la zona antes de sus ubicaciones, la clase antes de sus ajustes) y
explica de dónde sale cada regla. Faltan a propósito los artículos y sus
grupos `SECO`, `ALIMENTO` y `QUIMICO`: se asignan cuando existan sus clases o
familias, y la IA debe decirlo en vez de inventarlas.

### 18.3 Ensayar y aplicar lo que propuso la IA

```mermaid
flowchart TD
  A(["Propuesta de la IA"]) --> B{"¿Cuánto es?"}
  B -->|unos comandos| C["Comandos: Ensayar"]
  B -->|varios por API| D["Llave mínima y dryRun"]
  B -->|cientos| E["Plantillas de Migración"]
  C --> F{"¿Pasa el ensayo?"}
  D --> F
  E --> F
  F -->|no| G["Corregir o pedir a la IA<br/>que lo arregle"]
  G --> F
  F -->|sí| H(["Ejecutar"])
  A -.->|reglas propias| I["Borrador, simular y en prueba:<br/>9.3"]
```

1. **Uno por uno, en pantalla**: **Administración → Comandos**, busca el
   comando y llena su formulario con los valores del `input` (las listas y
   objetos se escriben en JSON, como en el ejemplo). Oprime **Ensayar (no
   guarda)**; si pasa, **Ejecutar**.
2. **Todo junto, por API**, con una llave de API de permisos mínimos y
   vencimiento corto (`apikey.create`; nunca le des a la IA ni a un script una
   llave con `*`). Primero en ensayo:
   ```bash
   curl -s -X POST "$WMS_URL/api/commands/zone.create" \
     -H "Authorization: Bearer $WMS_LLAVE" -H "Content-Type: application/json" \
     -d '{"input":{"warehouseCode":"TDA","code":"FRIO","name":"Refrigerador 0 a 4 °C","kind":"cold"},"dryRun":true}'
   ```
   y cuando todos pasen, otra vez sin `"dryRun": true`.
3. **Por archivo**, para lo masivo (cientos de artículos o ubicaciones): pídele
   a la IA que llene las **plantillas de Migración** a partir de tu hoja de
   cálculo. La validación del lote corre cada fila en ensayo, y el lote se
   puede revertir.
4. Las reglas propias que te proponga, créalas como **borrador**, **Simúlalas**
   (sección 9.4) y déjalas unos días **en prueba** antes de activarlas.

### 18.4 Para cambiar el código, no la configuración

Si lo que pides ya no es configuración sino una función nueva, `AGENTS.md` en
la raíz del repo le explica a cualquier asistente de código las reglas que no
se rompen (todo es un comando, el inventario se mueve y no se edita, nada se
borra) y le pide trabajar en la capa `local` para no tocar el núcleo.

---

## 19. Lista de arranque

Antes de operar el primer día:

- [ ] Contraseñas de `.env` cambiadas; app conectada como `wms_app`; diagnóstico dice que no puede borrar.
- [ ] MFA activo para administración (y supervisión, recomendado).
- [ ] Almacén con nave, zonas, pasillos, racks y ubicaciones; la vista previa de la generación revisada.
- [ ] Andén de recepción, preparación, embarque, devoluciones y cuarentena creados.
- [ ] Dueños, proveedores, clientes y transportistas.
- [ ] Clases, familias y grupos; matriz de compatibilidad y restricciones.
- [ ] Artículos con medidas, peso, empaques (TI × HI que cuadre) y códigos de barras.
- [ ] Ajustes de recepción, acomodo, rotación, empaque y aprobaciones revisados en **Ajustes** con un SKU de prueba.
- [ ] Usuarios con roles y alcance mínimos.
- [ ] Inventario inicial cargado por Migración y aprobado por otra persona; conteo de arranque.
- [ ] Reglas propias simuladas y en prueba; las que bloquean, activadas con aprobación.
- [ ] Tema y pantallas RF del almacén.
- [ ] Respaldo diario activo y una restauración de prueba hecha.
