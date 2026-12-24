// Íconos propios en SVG (trazo de 1.8 px, 24×24). Sin dependencias ni fuentes
// externas: funcionan sin conexión y toman el color del texto (currentColor).
// Para agregar uno: escribe sus trazos en PATHS con un nombre nuevo.
const PATHS: Record<string, string> = {
  scan: 'M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M7 8v8M10 8v8M13 8v8M16 8v8',
  boxes: 'M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8zM6 13v3M18 13v3M12 3v3',
  tasks: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  orders: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 11h8M8 15h5',
  pack: 'M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10M7.5 5l9 4',
  approvals: 'M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6l8-3zM8.5 12l2.5 2.5 4.5-5',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  palette: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5c0-4-4-7.4-9-7.4zM7.5 11.5h0M10 7.5h0M14.5 7.5h0M17 11h0',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  truck: 'M2 6h12v10H2zM14 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  sparkles: 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3',
  printer: 'M6 9V3h12v6M6 18H4v-8h16v8h-2M7 14h10v7H7z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  terminal: 'M3 5h18v14H3zM7 9l3 3-3 3M12 15h5',
  fingerprint: 'M12 11v3a8 8 0 0 0 1.5 4.6M8 13a4 4 0 0 1 8 0v1M5 12a7 7 0 0 1 14 0v2M9 17.5c.6 1.3 1.4 2.4 2.5 3.5M16 17c-.2 1.3-.6 2.6-1.2 3.7',
  lock: 'M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v2',
  cloud: 'M7 18a4 4 0 0 1-.6-7.9A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9zM3 3l18 18',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  receive: 'M12 3v10M8 9l4 4 4-4M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5M4 14h4l1 2h6l1-2h4',
  putaway: 'M4 21V3M20 21V3M4 9h16M4 15h16M9 12h4M11 10l2 2-2 2',
  pick: 'M8 11V5a1.5 1.5 0 0 1 3 0v5M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5A5.5 5.5 0 0 1 5 17.5L3.5 13a1.5 1.5 0 0 1 2.6-1.4L8 14',
  replenish: 'M20 7A8.5 8.5 0 0 0 5 6M4 3v4h4M4 17a8.5 8.5 0 0 0 15 1M20 21v-4h-4',
  count: 'M5 9h14M5 15h14M10 4L8 20M16 4l-2 16',
  move: 'M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  close: 'M6 6l12 12M18 6L6 18',
  logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 8l-4 4 4 4M6 12h10',
  warehouse: 'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10',
  check: 'M5 12l5 5 9-10',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  alert: 'M12 4l9 16H3zM12 10v4M12 17h0',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h0',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7',
  gate: 'M3 21V5h3v16M6 8h15M6 12h15M9 8l4 4M14 8l4 4M3 21h18',
  yard: 'M3 4h18v16H3zM3 10h18M9 4v16M15 4v16',
  stopwatch: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2.5M10 2h4M19 6l1.5-1.5',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-4',
  gift: 'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9c-1.5-3-5-4-5-1.5S10 9 12 9zM12 9c1.5-3 5-4 5-1.5S14 9 12 9z',
};

/** Ícono de cada flujo de piso (los flujos nuevos usan el de escáner). */
export const FLOW_ICON: Record<string, string> = {
  receive: 'receive', putaway: 'putaway', pick: 'pick', replenish: 'replenish', count: 'count', move: 'move',
  // Surtido a carrito y excepciones de surtido.
  pick_cluster: 'pick', pick_over: 'pick', pick_empty: 'pick', pick_damaged: 'pick', pick_alternate: 'move', pick_substitute: 'replenish', pick_undo: 'move',
  receive_pallet: 'receive', refuse: 'alert', receive_unknown: 'info', putaway_pallet: 'putaway', inspect: 'check', transfer_receive: 'truck', load: 'truck', yard_check_in: 'gate', yard_move: 'truck',
  return_receive: 'undo', return_inspect: 'approvals', kit_stage: 'move', kit_build: 'gift',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20, label }: { name: string; size?: number; label?: string }) {
  const d = PATHS[name] ?? PATHS.info!;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={d} />
    </svg>
  );
}

/** Logo: la imagen subida en Apariencia o, si no hay, las iniciales del nombre. */
export function Brand({ name, logo }: { name: string; logo?: string }) {
  const initials = name.split(/[\s-_]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'AA';
  return (
    <span className="brand">
      {logo ? <img src={logo} alt="" className="brand-mark" /> : <span className="brand-mark" aria-hidden>{initials}</span>}
      <span className="brand-name">{name}</span>
    </span>
  );
}
