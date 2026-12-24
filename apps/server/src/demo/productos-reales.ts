// Catálogo de ejemplo con productos y tarimas REALES, tomados de fichas y
// catálogos públicos (las fuentes están en cada registro y en
// docs/procesos/contenedores.md). Lo usan las pruebas y `pnpm seed:productos`.
//
// Reglas de este archivo:
//  - Se guarda el dato como lo publica la fuente (con su unidad original) y se
//    convierte a cm y kg con las funciones de abajo; así cualquiera puede
//    revisar la conversión.
//  - Si la fuente no trae un dato, queda en null y se dice en `faltantes`.
//    No se inventan medidas.
//  - El peso por pieza que usa el sistema se DERIVA: peso bruto de la caja
//    entre piezas por caja (incluye la parte proporcional del empaque).
//  - Los SKU son internos de la demo; el código del fabricante va en `codigo`.

export const IN_TO_CM = 2.54;
export const LB_TO_KG = 0.45359237;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
export const inToCm = (n: number) => r2(n * IN_TO_CM);
export const lbToKg = (n: number) => r3(n * LB_TO_KG);

export type Nicho = 'bebidas' | 'abarrotes' | 'farmacia' | 'electronica' | 'ropa' | 'refacciones' | 'desechables';

export interface Medida { largo: number; ancho: number; alto: number; unidad: 'in' | 'cm' }
export interface Peso { valor: number; unidad: 'lb' | 'kg' }

export interface ProductoReal {
  sku: string;
  descripcion: string;
  nicho: Nicho;
  codigo: string;               // código del fabricante, UPC, GTIN o NDC según la fuente
  fuente: string;               // URL pública consultada
  pieza?: { medida?: Medida; peso?: Peso };
  inner?: { piezas: number; medida?: Medida; peso?: Peso; gtin?: string };
  caja?: { piezas: number; medida?: Medida; pesoBruto?: Peso; pesoNeto?: Peso; gtin?: string };
  tarima?: { ti?: number; hi?: number; cajas?: number; piezas?: number };
  lote?: boolean;
  caducidad?: boolean;
  vidaUtilDias?: number;
  temperatura?: string;         // lo que dice la ficha, tal cual
  fragil?: boolean;
  notas?: string[];
  faltantes: string[];          // lo que la fuente no publica
}

