// Asistente "Conectar un equipo", pensado para personas no técnicas.
//
// Cinco pasos, uno por pantalla:
//   1. Qué es (tarjetas con dibujo).
//   2. Cómo se conecta: preguntas sencillas que eligen el protocolo por ti.
//   3. Datos mínimos (nombre, código y, si aplica, la IP o el puerto).
//   4. Registrar: el servidor da el token UNA vez; si hace falta gateway,
//      se muestran las instrucciones cortas para instalarlo.
//   5. Probar: pregunta al equipo si está listo (la impresora contesta si tiene
//      etiquetas y la tapa cerrada), o pide escanear o pesar algo, y dice
//      "Listo" o qué revisar, en palabras simples.
//
// Las preguntas del paso 2 están en una tabla (QUESTIONS): para agregar un
// caso nuevo se agrega una pregunta, sin tocar la pantalla.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../lib/api';
import { useSession } from '../lib/session';
import { announce } from '../lib/announce';
import {
  BROWSER_PROTOCOLS, devices, doneResult, eventData, KIND_INFO, PROTOCOL_INFO, whatToCheck,
  type DeviceKind, type DeviceProtocol, type Registered,
} from '../lib/deviceApi';
import { gatewaySnippet } from '../lib/gatewayYaml';
import {
  connectBleScanner, connectHidScanner, connectScale, formatKg, SIN_SOPORTE, subscribeScan,
  supportsWebBluetooth, supportsWebHid, supportsWebSerial, useLocalDevices,
} from '../lib/devices';
import { feedback } from '../lib/scanner';
import { Notice, PageHead } from '../components/ui';
import { DeviceArt } from '../components/DeviceArt';
import { TokenReveal } from '../components/TokenReveal';

// ---------- Paso 1: tarjetas ----------
// "Banda o sorter" es una sola tarjeta; la pregunta del paso 2 decide cuál es.
const CARDS: { kind: DeviceKind; label: string; hint: string }[] = [
  { kind: 'scanner', label: KIND_INFO.scanner.label, hint: KIND_INFO.scanner.hint },
  { kind: 'printer', label: KIND_INFO.printer.label, hint: KIND_INFO.printer.hint },
  { kind: 'scale', label: KIND_INFO.scale.label, hint: KIND_INFO.scale.hint },
  { kind: 'rfid_reader', label: KIND_INFO.rfid_reader.label, hint: KIND_INFO.rfid_reader.hint },
  { kind: 'conveyor', label: 'Banda o sorter', hint: 'Mueve cajas y las desvía a su carril.' },
  { kind: 'voice', label: KIND_INFO.voice.label, hint: KIND_INFO.voice.hint },
  { kind: 'light_module', label: KIND_INFO.light_module.label, hint: KIND_INFO.light_module.hint },
  { kind: 'robot_fleet', label: KIND_INFO.robot_fleet.label, hint: KIND_INFO.robot_fleet.hint },
  { kind: 'other', label: KIND_INFO.other.label, hint: KIND_INFO.other.hint },
];

// ---------- Paso 2: preguntas ----------
interface Answer {
  label: string;
  /** Si con esta respuesta ya se sabe el protocolo. */
  protocol?: DeviceProtocol;
  /** Cambia el tipo (por ejemplo banda → sorter). */
  kind?: DeviceKind;
  /** Siguiente pregunta. */
  next?: string;
  /** "No sé": muestra cómo averiguarlo y se queda en la misma pregunta. */
  explain?: string;
  /** No hace falta registrar nada: se explica por qué y se termina. */
  nothingToDo?: string;
}
interface Question { text: string; help?: string; answers: Answer[] }

