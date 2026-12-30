// Idiomas del servidor: el traductor y la regla de oro.
//
// Regla de oro: lo que se guarda en la base (datos, bitácora, auditoría,
// eventos, idempotencia) va en español o por código, lo pida quien lo pida.
// Solo se traduce al responder.
//
// Para probarlo sin depender de una traducción real se usa un catálogo falso
// en inglés: cada texto del servidor (scripts/idiomas/textos.server.json) se
// "traduce" a ⟦texto⟧. Si la marca ⟦ aparece en una respuesta, el texto pasó
// por el traductor; si aparece en la base, algo traducido se guardó.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { z } from 'zod';
import { createSql, type Sql } from '../src/db/client.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/modules/index.js';
import { seedDemo } from '../src/demo/seed.js';
import { simulate } from '../src/demo/simulate.js';
import { completarPantallas } from '../src/demo/pantallas.js';
import { consulta } from '../src/demo/escalas.js';
import { loadUserActor } from '../src/security/actors.js';
import { toAppError } from '../src/core/bus.js';
import { createApp } from '../src/http/app.js';
import {
  conIdioma, guardandoEnEspanol, idiomaActual, idiomaDePeticion, m, mensajesZod, minuscula, t, tGuardado, tn, traducirCampos,
} from '../src/idiomas/index.js';
import { idiomaValido, ponerCatalogo, ponerVariables, pseudo, traducirFrase, type Catalogo } from '../src/idiomas/nucleo.js';
import { traducirConsulta } from '../src/idiomas/respuestas.js';
import { ledgerMatchesBalances } from './helpers.js';

const MARCA = '⟦';

/** Parte una clave de plural "uno|muchos" por la barra que no está dentro de {variables}; null si no es plural. */
function partePlural(clave: string): [string, string] | null {
  if (clave.includes('||')) return null; // texto||contexto
  let nivel = 0;
  for (let i = 0; i < clave.length; i++) {
    if (clave[i] === '{') nivel++;
    else if (clave[i] === '}') nivel--;
    else if (clave[i] === '|' && nivel === 0) return [clave.slice(0, i), clave.slice(i + 1)];
  }
  return null;
}

/** Catálogo falso: cada texto del servidor como ⟦texto⟧ (con sus {variables} y sus plurales). */
function catalogoFalso(): Catalogo {
  // textos.server.json: clave → archivos donde aparece.
  const textos = JSON.parse(readFileSync(new URL('../../../scripts/idiomas/textos.server.json', import.meta.url), 'utf8')) as Record<string, string[]>;
  const c: Catalogo = {};
  for (const clave of Object.keys(textos)) {
    const plural = partePlural(clave);
    c[clave] = plural ? { one: `⟦${plural[0]}⟧`, other: `⟦${plural[1]}⟧` } : `⟦${clave.split('||')[0]}⟧`;
  }
  return c;
}

// Catálogos de prueba en memoria; al terminar se vuelven a poner vacíos los que
// se cambiaron (el módulo los relee del archivo solo la primera vez).
const enArchivo = JSON.parse(readFileSync(new URL('../src/idiomas/en.json', import.meta.url), 'utf8')) as Catalogo;
afterAll(() => ponerCatalogo('en', enArchivo));