export const PRODUCTOS_REALES: ProductoReal[] = [
  // ---------------- Abarrotes (fichas de foodservice de Conagra) ----------------
  {
    sku: 'VC-PB-8', descripcion: "Van Camp's Pork and Beans lata 8 oz (24 por caja)", nicho: 'abarrotes', codigo: 'SKU 5200001172',
    fuente: 'https://conagrafoodservice.com/products/van-camps-pork-and-beans',
    caja: { piezas: 24, medida: { largo: 16.125, ancho: 10.938, alto: 3.125, unidad: 'in' }, pesoBruto: { valor: 14.858, unidad: 'lb' }, pesoNeto: { valor: 12, unidad: 'lb' } },
    tarima: { ti: 9, hi: 15 }, lote: true, caducidad: true, vidaUtilDias: 730,
    notas: ['La ficha no dice unidades; el volumen publicado (0.319) cuadra con pulgadas y pies cúbicos (16.125×10.938×3.125 in = 0.319 ft³) y el neto con 24×8 oz = 12 lb.'],
    faltantes: ['medidas y peso de la lata', 'GTIN'],
  },
  {
    sku: 'LC-NOOD-12', descripcion: 'La Choy Chow Mein Noodles bolsa 12 oz (12 por caja)', nicho: 'abarrotes', codigo: 'SKU 4430012169',
    fuente: 'https://www.conagrafoodservice.com/products/la-choy-chow-mein-noodles-0',
    caja: { piezas: 12, medida: { largo: 19.875, ancho: 11.625, alto: 9, unidad: 'in' }, pesoBruto: { valor: 10.068, unidad: 'lb' }, pesoNeto: { valor: 9, unidad: 'lb' } },
    tarima: { ti: 8, hi: 5 }, lote: true, caducidad: true, vidaUtilDias: 120, temperatura: '50-85 °F', fragil: true,
    notas: ['Fideo frito en bolsa: se aplasta. En la demo se marca frágil (decisión de la demo, no de la ficha).'],
    faltantes: ['medidas de la bolsa', 'GTIN'],
  },
  {
    sku: 'SJ-044', descripcion: 'Slim Jim Original stick 0.44 oz (100 por caja según la ficha)', nicho: 'abarrotes', codigo: 'SKU 2620061509',
    fuente: 'https://www.conagrafoodservice.com/products/slim-jim-original-stick-2',
    caja: { piezas: 100, medida: { largo: 14.063, ancho: 8.5, alto: 9.688, unidad: 'in' }, pesoBruto: { valor: 13.895, unidad: 'lb' }, pesoNeto: { valor: 11.684, unidad: 'lb' } },
    tarima: { ti: 14, hi: 4 }, lote: true, caducidad: true, vidaUtilDias: 240, temperatura: '50-85 °F',
    notas: ['Dato del proveedor que NO cuadra: 100 × 0.44 oz = 2.75 lb, pero la ficha dice 11.684 lb netas (≈ 425 piezas). Es el tipo de error de maestro que el sistema debe dejar ver: se carga tal cual y la revisión de peso al cerrar caja lo va a señalar.'],
    faltantes: ['GTIN', 'piezas reales por caja (la ficha parece truncada)'],
  },
  {
    sku: 'AC-HOT-8', descripcion: "Andy Capp's Hot Fries bolsa 8 oz (8 por caja)", nicho: 'abarrotes', codigo: 'SKU 2620023180',
    fuente: 'https://conagrafoodservice.com/products/andy-capp-hot',
    caja: { piezas: 8, medida: { largo: 15.375, ancho: 12.25, alto: 10.625, unidad: 'in' }, pesoBruto: { valor: 4.964, unidad: 'lb' }, pesoNeto: { valor: 4, unidad: 'lb' } },
    tarima: { ti: 10, hi: 4 }, lote: true, caducidad: true, vidaUtilDias: 270, temperatura: '50-85 °F', fragil: true,
    notas: ['Botana en bolsa: caja ligera y voluminosa; en la demo va marcada frágil (va arriba en tarimas mixtas).'],
    faltantes: ['GTIN'],
  },
  {
    sku: 'DH-LEMON-116', descripcion: 'Duncan Hines relleno de limón lata 116 oz (6 por caja)', nicho: 'abarrotes', codigo: 'sin SKU en la página',
    fuente: 'https://conagrafoodservice.com/products/duncan-hines-globe-lemon-filling',
    caja: { piezas: 6, medida: { largo: 18.75, ancho: 12.5, alto: 7.125, unidad: 'in' }, pesoBruto: { valor: 49.8, unidad: 'lb' }, pesoNeto: { valor: 45, unidad: 'lb' } },
    tarima: { ti: 8, hi: 7 }, lote: true, caducidad: true, vidaUtilDias: 730, temperatura: '50-85 °F',
    notas: ['Caja pesada (22.6 kg): en tarimas mixtas va abajo.'],
    faltantes: ['SKU', 'GTIN'],
  },
  // ---------------- Bebidas ----------------
  {
    sku: 'JONES-BL-24', descripcion: 'Jones Soda Berry Lemonade lata 12 oz, caja de 24 (3 × 8)', nicho: 'bebidas', codigo: 'GTIN 50620221208204',
    fuente: 'https://cdn.shopify.com/s/files/1/1088/7276/files/JONES_12ozCanFoodServiceGuide_LR.pdf',
    inner: { piezas: 8 },
    caja: { piezas: 24, medida: { largo: 15.27, ancho: 10.37, alto: 4.84, unidad: 'in' }, pesoBruto: { valor: 21, unidad: 'lb' }, gtin: '50620221208204' },
    tarima: { ti: 10, hi: 10, cajas: 100 }, lote: true, caducidad: true,
    notas: ['La guía da los datos por formato (24 pack) y no por sabor.'],
    faltantes: ['medidas del paquete de 8', 'vida útil'],
  },
  {
    sku: 'JONES-DC-24', descripcion: 'Jones Soda Diet Cola lata 12 oz, caja de 24 (3 × 8)', nicho: 'bebidas', codigo: 'GTIN 50620221213352',
    fuente: 'https://cdn.shopify.com/s/files/1/1088/7276/files/JONES_12ozCanFoodServiceGuide_LR.pdf',
    inner: { piezas: 8 },
    caja: { piezas: 24, medida: { largo: 15.27, ancho: 10.37, alto: 4.84, unidad: 'in' }, pesoBruto: { valor: 21, unidad: 'lb' }, gtin: '50620221213352' },
    tarima: { ti: 10, hi: 10, cajas: 100 }, lote: true, caducidad: true,
    faltantes: ['medidas del paquete de 8', 'vida útil'],
  },
  {
    sku: 'AQF-20-24', descripcion: 'Aquafina agua 20 fl oz, 24 botellas por caja', nicho: 'bebidas', codigo: 'UPC 012000001598, fabricante 96228',
    fuente: 'https://www.imperialbrady.com/catalog/product-detail/aquafina-water-20-floz-24-case-pepsi-96228?id=466802',
    caja: { piezas: 24 }, lote: true, caducidad: true,
    faltantes: ['medidas y peso de la caja', 'TI×HI'],
  },
  // ---------------- Desechables ----------------
  {
    sku: 'PF5-500', descripcion: 'Vaso Frost-Flex PF5 5 oz polipropileno (500 por caja, 20 mangas de 25)', nicho: 'desechables', codigo: 'PF5',
    fuente: 'https://argo.webstaurantstore.com/documents/specsheets/500pf5_pf5_-_product_packaging_specification.pdf',
    inner: { piezas: 25 },
    caja: { piezas: 500, medida: { largo: 12.75, ancho: 10.25, alto: 10.25, unidad: 'in' }, pesoBruto: { valor: 9, unidad: 'lb' }, pesoNeto: { valor: 8, unidad: 'lb' } },
    tarima: { ti: 14, hi: 4, cajas: 56 },
    notas: ['La ficha no dice la unidad de las medidas de la caja; por tamaño solo pueden ser pulgadas (12.75 cm no alcanza para 500 vasos).'],
    faltantes: ['GTIN', 'medidas de la manga'],
  },
  // ---------------- Electrónica (hojas de producto de Philips) ----------------
  {
    sku: 'PH-DLP2620', descripcion: 'Philips cargador USB de pared DLP2620/05 (2 puertos)', nicho: 'electronica', codigo: 'EAN 4895229103702',
    fuente: 'https://www.documents.philips.com/assets/20231119/7f800f1a48284dcf9314b0bf00d8fa98.pdf',
    pieza: { medida: { largo: 19.5, ancho: 10, alto: 3, unidad: 'cm' }, peso: { valor: 0.083, unidad: 'kg' } },
    inner: { piezas: 5, medida: { largo: 25, ancho: 11, alto: 20.5, unidad: 'cm' }, peso: { valor: 0.5, unidad: 'kg' }, gtin: '24895229103706' },
    caja: { piezas: 30, medida: { largo: 52, ancho: 33.6, alto: 22.5, unidad: 'cm' }, pesoBruto: { valor: 4.54, unidad: 'kg' }, gtin: '14895229103709' },
    fragil: true,
    notas: ['Otra hoja del mismo modelo (https://www.documents.philips.com/assets/20231128/ec48f9bb75ab4b5bb97eb0c8010def50.pdf) dice inner de 4 y caja de 24 (42.5×34.5×25.5 cm, 5.142 kg): el empaque cambia por mercado. Un WMS debe permitir el maestro por dueño o región.'],
    faltantes: ['TI×HI'],
  },
  {
    sku: 'PH-DLP2407', descripcion: 'Philips cargador USB de pared DLP2407/37 (2 puertos, 2.4 A)', nicho: 'electronica', codigo: 'UPC 889446009583',
    fuente: 'https://www.documents.philips.com/assets/20231124/4c205ffe57ce4e628520b0c400aa5a72.pdf',
    pieza: { medida: { largo: 18.44, ancho: 9.53, alto: 3.81, unidad: 'cm' }, peso: { valor: 0.06, unidad: 'kg' } },
    inner: { piezas: 2, medida: { largo: 19.3, ancho: 10.67, alto: 8.38, unidad: 'cm' }, peso: { valor: 0.17, unidad: 'kg' }, gtin: '20889446009587' },
    caja: { piezas: 8, medida: { largo: 34.8, ancho: 21.34, alto: 13.46, unidad: 'cm' }, pesoBruto: { valor: 0.85, unidad: 'kg' }, gtin: '10889446009580' },
    fragil: true,
    faltantes: ['TI×HI'],
  },
  {
    sku: 'PH-DLP1352', descripcion: 'Philips cargador USB de pared DLP1352NB/94', nicho: 'electronica', codigo: 'EAN 4895229111714',
    fuente: 'https://www.documents.philips.com/assets/20231203/30706ac5db1042c0a1a1b0cd00a8ae97.pdf',
    pieza: { medida: { largo: 17.5, ancho: 9.5, alto: 3.5, unidad: 'cm' } },
    inner: { piezas: 6, gtin: '24895229111718' },
    caja: { piezas: 36, gtin: '14895229111711' },
    faltantes: ['peso de la pieza', 'medidas y peso del inner y de la caja', 'TI×HI'],
  },
  // ---------------- Farmacia e insumos médicos ----------------
  {
    sku: 'TYL-500-100', descripcion: 'Tylenol Extra Strength paracetamol 500 mg, caja de 100 cápsulas (48 por caja de embarque)', nicho: 'farmacia',
    codigo: 'NDC 50580044909', fuente: 'https://mms.mckesson.com/product/701519/Kenvue-Brands-LLC-304490900',
    caja: { piezas: 48 }, lote: true, caducidad: true, temperatura: 'Almacenar entre 20 y 25 °C',
    notas: ['El distribuidor surte con al menos 180 días de vida restante: es la regla de vida útil mínima al embarcar.', 'La unidad de venta (pieza) es la caja de 100 cápsulas.'],
    faltantes: ['medidas y peso de la pieza y de la caja de embarque', 'TI×HI'],
  },
  {
    sku: 'GLV-NIT-M', descripcion: 'Guantes de nitrilo para examen talla M, caja de 100 (10 cajas por caja de embarque)', nicho: 'farmacia',
    codigo: 'Fabricante MND202', fuente: 'https://www.imperialbrady.com/catalog/product-detail/dextrafit3g-examination-gloves-medium-med-blue-nitrile-powder-free-100-count-box-10-box-case-elara-MND202?id=93901',
    caja: { piezas: 10 }, lote: true,
    notas: ['La pieza es la caja de 100 guantes.'],
    faltantes: ['medidas y peso', 'TI×HI', 'GTIN'],
  },
  // ---------------- Ropa ----------------
  {
    sku: 'GILDAN-5000-M', descripcion: 'Playera Gildan 5000 Heavy Cotton talla M', nicho: 'ropa', codigo: 'Gildan 5000',
    fuente: 'https://cdn.shopify.com/s/files/1/0919/1732/0521/files/GD005_SpecSheet.pdf',
    caja: { piezas: 72 },
    notas: ['La ficha da 72 piezas por caja de S a 2XL, 36 en 3XL y 12 en 4XL–5XL: la caja cambia por talla, por eso cada talla es su propio SKU.', 'Tela de 180 g/m².'],
    faltantes: ['medidas y peso de la caja', 'peso de la pieza'],
  },
  // ---------------- Refacciones y ferretería ----------------
  {
    sku: 'TRU-GAV3', descripcion: 'Gaveta apilable #3 Truper (GAV-3)', nicho: 'refacciones', codigo: 'Truper 10890',
    fuente: 'https://www.truper.com/ficha_tecnica_pdf/views/ficha-print.php?id=547',
    pieza: { medida: { largo: 25, ancho: 17, alto: 11, unidad: 'cm' } },
    inner: { piezas: 6 }, caja: { piezas: 48 }, tarima: { piezas: 384 },
    notas: ['La ficha da 17×25×11 cm en un lugar y 25×17×11 en el título: largo y ancho intercambiados (mismo tamaño).', 'Tarima de 384 piezas = 8 cajas master.'],
    faltantes: ['peso de la pieza', 'medidas y peso de la caja master', 'TI×HI'],
  },
  {
    sku: 'TRU-CATA36', descripcion: 'Cama o banco para mecánico de 36" Truper (CATA-36X)', nicho: 'refacciones', codigo: 'Truper 102940',
    fuente: 'https://www.truper.com/ficha_tecnica_pdf/views/ficha-print.php?id=259209',
    pieza: { medida: { largo: 91, ancho: 42, alto: 38, unidad: 'cm' } },
    caja: { piezas: 1 }, tarima: { piezas: 26 },
    notas: ['Se vende en su propia caja (inner de 1): en el sistema va como "envía en su propia caja".'],
    faltantes: ['peso', 'medidas de la caja individual', 'TI×HI'],
  },
  {
    sku: 'FRAM-PH3593A', descripcion: 'Filtro de aceite Fram Extra Guard PH3593A', nicho: 'refacciones', codigo: 'PH3593A',
    fuente: 'https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html',
    pieza: { medida: { largo: 3.39, ancho: 3.02, alto: 3.02, unidad: 'in' } },
    notas: ['La fuente da diámetro 3.02 in × largo 3.39 in; como caja se toma el cilindro: 3.39 × 3.02 × 3.02 in.'],
    faltantes: ['peso', 'piezas por caja', 'medidas de la caja', 'TI×HI'],
  },
];

