// Plantillas de reglas propias listas para usar.
//
// Cada plantilla arma una definición JSON (la misma que escribiría alguien a
// mano en el editor) a partir de unos pocos parámetros. Quedan como borrador:
// se revisan, se simulan y se activan como cualquier otra regla.
// Los nichos son ejemplos; cualquier almacén puede usar cualquier plantilla.
import type { HookName, RuleDefinition } from './custom-rules-schema.js';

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
    name: 'Nada de químicos sobre alimentos',
    description: 'Un químico no se guarda en la misma ubicación que un alimento ni en un nivel arriba de él (si gotea, contamina). Y un alimento no se guarda debajo de químicos.',
    niche: 'Tienda mixta, alimentos, abarrotes',
    hook: 'location.validate',
    params: [
      { key: 'chemicalClass', label: 'Clase de químicos', type: 'string', default: 'QUIM' },
      { key: 'foodClass', label: 'Clase de alimentos', type: 'string', default: 'ALIM' },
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
          then: [{ action: 'block', message: 'Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}.' }],
        },
      };
    },
  },
  {
    id: 'no_mezclar_clases',
    name: 'No mezclar dos clases en la misma ubicación',
    description: 'Por ejemplo alimentos húmedos (refrigerados, carnes, lácteos) y secos (granos, harinas): no comparten ubicación.',
    niche: 'Alimentos, centro comercial',
    hook: 'location.validate',
    params: [
      { key: 'classA', label: 'Primera clase', type: 'string', default: 'ALIM-HUM' },
      { key: 'classB', label: 'Segunda clase', type: 'string', default: 'ALIM-SEC' },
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
          then: [{ action: 'block', message: `${a} y ${b} no comparten ubicación: {location.code} ya tiene de la otra clase.` }],
        },
      };
    },
  },
  {
    id: 'fragil_no_en_piso',
    name: 'Lo frágil no va en nivel de piso',
    description: 'Un artículo con el atributo frágil no se guarda en el nivel de piso (lo golpean los montacargas y las tarimas).',
    niche: 'E-commerce, refacciones, vidrio y cerámica',
    hook: 'location.validate',
    params: [
      { key: 'attribute', label: 'Atributo que marca lo frágil', type: 'string', default: 'fragil' },
      { key: 'floorLevel', label: 'Nivel de piso (número)', type: 'number', default: 1 },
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
          then: [{ action: 'block', message: '{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto.' }],
        },
      };
    },
  },
  {
    id: 'cliente_fefo_dias',
    name: 'Cliente con FEFO y días mínimos de vida',
    description: 'Los pedidos de un cliente (por ejemplo una cadena de autoservicio) salen siempre en FEFO y solo con lotes que tengan al menos N días de vida.',
    niche: 'Alimentos, farmacia, distribución a cadenas',
    hook: 'allocation.order',
    params: [
      { key: 'customerCode', label: 'Código del cliente', type: 'string', default: 'CLIENTE' },
      { key: 'minDays', label: 'Días mínimos de vida', type: 'number', default: 60 },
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
    name: 'Ajustes grandes los aprueba un supervisor',
    description: 'Un ajuste de inventario de más de N piezas necesita la aprobación de otra persona.',
    niche: 'Todos',
    hook: 'adjust.validate',
    params: [{ key: 'units', label: 'Piezas', type: 'number', default: 20 }],
    build(p) {
      return {
        priority: 10,
        definition: {
          when: { all: [{ field: 'command.name', op: 'eq', value: 'inventory.adjust' }, { field: 'qty', op: 'gt', value: n(p.units, 20) }] },
          then: [{ action: 'require_approval', message: 'Ajuste de {qty} piezas de {item.sku}: necesita aprobación de un supervisor.' }],
        },
      };
    },
  },
  {
    id: 'controlado_doble_escaneo',
    name: 'Controlados con doble escaneo al surtir',
    description: 'Al surtir un artículo controlado hay que escanearlo dos veces: el segundo escaneo debe coincidir con su SKU o uno de sus códigos de barras.',
    niche: 'Farmacia',
    hook: 'pick.validate',
    params: [],
    build() {
      return {
        priority: 10,
        onError: 'block',
        definition: {
          when: { field: 'item.controlled', op: 'eq', value: true },
          then: [{ action: 'require_field', field: 'data.segundo_escaneo', label: 'Segundo escaneo del controlado', mustMatch: 'item.codes' }],
        },
      };
    },
  },
  {
    id: 'temperatura_al_recibir',
    name: 'Temperatura obligatoria para refrigerados',
    description: 'Al recibir un artículo refrigerado o congelado hay que capturar la temperatura.',
    niche: 'Alimentos, farmacia (cadena de frío)',
    hook: 'receive.validate',
    params: [],
    build() {
      return {
        priority: 20,
        definition: {
          when: { field: 'item.temperature_class', op: 'in', value: ['refrigerated', 'frozen'] },
          then: [{ action: 'require_field', field: 'input.temperatureC', label: 'Temperatura del producto (°C)' }],
        },
      };
    },
  },
  {
    id: 'pesado_niveles_bajos',
    name: 'Lo pesado se acomoda abajo',
    description: 'Los artículos de más de N kg por unidad se acomodan de preferencia en niveles bajos y nunca en los altos (ergonomía y seguridad).',
    niche: 'Refacciones, ferretería, bebidas',
    hook: 'putaway.suggest',
    params: [
      { key: 'weightKg', label: 'Peso por unidad (kg)', type: 'number', default: 20 },
      { key: 'lowLevels', label: 'Niveles preferidos', type: 'list', default: ['1', '2'] },
      { key: 'highLevels', label: 'Niveles prohibidos', type: 'list', default: ['4', '5', '6'] },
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
    name: 'Tareas de un cliente urgente primero',
    description: 'Las tareas de surtido de los pedidos de un cliente toman prioridad alta.',
    niche: 'E-commerce 3PL',
    hook: 'task.assign',
    params: [
      { key: 'customerCode', label: 'Código del cliente', type: 'string', default: 'CLIENTE' },
      { key: 'priority', label: 'Prioridad (1 urgente)', type: 'number', default: 5 },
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
    name: 'Controlados solo los trabaja un rol',
    description: 'Las tareas con artículos controlados solo las toma alguien con el rol indicado (por ejemplo el responsable sanitario).',
    niche: 'Farmacia',
    hook: 'task.assign',
    params: [{ key: 'role', label: 'Rol', type: 'string', default: 'supervisor' }],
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
    name: 'Ajustes fuera de horario piden aprobación',
    description: 'Un ajuste hecho de noche (fuera del horario indicado) necesita aprobación de otra persona.',
    niche: 'Todos',
    hook: 'adjust.validate',
    params: [
      { key: 'fromHour', label: 'Hora de entrada (0-23)', type: 'number', default: 7 },
      { key: 'toHour', label: 'Hora de salida (0-23)', type: 'number', default: 21 },
    ],
    build(p) {
      return {
        priority: 50,
        definition: {
          when: { any: [{ field: 'time.hour', op: 'lt', value: n(p.fromHour, 7) }, { field: 'time.hour', op: 'gte', value: n(p.toHour, 21) }] },
          then: [{ action: 'require_approval', message: 'Ajuste fuera del horario de operación: necesita aprobación.' }],
        },
      };
    },
  },
];

export function findTemplate(id: string): RuleTemplate | undefined {
  return RULE_TEMPLATES.find((t) => t.id === id);
}
