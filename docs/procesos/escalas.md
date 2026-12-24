# Escalas de operación: tienda, plaza y almacén

## En una pantalla

- **Qué es:** qué se probó para usar el sistema en una tienda de conveniencia, en una plaza comercial con varios inquilinos y en un almacén grande, cómo se prueba y qué números salieron.
- **Ve directo a:** [2. Cómo operan los tres casos](#2-cómo-operan-los-tres-casos) · [3. Cómo se modeló cada escala](#3-cómo-se-modeló-cada-escala-en-almacen-abierto) · [6. Resultados reales](#6-resultados-reales-en-esta-máquina) · [7. Lo que queda pendiente](#7-lo-que-queda-pendiente-dicho-con-honestidad)

Pregunta del dueño del proyecto: "¿está probado para ser usado para una tienda
de conveniencia, tanto para un centro comercial y también para un almacén?".
Este documento responde con lo que de verdad se probó, cómo se prueba ahora y
qué números salieron en esta máquina.

## 1. Qué se había probado de verdad antes de este trabajo

Revisión hecha leyendo `apps/server/src/demo/`, `apps/server/src/cli/bench.ts`
y `apps/server/test/` en la rama base (commit `4703d90`), sin cambiar código.

**Demo de cinco nichos (`src/demo/niches.ts`, `seed.ts`, `simulate.ts`).**
Monta una organización con cinco almacenes (refacciones, alimentos con
caducidad, e-commerce 3PL, tienda mixta y farmacia), todo con comandos. Cada
almacén es diminuto: de 3 a 5 artículos y de 30 a 60 ubicaciones. El
simulador corre "días" con errores humanos (cantidad mal capturada, acomodo en
otro lugar, faltante en surtido, diferencias de conteo) y `test/demo.test.ts`
verifica que no haya errores internos y que el libro cuadre con los saldos.
Lo que demuestra: que los comandos alcanzan para montar y operar cinco tipos
de almacén y que los errores humanos se corrigen sin borrar. Lo que no
demuestra: nada de volumen, nada de concurrencia, nada de aislamiento entre
dueños.

- "Tienda mixta" (MIX) se parece a una tienda, pero se modeló como un almacén
  que surte pedidos a "Sucursal 1" y "Sucursal 2", no como una tienda que
  recibe de un CEDIS, reabastece su piso de venta y vende. No hay venta, no
  hay reabasto a piso, no hay un solo usuario con celular haciendo todo.
- El nicho e-commerce 3PL tiene dos dueños (MARCA1 y MARCA2), pero todos los
  usuarios de la demo ven todos los dueños. Nadie probó que un usuario de
  MARCA2 no vea lo de MARCA1.
- No existe nada parecido a un centro comercial (inquilinos que comparten
  muelle y cobro por inquilino).

**Prueba de rendimiento (`src/cli/bench.ts`, `pnpm bench`).** Un solo almacén
con 1,000 ubicaciones y 200 artículos, un solo usuario administrador. Mide:
10,000 movimientos con 50 a la vez (saldos cuadran, mediana de respuesta), una
ola de 2,000 líneas, validar 50,000 artículos en ensayo (no los escribe) y
validar 100,000 filas de saldos en ensayo. Lo que demuestra: que el núcleo de
movimientos aguanta concurrencia sin descuadrar y que la importación valida
mucho volumen. Lo que no demuestra:

- 200 artículos no es un almacén grande: las consultas de pantalla nunca se
  midieron con decenas de miles de artículos o ubicaciones guardados de verdad
  (los 50,000 artículos se validan en ensayo y no quedan en la base).
- No mide ninguna pantalla (consultas `view.*`), solo un comando.
- Los 50 "operadores" son el mismo administrador; no hay tareas tomadas por
  personas distintas ni choques por la misma tarea.
- No tiene parámetro de escenario: no hay tienda ni plaza.

**Pruebas automáticas (`apps/server/test/`, 92 casos).** Cubren reglas por
módulo con datos mínimos (un almacén de prueba de 8 ubicaciones). Sobre
alcance solo hay dos casos: un operador limitado a WH1 no mueve en otro
almacén, y el aislamiento entre organizaciones por RLS. Ninguna prueba crea un
usuario limitado por dueño (`ownerCodes`), aunque `user.create` y
`user.set_scope` lo permiten.

**Lo que se encontró al leer el código (antes de probar):**

- El alcance por dueño se guarda (`wms.user_scope.owner_id`) y se carga en el
  actor, pero solo lo revisan los comandos cuyo `scope()` devuelve `ownerId`
  (ASN, recepción, pedidos, corrección de movimientos) y dos consultas
  (`view.inventory`, `view.orders`). `inventory.move`, `inventory.adjust`,
  `inventory.change_status`, los conteos, el reabasto y el cobro solo revisan
  el almacén. Consultas como `view.movements`, `view.lookup`, `view.items`,
  `view.tasks`, `view.asns`, `view.receipts`, `view.count_results`,
  `view.billing` y los indicadores no filtran por dueño.
- Conclusión: antes de este trabajo, en una plaza con inquilinos en el mismo
  almacén, un usuario de un inquilino podía ver y mover inventario de otro.
  Funcionaba para un almacén de un solo dueño o para un 3PL donde todo el
  personal es del operador logístico, no para inquilinos con usuarios propios.

Respuesta corta a la pregunta: antes de este trabajo, **no**. Se había
probado un almacén pequeño por nicho y el núcleo de movimientos con
concurrencia; ni la tienda de conveniencia ni la plaza se habían probado, y el
almacén grande se había probado solo en el núcleo, no en pantallas.

## 2. Cómo operan los tres casos

Resumen hecho con fuentes públicas (sección 9) y con lo que se ve en piso en
implementaciones de WMS. Ningún texto, pantalla ni dato viene de un
proveedor de software; las cifras de tamaño son rangos típicos, no de una
empresa en particular.

### 2.1 Tienda de conveniencia

Formato de menos de 500 m² (la definición de la industria habla de menos de
5,000 ft² y al menos 500 SKU; una tienda típica maneja de 1,500 a 4,000),
abierta muchas horas o 24/7, con una trastienda chica y el piso de venta en
góndolas, refrigeradores y mostrador. Trabajan una o dos personas por turno,
con un celular o una terminal de mano.

| Proceso | Variantes | Excepciones en piso | Quién | Qué se configura |
|---|---|---|---|---|
| Recepción del centro de distribución | Con aviso (ASN) y entrega por contenedor o caja; ventana de entrega fija | Falta o sobra contra el aviso; caja dañada; artículo que no venía; el chofer tiene prisa y no se cuenta todo | Encargado o auxiliar | Tolerancia de recepción; recibir a cuarentena o no |
| Recepción de proveedor directo (pan, leche, refrescos, botanas) | Sin aviso (recepción ciega) con la remisión del chofer; a veces el proveedor acomoda | Fecha de caducidad corta o vencida (se rechaza); cantidad distinta a la remisión; producto no autorizado; el proveedor quiere llevarse merma | Encargado (quien recibe no debe ser quien acomoda, para control) | Pedir lote y caducidad por clase de artículo; vida útil mínima para aceptar |
| Acomodo | Directo al frente de la góndola (perecederos) o a la trastienda (abarrotes en caja) | No cabe en el frente; ubicación equivocada; se deja en el pasillo | Auxiliar | Ubicación fija por artículo; zonas preferidas por clase |
| Reabasto a piso | Por mínimo y máximo del frente; por recorrido de turno | No hay en trastienda (faltante real); hay pero no se encuentra; se sube de más | Auxiliar | Mínimo y máximo por artículo y frente |
| Venta | La hace el punto de venta; el WMS recibe la venta del turno para descontar | Venta de algo que el sistema no tiene en piso (diferencia); devolución en caja | Cajero (fuera del WMS) | Que la venta solo salga del piso, no de la trastienda |
| Conteos | Cíclicos diarios de pocos artículos; por categoría; conteo general mensual | Diferencia; reconteo; error de captura del contador | Auxiliar cuenta, encargado aprueba | Tolerancia de reconteo; conteo ciego |
| Caducidades y merma | Revisión diaria de lo que vence; retiro a merma o devolución al proveedor | Lote retirado por sanidad; producto dañado o robado | Encargado | FEFO; días mínimos de vida útil por clase |

### 2.2 Plaza o centro comercial

Varias tiendas (inquilinos) en un mismo inmueble. Los camiones entran por
accesos controlados y un muelle o patio de maniobras común, con ventanas de
entrega restringidas que pone la administración; las trastiendas de los
locales son chicas y no están hechas para guardar carga. Algunas plazas
operan un almacén o centro de consolidación común que recibe por todos y
reparte a los locales.

| Proceso | Variantes | Excepciones | Quién | Qué se configura |
|---|---|---|---|---|
| Cita y recepción en muelle compartido | Cita por ventana; recepción por personal de la plaza a nombre del inquilino; o el inquilino recibe en el muelle | Llega sin cita; llega para un local que no está; la carga de dos inquilinos queda junta en el muelle | Personal del muelle (de la plaza) | Muelles y horarios; quién puede recibir a nombre de quién |
| Entrega al local | El inquilino recoge en el muelle y acomoda en su local; o la plaza reparte | Se acomoda en el local de otro; se queda en el muelle días (cobro de almacenaje) | Personal del inquilino | Que el local de un inquilino solo acepte lo suyo |
| Operación del local | Igual que la tienda: reabasto, venta, conteo, merma | Igual que la tienda | Personal del inquilino | Lo mismo que la tienda, por inquilino |
| Confidencialidad | Cada inquilino ve solo su inventario, sus recepciones y su cobro | Un usuario de un local ve, mueve o cuenta lo de otro; un encargado aprueba lo de otro | Administración de la plaza | Alcance de cada usuario por dueño |
| Cobro a inquilinos | Por recibir, por guardar (días en muelle o almacén común), por movimientos | Cobro cruzado; cobrar dos veces | Administración | Tarifas por inquilino y concepto |

### 2.3 Almacén o centro de distribución

Decenas de miles de artículos y ubicaciones; la migración inicial viene de
archivos; las salidas se agrupan en olas (o en flujo continuo) y las surten
decenas de personas a la vez sobre la misma cola de tareas. La regla de
oficio: el surtido es más de la mitad del costo de operación y la mayor
parte del tiempo del surtidor es caminar, por eso importan el orden de
recorrido y el acomodo por rotación.

| Proceso | Variantes | Excepciones | Quién | Qué se configura |
|---|---|---|---|---|
| Migración | Artículos, ubicaciones, saldos y reglas por archivo, validado en ensayo | Filas con error; carga a medias; revertir | Implementación | Orden de carga; aprobación de saldos |
| Recepción masiva | Varios ASN en varios andenes a la vez | Igual que arriba, en volumen | Recibidores | Tolerancias; andenes |
| Olas | Discreta, por lotes, por zona; ola por transportista o por hora de corte | Faltante en una zona detiene la ola; la ola no cierra; dos personas toman la misma tarea | Supervisor planea; surtidores ejecutan | Tamaño de ola; método de surtido |
| Surtido concurrente | 20 a 100 personas sobre la misma cola | Choque por la misma tarea; faltante; ubicación vacía | Surtidores | Quién puede tomar qué |
| Reabasto | Por mínimo y máximo después de la ola | Fuente sin saldo | Montacarguistas | Reglas por frente |
| Pantallas | Inventario, tareas, pedidos, indicadores con volumen | Pantallas lentas o enormes | Todos | Paginación y filtros |

## 3. Cómo se modeló cada escala en almacen-abierto

Código: `apps/server/src/demo/escalas.ts`. Todo se monta y se opera con
comandos (catálogo, saldos iniciales y reglas de reabasto por lote de
migración, igual que en una implementación real).

- **Tienda** (almacén `TDA`): `REC-01` (puerta de recepción), `MERMA-01`,
  `CAJA-01` (salida por venta), trastienda `T-…` (64 a 256 ubicaciones) y
  piso de venta como ubicaciones de surtido por góndola, tramo, nivel y
  frente (1,000 a tamaño completo). Cada artículo tiene su frente fijo, un
  mínimo y un máximo. Ajustes: la venta solo sale del piso
  (`outbound.allow_pick_from_storage = false` en el almacén); abarrotes se
  acomodan en la trastienda consolidando y los perecederos (clase con FEFO y
  vida útil mínima) directo a su frente. Dos usuarios: encargado (supervisor)
  y auxiliar (operador). La venta del turno entra como un pedido que sale por
  caja; es lo que mandaría el punto de venta por integración.
- **Plaza** (almacén `PLZ`): muelle compartido (`MUE-01…`), salida común y un
  local por inquilino (zona `L01…` con trastienda y piso). Cada inquilino es
  un dueño de inventario (`owner`). Su local solo acepta lo suyo
  (`inventory.location_owner_codes` en la zona) y lo suyo se acomoda en su
  local (`inbound.putaway_zone_codes` en el dueño). Usuarios: administración
  de la plaza (supervisor, todos los dueños), personal del muelle (operador,
  todos los dueños) y, por inquilino, un operador y un encargado limitados a
  su dueño con `ownerCodes`. Tarifas por inquilino para recibir y guardar.
- **Almacén** (almacén `CDA`): andenes, embarque, rack selectivo `S…` (16,000
  ubicaciones) y surtido de piezas `P…` (4,000), 50,000 artículos, saldos y
  4,000 reglas de reabasto cargados por migración, un supervisor y 50
  operadores.

Cómo correrlo:

```
pnpm seed:escala tienda|plaza|almacen            # demo en su propia organización
pnpm seed:escala tienda -- --ci --dia            # chica y con un día de operación
pnpm bench -- --escenario tienda|plaza|almacen   # rendimiento a tamaño completo
BENCH_SCALE=0.1 pnpm bench -- --escenario plaza  # versión corta para el CI
```

## 4. Qué se cambió en el sistema para que las tres escalas funcionen

Las pruebas de la plaza fallaron contra la rama base (7 de 8 pruebas de la
plaza; durante el "día" los inquilinos llegaban a tomar y cerrar tareas de
otros). Los cambios, todos chicos y comentados:

1. **Consultas aisladas por dueño en la base**
   (`db/migrations/090_owner_rls.sql`, `core/queries.ts`). Si el usuario no
   tiene todos los dueños, cada consulta fija `wms.owner_ids` y unas
   políticas RLS restrictivas de solo lectura filtran artículos, saldos,
   movimientos, tareas, ASN, recepciones, pedidos, resultados de conteo,
   tarifas, cargos, fotos de almacenaje y el catálogo de dueños. Así ninguna
   pantalla presente o futura puede olvidar el filtro; los indicadores
   (`view.kpis`) también quedan por inquilino. Los comandos no usan esta regla
   a propósito: necesitan ver lo físico de otros (capacidad y mezcla en una
   ubicación compartida).
2. **Movimientos con alcance por dueño** (`core/owner-scope.ts`, llamado desde
   `applyMovement`). Todo movimiento revisa que el dueño esté en el alcance de
   quien ejecuta, así ningún comando (actual o nuevo) mueve, ajusta, acomoda,
   surte, reabastece o cuenta inventario de otro. Ajuste nuevo
   `inventory.location_owner_codes` (organización, almacén, zona, ubicación):
   el local de un inquilino no recibe inventario de otro; vacío = sin
   restricción (el muelle).
3. **Cierres puntuales de alcance**: tareas (`task.claim/release/assign/cancel`
   revisan el dueño de la tarea), `count.submit` (solo compara contra el
   saldo de los dueños de quien cuenta y no acepta artículos de otro; antes un
   inquilino que contaba el muelle generaba "faltantes" del vecino),
   `replenish.generate` (solo reglas de sus dueños), `receipt.open` (sin dueño
   indicado usa el único dueño del usuario; revisa alcance) y `receipt.close`,
   `wave.plan` (solo pedidos de sus dueños), `shipment.ship` (revisa cada
   pedido, no solo el primero), `billing.run` y `billing.rate_set` (por dueño)
   y `approval.decide` (un aprobador limitado a ciertos dueños no aprueba a
   quien puede tocar otros).
4. **Error de concurrencia en olas** (`modules/outbound.ts`): si dos
   operadores confirmaban a la vez las dos últimas tareas, cada uno veía la
   del otro abierta y la ola se quedaba "liberada" para siempre. Lo encontró
   la prueba del almacén con varios operadores (falló 1 de cada 3 corridas).
   Ahora se bloquea la ola antes de revisar si ya terminó.
5. **Inventario en celular** (`apps/web/src/pages/Operations.tsx`): con 4,000
   artículos la pantalla de inventario bajaba 500 saldos (164 KB). En
   pantallas angostas ahora baja 100; para lo demás está el buscador.

## 5. Matriz de brechas

Estado "antes" contra la rama base (`4703d90`); "después" con la evidencia.
Pruebas en `apps/server/test/escalas.test.ts` (tamaño reducido, corre en CI).

| Proceso o excepción | Antes | Después | Evidencia |
|---|---|---|---|
| Tienda: recepción del CEDIS con ASN | cumple (sin probar en tienda) | cumple | `diaTienda` paso 1; prueba "un día completo…" |
| Tienda: proveedor directo sin aviso, con lote y caducidad | cumple (sin probar en tienda) | cumple | `diaTienda` paso 2 |
| Tienda: perecederos directo al frente, abarrotes a trastienda | parcial (había que saber combinar ajustes) | cumple, configurado por clase | `seedTienda` (`inbound.putaway_strategy`/`putaway_zone_codes` por clase) |
| Tienda: reabasto del piso por mínimo y máximo | cumple (sin probar en tienda) | cumple | `reabastecido > 0` en la prueba |
| Tienda: la venta sale solo del piso | parcial (ajuste existía, sin probar) | cumple | prueba: ningún `pick` desde ubicación que no sea de piso |
| Tienda: venta del punto de venta | falta (no hay comando de "venta") | parcial: la venta del turno entra como pedido y sale por caja | `diaTienda` paso 4; ver pendientes |
| Tienda: conteo con diferencia, reconteo y ajuste de conteo | cumple | cumple | `reconteo = 1`, `count_variance = 1` |
| Tienda: merma por caducidad | cumple | cumple | `shrinkage = 1` |
| Tienda: error de captura corregido sin faltante | cumple | cumple | `human_error ≥ 2` |
| Tienda: pantallas en celular con 4,000 artículos | sin medir | cumple: todas p95 < 300 ms | sección 6.1 |
| Plaza: inquilino como dueño con usuarios limitados | parcial (se podía configurar, nada lo respetaba) | cumple | prueba "se monta con un dueño…" |
| Plaza: un inquilino no ve lo de otro en ninguna consulta | falta | cumple (RLS por dueño) | prueba "ninguna consulta…" (10 consultas, operador y encargado) y "por la API HTTP…" |
| Plaza: ve solo lo suyo en el muelle compartido | falta | cumple | prueba "comparten muelle…" (`view.inventory` y `view.lookup` de `MUE-01`) |
| Plaza: no mueve, ajusta ni cambia estado de lo de otro | falta | cumple | prueba "un inquilino no mueve…" |
| Plaza: no toma ni confirma tareas de otro | falta | cumple | misma prueba (`task.claim`, `putaway.confirm`) |
| Plaza: no recibe a nombre de otro ni cierra su recepción | falta | cumple | misma prueba (`receipt.open`, `receipt.close`) |
| Plaza: recepción ciega sin dueño queda a nombre del inquilino | falta (quedaba a nombre del dueño por defecto) | cumple | misma prueba |
| Plaza: no cuenta lo de otro ni le genera diferencias | falta | cumple | misma prueba (`count.submit`) |
| Plaza: la ola y el embarque solo toman sus pedidos | falta | cumple | misma prueba (`wave.plan`, `shipment.ship`) |
| Plaza: su inventario no entra al local de otro | falta | cumple (`inventory.location_owner_codes`) | misma prueba |
| Plaza: un encargado no aprueba lo de otro inquilino | falta | cumple | prueba "el encargado de un inquilino no aprueba…" |
| Plaza: cobro separado por inquilino y nadie corre el de otro | parcial (cobro por dueño existía; sin alcance) | cumple | prueba "el cobro sale separado…" |
| Plaza: 50 inquilinos, 20 personas a la vez | sin medir | cumple (p95 85 ms) | sección 6.2 |
| Almacén: migración de 50,000 artículos y saldos | parcial (solo ensayo de 50,000) | cumple, escritos de verdad | sección 6.3 |
| Almacén: varios operadores sobre la misma cola sin choques | falta (no había "siguiente tarea") | cumple con `task.next` (0 choques con 50 a la vez) | prueba "recibe ASN, libera una ola…"; sección 6.3 |
| Almacén: la ola se completa con surtido concurrente | falla (carrera) | cumple | misma prueba; `outbound.ts` `maybeCompleteWave` |
| Almacén: pantallas con 50,000 artículos y 20,000 ubicaciones | sin medir | cumple (p95 ≤ 240 ms) | sección 6.3 |
| Almacén: 50 operadores surtiendo a la vez | sin medir | cumple tras los ajustes de la sección 6.4 | sección 6.3 y 6.4 |
| Tienda: inventario en celular con 4,000 artículos | 500 saldos, 164 KB | 100 saldos en pantalla angosta | `apps/web/src/pages/Operations.tsx` |

## 6. Resultados reales en esta máquina

Máquina: 4 núcleos, 15 GB de RAM, Postgres 16 en la misma máquina que la
app; al mismo tiempo corrían otros agentes con sus pruebas (la carga llegó a
33 durante la primera corrida del almacén), así que los tiempos son
conservadores y varían entre corridas. Se corrió con
`pnpm bench -- --escenario tienda|plaza|almacen` el 2026-12-19, ya con los
cambios de la sección 4 y los de rendimiento (índices y RLS, sección 6.4).

### 6.1 Tienda de conveniencia (4,000 artículos, 1,000 frentes, 1 celular)

| Prueba | Resultado | Meta | Cumple |
|---|---|---|---|
| Montar la tienda por migración (catálogo, 8,000 saldos, 4,000 reglas de reabasto) | 54 s | < 5 min | sí |
| Un día con dos personas | 7 s, 1,266 comandos: 300 líneas del CEDIS, 30 del proveedor directo, 330 acomodos, 250 surtidos de venta, 220 reabastos, 121 ubicaciones contadas (con reconteo), 1 merma por caducidad, 1 corrección | sin errores | sí |
| Comandos del día | mediana 3 ms, p95 28 ms, máximo 558 ms | p95 < 300 ms | sí |
| Pantallas del celular (21 consultas, 20 veces cada una) | la más lenta: movimientos, p95 46 ms; inventario completo p95 33 ms pero 164 KB | todas p95 < 300 ms | sí |

### 6.2 Plaza comercial (50 inquilinos, 4,000 artículos, 102 usuarios, 20 a la vez)

| Prueba | Resultado | Meta | Cumple |
|---|---|---|---|
| Montar la plaza (50 locales, tarifas, usuarios, catálogo, saldos y reglas) | 62 s | < 5 min | sí |
| Día de los 50 inquilinos, 20 operando a la vez sobre el muelle compartido | 3.7 s, 1,950 comandos; mediana 24 ms, p95 85 ms, máximo 232 ms | p95 < 500 ms | sí |
| Aislamiento: 5 pantallas por inquilino, 27,700 filas revisadas | 0 filas de otro inquilino; p95 41 ms | 0 filas de otro | sí |
| Cobro de los 50 inquilinos | 0.6 s; 0 cargos con dueño cruzado | cada cargo a su inquilino | sí |

### 6.3 Almacén (50,000 artículos, 20,000 ubicaciones, 50 operadores)

| Prueba | Resultado | Meta | Cumple |
|---|---|---|---|
| Montar el CEDIS por migración (50,000 artículos, 54,000 saldos, 4,000 reglas, validados y aplicados) | 501 s (artículos 149 s) | < 30 min | sí |
| Recibir y acomodar 20 ASN de 50 líneas, 20 operadores a la vez | 3.8 s; mediana 32 ms, p95 66 ms | p95 < 500 ms | sí |
| Ola de 1,000 pedidos y 5,000 líneas | planear y liberar 29.5 s (14.4 s en la primera corrida, con otra carga); 0 faltantes | < 60 s | sí |
| 50 operadores surten la ola a la vez | 5,000 tareas en 15.8 s (317 por segundo), 0 choques; mediana 144 ms, p95 233 ms | mediana < 150 ms | sí, justo |
| "Mis tareas" mientras surten | mediana 58 ms, p95 121 ms | p95 < 1 s | sí |
| La ola queda completa | completed | completed | sí |
| Pantallas con el almacén lleno (17 consultas) | la más lenta: movimientos, p95 240 ms; inventario completo p95 211 ms | p95 < 1 s | sí |

### 6.4 La primera corrida del almacén no cumplió (y qué se cambió)

Antes de los ajustes de rendimiento, con los mismos datos:

| Prueba | Primera corrida | Después |
|---|---|---|
| 50 operadores surten | 16 tareas por segundo, 6,718 choques, mediana 527 ms, p95 935 ms: **NO** | 317 por segundo, 0 choques, mediana 144 ms |
| "Mis tareas" mientras surten | mediana 1,028 ms, p95 1,967 ms: **NO** | mediana 58 ms, p95 121 ms |
| Pantallas | movimientos 481 ms, artículos 408 ms, inventario 388 ms | 240, 41 y 211 ms |

Causas encontradas midiendo (bitácora de sentencias lentas de Postgres y un
experimento sin choques):

1. No había forma de pedir "mi siguiente tarea": 50 personas veían la misma
   lista y tomaban las mismas tareas. Nuevo comando `task.next` (toma la
   siguiente libre con `FOR UPDATE SKIP LOCKED`, respeta el alcance por
   dueño y regresa la que ya tienes si tienes una). Usa el permiso
   `task.claim`, así que los roles existentes no cambian.
2. El arreglo de la ola (sección 4, punto 4) bloqueaba la ola en cada
   confirmación y formaba en fila a los 50. Ahora solo se bloquea cuando
   quedan menos de 500 tareas abiertas.
3. Las políticas RLS evaluaban `wms.current_org()` en cada fila. Envolverla en
   `(SELECT …)` hace que se calcule una vez por consulta, con el mismo
   significado (`091_escala_rendimiento.sql`); una lectura de 63,000
   movimientos pasó de 145 ms a 20 ms. Las políticas por dueño nacieron ya así.
4. Índices que faltaban: tareas abiertas por ola o plan, siguiente tarea,
   códigos de barras por artículo, pedidos por ola y libro por almacén.

Hallazgo que no se arregló: `view.abc` regresa los 50,000 artículos en una
respuesta de 4.4 MB (141 ms en el servidor). Para la pantalla de análisis de
escritorio es aceptable, pero convendría paginarla o resumirla.

### 6.5 Corregido después: solicitudes de aprobación (2026-12-24)

`view.approvals` mostraba las solicitudes de todos los dueños del almacén a un
encargado limitado a uno, aunque ya no podía aprobarlas. Ahora muestra solo lo
que puede decidir: solicitudes de gente que trabaja con sus mismos dueños y
almacenes, más las que él pidió. Prueba: `escalas.test.ts` › "el encargado de
un inquilino no ve ni aprueba solicitudes de otro".

## 7. Lo que queda pendiente (dicho con honestidad)

- **Venta del punto de venta.** No existe un comando de "venta" que descuente
  por ticket desde el frente; la venta del turno se modela como un pedido que
  sale por caja. Funciona y queda trazado, pero una tienda real querría una
  integración con su punto de venta que mande la venta cada pocos minutos y
  un comando de consumo directo (sin ola ni tarea de surtido). Es trabajo del
  bloque de salidas o de integraciones.
- **Mismo código de barras en dos inquilinos.** `wms.item_barcode` es único
  por organización: dos locales de la plaza que venden el mismo refresco no
  pueden registrar el mismo EAN. Se evitó en el escenario con códigos
  distintos. Cambiarlo a único por dueño es una decisión de diseño (ver
  sección 8).
- **Mismo SKU en dos inquilinos.** Se permite (único por dueño), pero los
  comandos que reciben solo `sku` (surtido, conteo, movimientos) piden "indica
  el dueño" cuando hay dos. Con usuarios limitados a un dueño convendría que
  el SKU se resolviera dentro de su alcance. En el escenario cada inquilino
  usa su prefijo.
- **Tareas de conteo sin dueño.** Son por ubicación: un inquilino ve en "mis
  tareas" los conteos de otros locales (solo la ubicación, no existencias) y
  con `task.next` podría tomar uno. Contarlo no le muestra ni le cambia nada
  del vecino (el conteo solo compara contra lo suyo), pero lo deja tomado.
  Falta ligar el plan de conteo al dueño o a los dueños permitidos de la zona.
- **Tablas hijas sin regla por dueño** (líneas de ASN, recepción y pedido,
  asignaciones, lotes). Solo se llega a ellas por el documento padre, que sí
  está filtrado (`view.receipt` y `view.order` de otro inquilino dicen "no
  encontré"). Si una consulta futura las lee directo, tendrá que filtrar.
- **Terminal de mano.** `task.next` existe y lo usan las pruebas y el bench,
  pero los flujos RF de `ui.ts` siguen mostrando la lista y tomando la tarea;
  conectar el botón "siguiente tarea" queda para el bloque de RF.
- **Consultas con filtros opcionales.** Varias consultas usan el patrón
  `(${x}::text IS NULL OR col = ${x})`; con sentencias preparadas la base
  arma un plan genérico que no aprovecha índices (por ejemplo, inventario por
  SKU tarda ~230 ms con 50,000 artículos, cuando la búsqueda sola tarda 2 ms).
  Cumple la meta, pero es la siguiente optimización si crece más.
- **Prueba en dispositivo real.** Las metas de celular se midieron en el
  servidor (tiempo de consulta y tamaño de la respuesta). Las pruebas de
  pantallas en tres tamaños (`apps/e2e`) siguen siendo con la demo chica; no
  se corrieron con la tienda de 4,000 artículos en un teléfono real.

## 8. Decisiones para el dueño del proyecto

1. ¿El código de barras debe ser único por dueño (plaza, 3PL) en vez de por
   organización? Hace falta una migración y que la búsqueda por código use el
   alcance del usuario.
2. ¿La venta del punto de venta debe entrar como comando propio de consumo
   (sin ola) para tiendas? Hoy entra como pedido.
3. Las políticas RLS por dueño solo aplican a consultas; los comandos se
   cuidan en código (`applyMovement` y alcances). Se eligió así porque los
   comandos necesitan ver lo físico de otros para validar capacidad y mezcla.
   Si se prefiere también en comandos, habría que separar esas validaciones en
   funciones con permisos propios.

## 9. Fuentes públicas consultadas

Solo para entender los procesos; no se copió texto, pantallas ni código.

- NACS, "What Is a Convenience Store?" (tamaño, número mínimo de SKU, horario): https://www.convenience.org/stay-current/convenience-store-fast-facts-and-stats/what-is-a-convenience-store
- NACS, "Transforming Store Operations: From Backroom to Storefront" (recepción con poco personal, caducidades): https://www.convenience.org/stay-current/news/2026/july/17/transforming-store-operations-from-backroom-to-storefront
- "Best practices for checking in vendor deliveries at the back door" (recepción de proveedor directo, diferencias, separación de funciones): https://fintech.com/blog/best-practices-for-checking-in-vendor-deliveries-at-the-back-door
- Total Retail, "The Mall Supply Chain: Why Retail's Most Visible Channel is the Most Operationally Fragile" (muelle y accesos compartidos, ventanas de entrega, trastiendas chicas): https://www.mytotalretail.com/article/the-mall-supply-chain-why-retails-most-visible-channel-is-the-most-operationally-fragile
- Mobiledock, "Retail Mall Deliveries" (congestión y seguridad en muelles de plazas): https://www.mobiledock.com/blog/retail-mall-deliveries-revenue-congestion-wait-time-security-and-safety
- DC Velocity, "Smoothing the waves" (olas, cierre de ola, flujo continuo): https://dcvelocity.com/articles/23504-smoothing-the-waves
- NetSuite, "Warehouse order picking tips" (métodos de surtido, peso del surtido en el costo, tiempo de recorrido): https://www.netsuite.com/portal/resource/articles/ecommerce/warehouse-order-picking-tips.shtml
