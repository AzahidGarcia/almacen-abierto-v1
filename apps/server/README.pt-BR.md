<!-- fuente: apps/server/README.md 72b9fe4fe00a -->
# Servidor (apps/server)

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **Português** · [Deutsch](README.de.md)

API, barramento de comandos, worker e scripts do WMS: tudo o que grava no banco passa por aqui como um comando registrado que roda em uma única transação.

## Como rodar

Precisa de Postgres 16 e das variáveis de `.env.example` (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `PORT`).

```bash
pnpm db:migrate                      # aplica as migrações
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm --filter @almacen/server dev    # API em :8080 (recarrega sozinha)
pnpm db:seed                         # demo com cinco armazéns (opcional)
```

## Arquivos de entrada

| Arquivo | O que faz |
|---|---|
| `src/index.ts` | Inicialização: migra, sobe a API, serve a web compilada e inicia o worker |
| `src/core/bus.ts` | A única porta para gravar: valida, verifica permissões, transação, idempotência, aprovações e auditoria |
| `src/core/registry.ts` | Registro de comandos e consultas, com as camadas `core`, `plugin` e `local` |
| `src/modules/index.ts` | Monta o registro com todos os módulos (`src/modules/*.ts`, um por área) |
| `src/core/inventory.ts` | `applyMovement()`: a única forma de mudar o estoque |
| `src/core/location-rules.ts` | O que pode entrar ou sair de um endereço (chamadas por `applyMovement`) |
| `src/http/app.ts` | Rotas HTTP: `POST /api/commands/:nombre` e `POST /api/queries/:nombre` |
| `src/local/index.ts` | Personalizações de quem instala, sem mexer no núcleo |
| `src/db/migrations/` | SQL numerado; um arquivo publicado nunca é editado |

O que fica em cada pasta: [MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md#dentro-de-appsserversrc). Lista dos comandos: [docs/MAPA.md](../../docs/MAPA.md).

## Testes

Contra um Postgres real (cria e migra um banco próprio). Use seu próprio nome de banco se várias cópias rodarem ao mesmo tempo.

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run                  # todos (em série)
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run test/core.test.ts # um
```

`TEST_ADMIN_DATABASE_URL` (por padrão `postgres://postgres:postgres@localhost:5432/postgres`) precisa poder criar bancos. Auxiliares em `test/helpers.ts`: `createTestEnv`, `run`, `query`, `basicWarehouse`, `makeUser`. Cada comando novo leva seu teste, e um teste negativo de permissões se for sensível.

Scripts de documentação e medição: `pnpm docs:generate`, `pnpm docs:check`, `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm docs:lectura`, `pnpm docs:costo`, `pnpm bench`.

## Leia mais

- [Manual técnico](../../docs/pt-BR/manuales/tecnico/estandar.md): arquitetura, barramento, dados, receitas para adicionar coisas.
- [AGENTS.md](../../AGENTS.md): regras que não se quebram e qual arquivo abrir conforme a mudança.
- [Referência gerada](../../docs/referencia/README.md): comandos, configurações, permissões, eventos e tabelas.