/** Tarimas reales del catálogo de tipos de contenedor. */
export interface TarimaReal {
  code: string; name: string; lengthCm: number; widthCm: number; heightCm: number; tareKg: number;
  maxWeightKg: number; maxLoadHeightCm?: number; standard: string; fuente: string;
}

export const TARIMAS_REALES: TarimaReal[] = [
  {
    code: 'GMA-48X40', name: 'Tarima americana GMA 48×40 in (madera)', lengthCm: 121.9, widthCm: 101.6, heightCm: 14, tareKg: 18.5, maxWeightKg: 907,
    standard: 'GMA 48×40 in (1219×1016 mm); alto 5.5–6 in; peso vacío 15–22 kg (se usa el punto medio); carga dinámica 2,000–2,800 lb (se usa el mínimo, 907 kg)',
    fuente: 'https://www.interlakemecalux.com/blog/gma-pallet',
  },
  {
    code: 'EUR-1200X800', name: 'Tarima tipo europea 1200×800 mm (plástico, exportación)', lengthCm: 120, widthCm: 80, heightCm: 14, tareKg: 5.4, maxWeightKg: 1000,
    standard: 'Medida EUR/EPAL 1200×800 (EN 13698-1, ISO 6780). Ficha del modelo de plástico TAEXP-03: 1200×800×140 mm, 5.4 kg, dinámica 1,000 kg, no apta para rack',
    fuente: 'https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf',
  },
  {
    code: 'ISO-1200X1000', name: 'Tarima 1200×1000 mm (plástico, calada, para rack)', lengthCm: 120, widthCm: 100, heightCm: 14, tareKg: 9, maxWeightKg: 1250,
    standard: 'Medida ISO 6780 1200×1000. Ficha del modelo TAR-01 calada: 1200×1000×140 mm, 9 kg, dinámica 1,250 kg, en rack 800 kg',
    fuente: 'https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf',
  },
  {
    code: 'MX-1200X1000-RACK', name: 'Tarima mexicana 1.20×1.00 m para rack (STD1011)', lengthCm: 120, widthCm: 100, heightCm: 15, tareKg: 21, maxWeightKg: 1000,
    standard: 'Catálogo mexicano: STD1011 "tarima medida americana habilitada para racks", 1200×1000×150 mm, 21 kg, dinámica 1,200 kg, en rack 1,000 kg (se usa el de rack). ' +
      'No encontré una fuente pública que diga cuál es la tarima "más común" en México; 1200×1000 es la medida con más modelos para rack en el catálogo consultado',
    fuente: 'https://alveo.mx/wp-content/uploads/2025/11/Catalogo-Tarimas-de-Plastico-2026.pdf',
  },
];

