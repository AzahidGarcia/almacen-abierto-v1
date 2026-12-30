// Sesión de una persona en el modo terminal: entrar, elegir flujo, tomar
// tarea, capturar cada paso y mandar el comando.
//
// Es la misma pistola que apps/web/src/rf/RfRunner.tsx, sin React: cada
// paso lo decide el motor puro rf-engine.ts (el mismo archivo que usa la
// pistola del navegador) y el comando se arma con buildCommandInput (también
// del motor). Los flujos salen de view.rf_flows, que ya trae las variantes de
// Personalizar y los flujos publicados desde el Diseñador. Así un flujo
// personalizado funciona igual en navegador y en terminal.
//
// La sesión vive en el proceso del servidor de terminal, no en la conexión:
// si la pistola pierde la señal, la tarea en curso se conserva y se retoma al
// volver a entrar (ver registro.ts). Cada comando se manda con una llave de
// idempotencia que se guarda antes de mandarlo; si hay que reintentar, se
// usa la misma y el servidor no lo aplica dos veces.
import {
  CHOICE_LABEL, buildCommandInput, checkValue, choiceLabel, countLine, doneMessage, gs1Values, isVisible, needsItemInfo, nextIndex, parseGs1,
  speedFor, suggested, type EngineStep, type ItemInfo, type LineState, type RfSpeed, type SpeedSetting,
} from '../../server/src/modules/rf-engine.js';
import { pasosTraducidos, traduceRevision } from '../../web/src/rf/textos-motor.js';
import { ClienteApi, ErrorApi, nuevaLlave, type ResultadoComando } from './api.js';
import type { Vista } from './pantalla.js';
import { IDIOMAS, IDIOMA_BASE, idiomaValido, m, nombreIdioma, pideUnicode, traductorDe, type Idioma, type Traductor } from './textos.js';
import { NOMBRE_ACCION, teclaDe, type Accion, type MapaTeclas, type Tecla } from './teclas.js';

/** Un flujo como lo regresa view.rf_flows (igual que RfFlow de RfRunner.tsx). */
export interface FlujoRf {
  id: string; title: string; icon: string; command: string; permission: string; taskKind?: string;
  taskSource?: { query: string; claim: string; release: string };
  setup?: { command: string; steps: EngineStep[]; resultField: string; inputField: string; done?: string };
  steps: EngineStep[]; linesField?: string; repeat?: boolean; requireScan?: boolean; done?: string;
}
type Tarea = Record<string, string | number | null> & { id: string };

/** Recibo y devolución: al terminar se cierran (igual que la pistola del navegador). */
const CERRAR_PREVIO: Record<string, { command: string; field: string; label: string }> = {
  receive: { command: 'receipt.close', field: 'receiptId', label: m('Cerrar recibo') },
  return_receive: { command: 'rma.receive_close', field: 'returnReceiptId', label: m('Cerrar recepción') },
};

/** Botones de excepción de la pistola, por tipo de tarea (los mismos de RfRunner.tsx). */
type Excepcion = { id: string; etiqueta: string; pide?: { etiqueta: string; tipo: 'number' | 'text'; valor: string } };

type Modo =
  | 'usuario' | 'clave' | 'totp' | 'almacen' | 'menu' | 'tareas' | 'paso' | 'regla' | 'excepciones' | 'excepcion_dato'
  | 'reintentar' | 'idioma' | 'ayuda' | 'adios';

/** Comando que se está mandando o que falló por red (se reintenta con la misma llave). */
interface Pendiente {
  nombre: string; payload: Record<string, unknown>; llave: string; setup: boolean;
  ruleData?: Record<string, string>; summary?: Record<string, unknown>;
  /** Qué hacer al terminar bien (si no es un paso normal del flujo). */
  alTerminar?: (out: ResultadoComando) => Promise<void> | void;
}

const lleno = (v: unknown) => v !== undefined && v !== null && v !== '';

export interface OpcionesSesion {
  teclas: MapaTeclas;
  /** Se llama al entrar: puede regresar una sesión anterior de la misma persona para retomarla. */
  alEntrar?: (usuario: string, nueva: SesionRf) => SesionRf | null;
  /** Milisegundos que espera la consulta del artículo (después se pregunta todo). */
  esperaArticuloMs?: number;
  /** Límite de intentos fallidos de esta pistola (por su dirección). */
  limite?: { bloqueado(): boolean; fallo(): void };
  /** Idioma con el que empieza (TERMINAL_IDIOMA). */
  idioma?: Idioma;
  /** Idioma que esta persona usó la última vez, si se recuerda; y cómo recordarlo. */
  idiomaDe?: { leer(usuario: string): Idioma | undefined; guardar(usuario: string, idioma: Idioma): void };
  /** La pistola acepta acentos y otros alfabetos (TERMINAL_ACENTOS). */
  unicode?: boolean;
}

export class SesionRf {
  // --- quién y dónde ---
  usuario = '';
  private clave = '';
  private fallidos = 0;
  almacen: string | null = null;
  almacenes: { code: string; name: string }[] = [];
  permisos: string[] = [];
  private comandosConAlmacen = new Set<string>();
  private hayRfScan = false;
  flujos: FlujoRf[] = [];
  private ajusteVelocidad: SpeedSetting | null = null;

  // --- flujo en curso (mismos nombres que RfRunner.tsx) ---
  flujo: FlujoRf | null = null;
  private speed: RfSpeed = speedFor(null, '');
  tarea: Tarea | null = null;
  tareas: Tarea[] = [];
  setupId: string | null = null;
  values: Record<string, string> = {};
  private typed: Record<string, boolean> = {};
  lines: Record<string, unknown>[] = [];
  idx: number | null = null;
  private history: number[] = [];
  private extras = false;
  private item: ItemInfo | null = null;
  private pendingConfirm: string | null = null;
  private mismatch: string | null = null;
  private ruleAsk: { fields: { field: string; label: string }[]; pendiente: Pendiente; data: Record<string, string> } | null = null;
  private countInfo: { reason: string | null; attempt: number; expected: { sku: string; lot_code: string | null; qty: number }[] | null } | null = null;
  private itemCache = new Map<string, ItemInfo | null>();

  // --- pantalla ---
  modo: Modo = 'usuario';
  private modoAntesDeAyuda: Modo = 'usuario';
  /** Si la sesión del servidor expiró a media tarea, a dónde volver al entrar otra vez. */
  private modoAntesDeExpirar: Modo | null = null;
  private usuarioExpirado: string | null = null;
  entrada = '';
  /** true mientras la entrada muestra un valor sugerido: la primera tecla lo reemplaza. */
  private sugerido = false;
  /** Cuándo llegó cada letra de la entrada (para distinguir escáner de persona). */
  private tiempos: number[] = [];
  mensaje: Vista['mensaje'] = null;
  /** Cuenta los errores: la conexión suena (BEL) cuando cambia. */
  errores = 0;
  ocupado = false;
  pagina = 0;
  private paginaAyuda = 0;
  private filasAyuda = 6;
  private excepcion: Excepcion | null = null;
  pendiente: Pendiente | null = null;
  /** Si al entrar se encontró una sesión anterior de la misma persona, la conexión cambia a esa. */
  reemplazo: SesionRf | null = null;
  /** Comandos mandados (nombre y entrada): lo usan las pruebas de paridad con la pistola del navegador. */
  enviados: { nombre: string; payload: Record<string, unknown>; llave: string }[] = [];

