// Configuración del gateway lista para copiar, armada con los datos del asistente.
//
// Sale en el formato que de verdad lee el gateway (apps/gateway/src/config.ts y
// apps/gateway/examples/gateway.ejemplo.yaml):
//   - servidor.url: la dirección del almacén;
//   - equipos[].codigo: el código con que se registró el equipo;
//   - equipos[].token_env: el NOMBRE de la variable de entorno con el token
//     (el token nunca va en el archivo; el gateway lo rechaza si lo ve ahí);
//   - equipos[].adaptador y opciones: según el tipo de equipo y cómo se conecta.
//
// Este archivo no importa nada del navegador: la prueba del gateway
// (apps/gateway/test/asistente.test.ts) lo usa para comprobar que lo que el
// asistente muestra pasa la validación real del gateway.
import type { DeviceKind, DeviceProtocol } from '@almacen/device-contract';

/** Traductor de los comentarios y avisos (lib/i18n.ts). Sin él salen en español, como en las pruebas. */
type Traduce = (texto: string) => string;
const enEspanol: Traduce = (x) => x;

export interface GatewaySnippetInput {
  /** Dirección del almacén tal como la ve el navegador (window.location.origin). */
  origin: string;
  code: string;
  name: string;
  kind: DeviceKind;
  protocol: DeviceProtocol;
  /** Lo que el asistente guardó en el servidor: host, port, url, broker, topic, serialPort, baudRate. */
  config: Record<string, unknown>;
}

export interface GatewaySnippet {
  /** Contenido de gateway.yaml. */
  yaml: string;
  /** Nombre de la variable de entorno donde va el token. */
  tokenEnv: string;
  /** Adaptador elegido. */
  adapter: string;
  /** Si hay que completar algo a mano (por ejemplo los nodos de un PLC), aquí se dice qué. */
  toComplete: string | null;
}

/** IMP-01 → ALMACEN_TOKEN_IMP_01 (letras, números y guion bajo, como pide el gateway). */
export function tokenEnvName(code: string): string {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `ALMACEN_TOKEN_${clean || 'EQUIPO'}`;
}

/** Texto entre comillas válido en YAML (las comillas de JSON también son de YAML). */
const q = (v: unknown) => JSON.stringify(String(v ?? ''));
const num = (v: unknown, fallback: number) => (Number(v) > 0 ? Math.trunc(Number(v)) : fallback);

/** Tipo de evento que manda un equipo por MQTT, según lo que es. */
function mqttEventType(kind: DeviceKind): string {
  if (kind === 'scale') return 'weight';
  if (kind === 'rfid_reader') return 'rfid_read';
  return 'scan';
}

/**
 * Elige el adaptador del gateway y sus opciones (en líneas YAML ya sangradas
 * para ir debajo de "opciones:"). Devuelve null si ningún adaptador del
 * gateway sirve para esa combinación (se conecta por API o en el navegador).
 */
