// Estadística clásica, sin servicios externos: pronóstico de demanda y
// detección de valores raros. Todo es explicable con una hoja de cálculo.
//
// Funciones puras (sin base de datos). Las usa modules/analytics.ts para
// las consultas de pronóstico, punto de reorden, valores raros y slotting.
import { t } from '../idiomas/index.js';

export function mean(xs: number[]) {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function std(xs: number[]) {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

/**
 * Pronóstico con suavizamiento exponencial (Holt: nivel + tendencia) y un
 * factor por día de la semana cuando hay al menos 4 semanas de historia.
 * Devuelve el pronóstico diario y el error típico de los últimos días.
 */
export function forecast(daily: number[], horizon: number, alpha = 0.3, beta = 0.1) {
  const n = daily.length;
  if (n === 0) return { values: Array(horizon).fill(0) as number[], errorStd: 0, method: t('sin historia') };
  // Factores semanales: promedio del día de la semana entre el promedio general.
  const overall = mean(daily) || 1;
  const seasonal = Array(7).fill(1) as number[];
  const useSeason = n >= 28 && mean(daily) > 0;
  if (useSeason) {
    for (let d = 0; d < 7; d += 1) {
      const same = daily.filter((_, i) => i % 7 === d);
      seasonal[d] = mean(same) / overall || 1;
    }
  }
  const deseason = daily.map((v, i) => v / (seasonal[i % 7] || 1));
  let level = deseason[0]!;
  let trend = n > 1 ? deseason[1]! - deseason[0]! : 0;
  const errors: number[] = [];
  for (let i = 1; i < n; i += 1) {
    const predicted = (level + trend) * (seasonal[i % 7] || 1);
    errors.push(daily[i]! - predicted);
    const prev = level;
    level = alpha * deseason[i]! + (1 - alpha) * (level + trend);
    trend = beta * (level - prev) + (1 - beta) * trend;
  }
  const values = Array.from({ length: horizon }, (_, h) => Math.max(0, (level + trend * (h + 1)) * (seasonal[(n + h) % 7] || 1)));
  return { values, errorStd: std(errors.slice(-28)), method: useSeason ? t('Holt con estacionalidad semanal') : t('Holt') };
}

/**
 * Punto de reorden con nivel de servicio: demanda durante el tiempo de
 * reposición más un inventario de seguridad (z · error · √tiempo).
 */
export function reorderPoint(dailyForecast: number, errorStd: number, leadTimeDays: number, serviceZ = 1.65) {
  const safety = serviceZ * errorStd * Math.sqrt(leadTimeDays);
  return { reorderPoint: Math.ceil(dailyForecast * leadTimeDays + safety), safetyStock: Math.ceil(safety) };
}

/** Marca los valores que se alejan más de `threshold` desviaciones del resto. */
export function zScores<T>(items: T[], value: (t: T) => number, threshold = 3) {
  const xs = items.map(value);
  const m = mean(xs);
  const s = std(xs);
  return items.map((it, i) => ({ item: it, z: s ? (xs[i]! - m) / s : 0 })).filter((r) => Math.abs(r.z) >= threshold);
}

/**
 * Sugerencias de reubicación (slotting): lo que más se surte debe estar en
 * las ubicaciones de surtido más cercanas (menor secuencia de recorrido).
 */
export function slottingSuggestions(
  items: { sku: string; picks: number; location: string; sequence: number }[],
  locations: { code: string; sequence: number }[],
  maxMoves = 20,
) {
  const ranked = [...items].sort((a, b) => b.picks - a.picks);
  const slots = [...locations].sort((a, b) => a.sequence - b.sequence);
  const out: { sku: string; picks: number; from: string; to: string; stepsSaved: number }[] = [];
  ranked.forEach((it, i) => {
    const ideal = slots[i];
    if (ideal && ideal.code !== it.location && ideal.sequence < it.sequence) {
      out.push({ sku: it.sku, picks: it.picks, from: it.location, to: ideal.code, stepsSaved: (it.sequence - ideal.sequence) * it.picks });
    }
  });
  return out.sort((a, b) => b.stepsSaved - a.stepsSaved).slice(0, maxMoves);
}
