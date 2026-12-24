# Manual de equipos: gateway y SDK

## En una pantalla

- **Qué es:** manual técnico de equipos: cómo funciona el gateway, instalarlo como servicio, su archivo de configuración, cada adaptador, simuladores, el SDK, el formato en el cable y cómo agregar un adaptador.
- **Código:** `apps/gateway`, `apps/device-sdk` y `apps/device-contract` (cada uno con su README).
- **Ve directo a:** [1. Cómo funciona](#1-cómo-funciona) · [2. Paso a paso](#2-paso-a-paso) · [5. Adaptadores](#5-adaptadores) · [8. Simuladores](#8-probar-sin-hardware-simuladores) · [9. SDK](#9-sdk-conectar-tu-propio-equipo) · [11. Agregar un adaptador](#11-agregar-un-adaptador) · [13. Probado y simulado](#13-qué-está-probado-y-qué-está-simulado)

Para técnicos que conectan impresoras de etiquetas, escáneres, básculas,
lectores RFID, bandas y otros equipos con almacen-abierto. Si no eres técnico,
empieza por el asistente de equipos de la app web:
te guía para registrar el equipo y te da su token; este manual es para el paso
de instalar el gateway en la computadora del almacén.

Contenido:

1. [Cómo funciona](#1-cómo-funciona)
2. [Paso a paso](#2-paso-a-paso)
3. [Instalar el gateway como servicio (Linux y Windows)](#3-instalar-el-gateway-como-servicio)
4. [Archivo de configuración](#4-archivo-de-configuración)
5. [Adaptadores](#5-adaptadores)
6. [Revisar con --check](#6-revisar-con---check)
7. [Registro, cola sin red y órdenes](#7-registro-cola-sin-red-y-órdenes)
8. [Probar sin hardware: simuladores](#8-probar-sin-hardware-simuladores)
9. [SDK: conectar tu propio equipo](#9-sdk-conectar-tu-propio-equipo)
10. [Formato en el cable (curl, Python, cualquier lenguaje)](#10-formato-en-el-cable)
11. [Agregar un adaptador](#11-agregar-un-adaptador)
12. [Seguridad](#12-seguridad)
13. [Qué está probado y qué está simulado](#13-qué-está-probado-y-qué-está-simulado)

---

## 1. Cómo funciona

El WMS nunca habla el protocolo de cada equipo. Habla un **contrato** único
(`apps/device-contract/src/index.ts`): los equipos mandan **eventos** (un
escaneo, un peso, lecturas RFID…) y reciben **órdenes** (imprimir, tara,
desviar, prender luz…). El **gateway** es un programa pequeño que corre en una
computadora del almacén y traduce entre ese contrato y cada equipo.

```mermaid
flowchart LR
  subgraph Almacén
    IMP[Impresora Zebra<br/>TCP 9100]
    BAS[Báscula<br/>serie/USB]
    ESC[Escáner fijo<br/>TCP]
    RFID[Lector RFID<br/>TCP/HTTP]
    MQ[Equipo MQTT]
    GW[Gateway<br/>apps/gateway]
    COLA[(Cola en disco)]
  end
  WMS[Servidor WMS]
  IMP <--> GW
  BAS --> GW
  ESC --> GW
  RFID --> GW
  MQ <--> GW
  GW --- COLA
  GW -- "POST eventos" --> WMS
  WMS -- "GET órdenes (espera larga)" --> GW
  GW -- "ack ok / motivo" --> WMS
```

- Cada equipo tiene su propio **token** (el WMS lo muestra una sola vez al
  registrarlo y solo guarda su huella). El gateway usa el token de cada equipo,
  así cada evento y cada orden queda trazado a ese equipo.
- El gateway **no necesita puertos abiertos hacia afuera**: siempre es él quien
  llama al servidor (las órdenes llegan por "espera larga": pregunta y el
  servidor contesta en cuanto hay una orden, o a los 25 s si no hay).
- Si se cae la red, los eventos se guardan en disco y se mandan al volver, en
  orden y sin duplicados.

¿Gateway o SDK?

| Caso | Usa |
|---|---|
| Equipos comunes (impresora, escáner, báscula, RFID, MQTT, webhook) | El **gateway**, solo con configuración |
| Escáner que escribe como teclado en la pistola o la PC | Nada: la app web ya lo lee |
| Tu propio programa o un equipo con API propia | El **SDK** (Node) o HTTP directo (curl, Python…) |
| Robots, PLC de bandas y sorters, luces, voz | Adaptadores del gateway de esos equipos (mismo registro de adaptadores) |

## 2. Paso a paso

```mermaid
flowchart TD
  A(["Registrar el equipo en el WMS"]) --> B["Copiar el token: se ve una vez"]
  B --> C["Instalar el gateway en una PC<br/>que vea al equipo"]
  C --> D["gateway.yaml: bloque que da<br/>el asistente o el ejemplo"]
  D --> E["Tokens en variables de entorno"]
  E --> F["--check"]
  F --> G{"¿Todo OK?"}
  G -->|falta token o 401| H["Copiar de nuevo o rotar el token"]
  G -->|el equipo no contesta| I["IP, puerto, cable o permisos<br/>del puerto: tabla de la sección 6"]
  H --> F
  I --> F
  G -->|sí| J["Arrancar el servicio"]
  J --> K(["Orden de prueba desde el WMS"])
```

1. **Registra el equipo** en el WMS (Administración → Equipos o el asistente).
   Anota el **código** (por ejemplo `BASC-RECIBO-1`) y copia el **token**.
2. **Instala el gateway** en una computadora del almacén que vea al equipo en la
   red o tenga el cable USB/serie conectado ([sección 3](#3-instalar-el-gateway-como-servicio)).
3. **Escribe la configuración**: el asistente de la web (paso 4) ya te da el
   bloque de `gateway.yaml` de ese equipo, con su `codigo`, su `token_env` y su
   adaptador ([Conectar un equipo](conectar-un-equipo.md#5-paso-4-registrar-y-guardar-el-token)).
   Para varios equipos o casos avanzados, copia
   `apps/gateway/examples/gateway.ejemplo.yaml`, deja solo tus equipos y
   cambia IP, puertos y códigos ([sección 4](#4-archivo-de-configuración)).
4. **Pon los tokens** en variables de entorno (nunca en el archivo).
5. **Revisa**: `--check` dice equipo por equipo qué está bien y qué falla
   ([sección 6](#6-revisar-con---check)).
6. **Arranca el servicio** y manda una orden de prueba desde el WMS.

## 3. Instalar el gateway como servicio

```mermaid
flowchart LR
  A(["Node 22 y pnpm"]) --> B["pnpm install solo del gateway"]
  B --> C["--adaptadores y --check a mano"]
  C --> D{"¿Linux o Windows?"}
  D -->|Linux| E["Servicio systemd con usuario<br/>propio y tokens.env"]
  D -->|Windows| F["WinSW o tarea programada"]
  E --> G(["Arranca solo y se reinicia si cae"])
  F --> G
  B -.->|no hay binario de serialport| H["Los demás adaptadores funcionan;<br/>--check lo dice"]
```

Requisitos: Node 22 o más nuevo, pnpm 10 (viene con Node: `corepack enable`) y
una copia del repositorio. El gateway corre con `tsx` (no hace falta compilar).

```bash
# Instalar solo el gateway y lo que necesita
cd /opt/almacen-abierto
pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."

# Probar a mano
cd apps/gateway
node --import tsx src/cli.ts --adaptadores
node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml --check
```

> `--import tsx` se resuelve desde la carpeta actual: corre siempre desde
> `apps/gateway` (en los servicios, es el `WorkingDirectory`).

Los puertos serie usan el paquete `serialport`, que trae binarios ya
compilados para Linux, Windows y macOS (x64 y arm64). Si en tu equipo no hay
binario, el resto de adaptadores sigue funcionando y `--check` lo dice.

### Linux (systemd)

```bash
sudo useradd --system --home /var/lib/almacen-gateway --shell /usr/sbin/nologin almacen-gw
sudo usermod -aG dialout almacen-gw         # para leer /dev/ttyUSB* y /dev/ttyACM*
sudo mkdir -p /etc/almacen-gateway
sudo cp apps/gateway/examples/gateway.ejemplo.yaml /etc/almacen-gateway/gateway.yaml
sudo nano /etc/almacen-gateway/gateway.yaml  # cola.carpeta: /var/lib/almacen-gateway/cola

# Tokens: un archivo que solo lee root (systemd los pasa al servicio)
sudo tee /etc/almacen-gateway/tokens.env > /dev/null <<'EOF'
ALMACEN_TOKEN_IMP_ANDEN_1=pega-aqui-el-token
ALMACEN_TOKEN_BASC_RECIBO_1=pega-aqui-el-token
EOF
sudo chmod 600 /etc/almacen-gateway/tokens.env
```

`/etc/systemd/system/almacen-gateway.service`:

```ini
[Unit]
Description=Gateway de equipos de almacen-abierto
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=almacen-gw
Group=almacen-gw
SupplementaryGroups=dialout
WorkingDirectory=/opt/almacen-abierto/apps/gateway
EnvironmentFile=/etc/almacen-gateway/tokens.env
ExecStart=/usr/bin/node --import tsx src/cli.ts --config /etc/almacen-gateway/gateway.yaml
Restart=always
RestartSec=5
StateDirectory=almacen-gateway
# Endurecimiento: el servicio solo puede escribir en su carpeta de estado.
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/var/lib/almacen-gateway

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now almacen-gateway
journalctl -u almacen-gateway -f            # ver el registro en vivo
```

### Windows

1. Instala Node 22 (instalador oficial de nodejs.org) y en una terminal como
   administrador: `corepack enable`.
2. Copia el repositorio a `C:\almacen-abierto` y corre
   `pnpm install --frozen-lockfile --prod --filter "@almacen/gateway..."`.
3. Crea `C:\almacen-gateway\gateway.yaml` y pon en `cola.carpeta`
   `C:\almacen-gateway\cola`. Para los tokens usa `token_archivo` (un archivo
   por equipo en `C:\almacen-gateway\tokens\`, con permisos solo para la
   cuenta del servicio) o variables de entorno del sistema.
4. Prueba: `cd C:\almacen-abierto\apps\gateway` y
   `node --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml --check`.

**Como servicio con WinSW** (programa libre que envuelve cualquier ejecutable
como servicio de Windows): descarga `WinSW-x64.exe` de su página oficial en
GitHub, renómbralo `almacen-gateway.exe` en `C:\almacen-gateway\` y junto a él
crea `almacen-gateway.xml`:

```xml
<service>
  <id>almacen-gateway</id>
  <name>Gateway de equipos de almacen-abierto</name>
  <description>Conecta impresoras, escáneres y básculas con el WMS.</description>
  <executable>C:\Program Files\nodejs\node.exe</executable>
  <arguments>--import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml</arguments>
  <workingdirectory>C:\almacen-abierto\apps\gateway</workingdirectory>
  <onfailure action="restart" delay="5 sec"/>
  <log mode="roll-by-size"/>
</service>
```

Luego `almacen-gateway.exe install` y `almacen-gateway.exe start`. El registro
queda en `C:\almacen-gateway\almacen-gateway.out.log`.

**Sin instalar nada más** (Programador de tareas): crea
`C:\almacen-gateway\gateway.cmd`:

```bat
@echo off
cd /d C:\almacen-abierto\apps\gateway
"C:\Program Files\nodejs\node.exe" --import tsx src\cli.ts --config C:\almacen-gateway\gateway.yaml >> C:\almacen-gateway\gateway.log 2>&1
```

y regístralo para que arranque con Windows:
`schtasks /Create /TN "almacen-gateway" /SC ONSTART /RU SYSTEM /TR "C:\almacen-gateway\gateway.cmd"`.
(No se reinicia solo si se cae; WinSW sí.)

En Windows los puertos serie se llaman `COM3`, `COM4`… (Administrador de
dispositivos → Puertos COM y LPT).

## 4. Archivo de configuración

YAML o JSON. Ejemplo completo y comentado:
[`apps/gateway/examples/gateway.ejemplo.yaml`](../../../apps/gateway/examples/gateway.ejemplo.yaml).

| Clave | Para qué | Por defecto |
|---|---|---|
| `servidor.url` | Dirección del WMS. Debe ser `https://` salvo `localhost` o `permitir_http_sin_cifrar: true` | — |
| `servidor.espera_ordenes_s` | Espera larga al pedir órdenes (1 a 25 s) | 25 |
| `cola.carpeta` | Dónde se guardan eventos sin red y la bitácora de órdenes | `./cola-equipos` (relativa al archivo) |
| `registro.nivel` | `debug`, `info`, `warn`, `error` | `info` |
| `registro.archivo` | Además de la pantalla, escribir el registro en un archivo | — |
| `latido_s` | Cada cuánto cada equipo avisa "sigo vivo" | 60 |
| `tiempo_orden_ms` | Tiempo máximo para que un equipo ejecute una orden | 15000 |
| `equipos[]` | Un bloque por equipo (abajo) | — |

Por equipo:

| Clave | Para qué |
|---|---|
| `codigo` | El código con el que se registró en el WMS |
| `nombre` | Opcional, solo para el registro |
| `token_env` | Variable de entorno con el token (recomendado) |
| `token_archivo` | O un archivo que solo contiene el token |
| `adaptador` | Nombre del adaptador ([sección 5](#5-adaptadores)) |
| `opciones` | Las del adaptador |
| `activo` | `false` para apagarlo sin borrarlo |

Los errores se explican en español con la ruta exacta, por ejemplo:

```
La configuración tiene 2 problema(s):
  - equipos[1].opciones.host: Entrada inválida: se esperaba texto, recibido indefinido
  - equipos[2].codigo: "BASC-01" está repetido.
```

Si alguien escribe `token:` dentro del archivo, el gateway **no arranca** y
pide moverlo a una variable de entorno.

## 5. Adaptadores

`node --import tsx src/cli.ts --adaptadores` los lista. Todos aceptan la orden
`test` (prueba de conexión) y rechazan con motivo las órdenes que no les
corresponden (por ejemplo, `tare` a una impresora).

### zpl-tcp: impresora de etiquetas por red

Zebra y compatibles con ZPL, puerto 9100. Cada etiqueta abre una conexión,
manda el ZPL y la cierra. Para el estado usa `~HS` (papel, cabezal, cinta,
pausa).

| Opción | Por defecto | Nota |
|---|---|---|
| `host` | — | IP de la impresora (conviene fija) |
| `puerto` | 9100 | |
| `tiempo_ms` | 5000 | |
| `estado_antes_de_imprimir` | false | `true` revisa papel y cabezal antes de cada etiqueta (unos ms más) |

Órdenes: `print` con `language: zpl` (tal cual) o `text` (se arma una
etiqueta simple); `pdf` se rechaza (las etiquetas PDF salen del navegador).
`copies` manda la etiqueta varias veces. `test` contesta "sin etiquetas",
"cabezal abierto", etc. si hay un problema.

### scanner-serial: escáner por puerto serie o USB-COM

Para escáneres en modo RS-232 o USB-COM (CDC). Cada código terminado en el
sufijo se manda como evento `scan`.

| Opción | Por defecto | Nota |
|---|---|---|
| `ruta` | — | `/dev/ttyACM0`, `/dev/ttyUSB0`, `COM3`, o `tcp://IP:PUERTO` para convertidores serie-red |
| `baudios`, `bits_datos`, `paridad`, `bits_parada` | 9600, 8, none, 1 | Los del manual del escáner |
| `sufijo` | `auto` | `auto` (CR o LF), `CR`, `LF`, `CRLF`, `TAB`, `ETX`, `ninguno` (corta por silencio) o el texto exacto |
| `quitar_prefijo` | — | Texto que el escáner antepone y hay que quitar |
| `longitud_minima` | 1 | Lecturas más cortas se ignoran |
| `prefijo_aim` | false | Si el escáner manda `]E0`, `]C1`…: se usa para la simbología |

Si se desconecta el cable, se reintenta solo con espera creciente.

### scale-serial: báscula por puerto serie

Modo continuo (la báscula manda varias lecturas por segundo) o a pedido (el
gateway manda `pedir_peso`). El peso siempre llega al WMS en gramos.

| Opción | Por defecto | Nota |
|---|---|---|
| `ruta`, `baudios`… | | Igual que el escáner |
| `formato` | `auto` | `auto` entiende `ST,GS,+  1.250kg`, `2,5 lb`, `W: 12.0`… |
| `expresion` | — | Con `formato: regex`: grupos `(?<peso>…)`, opcionales `(?<unidad>…)` y `(?<estado>…)` |
| `unidad_por_defecto` | `kg` | Si la báscula no manda unidad (`g`, `kg`, `lb`, `oz`) |
| `marcas_estable` / `marcas_inestable` | `[ST]` / `[US, MO, M, ?]` | Palabras que marcan estabilidad |
| `lecturas_iguales_para_estable` | 3 | Si la báscula no marca: estable tras N lecturas iguales |
| `cambio_minimo_g` | 5 | Cambios menores no se mandan |
| `intervalo_minimo_ms` | 500 | Mínimo entre pesos inestables |
| `pedir_peso` / `pedir_cada_ms` | — / 500 | Para básculas a pedido (por ejemplo `W` o `P`) |
| `comando_tara` | `T` | Lo que se manda con la orden `tare` |
| `fin_de_comando` | `CRLF` | Terminación de los comandos |

Para no saturar al WMS solo se manda un evento cuando el peso cambia lo
suficiente o cuando pasa de inestable a estable. Un peso negativo (después de
tara) no se manda.

### scanner-tcp: escáner fijo o túnel por TCP

| Opción | Nota |
|---|---|
| `modo: cliente` + `host` + `puerto` | El gateway se conecta al escáner (lo más común en cámaras y túneles) |
| `modo: servidor` + `puerto` (+ `host`, `ips_permitidas`) | El escáner se conecta al gateway |
| `sufijo`, `quitar_prefijo`, `longitud_minima`, `prefijo_aim` | Igual que scanner-serial |

En modo servidor llena `ips_permitidas` con la IP del escáner.

### rfid-tcp: lector RFID por TCP o HTTP

| Opción | Por defecto | Nota |
|---|---|---|
| `modo` | — | `cliente` (el gateway se conecta), `servidor` (el lector se conecta) o `http` (el lector hace POST) |
| `formato` | `lineas` | `lineas`: `EPC`, `EPC,antena` o `EPC;antena;rssi`. `json`: `{ "epcs": [...], "antenna": 1 }`, lista de `{ "epc" | "idHex", "antenna" }` o `{ "data": { "idHex", "antenna" } }` |
| `agrupar_ms` | 300 | Junta lecturas y manda un evento por antena |
| `ignorar_repetidos_ms` | 2000 | Una etiqueta no se repite antes de este tiempo |
| `solo_hex` | true | Descarta lecturas que no son hexadecimales |
| `ruta`, `secreto_env` | `/rfid`, — | Solo modo `http`. Con secreto, el lector manda `Authorization: Bearer <secreto>` |

**LLRP** (el protocolo binario estándar de lectores, puerto 5084) queda para
después: casi todos los lectores fijos pueden mandar TCP o HTTP sin LLRP desde
su configuración. Si tu lector solo habla LLRP, usa el SDK con una librería
LLRP o un middleware del fabricante que reenvíe por HTTP.

### mqtt-generic: equipo que habla MQTT

| Opción | Nota |
|---|---|
| `url` | `mqtt://`, `mqtts://`, `ws://` o `wss://` |
| `usuario`, `contrasena_env`, `client_id`, `ca_archivo` | La contraseña va en una variable de entorno |
| `escuchar[]` | `tema` (acepta `+`, `#` y `{equipo}`), `tipo` (tipo de evento), `formato` (`json` o `texto`), `campos` (mapa campo → ruta en el JSON, por ejemplo `grams: lectura.peso_g`), `unidad` (para pesos en texto) |
| `ordenes.tema` | Dónde publicar cada orden (`{equipo}`, `{tipo}`); el mensaje es el JSON de la orden |
| `ordenes.qos` | 0, 1 o 2 (1 por defecto) |
| `ordenes.esperar_resultado` | `tema` y `tiempo_ms`: el equipo contesta `{ "id": "<id de la orden>", "ok": true }` o `{ "ok": false, "reason": "…" }`. Sin esto, la orden se da por hecha al publicarse |

En formato texto se entienden `scan` (el texto es el código), `weight` (un
número), `rfid_read` (EPC separados por espacio o coma) y `heartbeat`. Los
demás tipos piden JSON.

### http-webhook: equipo con API HTTP

| Opción | Nota |
|---|---|
| `escuchar.puerto`, `ruta` (`/evento`), `host` (`0.0.0.0`) | El equipo hace POST con un evento, una lista o `{ "events": [...] }`. id, hora y código se llenan solos |
| `escuchar.secreto_env` | Obligatorio si se escucha en la red; el equipo manda `Authorization: Bearer <secreto>` |
| `escuchar.ips_permitidas` | Opcional |
| `enviar.url` | Cada orden se manda por POST (JSON del contrato). 2xx = hecha; `{ "ok": false, "reason": "…" }` = rechazada |
| `enviar.secreto_env`, `tiempo_ms` | Opcional: va como `Authorization: Bearer` |

Si un lote trae un evento mal, se rechaza el lote completo con 400 y el motivo.

## 6. Revisar con --check

```mermaid
flowchart TD
  A(["--check"]) --> B{"¿Se puede escribir en la cola?"}
  B -->|no| X1["FALLA: permisos de la carpeta"]
  B -->|sí| C["Por cada equipo"]
  C --> D{"¿Existe la variable del token?"}
  D -->|no| X2["FALLA: pon el token"]
  D -->|sí| E{"¿El servidor acepta el token?"}
  E -->|401, 403 o 404| X3["FALLA: token, equipo<br/>archivado o URL"]
  E -->|sí| F{"¿El equipo contesta?"}
  F -->|no| X4["FALLA: red, puerto o<br/>motivo del equipo"]
  F -->|sí| G(["OK; no ejecuta órdenes ni imprime"])
```

```bash
node --import tsx src/cli.ts --config gateway.yaml --check
# o desde la raíz del repositorio:
pnpm --filter @almacen/gateway check -- --config /ruta/gateway.yaml
```

Prueba por cada equipo: que exista el token, que el servidor lo acepte (manda
solo un latido marcado como prueba) y que el equipo conteste (la impresora su
estado, la báscula un peso, el broker MQTT el usuario…). **No ejecuta órdenes
ni imprime.** Sale con código 0 si todo está bien y 1 si algo falla.

```
[OK]    cola: se puede escribir en /var/lib/almacen-gateway/cola
[OK]    IMP-ANDEN-1 token: variable ALMACEN_TOKEN_IMP_ANDEN_1
[OK]    IMP-ANDEN-1 servidor: contesta y acepta el token
[FALLA] IMP-ANDEN-1 equipo: la impresora 192.168.1.50:9100 contesta, pero: La impresora está sin etiquetas, cabezal abierto.
[FALLA] BASC-RECIBO-1 equipo: Sin permiso para abrir el puerto /dev/ttyUSB0. En Linux agrega el usuario del gateway al grupo "dialout"...
```

| Mensaje | Qué hacer |
|---|---|
| Falta la variable de entorno … | Pon el token en esa variable (o en `tokens.env` del servicio) |
| El servidor no reconoce el token (401) | Copia de nuevo el token; si se perdió, genera otro en el WMS |
| El servidor rechazó al equipo (403) | El equipo está desactivado o el código no es el del token |
| El servidor no tiene esa ruta (404) | Revisa `servidor.url` y que el WMS tenga el módulo de equipos |
| …certificado… (NODE_EXTRA_CA_CERTS) | Servidor con certificado propio: `NODE_EXTRA_CA_CERTS=/ruta/ca.pem` |
| …rechazó la conexión | Equipo apagado, otra IP u otro puerto |
| …no contestó a tiempo | Otra red, firewall o cable |
| No existe el puerto … | Cable USB, nombre del puerto (`ls /dev/tty*`, Administrador de dispositivos) |
| Sin permiso para abrir … | Linux: grupo `dialout` y reiniciar sesión/servicio |
| …ocupado por otro programa | Cierra el otro programa (otro gateway, software del fabricante) |
| La báscula manda datos, pero no se entiende el peso | Revisa `baudios`, `formato` o `expresion` |
| …rechazó el usuario o la contraseña | Usuario y contraseña del broker MQTT |

## 7. Registro, cola sin red y órdenes

```mermaid
flowchart TD
  A(["Evento del equipo"]) --> B[("Cola en disco<br/>EQUIPO.jsonl")]
  B --> C{"¿Hay red con el WMS?"}
  C -->|no| D["Reintento 1 s, 2 s, 4 s…<br/>hasta 60 s"]
  D --> C
  C -->|sí| E["Manda en orden, lotes de 500"]
  E --> F{"Respuesta por evento"}
  F -->|ok o duplicate| G(["Se quita de la cola"])
  F -->|400: datos malos| H(["Apartado en rechazados.jsonl"])
  O(["Orden del WMS"]) --> P{"¿Ya está en ordenes.json?"}
  P -->|ya hecha| Q(["Solo se vuelve a confirmar"])
  P -->|quedó a medias por reinicio| R(["Se rechaza: revisa el equipo<br/>antes de repetirla"])
  P -->|nueva| S["Se ejecuta"]
  S --> T(["ack ok o motivo"])
```

**Registro.** Una línea por suceso, con hora local, nivel y equipo:

```
2026-12-23 10:15:02 INFO  [BASC-RECIBO-1] Conectado con el puerto /dev/ttyUSB0.
2026-12-23 10:15:40 AVISO [IMP-ANDEN-1] No se pudo hablar con el servidor: el servidor rechazó la conexión. Los eventos se guardan en disco y se mandarán al volver la conexión.
2026-12-23 10:17:03 INFO  [IMP-ANDEN-1] Conexión con el servidor recuperada. Enviando 12 evento(s) guardados.
2026-12-23 10:17:04 INFO  [IMP-ANDEN-1] Orden print hecha (31 ms).
```

Un error repetido se escribe una vez, no cada segundo. Nunca se escriben
tokens ni contraseñas. Con `registro.nivel: debug` se ve cada lectura.

**Cola sin red.** Cada evento se escribe en `cola.carpeta/<EQUIPO>.jsonl`
antes de mandarse. Sin red, se reintenta con espera creciente (1 s, 2 s, 4 s…
hasta 60 s) y, en cuanto vuelve, se manda todo en orden, en lotes de hasta 500.
No hay duplicados: cada evento tiene un id único y el servidor ignora ids
repetidos. Si el gateway se reinicia, lo pendiente se manda al arrancar. Los
latidos no se guardan (solo importa el más reciente).

Si el servidor rechaza un evento por sus datos (400), se aparta a
`<EQUIPO>.rechazados.jsonl` con el motivo para que no detenga a los demás.

**Órdenes.** Se ejecutan una por una y siempre se confirman: `ok` o el motivo
(por ejemplo "La impresora está sin etiquetas."). La bitácora
`<EQUIPO>.ordenes.json` evita dos problemas:

- Si la confirmación no llegó al servidor, se reintenta antes de pedir más
  órdenes; si el servidor la vuelve a mandar, **no se ejecuta otra vez**, solo
  se vuelve a confirmar.
- Si el gateway se apagó a mitad de una orden, al volver **no la repite a
  ciegas** (no imprime ni desvía dos veces): la rechaza con "el gateway se
  reinició mientras ejecutaba esta orden; revisa el equipo antes de repetirla".

## 8. Probar sin hardware: simuladores

```mermaid
flowchart LR
  A(["pnpm simular"]) --> B["Impresora, báscula, escáneres,<br/>RFID, MQTT y webhook simulados"]
  B --> C{"¿Contra qué servidor?"}
  C -->|sin opción| D["Servidor falso en memoria"]
  C -->|--servidor| E["WMS local con los siete<br/>equipos registrados"]
  D --> F(["Resumen al terminar"])
  E --> F
```

```bash
pnpm --filter @almacen/gateway simular                  # con servidor falso en memoria
pnpm --filter @almacen/gateway simular -- --segundos 30 # termina solo
pnpm --filter @almacen/gateway simular -- --servidor http://127.0.0.1:3000   # contra el WMS local
```

Levanta una impresora (contesta `~HS` y guarda cada etiqueta en
`etiquetas-simuladas/`), una báscula, dos escáneres, un lector RFID, un broker
MQTT en memoria y un equipo webhook, más el gateway con siete equipos
(`SIM-IMP-01`, `SIM-BASC-01`, `SIM-ESC-01`, `SIM-ESC-02`, `SIM-RFID-01`,
`SIM-MQTT-01`, `SIM-WEB-01`). Cada 2 segundos pasa algo (escaneos, pesos,
etiquetas RFID, mensajes MQTT) y el servidor falso manda órdenes de impresión,
tara y desvío. Al final muestra un resumen. Contra el WMS real, registra esos
siete equipos y pon sus tokens en `ALMACEN_TOKEN_SIM_IMP_01`, etc.

Los simuladores están en `apps/gateway/src/simulators/` y se usan también en
las pruebas. La báscula simulada se expone por TCP; para verla como un puerto
serie de verdad en Linux:

```bash
socat -d -d pty,raw,echo=0,link=/tmp/bascula tcp:127.0.0.1:<puerto de la báscula>
# y en la configuración: ruta: /tmp/bascula
```

El servidor falso (`@almacen/device-sdk/testing`) implementa las rutas del
contrato en memoria; sirve para probar tu propio equipo sin levantar el WMS.

## 9. SDK: conectar tu propio equipo

```mermaid
flowchart LR
  A(["connectDevice con URL y token"]) --> B["send: valida contra el contrato"]
  B --> C{"Respuesta"}
  C -->|ok| D(["Hecho"])
  C -->|sin red o 5xx| E["Reintenta"]
  E --> B
  C -->|rejected o error| F(["DeviceApiError,<br/>retryable: false"])
  A --> G["onCommand: espera larga"]
  G --> H(["Confirma cada orden<br/>con ok o motivo"])
```

`apps/device-sdk` (`@almacen/device-sdk`) es un cliente TypeScript pequeño:

```ts
import { connectDevice } from '@almacen/device-sdk';

const equipo = connectDevice({
  serverUrl: 'https://wms.mi-almacen.mx',
  deviceCode: 'BASC-01',
  token: process.env.ALMACEN_TOKEN!,   // nunca en el código
});

await equipo.send({ type: 'weight', grams: 1250, stable: true }); // id, código y hora se llenan solos

equipo.onCommand(async (orden) => {
  if (orden.type === 'tare') { /* habla con tu equipo */ return { ok: true }; }
  return { ok: false, reason: `no sé hacer ${orden.type}` };
});
```

- `send` valida el evento contra el contrato antes de mandarlo y reintenta si
  no hay red (en memoria; para cola en disco usa el gateway).
- `onCommand` escucha con espera larga y confirma cada orden con lo que
  devuelva tu función (si lanza un error, se rechaza con ese mensaje).
- `DeviceClient` es la versión de bajo nivel (`postEvents`, `pollCommands`,
  `ack`) con errores en español (`DeviceApiError`, con `status` y `retryable`).

Ejemplos que corren:
[`examples/enviar-lecturas.ts`](../../../apps/device-sdk/examples/enviar-lecturas.ts) y
[`examples/escuchar-ordenes.ts`](../../../apps/device-sdk/examples/escuchar-ordenes.ts):

```bash
ALMACEN_URL=https://wms.mi-almacen.mx ALMACEN_TOKEN=xxxx \
  pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
```

## 10. Formato en el cable

```mermaid
sequenceDiagram
  participant E as Tu equipo
  participant W as WMS
  E->>W: POST /api/devices/events con Bearer token
  W-->>E: 200 con results por evento, ok, duplicate, rejected o error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: commands, o lista vacía tras 25 s
  E->>W: POST /api/devices/commands/ID/ack
  Note over E,W: 401 o 429 llegan como error con code y message
```

Para quien no usa Node. Todo es HTTPS con JSON y el token del equipo:

| Qué | Llamada |
|---|---|
| Autenticación | Encabezado `Authorization: Bearer <token del equipo>` |
| Mandar eventos | `POST /api/devices/events` con `{ "events": [ … hasta 500 … ] }` → `{ "results": [ { "id", "status", "result"?, "error"? } ] }`, uno por evento y en el mismo orden |
| Pedir órdenes | `GET /api/devices/commands?wait=25` → `{ "commands": [ … ] }` (espera hasta 25 s si no hay) |
| Confirmar | `POST /api/devices/commands/<id>/ack` con `{ "ok": true }` o `{ "ok": false, "reason": "…" }` |

Cada evento lleva `id` (uuid nuevo; repetirlo no duplica), `deviceCode`, `at`
(ISO 8601 con zona) y `type` con sus campos. Los tipos y campos exactos están
en `apps/device-contract/src/index.ts`.

Un evento que el servidor no acepta **no** hace fallar la llamada (sigue siendo
200): sale con `status: "rejected"` (no cumple el contrato, o el token no
maneja ese `deviceCode`: `error.code = "unknown_device"`) o `status: "error"`
(el negocio no lo aceptó, por ejemplo un escáner sin operador asignado), con
`error.code` y `error.message`. Reintentarlo no sirve: el gateway lo aparta en
`<carpeta de la cola>/<código>.rechazados.jsonl` y lo anota en el registro; el
SDK lanza `DeviceApiError` con `retryable: false`. `duplicate` quiere decir
que ese `id` ya había llegado. Los errores de toda la llamada (401, 429…)
llegan como `{ "error": { "code", "message" } }`. Lo que hace el servidor con
cada evento está en el [manual técnico, 11.1](../tecnico/estandar.md#111-equipos-externos-escáneres-impresoras-básculas-rfid-bandas-voz-luces-y-robots).

**curl:**

```bash
curl -sS -X POST "$ALMACEN_URL/api/devices/events" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" \
  -d '{"events":[{"id":"'"$(uuidgen)"'","deviceCode":"BASC-01","at":"'"$(date -u +%FT%TZ)"'","type":"weight","grams":1250,"stable":true}]}'

curl -sS "$ALMACEN_URL/api/devices/commands?wait=25" -H "Authorization: Bearer $ALMACEN_TOKEN"

curl -sS -X POST "$ALMACEN_URL/api/devices/commands/<id>/ack" \
  -H "Authorization: Bearer $ALMACEN_TOKEN" -H "Content-Type: application/json" -d '{"ok":true}'
```

**Python** (solo biblioteca estándar):

```python
import datetime, json, os, time, urllib.request, uuid

URL = os.environ["ALMACEN_URL"]
TOKEN = os.environ["ALMACEN_TOKEN"]   # nunca en el código
EQUIPO = "LUZ-01"

def llamar(metodo, ruta, cuerpo=None, espera=15):
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(URL + ruta, data=datos, method=metodo, headers={
        "Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=espera) as r:
        texto = r.read().decode()
        return json.loads(texto) if texto else {}

def evento(tipo, **campos):
    return {"id": str(uuid.uuid4()), "deviceCode": EQUIPO, "type": tipo,
            "at": datetime.datetime.now(datetime.timezone.utc).isoformat(), **campos}

llamar("POST", "/api/devices/events", {"events": [evento("heartbeat", info={"lenguaje": "python"})]})

while True:
    try:
        r = llamar("GET", "/api/devices/commands?wait=25", espera=40)
    except Exception as e:          # sin red: esperar y reintentar
        print("Sin conexión:", e); time.sleep(5); continue
    for orden in r.get("commands", []):
        if orden["type"] == "light_on":
            print("Prender", orden["slot"], "con", orden["qty"])
            resultado = {"ok": True}
        else:
            resultado = {"ok": False, "reason": f"no sé hacer {orden['type']}"}
        llamar("POST", f"/api/devices/commands/{orden['id']}/ack", resultado)
```

## 11. Agregar un adaptador

```mermaid
flowchart LR
  A(["adapters/mi-equipo.ts con<br/>defineAdapter"]) --> B["start, send, stop y check;<br/>eventos con buildEvent"]
  B --> C["Agregarlo a ADAPTERS<br/>en adapters/index.ts"]
  C --> D["Simulador en src/simulators<br/>y prueba en apps/gateway/test"]
  D --> E(["Sección en este manual"])
```

1. Crea `apps/gateway/src/adapters/mi-equipo.ts` con
   `export default defineAdapter({ name, kinds, description, options, create, check })`.
   `zpl-tcp.ts` es un buen ejemplo corto. `options` es un esquema zod (las
   claves en español, como el resto de la configuración); `create(ctx)`
   devuelve un objeto con `start(config, emit)`, `send(orden)` y `stop()`
   (la interfaz `DeviceAdapter` del contrato); `check` es opcional y lo usa
   `--check`.
2. Agrégalo a la lista `ADAPTERS` en `apps/gateway/src/adapters/index.ts`
   (un `import` y una línea).
3. Para eventos usa `buildEvent(ctx.deviceCode, { type: 'scan', data })` del
   SDK: llena id y hora y valida contra el contrato. El gateway pone siempre
   el código del equipo, así un adaptador no puede hablar por otro.
4. Si el equipo usa serie o TCP, reutiliza `shared/link.ts` (reconexión),
   `shared/lines.ts` (sufijos) y `shared/tcp-server.ts`.
5. Agrega un simulador en `src/simulators/` y su prueba en
   `apps/gateway/test/`, y una sección en este manual.

## 12. Seguridad

- **Tokens**: uno por equipo, solo por variable de entorno o archivo aparte.
  El gateway no arranca si encuentra un token escrito en la configuración y
  nunca lo escribe en el registro. En Linux, `tokens.env` con permisos 600.
- **Cifrado**: `servidor.url` debe ser `https://`; `http://` solo a la misma
  computadora o con `permitir_http_sin_cifrar: true` (red cerrada, bajo tu
  responsabilidad).
- **Sin puertos abiertos hacia afuera**: el gateway siempre llama al servidor.
  Los adaptadores que escuchan (scanner-tcp y rfid-tcp en modo servidor,
  http-webhook) aceptan `ips_permitidas`; el webhook exige secreto si escucha
  en la red, y los secretos se comparan en tiempo constante.
- **Un equipo no habla por otro**: el código de equipo de cada evento lo pone
  el gateway, no el equipo ni el mensaje MQTT/HTTP.
- **Trazabilidad**: cada evento lleva id, equipo y hora; cada orden termina en
  un ack con resultado. El registro del servidor (quién, qué, cuándo,
  resultado) lo lleva el WMS.
- **Servicio con permisos mínimos**: usuario propio, sin shell, solo escribe
  en su carpeta (ver la unidad de systemd).
- **Lo que viene de los equipos se recorta** en el registro (no puede "fingir"
  líneas ni llenarlo).

## 13. Qué está probado y qué está simulado

| Qué | Cómo se probó | Falta |
|---|---|---|
| Gateway completo: eventos, órdenes, ack, cola sin red, reinicios | `apps/gateway/test/gateway.test.ts` contra el servidor falso de `@almacen/device-sdk/testing` (contesta igual que el real: `results` por evento, errores `{ error: { code, message } }`) | — |
| SDK y gateway contra el **servidor real** | `apps/server/test/equipos-cable.test.ts`: el WMS escuchando en un puerto con base de pruebas; el SDK manda eventos y confirma órdenes; el gateway con impresora y báscula simuladas manda latido y peso, y contesta la prueba (también "sin etiquetas") | Equipo real |
| Configuración que muestra el asistente | `apps/gateway/test/asistente.test.ts` pasa cada bloque de `gateway.yaml` del asistente por la validación real del gateway | — |
| Impresora ZPL y estado ~HS | Impresora simulada (`simulators/printer.ts`) | Una Zebra real (203/300 dpi) y una compatible |
| Báscula serie | Báscula simulada por TCP (`tcp://`), formato `ST,GS` | Báscula real por USB-COM y RS-232, otros formatos de marca |
| Escáneres serie y TCP | Simuladores por TCP | Escáner real en USB-COM y túnel real |
| RFID | Lector simulado (TCP) y POST HTTP | Lector real; LLRP no está |
| MQTT | Broker mínimo en memoria (`simulators/mqtt-broker.ts`) con la librería `mqtt` real | Broker real (Mosquitto/EMQX) con TLS |
| Puerto serie real (`serialport`) | Solo se probó que carga y que explica un puerto inexistente | Equipos reales en Linux y Windows |
| Servicio en Linux (systemd) y Windows (WinSW / tareas) | Documentado, no ejecutado en esta ola | Instalarlo en una PC de almacén |
