// Página de cambios (docs/CAMBIOS.md) generada desde los mensajes de commit.
//
// No exige ningún formato de commit: toma la primera línea de cada mensaje,
// agrupa por fecha (la del autor) y junta los mensajes repetidos del mismo
// día. Los commits automáticos "docs: regenerada" no se listan.
//
// Ojo con un detalle: el commit que sube CAMBIOS.md no puede listarse a sí
// mismo (su mensaje aún no existe cuando se genera). Por eso `docs:check`
// acepta dos versiones correctas del archivo: la de toda la historia hasta
// HEAD, o la de la historia hasta el commit anterior al último que cambió
// CAMBIOS.md. Así detecta ediciones a mano sin pedir lo imposible.
import { execFileSync } from 'node:child_process';
import { aviso } from './referencia.js';

export interface Commit { hash: string; date: string; subject: string }

/** Mensaje de los commits que hace el flujo .github/workflows/docs.yml. */
export const AUTO_COMMIT_MESSAGE = 'docs: regenerada';

function git(root: string, args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

/**
 * ¿Se puede leer la historia completa? Falla si no hay git, si no es un
 * repositorio o si es una copia superficial (checkout con fetch-depth 1).
 */
export function historyAvailable(root: string): { ok: boolean; reason?: string } {
  try {
    if (git(root, ['rev-parse', '--is-shallow-repository']).trim() === 'true') {
      return { ok: false, reason: 'la copia del repositorio es superficial (en GitHub Actions usa fetch-depth: 0)' };
    }
    git(root, ['rev-parse', 'HEAD']);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'no hay git o esta carpeta no es un repositorio' };
  }
}

/** Commits alcanzables desde `rev`, del más nuevo al más viejo. Sin `rev` (null) no hay ninguno. */
export function commitsUpTo(root: string, rev: string | null): Commit[] {
  if (!rev) return [];
  const raw = git(root, ['log', '--format=%H%x1f%ad%x1f%s', '--date=short', rev]);
  return raw.split('\n').filter(Boolean).map((line) => {
    const [hash, date, subject] = line.split('\x1f');
    return { hash: hash!.slice(0, 8), date: date!, subject: (subject ?? '').trim() };
  });
}

/** Padre del último commit que cambió el archivo, o null si nunca se ha subido (o no tiene padre). */
export function revBeforeLastChange(root: string, file: string): { found: boolean; rev: string | null } {
  const last = git(root, ['log', '-1', '--format=%H', '--', file]).trim();
  if (!last) return { found: false, rev: null };
  try {
    return { found: true, rev: git(root, ['rev-parse', '--verify', '--quiet', `${last}^`]).trim() || null };
  } catch {
    return { found: true, rev: null }; // fue el primer commit del repositorio
  }
}

export function buildCambios(commits: Commit[]): string {
  const visible = commits.filter((c) => c.subject !== AUTO_COMMIT_MESSAGE);
  const lines: string[] = [
    '# Cambios',
    '',
    aviso('mensajes de commit, `git log`'),
    'Lo que ha cambiado, día por día, tomado de la primera línea de cada mensaje de commit (del más nuevo al',
    'más viejo). Si un mismo mensaje se repite el mismo día se muestra una vez con cuántas veces fue.',
    'Para saber qué cambió en detalle, abre el commit con su código en GitHub o con `git show <código>`.',
    '',
    `Commits: ${visible.length}.`,
    '',
  ];
  // Dentro de cada día, los mensajes en el orden de git log (del más nuevo al más viejo).
  const byDate = new Map<string, Map<string, string[]>>();
  for (const c of visible) {
    const day = byDate.get(c.date) ?? new Map<string, string[]>();
    day.set(c.subject, [...(day.get(c.subject) ?? []), c.hash]);
    byDate.set(c.date, day);
  }
  for (const [date, subjects] of [...byDate.entries()].sort((a, b) => b[0].localeCompare(a[0]))) {
    lines.push(`## ${date}`, '');
    for (const [subject, hashes] of subjects) {
      const times = hashes.length > 1 ? ` (×${hashes.length})` : '';
      lines.push(`- ${subject.replace(/</g, '&lt;')}${times} · \`${hashes[0]}\``);
    }
    lines.push('');
  }
  return lines.join('\n');
}
