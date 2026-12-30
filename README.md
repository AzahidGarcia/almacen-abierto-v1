# almacen-abierto

**Español** · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

![Un almacén con montacargas y estantes, junto a la pantalla de inventario con el asistente, que propone un movimiento y lo ensaya sin guardar](docs/portada.png)

**WMS libre para recibir, guardar, contar, surtir y embarcar desde cualquier
dispositivo**, con trazabilidad completa y sin que nadie pueda borrar tu
almacén. Sirve igual para un centro de distribución, un 3PL con varios
clientes, una plaza comercial con muelle compartido o una tienda de
conveniencia con un celular, y se adapta por configuración a farmacia, cadena
fría, moda, refacciones y otros nichos.

## En una pantalla

- **Usarlo:** [manual de usuario](docs/manuales/usuario/estandar.md) (piso y supervisión) y [de administración](docs/manuales/administracion/estandar.md) (almacenes, reglas, usuarios). [Instalar con Docker Compose](#instalar-sin-programar-docker-compose).
- **Programarlo o pedirle cambios a una IA:** [AGENTS.md](AGENTS.md) (reglas, comandos, a qué archivo ir) y [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md) (qué vive dónde). Cada paquete de `apps/` trae un README de una pantalla.
- **Toda la documentación:** [docs/README.md](docs/README.md) para personas y [llms.txt](llms.txt) para asistentes de IA.
- **Cómo funciona:** cada cambio es un comando con permisos, auditoría y transacción propia; el inventario solo se mueve, nada se borra ([en un minuto](#cómo-funciona-en-un-minuto)).

| Escritorio: inventario | Celular: surtir con la terminal RF |
|---|---|
| ![Inventario en escritorio](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true" width="260" alt="Surtir en celular"> |

[![CI](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)
[![Licencia Apache-2.0](https://img.shields.io/badge/licencia-Apache--2.0-blue)](LICENSE)

> [!IMPORTANT]
> **Software libre y de uso libre, sin garantía.** almacen-abierto se publica
> con licencia [Apache-2.0](LICENSE): puedes usarlo, copiarlo, modificarlo y
> venderlo, para tu almacén o para tus clientes, sin pagar nada. Se entrega
> **"tal cual"**, sin garantía de ningún tipo (sección 7 de la licencia).
> **Antes de llevarlo a producción, pruébalo en un ambiente de pruebas con tus
> propios datos** (artículos, ubicaciones, pedidos y equipos reales) y con la
> gente que lo va a operar; ningún resultado de esta página sustituye esa
> prueba.

<a id="pruebas-realizadas"></a>
**Pruebas realizadas, a la vista:**

| Qué | Dónde verlo |
|---|---|
| Cada cambio corre tipos, revisión de estilo, pruebas del servidor contra Postgres real, compilación, pruebas de pantallas en Chromium, Firefox y WebKit (celular, tableta y escritorio), auditoría de dependencias, escaneo de secretos, análisis de seguridad y restauración de respaldos | [Ejecuciones del CI en GitHub Actions](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml) (el distintivo de arriba dice si `main` está en verde) · [qué hace cada trabajo](docs/manuales/tecnico/estandar.md#15-ci) |
| Cada punto del plan con su estado (cumple, parcial, falta o simulado) y la prueba que lo demuestra | [docs/cumplimiento.md](docs/cumplimiento.md) |
| Rendimiento medido: velocidad de cada comando de la pistola RF y escalas de tienda, plaza y CEDIS | [Manual técnico, rendimiento](docs/manuales/tecnico/estandar.md#151-rendimiento-velocidad-de-la-pistola-rf) · [escalas](docs/procesos/escalas.md) · [medido en la máquina de desarrollo](docs/cumplimiento.md#9-rendimiento-medido-en-esta-máquina) |
| Qué se probó **solo con simuladores** (pistola, cámara, impresoras, básculas, RFID, bandas, robots, IA) y falta validar con equipo real | [Simulado y real](#qué-está-simulado-y-qué-requiere-hardware-real) · [equipos externos](docs/manuales/equipos/README.md#13-qué-está-probado-y-qué-está-simulado) · [cumplimiento, sección 7](docs/cumplimiento.md#7-lo-que-está-simulado-y-lo-que-requiere-hardware-o-personas-reales) |

> Las capturas son reales y
> usan datos inventados; los productos de los escenarios por nicho son reales
> (marca y presentación públicas, con su fuente) con códigos de barras ficticios.
> Las capturas viven en la rama `capturas` y se ven en GitHub; sin conexión,
> `pnpm capturas:bajar` ([dónde están](docs/README.md#dónde-están-las-capturas)).

**Índice:** [Lo más nuevo](#lo-más-nuevo-asistente-y-diseñador) · [Pruebas realizadas](#pruebas-realizadas) · [Para quién es](#para-quién-es) · [Qué incluye](#qué-incluye) ·
[Galería](#galería) · [Nichos](#un-sistema-varios-nichos) ·
[Apariencia](#tu-propia-apariencia) · [Cómo funciona](#cómo-funciona-en-un-minuto) ·
[Manuales](#manuales) · [Instalar sin programar](#instalar-sin-programar-docker-compose) ·
[Para programadores](#para-programadores) · [Hospedaje y costos](#dónde-hospedarlo-y-cuánto-cuesta) ·
[Requisitos y dispositivos](#requisitos-y-dispositivos) · [Simulado y real](#qué-está-simulado-y-qué-requiere-hardware-real) ·
[Seguridad](#seguridad) · [Con ayuda de una IA](#adaptarlo-con-ayuda-de-una-ia) · [Licencia](#licencia)

---

## Lo más nuevo: asistente y diseñador

**Asistente (chatbot).** Un panel de chat en cualquier pantalla que contesta
con tus datos, te guía con los manuales, rastrea un error con su código y
propone acciones con una vista previa y un ensayo sin guardar; nada se
ejecuta sin tu botón, y en producción además escribes CONFIRMAR. Prueba
escenarios desde una descripción o una matriz, solo en pruebas o desarrollo.
Funciona con un proveedor en la nube, con un modelo propio dentro de tu red
o simulado. [Manual del chatbot con capturas](docs/manuales/chatbot.md#guía-con-capturas-cada-función-paso-a-paso).

**Diseñador de flujos y procesos.** Cada flujo de la pistola y cada proceso
del sistema (recepción, acomodo, surtido, devoluciones…) como diagrama que se
cambia sin programar: agregar, mover o quitar pasos, con una revisión que
señala los choques antes de guardar, borrador, publicar y regresar a
cualquier versión. [Manual del Diseñador con capturas](docs/manuales/disenador.md).

| Asistente: propuesta con vista previa y ensayo | Asistente: escenarios desde una matriz, en pruebas |
|---|---|
| ![Propuesta del asistente con su vista previa](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-propuesta.png?raw=true) | ![Escenarios desde una matriz con su reporte](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-escenarios-matriz.png?raw=true) |
| **Diseñador: la revisión señala un choque en la pistola** | **Diseñador: proceso de Recepción** |
| ![Revisión que señala un choque en el flujo Mover](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true) | ![Diagrama del proceso de Recepción](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true) |

---

## Para quién es

| Si operas… | Te sirve para… | Probado con |
|---|---|---|
| Centro de distribución o almacén | Recepción con ASN, acomodo dirigido, olas, surtido por escaneo, empaque, carga de camión, patio y andenes, conteos cíclicos, labor | Escenario de 50,000 artículos, 20,000 ubicaciones y 50 operadores a la vez (`pnpm bench -- --escenario almacen`) |
| 3PL con varios clientes | Inventario por dueño con aislamiento en la base, cobro por actividad y almacenaje, EDI con socios | Demo de e-commerce 3PL con dos marcas |
| Plaza o centro comercial | Muelle y patio compartidos; cada inquilino ve solo lo suyo | 50 inquilinos, 20 personas a la vez, cero filas de otro inquilino (`--escenario plaza`) |
| Tienda de conveniencia o minisúper | Recibir proveedores en la puerta de atrás, caducidades, conteos y reabasto desde un celular | 4,000 artículos, dos personas, cada pantalla por debajo de 300 ms (`--escenario tienda`) |
| Un nicho con reglas propias | Farmacia (cuarentena, red fría, controlados), cadena fría (temperatura, FEFO por familia), moda (tallas, pieza por pieza, devoluciones), refacciones (peligrosos, cascos) | Un día de operación con sus excepciones por nicho (`pnpm seed:nicho`) |
| Programador o integrador | Una base probada: 270 comandos y 130 consultas con API OpenAPI, capas para personalizar sin romper el núcleo | Pruebas contra Postgres real y en 5 perfiles de navegador (Chromium, Firefox y WebKit) |

El detalle de cada escala está en [docs/procesos/escalas.md](docs/procesos/escalas.md)
y el de cada nicho (19 tipos de almacén, con regulación y fuentes) en
[docs/procesos/nichos.md](docs/procesos/nichos.md).

---

## Qué incluye

Los procesos de un almacén, de la puerta de entrada a la de salida, y lo que
los sostiene:

```mermaid
flowchart LR
  subgraph Entradas
    A1[Cita de andén y patio] --> A2[Recepción con ASN o a ciegas<br/>lote, caducidad, serie, temperatura]
    A2 --> A3[Calidad y cuarentena]
    A3 --> A4[Acomodo dirigido<br/>por reglas y familias]
  end
  subgraph Almacenaje
    B1[Inventario por ubicación, LPN,<br/>lote y estado]
    B2[Conteos cíclicos y físicos]
    B3[Reabasto mín/máx y urgente]
    B4[Retenciones, traspasos, kits y VAS]
  end
  subgraph Salidas
    C1[Pedido y asignación<br/>FIFO, FEFO, LIFO] --> C2[Olas y surtido<br/>por escaneo]
    C2 --> C3[Empaque, cartonización<br/>y etiquetas ZPL/SSCC]
    C3 --> C4[Carga de camión,<br/>sello y embarque]
  end
  A4 --> B1
  B1 --> C1
  C4 --> D1[Devoluciones con RMA]
  D1 --> B1
```

| Proceso | Lo que trae | Excepciones que resuelve |
|---|---|---|
| **Patio y andenes** | Citas sin choques, caseta, cajones, movimientos del patiero, detención | Unidad sin cita, puerta ocupada, remolque retenido |
| **Entradas** | ASN u orden de compra, recepción por línea o por tarima (LPN), cuarentena e inspección, acomodo dirigido, cross-dock | Faltantes y sobrantes con tolerancia, artículo desconocido, dañado, vida corta, fuera de temperatura, rechazo en andén |
| **Ubicaciones y artículos** | Zonas, pasillos, racks, niveles y posiciones; medidas y capacidad en unidades, volumen y peso; unidades de medida (pieza, caja, tarima); familias y grupos | Mezcla de artículos o lotes, peligrosos, controlados, temperatura, frágil, pesado abajo |
| **Contenedores** | LPN anidados (tarima > caja > detalle), catálogo de cajas y tarimas con medidas reales, armado de tarimas TI×HI, etiquetas SSCC | Tarima fuera de altura o peso, caja pasada de peso, mezclas no permitidas |
| **Inventario** | Libro de movimientos inmutable, estados (disponible, cuarentena, dañado, retenido), retención de lotes, traspasos | Error de captura corregido como error humano, no como faltante |
| **Conteos y reabasto** | Cíclico ciego con reconteo por otra persona, ABC, físico con congelamiento, mín/máx | Diferencias con aprobación por cantidad o valor |
| **Salidas** | Asignación por rotación y vida mínima por cliente, olas, surtido a carrito, en relevo o por lote, empaque pieza por pieza | Ubicación vacía, faltante con decisión del cliente, sobre-surtido, sustituto, dañado, deshacer |
| **Carga y embarque** | Carga por paradas, sello, documento de embarque, EDI 856 | Caja que falta, capacidad de la unidad |
| **Devoluciones y VAS** | RMA con plazo, inspección y disposición, devolución a proveedor, kits, etiquetado y servicios con bloqueo de empaque | Fuera de plazo con aprobación, destrucción con evidencia |
| **3PL** | Varios dueños por almacén, cobro por actividad y almacenaje | Tarifas por fecha sin cambiar lo ya cobrado |
| **Labor** | Estándares por tarea, rendimiento por persona y turno, tiempo indirecto | Tareas sin estándar o sin tiempo |
| **Reglas propias** | Reglas en JSON o en código en 9 puntos del proceso, con prueba, simulación, versiones y aprobación | Una regla que falla nunca deja el piso a medias |
| **Administración** | Roles y permisos, campos personalizados, reportes armables a Excel, ajustes multinivel | Último administrador protegido |
| **Integraciones y migración** | Bandeja con firma, mapeos versionados, EDI X12, SFTP, webhooks; plantillas Excel/CSV con ensayo y lotes reversibles | Mensaje repetido, mapeo faltante, filas con error |
| **Indicadores e IA opcional** | A tiempo, cumplimiento, exactitud, productividad, pronóstico, anomalías; asistente apagado por defecto | — |

Cada proceso tiene su research con excepciones, fuentes y matriz de brechas en
[docs/procesos](docs/README.md#procesos-de-almacén-research-y-estado).

---

## Galería

**Supervisión y oficina (escritorio)**

| Recepción | Olas | Cargas |
|---|---|---|
| ![Recepción](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true) | ![Olas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true) | ![Cargas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) |
| **Reglas propias** | **Indicadores** | **Aprobaciones** |
| ![Reglas propias](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true) | ![Indicadores](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Aprobaciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) |

**Piso (celular o terminal RF)**

| Menú RF | Recibir | Contar | Mover, paso a paso | Menú del celular |
|---|---|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="150" alt="Menú RF"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true" width="150" alt="Recibir"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true" width="150" alt="Contar"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="150" alt="Mover"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true" width="150" alt="Menú del celular"> |

Todas las pantallas, explicadas paso a paso, están en el
[manual de usuario](docs/manuales/usuario/estandar.md).

---

## Un sistema, varios nichos

El mismo código se adapta con configuración: zonas, ajustes por clase de
artículo, reglas propias y un tema visual. Cada nicho tiene un escenario que
se siembra con `pnpm seed:nicho <nombre>` y corre un día de operación con sus
excepciones típicas. Las marcas son ficticias.

| Nicho | Tema y marca | Escritorio | Celular | Lo que muestra |
|---|---|---|---|---|
| Farmacia | botica · Botica Alameda | ![Farmacia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="140" alt="Farmacia en celular"> | Cuarentena con liberación por el responsable sanitario, red fría 2 a 8 °C, jaula de controlados, retiro de lote |
| Cadena fría | glaciar · Cumbre Fría | ![Cadena fría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="140" alt="Frío en celular"> | Temperatura por línea, congelado tibio retenido, FEFO con vida mínima por familia, merma |
| Moda y e-commerce | pasarela · Paso Firme | ![Moda](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="140" alt="Moda en celular"> | Matriz de tallas, pedidos de una pieza, empaque pieza por pieza, devoluciones |
| Refacciones | taller · El Pistón | ![Refacciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true" width="140" alt="Refacciones en celular"> | Acumuladores en zona para corrosivos, rack de llantas, faltante con embarque parcial, cascos |

---

## Tu propia apariencia

Elige un tema y ajústalo a tu marca desde **Personalizar**, sin programar: seis
colores, tipografía, esquinas y densidad, por organización o por almacén. El
editor muestra el resultado antes de guardar y rechaza combinaciones que no se
leen (contraste menor a 4.5:1).

![Editor de apariencia](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| Quién | Qué puede cambiar | Dónde |
|---|---|---|
| Sin programar | Tema (grafito, bosque, océano, arena, noche y los de nicho: botica, glaciar, pasarela, taller, obra, mercado), colores, fuente, esquinas, densidad; textos y orden de los pasos de las pantallas RF | Personalizar ([manual de administración](docs/manuales/administracion/estandar.md)) |
| Programando | Temas nuevos | `apps/web/src/lib/themes.ts` y `themeSchema` en `apps/server/src/modules/ui.ts` ([manual técnico, 13.5](docs/manuales/tecnico/estandar.md#135-temas)) |

---

## Cómo funciona en un minuto

```mermaid
flowchart TB
  subgraph Entradas["Quién escribe"]
    P[Pantallas y terminal RF]
    API[API REST / OpenAPI]
    INT[Integraciones: JSON, EDI X12, CSV, XLSX]
    MIG[Migración por archivo]
    IA[IA: solo propone]
  end
  BUS["Bus de comandos<br/>valida, permiso y alcance, idempotencia,<br/>aprobación de otra persona, una transacción"]
  subgraph Capas["Capas del comando"]
    CORE[core: lo que trae el sistema]
    PLUG[plugin: módulos opcionales]
    LOC[local: tus personalizaciones]
  end
  REGLAS[Reglas propias JSON o código<br/>y ajustes multinivel]
  INV["applyMovement<br/>movimiento inmutable + saldo"]
  DB[(Postgres: RLS por organización y dueño,<br/>sin DELETE, auditoría sellada)]
  OUT[(Outbox de eventos)]
  W[Worker]
  EXT[ERP, tienda en línea,<br/>socios EDI, paqueterías]
  P --> BUS
  API --> BUS
  INT --> BUS
  MIG --> BUS
  IA -->|una persona confirma| BUS
  BUS --> CORE --> PLUG --> LOC
  LOC --> REGLAS --> INV --> DB
  BUS --> OUT
  W --> OUT
  W -->|webhooks firmados, EDI 945, 856, 944, 846| EXT
```

1. **Toda escritura es un comando** con nombre (`receipt.receive_line`), el
   mismo para la pantalla, la API, la migración, las integraciones y la IA.
2. **Un comando es una transacción**: el cambio, sus movimientos, su auditoría
   y sus eventos quedan juntos o no queda nada. Repetirlo con la misma llave no
   duplica nada, lo que permite trabajar sin señal y reintentar integraciones.
3. **El inventario es un libro**: el saldo nunca se edita, cambia con
   movimientos que no se pueden borrar; un error se corrige con otro movimiento.
4. **Personalizar no rompe flujos**: las capas `plugin` y `local` y las reglas
   propias agregan validaciones, pero ninguna apaga permisos, aprobaciones,
   auditoría ni las reglas de la base.

Detalle en el [manual técnico](docs/manuales/tecnico/estandar.md#1-arquitectura-en-una-página).

---

## Idiomas

La app se usa en seis lenguas, con nueve opciones: español de México (`es-MX`)
y de Latinoamérica (`es-419`), inglés (`en`, `en-GB`), chino simplificado
(`zh-CN`), japonés (`ja`), portugués (`pt-BR`, `pt-PT`) y alemán (`de`). El
idioma se decide en tres niveles y gana el más específico:

1. **Cada persona** elige el suyo al entrar, en el menú, en Mi perfil o con F7
   en la pistola; se guarda en su cuenta y la sigue a cualquier equipo.
2. **Administración** fija el de la plataforma en Ajustes → Idioma, y puede
   fijar el de una persona y, si quiere, bloquearlo para que no lo cambie.
3. **La instalación** trae uno de fábrica (`VITE_IDIOMA`, `TERMINAL_IDIOMA`,
   `IDIOMA_POR_DEFECTO`); sin ninguno, español de México.

Detalle y permisos en el [manual de administración](docs/manuales/administracion/estandar.md#57-idioma-de-la-plataforma-y-de-cada-persona).

---

## Manuales

Hay una versión estándar de cada manual y cuatro de nicho (el técnico no tiene
la de refacciones) que muestran cómo se adapta el sistema, con capturas de cada
uno.

| Manual | Para quién | Estándar | Farmacia | Cadena fría | Moda | Refacciones |
|---|---|---|---|---|---|---|
| Usuario | Piso y supervisión: cada pantalla y flujo RF | [estándar](docs/manuales/usuario/estandar.md) | [farmacia](docs/manuales/usuario/farmacia.md) | [frío](docs/manuales/usuario/frio.md) | [moda](docs/manuales/usuario/moda.md) | [refacciones](docs/manuales/usuario/refacciones.md) |
| Administración | Quien configura almacenes, reglas propias, roles, campos y reportes | [estándar](docs/manuales/administracion/estandar.md) | [farmacia](docs/manuales/administracion/farmacia.md) | [frío](docs/manuales/administracion/frio.md) | [moda](docs/manuales/administracion/moda.md) | [refacciones](docs/manuales/administracion/refacciones.md) |
| Técnico | Quien instala, mantiene o programa | [estándar](docs/manuales/tecnico/estandar.md) | [farmacia](docs/manuales/tecnico/farmacia.md) | [frío](docs/manuales/tecnico/frio.md) | [moda](docs/manuales/tecnico/moda.md) | — |

Además: [operación en producción](docs/OPERACION.md) ·
[decisiones de diseño](docs/DECISIONES.md) · [integraciones y EDI](docs/integraciones.md) ·
[migración](docs/migracion.md) · [IA](docs/ia.md) · [seguridad](docs/seguridad.md) ·
[mapa de comandos](docs/MAPA.md) · [índice completo](docs/README.md).

**Infraestructura y presupuesto en tres niveles (bajo, mediano, alto), con fuentes:** [docs/infraestructura.md](docs/infraestructura.md)
**Buenas prácticas para meter cambios y nombrar comandos, ajustes y códigos sin romper la operación:** [docs/manuales/buenas-practicas.md](docs/manuales/buenas-practicas.md)
**Asistente (chatbot) y Diseñador de flujos y procesos, una captura por función:** [docs/manuales/chatbot.md](docs/manuales/chatbot.md) · [docs/manuales/disenador.md](docs/manuales/disenador.md)

---

## Instalar sin programar (Docker Compose)

Necesitas una computadora o servidor con **Docker** (Docker Desktop en
Windows o macOS; Docker Engine con el plugin Compose en Linux) y unos 2 GB de
memoria libres. El CI repite estos mismos pasos en cada cambio y falla si
tardan más de 30 minutos (`scripts/probar-instalacion.sh`).

1. **Descarga el proyecto** (botón *Code → Download ZIP* o `git clone`) y abre
   una terminal en su carpeta.
2. **Crea tu archivo de configuración** y cambia **todas** las contraseñas:

   ```bash
   cp .env.example .env
   # edita .env: POSTGRES_PASSWORD y WMS_APP_PASSWORD, largas y distintas
   ```
3. **Arranca**:

   ```bash
   docker compose up -d
   ```

   La primera vez construye la imagen y crea la base. Cuando
   `http://localhost:8080/api/health` responda `{"ok":true}`, está listo.
4. **Crea tu organización y el primer administrador** (te pide la contraseña,
   mínimo 10 caracteres):

   ```bash
   docker compose exec app node dist/cli/create-org.js --org MIEMPRESA --name "Mi Empresa"
   ```
5. **Entra** en `http://localhost:8080` con el usuario `admin`. El sistema te
   pide activar el segundo factor (una app autenticadora en tu celular): el rol
   de administrador lo exige.
6. **Configura tu almacén** siguiendo el
   [manual de administración](docs/manuales/administracion/estandar.md):
   almacén, zonas y ubicaciones, artículos, usuarios. O carga lo que ya tienes
   con **Migración** (plantillas Excel).
7. **Enciende los respaldos diarios** y cópialos fuera del servidor
   ([OPERACION.md](docs/OPERACION.md)):

   ```bash
   docker compose --profile backup up -d
   ```
8. **Para usarlo fuera de tu red**, ponlo detrás de HTTPS (Caddy, Nginx o el
   proxy de tu hospedaje) y pon `TRUST_PROXY=true` en `.env`. No expongas el
   puerto de la base.

¿Quieres verlo con datos antes? Ver [Probar con la demo](#probar-con-la-demo).

---

## Para programadores

Requisitos: Node 22, pnpm 10 y Postgres 16.

```bash
pnpm install
cp .env.example .env                      # ajusta contraseñas y URLs
createdb almacen
psql -d almacen -c "CREATE ROLE wms_app LOGIN PASSWORD 'la-de-WMS_APP_PASSWORD'"
set -a && . ./.env && set +a              # el servidor lee el entorno; no carga .env solo
pnpm db:migrate
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm dev                                  # API en :8080, web en :5173
```

Qué vive en cada carpeta y paquete (servidor, web, modo terminal, gateway y SDK
de equipos, pruebas de pantallas, escritorio): [MAPA-DEL-REPO.md](MAPA-DEL-REPO.md),
generado de los README de cada paquete para que no se quede viejo.

Antes de cambiar código lee [AGENTS.md](AGENTS.md) (reglas que no se rompen y comandos) y
el [manual técnico](docs/manuales/tecnico/estandar.md#17-recetas-cómo-agregar-cosas)
(cómo agregar un comando, un flujo RF, un ajuste, una regla, una migración o
una pantalla). Verificación antes de un commit:

```bash
pnpm -r typecheck && pnpm lint && pnpm test && pnpm build
pnpm docs:generate        # si cambiaste comandos: actualiza docs/MAPA.md y docs/openapi.json
```

### Probar con la demo

```bash
pnpm db:seed                          # organización DEMO: 5 almacenes y usuarios por rol
pnpm simulate -- --rounds 5           # días de operación con errores humanos
pnpm seed:nicho farmacia              # o frio, moda, refacciones, todos
pnpm seed:escala tienda -- --dia      # o plaza, almacen
```

Los cinco almacenes de la demo: refacciones automotrices, alimentos con
caducidad, e-commerce 3PL con dos marcas, tienda mixta (perecederos y
abarrotes) y farmacia con controlados. Las contraseñas se imprimen una vez y
se piden cambiar al entrar.

---

## Dónde hospedarlo y cuánto cuesta

Tú decides dónde corre: cualquier máquina con Docker y unos 2 GB de memoria, o
Node 22 con un Postgres 16. El sistema tiene trabajo continuo (sella la
auditoría, publica eventos, lee la carpeta EDI), así que **necesita un proceso
que no se duerma**. Lo que dicen hoy los proveedores (consultado el
**19 de diciembre de 2026**; los precios cambian, revísalos antes de contratar):

| Opción | Lo que dice su página | ¿Sirve? | Fuente |
|---|---|---|---|
| Oracle Cloud Always Free (Ampere A1) | 2 OCPU y 12 GB de memoria en total, 200 GB de disco y 5 respaldos de volumen, sin costo. Una instancia puede ser reclamada si en 7 días su CPU (percentil 95), red y memoria quedan por debajo del 20% | Sí, para empezar o para una tienda. Ojo: un almacén chico puede usar menos de 20% y la instancia podría reclamarse; respalda fuera | [docs.oracle.com, Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) |
| DigitalOcean Droplet básico | 1 GiB / 1 vCPU / 25 GiB: 6 USD al mes; 2 GiB / 1 vCPU / 50 GiB: 12 USD al mes. Respaldos automáticos: +20% (semanal) o +30% (diario) | Sí. Recomendado 2 GiB para app y base en la misma máquina: unos 14.40 USD al mes con respaldo semanal | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| Hetzner Cloud CX23 | 2 vCPU, 4 GB, 40 GB: 5.99 EUR al mes sin IVA. Al consultarla, la página marcaba los planes como no disponibles por el momento | Sí, si hay disponibilidad | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Neon Free (solo la base) | 1 GB por proyecto, 100 horas de cómputo al mes (unas 400 h con 0.25 CU), se suspende tras 5 minutos sin uso, restauración de 6 h, sin respaldos programados | No para producción: el worker consulta la base cada segundo, así que nunca se suspende y 400 h no alcanzan para un mes de 730 h | [neon.com/docs/introduction/free-plan](https://neon.com/docs/introduction/free-plan) |
| Render Free | El servicio web se duerme tras 15 minutos sin tráfico; la base gratis (1 GB) expira a los 30 días; no admite workers gratis | No para producción; sirve para una demo de unos días | [render.com/docs/free](https://render.com/docs/free) |

**Receta con capa gratuita (0 USD al mes):**

1. Crea una cuenta de Oracle Cloud y una instancia Ampere A1 (por ejemplo 2
   OCPU y 12 GB) con Ubuntu en tu región de origen.
2. Instala Docker y sigue [Instalar sin programar](#instalar-sin-programar-docker-compose).
3. Pon HTTPS con Caddy (gratis, certificado de Let's Encrypt automático) si tienes
   un dominio; el dominio lo pagas aparte.
4. Enciende el perfil `backup` y copia los respaldos cifrados a otro lugar
   (otra nube o tu computadora): el plan gratuito no garantiza tu instancia.

**Receta de bajo costo (unos 12 a 15 USD al mes):** una máquina de 2 GB
(DigitalOcean 12 USD + 20% de respaldo semanal, o Hetzner CX23 si hay
disponibilidad), los mismos pasos y respaldos fuera del proveedor. Para un CEDIS
con decenas de operadores, separa la base en su propia máquina o en un
Postgres administrado de pago y mide con `pnpm bench -- --escenario almacen`.

Crear cuentas y aceptar los términos de cada proveedor es decisión de quien
opera; este proyecto no recomienda uno en particular.

Presupuesto completo (servidores, red, pistolas, impresoras, respaldos, soporte) por nivel de operación: [docs/infraestructura.md](docs/infraestructura.md).

---

## Requisitos y dispositivos

**Para usarlo.** Es una app web instalable (PWA): se abre en el navegador y se
puede "instalar" en la pantalla de inicio en Android, iOS y iPadOS, Windows,
macOS y Linux, sin tiendas. Funciona sin señal y sincroniza al volver.

| Dispositivo | Qué se necesita | Estado |
|---|---|---|
| Celular o tableta Android | Chrome al día. La cámara lee códigos con el detector del navegador | Probado en emulación de Pixel 7 (Chromium) |
| iPhone o iPad | Safari al día. La cámara lee códigos con ZXing | Probado en emulación de iPhone 14 e iPad (WebKit) |
| Computadora | Chrome, Edge, Firefox o Safari al día | Probado en Chromium y Firefox de escritorio |
| Terminal RF con lector (Zebra con DataWedge, Honeywell, otras con Android) | Lector en **modo teclado** que mande Enter al final; Chrome en la terminal | Probado con pistola simulada; falta probar en terminal física |
| Lector USB o Bluetooth para escritorio | Modo teclado (HID) | Funciona como teclado; sin prueba en equipo físico |
| Impresora de etiquetas Zebra (o compatible ZPL) | Conectada a la red, puerto 9100, etiqueta de 4×6 in para LPN | Probado con el simulador de impresora; falta impresora física |

La compilación de la app apunta a Chrome/Edge 87+, Firefox 78+ y Safari 14+
(objetivo por defecto de Vite 6); las pruebas corren con las versiones
actuales de cada motor. Recomendación: navegador al día.

Lee Code 128, EAN-13, EAN-8, UPC-A, QR, Data Matrix, Code 39 e ITF con cámara;
con pistola, lo que tu pistola lea.

**Para hospedarlo.** Docker con Compose, o Node 22 y Postgres 16, en Linux,
macOS o Windows, x64 o ARM64 (la imagen se construye sobre `node:22-alpine`).

---

## Qué está simulado y qué requiere hardware real

| Pieza | En las pruebas y la demo | En producción |
|---|---|---|
| Pistola RF | Teclas a 5 ms con Enter (Playwright) | Cualquier lector en modo teclado; configura su sufijo Enter |
| Cámara | Video de un código Code 128 como cámara falsa de Chromium | Cámara trasera del celular |
| Impresora de etiquetas | `pnpm --filter @almacen/server printer:sim` escucha en el 9100, valida el ZPL y guarda cada etiqueta como `.zpl` y `.svg` | Impresora ZPL en red; se registra con `printer.register` |
| Señal Wi-Fi | `context.setOffline` corta la red a mitad del surtido | La cola sin red funciona igual |
| Socios EDI y ERP | Mensajes firmados de prueba y archivos X12 de ejemplo | Llave de API, secreto de firma y mapeo por socio; SFTP montado en `EDI_INBOX_DIR` |
| Asistente de IA | `AI_PROVIDER=simulado`, reglas fijas sin red | Anthropic, OpenAI u Ollama local, apagado por defecto |
| Sensores de temperatura de cámaras | No existen todavía | Se captura la temperatura al recibir; el monitoreo continuo está en el [manual de cadena fría](docs/manuales/tecnico/frio.md#31-monitoreo-continuo-de-cámaras) |
| Básculas | Báscula simulada por TCP en el gateway (formato `ST,GS`) y peso capturado a mano | Báscula real por USB-COM o RS-232 a través del gateway; falta probar con equipo real |
| Escáneres fijos, RFID, bandas, luces, voz y robots (gateway de equipos) | Simuladores de `apps/gateway/src/simulators/` (escáner, RFID, MQTT, luces, voz, VDA 5050, OPC UA y Modbus) | **Todo el hardware externo solo se probó con simuladores**; ver [qué falta por equipo](docs/manuales/equipos/README.md#13-qué-está-probado-y-qué-está-simulado) y [automatización](docs/manuales/equipos/automatizacion.md) |
| Paqueterías | Guía capturada al embarcar | Sin integración con paqueterías (se hace vía ERP o webhook) |

---

## Seguridad

| Riesgo | Control | Dónde |
|---|---|---|
| Alguien borra el almacén (cuenta robada, error, ransomware) | La base no permite `DELETE` ni `TRUNCATE` a la app; disparadores que lo rechazan; respaldos con restauración probada en el CI | `db/migrate.ts`, `wms.protect_table`, [OPERACION.md](docs/OPERACION.md) |
| Un empleado "arregla" un faltante | Movimientos inmutables; ajustes grandes con aprobación de otra persona; correcciones ligadas al original | `core/inventory.ts`, `approval.decide` |
| Alteran el historial | Auditoría sellada en cadena con SHA-256, verificable | `core/audit.ts`, `check.js` |
| Una empresa ve datos de otra, o un inquilino los de su vecino | RLS por organización y por dueño en la base, además del filtro del código | `007_rls.sql`, `090_owner_rls.sql` |
| Escalada de permisos | Permiso por comando y alcance por almacén y dueño, revisados en el bus | `core/authz.ts`, `core/bus.ts` |
| Ráfaga de acciones destructivas | Congela al usuario o revoca la llave y avisa | `core/bus.ts` |
| Contraseñas adivinadas | scrypt, bloqueo tras intentos, límite por IP, MFA obligatorio para admin | `http/app.ts`, `modules/security.ts` |
| Instrucción externa falsa o repetida | Firma HMAC con fecha, id único por mensaje, llaves con permisos mínimos, sin comandos destructivos | [integraciones](docs/integraciones.md) |
| Inyección | SQL siempre parametrizado, validación de esquema, CSP estricta | `postgres.js`, `zod`, `http/security.ts` |
| Secretos filtrados | Solo variables de entorno; gitleaks en el CI | `.env.example`, CI |
| Dependencias vulnerables | Versiones exactas, `pnpm audit` y semgrep en el CI | `.github/workflows/ci.yml` |
| La IA escribe algo | Apagada por defecto; solo propone y ensaya; una persona confirma | [ia.md](docs/ia.md) |

Detalle y guía de endurecimiento: [docs/seguridad.md](docs/seguridad.md). Para
reportar una vulnerabilidad: [SECURITY.md](SECURITY.md).

---

## Adaptarlo con ayuda de una IA

Cualquier asistente (Claude, ChatGPT, Gemini, Copilot, Cursor) puede ayudarte a
cambiar reglas, pantallas o integraciones si le das contexto: qué es tu
almacén, qué quieres cambiar y los archivos indicados. Dale siempre
[AGENTS.md](AGENTS.md), que le explica lo que no se rompe y a qué archivo ir
(Claude Code lo carga solo a través de `CLAUDE.md`).

| Quiero… | Archivos para darle |
|---|---|
| Una regla de mi almacén sin programar ("nada de químicos sobre alimentos") | `docs/procesos/reglas-propias.md`, `docs/manual-reglas-propias.md` y un ejemplo de lo que quieres bloquear |
| Una regla en código | `AGENTS.md`, `apps/server/src/local/ejemplo-regla.ts`, `apps/server/src/core/custom-rules-schema.ts` |
| Una validación extra en un proceso | `AGENTS.md`, `apps/server/src/local/index.ts`, el módulo del proceso y su prueba |
| Un comando o una pantalla | `AGENTS.md`, `docs/MAPA.md`, el módulo o la página más parecida y su prueba |
| Cambiar los pasos de la terminal RF | Sin programar: Personalizar. Programando: `apps/server/src/modules/ui.ts` |
| Colores y marca | `apps/web/src/lib/themes.ts` |
| Conectar mi ERP o tienda en línea | `docs/integraciones.md`, un mensaje real de ejemplo y el esquema del comando destino (`/api/meta`) |
| Cargar mi inventario de otro sistema | `docs/migracion.md` y las primeras filas de tu archivo |

Ejemplos de instrucciones para copiar:

- "Lee AGENTS.md. Quiero que en mi almacén los ajustes de inventario de la clase
  CONTROLADOS exijan nota. Hazlo en la capa local sin tocar el núcleo y escribe
  su prueba."
- "Con docs/manual-reglas-propias.md, escríbeme el JSON de una regla que no
  deje acomodar alimentos húmedos y secos en la misma ubicación, para crearla
  en la pantalla Reglas propias y probarla en modo prueba."
- "Este es un pedido de mi tienda en línea (pego el JSON). Con
  docs/integraciones.md, arma el mapeo para el comando order.create."

Antes de aceptar lo que cambió: revisa el diff, corre `pnpm -r typecheck`,
`pnpm lint` y `pnpm test`, y pruébalo en una rama con la demo. Guía completa:
[manual técnico, 19](docs/manuales/tecnico/estandar.md#19-adaptarlo-con-ayuda-de-una-ia).

---

## Licencia

Autor: **Adrian Azahid García Galicia** ([@AzahidGarcia](https://github.com/AzahidGarcia)),
con desarrollo asistido por IA (Claude, de Anthropic). Para citarlo, ver
[CITATION.cff](CITATION.cff).

[Apache-2.0](LICENSE). Diseñado desde cero, sin material propietario de ningún
proveedor de WMS. Ver [NOTICE](NOTICE).

Es software libre y de uso libre: lo puedes usar, modificar y redistribuir,
también con fines comerciales, conservando el aviso de licencia. Se entrega
"tal cual", sin garantías; quien lo instala es responsable de probarlo en un
ambiente de pruebas con sus propios datos antes de operar con él (ver
[Pruebas realizadas](#pruebas-realizadas) arriba).
