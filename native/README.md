# native/: prototipo de rutas calientes (Rust y SQL)

Experimento de la ola 4 para responder una pregunta con números: **¿conviene
escribir en Rust el núcleo de "mover inventario" (y de la asignación de
surtido)?** El servidor no usa nada de esta carpeta y nada de aquí se instala.

En la ola 6 la función SQL se pasó al servidor como la migración 200
(`wms.mover_rapido`, llamada desde el handler de `inventory.move`), con su
prueba de paridad en `apps/server/test/mover-paridad.test.ts` y una guardia de
reglas en `apps/server/test/mover-guardia.test.ts`. Lo de aquí se queda como
evidencia de la medición original; si cambias la lógica, cámbiala en el
servidor (ver el manual técnico, sección 15.2).
La respuesta y los números están en
[docs/adr/0009-rust-rutas-calientes.md](../docs/adr/0009-rust-rutas-calientes.md).

## Qué hay

| Archivo | Qué es |
|---|---|
| `sql/mover_rapido.sql` | Esquema `wms_proto`: `hechos_mover()` (una consulta que junta todo lo que hay que saber para mover) y `mover()` (el comando `inventory.move` completo en una sola llamada, PL/pgSQL). No es una migración. |
| `rust/` | `mover-rs`, el mismo camino rápido escrito en Rust con tokio-postgres: modo `cliente` (2 viajes a la base) y modo `funcion` (llama `wms_proto.mover()`). |
| `bench/variantes.ts` | Las variantes desde Node: el bus de siempre, el camino rápido en TypeScript (2 viajes) y la llamada a la función (1 viaje). |
| `bench/paridad.ts` | La prueba: para los mismos datos y movimientos, cada variante debe dejar la base igual que el comando normal. |
| `bench/medir.ts` | La medición: viajes por movimiento, movimientos por segundo, mediana, p95 y CPU por movimiento de Node, de Rust y de Postgres. |

**Camino rápido = solo el caso común.** Si el movimiento se sale de lo común
(lote, serie, dueño escaneado, bloqueo, capacidad por peso o volumen, reglas
propias, grupos de almacenamiento, ubicación de un dueño, temperatura distinta,
altura, slots, compartimentos, mezclas prohibidas, saldo insuficiente, usuario
congelado, capas locales del comando) no se intenta imitar: se deshace todo y
se ejecuta el comando de siempre, que da el resultado o el mensaje de error de
siempre. Por eso el estado final es idéntico.

## Cómo correrlo

Necesita Postgres local (como las pruebas del servidor) y, para las variantes
de Rust, el binario compilado:

```bash
cd native/rust && cargo build --release && cd ../..
cd apps/server
# Prueba de paridad (sale con código 1 si alguna variante deja la base distinta)
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
# Medición (tarda unos minutos)
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

Variables de la medición: `MEDIR_TOTAL` (5000), `MEDIR_CONCURRENCIA` ("1,50"),
`MEDIR_REPETICIONES` (3), `MEDIR_PEDIDOS` (400), `MEDIR_SURTIDO` (0 para no
medir la asignación). Las bases que crea (`<BENCH_DATABASE_NAME>`, `_m`,
`_par`, `_normal`) son desechables.

Revisión de tipos y estilo de esta carpeta:

```bash
apps/server/node_modules/.bin/tsc -p native/bench/tsconfig.json
pnpm lint
cd native/rust && cargo clippy --release
```

## Cómo se mide el CPU

- Node: `process.cpuUsage()` del proceso que corre la variante.
- Rust: `/proc/self/stat` del binario.
- Postgres: suma de `/proc/<pid>/stat` de los procesos que atienden la base de
  la corrida (Postgres pone el nombre de la base en el título de cada proceso;
  así no se cuentan los de otras bases). No incluye procesos compartidos como
  el escritor de WAL.
- Viajes a la base: un proxy TCP cuenta cuántas veces el cliente vuelve a
  escribir después de recibir respuesta, con una sola conexión. El camino
  rápido en TypeScript marca 3 aunque espera 2 veces: postgres.js manda lo que
  pasa de 1 KB de inmediato y el resto un instante después, sin esperar
  respuesta (`connection.js`, función `write`).
