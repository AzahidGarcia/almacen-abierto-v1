# ADR 0009: Rust en las rutas calientes y app de escritorio

## En una pantalla

- **Qué es:** decisión de no portar a Rust el núcleo de "mover" ni la asignación de surtido (se midió; el camino rápido en SQL de mover ya está conectado) y de ofrecer una app de escritorio opcional con Tauri 2.
- **Ve directo a:** [Parte 1: Rust](#parte-1-portar-a-rust-mover-y-la-asignación-de-surtido) · [Actualización: función SQL de mover](#actualización-ola-6-se-conectó-la-función-sql-de-mover) · [Parte 2: Tauri](#parte-2-app-de-escritorio-con-tauri-2)

Fecha: 2026-12-23 · Estado: aceptada (parte 1: no portar a Rust; el camino rápido en SQL de mover ya está conectado, ver [Actualización](#actualización-ola-6-se-conectó-la-función-sql-de-mover); parte 2: Tauri como envoltura opcional)

Prototipo, pruebas y scripts de medición: [native/](../../native/README.md).
App de escritorio: [apps/desktop/](../../apps/desktop/README.md).

## Parte 1: ¿portar a Rust "mover" y la asignación de surtido?

### Contexto

En los almacenes lo más valioso es que cada lectura de la pistola responda al
instante. `inventory.move` es el comando más usado en piso y ya se optimizó de
28 a 12 idas y vueltas a la base (migración 140). Con 50 operadores a la vez,
Node llega cerca del 100% de CPU y buena parte es escribir al socket; Postgres
gasta unos 3.4 ms de CPU por movimiento y Node unos 1.7 ms. La pregunta del
dueño: ¿conviene usar algo más moderno y rápido, como Rust, donde rinda, sin
reescribir todo (hay 426 pruebas en verde)?

Opciones medidas, todas con los mismos datos y movimientos que el bench del
servidor (1,000 ubicaciones, 200 artículos, movimientos de 1 pieza):

- **bus**: el comando actual en TypeScript.
- **cliente TS, 2 viajes**: la lógica del caso común en TypeScript, pero
  pidiendo todo en un viaje (lecturas y bloqueo del saldo) y escribiendo en
  otro. Es el control: separa "menos viajes" de "otro lenguaje".
- **cliente Rust, 2 viajes**: exactamente lo mismo, en Rust con tokio-postgres
  (un binario aparte, `native/rust`).
- **función PL/pgSQL**: el comando completo en una sola llamada a la base
  (`wms_proto.mover`), llamada desde Node y desde Rust.

Las variantes rápidas solo atienden el caso común; si el movimiento tiene
lote, serie, bloqueo, reglas propias, límites físicos, mezclas prohibidas,
saldo insuficiente, etc., se deshace y corre el bus de siempre. La prueba de
paridad (`native/bench/paridad.ts`) corre 309 casos (300 comunes y 9 que deben
irse al camino normal) y confirma que las cuatro variantes dejan la base
**idéntica** al bus: saldos, libro de movimientos, bitácora, eventos, fallas y
auditoría, además de los mismos resultados y mensajes de error. La prueba se
revisa a sí misma: una copia con una pieza de diferencia sale "diferente".

### Números

Máquina: 4 CPU, 15 GB, Postgres 16 en la misma máquina, compartida con otros
cuatro agentes que corrían pruebas al mismo tiempo (por eso se dan rangos).
5,000 movimientos medidos por corrida, 3 corridas intercaladas, mediana. CPU en
milisegundos por movimiento; "cliente" es el proceso de Node o de Rust.

**50 operadores a la vez** (la meta del plan es mediana menor a 100 ms):

| Variante | Viajes | Movimientos/s (rango) | Mediana ms (rango) | p95 ms | CPU cliente | CPU Postgres | CPU total |
|---|---|---|---|---|---|---|---|
| bus (actual) | 12 | 532 (478 a 540) | 90 (89 a 102) | 136 | 1.41 | 3.02 | 4.43 |
| cliente TS, 2 viajes | 2* | 914 (808 a 991) | 52 (49 a 56) | 94 | 0.60 | 2.38 | 2.98 |
| función PL/pgSQL desde Node | 1 | 1,554 (1,161 a 1,724) | 26 (26 a 34) | 67 | 0.10 | 1.88 | 1.98 |
| cliente Rust, 2 viajes | 2 | 1,457 (1,334 a 1,820) | 31 (25 a 34) | 65 | 0.10 | 2.10 | 2.20 |
| función PL/pgSQL desde Rust | 1 | 1,705 (1,523 a 1,997) | 24 (22 a 25) | 68 | 0.04 | 1.79 | 1.82 |

**Un solo operador** (latencia sin competencia):

| Variante | Mediana ms | p95 ms | CPU cliente | CPU Postgres |
|---|---|---|---|---|
| bus (actual) | 3.2 | 6.3 | 2.12 | 1.95 |
| cliente TS, 2 viajes | 2.3 | 5.4 | 0.93 | 1.54 |
| función PL/pgSQL desde Node | 1.8 | 3.1 | 0.25 | 1.37 |
| cliente Rust, 2 viajes | 1.9 | 3.2 | 0.24 | 1.58 |
| función PL/pgSQL desde Rust | 1.5 | 2.3 | 0.08 | 1.21 |

\* El contador de viajes marca 3 para el cliente TS: postgres.js manda lo que
pasa de 1 KB de inmediato y el resto un instante después, sin esperar
respuesta. Espera 2 veces, igual que el de Rust.

**Asignación de surtido** (`allocateOrder`, sin portar; `wave.release` de 400
pedidos de 5 líneas, una sola conexión):

| Medida | Total | Por línea |
|---|---|---|
| Tiempo | 7.7 s | 3.8 ms |
| Viajes a la base | 45,653 | 22.8 |
| CPU de Node | 3.6 s | 1.80 ms |
| CPU de Postgres | 4.3 s | 2.17 ms |

### Lo que dicen los números

1. **Lo que pesa son los viajes, no el lenguaje.** Bajar de 12 viajes a 1
   triplica los movimientos por segundo y baja la mediana de 90 a 26 ms con 50
   a la vez, desde Node, sin Rust. También baja el CPU de Postgres de 3.0 a
   1.9 ms por movimiento: cada viaje es una consulta más que Postgres tiene que
   recibir, planear y contestar.
2. **Rust solo gana cuando la lógica se queda en el cliente.** Con la misma
   lógica y 2 viajes, Rust da 1.6 veces más movimientos por segundo que
   TypeScript (1,457 contra 914) porque gasta 0.10 ms de CPU en vez de 0.60.
   Pero si el trabajo se hace en la base, el cliente casi no gasta (0.10 ms en
   Node, 0.04 en Rust) y la diferencia queda dentro del ruido (1,554 contra
   1,705, con rangos que se enciman).
3. **Con un solo viaje, el límite es Postgres.** A 1.8 a 1.9 ms de CPU por
   movimiento, 4 CPU dan como techo unos 2,000 movimientos por segundo, que es
   lo que se midió. Ningún cliente, en ningún lenguaje, pasa ese techo.
4. **La asignación está limitada por idas y vueltas.** 22.8 viajes por línea:
   cada línea resuelve 4 ajustes multinivel (estrategia, vida útil mínima,
   surtir de almacenaje, surtir por unidad) y cada uno hace 4 consultas en fila
   (`buildCandidates` en `core/config.ts`: artículo-almacén, clases, familias y
   el ajuste). Node y Postgres se turnan (CPU total ≈ tiempo). Rust bajaría la
   mitad de Node, a lo mucho el doble de rápido; resolver esos ajustes una vez
   por artículo dentro del comando quitaría unos 14 de los 22.8 viajes y la
   mayor parte del CPU de los dos lados, en TypeScript (estimado, no medido).

Lo que el prototipo de Rust no incluye, y que tendría que hacer en producción:
HTTP, sesión, validación de entrada (aquí la hace Node con zod), permisos,
capas locales y reglas en código. Un servicio de Rust real gastaría más de lo
medido y agregaría un salto de red entre Node y Rust. Un complemento dentro de
Node (napi-rs) no evita eso: no puede usar la transacción de postgres.js, así
que tendría que llevarse el bus completo (bitácora, idempotencia, auditoría,
eventos) para que el comando siga siendo una sola transacción.

### Decisión

- **No portar a Rust** `inventory.move` ni `allocateOrder`. La ganancia de
  Rust sobre TypeScript desaparece cuando se quitan los viajes a la base, y el
  costo es alto: un segundo lenguaje y su cadena de compilación en el CI y en
  la imagen de Docker, las reglas de negocio duplicadas en dos lenguajes, y un
  proyecto que el dueño pidió mantener sencillo y comentado para que otros lo
  mantengan.
- **Para mover, el siguiente paso es un camino rápido en una sola llamada a
  la base**, decidido por el dueño y hecho en una rama propia (no en esta,
  para no chocar con el trabajo de optimización en TypeScript que corre en
  paralelo). Hecho en la ola 6, ver la actualización de abajo:
  1. Pasar `native/sql/mover_rapido.sql` a una migración (`wms.mover_rapido`).
  2. Que el handler de `inventory.move` lo llame primero y, si responde
     "camino normal", siga con `applyMovement` como hoy.
  3. Pasar la prueba de paridad a `apps/server/test` para que corra en el CI.
  4. Agregar una prueba que falle si cambian `core/inventory.ts`,
     `core/location-rules.ts`, `core/custom-rules.ts` u `core/owner-scope.ts`
     sin revisar la lista de casos de `wms_proto.motivo_camino_normal`. Es el
     riesgo principal: una regla nueva en TypeScript que el camino rápido no
     conozca se saltaría en silencio.
  Ganancia esperada con 50 a la vez: de unos 530 a unos 1,500 movimientos por
  segundo, mediana de 90 a unos 26 ms y un tercio menos de CPU en Postgres.
- **Si se prefiere no tener reglas en SQL**, el cliente TS de 2 viajes da casi
  el doble que hoy (914/s, 52 ms) sin salir de TypeScript; es la opción de
  menor riesgo.
- **Para la asignación**, resolver los ajustes multinivel una vez por artículo
  y comando (memo dentro de la transacción, como `core/lookup-memo.ts`), en
  TypeScript. Medir después con `native/bench/medir.ts` (parte 3).
- **Cuándo revisar esta decisión:** si con un solo viaje por movimiento el CPU
  de Node vuelve a ser el límite (por ejemplo, por HTTP y JSON con cientos de
  pistolas), o si aparece un cálculo pesado en memoria (optimización de rutas
  de surtido, acomodo con muchas restricciones, cartonización 3D). Ahí Rust sí
  rinde, como función pura sin base de datos, con napi-rs.

### Consecuencias

- El prototipo queda en `native/` como evidencia y como base del siguiente
  paso. No se compila en el CI ni entra a la imagen.
- La toolchain de Rust ya estaba instalada en la máquina de trabajo (cargo
  1.97); no hubo que instalarla. Crates usados en el prototipo, de crates.io:
  tokio, tokio-postgres, serde, serde_json y uuid.
- Los números son de una máquina compartida y con Postgres local. Con la base
  en otro equipo cada viaje cuesta más (de 0.2 a 1 ms en la misma red), así que
  bajar de 12 viajes a 1 pesa todavía más que aquí, y el lenguaje del cliente
  todavía menos.

### Actualización (ola 6): se conectó la función SQL de mover

Fecha: 2026-12-23. El dueño aprobó conectar la función, con una condición:
que una prueba compare TypeScript y SQL en cada regla, para que ninguna regla
nueva se quede sin revisar en SQL. Así quedó:

- **Migración 200** (`apps/server/src/db/migrations/200_mover_rapido.sql`),
  esquema `wms`, comentada en español:
  - `wms.mover_rapido_hechos()`: una consulta con todo lo que hay que revisar
    (artículo por SKU, origen, destino, bloqueos, contenido del destino,
    compartimentos, slots, reglas de la organización).
  - `wms.mover_rapido_motivo()`: `NULL` si es el caso común o el motivo para
    ir al camino normal (lote, serie, peligroso, bloqueo, temperatura,
    capacidad física, mezclas, reglas propias, grupos, dueños por ubicación…).
  - `wms.mover_rapido()`: si el caso es común, escribe saldos, movimiento y
    evento; si no, devuelve `{"normal": motivo}` **sin haber escrito nada**.
- **Dónde se llama:** dentro del handler de `inventory.move`
  (`modules/inventory.ts` → `core/mover-rapido.ts`), en la transacción del
  bus. El bus sigue haciendo lo de siempre (validar con zod, permisos,
  almacén, usuario congelado, idempotencia, bitácora, reglas al final,
  eventos después del commit). Si la función dice "camino normal", el
  handler sigue con `applyMovement` en la misma transacción y da el resultado
  o el mensaje de error de siempre. Antes de llamarla, TypeScript revisa sin
  otro viaje lo que la función no ve: ensayo, lote/serie/dueño escaneado,
  reglas de destino registradas en código y reglas propias del punto
  `location.validate` (de la base, en código o de una simulación).
- **Interruptor** `inventory.move_fast_path` (configuración multinivel,
  organización y almacén, encendido por defecto). Se resuelve con
  `core/config.ts` con los ajustes que el bus ya leyó, así que apagado cuesta
  lo mismo que antes (26 consultas, 12 idas y vueltas).
- **Paridad como prueba del repo** (`apps/server/test/mover-paridad.test.ts`):
  dos copias idénticas de la base, una con el camino rápido apagado y otra
  encendido; los mismos 360 pasos: 310 movimientos comunes y 50 casos (uno o
  más por cada motivo del camino normal, ensayo, idempotencia, estado dañado,
  nota, alcance por dueño, reglas en código, interruptor por almacén y reglas
  de toda la organización). Exige el mismo resultado o error en cada paso, el mismo camino
  esperado y la base idéntica al final (saldos, libro, bitácora, eventos,
  fallas y auditoría). Se probó a mano que falla si se quita una revisión del
  SQL.
- **Guardia de reglas** (`apps/server/test/mover-guardia.test.ts`, sin base):
  `core/mover-rapido-reglas.ts` lista cada validación de mover y cómo la
  atiende el camino rápido (`sql`, `camino_normal`, `bus`, `base` o
  `no_aplica`, con su motivo o su porqué) y guarda una huella del código de
  cada función que valida al mover (`applyMovement`, `location-rules`,
  `owner-scope`, `custom-rules`, `storage-groups`, búsquedas del handler…).
  La prueba falla, con instrucciones en español, si cambia una de esas
  funciones, si aparece una llamada nueva con nombre de validación, si hay un
  código de regla (`rule: '...'`) sin declarar, o si los motivos de la lista
  no son exactamente los que devuelve el SQL.
- **Un hallazgo al medir:** escrita como función `LANGUAGE sql`, Postgres 16
  volvía a planear la consulta de hechos en cada llamada (unos 3 ms de plan
  contra 0.5 ms de ejecución). Como PL/pgSQL con `plan_cache_mode =
  force_generic_plan` el plan se guarda por conexión desde la primera llamada
  (la función completa baja a 1.2 ms).

**Números**, misma máquina (4 CPU, compartida con otros agentes), `pnpm bench`
completo dos veces seguidas: con `BENCH_CAMINO_RAPIDO=0` (apagado, igual que
antes) y encendido.

| Medida | Apagado (antes) | Encendido | Cambio |
|---|---|---|---|
| 10,000 movimientos con 50 a la vez | 615 por segundo | 925 por segundo | +50% |
| Mediana / p95 de `inventory.move` con 50 a la vez | 78 / 111 ms | 51 / 77 ms | −35% |
| bench-rf `inventory.move`: consultas / idas y vueltas | 26 / 12 | 10 / 6 | |
| bench-rf con 50 a la vez p50 / p95 | 85 / 109 ms | 55 / 73 ms | −35% |
| bench-rf CPU de Node con 50 a la vez | 121% | 73% | |
| bench-rf en vacío p50 / p95 | 7 / 10 ms | 9 / 12 ms | ver nota |

Nota sobre "en vacío": el pool de 60 conexiones de postgres.js las usa por
turno, así que las 45 muestras en vacío caen cada una en una conexión donde
la función todavía no había corrido, y pagan una sola vez compilarla y
planearla (unos 5 a 9 ms). Ya caliente, uno tras otro, mover tarda 3.5 a 4 ms
contra 6 a 8 ms del camino normal (medido aparte, intercalando apagado y
encendido). En producción eso pasa una vez por conexión al arrancar.

¿Por qué no los 26 ms del prototipo? El prototipo hacía también el trabajo del
bus dentro de la función (1 viaje). Aquí el bus sigue igual, para no duplicar
permisos, idempotencia, bitácora ni reglas: quedan 6 idas y vueltas (BEGIN;
organización, usuario, bitácora y reglas; almacén del alcance; la función;
cierre de bitácora; COMMIT). Si hiciera falta más, lo siguiente sería juntar
la búsqueda del almacén con la primera ida y vuelta del bus y mandar el
cierre de la bitácora junto con el COMMIT; ninguna de las dos se ha medido.

Qué sigue igual: el prototipo de `native/` se queda como evidencia y no lo
usa el servidor; Rust sigue descartado para mover y para la asignación.

## Parte 2: app de escritorio con Tauri 2

### Contexto

La PWA ya se instala desde el navegador en Windows, macOS, Linux, Android e
iOS. La pregunta es si vale la pena una app de escritorio nativa para las
computadoras de oficina y de muelle.

### Ventajas frente a la PWA instalada

- **Impresoras locales:** las impresoras de red (ZPL, puerto 9100) ya las
  maneja el servidor (`printer.register`). Lo que la PWA en general no puede
  es mandar ZPL crudo a una impresora USB conectada a esa computadora (depende
  del navegador y del controlador); la app nativa sí, con un comando propio.
- **Escáneres por puerto serie:** los lectores en modo teclado ya funcionan en
  la PWA. Los de puerto serie (o básculas) solo se leen en Chrome y Edge con
  Web Serial (no en Firefox ni Safari) y la persona tiene que dar permiso al
  puerto; en la app nativa se leen con el crate `serialport` en las tres
  plataformas.
- **Arranque con el sistema:** la app se abre sola al iniciar sesión (ya está
  en la configuración mínima, plugin autostart). Con la PWA se puede en Chrome
  y Edge, configurándolo a mano en cada equipo o por política del
  administrador; no en Safari ni Firefox.
- **Una sola ventana**, ícono propio en la barra y sin barra del navegador.
- Tamaño chico: Tauri usa el navegador del sistema (WebView2, WKWebView,
  WebKitGTK), así que el instalador pesa pocos MB; Electron empaqueta su propio
  Chromium y pesa decenas de veces más.

### Costos

- **Firma de código.** Sin firma, Windows muestra SmartScreen y macOS bloquea
  la app. Apple Developer Program: 99 USD al año (firma y notarización).
  Windows: certificado de firma de código de una autoridad (cientos de USD al
  año) o el servicio de firma de Microsoft en Azure (cuota mensual baja;
  revisar precio y requisitos vigentes). Linux no lo exige.
  Las llaves van como secretos del CI, nunca en el repositorio.
- **Actualizaciones.** La interfaz se actualiza sola porque viene del servidor.
  Solo el cascarón nativo necesita actualizarse, y casi nunca; si se agrega el
  actualizador de Tauri, requiere su propia llave de firma y un lugar donde
  publicar las versiones (encaja con `UPDATE_CHECK_URL`).
- **Compilación por plataforma.** Cada instalador se arma en su sistema (tres
  máquinas de CI); macOS no se puede compilar desde Linux.
- **Diferencias de navegador.** WebKitGTK en Linux y WKWebView en macOS no son
  Chrome: hay que probar la PWA en ellos (Playwright ya prueba WebKit).
- **Seguridad.** Una página del servidor con acceso a funciones nativas amplía
  lo que un XSS puede hacer. Por eso la configuración mínima no da ningún
  permiso nativo a las páginas del servidor; los puentes (impresora USB,
  puerto serie) se agregarían como comandos propios, uno por función, con
  permiso solo para la dirección del servidor configurada y con una lista de
  impresoras y puertos elegida en la propia computadora, nunca por la página.

### Decisión

- Ofrecer la app de escritorio como **opcional**, para puestos fijos (oficina,
  muelle, empaque). La PWA sigue siendo el camino principal y el único en
  celulares y pistolas.
- La envoltura carga la PWA desde el servidor de cada instalación (no se
  empaqueta una copia), para que interfaz y servidor siempre tengan la misma
  versión y la sesión (cookie `SameSite=Strict`) funcione sin cambios.
- Configuración mínima en `apps/desktop` (sin `package.json`, para no tocar el
  lockfile de pnpm). No se compiló aquí: la máquina no tiene GTK ni WebKitGTK;
  `cargo check` se detiene en `gdk-sys` buscando `gdk-3.0`. Los pasos para
  compilarla están en `apps/desktop/README.md`.
- Antes de repartirla: cambiar el identificador provisional por uno de un
  dominio propio, conseguir la firma de Windows y macOS, y agregar un trabajo
  de CI por plataforma.
- Los puentes de impresora USB y puerto serie quedan como siguiente paso, cuando
  un piloto real los pida.
