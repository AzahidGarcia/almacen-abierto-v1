<!-- fuente: docs/manuales/administracion/frio.md 37cffc928ae7 -->
# 管理マニュアル：コールドチェーン（冷蔵品と冷凍品）

[Español](../../../manuales/administracion/frio.md) · [English](../../../en/manuales/administracion/frio.md) · [简体中文](../../../zh-CN/manuales/administracion/frio.md) · **日本語** · [Português](../../../pt-BR/manuales/administracion/frio.md) · [Deutsch](../../../de/manuales/administracion/frio.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

## ひと目でわかる概要

- **内容：** 食品の冷蔵・冷凍倉庫向けの、業種別の管理マニュアルです。何を、どの値で、なぜ設定するか（2つの庫室、ファミリー、ファミリーごとの設定、品質管理、独自ルール、項目、テーマ）を説明します。
- **すぐに見たい方へ：** [0. 例を読み込む](#0-例を読み込む) · [3. ファミリーごとの設定](#3-ファミリーごとの設定) · [5. コールドチェーンの独自ルール](#5-コールドチェーンの独自ルール) · [9. まだ対応していないこと](#9-まだ対応していないこと正直に)

[標準マニュアル](estandar.md)の業種別版です。**食品の冷蔵・冷凍倉庫で何を、どの値で、なぜ設定するか**を説明します。各画面の一般的な手順は標準版にあります。

例の倉庫：架空のブランド**「Cumbre Fría」の冷蔵・冷凍倉庫**（コード`CFR`、テーマ**氷河**）で、1つの店舗と1つの業務用キッチンに供給しています。実在の商品：Lalaの牛乳1 L、Yoplaitのヨーグルト1 kg、Lalaのオアハカチーズ400 g、La Huertaの冷凍野菜500 g、Bachocoのナゲットと鶏むね肉（出典は`docs/procesos/nichos.md` §4.3）。

![Cumbre Fríaの在庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true)

---

## 0. 例を読み込む

```mermaid
flowchart LR
  A(["pnpm seed:nicho frio"]) --> B["業種の組織と<br/>ユーザー"]
  B --> C["倉庫CFR：庫室、ファミリー、<br/>品目、ファミリーごとの設定"]
  C --> D["温度の範囲外、ぬるい冷凍品、<br/>ロスがある1日"]
  D --> E(["スクリーンショットとマニュアル。自分用と<br/>印の付いたものはあとで追加"])
```

```bash
pnpm seed:nicho frio                # 組織NICHO-FRIO、ユーザーadmin_frio
pnpm seed:nicho frio -- --completo
```

各ブロックには、**シナリオに含まれている**か**自分で追加する**かを示しています。スクリーンショットはシナリオから撮ったものです。

**標準的な倉庫との違い**

| 項目 | 標準 | コールドチェーン |
|---|---|---|
| ロケーション | 混載可 | FEFOを正確にするため、**1パレットに1品目・1ロット** |
| 温度 | 常温 | 2つの庫室：**0〜4 °C**と**-18 °C以下**。冷凍品は決して冷蔵へ行かず、その逆もありません |
| 入庫 | 温度なし | **明細ごとの温度**：ぬるい冷蔵品は拒否。ぬるい冷凍品は**保留**で入り、品質管理が判定します |
| 回転方式 | FIFO | ファミリーごとに最低残存期限が違う**FEFO**（乳製品5日、食肉3日、冷凍品30日） |
| 単位 | バラ | 生の鶏肉は**キロ単位**で、小数あり |
| ロス | ときどき | 毎日、期限切れによるもの、理由つき |

規制の根拠（`docs/procesos/nichos.md` §3.2の要約）：NOM-251-SSA1-2009（メキシコの食品衛生の公式規格）。冷蔵は最高7 °C（5.5.2）、冷凍は製品が凍った状態を保つこと（5.5.3）、見える場所に温度計または記録計（5.2.5）、温度の記録（6.6.1）、入荷時の拒否基準：4 °Cを超える冷蔵品と解凍の跡がある冷凍品（5.6.7と表1）、加工品と未加工品を分けること（5.5.5）。

---

## 1. レイアウト：2つの庫室

![CFRのロケーション](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ubicaciones.png?raw=true)

*シナリオに含まれています。*

| ゾーン | kind | ロケーション | 属性 |
|---|---|---|---|
| `REF` 冷蔵庫 0〜4 °C | cold | 通路`F1`、`F2`、2段 × 2位置 | `pallet_single`、`refrigerated`、`allowMixedItems: false`、`allowMixedLots: false` |
| `CON` 冷凍庫 -18 °C | cold | 通路`C1`、2段 × 2位置 | `pallet_single`、`frozen`、混載なし |
| `CON` | | `C-CUA` 冷凍の隔離在庫、`C-MERMA` 冷凍のロス置き場 | `frozen` |

```json
{ "warehouseCode": "CFR", "zoneCode": "REF", "role": "storage", "aisles": ["F1", "F2"],
  "racks": 8, "levels": 2, "positions": 2, "kind": "pallet_single",
  "temperatureClass": "refrigerated", "allowMixedItems": false, "allowMixedLots": false }
```

隔離在庫とロス置き場も冷凍です。保留中の冷凍品も、品質管理が判断するまでは冷凍品のままだからです。

`location.enforce_temperature_class`がオン（デフォルト値）なので、シナリオでは典型的なエラーが出ます。フォークリフトの運転者が「バースに近かったから」と冷凍野菜を`F2-01-01-01`に置こうとすると、システムが拒否します（「FRI-LAHUERTA-COMB-500は冷凍品ですが、ロケーションF2-01-01-01は冷蔵です」）。

---

## 2. ファミリー、グループ、品目

![CFRの保管ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas.png?raw=true)

### 2.1 分類（シナリオに含まれています）

| 分類 | 親 | 品目 |
|---|---|---|
| `CFR-REFRIG` 冷蔵品 | — | — |
| `CFR-LACTEO` 乳製品 | `CFR-REFRIG` | Lalaの牛乳、Yoplait、オアハカチーズ |
| `CFR-CARNE` 生鮮食肉 | `CFR-REFRIG` | キロ単位のBachocoの鶏むね肉と切り身 |
| `CFR-CONG` 冷凍品 | — | La Huertaの野菜、Bachocoのナゲット、冷凍鶏むね肉 |

### 2.2 キロ単位の品目

生の鶏むね肉はキロ単位で保管して数え（基本単位`KG`）、小数でピッキングします（10.5 kgのオーダーなど）。

```json
{ "sku": "FRI-BACHOCO-PECHUGA-KG", "description": "Bachoco Pechuga de pollo fresca (Por kilo)",
  "itemClassCode": "CFR-CARNE", "baseUom": "KG", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

実重量つきのバラで扱いたい場合は、基準重量とともに`catchWeight: true`にし、許容差`item.catch_weight_tolerance_pct`を使います（標準版 §3.6）。

### 2.3 加熱前の食品は、常にそのまま食べられる食品の下（自分で追加します）

冷蔵庫には、生の鶏肉と、そのまま食べられる乳製品が一緒にあります。FDAのFood Codeは、動物性の加熱前食品をそのまま食べられる食品から分け、液だれしないよう加熱前の食品を下に置くことを求めています。

1. **グループ → 新しいグループ**：
   ```json
   { "code": "CFR-G-CRUDO", "name": "Crudo de origen animal", "category": "food_safety" }
   { "code": "CFR-G-LISTO", "name": "Listo para comer", "category": "food_safety" }
   ```
2. **割り当て**：`CFR-G-CRUDO`を分類`CFR-CARNE`に、`CFR-G-LISTO`を分類`CFR-LACTEO`に。
3. **保管の相性 → ルールを設定**、ゾーン`REF`だけを対象に：
   ```json
   { "groupA": "CFR-G-CRUDO", "groupB": "CFR-G-LISTO", "separation": "below",
     "warehouseCode": "CFR", "zoneCode": "REF", "note": "Crudo abajo de listo para comer (Food Code); NOM-251 5.5.5" }
   ```
4. 保存すると、いま乳製品の上に鶏肉があれば画面が警告します。**ルール違反の在庫**の欄に、移動するための一覧が出ます。

結果：1段目にヨーグルトがある列の2段目に鶏むね肉を棚入れしようとすると拒否されます。1段目なら通ります。

---

## 3. ファミリーごとの設定

![CFRの設定](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/ajustes.png?raw=true)

この業種の要は、**ファミリーごとに温度範囲、対応、最低残存期限を決める**ことです。**設定**で`FRI-BACHOCO-NUGGETS-500`、次に`FRI-LALA-ENTERA-1L`を入力すると、**設定元**の列が`CFR-CONG`と`CFR-LACTEO`の間で切り替わります。

| 設定 | レベル | 値 | 理由 | 出どころ |
|---|---|---|---|---|
| `outbound.allocation_strategy` | 倉庫`CFR` | `"FEFO"` | 期限の早いものから先に出す | シナリオ |
| `inbound.putaway_strategy` | 倉庫`CFR` | `["empty_location"]` | 1パレットに1ロット：常に空の位置へ | シナリオ |
| `inbound.putaway_zone_codes` | 分類`CFR-REFRIG` | `["REF"]` | 冷蔵品はその庫室へ（乳製品と食肉が受け継ぐ） | シナリオ |
| `inbound.putaway_zone_codes` | 分類`CFR-CONG` | `["CON"]` | 冷凍品はその庫室へ | シナリオ |
| `inbound.temperature_range_c` | 分類`CFR-REFRIG` | `{"min":0,"max":4}` | NOM-251の拒否基準 | シナリオ |
| `inbound.temperature_out_of_range_action` | 分類`CFR-REFRIG` | `"reject"` | ぬるい乳製品や鶏肉は入れない | シナリオ |
| `inbound.temperature_range_c` | 分類`CFR-CONG` | `{"min":-30,"max":-15}` | 冷凍 | シナリオ |
| `inbound.temperature_out_of_range_action` | 分類`CFR-CONG` | `"quarantine"` | ぬるい冷凍品は**保留**で入り、品質管理が氷の結晶を確認 | シナリオ |
| `outbound.min_remaining_shelf_life_days` | 分類`CFR-LACTEO` | `5` | 顧客向けの最低残存期限 | シナリオ |
| `outbound.min_remaining_shelf_life_days` | 分類`CFR-CARNE` | `3` | | シナリオ |
| `outbound.min_remaining_shelf_life_days` | 分類`CFR-CONG` | `30` | | シナリオ |
| `ui.theme` | 倉庫`CFR` | テーマ「氷河」 | 7節 | シナリオ |
| `inbound.require_temperature` | 分類`CFR-REFRIG`と`CFR-CONG` | `true` | 測らずに入庫させない | 自分で追加 |
| `lpn.allow_mixed_lots` | 倉庫`CFR` | `false` | 1ロットのパレット | 自分で追加 |
| `outbound.over_pick_tolerance_pct` | 分類`CFR-CARNE` | `3` | キロ単位では決してぴったりにならない：3%までの超過を受け入れる | 自分で追加 |
| `inventory.require_reason_catalog` | 倉庫`CFR` | `true` | すべてのロスにカタログの理由を付ける | 自分で追加 |

最後の設定をオンにする前に、期限切れによるロスの理由を登録しておきます。

```json
{ "code": "CADUCIDAD", "category": "shrinkage", "direction": "out", "requiresApproval": false, "warehouseCode": "CFR" }
```

---

## 4. 品質管理と承認

```mermaid
flowchart TD
  A(["ぬるい冷凍品"]) --> B["CFR-CONGのquarantine：<br/>保留でC-CUAに入る"]
  B --> C["入庫していない人が<br/>receipt.inspection_decide"]
  C --> D{"判定"}
  D -->|不合格| E(["破損：承認つきの<br/>廃棄"])
  D -->|合格| F(["庫室へ棚入れ"])
  G(["残存期限が足りないロット"]) --> H["引き当てられない"]
  H --> I["inventory.adjust shrinkage、CADUCIDAD"]
  I -->|しきい値を超える| J(["承認"])
  K(["庫室の故障"]) --> L(["ロケーションごとにinventory.hold_place"])
```

![CFRの承認](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/aprobaciones.png?raw=true)

シナリオでは、品質の責任者は監督者のロールを使います。行うことと、その設定場所：

| 場面 | コマンド | 設定 |
|---|---|---|
| ナゲットが-12 °Cで届く | 検査待ちとして、保留で`C-CUA`に入る | `CFR-CONG`の`temperature_out_of_range_action = quarantine` |
| 品質管理が氷の結晶を見つける | `receipt.inspection_decide`で不合格、処置は破損 | ダブルチェック：入庫した人は判定しない |
| 3日で期限が切れる牛乳（5日が必要） | 引き当てられない。`inventory.adjust`のカテゴリ`shrinkage`、理由`CADUCIDAD`のロスとして出す | `CFR-LACTEO`の最低残存期限、在庫調整の承認しきい値 |
| 庫室の故障 | 各ロケーションのものを`inventory.hold_place`で保留 | （ゾーン全体を一度に保留する機能はまだない。9節を参照） |

専用のロールがほしい場合は、**監督者**を「品質管理」としてコピーし、`receipt.inspection_decide`、`inventory.hold_place`、`inventory.hold_release`、`lot.hold`、`lot.release`、`disposal.create`と照会の権限を残します。

---

## 5. コールドチェーンの独自ルール

各ルールは、標準版のサイクル（[下書き、シミュレーション、テスト中、有効化](estandar.md#93-ルールを作る手順)）に従います。それぞれが働く場所：

```mermaid
flowchart LR
  A["入庫"] --> B["作業"] --> C["引き当て"]
  R1["5.1 温度の入力を必須に"] -.-> A
  R2["5.2 限界ぎりぎりの警告"] -.-> A
  R3["5.3 冷蔵・冷凍品の棚入れを先に"] -.-> B
  R4["5.4 業務用キッチン：7日"] -.-> C
```

![CFRの独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reglas-propias.png?raw=true)

*自分で追加します。* サイクルは標準版（9節）と同じです：下書き → シミュレーション → テスト中 → 有効化。

### 5.1 入庫時の温度入力を必須にする

```mermaid
flowchart LR
  A(["冷蔵品または冷凍品の入庫"]) --> B{"温度が入っている？"}
  B -->|はい| C(["温度範囲の確認へ進む"])
  B -->|いいえ| D{"ルールの状態"}
  D -->|テスト中| E(["警告だけ：入力を求めていたはず"])
  D -->|有効| F["ハンディターミナルが温度を求める"]
  F --> C
```

テンプレート**冷蔵品は温度の入力を必須に**（冷蔵品と冷凍品）、コード`CFR-TEMP`、倉庫`CFR`に適用：

```json
{ "template": "temperatura_al_recibir", "code": "CFR-TEMP", "scope": { "kind": "warehouse", "code": "CFR" } }
```

`inbound.require_temperature`と同じことをルールとして行います。必須にする前に、数日間試す（テスト中は警告だけ）のに使えます。

### 5.2 温度が限界ぎりぎりのときの警告

```mermaid
flowchart LR
  A(["冷蔵品の入庫"]) --> B{"3.5 °C以上？"}
  B -->|いいえ| C(["警告なし"])
  B -->|はい| D(["警告つきで入庫：<br/>記録計を確認"])
```

3.8 °Cの乳製品は入ります（範囲は0〜4）が、トラックの温度記録計を確認したほうがよいでしょう。新しいルール：

1. **新しいルール**、コード`CFR-LIMITE`、**確認のタイミング**：*入庫時*。
2. **もし…**（すべて）：`item.classes`が`CFR-REFRIG`を含む。`input.temperatureC`が`3.5`以上。
3. **そのとき…**：*警告のみ*。
   ```json
   { "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "CFR-REFRIG" },
                        { "field": "input.temperatureC", "op": "gte", "value": 3.5 } ] },
     "then": [ { "action": "warn", "message": "{item.sku} llegó en el límite de temperatura: revisa el registrador del camión." } ] }
   ```
4. 最近の**入庫**で**シミュレーション**すると、警告が出ていたはずの明細の数がわかります。警告するだけなので、有効化に承認は要りません。

### 5.3 冷蔵・冷凍品の棚入れを先に

```mermaid
flowchart LR
  A(["作業が作られる"]) --> B{"冷蔵品または冷凍品の<br/>棚入れ？"}
  B -->|はい| C(["優先度1"])
  B -->|いいえ| D(["通常の優先度"])
