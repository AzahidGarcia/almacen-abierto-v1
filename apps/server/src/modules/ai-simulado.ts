// Proveedor de IA SIMULADO (AI_PROVIDER=simulado).
//
// No llama a ningún servicio ni usa llaves: lee la pregunta con reglas fijas
// en español y siempre responde lo mismo ante lo mismo. Sirve para la demo,
// para las pruebas automáticas y para que quien instala vea cómo funciona el
// asistente antes de contratar un proveedor real. Cada respuesta lo dice.
//
// Recibe exactamente lo mismo que un proveedor real (instrucciones, texto y
// esquema JSON) y devuelve un objeto que cumple ese esquema.
import { m, t, tn } from '../idiomas/index.js';

type Schema = { properties: Record<string, unknown> };
const opciones = (p: unknown): string[] => ((p as { enum?: string[] } | undefined)?.enum ?? []);

const MARCA = m('(asistente simulado)');

/** Busca una línea "Etiqueta: valor" en el texto que arma el servidor. */
function linea(texto: string, etiqueta: string): string {
  const m = texto.match(new RegExp(`^${etiqueta}:\\s*(.*)$`, 'mi'));
  return m?.[1]?.trim() ?? '';
}

/** Palabras en mayúsculas o con dígitos que parecen códigos (SKU, ubicación). */
function codigos(texto: string): string[] {
  return [...texto.matchAll(/\b[A-Z0-9][A-Z0-9_-]{1,40}\b/g)].map((m) => m[0]).filter((c) => !/^\d+$/.test(c));
}

const REGLAS: [RegExp, string][] = [
  [/anomal|raro|sospech/i, 'view.anomalies'],
  [/pron[oó]stico|demanda|vender[aá]/i, 'view.forecast'],
  [/slotting|acomodo [oó]ptimo|reubicar/i, 'view.slotting'],
  [/productividad|l[ií]neas por hora|operador/i, 'view.productivity'],
  [/indicador|kpi|a tiempo|exactitud|cumplimiento/i, 'view.kpis'],
  [/pedido|orden|surtir/i, 'view.orders'],
  [/tarea|pendiente/i, 'view.tasks'],
  [/movimiento|historial|qui[eé]n movi/i, 'view.movements'],
  [/and[eé]n|cita|cami[oó]n/i, 'view.dock_schedule'],
  [/inventario|cu[aá]nt|hay|saldo|existencia|stock|lote|caduc/i, 'view.inventory'],
];

function elegirConsulta(user: string, permitidas: string[]) {
  const pregunta = linea(user, 'Pregunta');
  const almacen = linea(user, 'Almacén actual');
  const hit = REGLAS.find(([re, q]) => re.test(pregunta) && permitidas.includes(q))?.[1]
    ?? (permitidas.includes('view.inventory') ? 'view.inventory' : permitidas[0]!);
  const input: Record<string, unknown> = {};
  // Agrega el almacén si la consulta lo acepta (aparece en su entrada dentro del catálogo).
  const entrada = user.split(`- ${hit}:`)[1]?.split('\n- ')[0] ?? '';
  if (almacen && almacen !== 'sin elegir' && entrada.includes('warehouseCode')) input.warehouseCode = almacen;
  if (hit === 'view.dock_schedule') input.date = new Date().toISOString().slice(0, 10);
  const sku = codigos(pregunta).find((c) => c !== almacen);
  if (sku && entrada.includes('"sku"')) input.sku = sku;
  return { query: hit, inputJson: JSON.stringify(input), why: t('Elegí {hit} porque la pregunta habla de eso {marca}.', { hit, marca: t(MARCA) }) };
}

/** Quita las marcas <datos>…</datos> con que el servidor envuelve lo que lee de la base. */
function sinMarcas(texto: string): string {
  return texto.replace(/^\s*<datos>\s*/, '').replace(/\s*<\/datos>\s*$/, '');
}

