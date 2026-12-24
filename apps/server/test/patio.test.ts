// Patio y andenes: configuración, caseta (entrada y salida), movimientos del
// patiero, tiempos y alertas. Cada excepción de piso tiene su prueba.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { basicWarehouse, createTestEnv, makeUser, query, run, type TestEnv } from './helpers.js';
import type { Actor } from '../src/core/types.js';

let env: TestEnv;
let guard: Actor; // caseta y patiero (rol yard)
let spotter2: Actor;
const W = 'YD';

// Zona horaria del almacén elegida para que "ahora" sea cerca del mediodía local:
// así las pruebas de "tarde", "temprano" y "otro día" no dependen de la hora en que corren.
const utcHour = new Date().getUTCHours();
const offset = 12 - utcHour; // horas a sumar a UTC para llegar a mediodía
const TZ = offset === 0 ? 'Etc/GMT' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();

const checkIn = (input: Record<string, unknown>, actor?: Actor) => run(env, actor ?? guard, 'yard.check_in', { warehouseCode: W, carrierCode: 'TR1', ...input });
const setYard = (key: string, value: unknown) => run(env, env.admin, 'setting.set', { key, scopeKind: 'warehouse', scopeCode: W, value });
const schedule = (dock: string, minutesFromNow: number, extra: Record<string, unknown> = {}) =>
  run(env, env.admin, 'dock.schedule', { warehouseCode: W, dockLocationCode: dock, kind: 'inbound', startsAt: inMinutes(minutesFromNow), minutes: 30, carrierCode: 'TR1', ...extra });

beforeAll(async () => {
  env = await createTestEnv();
  await basicWarehouse(env, 'WH1');
  const a = env.admin;
  await run(env, a, 'warehouse.create', { code: W, name: 'Patio de pruebas', timezone: TZ });
  await run(env, a, 'zone.create', { warehouseCode: W, code: 'DOCK', name: 'Andenes', kind: 'dock' });
  await run(env, a, 'zone.create', { warehouseCode: W, code: 'STO', name: 'Almacenaje', kind: 'storage' });
  for (const [c, role] of [['PTA-01', 'receiving'], ['PTA-02', 'receiving'], ['PTA-03', 'shipping'], ['PTA-04', 'receiving'], ['PTA-05', 'receiving']] as const) {
    await run(env, a, 'location.create', { warehouseCode: W, zoneCode: 'DOCK', code: c, role });
  }
  await run(env, a, 'location.create', { warehouseCode: W, zoneCode: 'STO', code: 'RACK-1', role: 'storage' });
  await run(env, a, 'partner.create', { kind: 'carrier', code: 'TR1', name: 'Transportes Uno' });
  await run(env, a, 'partner.create', { kind: 'carrier', code: 'TR2', name: 'Transportes Dos' });
  guard = await makeUser(env, 'caseta1', ['yard']);
  spotter2 = await makeUser(env, 'patiero2', ['yard']);
});
afterAll(async () => env?.close());

