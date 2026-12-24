// Lista de reglas de inventory.move y cómo las atiende el camino rápido en SQL.
//
// El camino rápido (core/mover-rapido.ts y la función wms.mover_rapido de la
// migración 200) registra el movimiento común en una sola llamada a la base.
// El riesgo es que alguien agregue o cambie una validación en el camino de
// TypeScript y el camino rápido se la salte sin que nadie lo note. Por eso:
//
//   * REGLAS_MOVER dice, para cada validación que corre al mover, quién la
//     atiende en el camino rápido.
//   * FUNCIONES_VIGILADAS guarda una "huella" del código de cada función que
//     valida al mover. La prueba test/mover-guardia.test.ts la recalcula: si
//     cambias una de esas funciones (o agregas una validación nueva que se
//     llame desde ellas), la prueba falla hasta que la revises aquí.
//
// CÓMO AGREGAR O CAMBIAR UNA REGLA (paso a paso):
//   1. Haz tu cambio en TypeScript (applyMovement, location-rules, etc.).
//   2. Corre la prueba: cd apps/server && pnpm exec vitest run test/mover-guardia.test.ts
//      Te dirá qué función cambió y su huella nueva.
//   3. Decide cómo la atiende el camino rápido:
//      - Lo más sencillo y siempre correcto: que mande ese caso al camino
//        normal. Agrega la condición a wms.mover_rapido_hechos /
//        wms.mover_rapido_motivo en una migración NUEVA (CREATE OR REPLACE,
//        copiando la función de la migración 200) con un motivo propio, y
//        declara la regla aquí con manejo 'camino_normal' y ese motivo.
//      - Si la regla no puede dispararse al mover (por ejemplo, solo aplica
//        al recibir), declárala con manejo 'no_aplica' y explica por qué.
//      - Solo si sabes exactamente lo que haces: reprodúcela en SQL y usa
//        manejo 'sql'.
//   4. Copia la huella nueva en FUNCIONES_VIGILADAS.
//   5. Agrega un caso a test/mover-paridad.test.ts que dispare la regla y
//      corre las dos pruebas.
//
// Ver también docs/adr/0009-rust-rutas-calientes.md y el manual técnico
// (sección "Rendimiento").

/**
 * Cómo atiende el camino rápido una regla:
 *   sql            la función SQL revisa la misma condición: si se cumple sigue
 *                  rápido; si no, manda el caso al camino normal (que da el error).
 *   camino_normal  si la regla podría aplicar, se manda el caso al camino normal
 *                  sin evaluarla (más lento pero siempre igual).
 *   bus            la revisa el bus antes del handler, para los dos caminos.
 *   base           la revisa un trigger de la base, para los dos caminos.
 *   no_aplica      no puede dispararse en inventory.move (se explica por qué).
 */
export type ManejoRapido = 'sql' | 'camino_normal' | 'bus' | 'base' | 'no_aplica';

export interface ReglaMover {
  /** Nombre corto. Si la regla devuelve { rule: '...' }, es ese mismo código. */
  id: string;
  /** Función donde vive (debe estar en FUNCIONES_VIGILADAS) o 'camino rápido'. */
  donde: string;
  manejo: ManejoRapido;
  /** Motivo que devuelve la función SQL o la revisión en memoria (manejo sql o camino_normal). */
  motivo?: string;
  /** Para 'no_aplica', 'bus' y 'base': por qué. */
  porque?: string;
}

