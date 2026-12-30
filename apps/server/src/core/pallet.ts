// Cálculos de armado de tarimas. Son funciones puras (sin base de datos)
// para poder probarlas con medidas reales y explicarlas en el manual.
//
// Vocabulario de piso:
//   TI  = cajas por cama (una capa sobre la tarima).
//   HI  = camas (capas) por tarima.
//   Tarima completa = TI × HI cajas.
// La altura de una tarima cargada es la altura de la tarima vacía más la
// altura de cada cama. El peso es el de la tarima vacía más el de las cajas.
import { m, t } from '../idiomas/index.js';

export interface PalletSpec {
  code: string;
  lengthCm: number;          // largo de la cubierta
  widthCm: number;           // ancho de la cubierta
  deckHeightCm: number;      // alto de la tarima vacía
  tareKg: number;            // peso de la tarima vacía
  maxLoadHeightCm: number | null;   // altura máxima cargada (incluye la tarima)
  maxWeightKg: number | null;       // peso máximo cargado (incluye la tarima)
  overhangCm?: number;       // cuánto puede sobresalir la carga por lado
}

export interface CaseSpec {
  sku: string;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  weightKg: number;          // peso bruto de una caja
  ti?: number | null;        // patrón del maestro de artículo, si está capturado
  hi?: number | null;
  stackLimit?: number | null;  // cajas que aguanta encima en columna (0 = no estibar)
  thisSideUp?: boolean;
  fragile?: boolean;
}

export interface Limits { maxHeightCm: number | null; maxWeightKg: number | null; sources: string[] }

const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Formas de acomodar la caja en una cama, en acomodo de columna (todas las
 * cajas igual), probando la caja a lo largo y a lo ancho de la tarima. Si la
 * caja dice "este lado arriba" solo se gira sobre su base; si no, también
 * se prueba acostada (cambia cuántas caben por cama y qué tan alta es la cama).
 */
export function layerOptions(c: CaseSpec, p: PalletSpec): { ti: number; heightCm: number; upright: boolean }[] {
  const L = p.lengthCm + 2 * (p.overhangCm ?? 0);
  const W = p.widthCm + 2 * (p.overhangCm ?? 0);
  // Bases posibles: [lado1, lado2, altura resultante].
  const bases: [number, number, number][] = [[c.lengthCm, c.widthCm, c.heightCm]];
  if (!c.thisSideUp) bases.push([c.lengthCm, c.heightCm, c.widthCm], [c.widthCm, c.heightCm, c.lengthCm]);
  return bases.map(([a, b, h], k) => ({
    ti: Math.max(Math.floor(L / a) * Math.floor(W / b), Math.floor(L / b) * Math.floor(W / a)), heightCm: h, upright: k === 0,
  }));
}

/** Cajas por cama con la caja parada (como viene de fábrica). */
export function casesPerLayer(c: CaseSpec, p: PalletSpec) {
  return layerOptions(c, p)[0]!;
}

/**
 * Patrón de tarima monoproducto: si el maestro trae TI y HI se usan (es lo
 * que acordó el proveedor); si no, se calcula con las medidas probando cada
 * forma de acomodar la caja y quedándose con la que da más cajas por tarima
 * (a igualdad, la caja parada). En ambos casos se recorta para no pasar la
 * altura, el peso ni lo que aguanta la caja encima.
 */
