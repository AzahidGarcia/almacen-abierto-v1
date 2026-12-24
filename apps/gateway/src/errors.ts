// Mensajes en español para fallas de conexión con los equipos (no con el servidor:
// esas las explica el SDK). La idea es que quien lea el registro sepa qué revisar.
import { explainNetworkError } from '@almacen/device-sdk';

/** Explica una falla al abrir o usar un equipo por red o por puerto serie. */
export function explainDeviceError(err: unknown, where: string): string {
  const e = err as { code?: string; message?: string };
  const code = e?.code;
  const msg = e?.message ?? String(err);
  if (/not authori[sz]ed|bad user ?name or password/i.test(msg)) return `${where} rechazó el usuario o la contraseña.`;
  if (code === 'ECONNREFUSED') return `${where} rechazó la conexión: revisa que el equipo esté encendido y que el puerto sea el correcto.`;
  if (code === 'ETIMEDOUT' || code === 'TIMEOUT') return `${where} no contestó a tiempo: revisa que esté en la misma red (cable, wifi, IP).`;
  if (code === 'EHOSTUNREACH' || code === 'ENETUNREACH') return `No hay ruta hacia ${where}: revisa la IP y la red.`;
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return `No se encontró ${where}: revisa el nombre o la IP.`;
  if (code === 'ECONNRESET' || code === 'EPIPE') return `${where} cortó la conexión.`;
  if (code === 'EADDRINUSE') return `El puerto de ${where} ya lo usa otro programa en esta computadora.`;
  if (code === 'EACCES' || /permission denied/i.test(msg)) return `Sin permiso para abrir ${where}. En Linux agrega el usuario del gateway al grupo "dialout"; en Windows cierra otros programas que lo usen.`;
  if (code === 'ENOENT' || /no such file|file not found|cannot find/i.test(msg)) return `No existe ${where}: revisa que el cable USB esté conectado y el nombre del puerto (Linux: /dev/ttyUSB0 o /dev/ttyACM0; Windows: COM3...).`;
  if (/lock|busy|access denied/i.test(msg)) return `${where} está ocupado por otro programa: ciérralo e intenta de nuevo.`;
  if (code === 'MODULE_NOT_FOUND' || /serialport/.test(msg) && /find|resolve/i.test(msg)) return 'Falta el paquete "serialport" en esta instalación: corre "pnpm install" en la carpeta del sistema.';
  const net = explainNetworkError(err);
  return `${where}: ${net.message}`;
}