const QUESTIONS: Record<string, Question> = {
  scan_keyboard: {
    text: 'Conecta el escáner y escanea algo con el cursor en un campo de texto (por ejemplo, el buscador). ¿Aparece el código escrito solo?',
    help: 'Así funcionan la mayoría de las pistolas y escáneres: escriben como si fueran un teclado.',
    answers: [
      { label: 'Sí, aparece escrito', protocol: 'keyboard_wedge' },
      { label: 'No aparece nada', next: 'scan_link' },
    ],
  },
  scan_link: {
    text: '¿Cómo se conecta el escáner?',
    answers: [
      { label: 'Con cable USB a esta computadora o tableta', protocol: 'webhid' },
      { label: 'Por Bluetooth (por ejemplo, un anillo)', protocol: 'web_bluetooth' },
      { label: 'Tiene dirección de red (IP)', protocol: 'tcp' },
      { label: 'Con cable a otra computadora', protocol: 'serial' },
    ],
  },
  printer_net: {
    text: '¿La impresora tiene dirección de red (IP)?',
    help: 'Si tiene cable de red o wifi, casi seguro sí.',
    answers: [
      { label: 'Sí, tiene IP', protocol: 'tcp' },
      { label: 'No, va con cable USB o serie a una computadora', protocol: 'serial' },
      { label: 'No sé', explain: 'Imprime la hoja de configuración de la impresora (en muchas, se deja presionado el botón FEED unos segundos hasta que sale). Si la hoja dice "IP ADDRESS" con números como 192.168.1.50, sí tiene IP.' },
    ],
  },
  scale_link: {
    text: '¿Cómo se conecta la báscula?',
    answers: [
      { label: 'Con cable USB a esta computadora', protocol: 'webserial' },
      { label: 'Tiene dirección de red (IP)', protocol: 'tcp' },
      { label: 'Con cable a otra computadora', protocol: 'serial' },
      { label: 'No sé', explain: 'Sigue el cable que sale de la báscula: si termina en un conector USB que puedes enchufar en esta computadora, es USB. Si va a un conector de red (como el del internet), tiene IP.' },
    ],
  },
  rfid_net: {
    text: '¿El lector RFID tiene dirección de red (IP)?',
    answers: [
      { label: 'Sí, tiene IP', next: 'rfid_mqtt' },
      { label: 'No, va con cable a una computadora', protocol: 'serial' },
      { label: 'No sé', explain: 'Casi todos los lectores fijos (los de puerta o andén) tienen IP. Pregúntale a quien lo instaló o mira la etiqueta de abajo del lector.' },
    ],
  },
  rfid_mqtt: {
    text: '¿El manual del lector o su técnico menciona MQTT?',
    answers: [
      { label: 'Sí, MQTT', protocol: 'mqtt' },
      { label: 'No o no sé', protocol: 'tcp' },
    ],
  },
  belt_kind: {
    text: '¿La banda manda cajas a distintos carriles?',
    answers: [
      { label: 'Sí, desvía a carriles (sorter)', kind: 'sorter', next: 'plc' },
      { label: 'No, solo las lleva de un lado a otro', kind: 'conveyor', next: 'plc' },
    ],
  },
  plc: {
    text: 'Pregúntale a quien instaló la banda: ¿cómo habla su tablero (PLC)?',
    help: 'Es una pregunta para el técnico de la banda. Mientras, la banda sigue trabajando como siempre.',
    answers: [
      { label: 'OPC UA', protocol: 'opcua' },
      { label: 'Modbus', protocol: 'modbus_tcp' },
      { label: 'MQTT', protocol: 'mqtt' },
      { label: 'Todavía no sé', explain: 'Puedes cerrar el asistente y regresar cuando lo sepas. Para el técnico: el manual técnico explica cada opción en la sección de equipos.' },
    ],
  },
  voice_where: {
    text: '¿Cómo será la voz?',
    answers: [
      { label: 'En la pistola o el celular, con audífonos', nothingToDo: 'No hace falta registrar nada: la voz ya viene en la pistola. Cada persona la prende en Mi perfil → Accesibilidad → "Leer en voz alta", y contesta "listo" o el dígito de control.' },
      { label: 'Un sistema de voz de otra marca', protocol: 'http' },
    ],
  },
  light_how: {
    text: '¿Cómo se conectan las luces?',
    help: 'Las luces van a un controlador en la red. El proveedor de las luces sabe cuál de estas usa.',
    answers: [
      { label: 'Por MQTT', protocol: 'mqtt' },
      { label: 'Por Modbus', protocol: 'modbus_tcp' },
      { label: 'Otra o no sé', protocol: 'tcp' },
    ],
  },
  robot_how: {
    text: '¿El sistema de los robots habla VDA 5050?',
    help: 'VDA 5050 es un estándar abierto para flotas de robots. El proveedor de los robots lo sabe.',
    answers: [
      { label: 'Sí, VDA 5050', protocol: 'vda5050' },
      { label: 'No, tiene su propia API', protocol: 'http' },
      { label: 'No sé', explain: 'Pregúntale al proveedor: "¿su sistema de flota soporta VDA 5050 o una API REST con webhooks?". Con cualquiera de las dos se puede.' },
    ],
  },
  other_how: {
    text: '¿Cómo se conecta el equipo?',
    answers: [
      { label: 'Por la red (IP)', protocol: 'tcp' },
      { label: 'Con cable a una computadora', protocol: 'serial' },
      { label: 'Por MQTT', protocol: 'mqtt' },
      { label: 'Es un PLC con OPC UA', protocol: 'opcua' },
      { label: 'Es un PLC con Modbus', protocol: 'modbus_tcp' },
      { label: 'Por su propia API (el equipo nos llama)', protocol: 'http' },
    ],
  },
};

const FIRST_QUESTION: Record<DeviceKind, string> = {
  scanner: 'scan_keyboard', printer: 'printer_net', scale: 'scale_link', rfid_reader: 'rfid_net',
  conveyor: 'belt_kind', sorter: 'belt_kind', voice: 'voice_where', light_module: 'light_how',
  robot_fleet: 'robot_how', other: 'other_how',
};

// ---------- Paso 3: datos de conexión ----------
interface Data {
  name: string; code: string;
  host: string; port: string; url: string; broker: string; topic: string; serialPort: string; baudRate: string;
}
const EMPTY: Data = { name: '', code: '', host: '', port: '', url: '', broker: '', topic: '', serialPort: '', baudRate: '9600' };
const DEFAULT_PORT: Partial<Record<DeviceProtocol, string>> = { tcp: '', modbus_tcp: '502' };

/** Qué campos pide cada protocolo (además de nombre y código). */
function fieldsFor(protocol: DeviceProtocol): (keyof Data)[] {
  switch (protocol) {
    case 'tcp': case 'modbus_tcp': return ['host', 'port'];
    case 'opcua': return ['url'];
    case 'mqtt': case 'vda5050': return ['broker', 'topic'];
    case 'serial': return ['serialPort', 'baudRate'];
    case 'webserial': return ['baudRate'];
    case 'http': return ['url'];
    default: return [];
  }
}

