// Modo terminal de la pistola (VT100/VT220 por SSH o telnet). Ver sesion.ts.
export { leerConfig, type ConfigTerminal } from './config.js';
export { iniciarServidorTerminal, AVISO_TELNET, type ServidorTerminal } from './servidor.js';
export { Pantalla, TerminalVirtual, acomodar, aTexto, partir, tamanoPantalla, PERFILES, type Vista } from './pantalla.js';
export { LectorTeclas, mapaDeTeclas, TECLAS_DE_FABRICA } from './teclas.js';
export { SesionRf } from './sesion.js';
