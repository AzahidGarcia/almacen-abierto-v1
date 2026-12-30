<!-- fuente: docs/manuales/administracion/moda.md df62da2c04e7 -->
# 管理マニュアル：アパレル、靴、EC

[Español](../../../manuales/administracion/moda.md) · [English](../../../en/manuales/administracion/moda.md) · [简体中文](../../../zh-CN/manuales/administracion/moda.md) · **日本語** · [Português](../../../pt-BR/manuales/administracion/moda.md) · [Deutsch](../../../de/manuales/administracion/moda.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

## ひと目でわかる概要

- **内容：** アパレルと靴のECセンター向けの、業種別の管理マニュアルです。何を、どの値で、なぜ設定するか（レイアウト、サイズのマトリクス、設定、返品、独自ルール、項目、テーマ）を説明します。
- **すぐに見たい方へ：** [0. 例を読み込む](#0-例を読み込む) · [2. サイズのマトリクス](#2-品目サイズのマトリクス) · [5. アパレルの独自ルール](#5-アパレルの独自ルール) · [9. まだ対応していないこと](#9-まだ対応していないこと正直に)

[標準マニュアル](estandar.md)の業種別版です。**アパレルのECセンターで何を、どの値で、なぜ設定するか**を説明します。各画面の一般的な手順は標準版にあります。

例の倉庫：架空のブランド**「Paso Firme」のECセンター**（コード`MOD`、テーマ**ランウェイ**）で、1〜2点のネット注文を出荷しています。実在の商品：Flexiの靴（スタイル415306のブラウンは25〜30の11サイズでハーフサイズあり、ブーティ419409、そのほかのスタイル）、Quirelliの靴1足、Levi's 501のパンツ（出典は`docs/procesos/nichos.md` §4.4）。

![Paso Firmeの在庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/inventario.png?raw=true)

---

## 0. 例を読み込む

```mermaid
flowchart LR
  A(["pnpm seed:nicho moda"]) --> B["業種の組織と<br/>ユーザー"]
  B --> C["倉庫MOD：区画、リザーブ、<br/>サイズのマトリクス、配送用の箱"]
  C --> D["ネット注文、空の区画、<br/>1点ずつの梱包、返品1件がある1日"]
  D --> E(["スクリーンショットとマニュアル。自分用と<br/>印の付いたものはあとで追加"])
```

```bash
pnpm seed:nicho moda                # 組織NICHO-MODA、ユーザーadmin_moda
pnpm seed:nicho moda -- --completo  # オーダー200件
```

各ブロックには、**シナリオに含まれている**か**自分で追加する**かを示しています。スクリーンショットはシナリオから撮ったものです。

**標準的な倉庫との違い**

| 項目 | 標準 | アパレルとEC |
|---|---|---|
| 品目 | 1商品に1SKU | **スタイル + 色 + サイズごとに1SKU**（マトリクス）：スタイル415306のブラウンは11SKU |
| ピッキングロケーション | 混載可 | サイズを取り違えないよう**1区画に1SKU**。巡回は**つづら折り** |
| オーダー | 少なく大きい | 多数の**1〜2点**のオーダー、締め時刻あり |
| 梱包 | 任意、数量で | **必須**で**1点ずつ**（1足ずつスキャン）、該当する配送用の箱に入れる |
| 返品 | 少ない | 多い（NetSuiteによるとオンラインの衣料品で24.4%）：RMA、検品、区画への戻し |
| ロットと期限 | 商品による | 使いません。**シーズン**とスタイルは品目のデータとして持ちます |

---

## 1. レイアウト：ピッキング区画とリザーブ

![MODのロケーション](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ubicaciones.png?raw=true)

*シナリオに含まれています。*

| ゾーン | kind | ロケーション | 属性 | 理由 |
|---|---|---|---|---|
| `PICK` 1点ずつのピッキング | pick | 通路`P1`、`P2`、4段 × 3位置、棚 | `allowMixedItems: false`、巡回`serpentine` | 1区画に1SKU（1サイズ）。ピッキング担当は1本の通路を進み、次の通路を戻る |
| `RES` リザーブ（マスターケース） | storage | 通路`R1`、3段 × 2位置 | 種類`case` | 入荷したシーズン品がケースのまま待つ |

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 10, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

**範囲を指定して作成**の**プレビュー**を使うと、通路`P2`の順序が`P1`と逆向きになっていることを確認できます。

**スロットと補充（自分で追加します）。** いちばん売れるサイズ（26〜28）は、最小と最大を決めて専用の区画に置き、補充はリザーブから行います。

```json
{ "warehouseCode": "MOD", "locationCode": "P1-01-02-02", "sku": "MOD-FX-415306-CAF-27", "minQty": 2, "maxQty": 6 }
```

（シナリオではサイズ27が`P1-01-02-02`にあります。別の品目が入っている区画にはスロットを設定できないので、先に**在庫**で確認してください。）

---

## 2. 品目：サイズのマトリクス

![MODの保管ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas.png?raw=true)

### 2.1 分類（シナリオに含まれています）

`MOD-CALZADO`と`MOD-ROPA`。アパレルでは、購買のレポート用に商品の**ファミリー**（靴 > 紳士 > カジュアル）も作るとよいでしょう。分類は動作のために使います。

### 2.2 サイズごとに1SKU

サイズごとに、スタイル、色、サイズ、シーズンのデータを持つ独自のSKUにします。シナリオでは次のように登録します。

```json
{ "sku": "MOD-FX-415306-CAF-27", "description": "Flexi Sneaker casual hombre estilo 415306 café talla 27 (Par en caja individual)",
  "itemClassCode": "MOD-CALZADO", "baseUom": "PZA",
  "attributes": { "estilo": "415306", "color": "Café", "talla": "27", "ancho": "EEE", "corte": "sintético", "temporada": "Permanente" } }
```

`attributes`は自由な形式で、検証されません。**検証してレポートの列に出したい**場合は、カスタム項目に変えます（6節）。

### 2.3 配送用の箱のカタログ（シナリオに含まれています）

| コード | 用途 | 内寸 | 最大重量 | 風袋 |
|---|---|---|---|---|
| `ECO-ZAP` | 1足 | 36 × 24 × 14 cm | 5 kg | 0.25 kg |
| `ECO-MED` | 2点 | 40 × 30 × 25 cm | 10 kg | 0.4 kg |

寸法はデモの方針です（`carton.type_set`）。`pack.suggest`が、容積、寸法、重量から箱を提案します。

### 2.4 グループ（必要になったら自分で追加します）

衣料品と革靴は、においと湿気を吸います。エアゾールの靴用クリーナーや靴墨を扱う場合：

1. グループ`MOD-G-ABSORBE`（カテゴリ`odor`）を`MOD-ROPA`と`MOD-CALZADO`に、`MOD-G-OLOR`（カテゴリ`odor`）をクリーナーに割り当てます。
2. 倉庫でルール`MOD-G-OLOR` ↔ `MOD-G-ABSORBE` = `adjacent`。
3. クリーナーが可燃性エアゾール（クラス2.1）なら、その危険物分類と、危険物可のロケーションも設定します（標準版 §3.7）。

---

## 3. 設定

![MODの設定](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/ajustes.png?raw=true)

| 設定 | レベル | 値 | 理由 | 出どころ |
|---|---|---|---|---|
| `outbound.require_packing` | 倉庫`MOD` | `true` | 梱包を通らずに出荷するものはない | シナリオ |
| `outbound.pack_scan_each` | 倉庫`MOD` | `true` | 1足ずつスキャンし、数量は入力しない | シナリオ |
| `inbound.putaway_zone_codes` | 倉庫`MOD` | `["RES"]` | 入庫したものはリザーブへ。区画は補充で埋める | シナリオ |
| `returns.window_days` | 倉庫`MOD` | `30` | 返品の期限 | シナリオ |
| `ui.theme` | 倉庫`MOD` | テーマ「ランウェイ」 | 7節 | シナリオ |
| `returns.require_original_order` | 倉庫`MOD` | `true`（デフォルト） | すべてのRMAは実際のオーダーから作る | 自分で追加（確認） |
| `returns.restock_opened` | 分類`MOD-CALZADO` | `true` | 家で試着した靴は、箱がそろっていれば区画に戻す | 自分で追加 |
| `returns.restock_opened` | 分類`MOD-ROPA` | `false` | 開封した衣類は区画に直接戻さず、検品へ | 自分で追加 |
| `outbound.pack_weight_check` | 倉庫`MOD` | `"warn"` | 1点入りの箱が多い：ラインを止めずに警告 | 自分で追加 |
| `count.event_triggers` | 倉庫`MOD` | `["empty_on_pick","pick_variance"]` | ピッキング担当が区画を空で見つけたら数える | 自分で追加 |

**締め時刻つきのウェーブのテンプレート（自分で追加します）**：14:00より前に入ったオーダーは、6オーダーのカートで当日出荷します。

```json
{ "warehouseCode": "MOD", "code": "WEB-CORTE", "name": "Tienda en línea, corte 14:00", "pickMethod": "cluster",
  "stagingLocationCode": "PREP-01", "customerCode": "MOD-TIENDA", "cutoffTime": "14:00", "clusterSize": 6, "maxOrders": 300 }
```

---

## 4. 返品

業務の流れ図：[アパレルのユーザーマニュアルの返品](../usuario/moda.md#9-返品とサイズ交換)。各手順を決める設定：

```mermaid
flowchart LR
  A(["顧客からの荷物"]) --> B{"RMAがある？"}
  B -->|いいえ| C{"returns.allow_without_rma"}
  C -->|オフ| X(["受け取らない"])
  C -->|オン| D
  B -->|はい| E{"returns.window_days以内？"}
  E -->|いいえ| F["承認"]
  E -->|はい| D["DEV-01で受け取る"]
  F --> D
  D --> G{"returns.inspection_required"}
  G -->|はい| H["検品"]
  G -->|いいえ| I(["再棚入れ"])
  H -->|開封済みで、分類の<br/>returns.restock_openedがオフ| J(["販売に戻さない"])
  H -->|良好| I
```

![MODの返品](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/devoluciones.png?raw=true)

シナリオは返品を最後まで実行します。顧客が別のサイズを求め、RMAを作り（`rma.create`、理由`TALLA`）、靴が良好な状態で`DEV-01`に届き、処置**再棚入れ**で区画へ戻すよう検品されます。これを動かすために設定するもの：

| 項目 | 場所 |
|---|---|
| RMAの期限と有効期間 | `returns.window_days`、`returns.rma_valid_days` |
| 再棚入れの前に検品するか | `returns.inspection_required` |
| 開封済みの品を販売に戻すか | 分類ごとの`returns.restock_opened` |
| RMAなしでの受け取り（予告のない荷物） | `returns.allow_without_rma`（オフ：おすすめ） |
| 返品のロケーション | ゾーン`DEV`、用途`returns`のロケーション`DEV-01` |

---

## 5. アパレルの独自ルール

各ルールは、標準版のサイクル（[下書き、シミュレーション、テスト中、有効化](estandar.md#93-ルールを作る手順)）に従います。それぞれが働く場所：

```mermaid
flowchart LR
  A["移動"] --> B["作業"] --> C["引き当て"] --> D["出荷"]
  R1["5.1 衣類は床の段に置かない"] -.-> A
  R3["5.3 速達を先に"] -.-> B
  R4["5.4 セール品はネットショップに出さない"] -.-> C
  R2["5.2 送り状番号なしでは出さない"] -.-> D
```

![MODの独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reglas-propias.png?raw=true)

*自分で追加します。* 標準版のサイクル（9節）：下書き → シミュレーション → テスト中 → 有効化。

### 5.1 衣類は床の段に保管しない

```mermaid
flowchart LR
  A(["衣類を移動または棚入れ"]) --> B{"1段目以下？"}
  B -->|はい| C(["メッセージつきでブロック"])
  B -->|いいえ| D(["実行"])
```

繊維は床のほこりと湿気を吸います。

1. **新しいルール**、コード`MOD-ROPA-PISO`、*ロケーションへの移動*。
2. **もし…**（すべて）：`item.classes`が`MOD-ROPA`を含む。`location.level_num`が`1`以下。
3. **そのとき…**：メッセージつきで*ブロック*。
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "MOD-ROPA" },
                        { "field": "location.level_num", "op": "lte", "value": 1 } ] },
     "then": [ { "action": "block", "message": "{item.sku} es ropa y {location.code} está a nivel de piso: súbela al nivel 2 o más." } ] }
   ```
4. 最近の**在庫移動記録**で**シミュレーション**すると、Levi's 501の棚入れを何件、どの区画で止めていたかがわかります。1週間**テスト中**にしてから**有効にします**（ブロックするので承認が必要です）。

### 5.2 ネットショップのオーダーは送り状番号なしでは出荷しない

```mermaid
flowchart LR
  A(["MOD-TIENDAのオーダーを出荷"]) --> B{"送り状番号がある？"}
  B -->|はい| C(["出荷済み"])
  B -->|いいえ| D["送り状番号を求める"]
  D --> C
