// Motor de pantallas RF. Lee la definición del flujo (ya con la variante del
// almacén aplicada por el servidor) y la ejecuta paso a paso. No contiene
// reglas de negocio: el servidor valida todo, aquí solo se guía a la persona.
//
// Qué pantalla sigue lo decide engine.ts (copia del motor del servidor): salta
// los pasos que no aplican al artículo, contesta solos los que tienen una sola
// respuesta posible y lee etiquetas GS1-128. Los atajos que usa cada almacén
// vienen del ajuste ui.rf_speed (consulta view.rf_speed).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, command, query, type CommandResult } from '../lib/api';
import { cachedQuery, listConflicts, onQueueChange, queuedTaskIds, type QueuedCommand } from '../lib/offline';
import { feedback } from '../lib/scanner';
import { useSession } from '../lib/session';
import { hora, m, t, tn } from '../lib/i18n';
import { Notice, TraceCode, describeResult } from '../components/ui';
import { ScanField } from './ScanField';
import { VoiceAssist } from './VoiceAssist';
import { DeviceIndicator } from '../components/LocalDevices';
import { FLOW_ICON, Icon } from '../components/Icon';
import {
  CHOICE_LABEL, buildCommandInput, checkValue, countLine, doneMessage, gs1Values, isVisible, needsItemInfo, nextIndex, parseGs1, speedFor, suggested,
  type EngineStep, type ItemInfo, type LineState, type SpeedSetting,
} from './engine';
import { pasosTraducidos, traduceRevision } from './textos-motor';
import { Trans } from '../components/Trans';

export type RfStep = EngineStep;
export interface RfFlow {
  id: string; title: string; icon: string; command: string; permission: string; taskKind?: string;
  /** Tareas que no vienen de la cola general (por ejemplo, movimientos del patio). */
  taskSource?: { query: string; claim: string; release: string };
  setup?: { command: string; steps: RfStep[]; resultField: string; inputField: string; done?: string };
  steps: RfStep[]; linesField?: string; repeat?: boolean; requireScan?: boolean;
  /** Mensaje al terminar (ver renderDone en engine.ts). */
  done?: string;
}
type Task = Record<string, string | number | null> & { id: string };

/** Flujos con paso previo que se cierran al terminar (recibo de proveedor, recepción de devolución). */
const CLOSE_SETUP: Record<string, { command: string; field: string; label: string }> = {
  receive: { command: 'receipt.close', field: 'receiptId', label: m('Cerrar recibo') },
  return_receive: { command: 'rma.receive_close', field: 'returnReceiptId', label: m('Cerrar recepción') },
};

