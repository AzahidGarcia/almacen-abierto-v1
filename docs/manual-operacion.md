# Manual de operación (piso y supervisión)

Este manual es para quien recibe, acomoda, surte, empaca, cuenta y embarca.
La app funciona igual en una pistola RF con Android, un celular, una tableta o
una computadora. Se abre en el navegador y se puede instalar como app
(menú del navegador → "Instalar" o "Agregar a pantalla de inicio").

## Antes de empezar

- Entra con tu usuario. La primera vez te pide cambiar la contraseña temporal.
- Arriba (o a la izquierda en computadora) eliges el almacén.
- El punto verde dice que hay señal. Si se pone rojo, puedes seguir
  capturando: lo que hagas queda guardado en el equipo y se manda solo cuando
  vuelva la señal. Lo ves en "Sin enviar".
- Para capturar, escanea con la pistola (escribe sola y da Enter), teclea, o
  toca 📷 para usar la cámara.

## Piso (RF)

Cada tarjeta es un flujo. Solo ves los que tu rol permite. Tu empresa puede
cambiar el orden de los pasos o los textos; lo que no se puede es saltarse un
dato obligatorio.

### Recibir
1. Escanea el andén y, si hay, el aviso de llegada (ASN).
2. Por cada artículo: escanéalo, captura la cantidad y, si te lo pide, lote,
   caducidad, serie o temperatura.
3. Al terminar toca **Cerrar recibo**. El sistema compara contra el ASN y avisa
   diferencias.

Si recibes más de lo que dice el ASN (más allá de la tolerancia), la línea
queda pendiente de aprobación de un supervisor. Si el artículo pide
temperatura y no la capturas, no deja recibir.

### Acomodar
Elige una tarea: dice qué llevar y a qué ubicación. Escanea la ubicación
destino. Si la ubicación sugerida está llena puedes dejarlo en otra, pero te
pide el motivo y queda registrado.

### Surtir
Elige o toma la siguiente tarea (vienen en orden de recorrido). Escanea la
ubicación, el artículo y, si aplica, el lote; confirma la cantidad.
Si escaneas una ubicación distinta, el sistema no te deja seguir. Si no hay
lo que dice la tarea, toca **Reportar faltante** y di cuántas encontraste: se
toma lo que hay, se libera lo que no se encontró, se busca en otra ubicación y se
crea un conteo de esa ubicación.

### Contar
Los conteos son ciegos: no ves cuánto dice el sistema. Escanea cada artículo y
captura lo que hay; toca **Terminar conteo**. Si la diferencia es grande, te
pedirá un reconteo.

### Mover
Origen, artículo, lote, cantidad y destino. Si te equivocaste de cantidad no
pasa nada: tu supervisor o tú (dentro de la ventana de corrección) usan
**Comandos → movement.correct** con el número de movimiento y la cantidad
correcta; queda como error de captura, no como faltante.

### Reabastecer
Lleva de reserva a la ubicación de surtido lo que dice la tarea.

### Empaque (pantalla Empaque)
Elige un pedido surtido, abre caja, escanea artículos y cantidades, cierra la
caja e imprime la etiqueta (impresora Zebra registrada o descarga ZPL).

### Tarimas y cajas (LPN)
Cada tarima, caja o tote con etiqueta es un **LPN**. Una tarima puede traer
cajas con su propia etiqueta adentro.
- **Armar tarima**: escanea la ubicación, la etiqueta (o déjala vacía para una
  nueva), el artículo o su caja y la cantidad. Si escaneas la caja, la
  cantidad va en cajas. El sistema revisa que no pases las cajas por cama ×
  camas (TI×HI), la altura ni el peso.
- **Caja a tarima**: escanea la tarima y luego cada caja que subes. No se
  puede meter una tarima en una caja, ni una caja de otro dueño, ni subir a
  una tarima cerrada.
- **Mover tarima completa**: un escaneo mueve la tarima con todo lo que trae.
  Si algo está reservado para un pedido, te dice cuál y no la mueve.
- **Cerrar tarima**: cuando ya está emplayada. Captura la altura y el peso si
  los mediste; si se pasa del límite (del almacén, del tipo de tarima o del
  cliente), te dice cuál y de quién es.
- **Desarmar tarima**: las cajas quedan sueltas, la mercancía queda en la
  ubicación y la etiqueta ya no se usa.
La pantalla **Contenedores** muestra el árbol de un LPN, su historia y la
calculadora de tarima. Al armar tarimas de salida en **Empaque**, el sistema
pone cada caja en su cama y avisa si una caja pesada va sobre una ligera o
frágil, o si abajo hay algo que no se estiba.

## Supervisión (escritorio)

- **Pedidos**: asigna inventario, planea olas (por pedido, por lote o por zona)
  y libéralas para crear las tareas de surtido. Embarca lo surtido.
- **Tareas**: qué está abierto y quién lo tiene; puedes cancelar.
- **Aprobaciones**: lo que puede borrar, archivar o mover mucho inventario
  necesita la aprobación de otra persona. Nadie aprueba lo suyo.
- **Andenes**: agenda citas por andén; el sistema no deja dos camiones a la
  misma hora en el mismo andén.
- **Indicadores**: a tiempo, cumplimiento, líneas perfectas, exactitud de
  inventario, tiempo de andén a ubicación, productividad, sugerencias de
  reubicación (lo que más se surte, más cerca), pronóstico de demanda y
  ajustes fuera de lo normal.

## Errores comunes y qué hacer

| Pasó esto | Haz esto |
| --- | --- |
| Capturé una cantidad equivocada | movement.correct (se revierte y se registra el correcto) |
| Lo dejé en otra ubicación | Mover, o acomodar con motivo |
| No encuentro el producto al surtir | Reportar faltante: se reasigna y se pide conteo |
| Me quedé sin señal | Sigue; revisa "Sin enviar" al volver |
| Algo quedó "pendiente de aprobación" | Pide a tu supervisor que lo revise en Aprobaciones |
