// Configuración del modo terminal. Todo sale de variables de entorno: aquí
// no hay ni debe haber secretos. La llave de host SSH se lee de un archivo
// fuera del repositorio (o de una variable); si el archivo no existe, se
// crea la primera vez (ver llaves.ts).
//
// Variables (todas opcionales):
//   TERMINAL_API_URL          dirección del servidor del WMS (http://localhost:8080)
//   TERMINAL_SSH_PUERTO       puerto SSH (2222)
//   TERMINAL_HOST             dirección donde escucha (0.0.0.0)
//   TERMINAL_SSH_LLAVE_ARCHIVO archivo con la llave privada de host (./llaves-terminal/ssh_host_ed25519_key)
//   TERMINAL_SSH_LLAVE        la llave privada de host en texto (en lugar del archivo)
//   TERMINAL_SSH_CLAVE        contraseña SSH compartida de los equipos (opcional; vacía = sin contraseña SSH,
//                             la persona entra con su usuario del WMS en la pantalla)
//   TERMINAL_TELNET           true para encender telnet (APAGADO por defecto: texto sin cifrar)
//   TERMINAL_TELNET_PUERTO    puerto telnet (2323)
//   TERMINAL_PERFIL           perfil de pantalla por defecto: auto, 20x16, 16x8, 40x8, 80x24 (auto)
//   TERMINAL_ACENTOS          true para mandar acentos y ñ (UTF-8); por defecto solo ASCII
//   TERMINAL_IDIOMA           idioma con el que empiezan las pistolas: es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR,
//                             pt-PT o de (es-MX). Cada persona lo cambia con F7. Chino y japonés van en UTF-8.
//   TERMINAL_SONIDO           false para no mandar el pitido (BEL) en errores (encendido)
//   TERMINAL_INACTIVIDAD_MIN  minutos sin teclas antes de cerrar la conexión (10)
//   TERMINAL_RETOMA_MIN       minutos que se guarda la tarea en curso tras desconectarse (30)
//   TERMINAL_INTENTOS_MAX     intentos fallidos de entrada por pistola cada 15 minutos (10)
//   TERMINAL_TECLAS           cambios de teclas, por ejemplo "ayuda=F1,Ctrl-A;atras=F3" (ver teclas.ts)

import { PERFILES, type PerfilPantalla } from './pantalla.js';
import { mapaDeTeclas, type MapaTeclas } from './teclas.js';
import { IDIOMAS, IDIOMA_BASE, idiomaValido, type Idioma } from './textos.js';

export interface ConfigTerminal {
  apiUrl: string;
  host: string;
  sshPuerto: number;
  sshLlaveArchivo: string;
  sshLlave: string | null;
  sshClave: string | null;
  telnet: boolean;
  telnetPuerto: number;
  perfil: 'auto' | PerfilPantalla;
  acentos: boolean;
  idioma: Idioma;
  sonido: boolean;
  inactividadMs: number;
  retomaMs: number;
  intentosMax: number;
  teclas: MapaTeclas;
}

/** Lee un sí/no de una variable de entorno. */
function siNo(v: string | undefined, porDefecto: boolean): boolean {
  if (v === undefined || v.trim() === '') return porDefecto;
  return ['1', 'true', 'si', 'sí', 'yes', 'on'].includes(v.trim().toLowerCase());
}

/** Lee un número de una variable de entorno (si no es número, usa el de por defecto). */
function numero(v: string | undefined, porDefecto: number): number {
  const n = Number(v);
  return v !== undefined && v.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : porDefecto;
}

export function leerConfig(env: NodeJS.ProcessEnv = process.env): ConfigTerminal {
  const perfil = (env.TERMINAL_PERFIL ?? 'auto').trim().toLowerCase();
  if (perfil !== 'auto' && !(perfil in PERFILES)) {
    throw new Error(`TERMINAL_PERFIL="${perfil}" no existe. Usa auto, ${Object.keys(PERFILES).join(', ')}.`);
  }
  const idioma = env.TERMINAL_IDIOMA?.trim() ? idiomaValido(env.TERMINAL_IDIOMA) : IDIOMA_BASE;
  if (!idioma) throw new Error(`TERMINAL_IDIOMA="${env.TERMINAL_IDIOMA}" no existe. Usa ${IDIOMAS.map((i) => i.codigo).join(', ')}.`);
  return {
    apiUrl: (env.TERMINAL_API_URL ?? 'http://localhost:8080').replace(/\/+$/, ''),
    host: env.TERMINAL_HOST ?? '0.0.0.0',
    sshPuerto: numero(env.TERMINAL_SSH_PUERTO, 2222),
    sshLlaveArchivo: env.TERMINAL_SSH_LLAVE_ARCHIVO ?? './llaves-terminal/ssh_host_ed25519_key',
    sshLlave: env.TERMINAL_SSH_LLAVE?.trim() ? env.TERMINAL_SSH_LLAVE : null,
    sshClave: env.TERMINAL_SSH_CLAVE?.length ? env.TERMINAL_SSH_CLAVE : null,
    telnet: siNo(env.TERMINAL_TELNET, false),
    telnetPuerto: numero(env.TERMINAL_TELNET_PUERTO, 2323),
    perfil: perfil as ConfigTerminal['perfil'],
    acentos: siNo(env.TERMINAL_ACENTOS, false),
    idioma,
    sonido: siNo(env.TERMINAL_SONIDO, true),
    inactividadMs: numero(env.TERMINAL_INACTIVIDAD_MIN, 10) * 60_000,
    retomaMs: numero(env.TERMINAL_RETOMA_MIN, 30) * 60_000,
    intentosMax: Math.max(1, numero(env.TERMINAL_INTENTOS_MAX, 10)),
    teclas: mapaDeTeclas(env.TERMINAL_TECLAS),
  };
}
