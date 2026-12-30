<!-- fuente: docs/manuales/tecnico/estandar.md b8394679bb68 -->
# Manual técnico · almacen-abierto (padrão)

[Español](../../../manuales/tecnico/estandar.md) · [English](../../../en/manuales/tecnico/estandar.md) · [简体中文](../../../zh-CN/manuales/tecnico/estandar.md) · [日本語](../../../ja/manuales/tecnico/estandar.md) · **Português** · [Deutsch](../../../de/manuales/tecnico/estandar.md)

> As capturas deste manual mostram o app em espanhol. Se alguma frase soar estranha, abra uma issue com a correção.

## Em uma tela

- **O que é:** como o almacen-abierto é montado por dentro e como adicionar coisas sem quebrá-lo: barramento de comandos, transações, auditoria, dados, configuração multinível, regras, integrações, app web, testes, CI e receitas.
- **Em duas linhas:** toda escrita é um comando registrado que `apps/server/src/core/bus.ts` executa em uma transação (permissões, idempotência, aprovações, auditoria encadeada, outbox); o estoque só muda com `applyMovement()` e nada é apagado.
- **Para programar com pressa:** [AGENTS.md](../../../../AGENTS.md) (regras e qual arquivo abrir) e o README de cada pacote; aqui está o porquê e o detalhe. Use a rota rápida abaixo.

Para quem instala, mantém ou adapta o almacen-abierto. Explica como ele é
montado por dentro, por quê, e como adicionar coisas sem quebrar o que já
funciona. Tudo o que é citado aqui existe no código deste repositório; se
algo mudar, vale o arquivo citado.

Este é o manual padrão. Há três manuais técnicos de nicho que mostram
como o código e a configuração se adaptam a um armazém concreto:
[farmácia](farmacia.md), [cadeia fria](frio.md) e [moda e e-commerce](moda.md).
Os manuais do usuário e de administração estão em
[docs/manuales/usuario](../usuario/estandar.md) e [docs/manuales/administracion](../administracion/estandar.md);
o índice completo da documentação está em [docs/README.md](../../../README.md).

## Rota rápida: por onde começo?