  /** Las teclas se atienden una por una (una sesión puede tener dos conexiones un instante al retomar). */
  private cola: Promise<void> = Promise.resolve();

  // --- idioma ---
  idioma: Idioma = IDIOMA_BASE;
  private tr: Traductor = traductorDe(IDIOMA_BASE);
  /** true si la persona lo eligió en esta conexión (entonces no se cambia por el que tenía guardado). */
  private idiomaElegido = false;
  /** Administración fijó el idioma de quien entró: F7 no lo cambia. */
  private idiomaBloqueado = false;
  private modoAntesDeIdioma: Modo = 'usuario';
  private pasosCache: { de: EngineStep[]; idioma: Idioma; pasos: EngineStep[] } | null = null;

  constructor(public api: ClienteApi, private opciones: OpcionesSesion) {
    this.ponerIdioma(opciones.idioma ?? IDIOMA_BASE);
  }

  /** Traduce un texto de la terminal al idioma de esta sesión. */
  t(texto: string, vars?: Parameters<Traductor['t']>[1], contexto?: string): string {
    return this.tr.t(texto, vars, contexto);
  }

  /** Cambia el idioma de la pantalla y el que se le pide al servidor (errores, flujos). */
  ponerIdioma(idioma: Idioma) {
    this.idioma = idioma;
    this.tr = traductorDe(idioma);
    this.api.ponerIdioma(idioma);
  }

  /** ¿Esta pantalla se manda en UTF-8? (porque la pistola lo acepta o porque el idioma no cabe en ASCII) */
  get unicode() {
    return !!this.opciones.unicode || pideUnicode(this.idioma);
  }

  // =====================================================================
  // Entrada de teclas
  // =====================================================================

  /** Atiende una tecla (o una acción ya traducida). Regresa cuando terminó todo lo que provocó. */
  atender(t: Tecla | { tipo: 'accion'; accion: Accion }): Promise<void> {
    const sigue = this.cola.then(() => this.atenderAhora(t)).catch((e: unknown) => this.error(e));
    this.cola = sigue;
    return sigue;
  }

  private async atenderAhora(t: Tecla | { tipo: 'accion'; accion: Accion }) {
    if (this.modo === 'adios') return;
    // En la ayuda, cualquier tecla pasa a la siguiente página o regresa (y no se anota como captura).
    if (this.modo === 'ayuda' && t.tipo !== 'accion') {
      if ((this.paginaAyuda + 1) * this.filasAyuda < this.lineasAyuda().length) this.paginaAyuda++;
      else this.modo = this.modoAntesDeAyuda;
      return;
    }
    if (t.tipo === 'caracter') {
      if (this.sugerido) {
        this.entrada = '';
        this.sugerido = false;
        this.tiempos = [];
      }
      if (this.entrada.length < 200) {
        this.entrada += t.ch;
        this.tiempos.push(t.en ?? Date.now());
      }
      return;
    }
    if (t.tipo === 'borrar') {
      if (this.sugerido) {
        this.entrada = '';
        this.sugerido = false;
        this.tiempos = [];
      } else {
        this.entrada = this.entrada.slice(0, -1);
        this.tiempos.pop();
      }
      return;
    }
    if (t.tipo === 'especial') return; // teclas sin acción asignada (flechas, etc.)
    if (t.tipo === 'accion') return this.accion(t.accion);
    // Enter. ¿Lo mandó el escáner? Igual que ScanField.tsx: 4 o más teclas
    // con menos de 35 ms en promedio entre una y otra (el escáner "teclea" en
    // milisegundos y en la terminal suele llegar todo en un solo paquete).
    const gaps = this.tiempos.slice(1).map((x, i) => x - this.tiempos[i]!);
    const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
    const escaneado = gaps.length >= 3 && avg < 35;
    // La contraseña va tal cual (puede llevar espacios); lo demás sin espacios en las orillas.
    const valor = this.modo === 'clave' ? this.entrada : this.entrada.trim();
    this.entrada = '';
    this.sugerido = false;
    this.tiempos = [];
    await this.enter(valor, escaneado);
  }

  private async enter(valor: string, escaneado = false) {
    switch (this.modo) {
      case 'usuario':
        if (!valor) return this.aviso(this.t('Escribe tu usuario.'));
        this.usuario = valor.toLowerCase();
        this.mensaje = null;
        this.modo = 'clave';
        return;
      case 'clave':
        if (!valor) return this.aviso(this.t('Escribe tu contraseña.'));
        this.clave = valor;
        return this.entrar();
      case 'totp':
        return this.entrar(valor);
      case 'almacen': {
        const w = this.elegido(valor, this.almacenes);
        if (w === 'pagina') return;
        if (!w) return this.aviso(this.t('Escribe el número del almacén.'));
        this.almacen = w.code;
        return this.irAlMenu();
      }
      case 'menu': {
        const lista = this.flujosPermitidos();
        // Enter vacío en la última página: vuelve a leer los flujos (aparece uno recién publicado).
        if (!valor && (this.pagina + 1) * this.porPagina >= lista.length) return this.irAlMenu();
        const f = this.elegido(valor, lista);
        if (f === 'pagina') return;
        if (!f) return this.aviso(this.t('Escribe el número del flujo.'));
        return this.abrirFlujo(f);
      }
      case 'tareas': {
        if (!valor) {
          // Enter vacío: siguiente página o, si ya no hay más, vuelve a cargar la lista.
          if ((this.pagina + 1) * this.porPagina < this.tareas.length) this.pagina++;
          else {
            this.pagina = 0;
            await this.cargarTareas();
          }
          return;
        }
        const n = Number(valor);
        const tk = Number.isInteger(n) ? this.tareas[n - 1] : undefined;
        if (!tk) return this.aviso(this.t('Escribe el número de la tarea.'));
        return this.tomar(tk);
      }
      case 'paso':
        return this.aceptar(valor, escaneado);
      case 'regla':
        return this.contestarRegla(valor);
      case 'excepciones': {
        const lista = this.excepciones();
        const n = Number(valor);
        const ex = Number.isInteger(n) ? lista[n - 1] : undefined;
        if (!ex) return this.aviso(this.t('Escribe el número de la opción.'));
        return this.elegirExcepcion(ex);
      }
      case 'excepcion_dato':
        return this.hacerExcepcion(this.excepcion!, valor || this.excepcion!.pide?.valor || '');
      case 'idioma': {
        const i = this.elegido(valor, [...IDIOMAS]);
        if (i === 'pagina') return;
        if (!i) return this.aviso(this.t('Escribe el número del idioma.'));
        this.ponerIdioma(i.codigo);
        this.mensaje = null;
        this.pagina = 0;
        this.modo = this.modoAntesDeIdioma;
        if (this.usuario && this.modo !== 'usuario') {
          // Ya entró: se guarda en su cuenta y la sigue a cualquier equipo (web o pistola).
          this.opciones.idiomaDe?.guardar(this.usuario, i.codigo);
          await this.guardarIdiomaEnCuenta(i.codigo);
        } else this.idiomaElegido = true; // aún no entra: se guarda en su cuenta al entrar
        // Los nombres de los flujos vienen del servidor: se piden otra vez en el idioma nuevo.
        if (this.modo === 'menu') return this.irAlMenu();
        return;
      }
      case 'reintentar':
        if (this.pendiente) return this.enviar(this.pendiente);
        this.modo = 'paso';
        return;
    }
  }