export function palletPattern(c: CaseSpec, p: PalletSpec, limits: Limits = { maxHeightCm: null, maxWeightKg: null, sources: [] }) {
  const source = c.ti && c.hi ? m('maestro') : m('calculado');
  const maxH = minOf(limits.maxHeightCm, p.maxLoadHeightCm);
  const maxW = minOf(limits.maxWeightKg, p.maxWeightKg);
  const upright = casesPerLayer(c, p);
  const options = c.ti ? [{ ti: c.ti, heightCm: c.heightCm, upright: true }] : layerOptions(c, p);

  let best: { ti: number; hi: number; layerHeight: number; upright: boolean; notes: string[] } | null = null;
  for (const o of options) {
    if (o.ti <= 0) continue;
    const notes: string[] = [];
    let hi = c.hi ?? Number.POSITIVE_INFINITY;
    if (maxH != null) {
      const byHeight = Math.floor((maxH - p.deckHeightCm) / o.heightCm);
      if (byHeight < hi) { if (c.hi) notes.push(t('Con la altura máxima de {maxH} cm caben {byHeight} camas, no {hi}.', { maxH, byHeight, hi: c.hi })); hi = byHeight; }
    }
    if (maxW != null) {
      const byWeight = Math.floor((maxW - p.tareKg) / (c.weightKg * o.ti));
      if (byWeight < hi) { notes.push(t('Con el peso máximo de {maxW} kg caben {byWeight} camas.', { maxW, byWeight })); hi = byWeight; }
    }
    if (c.stackLimit != null && c.stackLimit + 1 < hi) {
      // stack_limit cajas encima ⇒ a lo más stack_limit + 1 camas.
      hi = c.stackLimit + 1;
      notes.push(c.stackLimit === 0 ? t('{sku} no se estiba: una sola cama.', { sku: c.sku }) : t('{sku} aguanta {n} cajas encima: {hi} camas.', { sku: c.sku, n: c.stackLimit, hi }));
    }
    if (!Number.isFinite(hi)) { hi = 1; notes.push(t('Sin altura ni peso máximo ni HI en el maestro: se propone una cama.')); }
    hi = Math.max(0, hi);
    if (!best || o.ti * hi > best.ti * best.hi) best = { ti: o.ti, hi, layerHeight: o.heightCm, upright: o.upright, notes };
  }
  if (!best) return { ti: 0, hi: 0, cases: 0, heightCm: p.deckHeightCm, weightKg: p.tareKg, source, notes: [t('La caja de {sku} no cabe sobre la tarima {code}.', { sku: c.sku, code: p.code })] };
  if (c.ti && upright.ti && c.ti > upright.ti) best.notes.push(t('El maestro dice {ti} cajas por cama, pero por medidas caben {ti2} sin sobresalir.', { ti: c.ti, ti2: upright.ti }));
  if (!best.upright) best.notes.push(t('La caja va acostada: así caben más (no dice "este lado arriba").'));
  const cases = best.ti * best.hi;
  return {
    ti: best.ti, hi: best.hi, cases, source,
    heightCm: round(p.deckHeightCm + best.hi * best.layerHeight),
    weightKg: round(p.tareKg + cases * c.weightKg, 2),
    notes: best.notes,
  };
}

function minOf(a: number | null | undefined, b: number | null | undefined): number | null {
  const v = [a, b].filter((x): x is number => x != null && x > 0);
  return v.length ? Math.min(...v) : null;
}

/** Combina límites: gana el más estricto, y se dice de dónde salió cada uno. */
export function combineLimits(parts: { maxHeightCm?: number | null; maxWeightKg?: number | null; source: string }[]): Limits {
  let maxHeightCm: number | null = null;
  let maxWeightKg: number | null = null;
  const sources: string[] = [];
  for (const p of parts) {
    if (p.maxHeightCm && (maxHeightCm == null || p.maxHeightCm < maxHeightCm)) maxHeightCm = p.maxHeightCm;
    if (p.maxWeightKg && (maxWeightKg == null || p.maxWeightKg < maxWeightKg)) maxWeightKg = p.maxWeightKg;
    if (p.maxHeightCm || p.maxWeightKg) sources.push(p.source);
  }
  return { maxHeightCm, maxWeightKg, sources };
}

export interface PlannedPallet {
  pallet: string;
  layers: { layer: number; heightCm: number; cases: Record<string, number> }[];
  heightCm: number;
  weightKg: number;
  cases: number;
  mixed: boolean;
}