describe('traductor (sin base de datos)', () => {
  beforeAll(() => ponerCatalogo('en', {
    'Guardar cambios': 'Save changes',
    'Faltan {n} piezas': '{n} pieces missing',
    'Abierto||estado del recibo': 'Open',
    'Hay {n} pedido|Hay {n} pedidos': { one: 'There is {n} order', other: 'There are {n} orders' },
    'Recepción anulada: {reason}': 'Receipt voided: {reason}',
    'No se presentó': 'No-show',
    'Conteo cancelado': 'Count cancelled',
    'sin lote': 'no lot',
    'Artículo': 'Item',
    'Caja': 'Box',
    'Usa minúsculas.': 'Use lowercase.',
  }));

  it('reconoce el idioma solo si viene uno (el encabezado del navegador no cuenta)', () => {
    expect(idiomaValido('en')).toBe('en');
    expect(idiomaValido('pt')).toBe('pt-BR');
    expect(idiomaValido('zh_cn')).toBe('zh-CN');
    expect(idiomaValido('en-US,en;q=0.9')).toBeNull();
    expect(idiomaValido('fr')).toBeNull();
    expect(idiomaDePeticion('en-US,en;q=0.9', 'ja')).toBe('ja');
    expect(idiomaDePeticion(undefined, undefined)).toBe('es-MX');
  });

  it('t, tn y minuscula traducen y ponen variables; lo que falta sale en español', () => {
    conIdioma('en', () => {
      expect(t('Guardar cambios')).toBe('Save changes');
      expect(t('Faltan {n} piezas', { n: 3 })).toBe('3 pieces missing');
      expect(t('Abierto', undefined, 'estado del recibo')).toBe('Open');
      expect(t('Abierto')).toBe('Abierto'); // sin el contexto es otra clave
      expect(tn(1, 'Hay {n} pedido', 'Hay {n} pedidos')).toBe('There is 1 order');
      expect(tn(4, 'Hay {n} pedido', 'Hay {n} pedidos')).toBe('There are 4 orders');
      expect(t('Texto que nadie tradujo')).toBe('Texto que nadie tradujo');
      expect(minuscula('Artículo')).toBe('item');
      expect(idiomaActual()).toBe('en');
    });
    // Sin petición (worker, scripts, pruebas): siempre español.
    expect(t('Guardar cambios')).toBe('Guardar cambios');
    expect(m('Guardar cambios')).toBe('Guardar cambios');
    expect(ponerVariables('a {x} b {y}', { x: 1, y: null })).toBe('a 1 b ');
  });

  it('pseudo alarga, respeta variables y marcas', () => {
    const p = pseudo('Faltan {n} piezas <1>aquí</1>');
    expect(p.startsWith('[')).toBe(true);
    expect(p).toContain('{n}');
    expect(p).toContain('<1>');
    expect(p.length).toBeGreaterThan('Faltan {n} piezas <1>aquí</1>'.length);
  });

  it('dentro de un comando t() entrega español y la respuesta sale traducida', async () => {
    const dentro: string[] = [];
    const out = await conIdioma('en', () => guardandoEnEspanol(async () => {
      const motivo = t('Recepción anulada: {reason}', { reason: 'se mojó' });
      dentro.push(motivo, t('Guardar cambios'));
      return { motivo, lista: [t('Guardar cambios')], codigo: 'receipt.void' };
    }));
    // Lo que se habría guardado: español.
    expect(dentro).toEqual(['Recepción anulada: se mojó', 'Guardar cambios']);
    // Lo que responde: traducido; los códigos no se tocan.
    expect(out).toEqual({ motivo: 'Receipt voided: se mojó', lista: ['Save changes'], codigo: 'receipt.void' });
  });

  it('un error lanzado dentro de un comando sale traducido (el mismo error, con su detalle)', async () => {
    const err = await conIdioma('en', () => guardandoEnEspanol(async () => {
      const e = new Error(t('Faltan {n} piezas', { n: 2 })) as Error & { details?: unknown };
      e.details = { aviso: t('Guardar cambios') };
      throw e;
    })).catch((e: unknown) => e as Error & { details?: unknown });
    expect(err.message).toBe('2 pieces missing');
    expect(err.details).toEqual({ aviso: 'Save changes' });
  });

  it('lo guardado en español se traduce al leer: exacto, con variables, juntado con " · " o con "Etiqueta: nota"', () => {
    expect(traducirFrase('en', 'No se presentó')).toBe('No-show');
    expect(traducirFrase('en', 'Recepción anulada: se mojó')).toBe('Receipt voided: se mojó');
    expect(traducirFrase('en', 'Recepción anulada: sin lote')).toBe('Receipt voided: no lot'); // un valor que también es texto del sistema
    expect(traducirFrase('en', 'llegó tarde · No se presentó')).toBe('llegó tarde · No-show');
    expect(traducirFrase('en', 'Conteo cancelado: lo pidió el cliente')).toBe('Count cancelled: lo pidió el cliente');
    // Una etiqueta corta al inicio de una nota cualquiera no se toca.
    expect(traducirFrase('en', 'Caja: rota')).toBe('Caja: rota');
    expect(traducirFrase('en', 'Nota libre de una persona')).toBe('Nota libre de una persona');
    conIdioma('en', () => {
      expect(tGuardado('No se presentó')).toBe('No-show');
      expect(tGuardado(null)).toBeNull();
    });
    expect(tGuardado('No se presentó')).toBe('No se presentó');
  });

  it('las consultas traducen sus campos de texto del sistema, pero no datos, códigos ni definiciones', () => {
    conIdioma('en', () => {
      const r = traducirConsulta('view.algo', [{
        reason: 'No se presentó', status: 'Guardar cambios', note: 'quality', definition: { reason: 'No se presentó' },
      }]) as Record<string, unknown>[];
      expect(r[0]).toEqual({ reason: 'No-show', status: 'Guardar cambios', note: 'quality', definition: { reason: 'No se presentó' } });
      // La auditoría y el paquete entre ambientes salen tal cual se guardaron.
      expect(traducirConsulta('view.audit', [{ reason: 'No se presentó' }])).toEqual([{ reason: 'No se presentó' }]);
      // Rutas propias de una consulta (catálogo de ajustes).
      expect(traducirConsulta('view.settings', [{ label: 'Guardar cambios', value: 'Guardar cambios' }])).toEqual([{ label: 'Save changes', value: 'Guardar cambios' }]);
    });
    // En español no se toca nada.
    const igual = [{ reason: 'No se presentó' }];
    expect(traducirConsulta('view.algo', igual)).toBe(igual);
  });

  it('traducirCampos traduce al mostrar pero entrega el español dentro de un comando', async () => {
    const catalogo = { nombre: 'Guardar cambios', pasos: [{ nombre: 'Guardar cambios', id: 'x' }] };
    expect(conIdioma('en', () => traducirCampos(catalogo, ['nombre']))).toEqual({ nombre: 'Save changes', pasos: [{ nombre: 'Save changes', id: 'x' }] });
    expect(await conIdioma('en', () => guardandoEnEspanol(async () => traducirCampos(catalogo, ['nombre'])))).toEqual(catalogo);
  });

  it('los mensajes de validación salen en el idioma de la petición (zod y los propios del esquema)', () => {
    const esquema = z.object({ code: z.string().regex(/^[a-z]+$/, m('Usa minúsculas.')), n: z.number() });
    const dato = { code: 'ABC', n: 'x' };
    const r = esquema.safeParse(dato);
    const issues = r.error!.issues;
    const enEspanol = mensajesZod(esquema, dato, issues);
    const enIngles = conIdioma('en', () => mensajesZod(esquema, dato, issues));
    expect(enIngles).toContain('Use lowercase.');
    expect(enIngles).not.toEqual(enEspanol);
  });
});

