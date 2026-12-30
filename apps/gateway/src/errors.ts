// Mensajes en español para fallas de conexión con los equipos (no con el servidor:
// esas las explica el SDK). La idea es que quien lea el registro sepa qué revisar.
// Pasan por t() (textos.ts) porque también llegan al WMS como motivo de una orden.
import { explainNetworkError } from '@almacen/device-sdk';
import { t } from './textos.js';

/** Explica una falla al abrir o usar un equipo por red o por puerto serie. */
export function explainDeviceError(err: unknown, where: string): string {
  const e = err as { code?: string; message?: string };
  const code = e?.code;
  const msg = e?.message ?? String(err);
  if (/not authori[sz]ed|bad user ?name or password/i.test(msg)) return t('{where} rechazó el usuario o la contraseña.', { where });
  if (code === 'ECONNREFUSED') return t('{where} rechazó la conexión: revisa que el equipo esté encendido y que el puerto sea el correcto.', { where });
  if (code === 'ETIMEDOUT' || code === 'TIMEOUT') return t('{where} no contestó a tiempo: revisa que esté en la misma red (cable, wifi, IP).', { where });
  if (code === 'EHOSTUNREACH' || code === 'ENETUNREACH') return t('No hay ruta hacia {where}: revisa la IP y la red.', { where });
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return t('No se encontró {where}: revisa el nombre o la IP.', { where });
  if (code === 'ECONNRESET' || code === 'EPIPE') return t('{where} cortó la conexión.', { where });
  if (code === 'EADDRINUSE') return t('El puerto de {where} ya lo usa otro programa en esta computadora.', { where });
  if (code === 'EACCES' || /permission denied/i.test(msg)) return t('Sin permiso para abrir {where}. En Linux agrega el usuario del gateway al grupo "dialout"; en Windows cierra otros programas que lo usen.', { where });
  if (code === 'ENOENT' || /no such file|file not found|cannot find/i.test(msg)) return t('No existe {where}: revisa que el cable USB esté conectado y el nombre del puerto (Linux: /dev/ttyUSB0 o /dev/ttyACM0; Windows: COM3...).', { where });
  if (/lock|busy|access denied/i.test(msg)) return t('{where} está ocupado por otro programa: ciérralo e intenta de nuevo.', { where });
  if (code === 'MODULE_NOT_FOUND' || /serialport/.test(msg) && /find|resolve/i.test(msg)) return t('Falta el paquete "serialport" en esta instalación: corre "pnpm install" en la carpeta del sistema.');
  const net = explainNetworkError(err);
  return `${where}: ${net.message}`;
}
