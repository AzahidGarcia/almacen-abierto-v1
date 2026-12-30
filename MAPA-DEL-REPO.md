# Mapa del repositorio

<!-- GENERADO con "pnpm docs:generate" (apps/server/src/docs/lectura.ts) desde los README de cada paquete. No lo edites a mano. -->

Una pantalla para saber qué vive dónde. Reglas y comandos para programar: [AGENTS.md](AGENTS.md).
Índice de toda la documentación: [llms.txt](llms.txt) (para IA) y [docs/README.md](docs/README.md) (para personas).

## Por dónde empezar

| Quiero… | Empieza en |
|---|---|
| Usar el sistema en piso o supervisar | [manual de usuario](docs/manuales/usuario/estandar.md) |
| Configurar almacenes, reglas y usuarios | [manual de administración](docs/manuales/administracion/estandar.md) |
| Instalarlo | [README, instalar](README.md#instalar-sin-programar-docker-compose) y [OPERACION.md](docs/OPERACION.md) |
| Programar o pedirle un cambio a una IA | [AGENTS.md](AGENTS.md) (reglas, comandos y a qué archivo ir) |
| Saber cómo corre un comando | `apps/server/src/core/bus.ts` y [manual técnico 3](docs/manuales/tecnico/estandar.md#3-el-bus-de-comandos) |
| Saber dónde se valida una ubicación | `apps/server/src/core/location-rules.ts` y `apps/server/src/core/location-safety.ts` |
| Agregar un flujo RF | `BASE_FLOWS` en `apps/server/src/modules/ui.ts` y [manual técnico 17.2](docs/manuales/tecnico/estandar.md#172-un-flujo-rf) |
| Conectar un equipo | [conectar un equipo](docs/manuales/equipos/conectar-un-equipo.md) (sin ser técnico) o [apps/gateway](apps/gateway/README.md) |
| Correr las pruebas | [apps/server/README.md](apps/server/README.md#pruebas) y [AGENTS.md](AGENTS.md#comandos) |
| Entender el modo terminal (pistolas VT100/VT220) | [apps/terminal/README.md](apps/terminal/README.md) |
| Saber cuánto cuesta leer esto | [docs/lectura.md](docs/lectura.md) (`pnpm docs:costo`) |

## Paquetes

| Carpeta | Qué hace | Pruebas |
|---|---|---|
| [apps/desktop](apps/desktop/README.md) | Envoltura nativa con Tauri 2 de la misma PWA para Windows, macOS y Linux: la ventana carga la PWA que sirve tu servidor, así que se actualiza sola y la sesión funciona igual que en el navegador. | — |
| [apps/device-contract](apps/device-contract/README.md) | Esquemas zod comunes al servidor, al gateway y al SDK: qué eventos manda un equipo al WMS y qué órdenes recibe, con su id único para no procesarse dos veces. | — |
| [apps/device-sdk](apps/device-sdk/README.md) | Cliente pequeño para conectar un equipo o programa propio al WMS sin instalar el gateway: manda eventos, recibe órdenes con espera larga y las confirma. | `pnpm --filter @almacen/device-sdk test` |
| [apps/e2e](apps/e2e/README.md) | Playwright usa almacen-abierto en navegadores reales como lo haría una persona (pistola RF, escáner, sin red, accesibilidad, cada pantalla) y toma las capturas de los manuales. | `pnpm --filter @almacen/e2e e2e` |
| [apps/gateway](apps/gateway/README.md) | Programa que corre en el almacén y traduce entre cada equipo (impresoras, escáneres, básculas, RFID, MQTT, PLC, luces, voz, robots) y el contrato de equipos del WMS, con cola en disco sin red. | `pnpm --filter @almacen/gateway test` |
| [apps/server](apps/server/README.md) | API, bus de comandos, worker y scripts del WMS: todo lo que escribe en la base pasa por aquí como un comando registrado que corre en una sola transacción. | `pnpm --filter @almacen/server test` |
| [apps/terminal](apps/terminal/README.md) | Los mismos flujos RF de la pistola por SSH (o telnet, apagado por defecto) para pistolas viejas con emulador VT100/VT220, sin navegador; usa el mismo motor y los mismos comandos que la pistola web. | `pnpm --filter @almacen/terminal test` |
| [apps/web](apps/web/README.md) | PWA en React 19 + Vite: las pantallas de escritorio, la pistola RF en el navegador del celular, la cola sin red y el escáner (pistola o cámara). | `pnpm --filter @almacen/web test` |
| [native](native/README.md) | Experimento de la ola 4 para responder una pregunta con números: ¿conviene escribir en Rust el núcleo de "mover inventario" (y de la asignación de surtido)? | — |

## Dentro de apps/server/src

| Carpeta | Qué vive ahí |
|---|---|
| `index.ts`, `worker.ts` | Arranque: migra, levanta la API y la web; el worker sella auditoría, publica eventos y corre trabajos. |
| `analytics/` | Estadística clásica: pronóstico de demanda y valores raros. |
| `cli/` | Scripts de `pnpm`: generar y revisar docs, bench, semillas, ambientes, costo de lectura. |
| `core/` | El núcleo: bus de comandos (`bus.ts`), registro (`registry.ts`), permisos, configuración multinivel (`config.ts`), inventario y movimientos (`inventory.ts`), reglas y normas de seguridad de ubicación (`location-rules.ts`, `location-safety.ts`), auditoría. |
| `db/` | Conexión, migrador y `migrations/` (SQL numerado; nunca se edita uno publicado). |
| `demo/` | Semillas de la demo y de los nichos (`pnpm db:seed`, `pnpm seed:nicho`) y el simulador. |
| `devices/` | Apoyo de equipos externos: espera larga de órdenes, EPC RFID (SGTIN-96) y voz. |
| `docs/` | Generadores de la documentación (MAPA, openapi, referencia, flujos RF, procesos, este mapa y llms.txt). |
| `entorno/` | Paquete de configuración entre ambientes (exportar, comparar, aplicar) y anonimizar copias. |
| `http/` | API HTTP (Hono): `POST /api/commands/:nombre`, `POST /api/queries/:nombre`, equipos, chatbot y seguridad (CSP). |
| `idiomas/` | Traductor del servidor: idioma de cada petición, catálogos `<idioma>.json` y traducción al responder de lo que se guardó en español. |
| `integrations/` | Mapeo declarativo JSON → comando, EDI X12 y lectura de Excel. |
| `labels/` | Etiquetas: ZPL, Code 128 y simulador de impresora. |
| `local/` | Personalizaciones de quien instala (capa `local`): ganchos antes y después de un comando sin tocar el núcleo. |
| `modules/` | Un archivo por área (entradas, surtido, conteos, diseñador, chatbot…); cada uno registra sus comandos y consultas. Se arman en `modules/index.ts`. |
| `obs/` | Observabilidad: logs JSON, código de rastreo, métricas y envío OTLP. |
| `security/` | Actores (personas, llaves de API, equipos) y criptografía (scrypt, TOTP, HMAC). |

## Documentación (docs/)

| Carpeta | Qué hay |
|---|---|
| `docs/adr/` | Decisiones de arquitectura con su porqué. |
| `docs/de/` | Traducción al alemán (`de`): los manuales ya traducidos y la referencia generada desde el catálogo del servidor en ese idioma. |
| `docs/en/` | Traducción al inglés (`en`): los manuales ya traducidos y la referencia generada desde el catálogo del servidor en ese idioma. |
| `docs/ja/` | Traducción al japonés (`ja`): los manuales ya traducidos y la referencia generada desde el catálogo del servidor en ese idioma. |
| `docs/manuales/` | Manuales de usuario, administración y técnico (estándar y por nicho), más chatbot, diseñador, ambientes, temas, equipos y buenas prácticas. |
| `docs/procesos/` | Research de cada proceso de almacén: variantes, excepciones, fuentes y matriz de brechas. |
| `docs/pt-BR/` | Traducción al portugués de Brasil (`pt-BR`): los manuales ya traducidos y la referencia generada desde el catálogo del servidor en ese idioma. |
| `docs/referencia/` | GENERADA: comandos, ajustes, permisos, eventos, base de datos, flujos RF y procesos. |
| `docs/temas/` | Paquetes de tema de ejemplo (JSON) para cambiar la apariencia. |
| `docs/zh-CN/` | Traducción al chino simplificado (`zh-CN`): los manuales ya traducidos y la referencia generada desde el catálogo del servidor en ese idioma. |

Generado y que no se edita a mano: `docs/MAPA.md` (todos los comandos), `docs/openapi.json`, `docs/referencia/`,
`docs/CAMBIOS.md`, este mapa y `llms.txt`. Se rehacen con `pnpm docs:generate`.
