<!-- fuente: docs/manuales/tecnico/estandar.md b8394679bb68 -->
# 技術マニュアル：almacen-abierto（標準）

[Español](../../../manuales/tecnico/estandar.md) · [English](../../../en/manuales/tecnico/estandar.md) · [简体中文](../../../zh-CN/manuales/tecnico/estandar.md) · **日本語** · [Português](../../../pt-BR/manuales/tecnico/estandar.md) · [Deutsch](../../../de/manuales/tecnico/estandar.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

## ひと目でわかる概要

- **内容：** almacen-abiertoの内部の組み立てと、壊さずに機能を追加する方法です。コマンドバス、トランザクション、監査、データ、多階層の設定、ルール、外部連携、Webアプリ、テスト、CI、レシピを扱います。
- **2行で言うと：** 書き込みはすべて登録済みのコマンドで、`apps/server/src/core/bus.ts`が1つのトランザクションの中で実行します（権限、冪等性、承認、チェーン化された監査ログ、outbox）。在庫は`applyMovement()`でしか変わらず、何も削除されません。
- **急いでコードを書くなら：** [AGENTS.md](../../../../AGENTS.md)（ルールと、どのファイルを見ればよいか）と各パッケージのREADMEを見てください。ここには理由と詳細があります。下のクイックガイドを使ってください。

almacen-abiertoをインストール、保守、またはカスタマイズする人向けです。内部の
組み立てとその理由、そしてすでに動いているものを壊さずに機能を追加する方法を
説明します。ここで挙げるものはすべてこのリポジトリのコードに存在します。
食い違いがあれば、名前を挙げたファイルのほうが正です。

これは標準マニュアルです。特定の倉庫に合わせてコードと設定をどう調整するかを
示す、業種別の技術マニュアルが3つあります：
[薬局](farmacia.md)、[コールドチェーン](frio.md)、[ファッションとEC](moda.md)。
ユーザーマニュアルと管理マニュアルは
[docs/manuales/usuario](../usuario/estandar.md)と[docs/manuales/administracion](../administracion/estandar.md)にあります。
ドキュメント全体の目次は[docs/README.md](../../../README.md)にあります。

## クイックガイド：どこから始めるか

| やりたいこと | 読むところ |
|---|---|
| 10分でシステムを理解する | [1. アーキテクチャ](#1-1ページでわかるアーキテクチャ)と[3. コマンドバス](#32-コマンドの宣言のしかた) |
| 本番環境にインストールして運用する | [README、インストール](../../../../README.ja.md#プログラミング不要のインストールdocker-compose)と[OPERACION.md](../../../OPERACION.md) |
| コマンド、画面、ルールを追加する | [17. レシピ](#17-レシピ機能の追加のしかた) |
| 標準のRFフローを追加する | [17.2 RFフロー](#172-rfフロー)（`apps/server/src/modules/ui.ts`の`BASE_FLOWS`） |
| テストを実行する | [14. テスト](#20-環境変数)と[apps/server/README.md](../../../../apps/server/README.md#pruebas) |
| ターミナルモード（SSH経由のVT100/VT220ハンディターミナル）を理解する | [13.10 ターミナルモード](#176-画面)と[apps/terminal](../../../../apps/terminal/README.md) |
| コードを書かずにルールを調整する | [7. 多階層の設定](#13-webアプリpwa)と[8. 独自ルール](#131-画面) |
| 重いものや背の高いものが上段に置かれないようにする仕組み（ロケーション別の安全基準）を知る | [6.5 ロケーション別の安全基準](#12-apiとopenapi) |
| ハンディターミナルのフローを変える、画面からコマンドをつなげる | [13.8 フローデザイナー](#173-設定) |
| ERPやEDIの取引先とつなぐ | [11. 外部連携](#137-アクセシビリティ)と[docs/integraciones.md](../../../integraciones.md) |
| スキャナー、プリンター、はかり、RFID、ソーター、音声、ライト、ロボットをつなぐ | [11.1 外部機器](#138-フローデザイナーフォーマット検証バージョン) |
| プリンター、スキャナー、はかり、RFID、MQTTをつなぐ（ゲートウェイとSDK） | [機器マニュアル](../../../manuales/equipos/README.md) |
| 何が失敗したかを見る、トレースコードを追う、ログとメトリクス | [16.2 オブザーバビリティ](#162-オブザーバビリティ) |
| なぜそう作られたかを知る | [docs/DECISIONES.md](../../../DECISIONES.md)と[docs/adr](../../../adr/) |
| AIに変更を頼む | [19. AIを使ったカスタマイズ](#19-aiを使ったカスタマイズ)と[AGENTS.md](../../../../AGENTS.md) |

---

## 1. 1ページでわかるアーキテクチャ

almacen-abiertoは、**Postgres 16**の上で動くTypeScript（Node 22）の
**モジュラーモノリス**です。1つのプロセスがAPI、Webアプリ、バックグラウンド処理を
提供します。必須のインフラはPostgresだけで、データ、ジョブのキュー、公開待ちの
イベント（outbox）を保存します。この判断とその影響は
[ADR 0001](../../../adr/0001-monolito-modular-postgres.md)にあります。

```mermaid
flowchart LR
  subgraph Clientes["クライアント"]
    RF[ハンディターミナルまたはスマホ<br/>オフラインキュー付きPWA]
    WEB[PCとタブレット<br/>PWA]
    ERP[ERP、ネットショップ、<br/>EDIの取引先]
    IA[AIアシスタント<br/>任意]
  end
  subgraph Servidor["Node 22のプロセス（apps/server）"]
    HTTP[Hono API<br/>/api/commands, /api/queries]
    BUS[コマンドバス<br/>core/bus.ts]
    REG[レジストリ<br/>core/registry.ts<br/>core、plugin、localの層]
    INV[applyMovement<br/>core/inventory.ts]
    REGLAS[独自ルール<br/>core/custom-rules.ts]
    W[ワーカー<br/>worker.ts]
  end
  subgraph PG["Postgres 16（スキーマwms）"]
    T[(RLS付きのテーブル<br/>DELETEなし)]
    MOV[(inventory_movement<br/>変更不可)]
    AUD[(audit_log<br/>チェーンで封印)]
    OB[(outbox_event)]
    JOB[(job)]
  end
  RF --> HTTP
  WEB --> HTTP
  ERP -->|封筒と署名つきの受信トレイ| HTTP
  IA -->|提案するだけで書き込まない| HTTP
  HTTP --> BUS --> REG --> INV
  REG --> REGLAS
  INV --> MOV
  BUS --> T
  BUS --> AUD
  BUS --> OB
  W --> OB
  W --> JOB
  W -->|署名つきWebhook、EDI 945/856/944/846| ERP
  W -->|封印| AUD
```

ほかのすべてを支える考え方：

1. **書き込みはすべて名前のついたコマンド**です（`inventory.move`、
   `receipt.receive_line`）。1か所で登録され、画面、API、データ移行、外部連携、
   AIのどこからでもその名前で呼び出されます。
2. **1つのコマンドは1つのトランザクション**です。変更、それに伴う在庫移動、
   監査ログ、イベントはまとめて残るか、何も残らないかのどちらかです。
3. **在庫は台帳**です。残高は決して直接編集せず、変更不可の在庫移動記録で変わります。
   訂正は、元の記録にひもづいた別の在庫移動記録です。
4. **何も削除されません。** アプリのロールには`DELETE`も`TRUNCATE`もなく、
   各テーブルにはそれを拒否するトリガーがあります。アーカイブするか、取り消します。
5. **企業が調整したいものは設定**であり、固定値ではありません。最も広いレベル
   （組織）から最も狭いレベル（その倉庫のその品目）まで設定できます。
6. **カスタマイズしてもフローは壊れません。** `plugin`層と`local`層は検証を追加したり
   ハンドラーを置き換えたりできますが、権限、適用範囲、承認、冪等性、監査、
   データベースのルールを止めることはできません。

## 2. モノレポ

pnpm 10で、3つのパッケージとドキュメントからなります：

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

ルートのコマンド（`package.json`）：`pnpm dev`、`build`、`typecheck`、`test`、
`lint`、`db:migrate`、`db:seed`、`simulate`、`org:create`、`docs:generate`、
`docs:check`、`bench`、`seed:escala`、`seed:productos`、`seed:nicho`。

本番環境でのサーバーの依存関係：`hono`、`@hono/node-server`、
`postgres`、`zod`、`csv-parse`、`csv-stringify`、`fflate`、
`@anthropic-ai/sdk`（そのプロバイダーでAIを有効にしたときだけ使います）。
バージョンは固定で、lockfileは`--frozen-lockfile`でインストールします。

## 3. コマンドバス

### 3.1 各コマンドに対して行うこと

```mermaid
flowchart TD
  A(["CommandBus.execute"]) --> B["トランザクションを開き、wms.org_idを設定"]
  B --> C{"zodで入力は有効？"}
  C -->|いいえ| X1["400：失敗した項目を返す"]
  C -->|はい| D{"ユーザーは有効で権限がある？"}
  D -->|いいえ| X2["403"]
  D -->|はい| E{"冪等キーは使用済み？"}
  E -->|同じコマンド| R1(["done、replayed: true"])
  E -->|別のコマンド| X3["409 競合"]
  E -->|新しい| F{"適用範囲内？"}
  F -->|いいえ| X2
  F -->|はい| G{"破壊的で、時間枠の<br/>上限を超える？"}
  G -->|はい| X4["別トランザクションでユーザーを凍結し<br/>セキュリティアラート"]
  G -->|いいえ| H{"needsApprovalが理由を返す？"}
  H -->|はい| P(["pending_approval: 202"])
  H -->|いいえ| I["層を含むハンドラー、<br/>applyMovementと独自ルール"]
  I --> J{"失敗した？"}
  J -->|はい| X5["ロールバックし、command_failureを<br/>別トランザクションで記録"]
  J -->|いいえ| K["task.assignとルールの警告"]
  K --> L{"dryRun？"}
  L -->|はい| DR(["ロールバック：dry_run"])
  L -->|いいえ| OK(["コミット：done"])
```

`core/bus.ts`の`CommandBus.execute(actor, nombre, entrada, opciones)`は、
次の順で処理します：

1. **トランザクションを開き**、RLSのルールのために`wms.org_id`を設定します。
2. コマンドのzodスキーマで**入力を検証**します。メッセージはスペイン語で出て
   （`z.config(z.locales.es())`）、どの項目が失敗したかを示します。
3. **実行する人を確認**します。ユーザーがアーカイブも凍結もされておらず、
   権限（`permission`、既定はコマンド名）を持っていることです。
4. `wms.command_log`に**冪等キーを記録**します。そのコマンドですでにあれば、
   再実行せずに元の結果を返します（`replayed: true`）。別のコマンドで
   使われていれば、競合を返します。
5. コマンドが**`scope`**を宣言していれば、対象の倉庫または荷主が
   ユーザーの適用範囲内かを確認します。
6. **破壊的**なコマンドなら、そのユーザーの最近の破壊的操作を数えます。
   `SECURITY_DESTRUCTIVE_WINDOW_MINUTES`の間に`SECURITY_DESTRUCTIVE_MAX`を超えると、
   別のトランザクションでユーザーを凍結し（またはAPIキーを失効させ）、
   セキュリティアラートで知らせます。
7. コマンドに**`needsApproval`**があり、それが理由を返すと、
   `wms.approval_request`を作って`pending_approval`で止まります。
8. **層を含めてハンドラーを実行**します（`Registry.runLayers`）。
9. コマンドが作ったタスクに**タスク割り当てのルール**（`task.assign`）を適用し、
   ルールの警告を`ruleWarnings`にまとめます。
10. **ログを閉じて**コミットします。何かが失敗するとすべてを元に戻し、失敗は
    `wms.command_failure`に残ります（失わないよう、トランザクションの外で記録します）。

返りうる応答：

| `status` | いつ | HTTP |
|---|---|---|
| `done` | 実行された（または同じキーで繰り返された：`replayed: true`） | 200 |
| `dry_run` | 試し実行：最後まで実行してから、最後に取り消した | 200 |
| `pending_approval` | 別の人の承認が必要 | 202 |

### 3.2 コマンドの宣言のしかた

`core/registry.ts`のインターフェース`CommandDefinition`：

| 項目 | 用途 |
|---|---|
| `name` | `modulo.accion`。既定の権限であり、ルート`POST /api/commands/<name>`です |
| `description` | わかりやすい言葉で。API、コマンドのフォーム、MAPA.md、AIのカタログに表示されます |
| `input` | zodスキーマ。検証、JSON Schema、生成されるフォーム、データ移行のテンプレートのもとになります |
| `permission` | 権限名がコマンド名と違う場合（たとえば`rule.create_from_template`は`rule.create`を使います） |
| `scope(input, ctx)` | 対象の`{ warehouseId, ownerId }`を返します。バスがユーザーの適用範囲を確認します |
| `needsApproval(input, ctx)` | `{ reason, impact, warehouseId }`または`null`を返します |
| `destructive` | 連続操作による凍結の対象として数えます。承認するにはMFAでログインしている必要があります |
| `importable` | `{ entity, order, label }`：Excel/CSVのテンプレートと読み込み順つきでデータ移行に表示されます |
| `handler(ctx, input)` | 実際の処理。`ctx.tx`、`ctx.audit`、`ctx.emit`、`ctx.call`を使います |

コンテキスト（`core/types.ts`、`CommandContext`）には`tx`（トランザクション）、
`actor`、`orgId`、`commandLogId`、`dryRun`、`approvalId`、`importBatchId`、
`sourceMessageId`、`ruleData`（独自ルールが求めたデータ）と、3つの
関数があります：

- `ctx.audit(acción, entidad, id, antes, después)`：監査ログの行。
- `ctx.emit(tipo, datos)`：同じトランザクションの中でoutboxに入れるイベント。
- `ctx.call(nombre, entrada)`：同じトランザクションの中で呼ぶ別のコマンド。
  スキーマ検証、権限、適用範囲はそのコマンド自身のものが働きます。

実際の例、`modules/outbound.ts`の`printer.register`：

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

クエリ（`r.query`）は読み取り用の同じ仕組みで、スキーマ、権限、`ctx.db`を使う
ハンドラーからなります。`core/queries.ts`で実行され、組織を設定し、ユーザーが
特定の荷主に限定されていれば`wms.owner_ids`も設定します（6.2を参照）。

現在、**270のコマンドと130のクエリ**があります（26は承認を求めることがあり、
16は破壊的で、23はファイルから読み込めます）。権限と層を含む全一覧は、
レジストリから生成される[docs/MAPA.md](../../../MAPA.md)にあります。

### 3.3 層：core、plugin、local

```mermaid
flowchart LR
  A(["コマンド"]) --> B["スキーマ、権限、適用範囲、<br/>冪等性、承認"]
  B --> C["前処理の層：plugin、local"]
  C --> D{"ハンドラーを置き換える<br/>層はある？"}
  D -->|はい| E["その層のハンドラー"]
  D -->|いいえ| F["coreのハンドラー"]
  E --> G["後処理の層"]
  F --> G
  G --> H(["データベースと在庫のルールは<br/>同じように適用される"])
```

コアのコマンドは、そのファイルに触れずに拡張できます：

```ts
r.extend('inventory.adjust', {
  layer: 'local',
  async before(ctx, input) { /* validar o completar */ },
  async after(ctx, input, result) { /* reaccionar; puede devolver un resultado ampliado */ },
  async replace(ctx, input, original) { /* sustituir el handler; puede llamar a original */ },
});
```

- 順序：`before`は低い層から高い層へ（`core` → `plugin` → `local`）、次に
  最も高い層の`replace`（なければ元のハンドラー）、最後に`after`です。
- `command_log.layer`には実際に使われた層が残るので、ログでカスタマイズが
  動いたかどうかがわかります。
- どの層も、バスがハンドラーの前に行うこと（スキーマ、権限、適用範囲、
  冪等性、承認）や、データベースが行うこと（RLS、削除不可、マイナスにならない
  残高）を飛ばせません。`applyMovement`も同じです。`replace`が在庫を動かす場合も、
  同じルールを通ります。
- インストールする人のカスタマイズは`src/local/index.ts`
  （`loadLocalModules()`）に置きます。そうすればコアを競合なしに更新できます。

独自ルールのエンジンも同じ仕組みを使います。`modules/rules.ts`は、
`*.validate`の検証を各工程のコマンドの拡張としてつなぎます
（一覧は`core/custom-rules-schema.ts`の`PROCESS_COMMANDS`）。

## 4. トランザクション、冪等性、試し実行、承認

### 4.1 コマンドごとに1つのトランザクション

`sql.begin`がすべてを包みます。書き込む関数は`ctx.tx`を受け取り、別の接続を
開くことはありません。そのため、3行目で失敗した入庫が最初の2行を中途半端に
残すことはなく、保存されなかったものについてイベントが出ることもありません。

例外は2つで、どちらも意図的です。コマンドの失敗（`command_failure`）と
連続操作による凍結は、メインのトランザクションが取り消されても残るよう、
別のトランザクションで書き込みます。

### 4.2 冪等性

```mermaid
flowchart LR
  A(["ハンディターミナル、外部連携、データ移行が<br/>同じキーで再送"]) --> B{"command_logに<br/>組織とidempotency_keyがある？"}
  B -->|いいえ| C["実行して結果を保存"]
  B -->|はい、同じコマンド| D(["元の結果を返す"])
  B -->|はい、別のコマンド| E(["409"])
```

各コマンドにはキーがつきます（ヘッダーの`Idempotency-Key`か、本文の
`idempotencyKey`。送られなければバスが生成します）。テーブル
`command_log`には`UNIQUE (org_id, idempotency_key)`があります。これで次のことができます：

- 応答が失われたとき、ハンディターミナルが重複させずに再試行できる（オフライン
  キューは同じキーを保存します。13.3を参照）。
- 外部連携がメッセージを再送しても、出荷オーダーが2つできない。
- データ移行が同じバッチを2回適用しても、行が重複しない。

### 4.3 試し実行（`dryRun`）

```mermaid
flowchart LR
  A(["dryRun: true"]) --> B["検証、ルール、在庫移動を<br/>すべて実行"]
  B --> C["DryRunRollbackを投げる"]
  C --> D(["dry_runを返す。<br/>何も書き込まれない"])
```

`dryRun: true`はすべて（検証、ルール、在庫移動）を実行し、最後に
`DryRunRollback`を投げて取り消します。ウェーブのプレビュー、データ移行の
1行ずつの検証、AIアシスタントの提案、`rule.simulate`がこれを使います。
試し実行のキー（`dry:<uuid>`）が本番のキーとぶつかることはありません。

### 4.4 別の人による承認

```mermaid
flowchart TD
  A(["コマンド"]) --> B{"needsApprovalが理由を返すか、<br/>独自ルールが承認を求める？"}
  B -->|どちらもない| Z(["実行される"])
  B -->|needsApproval| C1["approval_requestを作って止まる：<br/>pending_approval"]
  B -->|独自ルール| C2["試行をロールバックし、申請を<br/>別トランザクションで作成"]
  C1 --> D["approval.decide"]
  C2 --> D
  D --> E{"判断する人が申請した人？"}
  E -->|はい| X1["却下：ダブルチェック"]
  E -->|いいえ| F{"破壊的で、セッションに<br/>MFAがない？"}
  F -->|はい| X2["却下"]
  F -->|いいえ| G{"承認する？"}
  G -->|いいえ| H(["理由つきで却下"])
  G -->|はい| I["approvalIdつきで実行：<br/>ほかの検証はもう一度走る"]
  I --> J{"状態が変わって通らなくなった？"}
  J -->|はい| X3(["現在の理由で失敗"])
  J -->|いいえ| Z
```

コマンドは、`needsApproval`が理由を返すと承認を求めます。たとえば
`inventory.adjust_approval_threshold_units`を超える在庫調整、大きな棚卸差異、
データ移行バッチの取り消し、ブロックする独自ルールの有効化です。**独自ルール**も
承認を求めることができます（`require_approval`）。その場合、バスはトランザクションを
取り消し、申請を新しいトランザクションで記録します。

- 申請には、コマンド、入力、理由、影響が保存されます。
- `approval.decide`で承認または却下します。**申請した人は承認できません**
  （ダブルチェック）。破壊的な操作を承認するには、承認者がMFAでログインしている必要があります。
- 承認すると、その時点でコマンドが`approvalId`つきで実行されます。そのため
  `needsApproval`で再び止まることはありませんが、ほかの検証はすべて、
  その時点の状態に対してもう一度実行されます。

## 5. チェーン化された監査ログ

```mermaid
flowchart LR
  A(["確定したコマンド"]) --> B["audit_logとcommand_logの行"]
  B --> C["3秒ごとのワーカー：sealAudit"]
  C --> D["hash = 前のhashと<br/>キー順JSONの行のsha256"]
  D --> E["audit_chain_head"]
  E --> F["画面、API、pnpm checkから<br/>verifyAudit"]
  F --> G{"チェーンは完全？"}
  G -->|はい| H(["OK"])
  G -->|行の改ざん、欠番、<br/>末尾の欠落| I(["どこで壊れたかを示す"])
```

各コマンドは`wms.audit_log`に行（誰が、何を、変更前と変更後）を残し、
`command_log`にも1行残します。ワーカーは数秒ごとに監査ログを封印します
（`core/audit.ts`の`sealAudit`）：`hash = sha256(hash anterior + contenido de
la fila en JSON con llaves ordenadas)`（前のhashと、キーを並べたJSONの行の内容）。
`audit_chain_head`は最後の番号とhashを保存します。

`verifyAudit`はチェーンをたどり、改ざんされた行、連番の欠け、末尾の行の欠落を
検出します。実行方法：

- 監査ログの画面から、または`POST /api/audit/verify`で（権限`audit.verify`）。
- `pnpm --filter @almacen/server check`で（イメージでは`node dist/cli/check.js`）。
  これは、残高が在庫移動記録と合っていること、アプリのユーザーが削除できない
  ことも確認します。

データベースでは、`audit_log`は封印を一度しか受け付けず、`inventory_movement`と
`command_failure`は`UPDATE`を拒否します。

## 6. データ：分離、削除なし、在庫移動と残高

### 6.1 1つのスキーマ、組織ごとの分離（RLS）

```mermaid
flowchart LR
  A(["セッションつきのリクエスト"]) --> B["バスがトランザクションに<br/>wms.org_idを設定"]
  B --> C["RLSポリシーorg_isolation"]
  C --> D(["その組織の行だけ"])
  C -.->|クエリが絞り込みを忘れた| D
  C -.->|組織なしの内部処理：<br/>起動時やワーカー| E(["すべて見える"])
```

テーブルはすべてスキーマ`wms`にあり、`org_id`を持ちます。データベースの移行
`007_rls.sql`がすべてのテーブルでRow Level Securityを有効にし、`org_isolation`を
作ります。読み書きできるのは`wms.current_org()`の行だけで、これはバスとクエリが
各トランザクションで`set_config('wms.org_id', …, true)`で設定します。コードの
クエリが絞り込みを忘れても、データベースはほかの組織の行を返しません。組織を
持たない内部処理（起動時、ワーカー）はすべてを見ます。顧客ごとのデータベースでは
なく単一のスキーマにした理由は[ADR 0008](../../../adr/0008-esquema-unico-con-rls.md)にあります。

新しいテーブルはすべて`011_import_column_maps.sql`のパターンをまねます：

```sql
ALTER TABLE wms.mi_tabla ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_isolation ON wms.mi_tabla
  USING (wms.current_org() IS NULL OR org_id = wms.current_org())
  WITH CHECK (wms.current_org() IS NULL OR org_id = wms.current_org());
```

### 6.2 荷主ごとの分離（3PLとショッピングモール）

`090_owner_rls.sql`は、`owner_id`を持つテーブル（品目、残高、在庫移動、ASN、入庫、
出荷オーダー、請求など）に**読み取り専用のRESTRICTIVE**ポリシーを追加します。
ユーザーが特定の荷主に限定されていると、`core/queries.ts`が`wms.owner_ids`を
設定し、データベースが絞り込みます。コマンドはこのポリシーを使いません。共有
ロケーションの容量や混載を検証するために、ほかの荷主の物理的な在庫を見る必要が
あるからです。コマンドについては`applyMovement`から`core/owner-scope.ts`が
守ります（誰も適用範囲外の荷主の在庫を動かせず、あるテナントの店舗が別の
テナントの在庫を受け取ることもありません）。

### 6.3 何も削除しない

```mermaid
flowchart LR
  A(["DELETEまたはTRUNCATE"]) --> B{"誰が試みている？"}
  B -->|アプリのロールwms_app| C(["42501：権限がない"])
  B -->|スキーマの所有者| D["protect_tableのトリガー"]
  D --> E(["拒否される"])
  F(["何かを取り除く"]) --> G["アーカイブするか、<br/>逆の在庫移動で取り消す"]
```

- データベースのロールは2つです。スキーマの所有者（移行だけを行う、
  `MIGRATION_DATABASE_URL`）と`wms_app`（アプリ、`DATABASE_URL`）です。
  `db/migrate.ts`は起動のたびに`wms_app`へ`SELECT, INSERT, UPDATE`を与え、
  `DELETE, TRUNCATE`を**取り消します**。
- `SELECT wms.protect_table('wms.x'::regclass)`は、所有者に対しても
  `DELETE`と`TRUNCATE`を拒否するトリガーを付けます（外すには意図して外す必要があります）。
- `wms.forbid_update()`を`BEFORE UPDATE`トリガーにすると、テーブルが変更不可に
  なります（在庫移動記録、ルールのバージョン、列のマッピング）。
- コードには`DELETE`も`TRUNCATE`もありません。アーカイブする（`archived_at`）、
  状態で取り消す、在庫移動で元に戻す、のいずれかです。

`GET /api/doctor`と`check.js`は、アプリが削除できるユーザーやスーパーユーザーで
接続していると警告します。

### 6.4 変更不可の在庫移動記録と残高

```mermaid
flowchart TD
  A(["applyMovement"]) --> B{"数量と管理項目は正しい？<br/>ロット、シリアル、同じ倉庫"}
  B -->|いいえ| X1["わかりやすいエラー"]
  B -->|はい| C{"荷主は適用範囲内で、<br/>ロケーションはブロックなし？"}
  C -->|いいえ| X1
  C -->|はい| D["移動元：FOR UPDATEで差し引く"]
  D --> E{"引当されていない分で足りる？"}
  E -->|いいえ| X2["正確な利用可能数つきの競合"]
  E -->|はい| F["移動先：物理ルール、<br/>独自ルール、LPN"]
  F --> G{"通る？"}
  G -->|いいえ| X3["ブロック、承認、<br/>または不足データ"]
  G -->|はい| H["移動先に加算。シリアルは一意"]
  H --> I(["変更不可の在庫移動記録と<br/>イベントinventory.moved"])
```

`core/inventory.ts`の`applyMovement(ctx, mv)`は、`wms.inventory_balance`を
変える唯一の方法です。種類（`receive`、`putaway`、`move`、`pick`、
`ship`、`adjust`、`correct`、`count`、`status`、`return`、`replenish`、
`kit_consume`、`kit_produce`、`dispose`、`rtv`…）、区分（`operational`、
`shrinkage`、`damage`、`found`、`human_error`、`count_variance`、`import`）、
品目、荷主、ロット、シリアル、移動元と移動先（ロケーション、LPN、状態）、数量を
受け取ります。処理の順序：

1. 数量は0より大きいこと。移動元か移動先があること。
2. 品目ごとの管理：ロット管理ならロットは必須、シリアル管理なら1個単位の
   シリアル、ロットはその品目のものであること。
3. 移動元と移動先が同じ倉庫にあること（そうでなければ在庫移管です）。
4. 荷主の適用範囲と、移動先ロケーションがその荷主を受け入れること。
5. ロケーションのブロック（入庫、出庫、一斉棚卸での凍結）。
6. 許容範囲内の不定貫重量。入庫時の最低残存期限。
7. 移動元：残高の行をロックし（`FOR UPDATE`）差し引きます。引当されていない分
   （`qty - allocated_qty`）で足りなければ、正確な利用可能数を示して競合にします。
8. 移動先：`core/location-rules.ts`の物理ルール（温度、危険物と隔離保管、
   規制品、品目とロットの混載、数量・容積・重量での容量、ラックの耐荷重）、
   `core/location-safety.ts`の**安全基準**（6.5節）、次に**独自ルール**
   （`location.validate`）、LPNに入るなら`core/lpn.ts`。ルールが拒否すると、
   `settleDestinationViolation`（`core/safety-exceptions.ts`）が判断します。
   許可された例外を使うか、推奨ロケーションつきのエラーを投げます。
9. 移動先に加算し（`ON CONFLICT … DO UPDATE`）、1つのシリアルが倉庫内に
   1つだけ存在することを確認します。
10. 変更不可の在庫移動記録を挿入し（原因となったコマンド、データ移行のバッチ、
    元のメッセージを含む）、`inventory.moved`を発行します。

残高は在庫移動記録を合計すれば説明できます。`check.js`は、台帳と残高を
`FULL JOIN`で突き合わせて確認します。出荷オーダーの引当（`allocated_qty`）は
条件つきの`UPDATE`で`reserve()`/`release()`を使うので、2人のピッキング担当者が
同じ1個を取ることはありません。

人為的なミスの訂正は`movement.correct`です。元の記録にひもづいた
（`corrects_movement_id`）逆の在庫移動で、区分は`human_error`です。そうすれば、
入力ミスが指標上の不足として残ることはありません。

### 6.5 ロケーション別の安全基準

「重いものや背の高いものが、置くべきでない場所に置かれるのを何が防ぐのか」に
答える仕組みです。3つのファイルと1つのデータベース移行にあります：

| 部品 | 役割 |
|---|---|
| `core/location-safety.ts` | 設定、純粋関数（`levelNumber`、`handlingUnit`、`fitsInSpace`、`weightTier`、`bayLimitKg`、`baseHeightCm`）、そして最初に破られた基準を返す`safetyViolation`。先に物理的な上限、次に運用ポリシーの基準を見ます。 |
| `core/location-rules.ts` | `destinationViolation`は、容量とラックの耐荷重のあとで、保管用のロールのときだけ`safetyViolation`を呼びます。`rackLoadViolation`は段ごとの銘板（`level_loads_kg`）と、ベイとフレームのうち小さいほうを使います。新しいオプション：`skipRules`、`movementType`、`onWarning`、`inTransit`。 |
| `core/safety-exceptions.ts` | `settleDestinationViolation`：有効な例外を探し（`FOR UPDATE`）、その基準を飛ばしてすべてを再確認します。通れば使用回数を数えて監査ログに残します（`safety_exception.used`）。通らなければ、そのロケーションを除いた`suggestPutaway`と、例外を認めるかどうかでメッセージを組み立てます。 |
| `modules/location-safety.ts` | `rack.set_load_data`、`safety_exception.grant`、`safety_exception.revoke`、`view.safety_exceptions`、`view.location_safety`。 |
| 移行280 | ラックの銘板（`level_loads_kg`、`frame_load_kg`、`manufacturer`、`plate_reference`）、テーブル`wms.location_safety_exception`（RLS、削除なし、使用回数と期限）、インデックス`task_open_to_location`、更新された移動の高速パス。 |

```mermaid
flowchart TD
  A(["applyMovement：移動先"]) --> B["destinationViolation<br/>容量とラックの耐荷重"]
  B --> C["safetyViolation<br/>収まるか、機器、重量物、積み付け、データ"]
  C --> D{"拒否？"}
  D -->|いいえ| E["独自ルールとLPN"]
  D -->|はい| F["settleDestinationViolation"]
  F --> G{"有効な例外がある<br/>ポリシーの基準？"}
  G -->|はい| H["skipRulesで再確認。<br/>使用回数を数えて監査"]
  H --> D
  G -->|いいえ| I["conflict 409：rule、overridable、<br/>physicalLimit、alternative"]
```

守られるルール：

- **例外のない物理的な上限**：`capacity_*`、`rack_level_load`、
  `rack_bay_load`、`fit_dimensions`、`unit_weight_height`（一覧は
  `PHYSICAL_RULES`）。例外のテーブルには4つのポリシー基準（`OVERRIDABLE_RULES`）
  だけを許す`CHECK`があるので、手書きのSQLでも物理的な上限は許可できません。
- **棚入れは例外を使いません。** また、向かっている途中の在庫も数えます
  （`inTransit`：そのロケーションに向かう未完了の`putaway`、`replenish`、
  `move`のタスク。ラックの耐荷重でも同じです）。そのため、重量に余裕のある同じ
  区画を2回推奨することはありません。
- **棚卸と訂正**（`count`、`correct`、`void`）はすでにそこにあるものを記録します。
  新しい基準は警告するだけです。
- **警告**：`warn`モードでの不足データと例外の使用は、応答の`ruleWarnings`に
  出ます（`core/custom-rules.ts`の`pushWarning`）。推奨機能は`onWarning`を渡さない
  ので、候補についての警告で応答が埋まることはありません。
- **エラー**は`conflict`で、`details = { rule, locationId, overridable,
  physicalLimit, alternative }`がつきます。ハンディターミナルとAPIは、
  文章を読まなくても代わりのロケーションを表示できます。
- **移動の高速パス**（15.2節）：移行280は、何らかの寸法を持つロケーション、
  ラックのロケーション（銘板の有無を問わず）、`SAFETY_SETTING_KEYS`のどれかを
  設定した組織のロケーションを、すべて通常のパスに回します。そのため、これらの
  設定は工場出荷時に「確認しない」（または、高速パスがすでに通常のパスに回る
  場所でだけ警告する）でなければなりません。`normas-seguridad.test.ts`がこれを
  確認します。どのロケーションでも拒否しうる設定を追加する場合は、新しい移行で
  `SAFETY_SETTING_KEYS`と`wms.mover_rapido_hechos`に追加してください。

- **コスト**：`destinationViolation`が基準を実行するのは、ロケーションに何らかの
  物理データ（寸法、ラック、高さ、最大重量）があるか、組織が何らかの基準を
  設定している場合（`orgHasSafetySettings`。ほかのクエリと同じ往復で送られる
  クエリです）だけです。`pnpm bench -- --rf`（`BENCH_SCALE=0.1`、同じマシンで
  前後を続けて実行）で測定しました：棚入れ、補充、パレット移動はクエリが1つ
  増え、往復回数は同じです（14、14、17）。入庫はクエリが2つ増え（39 → 41）、
  往復は同じ25回です。レイテンシは、共有されていたマシンのノイズの範囲内でした。
- **基準を有効にしたときのコスト**（デモ`pnpm db:seed`と同じ）：基準を1つ
  設定するだけで、移動は高速パスを外れます。同じ方法（`BENCH_SCALE=0.1`、共有
  マシン）で、デモの3つの設定をbenchの組織に手で入れて測定しました：
  `inventory.move`は10クエリ・6往復から31クエリ・16往復になり、同時50件で
  p50は37〜49 ms（基準なしで2回実行）から89 ms、p95は55〜62 msから120 msに
  なりました。負荷なしでは3〜5 msのままです。棚入れ、補充、パレット移動は
  クエリが3つ、往復が3回増えます（パレット移動は同時50件でp50が92〜98 msから
  112 ms）。もともと100 ms近かったパレット移動を除き、すべて予算内です。
  CIのbenchはデモを投入しないので、その数値は変わりません。

基準を追加するには：独自のルールコードで`safetyViolation`に書き、`PHYSICAL_RULES`か
`OVERRIDABLE_RULES`に入れます（ポリシーの基準なら、新しい移行でテーブルの`CHECK`にも
追加します）。`REGLAS_MOVER`でルールを宣言し、`FUNCIONES_VIGILADAS`のハッシュを
更新し、`test/normas-seguridad.test.ts`にテストを、`test/mover-paridad.test.ts`に
ステップを追加します。管理者向けの使い方：標準の管理マニュアル、2.11節。

## 7. 多階層の設定

```mermaid
flowchart LR
  A(["resolveSetting key、コンテキスト"]) --> B["最も狭いレベルから<br/>最も広いレベルへたどる"]
  B --> C{"そのレベルに値があり、<br/>設定がそれを許す？"}
  C -->|いいえ| B
  C -->|はい| D(["valueとsource：<br/>どのレベルから来たか"])
  B -.->|どこにもない| E(["既定値"])
```

`core/config.ts`。各設定は`defineSetting`で宣言し、
`resolveSetting(db, orgId, key, contexto)`で解決します。値を持つ**最も狭い**
レベルが優先されます：

```
artículo en ese almacén → artículo → clase del artículo (y sus clases padre)
→ familia (subfamilia → familia → departamento) → ubicación → tipo de ubicación
→ zona → dueño → almacén → organización → valor por defecto
```

（その倉庫の品目 → 品目 → 品目の分類（とその親の分類）→ ファミリー（サブファミリー → ファミリー → 部門）→ ロケーション → ロケーションの種類 → ゾーン → 荷主 → 倉庫 → 組織 → 既定値）

結果には`{ value, source: { scopeKind, scopeId } }`が入るので、画面に
「FEFO、分類「乳製品」から継承」と表示できます。設定は、`scopes`で宣言した
レベルでしか指定できません（ファミリーは分類が使えるところで、品目×倉庫は
品目と倉庫が使えるところで使えます）。`setting.set`は、保存する前に設定の
スキーマで値を検証します。

設定は115あります。実際の例（`modules/inbound-core.ts`）：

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

これだけで、デモの冷凍倉庫は、コードを1行も変えずに、ぬるくなった乳製品を拒否し、
ぬるくなった冷凍品を保留にします。分類レベルで`setting.set`を2回行うだけです
（[コールドチェーンのマニュアル](frio.md)を参照）。

## 8. 独自ルールのエンジン

倉庫に必要だが設定ではないもののためのしくみです（「食品の上に化学品を置かない」、
「顧客Xは残存期限60日を求める」、「規制医薬品は衛生責任者がピッキングする」）。
コードは`core/custom-rules.ts`、`core/custom-rules-schema.ts`（言語）、
`core/custom-rule-templates.ts`（テンプレート）にあり、コマンドは`modules/rules.ts`、
画面は**独自ルール**です。ユーザー向けの手順は管理マニュアルにあり、ここでは
仕組みを説明します。

### 8.1 フックポイント

| ポイント | 実行される場所 | 受け付けるアクション |
|---|---|---|
| `location.validate` | `applyMovement`、各在庫移動の移動先で | `block`、`require_approval`、`warn`、`require_field`、`allow` |
| `putaway.suggest` | 棚入れの推奨機能（`core/putaway.ts`） | `prefer_locations`、`exclude_locations` |
| `allocation.order` | 出荷オーダーの在庫引当（`outbound-core.ts`） | `rotation`（FIFO、FEFO、LIFO）、`min_days_left`、ロケーションの優先または除外 |
| `receive.validate`、`pick.validate`、`pack.validate`、`ship.validate`、`adjust.validate` | 各工程のコマンドの`before`拡張 | `location.validate`と同じ |
| `task.assign` | 各コマンドの終了時、そのコマンドが作ったタスクに対して | `set_priority`、`assign_role`、`assign_zone` |

### 8.2 ルールの言語

ルールは、`when`（条件）と`then`（アクション）を持つJSONです。条件は、
**閉じたカタログ**（`FIELDS`：品目、ロット、移動先ロケーションとその中身、上下の段、
出荷オーダー、タスク、時刻、人）の項目と、動的な接頭辞（`item.attr.*`、
`location.attr.*`、`input.*`、`data.*`）を読みます。`all`、`any`、`not`で
組み合わせます。`test/reglas-propias.test.ts`の例：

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

`validateDefinition`は、保存時に、存在しない項目、型に合わない演算子、ほかの
ポイントのアクション、大きすぎる・深すぎるルールを拒否します。ユーザーが書く式や
コードはなく、あるのは比較だけです。

### 8.3 ライフサイクルとエンジンの安全性

```mermaid
stateDiagram-v2
  [*] --> draft: rule.create
  draft --> testing: テスト
  testing --> draft: 修正
  testing --> active: 有効化（ブロックするなら承認）
  draft --> active: 有効化（ブロックするなら承認）
  active --> paused: 一時停止
  paused --> active: 再開
  active --> archived: アーカイブ
  paused --> archived: アーカイブ
  active --> active: rule.updateやrule.revertでバージョン作成
```

- 状態：`draft` → `testing`（「ブロックしていたはず」と警告してログに残すだけ）
  → `active` → `paused`または`archived`。変更のたびに`custom_rule_version`に
  バージョンを保存し、`rule.revert`で1ステップで前のバージョンに戻せます。
- `rules.activation_requires_approval`が有効なら（既定で有効）、ブロックする
  ルールの有効化には別の人の承認が必要です。
- `rule.simulate`は、手で書いたケース、または最近の在庫移動、コマンド、入庫、
  出荷オーダー、タスクに対して、何も書き込まずにルールを試します。
- 優先度は明示します（1が最初。同じ優先度ならコード順）。`allow`は以降のルールを
  止めます。アクションどうしでは、最も厳しいものが勝ちます。
- ルールは**制約を追加するだけ**です。コアの検証のあとで実行されます。棚卸、訂正、
  無効化（`UNBLOCKABLE_MOVEMENTS`）は決してブロックされません。
- 上限：1ルールあたり2,000ステップ、1ポイントあたり`rules.eval_budget_ms`
  （300 ms）。ルールが失敗すると`onError`が決めます：`ignore`（記録して続行）
  または`block`（わかりやすいメッセージとコード`rule_error`で停止）。
- 緊急時には`rules.enabled`ですべてを止められます。
- 外部連携向けの安定したエラーコード：`rule_blocked`（409）、
  `rule_needs_data`（422、不足している項目つき。`ruleData`を送って再試行します）、
  `rule_error`。

### 8.4 コードで書くルール

JSONでは足りないもの（数える、合計する、2つの項目を比べる、別のテーブルを読む）には、
`registerCodeRule({ code, name, hook, priority, onError, evaluate })`を使います。
`evaluate`は`{ get, orgId, hook, db }`を受け取り、同じカタログのアクションを返します。
同じ保護を通ります。完全な例は`src/local/ejemplo-regla.ts`（ピッキング区画
1つにSKUは最大2つ）と、そのテスト「ejemplo: máximo 2 artículos distintos por
ubicación de surtido」にあります。レシピは[17.4](#174-コードで書くルール)にあります。

## 9. LPNとコンテナ

```mermaid
flowchart TD
  A(["商品がLPNに入る"]) --> B{"LPNは閉じている、出荷済み、<br/>または無効？"}
  B -->|はい| X1["拒否"]
  B -->|いいえ| C{"品目、ロット、荷主の<br/>混載は許可？"}
  C -->|いいえ| X2["それを禁じる設定を示して拒否"]
  C -->|はい| D{"LPNは1つのロケーションのまま？"}
  D -->|いいえ| X3["拒否：遅延トリガー"]
  D -->|はい| E(["そのlpn_idを持つ残高"])
```

`core/lpn.ts`、`core/pallet.ts`、`modules/containers.ts`、移行
`100_contenedores.sql`。

- **LPN**は物理的なコンテナのラベルです：パレット、ケース、トート、カゴ車、
  コンテナ。別のLPNの中に入れられます（`parent_lpn_id`。種類ごとの`nest_rank`：
  ケース1はカゴ車2の中、カゴ車2はパレット3の中、パレット3はコンテナ4の中）。
- **LPNの明細**（品目、ロット、シリアル、期限、荷主、数量）は別のテーブルでは
  ありません。その`lpn_id`を持つ残高です。突き合わせる台帳が2つになることはありません。
- LPNは**1つのロケーションにだけ**あります（残高に対する遅延トリガーと、
  `applyMovement`での即時確認）。閉じた、出荷済みの、または無効のLPNは商品を受け取りません。
- 混載は設定で調整できます：`lpn.allow_mixed_items`、`lpn.allow_mixed_lots`、
  荷主の混載。組織、倉庫、荷主、分類、品目ごとに設定できます。
- `wms.carton_type`はコンテナの種類のカタログで、内寸、最大重量、風袋、積載時の
  最大高さ、寸法の出典となる規格（GMAパレット48×40 in、ユーロパレット1200×800 mm…）を持ちます。
- `core/pallet.ts`は、TI×HI（1段あたりのケース数とパレットあたりの段数）、
  積んだパレットの高さと重量を計算します。実際の寸法でテストされた純粋関数です。
- SSCC（GS1）ラベルはZPLで、プリンターに送る前に`labels/zpl.ts`で検証します。
- ラベルの固定文言はインストールの言語で出ます（`src/idiomas/index.ts`の
  `textoEtiqueta()`）。中国語と日本語では英語で出ます。すべてのラベルが使う
  フォント`^A0`にそれらの文字がないためです。中国語や日本語で書かれたデータは、
  そのフォントのないプリンターでは空白か四角で出ます。画面のプレビューでは正しく表示されます。

## 10. イベント、outbox、ワーカー

```mermaid
flowchart LR
  A(["コマンド：ctx.emit"]) --> B[("outbox_event、<br/>同じトランザクション内")]
  B --> C["1秒ごとのワーカー：<br/>SKIP LOCKEDで500件"]
  C --> D["購読者onEvents"]
  D --> E[("job：webhook.deliver…")]
  E --> F{"届いた？"}
  F -->|はい| G(["公開済み"])
  F -->|いいえ| H["待ち時間を延ばして再試行、<br/>最大1時間"]
  H --> E
  A -.->|ロールバック| X(["イベントは最初から存在しない"])
```

`ctx.emit`は、コマンドのトランザクションの中で`wms.outbox_event`に挿入します。
ワーカー（`worker.ts`）は同じプロセスで動き（`WORKER_ONLY=true`なら別プロセス。
`WORKER=false`でそのプロセスでは止まります）、3つのループを持ちます：

| ループ | 間隔 | 内容 |
|---|---|---|
| `audit` | 3秒 | 未封印の監査ログを封印します |
| `outbox` | 1秒 | `FOR UPDATE SKIP LOCKED`で最大500件のイベントを取り、購読者（`onEvents`）に渡して公開済みにします |
| `jobs` | 1秒 | `wms.job`から`SKIP LOCKED`でジョブを1つ取り、実行し、待ち時間を延ばしながら再試行します（最大1時間） |

さらに、`registerPeriodic`で登録された定期処理があります（3PL請求のための
`storage-snapshot`は1時間ごと、`edi-folder`は1分ごと）。登録済みのジョブ：
`webhook.deliver`、`inbox.reprocess`、`import.validate`、`import.apply`。
これらをRedisやブローカーではなくPostgresに置いている理由：
[ADR 0007](../../../adr/0007-worker-de-trabajos-en-postgres.md)。

コマンドからキューに入れるには、`ctx.tx`で`wms.job`に挿入します。ジョブは
コマンドがコミットされたときだけ存在します。

## 11. 外部連携

外部メッセージの全体の流れ（署名、重複、マッピング、確認、再処理）は
[docs/diagramas.md、2](../../../diagramas.md#2-una-instrucción-externa)にあります。
要約すると：

```mermaid
flowchart LR
  A(["封筒つきのメッセージ"]) --> B{"署名とID？"}
  B -->|不正または重複| X(["拒否するか元の結果を返す"])
  B -->|正しい| C{"有効なマッピング？"}
  C -->|いいえ| R["確認が必要"]
  C -->|はい| D(["IDをキーにした1つのコマンド"])
  R -->|直して再処理| C
```

概要です。`curl`の例を含む詳細は[docs/integraciones.md](../../../integraciones.md)にあります。

- **封筒つきの受信トレイ**：`POST /api/integrations/<endpoint>/messages`に、
  `X-Almacen-Message-Id`（一意）、バージョンつきの`X-Almacen-Message-Type`
  （`pedido@1`）、任意で日付つきのHMAC署名をつけます。種類によって、JSONを
  コマンドに変換する**バージョン管理されたマッピング**が選ばれます。マッピングが
  なければ、メッセージは理由つきで失敗のまま残ります。同じIDは1回しか処理されません。
- **JSON**：宣言的なマッピング（`integrations/mapping.ts`）。`path`、`const`、
  `map`、`default`、`required`、型、配列を使えます。
- **EDI X12**（`integrations/x12.ts`、`x12-load.ts`）：940と943を受け取り、
  945、856、944、846を`format: "x12"`のWebhookで送ります。`EDI_INBOX_DIR`に
  マウントしたSFTPフォルダーも使えます。
- **CSVとXLSX**：インポート可能な各コマンドのスキーマから生成したテンプレートでの
  データ移行（`integrations/xlsx.ts`、`modules/imports.ts`）と、エクスポートできる
  カスタムレポート（`/api/reports/:id/export`）。
- **Webhook**は署名つきで、`https`のみ。`WEBHOOK_ALLOW_PRIVATE=true`でない限り
  内部ネットワークには送らず、リダイレクトにも従いません。
- 外部連携はそのAPIキーの権限で動き、破壊的なコマンドは実行できません。

### 11.1 外部機器（スキャナー、プリンター、はかり、RFID、コンベヤー、音声、ライト、ロボット）

```mermaid
sequenceDiagram
  participant E as 機器またはゲートウェイ
  participant W as WMS
  E->>W: POST /api/devices/events（トークンaad_）
  W-->>E: イベントごとのresults：ok、duplicate、rejected、error
  E->>W: GET /api/devices/commands?wait=25
  W-->>E: 未処理の指示：print、divert、robot_order、test
  E->>W: POST /api/devices/commands/ID/ack、okまたは理由
  Note over W: 時間内にackがなければ例外とイベントdevice.alert
  Note over E,W: 1分間に60回トークンを間違えると429
```

WMSは各機器のプロトコルを話しません。話すのは**契約**です（パッケージ
`@almacen/device-contract`、`apps/device-contract/src/index.ts`）。ゲートウェイ
（`apps/gateway`）または機器そのものが、この契約とHID、シリアル、TCP、MQTT、
OPC UA、Modbus、VDA 5050との間を変換します。

この節は**サーバー**側の話です。ゲートウェイのインストールと設定、SDK、ほかの
言語向けの通信フォーマットは[機器マニュアル](../../../manuales/equipos/README.md)に、
ロボット、PLC、ライト、音声は[自動化](../../../manuales/equipos/automatizacion.md)に、
画面からの登録とテストは管理マニュアル（13.3と13.4）にあります。

- **イベント**（機器 → WMS）：`heartbeat`、`scan`、`weight`、`rfid_read`、
  `divert_confirm`、`light_ack`、`voice_confirm`、`robot_state`、
  `command_result`。
- **指示**（WMS → 機器）：`print`、`tare`、`divert`、`light_on`、
  `light_off`、`speak`、`robot_order`、`test`。
- 各メッセージには`id`（uuid）、`deviceCode`、`at`（ISO 8601）がつきます。
  同じ`id`を繰り返しても何も重複しません。

**登録とトークン。** `device.register`（権限`device.manage`）は、種類、
プロトコル、**秘密情報を含まない**設定（`password`、`token`、`apiKey`のような
キーは拒否します）、割り当てられた作業者、ステーション（ロケーション）、
ゲートウェイを保存します。トークン（`aad_…`）は**一度だけ**返します。
データベースにはその`sha256`だけが残り、コマンドのログでは結果が`[oculto]`
として保存されます（`core/registry.ts`の`secretResultFields`。`apikey.create`と
`apikey.rotate`にも適用されます）。`device.rotate_token`は新しいトークンを発行し、
古いトークンを数分間生かしておけます（`graceMinutes`）。`device.archive`は
トークンを即座に無効にし、未処理の指示を取り消します。

**誰が実行するか。** 各機器には「技術ユーザー」があります。種類`device`の
アクター（`security/actors.ts`、`deviceActorOf`）で、種類に応じた最小限の権限
（`DEVICE_PERMISSIONS`：ライトと音声は`pick.confirm`と`pick.short`、
ロボットは`replenish.confirm`と`putaway.confirm`）と、自分の倉庫だけの適用範囲を
持ちます。`command_log.actor_kind = 'device'`、`actor_id = device.id`です。

**ルート**（`http/devices.ts`、`Authorization: Bearer aad_…`で認証）：

| ルート | 内容 |
|---|---|
| `POST /api/devices/events` | イベントのリスト（最大500件）。応答は`{ results: [{ id, status, result?, error? }] }`で、イベントごとに`ok`、`duplicate`、`rejected`、`error`のいずれか。 |
| `GET /api/devices/commands?wait=25` | その機器と、ゲートウェイとしてつないでいる機器の未処理の指示。最大25秒のロングポーリングで、指示がキューに入るとすぐに応答します。 |
| `POST /api/devices/commands/:id/ack` | `{ ok, reason? }`。ackを繰り返しても何も変わりません。期限切れの指示へのackは409です。 |
| `POST /api/device-tools/test/:code?wait=10` | （人のセッション）`test`を送り、応答を待ちます：`{ ok, status, latencyMs, message }`。 |
| `GET /api/me/device-input?after=<id>&wait=20` | （人のセッション）その人のリングスキャナー、はかり、RFIDリーダーがハンディターミナルに送ったもの。 |

**機器ごと**の上限（`DEVICE_RATE_LIMIT_PER_MINUTE`、1200）：多くの機器を持つ
ゲートウェイは1つのIPから通信するので、これらのルートはIPごとの上限を使いません。
トークンを総当たりで試されないよう、同じIPから1分間に60回トークンを間違えると、
その1分が過ぎるまで429になります。ゲートウェイ（登録時の`gatewayCode`）は、
**1つの**トークンで自分の機器の代わりに通信します。自分の機器でない（または別の
組織の）機器のイベントは`unknown_device`で拒否されます。

**curlの例**（トークンは環境変数に入れ、リポジトリのファイルには決して書きません）：

```sh
export AAD_TOKEN=aad_...   # device.registerが表示したトークン
# リングスキャナーESC-07のスキャン1回
curl -s -X POST http://localhost:8080/api/devices/events \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' \
  -d '[{"id":"'$(uuidgen)'","deviceCode":"ESC-07","at":"'$(date -u +%FT%TZ)'","type":"scan","data":"A-01-01-01"}]'
# 指示を受け取る（最大25秒待つ）
curl -s "http://localhost:8080/api/devices/commands?wait=25" -H "Authorization: Bearer $AAD_TOKEN"
# 指示を確認する（または理由をつけて拒否する）
curl -s -X POST http://localhost:8080/api/devices/commands/<id>/ack \
  -H "Authorization: Bearer $AAD_TOKEN" -H 'content-type: application/json' -d '{"ok":false,"reason":"sin papel"}'
```

**各イベントと業務のつながり**（`modules/devices.ts`）。各イベントは、冪等キー
`device-event:<id>`つきの内部コマンド`device.event`として入り、`ctx.call`で既存の
コマンドを呼びます。ロジックの重複はありません。

| イベント | 内容 |
|---|---|
| `scan` | 作業者が割り当てられたスキャナー：その人のハンディターミナルのキューに入ります（`wms.device_input`、クエリ`me.device_input`）。トンネルモード（`config.mode = "tunnel"`または種類`conveyor`）では、ケースかLPNを探し、ケースが閉じていればソーターに仕分けを依頼します。 |
| `weight` | 機器の最新の重量（`view.station_weight`）。安定していて、はかりに作業者がいれば、その人のハンディターミナルに送ります（重量による梱包と入庫、`actualWeightKg`）。 |
| `rfid_read` | 各EPC：SGTIN-96 → GTIN-14 → `item_barcode`（`devices/sgtin.ts`、テストあり）、または`lpn.epc`によるLPN（`lpn.epc_set`）。シリアル、LPN、不明なものを含むSKUごとの要約を、作業者のハンディターミナルに送ります。 |
| `divert_confirm` | レーンを`container.sorter_lane`に保存します。`ok: false`やケースが存在しない場合は、例外`divert_failed`を開きます。 |
| `light_ack` | そのスロットで最も古い未確認のライトを取り、その`onConfirm`（`pick.confirm`、ハンディターミナルと同じもの）を実行します。`short`や少ない数量なら`pick.short`です。 |
| `voice_confirm` | 「listo 5」「cinco」「corto 2」を理解し（`devices/voz.ts`）、タスクがその作業者のものかを確認して`pick.confirm`/`pick.short`を呼びます。`speak`の指示で応答します。失敗した場合も音声で伝えます。 |
| `robot_state` | 状態をタスクに記録します。移動先での`arrived`は`replenish.confirm`か`putaway.confirm`で確定し、`error`は例外`robot_error`を開きます。 |
| `command_result` | HTTPのackと同じです。 |

**業務が求める指示**（`modules/devices-core.ts`）は、それを求めるコマンドの
トランザクションの中で作られます。どの倉庫、ゾーン、ステーションがどの機器を
使うかは、多階層の設定で決めます：

| いつ | 指示 | 設定 |
|---|---|---|
| `pack.close` | `print`（ケースのZPL） | `devices.print_on_pack_close` + `devices.label_printer`（倉庫、ゾーン、ロケーション/ステーション、荷主） |
| プリンター機器のコードを指定した`label.print` | `print` | — |
| `pack.close`とトンネルでのスキャン | レーンつきの`divert` | `devices.sorter`（倉庫、ゾーン）と`devices.sorter_lanes`（`{ "DHL": "3", "*": "9" }`、レーンがなければ → `EXC`） |
| ピッキングのタスクを作るとき（`wave.release`、`order.release`） | ロケーションごとの`light_on` | `devices.light_module`（ゾーンまたはロケーション） |
| ロボットのいるゾーンから出る棚入れ、補充、移動のタスク | `robot_order`（タスクはフリートに割り当てられます） | `devices.robot_fleet`（倉庫、ゾーン）。ワーカーが3秒ごとに`device.dispatch_robots`で振り分けます |
| 音声での応答 | `speak` | — |

組織にある種類の機器がなければ、フックは余計なクエリを一切しません。有効な機器の
種類はメモリに5秒間保持され（`activeKinds`）、機器を登録、変更、アーカイブすると
忘れます。`pnpm bench -- --rf`（`BENCH_SCALE=0.1`）で測定すると、`pack.close`は
このウェーブの前と同じく、21クエリ・12往復のままです。

**期限切れとアラート。** `devices.ack_timeout_seconds`（既定120、倉庫ごと）の
間にackのない指示は、ワーカーが期限切れにし（`device.expire_commands`、5秒ごと）、
例外`command_expired`を開き、イベント`device.alert`を公開します（Webhookに使えます）。
送信済みで20秒ackがない指示は再送されます（同じ`id`）。

**テーブル**（移行`190_equipos.sql`、組織ごとのRLS、DELETEなし）：
`device`、`device_presence`（最後の信号と重量）、`device_command`、
`device_journal`（**追記のみ**のログ：各イベントと各指示の各ステップ）、
`device_input`（作業者ごとのキュー、追記のみ）、`device_exception`。
クエリ：`view.devices`、`view.device_activity`、`view.device_command`、
`view.device_exceptions`、`view.station_weight`、`me.device_input`。

**テスト**：`apps/server/test/equipos.test.ts`は、各イベントと指示、そしてエラー
（偽の、ローテーション済みの、またはアーカイブ済みのトークン、重複イベント、別の
組織のイベント、期限切れの指示、遅れたack、トークンの総当たり）について
「偽の機器」（トークンを持つHTTPクライアント）を使います。
`apps/server/test/equipos-cable.test.ts`は、ハードウェアなしで全経路をテストします。
本物のポートで待ち受けるサーバー、SDK（`@almacen/device-sdk`）、シミュレーションの
プリンターとはかりを使う完全なゲートウェイ（`@almacen/gateway`）で、
アシスタントのテスト（`/api/device-tools/test`）も含みます。

**本番イメージ。** 契約はJSにコンパイルされ（`pnpm -r build`）、イメージは
`NODE_OPTIONS=--conditions=almacen-dist`でそれを使います（Nodeは
`node_modules`の中のTypeScriptを実行しません）。開発とテストではソースコードを使います。

## 12. APIとOpenAPI

| ルート | 内容 |
|---|---|
| `POST /api/commands/:nombre` | `{ input, dryRun?, idempotencyKey?, ruleData? }`。200 `done`/`dry_run`、202 `pending_approval` |
| `POST /api/queries/:nombre` | `{ input }`、読み取り専用 |
| `GET /api/meta` | JSON Schemaつきのコマンド、クエリ、設定と、あなたがそれを使えるかどうか |
| `GET /api/openapi.json` | レジストリから生成したOpenAPI 3.1（`docs/openapi.json`にもあります） |
| `GET /api/health` | ヘルスチェック（クエリ`SELECT 1`） |
| `POST /api/auth/login`、`logout`、`change-password` | セッション |
| `GET /api/setup/status`、`POST /api/setup` | Webからの初回起動（`SETUP_TOKEN`があるときだけ） |
| `POST /api/integrations/:endpoint/messages` | 外部連携の受信トレイ |
| `GET /api/import/template/:comando`、`POST /api/import/parse`、`GET /api/import/:lote/errors.csv` | データ移行 |
| `POST /api/reports/export`、`GET /api/reports/:id/export` | XLSXまたはCSVのレポート |
| `POST /api/ai/ask`、`propose`、`suggest-mapping`、`explain` | AIアシスタント（既定で無効） |
| `POST /api/audit/verify` | 監査ログのチェーンを検証 |
| `GET /api/doctor` | インストールのセキュリティ診断 |

認証：セッションCookie（`SameSite=Strict`。ブラウザではヘッダー
`x-almacen-csrf: 1`つき）か、セッショントークンまたはAPIキー（`aa_…`）を使った
`Authorization: Bearer`です。`security.mfa_required_roles`のロール
（既定は`admin`）は、コマンドを使うのにMFAが有効でなければなりません。

エラー：`{ error: { code, message, details } }`。コード：`invalid`（422）、
`not_found`（404）、`forbidden`（403）、`conflict`（409）、`rule_blocked`（409）、
`rule_needs_data`（422）、`rule_error`（409）、`too_large`（413）、`internal`
（500。詳細はクライアントではなくログに出ます）。

HTTPの防御（`http/security.ts`）：厳格なCSP、`X-Frame-Options: DENY`、
`nosniff`、`Referrer-Policy: no-referrer`、本番環境でのHSTS、本文の上限30 MB、
IPごとの`RATE_LIMIT_PER_MINUTE`、15分あたりの`LOGIN_RATE_LIMIT`。

## 13. Webアプリ（PWA）

React 19、Vite 6、`vite-plugin-pwa`（Android、iOS、Windows、macOS、Linuxに
アプリとしてインストールでき、自動で更新されます）。サーバーは`WEB_DIST`から
配信します。開発時はViteがポート5173で動きます。

### 13.1 画面

`apps/web/src/pages/`に1ファイル1ページで置き、ルートとメニュー項目は
`App.tsx`にあります（メニュー項目は`can('<permiso>')`のときだけ表示されます）。
**コマンド**のページは、任意のコマンドのフォームをそのJSON Schemaから生成します
（`components/SchemaForm.tsx`）。そのため、コマンドごとに手で画面を作る必要は
なく、作るのは日常業務の画面だけです。

![コマンド：スキーマから生成したフォーム](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/comandos.png?raw=true)

### 13.2 宣言的なRF画面

```mermaid
flowchart TD
  A(["modules/ui.tsのBASE_FLOWS"]) --> B["バリエーションui.rf_variants<br/>validateVariantで検証"]
  B --> C["RfRunnerがステップを描画"]
  C --> D["rf-engine：isVisible、autoAnswer、<br/>nextIndex、parseGs1"]
  D --> E{"次の表示ステップがある？"}
  E -->|はい| C
  E -->|いいえ| F["フローのコマンドを送る"]
  F --> G(["renderDone：何をしたか"])
  D -.->|オフライン| H["すべてのステップを尋ねる"]
```

ハンディターミナルのフロー（入庫、棚入れ、ピッキング、棚卸、移動、積み込み、
パレット組み…）は、`modules/ui.ts`の`BASE_FLOWS`にある**データ**です。どの
コマンドを呼ぶか、各ステップで何を求めるか（`scan`、`number`、`text`、`date`、
`choice`）、ステップが任意かどうか、タスクのどの値をスキャンすると想定するか、
または提案するか、繰り返すか、スキャンを必須にするかを定めます。
`apps/web/src/rf/RfRunner.tsx`がそれを描画します。

企業はコードなしで**バリエーション**を作れます（設定`ui.rf_variants`、組織または
倉庫ごと）：順序、文言、既定値の変更、ステップの非表示、二重入力の要求です。
もっと大きな変更（ステップの追加や削除、別のコマンド、新しいフロー）には
フローデザイナー（[13.8](#173-設定)）が
あります。クエリ`view.rf_flows`（`modules/flows.ts`）が、そこで公開されたものと
これらのフローをまとめます。`validateVariant`は、既定値のない必須データを外したり、
コマンドが知らない項目を作ったりすることを防ぎます。無効なバリエーションは保存されません。

**共有のステップエンジン。** 次にどの画面を出すかは`modules/rf-engine.ts`が決めます。
このファイルは`apps/web/src/rf/engine.ts`に**そのままコピー**されています
（2つがずれるとテスト`rf-pasos.test.ts`が失敗します。片方を変えたらもう片方に
コピーしてください）。中身は純粋関数です：`isVisible`（`showIf`を持つステップ。
たとえば`item.lot`、`task.lot_code`、`result=partial`、
`changed:toLocationCode`、そして**追加項目**の奥にある`extra`のステップ）、
`autoAnswer`（選択肢が1つだけ、タスクの数量が1）、`nextIndex`、
`parseGs1`/`gs1Values`（GS1-128ラベル）、`renderDone`（何をしたかのメッセージ。
フローのテンプレート`done`）、そして`walk`（ケースに沿ってフローを
たどり、画面数、スキャン数、キー入力数を数えます）。各倉庫が適用する省略設定は
設定`ui.rf_speed`（クエリ`view.rf_speed`）です。スキャンした品目が何を管理するかは
`view.rf_scan`が返します（`receiptId`があれば、ASNで不足しているものも）。
オフラインでは、ハンディターミナルは品目が何を管理するかわからないので、
すべてのステップを尋ねます。

`src/docs/rf-pasos.ts`は測定するケース（正常系と例外）を定義し、変更前と現在の
表を作ります。`pnpm docs:generate`がそれをユーザーマニュアルのマーク
`<!-- rf-pasos:inicio -->`と`<!-- rf-pasos:fin -->`の間に書き込み、
`pnpm docs:check`（CI）は表が古いと失敗します。`test/rf-pasos.test.ts`は各ケースを
予算と比べます。変更で意図的に数字が増えるなら、予算を更新して表を再生成してください。

| RFメニュー | 移動のステップ |
|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="220" alt="スマホのRFメニュー"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="220" alt="スマホでの移動のステップ"> |

### 13.2.1 テーブルのカスタムビュー

`DataTable`（`components/ui.tsx`）は`useTableView`（`components/ViewBar.tsx`）を使います：
表示する列とその順序、列ごとのフィルター、検索、並べ替えです。テーブルのキーは
`viewKey`、固定なら`name`です（`inventario`、`olas`…。大文字のコードを含む名前は
ビューを保存しません）。`viewKey={false}`で無効になります。ビューは`wms.view_pref`に
保存され（移行180：組織ごとのRLS、DELETEなし、アーカイブする）、`view_pref.save`、
`view_pref.archive`、`view.view_prefs`で扱います（`modules/view-prefs.ts`、
`registerUi`から登録）。Webはセッションごとに1回その人のビューをすべて取得し
（`lib/viewPrefs.ts`）、オフラインでも見られるようローカルのコピーに保存します。
ビューは個人用（`user_id`）か、ロール用（`role_id`、`view_pref.role_default`が
必要）です。開くときは、その人の初期ビュー、次にロールの初期ビュー、最後に
そのままのテーブルの順で使います。

### 13.3 オフラインキュー

```mermaid
flowchart LR
  A(["PWAからのコマンド"]) --> B{"サーバーに届いた？"}
  B -->|はい| C(["通常の応答"])
  B -->|電波なし| D[("冪等キーつきで<br/>IndexedDBに保存")]
  D --> E["通信が戻ったら再送"]
  E --> F{"応答"}
  F -->|doneまたはreplayed| C
  F -->|競合| G(["未送信に競合として残り、<br/>失われない"])
```

`lib/offline.ts`（IndexedDB）。電波がなくてコマンドが届かないと、冪等キーと
ともに保存し、通信が戻ったら再送します。キューは**未送信**のページに表示されます。
ほかの人がすでに同じことをしたためにサーバーが拒否した場合は競合として残り、
黙って失われることはありません。電波がなくてもスキャンを続けられるよう、
タスクとフローの最新のコピーも保存します。`apps/e2e/tests/sin-red.spec.ts`で
テストしています。

### 13.4 スキャナー

```mermaid
flowchart LR
  A(["項目への入力"]) --> B{"どこから来た？"}
  B -->|スキャナー：1キーあたり数ミリ秒| C["スキャン"]
  B -->|人のキーボード入力| D{"フローがスキャンを必須にしている？"}
  D -->|はい| X["拒否"]
  D -->|いいえ| C
  B -->|カメラ| E{"BarcodeDetectorがある？"}
  E -->|はい| C
  E -->|いいえ| F["必要なときにZXingを読み込む"]
  F --> C
```

- **ハンディターミナル**（DataWedgeつきのZebra、Honeywell、キーボードモードの
  任意のリーダー）：コードを入力してEnterを送ります。`rf/ScanField.tsx`は、
  スキャナー（1キーあたり数ミリ秒）と人の手入力を見分けます。フローがスキャンを
  必須にしているところでは、手入力を拒否します。
- **カメラ**：`lib/scanner.ts`はブラウザーの`BarcodeDetector`（AndroidのChrome）を
  使い、なければZXing（Safari、Firefox）を必要なときだけ読み込みます。
  Code 128、EAN-13/8、UPC-A、QR、Data Matrix、Code 39、ITFを読めます。

### 13.5 テーマ

設定`ui.theme`（組織または倉庫）は、色、フォント、角の丸み、密度を定めます。
`modules/ui.ts`のスキーマはWCAG AAのコントラスト（4.5:1）を求めます。
プリセットは`apps/web/src/lib/themes.ts`にあります：grafito（既定）、
bosque、océano、arena、noche、そして業種別のbotica、glaciar、pasarela、taller、
obra、mercado。追加するには：`themes.ts`にプリセットを、`themeSchema`の`preset`の
`enum`にその名前を追加します。

テーマ層（ウェーブ6）：すべてのトークン（色、フォント、余白、角の丸み、影、
最小サイズ）は`apps/web/src/styles.css`の`:root`ブロックにあり、コンポーネントは
`var(--...)`だけを使います。その上に**テーマパッケージ**（設定`ui.theme_package`：
自由な変数と範囲を限ったCSS）が乗ります。これは再コンパイルなしで読み込まれ、
`validarPaqueteTema`を通ります（`src/core/theme-package.ts`、
`apps/web/src/lib/themePackage.ts`に完全なコピー。CLIは
`pnpm tema:validar archivo.json`）。最小サイズとフォーカスは保護されています。
e2eテストはクラスではなく、ロールと名前で探します。フォーマット、ルール、AI向けの
プロンプト：[テーマのマニュアル](../../../manuales/temas.md)。

### 13.6 デスクトップアプリ（任意）

`apps/desktop`は、同じPWAをTauri 2で包んだWindows、macOS、Linux向けのアプリです。
ローカルの画面で一度だけサーバーのアドレスを尋ね、そのあとウィンドウはそこから
PWAを読み込みます（インターフェース、更新、セッションはブラウザーと同じ）。
OS起動時の自動起動と単一インスタンスが加わります。サーバーのページはネイティブ
機能にアクセスできません（`src-tauri/capabilities/default.json`）。pnpmの
パッケージではなく、`cargo tauri build`でビルドし、各プラットフォームのシステム
ライブラリが必要です（手順は[apps/desktop/README.md](../../../../apps/desktop/README.md)）。
インストールしたPWAと比べた利点（USBプリンター、シリアルポート、自動起動）と
コスト（コード署名、プラットフォームごとのインストーラー）は
[ADR 0009、第2部](../../../adr/0009-rust-rutas-calientes.md#parte-2-app-de-escritorio-con-tauri-2)にあります。

### 13.7 アクセシビリティ

目標はWCAG 2.2 AAです。個人ごとの設定は`lib/a11y.ts`（`me.set_accessibility`で
`wms.app_user.a11y_prefs`に保存。移行150）、`aria-live`による読み上げは
`lib/announce.ts`、音声は`lib/voice.ts`と`rf/VoiceAssist.tsx`、セッションの
通知は`components/SessionTimer.tsx`で、`GET /api/auth/session`と
`POST /api/auth/session/extend`を使います（絶対上限7日、`auth.session_extend`
として監査）。テスト`apps/e2e/tests/accesibilidad.spec.ts`はaxe
（`@axe-core/playwright`）を実行し、重大または致命的な違反があると失敗します。
詳細は[../accesibilidad.md](../../../manuales/accesibilidad.md)にあります。

### 13.8 フローデザイナー：フォーマット、検証、バージョン

**フローデザイナー**の画面（`apps/web/src/pages/Disenador.tsx`）は、ハンディ
ターミナルのフローを図として編集します。ロジックはサーバーにあります：

| ファイル | 中身 |
|---|---|
| `modules/flow-design.ts` | フォーマット（`definitionSchema`）、純粋な検証（`validateFlow`）、図（`buildGraph`、`toMermaid`）、純粋な試し実行（`rehearse`）、ドキュメントのページ（`flowDoc`） |
| `modules/flows.ts` | コマンド`flow.validate`、`flow.rehearse`、`flow.save_draft`、`flow.publish`、`flow.rollback`。クエリ`view.flows`、`view.flow_versions`、`view.flow_doc`、`view.flow_catalog`、`view.rf_flows`（ハンディターミナルが実行するもの） |
| `modules/command-designs.ts` | マクロ（`macro.*`、`view.macros`、`view.macro_versions`）とコマンドの文言（`command_text.*`、`view.command_texts`） |
| `modules/design-store.ts` | `wms.design_version`のバージョン（移行260） |
| `docs/flujos-rf.ts` | 生成されるリファレンスと、ユーザーマニュアルの図 |

```mermaid
flowchart TD
  A(["デザイナーの定義"]) --> B["flow.validate<br/>validateFlowとレジストリのコマンド"]
  B --> C{"エラー？"}
  C -->|はい| D["ステップとインデックスつきの問題"]
  C -->|いいえ| E["flow.save_draft<br/>新しいバージョン（draft）"]
  E --> F["flow.publish<br/>再検証し、前の版を取り下げ、<br/>doc_mdを生成"]
  F --> G["view.rf_flows<br/>倉庫 → 組織 → 工場出荷時 + バリエーション"]
  G --> H(["RfRunnerとrf-engine<br/>（図と同じエンジン）"])
  F -.-> I["flow.rollback<br/>あるバージョンか工場出荷時へ"]
```

**定義のフォーマット**（`wms.design_version.definition`に保存されるもの）：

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

各ステップは、`BASE_FLOWS`のステップと同じプロパティ（`field`、`label`、`input`、
`optional`、`options`、`optionLabels`、`expect`、`prefill`、`default`、`hidden`、
`confirmTwice`、`showIf`、`extra`、`confirm`、`fill`）に加えて`validation`
（`pattern`、`min`、`max`、`maxLength`、`message`）を使います。ハンディターミナルは
先に進む前に、`rf-engine.ts`の`checkValue`でこれを確認します。デザインしない部分は
工場出荷時のフローから来ます（新しいフロー`x_…`では`basadoEn`）：タスクの出どころ
（`taskKind`、`taskSource`）、前段のステップ（`setup`）、明細をまとめるかどうか
（`linesField`）です。フローの権限はコマンドの権限です。

**検証**（`validateFlow`。チャットボットも使うので名前は`flow.validate`で固定）。
`{ ok, problemas[], mermaid, grafo, pasos, flujo }`を返します。各問題には
`nivel`（`error`または`aviso`）、`codigo`、`mensaje`、`paso`（項目）、
`indice`がつきます：

| コード | 確認すること |
|---|---|
| `falta_obligatorio`、`obligatorio_saltable` | 入力の必須項目（レジストリのJSON Schema）がすべて入力されるか、値を持つこと。自動の項目（`warehouseCode`、`taskId`、前段のステップのID、明細）はハンディターミナルが入れます |
| `campo_desconocido`、`campo_automatico`、`paso_repetido` | コマンドがその項目を知っていること。2回入力しないこと |
| `tipo_distinto`、`opcion_invalida`、`sugerido_invalido` | コマンドの**zod**スキーマに対して試します（ステップの型の値、各選択肢、提案値で項目の`safeParse`） |
| `patron_invalido`、`rango_imposible`、`rango_mas_amplio`、`largo_mas_amplio` | ステップの検証が、不可能でなく、コマンドの検証より広くないこと |
| `condicion_invalida`、`paso_inalcanzable`、`condicion_sin_efecto` | 条件`showIf`が存在するデータを使い、その時点で満たしうること（あとで入力するデータでは決して満たされません） |
| `nodo_inalcanzable`、`ciclo_sin_salida` | `buildGraph`のグラフ上で、すべてが開始から到達でき、すべてから「終了」に行けること（`graphReach`） |
| `escaneo_fisico`、`escaneo_quitado` | 工場出荷時のフローの必須スキャンを、理由つきの`escaneosQuitados`なしで外したり、任意、非表示、値つきにしたりしないこと（監査ログに残ります） |
| `mas_pasos` | そのフローの`docs/rf-pasos.ts`のケースを`walk`でたどり、画面数、スキャン数、キー入力数が増えると警告します（テスト`rf-pasos.test.ts`は工場出荷時のフローしか測らず、公開したデザインではテストが壊れないので、ここで警告します） |
| `regla_desconocida`、`regla_archivada`、`regla_inactiva`、`regla_no_corresponde`、`regla_dudosa` | つないだルールが存在し、そのポイント（`PROCESS_COMMANDS`、在庫を動かすコマンドでの`location.validate`、タスクがあるときの`task.assign`）がそのコマンドで起きること |
| `version_nueva`、`titulo_repetido`、`variante_reemplazada`、`almacen_propio` | 衝突：誰かが別のバージョンを保存した（`baseVersion`）、倉庫に同じタイトルの別のフローがある、`ui.rf_variants`のバリエーションがある、独自のデザインを持つ倉庫がある |
| `comando_desconocido`、`comando_no_permitido`、`comando_sin_tarea`、`comando_sin_previo`、`comando_sin_lineas`、`flujo_desconocido`、`falta_base`、`formato` | コマンドが存在し、管理用（`NOT_FROM_RF`）でなく、タスク、前段のステップのID、明細を受け取ること |

独自ルールをつないでも、ルールがいつ実行されるかは変わりません。ルールはすでに、
その適用範囲によってコマンドで適用されています。フローはそれに依存することを
**宣言**するだけで、検証はルールが存在して対応していることを確認し、図にそれを表示します。

**試し実行**（`flow.rehearse`）：`rehearse`（ハンディターミナルと同じ関数
`isVisible`と`autoAnswer`）で定義をたどり、入力を組み立て、
`bus.execute(..., { dryRun: true })`で自分のトランザクションの中でコマンドを試し、
それを取り消します。

**バージョン**（`wms.design_version`。組織ごとのRLS、DELETEなし、保存した定義の
変更を防ぐトリガーつき）。`save_draft`のたびにバージョンを挿入します。`publish`は
それを現在のレジストリとルールに対して再検証し、警告があれば`aceptoAvisos`を求め、
公開中のものを取り下げ、`doc_md`（`flowDoc`のページ）を保存します。`rollback`は、
`toVersion`があればその定義を新しいバージョンにコピーして公開し、`toVersion`が
なければ公開中のものを取り下げます。公開できるのは、デザインとレベルごとに最大1つです
（一意インデックス）。設定`flows.publish_requires_approval`が有効なら、`publish`と
`rollback`は承認を求めます。`version: "ultima"`は最新の下書きを公開します
（環境間の移行が使います。`entorno/secciones.ts`の`disenos`セクション）。

**ずれないドキュメント。** `pnpm docs:generate`は`docs/referencia/flujos-rf.md`
（工場出荷時のフロー。既定で公開されているもの）を書き、ユーザーマニュアルには
マーク`<!-- rf-diagrama-…:inicio -->`の間にフローごとの図を書きます。どちらも
`buildGraph`から作られます。これは各ステップのふるまいをハンディターミナルの
エンジンに問い合わせます。`pnpm docs:check`は、誰かが再生成せずに`ui.ts`のフローを
変えた場合や、新しい工場出荷時のフローが`FLOW_REGIONS`（`src/docs/flujos-rf.ts`）に
ない場合に失敗します。組織が自分のインストールで公開したものは、公開時に
ドキュメント化されます（`view.flow_doc`）。

**マクロ**（`command-designs.ts`）：`{ title, description, params[], steps[] }`。
各ステップは`{ command, input }`で、各値はリテラル、`{ "param": "x" }`、または
`{ "paso": 1, "campo": "lpnCode" }`（前のステップ）です。`validateMacro`は、
破壊的なコマンド、承認つきのコマンド（`ctx.call`の中では飛ばされてしまいます）、
管理用のコマンド、必須データの不足、前方参照、コマンドのzodが受け付けない型を
拒否します。`macro.run`は、同じトランザクションの中で各ステップを`ctx.call`で
呼びます。実行する人について各コマンドの権限を確認し、1つでも失敗するとすべてを
取り消します。式もコードもなく、値をコピーするだけです。

**コードでしかできないこと。** 新しいロジック（独自ルールで表現できないことの検証、
別の方法での在庫移動、計算）、新しいコマンド、新しいタスクの種類、ハンディターミナルの
エンジンの新しいステップや条件の種類、ハンディターミナルの新しい例外ボタン
（`flow-design.ts`の`RF_EXCEPTION_BUTTONS`が、`RfRunner.tsx`にあるものを記述しています）。
これらは、新しいコマンド（17.1）、`local`層の拡張（3.3）、新しい工場出荷時の
フロー（17.2）で行います。画面から任意のコードが実行されることは決してありません。

**名前とよい習慣。** コマンドは英語の小文字で`modulo.accion`（`inventory.relabel_bulk`）。
工場出荷時のフローは英語の短いID（`pick_cluster`）。デザインしたフローは`x_`で
スペイン語（`x_recibir_frio`）。マクロは動詞と目的語（`recibir_y_acomodar`）。
1バージョンに1つの変更をメモつきで。testかdevでデザインと試し実行をし、
パイロット倉庫で公開し、設定パッケージで本番に持っていきます
（[環境のマニュアル](../../../manuales/ambientes.md)）。

### 13.9 システムのプロセスデザイナー（ウェーブ8）

デザイナーの**システムのプロセス**タブ（`/disenador?vista=procesos`、
`apps/web/src/pages/DisenadorProcesos.tsx`）は、ハンディターミナルの画面だけでなく、
プロセス全体を編集します：入庫、棚入れ、循環棚卸、ピッキングと出荷、補充、返品、
在庫移管、外部連携とイベントです。プロセスは**段階**の並びで、各段階はレジストリに
すでにあるコマンドを使います。画面から**プログラミングはしません**。ロジックは各
モジュールにあり、設定するのは、どの段階を使うか、許される範囲でどの順にするか、
任意の段階のどれを有効にするか、どのロールが行うか、条件（品目の分類、荷主、ゾーン）、
承認を求めるか、自動のトリガー、そして各イベントを誰が読むかです。

| ファイル | 中身 |
|---|---|
| `modules/process-design.ts` | 工場出荷時のカタログ（`PROCESSES`。各モジュールの実際のコードから取り出したもの）、フォーマット（`processDefinitionSchema`）、純粋な検証（`validateProcess`）、実際に効果を持つもの（`effectsOf`）、図（`toProcessMermaid`）、ページ（`processDoc`）。`KNOWN_EVENTS`はコードが発行するイベントの一覧です（テストが実際の`ctx.emit`と比べます） |
| `modules/processes.ts` | コマンド`process.validate`、`process.save_draft`、`process.publish`、`process.rollback`。クエリ`view.processes`と`view.process_versions`。ロール、コード、保存済みの設定、独自ルール、Webhookから検証のコンテキストを組み立てます |
| `modules/process-gates.ts` | **実際の効果**：`stageOn`と`triggerOn`が、公開されたバージョン（倉庫 → 組織 → 工場出荷時）をトランザクションごとに1回読みます |
| `kind = 'process'`の`wms.design_version` | バージョン（移行270が260の`CHECK`を広げます）：フローと同じルール（変更不可、レベルごとに公開は1つ、DELETEなし、RLS） |
| `docs/procesos.ts` | `pnpm docs:generate`で生成する`docs/referencia/procesos.md` |

**定義のフォーマット：**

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

工場出荷時の段階とトリガーは`id`で識別します。それらのコマンド、必須かどうか、
最低限の順序（カタログの`despuesDe`）は変えられません。新しい段階とトリガーは
`x_…`のIDを持ち、**記録するだけ**です。

**実際に効果を持つものと、記録するだけのもの。** 公開すると、次の要素は業務を
変えます。モジュールのコードが、処理の前に公開されたバージョンに問い合わせる
（`stageOn`または`triggerOn`）からです。オフは設定より優先されます。オンのときは、
これまでどおり設定が詳細を決めます：

| プロセス | 要素 | 読む場所 | オフにすると |
|---|---|---|---|
| 入庫 | 段階「品質検査」（分類と荷主による条件を受け付けます） | `inbound-core.ts`、`qaPolicyFor` | `inbound.qa_inspection`や仕入先によって保留しません（温度、残存期限、`receive_to_quarantine`で保留されたものは保留のまま） |
| 入庫 | トリガー「入庫時に棚入れを準備」 | `inbound-core.ts`、`createPutawayTask` | 棚入れのタスクは`receipt.release_putaway`まで止まった状態で作られます（`inbound.putaway_release = manual`と同じ） |
| 棚入れ | 段階「中間ゾーンへ運ぶ（2段階）」（分類と荷主） | `inbound-core.ts`、`createPutawayTask` | `inbound.putaway_two_step`が有効でも、最終ロケーションへ直接運びます |
| 循環棚卸 | イベントによる4つのトリガー | `counts.ts`、`triggerCount` | `count.event_triggers`に含まれていても、そのイベントでは棚卸を作りません（手動の依頼は作ります） |
| ピッキングと出荷 | 段階「積み込み完了時の封印」 | `loads.ts`、`load.close` | `load.require_seal`が有効でも封印なしで閉じます（入力された封印は引き続き確認します） |
| ピッキングと出荷 | トリガー「ケースを閉じたらラベル」 | `devices-core.ts`、`printOnPackClose` | `devices.print_on_pack_close`が有効でも印刷しません |
| 返品 | 段階「検品」（分類と荷主） | `returns.ts`、`rma.receive_line` | 良品で印のないものは、そのまま利用可能に戻ります |

それ以外のすべて（実際の効果を持たない段階の順序、ロール、条件、承認、新しい段階と
トリガー、イベントの利用者）は**記録するだけ**です。図、`doc_md`、マニュアルに
残り、画面では各要素に「記録のみ」と表示されます。新しいものに効果を持たせるには
プログラミングが必要です。カタログに`cableado`つきで要素を追加し、モジュールの
該当箇所で`stageOn`/`triggerOn`を呼び、`test/procesos.test.ts`にテストを書きます。

**検証**（`validateProcess`。`{ ok, problemas[], mermaid, efectos[] }`を返します）。
エラーは保存と公開を止め、警告は公開時に承諾します（`aceptoAvisos`）：

| コード | レベル | 確認すること |
|---|---|---|
| `etapa_obligatoria` | エラー | 必須の段階が外されたかオフになっている |
| `orden_imposible`、`ciclo`、`etapa_repetida` | エラー | 先に来るべきものが先に来ること（たとえばピッキングの前に出荷しない）。新しい段階どうしの循環や、段階の重複がないこと |
| `comando_no_existe`、`etapa_desconocida`、`comandos_fijos`、`obligatoria_fija`、`orden_fijo` | エラー | レジストリの実在するコマンドであること。工場出荷時の段階は書き換えられません |
| `rol_no_existe`、`rol_sin_permiso` | エラー | ロールが組織に存在し、その段階の各コマンドの権限を持つこと（`hasPermission`） |
| `condicion_nunca`、`condicion_choca`、`condicion_sin_efecto` | エラー | 存在するコードであること、空でないリスト、分類と荷主に共通の品目があること。必須の段階には条件をつけないこと。実際の効果を持つ段階は、コードのその箇所が評価できる条件だけを受け付けます |
| `aprobacion_imposible` | エラー | コマンドが決して承認を求めない段階に承認を指定している |
| `disparador_duplicado`、`disparador_desconocido`、`disparador_sin_etapa`、`disparador_fijo` | エラー | トリガーの重複がないこと（IDで、または段階と作るものの組み合わせで）。オンのトリガーには、その段階が有効である必要があります |
| `evento_desconocido`、`evento_repetido` | エラー | イベントが`KNOWN_EVENTS`に存在すること |
| `evento_sin_consumidor` | 警告 | 誰も読まない：購読している有効なWebhookも、記録された利用者もない |
| `choque_ajuste` | エラー | 実際の効果を持つ要素がオフなのに、その倉庫に適用されるいずれかのレベルで**保存済みの**設定（既定値ではなく）がそれを求めている。メッセージでどのレベルかを示します |
| `condicion_limita_ajuste`、`control_apagado`、`regla_sin_efecto`、`version_nueva` | 警告 | 条件が、設定の求めるものの一部を外している。管理をオフにすると何が起きるか。オフの段階のコマンドにつながった有効な独自ルール。編集中に別のバージョンが保存された |

公開の**あと**で誰かが設定を変えた場合は、公開されたプロセスが優先され（オフが勝つ）、
次にプロセスを確認したときに`choque_ajuste`として表示されます。

**バージョン、権限、環境。** フローと同じです：`process.edit`で下書きを保存し、
`process.publish`で公開と取り消しを行います（`flows.publish_requires_approval`が
有効なら承認つき）。既定でこれらを持つのは管理者だけで、監督者は閲覧できます
（`view.processes`）。公開するとイベント`process.published`を発行し、`doc_md`を
保存します。公開されたプロセスは、設定パッケージの`disenos`セクションで運ばれます
（`process.save_draft`と`version: "ultima"`での`process.publish`）。

**チャットボット。** 「proceso」と書いたメッセージ（たとえば「en el proceso de
devoluciones apaga la etapa inspeccion」）では、*フロー*モードが`ai-chat.ts`の
`doProcess`を使います。`view.processes`をデータとして読み、モデルが定義の全体を
提案し、それを試し実行の`process.validate`で検証し、提案するのは
`process.save_draft`だけで、それを人が確認します。`process.publish`と
`process.rollback`はチャットから提案されることはありません（`ai.ts`の
`proposableCommands`）。シナリオのテストは、許可されたほかのコマンドと同じように
`process.validate`を呼べます。

**画面の固定名**（テスト、スクリーンショット、マニュアルが使います。日本語表示での
名前を括弧内に示します）：タブ`Pistola (RF)`（ハンディ（RF））と`Procesos del sistema`
（システムのプロセス）。リスト`Procesos`（role `listbox`、プロセスごとに名前つきの
選択肢が1つ）。領域`Diagrama del
proceso`（プロセスの図）と`Pasos del proceso`（プロセスの手順。ボタン`Agregar paso`、
`↑ Subir`、`↓ Bajar`、`Quitar`）。ボタン`Revisar`、`Guardar borrador`、`Publicar`、
`Regresar a una
versión`。状態の領域`Revisión`。テスト：`apps/e2e/tests/disenador-procesos.spec.ts`。

### 13.10 ターミナルモード：ブラウザーなしのVT100/VT220ハンディターミナル

パッケージ`apps/terminal`（TypeScript、Node 22、ゲートウェイと同じく`tsx`で動きます）。
RFのフローをテキストモードで**SSH**（npmのライブラリ`ssh2`、JavaScriptのみ）で
提供し、有効にすれば**telnet**でも提供します（平文のため工場出荷時はオフ）。
サーバーから見ればクライアントの1つにすぎません。`POST /api/auth/login`で
ログインし（Cookieのないクライアントにはトークンを返します）、
`Authorization: Bearer`を送り、冪等キーつきで`/api/queries/*`と`/api/commands/*`を
使います。データベースには触れず、検証も飛ばしません。

```mermaid
flowchart TD
  subgraph Pistola["ハンディターミナル"]
    E["VT100/VT220エミュレーター<br/>キーボードとスキャナー"]
  end
  subgraph Terminal["apps/terminal"]
    SSH["servidor-ssh.ts / servidor-telnet.ts<br/>（通信）"] --> C["conexion.ts<br/>キー、無操作、BEL"]
    C --> S["sesion.ts<br/>RfRunner.tsxと同じロジック"]
    S --> M["サーバーのrf-engine.ts<br/>（nextIndex、buildCommandInput…）"]
    C --> PT["pantalla.ts<br/>レイアウトと最小限の再描画"]
    S --> R["registro.ts<br/>1人に1セッション、再開"]
    S --> A["api.ts<br/>HTTP + Bearer + 冪等性"]
  end
  E <-->|"バイト"| SSH
  A -->|"view.rf_flows、view.rf_scan、<br/>コマンド"| W["WMSのサーバー"]
```

**ロジックを重複させない。** ターミナルは**同じファイル**
`apps/server/src/modules/rf-engine.ts`をインポートします（コピーではありません。
PWAは同一のコピー`apps/web/src/rf/engine.ts`を使い、`rf-pasos.test.ts`が確認します）。
ウェーブ8で、コマンドを組み立てるために`RfRunner.tsx`の中にあったものをここへ
移しました：`buildCommandInput`（コマンドの入力と最終メッセージのデータ）、
`countLine`（棚卸の行）、`doneMessage`、`choiceLabel`、`CHOICE_LABEL`。
`RfRunner.tsx`と`sesion.ts`はこれらの関数を呼ぶので、同じデータなら同じ入力を
送ります。フローは`view.rf_flows`から来るので、カスタマイズのバリエーションや
デザイナーで公開したフローも同じように適用されます。`sesion.ts`が`RfRunner.tsx`から
再現しているもの（両者をそろえておく必要があります）：

| RfRunner.tsxでは | sesion.tsでは | 補足 |
|---|---|---|
| `accept`、`goFrom`、`finish`、`send` | `aceptar`、`goFrom`、`finish`、`enviar` | 同じ順序：GS1、期待値、`checkValue`、二重入力、`needsItemInfo` |
| `lookupItem`（1.5秒の待ち） | `lookupItem` | コードと入庫ごとのキャッシュつきの`view.rf_scan` |
| `take`、`release`、`afterTask` | `tomar`、`soltar`、`afterTask` | `chainNextTask`も同じ |
| 例外ボタン | `excepciones()`（F6） | `pick.short`、`putaway.report_full`、`putaway.pause`、`replenish.short`。`flow-design.ts`の`RF_EXCEPTION_BUTTONS`にあるものです |
| `ruleAsk`（独自ルールのデータ） | `regla`モード | `ruleData`つきで再送します |
| `ScanField`：4キー以上で平均35 ms未満ならスキャン | 文字ごとの`tiempos` | 入庫での`keyed`と「スキャンのみ」を判定します |

ブラウザー版のハンディターミナルに例外ボタンや特別なステップを追加したら、
`sesion.ts`と一致テストにも追加してください。

**画面（`pantalla.ts`）。** `acomodar(vista, ancho, alto)`は、タイトル（右に進み具合）、
本文、メッセージ（本文より優先）、入力欄、フッターをグリッドに割り振ります。最終行の
最終列には決して書きません（画面をスクロールさせる端末があるためです）。
`Pantalla.dibujar`はすでに送ったものと比べ、変わった行ごとに違う部分だけを送ります
（`ESC[f;cH` + テキスト）。使うのは基本的なVT100だけで、カーソル位置の指定と
`ESC[2J`です。色やカーソルの非表示は使いません。`aTexto`は印字可能なASCIIだけを
残し（アクセントを外し、記号を置き換えます）、データに含まれる制御文字を取り除きます
（バーコードがハンディターミナルにエスケープシーケンスを送れないようにするためです）。

**キー（`teclas.ts`）。** `LectorTeclas`は、分割されて届くことがあるバイト列から
キーを組み立てます：Enter（`CR`、`LF`、`CRLF`、`CR NUL`）、削除（`DEL`、`BS`）、
3つの方言のF1〜F12、矢印、Ctrl+文字。GS1-128の`GS`（0x1D）はデータとして
保持します。`mapaDeTeclas`は`TERMINAL_TECLAS`を読み、重複したキーや予約済みの
キーを拒否します。

**セッションと再開。** セッションは接続ではなく、サービスのプロセスの中にあります。
接続が切れると、`registro.ts`がそれを`TERMINAL_RETOMA_MIN`の間保持し、同じユーザーで
入ってきた次の接続に渡します（古いトークンは`/api/auth/logout`で閉じます）。
コマンドを送る前に、キーつきで`pendiente`を保存します。ネットワークが失敗する
（`fetch`が例外を投げる）と`reintentar`モードになり、Enterで**同じキー**を送ります。
サーバーのバスは、二重に適用せずに保存済みの結果を返します（4.2）。サーバーの
セッションがタスクの途中で期限切れになっても（401）、同じ人がログインし直せば
続きから再開します。別の人が入った場合は何も引き継ぎません。1つのセッションの
キー入力は順番に処理します（`cola`）。2つの接続が一瞬同時に触れた場合も同じです。

**セキュリティ。** SSH：ed25519のホストキーは、初回にリポジトリの外の権限600の
ファイルに作られるか（`llaves-terminal/`は`.gitignore`に入っています。Dockerでは
ボリューム）、`TERMINAL_SSH_LLAVE`から読み込みます。`SHA256:`のフィンガープリントは
ログに出ます。`exec`、`sftp`、サブシステム、ポート転送は受け付けません。
`TERMINAL_SSH_CLAVE`は任意です（定数時間で比較）。WMSのパスワードは保存も表示も
しません。失敗回数の上限は、接続ごとに5回と、ハンディターミナルのアドレスごとに
15分あたり`TERMINAL_INTENTOS_MAX`回（`limite.ts`）で、これに加えてサーバーの
アカウントロックがあります。telnetは`TERMINAL_TELNET=true`のときだけで、ログに
警告が出ます。停止時（`SIGTERM`）には取得中のタスクを解放し、セッションを閉じます。

**速度。** `pnpm --filter @almacen/terminal bench`（`apps/terminal/bench/medir.ts`。
CIのパフォーマンスジョブでも実行されます）。プロファイルごとの描画と、本物の
サーバーに対するSSH経由の移動フロー全体を測り、ブラウザー版のハンディターミナルが
行う`fetch`と比べます。開発マシン（Xeon 2.1 GHz 4 CPU、Node 22、2026年12月23日、
150回）での結果：

| 測定 | p50 | p95 |
|---|---|---|
| ステップ切り替えの描画、20×16 | 0.014 ms | 0.024 ms |
| 全画面の描画、80×24 | 0.017 ms | — |
| ターミナル：サーバーなしの画面（移動元のスキャン） | 0.7 ms | 1.0 ms |
| ターミナル：`view.rf_scan`を使う画面（品目） | 7.7 ms | 13.1 ms |
| ブラウザー：`view.rf_scan`の`fetch` | 7.5 ms | 12.2 ms |
| ターミナル：`inventory.move`を使う画面（移動先） | 11.7 ms | 16.6 ms |
| ブラウザー：`inventory.move`の`fetch` | 8.9 ms | 14.7 ms |

ターミナルが加える時間は、コマンドを伴う画面で約3 ms（SSH、サービス、描画）、
クエリでは1 ms未満です。移動フローを一巡すると、ハンディターミナルへ送るのは約340バイトです。
重要な点：SSHソケットに`setNoDelay`がないと、TCPが小さなパケットをまとめるため、
各画面に約87 msかかっていました。そのため`servidor-ssh.ts`と`servidor-telnet.ts`は
これを有効にしています。

**テスト**（`apps/terminal/test`、本物のPostgresを使うvitest、データベース
`<TEST_DATABASE_NAME>_terminal`）：画面（ASCII、プロファイル、再描画、1 ms未満の描画）、
キーと設定（telnetは工場出荷時にオフ）、本物のサーバーに対する20×16のSSH経由の
フロー（入庫、棚入れ、データを求める独自ルールつきのピッキング、棚卸、移動、
検証つきでデザイナーから公開したフロー）、ブラウザー版ハンディターミナルとの一致
（`RfRunner.tsx`と同じようにエンジンをたどり、項目ごとに同じ入力）、切断後の再開、
重複しない同じキーでの再試行、ターミナル1台に1人、無操作、SSHユーザーごとの
16×8プロファイル、NAWSつきのtelnet、16×8でのページ送りのヘルプ、ハンディ
ターミナルごとの試行回数の上限。このパッケージは開発時に`@almacen/server`に依存して
いるので、`pnpm -r test`はサーバーのテストのあとでそのテストを実行します
（データベースは共有しません）。

**やらないこと。** セッションをディスクに保存しません。サービスを再起動すると、
その人はログインし直して明細を最初からやり直します（送信済みのものはサーバーにあります）。
PWAのようなオフライン動作はしません（ターミナル型のハンディターミナルはサービスに
依存し、サービスがWMSに対して再試行します）。マクロはどのハンディターミナルからも
実行しません（設計上ハンディターミナルの外にあります、`NOT_FROM_RF`）。実機の
ハードウェア（ハンディターミナル、エミュレーター）はすべて**シミュレーターでしか
テストしていません**。

## 14. テスト

| 対象 | 場所 | 実行方法 |
|---|---|---|
| サーバー（本物のPostgresに対する単体テストと結合テスト） | `apps/server/test/*.test.ts` | `pnpm test`（`TEST_ADMIN_DATABASE_URL`と`TEST_DATABASE_NAME`を使います） |
| エンドツーエンド、5つの組み合わせ | `apps/e2e/tests/` | `pnpm --filter @almacen/e2e e2e`（[apps/e2e/README.md](../../../../apps/e2e/README.md)） |
| 計画のパフォーマンス | `src/cli/bench.ts` | `pnpm bench`（短縮版は`BENCH_SCALE=0.1`） |
| ハンディターミナルの各コマンドの速度 | `src/cli/bench-rf.ts`、予算は`src/cli/presupuestos-rf.json` | `pnpm bench -- --rf`（この部分だけ。`pnpm bench`の中でも実行されます） |
| 業務の規模 | `src/cli/bench-escalas.ts` | `pnpm bench -- --escenario tienda\|plaza\|almacen` |
| 業種（例外を含む1日分の業務） | `test/nichos.test.ts` | `pnpm test`に含まれます |
| Web（ユーティリティ） | `apps/web/src/lib/*.test.ts` | `pnpm --filter @almacen/web test` |

- `test/helpers.ts`は、まっさらなデータベースを作って移行し、`DELETE`のない
  ロール`wms_app`と組織を作ります（`createTestEnv`）。`run`、`query`、
  `basicWarehouse`、`makeUser`、`otherOrg`、`ledgerMatchesBalances`を提供します。
  `createTestEnv`の呼び出しは1ファイルに1回だけで、ファイルは順番に実行されます。
- 機微なものに触れるテストには、必ず権限の否定テストをつけます。
- Playwright：`desktop-chromium`、`desktop-firefox`、`tablet-webkit`（iPad）、
  `mobile-chromium`（Pixel 7）、`mobile-webkit`（iPhone 14）と、データを投入する
  プロジェクト`setup`。
- Bench：残高の合う10,000件の同時在庫移動、RFコマンドのレイテンシ、2,000明細の
  ウェーブ、エラー3%を含む50,000品目、試し実行での100,000件の残高、ハンディ
  ターミナルの各コマンドの速度（[15.1](#151-パフォーマンスハンディターミナルの速度)を
  参照）。基準を1つでも満たさなければコード1で終了します。
- 規模：店舗（4,000品目、p95 < 300 ms）、ショッピングモール（テナント50、
  同時20、p95 < 500 msで、ほかのテナントの行はゼロ）、倉庫（50,000品目、
  20,000ロケーション、作業者50人。画面 < 1秒、大きなウェーブ < 60秒）。

## 15. CI

`.github/workflows/ci.yml`、pushとPRのたびに実行します。赤のまま`main`に入るものはありません。

| ジョブ | 確認すること |
|---|---|
| `test` | `pnpm typecheck`、`pnpm lint`、生成されたドキュメント（`main`では`pnpm docs:check`、ブランチでは`pnpm docs:generate`。[15.3](#153-自動生成されるドキュメント)を参照）、`pnpm docs:lectura`（パッケージごとのREADME、AGENTS.md、llms.txtと要約。[docs/lectura.md](../../../lectura.md)を参照）、`pnpm docs:enlaces`、`pnpm docs:diagramas`、`pnpm test`、`pnpm build` |
| `e2e` | Chromium、WebKit、FirefoxでのPlaywright、スマホ、タブレット、PC。失敗したらレポートをアップロードします |
| `security` | `pnpm audit --prod --audit-level high`、gitleaks（秘密情報）、semgrep（TypeScript、Node、秘密情報、SQLインジェクション） |
| `rendimiento` | フルサイズでの`pnpm bench`。RFのレイテンシは報告するだけです（下を参照） |
| `respaldo` | デモを投入し、`pg_dump`し、`scripts/restaurar-respaldo.sh`で新しいデータベースに復元して件数を比べます |
| `instalacion` | `scripts/probar-instalacion.sh`：READMEのDockerの手順を時間を計って実行します（30分を超えると失敗） |
| `docker` | イメージをビルドします |

**CIでのRFのレイテンシ。** 計画の目標は、作業者50人が同時に在庫を動かすときの
中央値100 ms未満です。GitHubの無料サーバーは本物のサーバーより3.5倍ほど遅いので、
そこでは200 ms前後になります。そのためCIは`BENCH_LATENCIA_INFORMATIVA=1`で
テストを実行します。レイテンシの行（移動の行と、ハンディターミナルの各コマンドの行。
15.1を参照）は測定され、届かなければ「NO (informativa)」として公開されますが、
`main`への反映は止めません。正しさの行（残高の一致、エラーなし、ウェーブ、試し実行）は
止めます。目標は、本番に近いマシン（4 CPU以上）で次のように確認します：

```bash
pnpm bench   # BENCH_LATENCIA_INFORMATIVAなしで、すべての行を数える
```

2026年12月、4 CPUのマシンで中央値71〜86 msでした。

**Rustか、データベースとの往復を減らすか？** `native/`には、当時の`inventory.move`
（データベースとの往復12回）を、同じ一般的なケースをRustで書いたものと、PL/pgSQL関数を
1回呼ぶものと比べるプロトタイプがあります。すべてがデータベースを同じ状態に
することを求める一致テストつきです。結果：効いているのは言語ではなく往復の回数でした。
往復が1回なら、NodeとRustの差はノイズの範囲に収まり、上限はPostgresのCPUになります。
数値と判断は[ADR 0009](../../../adr/0009-rust-rutas-calientes.md)にあります。関数は
すでにサーバーにつながっています（移行200、
[15.2](#152-移動の高速パスデータベースへの1回の呼び出し)を参照）。プロトタイプは
証拠として残してあります。測定を繰り返す方法は[native/README.md](../../../../native/README.md)にあります：

```bash
cd native/rust && cargo build --release && cd ../../apps/server
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/paridad.ts
BENCH_DATABASE_NAME=almacen_bench_rust pnpm exec tsx ../../native/bench/medir.ts
```

`.github/workflows/capturas.yml`はマニュアルのスクリーンショットを撮り、ブランチ
`capturas`に置きます（[18](#18-マニュアルのスクリーンショット)を参照）。

### 15.1 パフォーマンス：ハンディターミナルの速度

現場で最も気になるのは、スキャンのたびにハンディターミナルが応答するまでの時間です。
`src/cli/bench-rf.ts`はこれをコマンドごとに測ります。専用の倉庫（`R1`、保管
ロケーション1,500、ピッキングロケーション400、品目400）で、**本物の作業者50人**
（ロール`operator`のユーザー）による1日分の作業をつなげて実行します：

入庫を開く → 入庫 → 次のタスク → 棚入れ → 移動 → パレット組み →
パレットごと移動 → 補充 → ピッキング → ケースを開く → 梱包 →
ケースを閉じる → トラックに積む → 棚卸。

各コマンドについて公開するもの：

- データベースへの**クエリ数**と**往復回数**（応答を待たずにまとめて送るクエリは
  1往復と数えます）。この数はマシンに依存しないので、変更の前後を比べるのに使えます。
- **負荷なし**（作業者1人だけ）と**同時50人**での**p50とp95**。
- 負荷中の**NodeのCPU**（100% = 1コアをすべて使用）。

実行方法：

```bash
pnpm --filter @almacen/server bench -- --rf                 # この部分だけ
BENCH_RF_SALIDA=rf.json pnpm --filter @almacen/server bench -- --rf   # 測定値をJSONで保存する
BENCH_RF_VER=pick.confirm pnpm --filter @almacen/server bench -- --rf # 1つのコマンドの各クエリを時間つきで表示する
```

**予算。** `src/cli/presupuestos-rf.json`にあります。既定では、負荷なしのp50 ≤ 50 ms
（p95 ≤ 100）、同時50件のp50 ≤ 100 ms（p95 ≤ 300）です。2つのコマンドには、
理由をファイルに書いたうえで個別の予算があります：明細の入庫（棚入れの推奨を
計算するため。同時50件で ≤ 250 ms）とパレット組み（≤ 200 ms）です。CIでは
これらの行は報告するだけで、正しさの行（すべてのコマンドが正常に終わり、在庫の
台帳が合う）は止めます。

**2026年12月23日の測定。** マシン：4 CPU（Intel Xeon 2.1 GHz）、16 GB、Linux、
同じマシン上のPostgres 16、Node 22。Nodeのプロセスは1つ。ほかのプロセスとマシンを
共有していました。フルサイズで2回実行した平均（コマンドごとに負荷なし40サンプル、
同時50件で350サンプル）。時間の単位はミリ秒です。

| 画面 | コマンド | クエリ数 | 往復回数 | 負荷なしp50 | 負荷なしp95 | 同時50件p50 | 同時50件p95 | NodeのCPU | 達成 |
|---|---|---|---|---|---|---|---|---|---|
| 入庫（開く） | `receipt.open` | 15 | 11 | 3 | 4 | 43 | 65 | 118% | はい |
| 入庫 | `receipt.receive_line` | 39 | 25 | 21 | 26 | 216 | 265 | 70% | はい（個別の予算） |
| 次のタスク | `task.next` | 13 | 9 | 5 | 8 | 47 | 62 | 84% | はい |
| 棚入れ | `putaway.confirm` | 26 | 14 | 6 | 8 | 69 | 91 | 111% | はい |
| 移動 | `inventory.move` | 26 | 12 | 3 | 4 | 58 | 79 | 124% | はい |
| パレット組み | `lpn.build` | 42 | 24 | 16 | 25 | 154 | 184 | 76% | はい（個別の予算） |
| パレットごと移動 | `lpn.move` | 32 | 17 | 6 | 9 | 84 | 109 | 98% | はい |
| 補充 | `replenish.confirm` | 26 | 14 | 4 | 6 | 68 | 103 | 114% | はい |
| ピッキング | `pick.confirm` | 34 | 20 | 9 | 12 | 124 | 158 | 99% | **いいえ**（同時50件でp50 124） |
| 梱包（ケースを開く） | `pack.open` | 11 | 7 | 3 | 4 | 27 | 40 | 95% | はい |
| 梱包 | `pack.add` | 18 | 14 | 4 | 5 | 48 | 65 | 101% | はい |
| 梱包（ケースを閉じる） | `pack.close` | 21 | 12 | 8 | 14 | 65 | 86 | 89% | はい |
| トラック積み込み | `load.scan` | 18 | 11 | 8 | 11 | 69 | 90 | 68% | はい |
| 棚卸 | `count.submit` | 19 | 15 | 5 | 6 | 62 | 79 | 88% | はい |

読み方：

- **負荷なしでは、すべて大きな余裕で達成しています**（最も遅い入庫で21 ms）。
- **同時50件ではCPUが支配します。** Nodeのプロセスは1コアをすべて使い切り
  （NodeのCPUの列）、Postgresが残りの3コアを使います。そのためピッキングは124 msに
  なります。作業者50人以上に向けて次に試すべきことは、CPUを増やすことです：
  Postgresを別のマシンに置くか、プロキシの後ろにサーバーのインスタンスを2つ置くか
  （そのための移行のロックはすでにあります）。どちらもまだ測定していません。
- 往復回数は、同じマシンでは重要度が下がり（1回あたり0.1ミリ秒単位）、データベースが
  別のマシンにあるとずっと重要になります（1回あたりネットワークの所要時間、LANで
  0.5〜2 ms）。

**最適化したこと（2026年12月）。** ルールもメッセージも変えていません：

| コマンド | クエリ数 | 往復回数 | 同時50件 p50 / p95 |
|---|---|---|---|
| `receipt.receive_line` | 116 → 39 | 104 → 25 | 358 / 415 → 216 / 265 |
| `pick.confirm` | 35 → 34 | 24 → 20 | 145 / 219 → 124 / 158 |
| `lpn.build` | 47 → 42 | 40 → 24 | 162 / 196 → 154 / 184 |
| `count.submit` | 29 → 19 | 26 → 15 | 77 / 97 → 62 / 79 |
| `load.scan` | 20 → 18 | 17 → 11 | 81 / 107 → 69 / 90 |
| `pack.close` | 23 → 21 | 20 → 12 | 73 / 90 → 65 / 86 |
| `lpn.move` | 33 → 32 | 21 → 17 | 87 / 107 → 84 / 109 |
| `pack.add` | 21 → 18 | 18 → 14 | 51 / 66 → 48 / 65 |

- **トランザクションごとの多階層の設定**（`core/config.ts`）：品目のレベル
  （品目×倉庫、分類、ファミリー、荷主）を4回ではなく1回のクエリで取り出し、
  保存済みの値はキーごとではなくレベルごとに読みます。全般的な値はコマンドごとに
  1回、品目やロケーションごとの値は1回ずつです。設定、分類、ファミリー、
  品目×倉庫を変えるコマンドは`forgetConfigCache(ctx.tx)`を呼びます。
- **独立した読み取りをまとめる**（`Promise.all`）：棚入れの推奨、ピッキング、LPN、
  ケースを閉じる処理、積み込み、予定重量。エラーの順序が重要な場合は
  `core/settle.ts`を使います。各読み取りは自分のエラーを保存し、いつもの順序で
  投げます。`FOR UPDATE`は常に最初に送り（`.execute()`）、後ろの読み取りが
  すでにロックされた行を見るようにします。
- **コマンドごとに1回**：倉庫（`warehouseForCommand`）、品目（`itemForCommand`）、
  ロックなしの入庫は、適用範囲、承認、ハンドラーがそれぞれ求めても1回だけ読みます。
- **待ち行列のないウェーブ締め**：以前は、未完了のタスクが500未満だと、ピッキングの
  たびにウェーブをロックし、50人のピッキング担当者が順番待ちになっていました。
  今はコミット後にもう一度確認します（`core/after-commit.ts`）。最後に確定した人が
  ほかの人のタスクを見てウェーブを閉じます。試し実行やインポートではロックを残します。
- **独自ルール**は、コマンドの最初の往復（バス）で読みます。
- **インデックス**（移行160）：棚入れのABC分類のための倉庫ごとの最近のピッキングと、
  組織ごとの全般的な設定。

変更を測るには：同じマシンで、ほかの重いプロセスなしに、前後で`pnpm bench -- --rf`を
実行し、まずクエリ数と往復回数の列（マシンに依存しません）、次に時間を比べます。

### 15.2 移動の高速パス（データベースへの1回の呼び出し）

`inventory.move`は現場で最もよく使われるコマンドです。移行200以降、一般的なケース
（ロット、シリアル、ブロック、特別なルールがない場合）は、バスと同じトランザクションの
中で、関数`wms.mover_rapido()`への**1回の呼び出し**で記録されます。バスは変わりません。
入力を検証し、権限、倉庫、ユーザーを確認し、冪等キーつきでログを開き、最後にそれを
閉じます。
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

（バス（zod、権限、倉庫、ログ）→ inventory.moveのハンドラー → moverRapido()：
1. データベースに行かずに確認する（スイッチ、試し実行、スキャンされたロット/シリアル/荷主、
コードで書いた移動先のルール、独自ルール）、2. SELECT wms.mover_rapido(...)で1往復。
一般的なケースなら残高、在庫移動記録、イベントを書き込み、そうでなければ何も書かずに
{"normal": "<motivo>"}を返す。理由が「通常のパス」を示せば、いつものapplyMovementへ。）

- **結果は常に同じ。** 一般的でないことがあると、関数はそれをまねようとしません。
  理由を返し、ハンドラーは`applyMovement`に進み、いつもの結果かエラーメッセージを
  返します。最も複雑なもの（温度、危険物、重量、容積、寸法、ラック、グループ、
  独自ルール、安全基準）は常に通常のパスを通ります。移行280は200の関数を置き換え
  ました。寸法が1つでもあれば物理的な上限として数え、ラックのロケーションも同様です。
  組織が安全基準を1つでも設定していれば、理由「normas de seguridad por ubicación」
  （ロケーション別の安全基準）が出ます（6.5節）。
- **スイッチ：** 設定`inventory.move_fast_path`（組織または倉庫、既定でオン）。
  オフにすると、移動は以前とまったく同じ処理をし、余計なクエリは1つも発生しません。
  ある倉庫でオフにするには：

  ```bash
  # コマンドsetting.set
  { "key": "inventory.move_fast_path", "scopeKind": "warehouse", "scopeCode": "CEDIS1", "value": false }
  ```
- **これを守るテスト**（サーバーのテストスイート全体と一緒に実行されます）：
  - `test/mover-paridad.test.ts`：データベースの同一のコピーを2つ用意し、一方は
    高速パスをオフ、もう一方はオンにして、同じステップを実行します（一般的な在庫移動
    310件と、50件を超える特別なケース。各理由に1件以上で、移行280の安全基準のものも
    含みます）。各ステップで同じ結果またはエラー、想定どおりのパス、最後に同一の
    データベース（残高、台帳、ログ、イベント、失敗、監査ログ）を求めます。
  - `test/mover-guardia.test.ts`：誰かがTypeScriptの移動の検証（`applyMovement`、
    `core/location-rules.ts`、`core/owner-scope.ts`、`core/custom-rules.ts`、
    `core/storage-groups.ts`、ハンドラーの検索）を、高速パスについて確認せずに
    変えると失敗します。

**移動のルールを追加・変更する方法**（`src/core/mover-rapido-reglas.ts`の冒頭で
さらに詳しく説明しています）：

1. いつもどおりTypeScriptで変更します。
2. `pnpm exec vitest run test/mover-guardia.test.ts`を実行します。どの関数が
   変わったかと、その新しいハッシュを教えてくれます。
3. 高速パスがそれをどう扱うかを決めます。最も簡単で常に正しいのは、そのケースを
   通常のパスに回すことです：新しい移行で、`wms.mover_rapido_hechos`と
   `wms.mover_rapido_motivo`を、それを持つ最新の移行（現在は280）からコピーして
   置き換え（`CREATE OR REPLACE`）、独自の理由つきで条件を追加します。ルールが
   移動で起こりえない場合（たとえば入庫にしか適用されない）は、`no_aplica`として
   宣言するだけで十分です。
4. `REGLAS_MOVER`で宣言し、新しいハッシュを`FUNCIONES_VIGILADAS`にコピーします。
5. それを発動させるステップを`test/mover-paridad.test.ts`に追加し、2つのテストを実行します。

**2026年12月23日の測定**（上と同じ4 CPUのマシンで、ほかのプロセスと共有。
`pnpm bench`の全体を、まず`BENCH_CAMINO_RAPIDO=0`で、続けてオンで実行）：

| 測定 | オフ（以前と同じ） | オン |
|---|---|---|
| 同時50件で10,000件の在庫移動 | 毎秒615件 | 毎秒925件 |
| 同時50件での移動の中央値 / p95 | 78 / 111 ms | 51 / 77 ms |
| bench-rf：クエリ数 / 往復回数 | 26 / 12 | 10 / 6 |
| bench-rf、同時50件 p50 / p95 | 85 / 109 ms | 55 / 73 ms |
| bench-rf：同時50件でのNodeのCPU | 121% | 73% |
| bench-rf、負荷なし p50 / p95 | 7 / 10 ms | 9 / 12 ms |

「負荷なし」の行が悪く出るのは測り方のせいです。60接続のプールは順番に使われ、
45サンプルのそれぞれが、まだ関数が実行されていない接続に当たり、その接続で一度だけ
コンパイルと実行計画の作成（5〜9 ms）を払います。温まった状態で1件ずつ実行すると、
移動は3.5〜4 msで、通常のパスの6〜8 msより速くなります。自分のマシンで比べるには：

```bash
BENCH_CAMINO_RAPIDO=0 pnpm --filter @almacen/server bench -- --rf   # オフ
pnpm --filter @almacen/server bench -- --rf                          # オン
```

詳細、各判断の理由、今後の候補：[ADR 0009、
更新](../../../adr/0009-rust-rutas-calientes.md#actualización-ola-6-se-conectó-la-función-sql-de-mover)。

### 15.3 自動生成されるドキュメント

**自動で生成されるもの。** `pnpm docs:generate`（`apps/server/src/cli/docs.ts`）は、
コードから次を書き出します：`docs/MAPA.md`、`docs/openapi.json`、`docs/referencia/`
フォルダー全体（モジュールごとに1ページで、各コマンドとクエリ、型と例つきの入力、
権限、承認、破壊的かどうか、コードに現れるエラー。設定のカタログ。既定の権限と
ロール。移行したばかりの一時データベースから読んだ、領域ごとのER図つきのテーブルと列。
outboxのイベントと機器の契約）、`docs/CAMBIOS.md`（コミットメッセージから、日ごとに
まとめたもの）、ユーザーマニュアルのハンディターミナルのステップ表、そしてルートの
`MAPA-DEL-REPO.md`と`llms.txt`（すばやく読むためのもの。[docs/lectura.md](../../../lectura.md)を参照）。
すべてに「手で編集しない」という注意がつき、GitHubは生成物として表示します
（`.gitattributes`）。`main`と`capturas`以外のブランチへのpushのたびに、フロー
`.github/workflows/docs.yml`がこれを再生成し、変わっていれば同じブランチに
コミット`docs: regenerada`を作ります（フローのトークンを使うので、ほかのフローは
起動せず、ループになりません）。そのため、pushのあとは先に進む前に`git pull`して
ください。`main`には何も書き込みません。ジョブ`test`が`pnpm docs:check`を実行し、
古いものが残っている、ページが余っている、コマンド、クエリ、設定に説明がない、の
いずれかで失敗します（メッセージでどれかを示します）。各テーブルの説明は
`COMMENT ON TABLE`から取ります（移行210）。新しいテーブルは、同じ移行で自分の
コメントをつけます。自分のマシンで生成するには、Postgres（`TEST_ADMIN_DATABASE_URL`
または`DOCS_ADMIN_DATABASE_URL`）とgitの履歴が必要です。2つのブランチを統合するときに
生成ファイルで衝突したら、手で解決せずに、`pnpm docs:generate`を実行してアップロード
してください。

**引き続き手で書くもの。** マニュアル（ユーザー、管理、技術、アクセシビリティ、機器）、
`docs/procesos/`のガイド、`integraciones.md`、`migracion.md`、ADR、`AGENTS.md`、
各パッケージのREADME、目次は、理由、手順、判断を説明するもので、コードからは
生まれません。変更がフローに触れるなら、同じコミットでそのマニュアルを更新し、
生成されたリファレンス（または変更に含まれる`docs/referencia/`の差分）を見て、
どの名前、項目、権限、設定が変わったかを確認してください。`CAMBIOS.md`はコミットの
たびに変わるので、フローはそれだけのためにコミットを作りません。次のドキュメントの
変更と一緒に更新され、`docs:check`は、それに触れた最後のコミットの前に作られた
バージョンを受け入れます（そのコミットは自分自身を一覧に載せられないためです）。

## 16. バックアップ、復元、運用

```mermaid
flowchart TD
  A(["毎日のpg_dump -Fc"]) --> B["respaldo-externo.sh：ageで暗号化し<br/>Object Lockつきでs3へ"]
  P(["WALアーカイブ：PITR"]) --> Q["restaurar-a-un-instante.sh"]
  B --> C["verificar-respaldo-externo.sh<br/>別のマシンから"]
  C --> D["restaurar-respaldo.shで<br/>新しいデータベースへ。上書きはしない"]
  Q --> E
  D --> E["pnpm check：チェーン、残高、<br/>最小権限"]
  E --> F{"すべてOK？"}
  F -->|はい| G(["信頼できるバックアップ"])
  F -->|いいえ| H(["そのコピーは信頼しない：<br/>OPERACION.md"])
```

本番環境のこと（Docker Composeのプロファイル`backup`によるバックアップ、新しい
データベースへの復元、更新、監視、キーとパスワードのローテーション、インシデントからの
復旧）はすべて[docs/OPERACION.md](../../../OPERACION.md)にあります。コードを保守する人に
とっての要点：

- `pg_dump -Fc`は、データ、キュー、outbox、監査ログのすべてをバックアップします。
- `scripts/restaurar-respaldo.sh <archivo> <base nueva>`は既存のデータベースに
  決して上書きせず、最後に`check`を実行します。
- 移行は起動時に自動で実行され（`MIGRATE_ON_START`、既定でオン）、2つの
  インスタンスが同時に移行しないようPostgresのロックを使います。
- 外部バックアップ：`scripts/respaldo-externo.sh`（イメージ`docker/backup/Dockerfile`、
  サービス`backup-externo`）はageの公開鍵で暗号化し、Object Lockつきでs3に
  アップロードします。`scripts/verificar-respaldo-externo.sh`は別のマシンから
  それをダウンロードし、復号して復元します。PITR：`docker-compose.pitr.yml`
  （WALのアーカイブ）と`scripts/restaurar-a-un-instante.sh`。`scripts/prueba-pitr.sh`は
  CIが実行するエンドツーエンドのテストです（ジョブ`pitr`）。

### 16.1 サーバーに侵入されたときの防御

```mermaid
flowchart TD
  A(["アプリの接続を持つ攻撃者"]) --> B{"何を試みる？"}
  B -->|DELETE、TRUNCATE、DROP、<br/>トリガーの無効化| C(["42501：権限なし"])
  B -->|盗んだアカウントで<br/>大量の破壊的操作| D(["ユーザーの凍結とアラート"])
  B -->|ディスクの暗号化や削除| E["サーバーの外にある<br/>変更不可で暗号化されたバックアップ"]
  E --> F(["攻撃の前の<br/>時点に復元"])
  B -->|外部連携の署名を再利用| G(["使用済みの署名：拒否"])
```

アクセスレベルごとの脅威モデルは[docs/seguridad.md](../../../seguridad.md)にあります。
コードを保守する人向けには：

- **データベースでの最小権限。** `db/migrate.ts` › `grantAppRole`は、アプリのロール
  （`APP_DB_ROLE`、既定は`wms_app`）に`SELECT, INSERT,
  UPDATE`だけを与え、それ以外は与えません。スキーマに対する`DELETE`、`TRUNCATE`、
  `TRIGGER`、`REFERENCES`、`CREATE`はありません。どのテーブルの所有者でもないので、
  `DROP`も`ALTER`も、トリガーの無効化もできません。`core/privilegios-db.ts`がこれを
  確認し（`cli/check.ts`と`GET /api/doctor`が使います）、`test/seguridad-ataques.test.ts`が
  アプリの接続で各攻撃を試み、エラー`42501`を期待します。
- **異常な操作。** `core/anomalias.ts`がしきい値を定め（設定`security.anomaly_*`）、
  `wms.command_log`と`wms.security_event`（移行170：ログインの失敗とエクスポート、
  追記のみ）で数え、アラートとイベント`security.anomaly`を作ります。
  `registerPeriodic`で1分ごとに実行されます（`modules/security.ts`）。アーカイブしたり
  権限を変えたりする新しいコマンドは、命名規則（`*.archive`、`user.*`、`role.*`、
  `apikey.*`、`setting.*`）に従っていれば自動で対象になります。従っていなければ
  `COMMAND_PATTERNS`に追加してください。
- **外部連携。** HMAC署名は`safeEqual`（定数時間）で比較し、時間枠は5分です。
  使用済みの署名は、別の`message_id`では受け付けません
  （`inbox_message.signature_sha256`、一意インデックス）。
- **MFA。** `security.mfa_required_roles`は`"*"`（すべての権限を持つ人なら誰でも）を
  受け付けます。すでにMFAがある場合、`me.mfa_begin`は現在のコードを求めます。

### 16.2 オブザーバビリティ

ログ、トレース、エラー追跡、メトリクスを、有料サービスを必須にせずに提供します。
すべてアプリとPostgresだけで動き、外部の部品（OpenTelemetryコレクター、Prometheus、
Grafana、Sentry、GlitchTip）は変数1つで有効になります。コードは
`apps/server/src/obs/`にあります。

**以前あったものと、追加したもの（ウェーブ7）。** 以前からあったもの：コマンドのログ
（`wms.command_log`）、失敗（`wms.command_failure`）、チェーン化された監査ログ
（`wms.audit_log`）、セキュリティイベント（`wms.security_event`）、機器のログ
（`wms.device_journal`）、Webhookの配信（`wms.webhook_delivery`）、`GET /api/doctor`、
`pnpm check`。足りなかったもの：想定外のエラーは`console.error`でしか出ず（形式も
コンテキストもなし）、リクエストとそのコマンド、イベント、ジョブを結びつけるコードが
なく、Web、ハンディターミナル、ゲートウェイのエラーはサーバーに届かず、メトリクスも
ありませんでした。

```mermaid
flowchart LR
  W(["Webまたはハンディターミナル"]) -->|"POST /api/commands/..."| M["observeHttp：トレースを開き<br/>x-trace-idを返す"]
  M --> B["バス：測定するステップ<br/>準備、ハンドラー、コミット"]
  B -->|"set_config wms.trace_id"| DB[("command_log、command_failure、<br/>outbox_event、job：trace_id")]
  DB --> K["ワーカー：ジョブも<br/>同じトレースを引き継ぐ"]
  B --> L["JSONログ<br/>（stdout）"]
  B --> E["error_group<br/>（失敗したとき）"]
  W -->|"ブラウザーのエラー<br/>POST /api/client-errors"| E
  G(["ゲートウェイ"]) -->|"POST /api/devices/errors"| E
  B --> R["メモリ上のステップ<br/>（view.trace）"]
  R -.->|"OTEL_EXPORTER_OTLP_ENDPOINTがあれば"| O(["OpenTelemetryコレクター"])
  E -.->|"SENTRY_DSNがあれば"| S(["SentryまたはGlitchTip"])
  P(["Prometheus"]) -->|"GET /metrics"| X["metricas.ts"]
```

**JSONログ（`obs/log.ts`）。** 出来事ごとに1行のJSONを標準出力に書きます（エラーと
警告はstderrへ）。Docker、systemd、Loki、CloudWatchでそのまま使えます。項目：
`time`、`level`、`msg`、`traceId`、そして出来事に応じて`orgId`、`user`（内部ID）、
`command`、`ms`、`result`、`code`。出来事：`comando`（コマンドごとに1つ。成功は
debug、拒否はinfo、失敗はerror）、`comando_lento`（info。`LOG_SLOW_COMMAND_MS`以上
かかったもの、既定500）、`consulta`（debug）、`peticion`（成功ならdebug、拒否ならinfo、
失敗ならerror）、`trabajo`、`error_inesperado`、`worker_fallo`。成功をdebugにする
理由：作業者50人が同時に使うと、すべてのハンディターミナルのスキャンごとに1行
書くことで、サーバーの負荷が最大14 %増えました（`pnpm bench --rf`で測定）。
メトリクスはすべて数えます。コマンドの入力は記録**しません**（顧客のデータを含む
ことがあるためです）。すべて`redact()`を通ります。名前が機微な項目（パスワード、
トークン、Cookie、メール、電話、住所、カード…）を隠し、文字列の中の`Bearer`
トークン、`aa_`キー、機器の`aad_`トークン、`sk-`キー、メールアドレス、URL内の
パスワードも隠します。変数：`LOG_LEVEL`（`debug`、`info`、`warn`、`error`、
`silent`。既定は`info`、テストでは`silent`）と`LOG_FORMAT`（`json`または`texto`）。

**トレース（`obs/trace.ts`）。** 各HTTPリクエストには、16進数32文字（W3C形式）の
追跡コード（トレースコード）があり、`AsyncLocalStorage`で受け渡されます：

- **すべての**応答のヘッダー`x-trace-id`と、エラーの本文（`error.traceId`）で返されます。
  Webは「追跡コード：4f3a9c1e」と表示し（最初の8文字。タップすると全体をコピーします）、
  ハンディターミナルはエラーの下に表示し、音声では読み上げません。
- 呼び出し側が有効な`traceparent`（W3C）や`x-trace-id`を送れば、そのトレースを
  引き継ぎます。おかしな値は無視します。
- バスは、組織を設定するのと同じクエリで`wms.trace_id`を設定します（データベースとの
  往復は増えません）。`command_log`、`command_failure`、`outbox_event`、`job`の
  `trace_id`列は、`DEFAULT`で自動的にこれを取り込みます（移行240）。移動の高速パスの
  SQL関数も同じです。
- ワーカーは各ジョブを、`job.trace_id`が持つトレースの中で実行します。Webhookの配信は
  イベントのトレースを引き継ぎ、受け取るシステムに`traceparent`と`x-trace-id`を送ります。
- 測定するステップ（スパン）：リクエスト、`comando <nombre>`、`preparar`（検証、
  権限、ログ）、`handler <nombre>`、`subcomando <nombre>`（`ctx.call`）、
  `commit`、`después del commit`、`consulta <nombre>`、`trabajo <tipo>`。
  `view.trace`のために、最新の`TRACE_BUFFER_SIZE`件（1000）のトレースをメモリに
  保持します。`OTEL_EXPORTER_OTLP_ENDPOINT`があれば、さらにJSONのOTLP/HTTPで
  コレクターにまとめて送ります（`obs/otlp.ts`。OpenTelemetryのパッケージは使いません。
  `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`、`OTEL_EXPORTER_OTLP_HEADERS`、
  `OTEL_SERVICE_NAME`も使えます）。コレクターが応答しなければ、誰も止めずに
  バッチを捨てます。

**エラー追跡（`obs/errores.ts`、テーブル`wms.error_group`）。** 各エラーは
フィンガープリントでまとめます：発生元、コード、場所（コマンド、画面、機器）、数字、ID、
引用符内の文字列を除いたメッセージ、行番号とWebのファイルのハッシュを除いたスタックの
1行目です。グループには、件数、最初と最後の発生時刻、最新5件の追跡コード、最後の
ユーザー、バージョンを保存します。レベル：`error`（失敗：500、Webの例外、機器の停止、
再試行を使い切ったジョブ）と`aviso`（コマンドの業務上の拒否：残高なし、権限なし、
不正なデータ）。発生元：

| 発生元 | 送るもの |
|---|---|
| `servidor` | 失敗した各コマンドについてバス（`obs/comandos.ts`）。コマンドの外の失敗について`app.onError`。コミット後のジョブ |
| `worker` | 最後の試行のジョブ。失敗したワーカーの部分（最大で5分に1回） |
| `web`、`pistola` | `apps/web/src/lib/errores.ts`：ブラウザーで捕捉されなかったエラーとAPIの500エラーを、`POST /api/client-errors`で送ります（セッションがある場合のみ、IPごとに`CLIENT_ERROR_RATE_PER_MINUTE`、既定30、最大16 KB、`?consulta`を除いたパス） |
| `gateway` | `apps/gateway`：ログの各`ERROR`を、機器のトークンを使って`POST /api/devices/errors`で送ります（同じメッセージは1分に1回、1分に30件まで） |

書き込みがユーザーを止めることはありません。待たずに送り、同じエラーが続けて
起きたときは1回の書き込みにまとめます。メッセージとスタックは、保存の前に
`redactText`できれいにします。解決済みのグループがまた起きると、自動で再び開きます。
任意：`SENTRY_DSN`があれば（SentryまたはGlitchTip。GlitchTipはフリーで同じ形式を
使います）、`error`レベルのものはそこにも送ります。フィンガープリントごとに1分に
最大1件で、内部IDだけを含めます。

クエリとコマンド（`modules/observabilidad.ts`。権限`support.view`と
`support.resolve`、既定のロールは`support`「Soporte técnico」（技術サポート）。
技術的なメッセージは意図して`view.*`には開放していません）：

- `view.errors`（{ level, source, search, includeResolved, sinceHours, limit }）
  → `trace_id`、`where`、`username`、`message`、`count`、
  `first_seen_at`、`last_seen_at`を持つグループ。組織を持たないエラーは、
  `*`を持つ人だけが見られます。
- `view.trace`（{ traceId }。全体か最初の8文字）→
  `commands`、`failures`、`events`、`jobs`、`errors`、`steps`（名前、開始、
  ミリ秒での所要時間）。メモリ上のステップは、データベースがそのコードがその組織の
  ものだと確認した場合だけ表示します。
- `error.resolve`（{ fingerprint, note }）。

**メトリクス（`obs/metricas.ts`、`GET /metrics`）。** Prometheusのテキスト形式で、
パッケージは使いません。`METRICS_TOKEN`があれば`Authorization: Bearer`を求めます。
トークンがなければ、同じコンピューターか、プロキシを経由しないプライベートIPにだけ
応答します（`METRICS_ENABLED=false`で無効になります）。本番環境では、トークンが
なければ`GET
/api/doctor`が警告します。メトリクス：

| メトリクス | 測るもの |
|---|---|
| `wms_command_duration_seconds{command,result}` | コマンドごとのヒストグラム（1 ms〜10秒）。`result` = ok、error、replayed、dry_run、pending_approval |
| `wms_command_errors_total{command,code}` | コードごとの失敗したコマンド |
| `wms_query_duration_seconds{query,result}` | クエリのヒストグラム |
| `wms_http_requests_total{method,status}` | クラスごとのリクエスト（2xx、4xx、5xx） |
| `wms_errors_total{source,level}` | 発生元ごとの追跡したエラー |
| `wms_outbox_pending`、`wms_outbox_oldest_seconds` | outboxのキューと、最も古いイベントの経過時間 |
| `wms_jobs{status}`、`wms_jobs_finished_total{kind,result}` | キュー待ちまたは実行中のジョブと、終わったジョブ |
| `wms_worker_runs_total{loop,result}`、`wms_worker_last_ok_timestamp_seconds{loop}` | ワーカーの実行回数と、各部分の最後の成功 |
| `wms_error_groups_open`、`wms_database_up` | 24時間以内の未解決のエラーと、データベースが応答するかどうか |
| `process_resident_memory_bytes`、`process_uptime_seconds`、`nodejs_eventloop_delay_p99_seconds` | メモリ、稼働時間、イベントループの遅延 |

存在しないコマンド名やクエリ名は`desconocido`として数えるので、誰も勝手な系列を
作れません。人に関するデータを含むラベルはありません。

**Docker Composeのプロファイル`observabilidad`**（既定でオフ）：
`docker compose --profile observabilidad up -d`で、OpenTelemetryコレクター
（`docker/observabilidad/otel-collector.yaml`）、トレースを見るためのJaeger、
Prometheus（`prometheus.yml`、`app:8080/metrics`を読みます）、ダッシュボード
「almacen-abierto」を読み込み済みのGrafana（1分あたりのコマンド数、コマンドごとの
p95レイテンシ、コード別と発生元別のエラー、outbox、ジョブ、ワーカー、サーバーの遅延）を
起動します。`.env`に`OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4318`と
`GRAFANA_ADMIN_PASSWORD`を設定してください。ポート（3000、9090、16686）は
`127.0.0.1`でしか待ち受けません。イメージはバージョン固定です。このプロファイルの
イメージはCIではテストしていません。

**速度への影響。** 成功したコマンドは、データベースとの往復を1回も増やしません。
コードは、組織を設定していたクエリに乗っています。メモリ上のステップがいくつかと
ヒストグラムへの加算が増え、ログの行はdebugレベルか、コマンドが遅かったときにしか
組み立てません。失敗したコマンドは、`error_group`への書き込みが1回増えますが、
それを待ちません。`pnpm bench --rf`（ハンディターミナルの14コマンド、同じ
コンピューター、ウェーブ7）で測定すると、14コマンドすべてでクエリ数と往復回数は
以前と同じで、最も近い実行どうしでレイテンシは3〜5 %上でした（たとえば負荷なしの
`inventory.move`は12.1対10.6〜12.1 ms、同時50件のp50は67対60〜65 ms）。これは
そのマシンのノイズの範囲内で、変更なしの2回の実行でも最大15 %ばらつきました。
コマンドごとの行をinfoレベルにすると、同時50件でコストが7〜14 %に増えました。
そのためdebugにしています。

**コードを追加する人へ。** サーバーでは`console.log`ではなく、必ず`obs/log.ts`の
`logger`を使ってください。ステップを測るには`span('nombre', attrs, fn)`を、
サポートが見るべきエラーは`trackError(sql, {...})`を使います。テストは
`apps/server/test/observabilidad.test.ts`にあります。

### 16.3 AIアシスタント：許可リスト、確認、ブロック

AIアシスタント（チャットボット）はシステムへの入り口の1つなので、バスの鍵に加えて
独自の鍵を持っています。ユーザー向けの詳細とロールごとの表は
[チャットボットのマニュアル](../../../manuales/chatbot.md#seguridad-qué-puede-y-qué-no-por-rol)にあります。

- **ブロックリストではなく許可リスト。** `apps/server/src/modules/ai-seguridad.ts`は
  `CHAT_COMMANDS`（各コマンドとその用途：`propone`、`ensayo`、`interno`）、
  `SCENARIO_COMMANDS`（取り消されるシナリオの計画専用）、`CHAT_QUERIES`を宣言します。
  `NUNCA`は2つ目の網で（`user.`、`role.`、`setting.`、`import.`、
  `safety_exception.`、`device.`、`flow.publish`のような接頭辞）、すべてに優先します。
  `revisarComando(services, nombre, uso)`は、破壊的なものと秘密情報を返すものも
  拒否します。新しいコマンドは、誰かがリストに追加するまでチャットには入りません。
  テスト`test/chatbot-seguridad.test.ts`は、リストが`NUNCA`とぶつからないことを確認します。
- **本物のユーザー。** 読み取りはすべて`runQuery(sql, registry, actor, …)`、実行は
  すべて`bus.execute(actor, …)`か`dryRun`による試し実行で、常にその人のアクター
  （権限、適用範囲、組織と荷主ごとのRLS、承認）を使います。チャットを使うのは
  `kind = 'user'`のアクターだけです。
- **確認。** `saveProposal`は`wms.ai_chat_log.proposal`に、32バイトのランダムな
  トークンのSHA-256ハッシュ（`tokenHash`）、内容のハッシュ（組織、人、コマンド、
  キーを並べた入力の`contentHash`）、`expiresAt`を保存します。画面はトークンを
  一度だけ受け取ります。`confirmProposal`は`{ proposalId, token, confirmText }`
  （`.strict()`）だけを受け付け、
  `pg_advisory_xact_lock(hashtextextended('chat:<id>', 0))`のもとで、所有者、
  トークン（`timingSafeEqual`）、ハッシュ、許可リスト、試し実行、期限、使用済みかどうかを
  確認します。シナリオの計画も同じルールに従います（`runScenarioPlan`）。
- **データはデータとして。** `asData()`は読み取ったものを`<datos>`で包み、`<`を
  エスケープします。コマンドを提案するステップはデータベースのデータを受け取りません。
  `explainErrorAi`と`suggestMappingAi`も、外から来るエラーと列を包みます。
- **上限。** `conTopes()`は、各ターンをモデル呼び出し4回、入力100 000文字、
  応答60 000文字に制限します。人ごと（分と日）と組織ごとの割り当ては`checkLimits`に
  あり、メッセージの上限は8000文字です。ルート`/api/ai/*`も、同じルールで
  `guardedAi`を通ります。
- **秘密情報。** `sinSecretos()`は、名前が秘密情報らしい環境変数（`KEY`、`SECRET`、
  `TOKEN`、`PASSWORD`…）の値と、`obs/log.ts`の`redactText()`が認識するものを
  取り除きます。応答、エラー、ログの各行に適用されます（`proposal`は除きます。
  これは実行される内容で、ハッシュで守られています）。
- **ログ。** ブロックのたびに`kind = 'bloqueo'`の行（移行300）が残り、
  `result.motivo`と`result.detalle`を持ちます。試みを確認するには：
  `{ "kind": "bloqueo" }`で`view.ai_chat_log`。

AIアシスタントが新しいコマンドを提案できるようにするには：用途と安全である理由
（記録が残る、取り消せる、人が確認する）を添えて`CHAT_COMMANDS`に追加し、
`test/chatbot-seguridad.test.ts`にケースを、チャットボットのマニュアルの表に行を追加します。

## 17. レシピ：機能の追加のしかた

どのレシピでもその前に：コードはシンプルにしてスペイン語でコメントをつけ、名前は英語、
SQLは常にテンプレート`sql\`…\``, nada de `DELETE`は使わず、
コマンドごとにテストを1つ書きます。
全員向けではなく自分の倉庫向けのカスタマイズなら、`src/local/`で行ってください。

### 17.1 コマンド

```mermaid
flowchart LR
  A(["src/modulesのr.command"]) --> B["zodスキーマ、scope、<br/>needsApproval、destructive"]
  B --> C["ロールに権限を追加"]
  C --> D["テスト：正常系、例外、<br/>権限の否定テスト"]
  D --> E["pnpm docs:generate"]
  E --> F{"CIは緑？"}
  F -->|いいえ| D
  F -->|はい| G(["統合の準備完了"])
```

1. モジュール（`src/modules/<proceso>.ts`）を選ぶか、`registerX(r)`で新しく作って
   `modules/index.ts`の`coreModules`に追加します。
2. 3.2のように`r.command({...})`でコマンドを宣言します。在庫を動かすなら
   `applyMovement`を、調整可能なルールを読むなら`resolveSetting`を使います。
3. 機微なものなら、`needsApproval`と/または`destructive: true`。
4. 該当するロールに権限を追加します（基本のロールは`modules/security.ts`にあり、
   `admin`は`*`を持ちます）。
5. `apps/server/test/<proceso>.test.ts`でテストします：正常系、各例外、権限の否定テスト。
6. `pnpm docs:generate`でMAPA.mdとopenapi.jsonを更新します（CIが求めます）。
7. AIアシスタントは、許可リストに追加するまでそれを見**ません**
   （[16.3](#163-aiアシスタント許可リスト確認ブロック)を参照）。

小さな例：冷蔵室の温度アラートで、あるロットの在庫をすべて保留にします（ケース全体は
[コールドチェーンのマニュアル](frio.md)を参照）。

```ts
r.command({
  name: 'camera.excursion_hold',
  description: 'Retiene los lotes de una cámara por una excursión de temperatura, con motivo.',
  input: z.object({ warehouseCode: code, zoneCode: code, reason: z.string().min(5).max(300) }),
  async scope(i, ctx) {
    return { warehouseId: (await warehouseByCode(ctx.tx, ctx.orgId, i.warehouseCode)).id };
  },
  async handler(ctx, i) {
    // ゾーン内で残高のあるロットを探し、コアのコマンドで保留にする。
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

（ドキュメント用の例です。コピーする前に、移行でテーブル名と列名を確認してください。）

### 17.2 RFフロー

```mermaid
flowchart LR
  A(["BASE_FLOWSのオブジェクト"]) --> B["taskKind、expect、setup、done"]
  B --> C["rf-pasos.tsのケースと予算"]
  C --> D["pnpm docs:generate：<br/>マニュアルの表"]
  D --> E["重要ならuiとe2eのテスト"]
  E --> F(["完了"])
  A -.->|既存のものを変えるだけ| G(["カスタマイズのバリエーション、コード不要"])
```

1. `modules/ui.ts`の`BASE_FLOWS`にオブジェクトを追加します。`id`は一意、
   `command`は存在しなければならず、各`field`はその入力の項目でなければなりません。
   例：実際の`move`フロー：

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
2. タスクを処理するなら`taskKind`（`pick`、`putaway`、`count`、`replenish`、
   `yard_move`）と、タスクでスキャンを導く`expect`/`prefill`を、先に何か（入庫など）を
   開くなら`setup`を指定します。
3. `done`メッセージ（何をしたか）をつけ、いつも当てはまるわけではない任意のステップに
   `showIf`か`extra`の印をつけます（任意のステップだけ。テストが確認します）。
4. `src/docs/rf-pasos.ts`にケースを、`test/rf-pasos.test.ts`に予算を追加し、
   マニュアルの表のために`pnpm docs:generate`を実行します。`test/ui.test.ts`で、
   フローが存在し、その項目がコマンドのものであることをテストします。重要なフローなら、
   `apps/e2e/tests/`に一連の操作のテストも追加します。
5. 自分の倉庫向けに既存のフローを変えたいだけなら、コードには触れません：
   **フローデザイナー**（13.8）、**カスタマイズ**のバリエーション（`ui.rf_variants`）、
   省略設定（`ui.rf_speed`）を使います。
6. 図が生成されるよう、`src/docs/flujos-rf.ts`の`FLOW_REGIONS`にフローを追加します
   （ユーザーマニュアルの該当セクションにマーク`<!-- rf-diagrama-…:inicio -->`も追加）。
   `pnpm docs:check`がこれを求めます。

### 17.3 設定

```mermaid
flowchart LR
  A(["defineSetting：key、default、<br/>schema、scopes"]) --> B["ハンドラーでresolveSetting"]
  B --> C["設定と/api/metaに表示される"]
  C --> D{"現在のふるまいを変える？"}
  D -->|はい| E(["DECISIONES.mdに記録"])
  D -->|いいえ| F(["完了"])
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
// ハンドラーの中で：
const max = (await resolveSetting<number | null>(ctx.tx, ctx.orgId, MI_AJUSTE.key, { warehouseId, zoneId })).value;
```

設定は**設定**画面と`GET /api/meta`に自動で表示されます。`scopes`は慎重に選んで
ください。利用者がそれを指定できるレベルになります。既定値が現在のふるまいを変える
なら、[DECISIONES.md](../../../DECISIONES.md)に記録してください。

### 17.4 コードで書くルール

```mermaid
flowchart LR
  A(["registerCodeRuleを使う<br/>src/local/mi-regla.ts"]) --> B["loadLocalModules"]
  B --> C["evaluateはカタログのアクション<br/>またはnullを返す"]
  C --> D{"エラーを投げる？"}
  D -->|はい| E["onError：ignoreまたはblock"]
  D -->|いいえ| F(["コアのあとで実行される"])
```

1. `registerCodeRule`を呼ぶ`ModuleRegistrar`を持つ`src/local/mi-regla.ts`を作ります
   （`src/local/ejemplo-regla.ts`をコピーしてください。再読み込みできるよう、最初に
   `unregisterCodeRule`を呼んでいます）。
2. `src/local/index.ts`の`loadLocalModules()`に追加します。
3. `get('item.sku')`、`get('location.contents.skus')`などで項目を読みます
   （`view.rule_catalog`と同じもの）。`db`は読み取り専用です。
4. カタログのアクション（`block`、`warn`、`require_approval`、
   `require_field`、`prefer_locations`…）か`null`を返します。
5. 失敗で業務を止めたくなければ、`onError: 'ignore'`にします。
6. `test/reglas-propias.test.ts`の「regla en código」のようにテストします。

ルールは**独自ルール**に読み取り専用で、ログつきで表示されます。

### 17.5 データベースの移行

```mermaid
flowchart LR
  A(["新しいNNN_nombre.sql"]) --> B["org_id、protect_table、RLS、<br/>変わらないならforbid_update"]
  B --> C["pnpm db:migrateとテスト"]
  C --> D(["wms_appは削除なしの<br/>権限を受け取る"])
  A -.->|適用済みのものを編集| X(["決してしない：別のものを作る"])
```

1. 次の番号で新しいファイル`apps/server/src/db/migrations/NNN_nombre.sql`を作ります
   （現在の最新は`130_administracion.sql`）。適用済みの移行は**決して**編集せず、
   別の移行を作ってください。
2. 新しいテーブルにはそれぞれ：`org_id uuid NOT NULL REFERENCES wms.organization(id)`、
   `SELECT wms.protect_table('wms.x'::regclass);`、`org_isolation`によるRLS
   （6.1）、荷主を保存するなら`090_owner_rls.sql`の荷主のポリシー。変更してはいけない
   記録なら、`CREATE TRIGGER immutable BEFORE UPDATE …
   EXECUTE FUNCTION wms.forbid_update();`。
3. 共有の`CHECK`（状態、在庫移動の種類、タスクの種類）を広げるには、
   `SELECT wms.extend_in_check('wms.tabla'::regclass, 'columna',
   ARRAY['nuevo']);`（移行080）を使います。ほかの移行が追加したものを残します。
4. `pnpm db:migrate`とテストを実行します。移行が終わると、`wms_app`は削除なしの
   権限を受け取ります。

```sql
-- 140_lecturas_camara.sql：冷蔵室の温度の読み取り値（例）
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

### 17.6 画面

```mermaid
flowchart LR
  A(["pages/MiPantalla.tsx"]) --> B["読み取りにuseSession、useQuery、<br/>書き込みにcommand"]
  B --> C["PageHead、DataTable、ResultNotice"]
  C --> D["App.tsxで権限つきのルートとメニュー"]
  D --> E["pantallas.spec.tsのRUTASにルート"]
  E --> F(["スマホ、タブレット、PCで<br/>テスト済み"])
```

1. `apps/web/src/pages/MiPantalla.tsx`。`useSession()`（選んだ倉庫と
   `can(permiso)`）、読み取りに`useQuery(nombre, entrada, habilitado)`、書き込みに
   `command(nombre, entrada)`を使い、結果は`ResultNotice`で表示します
   （`done`、`pending_approval`、エラーを表示できます）。
2. `components/ui.tsx`のコンポーネント：`PageHead`（アイコン、タイトル、1行の説明）、
   `DataTable`（検索、並べ替え、CSV）、`Kpi`、`Notice`、`StatusBadge`、`Empty`。
3. `App.tsx`に：ルート（`<Route path="/mi-pantalla" …>`）と、該当するグループの
   メニュー項目を、それを表示する権限つきで追加します。自分の行だけを追加してください。
4. `apps/e2e/tests/pantallas.spec.ts`の`RUTAS`にルートとタイトルを追加します。
   こうするとスマホ、タブレット、PCでテストされます（JavaScriptのエラーがなく、
   横にはみ出さないこと）。
5. 現場で毎日使う画面なら、スクリーンショットの一覧に追加します。

最小限の構成（`pages/Labor.tsx`にならったもの）：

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

## 18. マニュアルのスクリーンショット

```mermaid
flowchart LR
  A(["mainへの統合"]) --> B["capturas.yml：デモ、シミュレーション<br/>した日々、Playwright"]
  B --> C["バリエーションごとに<br/>PC、タブレット、スマホ"]
  C --> D[("ブランチcapturas：<br/>1コミット、置き換え")]
  D --> E(["GitHub上のマニュアルが<br/>リンクする"])
  D --> F["pnpm capturas:bajar"]
  F --> G(["ローカルのdocs/img、<br/>.gitignoreに入っている"])
```

スクリーンショットはフロー`.github/workflows/capturas.yml`が撮ります。デモを投入し、
業務の日々をシミュレーションし、サーバーを起動し、`apps/e2e/playwright.capturas.config.ts`で
PC（1366×860）、タブレット（iPad Mini）、スマホ（Pixel 7）でアプリをたどります。
画像はブランチ`capturas`に置かれ（実行のたびに置き換わる1つのコミット）、
**`main`には決して置きません**。マニュアルとREADMEは、そのブランチの完全なアドレス
`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<nombre>.png?raw=true`で
リンクしているので、コピーしなくてもGitHub上で表示されます。オフラインで見るには、
`pnpm capturas:bajar`（`scripts/bajar-capturas.sh`）がブランチを`docs/img/`に
コピーします（`.gitignore`に入っています）。`pnpm docs:enlaces`
（`apps/server/src/cli/enlaces-docs.ts`、CIで実行）は、リンクされた各スクリーンショットの
形式が正しいか、ローカルのコピーがあればそれが存在するかを確認します。READMEとdocsの
内部リンクとアンカーも確認します。命名規則：

```
<variante>/<tamaño>/<nombre>.png      (en la rama capturas; docs/img/ si la bajas)
  variante: estandar | farmacia | frio | moda | refacciones
  tamaño:   escritorio | tableta | celular
  nombre:   login, rf-menu, rf-recibir, rf-surtir, rf-contar, rf-mover, rf-mover-paso,
            menu-celular, apariencia y la ruta sin diagonal (inventario, tareas, pedidos…);
            chatbot-* y disenador-* (una por función, solo en estandar)
```

（ブランチcapturasでは、またはダウンロードしたらdocs/img/では、バリエーション/サイズ/名前.png。
バリエーションは5つの業種、サイズはPC・タブレット・スマホ、名前はログイン、RFの各画面、
スマホのメニュー、外観、スラッシュを除いたルート、そしてestandarだけにある機能ごとの
chatbot-*とdisenador-*です。）

業種別のものは、それぞれの業種のテーマで`pnpm seed:nicho <nombre>`から撮ります。

AIアシスタント（`chatbot-*`）とデザイナー（`disenador-*`）のものは、
`apps/e2e/capturas/asistente-disenador.capturas.ts`から機能ごとに1枚撮ります
（一覧は`recorrido.ts`）。AIアシスタントは環境によってふるまいが違うので、Playwrightの
設定は同じデータベースの上にサーバーをさらに2つ起動します。1つは`APP_ENV=pruebas`
（ポート8093。シナリオのテストが実行できます）、もう1つは`APP_ENV=produccion`
（8094。実行にはCONFIRMARが必要で、シナリオは拒否されます）で、どちらも移行と
ワーカーなしです。公開したものは、終了時に工場出荷時の状態に戻します。

**新しいスクリーンショットとCI。** スクリーンショットの撮影にはActionsの時間が約11分
かかるので、スクリーンショットのフローは`main`に届いたとき（または「Run workflow」で
手動）だけ実行します。pushごとのCIでは、`pnpm docs:enlaces`を
`DOCS_CAPTURAS_FALTANTES=aviso`で実行します。まだブランチ`capturas`にない
スクリーンショットへのリンクは、エラーではなく警告になります。公開が終わると、
スクリーンショットのフローは`pnpm docs:enlaces`を厳格モードで実行します。マニュアルが
存在しない画像にリンクしていれば、そのフローは`main`で赤になります。ローカルでは、
`scripts/puerta-local.sh`も厳格に確認します（`git fetch`でブランチ`capturas`を
取得した状態で）。手動での実行方法：[apps/e2e/README.md](../../../../apps/e2e/README.md)。

## 19. AIを使ったカスタマイズ

```mermaid
flowchart LR
  A(["AIへの依頼"]) --> B["AGENTS.mdと下の表の<br/>ファイルを渡す"]
  B --> C["AIがブランチで変更する。<br/>できればsrc/localで"]
  C --> D{"差分にDELETE、連結したSQL、<br/>秘密情報、新しい依存関係がある？"}
  D -->|はい| X["取り除くよう頼む"]
  X --> C
  D -->|いいえ| E["typecheck、lint、test、<br/>画面に触れたならbuildとe2e"]
  E --> F{"すべて緑？"}
  F -->|いいえ| C
  F -->|はい| G(["デモで試して統合"])
```

どのアシスタント（Claude、ChatGPT、Gemini、Copilot、Cursor）でも、コンテキストを
渡せば手伝ってくれます。[AGENTS.md](../../../../AGENTS.md)は、破ってはいけないルールと
どのファイルを見ればよいかを説明します。必ず渡してください（Claude Codeは`CLAUDE.md`で
自動的に読み込みます）。

| 変えたいもの | 渡すファイル |
|---|---|
| コードを書かずに自分の倉庫のルール | `docs/procesos/reglas-propias.md`、`view.rule_catalog`の出力、ブロックしたいことの例 |
| コードで書くルール | `AGENTS.md`、`src/local/ejemplo-regla.ts`、`src/core/custom-rules-schema.ts`、`test/reglas-propias.test.ts` |
| コマンドでの追加の検証 | `AGENTS.md`、`src/local/index.ts`、そのコマンドのモジュールとテスト |
| 新しいコマンド | `AGENTS.md`、`docs/MAPA.md`、最も似たモジュールとそのテスト、`test/helpers.ts` |
| RFフロー | `src/modules/ui.ts`（`BASE_FLOWS`）、`apps/web/src/rf/RfRunner.tsx` |
| 画面 | `apps/web/src/App.tsx`、似たページ、`components/ui.tsx`、`apps/e2e/tests/pantallas.spec.ts` |
| 色とブランド | `apps/web/src/lib/themes.ts`、`src/modules/ui.ts`の`themeSchema` |
| テーマパッケージ（コードに触れない外観の変更） | `docs/manuales/temas.md`（推奨プロンプトつき）、`docs/temas/plantilla.json`。`pnpm tema:validar`で検証 |
| 外部連携のマッピング | `docs/integraciones.md`、実際のメッセージの例、送り先のコマンドのスキーマ（`GET /api/meta`） |
| データベースの移行 | `AGENTS.md`、`011_import_column_maps.sql`、`080_vas_tipos_y_estados.sql`（`extend_in_check`のため） |

コピーして使える指示の例：

- 「AGENTS.mdを読んでください。ローカル層（src/local/）で、品目が分類CONTROLADOSの
  とき、メモを必須にする`before`拡張を`inventory.adjust`に追加してください。コアには
  触れないでください。createTestEnvを1回だけ使って、apps/server/test/local.test.tsに
  テストを書いてください。」
- 「AGENTS.mdとsrc/local/ejemplo-regla.tsを読んでください。1つのロケーションに同じ
  品目の異なるロットが3つを超えて入るのをブロックする、コードで書くルールを
  `location.validate`に書いてください。onErrorは'ignore'にしてください。
  loadLocalModulesに追加し、4つ目のロットをブロックし、棚卸と訂正は通すことをテストしてください。」
- 「BASE_FLOWSに、古いLPNと新しいLPNをスキャンするステップで
  `inventory.lpn_relabel`を呼ぶRFフロー「パレットのラベル貼り替え」を追加してください。
  項目がコマンドの入力に存在することを確認し、ui.test.tsにテストを追加してください。」

変更を受け入れる前に：差分を確認し（`DELETE`、連結したSQL、秘密情報、新しい依存関係が
ないこと）、`pnpm -r typecheck`、`pnpm lint`、`pnpm test`を実行し、画面に触れたなら
`pnpm --filter @almacen/web
build`とe2eも実行します。ブランチで、デモ（`pnpm db:seed`）を使って試してください。

## 20. 環境変数

すべて`.env.example`にあります。秘密情報は、リポジトリにも監査ログにも入れません。

| 変数 | 用途 | 既定値 |
|---|---|---|
| `POSTGRES_PASSWORD`、`WMS_APP_PASSWORD` | Docker Composeがデータベースとロール`wms_app`を作るときに使うパスワード | （必須） |
| `MIGRATION_DATABASE_URL` | スキーマの所有者。移行だけを行う | `DATABASE_URL` |
| `DATABASE_URL` | アプリ。`wms_app`として接続（削除なし） | （必須） |
| `DATABASE_POOL_SIZE` | プロセスごとの接続数 | 10 |
| `IMPORT_VALIDATE_CONCURRENCY` | データ移行のバッチで同時に試し実行する行数（各行がプールの接続を1つ使います） | 4 |
| `APP_DB_ROLE` | 権限を与えるときのアプリのロール名 | `wms_app` |
| `PORT`、`HOST` | 待ち受ける場所 | 8080、0.0.0.0 |
| `WEB_DIST` | ビルドしたWebアプリのフォルダー | `../web/dist` |
| `MIGRATE_ON_START` | 起動時に移行する | `true` |
| `WORKER`、`WORKER_ONLY` | このプロセスでワーカーを止める、またはワーカーだけを動かす | `true`、`false` |
| `SETUP_TOKEN` | Webから組織を作れるようにする。空 = コンソールからのみ（推奨） | 空 |
| `TRUST_PROXY` | プロキシの後ろで本当のIPを読む | `false` |
| `SECURITY_DESTRUCTIVE_MAX`、`SECURITY_DESTRUCTIVE_WINDOW_MINUTES` | 連続操作による凍結 | 10分で30件 |
| `RATE_LIMIT_PER_MINUTE`、`LOGIN_RATE_LIMIT` | IPごとの上限 | 600、20 |
| `DEVICE_RATE_LIMIT_PER_MINUTE` | 外部機器ごとのリクエストの上限（ルート`/api/devices/*`） | 1200 |
| `NODE_OPTIONS=--conditions=almacen-dist` | Dockerイメージに最初から入っています。コンパイル済みの機器の契約を使います | （イメージ内） |
| `<SECRETO>_SECRET` | 各エンドポイントのHMACの秘密鍵（`secretEnv`で自分が決める名前、16文字以上） | — |
| `EDI_INBOX_DIR` | EDIの取引先用のSFTPフォルダー | 空 |
| `WEBHOOK_ALLOW_PRIVATE` | ローカルネットワークへのWebhook | `false` |
| `AI_PROVIDER`、`AI_BASE_URL`、`AI_MODEL`、`AI_API_KEY`、`ANTHROPIC_API_KEY` | 任意のAIアシスタント（`anthropic`、`openai-compatible`、`simulado`）。Anthropicの場合、既定のモデルは`claude-opus-5-5` | オフ |
| `AI_KEY_<NOMBRE>`、`AI_URLS_PERMITIDAS`、`AI_HOSTS_LOCALES`、`AI_RATE_LIMIT_PER_MINUTE`、`DOCS_DIR` | チャットボット：組織ごとのキー、許可するアドレス、内部ネットワークとみなすもの、1分あたりの上限、マニュアルのフォルダー。[チャットボットのマニュアル](../../../manuales/chatbot.md#6-proveedores-cada-organización-elige-el-suyo)を参照 | 空、空、空、30、リポジトリの`docs/`（Dockerでは`/app/docs`） |
| `ADMIN_PASSWORD` | `create-org`で尋ねずに使う最初の管理者のパスワード | ターミナルで尋ねる |
| `LOG_LEVEL`、`LOG_FORMAT` | ログのレベルと形式（[16.2](#162-オブザーバビリティ)） | `info`、`json` |
| `METRICS_TOKEN`、`METRICS_ENABLED` | `GET /metrics`のトークン。`false`で無効 | 空（内部ネットワークのみ）、`true` |
| `OTEL_EXPORTER_OTLP_ENDPOINT`、`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`、`OTEL_EXPORTER_OTLP_HEADERS`、`OTEL_SERVICE_NAME` | トレースをOpenTelemetryコレクターに送る | オフ、`almacen-abierto` |
| `LOG_SLOW_COMMAND_MS` | 成功したコマンドを何ms以上でinfoレベルのログに出すか（`comando_lento`） | 500 |
| `TRACE_BUFFER_SIZE` | `view.trace`のためにメモリに保持する最近のトレース | 1000 |
| `SENTRY_DSN` | エラーをSentryやGlitchTipにも送る | オフ |
| `CLIENT_ERROR_RATE_PER_MINUTE` | IPごと1分あたりのWebのエラー | 30 |
| `GATEWAY_LOG_FORMAT` | 機器ゲートウェイのログを`json`にする | テキスト |
| `TERMINAL_*` | ターミナルモード（VT100/VT220ハンディターミナル）：SSHのポート、画面のプロファイル、アクセント、キー、telnetのオフ、ホストキー。全一覧は[管理 13.5](../administracion/estandar.md#135-ターミナルモードvt100vt220エミュレーターのハンディターミナルsshまたはtelnet)と[13.10](#176-画面)にあります | 表を参照 |
| `TEST_ADMIN_DATABASE_URL`、`TEST_DATABASE_NAME` | テスト | `postgres://postgres:postgres@localhost:5432/postgres`、`almacen_test` |

## 21. 技術用語集

| 用語 | ここでの意味 |
|---|---|
| コマンド | 書き込む操作。名前、スキーマ、権限、ハンドラーを持ち、バスで実行されます |
| クエリ | 名前のついた読み取り（`view.*`、`report.*`） |
| 層 | `core`、`plugin`、`local`：誰がコマンドを拡張したか |
| 冪等キー | コマンドを繰り返しても効果が重複しないようにする識別子 |
| 試し実行（`dryRun`） | すべてを実行してから取り消し、保存せずに結果を見ること |
| 在庫移動記録 | 移動元から移動先への在庫の、変更不可の記録 |
| 残高 | ロケーション、品目、荷主、ロット、シリアル、LPN、状態ごとの現在の在庫。在庫移動記録の合計 |
| LPN | 物理的なコンテナ（パレット、ケース、トート）のラベル。別のLPNの中に入れられます |
| SSCC | 物流単位を表す18桁のGS1コード |
| Outbox | 変更と一緒に書き込み、あとで公開するイベントのテーブル |
| RLS | Row Level Security：データベースが組織と荷主ごとに行を絞り込みます |
| 設定 | レベルを持つ設定可能な値（`defineSetting`） |
| 独自ルール | フックポイントで評価される、JSONまたはコードで書いた倉庫のルール |
| フックポイント | 独自ルールが評価される、工程の中のタイミング |
| RFバリエーション | 設定として保存した、ハンディターミナルのフローの変更 |
| PWA | インストールでき、オフラインでも動くWebアプリ |
| ZPL | Zebraのラベルプリンターの言語 |
