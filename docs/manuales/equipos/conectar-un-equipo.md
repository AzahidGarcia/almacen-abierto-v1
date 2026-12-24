# Conectar un equipo (guía para personas no técnicas)

## En una pantalla

- **Qué es:** guía para personas no técnicas: conectar un escáner, impresora, báscula, lector RFID, banda, voz, luces o robots con el asistente **Conectar un equipo**, en cinco pasos, y qué hacer si algo falla.
- **Ve directo a:** [1. Antes de empezar](#1-antes-de-empezar) · [2. Paso 1](#2-paso-1-qué-equipo-es) · [6. Probar](#6-paso-5-probar) · [9. Si algo no funciona](#9-qué-hacer-si-algo-no-funciona) · [10. Seguridad](#10-seguridad-qué-cuidar)

Esta guía explica cómo conectar al almacén un escáner, una impresora de
etiquetas, una báscula, un lector RFID, una banda o sorter, un sistema de voz,
luces de surtido o robots, usando el asistente **Conectar un equipo**. No hace
falta saber de redes: el asistente pregunta en palabras sencillas y, cuando
algo no lo sabes, tiene una opción **No sé** que te dice cómo averiguarlo.

Para la parte técnica (instalar el gateway, la API de equipos, escribir un
adaptador) está el [manual técnico estándar](../tecnico/estandar.md), sección
de equipos externos.

> Las capturas de esta guía están pendientes. Cada una está marcada así:
> **[Captura pendiente: …]**, con lo que debe mostrar.

## Contenido

1. [Antes de empezar](#1-antes-de-empezar)
2. [Paso 1: qué equipo es](#2-paso-1-qué-equipo-es)
3. [Paso 2: cómo se conecta](#3-paso-2-cómo-se-conecta)
4. [Paso 3: datos del equipo](#4-paso-3-datos-del-equipo)
5. [Paso 4: registrar y guardar el token](#5-paso-4-registrar-y-guardar-el-token)
6. [Paso 5: probar](#6-paso-5-probar)
7. [Escáner o báscula directo a la pistola o computadora](#7-escáner-o-báscula-directo-a-la-pistola-o-computadora)
8. [La pantalla Equipos](#8-la-pantalla-equipos)
9. [Qué hacer si algo no funciona](#9-qué-hacer-si-algo-no-funciona)
10. [Seguridad: qué cuidar](#10-seguridad-qué-cuidar)

---

## 1. Antes de empezar

El asistente completo, de principio a fin:

```mermaid
flowchart TD
  A(["Datos → Equipos → Conectar un equipo"]) --> B["Paso 1: qué equipo es"]
  B --> C["Paso 2: una o dos preguntas<br/>eligen la conexión"]
  C --> D["Paso 3: nombre, código y<br/>datos de conexión"]
  D --> E{"¿Datos completos y bien escritos?"}
  E -->|no| D
  E -->|sí| F["Paso 4: registrar; el token<br/>se ve una vez"]
  F --> G{"¿Cómo se conecta?"}
  G -->|directo al navegador| H["Paso 5: conectar y probar<br/>en esta pantalla"]
  G -->|con gateway| I["Pegar gateway.yaml y el token<br/>en la PC del gateway"]
  G -->|API de otra marca| J["Darle token y URL<br/>al sistema externo"]
  I --> K["Paso 5: Probar ahora"]
  J --> K
  K --> L{"Resultado"}
  L -->|Listo| M(["Conectado"])
  L -->|nadie recogió la prueba| N["Revisar gateway, yaml y token: 9"]
  L -->|motivo del equipo| O["Atender: por ejemplo<br/>sin etiquetas"]
  H --> M
  K -.->|Probar después| P(["Queda registrado;<br/>se prueba en Equipos"])
```

- Necesitas un usuario que pueda **conectar equipos** (el administrador ya
  puede; a otros roles se les da el permiso `device.register`).
- Ten el equipo prendido y a la mano. Si es de red (impresora, lector RFID),
  ten a la mano su **hoja de configuración**: ahí viene su dirección IP.
- Elige el almacén correcto arriba a la derecha: el equipo queda registrado en
  ese almacén.

Para abrir el asistente: **Datos → Equipos → Conectar un equipo**.

**[Captura pendiente: menú con Datos → Equipos y el botón "Conectar un equipo" arriba a la derecha]**

## 2. Paso 1: qué equipo es

Elige la tarjeta con el dibujo de tu equipo y presiona **Siguiente**.

| Tarjeta | Para qué sirve |
|---|---|
| Escáner o pistola | Lee códigos de barras. |
| Impresora de etiquetas | Imprime etiquetas de cajas, tarimas y ubicaciones. |
| Báscula | Pesa cajas o producto. |
| Lector RFID | Lee muchas etiquetas a la vez, sin verlas. |
| Banda o sorter | Mueve cajas y las desvía a su carril. |
| Surtido por voz | Una diadema dice qué hacer y escucha la respuesta. |
| Luces (pick o put to light) | Una luz marca dónde tomar o dejar y cuántas piezas. |
| Robots de almacén | Robots móviles (AMR o AGV) que llevan mercancía. |
| Otro equipo | Algo que no está en la lista. |

Con teclado: **Tab** llega a las tarjetas, las **flechas** cambian de tarjeta
y **Tab** de nuevo llega a **Siguiente**.

**[Captura pendiente: paso 1 con las nueve tarjetas y "Impresora de etiquetas" elegida]**

## 3. Paso 2: cómo se conecta

```mermaid
flowchart TD
  A(["Tipo de equipo"]) --> B{"¿Cuál?"}
  B -->|escáner| C{"¿Escribe solo en un campo?"}
  C -->|sí| T(["Teclado: nada que instalar"])
  C -->|no| U["USB, Bluetooth, red o<br/>a otra computadora"]
  B -->|impresora| D{"¿Tiene IP?"}
  D -->|sí| R(["Red con gateway"])
  D -->|no| S(["Cable a la PC del gateway"])
  D -->|no sé| H["Imprimir su hoja de configuración"]
  H --> D
  B -->|báscula| E{"¿USB a esta computadora?"}
  E -->|sí| N(["Directo al navegador"])
  E -->|no| R
  B -->|voz| F{"¿En la pistola?"}
  F -->|sí| P(["Mi perfil → Accesibilidad"])
  F -->|no| Q(["API de otra marca"])
  B -->|robots| G{"¿VDA 5050?"}
  G -->|sí| R
  G -->|no| Q
  B -->|banda, luces o RFID| R
```

El asistente hace una o dos preguntas y con tus respuestas elige la forma de
conexión (el "protocolo"). Al final te dice en una frase cómo quedará, por
ejemplo *Se conectará: Red (dirección IP)*. Si te equivocaste, toca
**Cambiar respuestas**.

Las preguntas según el equipo:

| Equipo | Te pregunta | Qué pasa con tu respuesta |
|---|---|---|
| Escáner | ¿Al escanear aparece el código escrito solo en un campo de texto? | **Sí**: funciona como teclado, no hay que instalar nada. **No**: pregunta si va por USB, Bluetooth, red o a otra computadora. |
| Impresora | ¿Tiene dirección de red (IP)? | **Sí**: se conecta por red. **No**: va por cable a una computadora con el gateway. **No sé**: te dice cómo imprimir su hoja de configuración. |
| Báscula | ¿Cómo se conecta? | **USB a esta computadora**: directo al navegador. **Red** o **cable a otra computadora**: con gateway. |
| Lector RFID | ¿Tiene IP? ¿Su manual menciona MQTT? | Red o MQTT con gateway. |
| Banda o sorter | ¿Desvía cajas a carriles? ¿Cómo habla su tablero (PLC)? | La segunda pregunta es para el técnico de la banda: OPC UA, Modbus o MQTT. |
| Voz | ¿En la pistola o con un sistema de otra marca? | **En la pistola**: no hay que registrar nada (se prende en Mi perfil → Accesibilidad). **Otra marca**: se conecta por API. |
| Luces | ¿Por MQTT, Modbus u otra? | Con gateway. |
| Robots | ¿Su sistema habla VDA 5050? | **Sí**: VDA 5050 con gateway. **No**: por su propia API. |

**[Captura pendiente: paso 2 de la impresora con la pregunta "¿La impresora tiene dirección de red (IP)?" y la ayuda de "No sé" abierta]**

**[Captura pendiente: paso 2 con la frase "Se conectará: Red (dirección IP)" y el aviso de que hace falta el gateway]**

## 4. Paso 3: datos del equipo

Siempre pide dos datos:

- **Nombre**: para reconocerlo, por ejemplo *Impresora de empaque 1*.
- **Código**: corto y único, por ejemplo *IMP-01*. El asistente sugiere uno.

Y, según cómo se conecta, uno o dos más:

| Conexión | Qué escribes | Ejemplo |
|---|---|---|
| Red (IP) | Dirección IP y puerto | 192.168.1.50 y 9100 (las impresoras casi siempre usan 9100) |
| Cable a otra computadora | Puerto y velocidad | COM3 o /dev/ttyUSB0, 9600 |
| USB directo (báscula) | Velocidad | 9600 (la más común) |
| MQTT o VDA 5050 | Dirección del servidor MQTT y tema (opcional) | mqtt://192.168.1.30:1883 |
| PLC por OPC UA | Dirección | opc.tcp://192.168.1.20:4840 |
| Sistema externo por API | Dirección del sistema (opcional) | https://flota.ejemplo.local |

Si falta algo o está mal escrito, al presionar **Siguiente** el campo se marca
en rojo, el cursor va al primero que hay que corregir y abajo dice qué poner.
Aquí no se escriben contraseñas: solo datos de conexión.

**[Captura pendiente: paso 3 con el campo "Dirección IP" marcado en rojo y su mensaje]**

## 5. Paso 4: registrar y guardar el token

Presiona **Registrar equipo**. El almacén te da el **token** del equipo: una
clave larga que el equipo usa para hablar con el almacén.

- **Se muestra una sola vez.** Presiona **Copiar** y pégalo donde se lo vas a
  dar (el gateway o el sistema del proveedor). El almacén solo guarda una
  huella del token, no el token: nadie lo puede volver a ver.
- Si lo pierdes, no pasa nada grave: en **Equipos** usa **Rotar token** y
  pon el nuevo. El anterior deja de servir en ese momento.

Qué sigue depende de cómo se conecta:

- **Directo al navegador** (escáner como teclado, escáner USB o de anillo,
  báscula USB): no hay que instalar nada. El token queda en un desplegable por
  si algún día lo conectas con gateway.
- **Con gateway** (red, cable a otra computadora, MQTT, PLC, VDA 5050): el
  asistente muestra cuatro pasos cortos, listos para copiar:
  1. En una computadora junto al equipo o en la misma red, que se quede
     prendida, instala el gateway (los pasos para sistemas están en el
     [manual de equipos, sección 3](README.md#3-instalar-el-gateway-como-servicio)).
  2. Guarda como `gateway.yaml` el texto que te muestra. Ya trae la dirección
     del almacén (`servidor.url`), el código del equipo (`codigo`), el nombre
     de la variable donde va el token (`token_env`, por ejemplo
     `ALMACEN_TOKEN_IMP_01`) y el adaptador con la IP, el puerto o el cable que
     escribiste. **El token no va en ese archivo**: el gateway no arranca si lo
     encuentra ahí.
  3. Pon el token que copiaste en esa variable de la computadora del gateway
     (el asistente muestra cómo en Linux y en Windows).
  4. Revísalo con `--check` y ábrelo; cuando diga «conectado», regresa al
     asistente para probar.
  Un mismo gateway puede manejar varios equipos: cada uno lleva su bloque en
  `equipos:` y su propia variable con su token. Para bandas y sorters con PLC
  y para robots, el asistente avisa qué falta completar con quien programó el
  equipo ([automatización](automatizacion.md)).
- **Sistema de otra marca por API** (voz, robots con API propia): dale al
  proveedor la dirección del almacén, el código y el token. Que guarde el
  token como secreto, nunca en un correo abierto.

**[Captura pendiente: paso 4 con el token, el botón Copiar, el aviso "única vez" y las instrucciones del gateway]**

## 6. Paso 5: probar

El asistente prueba el equipo y te dice **Listo** o qué revisar.

| Equipo | Cómo se prueba |
|---|---|
| Escáner como teclado | Escaneas un código en el campo. Si se escribió a mano o sin Enter al final, te lo dice. |
| Escáner USB o de anillo | Presionas **Conectar escáner USB** o **Buscar escáner de anillo**, eliges el equipo en la ventana del navegador y escaneas algo. |
| Báscula USB | Presionas **Conectar báscula**, la eliges y pones algo encima. Aparece el peso (por ejemplo *1.250 kg*). |
| Impresora | Presionas **Probar ahora**: el gateway le pregunta a la impresora su estado (no imprime nada). Si tiene etiquetas, cinta y la tapa cerrada, dice **Listo**; si no, dice qué le falta (por ejemplo «sin etiquetas»). |
| Escáner, báscula o RFID con gateway | **Probar ahora** revisa que conteste y luego te pide escanear, pesar o acercar una etiqueta. Espera hasta un minuto. |
| Banda, luces, robots, voz externa | **Probar ahora** revisa que conteste. |

La prueba espera hasta 10 segundos la respuesta del equipo. Si el gateway no
está encendido, dice que **nadie recogió la prueba** y qué revisar.

Si todavía no instalas el gateway, toca **Probar después**: el equipo queda
registrado y lo pruebas más tarde en **Equipos → Ver → Probar**.

**[Captura pendiente: paso 5 de la báscula con "Listo: la báscula marca 1.250 kg"]**

**[Captura pendiente: paso 5 de la impresora con "Todavía no" y la lista de qué revisar]**

## 7. Escáner o báscula directo a la pistola o computadora

```mermaid
flowchart LR
  A(["Piso o Empaque → Conectar<br/>escáner o báscula"]) --> B{"¿Chrome o Edge?"}
  B -->|no: Safari| X(["No se puede: usa el escáner<br/>en modo teclado"])
  B -->|sí| C["Elegir USB, anillo o báscula<br/>en la ventana del navegador"]
  C --> D(["Arriba: conectado o el peso;<br/>lo leído entra al mismo campo"])
  D -.->|se desconecta| E["Aviso en pantalla y al<br/>lector de pantalla"]
```

No hace falta el asistente para conectar un escáner USB, un escáner de anillo
o una báscula a la pantalla donde trabajas:

1. En **Piso** (la pistola) o en **Empaque**, abre **Conectar escáner o
   báscula a esta pantalla**.
2. Toca **Escáner USB**, **Escáner de anillo (Bluetooth)** o **Báscula USB**
   y elige el equipo en la ventana del navegador. Para la báscula, elige antes
   la velocidad (si no sabes, 9600).
3. Arriba aparece lo conectado, por ejemplo *Escáner USB: conectado* o
   *Báscula: 1.250 kg (estable)*.

Cosas que conviene saber:

- **Funciona en Chrome y Edge** (computadora y Android). Safari (iPhone, iPad)
  y Firefox no lo permiten; ahí pon el escáner en **modo teclado** y funciona
  igual. Si el navegador no puede, la pantalla lo dice y ofrece esa opción.
- **El permiso se recuerda.** La siguiente vez que abras la app en ese
  navegador, el escáner USB y la báscula se reconectan solos (si están
  enchufados). El anillo Bluetooth se vuelve a conectar con el botón.
- **El escáner entra al mismo campo** que siempre: lo que lee aparece en el
  paso de la pistola como si fuera una pistola en modo teclado, con su pitido.
- **La báscula en Empaque**: al cerrar la caja, si dejaste vacío el campo
  **Peso de la caja**, se usa el peso de la báscula (solo si está estable). El
  almacén lo compara contra el peso esperado y avisa si no cuadra. También
  puedes tocar **Usar peso de la báscula** o escribirlo a mano.
- Si se desconecta, la pantalla lo avisa (también al lector de pantalla) y
  puedes seguir en modo teclado o escribiendo el peso.

**[Captura pendiente: pistola con la pastilla "Báscula: 1.250 kg (estable)" arriba y el panel de conexión abierto]**

**[Captura pendiente: Empaque con el campo "Peso de la caja" y el texto "La báscula marca 1.250 kg"]**

## 8. La pantalla Equipos

**Datos → Equipos** muestra todos los equipos del almacén con:

- **Estado**: *conectado* (mandó señal en los últimos 2 minutos), *sin señal*,
  *en navegador* (se conecta en cada pistola o computadora, no manda señal al
  servidor) o *archivado*.
- **Última señal**: hace cuánto se supo de él.
- Arriba, el resumen: cuántos conectados, sin señal y en navegador.

La lista se actualiza sola cada 30 segundos. Como toda tabla del sistema,
tiene buscador, exportar a CSV y vistas guardadas.

Al tocar **Ver** en un equipo se abre su detalle:

- **Probar**: le manda una prueba y dice si respondió y en cuánto tiempo, o
  qué revisar.
- **Rotar token**: genera uno nuevo (se muestra una sola vez) y el anterior
  deja de servir.
- **Archivar**: pide el motivo. El equipo deja de usarse, pero su historial se
  conserva (nada se borra).
- **Actividad reciente**: lo que mandó el equipo (escaneos, pesos, lecturas) y
  lo que se le pidió (imprimir, desviar, prender luz), con su resultado.

**[Captura pendiente: Equipos con tres equipos (uno conectado, uno sin señal, uno en navegador)]**

**[Captura pendiente: detalle de una impresora con Probar, Rotar token, Archivar y su actividad]**

## 9. Qué hacer si algo no funciona

```mermaid
flowchart TD
  A(["Algo no funciona"]) --> B{"¿Qué dice?"}
  B -->|no puede conectarse directo| C["Chrome o Edge, o modo teclado"]
  B -->|se escribió a mano| D["Modo teclado con sufijo Enter"]
  B -->|la báscula no manda peso| E["Velocidad y modo continuo"]
  B -->|nadie recogió la prueba| F["PC del gateway prendida, yaml<br/>con el código y token en su variable"]
  B -->|motivo del equipo| G["Prendido, misma red, IP correcta;<br/>en impresora, lo que le falta"]
  C --> H(["Probar otra vez"])
  D --> H
  E --> H
  F --> H
  G --> H
```

| Lo que ves | Qué revisar |
|---|---|
| *Este navegador no puede conectarse directo a equipos USB o Bluetooth* | Usa Chrome o Edge, o pon el escáner en modo teclado. |
| *Parece que se escribió a mano* al probar un escáner | Que esté en modo teclado (USB HID keyboard) y con sufijo Enter (CR). El manual del escáner trae los códigos para configurarlo. |
| *La báscula no manda peso* | La velocidad (prueba 9600 o la de su manual) y que la báscula esté en modo continuo o "impresión". |
| *Este anillo no tiene puerto serie Bluetooth* | Emparéjalo en la configuración de Bluetooth del equipo: funcionará en modo teclado. |
| *Todavía no* y *nadie recogió la prueba* | Que la computadora del gateway esté prendida y el gateway abierto; que su `gateway.yaml` tenga el código de este equipo y que la variable de `token_env` tenga su token; que `--check` no marque FALLA. |
| *Todavía no* con un motivo del equipo | Que el equipo esté prendido y en la misma red, y que la IP sea la correcta. En una impresora, el motivo dice qué le falta (*sin etiquetas*, *cabezal abierto*, *sin cinta*, *en pausa*). |
| La impresora dijo *Listo* pero no salen etiquetas al trabajar | Que la impresora esté en lenguaje ZPL (casi todas las de etiquetas lo aceptan; algunas hay que cambiarlas en su menú) y que sea la impresora elegida para esa mesa o almacén (manual de administración, 13.3). |
| *No llegó ninguna lectura en un minuto* | Que escanees, peses o acerques la etiqueta mientras dice *Esperando la lectura…*; que el gateway esté abierto. |
| Un equipo aparece *sin señal* en Equipos | Lo mismo que arriba. Si el equipo se quitó, archívalo. |

Si sigue igual, pide ayuda a sistemas y diles el **motivo técnico** que aparece
debajo de la lista.

## 10. Seguridad: qué cuidar

- **El token es como una llave.** Quien lo tenga puede mandar escaneos o
  pesos a nombre de ese equipo. No lo mandes por chat ni correo abierto; si
  crees que alguien lo vio, **rota el token**.
- **Cada equipo tiene el suyo.** Si se pierde o se roba uno, se archiva o se
  rota solo ese.
- **Todo queda registrado**: quién registró, probó, rotó o archivó cada
  equipo, y cada escaneo, peso u orden con su resultado.
- En el asistente nunca se escriben contraseñas del equipo ni del wifi: solo
  datos de conexión (IP, puerto, velocidad).