  private async accion(a: Accion) {
    if (a === 'redibujar') return; // la conexión vuelve a pintar todo
    if (a === 'ayuda') {
      this.paginaAyuda = 0;
      if (this.modo !== 'ayuda') this.modoAntesDeAyuda = this.modo;
      this.modo = this.modo === 'ayuda' ? this.modoAntesDeAyuda : 'ayuda';
      return;
    }
    if (this.modo === 'ayuda') {
      this.modo = this.modoAntesDeAyuda;
      return;
    }
    switch (a) {
      case 'idioma':
        // Solo donde no hay una captura a medias: en la entrada, los almacenes y el menú.
        if (this.modo === 'usuario' || this.modo === 'almacen' || this.modo === 'menu') {
          // Ya entró y administración le fijó el idioma: se avisa y no cambia.
          if (this.modo !== 'usuario' && this.idiomaBloqueado) return this.aviso(this.t('Administración fijó tu idioma.'));
          this.modoAntesDeIdioma = this.modo;
          this.modo = 'idioma';
          this.entrada = '';
          this.pagina = 0;
          this.mensaje = null;
        }
        return;
      case 'cancelar':
        // Borra lo tecleado; si no había nada, cancela la línea (no se manda nada).
        if (this.entrada) {
          this.entrada = '';
          this.sugerido = false;
          return;
        }
        if (this.modo === 'regla') {
          this.ruleAsk = null;
          this.modo = 'paso';
          return;
        }
        if (this.modo === 'excepciones' || this.modo === 'excepcion_dato') {
          this.modo = 'paso';
          return;
        }
        if (this.modo === 'paso') {
          this.resetSteps();
          this.mensaje = { tipo: 'aviso', texto: this.t('Línea cancelada: no se mandó nada.') };
        }
        return;
      case 'atras':
        return this.atras();
      case 'salir':
        return this.salir();
      case 'saltar':
        if (this.modo === 'paso') return this.saltar();
        return;
      case 'mas':
        if (this.modo === 'paso' && this.speed.extrasOnDemand && !this.extras) {
          // "Más datos": muestra los pasos de excepción (daño, unidad, notas) solo en esta línea.
          this.extras = true;
          this.mostrarPaso();
        }
        return;
      case 'acciones':
        if ((this.modo === 'paso' || this.modo === 'excepciones') && this.excepciones().length) {
          this.modo = this.modo === 'excepciones' ? 'paso' : 'excepciones';
          this.mensaje = null;
        }
        return;
      case 'terminar':
        if (this.modo !== 'paso') return;
        if (this.flujo?.linesField && this.idx !== null && !this.enPrevio) return this.terminarConteo();
        if (this.setupId && this.flujo?.repeat) return this.cerrarPrevio();
        return;
    }
  }

  // =====================================================================
  // Entrar, almacén y menú
  // =====================================================================

  private async entrar(totp?: string) {
    if (this.opciones.limite?.bloqueado()) {
      this.clave = '';
      this.modo = 'usuario';
      return this.aviso(this.t('Demasiados intentos fallidos desde esta pistola. Espera 15 minutos.'));
    }
    this.ocupado = true;
    try {
      const out = await this.api.entrar(this.usuario, this.clave, totp);
      if (out.mustChangePassword) {
        await this.api.salir();
        this.modo = 'usuario';
        return this.aviso(this.t('Debes cambiar tu contraseña: entra una vez desde el navegador.'));
      }
    } catch (e) {
      if (e instanceof ErrorApi && e.code === 'mfa_required') {
        this.modo = 'totp';
        this.mensaje = { tipo: 'aviso', texto: this.t('Código de tu app de autenticación.') };
        return;
      }
      this.clave = '';
      this.modo = 'usuario';
      // Después de 5 intentos fallidos en esta conexión, se cuelga (el servidor además limita por dirección).
      if (e instanceof ErrorApi && (e.code === 'bad_credentials' || e.code === 'bad_totp')) {
        this.opciones.limite?.fallo();
        if (++this.fallidos >= 5) this.modo = 'adios';
      }
      throw e;
    } finally {
      this.ocupado = false;
    }
    this.clave = ''; // la contraseña no se guarda
    this.mensaje = null;
    await this.idiomaAlEntrar();
    if (this.modoAntesDeExpirar && this.usuarioExpirado === this.usuario) {
      // Volvió a entrar después de que expiró la sesión del servidor: sigue donde iba.
      this.modo = this.modoAntesDeExpirar;
      this.modoAntesDeExpirar = null;
      this.usuarioExpirado = null;
      this.mensaje = { tipo: 'aviso', texto: this.pendiente ? this.t('Sesión renovada. Enter reintenta el comando (no se duplica).') : this.t('Sesión renovada: sigue donde ibas.') };
      if (this.pendiente) this.modo = 'reintentar';
      return;
    }
    // Entró otra persona en la misma pistola: no hereda nada de la anterior.
    this.modoAntesDeExpirar = null;
    this.usuarioExpirado = null;
    this.flujo = null;
    this.tarea = null;
    this.pendiente = null;
    // ¿Había una sesión de esta persona (señal perdida)? Se retoma con el token nuevo.
    const vieja = this.opciones.alEntrar?.(this.usuario, this);
    if (vieja && vieja !== this) {
      vieja.ponerIdioma(this.idioma);
      await vieja.adoptar(this.api);
      this.reemplazo = vieja;
      this.modo = 'adios';
      return;
    }
    await this.cargarDatosDeSesion();
  }

  /**
   * Idioma al entrar, el mismo orden que la web (servidor: modules/idioma.ts):
   *   1. el que eligió con F7 en la entrada, justo antes de entrar (se guarda en
   *      su cuenta), salvo que administración le haya fijado uno;
   *   2. el de su cuenta; 3. el de la plataforma; 4. el de la pistola
   *      (TERMINAL_IDIOMA) o español.
   * Así una pistola compartida no hereda el idioma de quien la usó antes.
   */
  private async idiomaAlEntrar() {
    type Cuenta = { usuario: string | null; plataforma: string | null; bloqueado: boolean };
    const cuenta = await this.api.consulta<{ idioma?: Cuenta }>('view.me').then((me) => me.idioma ?? null).catch(() => null);
    const elegido = this.idiomaElegido;
    this.idiomaElegido = false; // la elección de la entrada es de esta persona, no de la siguiente
    if (!cuenta) {
      // Servidor sin idioma en la cuenta (o sin red): el que eligió o el que usó la última vez en esta terminal.
      if (elegido) this.opciones.idiomaDe?.guardar(this.usuario, this.idioma);
      else this.ponerIdioma(this.opciones.idiomaDe?.leer(this.usuario) ?? this.idioma);
      return;
    }
    this.idiomaBloqueado = cuenta.bloqueado;
    if (elegido && !cuenta.bloqueado) {
      if (this.idioma !== cuenta.usuario) await this.guardarIdiomaEnCuenta(this.idioma);
      return;
    }
    this.ponerIdioma(idiomaValido(cuenta.usuario) ?? idiomaValido(cuenta.plataforma) ?? this.opciones.idioma ?? IDIOMA_BASE);
  }

