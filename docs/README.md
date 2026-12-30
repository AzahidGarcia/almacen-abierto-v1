# Documentación de almacen-abierto

Índice de todo lo escrito. Si programas o eres un asistente de IA, empieza por
[AGENTS.md](../AGENTS.md) y [MAPA-DEL-REPO.md](../MAPA-DEL-REPO.md): son una
pantalla cada uno. Si buscas por dónde empezar como persona usuaria: quien opera en piso o
supervisa va al **manual de usuario**; quien configura almacenes, reglas y
usuarios, al **manual de administración**; quien instala o programa, al
**manual técnico**. Cada manual tiene una versión estándar y versiones por
nicho que muestran cómo se adapta el mismo sistema a otro tipo de almacén.

## Manuales

| Manual | Para quién | Estándar | Farmacia | Cadena fría | Moda y e-commerce |
|---|---|---|---|---|---|
| Usuario | Operación de piso y supervisión: cada pantalla y cada flujo RF, paso a paso | [estándar](manuales/usuario/estandar.md) | [farmacia](manuales/usuario/farmacia.md) | [frío](manuales/usuario/frio.md) | [moda](manuales/usuario/moda.md) |
| Administración | Quien configura: almacenes, ubicaciones, artículos, ajustes, reglas propias, roles, campos, reportes | [estándar](manuales/administracion/estandar.md) | [farmacia](manuales/administracion/farmacia.md) | [frío](manuales/administracion/frio.md) | [moda](manuales/administracion/moda.md) |
| Técnico | Quien instala, mantiene o programa | [estándar](manuales/tecnico/estandar.md) | [farmacia](manuales/tecnico/farmacia.md) | [frío](manuales/tecnico/frio.md) | [moda](manuales/tecnico/moda.md) |

**Accesibilidad (meta WCAG 2.2 AA):** [manuales/accesibilidad.md](manuales/accesibilidad.md)
explica cómo activar alto contraste, letra grande, sonido, vibración, voz en la
pistola (leer instrucciones y confirmar hablando) y el aviso de sesión; los
atajos de teclado; qué lectores de pantalla se revisaron y cuáles falta probar
en dispositivo real; y cómo se prueba con axe.

**Cambiar la apariencia sin romper nada (temas, paquetes de tema, pedírselo a una IA):** [manuales/temas.md](manuales/temas.md)

**Equipos (impresoras, escáneres, básculas, RFID, MQTT, webhooks; gateway y SDK):** [manuales/equipos/README.md](manuales/equipos/README.md)
**Conectar escáneres, impresoras, básculas, RFID, bandas, voz, luces o robots (sin saber de redes):** [manuales/equipos/conectar-un-equipo.md](manuales/equipos/conectar-un-equipo.md)
**Ambientes (producción, pruebas, desarrollo, archivo histórico) y cómo llevar la configuración de uno a otro:** [manuales/ambientes.md](manuales/ambientes.md)
**Buenas prácticas para meter cambios sin romper la operación (camino del cambio, vuelta atrás, quién aprueba, nombres de comandos, ajustes y códigos, lista de verificación):** [manuales/buenas-practicas.md](manuales/buenas-practicas.md)
**Asistente (chatbot): cada función con su captura, quién puede qué, elegir proveedor de IA o modelo propio:** [manuales/chatbot.md](manuales/chatbot.md)
**Diseñador de flujos de la pistola y de procesos del sistema, con una captura por función:** [manuales/disenador.md](manuales/disenador.md)

