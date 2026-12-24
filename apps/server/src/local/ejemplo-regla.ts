// Ejemplo de regla propia escrita en TypeScript (capa local).
//
// Cuándo escribir una regla en código en vez de JSON: cuando necesitas algo
// que el lenguaje JSON no tiene, por ejemplo contar, sumar o comparar dos
// campos entre sí. Usa el MISMO punto de enganche y las MISMAS acciones que
// una regla JSON, y pasa por las mismas protecciones del motor: lo que
// devuelve se valida con el catálogo de acciones, si lanza un error se
// registra y se aplica su onError, y nunca puede saltarse las validaciones
// del núcleo (corre después de ellas).
//
// Caso real: en la cara de surtido (ubicaciones "pick") de una tienda o de un
// e-commerce no se quieren más de 2 artículos distintos por hueco, porque el
// surtidor se equivoca de producto. Con JSON no se puede "contar" cuántos
// SKUs hay; en código sí.
//
// Para activarla en tu instalación, agrégala a loadLocalModules() en
// src/local/index.ts:
//
//   import { reglaMaxSkusEnSurtido } from './ejemplo-regla.js';
//   export function loadLocalModules() { return [reglaMaxSkusEnSurtido]; }
//
// Para probarla, mira apps/server/test/reglas-propias.test.ts ("regla en código").
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import type { ModuleRegistrar } from '../modules/index.js';

/** Máximo de artículos distintos por ubicación de surtido. */
export const MAX_SKUS_EN_SURTIDO = 2;

export const CODIGO_REGLA_SKUS = 'local.max_skus_surtido';

/** Registra la regla. Es un ModuleRegistrar para poder ponerla en loadLocalModules(). */
export const reglaMaxSkusEnSurtido: ModuleRegistrar = () => {
  unregisterCodeRule(CODIGO_REGLA_SKUS); // por si se registra dos veces (pruebas, recarga)
  registerCodeRule({
    code: CODIGO_REGLA_SKUS,
    name: `Máximo ${MAX_SKUS_EN_SURTIDO} artículos distintos por ubicación de surtido`,
    hook: 'location.validate',
    priority: 50,
    // Si algo falla al evaluarla, no detener la operación (solo queda en la bitácora).
    onError: 'ignore',
    async evaluate({ get }) {
      // get() lee los mismos campos que el editor de reglas (ver view.rule_catalog).
      if ((await get('location.role')) !== 'pick') return null;
      const sku = (await get('item.sku')) as string;
      const skus = ((await get('location.contents.skus')) as string[]) ?? [];
      if (skus.includes(sku) || skus.length < MAX_SKUS_EN_SURTIDO) return null;
      const code = await get('location.code');
      return [{
        action: 'block',
        message: `La ubicación de surtido ${code} ya tiene ${skus.length} artículos distintos (${skus.join(', ')}); el máximo es ${MAX_SKUS_EN_SURTIDO}.`,
      }];
    },
  });
};
