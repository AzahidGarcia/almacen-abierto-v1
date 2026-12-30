// Labor: estándares de tiempo, rendimiento por persona y turno, y tiempo indirecto.
//
// Cómo se calcula (para que un supervisor lo pueda explicar en piso):
//   tiempo estándar de una tarea = fijo + (unidades × por unidad) + (ubicaciones × por ubicación)
//   tiempo real de una tarea     = fin − inicio (el inicio es cuando la persona la tomó)
//   rendimiento (%)              = tiempo estándar ganado ÷ tiempo real × 100
//
// Si una tarea no tiene inicio registrado (se confirmó sin tomarla), su tiempo
// real se estima como el tiempo desde la actividad anterior de la misma
// persona en el mismo turno, con tope (ajuste labor.max_gap_minutes). Si no
// hay actividad anterior, la tarea cuenta en "sin tiempo" y no entra al
// porcentaje, para no inflarlo.
//
// Ubicaciones visitadas por tarea: origen y destino (si son distintos).
// Movimientos del patio (yard_move) cuentan como tipo "yard_move": 1 unidad, 2 lugares.
//
// El tiempo indirecto (junta, limpieza, espera...) se registra con motivo y
// se muestra aparte: no gana tiempo estándar, pero explica el tiempo del turno.
// "Sin registrar" = del primer al último registro del turno, lo que no es ni
// tarea ni indirecto (ocio, traslados largos o tareas fuera del sistema).
import { z } from 'zod';
import { defineSetting, resolveSetting } from '../core/config.js';
import { conflict, invalid, missing } from '../core/errors.js';
import type { Registry } from '../core/registry.js';
import type { CommandContext, QueryContext } from '../core/types.js';
import { warehouseByCode } from './lookup.js';
import { m, t } from '../idiomas/index.js';

const code = z.string().trim().min(1).max(64);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, m('Usa el formato AAAA-MM-DD'));
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, m('Usa la hora como HH:MM'));

export interface Shift { code: string; start: string; end: string }

export const LABOR_SHIFTS = defineSetting<Shift[]>({
  key: 'labor.shifts',
  label: m('Turnos'),
  description: m('Turnos del almacén con hora de inicio y fin (hora local). Un turno puede cruzar la medianoche (22:00 a 06:00).'),
  default: [{ code: 'T1', start: '06:00', end: '14:00' }, { code: 'T2', start: '14:00', end: '22:00' }, { code: 'T3', start: '22:00', end: '06:00' }],
  schema: z.array(z.object({ code: z.string().trim().min(1).max(20), start: hhmm, end: hhmm })).min(1).max(10),
  scopes: ['org', 'warehouse'],
});

export const INDIRECT_REASONS = defineSetting<string[]>({
  key: 'labor.indirect_reasons',
  label: m('Motivos de tiempo indirecto'),
  description: m('Motivos válidos para registrar tiempo que no es de tareas.'),
  default: ['junta', 'limpieza', 'espera', 'capacitacion', 'mantenimiento', 'descanso', 'otro'],
  schema: z.array(z.string().trim().min(1).max(40)).min(1).max(40),
  scopes: ['org', 'warehouse'],
});

export const MAX_GAP_MINUTES = defineSetting({
  key: 'labor.max_gap_minutes',
  label: m('Tope para estimar tiempo de tareas sin inicio (minutos)'),
  description: m('Si una tarea se confirmó sin tomarla antes, su tiempo se estima desde la actividad anterior, hasta este tope.'),
  default: 30,
  schema: z.number().min(1).max(240),
  scopes: ['org', 'warehouse'],
});

// ---------------------------------------------------------------------
// Turnos y horas locales
// ---------------------------------------------------------------------

