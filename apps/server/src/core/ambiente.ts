// Marca de ambiente: producción, pruebas, desarrollo o archivo histórico.
//
// Casi todas las empresas tienen varias copias del sistema: una donde se
// trabaja de verdad (producción) y otras para probar cambios, desarrollar o
// consultar lo viejo. Si alguien confunde una con otra puede, por ejemplo,
// mandar un pedido de prueba al ERP real o imprimir etiquetas en la planta.
//
// Por eso cada servidor declara en qué ambiente está con la variable APP_ENV:
//   APP_ENV=produccion | pruebas | desarrollo | archivo
// La web lo muestra en la barra de arriba con un color distinto y, fuera de
// producción, las salidas hacia afuera (webhooks a otros sistemas e
// impresión directa a impresoras de la planta) quedan BLOQUEADAS salvo que se
// habiliten a propósito con PERMITIR_SALIDAS:
//   PERMITIR_SALIDAS=webhooks,impresoras    (o "todas")
//
// Sin APP_ENV el servidor se comporta como hasta ahora (sin marca y sin
// bloqueo) para no romper instalaciones existentes, y /api/doctor avisa que
// falta definirla.
import { m, minuscula, t } from '../idiomas/index.js';

export type AppEnv = 'produccion' | 'pruebas' | 'desarrollo' | 'archivo';
export type Salida = 'webhooks' | 'impresoras';

/** Cómo se ve cada ambiente en la barra de la app. */
export const AMBIENTES: Record<AppEnv, { label: string; color: string; descripcion: string }> = {
  produccion: { label: m('Producción'), color: '#1f7a3a', descripcion: m('Operación real: aquí se recibe, surte y embarca de verdad.') },
  pruebas: { label: m('Pruebas'), color: '#b45309', descripcion: m('Copia para probar cambios antes de llevarlos a producción. Nada sale hacia afuera.') },
  desarrollo: { label: m('Desarrollo'), color: '#6d28d9', descripcion: m('Para programar y experimentar. Los datos pueden ser inventados.') },
  archivo: { label: m('Archivo histórico'), color: '#475569', descripcion: m('Solo consulta de operación vieja. No se captura nada aquí.') },
};

const SINONIMOS: Record<string, AppEnv> = {
  produccion: 'produccion', 'producción': 'produccion', prod: 'produccion', production: 'produccion',
  pruebas: 'pruebas', prueba: 'pruebas', test: 'pruebas', qa: 'pruebas', staging: 'pruebas',
  desarrollo: 'desarrollo', dev: 'desarrollo', development: 'desarrollo',
  archivo: 'archivo', archive: 'archivo', archiving: 'archivo', historico: 'archivo', 'histórico': 'archivo',
};

/** Ambiente declarado en APP_ENV, o null si no se definió. Un valor desconocido se trata como pruebas (lo más seguro). */
export function appEnv(env: NodeJS.ProcessEnv = process.env): AppEnv | null {
  const raw = env.APP_ENV?.trim().toLowerCase();
  if (!raw) return null;
  return SINONIMOS[raw] ?? 'pruebas';
}

/**
 * ¿Puede salir este tipo de mensaje hacia afuera? En producción (o sin
 * APP_ENV) sí. En los demás ambientes solo si PERMITIR_SALIDAS lo incluye.
 */
export function salidaPermitida(salida: Salida, env: NodeJS.ProcessEnv = process.env): boolean {
  const amb = appEnv(env);
  if (amb === null || amb === 'produccion') return true;
  const permitidas = (env.PERMITIR_SALIDAS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  return permitidas.includes('todas') || permitidas.includes(salida);
}

/** Mensaje claro cuando una salida se bloquea por el ambiente. */
export function motivoBloqueo(salida: Salida, env: NodeJS.ProcessEnv = process.env): string {
  const amb = appEnv(env) ?? 'pruebas';
  const que = salida === 'webhooks' ? t('el envío de mensajes a otros sistemas') : t('la impresión directa a impresoras de planta');
  return t('Ambiente de {label}: {que} está bloqueado para no afectar la operación real. Si de verdad lo necesitas aquí, habilítalo con PERMITIR_SALIDAS={salida}.', { label: minuscula(AMBIENTES[amb].label), que, salida });
}

/** Lo que la web necesita para pintar la marca. Público: no revela nada sensible. */
export function infoAmbiente(env: NodeJS.ProcessEnv = process.env) {
  const amb = appEnv(env);
  if (!amb) return { ambiente: null, label: null, color: null, descripcion: null, salidas: { webhooks: true, impresoras: true } };
  return {
    ambiente: amb,
    ...AMBIENTES[amb],
    salidas: { webhooks: salidaPermitida('webhooks', env), impresoras: salidaPermitida('impresoras', env) },
  };
}
