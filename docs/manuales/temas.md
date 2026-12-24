# Cambiar la apariencia sin romper nada (temas y paquetes de tema)

Para quien no programa (sección 2) y para quien programa o le pide el cambio a
una IA (secciones 3 a 7). Si solo quieres la respuesta corta, lee la sección 1.

## 1. ¿Cambiar la apariencia afecta al sistema?

Depende de **cómo** se cambie:

| Cómo se cambia | ¿Afecta flujos, accesibilidad o pruebas? | Por qué |
|---|---|---|
| Personalizar → Apariencia (colores, letra, logo, redondeo, densidad) | No | Solo cambia variables CSS. El servidor rechaza colores que no se leen (`ui.theme`, contraste 4.5:1). |
| Un **paquete de tema** (.json) hecho por un diseñador o una IA, cargado en la misma pantalla | No, si pasa la revisión | El paquete solo puede cambiar variables y CSS acotado. El validador (`lib/themePackage.ts`, el mismo en servidor, app y `pnpm tema:validar`) rechaza lo que rompe contraste, foco, tamaños de la pistola o avisos. |
| Un desarrollador o una IA **edita el código** de la app (componentes, `styles.css`) | Puede afectar | Puede quitar etiquetas o roles, achicar botones, esconder avisos o poner colores sin contraste. La red de seguridad son las pruebas (sección 6); conviene preferir un paquete de tema. |

La regla de oro: **un tema cambia cómo se ve la app, nunca qué hace**. Los
flujos (qué pide cada pantalla, qué comando corre, qué se valida) viven en el
servidor y en el motor de la pistola; un tema no los toca.

Evidencia (ola 6):

- **Lo que estaba acoplado a estilos y se corrigió.** Las pruebas buscaban
  clases CSS (`.tiles .tile`, `.prompt`, `.rf-head h1`, `.rf .actions`): un
  rediseño que renombrara clases las rompía sin que nada fallara de verdad.
  Ahora buscan roles y nombres: el menú de piso es un grupo «Flujos de piso»,
  el paso actual de la pistola es un encabezado y los botones del paso son el
  grupo «Acciones del paso» (`apps/e2e/tests/helpers.ts`). Lo mismo el
  recorrido de capturas.
- **Colores fijos que se quitaron.** Contenedores usaba una variable que no
  existía (`--line`, caía en gris fijo) y verde y rojo escritos a mano; el
  dibujo de la tarima, la vista previa de documentos de Cargas, la fila
  elegida de Comandos y los avisos y etiquetas de estado de `styles.css` tenían
  colores sueltos. Ahora todo sale de variables (`styles.css`, bloque `:root`).
- **Prueba de que un tema radical no rompe nada.** `accesibilidad.spec.ts` ›
  «tema radical» carga `docs/temas/radical.json` (oscuro, letra de máquina de
  escribir, esquinas rectas, bordes punteados y CSS propio) y corre axe en las
  14 pantallas de administración, el menú de piso y el flujo Mover completo,
  más la medida de 44 × 44 px de la pistola. Pasa porque las pruebas no
  dependen de clases ni colores.
- **Validador con pruebas.** `apps/server/test/temas.test.ts` (8 pruebas) y
  `apps/web/src/lib/themes.test.ts`: los 11 temas listos y los ejemplos pasan;
  lo que oculta alertas, quita el foco, achica la pistola o carga archivos de
  otros sitios se rechaza con el motivo en español.

Lo que **sí** cambia con otro tema: las capturas de los manuales se tomaron con
los temas de cada nicho, así que se verán distintas a tu pantalla. Y si un
desarrollador modifica componentes en su copia, cada actualización del
proyecto puede traer conflictos al unir el código: con un paquete de tema no
hay nada que unir.

## 2. Para quien no programa

### Cambiar colores y logo

1. Entra como administrador y abre **Personalizar** (menú Administración).
2. En **Aplicar a** elige toda la organización o solo el almacén actual.
3. En **Temas listos** elige uno como punto de partida (Grafito, Bosque,
   Océano, Arena, Noche y los de nicho).