/** Errores de los datos, en palabras simples. Vacío = todo bien. */
function validate(d: Data, protocol: DeviceProtocol): Partial<Record<keyof Data, string>> {
  const e: Partial<Record<keyof Data, string>> = {};
  if (!d.name.trim()) e.name = 'Escribe un nombre para reconocerlo, por ejemplo "Impresora de empaque".';
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(d.code.trim())) e.code = 'Usa letras, números y guiones, sin espacios (por ejemplo IMP-01).';
  const need = fieldsFor(protocol);
  if (need.includes('host') && !/^[A-Za-z0-9.-]{1,253}$/.test(d.host.trim())) e.host = 'Escribe la dirección IP, por ejemplo 192.168.1.50.';
  if (need.includes('port') && !(Number(d.port) >= 1 && Number(d.port) <= 65535)) e.port = 'El puerto es un número entre 1 y 65535.';
  if (protocol === 'opcua' && !/^opc\.tcp:\/\/\S+$/i.test(d.url.trim())) e.url = 'Debe empezar con opc.tcp://, por ejemplo opc.tcp://192.168.1.20:4840.';
  if (protocol === 'http' && d.url.trim() && !/^https?:\/\/\S+$/i.test(d.url.trim())) e.url = 'Debe empezar con http:// o https://.';
  if (need.includes('broker') && !/^(mqtts?|wss?|tcp):\/\/\S+$/i.test(d.broker.trim())) e.broker = 'Debe empezar con mqtt://, por ejemplo mqtt://192.168.1.30:1883.';
  if (need.includes('serialPort') && !d.serialPort.trim()) e.serialPort = 'Escribe el puerto, por ejemplo COM3 en Windows o /dev/ttyUSB0 en Linux.';
  if (need.includes('baudRate') && !(Number(d.baudRate) > 0)) e.baudRate = 'Elige la velocidad (si no sabes, 9600).';
  return e;
}

/** Configuración que se guarda en el servidor: solo datos de conexión, nunca contraseñas. */
function configOf(d: Data, protocol: DeviceProtocol): Record<string, unknown> {
  const c: Record<string, unknown> = {};
  for (const f of fieldsFor(protocol)) {
    const v = d[f].trim();
    if (!v) continue;
    c[f] = f === 'port' || f === 'baudRate' ? Number(v) : v;
  }
  return c;
}

const FIELD_LABEL: Record<keyof Data, { label: string; placeholder?: string; help?: string }> = {
  name: { label: 'Nombre', placeholder: 'Impresora de empaque 1' },
  code: { label: 'Código', placeholder: 'IMP-01', help: 'Corto y único. Así aparece en Equipos y en el gateway.' },
  host: { label: 'Dirección IP', placeholder: '192.168.1.50', help: 'Viene en la hoja de configuración del equipo.' },
  port: { label: 'Puerto', placeholder: '9100', help: 'Las impresoras de etiquetas casi siempre usan 9100.' },
  url: { label: 'Dirección', placeholder: 'opc.tcp://192.168.1.20:4840' },
  broker: { label: 'Dirección del servidor MQTT', placeholder: 'mqtt://192.168.1.30:1883' },
  topic: { label: 'Tema (opcional)', placeholder: 'almacen/luces', help: 'Si el proveedor no te dio uno, déjalo vacío.' },
  serialPort: { label: 'Puerto en la computadora del gateway', placeholder: 'COM3', help: 'En Windows: Administrador de dispositivos → Puertos. En Linux suele ser /dev/ttyUSB0.' },
  baudRate: { label: 'Velocidad', help: 'Viene en el manual del equipo. Si no sabes, deja 9600.' },
};

const STEP_TITLES = ['Qué es', 'Cómo se conecta', 'Datos', 'Registrar', 'Probar'];

