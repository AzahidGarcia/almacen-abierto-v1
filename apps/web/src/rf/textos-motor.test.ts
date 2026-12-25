// Lo que dice el motor RF (engine.ts) se traduce sin tocar el motor.
import { describe, expect, it } from 'vitest';
import { crearTraductor } from '../lib/i18n-nucleo';
import { CHOICE_LABEL, checkValue, doneMessage, type EngineStep } from './engine';
import { OPCIONES_MOTOR, pasosTraducidos, traduceRevision } from './textos-motor';

const ctx = 'estado o destino de una pieza';
const { t } = crearTraductor('en', [{ [`Dañado||${ctx}`]: 'Damaged', '{campo}: máximo {n}.': '{campo}: at most {n}.', '{campo}: máximo {n} caracteres.': '{campo}: up to {n} characters.' }]);

describe('textos del motor RF', () => {
  it('todas las opciones conocidas del motor están en la lista para traducir', () => {
    expect([...OPCIONES_MOTOR].sort()).toEqual(Object.values(CHOICE_LABEL).sort());
  });

  it('las opciones salen traducidas en los botones y en el mensaje final; las que escribió el usuario se respetan', () => {
    const pasos: EngineStep[] = [{ field: 'condition', label: 'Condición', input: 'choice', options: ['good', 'damaged', 'opened'], optionLabels: { opened: 'Caja abierta' } }];
    const [p] = pasosTraducidos(t, pasos, CHOICE_LABEL);
    expect(p!.optionLabels).toEqual({ good: 'Buen estado', damaged: 'Damaged', opened: 'Caja abierta' });
    expect(doneMessage('Estado: {condition}', [p!], { condition: 'damaged' }, null)).toBe('Estado: Damaged');
    expect(pasos[0]!.optionLabels).toEqual({ opened: 'Caja abierta' }); // no modifica el flujo original
  });

  it('traduce la validación del paso, salvo el mensaje que escribió quien diseñó el flujo', () => {
    const paso: EngineStep = { field: 'qty', label: 'Cantidad', input: 'number', validation: { max: 5 } };
    expect(traduceRevision(t, checkValue(paso, '9'), paso)).toBe('Cantidad: at most 5.');
    const texto: EngineStep = { field: 'n', label: 'Nota', input: 'text', validation: { maxLength: 2 } };
    expect(traduceRevision(t, checkValue(texto, 'abc'), texto)).toBe('Nota: up to 2 characters.');
    const propio: EngineStep = { ...paso, validation: { max: 5, message: 'Cantidad: máximo 5.' } };
    expect(traduceRevision(t, checkValue(propio, '9'), propio)).toBe('Cantidad: máximo 5.');
    expect(traduceRevision(t, null, paso)).toBeNull();
  });
});
