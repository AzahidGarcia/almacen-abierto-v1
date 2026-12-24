// Estructura de la app: inicio de sesión, candados (contraseña temporal, MFA
// obligatorio) y navegación. El menú se arma con los permisos del usuario.
import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { auth } from './lib/api';
import { listQueue, onQueueChange, startAutoSync } from './lib/offline';
import { SessionProvider, useSession } from './lib/session';
import { t, useLang } from './lib/i18n';
import { Login } from './pages/Login';
import { ChangePassword, MfaSetup, Profile } from './pages/Profile';
import { Rf } from './pages/Rf';
import { Olas } from './pages/Olas';
import { Inventory, Orders, Pack, Tasks } from './pages/Operations';
import { Control } from './pages/Control';
import { Approvals, Audit, Commands, Pending, Security, Settings } from './pages/Admin';
import { Customize } from './pages/Customize';
import { Integrations, Migration } from './pages/Data';
import { Assistant, Billing, Docks, Reports } from './pages/Insights';
import { Ubicaciones } from './pages/Ubicaciones';
import { Reglas } from './pages/Reglas';
import { ReglasPropias } from './pages/ReglasPropias';
import { Recepcion } from './pages/Recepcion';
import { Cargas } from './pages/Cargas';
import { Patio } from './pages/Patio';
import { Labor } from './pages/Labor';
import { Returns } from './pages/Devoluciones';
import { VasWork } from './pages/TrabajoVas';
import { Contenedores } from './pages/Contenedores';
import { Reportes } from './pages/Reportes';
import { Roles } from './pages/Roles';
import { Campos } from './pages/Campos';
import { Disenador } from './pages/Disenador';
import { Notice } from './components/ui';
import { Brand, Icon } from './components/Icon';
import { SessionTimer } from './components/SessionTimer';
import { ensureLiveRegions } from './lib/announce';
import { restoreLocalDevices } from './lib/devices';
import { Equipos } from './pages/Equipos';
import { ConectarEquipo } from './pages/ConectarEquipo';
import { Ambientes } from './pages/Ambientes';
import { Errores } from './pages/Errores';
import { EnvBadge } from './components/EnvBadge';
import { ThemeTrialBanner } from './components/ThemeTrialBanner';
import { ChatPanelButton } from './pages/Chatbot';

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => (window.removeEventListener('online', on), window.removeEventListener('offline', off));
  }, []);
  return online;
}

