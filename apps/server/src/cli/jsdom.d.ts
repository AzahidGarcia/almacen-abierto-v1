// Tipos mínimos de jsdom para cli/diagramas-docs.ts: el paquete no trae los
// suyos y así no se agrega otra dependencia (@types/jsdom). Solo describe lo
// que ese script usa; si un día se instala @types/jsdom, este archivo se borra.
declare module 'jsdom' {
  export class JSDOM {
    constructor(html?: string);
    /** Ventana simulada (se copia a globalThis para que mermaid la encuentre). */
    readonly window: { document: unknown };
  }
}