describe('configuración del patio', () => {
  it('crea áreas, cajones y puertas, y rechaza códigos que se confunden', async () => {
    const a = env.admin;
    await run(env, a, 'yard.area_create', { warehouseCode: W, code: 'ENT', name: 'Entrada', kind: 'entry' });
    await run(env, a, 'yard.area_create', { warehouseCode: W, code: 'EST', name: 'Estacionamiento', kind: 'parking' });
    await run(env, a, 'yard.area_create', { warehouseCode: W, code: 'VAC', name: 'Vacíos', kind: 'empty' });
    await run(env, a, 'yard.area_create', { warehouseCode: W, code: 'LAV', name: 'Lavado', kind: 'wash' });
    await run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'ENT', codes: ['E-01', 'E-02', 'E-03', 'E-04', 'E-05', 'E-06'] });
    await run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'EST', codes: ['P-01', 'P-02', 'P-03', 'P-04', 'P-05', 'P-06', 'P-07', 'P-08'] });
    await run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'EST', codes: ['PR-01'], refrigerated: true });
    await run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'VAC', codes: ['V-01', 'V-02', 'V-03'] });
    await expect(run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'EST', codes: ['PTA-01'] })).rejects.toThrow(/Ya hay ubicaciones/);
    await expect(run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'EST', codes: ['X-1', 'X-1'] })).rejects.toThrow(/repetidos/);
    await expect(run(env, a, 'yard.slot_create', { warehouseCode: W, areaCode: 'EST', codes: ['P-01'] })).rejects.toThrow(/Ya existe/);

    await run(env, a, 'yard.door_set', { warehouseCode: W, locationCode: 'PTA-01', direction: 'inbound' });
    await run(env, a, 'yard.door_set', { warehouseCode: W, locationCode: 'PTA-02', direction: 'inbound', refrigerated: true });
    await run(env, a, 'yard.door_set', { warehouseCode: W, locationCode: 'PTA-03', direction: 'outbound' });
    await run(env, a, 'yard.door_set', { warehouseCode: W, locationCode: 'PTA-04', direction: 'both' });
    await run(env, a, 'yard.door_set', { warehouseCode: W, locationCode: 'PTA-05', direction: 'inbound' });
    await expect(run(env, a, 'yard.door_set', { warehouseCode: W, locationCode: 'RACK-1' })).rejects.toThrow(/no es una ubicación de andén/);

    const map = await query(env, guard, 'view.yard', { warehouseCode: W });
    expect(map.areas.map((x: { code: string }) => x.code)).toEqual(['ENT', 'EST', 'VAC']); // lavado sin cajones no aparece
    expect(map.doors).toHaveLength(5);
    expect(map.doors.every((d: { state: string }) => d.state === 'free')).toBe(true);
  });

  it('bloquear una puerta la saca de servicio y no se puede bloquear dos veces', async () => {
    await run(env, env.admin, 'yard.door_block', { warehouseCode: W, doorCode: 'PTA-05', reason: 'Rampa niveladora dañada' });
    await expect(run(env, env.admin, 'yard.door_block', { warehouseCode: W, doorCode: 'PTA-05', reason: 'otra vez' })).rejects.toThrow(/ya está bloqueada/);
    const map = await query(env, guard, 'view.yard', { warehouseCode: W });
    expect(map.doors.find((d: { code: string }) => d.code === 'PTA-05')).toMatchObject({ state: 'blocked', blockedReason: 'Rampa niveladora dañada' });
  });

  it('un patiero no puede cambiar la configuración', async () => {
    await expect(run(env, guard, 'yard.door_block', { warehouseCode: W, doorCode: 'PTA-04', reason: 'prueba' })).rejects.toThrow(/permiso/);
    const op = await makeUser(env, 'oper_patio', ['operator']);
    await expect(checkIn({ number: 'NO-1', loadState: 'empty' }, op)).rejects.toThrow(/permiso/);
  });
});