4. Ajusta **Colores**, **Letra y forma** y sube tu **Logo** (PNG, JPEG o WebP,
   menos de 150 KB). Todo se ve al instante, solo en tu pantalla.
5. Si algún color no se lee, aparece en rojo «contraste … se necesita al menos
   4.5:1» y el botón **Guardar apariencia** se apaga. Cambia ese color.
6. **Guardar apariencia**: desde ese momento todo el equipo lo ve.
   **Deshacer cambios** regresa a lo guardado.

### Usar un paquete de tema que te mandaron

1. En **Personalizar**, baja a **Paquete de tema (archivo)**.
2. En **Archivo del paquete (.json)** elige el archivo.
3. El sistema lo revisa al momento:
   - «pasó la revisión de accesibilidad»: se puede usar;
   - «No se puede usar este paquete» y una lista: cada punto dice qué arreglar
     (mándasela a quien lo hizo);
   - «Revisa también»: avisos que no impiden usarlo.
4. **Probar solo en este dispositivo**: lo ves tú, nadie más. Arriba de cada
   pantalla aparece «Estás viendo el tema de prueba…» con el botón
   **Quitar tema de prueba**.
5. Si te gusta, **Guardar paquete para todos**. Para regresar, **Quitar el
   paquete de todos**.
6. **Descargar el tema actual como paquete** te da un archivo con tus colores
   para dárselo a un diseñador o a una IA como punto de partida.

Si alguien tiene activado **alto contraste** (Mi perfil → Accesibilidad), verá
alto contraste aunque haya un paquete: la necesidad de una persona va antes
que la marca.

```mermaid
flowchart TD
  A[Archivo .json del diseñador o de la IA] --> B[Personalizar → Paquete de tema]
  B --> C{¿Pasó la revisión?}
  C -- No --> D[Lista de lo que hay que arreglar] --> A
  C -- Sí --> E[Probar solo en este dispositivo]
  E --> F{¿Te gusta?}
  F -- No --> G[Quitar tema de prueba]
  F -- Sí --> H[Guardar paquete para todos]
  H --> I[Cada pantalla lo recibe con view.theme]
  I --> J{¿La persona usa alto contraste?}
  J -- Sí --> K[Ve alto contraste]
  J -- No --> L[Ve el paquete]
```

## 3. Las capas de la apariencia (para quien programa)

De abajo hacia arriba; cada capa gana a la anterior:

1. **Tokens** (`apps/web/src/styles.css`, bloque `:root`): todas las variables
   de color, tipografía, espaciado, radios, sombras y tamaños mínimos. Las
   reglas de abajo solo usan `var(--...)`.
2. **Tema** (ajuste `ui.theme`, editor de Apariencia, `lib/theme.ts`): seis
   colores base, letra, redondeo, densidad, tamaño y logo. De ellos se calculan
   los colores derivados (`--muted` con 4.5:1 garantizado, `--border`,
   `--soft`, `--on-primary`...).
3. **Paquete de tema** (ajuste `ui.theme_package`, o uno de prueba en el
   dispositivo, `localStorage["tema-prueba"]`): variables libres y CSS acotado.
4. **Preferencias de la persona** (Mi perfil → Accesibilidad): alto contraste
   reemplaza colores y apaga el paquete; su tamaño de letra (`--user-scale`)
   multiplica todo.

```mermaid
flowchart LR
  T[styles.css :root<br/>tokens] --> U[ui.theme<br/>colores y letra]
  U --> P[ui.theme_package<br/>variables y CSS]
  P --> R[Preferencias de la persona<br/>alto contraste, letra]
  R --> V[Lo que se ve]
```

Sin recompilar: el tema y el paquete se guardan como ajustes de la
organización o del almacén (con `setting.set`, auditado) y la app los lee al
entrar (`view.theme`). No hay que construir ni desplegar la app.

## 4. El paquete de tema

Un archivo JSON. Ejemplos listos en [docs/temas/](../temas/):
`plantilla.json` (todos los campos con los valores de fábrica) y
`radical.json` (el de la prueba).

