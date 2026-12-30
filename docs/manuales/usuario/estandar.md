# Manual de usuario · almacen-abierto (producto estándar)

**Español** · [English](../../en/manuales/usuario/estandar.md) · [简体中文](../../zh-CN/manuales/usuario/estandar.md) · [日本語](../../ja/manuales/usuario/estandar.md) · [Português](../../pt-BR/manuales/usuario/estandar.md) · [Deutsch](../../de/manuales/usuario/estandar.md)

## En una pantalla

- **Qué es:** guía diaria para operar sin programar: la pantalla de piso (RF), las tareas de piso y de supervisión, caseta y patio, calidad, auditoría y qué hacer en cada excepción.
- **Ve directo a:** [6. La pantalla de piso (RF)](#6-cómo-funciona-la-pantalla-de-piso-rf) · [7. Operación de piso](#7-operación-de-piso-tareas-del-día) · [8. Supervisión](#8-supervisión-tareas-del-día) · [12. Excepciones de piso](#12-qué-hacer-en-cada-excepción-de-piso) · [13. Corregir un error](#13-corregir-un-error-sin-que-termine-como-faltante) · [16. Preguntas frecuentes](#16-preguntas-frecuentes)

Guía para trabajar en el almacén todos los días, explicada para quien **no
programa**. Cada tarea viene paso a paso, con los nombres de botones y los
mensajes tal como salen en pantalla, y con capturas en computadora y celular.

> [!NOTE]
> Las capturas de este manual son de la demo general: el almacén **ALI ·
> Alimentos con caducidad** con el tema **Grafito**. Los productos (arroz,
> atún, yogur, queso) y los nombres de usuario son de ejemplo. En tu almacén
> cambian el nombre, los colores, los productos y algunas reglas, pero los
> botones y los pasos son los mismos. Para ver cómo se ve y se adapta en otros
> giros, abre los manuales por tipo de almacén:
> [farmacia](farmacia.md) · [frigorífico](frio.md) · [moda y e-commerce](moda.md) · [refacciones](refacciones.md).

---

## Índice

1. [Cómo leer este manual](#1-cómo-leer-este-manual)
2. [Antes de empezar](#2-antes-de-empezar)
3. [El sistema en una imagen](#3-el-sistema-en-una-imagen)
4. [Mapa de pantallas](#4-mapa-de-pantallas)
5. [Roles: quién puede hacer qué](#5-roles-quién-puede-hacer-qué)
6. [Cómo funciona la pantalla de piso (RF)](#6-cómo-funciona-la-pantalla-de-piso-rf)
7. [Operación de piso: tareas del día](#7-operación-de-piso-tareas-del-día)
8. [Supervisión: tareas del día](#8-supervisión-tareas-del-día)
9. [Caseta y patio](#9-caseta-y-patio)
10. [Calidad e inspección](#10-calidad-e-inspección)
11. [Auditoría](#11-auditoría)
12. [Qué hacer en cada excepción de piso](#12-qué-hacer-en-cada-excepción-de-piso)
13. [Corregir un error sin que termine como faltante](#13-corregir-un-error-sin-que-termine-como-faltante)
14. [Versiones visuales y reglas de tu almacén](#14-versiones-visuales-y-reglas-de-tu-almacén)
15. [Cómo pedirle a una IA que adapte este manual o el sistema](#15-cómo-pedirle-a-una-ia-que-adapte-este-manual-o-el-sistema)
16. [Preguntas frecuentes](#16-preguntas-frecuentes)
17. [Glosario](#17-glosario)

---

## 1. Cómo leer este manual

| Si eres… | Lee primero | Después |
|---|---|---|
| Operador de piso (recibo, acomodo, surtido, conteo, carga) | [2](#2-antes-de-empezar), [6](#6-cómo-funciona-la-pantalla-de-piso-rf) y [7](#7-operación-de-piso-tareas-del-día) | [12. Excepciones](#12-qué-hacer-en-cada-excepción-de-piso) |
| Supervisor de turno | [5. Roles](#5-roles-quién-puede-hacer-qué) y [8](#8-supervisión-tareas-del-día) | [12](#12-qué-hacer-en-cada-excepción-de-piso) y [13](#13-corregir-un-error-sin-que-termine-como-faltante) |
| Caseta o patiero | [2](#2-antes-de-empezar) y [9](#9-caseta-y-patio) | [12. Excepciones](#12-qué-hacer-en-cada-excepción-de-piso) |
| Calidad o responsable sanitario | [10](#10-calidad-e-inspección) | [farmacia.md](farmacia.md) y [frio.md](frio.md) |
| Auditor o contralor | [11](#11-auditoría) | [13. Correcciones](#13-corregir-un-error-sin-que-termine-como-faltante) |

Los avisos destacados significan:

> [!TIP]
> Un atajo o una buena práctica.

> [!IMPORTANT]
> Algo que conviene no pasar por alto.

> [!WARNING]
> Algo que puede causar un problema de inventario, de dinero o de seguridad si se hace mal.

Las capturas están en tres tamaños: computadora (1366 × 860), tableta (iPad
Mini) y celular (Pixel 7). Cuando una tarea se hace en la pistola o en el
celular, verás las dos lado a lado. Se ven al abrir el manual en GitHub; para
verlas sin conexión, `pnpm capturas:bajar` ([dónde están](../../README.md#dónde-están-las-capturas)).

Cada proceso empieza con su **diagrama de flujo**: las cajas son los pasos,
los rombos las preguntas, y las flechas con texto o punteadas las
excepciones (faltante, ubicación ocupada, sin red, aprobación pendiente…).
Los óvalos son el principio o el final.

---

## 2. Antes de empezar

### 2.1 Entrar

```mermaid
flowchart TD
  A(["Abrir la dirección del sistema"]) --> B["Usuario y contraseña → Entrar"]
  B --> C{"¿Datos correctos?"}
  C -->|no| C1["Aviso; tras varios intentos el<br/>usuario se bloquea un rato"]
  C1 --> B
  B -.->|sin señal| X["No se pudo conectar:<br/>revisa el wifi"]
  C -->|sí| D{"¿Tu cuenta tiene<br/>segundo factor?"}
  D -->|sí| E["Código de 6 dígitos → Entrar"]
  D -->|no| F{"¿Contraseña temporal?"}
  E --> F
  F -->|sí| G["Cambiarla: 2.2"]
  F -->|no| H{"¿Tu rol exige segundo<br/>factor y no lo tienes?"}
  G --> H
  H -->|sí| I["Activarlo: 2.3"]
  H -->|no| J["Revisar el almacén de arriba: 2.4"]
  I --> J
  J --> K(["Menú"])
```

1. Abre la dirección que te dio tu administrador en el navegador (Chrome,
   Edge, Safari o el de tu pistola Android).
2. Escribe tu **Usuario** y tu **Contraseña**.
3. Toca **Entrar**.
4. Si tu cuenta tiene segundo factor, aparece el campo **Código de 6 dígitos**:
   escribe el que muestra tu app de autenticación y toca **Entrar** otra vez.

| Computadora | Celular |
|---|---|
| ![Pantalla de inicio de sesión en computadora](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true) | ![Pantalla de inicio de sesión en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/login.png?raw=true) |

A la izquierda (en computadora) verás la presentación del sistema; a la
derecha, el recuadro **Inicia sesión**.

> [!NOTE]
> Si ves **Instalación nueva** en lugar de **Inicia sesión**, el sistema aún no
> tiene organización. Eso lo hace quien instala, una sola vez; ver el manual
> de administración.

Si sale **No se pudo conectar con el servidor.**, revisa la señal o el wifi.
Si la contraseña es incorrecta, no lo intentes muchas veces seguidas: después
de varios intentos sale *Usuario bloqueado temporalmente por intentos
fallidos. Intenta más tarde.* Espera unos minutos o pide ayuda a tu supervisor.

### 2.2 Cambiar la contraseña

```mermaid
flowchart LR
  A(["Aviso: contraseña temporal"]) --> B["Contraseña actual y nueva<br/>de 10 caracteres o más"]
  B --> C{"¿La acepta?"}
  C -->|no| B
  C -->|sí| D(["Contraseña cambiada; se<br/>cierran tus otras sesiones"])
```

La primera vez que entras, tu contraseña es **temporal** y el sistema no te
deja seguir hasta cambiarla. Verás el aviso *Tu contraseña es temporal:
cámbiala para continuar.*

1. En **Contraseña actual** escribe la temporal.
2. En **Nueva contraseña (mínimo 10 caracteres)** escribe la tuya.
3. Toca **Guardar**.
4. Sale *Contraseña cambiada. Se cerraron tus otras sesiones.* y entras.

Para cambiarla después: menú **Tú → Mi perfil**, recuadro **Cambiar contraseña**.

![Mi perfil: idioma, alto contraste, segundo factor y contraseña](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/perfil.png?raw=true)

### 2.3 Segundo factor (MFA)

```mermaid
flowchart LR
  A(["Mi perfil → Segundo factor → Activar"]) --> B["Escanear el QR o<br/>escribir la clave"]
  B --> C["Código de 6 dígitos → Confirmar"]
  C --> D{"¿Código correcto?"}
  D -->|no o ya cambió| C
  D -->|sí| E(["Segundo factor activado"])
  P["Perdiste o cambiaste<br/>de celular sin pasarlo"] -.-> Q(["Solo Administración<br/>lo restablece"])
```

El segundo factor es un código que cambia cada 30 segundos en tu celular. Si
tu rol lo exige (por defecto, Administración), verás *Tu rol requiere segundo
factor. Actívalo para continuar.* Aunque no lo exija, conviene activarlo, y es
obligatorio para **aprobar** acciones grandes (borrar, archivar, ajustes fuertes).

1. Instala una app de autenticación: Google Authenticator, Microsoft
   Authenticator, Aegis o 1Password.
2. Ve a **Mi perfil → Segundo factor (MFA)** y toca **Activar**.
3. Escanea el código QR con la app. Si no puedes, escribe la clave que aparece
   abajo del QR.
4. Escribe el **Código de 6 dígitos** que muestra la app y toca **Confirmar**.
5. Sale *Segundo factor activado.*

> [!WARNING]
> Si cambias de celular, activa el segundo factor en el nuevo **antes** de
> borrar la app del viejo. Si lo pierdes, solo Administración puede
> restablecerlo.

### 2.4 Elegir el almacén

```mermaid
flowchart LR
  A(["Entraste"]) --> B{"¿Cuántos almacenes<br/>tienes a tu alcance?"}
  B -->|ninguno| C(["Aún no hay almacenes a tu alcance:<br/>pide acceso al supervisor"])
  B -->|uno| D["Ya viene puesto"]
  B -->|varios| E["Elegirlo en la lista de arriba"]
  D --> F{"¿Es en el que estás parado?"}
  E --> F
  F -->|no| E
  F -->|sí| G(["Escanear"])
```

Arriba a la derecha hay una lista con los almacenes a los que tienes acceso,
por ejemplo **ALI · Alimentos con caducidad**. Todo lo que ves y capturas es
del almacén elegido. Si solo tienes uno, ya viene puesto.

> [!IMPORTANT]
> Antes de escanear, revisa que el almacén de arriba sea en el que estás
> parado. Si no tienes ninguno, sale *Aún no hay almacenes a tu alcance*:
> pide a tu supervisor que te dé acceso.

Junto al almacén está la **señal**: punto verde **En línea** o punto rojo
**Sin conexión**. Si hay capturas guardadas sin enviar, aparece una nube con
el número de pendientes (ver [Sin red](#122-sin-red-y-conflicto-al-sincronizar)).

### 2.5 Celular, tableta y pistola

El sistema es una página web que funciona igual en las tres. No hay que
instalar nada, pero puedes agregarla a la pantalla de inicio:

- **Android (pistola o celular)**: menú del navegador (⋮) → **Instalar app** o
  **Agregar a pantalla de inicio**.
- **iPhone o iPad**: botón compartir → **Agregar a inicio**.

Cómo capturar un código:

| Con… | Haz esto |
|---|---|
| Pistola RF (Zebra, Honeywell, Urovo…) | Apunta y dispara. La pistola escribe el código y da Enter sola. |
| Celular sin lector | Toca el botón de la **cámara** junto al campo y apunta al código. |
| Teclado | Escribe el código y presiona **Enter** o toca **Siguiente**. |
| Pistola con pantalla de terminal (solo texto, sin navegador) | Entras con tu mismo usuario y contraseña y trabajas igual: escaneas y la pistola da Enter sola. Las teclas cambian (F1 ayuda, F3 atrás, F4 salir): ver [6.4](#64-pistolas-con-pantalla-de-terminal-modo-texto). |
| Escáner USB o de anillo, báscula USB | En **Piso** abre **Conectar escáner o báscula a esta pantalla** y elige el equipo (Chrome o Edge). Arriba aparece *Escáner USB: conectado* o el peso de la báscula. Lo que lee entra al mismo campo, como la pistola. Paso a paso: [Conectar un equipo](../equipos/conectar-un-equipo.md#7-escáner-o-báscula-directo-a-la-pistola-o-computadora). |

En celular el menú está escondido: toca las tres rayas (**Abrir menú**)
arriba a la izquierda.

![Menú abierto en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true)

El idioma se cambia al entrar, al final del menú o en **Mi perfil → Idioma**:
cada idioma aparece con su nombre en su propio idioma. Se guarda en tu cuenta y
te sigue a cualquier equipo: otro navegador, otro celular o una pistola
compartida. Si administración fijó tu idioma, el selector aparece desactivado
con un aviso; pídele a administración que lo cambie. Lo que escribió la gente
(productos, notas) no se traduce.

Para tu comodidad, en **Mi perfil → Accesibilidad** puedes activar **Alto contraste** claro u
oscuro (útil con sol directo en el patio o en cámaras de frío con vaho), letra
más grande, apagar o ajustar el pitido y la vibración, que la pistola **lea en
voz alta** cada instrucción y, si tu navegador puede escuchar, **confirmar
hablando** (dígito de control de la ubicación o "listo"). Todo eso y los atajos
de teclado están en el [manual de accesibilidad](../accesibilidad.md).

---

## 3. El sistema en una imagen

Todo lo que entra y sale del almacén sigue el mismo camino. Cada flecha es un
movimiento que queda registrado y que nadie puede borrar.

```mermaid
flowchart LR
  subgraph Patio
    C[Caseta: entrada del camión] --> P[Cajón o puerta]
  end
  P --> R[Recibir en andén]
  R -->|todo bien| A[Acomodar]
  R -->|mal estado, fuera de temperatura,<br/>caducado, no pedido| RZ[Rechazar en andén]
  R -->|retenido| Q[Cuarentena e inspección]
  Q -->|aprobado| A
  Q -->|rechazado| DP[Dañado o devolución a proveedor]
  A --> U[(Ubicaciones<br/>reserva y surtido)]
  U -->|reabasto| U
  U --> S[Surtir]
  S --> E[Empacar en caja o tarima]
  E --> CG[Cargar camión]
  CG --> EB[Embarcar]
  EB --> SA[Caseta: salida con sello]
  U -.-> CT[Conteos cíclicos<br/>e inventario físico]
  CT -.->|diferencia aprobada| U
  DV[Devolución del cliente RMA] --> I2[Inspeccionar devolución]
  I2 -->|buen estado| U
  I2 -->|reacondicionar, proveedor,<br/>cuarentena o destruir| X[Otro destino]
```

Lo que conviene saber de este camino:

- **Nada se borra.** Si alguien se equivoca, se corrige con un movimiento que
  revierte el anterior (ver [sección 13](#13-corregir-un-error-sin-que-termine-como-faltante)).
- **El sistema valida en el servidor**, no en la pistola. Aunque una pantalla
  te deje escribir algo, si rompe una regla (ubicación de otra temperatura,
  capacidad, lote caducado), sale un mensaje rojo y no se mueve nada.
- **Lo grande necesita a otra persona.** Ajustes fuertes, anular una
  recepción o destruir mercancía quedan *pendientes de aprobación* hasta que
  otra persona los revise. Nadie aprueba lo suyo.

---

## 4. Mapa de pantallas

El menú está agrupado por tipo de trabajo. Solo ves lo que tu rol puede usar.

| Grupo | Pantalla | Para qué |
|---|---|---|
| Piso | **Piso (RF)** | Todas las tareas con escáner: recibir, acomodar, surtir, contar, mover, tarimas, carga, patio, devoluciones. |
| Piso | **Tareas** | Trabajo pendiente y quién lo tiene. |
| Piso | **Empaque** | Empacar pedidos surtidos escaneando cada pieza. |
| Operación | **Recepción** | Tablero de andenes: recepciones abiertas, discrepancias, inspecciones y acomodos por liberar. |
| Operación | **Inventario** | Saldos por ubicación, artículo, lote y estado; buscador "¿Qué es este código?". |
| Operación | **Contenedores** | Tarimas, cajas y totes (LPN): árbol, historia y calculadora de tarima. |
| Operación | **Conteos y control** | Conteos, diferencias por aprobar, exactitud, retenciones, traspasos y reabasto. |
| Operación | **Pedidos** | Pedidos de salida: asignar, planear ola rápida, embarcar. |
| Operación | **Olas** | Planear, revisar y liberar olas de surtido; plantillas. |
| Operación | **Andenes** | Citas de carga y descarga. |
| Operación | **Cargas** | Armar camiones por paradas, cerrar con sello y embarcar. |
| Operación | **Patio** | Remolques entre caseta y puertas. |
| Operación | **Devoluciones** | RMA de clientes, inspección, devoluciones a proveedor y destrucciones. |
| Operación | **Trabajo VAS** | Etiquetado, regalo, ensamble ligero y kits. |
| Operación | **Aprobaciones** | Lo que otra persona pidió y espera tu visto bueno. |
| Análisis | **Indicadores**, **Cobro 3PL**, **Labor**, **Asistente** | Medir, cobrar, tiempos y preguntas en lenguaje natural. |
| Datos | **Migración**, **Integraciones** | Cargar archivos y ver mensajes de otros sistemas. |
| Administración | **Ubicaciones**, **Reglas de almacenaje**, **Reglas propias**, **Ajustes**, **Personalizar**, **Auditoría**, **Reportes armables**, **Roles y permisos**, **Campos personalizados**, **Seguridad**, **Comandos** | Configurar y revisar (lo explica el manual de administración). |
| Tú | **Sin enviar**, **Mi perfil** | Lo capturado sin red y tu cuenta. |

### 4.1 Vistas personalizadas de las tablas

```mermaid
flowchart TD
  A(["Entras a una tabla"]) --> B{"¿Tienes una vista<br/>inicial tuya?"}
  B -->|sí| V1["Se abre tu vista"]
  B -->|no| C{"¿Tu rol tiene una<br/>vista inicial?"}
  C -->|sí| V2["Se abre la del rol"]
  C -->|no| V3["Se abre como viene"]
  V1 --> D["Columnas, filtros y orden"]
  V2 --> D
  V3 --> D
  D --> E{"¿De quién es la vista?"}
  E -->|tuya| F(["Guardar cambios"])
  E -->|del rol o ninguna| G(["Guardar como…: queda una copia tuya"])
```

Casi todas las tablas de la computadora (inventario, tareas, pedidos, olas,
recibos…) tienen arriba una barra **Vista**. Con ella acomodas la tabla a tu
manera y la guardas con un nombre para no repetirlo cada día:

| Botón | Qué hace |
|---|---|
| **Vista** (lista) | Cambia entre *Como viene*, **Mis vistas** y las vistas **Del rol** que preparó administración. La que dice *(al entrar)* es la que se abre sola. |
| **Columnas** | Marca qué columnas ver y acomódalas con ↑ y ↓. |
| **Filtros** | Abre una fila de filtros debajo de los títulos: escribe parte del valor (por ejemplo `A-` en ubicación). |
| Clic en un título | Ordena por esa columna; otro clic invierte el orden. |
| **Guardar como…** | Guarda lo que ves (columnas, orden, filtros y búsqueda) con un nombre. Marca *Abrir siempre con esta vista* si quieres que sea la inicial. |
| **Guardar cambios** | Aparece cuando cambiaste algo de una vista tuya. *Descartar cambios* regresa a como estaba guardada. |
| **Abrir siempre con esta** / **Quitar como inicial** | Elige qué vista se abre al entrar a esa tabla. Si eliges una del rol, se guarda una copia tuya. |
| **Archivar** | Quita una vista tuya de la lista. No se borra: queda en la auditoría. |

Al entrar a una tabla se abre, en este orden: **tu vista inicial**; si no
tienes, **la inicial de tu rol**; si tampoco hay, la tabla **como viene**. Las
vistas del rol no las puedes cambiar (son de administración), pero sí
guardarlas con tu nombre y modificarlas a tu gusto.

> [!NOTE]
> Tus vistas se guardan en el servidor: te siguen a cualquier computadora o
> tableta donde entres con tu usuario. Nadie más las ve. **Exportar CSV**
> exporta las filas que quedaron después de tus filtros.

---

## 5. Roles: quién puede hacer qué

El sistema trae estos roles. Administración puede copiarlos y ajustarlos en
**Roles y permisos** (por ejemplo, crear un rol "Calidad").

| Rol | Para quién | Lo principal |
|---|---|---|
| **Operación de piso** | Recibidores, montacarguistas, surtidores, empacadores, cargadores | Pantalla Piso (RF), Empaque, ver inventario y tareas, corregir sus propios errores recientes. |
| **Supervisión** | Supervisores de turno, jefes de recepción y embarque | Todo lo operativo más aprobar, liberar, ajustar, planear olas y cargas, inspeccionar y retener. |
| **Patio (caseta y patiero)** | Caseta de vigilancia y conductor del tractor de patio | Entradas, salidas, sellos y movimientos de remolques. |
| **Calidad** (no viene de fábrica) | Calidad o responsable sanitario | Dictaminar inspecciones, retener y liberar lotes. Hoy se usa Supervisión o un rol propio. |
| **Auditoría (solo lectura)** | Auditor interno o externo, contraloría | Ver todo, verificar la bitácora, correr reportes. No cambia nada. |
| **Administración** | Quien configura | Todo, incluidos ajustes, roles y seguridad. |

### ¿Quién puede hacer qué?

| Acción | Piso | Supervisión | Patio | Auditoría |
|---|:-:|:-:|:-:|:-:|
| Recibir, rechazar en andén, artículo desconocido | ✓ | ✓ | | |
| Acomodar, surtir, contar, mover, reabastecer | ✓ | ✓ | | |
| Reportar faltante, ubicación vacía, dañado, surtir de otra ubicación | ✓ | ✓ | | |
| Armar, cerrar, mover y desarmar tarimas | ✓ | ✓ | | |
| Empacar y cargar camión | ✓ | ✓ | | |
| Corregir **su propio** movimiento dentro de la ventana | ✓ | ✓ | | |
| Corregir el de otra persona, uno viejo o uno grande | pide aprobación | pide aprobación | | |
| Dictaminar inspecciones, retener y liberar | | ✓ | | |
| Planear y liberar olas, asignar pedidos, embarcar | | ✓ | | |
| Crear y cerrar cargas, poner sello | | ✓ | | |
| Aprobar lo que pidió otra persona | | ✓ | | |
| Caseta: entrada, salida, sello; mover remolque | | ✓ | ✓ | |
| Liberar un remolque retenido, pedir movimientos de patio | | ✓ | | |
| Ver auditoría, verificar la cadena, reportes | | ✓ | | ✓ |

> [!IMPORTANT]
> **Nadie aprueba lo suyo.** Si pides algo que necesita aprobación, tiene que
> aprobarlo otra persona. Y para aprobar algo grande (destructivo) hay que
> haber entrado con segundo factor.

> [!NOTE]
> Tu alcance también puede estar limitado por **almacén** y por **dueño** de
> inventario (en un 3PL, un operador puede ver solo la mercancía de ciertos
> clientes). Si no ves algo que esperabas, es probable que no esté en tu alcance.

---

## 6. Cómo funciona la pantalla de piso (RF)

```mermaid
flowchart TD
  A(["Tocar una tarjeta en Piso RF"]) --> T{"¿Es un flujo con tareas?"}
  T -->|sí| L["Lista: tocar una tarea,<br/>queda a tu nombre"]
  T -->|no| P
  L --> P["Paso: escanear o escribir → Enter"]
  P --> V{"¿Coincide con lo esperado?"}
  V -->|no| R["Aviso: vuelve a escanear o<br/>léelo otra vez para seguir"]
  R --> P
  V -->|sí| M{"¿Quedan pasos?"}
  M -->|sí| P
  M -->|no| S{"Se manda el comando"}
  S -->|se pudo| OK["Aviso verde: qué se hizo"]
  S -->|una regla lo impide| NO["Aviso rojo con el motivo:<br/>no se movió nada"]
  S -->|sin red| Q["Queda en Sin enviar y se<br/>manda al volver la señal: 12.2"]
  S -->|pide aprobación| AP["Espera en Aprobaciones"]
  NO --> P
  OK --> N{"¿Hay otra tarea en tu ruta?"}
  N -->|sí| P
  N -->|no| L
```

Entra a **Piso (RF)**. Verás una tarjeta por cada tarea que tu rol puede hacer.

| Computadora | Celular |
|---|---|
| ![Menú de piso con las tarjetas de cada flujo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-menu.png?raw=true) | ![Menú de piso en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true) |

Todas las pantallas de piso funcionan igual:

1. **Una cosa a la vez.** Arriba dice qué capturar (por ejemplo *Escanea la
   ubicación*). Escanea o escribe y presiona **Enter** o **Siguiente**.
2. La **barra de avance** debajo del título muestra en qué paso vas.
3. Cuando el paso tiene un valor esperado (la ubicación de la tarea, el
   artículo), aparece **en grande** debajo de la pregunta para que lo
   encuentres.
4. **Atrás** regresa a la pantalla anterior. **Saltar** solo se puede en pasos
   opcionales; en los obligatorios está apagado.
5. Al terminar, sale un aviso verde que **dice qué se hizo**, por ejemplo
   *Movidas 12 pzas de TOR-001 de A-01-01 a B-02-03.* o *Surtidas 6 de
   TOR-001 de A-01-01.*, y la pantalla queda lista para el siguiente.
6. Si algo no se puede, sale un aviso rojo con el motivo en palabras claras.
   No se movió nada: corrige y vuelve a capturar.
7. El botón **Atrás** de arriba a la derecha te saca del flujo (si tenías una
   tarea tomada, la suelta para que otra persona la pueda tomar).

Los flujos con **tareas** (Acomodar, Surtir, Contar, Reabastecer, Mover
remolque) primero muestran una lista: cada renglón dice de dónde, a dónde,
qué artículo y cuántas piezas. Toca uno para tomarlo; queda a tu nombre.
**Al terminar una tarea, la siguiente de tu ruta se toma sola**: no regresas a
la lista. Si quieres otra, toca **Atrás** (arriba) para soltarla y elegir.

![Lista de tareas de surtido](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-surtir.png?raw=true)

### 6.1 Menos pantallas: la pistola solo pregunta lo que aplica

Cada pantalla de más son segundos por línea, y en un turno son horas. Por eso
la pistola se salta lo que no hace falta, **sin quitar validaciones**: el
servidor revisa todo igual al recibir el comando.

| Atajo | Qué ves en piso |
|---|---|
| **Solo lo que aplica al artículo** | Al escanear el artículo, la pistola pregunta al servidor qué maneja. Lote, caducidad, serie, peso real y temperatura **solo aparecen si ese artículo los lleva**. En surtido, el lote solo se pide si la tarea trae un lote asignado. Sin red no se sabe, y entonces se pregunta todo. |
| **Cantidad sugerida** | Al recibir contra ASN, la cantidad propuesta es **lo que falta de ese artículo en el ASN** (y el lote, si el ASN lo trae): solo presionas Enter. En tareas, la cantidad es la de la tarea. |
| **Cantidad 1 sin preguntar** | Si la tarea pide 1 pieza, escanear el artículo basta. |
| **Acomodo sin cantidad** | Al acomodar, la cantidad es la de la tarea y no se pregunta; para acomodar solo una parte toca **Más datos** antes de escanear la ubicación. |
| **Más datos** | Los datos de excepción (piezas dañadas, unidad distinta de pieza, tarima, notas, estado) ya no estorban en cada línea: toca **Más datos** y aparecen. |
| **Motivo solo si cambiaste** | El motivo de *no es la ubicación sugerida* solo se pide si de verdad escaneaste otra. |
| **Una sola opción** | Si un paso de elección solo tiene una respuesta posible, se contesta solo (salvo confirmaciones como *¿Confirmas que tomaste de más?*). |
| **Código de caja del artículo** | En surtido, si escaneas el código de barras de pieza del artículo en vez del SKU, se acepta a la primera. Si es el código de una **caja**, la pistola avisa (para no surtir 12 en vez de 1). |
| **Siguiente tarea sola** | Al terminar una tarea, la siguiente de la ruta queda en tu mano. |

Tu almacén puede apagar o prender cada atajo (lo explica el manual de
administración, ajuste **Atajos de la pistola RF**). Si tu pistola pregunta
algo que este manual dice que se salta, es por eso.

### 6.2 Etiquetas GS1-128 de proveedor: un escaneo, varios datos

```mermaid
flowchart LR
  A(["Escanear la etiqueta GS1-128"]) --> B{"¿Dónde la escaneaste?"}
  B -->|donde pide el artículo| C["Llena artículo, lote, caducidad,<br/>serie y cantidad"]
  B -->|donde pide la tarima| D["Toma el SSCC como LPN"]
  C --> E["Se salta esas pantallas"]
  E --> F{"¿La cantidad es de caja?"}
  F -->|sí| G["Se multiplica por las<br/>piezas de la caja"]
  F -->|no| H(["Sigue el flujo"])
  G --> H
  D --> H
```

Muchas cajas y tarimas de proveedor traen una etiqueta GS1-128 con varios
datos en un solo código: artículo (GTIN), lote, caducidad, serie y cantidad.
Si escaneas esa etiqueta donde la pistola pide el artículo, **llena todo de un
jalón** y se salta esas pantallas. Donde pide la tarima (LPN), toma el SSCC de
la etiqueta. Funciona con la pistola en modo GS1 (manda el separador entre
datos) o con el texto como se imprime, con paréntesis:
`(01)07501234567890(10)L-77(17)270131(37)24`.

> [!NOTE]
> La cantidad de la etiqueta va **en la unidad del código escaneado**: si el
> GTIN es el de una caja de 12 y la etiqueta dice 2, son 24 piezas.

### 6.3 Pantallas, escaneos y teclazos por flujo (antes y ahora)

La tabla compara cada flujo antes de los atajos y con los atajos que trae el
sistema de fábrica. **Teclazos** cuenta Enter, Saltar, botones y cada dígito
tecleado; un escaneo no cuenta como teclazo. En flujos con tareas, *ahora* ya
incluye que la tarea llega sola (salvo el caso *Primera tarea del turno*). La
tabla la calcula el sistema con el mismo motor que usa la pistola
(`pnpm docs:generate`), y una prueba automática revisa que ningún flujo crezca
sin querer.

<!-- rf-pasos:inicio -->
| Flujo | Caso | Antes: pantallas / escaneos / teclazos | Ahora | Ahorro de pantallas |
|---|---|---|---|---|
| Recibir | Abrir recibo con ASN (una vez por camión) | 3 / 2 / 1 | 2 / 2 / 0 | −1 |
| Recibir | Línea sin lote, cantidad del ASN | 11 / 1 / 10 | 2 / 1 / 1 | −9 |
| Recibir | Línea con lote y caducidad | 11 / 2 / 17 | 4 / 2 / 10 | −7 |
| Recibir | Etiqueta GS1-128 (artículo, lote, caducidad y cantidad) | 11 / 2 / 17 | 1 / 1 / 0 | −10 |
| Recibir | Cantidad parcial (llegaron menos) | 11 / 1 / 12 | 2 / 1 / 3 | −9 |
| Recibir | Llegaron piezas dañadas | 11 / 1 / 12 | 6 / 1 / 7 | −5 |
| Recibir tarima | Tarima del ASN | 2 / 1 / 1 | 2 / 1 / 1 | = |
| Acomodar | A la ubicación sugerida | 4 / 1 / 3 | 1 / 1 / 0 | −3 |
| Acomodar | Ubicación ocupada (pide otra y escanea) | 4 / 1 / 4 | 1 / 1 / 1 | −3 |
| Acomodar | Otra ubicación que no es la sugerida | 4 / 2 / 7 | 2 / 2 / 5 | −2 |
| Acomodar | Cantidad parcial | 4 / 1 / 5 | 2 / 1 / 3 | −2 |
| Acomodar tarima | Tarima completa | 3 / 2 / 1 | 3 / 2 / 1 | = |
| Surtir | 1 pieza | 6 / 2 / 4 | 2 / 2 / 0 | −4 |
| Surtir | 6 piezas (cantidad sugerida) | 6 / 2 / 4 | 3 / 2 / 1 | −3 |
| Surtir | Con lote asignado | 6 / 3 / 3 | 4 / 3 / 1 | −2 |
| Surtir | Lote distinto al asignado | 6 / 4 / 3 | 4 / 4 / 1 | −2 |
| Surtir | Cantidad parcial | 6 / 2 / 5 | 3 / 2 / 2 | −3 |
| Surtir | Faltante (botón y piezas encontradas) | 2 / 1 / 4 | 1 / 1 / 3 | −1 |
| Surtir | Primera tarea del turno (de la lista) | 6 / 2 / 4 | 4 / 2 / 2 | −2 |
| Surtir a carrito | Al contenedor del pedido | 6 / 3 / 3 | 3 / 3 / 0 | −3 |
| Reabastecer | Reabasto | 2 / 1 / 1 | 1 / 1 / 0 | −1 |
| Reabastecer | Origen sin saldo | 2 / 0 / 4 | 1 / 0 / 3 | −1 |
| Contar | Línea sin lote | 4 / 1 / 6 | 2 / 1 / 4 | −2 |
| Contar | Línea con lote | 4 / 2 / 5 | 3 / 2 / 4 | −1 |
| Mover | Artículo sin lote | 5 / 3 / 4 | 4 / 3 / 3 | −1 |
| Mover | Artículo con lote | 5 / 4 / 3 | 5 / 4 / 3 | = |
| Mover | Etiqueta GS1-128 (artículo, lote y cantidad) | 5 / 4 / 3 | 3 / 3 / 0 | −2 |
| Mover tarima completa | Tarima completa | 2 / 2 / 0 | 2 / 2 / 0 | = |
| Armar tarima | Agregar artículo sin lote | 7 / 2 / 9 | 5 / 2 / 7 | −2 |
| Cerrar tarima | Cerrar sin medir | 3 / 1 / 2 | 1 / 1 / 0 | −2 |
| Cargar camión | Abrir carga (una vez por camión) | 2 / 2 / 0 | 2 / 2 / 0 | = |
| Cargar camión | Subir cada caja o tarima | 1 / 1 / 0 | 1 / 1 / 0 | = |
| Recibir traspaso | Línea sin lote | 5 / 2 / 8 | 3 / 2 / 1 | −2 |
| Recibir devolución | Devolución en buen estado | 7 / 1 / 6 | 3 / 1 / 2 | −4 |
| Inspeccionar devolución | Regresa a disponible | 8 / 3 / 5 | 5 / 3 / 2 | −3 |
| Inspeccionar devolución | A cuarentena | 8 / 2 / 6 | 4 / 2 / 2 | −4 |
| Inspeccionar | Aprobada | 6 / 1 / 5 | 2 / 1 / 1 | −4 |
| Inspeccionar | Parcial | 6 / 1 / 7 | 5 / 1 / 6 | −1 |
| Mover remolque | Al destino de la tarea | 5 / 3 / 2 | 3 / 3 / 0 | −2 |
| Llevar componentes | Componente sin lote | 5 / 3 / 4 | 4 / 3 / 3 | −1 |

Suma de pantallas y teclazos de todos los casos: antes 415, ahora 194 (53 % menos). Los escaneos no bajan: cada escaneo es una validación física.
<!-- rf-pasos:fin -->

Buenas prácticas que sigue la pistola: un escaneo por paso; no teclear lo que
se puede escanear; valores sugeridos (cantidad, ubicación) que se aceptan con
Enter; no pedir confirmación cuando el escaneo ya validó; y un solo toque (o
ninguno) para la siguiente tarea.

> [!TIP]
> Tu empresa puede cambiar el orden de los pasos, los textos, poner valores
> por defecto u ocultar pasos opcionales (en **Personalizar → Pantallas RF**).
> Lo que nunca se puede es saltarse un dato obligatorio sin valor por defecto.
> Si tu pantalla se ve un poco distinta a la de este manual, es por eso.

> [!NOTE]
> Algunas pantallas pueden exigir **escanear** y no teclear. Si escribes a
> mano, sale *Aquí hay que escanear, no escribir.* Una pistola escribe en
> milésimas de segundo y una persona no: así se evita capturar códigos de memoria.

### 6.4 Pistolas con pantalla de terminal (modo texto)

Algunas pistolas, sobre todo las rugerizadas o las de modelos anteriores, no
abren un navegador: muestran una pantalla de **solo texto**, como una
terminal (por ejemplo 20 columnas por 16 renglones, o 16×8). El sistema
también funciona ahí, con **los mismos flujos, los mismos pasos y las mismas
validaciones** que en el navegador. Si tu empresa cambió un flujo con el
Diseñador, el cambio también sale en la pantalla de texto.

```mermaid
flowchart TD
  A(["Encender la pistola"]) --> U["Usuario y contraseña<br/>(los mismos del navegador)"]
  U --> M["Menú: número del flujo + Enter"]
  M --> T{"¿Flujo con tareas?"}
  T -->|sí| L["Lista: número de la tarea + Enter"]
  T -->|no| P
  L --> P["Paso: escanear (Enter sale solo)<br/>o teclear y Enter"]
  P --> V{"¿Quedan pasos?"}
  V -->|sí| P
  V -->|no| C["Se manda el comando:<br/>el mensaje dice qué se hizo"]
  C --> P
  P -->|F4| M
  M -->|F4| X(["Sesión cerrada"])
```

Así se ve el flujo Mover en una pantalla de 20×16, justo después de mandar un
movimiento (la pantalla ya está lista para el siguiente):

```text
MOVER            1/4
Escanea la ubicacion
origen







Movidas 12 pzas de
TOR-001 de
A-01-01-01 a
B-02-03-01.
>
F1 Ayuda F3 Atras
```

Y así en una de 16×8, cuando se escanea una ubicación distinta a la de la
tarea (el mensaje se corta con `~` si no cabe):

```text
SURTIR       1/2
Escanea la     >
* Leiste
A-01-01-02, no
coincide.
Escanea otra ve~
>
F1 Ayuda F3 Atr
```

- Arriba va el **flujo** y, a la derecha, **en qué paso vas** (1 de 4).
- Debajo, **qué capturar**. Si la tarea espera un valor (la ubicación de la
  tarea), aparece con una flecha: `-> A-01-01-01`.
- Arriba de la línea de captura sale el **mensaje**: qué se hizo, o el motivo
  si algo no se pudo (empieza con `!` y la pistola pita; un aviso empieza con
  `*`). Si el mensaje es largo, termina con `~`.
- La línea que empieza con `>` es lo que vas tecleando. Si ya trae un valor
  (la cantidad de la tarea), **Enter lo acepta** y la primera tecla lo
  reemplaza.
- Abajo, las **teclas** que sirven en esa pantalla.
- Los acentos y la ñ no se muestran (*ubicacion*, *articulo*): las pantallas
  de terminal antiguas no los entienden. Tu empresa puede encenderlos si la
  pistola sí los muestra.

**Teclas.** Si tu pistola no tiene teclas de función, usa las combinaciones
con Ctrl. Tu empresa puede cambiarlas; la tecla **F1** siempre muestra las que
están vigentes.

| Tecla | Ctrl | Qué hace |
|---|---|---|
| Enter | | Acepta lo capturado (el escáner lo da solo). En un paso opcional vacío, lo salta. |
| Borrar | | Borra la última letra (o el valor propuesto completo). |
| F1 | Ctrl-A | Ayuda: muestra todas las teclas. Cualquier tecla regresa. |
| F2 | Ctrl-N | Saltar un paso opcional. |
| F3 | Ctrl-B | Atrás: regresa al paso anterior sin perder lo capturado. En el primer paso, sale del flujo. |
| F4 | Ctrl-E | Salir: del paso a la lista de tareas (suelta la tarea), de la lista al menú, del menú cierra tu sesión. |
| F5 | Ctrl-D | **Más datos**: muestra los pasos de excepción (daño, unidad, tarima, notas) en esta línea. |
| F6 | Ctrl-O | **Excepciones** de la tarea: reportar faltante, ubicación llena, dejar a medias, origen sin saldo. |
| F7 | Ctrl-G | **Idioma** de la pistola: en la entrada, en la lista de almacenes y en el menú. Se guarda en tu cuenta: la próxima vez que entres, en esta o en otra pistola, sale en tu idioma. Si administración fijó tu idioma, te avisa y no lo cambia. |
| F9 | Ctrl-T | **Terminar**: manda el conteo con sus líneas, o cierra el recibo. |
| | Ctrl-X | Cancelar: borra lo tecleado. Si no había nada, cancela la línea (no se manda nada). |
| | Ctrl-L | Vuelve a dibujar la pantalla si se ve rara. |

**Menús y listas.** El menú y las listas de tareas van numerados: escribe el
número y Enter. Si no caben, arriba a la derecha dice la página (`1/3`) y
**Enter sin número** pasa a la siguiente. En la última página, Enter vuelve a
leer la lista (así aparece un flujo nuevo o una tarea recién liberada).

**Si se corta la señal.** No pasa nada: la pantalla en la que ibas, con lo que
ya capturaste, se guarda un rato (30 minutos de fábrica). Vuelve a conectar,
entra con tu usuario y sale *Sesión retomada donde la dejaste*. Si justo se
cortó cuando mandabas algo, sale *Sin conexión… Enter reintenta (no se
duplica)*: presiona Enter. El sistema reconoce que es el mismo envío y **no lo
aplica dos veces**.

**Otras cosas que conviene saber:**

- Si no tocas una tecla en un rato (10 minutos de fábrica), la conexión se
  cierra. Tu tarea se guarda igual que si se cortara la señal.
- Si entras con tu usuario en otra pistola, la primera se cierra con el aviso
  *Entraste desde otra terminal* y sigues en la nueva donde ibas.
- La contraseña nunca se ve: salen asteriscos.
- Después de varios intentos fallidos, la pistola deja de aceptar contraseñas
  un rato. Avísale a tu supervisor.
- Si un paso exige escanear y tecleas a mano, sale *Aquí hay que escanear, no
  escribir* (igual que en el navegador).

---

## 7. Operación de piso: tareas del día

### 7.1 Recibir mercancía

```mermaid
flowchart TD
  A(["Recibir"]) --> B["Escanear el andén"]
  B --> C{"¿Trae aviso ASN?"}
  C -->|sí| D["Escanear el ASN"]
  C -->|no| E{"¿Trae orden de compra?"}
  E -->|sí| F["Escanear la orden"]
  E -->|no| G["Recepción ciega"]
  D --> H["Escanear artículo o GS1-128"]
  F --> H
  G --> H
  H --> I{"¿Existe el código?"}
  I -->|no| X1["Artículo desconocido: 7.3"]
  I -->|sí| J["Cantidad y solo lo que aplica:<br/>lote, caducidad, serie,<br/>temperatura, peso"]
  J --> K{"¿Lo acepta?"}
  K -->|sí| L["Aviso verde: recibido"]
  K -->|caducado o fuera<br/>de temperatura| X2["No entra: Rechazar en andén, 7.2"]
  K -->|vida corta| X3["Rechaza, retiene o pide<br/>aprobación según tu almacén"]
  K -->|de más o no venía<br/>en el ASN| X4["Pendiente de aprobación<br/>o según tu almacén"]
  K -->|serie repetida| X5["No la recibas: avisa"]
  L --> M{"¿Más artículos?"}
  X3 --> M
  X4 --> M
  M -->|sí| H
  M -->|no| N["Cerrar recibo"]
  N --> O(["Faltantes y sobrantes quedan<br/>anotados para el supervisor"])
```

Úsalo cuando llega un camión con mercancía de un proveedor.

1. En **Piso (RF)** toca **Recibir**.
2. *Escanea el andén*: escanea la etiqueta del andén donde está el camión
   (en la demo, `DOCK-01`).
3. *Aviso de llegada (ASN), si hay*: escanea el número del aviso que trae el
   chofer. Si no hay, toca **Saltar**.
4. *Orden de compra, si no hay ASN*: solo aparece si no escaneaste aviso.
   Escanea la orden o toca **Saltar** (si no hay ni aviso ni orden, es una
   **recepción ciega**).
5. Por cada artículo (la pistola solo pregunta lo que ese artículo maneja):
   1. *Escanea el artículo* (código de barras de la pieza o de la caja). Si la
      caja trae etiqueta **GS1-128** de proveedor, escanéala: llena artículo,
      lote, caducidad y cantidad de un escaneo y se salta esas pantallas
      ([sección 6.2](#62-etiquetas-gs1-128-de-proveedor-un-escaneo-varios-datos)).
   2. *Cantidad*: viene **lo que falta de ese artículo en el aviso**; presiona
      Enter si llegó todo o escribe cuántas recibes. Sin aviso, viene en 1.
   3. *Lote* y *Caducidad*: solo si el artículo los controla (el atún y el
      arroz de la demo sí). Si el aviso trae el lote, ya viene escrito.
   4. *Serie*: solo artículos con número de serie (una pieza por escaneo).
   5. *Temperatura °C*: solo en refrigerados o donde tu almacén la pide (el
      yogur y el queso de la demo).
   6. *Peso real (kg)*: solo artículos de peso variable (carne, queso por pieza).
   7. **Más datos** (botón): toca antes de terminar la línea si contaste en
      **cajas** (*Unidad*, por ejemplo `CJA`), si va en una **tarima
      etiquetada** (*LPN*) o si alguna pieza viene **dañada** (*Cuántas vienen
      dañadas* y, si pusiste alguna, *Motivo del daño*: golpe, mojado,
      abierto, aplastado, otro).
6. Sale un aviso verde que dice qué se recibió (por ejemplo *Recibidas 24 de
   ALI-ATUN lote L-77.*) y la pantalla vuelve a *Escanea el artículo*.
7. Al terminar el camión, toca **Cerrar recibo**. El sistema compara contra el
   aviso y deja anotadas las diferencias (faltantes y sobrantes) para el supervisor.

| Computadora | Celular |
|---|---|
| ![Recibir: primer paso, escanear el andén](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-recibir.png?raw=true) | ![Recibir en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true) |

Lo que puede pasar al recibir y qué hacer:

| Mensaje (resumen) | Qué significa | Qué haces |
|---|---|---|
| *ALI-YOG-1L requiere capturar la temperatura…* | Es refrigerado. | Mide con el termómetro y captura. |
| *…llegó a 9 °C, fuera del rango… No se recibe: regístralo como rechazo en andén* | Cadena de frío rota. | Usa [Rechazar en andén](#72-rechazar-en-andén). |
| *El lote … está caducado… No se recibe* | Ya venció. | Rechazar en andén con motivo **Caducado**. |
| *…caduca en N días y el mínimo para recibir es M* | Vida útil corta. | Según tu almacén se rechaza, se retiene o pide aprobación: sigue lo que diga el mensaje. |
| *Quedó pendiente de aprobación por otra persona. Recibir 130 de … cuando el ASN espera 120 (tolerancia 5%)* | Llegó de más. | Sigue con lo demás; el supervisor decide en **Aprobaciones**. |
| *… no viene en el ASN…* | No estaba anunciado. | Avisa al supervisor; según tu almacén se recibe en ciega, se rechaza o pide aprobación. |
| *No encontré el artículo "…". Si no está dado de alta, recíbelo como desconocido* | El código no existe. | Usa [Artículo desconocido](#73-artículo-desconocido). |
| *… no tiene la unidad CJA. Unidades válidas: PZA y las dadas de alta* | La unidad no está dada de alta. | Captura en piezas o pide que den de alta la unidad. |
| *La serie … ya existe en el almacén* | Etiqueta repetida. | No la recibas: avisa al supervisor. |

> [!TIP]
> Si el código de la caja no lee y lo tecleas, el sistema lo recibe pero deja
> anotado *Código tecleado (no leyó)* para que el supervisor revise la
> etiqueta. Tu almacén puede prohibir teclear ciertos artículos.

#### Recibir una tarima completa

Si el proveedor manda tarimas con etiqueta (LPN o SSCC) y el aviso dice qué
trae cada una:

1. Toca **Recibir tarima**, escanea el andén y el aviso.
2. *Escanea la etiqueta de la tarima (LPN)*.
3. *Temperatura °C* si aplica (si no, **Saltar**).
4. Sale *Tarima … recibida.*: entra todo lo que el aviso dice que trae esa tarima.

Si sale *Una recepción ciega no sabe qué trae la tarima: recibe pieza por
pieza*, usa **Recibir**. Si sale *La tarima trae artículos con serie: escanea
cada serie*, también.

<!-- rf-diagrama-recibir:inicio -->
<details>
<summary>Pantallas de "Recibir" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Recibir"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  p1["Capturar número: Cantidad · sugiere el dato del artículo · sugerido: 1"]
  d2{"¿Tocó 'Más datos'?"}
  p2["Escribir: Unidad (PZA, CAJA…) si no es pieza · se puede saltar · detrás de 'Más datos'"]
  d3{"¿el artículo maneja lote?"}
  p3["Escanear: Lote · se puede saltar · sugiere el dato del artículo"]
  d4{"¿el artículo maneja caducidad?"}
  p4["Capturar fecha: Caducidad · se puede saltar · sugiere el dato del artículo"]
  d5{"¿el artículo maneja serie?"}
  p5["Escanear: Serie · se puede saltar"]
  d6{"¿Tocó 'Más datos'?"}
  p6["Escanear: Etiqueta de tarima (LPN) · se puede saltar · detrás de 'Más datos'"]
  d7{"¿el artículo pide temperatura?"}
  p7["Capturar número: Temperatura °C · se puede saltar"]
  d8{"¿el artículo es de peso variable?"}
  p8["Capturar número: Peso real (kg), si es de peso variable · se puede saltar"]
  d9{"¿Tocó 'Más datos'?"}
  p9["Capturar número: Cuántas vienen dañadas · se puede saltar · detrás de 'Más datos'"]
  d10{"¿damagedQty es mayor que cero?"}
  p10["Elegir: Motivo del daño · se puede saltar"]
  comando[["Manda receipt.receive_line"]]
  fin(["Aviso verde: Recibidas «qty» de «sku» lote «lotCode» en la tarima «lpnCode» («damagedQty» dañadas)."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sí"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"sí"| p5
  p5 --> d6
  d5 -->|"no"| d6
  d6 -->|"sí"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"sí"| p7
  p7 --> d8
  d7 -->|"no"| d8
  d8 -->|"sí"| p8
  p8 --> d9
  d8 -->|"no"| d9
  d9 -->|"sí"| p9
  p9 --> d10
  d9 -->|"no"| d10
  d10 -->|"sí"| p10
  p10 --> comando
  d10 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p10
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-receive).

</details>

<details>
<summary>Pantallas de "Recibir tarima" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Recibir tarima"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea la etiqueta de la tarima (LPN)"]
  p1["Capturar número: Temperatura °C · se puede saltar"]
  comando[["Manda receipt.receive_lpn"]]
  fin(["Aviso verde: Tarima «lpnCode» recibida."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-receive-pallet).

</details>
<!-- rf-diagrama-recibir:fin -->

### 7.2 Rechazar en andén

```mermaid
flowchart LR
  A(["Rechazar en andén"]) --> B["Andén y aviso"]
  B --> C["Artículo"]
  C --> D["Cantidad rechazada"]
  D --> E["Más datos: nota, opcional"]
  E --> F["Motivo"]
  F --> G["Rechazadas: no entran al<br/>inventario, queda el reclamo"]
  G --> H{"¿Otro rechazo?"}
  H -->|sí| C
  H -->|no| I(["Cerrar el recibo en Recibir<br/>o en Recepción"])
```

Lo rechazado **no entra** al inventario, pero queda registrado para el reclamo
al proveedor.

1. Toca **Rechazar en andén**, escanea el andén y el aviso.
2. *Escanea el artículo*.
3. *Cantidad rechazada*.
4. *Motivo*: un botón por motivo: Dañado, Caducado, Vida corta, Temperatura,
   No pedido, Artículo equivocado u Otro.
5. Para dejar una nota (por ejemplo "llegó a 9 °C, el registrador del camión
   marcó 3 h fuera de rango"), toca **Más datos** antes de elegir el motivo.
6. Sale *Rechazadas … (motivo).* Toca **Empezar otro** para otro rechazo. El recibo se cierra
   desde **Recibir → Cerrar recibo** o desde la pantalla **Recepción**.

<!-- rf-diagrama-rechazar:inicio -->
<details>
<summary>Pantallas de "Rechazar en andén" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Rechazar en andén"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  p1["Capturar número: Cantidad rechazada"]
  p2["Elegir: Motivo"]
  d3{"¿Tocó 'Más datos'?"}
  p3["Escribir: Nota · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda receipt.refuse"]]
  fin(["Aviso verde: Rechazadas «qty» de «sku» («reason»)."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sí"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-refuse).

</details>
<!-- rf-diagrama-rechazar:fin -->

### 7.3 Artículo desconocido

```mermaid
flowchart LR
  A(["Artículo desconocido"]) --> B["Andén y aviso"]
  B --> C["Lo que dice la etiqueta"]
  C --> D["Cantidad y descripción"]
  D --> E["Queda retenido en pendientes<br/>y se abre una investigación"]
  E --> F{"Supervisor en Recepción"}
  F -->|Identificar| G(["Se recibe con su SKU real<br/>en el mismo lugar"])
  F -->|Devolver| H(["Sale como devolución<br/>al proveedor"])
```

Llegó algo cuyo código no está dado de alta.

1. Toca **Artículo desconocido**, escanea el andén y el aviso.
2. *Escanea o escribe lo que dice la etiqueta*.
3. *Cantidad*.
4. *Describe la mercancía (color, marca, empaque)*.
5. **Hecho.** La mercancía queda **retenida** en la ubicación de pendientes y
   se abre una investigación. El supervisor la identifica o la devuelve desde
   **Recepción → Discrepancias e investigaciones**.

> [!WARNING]
> No la recibas con el código de otro artículo "parecido". Eso sí termina
> como diferencia de inventario.

<!-- rf-diagrama-desconocido:inicio -->
<details>
<summary>Pantallas de "Artículo desconocido" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Artículo desconocido"])
  previo0["Escanea el andén"]
  previo1["Aviso de llegada (ASN), si hay (se puede saltar)"]
  previo2["Orden de compra, si no hay ASN (se puede saltar)"]
  previo_cmd[["Abre con receipt.open (una vez)"]]
  p0["Escanear: Escanea o escribe lo que dice la etiqueta"]
  p1["Capturar número: Cantidad"]
  p2["Escribir: Describe la mercancía (color, marca, empaque)"]
  comando[["Manda receipt.receive_unknown"]]
  fin(["Aviso verde: Registradas «qty» de '«scannedCode»' como artículo desconocido."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo2
  previo2 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-receive-unknown).

</details>
<!-- rf-diagrama-desconocido:fin -->

### 7.4 Acomodar

```mermaid
flowchart TD
  A(["Acomodar"]) --> B["Tomar una tarea de la lista"]
  B --> P{"¿Acomodas solo una parte?"}
  P -->|sí| Q["Más datos → Cantidad"]
  P -->|no| C
  Q --> C["Escanear la ubicación destino"]
  C --> D{"¿Es la sugerida?"}
  D -->|no| E["Motivo del cambio"]
  D -->|sí| F
  E --> F{"¿La ubicación sirve?"}
  F -->|no: temperatura, capacidad,<br/>mezcla o peso| G["Aviso rojo con el motivo"]
  G --> C
  F -->|sí| H["Acomodadas: la siguiente<br/>tarea queda tomada"]
  H --> C
  B -.->|Ubicación llena| I["El sistema sugiere otra<br/>y lo deja registrado"]
  I --> C
  B -.->|Dejar a medias| J(["Lo que falta queda libre<br/>para otra persona"])
```

Cada línea recibida crea una tarea de acomodo con una ubicación sugerida.

1. Toca **Acomodar**. Verás la lista de tareas (de dónde → artículo × cantidad
   · a dónde).
2. Toca una tarea para tomarla. Arriba aparece la tarjeta con el artículo,
   *De DOCK-01 a S-01-02-02 · 20 pzas* y, si aplica, el lote.
3. *Escanea la ubicación destino*: la sugerida sale en grande. Con eso
   termina: la cantidad es la de la tarea.
4. Si acomodas **solo una parte**, toca **Más datos** *antes* de escanear la
   ubicación: aparece *Cantidad* para escribir cuántas dejas.
5. *Motivo si no es la sugerida*: solo aparece si escaneaste otra ubicación;
   explica por qué.
6. Sale *Acomodadas 20 de … en S-01-02-02.* y **la siguiente tarea de tu ruta
   queda tomada**; si no hay más, vuelve la lista.

Botones de excepción dentro de la tarea:

- **Ubicación llena**: la sugerida está ocupada, llena o dañada. El sistema
  sugiere otra y la tarjeta cambia de destino. Queda registrado.
- **Dejar a medias**: fin de turno o equipo descompuesto. Te pregunta *¿Por
  qué dejas el acomodo a medias?* (viene "Fin de turno"); lo que falta queda
  libre para otra persona.

Si escaneas una ubicación que no sirve para ese artículo, el mensaje dice
por qué, por ejemplo:

- *ALI-YOG-1L es refrigerado y la ubicación S-01-01-01 es de ambiente.*
- *La ubicación S-02-01-01 no tiene capacidad: ocupa 40 de 50 unidades y entran 20.*
- *La ubicación S-02-01-02 no admite mezclar artículos (ya tiene ALI-ATUN).*
- *La ubicación … no aguanta el peso: quedaría con 1,040 kg de 1,000 kg.*
- *La tarima (TARIMA) de … (120 × 100 × 160 cm) no cabe en P-01-02-01 (alto libre 135 cm…).*
- *MANCUERNA es pesado (25 kg por pieza) y P-01-03-02 es nivel 3; los pesados van del nivel 2 hacia abajo.*

Cuando el rechazo es por seguridad (peso, carga del rack, que no quepa,
pesados arriba, alto de estiba), el mensaje termina con la ubicación que sí
sirve (*Sugerencia: P-01-01-02 sí lo acepta.*) y dice si es un límite físico
(no tiene excepción) o una norma que un supervisor puede autorizar. Si de
verdad hace falta, pídeselo a tu supervisor: la autoriza con un motivo y
después vuelves a escanear la misma ubicación.

Busca otra ubicación o toca **Ubicación llena** para que el sistema sugiera.

#### Acomodar una tarima completa

1. Toca **Acomodar tarima**.
2. *Escanea la tarima (LPN)*.
3. *Escanea la ubicación destino*.
4. *Motivo si no es la sugerida* o **Saltar**.
5. Sale *Tarima … acomodada en ….*

Todas las tareas de esa tarima se confirman de un escaneo.

<!-- rf-diagrama-acomodar:inicio -->
<details>
<summary>Pantallas de "Acomodar" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Acomodar"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación destino"]
  p1["Capturar número: Cantidad · se puede saltar · se acepta lo de la tarea sin preguntar"]
  d2{"¿toLocationCode no es lo que pedía la tarea?"}
  p2["Escribir: Motivo si no es la sugerida · se puede saltar"]
  comando[["Manda putaway.confirm"]]
  fin(["Aviso verde: Acomodadas «qty o task.qty» de «task.sku» en «toLocationCode»."])
  salida(["Salir al menú"])
  x0>"Ubicación llena (putaway.report_full)"]
  x1>"Dejar a medias (putaway.pause)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
  p0 -.->|"botón"| x1
  x1 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-putaway).

</details>

<details>
<summary>Pantallas de "Acomodar tarima" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Acomodar tarima"])
  p0["Escanear: Escanea la tarima (LPN)"]
  p1["Escanear: Escanea la ubicación destino"]
  p2["Escribir: Motivo si no es la sugerida · se puede saltar"]
  comando[["Manda putaway.confirm_lpn"]]
  fin(["Aviso verde: Tarima «lpnCode» acomodada en «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-putaway-pallet).

</details>
<!-- rf-diagrama-acomodar:fin -->

### 7.5 Surtir

```mermaid
flowchart TD
  A(["Surtir"]) --> B["Tomar una tarea"]
  B --> C["Escanear la ubicación"]
  C --> C1{"¿Es la de la tarea?"}
  C1 -->|no| C2["No coincide: vuelve a escanear;<br/>otra ubicación se rechaza"]
  C2 --> C
  C1 -->|sí| D["Escanear el artículo"]
  D --> E{"¿La tarea trae lote?"}
  E -->|sí| F["Escanear el lote"]
  E -->|no| G
  F --> G{"¿Es 1 pieza?"}
  G -->|no| H["Cantidad"]
  G -->|sí| I
  H --> I["Surtidas: queda en preparación"]
  I --> J(["Siguiente tarea de la ruta"])
  C1 -.->|hay menos| X1["Reportar faltante:<br/>cuántas encontraste"]
  X1 --> X2(["Toma lo que hay, busca otra ubicación<br/>y pide conteo; si no hay, decisión<br/>ante faltante del pedido"])
  B -.->|otra excepción| X3(["Tarjetas aparte: ubicación vacía,<br/>surtí de más, dañado, otra ubicación,<br/>sustituir o deshacer: sección 12"])
```

Las tareas de surtido salen cuando el supervisor libera una ola. Vienen en
orden de recorrido para que camines lo menos posible.

1. Toca **Surtir** y toma una tarea de la lista (por ejemplo
   **S-01-02-02 → ALI-ARROZ-1K × 10**, *Arroz 1 kg · lote LALI21 · a SHIP-01*).
2. *Escanea la ubicación*: la esperada sale en grande.
3. *Escanea el artículo* (el SKU o el código de barras de la pieza).
4. *Lote*: solo si la tarea trae un lote asignado; escanea el de la pieza que
   tomas.
5. *Cantidad*: viene la de la tarea; Enter. Si la tarea es de **1 pieza**, no
   se pregunta: escanear el artículo basta.
6. *Peso real (kg)*: solo artículos de peso variable.
7. Sale *Surtidas 10 de ALI-ARROZ-1K de S-01-02-02.* La mercancía queda en
   preparación (en la demo, `SHIP-01`) y **la siguiente tarea de tu ruta ya
   está en pantalla**.

| Computadora | Celular |
|---|---|
| ![Surtir: lista de tareas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-surtir.png?raw=true) | ![Surtir en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true) |

Si escaneas algo distinto a lo esperado, sale *Leíste X, no coincide con lo
esperado. Escanea otra vez o vuelve a leer X para continuar de todos modos (el
sistema lo validará).* Si de verdad estás en otra ubicación, el sistema la
rechaza con *Escaneaste otra ubicación: reporta el faltante en la ubicación
que indica la tarea.*

Dentro de la tarea está el botón **Reportar faltante**. Las demás excepciones
de surtido son **tarjetas aparte** del menú Piso: abre la tarjeta, toca la
**misma tarea** en la lista y sigue los pasos. Todas se explican en la
[sección 12](#12-qué-hacer-en-cada-excepción-de-piso):

| Tarjeta | Cuándo |
|---|---|
| **Surtí de más** | Tomaste más piezas de las que pide la tarea. |
| **Ubicación vacía** | Llegas y no hay nada. |
| **Artículo dañado** | La pieza está rota, mojada o abierta. |
| **Surtir de otra ubicación** | Lo encontraste en otro hueco. |
| **Sustituir artículo** | Falta el original y hay un sustituto autorizado. |
| **Deshacer surtido** | Surtiste por error y lo regresas. |

#### Surtir a carrito (varios pedidos a la vez)

Igual que Surtir, con un paso más al final: *Escanea el contenedor del
pedido*. La tarea te dice en qué tote o caja del carrito va cada pieza (*va en
T-03*). Si escaneas otro contenedor, el sistema lo detecta.

<!-- rf-diagrama-surtir:inicio -->
<details>
<summary>Pantallas de "Surtir" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Surtir"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿la tarea trae lot code?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad · si la tarea pide 1, no se pregunta"]
  d4{"¿la tarea trae catch weight?"}
  p4["Capturar número: Peso real (kg), si es de peso variable · se puede saltar"]
  comando[["Manda pick.confirm"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» de «locationCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"sí"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick).

</details>

<details>
<summary>Pantallas de "Surtir a carrito" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Surtir a carrito"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿la tarea trae lot code?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad · si la tarea pide 1, no se pregunta"]
  p4["Escanear: Escanea el contenedor del pedido"]
  comando[["Manda pick.confirm"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» de «locationCode» al contenedor «containerCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 -.->|"no coincide: aviso y vuelve a escanear"| p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-cluster).

</details>

<details>
<summary>Pantallas de "Surtí de más" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Surtí de más"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿la tarea trae lot code?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad que tomaste · se captura dos veces"]
  p4["Elegir: ¿Confirmas que tomaste de más?"]
  comando[["Manda pick.confirm"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» de «locationCode» (de más, confirmado)."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-over).

</details>

<details>
<summary>Pantallas de "Ubicación vacía" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Ubicación vacía"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación vacía"]
  d1{"¿Tocó 'Más datos'?"}
  p1["Escribir: Comentario · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda pick.location_empty"]]
  fin(["Aviso verde: Ubicación «locationCode» reportada vacía."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> comando
  d1 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-empty).

</details>

<details>
<summary>Pantallas de "Artículo dañado" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Artículo dañado"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación"]
  p1["Escanear: Escanea el artículo dañado"]
  p2["Capturar número: Piezas dañadas"]
  p3["Escribir: Qué daño tiene"]
  comando[["Manda pick.damaged"]]
  fin(["Aviso verde: Reportadas «damagedQty» de «sku» dañadas en «locationCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-damaged).

</details>

<details>
<summary>Pantallas de "Surtir de otra ubicación" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Surtir de otra ubicación"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación de donde tomas"]
  p1["Escanear: Escanea el artículo"]
  p2["Capturar número: Cantidad · si la tarea pide 1, no se pregunta"]
  p3["Escribir: Motivo"]
  comando[["Manda pick.from_alternate"]]
  fin(["Aviso verde: Surtidas «qty» de «sku» desde «locationCode» (ubicación alterna)."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> p2
  p2 --> p3
  p3 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-alternate).

</details>

<details>
<summary>Pantallas de "Sustituir artículo" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Sustituir artículo"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación del sustituto"]
  p1["Escanear: Escanea el sustituto"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad del sustituto"]
  p4["Escribir: Motivo"]
  comando[["Manda pick.substitute"]]
  fin(["Aviso verde: Sustituido: «qty» de «sku» desde «locationCode»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-substitute).

</details>

<details>
<summary>Pantallas de "Deshacer surtido" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Deshacer surtido"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Capturar número: Cantidad que regresas a la ubicación · se captura dos veces"]
  p1["Escribir: Qué pasó"]
  comando[["Manda pick.undo"]]
  fin(["Aviso verde: Regresadas «qty» de «task.sku» a «task.from_location»."])
  salida(["Salir al menú"])
  x0>"Reportar faltante (pick.short)"]
  inicio --> tarea
  tarea --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-pick-undo).

</details>
<!-- rf-diagrama-surtir:fin -->

### 7.6 Reabastecer

```mermaid
flowchart LR
  A(["Reabastecer"]) --> B["Tomar una tarea"]
  B --> C{"¿Está lo de la tarea<br/>en la reserva?"}
  C -->|sí| D["Escanear la ubicación de surtido"]
  D --> E(["Reabastecido; siguiente tarea"])
  C -->|no o menos| F["Origen sin saldo:<br/>cuántas encontraste"]
  F --> G(["Mueve lo que hay, pide conteo<br/>del origen y busca otro"])
```

El supervisor (o el sistema) crea tareas para bajar mercancía de la reserva a
la ubicación de surtido.

1. Toca **Reabastecer** y toma una tarea.
2. *Escanea la ubicación de surtido* (la destino).
3. Sale *Reabastecido … en …* y la siguiente tarea queda tomada.

Si al llegar a la reserva no está lo que dice la tarea, toca **Origen sin
saldo** y escribe cuántas piezas encontraste: se mueve lo que hay, se pide
conteo del origen y se busca otro origen.

<!-- rf-diagrama-reabastecer:inicio -->
<details>
<summary>Pantallas de "Reabastecer" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Reabastecer"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea la ubicación de surtido"]
  comando[["Manda replenish.confirm"]]
  fin(["Aviso verde: Reabastecido «task.sku» en «toLocationCode»: «result.qty o task.qty» pzas."])
  salida(["Salir al menú"])
  x0>"Origen sin saldo (replenish.short)"]
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p0
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
  p0 -.->|"botón"| x0
  x0 -.-> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-replenish).

</details>
<!-- rf-diagrama-reabastecer:fin -->

### 7.7 Contar

```mermaid
flowchart TD
  A(["Contar"]) --> B["Tomar una tarea: una ubicación"]
  B --> C["Escanear el artículo"]
  C --> D["Lote, si aplica"]
  D --> E["Cantidad contada"]
  E --> F{"¿Hay más artículos?"}
  F -->|sí| C
  F -->|no| G["Terminar conteo"]
  B -.->|ubicación vacía| Z["Escanear el artículo de<br/>la tarjeta y capturar 0"]
  Z --> G
  G --> H{"¿Diferencia con el sistema?"}
  H -->|ninguna| I(["Cuadra"])
  H -->|grande, primer conteo| J["Reconteo por otra persona"]
  J --> B
  H -->|chica o ya es reconteo| K(["Diferencias por aprobar:<br/>el supervisor aplica o rechaza, 8.5"])
```

Los conteos son **ciegos**: no ves cuánto dice el sistema, para que cuentes de
verdad.

1. Toca **Contar** y toma una tarea (una ubicación).
2. Por cada artículo que encuentres en esa ubicación:
   1. *Escanea el artículo*.
   2. *Lote*: solo si el artículo se controla por lote.
   3. *Cantidad contada*.
   4. La línea se guarda y vuelve a *Escanea el artículo*.
3. Cuando termines la ubicación, toca **Terminar conteo (N líneas)**. Sale
   *Conteo de … enviado: N líneas.* y la siguiente ubicación queda tomada.

| Computadora | Celular |
|---|---|
| ![Contar: tareas de conteo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-contar.png?raw=true) | ![Contar en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true) |

> [!IMPORTANT]
> Un artículo que está en la ubicación y no escaneas cuenta como **cero**. Si
> la ubicación está vacía, el botón **Terminar conteo** no se activa sin
> líneas: escanea el artículo que muestra la tarjeta y captura `0`. Si la
> tarjeta no dice artículo, avisa a tu supervisor.

Si la tarjeta dice **Reconteo**, alguien ya contó y hubo diferencia grande:
el sistema pide que otra persona cuente de nuevo. Si tu almacén usa conteo
con cantidad a la vista, verás *Sistema: ALI-ATUN lote … · 96*.

<!-- rf-diagrama-contar:inicio -->
<details>
<summary>Pantallas de "Contar" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Contar"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea el artículo"]
  d1{"¿el artículo maneja lote?"}
  p1["Escanear: Lote · se puede saltar"]
  p2["Capturar número: Cantidad contada"]
  comando[["Terminar: manda count.submit con todas las líneas"]]
  fin(["Aviso verde: Conteo de «task.from_location o task.to_location» enviado: «lineCount» líneas."])
  salida(["Salir al menú"])
  inicio --> tarea
  tarea --> p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 -.->|"otra línea"| p0
  p2 -->|"Terminar"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-count).

</details>
<!-- rf-diagrama-contar:fin -->

### 7.8 Mover

```mermaid
flowchart LR
  A(["Mover"]) --> B["Ubicación origen"]
  B --> C["Artículo o GS1-128"]
  C --> D["Lote, si aplica"]
  D --> E["Cantidad"]
  E --> F["Ubicación destino"]
  F --> G{"¿Se puede?"}
  G -->|parte reservada<br/>a un pedido| H["Solo deja mover lo libre"]
  H --> E
  G -->|el destino no sirve| I["Aviso rojo con el motivo"]
  I --> F
  G -->|sí| J(["Movidas"])
```

Para mover mercancía suelta de una ubicación a otra.

1. Toca **Mover**.
2. *Escanea la ubicación origen*.
3. *Escanea el artículo* (o su etiqueta GS1-128: llena lote y cantidad).
4. *Lote*: solo si el artículo se controla por lote.
5. *Cantidad*.
6. *Escanea la ubicación destino*.
7. Sale *Movidas 12 pzas de … de A-01-01 a B-02-03.*

| Computadora | Celular |
|---|---|
| ![Mover: primer paso](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/rf-mover.png?raw=true) | ![Mover en celular, a mitad del flujo](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true) |

Si algo de esa ubicación está reservado para un pedido, el sistema solo te
deja mover lo libre.

<!-- rf-diagrama-mover:inicio -->
<details>
<summary>Pantallas de "Mover" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Mover"])
  p0["Escanear: Escanea la ubicación origen"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  p3["Capturar número: Cantidad"]
  p4["Escanear: Escanea la ubicación destino"]
  comando[["Manda inventory.move"]]
  fin(["Aviso verde: Movidas «result.qty o qty» pzas de «sku» lote «lotCode» de «fromLocationCode» a «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-move).

</details>
<!-- rf-diagrama-mover:fin -->

### 7.9 Tarimas, cajas y LPN

```mermaid
flowchart TD
  A(["Armar tarima"]) --> B["Ubicación, etiqueta y tipo de tarima"]
  B --> C["Artículo o caja, lote y<br/>cantidad dos veces"]
  C --> D{"¿Cabe en TI × HI,<br/>altura y peso?"}
  D -->|no| E["Aviso: qué límite y de quién"]
  E --> C
  D -->|sí| F{"¿Más?"}
  F -->|sí| C
  F -->|no| G["Cerrar tarima: altura y peso"]
  G --> H{"¿Dentro del límite?"}
  H -->|no| I["Quitar una cama o cambiar<br/>el tipo de tarima"]
  I --> G
  H -->|sí| J(["Tarima cerrada"])
  J --> K["Mover tarima completa"]
  K -->|algo reservado| L["No la mueve: dice qué pedido"]
  J -.->|Desarmar con motivo| M(["Cajas sueltas; la etiqueta<br/>ya no se usa"])
```

Cada tarima, caja o tote con etiqueta es un **LPN**. Un LPN puede traer otros
adentro: una tarima (LPN padre) con cajas (LPN hijos o sub-LPN), y cada una con
su **detalle**: artículo, lote y cantidad.

```mermaid
flowchart TD
  T["Tarima LPN-000123<br/>(GMA 48 x 40 in)"] --> C1["Caja LPN-000124"]
  T --> C2["Caja LPN-000125"]
  T --> S["Suelto en la tarima:<br/>ALI-ARROZ-1K lote L1 · 40 pzas"]
  C1 --> D1["ALI-ATUN lote L7 · 48 pzas"]
  C2 --> D2["ALI-ATUN lote L7 · 48 pzas"]
```

| Tarjeta | Pasos | Qué revisa el sistema |
|---|---|---|
| **Armar tarima** | Ubicación donde armas → etiqueta de la tarima (vacío = nueva) → *Tipo de tarima (GMA-48X40, EUR-1200X800…)*, opcional y detrás de **Más datos** → artículo **o su caja** → lote → cantidad (se pide **dos veces**). Si escaneaste la caja, la cantidad va en cajas. | Que no pases las cajas por cama × camas (TI × HI), la altura ni el peso. |
| **Caja a tarima** | Tarima → cada caja que subes. | No se mete una tarima en una caja, ni una caja de otro dueño, ni a una tarima cerrada. |
| **Mover tarima completa** | Tarima → ubicación destino. | Si algo está reservado para un pedido, te dice cuál y no la mueve. |
| **Cerrar tarima** | Tarima → altura medida (cm) → peso de báscula (kg), si los tienes. Los dos están detrás de **Más datos**: tócalo antes de escanear la tarima. | Si se pasa del límite del almacén, del tipo de tarima o del cliente, dice cuál y de quién es. |
| **Desarmar tarima** | Tarima → motivo. | Las cajas quedan sueltas, la mercancía en la ubicación y la etiqueta ya no se usa. |

La pantalla **Contenedores** muestra el árbol de un LPN con sus piezas, peso y
altura calculados, su historia, y la calculadora **Armar tarima: patrón TI × HI**.

![Contenedores: árbol de un LPN y calculadora de tarima](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/contenedores.png?raw=true)

> [!TIP]
> Medidas de referencia que suelen dar de alta: tarima americana GMA de
> 48 × 40 pulgadas (121.9 × 101.6 cm) y europea de 120 × 80 cm. El límite de
> altura y peso lo pone tu almacén según su rack.

<!-- rf-diagrama-tarimas:inicio -->
<details>
<summary>Pantallas de "Armar tarima" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Armar tarima"])
  p0["Escanear: Escanea la ubicación donde armas"]
  p1["Escanear: Escanea la etiqueta de la tarima (vacío = nueva) · se puede saltar"]
  d2{"¿Tocó 'Más datos'?"}
  p2["Escribir: Tipo de tarima (GMA-48X40, EUR-1200X800…) · se puede saltar · detrás de 'Más datos'"]
  p3["Escanear: Escanea el artículo o su caja"]
  d4{"¿el artículo maneja lote?"}
  p4["Escanear: Lote · se puede saltar"]
  p5["Capturar número: Cantidad (en la unidad escaneada) · se captura dos veces"]
  comando[["Manda lpn.build"]]
  fin(["Aviso verde: Agregadas «qty» de «sku» a la tarima «lpnCode o result.lpnCode o result.code»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> p3
  d2 -->|"no"| p3
  p3 --> d4
  d4 -->|"sí"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p5
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-lpn-build).

</details>

<details>
<summary>Pantallas de "Caja a tarima" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Caja a tarima"])
  p0["Escanear: Escanea la tarima"]
  p1["Escanear: Escanea la caja que subes"]
  comando[["Manda lpn.nest"]]
  fin(["Aviso verde: Caja «lpnCode» subida a la tarima «parentLpnCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-lpn-nest).

</details>

<details>
<summary>Pantallas de "Mover tarima completa" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Mover tarima completa"])
  p0["Escanear: Escanea la tarima (LPN)"]
  p1["Escanear: Escanea la ubicación destino"]
  comando[["Manda lpn.move"]]
  fin(["Aviso verde: Tarima «lpnCode» movida a «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-lpn-move).

</details>

<details>
<summary>Pantallas de "Cerrar tarima" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Cerrar tarima"])
  p0["Escanear: Escanea la tarima"]
  d1{"¿Tocó 'Más datos'?"}
  p1["Capturar número: Altura medida (cm), si la mediste · se puede saltar · detrás de 'Más datos'"]
  d2{"¿Tocó 'Más datos'?"}
  p2["Capturar número: Peso de báscula (kg), si la pesaste · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda lpn.close"]]
  fin(["Aviso verde: Tarima «lpnCode» cerrada."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> d2
  d1 -->|"no"| d2
  d2 -->|"sí"| p2
  p2 --> comando
  d2 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-lpn-close).

</details>

<details>
<summary>Pantallas de "Desarmar tarima" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Desarmar tarima"])
  p0["Escanear: Escanea la tarima que desarmas"]
  p1["Escribir: Motivo"]
  comando[["Manda lpn.dismantle"]]
  fin(["Aviso verde: Tarima «lpnCode» desarmada."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p1
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-lpn-dismantle).

</details>
<!-- rf-diagrama-tarimas:fin -->

### 7.10 Empacar

```mermaid
flowchart TD
  A(["Empaque: pedido surtido"]) --> B["Sugerir cajas, opcional"]
  B --> C["Abrir caja o tarima"]
  C --> D["Escanear artículo y cantidad"]
  D --> E{"¿Está surtido para este<br/>pedido y sin empacar?"}
  E -->|no| F["Aviso: no está surtido<br/>o ya está empacado"]
  F --> D
  E -->|sí| G{"¿Más en esta caja?"}
  G -->|sí| D
  G -->|no| H["Peso: báscula o a mano"]
  H --> I{"¿El peso cuadra?"}
  I -->|no| J["Aviso: revisa el contenido"]
  I -->|sí| K["Cerrar caja e imprimir etiqueta"]
  J --> K
  K --> L{"¿Otra caja?"}
  L -->|sí| C
  L -->|no| M["Terminar pedido"]
  M --> N{"¿Todo lo surtido está<br/>en cajas cerradas?"}
  N -->|no| O["Dice qué falta o sobra"]
  O --> C
  N -->|sí| P(["Pedido empacado"])
```

En la pantalla **Empaque** (no en la tarjeta RF):

1. Toca el pedido surtido en la lista (*No hay pedidos surtidos por empacar.*
   si no hay).
2. Opcional: **Sugerir cajas** (te dice qué cajas del catálogo usar por
   volumen y peso) o **Lista de empaque**.
3. Toca **Abrir caja** (o **Abrir tarima** si el pedido sale en tarima).
4. *Escanea el artículo* → *Cantidad de …* (viene 1) → Enter. Repite por cada
   artículo.
5. Si hay báscula conectada (arriba dice *Báscula: … kg*), pon la caja
   encima: al cerrar se toma su peso, solo si está estable. También puedes
   escribirlo en **Peso de la caja** o tocar **Usar peso de la báscula**. Si
   el peso no cuadra con lo esperado, aparece un aviso para revisar el
   contenido.
   Toca **Cerrar caja**. Aparece *Etiqueta lista*: escribe el **Código de
   impresora** y toca **Imprimir**, o descarga la etiqueta.
6. **Otra caja** si el pedido lleva más; **Volver al pedido** si ya terminaste.
7. Toca **Terminar pedido**: el sistema verifica a ciegas que todo lo surtido
   esté en cajas cerradas.

> **Idioma de las etiquetas.** El texto fijo de una etiqueta impresa sale en el
> idioma de la instalación, no en el que elegiste. La letra de fábrica de las
> impresoras Zebra no trae chino ni japonés, y el sistema siempre usa esa letra:
> en una instalación en chino o japonés el texto fijo sale en inglés, y un dato
> escrito con caracteres chinos o japoneses (almacén, cliente, dirección) se
> imprime en blanco o con cuadros, aunque la vista previa en pantalla se vea
> bien. Imprime una etiqueta de prueba antes de usar datos con esos caracteres.

![Empaque](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/empaque.png?raw=true)

Mensajes típicos: *ALI-ATUN no está surtido para este pedido (o ya está todo
empacado).*, *Solo hay 4 de ALI-ATUN surtidos sin empacar.*, *El empaque no
cuadra con lo surtido…* (dice qué falta o sobra) y, si tu almacén empaca pieza
por pieza, *Empaque pieza por pieza: escanea cada pieza, sin capturar cantidad.*

### 7.11 Cargar camión

```mermaid
flowchart TD
  A(["Cargar camión"]) --> B["Escanear la carga"]
  B --> C["Escanear el andén"]
  C --> C1{"¿Es el andén de la carga?"}
  C1 -->|no| C2["Aviso: la carga está en otro andén"]
  C1 -->|sí| D["Escanear caja o tarima"]
  D --> E{"¿Se puede subir?"}
  E -->|es de otra carga| X1["No lo subas: dice<br/>de qué carga y parada"]
  E -->|ya está arriba| X2["No lo escanees dos veces"]
  E -->|sigue abierto| X3["Ciérralo en empaque"]
  E -->|fuera del orden<br/>de paradas| X4["Bloquea o solo avisa,<br/>según tu almacén"]
  E -->|sí| F["Hecho"]
  F --> G{"¿Más?"}
  G -->|sí| D
  G -->|no| H(["Avisar al supervisor:<br/>cierra con sello, 8.7"])
```

1. Toca **Cargar camión**.
2. *Escanea la carga* (el número que te dio el supervisor).
3. *Escanea el andén*.
4. *Escanea la caja o tarima que subes*, una por una. Cada escaneo es
   **Hecho.**
5. Al terminar, avisa al supervisor para que cierre la carga con el sello.

El sistema rechaza lo que no va: *El contenedor … es de la carga … (parada 2):
no lo subas a este camión.*, *… ya está arriba de este camión… No lo escanees
dos veces.*, *… sigue abierto: ciérralo en empaque antes de subirlo.*, *Estás
en el andén …, pero la carga … está en otro andén.*

Orden de carga: lo que se entrega al último va hasta adentro del camión, así
que se sube **primero**; lo de la primera parada queda cerca de la puerta. Si
tu almacén lo tiene en "bloquear", subir fuera de orden sale en rojo: *Secuencia
invertida: la parada 3 se entrega después y todavía tiene 2 pendiente(s); eso
va hasta adentro, súbelo primero.* Con el valor de fábrica ("avisar") el aviso
queda registrado en la carga para el supervisor.

<!-- rf-diagrama-cargar:inicio -->
<details>
<summary>Pantallas de "Cargar camión" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Cargar camión"])
  previo0["Escanea la carga"]
  previo1["Escanea el andén"]
  previo_cmd[["Abre con load.start (una vez)"]]
  p0["Escanear: Escanea la caja o tarima que subes"]
  comando[["Manda load.scan"]]
  fin(["Aviso verde: Subido «containerCode» a la carga."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p0
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-load).

</details>
<!-- rf-diagrama-cargar:fin -->

### 7.12 Devoluciones de clientes

```mermaid
flowchart TD
  A(["Recibir devolución"]) --> B["Mesa de devoluciones y RMA"]
  B --> C["Por pieza: artículo, cantidad,<br/>lote, serie y cómo llegó"]
  C --> D["Cerrar recepción"]
  D --> E["Todo queda en cuarentena"]
  E --> F(["Inspeccionar devolución"])
  F --> G{"Destino"}
  G --> H["Reacomodar a disponible"]
  G --> I["Reacondicionar"]
  G --> J["Devolver a proveedor"]
  G --> K["Dejar en cuarentena"]
  H -.->|dañada, vencida o<br/>serie desconocida| X["No puede volver<br/>a disponible"]
```

**Recibir devolución**: *Escanea la mesa de devoluciones* → *Escanea la RMA*
(si hay) → por cada pieza: artículo, cantidad, lote, caducidad, serie,
*¿Cómo llegó?* (**Buen estado**, **Abierto**, **Dañado**) y nota → al
terminar, **Cerrar recepción**. Todo queda en cuarentena hasta inspeccionarlo.

**Inspeccionar devolución**: RMA → artículo → lote → serie → cantidad →
*Destino* (**Reacomodar**, **Reacondicionar**, **Devolver a proveedor**,
**Cuarentena**) → ubicación destino si regresa a disponible → motivo. Una pieza
dañada, vencida o con serie desconocida no puede volver a disponible.

<!-- rf-diagrama-devoluciones:inicio -->
<details>
<summary>Pantallas de "Recibir devolución" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Recibir devolución"])
  previo0["Escanea la mesa de devoluciones"]
  previo1["Escanea la RMA (se puede saltar)"]
  previo_cmd[["Abre con rma.receive_open (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  p1["Capturar número: Cantidad · sugerido: 1"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  d3{"¿el artículo maneja caducidad?"}
  p3["Capturar fecha: Caducidad · se puede saltar"]
  d4{"¿el artículo maneja serie?"}
  p4["Escanear: Serie · se puede saltar"]
  p5["Elegir: ¿Cómo llegó? · sugerido: good"]
  d6{"¿Tocó 'Más datos'?"}
  p6["Escribir: Nota · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda rma.receive_line"]]
  fin(["Aviso verde: Recibidas «qty» de «sku» en la devolución («condition»)."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo1
  previo1 --> previo_cmd
  previo_cmd --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sí"| p4
  p4 --> p5
  d4 -->|"no"| p5
  p5 --> d6
  d6 -->|"sí"| p6
  p6 --> comando
  d6 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p6
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-return-receive).

</details>

<details>
<summary>Pantallas de "Inspeccionar devolución" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Inspeccionar devolución"])
  p0["Escanear: Escanea la RMA"]
  p1["Escanear: Escanea el artículo"]
  d2{"¿el artículo maneja lote?"}
  p2["Escanear: Lote · se puede saltar"]
  d3{"¿el artículo maneja serie?"}
  p3["Escanear: Serie · se puede saltar"]
  p4["Capturar número: Cantidad · sugerido: 1"]
  p5["Elegir: Destino"]
  d6{"¿disposition es restock?"}
  p6["Escanear: Ubicación destino (si regresa a disponible) · se puede saltar"]
  d7{"¿Tocó 'Más datos'?"}
  p7["Escribir: Motivo · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda rma.inspect"]]
  fin(["Aviso verde: Devolución «rmaNumber»: «qty» de «sku» a «disposition»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> p5
  p5 --> d6
  d6 -->|"sí"| p6
  p6 --> d7
  d6 -->|"no"| d7
  d7 -->|"sí"| p7
  p7 --> comando
  d7 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p7
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-return-inspect).

</details>
<!-- rf-diagrama-devoluciones:fin -->

### 7.13 Recibir un traspaso de otro almacén

```mermaid
flowchart LR
  A(["Recibir traspaso"]) --> B["Número del traspaso"]
  B --> C["Artículo, lote y cantidad"]
  C --> D["Dónde lo dejas"]
  D --> E{"Estado"}
  E -->|bueno| F["Disponible"]
  E -->|dañado| G["Dañado"]
  F --> H{"¿Más artículos?"}
  G --> H
  H -->|sí| C
  H -->|no| I(["Lo que no llegó lo cierra el<br/>supervisor: perdido o regresa"])
```

1. **Recibir traspaso** → *Escanea el número del traspaso*.
2. Por cada artículo: artículo, lote, cantidad, *Escanea dónde lo dejas*,
   *Estado: bueno o dañado* (viene "bueno"). El estado está detrás de **Más
   datos**: si algo llegó dañado, tócalo antes de escanear dónde lo dejas.

<!-- rf-diagrama-traspaso:inicio -->
<details>
<summary>Pantallas de "Recibir traspaso" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Recibir traspaso"])
  previo0["Escanea el número del traspaso"]
  previo_cmd[["Abre con inventory.transfer_receipt_start (una vez)"]]
  p0["Escanear: Escanea el artículo"]
  d1{"¿el artículo maneja lote?"}
  p1["Escanear: Lote · se puede saltar"]
  p2["Capturar número: Cantidad · sugerido: 1"]
  p3["Escanear: Escanea dónde lo dejas"]
  d4{"¿Tocó 'Más datos'?"}
  p4["Escribir: Estado: bueno o dañado · se puede saltar · detrás de 'Más datos' · sugerido: bueno"]
  comando[["Manda inventory.transfer_receive"]]
  fin(["Aviso verde: Recibidas «qty» de «sku» lote «lotCode» del traspaso en «toLocationCode»."])
  salida(["Salir al menú"])
  inicio --> previo0
  previo0 --> previo_cmd
  previo_cmd --> p0
  p0 --> d1
  d1 -->|"sí"| p1
  p1 --> p2
  d1 -->|"no"| p2
  p2 --> p3
  p3 --> d4
  d4 -->|"sí"| p4
  p4 --> comando
  d4 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-transfer-receive).

</details>
<!-- rf-diagrama-traspaso:fin -->

### 7.14 Kits y armado

```mermaid
flowchart LR
  S(["El supervisor crea la orden<br/>en Trabajo VAS"]) --> A["Llevar componentes: orden,<br/>origen, componente, lote, cantidad"]
  A --> B["Armar kit: orden, kits<br/>armados y lote del kit"]
  B --> C(["Kits en inventario"])
```

**Llevar componentes**: orden de armado → origen → componente → lote →
cantidad. **Armar kit**: orden de armado → *Kits armados* → lote del kit.
El supervisor crea las órdenes en **Trabajo VAS**.

<!-- rf-diagrama-kits:inicio -->
<details>
<summary>Pantallas de "Llevar componentes" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Llevar componentes"])
  p0["Escanear: Escanea la orden de armado"]
  p1["Escanear: Escanea la ubicación origen"]
  p2["Escanear: Escanea el componente"]
  d3{"¿el artículo maneja lote?"}
  p3["Escanear: Lote · se puede saltar"]
  p4["Capturar número: Cantidad"]
  comando[["Manda kit.stage"]]
  fin(["Aviso verde: Llevadas «qty» de «sku» a la orden «woNumber»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> d3
  d3 -->|"sí"| p3
  p3 --> p4
  d3 -->|"no"| p4
  p4 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p4
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-kit-stage).

</details>

<details>
<summary>Pantallas de "Armar kit" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Armar kit"])
  p0["Escanear: Escanea la orden de armado"]
  p1["Capturar número: Kits armados · sugerido: 1"]
  p2["Escanear: Lote del kit · se puede saltar"]
  comando[["Manda kit.build"]]
  fin(["Aviso verde: Armados «qty» kits de la orden «woNumber»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p2
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-kit-build).

</details>
<!-- rf-diagrama-kits:fin -->

### 7.15 Tiempo indirecto (labor)

```mermaid
flowchart LR
  A(["Labor → Mi tiempo indirecto"]) --> B["Motivo"]
  B --> C["Empezar"]
  C --> D["Al volver: Terminar"]
  D --> E(["Cuenta en tu rendimiento"])
  D -.->|se registró mal| F(["El supervisor lo anula"])
```

Cuando no estás en una tarea del sistema (junta, limpieza, espera,
capacitación, mantenimiento, descanso), regístralo para que tu productividad
se mida bien: **Labor → Mi tiempo indirecto**, elige el motivo, **Empezar** y,
al volver, **Terminar**. En **Mi rendimiento de hoy** ves tus tareas y tiempos.

---

## 8. Supervisión: tareas del día

### 8.1 Arranque de turno (lista rápida)

```mermaid
flowchart LR
  P["Patio"] --> R["Recepción"] --> AP["Aprobaciones"] --> C["Conteos del día ABC"] --> O["Olas del turno"] --> T["Tareas atoradas"]
```

1. **Patio**: qué hay en caseta, qué puertas están libres, alertas urgentes.
2. **Recepción**: recepciones abiertas, discrepancias e inspecciones pendientes.
3. **Aprobaciones**: lo que tu equipo dejó esperando.
4. **Conteos y control → Conteos**: genera los **Conteos del día (programa ABC)**.
5. **Olas**: planea y libera las del turno.
6. **Tareas**: quién tiene qué y qué está atorado.

### 8.2 Tablero de recepción

```mermaid
flowchart TD
  A(["Recepción abierta"]) --> B["Vista previa del acomodo"]
  B --> C{"¿Destinos bien?"}
  C -->|no| D["Cambiar destino"]
  D --> C
  C -->|sí| E["Liberar acomodo"]
  A --> F["Cerrar recibo"]
  F --> G{"¿Hubo diferencias?"}
  G -->|no| H(["Cerrado"])
  G -->|sí| I["Discrepancias e investigaciones"]
  I -->|artículo desconocido| J(["Identificar o Devolver"])
  I -->|faltante, sobrante, dañado…| K(["Atendida: escribir qué se hizo"])
  A -.->|el documento espera<br/>otra entrega| L(["Cerrar con faltante y motivo"])
  A -.->|inspección pendiente| M(["Calidad: sección 10"])
```

![Recepción: tablero del supervisor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true)

Arriba están los indicadores: **Recepciones abiertas**, **Documentos
pendientes**, **Discrepancias abiertas**, **Inspecciones pendientes** y
**Acomodos pendientes**. Abajo, cinco bloques:

| Bloque | Qué haces |
|---|---|
| **Recepciones abiertas** | **Acomodo** abre la vista previa del acomodo; **Cerrar** cierra el recibo y anota diferencias. |
| **Documentos pendientes** | Avisos y órdenes que esperan otra entrega. **Vista previa**, o **Cerrar con faltante** (te pide el motivo, por ejemplo *El proveedor no enviará lo pendiente*). |
| **Acomodo de …** (vista previa) | Revisa cada destino; cambia la **Ubicación destino** y toca **Cambiar destino**; al final **Liberar acomodo**. |
| **Discrepancias e investigaciones** | Cada tipo con nombre claro: *Faltante*, *Sobrante*, *No venía en el documento*, *Artículo desconocido*, *Dañado*, *Rechazado en andén*, *Código tecleado (no leyó)*, *Llegó tarde*, *Vida útil corta*, *Temperatura*, *Lote distinto al anunciado*… Un artículo desconocido se cierra con **Identificar** (escribe el SKU con el que ya se dio de alta) o **Devolver**; lo demás con **Atendida** (escribe qué se hizo). |
| **Inspecciones de calidad pendientes** | **Aprobar**, **Rechazar** o **Parcial** (ver [sección 10](#10-calidad-e-inspección)). |

En celular:

![Recepción en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/recepcion.png?raw=true)

### 8.3 Pedidos y olas

```mermaid
flowchart TD
  A(["Pedidos abiertos"]) --> C["Planear ola: plantilla, método,<br/>cliente, hora de corte"]
  C --> D["Vista previa"]
  D --> E{"¿Faltantes previstos?"}
  E -->|sí| F["Revisar reabasto o la<br/>decisión ante faltante"]
  F --> G
  E -->|no| G["Planear ola: asigna por<br/>FIFO, FEFO o tu regla"]
  G --> H{"¿Espera reabasto?"}
  H -->|no| I["Liberar: crea las tareas de surtido"]
  H -->|sí| J["Esperar o liberar sin<br/>esperar reabasto"]
  J --> I
  I --> K(["Surtido, empaque y embarque"])
  G -.->|Cancelar con motivo| M(["Lo surtido regresa con<br/>tareas de reacomodo"])
  A -.->|sin olas| N["Liberación continua"]
  N --> I
```

**Pedidos** muestra cada pedido con su estado. Botones por renglón:
**Asignar** (reserva inventario según FIFO, FEFO o la regla de tu almacén) y
**Embarcar** (cuando está surtido o empacado). Arriba hay **Planear ola**
rápido: *Ubicación de preparación*, *Método* (**Por pedido**, **Por lote
(varios pedidos juntos)**, **Por zona**) y **Planear con pedidos abiertos**.

| Computadora | Celular |
|---|---|
| ![Pedidos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/pedidos.png?raw=true) | ![Pedidos en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/pedidos.png?raw=true) |

La pantalla **Olas** da más control:

1. En **Planear una ola** elige una **Plantilla** (o llena los campos):
   *Ubicación de preparación*, *Método* (por pedido, por lote, **Zona en
   relevo**, **Carrito (cluster, un contenedor por pedido)**), *Cliente*,
   *Hora de corte*, *Máximo de pedidos*.
2. Toca **Vista previa**: verás tareas por zona y **Faltantes previstos**. Si
   hay, sale *Hay faltantes previstos: revisa el reabasto o la decisión ante
   faltante antes de liberar.*
3. Toca **Planear ola**.
4. En la lista **Olas**: **Liberar** crea las tareas de surtido. Si la ola
   espera reabasto, **Liberar sin esperar reabasto**. **Detalle** muestra
   tareas por zona, faltantes, excepciones de surtido y pedidos.
5. **Cancelar** una ola pide motivo; lo surtido regresa a su ubicación con
   tareas de reacomodo.

También puedes trabajar sin olas con **Liberación continua (sin ola) →
Liberar siguientes pedidos**, y guardar **Plantillas de ola** (código, nombre,
preparación, método, cliente, hora de corte, pedidos por carrito).

![Olas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true)

### 8.4 Tareas

```mermaid
flowchart LR
  A(["Tarea creada"]) --> B["Abierta"]
  B --> C["Tomada por alguien"]
  C --> D(["Hecha"])
  C -.->|Atrás o fin de turno| B
  B -.->|ya no se va a hacer| E(["Cancelar"])
```

**Tareas** lista el trabajo abierto con tipo, estado, prioridad, origen,
destino, artículo, lote, cantidad, hecho y quién la tiene. Filtra por tipo
(la lista muestra las claves `putaway` acomodo, `pick` surtido, `count`
conteo, `replenish` reabasto, `move` movimiento). **Cancelar** cancela una
tarea que ya no se va a hacer.

| Computadora | Celular |
|---|---|
| ![Tareas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/tareas.png?raw=true) | ![Tareas en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/tareas.png?raw=true) |

### 8.5 Conteos y control de inventario

```mermaid
flowchart TD
  A(["Conteos del día ABC, por evento<br/>o inventario físico"]) --> B["Tareas de conteo a piso"]
  A -.->|inventario físico| F["Ubicaciones congeladas<br/>hasta cerrar"]
  B --> C["Diferencias por aprobar"]
  C --> D{"¿Hay otra explicación?<br/>otra ubicación, error de captura"}
  D -->|sí| E["Rechazar, pedir otro conteo<br/>o corregir: sección 13"]
  D -->|no| G["Aplicar: es un ajuste real"]
  G -->|grande en cantidad o valor| H(["Pide aprobación"])
  G --> I(["Inventario ajustado"])
```

La pantalla **Conteos y control** tiene pestañas:

| Pestaña | Para qué | Botones |
|---|---|---|
| **Conteos** | Programa ABC e inventario físico | **Conteos del día (programa ABC)**, **Buscar conteos por evento**, **Iniciar inventario físico** (congela las ubicaciones: *nadie podrá mover inventario ahí hasta cerrar*), en cada plan **Cerrar** y **Cancelar**. |
| **Diferencias por aprobar** | Lo contado contra el sistema | **Aplicar** (nota "Diferencia de conteo revisada") o **Rechazar** (te pregunta si pedir otro conteo). |
| **Exactitud (IRA)** | Qué tan exacto está el inventario | Solo lectura. |
| **Retenciones** | Detener artículo, lote, dueño o ubicación | **Retener** (motivo de 5 letras o más) y **Liberar** (otra persona). |
| **Traspasos** | Envíos entre almacenes | **Cerrar: perdido**, **Cerrar: regresa**, **Cancelar**. |
| **Reabasto** | Bajar de reserva a surtido | **Generar reabasto**, **Urgente**; **Consolidar ubicaciones medio vacías → Crear tarea**. |

| Computadora | Celular |
|---|---|
| ![Conteos y control](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/control.png?raw=true) | ![Conteos y control en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/control.png?raw=true) |

> [!IMPORTANT]
> Antes de **Aplicar** una diferencia, busca si la mercancía está en otra
> ubicación o si hubo un error de captura. Aplicar una diferencia es un
> **ajuste** (pérdida o hallazgo real). Si fue error humano, **Rechazar** y
> corregir el movimiento (ver [sección 13](#13-corregir-un-error-sin-que-termine-como-faltante)).

### 8.6 Aprobaciones

```mermaid
flowchart TD
  A(["Alguien pide algo que<br/>necesita visto bueno"]) --> B["Queda pendiente en Aprobaciones"]
  B --> C["Leer motivo e impacto"]
  C --> D{"¿Quién aprueba?"}
  D -->|quien lo pidió| X1["No puedes aprobar tu<br/>propia solicitud"]
  D -->|otra persona| E{"¿Es destructiva?"}
  E -->|sí y sin segundo factor| X2["Entra con segundo factor"]
  X2 --> E
  E -->|no, o con segundo factor| F{"Decisión"}
  F -->|Aprobar| G(["Se ejecuta en ese momento"])
  F -->|Rechazar con motivo| H(["No se hace nada"])
```

Aquí llega lo que otra persona pidió y necesita visto bueno: recibir de más,
ajustes grandes, anular una recepción, destruir mercancía, correcciones fuera
de ventana, cierres parciales de carga.

1. Lee el motivo y el **impacto** (cuántas piezas, de qué valor).
2. **Aprobar** (con nota opcional) o **Rechazar** (te pide por qué).
3. Al aprobar, la acción se ejecuta en ese momento.

| Computadora | Celular |
|---|---|
| ![Aprobaciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) | ![Aprobaciones en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/aprobaciones.png?raw=true) |

Si sale *No puedes aprobar tu propia solicitud: tiene que ser otra persona.*,
pásala a otro supervisor. Si sale *Para aprobar una acción destructiva
necesitas haber entrado con segundo factor (MFA)*, activa el segundo factor,
sal y vuelve a entrar.

### 8.7 Andenes y cargas

```mermaid
flowchart TD
  A(["Agendar cita en Andenes"]) -->|andén ocupado a esa hora| A
  A --> B["Crear carga con paradas<br/>en orden de entrega"]
  B --> C["Asignar pedidos a cada parada"]
  C --> D["Cargar camión en piso: 7.11"]
  D --> E["Número de sello → Cerrar carga"]
  E --> F{"¿Sello válido y nuevo?"}
  F -->|no| X1["Formato distinto o sello<br/>ya usado: otro sello"]
  X1 --> E
  F -->|sí| G{"¿Subieron todos<br/>los contenedores?"}
  G -->|no| X2["Cierre parcial con motivo<br/>y aprobación"]
  G -->|sí| H["Embarcar"]
  X2 --> H
  H --> I(["Manifiesto, carta porte y lista de carga"])
  E -.->|Reabrir| R["Rompe el sello: usa uno nuevo"]
```

**Andenes**: elige *Día*, *Andén*, *Tipo*, *Hora*, *Minutos* y *Referencia*
(el aviso o embarque) y toca **Agendar**. El sistema no deja dos camiones a la
misma hora en el mismo andén.

![Andenes](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/andenes.png?raw=true)

**Cargas**:

1. Crea la carga: *Número (vacío = automático)*, *Transportista (código)*,
   *Unidad* (**Caja seca**, **Caja refrigerada**, **Plataforma**,
   **Camioneta**), *Peso máximo (kg)*, *Volumen máximo (m³)*, *Posiciones de
   tarima*, *Sale desde*, *Sale a más tardar* y las **Paradas, una por
   renglón, en orden de entrega (la primera se entrega primero)**. Toca
   **Crear carga**.
2. Abre la carga con **Ver**. Arriba ves **Contenedores arriba**, **Peso**,
   **Posiciones de tarima** y **Pedidos**.
3. **Asignar a la parada**: elige la *Parada* y escribe los *Pedidos
   (separados por coma)*.
4. El cargador sube los contenedores con **Cargar camión** en RF.
5. Escribe el **Número de sello** y toca **Cerrar carga**. Si faltan
   contenedores, solo se cierra con *Motivo de cierre parcial* y aprobación.
6. **Embarcar**. Imprime **Manifiesto**, **Carta porte / BOL** o **Lista de
   carga** con **Imprimir o guardar PDF**.

Otros botones: **Bajar contenedor** (con motivo), **Cambiar andén**,
**Agregar parada**, **Reabrir (rompe el sello)** y **Cancelar carga** (los
pedidos quedan libres para otra).

| Computadora | Celular |
|---|---|
| ![Cargas](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) | ![Cargas en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/cargas.png?raw=true) |

Mensajes del sello: *Captura el número de sello para cerrar la carga.*, *El
sello … no tiene el formato esperado…*, *El sello … ya se usó en la carga …
Un sello no se reutiliza*, *… ya se rompió al reabrir esta carga: usa un
sello nuevo.*

### 8.8 Devoluciones, VAS y kits

```mermaid
flowchart TD
  A(["Autorizar RMA: pedido,<br/>motivo y artículos"]) --> B{"¿Dentro del plazo?"}
  B -->|no| B1["Pide aprobación"]
  B -->|sí| C["Llega y se recibe: 7.12"]
  B1 --> C
  C --> D["Por inspeccionar"]
  D --> E{"Destino"}
  E --> F(["Reacomodar a disponible"])
  E --> G(["Reacondicionar: crea trabajo VAS"])
  E --> H(["Devolver al proveedor → Embarcar"])
  E --> I(["Dejar en cuarentena"])
  E --> J["Destruir"]
  J --> K(["Método, testigo, folio o foto<br/>y aprobación de otra persona"])
```

**Devoluciones**:

1. **Autorizar devolución (RMA)**: *Pedido original*, *Motivo* y *Artículos:
   un renglón por artículo, "SKU, cantidad"*. Fuera del plazo de devolución
   pide aprobación.
2. **Por inspeccionar**: **Inspeccionar** → cantidad, *Destino*
   (**Reacomodar a disponible**, **Reacondicionar (crea trabajo VAS)**,
   **Devolver al proveedor**, **Dejar en cuarentena**, **Destruir (pide
   aprobación y evidencia)**), motivo, ubicación destino → **Guardar decisión**.
   Para destruir pide *Método de destrucción*, *Testigo* y *Folio de acta o foto*.
3. **RMA**: **Cerrar** (aunque falte mercancía) o **Cancelar**.
4. **Devoluciones a proveedor**: **Embarcar**.

![Devoluciones](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/devoluciones.png?raw=true)

**Trabajo VAS**: tareas de **Etiquetar**, **Re-etiquetar**, **Envolver para
regalo** y **Ensamble ligero** con **Iniciar**, **Quedó apta**, **No sirve**,
**Terminar**. **Agregar VAS a un pedido** (pedido, línea, servicio,
instrucciones). **Órdenes de armado y desarmado** de kits.

![Trabajo VAS](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/trabajo-vas.png?raw=true)

### 8.9 Inventario y "¿Qué es este código?"

```mermaid
flowchart LR
  A(["Escribir o escanear un código"]) --> B{"¿Qué es?"}
  B -->|ubicación| C["Qué hay en ella"]
  B -->|artículo| D["Dónde está y cuánto"]
  B -->|LPN| E["Su contenido e historia"]
  B -->|nada| F["No se encontró"]
```

En **Inventario** escribe cualquier código (ubicación, artículo o LPN) en
**¿Qué es este código? (ubicación, artículo o LPN)** y toca **Buscar**. Abajo
está la tabla de saldos con buscador y **Exportar CSV**.

| Computadora | Celular |
|---|---|
| ![Inventario](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | ![Inventario en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/inventario.png?raw=true) |

En celular se cargan los primeros 100 saldos; para lo demás usa el buscador.

### 8.10 Indicadores y labor

**Indicadores** muestra **Pedidos embarcados**, **A tiempo**, **Cumplimiento
(fill rate)**, **Líneas perfectas**, **Exactitud de inventario**, **Andén a
ubicación**, **Pedidos abiertos** y **Tareas abiertas**, más ajustes por tipo,
personas y sugerencias de reubicación.

| Computadora | Celular |
|---|---|
| ![Indicadores](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![Indicadores en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/indicadores.png?raw=true) |

**Labor** muestra el rendimiento **Por persona y turno**, los **Estándares**
(segundos fijos, por unidad y por ubicación para cada tipo de tarea) y el
**Tiempo indirecto** (con **Anular** si se registró mal).

![Labor](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

---

## 9. Caseta y patio

El patio es el espacio entre la caseta de entrada y las puertas del andén.
Ahí se estacionan remolques y contenedores en **cajones**, y el **patiero** los
lleva a la puerta cuando toca cargar o descargar.

```mermaid
flowchart LR
  E[Llega el camión] --> CI[Caseta: entrada]
  CI -->|cita, sello y hora bien| CJ[Cajón asignado]
  CI -->|sin cita o fuera de horario| ES[En espera]
  CI -->|sello distinto o cargado sin sello| RT[Retenido]
  ES -->|supervisor libera| CJ
  RT -->|supervisor revisa y libera| CJ
  CJ -->|tarea del patiero| PU[Puerta del andén]
  PU -->|descarga o carga| CJ
  CJ --> SA[Caseta: salida con sello]
```

### 9.1 Registrar una entrada en caseta (RF)

1. En **Piso (RF)** toca **Caseta**.
2. *Escanea o escribe el número del remolque*.
3. *Transportista* (código), o **Saltar**.
4. *¿Viene cargado o vacío?*: **Cargado** o **Vacío**.
5. *Escanea el sello* (si viene cargado, casi siempre).
6. *Referencia de la cita (ASN o embarque), si hay*.
7. *Placas* y *Nombre del operador*.
8. *Tipo de equipo*: **Remolque**, **Contenedor**, **Tractor** o **Camión**.
9. **Hecho.** El sistema le asigna cajón o lo deja en caseta si no hay lugar
   (*No hay cajón libre: el equipo queda en caseta hasta que se libere uno.*).

Si algo no cuadra, el equipo entra pero queda **en espera** o **retenido**:

| Situación | Resultado |
|---|---|
| *Llegó sin cita.* | En espera, se rechaza o se permite, según tu almacén. |
| *Llegó 45 min tarde a su cita (tolerancia 30 min).* / *Llegó … antes…* / *La cita … es del …, no de hoy* | Igual: según tu almacén. |
| *La cita esperaba el equipo … y llegó …* / *La cita es de otro transportista.* | En espera. |
| *Sello 1234567 distinto al esperado 1234576.* | **Retenido.** No va a puerta ni sale hasta que un supervisor lo revise. |
| *Llegó cargado y sin sello.* | **Retenido** (si tu almacén exige sello). |

> [!WARNING]
> Un sello distinto puede ser un error de captura o una señal de que alguien
> abrió la caja en el camino. No cortes el sello ni descargues: avisa al
> supervisor, que compara contra los documentos y lo libera en **Patio →
> Equipo dentro → Liberar**.

<!-- rf-diagrama-caseta:inicio -->
<details>
<summary>Pantallas de "Caseta" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Caseta"])
  p0["Escanear: Escanea o escribe el número del remolque"]
  p1["Escanear: Transportista · se puede saltar"]
  p2["Elegir: ¿Viene cargado o vacío?"]
  p3["Escanear: Escanea el sello · se puede saltar"]
  p4["Escanear: Referencia de la cita (ASN o embarque), si hay · se puede saltar"]
  p5["Escribir: Placas · se puede saltar"]
  p6["Escribir: Nombre del operador · se puede saltar"]
  p7["Elegir: Tipo de equipo · sugerido: trailer"]
  comando[["Manda yard.check_in"]]
  fin(["Aviso verde: Entrada registrada: «number» («loadState»)."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> p2
  p2 --> p3
  p3 --> p4
  p4 --> p5
  p5 --> p6
  p6 --> p7
  p7 --> comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p7
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-yard-check-in).

</details>
<!-- rf-diagrama-caseta:fin -->

### 9.2 Mover un remolque (patiero)

```mermaid
flowchart LR
  A(["Mover remolque"]) --> B["Tomar un movimiento"]
  B --> C["Escanear el remolque"]
  C --> D["Dónde está"]
  D --> E["Dónde lo dejaste"]
  E --> F{"¿Puerta libre?"}
  F -->|ocupada o bloqueada| G["Rechazado: elige otra"]
  G --> E
  F -->|sí| H{"¿Es el destino de la tarea?"}
  H -->|no| I["Motivo"]
  H -->|sí| J(["Movido"])
  I --> J
```

1. Toca **Mover remolque** y toma un movimiento de la lista.
2. *Escanea el remolque*.
3. *Escanea dónde está (cajón o puerta)*.
4. *Escanea dónde lo dejaste*.
5. *Motivo si no es el destino de la tarea*, o **Saltar**.

El sistema rechaza puertas ocupadas o bloqueadas.

<!-- rf-diagrama-patiero:inicio -->
<details>
<summary>Pantallas de "Mover remolque" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Mover remolque"])
  tarea["Toma la tarea de la lista (o llega sola al terminar la anterior)"]
  p0["Escanear: Escanea el remolque"]
  p1["Escanear: Escanea dónde está (cajón o puerta)"]
  p2["Escanear: Escanea dónde lo dejaste"]
  d3{"¿toCode no es lo que pedía la tarea?"}
  p3["Escribir: Motivo si no es el destino de la tarea · se puede saltar"]
  comando[["Manda yard.move_confirm"]]
  fin(["Aviso verde: Remolque «number» movido a «toCode»."])
  salida(["Salir al menú"])
  inicio --> tarea
  tarea --> p0
  p0 -.->|"no coincide: aviso y vuelve a escanear"| p0
  p0 --> p1
  p1 -.->|"no coincide: aviso y vuelve a escanear"| p1
  p1 --> p2
  p2 -.->|"no coincide: aviso y vuelve a escanear"| p2
  p2 --> d3
  d3 -->|"sí"| p3
  p3 --> comando
  d3 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p3
  comando --> fin
  fin -.->|"siguiente tarea"| tarea
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-yard-move).

</details>
<!-- rf-diagrama-patiero:fin -->

### 9.3 La pantalla Patio

```mermaid
flowchart TD
  A(["Salida: número y sello"]) --> B{"¿Sale cargado?"}
  B -->|no| E(["Salida registrada"])
  B -->|sí| C{"¿Carga cerrada y sello<br/>igual al registrado?"}
  C -->|sí| E
  C -->|no| D["No lo dejes salir: revisa"]
  R(["Equipo en espera o retenido"]) --> L["Supervisor: Liberar con motivo"]
  L --> P["Cajón o puerta"]
```

![Patio: puertas, cajones, alertas y movimientos](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

Arriba: **Equipo en patio**, **Puertas libres**, **Movimientos pendientes** y
**Alertas urgentes**. Luego **Alertas**, **Puertas** (con su estado, si es
refrigerada, su cita), **Áreas del patio** (cajones ocupados) y **En caseta,
sin cajón**. Abajo, los formularios:

- **Entrada**: lo mismo que la tarjeta Caseta → **Registrar entrada**.
- **Pedir movimiento** (supervisión): *Número* y *Destino (puerta, cajón o
  "auto")* → **Crear tarea para el patiero**. Con `auto` el sistema elige la
  puerta libre adecuada.
- **Salida**: *Número*, *Sello* y, si sale cargado con lo que trajo, *Motivo* →
  **Registrar salida**. Un equipo cargado solo sale con su carga cerrada y el
  sello que se lee igual al registrado: si no, *El sello leído … no coincide
  con el registrado …: revisa antes de dejarlo salir.*
- **Bloquear o liberar puerta**: *Puerta*, *Motivo* → **Bloquear** /
  **Liberar** (rampa dañada, limpieza).
- **Movimientos pendientes** con **Cancelar**, y **Equipo dentro** con
  **Liberar** (para equipo en espera o retenido; pide motivo).

![Patio en celular](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/patio.png?raw=true)

---

## 10. Calidad e inspección

Calidad decide qué pasa con lo que quedó **retenido**: mercancía que entró a
cuarentena, que llegó con vida corta o tibia (si tu almacén la retiene en vez
de rechazarla), o devoluciones de clientes.

> [!IMPORTANT]
> Quien recibe no debe ser quien libera. El rol Operación de piso no puede
> dictaminar; dale a Calidad un rol con permiso de inspección (Supervisión o
> un rol "Calidad" hecho en **Roles y permisos**).

### 10.1 Dictaminar una inspección en la pistola

```mermaid
flowchart TD
  A(["Inspeccionar"]) --> B["Escanear la inspección INS-…"]
  B --> C{"¿Ya tiene dictamen o el<br/>acomodo va a la mitad?"}
  C -->|sí| X["Aviso: no se puede dictaminar"]
  C -->|no| D{"Dictamen"}
  D -->|aprobado| E(["Sale de cuarentena con<br/>su tarea de acomodo"])
  D -->|parcial| F["Cantidad aprobada y rechazada:<br/>suman lo inspeccionado"]
  D -->|rechazado| G["Lo rechazado va a: dañado<br/>o devolver a proveedor"]
  F --> G
  G --> H["Motivo obligatorio"]
  H --> I(["Rechazado queda dañado o<br/>listo para devolver"])
  F -.-> E
```

1. Toca **Inspeccionar**.
2. *Escanea la inspección (INS-…)*: la etiqueta o el número que da la recepción.
3. *Dictamen*: botones **Aprobada**, **Rechazada** o **Parcial**.
4. Si es parcial: *Cantidad aprobada* y *Cantidad rechazada* (deben sumar lo
   inspeccionado y ninguna puede ser cero).
5. *Lo rechazado va a*: **Dañado** o **Devolver a proveedor**.
6. *Motivo / nota*: obligatoria si rechazas algo. Está detrás de **Más datos**:
   tócalo antes de elegir el *Dictamen* y la nota sale al final.
7. **Hecho.** Lo aprobado sale de cuarentena con su tarea de acomodo; lo
   rechazado queda como dañado o listo para devolver.

<!-- rf-diagrama-inspeccion:inicio -->
<details>
<summary>Pantallas de "Inspeccionar" paso a paso (generado del motor de la pistola)</summary>

```mermaid
flowchart TD
  inicio(["Toca Inspeccionar"])
  p0["Escanear: Escanea la inspección (INS-…)"]
  p1["Elegir: Dictamen"]
  d2{"¿result es partial?"}
  p2["Capturar número: Cantidad aprobada (si es parcial) · se puede saltar"]
  d3{"¿result es partial?"}
  p3["Capturar número: Cantidad rechazada (si es parcial) · se puede saltar"]
  d4{"¿result es rejected o partial?"}
  p4["Elegir: Lo rechazado va a · se puede saltar"]
  d5{"¿Tocó 'Más datos'?"}
  p5["Escribir: Motivo / nota · se puede saltar · detrás de 'Más datos'"]
  comando[["Manda receipt.inspection_decide"]]
  fin(["Aviso verde: Inspección «inspectionNumber»: «result»."])
  salida(["Salir al menú"])
  inicio --> p0
  p0 --> p1
  p1 --> d2
  d2 -->|"sí"| p2
  p2 --> d3
  d2 -->|"no"| d3
  d3 -->|"sí"| p3
  p3 --> d4
  d3 -->|"no"| d4
  d4 -->|"sí"| p4
  p4 --> d5
  d4 -->|"no"| d5
  d5 -->|"sí"| p5
  p5 --> comando
  d5 -->|"no"| comando
  comando -.->|"el servidor rechaza: aviso rojo y corrige"| p5
  comando --> fin
  fin -.->|"siguiente"| p0
  fin --> salida
```

Detalle de cada pantalla en la [referencia de flujos](../../referencia/flujos-rf.md#flujo-inspect).

</details>
<!-- rf-diagrama-inspeccion:fin -->

### 10.2 Dictaminar desde la computadora

Es el mismo flujo de [10.1](#101-dictaminar-una-inspección-en-la-pistola),
desde **Recepción → Inspecciones de calidad pendientes**.

```mermaid
flowchart LR
  A(["Inspección pendiente"]) --> B{"Botón"}
  B -->|Aprobar| C(["Sale de cuarentena"])
  B -->|Rechazar| D{"¿Se devuelve al proveedor?"}
  D -->|sí| E(["Lista para devolver"])
  D -->|no| F(["Dañado"])
  B -->|Parcial| G(["Cantidades aprobada y rechazada"])
```

En **Recepción → Inspecciones de calidad pendientes**: **Aprobar**,
**Rechazar** (te pregunta *¿Se devuelve al proveedor? (Cancelar = se marca
como dañado)* y el motivo) o **Parcial**.

Mensajes: *La inspección INS-… ya tiene dictamen*, *El acomodo de INS-… va a
la mitad: termínalo antes de dictaminar o devolver.*, *Indica qué se hace con
lo rechazado…*, *Explica el motivo del rechazo en la nota.*

### 10.3 Retener y liberar

```mermaid
flowchart LR
  A(["Retenciones"]) --> B["Tipo: artículo, lote,<br/>dueño o ubicación"]
  B --> C["Código y motivo"]
  C --> D["Retener: deja de asignarse<br/>a pedidos"]
  D --> E{"¿Quién libera?"}
  E -->|quien retuvo| X["No se permite"]
  E -->|otra persona| F(["Liberar con motivo"])
```

Para detener la salida de algo sin moverlo (retiro de lote, sospecha de
contaminación, reclamo del cliente):

1. **Conteos y control → Retenciones**.
2. Elige el tipo: **Artículo**, **Lote**, **Dueño** o **Ubicación**.
3. Escribe el código (y el lote) y el **Motivo**.
4. **Retener**. Lo retenido deja de asignarse a pedidos.
5. Para soltarla: **Liberar** y escribe *¿Por qué se libera?*. Debe hacerlo
   **otra persona** distinta a quien retuvo.

### 10.4 Devoluciones y destrucción

```mermaid
flowchart LR
  A(["Destruir"]) --> B["Método, testigo y<br/>folio de acta o foto"]
  B --> C{"¿Aprueba otra persona?"}
  C -->|sí| D(["Destruido, con evidencia"])
  C -->|no| E(["No se destruye"])
```

La inspección de devoluciones se explica en [8.8](#88-devoluciones-vas-y-kits).
Destruir siempre pide evidencia (método, testigo, folio de acta o foto) y la
aprobación de otra persona.

---

## 11. Auditoría

El rol **Auditoría (solo lectura)** ve todo y no puede cambiar nada.

### 11.1 La bitácora y su cadena

```mermaid
flowchart LR
  A(["Auditoría"]) --> B["Filtrar y exportar"]
  A --> C["Verificar la cadena"]
  C --> D{"¿Íntegra?"}
  D -->|sí| E(["Cadena íntegra"])
  D -->|no| F(["Dice en qué registro se rompió:<br/>avisa a Administración"])
```

**Auditoría** muestra quién hizo qué y cuándo. Cada registro está encadenado
al anterior: si alguien altera el historial, la verificación lo detecta.

1. Entra a **Auditoría**. La tabla muestra los últimos 300 registros: fecha,
   persona, acción, qué se tocó y cómo estaba antes y después.
2. Filtra por persona, acción o fecha con el buscador de la tabla, y baja lo
   que necesites con **Exportar CSV**.
3. Toca **Verificar la cadena**. El resultado dice si la cadena está íntegra
   o en qué registro se rompió.

![Auditoría](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

### 11.2 Qué revisar

| Pregunta | Dónde |
|---|---|
| ¿Cuánto inventario se ajustó y por qué? | **Reportes armables** → fuente *Movimientos de inventario*, filtra por categoría. |
| ¿Cuántas correcciones fueron error humano y no faltante? | El mismo reporte: columna *Es corrección* y categoría `human_error`. |
| ¿Qué tan exacto está el inventario? | **Conteos y control → Exactitud (IRA)** e **Indicadores**. |
| ¿Quién aprobó qué? | **Aprobaciones** y **Auditoría**. |
| ¿Alguien entró a deshoras o falló muchas contraseñas? | **Seguridad → Alertas abiertas**. |
| ¿Qué cambió en las reglas del almacén? | **Ajustes** (cada valor dice de qué nivel salió) y la historia de **Reglas propias**. |

![Reportes armables](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

En **Reportes armables** eliges la fuente, columnas y filtros, ves la
**Vista previa** y bajas **Excel** o **CSV**. Los reportes guardados se
**Abren** con un toque.

---

## 12. Qué hacer en cada excepción de piso

### 12.1 Tabla rápida

Las excepciones de surtido, que son las más comunes, en un solo árbol:

```mermaid
flowchart TD
  A(["Llegas a surtir y algo no cuadra"]) --> B{"¿Qué pasó?"}
  B -->|hay menos| C["Reportar faltante, en la tarea"]
  B -->|no hay nada| D["Tarjeta Ubicación vacía"]
  B -->|tomé de más| E["Tarjeta Surtí de más"]
  B -->|está dañado| F["Tarjeta Artículo dañado"]
  B -->|está en otro hueco| G["Tarjeta Surtir de otra ubicación"]
  B -->|no hay y hay sustituto| H["Tarjeta Sustituir artículo"]
  B -->|surtí por error| I["Tarjeta Deshacer surtido"]
  C --> Z(["El sistema reasigna, pide conteo<br/>y deja todo registrado"])
  D --> Z
  F --> Z
  G --> Z
  E -->|fuera de tolerancia| E1(["Regresa el excedente<br/>a la ubicación"])
  H -->|el cliente no acepta sustitutos| H1(["No se sustituye"])
  I --> I1(["Regresa a su ubicación y<br/>la tarea queda pendiente"])
```

| Pasó esto | Haz esto | Qué hace el sistema |
|---|---|---|
| **Faltante al surtir**: hay menos de lo que pide la tarea | En la tarea, **Reportar faltante** y escribe *¿Cuántas piezas encontraste en …?* | Toma lo que hay, libera lo demás, busca otra ubicación, pide conteo de esa ubicación y, si ya no hay, aplica la decisión ante faltante (embarcar parcial, pendiente o cancelar línea). |
| **Ubicación vacía** | Tarjeta **Ubicación vacía** → misma tarea → escanea la ubicación → comentario. | Crea conteo, reasigna esta y las demás tareas que apuntaban ahí. Solo acepta la ubicación de la tarea. |
| **Sobre-surtido**: tomaste de más | Tarjeta **Surtí de más** → misma tarea → ubicación, artículo, lote, *Cantidad que tomaste* (dos veces) → **si**. | Si tu almacén tiene tolerancia, lo acepta y registra el excedente. Lo que el pedido no lleva lo regresas físicamente a la misma ubicación (en el sistema nunca salió de ahí); solo se queda en el pedido si el cliente acepta recibir de más. Sin tolerancia sale *Solo faltan N por surtir en esta tarea.*; si te pasas de la tolerancia, *…la tolerancia de sobre-surtido es X: regresa el excedente a la ubicación.* En los dos casos regresa lo de más y confirma la cantidad correcta en **Surtir**. |
| **Surtiste por error** (otro pedido, otra cantidad) | Tarjeta **Deshacer surtido** → misma tarea → cantidad que regresas (dos veces) → qué pasó. | Regresa la cantidad a su ubicación con un movimiento de reversa y la tarea queda pendiente. Si ya está empacado, primero sácalo de la caja. |
| **Artículo dañado** en la ubicación | Tarjeta **Artículo dañado** → misma tarea → ubicación, artículo, piezas dañadas, qué daño tiene. | Lo pasa a estado dañado en el mismo lugar (calidad decide) y reasigna de otro inventario. |
| **Lo encontraste en otro hueco** | Tarjeta **Surtir de otra ubicación** → misma tarea → ubicación donde tomas, artículo, cantidad, motivo. | Pasa la reserva a esa ubicación y confirma. |
| **Falta el artículo y hay sustituto** | Tarjeta **Sustituir artículo** → ubicación del sustituto, sustituto, lote, cantidad, motivo. | Solo si el sustituto está registrado y el cliente lo acepta (*El cliente de este pedido no acepta sustitutos.*). |
| **Artículo desconocido** al recibir | Tarjeta **Artículo desconocido**. | Lo retiene y abre investigación. |
| **Llegó dañado** | En **Recibir**: *Cuántas vienen dañadas* y motivo; si no lo aceptas, **Rechazar en andén** con motivo **Dañado**. | Lo dañado entra como dañado, o no entra y queda como reclamo. |
| **Ubicación llena** al acomodar | En la tarea, **Ubicación llena**. | Sugiere otra y lo anota. |
| **La ubicación no sirve** (temperatura, peligroso, mezcla, peso) | Lee el mensaje y busca otra ubicación. | No mueve nada. |
| **Origen sin saldo** en reabasto | En la tarea, **Origen sin saldo**. | Mueve lo que hay, pide conteo, busca otro origen. |
| **Fin de turno a medias** | **Dejar a medias** (acomodo) o **Atrás** (suelta la tarea). | Lo que falta queda libre para otra persona. |
| **El código no lee** | Teclea el código; si dice *Aquí hay que escanear…*, usa la cámara o pide reetiquetar. | En recepción lo anota como *Código tecleado (no leyó)*. |
| **Escaneaste algo distinto a lo esperado** | Vuelve a escanear; si estás seguro, escanéalo otra vez. | El servidor valida y rechaza si no corresponde. |
| **Sello distinto** en caseta | No cortes el sello. Avisa al supervisor. | Retiene el equipo hasta que lo liberen. |
| **Contenedor de otra carga** | No lo subas. | Te dice de qué carga y parada es. |
| **El empaque no cuadra** | Lee qué falta o sobra; abre la caja que corresponde. | No termina el pedido hasta que cuadre. |
| **Diferencia grande en conteo** | Nada: otra persona recontará. | Pide reconteo. |
| **Quedó pendiente de aprobación** | Sigue con lo demás y avisa a tu supervisor. | Espera en **Aprobaciones**. |
| **Una regla de tu almacén pide un dato extra** (por ejemplo un segundo escaneo) | Captura lo que pide la pantalla. | Reenvía con el dato. Esto no funciona sin red. |
| **Tarima pasa la altura o el peso** al cerrarla | Quita una cama o cambia el tipo de tarima. | Dice qué límite y de quién es. |

### 12.2 Sin red y conflicto al sincronizar

```mermaid
flowchart TD
  A(["Se cae la señal"]) --> B["Punto rojo: Sin conexión"]
  B --> C["Sigues con tus tareas guardadas"]
  C --> D["Cada confirmación queda en Sin enviar"]
  D --> E{"¿Volvió la señal?"}
  E -->|no| C
  E -->|sí| F["Se manda solo, sin duplicar"]
  F --> G{"¿Otra persona tomó o<br/>terminó esa tarea?"}
  G -->|no| H(["Aplicado"])
  G -->|sí| I["Conflicto al sincronizar:<br/>el inventario no se movió dos veces"]
  I --> J(["Revisar con el supervisor<br/>y Quitar de la lista"])
  C -.->|abrir recibo nuevo, dato de una<br/>regla propia o aprobar| K["Necesita red: espera la señal"]
```

Si la señal se cae (cámara de frío, fondo del almacén, patio):

1. El punto de arriba se pone rojo: **Sin conexión**.
2. **Sigue trabajando.** Las tareas que ya tenías guardadas se ven con el aviso
   *Sin red: trabajas con tus tareas guardadas a las 10:42. Lo que confirmes
   se manda solo al volver la señal.*
3. Cada confirmación sale amarilla: *Sin señal: quedó guardado y se enviará
   solo al volver la red.*
4. Arriba aparece la nube con el número de pendientes.
5. Al volver la señal, se envía solo y **nunca se duplica**. Si quieres
   forzarlo, ve a **Sin enviar → Reintentar ahora**.

![Sin enviar: lo capturado sin señal](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/pendientes.png?raw=true)

**Conflicto al sincronizar.** Si mientras no tenías señal otra persona tomó o
terminó la misma tarea, al reconectar verás en rojo *Conflicto al
sincronizar. Una confirmación no se aplicó: otra persona ya tomó o terminó esa
tarea. El inventario no se movió dos veces.* con el detalle (artículo y
ubicación).

1. No vuelvas a surtir esa tarea.
2. Revisa con tu supervisor qué pasó con la mercancía que tienes en la mano
   (si la tomaste, va de regreso a la ubicación o se usa **Deshacer surtido**).
3. En **Sin enviar**, toca **Quitar de la lista** en el conflicto.

> [!NOTE]
> Sin red no funcionan los pasos que necesitan revisar algo en el servidor en
> ese momento: abrir un recibo nuevo, el dato extra que pide una regla propia o
> aprobar. Lo demás se guarda y se manda después.

---

## 13. Corregir un error sin que termine como faltante

Un error de captura (escribiste 100 en vez de 10, escaneaste el lote
equivocado, lo dejaste en otra ubicación) **no es un faltante**. Si se ajusta
como pérdida, el inventario cuadra pero los indicadores mienten y alguien
termina pagando una merma que no existió. Por eso el sistema separa:

| Tipo | Cuándo | Cómo queda |
|---|---|---|
| **Corrección** (error humano) | La mercancía física está bien; la captura no. | Se revierte el movimiento original y se registra el correcto. Categoría *error humano*, ligada al movimiento original. |
| **Ajuste** (diferencia real) | Se perdió, se rompió o apareció mercancía. | Ajuste con motivo (merma, daño, hallazgo). Arriba de cierta cantidad o valor pide aprobación. |

### 13.1 Elige la herramienta correcta

| Error | Herramienta | Quién |
|---|---|---|
| Moviste, acomodaste o recibiste mal una cantidad, lote, artículo o ubicación | **Comandos → movement.correct** | Tú, si es tuyo y reciente; si no, pide aprobación. |
| Surtiste de más, de menos o al pedido equivocado | Tarjeta **Deshacer surtido** | Tú (si lo surtiste tú) o un supervisor. |
| Recibiste mal una línea y sigue en el andén | **Comandos → receipt.correct_line** | Supervisión. |
| Capturaste toda una recepción por error | **Comandos → receipt.void** (pide aprobación) | Supervisión. |
| Caducidad o fecha de fabricación mal capturada | **Comandos → inventory.lot_update** | Supervisión. |
| Contaste mal | **Diferencias por aprobar → Rechazar** y pide otro conteo | Supervisión. |
| Metiste algo a la caja equivocada | **pack.remove**, **pack.move** o **pack.unpack** en Comandos | Empaque o supervisión. |
| Subiste un contenedor al camión equivocado | **Cargas → Bajar contenedor** | Supervisión (el cargador también puede con `load.unload_container`). |
| El sistema tiene un remolque en otro cajón | **Comandos → yard.correct_location** | Patio o supervisión. |
| Tarima mal armada | **Desarmar tarima**, o **Comandos → lpn.reopen** / **lpn.unnest** | Piso o supervisión. |

### 13.2 Corregir un movimiento paso a paso

```mermaid
flowchart TD
  A(["Error de captura"]) --> B["Folio del movimiento"]
  B --> C["Comandos → movement.correct:<br/>motivo y dato correcto"]
  C --> D["Ensayar: no guarda"]
  D --> E{"¿El resultado es el esperado?"}
  E -->|no| C
  E -->|sí| F["Ejecutar"]
  F --> G{"¿Es tuyo, de menos de 12 h<br/>y de 50 unidades o menos?"}
  G -->|sí| H(["Hecho: original revertido<br/>y correcto registrado"])
  G -->|no| I["Pendiente de aprobación<br/>por otra persona"]
  I --> H
  F -.->|ya es corrección o<br/>ya se corrigió| X(["Aviso: corrige el original"])
```

Ejemplo: moviste 100 latas de atún de `S-01-01-01` a `S-02-01-01` y en
realidad eran 10.

1. Consigue el **folio del movimiento**. Tu supervisor lo ve en **Reportes
   armables → Movimientos de inventario** (columna *Folio*) filtrando por tu
   usuario, artículo y hora. Si hiciste el movimiento en **Comandos**, el
   folio viene en el resultado (`movementId`).
2. Entra a **Comandos** y escribe `movement.correct` en el buscador.
3. En el formulario:
   - **movementId**: el folio.
   - **reason**: qué pasó, en 5 letras o más ("Capturé 100 en vez de 10").
   - **replacement → qty**: `10` (lo correcto). Si el error fue de destino,
     usa **toLocationCode**; si fue de lote, **lotCode**; si fue de artículo, **sku**.
4. Toca **Ensayar (no guarda)** y revisa que el resultado sea lo que esperas.
5. Toca **Ejecutar**.
6. Si sale **Hecho.**, el movimiento original quedó revertido y el correcto
   registrado. Si sale *Quedó pendiente de aprobación por otra persona.
   Corregir el movimiento 4812 (lo capturó otra persona)*, espera la aprobación.

![Comandos: formulario de un comando con Ensayar y Ejecutar](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

Cuándo pide aprobación (valores de fábrica, tu almacén puede cambiarlos):

- El movimiento lo capturó **otra persona**.
- Pasaron más de **12 horas** (ventana de corrección).
- Son más de **50 unidades**.

Mensajes: *Ese movimiento ya es una corrección; corrige el original.* y *El
movimiento … ya fue corregido.*

> [!WARNING]
> No uses **Ajuste** para arreglar un error de captura, ni **Corrección** para
> esconder una pérdida real. Las dos quedan en la auditoría con quién, cuándo
> y por qué.

---

## 14. Versiones visuales y reglas de tu almacén

**Apariencia.** En **Personalizar** Administración elige un tema o arma el
suyo: nombre y logo, colores, **Tipografía**, **Tamaño de letra**,
**Redondeo** y **Densidad**, para toda la organización o solo para un almacén.
El sistema no deja guardar combinaciones ilegibles (revisa el contraste).

![Personalizar: apariencia y pantallas RF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| Tema | Pensado para | Manual con ese tema |
|---|---|---|
| Grafito | General (este manual) | Este |
| Botica | Farmacia | [farmacia.md](farmacia.md) |
| Glaciar | Cadena fría | [frio.md](frio.md) |
| Pasarela | Moda y e-commerce | [moda.md](moda.md) |
| Taller | Refacciones | [refacciones.md](refacciones.md) |
| Bosque, Océano, Arena, Noche, Obra, Mercado | Otros giros y turnos nocturnos | — |

**Pantallas RF.** En **Personalizar → Pantallas RF** se cambia el orden de los
pasos, los textos, los valores por defecto y qué pasos opcionales se ven, y se
toca **Validar** antes de guardar.

**Reglas.** Lo que cambia entre almacenes (FIFO o FEFO, vida mínima por
cliente, tolerancias, temperatura, qué se guarda junto a qué) se configura en
**Ajustes**, **Reglas de almacenaje** y **Reglas propias**, sin programar. Cómo
crear, probar y activar una regla propia está en el
[manual de reglas propias](../../manual-reglas-propias.md); usuarios, ajustes y
respaldos en el [manual de administración](../../manual-administracion.md).

---

## 15. Cómo pedirle a una IA que adapte este manual o el sistema

Puedes darle este manual (y, si quieres, el de tu nicho más parecido) a una IA
como Claude y pedirle que lo adapte a tu almacén. Funciona mejor si le das
datos concretos y le pides que no invente botones.

Ejemplo de instrucción:

```text
Te paso el manual de usuario estándar de almacen-abierto y el de frigorífico.
Adáptalo para mi almacén: distribuidora de abarrotes y bebidas en Monterrey,
2 andenes, rack selectivo con tarima americana 48x40, una zona de bebidas
alcohólicas con jaula, y envase retornable que regresa de las tiendas.

Reglas:
- Usa exactamente los nombres de botones y mensajes del manual; no inventes
  pantallas. Si algo de mi operación no existe en el manual, márcalo como
  "pendiente de configurar" en una lista al final.
- Cambia los ejemplos por mis productos: Coca-Cola 600 ml (caja de 24),
  agua Ciel 1 L (paquete de 6), Corona lata 355 ml (12 pack).
- Escríbelo para operadores sin formación técnica, con pasos numerados cortos.
- Agrega una sección "Qué cambia en mi almacén" con las reglas que habría que
  dar de alta en Ajustes o Reglas propias (FEFO, vida mínima, zona de
  alcohólicos), explicadas paso a paso.
```

Para adaptar el **sistema** (no solo el manual), pide a la IA que te proponga
los ajustes y reglas propias y pruébalos primero con **Ensayar (no guarda)** o
con la simulación de **Reglas propias** antes de activarlos. El **Asistente**
del menú Análisis también contesta preguntas sobre tus datos (*¿Qué lotes
caducan este mes?*) y, si propone un cambio, solo lo ensaya: tú decides.
El botón **Asistente** de la barra de arriba abre el mismo asistente como chat
en cualquier pantalla: también te guía paso a paso con este manual y te ayuda
a entender un error (ver [el manual del chatbot](../chatbot.md), con una
[guía con capturas de cada función](../chatbot.md#guía-con-capturas-cada-función-paso-a-paso)).
Quien administra cambia los flujos de la pistola y los procesos del sistema
en el [Diseñador](../disenador.md): si ves un cambio en tu pistola, salió de
ahí y se puede regresar.

> [!WARNING]
> No pegues contraseñas, llaves ni datos personales de clientes en una IA
> externa. Para adaptar el manual basta con nombres de productos, medidas y reglas.

---

## 16. Preguntas frecuentes

**¿Puedo borrar un movimiento que hice mal?**
No. Nada se borra. Se corrige con un movimiento que revierte el anterior
([sección 13](#13-corregir-un-error-sin-que-termine-como-faltante)).

**¿Por qué no veo la tarjeta de Recibir (o cualquier otra)?**
Tu rol no la tiene, o no tienes el almacén correcto elegido arriba.

**El sistema dice "Hecho." pero no veo el cambio en Inventario.**
Si estabas sin señal, quedó en **Sin enviar** y se manda al volver la red. Si
quedó pendiente de aprobación, se aplica cuando la aprueben.

**¿Por qué no me deja acomodar en la ubicación que yo quiero?**
Porque rompe una regla (temperatura, capacidad, mezcla, peligroso). El
mensaje dice cuál. Si de verdad quieres otra ubicación válida, captura el motivo.

**¿Qué es mejor, escanear la pieza o la caja?**
Lo que tu almacén haya dado de alta. Si escaneas la caja y la caja está dada de
alta con su factor (por ejemplo `CJA` = 48 latas), la cantidad va en cajas.

**¿Por qué el conteo no me dice cuánto debería haber?**
Porque es ciego: si supieras el número, te inclinarías a "encontrarlo".

**Me tocó un reconteo, ¿hice algo mal?**
No necesariamente. Hubo una diferencia mayor a la tolerancia y otra persona
debe confirmar.

**¿Puedo trabajar con el celular personal?**
Técnicamente sí; si tu empresa lo permite, usa la cámara para escanear.

**¿Cómo cambio el idioma o hago la letra más grande?**
**Mi perfil** para el idioma (se guarda en tu cuenta) y alto contraste. El tamaño de letra lo cambia
Administración en **Personalizar**.

**¿Quién ve lo que hago?**
Tu supervisor ve tus tareas y tiempos, y Auditoría ve todo lo que cambia
datos, con hora y usuario.

---

## 17. Glosario

| Término | Qué significa |
|---|---|
| **ABC** | Clasificación de artículos por importancia (A los que más se mueven o valen). Define cada cuánto se cuentan. |
| **Ajuste** | Cambio de inventario por una diferencia física real (merma, daño, hallazgo). |
| **Andén** | Puerta del almacén donde se carga o descarga un camión. |
| **ASN** | Aviso anticipado de embarque: el proveedor avisa qué manda, cuánto, en qué tarimas y con qué lotes. |
| **Cajón** | Lugar del patio donde se estaciona un remolque. |
| **Carga** | Un camión con sus paradas y los contenedores que van en él. |
| **Caseta** | Entrada y salida de vehículos, donde se revisan sello, placas y cita. |
| **Cluster (carrito)** | Surtir varios pedidos en un recorrido, cada uno en su contenedor. |
| **Conteo ciego** | Contar sin ver cuánto dice el sistema. |
| **Corrección** | Reversa de un error de captura; no cuenta como faltante. |
| **Cross-dock** | Lo que entra y sale sin guardarse. |
| **Cuarentena** | Estado o ubicación donde la mercancía espera dictamen; no se puede surtir. |
| **Detalle del LPN** | Lo que trae un LPN: artículo, lote, caducidad, serie y cantidad. |
| **Dueño** | A quién pertenece el inventario (en un 3PL, cada cliente). |
| **FEFO** | Primero en caducar, primero en salir. |
| **FIFO** | Primero en entrar, primero en salir. |
| **IRA** | Exactitud del inventario: qué porcentaje de lo contado coincidía con el sistema. |
| **Lote** | Grupo de piezas fabricadas juntas; se rastrea para retiros. |
| **LPN** | Etiqueta de un contenedor (tarima, caja, tote). Puede traer otros LPN adentro. |
| **LPN hijo (sub-LPN)** | Un LPN que va dentro de otro, como una caja en su tarima. |
| **Merma** | Pérdida real de inventario (caducó, se rompió, se perdió). |
| **Ola** | Grupo de pedidos que se liberan juntos para surtir. |
| **Patiero** | Quien mueve remolques en el patio. |
| **Preparación (staging)** | Lugar donde se junta lo surtido antes de empacar o cargar. |
| **Reabasto** | Bajar mercancía de la reserva a la ubicación de surtido. |
| **Retención** | Bloqueo de un artículo, lote, dueño o ubicación para que no se surta. |
| **RF** | Terminal de radiofrecuencia: la pistola con lector. Aquí, la pantalla Piso. |
| **RMA** | Autorización de devolución de un cliente. |
| **RTV** | Devolución al proveedor. |
| **Sello** | Candado numerado de plástico o metal que cierra la caja del camión. |
| **SKU** | Código del artículo. |
| **SSCC** | Número de 18 dígitos que identifica una tarima o caja (estándar GS1). |
| **Tarea** | Trabajo asignable: acomodar, surtir, contar, reabastecer, mover remolque. |
| **TI × HI** | Cajas por cama (TI) por número de camas (HI) en una tarima. |
| **Tolerancia** | Cuánto de más o de menos se acepta sin pedir aprobación. |
| **Unidad de medida (UOM)** | PZA, CJA, KG… Cada artículo tiene una base y otras con su factor. |
| **VAS** | Servicios de valor agregado: etiquetar, envolver, armar kits. |
