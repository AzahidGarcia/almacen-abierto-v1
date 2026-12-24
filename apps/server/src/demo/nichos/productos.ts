// Productos reales por nicho para las demos y los manuales.
//
// Cada dato viene de una página pública (catálogo del fabricante, ficha
// técnica o tienda en línea) y se cita en `fuente`. Lo que la fuente NO
// publica se deja vacío y se explica en `nota`: no se inventan medidas ni
// pesos. Las medidas de la unidad (largo, ancho, alto) son las del producto
// o su empaque individual tal como las da la fuente; cuando la fuente da el
// contenido neto (400 g) se usa como peso y se aclara que es neto.
//
// Los SKU son internos de la demo (la marca y la presentación son públicas).
// Los códigos de barras de la demo NO son los GTIN reales: se generan con el
// prefijo 29 de GS1, reservado para uso interno, para no hacerse pasar por
// el código del fabricante.
//
// Consultado en diciembre de 2026. Precios: ninguno (no le sirven al WMS).

export type Temperatura = 'ambient' | 'refrigerated' | 'frozen';

export interface ProductoReal {
  sku: string;
  marca: string;
  descripcion: string;
  /** Presentación de venta tal como la publica la fuente. */
  presentacion: string;
  /** Unidad base en que se guarda y se cuenta (PZA, KG...). */
  unidad?: string;
  pesoKg?: number;
  largoCm?: number;
  anchoCm?: number;
  altoCm?: number;
  lote?: boolean;
  caducidad?: boolean;
  serie?: boolean;
  temperatura?: Temperatura;
  /** Clase de riesgo ONU (por ejemplo "8" o "9"). */
  peligro?: string;
  /** Medicamento controlado (estupefaciente o psicotrópico). */
  controlado?: boolean;
  /** Paquetes que forman una sola pieza de venta (muebles en varias cajas). */
  paquetes?: { cantidad: number; descripcion: string; largoCm: number; anchoCm: number; altoCm: number; pesoKg: number }[];
  atributos?: Record<string, string | number>;
  fuente: string;
  nota?: string;
}

export interface CatalogoNicho {
  nicho: string;
  nombre: string;
  productos: ProductoReal[];
}