| Quero… | Leia |
|---|---|
| Entender o sistema em dez minutos | [1. Arquitetura](#1-arquitetura-em-uma-página) e [3. Barramento de comandos](#3-o-barramento-de-comandos) |
| Instalar e operar em produção | [README, instalar](../../../../README.pt-BR.md#instalar-sem-programar-docker-compose) e [OPERACION.md](../../../OPERACION.md) |
| Adicionar um comando, uma tela ou uma regra | [17. Receitas](#17-receitas-como-adicionar-coisas) |
| Adicionar um fluxo RF de fábrica | [17.2 Um fluxo RF](#172-um-fluxo-rf) (`BASE_FLOWS` em `apps/server/src/modules/ui.ts`) |
| Rodar os testes | [14. Testes](#14-testes) e [apps/server/README.md](../../../../apps/server/README.md#pruebas) |
| Entender o modo terminal (coletores VT100/VT220 por SSH) | [13.10 Modo terminal](#1310-modo-terminal-coletores-vt100vt220-sem-navegador) e [apps/terminal](../../../../apps/terminal/README.md) |
| Ajustar uma regra sem programar | [7. Configuração multinível](#7-configuração-multinível) e [8. Regras próprias](#8-motor-de-regras-próprias) |
| Saber como se evita que algo pesado ou alto fique em cima (normas de segurança por endereço) | [6.5 Normas de segurança por endereço](#65-normas-de-segurança-por-endereço) |
| Mudar fluxos do coletor ou encadear comandos pela tela | [13.8 Editor de fluxos](#138-editor-de-fluxos-formato-validação-e-versões) |
| Conectar um ERP ou um parceiro EDI | [11. Integrações](#11-integrações) e [docs/integraciones.md](../../../integraciones.md) |
| Conectar leitores, impressoras, balanças, RFID, sorters, voz, luzes ou robôs | [11.1 Equipamentos externos](#111-equipamentos-externos-leitores-impressoras-balanças-rfid-esteiras-voz-luzes-e-robôs) |
| Conectar impressoras, leitores, balanças, RFID ou MQTT (gateway e SDK) | [Manual de equipamentos](../../../manuales/equipos/README.md) |
| Ver o que falhou, seguir um código de rastreamento, logs e métricas | [16.2 Observabilidade](#162-observabilidade) |
| Saber por que algo foi feito assim | [docs/DECISIONES.md](../../../DECISIONES.md) e [docs/adr](../../../adr/) |
| Pedir mudanças a uma IA | [19. Adaptar com IA](#19-adaptar-com-a-ajuda-de-uma-ia) e [AGENTS.md](../../../../AGENTS.md) |

---

## 1. Arquitetura em uma página

O almacen-abierto é um **monólito modular** em TypeScript (Node 22) sobre
**Postgres 16**. Um único processo serve a API, o app web e o trabalho em
segundo plano. O Postgres é a única peça de infraestrutura obrigatória: guarda
os dados, a fila de trabalhos e os eventos a publicar (outbox). A decisão
e suas consequências estão no [ADR 0001](../../../adr/0001-monolito-modular-postgres.md).

```mermaid
flowchart LR
  subgraph Clientes
    RF[Coletor RF ou celular<br/>PWA com fila sem rede]
    WEB[Desktop e tablet<br/>PWA]
    ERP[ERP, loja virtual,<br/>parceiro EDI]
    IA[Assistente de IA<br/>opcional]
  end
  subgraph Servidor["Processo Node 22 (apps/server)"]
    HTTP[API Hono<br/>/api/commands, /api/queries]
    BUS[Barramento de comandos<br/>core/bus.ts]
    REG[Registro<br/>core/registry.ts<br/>camadas core, plugin, local]
    INV[applyMovement<br/>core/inventory.ts]
    REGLAS[Regras próprias<br/>core/custom-rules.ts]
    W[Worker<br/>worker.ts]
  end
  subgraph PG["Postgres 16 (esquema wms)"]
    T[(Tabelas com RLS<br/>sem DELETE)]
    MOV[(inventory_movement<br/>imutável)]
    AUD[(audit_log<br/>selada em cadeia)]
    OB[(outbox_event)]
    JOB[(job)]
  end
  RF --> HTTP
  WEB --> HTTP
  ERP -->|caixa de entrada com envelope e assinatura| HTTP
  IA -->|propõe, não escreve| HTTP
  HTTP --> BUS --> REG --> INV
  REG --> REGLAS
  INV --> MOV
  BUS --> T
  BUS --> AUD
  BUS --> OB
  W --> OB
  W --> JOB
  W -->|webhooks assinados, EDI 945/856/944/846| ERP
  W -->|sela| AUD
```

As ideias que sustentam todo o resto:

1. **Toda escrita é um comando** com nome (`inventory.move`,
   `receipt.receive_line`), registrado em um único lugar e chamado por esse
   nome a partir da tela, da API, da migração, das integrações e da IA.
2. **Um comando é uma transação.** A mudança, suas movimentações de
   estoque, sua auditoria e seus eventos ficam juntos ou não fica nada.
3. **O estoque é um livro-razão.** O saldo nunca é editado: muda com
   movimentações imutáveis. Uma correção é outra movimentação ligada à original.
4. **Nada é apagado.** O papel do app no banco não tem `DELETE` nem `TRUNCATE` e cada
   tabela tem gatilhos que os rejeitam. Arquiva-se ou estorna-se.
5. **O que uma empresa quer ajustar é uma configuração**, não um valor fixo: é
   configurado do nível mais geral (organização) ao mais específico (item
   naquele armazém).
6. **Personalizar não quebra fluxos.** As camadas `plugin` e `local` adicionam
   validações ou substituem handlers, mas não podem desligar permissões, alcance,
   aprovação, idempotência, auditoria nem as regras do banco.

## 2. O monorepo

pnpm 10 com três pacotes e documentação:

```
almacen-abierto/
├─ apps/server/                 API, bus, worker y CLI (Hono + postgres.js + zod 4)
│  ├─ src/core/                 bus, registro, permisos, configuración, inventario, auditoría, reglas
│  │   ├─ bus.ts                la única puerta para escribir
│  │   ├─ registry.ts           comandos, consultas y capas
│  │   ├─ inventory.ts          applyMovement: movimiento inmutable + saldo
│  │   ├─ location-rules.ts     reglas físicas de ubicación (temperatura, peligrosos, capacidad…)
│  │   ├─ putaway.ts            sugeridor de acomodo (+ putaway-rules.ts)
│  │   ├─ config.ts             configuración multinivel
│  │   ├─ custom-rules*.ts      motor de reglas propias, su lenguaje y plantillas
│  │   ├─ custom-fields.ts      campos personalizados por entidad
│  │   ├─ lpn.ts, pallet.ts     LPN anidados, SSCC, armado de tarimas
│  │   ├─ owner-scope.ts        alcance por dueño (3PL, plaza comercial)
│  │   └─ audit.ts              sellado y verificación de la cadena
│  ├─ src/modules/              un archivo por proceso: inbound, outbound, counts, loads, yard…
│  ├─ src/local/                personalizaciones de quien instala (capa local)
│  ├─ src/integrations/         mapeo declarativo, EDI X12, XLSX
│  ├─ src/labels/               ZPL, Code 128/GS1-128, simulador de impresora
│  ├─ src/db/migrations/        SQL en orden; nunca se edita una publicada
│  ├─ src/demo/                 demo de 5 almacenes, simulador, nichos y escalas
│  ├─ src/cli/                  create-org, check, bench, seed:*, docs
│  └─ test/                     vitest contra Postgres real
├─ apps/web/                    PWA (React 19 + Vite 6 + vite-plugin-pwa)
│  ├─ src/pages/                una página por pantalla
│  ├─ src/rf/                   motor de pantallas RF (RfRunner, ScanField)
│  ├─ src/lib/                  api, cola sin red, escáner, temas, i18n
│  └─ src/components/ui.tsx     PageHead, DataTable, Notice, Kpi…
├─ apps/e2e/                    Playwright: 5 combinaciones de navegador y pantalla + capturas
├─ apps/gateway/                gateway de equipos (adaptadores, cola en disco, --check, simuladores); ver docs/manuales/equipos
├─ apps/device-sdk/             SDK para conectar un equipo propio y servidor falso de pruebas (/testing)
├─ apps/terminal/               modo terminal: los flujos RF por SSH (telnet opcional) para pistolas VT100/VT220 (13.10)
├─ apps/desktop/                app de escritorio opcional (Tauri 2) que envuelve la PWA; no es paquete de pnpm
├─ native/                      prototipo medido de "mover" en Rust y en una función SQL (no lo usa el servidor)
├─ docker/, Dockerfile, docker-compose.yml
├─ scripts/                     probar-instalacion.sh, restaurar-respaldo.sh
└─ docs/                        manuales, procesos, ADR, MAPA.md y openapi.json generados
```

Comandos da raiz (`package.json`): `pnpm dev`, `build`, `typecheck`, `test`,
`lint`, `db:migrate`, `db:seed`, `simulate`, `org:create`, `docs:generate`,
`docs:check`, `bench`, `seed:escala`, `seed:productos`, `seed:nicho`.

Dependências do servidor em produção: `hono`, `@hono/node-server`,
`postgres`, `zod`, `csv-parse`, `csv-stringify`, `fflate` e
`@anthropic-ai/sdk` (só é usado se a IA for ligada com esse provedor). As
versões são exatas e o lockfile é instalado com `--frozen-lockfile`.

## 3. O barramento de comandos

### 3.1 O que ele faz com cada comando

```mermaid
flowchart TD
  A(["CommandBus.execute"]) --> B["Abre transação e fixa wms.org_id"]
  B --> C{"Entrada válida com zod?"}
  C -->|não| X1["400 com o campo que falha"]
  C -->|sim| D{"Usuário ativo e com permissão?"}
  D -->|não| X2["403"]
  D -->|sim| E{"Chave de idempotência já usada?"}
  E -->|mesmo comando| R1(["done com replayed: true"])
  E -->|outro comando| X3["409 conflito"]
  E -->|nova| F{"Dentro do alcance?"}
  F -->|não| X2
  F -->|sim| G{"Destrutivo e passa do<br/>limite da janela?"}
  G -->|sim| X4["Congela o usuário à parte<br/>e alerta de segurança"]
  G -->|não| H{"needsApproval dá um motivo?"}
  H -->|sim| P(["pending_approval: 202"])
  H -->|não| I["Handler com suas camadas,<br/>applyMovement e regras próprias"]
  I --> J{"Falhou?"}
  J -->|sim| X5["Rollback e command_failure<br/>em transação à parte"]
  J -->|não| K["task.assign e avisos de regras"]
  K --> L{"dryRun?"}
  L -->|sim| DR(["Rollback: dry_run"])
  L -->|não| OK(["Commit: done"])
```

`CommandBus.execute(actor, nombre, entrada, opciones)` em `core/bus.ts`, nesta
ordem:

1. **Abre uma transação** e fixa `wms.org_id` para as regras RLS.
2. **Valida a entrada** com o esquema zod do comando. As mensagens saem em
   espanhol (`z.config(z.locales.es())`) e dizem qual campo falha.
3. **Verifica quem executa**: que o usuário não esteja arquivado nem congelado e
   que tenha a permissão (`permission`, por padrão o nome do comando).
4. **Registra a chave de idempotência** em `wms.command_log`. Se ela já existia
   para esse comando, devolve o resultado original sem executar de novo
   (`replayed: true`); se existia para outro comando, responde conflito.
5. Se o comando declara **`scope`**, verifica se o armazém ou o depositante que ele toca
   estão no alcance do usuário.
6. Se for **destrutivo**, conta as ações destrutivas recentes do
   usuário; acima de `SECURITY_DESTRUCTIVE_MAX` em
   `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`, congela o usuário (ou revoga a chave
   de API) em uma transação à parte e avisa com um alerta de segurança.
7. Se o comando tiver **`needsApproval`** e este devolver um motivo, cria
   `wms.approval_request` e para com `pending_approval`.
8. **Executa o handler com suas camadas** (`Registry.runLayers`).
9. Aplica as **regras de atribuição de tarefas** (`task.assign`) às tarefas
   que o comando criou e junta os avisos de regras em `ruleWarnings`.
10. **Fecha o log** e confirma. Se algo falhar, tudo é desfeito e a falha
    fica em `wms.command_failure` (fora da transação, para não se perder).

Respostas possíveis:

| `status` | Quando | HTTP |
|---|---|---|
| `done` | Foi executado (ou repetido com a mesma chave: `replayed: true`) | 200 |
| `dry_run` | Simulação: foi executado por completo e desfeito no final | 200 |
| `pending_approval` | Precisa que outra pessoa aprove | 202 |

### 3.2 Como um comando é declarado

`core/registry.ts`, interface `CommandDefinition`:

| Campo | Para quê |
|---|---|
| `name` | `modulo.accion`. É a permissão padrão e a rota `POST /api/commands/<name>` |
| `description` | Linguagem clara. Aparece na API, no formulário de Comandos, no MAPA.md e no catálogo da IA |
| `input` | Esquema zod. Alimenta a validação, o JSON Schema, o formulário gerado e os modelos de migração |
| `permission` | Se a permissão não tiver o mesmo nome do comando (por exemplo, `rule.create_from_template` usa `rule.create`) |
| `scope(input, ctx)` | Devolve o `{ warehouseId, ownerId }` que ele toca; o barramento verifica o alcance do usuário |
| `needsApproval(input, ctx)` | Devolve `{ reason, impact, warehouseId }` ou `null` |
| `destructive` | Conta para o congelamento por rajada; aprová-lo exige ter entrado com MFA |
| `importable` | `{ entity, order, label }`: aparece em Migração com modelo Excel/CSV e sua ordem de carga |
| `handler(ctx, input)` | O trabalho, com `ctx.tx`, `ctx.audit`, `ctx.emit`, `ctx.call` |

O contexto (`core/types.ts`, `CommandContext`) traz `tx` (a transação),
`actor`, `orgId`, `commandLogId`, `dryRun`, `approvalId`, `importBatchId`,
`sourceMessageId`, `ruleData` (dados que uma regra própria pediu) e três
funções:

- `ctx.audit(acción, entidad, id, antes, después)`: linha de auditoria.
- `ctx.emit(tipo, datos)`: evento para a outbox, na mesma transação.
- `ctx.call(nombre, entrada)`: outro comando dentro da mesma transação,
  com sua própria validação de esquema, permissão e alcance.

Exemplo real, `printer.register` em `modules/outbound.ts`:

```ts
r.command({
  name: 'printer.register',
  description: 'Registra una impresora de etiquetas en red (ZPL, puerto 9100).',
  input: z.object({ warehouseCode: code, code, name: z.string().min(1),
                    host: z.string().regex(/^[A-Za-z0-9.-]+$/),
                    port: z.number().int().min(1).max(65535).default(9100) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    const w = await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode);
    const [p] = await ctx.tx<{ id: string }[]>`INSERT INTO wms.printer (org_id, warehouse_id, code, name, host, port)
      VALUES (${ctx.orgId}, ${w.id}, ${i.code}, ${i.name}, ${i.host}, ${i.port}) RETURNING id`;
    await ctx.audit('printer.register', 'printer', p!.id, null, i);
    return { id: p!.id };
  },
});
```

As consultas (`r.query`) são a mesma coisa para leitura: esquema, permissão e handler
com `ctx.db`. Elas rodam em `core/queries.ts`, que fixa a organização e, se o
usuário estiver limitado a certos depositantes, também `wms.owner_ids` (veja 6.2).

Hoje há **270 comandos e 130 consultas** (26 podem pedir aprovação, 16 são
destrutivos e 23 são carregados por arquivo). A lista completa, com permissão e
camadas, está em [docs/MAPA.md](../../../MAPA.md), que é gerado a partir do registro.

### 3.3 Camadas: core, plugin e local

```mermaid
flowchart LR
  A(["Comando"]) --> B["Esquema, permissão, alcance,<br/>idempotência, aprovação"]
  B --> C["Camadas antes: plugin, local"]
  C --> D{"Alguma camada substitui<br/>o handler?"}
  D -->|sim| E["Handler da camada"]
  D -->|não| F["Handler core"]
  E --> G["Camadas depois"]
  F --> G
  G --> H(["Regras do banco e do estoque<br/>se aplicam do mesmo jeito"])
```

Um comando do núcleo pode ser estendido sem mexer no arquivo dele:

```ts
r.extend('inventory.adjust', {
  layer: 'local',
  async before(ctx, input) { /* validar o completar */ },
  async after(ctx, input, result) { /* reaccionar; puede devolver un resultado ampliado */ },
  async replace(ctx, input, original) { /* sustituir el handler; puede llamar a original */ },
});
```

- Ordem: os `before` da camada menor para a maior (`core` → `plugin` → `local`), o
  `replace` da camada mais alta (ou o handler original) e os `after`.
- `command_log.layer` guarda a camada efetiva, então no log dá para ver
  quando uma personalização rodou.
- Nenhuma camada pula o que o barramento faz antes do handler (esquema, permissão,
  alcance, idempotência, aprovação) nem o que o banco faz (RLS, sem exclusão,
  saldos não negativos). Nem `applyMovement`: se um `replace` movimenta
  estoque, passa pelas mesmas regras.
- As personalizações de quem instala ficam em `src/local/index.ts`
  (`loadLocalModules()`); assim o núcleo é atualizado sem conflitos.

O motor de regras próprias usa esse mesmo mecanismo: `modules/rules.ts`
engata as validações `*.validate` como extensões dos comandos de
cada processo (lista em `PROCESS_COMMANDS` de `core/custom-rules-schema.ts`).

## 4. Transações, idempotência, simulação e aprovações

### 4.1 Uma transação por comando

`sql.begin` envolve tudo. As funções que escrevem recebem `ctx.tx`; nunca
abrem outra conexão. Por isso um recebimento que falha na terceira linha não deixa
as duas primeiras pela metade, e um evento nunca sai para algo que não foi salvo.

Duas exceções, ambas de propósito: a falha do comando
(`command_failure`) e o congelamento por rajada são escritos em uma
transação à parte, para que fiquem registrados mesmo que a principal seja desfeita.

### 4.2 Idempotência

```mermaid
flowchart LR
  A(["Coletor, integração ou migração<br/>reenvia com a mesma chave"]) --> B{"command_log tem<br/>org e idempotency_key"}
  B -->|não| C["Executa e salva o resultado"]
  B -->|sim, mesmo comando| D(["Devolve o resultado original"])
  B -->|sim, outro comando| E(["409"])
```

Cada comando leva uma chave (`Idempotency-Key` no cabeçalho ou
`idempotencyKey` no corpo; se não for enviada, o barramento gera uma). A tabela
`command_log` tem `UNIQUE (org_id, idempotency_key)`. É isso que permite:

- que o coletor RF tente de novo sem duplicar quando a resposta se perde (a
  fila sem rede guarda a mesma chave, veja 13.3);
- que uma integração reenvie uma mensagem sem criar dois pedidos;
- que a migração aplique um lote duas vezes sem duplicar linhas.

### 4.3 Simulação (`dryRun`)

```mermaid
flowchart LR
  A(["dryRun: true"]) --> B["Executa tudo: validações,<br/>regras, movimentações"]
  B --> C["Lança DryRunRollback"]
  C --> D(["Responde dry_run;<br/>nada fica escrito"])
```

`dryRun: true` executa tudo (validações, regras, movimentações) e lança
`DryRunRollback` no final para desfazer. Quem usa: a prévia de ondas, a
validação da migração linha por linha, o assistente de IA ao propor e
`rule.simulate`. Uma chave de simulação nunca colide com uma real (`dry:<uuid>`).

### 4.4 Aprovações de outra pessoa

```mermaid
flowchart TD
  A(["Comando"]) --> B{"needsApproval dá motivo ou uma<br/>regra própria pede aprovação?"}
  B -->|nenhum| Z(["É executado"])
  B -->|needsApproval| C1["approval_request e para:<br/>pending_approval"]
  B -->|regra própria| C2["Rollback da tentativa e solicitação<br/>em outra transação"]
  C1 --> D["approval.decide"]
  C2 --> D
  D --> E{"Quem decide é quem pediu?"}
  E -->|sim| X1["Rejeitado: quatro olhos"]
  E -->|não| F{"Destrutivo sem MFA<br/>na sessão?"}
  F -->|sim| X2["Rejeitado"]
  F -->|não| G{"Aprova?"}
  G -->|não| H(["Rejeitada com motivo"])
  G -->|sim| I["Executa com approvalId:<br/>as demais validações rodam de novo"]
  I --> J{"O estado mudou e não passa mais?"}
  J -->|sim| X3(["Falha com o motivo atual"])
  J -->|não| Z
```

Um comando pede aprovação quando seu `needsApproval` devolve um motivo: por
exemplo, ajustes acima de `inventory.adjust_approval_threshold_units`,
diferenças grandes de contagem, estorno de um lote de migração ou ativar uma
regra própria que bloqueia. Uma **regra própria** também pode pedi-la
(`require_approval`): o barramento desfaz a transação e registra a solicitação em
uma nova.

- A solicitação guarda o comando, a entrada, o motivo e o impacto.
- `approval.decide` aprova ou rejeita. **Quem pediu não pode aprovar** (quatro
  olhos) e aprovar algo destrutivo exige que o aprovador tenha entrado com MFA.
- Ao aprovar, o comando é executado naquele momento com `approvalId`, de modo
  que seu `needsApproval` não o detém de novo, mas todas as demais
  validações rodam outra vez contra o estado daquele momento.

## 5. Auditoria encadeada

```mermaid
flowchart LR
  A(["Comando confirmado"]) --> B["Linhas em audit_log e command_log"]
  B --> C["Worker a cada 3 s: sealAudit"]
  C --> D["hash = sha256 do hash anterior<br/>mais a linha em JSON ordenado"]
  D --> E["audit_chain_head"]
  E --> F["verifyAudit pela tela,<br/>API ou pnpm check"]
  F --> G{"Cadeia íntegra?"}
  G -->|sim| H(["OK"])
  G -->|linha alterada, lacuna<br/>ou linhas faltando| I(["Diz onde se rompeu"])
```

Cada comando deixa linhas em `wms.audit_log` (quem, o quê, antes e depois) e sua
linha em `command_log`. O worker sela a auditoria a cada poucos segundos
(`sealAudit` em `core/audit.ts`): `hash = sha256(hash anterior + contenido de
la fila en JSON con llaves ordenadas)`. `audit_chain_head` guarda o último
número e hash.

`verifyAudit` percorre a cadeia e detecta uma linha alterada, uma lacuna na
sequência ou linhas faltando no final. Ele roda:

- pela tela Auditoria ou com `POST /api/audit/verify` (permissão `audit.verify`);
- com `pnpm --filter @almacen/server check` (ou `node dist/cli/check.js` na
  imagem), que além disso verifica se os saldos batem com as movimentações e se
  o usuário do app não consegue apagar.

No banco, `audit_log` só aceita seu selo uma vez; `inventory_movement` e
`command_failure` rejeitam `UPDATE`.

## 6. Dados: isolamento, sem exclusões, movimentações e saldo

### 6.1 Um esquema, isolamento por organização (RLS)

```mermaid
flowchart LR
  A(["Requisição com sessão"]) --> B["Barramento fixa wms.org_id<br/>na transação"]
  B --> C["Políticas RLS org_isolation"]
  C --> D(["Só linhas dessa organização"])
  C -.->|a consulta esqueceu de filtrar| D
  C -.->|processo interno sem organização:<br/>inicialização ou worker| E(["Vê todas"])
```

Todas as tabelas ficam no esquema `wms` e têm `org_id`. A migração
`007_rls.sql` ativa Row Level Security em todas e cria `org_isolation`: só
se veem e se escrevem linhas de `wms.current_org()`, que o barramento e as consultas fixam
em cada transação com `set_config('wms.org_id', …, true)`. Mesmo que uma
consulta do código esqueça de filtrar, o banco não devolve linhas de outra
organização. Processos internos sem organização (inicialização, worker) veem tudo.
O porquê de um esquema único em vez de um banco por cliente está no
[ADR 0008](../../../adr/0008-esquema-unico-con-rls.md).

Toda tabela nova copia o padrão de `011_import_column_maps.sql`:

```sql
ALTER TABLE wms.mi_tabla ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.mi_tabla
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
```

### 6.2 Isolamento por depositante (3PL e shopping center)

`090_owner_rls.sql` adiciona políticas **RESTRICTIVE somente de leitura** sobre as
tabelas com `owner_id` (itens, saldos, movimentações, ASN, recebimentos,
pedidos, cobrança…). Quando um usuário está limitado a certos depositantes,
`core/queries.ts` fixa `wms.owner_ids` e o banco filtra. Os comandos não usam
essa política porque precisam ver o físico de outros depositantes para validar
capacidade e mistura em um endereço compartilhado; deles quem cuida é
`core/owner-scope.ts`, a partir de `applyMovement` (ninguém movimenta estoque de um depositante
fora do seu alcance, e a loja de um lojista não recebe estoque de outro).

### 6.3 Nada é apagado

```mermaid
flowchart LR
  A(["DELETE ou TRUNCATE"]) --> B{"Quem tenta?"}
  B -->|papel do app wms_app| C(["42501: não tem o privilégio"])
  B -->|dono do esquema| D["Gatilhos de protect_table"]
  D --> E(["É rejeitado"])
  F(["Remover algo"]) --> G["Arquivar ou estornar com<br/>uma movimentação inversa"]
```

- Dois papéis no banco: o dono do esquema (só migra, `MIGRATION_DATABASE_URL`)
  e `wms_app` (o app, `DATABASE_URL`). `db/migrate.ts` dá a `wms_app`
  `SELECT, INSERT, UPDATE` e **revoga** `DELETE, TRUNCATE` a cada inicialização.
- `SELECT wms.protect_table('wms.x'::regclass)` põe os gatilhos que
  rejeitam `DELETE` e `TRUNCATE` até para o dono (seria preciso removê-los de
  propósito).
- `wms.forbid_update()` como gatilho `BEFORE UPDATE` torna imutável uma
  tabela (movimentações, versões de regras, mapeamentos de colunas).
- No código não há `DELETE` nem `TRUNCATE`: arquiva-se (`archived_at`),
  cancela-se com um estado ou estorna-se com uma movimentação.

`GET /api/doctor` e `check.js` avisam se o app se conecta com um usuário que
pode apagar ou como superusuário.

### 6.4 Movimentações imutáveis e saldo

```mermaid
flowchart TD
  A(["applyMovement"]) --> B{"Quantidade e controles ok?<br/>lote, série, mesmo armazém"}
  B -->|não| X1["Erro claro"]
  B -->|sim| C{"Depositante no alcance e<br/>endereços sem bloqueio?"}
  C -->|não| X1
  C -->|sim| D["Origem: FOR UPDATE e desconta"]
  D --> E{"O livre é suficiente?"}
  E -->|não| X2["Conflito com o disponível exato"]
  E -->|sim| F["Destino: regras físicas,<br/>regras próprias e LPN"]
  F --> G{"Passa?"}
  G -->|não| X3["Bloqueio, aprovação ou<br/>dado que falta"]
  G -->|sim| H["Soma no destino; série única"]
  H --> I(["Movimentação imutável e<br/>evento inventory.moved"])
```

`applyMovement(ctx, mv)` em `core/inventory.ts` é a única forma de mudar
`wms.inventory_balance`. Recebe tipo (`receive`, `putaway`, `move`, `pick`,
`ship`, `adjust`, `correct`, `count`, `status`, `return`, `replenish`,
`kit_consume`, `kit_produce`, `dispose`, `rtv`…), categoria (`operational`,
`shrinkage`, `damage`, `found`, `human_error`, `count_variance`, `import`),
item, depositante, lote, série, origem e destino (endereço, LPN, estado) e
quantidade. Em ordem:

1. Quantidade maior que zero; origem ou destino.
2. Controle por item: lote obrigatório se o controle for por lote, série de
   uma unidade se o controle for por série; o lote deve ser do item.
3. Origem e destino no mesmo armazém (se não, é uma transferência).
4. Alcance por depositante e se o endereço de destino aceita esse depositante.
5. Bloqueios de endereço (entrada, saída, congelado por inventário geral).
6. Peso variável dentro da tolerância; validade mínima ao receber.
7. Origem: bloqueia a linha de saldo (`FOR UPDATE`) e desconta; se o livre
   (`qty - allocated_qty`) não for suficiente, conflito com o disponível exato.
8. Destino: regras físicas de `core/location-rules.ts` (temperatura,
   perigosos e segregação, controlados, mistura de itens e lotes,
   capacidade por unidades, volume e peso, carga do porta-paletes), as **normas de
   segurança** de `core/location-safety.ts` (seção 6.5), depois as **regras
   próprias** (`location.validate`) e, se entrar em um LPN, `core/lpn.ts`. Se uma
   regra rejeitar, `settleDestinationViolation` (`core/safety-exceptions.ts`)
   decide: usa uma exceção autorizada ou lança o erro com o endereço
   sugerido.
9. Soma no destino (`ON CONFLICT … DO UPDATE`) e verifica se uma série existe
   uma única vez no armazém.
10. Insere a movimentação imutável (com o comando, o lote de migração e a
    mensagem de origem que a causaram) e emite `inventory.moved`.

O saldo se explica somando movimentações; `check.js` comprova isso com um
`FULL JOIN` entre o que diz o livro-razão e o que diz o saldo. As reservas de
pedidos (`allocated_qty`) usam `reserve()`/`release()` com um `UPDATE`
condicional, assim dois separadores nunca pegam a mesma unidade.

Uma correção de erro humano é `movement.correct`: uma movimentação inversa
ligada à original (`corrects_movement_id`) com categoria `human_error`. Assim um
erro de digitação não termina como falta nos indicadores.

### 6.5 Normas de segurança por endereço

Respondem "o que evita que algo pesado ou alto fique onde não deve?". Ficam em
três arquivos e uma migração:

| Peça | O que faz |
|---|---|
| `core/location-safety.ts` | Configurações, funções puras (`levelNumber`, `handlingUnit`, `fitsInSpace`, `weightTier`, `bayLimitKg`, `baseHeightCm`) e `safetyViolation`, que devolve a primeira norma violada: primeiro os limites físicos, depois as de política. |
| `core/location-rules.ts` | `destinationViolation` chama `safetyViolation` depois da capacidade e da carga do porta-paletes, só em papéis de armazenagem. `rackLoadViolation` usa a placa por nível (`level_loads_kg`) e o menor entre vão e montante. Opções novas: `skipRules`, `movementType`, `onWarning`, `inTransit`. |
| `core/safety-exceptions.ts` | `settleDestinationViolation`: busca uma exceção vigente (`FOR UPDATE`), pula essa norma e verifica tudo de novo; se passar, conta o uso e o audita (`safety_exception.used`). Se não, monta a mensagem com `suggestPutaway` sem esse endereço e diz se admite exceção. |
| `modules/location-safety.ts` | `rack.set_load_data`, `safety_exception.grant`, `safety_exception.revoke`, `view.safety_exceptions`, `view.location_safety`. |
| Migração 280 | Placa do porta-paletes (`level_loads_kg`, `frame_load_kg`, `manufacturer`, `plate_reference`), tabela `wms.location_safety_exception` (RLS, sem exclusão, usos e vencimento), índice `task_open_to_location` e caminho rápido de mover atualizado. |

```mermaid
flowchart TD
  A(["applyMovement: destino"]) --> B["destinationViolation<br/>capacidade e carga do porta-paletes"]
  B --> C["safetyViolation<br/>se cabe, equipamento, pesados, empilhamento, dados"]
  C --> D{"Rejeição?"}
  D -->|não| E["Regras próprias e LPN"]
  D -->|sim| F["settleDestinationViolation"]
  F --> G{"Norma de política com<br/>exceção vigente?"}
  G -->|sim| H["skipRules e verifica de novo;<br/>uso contado e auditado"]
  H --> D
  G -->|não| I["conflict 409 com rule, overridable,<br/>physicalLimit e alternative"]
```

Regras respeitadas:

- **Limites físicos sem exceção**: `capacity_*`, `rack_level_load`,
  `rack_bay_load`, `fit_dimensions` e `unit_weight_height` (lista
  `PHYSICAL_RULES`). A tabela de exceções tem um `CHECK` com só as
  quatro normas de política (`OVERRIDABLE_RULES`), então nem um SQL feito à mão
  consegue autorizar um limite físico.
- **O endereçamento nunca usa exceções** e conta o que está a caminho
  (`inTransit`: tarefas `putaway`, `replenish` e `move` abertas rumo ao
  endereço, também na carga do porta-paletes). Assim ele não sugere duas vezes a mesma
  folga de peso.
- **Contagens e correções** (`count`, `correct`, `void`) registram o que já
  está lá: as normas novas só avisam.
- **Avisos**: os dados faltantes no modo `warn` e o uso de uma exceção
  saem em `ruleWarnings` da resposta (`pushWarning` de
  `core/custom-rules.ts`). O sugeridor não passa `onWarning`, assim não enche a
  resposta de avisos de candidatas.
- **O erro** é `conflict` com `details = { rule, locationId, overridable,
  physicalLimit, alternative }`; o coletor e a API podem mostrar a
  alternativa sem ler o texto.
- **Caminho rápido de mover** (seção 15.2): a migração 280 manda para o caminho
  normal todo endereço com alguma medida, de um porta-paletes (com ou sem placa) ou em
  uma organização que configurou qualquer uma de `SAFETY_SETTING_KEYS`. Por isso
  essas configurações devem vir de fábrica em "não verifica" (ou só avisar onde o
  caminho rápido já vai para o normal); `normas-seguridad.test.ts` comprova isso.
  Se você adicionar uma configuração que possa rejeitar em qualquer endereço, adicione-a a
  `SAFETY_SETTING_KEYS` e a `wms.mover_rapido_hechos` em uma migração nova.

- **Custo**: `destinationViolation` só roda as normas se o endereço
  tiver algum dado físico (medidas, porta-paletes, altura, peso máximo) ou se a
  organização tiver configurado alguma norma (`orgHasSafetySettings`, uma consulta
  que viaja junto com as demais na mesma ida e volta). Medido com
  `pnpm bench -- --rf` (`BENCH_SCALE=0.1`, mesma máquina, antes e depois
  em sequência): endereçar, ressuprir e mover palete sobem uma consulta e ficam
  com as mesmas idas e voltas (14, 14 e 17); receber sobe duas consultas
  (39 → 41) com as mesmas 25 idas e voltas. As latências ficaram dentro
  do ruído da máquina, que estava compartilhada.
- **Custo com as normas ligadas** (como na demo, `pnpm db:seed`):
  basta configurar uma norma para que mover saia do caminho rápido. Medido
  do mesmo jeito (`BENCH_SCALE=0.1`, máquina compartilhada), com as três configurações da
  demo postas à mão na organização do bench: `inventory.move` passa de
  10 consultas e 6 idas e voltas para 31 e 16, e com 50 ao mesmo tempo, de p50 37 a 49
  ms (duas execuções sem normas) para 89 ms, p95 de 55 a 62 para 120 ms; em vazio
  segue em 3 a 5 ms. Endereçar, ressuprir e mover palete sobem 3 consultas e
  3 idas e voltas (mover palete, de p50 92 a 98 para 112 ms com 50 ao mesmo tempo).
  Tudo dentro do orçamento, exceto mover palete, que já beirava os 100 ms. O
  bench da CI não carrega a demo, então seus números não mudam.

Para adicionar uma norma: escreva-a em `safetyViolation` com um código de regra
próprio, coloque-a em `PHYSICAL_RULES` ou `OVERRIDABLE_RULES` (se for de política,
adicione-a também ao `CHECK` da tabela em uma migração nova), declare a
regra em `REGLAS_MOVER`, atualize a impressão digital em `FUNCIONES_VIGILADAS` e adicione
seu teste em `test/normas-seguridad.test.ts` e um passo em
`test/mover-paridad.test.ts`. Guia de uso para administração: manual de
administração padrão, seção 2.11.

## 7. Configuração multinível

```mermaid
flowchart LR
  A(["resolveSetting key, contexto"]) --> B["Percorre do nível mais<br/>específico ao mais geral"]
  B --> C{"Esse nível tem valor<br/>e a configuração o admite?"}
  C -->|não| B
  C -->|sim| D(["value e source:<br/>de qual nível saiu"])
  B -.->|nenhum| E(["Valor padrão"])
```

`core/config.ts`. Cada configuração é declarada com `defineSetting` e resolvida com
`resolveSetting(db, orgId, key, contexto)`. Ganha o nível **mais específico**
que tiver valor:

```
artículo en ese almacén → artículo → clase del artículo (y sus clases padre)
→ familia (subfamilia → familia → departamento) → ubicación → tipo de ubicación
→ zona → dueño → almacén → organización → valor por defecto
```

O resultado traz `{ value, source: { scopeKind, scopeId } }`, para que a
tela diga "FEFO, herdado da classe Laticínios". Uma configuração só pode ser
fixada nos níveis que ela declara em `scopes` (a família vale onde vale a
classe, e item-armazém onde valem item e armazém). `setting.set`
valida o valor com o esquema da configuração antes de salvá-lo.

Há 115 configurações. Exemplo real (`modules/inbound-core.ts`):

```ts
export const TEMPERATURE_ACTION = defineSetting({
  key: 'inbound.temperature_out_of_range_action',
  label: 'Qué hacer con temperatura fuera de rango',
  description: 'reject = no se recibe (se rechaza en andén); quarantine = entra retenido para que calidad dictamine.',
  default: 'reject' as 'reject' | 'quarantine',
  schema: z.enum(['reject', 'quarantine']),
  scopes: ['org', 'warehouse', 'item_class', 'item'],
});
```

Com isso, o frigorífico da demo rejeita laticínios mornos e bloqueia
congelados mornos sem uma linha de código diferente: só dois `setting.set` no
nível de classe (veja o [manual de cadeia fria](frio.md)).

## 8. Motor de regras próprias

Para o que um armazém precisa e não é uma configuração ("nada de químicos acima de
alimentos", "o cliente X pede 60 dias de validade", "os controlados são separados pelo
responsável técnico"). Código em `core/custom-rules.ts`,
`core/custom-rules-schema.ts` (linguagem) e `core/custom-rule-templates.ts`
(modelos); comandos em `modules/rules.ts`; tela **Regras próprias**. O
passo a passo para usuários está no manual de administração; aqui, como
funciona.

### 8.1 Pontos de engate

| Ponto | Onde roda | Ações que aceita |
|---|---|---|
| `location.validate` | `applyMovement`, no destino de cada movimentação | `block`, `require_approval`, `warn`, `require_field`, `allow` |
| `putaway.suggest` | sugeridor de endereçamento (`core/putaway.ts`) | `prefer_locations`, `exclude_locations` |
| `allocation.order` | alocação de pedidos (`outbound-core.ts`) | `rotation` (FIFO, FEFO, LIFO), `min_days_left`, preferir ou excluir endereços |
| `receive.validate`, `pick.validate`, `pack.validate`, `ship.validate`, `adjust.validate` | extensão `before` dos comandos de cada processo | igual a `location.validate` |
| `task.assign` | ao terminar cada comando, sobre as tarefas que ele criou | `set_priority`, `assign_role`, `assign_zone` |

### 8.2 A linguagem

Uma regra é um JSON com `when` (condições) e `then` (ações). As
condições leem campos de um **catálogo fechado** (`FIELDS`: item, lote,
endereço de destino e seu conteúdo, níveis acima e abaixo, pedido, tarefa,
hora, pessoa) mais prefixos dinâmicos (`item.attr.*`, `location.attr.*`,
`input.*`, `data.*`). Combinam-se com `all`, `any` e `not`. Exemplo de
`test/reglas-propias.test.ts`:

```json
{
  "code": "DOBLE-ESC", "name": "Doble escaneo de cable", "hook": "adjust.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.sku", "op": "eq", "value": "CABLE" },
    "then": [{ "action": "require_field", "field": "data.segundo_escaneo",
               "label": "Segundo escaneo", "mustMatch": "item.codes" }]
  }
}
```

`validateDefinition` rejeita, ao salvar, campos que não existem, operadores que
não se aplicam ao tipo, ações de outro ponto e regras grandes ou
profundas demais. Não há expressões nem código do usuário: só comparações.

### 8.3 Ciclo de vida e segurança do motor

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: testar
  testing --> draft: corrigir
  testing --> active: ativar e aprovação se bloquear
  draft --> active: ativar e aprovação se bloquear
  active --> paused: pausar
  paused --> active: retomar
  active --> archived: arquivar
  paused --> archived: arquivar
  active --> active: rule.update ou rule.revert criam versão
```

- Estados: `draft` → `testing` (só avisa "teria bloqueado" e deixa isso no
  log) → `active` → `paused` ou `archived`. Cada mudança guarda uma versão
  em `custom_rule_version`; `rule.revert` volta para uma anterior em um passo.
- Ativar uma regra que bloqueia pede aprovação de outra pessoa se
  `rules.activation_requires_approval` estiver ligado (por padrão, sim).
- `rule.simulate` a testa contra um caso escrito à mão ou contra as últimas
  movimentações, comandos, recebimentos, pedidos ou tarefas, sem escrever nada.
- Prioridade explícita (1 primeiro; com prioridade igual, pelo código). `allow`
  detém as seguintes; entre ações, ganha a mais severa.
- Uma regra **só adiciona restrições**: roda depois das validações
  do núcleo. As contagens, as correções e as anulações
  (`UNBLOCKABLE_MOVEMENTS`) nunca são bloqueadas.
- Limites: 2.000 passos por regra e `rules.eval_budget_ms` (300 ms) por ponto.
  Se uma regra falhar, `onError` decide: `ignore` (registra e segue) ou
  `block` (para com mensagem clara, código `rule_error`).
- `rules.enabled` desliga todas em uma emergência.
- Códigos de erro estáveis para integrações: `rule_blocked` (409),
  `rule_needs_data` (422, com os campos que faltam; tenta-se de novo enviando
  `ruleData`) e `rule_error`.

### 8.4 Regras em código

Para o que o JSON não alcança (contar, somar, comparar dois campos, ler outra
tabela), `registerCodeRule({ code, name, hook, priority, onError, evaluate })`.
`evaluate` recebe `{ get, orgId, hook, db }` e devolve ações do mesmo
catálogo; passa pelas mesmas proteções. Exemplo completo em
`src/local/ejemplo-regla.ts` (no máximo dois SKUs por posição de separação) e seu teste
"ejemplo: máximo 2 artículos distintos por ubicación de surtido". A receita
está em [17.4](#174-uma-regra-em-código).

## 9. LPN e contêineres

```mermaid
flowchart TD
  A(["Mercadoria entra em um LPN"]) --> B{"LPN fechado, expedido<br/>ou anulado?"}
  B -->|sim| X1["É rejeitado"]
  B -->|não| C{"Mistura de item, lote ou<br/>depositante permitida?"}
  C -->|não| X2["É rejeitado com a configuração que impede"]
  C -->|sim| D{"O LPN continua em um só endereço?"}
  D -->|não| X3["É rejeitado: gatilho diferido"]
  D -->|sim| E(["Saldo com esse lpn_id"])
```

`core/lpn.ts`, `core/pallet.ts`, `modules/containers.ts`, migração
`100_contenedores.sql`.

- Um **LPN** é a etiqueta de um contêiner físico: palete, caixa, tote, gaiola
  ou contêiner. Pode ir dentro de outro (`parent_lpn_id`, com `nest_rank` do
  tipo: caixa 1 dentro de gaiola 2 dentro de palete 3 dentro de contêiner 4).
- O **detalhe do LPN** (item, lote, série, validade, depositante, quantidade) não
  é uma tabela à parte: são os saldos com esse `lpn_id`. Não há dois livros para
  conciliar.
- Um LPN fica em **um só endereço** (gatilho diferido sobre os saldos e
  verificação imediata em `applyMovement`). Fechado, expedido ou anulado, não
  recebe mercadoria.
- Misturas configuráveis: `lpn.allow_mixed_items`, `lpn.allow_mixed_lots` e de
  depositantes, por organização, armazém, depositante, classe ou item.
- `wms.carton_type` é o catálogo de tipos de contêiner com medidas
  internas, peso máximo, tara, altura máxima carregada e a norma de onde
  saem as medidas (palete GMA 48×40 in, europeu 1200×800 mm…).
- `core/pallet.ts` calcula TI×HI (caixas por camada e camadas por palete), altura e
  peso do palete carregado; são funções puras testadas com medidas reais.
- Etiquetas SSCC (GS1) em ZPL, validadas por `labels/zpl.ts` antes de serem enviadas
  à impressora.
- O texto fixo da etiqueta sai no idioma da instalação
  (`textoEtiqueta()` em `src/idiomas/index.ts`); em chinês ou japonês sai em
  inglês, porque a fonte `^A0` que todas as etiquetas usam não tem esses
  caracteres. Um dado escrito em chinês ou japonês sai em branco ou com quadradinhos
  em uma impressora sem essa fonte; a prévia na tela aparece certa.

## 10. Eventos, outbox e worker

```mermaid
flowchart LR
  A(["Comando: ctx.emit"]) --> B[("outbox_event,<br/>na mesma transação")]
  B --> C["Worker a cada 1 s:<br/>500 com SKIP LOCKED"]
  C --> D["Assinantes onEvents"]
  D --> E[("job: webhook.deliver…")]
  E --> F{"Entregou?"}
  F -->|sim| G(["Publicado"])
  F -->|não| H["Nova tentativa com espera<br/>crescente, até 1 h"]
  H --> E
  A -.->|rollback| X(["O evento nunca existiu"])
```

`ctx.emit` insere em `wms.outbox_event` dentro da transação do comando.
O worker (`worker.ts`) roda no mesmo processo (ou à parte com
`WORKER_ONLY=true`; `WORKER=false` o desliga em um processo) e tem três ciclos:

| Ciclo | A cada | O que faz |
|---|---|---|
| `audit` | 3 s | Sela a auditoria pendente |
| `outbox` | 1 s | Pega até 500 eventos com `FOR UPDATE SKIP LOCKED`, entrega-os aos assinantes (`onEvents`) e os marca como publicados |
| `jobs` | 1 s | Pega um trabalho de `wms.job` com `SKIP LOCKED`, executa e tenta de novo com espera crescente (até 1 h) |

Mais as tarefas periódicas registradas com `registerPeriodic`
(`storage-snapshot` a cada hora para a cobrança 3PL, `edi-folder` a cada minuto).
Trabalhos registrados: `webhook.deliver`, `inbox.reprocess`, `import.validate`,
`import.apply`. Por que tudo isso fica no Postgres e não em Redis ou em um broker:
[ADR 0007](../../../adr/0007-worker-de-trabajos-en-postgres.md).

Para enfileirar a partir de um comando, insira em `wms.job` com `ctx.tx`: o trabalho
só existe se o comando for confirmado.

## 11. Integrações

O percurso completo de uma mensagem externa (assinatura, repetidas, mapeamento,
revisão e reprocessamento) está em [docs/diagramas.md, 2](../../../diagramas.md#2-una-instrucción-externa).
Em resumo:

```mermaid
flowchart LR
  A(["Mensagem com envelope"]) --> B{"Assinatura e id?"}
  B -->|inválida ou repetida| X(["É rejeitada ou devolve o original"])
  B -->|ok| C{"Mapeamento ativo?"}
  C -->|não| R["Requer revisão"]
  C -->|sim| D(["Um comando com o id como chave"])
  R -->|corrigir e reprocessar| C
```

Resumo; o detalhe com exemplos de `curl` está em
[docs/integraciones.md](../../../integraciones.md).

- **Caixa de entrada com envelope**: `POST /api/integrations/<endpoint>/messages` com
  `X-Almacen-Message-Id` (único), `X-Almacen-Message-Type` com versão
  (`pedido@1`) e assinatura HMAC opcional com data. O tipo escolhe um **mapeamento
  versionado** que traduz o JSON para um comando; sem mapeamento, a mensagem fica
  com falha e o motivo. O mesmo id é processado uma vez.
- **JSON**: mapeamento declarativo (`integrations/mapping.ts`) com `path`, `const`,
  `map`, `default`, `required`, tipos e arrays.
- **EDI X12** (`integrations/x12.ts`, `x12-load.ts`): entram 940 e 943; saem
  945, 856, 944 e 846 por webhook com `format: "x12"`. Pasta SFTP montada em
  `EDI_INBOX_DIR`.
- **CSV e XLSX**: migração com modelos gerados a partir do esquema de cada
  comando importável (`integrations/xlsx.ts`, `modules/imports.ts`) e relatórios
  personalizados exportáveis (`/api/reports/:id/export`).
- **Webhooks** assinados, só `https`, sem rede interna, a não ser com
  `WEBHOOK_ALLOW_PRIVATE=true`, sem seguir redirecionamentos.
- Uma integração roda com as permissões da sua chave de API e não pode
  disparar comandos destrutivos.

### 11.1 Equipamentos externos (leitores, impressoras, balanças, RFID, esteiras, voz, luzes e robôs)

```mermaid
sequenceDiagram
  participant E as Equipamento ou gateway
  participant W as WMS
  E->>W: POST /api/devices/events com token aad_
  W-->>E: results por evento: ok, duplicate, rejected ou error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: ordens pendentes: print, divert, robot_order, test
  E->>W: POST /api/devices/commands/ID/ack ok ou motivo
  Note over W: sem ack a tempo: exceção e evento device.alert
  Note over E,W: token errado 60 vezes em um minuto: 429
```

O WMS não fala o protocolo de cada equipamento: fala um **contrato** (pacote
`@almacen/device-contract`, `apps/device-contract/src/index.ts`). O gateway
(`apps/gateway`) ou o próprio equipamento traduzem entre esse contrato e HID, serial,
TCP, MQTT, OPC UA, Modbus ou VDA 5050.

Esta seção é o lado do **servidor**. Instalar e configurar o gateway, o
SDK e o formato no cabo para outras linguagens estão no
[manual de equipamentos](../../../manuales/equipos/README.md); robôs, CLP, luzes e voz em
[automação](../../../manuales/equipos/automatizacion.md); registrar e testar pela
tela, no manual de administração (13.3 e 13.4).

- **Eventos** (equipamento → WMS): `heartbeat`, `scan`, `weight`, `rfid_read`,
  `divert_confirm`, `light_ack`, `voice_confirm`, `robot_state`,
  `command_result`.
- **Ordens** (WMS → equipamento): `print`, `tare`, `divert`, `light_on`,
  `light_off`, `speak`, `robot_order`, `test`.
- Cada mensagem leva `id` (uuid), `deviceCode` e `at` (ISO 8601). Repetir um
  `id` não duplica nada.

**Registro e token.** `device.register` (permissão `device.manage`) guarda tipo,
protocolo, configuração **sem segredos** (rejeita chaves como `password`,
`token`, `apiKey`), operador atribuído, estação (endereço) e gateway. Devolve
o token (`aad_…`) **uma única vez**: no banco só fica o seu `sha256`, e no
log de comandos o resultado é guardado como `[oculto]`
(`secretResultFields` em `core/registry.ts`; vale também para `apikey.create`
e `apikey.rotate`). `device.rotate_token` gera um novo e pode deixar o
anterior vivo por alguns minutos (`graceMinutes`). `device.archive` corta o token na
hora e cancela suas ordens pendentes.

**Quem executa.** Cada equipamento tem um "usuário técnico": um ator do tipo
`device` (`security/actors.ts`, `deviceActorOf`) com permissões mínimas conforme seu
tipo (`DEVICE_PERMISSIONS`: luzes e voz podem `pick.confirm` e `pick.short`;
robôs, `replenish.confirm` e `putaway.confirm`) e alcance só no seu armazém.
`command_log.actor_kind = 'device'` e `actor_id = device.id`.

**Rotas** (`http/devices.ts`, autenticadas com `Authorization: Bearer aad_…`):

| Rota | O que faz |
|---|---|
| `POST /api/devices/events` | Lista de eventos (máx. 500). Resposta `{ results: [{ id, status, result?, error? }] }` com `ok`, `duplicate`, `rejected` ou `error` por evento. |
| `GET /api/devices/commands?wait=25` | Ordens pendentes do equipamento e dos que ele conecta como gateway. Espera longa de até 25 s; responde assim que uma é enfileirada. |
| `POST /api/devices/commands/:id/ack` | `{ ok, reason? }`. Repetir o ack não muda nada; um ack de uma ordem vencida dá 409. |
| `POST /api/device-tools/test/:code?wait=10` | (Sessão de pessoa) envia `test` e espera a resposta: `{ ok, status, latencyMs, message }`. |
| `GET /api/me/device-input?after=<id>&wait=20` | (Sessão de pessoa) o que o leitor de anel, a balança ou o leitor RFID dela enviou para o seu coletor. |

Limite **por equipamento** (`DEVICE_RATE_LIMIT_PER_MINUTE`, 1200): um gateway com
muitos equipamentos sai de um único IP, por isso essas rotas não usam o limite por
IP. Para que ninguém teste tokens às cegas, 60 tokens errados em um minuto
a partir do mesmo IP dão 429 até que o minuto passe. Um gateway (`gatewayCode` ao registrar) fala por seus equipamentos com **um**
token; um evento de um equipamento que não é dele (ou de outra organização) é rejeitado
com `unknown_device`.

**Exemplos com curl** (o token vai em uma variável de ambiente, nunca em um
arquivo do repositório):

```sh
export AAD_TOKEN=aad_...   # o que device.register mostrou
# Uma leitura do leitor de anel ESC-07
curl -s -X POST http://localhost:8080/api/devices/events \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' \
  -d '[{"id":"'$(uuidgen)'","deviceCode":"ESC-07","at":"'$(date -u +%FT%TZ)'","type":"scan","data":"A-01-01-01"}]'
# Buscar ordens (espera até 25 s)
curl -s "http://localhost:8080/api/devices/commands?wait=25" -H "Authorization: Bearer $AAD_TOKEN"
# Confirmar uma ordem (ou rejeitá-la com motivo)
curl -s -X POST http://localhost:8080/api/devices/commands/<id>/ack \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' -d '{"ok":false,"reason":"sin papel"}'
```

**Como cada evento se liga ao negócio** (`modules/devices.ts`). Cada evento
entra como o comando interno `device.event` com chave de idempotência
`device-event:<id>` e chama os comandos existentes com `ctx.call`: nada de
lógica duplicada.

| Evento | O que faz |
|---|---|
| `scan` | Leitor com operador atribuído: vai para a fila do coletor dele (`wms.device_input`, consulta `me.device_input`). Em modo túnel (`config.mode = "tunnel"` ou tipo `conveyor`): busca a caixa ou o LPN; se a caixa estiver fechada, pede o desvio ao sorter. |
| `weight` | Último peso do equipamento (`view.station_weight`); se estiver estável e a balança tiver operador, vai para o coletor dele (embalagem e recebimento por peso, `actualWeightKg`). |
| `rfid_read` | Cada EPC: SGTIN-96 → GTIN-14 → `item_barcode` (`devices/sgtin.ts`, com testes) ou LPN por `lpn.epc` (`lpn.epc_set`). Resumo por SKU com séries, LPN e desconhecidos, para o coletor do operador. |
| `divert_confirm` | Guarda a rampa em `container.sorter_lane`; se `ok: false` ou a caixa não existir, abre uma exceção `divert_failed`. |
| `light_ack` | Pega a luz mais antiga sem confirmação naquela posição e executa seu `onConfirm` (`pick.confirm`, o mesmo do coletor); com `short` ou quantidade menor, `pick.short`. |
| `voice_confirm` | Entende "listo 5", "cinco", "corto 2" (`devices/voz.ts`), verifica se a tarefa é desse operador e chama `pick.confirm`/`pick.short`; responde com uma ordem `speak`. Se falhar, também avisa por voz. |
| `robot_state` | Anota o estado na tarefa; `arrived` no destino confirma com `replenish.confirm` ou `putaway.confirm`; `error` abre uma exceção `robot_error`. |
| `command_result` | Igual ao ack por HTTP. |

**Ordens que o negócio pede** (`modules/devices-core.ts`), dentro da
transação do comando que as pede; com a configuração multinível se
decide qual equipamento cada armazém, zona ou estação usa:

| Quando | Ordem | Configuração |
|---|---|---|
| `pack.close` | `print` (ZPL da caixa) | `devices.print_on_pack_close` + `devices.label_printer` (armazém, zona, endereço/estação, depositante) |
| `label.print` com o código de um equipamento impressora | `print` | — |
| `pack.close` e leitura no túnel | `divert` com rampa | `devices.sorter` (armazém, zona) e `devices.sorter_lanes` (`{ "DHL": "3", "*": "9" }`, sem rampa → `EXC`) |
| Ao criar tarefas de separação (`wave.release`, `order.release`) | `light_on` por endereço | `devices.light_module` (zona ou endereço) |
| Tarefa de endereçamento, ressuprimento ou movimentação que sai de uma zona com robôs | `robot_order` (a tarefa fica atribuída à frota) | `devices.robot_fleet` (armazém, zona); quem distribui é o worker, com `device.dispatch_robots` a cada 3 s |
| Resposta de voz | `speak` | — |

Se a organização não tiver equipamentos de um tipo, os ganchos não fazem nenhuma
consulta extra: os tipos de equipamento ativos ficam 5 s em memória
(`activeKinds`) e são esquecidos ao registrar, mudar ou arquivar um equipamento. Medido
com `pnpm bench -- --rf` (`BENCH_SCALE=0.1`): `pack.close` continua em 21
consultas e 12 idas e voltas, igual a antes desta onda.

**Vencimento e alertas.** Uma ordem sem ack em `devices.ack_timeout_seconds`
(120 por padrão, por armazém) é marcada como vencida pelo worker
(`device.expire_commands`, a cada 5 s), que abre uma exceção `command_expired` e
publica o evento `device.alert` (serve para webhooks). Uma ordem enviada sem
ack em 20 s é reenviada (mesmo `id`).

**Tabelas** (migração `190_equipos.sql`, RLS por organização, sem DELETE):
`device`, `device_presence` (último sinal e peso), `device_command`,
`device_journal` (log **só de acréscimo**: cada evento e cada passo de cada
ordem), `device_input` (fila por operador, só de acréscimo) e `device_exception`.
Consultas: `view.devices`, `view.device_activity`, `view.device_command`,
`view.device_exceptions`, `view.station_weight`, `me.device_input`.

**Testes**: `apps/server/test/equipos.test.ts` usa um "equipamento de mentira" (um
cliente HTTP com o token) para cada evento e ordem, e para os erros: token
falso, rotacionado ou arquivado, evento repetido, evento de outra organização, ordem
vencida, ack atrasado e força bruta de tokens.
`apps/server/test/equipos-cable.test.ts` testa o caminho completo sem
hardware: o servidor escutando em uma porta de verdade, o SDK
(`@almacen/device-sdk`) e o gateway completo (`@almacen/gateway`) com a
impressora e a balança simuladas, incluindo o teste do assistente
(`/api/device-tools/test`).

**Imagem de produção.** O contrato é compilado para JS (`pnpm -r build`) e a
imagem o usa com `NODE_OPTIONS=--conditions=almacen-dist` (o Node não executa
TypeScript dentro de `node_modules`). Em desenvolvimento e testes, usa-se o
código-fonte.

## 12. API e OpenAPI

| Rota | O que faz |
|---|---|
| `POST /api/commands/:nombre` | `{ input, dryRun?, idempotencyKey?, ruleData? }`; 200 `done`/`dry_run`, 202 `pending_approval` |
| `POST /api/queries/:nombre` | `{ input }`, somente leitura |
| `GET /api/meta` | Comandos, consultas e configurações com JSON Schema e se você pode usá-los |
| `GET /api/openapi.json` | OpenAPI 3.1 gerada a partir do registro (também em `docs/openapi.json`) |
| `GET /api/health` | Saúde (consulta `SELECT 1`) |
| `POST /api/auth/login`, `logout`, `change-password` | Sessão |
| `GET /api/setup/status`, `POST /api/setup` | Primeira inicialização pela web (só com `SETUP_TOKEN`) |
| `POST /api/integrations/:endpoint/messages` | Caixa de entrada de integrações |
| `GET /api/import/template/:comando`, `POST /api/import/parse`, `GET /api/import/:lote/errors.csv` | Migração |
| `POST /api/reports/export`, `GET /api/reports/:id/export` | Relatórios em XLSX ou CSV |
| `POST /api/ai/ask`, `propose`, `suggest-mapping`, `explain` | Assistente (desligado por padrão) |
| `POST /api/audit/verify` | Verifica a cadeia de auditoria |
| `GET /api/doctor` | Diagnóstico de segurança da instalação |

Autenticação: cookie de sessão (`SameSite=Strict`, com cabeçalho
`x-almacen-csrf: 1` no navegador) ou `Authorization: Bearer` com token de
sessão ou chave de API (`aa_…`). Os perfis em `security.mfa_required_roles`
(por padrão `admin`) devem ter MFA ativo para usar comandos.

Erros: `{ error: { code, message, details } }`. Códigos: `invalid` (422),
`not_found` (404), `forbidden` (403), `conflict` (409), `rule_blocked` (409),
`rule_needs_data` (422), `rule_error` (409), `too_large` (413), `internal`
(500, o detalhe vai para o log e não para o cliente).

Defesas HTTP (`http/security.ts`): CSP estrita, `X-Frame-Options: DENY`,
`nosniff`, `Referrer-Policy: no-referrer`, HSTS em produção, corpo máximo de
30 MB, `RATE_LIMIT_PER_MINUTE` por IP e `LOGIN_RATE_LIMIT` a cada 15 minutos.

## 13. App web (PWA)

React 19, Vite 6 e `vite-plugin-pwa` (instala-se como app no Android, iOS,
Windows, macOS e Linux, e se atualiza sozinho). O servidor o serve a partir de
`WEB_DIST`; em desenvolvimento o Vite roda na porta 5173.

### 13.1 Telas

Uma página por arquivo em `apps/web/src/pages/`, rota e item de menu em
`App.tsx` (o item só aparece se `can('<permiso>')`). A página
**Comandos** gera um formulário para qualquer comando a partir do seu JSON
Schema (`components/SchemaForm.tsx`), então não é preciso uma tela feita à mão
para cada um, só para o trabalho do dia a dia.

![Comandos: formulário gerado a partir do esquema](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

### 13.2 Telas RF declarativas

```mermaid
flowchart TD
  A(["BASE_FLOWS em modules/ui.ts"]) --> B["Variantes ui.rf_variants<br/>validadas com validateVariant"]
  B --> C["RfRunner desenha o passo"]
  C --> D["rf-engine: isVisible, autoAnswer,<br/>nextIndex, parseGs1"]
  D --> E{"Próximo passo visível?"}
  E -->|sim| C
  E -->|não| F["Envia o comando do fluxo"]
  F --> G(["renderDone: o que foi feito"])
  D -.->|sem rede| H["Pergunta todos os passos"]
```

Os fluxos do coletor (receber, endereçar, separar, contar, mover, carregar,
montar palete…) são **dados** em `BASE_FLOWS` de `modules/ui.ts`: que comando
chamam e o que cada passo pede (`scan`, `number`, `text`, `date`, `choice`), se
o passo é opcional, que valor da tarefa se espera escanear ou se propõe,
se ele se repete e se exige escanear. `apps/web/src/rf/RfRunner.tsx` os desenha.

As empresas criam **variantes** sem código (configuração `ui.rf_variants`, por
organização ou armazém): mudar a ordem, os textos, os valores padrão, ocultar
passos ou pedir digitação dupla. Para mudanças maiores (adicionar ou remover passos,
outro comando, fluxos novos) existe o Editor de fluxos
([13.8](#138-editor-de-fluxos-formato-validação-e-versões)); a consulta
`view.rf_flows` (em `modules/flows.ts`) junta o que foi publicado lá com estes fluxos. `validateVariant` impede remover um dado
obrigatório sem valor padrão ou inventar campos que o comando não conhece;
uma variante inválida não é salva.

**Motor de passos compartilhado.** Qual tela vem a seguir é decidido por
`modules/rf-engine.ts`, que está **copiado tal e qual** em
`apps/web/src/rf/engine.ts` (o teste `rf-pasos.test.ts` falha se eles divergirem;
se você mudar um, copie para o outro). São funções puras: `isVisible` (passos com
`showIf`, por exemplo `item.lot`, `task.lot_code`, `result=partial`,
`changed:toLocationCode`, e passos `extra` atrás de **Mais dados**),
`autoAnswer` (uma única opção, quantidade 1 da tarefa), `nextIndex`,
`parseGs1`/`gs1Values` (etiquetas GS1-128), `renderDone` (a mensagem do que foi
feito, modelo `done` do fluxo) e `walk`, que percorre um fluxo com um caso e
conta telas, leituras e toques de tecla. Os atalhos que cada armazém aplica são
a configuração `ui.rf_speed` (consulta `view.rf_speed`); o que o item
escaneado controla vem de `view.rf_scan` (com `receiptId`, também o que falta do ASN).
Sem rede, o coletor não sabe o que o item controla e pergunta todos os passos.

`src/docs/rf-pasos.ts` define os casos medidos (caminho feliz e exceções) e
monta a tabela antes/agora; `pnpm docs:generate` a escreve no manual do
usuário entre as marcas `<!-- rf-pasos:inicio -->` e `<!-- rf-pasos:fin -->`, e
`pnpm docs:check` (CI) falha se ela ficou desatualizada. `test/rf-pasos.test.ts` compara
cada caso com um orçamento: se uma mudança sobe um número de propósito,
atualize o orçamento e gere a tabela de novo.

| Menu RF | Passo de uma movimentação |
|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="220" alt="Menu RF no celular"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="220" alt="Passo de mover no celular"> |

### 13.2.1 Visões personalizadas das tabelas

`DataTable` (`components/ui.tsx`) usa `useTableView` (`components/ViewBar.tsx`):
colunas visíveis e sua ordem, filtros por coluna, busca e ordenação. A chave
da tabela é `viewKey`, ou o `name` se for fixo (`inventario`, `olas`…;
nomes com códigos em maiúsculas não salvam visões). `viewKey={false}` a
desliga. As visões ficam em `wms.view_pref` (migração 180: RLS por
organização, sem DELETE, são arquivadas) e são gerenciadas com `view_pref.save`,
`view_pref.archive` e `view.view_prefs` (`modules/view-prefs.ts`, registrado
a partir de `registerUi`). A web pede todas as visões da pessoa uma vez por
sessão (`lib/viewPrefs.ts`) e as guarda na cópia local para vê-las sem rede.
Uma visão é pessoal (`user_id`) ou de um perfil (`role_id`, requer
`view_pref.role_default`); ao entrar, abre-se a inicial da pessoa, depois a
do seu perfil, depois a tabela no formato padrão.

### 13.3 Fila sem rede

```mermaid
flowchart LR
  A(["Comando a partir da PWA"]) --> B{"Chegou ao servidor?"}
  B -->|sim| C(["Resposta normal"])
  B -->|sem sinal| D[("IndexedDB com a<br/>chave de idempotência")]
  D --> E["A rede volta: reenvia"]
  E --> F{"Resposta"}
  F -->|done ou replayed| C
  F -->|conflito| G(["Fica em Não enviados<br/>como conflito, não se perde"])
```

`lib/offline.ts` (IndexedDB). Se um comando não chega por falta de sinal, ele é
guardado com sua chave de idempotência e reenviado quando a rede volta; a página
**Não enviados** mostra a fila. Se o servidor o rejeitar porque outra pessoa
já fez a mesma coisa, fica como conflito, nunca se perde em silêncio. Ela também
guarda a última cópia das tarefas e dos fluxos para continuar escaneando sem
sinal. Quem testa isso é `apps/e2e/tests/sin-red.spec.ts`.

### 13.4 Leitor

```mermaid
flowchart LR
  A(["Entrada no campo"]) --> B{"De onde vem?"}
  B -->|coletor: milissegundos por tecla| C["Leitura"]
  B -->|teclado humano| D{"O fluxo exige escanear?"}
  D -->|sim| X["É rejeitado"]
  D -->|não| C
  B -->|câmera| E{"Existe BarcodeDetector?"}
  E -->|sim| C
  E -->|não| F["ZXing sob demanda"]
  F --> C
```

- **Coletor RF** (Zebra com DataWedge, Honeywell, qualquer leitor em modo
  teclado): escreve o código e envia Enter. `rf/ScanField.tsx` distingue o
  coletor (milissegundos por tecla) de alguém digitando; onde o fluxo exige
  escanear, rejeita o que foi digitado.
- **Câmera**: `lib/scanner.ts` usa o `BarcodeDetector` do navegador (Chrome no
  Android) e, se ele não existir, o ZXing (Safari, Firefox), carregado só quando é
  preciso. Lê Code 128, EAN-13/8, UPC-A, QR, Data Matrix, Code 39 e ITF.

### 13.5 Temas

A configuração `ui.theme` (organização ou armazém) define cores, tipografia,
arredondamento e densidade; o esquema em `modules/ui.ts` exige contraste WCAG AA (4,5:1).
Os presets ficam em `apps/web/src/lib/themes.ts`: grafito (padrão),
bosque, océano, arena, noche, e os de nicho botica, glaciar, pasarela, taller,
obra e mercado. Para adicionar um: o preset em `themes.ts` e seu nome no
`enum` de `preset` de `themeSchema`.

Camada de temas (onda 6): todos os tokens (cores, tipografia, espaçamento,
raios, sombras e tamanhos mínimos) estão no bloco `:root` de
`apps/web/src/styles.css` e os componentes só usam `var(--...)`. Por cima vai
o **pacote de tema** (configuração `ui.theme_package`: variáveis livres e CSS
limitado), que é carregado sem recompilar e passa por `validarPaqueteTema`
(`src/core/theme-package.ts`, cópia exata em `apps/web/src/lib/themePackage.ts`;
CLI `pnpm tema:validar archivo.json`). Os tamanhos mínimos e o foco são
protegidos. Os testes e2e buscam papéis e nomes, não classes. Formato,
regras e prompt para uma IA: [manual de temas](../../../manuales/temas.md).

### 13.6 App desktop (opcional)

`apps/desktop` envolve a mesma PWA com Tauri 2 para Windows, macOS e Linux:
uma tela local pede uma vez o endereço do servidor e depois a janela
carrega a PWA a partir dele (interface, atualizações e sessão iguais às do
navegador). Adiciona inicialização com o sistema e instância única. As páginas
do servidor não têm acesso a funções nativas
(`src-tauri/capabilities/default.json`). Não é pacote do pnpm: é compilado com
`cargo tauri build` e precisa das bibliotecas de sistema de cada plataforma
(passos em [apps/desktop/README.md](../../../../apps/desktop/README.md)). Vantagens
em relação à PWA instalada (impressoras USB, portas seriais, inicialização) e custos
(assinatura de código, instaladores por plataforma) no
[ADR 0009, parte 2](../../../adr/0009-rust-rutas-calientes.md#parte-2-app-de-escritorio-con-tauri-2).

### 13.7 Acessibilidade

Meta: WCAG 2.2 AA. Preferências por pessoa em `lib/a11y.ts` (salvas com
`me.set_accessibility` em `wms.app_user.a11y_prefs`, migração 150), anúncios
com `aria-live` em `lib/announce.ts`, voz em `lib/voice.ts` e
`rf/VoiceAssist.tsx`, aviso de sessão em `components/SessionTimer.tsx` contra
`GET /api/auth/session` e `POST /api/auth/session/extend` (limite absoluto de
7 dias, auditado como `auth.session_extend`). O teste
`apps/e2e/tests/accesibilidad.spec.ts` roda o axe (`@axe-core/playwright`) e
falha com violações sérias ou críticas. Tudo em
[../accesibilidad.md](../../../manuales/accesibilidad.md).

### 13.8 Editor de fluxos: formato, validação e versões

A tela **Editor de fluxos** (`apps/web/src/pages/Disenador.tsx`) edita
os fluxos do coletor como diagrama. A lógica fica no servidor:

| Arquivo | O que tem |
|---|---|
| `modules/flow-design.ts` | Formato (`definitionSchema`), validação pura (`validateFlow`), diagrama (`buildGraph`, `toMermaid`), simulação pura (`rehearse`) e página de documentação (`flowDoc`) |
| `modules/flows.ts` | Comandos `flow.validate`, `flow.rehearse`, `flow.save_draft`, `flow.publish`, `flow.rollback`; consultas `view.flows`, `view.flow_versions`, `view.flow_doc`, `view.flow_catalog` e `view.rf_flows` (o que o coletor executa) |
| `modules/command-designs.ts` | Macros (`macro.*`, `view.macros`, `view.macro_versions`) e textos de comandos (`command_text.*`, `view.command_texts`) |
| `modules/design-store.ts` | Versões em `wms.design_version` (migração 260) |
| `docs/flujos-rf.ts` | Referência gerada e diagramas do manual do usuário |

```mermaid
flowchart TD
  A(["Definição do Editor"]) --> B["flow.validate<br/>validateFlow + comandos do registro"]
  B --> C{"Erros?"}
  C -->|sim| D["Problemas com passo e índice"]
  C -->|não| E["flow.save_draft<br/>versão nova (draft)"]
  E --> F["flow.publish<br/>revalida, retira a anterior,<br/>gera doc_md"]
  F --> G["view.rf_flows<br/>armazém → organização → fábrica + variante"]
  G --> H(["RfRunner e rf-engine<br/>(o mesmo motor do diagrama)"])
  F -.-> I["flow.rollback<br/>para uma versão ou para a de fábrica"]
```

**Formato de uma definição** (o que `wms.design_version.definition` guarda):

```json
{
  "title": "Mover a cuarentena", "icon": "🧪", "command": "inventory.move", "basadoEn": "move",
  "steps": [
    { "field": "fromLocationCode", "label": "Origen", "input": "scan" },
    { "field": "sku", "label": "Artículo", "input": "scan" },
    { "field": "qty", "label": "Cantidad", "input": "number", "validation": { "min": 1, "max": 500 } },
    { "field": "toLocationCode", "label": "Destino", "input": "scan" },
    { "field": "status", "label": "Estado", "input": "choice", "options": ["quarantine"], "hidden": true, "default": "quarantine", "optional": true }
  ],
  "done": "Movidas {qty} de {sku} a cuarentena.",
  "reglas": ["CUARENTENA-ZONA"],
  "escaneosQuitados": [{ "field": "...", "motivo": "por qué se quitó este escaneo" }],
  "oculto": false
}
```

Cada passo usa as mesmas propriedades que um passo de `BASE_FLOWS`
(`field`, `label`, `input`, `optional`, `options`, `optionLabels`, `expect`,
`prefill`, `default`, `hidden`, `confirmTwice`, `showIf`, `extra`, `confirm`,
`fill`) mais `validation` (`pattern`, `min`, `max`, `maxLength`, `message`), que
o coletor verifica com `checkValue` de `rf-engine.ts` antes de seguir. O que não
se desenha vem do fluxo de fábrica (`basadoEn` em fluxos novos `x_…`): de
onde saem as tarefas (`taskKind`, `taskSource`), o passo prévio (`setup`) e
se as linhas são agrupadas (`linesField`). A permissão do fluxo é a do comando.

**Validação** (`validateFlow`, com o nome fixo `flow.validate` porque o
chatbot também a usa). Devolve `{ ok, problemas[], mermaid, grafo, pasos, flujo }`;
cada problema traz `nivel` (`error` ou `aviso`), `codigo`, `mensaje`, `paso`
(campo) e `indice`:

| Código | O que verifica |
|---|---|
| `falta_obligatorio`, `obligatorio_saltable` | Cada campo obrigatório da entrada (JSON Schema do registro) é digitado ou tem valor. Os automáticos (`warehouseCode`, `taskId`, o id do passo prévio, as linhas) quem preenche é o coletor |
| `campo_desconocido`, `campo_automatico`, `paso_repetido` | O comando conhece o campo; ele não é digitado duas vezes |
| `tipo_distinto`, `opcion_invalida`, `sugerido_invalido` | Testa-se contra o esquema **zod** do comando (`safeParse` do campo com um valor do tipo do passo, cada opção e o valor sugerido) |
| `patron_invalido`, `rango_imposible`, `rango_mas_amplio`, `largo_mas_amplio` | A validação do passo não é impossível nem mais ampla que a do comando |
| `condicion_invalida`, `paso_inalcanzable`, `condicion_sin_efecto` | A condição `showIf` usa dados que existem e pode ser cumprida naquele ponto (um dado digitado depois nunca a cumpre) |
| `nodo_inalcanzable`, `ciclo_sin_salida` | Sobre o grafo de `buildGraph`: tudo é alcançável a partir do início e de tudo se chega a "Sair" (`graphReach`) |
| `escaneo_fisico`, `escaneo_quitado` | Uma leitura obrigatória do fluxo de fábrica não é removida, nem fica opcional, oculta ou com valor, sem `escaneosQuitados` com motivo (fica na auditoria) |
| `mas_pasos` | Percorre com `walk` os casos de `docs/rf-pasos.ts` desse fluxo e avisa se sobem telas, leituras ou toques de tecla (o teste `rf-pasos.test.ts` mede só os de fábrica; um desenho publicado não o quebra, por isso o aviso é dado aqui) |
| `regla_desconocida`, `regla_archivada`, `regla_inactiva`, `regla_no_corresponde`, `regla_dudosa` | As regras engatadas existem e seu ponto (`PROCESS_COMMANDS`, `location.validate` em comandos que movimentam, `task.assign` com tarefas) ocorre no comando |
| `version_nueva`, `titulo_repetido`, `variante_reemplazada`, `almacen_propio` | Colisões: alguém salvou outra versão (`baseVersion`), outro fluxo com o mesmo título no armazém, uma variante de `ui.rf_variants`, armazéns com desenho próprio |
| `comando_desconocido`, `comando_no_permitido`, `comando_sin_tarea`, `comando_sin_previo`, `comando_sin_lineas`, `flujo_desconocido`, `falta_base`, `formato` | O comando existe, não é de administração (`NOT_FROM_RF`) e recebe a tarefa, o id do passo prévio ou as linhas |

Engatar uma regra própria não muda quando ela roda: a regra já se aplica no seu
comando pelo seu alcance. O fluxo **declara** que depende dela; a validação
verifica se ela existe e se corresponde, e o diagrama a mostra.

**Simulação** (`flow.rehearse`): percorre a definição com `rehearse` (as mesmas
funções `isVisible` e `autoAnswer` do coletor), monta a entrada e testa
o comando com `bus.execute(..., { dryRun: true })` em sua própria transação,
que é desfeita.

**Versões** (`wms.design_version`, com RLS por organização, sem DELETE e um
gatilho que impede mudar a definição salva). Cada `save_draft` insere
uma versão; `publish` a revalida contra o registro e as regras atuais, pede
`aceptoAvisos` se houver avisos, retira a publicada e guarda `doc_md` (a página
de `flowDoc`); `rollback` com `toVersion` copia essa definição para uma versão
nova e a publica; sem `toVersion`, retira a publicada. No máximo uma publicada
por desenho e nível (índice único). `publish` e `rollback` pedem aprovação se
a configuração `flows.publish_requires_approval` estiver ativa. `version: "ultima"`
publica o último rascunho (é usado pela migração entre ambientes, seção
`disenos` de `entorno/secciones.ts`).

**Documentação que não fica defasada.** `pnpm docs:generate` escreve
`docs/referencia/flujos-rf.md` (os fluxos de fábrica, que são os publicados
por padrão) e, no manual do usuário, um diagrama por fluxo entre marcas
`<!-- rf-diagrama-…:inicio -->`. Os dois saem de `buildGraph`, que pergunta ao
motor do coletor como cada passo se comporta; `pnpm docs:check` falha se
alguém mudar um fluxo em `ui.ts` sem gerar de novo, e também se um fluxo novo
de fábrica não estiver em `FLOW_REGIONS` (`src/docs/flujos-rf.ts`). O que uma
organização publica na sua instalação é documentado ao publicar
(`view.flow_doc`).

**Macros** (`command-designs.ts`): `{ title, description, params[], steps[] }`;
cada passo `{ command, input }`, onde cada valor é literal, `{ "param": "x" }` ou
`{ "paso": 1, "campo": "lpnCode" }` (um passo anterior). `validateMacro` rejeita
comandos destrutivos, com aprovação (dentro de `ctx.call` ela seria pulada) ou de
administração, dados obrigatórios faltando, referências para a frente e
tipos que o zod do comando não aceita. `macro.run` chama cada passo com
`ctx.call` na mesma transação: verifica a permissão de cada comando para
quem a executa e, se um falhar, tudo é desfeito. Não há expressões nem código:
só se copiam valores.

**O que só pode ir em código.** Lógica nova (validar algo que não pode ser
expresso com uma regra própria, movimentar estoque de outra forma, um cálculo),
comandos novos, novos tipos de tarefa, novos tipos de passo ou de condição do
motor do coletor e botões de exceção novos do coletor
(`RF_EXCEPTION_BUTTONS` em `flow-design.ts` descreve os que existem em
`RfRunner.tsx`). Isso se faz com um comando novo (17.1), uma extensão na
camada `local` (3.3) ou um fluxo de fábrica novo (17.2). Pela tela nunca se
executa código arbitrário.

**Nomes e boas práticas.** Comandos `modulo.accion` em inglês e em
minúsculas (`inventory.relabel_bulk`); fluxos de fábrica com id curto em
inglês (`pick_cluster`); fluxos desenhados `x_` em espanhol (`x_recibir_frio`);
macros com verbo e objeto (`recibir_y_acomodar`). Uma mudança por versão, com
nota; desenhar e simular em test ou dev, publicar em um armazém piloto e levar
para produção com o pacote de configuração ([manual de ambientes](../../../manuales/ambientes.md)).

### 13.9 Editor de processos do sistema (onda 8)

A aba **Processos do sistema** do editor (`/disenador?vista=procesos`,
`apps/web/src/pages/DisenadorProcesos.tsx`) edita os processos completos, não
só as telas do coletor: Recebimento, Endereçamento, Inventário rotativo, Separação e
expedição, Ressuprimento, Devoluções, Transferências e Integrações e eventos. Um
processo é uma sequência de **etapas**; cada etapa usa comandos que já existem
no registro. Pela tela **não se programa**: a lógica continua em cada
módulo e o que se configura é quais etapas são usadas, em que ordem permitida,
quais opcionais estão ativas, que perfil as executa, condições (classe de
item, depositante, zona), se pedem aprovação, os disparadores
automáticos e quem lê cada evento.

| Arquivo | O que tem |
|---|---|
| `modules/process-design.ts` | Catálogo de fábrica (`PROCESSES`, tirado do código real de cada módulo), formato (`processDefinitionSchema`), validação pura (`validateProcess`), o que tem efeito real (`effectsOf`), diagrama (`toProcessMermaid`) e página (`processDoc`). `KNOWN_EVENTS` é a lista de eventos que o código emite (um teste a compara com os `ctx.emit` reais) |
| `modules/processes.ts` | Comandos `process.validate`, `process.save_draft`, `process.publish`, `process.rollback`; consultas `view.processes` e `view.process_versions`. Monta o contexto da validação com perfis, códigos, configurações salvas, regras próprias e webhooks |
| `modules/process-gates.ts` | O **efeito real**: `stageOn` e `triggerOn` leem a versão publicada (armazém → organização → fábrica) uma vez por transação |
| `wms.design_version` com `kind = 'process'` | As versões (a migração 270 amplia o `CHECK` da 260): mesmas regras que os fluxos (imutáveis, uma publicada por nível, sem DELETE, RLS) |
| `docs/procesos.ts` | `docs/referencia/procesos.md`, gerado com `pnpm docs:generate` |

**Formato de uma definição:**

```json
{
  "etapas": [
    { "id": "recibir", "nombre": "Recibir líneas", "comandos": ["receipt.receive_line", "receipt.receive_lpn", "receipt.receive_unknown", "receipt.refuse"], "activa": true, "rol": "operator" },
    { "id": "inspeccion_calidad", "nombre": "Inspección de calidad", "comandos": ["receipt.inspection_decide", "receipt.return_to_vendor"], "activa": true, "condiciones": { "clases": ["FARMA"] } },
    { "id": "x_revision_extra", "nombre": "Revisión de documentos", "comandos": ["receipt.resolve_discrepancy"], "activa": true, "obligatoria": false, "despuesDe": ["recibir"] }
  ],
  "disparadores": [{ "id": "acomodo_al_recibir", "activo": false }],
  "eventos": [{ "evento": "receipt.closed", "etapa": "cerrar", "consumidor": "ERP por webhook" }]
}
```

As etapas e os disparadores de fábrica são reconhecidos pelo seu `id`; neles não se
mudam os comandos, se são obrigatórios nem sua ordem mínima (`despuesDe` do
catálogo). As etapas e os disparadores novos levam id `x_…` e **só
documentam**.

**O que tem efeito real e o que só documenta.** Ao publicar, estes elementos
mudam a operação porque o código do módulo consulta a versão
publicada (`stageOn` ou `triggerOn`) antes de agir. Desligado ganha da
configuração; ligado, a configuração continua decidindo os detalhes como sempre:

| Processo | Elemento | É lido em | Ao desligá-lo |
|---|---|---|---|
| Recebimento | Etapa "Inspeção de qualidade" (aceita condição por classe e depositante) | `inbound-core.ts`, `qaPolicyFor` | Não se bloqueia por `inbound.qa_inspection` nem por fornecedor (o que foi bloqueado por temperatura, validade ou `receive_to_quarantine` continua bloqueado) |
| Recebimento | Disparador "Endereçamento pronto ao receber" | `inbound-core.ts`, `createPutawayTask` | As tarefas de endereçamento nascem paradas até `receipt.release_putaway` (como `inbound.putaway_release = manual`) |
| Endereçamento | Etapa "Levar para zona intermediária (dois passos)" (classe e depositante) | `inbound-core.ts`, `createPutawayTask` | Vai direto para o endereço final, mesmo que `inbound.putaway_two_step` esteja ativo |
| Inventário rotativo | Quatro disparadores por evento | `counts.ts`, `triggerCount` | Esse evento não cria contagens, mesmo que `count.event_triggers` o inclua (as pedidas à mão sim) |
| Separação e expedição | Etapa "Lacre ao fechar a carga" | `loads.ts`, `load.close` | Fecha-se sem lacre, mesmo que `load.require_seal` esteja ativo (um lacre digitado continua sendo verificado) |
| Separação e expedição | Disparador "Etiqueta ao fechar a caixa" | `devices-core.ts`, `printOnPackClose` | Não se imprime, mesmo que `devices.print_on_pack_close` esteja ativo |
| Devoluções | Etapa "Inspecionar" (classe e depositante) | `returns.ts`, `rma.receive_line` | O que chega bom e sem marcas volta direto para disponível |

Todo o resto (ordem, perfis, condições e aprovação de etapas sem efeito
real, etapas e disparadores novos, consumidores de eventos) **só
documenta**: fica no diagrama, em `doc_md` e no manual, e a tela o
marca como "Só documenta" em cada elemento. Para que algo novo tenha efeito, é
preciso programá-lo: adicionar o elemento ao catálogo com seu `cableado` e chamar
`stageOn`/`triggerOn` no ponto do módulo, com seu teste em
`test/procesos.test.ts`.

**Validação** (`validateProcess`; devolve `{ ok, problemas[], mermaid, efectos[] }`).
Os erros impedem salvar e publicar; os avisos são aceitos ao publicar
(`aceptoAvisos`):

| Código | Nível | O que verifica |
|---|---|---|
| `etapa_obligatoria` | erro | Uma etapa obrigatória removida ou desligada |
| `orden_imposible`, `ciclo`, `etapa_repetida` | erro | O que deve vir antes vem antes (por exemplo, expedir antes de separar); sem ciclos entre etapas novas nem etapas repetidas |
| `comando_no_existe`, `etapa_desconocida`, `comandos_fijos`, `obligatoria_fija`, `orden_fijo` | erro | Comandos reais do registro; as etapas de fábrica não são reescritas |
| `rol_no_existe`, `rol_sin_permiso` | erro | O perfil existe na organização e tem a permissão de cada comando da sua etapa (`hasPermission`) |
| `condicion_nunca`, `condicion_choca`, `condicion_sin_efecto` | erro | Códigos que existem, listas não vazias, classe e depositante com algum item em comum; uma etapa obrigatória não recebe condição; uma etapa com efeito real só aceita as condições que seu ponto do código sabe avaliar |
| `aprobacion_imposible` | erro | Marcar aprovação em uma etapa cujos comandos nunca a pedem |
| `disparador_duplicado`, `disparador_desconocido`, `disparador_sin_etapa`, `disparador_fijo` | erro | Sem disparadores repetidos (por id ou por etapa e pelo que criam); um ligado precisa da sua etapa ativa |
| `evento_desconocido`, `evento_repetido` | erro | O evento existe em `KNOWN_EVENTS` |
| `evento_sin_consumidor` | aviso | Ninguém o lê: nem webhook ativo inscrito nem consumidor anotado |
| `choque_ajuste` | erro | Um elemento com efeito real desligado enquanto uma configuração **salva** (não o valor padrão) o pede em algum nível que se aplica a esse armazém; a mensagem diz em qual |
| `condicion_limita_ajuste`, `control_apagado`, `regla_sin_efecto`, `version_nueva` | aviso | A condição deixa de fora parte do que a configuração pede; o que acontece ao desligar um controle; regras próprias ativas engatadas a comandos de uma etapa desligada; outra versão salva enquanto se editava |

Se alguém mudar uma configuração **depois** de publicar, vale o processo
publicado (desligado ganha) e a próxima revisão do processo o marca como
`choque_ajuste`.

**Versões, permissões e ambientes.** Igual aos fluxos: `process.edit`
salva rascunhos, `process.publish` publica e volta (com aprovação se
`flows.publish_requires_approval` estiver ativo), e só administração os
tem por padrão; supervisão vê (`view.processes`). Publicar emite o evento
`process.published` e guarda `doc_md`. Os processos publicados viajam na
seção `disenos` do pacote de configuração (`process.save_draft` +
`process.publish` com `version: "ultima"`).

**Chatbot.** Com uma mensagem que diz "proceso" (por exemplo, "en el proceso de
devoluciones apaga la etapa inspeccion") o modo *fluxo* usa `doProcess` de
`ai-chat.ts`: lê `view.processes` como dado, o modelo propõe a definição
completa, ela é validada com `process.validate` em simulação e só se propõe
`process.save_draft`, que a pessoa confirma. `process.publish` e
`process.rollback` nunca são propostos pelo chat (`proposableCommands` de
`ai.ts`). Os testes de cenários podem chamar `process.validate` como
qualquer comando permitido.

**Nomes fixos da tela** (usados pelos testes, pelas capturas e pelos
manuais): abas `Pistola (RF)` e `Procesos del sistema`; lista `Procesos`
(role `listbox`, uma opção por processo com seu nome); regiões `Diagrama del
proceso` e `Pasos del proceso` (botões `Agregar paso`, `↑ Subir`, `↓ Bajar`,
`Quitar`); botões `Revisar`, `Guardar borrador`, `Publicar` e `Regresar a una
versión`; região de estado `Revisión`. Teste: `apps/e2e/tests/disenador-procesos.spec.ts`.

### 13.10 Modo terminal: coletores VT100/VT220 sem navegador

Pacote `apps/terminal` (TypeScript, Node 22, roda com `tsx` como o
gateway). Serve os fluxos RF em modo texto por **SSH** (biblioteca `ssh2` do
npm, só JavaScript) e, se for ligado, por **telnet** (desligado de fábrica:
texto aberto). É mais um cliente do servidor: entra com
`POST /api/auth/login` (que devolve o token para clientes sem cookie), envia
`Authorization: Bearer` e usa `/api/queries/*` e `/api/commands/*` com chave
de idempotência. Não toca o banco nem pula validações.

```mermaid
flowchart TD
  subgraph Coletor
    E["Emulador VT100/VT220<br/>teclado e leitor"]
  end
  subgraph Terminal["apps/terminal"]
    SSH["servidor-ssh.ts / servidor-telnet.ts<br/>(transporte)"] --> C["conexion.ts<br/>teclas, inatividade, BEL"]
    C --> S["sesion.ts<br/>mesma lógica que RfRunner.tsx"]
    S --> M["rf-engine.ts do servidor<br/>(nextIndex, buildCommandInput…)"]
    C --> PT["pantalla.ts<br/>layout e redesenho mínimo"]
    S --> R["registro.ts<br/>uma sessão por pessoa, retomada"]
    S --> A["api.ts<br/>HTTP + Bearer + idempotência"]
  end
  E <-->|"bytes"| SSH
  A -->|"view.rf_flows, view.rf_scan,<br/>comandos"| W["Servidor do WMS"]
```

**Sem duplicar lógica.** O terminal importa o **mesmo arquivo**
`apps/server/src/modules/rf-engine.ts` (não uma cópia; a PWA usa sua cópia
idêntica `apps/web/src/rf/engine.ts`, verificada por `rf-pasos.test.ts`). Na
onda 8, foi movido para lá o que antes ficava dentro de `RfRunner.tsx` para montar o
comando: `buildCommandInput` (entrada do comando e dados da mensagem final),
`countLine` (linha de contagem), `doneMessage`, `choiceLabel` e `CHOICE_LABEL`.
`RfRunner.tsx` e `sesion.ts` chamam essas funções, então com os mesmos
dados enviam a mesma entrada. Os fluxos vêm de `view.rf_flows`: variantes
de Personalizar e fluxos publicados pelo Editor valem do mesmo jeito. O que
`sesion.ts` reproduz de `RfRunner.tsx` (e é preciso manter em paridade):

| Em RfRunner.tsx | Em sesion.ts | Observações |
|---|---|---|
| `accept`, `goFrom`, `finish`, `send` | `aceptar`, `goFrom`, `finish`, `enviar` | Mesma ordem: GS1, valor esperado, `checkValue`, digitação dupla, `needsItemInfo` |
| `lookupItem` (1,5 s de espera) | `lookupItem` | `view.rf_scan` com cache por código e recebimento |
| `take`, `release`, `afterTask` | `tomar`, `soltar`, `afterTask` | `chainNextTask` igual |
| Botões de exceção | `excepciones()` (F6) | `pick.short`, `putaway.report_full`, `putaway.pause`, `replenish.short`; são os de `RF_EXCEPTION_BUTTONS` de `flow-design.ts` |
| `ruleAsk` (dado de regra própria) | modo `regla` | Reenvia com `ruleData` |
| `ScanField`: leitura se 4+ teclas com menos de 35 ms em média | `tiempos` por letra | Decide `keyed` no recebimento e "só leitura" |

Se você adicionar um botão de exceção ou um passo especial ao coletor do
navegador, adicione-o também em `sesion.ts` e no teste de paridade.

**Tela (`pantalla.ts`).** `acomodar(vista, ancho, alto)` distribui título
(com o progresso à direita), corpo, mensagem (prioridade sobre o corpo),
entrada e rodapé em uma grade; nunca escreve a última coluna da última
linha (alguns terminais rolam a tela). `Pantalla.dibujar` compara
com o que já foi enviado e, para cada linha que mudou, envia só o trecho
diferente (`ESC[f;cH` + texto). Só VT100 básico: posicionar o cursor e
`ESC[2J`; sem cores nem ocultar o cursor. `aTexto` deixa ASCII imprimível (tira
acentos, troca símbolos) e elimina caracteres de controle que venham nos
dados (um código de barras não pode enviar sequências de escape ao coletor).

**Teclas (`teclas.ts`).** `LectorTeclas` monta teclas a partir de bytes que podem
chegar partidos: Enter (`CR`, `LF`, `CRLF`, `CR NUL`), Apagar (`DEL`, `BS`),
F1–F12 em três dialetos, setas e Ctrl-letra. O `GS` (0x1D) do GS1-128 é
conservado como dado. `mapaDeTeclas` lê `TERMINAL_TECLAS` e rejeita teclas
repetidas ou reservadas.

**Sessão e retomada.** A sessão vive no processo do serviço, não na
conexão: se a conexão cair, `registro.ts` a guarda por `TERMINAL_RETOMA_MIN`
e a entrega à próxima conexão que entrar com o mesmo usuário (o token
antigo é fechado com `/api/auth/logout`). Antes de enviar um comando, guarda-se
`pendiente` com sua chave; se a rede falhar (`fetch` lança), fica no modo
`reintentar` e o Enter envia a **mesma chave**: o barramento do servidor devolve o
resultado já guardado sem aplicar duas vezes (4.2). Se a sessão do servidor
expirar no meio de uma tarefa (401), ao entrar de novo a mesma pessoa continua de onde
estava; se entrar outra pessoa, ela não herda nada. As teclas de uma sessão são
atendidas em fila (`cola`), também se duas conexões a tocarem por um instante.

**Segurança.** SSH: chave de host ed25519 criada na primeira vez em um arquivo
com permissões 600 fora do repositório (`llaves-terminal/` no `.gitignore`, volume
no Docker) ou lida de `TERMINAL_SSH_LLAVE`; impressão digital `SHA256:` no log. Não
são aceitos `exec`, `sftp`, subsistemas nem encaminhamento de portas. `TERMINAL_SSH_CLAVE`
opcional (comparação em tempo constante). A senha do WMS não é guardada
nem exibida. Tentativas sem sucesso: 5 por conexão e `TERMINAL_INTENTOS_MAX` por
endereço do coletor a cada 15 minutos (`limite.ts`), além do bloqueio de
conta do servidor. Telnet só com `TERMINAL_TELNET=true`, com aviso no
log. Ao desligar (`SIGTERM`), as tarefas pegas são liberadas e as
sessões são fechadas.

**Velocidade.** `pnpm --filter @almacen/terminal bench` (`apps/terminal/bench/medir.ts`;
roda também no job de desempenho da CI). Mede a renderização por perfil e o
fluxo Mover completo por SSH contra o servidor real, comparado com o `fetch`
que o coletor do navegador faz. Na máquina de desenvolvimento (4 CPUs Xeon
2,1 GHz, Node 22, 23/12/2026, 150 voltas):

| Medida | p50 | p95 |
|---|---|---|
| Renderização de uma troca de passo, 20×16 | 0,014 ms | 0,024 ms |
| Renderização de tela completa, 80×24 | 0,017 ms | — |
| Terminal: tela sem servidor (escanear origem) | 0,7 ms | 1,0 ms |
| Terminal: tela com `view.rf_scan` (item) | 7,7 ms | 13,1 ms |
| Navegador: `fetch` de `view.rf_scan` | 7,5 ms | 12,2 ms |
| Terminal: tela com `inventory.move` (destino) | 11,7 ms | 16,6 ms |
| Navegador: `fetch` de `inventory.move` | 8,9 ms | 14,7 ms |

O que o terminal acrescenta a uma tela com comando: uns 3 ms (SSH, o
serviço e o desenho); a uma consulta, menos de 1 ms. Uma volta completa do
fluxo Mover são uns 340 bytes rumo ao coletor. Dado importante: sem
`setNoDelay` no socket SSH, o TCP junta pacotes pequenos e cada tela
demorava ~87 ms; por isso `servidor-ssh.ts` e `servidor-telnet.ts` o ativam.

**Testes** (`apps/terminal/test`, vitest com Postgres real, banco
`<TEST_DATABASE_NAME>_terminal`): tela (ASCII, perfis, redesenho, renderização
abaixo de 1 ms), teclas e configuração (telnet desligado de fábrica), fluxos por SSH
de 20×16 contra o servidor real (receber, endereçar, separar com regra própria
que pede dado, contar, mover e um fluxo publicado pelo Editor com
validações), paridade com o coletor do navegador (mesma entrada campo a
campo percorrendo o motor como `RfRunner.tsx`), retomada após queda, nova tentativa
com a mesma chave sem duplicar, uma pessoa por terminal, inatividade,
perfil 16×8 por usuário SSH, telnet com NAWS, ajuda paginada em 16×8 e o limite de tentativas por coletor. O pacote depende, em
desenvolvimento, de `@almacen/server` para que `pnpm -r test` rode seus testes
depois dos do servidor (eles não compartilham banco).

**O que ele não faz.** Não guarda a sessão em disco: se o serviço for reiniciado, a
pessoa entra de novo e começa a linha (o que já foi enviado está no servidor).
Não trabalha sem rede como a PWA (o coletor de terminal depende do serviço;
o serviço tenta de novo contra o WMS). As macros não são executadas em nenhum
coletor (ficam fora do coletor por design, `NOT_FROM_RF`). Todo o hardware
real (coletores, emuladores) está **testado só com simulador**.

## 14. Testes

| O quê | Onde | Como rodar |
|---|---|---|
| Servidor (unidade e integração contra Postgres real) | `apps/server/test/*.test.ts` | `pnpm test` (usa `TEST_ADMIN_DATABASE_URL` e `TEST_DATABASE_NAME`) |
| Ponta a ponta, 5 combinações | `apps/e2e/tests/` | `pnpm --filter @almacen/e2e e2e` ([apps/e2e/README.md](../../../../apps/e2e/README.md)) |
| Desempenho do plano | `src/cli/bench.ts` | `pnpm bench` (`BENCH_SCALE=0.1` para versão curta) |
| Velocidade de cada comando do coletor RF | `src/cli/bench-rf.ts`, orçamentos em `src/cli/presupuestos-rf.json` | `pnpm bench -- --rf` (só esta parte; também roda dentro de `pnpm bench`) |
| Escalas de operação | `src/cli/bench-escalas.ts` | `pnpm bench -- --escenario tienda\|plaza\|almacen` |
| Nichos (um dia de operação com exceções) | `test/nichos.test.ts` | incluído em `pnpm test` |
| Web (utilitários) | `apps/web/src/lib/*.test.ts` | `pnpm --filter @almacen/web test` |

- `test/helpers.ts` cria um banco limpo, migra, cria o papel `wms_app` sem
  `DELETE` e uma organização (`createTestEnv`). Traz `run`, `query`,
  `basicWarehouse`, `makeUser`, `otherOrg` e `ledgerMatchesBalances`. Uma única
  chamada a `createTestEnv` por arquivo; os arquivos rodam em série.
- Todo teste que toca algo sensível leva seu teste negativo de permissões.
- Playwright: `desktop-chromium`, `desktop-firefox`, `tablet-webkit` (iPad),
  `mobile-chromium` (Pixel 7) e `mobile-webkit` (iPhone 14), mais o projeto
  `setup` que carrega os dados.
- Bench: 10.000 movimentações simultâneas com saldos batendo, latência de um
  comando RF, onda de 2.000 linhas, 50.000 itens com 3% de erros,
  100.000 saldos em simulação e a velocidade de cada comando do coletor (veja
  [15.1](#151-desempenho-velocidade-do-coletor-rf)); sai com código 1 se
  um critério falhar.
- Escalas: loja (4.000 itens, p95 < 300 ms), shopping (50 lojistas, 20 ao
  mesmo tempo, p95 < 500 ms e zero linhas de outro lojista), armazém (50.000
  itens, 20.000 endereços, 50 operadores; telas < 1 s, onda grande
  < 60 s).

## 15. CI

`.github/workflows/ci.yml`, em cada push e PR. Nada entra em `main` no vermelho.

| Trabalho | O que verifica |
|---|---|
| `test` | `pnpm typecheck`, `pnpm lint`, documentação gerada (em `main`, `pnpm docs:check`; em branches, `pnpm docs:generate`, veja [15.3](#153-documentação-que-se-gera-sozinha)), `pnpm docs:lectura` (README por pacote, AGENTS.md, llms.txt e resumos, veja [docs/lectura.md](../../../lectura.md)), `pnpm docs:enlaces`, `pnpm docs:diagramas`, `pnpm test`, `pnpm build` |
| `e2e` | Playwright em Chromium, WebKit e Firefox, celular, tablet e desktop; sobe o relatório se falhar |
| `security` | `pnpm audit --prod --audit-level high`, gitleaks (segredos) e semgrep (TypeScript, Node, segredos, injeção de SQL) |
| `rendimiento` | `pnpm bench` com os tamanhos completos; a latência de RF só é informada (veja abaixo) |
| `respaldo` | Carrega a demo, `pg_dump`, restaura com `scripts/restaurar-respaldo.sh` em um banco novo e compara contagens |
| `instalacion` | `scripts/probar-instalacion.sh`: os passos de Docker do README, cronometrados (falha acima de 30 min) |
| `docker` | Constrói a imagem |

**Latência de RF na CI.** A meta do plano é uma mediana menor que 100 ms ao
mover estoque com 50 operadores ao mesmo tempo. O servidor gratuito do GitHub é
cerca de 3,5 vezes mais lento que um servidor real, então lá dá por volta de
200 ms. Por isso a CI roda o teste com `BENCH_LATENCIA_INFORMATIVA=1`: as
linhas de latência (a de mover e as de cada comando do coletor, veja 15.1)
são medidas e publicadas como "NO (informativa)" se não atingirem a meta, mas não barram a
entrada em `main`. As de correção (saldos batendo, sem erros, onda, simulações)
barram, sim. A meta é comprovada em uma máquina
parecida com a de produção (4 CPUs ou mais) com:

```bash
pnpm bench   # sem BENCH_LATENCIA_INFORMATIVA, todas as linhas contam
```

Em dezembro de 2026, em uma máquina de 4 CPUs, deu uma mediana de 71 a 86 ms.

**Rust ou menos viagens ao banco?** Em `native/` há um protótipo que compara
o `inventory.move` daquela época (12 idas e voltas ao banco) com o mesmo caso
comum escrito em Rust e com uma única chamada a uma função PL/pgSQL, com um
teste de paridade que exige que todos deixem o banco igual. Resultado: o que
pesa são as viagens, não a linguagem; com uma única viagem, Node e Rust ficam
dentro do ruído e o limite passa a ser a CPU do Postgres. Números e decisão
no [ADR 0009](../../../adr/0009-rust-rutas-calientes.md). A função já está
conectada ao servidor (migração 200, veja
[15.2](#152-caminho-rápido-de-mover-uma-chamada-ao-banco)); o protótipo
fica como evidência. Como repetir sua medição em
[native/README.md](../../../../native/README.md):

```bash
cd native/rust && cargo build --release && cd ../../apps/server
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

`.github/workflows/capturas.yml` tira as capturas dos manuais e as deixa
na branch `capturas` (veja [18](#18-capturas-para-os-manuais)).

### 15.1 Desempenho: velocidade do coletor RF

No galpão, o que mais se nota é quanto o coletor demora para responder depois de
cada leitura. `src/cli/bench-rf.ts` mede isso comando por comando, encadeando
um dia de trabalho em um armazém próprio (`R1`, 1.500 endereços de armazenagem,
400 de separação, 400 itens) com **50 operadores reais** (usuários com perfil
`operator`):

abrir recebimento → receber → próxima tarefa → endereçar → mover → montar
palete → mover palete completo → ressuprir → separar → abrir caixa → embalar →
fechar caixa → carregar no caminhão → contar.

De cada comando, publica:

- **Consultas** e **idas e voltas** ao banco (as consultas enviadas
  juntas sem esperar resposta contam como uma única ida e volta). Esse número
  não depende da máquina: serve para comparar antes e depois de uma mudança.
- **p50 e p95 em vazio** (um operador sozinho) e **com 50 ao mesmo tempo**.
- **CPU do Node** durante a carga (100% = um núcleo completo).

Como rodar:

```bash
pnpm --filter @almacen/server bench -- --rf                 # só esta parte
BENCH_RF_SALIDA=rf.json pnpm --filter @almacen/server bench -- --rf   # salva as medidas em JSON
BENCH_RF_VER=pick.confirm pnpm --filter @almacen/server bench -- --rf # imprime cada consulta de um comando, com seu tempo
```

**Orçamentos.** Estão em `src/cli/presupuestos-rf.json`: por padrão, p50 em
vazio ≤ 50 ms (p95 ≤ 100) e p50 com 50 ao mesmo tempo ≤ 100 ms (p95 ≤ 300). Dois
comandos têm orçamento próprio, com o porquê escrito no arquivo:
receber uma linha (calcula a sugestão de endereçamento; ≤ 250 ms com 50 ao mesmo tempo)
e montar palete (≤ 200 ms). Na CI essas linhas só informam; as de
correção (todos os comandos terminam bem e o livro-razão do estoque bate)
barram, sim.

**Medição de 23 de dezembro de 2026.** Máquina: 4 CPUs (Intel Xeon a
2,1 GHz), 16 GB, Linux, Postgres 16 na mesma máquina, Node 22; um único
processo de Node; outros processos compartilhavam a máquina. Média de duas
execuções em tamanho completo (40 amostras em vazio e 350 com 50 ao mesmo tempo por
comando). Tempos em milissegundos.

| Tela | Comando | Consultas | Idas e voltas | Vazio p50 | Vazio p95 | 50 ao mesmo tempo p50 | 50 ao mesmo tempo p95 | CPU do Node | Cumpre |
|---|---|---|---|---|---|---|---|---|---|
| Receber (abrir) | `receipt.open` | 15 | 11 | 3 | 4 | 43 | 65 | 118% | sim |
| Receber | `receipt.receive_line` | 39 | 25 | 21 | 26 | 216 | 265 | 70% | sim (orçamento próprio) |
| Próxima tarefa | `task.next` | 13 | 9 | 5 | 8 | 47 | 62 | 84% | sim |
| Endereçar | `putaway.confirm` | 26 | 14 | 6 | 8 | 69 | 91 | 111% | sim |
| Mover | `inventory.move` | 26 | 12 | 3 | 4 | 58 | 79 | 124% | sim |
| Montar palete | `lpn.build` | 42 | 24 | 16 | 25 | 154 | 184 | 76% | sim (orçamento próprio) |
| Mover palete completo | `lpn.move` | 32 | 17 | 6 | 9 | 84 | 109 | 98% | sim |
| Ressuprir | `replenish.confirm` | 26 | 14 | 4 | 6 | 68 | 103 | 114% | sim |
| Separar | `pick.confirm` | 34 | 20 | 9 | 12 | 124 | 158 | 99% | **não** (p50 124 com 50 ao mesmo tempo) |
| Embalar (abrir caixa) | `pack.open` | 11 | 7 | 3 | 4 | 27 | 40 | 95% | sim |
| Embalar | `pack.add` | 18 | 14 | 4 | 5 | 48 | 65 | 101% | sim |
| Embalar (fechar caixa) | `pack.close` | 21 | 12 | 8 | 14 | 65 | 86 | 89% | sim |
| Carregar caminhão | `load.scan` | 18 | 11 | 8 | 11 | 69 | 90 | 68% | sim |
| Contar | `count.submit` | 19 | 15 | 5 | 6 | 62 | 79 | 88% | sim |

Como ler:

- **Em vazio, todos cumprem com ampla margem** (o mais lento, receber, 21 ms).
- **Com 50 ao mesmo tempo, quem manda é a CPU.** O processo de Node chega a um núcleo
  completo (coluna CPU do Node) e o Postgres usa os outros três. Por isso
  separar fica em 124 ms. A próxima coisa a testar para 50 operadores ou mais é
  dar mais CPU: Postgres em outra máquina, ou duas instâncias do servidor atrás
  do proxy (as migrações já têm trava para isso). Nenhuma das duas
  foi medida ainda.
- As idas e voltas importam menos na mesma máquina (cada uma custa
  décimos de milissegundo) e muito mais com o banco em outra máquina (cada uma
  custa o que a rede demorar, de 0,5 a 2 ms em uma rede local).

**O que foi otimizado (dezembro de 2026)**, sem mudar regras nem mensagens:

| Comando | Consultas | Idas e voltas | 50 ao mesmo tempo p50 / p95 |
|---|---|---|---|
| `receipt.receive_line` | 116 → 39 | 104 → 25 | 358 / 415 → 216 / 265 |
| `pick.confirm` | 35 → 34 | 24 → 20 | 145 / 219 → 124 / 158 |
| `lpn.build` | 47 → 42 | 40 → 24 | 162 / 196 → 154 / 184 |
| `count.submit` | 29 → 19 | 26 → 15 | 77 / 97 → 62 / 79 |
| `load.scan` | 20 → 18 | 17 → 11 | 81 / 107 → 69 / 90 |
| `pack.close` | 23 → 21 | 20 → 12 | 73 / 90 → 65 / 86 |
| `lpn.move` | 33 → 32 | 21 → 17 | 87 / 107 → 84 / 109 |
| `pack.add` | 21 → 18 | 18 → 14 | 51 / 66 → 48 / 65 |

- **Configuração multinível por transação** (`core/config.ts`): os
  níveis de um item (item-armazém, classes, famílias, depositante) saem de
  uma consulta em vez de quatro, e os valores salvos são lidos por nível e
  não por chave: os gerais uma vez por comando e os de cada item ou
  endereço uma vez. Os comandos que mudam configurações, classes, famílias ou
  item-armazém chamam `forgetConfigCache(ctx.tx)`.
- **Leituras independentes juntas** (`Promise.all`) na sugestão de
  endereçamento, separação, LPN, fechamento de caixa, carga e peso esperado. Quando a
  ordem dos erros importa, usa-se `core/settle.ts`: cada leitura guarda seu
  erro e ele é lançado na ordem de sempre. Um `FOR UPDATE` sempre é enviado
  primeiro (`.execute()`), para que as leituras seguintes vejam a linha já
  bloqueada.
- **Uma vez por comando**: armazém (`warehouseForCommand`), item
  (`itemForCommand`) e o recebimento sem trava são lidos uma única vez, mesmo que
  o alcance, a aprovação e o handler os peçam.
- **Fechamento de onda sem fila**: antes, com menos de 500 tarefas abertas, cada
  separação bloqueava a onda e os 50 separadores faziam fila. Agora verifica-se
  de novo depois do commit (`core/after-commit.ts`): o último a confirmar
  já vê as tarefas dos demais e a fecha. Em simulação ou importação, a
  trava é mantida.
- As **regras próprias** são lidas na primeira ida e volta do comando (barramento).
- **Índices** (migração 160): separações recentes por armazém para a classe
  ABC do endereçamento, e configurações gerais por organização.

Para medir uma mudança: rodar `pnpm bench -- --rf` antes e depois na mesma
máquina, sem outros processos pesados, e comparar primeiro as colunas de
consultas e de idas e voltas (não dependem da máquina) e depois os tempos.

### 15.2 Caminho rápido de mover (uma chamada ao banco)

`inventory.move` é o comando mais usado no galpão. Desde a migração 200, o
caso comum (sem lote, série, bloqueios nem regras especiais) é registrado com
**uma única chamada** à função `wms.mover_rapido()`, dentro da mesma
transação do barramento. O barramento não muda: valida a entrada, verifica permissões,
armazém e usuário, abre o log com sua chave de idempotência e no final
o fecha.

```
bus (zod, permiso, almacén, bitácora)
  └─ handler de inventory.move (modules/inventory.ts)
       ├─ moverRapido() (core/mover-rapido.ts)
       │    1. revisa sin ir a la base: interruptor, ensayo, lote/serie/dueño
       │       escaneado, reglas de destino en código, reglas propias
       │    2. SELECT wms.mover_rapido(...)          ← 1 ida y vuelta
       │         ├─ caso común: escribe saldos, movimiento y evento
       │         └─ si no: {"normal": "<motivo>"} sin escribir nada
       └─ si el motivo dice "camino normal": applyMovement de siempre
```

- **Sempre o mesmo resultado.** Se algo sai do comum, a função não
  tenta imitá-lo: responde com o motivo e o handler segue por `applyMovement`,
  que dá o resultado ou a mensagem de erro de sempre. O mais complicado
  (temperatura, perigosos, peso, volume, medidas, porta-paletes, grupos, regras
  próprias, normas de segurança) vai sempre pelo caminho normal. A migração
  280 substituiu as funções da 200: uma única medida já conta como
  limite físico, qualquer endereço de porta-paletes também, e o motivo
  "normas de seguridad por ubicación" aparece quando a organização configurou
  alguma (seção 6.5).
- **Interruptor:** a configuração `inventory.move_fast_path` (organização ou
  armazém, ligada por padrão). Desligada, mover faz exatamente o de antes
  e não custa nenhuma consulta a mais. Para desligá-la em um armazém:

  ```bash
  # comando setting.set
  { "key": "inventory.move_fast_path", "scopeKind": "warehouse", "scopeCode": "CEDIS1", "value": false }
  ```
- **Testes que o protegem** (rodam com toda a suíte do servidor):
  - `test/mover-paridad.test.ts`: duas cópias idênticas do banco, uma com o
    caminho rápido desligado e outra ligado, com os mesmos passos (310
    movimentações comuns e mais de 50 casos especiais, um ou mais para cada motivo,
    incluindo os das normas de segurança da migração 280).
    Exige o mesmo resultado ou erro em cada passo, o caminho esperado e o
    banco idêntico no final (saldos, livro-razão, log, eventos, falhas e
    auditoria).
  - `test/mover-guardia.test.ts`: falha se alguém mudar uma validação de
    mover em TypeScript (`applyMovement`, `core/location-rules.ts`,
    `core/owner-scope.ts`, `core/custom-rules.ts`, `core/storage-groups.ts`,
    buscas do handler) sem revisá-la para o caminho rápido.

**Como adicionar ou mudar uma regra de mover** (o cabeçalho de
`src/core/mover-rapido-reglas.ts` explica com mais detalhe):

1. Faça a mudança em TypeScript, como sempre.
2. Rode `pnpm exec vitest run test/mover-guardia.test.ts`: ele diz qual
   função mudou e sua nova impressão digital.
3. Decida como o caminho rápido vai tratá-la. O mais simples e sempre
   correto é mandar esse caso para o caminho normal: em uma migração nova,
   substitua (`CREATE OR REPLACE`) `wms.mover_rapido_hechos` e
   `wms.mover_rapido_motivo`, copiando-as da migração mais nova que as
   tenha (hoje a 280), e adicione a
   condição com um motivo próprio. Se a regra não puder ocorrer ao mover (por
   exemplo, se só se aplicar ao receber), basta declará-la como `no_aplica`.
4. Declare-a em `REGLAS_MOVER` e copie a nova impressão digital em
   `FUNCIONES_VIGILADAS`.
5. Adicione um passo que a dispare em `test/mover-paridad.test.ts` e rode os
   dois testes.

**Medição de 23 de dezembro de 2026** (mesma máquina de 4 CPUs de antes,
compartilhada com outros processos; `pnpm bench` completo, primeiro com
`BENCH_CAMINO_RAPIDO=0` e logo depois ligado):

| Medida | Desligado (como antes) | Ligado |
|---|---|---|
| 10.000 movimentações com 50 ao mesmo tempo | 615 por segundo | 925 por segundo |
| Mediana / p95 de mover com 50 ao mesmo tempo | 78 / 111 ms | 51 / 77 ms |
| bench-rf: consultas / idas e voltas | 26 / 12 | 10 / 6 |
| bench-rf com 50 ao mesmo tempo p50 / p95 | 85 / 109 ms | 55 / 73 ms |
| bench-rf: CPU do Node com 50 ao mesmo tempo | 121% | 73% |
| bench-rf em vazio p50 / p95 | 7 / 10 ms | 9 / 12 ms |

A linha "em vazio" sai pior por causa de como mede: o pool de 60 conexões é usado
em rodízio e cada uma das 45 amostras cai em uma conexão onde a função
ainda não tinha rodado, que paga uma única vez para compilá-la e planejá-la (5 a 9 ms). Já
aquecido, um após o outro, mover demora de 3,5 a 4 ms contra 6 a 8 ms do caminho
normal. Para comparar na sua máquina:

```bash
BENCH_CAMINO_RAPIDO=0 pnpm --filter @almacen/server bench -- --rf   # desligado
pnpm --filter @almacen/server bench -- --rf                          # ligado
```

Detalhes, o porquê de cada decisão e o que poderia vir a seguir: [ADR 0009,
atualização](../../../adr/0009-rust-rutas-calientes.md#actualización-ola-6-se-conectó-la-función-sql-de-mover).

### 15.3 Documentação que se gera sozinha

**O que é gerado sozinho.** `pnpm docs:generate` (`apps/server/src/cli/docs.ts`)
escreve, a partir do código, `docs/MAPA.md`, `docs/openapi.json`, a pasta
`docs/referencia/` completa (uma página por módulo com cada comando e
consulta, sua entrada com tipos e exemplo, permissão, aprovação, se é
destrutivo e os erros que aparecem no seu código; o catálogo de configurações;
permissões e perfis padrão; tabelas e colunas com diagramas
entidade-relacionamento por área, lidas de um banco temporário recém-migrado; os
eventos da outbox e o contrato de equipamentos), `docs/CAMBIOS.md` (a partir das
mensagens de commit, agrupadas por dia) e a tabela de passos do coletor do
manual do usuário, mais `MAPA-DEL-REPO.md` e `llms.txt` na raiz (leitura
rápida, veja [docs/lectura.md](../../../lectura.md)). Tudo leva o aviso "não editar à mão" e o GitHub marca isso
como gerado (`.gitattributes`). A cada push em uma branch que não seja `main` nem
`capturas`, o fluxo `.github/workflows/docs.yml` gera tudo de novo e, se algo mudou,
faz o commit `docs: regenerada` nessa mesma branch (com o token do fluxo,
que não dispara outros fluxos, então não há ciclo); por isso, depois de um
push, faça `git pull` antes de continuar. Em `main` nada é escrito: o
trabalho `test` roda `pnpm docs:check`, que falha se algo ficou desatualizado, se
sobra uma página ou se um comando, consulta ou configuração não tem descrição (a
mensagem diz qual). A descrição de cada tabela sai do seu `COMMENT ON TABLE`
(migração 210); uma tabela nova leva o seu na mesma migração. Para
gerar na sua máquina, você precisa do Postgres (`TEST_ADMIN_DATABASE_URL` ou
`DOCS_ADMIN_DATABASE_URL`) e do histórico do git; se duas branches colidirem em um
arquivo gerado ao juntá-las, não resolva à mão: rode
`pnpm docs:generate` e suba o resultado.

**O que continua escrito à mão.** Os manuais (usuário, administração,
técnico, acessibilidade e equipamentos), os guias de `docs/procesos/`,
`integraciones.md`, `migracion.md`, os ADR, `AGENTS.md`, os README de cada pacote e os índices
explicam o porquê, o passo a passo e as decisões; isso não sai do código.
Quando uma mudança toca um fluxo, atualize o manual dele no mesmo commit e
use a referência gerada (ou o diff de `docs/referencia/` que a sua
mudança traz) para ver quais nomes, campos, permissões ou configurações mudaram.
`CAMBIOS.md` muda a cada commit, então o fluxo não sobe um commit só
por causa dele: ele é atualizado junto com a próxima mudança de documentação, e
`docs:check` aceita a versão feita antes do último commit que o tocou
(esse commit não pode listar a si mesmo).

## 16. Backup, restauração e operação

```mermaid
flowchart TD
  A(["pg_dump -Fc diário"]) --> B["respaldo-externo.sh: criptografa com age<br/>e sobe para o S3 com Object Lock"]
  P(["WAL arquivado: PITR"]) --> Q["restaurar-a-un-instante.sh"]
  B --> C["verificar-respaldo-externo.sh<br/>a partir de outra máquina"]
  C --> D["restaurar-respaldo.sh em um<br/>banco novo, nunca por cima"]
  Q --> E
  D --> E["pnpm check: cadeia, saldos<br/>e privilégio mínimo"]
  E --> F{"Tudo OK?"}
  F -->|sim| G(["Backup confiável"])
  F -->|não| H(["Não confie nessa cópia:<br/>OPERACION.md"])
```

Tudo o que é de produção (backups com o perfil `backup` do Docker Compose,
restaurar em um banco novo, atualizar, monitorar, rotacionar chaves e senhas
e se recuperar de um incidente) está em [docs/OPERACION.md](../../../OPERACION.md).
O essencial para quem mantém o código:

- `pg_dump -Fc` faz backup de tudo: dados, fila, outbox e auditoria.
- `scripts/restaurar-respaldo.sh <archivo> <base nueva>` nunca escreve sobre
  um banco existente e termina rodando `check`.
- As migrações rodam sozinhas ao iniciar (`MIGRATE_ON_START`, por padrão sim)
  com uma trava do Postgres para que duas instâncias não migrem ao mesmo tempo.
- Backup externo: `scripts/respaldo-externo.sh` (imagem `docker/backup/Dockerfile`,
  serviço `backup-externo`) criptografa com a chave pública do age e sobe para o S3 com
  Object Lock; `scripts/verificar-respaldo-externo.sh` baixa, descriptografa e
  restaura a partir de outra máquina. PITR: `docker-compose.pitr.yml` (arquivamento de
  WAL) e `scripts/restaurar-a-un-instante.sh`; `scripts/prueba-pitr.sh` é o
  teste de ponta a ponta que a CI roda (trabalho `pitr`).

### 16.1 Defesa se alguém invadir o servidor

```mermaid
flowchart TD
  A(["Atacante com a conexão do app"]) --> B{"O que ele tenta?"}
  B -->|DELETE, TRUNCATE, DROP,<br/>desativar gatilhos| C(["42501: sem privilégio"])
  B -->|muitas ações destrutivas<br/>com uma conta roubada| D(["Usuário congelado e alerta"])
  B -->|criptografar ou apagar o disco| E["Backup fora do servidor<br/>imutável e criptografado"]
  E --> F(["Restaurar a um instante<br/>antes do ataque"])
  B -->|reutilizar uma assinatura de integração| G(["Assinatura já usada: é rejeitada"])
```

O modelo de ameaças por nível de acesso está em [docs/seguridad.md](../../../seguridad.md).
Para quem mantém o código:

- **Privilégio mínimo no banco.** `db/migrate.ts` › `grantAppRole` deixa o
  papel do app (`APP_DB_ROLE`, por padrão `wms_app`) com `SELECT, INSERT,
  UPDATE` e nada mais: sem `DELETE`, `TRUNCATE`, `TRIGGER`, `REFERENCES` nem
  `CREATE` nos esquemas. Como não é dono de nenhuma tabela, não pode fazer `DROP`,
  `ALTER` nem desativar triggers. `core/privilegios-db.ts` verifica isso (é usado por
  `cli/check.ts` e `GET /api/doctor`) e `test/seguridad-ataques.test.ts` tenta
  cada ataque com a conexão do app e espera o erro `42501`.
- **Atividade anormal.** `core/anomalias.ts` define os limites (configurações
  `security.anomaly_*`), conta em `wms.command_log` e em `wms.security_event`
  (migração 170: entradas sem sucesso e exportações, só de acréscimo) e cria
  alerta + evento `security.anomaly`. Roda a cada minuto com `registerPeriodic`
  (`modules/security.ts`). Um comando novo que arquive ou mude permissões entra
  sozinho se seguir a convenção de nomes (`*.archive`, `user.*`, `role.*`,
  `apikey.*`, `setting.*`); se não, adicione-o a `COMMAND_PATTERNS`.
- **Integrações.** A assinatura HMAC é comparada com `safeEqual` (tempo
  constante), com janela de 5 minutos, e uma assinatura já usada não é aceita com
  outro `message_id` (`inbox_message.signature_sha256`, índice único).
- **MFA.** `security.mfa_required_roles` aceita `"*"` (qualquer um com todas
  as permissões); `me.mfa_begin` pede o código atual se já houver MFA.

### 16.2 Observabilidade

Logs, traces, rastreamento de erros e métricas, sem serviços
pagos obrigatórios: tudo funciona só com o app e o Postgres, e cada peça
externa (coletor OpenTelemetry, Prometheus, Grafana, Sentry ou GlitchTip) é
ligada com uma variável. O código fica em `apps/server/src/obs/`.

**O que havia antes e o que foi adicionado (onda 7).** Antes já existiam o log de
comandos (`wms.command_log`), as falhas (`wms.command_failure`), a auditoria
encadeada (`wms.audit_log`), os eventos de segurança (`wms.security_event`),
o log de equipamentos (`wms.device_journal`), as entregas de webhooks
(`wms.webhook_delivery`), `GET /api/doctor` e `pnpm check`. O que faltava:
os erros inesperados só saíam com `console.error` (sem formato nem
contexto), não havia um código para ligar a requisição ao seu comando, seus
eventos e seus trabalhos, os erros da web, do coletor e do gateway não
chegavam ao servidor, e não havia métricas.

```mermaid
flowchart LR
  W(["Web ou coletor"]) -->|"POST /api/commands/..."| M["observeHttp: abre o trace<br/>e responde x-trace-id"]
  M --> B["Barramento: passos medidos<br/>preparar, handler, commit"]
  B -->|"set_config wms.trace_id"| DB[("command_log, command_failure,<br/>outbox_event, job: trace_id")]
  DB --> K["Worker: o trabalho segue<br/>o mesmo trace"]
  B --> L["Log JSON<br/>(stdout)"]
  B --> E["error_group<br/>(se falhou)"]
  W -->|"erro do navegador<br/>POST /api/client-errors"| E
  G(["Gateway"]) -->|"POST /api/devices/errors"| E
  B --> R["Passos em memória<br/>(view.trace)"]
  R -.->|"se OTEL_EXPORTER_OTLP_ENDPOINT"| O(["Coletor OpenTelemetry"])
  E -.->|"se SENTRY_DSN"| S(["Sentry ou GlitchTip"])
  P(["Prometheus"]) -->|"GET /metrics"| X["metricas.ts"]
```

**Log JSON (`obs/log.ts`).** Uma linha JSON por ocorrência na saída
padrão (erros e avisos no stderr), pronta para Docker, systemd, Loki ou
CloudWatch. Campos: `time`, `level`, `msg`, `traceId` e, conforme a ocorrência,
`orgId`, `user` (id interno), `command`, `ms`, `result` e `code`. Ocorrências:
`comando` (uma por comando: os que dão certo em debug, os rejeitados em
info, as falhas em error), `comando_lento` (info, o que demorou
`LOG_SLOW_COMMAND_MS` ou mais, 500 por padrão), `consulta` (debug), `peticion`
(debug se deu certo, info se foi rejeição, error se foi falha), `trabajo`,
`error_inesperado`, `worker_fallo`. Por que os que dão certo vão em debug:
uma linha para cada leitura de cada coletor custou ao servidor até 14% com
50 operadores ao mesmo tempo (medido com `pnpm bench --rf`); as métricas contam
todos, sim. As entradas dos comandos **não** são
registradas (podem trazer dados de clientes). Tudo passa por `redact()`: oculta
campos com nome sensível (senha, token, cookie, e-mail, telefone,
endereço, cartão…) e, dentro dos textos, tokens `Bearer`, chaves `aa_`,
tokens de equipamento `aad_`, chaves `sk-`, e-mails e senhas em URLs.
Variáveis: `LOG_LEVEL` (`debug`, `info`, `warn`, `error`, `silent`; por
padrão `info`, nos testes `silent`) e `LOG_FORMAT` (`json` ou `texto`).

**Traces (`obs/trace.ts`).** Cada requisição HTTP tem um código de rastreamento de
32 caracteres hexadecimais (formato W3C) que viaja em `AsyncLocalStorage`:

- É devolvido no cabeçalho `x-trace-id` de **toda** resposta e no
  corpo dos erros (`error.traceId`). A web o mostra como
  "Código de rastreamento: 4f3a9c1e" (os 8 primeiros; o completo é copiado ao
  tocá-lo), e o coletor o coloca embaixo do erro sem que a voz o leia.
- Se quem chama envia `traceparent` (W3C) ou um `x-trace-id` válido, esse
  trace continua; um valor estranho é ignorado.
- O barramento fixa `wms.trace_id` na mesma consulta que fixa a organização (não
  custa outra viagem ao banco). As colunas `trace_id` de `command_log`,
  `command_failure`, `outbox_event` e `job` o pegam sozinhas com seu `DEFAULT`
  (migração 240), incluindo a função SQL do caminho rápido de mover.
- O worker roda cada trabalho dentro do trace que vem em `job.trace_id`; as
  entregas de webhooks herdam o do evento e enviam `traceparent` e
  `x-trace-id` para o sistema que recebe.
- Passos medidos (spans): a requisição, `comando <nombre>`, `preparar` (validar,
  permissões, log), `handler <nombre>`, `subcomando <nombre>` (`ctx.call`),
  `commit`, `después del commit`, `consulta <nombre>` e `trabajo <tipo>`. Os
  últimos `TRACE_BUFFER_SIZE` traces (1000) ficam guardados em memória para
  `view.trace`. Com `OTEL_EXPORTER_OTLP_ENDPOINT`, além disso, são enviados em lotes a
  um coletor por OTLP/HTTP com JSON (`obs/otlp.ts`, sem pacotes do
  OpenTelemetry; também `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`,
  `OTEL_EXPORTER_OTLP_HEADERS` e `OTEL_SERVICE_NAME`). Se o coletor não
  responder, os lotes são descartados sem travar ninguém.

**Rastreamento de erros (`obs/errores.ts`, tabela `wms.error_group`).** Cada erro
é agrupado pela sua impressão digital: origem, código, lugar (comando, tela ou equipamento),
mensagem sem números, ids nem textos entre aspas, e a primeira linha da
pilha sem número de linha nem o hash dos arquivos da web. O grupo guarda
contagem, primeira e última vez, os últimos 5 códigos de rastreamento, o último
usuário e a versão. Níveis: `error` (falhas: 500, exceção na web,
equipamento fora do ar, trabalho esgotado) e `aviso` (rejeições de negócio de um comando:
sem saldo, sem permissão, dado inválido). Origens:

| Origem | Quem envia |
|---|---|
| `servidor` | O barramento (`obs/comandos.ts`) para cada comando com falha; `app.onError` para falhas fora de um comando; os trabalhos depois do commit |
| `worker` | Um trabalho na sua última tentativa; uma parte do worker que falha (no máximo uma a cada 5 minutos) |
| `web`, `pistola` | `apps/web/src/lib/errores.ts`: erros não capturados do navegador e falhas 500 da API, por `POST /api/client-errors` (só com sessão, `CLIENT_ERROR_RATE_PER_MINUTE` por IP, 30 por padrão, 16 KB no máximo, rota sem `?consulta`) |
| `gateway` | `apps/gateway`: cada `ERROR` do log, por `POST /api/devices/errors` com o token do equipamento (a mesma mensagem uma vez por minuto, 30 por minuto) |

A escrita nunca trava o usuário: vai sem esperar e uma rajada do mesmo
erro é somada em uma única escrita. Mensagem e pilha são limpas com
`redactText` antes de serem salvas. Se um grupo resolvido voltar a acontecer, ele é
reaberto sozinho. Opcional: com `SENTRY_DSN` (Sentry ou GlitchTip, que é livre e
usa o mesmo formato), os de nível `error` também são enviados para lá, no máximo um
por impressão digital por minuto, só com ids internos.

Consultas e comando (`modules/observabilidad.ts`; permissões `support.view` e
`support.resolve`, perfil padrão `support` "Suporte técnico"; as mensagens
técnicas não são abertas a `view.*` de propósito):

- `view.errors` ({ level, source, search, includeResolved, sinceHours, limit })
  → grupos com `trace_id`, `where`, `username`, `message`, `count`,
  `first_seen_at`, `last_seen_at`. Os erros sem organização só são vistos por
  quem tem `*`.
- `view.trace` ({ traceId }, completo ou seus 8 primeiros caracteres) →
  `commands`, `failures`, `events`, `jobs`, `errors` e `steps` (nome, início
  e duração em ms). Os passos em memória só são mostrados se o banco confirmar
  que o código é dessa organização.
- `error.resolve` ({ fingerprint, note }).

**Métricas (`obs/metricas.ts`, `GET /metrics`).** Formato de texto do
Prometheus, sem pacotes. Com `METRICS_TOKEN`, exige `Authorization: Bearer`;
sem token, só responde ao mesmo computador ou a um IP privado que não venha
por um proxy (`METRICS_ENABLED=false` desliga). Em produção, `GET
/api/doctor` avisa se falta o token. Métricas:

| Métrica | O que mede |
|---|---|
| `wms_command_duration_seconds{command,result}` | Histograma por comando (1 ms a 10 s); `result` = ok, error, replayed, dry_run, pending_approval |
| `wms_command_errors_total{command,code}` | Comandos com falha por código |
| `wms_query_duration_seconds{query,result}` | Histograma das consultas |
| `wms_http_requests_total{method,status}` | Requisições por classe (2xx, 4xx, 5xx) |
| `wms_errors_total{source,level}` | Erros rastreados por origem |
| `wms_outbox_pending`, `wms_outbox_oldest_seconds` | Fila da outbox e idade do evento mais antigo |
| `wms_jobs{status}`, `wms_jobs_finished_total{kind,result}` | Trabalhos na fila ou rodando, e concluídos |
| `wms_worker_runs_total{loop,result}`, `wms_worker_last_ok_timestamp_seconds{loop}` | Voltas do worker e a última bem-sucedida de cada parte |
| `wms_error_groups_open`, `wms_database_up` | Erros sem resolver em 24 h e se o banco responde |
| `process_resident_memory_bytes`, `process_uptime_seconds`, `nodejs_eventloop_delay_p99_seconds` | Memória, tempo no ar e atraso do event loop |

Um nome de comando ou consulta que não existe é contado como `desconocido`
para que ninguém crie séries inventadas. Nenhum rótulo leva dados de
pessoas.

**Perfil `observabilidad` do Docker Compose** (desligado por padrão):
`docker compose --profile observabilidad up -d` sobe um coletor
OpenTelemetry (`docker/observabilidad/otel-collector.yaml`), o Jaeger para ver
os traces, o Prometheus (`prometheus.yml`, lê `app:8080/metrics`) e o Grafana com
o painel "almacen-abierto" já carregado (comandos por minuto, latência p95 por
comando, erros por código e por origem, outbox, trabalhos, worker e atraso
do servidor). Defina `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`
e `GRAFANA_ADMIN_PASSWORD` no `.env`. As portas (3000, 9090, 16686) só
escutam em `127.0.0.1`. As imagens vão com versão fixa; as deste perfil
não são testadas na CI.

**Custo na velocidade.** Um comando que dá certo não faz nenhuma viagem a
mais ao banco: o código vai na consulta que já fixava a organização. Somam-se
alguns passos em memória e a soma no histograma; a linha de
log só é montada no nível debug ou se o comando foi lento. Um comando que
falha faz uma escrita a mais em `error_group`, sem esperar por ela. Medido com
`pnpm bench --rf` (14 comandos do coletor, mesmo computador, onda 7): as
mesmas consultas e as mesmas idas e voltas de antes nos 14 comandos, e
a latência entre 3 e 5% acima nas execuções mais parecidas (por exemplo,
`inventory.move` em vazio 12,1 contra 10,6 a 12,1 ms, com 50 ao mesmo tempo p50 67
contra 60 a 65 ms), dentro do ruído dessa máquina, que entre duas execuções
sem mudanças variou até 15%. Com a linha por comando no nível info, o custo
subia para 7 a 14% com 50 ao mesmo tempo: por isso ela vai em debug.

**Para quem adiciona código.** Use `logger` de `obs/log.ts`, nunca
`console.log` no servidor; meça um passo com `span('nombre', attrs, fn)`; um
erro que o suporte deve ver vai com `trackError(sql, {...})`. Os testes
estão em `apps/server/test/observabilidad.test.ts`.

### 16.3 Assistente de IA: lista permitida, confirmação e bloqueios

O assistente (chatbot) é mais uma porta para o sistema, então tem suas
próprias travas além das do barramento. Detalhes para usuários e tabela por
perfil no [manual do chatbot](../../../manuales/chatbot.md#seguridad-qué-puede-y-qué-no-por-rol).

- **Lista permitida, não lista de bloqueados.** `apps/server/src/modules/ai-seguridad.ts`
  declara `CHAT_COMMANDS` (cada comando com seu uso: `propone`, `ensayo` ou
  `interno`), `SCENARIO_COMMANDS` (só para planos de cenários, que são
  desfeitos) e `CHAT_QUERIES`. `NUNCA` é uma segunda rede (prefixos como
  `user.`, `role.`, `setting.`, `import.`, `safety_exception.`, `device.`,
  `flow.publish`) que ganha de tudo. `revisarComando(services, nombre, uso)`
  também rejeita o que é destrutivo e o que devolve segredos. Um comando novo
  não entra no chat até que alguém o adicione à lista; o teste
  `test/chatbot-seguridad.test.ts` verifica se a lista não colide com `NUNCA`.
- **Usuário real.** Toda leitura é `runQuery(sql, registry, actor, …)` e
  toda execução é `bus.execute(actor, …)` ou uma simulação com `dryRun`, sempre
  com o ator da pessoa (permissões, alcance, RLS por organização e
  depositante, aprovações). Só atores `kind = 'user'` usam o chat.
- **Confirmação.** `saveProposal` guarda em `wms.ai_chat_log.proposal` o
  hash SHA-256 de um token aleatório de 32 bytes (`tokenHash`), o hash
  do conteúdo (`contentHash` de organização, pessoa, comando e entrada
  com chaves ordenadas) e `expiresAt`. A tela recebe o token uma vez.
  `confirmProposal` aceita só `{ proposalId, token, confirmText }`
  (`.strict()`) e verifica dono, token (`timingSafeEqual`), hash, lista
  permitida, simulação, vencimento e uso anterior sob
  `pg_advisory_xact_lock(hashtextextended('chat:<id>', 0))`. Os planos de
  cenários seguem as mesmas regras (`runScenarioPlan`).
- **Dados como dados.** `asData()` envolve o que foi lido em `<datos>` e escapa
  `<`; o passo que propõe comandos não recebe dados do banco. Também
  `explainErrorAi` e `suggestMappingAi` envolvem o erro e as colunas que
  vêm de fora.
- **Limites.** `conTopes()` limita cada turno a 4 chamadas ao modelo, 100.000
  caracteres de entrada e 60.000 de resposta. Cotas por pessoa (minuto e
  dia) e por organização em `checkLimits`; mensagem de no máximo 8.000 caracteres.
  As rotas `/api/ai/*` passam por `guardedAi` com as mesmas regras.
- **Segredos.** `sinSecretos()` tira o valor de qualquer variável de
  ambiente cujo nome pareça segredo (`KEY`, `SECRET`, `TOKEN`,
  `PASSWORD`…) e o que `redactText()` de `obs/log.ts` reconhece; aplica-se a
  respostas, erros e a cada linha do log (menos `proposal`, que é
  o que será executado e é protegido pelo seu hash).
- **Log.** Cada bloqueio é uma linha `kind = 'bloqueo'` (migração 300)
  com `result.motivo` e `result.detalle`. Para revisar tentativas:
  `view.ai_chat_log` com `{ "kind": "bloqueo" }`.

Para que o assistente possa propor um comando novo: adicione-o a
`CHAT_COMMANDS` com seu uso e o motivo de ser seguro (um registro, pode
ser revertido, a pessoa o confirma), adicione um caso a
`test/chatbot-seguridad.test.ts` e a linha à tabela do manual do chatbot.

## 17. Receitas: como adicionar coisas

Antes de qualquer receita: código simples e comentado em espanhol, nomes em
inglês, SQL sempre com templates `sql\`…\``, nada de `DELETE` e um teste
por comando. Se for uma personalização do seu armazém e não algo para todos,
faça em `src/local/`.

### 17.1 Um comando

```mermaid
flowchart LR
  A(["r.command em src/modules"]) --> B["Esquema zod, scope,<br/>needsApproval, destructive"]
  B --> C["Permissão no perfil"]
  C --> D["Teste: caminho feliz, exceções<br/>e permissões negativas"]
  D --> E["pnpm docs:generate"]
  E --> F{"CI verde?"}
  F -->|não| D
  F -->|sim| G(["Pronto para juntar"])
```

1. Escolha o módulo (`src/modules/<proceso>.ts`) ou crie um com
   `registerX(r)` e adicione-o a `coreModules` em `modules/index.ts`.
2. Declare o comando com `r.command({...})` como em 3.2. Se ele movimenta estoque,
   use `applyMovement`; se lê uma regra configurável, `resolveSetting`.
3. Se for sensível, `needsApproval` e/ou `destructive: true`.
4. Adicione a permissão ao perfil correspondente (os perfis base estão em
   `modules/security.ts`; `admin` tem `*`).
5. Teste em `apps/server/test/<proceso>.test.ts`: o caminho feliz, cada
   exceção e o teste negativo de permissões.
6. `pnpm docs:generate` atualiza o MAPA.md e o openapi.json (a CI exige).
7. O assistente de IA **não** o vê até que você o adicione à lista permitida dele
   (veja [16.3](#163-assistente-de-ia-lista-permitida-confirmação-e-bloqueios)).

Exemplo pequeno: bloquear todo o estoque de um lote por um alerta de
temperatura de câmara (veja o [manual de cadeia fria](frio.md) para o caso
completo).

```ts
r.command({
  name: 'camera.excursion_hold',
  description: 'Retiene los lotes de una cámara por una excursión de temperatura, con motivo.',
  input: z.object({ warehouseCode: code, zoneCode: code, reason: z.string().min(5).max(300) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    // Busca os lotes com saldo na zona e os bloqueia com o comando do núcleo.
    const lots = await ctx.tx<{ sku: string; lot_code: string }[]>`
      SELECT DISTINCT it.sku, l.lot_code
      FROM wms.inventory_balance b JOIN wms.location loc ON loc.id = b.location_id
      JOIN wms.zone z ON z.id = loc.zone_id JOIN wms.item it ON it.id = b.item_id JOIN wms.lot l ON l.id = b.lot_id
      WHERE b.org_id = ${ctx.orgId} AND z.code = ${i.zoneCode} AND b.qty > 0`;
    for (const l of lots) await ctx.call('lot.hold', { sku: l.sku, lotCode: l.lot_code, reason: i.reason, reasonCode: 'TEMPERATURA' });
    await ctx.emit('camera.excursion', { zone: i.zoneCode, lots: lots.length });
    return { held: lots.length };
  },
});
```

(É um exemplo de documentação: confira os nomes de tabelas e colunas nas
migrações antes de copiá-lo.)

### 17.2 Um fluxo RF

```mermaid
flowchart LR
  A(["Objeto em BASE_FLOWS"]) --> B["taskKind, expect, setup e done"]
  B --> C["Casos em rf-pasos.ts e orçamento"]
  C --> D["pnpm docs:generate:<br/>tabela do manual"]
  D --> E["Testes ui e e2e se for crítico"]
  E --> F(["Pronto"])
  A -.->|só mudar um existente| G(["Variante em Personalizar, sem código"])
```

1. Adicione um objeto a `BASE_FLOWS` em `modules/ui.ts`. O `id` é único, o
   `command` deve existir e cada `field` deve ser um campo da sua entrada.
   Exemplo: o fluxo `move` real:

   ```ts
   {
     id: 'move', title: 'Mover', icon: '↔️', command: 'inventory.move', permission: 'inventory.move', repeat: true,
     steps: [
       { field: 'fromLocationCode', label: 'Escanea la ubicación origen', input: 'scan' },
       { field: 'sku', label: 'Escanea el artículo', input: 'scan' },
       { field: 'lotCode', label: 'Lote', input: 'scan', optional: true, showIf: 'item.lot' },
       { field: 'qty', label: 'Cantidad', input: 'number' },
       { field: 'toLocationCode', label: 'Escanea la ubicación destino', input: 'scan' },
     ],
     done: 'Movidas {result.qty|qty} pzas de {sku}[ lote {lotCode}] de {fromLocationCode} a {toLocationCode}.',
   },
   ```
2. Se ele trabalha com tarefas, `taskKind` (`pick`, `putaway`, `count`, `replenish`,
   `yard_move`) e `expect`/`prefill` para guiar a leitura com a tarefa; se
   abre algo antes (um recebimento), `setup`.
3. Dê a ele uma mensagem `done` (o que foi feito) e marque os passos opcionais que nem
   sempre se aplicam com `showIf` ou `extra` (só passos opcionais; o teste
   verifica).
4. Adicione seus casos a `src/docs/rf-pasos.ts` e seu orçamento em
   `test/rf-pasos.test.ts`; rode `pnpm docs:generate` para a tabela do manual.
   Teste em `test/ui.test.ts` que o fluxo existe e que seus campos são do
   comando; e, se for crítico, um percurso em `apps/e2e/tests/`.
5. Se você só quer mudar um fluxo existente para o seu armazém, não mexa no
   código: use o **Editor de fluxos** (13.8), uma variante em
   **Personalizar** (`ui.rf_variants`) ou os atalhos (`ui.rf_speed`).
6. Adicione o fluxo a `FLOW_REGIONS` em `src/docs/flujos-rf.ts` (e a marca
   `<!-- rf-diagrama-…:inicio -->` na seção dele do manual do usuário) para que
   seu diagrama seja gerado; `pnpm docs:check` exige isso.

### 17.3 Uma configuração

```mermaid
flowchart LR
  A(["defineSetting: key, default,<br/>schema e scopes"]) --> B["resolveSetting no handler"]
  B --> C["Aparece em Configurações e /api/meta"]
  C --> D{"Muda o comportamento atual?"}
  D -->|sim| E(["Anotar em DECISIONES.md"])
  D -->|não| F(["Pronto"])
```

```ts
export const MI_AJUSTE = defineSetting({
  key: 'outbound.max_lines_per_tote',
  label: 'Líneas máximas por tote',
  description: 'Cuántas líneas caben en un tote al surtir a carrito. Vacío = sin límite.',
  default: null as number | null,
  schema: z.number().int().min(1).max(200).nullable() as never,
  scopes: ['org', 'warehouse', 'zone'],
});
// No handler:
const max = (await resolveSetting<number | null>(ctx.tx, ctx.orgId, MI_AJUSTE.key, { warehouseId, zoneId })).value;
```

A configuração aparece sozinha em **Configurações** e em `GET /api/meta`. Escolha `scopes` com
cuidado: são os níveis em que as pessoas poderão fixá-la. Se o valor padrão
mudar o comportamento atual, anote isso em [DECISIONES.md](../../../DECISIONES.md).

### 17.4 Uma regra em código

```mermaid
flowchart LR
  A(["src/local/mi-regla.ts com<br/>registerCodeRule"]) --> B["loadLocalModules"]
  B --> C["evaluate devolve ações<br/>do catálogo ou null"]
  C --> D{"Lança erro?"}
  D -->|sim| E["onError: ignore ou block"]
  D -->|não| F(["Roda depois do núcleo"])
```

1. Crie `src/local/mi-regla.ts` com um `ModuleRegistrar` que chame
   `registerCodeRule` (copie `src/local/ejemplo-regla.ts`, que primeiro chama
   `unregisterCodeRule` para poder ser recarregado).
2. Adicione-o a `loadLocalModules()` em `src/local/index.ts`.
3. Leia campos com `get('item.sku')`, `get('location.contents.skus')` etc.
   (os mesmos de `view.rule_catalog`). `db` é só para leitura.
4. Devolva ações do catálogo (`block`, `warn`, `require_approval`,
   `require_field`, `prefer_locations`…) ou `null`.
5. Ponha `onError: 'ignore'` se preferir que uma falha não pare a operação.
6. Teste como em `test/reglas-propias.test.ts`, "regla en código".

A regra aparece em **Regras próprias** como somente leitura, com seu log.

### 17.5 Uma migração

```mermaid
flowchart LR
  A(["NNN_nombre.sql novo"]) --> B["org_id, protect_table, RLS<br/>e forbid_update se não muda"]
  B --> C["pnpm db:migrate e testes"]
  C --> D(["wms_app recebe permissões<br/>sem exclusão"])
  A -.->|editar uma já aplicada| X(["Nunca: crie outra"])
```

1. Arquivo novo `apps/server/src/db/migrations/NNN_nombre.sql` com o número
   seguinte (hoje a última é `130_administracion.sql`). **Nunca** edite uma
   migração já aplicada: crie outra.
2. Cada tabela nova: `org_id uuid NOT NULL REFERENCES wms.organization(id)`,
   `SELECT wms.protect_table('wms.x'::regclass);`, RLS com `org_isolation`
   (6.1) e, se guardar depositante, a política de depositante de `090_owner_rls.sql`. Se for
   um registro que não deve mudar, `CREATE TRIGGER immutable BEFORE UPDATE …
   EXECUTE FUNCTION wms.forbid_update();`.
3. Para ampliar um `CHECK` compartilhado (estados, tipos de movimentação, tipos de
   tarefa), use `SELECT wms.extend_in_check('wms.tabla'::regclass, 'columna',
   ARRAY['nuevo']);` (migração 080): conserva o que outras adicionaram.
4. Rode `pnpm db:migrate` e os testes; `wms_app` recebe permissões sem
   exclusão ao terminar a migração.

```sql
-- 140_lecturas_camara.sql: leituras de temperatura das câmaras (exemplo)
CREATE TABLE wms.camera_reading (
  id          bigserial PRIMARY KEY,
  org_id      uuid NOT NULL REFERENCES wms.organization(id),
  zone_id     uuid NOT NULL REFERENCES wms.zone(id),
  read_at     timestamptz NOT NULL,
  celsius     numeric NOT NULL,
  sensor_code text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
SELECT wms.protect_table('wms.camera_reading'::regclass);
CREATE TRIGGER immutable BEFORE UPDATE ON wms.camera_reading FOR EACH ROW EXECUTE FUNCTION wms.forbid_update();
ALTER TABLE wms.camera_reading ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.camera_reading
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
CREATE INDEX camera_reading_zone_time ON wms.camera_reading (zone_id, read_at DESC);
```

### 17.6 Uma tela

```mermaid
flowchart LR
  A(["pages/MiPantalla.tsx"]) --> B["useSession, useQuery para ler<br/>e command para escrever"]
  B --> C["PageHead, DataTable e ResultNotice"]
  C --> D["Rota e menu com permissão em App.tsx"]
  D --> E["Rota em RUTAS de pantallas.spec.ts"]
  E --> F(["Testada no celular, tablet<br/>e desktop"])
```

1. `apps/web/src/pages/MiPantalla.tsx`. Use `useSession()` (armazém escolhido e
   `can(permiso)`), `useQuery(nombre, entrada, habilitado)` para ler e
   `command(nombre, entrada)` para escrever; mostre o resultado com
   `ResultNotice` (sabe desenhar `done`, `pending_approval` e erros).
2. Componentes de `components/ui.tsx`: `PageHead` (ícone, título e
   explicação em uma linha), `DataTable` (busca, ordenação e CSV), `Kpi`,
   `Notice`, `StatusBadge`, `Empty`.
3. Em `App.tsx`: a rota (`<Route path="/mi-pantalla" …>`) e o item do
   menu no grupo adequado, com a permissão que o exibe. Adicione só as suas
   linhas.
4. Adicione a rota e seu título a `RUTAS` em `apps/e2e/tests/pantallas.spec.ts`:
   assim ela é testada no celular, tablet e desktop (sem erros de JavaScript e
   sem transbordar na largura).
5. Se ela for usada no galpão todos os dias, adicione-a à lista de capturas.

Estrutura mínima (seguindo `pages/Labor.tsx`):

```tsx
export function MiPantalla() {
  const { warehouse, can } = useSession();
  const datos = useQuery('view.mi_consulta', { warehouseCode: warehouse }, !!warehouse);
  const [result, setResult] = useState<CommandResult | Error | null>(null);
  const head = <PageHead icon="sliders" title="Mi pantalla">Qué hace, en una línea.</PageHead>;
  if (!warehouse) return <div>{head}<Notice kind="warn">Elige un almacén.</Notice></div>;
  return (
    <div>
      {head}
      <ResultNotice result={result} />
      <DataTable rows={datos.data ?? []} name="mi-pantalla" />
    </div>
  );
}
```

## 18. Capturas para os manuais

```mermaid
flowchart LR
  A(["Merge em main"]) --> B["capturas.yml: demo, dias<br/>simulados e Playwright"]
  B --> C["Desktop, tablet e celular<br/>por variante"]
  C --> D[("Branch capturas:<br/>um commit, substituído")]
  D --> E(["Manuais no GitHub<br/>apontam para ela"])
  D --> F["pnpm capturas:bajar"]
  F --> G(["docs/img local,<br/>no .gitignore"])
```

Quem as tira é o fluxo `.github/workflows/capturas.yml`: carrega a demo, simula
dias de operação, sobe o servidor e percorre o app com
`apps/e2e/playwright.capturas.config.ts` em desktop (1366×860), tablet
(iPad Mini) e celular (Pixel 7). As imagens ficam na branch `capturas`
(um único commit que é substituído a cada execução), **nunca em `main`**. Os
manuais e o README apontam para elas com o endereço completo dessa branch,
`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<nombre>.png?raw=true`,
para que apareçam no GitHub sem copiá-las. Para lê-las sem conexão,
`pnpm capturas:bajar` (`scripts/bajar-capturas.sh`) copia a branch para
`docs/img/`, que está no `.gitignore`. `pnpm docs:enlaces`
(`apps/server/src/cli/enlaces-docs.ts`, roda na CI) verifica se cada
captura referenciada tem a forma correta e, se houver cópia local, se ela existe;
também os links e âncoras internos do README e dos docs. Convenção:

```
<variante>/<tamaño>/<nombre>.png      (en la rama capturas; docs/img/ si la bajas)
  variante: estandar | farmacia | frio | moda | refacciones
  tamaño:   escritorio | tableta | celular
  nombre:   login, rf-menu, rf-recibir, rf-surtir, rf-contar, rf-mover, rf-mover-paso,
            menu-celular, apariencia y la ruta sin diagonal (inventario, tareas, pedidos…);
            chatbot-* y disenador-* (una por función, solo en estandar)
```

As de nicho saem de `pnpm seed:nicho <nombre>`, com o tema de cada nicho.

As do assistente (`chatbot-*`) e do editor (`disenador-*`) saem de
`apps/e2e/capturas/asistente-disenador.capturas.ts`, uma por função (lista em
`recorrido.ts`). Como o assistente se comporta de forma diferente conforme o ambiente, a
configuração do Playwright sobe mais dois servidores sobre o mesmo banco,
um com `APP_ENV=pruebas` (porta 8093, onde os testes de cenários rodam,
sim) e outro com `APP_ENV=produccion` (8094, onde executar pede CONFIRMAR e
os cenários são rejeitados), sem migrações nem worker. O que eles publicam
volta para o de fábrica ao terminar.

**Capturas novas e a CI.** Tirar capturas custa uns 11 minutos de
Actions, então o fluxo de capturas só roda ao chegar em `main` (ou à mão,
com "Run workflow"). Na CI de cada push, `pnpm docs:enlaces` roda com
`DOCS_CAPTURAS_FALTANTES=aviso`: uma captura referenciada que ainda não está na
branch `capturas` sai como aviso, não como erro. Ao terminar de publicar, o
fluxo de capturas roda `pnpm docs:enlaces` no modo estrito: se um manual
apontar para uma imagem que não existe, esse fluxo fica vermelho em `main`. Localmente,
`scripts/puerta-local.sh` também a verifica no modo estrito (com a branch `capturas`
baixada com `git fetch`).
Como rodá-las à mão: [apps/e2e/README.md](../../../../apps/e2e/README.md).

## 19. Adaptar com a ajuda de uma IA

```mermaid
flowchart LR
  A(["Pedido à IA"]) --> B["Dar a ela o AGENTS.md e os arquivos<br/>da tabela abaixo"]
  B --> C["A IA muda em uma branch,<br/>de preferência em src/local"]
  C --> D{"O diff tem DELETE, SQL concatenado,<br/>segredos ou dependências novas?"}
  D -->|sim| X["Pedir que remova"]
  X --> C
  D -->|não| E["typecheck, lint, test e,<br/>se mexeu em telas, build e e2e"]
  E --> F{"Tudo verde?"}
  F -->|não| C
  F -->|sim| G(["Testar com a demo e juntar"])
```

Qualquer assistente (Claude, ChatGPT, Gemini, Copilot, Cursor) pode ajudar você
se você der contexto. O [AGENTS.md](../../../../AGENTS.md) explica a ele as regras que
não se quebram e qual arquivo abrir; entregue-o sempre (o Claude Code o carrega sozinho com `CLAUDE.md`).

| Quero mudar… | Arquivos para entregar |
|---|---|
| Uma regra do meu armazém sem programar | `docs/procesos/reglas-propias.md`, a saída de `view.rule_catalog` e um exemplo do que você quer bloquear |
| Uma regra em código | `AGENTS.md`, `src/local/ejemplo-regla.ts`, `src/core/custom-rules-schema.ts`, `test/reglas-propias.test.ts` |
| Validar algo a mais em um comando | `AGENTS.md`, `src/local/index.ts`, o módulo do comando e seu teste |
| Um comando novo | `AGENTS.md`, `docs/MAPA.md`, o módulo mais parecido e seu teste, `test/helpers.ts` |
| Um fluxo RF | `src/modules/ui.ts` (`BASE_FLOWS`), `apps/web/src/rf/RfRunner.tsx` |
| Uma tela | `apps/web/src/App.tsx`, uma página parecida, `components/ui.tsx`, `apps/e2e/tests/pantallas.spec.ts` |
| Cores e marca | `apps/web/src/lib/themes.ts`, `themeSchema` em `src/modules/ui.ts` |
| Um pacote de tema (aparência sem mexer no código) | `docs/manuales/temas.md` (traz um prompt sugerido), `docs/temas/plantilla.json`; validar com `pnpm tema:validar` |
| Um mapeamento de integração | `docs/integraciones.md`, uma mensagem real de exemplo e o esquema do comando de destino (`GET /api/meta`) |
| Uma migração | `AGENTS.md`, `011_import_column_maps.sql`, `080_vas_tipos_y_estados.sql` (para `extend_in_check`) |

Instruções de exemplo para copiar:

- "Leia o AGENTS.md. Na camada local (src/local/), adicione uma extensão `before`
  a `inventory.adjust` que exija observação quando o item for da classe
  CONTROLADOS. Não mexa no núcleo. Escreva o teste dela em
  apps/server/test/local.test.ts usando createTestEnv uma única vez."
- "Leia o AGENTS.md e src/local/ejemplo-regla.ts. Escreva uma regra em código em
  `location.validate` que bloqueie mais de 3 lotes diferentes do mesmo item
  em um endereço. Com onError 'ignore'. Adicione-a a loadLocalModules e teste
  que ela bloqueia o quarto lote e deixa passar contagens e correções."
- "Adicione a BASE_FLOWS um fluxo RF 'Reetiquetar palete' que chame
  `inventory.lpn_relabel` com passos para escanear o LPN antigo e o novo. Verifique se
  os campos existem na entrada do comando e adicione o teste em ui.test.ts."

Antes de aceitar o que mudou: revise o diff (que não haja `DELETE`, SQL
concatenado, segredos nem dependências novas), rode `pnpm -r typecheck`,
`pnpm lint`, `pnpm test` e, se mexeu em telas, `pnpm --filter @almacen/web
build` e os e2e. Teste em uma branch e com a demo (`pnpm db:seed`).

## 20. Variáveis de ambiente

Todas em `.env.example`. Nenhum segredo vai no repositório nem na auditoria.

| Variável | Para quê | Padrão |
|---|---|---|
| `POSTGRES_PASSWORD`, `WMS_APP_PASSWORD` | Senhas que o Docker Compose usa ao criar o banco e o papel `wms_app` | (obrigatórias) |
| `MIGRATION_DATABASE_URL` | Dono do esquema; só migra | `DATABASE_URL` |
| `DATABASE_URL` | O app, como `wms_app` (sem exclusão) | (obrigatória) |
| `DATABASE_POOL_SIZE` | Conexões por processo | 10 |
| `IMPORT_VALIDATE_CONCURRENCY` | Linhas de um lote de migração simuladas ao mesmo tempo (cada uma usa uma conexão do pool) | 4 |
| `APP_DB_ROLE` | Nome do papel do app ao conceder permissões | `wms_app` |
| `PORT`, `HOST` | Onde escuta | 8080, 0.0.0.0 |
| `WEB_DIST` | Pasta do app web compilado | `../web/dist` |
| `MIGRATE_ON_START` | Migrar ao iniciar | `true` |
| `WORKER`, `WORKER_ONLY` | Desligar o worker neste processo, ou rodar só o worker | `true`, `false` |
| `SETUP_TOKEN` | Permite criar a organização pela web; vazio = só pelo console (recomendado) | vazio |
| `TRUST_PROXY` | Ler o IP real atrás do seu proxy | `false` |
| `SECURITY_DESTRUCTIVE_MAX`, `SECURITY_DESTRUCTIVE_WINDOW_MINUTES` | Congelamento por rajada | 30 em 10 min |
| `RATE_LIMIT_PER_MINUTE`, `LOGIN_RATE_LIMIT` | Limites por IP | 600, 20 |
| `DEVICE_RATE_LIMIT_PER_MINUTE` | Limite de requisições por equipamento externo (rotas `/api/devices/*`) | 1200 |
| `NODE_OPTIONS=--conditions=almacen-dist` | Já vem na imagem Docker: usa o contrato de equipamentos compilado | (na imagem) |
| `<SECRETO>_SECRET` | Segredo HMAC de cada endpoint (nome que você escolhe em `secretEnv`, 16+ caracteres) | — |
| `EDI_INBOX_DIR` | Pasta SFTP de parceiros EDI | vazio |
| `WEBHOOK_ALLOW_PRIVATE` | Webhooks para a rede local | `false` |
| `AI_PROVIDER`, `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY`, `ANTHROPIC_API_KEY` | Assistente opcional (`anthropic`, `openai-compatible`, `simulado`); com a Anthropic, o modelo padrão é `claude-opus-5-5` | desligado |
| `AI_KEY_<NOMBRE>`, `AI_URLS_PERMITIDAS`, `AI_HOSTS_LOCALES`, `AI_RATE_LIMIT_PER_MINUTE`, `DOCS_DIR` | Chatbot: chaves por organização, endereços permitidos, o que conta como rede interna, limite por minuto e pasta de manuais. Veja [o manual do chatbot](../../../manuales/chatbot.md#6-proveedores-cada-organización-elige-el-suyo) | vazio, vazio, vazio, 30, `docs/` do repositório (`/app/docs` no Docker) |
| `ADMIN_PASSWORD` | Senha do primeiro administrador em `create-org` sem perguntar | é pedida no terminal |
| `LOG_LEVEL`, `LOG_FORMAT` | Nível e formato do log ([16.2](#162-observabilidade)) | `info`, `json` |
| `METRICS_TOKEN`, `METRICS_ENABLED` | Token para `GET /metrics`; `false` desliga | vazio (só rede interna), `true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_SERVICE_NAME` | Enviar os traces para um coletor OpenTelemetry | desligado, `almacen-abierto` |
| `LOG_SLOW_COMMAND_MS` | A partir de quantos ms um comando que deu certo vai para o log no nível info (`comando_lento`) | 500 |
| `TRACE_BUFFER_SIZE` | Traces recentes guardados em memória para `view.trace` | 1000 |
| `SENTRY_DSN` | Enviar os erros também para o Sentry ou o GlitchTip | desligado |
| `CLIENT_ERROR_RATE_PER_MINUTE` | Erros da web por IP por minuto | 30 |
| `GATEWAY_LOG_FORMAT` | `json` para o log do gateway de equipamentos | texto |
| `TERMINAL_*` | Modo terminal (coletores VT100/VT220): porta SSH, perfil de tela, acentos, teclas, telnet desligado, chave de host. Lista completa em [administração 13.5](../administracion/estandar.md#135-modo-terminal-coletores-com-emulador-vt100vt220-ssh-ou-telnet) e [13.10](#1310-modo-terminal-coletores-vt100vt220-sem-navegador) | veja a tabela |
| `TEST_ADMIN_DATABASE_URL`, `TEST_DATABASE_NAME` | Testes | `postgres://postgres:postgres@localhost:5432/postgres`, `almacen_test` |

## 21. Glossário técnico

| Termo | Significado aqui |
|---|---|
| Comando | Ação que escreve, com nome, esquema, permissão e handler; roda no barramento |
| Consulta | Leitura com nome (`view.*`, `report.*`) |
| Camada | `core`, `plugin` ou `local`: quem estendeu um comando |
| Chave de idempotência | Identificador que faz com que repetir um comando não duplique seu efeito |
| Simulação (`dryRun`) | Executar tudo e desfazer, para ver o resultado sem salvar |
| Movimentação | Registro imutável de estoque de uma origem para um destino |
| Saldo | O que existe hoje por endereço, item, depositante, lote, série, LPN e estado; soma de movimentações |
| LPN | Etiqueta de um contêiner físico (palete, caixa, tote); pode ir dentro de outro |
| SSCC | Código GS1 de 18 dígitos de uma unidade logística |
| Outbox | Tabela de eventos que são escritos com a mudança e publicados depois |
| RLS | Row Level Security: o banco filtra linhas por organização e por depositante |
| Configuração | Valor configurável com níveis (`defineSetting`) |
| Regra própria | Regra do armazém em JSON ou em código, em um ponto de engate |
| Ponto de engate | Momento do processo em que as regras próprias são avaliadas |
| Variante RF | Mudança de um fluxo do coletor salva como configuração |
| PWA | App web instalável que funciona sem rede |
| ZPL | Linguagem das impressoras de etiquetas Zebra |