```

*出荷時*に、コマンドに送り状番号がなければ入力を求めます。

```json
{ "code": "MOD-GUIA", "name": "Pedido web sin guía no sale", "hook": "ship.validate", "priority": 20,
  "scope": { "kind": "warehouse", "code": "MOD" },
  "definition": {
    "when": { "all": [ { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
                       { "field": "input.trackingNumber", "op": "not_exists" } ] },
    "then": [ { "action": "require_field", "field": "input.trackingNumber", "label": "Número de guía de la paquetería" } ] } }
```

複数のオーダーをまとめて出荷すると、ルールは一覧の最初のオーダーだけを見ます。ECでは、オーダーを1件ずつ、それぞれの送り状番号を付けて出荷するのがよいでしょう（シナリオもそうしています）。

### 5.3 速達のオーダーを先に

```mermaid
flowchart LR
  A(["ピッキング作業"]) --> B{"優先度1または2のオーダー？"}
  B -->|はい| C(["優先度1"])
  B -->|いいえ| D(["通常の優先度"])
```

優先度1または2（速達配送）のオーダーを先にピッキングします。

```json
{ "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "pick" },
                     { "field": "order.priority", "op": "lte", "value": 2 } ] },
  "then": [ { "action": "set_priority", "value": 1 } ] }
