// Adaptador genérico para sistemas de surtido por voz.
//
// En los sistemas de voz, la terminal del operador (diadema + equipo en el
// cinturón) habla con un servidor de voz, y ese servidor habla con el WMS por
// TCP o HTTP con mensajes de tarea: "di esto", "el operador contestó esto".
// Cada marca tiene su formato; aquí definimos uno abierto y sencillo, de una
// línea JSON por mensaje, que se puede poner al frente de cualquier servidor de
// voz con un traductor pequeño (o usarlo directo en desarrollos propios):
//
//   gateway -> voz:  {"type":"speak","id":"<uuid de la orden>","operator":"OP-07","text":"Pasillo 3, nivel 2","expect":"42"}
//   voz -> gateway:  {"type":"confirm","operator":"OP-07","words":"42","replyTo":"<uuid de la orden>","taskId":"<uuid opcional>"}
//   voz -> gateway:  {"type":"heartbeat"}                       (cada 10-30 s, opcional)
//   voz -> gateway:  {"type":"error","replyTo":"<uuid>","reason":"operador sin sesión"}
//
// "expect" es lo que el WMS espera oír (dígitos de control de la ubicación,
// cantidad). El servidor de voz puede usarlo para repetir la pregunta sin ir y
// volver al WMS; aun así, la validación final la hace el WMS con voice_confirm.
//
// Traducción con el contrato:
//   speak             -> {"type":"speak",...}
//   "confirm"         -> evento voice_confirm
//   "error"           -> evento command_result con ok=false
//   "heartbeat"       -> evento heartbeat
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { DeviceAdapter, DeviceCommand, DeviceEvent, DeviceKind } from '@almacen/device-contract';
import { TcpTextClient } from './light-modules.js';
import { t } from '../textos.js';

const ConfigSchema = z.object({
  deviceCode: z.string().min(1).max(64),
  /** Servidor de voz al que se conecta el gateway. */
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
});
export type VoiceTcpConfig = z.infer<typeof ConfigSchema>;

/** Lo que puede mandar el servidor de voz (se valida; lo demás se ignora). */
const Incoming = z.discriminatedUnion('type', [
  z.object({ type: z.literal('confirm'), operator: z.string().min(1).max(64), words: z.string().max(200), replyTo: z.string().optional(), taskId: z.string().uuid().optional() }),
  z.object({ type: z.literal('error'), replyTo: z.string().uuid(), reason: z.string().max(200).optional() }),
  z.object({ type: z.literal('heartbeat') }),
]);

export class VoiceTcpAdapter implements DeviceAdapter {
  readonly name = 'voice-tcp';
  readonly kinds: readonly DeviceKind[] = ['voice'];
  private cfg!: VoiceTcpConfig;
  private client?: TcpTextClient;
  private emit: (e: DeviceEvent) => void = () => {};

  async start(config: Record<string, unknown>, emit: (e: DeviceEvent) => void): Promise<void> {
    this.cfg = ConfigSchema.parse(config);
    this.emit = emit;
    this.client = new TcpTextClient(this.cfg.host, this.cfg.port, 'line', 'el servidor de voz', 'utf8');
    this.client.onFrame = (f) => this.onFrame(f);
    this.client.onConnectionChange = (c) => this.event({ type: 'heartbeat', info: { servidorVoz: c ? 'conectado' : 'sin conexión' } });
    await this.client.connect();
  }

  async send(cmd: DeviceCommand): Promise<{ ok: boolean; reason?: string }> {
    if (!this.client) return { ok: false, reason: t('el adaptador no ha arrancado') };
    try {
      if (cmd.type === 'speak') {
        // JSON.stringify ya escapa saltos de línea: un texto no puede partir el mensaje en dos.
        await this.client.send(JSON.stringify({ type: 'speak', id: cmd.id, operator: cmd.operator, text: cmd.text, expect: cmd.expect }));
        return { ok: true };
      }
      if (cmd.type === 'test') {
        await this.client.send(JSON.stringify({ type: 'heartbeat' }));
        return { ok: true };
      }
      return { ok: false, reason: t('el adaptador voice-tcp no maneja órdenes "{type}"', { type: cmd.type }) };
    } catch (err: any) {
      return { ok: false, reason: String(err?.message ?? err).slice(0, 200) };
    }
  }

  private onFrame(frame: string) {
    let parsed: unknown;
    try { parsed = JSON.parse(frame); } catch { return; } // no es JSON: se ignora
    const msg = Incoming.safeParse(parsed);
    if (!msg.success) return;
    const m = msg.data;
    if (m.type === 'confirm') this.event({ type: 'voice_confirm', operator: m.operator, words: m.words, taskId: m.taskId });
    else if (m.type === 'error') this.event({ type: 'command_result', commandId: m.replyTo, ok: false, reason: m.reason ?? t('el servidor de voz rechazó la orden') });
    else this.event({ type: 'heartbeat' });
  }

  /** Completa id, equipo y hora de cada evento. */
  private event(e: Record<string, unknown>) {
    this.emit({ id: randomUUID(), deviceCode: this.cfg.deviceCode, at: new Date().toISOString(), ...e } as DeviceEvent);
  }

  async stop(): Promise<void> {
    await this.client?.close();
    this.client = undefined;
  }
}

/** Para el índice de adaptadores del gateway. */
export function createVoiceTcpAdapter(): DeviceAdapter {
  return new VoiceTcpAdapter();
}
