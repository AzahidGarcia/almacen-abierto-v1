# Pruebas de pantallas (apps/e2e)

Playwright usa almacen-abierto en navegadores reales como lo haría una persona (pistola RF, escáner, sin red, accesibilidad, cada pantalla) y toma las capturas de los manuales.

## Cómo correrlo

Necesita Node 22, pnpm 10 y un Postgres 16 donde el usuario de `TEST_ADMIN_DATABASE_URL` pueda crear bases. El servidor de pruebas lo arranca `scripts/start-server.mjs` sobre la base `almacen_e2e`, que **borra y crea** en cada corrida: nunca lo apuntes a una base con datos reales.

```bash
pnpm build                                                    # las pruebas usan los dist/ del servidor y la web
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e                                # las cinco combinaciones
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # solo celular Android
```

## Archivos de entrada

| Archivo | Qué hace |
|---|---|
| `playwright.config.ts` | Cinco combinaciones: escritorio Chromium y Firefox, iPad WebKit, Pixel 7 Chromium, iPhone 14 WebKit |
| `tests/seed.setup.ts` | Instala desde cero: organización `E2E`, administrador con segundo factor, operador e inventario |
| `tests/pantallas.spec.ts` | Cada ruta de `RUTAS` abre sin errores; **agrega ahí cada pantalla nueva** |
| `tests/*.spec.ts` | Pistola, escáner, sin red, accesibilidad, chatbot, diseñador y equipos |
| `scripts/start-server.mjs` | Servidor de pruebas en el puerto 8091 con IA simulada |
| `playwright.capturas.config.ts` | No prueba: toma las capturas de los manuales (`capturas/`) |

## Pruebas

En el CI corren en el trabajo `e2e` de `.github/workflows/ci.yml`; si algo falla, el reporte HTML queda como artefacto 7 días. Localmente: `pnpm --filter @almacen/e2e exec playwright show-report`. Las capturas las publica `.github/workflows/capturas.yml` en la rama `capturas`.

## Leer más

- [Detalle: escáner simulado, cámara falsa, sin red, agregar una pantalla y capturas a mano](../../docs/manuales/tecnico/pruebas-de-pantallas.md).
- [Capturas del asistente y del diseñador](capturas/README.md).
- [Manual técnico 14. Pruebas](../../docs/manuales/tecnico/estandar.md#14-pruebas) y [18. Capturas](../../docs/manuales/tecnico/estandar.md#18-capturas-para-los-manuales).
