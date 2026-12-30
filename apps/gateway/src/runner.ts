// Lo que corre por cada equipo: su adaptador, el envío de eventos con cola en
// disco y la escucha de órdenes con espera larga.
//
//   equipo ──(adaptador)──▶ eventos ──▶ cola en disco ──POST──▶ servidor
//   equipo ◀──(adaptador)── órdenes ◀──GET ?wait=25── servidor
//                                └──ack (ok / motivo)──▶ servidor
import { DeviceCommand, DeviceEvent, type DeviceAdapter } from '@almacen/device-contract';
import { buildEvent, DeviceApiError, DeviceClient, MAX_EVENTS_PER_CALL, type EventResult } from '@almacen/device-sdk';
import type { AdapterDefinition } from './adapters/types.js';
import { Backoff, sleep } from './backoff.js';
import type { DeviceConfig, GatewayConfig } from './config.js';
import { clip, type Logger } from './log.js';
import { CommandJournal, EventQueue } from './queue.js';
import { t } from './textos.js';

export const GATEWAY_VERSION = '0.1.0';

export interface RunnerStatus {
  deviceCode: string;
  adapter: string;
  online: boolean;
  queued: number;
  lastError: string | null;
}

/** Ejecuta una promesa con tiempo máximo. */
function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${what} tardó más de ${Math.round(ms / 1000)} s`)), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export class DeviceRunner {
  private adapter: DeviceAdapter | null = null;
  private readonly queue: EventQueue;
  private readonly journal: CommandJournal;
  private readonly stopCtl = new AbortController();
  private loops: Promise<void>[] = [];
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private heartbeat: DeviceEvent | null = null; // el latido no se guarda en disco: solo vale el más reciente
  private wake: (() => void) | null = null;
  private online = true;
  private lastError: string | null = null;
  private rejectedCount = 0;
  private naps = new Set<AbortController>();

  constructor(
    private readonly device: DeviceConfig,
    private readonly cfg: GatewayConfig,
    private readonly def: AdapterDefinition,
    private readonly client: DeviceClient,
    private readonly log: Logger,
  ) {
    this.queue = new EventQueue(cfg.cola.carpeta, device.codigo);
    this.journal = new CommandJournal(cfg.cola.carpeta, device.codigo);
  }

  private get code() { return this.device.codigo; }

  status(): RunnerStatus {
    return { deviceCode: this.code, adapter: this.def.name, online: this.online, queued: this.queue.size, lastError: this.lastError };
  }

  /** Espera antes de reintentar; se corta si se detiene el gateway o si la red ya volvió. */
  private async nap(ms: number) {
    const ctl = new AbortController();
    this.naps.add(ctl);
    await sleep(ms, AbortSignal.any([this.stopCtl.signal, ctl.signal]));
    this.naps.delete(ctl);
  }

  /** Cambia el estado de conexión y lo escribe en el registro solo cuando cambia. */
  private setOnline(ok: boolean, err?: Error) {
    if (ok && !this.online) {
      this.log.info(this.code, `Conexión con el servidor recuperada.${this.queue.size ? ` Enviando ${this.queue.size} evento(s) guardados.` : ''}`);
      // Si el otro ciclo está esperando para reintentar, que lo haga ya.
      for (const n of this.naps) n.abort();
    }
    if (!ok) {
      const msg = err?.message ?? 'sin conexión';
      if (this.online || msg !== this.lastError) {
        const fatal = err instanceof DeviceApiError && !err.retryable;
        this.log[fatal ? 'error' : 'warn'](this.code, `${msg}${fatal ? '' : ' Los eventos se guardan en disco y se mandarán al volver la conexión.'}`);
      }
      this.lastError = msg;
    } else this.lastError = null;
    this.online = ok;
  }

  async start(): Promise<void> {
    if (this.queue.size) this.log.info(this.code, `Hay ${this.queue.size} evento(s) guardados de antes; se mandarán primero.`);
    this.loops.push(this.sendLoop(), this.commandLoop(), this.adapterLoop());
    // Latido: al arrancar y luego cada latido_s.
    this.queueHeartbeat();
    this.heartbeatTimer = setInterval(() => this.queueHeartbeat(), this.cfg.latido_s * 1000);
  }

  async stop(): Promise<void> {
    this.stopCtl.abort();
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.wake?.();
    await this.adapter?.stop().catch(() => {});
    await Promise.all(this.loops.map((l) => l.catch(() => {})));
  }

  /** Arranca el adaptador; si falla (por ejemplo, el puerto no existe aún), reintenta. */
  private async adapterLoop() {
    const backoff = new Backoff(2000, 60_000);
    while (!this.stopCtl.signal.aborted) {
      const adapter = this.def.create({ deviceCode: this.code, log: this.log });
      try {
        await adapter.start(this.device.opciones, (e) => this.onEvent(e));
        this.adapter = adapter;
        this.log.info(this.code, `Adaptador ${this.def.name} iniciado${this.device.nombre ? ` (${this.device.nombre})` : ''}.`);
        return;
      } catch (err) {
        await adapter.stop().catch(() => {});
        this.log.error(this.code, `No se pudo iniciar el adaptador ${this.def.name}: ${(err as Error).message}`);
        await sleep(backoff.next(), this.stopCtl.signal);
      }
    }
  }

  /** Lo que manda el adaptador: se completa, se valida y se guarda en la cola. */
  private onEvent(e: DeviceEvent) {
    // El código del equipo lo pone el gateway: un adaptador no puede hablar por otro equipo.
    const parsed = DeviceEvent.safeParse({ ...e, deviceCode: this.code });
    if (!parsed.success) {
      this.log.warn(this.code, `Evento descartado por no cumplir el contrato: ${clip(parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join('; '), 200)}`);
      return;
    }
    if (parsed.data.type === 'heartbeat') this.heartbeat = parsed.data;
    else this.queue.push(parsed.data);
    this.wake?.();
  }

  private queueHeartbeat() {
    this.onEvent(buildEvent(this.code, {
      type: 'heartbeat',
      info: { gateway: GATEWAY_VERSION, adaptador: this.def.name, cola: this.queue.size, rechazados: this.rejectedCount, equipoConectado: this.adapter !== null },
    }));
  }

  /** Manda lo que haya en la cola, en lotes de hasta 500, en orden. */
  private async sendLoop() {
    const backoff = new Backoff(1000, 60_000);
    while (!this.stopCtl.signal.aborted) {
      if (this.queue.size === 0 && !this.heartbeat) {
        await new Promise<void>((r) => { this.wake = r; });
        this.wake = null;
        continue;
      }
      const batch = this.queue.peek(MAX_EVENTS_PER_CALL - 1);
      const hb = this.heartbeat;
      const toSend = hb ? [...batch, hb] : batch;
      try {
        const out = await this.client.postEvents(toSend);
        // El servidor contesta evento por evento: los que no aceptó (código de
        // equipo que este token no maneja, datos fuera del contrato, o el negocio
        // dijo que no) se apartan con su motivo; reintentarlos no serviría.
        this.setAside(toSend, out.rejected);
        this.queue.remove(batch.map((e) => e.id));
        if (hb === this.heartbeat) this.heartbeat = null;
        backoff.reset();
        this.setOnline(true);
      } catch (err) {
        if (this.stopCtl.signal.aborted) break;
        if (err instanceof DeviceApiError && (err.status === 400 || err.status === 422)) {
          // Algún evento trae datos que el servidor no acepta: se buscan uno por uno
          // y se apartan para que no detengan a los demás.
          await this.isolateRejected(toSend);
          continue;
        }
        // Sin red: el latido se descarta (al volver se manda uno nuevo); los eventos esperan en disco.
        this.heartbeat = null;
        this.setOnline(false, err as Error);
        await this.nap(backoff.next());
      }
    }
  }

  /** Aparta (y anota en el registro) los eventos que el servidor recibió pero no aceptó. */
  private setAside(sent: DeviceEvent[], rejected: EventResult[]) {
    for (const r of rejected) {
      const e = sent.find((x) => x.id === r.id);
      if (!e || e.type === 'heartbeat') continue;
      const why = r.error ? `${r.error.code}: ${r.error.message}` : r.status;
      this.rejectedCount++;
      this.queue.reject(e, why);
      this.log.error(this.code, `El servidor no aceptó un evento ${e.type} (${e.id}); quedó apartado en la carpeta de la cola (.rechazados.jsonl). ${clip(why, 200)}`);
    }
  }

  private async isolateRejected(events: DeviceEvent[]) {
    for (const e of events) {
      try {
        const out = await this.client.postEvents([e]);
        this.setAside([e], out.rejected);
        if (e.type === 'heartbeat') this.heartbeat = null; else this.queue.remove([e.id]);
      } catch (err) {
        if (err instanceof DeviceApiError && (err.status === 400 || err.status === 422)) {
          if (e.type === 'heartbeat') { this.heartbeat = null; continue; }
          this.rejectedCount++;
          this.queue.reject(e, err.message);
          this.log.error(this.code, `El servidor rechazó un evento ${e.type} (${e.id}); quedó apartado en la carpeta de la cola (.rechazados.jsonl). ${clip(err.message, 200)}`);
        } else return; // otra falla (red): se reintenta todo en la vuelta normal
      }
    }
  }

  /** Pide órdenes con espera larga, las ejecuta una por una y las confirma. */
  private async commandLoop() {
    const backoff = new Backoff(1000, 60_000);
    while (!this.stopCtl.signal.aborted) {
      try {
        await this.retryAcks();
        const { commands, invalid } = await this.client.pollCommands({ waitSeconds: this.cfg.servidor.espera_ordenes_s, signal: this.stopCtl.signal });
        backoff.reset();
        this.setOnline(true);
        for (const bad of invalid) {
          if (!bad.id) continue;
          this.log.warn(this.code, `Orden ${bad.id} rechazada: ${bad.reason}`);
          this.journal.finish(bad.id, { ok: false, reason: bad.reason });
          await this.ack(bad.id, { ok: false, reason: bad.reason });
        }
        for (const cmd of commands) await this.handleCommand(cmd);
      } catch (err) {
        if (this.stopCtl.signal.aborted) break;
        this.setOnline(false, err as Error);
        await this.nap(backoff.next());
      }
    }
  }

  private async handleCommand(cmd: DeviceCommand) {
    // ¿Ya se ejecutó? (el servidor la volvió a mandar porque no le llegó el ack)
    const done = this.journal.find(cmd.id);
    if (done) {
      await this.ack(cmd.id, { ok: done.ok, reason: done.reason });
      return;
    }
    let result: { ok: boolean; reason?: string };
    if (this.journal.wasInterrupted(cmd.id)) {
      // Se cortó a la mitad: no se repite a ciegas (podría imprimir o desviar dos veces).
      result = { ok: false, reason: t('el gateway se reinició mientras ejecutaba esta orden; revisa el equipo antes de repetirla') };
    } else if (!this.adapter) {
      result = { ok: false, reason: t('el equipo todavía no está conectado al gateway') };
    } else {
      this.journal.begin(cmd.id);
      const started = Date.now();
      try {
        result = await withTimeout(this.adapter.send(cmd), this.cfg.tiempo_orden_ms, t('el equipo'));
      } catch (err) {
        result = { ok: false, reason: clip((err as Error).message, 200) };
      }
      const ms = Date.now() - started;
      this.log[result.ok ? 'info' : 'warn'](this.code, `Orden ${cmd.type} ${result.ok ? 'hecha' : `NO hecha: ${clip(result.reason ?? '', 150)}`} (${ms} ms).`);
    }
    this.journal.finish(cmd.id, result);
    await this.ack(cmd.id, result);
  }

  /** Manda la confirmación; si no hay red, queda en la bitácora y se reintenta antes de pedir más órdenes. */
  private async ack(id: string, result: { ok: boolean; reason?: string }) {
    try {
      await this.client.ack(id, result);
      this.journal.markAcked(id);
    } catch (err) {
      // 404/409: el servidor ya no tiene la orden (venció o ya estaba confirmada). Nada más que hacer.
      if (err instanceof DeviceApiError && (err.status === 404 || err.status === 409)) { this.journal.markAcked(id); return; }
      throw err;
    }
  }

  private async retryAcks() {
    for (const d of this.journal.unacked()) await this.ack(d.id, { ok: d.ok, reason: d.reason });
  }
}
