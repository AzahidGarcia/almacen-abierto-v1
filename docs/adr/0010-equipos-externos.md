# ADR 0010: Equipos externos de automatización (robots, bandas, luces y voz)

Fecha: 2026-12-23 · Estado: aceptada para robots (VDA 5050), PLC (OPC UA y
Modbus TCP), módulos de luces y voz; todo **probado solo con simuladores**.

Código: `apps/gateway/src/adapters/` (`vda5050.ts`, `opcua-plc.ts`,
`modbus-plc.ts`, `light-modules.ts`, `voice-tcp.ts`), sus simuladores en
`apps/gateway/src/simulators/` y pruebas en `apps/gateway/test/`.
Manual: [docs/manuales/equipos/automatizacion.md](../manuales/equipos/automatizacion.md).

## Contexto

Un almacén automatizado no solo tiene pistolas e impresoras: tiene bandas con
desviadores (sorters), módulos de luces que guían el surtido, operadores con
diadema de voz y robots móviles (AMR/AGV). La pregunta del dueño fue si
almacen-abierto se puede conectar a ese equipo "de forma sencilla, para
técnicos y no técnicos".

Restricciones:

- El WMS no debe aprender el protocolo de cada marca. Si lo hiciera, cada
  equipo nuevo tocaría el núcleo, y un error de un adaptador podría tumbar el
  servidor.
- La red de planta (OT: PLCs, robots) no debe quedar expuesta a la red de
  oficina ni a internet. Los secuestros de almacenes suelen entrar por ahí.
- Casi nada de esto se puede probar sin el equipo físico. Lo que no se probó con
  equipo real tiene que decirlo.

## Decisión

### 1. Contrato, gateway y adaptadores

```
 WMS (servidor) <-- HTTPS, token por equipo --> gateway (en el almacén) <-- protocolo de planta --> equipo
                   contrato @almacen/device-contract                         adaptador por protocolo
```

- **Contrato** (`apps/device-contract`): eventos (lo que el equipo le dice al
  WMS) y órdenes (lo que el WMS le pide). Es lo único que conoce el servidor.
- **Gateway** (`apps/gateway`): un proceso que corre en una computadora del
  almacén, del lado de la red de planta. Es el **único puente** entre la red de
  planta y el WMS. Lo construye otra rama de esta ola.
- **Adaptadores**: uno por protocolo abierto, no por marca. Cada uno implementa
  `DeviceAdapter` (`start`, `send`, `stop`) y traduce. Si un adaptador falla,
  falla ese equipo, no el WMS.

Cambio al contrato (mínimo y compatible hacia atrás): `robot_order` acepta
`action: 'cancel'` para cancelar una orden en curso (en VDA 5050 es la acción
instantánea `cancelOrder`). Mensajes viejos siguen siendo válidos.

### 2. Robots: VDA 5050 versión 2.x

VDA 5050 es el estándar abierto de la asociación alemana de la industria
automotriz para que un sistema maestro mande trabajo a AGV/AMR de cualquier
marca por MQTT. Lo usamos tal como lo define la versión 2.1:

| Tema MQTT `uagv/v2/<fabricante>/<serie>/...` | Quién publica | Uso aquí |
|---|---|---|
| `order` | gateway | `robot_order` → nodos (sequenceId par) y aristas (impar), todo `released`; la acción va en el último nodo: `pick`/`drop` (con `stationType` y `loadType`), `startCharging`, o ninguna para `move`. |
| `instantActions` | gateway | `robot_order` con `cancel` → `cancelOrder`. |
| `state` | robot | → `robot_state`: `error` si hay un error `FATAL` o la acción final quedó `FAILED`; `arrived` cuando `nodeStates` queda vacío y la acción final está `FINISHED`; `charging`, `moving` o `idle` en lo demás. Solo se emite cuando algo cambia. |
| `connection` (retenido, QoS 1) | robot o broker (última voluntad) | `CONNECTIONBROKEN` u `OFFLINE` → `robot_state` `error`. |
| `visualization`, `factsheet` | robot | No se usan todavía. |

Pérdida de conexión: además del tema `connection`, un vigilante da por perdido
al robot que no publica `state` en 65 s (el estándar pide al menos cada 30 s), y
si el gateway pierde el broker avisa error en todos sus robots.

Asignación: el contrato no dice qué robot; el adaptador da la orden al primer
robot en línea y libre. Para asignación fina (por zona, batería, distancia) se
puede agregar `robotId` opcional al contrato más adelante.

Se eligió la 2.x porque es la que pidió el plan de esta ola y la que tiene más
tiempo en el mercado (desde 2022). La 3.0 se publicó en 2025 (el repositorio
oficial ya va en 3.0.1); pasar a ella es otro adaptador o una opción de versión,
cuando haya un robot real que la pida.