| Campo | Obligatorio | Qué es |
|---|---|---|
| `formato` | sí | Siempre `1` |
| `nombre` | sí | Hasta 60 letras |
| `descripcion` | no | Hasta 300 letras |
| `tema` | no | Lo mismo que el editor: `primary`, `accent`, `background`, `surface`, `text`, `nav` (`#rrggbb`), `brandName`, `font` (`sistema`, `humanista`, `geometrica`, `condensada`, `serif`), `radius` (0 a 24), `density` (`comfortable` o `compact`), `fontScale` (0.85 a 1.6) |
| `variables` | no | Solo las libres (tabla de abajo) |
| `css` | no | CSS de decoración, hasta 20 000 caracteres, con las reglas de la sección 5 |

### Lo que se puede cambiar libremente

| Variable | Valor | Para qué |
|---|---|---|
| `--font`, `--mono` | lista de letras (`Georgia, serif`) | Tipografía general y de códigos |
| `--shadow` | sombra CSS o `none` | Sombra de tarjetas |
| `--weight-strong` | 400 a 900 | Grosor de títulos |
| `--ok`, `--err`, `--warn`, `--on-danger` | `#rrggbb` | Colores de estado y texto del botón de peligro |
| `--ok-soft`/`--ok-ink`, `--err-soft`/`--err-ink`, `--warn-soft`/`--warn-ink` | `#rrggbb` | Fondo y texto de avisos y etiquetas |
| `--brand-mark-bg` | `#rrggbb` | Fondo detrás del logo |

Y en `css`: bordes, sombras, espaciado de tarjetas y encabezados, subrayados,
mayúsculas de etiquetas, fondos con `var(--...)`... todo lo que sea decoración.

### Lo que no se puede cambiar (el validador lo rechaza)

- **Tamaños mínimos**: `--target-min`, `--target-touch` (44 px), `--rf-target`,
  `--rf-input`, `--check-size`; ni `height`, `width`, `min-*`, `max-*`,
  `padding`, `font-size` o `line-height` en botones, campos, enlaces, mosaicos
  o la pistola (`.rf`). La letra se cambia con `tema.fontScale`.
- **Foco**: `--focus-*`, ni `outline: none` ni `box-shadow: none` en `:focus`.
- **Avisos, alertas y estado**: no se pueden ocultar (`display: none`,
  `visibility: hidden`, `opacity: 0`, `clip`...) `[role=alert]`,
  `[role=status]`, `aria-live`, `.notice`, `.badge`, `.sr-only`, el enlace
  «Saltar al contenido» ni el aviso de sesión. Ocultar otra cosa solo avisa.
- **Colores base y derivados por variable** (`--primary`, `--text`,
  `--muted`...): van en `tema`, donde se mide su contraste.
- **Letra base**: `font-size` en `html` o `:root` (rompe la letra de cada
  persona).
- **Nada de fuera ni código**: `@import`, `url(...)`, `@font-face`,
  `expression(`, `javascript:`, el signo `<`, secuencias de escape con `\`.
  El logo se sube en Apariencia; una letra que no esté instalada en el equipo
  se ve con la siguiente de la lista.
- **Contraste**: texto sobre fondo y tarjetas, botones, menú, acento, enlaces y
  colores de estado en 4.5:1 (WCAG 1.4.3). Si una regla del CSS trae `color` y
  `background` en `#rrggbb`, también se mide. El acento sobre las tarjetas
  menor a 3:1 solo avisa (WCAG 1.4.11).

## 5. Validar, probar y cargar

Validar un archivo (sale con código 1 si se rechaza):

```bash
pnpm tema:validar docs/temas/radical.json mi-tema.json
# OK    docs/temas/radical.json («Radical (ejemplo de prueba)»)
# FALLA mi-tema.json («Mi tema»)
#   error: CSS: «.rf button» cambia el tamaño de algo que se toca («min-height: 30px»)...
#   aviso: CSS: hay colores escritos a mano...
```

Cargar:

- **Pantalla**: Personalizar → Paquete de tema (sección 2).
- **API** (lo mismo que hace la pantalla): los colores y la letra con
  `setting.set` `{ "key": "ui.theme", "scopeKind": "org", "value": { ...tema, "preset": "personalizado" } }`
  y el resto (sin `tema`) con
  `setting.set` `{ "key": "ui.theme_package", "scopeKind": "org", "value": { "formato": 1, "nombre": "...", "variables": {...}, "css": "..." } }`.
  Para quitarlo, `setting.clear` con la misma llave. También por almacén
  (`"scopeKind": "warehouse", "scopeCode": "MX1"`).
