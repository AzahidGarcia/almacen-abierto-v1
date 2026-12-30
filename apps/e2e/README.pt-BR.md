<!-- fuente: apps/e2e/README.md 2734e1c791e9 -->
# Testes de telas (apps/e2e)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

O Playwright usa o almacen-abierto em navegadores reais como uma pessoa faria (coletor RF, leitor, sem rede, acessibilidade, cada tela) e tira as capturas de tela dos manuais.

## Como rodar

Precisa de Node 22, pnpm 10 e um Postgres 16 em que o usuário de `TEST_ADMIN_DATABASE_URL` possa criar bancos. O servidor de testes é iniciado por `scripts/start-server.mjs` sobre o banco `almacen_e2e`, que ele **apaga e recria** a cada execução: nunca o aponte para um banco com dados reais.

```bash
pnpm build                                                    # os testes usam os dist/ do servidor e da web
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e                                # as cinco combinações
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # só celular Android
```

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `playwright.config.ts` | Cinco combinações: desktop Chromium e Firefox, iPad WebKit, Pixel 7 Chromium, iPhone 14 WebKit |
| `tests/seed.setup.ts` | Instala do zero: organização `E2E`, administrador com segundo fator, operador e estoque |
| `tests/pantallas.spec.ts` | Cada rota de `RUTAS` abre sem erros; **adicione ali cada tela nova** |
| `tests/*.spec.ts` | Coletor, leitor, sem rede, acessibilidade, chatbot, editor de fluxos e equipamentos |
| `scripts/start-server.mjs` | Servidor de testes na porta 8091 com IA simulada |
| `playwright.capturas.config.ts` | Não testa: tira as capturas de tela dos manuais (`capturas/`) |

## Testes

No CI eles rodam no job `e2e` de `.github/workflows/ci.yml`; se algo falha, o relatório HTML fica como artefato por 7 dias. Localmente: `pnpm --filter @almacen/e2e exec playwright show-report`. As capturas são publicadas por `.github/workflows/capturas.yml` no branch `capturas`.

## Leia mais

- [Detalhes: leitor simulado, câmera falsa, sem rede, adicionar uma tela e capturas à mão](../../docs/pt-BR/manuales/tecnico/pruebas-de-pantallas.md).
- [Capturas do assistente e do editor de fluxos](capturas/README.pt-BR.md).
- [Manual técnico 14. Testes](../../docs/pt-BR/manuales/tecnico/estandar.md#14-testes) e [18. Capturas](../../docs/pt-BR/manuales/tecnico/estandar.md#18-capturas-para-os-manuais).
