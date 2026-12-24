# Infraestructura y presupuesto: tres niveles para el mismo sistema

## En una pantalla

- **Qué es:** presupuesto de infraestructura para correr almacen-abierto en tres niveles (bajo, mediano y alto): servidor, red, equipo de piso, respaldos, monitoreo, seguridad y soporte, con costo inicial y mensual.
- **Lo esencial:** el sistema no cobra licencia; entre niveles cambia el tamaño, la disponibilidad y el soporte, no el aplicativo. Cada nivel empieza por la opción más barata que funciona.
- **Ve directo a:** [3. Los tres niveles](#3-los-tres-niveles-en-una-tabla) · [7. Costo inicial y mensual](#7-costo-inicial-y-mensual-por-nivel) · [8. Cómo ahorrar](#8-cómo-ahorrar) · [9. Lo que no se ha probado](#9-lo-que-no-se-ha-probado-honesto)

almacen-abierto no cobra licencia (Apache-2.0). Lo que cuesta es **lo que lo
rodea**: el servidor donde corre, la red del almacén, las pistolas y las
impresoras, los respaldos, la gente que lo instala y lo atiende. Este documento
arma ese presupuesto en tres niveles (bajo, mediano y alto), dice qué incluye
cada uno y por qué cuesta distinto si el aplicativo es exactamente el mismo.

El foco es **mantener los costos bajos**: cada nivel empieza por la opción más
barata que funciona y dice cuándo vale la pena pagar más. Al final hay una
sección de [cómo ahorrar](#8-cómo-ahorrar).

> **Cómo leer las cifras.** Todas son **estimadas**. Cada precio trae su fuente
> pública (página oficial de precios del proveedor o una tienda) y se consultó
> el **23 de diciembre de 2026**; la tabla de fuentes está en la
> [sección 10](#10-fuentes-y-fecha-de-consulta). Los precios cambian: revísalos
> antes de comprar. Donde no hay una fuente pública confiable (horas de
> consultoría, cableado, un segundo internet), la cifra dice **supuesto** y es
> un rango para planear, no una cotización. Los precios de tiendas de Estados
> Unidos no incluyen envío, importación ni el IVA de México (16 %).
>
> **Conversión.** 1 USD ≈ 20 MXN (tipo de cambio FIX de Banxico: 19.96 pesos por
> dólar al 22 de diciembre de 2026) y 1 EUR ≈ 21.36 MXN ≈ 1.07 USD (Banxico,
> misma fecha). Los pesos se redondean.

Contenido:

1. [Por qué cuesta distinto si es el mismo aplicativo](#1-por-qué-cuesta-distinto-si-es-el-mismo-aplicativo)
2. [De dónde salen los tamaños (lo que sí se midió)](#2-de-dónde-salen-los-tamaños-lo-que-sí-se-midió)
3. [Los tres niveles en una tabla](#3-los-tres-niveles-en-una-tabla)
4. [Nivel bajo: tienda o almacén chico](#4-nivel-bajo-tienda-o-almacén-chico)
5. [Nivel mediano: CEDIS de uno a tres almacenes](#5-nivel-mediano-cedis-de-uno-a-tres-almacenes)
6. [Nivel alto: varios CEDIS, 24/7, auditorías](#6-nivel-alto-varios-cedis-247-auditorías)
7. [Costo inicial y mensual por nivel](#7-costo-inicial-y-mensual-por-nivel)
8. [Cómo ahorrar](#8-cómo-ahorrar)
9. [Lo que no se ha probado (honesto)](#9-lo-que-no-se-ha-probado-honesto)
10. [Fuentes y fecha de consulta](#10-fuentes-y-fecha-de-consulta)

---

## 1. Por qué cuesta distinto si es el mismo aplicativo

El código, las pantallas y las reglas son iguales en una tienda de esquina y
en un CEDIS de tres turnos. Lo que cambia es **cuánto cuesta que se caiga** y
**cuánta gente y equipo hay alrededor**:

| Qué cambia | Bajo | Mediano | Alto | Por qué sube el costo |
|---|---|---|---|---|
| **Disponibilidad** | Un servidor. Si falla, se restaura del respaldo (horas) | Un servidor fuerte más una copia en espera o recuperación a un minuto (PITR) | Dos o más servidores de app y una base con réplica en otra zona; conmutación en minutos | Cada copia en caliente es otra máquina pagada, y alguien que la vigile |
| **Volumen** | Decenas a cientos de pedidos al día | Miles de líneas al día, decenas de operadores a la vez | Decenas de miles de líneas, cien o más operadores | Con 50 operadores a la vez la CPU manda ([sección 2](#2-de-dónde-salen-los-tamaños-lo-que-sí-se-midió)): hay que separar app y base |
| **Horario** | Un turno; se puede parar a respaldar o actualizar | Dos turnos; ventanas de cambio de noche | 24/7; no hay hora "muerta" | Sin ventana libre hay que actualizar sin parar y tener guardias |
| **Auditorías y cumplimiento** | Las del propio dueño | Clientes 3PL que piden evidencias | Farmacia (COFEPRIS), alimentos, aduana, auditores externos | Retención larga de respaldos, archivo histórico, separación de funciones, informes |
| **Cantidad de equipo** | 2 a 8 celulares, 1 impresora | 15 a 50 pistolas, varias impresoras y básculas | 60 a 200 pistolas, RFID, bandas, robots | El equipo de piso es, por mucho, el renglón más caro |
| **Soporte** | Alguien de la empresa con los manuales | Bolsa de horas con un técnico | Guardia con tiempo de respuesta comprometido | Un tiempo de respuesta de 1 hora a las 3 a. m. se paga |
| **Ambientes** | Producción y, si acaso, pruebas en la misma máquina | Producción y pruebas separadas | Producción, pruebas, desarrollo y archivo histórico (ver [ambientes](manuales/ambientes.md)) | Cada ambiente es una instalación completa con su servidor y su base |

```mermaid
flowchart LR
    A(["Mismo aplicativo:<br/>mismo código y mismas reglas"]) --> B["Bajo<br/>1 servidor, respaldo externo"]
    A --> C["Mediano<br/>app y base separadas,<br/>PITR, pruebas aparte"]
    A --> D["Alto<br/>alta disponibilidad,<br/>4 ambientes, guardias 24/7"]
    B --> E(["Se paga por:<br/>disponibilidad, volumen,<br/>horario, equipo y soporte"])
    C --> E
    D --> E
```

## 2. De dónde salen los tamaños (lo que sí se midió)

Los tamaños de servidor de cada nivel salen de las pruebas de rendimiento del
propio proyecto, no de una tabla genérica. Todas se corrieron en **una sola
máquina de desarrollo**: 4 CPU (Intel Xeon a 2.1 GHz), 15 a 16 GB de RAM,
Linux, Postgres 16 en la misma máquina que la app, compartida con otros
procesos (detalle en el [manual técnico, 15.1](manuales/tecnico/estandar.md#151-rendimiento-velocidad-de-la-pistola-rf)
y en [escalas, sección 6](procesos/escalas.md#6-resultados-reales-en-esta-máquina)).

| Escenario medido | Resultado en esa máquina | Qué nos dice para el tamaño |
|---|---|---|
| Tienda: 4,000 artículos, 1,000 frentes, un día con dos personas | 1,266 comandos en 7 s; p95 de comandos 28 ms | Una tienda usa una fracción mínima de 4 CPU: 2 vCPU y 4 GB sobran |
| Plaza: 50 inquilinos, 102 usuarios, 20 a la vez | 1,950 comandos en 3.7 s; p95 85 ms; 0 filas cruzadas entre inquilinos | 20 usuarios a la vez caben holgados en una máquina de 4 CPU |
| CEDIS: 50,000 artículos, 20,000 ubicaciones | Ola de 1,000 pedidos y 5,000 líneas planeada en 29.5 s; 50 operadores surten 317 tareas por segundo, mediana 144 ms, p95 233 ms | Con 50 a la vez la máquina de 4 CPU llega a su límite |
| Pistola RF, 14 comandos con 50 operadores a la vez | En vacío todos ≤ 21 ms de mediana; con 50 a la vez Node llega a un núcleo completo y surtir queda en 124 ms (presupuesto 100 ms) | Para 50 o más operadores: base en otra máquina o dos instancias de la app |

Cómo se traduce:

- **Bajo (hasta unos 10 usuarios a la vez):** 2 vCPU y 4 GB con app y base
  juntas. Es una extrapolación hacia abajo de lo medido; no se ha medido en
  una máquina de 2 vCPU. Antes de operar, corre
  `pnpm bench -- --escenario tienda` en tu servidor.
- **Mediano (20 a 60 a la vez):** la base en su propia máquina (4 vCPU,
  16 GB o más) y la app en otra (2 a 4 vCPU), o un servidor dedicado de 8
  núcleos que dé a Postgres y a dos instancias de la app su propia CPU. La
  app ya está lista para varias instancias: las migraciones tienen candado y
  el worker toma trabajos con `FOR UPDATE SKIP LOCKED`, así que dos workers no
  chocan. Esto último está en el código, pero **dos instancias a la vez no se
  han medido** todavía.
- **Alto (cien o más a la vez, varios almacenes):** dos o más instancias de
  la app detrás del proxy, Postgres con réplica y una máquina por ambiente.
  Nada de este nivel se ha medido: es una recomendación de arquitectura que
  hay que validar con `pnpm bench -- --escenario almacen` sobre el equipo real.

Las idas y vueltas a la base importan cuando la base está en otra máquina:
cada una cuesta lo que tarde la red (0.5 a 2 ms en red local). Por eso app y
base deben estar **en el mismo centro de datos o la misma red local**, nunca
una en sitio y la otra en la nube.

## 3. Los tres niveles en una tabla

| | Bajo | Mediano | Alto |
|---|---|---|---|
| **Ejemplo** | Tienda, refaccionaria, farmacia de barrio, almacén de una sola nave | CEDIS regional, 3PL chico, plaza comercial | Red de CEDIS, 3PL con muchos clientes, farmacia o alimentos con auditoría |
| **Almacenes** | 1 | 1 a 3 | 3 o más |
| **Usuarios** | 3 a 15 (hasta unos 10 a la vez) | 20 a 80 (20 a 60 a la vez) | 100 o más |
| **Pistolas o celulares** | 2 a 8 | 15 a 50 | 60 a 200 |
| **Pedidos o líneas al día** | Hasta unos 500 pedidos (unas 2,000 líneas) | 1,000 a 5,000 pedidos (5,000 a 20,000 líneas) | Más de 5,000 pedidos (más de 20,000 líneas) |
| **Horario** | 1 turno | 2 turnos | 24/7 |
| **Servidor** | Uno, nube o en sitio | App y base separadas, o un dedicado fuerte | Varias máquinas, réplica, otra zona |
| **Ambientes** | Producción (pruebas opcional) | Producción y pruebas | Producción, pruebas, desarrollo y archivo |
| **Soporte** | Interno, con los manuales | Bolsa de horas | Guardia con tiempo de respuesta |

Los rangos de pedidos son una guía para ubicarse, no un límite del sistema: lo
que decide el nivel es cuántas personas operan **a la vez** y cuánto cuesta
una hora sin sistema.

## 4. Nivel bajo: tienda o almacén chico

```mermaid
flowchart LR
    subgraph Piso["Almacén o tienda"]
      C1["Celulares con la PWA<br/>(cámara o lector)"]
      P1["Impresora de etiquetas"]
      AP["1 a 2 puntos de acceso Wi-Fi"]
      R["Router con firewall<br/>y no-break"]
    end
    subgraph Nube["Nube (o una PC en sitio)"]
      S["1 servidor: app + Postgres<br/>Docker Compose"]
    end
    B[("Respaldo cifrado<br/>con Object Lock<br/>en otro proveedor")]
    C1 --- AP --- R -->|HTTPS| S
    P1 --- AP
    S -->|diario + PITR| B
```

**Servidor.** Lo más barato que funciona:

| Opción | Qué es | Costo estimado | Cuándo elegirla |
|---|---|---|---|
| Nube de capa gratuita | Oracle Cloud Always Free (2 OCPU, 12 GB), ver el [README](../README.md#dónde-hospedarlo-y-cuánto-cuesta) | 0 USD al mes | Para empezar o una tienda; la instancia puede ser reclamada si se usa poco, así que el respaldo externo es obligatorio |
| Nube económica | Hetzner Cloud CX23 (2 vCPU, 4 GB, 40 GB) | 5.99 EUR al mes sin IVA (unos 6.40 USD, 128 MXN), si hay disponibilidad | La más barata de pago |
| Nube económica con respaldo del disco | DigitalOcean Basic 4 GiB / 2 vCPU | 24 USD al mes + 20 % de respaldo semanal = 28.80 USD (unos 576 MXN) | Si quieres un proveedor con panel sencillo y respaldos del disco incluidos |
| En sitio | Una PC o mini PC que ya tengas, con 4 GB o más y disco SSD | 0 USD si ya existe | Si el internet del local es malo; necesita no-break y respaldo externo |

- **Base de datos:** Postgres 16 en el mismo servidor (es lo que trae
  `docker-compose.yml`). Sin réplicas.
- **Red:** uno o dos puntos de acceso de oficina bastan para una tienda o una
  nave chica sin racks altos. Referencia: Ubiquiti U7 Pro a 4,680 MXN cada uno
  (tienda oficial en México), un gateway con firewall Cloud Gateway Ultra a
  2,588 MXN y un switch de 8 puertos con PoE a 109 USD (unos 2,180 MXN).
  Cableado: **supuesto** de 100 a 300 USD (2,000 a 6,000 MXN) para pocos
  nodos. **Internet de respaldo:** una segunda línea de otro proveedor o un
  módem celular; **supuesto** de 300 a 700 MXN al mes (consulta tarifas
  vigentes en el registro público del IFT, [tarifas.ift.org.mx](https://tarifas.ift.org.mx)).
  Con la nube, sin internet no se opera en línea; la PWA sigue capturando sin
  red y sincroniza al volver ([manual técnico, 13.3](manuales/tecnico/estandar.md#133-cola-sin-red)).
- **Equipo de piso:** celulares Android comunes con la PWA y la cámara como
  lector, o un celular rugerizado como el Samsung Galaxy XCover7 Pro (599.99 USD,
  tienda oficial de Estados Unidos). Una impresora de etiquetas: Zebra ZD420
  reacondicionada con un año de garantía a 311.99 USD, o una ZD421 nueva a
  789.96 USD. Báscula solo si pesas al recibir o al empacar.
- **Respaldos:** el perfil `backup` diario más el respaldo externo cifrado con
  Object Lock ([OPERACION.md, 1.4](OPERACION.md#14-respaldo-externo-cifrado-e-inborrable-recomendado))
  y, si puedes, PITR ([OPERACION.md, 2.2](OPERACION.md#22-recuperar-a-un-punto-en-el-tiempo-pitr)).
  En Backblaze B2 cuesta 6.95 USD por TB al mes: una base chica con sus
  segmentos de WAL cabe en menos de 100 GB, o sea **menos de 1 USD al mes**.
- **Monitoreo y logs:** `GET /api/health` vigilado por un monitor gratuito que
  instales tú (por ejemplo Uptime Kuma) o por la capa gratuita de Grafana Cloud
  (10,000 series de métricas, 50 GB de logs y 50 GB de trazas al mes, 14 días
  de retención). Los logs de la app van a la salida estándar
  ([OPERACION.md, 3.4](OPERACION.md#34-logs)).
- **Seguridad:** HTTPS con Caddy y Let's Encrypt (gratis), el firewall del
  gateway, MFA con una app de autenticación (ya obligatorio para `admin`,
  ver [seguridad.md](seguridad.md)). Opcional: una llave física para quien
  administra (YubiKey 5 NFC, 68.78 USD).
- **Energía:** un no-break de línea interactiva para el router, el punto de
  acceso y, si está en sitio, el servidor: APC Back-UPS Pro 1000 VA a 257 USD.
  Da unos minutos para apagar en orden, no para operar horas.
- **Dominio y correo:** un dominio cuesta lo que cobra el registro (Cloudflare
  lo vende a precio de mayoreo); **estimado** 10 a 15 USD al año para un
  `.com`. El sistema hoy **no manda correos**; un servicio de correo
  transaccional solo hace falta para las alertas del monitoreo (Amazon SES:
  0.10 USD por mil correos, sin mínimo).
- **Capturas y fotos:** las capturas de los manuales viven en la rama
  `capturas` de GitHub, sin costo. El sistema guarda referencias (folio de
  acta, de foto o de certificado), no archivos, así que no hace falta
  almacenamiento extra para fotos.
- **Implementación:** con los manuales, alguien de la empresa puede
  instalarlo y configurarlo en días ([manual de administración](manuales/administracion/estandar.md)).
  Si se contrata: **supuesto** de 20 a 60 horas a 25 a 80 USD la hora
  (500 a 4,800 USD), incluyendo capacitación de un día.

## 5. Nivel mediano: CEDIS de uno a tres almacenes

```mermaid
flowchart LR
    subgraph Piso["CEDIS"]
      G["Pistolas o celulares<br/>rugerizados"]
      I["Impresoras, básculas,<br/>RFID opcional"]
      W["Wi-Fi con varios puntos<br/>de acceso (estudio de sitio)"]
      GW["Gateway de equipos<br/>apps/gateway"]
    end
    subgraph Prod["Producción"]
      APP["App (1 o 2 instancias)"]
      DB[("Postgres en su propia<br/>máquina, PITR")]
    end
    T["Pruebas: servidor chico aparte"]
    B[("Respaldo externo inmutable")]
    G --- W --> APP
    I --- GW --> APP
    APP --- DB
    DB -->|WAL cada 5 min + base diaria| B
    Prod -.->|copia anonimizada| T
```

**Servidor.** La base sale de la máquina de la app (es lo que pidió la
medición con 50 operadores). Tres maneras, de menor a mayor costo mensual:

| Opción | Qué es | Costo estimado al mes | Comentario |
|---|---|---|---|
| Un dedicado fuerte | Hetzner AX42: 8 núcleos, 64 GB ECC, 2 × 512 GB NVMe | 99 EUR sin IVA (unos 106 USD, 2,115 MXN) + 49 EUR de alta | Postgres y dos instancias de la app tienen CPU de sobra; el disco va en espejo. Centros de datos en Europa: mide la latencia desde tu almacén |
| Dos máquinas en la nube | Hetzner Cloud CCX23 (4 vCPU dedicadas, 16 GB) para la base + CCX13 (2 vCPU, 8 GB) para la app, en Ashburn, EE. UU. | 87.99 + 43.99 = 131.98 EUR (unos 141 USD, 2,820 MXN) | CPU dedicada, más cerca de México |
| Dos máquinas en la nube, proveedor con respaldos de disco | DigitalOcean General Purpose 16 GiB / 4 vCPU (base, 126 USD) + Basic 8 GiB / 4 vCPU (app, 48 USD), + 20 % de respaldo semanal | unos 209 USD (4,180 MXN) | Panel sencillo; alternativa: su Postgres administrado (con nodo en espera) |
| En sitio | Servidor torre Dell PowerEdge T160 (desde 3,499 USD; Xeon E-2436 de 6 núcleos, 16 GB ECC; súbele RAM) | 0 de renta; compra única | Opera aunque se caiga el internet; necesita no-break, clima y respaldo externo. Mantenimiento propio |

- **Base de datos:** Postgres 16 con PITR (`docker-compose.pitr.yml`). Réplica
  en espera opcional: con PITR se recupera al minuto exacto en una máquina
  nueva, que para dos turnos suele bastar. Si una hora sin sistema cuesta más
  que una segunda máquina al mes, pon la réplica.
- **Pruebas:** un servidor chico aparte (por ejemplo DigitalOcean Basic
  4 GiB a 24 USD) con una copia anonimizada de producción
  ([ambientes, 14](manuales/ambientes.md#14-copiar-producción-a-pruebas-anonimizada)).
- **Red:** aquí la red decide si la pistola contesta rápido. Con racks altos,
  cámaras frías o naves de lámina, **pide un estudio de sitio** antes de
  comprar: el número de puntos de acceso lo decide la medición, no un
  catálogo. Referencia para planear: 4 a 10 puntos de acceso (U7 Pro,
  4,680 MXN cada uno: 18,720 a 46,800 MXN, unos 936 a 2,340 USD), uno o dos
  switches con PoE y un gateway con firewall. Cableado y canalización:
  **supuesto** de 1,000 a 3,000 USD. Puntos de acceso para exterior o para
  cámaras frías cuestan más; cotízalos con el estudio. Internet: dos líneas de
  proveedores distintos (**supuesto** 600 a 1,600 MXN al mes por ambas).
- **Equipo de piso:**
  - Pistola: Zebra TC22 (Android, lector 2D integrado, IP68) a 1,529.24 USD
    sin contrato de servicio (el de 3 años cuesta 372 a 647 USD más).
  - Alternativa más barata: celular rugerizado (XCover7 Pro, 599.99 USD) con
    la cámara como lector o con un lector Bluetooth en modo teclado.
  - Impresoras: 3 a 6 Zebra ZD421 (789.96 USD) o reacondicionadas (311.99 USD).
  - Básculas: Ohaus Defender 3000 de banco con RS-232 a 1,099 USD, conectada
    por el gateway de equipos ([conectar un equipo](manuales/equipos/conectar-un-equipo.md)).
  - RFID, si aplica: lector fijo Zebra FX9600 de 4 puertos a 1,479.97 USD por
    portal, más antenas y cables.
- **Energía:** APC Smart-UPS 1500 VA (onda senoidal, tarjeta de red opcional)
  a 732.99 USD para el gabinete de red y, si está en sitio, el servidor.
- **Respaldos:** externo con Object Lock y PITR. De 500 GB a 1 TB en B2:
  3.50 a 6.95 USD al mes. Verificación mensual del respaldo
  ([OPERACION.md, 2.3](OPERACION.md#23-verificar-el-respaldo-externo-cada-mes)).
- **Monitoreo y logs:** lo mismo que el nivel bajo, o Grafana Cloud Pro desde
  19 USD al mes más uso, si quieres más retención.
- **Seguridad:** MFA para supervisión y administración, llaves físicas para
  quien administra (5 × 68.78 USD), firewall del gateway, llaves de API por
  integración con rotación ([OPERACION.md, 5](OPERACION.md#5-llaves-contraseñas-y-secretos)).
- **Implementación:** **supuesto** de 120 a 300 horas a 25 a 80 USD
  (3,000 a 24,000 USD): levantamiento de procesos, carga de ubicaciones y
  artículos con la [migración](migracion.md), reglas, integración con el ERP,
  pruebas en el ambiente de pruebas y capacitación por turno (2 a 5 días).
- **Soporte:** bolsa de 10 a 20 horas al mes (**supuesto** 250 a 1,600 USD).

## 6. Nivel alto: varios CEDIS, 24/7, auditorías

```mermaid
flowchart TB
    subgraph ZA["Zona A"]
      LB["Proxy con HTTPS"]
      A1["App 1"]
      A2["App 2"]
      P[("Postgres primario")]
    end
    subgraph ZB["Zona B"]
      S[("Postgres en espera")]
      A3["App de reserva"]
    end
    subgraph Otros["Ambientes aparte"]
      T["Pruebas"]
      D["Desarrollo"]
      H["Archivo histórico<br/>(solo consulta)"]
    end
    B[("Respaldo externo inmutable<br/>en otra región y proveedor")]
    LB --> A1 & A2
    A1 & A2 --- P
    P -->|réplica| S
    P -->|WAL + base diaria| B
```

- **Servidores:** dos o más instancias de la app detrás de un proxy, Postgres
  primario con una réplica en otra zona y conmutación administrada (Postgres
  administrado con alta disponibilidad, o una herramienta como Patroni operada
  por tu equipo). Ejemplos para dimensionar:
  - Nube: 2 × Hetzner CCX33 (8 vCPU, 32 GB; 141.49 EUR cada una en
    Ashburn) para primario y réplica + 2 × CCX13 para la app (43.99 EUR cada
    una) = 370.96 EUR al mes (unos 397 USD, 7,930 MXN).
  - Dedicados: 3 × Hetzner AX42 (99 EUR cada uno) = 297 EUR al mes (unos
    318 USD) más 147 EUR de alta.
  - Postgres administrado con nodo en espera (DigitalOcean): cada nodo en
    espera cuesta lo mismo que el primario; la página publica el plan de
    alta disponibilidad desde 30 USD el nodo de 2 GiB, y para este volumen
    hacen falta nodos mucho más grandes (cotízalo en su calculadora).
  - Pruebas, desarrollo y archivo histórico en máquinas aparte, más chicas:
    **estimado** 70 a 150 USD al mes entre las tres.
  - Rango mensual de servidores: **unos 400 a 1,200 USD** (8,000 a 24,000 MXN).
- **Red:** estudio de sitio por almacén; 20 a 60 puntos de acceso (U7 Pro a
  4,680 MXN: 93,600 a 280,800 MXN, unos 4,680 a 14,040 USD) o equipo
  industrial donde haya frío, polvo o altura; gateway redundante; cableado
  estructurado (**supuesto** 5,000 a 20,000 USD por sitio). Dos proveedores de
  internet por sitio.
- **Equipo de piso:** 60 a 200 pistolas Zebra TC22 (1,529.24 USD:
  91,750 a 305,850 USD) con contrato de servicio; 10 a 30 impresoras;
  portales RFID (FX9600, 1,479.97 USD cada uno); bandas, luces o robots con el
  gateway ([automatización](manuales/equipos/automatizacion.md)).
- **Energía:** Smart-UPS por gabinete y, en el sitio del servidor si hay uno,
  planta de emergencia (cotización local, sin cifra aquí).
- **Respaldos:** externo inmutable en otra región y otro proveedor, PITR,
  retención según la auditoría (por ejemplo 35 días de PITR y respaldos
  mensuales por años en el archivo). De 2 a 5 TB en B2: 13.90 a 34.75 USD al
  mes.
- **Monitoreo y logs:** Grafana Cloud Pro (desde 19 USD al mes más uso;
  **estimado** 50 a 300 USD al mes con este volumen) o una pila propia;
  alertas a guardia; las alertas de seguridad del sistema enviadas fuera del
  servidor.
- **Seguridad:** llaves físicas para todo el personal con permisos de
  administración, revisión de accesos trimestral, pruebas de penetración
  anuales (cotización aparte), separación de funciones con aprobaciones.
- **Ambientes:** los cuatro, con el flujo de [ambientes](manuales/ambientes.md)
  y el CI/CD sugerido ahí (sección 16).
- **Implementación:** **supuesto** de 400 a 1,200 horas (10,000 a 96,000 USD)
  por oleadas de almacenes, con piloto y arranque acompañado en piso.
- **Soporte 24/7 con tiempo de respuesta:** guardias propias o contratadas;
  **supuesto** 2,000 a 8,000 USD al mes según el tiempo de respuesta.

## 7. Costo inicial y mensual por nivel

Todo en USD, con su equivalente aproximado en MXN (× 20). "Supuesto" marca
los renglones sin fuente pública; el resto sale de la
[sección 10](#10-fuentes-y-fecha-de-consulta). En el nivel alto, la red y el
cableado son de **un sitio**: súmalos por cada almacén.

**Costo inicial (compra única):**

| Concepto | Bajo | Mediano | Alto |
|---|---|---|---|
| Servidor en sitio (opcional; en la nube es 0) | 0 | 0 a 3,499 | 0 a 10,500 (3 torres) |
| Red: puntos de acceso, gateway, switch | 470 a 710 | 1,300 a 3,000 | 6,000 a 18,000 |
| Cableado (supuesto) | 100 a 300 | 1,000 a 3,000 | 5,000 a 20,000 |
| Pistolas o celulares | 300 a 4,800 | 9,000 a 76,500 | 91,750 a 305,850 |
| Impresoras de etiquetas | 312 a 790 | 940 a 4,740 | 7,900 a 23,700 |
| Básculas | 0 a 1,099 | 1,099 a 3,300 | 3,300 a 11,000 |
| RFID (si aplica) | 0 | 0 a 3,000 | 5,900 a 14,800 + antenas |
| No-break | 257 | 733 a 2,200 | 2,200 a 7,300 |
| Llaves físicas para administración | 0 a 140 | 345 | 690 a 1,400 |
| Implementación y capacitación (supuesto) | 0 a 4,800 | 3,000 a 24,000 | 10,000 a 96,000 |
| **Total inicial estimado** | **unos 1,400 a 12,900 USD** (28,000 a 258,000 MXN) | **unos 17,400 a 123,600 USD** (348,000 a 2.5 millones MXN) | **unos 132,700 a 508,600 USD** (2.7 a 10.2 millones MXN) |

**Costo mensual:**

| Concepto | Bajo | Mediano | Alto |
|---|---|---|---|
| Servidores de producción | 0 a 29 | 106 a 209 | 318 a 1,050 |
| Servidores de pruebas, desarrollo y archivo | 0 | 24 a 29 | 70 a 150 |
| Respaldo externo con Object Lock | menos de 1 | 4 a 7 | 14 a 35 |
| Internet de respaldo (supuesto) | 15 a 35 | 30 a 80 | 100 a 300 por sitio |
| Monitoreo y logs | 0 | 0 a 50 | 50 a 300 |
| Dominio y correo de alertas | 1 a 2 | 1 a 2 | 2 a 5 |
| Soporte (supuesto) | 0 (interno) | 250 a 1,600 | 2,000 a 8,000 |
| **Total mensual estimado** | **unos 16 a 67 USD** (320 a 1,340 MXN) | **unos 415 a 1,980 USD** (8,300 a 39,600 MXN) | **unos 2,550 a 9,840 USD** (51,000 a 197,000 MXN) |

Licencia del WMS en los tres niveles: **0**. Los contratos de servicio de las
pistolas (por ejemplo 372 a 647 USD por equipo a 3 años en la TC22) no están
en la tabla mensual: súmalos si los compras.

```mermaid
flowchart LR
    Q1{"¿Cuántas personas<br/>operan a la vez?"} -->|hasta 10| B["Nivel bajo"]
    Q1 -->|10 a 60| Q2{"¿Opera 24/7 o<br/>tiene auditoría externa?"}
    Q1 -->|más de 60| A["Nivel alto"]
    Q2 -->|no| M["Nivel mediano"]
    Q2 -->|sí| Q3{"¿Cuánto cuesta<br/>una hora sin sistema?"}
    Q3 -->|menos que una máquina<br/>extra al mes| M
    Q3 -->|más| A
```

## 8. Cómo ahorrar

En orden de cuánto ahorran:

1. **Celulares con la PWA en lugar de pistolas.** La pistola es el renglón
   más caro. La PWA funciona en cualquier Android o iPhone con la cámara como
   lector; un celular rugerizado cuesta menos de la mitad que una pistola
   (599.99 contra 1,529.24 USD en las fuentes de este documento). Compra
   pistolas solo para quien escanea cientos de veces por turno, donde el
   lector dedicado sí ahorra tiempo, y usa celulares para supervisión,
   conteos y recepción. Prueba primero en piso: las pantallas tienen botones
   de 44 px o más y funcionan con guantes delgados
   ([accesibilidad](manuales/accesibilidad.md)).
2. **Impresoras reacondicionadas con garantía.** Una ZD420 reacondicionada con
   un año de garantía cuesta 311.99 USD contra 789.96 USD de una ZD421 nueva.
   Compra a quien dé garantía por escrito; evita equipo usado sin probar.
3. **Servidor en la nube económica o en sitio, según tu caso.** Para un
   almacén chico con buen internet, una máquina de 6 a 29 USD al mes es más
   barata que comprar y mantener un servidor. Para un CEDIS con internet malo
   o con muchos años por delante, un servidor en sitio (compra única) más un
   respaldo externo de unos dólares al mes puede salir más barato a 3 años;
   haz la cuenta con la luz, el no-break y quién lo atiende.
4. **No pagues alta disponibilidad antes de necesitarla.** PITR con respaldo
   externo recupera al minuto en una máquina nueva. Paga la réplica cuando una
   hora sin sistema cueste más que la máquina extra.
5. **Un solo servidor de pruebas para todo.** Pruebas y desarrollo pueden
   vivir en la misma máquina chica mientras el equipo es pequeño; el archivo
   histórico puede ser una copia que se enciende solo cuando hay auditoría.
6. **Monitoreo y certificados gratis.** Caddy con Let's Encrypt, Uptime Kuma
   o la capa gratuita de Grafana Cloud alcanzan para los niveles bajo y
   mediano.
7. **Estudio de sitio antes de comprar Wi-Fi.** Comprar puntos de acceso de
   más o del tipo equivocado es caro; uno mal colocado hace lenta a la
   pistola aunque el servidor sea rápido.
8. **Implementación con los manuales y la demo.** Los manuales de
   administración y la demo por nicho (`pnpm seed:nicho`) permiten que
   alguien de la empresa haga gran parte de la configuración; contrata horas
   para lo difícil (integración con el ERP, reglas, arranque en piso).
9. **Migra con plantillas, no a mano.** La [migración](migracion.md) con ensayo
   evita horas de captura y errores que luego cuestan inventario.

## 9. Lo que no se ha probado (honesto)

- Ninguna de estas configuraciones se midió en el proveedor que se cita. Las
  mediciones son de una máquina de desarrollo de 4 CPU
  ([sección 2](#2-de-dónde-salen-los-tamaños-lo-que-sí-se-midió)).
- Dos instancias de la app a la vez y la base en otra máquina están
  contempladas en el código (candado de migraciones, worker con
  `SKIP LOCKED`), pero **no se han medido**.
- Alta disponibilidad de Postgres (réplica con conmutación) no viene en el
  proyecto: se toma del proveedor o de una herramienta aparte, y no se ha
  probado con este sistema.
- Todo el equipo de piso (pistolas, impresoras, básculas, RFID) se probó con
  simuladores ([equipos](manuales/equipos/README.md)).
- Las horas de consultoría, el cableado, el internet de respaldo y el soporte
  son supuestos sin fuente pública: pide al menos tres cotizaciones.

## 10. Fuentes y fecha de consulta

Todas consultadas el **23 de diciembre de 2026**. Precios sin IVA salvo que la
fuente diga otra cosa.

| Concepto | Precio usado | Fuente |
|---|---|---|
| Tipo de cambio USD | 19.9640 MXN por USD (FIX, 22 dic 2026) | [banxico.org.mx, tipo de cambio FIX](https://www.banxico.org.mx/tipcamb/tipCamMIAction.do?idioma=sp) |
| Tipo de cambio EUR | 21.3585 MXN por EUR (22 dic 2026) | [banxico.org.mx, otras divisas](https://www.banxico.org.mx/tipcamb/otrasDivAction.do?idioma=sp) |
| DigitalOcean Droplets | Basic 4 GiB/2 vCPU 24 USD; Basic 8 GiB/4 vCPU 48 USD; General Purpose 16 GiB/4 vCPU 126 USD; respaldo +20 % semanal o +30 % diario | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| DigitalOcean Postgres administrado | Nodo único desde 15 USD; alta disponibilidad desde 30 USD el nodo de 2 GiB; cada nodo en espera cuesta lo mismo que el primario | [docs.digitalocean.com, PostgreSQL pricing](https://docs.digitalocean.com/products/databases/postgresql/details/pricing/) |
| Hetzner Cloud CCX | CCX13 43.99 EUR, CCX23 87.99 EUR, CCX33 141.49 EUR (Ashburn) | [hetzner.com/cloud/general-purpose](https://www.hetzner.com/cloud/general-purpose) |
| Hetzner Cloud CX23 | 5.99 EUR (consulta del README, 19 dic 2026) | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Hetzner AX42 (dedicado) | 99 EUR al mes + 49 EUR de alta | [hetzner.com/dedicated-rootserver/ax42](https://hetzner.com/dedicated-rootserver/ax42) |
| Dell PowerEdge T160 | Desde 3,499 USD | [dell.com, PowerEdge T160](https://www.dell.com/en-us/shop/ipovw/poweredge-t160) |
| Backblaze B2 | 6.95 USD por TB al mes; egreso gratis hasta 3 veces lo guardado | [backblaze.com/cloud-storage/pricing](https://www.backblaze.com/cloud-storage/pricing) |
| Ubiquiti U7 Pro (México) | 4,680 MXN (5,157 con recargo por RFC) | [mx.store.ui.com, U7 Pro](https://mx.store.ui.com/mx/en/products/u7-pro) |
| Ubiquiti Cloud Gateway Ultra (México) | 2,588 MXN (2,851 con recargo por RFC) | [mx.store.ui.com, UCG Ultra](https://mx.store.ui.com/mx/en/products/ucg-ultra) |
| Ubiquiti USW Lite 8 PoE | 109 USD | [store.ui.com, Lite 8 PoE](https://store.ui.com/products/usw-lite-8-poe) |
| Samsung Galaxy XCover7 Pro | 599.99 USD, desbloqueado, 128 GB | [samsung.com/us, XCover7 Pro](https://www.samsung.com/us/business/smartphones/galaxy-xcover7-pro/buy) |
| Zebra TC22 | 1,529.24 USD; servicio a 3 años 372.13 a 647.13 USD | [barcodesinc.com, TC22](https://www.barcodesinc.com/zebra/part-wlmt0-t22b6cbc2-na.htm) |
| Zebra ZD421 (nueva, 203 dpi) | 789.96 USD | [barcodesinc.com, ZD421](https://www.barcodesinc.com/zebra/part-zd4a042-301x01ez.htm) |
| Zebra ZD420 reacondicionada | 311.99 USD, un año de garantía | [pcliquidations.com, ZD420](https://www.pcliquidations.com/p112478-zebra-zd420-usb-wifi) |
| Báscula Ohaus Defender 3000 | 1,099 USD, RS-232 incluido | [globalindustrial.com, Defender 3000](https://www.globalindustrial.com/p/defender153-3000-ntep-bench-scale-150-lb-x-002-lb) |
| Lector RFID Zebra FX9600 (4 puertos) | 1,479.97 USD | [barcodesinc.com, FX9600](https://www.barcodesinc.com/zebra/part-fx9600-42325a56-wr.htm) |
| No-break APC Back-UPS Pro 1000 VA | 257 USD | [dell.com, Back-UPS Pro 1000](https://dell.com/en-us/shop/apc-back-ups-pro-br-ups-ac-120-v-600-watt-1000-va-usb-serial-output-connectors-10-black/apd/aa041414/power-cooling-data-center-infrastructure) |
| No-break APC Smart-UPS 1500 VA | 732.99 USD | [cdw.com, SMT1500C](https://www.cdw.com/product/APC-Smart-UPS-1500VA-LCD-UPS/1934415) |
| Llave YubiKey 5 NFC | 68.78 USD | [staples.com, YubiKey 5 NFC](https://www.staples.com/yubico-yubikey-5-nfc-security-key-usb-a-nfc-black-100870/product_IM1910J38) |
| Grafana Cloud | Gratis: 10,000 series, 50 GB de logs y 50 GB de trazas, 14 días; Pro desde 19 USD al mes | [grafana.com, pricing](https://grafana.com/products/cloud/pricing/) |
| Amazon SES | 0.10 USD por mil correos (sin plan, sin mínimo) | [aws.amazon.com/ses/pricing](https://aws.amazon.com/ses/pricing/) |
| Dominio | Precio de mayoreo del registro, sin recargo de renovación | [cloudflare.com, dominios .com](https://www.cloudflare.com/application-services/products/registrar/buy-com-domains) |
| Tarifas de internet en México | Registro público de tarifas | [tarifas.ift.org.mx](https://tarifas.ift.org.mx) |

Los nombres de proveedores y modelos son ejemplos con precio público para
poder hacer cuentas; este proyecto no recomienda ni tiene relación con
ninguno. Usa el equivalente que consigas con garantía en tu ciudad.