function Shell() {
  const { me, warehouses, warehouse, setWarehouse, can, theme, reload } = useSession();
  useLang();
  const online = useOnline();
  const [queued, setQueued] = useState(0);
  useEffect(() => {
    const stop = startAutoSync();
    const count = () => void listQueue().then((q) => setQueued(q.length));
    count();
    const off = onQueueChange(count);
    return () => (stop(), off());
  }, []);
  // Reconecta sin preguntar el escáner o la báscula que ya se autorizaron en este navegador.
  useEffect(() => void restoreLocalDevices(), []);

  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]); // cierra el menú del celular al navegar

  // Accesibilidad: al cambiar de pantalla el foco va al título (h1), así el
  // lector de pantalla dice dónde estás y Tab sigue desde ahí (WCAG 2.4.3).
  const mainRef = useRef<HTMLElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const id = requestAnimationFrame(() => {
      // Con #seccion en la dirección (por ejemplo /perfil#accesibilidad) el foco va a esa sección.
      const target = (location.hash && document.getElementById(location.hash.slice(1))) || mainRef.current?.querySelector('h1');
      if (target) {
        target.setAttribute('tabindex', '-1');
        target.focus();
        target.scrollIntoView({ block: 'start' });
      } else mainRef.current?.focus();
    });
    return () => cancelAnimationFrame(id);
  }, [location.pathname, location.hash]);
  // Escape cierra el menú del celular y regresa el foco al botón que lo abrió.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        menuBtn.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Menú agrupado por tipo de trabajo. Cada entrada aparece solo si tu rol la puede usar.
  const groups: { title: string; links: { to: string; label: string; icon: string; ok: boolean; count?: number }[] }[] = [
    { title: 'Piso', links: [
      { to: '/rf', label: t('rf'), icon: 'scan', ok: true },
      { to: '/tareas', label: t('tasks'), icon: 'tasks', ok: can('view.tasks') },
      { to: '/empaque', label: t('pack'), icon: 'pack', ok: can('pack.open') },
    ] },
    { title: 'Operación', links: [
      { to: '/recepcion', label: 'Recepción', icon: 'receive', ok: can('view.receiving_board') },
      { to: '/inventario', label: t('inventory'), icon: 'boxes', ok: can('view.inventory') },
      { to: '/contenedores', label: 'Contenedores', icon: 'pack', ok: can('view.lpns') },
      { to: '/control', label: 'Conteos y control', icon: 'tasks', ok: can('view.count_plans') },
      { to: '/pedidos', label: t('orders'), icon: 'orders', ok: can('view.orders') },
      { to: '/olas', label: 'Olas', icon: 'pick', ok: can('view.waves') },
      { to: '/andenes', label: 'Andenes', icon: 'truck', ok: can('dock.schedule') },
      { to: '/cargas', label: 'Cargas', icon: 'truck', ok: can('view.loads') },
      { to: '/patio', label: 'Patio', icon: 'yard', ok: can('view.yard') },
      { to: '/devoluciones', label: 'Devoluciones', icon: 'undo', ok: can('view.rmas') },
      { to: '/trabajo-vas', label: 'Trabajo VAS', icon: 'gift', ok: can('view.vas_tasks') },
      { to: '/aprobaciones', label: t('approvals'), icon: 'approvals', ok: can('approval.decide') },
    ] },
    { title: 'Análisis', links: [
      { to: '/indicadores', label: 'Indicadores', icon: 'chart', ok: can('report.kpis') },
      { to: '/cobro', label: 'Cobro 3PL', icon: 'receipt', ok: can('billing.run') },
      { to: '/labor', label: 'Labor', icon: 'stopwatch', ok: can('report.labor') || can('labor.indirect_start') },
      { to: '/asistente', label: 'Asistente', icon: 'sparkles', ok: can('ai.ask') },
    ] },
    { title: 'Datos', links: [
      { to: '/migracion', label: 'Migración', icon: 'upload', ok: can('import.create') },
      { to: '/integraciones', label: 'Integraciones', icon: 'plug', ok: can('view.inbox') },
      { to: '/equipos', label: 'Equipos', icon: 'printer', ok: can('device.view') },
    ] },
    { title: 'Administración', links: [
      { to: '/ubicaciones', label: 'Ubicaciones', icon: 'warehouse', ok: can('view.locations') },
      { to: '/reglas', label: 'Reglas de almacenaje', icon: 'sliders', ok: can('view.storage_groups') },
      { to: '/reglas-propias', label: 'Reglas propias', icon: 'sliders', ok: can('view.rules') },
      { to: '/ajustes', label: t('settings'), icon: 'sliders', ok: can('setting.set') },
      { to: '/ambientes', label: 'Ambientes', icon: 'sliders', ok: can('environment.compare') || can('environment.export') },
      { to: '/personalizar', label: t('customize'), icon: 'palette', ok: can('setting.set') },
      { to: '/disenador', label: 'Diseñador de flujos', icon: 'sliders', ok: can('view.flows') },
      { to: '/auditoria', label: t('audit'), icon: 'fingerprint', ok: can('view.audit') },
      { to: '/reportes', label: 'Reportes armables', icon: 'chart', ok: can('report.run') },
      { to: '/roles', label: 'Roles y permisos', icon: 'user', ok: can('view.roles') },
      { to: '/campos', label: 'Campos personalizados', icon: 'sliders', ok: can('view.custom_fields') },
      { to: '/seguridad', label: t('security'), icon: 'lock', ok: can('view.security_alerts') },
      { to: '/errores', label: 'Errores', icon: 'alert', ok: can('support.view') },
      { to: '/comandos', label: t('commands'), icon: 'terminal', ok: true },
    ] },
    { title: 'Tú', links: [
      { to: '/pendientes', label: t('pending'), icon: 'cloud', ok: true, count: queued },
      { to: '/perfil', label: t('profile'), icon: 'user', ok: true },
    ] },
  ];
  const brand = theme.brandName ?? me?.organization.name ?? 'almacen-abierto';
  return (
    <div className={`shell${open ? ' open' : ''}`}>
      {/* Primer elemento con Tab: brinca el menú y va directo al contenido (WCAG 2.4.1). */}
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <nav className="nav" id="menu-principal" aria-label="Menú principal">
        <Brand name={brand} logo={theme.logo} />
        {groups.map((g) => {
          const visible = g.links.filter((l) => l.ok);
          if (!visible.length) return null;
          return (
            <div key={g.title}>
              <div className="group">{g.title}</div>
              {visible.map((l) => (
                <NavLink key={l.to} to={l.to}>
                  <Icon name={l.icon} size={18} /> {l.label}
                  {!!l.count && <span className="count">{l.count}</span>}
                </NavLink>
              ))}
            </div>
          );
        })}
        <div style={{ marginTop: 'auto', paddingTop: 14 }}>
          {/* Es una acción, no un enlace: botón para que el teclado y el lector lo traten como tal. */}
          <button type="button" className="nav-link" onClick={async () => { await auth.logout().catch(() => undefined); await reload(); }}>
            <Icon name="logout" size={18} /> {t('logout')}
          </button>
        </div>
      </nav>
      <div className="backdrop" aria-hidden onClick={() => setOpen(false)} />
      <div style={{ minWidth: 0 }}>
        <header className="topbar">
          <button ref={menuBtn} className="ghost menu-btn" aria-label="Abrir menú" aria-expanded={open} aria-controls="menu-principal" onClick={() => setOpen(!open)}><Icon name="menu" /></button>
          <Brand name={brand} logo={theme.logo} />
          <span className="spacer" />
          {/* Asistente (chatbot) en panel lateral: solo con permiso ai.ask. */}
          <ChatPanelButton />
          <EnvBadge />
          <span className="pill" title={online ? t('online') : t('offline')}>
            <span className={`dot ${online ? 'on' : 'off'}`} /> <span className="txt">{online ? t('online') : t('offline')}</span>
          </span>
          {queued > 0 && <NavLink to="/pendientes" className="pill" style={{ textDecoration: 'none' }} aria-label={`${queued} sin enviar`}><Icon name="cloud" size={14} /> {queued}</NavLink>}
          <label className="sr-only" htmlFor="wh">{t('warehouse')}</label>
          <select id="wh" value={warehouse ?? ''} onChange={(e) => setWarehouse(e.target.value)} aria-label={t('warehouse')}>
            {warehouses.map((w) => <option key={w.code} value={w.code}>{w.code} · {w.name}</option>)}
          </select>
        </header>
        {/* Paquete de tema en prueba solo en este dispositivo (Personalizar → Apariencia). */}
        <ThemeTrialBanner />
      <main className="main" id="contenido" ref={mainRef} tabIndex={-1}>
        {!warehouses.length && <Notice kind="warn">Aún no hay almacenes a tu alcance. Crea uno en Comandos → warehouse.create.</Notice>}
        <Routes>
          <Route path="/rf" element={<Rf />} />
          <Route path="/recepcion" element={<Recepcion />} />
          <Route path="/inventario" element={<Inventory />} />
          <Route path="/contenedores" element={<Contenedores />} />
          <Route path="/control" element={<Control />} />
          <Route path="/tareas" element={<Tasks />} />
          <Route path="/pedidos" element={<Orders />} />
          <Route path="/olas" element={<Olas />} />
          <Route path="/empaque" element={<Pack />} />
          <Route path="/aprobaciones" element={<Approvals />} />
          <Route path="/ubicaciones" element={<Ubicaciones />} />
          <Route path="/reglas" element={<Reglas />} />
          <Route path="/reglas-propias" element={<ReglasPropias />} />
          <Route path="/ajustes" element={<Settings />} />
          <Route path="/ambientes" element={<Ambientes />} />
          <Route path="/personalizar" element={<Customize />} />
          <Route path="/disenador" element={<Disenador />} />
          <Route path="/indicadores" element={<Reports />} />
          <Route path="/andenes" element={<Docks />} />
          <Route path="/cargas" element={<Cargas />} />
          <Route path="/patio" element={<Patio />} />
          <Route path="/labor" element={<Labor />} />
          <Route path="/devoluciones" element={<Returns />} />
          <Route path="/trabajo-vas" element={<VasWork />} />
          <Route path="/cobro" element={<Billing />} />
          <Route path="/asistente" element={<Assistant />} />
          <Route path="/migracion" element={<Migration />} />
          <Route path="/integraciones" element={<Integrations />} />
          <Route path="/equipos" element={<Equipos />} />
          <Route path="/equipos/conectar" element={<ConectarEquipo />} />
          <Route path="/comandos" element={<Commands />} />
          <Route path="/auditoria" element={<Audit />} />
          <Route path="/reportes" element={<Reportes />} />
          <Route path="/roles" element={<Roles />} />
          <Route path="/campos" element={<Campos />} />
          <Route path="/seguridad" element={<Security />} />
          <Route path="/errores" element={<Errores />} />
          <Route path="/pendientes" element={<Pending />} />
          <Route path="/perfil" element={<Profile />} />
          <Route path="*" element={<Navigate to="/rf" replace />} />
        </Routes>
      </main>
      </div>
      {/* Aviso antes de que expire la sesión, con opción de extenderla (WCAG 2.2.1). */}
      <SessionTimer />
    </div>
  );
}

function Gate() {
  const { me, loading, gate, reload } = useSession();
  if (loading && !me) return <main className="rf" style={{ padding: 24 }}><p className="muted">Cargando…</p></main>;
  if (!me) return <Login />;
  if (gate === 'change_password') {
    return <main className="rf" style={{ padding: 24 }}><Notice kind="warn">Tu contraseña es temporal: cámbiala para continuar.</Notice><ChangePassword onDone={reload} /></main>;
  }
  if (gate === 'mfa_setup') {
    return <main className="rf" style={{ padding: 24 }}><Notice kind="warn">Tu rol requiere segundo factor. Actívalo para continuar.</Notice><MfaSetup onDone={reload} /></main>;
  }
  return <Shell />;
}

export function App() {
  // Regiones para anuncios del lector de pantalla: deben existir antes del primer mensaje.
  useEffect(() => ensureLiveRegions(), []);
  return (
    <BrowserRouter>
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </BrowserRouter>
  );
}
