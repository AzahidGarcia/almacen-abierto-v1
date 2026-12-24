// Señal perdida a media tarea: la sesión se retoma al volver a entrar y un
// comando sin respuesta se reintenta con la MISMA llave de idempotencia (el
// servidor no lo aplica dos veces). También: perfil de pantalla por usuario
// SSH, una persona en una sola terminal e inactividad.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { run, type TestEnv } from '../../server/test/helpers.js';
import { CLAVE, F, Pistola, levantar, operador, type Banco } from './ayuda.js';

let b: Banco;
let env: TestEnv;

const saldo = async (loc: string, sku: string) => {
  const [r] = await env.sql<{ q: number }[]>`
    SELECT coalesce(sum(b.qty), 0)::float AS q FROM wms.inventory_balance b JOIN wms.item i ON i.id = b.item_id
    JOIN wms.location l ON l.id = b.location_id WHERE i.sku = ${sku} AND l.code = ${loc}`;
  return r!.q;
};
const esperarQue = async (fn: () => boolean, msg: string) => {
  const fin = Date.now() + 8000;
  while (!fn()) {
    if (Date.now() > fin) throw new Error(msg);
    await new Promise((r) => setTimeout(r, 20));
  }
};

async function entrar(p: Pistola) {
  await p.esperar(/Usuario:/);
  await p.teclear('op_retoma');
  await p.esperar(/Contrasena:/);
  await p.teclear(CLAVE);
}
const numeroMover = () => {
  const c = [...b.term.ssh.conexiones].find((x) => !x.estaCerrada)!;
  return c.sesion.flujosPermitidos().findIndex((f) => f.id === 'move') + 1;
};

beforeAll(async () => {
  b = await levantar();
  env = b.env;
  await operador(env, 'op_retoma');
  await run(env, env.admin, 'item.create', { sku: 'RET-1', description: 'Artículo para retomar' });
  await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'RET-1', delta: 10, category: 'found', reasonCode: 'HALLAZGO' });
}, 120_000);
afterAll(async () => b?.cerrar());

describe('retomar sin duplicar', () => {
  it('perfil 16x8 por usuario SSH: nada se sale de 16 columnas', async () => {
    // La pistola dice 80x24, pero el usuario SSH "16x8" fija el perfil.
    const p = await Pistola.conectar(b.term.ssh.puerto, { ancho: 80, alto: 24, usuarioSsh: '16x8' });
    const pant = await p.esperar(/Usuario:/);
    const renglones = pant.split('\n');
    expect(renglones.every((r) => r.length <= 16)).toBe(true);
    expect(renglones.slice(8).every((r) => r === '')).toBe(true);
    p.cortar();
  });

  it('se corta la señal a media línea: al volver a entrar sigue donde iba', async () => {
    const p1 = await Pistola.conectar(b.term.ssh.puerto);
    await entrar(p1);
    await p1.esperar(/PISO WH1/);
    p1.escanear(String(numeroMover()));
    await p1.esperar(/ubicacion origen/i);
    p1.escanear('A-01-01-01');
    await p1.esperar(/Escanea el articulo/);
    p1.escanear('RET-1');
    await p1.esperar(/Cantidad/);
    await p1.teclear('4');
    await p1.esperar(/ubicacion destino/i);
    p1.cortar();
    await esperarQue(() => [...b.term.ssh.conexiones].every((c) => c.estaCerrada), 'la conexión no se cerró');
    expect(b.term.registro.cuantas).toBe(1);

    const p2 = await Pistola.conectar(b.term.ssh.puerto);
    await entrar(p2);
    await p2.esperar(/Sesion retomada/);
    await p2.esperar(/4\/4 Escanea la ubicacion destino/i);

    // La red se cae justo después de que el servidor aplicó el movimiento: no llega la respuesta.
    b.perderRespuesta = (n) => n === 'inventory.move';
    p2.escanear('B-01-01-01');
    await p2.esperar(/Sin conexion con el servidor. Enter reintenta/);
    p2.escribir('\r');
    await p2.esperar(/Movidas 4 pzas de RET-1/);
    const movs = b.vistos.filter((v) => v.nombre === 'inventory.move');
    expect(movs).toHaveLength(2);
    expect(movs[1]!.idempotencyKey).toBe(movs[0]!.idempotencyKey);
    // Se aplicó una sola vez.
    expect(await saldo('A-01-01-01', 'RET-1')).toBe(6);
    expect(await saldo('B-01-01-01', 'RET-1')).toBe(4);

    // La misma persona entra desde otra pistola: la primera se cierra con aviso.
    const p3 = await Pistola.conectar(b.term.ssh.puerto);
    await entrar(p3);
    await p2.esperar(/Entraste desde otra terminal/);
    await esperarQue(() => p2.cerrada, 'la primera pistola no se cerró');
    await p3.esperar(/ubicacion origen/i);
    p3.escribir(F.F4);
    await p3.esperar(/PISO WH1/);
    p3.escribir(F.F4); // salir del menú cierra la sesión
    await esperarQue(() => p3.cerrada, 'salir no cerró la conexión');
    await esperarQue(() => b.term.registro.cuantas === 0, 'la sesión siguió registrada después de salir');
  });

  it('inactividad: se cierra la conexión y la tarea se conserva para retomarla', async () => {
    b.cfg.inactividadMs = 1500;
    const p = await Pistola.conectar(b.term.ssh.puerto);
    await entrar(p);
    await p.esperar(/PISO WH1/);
    p.escanear(String(numeroMover()));
    await p.esperar(/ubicacion origen/i);
    p.escanear('B-01-01-01');
    await p.esperar(/Escanea el articulo/);
    await p.esperar(/inactividad/, 5000);
    await esperarQue(() => p.cerrada, 'no se cerró por inactividad');
    b.cfg.inactividadMs = 0;
    const p2 = await Pistola.conectar(b.term.ssh.puerto);
    await entrar(p2);
    await p2.esperar(/Sesion retomada/);
    await p2.esperar(/Escanea el articulo/);
    p2.cortar();
  });

  it('una contraseña equivocada no entra y no muestra la contraseña', async () => {
    const p = await Pistola.conectar(b.term.ssh.puerto);
    await p.esperar(/Usuario:/);
    await p.teclear('op_retoma');
    await p.esperar(/Contrasena:/);
    await p.teclear('equivocada-123', false);
    await p.esperar(/> \*{14}/);
    p.escribir('\r');
    await p.esperar(/incorrectos/);
    expect(p.pantalla).not.toContain('equivocada');
    p.cortar();
  });
});
