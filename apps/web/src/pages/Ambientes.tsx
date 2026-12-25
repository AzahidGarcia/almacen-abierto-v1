// Ajustes > Ambientes: en qué ambiente estás, descargar la configuración de
// este ambiente y ver qué cambiaría si aplicas un paquete de otro ambiente.
//
// Aquí solo se COMPARA (con ensayo: no se guarda nada). Aplicar es un paso
// grande que se hace con `pnpm entorno:aplicar` por alguien técnico, para que
// quede en una sola transacción y con su reporte (docs/manuales/ambientes.md).
import { useState } from 'react';
import { sendRaw } from '../lib/api';
import { useSession } from '../lib/session';
import { Kpi, Notice, PageHead } from '../components/ui';
import { useAmbiente } from '../components/EnvBadge';
import { t } from '../lib/i18n';
import { Trans } from '../components/Trans';

interface Cambio { campo: string; antes: unknown; despues: unknown }
interface Fila { seccion: string; titulo: string; clave: string; estado: 'nuevo' | 'cambiado' | 'igual' | 'solo_destino'; cambios: Cambio[]; conflictos: string[]; aprobacion?: string }
interface Informe {
  origen: { ambiente: string | null; organizacion: string };
  destino: { ambiente: string | null; organizacion: string };
  resumen: { nuevos: number; cambiados: number; iguales: number; soloDestino: number; conflictos: number; comandos: number; aprobaciones: number };
  filas: Fila[];
}

const valor = (v: unknown) => (v == null || v === '' ? t('(vacío)') : typeof v === 'string' ? v : JSON.stringify(v));

/** Agrupa claves por sección para listas cortas ("Ubicaciones (12): A-01, A-02..."). */
function porSeccion(filas: Fila[]) {
  const m = new Map<string, string[]>();
  for (const f of filas) m.set(f.titulo, [...(m.get(f.titulo) ?? []), f.clave]);
  return [...m.entries()];
}