  /** Guarda el idioma en la cuenta de quien entró. Si falla (sin red), se queda solo en esta pistola. */
  private async guardarIdiomaEnCuenta(idioma: Idioma) {
    if (idioma === 'pseudo') return;
    await this.api.comando('me.set_language', { idioma }, `idioma-${this.usuario}-${Date.now()}`).catch(() => undefined);
  }

  /** Lo que se lee una vez al entrar: permisos, comandos y almacenes. */
  private async cargarDatosDeSesion() {
    const [me, meta, whs] = await Promise.all([
      this.api.consulta<{ permissions: string[] }>('view.me'),
      this.api.meta(),
      this.api.consulta<{ code: string; name: string }[]>('view.warehouses', {}),
    ]);
    this.permisos = me.permissions;
    this.comandosConAlmacen = new Set(meta.commands.filter((c) => c.input.properties?.warehouseCode).map((c) => c.name));
    this.hayRfScan = meta.queries.some((q) => q.name === 'view.rf_scan');
    this.almacenes = whs;
    this.pagina = 0;
    if (whs.length === 1) {
      this.almacen = whs[0]!.code;
      await this.irAlMenu();
    } else if (!whs.length) {
      this.modo = 'usuario';
      await this.api.salir();
      this.aviso(this.t('No tienes almacenes asignados.'));
    } else this.modo = 'almacen';
  }

  /**
   * Retoma esta sesión con el token de una conexión nueva (la persona volvió
   * a entrar). El token viejo se cierra en el servidor.
   */
  async adoptar(api: ClienteApi) {
    await this.cola.catch(() => undefined);
    const viejo = this.api;
    this.api = api;
    api.ponerIdioma(this.idioma);
    if (viejo !== api) await viejo.salir();
    this.mensaje = { tipo: 'aviso', texto: this.pendiente ? this.t('Sesión retomada. Hay un comando sin confirmar: Enter para reintentar.') : this.t('Sesión retomada donde la dejaste.') };
  }

  private hasPermission(name: string) {
    return this.permisos.some((p) => p === '*' || p === name || (p.endsWith('.*') && name.startsWith(p.slice(0, -1))));
  }

  flujosPermitidos() {
    return this.flujos.filter((f) => this.hasPermission(f.permission));
  }

  /** Menú de flujos: se vuelven a leer cada vez (un flujo recién publicado aparece al volver al menú). */
  private async irAlMenu() {
    const wh = this.almacen ?? undefined;
    const [flujos, velocidad] = await Promise.all([
      this.api.consulta<FlujoRf[]>('view.rf_flows', { warehouseCode: wh }),
      this.api.consulta<SpeedSetting>('view.rf_speed', { warehouseCode: wh }).catch(() => null),
    ]);
    this.flujos = flujos;
    this.ajusteVelocidad = velocidad;
    this.flujo = null;
    this.tarea = null;
    this.setupId = null;
    this.modo = 'menu';
    this.pagina = 0;
  }

  /** Filas por página de una lista (se ajusta al alto de la pantalla en vista()). */
  porPagina = 6;

  /** Número tecleado → elemento de la lista. Enter vacío pasa de página. */
  private elegido<T>(valor: string, lista: T[]): T | 'pagina' | null {
    if (!valor) {
      this.pagina = (this.pagina + 1) * this.porPagina < lista.length ? this.pagina + 1 : 0;
      return 'pagina';
    }
    const n = Number(valor);
    return Number.isInteger(n) ? (lista[n - 1] ?? null) : null;
  }

  // =====================================================================
  // Flujo, tareas y pasos (lógica de RfRunner.tsx)
  // =====================================================================

  private get enPrevio() {
    return !!this.flujo?.setup && !this.setupId;
  }
  private get pasos(): EngineStep[] {
    if (!this.flujo) return [];
    const de = this.enPrevio ? this.flujo.setup!.steps : this.flujo.steps;
    if (this.pasosCache?.de !== de || this.pasosCache.idioma !== this.idioma) {
      this.pasosCache = { de, idioma: this.idioma, pasos: pasosTraducidos(this.tr.t, de, CHOICE_LABEL) };
    }
    return this.pasosCache.pasos;
  }
  private get comandoActual() {
    return this.enPrevio ? this.flujo!.setup!.command : this.flujo!.command;
  }
  private lineState(vals = this.values, it = this.item, ext = this.extras): LineState {
    return { values: vals, task: this.tarea, item: it, extras: ext, speed: this.speed };
  }

  async abrirFlujo(f: FlujoRf) {
    this.flujo = f;
    // Los atajos se fijan al abrir el flujo (como en el navegador).
    this.speed = speedFor(this.ajusteVelocidad, f.id);
    this.tarea = null;
    this.setupId = null;
    this.lines = [];
    this.mensaje = null;
    this.itemCache.clear();
    if (f.taskKind) {
      this.pagina = 0;
      await this.cargarTareas();
      this.modo = 'tareas';
    } else {
      this.resetSteps();
      this.modo = 'paso';
    }
  }

  private async cargarTareas(): Promise<Tarea[]> {
    if (!this.flujo?.taskKind || !this.almacen) return [];
    const nombre = this.flujo.taskSource?.query ?? 'view.my_tasks';
    this.tareas = await this.api.consulta<Tarea[]>(nombre, { warehouseCode: this.almacen, kind: this.flujo.taskKind });
    return this.tareas;
  }

  /** Empieza una línea nueva: busca la primera pantalla (algunas se contestan solas). */
  private resetSteps() {
    const first = nextIndex(this.pasos, { values: {}, task: this.tarea, item: null, extras: false, speed: this.speed }, -1);
    this.values = first.values;
    this.typed = {};
    this.idx = first.index;
    this.history = [];
    this.extras = false;
    this.item = null;
    this.pendingConfirm = null;
    this.mismatch = null;
    this.mostrarPaso();
  }

  /** Pone el valor sugerido del paso en la entrada (Enter lo acepta; la primera tecla lo reemplaza). */
  private mostrarPaso() {
    const step = this.idx === null ? undefined : this.pasos[this.idx];
    const sug = step && this.pendingConfirm === null && step.input !== 'choice' ? suggested(step, this.lineState()) : undefined;
    this.entrada = sug ?? '';
    this.sugerido = lleno(sug);
    this.tiempos = [];
  }

  private async tomar(tk: Tarea, chained = false) {
    this.ocupado = true;
    try {
      await this.enviar({ nombre: this.flujo!.taskSource?.claim ?? 'task.claim', payload: { taskId: tk.id }, llave: nuevaLlave(), setup: false, alTerminar: () => undefined }, true);
    } catch (e) {
      await this.cargarTareas().catch(() => undefined);
      throw e;
    } finally {
      this.ocupado = false;
    }
    this.tarea = tk;
    if (!chained) this.mensaje = null;
    this.countInfo = null;
    if (this.flujo!.taskKind === 'count') {
      this.countInfo = await this.api.consulta<SesionRf['countInfo']>('view.count_task', { taskId: tk.id }).catch(() => null);
    }
    this.resetSteps();
    this.modo = 'paso';
  }

