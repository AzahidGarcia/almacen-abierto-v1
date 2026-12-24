// Servidor FALSO que implementa las rutas de equipos (DEVICE_API) en memoria.
//
// Sirve para probar el gateway, el SDK o tu propio equipo sin levantar el WMS
// completo. NO es para producción: no guarda nada en disco y los tokens van en claro.
//
//   import { startFakeDeviceServer } from '@almacen/device-sdk/testing';
//   const srv = await startFakeDeviceServer({ devices: { 'token-de-prueba': 'BASC-01' } });
//   // srv.url, srv.events, srv.queueCommand('IMP-01', { type: 'print', ... }), srv.acks
import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { DEVICE_API, DeviceCommand, DeviceEvent } from '@almacen/device-contract';

/** Una orden en la cola del servidor falso. */
interface QueuedCommand { cmd: DeviceCommand; deliveredAt: number | null; deliveries: number; ack: { ok: boolean; reason?: string } | null }

/** Lo que se puede encolar: la orden sin id, hora ni código (se llenan solos). */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type CommandInput = DistributiveOmit<DeviceCommand, 'id' | 'at' | 'deviceCode'> & { id?: string };

export interface FakeDeviceServer {
  url: string;
  port: number;
  /** Eventos aceptados (sin repetidos), en orden de llegada. */
  events: DeviceEvent[];
  /** Cuántos eventos llegaron repetidos (mismo id) y se ignoraron. */
  duplicates: number;
  /** Confirmaciones recibidas: { commandId, ok, reason }. */
  acks: { commandId: string; deviceCode: string; ok: boolean; reason?: string }[];
  /** Cuántas llamadas HTTP llegaron (todas las rutas). */
  requests: number;
  /** Encola una orden para un equipo y despierta a quien esté esperando. */
  queueCommand(deviceCode: string, cmd: CommandInput): DeviceCommand;
  /** Cuántas veces se entregó una orden (para ver re-entregas). */
  deliveries(commandId: string): number;
  /** Simula que no hay red: corta toda conexión en cuanto llega. */
  setOffline(offline: boolean): void;
  /** Contesta las siguientes n llamadas con este estado HTTP (por ejemplo 503). */
  failNext(status: number, times?: number): void;
  /** Espera hasta que haya al menos n eventos (o falla al pasar timeoutMs). */
  waitForEvents(n: number, timeoutMs?: number): Promise<DeviceEvent[]>;
  /** Espera hasta que haya al menos n confirmaciones. */
  waitForAcks(n: number, timeoutMs?: number): Promise<FakeDeviceServer['acks']>;
  close(): Promise<void>;
}

