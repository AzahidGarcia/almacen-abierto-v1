// Registro de escenarios por nicho: `pnpm seed:nicho <nombre>` los busca aquí.
// Para agregar uno: crea su archivo (montar + día), agrégalo a esta lista y
// escribe su prueba en test/nichos.test.ts.
import type { Services } from '../../modules/index.js';
import type { Actor } from '../../core/types.js';
import type { DiaStats, Equipo, Tamano } from './comun.js';
import { diaFarmacia, montarFarmacia } from './farmacia.js';
import { diaFrio, montarFrio } from './frio.js';
import { diaModa, montarModa } from './moda.js';
import { diaRefacciones, montarRefacciones } from './refacciones.js';

export interface EscenarioNicho {
  nombre: string;
  descripcion: string;
  /** Código del almacén que monta. */
  almacen: string;
  montar: (services: Services, admin: Actor, tamano: Tamano) => Promise<Equipo>;
  dia: (services: Services, s: never, dia?: number) => Promise<DiaStats>;
}

export const NICHOS_DEMO: Record<string, EscenarioNicho> = {
  farmacia: {
    nombre: 'farmacia', almacen: 'FAR', montar: montarFarmacia, dia: diaFarmacia as EscenarioNicho['dia'],
    descripcion: 'CEDIS farmacéutico: cuarentena con liberación sanitaria, red fría 2-8 °C, jaula de controlados, FEFO y retención de lote.',
  },
  frio: {
    nombre: 'frio', almacen: 'CFR', montar: montarFrio, dia: diaFrio as EscenarioNicho['dia'],
    descripcion: 'Frigorífico: cámaras de refrigeración y congelación, temperatura al recibir, FEFO con vida mínima por familia y merma por caducidad.',
  },
  moda: {
    nombre: 'moda', almacen: 'MOD', montar: montarModa, dia: diaModa as EscenarioNicho['dia'],
    descripcion: 'E-commerce de moda: SKU por estilo-color-talla, pedidos de una pieza, empaque pieza por pieza y devoluciones con RMA.',
  },
  refacciones: {
    nombre: 'refacciones', almacen: 'REF', montar: montarRefacciones, dia: diaRefacciones as EscenarioNicho['dia'],
    descripcion: 'Refacciones: partes chicas, rack de llantas, acumuladores en zona para corrosivos, FIFO por fabricación, faltantes y cascos.',
  },
};