/**
 * Plan de armado para un pedido (o una parada):
 *  1. Por artículo, las tarimas completas monoproducto (TI × HI) primero.
 *  2. Lo que sobra va a tarimas mixtas: lo pesado abajo y lo frágil o que no
 *     se estiba hasta arriba. Las cajas llenan la cama por área de la base
 *     (con un llenado máximo, porque las cajas de distintas medidas no
 *     embonan perfecto); cuando la cama se llena se empieza otra.
 *  3. Se abre otra tarima cuando la siguiente cama pasaría la altura o el
 *     peso, o cuando lo de abajo no aguanta más encima.
 * Es una propuesta para el armador, no un acomodo exacto caja por caja.
 */
export function planPallets(
  lines: (CaseSpec & { cases: number })[],
  p: PalletSpec,
  limits: Limits,
  opts: { layerFillPct?: number; allowMixed?: boolean; asBuilt?: boolean } = {},
): { pallets: PlannedPallet[]; warnings: string[] } {
  const warnings: string[] = [];
  const pallets: PlannedPallet[] = [];
  const maxH = minOf(limits.maxHeightCm, p.maxLoadHeightCm);
  const maxW = minOf(limits.maxWeightKg, p.maxWeightKg);
  const area = (p.lengthCm + 2 * (p.overhangCm ?? 0)) * (p.widthCm + 2 * (p.overhangCm ?? 0));
  const fill = (opts.layerFillPct ?? 90) / 100;
  let n = 0;
  const label = () => `T${++n}`;

  // 1) Tarimas completas por artículo.
  const rest: (CaseSpec & { cases: number })[] = [];
  // asBuilt: se mide una tarima ya armada; no se separan tarimas completas.
  for (const l of opts.asBuilt ? [] : lines) {
    const pat = palletPattern(l, p, limits);
    let left = l.cases;
    if (pat.cases > 0) {
      while (left >= pat.cases) {
        pallets.push({
          pallet: label(), cases: pat.cases, mixed: false, heightCm: pat.heightCm, weightKg: pat.weightKg,
          layers: Array.from({ length: pat.hi }, (_, k) => ({ layer: k + 1, heightCm: round((pat.heightCm - p.deckHeightCm) / pat.hi), cases: { [l.sku]: pat.ti } })),
        });
        left -= pat.cases;
      }
    } else warnings.push(...pat.notes);
    if (left > 0) rest.push({ ...l, cases: left });
  }
  if (opts.asBuilt) rest.push(...lines);

  // 2) Tarimas mixtas: pesado abajo, frágil y "no estibar" arriba.
  const units: CaseSpec[] = [];
  const order = [...rest].sort((a, b) => topRank(a) - topRank(b) || b.weightKg - a.weightKg);
  for (const l of order) for (let k = 0; k < l.cases; k++) units.push(l);
  if (units.length && opts.allowMixed === false) {
    warnings.push(t('El cliente no acepta tarimas mixtas: lo que no completa tarima va en tarimas de un solo artículo.'));
  }

  // Lo que aguanta encima cada artículo (en cajas, en columna).
  const stack = new Map(rest.map((l) => [l.sku, l.stackLimit ?? Number.POSITIVE_INFINITY]));
  let pl: PlannedPallet | null = null;
  let layerArea = 0;
  const openPallet = (): PlannedPallet => {
    const fresh: PlannedPallet = { pallet: label(), layers: [], heightCm: p.deckHeightCm, weightKg: p.tareKg, cases: 0, mixed: false };
    pallets.push(fresh);
    layerArea = 0;
    return fresh;
  };
  const addLayer = (t: PlannedPallet, heightCm: number) => {
    t.layers.push({ layer: t.layers.length + 1, heightCm, cases: {} });
    t.heightCm = round(t.heightCm + heightCm, 2);
    layerArea = 0;
  };
  // ¿Las camas de abajo aguantan una cama más encima?
  const belowAllows = (t: PlannedPallet) =>
    t.layers.every((l) => Object.keys(l.cases).every((sku) => (stack.get(sku) ?? Number.POSITIVE_INFINITY) >= t.layers.length + 1 - l.layer));
  const skus = (t: PlannedPallet) => new Set(t.layers.flatMap((x) => Object.keys(x.cases)));

  for (const u of units) {
    const foot = u.lengthCm * u.widthCm;
    if (foot > area) { warnings.push(t('La caja de {sku} es más grande que la tarima {code}.', { sku: u.sku, code: p.code })); continue; }
    if (!pl) pl = openPallet();
    // Monoproducto obligatorio: otro artículo va en otra tarima.
    if (opts.allowMixed === false && pl.cases > 0 && !skus(pl).has(u.sku)) pl = openPallet();
    let layer = pl.layers[pl.layers.length - 1];
    if (!layer || layerArea + foot > area * fill) {
      const tooHigh = maxH != null && pl.heightCm + u.heightCm > maxH;
      if (layer && (tooHigh || !belowAllows(pl))) pl = openPallet();
      addLayer(pl, u.heightCm);
      layer = pl.layers[pl.layers.length - 1]!;
    }
    if (maxW != null && pl.cases > 0 && pl.weightKg + u.weightKg > maxW) {
      pl = openPallet();
      addLayer(pl, u.heightCm);
      layer = pl.layers[0]!;
    }
    layer.cases[u.sku] = (layer.cases[u.sku] ?? 0) + 1;
    if (u.heightCm > layer.heightCm) { pl.heightCm = round(pl.heightCm + u.heightCm - layer.heightCm, 2); layer.heightCm = u.heightCm; }
    layerArea += foot;
    pl.weightKg = round(pl.weightKg + u.weightKg, 2);
    pl.cases++;
    pl.mixed = skus(pl).size > 1;
  }
  for (const pl of pallets) {
    if (maxH != null && pl.heightCm > maxH) warnings.push(t('{pallet} queda de {heightCm} cm, más que el máximo de {maxH} cm.', { pallet: pl.pallet, heightCm: pl.heightCm, maxH }));
  }
  return { pallets, warnings: [...new Set(warnings)] };
}