/**
 * Un límite de cliente real como ejemplo de regla por cliente: un fabricante
 * pide a sus proveedores cargas de menos de 48 in sin contar la tarima y
 * menos de 1,000 lb (455 kg), sin sobresalir, lo pesado abajo.
 */
export const REGLA_CLIENTE_EJEMPLO = {
  maxLoadHeightExcludingPalletIn: 48, maxWeightLb: 1000, maxWeightKg: 455,
  fuente: 'https://Snapon.com/Snap-on-Files/Suppliers/Packaging-and-Labeling-Guidelines/StandardforPalletandUnitLoads.pdf',
};

// ---------------------------------------------------------------------
// Conversión a comandos del sistema
// ---------------------------------------------------------------------

const cm = (m?: Medida) => (m ? (m.unidad === 'in'
  ? { lengthCm: inToCm(m.largo), widthCm: inToCm(m.ancho), heightCm: inToCm(m.alto) }
  : { lengthCm: m.largo, widthCm: m.ancho, heightCm: m.alto }) : {});
const kg = (p?: Peso) => (p ? (p.unidad === 'lb' ? lbToKg(p.valor) : p.valor) : undefined);

/** Entrada de item.create para un producto real. */
export function itemCreateInput(p: ProductoReal, ownerCode?: string) {
  const caseKg = kg(p.caja?.pesoBruto);
  // Peso por pieza: el de la ficha o, si no, el bruto de la caja entre sus piezas.
  const pieceKg = kg(p.pieza?.peso) ?? (caseKg && p.caja ? r3(caseKg / p.caja.piezas) : undefined);
  return {
    sku: p.sku, description: p.descripcion, ...(ownerCode ? { ownerCode } : {}),
    lotControlled: !!p.lote, expiryControlled: !!p.caducidad,
    ...(pieceKg ? { weightKg: pieceKg } : {}), ...cm(p.pieza?.medida),
    attributes: { nicho: p.nicho, codigoFabricante: p.codigo, fuente: p.fuente, ...(p.vidaUtilDias ? { vidaUtilDias: p.vidaUtilDias } : {}) },
  };
}

