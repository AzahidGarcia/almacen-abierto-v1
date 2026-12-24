// pnpm --filter @almacen/terminal bench
//
// ¿Cuánto le agrega el modo terminal a cada pantalla, comparado con la
// pistola del navegador? Se mide en tres partes:
//
//   1. Render: armar la pantalla de texto y calcular solo lo que cambió
//      (sin red). Por perfil de pantalla, en microsegundos y bytes.
//   2. Terminal de punta a punta: una pistola simulada conectada por SSH de
//      verdad (cifrado incluido) hace el flujo Mover contra el servidor real
//      del WMS. Se mide desde que "escanea" (manda el código y Enter) hasta
//      que la pantalla siguiente llegó completa a la pistola.
//   3. Navegador: lo mismo que hace la pistola del navegador en cada pantalla
//      (fetch de la consulta view.rf_scan y del comando inventory.move), medido
//      con el mismo servidor y la misma base.
//
// La diferencia entre 2 y 3 es lo que agrega la terminal (SSH, el servidor de
// terminal y el dibujo). Usa su propia base: BENCH_DATABASE_NAME
// (almacen_bench_terminal por defecto). Con BENCH_TERMINAL_SALIDA=archivo.json
// guarda los números para comparar antes y después.
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { Pantalla, type Vista } from '../src/pantalla.js';

process.env.TEST_DATABASE_NAME = process.env.BENCH_DATABASE_NAME ?? 'almacen_bench_terminal';
// Aquí una sola pistola manda cientos de pantallas por minuto: se sube el límite por dirección del WMS
// (en un almacén real, todas las pistolas del modo terminal comparten la dirección del servidor de terminal).
process.env.RATE_LIMIT_PER_MINUTE ??= '100000';
const VUELTAS = Number(process.env.BENCH_TERMINAL_VUELTAS ?? 150);

const pct = (arr: number[], p: number) => (arr.length ? [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))]! : 0);
const f1 = (x: number) => x.toFixed(1);
const f2 = (x: number) => x.toFixed(2);

// ---------------------------------------------------------------------
// 1. Render
// ---------------------------------------------------------------------
function medirRender() {
  const filas: { perfil: string; completoUs: number; cambioP50Us: number; cambioP95Us: number; bytesCompleto: number; bytesTecla: number; bytesPantalla: number }[] = [];
  const paso = (i: number, valor: string): Vista => ({
    titulo: 'Mover', tituloDerecha: `${(i % 4) + 1}/4`,
    lineas: [['Escanea la ubicación origen', 'Escanea el artículo', 'Cantidad', 'Escanea la ubicación destino'][i % 4]!, 'TERM-1 x3', 'De A-01-01-02 a B-01-01-01'],
    mensaje: i % 4 === 0 ? { tipo: 'ok', texto: `Movidas ${i} pzas de TERM-1 de A-01-01-02 a B-01-01-01.` } : null,
    entrada: { valor }, pie: 'F1 Ayuda F3 Atras F2 Saltar',
  });
  for (const [perfil, ancho, alto] of [['20x16', 20, 16], ['16x8', 16, 8], ['40x8', 40, 8], ['80x24', 80, 24]] as const) {
    const N = 5000;
    // Pantalla completa (primera vez o Ctrl-L).
    let t0 = performance.now();
    let bytesCompleto = 0;
    for (let i = 0; i < N; i++) bytesCompleto = new Pantalla(ancho, alto).dibujar(paso(i, '')).length;
    const completoUs = ((performance.now() - t0) / N) * 1000;
    // Cambio de pantalla (siguiente paso) y una tecla.
    const p = new Pantalla(ancho, alto);
    p.dibujar(paso(0, ''));
    const tiempos: number[] = [];
    let bytesPantalla = 0;
    let bytesTecla = 0;
    for (let i = 1; i <= N; i++) {
      t0 = performance.now();
      const out = p.dibujar(paso(i, ''));
      tiempos.push((performance.now() - t0) * 1000);
      bytesPantalla += out.length;
      bytesTecla += p.dibujar(paso(i, 'A')).length;
    }
    filas.push({
      perfil, completoUs, cambioP50Us: pct(tiempos, 0.5), cambioP95Us: pct(tiempos, 0.95),
      bytesCompleto, bytesTecla: Math.round(bytesTecla / N), bytesPantalla: Math.round(bytesPantalla / N),
    });
  }
  return filas;
}

