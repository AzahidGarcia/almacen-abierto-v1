// Límite de intentos de entrada por pistola (por su dirección de red).
//
// Todas las pistolas del modo terminal llegan al servidor del WMS desde la
// misma dirección (la del servidor de terminal), así que el límite por
// dirección del WMS no distingue una pistola de otra. Aquí sí: cada pistola
// tiene TERMINAL_INTENTOS_MAX intentos fallidos (10) cada 15 minutos. Además
// el WMS sigue bloqueando la cuenta tras varios intentos fallidos.
export class LimiteEntradas {
  private fallos = new Map<string, number[]>();

  constructor(private max = 10, private ventanaMs = 15 * 60_000) {}

  private recientes(origen: string) {
    const desde = Date.now() - this.ventanaMs;
    const lista = (this.fallos.get(origen) ?? []).filter((t) => t > desde);
    if (lista.length) this.fallos.set(origen, lista);
    else this.fallos.delete(origen);
    return lista;
  }

  /** true si esa pistola ya no puede intentar por ahora. */
  bloqueado(origen: string) {
    return this.recientes(origen).length >= this.max;
  }

  /** Anota un intento fallido. */
  fallo(origen: string) {
    this.fallos.set(origen, [...this.recientes(origen), Date.now()]);
  }
}
