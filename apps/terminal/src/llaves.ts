// Llave de host SSH: es la "identidad" del servidor de terminal. Las pistolas
// la recuerdan la primera vez y avisan si cambia (protección contra un equipo
// que se haga pasar por el servidor).
//
// Se toma, en este orden:
//   1. TERMINAL_SSH_LLAVE (la llave privada en texto, por ejemplo de un gestor de secretos);
//   2. el archivo TERMINAL_SSH_LLAVE_ARCHIVO;
//   3. si el archivo no existe, se crea una llave ed25519 nueva ahí (permisos 600).
// El archivo debe vivir FUERA del repositorio (llaves-terminal/ está en .gitignore).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
// ssh2 es CommonJS: en Node con ESM se importa completo (los nombres sueltos no se ven).
import ssh2 from 'ssh2';

const { utils } = ssh2;

/** Huella SHA256 de la llave pública, como la muestra ssh-keygen -l (para comparar en la pistola). */
export function huella(llavePrivada: string): string {
  const k = utils.parseKey(llavePrivada);
  if (k instanceof Error) throw new Error(`La llave de host no se pudo leer: ${k.message}`);
  const blob = k.getPublicSSH();
  return `SHA256:${createHash('sha256').update(blob).digest('base64').replace(/=+$/, '')}`;
}

/** Lee (o crea la primera vez) la llave privada de host. */
export function llaveDeHost(opts: { llave: string | null; archivo: string }): { llave: string; origen: string; creada: boolean } {
  if (opts.llave) return { llave: opts.llave, origen: 'variable TERMINAL_SSH_LLAVE', creada: false };
  const archivo = path.resolve(opts.archivo);
  if (existsSync(archivo)) return { llave: readFileSync(archivo, 'utf8'), origen: archivo, creada: false };
  mkdirSync(path.dirname(archivo), { recursive: true, mode: 0o700 });
  const par = utils.generateKeyPairSync('ed25519', { comment: 'almacen-terminal' });
  writeFileSync(archivo, par.private, { mode: 0o600 });
  writeFileSync(`${archivo}.pub`, `${par.public}\n`, { mode: 0o644 });
  return { llave: par.private, origen: archivo, creada: true };
}
