// Accesibilidad: preferencias de cada persona y ajustes de tiempo de sesión.
//
// Aquí no hay reglas de almacén. Solo se guarda cómo quiere trabajar cada
// persona (alto contraste, letra más grande, sonido, vibración, voz) y cuánto
// dura una sesión antes de pedir que se extienda. La pantalla (apps/web)
// aplica estas preferencias; los comandos de inventario no cambian.
//
// Guía completa para el usuario: docs/manuales/accesibilidad.md.
import { z } from 'zod';
import { defineSetting, resolveSetting } from '../core/config.js';
import { forbidden } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import { m, t } from '../idiomas/index.js';

/** Horas que dura una sesión desde que se entra o se extiende. */
export const SESSION_HOURS_SETTING = defineSetting({
  key: 'security.session_hours',
  label: m('Duración de la sesión (horas)'),
  description:
    m('Cuántas horas dura una sesión desde que la persona entra o la extiende. Antes de que expire, la pantalla avisa y ofrece seguir conectado con un solo botón (WCAG 2.2.1). Si no se configura, se usa la variable SESSION_HOURS del servidor (12 por defecto).'),
  default: Number(process.env.SESSION_HOURS ?? 12),
  schema: z.number().int().min(1).max(24),
  scopes: ['org'],
});

/** Minutos antes de expirar en que la pantalla avisa. Cada persona puede pedir otro valor en su perfil. */
export const SESSION_WARNING_SETTING = defineSetting({
  key: 'security.session_warning_minutes',
  label: m('Aviso antes de que expire la sesión (minutos)'),
  description:
    m('Cuántos minutos antes de que termine la sesión aparece el aviso para extenderla. Cada persona puede pedir más tiempo de aviso en Mi perfil → Accesibilidad (por ejemplo si usa lector de pantalla o switch).'),
  default: 5,
  schema: z.number().int().min(1).max(120),
  scopes: ['org'],
});

/** Límite absoluto de una sesión, aunque se extienda muchas veces. */
export const SESSION_MAX_DAYS = 7;

/**
 * Preferencias que se pueden guardar. Todas son opcionales: lo que no se
 * guarda toma el valor por defecto de la pantalla. `.strict()` rechaza
 * llaves desconocidas para que nadie guarde datos ajenos en esta columna.
 */
export const a11yPrefsSchema = z.object({
  /** normal, alto contraste claro u oscuro. */
  contrast: z.enum(['normal', 'alto', 'alto-oscuro']).optional(),
  /** Tamaño de letra propio, encima del que fija el tema (1 = igual, 2 = el doble). */
  textScale: z.number().min(1).max(2).optional(),
  /** Quitar animaciones y transiciones. */
  reduceMotion: z.boolean().optional(),
  /** Pitido al leer bien o mal en la pistola. */
  sound: z.boolean().optional(),
  /** Volumen del pitido, de 0.1 a 1. */
  soundVolume: z.number().min(0.1).max(1).optional(),
  /** Vibración al leer bien o mal. */
  vibration: z.boolean().optional(),
  /** Leer en voz alta la instrucción de cada paso de la pistola. */
  voice: z.boolean().optional(),
  /** Confirmar diciendo el dígito de control o "listo" (solo si el navegador puede escuchar). */
  voiceConfirm: z.boolean().optional(),
  /** Velocidad de la voz (1 = normal). */
  voiceRate: z.number().min(0.5).max(2).optional(),
  /** Minutos de aviso antes de que expire la sesión; si falta se usa el de la organización. */
  sessionWarningMinutes: z.number().int().min(1).max(120).optional(),
}).strict();

export type A11yPrefs = z.infer<typeof a11yPrefsSchema>;

export function registerAccessibility(r: Registry) {
  r.command({
    name: 'me.set_accessibility',
    description: m('Guarda tus preferencias de accesibilidad (contraste, letra, sonido, vibración, voz y aviso de sesión). Solo cambia cómo se ve y se oye tu pantalla.'),
    input: z.object({
      prefs: a11yPrefsSchema,
      /** true: reemplaza todas; false (por defecto): solo cambia las llaves enviadas. */
      replace: z.boolean().default(false),
    }),
    async handler(ctx, i) {
      if (ctx.actor.kind !== 'user' || !ctx.actor.id) throw forbidden(t('Solo para personas.'));
      const [before] = await ctx.tx<{ a11y_prefs: A11yPrefs }[]>`SELECT a11y_prefs FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      const prefs: A11yPrefs = i.replace ? i.prefs : { ...(before?.a11y_prefs ?? {}), ...i.prefs };
      await ctx.tx`UPDATE wms.app_user SET a11y_prefs = ${ctx.tx.json(prefs)} WHERE id = ${ctx.actor.id}`;
      await ctx.audit('me.set_accessibility', 'app_user', ctx.actor.id, before?.a11y_prefs ?? null, prefs);
      return { prefs };
    },
  });

  r.query({
    name: 'view.my_accessibility',
    description: m('Tus preferencias de accesibilidad y los tiempos de sesión de tu organización.'),
    permission: 'me.view',
    input: z.object({}),
    async handler(ctx) {
      const [u] = await ctx.db<{ a11y_prefs: A11yPrefs }[]>`SELECT a11y_prefs FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      const warning = await resolveSetting<number>(ctx.db, ctx.orgId, SESSION_WARNING_SETTING.key);
      const hours = await resolveSetting<number>(ctx.db, ctx.orgId, SESSION_HOURS_SETTING.key);
      return { prefs: u?.a11y_prefs ?? {}, orgSessionWarningMinutes: warning.value, sessionHours: hours.value };
    },
  });
}