export const REGLAS_MOVER: ReglaMover[] = [
  // --- Del propio camino rápido (core/mover-rapido.ts y la función SQL) ---
  { id: 'interruptor', donde: 'camino rápido', manejo: 'camino_normal', motivo: 'apagado por configuración' },
  { id: 'ensayo', donde: 'camino rápido', manejo: 'camino_normal', motivo: 'ensayo' },

  // --- Entrada y búsquedas del handler ---
  { id: 'cantidad_positiva', donde: 'applyMovement', manejo: 'bus', porque: 'zod exige qty positiva antes de ejecutar.' },
  { id: 'almacen', donde: 'warehouseByCode', manejo: 'bus', porque: 'el bus resuelve el almacén en scope() antes del handler.' },
  { id: 'alcance_almacen', donde: 'assertScope', manejo: 'bus', porque: 'el bus revisa el almacén en scope(); el dueño se revisa aparte.' },
  { id: 'articulo_por_sku', donde: 'itemByCode', manejo: 'sql', motivo: 'artículo no encontrado por SKU o repetido' },
  { id: 'dueno_escaneado', donde: 'ownerByCode', manejo: 'camino_normal', motivo: 'lote, serie o dueño escaneado' },
  { id: 'lote_escaneado', donde: 'resolveStock', manejo: 'camino_normal', motivo: 'lote, serie o dueño escaneado' },
  { id: 'ubicacion', donde: 'locationByCode', manejo: 'sql', motivo: 'ubicación' },
  { id: 'misma_ubicacion', donde: 'inventory.move#handler', manejo: 'sql', motivo: 'misma ubicación' },

  // --- applyMovement (core/inventory.ts) ---
  { id: 'control_por_lote', donde: 'applyMovement', manejo: 'camino_normal', motivo: 'lote o serie' },
  { id: 'control_por_serie', donde: 'applyMovement', manejo: 'camino_normal', motivo: 'lote o serie' },
  { id: 'serie_duplicada', donde: 'applyMovement', manejo: 'camino_normal', motivo: 'lote o serie' },
  { id: 'lote_del_articulo', donde: 'applyMovement', manejo: 'camino_normal', motivo: 'lote, serie o dueño escaneado' },
  { id: 'destino_archivado', donde: 'applyMovement', manejo: 'sql', motivo: 'ubicación' },
  { id: 'almacenes_distintos', donde: 'applyMovement', manejo: 'no_aplica', porque: 'origen y destino se buscan en el mismo almacén.' },
  { id: 'alcance_dueno', donde: 'assertOwnerInScope', manejo: 'sql', motivo: 'alcance de dueño' },
  { id: 'duenos_por_ubicacion', donde: 'assertLocationAcceptsOwner', manejo: 'camino_normal', motivo: 'dueños por ubicación' },
  { id: 'bloqueo', donde: 'assertLocksAllow', manejo: 'camino_normal', motivo: 'bloqueo' },
  { id: 'saldo', donde: 'applyMovement', manejo: 'sql', motivo: 'saldo' },
  { id: 'catch_weight_missing', donde: 'assertCatchWeight', manejo: 'no_aplica', porque: 'solo al recibir o surtir; mover no captura peso.' },
  { id: 'catch_weight', donde: 'assertCatchWeight', manejo: 'no_aplica', porque: 'mover no captura peso real.' },
  { id: 'catch_weight_tolerance', donde: 'assertCatchWeight', manejo: 'no_aplica', porque: 'mover no captura peso real.' },
  { id: 'inbound_shelf_life', donde: 'assertInboundShelfLife', manejo: 'no_aplica', porque: 'solo al recibir con lote.' },
  { id: 'reglas_propias', donde: 'applyLocationRules', manejo: 'camino_normal', motivo: 'reglas propias' },
  { id: 'lpn', donde: 'applyMovement', manejo: 'no_aplica', porque: 'inventory.move no manda LPN de destino (assertLpnAccepts no corre).' },
  { id: 'inventario_fisico_congelado', donde: 'applyMovement', manejo: 'base', porque: 'el trigger count_freeze (migración 070) revisa cada movimiento, venga de donde venga.' },

  // --- Reglas de destino (destinationViolation, core/location-rules.ts) ---
  { id: 'temperature', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'temperatura' },
  { id: 'controlled', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'peligroso o controlado' },
  { id: 'hazmat_location', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'peligroso o controlado' },
  { id: 'hazmat_segregation', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'peligroso o controlado' },
  { id: 'divided', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'compartimentos o slot' },
  { id: 'group_denied', donde: 'orgHasGroupRules', manejo: 'camino_normal', motivo: 'grupos de almacenamiento' },
  { id: 'group_only', donde: 'orgHasGroupRules', manejo: 'camino_normal', motivo: 'grupos de almacenamiento' },
  { id: 'group_below', donde: 'orgHasGroupRules', manejo: 'camino_normal', motivo: 'grupos de almacenamiento' },
  // Normas de seguridad por ubicación (safetyViolation, core/location-safety.ts; migración 280).
  // heavy_height también usa la altura del nivel en el rack: esas ubicaciones tienen rack y van por 'capacidad física'.
  { id: 'heavy_height', donde: 'safetyViolation', manejo: 'camino_normal', motivo: 'altura' },
  { id: 'heavy_level', donde: 'safetyViolation', manejo: 'camino_normal', motivo: 'normas de seguridad por ubicación' },
  { id: 'load_height', donde: 'safetyViolation', manejo: 'camino_normal', motivo: 'normas de seguridad por ubicación' },
  { id: 'unit_weight_height', donde: 'safetyViolation', manejo: 'camino_normal', motivo: 'normas de seguridad por ubicación' },
  { id: 'safety_data_missing', donde: 'safetyViolation', manejo: 'camino_normal', motivo: 'normas de seguridad por ubicación' },
  { id: 'fit_dimensions', donde: 'safetyViolation', manejo: 'camino_normal', motivo: 'capacidad física' },
  { id: 'excepcion_de_seguridad', donde: 'settleDestinationViolation', manejo: 'no_aplica', porque: 'solo corre cuando una regla de destino ya rechazó, y eso solo pasa en el camino normal.' },
  { id: 'slot', donde: 'destinationViolation', manejo: 'sql', motivo: 'compartimentos o slot' },
  { id: 'mixed_items', donde: 'destinationViolation', manejo: 'sql', motivo: 'mezcla de artículos' },
  { id: 'mixed_lots', donde: 'destinationViolation', manejo: 'sql', motivo: 'mezcla de lotes' },
  { id: 'mixed_owners', donde: 'destinationViolation', manejo: 'sql', motivo: 'mezcla de dueños' },
  { id: 'mixed_expiry', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'mezcla de caducidades' },
  { id: 'capacity_units', donde: 'destinationViolation', manejo: 'sql', motivo: 'capacidad en unidades' },
  { id: 'capacity_weight', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'capacidad física' },
  { id: 'capacity_volume', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'capacidad física' },
  { id: 'capacity_uom', donde: 'destinationViolation', manejo: 'camino_normal', motivo: 'capacidad física' },
  { id: 'rack_level_load', donde: 'rackLoadViolation', manejo: 'camino_normal', motivo: 'capacidad física' },
  { id: 'rack_bay_load', donde: 'rackLoadViolation', manejo: 'camino_normal', motivo: 'capacidad física' },
  { id: 'reglas_de_destino_en_codigo', donde: 'customDestinationRules', manejo: 'camino_normal', motivo: 'reglas de destino en código' },
];