describe('caseta: entrada', () => {
  it('con cita a tiempo: entra, activa la cita y va a estacionamiento', async () => {
    const appt = await schedule('PTA-01', 10, { reference: 'ASN-100', expectedEquipment: 'R100', expectedSeal: 'S1' });
    const out = await checkIn({ number: 'r100', loadState: 'loaded', sealNumber: 'S1', driverName: 'Operador Uno', plate: 'ABC-123' });
    expect(out).toMatchObject({ status: 'in_yard', slot: 'P-01', appointmentId: appt.id, exceptions: [] });
    const [a] = await env.owner`SELECT status, arrived_at FROM wms.dock_appointment WHERE id = ${appt.id}`;
    expect(a!.status).toBe('arrived');
    expect(a!.arrived_at).not.toBeNull();
  });

  it('el mismo equipo no entra dos veces', async () => {
    await expect(checkIn({ number: 'R100', loadState: 'loaded', sealNumber: 'S1' })).rejects.toThrow(/ya está dentro del patio/);
    // Mismo número de otro transportista sí puede estar (son equipos distintos).
    const other = await checkIn({ number: 'R100', carrierCode: 'TR2', loadState: 'empty' });
    expect(other.status).toBe('waiting'); // sin cita
    // Ahora el número se repite: hay que indicar el transportista.
    await expect(run(env, guard, 'yard.seal_record', { warehouseCode: W, number: 'R100', action: 'remove' })).rejects.toThrow(/indica el transportista/);
  });

  it('sin cita: según el ajuste entra a espera, entra normal o no entra', async () => {
    const waiting = await checkIn({ number: 'W1', loadState: 'empty' });
    expect(waiting).toMatchObject({ status: 'waiting', exceptions: ['Llegó sin cita.'] });
    expect(waiting.slot).toMatch(/^E-/); // a la entrada
    await setYard('yard.walk_in_action', 'reject');
    await expect(checkIn({ number: 'W2', loadState: 'empty' })).rejects.toThrow(/sin cita.*no permite/);
    await setYard('yard.walk_in_action', 'allow');
    const allowed = await checkIn({ number: 'W3', loadState: 'empty' });
    expect(allowed.status).toBe('in_yard');
    expect(allowed.slot).toMatch(/^V-/); // vacío al área de vacíos
    await setYard('yard.walk_in_action', 'wait');
  });

  it('cita tarde, temprano o de otro día: queda en espera con el motivo; con "reject" no entra', async () => {
    await schedule('PTA-04', -120, { reference: 'TARDE', expectedEquipment: 'L1' });
    const late = await checkIn({ number: 'L1', loadState: 'empty', appointmentReference: 'TARDE' });
    expect(late.status).toBe('waiting');
    expect(late.exceptions[0]).toMatch(/tarde/);

    await schedule('PTA-04', 180, { reference: 'TEMPRANO' });
    const early = await checkIn({ number: 'E1', loadState: 'empty', appointmentReference: 'TEMPRANO' });
    expect(early.exceptions[0]).toMatch(/antes de su cita/);

    await schedule('PTA-04', 26 * 60, { reference: 'MANANA' });
    await setYard('yard.off_window_action', 'reject');
    await expect(checkIn({ number: 'M1', loadState: 'empty', appointmentReference: 'MANANA' })).rejects.toThrow(/no de hoy/);
    await setYard('yard.off_window_action', 'wait');
    const other = await checkIn({ number: 'M1', loadState: 'empty', appointmentReference: 'MANANA' });
    expect(other).toMatchObject({ status: 'waiting' });
    expect(other.exceptions[0]).toMatch(/no de hoy/);

    // Con tolerancia amplia, la llegada temprana ya no es excepción.
    await setYard('yard.appointment_early_minutes', 240);
    await schedule('PTA-01', 200, { reference: 'TEMPRANO2' });
    const ok = await checkIn({ number: 'E2', loadState: 'empty', appointmentReference: 'TEMPRANO2' });
    expect(ok).toMatchObject({ status: 'in_yard', exceptions: [] });
  });

  it('una cita ya usada, cancelada o no presentada no sirve para entrar', async () => {
    const appt = await schedule('PTA-04', 600, { reference: 'CANCEL' });
    await run(env, env.admin, 'dock.update', { appointmentId: appt.id, status: 'cancelled' });
    await expect(checkIn({ number: 'C1', loadState: 'empty', appointmentId: appt.id })).rejects.toThrow(/está cancelada/);
  });

  it('sello distinto al esperado, o cargado sin sello: queda retenido', async () => {
    await schedule('PTA-02', 5, { reference: 'SELLO', expectedEquipment: 'S8', expectedSeal: 'SEL-9' });
    const bad = await checkIn({ number: 'S8', loadState: 'loaded', sealNumber: 'SEL-8' });
    expect(bad).toMatchObject({ status: 'on_hold', holdReason: 'Sello SEL-8 distinto al esperado SEL-9.' });
    const noSeal = await checkIn({ number: 'NS1', loadState: 'loaded' });
    expect(noSeal).toMatchObject({ status: 'on_hold', holdReason: 'Llegó cargado y sin sello.' });
    // Un tractor solo no lleva sello.
    const tractor = await checkIn({ number: 'TRAC-1', kind: 'tractor', loadState: 'empty' });
    expect(tractor.status).toBe('waiting');
    const alerts = await query(env, guard, 'view.yard_alerts', { warehouseCode: W });
    expect(alerts.filter((x: { kind: string }) => x.kind === 'on_hold').length).toBeGreaterThanOrEqual(2);
  });

  it('llega un equipo distinto al de la cita: queda en espera', async () => {
    await schedule('PTA-04', 15, { reference: 'EQUIPO', expectedEquipment: 'Q1' });
    const out = await checkIn({ number: 'Q2', loadState: 'empty', appointmentReference: 'EQUIPO' });
    expect(out.status).toBe('waiting');
    expect(out.exceptions.join(' ')).toMatch(/esperaba el equipo Q1 y llegó Q2/);
  });

  it('refrigerado prefiere cajón con corriente', async () => {
    await setYard('yard.walk_in_action', 'allow');
    const out = await checkIn({ number: 'FR1', loadState: 'loaded', sealNumber: 'F1', refrigerated: true });
    expect(out.slot).toBe('PR-01');
    await setYard('yard.walk_in_action', 'wait');
  });
});