/** Lee el JSON que viene entre <datos> y </datos> después de una etiqueta. */
function datosDe(user: string, etiqueta: string): unknown {
  const tramo = user.split(`${etiqueta}:\n`)[1] ?? '';
  const m = tramo.match(/<datos>\s*([\s\S]*?)\s*<\/datos>/);
  try {
    return m ? JSON.parse(m[1]!) : null;
  } catch {
    return null;
  }
}

// ---------- Chat: a qué tipo de ayuda corresponde el mensaje ----------
const INTENCIONES: [RegExp, string][] = [
  [/escenario|matriz|prueba[s]? de|probar (la|el|las|los|una|un)|^escenario,/im, 'escenarios'],
  [/flujo|diagrama/i, 'flujo'],
  // Cambiar un proceso del sistema (en cualquier orden: "apaga … del proceso" o "en el proceso … apaga").
  [/\b(apaga|enciende|activa|desactiva|cambia|diseña|modifica)\w*\b[^.]*\bproceso|\bproceso\b[^.]*\b(apaga|enciende|activa|desactiva|cambia|diseña|modifica)/i, 'flujo'],
  [/error|fall[oó]|falla|trace|traza|rastre|por qu[eé] no (me )?(dej|pud)/i, 'error'],
  [/c[oó]mo (hago|se hace|hacer|registro|recibo|surto|cuento|doy de alta|configuro|creo)|gu[ií]a|paso a paso|ay[uú]dame a|qu[eé] pasos/i, 'guia'],
  [/^\s*(mueve|mover|ret[eé]n|bloquea|libera|crea|cambia|ajusta|asigna|cancela|recibe|surte)\b/i, 'accion'],
];

function clasificar(user: string, opcionesValidas: string[]) {
  const mensaje = linea(user, 'Mensaje');
  const hit = INTENCIONES.find(([re, i]) => re.test(mensaje) && opcionesValidas.includes(i))?.[1] ?? 'consulta';
  return { intent: hit, why: t('Clasificado por palabras clave {marca}.', { marca: t(MARCA) }) };
}

/** Guía paso a paso con los fragmentos de manual que mandó el servidor. */
function guiar(user: string) {
  const fragmentos = (datosDe(user, 'Manuales') as { fuente: string; titulo: string; texto: string }[] | null) ?? [];
  if (!fragmentos.length) return { guia: t('No encontré ese proceso en los manuales {marca}.', { marca: t(MARCA) }), pasosJson: '[]' };
  const f = fragmentos[0]!;
  const pasos = f.texto.split('\n').map((l) => l.trim())
    .filter((l) => /^(\d+[.)]|[-*])\s+/.test(l)).map((l) => l.replace(/^(\d+[.)]|[-*])\s+/, '')).slice(0, 6);
  const finales = pasos.length ? pasos : f.texto.split(/(?<=\.)\s+/).slice(0, 3);
  return { guia: t('Según "{titulo}" ({fuente}) {marca}:', { titulo: f.titulo, fuente: f.fuente, marca: t(MARCA) }), pasosJson: JSON.stringify(finales) };
}

/** Diagnóstico de los errores recientes que mandó el servidor. */
function diagnosticar(user: string) {
  const errores = (datosDe(user, 'Errores') as { comando?: string; mensaje?: string; traceId?: string | null }[] | null) ?? [];
  if (!errores.length) return { diagnostico: t('No encontré errores recientes que coincidan {marca}.', { marca: t(MARCA) }), pasosJson: '[]' };
  const e = errores[0]!;
  const { stepsJson } = explicar(t('Error: {mensaje}', { mensaje: e.mensaje ?? '' }));
  return {
    diagnostico: `${t('El último error fue en {command}: "{message}"', { command: e.comando ?? t('un comando'), message: e.mensaje ?? '' })}${e.traceId ? ` ${t('(traza {id})', { id: e.traceId })}` : ''} ${t(MARCA)}.`,
    pasosJson: stepsJson,
  };
}

/**
 * Plan de escenarios desde una descripción con este formato (una línea por cosa):
 *   Escenario: Mover más de lo que hay
 *   Paso: inventory.move {"warehouseCode":"WH1",...}
 *   Espera: error saldo
 */
