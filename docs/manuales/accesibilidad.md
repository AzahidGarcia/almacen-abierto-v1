# Manual de accesibilidad

La meta de almacen-abierto es cumplir **WCAG 2.2 nivel AA** en la web y en la
pistola RF. Este manual dice qué ayudas hay, cómo se activan, cómo se prueba y
qué falta comprobar en equipos reales.

Para quién es: operación de piso, supervisión y quien administra la
instalación. Lo técnico (archivos y pruebas) está al final.

## 1. Dónde se activa cada ayuda

```mermaid
flowchart LR
  A(["Mi perfil → Accesibilidad"]) --> B["Contraste, letra, animaciones,<br/>pitido, vibración, voz, aviso de sesión"]
  B --> C["Se ve al instante"]
  C --> D{"¿Hay red?"}
  D -->|sí| E(["Guardado para la persona:<br/>la sigue a cualquier equipo"])
  D -->|no| F["Guardado en el dispositivo"]
  F --> E
```

Casi todo está en **Mi perfil → Accesibilidad** (menú *Tú → Mi perfil*, o el
enlace "Ayudas de accesibilidad" al pie del menú de Piso). Cada cambio se ve al
instante y se guarda para la persona: la sigue a cualquier pistola, celular o
computadora con la que entre. Si no hay red, queda guardado en el dispositivo y
se sube después.

| Ayuda | Para qué sirve | Por defecto | Cómo se activa |
|---|---|---|---|
| Contraste | Alto contraste claro (negro sobre blanco) u oscuro (blanco y amarillo sobre negro), además de los temas de la organización. Bordes gruesos, enlaces subrayados, foco muy visible. | Igual que el sistema operativo: si el teléfono o la computadora pide más contraste, se activa solo | Mi perfil → Accesibilidad → Contraste |
| Tamaño de letra | Agranda toda la letra y los botones hasta el doble, encima del tamaño que fijó la organización. También respeta el tamaño de letra del teléfono o del navegador. | 100 % | Mi perfil → Accesibilidad → Tamaño de letra |
| Quitar animaciones | Sin transiciones ni movimiento | Igual que el sistema operativo | Mi perfil → Accesibilidad |
| Pitido al leer | Agudo y corto = lectura buena. Dos tonos graves = error. Se distingue sin mirar la pantalla. | Prendido | Mi perfil → Accesibilidad → Pistola: sonido y vibración (con volumen y botones de prueba) |
| Vibración | Vibra corto al leer bien y tres veces al fallar | Prendida | Mismo lugar. Safari en iPhone no deja vibrar a las páginas web: ahí solo suena |
| Voz: leer la instrucción | Cada paso de la pistola se lee en voz alta ("Escanea la ubicación A 01 02") | Apagada | Mi perfil → Accesibilidad → Pistola: voz. Con velocidad ajustable y botón "Probar voz" |
| Voz: confirmar hablando | Decir el dígito de control de la ubicación, los últimos 4 del artículo, la cantidad o "listo" en lugar de escanear | Apagada. Solo aparece si el navegador puede escuchar | Mismo lugar |
| Aviso de sesión | Avisa antes de que termine la sesión y deja seguir conectado con un botón | Lo que fije la organización (5 minutos) | Mi perfil → Accesibilidad → Tiempo de sesión |

Quien administra fija para toda la organización, en **Ajustes**:

| Ajuste | Qué hace | Valor por defecto |
|---|---|---|
| `security.session_hours` | Horas que dura una sesión desde que se entra o se extiende (1 a 24) | 12 (o la variable `SESSION_HOURS`) |
| `security.session_warning_minutes` | Minutos antes de expirar en que aparece el aviso (1 a 120). Cada persona puede pedir otro valor | 5 |

Una sesión nunca dura más de 7 días desde que se entró, aunque se extienda
muchas veces. Extender queda en la auditoría (`auth.session_extend`).

## 2. Pistola RF

- **Una cosa a la vez.** Cada paso pide un solo dato. El campo de captura
  recibe el foco solo, así la pistola (que funciona como teclado) escribe ahí
  sin tocar la pantalla.
- **Botones grandes.** Todo lo que se toca en la pistola mide al menos
  44 × 44 px (WCAG pide 24; 44 es nuestra meta para guantes). Hay una prueba
  automática que lo mide.
- **Sin gestos obligatorios.** No hay que deslizar, pellizcar ni mantener
  presionado. Todo se hace con un toque, con el teclado o con un interruptor
  (switch).
