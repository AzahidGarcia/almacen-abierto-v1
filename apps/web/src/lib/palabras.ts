// Palabras que llegan como datos y se pintan solas en las tablas: nombres de
// columna y estados. En español se ven como siempre (el nombre del dato con
// espacios en lugar de guiones bajos); en los demás idiomas salen del catálogo.
//
// Si agregas una columna o un estado nuevo, súmalo aquí para que se pueda
// traducir. Si se te olvida no se rompe nada: se ve el nombre del dato.
import { marcas, t } from './i18n';

export const COLUMNAS = marcas([
  'abc', 'abs value', 'abs variance', 'action', 'actor name', 'after', 'aisle', 'allocated', 'almacén', 'appointment', 'assigned name', 'at', 'attempt',
  'attempts', 'author', 'authorized', 'bay', 'before', 'blind', 'bom version', 'by', 'cajas', 'capacity m3', 'carrier', 'category', 'children',
  'classes', 'code', 'command', 'command name', 'compartido', 'components', 'condition', 'conexión', 'containers expected', 'containers loaded',
  'control voz', 'count', 'counted by name', 'counted qty', 'created at', 'created by name', 'customer name', 'código', 'dailyForecast', 'damaged',
  'departure from', 'description', 'detail', 'detentionMinutes', 'directMinutes', 'dock', 'done qty', 'due', 'dwellMinutes', 'earnedMinutes',
  'ended at', 'endpoint', 'entity', 'entity id', 'error', 'errors 7d', 'estado', 'event', 'event type', 'events 7d', 'every days', 'evidence ref',
  'exclusions', 'expires at', 'expiry date', 'families', 'finished at', 'first seen at', 'flags', 'from location', 'from lpn', 'from warehouse',
  'frozen', 'fuente', 'granted by', 'groups', 'grp', 'held', 'held qty', 'historyAvg', 'hold reason', 'hook', 'id', 'impact', 'in transit',
  'indirectMinutes', 'input', 'instructions', 'is sscc', 'item', 'items', 'key', 'kind', 'kit sku', 'label', 'last counted', 'last error',
  'last seen at', 'layer', 'level', 'line no', 'live', 'load number', 'load reference', 'load state', 'location', 'location code', 'locations',
  'locked', 'locks', 'lost', 'lot code', 'lpn', 'max units', 'max uses', 'max weight kg', 'message', 'message type', 'method', 'minutes',
  'movement type', 'ms', 'name', 'next due', 'nombre', 'note', 'number', 'obligatorio', 'occupied', 'occurred at', 'order number', 'orders', 'origen',
  'outcome', 'over', 'overdue days', 'owner', 'owner code', 'parent', 'parent code', 'payload', 'pending', 'pending inspection', 'pending review',
  'performancePct', 'person', 'pick sequence', 'picked', 'place', 'placed at', 'placed by name', 'plan name', 'position', 'positions', 'positions pct',
  'preferred zone codes', 'priority', 'published at', 'qty', 'qty done', 'qty planned', 'rastreo', 'reason', 'reason code', 'receipt number',
  'received', 'ref', 'registros', 'reorderPoint', 'requested at', 'requested by name', 'returned', 'reverted from', 'revoked at', 'rma number', 'role',
  'row no', 'rtv number', 'rule', 'rule version', 'safetyStock', 'scanned code', 'scope code', 'scope kind', 'seal current', 'seal number', 'seal seq',
  'sequence', 'serial', 'shift', 'shiftDate', 'shipped', 'sku', 'source', 'started at', 'station', 'status', 'stock status', 'stops', 'strategy',
  'supplier name', 'system qty', 'target command', 'tasks', 'tasks done', 'temperature class', 'tipo', 'to location', 'to lpn', 'to warehouse',
  'tracking number', 'trailer number', 'type code', 'units', 'used count', 'used m3', 'username', 'users', 'usuario', 'valid until', 'valores', 'value',
  'variance', 'variance value', 'vehicle type', 'vendor auth', 'version', 'volume pct', 'weight pct', 'where', 'witness', 'wo number', 'zone code',
  'zone kind', 'zone name', 'última señal',
], 'nombre de columna');

export const ESTADOS = marcas([
  'acked', 'active', 'activo', 'allocated', 'applied', 'applying', 'approved', 'archivado', 'archived', 'arrived', 'assigned', 'available', 'cancelled',
  'claimed', 'closed', 'completed', 'conectado', 'damaged', 'dead', 'delivered', 'departed', 'disabled', 'dismissed', 'done', 'draft', 'duplicate',
  'empty', 'en navegador', 'error', 'executed', 'expired', 'failed', 'held', 'hold', 'in progress', 'in transit', 'in yard', 'inspection', 'invalid',
  'loaded', 'loading', 'matched', 'needs review', 'no show', 'none', 'ok', 'on hold', 'open', 'packed', 'partial', 'partially allocated',
  'partially applied', 'paused', 'pending', 'pending approval', 'pending review', 'picked', 'picking', 'planned', 'processed', 'published',
  'quarantine', 'queued', 'received', 'receiving', 'recount', 'rejected', 'released', 'removed', 'replenishing', 'resolved', 'retired', 'returned',
  'reverted', 'running', 'scheduled', 'sent', 'shipped', 'short', 'sin señal', 'staged', 'testing', 'valid', 'validated', 'validating', 'void',
  'voided', 'waiting',
], 'estado');

/** Nombres de las tablas: los oye el lector de pantalla ("Tabla inventario"). */
export const TABLAS = marcas([
  'acomodo', 'ajustes', 'alertas', 'aprobaciones', 'auditoria', 'bandeja', 'bloqueos', 'calendario-conteo', 'campos', 'cargas', 'caseta', 'citas',
  'cobro', 'conflictos', 'consolidacion', 'datos', 'destrucciones', 'devoluciones-por-inspeccionar', 'diferencias', 'documentos', 'endpoints',
  'equipo-patio', 'equipos', 'estandares', 'eventos', 'exactitud', 'excepciones-seguridad', 'familias', 'filas', 'grupos', 'indirecto', 'inspecciones',
  'inventario', 'listas-de-materiales', 'lotes', 'lpns', 'mapeos', 'mi-rendimiento', 'movimientos-patio', 'olas', 'ordenes-armado', 'origen-grupos',
  'pasillos', 'pedidos', 'personas', 'planes-conteo', 'plantillas-de-ola', 'preferencias', 'productividad', 'pronostico', 'racks', 'rastreo-comandos',
  'rastreo-errores', 'rastreo-eventos', 'rastreo-fallas', 'rastreo-trabajos', 'reabasto', 'recepciones', 'reglas', 'rendimiento', 'reporte',
  'respuesta', 'restricciones', 'retenciones', 'rma', 'rtv', 'simulacion', 'slotting', 'tareas', 'tareas-vas', 'traspasos', 'ubicaciones', 'versiones',
  'vista-previa', 'vista-previa-faltantes', 'vista-previa-zonas', 'webhooks',
], 'nombre de tabla');

const legible = (s: string) => s.replace(/_/g, ' ');
/** from_location → "from location" (o su traducción). */
export const nombreColumna = (c: string) => t(legible(c), undefined, 'nombre de columna');
export const nombreEstado = (v: string) => t(legible(v), undefined, 'estado');
export const nombreTabla = (n: string) => t(n, undefined, 'nombre de tabla');
