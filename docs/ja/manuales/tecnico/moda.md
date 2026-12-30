<!-- fuente: docs/manuales/tecnico/moda.md bd580013d10a -->
# 業種別技術マニュアル：ファッションとEC

[Español](../../../manuales/tecnico/moda.md) · [English](../../../en/manuales/tecnico/moda.md) · [简体中文](../../../zh-CN/manuales/tecnico/moda.md) · **日本語** · [Português](../../../pt-BR/manuales/tecnico/moda.md) · [Deutsch](../../../de/manuales/tecnico/moda.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

almacen-abiertoを、衣料品と靴のECセンターに合わせる方法です。プログラミングなしで
何を設定したか、何をプログラミングする必要があるか（特に、スタイルのバリエーションと
してのサイズ）、シナリオをどう投入してテストするかを説明します。先に
[標準の技術マニュアル](estandar.md)を読んでください。プロセスとその出典は
[docs/procesos/nichos.md、3.9節と3.10節](../../../procesos/nichos.md#39-moda-y-calzado)にあります。

ブランド**Paso Firme**、顧客、送り状番号、数量は架空のものです。商品は実在します
（Flexiの靴とLevi's 501のパンツ。出典は`src/demo/nichos/productos.ts`にあります）。

| 1〜2点の出荷オーダー | 1点ずつの梱包 |
|---|---|
| ![ネット注文](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | ![ファッションでの梱包](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/empaque.png?raw=true) |

## 1. この業種が求めることと、システムでの対応

| 必要なこと | 対応方法 | 種類 |
|---|---|---|
| スタイル + 色 + サイズごとに1SKU | スタイル415306ブラウンの11SKU（サイズ25〜30、ハーフサイズあり）、`attributes: { estilo, color, talla, temporada }`つき | データ |
| サイズを取り違えないよう1区画に1SKU | `allowMixedItems: false`のゾーン`PICK` | データ |
| 区画間の短い動線 | ロケーション生成時に`pickPath: 'serpentine'` | データ |
| マスターケースでの保管在庫 | ゾーン`RES`（`kind: case`）と`inbound.putaway_zone_codes = ["RES"]` | 設定 |
| 1〜2点の出荷オーダーが大量 | 出荷オーダー単位のウェーブ、スキャンによるピッキング | コア |
| 1点ずつスキャンする必須の梱包 | `outbound.require_packing = true`、`outbound.pack_scan_each = true` | 設定 |
| カタログの配送用ケース | `carton.type_set` ECO-ZAP（36×24×14 cm、5 kg）とECO-MED（40×30×25 cm、10 kg） | データ |
| ピッキング時に空のロケーション | `pick.location_empty`：棚卸を求め、別のロケーションから再引当します | コア |
| 梱包時のサイズ違い | `pack.add`は出荷オーダーにないものを拒否します | コア |
| 多い返品 | RMA（`rma.create`、`rma.receive_*`、`restock`つきの`rma.inspect`）と`returns.window_days = 30` | コア + 設定 |
| マトリックスの親としてのスタイル（サイズ展開の一括登録、スタイルごとの在庫） | ファミリーで一部対応。コマンドとクエリがありません（3.1を参照） | 要プログラミング |
| 出荷オーダーに応じたケースの選択 | コードのルール（3.2を参照） | 要プログラミング（例あり） |
| 吊り下げ衣料、プットウォール | 未対応（3.3を参照） | 要プログラミング |

## 2. 設定したこと（プログラミングなし）

出典：`apps/server/src/demo/nichos/moda.ts`、コマンドだけで組み立てています。

### 2.1 ゾーンとロケーション

| ゾーン | コード | ロケーション | 属性 |
|---|---|---|---|
| 1点ずつのピッキング | `PICK` | 通路P1とP2、4段、3ポジション | `kind: shelf`、ロール`pick`、1区画1SKU、蛇行の動線 |
| 保管在庫（マスターケース） | `RES` | 通路R1、3段、2ポジション | `kind: case`、ロール`storage` |

### 2.2 分類と設定

分類`MOD-CALZADO`と`MOD-ROPA`。

| 設定 | レベル | 値 | 効果 |
|---|---|---|---|
| `outbound.require_packing` | 倉庫MOD | `true` | 閉じたケースなしでは出荷しない |
| `outbound.pack_scan_each` | 倉庫MOD | `true` | 1スキャンが1点。数量は手入力しない |
| `inbound.putaway_zone_codes` | 倉庫MOD | `["RES"]` | 入庫したものは保管在庫へ |
| `returns.window_days` | 倉庫MOD | 30 | 期間外のRMAは承認を求める |
| `ui.theme` | 倉庫MOD | プリセット`pasarela` | Paso Firmeのプラム色 |

初期在庫（各SKUをその区画に）は、実際のデータ移行と同じように読み込みます：
試し実行と承認つきで、CSVから`inventory.load`します。

### 2.3 既存の仕組みでスタイルを扱う

プログラミングなしでも、ファミリーの階層（部門 → ファミリー → サブファミリー）を
使ってスタイルごとにまとめられます：

```text
item_family.create { code: "CALZ", name: "靴", level: "department" }
item_family.create { code: "SNEAKER", name: "カジュアルスニーカー", level: "family", parentCode: "CALZ" }
item_family.create { code: "EST-415306", name: "スタイル415306 ブラウン", level: "subfamily", parentCode: "SNEAKER" }
item.family_assign { familyCode: "EST-415306", skus: ["MOD-FX-415306-CAF-25", "MOD-FX-415306-CAF-25.5", "..."] }
```

こうすると、設定やルールをスタイルに一度指定すれば、そのサイズが継承します。属性
`estilo`は、ルール（`item.attr.estilo`）とレポートで使えます。`item.family_assign`は
1回の呼び出しで最大5,000のSKUを受け付けます。

### 2.4 ファッションで役立つ独自ルール

- 速達の出荷オーダーの優先度を上げる`rule.create_from_template { template: "cliente_urgente", … }`
  （`task.assign`）。
- `ship.validate`で、送り状番号のない出荷オーダーの出荷をブロックする：

```json
{
  "code": "MOD-SIN-GUIA", "name": "No embarcar sin guía", "hook": "ship.validate", "onError": "block",
  "definition": {
    "when": { "field": "input.trackingNumber", "op": "empty" },
    "then": [{ "action": "block", "message": "Captura la guía de la paquetería antes de embarcar." }]
  }
}
```

## 3. プログラミングが必要なこと

### 3.1 スタイルのバリエーションとしてのサイズ

提案（プログラミングされていません）：

```mermaid
flowchart LR
  A(["style.create_matrix：<br/>スタイル、サイズ、色"]) -.-> B{"すでにあるサイズがある？"}
  B -.->|はい| X(["すべて失敗：中途半端なSKUは残らない"])
  B -.->|いいえ| C["1つのトランザクションで<br/>サイズごとにitem.create"]
  C -.-> D(["view.style_stock：サイズ × 色"])
```

現場が求めること：スタイルのサイズ展開をまとめて1ステップで登録する、スタイルごとの
在庫をサイズ × 色の表で見る、「サイズ展開」をまとめてピッキングまたは棚卸する。
データベースの移行なしで、既存の部品を使う提案：

1. 新しいモジュール（自分のインストールだけなら`src/local/`）のコマンド
   `style.create_matrix`。スタイル、色、サイズを受け取り、組み合わせごとに`ctx.call`で
   `item.create`を呼びます。すべて1つのトランザクションの中で行います（1つのサイズで
   失敗すれば、サイズ展開が中途半端に残ることはありません）：

```ts
r.command({
  name: 'style.create_matrix',
  description: 'Da de alta la corrida de un estilo: un SKU por color y talla, con atributos y familia.',
  permission: 'item.create',
  input: z.object({
    style: z.string().min(1).max(30), description: z.string().min(1).max(120), familyCode: code.optional(),
    colors: z.array(z.object({ code: z.string().max(6), name: z.string().max(30) })).min(1).max(30),
    sizes: z.array(z.string().max(8)).min(1).max(40), season: z.string().max(30).optional(),
  }),
  async handler(ctx, i) {
    const skus: string[] = [];
    for (const c of i.colors) {
      for (const t of i.sizes) {
        const sku = `${i.style}-${c.code}-${t}`;
        await ctx.call('item.create', {
          sku, description: `${i.description} ${c.name} talla ${t}`,
          attributes: { estilo: i.style, color: c.name, talla: t, temporada: i.season ?? null },
        });
        skus.push(sku);
      }
    }
    if (i.familyCode) await ctx.call('item.family_assign', { familyCode: i.familyCode, skus });
    await ctx.audit('style.create_matrix', 'item', null, null, { style: i.style, skus: skus.length });
    return { created: skus.length, skus };
  },
});
```

   （ドキュメント用の例です。使う前に`GET /api/meta`で`item.create`と
   `item.family_assign`の項目を確認してください。）各登録は`item.create`を通るので、
   その検証、必須のカスタム項目、監査ログがそのまま働きます。

2. `inventory_balance`を`item.attributes->>'color'`と`->>'talla'`でまとめるクエリ
   `view.style_stock { warehouseCode, style }`と、在庫の画面のサイズ × 色の表。
3. 量が増えたら（スタイルが何千にもなったら）、インデックスを張れるよう、データベースの
   移行でスタイルを専用の列かテーブルに移します。

### 3.2 出荷オーダーに応じたケース

ドキュメント用の例（`pack.validate`のコードのルール。有効にはなっていません）：

```mermaid
flowchart LR
  A(["pack.validate"]) --> B{"1点の出荷オーダー？"}
  B -->|いいえ| Z(["続行"])
  B -->|はい| C{"ケースはECO-ZAP？"}
  C -->|はい| Z
  C -->|いいえ| D(["最初はwarn、<br/>慣れたらblock"])
```

`pack.validate`のコードのルール（ドキュメント用の例）：出荷オーダーが1点なら、ケースは
`ECO-ZAP`でなければなりません。

```ts
registerCodeRule({
  code: 'local.mod_caja_una_pieza',
  name: 'Pedido de una pieza va en caja ECO-ZAP',
  hook: 'pack.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get, db, orgId }) {
    if ((await get('command.name')) !== 'pack.open') return null;
    const caja = await get('input.cartonTypeCode');
    const pedido = await get('order.number');
    if (!pedido || !caja) return null;
    const [o] = await db<{ piezas: number }[]>`
      SELECT coalesce(sum(l.qty), 0)::float AS piezas FROM wms.outbound_order o
      JOIN wms.order_line l ON l.order_id = o.id WHERE o.org_id = ${orgId} AND o.order_number = ${pedido}`;
    if (o && o.piezas === 1 && caja !== 'ECO-ZAP') {
      return [{ action: 'warn', message: `El pedido ${pedido} es de una pieza: usa la caja ECO-ZAP.` }];
    }
    return null;
  },
});
```

`warn`から始め、チームが慣れたら`block`に変えてください。中期的に理想なのは、
各足の寸法を使って、すでにある容積と重量による自動カートン割り
（[docs/procesos/surtido.md](../../../procesos/surtido.md)を参照）を使うことです。

### 3.3 この業種で足りないもの

- **吊り下げ衣料**（レールのハンガー）：専用のロケーションとコンテナの種類、そして
  数量ではなくハンガー数での容量。
- 複数点の出荷オーダー向けの**プットウォール**：現在は出荷オーダー単位かカートへの
  ピッキングです。出荷オーダーごとの区画を持つ棚と、そのRFフローがありません。
- **返品のグレード分け**（A、B、C）とカタログの理由：現在、理由は自由記述で、処置は
  再棚入れ、破損、廃棄、仕入先への返品です（[docs/procesos/devoluciones-vas.md](../../../procesos/devoluciones-vas.md)を参照）。

## 4. シナリオを投入する

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["新シーズンを保管在庫へ"]
  B --> C["1〜2点のWeb注文"]
  C --> D["ピッキング、1点ずつの梱包、<br/>送り状番号つきの出荷"]
  D --> E["サイズ交換による返品と<br/>サイズ展開の棚卸"]
  E --> F(["ステップと例外のまとめ"])
  D -.->|空の区画、出荷オーダーにない<br/>サイズ30| X["例外"]
```

```bash
pnpm seed:nicho moda                 # 組織NICHO-MODA
pnpm seed:nicho moda -- --completo   # 10ラック、出荷オーダー200件、サイズごとに120足
```

ユーザー：`admin_moda`、`mod_supervisor`、`mod_operador`、`mod_calidad`。
パスワードは一度だけ表示され、ログイン時に変更を求められます。

| その日のステップ | 起きること | システムが止める、または解決する例外 |
|---|---|---|
| シーズンの入荷 | 新しいブーティと、サイズ26、27、28の補充を保管在庫へ | — |
| ネット注文 | 1〜2点で、それぞれ最終顧客宛て | — |
| ピッキング | 出荷オーダー単位のウェーブ | サイズ27の区画が空：`pick.location_empty`が棚卸を求め、保管在庫に再引当 |
| 梱包 | ケースECO-ZAPまたはECO-MED、1足ずつスキャン | 出荷オーダーにないサイズ30：拒否 |
| 出荷 | 出荷オーダーごとに送り状番号つきで1出荷 | — |
| 返品 | 「サイズ交換」のRMA。良品で届き、元の区画に戻る | — |
| 棚卸 | 最も売れているスタイルのサイズ25、25.5、26 | — |

## 5. テストする

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t moda"]) --> B["組み立てと1日"]
  B --> C{"空のロケーションの解決、誤スキャンの<br/>拒否、開いたケースなし、<br/>台帳と残高の一致？"}
  C -->|はい| D(["緑"])
  C -->|いいえ| E(["赤：失敗したステップを示す"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_moda npx vitest run test/nichos.test.ts -t "moda"
```

「moda y e-commerce > se monta」はスタイル415306の11SKUを確認します。「un día」は、
空のロケーションの解決、誤スキャンの拒否、すべての出荷オーダーの出荷、返品の再棚入れ、
開いたケースが残らないこと、残高が台帳と合うことを確認します。

`style.create_matrix`を追加したら、そのテストは次をカバーしなければなりません：
1つのトランザクションでのサイズ展開全体、重複したサイズがあるとSKUを中途半端に残さず
すべて失敗すること、権限の否定テスト（`item.create`がなければできないこと）。

## 6. この業種のスクリーンショット

`pnpm seed:nicho moda`から、テーマpasarela（ランウェイ）で撮影し、ブランチ`capturas`に
置いています（`moda/<escritorio|tableta|celular>/<pantalla>.png`）。`pnpm capturas:bajar`で`docs/img/`にコピーできます。

| スマホ：ピッキング | スマホ：作業一覧 | PC：返品 |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="200" alt="スマホでのピッキング、ファッション"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/tareas.png?raw=true" width="200" alt="スマホの作業一覧、ファッション"> | ![ファッションの返品](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true) |