**MassRobotics AMR Interoperability Standard.** Es otro estándar abierto, pero
solo de **reporte de estado** (`identityReport` y `statusReport` con
`operationalState`: `navigating`, `idle`, `charging`, `offline`,
`manualOverride`, ...): sirve para ver robots de varias marcas en un mapa
común, no para mandarles trabajo. No se implementó; si se necesita, es un
adaptador de solo lectura que mapea `operationalState` a `robot_state`
(`navigating` → `moving`, `idle` → `idle`, `charging` → `charging`,
`offline`/`disabled` → `error`).

### 3. Bandas y sorters: PLC por OPC UA o Modbus TCP

El WMS no controla motores ni sensores; eso es del PLC. El WMS solo dice "esta
caja va al carril X" y el PLC confirma lo que pasó. Para no depender de la
marca, se definió un intercambio por **buzones con número de secuencia**, el
patrón de "handshake" que cualquier programador de PLC conoce:

- Petición (WMS → PLC): contenedor, carril y `Seq`; el PLC copia `Seq` en
  `AckSeq` al aceptarla.
- Confirmación (PLC → WMS): contenedor, carril, ok, motivo y `Seq`; el WMS
  escribe `AckSeq` al leerla, y hasta entonces el PLC no publica la siguiente.
- Escáner del túnel (PLC → WMS): datos y `Seq`/`AckSeq`, igual que la confirmación.

Así no se pierde ni se duplica una confirmación aunque el gateway o el PLC se
reinicien. La lógica es una sola (`PlcHandshake`); cambian solo las variables:

- **OPC UA** (IEC 62541, `opcua-plc.ts`): variables con nombre
  (`ns=2;s=WMS.Request.Seq`, configurables). Seguridad por defecto
  `SignAndEncrypt` con `Basic256Sha256` y usuario; `None` solo si se pide
  explícitamente. El cliente es `node-opcua-client`, que se carga solo si se usa
  este adaptador (es grande; ver "Paquetes").
- **Modbus TCP** (`modbus-plc.ts`): holding registers con un mapa configurable;
  textos en ASCII de 2 letras por registro, carril numérico con mapa de nombres,
  motivo como código. El cliente Modbus (funciones 03, 06 y 16) está escrito
  aquí mismo, unas 100 líneas sin dependencias, según la especificación pública.

**PackML** (OPC 30050, ISA-TR88.00.02) estandariza el estado de una máquina
(modos, estados como Execute/Held/Aborted, PackTags de comando, estado y
alarmas). Encaja para saber si una banda está corriendo o detenida, pero no
define "desviar esta caja", así que no se usó para el desvío. Queda como mejora:
leer `Status.StateCurrent` de una banda PackML y reportarlo como heartbeat.

### 4. Módulos de luces (pick/put-to-light)

No hay estándar abierto: cada controlador habla texto propio por TCP. El
adaptador `light-modules.ts` se configura con **plantillas** (`on`, `off`,
`test`) y una expresión regular para el botón de confirmar (grupos `address`,
`qty`, `short`). Tramas por fin de línea o STX/ETX. Los valores se limpian
(sin caracteres de control ni separadores) para que un texto no inyecte otro
mensaje. Si el operador confirma menos de lo pedido, `light_ack` sale con
`short: true` (faltante).

### 5. Voz

Tampoco hay estándar abierto entre WMS y servidor de voz. Se definió uno
sencillo de una línea JSON por mensaje (`speak` → `confirm`/`error`/`heartbeat`),
documentado en el manual, para ponerlo al frente de cualquier servidor de voz con
un traductor pequeño. `expect` viaja para que el servidor de voz pueda repetir la
pregunta sin ir al WMS; la validación final sigue siendo del WMS.

### Paquetes

- `mqtt` (MQTT.js, 5.16.1): ya está en el gateway de esta ola.
- `node-opcua-client`: **opcional**, no está en el lockfile; se carga con
  `import()` solo al usar `opcua-plc`. Instalar con
  `pnpm --filter @almacen/gateway add node-opcua-client`. El simulador OPC UA por
  red usa `node-opcua` (también opcional).
- Modbus, luces y voz: solo `node:net`, sin paquetes.

## Qué se probó y qué falta validar con equipo real