/** Entradas de item.uom_set (inner, caja, tarima) para un producto real. */
export function uomInputs(p: ProductoReal, ownerCode?: string) {
  const out: Record<string, unknown>[] = [];
  const base = { sku: p.sku, ...(ownerCode ? { ownerCode } : {}) };
  if (p.inner) out.push({ ...base, uom: 'INNER', factor: p.inner.piezas, level: 'inner', ...cm(p.inner.medida), ...(p.inner.peso ? { weightKg: kg(p.inner.peso) } : {}) });
  if (p.caja) {
    out.push({ ...base, uom: 'CAJA', factor: p.caja.piezas, level: 'case', ...cm(p.caja.medida), ...(p.caja.pesoBruto ? { weightKg: kg(p.caja.pesoBruto) } : {}),
      ...(p.caja.gtin ? { barcode: p.caja.gtin } : {}) });
  }
  const t = p.tarima;
  if (t && p.caja && t.ti && t.hi) out.push({ ...base, uom: 'TARIMA', factor: p.caja.piezas * t.ti * t.hi, level: 'pallet', ti: t.ti, hi: t.hi });
  else if (t?.piezas) out.push({ ...base, uom: 'TARIMA', factor: t.piezas, level: 'pallet' });
  return out;
}

/** Entradas de carton.type_set para las tarimas reales (con altura máxima opcional del almacén). */
export function palletTypeInputs(maxLoadHeightCm?: number) {
  return TARIMAS_REALES.map((t) => ({
    code: t.code, name: t.name, kind: 'pallet', lengthCm: t.lengthCm, widthCm: t.widthCm, heightCm: t.heightCm, tareKg: t.tareKg,
    maxWeightKg: t.maxWeightKg, ...(maxLoadHeightCm ? { maxLoadHeightCm } : {}), standard: `${t.standard}. Fuente: ${t.fuente}`,
  }));
}