// ---------------------------------------------------------------------
// 2 y 3. De punta a punta: terminal por SSH contra navegador (fetch)
// ---------------------------------------------------------------------
async function medirPuntaAPunta() {
  const { levantar, operador, Pistola, CLAVE } = await import('../test/ayuda.js');
  const { run } = await import('../../server/test/helpers.js');
  console.log('Terminal: preparando base, servidor del WMS y servidor de terminal…');
  const b = await levantar();
  try {
    const env = b.env;
    await operador(env, 'op_bench');
    await run(env, env.admin, 'item.create', { sku: 'BEN-1', description: 'Artículo bench' });
    // Las piezas van y vienen entre A-01-01-01 y B-01-01-01: con 10 alcanza.
    await run(env, env.admin, 'inventory.adjust', { warehouseCode: 'WH1', locationCode: 'A-01-01-01', sku: 'BEN-1', delta: 10, category: 'found', reasonCode: 'BENCH' });

    const p = await Pistola.conectar(b.term.ssh.puerto, { ancho: 20, alto: 16 });
    await p.esperar(/Usuario:/);
    await p.teclear('op_bench');
    await p.esperar(/Contrasena:/);
    await p.teclear(CLAVE);
    await p.esperar(/PISO WH1/);
    const sesion = () => [...b.term.ssh.conexiones].find((c) => !c.estaCerrada)!.sesion;
    p.escanear(String(sesion().flujosPermitidos().findIndex((f) => f.id === 'move') + 1));
    await p.esperar(/ubicacion origen/i);

    // Mismo usuario por HTTP, como la pistola del navegador (fetch a /api/...).
    const login = await fetch(`${b.apiUrl}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'op_bench', password: CLAVE }) });
    const token = ((await login.json()) as { token: string }).token;
    const navegador = async (ruta: string, cuerpo: unknown) => {
      const t0 = performance.now();
      const res = await fetch(`${b.apiUrl}${ruta}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(cuerpo) });
      await res.json();
      if (!res.ok) throw new Error(`${ruta}: ${res.status}`);
      return performance.now() - t0;
    };

    const t = { soloPantalla: [] as number[], conConsulta: [] as number[], conComando: [] as number[], navConsulta: [] as number[], navComando: [] as number[] };
    const medir = async (accion: () => void, re: RegExp) => {
      const t0 = performance.now();
      accion();
      await p.esperar(re);
      return performance.now() - t0;
    };
    const CALENTAR = 10;
    for (let i = 0; i < VUELTAS + CALENTAR; i++) {
      const cuenta = i >= CALENTAR;
      const destino = i % 2 ? 'A-01-01-01' : 'B-01-01-01';
      const origen = i % 2 ? 'B-01-01-01' : 'A-01-01-01';
      // Origen: la pantalla siguiente sale del motor, sin hablar con el servidor.
      const a = await medir(() => p.escanear(origen), /Escanea el articulo/);
      // Artículo: la terminal pregunta view.rf_scan (lote, caducidad) antes de la pantalla siguiente.
      const c = await medir(() => p.escanear('BEN-1'), /Cantidad/);
      await p.teclear('1', false);
      p.escribir('\r');
      await p.esperar(/ubicacion destino/i);
      // Destino: se manda inventory.move y se espera la pantalla con el mensaje de lo hecho.
      const m = await medir(() => p.escanear(destino), new RegExp(`Movidas 1 pzas de BEN-1 de ${origen} a ${destino}`));
      await p.esperar(/ubicacion origen/i);
      // Lo mismo desde el "navegador": la consulta del artículo y el comando, con fetch.
      const nc = await navegador('/api/queries/view.rf_scan', { input: { warehouseCode: 'WH1', code: 'BEN-1' } });
      const nm = await navegador('/api/commands/inventory.move', {
        input: { fromLocationCode: origen, sku: 'BEN-1', qty: 1, toLocationCode: destino, warehouseCode: 'WH1' }, idempotencyKey: `bench:${i}`,
      });
      if (cuenta) {
        t.soloPantalla.push(a);
        t.conConsulta.push(c);
        t.conComando.push(m);
        t.navConsulta.push(nc);
        t.navComando.push(nm);
      }
    }
    const bytes = [...b.term.ssh.conexiones].reduce((s, c) => s + c.bytesEnviados, 0);
    p.cortar();
    return { ...t, bytesPorVuelta: Math.round(bytes / (VUELTAS + CALENTAR)) };
  } finally {
    await b.cerrar();
  }
}

