# Capturas para el README y los manuales

Estas pruebas recorren la app con datos de demostración y guardan una imagen por pantalla. No prueban funciones (eso lo hacen `tests/`), pero sí fallan si una pantalla da error o queda vacía cuando debería mostrar datos, para que un manual nunca enseñe una pantalla en blanco.

Las toma el flujo `.github/workflows/capturas.yml` cuando llega a `main` un cambio de la app o de la demo (o a mano con "Run workflow"), y quedan en la rama `capturas` del repositorio (nunca en `main`). Quien mantiene el proyecto las copia a `docs/img/` en un commit normal.

## Cómo se nombran

```
docs/img/<variante>/<tamaño>/<nombre>.png
```

| Variante | Qué es | Almacén | Tema | Se siembra con |
|---|---|---|---|---|
| `estandar` | Demo general, almacén de alimentos con caducidad | ALI | Grafito | `pnpm db:seed` + `pnpm simulate` |
| `farmacia` | CEDIS farmacéutico "Botica Alameda" | FAR | Botica | `pnpm seed:nicho farmacia` |
| `frio` | Frigorífico "Cumbre Fría" | CFR | Glaciar | `pnpm seed:nicho frio` |
| `moda` | E-commerce de moda "Paso Firme" | MOD | Pasarela | `pnpm seed:nicho moda` |
| `refacciones` | Refaccionaria "El Pistón" | REF | Taller | `pnpm seed:nicho refacciones` |

Las marcas son ficticias. Cada nicho va en su propia organización dentro de la misma base, así que sus usuarios solo ven su almacén.

Tamaños: `escritorio` (1366 x 860), `tableta` (iPad Mini) y `celular` (Pixel 7). Todo con Chromium.

Nombres:

- `login`: inicio de sesión. Antes de entrar no se sabe el almacén, así que se ve con el tema por omisión en todas las variantes.
- `rf-menu`, `rf-recibir`, `rf-surtir`, `rf-contar`, `rf-mover` y `rf-mover-paso` (un movimiento a medio capturar): pantallas de la terminal del operador.
- `menu-celular`: el menú abierto, solo en celular.
- `apariencia`: Personalizar a página completa, solo escritorio y tableta.
- `tema-bosque`, `tema-oceano`, `tema-arena`, `tema-noche`: vista previa de esos temas sobre Indicadores, solo en la variante `estandar`, en escritorio y tableta.
- Una por pantalla, con el nombre de su ruta sin la diagonal: `inventario`, `tareas`, `pedidos`, `empaque`, `recepcion`, `control`, `olas`, `andenes`, `cargas`, `patio`, `labor`, `devoluciones`, `trabajo-vas`, `aprobaciones`, `indicadores`, `cobro`, `asistente`, `migracion`, `integraciones`, `ubicaciones`, `reglas`, `reglas-propias`, `contenedores` (con el árbol de la tarima `TAR-<almacén>-001` abierto), `reportes`, `roles`, `campos`, `ajustes`, `personalizar`, `disenador`, `auditoria`, `seguridad`, `comandos`, `pendientes`, `perfil`.

En escritorio y tableta van todas. En celular solo las de piso: `login`, `menu-celular`, `rf-*`, `inventario`, `tareas`, `pedidos`, `recepcion`, `control`, `cargas`, `patio`, `aprobaciones`, `indicadores` y `contenedores`.

Normas de seguridad por ubicación, solo en la variante `estandar` (la demo las trae encendidas y tiene un saco de 50 kg, `ALI-AZUCAR-50K`; ver `pesado` en `variantes.ts`):

- `normas-seguridad-rechazo`, en los tres tamaños: la pistola rechaza subir un saco al nivel 3 (`S-01-03-01`) y sugiere una ubicación de abajo. No mueve nada.
- `reglas-seguridad-ubicacion`, en escritorio y tableta: Reglas › Seguridad por ubicación › "¿Entra aquí?" con el mismo saco y la misma ubicación.

Asistente y diseñador, una captura por función, solo en la variante `estandar` (`asistente-disenador.capturas.ts`; la lista vive en `recorrido.ts`):

- Asistente (chatbot), en los tres tamaños: `chatbot-panel`, `chatbot-pregunta`, `chatbot-propuesta` (con la entrada exacta del comando abierta), `chatbot-confirmar` (CONFIRMAR escrito), `chatbot-ejecutado`, `chatbot-error-traza`, `chatbot-escenarios-descripcion`, `chatbot-escenarios-matriz` y `chatbot-escenarios-produccion` (el plan bloqueado). Se toman en el almacén `REF` de la demo, que tiene artículos sin lote para que el movimiento propuesto se pueda ensayar.
- Diseñador, en escritorio y tableta. Pestaña Pistola (RF): `disenador-rf-flujos`, `disenador-rf-diagrama`, `disenador-rf-agregar-paso`, `disenador-rf-mover-pasos`, `disenador-rf-revision`, `disenador-rf-borrador`, `disenador-rf-publicar`, `disenador-rf-versiones`, `disenador-rf-regresar`, `disenador-macros` y `disenador-textos`. Pestaña Procesos del sistema: `disenador-procesos-lista`, `disenador-procesos-recepcion`, `disenador-procesos-agregar`, `disenador-procesos-revision` y `disenador-procesos-publicar`.

Lo que estas pruebas publican se deja como estaba: el flujo y los textos publicados se regresan a lo de fábrica, y cada tamaño usa un flujo, un comando y un proceso distintos para no chocar cuando corren al mismo tiempo. El movimiento que ejecuta el asistente es de una pieza en `REF`, que no sale en otras capturas.