/** 0 = va abajo, 1 = frágil, 2 = no estibar (siempre hasta arriba). */
function topRank(c: CaseSpec) {
  if (c.stackLimit === 0) return 2;
  return c.fragile ? 1 : 0;
}

/**
 * Valida una tarima ya armada contra sus límites: altura (medida o
 * calculada) y peso (de báscula o calculado). Devuelve los problemas en
 * lenguaje de piso; vacío si cumple.
 */
export function checkPallet(p: { code: string; heightCm: number | null; weightKg: number | null; heightSource: string; weightSource: string }, limits: Limits): string[] {
  const out: string[] = [];
  if (limits.maxHeightCm != null && p.heightCm != null && p.heightCm > limits.maxHeightCm + 1e-9) {
    out.push(t('La tarima {code} mide {heightCm} cm ({heightSource}) y el máximo es {maxHeightCm} cm ({sources}).', { code: p.code, heightCm: round(p.heightCm), heightSource: p.heightSource, maxHeightCm: limits.maxHeightCm, sources: limits.sources.join(', ') || t('límite') }));
  }
  if (limits.maxWeightKg != null && p.weightKg != null && p.weightKg > limits.maxWeightKg + 1e-9) {
    out.push(t('La tarima {code} pesa {weightKg} kg ({weightSource}) y el máximo es {maxWeightKg} kg ({sources}).', { code: p.code, weightKg: round(p.weightKg, 2), weightSource: p.weightSource, maxWeightKg: limits.maxWeightKg, sources: limits.sources.join(', ') || t('límite') }));
  }
  return out;
}