export interface FakeServerOptions {
  /** token → código de equipo. */
  devices: Record<string, string>;
  /** Si una orden entregada no se confirma en este tiempo, se vuelve a entregar (ms). */
  redeliverMs?: number;
  port?: number;
  host?: string;
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 5_000_000) throw new Error('cuerpo demasiado grande');
    chunks.push(c as Buffer);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function json(res: ServerResponse, status: number, body: unknown) {
  if (res.writableEnded || res.destroyed) return;
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

export async function startFakeDeviceServer(opts: FakeServerOptions): Promise<FakeDeviceServer> {
  const redeliverMs = opts.redeliverMs ?? 30_000;
  const seen = new Set<string>();
  const queues = new Map<string, QueuedCommand[]>();
  const waiters = new Map<string, Set<() => void>>();
  let offline = false;
  let failures: { status: number; left: number } | null = null;

  const state: FakeDeviceServer = {
    url: '', port: 0, events: [], duplicates: 0, acks: [], requests: 0,
    queueCommand(deviceCode, input) {
      const cmd = DeviceCommand.parse({ id: randomUUID(), at: new Date().toISOString(), ...input, deviceCode });
      const q = queues.get(deviceCode) ?? [];
      q.push({ cmd, deliveredAt: null, deliveries: 0, ack: null });
      queues.set(deviceCode, q);
      for (const wake of waiters.get(deviceCode) ?? []) wake();
      return cmd;
    },
    deliveries(id) {
      for (const q of queues.values()) for (const c of q) if (c.cmd.id === id) return c.deliveries;
      return 0;
    },
    setOffline(v) { offline = v; },
    failNext(status, times = 1) { failures = { status, left: times }; },
    async waitForEvents(n, timeoutMs = 5000) {
      const end = Date.now() + timeoutMs;
      while (state.events.length < n) {
        if (Date.now() > end) throw new Error(`Se esperaban ${n} eventos y llegaron ${state.events.length}.`);
        await new Promise((r) => setTimeout(r, 10));
      }
      return state.events;
    },
    async waitForAcks(n, timeoutMs = 5000) {
      const end = Date.now() + timeoutMs;
      while (state.acks.length < n) {
        if (Date.now() > end) throw new Error(`Se esperaban ${n} confirmaciones y llegaron ${state.acks.length}.`);
        await new Promise((r) => setTimeout(r, 10));
      }
      return state.acks;
    },
    close: async () => {},
  };

  /** Órdenes que se pueden entregar ya: sin ack y nunca entregadas o vencidas. */
  function pendingFor(deviceCode: string): QueuedCommand[] {
    const now = Date.now();
    return (queues.get(deviceCode) ?? []).filter((c) => !c.ack && (c.deliveredAt === null || now - c.deliveredAt > redeliverMs));
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    state.requests++;
    if (offline) { req.socket.destroy(); return; }
    if (failures && failures.left > 0) {
      failures.left--;
      return json(res, failures.status, { error: { code: 'simulated', message: 'falla simulada' } });
    }
    const auth = req.headers.authorization ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const deviceCode = opts.devices[token];
    if (!deviceCode) return json(res, 401, { error: { code: 'device_unauthorized', message: 'Token de equipo inválido, archivado o desactivado.' } });
    const url = new URL(req.url ?? '/', 'http://x');

    if (req.method === 'POST' && url.pathname === DEVICE_API.events) {
      let body: { events?: unknown[] };
      try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: { code: 'invalid', message: 'JSON no válido' } }); }
      const list = Array.isArray(body?.events) ? body.events : null;
      if (!list || list.length > 500) return json(res, 400, { error: { code: 'invalid', message: 'Manda una lista de eventos (o { "events": [...] }), máximo 500.' } });
      // Igual que el servidor real: un resultado por evento, en orden. Un evento
      // inválido o de otro equipo no tumba a los demás: sale como "rejected".
      const results: { id: string | null; status: 'ok' | 'duplicate' | 'rejected'; error?: { code: string; message: string } }[] = [];
      for (const raw of list) {
        const rawId = typeof (raw as { id?: unknown })?.id === 'string' ? (raw as { id: string }).id : null;
        const p = DeviceEvent.safeParse(raw);
        if (!p.success) { results.push({ id: rawId, status: 'rejected', error: { code: 'invalid', message: 'Evento inválido.' } }); continue; }
        const e = p.data;
        if (e.deviceCode !== deviceCode) {
          results.push({ id: e.id, status: 'rejected', error: { code: 'unknown_device', message: `El equipo "${e.deviceCode}" no existe en tu organización o este token no lo maneja.` } });
          continue;
        }
        if (seen.has(e.id)) { state.duplicates++; results.push({ id: e.id, status: 'duplicate' }); continue; }
        seen.add(e.id);
        state.events.push(e);
        results.push({ id: e.id, status: 'ok' });
      }
      return json(res, 200, { results });
    }

    if (req.method === 'GET' && url.pathname === DEVICE_API.commands) {
      const wait = Math.max(0, Math.min(25, Number(url.searchParams.get('wait') ?? 0) || 0));
      let ready = pendingFor(deviceCode);
      if (ready.length === 0 && wait > 0) {
        // Espera larga: contesta en cuanto llegue una orden o al vencer el tiempo.
        await new Promise<void>((resolve) => {
          const set = waiters.get(deviceCode) ?? new Set();
          waiters.set(deviceCode, set);
          const done = () => { clearTimeout(t); set.delete(done); resolve(); };
          const t = setTimeout(done, wait * 1000);
          set.add(done);
          res.once('close', done);
        });
        ready = pendingFor(deviceCode);
      }
      const now = Date.now();
      for (const c of ready) { c.deliveredAt = now; c.deliveries++; }
      return json(res, 200, { commands: ready.map((c) => c.cmd) });
    }

    const ackMatch = req.method === 'POST' ? /^\/api\/devices\/commands\/([^/]+)\/ack$/.exec(url.pathname) : null;
    if (ackMatch) {
      const id = decodeURIComponent(ackMatch[1]!);
      const item = (queues.get(deviceCode) ?? []).find((c) => c.cmd.id === id);
      if (!item) return json(res, 404, { error: { code: 'not_found', message: 'No se encontró la orden para este equipo.' } });
      let body: { ok?: unknown; reason?: unknown };
      try { body = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: { code: 'invalid', message: 'JSON no válido' } }); }
      if (typeof body.ok !== 'boolean') return json(res, 400, { error: { code: 'invalid', message: 'Falta ok.' } });
      if (!item.ack) {
        item.ack = { ok: body.ok, reason: typeof body.reason === 'string' ? body.reason : undefined };
        state.acks.push({ commandId: id, deviceCode, ...item.ack });
      }
      return json(res, 200, { ok: true });
    }

    return json(res, 404, { error: { code: 'not_found', message: 'Ruta no encontrada.' } });
  }

  const server = createServer((req, res) => { handle(req, res).catch((e) => json(res, 500, { error: { code: 'internal', message: String(e) } })); });
  await new Promise<void>((resolve) => server.listen(opts.port ?? 0, opts.host ?? '127.0.0.1', resolve));
  state.port = (server.address() as { port: number }).port;
  state.url = `http://${opts.host ?? '127.0.0.1'}:${state.port}`;
  state.close = () => new Promise<void>((resolve) => {
    for (const set of waiters.values()) for (const wake of [...set]) wake();
    server.closeAllConnections();
    server.close(() => resolve());
  });
  return state;
}