```

バースでは商品の温度が上がります。冷蔵・冷凍品の棚入れ作業を最優先にします。

```json
{ "code": "CFR-ACOMODO-1", "name": "Acomodo de frío primero", "hook": "task.assign", "priority": 10,
  "scope": { "kind": "warehouse", "code": "CFR" },
  "definition": {
    "when": { "all": [ { "field": "task.kind", "op": "eq", "value": "putaway" },
                       { "field": "item.temperature_class", "op": "in", "value": ["refrigerated", "frozen"] } ] },
    "then": [ { "action": "set_priority", "value": 1 } ] } }
```

**未完了の作業**でシミュレーションすると、優先度が上がる作業が表示されます。

### 5.4 業務用キッチンは残存期限7日を求める

```mermaid
flowchart LR
  A(["キッチンのオーダーを引き当てる"]) --> B["最低残存期限：ファミリーと<br/>顧客のうち厳しいほう"]
  B -->|乳製品| C(["7日：顧客が優先"])
  B -->|冷凍品| D(["30日：ファミリーが優先"])
```

```json
{ "template": "cliente_fefo_dias", "code": "CFR-COCINA-7", "params": { "customerCode": "CFR-COCINAINDUSTRIALSUR", "minDays": 7 },
  "scope": { "kind": "warehouse", "code": "CFR" } }
