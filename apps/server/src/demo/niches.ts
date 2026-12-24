// Datos de demostración para cinco tipos de almacén. Son inventados: no
// corresponden a ninguna empresa real.
//
// Los usan demo/seed.ts (pnpm db:seed) para sembrar artículos por almacén y
// demo/simulate.ts (pnpm simulate) para generar operación de ejemplo.
//
// Normas de seguridad por ubicación: de fábrica vienen apagadas
// (core/location-safety.ts); la demo las enciende con los valores
// conservadores del manual de administración (sección 2.11). Por eso cada
// artículo trae su peso y medidas de pieza, y los racks de "rack alto" traen
// la placa del fabricante.
export interface NicheItem {
  sku: string; description: string; cls?: string; lot?: boolean; expiry?: boolean; serial?: boolean;
  shelfDays?: number;    // vida útil al recibir (para inventar caducidades)
  caseQty?: number;      // piezas por caja (unidad CJA)
  demand: number;        // piezas que se piden en promedio por pedido
  weightKg: number;      // peso de una pieza (lo usan las normas de pesados y la carga del rack)
  dims: [number, number, number]; // largo, ancho y alto de una pieza en cm (para revisar que quepa)
  initialQty?: number;   // piezas por ubicación en el inventario inicial (si no, se calcula por demanda)
  receiveQty?: number;   // piezas por línea al recibir en la simulación (si no, caseQty o 10)
}

/** Datos de placa de un rack de la demo (se capturan con rack.create, como lo haría un administrador). */
export interface RackPlate {
  heightCm: number; widthCm: number; depthCm: number;
  levelLoadsKg: number[];  // carga por par de largueros, de abajo hacia arriba
  frameLoadKg: number;     // carga de un marco
}

export interface Niche {
  code: string; name: string; ownerCode: string; ownerName: string;
  zones: {
    code: string; name: string; kind: string; role?: string; aisles: string[]; racks: number; levels: number; positions: number;
    /** Si la zona es de rack con placa: se da de alta cada bahía y se captura su placa y el montacargas que la trabaja. */
    rack?: RackPlate;
  }[];
  classes?: { code: string; name: string; settings?: Record<string, unknown> }[];
  settings?: Record<string, unknown>;
  items: NicheItem[];
  customers: string[];
  extraOwners?: { code: string; name: string }[];
}

/**
 * Normas de seguridad que la demo enciende para toda la organización
 * (manual de administración, 2.11 "Cómo activar una norma conservadora"):
 *   - pesado = 23 kg o más por pieza (constante de carga de NIOSH);
 *   - lo pesado va del nivel 2 hacia abajo. En los racks de la demo el nivel 2
 *     empieza a 150 cm del piso, que es la otra forma de decirlo (150 cm); se
 *     usa el nivel porque los anaqueles de la demo no tienen altura capturada;
 *   - ninguna tarima pasa de 180 cm con todo y la tarima vacía.
 */
export const NORMAS_SEGURIDAD_DEMO: Record<string, unknown> = {
  'location.heavy_item_kg': 23,
  'location.heavy_max_level': 2,
  'location.max_load_height_cm': 180,
};

/**
 * Placa de capacidad residual de un montacargas retráctil típico de 1.6 t
 * (el ejemplo del manual): carga completa hasta 4.5 m de altura de la base y
 * menos conforme sube el mástil, porque se flexiona y la estabilidad baja.
 * Arriba del último tramo vale el último. Se pone en las zonas de rack.
 */
export const MONTACARGAS_DEMO = [
  { upToCm: 450, maxKg: 1600 }, { upToCm: 800, maxKg: 1200 }, { upToCm: 1050, maxKg: 900 },
];

/**
 * Rack selectivo de la demo: bahía de 2.70 m (dos tarimas por nivel), 1.10 m
 * de fondo y 4.50 m de alto con 3 niveles (bases a 0, 150 y 300 cm). Carga por
 * nivel de la placa: 2,000 kg abajo y en medio, 1,500 kg arriba; 5,500 kg por
 * marco. Son datos de ejemplo, no de una marca real.
 */
const RACK_SELECTIVO_DEMO: RackPlate = { heightCm: 450, widthCm: 270, depthCm: 110, levelLoadsKg: [2000, 2000, 1500], frameLoadKg: 5500 };