describe('movimientos del patiero', () => {
  it('sugiere la puerta de la cita, la reserva y el patiero la confirma escaneando', async () => {
    const req = await run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'R100', carrierCode: 'TR1', toDoorCode: 'auto' });
    expect(req).toMatchObject({ from: 'P-01', to: 'PTA-01' });
    let map = await query(env, guard, 'view.yard', { warehouseCode: W });
    expect(map.doors.find((d: { code: string }) => d.code === 'PTA-01')).toMatchObject({ state: 'reserved', reservedFor: 'R100' });

    // Aparece en la lista del patiero con el formato de tareas RF.
    const mine = await query(env, guard, 'view.yard_my_moves', { warehouseCode: W });
    expect(mine[0]).toMatchObject({ id: req.moveId, sku: 'R100', from_location: 'P-01', to_location: 'PTA-01' });
    await run(env, guard, 'yard.move_claim', { taskId: req.moveId });
    // Otro patiero no puede tomarla ni confirmarla.
    await expect(run(env, spotter2, 'yard.move_claim', { taskId: req.moveId })).rejects.toThrow(/otra persona/);
    await expect(run(env, spotter2, 'yard.move_confirm', { warehouseCode: W, number: 'R100', carrierCode: 'TR1', fromCode: 'P-01', toCode: 'PTA-01' }))
      .rejects.toThrow(/otra persona/);

    const done = await run(env, guard, 'yard.move_confirm', { warehouseCode: W, taskId: req.moveId, number: 'R100', carrierCode: 'TR1', fromCode: 'P-01', toCode: 'PTA-01' });
    expect(done).toMatchObject({ from: 'P-01', to: 'PTA-01', exception: null });
    map = await query(env, guard, 'view.yard', { warehouseCode: W });
    expect(map.doors.find((d: { code: string }) => d.code === 'PTA-01')).toMatchObject({ state: 'occupied', appointment: 'ASN-100' });
  });

  it('puerta ocupada, bloqueada o de otra dirección: no se puede pedir', async () => {
    await setYard('yard.walk_in_action', 'allow');
    await checkIn({ number: 'D1', loadState: 'loaded', sealNumber: 'D1S' });
    await expect(run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'D1', toDoorCode: 'PTA-01' })).rejects.toThrow(/ocupada por R100/);
    await expect(run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'D1', toDoorCode: 'PTA-05' })).rejects.toThrow(/bloqueada/);
    await expect(run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'D1', toDoorCode: 'PTA-03' })).rejects.toThrow(/es de salida/);
    // Retenido o en espera: no va a puerta.
    await expect(run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'NS1', toDoorCode: 'PTA-04' })).rejects.toThrow(/retenido/);
    await expect(run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'W1', toDoorCode: 'auto' })).rejects.toThrow(/espera de autorización/);
    // Pero sí puede moverse a otro cajón.
    const toSlot = await run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'W1', toSlotCode: 'V-03' });
    expect(toSlot.to).toBe('V-03');
    await run(env, env.admin, 'yard.move_cancel', { taskId: toSlot.moveId, reason: 'Ya no hace falta' });
    await setYard('yard.walk_in_action', 'wait');
  });

  it('bloquear una puerta cancela lo que iba hacia ella', async () => {
    const req = await run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'D1', toDoorCode: 'PTA-04' });
    const out = await run(env, env.admin, 'yard.door_block', { warehouseCode: W, doorCode: 'PTA-04', reason: 'Limpieza de derrame' });
    expect(out.cancelledMoves).toBe(1);
    const [m] = await env.owner`SELECT status, exception FROM wms.yard_move WHERE id = ${req.moveId}`;
    expect(m).toMatchObject({ status: 'cancelled' });
    expect(m!.exception).toMatch(/bloqueada/);
    await run(env, env.admin, 'yard.door_unblock', { warehouseCode: W, doorCode: 'PTA-04' });
    await expect(run(env, env.admin, 'yard.door_unblock', { warehouseCode: W, doorCode: 'PTA-04' })).rejects.toThrow(/no está bloqueada/);
  });

  it('equipo que no está donde dice: se rechaza y se corrige con motivo', async () => {
    const [d1] = await env.owner<{ place: string }[]>`SELECT s.code AS place FROM wms.yard_equipment e JOIN wms.yard_slot s ON s.id = e.slot_id WHERE e.number = 'D1' AND e.departed_at IS NULL`;
    await expect(run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'D1', fromCode: 'P-08', toCode: 'PTA-04' }))
      .rejects.toThrow(new RegExp(`no está en P-08: el sistema lo tiene en ${d1!.place}`));
    await run(env, guard, 'yard.correct_location', { warehouseCode: W, number: 'D1', placeCode: 'P-08', reason: 'Lo encontré en P-08 al recorrer el patio' });
    const hist = await query(env, guard, 'view.yard_history', { warehouseCode: W, number: 'D1' });
    expect(hist[0]).toMatchObject({ kind: 'location_corrected', from_place: d1!.place, to_place: 'P-08' });
  });

  it('puerta equivocada: sin motivo se rechaza; con motivo queda como excepción', async () => {
    const req = await run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'D1', toDoorCode: 'PTA-04' });
    await expect(run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'D1', fromCode: 'P-08', toCode: 'P-07' }))
      .rejects.toThrow(/Destino equivocado: la tarea indica PTA-04/);
    // Una puerta bloqueada tampoco sirve aunque haya motivo.
    await expect(run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'D1', fromCode: 'P-08', toCode: 'PTA-05', overrideReason: 'Me equivoqué' }))
      .rejects.toThrow(/bloqueada/);
    const out = await run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'D1', fromCode: 'P-08', toCode: 'P-07', overrideReason: 'La puerta tenía montacargas estorbando' });
    expect(out.exception).toMatch(/Dejado en P-07 en lugar de PTA-04/);
    const [m] = await env.owner`SELECT status FROM wms.yard_move WHERE id = ${req.moveId}`;
    expect(m!.status).toBe('done');
  });

  it('movimiento sin tarea: permitido según ajuste, y avisa si deja equipo equivocado en una puerta con cita activa', async () => {
    // FR1 no es el equipo de la cita activa de PTA-02 (la de S8).
    await run(env, env.admin, 'yard.release', { warehouseCode: W, number: 'S8', reason: 'Sello revisado con el proveedor' });
    const out = await run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'FR1', fromCode: 'PR-01', toCode: 'PTA-02' });
    expect(out.warnings.join(' ')).toMatch(/Equipo equivocado en la puerta PTA-02/);
    const alerts = await query(env, env.admin, 'view.yard_alerts', { warehouseCode: W });
    expect(alerts.find((a: { kind: string }) => a.kind === 'wrong_equipment_at_door')).toMatchObject({ number: 'FR1', reference: 'SELLO' });
    await run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'FR1', fromCode: 'PTA-02', toCode: 'PR-01' });
    // L1 (cita TARDE en PTA-04) se lleva a otra puerta: la cita queda en excepción.
    await run(env, env.admin, 'yard.release', { warehouseCode: W, number: 'L1', reason: 'Se acepta aunque llegó tarde' });
    await run(env, env.admin, 'yard.set_load_state', { warehouseCode: W, number: 'L1', loadState: 'loaded' });
    await run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'L1', fromCode: 'E-03', toCode: 'PTA-02' });
    const al = await query(env, env.admin, 'view.yard_alerts', { warehouseCode: W });
    expect(al.find((a: { kind: string }) => a.kind === 'appointment_door_mismatch')).toMatchObject({ number: 'L1', reference: 'TARDE' });
    await run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'L1', fromCode: 'PTA-02', toCode: 'E-03' });

    await setYard('yard.allow_unplanned_moves', false);
    await expect(run(env, guard, 'yard.move_confirm', { warehouseCode: W, number: 'FR1', fromCode: 'PR-01', toCode: 'P-06' })).rejects.toThrow(/no permite movimientos sin tarea/);
    await setYard('yard.allow_unplanned_moves', true);
  });
});