```

より厳しい最低残存期限が優先されます。その顧客の乳製品には7日（ファミリーの5日より長い）が適用され、冷凍品は30日のままです。

---

## 6. 項目とレポート

![CFRの項目](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/campos.png?raw=true)

*自分で追加します。*

| エンティティ | コード | 型 | 用途 |
|---|---|---|---|
| 入庫 | `registrador_en_rango` | はい/いいえ、必須 | トラックの記録計に温度逸脱がなかった |
| 入庫 | `placas` | テキスト | 冷凍・冷蔵車のナンバープレート |
| 入庫 | `temp_caja_c` | 数値、-30〜30 | 開けたときのトラックの荷台の温度 |
| 品目 | `vida_util_dias` | 数値 | 残存期限の%を計算するための、出荷時の賞味期間 |

```json
{ "entity": "receipt", "code": "registrador_en_rango", "label": "Registrador del camión en rango", "dataType": "boolean", "required": true }
```

![CFRのレポート](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/reportes.png?raw=true)

**「入庫ごとの温度」**：データ元は*入庫*。列は入庫番号、仕入先、SKU、ロット、温度 °C、入庫数と`registrador_en_rango`項目。日付で並べ替え。NOM-251（6.6.1）が求める記録です。

**「期限切れによるロス」**：データ元は*在庫移動記録*。フィルターは*理由*が`CADUCIDAD`に等しい。SKUでグループ化して数量を合計。月ごと。

---

## 7. テーマ「氷河」

![外観「氷河」](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/apariencia.png?raw=true)

*シナリオに含まれています。* 氷のような青にシアン、幾何学的な書体、丸みのある角：

```json
{ "preset": "glaciar", "brandName": "Cumbre Fría", "primary": "#155e8a", "accent": "#0e7490",
  "background": "#eef5fa", "surface": "#ffffff", "text": "#0c1d2b", "nav": "#0b2a40",
  "font": "geometrica", "radius": 12, "density": "comfortable", "fontScale": 1 }