export const NICHES: Niche[] = [
  {
    code: 'REF', name: 'Refacciones automotrices', ownerCode: 'REF', ownerName: 'Refaccionaria Demo',
    zones: [
      { code: 'PICK', name: 'Surtido', kind: 'pick', role: 'pick', aisles: ['A'], racks: 4, levels: 2, positions: 2 },
      { code: 'STO', name: 'Rack alto', kind: 'storage', aisles: ['B', 'C'], racks: 3, levels: 3, positions: 2, rack: RACK_SELECTIVO_DEMO },
    ],
    settings: { 'outbound.allocation_strategy': 'FIFO' },
    items: [
      { sku: 'REF-BALATA-D', description: 'Balata delantera', caseQty: 10, demand: 4, weightKg: 1.4, dims: [17, 12, 7] },
      { sku: 'REF-FILTRO-AC', description: 'Filtro de aceite', caseQty: 24, demand: 6, weightKg: 0.4, dims: [10, 10, 12] },
      { sku: 'REF-BUJIA', description: 'Bujía de iridio', caseQty: 50, demand: 8, weightKg: 0.06, dims: [10, 3, 3] },
      { sku: 'REF-ALTERNADOR', description: 'Alternador 90A', serial: true, demand: 1, weightKg: 6.5, dims: [25, 20, 20] },
      { sku: 'REF-AMORT', description: 'Amortiguador trasero', caseQty: 2, demand: 2, weightKg: 2.8, dims: [55, 10, 10] },
      // Pesado (45 kg): las normas de la demo lo dejan del nivel 2 hacia abajo.
      { sku: 'REF-TAMBOR-CAM', description: 'Tambor de freno trasero de camión', demand: 1, weightKg: 45, dims: [42, 42, 25], initialQty: 6, receiveQty: 2 },
    ],
    customers: ['Taller Norte', 'Taller Sur', 'Flotilla Centro'],
  },
  {
    code: 'ALI', name: 'Alimentos con caducidad', ownerCode: 'ALI', ownerName: 'Distribuidora de Alimentos Demo',
    zones: [
      { code: 'FRIO', name: 'Cámara fría', kind: 'cold', aisles: ['F'], racks: 3, levels: 2, positions: 2 },
      { code: 'SECO', name: 'Seco', kind: 'storage', aisles: ['S'], racks: 4, levels: 3, positions: 2, rack: RACK_SELECTIVO_DEMO },
    ],
    settings: { 'outbound.allocation_strategy': 'FEFO', 'outbound.min_remaining_shelf_life_days': 5 },
    classes: [{ code: 'REFRIG', name: 'Refrigerados', settings: { 'inbound.require_temperature': true, 'inbound.putaway_zone_codes': ['FRIO'] } }],
    items: [
      { sku: 'ALI-YOG-1L', description: 'Yogur natural 1 L', cls: 'REFRIG', lot: true, expiry: true, shelfDays: 30, caseQty: 12, demand: 12, weightKg: 1.05, dims: [9, 9, 20] },
      { sku: 'ALI-QUESO', description: 'Queso fresco 400 g', cls: 'REFRIG', lot: true, expiry: true, shelfDays: 20, caseQty: 10, demand: 8, weightKg: 0.42, dims: [12, 12, 6] },
      { sku: 'ALI-ARROZ-1K', description: 'Arroz 1 kg', lot: true, expiry: true, shelfDays: 365, caseQty: 20, demand: 20, weightKg: 1, dims: [20, 12, 5] },
      { sku: 'ALI-ATUN', description: 'Atún en lata', lot: true, expiry: true, shelfDays: 720, caseQty: 48, demand: 24, weightKg: 0.17, dims: [9, 9, 4] },
      // Pesado (50 kg por saco): el acomodo lo manda abajo y no se acepta en el nivel 3 (ver capturas normas-seguridad-*).
      { sku: 'ALI-AZUCAR-50K', description: 'Azúcar estándar, saco de 50 kg', lot: true, expiry: true, shelfDays: 730, demand: 1, weightKg: 50, dims: [90, 50, 15], initialQty: 8, receiveQty: 2 },
    ],
    customers: ['Tienda La Esquina', 'Cafetería Central', 'Comedor Industrial'],
  },
  {
    code: 'ECO', name: 'E-commerce 3PL', ownerCode: 'MARCA1', ownerName: 'Marca de ropa Demo',
    extraOwners: [{ code: 'MARCA2', name: 'Marca de accesorios Demo' }],
    zones: [
      { code: 'PICK', name: 'Surtido rápido', kind: 'pick', role: 'pick', aisles: ['P'], racks: 5, levels: 3, positions: 2 },
      { code: 'STO', name: 'Reserva', kind: 'storage', aisles: ['R'], racks: 4, levels: 3, positions: 2 },
    ],
    settings: { 'outbound.require_packing': true },
    items: [
      { sku: 'ECO-PLAYERA-M', description: 'Playera algodón M', caseQty: 20, demand: 1, weightKg: 0.18, dims: [30, 25, 2] },
      { sku: 'ECO-PLAYERA-G', description: 'Playera algodón G', caseQty: 20, demand: 1, weightKg: 0.2, dims: [32, 26, 2] },
      { sku: 'ECO-SUDADERA', description: 'Sudadera con capucha', caseQty: 10, demand: 1, weightKg: 0.6, dims: [35, 30, 6] },
      { sku: 'ECO-GORRA', description: 'Gorra bordada', caseQty: 25, demand: 2, weightKg: 0.12, dims: [25, 18, 12] },
    ],
    customers: ['Cliente en línea'],
  },
  {
    code: 'MIX', name: 'Tienda mixta (perecederos y abarrotes)', ownerCode: 'MIX', ownerName: 'Minisúper Demo',
    zones: [
      { code: 'FRIO', name: 'Refrigeración', kind: 'cold', aisles: ['F'], racks: 2, levels: 2, positions: 2 },
      { code: 'ABA', name: 'Abarrotes', kind: 'storage', aisles: ['A'], racks: 4, levels: 3, positions: 2 },
    ],
    // Configuración multinivel: la organización usa FIFO, pero los perecederos usan FEFO con vida mínima.
    settings: { 'outbound.allocation_strategy': 'FIFO' },
    classes: [
      { code: 'PEREC', name: 'Perecederos', settings: { 'outbound.allocation_strategy': 'FEFO', 'outbound.min_remaining_shelf_life_days': 3, 'inbound.putaway_zone_codes': ['FRIO'] } },
      { code: 'ABARR', name: 'Abarrotes' },
    ],
    items: [
      { sku: 'MIX-LECHE', description: 'Leche entera 1 L', cls: 'PEREC', lot: true, expiry: true, shelfDays: 15, caseQty: 12, demand: 12, weightKg: 1.03, dims: [10, 6, 20] },
      { sku: 'MIX-PAN', description: 'Pan de caja', cls: 'PEREC', lot: true, expiry: true, shelfDays: 7, caseQty: 10, demand: 6, weightKg: 0.68, dims: [33, 12, 12] },
      { sku: 'MIX-FRIJOL', description: 'Frijol 1 kg', cls: 'ABARR', caseQty: 20, demand: 10, weightKg: 1, dims: [20, 12, 6] },
      { sku: 'MIX-JABON', description: 'Jabón de barra', cls: 'ABARR', caseQty: 50, demand: 12, weightKg: 0.15, dims: [9, 6, 3] },
    ],
    customers: ['Sucursal 1', 'Sucursal 2'],
  },
  {
    code: 'FAR', name: 'Farmacia', ownerCode: 'FAR', ownerName: 'Farmacia Demo',
    zones: [
      { code: 'CTRL', name: 'Controlados', kind: 'controlled', aisles: ['K'], racks: 2, levels: 2, positions: 2 },
      { code: 'GEN', name: 'General', kind: 'storage', aisles: ['G'], racks: 4, levels: 3, positions: 2 },
    ],
    // Todo lo recibido entra a cuarentena hasta que calidad lo libere.
    settings: { 'outbound.allocation_strategy': 'FEFO', 'outbound.min_remaining_shelf_life_days': 90, 'inbound.receive_to_quarantine': true },
    items: [
      { sku: 'FAR-PARACET', description: 'Paracetamol 500 mg 20 tabletas', lot: true, expiry: true, shelfDays: 730, caseQty: 100, demand: 20, weightKg: 0.03, dims: [10, 5, 2] },
      { sku: 'FAR-AMOX', description: 'Amoxicilina 500 mg 12 cápsulas', lot: true, expiry: true, shelfDays: 540, caseQty: 50, demand: 10, weightKg: 0.02, dims: [9, 5, 2] },
      { sku: 'FAR-SUERO', description: 'Suero oral 500 ml', lot: true, expiry: true, shelfDays: 365, caseQty: 24, demand: 12, weightKg: 0.53, dims: [8, 8, 20] },
    ],
    customers: ['Farmacia Sucursal A', 'Clínica B'],
  },
];