  private async soltar() {
    if (this.tarea) {
      await this.api.comando(this.flujo!.taskSource?.release ?? 'task.release', { taskId: this.tarea.id }, nuevaLlave()).catch(() => undefined);
    }
    this.tarea = null;
  }

  /** Pregunta al servidor qué artículo es (lote, caducidad, lo que falta del ASN). Si tarda, se sigue sin esperar. */
  private async lookupItem(code: string): Promise<ItemInfo | null> {
    if (!this.almacen || !this.hayRfScan) return null;
    const receiptId = this.flujo?.id === 'receive' && this.setupId ? this.setupId : undefined;
    const key = `${code}|${receiptId ?? ''}`;
    if (this.itemCache.has(key)) return this.itemCache.get(key)!;
    try {
      const out = await Promise.race([
        this.api.consulta<ItemInfo & { kind: string }>('view.rf_scan', { warehouseCode: this.almacen, code, receiptId }),
        new Promise<null>((ok) => setTimeout(() => ok(null), this.opciones.esperaArticuloMs ?? 1500)),
      ]);
      const info = out && out.kind === 'item' ? out : null;
      this.itemCache.set(key, info);
      return info;
    } catch {
      return null;
    }
  }

  private async aceptar(input: string, escaneado: boolean) {
    const step = this.idx === null ? undefined : this.pasos[this.idx];
    if (!step || this.idx === null) return;
    this.mensaje = null;
    // "Solo escaneo": se rechaza lo tecleado a mano (como en el navegador).
    if (input && step.input === 'scan' && this.flujo?.requireScan && !escaneado) return this.aviso(this.t('Aquí hay que escanear, no escribir.'));
    let raw = input;
    if (step.input === 'choice' && step.options) {
      // Opciones: se escribe el número (1, 2…) o el valor.
      const n = Number(raw);
      const op = Number.isInteger(n) && n >= 1 ? step.options[n - 1] : step.options.find((o) => o.toLowerCase() === raw.toLowerCase());
      if (!op) return this.aviso(this.t('Escribe el número de una opción.'));
      raw = op;
    }
    if (!raw) {
      // Enter sin nada: en un paso opcional es Saltar; en uno obligatorio se pide el dato.
      if (step.optional) return this.saltar();
      return this.aviso(this.t('Falta: {label}', { label: step.label }));
    }
    // Etiqueta GS1-128: un escaneo llena artículo, lote, caducidad, serie y cantidad.
    let fills: Record<string, string> = {};
    const gs1 = this.speed.gs1 && step.input === 'scan' ? parseGs1(raw) : null;
    if (gs1) {
      fills = gs1Values(gs1, this.pasos, step.field, this.values);
      if (fills[step.field]) raw = fills[step.field]!;
      delete fills[step.field];
    }
    const expected = step.expect && this.tarea ? this.tarea[step.expect] : undefined;
    if (lleno(expected) && raw !== String(expected) && this.mismatch !== raw) {
      // Un código de barras del mismo artículo (pieza, no caja) cuenta como el artículo esperado.
      const info = step.field === 'sku' ? await this.lookupItem(raw) : null;
      if (info && info.sku === String(expected) && info.factor === 1) raw = info.sku;
      else {
        this.mismatch = raw;
        this.errores++;
        this.mensaje = { tipo: 'aviso', texto: this.t('Leíste {raw}, no coincide. Escanea otra vez o vuelve a leer {raw} para seguir (el sistema lo valida).', { raw }) };
        return;
      }
    }
    // Validación extra del paso (la pone el Diseñador de flujos).
    const noValido = traduceRevision(this.tr.t, checkValue(step, raw), step);
    if (noValido) return this.aviso(noValido);
    if (step.confirmTwice && this.pendingConfirm === null) {
      this.pendingConfirm = raw;
      return;
    }
    if (step.confirmTwice && this.pendingConfirm !== raw) {
      this.pendingConfirm = null;
      return this.aviso(this.t('Las dos capturas no coinciden. Vuelve a capturar.'));
    }
    this.pendingConfirm = null;
    this.mismatch = null;
    const next: Record<string, string> = { ...this.values, [step.field]: raw };
    for (const [k, v] of Object.entries(fills)) Object.assign(next, { [k]: v, [`${k}@scan`]: '1' });
    // Tecleado a mano: en recepción se registra como "el código no leyó".
    this.typed = { ...this.typed, [step.field]: !escaneado };
    let it = this.item;
    if (needsItemInfo(this.pasos, step.field)) {
      this.ocupado = true;
      it = await this.lookupItem(raw);
      this.ocupado = false;
      this.item = it;
    }
    await this.goFrom(next, this.idx, it, this.extras);
  }

  private async saltar() {
    const step = this.idx === null ? undefined : this.pasos[this.idx];
    if (!step || this.idx === null) return;
    if (!step.optional) return this.aviso(this.t('Este paso no se puede saltar.'));
    const vals = { ...this.values };
    delete vals[step.field];
    await this.goFrom(vals, this.idx, this.item, this.extras);
  }

  /** Va a la siguiente pantalla después de `from`; si ya no hay, manda el comando. */
  private async goFrom(vals: Record<string, string>, from: number, it: ItemInfo | null, ext: boolean) {
    const r = nextIndex(this.pasos, this.lineState(vals, it, ext), from);
    if (r.index !== null) {
      this.values = r.values;
      if (this.idx !== null) this.history = [...this.history, this.idx];
      this.idx = r.index;
      this.mostrarPaso();
    } else if (!this.enPrevio && this.flujo!.linesField) {
      // Conteo: guarda la línea y vuelve a empezar; "Terminar" (F9) manda todo.
      this.lines = [...this.lines, countLine(this.flujo!.steps, r.values)];
      this.resetSteps();
      this.mensaje = { tipo: 'ok', texto: this.t('Línea {n} guardada. {tecla} para terminar el conteo.', { n: this.lines.length, tecla: teclaDe(this.opciones.teclas, 'terminar') }) };
    } else await this.finish(r.values);
  }

  private async finish(vals: Record<string, string>, extraLines?: Record<string, unknown>[]) {
    const f = this.flujo!;
    const nombre = this.comandoActual;
    // La misma función que usa la pistola del navegador para armar la entrada.
    const { payload, summary } = buildCommandInput({
      flowId: f.id, steps: this.pasos, values: vals, task: this.tarea, inSetup: this.enPrevio,
      linesField: f.linesField, lines: extraLines ?? this.lines,
      warehouseCode: this.comandosConAlmacen.has(nombre) ? this.almacen : null, typed: this.typed,
      setupInputField: f.setup?.inputField, setupId: this.setupId,
    });
    await this.enviar({ nombre, payload, llave: nuevaLlave(), setup: this.enPrevio, summary });
  }

  private terminarConteo() {
    if (!this.lines.length) return this.aviso(this.t('Captura al menos una línea antes de terminar.'));
    return this.finish(this.values, this.lines);
  }