```

庫室では手袋をして作業します。表示密度は**ゆったり**のままにし、端末の画面が小さければ文字サイズを1.15×に上げてください。端末での温度つき入庫はこのように見えます。

![Cumbre Fríaでの入庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true)

---

## 8. 例の1日にシステムが止めるもの

| 例外 | システムの動作 | 原因となる設定 |
|---|---|---|
| 9 °Cのヨーグルト | 明細を拒否。`receipt.refuse`の理由`temperature` | `CFR-REFRIG`の温度範囲と対応 |
| -12 °Cのナゲット | 保留で入り、品質管理が破損と判定 | `CFR-CONG`の対応`quarantine` |
| 冷凍品を冷蔵庫へ | 棚入れを拒否 | ロケーションと品目の温度 |
| 残存期限3日の牛乳（5日が必要） | ピッキングされず、理由つきのロスとして出る | `CFR-LACTEO`の最低残存期限 |

## 9. まだ対応していないこと（正直に）

- 庫室の温度の常時記録（センサー）とアラート。
- バースから庫室までの、冷気の外にいられる最大時間。
- ケースのGS1-128コードから重量を読むこと（ロットと期限はすでに読み取れます）。
- 設備が故障したとき、庫室のものを一度にすべて保留すること。現在はロケーションごとです（`inventory.hold_place`）。
- このマニュアルの`vida_util_dias`項目は参考情報で、まだどのルールも使っていません。顧客に残存期限の割合を求めるには、`customer.rotation_set`で`minShelfLifePct`を使います。
