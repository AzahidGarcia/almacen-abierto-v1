# Modo terminal (apps/terminal)

Los mismos flujos RF de la pistola por SSH (o telnet, apagado por defecto) para pistolas viejas con emulador VT100/VT220, sin navegador; usa el mismo motor y los mismos comandos que la pistola web.

## Cómo correrlo

Necesita el servidor del WMS corriendo. Todo se configura con variables de entorno (lista completa en `src/config.ts`); no lleva secretos en el repositorio.

```bash
TERMINAL_API_URL=http://localhost:8080 pnpm --filter @almacen/terminal start   # SSH en el puerto 2222
ssh -p 2222 20x16@localhost    # el usuario SSH elige el perfil de pantalla; la persona entra con su usuario del WMS
```

Con Docker Compose: perfil `terminal` (`docker/terminal/Dockerfile`). Telnet solo con `TERMINAL_TELNET=true` y en red aislada: viaja sin cifrar.

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `src/cli.ts` | Arranca el servidor con la configuración del entorno |
| `src/servidor.ts` | Escucha SSH (`servidor-ssh.ts`) y, si se enciende, telnet (`servidor-telnet.ts`) |
| `src/sesion.ts` | Una persona en la pistola: entrar, elegir flujo, capturar cada paso y mandar el comando (motor `apps/server/src/modules/rf-engine.ts`) |
| `src/pantalla.ts` | Dibuja la pantalla en perfiles 20x16, 16x8, 40x8 y 80x24 |
| `src/textos.ts`, `src/idiomas/` | Idioma de cada pistola (F7) y sus catálogos; doble ancho de chino y japonés en `src/pantalla.ts` |
| `src/teclas.ts` | Mapa de teclas (F1 ayuda, F3 atrás…), cambiable con `TERMINAL_TECLAS` |
| `src/registro.ts` | Retoma la tarea en curso si la pistola pierde la señal |
| `src/api.ts` | Cliente del WMS con llave de idempotencia por comando |

## Pruebas

```bash
pnpm --filter @almacen/terminal test    # pantallas, teclas, flujos, retoma y telnet (vitest)
pnpm --filter @almacen/terminal bench   # cuánto agrega a cada pantalla frente a la pistola web
```

`test/flujos.test.ts` usa un Postgres local con los ayudantes del servidor (`TEST_DATABASE_NAME`); el bench usa `BENCH_DATABASE_NAME`.

## Leer más

- [Manual técnico 13.10 Modo terminal](../../docs/manuales/tecnico/estandar.md#1310-modo-terminal-pistolas-vt100vt220-sin-navegador): diseño, seguridad y medición.
- [Manual de administración 13.5](../../docs/manuales/administracion/estandar.md#135-modo-terminal-pistolas-con-emulador-vt100vt220-ssh-o-telnet): configurar las pistolas.