export function RfRunner({ flow, onExit, speedSetting }: { flow: RfFlow; onExit: () => void; speedSetting?: SpeedSetting | null }) {
  const { warehouse, meta } = useSession();
  // Los atajos se fijan al abrir el flujo: si el ajuste llega después, no se pierde la línea a medias.
  const [speed] = useState(() => speedFor(speedSetting, flow.id));
  const [task, setTask] = useState<Task | null>(null);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [setupId, setSetupId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  // Campos tecleados a mano (no escaneados): en recepción se registran como "el código no leyó".
  const [typed, setTyped] = useState<Record<string, boolean>>({});
  const [lines, setLines] = useState<Record<string, unknown>[]>([]);
  // Posición del paso en pantalla dentro de la lista completa de pasos, y por dónde se llegó (para Atrás).
  const [idx, setIdx] = useState<number | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  // "Más datos": muestra los pasos de excepción (daño, unidad, notas) solo en esta línea.
  const [extras, setExtras] = useState(false);
  // Lo que el servidor dijo del artículo escaneado (lote, caducidad…); null = no se sabe.
  const [item, setItem] = useState<ItemInfo | null>(null);
  // Mensaje de qué se hizo al terminar ("Movidas 12 pzas de A-01-01 a B-02-03").
  const [doneText, setDoneText] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState<string | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [busy, setBusy] = useState(false);
  // Conteo: motivo (evento, reconteo) y, si no es ciego, lo que dice el sistema.
  // Una regla propia pidió un dato extra (por ejemplo un segundo escaneo): se pide aquí y se reenvía.
  const [ruleAsk, setRuleAsk] = useState<{ fields: { field: string; label: string }[]; cmdName: string; payload: Record<string, unknown>; setup: boolean; data: Record<string, string> } | null>(null);
  const [countInfo, setCountInfo] = useState<{ reason: string | null; attempt: number; expected: { sku: string; lot_code: string | null; qty: number }[] | null } | null>(null);

  const inSetup = !!flow.setup && !setupId;
  const allSteps = useMemo(() => pasosTraducidos(t, inSetup ? flow.setup!.steps : flow.steps, CHOICE_LABEL), [inSetup, flow]);
  const lineState = useCallback((vals: Record<string, string>, it: ItemInfo | null, ext: boolean): LineState => (
    { values: vals, task, item: it, extras: ext, speed }
  ), [task, speed]);
  const step = idx === null ? undefined : allSteps[idx];
  // Avance: cuántos pasos se ven y en cuál vas (cambia cuando se sabe qué artículo es).
  const shown = useMemo(() => allSteps.map((s, i) => ({ s, i })).filter(({ s }) => isVisible(s, lineState(values, item, extras), allSteps)), [allSteps, values, item, extras, lineState]);
  const position = Math.max(1, shown.findIndex(({ i }) => i === idx) + 1);
  const hasExtras = speed.extrasOnDemand && allSteps.some((s) => s.extra);
  const needsTask = !!flow.taskKind && !task;
  const cmdName = inSetup ? flow.setup!.command : flow.command;
  const takesWarehouse = !!meta?.commands.find((c) => c.name === cmdName)?.input.properties?.warehouseCode;

  // Sin red: se trabaja con la última copia de las tareas (guardada cuando
  // había señal). Las que ya tienen una confirmación en cola se ocultan para
  // no surtirlas dos veces.
  const [offlineSince, setOfflineSince] = useState<number | null>(null);
  const loadTasks = useCallback(async (): Promise<Task[]> => {
    if (!flow.taskKind || !warehouse) return [];
    const name = flow.taskSource?.query ?? 'view.my_tasks';
    const input = { warehouseCode: warehouse, kind: flow.taskKind };
    try {
      const out = await cachedQuery<Task[]>(name, input, () => query<Task[]>(name, input));
      const busyIds = await queuedTaskIds();
      const list = out.data.filter((tk) => !busyIds.has(tk.id));
      setTasks(list);
      setOfflineSince(out.fromCache ? (out.savedAt ?? Date.now()) : null);
      return list;
    } catch (e) {
      setResult(e as Error);
      setTasks([]);
      return [];
    }
  }, [flow.taskKind, flow.taskSource, warehouse]);
  useEffect(() => void loadTasks(), [loadTasks]);
  // Al volver la red, la lista se refresca sola.
  useEffect(() => {
    const on = () => void loadTasks();
    window.addEventListener('online', on);
    return () => window.removeEventListener('online', on);
  }, [loadTasks]);

  // Conflictos al sincronizar: otra persona tomó o terminó la misma tarea.
  const [conflicts, setConflicts] = useState<QueuedCommand[]>([]);
  useEffect(() => {
    const load = () => void listConflicts().then(setConflicts);
    load();
    return onQueueChange(load);
  }, []);
  useEffect(() => {
    setCountInfo(null);
    if (task && flow.taskKind === 'count') void query<typeof countInfo>('view.count_task', { taskId: task.id }).then(setCountInfo).catch(() => undefined);
  }, [task, flow.taskKind]);

  const fromTask = (key?: string) => (key && task ? task[key] : undefined);
  /** Valor propuesto en pantalla: lo ya capturado, lo que falta del ASN, lo de la tarea o el de por defecto. */
  const suggestedFor = (s: RfStep) => suggested(s, lineState(values, item, extras));

  // Lo que se sabe de cada código escaneado, para no preguntar dos veces lo mismo.
  const itemCache = useRef(new Map<string, ItemInfo | null>());
  /** Pregunta al servidor qué artículo es (lote, caducidad, lo que falta del ASN). Sin red: null. */
  const lookupItem = async (code: string): Promise<ItemInfo | null> => {
    if (!warehouse || !navigator.onLine || !meta?.queries?.some((q) => q.name === 'view.rf_scan')) return null;
    const receiptId = flow.id === 'receive' && setupId ? setupId : undefined;
    const key = `${code}|${receiptId ?? ''}`;
    if (itemCache.current.has(key)) return itemCache.current.get(key)!;
    try {
      // Si el servidor tarda, se sigue sin esperar: en la duda se preguntan todos los pasos.
      const out = await Promise.race([
        query<ItemInfo & { kind: string }>('view.rf_scan', { warehouseCode: warehouse, code, receiptId }),
        new Promise<null>((ok) => setTimeout(() => ok(null), 1500)),
      ]);
      const info = out && out.kind === 'item' ? out : null;
      itemCache.current.set(key, info);
      return info;
    } catch {
      return null;
    }
  };

  /** Empieza una línea nueva: busca la primera pantalla (algunas se contestan solas). */
  const resetSteps = useCallback(() => {
    const first = nextIndex(allSteps, { values: {}, task, item: null, extras: false, speed }, -1);
    setValues(first.values);
    setTyped({});
    setIdx(first.index);
    setHistory([]);
    setExtras(false);
    setItem(null);
    setPendingConfirm(null);
    setMismatch(null);
  }, [allSteps, task, speed]);
  // Al tomar una tarea o abrir el paso previo, se calcula la primera pantalla.
  useEffect(() => resetSteps(), [resetSteps]);

  /** Va a la siguiente pantalla después de `from`; si ya no hay, manda el comando. */
  const goFrom = (vals: Record<string, string>, from: number, it: ItemInfo | null, ext: boolean) => {
    const r = nextIndex(allSteps, lineState(vals, it, ext), from);
    if (r.index !== null) {
      setValues(r.values);
      setHistory(idx !== null ? [...history, idx] : history);
      setIdx(r.index);
    } else if (!inSetup && flow.linesField) {
      // Conteo: guarda la línea y vuelve a empezar; "Terminar" manda todo.
      setLines([...lines, buildLine(r.values)]);
      resetSteps();
    } else void finish(r.values);
  };

  const finish = async (vals: Record<string, string>, extraLines?: Record<string, unknown>[]) => {
    // La entrada del comando se arma en engine.ts (la misma función usa la terminal de texto).
    const { payload, summary } = buildCommandInput({
      flowId: flow.id, steps: allSteps, values: vals, task, inSetup,
      linesField: flow.linesField, lines: extraLines ?? lines,
      warehouseCode: takesWarehouse ? warehouse : null, typed,
      setupInputField: flow.setup?.inputField, setupId,
    });
    await send(cmdName, payload, inSetup, undefined, summary);
  };

  /** Arma el mensaje de qué se hizo con la plantilla del flujo. */
  const describeDone = (setup: boolean, data: Record<string, unknown>, out: CommandResult): string | null => {
    const fromServer = 'result' in out ? (out.result as Record<string, unknown> | null) : null;
    return doneMessage(setup ? flow.setup?.done : flow.done, allSteps, data, fromServer);
  };

  /** Tras terminar una tarea: recarga la lista y, si el almacén lo usa, toma sola la siguiente. */
  const afterTask = async () => {
    setTask(null);
    const list = await loadTasks();
    if (speed.chainNextTask && list[0]) await take(list[0], true);
  };

  /** Envía el comando; si una regla propia pide un dato extra, lo pide en pantalla y reenvía. */
  const send = async (name: string, payload: Record<string, unknown>, setup: boolean, ruleData?: Record<string, string>, summary?: Record<string, unknown>) => {
    setBusy(true);
    try {
      // Con datos de una regla no se encola sin red: la regla debe revisarlos en línea.
      const out = await command(name, payload, { offline: !setup && !ruleData, ruleData });
      feedback(true);
      setResult(out);
      setDoneText(describeDone(setup, summary ?? payload, out));
      setRuleAsk(null);
      // Lo que falta del ASN cambió: la próxima vez se vuelve a preguntar.
      itemCache.current.clear();
      if (setup && out.status === 'done') setSetupId((out.result as Record<string, string>)[flow.setup!.resultField] ?? null);
      resetSteps();
      setLines([]);
      if (!setup && task) await afterTask();
    } catch (e) {
      feedback(false);
      const fields = e instanceof ApiError && e.code === 'rule_needs_data' ? (e.details as { fields?: { field: string; label: string }[] })?.fields : null;
      if (fields?.length) setRuleAsk({ fields, cmdName: name, payload, setup, data: ruleData ?? {} });
      setDoneText(null);
      setResult(e as Error);
    } finally {
      setBusy(false);
    }
  };

  /** Guarda un dato pedido por la regla; cuando están todos, reenvía. */
  const answerRule = (value: string) => {
    if (!ruleAsk) return;
    const missing = ruleAsk.fields.find((f) => f.field.startsWith('data.') && ruleAsk.data[f.field.slice(5)] === undefined);
    if (!missing) return;
    const data = { ...ruleAsk.data, [missing.field.slice(5)]: value };
    const stillMissing = ruleAsk.fields.some((f) => f.field.startsWith('data.') && data[f.field.slice(5)] === undefined);
    if (stillMissing) setRuleAsk({ ...ruleAsk, data });
    else void send(ruleAsk.cmdName, ruleAsk.payload, ruleAsk.setup, data, ruleAsk.payload);
  };
  const ruleMissing = ruleAsk?.fields.find((f) => f.field.startsWith('data.') && ruleAsk.data[f.field.slice(5)] === undefined);

  const accept = async (input: string, scanned = true) => {
    // Mientras se pregunta al servidor por el artículo, no se acepta otra captura.
    if (!step || idx === null || busy) return;
    let raw = input;
    // Etiqueta GS1-128: un escaneo llena artículo, lote, caducidad, serie y cantidad.
    let fills: Record<string, string> = {};
    const gs1 = speed.gs1 && step.input === 'scan' ? parseGs1(raw) : null;
    if (gs1) {
      fills = gs1Values(gs1, allSteps, step.field, values);
      if (fills[step.field]) raw = fills[step.field]!;
      delete fills[step.field];
    }
    const expected = fromTask(step.expect);
    if (expected && raw !== String(expected) && mismatch !== raw) {
      // Un código de barras del mismo artículo (pieza, no caja) cuenta como el artículo esperado.
      const info = step.field === 'sku' ? await lookupItem(raw) : null;
      if (info && info.sku === String(expected) && info.factor === 1) raw = info.sku;
      else {
        feedback(false);
        setMismatch(raw);
        return;
      }
    }
    // Validación extra del paso (la pone el Diseñador de flujos): avisa antes de seguir.
    const notValid = traduceRevision(t, checkValue(step, raw), step);
    if (notValid) {
      feedback(false);
      setResult(new ApiError('validation', notValid, 400));
      return;
    }
    if (step.confirmTwice && pendingConfirm === null) {
      setPendingConfirm(raw);
      return;
    }
    if (step.confirmTwice && pendingConfirm !== raw) {
      feedback(false);
      setPendingConfirm(null);
      setResult(new ApiError('confirm', t('Las dos capturas no coinciden. Vuelve a capturar.'), 400));
      return;
    }
    setPendingConfirm(null);
    setMismatch(null);
    const next: Record<string, string> = { ...values, [step.field]: raw };
    // Lo que llenó la etiqueta GS1 queda marcado como escaneado: esas pantallas se saltan.
    for (const [k, v] of Object.entries(fills)) Object.assign(next, { [k]: v, [`${k}@scan`]: '1' });
    setTyped({ ...typed, [step.field]: !scanned });
    // Después del artículo, se pregunta qué maneja (lote, caducidad…) para no pedir lo que no aplica.
    let it = item;
    if (needsItemInfo(allSteps, step.field)) {
      setBusy(true);
      it = await lookupItem(raw);
      setBusy(false);
      setItem(it);
    }
    goFrom(next, idx, it, extras);
  };

  /** Saltar un paso opcional. */
  const skip = () => {
    if (!step || idx === null) return;
    const vals = { ...values };
    delete vals[step.field];
    goFrom(vals, idx, item, extras);
  };

  /** Atrás: regresa a la pantalla anterior conservando lo capturado. */
  const goBack = () => {
    const prev = history[history.length - 1];
    if (prev === undefined) return;
    setHistory(history.slice(0, -1));
    setIdx(prev);
    setPendingConfirm(null);
    setMismatch(null);
  };

  const buildLine = (vals: Record<string, string>) => countLine(flow.steps, vals);

  /** Toma una tarea. `chained` = llegó sola al terminar la anterior: se conserva el mensaje de lo hecho. */
  const take = async (tk: Task, chained = false) => {
    setBusy(true);
    try {
      // Sin red la toma se encola; si alguien más la tomó, se verá como conflicto al sincronizar.
      await command(flow.taskSource?.claim ?? 'task.claim', { taskId: tk.id }, { offline: true });
      setTask(tk); // al cambiar la tarea, resetSteps calcula la primera pantalla
      if (!chained) {
        setResult(null);
        setDoneText(null);
      }
    } catch (e) {
      setResult(e as Error);
      setDoneText(null);
      await loadTasks();
    } finally {
      setBusy(false);
    }
  };

  const release = async () => {
    if (task) await command(flow.taskSource?.release ?? 'task.release', { taskId: task.id }, { offline: true }).catch(() => undefined);
    setTask(null);
    await loadTasks();
  };

  // Mensaje de resultado: si el comando se hizo, dice qué se hizo; si no, el motivo.
  const doneInfo = ((): { kind: 'ok' | 'warn' | 'err'; text: string } | null => {
    if (!doneText || !result || result instanceof Error) return null;
    if (result.status === 'done') {
      const warnings = (result.result as { ruleWarnings?: string[] } | null)?.ruleWarnings;
      return { kind: warnings?.length ? 'warn' : 'ok', text: `${doneText}${warnings?.length ? ` ${t('Avisos: {warnings}', { warnings: warnings.join(' · ') })}` : ''}` };
    }
    if (result.status === 'queued') return { kind: 'warn', text: `${t('Sin señal: quedó guardado y se enviará solo al volver la red.')} ${doneText}` };
    return null;
  })();

  // Accesibilidad: el resultado de cada comando se pinta dentro de dos
  // regiones vivas que siempre existen (errores: alert, lo demás: status).
  // Cada resultado nuevo cambia la llave del aviso, así el lector de pantalla
  // vuelve a leerlo aunque sea igual al anterior.
  const resultInfo = doneInfo ?? describeResult(result);
  const [resultSeq, setResultSeq] = useState(0);
  useEffect(() => setResultSeq((n) => n + 1), [result]);

  return (
    <div className="rf">
      <div className="rf-head">
        <h1><Icon name={FLOW_ICON[flow.id] ?? 'scan'} size={26} /> {flow.title}</h1>
        <button className="secondary" onClick={task ? release : onExit}>{t('Atrás')}</button>
      </div>
      {/* Qué equipo está conectado a esta pistola (escáner USB o de anillo, báscula). */}
      <DeviceIndicator />
      {ruleMissing && (
        // Dato extra que pide una regla propia del almacén (por ejemplo el segundo escaneo de un controlado).
        <div className="card">
          <h2 className="prompt">{ruleMissing.label}</h2>
          <ScanField type="scan" requireScan={false} initial="" onValue={(v) => answerRule(v)} key={`rule-${ruleMissing.field}`} label={ruleMissing.label} />
          <button className="secondary" disabled={busy} onClick={() => setRuleAsk(null)}>{t('Atrás')}</button>
        </div>
      )}
      {step && !needsTask && (
        <div className="progress" role="progressbar" aria-label={t('Avance')} aria-valuemin={1} aria-valuemax={Math.max(1, shown.length)}
          aria-valuenow={position} aria-valuetext={t('Paso {position} de {n}', { position, n: shown.length })}>
          <span style={{ width: `${(position / Math.max(1, shown.length)) * 100}%` }} />
        </div>
      )}
      <div role="alert" aria-atomic="true">
        {/* El código de rastreo va aparte del texto: la voz no lo lee, pero soporte lo pide. */}
        {resultInfo?.kind === 'err' && <Notice key={resultSeq} kind="err" live={false}>{resultInfo.text}<TraceCode traceId={result instanceof ApiError ? result.traceId : undefined} /></Notice>}
      </div>
      <div role="status" aria-atomic="true">
        {resultInfo && resultInfo.kind !== 'err' && <Notice key={resultSeq} kind={resultInfo.kind} live={false}>{resultInfo.text}</Notice>}
      </div>
      {offlineSince !== null && (
        <Notice kind="warn">
          {t('Sin red: trabajas con tus tareas guardadas a las {offlineSince}. Lo que confirmes se manda solo al volver la señal.', { offlineSince: hora(offlineSince) })}
        </Notice>
      )}
      {conflicts.length > 0 && (
        <div className="notice err" role="alert" data-testid="sync-conflicts" style={{ display: 'block' }}>
          <strong>{t('Conflicto al sincronizar.')}</strong>{' '}
          {tn(conflicts.length, 'Una confirmación no se aplicó: otra persona ya tomó o terminó esa tarea. El inventario no se movió dos veces.',
            '{n} confirmaciones no se aplicaron: otra persona ya tomó o terminó esa tarea. El inventario no se movió dos veces.')}
          <ul>
            {conflicts.map((c) => {
              const inp = (c.input ?? {}) as Record<string, unknown>;
              return <li key={c.key}>{c.name === 'task.claim' ? t('Tomar tarea') : t('Surtido')} {inp.sku ? `${String(inp.sku)} ` : ''}{inp.locationCode ? t('en {locationCode}', { locationCode: String(inp.locationCode) }) : ''}: {c.error}</li>;
            })}
          </ul>
          <Trans t="Revisa con tu supervisor y quítalos en <1>Pendientes</1>." partes={[<a href="/pendientes" />]} />
        </div>
      )}

      {needsTask ? (
        <div>
          {tasks === null && <p className="muted">…</p>}
          {tasks?.length === 0 && <p className="muted">{t('No hay tareas pendientes.')}</p>}
          {tasks?.map((tk) => (
            <button key={tk.id} className="task-item" disabled={busy} onClick={() => take(tk)}>
              <strong>{tk.from_location ?? tk.to_location}</strong> → {tk.sku ?? ''} {tk.qty ? `× ${tk.qty}` : ''}
              <div className="muted">{tk.description ?? ''} {tk.lot_code ? `· ${t('lote {lot_code}', { lot_code: tk.lot_code })}` : ''} {tk.to_location ? `· ${t('a {to_location}', { to_location: tk.to_location })}` : ''}</div>
            </button>
          ))}
        </div>
      ) : step ? (
        <div>
          {task && (
            <div className="card">
              <div>{task.sku} {task.description ?? ''}</div>
              <div className="muted">
                {task.from_location && task.to_location ? t('De {from_location} a {to_location}', { from_location: task.from_location, to_location: task.to_location })
                  : task.from_location ? t('De {from_location}', { from_location: task.from_location })
                    : task.to_location ? t('a {to_location}', { to_location: task.to_location }) : ''} {task.qty ? `· ${t('{qty} pzas', { qty: task.qty })}` : ''}
                {task.lot_code ? ` · ${t('lote {lot_code}', { lot_code: task.lot_code })}` : ''}
                {task.container_code ? ` · ${t('va en {container_code}', { container_code: task.container_code })}` : ''}
              </div>
            </div>
          )}
          {countInfo && (countInfo.reason || countInfo.attempt > 1 || countInfo.expected) && (
            <div className="card">
              {countInfo.attempt > 1 && <div><strong>{t('Reconteo')}</strong></div>}
              {countInfo.reason && <div className="muted">{countInfo.reason}</div>}
              {countInfo.expected?.map((e) => (
                <div key={`${e.sku}-${e.lot_code ?? ''}`} className="muted">{t('Sistema: {sku}', { sku: e.sku })}{e.lot_code ? ` ${t('lote {lot_code}', { lot_code: e.lot_code })}` : ''} · {e.qty}</div>
              ))}
            </div>
          )}
          {/* El paso actual es un encabezado: el lector de pantalla salta a él y las pruebas lo buscan por rol. */}
          <h2 className="prompt">{pendingConfirm !== null ? t('Confirma: {label}', { label: step.label }) : step.label}</h2>
          {fromTask(step.expect) !== undefined && fromTask(step.expect) !== null && <div className="expect">{String(fromTask(step.expect))}</div>}
          {/* Voz (opcional, apagada por defecto): lee el paso y acepta "listo" o el dígito de control. */}
          <VoiceAssist
            key={`voz-${inSetup}-${idx}-${pendingConfirm !== null}-${task?.id ?? ''}`}
            prompt={pendingConfirm !== null ? t('Confirma: {label}', { label: step.label }) : step.label}
            expected={fromTask(step.expect) != null ? String(fromTask(step.expect)) : undefined}
            isLocation={/location/i.test(step.expect ?? '')}
            readyValue={String(suggestedFor(step) ?? '') || undefined}
            inputType={step.input}
            options={step.input === 'choice' ? step.options?.map((o) => ({ value: o, label: step.optionLabels?.[o] ?? o })) : undefined}
            allowListen={!flow.requireScan}
            disabled={busy}
            onValue={(v) => void accept(v, false)}
          />
          {mismatch && (
            <p className="notice warn" role="alert">
              {t('Leíste {mismatch}, no coincide con lo esperado. Escanea otra vez o vuelve a leer {mismatch} para continuar de todos modos (el sistema lo validará).', { mismatch })}
            </p>
          )}
          {step.input === 'choice' && step.options ? (
            // Opciones fijas: un botón por opción, sin teclear.
            <div className="actions">
              {step.options.map((o) => (
                <button key={o} disabled={busy} onClick={() => accept(o)}>{step.optionLabels?.[o] ?? o}</button>
              ))}
            </div>
          ) : (
          <ScanField
            type={step.input}
            requireScan={flow.requireScan}
            initial={pendingConfirm !== null ? '' : String(suggestedFor(step) ?? '')}
            onValue={(v, scanned) => void accept(v, scanned)}
            label={`${pendingConfirm !== null ? t('Confirma: {label}', { label: step.label }) : step.label}${fromTask(step.expect) != null ? ` ${String(fromTask(step.expect))}` : ''}`}
            key={`${inSetup}-${idx}-${pendingConfirm !== null}`}
          />
          )}
          <div className="actions" role="group" aria-label={t('Acciones del paso')}>
            <button className="secondary" disabled={!history.length} onClick={goBack}>{t('Atrás')}</button>
            <button className="secondary" disabled={!step.optional || busy} onClick={skip}>{t('Saltar')}</button>
          </div>
          {hasExtras && !extras && (
            // Datos de excepción (daño, unidad, cantidad parcial, notas) a un toque, sin estorbar el camino normal.
            <button className="secondary" disabled={busy} onClick={() => setExtras(true)}>{t('Más datos')}</button>
          )}
          {task && flow.taskKind === 'pick' && (
            <button className="secondary" disabled={busy} onClick={async () => {
              // Faltante: se toma lo que hay, se libera el resto, se busca en otra ubicación y se pide conteo.
              const found = window.prompt(t('¿Cuántas piezas encontraste en {from_location}?', { from_location: task.from_location }), '0');
              if (found === null || Number.isNaN(Number(found))) return;
              try {
                setResult(await command('pick.short', { taskId: task.id, locationCode: task.from_location, sku: task.sku, foundQty: Number(found),
                  lotCode: task.lot_code ?? undefined, reason: 'Faltante reportado en piso' }));
                setDoneText(t('Faltante reportado en {from_location}: encontraste {found} de {sku}. Se pidió conteo.', { from_location: task.from_location, found: Number(found), sku: task.sku }));
                await afterTask();
              } catch (e) {
                setResult(e as Error);
              }
            }}>{t('Reportar faltante')}</button>
          )}
          {task && flow.taskKind === 'putaway' && (
            <div className="actions">
              <button className="secondary" disabled={busy} onClick={async () => {
                // La ubicación sugerida está llena u ocupada: el sistema sugiere otra y queda registrado.
                try {
                  const out = await command<{ newLocation: string | null }>('putaway.report_full', { taskId: task.id, reason: 'full' });
                  setResult(out);
                  setDoneText(out.status === 'done' ? `${t('Ubicación {to_location} reportada llena.', { to_location: task.to_location })}${out.result.newLocation ? ` ${t('Nueva sugerida: {newLocation}.', { newLocation: out.result.newLocation })}` : ''}` : null);
                  if (out.status === 'done') setTask({ ...task, to_location: out.result.newLocation });
                } catch (e) {
                  setResult(e as Error);
                }
              }}>{t('Ubicación llena')}</button>
              <button className="secondary" disabled={busy} onClick={async () => {
                // Dejar a medias: lo que falta queda libre para que otra persona lo termine.
                const why = window.prompt(t('¿Por qué dejas el acomodo a medias?'), t('Fin de turno'));
                if (!why) return;
                try {
                  setResult(await command('putaway.pause', { taskId: task.id, reason: why }));
                  setDoneText(t('Acomodo de {sku} dejado a medias: lo que falta quedó libre.', { sku: task.sku }));
                  setTask(null);
                  await loadTasks();
                } catch (e) {
                  setResult(e as Error);
                }
              }}>{t('Dejar a medias')}</button>
            </div>
          )}
          {task && flow.taskKind === 'replenish' && (
            <button className="secondary" disabled={busy} onClick={async () => {
              // El origen no tiene lo esperado: se mueve lo que hay, se pide conteo del origen y se busca otro origen.
              const found = window.prompt(t('¿Cuántas piezas encontraste en {from_location}?', { from_location: task.from_location }), '0');
              if (found === null || Number.isNaN(Number(found))) return;
              try {
                setResult(await command('replenish.short', { taskId: task.id, foundQty: Number(found), reason: 'Origen sin saldo reportado en piso' }));
                setDoneText(t('Origen {from_location} sin saldo: se movieron {found} y se pidió conteo.', { from_location: task.from_location, found: Number(found) }));
                await afterTask();
              } catch (e) {
                setResult(e as Error);
              }
            }}>{t('Origen sin saldo')}</button>
          )}
          {flow.linesField && !inSetup && (
            <button disabled={!lines.length || busy} onClick={() => void finish(values, lines)}>
              {tn(lines.length, 'Terminar conteo ({n} líneas)', 'Terminar conteo ({n} líneas)')}
            </button>
          )}
          {setupId && flow.repeat && (
            <button className="secondary" disabled={busy} onClick={async () => {
              // Al terminar de recibir se cierra el recibo: compara contra el ASN y avisa diferencias.
              const close = CLOSE_SETUP[flow.id];
              if (close) {
                try {
                  setResult(await command(close.command, { [close.field]: setupId }));
                  setDoneText(t('{label}: listo.', { label: t(close.label) }));
                } catch (e) {
                  setResult(e as Error);
                  setDoneText(null);
                  return;
                }
              }
              setSetupId(null);
            }}>
              {t(CLOSE_SETUP[flow.id]?.label ?? 'Empezar otro')}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}
