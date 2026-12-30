<!-- fuente: apps/web/README.md 75e0a0179049 -->
# App web (apps/web)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

PWA em React 19 + Vite: as telas de desktop, o coletor RF no navegador do celular, a fila sem rede e o leitor (coletor ou câmera).

## Como rodar

```bash
pnpm --filter @almacen/server dev   # a API em :8080
pnpm --filter @almacen/web dev      # a web em :5173 (encaminha /api para :8080)
pnpm --filter @almacen/web build    # compila em dist/, que o servidor serve
```

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `src/main.tsx` | Inicialização do React e do service worker |
| `src/App.tsx` | Menu e rotas: cada tela é uma rota (`/rf`, `/inventario`, `/disenador`…) |
| `src/pages/` | Uma tela por arquivo (`Disenador.tsx`, `Chatbot.tsx`, `ConectarEquipo.tsx`…) |
| `src/rf/RfRunner.tsx` | O coletor RF: roda os fluxos fornecidos por `view.rf_flows` |
| `src/rf/engine.ts` | Motor de passos RF. **Cópia exata** de `apps/server/src/modules/rf-engine.ts`: se mudar um, copie o outro |
| `src/lib/api.ts` | Chamadas a comandos e consultas do servidor |
| `src/lib/offline.ts` | Fila sem rede com chave de idempotência |
| `src/lib/themes.ts` | Temas e cores |

## Testes

```bash
pnpm --filter @almacen/web test        # utilitários em src/lib/*.test.ts (vitest)
pnpm --filter @almacen/web typecheck
```

As telas completas são testadas em navegadores reais em [apps/e2e](../e2e/README.pt-BR.md). Ao adicionar uma rota, inclua-a em `RUTAS` no `apps/e2e/tests/pantallas.spec.ts`.

## Leia mais

- [Manual técnico 13. App web](../../docs/pt-BR/manuales/tecnico/estandar.md#13-app-web-pwa) e [17.6 Uma tela](../../docs/pt-BR/manuales/tecnico/estandar.md#176-uma-tela).
- [Temas](../../docs/pt-BR/manuales/temas.md) e [acessibilidade](../../docs/pt-BR/manuales/accesibilidad.md).