- **El resultado se anuncia.** "Hecho.", los avisos y los errores se leen en
  el lector de pantalla en cuanto aparecen (los errores interrumpen). El
  nombre del campo incluye la instrucción: "Captura: Escanea la ubicación A-01".
- **Avance.** La barra de avance dice "Paso 2 de 4" al lector de pantalla.
- **Equipos conectados.** Arriba de la pistola se ve, en texto y no solo en
  color, qué escáner o báscula está conectado (*Báscula: 1.250 kg (estable)*).
  Conectar y desconectar se anuncia; el peso no (cambia muchas veces por
  segundo y no dejaría oír nada más). Lo que lee un escáner USB o de anillo
  entra al mismo campo, con el mismo pitido. Ver
  [Conectar un equipo](equipos/conectar-un-equipo.md).

### Surtido por voz

```mermaid
flowchart TD
  A(["Paso de la pistola"]) --> B["Se lee en voz alta"]
  B --> C{"¿Confirmar hablando activo y<br/>el flujo no exige escanear?"}
  C -->|no| S["Escanear como siempre"]
  C -->|sí| D["Escucha: dígito de control, últimos 4,<br/>cantidad, listo u opción"]
  D --> E{"¿Coincide?"}
  E -->|sí| F(["Mismo comando que con escáner;<br/>el servidor valida igual"])
  E -->|no| G["Tono de error y el motivo"]
  G --> D
  G -.-> S
  S --> F
  A -.->|Alt+R| B
```

1. Mi perfil → Accesibilidad → Pistola: voz → marca "Leer en voz alta cada
   instrucción". Prueba con "Probar voz" y ajusta la velocidad.
2. Si el navegador puede escuchar, aparece "Confirmar hablando". Márcalo.
3. En la pistola, cada paso se lee solo. Al terminar de leer, escucha. Di:
   - en una ubicación: su **dígito de control** (dos cifras impresas en la
     etiqueta del rack) o el código completo;
   - en un artículo, lote o contenedor: sus **últimos 4 caracteres** o el
     código completo;
   - en una cantidad: el número ("doce" o "uno dos"), o **"listo"** para
     aceptar la cantidad que propone la tarea;
   - en una elección (motivo, estado): el nombre de la opción.
4. Si no coincide, suena el error y se dice por qué. Puedes volver a hablar
   con "Confirmar por voz" o simplemente escanear.
5. **Alt+R** (o el botón "Repetir instrucción") vuelve a leer el paso.

Reglas que no cambian con la voz:

- Es solo otra forma de capturar **el mismo dato**. El comando que llega al
  servidor es idéntico y el servidor lo valida igual que siempre.
- Donde el almacén exige escanear (variante con `requireScan`), la voz lee la
  instrucción pero **no** acepta confirmaciones habladas.
- **Dígito de control.** Son dos cifras calculadas del código de la ubicación
  (función `checkDigits` en `apps/web/src/lib/voice.ts`). Se ven en
  **Ubicaciones** (columna `control_voz`) y salen en el CSV para imprimirlos en
  las etiquetas de rack. No son secretos: solo evitan confirmar de memoria sin
  estar frente a la ubicación.
- **Privacidad.** En Chrome, Edge y Android el reconocimiento de voz suele
  mandar el audio al servicio del fabricante del navegador. Si tu política no
  lo permite, deja apagada la confirmación hablada (la lectura en voz alta se
  hace en el propio dispositivo).

| Navegador | Leer en voz alta | Confirmar hablando |
|---|---|---|
| Chrome / Edge (escritorio y Android, incluidas terminales RF con Android) | Sí | Sí |
| Safari (iPhone, iPad, Mac) | Sí | Sí en versiones recientes; si no existe, la opción no aparece |
| Firefox | Sí | No: la opción no aparece y todo sigue por escaneo |

## 3. Teclado, interruptores (switch) y foco

```mermaid
flowchart LR
  A(["Pantalla nueva"]) --> B["Foco al título"]
  B --> C["Primer Tab: saltar al contenido"]
  C --> D["Tab entre controles en orden de lectura"]
  D --> E["Enter o Espacio activan"]
  E --> F(["El interruptor recorre lo mismo que Tab"])
  D -.->|aviso de sesión| G["Alt+X: seguir conectado"]
```

Todo se puede usar sin mouse ni pantalla táctil.