export function ConectarEquipo() {
  const { warehouse, can } = useSession();
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<DeviceKind | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [explain, setExplain] = useState<string | null>(null);
  const [protocol, setProtocol] = useState<DeviceProtocol | null>(null);
  const [nothingToDo, setNothingToDo] = useState<string | null>(null);
  const [data, setData] = useState<Data>(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  const [registered, setRegistered] = useState<Registered | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  // "Probar después": quedó registrado pero sin probar (por ejemplo, falta instalar el gateway).
  const [skipped, setSkipped] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  // Paso 2: al contestar, el botón tocado desaparece; el foco pasa a la
  // siguiente pregunta o al resultado para no quedar "perdido" (WCAG 2.4.3).
  const answerFocus = useRef<HTMLParagraphElement>(null);
  const focusAnswer = () => requestAnimationFrame(() => answerFocus.current?.focus());

  // Al cambiar de paso, el foco va al título del paso y el lector lo anuncia.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    title.current?.focus();
    announce(`Paso ${step} de 5: ${STEP_TITLES[step - 1]}.`);
  }, [step]);

  if (!can('device.manage')) return <Notice kind="warn">Tu rol no puede conectar equipos. Pídeselo a quien administra el sistema.</Notice>;
  if (!warehouse) return <Notice kind="warn">Elige un almacén.</Notice>;

  const reset = () => {
    setStep(1); setKind(null); setQuestion(null); setExplain(null); setProtocol(null); setNothingToDo(null);
    setData(EMPTY); setShowErrors(false); setRegistered(null); setError(null); setDone(false); setSkipped(false);
  };
  const goStep2 = () => {
    if (!kind) return;
    setQuestion(FIRST_QUESTION[kind]); setProtocol(null); setExplain(null); setNothingToDo(null);
    setStep(2);
  };
  const answer = (a: Answer) => {
    setExplain(null);
    if (a.kind) setKind(a.kind);
    if (a.explain) {
      setExplain(a.explain);
      announce(a.explain);
      return;
    }
    if (a.nothingToDo) {
      setNothingToDo(a.nothingToDo);
      focusAnswer();
      return;
    }
    if (a.next) {
      setQuestion(a.next);
      focusAnswer();
      return;
    }
    if (a.protocol) {
      setProtocol(a.protocol);
      const k = a.kind ?? kind ?? 'other';
      // Sugerencias: código con el prefijo del tipo y el puerto de costumbre.
      setData((d) => ({
        ...d,
        code: d.code || `${KIND_INFO[k].prefix}-01`,
        port: d.port || (k === 'printer' && a.protocol === 'tcp' ? '9100' : DEFAULT_PORT[a.protocol!] ?? ''),
      }));
      focusAnswer();
    }
  };
  const errors = protocol ? validate(data, protocol) : {};
  const goStep4 = () => {
    setShowErrors(true);
    if (Object.keys(errors).length) {
      announce('Revisa los datos marcados.', 'assertive');
      // Foco al primer campo con error.
      const firstBad = Object.keys(errors)[0];
      document.getElementById(`eq-${firstBad}`)?.focus();
      return;
    }
    setStep(4);
  };
  const register = async () => {
    if (!kind || !protocol) return;
    setBusy(true);
    setError(null);
    try {
      const r = await devices.register({
        warehouseCode: warehouse, code: data.code.trim().toUpperCase(), name: data.name.trim(), kind, protocol, config: configOf(data, protocol),
      });
      if (r.status === 'pending_approval') {
        setError('El alta quedó pendiente de aprobación. Cuando la aprueben, abre el equipo en Equipos y usa «Rotar token» para obtener su token y probarlo.');
        return;
      }
      const out = doneResult(r);
      if (out) {
        setRegistered(out);
        announce('Equipo registrado.');
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  const code = registered?.code ?? data.code.trim().toUpperCase();
  const inBrowser = protocol ? BROWSER_PROTOCOLS.includes(protocol) : false;

  return (
    <div className="rf">
      <PageHead icon="plug" title="Conectar un equipo">Te preguntamos paso a paso. No necesitas saber de redes: si algo no lo sabes, hay una opción "No sé".</PageHead>
      <ol className="wizard-steps" aria-label="Pasos del asistente">
        {STEP_TITLES.map((s, i) => (
          <li key={s} aria-current={i + 1 === step ? 'step' : undefined}>{i + 1}. {s}{i + 1 < step ? ' (hecho)' : ''}</li>
        ))}
      </ol>

      {step === 1 && (
        <section aria-labelledby="paso-titulo">
          <h2 id="paso-titulo" ref={title} tabIndex={-1}>Paso 1 de 5: ¿Qué equipo quieres conectar?</h2>
          <fieldset className="kind-grid">
            <legend className="sr-only">Tipo de equipo</legend>
            {CARDS.map((c) => (
              <label key={c.kind} className="kind-card">
                {/* Nombre corto para el lector ("Báscula") y la descripción aparte. */}
                <input type="radio" name="tipo-equipo" value={c.kind} checked={kind === c.kind || (c.kind === 'conveyor' && kind === 'sorter')}
                  onChange={() => setKind(c.kind)} aria-labelledby={`tarjeta-${c.kind}`} aria-describedby={`tarjeta-${c.kind}-ayuda`} />
                <DeviceArt kind={c.kind} />
                <strong id={`tarjeta-${c.kind}`}>{c.label}</strong>
                <span className="muted small" id={`tarjeta-${c.kind}-ayuda`}>{c.hint}</span>
              </label>
            ))}
          </fieldset>
          <Nav>
            <Link to="/equipos" className="button secondary-link">Cancelar</Link>
            <button type="button" disabled={!kind} onClick={goStep2}>Siguiente</button>
          </Nav>
        </section>
      )}

      {step === 2 && kind && question && (
        <section aria-labelledby="paso-titulo">
          <h2 id="paso-titulo" ref={title} tabIndex={-1}>Paso 2 de 5: ¿Cómo se conecta?</h2>
          {!protocol && !nothingToDo ? (
            <>
              <p className="prompt" id="pregunta" ref={answerFocus} tabIndex={-1}>{QUESTIONS[question]!.text}</p>
              {QUESTIONS[question]!.help && <p className="muted">{QUESTIONS[question]!.help}</p>}
              <div className="answer-list" role="group" aria-labelledby="pregunta">
                {QUESTIONS[question]!.answers.map((a) => (
                  <button key={a.label} type="button" className={a.explain ? 'secondary' : undefined} onClick={() => answer(a)}>{a.label}</button>
                ))}
              </div>
              {explain && <Notice kind="warn" live={false}>{explain}</Notice>}
            </>
          ) : nothingToDo ? (
            <p className="notice ok" ref={answerFocus} tabIndex={-1}>{nothingToDo}</p>
          ) : (
            <div className="card">
              <p ref={answerFocus} tabIndex={-1}>Se conectará: <strong>{PROTOCOL_INFO[protocol!].label}</strong>.</p>
              <p className="muted">
                {protocol === 'keyboard_wedge' ? 'No hay que instalar nada: ya funciona en cualquier pantalla. Regístralo para tenerlo en la lista y probarlo.'
                  : inBrowser ? 'Se conecta directo al navegador de esta computadora o pistola. No hay que instalar nada.'
                  : protocol === 'http' ? 'El sistema del proveedor se conecta solo al almacén con un código y un token que te damos en el paso 4.'
                  : 'Hace falta el gateway: un programa pequeño que se instala en una computadora cerca del equipo. Te damos los pasos en el paso 4.'}
              </p>
              {protocol && inBrowser && protocol !== 'keyboard_wedge' && !browserSupports(protocol) && (
                <Notice kind="warn" live={false}>{SIN_SOPORTE}</Notice>
              )}
            </div>
          )}
          <Nav>
            <button type="button" className="secondary" onClick={() => (protocol || nothingToDo ? goStep2() : setStep(1))}>
              {protocol || nothingToDo ? 'Cambiar respuestas' : 'Atrás'}
            </button>
            {nothingToDo ? <Link to="/perfil#accesibilidad" className="button">Ir a Mi perfil</Link>
              : <button type="button" disabled={!protocol} onClick={() => setStep(3)}>Siguiente</button>}
          </Nav>
        </section>
      )}

      {step === 3 && kind && protocol && (
        <section aria-labelledby="paso-titulo">
          <h2 id="paso-titulo" ref={title} tabIndex={-1}>Paso 3 de 5: Datos del equipo</h2>
          {(['name', 'code', ...fieldsFor(protocol)] as (keyof Data)[]).map((f) => (
            <Field key={f} id={`eq-${f}`} field={f} protocol={protocol} value={data[f]} error={showErrors ? errors[f] : undefined}
              onChange={(v) => setData((d) => ({ ...d, [f]: v }))} />
          ))}
          <Nav>
            <button type="button" className="secondary" onClick={() => setStep(2)}>Atrás</button>
            <button type="button" onClick={goStep4}>Siguiente</button>
          </Nav>
        </section>
      )}

      {step === 4 && kind && protocol && (
        <section aria-labelledby="paso-titulo">
          <h2 id="paso-titulo" ref={title} tabIndex={-1}>Paso 4 de 5: Registrar</h2>
          {!registered ? (
            <>
              <div className="card">
                <p><strong>{data.name}</strong> ({code}) · {KIND_INFO[kind].label} · {PROTOCOL_INFO[protocol].label}</p>
                <p className="muted">Al registrarlo te damos su token: una clave que el equipo usa para hablar con el almacén. Se muestra una sola vez.</p>
              </div>
              <div role="alert">{error && <Notice kind="err" live={false}>{error}</Notice>}</div>
              <Nav>
                <button type="button" className="secondary" onClick={() => setStep(3)}>Atrás</button>
                <button type="button" disabled={busy} onClick={register}>{busy ? 'Registrando…' : 'Registrar equipo'}</button>
              </Nav>
            </>
          ) : (
            <>
              <Notice kind="ok">Registrado: {data.name} ({code}).</Notice>
              {inBrowser ? (
                <>
                  <p>Este equipo no necesita instalar nada: se conecta en el navegador. El token no hace falta para usarlo aquí.</p>
                  <details>
                    <summary>Ver token (solo si luego lo conectas con un gateway)</summary>
                    <TokenReveal token={registered.token} />
                  </details>
                </>
              ) : (
                <>
                  <TokenReveal token={registered.token} />
                  {protocol === 'http'
                    ? <ApiSteps code={code} />
                    : <GatewaySteps code={code} name={data.name.trim()} kind={kind} protocol={protocol} config={configOf(data, protocol)} />}
                </>
              )}
              <Nav>
                <button type="button" onClick={() => setStep(5)}>Siguiente: probar</button>
              </Nav>
            </>
          )}
        </section>
      )}

      {step === 5 && kind && protocol && registered && (
        <section aria-labelledby="paso-titulo">
          <h2 id="paso-titulo" ref={title} tabIndex={-1}>Paso 5 de 5: Probar</h2>
          {done ? (
            <>
              {skipped
                ? <Notice kind="warn">{data.name} quedó registrado sin probar. Cuando esté listo, pruébalo en Equipos → Ver → Probar.</Notice>
                : <Notice kind="ok">Listo. {data.name} quedó conectado.</Notice>}
              <Nav>
                <button type="button" className="secondary" onClick={reset}>Conectar otro equipo</button>
                <Link to="/equipos" className="button">Ver equipos</Link>
              </Nav>
            </>
          ) : (
            <>
              <TestStep kind={kind} protocol={protocol} code={code} baudRate={Number(data.baudRate) || 9600} onDone={() => setDone(true)} />
              <Nav>
                <button type="button" className="secondary" onClick={() => { setSkipped(true); setDone(true); }}>Probar después</button>
              </Nav>
            </>
          )}
        </section>
      )}
    </div>
  );
}

function browserSupports(p: DeviceProtocol) {
  if (p === 'webhid') return supportsWebHid();
  if (p === 'webserial') return supportsWebSerial();
  if (p === 'web_bluetooth') return supportsWebBluetooth();
  return true;
}

/** Botones de navegación al pie de cada paso. */
function Nav({ children }: { children: ReactNode }) {
  return <div className="row" style={{ marginTop: 16 }}>{children}</div>;
}

/** Un campo del paso 3 con su ayuda y su error ligados para el lector de pantalla. */
function Field({ id, field, protocol, value, error, onChange }: {
  id: string; field: keyof Data; protocol: DeviceProtocol; value: string; error?: string; onChange: (v: string) => void;
}) {
  const info = FIELD_LABEL[field];
  const help = field === 'url' && protocol === 'http' ? 'La dirección del sistema del proveedor, si la tiene. Es opcional.' : info.help;
  const placeholder = field === 'url' && protocol === 'http' ? 'https://flota.ejemplo.local' : info.placeholder;
  const describedBy = [help ? `${id}-ayuda` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div style={{ marginBottom: 12 }}>
      <label htmlFor={id}>{info.label}</label>
      {field === 'baudRate' ? (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={describedBy} aria-invalid={error ? true : undefined}>
          {['2400', '4800', '9600', '19200', '38400', '57600', '115200'].map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      ) : (
        <input id={id} value={value} placeholder={placeholder} autoComplete="off" spellCheck={false}
          inputMode={field === 'port' ? 'numeric' : undefined}
          onChange={(e) => onChange(e.target.value)} aria-describedby={describedBy} aria-invalid={error ? true : undefined}
          aria-required={field === 'name' || field === 'code' || undefined} />
      )}
      {help && <p className="muted small" id={`${id}-ayuda`}>{help}</p>}
      {error && <p className="notice err small" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

/**
 * Instrucciones cortas del gateway, con la configuración en el formato que
 * de verdad lee (apps/gateway/src/config.ts): el archivo gateway.yaml con
 * servidor.url, codigo, token_env y adaptador, y el token en la variable de
 * entorno que nombra token_env. La arma lib/gatewayYaml.ts; una prueba del
 * gateway (apps/gateway/test/asistente.test.ts) comprueba que la acepta.
 * Si cambia, se cambia también docs/manuales/equipos/conectar-un-equipo.md.
 */
function GatewaySteps({ code, name, kind, protocol, config }: {
  code: string; name: string; kind: DeviceKind; protocol: DeviceProtocol; config: Record<string, unknown>;
}) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const snippet = gatewaySnippet({ origin, code, name, kind, protocol, config });
  if (!snippet) {
    return (
      <div className="card">
        <h3>Conéctalo con el gateway</h3>
        <p>El gateway no trae un adaptador listo para este tipo de equipo con esta conexión. Pide a sistemas que lo conecte con el SDK de equipos (manual de equipos, sección «SDK») usando el código <code>{code}</code> y el token que acabas de copiar.</p>
      </div>
    );
  }
  return (
    <div className="card">
      <h3>Instala el gateway (una sola vez por computadora)</h3>
      <ol className="steps-howto">
        <li>En una computadora que esté junto al equipo o en la misma red, que se quede prendida, instala el gateway de almacen-abierto. Los pasos para sistemas están en el manual de equipos, sección «Instalar el gateway como servicio».</li>
        <li>Guarda esto como <code>gateway.yaml</code> (si ya tienes uno, agrega solo el bloque que empieza en <code>- codigo:</code> debajo de <code>equipos:</code>):
          <pre data-testid="gateway-yaml">{snippet.yaml}</pre>
          {snippet.toComplete && <p className="notice warn small">{snippet.toComplete}</p>}
        </li>
        <li>Pon el token que acabas de copiar en la variable <code>{snippet.tokenEnv}</code> de esa computadora (nunca dentro del archivo):
          <pre>{`# Linux\nexport ${snippet.tokenEnv}='<pega aquí el token>'\n\n# Windows (PowerShell)\n$env:${snippet.tokenEnv} = '<pega aquí el token>'`}</pre>
        </li>
        <li>Revísalo y ábrelo desde la carpeta <code>apps/gateway</code>:
          <pre>{'node --import tsx src/cli.ts --config gateway.yaml --check\nnode --import tsx src/cli.ts --config gateway.yaml'}</pre>
          Cuando <code>--check</code> diga que todo está bien y el gateway diga «conectado», regresa aquí y presiona «Siguiente: probar».
        </li>
      </ol>
      <p className="muted small">Un mismo gateway puede manejar varios equipos: cada uno lleva su propio bloque en <code>equipos:</code> y su propia variable con su token.</p>
    </div>
  );
}

/** Para sistemas externos (voz, robots con API propia): se le dan los datos al proveedor. */
function ApiSteps({ code }: { code: string }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return (
    <div className="card">
      <h3>Dale estos datos al proveedor del sistema</h3>
      <ol className="steps-howto">
        <li>Dirección del almacén: <code>{origin}</code></li>
        <li>Código del equipo: <code>{code}</code></li>
        <li>El token que acabas de copiar. Que lo guarde como secreto, nunca en un correo abierto.</li>
      </ol>
      <p className="muted small">La documentación técnica de la API de equipos está en el manual técnico, sección «Equipos externos».</p>
    </div>
  );
}

// ---------- Paso 5: probar ----------
type Phase = 'idle' | 'testing' | 'waiting_event' | 'ok' | 'fail';

/**
 * La prueba depende de cómo se conecta:
 *  - en el navegador: se conecta aquí mismo y se pide escanear o pesar algo;
 *  - con gateway o API: se manda la orden "test" y se espera la respuesta del
 *    equipo (la impresora contesta su estado); según el tipo, después se espera
 *    a que llegue un escaneo, un peso o una lectura.
 */
function TestStep({ kind, protocol, code, baudRate, onDone }: { kind: DeviceKind; protocol: DeviceProtocol; code: string; baudRate: number; onDone: () => void }) {
  if (protocol === 'keyboard_wedge') return <KeyboardTest onDone={onDone} />;
  if (protocol === 'webhid' || protocol === 'web_bluetooth') return <BrowserScannerTest protocol={protocol} onDone={onDone} />;
  if (protocol === 'webserial') return <BrowserScaleTest baudRate={baudRate} onDone={onDone} />;
  return <ServerTest kind={kind} protocol={protocol} code={code} onDone={onDone} />;
}

/** Escáner en modo teclado: se escanea aquí y se mide la velocidad de las teclas. */
function KeyboardTest({ onDone }: { onDone: () => void }) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<'ok' | 'slow' | null>(null);
  const times = useRef<number[]>([]);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const check = () => {
    const gaps = times.current.slice(1).map((x, i) => x - times.current[i]!);
    const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 999;
    times.current = [];
    // Igual que la pistola: un escáner escribe cada tecla en menos de ~35 ms.
    const ok = gaps.length >= 3 && avg < 35;
    setResult(ok ? 'ok' : 'slow');
    feedback(ok);
    announce(ok ? `Listo: se leyó ${value.trim()}.` : 'Parece que se escribió a mano.', ok ? 'polite' : 'assertive');
  };
  return (
    <div className="card">
      <label htmlFor="prueba-teclado" className="prompt">Escanea cualquier código de barras</label>
      <input id="prueba-teclado" ref={ref} value={value} autoComplete="off" spellCheck={false}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          times.current.push(performance.now());
          if (e.key === 'Enter') {
            e.preventDefault();
            check();
          }
        }} />
      <div role="status">{result === 'ok' && <Notice kind="ok" live={false}>Listo: se leyó «{value.trim()}». El escáner funciona.</Notice>}</div>
      <div role="alert">
        {result === 'slow' && (
          <Notice kind="err" live={false}>
            Parece que se escribió a mano o el escáner no manda Enter al final. Revisa que esté en modo teclado (USB HID keyboard) y con sufijo Enter (CR);
            el manual del escáner trae los códigos para configurarlo.
          </Notice>
        )}
      </div>
      {result === 'ok' ? <button type="button" onClick={onDone}>Terminar</button>
        : <button type="button" className="secondary" onClick={() => { setValue(''); setResult(null); ref.current?.focus(); }}>Probar otra vez</button>}
    </div>
  );
}

/** Escáner USB (WebHID) o de anillo (Web Bluetooth): se conecta aquí y se pide escanear. */
function BrowserScannerTest({ protocol, onDone }: { protocol: 'webhid' | 'web_bluetooth'; onDone: () => void }) {
  const { scanner } = useLocalDevices();
  const [read, setRead] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const supported = protocol === 'webhid' ? supportsWebHid() : supportsWebBluetooth();
  // Mientras esta prueba está en pantalla, los escaneos del equipo llegan aquí.
  useEffect(() => subscribeScan((c) => {
    feedback(true);
    setRead(c);
    announce(`Listo: se leyó ${c}.`);
  }), []);
  if (!supported) {
    return (
      <div className="card">
        <Notice kind="warn" live={false}>{SIN_SOPORTE}</Notice>
        <p>Alternativa: configura el escáner en modo teclado (USB HID keyboard o Bluetooth HID). Así escribe el código en el campo, en cualquier navegador.</p>
      </div>
    );
  }
  const connect = async () => {
    setError(null);
    try {
      await (protocol === 'webhid' ? connectHidScanner() : connectBleScanner());
    } catch (e) {
      if ((e as DOMException)?.name !== 'NotFoundError') setError((e as Error).message || 'No se pudo conectar.');
    }
  };
  return (
    <div className="card">
      {!scanner ? (
        <>
          <p>Presiona el botón y elige tu escáner en la ventana del navegador.</p>
          <button type="button" onClick={connect}>{protocol === 'webhid' ? 'Conectar escáner USB' : 'Buscar escáner de anillo'}</button>
        </>
      ) : (
        <p className="prompt">Escanea cualquier código de barras.</p>
      )}
      <div role="alert">{error && <Notice kind="err" live={false}>{error}</Notice>}</div>
      <div role="status">{read && <Notice kind="ok" live={false}>Listo: se leyó «{read}». El escáner funciona.</Notice>}</div>
      {read && <button type="button" onClick={onDone}>Terminar</button>}
    </div>
  );
}

/** Báscula por WebSerial: se conecta aquí y se pide poner algo encima. */
function BrowserScaleTest({ baudRate, onDone }: { baudRate: number; onDone: () => void }) {
  const { scale } = useLocalDevices();
  const [error, setError] = useState<string | null>(null);
  const [waited, setWaited] = useState(false);
  const supported = supportsWebSerial();
  const ok = !!scale && scale.grams != null && scale.grams > 0 && scale.stable;
  // Se anuncia una sola vez, al quedar estable con peso.
  const said = useRef(false);
  useEffect(() => {
    if (ok && !said.current) {
      said.current = true;
      announce(`Listo: la báscula marca ${formatKg(scale!.grams)}.`);
    }
  }, [ok, scale]);
  // Si en 8 s no llega ningún peso, se dice qué revisar.
  useEffect(() => {
    if (!scale) return;
    const t = window.setTimeout(() => setWaited(true), 8000);
    return () => window.clearTimeout(t);
  }, [scale]);
  if (!supported) {
    return (
      <div className="card">
        <Notice kind="warn" live={false}>{SIN_SOPORTE}</Notice>
        <p>Alternativa: escribe el peso a mano en Empaque, o conecta la báscula a una computadora con el gateway.</p>
      </div>
    );
  }
  const connect = async () => {
    setError(null);
    try {
      await connectScale(baudRate);
    } catch (e) {
      if ((e as DOMException)?.name !== 'NotFoundError') setError((e as Error).message || 'No se pudo conectar.');
    }
  };
  return (
    <div className="card">
      {!scale ? (
        <>
          <p>Presiona el botón y elige la báscula en la ventana del navegador (suele aparecer como «USB Serial» o con la marca).</p>
          <button type="button" onClick={connect}>Conectar báscula</button>
        </>
      ) : (
        <>
          <p className="prompt">Pon algo encima de la báscula.</p>
          <p className="expect" data-testid="peso-prueba">{formatKg(scale.grams)}</p>
          {scale.grams != null && !scale.stable && <p className="muted">Se está moviendo: espera a que se quede quieta.</p>}
        </>
      )}
      <div role="alert">
        {error && <Notice kind="err" live={false}>{error}</Notice>}
        {scale && scale.grams == null && waited && (
          <Notice kind="err" live={false}>
            La báscula no manda peso. Revisa la velocidad (prueba 9600 o la que diga su manual) y que esté en modo de envío continuo o «impresión».
          </Notice>
        )}
      </div>
      <div role="status">{ok && <Notice kind="ok" live={false}>Listo: la báscula marca {formatKg(scale!.grams)}.</Notice>}</div>
      {ok && <button type="button" onClick={onDone}>Terminar</button>}
    </div>
  );
}

/** Tipo de evento que se espera después de la prueba, según el equipo. */
const EXPECT_EVENT: Partial<Record<DeviceKind, { type: string; ask: string }>> = {
  scanner: { type: 'scan', ask: 'Ahora escanea cualquier código con el equipo.' },
  scale: { type: 'weight', ask: 'Ahora pon algo encima de la báscula.' },
  rfid_reader: { type: 'rfid_read', ask: 'Ahora acerca una etiqueta RFID al lector.' },
};

/** Equipos con gateway o API: orden "test" y, según el tipo, esperar un escaneo, un peso o una lectura. */
function ServerTest({ kind, protocol, code, onDone }: { kind: DeviceKind; protocol: DeviceProtocol; code: string; onDone: () => void }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [ms, setMs] = useState<number | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [seen, setSeen] = useState<string | null>(null);
  const expect = EXPECT_EVENT[kind];

  // Espera hasta 60 s a que llegue un evento del tipo esperado (revisa cada 2 s).
  useEffect(() => {
    if (phase !== 'waiting_event' || !expect) return;
    // Solo cuentan las filas de la bitácora posteriores a la confirmación de la
    // prueba (por número de fila, no por hora: el reloj de esta computadora y el
    // del servidor pueden no coincidir).
    let after: number | null = null;
    let stop = false;
    const tick = async () => {
      for (let i = 0; i < 30 && !stop; i++) {
        try {
          const act = await devices.activity(code, 20);
          if (after === null) after = Math.max(0, ...act.commands.map((c) => c.id));
          // En la bitácora, kind es el tipo de evento y detail.event trae sus datos.
          const hit = act.events.find((e) => e.kind === expect.type && e.status === 'ok' && e.id > after!);
          if (hit) {
            const payload = eventData(hit);
            const what = expect.type === 'weight' && typeof payload.grams === 'number' ? formatKg(payload.grams)
              : expect.type === 'scan' ? String(payload.data ?? '') : '';
            setSeen(what || 'sí');
            setPhase('ok');
            announce(`Listo: llegó la lectura${what ? ` ${what}` : ''}.`);
            return;
          }
        } catch {
          // un error de red en una vuelta no detiene la espera
        }
        await new Promise((r) => setTimeout(r, 2000));
      }
      if (!stop) {
        setReason('No llegó ninguna lectura en un minuto.');
        setPhase('fail');
        announce('No llegó ninguna lectura.', 'assertive');
      }
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [phase, code, expect]);

  const run = async () => {
    setPhase('testing');
    setReason(null);
    setSeen(null);
    try {
      // El servidor manda la orden "test" y espera unos segundos a que el equipo conteste.
      const r = await devices.test(code);
      setMs(r.latencyMs ?? null);
      if (!r.ok) {
        setReason(r.reason ?? r.message);
        setPhase('fail');
        announce('No respondió.', 'assertive');
        return;
      }
      // La impresora contesta su estado (~HS): si respondió ok, tiene etiquetas,
      // cinta y la tapa cerrada. La prueba no gasta etiquetas.
      if (expect) {
        setPhase('waiting_event');
        announce(`Respondió. ${expect.ask}`);
      } else {
        setPhase('ok');
        announce('Listo: el equipo respondió.');
      }
    } catch (e) {
      setReason(e instanceof ApiError ? e.message : 'No se pudo conectar con el servidor.');
      setPhase('fail');
    }
  };

  return (
    <div className="card">
      {phase === 'idle' && (
        <>
          <p>{kind === 'printer' ? 'Vamos a preguntarle a la impresora si está lista (etiquetas, cinta y tapa cerrada). No se imprime nada.' : 'Vamos a comprobar que el equipo contesta.'}</p>
          <button type="button" onClick={run}>Probar ahora</button>
        </>
      )}
      {phase === 'testing' && <p role="status">Probando…</p>}
      {phase === 'waiting_event' && expect && (
        <>
          <p className="prompt">Respondió{ms != null ? ` en ${ms} ms` : ''}. {expect.ask}</p>
          <p className="muted" role="status">Esperando la lectura…</p>
        </>
      )}
      <div role="status">
        {phase === 'ok' && (
          <Notice kind="ok" live={false}>
            Listo{seen && seen !== 'sí' ? `: llegó ${seen}` : ''}. {ms != null ? `El equipo respondió en ${ms} ms.` : 'El equipo respondió.'}
            {kind === 'printer' ? ' La impresora está lista para imprimir.' : ''}
          </Notice>
        )}
      </div>
      <div role="alert">
        {phase === 'fail' && (
          <div className="notice err" style={{ display: 'block' }}>
            <strong>Todavía no.</strong> Revisa:
            <ul>
              {whatToCheck(protocol, reason).map((x) => <li key={x}>{x}</li>)}
            </ul>
            {reason && <p className="small">Motivo: {reason}</p>}
          </div>
        )}
      </div>
      {phase === 'ok' && <button type="button" onClick={onDone}>Terminar</button>}
      {phase === 'fail' && <button type="button" className="secondary" onClick={run}>Probar otra vez</button>}
    </div>
  );
}