Los escenarios de cada nicho se siembran con `pnpm seed:nicho <farmacia|frio|moda|refacciones>`
y las capturas de cada manual salen de ellos, con su tema visual
(rama `capturas`, `<variante>/<escritorio|tableta|celular>/`; ver [Dónde están las capturas](#dónde-están-las-capturas)). Refacciones tiene
escenario, tema (taller, El Pistón) y capturas; sus manuales se agregan con
la misma estructura.

Manuales anteriores, que los nuevos reemplazan y se conservan mientras se
terminan de mover: [operación](manual-operacion.md),
[administración](manual-administracion.md),
[reglas propias](manual-reglas-propias.md) (paso a paso para crear, probar y
activar reglas propias, con ejemplos por nicho) y
[técnico](manual-tecnico.md) (ahora remite al nuevo).

## Operar y decidir

| Documento | Qué trae |
|---|---|
| [OPERACION.md](OPERACION.md) | Respaldos, restaurar, actualizar, monitorear, rotar llaves, recuperarse de incidentes |
| [infraestructura.md](infraestructura.md) | Presupuesto de infraestructura en tres niveles (bajo, mediano, alto): servidores, red, equipo de piso, respaldos, monitoreo, seguridad, soporte; costo inicial y mensual en USD y MXN con fuentes, y cómo ahorrar |
| [DECISIONES.md](DECISIONES.md) | Por qué está hecho y configurado así, y las decisiones abiertas para el dueño del proyecto |
| [adr/](adr/) | Registros de decisiones de arquitectura: [0001 monolito modular](adr/0001-monolito-modular-postgres.md), [0002 registro de comandos](adr/0002-registro-de-comandos.md), [0003 licencia](adr/0003-licencia-apache.md), [0004 seguridad como eje](adr/0004-seguridad-como-eje.md), [0005 framework web](adr/0005-framework-web.md), [0006 hospedaje](adr/0006-hospedaje.md), [0007 worker en Postgres](adr/0007-worker-de-trabajos-en-postgres.md), [0008 esquema único con RLS](adr/0008-esquema-unico-con-rls.md), [0009 Rust en rutas calientes y app de escritorio](adr/0009-rust-rutas-calientes.md), [0010 equipos externos](adr/0010-equipos-externos.md) |

## Procesos de almacén (research y estado)

Cada documento describe el proceso como lo haría un consultor de
implementación: variantes, excepciones de piso, quién lo hace, qué se
configura, fuentes públicas, matriz de brechas antes y después, y lo que
queda pendiente.

| Proceso | Documento |
|---|---|
| Ubicaciones, artículos, unidades de medida y capacidad | [procesos/ubicaciones.md](procesos/ubicaciones.md) |
| Entradas: recepción, calidad, cuarentena y acomodo | [procesos/entradas.md](procesos/entradas.md) |
| Control de inventario: conteos, ajustes, estados, retenciones, traspasos y reabasto | [procesos/inventario.md](procesos/inventario.md) |
| Surtido y empaque: olas, métodos, faltantes, cartonización | [procesos/surtido.md](procesos/surtido.md) |
| Carga de camión y embarque | [procesos/carga.md](procesos/carga.md) |
| Patio y andenes | [procesos/patio.md](procesos/patio.md) |
| Labor: estándares, rendimiento y tiempo indirecto | [procesos/labor.md](procesos/labor.md) |
| Devoluciones, VAS, kits y cobro 3PL | [procesos/devoluciones-vas.md](procesos/devoluciones-vas.md) |
| Contenedores: LPN, sub-LPN, cajas, tarimas, SSCC | [procesos/contenedores.md](procesos/contenedores.md) |
| Reglas de almacenaje: familias, grupos, segregación, FIFO/FEFO | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |
| Reglas propias: motor, enganches y plantillas | [procesos/reglas-propias.md](procesos/reglas-propias.md) |
| Administración sin programar: reportes, roles, campos, sin red | [procesos/administracion.md](procesos/administracion.md) |
| Escalas: tienda de conveniencia, plaza comercial y CEDIS | [procesos/escalas.md](procesos/escalas.md) |
| Nichos: 19 tipos de almacén, productos reales y escenarios | [procesos/nichos.md](procesos/nichos.md) |

## Integrar, migrar y usar IA

| Documento | Qué trae |
|---|---|
| [integraciones.md](integraciones.md) | Bandeja con sobre y firma, mapeos versionados, EDI X12 (940, 943, 944, 945, 856, 846), SFTP y webhooks |
| [migracion.md](migracion.md) | Orden de carga, plantillas Excel/CSV, validar en ensayo, aplicar y revertir |
| [ia.md](ia.md) | Estadística incluida, asistente opcional (apagado por defecto) y cómo adaptar el código con asistentes |
| [../AGENTS.md](../AGENTS.md) | Reglas que no se rompen, comandos y a qué archivo ir según el cambio, para personas y asistentes de IA (`CLAUDE.md` lo importa) |
| [../MAPA-DEL-REPO.md](../MAPA-DEL-REPO.md) | Una pantalla: por dónde empezar según la tarea, paquetes y carpetas (generado) |
| [../llms.txt](../llms.txt) | Índice de toda la documentación para asistentes de IA (formato llmstxt.org, generado) |
| [lectura.md](lectura.md) | Cómo se mantiene el proyecto fácil de leer, cuánto cuesta leerlo (`pnpm docs:costo`) y qué revisa el CI |

## Seguridad y cumplimiento

| Tema | Dónde |
|---|---|
| Modelo de amenazas, controles por capa y guía de endurecimiento | [seguridad.md](seguridad.md) |
| Accesibilidad WCAG 2.2 AA: ayudas, lectores de pantalla, pruebas con axe | [manuales/accesibilidad.md](manuales/accesibilidad.md) |
| Cómo reportar una vulnerabilidad | [../SECURITY.md](../SECURITY.md) |
| Auditoría sellada, sin borrados, RLS | [manual técnico, 5 y 6](manuales/tecnico/estandar.md#5-auditoría-encadenada) |
| Regulación por nicho (NOM-251 alimentos, COFEPRIS y controlados en farmacia, NOM-005 y NOM-018 químicos, NOM-012 pesos de autotransporte) | [procesos/nichos.md](procesos/nichos.md) y [procesos/carga.md](procesos/carga.md) |
| Segregación de peligrosos y alimentos | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |

Nada en la documentación es asesoría legal ni regulatoria: los resúmenes de
normas son de fuentes públicas y se citan.

## Referencia generada del código

No se editan a mano; el CI falla si no están al día (`pnpm docs:check`).

| Archivo | Qué es |
|---|---|
| [MAPA.md](MAPA.md) | Todos los comandos y consultas en una tabla: qué hacen, permiso, si piden aprobación, si son destructivos, si se cargan por archivo y sus capas |
| [openapi.json](openapi.json) | La API completa en OpenAPI 3.1 (también en `GET /api/openapi.json` de tu instalación) |
| [referencia/comandos/](referencia/comandos/README.md) | Una página por módulo con cada comando y consulta: descripción, permiso, entrada con tipos y ejemplo, si pide aprobación, si es destructivo y los errores que se ven en su código |
| [referencia/ajustes.md](referencia/ajustes.md) | Catálogo de la configuración multinivel: llave, niveles permitidos, valor por defecto y descripción |
| [referencia/permisos.md](referencia/permisos.md) | Permisos y roles por defecto, y qué rol tiene cada permiso |
| [referencia/base-de-datos.md](referencia/base-de-datos.md) | Tablas y columnas de la base migrada, con diagramas entidad-relación (Mermaid) por área |
| [referencia/eventos.md](referencia/eventos.md) | Eventos de la outbox que llegan a los webhooks y el contrato de equipos externos |
| [CAMBIOS.md](CAMBIOS.md) | Lo que cambió, día por día, tomado de los mensajes de commit |

**Qué se actualiza solo.** Todo lo de esta tabla y la tabla de pasos de la
pistola del manual de usuario sale del código con `pnpm docs:generate`: de
los comandos registrados, los ajustes, los roles por defecto, la base ya
migrada (con la descripción de cada tabla) y el historial de commits. Nadie
tiene que acordarse de actualizarlo: en cada push a una rama, el flujo
`.github/workflows/docs.yml` lo regenera y, si cambió, sube un commit
`docs: regenerada` a esa misma rama; en `main` el CI solo verifica y falla si
algo llegó viejo. También falla si un comando, consulta o ajuste nuevo no
tiene descripción, porque de ahí sale su página.

**Qué sigue siendo escrito a mano.** Los manuales (usuario, administración,
técnico, accesibilidad, equipos), las guías de procesos, integraciones y
migración, los ADR y este índice explican el porqué y el paso a paso, y eso
no se puede sacar del código. Cuando un cambio afecta un flujo, actualiza el
manual en el mismo commit; la referencia generada te dice qué cambió
(nombres, campos, permisos, ajustes) para que no se escape nada. Detalle en el
[manual técnico, 15.3](manuales/tecnico/estandar.md#153-documentación-que-se-genera-sola).

## Rendimiento y pruebas

| Tema | Dónde |
|---|---|
| Metas y resultados por escala (tienda 4,000 artículos, plaza 50 inquilinos, CEDIS 50,000 artículos) | [procesos/escalas.md](procesos/escalas.md) |
| Bench del plan (10,000 movimientos simultáneos, ola de 2,000 líneas, 50,000 artículos con errores) | [manual técnico, 14](manuales/tecnico/estandar.md#14-pruebas) |
| Pruebas de pantallas, escáner simulado, cámara falsa y sin red | [../apps/e2e/README.md](../apps/e2e/README.md) y [el detalle](manuales/tecnico/pruebas-de-pantallas.md) |
| Pruebas de accesibilidad con axe (WCAG 2.2 AA), teclado, letra al 200 % y 44 px en la pistola | [manuales/accesibilidad.md, 6](manuales/accesibilidad.md#6-cómo-se-prueba) |
| CI y sus trabajos | [manual técnico, 15](manuales/tecnico/estandar.md#15-ci) |

## Imágenes

`docs/img/<variante>/<tamaño>/<pantalla>.png`, con variante `estandar`,
`farmacia`, `frio`, `moda` o `refacciones` y tamaño `escritorio`, `tableta` o
`celular`. Las toma el CI con datos inventados; ver
[manual técnico, 18](manuales/tecnico/estandar.md#18-capturas-para-los-manuales).

### Dónde están las capturas

- **No están en `main`.** El flujo `.github/workflows/capturas.yml` las publica
  en la rama [`capturas`](https://github.com/AzahidGarcia/almacen-abierto-v1/tree/capturas)
  del repositorio, como `<variante>/<tamaño>/<pantalla>.png` (unas 570
  imágenes: 5 variantes × escritorio, tableta y celular, más una por función
  del asistente y del diseñador en la variante estándar).
- **En GitHub se ven solas.** El README y los manuales las enlazan con la
  dirección completa de esa rama
  (`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<pantalla>.png?raw=true`),
  así que aparecen al abrir el manual en GitHub. Mientras el repositorio sea
  privado, solo las ve quien tiene acceso a él y tiene su sesión abierta.
- **Sin conexión.** `pnpm capturas:bajar` (script
  [`scripts/bajar-capturas.sh`](../scripts/bajar-capturas.sh)) copia la rama
  `capturas` a `docs/img/` para verlas en tu computadora. `docs/img/` está en
  `.gitignore`: nunca se sube a `main`.
- **Si cambias una pantalla**, al unir a `main` el flujo de capturas vuelve a
  tomarlas y reemplaza la rama; los enlaces no cambian porque el nombre de
  cada imagen es fijo.
- **Revisión automática.** `pnpm docs:enlaces` revisa que cada enlace interno
  de README y docs apunte a un archivo y a un título que existan, y que cada
  captura enlazada tenga la forma correcta (y exista, si bajaste la rama). Corre
  en el CI, en el trabajo de pruebas; ahí sí revisa que exista, porque el CI
  baja todas las ramas. Una captura nueva aparece cuando el flujo de capturas
  corre sobre la rama que la agrega: si el CI salió en rojo por eso, vuelve a
  correrlo cuando termine el de capturas.