| Tecla | Qué hace |
|---|---|
| Tab / Mayús+Tab | Siguiente / anterior control, en el orden en que se lee la pantalla |
| Primer Tab de cada pantalla | "Saltar al contenido": brinca el menú |
| Enter | Confirma la captura (la pistola lo manda sola); activa enlaces y botones |
| Espacio | Activa el botón o la casilla con foco |
| Flechas | Mueven dentro de listas, barras y tablas con foco (las tablas largas se desplazan con las flechas) |
| Esc | Cierra el menú del celular y regresa el foco al botón del menú |
| Alt+R | Pistola: repetir la instrucción (voz y lector de pantalla) |
| Alt+X | Seguir conectado cuando aparece el aviso de sesión |

Más detalles:

- El foco siempre se ve: un anillo de dos tonos (oscuro y de acento) que se
  distingue sobre fondos claros y oscuros. La barra superior fija no tapa el
  elemento con foco.
- Al cambiar de pantalla, el foco va al título de la nueva pantalla.
- Los encabezados de las tablas son botones: ordenan con Enter o Espacio y el
  lector dice si el orden es ascendente o descendente.
- Con el menú del celular cerrado, sus enlaces salen del orden de Tab.
- **Interruptores (switch).** Los sistemas de acceso por interruptor (Switch
  Control de iOS, Acceso con interruptores de Android) recorren los mismos
  controles que Tab y los activan como Enter, así que funcionan igual.

## 4. Lectores de pantalla

| Lector | Plataforma | Estado |
|---|---|---|
| NVDA | Windows, con Chrome o Firefox | Revisado en teoría (roles, nombres, regiones vivas según WAI-ARIA y axe). **Falta probar con una persona usuaria.** |
| JAWS | Windows | Igual que NVDA. **Falta probar.** |
| VoiceOver | macOS (Safari) y iPhone/iPad | Revisado en teoría. **Falta probar en dispositivo real**, en especial el aviso de sesión y "Hecho." repetido. |
| TalkBack | Android y terminales RF con Android | Revisado en teoría. **Falta probar en una terminal RF real**, con la pistola escribiendo en el campo mientras TalkBack habla. |
| Narrador | Windows | Sin revisar. |

Qué se anuncia:

- Resultado de cada comando de la pistola ("Hecho.", "Sin señal: quedó
  guardado…", errores del servidor). Errores: de inmediato. Lo demás: cuando el
  lector termina lo que estaba diciendo.
- "Leíste X, no coincide con lo esperado", "Aquí hay que escanear, no escribir".
- El aviso de sesión por terminar, el último minuto y "Sesión extendida hasta
  las…".

## 5. Letra, zoom y colores

- Todo el tamaño sale de `rem`: respeta el tamaño de letra del teléfono o del
  navegador y el zoom hasta 200 % sin cortar texto ni crear scroll horizontal
  (hay una prueba automática con la letra al doble en la pistola y en Mi perfil).
- El texto secundario (gris) se calcula para no bajar de 4.5:1 contra el fondo
  en ningún tema. Antes, seis de los once temas quedaban entre 4.2 y 4.4:1.
- La pantalla de Apariencia (Personalizar) ya avisaba si un tema propio queda
  ilegible y el servidor rechaza contrastes menores a 4.5:1.
- Windows en modo "Contraste alto" del sistema: la app usa los colores del
  sistema para el foco y la barra de avance.
- Si tienes activado el alto contraste personal, la vista previa de
  Personalizar → Apariencia se ve con tu contraste, no con el tema que estás
  editando. Para revisar un tema, pon Contraste en "Normal".

## 6. Cómo se prueba

```mermaid
flowchart LR
  A(["Cada CI"]) --> B["axe WCAG 2.2 A y AA en pantallas,<br/>pistola, alto contraste y asistente"]
  B --> C["44 px, letra al 200 %,<br/>solo teclado, aviso de sesión"]
  C --> D{"¿Violación seria o crítica?"}
  D -->|sí y no está en EXCEPCIONES| X(["CI en rojo"])
  D -->|no| E(["Verde"])
  E -.->|axe ve la mitad| F["Pruebas con personas: sección 7"]
```

- **Automático (cada CI):** `apps/e2e/tests/accesibilidad.spec.ts` usa
  `@axe-core/playwright` (motor axe de Deque) con las reglas de WCAG 2.0, 2.1 y
  2.2 A y AA. Falla con cualquier violación de impacto serio o crítico en:
  entrada, Piso, Tareas, Inventario, Recepción, Pedidos, Olas, Ubicaciones,
  Ajustes, Personalizar, Auditoría, Reportes, Roles, Comandos, Mi perfil, la
  pistola (menú, flujo Mover y un error), el aviso de sesión, los dos modos de
  alto contraste, la pantalla Equipos y cada paso del asistente "Conectar un
  equipo" (tarjetas, pregunta con ayuda, datos con errores, token y prueba de
  báscula). Además mide los 44 px de la pistola, la letra al 200 %, el
  uso completo de la pistola solo con teclado y el aviso de sesión con
  "Seguir conectado".
