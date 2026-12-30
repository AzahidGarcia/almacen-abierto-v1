<!-- fuente: docs/manuales/administracion/refacciones.md 02fd34d81218 -->
# 管理マニュアル：自動車部品

[Español](../../../manuales/administracion/refacciones.md) · [English](../../../en/manuales/administracion/refacciones.md) · [简体中文](../../../zh-CN/manuales/administracion/refacciones.md) · **日本語** · [Português](../../../pt-BR/manuales/administracion/refacciones.md) · [Deutsch](../../../de/manuales/administracion/refacciones.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

[標準マニュアル](estandar.md)の業種別版です。**自動車部品の卸売業者で何を、どの値で、なぜ設定するか**を説明します。各画面の一般的な手順は標準版にあります。

例の倉庫：架空のブランド**「El Pistón」の卸売業者**（コード`REF`、テーマ**整備工場**）で、2つの整備工場と1つの車両フリートに供給しています。実在の商品：LTHのバッテリーL-24F-710（16.77 kg、27.8 × 17.4 × 21.9 cm、クラス8）とL-47-660、NGKのスパークプラグBKR6E-11とIZFR6B、日産純正のブレーキパッド、FRAMのフィルターPH3593A、ミシュランのタイヤPrimacy 4 205/55 R16（出典は`docs/procesos/nichos.md` §4.1）。

![El Pistónの在庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true)

---

## 0. 例を読み込む

```mermaid
flowchart LR
  A(["pnpm seed:nicho refacciones"]) --> B["業種の組織と<br/>ユーザー"]
  B --> C["バッテリー、タイヤ、小物部品、<br/>下取り部品（コア）のある倉庫"]
  C --> D["ゾーン外のバッテリー、一部出荷の欠品、<br/>コアがある1日"]
  D --> E(["スクリーンショットとマニュアル。自分用と<br/>印の付いたものはあとで追加"])
```

```bash
pnpm seed:nicho refacciones          # 組織NICHO-REFACCIONES、ユーザーadmin_refacciones
pnpm seed:nicho refacciones -- --completo
```

各ブロックには、**シナリオに含まれている**か**自分で追加する**かを示しています。

**標準的な倉庫との違い**

| 項目 | 標準 | 自動車部品 |
|---|---|---|
| ロケーション | 1種類のラック | **小物部品**の棚（1区画に1SKU）、**タイヤラック**（1位置に8本）、**バッテリー用の補強棚**（腐食性物質可、棚板1枚あたり300 kg） |
| 危険物 | — | **クラス8**のバッテリーは危険物可のロケーションだけ。可燃性物質（3）とエアゾール（2.1）とは混載不可 |
| 回転方式 | 入庫日によるFIFO | **製造日**（ロット）による：古いバッテリーは充電が落ち、タイヤは使わなくても劣化します |
| 欠品 | 止まる | オーダーは**一部出荷**。区画は棚卸します |
| 返品 | 顧客から | 整備工場が返す**下取り部品（コア）**（使用済みバッテリー）。クレジットを得るためメーカーへ返却します |

---

## 1. レイアウト

![REFのロケーション](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ubicaciones.png?raw=true)

*シナリオに含まれています。*

| ゾーン | ロケーション | 属性 |
|---|---|---|
| `CHI` 小物部品 | 通路`A`、4段 × 4位置、棚、用途`pick` | `allowMixedItems: false` |
| `LLA` タイヤラック | 通路`L`、2段 × 2位置 | `maxUnits: 8`、混載なし |
| `BAT` バッテリー（クラス8） | 通路`B`、2段 × 2位置、床置きの`CASCOS-01` | `hazmatApproved: true`, `maxWeightKg: 300` |

```json
{ "warehouseCode": "REF", "zoneCode": "BAT", "role": "storage", "aisles": ["B"], "racks": 1,
  "levels": 2, "positions": 2, "kind": "shelf", "hazmatApproved": true, "maxWeightKg": 300 }
```

タイヤ8本の容量と棚板1枚あたり300 kgはデモの方針です。実際のラックの仕様書を使ってください。300 kgなら、重量の上では棚板1枚にL-24F-710のバッテリーが17個載りますが、先に容積で決まります。

---

## 2. 品目、分類、危険物

![REFの保管ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas.png?raw=true)

**分類（シナリオ）**：`REF-CHICAS`、`REF-LLANTAS`、`REF-ACUM`、`REF-CASCOS`。

**バッテリー**（国連分類8、ロット = 製造日）：

```json
{ "sku": "REF-LTH-24F-710", "description": "LTH Acumulador L-24F-710 AGM 12 V 70 Ah (Pieza, grupo BCI 24F)",
  "itemClassCode": "REF-ACUM", "lotControlled": true, "hazardClass": "8",
  "weightKg": 16.77, "lengthCm": 27.8, "widthCm": 17.4, "heightCm": 21.9,
  "attributes": { "grupo_bci": "24F", "cca": 710 } }
```

「非こぼれ性」のAGMバッテリーは、該当する試験に合格していれば輸送では適用除外になることがあります。メーカーのデータシートで確認してください。保管では腐食性物質として扱います。

**区分保管の表（シナリオ）**。可燃性の添加剤やエアゾールが入ってきたときに備えたものです。

```json
{ "classA": "8", "classB": "3", "separation": "location", "note": "Corrosivos lejos de inflamables" }
{ "classA": "8", "classB": "2.1", "separation": "location", "note": "Corrosivos lejos de aerosoles inflamables" }
```

さらに倉庫で`location.hazmat_requires_approved_location = true`にします。シナリオでは、バッテリーを小物部品の棚に棚入れしようとすると拒否されます：「REF-LTH-24F-710は危険物（クラス8）ですが、ロケーションA-01-01-01は危険物可になっていません」。

**タイヤはタイヤラックだけに（自分で追加します）：** グループ`REF-G-LLANTA`（カテゴリ`size`）を分類`REF-LLANTAS`に割り当て、ゾーン`LLA`は`REF-G-LLANTA`**だけを受け入れる**ようにします。タイヤラックを物置代わりに使わせないためです。

---

## 3. 設定

![REFの設定](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/ajustes.png?raw=true)

| 設定 | レベル | 値 | 理由 | 出どころ |
|---|---|---|---|---|
| `outbound.allocation_strategy` | 倉庫`REF` | `"FIFO"` | 古いものから先に出す | シナリオ |
| `location.hazmat_requires_approved_location` | 倉庫`REF` | `true` | クラス8は危険物可のロケーションだけ | シナリオ |
| `inbound.putaway_zone_codes` | 分類`REF-CHICAS`、`REF-LLANTAS`、`REF-ACUM`、`REF-CASCOS` | `["CHI"]`、`["LLA"]`、`["BAT"]`、`["BAT"]` | ファミリーごとにそのゾーンへ | シナリオ |
| `ui.theme` | 倉庫`REF` | テーマ「整備工場」 | 6節 | シナリオ |
| `outbound.allocation_strategy` | 分類`REF-ACUM` | `"LOT"` | ロットは製造日`F` + YYYYMMDDで、テキストとして正しく並ぶ：あとから届いても、製造の古いものから出る | 自分で追加 |
| `location.heavy_item_kg` | 分類`REF-ACUM` | `15` | 16.77 kgのバッテリーは全体のしきい値23 kgに届かない。こうすると重量物として数えられ、エルゴノミクスに基づく棚入れで下の段に置かれる | 自分で追加 |
| `outbound.allow_substitution` | 倉庫`REF` | `true` | 代替品が登録されていれば（`order.substitute_set`）、ピッキング担当は同等品を取れる | 自分で追加 |
| `outbound.shortage_action` | 倉庫`REF` | `"ship_partial"`（デフォルト） | 整備工場は、あるものだけでも受け取るほうを好む | 確認 |

タイヤに注意：DOTコードには週と年（`WWYY`。例：`0126` = 2026年の第1週）が入っていて、テキストとしては正しく**並びません**。タイヤで`LOT`を使うなら、ロットを年と週の順（`2601`）で入力してください。そうでなければFIFOのままにします。

**ABCによる循環棚卸（自分で追加します）**：Aは毎週、Bは毎月、Cは四半期ごと（`docs/procesos/nichos.md` §3.7で引用している慣行）。

```json
{ "warehouseCode": "REF", "name": "ABC refacciones", "aDays": 7, "bDays": 30, "cDays": 90, "blind": true }
```

---

## 4. 独自ルール

各ルールは、標準版のサイクル（[下書き、シミュレーション、テスト中、有効化](estandar.md#93-ルールを作る手順)）に従います。それぞれが働く場所：

```mermaid
flowchart LR
  A["棚入れの提案"] --> B["移動"] --> C["在庫調整"]
  R1["4.1 重いものは下"] -.-> A
  R2["4.2 コアはCASCOS-01だけ"] -.-> B
  R3["4.3 10個を超える在庫調整"] -.-> C
```

![REFの独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/reglas-propias.png?raw=true)

*自分で追加します。* 標準版のサイクル（9節）。

### 4.1 重いものは下に棚入れする

```mermaid
flowchart LR
  A(["棚入れを提案"]) --> B{"15 kgを超える？"}
  B -->|いいえ| C(["通常の提案"])
  B -->|はい| D["1段目を優先し、<br/>3段目と4段目を除外"]
  D --> E(["下の段を提案"])
```

テンプレート**重いものは下に置く**を、15 kg、優先は1段目、3段目と4段目は禁止として使います（小物部品の棚は4段です）。

```json
{ "template": "pesado_niveles_bajos", "code": "REF-PESADO-ABAJO",
  "params": { "weightKg": 15, "lowLevels": ["1"], "highLevels": ["3", "4"] },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

200件の入庫で**シミュレーション**します。入庫ごとに、以前提案していたロケーションと、ルールがあると提案するロケーションが表示されます。提案を変えるだけなので、有効化に承認は要りません。

### 4.2 コアは決まった場所だけに

```mermaid
flowchart LR
  A(["コアを移動"]) --> B{"CASCOS-01以外の<br/>保管またはピッキングの移動先？"}
  B -->|はい| C(["ブロック：CASCOS-01へ"])
  B -->|いいえ：CASCOS-01、バース、<br/>または出荷| D(["実行"])
```

使用済みバッテリー（コア）は、メーカーに返すため`CASCOS-01`に集めます。新品と混ざると、誰かが中古品を売ってしまいます。

```json
{ "when": { "all": [ { "field": "item.classes", "op": "contains", "value": "REF-CASCOS" },
                     { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                     { "field": "location.code", "op": "neq", "value": "CASCOS-01" } ] },
  "then": [ { "action": "block", "message": "{item.sku} es un casco usado: va a CASCOS-01, no a {location.code}." } ] }
```

ポイントは*ロケーションへの移動*。用途の条件があるので、コアが出入りするバースと出荷は通ります。

### 4.3 大きな在庫調整は監督者が承認する

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"10個を超える？"}
  B -->|はい| C(["承認待ち"])
  B -->|いいえ| D(["適用"])
```

```json
{ "template": "ajuste_mayor_supervisor", "code": "REF-AJUSTE-10", "params": { "units": 10 },
  "scope": { "kind": "warehouse", "code": "REF" } }
```

スパークプラグ10個は少しですが、バッテリーやタイヤ10個は大きな金額です。金額で区別したい場合は、分類ごとの単価（`inventory.unit_cost`）とともに`inventory.adjust_approval_threshold_value`を使うほうがよいでしょう。

---

## 5. 項目とレポート

![REFの項目](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/campos.png?raw=true)

| エンティティ | コード | 型 | 用途 |
|---|---|---|---|
| 品目 | `numero_parte_fabricante` | テキスト | 箱に書かれた番号（410602581R） |
| 品目 | `requiere_casco` | はい/いいえ | 整備工場が使用済みバッテリーを返す必要がある |
| 取引先（顧客） | `tipo_cliente` | リスト：整備工場、フリート、店頭 | 顧客の種類別のレポート |

**「返却待ちのコア」**：データ元は*在庫*。フィルターは*品目の分類*が`REF-CASCOS`に等しい。列はロケーション、SKU、数量。

**「ピッキング時の欠品」**：データ元は*オーダーの明細*。フィルターは*欠品*が0より大きい。SKUでグループ化して欠品を合計します。各区画の最小値を見直す基準になります。

---

## 6. テーマ「整備工場」

![外観「整備工場」](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/apariencia.png?raw=true)

*シナリオに含まれています。* スチールグレーと安全色の黄色、端末ですばやく読める長体の書体、表示密度は**コンパクト**（店頭カウンターで画面に多くの行を出すため）：

```json
{ "preset": "taller", "brandName": "El Pistón", "primary": "#334155", "accent": "#ca8a04",
  "background": "#f1f2f4", "surface": "#ffffff", "text": "#111827", "nav": "#1f2937",
  "font": "condensada", "radius": 4, "density": "compact", "fontScale": 1 }
```

![El Pistónでのピッキング](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true)

---

## 7. 例の1日にシステムが止めるもの

| 例外 | システムの動作 | 原因となる設定 |
|---|---|---|
| バッテリーを普通の棚へ | 棚入れを拒否 | `hazmat_requires_approved_location`と、`hazmatApproved`のないロケーション |
| 区画にないブレーキパッド | `pick.short`：棚卸を依頼し、オーダーは一部出荷 | `outbound.shortage_action` |
| 整備工場が返すコア | `CASCOS-01`へのブラインド入庫と、メーカーへの返品（`rtv.create`、`rtv.pick`、`rtv.ship`） | コアのゾーンと分類 |

## 8. まだ対応していないこと（正直に）

- マスターの関係としての部品番号の置き換え（古い番号が新しい番号になる）。現在は代替品としてだけ扱えます。
- 車両ごとの適合（年式、メーカー、モデル）。これは通常、販売システムにあります。
- 回転率に応じて自動で動かすスロッティング：`view.slotting`は提案するだけで、動かしません。
- ルールの条件としてのバッテリーの月齢（「補充電なしで6か月を超えたものは売らない」）。ルールが読むのはロットの期限で、製造日ではありません。