function planear(user: string) {
  const desc = user.split(/Descripción:\s*/)[1]?.split('\n\nComandos permitidos')[0] ?? '';
  const escenarios: { nombre: string; pasos: { comando: string; entrada: unknown; esperado: string; mensajeContiene?: string }[] }[] = [];
  for (const raw of desc.split('\n')) {
    const l = raw.trim();
    let m: RegExpMatchArray | null;
    if ((m = l.match(/^escenario:\s*(.+)$/i))) escenarios.push({ nombre: m[1]!, pasos: [] });
    else if ((m = l.match(/^paso:\s*(\S+)\s*(\{.*\})?\s*$/i))) {
      if (!escenarios.length) escenarios.push({ nombre: t('Escenario 1'), pasos: [] });
      let entrada: unknown = {};
      try { entrada = JSON.parse(m[2] ?? '{}'); } catch { entrada = {}; }
      escenarios.at(-1)!.pasos.push({ comando: m[1]!, entrada, esperado: 'ok' });
    } else if ((m = l.match(/^espera:\s*(ok|error|aprobacion)\s*(.*)$/i))) {
      const paso = escenarios.at(-1)?.pasos.at(-1);
      if (paso) {
        paso.esperado = m[1]!.toLowerCase();
        if (m[2]) paso.mensajeContiene = m[2];
      }
    }
  }
  return {
    escenariosJson: JSON.stringify(escenarios),
    nota: escenarios.length ? t('Armé {n} escenario(s) con las líneas Escenario/Paso/Espera {marca}.', { n: escenarios.length, marca: t(MARCA) }) : t('No encontré líneas "Escenario:", "Paso:" y "Espera:" {marca}.', { marca: t(MARCA) }),
  };
}

/** Propuesta de cambio a un flujo: toma el JSON que venga en la petición. */
function disenarFlujo(user: string) {
  const peticion = user.split(/Petición:\s*/)[1]?.split('\nFlujos:')[0] ?? '';
  const flujos = (datosDe(user, 'Flujos') as { id?: string; flowId?: string; code?: string }[] | null) ?? [];
  const id = peticion.match(/flujo\s+([A-Za-z0-9_.:-]+)/i)?.[1] ?? flujos[0]?.flowId ?? flujos[0]?.id ?? flujos[0]?.code ?? '';
  const json = peticion.match(/\{[\s\S]*\}/)?.[0];
  let definicion: unknown = null;
  try { definicion = json ? JSON.parse(json) : null; } catch { definicion = null; }
  return {
    flowId: id,
    definicionJson: JSON.stringify(definicion ?? {}),
    resumen: definicion ? t('Cambio al flujo {id} con la definición que escribiste {marca}.', { id, marca: t(MARCA) }) : t('No encontré una definición en JSON en tu mensaje {marca}.', { marca: t(MARCA) }),
  };
}

/**
 * Propuesta de cambio a un proceso del sistema. Si la petición trae un JSON,
 * ese es la definición. Si dice "apaga la etapa X" o "apaga el disparador X",
 * toma la definición del proceso elegido y apaga ese elemento (por id).
 */
function disenarProceso(user: string) {
  const peticion = user.split(/Petición:\s*/)[1]?.split('\nProcesos:')[0] ?? '';
  const datos = datosDe(user, 'Procesos') as { elegido?: { id: string; definicion: { etapas: { id: string; activa?: boolean }[]; disparadores: { id: string; activo: boolean }[] } } | null } | null;
  const elegido = datos?.elegido ?? null;
  const id = peticion.match(/proceso\s+([a-z_]+)/i)?.[1] ?? elegido?.id ?? '';
  const json = peticion.match(/\{[\s\S]*\}/)?.[0];
  let definicion: unknown = null;
  let que = '';
  try { definicion = json ? JSON.parse(json) : null; } catch { definicion = null; }
  const apaga = peticion.match(/apaga\w*\s+(?:la etapa|el disparador)\s+([a-z_]+)/i)?.[1];
  if (!definicion && apaga && elegido) {
    const def = structuredClone(elegido.definicion);
    const etapa = def.etapas.find((e) => e.id === apaga);
    const disparador = def.disparadores.find((d) => d.id === apaga);
    if (etapa) etapa.activa = false;
    if (disparador) disparador.activo = false;
    if (etapa || disparador) { definicion = def; que = ' ' + t('Apagué {apaga}.', { apaga }); }
  }
  return {
    processId: id,
    procesoJson: JSON.stringify(definicion ?? {}),
    resumen: definicion ? t('Cambio al proceso {id}.{que} {marca}', { id, que, marca: t(MARCA) }) : t('No encontré una definición en JSON ni "apaga la etapa …" en tu mensaje {marca}.', { marca: t(MARCA) }),
  };
}

