import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { existsSync, readFileSync } from 'node:fs';
import { CADENA, IDIOMA_BASE, crearTraductor, idiomaValido, m, type Catalogo } from './src/lib/i18n-nucleo';

// Idioma por defecto de esta instalación (opcional): VITE_IDIOMA=en pnpm build.
// Es el que ve quien todavía no elige uno, y el nombre de la app al instalarla.
const idioma = idiomaValido(process.env.VITE_IDIOMA) ?? IDIOMA_BASE;
const catalogos = CADENA[idioma].map((c) => new URL(`./src/idiomas/${c}.json`, import.meta.url)).filter((u) => existsSync(u))
  .map((u) => JSON.parse(readFileSync(u, 'utf8')) as Catalogo);
const { t } = crearTraductor(idioma, catalogos);
const NOMBRE_CORTO = m('Almacén');
const DESCRIPCION = m('WMS libre: recibe, guarda, surte y embarca desde cualquier dispositivo.');

// La app web es una PWA: se instala en Windows, macOS, Ubuntu, Android e iOS
// desde el navegador, sin tiendas de apps.
export default defineConfig({
  plugins: [
    react(),
    // La app toma de <html lang> el idioma por defecto (lib/i18n.ts, prepararIdioma).
    { name: 'idioma-por-defecto', transformIndexHtml: (html: string) => html.replace(/<html lang="[^"]*"/, `<html lang="${idioma}"`) },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'almacen-abierto',
        short_name: t(NOMBRE_CORTO),
        description: t(DESCRIPCION),
        lang: idioma,
        theme_color: '#1f4e5f',
        background_color: '#f6f7f4',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // La API nunca se guarda en caché: siempre datos frescos o cola offline.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8080' },
  },
  build: { outDir: 'dist', sourcemap: false },
});