// ---------------------------------------------------------------------
// Refacciones automotrices
// ---------------------------------------------------------------------
const PG = 'https://sites.google.com/view/pg-acumuladores';
export const REFACCIONES: CatalogoNicho = {
  nicho: 'refacciones', nombre: 'Refacciones automotrices',
  productos: [
    { sku: 'REF-LTH-24F-710', marca: 'LTH', descripcion: 'Acumulador L-24F-710 AGM 12 V 70 Ah', presentacion: 'Pieza (grupo BCI 24F)',
      pesoKg: 16.77, largoCm: 27.8, anchoCm: 17.4, altoCm: 21.9, lote: true, peligro: '8', fuente: `${PG}/lth-evolution/24f-agm`,
      atributos: { grupo_bci: '24F', cca: 710 },
      nota: 'Peso con electrolito. Clase 8 (corrosivo) para la segregación de la demo; una batería AGM "no derramable" puede quedar exenta en transporte si pasa la prueba correspondiente: confírmalo con la hoja del fabricante. El lote es la fecha de fabricación (rotación FIFO para no venderla descargada).' },
    { sku: 'REF-LTH-47-660', marca: 'LTH', descripcion: 'Acumulador L-47(LN2)-660 AGM 12 V 60 Ah', presentacion: 'Pieza (grupo 47 / LN2)',
      pesoKg: 17.35, largoCm: 24.1, anchoCm: 17.4, altoCm: 18.9, lote: true, peligro: '8', fuente: `${PG}/lth-evolution/47-agm`,
      atributos: { grupo_bci: '47', cca: 660 } },
    { sku: 'REF-LTH-24R-530', marca: 'LTH', descripcion: 'Acumulador L-24R-530', presentacion: 'Pieza (grupo BCI 24R)',
      pesoKg: 17.373, largoCm: 27.8, anchoCm: 17.4, altoCm: 22.0, lote: true, peligro: '8', fuente: `${PG}/baterias-lth/24r`,
      atributos: { grupo_bci: '24R', cca: 530 }, nota: 'La fuente no publica los Ah.' },
    { sku: 'REF-NGK-BKR6E11', marca: 'NGK', descripcion: 'Bujía BKR6E-11', presentacion: 'Pieza',
      pesoKg: 0.046, fuente: 'https://partsouq.com/es/shop/product/BKR6E11-ngk-spark-plug/12876439', nota: 'La fuente no da medidas del empaque.' },
    { sku: 'REF-NGK-IZFR6B', marca: 'NGK', descripcion: 'Bujía de iridio IZFR6B', presentacion: 'Pieza',
      pesoKg: 0.049, fuente: 'https://partsouq.com/shop/product/IZFR6B-ngk-spark-plug/16588551', nota: 'Sin medidas en la fuente.' },
    { sku: 'REF-NGK-BPR6E02', marca: 'NGK', descripcion: 'Bujía BPR6E/02 (número de existencia 6464)', presentacion: 'Según el listado',
      fuente: 'https://partsouq.com/shop/product/6464-ngk-spark-plug-bpr6e-02/17892876',
      nota: 'El listado dice 2.083 kg, que no corresponde a una bujía suelta (probablemente un empaque múltiple). No se usa hasta confirmar el empaque.' },
    { sku: 'REF-NIS-410602581R', marca: 'Nissan (original)', descripcion: 'Balatas delanteras 410602581R', presentacion: 'Juego',
      pesoKg: 1.255, fuente: 'https://partsouq.com/shop/product/410602581R-nissan-padlined-fr-brake/16180107', nota: 'Sin medidas en la fuente.' },
    { sku: 'REF-NIS-41060ZC025', marca: 'Nissan (original)', descripcion: 'Juego de balatas de disco 41060ZC025', presentacion: 'Juego',
      pesoKg: 2.224, fuente: 'https://partsouq.com/shop/product/41060ZC025-nissan-pad-kit-disc-brake/18226571', nota: 'Sin medidas en la fuente.' },
    { sku: 'REF-FRAM-PH3593A', marca: 'FRAM', descripcion: 'Filtro de aceite Extra Guard PH3593A (rosca 20 x 1.5 mm)', presentacion: 'Pieza',
      largoCm: 7.67, anchoCm: 7.67, altoCm: 8.61,
      fuente: 'https://www.plumbersstock.com/3rd_10887466_ph3593aframoilfilter.html',
      nota: 'La fuente da 3.02 in de diámetro por 3.39 in de largo; aquí en cm y como caja que lo envuelve. Sin peso en la fuente.' },
    { sku: 'REF-MICH-2055516-P4', marca: 'Michelin', descripcion: 'Llanta Primacy 4 205/55 R16 91W', presentacion: 'Pieza',
      largoCm: 63.2, anchoCm: 63.2, altoCm: 20.5, fuente: 'https://www.muchoneumatico.com/neumaticos/58091-20555r16-91w-primacy-4.html',
      atributos: { indice_carga: 91, carga_kg: 615, indice_velocidad: 'W' },
      nota: 'La fuente da ancho 205 mm, rin 16" e índice 91 (615 kg). El diámetro total (632 mm) se calcula de la medida: 406.4 mm de rin + 2 x 112.75 mm de costado (55% de 205). Sin peso en la fuente. La DOT trae semana y año de fabricación: se maneja como lote.' },
  ],
};