  /** Manda un comando. Con `lanzar`, un error se regresa a quien llamó (tomar tarea). */
  private async enviar(p: Pendiente, lanzar = false) {
    this.pendiente = p;
    this.ocupado = true;
    let out: ResultadoComando;
    try {
      this.enviados.push({ nombre: p.nombre, payload: p.payload, llave: p.llave });
      out = await this.api.comando(p.nombre, p.payload, p.llave, p.ruleData);
    } catch (e) {
      this.ocupado = false;
      if (e instanceof ErrorApi && e.sinRed && !lanzar) {
        // Sin red: se queda guardado con su llave; Enter lo reintenta sin duplicar.
        this.modo = 'reintentar';
        this.errores++;
        this.mensaje = { tipo: 'error', texto: this.t('Sin conexión con el servidor. Enter reintenta (no se duplica).') };
        return;
      }
      this.pendiente = null;
      const fields = e instanceof ErrorApi && e.code === 'rule_needs_data' ? (e.details as { fields?: { field: string; label: string }[] })?.fields : null;
      if (fields?.length) {
        // Una regla propia pidió un dato extra (por ejemplo un segundo escaneo): se pide aquí y se reenvía.
        this.ruleAsk = { fields, pendiente: p, data: p.ruleData ?? {} };
        this.modo = 'regla';
      } else if (this.modo === 'reintentar' || this.modo === 'excepcion_dato') this.modo = this.tarea || !this.flujo?.taskKind ? 'paso' : 'tareas';
      if (lanzar) throw e;
      return this.error(e);
    }
    this.ocupado = false;
    this.pendiente = null;
    if (p.alTerminar) {
      await p.alTerminar(out);
      return;
    }
    // Lo que se hizo, con la plantilla del flujo ("Movidas 12 pzas de A a B").
    const fromServer = 'result' in out ? (out.result as Record<string, unknown> | null) : null;
    const hecho = out.status === 'done' ? doneMessage(p.setup ? this.flujo!.setup?.done : this.flujo!.done, this.pasos, p.summary ?? p.payload, fromServer) : null;
    this.mensaje = this.describir(out, hecho);
    this.ruleAsk = null;
    this.itemCache.clear();
    if (p.setup && out.status === 'done') this.setupId = ((out.result ?? {}) as Record<string, string>)[this.flujo!.setup!.resultField] ?? null;
    this.lines = [];
    this.modo = 'paso';
    if (!p.setup && this.tarea) await this.afterTask();
    else this.resetSteps();
  }

  /** Mensaje de un resultado (como describeResult de la pistola del navegador). */
  private describir(out: ResultadoComando, hecho: string | null): Vista['mensaje'] {
    if (out.status === 'pending_approval') return { tipo: 'aviso', texto: `${this.t('Pendiente de aprobación.')} ${out.reason ?? ''}`.trim() };
    const avisos = (out.result as { ruleWarnings?: string[] } | null)?.ruleWarnings;
    const texto = hecho ?? this.t('Hecho.');
    return avisos?.length ? { tipo: 'aviso', texto: `${texto} ${this.t('Avisos: {avisos}', { avisos: avisos.join(' - ') })}` } : { tipo: 'ok', texto };
  }

  /** Tras terminar una tarea: recarga la lista y, si el almacén lo usa, toma sola la siguiente. */
  private async afterTask() {
    this.tarea = null;
    const list = await this.cargarTareas();
    this.modo = 'tareas';
    this.pagina = 0;
    if (this.speed.chainNextTask && list[0]) await this.tomar(list[0], true);
  }

  private async contestarRegla(valor: string) {
    const ask = this.ruleAsk;
    if (!ask) return;
    if (!valor) return this.aviso(this.t('Captura el dato que pide la regla.'));
    const missing = ask.fields.find((f) => f.field.startsWith('data.') && ask.data[f.field.slice(5)] === undefined);
    if (!missing) return;
    const data = { ...ask.data, [missing.field.slice(5)]: valor };
    const stillMissing = ask.fields.some((f) => f.field.startsWith('data.') && data[f.field.slice(5)] === undefined);
    if (stillMissing) {
      this.ruleAsk = { ...ask, data };
      return;
    }
    // Se reenvía el mismo comando con los datos (llave nueva: el primero no se aplicó).
    await this.enviar({ ...ask.pendiente, ruleData: data, llave: nuevaLlave() });
  }

  private atras() {
    // En el menú y en la lista de almacenes, Atrás no hace nada: para salir está F4.
    if (this.modo === 'menu' || this.modo === 'almacen' || this.modo === 'usuario') return;
    if (this.modo === 'idioma') {
      this.modo = this.modoAntesDeIdioma;
      this.pagina = 0;
      return;
    }
    if (this.modo === 'clave' || this.modo === 'totp') {
      this.modo = 'usuario';
      return;
    }
    if (this.modo === 'excepciones' || this.modo === 'excepcion_dato' || this.modo === 'regla') {
      this.ruleAsk = null;
      this.modo = 'paso';
      return;
    }
    if (this.modo === 'paso') {
      const prev = this.history[this.history.length - 1];
      if (prev === undefined) return this.salir();
      this.history = this.history.slice(0, -1);
      this.idx = prev;
      this.pendingConfirm = null;
      this.mismatch = null;
      this.mostrarPaso();
      return;
    }
    return this.salir();
  }

  /** Salir: del paso a la lista de tareas o al menú; del menú, cerrar la sesión. */
  private async salir() {
    this.mensaje = null;
    if (this.modo === 'reintentar') {
      // Se avisa: el comando pudo haber llegado al servidor aunque no hubo respuesta.
      this.pendiente = null;
      this.mensaje = { tipo: 'aviso', texto: this.t('Comando sin confirmar descartado: revisa en la tarea si se aplicó.') };
      this.modo = 'paso';
      return;
    }
    if (this.modo === 'paso' || this.modo === 'tareas') {
      if (this.modo === 'paso' && this.flujo?.taskKind && this.tarea) {
        await this.soltar();
        await this.cargarTareas().catch(() => undefined);
        this.modo = 'tareas';
        return;
      }
      return this.irAlMenu();
    }
    if (this.modo === 'menu' && this.almacenes.length > 1) {
      this.modo = 'almacen';
      return;
    }
    await this.cerrar();
  }

  /** Cierra la sesión en el servidor y deja la conexión lista para colgarse. */
  async cerrar() {
    if (this.tarea) await this.soltar();
    await this.api.salir();
    this.modo = 'adios';
  }

  // ---------------------------------------------------------------------
  // Excepciones (los botones de RfRunner.tsx: faltante, ubicación llena…)
  // ---------------------------------------------------------------------

  excepciones(): Excepcion[] {
    const out: Excepcion[] = [];
    const t = this.tarea;
    const k = this.flujo?.taskKind;
    if (t && k === 'pick') out.push({ id: 'pick.short', etiqueta: this.t('Reportar faltante'), pide: { etiqueta: this.t('Piezas encontradas en {from_location}', { from_location: t.from_location }), tipo: 'number', valor: '0' } });
    if (t && k === 'putaway') {
      out.push({ id: 'putaway.report_full', etiqueta: this.t('Ubicación llena') });
      out.push({ id: 'putaway.pause', etiqueta: this.t('Dejar a medias'), pide: { etiqueta: this.t('¿Por qué lo dejas a medias?'), tipo: 'text', valor: this.t('Fin de turno') } });
    }
    if (t && k === 'replenish') out.push({ id: 'replenish.short', etiqueta: this.t('Origen sin saldo'), pide: { etiqueta: this.t('Piezas encontradas en {from_location}', { from_location: t.from_location }), tipo: 'number', valor: '0' } });
    if (this.flujo?.linesField && !this.enPrevio) out.push({ id: 'terminar', etiqueta: this.tr.tn(this.lines.length, 'Terminar conteo ({n} líneas)', 'Terminar conteo ({n} líneas)') });
    if (this.setupId && this.flujo?.repeat) out.push({ id: 'cerrar', etiqueta: this.t(CERRAR_PREVIO[this.flujo.id]?.label ?? 'Empezar otro') });
    return out;
  }