export function Ambientes() {
  const { can } = useSession();
  const amb = useAmbiente();
  const [informe, setInforme] = useState<Informe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [archivar, setArchivar] = useState(false);

  const comparar = async (file: File) => {
    setError(null);
    setInforme(null);
    setCargando(true);
    try {
      const paquete = JSON.parse(await file.text());
      const out = await sendRaw<{ informe: Informe }>('/api/environment/compare', { paquete, archivarSobrantes: archivar });
      setInforme(out.informe);
    } catch (e) {
      setError(e instanceof SyntaxError ? t('El archivo no es JSON. Usa el que descargaste de otro ambiente.') : (e as Error).message);
    } finally {
      setCargando(false);
    }
  };

  const conflictos = informe?.filas.filter((f) => f.conflictos.length) ?? [];
  const cambiados = informe?.filas.filter((f) => f.estado === 'cambiado' && f.cambios.length) ?? [];

  return (
    <>
      <PageHead icon="sliders" title={t('Ambientes')}>
        {t('Producción, pruebas, desarrollo y archivo histórico. Lleva la configuración de un ambiente a otro sin tocar la operación.')}
      </PageHead>

      <section className="card" aria-labelledby="amb-actual">
        <h2 id="amb-actual">{t('Estás en')}</h2>
        {amb?.ambiente ? (
          <p><strong style={{ color: amb.color ?? undefined }}>{amb.label}</strong>: {amb.descripcion}</p>
        ) : (
          <Notice kind="warn">{t('Este servidor no dice en qué ambiente está. Pide a quien lo instaló que defina APP_ENV (produccion, pruebas, desarrollo o archivo).')}</Notice>
        )}
        {amb?.ambiente && amb.ambiente !== 'produccion' && (
          <p><Trans t="Mensajes a otros sistemas: <1>{mensajes}</1>. Impresión en planta: <2>{impresion}</2>." partes={[<strong />, <strong />]} vars={{ mensajes: amb.salidas.webhooks ? t('habilitados') : t('bloqueados'), impresion: amb.salidas.impresoras ? t('habilitada') : t('bloqueada') }} /></p>
        )}
      </section>

      {can('environment.export') && (
        <section className="card" aria-labelledby="amb-exportar">
          <h2 id="amb-exportar">{t('1. Descargar la configuración de este ambiente')}</h2>
          <p>{t('Un archivo con almacenes, ubicaciones, artículos, reglas, roles, ajustes, equipos (sin tokens) y vistas por rol. No lleva inventario, pedidos, usuarios ni datos personales.')}</p>
          <a className="button" href="/api/environment/export" download>{t('Descargar archivo')}</a>
        </section>
      )}

      {can('environment.compare') && (
        <section className="card" aria-labelledby="amb-comparar">
          <h2 id="amb-comparar">{t('2. Ver qué cambiaría aquí')}</h2>
          <p>{t('Elige un archivo que descargaste en otro ambiente. Se compara y se ensaya sin guardar nada.')}</p>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={archivar} onChange={(e) => setArchivar(e.target.checked)} />
            {t('Incluir archivar lo que solo existe aquí (por defecto solo se avisa)')}
          </label>
          <label htmlFor="paquete">{t('Archivo de configuración (.json)')}</label>
          <input id="paquete" type="file" accept="application/json,.json" disabled={cargando}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void comparar(f); }} />
          {cargando && <p role="status">{t('Comparando y ensayando…')}</p>}
          {error && <Notice kind="err">{error}</Notice>}
        </section>
      )}

      {informe && (
        <section className="card" aria-labelledby="amb-resultado">
          <h2 id="amb-resultado">{t('Resultado')}</h2>
          <p><Trans t="Archivo de <1>{ambiente}</1> comparado contra <2>{destino}</2>." partes={[<strong />, <strong />]} vars={{ ambiente: informe.origen.ambiente ?? t('ambiente sin marca'), destino: informe.destino.ambiente ?? t('este ambiente') }} /></p>
          <div className="kpis">
            <Kpi label={t('Nuevos')} value={informe.resumen.nuevos} hint={t('se van a crear')} />
            <Kpi label={t('Cambian')} value={informe.resumen.cambiados} hint={t('ya existen y cambian')} />
            <Kpi label={t('Iguales')} value={informe.resumen.iguales} hint={t('no se tocan')} />
            <Kpi label={t('Solo aquí')} value={informe.resumen.soloDestino} hint={t('no se borran')} />
            <Kpi label={t('Con conflicto')} value={informe.resumen.conflictos} hint={t('esas partes no se aplican')} />
          </div>
          {!informe.resumen.comandos && <Notice kind="ok">{t('Este ambiente ya tiene la misma configuración: no hay nada que aplicar.')}</Notice>}
          {conflictos.length > 0 && (
            <>
              <h3>{t('Conflictos (no se aplican)')}</h3>
              <ul>{conflictos.flatMap((f) => f.conflictos.map((c, i) => <li key={`${f.seccion}-${f.clave}-${i}`}><strong>{f.titulo} · {f.clave}:</strong> {c}</li>))}</ul>
            </>
          )}
          {cambiados.length > 0 && (
            <>
              <h3>{t('Cambios (antes → después)')}</h3>
              <ul>
                {cambiados.slice(0, 200).map((f) => (
                  <li key={`${f.seccion}-${f.clave}`}>
                    <strong>{f.titulo} · {f.clave}</strong>
                    <ul>{f.cambios.map((c) => <li key={c.campo}>{c.campo}: {valor(c.antes)} → {valor(c.despues)}</li>)}</ul>
                  </li>
                ))}
              </ul>
            </>
          )}
          {(['nuevo', 'solo_destino'] as const).map((estado) => {
            const grupos = porSeccion(informe.filas.filter((f) => f.estado === estado));
            if (!grupos.length) return null;
            return (
              <div key={estado}>
                <h3>{estado === 'nuevo' ? t('Nuevos') : t('Solo en este ambiente')}</h3>
                <ul>{grupos.map(([tabla, claves]) => <li key={tabla}><strong>{tabla} ({claves.length}):</strong> {claves.slice(0, 30).join(', ')}{claves.length > 30 ? ` ${t('y {n} más', { n: claves.length - 30 })}` : ''}</li>)}</ul>
              </div>
            );
          })}
          <Notice kind="warn">
            <Trans t="Para aplicarlo, alguien técnico corre en este servidor: <1/>. Todo va en una sola transacción, con los permisos, la auditoría y las aprobaciones de siempre, y nunca borra nada." partes={[<code>pnpm entorno:aplicar archivo.json</code>]} />
          </Notice>
        </section>
      )}
    </>
  );
}
