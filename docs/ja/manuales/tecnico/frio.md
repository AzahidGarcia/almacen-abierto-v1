<!-- fuente: docs/manuales/tecnico/frio.md b810011164b6 -->
# 業種別技術マニュアル：コールドチェーン（食品の冷蔵・冷凍倉庫）

[Español](../../../manuales/tecnico/frio.md) · [English](../../../en/manuales/tecnico/frio.md) · [简体中文](../../../zh-CN/manuales/tecnico/frio.md) · **日本語** · [Português](../../../pt-BR/manuales/tecnico/frio.md) · [Deutsch](../../../de/manuales/tecnico/frio.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

almacen-abiertoを、冷蔵室と冷凍室を持つ冷蔵・冷凍倉庫に合わせる方法です。
プログラミングなしで何を設定したか、どんな外部連携とコードが必要か、シナリオを
どう投入してテストするかを説明します。先に[標準の技術マニュアル](estandar.md)を
読んでください。プロセス、規格（NOM-251-SSA1-2009。メキシコの食品衛生の公式規格）、
出典は[docs/procesos/nichos.md、3.2節](../../../procesos/nichos.md#32-alimentos-refrigerados-y-congelados-cadena-fría)にあります。

ブランド**Cumbre Fría**、顧客、ロット、数量は架空のものです。商品は実在します
（ブランドと規格は公開情報で、出典は`src/demo/nichos/productos.ts`にあります）。

| 明細ごとの温度つきの入庫 | 部屋ごとの在庫 |
|---|---|
| ![冷蔵・冷凍倉庫での入庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/recepcion.png?raw=true) | ![冷蔵・冷凍倉庫の在庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) |

## 1. この業種が求めることと、システムでの対応

| 必要なこと | 対応方法 | 種類 |
|---|---|---|
| 2つの部屋：冷蔵0〜4 °Cと冷凍-18 °C以下 | ゾーン`REF`と`CON`、ロケーションの`temperatureClass`はrefrigeratedとfrozen | データ |
| 冷凍品は決して冷蔵に置かない（その逆も） | 在庫移動のたびに`core/location-rules.ts`が温度を検証します。例外の理由があっても同じです | コア |
| ぬるくなった乳製品と精肉はバースで拒否する | 分類`CFR-REFRIG`に`inbound.temperature_range_c {0,4}`と`action = reject` | 分類ごとの設定 |
| ぬるくなった冷凍品は保留で入庫し、品質担当が判定する | `CFR-CONG`に`inbound.temperature_range_c {-30,-15}`と`action = quarantine`。判定は`receipt.inspection_decide` | 分類ごとの設定 |
| ファミリーごとに最低残存期限が違うFEFO | `outbound.allocation_strategy = FEFO`（倉庫）。`outbound.min_remaining_shelf_life_days`は乳製品5、精肉3、冷凍品30 | 分類ごとの設定 |
| FEFOを正確にするため1パレット1ロット | ポジションに`allowMixedItems: false`、`allowMixedLots: false` | データ |
| キロ単位の生の鶏肉 | 小数の数量を持つ基本単位`KG`。実重量は`actualWeightKg` | コア |
| 期限切れによる理由つきのロス | `category: shrinkage`と`reasonCode: CADUCIDAD`での`inventory.adjust` | コア |
| 生ものと加熱済みのものを分ける | 保管グループと相性マトリックス（2.3を参照） | データ |
| 部屋の温度の継続的な記録 | 未対応：センサーとの連携（3.1を参照） | 要プログラミング |
| バースで冷蔵の外にあった時間 | 未対応（3.2を参照） | 要プログラミング |

## 2. 設定したこと（プログラミングなし）

出典：`apps/server/src/demo/nichos/frio.ts`、コマンドだけで組み立てています。

### 2.1 ゾーンとロケーション

| ゾーン | コード | ロケーション | 属性 |
|---|---|---|---|
| 0〜4 °Cの冷蔵室 | `REF` | 通路F1とF2、2段、2ポジション | `kind: pallet_single`、`refrigerated`、1品目1ロット |
| -18 °Cの冷凍室 | `CON` | 通路C1 + `C-CUA`（冷凍の隔離在庫）+ `C-MERMA` | `frozen`、1品目1ロット |

冷凍品の隔離在庫とロスは、部屋の**中**にあります。保留中の商品にも冷却が必要だからです。

### 2.2 ファミリーと設定

分類：`CFR-REFRIG` 冷蔵品。その子として`CFR-LACTEO` 乳製品と
`CFR-CARNE` 生の精肉。そして`CFR-CONG` 冷凍品。

| 設定 | レベル | 値 |
|---|---|---|
| `outbound.allocation_strategy` | 倉庫CFR | `FEFO` |
| `inbound.putaway_strategy` | 倉庫CFR | `["empty_location"]`（パレットを空きポジションへ） |
| `inbound.putaway_zone_codes` | 分類CFR-REFRIG / CFR-CONG | `["REF"]` / `["CON"]` |
| `inbound.temperature_range_c` | 分類CFR-REFRIG | `{"min":0,"max":4}` |
| `inbound.temperature_out_of_range_action` | 分類CFR-REFRIG | `reject` |
| `inbound.temperature_range_c` | 分類CFR-CONG | `{"min":-30,"max":-15}` |
| `inbound.temperature_out_of_range_action` | 分類CFR-CONG | `quarantine` |
| `outbound.min_remaining_shelf_life_days` | CFR-LACTEO / CFR-CARNE / CFR-CONG | 5 / 3 / 30 |
| `ui.theme` | 倉庫CFR | プリセット`glaciar` |

同じ設定を2つの分類で別の値にすることで、9 °Cのヨーグルトは拒否され、-12 °Cの
ナゲットは保留で入庫します。業務上の違いはコードではなく設定にあります。

### 2.3 生ものと加熱済みのものを混ぜない（保管ルール）

基本のシナリオでは投入しません。次のように追加します（**保管ルール**の画面か
APIで）：

```text
storage_group.create  { code: "CRUDO",  name: "生の精肉",  category: "food_safety", preferredZoneCodes: ["REF"] }
storage_group.create  { code: "COCIDO", name: "調理済み食品", category: "food_safety" }
storage_group.assign  { groupCode: "CRUDO",  targetKind: "item_class", targetCode: "CFR-CARNE" }
storage_group.assign  { groupCode: "COCIDO", targetKind: "item", targetCode: "FRI-BACHOCO-NUGGETS-500" }
storage_group.rule_set { groupA: "COCIDO", groupB: "CRUDO", separation: "below", warehouseCode: "CFR",
                         note: "調理済み食品は常に生ものより上に置く（液だれ対策）" }
```

`separation`は`location`、`adjacent`、`aisle`、`zone`、`below`を受け付けます。
温度と同じように、在庫移動のたびに`applyMovement`が確認します。

### 2.4 コールドチェーンで役立つ独自ルール

- テンプレート`temperatura_al_recibir`（`receive.validate`）：分類に温度範囲が
  なくても、冷蔵品と冷凍品のすべての品目で温度の入力を必須にします。
- JSONルール「トラックが温かい状態で着いたら、入庫全体を隔離在庫へ」：現在、範囲は
  明細ごとに確認しています。車両全体についてはトラックのデータが必要です。
  `receive.validate`の`require_field`でそれを求め（`data.temp_caja_c`）、4 °Cを
  超えたらブロックするか承認を求めることができます：

```json
{
  "code": "CFR-CAJA-CALIENTE", "name": "Caja del camión arriba de 4 °C", "hook": "receive.validate", "onError": "block",
  "definition": {
    "when": { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] },
    "then": [{ "action": "require_field", "field": "data.temp_caja_c", "label": "Temperatura de la caja del camión (°C)" }]
  }
}
```

  そのデータを4 °Cと比べて明細を隔離在庫に回すのは、コードのルールです（JSONは
  入力されたデータを数値と比べて移動先を変えることはしません）。3.2を参照してください。

## 3. プログラミングが必要なこと

### 3.1 部屋の継続的な監視

提案（プログラミングされていません。点線の矢印が足りない部分です）：

```mermaid
flowchart LR
  S(["センサーまたはゲートウェイ"]) -.->|署名つきのメッセージlectura@1| A["外部連携の受信トレイ"]
  A -.-> B["camera.reading_record"]
  B -.-> C[("wms.camera_reading")]
  B -.->|範囲外| D["イベントcamera.out_of_range"]
  D -.-> E["購読者onEvents：<br/>ゾーンを保留にして通知"]
  C -.-> F(["部屋ごとのグラフ"])
```

現在、温度は入庫時に測っています。夜のうちに温度が上がった部屋は、そこに保管している
すべてに影響します。システムの部品を使って必要になるもの：

1. **移行**`NNN_lecturas_camara.sql`で`wms.camera_reading`（ゾーン、センサー、日時、°C）を
   作り、保護し、変更不可にし、RLSをつけます。SQLの全文は
   [標準マニュアル、17.5](estandar.md#175-データベースの移行)にあります。
2. **コマンド**`camera.reading_record { warehouseCode, zoneCode, sensorCode, readAt, celsius }`。
   読み取り値を挿入し、ゾーンの範囲（ゾーンごとの新しい設定`camera.range_c`。たとえば
   CONでは`{min:-25,max:-18}`）を外れたら`camera.out_of_range`を発行します。
3. **センサーとの連携**：Wi-Fiつきのデータロガーやゲートウェイが、各読み取り値を
   受信トレイに送ります。`camera.reading_record`に限定したAPIキーを持つエンドポイントと
   マッピングを使います：

```text
apikey.create   { name: "sensores", permissions: ["camera.reading_record"] }
endpoint.create { code: "SENSORES", name: "部屋の温度センサー", secretEnv: "SENSORES_SECRET", apiKeyName: "sensores" }
mapping.publish { endpointCode: "SENSORES", messageType: "lectura@1", targetCommand: "camera.reading_record",
                  mapping: { "fields": { "warehouseCode": { "const": "CFR" }, "zoneCode": "$.camara",
                                         "sensorCode": "$.sensor", "readAt": "$.fecha",
                                         "celsius": { "path": "$.temp", "type": "number" } } } }
```

   各メッセージは`X-Almacen-Message-Id`（センサー + 日時）を持つので、ゲートウェイが
   再送しても読み取り値は重複しません。
4. **反応**：`camera.out_of_range`が続いたとき（たとえば3回連続）に、
   `camera.excursion_hold`（例は[標準マニュアル、17.1](estandar.md#171-コマンド)）を
   呼ぶジョブをキューに入れる`onEvents`の購読者。品質担当が判定するまでその部屋の
   ロットを保留にし、Webhookで知らせます。
5. **画面**：指標の画面か専用ページに部屋ごとのグラフを置き、`pantallas.spec.ts`に
   ルートを追加します。

これができるまでの正直なおすすめは、データロガーのメーカーのシステムで記録を
取り、温度逸脱があれば`lot.hold`でロットを保留にすることです。

### 3.2 冷蔵の外にあった時間とトラックの荷台

提案（コードのルール。有効にはなっていません）：

```mermaid
flowchart LR
  A(["receive.validate"]) --> B{"data.temp_caja_cがある？"}
  B -->|いいえ| C["require_field：トラックの<br/>荷台の温度"]
  B -->|はい| D{"上限を超えている？"}
  D -->|はい| E(["警告または承認"])
  D -->|いいえ| F(["続行"])
```

- 入庫に、トラックの荷台の温度と扉を開けた時刻を保存します（`receipt`のカスタム
  項目で、プログラミングなしで入力できます）。
- `receive.validate`のコードのルールで`data.temp_caja_c`を読み、上限を超えたら
  ブロックではなく`require_approval`（品質担当が判断）を返します。
- 冷蔵・冷凍の各パレットについて、入庫から棚入れまでの時間を測り（`receive`と
  `putaway`の在庫移動記録にはすでに時刻があります）、`task.assign`/`set_priority`で
  冷たいものの棚入れを先にするよう知らせます：

```json
{
  "code": "CFR-FRIO-PRIMERO", "name": "Acomodar lo frío primero", "hook": "task.assign",
  "definition": {
    "when": { "all": [{ "field": "task.kind", "op": "eq", "value": "putaway" },
                      { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] }] },
    "then": [{ "action": "set_priority", "value": 5 }]
  }
}
```

  この最後のものは、今でもプログラミングなしで動きます。

### 3.3 残高の重量

各在庫移動の実重量は`actual_weight_kg`に残りますが、残高は基本単位に応じて個数か
キロのままです。個数で売る不定貫の商品（チーズのかたまり、豚もも肉）については、
残高ごとの累計重量を持つ仕組みがまだありません（[docs/procesos/ubicaciones.md](../../../procesos/ubicaciones.md)を参照）。

## 4. シナリオを投入する

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["期限の近い牛乳を含むデータ移行"]
  B --> C["明細ごとの温度つきの入庫"]
  C --> D["棚入れ、判定、FEFOの出荷オーダー、<br/>ロス、棚卸"]
  D --> E(["ステップと例外のまとめ"])
  C -.->|-12 °Cのナゲットは保留、<br/>9 °Cのヨーグルトは拒否| X["例外"]
```

```bash
pnpm seed:nicho frio                 # 組織NICHO-FRIO
pnpm seed:nicho frio -- --completo   # 通路ごとに8ラック、出荷オーダー30件、明細ごとに8パレット
```

ユーザー：`admin_frio`、`cfr_supervisor`、`cfr_operador`、`cfr_calidad`。
パスワードは一度だけ表示され、ログイン時に変更を求められます。

| その日のステップ | 起きること | システムが止める、または解決する例外 |
|---|---|---|
| データ移行による開始 | 3日後に期限が切れる牛乳のロット`LECHE-ANT`を`inventory.load`で読み込む | — |
| 入庫 | 明細ごとの温度（冷蔵3 °C、冷凍-20 °C） | -12 °Cのナゲット：保留で`C-CUA`に入庫 |
| | | 9 °Cのヨーグルト：「0〜4 °Cの範囲外」、バースで拒否 |
| 棚入れ | パレットを自分の部屋の空きポジションへ | 冷凍野菜を理由つきで`F2-01-01-01`（冷蔵）へ：それでもブロック |
| 判定 | 品質担当がナゲットを不合格にし（氷の結晶）、破損に移る | — |
| 出荷オーダー | 牛乳、ヨーグルト、キロ単位の鶏むね肉（10.5 kg）、野菜。FEFOのウェーブ | 残り3日の牛乳は引き当てない（乳製品は5日が必要） |
| ロス | 期限切れの牛乳を理由`CADUCIDAD`で在庫調整する | — |
| 棚卸 | 冷凍品の循環棚卸 | — |

## 5. テストする

```mermaid
flowchart LR
  A(["vitest nichos.test.ts -t cadena fría"]) --> B["シナリオの1日"]
  B --> C{"保留、拒否、ロス、<br/>FEFO、キロは正しい？"}
  C -->|はい| D(["緑"])
  C -->|いいえ| E(["赤：失敗したステップを示す"])
```

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_frio npx vitest run test/nichos.test.ts -t "cadena fría"
```

「cadena fría > un día」は次を確認します：温度による保留と拒否がそれぞれ1つ、冷凍品の
冷蔵へのブロック、判定、ロス1件（区分`shrinkage`）、期限の近い牛乳が引き当てられない
こと、鶏肉が小数でピッキングされること（出荷オーダーごとに10.5 kg）、残高が台帳と
合うこと。

センサーとの連携（3.1）の自然なテスト場所は`test/integrations.test.ts`です。同じ
メッセージを2回送って読み取り値が1つだけであることを確認し、範囲外のものを送って
イベントを確認します。

## 6. この業種のスクリーンショット

`pnpm seed:nicho frio`から、テーマglaciar（氷河）で撮影し、ブランチ`capturas`に
置いています（`frio/<escritorio|tableta|celular>/<pantalla>.png`）。`pnpm capturas:bajar`で`docs/img/`にコピーできます。

| スマホ：温度つきの入庫 | スマホ：棚卸 | PC：分類ごとの設定 |
|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="200" alt="スマホでの入庫、冷蔵・冷凍倉庫"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-contar.png?raw=true" width="200" alt="スマホでの棚卸、冷蔵・冷凍倉庫"> | ![冷蔵・冷凍倉庫の設定](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true) |