  private async elegirExcepcion(ex: Excepcion) {
    if (ex.id === 'terminar') {
      this.modo = 'paso';
      return this.terminarConteo();
    }
    if (ex.id === 'cerrar') {
      this.modo = 'paso';
      return this.cerrarPrevio();
    }
    if (ex.pide) {
      this.excepcion = ex;
      this.modo = 'excepcion_dato';
      this.entrada = ex.pide.valor;
      this.sugerido = true;
      return;
    }
    return this.hacerExcepcion(ex, '');
  }

  private async hacerExcepcion(ex: Excepcion, valor: string) {
    const t = this.tarea!;
    if (ex.pide?.tipo === 'number' && Number.isNaN(Number(valor))) return this.aviso(this.t('Escribe un número.'));
    if (ex.pide?.tipo === 'text' && !valor.trim()) return this.aviso(this.t('Escribe el motivo.'));
    const llave = nuevaLlave();
    this.modo = 'paso';
    if (ex.id === 'pick.short') {
      // Faltante: se toma lo que hay, se libera el resto, se busca en otra ubicación y se pide conteo.
      await this.enviar({
        nombre: 'pick.short', llave, setup: false,
        payload: { taskId: t.id, locationCode: t.from_location, sku: t.sku, foundQty: Number(valor), lotCode: t.lot_code ?? undefined, reason: 'Faltante reportado en piso' },
        alTerminar: async (out) => {
          this.mensaje = out.status === 'done' ? { tipo: 'ok', texto: this.t('Faltante en {from_location}: encontraste {valor} de {sku}. Se pidió conteo.', { from_location: t.from_location, valor: Number(valor), sku: t.sku }) } : this.describir(out, null);
          await this.afterTask();
        },
      });
    } else if (ex.id === 'putaway.report_full') {
      // La ubicación sugerida está llena u ocupada: el sistema sugiere otra y queda registrado.
      await this.enviar({
        nombre: 'putaway.report_full', llave, setup: false, payload: { taskId: t.id, reason: 'full' },
        alTerminar: (out) => {
          const nueva = out.status === 'done' ? ((out.result as { newLocation?: string | null }).newLocation ?? null) : null;
          this.mensaje = out.status === 'done' ? { tipo: 'ok', texto: `${this.t('Ubicación {to_location} reportada llena.', { to_location: t.to_location })}${nueva ? ` ${this.t('Nueva sugerida: {nueva}.', { nueva })}` : ''}` } : this.describir(out, null);
          if (out.status === 'done') {
            this.tarea = { ...t, to_location: nueva };
            this.resetSteps();
          }
        },
      });
    } else if (ex.id === 'putaway.pause') {
      // Dejar a medias: lo que falta queda libre para que otra persona lo termine.
      await this.enviar({
        nombre: 'putaway.pause', llave, setup: false, payload: { taskId: t.id, reason: valor },
        alTerminar: async () => {
          this.mensaje = { tipo: 'ok', texto: this.t('Acomodo de {sku} dejado a medias: lo que falta quedó libre.', { sku: t.sku }) };
          this.tarea = null;
          await this.cargarTareas();
          this.modo = 'tareas';
        },
      });
    } else if (ex.id === 'replenish.short') {
      await this.enviar({
        nombre: 'replenish.short', llave, setup: false, payload: { taskId: t.id, foundQty: Number(valor), reason: 'Origen sin saldo reportado en piso' },
        alTerminar: async () => {
          this.mensaje = { tipo: 'ok', texto: this.t('Origen {from_location} sin saldo: se movieron {valor} y se pidió conteo.', { from_location: t.from_location, valor: Number(valor) }) };
          await this.afterTask();
        },
      });
    }
  }

  /** Cerrar recibo (o recepción de devolución) y empezar otro. */
  private async cerrarPrevio() {
    const close = CERRAR_PREVIO[this.flujo!.id];
    if (!close) {
      this.setupId = null;
      this.resetSteps();
      return;
    }
    await this.enviar({
      nombre: close.command, payload: { [close.field]: this.setupId }, llave: nuevaLlave(), setup: false,
      alTerminar: () => {
        this.mensaje = { tipo: 'ok', texto: this.t('{label}: listo.', { label: this.t(close.label) }) };
        this.setupId = null;
        this.modo = 'paso';
        this.resetSteps();
      },
    });
  }

  // ---------------------------------------------------------------------
  // Mensajes
  // ---------------------------------------------------------------------

  private aviso(texto: string) {
    this.errores++;
    this.mensaje = { tipo: 'error', texto };
  }

  private error(e: unknown) {
    this.ocupado = false;
    this.errores++;
    if (e instanceof ErrorApi) {
      if (e.status === 401 && this.modo !== 'usuario' && this.modo !== 'clave' && this.modo !== 'totp') {
        // La sesión del servidor expiró: hay que volver a entrar (la tarea en curso se conserva).
        this.modoAntesDeExpirar = this.modo === 'reintentar' ? 'paso' : this.modo;
        this.usuarioExpirado = this.usuario;
        this.modo = 'usuario';
        this.mensaje = { tipo: 'error', texto: this.t('Tu sesión expiró. Vuelve a entrar.') };
        return;
      }
      this.mensaje = { tipo: 'error', texto: `${e.message}${e.traceId ? ` ${this.t('Rastreo: {codigo}', { codigo: e.traceId.slice(0, 8) })}` : ''}` };
      return;
    }
    this.mensaje = { tipo: 'error', texto: this.t('Error inesperado en la terminal.') };
    console.error('[terminal]', e);
  }

  // =====================================================================
  // Vista: lo que se ve en la pantalla
  // =====================================================================

