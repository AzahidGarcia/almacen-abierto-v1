# Procesos de almacén: índice del research y brechas

Aquí está el research de procesos que se hizo bloque por bloque, como lo
haría un consultor de implementación: cada documento describe los procesos
del bloque con sus variantes y excepciones de piso, quién los hace, qué se
configura, las fuentes públicas consultadas y una matriz de brechas con el
estado antes y después, con su evidencia (prueba, comando o pantalla).

La matriz contra el plan completo del proyecto está en
[../cumplimiento.md](../cumplimiento.md). Los diagramas del sistema, en
[../diagramas.md](../diagramas.md).

## 1. Índice

| Bloque | Documento | Qué cubre |
|---|---|---|
| Ubicaciones e ítems | [ubicaciones.md](ubicaciones.md) | Jerarquía nave-zona-pasillo-rack-nivel-posición, generación con máscara, capacidad por peso, volumen y unidades, mezclas, compatibilidad producto-ubicación (temperatura, controlados, peligrosos), slot fijo, bloqueos, maestro de artículo y empaques |
| Entradas | [entradas.md](entradas.md) | ASN y orden de compra, recepción ciega y por tarima, calidad y cuarentena, acomodo dirigido, cross-dock en recepción y 20+ excepciones de andén |
| Surtido y empaque | [surtido.md](surtido.md) | Asignación, olas y plantillas, surtido discreto, por lote, cluster, zona en relevo y sin ola, excepciones de surtido, decisión ante faltante, empaque y cartonización |
| Carga de camión | [carga.md](carga.md) | Armado de la carga, escaneo al subir, orden por parada, sello, documentos y 856 |
| Patio y andenes | [patio.md](patio.md) | Áreas y cajones, caseta, citas, movimientos del patiero, sellos, salida y alertas de tiempo |
| Labor | [labor.md](labor.md) | Estándares por tipo de tarea, tiempo real, turnos, tiempo indirecto y rendimiento |
| Control de inventario | [inventario.md](inventario.md) | Físico y cíclico (ABC, por evento, ciego), exactitud, ajustes y su aprobación por cantidad y valor, estados, retenciones, traspasos, cambios administrativos y reabasto |
| Devoluciones, VAS y cobro 3PL | [devoluciones-vas.md](devoluciones-vas.md) | RMA, destrucción, devolución a proveedor, kits, servicios de valor agregado y cobro por evento |
| Escalas de operación | [escalas.md](escalas.md) | Tienda de conveniencia, plaza comercial con inquilinos y CEDIS de 50,000 artículos, con mediciones reales |
| Reglas de almacenaje | [reglas-almacenaje.md](reglas-almacenaje.md) | Familias y grupos, segregación (húmedo-seco, químico-alimento, crudo-cocido), compartimentos, medidas de nave y rack, reglas de acomodo y rotación (FIFO, FEFO, FMFO, por lote) |
| Reglas propias | [reglas-propias.md](reglas-propias.md) | Cómo una empresa crea, prueba, simula, activa y versiona sus propias reglas sin programar |
| Contenedores | [contenedores.md](contenedores.md) | Unidades de medida y jerarquía de empaque, LPN anidado (sub-LPN y detalle), armado de tarimas, cajas, SSCC y GS1-128, con tarimas y productos reales |
| Administración sin programar | [administracion.md](administracion.md) | Campos personalizados, reportes armables con XLSX, roles editables, ajustes por artículo-almacén y surtido sin red |
| Nichos | [nichos.md](nichos.md) | 19 tipos de almacén (farmacia, frío, moda, refacciones, construcción, muebles…), su regulación, reglas, indicadores y cobertura; 85 productos reales con fuente y cuatro escenarios de demostración |

## 2. Matriz de brechas consolidada