// ---------------------------------------------------------------------
// Farmacia y dispositivos médicos
// ---------------------------------------------------------------------
const WC = 'https://wecarepharma.mx';
export const FARMACIA: CatalogoNicho = {
  nicho: 'farmacia', nombre: 'Farmacia y dispositivos médicos',
  productos: [
    { sku: 'FAR-TEMPRA-500-20', marca: 'Tempra', descripcion: 'Paracetamol 500 mg', presentacion: 'Caja con 20 tabletas', lote: true, caducidad: true,
      fuente: `${WC}/en/products/tempra-500mg-con-20-tabletas-paracetamol`, nota: 'Sin medidas ni peso en la fuente.' },
    { sku: 'FAR-ASPIRINA-500-40', marca: 'Aspirina', descripcion: 'Ácido acetilsalicílico 500 mg', presentacion: 'Caja con 40 tabletas', lote: true, caducidad: true,
      fuente: `${WC}/products/aspirina-500mg-con-40-tabletas-acido-acetilsalicilico` },
    { sku: 'FAR-AMOXIL-500-12', marca: 'Amoxil', descripcion: 'Amoxicilina 500 mg (antibiótico)', presentacion: 'Caja con 12 cápsulas', lote: true, caducidad: true,
      fuente: `${WC}/en/products/amoxil-500mg-con-12-capsulas-amoxicilina`, atributos: { receta: 'antibiotico' } },
    { sku: 'FAR-OMEPRAZOL-20-14', marca: 'Avivia', descripcion: 'Omeprazol 20 mg', presentacion: 'Caja con 14 cápsulas', lote: true, caducidad: true,
      fuente: `${WC}/products/omeprazol-20mg-con-14-avivia-capsulas` },
    { sku: 'FAR-METFORMINA-850-30', marca: 'Alpharma', descripcion: 'Metformina 850 mg', presentacion: 'Caja con 30 tabletas', lote: true, caducidad: true,
      fuente: `${WC}/en/products/metformina-850mg-con-30-alpharma-tabletas` },
    { sku: 'FAR-RIVOTRIL-2-30', marca: 'Rivotril (Roche)', descripcion: 'Clonazepam 2 mg', presentacion: 'Caja con 30 tabletas', lote: true, caducidad: true,
      controlado: true, fuente: `${WC}/collections/vendors/products/rivotril-clonazepam-tabletas-2mg-con-30`,
      nota: 'La fuente dice "sujeto a control sanitario especial" y venta solo con receta. Se guarda en jaula controlada.' },
    { sku: 'FAR-HUMULIN-N-10ML', marca: 'Humulin N (Lilly)', descripcion: 'Insulina humana isófana 100 UI/ml', presentacion: 'Frasco ámpula de 10 ml (1,000 UI), caja con 1',
      lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201',
      nota: 'Conservar de 2 a 8 °C, no congelar (la fuente). Red fría desde el andén.' },
    { sku: 'FAR-HUMULIN-N-PEN', marca: 'Humulin N KwikPen (Lilly)', descripcion: 'Insulina humana isófana 100 UI/ml, pluma prellenada 3 ml', presentacion: 'Caja con 5 plumas',
      lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.medicamentosplm.com/Home/productos/humulin.n.suspension.inyectable/50/101/8058/201' },
    { sku: 'FAR-ELECTROLIT-MAR-625', marca: 'Electrolit (Pisa)', descripcion: 'Electrolitos orales sabor maracuyá', presentacion: 'Frasco de 625 ml',
      lote: true, caducidad: true,
      fuente: 'https://app.invima.gov.co/alertas/ckfinder/userfiles/files/ALERTAS%20SANITARIAS/medicamentos_pbiologicos/2024/Noviembre/Alerta%20No_%20%23368-2024%20-%20ELECTROLIT%C2%AE%20MARACUYA%20Frasco%20por%20625%20mL%20Lote_%20M24J477%20%20-1.pdf',
      nota: 'La alerta 368-2024 de Invima (Colombia) avisa del robo de 12,000 piezas del lote M24J477: la demo lo usa como retención de un lote.' },
    { sku: 'FAR-JER-PLASTIPAK-3ML', marca: 'BD Plastipak', descripcion: 'Jeringa 3 ml con aguja 22G x 32 mm (dispositivo médico)', presentacion: 'Paquete con 5',
      lote: true, caducidad: true, fuente: `${WC}/products/jeringa-plastipak-3ml-22gx32mm-con-5`, nota: 'Estéril: lote y caducidad de la esterilización.' },
  ],
};

// ---------------------------------------------------------------------
// Alimentos refrigerados y congelados (cadena fría)
// ---------------------------------------------------------------------
export const FRIO: CatalogoNicho = {
  nicho: 'frio', nombre: 'Alimentos refrigerados y congelados',
  productos: [
    { sku: 'FRI-LALA-ENTERA-1L', marca: 'Lala', descripcion: 'Leche entera fresca', presentacion: 'Cartón de 1 L', lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.chedraui.com.mx/leche-entera-lala-fresca-carton-1l-3012008/p', nota: 'La fuente no da medidas, peso bruto ni piezas por caja.' },
    { sku: 'FRI-YOPLAIT-NAT-1KG', marca: 'Yoplait', descripcion: 'Yoghurt batido natural', presentacion: '1 kg', pesoKg: 1, lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.chedraui.com.mx/Yoghurt-Yoplait-Batido-Natural-1Kg-3098934/p', nota: 'Peso neto.' },
    { sku: 'FRI-LALA-OAXACA-400', marca: 'Lala', descripcion: 'Queso Oaxaca', presentacion: '400 g', pesoKg: 0.4, lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.soriana.com/queso-lala-oaxaca--400-g/1108679.html', nota: 'Peso neto.' },
    { sku: 'FRI-LALA-OAXACA-L-400', marca: 'Lala', descripcion: 'Queso Oaxaca light', presentacion: '400 g', pesoKg: 0.4, lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.soriana.com/queso-lala-oaxaca-light--400-g/1421544.html', nota: 'Peso neto.' },
    { sku: 'FRI-FUD-OAXACA', marca: 'Fud', descripcion: 'Queso Oaxaca', presentacion: 'No indicada en la fuente', lote: true, caducidad: true, temperatura: 'refrigerated',
      fuente: 'https://www.lacomer.com.mx/lacomer/?_ga=2.268532983.721467646.1681939181-350860328.1649281591#!/detarticulo/7501040083747/0/34/1///34',
      nota: 'La fuente solo da el nombre; falta la presentación.' },
    { sku: 'FRI-LAHUERTA-COMB-500', marca: 'La Huerta', descripcion: 'Combinado de vegetales congelados', presentacion: 'Bolsa de 500 g', pesoKg: 0.5,
      lote: true, caducidad: true, temperatura: 'frozen', fuente: 'https://www.chedraui.com.mx/Combinado-de-Vegetales-La-Huerta-500g-3101048/p', nota: 'Peso neto.' },
    { sku: 'FRI-BACHOCO-NUGGETS-500', marca: 'Bachoco', descripcion: 'Nuggets de pechuga de pollo', presentacion: '500 g', pesoKg: 0.5,
      lote: true, caducidad: true, temperatura: 'frozen', fuente: 'https://www.walmart.com.mx/opiniones/productos/00750110154633', nota: 'Peso neto.' },
    { sku: 'FRI-BACHOCO-PECHUGA-KG', marca: 'Bachoco', descripcion: 'Pechuga de pollo fresca', presentacion: 'Por kilo', unidad: 'KG',
      lote: true, caducidad: true, temperatura: 'refrigerated', fuente: 'https://www.soriana.com/pechuga-de-pollo-bachoco-kg/304869.html',
      nota: 'Se vende por kilo: la unidad base es KG y la cantidad lleva decimales.' },
    { sku: 'FRI-BACHOCO-FILETE-KG', marca: 'Bachoco', descripcion: 'Filete de pechuga de pollo', presentacion: 'Por kilo', unidad: 'KG',
      lote: true, caducidad: true, temperatura: 'refrigerated', fuente: 'https://www.soriana.com/filete-de-pechuga-de-pollo-bachoco-kg/304871.html' },
    { sku: 'FRI-PECHUGA-CONG-KG', marca: 'Sin marca en la fuente', descripcion: 'Pechuga de pollo sin hueso congelada', presentacion: 'Por kilo', unidad: 'KG',
      lote: true, caducidad: true, temperatura: 'frozen', fuente: 'https://www.chedraui.com.mx/pechuga-de-pollo-sin-hueso-congelado-por-kg-3109878/p' },
  ],
};

// ---------------------------------------------------------------------
// Moda y calzado (e-commerce): un SKU por estilo, color y talla
// ---------------------------------------------------------------------
const FX = 'https://www.flexi.com.mx/es/producto';
/** Tallas publicadas para el estilo 415306 (MEX, con medios números). */
export const TALLAS_415306 = ['25', '25.5', '26', '26.5', '27', '27.5', '28', '28.5', '29', '29.5', '30'];
export const MODA: CatalogoNicho = {
  nicho: 'moda', nombre: 'Moda y calzado',
  productos: [
    ...TALLAS_415306.map((t) => ({
      sku: `MOD-FX-415306-CAF-${t}`, marca: 'Flexi', descripcion: `Sneaker casual hombre estilo 415306 café talla ${t}`, presentacion: 'Par en caja individual',
      atributos: { estilo: '415306', color: 'Café', talla: t, ancho: 'EEE', corte: 'sintético', temporada: 'Permanente' },
      fuente: `${FX}/7500421857083-sneaker-casual-flexi-para-hombre-estilo-415306-cafe`,
      nota: 'Tallas 25 a 30 con medios según la fuente. Sin peso ni medidas de la caja.',
    } satisfies ProductoReal)),
    { sku: 'MOD-FX-415307-CAF-27', marca: 'Flexi', descripcion: 'Sneaker casual slip on estilo 415307 café talla 27', presentacion: 'Par en caja individual',
      atributos: { estilo: '415307', color: 'Café', talla: '27' }, fuente: `${FX}/7500421929711-sneaker-casual-slip-on-flexi-para-hombre-estilo-415307-cafe`,
      nota: 'La talla 27 es de ejemplo dentro del rango de la marca; no se verificó la corrida de este estilo.' },
    { sku: 'MOD-FX-419801-NEG-27', marca: 'Flexi', descripcion: 'Sneaker casual estilo 419801 negro talla 27', presentacion: 'Par en caja individual',
      atributos: { estilo: '419801', color: 'Negro', talla: '27' }, fuente: `${FX}/7500421866023-sneaker-casual-flexi-para-hombre-estilo-419801-negro` },
    { sku: 'MOD-FX-421503-NEG-27', marca: 'Flexi', descripcion: 'Calzado slip on semivestir piel estilo 421503 negro talla 27', presentacion: 'Par en caja individual',
      atributos: { estilo: '421503', color: 'Negro', talla: '27', corte: 'piel' }, fuente: `${FX}/7500421954553-calzado-slip-on-semivestir-flexi-para-hombre-con-100%25-piel-estilo-421503-negro` },
    { sku: 'MOD-FX-419409-CAF-27', marca: 'Flexi', descripcion: 'Botín casual de piel estilo 419409 café talla 27', presentacion: 'Par en caja individual',
      atributos: { estilo: '419409', color: 'Café', talla: '27', corte: 'piel', temporada: 'Otoño-invierno' },
      fuente: `${FX}/7500277126142-botin-casual-de-piel-flexi-para-hombre-estilo-419409-cafe`, nota: 'La temporada es de ejemplo (la fuente no la da).' },
    { sku: 'MOD-FX-420903-CAF-27', marca: 'Flexi', descripcion: 'Sneaker chunky estilo 420903 café talla 27', presentacion: 'Par en caja individual',
      atributos: { estilo: '420903', color: 'Café', talla: '27' }, fuente: `${FX}/7500421979662-sneaker-chunky-casual-flexi-para-hombre-estilo-420903-cafe` },
    { sku: 'MOD-QUI-88701-NEG-27', marca: 'Quirelli', descripcion: 'Zapato casual de oficina estilo 88701 negro talla 27', presentacion: 'Par en caja individual',
      atributos: { estilo: '88701', color: 'Negro', talla: '27' }, fuente: `${FX}/7506212670121-zapato-casual-para-oficina-quirelli-con-plantilla-hexafoam--para-hombre---estilo-88701-negro` },
    { sku: 'MOD-LEV-501-0193-3232', marca: "Levi's", descripcion: "Jeans 501 Original 00501-0193 azul 32x32", presentacion: 'Pieza doblada',
      atributos: { estilo: '00501-0193', color: 'Azul', cintura: 32, largo: 32, tela: '100% algodón' },
      fuente: 'https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p', nota: 'La fuente muestra 32x32 (modelo) y 38x32; no publica la corrida completa ni el peso.' },
    { sku: 'MOD-LEV-501-0193-3832', marca: "Levi's", descripcion: "Jeans 501 Original 00501-0193 azul 38x32", presentacion: 'Pieza doblada',
      atributos: { estilo: '00501-0193', color: 'Azul', cintura: 38, largo: 32, tela: '100% algodón' }, fuente: 'https://www.levi.com.mx/501-original-jeans-levis-00501-0193/p' },
  ],
};

// ---------------------------------------------------------------------
// Materiales de construcción (catálogo para manuales; aún sin escenario)
// ---------------------------------------------------------------------
const HD = 'https://www.homedepot.com.mx/p';
export const CONSTRUCCION: CatalogoNicho = {
  nicho: 'construccion', nombre: 'Materiales de construcción',
  productos: [
    { sku: 'CON-CEMEX-EXTRA-50', marca: 'Cemex', descripcion: 'Cemento Extra gris CPC 30R RS', presentacion: 'Saco de 50 kg', pesoKg: 50, lote: true,
      fuente: `${HD}/cemex-cemento-extra-gris-de-50-kg-cpc-30r-rs-754373`, nota: 'Sin medidas del saco en la fuente. El lote (fecha de envasado) sirve para rotar FIFO: el cemento se endurece con la humedad.' },
    { sku: 'CON-CEMEX-EXTRA-25', marca: 'Cemex', descripcion: 'Cemento Extra gris CPC 30R RS', presentacion: 'Saco de 25 kg', pesoKg: 25, lote: true,
      fuente: `${HD}/cemex-cemento-extra-gris-cemex-25-kg-cpc-30r-rs-457420` },
    { sku: 'CON-CEMEX-IMPERCEM-50', marca: 'Cemex', descripcion: 'Cemento Impercem gris', presentacion: 'Saco de 50 kg', pesoKg: 50, lote: true,
      fuente: 'https://pro.homedepot.com.mx/pro/materiales-de-construccion/basicos-de-construccion/cemento/impercem-50kg-257693' },
    { sku: 'CON-CEMEX-MORTERO-50', marca: 'Cemex', descripcion: 'Mortero de albañilería de alta adherencia', presentacion: 'Saco de 50 kg', pesoKg: 50, lote: true,
      fuente: `${HD}/cemex-mortero-de-albanileria-de-alta-adherencia-50-kg-981862` },
    { sku: 'CON-CEMEX-OPTIMO-25', marca: 'Cemex', descripcion: 'Mortero Óptimo', presentacion: 'Saco de 25 kg', pesoKg: 25, lote: true, fuente: `${HD}/cemex-mortero-optimo-cemex-25kg-534833` },
    { sku: 'CON-GRAVA-VOLC-50', marca: 'Sin marca en la fuente', descripcion: 'Grava volcánica gris', presentacion: 'Bulto de 50 kg', pesoKg: 50,
      fuente: `${HD}/grava-volcanica-gris-50-kg-380620-380620` },
    { sku: 'CON-VARILLA-38-12M', marca: 'Sin marca en la fuente', descripcion: 'Varilla corrugada recta R-42 3/8" (9.5 mm) de 12 m', presentacion: 'Se vende por tonelada (~149 piezas)',
      pesoKg: 6.72, largoCm: 1200, anchoCm: 0.95, altoCm: 0.95, fuente: `${HD}/varilla-corrugada-recta-r-42-3-8-12-metros-1-tonelada-r42-177788`,
      atributos: { kg_por_metro: 0.56, piezas_por_tonelada: 149 },
      nota: 'Tres unidades de medida para el mismo artículo: pieza de 12 m (6.72 kg), metro (0.560 kg) y tonelada (~149 piezas, varía). Guardado en cantiliver o en piso con separadores.' },
    { sku: 'CON-USG-DUROCK-1244', marca: 'USG Durock Forte', descripcion: 'Tablero de cemento DKNG13244 de 12.7 mm', presentacion: 'Tablero de 1.22 x 2.44 m',
      pesoKg: 38.99, largoCm: 244, anchoCm: 122, altoCm: 1.27, fuente: `${HD}/tablero-de-cemento-usg-durock-forte-122-x-244-m-dkng13244-400783`,
      nota: 'La ficha muestra también 127 cm de ancho, que no cuadra con el título; se usan las medidas del título (1.22 x 2.44 m).' },
    { sku: 'CON-FESTER-IMPERF4-19', marca: 'Fester', descripcion: 'Impermeabilizante Imperfácil Total 4 años blanco', presentacion: 'Cubeta de 19 L', lote: true, caducidad: true,
      fuente: `${HD}/fester-impermeabilizante-imperfacil-total-4-anos-blanco-19-l-101110`, nota: 'Sin peso ni medidas de la cubeta en la fuente. Se protege de heladas.' },
    { sku: 'CON-FESTERBOND-19', marca: 'Fester', descripcion: 'Festerbond (adhesivo)', presentacion: 'Cubeta de 19 L', lote: true, caducidad: true,
      fuente: `${HD}/fester-festerbond-cubeta-19-lts-festerbond-458756` },
  ],
};

// ---------------------------------------------------------------------
// Mueblería y voluminosos: una pieza de venta puede ser varias cajas
// ---------------------------------------------------------------------
const IK = 'https://www.ikea.com/mx/es';
const MALM = `${IK}/files/pdf/19/21/19212ac9/malm_buying_guide_fy22_spanish.pdf`;
export const MUEBLES: CatalogoNicho = {
  nicho: 'muebles', nombre: 'Mueblería y voluminosos',
  productos: [
    { sku: 'MUE-IKEA-BILLY-59581515', marca: 'IKEA', descripcion: 'BILLY librero 200 x 28 x 237 cm (595.815.15)', presentacion: '6 paquetes',
      largoCm: 200, anchoCm: 28, altoCm: 237, fuente: `${IK}/p/billy-librero-s59581515/`,
      paquetes: [
        { cantidad: 2, descripcion: 'BILLY librero 205.220.46', largoCm: 207, anchoCm: 30, altoCm: 13, pesoKg: 39.95 },
        { cantidad: 1, descripcion: 'BILLY librero 505.220.40', largoCm: 206, anchoCm: 39, altoCm: 7, pesoKg: 25.28 },
        { cantidad: 1, descripcion: 'BILLY extensión de altura 405.252.75', largoCm: 38, anchoCm: 38, altoCm: 8, pesoKg: 4.96 },
        { cantidad: 2, descripcion: 'BILLY extensión de altura 805.252.78', largoCm: 78, anchoCm: 38, altoCm: 6, pesoKg: 7.65 },
      ],
      nota: 'Medidas del mueble armado; los paquetes son los que se guardan y embarcan juntos.' },
    { sku: 'MUE-IKEA-KALLAX-30275861', marca: 'IKEA', descripcion: 'KALLAX estante blanco 147 x 39 x 146.5 cm (302.758.61)', presentacion: '2 paquetes',
      largoCm: 147, anchoCm: 39, altoCm: 146.5, fuente: `${IK}/p/kallax-estante-blanco-30275861/`,
      paquetes: [
        { cantidad: 1, descripcion: 'Paquete 1', largoCm: 151, anchoCm: 41, altoCm: 17, pesoKg: 17.5 },
        { cantidad: 1, descripcion: 'Paquete 2', largoCm: 144, anchoCm: 40, altoCm: 11, pesoKg: 19.36 },
      ] },
    ...([
      ['MUE-IKEA-MALM-C2-80214549', 'MALM cómoda 2 cajones blanco (802.145.49)', 40, 48, 55],
      ['MUE-IKEA-MALM-C3-90473151', 'MALM cómoda 3 cajones blanco (904.731.51)', 80, 48, 78],
      ['MUE-IKEA-MALM-C4-30473154', 'MALM cómoda 4 cajones blanco (304.731.54)', 80, 48, 100],
      ['MUE-IKEA-MALM-C6-60360476', 'MALM cómoda 6 cajones blanco (603.604.76)', 80, 48, 123],
      ['MUE-IKEA-MALM-D6-30360468', 'MALM cómoda doble 6 cajones blanco (303.604.68)', 160, 48, 78],
      ['MUE-IKEA-MALM-TOC-10203610', 'MALM tocador blanco (102.036.10)', 120, 41, 78],
      ['MUE-IKEA-MALM-ESC-60214159', 'MALM escritorio blanco (602.141.59)', 140, 65, 72],
      ['MUE-IKEA-MALM-CAJA-00252719', 'MALM caja de almacenamiento para cama blanco (002.527.19)', 95, 62, 20.5],
    ] as const).map(([sku, d, l, a, h]) => ({
      sku, marca: 'IKEA', descripcion: d, presentacion: 'Mueble para armar', largoCm: l, anchoCm: a, altoCm: h, fuente: MALM,
      nota: 'Medidas del mueble armado (ancho x fondo x alto). La guía no publica paquetes ni pesos: se capturan al recibir.',
    } satisfies ProductoReal)),
  ],
};

// ---------------------------------------------------------------------
// Bebidas
// ---------------------------------------------------------------------
export const BEBIDAS: CatalogoNicho = {
  nicho: 'bebidas', nombre: 'Bebidas',
  productos: [
    { sku: 'BEB-COCA-600', marca: 'Coca-Cola', descripcion: 'Refresco Coca-Cola', presentacion: 'Botella de 600 ml', lote: true, caducidad: true,
      fuente: 'https://www.walmart.com.mx/ip/refresco-coca-cola-600-ml/00000007500761' },
    { sku: 'BEB-COCA-2500', marca: 'Coca-Cola', descripcion: 'Refresco Coca-Cola original', presentacion: 'Botella de 2.5 L', lote: true, caducidad: true,
      fuente: 'https://super.walmart.com.mx/ip/refresco-coca-cola-original-2-5-l/00750105530524' },
    { sku: 'BEB-SPRITE-600', marca: 'Sprite', descripcion: 'Refresco lima limón', presentacion: 'Botella de 600 ml', lote: true, caducidad: true,
      fuente: 'https://www.chedraui.com.mx/refresco-sprite-lima-limon-600ml-3101721/p' },
    { sku: 'BEB-CIEL-1L-6', marca: 'Ciel', descripcion: 'Agua natural purificada', presentacion: 'Paquete de 6 botellas de 1 L', lote: true, caducidad: true,
      fuente: 'https://www.chedraui.com.mx/Agua-Natural-Purificada-Ciel-6-Botellas-de-1L-cu-3277687/p?ta=1736854543', nota: 'Pieza = botella, paquete = 6: dos unidades de medida.' },
    { sku: 'BEB-CIEL-600', marca: 'Ciel', descripcion: 'Agua natural purificada', presentacion: 'Botella de 600 ml', lote: true, caducidad: true,
      fuente: 'https://www.chedraui.com.mx/agua-natural-purificada-ciel-600ml-3041390/p' },
    { sku: 'BEB-TOPOCHICO-355-4', marca: 'Topo Chico', descripcion: 'Agua mineral (vidrio)', presentacion: '4 pack de 355 ml', lote: true, caducidad: true,
      fuente: 'https://super.walmart.com.mx/ip/agua-mineral-topo-chico-4-pack-de-355-ml-c-u/00002113602037', nota: 'Vidrio: frágil, no se estiba como PET.' },
    { sku: 'BEB-CORONA-LATA-12', marca: 'Corona Extra', descripcion: 'Cerveza clara', presentacion: '12 latas de 355 ml', lote: true, caducidad: true,
      fuente: 'https://www.soriana.com/cerveza-corona-extra-12-pack-355-ml-lata/11060645.html', nota: 'Bebida alcohólica: venta restringida por edad y horario (reglas del cliente, no del almacén).' },
    { sku: 'BEB-CORONA-BOT-12', marca: 'Corona Extra', descripcion: 'Cerveza clara no retornable', presentacion: '12 botellas de 355 ml', lote: true, caducidad: true,
      fuente: 'https://www.walmart.com.mx/ip/cerveza-clara-corona-extra-no-retornable-12-pack-botellas-355-ml-c-u/00750106410132' },
    { sku: 'BEB-ENVASE-PET-RET', marca: 'Coca-Cola', descripcion: 'Envase retornable PET (vacío)', presentacion: 'Pieza',
      fuente: 'https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella',
      nota: 'Se reusa de 20 a 25 veces según la fuente. Es un activo que regresa: se cuenta y se concilia con el cliente.' },
    { sku: 'BEB-ENVASE-VID-RET', marca: 'Coca-Cola', descripcion: 'Envase retornable de vidrio (vacío)', presentacion: 'Pieza',
      fuente: 'https://www.coca-cola.com/mx/es/sustainability/retornables/conoce-la-botella', nota: 'Se reusa de 35 a 50 veces según la fuente.' },
  ],
};

// ---------------------------------------------------------------------
// Electrónica y alto valor
// ---------------------------------------------------------------------
const PSREF = 'https://psref.lenovo.com/syspool/Sys/PDF';
const A16 = 'https://www.samsung.com/mx/smartphones/galaxy-a/galaxy-a16-black-128gb-sm-a165mzkaltm/';
export const ELECTRONICA: CatalogoNicho = {
  nicho: 'electronica', nombre: 'Electrónica y alto valor',
  productos: [
    { sku: 'ELE-LEN-E14G6-INTEL', marca: 'Lenovo', descripcion: 'ThinkPad E14 Gen 6 (Intel) 21M7', presentacion: 'Pieza en caja',
      pesoKg: 1.44, largoCm: 31.3, anchoCm: 21.93, altoCm: 1.8, serie: true, peligro: '9',
      fuente: `${PSREF}/ThinkPad/ThinkPad_E14_Gen_6_Intel/ThinkPad_E14_Gen_6_Intel_Spec.pdf`,
      nota: 'Medidas y peso del equipo, no de la caja (PSREF no los da). Batería de ion de litio de 47 o 57 Wh dentro del equipo: ONU 3481, clase 9.' },
    { sku: 'ELE-LEN-E14G6-AMD', marca: 'Lenovo', descripcion: 'ThinkPad E14 Gen 6 (AMD)', presentacion: 'Pieza en caja',
      pesoKg: 1.44, largoCm: 31.3, anchoCm: 21.93, altoCm: 1.8, serie: true, peligro: '9',
      fuente: `${PSREF}/ThinkPad/ThinkPad_E14_Gen_6_AMD/ThinkPad_E14_Gen_6_AMD_Spec.pdf` },
    { sku: 'ELE-LEN-SLIM3-15IAN8', marca: 'Lenovo', descripcion: 'IdeaPad Slim 3 15IAN8', presentacion: 'Pieza en caja',
      pesoKg: 1.55, largoCm: 35.93, anchoCm: 23.5, altoCm: 1.79, serie: true, peligro: '9',
      fuente: `${PSREF}/IdeaPad/IdeaPad_Slim_3_15IAN8/IdeaPad_Slim_3_15IAN8_Spec.pdf`, nota: 'Batería de 47 Wh.' },
    ...([['NEG', 'Negro'], ['VCL', 'Verde claro'], ['GRI', 'Gris']] as const).map(([c, color]) => ({
      sku: `ELE-SAM-A16-128-${c}`, marca: 'Samsung', descripcion: `Galaxy A16 SM-A165M 128 GB ${color.toLowerCase()}`, presentacion: 'Pieza en caja',
      pesoKg: 0.2, largoCm: 16.44, anchoCm: 7.79, altoCm: 0.79, serie: true, peligro: '9', atributos: { color, almacenamiento: '128 GB', bateria_mah: 5000 },
      fuente: A16, nota: 'Medidas del teléfono, no de la caja. La serie es el IMEI.',
    } satisfies ProductoReal)),
  ],
};

export const CATALOGOS: CatalogoNicho[] = [REFACCIONES, FARMACIA, FRIO, MODA, CONSTRUCCION, MUEBLES, BEBIDAS, ELECTRONICA];

/** Código de barras interno de la demo (prefijo GS1 29 = uso interno), estable por SKU. */
export function codigoInterno(sku: string): string {
  let h = 7;
  for (const c of sku) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const base = `29${String(h).padStart(10, '0').slice(-10)}`;
  // Dígito verificador GS1 (módulo 10) para que sea un EAN-13 válido.
  const sum = [...base].reduce((s, d, i) => s + Number(d) * (i % 2 === 0 ? 1 : 3), 0);
  return `${base}${(10 - (sum % 10)) % 10}`;
}

/** Atributos del artículo en el WMS: lo físico va en columnas; el resto, como atributos. */
export function atributosItem(p: ProductoReal): Record<string, unknown> {
  return { marca: p.marca, presentacion: p.presentacion, fuente: p.fuente, ...(p.atributos ?? {}) };
}