describe('caseta: salida', () => {
  it('retenido no sale; cargado con lo que trajo pide motivo; con la cita activa no sale', async () => {
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'NS1' })).rejects.toThrow(/retenido/);
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'R100', carrierCode: 'TR1', sealNumber: 'S1' })).rejects.toThrow(/sigue cargado con lo que trajo/);
    // Se descarga: se corta el sello y queda vacío.
    await run(env, guard, 'yard.seal_record', { warehouseCode: W, number: 'R100', carrierCode: 'TR1', action: 'remove' });
    await run(env, env.admin, 'yard.set_load_state', { warehouseCode: W, number: 'R100', carrierCode: 'TR1', loadState: 'empty' });
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'R100', carrierCode: 'TR1' })).rejects.toThrow(/cita ASN-100 sigue activa/);
    // La cita termina pero el equipo sigue en la puerta: es una excepción de la cita.
    const [appt] = await env.owner<{ id: string }[]>`SELECT id FROM wms.dock_appointment WHERE reference = 'ASN-100'`;
    await run(env, env.admin, 'dock.update', { appointmentId: appt!.id, status: 'done' });
    const alerts = await query(env, env.admin, 'view.yard_alerts', { warehouseCode: W });
    expect(alerts.find((a: { kind: string }) => a.kind === 'appointment_done_at_door')).toMatchObject({ number: 'R100' });
    const out = await run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'R100', carrierCode: 'TR1' });
    expect(out.appointmentClosed).toBe(false);
    const map = await query(env, guard, 'view.yard', { warehouseCode: W });
    expect(map.doors.find((d: { code: string }) => d.code === 'PTA-01').state).toBe('free');
    // Ya salió: el mismo equipo puede volver a entrar otro día.
    const hist = await query(env, guard, 'view.yard_history', { warehouseCode: W, number: 'R100' });
    expect(hist[0].kind).toBe('check_out');
  });

  it('carga de salida: no sale con la carga abierta, sin sello ni con sello distinto', async () => {
    await setYard('yard.walk_in_action', 'allow');
    await checkIn({ number: 'OUT1', loadState: 'empty' });
    await run(env, env.admin, 'yard.move_request', { warehouseCode: W, number: 'OUT1', toDoorCode: 'auto' }); // vacío = a cargar = puerta de salida
    const [m] = await env.owner<{ code: string }[]>`SELECT l.code FROM wms.yard_move m JOIN wms.dock_door d ON d.id = m.to_door_id JOIN wms.location l ON l.id = d.location_id
      JOIN wms.yard_equipment e ON e.id = m.equipment_id WHERE e.number = 'OUT1' AND m.status = 'open'`;
    expect(m!.code).toBe('PTA-03');
    // El módulo de cargas avisa por número de remolque.
    await run(env, env.admin, 'yard.load_update', { warehouseCode: W, number: 'OUT1', loadReference: 'CARGA-77', status: 'loading' });
    await expect(run(env, env.admin, 'yard.load_update', { warehouseCode: W, number: 'OUT1', loadReference: 'CARGA-78', status: 'loading' })).rejects.toThrow(/abierta la carga CARGA-77/);
    // Mientras carga, sigue contando como vacío y su carga está abierta. Se marca cargado y no puede salir:
    await run(env, env.admin, 'yard.set_load_state', { warehouseCode: W, number: 'OUT1', loadState: 'loaded' });
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'OUT1' })).rejects.toThrow(/CARGA-77.*sigue abierta/);
    await run(env, env.admin, 'yard.load_update', { warehouseCode: W, number: 'OUT1', loadReference: 'CARGA-77', status: 'closed' });
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'OUT1' })).rejects.toThrow(/no tiene sello registrado/);
    await run(env, guard, 'yard.seal_record', { warehouseCode: W, number: 'OUT1', action: 'apply', sealNumber: 'SAL-77' });
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'OUT1' })).rejects.toThrow(/Escanea el sello/);
    await expect(run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'OUT1', sealNumber: 'SAL-70' })).rejects.toThrow(/no coincide con el registrado SAL-77/);
    const out = await run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'OUT1', sealNumber: 'SAL-77' });
    expect(out.cancelledMoves).toBe(1); // la tarea pendiente se cancela al salir
    await setYard('yard.walk_in_action', 'wait');
  });

  it('verificar un sello distinto retiene; un vacío sale sin sello; la cita se puede cerrar al salir', async () => {
    await run(env, env.admin, 'yard.release', { warehouseCode: W, number: 'S8', reason: 'ya revisado' }).catch(() => undefined);
    const v = await run(env, guard, 'yard.seal_record', { warehouseCode: W, number: 'S8', action: 'verify', sealNumber: 'OTRO' });
    expect(v).toMatchObject({ status: 'on_hold', match: false });
    await run(env, env.admin, 'yard.release', { warehouseCode: W, number: 'S8', reason: 'Sello correcto en documentos' });
    await run(env, guard, 'yard.seal_record', { warehouseCode: W, number: 'S8', action: 'remove' });
    await run(env, env.admin, 'yard.set_load_state', { warehouseCode: W, number: 'S8', loadState: 'empty' });
    await setYard('yard.close_appointment_on_checkout', true);
    const out = await run(env, guard, 'yard.check_out', { warehouseCode: W, number: 'S8' });
    expect(out.appointmentClosed).toBe(true);
    const [a] = await env.owner`SELECT status FROM wms.dock_appointment WHERE reference = 'SELLO'`;
    expect(a!.status).toBe('done');
    await setYard('yard.close_appointment_on_checkout', false);
  });
});

