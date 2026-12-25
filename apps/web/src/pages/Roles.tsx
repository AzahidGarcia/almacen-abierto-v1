// Roles: crear, copiar y editar roles con los permisos agrupados por proceso
// (entradas, inventario, salidas, patio...). La lista y las descripciones
// salen del registro de comandos, así que un comando nuevo aparece solo.
// El servidor impide dejar a la organización sin ningún administrador.
import { useEffect, useMemo, useState } from 'react';
import { command, type CommandResult } from '../lib/api';
import { useQuery } from '../lib/hooks';
import { hasPermission, useSession } from '../lib/session';
import { DataTable, Notice, PageHead, ResultNotice } from '../components/ui';
import { t } from '../lib/i18n';

interface Role { id: string; code: string; name: string; description: string | null; permissions: string[]; archived_at: string | null; users: number }
interface Group { key: string; label: string; wildcards: string[]; permissions: { permission: string; kind: 'command' | 'query'; description: string; destructive: boolean; approval: boolean }[] }

export function Roles() {
  const { can } = useSession();
  const roles = useQuery<Role[]>('view.roles', {});
  const catalog = useQuery<Group[]>('view.permission_catalog', {});
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ code: string; name: string; description: string; perms: Set<string>; isNew: boolean } | null>(null);
  const [search, setSearch] = useState('');
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const users = useQuery<{ username: string; display_name: string; mfa_enabled: boolean; frozen_at: string | null }[]>('view.role_users', { code: selected ?? '' }, !!selected);
  const canEdit = can('role.upsert');

  const role = roles.data?.find((r) => r.code === selected) ?? null;
  useEffect(() => {
    if (role) setDraft({ code: role.code, name: role.name, description: role.description ?? '', perms: new Set(role.permissions), isNew: false });
  }, [role]);

  const perms = draft ? [...draft.perms] : [];
  const covered = (p: string) => hasPermission(perms, p);
  const setPerms = (fn: (s: Set<string>) => void) => {
    if (!draft) return;
    const next = new Set(draft.perms);
    fn(next);
    setDraft({ ...draft, perms: next });
  };

  const groups = useMemo(() => {
    const q = search.toLowerCase();
    return (catalog.data ?? []).map((g) => ({
      ...g,
      permissions: q ? g.permissions.filter((p) => (p.permission + p.description).toLowerCase().includes(q)) : g.permissions,
    })).filter((g) => g.permissions.length);
  }, [catalog.data, search]);

  const save = async () => {
    if (!draft) return;
    try {
      const out = await command('role.upsert', { code: draft.code, name: draft.name, description: draft.description || undefined, permissions: [...draft.perms].sort() });
      setResult(out);
      await roles.reload();
      setSelected(draft.code);
    } catch (e) {
      setResult(e as Error);
    }
  };

  const copy = async () => {
    if (!role) return;
    const code = window.prompt(t('Código del rol nuevo (minúsculas, sin espacios)'), `${role.code}_copia`);
    if (!code) return;
    const name = window.prompt(t('Nombre del rol nuevo'), `${role.name} (copia)`);
    if (!name) return;
    try {
      setResult(await command('role.copy', { fromCode: role.code, code, name }));
      await roles.reload();
      setSelected(code);
    } catch (e) {
      setResult(e as Error);
    }
  };

  const archive = async () => {
    if (!role) return;
    const reason = window.prompt(t('¿Por qué se archiva el rol {name}?', { name: role.name }), t('Ya no se usa'));
    if (!reason) return;
    try {
      setResult(await command('role.archive', { code: role.code, reason }));
      await roles.reload();
      setSelected(null);
      setDraft(null);
    } catch (e) {
      setResult(e as Error);
    }
  };

  return (
    <div>
      <PageHead icon="lock" title={t('Roles y permisos')}>
        {t('Cada rol es una lista de lo que se puede hacer, agrupada por proceso. Marca un proceso completo o permiso por permiso. Nadie puede dar más de lo que tiene y siempre queda al menos un administrador.')}
      </PageHead>
      <ResultNotice result={result} />
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 280px' }}>
          {roles.data && (
            <DataTable rows={roles.data.map((r) => ({ ...r, estado: r.archived_at ? 'archivado' : 'activo' }))} name="roles" columns={['code', 'name', 'users', 'estado']}
              actions={(r) => <button className="secondary" onClick={() => (setSelected(String(r.code)), setResult(null))}>{t('Ver')}</button>} />
          )}
          {canEdit && (
            <button onClick={() => (setSelected(null), setDraft({ code: '', name: '', description: '', perms: new Set(['me.*']), isNew: true }), setResult(null))}>{t('Nuevo rol')}</button>
          )}
        </div>

        {draft && (
          <div className="card" style={{ flex: '2 1 480px' }}>
            <h2>{draft.isNew ? t('Rol nuevo') : draft.name}</h2>
            <div className="row">
              <div><label htmlFor="rc">{t('Código')}</label><input id="rc" value={draft.code} disabled={!draft.isNew} onChange={(e) => setDraft({ ...draft, code: e.target.value.toLowerCase() })} /></div>
              <div><label htmlFor="rn">{t('Nombre')}</label><input id="rn" value={draft.name} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
            </div>
            <label htmlFor="rd">{t('Para qué sirve')}</label>
            <input id="rd" value={draft.description} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder={t('Supervisión del turno de noche: surtido y tareas')} />
            {draft.perms.has('*') && <Notice kind="warn">{t('Este rol tiene todos los permisos (administración).')}</Notice>}
            {role?.archived_at && <Notice kind="warn">{t('Rol archivado: guárdalo para reactivarlo.')}</Notice>}

            {!draft.isNew && (
              <>
                <h3>{t('Usuarios con este rol ({n})', { n: users.data?.length ?? 0 })}</h3>
                <p className="muted">{users.data?.map((u) => `${u.display_name} (${u.username})${u.frozen_at ? ` · ${t('congelado')}` : ''}`).join(', ') || t('Nadie todavía.')}</p>
              </>
            )}

            <h3>{t('Permisos')}</h3>
            <input placeholder={t('Buscar permiso o proceso')} value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t('Buscar permiso')} />
            {groups.map((g) => {
              const all = g.wildcards.every((w) => draft.perms.has(w) || draft.perms.has('*'));
              const count = g.permissions.filter((p) => covered(p.permission)).length;
              return (
                <details key={g.key} className="card" style={{ padding: 10, marginTop: 8 }} open={!!search}>
                  <summary><strong>{g.label}</strong> <span className="muted small">{t('{count} de {n}', { count, n: g.permissions.length })}</span></summary>
                  <label style={{ fontWeight: 'normal' }}>
                    <input type="checkbox" style={{ width: 'auto', minHeight: 0 }} disabled={!canEdit || draft.perms.has('*')} checked={all}
                      onChange={() => setPerms((s) => g.wildcards.forEach((w) => (all ? s.delete(w) : s.add(w))))} />
                    {` ${t('Todo el proceso')}`} <span className="muted small">{t('({wildcards}; incluye lo que se agregue después)', { wildcards: g.wildcards.join(', ') })}</span>
                  </label>
                  {g.permissions.map((p) => {
                    const viaWildcard = covered(p.permission) && !draft.perms.has(p.permission);
                    return (
                      <label key={p.permission} style={{ fontWeight: 'normal', display: 'block', marginLeft: 18 }}>
                        <input type="checkbox" style={{ width: 'auto', minHeight: 0 }} disabled={!canEdit || viaWildcard} checked={covered(p.permission)}
                          onChange={() => setPerms((s) => (s.has(p.permission) ? s.delete(p.permission) : s.add(p.permission)))} />
                        {' '}<code>{p.permission}</code> {p.kind === 'query' && <span className="badge info">{t('consulta')}</span>}
                        {p.destructive && <span className="badge warn">{t('sensible')}</span>}
                        <div className="muted small" style={{ marginLeft: 22 }}>{p.description}</div>
                      </label>
                    );
                  })}
                </details>
              );
            })}

            {canEdit && (
              <div className="row" style={{ marginTop: 12 }}>
                <button disabled={!draft.code || !draft.name || !draft.perms.size} onClick={save}>{t('Guardar rol')}</button>
                {!draft.isNew && <button className="secondary" onClick={copy}>{t('Copiar como…')}</button>}
                {!draft.isNew && !role?.archived_at && <button className="danger" onClick={archive}>{t('Archivar')}</button>}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
