// API del paquete (para pruebas, simuladores o para incrustar el gateway en otro programa).
export { ADAPTERS, defineAdapter, findAdapter } from './adapters/index.js';
export type { AdapterContext, AdapterDefinition, CheckResult } from './adapters/index.js';
export { formatCheck, runCheck, type CheckLine } from './check.js';
export { ConfigError, loadConfig, resolveToken, validateConfig, type DeviceConfig, type GatewayConfig } from './config.js';
export { Gateway } from './gateway.js';
export { createLogger, silentLogger, withErrorReporting, type Logger } from './log.js';
export { CommandJournal, EventQueue } from './queue.js';
export { DeviceRunner, GATEWAY_VERSION } from './runner.js';
// Simuladores (para probar sin hardware, también desde las pruebas del servidor).
export { startPrinterSim, type PrinterSim } from './simulators/printer.js';
export { startScaleSim, type ScaleSim } from './simulators/scale.js';
