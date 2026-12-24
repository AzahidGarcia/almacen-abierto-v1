// Las pantallas que se capturan, en el orden del menú, y cómo saber que cada
// una muestra datos de verdad. Los nombres siguen la convención de los
// manuales: docs/img/<variante>/<tamaño>/<nombre>.png.
//
// - celular: también se captura en celular (en escritorio y tableta van todas).
// - datos: lo que debe aparecer en la pantalla para no considerarla vacía
//   (null = puede estar vacía, por ejemplo un formulario).
// - consulta: la consulta de la API que alimenta esa pantalla. La revisa la
//   preparación (sesiones.setup.ts) antes de abrir el navegador, para que un
//   escenario incompleto falle temprano y con un mensaje claro.

export interface Consulta {
  nombre: string;
  entrada: (almacen: string) => Record<string, unknown>;
  /** Cuántas filas regresó (por omisión, el largo de la lista). */
  filas?: (resultado: any) => number;
}

export interface Pantalla {
  ruta: string;
  nombre: string;
  celular?: boolean;
  datos: string | null;
  consulta?: Consulta;
}

const FILAS = 'main tbody tr';
const hoy = () => new Date().toISOString().slice(0, 10); // como lo pide la pantalla Andenes

export const PANTALLAS: Pantalla[] = [
  { ruta: '/tareas', nombre: 'tareas', celular: true, datos: FILAS, consulta: { nombre: 'view.tasks', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/empaque', nombre: 'empaque', datos: 'main .task-item', consulta: { nombre: 'view.orders', entrada: (w) => ({ warehouseCode: w, status: 'picked' }) } },
  {
    ruta: '/recepcion', nombre: 'recepcion', celular: true, datos: FILAS,
    consulta: { nombre: 'view.receiving_board', entrada: (w) => ({ warehouseCode: w }), filas: (r) => r.receipts.length + r.documents.length },
  },
  { ruta: '/inventario', nombre: 'inventario', celular: true, datos: FILAS, consulta: { nombre: 'view.inventory', entrada: (w) => ({ warehouseCode: w, limit: 100 }) } },
  { ruta: '/contenedores', nombre: 'contenedores', celular: true, datos: FILAS, consulta: { nombre: 'view.lpns', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/control', nombre: 'control', celular: true, datos: FILAS, consulta: { nombre: 'view.count_plans', entrada: (w) => ({ warehouseCode: w, status: 'open' }) } },
  { ruta: '/pedidos', nombre: 'pedidos', celular: true, datos: FILAS, consulta: { nombre: 'view.orders', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/olas', nombre: 'olas', datos: FILAS, consulta: { nombre: 'view.waves', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/andenes', nombre: 'andenes', datos: FILAS, consulta: { nombre: 'view.dock_schedule', entrada: (w) => ({ warehouseCode: w, date: hoy() }) } },
  { ruta: '/cargas', nombre: 'cargas', celular: true, datos: FILAS, consulta: { nombre: 'view.loads', entrada: (w) => ({ warehouseCode: w }) } },
  // El patio se dibuja por áreas (no es tabla).
  { ruta: '/patio', nombre: 'patio', celular: true, datos: 'main details', consulta: { nombre: 'view.yard', entrada: (w) => ({ warehouseCode: w }), filas: (r) => r.areas.length } },
  { ruta: '/devoluciones', nombre: 'devoluciones', datos: FILAS, consulta: { nombre: 'view.rmas', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/trabajo-vas', nombre: 'trabajo-vas', datos: FILAS, consulta: { nombre: 'view.vas_tasks', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/aprobaciones', nombre: 'aprobaciones', celular: true, datos: FILAS, consulta: { nombre: 'view.approvals', entrada: () => ({ status: 'pending' }) } },
  { ruta: '/indicadores', nombre: 'indicadores', celular: true, datos: 'main .kpi' },
  // Cobro: el periodo de la pantalla es "del día 1 a hoy" en UTC; el primer día del mes puede salir vacío.
  { ruta: '/cobro', nombre: 'cobro', datos: null },
  { ruta: '/labor', nombre: 'labor', datos: FILAS, consulta: { nombre: 'view.labor_standards', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/asistente', nombre: 'asistente', datos: null },
  { ruta: '/migracion', nombre: 'migracion', datos: null },
  { ruta: '/integraciones', nombre: 'integraciones', datos: FILAS, consulta: { nombre: 'view.endpoints', entrada: () => ({}) } },
  { ruta: '/ubicaciones', nombre: 'ubicaciones', datos: FILAS, consulta: { nombre: 'view.location_tree', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/reglas', nombre: 'reglas', datos: FILAS, consulta: { nombre: 'view.item_families', entrada: () => ({}) } },
  { ruta: '/reglas-propias', nombre: 'reglas-propias', datos: FILAS, consulta: { nombre: 'view.rules', entrada: () => ({}) } },
  { ruta: '/ajustes', nombre: 'ajustes', datos: FILAS, consulta: { nombre: 'view.settings', entrada: (w) => ({ warehouseCode: w }) } },
  { ruta: '/personalizar', nombre: 'personalizar', datos: null },
  // Diseñador de flujos: la lista de flujos de la pistola siempre tiene los de fábrica.
  { ruta: '/disenador', nombre: 'disenador', datos: 'main nav[aria-label="Flujos"] li' },
  { ruta: '/auditoria', nombre: 'auditoria', datos: FILAS, consulta: { nombre: 'view.audit', entrada: () => ({ limit: 10 }) } },
  { ruta: '/reportes', nombre: 'reportes', datos: FILAS, consulta: { nombre: 'view.reports', entrada: () => ({}) } },
  { ruta: '/roles', nombre: 'roles', datos: FILAS, consulta: { nombre: 'view.roles', entrada: () => ({}) } },
  {
    ruta: '/campos', nombre: 'campos', datos: FILAS,
    consulta: { nombre: 'view.custom_fields', entrada: () => ({ entity: 'item', includeArchived: true }), filas: (r) => r.fields.length },
  },
  { ruta: '/seguridad', nombre: 'seguridad', datos: null },
  { ruta: '/comandos', nombre: 'comandos', datos: null },
  { ruta: '/pendientes', nombre: 'pendientes', datos: null },
  { ruta: '/perfil', nombre: 'perfil', datos: null },
];

/**
 * Botón del menú RF por su título exacto. Hay títulos que empiezan igual
 * ("Mover" y "Mover tarima completa", "Recibir" y "Recibir tarima", "Surtir" y
 * "Surtir a carrito"): buscar solo una palabra abre el flujo equivocado.
 */
export const botonRf = (titulo: string) => new RegExp(`^\\s*${titulo}\\s*$`);

/** Pantallas RF del operador: el botón del menú y el nombre de la captura. */
export const FLUJOS_RF: [RegExp, string][] = [
  [botonRf('Recibir'), 'rf-recibir'], [botonRf('Surtir'), 'rf-surtir'], [botonRf('Contar'), 'rf-contar'], [botonRf('Mover'), 'rf-mover'],
];

/** Temas que se muestran en vista previa (solo en la variante estándar). */
export const TEMAS_VISTA_PREVIA = ['Bosque', 'Océano', 'Arena', 'Noche'];

/**
 * Capturas de las funciones del asistente (chatbot) y del diseñador, en el
 * orden en que se toman (asistente-disenador.capturas.ts). Solo en la
 * variante estándar. El asistente va en los tres tamaños; el diseñador, en
 * escritorio y tableta (es pantalla de administración).
 */
export const CAPTURAS_ASISTENTE = [
  'chatbot-panel', 'chatbot-pregunta', 'chatbot-propuesta', 'chatbot-confirmar', 'chatbot-ejecutado',
  'chatbot-error-traza', 'chatbot-escenarios-descripcion', 'chatbot-escenarios-matriz', 'chatbot-escenarios-produccion',
] as const;

export const CAPTURAS_DISENADOR = [
  // Pestaña "Pistola (RF)".
  'disenador-rf-flujos', 'disenador-rf-diagrama', 'disenador-rf-agregar-paso', 'disenador-rf-mover-pasos', 'disenador-rf-revision',
  'disenador-rf-borrador', 'disenador-rf-publicar', 'disenador-rf-versiones', 'disenador-rf-regresar',
  'disenador-macros', 'disenador-textos',
  // Pestaña "Procesos del sistema".
  'disenador-procesos-lista', 'disenador-procesos-recepcion', 'disenador-procesos-agregar', 'disenador-procesos-revision', 'disenador-procesos-publicar',
] as const;