/** Fecha y minuto del día en la zona horaria del almacén. */
export function localParts(d: Date, timeZone: string): { date: string; minute: number } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function previousDay(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/**
 * A qué turno pertenece un momento. Un turno que cruza la medianoche se
 * cuenta en el día en que empezó (el T3 del lunes termina el martes).
 */
export function shiftOf(d: Date, timeZone: string, shifts: Shift[]): { shiftDate: string; shift: string } {
  const { date, minute } = localParts(d, timeZone);
  for (const s of shifts) {
    const a = toMin(s.start);
    const b = toMin(s.end);
    if (a < b && minute >= a && minute < b) return { shiftDate: date, shift: s.code };
    if (a >= b) {
      if (minute >= a) return { shiftDate: date, shift: s.code };
      if (minute < b) return { shiftDate: previousDay(date), shift: s.code };
    }
  }
  return { shiftDate: date, shift: t('sin turno') };
}

/** Tiempo estándar en segundos. */
export function standardSeconds(s: { fixed: number; perUnit: number; perLocation: number }, units: number, locations: number): number {
  return s.fixed + s.perUnit * units + s.perLocation * locations;
}

// ---------------------------------------------------------------------
// Comandos y consultas
// ---------------------------------------------------------------------

export function registerLabor(r: Registry) {
  const whScope = async (i: { warehouseCode: string }, ctx: CommandContext) => ({ warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id });
  const taskKind = z.string().trim().regex(/^[a-z_]{2,40}$/, m('Tipo de tarea en minúsculas, por ejemplo pick, putaway, yard_move'));

  r.command({
    name: 'labor.standard_set',
    description: m('Fija el estándar de un tipo de tarea en un almacén: segundos fijos por tarea, por unidad y por ubicación visitada. El anterior se conserva para la historia.'),
    input: z.object({
      warehouseCode: code, taskKind,
      fixedSeconds: z.number().min(0).max(36_000), perUnitSeconds: z.number().min(0).max(3_600).default(0),
      perLocationSeconds: z.number().min(0).max(3_600).default(0), note: z.string().max(300).optional(),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const [prev] = await ctx.tx<{ id: string; fixed_seconds: number; per_unit_seconds: number; per_location_seconds: number }[]>`
        UPDATE wms.labor_standard SET archived_at = now()
        WHERE warehouse_id = ${w.id} AND task_kind = ${i.taskKind} AND archived_at IS NULL
        RETURNING id, fixed_seconds, per_unit_seconds, per_location_seconds`;
      const [s] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.labor_standard (org_id, warehouse_id, task_kind, fixed_seconds, per_unit_seconds, per_location_seconds, note, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${i.taskKind}, ${i.fixedSeconds}, ${i.perUnitSeconds}, ${i.perLocationSeconds}, ${i.note ?? null}, ${ctx.actor.id})
        RETURNING id`;
      await ctx.audit('labor.standard_set', 'labor_standard', s!.id, prev ?? null, i);
      return { id: s!.id, replaced: prev?.id ?? null };
    },
  });

  r.command({
    name: 'labor.standard_archive',
    description: m('Quita el estándar vigente de un tipo de tarea (sus tareas quedan como "sin estándar").'),
    input: z.object({ warehouseCode: code, taskKind, reason: z.string().trim().min(3).max(300) }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      const rows = await ctx.tx`UPDATE wms.labor_standard SET archived_at = now() WHERE warehouse_id = ${w.id} AND task_kind = ${i.taskKind} AND archived_at IS NULL RETURNING id`;
      if (!rows.length) throw missing(t('No encontré un estándar vigente para "{taskKind}".', { taskKind: i.taskKind }));
      await ctx.audit('labor.standard_archive', 'labor_standard', rows[0]!.id as string, null, i);
      return { archived: rows.length };
    },
  });

  async function assertReason(ctx: CommandContext, warehouseId: string, reason: string) {
    const reasons = (await resolveSetting<string[]>(ctx.tx, ctx.orgId, INDIRECT_REASONS.key, { warehouseId })).value;
    if (!reasons.includes(reason)) throw invalid(t('El motivo "{reason}" no existe. Usa uno de: {reasons}.', { reason, reasons: reasons.join(', ') }));
  }

  r.command({
    name: 'labor.indirect_start',
    description: m('Empiezas tiempo indirecto (junta, limpieza, espera...) con su motivo. Queda abierto hasta que lo terminas.'),
    input: z.object({ warehouseCode: code, reason: z.string().trim().min(1).max(40), note: z.string().max(300).optional() }),
    scope: whScope,
    async handler(ctx, i) {
      if (!ctx.actor.id || ctx.actor.kind !== 'user') throw invalid(t('El tiempo indirecto lo registra una persona.'));
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      await assertReason(ctx, w.id, i.reason);
      const [open] = await ctx.tx<{ reason: string; started_at: Date }[]>`
        SELECT reason, started_at FROM wms.labor_indirect WHERE user_id = ${ctx.actor.id} AND ended_at IS NULL AND voided_at IS NULL`;
      if (open) throw conflict(t('Ya tienes tiempo indirecto abierto ({reason} desde {started_at}): termínalo primero.', { reason: open.reason, started_at: open.started_at.toISOString() }));
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.labor_indirect (org_id, warehouse_id, user_id, reason, started_at, note, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${ctx.actor.id}, ${i.reason}, now(), ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
      return { id: row!.id };
    },
  });

  r.command({
    name: 'labor.indirect_stop',
    description: m('Terminas tu tiempo indirecto abierto.'),
    input: z.object({}),
    async handler(ctx) {
      const [row] = await ctx.tx<{ id: string; reason: string; minutes: number }[]>`
        UPDATE wms.labor_indirect SET ended_at = greatest(now(), started_at + interval '1 second')
        WHERE user_id = ${ctx.actor.id} AND ended_at IS NULL AND voided_at IS NULL
        RETURNING id, reason, round(extract(epoch FROM ended_at - started_at) / 60)::int AS minutes`;
      if (!row) throw conflict(t('No tienes tiempo indirecto abierto.'));
      return { id: row.id, reason: row.reason, minutes: row.minutes };
    },
  });

  r.command({
    name: 'labor.indirect_log',
    description: m('El supervisor registra tiempo indirecto de una persona con inicio y fin (por ejemplo, una junta de turno que nadie marcó). No puede encimarse con otro registro de la misma persona.'),
    input: z.object({
      warehouseCode: code, username: z.string().trim().min(1), reason: z.string().trim().min(1).max(40),
      startedAt: z.string().datetime({ offset: true }), endedAt: z.string().datetime({ offset: true }), note: z.string().max(300).optional(),
    }),
    scope: whScope,
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
      await assertReason(ctx, w.id, i.reason);
      const start = new Date(i.startedAt);
      const end = new Date(i.endedAt);
      if (end <= start) throw invalid(t('El fin debe ser después del inicio.'));
      if (end.getTime() > Date.now() + 60_000) throw invalid(t('No se registra tiempo en el futuro.'));
      const [u] = await ctx.tx<{ id: string }[]>`SELECT id FROM wms.app_user WHERE org_id = ${ctx.orgId} AND username = ${i.username.toLowerCase()} AND archived_at IS NULL`;
      if (!u) throw missing(t('No encontré el usuario "{username}".', { username: i.username }));
      const [overlap] = await ctx.tx<{ reason: string }[]>`
        SELECT reason FROM wms.labor_indirect WHERE user_id = ${u.id} AND voided_at IS NULL
          AND started_at < ${end} AND coalesce(ended_at, now()) > ${start}`;
      if (overlap) throw conflict(t('Se encima con otro tiempo indirecto de {username} ({reason}).', { username: i.username, reason: overlap.reason }));
      const [row] = await ctx.tx<{ id: string }[]>`
        INSERT INTO wms.labor_indirect (org_id, warehouse_id, user_id, reason, started_at, ended_at, note, created_by)
        VALUES (${ctx.orgId}, ${w.id}, ${u.id}, ${i.reason}, ${start}, ${end}, ${i.note ?? null}, ${ctx.actor.id}) RETURNING id`;
      await ctx.audit('labor.indirect_log', 'labor_indirect', row!.id, null, i);
      return { id: row!.id, minutes: Math.round((end.getTime() - start.getTime()) / 60_000) };
    },
  });

  r.command({
    name: 'labor.indirect_void',
    description: m('Anula un registro de tiempo indirecto capturado por error (no se borra: queda anulado con motivo).'),
    input: z.object({ id: z.string().uuid(), reason: z.string().trim().min(3).max(300) }),
    async scope(i, ctx) {
      const [row] = await ctx.tx<{ warehouse_id: string }[]>`SELECT warehouse_id FROM wms.labor_indirect WHERE id = ${i.id} AND org_id = ${ctx.orgId}`;
      if (!row) throw missing(t('No encontré el registro de tiempo indirecto.'));
      return { warehouseId: row.warehouse_id };
    },
    async handler(ctx, i) {
      const [row] = await ctx.tx<{ voided_at: Date | null }[]>`SELECT voided_at FROM wms.labor_indirect WHERE id = ${i.id} FOR UPDATE`;
      if (row!.voided_at) throw conflict(t('Ese registro ya está anulado.'));
      await ctx.tx`UPDATE wms.labor_indirect SET voided_at = now(), void_reason = ${i.reason}, ended_at = coalesce(ended_at, greatest(now(), started_at + interval '1 second')) WHERE id = ${i.id}`;
      await ctx.audit('labor.indirect_void', 'labor_indirect', i.id, null, i);
      return { id: i.id, voided: true };
    },
  });

  r.query({
    name: 'view.labor_standards',
    description: m('Estándares de labor vigentes (o también los anteriores) de un almacén.'),
    input: z.object({ warehouseCode: code, includeHistory: z.boolean().default(false) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT s.id, s.task_kind, s.fixed_seconds::float, s.per_unit_seconds::float, s.per_location_seconds::float, s.valid_from, s.archived_at, s.note,
               u.display_name AS created_by
        FROM wms.labor_standard s LEFT JOIN wms.app_user u ON u.id = s.created_by
        WHERE s.warehouse_id = ${w.id} AND (${i.includeHistory} OR s.archived_at IS NULL)
        ORDER BY s.task_kind, s.valid_from DESC`;
    },
  });

  r.query({
    name: 'view.labor_indirect',
    description: m('Registros de tiempo indirecto de un periodo, con motivo y minutos.'),
    input: z.object({ warehouseCode: code, from: day, to: day, includeVoided: z.boolean().default(false) }),
    async handler(ctx, i) {
      const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
      return ctx.db`
        SELECT li.id, u.username, u.display_name AS person, li.reason, li.started_at, li.ended_at, li.note, li.voided_at, li.void_reason,
               round(extract(epoch FROM coalesce(li.ended_at, now()) - li.started_at) / 60)::int AS minutes
        FROM wms.labor_indirect li JOIN wms.app_user u ON u.id = li.user_id
        WHERE li.warehouse_id = ${w.id} AND (${i.includeVoided} OR li.voided_at IS NULL)
          AND (li.started_at AT TIME ZONE ${w.timezone})::date BETWEEN ${i.from}::date AND ${i.to}::date
        ORDER BY li.started_at DESC`;
    },
  });

  const perfInput = z.object({ warehouseCode: code, from: day, to: day, username: z.string().optional() });

  r.query({
    name: 'view.labor_performance',
    description: m('Rendimiento por persona y turno: tiempo estándar ganado contra tiempo real trabajado (%), tiempo indirecto por motivo y tiempo sin registrar.'),
    permission: 'report.labor',
    input: perfInput,
    handler: (ctx, i) => performance(ctx, i),
  });

  r.query({
    name: 'view.my_labor',
    description: m('Tu propio rendimiento por turno (cada quien ve solo lo suyo).'),
    permission: 'me.labor',
    input: perfInput.omit({ username: true }),
    async handler(ctx, i) {
      const [u] = await ctx.db<{ username: string }[]>`SELECT username FROM wms.app_user WHERE id = ${ctx.actor.id}`;
      if (!u) throw invalid(t('Esta consulta es para personas, no para llaves de API.'));
      return performance(ctx, { ...i, username: u.username });
    },
  });
}

/** Cálculo de rendimiento (ver la explicación al inicio del archivo). */
async function performance(ctx: QueryContext, i: { warehouseCode: string; from: string; to: string; username?: string }) {
  if (i.to < i.from) throw invalid(t('La fecha final debe ser igual o posterior a la inicial.'));
  const w = await warehouseByCode(ctx.db, ctx.orgId, i.warehouseCode);
  const shifts = (await resolveSetting<Shift[]>(ctx.db, ctx.orgId, LABOR_SHIFTS.key, { warehouseId: w.id })).value;
  const maxGap = (await resolveSetting<number>(ctx.db, ctx.orgId, MAX_GAP_MINUTES.key, { warehouseId: w.id })).value * 60;
  // Se lee un día de más a cada lado: los turnos nocturnos y las zonas horarias se acomodan después.
  const lower = ctx.db`(${i.from}::date - 1)::timestamptz`;
  const upper = ctx.db`(${i.to}::date + 2)::timestamptz`;
  const user = i.username?.toLowerCase() ?? null;
  const work = await ctx.db<{ kind: string; user_id: string; username: string; person: string; started_at: Date | null; finished_at: Date;
    units: number; locations: number; fixed: number | null; per_unit: number | null; per_location: number | null }[]>`
    WITH done AS (
      SELECT t.kind, t.assigned_to AS user_id, t.started_at, t.finished_at, t.done_qty AS units,
             (t.from_location_id IS NOT NULL)::int + (t.to_location_id IS NOT NULL AND t.to_location_id IS DISTINCT FROM t.from_location_id)::int AS locations,
             t.warehouse_id
      FROM wms.task t
      WHERE t.warehouse_id = ${w.id} AND t.status = 'done' AND t.assigned_to IS NOT NULL AND t.finished_at >= ${lower} AND t.finished_at < ${upper}
      UNION ALL
      SELECT 'yard_move', m.assigned_to, m.started_at, m.finished_at, 1, 2, m.warehouse_id
      FROM wms.yard_move m
      WHERE m.warehouse_id = ${w.id} AND m.status = 'done' AND m.assigned_to IS NOT NULL AND m.finished_at >= ${lower} AND m.finished_at < ${upper}
    )
    SELECT d.kind, d.user_id, u.username, u.display_name AS person, d.started_at, d.finished_at, d.units::float AS units, d.locations,
           s.fixed_seconds::float AS fixed, s.per_unit_seconds::float AS per_unit, s.per_location_seconds::float AS per_location
    FROM done d JOIN wms.app_user u ON u.id = d.user_id
    -- El estándar que estaba vigente cuando se terminó la tarea.
    LEFT JOIN LATERAL (
      SELECT fixed_seconds, per_unit_seconds, per_location_seconds FROM wms.labor_standard s
      WHERE s.warehouse_id = d.warehouse_id AND s.task_kind = d.kind AND s.valid_from <= d.finished_at
        AND (s.archived_at IS NULL OR s.archived_at > d.finished_at)
      ORDER BY s.valid_from DESC LIMIT 1) s ON true
    WHERE (${user}::text IS NULL OR u.username = ${user})
    ORDER BY d.user_id, d.finished_at`;
  const indirect = await ctx.db<{ user_id: string; username: string; person: string; reason: string; started_at: Date; ended_at: Date }[]>`
    SELECT li.user_id, u.username, u.display_name AS person, li.reason, li.started_at, coalesce(li.ended_at, now()) AS ended_at
    FROM wms.labor_indirect li JOIN wms.app_user u ON u.id = li.user_id
    WHERE li.warehouse_id = ${w.id} AND li.voided_at IS NULL AND li.started_at >= ${lower} AND li.started_at < ${upper}
      AND (${user}::text IS NULL OR u.username = ${user})
    ORDER BY li.user_id, li.started_at`;

  type Row = {
    username: string; person: string; shiftDate: string; shift: string;
    tasks: number; units: number; locations: number; earnedSeconds: number; directSeconds: number; measuredEarnedSeconds: number; measuredDirectSeconds: number;
    indirectSeconds: number; indirectByReason: Record<string, number>; tasksWithoutStandard: number; tasksWithoutTime: number; estimatedTasks: number;
    first: number; last: number; byKind: Record<string, { tasks: number; units: number; earnedSeconds: number; directSeconds: number; measuredEarned: number; measuredDirect: number }>;
    lastEnd: number | null;
  };
  const rows = new Map<string, Row>();
  const rowFor = (userId: string, username: string, person: string, at: Date) => {
    const s = shiftOf(at, w.timezone, shifts);
    const key = `${userId}|${s.shiftDate}|${s.shift}`;
    let r = rows.get(key);
    if (!r) {
      r = { username, person, shiftDate: s.shiftDate, shift: s.shift, tasks: 0, units: 0, locations: 0, earnedSeconds: 0, directSeconds: 0,
        measuredEarnedSeconds: 0, measuredDirectSeconds: 0, indirectSeconds: 0, indirectByReason: {}, tasksWithoutStandard: 0, tasksWithoutTime: 0, estimatedTasks: 0,
        first: Infinity, last: -Infinity, byKind: {}, lastEnd: null };
      rows.set(key, r);
    }
    return r;
  };

  // Juntamos tareas e indirectos de cada persona en orden de tiempo, para
  // poder estimar las tareas sin inicio desde la actividad anterior.
  type Activity = { at: Date; kind: 'task'; t: (typeof work)[number] } | { at: Date; kind: 'indirect'; x: (typeof indirect)[number] };
  const activities: Activity[] = [
    ...work.map((t) => ({ at: t.finished_at, kind: 'task' as const, t })),
    ...indirect.map((x) => ({ at: x.ended_at, kind: 'indirect' as const, x })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());

  for (const a of activities) {
    if (a.kind === 'indirect') {
      const x = a.x;
      const r = rowFor(x.user_id, x.username, x.person, x.started_at);
      const secs = Math.max(0, (x.ended_at.getTime() - x.started_at.getTime()) / 1000);
      r.indirectSeconds += secs;
      r.indirectByReason[x.reason] = (r.indirectByReason[x.reason] ?? 0) + secs;
      r.first = Math.min(r.first, x.started_at.getTime());
      r.last = Math.max(r.last, x.ended_at.getTime());
      r.lastEnd = Math.max(r.lastEnd ?? 0, x.ended_at.getTime());
      continue;
    }
    const t = a.t;
    const r = rowFor(t.user_id, t.username, t.person, t.finished_at);
    const end = t.finished_at.getTime();
    let direct: number | null = null;
    let start = end;
    if (t.started_at && t.started_at.getTime() < end) {
      start = t.started_at.getTime();
      direct = (end - start) / 1000;
    } else if (r.lastEnd !== null && r.lastEnd < end) {
      // Sin inicio: desde la actividad anterior, con tope.
      direct = Math.min((end - r.lastEnd) / 1000, maxGap);
      start = end - direct * 1000;
      r.estimatedTasks += 1;
    }
    const hasStd = t.fixed !== null;
    const earned = hasStd ? standardSeconds({ fixed: t.fixed!, perUnit: t.per_unit ?? 0, perLocation: t.per_location ?? 0 }, t.units, t.locations) : 0;
    r.tasks += 1;
    r.units += t.units;
    r.locations += t.locations;
    r.earnedSeconds += earned;
    if (!hasStd) r.tasksWithoutStandard += 1;
    if (direct === null) r.tasksWithoutTime += 1;
    else {
      r.directSeconds += direct;
      // El porcentaje solo compara tareas que tienen estándar y tiempo real.
      if (hasStd) {
        r.measuredEarnedSeconds += earned;
        r.measuredDirectSeconds += direct;
      }
    }
    const k = (r.byKind[t.kind] ??= { tasks: 0, units: 0, earnedSeconds: 0, directSeconds: 0, measuredEarned: 0, measuredDirect: 0 });
    if (hasStd && direct !== null) {
      k.measuredEarned += earned;
      k.measuredDirect += direct;
    }
    k.tasks += 1;
    k.units += t.units;
    k.earnedSeconds += earned;
    k.directSeconds += direct ?? 0;
    r.first = Math.min(r.first, start);
    r.last = Math.max(r.last, end);
    r.lastEnd = end;
  }

  const min = (s: number) => Math.round((s / 60) * 10) / 10;
  // Ganado entre real, solo de tareas con estándar y tiempo real (para no inflarlo).
  const pct = (earned: number, real: number) => (real > 0 ? Math.round((earned / real) * 1000) / 10 : null);
  return [...rows.values()]
    .filter((r) => r.shiftDate >= i.from && r.shiftDate <= i.to)
    .map((r) => {
      const span = r.last > r.first ? (r.last - r.first) / 1000 : 0;
      return {
        username: r.username, person: r.person, shiftDate: r.shiftDate, shift: r.shift,
        tasks: r.tasks, units: r.units, locations: r.locations,
        earnedMinutes: min(r.earnedSeconds), directMinutes: min(r.directSeconds), indirectMinutes: min(r.indirectSeconds),
        indirectByReason: Object.fromEntries(Object.entries(r.indirectByReason).map(([k, v]) => [k, min(v)])),
        unaccountedMinutes: min(Math.max(0, span - r.directSeconds - r.indirectSeconds)),
        performancePct: pct(r.measuredEarnedSeconds, r.measuredDirectSeconds),
        tasksWithoutStandard: r.tasksWithoutStandard, tasksWithoutTime: r.tasksWithoutTime, estimatedTasks: r.estimatedTasks,
        byKind: Object.entries(r.byKind).map(([kind, k]) => ({
          kind, tasks: k.tasks, units: k.units, earnedMinutes: min(k.earnedSeconds), directMinutes: min(k.directSeconds),
          performancePct: pct(k.measuredEarned, k.measuredDirect),
        })),
      };
    })
    .sort((a, b) => a.shiftDate.localeCompare(b.shiftDate) || a.shift.localeCompare(b.shift) || a.person.localeCompare(b.person));
}
