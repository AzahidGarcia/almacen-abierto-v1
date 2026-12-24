# Diseñador de flujos y procesos

## En una pantalla

- **Qué es:** manual del Diseñador (`/disenador`): cambiar sin programar los flujos de la pistola RF y los procesos del sistema, revisarlos, guardarlos como borrador, publicarlos y regresar a una versión, con una captura por función.
- **Ve directo a:** [1. Quién puede qué](#1-quién-puede-qué) · [2. Pistola (RF)](#2-pistola-rf-función-por-función) · [3. Comandos compuestos y textos](#3-comandos-compuestos-y-textos) · [4. Procesos del sistema](#4-procesos-del-sistema) · [7. Para técnicos](#7-para-técnicos)

El **Diseñador** (menú **Diseñador de flujos**, ruta `/disenador`) deja ver y
cambiar, sin programar, cómo trabaja el sistema:

- **Pistola (RF)**: cada flujo de la terminal del operador (Recibir, Surtir,
  Mover, Cerrar tarima…) dibujado como diagrama, más los **comandos
  compuestos** (macros) y los **textos de comandos**.
- **Procesos del sistema**: los procesos completos del almacén (Recepción,
  Acomodo, Conteo cíclico, Surtido y embarque, Reabasto, Devoluciones,
  Traspasos, Integraciones y eventos) con sus etapas.

Todo cambio se **revisa antes de guardarse**: si algo rompería el flujo, la
revisión lo señala en el paso con el motivo y no deja guardar. Lo guardado es
un **borrador** que no cambia nada hasta que se **publica**, y cada versión
publicada se puede **regresar**. Desde pantalla nunca se ejecuta código: lo
que se guarda son datos que el servidor valida contra los comandos que ya
existen.

Este manual va función por función con una captura de cada una. El detalle de
qué revisa cada regla está en el
[manual de administración, 12.5](administracion/estandar.md#125-diseñador-de-flujos-ver-y-cambiar-los-flujos-de-la-pistola)
y las costumbres para meter cambios sin romper la operación en
[buenas prácticas](buenas-practicas.md).

> Las capturas son de la demo estándar (almacén ALI, datos inventados) en
> escritorio; también están en tableta (cambia `escritorio` por `tableta` en
> la dirección de la imagen). Las toma el CI en cada cambio
> (`apps/e2e/capturas/asistente-disenador.capturas.ts`).

**Índice:** [1. Quién puede qué](#1-quién-puede-qué) ·
[2. Pistola (RF), función por función](#2-pistola-rf-función-por-función) ·
[3. Comandos compuestos y textos](#3-comandos-compuestos-y-textos) ·
[4. Procesos del sistema](#4-procesos-del-sistema) ·
[5. Con el asistente](#5-con-el-asistente) ·
[6. Buenas prácticas](#6-buenas-prácticas) ·
[7. Para técnicos](#7-para-técnicos)

---

## 1. Quién puede qué

Los permisos vienen por rol (pantalla **Roles y permisos**). Con los roles de
fábrica:

| Rol | Qué puede | Qué NO puede |
|---|---|---|
| **Administración** (`*`) | Ver, revisar, guardar borradores, publicar y regresar flujos y procesos; crear macros y textos de comandos | Publicar algo con errores; quitar un escaneo físico sin escribir el motivo (queda en la auditoría); meter en una macro comandos que borran, archivan, ajustan o piden aprobación; escribir código |
| **Supervisión** y **Auditoría** (`view.*`) | Ver los diagramas, las versiones y la documentación de cada flujo | Revisar, guardar, publicar o regresar: la pantalla les sale **en solo lectura** con el aviso de qué permiso pedir |
| **Operación de piso**, **Patio**, **Soporte técnico** | Nada en el Diseñador (no les aparece en el menú) | Usan los flujos publicados en la pistola |

Permisos de la pistola: `view.flows` (ver), `flow.validate` (revisar),
`flow.edit` (guardar borrador), `flow.publish` (publicar y regresar). Macros:
`macro.edit`, `macro.publish`, `macro.run`. Textos: `command_text.publish`.
Los procesos del sistema usan sus propios comandos `process.*` con las mismas
reglas que los de la pistola (lista completa en la
[referencia de permisos](../referencia/permisos.md)).

Si varias personas diseñan, activa el ajuste
`flows.publish_requires_approval`: publicar y regresar quedan como solicitud
que otra persona aprueba en **Aprobaciones**.

## 2. Pistola (RF), función por función

```mermaid
flowchart TD
  A(["Diseñador → Pistola (RF)"]) --> B["Elige un flujo de la lista"]
  B --> C["Diagrama: inicio, pantallas,<br/>comando y aviso verde"]
  C --> D["Agrega, mueve, configura o quita pasos"]
  D --> E["Revisión automática<br/>(flow.validate)"]
  E --> F{"¿Hay errores?"}
  F -->|sí| G["Se señalan en el paso<br/>y no deja guardar"]
  G --> D
  F -->|no| H["Guardar borrador<br/>(la pistola no cambia)"]
  H --> I["Publicar<br/>(la pistola lo usa)"]
  I --> J["Versiones"]
  J -.->|algo salió mal| K(["Volver a esta versión<br/>o a lo de fábrica"])
```

### 2.1 Lista de flujos

Al abrir el Diseñador, la pestaña **Pistola (RF)** muestra a la izquierda la
lista **Flujos**: cada flujo con su ícono, de dónde viene (**de fábrica**,
**de la organización** o **del almacén**) y su versión publicada o su
borrador. Arriba eliges si el cambio es para **toda la organización** o
**solo para el almacén** elegido (lo del almacén manda sobre lo de la
organización, y esto sobre lo de fábrica).

![Lista de flujos de la pistola](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-flujos.png?raw=true)

### 2.2 El diagrama

Toca un flujo (en la captura, **Mover**) para ver su diagrama: de arriba
abajo, el inicio, cada pantalla con lo que pide (escanear, número, texto,
fecha o elegir), el comando que se manda al final y el aviso verde. Debajo de
cada pantalla se ve si se puede saltar, si solo aparece con una condición o si
va detrás de **Más datos**. Arriba del diagrama sale **Sin problemas: el flujo
está bien armado** o la lista de lo que hay que corregir. El diagrama sale del
mismo motor que corre la pistola: lo que ves es lo que pasa en piso.

![Diagrama del flujo Mover](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-diagrama.png?raw=true)

### 2.3 Agregar un paso

Entre dos pasos hay un botón **+ Agregar paso**. El paso nuevo aparece con su
formulario **Configurar el paso** abierto: eliges el **campo del comando** (la
lista dice cuáles son obligatorios), el **texto que ve la persona**, el tipo,
si se puede saltar, el valor sugerido, cuándo se pregunta y su validación en la
pistola. Mientras el campo no exista en el comando, la revisión lo marca como
error.

![Paso nuevo con su formulario](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-agregar-paso.png?raw=true)

### 2.4 Mover pasos

**↑ Subir** y **↓ Bajar** cambian el orden (también se puede arrastrar el
paso). Con teclado: Tab hasta el botón y Enter; el foco se queda en el paso y
el lector de pantalla anuncia su nueva posición. En la captura, "Escanea la
ubicación origen" bajó al paso 2.

![Paso movido con Bajar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-mover-pasos.png?raw=true)

### 2.5 La revisión señala los choques

Cada cambio se revisa solo, con el servidor, mientras editas. En la captura se
quitó **Escanea la ubicación destino** del flujo Mover: la revisión dice que
`inventory.move` pide `toLocationCode` y ningún paso lo captura, que ese
escaneo era una validación física, y deja **Guardar borrador** apagado. Cada
problema trae **Ir al paso**. **Descartar cambios** deja todo como estaba.

![Revisión con un choque](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true)

Lo que revisa, con ejemplos (campos obligatorios, tipos, pasos inalcanzables,
escaneos físicos, cuenta de pasos, reglas propias y choques con otras
versiones o con Personalizar), está en la tabla del
[manual de administración, 12.5](administracion/estandar.md#125-diseñador-de-flujos-ver-y-cambiar-los-flujos-de-la-pistola).

### 2.6 Guardar borrador

Con la revisión limpia, **Guardar borrador** guarda una versión nueva **sin
cambiar la pistola**. En la captura se cambió solo el texto del primer paso
de **Cerrar tarima**; el aviso dice **Hecho.**, la lista marca el borrador y
se enciende **Publicar borrador v…**. Si alguien guardó otra versión mientras
editabas, la revisión lo señala para que no se pisen.

![Borrador guardado](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-borrador.png?raw=true)

### 2.7 Publicar

**Publicar borrador v…** hace que la pistola use esa versión y regenera su
documentación (pestaña **Documentación**). Si la revisión dejó avisos, primero
marcas **Revisé los avisos y estoy de acuerdo**. El título muestra **versión …
publicada** y el flujo pasa a ser **de la organización** (o del almacén).

![Flujo publicado](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-publicar.png?raw=true)

### 2.8 Versiones y regresar

La pestaña **Versiones** lista cada versión con su estado, nota, avisos y
fecha; nada se borra. Escribe el **motivo para volver atrás** (queda en la
auditoría) y usa **Volver a esta** en una versión vieja o **Volver a lo de
fábrica (o al de la organización)** para retirar la publicada.

![Versiones con el motivo escrito](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-versiones.png?raw=true)

Después de regresar, la versión publicada queda retirada y la pistola vuelve a
usar lo de fábrica:

![Flujo de regreso a lo de fábrica](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-regresar.png?raw=true)

Otras pestañas del flujo: **Ensayo** (escribes lo que capturaría la persona y
ves qué pantallas saldrían y qué contestaría el servidor, sin guardar nada) y
**Documentación** (la página del flujo que corre hoy, con su diagrama
Mermaid, para copiarla a tu manual). Para quien no es técnico está el
**Asistente paso a paso** (qué flujo, qué quieres hacer, los detalles y
revisar).

## 3. Comandos compuestos y textos

```mermaid
flowchart LR
  A(["Diseñador → Pistola (RF)"]) --> B{"¿Qué quieres?"}
  B -->|"Encadenar comandos"| C["Comandos compuestos"]
  C --> D["Código, nombre, datos que pide<br/>y pasos con sus campos"]
  D --> E["Revisar (macro.validate)"]
  E --> F["Guardar borrador → Publicar → Correr<br/>(con ensayo)"]
  B -->|"Cambiar cómo se llama un comando"| G["Textos de comandos"]
  G --> H["Etiqueta, descripción y ayuda"]
  H --> I["Publicar textos"]
  I -.->|"si no gustó"| J(["Volver a los de fábrica"])
```

### 3.1 Comandos compuestos (macros)

Una macro encadena comandos que ya existen, en orden y en una sola operación:
si un paso falla, no queda nada a medias. Cada campo de un paso sale de un
**valor fijo**, de un **dato que se pide al correrla** o de **lo que regresó
un paso anterior**. **Revisar** dice qué falta y qué permisos necesita quien
la corra. En la captura: `cerrar_tarima_medida`, un paso `lpn.close` con el
almacén fijo y la tarima como dato; la revisión sale **Sin problemas.** y
avisa que quien la corra necesita `lpn.close`.

![Macro revisada](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-macros.png?raw=true)

No admite comandos que borran, archivan, ajustan o piden aprobación, ni los de
administración. Para lógica nueva (cálculos, condiciones, ciclos) hace falta
programar: ver el [manual técnico](tecnico/estandar.md).

### 3.2 Textos de comandos

Cambia cómo se llama y cómo se explica un comando en la app (**etiqueta**,
**descripción** y **ayuda**; solo texto, sin HTML ni enlaces). Lo que hace el
comando no cambia. **Publicar textos** los aplica y **Volver a los de
fábrica** los quita.

![Textos de un comando publicados](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-textos.png?raw=true)

## 4. Procesos del sistema

> [!NOTE]
> **Nuevo en la ola 8.** Esta parte describe la pestaña **Procesos del
> sistema** según su contrato de pantalla (nombres de la lista, regiones y
> botones). Las reglas exactas que revisa cada proceso están en la referencia
> generada de los comandos `process.validate`, `process.save_draft`,
> `process.publish` y `process.rollback` y de las consultas `view.processes` y
> `view.process_versions` ([referencia](../referencia/README.md)). Si la
> pantalla cambia, este apartado y sus capturas se actualizan juntos.

La pestaña **Procesos del sistema** (o la dirección `/disenador?vista=procesos`)
dibuja los procesos completos del almacén, no solo lo que pasa en la pistola.
Funciona igual que la pistola: se revisa, se guarda como borrador, se publica
y se regresa, con las mismas reglas y el mismo historial de versiones.

```mermaid
flowchart TD
  A(["Diseñador → Procesos del sistema"]) --> B["Lista Procesos:<br/>Recepción, Acomodo, Conteo cíclico,<br/>Surtido y embarque, Reabasto, Devoluciones,<br/>Traspasos, Integraciones y eventos"]
  B --> C["Diagrama del proceso"]
  C --> D["Pasos del proceso:<br/>Agregar paso, Subir, Bajar, Quitar"]
  D --> E["Revisar"]
  E --> F{"¿La Revisión trae problemas?"}
  F -->|sí| D
  F -->|no| G["Guardar borrador"]
  G --> H["Publicar"]
  H -.->|algo salió mal| I(["Regresar a una versión"])
```

### 4.1 Lista de procesos

A la izquierda está la lista **Procesos**. Elige uno para ver su diagrama.

![Lista de procesos del sistema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-lista.png?raw=true)

### 4.2 Diagrama de un proceso

La región **Diagrama del proceso** dibuja las etapas en orden. En la captura,
**Recepción**.

![Diagrama del proceso de Recepción](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true)

### 4.3 Agregar una etapa

En el panel **Pasos del proceso**, **Agregar paso** pone una etapa nueva;
**↑ Subir** y **↓ Bajar** la acomodan y **Quitar** la elimina del borrador.

![Etapa nueva en el proceso](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-agregar.png?raw=true)

### 4.4 Revisión

**Revisar** manda el proceso al servidor y los problemas salen en la región
**Revisión**. En la captura se agregó una etapa sin completar y se tocó
**Revisar**: lo que hay que corregir sale ahí. Mientras haya errores no se
publica.

![Revisión de un proceso con un problema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-revision.png?raw=true)

### 4.5 Guardar, publicar y regresar

**Guardar borrador** guarda una versión nueva sin cambiar nada de la
operación; **Publicar** la pone a correr; **Regresar a una versión** vuelve a
una anterior. En la captura se publicó **Devoluciones** tal como venía.

![Proceso publicado](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-publicar.png?raw=true)

## 5. Con el asistente

El [asistente (chatbot)](chatbot.md) también diseña flujos de la pistola: en
el modo **Diseñar un flujo** le pides el cambio ("cambia el flujo move para…"),
lo revisa con el mismo `flow.validate` y, si no tiene errores, te propone
**guardarlo como borrador** con un botón. **Nunca publica ni regresa**: eso
se hace aquí, en Versiones. Con el modo **Probar escenarios** pruebas, en
pruebas o desarrollo, que un flujo o una regla nueva se porten como esperas
antes de publicarlos ([guía con capturas](chatbot.md#guía-con-capturas-cada-función-paso-a-paso)).

## 6. Buenas prácticas

- **Primero en pruebas.** Diseña, ensaya y publica en el ambiente de pruebas;
  los diseños publicados viajan en el paquete de configuración a producción
  ([ambientes](ambientes.md)).
- **Un cambio a la vez**, con una nota que diga por qué.
- **Empieza por un almacén** y publica para la organización cuando ya
  funcionó un turno en piso.
- **No quites escaneos físicos** salvo que tengas otra forma de comprobar lo
  correcto.
- **Cuida la cuenta de pasos**: cada pantalla de más se paga en cada tarea.
- **Nombres**: flujos nuevos `x_` + qué hacen (`x_mover_a_cuarentena`),
  macros con verbo y objeto (`cerrar_tarima_medida`), textos con verbo al
  inicio ("Cerrar tarima").
- **Avisa al piso** antes de publicar un cambio que ven en la pistola.

El camino completo (desarrollo → pruebas → producción, quién aprueba,
ventanas de cambio y la lista de verificación) está en
[buenas prácticas para meter cambios](buenas-practicas.md).

## 7. Para técnicos

- Pantalla: `apps/web/src/pages/Disenador.tsx` (y `DisenadorComandos.tsx`
  para macros y textos).
- Servidor: `apps/server/src/modules/flow-design.ts` (revisión),
  `flows.ts` (comandos `flow.validate`, `flow.save_draft`, `flow.publish`,
  `flow.rollback`, `flow.rehearse`; consultas `view.flows`,
  `view.flow_versions`, `view.flow_doc`, `view.flow_catalog`),
  `command-designs.ts` (macros y textos). Los procesos del sistema usan
  `process.*`, `view.processes` y `view.process_versions`.
- Versiones: tabla `wms.design_version` (migración 260), una fila por versión;
  `kind` dice qué es: `flow`, `macro` o `command_text`, y desde la ola 8
  `process` para los procesos del sistema. La definición de una versión
  nunca cambia (solo su estado); publicar retira la anterior.
- La pistola corre lo publicado con el mismo motor puro (`rf-engine.ts`) con
  que se dibuja el diagrama.
- Capturas de este manual: `apps/e2e/capturas/asistente-disenador.capturas.ts`
  (lista de nombres en `recorrido.ts`, `CAPTURAS_DISENADOR`). Cada tamaño
  publica un flujo distinto y lo regresa a lo de fábrica al terminar.