// ---------------------------------------------------------------------
// La regla de oro con la base real: un día completo de la demo pedido en
// "inglés" (catálogo falso) no deja ni un texto traducido guardado.
// ---------------------------------------------------------------------
const ADMIN_URL = process.env.TEST_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres';
// Base propia, derivada de TEST_DATABASE_NAME, para que varias copias puedan correr las pruebas a la vez.
const DB = `${process.env.TEST_DATABASE_NAME ?? 'almacen'}_idiomas`;
let owner: Sql;
let sql: Sql;

describe('nada traducido llega a la base', () => {
  beforeAll(async () => {
    ponerCatalogo('en', catalogoFalso());
    const admin = postgres(ADMIN_URL, { onnotice: () => {} });
    await admin.unsafe(`DROP DATABASE IF EXISTS ${DB} WITH (FORCE)`);
    await admin.unsafe(`CREATE DATABASE ${DB}`);
    const [rol] = await admin`SELECT 1 FROM pg_roles WHERE rolname = 'wms_app'`;
    if (!rol) await admin.unsafe(`CREATE ROLE wms_app LOGIN PASSWORD 'wms_app'`);
    await admin.end();
    const url = (user: string, pass: string) => {
      const u = new URL(ADMIN_URL);
      u.username = user;
      u.password = pass;
      u.pathname = `/${DB}`;
      return u.toString();
    };
    const a = new URL(ADMIN_URL);
    owner = createSql(url(a.username, decodeURIComponent(a.password)));
    await migrate(owner, () => {});
    sql = createSql(url('wms_app', 'wms_app'));
  }, 60_000);
  afterAll(async () => {
    await sql?.end();
    await owner?.end();
  });

  /** Tablas del esquema wms con alguna fila que traiga la marca del catálogo falso (en cualquier columna). */
  async function tablasConMarca(): Promise<{ tabla: string; ejemplo: string }[]> {
    const tablas = await owner<{ name: string }[]>`
      SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'wms' AND c.relkind IN ('r', 'p') AND NOT c.relispartition ORDER BY 1`;
    const out: { tabla: string; ejemplo: string }[] = [];
    for (const { name } of tablas) {
      // La fila completa como texto: entra cualquier columna, también jsonb y listas.
      const [fila] = await owner<{ x: string }[]>`SELECT t::text AS x FROM ${owner('wms')}.${owner(name)} t WHERE t::text LIKE ${`%${MARCA}%`} LIMIT 1`;
      if (fila) out.push({ tabla: name, ejemplo: fila.x.slice(Math.max(0, fila.x.indexOf(MARCA) - 80), fila.x.indexOf(MARCA) + 120) });
    }
    return out;
  }

  it('el motivo que manda el gateway llega en español y el servidor lo traduce al mostrarlo', () => {
    // Así queda guardado el aviso cuando una impresora rechaza una orden (modules/devices.ts + apps/gateway).
    const guardado = 'El equipo IMP-1 no pudo hacer la orden print: una impresora no sabe hacer "scan".';
    conIdioma('en', () => {
      expect(tGuardado(guardado)).toBe('⟦El equipo IMP-1 no pudo hacer la orden print: ⟦una impresora no sabe hacer "scan"⟧.⟧');
    });
  });

  it('la demo, el simulador y las pantallas pedidos en otro idioma guardan todo en español', async () => {
    const services = createServices(sql);
    await conIdioma('en', async () => {
      await seedDemo(sql, owner);
      const actor = async (username: string) => {
        const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = ${username}`;
        return (await loadUserActor(sql, u!.id))!;
      };
      await completarPantallas(services, { admin: await actor('admin'), supervisor: await actor('supervisor'), operador: await actor('op_ali'), operadorUsuario: 'op_ali' }, 'ALI');
      const stats = await simulate(services, { rounds: 1, seed: 11 });
      expect(stats.errorsCaught.internal ?? 0).toBe(0);
    });
    // Que sí corrió el día completo (si no, no prueba nada).
    const [cuenta] = await sql<{ almacenes: number; movimientos: number; auditoria: number }[]>`
      SELECT (SELECT count(*)::int FROM wms.warehouse) AS almacenes, (SELECT count(*)::int FROM wms.inventory_movement) AS movimientos,
             (SELECT count(*)::int FROM wms.audit_log) AS auditoria`;
    expect(cuenta!.almacenes).toBe(5);
    expect(cuenta!.movimientos).toBeGreaterThan(100);
    expect(cuenta!.auditoria).toBeGreaterThan(100);
    expect(await tablasConMarca()).toEqual([]);
    expect(await ledgerMatchesBalances(sql)).toBe(true);
  }, 240_000);

  it('lo que responde sí sale traducido: errores, consultas y lo guardado en español', async () => {
    const services = createServices(sql);
    const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = 'admin'`;
    const admin = (await loadUserActor(sql, u!.id))!;
    await conIdioma('en', async () => {
      // Un error de validación del negocio: el mensaje traducido, el código igual.
      const err = await services.bus.execute(admin, 'inventory.move', {
        warehouseCode: 'ALI', fromLocationCode: 'NO-EXISTE', toLocationCode: 'TAMPOCO', sku: 'ALI-ARROZ-1K', qty: 1,
      }).then(() => null, (e: unknown) => toAppError(e));
      expect(err?.code).toBe('not_found');
      expect(err?.message).toContain(MARCA);
      // Una consulta con textos del sistema (catálogo de ajustes).
      const ajustes = await consulta(services)<{ label: string }[]>(admin, 'view.settings', {});
      expect(ajustes.length).toBeGreaterThan(0);
      expect(ajustes.every((a) => a.label.startsWith(MARCA))).toBe(true);
    });
    // Lo mismo en español no lleva la marca.
    const ajustes = await consulta(services)<{ label: string }[]>(admin, 'view.settings', {});
    expect(ajustes.some((a) => a.label.includes(MARCA))).toBe(false);
    expect(await tablasConMarca()).toEqual([]);
  });

  it('por HTTP el idioma llega en Accept-Language y la base sigue en español', async () => {
    const services = createServices(sql);
    const app = createApp(services);
    const [u] = await sql<{ id: string }[]>`SELECT id FROM wms.app_user WHERE username = 'admin'`;
    const admin = (await loadUserActor(sql, u!.id))!;
    // Una llave de API para no pasar por el inicio de sesión.
    const llave = await services.bus.execute(admin, 'apikey.create', { name: 'idiomas', permissions: ['warehouse.create'] });
    if (llave.status !== 'done') throw new Error(`apikey.create quedó ${llave.status}`);
    const token = (llave.result as { key: string }).key;
    const pide = (ruta: string, cuerpo: unknown, idioma?: string) => app.request(ruta, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', ...(idioma ? { 'accept-language': idioma } : {}) },
      body: JSON.stringify(cuerpo),
    });
    const res = await pide('/api/commands/warehouse.create', { input: { code: 'IDI', name: 'Idiomas', timezone: 'America/Mexico_City' } }, 'en');
    expect(res.status).toBe(200);
    // El mismo almacén otra vez: el error sale en el idioma pedido.
    const mal = await pide('/api/commands/warehouse.create', { input: { code: 'IDI', name: 'Otra vez' } }, 'en');
    const cuerpo = await mal.json() as { error?: { code: string; message: string } };
    expect(mal.status).toBe(409);
    expect(cuerpo.error?.message).toContain(MARCA);
    const enEspanol = await pide('/api/commands/warehouse.create', { input: { code: 'IDI', name: 'Otra vez' } });
    expect(JSON.stringify(await enEspanol.json())).not.toContain(MARCA);
    expect(await tablasConMarca()).toEqual([]);
  });
});