| Pieza | Probado | Cómo | Falta con equipo real |
|---|---|---|---|
| VDA 5050 | simulado | 10 pruebas con broker en memoria y robot simulado; además, una corrida a mano con broker MQTT real (aedes) y el mismo robot simulado: orden, llegada y cancelación | Robot real con VDA 5050 2.x: nombres de nodos y mapa, parámetros de `pick`/`drop` que pida el fabricante, tiempos de `state`, comportamiento de `cancelOrder` a media arista, broker con TLS y usuario por robot. |
| OPC UA | simulado | 9 pruebas con sesión en memoria; además, una corrida a mano con un servidor OPC UA real (node-opcua) y el cliente real, seguridad `None` | PLC real (por ejemplo, un S7-1500 o un controlador TwinCAT con servidor OPC UA): certificados y confianza mutua, `SignAndEncrypt`, tipos de datos reales del programa del PLC, tiempo de ciclo. |
| Modbus TCP | simulado | 9 pruebas contra un servidor Modbus TCP real en un puerto local (simulador) | PLC real con Modbus TCP (por ejemplo, un Modicon): orden de bytes de los textos (`byteSwap`), base de direcciones 0 o 1 según el manual, unidad. |
| Luces | simulado | 9 pruebas contra una barra simulada por TCP | Controlador real: copiar su formato a las plantillas; tiempos de botón; qué pasa con dos pedidos en el mismo módulo. |
| Voz | simulado | 6 pruebas contra un servidor de voz simulado | Servidor de voz real (sistemas tipo diadema con terminal en el cinturón): escribir el traductor de su formato al nuestro; latencia por diálogo. |

Lo que **no** se midió: latencia de punta a punta con equipo real, ni carga con
cientos de cajas por minuto en un sorter.

## Seguridad

- **Redes separadas.** PLCs, robots y controladores viven en la red de planta
  (OT), separada de la de oficina y sin salida a internet (modelo por zonas de
  NIST SP 800-82 r3 e IEC 62443). El gateway es el **único** equipo con un pie en
  cada lado: hacia la planta habla los protocolos de equipo; hacia el WMS, solo
  HTTPS saliente con su token. El WMS nunca abre conexiones hacia la planta.
- **Mínimo privilegio en el PLC.** El WMS solo escribe los buzones de petición y
  los `AckSeq`; nunca toca la lógica, salidas ni modos del PLC. En OPC UA, el
  usuario del gateway debe tener permiso de escritura solo en esas variables. En
  Modbus no hay permisos: limitar en el PLC el rango de registros escribibles y,
  si el PLC lo soporta, usar Modbus/TCP Security (TLS, puerto 802).
- **Credenciales por equipo.** Cada robot, PLC y controlador con su propio
  usuario cuando el protocolo lo permite (usuario MQTT por robot, usuario OPC UA
  por gateway). Las contraseñas no van en la configuración: se nombra la
  variable de entorno que las tiene (`passwordEnv`). Cada equipo se registra en
  el WMS con su token (solo se guarda el hash).
- **Protocolos sin cifrado.** Modbus TCP y los protocolos de texto de luces y voz
  van en claro: deben quedarse dentro de la red de planta. MQTT y OPC UA deben
  usar TLS / `SignAndEncrypt` en producción.
- **Entrada no confiable.** Todo lo que llega del equipo se valida contra el
  contrato (zod) y se recorta a los largos del contrato; mensajes rotos se
  ignoran. Las plantillas limpian separadores para evitar inyección de mensajes.
- **Trazabilidad.** Cada orden y evento lleva id único y queda registrado en el
  servidor (quién, qué, cuándo, resultado), como pide el contrato.

## Consecuencias

- Agregar un robot, sorter, barra de luces o sistema de voz es configuración, no
  código, mientras hable uno de estos protocolos.
- Una marca con protocolo propio necesita un adaptador nuevo (o un traductor
  delante de los genéricos de luces y voz); el núcleo no cambia.
- Antes de decir "compatible" con un equipo concreto hay que hacer la prueba de
  la tabla de arriba con el equipo real. Hasta entonces, la matriz de
  cumplimiento lo marca como "simulado".

## Fuentes

- VDA 5050 versión 2.1.0 (PDF oficial de VDA): https://vda.de/dam/jcr:f0c9c019-1506-4dee-998a-e92723fbf025/VDA5050-V2p1p0.pdf — temas (6.3), publicadores y QoS (6.5), `connection` retenido, `cancelOrder`, acciones `pick`/`drop`/`startCharging`, `state` al menos cada 30 s.
- Repositorio oficial de VDA 5050 (versiones publicadas y esquemas JSON): https://github.com/VDA5050/VDA5050
- MassRobotics AMR Interoperability Standard (esquema JSON): https://github.com/MassRobotics-AMR/AMR_Interop_Standard y anuncio: https://www.massrobotics.org/autonomous-mobile-robot-standards-published-by-massrobotics/
- OPC UA, especificaciones de referencia de la OPC Foundation: https://reference.opcfoundation.org/
- OPC 30050 PackML: https://reference.opcfoundation.org/PackML y resumen en https://reference.opcfoundation.org/specs/OPC-30050/4.2
- Especificaciones Modbus (Application Protocol V1.1b3, Messaging Implementation Guide, Modbus Security Protocol): https://modbus.org/modbus-specifications
- NIST SP 800-82 Rev. 3, Guide to Operational Technology (OT) Security: https://csrc.nist.gov/pubs/sp/800/82/r3/final
