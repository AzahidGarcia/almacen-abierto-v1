# Lectura rápida: entender el proyecto leyendo lo mínimo

Este documento explica cómo está ordenado almacen-abierto para que una persona
nueva o un asistente de IA sepa qué hace, dónde vive cada cosa y cómo
cambiarla sin gastar tiempo ni tokens leyendo de más; cómo se mide cuánto
cuesta esa lectura, y qué revisa el CI para que no se desfase.

## Qué leer primero

| Archivo | Para quién | Qué trae |
|---|---|---|
| [AGENTS.md](../AGENTS.md) | Quien programa y todo agente de IA (Codex, Cursor, Copilot…) | Reglas que no se rompen, comandos clave y a qué archivo ir según el cambio. Corto a propósito: se lee en cada tarea |
| [CLAUDE.md](../CLAUDE.md) | Claude Code | Solo importa AGENTS.md (`@AGENTS.md`); Claude Code lo carga solo |
| [MAPA-DEL-REPO.md](../MAPA-DEL-REPO.md) | Todos | Una pantalla: por dónde empezar según la tarea, paquetes y carpetas del servidor. **Generado** |
| [llms.txt](../llms.txt) | Asistentes de IA | Índice de toda la documentación en formato [llmstxt.org](https://llmstxt.org/): una línea por documento. **Generado** |
| `apps/*/README.md` | Quien toca un paquete | Una pantalla cada uno, siempre con las mismas secciones: qué hace, Cómo correrlo, Archivos de entrada, Pruebas, Leer más |
| "En una pantalla" | Quien abre un documento largo | Todo documento de más de 300 líneas empieza con un resumen: qué es y a qué sección ir directo |

Los archivos clave del servidor empiezan con un comentario de 3 a 6 líneas
que dice qué hace el archivo y quién lo llama, para no tener que leerlo
entero ni buscar sus usos.

## Cómo se mide

`pnpm docs:costo` (script `apps/server/src/cli/costo-lectura.ts`) cuenta
cuánto hay que leer, siguiendo los punteros del propio repositorio, para
contestar seis preguntas típicas:

| Pregunta | Dónde está la respuesta |
|---|---|
| ¿Cómo corre un comando? | `apps/server/src/core/bus.ts` |
| ¿Dónde se valida una ubicación? | `apps/server/src/core/location-rules.ts` o `location-safety.ts` |
| ¿Cómo agrego un flujo RF? | `apps/server/src/modules/ui.ts` (`BASE_FLOWS`) o la receta 17.2 del manual técnico |
| ¿Cómo conecto un equipo? | `docs/manuales/equipos/conectar-un-equipo.md` |
| ¿Cómo corro las pruebas? | Cualquier documento que diga con qué variable se elige la base de pruebas (`TEST_ADMIN_DATABASE_URL` o `TEST_DATABASE_NAME`) |
| ¿Qué hace el modo terminal? | `apps/terminal/README.md` o una sección dedicada al modo terminal en cualquier documento |

Método:

1. **Grafo de punteros.** Cada archivo de texto del repositorio (`.md`,
   `.txt`, `.ts`, `.tsx`, `.yml` y `package.json`) apunta a otro cuando lo
   enlaza (`[texto](ruta)`) o nombra su ruta (`core/bus.ts`).
2. **Dos lectores.** El *agente* paga siempre la carga automática
   (`CLAUDE.md` y lo que importa, completos, en cada tarea) y desde ahí sigue
   punteros. La *persona* abre `README.md` y lee de arriba hacia abajo.
3. **Dos formas de leer.** *Hasta el puntero*: cada archivo se lee de arriba
   hacia abajo solo hasta la línea que lleva al siguiente (un enlace con ancla
   empieza en ese título). *Archivos completos*: cada archivo del camino se
   lee entero, como cuando una herramienta regresa el archivo completo.
4. **El camino más barato.** Para cada pregunta se busca el camino de menor
   costo (Dijkstra). Es una cota baja: supone que el lector siempre elige el
   enlace correcto. Un lector real que no sabe por dónde ir lee más.
5. **Tokens ≈ caracteres / 4.** Es una aproximación; cada modelo cuenta
   distinto. Las líneas y los archivos sí son exactos.
6. **Llegar basta.** Cuando la respuesta es un archivo de código, llegar a él
   termina la búsqueda (leerlo es el trabajo, no la búsqueda). Cuando es un
   texto dentro de un documento, se cuenta hasta la línea que contesta.

Las preguntas y sus respuestas están fijas en el script: no se cambian para
mejorar un número, porque eso cambia la medida y no la documentación.

## Resultados

Medido con el mismo script sobre el mismo repositorio: **antes** es la base
de esta rama (commit `42e1d65`, la unión de la ola 8, con el script copiado
encima); **después** es esta rama. Para repetirlo: `pnpm docs:costo` (con
`--ruta` muestra el camino de cada pregunta y con `--json` la salida para
comparar).

Carga automática del agente: antes `CLAUDE.md` (87 líneas, unos 939 tokens);
después `CLAUDE.md` + `AGENTS.md` (54 líneas largas, unos 1,318 tokens). Va
incluida en cada número del agente y por eso el agente cuenta 2 archivos.

### Leyendo hasta el puntero (cota baja)

| Pregunta | Agente antes | Agente después | Persona antes | Persona después |
|---|---|---|---|---|
| ¿Cómo corre un comando? | 1 arch. · 87 lín. · 939 tok. | 2 arch. · 54 lín. · 1,318 tok. | 5 arch. · 125 lín. · 1,549 tok. | 2 arch. · 20 lín. · 352 tok. |
| ¿Dónde se valida una ubicación? | 4 arch. · 127 lín. · 1,560 tok. | 2 arch. · 54 lín. · 1,318 tok. | 7 arch. · 126 lín. · 1,611 tok. | 2 arch. · 30 lín. · 515 tok. |
| ¿Cómo agrego un flujo RF? | 6 arch. · 153 lín. · 2,366 tok. | 2 arch. · 54 lín. · 1,318 tok. | 6 arch. · 127 lín. · 1,651 tok. | 2 arch. · 31 lín. · 552 tok. |
| ¿Cómo conecto un equipo? | 5 arch. · 135 lín. · 1,750 tok. | 2 arch. · 54 lín. · 1,318 tok. | 2 arch. · 90 lín. · 1,773 tok. | 2 arch. · 32 lín. · 590 tok. |
| ¿Cómo corro las pruebas? | 1 arch. · 87 lín. · 939 tok. | 2 arch. · 54 lín. · 1,318 tok. | 2 arch. · 49 lín. · 816 tok. | 3 arch. · 40 lín. · 680 tok. |
| ¿Qué hace el modo terminal? | 6 arch. · 192 lín. · 2,161 tok. | 2 arch. · 54 lín. · 1,318 tok. | 8 arch. · 207 lín. · 2,476 tok. | 2 arch. · 34 lín. · 645 tok. |
| **Total de tokens** | 9,715 | 7,908 (−19 %) | 9,876 | 3,334 (−66 %) |

### Leyendo archivos completos

| Pregunta | Agente antes | Agente después | Persona antes | Persona después |
|---|---|---|---|---|
| ¿Cómo corre un comando? | 1 arch. · 87 lín. · 939 tok. | 2 arch. · 54 lín. · 1,318 tok. | 1 arch. · 520 lín. · 8,981 tok. | 1 arch. · 524 lín. · 9,072 tok. |
| ¿Dónde se valida una ubicación? | 2 arch. · 342 lín. · 4,406 tok. | 2 arch. · 54 lín. · 1,318 tok. | 2 arch. · 786 lín. · 12,435 tok. | 3 arch. · 607 lín. · 10,121 tok. |
| ¿Cómo agrego un flujo RF? | 4 arch. · 702 lín. · 9,207 tok. | 2 arch. · 54 lín. · 1,318 tok. | 1 arch. · 520 lín. · 8,981 tok. | 1 arch. · 524 lín. · 9,072 tok. |
| ¿Cómo conecto un equipo? | 6 arch. · 857 lín. · 12,238 tok. | 2 arch. · 54 lín. · 1,318 tok. | 2 arch. · 697 lín. · 12,291 tok. | 2 arch. · 574 lín. · 10,315 tok. |
| ¿Cómo corro las pruebas? | 1 arch. · 87 lín. · 939 tok. | 2 arch. · 54 lín. · 1,318 tok. | 2 arch. · 607 lín. · 9,920 tok. | 3 arch. · 607 lín. · 10,121 tok. |
| ¿Qué hace el modo terminal? | 4 arch. · 2,852 lín. · 35,495 tok. | 2 arch. · 54 lín. · 1,318 tok. | 2 arch. · 1,375 lín. · 37,999 tok. | 2 arch. · 574 lín. · 10,315 tok. |
| **Total de tokens** | 63,224 | 7,908 (−87 %) | 90,607 | 59,016 (−35 %) |

Cómo leerlo:

- **Agente.** Antes, salvo las dos preguntas que `CLAUDE.md` ya contestaba,
  el camino pasaba por el mapa de comandos, el manual técnico viejo y uno o
  dos manuales de miles de líneas (el modo terminal: unos 35,000 tokens
  leyendo archivos completos). Ahora `AGENTS.md` lleva directo al archivo en
  las seis preguntas. El costo: la carga automática creció unos 380 tokens,
  así que las preguntas que ya eran baratas cuestan un poco más.
- **Persona.** El README ahora abre con "En una pantalla" y lleva a
  `AGENTS.md` y a `MAPA-DEL-REPO.md` en sus primeras líneas. Leyendo archivos
  completos el piso es el propio README (unas 520 líneas, unos 9,000 tokens):
  quien lo lea entero de todos modos paga eso.
- **Cota baja.** Antes, el camino más barato a veces era uno que nadie
  seguiría (por ejemplo README → sección de CI del manual técnico →
  `ci.yml` → referencia → `bus.ts`); la cota baja de "antes" es optimista.

## Qué revisa el CI

`pnpm docs:lectura` (script `apps/server/src/cli/lectura-docs.ts`, reglas en
`apps/server/src/docs/lectura.ts`) corre en el trabajo de pruebas de
`.github/workflows/ci.yml`, en todas las ramas, y falla si:

- un paquete de `apps/` no tiene `README.md`, pasa de 80 líneas o le falta
  alguna de sus secciones (Cómo correrlo, Archivos de entrada, Pruebas, Leer
  más), o nombra una ruta que no existe;
- falta `AGENTS.md`, pasa de 90 líneas o nombra una ruta que no existe;
  `CLAUDE.md` no importa `AGENTS.md`;
- `MAPA-DEL-REPO.md` o `llms.txt` no son iguales a lo que genera
  `pnpm docs:generate`, o enlazan un archivo que no existe;
- una carpeta nueva de `apps/server/src/` o de `docs/` no tiene su línea en
  el mapa;
- un documento de `docs/` (o el `README.md`) de más de 300 líneas no trae
  `## En una pantalla` (o `## Resumen`) en sus primeras 60 líneas. La
  referencia generada no cuenta.

Además, `pnpm docs:enlaces` revisa archivos y anclas de los enlaces de
`AGENTS.md`, `CLAUDE.md`, `MAPA-DEL-REPO.md`, `llms.txt` y cada README de
paquete, y `pnpm docs:check` (en `main`) exige que lo generado esté al día.

## Cómo mantenerlo

- **Paquete nuevo en `apps/`:** su `README.md` de una pantalla con las cuatro
  secciones. El primer párrafo es la línea que aparece en el mapa y en
  `llms.txt`.
- **Carpeta nueva en `apps/server/src/` o en `docs/`:** su línea en
  `CARPETAS_SERVIDOR` o `CARPETAS_DOCS` de `apps/server/src/docs/lectura.ts`.
- **Documento que pasa de 300 líneas:** su `## En una pantalla` justo debajo
  del título, con `- **Qué es:**` (esa frase es su línea en `llms.txt`) y
  `- **Ve directo a:**` con enlaces a sus secciones.
- **Regla nueva del proyecto:** en `AGENTS.md`, en una línea. Si no cabe, va
  al manual técnico y AGENTS.md la enlaza.
- Después: `pnpm docs:generate` (rehace el mapa y `llms.txt`),
  `pnpm docs:lectura` y, si quieres ver el efecto, `pnpm docs:costo`.
