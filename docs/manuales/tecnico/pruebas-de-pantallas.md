# Pruebas de pantallas (Playwright): detalle

Detalle de [apps/e2e](../../../apps/e2e/README.md). Las rutas como `tests/…`,
`scripts/…` y `capturas/…` son relativas a la carpeta `apps/e2e/`.

Abren almacen-abierto en navegadores reales y lo usan como lo haría una
persona: instalan, entran con segundo factor, mueven inventario en la terminal
RF, escanean con pistola y con cámara, se quedan sin red a mitad del surtido y
recorren todas las pantallas. Aparte, el mismo paquete toma las capturas de
los manuales.

## Qué se prueba

| Archivo | Qué hace |
|---|---|
| `tests/seed.setup.ts` | Instala desde cero con `SETUP_TOKEN`: organización `E2E`, administrador con MFA (TOTP), operador, almacenes `CDMX` y `ESC` e inventario inicial. Guarda las sesiones en `.auth/` |
| `tests/app.spec.ts` | El operador mueve inventario en la pantalla RF; un dato equivocado muestra el error del servidor y no mueve nada; el administrador entra con segundo factor y ve auditoría y personalización |
| `tests/escaner.spec.ts` | Escáner simulado: la pistola se acepta y el tecleo a mano se rechaza donde se exige escanear; la cámara lee un código de barras |
| `tests/sin-red.spec.ts` | Se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar; lo que otra persona ya tomó aparece como conflicto claro |
| `tests/accesibilidad.spec.ts` | WCAG 2.2 AA con axe (`@axe-core/playwright`): falla con violaciones serias o críticas en la entrada, 14 pantallas, la pistola, el aviso de sesión y los dos modos de alto contraste (axe solo en Chromium). Además: 44 px en la pistola, letra al 200 % sin scroll horizontal, pistola solo con teclado y "Seguir conectado". Ver `docs/manuales/accesibilidad.md` |
| `tests/pantallas.spec.ts` | Cada pantalla de la lista `RUTAS` abre sin errores de JavaScript, muestra su título y no se desborda a lo ancho; el menú del celular; la apariencia cambia al instante y avisa si un color no se lee; cada flujo RF abre y regresa; el asistente simulado contesta |

Cada prueba corre en cinco combinaciones (`playwright.config.ts`):

| Proyecto | Navegador | Pantalla |
|---|---|---|
| `desktop-chromium` | Chromium | Escritorio, con cámara falsa |
| `desktop-firefox` | Firefox | Escritorio |
| `tablet-webkit` | WebKit (motor de Safari) | iPad (gen 7) |
| `mobile-chromium` | Chromium | Pixel 7, con cámara falsa |
| `mobile-webkit` | WebKit | iPhone 14 |

En el CI corren en el trabajo `e2e` de `.github/workflows/ci.yml`; si algo
falla, el reporte HTML se sube como artefacto por 7 días.

## Correrlas en tu computadora

Necesitas Node 22, pnpm 10 y un Postgres 16 local en el que el usuario de
`TEST_ADMIN_DATABASE_URL` pueda crear bases.

```bash
pnpm install
pnpm build                                   # el servidor y la web compilados (las pruebas usan dist/)
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e               # las cinco combinaciones
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # solo celular Android
pnpm --filter @almacen/e2e exec playwright show-report                                      # ver el reporte
```

`scripts/start-server.mjs` arranca el servidor por ti: **borra y crea** la base
`almacen_e2e` (con `TEST_ADMIN_DATABASE_URL`, por defecto
`postgres://postgres:postgres@localhost:5432/postgres`), escucha en el puerto
8091, genera un `SETUP_TOKEN` por corrida, sube los límites de peticiones (las
pruebas entran muchas veces desde la misma IP) y usa `AI_PROVIDER=simulado`
para que el asistente conteste sin llaves ni red. Nunca lo apuntes a una base
con datos reales.

Las pruebas comparten la base y corren en serie (`workers: 1`); cada prueba
crea sus propios datos con un sufijo por proyecto para no chocar.

## Escáner simulado

- **Pistola RF** (Zebra con DataWedge, Honeywell o cualquier lector en modo
  teclado): la prueba escribe el código con 5 ms entre teclas y manda Enter,
  como lo hace una pistola real.