- Al guardar, el servidor revisa el paquete; al entregarlo (`view.theme`) lo
  vuelve a medir con el tema vigente de ese almacén. Si ya no se lee bien con
  él, no lo entrega y la app se ve con el tema solo.

## 6. Pedírselo a una IA (o a un desarrollador)

Prompt sugerido (copia y completa lo que está entre corchetes):

```text
Hazme un paquete de tema para almacen-abierto (un WMS web). Quiero que se vea
[describe el estilo: colores de la marca, serio/amigable, claro/oscuro...].

Reglas (si no se cumplen, el sistema lo rechaza):
- Entrega SOLO un archivo JSON con esta forma: docs/temas/plantilla.json
  (formato 1, nombre, descripcion, tema, variables, css). Guía completa:
  docs/manuales/temas.md, secciones 4 y 5.
- Colores base en "tema" como #rrggbb; contraste mínimo 4.5:1 de texto sobre
  fondo y tarjetas, de los botones, del menú, del acento y de los enlaces
  (en temas oscuros los enlaces usan el acento).
- En "variables" solo: --font, --mono, --shadow, --weight-strong, --ok, --err,
  --warn, --on-danger, --ok-soft, --ok-ink, --err-soft, --err-ink, --warn-soft,
  --warn-ink, --brand-mark-bg.
- En "css" solo decoración y siempre con var(--...) para colores. Prohibido:
  cambiar tamaños de botones, campos, enlaces o de la pistola (.rf), quitar el
  foco, ocultar avisos/alertas/estado, font-size en html, @import, url(),
  @font-face, el signo < y escapes con \.
- No cambies el HTML ni los componentes: solo el paquete.
Al final dime qué cambiaste y por qué, y recuérdame validarlo con
`pnpm tema:validar archivo.json`.
```

Si en vez de un paquete vas a **cambiar el código** (componentes o
`styles.css`), pide además:

- usar solo `var(--...)` (no colores fijos ni `style={{ color: ... }}`);
- conservar roles, etiquetas y textos (`aria-label`, encabezados, `role="group"`
  «Flujos de piso» y «Acciones del paso», regiones `role="alert"` y
  `role="status"`), porque de ellos dependen el lector de pantalla y las pruebas;
- no tocar los tokens protegidos (`--target-*`, `--rf-*`, `--check-size`,
  `--focus-*`);
- correr las pruebas de la sección 7 antes de entregar.

## 7. Qué pruebas correr

| Qué | Comando | Cuándo |
|---|---|---|
| Validar el paquete | `pnpm tema:validar archivo.json` | Siempre |
| Validador y temas listos | `pnpm --filter @almacen/web test` y, con Postgres, `cd apps/server && pnpm exec vitest run test/temas.test.ts` | Si cambias el validador o los temas |
| Flujos y axe con **tu** paquete | `TEMA_ARCHIVO=../../mi-tema.json pnpm --filter @almacen/e2e e2e accesibilidad --project=desktop-chromium` (la ruta es desde `apps/e2e`) | Antes de guardarlo para todos, si puedes correr Playwright |
| Todo (flujos, pantallas, accesibilidad) | `pnpm --filter @almacen/e2e e2e` | Si cambiaste código de la app |

La prueba «tema radical» del CI hace lo mismo con `docs/temas/radical.json`:
carga el paquete solo en ese navegador, corre axe en 14 pantallas y en la
pistola, recorre el flujo Mover completo y mide que todo lo que se toca en la
pistola siga midiendo al menos 44 × 44 px.

Código: `apps/web/src/lib/themePackage.ts` (copia exacta de
`apps/server/src/core/theme-package.ts`; `temas.test.ts` revisa que sean
iguales), `apps/web/src/lib/theme.ts` (aplica tema y paquete),
`apps/web/src/pages/Appearance.tsx` (pantalla), ajuste `ui.theme_package` en
`apps/server/src/modules/ui.ts`.
