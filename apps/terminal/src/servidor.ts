// Arranque del servidor de terminal: SSH siempre, telnet solo si se pide.
import type { ConfigTerminal } from './config.js';
import { huella, llaveDeHost } from './llaves.js';
import { RegistroSesiones } from './registro.js';
import { iniciarSsh, type ServidorSsh } from './servidor-ssh.js';
import { iniciarTelnet, type ServidorTelnet } from './servidor-telnet.js';

export const AVISO_TELNET = 'ATENCION: telnet esta ENCENDIDO. Todo viaja sin cifrar, contrasenas incluidas. '
  + 'Usalo solo en una red aislada para pistolas sin SSH (manual de administracion, "Modo terminal").';

export interface ServidorTerminal {
  ssh: ServidorSsh;
  telnet: ServidorTelnet | null;
  registro: RegistroSesiones;
  huella: string;
  cerrar(): Promise<void>;
}

export async function iniciarServidorTerminal(cfg: ConfigTerminal, opts: { hacerFetch?: typeof fetch; log?: (s: string) => void } = {}): Promise<ServidorTerminal> {
  const log = opts.log ?? ((s: string) => console.log(s));
  const registro = new RegistroSesiones(cfg.retomaMs, cfg.intentosMax);
  const llave = llaveDeHost({ llave: cfg.sshLlave, archivo: cfg.sshLlaveArchivo });
  const h = huella(llave.llave);
  if (llave.creada) log(`[terminal] Llave de host nueva creada en ${llave.origen} (guárdala: si cambia, las pistolas avisan).`);
  const ssh = await iniciarSsh(cfg, registro, llave.llave, opts);
  log(`[terminal] SSH escuchando en ${cfg.host}:${ssh.puerto}. Huella de la llave de host: ${h}`);
  let telnet: ServidorTelnet | null = null;
  if (cfg.telnet) {
    telnet = await iniciarTelnet(cfg, registro, opts);
    log(`[terminal] Telnet escuchando en ${cfg.host}:${telnet.puerto}.`);
    log(`[terminal] ${AVISO_TELNET}`);
  } else log('[terminal] Telnet apagado (recomendado).');
  log(`[terminal] Servidor del WMS: ${cfg.apiUrl}`);
  return {
    ssh, telnet, registro, huella: h,
    cerrar: async () => {
      await registro.cerrarTodas();
      await ssh.cerrar();
      await telnet?.cerrar();
    },
  };
}
