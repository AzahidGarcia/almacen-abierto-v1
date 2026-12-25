import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import { prepararIdioma } from './lib/i18n';
import { installErrorReporting } from './lib/errores';

// Errores no atrapados de la web y la pistola van a la pantalla Errores (lib/errores.ts).
installErrorReporting();

// Primero se carga el catálogo del idioma: así la app no parpadea en español.
void prepararIdioma().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