/**
 * Funciones que validan al mover, con la huella de su código (sin
 * comentarios ni espacios). Si cambias una, la prueba de la guardia te da la
 * huella nueva para copiarla aquí, DESPUÉS de revisar REGLAS_MOVER y la función SQL.
 * funcion: nombre de la función, o 'inventory.move#handler' para el handler del comando.
 */
export interface FuncionVigilada { archivo: string; funcion: string; huella: string }

export const FUNCIONES_VIGILADAS: FuncionVigilada[] = [
  { archivo: 'src/modules/inventory.ts', funcion: 'inventory.move#handler', huella: '6c59d965ec20f908' },
  { archivo: 'src/modules/inventory.ts', funcion: 'resolveStock', huella: 'c71ecc0569c3fbbf' },
  { archivo: 'src/modules/lookup.ts', funcion: 'warehouseByCode', huella: 'a2ea093496642382' },
  { archivo: 'src/modules/lookup.ts', funcion: 'itemByCode', huella: 'e72e01888337fa2d' },
  { archivo: 'src/modules/lookup.ts', funcion: 'locationByCode', huella: '9235602e941671ca' },
  { archivo: 'src/modules/lookup.ts', funcion: 'ownerByCode', huella: '0cdcc9fb5c558b9b' },
  { archivo: 'src/core/inventory.ts', funcion: 'applyMovement', huella: '89f1f55322eb57eb' },
  { archivo: 'src/core/inventory.ts', funcion: 'getItem', huella: 'd03d0763d8b5a2ef' },
  { archivo: 'src/core/inventory.ts', funcion: 'findLocation', huella: '86711f2a03dd95b2' },
  { archivo: 'src/core/location-rules.ts', funcion: 'activeLocks', huella: '19cad1798b464eb0' },
  { archivo: 'src/core/location-rules.ts', funcion: 'assertLocksAllow', huella: 'f4ec1bbee98c6b98' },
  { archivo: 'src/core/location-rules.ts', funcion: 'destinationViolation', huella: '0c922ebfbaa8b27a' },
  { archivo: 'src/core/location-rules.ts', funcion: 'customDestinationRules', huella: 'a334277ba3e77afa' },
  { archivo: 'src/core/location-rules.ts', funcion: 'rackLoadViolation', huella: 'e8decd4dc7734b12' },
  { archivo: 'src/core/location-safety.ts', funcion: 'safetyViolation', huella: 'e01dee1ae0f5d0d3' },
  { archivo: 'src/core/safety-exceptions.ts', funcion: 'settleDestinationViolation', huella: 'bf773bd26b1a4959' },
  { archivo: 'src/core/location-rules.ts', funcion: 'assertCatchWeight', huella: '267e37e2c2a939f7' },
  { archivo: 'src/core/location-rules.ts', funcion: 'assertInboundShelfLife', huella: 'e4e3f45df98c01b6' },
  { archivo: 'src/core/owner-scope.ts', funcion: 'assertOwnerInScope', huella: 'd81db74434200514' },
  { archivo: 'src/core/owner-scope.ts', funcion: 'assertLocationAcceptsOwner', huella: '7cd663e9c462ee95' },
  { archivo: 'src/core/authz.ts', funcion: 'assertScope', huella: '5e49ffbf8f2e2a87' },
  { archivo: 'src/core/custom-rules.ts', funcion: 'applyLocationRules', huella: 'c85b5da997640f30' },
  { archivo: 'src/core/custom-rules.ts', funcion: 'enforceValidation', huella: '76880fe8d6f1ad90' },
  { archivo: 'src/core/custom-rules.ts', funcion: 'loadRules', huella: 'a767de054931bebb' },
  { archivo: 'src/core/storage-groups.ts', funcion: 'orgHasGroupRules', huella: 'a2e075017984a066' },
];

/**
 * Llamadas con nombre de validación (assert…, …Violation, …Rules, etc.) que
 * aparecen dentro de las funciones vigiladas pero que NO hace falta vigilar,
 * con la razón. Una validación nueva que no esté vigilada ni aquí hace fallar
 * la guardia.
 */
export const LLAMADAS_SIN_VIGILAR: { funcion: string; porque: string }[] = [
  { funcion: 'preloadRules', porque: 'solo empieza a leer las reglas propias; no valida.' },
  { funcion: 'storageGroupViolation', porque: 'solo corre si orgHasGroupRules dice que hay grupos, y con grupos el camino rápido se va al normal.' },
  { funcion: 'assertLpnAccepts', porque: 'solo corre con LPN de destino y inventory.move no lo manda (el handler está vigilado).' },
  { funcion: 'ensureLot', porque: 'inventory.move no crea lotes (resolveStock sin createLot) y con lote el camino rápido se va al normal.' },
  { funcion: 'allRules', porque: 'es la lectura de reglas que usa loadRules (vigilada); el camino rápido usa esa misma lectura.' },
  { funcion: 'evaluateValidation', porque: 'solo corre si hay reglas propias, y con reglas el camino rápido se va al normal.' },
];
