import { describe, expect, it } from 'vitest';
import { conditionChoices, insertStep, moveStep, newStepFor, problemsFor, removeStep, type DesignStep } from './flowDraft';

const steps: DesignStep[] = [
  { field: 'fromLocationCode', label: 'Origen', input: 'scan' },
  { field: 'sku', label: 'Artículo', input: 'scan' },
  { field: 'qty', label: 'Cantidad', input: 'number' },
];

describe('borrador del Diseñador de flujos', () => {
  it('mueve, inserta y quita pasos sin cambiar el original', () => {
    expect(moveStep(steps, 2, 0).map((s) => s.field)).toEqual(['qty', 'fromLocationCode', 'sku']);
    expect(moveStep(steps, 0, 9)).toBe(steps);
    expect(insertStep(steps, 1, { field: 'lotCode', label: 'Lote', input: 'scan' }).map((s) => s.field)).toEqual(['fromLocationCode', 'lotCode', 'sku', 'qty']);
    expect(removeStep(steps, 1).map((s) => s.field)).toEqual(['fromLocationCode', 'qty']);
    expect(steps).toHaveLength(3);
  });

  it('señala los problemas de cada paso por campo o posición', () => {
    const p = [{ nivel: 'error' as const, codigo: 'x', mensaje: 'a', paso: 'sku' }, { nivel: 'aviso' as const, codigo: 'y', mensaje: 'b', indice: 2 }];
    expect(problemsFor(p, steps[1]!, 1)).toHaveLength(1);
    expect(problemsFor(p, steps[2]!, 2)).toHaveLength(1);
    expect(problemsFor(p, steps[0]!, 0)).toHaveLength(0);
  });

  it('un paso nuevo toma el tipo del campo del comando', () => {
    expect(newStepFor({ name: 'qty', type: 'number', required: true, enum: null, minimum: 0, maximum: null, maxLength: null }, 'qty')).toMatchObject({ input: 'number', optional: false });
    expect(newStepFor({ name: 'status', type: 'string', required: false, enum: ['available', 'hold'], minimum: null, maximum: null, maxLength: null }, 'status')).toMatchObject({ input: 'choice', options: ['available', 'hold'] });
    expect(newStepFor(undefined, 'toLocationCode').input).toBe('scan');
  });

  it('las condiciones solo usan pasos anteriores', () => {
    const c = conditionChoices(steps, 2, false).map((x) => x.value);
    expect(c).toContain('sku');
    expect(c).not.toContain('qty');
    expect(c).not.toContain('task.lot_code');
  });
});
