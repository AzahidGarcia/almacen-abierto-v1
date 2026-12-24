import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { installErrorReporting } from './lib/errores';

// Errores no atrapados de la web y la pistola van a la pantalla Errores (lib/errores.ts).
installErrorReporting();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