```

ポイントは*作業の割り当て*。**未完了の作業**でシミュレーションします。

### 5.4 セール用に分けたものは定価で売らない

```mermaid
flowchart LR
  A(["オーダーを引き当てる"]) --> B{"顧客はMOD-TIENDA？"}
  B -->|はい| C["ゾーンLIQを除外"]
  B -->|いいえ| D["すべてのゾーン"]
  C --> E(["ロットとロケーションを引き当て"])
  D --> E
```

シーズンの終わりにゾーン`LIQ`を作り、アウトレットに回すものをそこへ移します。このルールで、ネットショップがそれを取らないようにします。

```json
{ "when": { "field": "order.customer", "op": "eq", "value": "MOD-TIENDA" },
  "then": [ { "action": "exclude_locations", "where": { "zones": ["LIQ"] } } ] }
```

ポイントは*ピッキングの引き当て順*。**未処理のオーダー**でシミュレーションすると、`LIQ`の靴を取っていた明細と、ルールがあるとどこから出るかが表示されます。

---

## 6. 項目とレポート

![MODの項目](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/campos.png?raw=true)

*自分で追加します。*

| エンティティ | コード | 型 | 用途 |
|---|---|---|---|
| 品目 | `estilo` | テキスト、必須 | 1つのスタイルのサイズをまとめる |
| 品目 | `talla` | テキスト | メキシコのサイズ（25、25.5…）または衣類のサイズ |
| 品目 | `temporada` | リスト：通年、2026年秋冬、2027年春夏 | セールとレポート |
| 出荷オーダー | `canal` | リスト：自社ショップ、マーケットプレイス | チャネルごとの返品を測る |
| 出荷オーダー | `regalo` | はい/いいえ | 価格なしの梱包 |

```json
{ "entity": "item", "code": "temporada", "label": "Temporada", "dataType": "list",
  "options": ["Permanente", "Otoño-Invierno 2026", "Primavera-Verano 2027"] }