// ---------------------------------------------------------------------
// Carga del catálogo (la usan `pnpm seed:productos` y las pruebas)
// ---------------------------------------------------------------------

export type Ejecutar = (name: string, input: unknown) => Promise<any>;

/** Cajas de empaque de ejemplo (medidas interiores comunes de caja de cartón corrugado). */
export const CAJAS_EMPAQUE = [
  { code: 'CJ-CH', name: 'Caja chica 30×20×15 cm', kind: 'box', lengthCm: 30, widthCm: 20, heightCm: 15, maxWeightKg: 10, tareKg: 0.25 },
  { code: 'CJ-MD', name: 'Caja mediana 40×30×30 cm', kind: 'box', lengthCm: 40, widthCm: 30, heightCm: 30, maxWeightKg: 20, tareKg: 0.45 },
  { code: 'CJ-GR', name: 'Caja grande 60×40×40 cm', kind: 'box', lengthCm: 60, widthCm: 40, heightCm: 40, maxWeightKg: 30, tareKg: 0.8 },
];

/**
 * Da de alta, por comandos, los tipos de tarima reales, cajas de empaque,
 * los productos reales con su jerarquía de empaque y su manejo físico.
 * Los productos sin datos de caja quedan solo con su factor (lo que la
 * fuente publica). Devuelve qué se cargó y qué faltó.
 */
export async function cargarProductosReales(run: Ejecutar, opts: { ownerCode?: string; maxLoadHeightCm?: number } = {}) {
  for (const t of palletTypeInputs(opts.maxLoadHeightCm)) await run('carton.type_set', t);
  for (const c of CAJAS_EMPAQUE) await run('carton.type_set', c);
  const cargados: string[] = [];
  for (const p of PRODUCTOS_REALES) {
    await run('item.create', itemCreateInput(p, opts.ownerCode));
    for (const u of uomInputs(p, opts.ownerCode)) await run('item.uom_set', u);
    const shipAlone = p.sku === 'TRU-CATA36';
    if (p.fragil || shipAlone) await run('item.handling_set', { sku: p.sku, ...(opts.ownerCode ? { ownerCode: opts.ownerCode } : {}), fragile: !!p.fragil, shipAlone });
    cargados.push(p.sku);
  }
  return { tarimas: TARIMAS_REALES.map((t) => t.code), cajas: CAJAS_EMPAQUE.map((c) => c.code), productos: cargados,
    faltantes: PRODUCTOS_REALES.filter((p) => p.faltantes.length).map((p) => ({ sku: p.sku, faltan: p.faltantes })) };
}
