// Textos de la interfaz en español e inglés. Para agregar un idioma, copia el
// bloque "es" con otra clave y traduce. Lo que falte cae al español.
import { useSyncExternalStore } from 'react';

const es = {
  appName: 'almacen-abierto',
  login: 'Entrar', logout: 'Salir', username: 'Usuario', password: 'Contraseña', totp: 'Código de 6 dígitos',
  home: 'Inicio', rf: 'Piso (RF)', inventory: 'Inventario', tasks: 'Tareas', orders: 'Pedidos', receipts: 'Recibos',
  pack: 'Empaque', approvals: 'Aprobaciones', settings: 'Ajustes', audit: 'Auditoría', customize: 'Personalizar',
  commands: 'Comandos', profile: 'Mi perfil', pending: 'Sin enviar', security: 'Seguridad', setup: 'Configuración',
  warehouse: 'Almacén', search: 'Buscar', save: 'Guardar', cancel: 'Cancelar', next: 'Siguiente', back: 'Atrás',
  skip: 'Saltar', confirm: 'Confirmar', run: 'Ejecutar', preview: 'Ensayar (no guarda)', done: 'Listo',
  offlineSaved: 'Sin señal: quedó guardado y se enviará solo al volver la red.',
  pendingApproval: 'Quedó pendiente de aprobación por otra persona.',
  noTasks: 'No hay tareas pendientes.', takeTask: 'Tomar', camera: 'Cámara', exportCsv: 'Exportar CSV',
  highContrast: 'Alto contraste', language: 'Idioma', online: 'En línea', offline: 'Sin conexión',
};
type Dict = typeof es;
const en: Partial<Dict> = {
  login: 'Sign in', logout: 'Sign out', username: 'Username', password: 'Password', totp: '6-digit code',
  home: 'Home', rf: 'Floor (RF)', inventory: 'Inventory', tasks: 'Tasks', orders: 'Orders', receipts: 'Receipts',
  pack: 'Packing', approvals: 'Approvals', settings: 'Settings', audit: 'Audit', customize: 'Customize',
  commands: 'Commands', profile: 'My profile', pending: 'Not sent', security: 'Security', setup: 'Setup',
  warehouse: 'Warehouse', search: 'Search', save: 'Save', cancel: 'Cancel', next: 'Next', back: 'Back',
  skip: 'Skip', confirm: 'Confirm', run: 'Run', preview: 'Dry run (no save)', done: 'Done',
  offlineSaved: 'No signal: saved and will be sent automatically when back online.',
  pendingApproval: 'Waiting for approval by another person.',
  noTasks: 'No pending tasks.', takeTask: 'Take', camera: 'Camera', exportCsv: 'Export CSV',
  highContrast: 'High contrast', language: 'Language', online: 'Online', offline: 'Offline',
};
const dicts: Record<string, Partial<Dict>> = { es, en };

let lang = localStorage.getItem('lang') ?? (navigator.language.startsWith('en') ? 'en' : 'es');
// El idioma de la página también se le dice al lector de pantalla y a la voz (WCAG 3.1.1).
document.documentElement.lang = lang;
const subs = new Set<() => void>();
export function setLang(l: string) {
  lang = l;
  localStorage.setItem('lang', l);
  document.documentElement.lang = l;
  subs.forEach((s) => s());
}
export function t(key: keyof Dict): string {
  return dicts[lang]?.[key] ?? es[key];
}
/** Hook para que los componentes se redibujen al cambiar de idioma. */
export function useLang() {
  return useSyncExternalStore((cb) => {
    subs.add(cb);
    return () => {
      subs.delete(cb);
    };
  }, () => lang);
}