- **Con otro tema (ola 6):** la misma revisión se repite con un tema
  "radical" (`docs/temas/radical.json`: oscuro, letra de máquina de escribir,
  esquinas rectas, CSS propio) en las 14 pantallas, la pistola y el flujo
  Mover completo, para demostrar que cambiar la apariencia no rompe flujos ni
  accesibilidad. Las pruebas buscan roles, etiquetas y textos, no clases CSS.
  Los paquetes de tema pasan por un validador que rechaza lo que rompería
  estas reglas: [manual de temas](temas.md).
- **Primera corrida en CI (ola 4):** axe encontró pestañas sin `role="tab"`
  en Ubicaciones (y el mismo patrón en Reglas → Ocupación). Se corrigieron en
  la app: cada pestaña dice cuál está abierta (`aria-selected`). En la misma
  revisión, la lista de Comandos (que se desplaza) ahora recibe foco y cada
  comando es un botón, y la vista previa de Apariencia tiene `role="group"`
  para que su nombre sea válido.
- **Excepciones:** si una regla no se puede cumplir aún, va en la lista
  `EXCEPCIONES` de esa prueba con su motivo; aparece como anotación en el
  reporte de cada corrida. Hoy la lista está vacía.
- **Servidor:** `apps/server/test/accesibilidad.test.ts` (preferencias por
  persona, validación, auditoría, duración y extensión de sesión, límite de
  7 días). **Web:** `apps/web/src/lib/voice.test.ts` (cómo se interpreta lo
  que se dice) y `apps/web/src/lib/devices.test.ts` (lectura de básculas y
  escáneres HID). El asistente de equipos también se recorre con teclado en
  `apps/e2e/tests/equipos.spec.ts` (el foco va al título de cada paso y al
  primer campo con error).
- axe encuentra alrededor de la mitad de los problemas de accesibilidad. Lo
  demás necesita personas: ver la sección 7.

## 7. Lo que falta comprobar en el mundo real

- Una persona que use cada lector de pantalla de la tabla de la sección 4
  recorriendo recepción, surtido y conteo.
- Terminal RF Android real (Zebra, Honeywell o similar) con guantes, TalkBack y
  el pitido en un almacén ruidoso. Confirmar que el volumen alcanza.
- Surtido por voz con ruido de montacargas y con acentos regionales; medir
  cuántas confirmaciones habladas se entienden a la primera.
- Imprimir el dígito de control en las etiquetas de rack (hoy sale en la
  pantalla de Ubicaciones y en su CSV; la plantilla ZPL de etiquetas de
  ubicación todavía no lo incluye).
- Lectores de pantalla con el aviso de sesión mientras la pistola escribe.
- Las pantallas que no están en la lista de axe (por ejemplo Reglas propias,
  Integraciones, Migración) se revisaron solo a mano; conviene sumarlas.

## 8. Para quien programa

| Pieza | Archivo |
|---|---|
| Preferencias (dispositivo y servidor) | `apps/web/src/lib/a11y.ts` |
| Anuncios (regiones `aria-live`) | `apps/web/src/lib/announce.ts` |
| Voz: leer, escuchar, dígito de control | `apps/web/src/lib/voice.ts`, `apps/web/src/rf/VoiceAssist.tsx` |
| Aviso de sesión | `apps/web/src/components/SessionTimer.tsx` |
| Pantalla de preferencias | `apps/web/src/components/AccessibilityPrefs.tsx` |
| Colores de alto contraste y texto secundario legible | `apps/web/src/lib/theme.ts`, `apps/web/src/styles.css` (sección "Accesibilidad") |
| Comando y consulta | `me.set_accessibility`, `view.my_accessibility` en `apps/server/src/modules/accessibility.ts` |
| Sesión | `GET /api/auth/session`, `POST /api/auth/session/extend` en `apps/server/src/http/app.ts` |
| Columna de preferencias | migración `150_accesibilidad.sql` (`wms.app_user.a11y_prefs`) |

Reglas para pantallas nuevas: todo campo con `<label>` o `aria-label`; botones
de solo ícono con `aria-label`; avisos con `Notice` (ya es región viva);
nada de `px` para letra; probar con Tab antes de terminar; y agregar la
pantalla a `PANTALLAS_ADMIN` en la prueba de accesibilidad.
