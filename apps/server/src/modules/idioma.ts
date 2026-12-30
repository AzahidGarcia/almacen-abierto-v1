// Idioma de la app: el de cada persona y el de la plataforma.
//
// Quién decide el idioma, de más a menos específico:
//   1. la persona (Mi perfil o el selector de idioma): se guarda en su cuenta
//      (wms.app_user.locale) y la sigue a cualquier equipo, web o pistola;
//   2. la plataforma: el ajuste ui.language de la organización, que fija
//      administración en Ajustes → Idioma;
//   3. la instalación: VITE_IDIOMA (web), TERMINAL_IDIOMA (pistolas por SSH) o
//      IDIOMA_POR_DEFECTO (servidor);
//   4. español de México.
//
// Administración puede fijar el idioma de una persona (user.set_language) y,
// si quiere, bloquearlo para que ella no lo cambie. Lo que se guarda en la
// base (auditoría, eventos) sigue en español: aquí solo se decide en qué
// idioma se muestran las pantallas. Guía: docs/manuales/administracion/estandar.md (5.7 Idioma de la plataforma y de cada persona).
import { z } from 'zod';
import type { Db } from '../db/client.js';
import { defineSetting, resolveSetting } from '../core/config.js';
import { forbidden, missing } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import { IDIOMAS, m, t, type Idioma } from '../idiomas/index.js';

/** Un idioma que se puede guardar (el modo de prueba "pseudo" no). */
export const idiomaGuardable = z.enum(IDIOMAS);

/** Idioma por defecto de la plataforma. null = el de la instalación. */
export const IDIOMA_PLATAFORMA = defineSetting<Idioma | null>({
  key: 'ui.language',
  label: m('Idioma por defecto de la plataforma'),
  description: m('Idioma de las pantallas para quien no ha elegido uno en su perfil: es-MX, es-419, en, en-GB, zh-CN, ja, pt-BR, pt-PT o de. null = el de la instalación (VITE_IDIOMA en la web, TERMINAL_IDIOMA en las pistolas). Cada persona puede elegir el suyo, salvo que administración se lo haya fijado.'),
  default: null,
  schema: idiomaGuardable.nullable(),
  scopes: ['org'],
});

/** Lo que la web y la terminal necesitan para escoger el idioma al entrar. */
export interface IdiomaDeCuenta {
  /** El que eligió la persona o le fijó administración; null = sigue a la plataforma. */
  usuario: Idioma | null;
  /** El ajuste ui.language de la organización; null = el de la instalación. */
  plataforma: Idioma | null;
  /** true = administración lo fijó y la persona no lo puede cambiar. */
  bloqueado: boolean;
}

/** Idioma por defecto de la plataforma de una organización (null si no se fijó). */
export async function idiomaPlataforma(db: Db, orgId: string): Promise<Idioma | null> {
  return (await resolveSetting<Idioma | null>(db, orgId, IDIOMA_PLATAFORMA.key)).value ?? null;
}

/** Idioma de la cuenta de una persona y el de su plataforma. */
export async function idiomaDeCuenta(db: Db, orgId: string, userId: string): Promise<IdiomaDeCuenta> {
  const [u] = await db<{ locale: Idioma | null; locale_locked: boolean }[]>`SELECT locale, locale_locked FROM wms.app_user WHERE id = ${userId}`;
  return { usuario: u?.locale ?? null, plataforma: await idiomaPlataforma(db, orgId), bloqueado: u?.locale_locked ?? false };
}

export function registerIdioma(r: Registry) {
  r.command({
    name: 'me.set_language',
    description: m('Guarda tu idioma en tu cuenta: te sigue a cualquier equipo, web o pistola. null = usar el de la plataforma. No se puede si administración te lo fijó.'),
    input: z.object({ idioma: idiomaGuardable.nullable() }),
    async handler(ctx, i) {
      if (ctx.actor.kind !== 'user' || !ctx.actor.id) throw forbidden(t('Solo para personas.'));
      const [before] = await ctx.tx<{ locale: string | null; locale_locked: boolean }[]>`SELECT locale, locale_locked FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      if (before?.locale_locked) throw forbidden(t('Administración fijó tu idioma: pídele que lo cambie.'));
      await ctx.tx`UPDATE wms.app_user SET locale = ${i.idioma}, updated_by = ${ctx.actor.id} WHERE id = ${ctx.actor.id}`;
      await ctx.audit('me.set_language', 'app_user', ctx.actor.id, { idioma: before?.locale ?? null }, { idioma: i.idioma });
      return { idioma: i.idioma };
    },
  });

  r.command({
    name: 'user.set_language',
    description: m('Fija el idioma de una persona (null = que siga el de la plataforma). Con bloquear = true, ella ya no lo puede cambiar.'),
    input: z.object({
      username: z.string().trim().toLowerCase().min(1),
      idioma: idiomaGuardable.nullable(),
      /** true: la persona no lo puede cambiar desde su perfil ni desde la pistola. */
      bloquear: z.boolean().default(false),
    }),
    async handler(ctx, i) {
      const [before] = await ctx.tx<{ id: string; locale: string | null; locale_locked: boolean }[]>`
        SELECT id, locale, locale_locked FROM wms.app_user WHERE org_id = ${ctx.orgId} AND username = ${i.username}`;
      if (!before) throw missing(t('No encontré el usuario "{name}".', { name: i.username }));
      await ctx.tx`UPDATE wms.app_user SET locale = ${i.idioma}, locale_locked = ${i.bloquear}, updated_by = ${ctx.actor.id} WHERE id = ${before.id}`;
      await ctx.audit('user.set_language', 'app_user', before.id,
        { idioma: before.locale, bloqueado: before.locale_locked }, { idioma: i.idioma, bloqueado: i.bloquear });
      return { username: i.username, idioma: i.idioma, bloqueado: i.bloquear };
    },
  });
}