```

品目がすでに持っている`attributes`を検証つきの項目に移すには：**記録の値を入力・訂正**で1件ずつ、またはデータ移行で`customFields.estilo`の列を使います。

![MODのレポート](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/reportes.png?raw=true)

**「スタイル・サイズ別の在庫」**：データ元は*在庫*。列は`estilo`、`talla`、SKU、ロケーション、利用可能数。`estilo`と`talla`でグループ化して利用可能数を合計します。サイズ欠け（在庫ゼロのサイズ）がひと目でわかります。

**「今月の返品」**：データ元は*在庫移動記録*。フィルターは*種類*が`return`に等しい。SKUでグループ化して数量を合計します。

---

## 7. テーマ「ランウェイ」

![外観「ランウェイ」](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/apariencia.png?raw=true)

*シナリオに含まれています。* アイボリーの上にプラムとコーラル、幾何学的な書体、大きく丸めた角：

```json
{ "preset": "pasarela", "brandName": "Paso Firme", "primary": "#6d2851", "accent": "#d9485f",
  "background": "#faf6f3", "surface": "#ffffff", "text": "#24141d", "nav": "#3f1430",
  "font": "geometrica", "radius": 14, "density": "comfortable", "fontScale": 1 }
```

1点ずつの梱包は、梱包台のタブレットで行います。

![Paso Firmeでの梱包](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/tableta/empaque.png?raw=true)

**スキャンだけのピッキングRF画面（自分で追加します）**：**カスタマイズ → RF画面**で、倉庫`MOD`向けに：

```json
[ { "flow": "pick", "title": "Surtir pieza", "requireScan": true,
    "steps": [ { "field": "locationCode" }, { "field": "sku" } ] } ]
```

---

## 8. 例の1日にシステムが止めるもの

| 例外 | システムの動作 | 原因となる設定 |
|---|---|---|
| ピッキング担当がサイズ27の区画に着くと空 | `pick.location_empty`：区画の棚卸を依頼し、リザーブから引き当て直す | イベントによる棚卸、保管エリアからの引き当て |
| オーダーにないサイズ30をスキャン | 梱包時にその品を拒否 | 1点ずつの梱包 |
| 顧客がサイズ違いで返品 | RMA、検品、区画へ戻す | 返品の設定 |

## 9. まだ対応していないこと（正直に）

- 親エンティティとしてのスタイル：サイズの並びを一度に登録し、レポートを作らずにスタイル別の在庫を見ること。
- 吊り下げの衣類（吊り下げのロケーションと、吊り下げ/たたみの変換）。
- シーズンごとのセールを1回の手順で行うこと（1シーズンのものをまとめて印を付けて移動）。
- 独自ルールは、まだオーダーのカスタム項目（`canal`、`regalo`）を読めません。入力とレポートに使えるだけです。