### Servidores del asistente

El asistente se porta distinto según el ambiente: en producción ejecutar pide escribir CONFIRMAR y las pruebas de escenarios se rechazan; en pruebas sí corren. Por eso `playwright.capturas.config.ts` levanta, además del servidor principal, dos servidores sobre la misma base (`DATABASE_URL`), sin migraciones ni worker: `APP_ENV=pruebas` en el puerto 8093 y `APP_ENV=produccion` en el 8094 (`SERVIDORES_ASISTENTE` en `variantes.ts`). La sesión guardada sirve en los tres porque la cookie de `localhost` no depende del puerto. Si ya los tienes arriba, se reusan; para usar otros, define `CAPTURAS_PRUEBAS_URL` y `CAPTURAS_PRODUCCION_URL`. La preparación de la variante estándar enciende el asistente (`ai.enabled`) con el proveedor simulado.

La lista vive en `recorrido.ts`: para agregar una pantalla, agrega su fila ahí (con lo que debe aparecer para no estar vacía y la consulta que la alimenta). Para agregar una variante, agrégala en `variantes.ts` y siémbrala en el flujo.

## De dónde salen los datos

La siembra de cada variante deja un almacén con su operación del día. Después, `pnpm demo:pantallas` completa ese almacén para que cada pantalla tenga algo real que mostrar, usando solo comandos del sistema (`apps/server/src/demo/pantallas.ts`): una recepción a medio recibir y un ASN por llegar, un plan de conteo abierto, una plantilla de ola, un pedido surtido esperando caja, un pedido con etiquetado (VAS) en una carga con dos paradas, el patio con dos puertas, una cita y dos remolques, estándares de labor y un tiempo indirecto, una RMA recibida a inspección, una tarima americana con dos cajas armadas, una ubicación bloqueada por mantenimiento, un ajuste grande esperando aprobación, tarifas y cobro del mes, un punto de entrada del ERP, dos campos personalizados, un reporte guardado, familias y grupos de almacenaje, y dos reglas propias (una en prueba y otra en borrador).

## Cómo correrlas en tu máquina

Necesitas Postgres y Chromium de Playwright (`pnpm --filter @almacen/e2e exec playwright install chromium`).

1. Compila y siembra una base nueva. Cada siembra deja las contraseñas temporales en un archivo que solo tú puedes leer (permisos 600) y no las imprime:

   ```sh
   pnpm build
   export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_capturas
   export CAPTURAS_CLAVES=$PWD/apps/e2e/.claves
   createdb -h localhost -U postgres almacen_capturas
   mkdir -p "$CAPTURAS_CLAVES" && chmod 700 "$CAPTURAS_CLAVES"

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/estandar.json" pnpm db:seed
   pnpm simulate -- --rounds 4 --seed 7
   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/farmacia.json" pnpm seed:nicho farmacia
   pnpm demo:pantallas -- --almacen FAR --admin admin_farmacia --supervisor far_supervisor --operador far_operador
   # igual para frio (CFR, cfr_*), moda (MOD, mod_*) y refacciones (REF, ref_*)
   ```

2. Levanta el servidor con la app compilada:

   ```sh
   PORT=8092 WEB_DIST=$PWD/apps/web/dist SETUP_TOKEN=$(openssl rand -hex 16) \
     RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js
   ```

3. En otra terminal, toma las capturas (con la misma `DATABASE_URL` y la app compilada: Playwright levanta solo los dos servidores del asistente, ver "Servidores del asistente"):

   ```sh
   cd apps/e2e
   CAPTURAS_CLAVES=$PWD/.claves npx playwright test -c playwright.capturas.config.ts
   ```

   Para ir más rápido puedes elegir variantes y tamaños: `CAPTURAS_VARIANTES=estandar,farmacia CAPTURAS_TAMANOS=escritorio`. Solo siembra las variantes que vas a capturar. Otras opciones: `WEB_URL` (otro servidor) y `CAPTURAS_WORKERS` (navegadores en paralelo, 2 por omisión).

Las contraseñas temporales sirven una sola vez: la preparación entra con ellas, las cambia por unas al azar y guarda la sesión en `.auth/`. Para volver a correr la preparación, vuelve a sembrar en una base nueva. Si solo quieres repetir las capturas con las sesiones ya guardadas, agrega `--no-deps`.

## Qué revisa y qué dice cuando falla

- La preparación de cada variante (`sesiones.setup.ts`, no usa navegador) revisa por la API que el almacén tenga su tema y que cada pantalla que debe tener datos los tenga. Si falta algo, falla con la lista: `Variante frio (almacén CFR): estas pantallas quedarían vacías o con error: /cargas: view.loads no regresó datos`.
- Cada pantalla es una prueba (`[farmacia-tableta] › pantalla /patio`). Falla si la API respondió con error o hubo un error de JavaScript al abrirla, si no apareció lo que debe mostrar (`la pantalla quedó vacía (no apareció "main tbody tr")`) o si no se aplicó el tema del almacén. La captura se guarda aunque falle, para ver qué pasó.
- Pantallas que pueden estar vacías sin que sea un error (formularios o listas que dependen del día): `cobro`, `asistente`, `migracion`, `personalizar`, `seguridad`, `comandos`, `pendientes`, `perfil`.

Cuando una pantalla queda vacía, normalmente falta un paso en `apps/server/src/demo/pantallas.ts` o el escenario del nicho cambió; corre `pnpm demo:pantallas` a mano contra tu base y revisa su mensaje, que dice el almacén y el comando que falló.