export function gatewayAdapter(kind: DeviceKind, protocol: DeviceProtocol, c: Record<string, unknown>, t: Traduce = enEspanol):
  { adapter: string; options: string[]; toComplete: string | null } | null {
  const host = q(c.host);
  const port = num(c.port, 0);
  switch (protocol) {
    case 'tcp':
      if (kind === 'printer') return { adapter: 'zpl-tcp', options: [`host: ${host}`, `puerto: ${num(c.port, 9100)}`], toComplete: null };
      if (kind === 'scanner' || kind === 'conveyor' || kind === 'sorter') {
        return { adapter: 'scanner-tcp', options: ['modo: cliente', `host: ${host}`, `puerto: ${port}`], toComplete: null };
      }
      if (kind === 'rfid_reader') return { adapter: 'rfid-tcp', options: ['modo: cliente', `host: ${host}`, `puerto: ${port}`], toComplete: null };
      // Báscula con convertidor serie-red: el mismo adaptador de báscula, por tcp://.
      if (kind === 'scale') return { adapter: 'scale-serial', options: [`ruta: ${q(`tcp://${c.host}:${port}`)}`], toComplete: null };
      if (kind === 'light_module') return { adapter: 'light-modules', options: [`host: ${host}`, `port: ${port}`], toComplete: null };
      if (kind === 'voice') return { adapter: 'voice-tcp', options: [`host: ${host}`, `port: ${port}`], toComplete: null };
      return null;
    case 'serial':
      if (kind === 'scale') return { adapter: 'scale-serial', options: [`ruta: ${q(c.serialPort)}`, `baudios: ${num(c.baudRate, 9600)}`], toComplete: null };
      if (kind === 'scanner' || kind === 'conveyor' || kind === 'sorter') {
        return { adapter: 'scanner-serial', options: [`ruta: ${q(c.serialPort)}`, `baudios: ${num(c.baudRate, 9600)}`], toComplete: null };
      }
      return null;
    case 'mqtt': {
      const options = [`url: ${q(c.broker)}`];
      // Sin tema no escucha nada todavía; con tema, cada mensaje de texto es una lectura.
      if (c.topic) options.push('escuchar:', `  - tema: ${q(c.topic)}`, `    tipo: ${mqttEventType(kind)}`, '    formato: texto');
      return {
        adapter: 'mqtt-generic', options,
        toComplete: c.topic ? null : t('Pon en "escuchar" el tema MQTT donde el equipo publica (manual de equipos, adaptador mqtt-generic).'),
      };
    }
    case 'modbus_tcp':
      return { adapter: 'modbus-plc', options: [`host: ${host}`, `port: ${num(c.port, 502)}`],
        toComplete: t('Revisa con quien programó el PLC los registros y el mapa de carriles (manual de automatización, Modbus TCP).') };
    case 'opcua':
      return { adapter: 'opcua-plc', options: [`endpointUrl: ${q(c.url)}`],
        toComplete: t('Falta poner los nodos del PLC (nodes) que te da quien lo programó (manual de automatización, OPC UA).') };
    case 'vda5050':
      return { adapter: 'vda5050', options: [`brokerUrl: ${q(c.broker)}`, 'robots: []'],
        toComplete: t('Falta la lista de robots (robots) con su fabricante y número de serie (manual de automatización, robots).') };
    default:
      return null;
  }
}

const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/** Arma el gateway.yaml de un equipo (o null si este equipo no usa gateway). */
export function gatewaySnippet(i: GatewaySnippetInput, t: Traduce = enEspanol): GatewaySnippet | null {
  const a = gatewayAdapter(i.kind, i.protocol, i.config, t);
  if (!a) return null;
  const tokenEnv = tokenEnvName(i.code);
  let insecure = false;
  try {
    const u = new URL(i.origin);
    insecure = u.protocol === 'http:' && !LOCAL.includes(u.hostname);
  } catch {
    // dirección rara: se deja tal cual y el --check del gateway lo dice
  }
  const lines = [
    `# ${t('Configuración del gateway de almacen-abierto (gateway.yaml).')}`,
    `# ${t('El token NO va aquí: va en la variable de entorno de token_env.')}`,
    'servidor:',
    `  url: ${q(i.origin)}`,
  ];
  // El gateway no manda el token por http:// a otra computadora a menos que se le permita a propósito.
  if (insecure) lines.push(`  # ${t('El almacén usa http:// (sin cifrar). Solo en una red cerrada, quita el # de la línea siguiente:')}`, '  # permitir_http_sin_cifrar: true');
  lines.push(
    'equipos:',
    `  - codigo: ${q(i.code)}`,
    `    nombre: ${q(i.name)}`,
    `    token_env: ${tokenEnv}`,
    `    adaptador: ${a.adapter}`,
    '    opciones:',
    ...a.options.map((o) => `      ${o}`),
  );
  return { yaml: `${lines.join('\n')}\n`, tokenEnv, adapter: a.adapter, toComplete: a.toComplete };
}
