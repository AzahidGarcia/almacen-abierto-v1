# ADR 0005: Hono en el servidor y React con Vite como PWA en el cliente

Fecha: 2026-12-19 · Estado: aceptada

## Contexto
El sistema lo usan en piso con pistolas Android, celulares baratos y tabletas,
con Wi-Fi que se corta entre racks metálicos y en cámaras de refrigeración, y
en escritorio para supervisión. Lo instalan PyMEs en su propio servidor, a veces
en un mini PC. Las pantallas casi siempre llaman un comando y muestran su
resultado; la lógica vive en el servidor.

Opciones consideradas:
- Framework de servidor con páginas generadas en el servidor (Next.js, Remix).
- Aplicación nativa por plataforma (Android, iOS, Windows).
- API pequeña + aplicación web instalable (PWA) que funciona sin red.

## Decisión
- **Servidor: Hono** sobre `@hono/node-server`. Es pequeño, sin dependencias
  pesadas, con middleware simple para cabeceras de seguridad, límites y
  sesión. La API es genérica (`/api/commands/:nombre`, `/api/queries/:nombre`)
  porque los comandos se describen solos; no hacen falta cientos de rutas.
- **Validación: zod 4**, que da el esquema, los mensajes en español y el JSON
  Schema con el que se generan formularios, OpenAPI, plantillas de migración y
  el catálogo de la IA.
- **Cliente: React 19 + Vite 6 + vite-plugin-pwa**, servido por el mismo
  proceso. Se instala como app en Android, iOS, Windows, macOS y Linux sin
  tiendas, se actualiza sola y guarda una cola de comandos en IndexedDB.
- **Pantallas RF como datos** (`BASE_FLOWS`), pintadas por un solo motor
  (`RfRunner`), para que una empresa cree variantes sin programar.

## Consecuencias
- Un solo despliegue y un solo lenguaje (TypeScript) de punta a punta.
- La PWA funciona en cualquier navegador moderno, incluidas las pistolas Zebra
  y Honeywell con Android (la pistola escribe como teclado).
- No hay render en servidor: la primera carga depende de JavaScript. Es
  aceptable para una herramienta de trabajo con sesión; no es un sitio público.
- Sin acceso a hardware que el navegador no expone (impresión directa por USB,
  lectores Bluetooth en modo no teclado). Las impresoras se usan por red
  (ZPL al puerto 9100) y los lectores en modo teclado.
