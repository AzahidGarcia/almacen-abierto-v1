// Plantillas de reglas propias listas para usar.
//
// Cada plantilla arma una definición JSON (la misma que escribiría alguien a
// mano en el editor) a partir de unos pocos parámetros. Quedan como borrador:
// se revisan, se simulan y se activan como cualquier otra regla.
// Los nichos son ejemplos; cualquier almacén puede usar cualquier plantilla.
import type { HookName, RuleDefinition } from './custom-rules-schema.js';
import { m, t } from '../idiomas/index.js';

export interface TemplateParam {
  key: string;
  label: string;
  type: 'string' | 'number' | 'list';
  default: string | number | string[];
}

export interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  niche: string;
  hook: HookName;
  params: TemplateParam[];
  build(p: Record<string, unknown>): { definition: RuleDefinition; priority?: number; onError?: 'ignore' | 'block' };
}

const s = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v.trim() : d);
const n = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : d);
const l = (v: unknown, d: string[]) => (Array.isArray(v) && v.length ? v.map(String) : typeof v === 'string' && v.trim() ? v.split(',').map((x) => x.trim()).filter(Boolean) : d);

export const RULE_TEMPLATES: RuleTemplate[] = [
  {
    id: 'quimicos_sobre_alimentos',
    name: m('Nada de químicos sobre alimentos'),
    description: m('Un químico no se guarda en la misma ubicación que un alimento ni en un nivel arriba de él (si gotea, contamina). Y un alimento no se guarda debajo de químicos.'),
    niche: m('Tienda mixta, alimentos, abarrotes'),
    hook: 'location.validate',
    params: [
      { key: 'chemicalClass', label: m('Clase de químicos'), type: 'string', default: 'QUIM' },
      { key: 'foodClass', label: m('Clase de alimentos'), type: 'string', default: 'ALIM' },
    ],
    build(p) {
      const chem = s(p.chemicalClass, 'QUIM'), food = s(p.foodClass, 'ALIM');
      return {
        priority: 10,
        definition: {
          when: {
            any: [
              { all: [
                { field: 'item.classes', op: 'contains', value: chem },
                { any: [
                  { field: 'location.below.classes', op: 'intersects', value: [food] },
                  { field: 'location.contents.classes', op: 'intersects', value: [food] },
                ] },
              ] },
              { all: [
                { field: 'item.classes', op: 'contains', value: food },
                { any: [
                  { field: 'location.above.classes', op: 'intersects', value: [chem] },
                  { field: 'location.contents.classes', op: 'intersects', value: [chem] },
                ] },
              ] },
            ],
          },
          then: [{ action: 'block', message: t('Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}.') }],
        },
      };
    },
  },
  {
    id: 'no_mezclar_clases',
    name: m('No mezclar dos clases en la misma ubicación'),
    description: m('Por ejemplo alimentos húmedos (refrigerados, carnes, lácteos) y secos (granos, harinas): no comparten ubicación.'),
    niche: m('Alimentos, centro comercial'),
    hook: 'location.validate',
    params: [
      { key: 'classA', label: m('Primera clase'), type: 'string', default: 'ALIM-HUM' },
      { key: 'classB', label: m('Segunda clase'), type: 'string', default: 'ALIM-SEC' },
    ],
    build(p) {
      const a = s(p.classA, 'ALIM-HUM'), b = s(p.classB, 'ALIM-SEC');
      return {
        priority: 20,
        definition: {
          when: {
            any: [
              { all: [{ field: 'item.classes', op: 'contains', value: a }, { field: 'location.contents.classes', op: 'intersects', value: [b] }] },
              { all: [{ field: 'item.classes', op: 'contains', value: b }, { field: 'location.contents.classes', op: 'intersects', value: [a] }] },
            ],
          },
          then: [{ action: 'block', message: t('{a} y {b} no comparten ubicación: {location.code} ya tiene de la otra clase.', { a, b }) }],
        },
      };
    },
  },
  {
    id: 'fragil_no_en_piso',
    name: m('Lo frágil no va en nivel de piso'),
    description: m('Un artículo con el atributo frágil no se guarda en el nivel de piso (lo golpean los montacargas y las tarimas).'),
    niche: m('E-commerce, refacciones, vidrio y cerámica'),
    hook: 'location.validate',
    params: [
      { key: 'attribute', label: m('Atributo que marca lo frágil'), type: 'string', default: 'fragil' },
      { key: 'floorLevel', label: m('Nivel de piso (número)'), type: 'number', default: 1 },
    ],
    build(p) {
      const attr = s(p.attribute, 'fragil');
      return {
        priority: 30,
        definition: {
          when: {
            all: [
              { field: `item.attr.${attr}`, op: 'eq', value: true },
              { field: 'location.role', op: 'in', value: ['storage', 'pick'] },
              { any: [{ field: 'location.level_num', op: 'lte', value: n(p.floorLevel, 1) }, { field: 'location.kind', op: 'eq', value: 'floor' }] },
            ],
          },
          then: [{ action: 'block', message: t('{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto.') }],
        },
      };
    },
  },
  {
    id: 'cliente_fefo_dias',
    name: m('Cliente con FEFO y días mínimos de vida'),
    description: m('Los pedidos de un cliente (por ejemplo una cadena de autoservicio) salen siempre en FEFO y solo con lotes que tengan al menos N días de vida.'),
    niche: m('Alimentos, farmacia, distribución a cadenas'),
    hook: 'allocation.order',
    params: [
      { key: 'customerCode', label: m('Código del cliente'), type: 'string', default: 'CLIENTE' },
      { key: 'minDays', label: m('Días mínimos de vida'), type: 'number', default: 60 },
    ],
    build(p) {
      return {
        priority: 10,
        definition: {
          when: { field: 'order.customer', op: 'eq', value: s(p.customerCode, 'CLIENTE') },
          then: [{ action: 'rotation', value: 'FEFO' }, { action: 'min_days_left', value: Math.round(n(p.minDays, 60)) }],
        },
      };
    },
  },
  {
    id: 'ajuste_mayor_supervisor',
    name: m('Ajustes grandes los aprueba un supervisor'),
    description: m('Un ajuste de inventario de más de N piezas necesita la aprobación de otra persona.'),
    niche: m('Todos'),
    hook: 'adjust.validate',
    params: [{ key: 'units', label: m('Piezas'), type: 'number', default: 20 }],
    build(p) {
      return {
        priority: 10,
        definition: {
          when: { all: [{ field: 'command.name', op: 'eq', value: 'inventory.adjust' }, { field: 'qty', op: 'gt', value: n(p.units, 20) }] },
          then: [{ action: 'require_approval', message: t('Ajuste de {qty} piezas de {item.sku}: necesita aprobación de un supervisor.') }],
        },
      };
    },
  },
  {
    id: 'controlado_doble_escaneo',
    name: m('Controlados con doble escaneo al surtir'),
    description: m('Al surtir un artículo controlado hay que escanearlo dos veces: el segundo escaneo debe coincidir con su SKU o uno de sus códigos de barras.'),
    niche: m('Farmacia'),
    hook: 'pick.validate',
    params: [],
    build() {
      return {
        priority: 10,
        onError: 'block',
        definition: {
          when: { field: 'item.controlled', op: 'eq', value: true },
          then: [{ action: 'require_field', field: 'data.segundo_escaneo', label: t('Segundo escaneo del controlado'), mustMatch: 'item.codes' }],
        },
      };
    },
  },
  {
    id: 'temperatura_al_recibir',
    name: m('Temperatura obligatoria para refrigerados'),
    description: m('Al recibir un artículo refrigerado o congelado hay que capturar la temperatura.'),
    niche: m('Alimentos, farmacia (cadena de frío)'),
    hook: 'receive.validate',
    params: [],
    build() {
      return {
        priority: 20,
        definition: {
          when: { field: 'item.temperature_class', op: 'in', value: ['refrigerated', 'frozen'] },
          then: [{ action: 'require_field', field: 'input.temperatureC', label: t('Temperatura del producto (°C)') }],
        },
      };
    },
  },
  {
    id: 'pesado_niveles_bajos',
    name: m('Lo pesado se acomoda abajo'),
    description: m('Los artículos de más de N kg por unidad se acomodan de preferencia en niveles bajos y nunca en los altos (ergonomía y seguridad).'),
    niche: m('Refacciones, ferretería, bebidas'),
    hook: 'putaway.suggest',
    params: [
      { key: 'weightKg', label: m('Peso por unidad (kg)'), type: 'number', default: 20 },
      { key: 'lowLevels', label: m('Niveles preferidos'), type: 'list', default: ['1', '2'] },
      { key: 'highLevels', label: m('Niveles prohibidos'), type: 'list', default: ['4', '5', '6'] },
    ],
    build(p) {
      return {
        priority: 20,
        definition: {
          when: { field: 'item.weight_kg', op: 'gt', value: n(p.weightKg, 20) },
          then: [
            { action: 'exclude_locations', where: { levels: l(p.highLevels, ['4', '5', '6']) } },
            { action: 'prefer_locations', where: { levels: l(p.lowLevels, ['1', '2']) } },
          ],
        },
      };
    },
  },
  {
    id: 'cliente_urgente',
    name: m('Tareas de un cliente urgente primero'),
    description: m('Las tareas de surtido de los pedidos de un cliente toman prioridad alta.'),
    niche: m('E-commerce 3PL'),
    hook: 'task.assign',
    params: [
      { key: 'customerCode', label: m('Código del cliente'), type: 'string', default: 'CLIENTE' },
      { key: 'priority', label: m('Prioridad (1 urgente)'), type: 'number', default: 5 },
    ],
    build(p) {
      return {
        priority: 10,
        definition: {
          when: { all: [{ field: 'task.kind', op: 'eq', value: 'pick' }, { field: 'order.customer', op: 'eq', value: s(p.customerCode, 'CLIENTE') }] },
          then: [{ action: 'set_priority', value: Math.min(99, Math.max(1, Math.round(n(p.priority, 5)))) }],
        },
      };
    },
  },
  {
    id: 'controlado_solo_rol',
    name: m('Controlados solo los trabaja un rol'),
    description: m('Las tareas con artículos controlados solo las toma alguien con el rol indicado (por ejemplo el responsable sanitario).'),
    niche: m('Farmacia'),
    hook: 'task.assign',
    params: [{ key: 'role', label: m('Rol'), type: 'string', default: 'supervisor' }],
    build(p) {
      return {
        priority: 5,
        definition: {
          when: { field: 'item.controlled', op: 'eq', value: true },
          then: [{ action: 'assign_role', value: s(p.role, 'supervisor') }],
        },
      };
    },
  },
  {
    id: 'ajustes_fuera_de_horario',
    name: m('Ajustes fuera de horario piden aprobación'),
    description: m('Un ajuste hecho de noche (fuera del horario indicado) necesita aprobación de otra persona.'),
    niche: m('Todos'),
    hook: 'adjust.validate',
    params: [
      { key: 'fromHour', label: m('Hora de entrada (0-23)'), type: 'number', default: 7 },
      { key: 'toHour', label: m('Hora de salida (0-23)'), type: 'number', default: 21 },
    ],
    build(p) {
      return {
        priority: 50,
        definition: {
          when: { any: [{ field: 'time.hour', op: 'lt', value: n(p.fromHour, 7) }, { field: 'time.hour', op: 'gte', value: n(p.toHour, 21) }] },
          then: [{ action: 'require_approval', message: t('Ajuste fuera del horario de operación: necesita aprobación.') }],
        },
      };
    },
  },
];

export function findTemplate(id: string): RuleTemplate | undefined {
  return RULE_TEMPLATES.find((t) => t.id === id);
}
