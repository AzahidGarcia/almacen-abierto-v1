# Equipos de automatización: robots, bandas, luces y voz

## En una pantalla

- **Qué es:** conectar robots móviles (VDA 5050), bandas y sorters por PLC (OPC UA o Modbus TCP), módulos de luces y sistemas de voz; todo probado solo con simuladores.
- **Ve directo a:** [Cómo encaja](#cómo-encaja) · [Parte 1: para quien no es técnico](#parte-1-para-quien-no-es-técnico) · [Parte 2: para técnicos](#parte-2-para-técnicos)

Este manual explica cómo conectar almacen-abierto con:

- **Robots móviles** (AMR/AGV) que hablan **VDA 5050**.
- **Bandas y sorters** controlados por un **PLC** con **OPC UA** o **Modbus TCP**.
- **Módulos de luces** (pick-to-light y put-to-light) por TCP.
- **Sistemas de voz** por TCP.

La decisión de arquitectura y sus fuentes están en
[ADR 0010](../../adr/0010-equipos-externos.md).

> **Estado honesto.** Todo esto se probó con **simuladores**, no con equipo
> real. Antes de usarlo en operación, haz la prueba con tu equipo (sección
> "Antes de operar") y avisa qué marca y modelo funcionó.

## Cómo encaja

```
WMS  <--internet o red de oficina (HTTPS)-->  gateway  <--red de planta-->  robot / PLC / luces / voz
```

El **gateway** es un programa que corre en una computadora del almacén. Es el
único que habla con el equipo y con el WMS. El WMS nunca se conecta directo a
un PLC ni a un robot.

---

## Parte 1: para quien no es técnico

```mermaid
flowchart TD
  A(["Pedir al técnico: dirección,<br/>puerto y usuario"]) --> B["Asistente: robots, banda o<br/>sorter, luces o voz"]
  B --> C["Código y datos; nunca la contraseña"]
  C --> D["Probar"]
  D --> E{"¿Contestó?"}
  E -->|sí| F(["Conectado"])
  E -->|sin conexión| G["Revisar la PC del gateway,<br/>la red de planta, IP y puerto"]
  G --> D
```

1. Pide al técnico de tu equipo (o al proveedor) estos datos: la **dirección**
   del equipo (por ejemplo `192.168.10.5`), el **puerto** y, si tiene, el
   **usuario**. La contraseña nunca se escribe en la pantalla: el técnico la
   guarda en la computadora del gateway.
2. En el asistente de equipos del WMS, elige el tipo:
   - "Robots de almacén" para una flota de robots.
   - "Banda o sorter" para un PLC.
   - "Luces (pick o put to light)" para módulos de pick/put-to-light.
   - "Surtido por voz" para un sistema de voz.
3. Escribe un **código** fácil de reconocer (por ejemplo `SORTER-01`) y los datos
   del paso 1.
4. Presiona **Probar**. El WMS manda una orden de prueba y te dice si contestó.
5. Si dice "sin conexión": revisa que la computadora del gateway esté prendida y
   conectada a la red de planta, y que la dirección y el puerto sean correctos.

Mensajes que puedes ver y qué significan:

| Mensaje | Qué pasa | Qué hacer |
|---|---|---|
| no hay robots en línea y libres | Todos los robots están ocupados, cargando o apagados. | Espera o revisa los robots. |
| el robot perdió la conexión | El robot se salió de la red inalámbrica. | Revisa el robot; la orden queda pendiente. |
| el PLC no aceptó la petición a tiempo | El PLC está detenido o en modo manual. | Avisa a mantenimiento. |
| carril lleno / carril inexistente | El sorter no pudo mandar la caja a ese carril. | La caja sale por el carril de rechazo; reubícala. |
| sin conexión con el controlador | La barra de luces o su controlador no contesta. | Revisa el cable de red del controlador. |

---

## Parte 2: para técnicos

### Probar sin equipo (simuladores)

Desde `apps/gateway`:

| Equipo | Comando | Notas |
|---|---|---|
| Robots VDA 5050 | `MQTT_URL=mqtt://localhost:1883 ROBOTS=2 pnpm exec tsx src/simulators/vda5050.ts` | Necesita un broker MQTT (por ejemplo Mosquitto). Robots `almacen-sim/SIM-001`, ... |
| PLC Modbus TCP | `PORT=5020 pnpm exec tsx src/simulators/modbus-plc.ts` | Carriles 1 a 4. Escribe un código + Enter para simular una lectura del túnel. |
| PLC OPC UA | `PORT=4840 pnpm exec tsx src/simulators/opcua-plc.ts` | Requiere `pnpm --filter @almacen/gateway add node-opcua`. Variables `ns=1;s=WMS.*`, seguridad `None` (solo para pruebas). |
| Barra de luces | `PORT=7000 pnpm exec tsx src/simulators/light-modules.ts` | Escribe `<dirección> [cantidad]` + Enter para presionar un botón. |
| Servidor de voz | `PORT=7100 pnpm exec tsx src/simulators/voice-tcp.ts` | Contesta solo con lo esperado; escribe `<operador> <palabras>` para hablar. |

Pruebas automáticas: `pnpm --filter @almacen/gateway test`.

### Robots (adaptador `vda5050`, tipo `robot_fleet`)

```mermaid
flowchart TD
  A(["robot_order del WMS"]) --> B{"Tipo"}
  B -->|pick, drop, move o charge| C{"¿Hay robot en línea y libre?"}
  C -->|no| X1["Error: no hay robots libres"]
  C -->|sí| D["Publica order VDA 5050"]
  D --> E["robot_state: moving"]
  E --> F{"¿Termina?"}
  F -->|sí| G(["arrived"])
  F -->|error fatal, acción fallida<br/>o sin state 65 s| H(["error: la orden queda<br/>pendiente y hay excepción"])
  B -->|cancel| I(["instantActions cancelOrder"])
```

Un equipo del WMS = una flota. Configuración:

```json
{
  "deviceCode": "FLOTA-01",
  "brokerUrl": "mqtts://broker.planta.local:8883",
  "username": "gateway-almacen",
  "passwordEnv": "MQTT_PASSWORD_FLOTA01",
  "robots": [
    { "robotId": "AMR-1", "manufacturer": "fabricante", "serialNumber": "0001" },
    { "robotId": "AMR-2", "manufacturer": "fabricante", "serialNumber": "0002" }
  ],
  "nodePositions": { "PICK-01": { "x": 12.5, "y": 3.0, "mapId": "planta-baja" } },
  "stationType": "rack",
  "loadType": "tote"
}
```

| Campo | Por defecto | Para qué |
|---|---|---|
| `interfaceName`, `majorVersion` | `uagv`, `v2` | Inicio de los temas: `uagv/v2/<fabricante>/<serie>/<tema>`. |
| `version` | `2.1.0` | Va en cada mensaje. |
| `nodePositions` | ninguno | Coordenadas por nodo, si el robot no conoce los nodos por nombre. |
| `stationType`, `loadType` | `rack`, `tote` | Parámetros de `pick` y `drop` (el fabricante dice cuáles espera). |
| `stateTimeoutMs` | `65000` | Sin `state` en este tiempo, el robot se da por perdido. |

Qué hace con cada orden del WMS:

- `robot_order` `pick`/`drop`/`move`/`charge`: publica `order` con un nodo por
  cada elemento de `nodes` y la acción en el último (`startCharging` para `charge`).
  La orden va al primer robot en línea y libre.
- `robot_order` `cancel`: publica `instantActions` con `cancelOrder` al robot que
  tiene esa orden.
- Eventos `robot_state`: `moving` mientras trabaja, `arrived` al terminar,
  `error` (error FATAL, acción fallida, conexión perdida, sin reportes),
  `charging`, `idle`.

### Bandas y sorters (adaptadores `opcua-plc` y `modbus-plc`, tipos `conveyor` y `sorter`)

```mermaid
sequenceDiagram
  participant W as WMS y gateway
  participant P as PLC
  W->>P: Petición: contenedor, carril y Seq
  P-->>W: AckSeq = Seq, antes de 2 s
  Note over W,P: sin AckSeq a tiempo: el PLC no aceptó, aviso a mantenimiento
  P->>W: Confirmación: contenedor, carril real, ok y motivo, Seq + 1
  W-->>P: AckSeq = Seq
  Note over W,P: ok = 0 por carril lleno o inexistente: la caja va a rechazo y se crea excepción
```

#### Para el programador del PLC: los tres buzones

El WMS nunca controla motores. Solo usa tres buzones con número de secuencia:

1. **Petición** (el WMS escribe): contenedor, carril y al final `Seq`. Cuando
   el PLC guarda la petición en su seguimiento, copia `Seq` en `AckSeq`. El WMS
   espera esa copia (2 s por defecto) y no escribe otra petición antes.
2. **Confirmación** (el PLC escribe): cuando la caja pasa (o no pudo pasar) el
   desviador, el PLC escribe contenedor, carril real, ok (1/0), motivo y, al
   final, `Seq` + 1. Mientras `Seq ≠ AckSeq`, el buzón está ocupado: el PLC
   guarda las siguientes en su cola. El WMS lee, avisa y escribe `AckSeq = Seq`.
3. **Escáner del túnel** (opcional, el PLC escribe): datos y `Seq`, igual que la
   confirmación.

Las secuencias van de 1 a 32000 y vuelven a 1. Cero significa "nunca se ha usado".

#### OPC UA

```json
{
  "deviceCode": "SORTER-01",
  "endpointUrl": "opc.tcp://192.168.10.5:4840",
  "securityMode": "SignAndEncrypt",
  "securityPolicy": "Basic256Sha256",
  "username": "wms-gateway",
  "passwordEnv": "OPCUA_PASSWORD_SORTER01",
  "nodePrefix": "ns=3;s=WMS",
  "laneType": "Int16"
}
```

Variables por defecto (`<prefijo>.` + nombre); cualquiera se cambia en `nodes`
(útil cuando el PLC nombra sus variables de otra forma, por ejemplo con
comillas por bloque de datos: `"nodes": { "requestSeq": "ns=3;s=\"WMS\".\"Req\".\"Seq\"" }`):

| Buzón | Variables | Tipo |
|---|---|---|
| Petición | `Request.Container`, `Request.Lane`, `Request.Seq`; el PLC escribe `Request.AckSeq` | String, `laneType`, `seqType` |
| Confirmación | `Confirm.Container`, `Confirm.Lane`, `Confirm.Ok`, `Confirm.Reason`, `Confirm.Seq`; el WMS escribe `Confirm.AckSeq` | String, `laneType`, Boolean, String, `seqType` |
| Escáner | `Scan.Data`, `Scan.Seq`; el WMS escribe `Scan.AckSeq` | String, `seqType` |

`seqType` es `Int32` por defecto y `laneType` es `String`. Con `"scanner": false`
no se lee el escáner. El cliente OPC UA (`node-opcua-client`) se instala aparte:
`pnpm --filter @almacen/gateway add node-opcua-client`. La primera vez crea el
certificado del gateway; hay que marcarlo como confiable en el PLC (y el del PLC
en el gateway).

#### Modbus TCP

```json
{
  "deviceCode": "BANDA-01",
  "host": "192.168.10.6",
  "port": 502,
  "unitId": 1,
  "lanes": { "RAMPA-NORTE": 1, "RAMPA-SUR": 2, "RECHAZO": 99 }
}
```

Mapa de holding registers por defecto (dirección 0 = primer registro; si el
manual del PLC numera desde 40001 o desde 1, resta lo que corresponda):

| Registro | Contenido | Escribe |
|---|---|---|
| 0-9 | Contenedor de la petición (ASCII, 2 letras por registro, 20 letras) | WMS |
| 10 | Carril pedido (número) | WMS |
| 11 | Seq de la petición | WMS |
| 12 | AckSeq de la petición | PLC |
| 20-29 | Contenedor confirmado | PLC |
| 30 | Carril real | PLC |
| 31 | Ok (1 sí, 0 no) | PLC |
| 32 | Código de motivo (0 ninguno) | PLC |
| 33 | Seq de la confirmación | PLC |
| 34 | AckSeq de la confirmación | WMS |
| 40 | Seq del escáner | PLC |
| 41 | AckSeq del escáner | WMS |
| 42 | Largo de la lectura en letras | PLC |
| 43-74 | Lectura (ASCII, 64 letras) | PLC |

Opciones: `requestBase`, `confirmBase`, `scanBase` (`null` sin escáner),
`containerRegs`, `scanRegs`, `byteSwap` (si las letras salen volteadas, como
"BA" en vez de "AB"), `reasonCodes` (por defecto 1 carril inexistente, 2 carril
lleno, 3 sin lectura, 4 caja fuera de medida, 5 no llegó al desviador),
`pollMs` (100), `acceptTimeoutMs` (2000), `timeoutMs` (1000).

### Módulos de luces (adaptador `light-modules`, tipo `light_module`)

```mermaid
flowchart LR
  A(["light_on: ubicación, cantidad<br/>y color"]) --> B["Se prende la luz"]
  B --> C["El operador toma y<br/>presiona confirmar"]
  C --> D{"¿Confirmó la cantidad pedida?"}
  D -->|sí| E(["pick.confirm"])
  D -->|menos| F(["short: faltante"])
  B -.->|sin conexión con el controlador| X["Revisar el cable de red"]
```

```json
{
  "deviceCode": "LUCES-01",
  "host": "192.168.10.20",
  "port": 7000,
  "framing": "line",
  "templates": { "on": "ON;{address};{qty};{color};{text}", "off": "OFF;{address}", "test": "" },
  "ackPattern": "^ACK;(?<address>[^;]+);(?<qty>\\d+)(?:;(?<short>[01]))?$",
  "slots": { "A-01-01": "101", "A-01-02": "102" },
  "colors": { "verde": "G", "rojo": "R" }
}
```

- Copia el formato del manual del controlador a `templates`. Variables:
  `{address}`, `{qty}`, `{color}`, `{text}`.
- `ackPattern` reconoce el botón de confirmar. Grupos con nombre: `address`
  (obligatorio), `qty` y `short` (1 = faltante). Si el operador confirma menos
  de lo pedido, el WMS recibe `short: true` aunque el controlador no lo marque.
- `framing`: `line` (fin de línea) o `stx_etx` (0x02 ... 0x03).
- `unsafeChars` (`;|,`): se quitan de los valores para que un texto no pueda
  meter otro mensaje.

### Voz (adaptador `voice-tcp`, tipo `voice`)

```mermaid
sequenceDiagram
  participant W as WMS y gateway
  participant V as Servidor de voz
  W->>V: speak con texto y lo que espera oír
  V-->>W: confirm con las palabras del operador y la tarea
  V-->>W: error, por ejemplo operador sin sesión
  V-->>W: heartbeat
```

```json
{ "deviceCode": "VOZ-01", "host": "192.168.10.30", "port": 7100 }
```

El gateway se conecta al servidor de voz y habla una línea JSON por mensaje
(UTF-8):

```text
gateway -> voz: {"type":"speak","id":"<uuid>","operator":"OP-07","text":"Pasillo 3, nivel 2","expect":"42"}
voz -> gateway: {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid>","taskId":"<uuid opcional>"}
voz -> gateway: {"type":"error","replyTo":"<uuid>","reason":"operador sin sesión"}
voz -> gateway: {"type":"heartbeat"}
```

Si tu sistema de voz tiene su propio formato, pon un traductor pequeño entre él
y el gateway, o escribe un adaptador nuevo con la misma interfaz.

### Seguridad (obligatorio en producción)

- Equipo de planta en su propia red, sin internet. Solo la computadora del
  gateway ve las dos redes, y hacia el WMS solo sale por HTTPS.
- Contraseñas solo en variables de entorno de la computadora del gateway; en la
  configuración va el **nombre** de la variable (`passwordEnv`).
- MQTT con TLS (`mqtts://`) y un usuario por robot; OPC UA con `SignAndEncrypt`.
- Modbus, luces y voz no cifran: que nunca salgan de la red de planta. En el PLC,
  deja escribibles solo los registros de los buzones.

### Antes de operar (prueba con el equipo real)

1. Conecta el gateway al equipo y corre la orden de prueba desde el asistente.
2. Robots: manda una orden `move` corta, una `pick` y cancela una a medio camino.
3. Sorter: manda 20 cajas a carriles distintos, una a un carril lleno y una a uno
   que no existe; revisa que lleguen 22 confirmaciones sin repetir.
4. Luces: prende 5 módulos, confirma uno completo y uno con faltante.
5. Voz: un diálogo completo con un operador y uno con dígitos equivocados.
6. Desconecta el cable de red 30 s y vuelve a conectarlo: el gateway debe
   avisar y recuperarse solo.

### Agregar otra marca o protocolo

Crea `apps/gateway/src/adapters/<nombre>.ts` con una clase que implemente
`DeviceAdapter` de `@almacen/device-contract` (`name`, `kinds`, `start`,
`send`, `stop`), su simulador en `src/simulators/<nombre>.ts` y una prueba en
`test/<nombre>.test.ts` que valide cada evento con `DeviceEvent.parse`. Usa
como ejemplo el más parecido de los cinco de este manual.