- **Persona tecleando**: 120 ms entre teclas. En un almacén donde el flujo
  exige escanear (`ESC`), la pantalla responde "Aquí hay que escanear, no
  escribir." El umbral está en `apps/web/src/rf/ScanField.tsx` (una pistola
  tarda menos de unos 35 ms por tecla).

## Cámara falsa

`scripts/camara-falsa.mjs` genera `.camara/codigo.y4m`: un video de 640×480
con un código Code 128 que dice `A-01`, dibujado con el mismo codificador que
las etiquetas del servidor (`apps/server/dist/labels/code128.js`). Chromium lo
recibe como si fuera la cámara del teléfono:

```
--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
--use-file-for-fake-video-capture=.camara/codigo.y4m
```

La prueba abre "Mover", toca **Cámara** y espera a que el flujo avance solo al
siguiente paso. Solo corre en Chromium: Firefox y WebKit no aceptan un video
como cámara simulada (la prueba se salta ahí con un motivo). En un teléfono
real, Chrome en Android usa `BarcodeDetector` y Safari usa ZXing.

## Sin red

`tests/sin-red.spec.ts` usa `context.setOffline(true)` para cortar la red del
navegador a mitad del surtido, como pasa entre racks metálicos o en cámaras de
refrigeración. Comprueba que:

1. Con red, la terminal guarda sus tareas.
2. Si la respuesta del servidor se pierde, el comando queda en la cola con la
   **misma llave de idempotencia** y al reenviarse no se duplica (un solo
   movimiento de surtido).
3. Sin red, se siguen viendo las tareas guardadas y lo que se confirma queda
   en cola.
4. Si mientras tanto otra persona tomó la misma tarea, al volver la red el
   comando aparece como conflicto claro en **Sin enviar**, no se pierde.

## Agregar una pantalla a las pruebas

Al crear una ruta en `apps/web/src/App.tsx`, agrégala a `RUTAS` en
`tests/pantallas.spec.ts` con una expresión que encuentre su título:

```ts
['/mi-pantalla', /mi pantalla/i],
```

Con eso queda probada en las cinco combinaciones.

## Capturas para los manuales

`playwright.capturas.config.ts` no prueba nada: recorre la app sembrada y
guarda imágenes. Tamaños: `escritorio` (1366×860), `tableta` (iPad Mini) y
`celular` (Pixel 7). Convención de los manuales:

```
docs/img/<variante>/<tamaño>/<nombre>.png
  variante: estandar | farmacia | frio | moda | refacciones
```

`estandar` sale de la demo general (`pnpm db:seed` y `pnpm simulate`) y cada
nicho de `pnpm seed:nicho <nombre>`, con su tema visual. Las toma el flujo
`.github/workflows/capturas.yml` y las deja en la rama `capturas`, nunca en
`main`. A mano:

```bash
createdb almacen_demo
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_demo
export DEMO_SEED_OUTPUT=$PWD/apps/e2e/.demo-passwords.json
pnpm build
pnpm db:seed && pnpm simulate -- --rounds 4 --seed 7
PORT=8092 WEB_DIST=$PWD/apps/web/dist RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js &
pnpm --filter @almacen/e2e exec playwright install chromium webkit
pnpm --filter @almacen/e2e exec playwright test -c playwright.capturas.config.ts
```

Las capturas de cada función del asistente y del diseñador
(`capturas/asistente-disenador.capturas.ts`, solo en `estandar`) necesitan
dos servidores más sobre la misma base, uno en pruebas y otro en producción:
la configuración los levanta sola en los puertos 8093 y 8094 (detalle y
lista de nombres en [capturas/README.md](../../../apps/e2e/capturas/README.md)).

`capturas/sesiones.setup.ts` entra con las contraseñas temporales de la demo
(las lee de `DEMO_SEED_OUTPUT`), las cambia por otras al azar y guarda las
sesiones. Los datos son inventados; revisa las imágenes antes de publicarlas.

Archivos que `.gitignore` deja fuera del repositorio: `.auth/`, `.camara/`,
`.claves/`, `.demo-passwords.json`, `.e2e-secrets.json`, `playwright-report/` y
`test-results/`. Aun así, `.demo-passwords.json` y `.claves/` guardan
contraseñas temporales: bórralos al terminar o guárdalos fuera de la carpeta del
repositorio (`DEMO_SEED_OUTPUT=/tmp/...`).
