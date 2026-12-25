// Integraciones y migración masiva desde la app.
import { useEffect, useState } from 'react';
import { command, query, sendRaw, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { DataTable, Notice, ResultNotice, PageHead } from '../components/ui';
import { useSession } from '../lib/session';
import { t, tn } from '../lib/i18n';

type Row = Record<string, unknown>;

/** Lee un archivo del disco como base64 (sin subirlo a ningún otro lado). */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export function Migration() {
  const plan = useQuery<{ step: number; command: string; label: string; columns: { name: string; required: boolean }[] }[]>('view.import_plan', {});
  const batches = useQuery('view.import_batches', {});
  const [cmd, setCmd] = useState('');
  const [preview, setPreview] = useState<{ inputs: Row[]; rowMap: number[][]; fileName: string } | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);

  // Mientras haya lotes validando o aplicando, se refresca solo.
  useEffect(() => {
    if (!batches.data?.some((b) => ['validating', 'applying'].includes(String(b.status)))) return;
    const espera = setTimeout(() => void batches.reload(), 2000);
    return () => clearTimeout(espera);
  }, [batches]);

  const act = async (name: string, input: unknown) => {
    try {
      setResult(await command(name, input));
    } catch (e) {
      setResult(e as Error);
    }
    await batches.reload();
  };

  return (
    <div>
      <PageHead icon="upload" title={t('Migración')}>{t('Carga tus datos con plantillas, ensáyalos fila por fila y aplica por lotes que se pueden revertir.')}</PageHead>
      <p className="muted">{t('Carga en este orden. Cada archivo se valida primero en ensayo; nada se guarda hasta que lo apliques, y un lote aplicado se puede revertir.')}</p>
      <div className="card">
        <table>
          <tbody>
            {plan.data?.map((p) => (
              <tr key={p.command}>
                <td>{p.step}. <strong>{p.label}</strong> <span className="muted">({p.command})</span>
                  <div className="muted">{t('Obligatorias: {columns}', { columns: p.columns.filter((c) => c.required).map((c) => c.name).join(', ') || t('ninguna') })}</div></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <a href={`/api/import/template/${p.command}?format=xlsx`}>{t('Plantilla Excel')}</a> · <a href={`/api/import/template/${p.command}`}>CSV</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <h2>{t('Subir archivo')}</h2>
        <div className="row">
          <select value={cmd} onChange={(e) => setCmd(e.target.value)} aria-label={t('Qué vas a cargar')}>
            <option value="">{t('¿Qué vas a cargar?')}</option>
            {plan.data?.map((p) => <option key={p.command} value={p.command}>{p.label}</option>)}
          </select>
          <input type="file" accept=".csv,.xlsx" disabled={!cmd} aria-label={t('Archivo')} onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const out = await sendRaw<{ inputs: Row[]; rowMap: number[][] }>('/api/import/parse', { command: cmd, fileName: f.name, contentBase64: await fileToBase64(f) });
              setPreview({ ...out, fileName: f.name });
              setResult(null);
            } catch (err) {
              setResult(err as Error);
              setPreview(null);
            }
          }} />
        </div>
        {preview && (
          <>
            <Notice kind="ok">{tn(preview.inputs.length, '{n} registros leídos de {fileName}.', '{n} registros leídos de {fileName}.', { fileName: preview.fileName })}</Notice>
            <pre>{JSON.stringify(preview.inputs.slice(0, 3), null, 2)}</pre>
            <button onClick={async () => {
              await act('import.create', { command: cmd, inputs: preview.inputs, fileName: preview.fileName });
              setPreview(null);
            }}>{t('Crear lote y validar')}</button>
          </>
        )}
        <ResultNotice result={result} />
      </div>
      <h2>{t('Lotes')}</h2>
      {batches.data && (
        <DataTable rows={batches.data} name="lotes" actions={(b) => (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <button className="secondary" onClick={async () => setRows(await query<Row[]>('view.import_rows', { batchId: b.id }))}>{t('Filas')}</button>
            {b.status === 'validated' && <button onClick={() => act('import.apply', { batchId: b.id, skipInvalid: Number(b.invalid_rows) > 0 && window.confirm(t('Hay filas con error. ¿Aplicar solo las correctas?')) })}>{t('Aplicar')}</button>}
            {['applied', 'partially_applied'].includes(String(b.status)) && (
              <button className="danger" onClick={() => {
                const reason = window.prompt(t('¿Por qué se revierte este lote?'));
                if (reason) void act('import.revert', { batchId: b.id, reason });
              }}>{t('Revertir')}</button>
            )}
          </div>
        )} />
      )}
      {rows && <DataTable rows={rows} name="filas" columns={['row_no', 'status', 'error', 'input']} />}
    </div>
  );
}