describe('tiempos y alertas', () => {
  it('estancia larga y detención contra el tiempo libre del transportista', async () => {
    // W1 llegó sin cita (TR1). Simulamos que lleva 50 horas.
    await env.owner`UPDATE wms.yard_equipment SET arrived_at = now() - interval '50 hours' WHERE number = 'W1' AND departed_at IS NULL`;
    let list = await query(env, env.admin, 'view.yard_equipment', { warehouseCode: W });
    let w1 = list.find((e: { number: string }) => e.number === 'W1');
    expect(w1.dwellMinutes).toBeGreaterThanOrEqual(50 * 60);
    expect(w1.freeHours).toBe(2);
    expect(w1.detentionMinutes).toBeGreaterThanOrEqual(48 * 60 - 1);
    const alerts = await query(env, env.admin, 'view.yard_alerts', { warehouseCode: W });
    expect(alerts.find((a: { kind: string; number?: string }) => a.kind === 'dwell' && a.number === 'W1')?.message).toMatch(/lleva 50 h/);
    expect(alerts.find((a: { kind: string; number?: string }) => a.kind === 'detention' && a.number === 'W1')).toBeTruthy();
    // TR1 da 72 horas libres: ya no hay detención.
    await setYard('yard.detention_free_hours_by_carrier', { TR1: 72 });
    list = await query(env, env.admin, 'view.yard_equipment', { warehouseCode: W });
    w1 = list.find((e: { number: string }) => e.number === 'W1');
    expect(w1).toMatchObject({ freeHours: 72, detentionMinutes: 0 });
  });

  it('cita que no llegó: aparece en alertas y se marca como no presentada', async () => {
    await schedule('PTA-04', -240, { reference: 'NOLLEGO' });
    let alerts = await query(env, env.admin, 'view.yard_alerts', { warehouseCode: W });
    expect(alerts.find((a: { kind: string; reference?: string }) => a.kind === 'no_show' && a.reference === 'NOLLEGO')).toBeTruthy();
    const out = await run(env, env.admin, 'yard.mark_no_shows', { warehouseCode: W });
    expect(out.references).toContain('NOLLEGO');
    const [a] = await env.owner`SELECT status FROM wms.dock_appointment WHERE reference = 'NOLLEGO'`;
    expect(a!.status).toBe('no_show');
    // Ya marcada, sigue visible en alertas del día y no se puede usar para entrar.
    alerts = await query(env, env.admin, 'view.yard_alerts', { warehouseCode: W });
    expect(alerts.find((x: { reference?: string }) => x.reference === 'NOLLEGO')).toBeTruthy();
    await expect(checkIn({ number: 'NL1', loadState: 'empty', appointmentReference: 'NOLLEGO' })).rejects.toThrow(/cita pendiente/);
  });

  it('un cajón con equipo no se archiva', async () => {
    await expect(run(env, env.admin, 'yard.slot_archive', { warehouseCode: W, slotCode: 'P-07', reason: 'Repintado' })).rejects.toThrow(/tiene el equipo D1/);
    await run(env, env.admin, 'yard.slot_archive', { warehouseCode: W, slotCode: 'P-05', reason: 'Repintado de líneas' });
    await expect(run(env, env.admin, 'yard.slot_archive', { warehouseCode: W, slotCode: 'P-05', reason: 'otra vez' })).rejects.toThrow(/ya está archivado/);
  });

  it('la bitácora del patio no se puede borrar ni cambiar', async () => {
    await expect(env.sql`DELETE FROM wms.yard_event`).rejects.toThrow();
    await expect(env.sql`UPDATE wms.yard_event SET kind = 'x'`).rejects.toThrow();
  });

  it('otra organización no ve el patio', async () => {
    const [n] = await env.sql.begin(async (tx) => {
      await tx`SELECT set_config('wms.org_id', gen_random_uuid()::text, true)`;
      return tx<{ n: number }[]>`SELECT count(*)::int AS n FROM wms.yard_equipment`;
    });
    expect(n!.n).toBe(0);
  });
});

describe('pantallas RF del patio', () => {
  it('el rol de patio ve Caseta y Mover remolque', async () => {
    const flows = await query(env, guard, 'view.rf_flows', { warehouseCode: W });
    const ids = flows.map((f: { id: string }) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['yard_check_in', 'yard_move']));
    const move = flows.find((f: { id: string }) => f.id === 'yard_move');
    expect(move).toMatchObject({ command: 'yard.move_confirm', taskKind: 'yard_move', taskSource: { query: 'view.yard_my_moves', claim: 'yard.move_claim' } });
  });
});
