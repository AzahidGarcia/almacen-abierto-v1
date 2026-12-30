<!-- fuente: docs/manuales/administracion/farmacia.md cd07889f962c -->
# 管理マニュアル：薬局と医療機器

[Español](../../../manuales/administracion/farmacia.md) · [English](../../../en/manuales/administracion/farmacia.md) · [简体中文](../../../zh-CN/manuales/administracion/farmacia.md) · **日本語** · [Português](../../../pt-BR/manuales/administracion/farmacia.md) · [Deutsch](../../../de/manuales/administracion/farmacia.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

## ひと目でわかる概要

- **内容：** 医薬品の物流センター向けの、業種別の管理マニュアルです。何を、どの値で、なぜ設定するか（隔離在庫を持つゾーン、分類、設定、衛生責任者、独自ルール、項目、テーマ）を説明します。
- **すぐに見たい方へ：** [0. 例を読み込む](#0-例を読み込む) · [4. 衛生責任者](#4-ロール衛生責任者) · [5. 薬局の独自ルール](#5-薬局の独自ルール) · [9. まだ対応していないこと](#9-まだ対応していないこと正直に)

[標準マニュアル](estandar.md)の業種別版です。ここでは各画面の仕組みは繰り返さず、**医薬品の物流センターで何を、どの値で、なぜ設定するか**と、その見え方を説明します。一般的な手順（設定の決め方、ルールのシミュレーションのしかた）は標準版にあり、ここからリンクしています。

例の倉庫：架空のブランド**「Botica Alameda」の医薬品物流センター**（コード`FAR`、テーマ**薬局**）で、2つの薬局に供給しています。商品は実在するもの（Tempra、Amoxil、Rivotril、Humulin N、Electrolit、BD Plastipak…）で、その出典は`docs/procesos/nichos.md` §4.2にあります。

![Botica Alamedaの在庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/inventario.png?raw=true)

---

## 0. 例を読み込む

```mermaid
flowchart LR
  A(["pnpm seed:nicho farmacia"]) --> B["組織NICHO-FARMACIA<br/>とユーザーadmin_farmacia"]
  B --> C["ゾーン、分類、品目、設定を持つ<br/>倉庫FAR：コマンドだけで作成"]
  C --> D["例外を含む<br/>1日分の業務"]
  D --> E(["用意されているもの：スクリーンショットとマニュアル。<br/>自分で追加するもの：印の付いた節"])
```

```bash
pnpm seed:nicho farmacia            # 組織NICHO-FARMACIA、ユーザーadmin_farmacia
pnpm seed:nicho farmacia -- --completo
```

このシナリオは、**コマンドだけで**倉庫を組み立て、例外を含む1日分の業務を実行します。このマニュアルでは、各ブロックが**シナリオに含まれている**か、手順に沿って**自分で追加する**かを示しています。スクリーンショットはシナリオから撮ったものです。自分で追加するものは、設定するとあなたの画面に表示されます。

**標準的な倉庫との違い**

| 項目 | 標準 | 薬局 |
|---|---|---|
| 入庫 | 入庫時に利用可 | すべて**隔離在庫**へ。入庫した人とは別の衛生責任者が解除します |
| 温度 | 常温 | 冷蔵の隔離在庫を持つ**2〜8 °Cのコールドチェーン**。範囲外はバースで拒否 |
| 規制医薬品 | — | **ケージ**にだけ置き、その隔離在庫もケージ内。2回スキャン。1つのロールが扱います |
| 回転方式 | FIFO | 厳格な**FEFO**。残り180日未満は入庫せず、90日未満はピッキングしません |
| ロケーション | 混載可 | **1区画に1商品**（似た規格の取り違えを防ぎます） |
| ロット回収 | ときどき | 数時間で：`lot.hold`でロットが引き当てられなくなります |

規制の根拠（`docs/procesos/nichos.md` §3.4の要約）：メキシコの一般保健法（Ley General de Salud）、保健用品規則（Reglamento de Insumos para la Salud）、事業所向けのメキシコ合衆国薬局方（FEUM）補遺、卸売業者向けのCOFEPRIS（メキシコの医薬品規制当局）の衛生管理責任者の指針（各取引でロットと期限を記録する、記録を3年間保存する、疑わしい製品を分ける、回収のためのトレーサビリティ）。WHOのガイド（TRS 1025、附属書7）は、隔離、不合格品、規制医薬品のための別々のエリア、または同等のセキュリティを持つ電子システムを求めています。

---

## 1. レイアウト：それぞれに隔離在庫を持つゾーン

![FARのロケーション](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ubicaciones.png?raw=true)

*シナリオに含まれています。* 大事な考え方：**隔離在庫も保管ロケーション**です。そのため、冷蔵品には冷蔵の隔離在庫が、規制医薬品には規制エリア内の隔離在庫が必要です。

| ゾーン | kind | ロケーション | 属性 | 理由 |
|---|---|---|---|---|
| `AND`, `SAL`, `DEV` | dock, staging, storage | `REC-01`, `PREP-01`, `EMB-01`, `DEV-01` | — | どの倉庫にも共通 |
| `CUA` 隔離在庫（常温） | quarantine | `CUA-01`, `CUA-02` | 用途と種類が`quarantine` | 入庫したものが判定を待つ |
| `GEN` 一般 15〜25 °C | storage | `A`/`B`-ラック-段-位置、3段 × 2位置、棚 | `allowMixedItems: false`, `allowMixedLots: true` | 1区画に1商品。同じ商品のロットは混在可 |
| `RED` コールドチェーン 2〜8 °C | cold | `R-01-01-01`… と `R-CUA` | `temperatureClass: refrigerated`、1区画に1商品 | インスリン。`R-CUA`は冷蔵の隔離在庫 |
| `CTRL` 規制医薬品のケージ | controlled | `K-01-01-01`… と `K-CUA` | `controlled: true` | 向精神薬。`K-CUA`は規制エリア内の隔離在庫 |

一般の保管エリアを作るコマンド（標準版の2.5節）：

```json
{ "warehouseCode": "FAR", "zoneCode": "GEN", "role": "storage", "aisles": ["A", "B"],
  "racks": 6, "levels": 3, "positions": 2, "kind": "shelf",
  "allowMixedItems": false, "allowMixedLots": true }
```

冷蔵の隔離在庫は、庫室の温度を持つロケーション1つだけです。

```json
{ "warehouseCode": "FAR", "zoneCode": "RED", "code": "R-CUA", "role": "quarantine",
  "kind": "quarantine", "temperatureClass": "refrigerated" }
```

---

## 2. 分類、グループ、品目

![FARの保管ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas.png?raw=true)

### 2.1 分類（シナリオに含まれています）

| 分類 | 親 | 品目 |
|---|---|---|
| `FAR-MED` 医薬品 | — | Tempra、Aspirina、Amoxil、Omeprazol、Metformina、Electrolit |
| `FAR-REDFRIA` コールドチェーン（2〜8 °C） | `FAR-MED` | Humulin Nのバイアルと KwikPen |
| `FAR-CTRL` 規制医薬品 | `FAR-MED` | Rivotril（クロナゼパム2 mg） |
| `FAR-DISP` 医療機器 | — | BD Plastipak 3 mlシリンジ |

下位分類は`FAR-MED`の設定（FEFO、最低残存期限）を受け継ぎ、自分に固有のもの（ゾーン、温度）だけを決めます。

### 2.2 品目

実例：インスリンHumulin Nは2〜8 °Cで保管し、凍らせてはいけません（処方情報）。ロット、期限、温度とともに登録します。

```json
{ "sku": "FAR-HUMULIN-N-10ML", "description": "Humulin N (Lilly) Insulina humana isófana 100 UI/ml (Frasco ámpula de 10 ml)",
  "itemClassCode": "FAR-REDFRIA", "baseUom": "PZA", "lotControlled": true, "expiryControlled": true,
  "temperatureClass": "refrigerated" }
```

クロナゼパムは規制医薬品として：`"controlled": true`、分類`FAR-CTRL`。

### 2.3 グループと制限（自分で追加します）

分類だけでも各商品は自分のゾーンへ送られます。グループを使うと、**そのゾーンがほかのものを一切受け入れなくなり**、「空いていたから」と常温品で冷蔵庫を埋められることがなくなります。

1. **保管ルール → グループ → 新しいグループ**：
   ```json
   { "code": "FAR-G-FRIO", "name": "Red fría", "category": "temperature", "preferredZoneCodes": ["RED"] }
   { "code": "FAR-G-CTRL", "name": "Controlado", "category": "pharma", "preferredZoneCodes": ["CTRL"] }
   ```
2. **グループの割り当て・解除**：`FAR-G-FRIO`を分類`FAR-REDFRIA`に、`FAR-G-CTRL`を分類`FAR-CTRL`に。
3. **保管の相性 → ゾーンとロケーションの制限**：ゾーン`RED`は`FAR-G-FRIO`**だけを受け入れ**、ゾーン`CTRL`は`FAR-G-CTRL`**だけを受け入れ**ます。
   ```json
   { "warehouseCode": "FAR", "zoneCode": "RED", "groupCode": "FAR-G-FRIO", "mode": "only" }
   ```
4. **品目ごと**タブで`FAR-HUMULIN-N-PEN`を見ると、分類`FAR-REDFRIA`から受け継いだ`FAR-G-FRIO`と、優先ゾーン`RED`が表示されるはずです。

規制医薬品がケージから出ないことは、コアがすでに保証しています。シナリオでは、Rivotrilを`A-01-01-01`へ移動しようとすると、「FAR-RIVOTRIL-2-30は規制品です：規制品用のロケーションにだけ保管できます…」と拒否されます。

---

## 3. 設定

![FARの設定](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/ajustes.png?raw=true)

**設定**で、「この品目で見る」に`FAR-HUMULIN-N-PEN`を入力します。**設定元**の列に、倉庫から来ている値と分類から来ている値が表示されます。

| 設定 | レベル | 値 | 理由 | 出どころ |
|---|---|---|---|---|
| `outbound.allocation_strategy` | 倉庫`FAR` | `"FEFO"` | 期限の早いものから先に出す | シナリオ |
| `outbound.min_remaining_shelf_life_days` | 倉庫`FAR` | `90` | 顧客の薬局の方針 | シナリオ |
| `inbound.receive_to_quarantine` | 倉庫`FAR` | `true` | すべて衛生責任者による解除を待つ | シナリオ |
| `inbound.min_shelf_life_days` | 倉庫`FAR` | `180` | 残り180日未満のロットは入庫しない | シナリオ |
| `inbound.putaway_zone_codes` | 倉庫`FAR` | `["GEN","CUA"]` | デフォルトの棚入れゾーン | シナリオ |
| `inbound.putaway_zone_codes` | 分類`FAR-REDFRIA` | `["RED"]` | 冷蔵品は庫室へ | シナリオ |
| `inbound.putaway_zone_codes` | 分類`FAR-CTRL` | `["CTRL"]` | 規制医薬品はケージへ | シナリオ |
| `inbound.temperature_range_c` | 分類`FAR-REDFRIA` | `{"min":2,"max":8}` | コールドチェーンの温度範囲 | シナリオ |
| `inbound.temperature_out_of_range_action` | 分類`FAR-REDFRIA` | `"reject"` | 範囲外は入れない | シナリオ |
| `ui.theme` | 倉庫`FAR` | テーマ「薬局」 | 7節を参照 | シナリオ |
| `inbound.require_temperature` | 分類`FAR-REDFRIA` | `true` | 温度を入力せずにインスリンを入庫させない | 自分で追加 |
| `inbound.allow_keyed_entry` | 分類`FAR-CTRL` | `false` | 規制医薬品はスキャンし、手入力しない | 自分で追加 |
| `lpn.allow_mixed_lots` | 倉庫`FAR` | `false` | パレットや箱1つに1ロット：回収が正確になる | 自分で追加 |
| `location.pick_forbid_mixed_expiry` | 倉庫`FAR` | `true` | ピッキングでは、1区画に1つの期限だけ | 自分で追加 |
| `security.mfa_required_roles` | 組織 | `["admin","supervisor","responsable_sanitario"]` | 解除や保留をする人は2段階認証で | 自分で追加 |

現場での結果（シナリオ）：2回目に届いたインスリンが**11 °C**だと、バースで拒否され、`receipt.refuse`の理由`temperature`で記録されます。期限まで**60日**のAmoxilは、残存期限不足で拒否されます。

---

## 4. ロール：衛生責任者

```mermaid
flowchart LR
  A(["監督者をコピーして<br/>responsable_sanitarioに"]) --> B["閲覧、検査、<br/>保留、解除を残す"]
  B --> C["倉庫FARだけを範囲にして<br/>user.set_roles"]
  C --> D(["隔離在庫を解除"])
  D -.->|本人が入庫したもの| X["解除できない"]
```

![FARのロール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/roles.png?raw=true)

*自分で追加します。* シナリオでは品質の責任者が監督者のロールを使っていますが、実際の薬局では、必要なものだけを持つ専用のロールがよいでしょう。

1. **ロールと権限 → 新しいロール**（または監督者から**コピーして作成…**し、不要なものを外します）。
2. コード`responsable_sanitario`、名前「Responsable sanitario」（衛生責任者）。
3. 権限：
   ```json
   { "code": "responsable_sanitario", "name": "Responsable sanitario",
     "permissions": ["me.*", "view.*", "report.run", "approval.decide",
       "receipt.inspection_decide", "lot.hold", "lot.release",
       "inventory.hold_place", "inventory.hold_release", "inventory.change_status",
       "disposal.create", "count.plan_create", "count.submit"] }
   ```
4. その人に割り当てます（`user.set_roles`）。範囲は倉庫`FAR`だけにします。

システムにすでにあり、この業務に必要なダブルチェック：入庫した人は隔離在庫を解除できません。保留中のロットの解除は別の人が行います（`inventory.release_requires_other_person`）。廃棄（`disposal.create`）は常に承認が必要で、方法、立会人、記録番号が残ります。

---

## 5. 薬局の独自ルール

各ルールは、標準版のサイクル（[下書き、シミュレーション、テスト中、有効化](estandar.md#93-ルールを作る手順)）に従います。それぞれが働く場所：

```mermaid
flowchart LR
  A["引き当て"] --> B["作業"] --> C["ピッキング"] --> D["在庫調整"]
  R3["5.3 Farmacia Centro：120日"] -.-> A
  R2["5.2 規制医薬品は責任者だけ"] -.-> B
  R1["5.1 規制医薬品の2回スキャン"] -.-> C
  R4["5.4 規制医薬品の在庫調整は承認つき"] -.-> D
```

![FARの独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reglas-propias.png?raw=true)

*自分で追加します。* 作成、シミュレーション、テスト、有効化までのサイクル全体を通る4つのルールです（標準版の9節）。

### 5.1 ピッキング時の規制医薬品の2回スキャン

```mermaid
flowchart LR
  A(["ピッキング"]) --> B{"規制品の品目？"}
  B -->|いいえ| Z(["通常どおり続行"])
  B -->|はい| C["ハンディターミナルが2回目のスキャンを求める"]
  C --> D{"品目のSKUまたは<br/>コードと一致する？"}
  D -->|はい| Z
  D -->|いいえ| C
  B -.->|ルールがエラー| X["安全のため止める"]
```

1. **独自ルール → テンプレート → 規制医薬品はピッキング時に2回スキャン**。
2. コード`FAR-CTRL-2ESC`、**適用範囲**：倉庫`FAR`。
   ```json
   { "template": "controlado_doble_escaneo", "code": "FAR-CTRL-2ESC", "scope": { "kind": "warehouse", "code": "FAR" } }
   ```
   このテンプレートは、ルールがエラーになった場合の*安全のため止める*をすでに備えています。
3. 手書きのケース`item.controlled = true`で**シミュレーション**します。ルールが2回目のスキャンを求める、と表示されるはずです。
4. 2日間**テスト**します。**履歴 → これまでの動作**で、ルールが反応したはずのRivotrilのピッキングを1件ずつ確認できます。
5. **有効にする**。データ入力を求めるルールなので、**承認**で別の人が有効化を承認します。それ以降、規制医薬品をピッキングすると、ハンディターミナルは2回目のスキャンを求めます。品目のSKUかバーコードと一致する必要があります。

### 5.2 規制医薬品を扱うのは責任者だけ

```mermaid
flowchart LR
  A(["作業が作られる"]) --> B{"規制品の品目？"}
  B -->|はい| C(["ロールresponsable_sanitario<br/>専用"])
  B -->|いいえ| D(["どの作業者でも可"])
```

テンプレート**規制医薬品は1つのロールだけが扱う**：

```json
{ "template": "controlado_solo_rol", "code": "FAR-CTRL-ROL", "params": { "role": "responsable_sanitario" },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

データ元を**未完了の作業**にしてシミュレーションすると、担当が変わる作業の一覧が出ます。有効にするときの注意：作業者には「次の作業」にRivotrilの作業が出なくなるので、責任者がシフトに入っている必要があります。

### 5.3 Farmacia Centroは残存期限120日を求める

```mermaid
flowchart LR
  A(["オーダーを引き当てる"]) --> B{"顧客はFarmacia Centro？"}
  B -->|はい| C["最低残存期限120日"]
  B -->|いいえ| D["最低残存期限90日"]
  C --> E["厳しいほうが優先"]
  D --> E
  E --> F{"条件を満たすロットがある？"}
  F -->|はい| G(["条件を満たすFEFOのロット"])
  F -->|いいえ| H(["その明細は在庫なしになる"])
```

全体の方針は90日ですが、顧客はもっと長く求めることができます。

```json
{ "template": "cliente_fefo_dias", "code": "FAR-CENTRO-120", "params": { "customerCode": "FAR-FARMACIACENTRO", "minDays": 120 },
  "scope": { "kind": "warehouse", "code": "FAR" } }
```

**未処理のオーダー**でシミュレーションすると、明細ごとに、以前出ていたロットとルールがあると出るロット、在庫なしになる明細が画面に表示されます。ルールを使わない方法もあります：`customer.rotation_set`で`minShelfLifeDays: 120`（より厳しい最低残存期限が優先されます）。

### 5.4 規制医薬品の在庫調整は、必ず別の人が承認する

```mermaid
flowchart LR
  A(["inventory.adjust"]) --> B{"規制品の品目？"}
  B -->|いいえ| C(["通常のしきい値"])
  B -->|はい| D(["保留中：衛生責任者が<br/>承認する"])
  E(["count.submitまたはmovement.correct"]) --> F(["決してブロックされない"])
```

規制医薬品の差異は調査するもので、そのまま調整するものではありません。新しいルール（テンプレートではありません）：

1. **新しいルール**、コード`FAR-CTRL-AJUSTE`、**確認のタイミング**：*在庫調整時*。
2. **もし…**：`item.controlled`が`true`に等しい。
3. **そのとき…**：*別の人の承認を求める*。メッセージは`Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario.`（規制医薬品{item.sku}の差異：衛生責任者が調査して承認します）。
   ```json
   { "when": { "field": "item.controlled", "op": "eq", "value": true },
     "then": [ { "action": "require_approval", "message": "Diferencia en controlado {item.sku}: la investiga y la aprueba el responsable sanitario." } ] }
   ```
4. ケース`item.controlled = true`、`command.name =
   inventory.adjust`で**シミュレーション**します。承認つきで有効にします。

棚卸（`count.submit`）と間違いの訂正（`movement.correct`）は決してブロックされません。そこにあるものは、いつでも記録できます。

---

## 6. 項目とレポート

![FARのカスタム項目](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/campos.png?raw=true)

*自分で追加します。*

| エンティティ | コード | 型 | 用途 |
|---|---|---|---|
| 品目 | `registro_sanitario` | テキスト、必須 | COFEPRISの衛生登録番号 |
| 品目 | `tipo_controlado` | リスト：向精神薬、麻薬、該当なし | 規制医薬品の帳簿の分類 |
| 取引先（顧客） | `licencia_sanitaria` | テキスト | 顧客の薬局の衛生許可または届出 |
| 入庫 | `certificado_analisis` | テキスト | 責任者が確認する分析証明書の番号 |

```json
{ "entity": "item", "code": "registro_sanitario", "label": "Registro sanitario", "dataType": "text", "required": true, "maxLength": 40 }
```

新しく必須にした項目は、その時点以降に登録する品目にだけ求められます。既存の品目は**記録の値を入力・訂正**で埋めます。

![FARのレポート](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/reportes.png?raw=true)

**レポート「規制医薬品の帳簿」**：データ元は*在庫移動記録*。列は日時、種類、SKU、ロット、移動元、移動先、数量、ユーザー。フィルターは*品目の分類*が`FAR-CTRL`に等しい。日付で並べ替え。`responsable_sanitario`と共有し、毎月Excelでダウンロードします。

**レポート「180日以内の期限」**：データ元は*在庫*。フィルターは*期限までの日数*が180以下。列はロケーション、SKU、ロット、期限、利用可能数。

---

## 7. テーマ「薬局」

![外観「薬局」](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/apariencia.png?raw=true)

*シナリオに含まれています*（倉庫`FAR`レベルの`ui.theme`）。そのため、`FAR`に入る人だけに表示されます。

```json
{ "preset": "botica", "brandName": "Botica Alameda", "primary": "#0f5c4d", "accent": "#c2410c",
  "background": "#f3f7f6", "surface": "#ffffff", "text": "#10201c", "nav": "#0b3d34",
  "font": "humanista", "radius": 8, "density": "comfortable", "fontScale": 1 }
```

薬局らしい緑にテラコッタの差し色、ヒューマニスト系の書体です。変えるには：**カスタマイズ → 適用先：倉庫FARだけ → 用意されたテーマ → 薬局**を選び、色を1つずつ調整します。端末ではこのように見えます。

![Botica AlamedaのRF](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-surtir.png?raw=true)

---

## 8. 例の1日にシステムが止めるもの

| 例外 | システムの動作 | 原因となる設定 |
|---|---|---|
| 11 °Cのインスリン | 明細を拒否し、差異として記録 | `FAR-REDFRIA`の温度範囲と対応 |
| 残存期限60日のAmoxil | 明細を拒否 | `inbound.min_shelf_life_days = 180` |
| クロナゼパムを一般の棚へ | 移動を拒否 | `controlled`のロケーション |
| Electrolitのあるロットに衛生当局の警告（実例：ロットM24J477、盗難品として報告） | `lot.hold`。そのロットはどのオーダーにも引き当てられない | ロットの保留 |
| 入庫した本人が解除しようとする | できない：解除は責任者が行う | 判定つきの隔離在庫 |

## 9. まだ対応していないこと（正直に）

- 1つのロットの前方トレーサビリティ（どの顧客へ出たか）を1回の照会で見ること。現在は在庫移動記録とオーダーから組み立て直します。
- 規制医薬品をピッキングする前に、顧客の処方箋や許可を確認すること（`licencia_sanitaria`項目で保存はできますが、その有効期限を比べられるルールはまだありません）。
- 庫室の温度の常時監視。
- 公式の書式による規制医薬品の帳簿（カスタムレポートはデータを出しますが、書式は出しません）。