export function Integrations() {
  const endpoints = useQuery('view.endpoints', {});
  const inbox = useQuery('view.inbox', {});
  const mappings = useQuery('view.mappings', {});
  const hooks = useQuery('view.webhooks', {});
  const [detail, setDetail] = useState<Row | null>(null);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const [draft, setDraft] = useState({ endpointCode: '', messageType: 'pedido@1', targetCommand: 'order.create', mapping: '{\n  "fields": {},\n  "arrays": {}\n}', sample: '{}' });
  const [tested, setTested] = useState<unknown>(null);
  const [explained, setExplained] = useState<{ explanation: string; steps: string[] } | null>(null);
  const { can } = useSession();
  return (
    <div>
      <PageHead icon="plug" title={t('Integraciones')}>{t('Cada mensaje externo con su estado, el comando que generó y la opción de reprocesar. También mapeos, webhooks y EDI.')}</PageHead>
      <ResultNotice result={result} />
      <h2>{t('Sistemas conectados')}</h2>
      {endpoints.data && <DataTable rows={endpoints.data} name="endpoints" />}
      <h2>{t('Mensajes recibidos')}</h2>
      {inbox.data && (
        <DataTable rows={inbox.data} name="bandeja" actions={(m) => (
          <div className="row" style={{ flexWrap: 'nowrap' }}>
            <button className="secondary" onClick={async () => setDetail(await query<Row>('view.inbox_message', { id: m.id }))}>{t('Ver')}</button>
            {['rejected', 'needs_review'].includes(String(m.status)) && can('ai.ask') && (
              <button className="secondary" onClick={async () => {
                try {
                  setExplained(await sendRaw<{ explanation: string; steps: string[] }>('/api/ai/explain', { error: String(m.error ?? m.status), context: `Mensaje ${m.message_type} de ${m.endpoint}` }));
                } catch (e) {
                  setResult(e as Error);
                }
              }}>{t('Explicar')}</button>
            )}
            {['rejected', 'needs_review'].includes(String(m.status)) && <button onClick={async () => {
              try {
                setResult(await command('integration.reprocess', { inboxId: m.id }));
              } catch (e) {
                setResult(e as Error);
              }
              setTimeout(() => void inbox.reload(), 1500);
            }}>{t('Reprocesar')}</button>}
          </div>
        )} />
      )}
      {explained && (
        <div className="card">
          <h2>{t('Qué pasó y qué hacer')}</h2>
          <p>{explained.explanation}</p>
          <ol>{explained.steps.map((p) => <li key={p}>{p}</li>)}</ol>
          <button className="secondary" onClick={() => setExplained(null)}>{t('Cerrar')}</button>
        </div>
      )}
      {detail && <div className="card"><button className="secondary" onClick={() => setDetail(null)}>{t('Cerrar')}</button><pre>{JSON.stringify(detail, null, 2)}</pre></div>}
      <h2>{t('Mapeos')}</h2>
      {mappings.data && <DataTable rows={mappings.data} name="mapeos" columns={['endpoint', 'message_type', 'version', 'target_command', 'created_at']} />}
      <div className="card">
        <h2>{t('Nuevo mapeo')}</h2>
        <div className="row">
          <input placeholder={t('Endpoint')} value={draft.endpointCode} onChange={(e) => setDraft({ ...draft, endpointCode: e.target.value })} aria-label={t('Endpoint')} />
          <input placeholder={t('Tipo (pedido@1)')} value={draft.messageType} onChange={(e) => setDraft({ ...draft, messageType: e.target.value })} aria-label={t('Tipo de mensaje')} />
          <input placeholder={t('Comando destino')} value={draft.targetCommand} onChange={(e) => setDraft({ ...draft, targetCommand: e.target.value })} aria-label={t('Comando destino')} />
        </div>
        <div className="row">
          <div><label htmlFor="mp">{t('Mapeo (JSON)')}</label><textarea id="mp" rows={10} value={draft.mapping} onChange={(e) => setDraft({ ...draft, mapping: e.target.value })} /></div>
          <div><label htmlFor="sm">{t('Mensaje de ejemplo')}</label><textarea id="sm" rows={10} value={draft.sample} onChange={(e) => setDraft({ ...draft, sample: e.target.value })} /></div>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <button className="secondary" onClick={async () => {
            try {
              setTested(await query('mapping.test', { messageType: draft.messageType, mapping: JSON.parse(draft.mapping), sample: draft.sample }));
            } catch (e) {
              setTested({ error: (e as Error).message });
            }
          }}>{t('Probar')}</button>
          <button onClick={async () => {
            try {
              setResult(await command('mapping.publish', { endpointCode: draft.endpointCode, messageType: draft.messageType, targetCommand: draft.targetCommand, mapping: JSON.parse(draft.mapping) }));
              await mappings.reload();
            } catch (e) {
              setResult(e as Error);
            }
          }}>{t('Publicar versión nueva')}</button>
        </div>
        {tested !== null && <pre>{JSON.stringify(tested, null, 2)}</pre>}
      </div>
      <h2>{t('Avisos (webhooks)')}</h2>
      {hooks.data && <DataTable rows={hooks.data} name="webhooks" />}
    </div>
  );
}