const render = medirRender();
const e2e = await medirPuntaAPunta();
const cpu = os.cpus();
const maquina = `${cpu.length} CPU (${cpu[0]?.model.trim() ?? 'desconocido'}), ${Math.round(os.totalmem() / 2 ** 30)} GB, ${os.platform()} ${os.release()}`;
const fila = (nombre: string, arr: number[]) => `| ${nombre} | ${f1(pct(arr, 0.5))} | ${f1(pct(arr, 0.95))} |`;
const lineas = [
  `Modo terminal, ${new Date().toISOString().slice(0, 10)}, ${maquina}. Node ${process.version}.`,
  '',
  'Render de una pantalla (sin red), promedio de 5,000:',
  '',
  '| Perfil | Pantalla completa (µs) | Cambio de paso p50 (µs) | p95 (µs) | Bytes pantalla completa | Bytes cambio de paso | Bytes por tecla |',
  '|---|---|---|---|---|---|---|',
  ...render.map((r) => `| ${r.perfil} | ${f1(r.completoUs)} | ${f2(r.cambioP50Us)} | ${f2(r.cambioP95Us)} | ${r.bytesCompleto} | ${r.bytesPantalla} | ${r.bytesTecla} |`),
  '',
  `De punta a punta, flujo Mover, ${VUELTAS} vueltas (ms; pistola por SSH en la misma máquina):`,
  '',
  '| Qué | p50 | p95 |',
  '|---|---|---|',
  fila('Terminal: pantalla sin servidor (origen)', e2e.soloPantalla),
  fila('Terminal: pantalla con consulta view.rf_scan (artículo)', e2e.conConsulta),
  fila('Navegador: fetch de view.rf_scan', e2e.navConsulta),
  fila('Terminal: pantalla con comando inventory.move (destino)', e2e.conComando),
  fila('Navegador: fetch de inventory.move', e2e.navComando),
  '',
  `Lo que agrega la terminal: consulta ${f1(pct(e2e.conConsulta, 0.5) - pct(e2e.navConsulta, 0.5))} ms, comando ${f1(pct(e2e.conComando, 0.5) - pct(e2e.navComando, 0.5))} ms (p50). Bytes a la pistola por vuelta completa del flujo: ${e2e.bytesPorVuelta}.`,
];
console.log(`\n${lineas.join('\n')}`);
if (process.env.BENCH_TERMINAL_SALIDA) writeFileSync(process.env.BENCH_TERMINAL_SALIDA, JSON.stringify({ fecha: new Date().toISOString(), maquina, render, e2e }, null, 2));
// Presupuesto: el render no debe agregar más de unos milisegundos (aquí, 2 ms en el peor perfil).
const peor = Math.max(...render.map((r) => Math.max(r.completoUs, r.cambioP95Us)));
if (peor > 2000) {
  console.error(`El render tardó ${f1(peor)} µs: más que el presupuesto de 2 ms.`);
  process.exit(1);
}
process.exit(0);
