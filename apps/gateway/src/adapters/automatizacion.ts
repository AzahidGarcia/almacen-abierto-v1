// Registro de los adaptadores de automatización: robots (VDA 5050), PLC de
// bandas y sorters (OPC UA y Modbus TCP), módulos de luces y voz.
//
// Estos adaptadores validan su propia configuración dentro de start() y
// necesitan el código del equipo en esa configuración. Aquí se envuelven para
// que el gateway los use igual que los demás: el código del equipo se toma del
// contexto y se agrega a las opciones antes de arrancar.
import type { DeviceAdapter, DeviceKind } from '@almacen/device-contract';
import type { AdapterContext, AdapterDefinition } from './types.js';
import { createVda5050Adapter } from './vda5050.js';
import { createOpcUaPlcAdapter } from './opcua-plc.js';
import { createModbusPlcAdapter } from './modbus-plc.js';
import { createLightModulesAdapter } from './light-modules.js';
import { createVoiceTcpAdapter } from './voice-tcp.js';

/** Envuelve un adaptador para agregar deviceCode a su configuración. */
function conCodigo(
  name: string,
  kinds: readonly DeviceKind[],
  description: string,
  crear: () => DeviceAdapter,
): AdapterDefinition {
  return {
    name,
    kinds,
    description,
    create(ctx: AdapterContext): DeviceAdapter {
      const interno = crear();
      return {
        name: interno.name,
        kinds: interno.kinds,
        start: (config, emit) => interno.start({ ...config, deviceCode: ctx.deviceCode }, emit),
        send: (cmd) => interno.send(cmd),
        stop: () => interno.stop(),
      };
    },
  };
}

export const vda5050 = conCodigo('vda5050', ['robot_fleet'],
  'Flota de robots AMR/AGV por VDA 5050 2.x sobre MQTT (órdenes, cancelación y estado).', () => createVda5050Adapter());
export const opcuaPlc = conCodigo('opcua-plc', ['conveyor', 'sorter'],
  'Banda o sorter con PLC por OPC UA: carril de desvío, confirmación y lecturas del túnel.', () => createOpcUaPlcAdapter());
export const modbusPlc = conCodigo('modbus-plc', ['conveyor', 'sorter'],
  'Banda o sorter con PLC por Modbus TCP: carril de desvío y confirmación por registros.', () => createModbusPlcAdapter());
export const lightModules = conCodigo('light-modules', ['light_module'],
  'Módulos de luces (pick/put-to-light) por TCP con plantillas configurables y botón de confirmar.', () => createLightModulesAdapter());
export const voiceTcp = conCodigo('voice-tcp', ['voice'],
  'Terminal de voz por TCP (una línea JSON por mensaje): instrucción hablada y confirmación.', () => createVoiceTcpAdapter());