function responder(user: string) {
  const consulta = linea(user, 'Consulta usada');
  const datosTxt = sinMarcas(user.split(/Datos \(pueden venir recortados\):\n/)[1]?.split('\n\nResponde')[0] ?? '');
  let filas: Record<string, unknown>[] = [];
  try {
    const d = JSON.parse(datosTxt);
    filas = Array.isArray(d) ? d : [d];
  } catch {
    return { answer: t('Encontré datos en {consulta}, pero son demasiados para resumirlos aquí {marca}.', { consulta, marca: t(MARCA) }) };
  }
  if (!filas.length) return { answer: t('No encontré registros en {consulta} para esa pregunta {marca}.', { consulta, marca: t(MARCA) }) };
  const cantidades = filas.map((f) => Number(f.qty ?? f.free_qty ?? NaN)).filter((n) => Number.isFinite(n));
  const total = cantidades.reduce((a, b) => a + b, 0);
  const skus = [...new Set(filas.map((f) => f.sku).filter(Boolean))].slice(0, 3).join(', ');
  const partes = [tn(filas.length, 'Encontré {n} registro en {consulta}', 'Encontré {n} registros en {consulta}', { consulta })];
  if (cantidades.length) partes.push(t('que suman {units} unidades', { units: Number(total.toFixed(3)) }));
  if (skus) partes.push(t('(artículos: {skus})', { skus }));
  return { answer: `${partes.join(' ')} ${t(MARCA)}.` };
}

function proponer(user: string, permitidos: string[]) {
  const instruccion = linea(user, 'Instrucción');
  const almacen = linea(user, 'Almacén actual');
  // "mueve 2 PAN de A-01 a A-02"
  const mover = instruccion.match(/mueve\s+(\d+(?:\.\d+)?)\s+(\S+)\s+de\s+(\S+)\s+a\s+(\S+)/i);
  if (mover && permitidos.includes('inventory.move')) {
    return {
      command: 'inventory.move',
      inputJson: JSON.stringify({ warehouseCode: almacen, qty: Number(mover[1]), sku: mover[2], fromLocationCode: mover[3], toLocationCode: mover[4] }),
      explanation: t('Mover {qty} de {sku} de {from} a {to} {marca}.', { qty: mover[1], sku: mover[2], from: mover[3], to: mover[4], marca: t(MARCA) }),
    };
  }
  // "retén el lote L-123" / "libera el lote L-123"
  const lote = instruccion.match(/(ret[eé]n|bloquea|libera)\w*\s+(?:el\s+)?lote\s+(\S+)/i);
  if (lote) {
    const cmd = /libera/i.test(lote[1]!) ? 'lot.release' : 'lot.hold';
    if (permitidos.includes(cmd)) {
      return { command: cmd, inputJson: JSON.stringify({ lotCode: lote[2], reason: t('Propuesto por el asistente') }), explanation: cmd === 'lot.hold' ? t('Retener el lote {lot} {marca}.', { lot: lote[2], marca: t(MARCA) }) : t('Liberar el lote {lot} {marca}.', { lot: lote[2], marca: t(MARCA) }) };
    }
  }
  return { command: permitidos[0]!, inputJson: '{}', explanation: t('No entendí la instrucción. Prueba con "mueve 2 SKU de UBICACION a UBICACION" {marca}.', { marca: t(MARCA) }) };
}