Conteo de las filas de la matriz de cada documento, en la columna "después".
"Cumple" incluye filas que describen el comportamiento esperado ("rechazado
salvo confirmación", "bloqueado en la base"). Las filas "escrita, no corrida
aquí" son pruebas de Playwright que corre el CI.

| Bloque | Filas | Cumple | Parcial | Falta | Lo que no está completo |
|---|---|---|---|---|---|
| [Ubicaciones](ubicaciones.md) | 49 | 49 | 0 | 0 | — |
| [Entradas](entradas.md) | 43 | 42 | 1 | 0 | "Ubicación más cercana" es orden de recorrido, sin coordenadas |
| [Surtido y empaque](surtido.md) | 35 | 35 | 0 | 0 | — |
| [Carga](carga.md) | 36 | 34 | 2 | 0 | Remolque ligado al patio (después lo cerró la integración: `integracion.test.ts` › "el remolque registrado en caseta queda ligado a la carga…"); alerta de carga retrasada (solo se reporta al embarcar) |
| [Patio](patio.md) | 42 | 42 | 0 | 0 | — |
| [Labor](labor.md) | 20 | 20 | 0 | 0 | — |
| [Control de inventario](inventario.md) | 50 | 50 | 0 | 0 | — |
| [Devoluciones y VAS](devoluciones-vas.md) | 32 | 32 | 0 | 0 | — |
| [Escalas](escalas.md) | 29 | 28 | 1 | 0 | La venta del punto de venta entra como pedido, no como consumo directo |
| [Reglas de almacenaje](reglas-almacenaje.md) | 48 | 48 | 0 | 0 | — |
| [Reglas propias](reglas-propias.md) | 37 | 37 | 0 | 0 | — |
| [Contenedores](contenedores.md) | 27 | 27 | 0 | 0 | — |
| [Administración](administracion.md) | 26 | 25 | 0 | 0 | Prueba e2e sin red: la corre el CI, no se corrió en la máquina del bloque |
| [Nichos](nichos.md) | 10 | 9 | 0 | 1 | Escenarios de construcción, muebles, bebidas, abarrotes, 3PL y químicos |
| **Total** | **484** | **478** | **4** | **1** | más 1 prueba e2e que solo corre en CI |

Lo que esta tabla **no** dice: cada bloque midió contra lo que él mismo
investigó. Las brechas que cada documento dejó en su sección "Pendiente" no
siempre tienen fila en su matriz; están resumidas abajo.

### 2.1 Cobertura por nicho

De [nichos.md](nichos.md), sección 2, revisada contra el código actual:

| Cobertura | Nichos |
|---|---|
| cumple (con escenario de escala) | Tienda de conveniencia (`seed:escala tienda`), plaza comercial (`seed:escala plaza`) |
| parcial alto (con escenario `seed:nicho`) | Refrigerados y congelados (`frio`), farmacia y dispositivos (`farmacia`), refacciones (`refacciones`), moda y calzado y e-commerce de pieza suelta (`moda`), 3PL multicliente (con la plaza) |
| parcial | Abarrotes, bebidas, hospital, químicos, electrónica, construcción, cosméticos, libros, agrícola, mascotas |
| falta lo central | Mueblería y voluminosos (falta la pieza de varias cajas) |

Desde que se escribió esa ficha, la integración cerró una de sus brechas de
prioridad 1: **familias que no se mezclan** (húmedo con seco, alimento con
químico, crudo con cocido) ya existen (`reglas.test.ts` › "misma ubicación:
seco y húmedo no se juntan…", "siempre abajo: lo crudo nunca encima de lo
listo para comer…"). La etiqueta GS1-128 ya se genera y también se lee: al
escanearla, `parseGs1` llena artículo, lote, caducidad, serie, cantidad y SSCC;
solo falta el peso dentro del código (AI 310n), que quedó en prioridad 2.

### 2.2 Pendientes de los bloques, agrupados por tema

Resumen de las secciones "Pendiente" de cada documento. Prioridad 1 impide
operar un nicho o deja un control obligatorio a mano; 2 se hace a mano con
riesgo; 3 es mejora. Donde algo ya se cerró después, se dice.

| Prio | Tema | Qué falta | Documento |
|---|---|---|---|
| 1 | Trazabilidad | Lote hacia adelante: a qué clientes, pedidos y embarques salió un lote, en una consulta exportable (retiro de producto) | [nichos](nichos.md) |
| 1 | Voluminosos | Pieza de varias cajas (juego que se recibe, guarda, surte y embarca completo) | [nichos](nichos.md) |
| 2 | Lectura de códigos | Leer el peso dentro de la etiqueta GS1-128 al escanear (AI 310n); lote, caducidad, serie, cantidad y SSCC ya se leen | [nichos](nichos.md) |
| 2 | Peso variable | Saldo en peso además de piezas, diferencias de peso en conteo, recepción por peso | [ubicaciones](ubicaciones.md), [entradas](entradas.md) |
| 2 | Contenedores y surtido | Surtir un LPN completo sin desarmarlo; contar dentro de un LPN; cargar una tarima sube sus cajas; tarima mixta sin pedido único | [contenedores](contenedores.md), [surtido](surtido.md), [inventario](inventario.md) |
| 2 | Disparos automáticos | Conteo por evento y reabasto urgente llamados solos desde `pick.confirm`; reabasto por demanda de ola | [inventario](inventario.md) |
| 2 | Carga | Pedido partido entre camiones, volumen real de lo empacado, sello por parada, preenfriado, alerta de retraso | [carga](carga.md) |
| 2 | Calidad en recepción | Muestreo AQL, fotos de evidencia, indicadores de proveedor | [entradas](entradas.md) |
| 2 | Cobro 3PL | Mínimo mensual, tarifas escalonadas y por tipo de VAS, cargos manuales; cobro de detención del patio | [devoluciones-vas](devoluciones-vas.md), [patio](patio.md), [nichos](nichos.md) |
| 2 | Devoluciones y kits | Catálogo de motivos y graduación A/B/C, reserva de componentes de kit, genealogía de lotes componente→kit | [devoluciones-vas](devoluciones-vas.md) |
| 2 | Tienda | Venta del punto de venta como consumo directo; mismo código de barras en dos inquilinos | [escalas](escalas.md) |
| 2 | Regulación por nicho | Libro de controlados, registro continuo de temperatura de cámaras, envase retornable por cliente, cantidad máxima por zona y clase de riesgo | [nichos](nichos.md) |
| 3 | Espacio físico | Coordenadas X/Y (distancias en metros, "más cercana" real), lado par e impar, renombrar una nave con inventario | [ubicaciones](ubicaciones.md), [reglas-almacenaje](reglas-almacenaje.md) |
| 3 | Patio | Tractor y remolque en tándem, inspección de entrada con checklist, lavado, mapa gráfico | [patio](patio.md) |
| 3 | Labor | Reloj checador, estándares por zona o distancia, planeación de personal | [labor](labor.md) |
| 3 | Terminal RF | Botón "siguiente tarea" en los flujos, captura de campos personalizados en piso, motivo de fuera de rotación, deshacer por búsqueda | [escalas](escalas.md), [administracion](administracion.md), [reglas-almacenaje](reglas-almacenaje.md), [surtido](surtido.md) |
| 3 | Reportes | Reportes programados por correo | [administracion](administracion.md) |
| — | Ya cerrado después | Bloqueo de VAS al cerrar la caja (`integracion.test.ts` › "la caja no cierra mientras el pedido tenga VAS pendiente"); remolque del patio ligado a la carga; familias y grupos leídos del maestro en reglas propias | [devoluciones-vas](devoluciones-vas.md), [carga](carga.md), [reglas-propias](reglas-propias.md) |

En todos los bloques las pruebas de pantallas de Playwright se agregaron a
`apps/e2e/tests/pantallas.spec.ts` pero no se corrieron en la máquina del
bloque (no hay navegadores): las corre el CI.

## 3. Decisiones pendientes del dueño del proyecto

Agrupadas por tema. Entre paréntesis, el documento que la dejó.

### Datos y marca de la demo

1. ¿Se mantienen marcas reales en los productos de la demo y los manuales, o
   se pasan a marca genérica? Los códigos de barras ya no son los reales. ([nichos](nichos.md))
2. ¿Quedan las marcas ficticias de los temas (Botica Alameda, Cumbre Fría,
   Paso Firme, El Pistón, La Cimbra, La Milpa)? Conviene buscarlas en el IMPI
   antes de publicar. ([nichos](nichos.md))
3. ¿Qué tarima es la "estándar mexicana" de la demo? Propuesta: 1200×1000 mm
   mientras no haya una norma que diga otra. ([contenedores](contenedores.md))
4. El catálogo usa fichas logísticas de marcas de Estados Unidos porque son las
   que publican medidas de caja y TI×HI. ¿Hay fichas mexicanas públicas para
   sustituirlas? ([contenedores](contenedores.md))

### Prioridades

5. Orden de los siguientes escenarios de nicho. Propuesta: abarrotes y tienda
   mixta, luego muebles (cuando exista la pieza de varias cajas), luego
   construcción. ([nichos](nichos.md))
6. Orden de las brechas grandes. Propuesta: trazabilidad de lote primero (toca
   seis nichos), luego pieza de varias cajas. La lectura GS1-128 ya existe; solo
   le falta el peso. ([nichos](nichos.md))

### Diseño del sistema

7. ¿El código de barras debe ser único por dueño (plaza, 3PL) y no por
   organización? Pide una migración y que la búsqueda use el alcance del
   usuario. ([escalas](escalas.md))
8. ¿La venta del punto de venta entra como un comando propio de consumo, sin
   ola ni tarea? Hoy entra como pedido. ([escalas](escalas.md))
9. La seguridad por dueño en la base (RLS) aplica a consultas; los comandos se
   cuidan en código porque necesitan ver lo físico de otros para validar
   capacidad y mezcla. ¿Se queda así? ([escalas](escalas.md))

### Valores de fábrica que conviene confirmar

10. Al cerrar una tarima fuera de límite y una caja pasada de peso o con
    mezclas incompatibles, se bloquea; en "pesado abajo" solo se avisa. ¿Así
    para todos los nichos? ([contenedores](contenedores.md))
11. No se carga ninguna matriz de segregación ni tabla de peligrosos por
    defecto, porque depende de la norma y las hojas de seguridad de cada
    operación. ¿Se confirma? ([reglas-almacenaje](reglas-almacenaje.md), [ubicaciones](ubicaciones.md))
12. El permiso para aprobar ajustes de nivel 2 (`approval.high_value`) solo lo
    tiene el administrador. ¿A qué rol base se le da? ([inventario](inventario.md))
13. Incentivos por desempeño: no se calificó a las personas (excelente,
    estándar, lento) porque tiene implicaciones laborales. ¿Se deja fuera? ([labor](labor.md))
14. La Carta Porte (CFDI con complemento) no se emite; el documento es de
    embarque. ¿Se deja fuera del WMS? ([carga](carga.md))

### Del plan, a nivel proyecto

15. Cuándo hacer público el repositorio.
16. Si se publica una dirección para el aviso de versión nueva
    (`UPDATE_CHECK_URL`), por ejemplo el "último release" de GitHub cuando el
    repo sea público. Está apagado por defecto. ([../cumplimiento.md](../cumplimiento.md))
