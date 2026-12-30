<!-- fuente: docs/manuales/tecnico/farmacia.md c6a83d58abfa -->
# 業種別技術マニュアル：薬局（医薬品の物流センター）

[Español](../../../manuales/tecnico/farmacia.md) · [English](../../../en/manuales/tecnico/farmacia.md) · [简体中文](../../../zh-CN/manuales/tecnico/farmacia.md) · **日本語** · [Português](../../../pt-BR/manuales/tecnico/farmacia.md) · [Deutsch](../../../de/manuales/tecnico/farmacia.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

almacen-abiertoを医薬品の物流センターに合わせる方法です。コードに触れずに何を
設定したか、何をプログラミングする必要があるか、シナリオをどう投入してテストするかを
説明します。先に[標準の技術マニュアル](estandar.md)を読んでください。ここには
この業種に固有のことだけを書きます。業務プロセス、規制、出典は
[docs/procesos/nichos.md、3.4節](../../../procesos/nichos.md#34-farmacia-y-dispositivos-médicos-distribuidor-o-cedis-de-cadena)にあります。

ブランド**Botica Alameda**とすべてのデータ（顧客、ロット、数量）は架空のものです。
商品は実在します（ブランドと規格は公開情報で、出典は`src/demo/nichos/productos.ts`に
あります）。バーコードは本物ではありません。ここに書かれていることは、規制上の
助言ではありません。

| 隔離在庫への入庫 | 規制医薬品のケージ内の在庫 |
|---|---|
| ![医薬品の物流センターでの入庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | ![薬局の在庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true) |

## 1. この業種が求めることと、システムでの対応

| 必要なこと | 対応方法 | 種類 |
|---|---|---|
| 衛生責任者が解除するまで、すべてを隔離在庫に入れる | `inbound.receive_to_quarantine = true`（倉庫）と`receipt.inspection_decide`による検査。入庫した人は解除できません | 設定 + コア |
| 隔離在庫も、商品に応じて冷蔵または規制区域にする | `CUA-01/02`に加えて、ロケーション`R-CUA`（冷蔵）と`K-CUA`（規制） | データ |
| 2〜8 °Cのコールドチェーン。範囲外は入庫しない | 分類`FAR-REDFRIA`に`inbound.temperature_range_c = {min:2,max:8}`と`inbound.temperature_out_of_range_action = reject` | 分類ごとの設定 |
| 冷蔵品は冷蔵ロケーションにだけ置く | 品目とロケーションに`temperatureClass: 'refrigerated'`。`core/location-rules.ts`が検証します | コア |
| 規制医薬品はケージにだけ置く（その隔離在庫も） | 品目とロケーションに`controlled: true`。`applyMovement`が検証します | コア |
| 残存期限が180日未満のロットは入庫しない | `inbound.min_shelf_life_days = 180`（倉庫） | 設定 |
| 薬局へのピッキングはFEFOで、最低90日 | `outbound.allocation_strategy = FEFO`、`outbound.min_remaining_shelf_life_days = 90` | 設定 |
| 1区画に1商品（似た規格があるため） | ロケーション生成時に`allowMixedItems: false`。同じ商品のロットは混載できます | データ |
| ロットの回収（衛生上のアラート、盗難） | 理由つきの`lot.hold`。保留したロットは引き当てられなくなります | コア |
| 規制医薬品の管理台帳 | 一部対応：在庫移動記録のカスタムレポート。完全な様式はまだありません（3.1を参照） | 要プログラミング |
| 規制医薬品は有効な許可を持つ顧客にだけ販売する | 顧客のカスタム項目を使うコードのルール（3.2を参照） | 要プログラミング（例あり） |
| ロットの前方トレーサビリティ | 専用のクエリがありません（3.3を参照） | 要プログラミング |

## 2. 設定したこと（プログラミングなし）

すべて`apps/server/src/demo/nichos/farmacia.ts`から作られます。このファイルは、
人がコマンドの画面、データ移行、APIから行うのと同じように、**コマンドだけで**
倉庫を組み立てます。

### 2.1 ゾーンとロケーション

| ゾーン | コード | 種類 | ロケーション | 属性 |
|---|---|---|---|---|
| 常温の隔離在庫 | `CUA` | `quarantine` | `CUA-01`、`CUA-02` | ロール`quarantine` |
| 15〜25 °Cの一般倉庫 | `GEN` | `storage` | 通路AとB、3段、2ポジション | `kind: shelf`、`allowMixedItems: false`、`allowMixedLots: true` |
| 2〜8 °Cのコールドチェーン | `RED` | `cold` | 通路R + `R-CUA`（冷蔵の隔離在庫） | `temperatureClass: refrigerated` |
| 規制医薬品のケージ | `CTRL` | `controlled` | 通路K + `K-CUA`（規制区域の隔離在庫） | `controlled: true` |

### 2.2 分類（ファミリー）と設定

分類：`FAR-MED` 医薬品。その子として`FAR-REDFRIA` コールドチェーンと`FAR-CTRL`
規制医薬品（自分の設定以外は親の設定を継承します）。そして`FAR-DISP`
医療機器。

| 設定 | レベル | 値 | 効果 |
|---|---|---|---|
| `outbound.allocation_strategy` | 倉庫FAR | `FEFO` | 期限の早いものから出す |
| `outbound.min_remaining_shelf_life_days` | 倉庫FAR | 90 | 残り90日未満のロットはピッキングしない |
| `inbound.receive_to_quarantine` | 倉庫FAR | `true` | すべて検査のために保留して入庫する |
| `inbound.min_shelf_life_days` | 倉庫FAR | 180 | 期限の短いロットはバースで拒否する |
| `inbound.putaway_zone_codes` | 倉庫FAR | `["GEN","CUA"]` | 既定の棚入れゾーン |
| `inbound.putaway_zone_codes` | 分類FAR-REDFRIA | `["RED"]` | 冷蔵品はコールドチェーンにだけ |
| `inbound.putaway_zone_codes` | 分類FAR-CTRL | `["CTRL"]` | 規制医薬品はケージにだけ |
| `inbound.temperature_range_c` | 分類FAR-REDFRIA | `{"min":2,"max":8}` | 温度を必須にして確認する |
| `inbound.temperature_out_of_range_action` | 分類FAR-REDFRIA | `reject` | 範囲外は入庫しない |
| `ui.theme` | 倉庫FAR | プリセット`botica` | すべての画面でBotica Alamedaの緑 |

解決は狭いレベルから広いレベルへ進むので、インスリンは温度範囲を分類`FAR-REDFRIA`から、
FEFOの方針を倉庫から取ります。設定の画面には、各値がどこから来たかが表示されます。

### 2.3 推奨する独自ルール（JSON、プログラミングなし）

シナリオでは、テストがコアだけを測れるように有効にしていません。**独自ルール**の
テンプレートかAPIから作ります：

```text
rule.create_from_template { template: "controlado_doble_escaneo", code: "FAR-DOBLE" }
role.copy { fromCode: "supervisor", code: "responsable_sanitario", name: "衛生責任者" }
rule.create_from_template { template: "controlado_solo_rol", code: "FAR-ROL", params: { role: "responsable_sanitario" } }
rule.set_status { code: "FAR-DOBLE", status: "testing" }   # 1週間は警告だけにして、そのあと"active"
```

- `controlado_doble_escaneo`（`pick.validate`）：2回目のスキャンは、規制医薬品の
  SKUかコードのどれかと一致しなければなりません（`mustMatch: item.codes`つきの
  `require_field`）。
- `controlado_solo_rol`（`task.assign`）：規制医薬品を含むタスクは、指定した
  ロールだけが取ります。
- 許可された顧客を固定リストで指定する独自のJSONルール：

```json
{
  "code": "FAR-CTRL-CLIENTES", "name": "Controlados solo a farmacias autorizadas", "hook": "pick.validate", "onError": "block",
  "definition": {
    "when": { "all": [
      { "field": "item.controlled", "op": "eq", "value": true },
      { "not": { "field": "order.customer", "op": "in", "value": ["FAR-FARMACIACENTRO"] } }
    ] },
    "then": [{ "action": "block", "message": "{order.customer} no está autorizado para recibir controlados." }]
  }
}
```

固定リストは始めるには十分です。許可の期限が切れる顧客が何十もある場合は、
3.2のコードのルールが向いています。

## 3. プログラミングが必要なこと

### 3.1 規制医薬品の管理台帳

提案（プログラミングされていません。点線の箱が足りない部分です）：

```mermaid
flowchart LR
  A(["規制医薬品の在庫移動記録"]) --> B["カスタムレポート：<br/>プログラミングなしの初版"]
  A -.-> C["view.controlled_ledger：<br/>完全な様式"]
  C -.-> D["needsApprovalつきの<br/>controlled_ledger.close"]
  D -.-> E(["別の人が署名する"])
```

現在、データはそろっています（規制医薬品の入庫、出庫、在庫調整はすべて、ロット、
ユーザー、参照を持つ変更不可の在庫移動記録です）。ただし、台帳の様式のレポートは
ありません。

プログラミングなしの初版は、**カスタムレポート**（`report.save`）で作れます：

```json
{
  "source": "movements",
  "columns": ["created_at", "movement_type", "sku", "description", "lot", "from_location", "to_location", "qty", "user", "is_correction"],
  "filters": [{ "column": "item_class", "op": "eq", "value": "FAR-CTRL" },
              { "column": "day", "op": "between", "value": "2026-12-01", "value2": "2026-12-31" }],
  "sort": [{ "column": "created_at", "dir": "asc" }]
}
```

完全な様式のために足りないもの（新しいモジュールか`modules/reports.ts`に置く
専用のクエリ`view.controlled_ledger`として）：商品と期間ごとの期首と期末の在庫、
各出庫の請求書または処方箋の番号（現在は出荷オーダーへの参照を保存しています）、
期間を締めるときの衛生責任者の署名です。最後のものは、別の人が署名するよう
`needsApproval`を持つコマンド`controlled_ledger.close`になります。

### 3.2 規制医薬品は有効な許可を持つ顧客にだけ

提案（`src/local/`に置くコードのルール。有効にはなっていません）：

```mermaid
flowchart LR
  A(["pick.validate"]) --> B{"規制医薬品？"}
  B -->|いいえ| Z(["続行"])
  B -->|はい| C{"顧客のカスタム項目に<br/>有効な許可がある？"}
  C -->|はい| Z
  C -->|ない、または期限切れ| X(["メッセージつきでblock"])
  A -.->|ルールが失敗| Y["onErrorが決める"]
```

すでにある部品で組み立てます：

1. 顧客の**カスタム項目**（プログラミングなし）：
   `custom_field.define { entity: "partner", code: "licencia_vence", label: "Licencia sanitaria vence", dataType: "date" }`
   と、各薬局での`custom_field.set_values`による値。
2. それを読む`src/local/`の**コードのルール**。ドキュメント用の例です
   （リポジトリにはありません）：

```ts
// src/local/farmacia-licencia.ts
// 有効な許可のない顧客への規制医薬品のピッキングをブロックする。
import { registerCodeRule, unregisterCodeRule } from '../core/custom-rules.js';
import { getCustomValues } from '../core/custom-fields.js';
import type { ModuleRegistrar } from '../modules/index.js';

export const reglaLicenciaControlados: ModuleRegistrar = () => {
  unregisterCodeRule('local.far_licencia');
  registerCodeRule({
    code: 'local.far_licencia',
    name: 'Controlados solo a clientes con licencia vigente',
    hook: 'pick.validate',
    priority: 10,
    onError: 'block', // 迷ったら、規制医薬品はピッキングしない
    async evaluate({ get, db, orgId }) {
      if ((await get('item.controlled')) !== true) return null;
      const cliente = (await get('order.customer')) as string | null;
      if (!cliente) return [{ action: 'block', message: 'Un controlado solo se surte a un cliente identificado.' }];
      const [p] = await db<{ id: string }[]>`SELECT id FROM wms.partner WHERE org_id = ${orgId} AND code = ${cliente}`;
      const vence = p ? (await getCustomValues(db, orgId, 'partner', p.id)).licencia_vence : null;
      const hoy = new Date().toISOString().slice(0, 10);
      if (typeof vence !== 'string' || vence < hoy) {
        return [{ action: 'block', message: `La licencia sanitaria de ${cliente} no está vigente: no se surten controlados.` }];
      }
      return null;
    },
  });
};
```

3. `src/local/index.ts`の`loadLocalModules()`に追加し、
   `test/reglas-propias.test.ts`（「regla en código」）のようにテストします：
   項目のない顧客、期限切れの顧客、有効な顧客の3つです。

### 3.3 ロットの前方トレーサビリティ

提案（プログラミングされていません）：

```mermaid
flowchart LR
  A(["view.lot_trace：SKUとロット"]) -.-> B["inventory_movement<br/>pickとship"]
  B -.-> C["allocationとoutbound_order"]
  C -.-> D(["そのロットの顧客、<br/>出荷オーダー、出荷"])
```

回収に数時間で対応するためのものです：あるロットがどの顧客、出荷オーダー、出荷に
出ていったか。データはあります（`wms.allocation`がロットと出荷オーダーの明細を
結びつけ、`ship`の在庫移動記録がいつ出たかを示します）。足りないのは、
`inventory_movement`（種類`pick`と`ship`）、`allocation`、`outbound_order`、
`partner`を結合するクエリ`view.lot_trace { sku, lotCode }`と、在庫の画面の
そのボタンです。[nichos.md、7節](../../../procesos/nichos.md#7-qué-falta-para-este-nicho-todos-los-nichos-priorizado)で
優先度1になっています。

### 3.4 コールドチェーンの温度監視

コールドチェーンと同じです：外部連携によるセンサーの読み取り値と、読み取り値の
テーブル。レシピは[コールドチェーンのマニュアル](frio.md#31-部屋の継続的な監視)にあります。

## 4. シナリオを投入する

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["コマンドだけで組み立て"]
  B --> C["ASN → 隔離在庫への入庫 →<br/>解除 → 棚入れ"]
  C --> D["ロットの回収 → FEFOの出荷オーダー →<br/>梱包 → 棚卸"]
  D --> E(["各ステップの回数と<br/>各例外のメッセージを表示"])
  C -.->|11 °Cのインスリン、残り<br/>60日のAmoxil、ケージ外のRivotril| X["止められた例外"]
```

Postgresと、インストール済みの依存関係が必要です（READMEを参照）。

```bash
pnpm seed:nicho farmacia              # 組織NICHO-FARMACIA、小さいサイズ
pnpm seed:nicho farmacia -- --completo   # 通路ごとに6ラック、出荷オーダー20件、明細ごとに10ケース
pnpm dev                              # admin_farmaciaと、表示されたパスワードでログイン
```

終わると、その日の各ステップが何回行われたかと、システムが各例外を止めたときの
メッセージを表示します：

| その日のステップ | 起きること | システムが止める例外 |
|---|---|---|
| 製薬会社からのASN | 各商品にロットと期限。Electrolitは2ロット | — |
| 入庫 | すべて隔離在庫へ（常温、冷蔵、規制区域） | 11 °Cのインスリン：「2〜8 °Cの範囲外」で、バースでの拒否を記録 |
| | | 残存期限60日のAmoxil：拒否（最低180日） |
| 解除 | 品質担当のユーザーが検査を解除する（入庫した人ではない） | — |
| 棚入れ | 分類に応じて一般、コールドチェーン、ケージへ | クロナゼパムをケージから`A-01-01-01`へ移動：規制医薬品のためブロック |
| 回収 | ロットM24J477の`lot.hold`（盗難ロットのアラート） | 保留したロットはどの出荷オーダーにも引き当てられない |
| 出荷オーダー | 2つの薬局、FEFOのウェーブ、梱包と出荷 | — |
| 棚卸 | 規制医薬品とインスリンの循環棚卸、差異なし | — |

ユーザー：`admin_farmacia`、`far_supervisor`、`far_operador`、`far_calidad`
（隔離在庫を解除する人）。パスワードは一度だけ表示され、ログイン時に変更を求められます。
デモはすばやく試せるよう必須のMFAを切っています。本番環境では有効のままにしてください。

## 5. テストする

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t farmacia"]) --> B["テスト用データベースで<br/>シナリオの1日"]
  B --> C{"隔離在庫、解除、ブロック、<br/>台帳と残高の一致？"}
  C -->|はい| D(["緑"])
  C -->|いいえ| E(["赤：どのステップが失敗したかを示す"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_far npx vitest run test/nichos.test.ts -t farmacia
```

テスト「farmacia > un día」は次を確認します：すべてが隔離在庫に入ってすべて解除される、
温度による拒否と短い残存期限による拒否がそれぞれ1つ、規制医薬品のブロック、すべての
出荷オーダーの出荷、保留したロットが引き当てられないこと、インスリンが常温の
ロケーションに一度も触れないこと、拒否が差異`temperature`と`short_shelf_life`として
残ること、残高が在庫移動記録の台帳と合うこと。

3.2のルールを追加したら、専用のファイル（`test/local-farmacia.test.ts`）に、専用の
`createTestEnv`でテストを追加してください。

## 6. この業種のスクリーンショット

`pnpm seed:nicho farmacia`から、テーマbotica（薬局）で撮影し、ブランチ`capturas`に
置いています（`farmacia/<escritorio|tableta|celular>/<pantalla>.png`）。`pnpm capturas:bajar`で`docs/img/`にコピーできます。

| スマホ：温度つきの入庫 | スマホ：ピッキング | PC：独自ルール |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="200" alt="スマホでの入庫、薬局"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true" width="200" alt="スマホでのピッキング、薬局"> | ![薬局の独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true) |