/** Normaliza un nombre de columna para compararlo: sin acentos, espacios ni guiones. */
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Sinónimos comunes en archivos de otros sistemas.
const SINONIMOS: Record<string, string[]> = {
  sku: ['articulo', 'codigo', 'item', 'producto', 'material', 'clave', 'partnumber', 'numparte'],
  description: ['descripcion', 'nombre', 'desc'],
  qty: ['cantidad', 'cant', 'existencia', 'unidades', 'piezas', 'onhand'],
  locationCode: ['ubicacion', 'ubic', 'location', 'loc', 'bin', 'hueco'],
  lotCode: ['lote', 'lot', 'batch'],
  expiryDate: ['caducidad', 'vencimiento', 'expira', 'fechacaducidad', 'expiry'],
  warehouseCode: ['almacen', 'bodega', 'cedis', 'warehouse', 'site'],
  ownerCode: ['dueno', 'cliente', 'owner', 'propietario'],
  baseUom: ['unidad', 'uom', 'um'],
};

function sugerirMapeo(user: string) {
  // Las columnas vienen entre <datos> (son datos del archivo, no instrucciones).
  const columnas = ((datosDe(user, 'Columnas del archivo') as string[] | null) ?? []).map(String);
  const campos = JSON.parse(linea(user, 'Campos del sistema') || '[]') as string[];
  const mappings = campos.map((campo) => {
    const candidatos = [campo, ...(SINONIMOS[campo] ?? [])].map(norm);
    const col = columnas.find((c) => candidatos.includes(norm(c))) ?? columnas.find((c) => candidatos.some((k) => norm(c).includes(k)));
    return { field: campo, column: col ?? '' };
  });
  return { mappingsJson: JSON.stringify(mappings.filter((m) => m.column)), note: t('Sugerencia por nombre de columna {marca}. Revísala antes de guardar.', { marca: t(MARCA) }) };
}

function explicar(user: string) {
  // El error llega entre <datos> ({ error, contexto }); los diagnósticos internos lo mandan como "Error: …".
  const datos = datosDe(user, 'Error y contexto') as { error?: string } | null;
  const error = datos?.error ?? linea(user, 'Error');
  const pasos: string[] = [];
  if (/no existe|no encontr/i.test(error)) pasos.push(t('Revisa que el código esté bien escrito y que el registro exista (artículo, ubicación o almacén).'));
  if (/saldo|suficiente/i.test(error)) pasos.push(t('Consulta el inventario de esa ubicación: no hay piezas libres suficientes; puede estar asignado a otro pedido.'));
  if (/permiso/i.test(error)) pasos.push(t('Pide a un administrador el permiso indicado o que lo haga alguien con ese rol.'));
  if (/firma|hmac/i.test(error)) pasos.push(t('El sistema externo debe firmar con el secreto del conector y mandar la hora actual.'));
  if (/mapeo|campo/i.test(error)) pasos.push(t('Corrige el mapeo del conector y usa Reprocesar.'));
  if (!pasos.length) pasos.push(t('Lee el mensaje completo, corrige el dato que menciona y vuelve a intentar.'));
  return { explanation: t('El sistema rechazó la operación: {error} {marca}', { error, marca: t(MARCA) }), stepsJson: JSON.stringify(pasos) };
}

export function simulatedProvider() {
  return {
    async json(_system: string, user: string, schema: Schema): Promise<Record<string, unknown>> {
      const p = schema.properties;
      if (p.intent) return clasificar(user, opciones(p.intent));
      if (p.guia) return guiar(user);
      if (p.diagnostico) return diagnosticar(user);
      if (p.escenariosJson) return planear(user);
      if (p.definicionJson) return disenarFlujo(user);
      if (p.procesoJson) return disenarProceso(user);
      if (p.query) return elegirConsulta(user, opciones(p.query));
      if (p.answer) return responder(user);
      if (p.command) return proponer(user, opciones(p.command));
      if (p.mappingsJson) return sugerirMapeo(user);
      if (p.explanation && p.stepsJson) return explicar(user);
      return {};
    },
  };
}