  /** Arma la vista para una pantalla de ancho × alto. */
  vista(ancho: number, alto: number): Vista {
    const k = this.opciones.teclas;
    const pie = (...acciones: Accion[]) => acciones.map((a) => `${teclaDe(k, a)} ${this.t(NOMBRE_ACCION[a])}`).filter((s) => !s.startsWith(' ')).join(' ');
    // Filas libres para listas: alto menos título, entrada, pie y mensaje.
    this.porPagina = Math.max(1, alto - 3 - (this.mensaje ? 1 : 0) - 1);
    const entrada = { valor: this.entrada, oculta: this.modo === 'clave' };
    const base = { mensaje: this.mensaje, entrada };
    const lista = <T>(items: T[], texto: (x: T, n: number) => string) => {
      const desde = this.pagina * this.porPagina;
      return items.slice(desde, desde + this.porPagina).map((x, i) => texto(x, desde + i + 1));
    };
    const paginas = (n: number) => (n > this.porPagina ? `${this.pagina + 1}/${Math.ceil(n / this.porPagina)}` : '');
    switch (this.modo) {
      case 'usuario':
        return { titulo: this.t('Almacén abierto'), lineas: [this.t('Usuario:')], ...base, pie: pie('ayuda', 'idioma') };
      case 'idioma':
        // El título va también en inglés para quien no entienda el idioma actual.
        return {
          titulo: this.idioma.startsWith('en') ? 'Language' : `${this.t('Idioma')}/Language`, tituloDerecha: paginas(IDIOMAS.length),
          lineas: lista([...IDIOMAS], (i, n) => `${n} ${nombreIdioma(i.codigo, this.unicode)}`), ...base, pie: pie('atras'),
        };
      case 'clave':
        return { titulo: this.t('Almacén abierto'), lineas: [this.t('Usuario: {usuario}', { usuario: this.usuario }), this.t('Contraseña:')], ...base, pie: pie('atras') };
      case 'totp':
        return { titulo: this.t('Almacén abierto'), lineas: [this.t('Código de 6 dígitos:')], ...base, pie: pie('atras') };
      case 'almacen':
        return { titulo: this.t('Almacén'), tituloDerecha: paginas(this.almacenes.length), lineas: lista(this.almacenes, (w, n) => `${n} ${w.code} ${w.name}`), ...base, pie: pie('salir') };
      case 'menu': {
        const fl = this.flujosPermitidos();
        return { titulo: this.t('Piso {almacen}', { almacen: this.almacen ?? '' }), tituloDerecha: paginas(fl.length), lineas: fl.length ? lista(fl, (f, n) => `${n} ${f.title}`) : [this.t('Tu rol no tiene flujos de piso.')], ...base, pie: pie('ayuda', 'salir') };
      }
      case 'tareas':
        return {
          titulo: this.flujo!.title, tituloDerecha: paginas(this.tareas.length),
          lineas: this.tareas.length
            ? lista(this.tareas, (t, n) => `${n} ${t.from_location ?? t.to_location ?? ''} ${t.sku ?? ''}${t.qty ? ` x${t.qty}` : ''}`)
            : [this.t('No hay tareas pendientes.'), this.t('Enter vuelve a buscar.')],
          ...base, pie: pie('ayuda', 'salir'),
        };
      case 'paso':
        return this.vistaPaso(base, pie);
      case 'regla': {
        const f = this.ruleAsk?.fields.find((x) => x.field.startsWith('data.') && this.ruleAsk!.data[x.field.slice(5)] === undefined);
        return { titulo: this.flujo?.title ?? '', lineas: [this.t('La regla del almacén pide:'), f?.label ?? ''], ...base, pie: pie('cancelar') };
      }
      case 'excepciones':
        return { titulo: this.t('Excepciones'), lineas: this.excepciones().map((e, i) => `${i + 1} ${e.etiqueta}`), ...base, pie: pie('atras') };
      case 'excepcion_dato':
        return { titulo: this.excepcion?.etiqueta ?? '', lineas: [this.excepcion?.pide?.etiqueta ?? ''], ...base, pie: pie('atras') };
      case 'reintentar':
        return { titulo: this.flujo?.title ?? this.t('Sin conexión'), lineas: [this.t('Comando: {nombre}', { nombre: this.pendiente?.nombre ?? '' })], ...base, entrada: null, pie: `${this.t('Enter reintentar')} ${pie('salir')}` };
      case 'ayuda': {
        // En pantallas chicas la ayuda va por páginas: cualquier tecla pasa a la siguiente.
        this.filasAyuda = Math.max(1, alto - 2);
        const todas = this.lineasAyuda();
        const paginasAyuda = Math.ceil(todas.length / this.filasAyuda);
        return {
          titulo: this.t('Ayuda'), tituloDerecha: paginasAyuda > 1 ? `${this.paginaAyuda + 1}/${paginasAyuda}` : '',
          lineas: todas.slice(this.paginaAyuda * this.filasAyuda, (this.paginaAyuda + 1) * this.filasAyuda),
          mensaje: null, entrada: null, pie: this.t('Cualquier tecla sigue'),
        };
      }
      case 'adios':
        return { titulo: this.t('Almacén abierto'), lineas: [this.t('Sesión cerrada.')], mensaje: null, entrada: null, pie: '' };
    }
  }

  /** Renglones de la ayuda: las teclas vigentes (con los cambios de TERMINAL_TECLAS). */
  private lineasAyuda(): string[] {
    const k = this.opciones.teclas;
    return [
      this.t('Escanea o escribe y Enter.'),
      ...(Object.keys(NOMBRE_ACCION) as Accion[]).filter((a) => k[a].length).map((a) => `${k[a].join('/')} ${this.t(NOMBRE_ACCION[a])}`),
      this.t('Borrar: corrige'),
    ];
  }

  private vistaPaso(base: { mensaje: Vista['mensaje']; entrada: Vista['entrada'] }, pie: (...a: Accion[]) => string): Vista {
    const f = this.flujo!;
    const step = this.idx === null ? undefined : this.pasos[this.idx];
    const t = this.tarea;
    if (!step) {
      return { titulo: f.title, lineas: [this.t('Nada que capturar.')], ...base, entrada: null, pie: pie('salir') };
    }
    // Avance: en qué paso vas de los que se ven.
    const shown = this.pasos.map((s, i) => ({ s, i })).filter(({ s }) => isVisible(s, this.lineState(), this.pasos));
    const pos = Math.max(1, shown.findIndex(({ i }) => i === this.idx) + 1);
    const lineas: string[] = [];
    lineas.push(this.pendingConfirm !== null ? this.t('Confirma: {label}', { label: step.label }) : step.label);
    const expected = step.expect && t ? t[step.expect] : undefined;
    if (lleno(expected)) lineas.push(`-> ${String(expected)}`);
    if (step.input === 'choice' && step.options) step.options.forEach((o, i) => lineas.push(`${i + 1} ${choiceLabel(this.pasos, step.field, o)}`));
    if (t) {
      lineas.push(`${t.sku ?? ''}${t.qty ? ` x${t.qty}` : ''}${t.lot_code ? ` L ${t.lot_code}` : ''}`.trim());
      if (t.from_location || t.to_location) {
        lineas.push(t.from_location && t.to_location ? this.t('De {origen} a {destino}', { origen: t.from_location, destino: t.to_location })
          : t.from_location ? this.t('De {origen}', { origen: t.from_location }) : this.t('a {destino}', { destino: t.to_location }));
      }
    }
    if (this.countInfo) {
      if (this.countInfo.attempt > 1) lineas.push(this.t('Reconteo'));
      if (this.countInfo.reason) lineas.push(this.countInfo.reason);
      for (const e of this.countInfo.expected ?? []) lineas.push(`${this.t('Sist: {sku}', { sku: e.sku })}${e.lot_code ? ` L ${e.lot_code}` : ''} ${e.qty}`);
    }
    if (f.linesField && !this.enPrevio && this.lines.length) lineas.push(this.t('Líneas: {n}', { n: this.lines.length }));
    const teclas: Accion[] = ['ayuda', 'atras'];
    if (step.optional) teclas.push('saltar');
    if (this.excepciones().length) teclas.push('acciones');
    return { titulo: f.title, tituloDerecha: `${pos}/${shown.length}`, lineas, ...base, pie: pie(...teclas) };
  }
}
