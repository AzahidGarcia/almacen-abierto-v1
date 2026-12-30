<!-- fuente: docs/manuales/administracion/estandar.md 0e8f484189df -->
# 管理・設定マニュアル：標準版

[Español](../../../manuales/administracion/estandar.md) · [English](../../../en/manuales/administracion/estandar.md) · [简体中文](../../../zh-CN/manuales/administracion/estandar.md) · **日本語** · [Português](../../../pt-BR/manuales/administracion/estandar.md) · [Deutsch](../../../de/manuales/administracion/estandar.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

## ひと目でわかる概要

- **内容：** インストールから独自ルールまで、倉庫を使える状態にする方法です。倉庫とレイアウト、品目、ユーザーと権限、承認、多階層の設定、ルール、項目、レポート、外観、外部連携、3PL請求、ヤード、セキュリティを扱います。
- **対象：** 設定を担当する方。プログラミングは不要です。ボタンがないものは**管理 → コマンド**で行います。
- **すぐに見たい方へ：** [1. 初回インストール](#1-初回インストールと組織) · [2. 倉庫とレイアウト](#2-倉庫とそのレイアウト) · [5. ユーザーと権限](#5-ユーザーロール権限) · [7. 多階層の設定](#7-多階層の設定) · [9. 独自ルール](#9-独自ルール) · [19. 稼働前チェックリスト](#19-稼働前チェックリスト)

このマニュアルでは、almacen-abiertoで倉庫を使える状態にする方法を、インストールから独自ルールまで、番号付きの手順とスクリーンショットで説明します。これは**標準版**で、汎用デモ（`pnpm db:seed`、テーマはグラファイト）を使います。同じ画面でも、倉庫の種類によって見え方と設定が変わります。そのため、このマニュアルをもとにした業種別のマニュアルが4つあります。

| マニュアル | 例の倉庫 | テーマ | 内容 |
|---|---|---|---|
| **標準版**（このマニュアル） | 汎用デモ：自動車部品、食品、3PL、混合店舗、薬局 | グラファイト | 管理用のすべての画面とコマンド |
| [薬局](farmacia.md) | 医薬品物流センター「Botica Alameda」（`FAR`） | 薬局 | 衛生責任者による解除つきの隔離在庫、コールドチェーン、規制医薬品、最低残存期限つきFEFO |
| [コールドチェーン](frio.md) | 冷蔵・冷凍倉庫「Cumbre Fría」（`CFR`） | 氷河 | 2つの庫室、明細ごとの温度、加熱前の食品は調理済み食品の下、ファミリーごとの最低残存期限 |
| [アパレルとEC](moda.md) | ECセンター「Paso Firme」（`MOD`） | ランウェイ | サイズのマトリクス、1区画に1SKU、1点ずつの梱包、返品 |
| [自動車部品](refacciones.md) | 卸売業者「El Pistón」（`REF`） | 整備工場 | クラス8の危険物、タイヤ、製造日によるFIFO、下取り部品（コア） |

業種別マニュアルのブランドは架空のものです。例に出てくる商品は実在するもので、その出典は`docs/procesos/nichos.md`と`docs/procesos/contenedores.md`にあります。

**このマニュアルの読み方**
- *画面*はメニューに表示されるものです（例：**管理 → ロケーション**）。*コマンド*は操作の正確な名前です（`location.generate`）。画面で行うことはすべてコマンドなので、ボタンがないものは**管理 → コマンド**で行います。この画面はコマンドの入力フォームを組み立て、**試し実行**ボタン（何も保存せずにすべてを実行）を備えています。
- JSONで書く値（設定、ルール）は、例にそのまま載せています。コピーして使えます。
- コマンドと照会の全一覧は、必要な権限とともに[`docs/MAPA.md`](../../../MAPA.md)にあります。
- スクリーンショットはリポジトリの`capturas`ブランチ（`<variante>/<tamaño>/<pantalla>.png`）にあり、GitHubで見られます。オフラインで見るには`pnpm capturas:bajar`を実行します（[docs/README.md](../../README.md#スクリーンショットの場所)）。このマニュアルは`estandar`のバリエーションを使い、業種別のマニュアルはそれぞれのバリエーションを使います。
- 各プロセスには**フロー図**があります。通常の流れと、主な例外をラベル付きの矢印で示しています。

---

## 目次

1. [初回インストールと組織](#1-初回インストールと組織)
2. [倉庫とそのレイアウト](#2-倉庫とそのレイアウト)
3. [品目](#3-品目)
4. [荷主と取引先](#4-荷主と取引先)
5. [ユーザー、ロール、権限](#5-ユーザーロール権限)
6. [承認とダブルチェック](#6-承認とダブルチェック)
7. [多階層の設定](#7-多階層の設定)
8. [保管ルール](#8-保管ルール)
9. [独自ルール](#9-独自ルール)
10. [カスタム項目](#10-カスタム項目)
11. [カスタムレポート](#11-カスタムレポート)
12. [外観、テーマ、RF画面](#12-外観テーマrf画面)
13. [外部連携、データ移行、外部機器](#13-外部連携とデータ移行)
14. [3PL請求](#14-3pl請求)
15. [ヤードとバース](#15-ヤードとバース)
16. [作業管理](#16-作業管理)
17. [セキュリティ、監査ログ、バックアップ](#17-セキュリティ監査ログバックアップ)
18. [倉庫の設定をAIに頼むには](#18-倉庫の設定をaiに頼むには)
19. [稼働前チェックリスト](#19-稼働前チェックリスト)

---

## 1. 初回インストールと組織

![ログイン画面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/login.png?raw=true)

### 1.1 Dockerでインストールする

```mermaid
flowchart TD
  A([".env.exampleを.envにコピー"]) --> B["すべてのパスワードを変更"]
  B --> C["docker compose up -d"]
  C --> D{"データベースとアプリは起動した？"}
  D -->|いいえ| D1["環境変数とログを確認：<br/>技術マニュアル16"]
  D1 --> C
  D -->|はい| E["create-org：組織と<br/>最初の管理者"]
  E --> F["そのユーザーでログイン"]
  F --> G["2段階認証を有効にする：5.4"]
  G --> H{"診断で、アプリは<br/>削除できないと出る？"}
  H -->|いいえ| H1["スキーマ所有者ではなく<br/>wms_appとしてアプリを接続"]
  H1 --> H
  H -->|はい| I(["設定の準備完了：1.3"])
```

1. 環境変数のファイルをコピーし、**すべての**パスワードを変更します。
   ```bash
   cp .env.example .env
   ```
2. データベースとアプリを起動します。
   ```bash
   docker compose up -d
   ```
3. 組織と、その最初の管理者を作成します。
   ```bash
   docker compose exec -it app node dist/cli/create-org.js --org MIEMPRESA --name "Mi empresa" --admin admin
   ```
   このコマンドは、管理者のパスワードをターミナルで尋ねます（履歴には残りません）。Dockerを使わない場合は`pnpm org:create`が同じ働きをします。
4. そのユーザーでログインします。`admin`ロールには2段階認証が必須です。先へ進む前に**プロフィール**へ案内され、認証アプリで有効にします（[5.4](#54-2段階認証mfa)を参照）。

データベースは2つのユーザーで動きます。スキーマの所有者（マイグレーションのみ）と`wms_app`です。アプリは後者で動き、このユーザーは**テーブルの削除も全件消去もできません**。クラウドでは、マネージドのPostgres 16ならどれでも使えます。`MIGRATION_DATABASE_URL`には所有者を、`DATABASE_URL`にはDELETE権限のないユーザーを設定します（`docker/postgres-init/01-app-role.sh`）。セキュリティ強化のガイドは[`docs/seguridad.md`](../../seguridad.md)にあります。

### 1.2 自分のデータを設定する前に、データで試す

```mermaid
flowchart LR
  A(["テスト用データベース"]) --> B["pnpm db:seed：<br/>5倉庫のデモ"]
  B --> C["pnpm simulate：<br/>人為的ミスを含む数日分"]
  A --> D["pnpm seed:nicho：<br/>業種ごとに1倉庫"]
  C --> E(["自分のデータを入れる前に<br/>フローとルールを試す"])
  D --> E
```

| コマンド | 読み込む内容 |
|---|---|
| `pnpm db:seed` | 5つの倉庫（自動車部品、期限のある食品、EC向け3PL、混合店舗、薬局）を持つDEMO組織、ロール別のユーザー、在庫。スクリーンショットの`estandar`バリエーションです。 |
| `pnpm simulate -- --rounds 5` | デモの上で、人為的ミスを含む業務日を実行します。 |
| `pnpm seed:productos` | 実在する18の商品と4種類のパレット。各データの出典つきです。 |
| `pnpm seed:nicho farmacia \| frio \| moda \| refacciones \| todos` | 業種ごとに1つの倉庫を、ルール、テーマ、例外を含む1日分の業務とともに作ります。業種別マニュアルで使っているものです。 |

### 1.3 おすすめの設定順序

```mermaid
flowchart TD
  A(["倉庫と建屋"]) --> B["ゾーン、通路、ラック、<br/>ロケーション"]
  B --> C["荷主と取引先"]
  C --> D["分類、ファミリー、グループ"]
  D --> E["品目、荷姿、<br/>バーコード"]
  E --> F["保管ルールと設定"]
  F --> G["ユーザー、ロール、範囲"]
  G --> H["初期在庫：<br/>承認つきのデータ移行"]
  H --> I(["独自ルール、項目、<br/>レポート、外観"])
  B -.->|ゾーンがない| X["拒否される：各手順は<br/>前の手順を使う"]
```

順序が大切なのは、各手順が前の手順を使うからです（ロケーションにはゾーンが、品目には分類が必要です）。

1. 倉庫と建屋 → ゾーン → 通路とラック → ロケーション。
2. 荷主と取引先（仕入先、顧客、運送会社）。
3. 分類、ファミリー、保管グループ。
4. 品目と、その荷姿とバーコード。
5. 保管ルールと設定。
6. ユーザー、ロール、範囲。
7. 初期在庫（データ移行で、承認つき）。
8. 独自ルール、項目、レポート、外観。

すべてをファイルで読み込む場合、**データ移行**の画面もこれと同じ順序で進みます（[13](#13-外部連携とデータ移行)節）。

---

## 2. 倉庫とそのレイアウト

![ロケーション：階層](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

倉庫は大きいものから小さいものへとモデル化します：**倉庫 → 建屋 → ゾーン → 通路 → ラック（ベイ） → 段 → 位置**。必要なら、1つの位置を**区画**に分けます。各ロケーションは、その用途（保管、ピッキング、バース…）、物理的な種類、寸法と容量、何を受け入れるかを持っています。

### 2.1 倉庫を作成し、建屋を測る

```mermaid
flowchart LR
  A(["warehouse.create：<br/>コード、名前、タイムゾーン"]) --> B["建屋を測る"]
  B --> C["ゾーン：2.2"]
  C --> D["通路：2.3"]
  D --> E["ラック：2.4"]
  E --> F(["ロケーション：2.5"])
```

1. **コマンド → `warehouse.create`**：コード、名前、タイムゾーン（デフォルトは`America/Mexico_City`）。タイムゾーンは重要です。時間帯によるルールと作業管理のシフトがこれを使います。
2. **管理 → 保管ルール → 寸法と使用状況タブ → 建屋**：長さ、幅、有効高さ、有効面積、床の耐荷重（`warehouse.dimensions_set`）。

長さ × 幅より大きい有効面積は拒否されます。また、すでに登録したラックより低い有効高さにはできません。

### 2.2 ゾーン

**コマンド → `zone.create`**で`kind`を指定します。

| kind | 用途 |
|---|---|
| `storage` | 保管（リザーブ） |
| `pick` | ピッキング |
| `bulk` | 床置きまたはばら積み |
| `dock` | バース |
| `staging` | 出荷準備と出荷 |
| `returns` | 返品 |
| `quarantine` | 隔離在庫 |
| `cold` | 冷蔵・冷凍庫 |
| `controlled` | ケージまたは立入制限エリア |

どの倉庫にも、少なくとも入庫バース、出荷準備、出荷、返品が必要です。業種別デモの例（各シナリオが作成します）：

```json
{ "warehouseCode": "FAR", "code": "AND", "name": "Andenes", "kind": "dock" }
```

### 2.3 通路

**保管ルール → 寸法と使用状況 → 通路**（`aisle.set`）：有効幅、長さ、通行するいちばん大きな車両、一方通行かどうか。

車両：`manual`、`pallet_jack`（ハンドパレット）、`walkie_stacker`（スタッカー）、`counterbalance`（カウンターバランス式フォークリフト）、`reach_truck`（リーチフォークリフト）、`order_picker`、`vna_turret`（超狭通路）、`other`。

通路が車両の一般的な目安より狭い場合、システムは**警告**します（止めはしません）。目安はカウンターバランス3.5 m、リーチ2.7 m、VNA 1.6 m、スタッカー2.4 m、ハンドパレット1.8 m、徒歩0.9 mです。決め手になるのは車両の仕様書です。設計の一般原則：一方通行の通路は、いちばん大きな車両または荷物より少なくとも600 mm広くします（Mecalux、NTP 852）。

### 2.4 ラック

```mermaid
flowchart LR
  A(["段、高さ、荷重を<br/>持つラック"]) --> B{"建屋に収まり、<br/>段の順序は正しい？"}
  B -->|いいえ| C["理由つきで拒否"]
  B -->|はい| D(["ラック作成"])
  D -.->|在庫の移動時| E["段またはベイの荷重を<br/>超えるものは拒否"]
```

**保管ルール → 寸法と使用状況 → ラック**（`rack.create`）：

1. ゾーン、通路、ベイのコード。
2. 種類：`selective`、`double_deep`、`drive_in`、`push_back`、`pallet_flow`、`carton_flow`、`cantilever`、`shelving`、`mezzanine`、`mobile`、`floor_block`。
3. 高さ、間口、奥行き（cm）、段数、段ごとの位置数、段ごととベイごとの kg、各段の高さ（任意）、すき間（デフォルト15 cm）。メーカーの銘板からは、各段の kg（`levelLoadsKg`）、フレームごとの kg、メーカー名、番号も入力します（あとから`rack.set_load_data`で入力できます。2.11節）。
4. 「ロケーションを作成」をオンにすると、`pasillo-bahía-nivel-posición`を、有効高さ、寸法、床からの高さ、最大重量とともに作成します。床の段は種類`floor`になります。

実例：間口48"のパレット2枚用に108"のビームと奥行き42"のフレームを使うセレクティブラック（Ulineが販売する108 × 42 × 96 inのセット）。パレット間のすき間は3"〜6"です（Interlake Mecaluxのガイド）。

建屋より高いラックや、段の順序が乱れたラックは拒否されます。在庫を移動するときは、段、ベイ、フレームの荷重を超えるものを、移動後の重量を示して拒否します。銘板のデータがないラックは、入力されるまで移動のたびに警告を出します。そのほかの安全基準（収まるか、重いものは下、積み重ね、車両）は2.11節にあります。

### 2.5 範囲を指定してロケーションを作る（マスクとつづら折り）

```mermaid
flowchart TD
  A(["ロケーション → 範囲を指定して作成"]) --> B["ゾーン、用途、物理的な種類"]
  B --> C["通路、ラック、段、位置"]
  C --> D["コードのマスクと巡回順：<br/>同じ向き、またはつづら折り"]
  D --> E["共通の属性"]
  E --> F["プレビュー：コードと順序"]
  F --> G{"問題なさそう？"}
  G -->|いいえ| C
  G -->|はい| H["作成"]
  H --> I{"すでにあるものがある？"}
  I -->|はい| J["飛ばす"]
  I -->|いいえ| K(["ロケーション作成"])
  J --> K
  H -.->|20,000を超える| X["拒否：分割する"]
```

![範囲を指定して作成](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/tableta/ubicaciones.png?raw=true)

何百ものロケーションを一度に登録するには：

1. **管理 → ロケーション → 範囲を指定して作成タブ**。
2. ゾーン、用途（`storage`、`pick`、`receiving`、`staging`、`shipping`、`returns`、`quarantine`、`virtual`）、物理的な種類（`pallet_single`、`pallet_double`、`case`、`shelf`、`floor`、`flow_rack`、`staging`、`dock`、`quarantine`、`returns`、`virtual`）を選びます。
3. 通路（`A, B, C`）と、ラック、段、位置の数を入力します。
4. コードの**マスク**。記号：`{aisle}`、`{bay}`、`{level}`、`{position}`。`:2`で2桁にゼロ埋めし、`:L`で英字（1 = A、2 = B）を使います。マスクがなければ`{aisle}-{bay:2}-{level:2}-{position:2}` → `A-01-01-01`になります。段を英字にする例：`{aisle}{bay:3}{level:L}{position}` → `A001A1`。
5. **巡回順**：`same_direction`（すべての通路を同じ向き）または`serpentine`（1本目の通路は行き、次は帰り）。ピッキングと棚入れの順序を決めます。
6. 入力した属性（寸法、容量、温度、規制品用、危険物可、混載）は、すべてのロケーションに適用されます。
7. **プレビュー**（`view.location_generate_preview`）で、何も作る前にコードと順序を確認できます。そのあと**作成**を押します。

すでにあるものは飛ばします。上限は1回の操作で20,000です。アパレルのシナリオの例（つづら折りに並んだ1SKUのピッキング区画）：

```json
{ "warehouseCode": "MOD", "zoneCode": "PICK", "role": "pick", "aisles": ["P1", "P2"],
  "racks": 3, "levels": 4, "positions": 3, "kind": "shelf",
  "allowMixedItems": false, "pickPath": "serpentine" }
```

### 2.6 ロケーションの属性、寸法、容量

**ロケーション → 階層**でロケーションを開き、データを変更します（`location.update`。一覧、ゾーン、通路で複数をまとめて変えるには`location.update_many`）。

| 属性 | 用途 |
|---|---|
| `heightCm`, `widthCm`, `depthCm`, `maxVolumeM3`, `maxWeightKg` | 物理的な容量。収まらないものはコアが拒否します |
| `maxUnits`, `capacityUom` + `capacityUomQty` | 個数またはケース数での容量（「タイヤ8本」「4ケース」） |
| `temperatureClass` | `ambient`、`refrigerated`、`frozen` |
| `controlled` | ケージ：規制品だけを保管します |
| `hazmatApproved` | 危険物可 |
| `allowMixedItems`, `allowMixedLots`, `allowMixedOwners`, `allowMixedExpiry` | 何を混ぜてよいか |
| `floorHeightCm` | 床からの高さ。ゴールデンゾーン、重いものの基準、高さごとの重量の基準が使います（ない場合は、ラックでのその段の高さを使います） |
| `kind` | 物理的な種類。`pallet_single`と`pallet_double`では、入るものはパレットに載ります（2.11節） |
| `pickSequence`, `putawaySequence` | 巡回の順序 |

コアの典型的なメッセージ：「ロケーションXに空きがありません：50のうち40を使用中です。」

### 2.7 区画（ロケーションを細分する）

```mermaid
flowchart LR
  A(["ロケーション"]) --> B["区画に分ける"]
  B --> C(["区画ごとに別々に数える"])
  C --> D["区画をまとめる"]
  D --> E{"空になっている？"}
  E -->|いいえ| X["拒否：先に空にする"]
  E -->|はい| A
  C -.->|まとめずに再分割| Y["拒否"]
```

乾いた側と湿った側がある棚、2つの位置を持つ床置き区画、トレイのあるケージなどに使います。

1. **保管ルール → 保管の相性タブ → ロケーションを区画に分ける**（`location.subdivide`）。
2. ロケーション（空であること）と区画を入力します：接尾辞、寸法、最大重量または最大個数、受け入れる・拒否するグループ。画面での短い書き方：`S:SECO, H:HUMEDO`。
3. `R-01-S`と`R-01-H`ができ、ゾーン、段、温度、フラグを引き継ぎます。親のロケーションは在庫を受け付けなくなります（「ロケーションR-01は区画に分かれています：R-01-H、R-01-Sに保管してください」）。

元に戻すには`location.merge_compartments`を使います（区画は空である必要があります）。区画をさらに分けることも、まとめずに再分割することもできません。

### 2.8 固定スロットと補充

```mermaid
flowchart LR
  A(["location.slot_set：<br/>品目、最小、最大"]) --> B{"最小と最大を入力した？"}
  B -->|はい| C["補充ルールも作成"]
  B -->|いいえ| D["ロケーションを専用にするだけ"]
  C --> E(["最小を下回ると<br/>補充作業"])
```

**ロケーション → ロケーションを開く → 固定スロット**（`location.slot_set`）：最小と最大を決めて、ロケーションを1つの品目専用にします。両方を入力すると、補充ルール（`replenish.rule_set`。ケースあたりの数量も受け付けます）も作成します。`location.slot_clear`で解除します。

### 2.9 使用停止

```mermaid
flowchart LR
  A(["location.lock：<br/>方向と理由"]) --> B{"方向"}
  B -->|inbound| C["入れられない"]
  B -->|outbound| D["出せない"]
  B -->|both| E["入れも出しもできない"]
  B -->|frozen| F["誰も何も動かせない"]
  C --> G["メモを付けてlocation.unlock"]
  D --> G
  E --> G
  F --> G
  G --> H(["使用可"])
```

![使用停止](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ubicaciones.png?raw=true)

**ロケーション → 使用停止タブ**（`location.lock` / `location.unlock`）：

- 方向：`inbound`（入れられない）、`outbound`（出せない）、`both`、`frozen`（凍結：一斉棚卸のときのように、誰も何も動かせない）。
- 理由：`damaged`、`count`、`maintenance`、`quality`、`security`、`other`。
- 解除にはメモ（5文字以上）が必要です。理由を指定すると、その理由の使用停止だけを解除します。

### 2.10 ロケーションの種類

`location_type.create`（例：「セレクティブラック」「床」「庫室」）。ロケーションの種類ごとに設定を固定するのに使います（設定の`location_type`レベル）。

### 2.11 ロケーションごとの安全基準（高いラック、重量、寸法）

問い：巨大なラックのある倉庫で、とても重いものや背の高いものが最上段に置かれるのを、何が防ぐのでしょうか。短い答え：すべての移動（ロケーションへの直接入庫、棚入れ、移動、補充、インポート、在庫調整）は、同じ移動先のルールを通ります。そして棚入れの提案も、同じルールを使います。基準には2種類あります。

- **物理的な限界**：決して超えられず、例外もありません。ロケーションの重量、容積、個数。メーカーの銘板による、ビーム1対（段）ごとの荷重と、ベイまたはフレームごとの荷重。荷物がその区画に収まること。その高さでフォークリフトが支えられる重量。
- **運用方針の基準**：重いものは下（cm単位の高さ、または段で指定）、積み付けの最大高さ、ブロックモードでのデータ不足。監督者は理由を付けて、数時間と使用回数を限った例外を承認できます。使うたびに監査ログに残ります。

```mermaid
flowchart TD
  A(["何かがロケーションに入ろうとする"]) --> B{"ロケーションの容量を満たす？<br/>重量、容積、個数、パレット数"}
  B -->|いいえ| X["拒否：物理的な限界。<br/>使えるロケーションをメッセージで示す"]
  B -->|はい| C{"ラックの荷重を満たす？<br/>銘板の段、ベイ、フレーム"}
  C -->|いいえ| X
  C -->|はい| D{"向きを変えれば収まり、<br/>車両はその高さに耐えられる？"}
  D -->|いいえ| X
  D -->|はい| E{"重いものは下、積み付けの<br/>最大高さを守っている？"}
  E -->|いいえ| F{"監督者が承認した<br/>有効な例外がある？"}
  F -->|いいえ| Y["提案ロケーションと例外の<br/>申請方法を示して拒否"]
  F -->|はい| G["例外を使う：<br/>使用回数が1減り、監査ログに残る"]
  E -->|はい| H{"確認に必要なデータがない？<br/>重量、寸法、銘板、段"}
  G --> H
  H -->|いいえ| OK(["入る"])
  H -->|はい、警告モード| W(["応答に警告を付けて入る"])
  H -->|はい、ブロックモード| F
```

各基準が何を確認し、どこからデータを取り、出荷時の値はいくつか：

| 基準（コード） | 種類 | 使うデータ | 設定と出荷時の値 |
|---|---|---|---|
| ロケーションの重量（`capacity_weight`） | 物理 | ロケーションの`maxWeightKg`。`rack.create`は段の荷重を位置数で割って計算します | 常に有効 |
| 段の荷重（`rack_level_load`） | 物理 | ビーム1対あたりの荷重：銘板のその段の値（`levelLoadsKg`）または共通の値（`levelLoadKg`） | ラックにデータがあれば常に有効 |
| ベイまたはフレームの荷重（`rack_bay_load`） | 物理 | `bayLoadKg`と`frameLoadKg`の小さいほう | ラックにデータがあれば常に有効 |
| 収まること（`fit_dimensions`） | 物理 | ロケーションの有効高さ、幅、奥行きと、入る単位（バラ、ケース、パレット。パレット自体の高さを含む）の比較 | `location.fit_check` = はい、`location.fit_clearance_cm` = 0、`location.pallet_base_height_cm` = 15 |
| 車両の高さ別重量（`unit_weight_height`） | 物理 | 一度に上げるものの重量（最大でパレット1枚）と、フォークリフトの許容荷重表の比較 | `location.max_unit_kg_by_height` = 空（確認しない） |
| 高さによる重量物（`heavy_height`） | 方針 | `location.heavy_item_kg`（23 kg）以上のバラ。ロケーションの底面、またはラックでのその段の高さ | `location.heavy_max_floor_height_cm` = 0（制限なし） |
| 段による重量物（`heavy_level`） | 方針 | ロケーションの段：`01` = 1、`A` = 1 | `location.heavy_max_level` = 0（制限なし） |
| 積み付け高さ（`load_height`） | 方針 | 空パレットを含めたパレットの高さ | `location.max_load_height_cm` = 0（制限なし） |
| データ不足（`safety_data_missing`） | 方針 | 重量や寸法のない品目、銘板のないラック、高さも段もないロケーション | `location.safety_missing_data` = `warn`（警告して通す） |

設定はすべて多階層です（7節）：組織、倉庫、ゾーン、ロケーションの種類、ロケーション。重量物と積み付けの設定は、分類、ファミリー、品目ごとにも指定できます。ラック（銘板）の設定はラック自体に入れます。

**出荷時の値がこうなっている理由。**「収まること」が有効なのは、ロケーションと品目の両方に寸法があるときだけ確認するからです。寸法がなければ何も拒否せず、警告するだけです。「データ不足」が警告になっているのは、初日から業務を止めずに、何が足りないかを見られるようにするためです。重量物、積み付け、車両の基準がオフなのは、あなたのラック、フォークリフト、作業のしかたによって変わるからです。棚の3段目は90 cmのこともあれば、パレットラックでは4 mのこともあります。出荷時からオンにすると、正しい棚入れまで拒否してしまいます。

**控えめな基準を有効にするには**（立ち上げ時におすすめ）：

1. 各ラックの銘板を入力します（下記）。これがないと、システムはどれだけ耐えられるかを知らず、移動のたびに警告します。
2. 手で扱う重量物：倉庫で`location.heavy_max_level` = 2 または`location.heavy_max_floor_height_cm` = 150 とし、`location.heavy_item_kg` = 23（NIOSH持ち上げ式の荷重定数）にします。数値は実際の段の高さに合わせてください。手で持ち上げるものが肩より上に来ないようにするのがねらいです。
3. フォークリフト：そのゾーンで作業する車両の許容荷重表を写します。リーチフォークリフトの例：

   ```json
   { "key": "location.max_unit_kg_by_height", "scopeKind": "zone", "scopeCode": "RACK", "warehouseCode": "CDMX1",
     "value": [ { "upToCm": 450, "maxKg": 1600 }, { "upToCm": 800, "maxKg": 1200 }, { "upToCm": 1050, "maxKg": 900 } ] }
   ```

   最後の区間より上は、最後の値が適用されます。余裕を持たせてください。システムが足すのは商品の重量で、空パレットの重量は含みません。
4. 積み付け高さ：`location.max_load_height_cm`に、使っているパレットと輸送に合った値を入れます（例：180）。
5. すべてにデータがそろったら、高いラックのゾーンで`location.safety_missing_data`を`block`に上げます。

**デモでは有効、出荷時はオフのまま。** 新規インストールは、重量物、積み付け、車両の基準がオフの状態で始まります（上の表）。デモ（`pnpm db:seed`）は、管理者が行うのと同じように`setting.set`と`rack.create`を使い、次の値で有効にします。

| 項目 | デモでの値 | 場所 |
|---|---|---|
| `location.heavy_item_kg` | 23 | 組織`DEMO` |
| `location.heavy_max_level` | 2（デモのラックでは2段目が150 cmから始まるので、同じことの別の言い方です） | 組織`DEMO` |
| `location.max_load_height_cm` | 180 | 組織`DEMO` |
| `location.max_unit_kg_by_height` | 手順3のリーチフォークリフトの許容荷重表：450 cmまで1,600 kg、800まで1,200、1,050まで900 | ラックのゾーン：`REF`の`STO`と`ALI`の`SECO` |
| 各ラックの銘板（`rack.create`） | 270 x 110 cm、高さ450 cmのベイ。3段で底面は0、150、300 cm。`levelLoadsKg` 2,000 / 2,000 / 1,500、`frameLoadKg` 5,500 | それらのゾーンの10ベイ |
| `location.safety_missing_data` | `warn`（出荷時の値） | |

150 cmではなく段を使っているのは、デモの棚に高さが入力されていないからです。高さで指定すると、棚への移動のたびにデータ不足の警告が出てしまいます。デモの品目はすべてバラの重量と寸法を持ち、2つはわざと重くしてあります：`ALI-AZUCAR-50K`（50 kgの袋）と`REF-TAMBOR-CAM`（45 kgのブレーキドラム）。初期在庫はこれらをラックの1段目と2段目に置きます。初期の読み込みも基準を通るからです。業種別シナリオ（`pnpm seed:nicho`）は、倉庫ごとに同じ3つの基準を有効にします。棚に高さがないので、フォークリフトの許容荷重表はありません。そのため、公開データに重量がない品目を高い段へ移動すると、データ不足の警告が残ります。規模のシナリオ（`pnpm seed:escala`）は出荷時のままです。性能を測る物差しだからです。

実際の見え方です。作業者が袋を3段目に上げようとすると、ハンディターミナルは、使える下の段のロケーションを示して拒否します。これは棚入れの提案と同じロケーションです。

![ハンディターミナル：50 kgの袋は3段目に入らず、下の段を提案する](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/normas-seguridad-rechazo.png?raw=true)

拒否の全文は次のとおりです：「ALI-AZUCAR-50Kは重量物（1個あたり50 kg）で、S-01-03-01は3段目です。重量物は2段目以下に置きます。提案：S-04-01-01なら受け入れます。どうしても必要な場合は、監督者が理由を付けて例外を承認できます（safety_exception.grant）。」提案されるロケーションは、その日に袋がどこにあるかで変わりますが、必ず2段目以下です。

何も動かさずに同じ確認をするには、ルール › ロケーションの安全 › 「ここに入りますか？」を使います。

![ルール：ロケーションの安全、ここに入りますか？](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-seguridad-ubicacion.png?raw=true)

**ラックのメーカー銘板**（`rack.set_load_data`、`rack.create`でも可）：

```json
{ "warehouseCode": "CDMX1", "aisleCode": "P", "code": "01",
  "levelLoadsKg": [2000, 2000, 1500, 1200], "bayLoadKg": 6000, "frameLoadKg": 5500,
  "manufacturer": "Marca del rack", "plateReference": "Folio de la placa" }
```

`levelLoadsKg`は下から上の順です。段の値がなければ`levelLoadKg`を使います。フレームは、接している各ベイの荷重の半分を受けます。そのため、ベイの荷重がフレームの耐荷重を超えることはなく、どのフレームも超過しません。最大重量のないラックのロケーションは、その段の荷重を位置数で割った値を使います。変更は、以前の値とともに監査ログに残ります。

**荷物が収まること。** 数量の中で収まる最も大きい完全な単位で確認します。400個のパレットを動かすならパレットを、ケース入数20で40個ならケースを、5個ならバラを確認します。パレット用の位置では、パレットでないものはパレットに載せます（その高さを足し、TI × HIのパターンがあればケースが占める段数も足します）。底面上での回転は常に行います。横倒しにするのは品目が許す場合だけです（バラは`item.this_side_up`、ケースは「天地無用」で指定。パレットは決して横倒しにしません）。寸法が間違っている場合、メッセージはマスターの修正を求めます。物理的に入らないものに例外はありません。

**例外**（監督者。権限`safety_exception.*`）：

```json
{ "warehouseCode": "CDMX1", "locationCode": "P-01-03-02", "rule": "heavy_level", "sku": "MANCUERNA-25",
  "reason": "Se sube con montacargas y canastilla certificada", "hours": 8, "maxUses": 1 }
```

- `rule`が受け付けるのは`heavy_height`、`heavy_level`、`load_height`、`safety_data_missing`だけです。物理的な限界について申請すると、「物理的な限界です。決して超えられず、例外もありません」と返ってきます。
- `sku`がなければ、そのロケーションのどの品目にも有効です。
- 理由は必須です（10文字以上）。指定した時間（デフォルト8、最大72）が過ぎるか、使用回数を使い切ると失効します。
- `view.safety_exceptions`には、誰が、なぜ承認したか、何回使われたか、まだ有効かが表示されます。`safety_exception.revoke`で理由を付けて取り消します。
- 棚入れの提案は例外を決して使いません。例外なしで通るものだけを提案します。

**「なぜここに入らないのか？」** `view.location_safety`は、何も動かさずに、ある品目の数量をロケーションに照らして確認します。入る単位とその寸法、ロケーションの高さと段、拒否するルール、例外が使えるかどうか、データ不足の警告を示します。

棚卸と間違いの訂正は、すでにそこにあるものを記録するだけです。これらの基準はそれを止めず、再棚入れのために警告を残すだけです。

---

## 3. 品目

### 3.1 分類、ファミリー、グループ：それぞれの違い

現場では「このSKUはあれと一緒に置けない」とは言わず、「湿ったものは乾いたものと一緒に置かない」と言います。そのため、品目は3つの方法で分類します。

| | 何か | 例 | コマンド |
|---|---|---|---|
| **分類** | 現場業務から見た区分。階層は自由です。動作（FEFO、隔離在庫、温度）を決めます。 | 医薬品 > コールドチェーン | `item_class.create`（`parentCode`つき） |
| **ファミリー** | 購買と販売から見た区分：部門 > ファミリー > サブファミリー。 | 食料品 > 穀類 > 米 | `item_family.create`、`item.family_assign` |
| **保管グループ** | 取り扱いの注意やリスクのラベル。1つの品目が複数持てます。区分保管のルールはグループ同士の間で書きます。 | 乾燥、湿潤、化学品、アレルゲン：ピーナッツ | `storage_group.create`、`storage_group.assign` |

品目は、分類とファミリーから設定を受け継ぎ、分類とファミリーのグループも受け継ぎます。受け継いだグループを**外す**こともできます（`storage_group.assign`で`mode: "exclude"`）。トマトは「乾燥」の食料品に属しますが、トマト自体は「湿潤」です。

![保管ルール：ファミリー](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

**手順（保管ルールの画面）：**
1. **ファミリー**タブ → **新規**：階層（部門、ファミリー、サブファミリー）、コード、名前、すぐ上の階層の親。部門の直下に置いたサブファミリーは拒否されます。
2. **品目を割り当て**：SKUの一覧とファミリー。
3. **グループ**タブ → **新しいグループ**：コード、名前、カテゴリ（`temperature`、`moisture`、`food_safety`、`allergen`、`chemical`、`hazard`、`odor`、`value`、`fragile`、`size`、`pharma`、`status`、`other`）、棚入れで優先するゾーン。
4. 品目、分類、ファミリーに**グループの割り当て・解除**を行います。
5. **品目ごと**タブ：SKUを入力すると、その品目が持つグループ、どこから受け継いだか、棚入れの優先が表示されます（「この品目がここに置かれる理由は？」）。

### 3.2 品目の登録

```mermaid
flowchart TD
  A(["item.createまたはデータ移行の手順40"]) --> B["SKU、説明、荷主、分類"]
  B --> C["基本単位、管理項目：<br/>ロット、期限、シリアル"]
  C --> D["寸法、重量、温度、<br/>危険物、規制品"]
  D --> E["荷姿とバーコード"]
  E --> F["試し実行"]
  F --> G{"有効？"}
  G -->|ロットのない期限管理、基準重量の<br/>ない重量変動品、必須項目の<br/>入力漏れ| H["理由つきで拒否"]
  H --> B
  G -->|はい| I(["実行：品目を作成"])
```

**コマンド → `item.create`**（またはデータ移行の手順40でファイルから）：

| 項目 | 用途 |
|---|---|
| `sku`, `description` | 識別 |
| `ownerCode` | 荷主（3PLでは顧客）。なければデフォルトの荷主 |
| `itemClassCode` | 分類 |
| `baseUom` | 数える単位（`PZA`、`KG`…） |
| `lotControlled`, `expiryControlled`, `serialControlled` | 管理項目。期限管理にはロット管理が必要です |
| `weightKg`, `lengthCm`, `widthCm`, `heightCm` | 基本単位の寸法 |
| `temperatureClass` | `ambient`、`refrigerated`、`frozen` |
| `hazardClass` | 国連分類（"3"、"5.1"、"8"） |
| `controlled` | 規制品（向精神薬、ケージに入れる高額品） |
| `catchWeight` | 重量変動品（基準の`weightKg`が必要） |
| `barcodes` | バラのコード。ファイルでは`\|`で区切ります |
| `uoms` | 荷姿（3.3節） |
| `attributes` | 自由なデータ（`{"talla": "27", "temporada": "Permanente"}`） |
| `customFields` | 検証されるカスタム項目（10節） |

あとからの変更：`item.update`。アーカイブ（在庫がない場合）：`item.archive`。

### 3.3 荷姿：バラ、インナー、ケース、TI × HIつきパレット

```mermaid
flowchart LR
  A(["バラ"]) --> B["インナー：N個"]
  B --> C["ケース：Nインナー"]
  C --> D["パレット：1段あたりTIケース<br/>× HI段"]
  D --> E{"TI × HI、高さ、重量は<br/>パレットと合っている？"}
  E -->|いいえ| F["作成時に拒否または警告"]
  E -->|はい| G(["入庫とパレット作成の準備完了"])
```

**コマンド → `item.uom_set`**（または登録時に`uoms`で）。各階層には、入数（含まれる個数）、寸法、総重量、独自のバーコードがあります（ケースのGTIN-14はバラのEANとは違います）。

- **ケース**：`stackLimit`（上に何ケース載せられるか。0 = 積み重ね不可）と`thisSideUp`（「天地無用」）。
- **パレット**：`ti`（1段あたりのケース数）と`hi`（段数）。システムはTI × HI × ケース入数 = パレットの入数であることを求め、合わない場合は計算を示します：「1段10ケース × 4段 × 8個 = 320で、328ではありません」。
- 入数は上の階層ほど大きくなり、各階層は1つ下の階層のちょうど倍数です。

実例（Van Camp's Pork and Beans 8 oz、メーカーの仕様は`docs/procesos/contenedores.md`）：40.96 × 27.78 × 7.94 cm、6.739 kgの24缶入りケース。9 × 15ケースのパレット = 3,240缶。

```json
{ "sku": "VC-PB-8", "uom": "CJA", "factor": 24, "level": "case",
  "lengthCm": 40.96, "widthCm": 27.78, "heightCm": 7.94, "weightKg": 6.739 }
{ "sku": "VC-PB-8", "uom": "TAR", "factor": 3240, "level": "pallet", "ti": 9, "hi": 15 }
```

ケースのコードをスキャンすると、入庫、ピッキング、棚卸、在庫調整、状態や荷主の変更で個数に換算されます。`view.item_packaging`のビューで階層を見られます。**コンテナ → パレット作成：TI × HIのパターン**は、最大の高さと重量に照らしてパターンを計算します。

### 3.4 バーコード

`item.barcode_add`：単位（バラ、ケース、パレット）にひも付いたコードを追加します。同じコードが2つの品目に属することはできません。作業者が読み取れない場合、手入力できるかどうかは`inbound.allow_keyed_entry`の設定で決まります（デフォルトは可。規制品は分類ごとにオフにしてください）。

### 3.5 ロット、シリアル、期限

- **ロット**：入庫時に入力します。どれを出すかは回転の設定で決まります。
- **期限**：ロット管理が必要です。入庫の最低残存期限（`inbound.min_shelf_life_days`）、ピッキングの最低残存期限（`outbound.min_remaining_shelf_life_days`）、期限が短いものが届いたときの対応（`inbound.short_shelf_life_action`）。
- **シリアル**：1シリアルにつき1個です。コアは重複や不足のあるシリアルを拒否します。返品では、この倉庫から出ていないシリアルをどうするかを`returns.unknown_serial_action`で決めます。
- 入力を間違えた期限の訂正：`inventory.lot_update`（変更前と変更後が監査ログに残ります）。

### 3.6 重量変動品

キロ単位の鶏肉、チーズ、肉など：基準重量とともに`catchWeight: true`にします。ピッキング時に実重量を入力し（`item.catch_weight_capture`：デフォルトは`required`）、許容差`item.catch_weight_tolerance_pct`（10%）と比べます。もう1つの方法は、コールドチェーンのシナリオのように、基本単位を`KG`にして数量を小数で扱うことです。

### 3.7 危険物

1. 品目に国連分類を入れます（`hazardClass`）。
2. 危険物を置けるロケーションに印を付けます（`hazmatApproved`）。
3. 倉庫、ゾーン、分類、品目で`location.hazmat_requires_approved_location`をオンにします（デフォルトはオフ）。
4. `hazard.incompatibility_set`で分類同士の混載不可を宣言します（`separation`：`location`または`zone`）。保存すると、すでに一緒に置かれていて違反しているものを警告します。

コアのメッセージ（自動車部品のシナリオ）：「REF-LTH-24F-710は危険物（クラス8）ですが、ロケーションA-01-01-01は危険物可になっていません」。

### 3.8 温度

品目とロケーションには温度区分があります。`location.enforce_temperature_class`（オン）では、冷凍品は冷蔵のロケーションに入れられません。入庫時：`inbound.require_temperature`、`inbound.temperature_range_c`（`{"min": 2, "max": 8}`）、`inbound.temperature_out_of_range_action`（`reject`または`quarantine`）。

### 3.9 規制品

`controlled: true`の品目は、`controlled`のロケーションにだけ保管されます（その隔離在庫も同じです）。2回スキャンと「特定のロールのみ」の独自ルールと組み合わせて使います（[9.8](#98-付属のテンプレート)節）。

### 3.10 取り扱いとコンテナ

- `item.handling_set`：壊れ物（上に置き、重いものの下には決して置かない）と「専用の箱で出荷」。
- コンテナのカタログ（`carton.type_set`）：箱、トート、カゴ車、パレット、コンテナ。内寸、風袋、最大重量、積載時の最大高さ、はみ出してよい量、寸法の出典（`standard`）を持ちます。`nestRank`で何を何の中に入れるかが決まります。
- カタログにある実在のパレット：GMA 48 × 40 in（1219 × 1016 mm）、ユーロパレット1200 × 800 mm（EN 13698-1）、ISO 1200 × 1000 mm（`pnpm seed:productos`）。
- LPNとパレットの設定：`lpn.allow_mixed_items`、`lpn.allow_mixed_lots`、`lpn.allow_mixed_owners`、`lpn.label_format`（`free`またはSSCC）と`lpn.sscc_company_prefix`、`lpn.sscc_extension_digit`、`pallet.max_height_cm`、`pallet.max_weight_kg`、`pallet.limit_check`（ブロックまたは警告）、`pallet.mix_scope`、`pallet.heavy_bottom`、`pallet.layer_fill_pct`、`pack.box_capacity_check`、`outbound.carton_fill_pct`。

LPN（ラベル付きのパレットや箱）は、中にほかのLPNを入れられます。パレットとその上の箱（サブLPN）で、箱はそれぞれ品目とロットごとの明細を持ちます。これは**コンテナ**の画面で操作し、`docs/procesos/contenedores.md`で説明しています。

---

## 4. 荷主と取引先

### 4.1 在庫の荷主（3PLとテナント）

```mermaid
flowchart LR
  A(["owner.create"]) --> B["その荷主を範囲に持つユーザー"]
  B --> C(["各自が自分の分だけを見る：<br/>データベースで分離"])
  A -.->|荷主の変更やアーカイブ| D["常に承認が必要"]
```

**荷主**とは、在庫の持ち主です。自社、物流事業者（3PL）の各顧客、あるいは荷受け場と倉庫を共用する商業施設の各テナントなどです。

1. **コマンド → `owner.create`**：コードと名前。
2. 品目を`ownerCode`付きで登録します。各品目は1つの荷主だけに属するので、設定の「品目」レベルはそのまま「品目と荷主」のレベルになります。
3. 商業施設のテナントが自分のケージにだけ保管するようにするには：ロケーションまたはゾーンで`inventory.location_owner_codes`を設定し、許可する荷主を一覧にします。
4. ロケーションで荷主を混ぜられるのは`allowMixedOwners`の場合だけ、LPNでは`lpn.allow_mixed_owners`の場合だけです。
5. 在庫を動かさずに、ある荷主から別の荷主へ移すには：`inventory.owner_change`（常に承認つき）。
6. 荷主のアーカイブ（在庫がない場合）：`owner.archive`。常に承認つきです。

### 4.2 取引先：仕入先、顧客、運送会社

`partner.create`で`kind`に`supplier`、`customer`、`carrier`を指定します。各顧客の要求は別に設定します。

| 要求 | コマンド |
|---|---|
| 独自の回転方式、最低残存日数、最低残存期限の割合（例：75 = 期限の3/4を残して届くこと） | `customer.rotation_set` |
| 受け入れる過剰ピッキングの%、欠品時の対応（`ship_partial`、`backorder`、`cancel_line`）、代替品を受け入れるか | `order.customer_policy_set` |
| ある品目の代替品として認めるもの（全顧客向け、または1顧客向け） | `order.substitute_set` |
| パレットの種類、最大の高さと重量、混載パレットを受け入れるか（運送会社ごとにも可） | `pallet.rule_set` |

あるメーカーが仕入先に課しているパレットルールの実例：GMA 48 × 40 または 1200 × 1000、パレットを除いた荷の高さ48 in未満、1,000 lb（455 kg）未満、はみ出しなし、重いものは下。次のように登録します。

```json
{ "partnerKind": "customer", "partnerCode": "CLI-48IN", "palletTypeCode": "GMA-48X40",
  "maxHeightCm": 135.9, "maxWeightKg": 455, "allowMixedItems": true }
```

---

## 5. ユーザー、ロール、権限

![ロールと権限](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/roles.png?raw=true)

### 5.1 ロール

```mermaid
flowchart TD
  A(["ロールと権限"]) --> B{"新規かコピーか？"}
  B -->|新しいロール| C["プロセスごとに権限をチェック"]
  B -->|コピーして作成…| C
  C --> D["ロールを保存"]
  D --> E{"保護に引っかかる？"}
  E -->|adminロールに触れる、または<br/>admin以外が*を使う| X1["拒否"]
  E -->|有効な管理者がいなくなる| X2["拒否"]
  E -->|問題なし| F(["ロールを保存"])
  F -.->|ユーザーがいるのにアーカイブ| X3["拒否：先にユーザーを外す"]
```

基本のロール：`admin`（すべて）、`supervisor`、`operator`、`yard`（受付ゲートと構内ドライバー）、`auditor`（すべてを見られるが何も変えられない）、`integration`（外部システム）。

**管理 → ロールと権限：**
1. **新しいロール**、または既存のロールから**コピーして作成…**（「監督者」から「夜勤の監督者」など）。
2. プロセス（入荷、在庫、出荷、ヤード、返品…）ごとにまとめられた権限にチェックを入れます。「プロセス全体」はワイルドカード（`pick.*`）として保存され、あとから追加される権限も含みます。
3. **ロールを保存**（`role.upsert`）。画面には、各ロールを持つ人の一覧が表示されます。

保護：有効な管理者のいない組織にはできません。ユーザーがいるロールはアーカイブできません（`role.archive`）。`admin`ロールに触れたり、`*`を持つロールを作ったりできるのは管理者だけです。権限のカタログは`view.permission_catalog`から取得します。

### 5.2 ユーザー

```mermaid
flowchart LR
  A(["user.create：ユーザー名、名前、<br/>仮のパスワード、ロール"]) --> B["範囲：5.3"]
  B --> C["初回ログイン：パスワードを変更"]
  C --> D{"ロールに2段階認証が必須？"}
  D -->|はい| E["プロフィールで有効にする"]
  D -->|いいえ| F(["業務開始"])
  E --> F
  F -.->|パスワードを忘れた| G["user.reset_password"]
  F -.->|セキュリティで凍結| H["user.unfreeze"]
  F -.->|退職| I["user.archive"]
```

`user.create`：ユーザー名（小文字、数字、ピリオド、ハイフン、アットマーク）、名前、10文字以上のパスワード、ロール、範囲。デフォルトではパスワードは仮のもので、ログイン時に変更を求められます。ほかのコマンド：`user.set_roles`、`user.reset_password`、`user.archive`、`user.unfreeze`。

### 5.3 倉庫ごと、荷主ごとの範囲

```mermaid
flowchart LR
  A(["user.set_scope"]) --> B{"すべての倉庫？"}
  B -->|いいえ| C["倉庫の一覧"]
  B -->|はい| D
  C --> D{"すべての荷主？"}
  D -->|いいえ| E["荷主の一覧"]
  D -->|はい| F
  E --> F(["範囲内のものだけを見て操作：<br/>在庫、オーダー、レポート、請求"])
```

登録時、または`user.set_scope`で：
- `warehouseCodes` + `allWarehouses`：どの倉庫を見て操作できるか。
- `ownerCodes` + `allOwners`：どの荷主（3PLの顧客）を見て操作できるか。

範囲を限定されたユーザーには、ほかの荷主の在庫、オーダー、レポート、請求は見えません。また、作れる独自ルールは自分の倉庫または荷主のものだけです。

```json
{ "username": "ana.cliente1", "warehouseCodes": ["3PL"], "ownerCodes": ["CLIENTE1"], "allOwners": false }
```

### 5.4 2段階認証（MFA）

```mermaid
flowchart TD
  A(["ログイン"]) --> B{"ロールがsecurity.mfa_required_rolesにある？"}
  B -->|はい、MFA未設定| C["プロフィール：先に有効にする"]
  B -->|いいえ| D(["業務開始"])
  C --> D
  A -.->|5回失敗| E["15分間ロックされ、<br/>セキュリティにアラート"]
  D -.->|2段階認証を変更| F["現在のコードを求められる"]
  D -.->|破壊的な操作を承認| G{"MFAでログインした？"}
  G -->|いいえ| H["承認できない"]
  G -->|はい| I(["承認"])
```

- `security.mfa_required_roles`にあるロールでは必須です（デフォルトは`["admin", "*"]`。`"*"`は、名前が何であれ、すべての権限を持つロールのことです）。おすすめ：`supervisor`を追加します。
- すでに使っている2段階認証を変更するには、現在のコードの入力が必要です。盗まれたセッションでは置き換えられません。
- 各自が**プロフィール**で有効にします（`me.mfa_begin`と`me.mfa_confirm`）。同じコードは2回受け付けません。
- 5回失敗すると、ユーザーは15分間ロックされ、アラートが出ます。

### 5.4.1 異常な操作のアラート

```mermaid
flowchart LR
  A(["1分ごと"]) --> B["直近15分を数える：<br/>在庫調整、アーカイブ、権限、<br/>書き出し、ログイン失敗"]
  B --> C{"しきい値を超えた？"}
  C -->|いいえ| A
  C -->|はい| D["セキュリティにアラート、<br/>security.anomalyイベント"]
  D --> E["サーバー外のメールや<br/>チャットへWebhook"]
  D --> F(["確認し、メモを付けて解決"])
```

システムは1分ごとに、直近15分間に組織で行われた在庫調整、アーカイブ、権限の変更、レポートの書き出し、ログインの失敗の回数を数えます。どれかがしきい値を超えると、**セキュリティ**に回数といちばん多く行った人を示すアラートが表示され、購読しているWebhookに`security.anomaly`イベントが送られます（サーバー外のメールやチャットに送るのがおすすめです）。しきい値は業務に合わせてください。年に一度の棚卸の締めでは、正当な在庫調整がたくさん行われます。その日はしきい値を上げるか、メモを付けてアラートを解決してください。`view.security_activity`の照会で、現在の回数としきい値を比べて見られます。

**セッションの長さ。** `security.session_hours`（1〜24時間、デフォルト12）で、ログインまたは延長からセッションが続く時間を決めます。`security.session_warning_minutes`（デフォルト5）で、**ログインを続ける**のお知らせを何分前に出すかを決めます。各自は、マイプロフィール → アクセシビリティで、もっと早いお知らせを選べます。延長しても、セッションが7日を超えることはありません。詳しくは[アクセシビリティのマニュアル](../accesibilidad.md)をご覧ください。

### 5.5 APIキー

```mermaid
flowchart LR
  A(["apikey.create：最小限の権限、<br/>倉庫、有効期限"]) --> B["表示は1回だけ"]
  B --> C(["外部システムが使う"])
  C -.->|予定どおりの交換| D["apikey.rotate：古いキーは<br/>数時間有効のまま"]
  D --> C
  C -.->|漏えい| E(["apikey.revoke：即時に無効"])
```

外部システム向けです。`apikey.create`で、最小限の権限（admin以外は`*`を使えません）、任意の倉庫、有効期限（デフォルト365日）を指定します。キーは**1回だけ**表示されます。`apikey.rotate`は新しいキーを作り、古いキーを数時間有効のまま残します。`apikey.revoke`はすぐに無効にします。

### 5.6 ロールごとのテーブルのビュー

```mermaid
flowchart LR
  A(["テーブルを整える"]) --> B["名前を付けて保存… → 対象：ロール全員"]
  B --> C{"view_pref.role_defaultを持っている？"}
  C -->|いいえ| X["拒否：権限を申請する"]
  C -->|はい| D["チェック：ロールの<br/>初期ビューにする"]
  D --> E(["ロール全員に開く。<br/>各自が自分のビューも持てる"])
```

各自が、アプリのテーブルのビュー（表示する列とその順序、フィルター、検索、並べ替え）を保存できます（ユーザーマニュアルの4.1節を参照）。管理者はさらに、**ロール向け**のビューを用意し、その1つを最初に開くビューにできます。

1. テーブル（例：**出荷オーダー**）を開いて整えます：**列**、**フィルター**、見出しをクリックして並べ替え。
2. **名前を付けて保存…** → 名前 → **対象：ロール「…」全員** → *ロールの初期ビューにする*にチェック → **ビューを保存**。
3. そのロールを持つ全員が**ビュー → ロールのビュー**でそれを見られ、テーブルを開くとそれが開きます。各自は**自分用に**上書きできます（自分のビューを初期ビューとして保存）。ロールのビューは変わりません。

テーブルを開いたときの優先順：本人の初期ビュー → 本人のロールのどれかの初期ビュー（コード順で最初のもの） → 標準のテーブル。

| コマンド / 照会 | 用途 | 権限 |
|---|---|---|
| `view_pref.save` | ビューを保存または変更します。`roleCode`があればロールのビュー、`isDefault`があれば初期ビューです。 | `me.view_pref`（`me.*`を持つすべてのロール）。`roleCode`にはさらに`view_pref.role_default` |
| `view_pref.archive` | ビューをアーカイブします（削除はしません）。ロールのビューをアーカイブできるのは`view_pref.role_default`を持つ人だけです。 | `me.view_pref` |
| `view.view_prefs` | 本人とそのロールのビュー、テーブルごとにどれが開くか。 | `me.view` |

`view_pref.role_default`の権限は`admin`が（`*`によって）持っています。監督者がチームのビューを用意できるようにするには、**ロールと権限**でそのロールに追加します。保存とアーカイブはすべて監査ログに残ります。各テーブルのビューは、人またはロールごとに30個までです。

```json
{ "viewKey": "pedidos", "name": "Urgentes del día", "roleCode": "supervisor", "isDefault": true,
  "config": { "order": ["order_number", "status", "lines"], "hidden": ["created_at"],
              "filters": { "status": "released" }, "search": "", "sort": { "col": "priority", "dir": 1 } } }
```

### 5.7 プラットフォームの言語と各ユーザーの言語

```mermaid
flowchart TD
  A(["画面は何語で表示される？"]) --> B{"本人のアカウントに<br/>言語がある？"}
  B -->|はい| Z(["それが優先"])
  B -->|いいえ| C{"組織にui.language<br/>の設定がある？"}
  C -->|はい| Z
  C -->|いいえ| D{"インストールで<br/>言語を指定している？"}
  D -->|はい| Z
  D -->|いいえ| E(["メキシコのスペイン語"])
  B -.->|管理者がロック| X["本人は変更できない"]
```

アプリは6言語・9種類から選べます：`es-MX`（メキシコのスペイン語）、`es-419`（中南米のスペイン語）、`en`、`en-GB`、`zh-CN`、`ja`、`pt-BR`、`pt-PT`、`de`。より個別の言語が優先され、順番は次のとおりです。

1. **本人の言語。** ログイン画面、メニューのいちばん下の言語の切り替え、または**マイプロフィール → 言語**で選びます。SSHでつなぐハンディでは、F7（またはCtrl-G）で選びます。選んだ言語はアカウントに保存され、どの端末でも引き継がれます。別のブラウザー、別のスマートフォン、共用のハンディでも同じです。共用のハンディはログインした人の言語に切り替わり、前の人の言語は引き継ぎません。ログイン前にログイン画面で選んだ言語は、ログインした時点でアカウントに保存されます。
2. **プラットフォームの言語。** まだ言語を選んでいない人のために、管理者が決めます。
3. **インストールの言語。** Webを構築するときの`VITE_IDIOMA`、SSHのハンディの`TERMINAL_IDIOMA`、サーバーの`IDIOMA_POR_DEFECTO`です。
4. 上のどれもなければ、**メキシコのスペイン語**です。

ログイン前はまだアカウントがないので、その端末で選んだ言語、次にインストールの言語が使われます。ブラウザーの言語から推測することはありません。

**プラットフォームの言語。** **管理 → 設定**のページのいちばん上に**言語**のブロックがあります。既定の言語を選ぶと、組織レベルの設定`ui.language`として保存されます（`setting.set`で設定するのと同じものです）。インストールの言語に戻すには、`setting.clear`で削除します。`setting.set`の権限が必要です。まだ言語を選んでいない人にだけ適用されます。

**特定のユーザーの言語。** 同じブロックの**特定のユーザーの言語**で、次のように操作します。

1. ユーザーと言語を選びます。**プラットフォームの言語に従う**を選ぶと、そのユーザーに設定されていた言語が外れます。
2. 本人に変えさせたくない場合は、**本人に変更させない**にチェックを入れます。本人の画面では言語の切り替えが無効になり、管理者が言語を固定したことが表示されます。ハンディでも、F7を押したときにそのことが知らされます。
3. 保存します。ロックしなければ、本人があとから言語を変えられます。

コマンドでは、`user.set_language`で同じことができます（`idioma`が`null`ならプラットフォームの言語に従います）。

```json
{ "username": "ana.cliente1", "idioma": "en", "bloquear": true }
```

| コマンド | 用途 | 権限 |
|---|---|---|
| `me.set_language` | 本人が自分の言語をアカウントに保存します。管理者がロックしている場合は拒否されます。 | `me.set_language`（`me.*`に含まれます） |
| `user.set_language` | 特定のユーザーの言語を決め、必要ならロックします。 | `user.set_language`：初期設定の`admin`ロールにはあり、`supervisor`にはありません |
| `ui.language`を指定した`setting.set`と`setting.clear` | プラットフォームの既定の言語を設定または削除します。 | `setting.set` |

監督者がチームの言語を決められるようにするには、**ロールと権限**でそのロールに`user.set_language`を追加します。言語の変更はすべて監査ログに残ります。保存される内容（監査ログ、イベント）はスペイン語のままです。ZPLラベルの固定の文字は、ユーザーの言語ではなくインストールの言語で印刷されます。

---

## 6. 承認とダブルチェック

```mermaid
flowchart TD
  A(["承認が必要なコマンド"]) --> B["承認に申請が入る。<br/>まだ実行されない"]
  B --> C{"誰が判断する？"}
  C -->|申請した本人| X1["できない"]
  C -->|権限を持つ別の人| D{"破壊的な操作、または第2段階？"}
  D -->|はい、MFAなしか<br/>approval.high_valueなし| X2["承認できない"]
  D -->|いいえ、または条件を満たす| E{"判断"}
  E -->|承認| F(["申請どおりに実行"])
  E -->|理由を付けて却下| G(["何も起こらず、監査ログに残る"])
```

![承認](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true)

大きな操作や影響の大きい操作は、申請しても実行されません。**業務 → 承認**に申請が作られます。別の人がそれを承認すると（`approval.decide`）、その時点で申請どおりにコマンドが実行されます。**自分の申請は誰も承認できません。**

| 承認が必要なもの | 条件 | 設定 |
|---|---|---|
| 在庫調整 | 数量または金額のしきい値を超えるとき | `inventory.adjust_approval_threshold_units`（50）、`..._value`（10,000） |
| 大きな在庫調整（第2段階） | 2つ目のしきい値を超えるとき：`approval.high_value`を持つ人が承認 | `inventory.high_approval_threshold_units`（500）、`..._value`（100,000） |
| 入力ミスの訂正 | 受付時間を過ぎたとき | `inventory.correction_window_hours`（12） |
| 棚卸の差異 | 数量または金額による | 同じしきい値 |
| 大量のレコードのアーカイブ | 一度にN件以上 | `security.bulk_archive_threshold`（20） |
| 荷主の変更、廃棄、荷主のアーカイブ | 常に | — |
| 初期在庫の読み込みとデータ移行の取り消し | 常に | — |
| 積み込みの一部完了または再開、何か積んである積み込みのキャンセル | 常に | — |
| ブロック、承認要求、データ入力要求をする独自ルールの有効化 | デフォルト | `rules.activation_requires_approval` |
| 「承認を求める」アクションを持つ独自ルール | ルールの条件を満たしたとき | ルール自体 |
| 「承認が必要」と設定された在庫調整の理由 | その理由を使うたび | `inventory.reason_set` |

承認の画面を通らないものの、別の人を必要とするダブルチェックのルール：保留やロットの解除（`inventory.release_requires_other_person`）、品質管理による隔離在庫の解除、他人が使用停止にしたものを利用可に戻すこと、再カウント（`count.recount_by_other_person`）。

---

## 7. 多階層の設定

```mermaid
flowchart TD
  A(["この設定はどの値を使う？"]) --> B{"この倉庫の品目"}
  B -->|値がある| Z(["その値が優先"])
  B -->|いいえ| C{"品目"}
  C -->|値がある| Z
  C -->|いいえ| D{"分類とその親"}
  D -->|値がある| Z
  D -->|いいえ| E{"ファミリー"}
  E -->|値がある| Z
  E -->|いいえ| F{"ロケーション、ロケーションの<br/>種類、ゾーン"}
  F -->|値がある| Z
  F -->|いいえ| G{"荷主、倉庫、<br/>組織"}
  G -->|値がある| Z
  G -->|いいえ| H(["デフォルト値"])
```

![設定](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/ajustes.png?raw=true)

システムで調整できるルールは、それぞれが**設定**です。設定にはデフォルト値があり、いくつかのレベルで値を決められます。判断するときは、次の順で、**値を持つ最も細かいレベル**が優先されます。

1. **この倉庫の品目**（`item_warehouse`）
2. **品目**（`item`）。これは品目と荷主の組み合わせでもあります
3. 品目の**分類**、次にその親の分類（`item_class`）
4. **ファミリー**：サブファミリー → ファミリー → 部門（`item_family`）
5. **ロケーション**（`location`）
6. **ロケーションの種類**（`location_type`）
7. **ゾーン**（`zone`）
8. **荷主**（`owner`）
9. **倉庫**（`warehouse`）
10. **組織**（`org`）
11. デフォルト値

すべての設定がすべてのレベルに対応しているわけではありません。どのレベルが使えるかは設定ごとに示されます（ファミリーは分類が使える設定で、倉庫の品目は品目と倉庫の両方が使える設定で使えます）。

### 7.1 値がどこから来ているかを見る

1. **管理 → 設定**。上で倉庫を選びます。
2. 「この品目で見る」にSKUを、必要なら「ロケーション」にロケーションを入力します。
3. 表に、各設定の現在の値と**設定元**の列（どのレベルから来たか：`item_class`、`warehouse`、`default`…）が表示されます。

### 7.2 値を変更する

```mermaid
flowchart LR
  A(["設定 → 変更"]) --> B["レベルとコード"]
  B --> C["JSONで値を入力"]
  C --> D["試し実行"]
  D --> E{"有効？"}
  E -->|無効な値、または<br/>対応していないレベル| F["理由つきで拒否"]
  F --> B
  E -->|はい| G(["保存：監査ログに残る"])
  G -.->|値を外す| H["setting.clear：再び継承、7.3"]
  G -.->|元に戻す| I["setting.revert、7.4"]
```

1. 設定の行で**変更**を押します。
2. **レベル**と、そのレベルの**コード**（分類のコード、ゾーンのコード、SKU…）を選びます。ゾーンとロケーションでは、上で選んだ倉庫を使います。
3. 値をJSONで入力します：数値（`90`）、引用符で囲んだテキスト（`"FEFO"`）、`true`/`false`、リスト（`["GEN","CUA"]`）、オブジェクト（`{"min": 2, "max": 8}`）。
4. **試し実行（保存しない）**は保存せずに検証し、**保存**で適用します（`setting.set`）。無効な値は理由つきで拒否されます。設定が対応していないレベルも同様です（「zoneレベルでは設定できません」）。

デモの例：混合店舗はFIFOを使いますが、その「生鮮品」分類は最低残存期限3日のFEFOを使います。

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "value": "FIFO" }
{ "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": "FEFO" }
{ "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "MIX-PEREC", "value": 3 }
```

（デモでは、各分類のコードの先頭に倉庫のコードが付きます：`MIX-PEREC`。）

倉庫の品目の例：同じSKUを、店舗に供給する物流センターではFEFOで、自動車部品の倉庫ではFIFOで出します。レベルは`item_warehouse`、コード = そのSKUです（倉庫は選んでいる倉庫です）。

### 7.3 値を外して再び継承する

キー、レベル、コードを指定して`setting.clear`を使います。そのレベルは値を持たなくなり、上のレベルから継承します。

### 7.4 履歴と、以前の値に戻すこと

```mermaid
flowchart LR
  A(["view.setting_history"]) --> B["番号で変更を選ぶ"]
  B --> C["setting.revert"]
  C --> D{"以前は継承していた？"}
  D -->|はい| E(["再び継承する"])
  D -->|いいえ| F(["以前の値に戻る"])
```

変更はすべて、変更前と変更後の値とともに監査ログに残ります。

1. **コマンド → `view.setting_history`**で`key`、`scopeKind`、`scopeCode`を指定します。誰が、いつ、以前の値、新しい値を、その番号（`id`）とともに一覧にします。
2. **コマンド → `setting.revert`**で同じデータと、`auditId` = 取り消したい変更の番号を指定します。その変更の前の値に戻ります。以前は継承していた場合は、再び継承します。戻した操作も監査ログに残ります。

```json
{ "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "MIX", "auditId": 1842 }
```

### 7.5 よく使う設定（プロセス別）

全一覧（説明と対応レベルつき）は画面にあります。ほとんどの倉庫が立ち上げ時に確認するのは次のものです。

| プロセス | 設定 | デフォルト |
|---|---|---|
| 入庫 | `inbound.over_receipt_tolerance_pct`, `inbound.over_receipt_action` | 0、`approve` |
| | `inbound.unexpected_item_action`, `inbound.unknown_item_location` | `reject`、— |
| | `inbound.receive_to_quarantine`, `inbound.qa_inspection` | いいえ、検査なし |
| | `inbound.min_shelf_life_days`, `inbound.short_shelf_life_action` | 0、`reject` |
| | `inbound.require_temperature`, `inbound.temperature_range_c`, `inbound.temperature_out_of_range_action` | いいえ、—、`reject` |
| | `inbound.appointment_policy`, `inbound.arrival_tolerance_minutes` | `warn`、30 |
| 棚入れ | `inbound.putaway_strategy` | `["fixed_location","consolidate","empty_location"]` |
| | `inbound.putaway_zone_codes`, `inbound.putaway_abc_zones` | — |
| | `inbound.putaway_ergonomics`, `inbound.putaway_golden_zone_cm`, `inbound.putaway_bulky_m3` | はい、70〜140 cm、0.5 m³ |
| | `inbound.putaway_fill_preference`, `inbound.putaway_two_step`, `inbound.putaway_overflow_location` | `sequence`、いいえ、— |
| ロケーション | `location.heavy_item_kg`, `location.heavy_max_floor_height_cm` | 23 kg、0（上限なし） |
| | `location.pick_forbid_mixed_expiry`, `location.enforce_storage_groups`, `location.enforce_temperature_class` | いいえ、はい、はい |
| ピッキング | `outbound.allocation_strategy`（`FIFO`、`FEFO`、`LIFO`、`FMFO`、`LOT`） | `FIFO` |
| | `outbound.min_remaining_shelf_life_days`, `outbound.allow_lot_swap` | 0、はい |
| | `outbound.over_pick_tolerance_pct`, `outbound.shortage_action`, `outbound.allow_substitution` | 0、`ship_partial`、いいえ |
| 梱包 | `outbound.require_packing`, `outbound.pack_scan_each`, `outbound.pack_weight_check`, `outbound.pack_weight_tolerance_pct` | いいえ、いいえ、`block`、5% |
| 在庫 | `count.recount_tolerance_units`, `count.recount_by_other_person`, `count.event_triggers` | 0、はい、4つのイベントすべて |
| | `inventory.require_reason_catalog`, `inventory.unit_cost` | いいえ、0 |
| 返品 | `returns.window_days`, `returns.rma_valid_days`, `returns.inspection_required`, `returns.restock_opened` | 30、30、はい、はい |
| 積み込み | `load.require_seal`, `load.seal_pattern`, `load.capacity_rule`, `load.stop_sequence_rule` | はい、`^[A-Z0-9-]{4,20}$`、`block`、`warn` |
| セキュリティ | `security.mfa_required_roles`, `security.bulk_archive_threshold` | `["admin", "*"]`、20 |
| 異常な操作のアラート | `security.anomaly_window_minutes`, `security.anomaly_max_adjustments`, `security.anomaly_max_archives`, `security.anomaly_max_permission_changes`, `security.anomaly_max_exports`, `security.anomaly_max_failed_logins` | 15分、40、20、10、15、20（0でそれぞれオフ） |
| 独自ルール | `rules.enabled`, `rules.activation_requires_approval`, `rules.eval_budget_ms` | はい、はい、300 ms |
| ハンディターミナル | `ui.rf_speed`（省略設定：自動で飛ばす手順。12.3を参照） | `skipPrefilledQty`（棚入れのみ）以外はすべてオン |

---

## 8. 保管ルール

![保管の相性のマトリクス](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas.png?raw=true)

保管ルールは、**何を何と一緒に置けるか**、**ロケーションのどの部分に置くか**、**どれだけ離すか**、**どの順で棚入れするか**、**どの順で出すか**を決めます。すべての移動（入庫、棚入れ、移動、ピッキング、補充、返品、インポート）で検証され、棚入れの提案機能も同じ関数を使います。そのため、あとで拒否するような場所を提案することはありません。

### 8.1 区分保管：保管の相性のマトリクス

```mermaid
flowchart TD
  A(["2つのグループの間にルールを設定"]) --> B["離し方：同じロケーション、<br/>隣接、通路、ゾーン、下"]
  B --> C["範囲：組織、<br/>倉庫、ゾーン"]
  C --> D["保存"]
  D --> E{"すでに違反している<br/>在庫がある？"}
  E -->|はい| F["警告と、分けるための<br/>ルール違反の在庫"]
  E -->|いいえ| G
  F --> G(["移動のたびに、最も細かい<br/>ルールで検証"])
```

**保管ルール → 保管の相性タブ → ルールを設定**（`storage_group.rule_set`）。グループの組み合わせごとに、次から選びます。

| 離し方 | 意味 |
|---|---|
| `none` | 許可（ゾーンや倉庫で全体のルールを打ち消すのに使います） |
| `location` | 同じロケーションには置かない（区画は別々に数えます） |
| `adjacent` | 隣接するロケーションにも置かない：ラックの同じ列（液だれがあるので上下）、同じ段の隣のベイ、同じ親の区画 |
| `aisle` | 同じ通路には置かない |
| `zone` | 同じゾーン（部屋、庫室、建屋）には置かない |
| `below` | 同じ列で、Aは常にBの下 |

ルールは、組織全体、1つの倉庫（`warehouseCode`）、1つのゾーン（`zoneCode`）のどれにも設定でき、最も細かいものが優先されます。保存すると、**すでに保管されていて**ルールに違反しているものを画面が警告します。**ルール違反の在庫**の欄（`view.storage_conflicts`）に、分けるための一覧が表示されます。

判断の目安（詳細と出典は`docs/procesos/reglas-almacenaje.md`）：

| 商品 | 分ける相手 | おすすめのレベル | 出典 |
|---|---|---|---|
| 食品 | 洗剤と化学品 | `zone`、最低でも`adjacent` | NOM-251-SSA1-2009、5.4.2 |
| 動物性の加熱前食品 | そのまま食べられる食品 | `below` | Food Code（FDA） |
| 乾燥品 | 湿潤品 | `location`または区画 | NOM-251 5.4.1と5.4.4、食品安全の慣行 |
| 液体のアレルゲン | そのアレルゲンを含まないもの | `below` | GCCA |
| 酸化性物質（5.1） | 可燃性物質 | `zone` | Safe Work Australia |
| 酸 | 塩基 | `location` | Safe Work Australia |
| レベル2と3のエアゾール | それ以外 | 「エアゾール専用」ゾーン | NYC Fire Code 第28章 |
| 隔離中または不合格の医薬品 | 販売可能品 | 状態 + 「隔離在庫専用」ゾーン | WHO TRS 1025 附属書7 |

### 8.2 場所の制限

同じタブで（`storage_group.restrict`）：ゾーンやロケーションが、特定のグループ「だけ受け入れる」（`only`）、または特定のグループを「受け入れない」（`deny`）ように設定します。例：棚の乾燥側は「乾燥」だけを受け入れる。食品ゾーンは「化学品」を受け入れない。`storage_group.unrestrict`で外します。

### 8.3 棚入れ

```mermaid
flowchart TD
  A(["入庫した明細"]) --> B["戦略を順に：固定スロット、<br/>集約、ロット、空き、どこでも"]
  B --> C["優先ゾーン、ABC、<br/>エルゴノミクス"]
  C --> D["棚入れの独自ルール"]
  D --> E{"厳格なルールをすべて<br/>満たすロケーションがある？"}
  E -->|はい| F(["提案ロケーションつきの<br/>棚入れ作業"])
  E -->|いいえ| G{"あふれ置き場が設定されている？"}
  G -->|はい| H(["あふれ置き場を提案し、<br/>監督者向けの通知を作る"])
  G -->|いいえ| I(["行き先のない作業と<br/>監督者への通知"])
  F -.->|2段階| J["まず出荷準備へ、<br/>その後で所定の場所へ"]
```

入庫したものをどこへ持っていくよう提案するかを決める設定（7節）：

1. **戦略の順序**（`inbound.putaway_strategy`）：`fixed_location`（その品目のスロット）、`consolidate`（同じ品目がすでにある場所）、`consolidate_lot`（同じロットがすでにある場所）、`empty_location`、`any_location`。
2. 品目、分類、荷主ごとの**優先ゾーン**（`inbound.putaway_zone_codes`）と、グループごとの優先ゾーン（グループの優先ゾーン）。
3. **ゾーンごとのABC**（`inbound.putaway_abc_zones`）。
4. **エルゴノミクス**（`inbound.putaway_ergonomics`）：重量物（`location.heavy_item_kg` = 23 kg以上）はいちばん低い場所へ。かさばるもの（0.5 m³以上）は床へ。Aランクはゴールデンゾーン（床から70〜140 cm、腰から肩の高さ）へ。
5. **重量物はX cmまたはN段より上に置かない**（`location.heavy_max_floor_height_cm`、`location.heavy_max_level`）と、そのほかの安全基準（2.11節）。棚入れは、これらを破るロケーションを決して提案しません。また、各ロケーションへ向かっている途中のもの（確定前の提案済み棚入れ）も数えます。
6. **埋め方**（`inbound.putaway_fill_preference`）：一部埋まっているロケーションを先にするか、空のロケーションを先にするか。
7. **あふれ置き場と2段階**：`inbound.putaway_overflow_location`、`inbound.putaway_two_step`と`inbound.putaway_staging_location`。

何も動かさずにシステムの提案を見るには：`view.putaway_preview`。

### 8.4 回転方式

```mermaid
flowchart TD
  A(["オーダーを引き当てる"]) --> B["戦略：FIFO、FEFO、<br/>LIFO、FMFO、LOT"]
  B --> C["最低残存期限：設定と顧客の<br/>うち厳しいほう"]
  C --> D["保留中のロットと条件を<br/>満たさないロットを飛ばす"]
  D --> E(["ロットを引き当て"])
  E -.->|別のロットをピッキング| F{"pick.rotation_overrideを持っている？"}
  F -->|いいえ| G["拒否"]
  F -->|はい| H(["理由を付けて受け入れ、<br/>記録に残る"])
```

`outbound.allocation_strategy`：**FIFO**（入庫日）、**FEFO**（期限）、**LIFO**（いちばん新しい入庫）、**FMFO**（製造日）、**LOT**（ロットコードの昇順）。顧客ごと：`customer.rotation_set`（戦略、日数、最低残存期限の%。設定と顧客のうち、より厳しい最低残存期限が優先されます）。

回転方式から外れたピッキング：システムは拒否します。`pick.rotation_override`の権限を持つ監督者は、理由を付けて受け入れるか、事前に`allocation.force_lot`で引き当てを変えられます。保留中のロット、最低残存期限、顧客が指定したロットは、決して飛ばせません。記録`view.rotation_overrides`には、誰が、いつ、本来どのロットの番で、どのロットを取ったかが残ります。

### 8.5 全体の例：生鮮品と非生鮮品の混合店舗

コンビニエンスストアや商業施設のバックヤードでは、同じラックに食料品、乳製品、洗剤を置きます。

1. グループ：`SECO`（moisture）、`HUMEDO`（moisture）、`QUIMICO`（chemical）、`ALIMENTO`（food_safety）。
2. 割り当て：`ALIMENTO`を食料品ファミリーと乳製品分類に、`SECO`を食料品ファミリーに、`HUMEDO`を乳製品に、`QUIMICO`を洗剤ファミリーに。トマト（食料品）は`SECO`を外し、`HUMEDO`を付けます。
3. ルール：倉庫で`QUIMICO` ↔ `ALIMENTO` = `adjacent`（液だれがあるので、同じ列にも置かない）、`SECO` ↔ `HUMEDO` = `location`。
4. 棚R-01を`S:SECO, H:HUMEDO`に分けます。
5. 回転方式：倉庫ではFIFO、生鮮品の分類では最低3日のFEFO（7.2節）。

現場での結果：塩素系漂白剤を米より上の棚へ動かそうとすると、ルール名を示して拒否されます。食品のない別のラックなら通ります。

---

## 9. 独自ルール

![独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true)

どの倉庫にも、出荷時のシステムにはないルールがあります。「塩素系漂白剤は決して米より上に置かない」「チェーンXには残存期限60日以上のロットだけを送る」「規制品は2回スキャンする」。almacen-abiertoでは、これらを**プログラミングなしで追加**し、有効にする前に自分のデータで試し、以前のバージョンに戻せます。

設定を間違えても、独自ルールに**できない**こと：コアのルールを飛ばすこと、ほかの組織やほかの荷主を見たり触ったりすること、データを削除すること、棚卸や人為的ミスの訂正を妨げること、システムを止めること（コードや式はなく、サイズと時間の上限があります）。

### 9.1 独自ルール、設定、コアのルールのどれを使う？

| やりたいこと | 使うもの |
|---|---|
| すでにある値（FIFOではなくFEFO、許容差、残存日数）を、品目、分類、荷主、倉庫ごとに変える | **設定**（7節） |
| 標準的な物理的制約（温度、危険物、容量、混載、スロット、使用停止） | **ロケーション**と品目マスター：コアが検証します |
| 何を何と一緒に置くか | **保管ルール**（8節） |
| データを組み合わせた独自のもの（「顧客Xは残存60日のFEFOのみ」「20個を超える在庫調整は承認つき」「規制品は2回目のスキャン」） | **独自ルール**（この節） |
| ルールの言語では表せないもの（数える、合計する、2つの項目を比べる） | **コードによるルール**（9.11） |

### 9.2 ルールの構成要素

**いつ確認されるか（フックポイント）：**

| ポイント | コード | 確認のタイミング | できること |
|---|---|---|---|
| ロケーションへの移動 | `location.validate` | ロケーションに入るすべての移動で | ブロック、承認要求、データ入力要求、警告、許可 |
| 棚入れの提案 | `putaway.suggest` | 入庫したものの行き先を提案するとき | ゾーン、段、種類、用途、通路、ロケーションを優先または除外 |
| ピッキング時の引当順 | `allocation.order` | オーダーに在庫を引き当てるとき | 回転方式（FIFO、FEFO、LIFO）、最低日数、ロケーションの優先または除外 |
| 入庫時 | `receive.validate` | 入庫、返品、在庫移管 | ブロック、承認、データ、警告、許可 |
| ピッキング時 | `pick.validate` | ピッキングを確定するとき | 同上 |
| 梱包時 | `pack.validate` | 箱に入れる、閉じる、完了するとき | 同上 |
| 出荷時 | `ship.validate` | 積み込みやオーダーを完了・出荷するとき | 同上 |
| 在庫調整時 | `adjust.validate` | 在庫調整、状態や荷主の変更 | 同上 |
| 作業の割り当て | `task.assign` | 作業が作られるとき | 優先度、特定のロールへの限定、ゾーンへの振り分け |

**条件（「もし…」）**：各条件は項目と値を比べます。条件を*すべて*満たすか、*いずれか*を満たすかを指定します。条件がなければ、ルールは常に適用されます。使える項目（ポイントによる）：
- 品目：`item.sku`、`item.description`、`item.class`、`item.classes`（分類とその親）、`item.family`、`item.groups`、`item.temperature_class`、`item.hazard_class`、`item.controlled`、`item.lot_controlled`、`item.serial_controlled`、`item.weight_kg`、`item.volume_m3`、`item.base_uom`、`item.barcodes`、`item.codes`、そして独自の属性`item.attr.<nombre>`。
- ロット：`lot.code`、`lot.expiry_date`、`lot.days_left`、`lot.on_hold`。
- ロケーション：`location.code`、`.zone`、`.zone_kind`、`.role`、`.kind`、`.aisle`、`.level`、`.level_num`、`.temperature_class`、`.controlled`、`.hazmat_approved`、`.units`、`location.contents.skus`、`.classes`、`.owners`、`.hazard_classes`、そして同じ通路とラックで**下と上にあるもの**：`location.below.classes`、`location.above.classes`。
- 移動元（`from_location.code`、`.zone`、`.role`）、`movement.type`、`movement.status`。
- オーダー（`order.number`、`.priority`、`.customer`、`.carrier`、`.ship_date`）、作業（`task.kind`、`task.priority`）、`owner.code`、`warehouse.code`、`qty`、`time.hour`、`time.weekday`（1 月曜 … 7 日曜）、`time.date`、`actor.roles`、`actor.kind`、`command.name`、コマンドのデータ（`input.<campo>`）、ルールが求めた追加データ（`data.<nombre>`）。

**演算子**：等しい / 等しくない（`eq`、`neq`）、いずれか / いずれでもない（`in`、`not_in`）、より大きい / より小さい / 範囲内（`gt`、`gte`、`lt`、`lte`、`between`）、含む / 含まない、で始まる / で終わる、いずれかを持つ / どれも持たない（リスト用の`intersects`、`not_intersects`）、値がある / ない（`exists`、`not_exists`）、空 / 空でない。テキストは大文字と小文字を区別せずに比べます。データがない場合、「肯定」の比較は偽に、「否定」の比較は真になります。

**アクション（「そのとき…」）**：`block`、`require_approval`、`warn`、`require_field`（任意で`mustMatch`）、`allow`、`exclude_locations`、`prefer_locations`、`rotation`、`min_days_left`、`set_priority`、`assign_role`、`assign_zone`。各ポイントは、そのポイント用のアクションだけを受け付けます。メッセージには波かっこで項目を入れられます：`No cabe {item.sku} en {location.code}`。

**適用範囲**：組織全体、1つの倉庫、1つの荷主（3PLの顧客またはテナント）、1つのゾーン。**優先度**：1が最初に確認されます。**ルールの確認中にエラーが出た場合**：*無視して続ける*（履歴に残ります）か、*安全のため止める*。

### 9.3 ルールを作る手順

独自ルールのライフサイクル全体（9.3〜9.6）：

```mermaid
flowchart TD
  A(["新しいルールまたはテンプレート"]) --> B["フックポイント、もし…、そのとき…"]
  B --> C["下書きとして保存：<br/>何もしない"]
  C --> D{"項目、演算子、<br/>アクションは有効？"}
  D -->|いいえ| B
  D -->|はい| E["自分のデータでシミュレーション：9.4"]
  E --> F{"想定どおりのものに影響する？"}
  F -->|いいえ| B
  F -->|はい| G["テスト中：警告だけ、9.5"]
  G --> H{"数日間、想定外のことはない？"}
  H -->|いいえ| B
  H -->|はい| I["有効化"]
  I --> J{"ブロック、承認要求、<br/>データ入力要求をする？"}
  J -->|はい| K["別の人が有効化を承認"]
  J -->|いいえ| L(["有効"])
  K --> L
  L -.->|編集| M["メモつきの新しいバージョン"]
  L -.->|バージョンに戻す| N["rule.revert"]
  L -.->|一時停止またはアーカイブ| O["失わずにオフにする"]
```

1. **管理 → 独自ルール → 新しいルール**、または**すぐに使えるテンプレート**から1つを選びます。
2. コードと名前を入力し、**確認のタイミング**を選びます。
3. **もし…**に条件を、**そのとき…**にアクションを追加します。「JSONを見る」で、保存される内容がそのまま表示されます。
4. **下書きとして保存**（`rule.create`）。下書きは何もしません。

### 9.4 シミュレーション

1. ルールで**シミュレーション**を押します（`rule.simulate`）。エディターの内容を保存せずにシミュレーションすることもできます。
2. 何に対して試すかを選びます：最近の移動、コマンド、入庫、未処理のオーダー、未完了の作業（最大500件）。任意で**手書きのケース**も加えられます（`item.classes = QUIM`、`location.below.classes = ALIM`）。
3. 画面には、確認したレコード数、影響するレコード数、どの品目とロケーションか、引き当てでは以前どのロットが出て、ルールがあるとどのロットが出るかが表示されます。**何も保存しません**。終わるとすべて元に戻ります。

```json
POST /api/commands/rule.simulate
{ "input": { "code": "CADENA-FEFO", "sample": { "source": "open_orders", "limit": 200 } } }
```

### 9.5 実際の業務で試す

**テスト**（状態は*テスト中*）：ルールは現場で動きますが、警告するだけです：「テスト中のルールXなら、ブロックしていました：…」。数日間、**履歴 → これまでの動作**を確認してください。テスト中のルールは、決して何も止めません。

### 9.6 有効化、変更、戻す、一時停止

1. **有効にする**。ルールがブロック、承認要求、データ入力要求をする場合、別の人が有効化を承認する必要があります（設定`rules.activation_requires_approval`）。**承認**に表示されます。
2. 変更するには：**編集** → メモつきの新しいバージョン（`rule.update`）。
3. 戻すには：**履歴 → バージョン → このバージョンに戻す**（`rule.revert`）。何も削除されず、すべてのバージョンが保存されます。
4. **一時停止**は、ルールを失わずにオフにします。**アーカイブ**は取り下げます。**下書きに戻す**は、落ち着いて編集できるように下書きに戻します（`rule.set_status`）。
5. 緊急時：組織で`rules.enabled = false`にすると、すべての独自ルールがオフになります。

詳細モード：「詳細モード（JSON）」では入れ子のグループ（`{"all": [...]}`、`{"any": [...]}`、`{"not": {...}}`）を使えます。存在しない項目、その項目に使えない演算子、そのポイントで使えないアクション、存在しない項目を含むメッセージ、6階層を超える入れ子、60を超える条件、16 KBを超えるサイズは、保存時にサーバーが拒否し、何を直すべきかを示します。

### 9.7 複数のルールの組み合わせ方

```mermaid
flowchart TD
  A(["コマンドがポイントに到達"]) --> B["まずコア：<br/>そのルールは飛ばせない"]
  B --> C["優先度順に独自ルール"]
  C --> D{"どれかが許可と言っている？"}
  D -->|はい| E(["以降のルールは止まる"])
  D -->|いいえ| F{"最も厳しいものが優先"}
  F -->|ブロック| G(["実行されない"])
  F -->|承認要求| H(["承認で保留中"])
  F -->|データ入力要求| I["データ入力の画面、またはAPIで<br/>422 rule_needs_data"]
  I --> A
  F -->|警告| J(["警告つきで実行"])
  C -.->|ルールがエラー、または<br/>300 msを超える| K["onErrorに従い、<br/>無視または停止"]
```

- 優先度順に確認します（1が最初。同じ優先度ならコード順）。
- 検証では最も厳しいものが優先されます：**ブロック** > **承認要求** > **データ入力要求** > **警告**。メッセージは、その厳しさを持つ最初のルールのものです。
- **許可**は以降のルールを止めます。例外に使います（優先度10「MUESTRAS-01はすべて許可」、優先度20「割れ物は床に置かない」）。
- 棚入れと引き当てでは、除外は足し合わされ、優先は順に適用され、回転方式はそれを指定した最初のルールで決まり、最低日数は最も厳しいものが優先されます。
- 作業では、優先度、ロール、ゾーンを最初に指定したルールが優先されます。

**追加データの入力を求める**：`require_field`は、`data.<nombre>`またはコマンドの項目（`input.temperatureC`）が入力されるまでコマンドを止めます。RF端末では、求められた内容の入力画面が出ます。APIでは、応答が`422`で`error.code = "rule_needs_data"`となり、`"ruleData": {"segundo_escaneo": "..."}`を付けて再送します。**一致させる値**に`item.codes`を指定すると、2回スキャンになります。

**ルールエンジンの安全性**：閉じたカタログ（ユーザーのコードや正規表現はなし）。ルールごとに16 KB、6階層、60条件、10アクション、2,000ステップまで。ポイントごとの最大時間は`rules.eval_budget_ms`（300 ms）。コアのあとに実行されます。棚卸、訂正、取り消しは決してブロックされません。権限：`rule.create`、`rule.update`、`rule.set_status`、`rule.revert`、`rule.simulate`（管理者）。`view.rules`、`view.rule`、`view.rule_events`、`view.rule_catalog`（監督者）。

### 9.8 付属のテンプレート

画面から、または`rule.create_from_template`で作成します（下書きとして作られます）。

| テンプレート（`template`） | ポイント | パラメーター | 業種 |
|---|---|---|---|
| `quimicos_sobre_alimentos` | 移動 | `chemicalClass`, `foodClass` | 混合店舗、食料品 |
| `no_mezclar_clases` | 移動 | `classA`, `classB` | 食品、商業施設 |
| `fragil_no_en_piso` | 移動 | `attribute`, `floorLevel` | EC、ガラス製品 |
| `cliente_fefo_dias` | 引き当て | `customerCode`, `minDays` | 食品、薬局 |
| `ajuste_mayor_supervisor` | 在庫調整時 | `units` | すべて |
| `ajustes_fuera_de_horario` | 在庫調整時 | `fromHour`, `toHour` | すべて |
| `controlado_doble_escaneo` | ピッキング時 | — | 薬局 |
| `temperatura_al_recibir` | 入庫時 | — | 食品、薬局 |
| `pesado_niveles_bajos` | 棚入れ | `weightKg`, `lowLevels`, `highLevels` | 自動車部品、飲料 |
| `cliente_urgente` | 作業 | `customerCode`, `priority` | EC向け3PL |
| `controlado_solo_rol` | 作業 | `role` | 薬局 |

```json
{ "template": "cliente_fefo_dias", "code": "CADENA-FEFO",
  "params": { "customerCode": "CADENA1", "minDays": 60 },
  "scope": { "kind": "warehouse", "code": "ALI" } }
```

### 9.9 例：混合店舗（化学品は決して食品の上に置かない）

分類`ALIM`（親）と、その子の`ALIM-SEC`と`ALIM-HUM`。`QUIM`（1 Lの塩素系漂白剤、脱脂洗剤）。テンプレート**食品の上に化学品を置かない**：

```json
{
  "when": { "any": [
    { "all": [ { "field": "item.classes", "op": "contains", "value": "QUIM" },
               { "any": [ { "field": "location.below.classes", "op": "intersects", "value": ["ALIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["ALIM"] } ] } ] },
    { "all": [ { "field": "item.classes", "op": "contains", "value": "ALIM" },
               { "any": [ { "field": "location.above.classes", "op": "intersects", "value": ["QUIM"] },
                          { "field": "location.contents.classes", "op": "intersects", "value": ["QUIM"] } ] } ] }
  ] },
  "then": [ { "action": "block", "message": "Químicos y alimentos no van juntos ni con químicos arriba de alimentos: {item.sku} no puede ir a {location.code}." } ]
}
```

A-01-01-01に米があるときに漂白剤をA-01-02-01（2段目）へ動かそうとすると、拒否されます。`ALIM-SEC`は`ALIM`の子なので、すべての下位分類が対象になります。

### 9.10 例：EC向け3PL（1顧客だけのルール）

1. **割れ物は床の段に置かない**。品目の属性`fragil`を使います。
   ```json
   { "when": { "all": [ { "field": "item.attr.fragil", "op": "eq", "value": true },
                        { "field": "location.role", "op": "in", "value": ["storage", "pick"] },
                        { "any": [ { "field": "location.level_num", "op": "lte", "value": 1 },
                                   { "field": "location.kind", "op": "eq", "value": "floor" } ] } ] },
     "then": [ { "action": "block", "message": "{item.sku} es frágil y {location.code} está a nivel de piso. Súbelo a un nivel más alto." } ] }
   ```
2. **緊急の顧客の作業を優先**（優先度5）。
3. **適用範囲：1つの荷主**のルール：「店舗Xの箱にはギフトカードを入れる」 → ポイント*梱包時*、条件`command.name eq pack.close`、アクション`require_field` `data.tarjeta_regalo`。影響するのはその荷主だけです。

薬局、コールドチェーン、アパレル、自動車部品の例は、それぞれのマニュアルにあります。

### 9.11 コードによるルール（プログラマー向け）

ルールの言語で足りない場合は、ローカル層にTypeScriptで書きます。同じフックポイント、同じアクション、同じ保護が使えます（返す値は検証され、エラーを投げると`onError`が適用され、コアのあとに実行されます）。

```ts
// apps/server/src/local/ejemplo-regla.ts（抜粋）
registerCodeRule({
  code: 'local.max_skus_surtido',
  name: 'Máximo 2 artículos distintos por ubicación de surtido',
  hook: 'location.validate',
  priority: 50,
  onError: 'ignore',
  async evaluate({ get }) {
    if ((await get('location.role')) !== 'pick') return null;
    const sku = (await get('item.sku')) as string;
    const skus = (await get('location.contents.skus')) as string[];
    if (skus.includes(sku) || skus.length < 2) return null;
    return [{ action: 'block', message: `La ubicación ya tiene ${skus.length} artículos distintos.` }];
  },
});
```

1. `src/local/ejemplo-regla.ts`をコピーして書き換えます。
2. `src/local/index.ts`の`loadLocalModules()`に追加します。
3. `test/reglas-propias.test.ts`（「regla en código」）と同じようにテストします。
4. 画面には「コードで定義」のルール（閲覧のみ）として表示されます。

保管ルールには、さらに`registerDestinationRule`、`registerPutawayRanker`、`registerAllocationOrder`があります（`docs/procesos/reglas-almacenaje.md`と[`docs/manual-tecnico.md`](../../manual-tecnico.md)を参照）。

---

## 10. カスタム項目

```mermaid
flowchart LR
  A(["項目を定義：<br/>エンティティ、コード、型"]) --> B["試し実行"]
  B --> C["項目を保存"]
  C --> D["入力フォーム、データ移行、<br/>レポートに表示"]
  D --> E{"値は有効？"}
  E -->|必須が空、または<br/>リストにない値| F["拒否"]
  E -->|はい| G(["保存"])
  C -.->|すでに値がある| H["型は変えられない。<br/>アーカイブで非表示"]
```

![カスタム項目](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/campos.png?raw=true)

業務に必要なのにシステムにないデータを追加します。ほかのデータと同じように検証されます。

1. **管理 → カスタム項目 → 項目を定義**（`custom_field.define`）。
2. エンティティを選びます：品目、ロケーション、荷主、取引先、出荷オーダー、オーダーの明細、ASNまたは発注書、入庫、LPN。
3. コード（小文字、数字、アンダースコア。英字で始める）、ラベル、型（最大長つきの`text`、最小と最大つきの`number`、`date`、値の一覧つきの`list`、`boolean`）、必須かどうか、ヘルプを指定します。
4. **試し実行**し、次に**項目を保存**します。

使い方：
- 入力フォーム（`item.create`、`location.update`、`order.create`…）に自動で表示されます。APIでは：`customFields: {"registro_sanitario": "123M2009 SSA"}`。必須項目の入力漏れや、リストにない値は拒否されます。
- 専用の画面がないレコード（LPN、オーダーの明細）：**記録の値を入力・訂正**（`custom_field.set_values`）。
- データ移行：項目ごとに1列、`customFields.<codigo>`（オーダーとASNでは`lines.customFields.<codigo>`）。
- カスタムレポート：各項目が、フィルターつきの1列になります。
- コードによるルール：SQLでは`wms.custom_values('item', item_id)`、サーバーでは`getCustomValues()`。

注意：新しく必須にした項目は、その時点以降に作るものにだけ求められます。値のある項目の型は変えられず、使われているリストの値も外せません。アーカイブ（`custom_field.archive`）は項目を非表示にし、値は残します。定義は管理者が、値の入力は監督者が行います。

| 業種 | エンティティ | 項目 | 型 |
|---|---|---|---|
| 薬局 | 品目 | `registro_sanitario` | テキスト、必須 |
| 食品 | ロケーション | `humedad`（乾燥 / 湿潤 / 冷蔵） | リスト |
| 自動車部品 | 品目 | `numero_parte_fabricante` | テキスト |
| 混合店舗 | 品目 | `temporada`（通年 / クリスマス / 新学期） | リスト |
| EC向け3PL | 出荷オーダー | `centro_costos` | テキスト、必須 |
| すべて | 入庫 | トラックの`placas` | テキスト |
| すべて | LPN | `tipo_tarima`（アメリカ型48 × 40 / ユーロ1.20 × 0.80） | リスト |

---

## 11. カスタムレポート

```mermaid
flowchart LR
  A(["新しいレポート"]) --> B["データ元"]
  B --> C["列、フィルター、グループ化、並べ替え"]
  C --> D["プレビュー"]
  D --> E{"50,000行または<br/>15秒を超える？"}
  E -->|はい| F["フィルターを追加"]
  F --> C
  E -->|いいえ| G["保存してロールと共有"]
  G --> H(["ExcelまたはCSVをダウンロード"])
```

![カスタムレポート](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reportes.png?raw=true)

1. **管理 → カスタムレポート → 新しいレポート**。
2. データ元：在庫、在庫移動記録、出荷オーダー、オーダーの明細、作業、入庫、棚卸、3PL請求。
3. 列（カスタム項目を含む）、**フィルター**（等しい、含む、で始まる、より大きい/小さい、範囲内、いずれか、空）、**グループ化と集計**（件数、合計、平均、最小、最大）、並べ替え。
4. **プレビュー**し、名前とロールを指定して**保存して共有**（`report.save`）。
5. **Excelをダウンロード**（「データ」シートと、使ったフィルターを載せた「レポート」シート）または**CSVをダウンロード**。

例（食品）：データ元は在庫。列はロケーション、SKU、ロット、期限、期限までの日数、数量。フィルターは「期限までの日数が30以下」。期限で並べ替え。「期限が近いもの」として保存し、監督者と共有します。

セキュリティ：SQLは書きません。各自は自分の倉庫と荷主のものだけを見られます。行数の上限は`report.max_rows`（50,000）、時間の上限は`report.timeout_seconds`（15秒）。CSVは数式の埋め込みから守られています。作成には`report.save`、共有されたレポートの実行には`report.run`が必要です。

---

## 12. 外観、テーマ、RF画面

![外観](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

### 12.1 見た目のテーマ

```mermaid
flowchart LR
  A(["カスタマイズ"]) --> B["適用先：組織<br/>または1つの倉庫"]
  B --> C["用意されたテーマ、ブランド、色、<br/>文字、表示密度"]
  C --> D["すぐにプレビュー"]
  D --> E{"コントラストは4.5:1以上？"}
  E -->|いいえ| F["保存できない：<br/>どの色かを表示"]
  F --> C
  E -->|はい| G(["外観を保存"])
  C -.->|SVGまたは150 KBを超えるロゴ| X["拒否"]
```

1. **管理 → カスタマイズ**。**適用先**で「組織全体」または「倉庫Xだけ」を選びます（倉庫ごとに見た目を変えられます）。
2. **用意されたテーマ**：グラファイト、森、海、砂、夜と、業種別の薬局、氷河、ランウェイ、整備工場、建設現場、市場。
3. **ブランド**：表示する名前とロゴ（150 KBまでのPNG、JPEG、WebP。SVGはコードを含められるため受け付けません）。
4. **色**（メイン、アクセント、サイドメニュー、背景、カード、文字）、**文字と形**（フォント、文字サイズ0.85×〜1.6×、角の丸み）、**表示密度**（タッチ画面と手袋向けのゆったり、またはコンパクト）。
5. **プレビュー**はすぐに変わります。**外観を保存**で`ui.theme`の設定を保存します。読みにくい色がある（コントラストが4.5:1未満、WCAG AA）と、ボタンが無効になり、どの色かを示します。

業種別のテーマは、それぞれのマニュアルで見られます：[薬局](farmacia.md)、[コールドチェーン](frio.md)、[アパレル](moda.md)、[自動車部品](refacciones.md)。

**テーマのパッケージ（.jsonファイル）：** 同じページの**テーマのパッケージ**で、デザイナーやAIが作ったファイルを読み込み、確認し（コントラスト、フォーカス、ハンディターミナルのサイズ、警告）、**この端末だけで試す**または**パッケージを全員用に保存**（設定`ui.theme_package`）を選べます。作り方と変えられる範囲：[テーマのマニュアル](../temas.md)。

### 12.2 フローを壊さずにRF画面を変える

```mermaid
flowchart LR
  A(["RF画面"]) --> B["並べ替え、文言、デフォルト値、<br/>非表示、追加項目"]
  B --> C["チェック"]
  C --> D{"値のない必須データを隠す、<br/>または項目をでっち上げる？"}
  D -->|はい| E["理由つきで拒否"]
  E --> B
  D -->|いいえ| F(["保存：ハンディターミナルが使う"])
```

同じページの**RF画面**（`ui.rf_variants`、組織または倉庫ごと）：手順の並べ替え、文言の変更、デフォルト値の設定、任意の手順の非表示、スキャンの必須化ができます。**保存**の前に**チェック**します。デフォルト値のない必須データを隠すバリエーションや、存在しない項目を作るバリエーションは拒否されます。

```json
[ { "flow": "pick", "title": "Surtir (solo escaneo)", "requireScan": true,
    "steps": [ { "field": "sku" }, { "field": "locationCode" }, { "field": "lotCode", "hidden": true } ] } ]
```

バリエーションでは、任意の手順を**追加項目**の後ろに回したり（`"extra": true`）、通常の流れに戻したり（`"extra": false`）できます。また、終了時にハンディターミナルが表示するメッセージ（`"done"`）も変えられます。入力した値は`{campo}`、作業の値は`{task.campo}`、サーバーが返した値は`{result.campo}`で入れられ、`[ ]`で囲んだ部分はデータがなければ省略されます。必須データを**追加項目**の後ろに回すことはできません。

```json
[ { "flow": "move", "done": "Listo: {qty} de {sku} a {toLocationCode}.",
    "steps": [ { "field": "lotCode", "extra": true } ] } ]
```

### 12.3 ハンディターミナルの省略設定（画面とキー操作を減らす）

```mermaid
flowchart LR
  A(["フローの手順"]) --> B{"省略設定で飛ばせる？"}
  B -->|品目に関係ない、数量1、<br/>選択肢が1つ、GS1| C["自動で回答"]
  B -->|いいえ| D["質問する"]
  C --> E(["サーバーは同じように検証"])
  D --> E
  A -.->|通信なし| F["すべての手順を質問"]
```

`ui.rf_speed`（組織または倉庫ごと、フローごと）で、自動で飛ばす手順を決めます。どれも検証は省きません。サーバーはすべてを同じように確認します。各フローの画面数とキー操作数を、省略設定の前と後で比べた表は、ユーザーマニュアル（6.3節）にあります。

| 省略設定 | 内容 | 出荷時 |
|---|---|---|
| `skipIrrelevant` | ロット、期限、シリアル、実重量、温度は、品目がそれを管理する場合だけ。ピッキングでは、作業にロットがある場合だけロットを聞きます。ロケーション変更の理由は、別のロケーションをスキャンした場合だけ。検査では、判定が一部合格の場合だけ数量を聞きます。 | オン |
| `extrasOnDemand` | 例外のデータ（破損、単位、入庫時のLPN、メモ、状態）を**追加項目**ボタンの後ろに置きます。 | オン |
| `gs1` | GS1-128ラベルの1回のスキャンで、品目、ロット、期限、シリアル、数量（SSCCはLPNとして）を埋めます。 | オン |
| `qtyOneAuto` | 作業が1個を求める場合、品目のスキャンだけで済みます。 | オン |
| `skipPrefilledQty` | 作業の数量を画面なしで受け入れます。一部だけの場合は**追加項目**から。 | オフ。棚入れではオン |
| `autoSingleChoice` | 選択肢が1つしかない選択は自動で回答します（確認は決して自動にしません）。 | オン |
| `chainNextTask` | 作業が終わると、ルートの次の作業を受け持った状態になります。 | オン |

```json
{ "chainNextTask": true,
  "flows": { "pick": { "qtyOneAuto": false }, "putaway": { "skipPrefilledQty": false } } }
```

例：1個ずつ確認する薬局では、ピッキングの`qtyOneAuto`をオフにします。作業の順番を各自が選ぶ業務なら、`chainNextTask`をオフにします。通信がないと、ハンディターミナルは品目が何を管理しているかを問い合わせられないため、すべての手順を質問します。

### 12.4 通信のない端末

```mermaid
flowchart LR
  A(["電波が切れる"]) --> B["フローと作業のローカルコピー"]
  B --> C["入力した内容は冪等キーつきで<br/>キューに残る"]
  C --> D["通信が戻ると自動で送信"]
  D --> E{"別の人がその作業を受け持った？"}
  E -->|いいえ| F(["1回だけ適用"])
  E -->|はい| G(["競合：監督者と確認"])
```

端末（PWA）は、フローと割り当てられた作業のコピーを保存しています。電波が切れても作業者は続けられます。入力した内容は、冪等キーとともに端末のキュー（**アカウント → 未送信**）に残り、通信が戻ると重複なしに自動で送信されます。別の人が同じ作業を受け持っていた場合は「同期の競合。」と表示され、在庫は動かず、監督者と確認するために未送信に残ります。

### 12.5 フローデザイナー：ハンディターミナルのフローを見て変える

メニューの**フローデザイナー**（閲覧は権限`view.flows`、下書きの保存は`flow.edit`、公開は`flow.publish`）では、ハンディターミナルの各フローを図で見られます。上から下へ、開始、各画面、送られるコマンド、緑のお知らせが並びます。各画面の下には、飛ばせるかどうか、条件があるときだけ出るかどうか、**追加項目**の後ろにあるかどうか、作業と照合するかどうかが表示されます。図は、ハンディターミナルを動かしているのと同じエンジンから作られます。見えているとおりのことが現場で起こります。

```mermaid
flowchart TD
  A(["フローデザイナー"]) --> B["フローとレベルを選ぶ：<br/>組織または倉庫"]
  B --> C["手順を追加、削除、移動、設定"]
  C --> D["編集中に自動で確認<br/>（flow.validate）"]
  D --> E{"エラーがある？"}
  E -->|はい| F["理由つきで<br/>その手順に表示"]
  F --> C
  E -->|いいえ| G["テストデータで試し実行<br/>（何も保存しない）"]
  G --> H["下書きを保存<br/>（ハンディターミナルは変わらない）"]
  H --> I{"警告がある？"}
  I -->|はい| J["警告を確認した"]
  I -->|いいえ| K
  J --> K{"設定で承認が必要？"}
  K -->|はい| L["承認で<br/>別の人が承認"]
  K -->|いいえ| M
  L --> M(["公開：ハンディターミナルが使い、<br/>ドキュメントも作り直される"])
  M -.->|うまくいかなかった| N(["バージョン → このバージョンに戻す<br/>または標準に戻す"])
```

図の各手順でできること：

- 2つの手順の間で**手順を追加**：コマンドの項目（一覧に必須項目が示されます）、作業者が見る文言、種類（スキャン、数値、テキスト、日付、選択）を選びます。
- **上へ**と**下へ**で手順を移動します（ドラッグでも可）。キーボードでは、Tabでボタンまで移動してEnter。スクリーンリーダーが新しい位置を読み上げます。
- **設定する**：飛ばせるかどうか、提案値、いつ質問するか（例：「品目がロット管理の場合」「破損数が0より大きい場合」）、作業との照合や作業からの提案、**追加項目**の後ろに置くか、2回入力、**ハンディでの入力チェック**（正規表現による形式、最小、最大、最大長、満たさないときのメッセージ）。
- **削除**。
- 上部：ハンディターミナルでの名前、アイコン、**最後に呼ぶコマンド**（ハンディターミナルから使えるものとして登録されているものの中から）、終了時のメッセージ、スキャンの必須化、フローの非表示、このフローが使う**独自ルール**。

保存の前に確認すること（問題ごとに、どの手順かが示されます）：

| 確認 | 止められるものの例 | レベル |
|---|---|---|
| コマンドが求める項目は、すべて入力されるか値がある | 移動から「行き先のロケーションをスキャン」を削除する | エラー |
| コマンドが各項目を知っている | 移動に「carrito」という手順を入れる | エラー |
| 型と値がコマンドの確認と合っている | 数量をテキストにする。積載ありか空車しか受け付けないところに「medio」という選択肢を入れる。無効な提案値 | エラー |
| たどり着けない手順や出口のない循環がない | 「破損数 > 0」に依存する手順を、破損数の入力より前に置く | エラー |
| 物理的な確認であるスキャン | ピッキングの「ロケーションをスキャン」にデフォルト値を入れる | エラー。ただし、理由を付けて**外したスキャン**に記録した場合を除く |
| 手順の数 | 移動に必須の手順を1つ足すと、画面が4から5に増える | 警告 |
| 組み込まれた独自ルール | 移動のフローに「ピッキング時」のルール。一時停止中のルール | エラーまたは警告 |
| 衝突 | 倉庫に同じ名前の別のフローがある。編集中に誰かが別のバージョンを保存した。同じフローにカスタマイズのバリエーションがある。独自のデザインを持つ倉庫がある | エラーまたは警告 |

**試し実行**：作業者が入力する内容を書いて**試し実行**を押します。表示される画面（自動で回答されるもの、飛ばされるもの）と、コマンドを送ったときのサーバーの応答が、何も保存せずに表示されます（`flow.rehearse`はバスの`dryRun`による試し実行を使います）。作業を伴うフローではテスト用の作業のidを、入庫では処理中の入庫のidを入れます。

**バージョン**：保存するたびに新しいバージョンになり、何も削除されません。公開すると、以前のバージョンは取り下げられます。**このバージョンに戻す**は古いバージョンをもう一度公開し（履歴が順に読めるよう、新しいバージョンとして）、**標準に戻す**は公開中のものを取り下げます。倉庫向けに公開したものは組織のものより優先され、組織のものは標準より優先されます。そのフローにカスタマイズのバリエーション（12.2）があった場合、公開されたデザインがある間は適用されません。

公開や巻き戻しを別の人に承認してもらいたい場合は、`flows.publish_requires_approval`の設定を有効にします（6節）。

**ステップごとのガイド**：技術者でない方向けです。簡単な質問に答える4つのステップ（どのフローか、何をしたいか、詳細、確認）で進みます。作ったものは下書きとして保存され、エディターから公開します。

**ドキュメント**：**ドキュメント**タブで、現在使われているフローのページ（画面、メモ、Mermaidの図）が得られます。公開すると自動で作られます。社内マニュアルにコピーしてください。標準のフローは、同じエンジンで作った[フローのリファレンス](../../../referencia/flujos-rf.md)にあります。

新しいフロー（例：「隔離へ移動」）は、ガイドの「これをもとに新しいフローを作る」で作ります。idは`x_`で始まり、もとにしたフローの作業と前の手順を引き継ぎます。

各機能（一覧、図、追加、移動、確認、下書き、公開、バージョンと巻き戻し、マクロ、文言、システムのプロセス）のスクリーンショット、誰が何をできるか、よい進め方をまとめたガイド：[デザイナーのマニュアル](../disenador.md)。

### 12.6 画面からのコマンド：マクロと文言

同じデザイナーで：

- **複合コマンド（マクロ）**：既存のコマンドを、順に、1つの操作としてつなげます（どこかの手順が失敗しても、中途半端な状態は残りません）。各手順のデータは、固定値、実行時に尋ねる値、前の手順が返した値のどれかです。フローと同じように確認、保存、公開、巻き戻しができ（`macro.validate`、`macro.save_draft`、`macro.publish`、`macro.rollback`）、`macro.run`で実行します（試し実行あり）。削除、アーカイブ、在庫調整をするコマンド、承認が必要なコマンド（マクロの中ではその承認が飛ばされてしまうため）、管理やセキュリティのコマンドは使えません。マクロを実行する人には、マクロが呼ぶ各コマンドの権限が必要です。
- **コマンドの文言**：アプリに表示されるラベル、説明、ヘルプ（テキストのみ。HTMLやリンクは不可）を`command_text.publish`で変え、`command_text.rollback`で戻します。コマンドの動作は変わりません。
- **ロールごとの各コマンドの権限**：これはすでに**ロールと権限**で変えられます（5.1節）。

```mermaid
flowchart LR
  A(["マクロ"]) --> B["手順1：固定値または入力値を<br/>使う既存のコマンド"]
  B --> C["手順2：手順1が返した値を使う"]
  C --> D{"どれかの手順が失敗？"}
  D -->|はい| E(["中途半端な状態は残らない"])
  D -->|いいえ| F(["完了、監査ログに記録"])
```

### 12.7 画面で変えられるもの、ファイルでしか変えられないもの

| 対象 | 画面から | ファイル（コード）からのみ |
|---|---|---|
| ハンディターミナルのフローの手順、順序、文言、提案値、条件、入力チェック | フローデザイナー（とカスタマイズのバリエーション） | — |
| フローが呼ぶコマンド | デザイナーで、登録済みのものから | 新しいコマンド |
| ハンディターミナルの省略設定 | 設定（`ui.rf_speed`） | — |
| コードなしの業務ルール | 独自ルール | 独自の計算が必要なルール（9.11節） |
| テーブルの列、フィルター、並べ替え | 保存したビュー（個人用とロール用） | — |
| カスタム項目 | カスタム項目 | — |
| コマンドの表示ラベルと説明 | デザイナー → コマンドの文言 | — |
| 既存のコマンドをつなげる | デザイナー → 複合コマンド | 新しいロジック、計算、条件、繰り返し |
| ロールごとの権限 | ロールと権限 | — |
| テーマと外観 | カスタマイズ → 外観とテーマのパッケージ | 新しいコンポーネント |
| コマンドのロジック（何を検証し、何を動かすか） | — | `local`層（`apps/server/src/local/`）または新しいモジュール。技術マニュアルの3.3と17を参照 |

画面からコードが実行されることは決してありません。保存されるのはすべてデータで、サーバーが既存のコマンドに照らして検証します。

### 12.8 変更を入れるときのよい進め方

```mermaid
flowchart LR
  A(["変更"]) --> B["testまたはdevで：<br/>下書きと試し実行"]
  B --> C["試験運用の倉庫に公開"]
  C --> D["現場で1シフト"]
  D --> E{"うまくいった？"}
  E -->|いいえ| F["巻き戻す"]
  E -->|はい| G["組織全体に公開するか、<br/>パッケージを本番へ"]
```

- **まず本番以外で試します。** テスト環境で設計と試し実行をします。公開したデザインは、設定パッケージ（`disenos`の部分。[環境のマニュアル](../ambientes.md)を参照）に含まれて移ります。
- **変更は1つずつ**、理由を書いたメモを付けます（バージョンに表示されます）。
- **1つの倉庫から始め**、現場でうまくいってから組織全体に公開します。
- **物理的なスキャンは外さない**でください。正しさを確かめる別の方法がある場合は別です。外した場合、その理由は監査ログに残ります。
- **手順の数に気を付けます**：画面が1つ増えるごとに、すべての作業でその分の手間がかかります。まれなデータは**追加項目**の後ろに置くほうがよいでしょう。
- **名前**：新しいフローは`x_` + 内容を小文字で（`x_recibir_frio`、`x_mover_a_cuarentena`）。マクロは動詞と目的語で（`recibir_y_acomodar`）。コマンドの文言は動詞で始めます（「Mover piezas」「Reportar faltante」）。新しい名前に、既存のフローの名前を再利用しないでください。コードのコマンドは英語で`modulo.accion`の形にします（技術マニュアル17.1）。
- 複数の人が設計する場合は、**承認を有効に**します（`flows.publish_requires_approval`）。

---

## 13. 外部連携とデータ移行

![データ移行](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/migracion.png?raw=true)

### 13.1 ファイルによるデータ移行

```mermaid
flowchart TD
  A(["データ移行：手順を選ぶ"]) --> B["テンプレートをダウンロード"]
  B --> C["ファイルをアップロード"]
  C --> D{"知っている列？"}
  D -->|いいえ| E["拒否、または<br/>列の対応づけを保存"]
  E --> C
  D -->|はい| F["バッチを作成してチェック：<br/>各行を試し実行"]
  F --> G{"エラーの行がある？"}
  G -->|はい| H["ファイルを修正"]
  H --> C
  G -->|いいえ| I["適用"]
  I --> J{"初期在庫？"}
  J -->|はい| K["別の人が承認"]
  J -->|いいえ| L(["適用済み"])
  K --> L
  L -.->|元に戻す（承認つき）| M(["逆の移動。読み込んだものを<br/>アーカイブ・キャンセル"])
```

**データ → データ移行**。順序：倉庫 → 荷主 → 取引先 → 分類 → ゾーン → ロケーション → 品目 → 補充ルール → 初期在庫 → ASN → 出荷オーダー（`view.import_plan`）。

1. その手順のExcelまたはCSVのテンプレートをダウンロードします（コマンドの検証と同じスキーマから作られるので、ずれません）。
2. ファイルをアップロードします。知らない列は拒否されます。ファイルの見出しが違う場合は、`import.column_map_save`で対応づけを保存して再利用します。
3. **バッチを作成してチェック**（`import.create`）：各行を試し実行します。
4. **適用**（`import.apply`）。初期在庫は別の人が承認します。
5. **元に戻す**（`import.revert`、承認つき）：逆の移動で在庫を戻し、品目とロケーションをアーカイブし、オーダーをキャンセルします。

詳細：[`docs/migracion.md`](../../migracion.md)。

### 13.2 外部システム

```mermaid
flowchart TD
  A(["endpoint.create：署名と<br/>シークレットの変数名"]) --> B["mapping.publishとmapping.test"]
  B --> C["webhook.subscribe"]
  C --> D(["メッセージが届く"])
  D --> E{"署名は有効で、新しいメッセージ？"}
  E -->|いいえ| F["拒否、または<br/>最初の結果を返す"]
  E -->|はい| G{"マッピングとマスターデータがある？"}
  G -->|いいえ| H["確認が必要"]
  H --> I["マッピングを直すか登録して<br/>再処理"]
  I --> G
  G -->|はい| J(["コマンドを実行"])
```

![外部連携](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/integraciones.png?raw=true)

1. `endpoint.create`：コード、名前、署名を必須にするか、シークレットを置く**環境変数の名前**（`secretEnv`。シークレット自体は決してデータベースにもリポジトリにも置きません）、APIキー、EDIの場合はX12のID。
2. `mapping.publish`：メッセージの種類ごとに、どのコマンドに変換するか（バージョン管理つき）。`mapping.test`で例を使って試します。すぐに使えるEDI：`mapping.install_x12_defaults`（940 出荷オーダー、943 入荷予定）。
3. `webhook.subscribe`：各イベントをどこへ、JSONまたはX12（944、945、856、846）で通知するか。
4. **データ → 外部連携**に、各メッセージの状態と、それが生成したコマンドが表示されます。失敗したものは、マッピングを直すか品目を登録したあとで再処理します（`integration.reprocess`）。

詳細：[`docs/integraciones.md`](../../integraciones.md)。

### 13.3 外部機器：登録、テスト、トークンの再発行

```mermaid
flowchart TD
  A(["device.register：倉庫、コード、<br/>種類、プロトコル"]) --> B{"設定にパスワードや<br/>キーが入っている？"}
  B -->|はい| X["拒否：ゲートウェイに置く"]
  B -->|いいえ| C["aad_トークンは1回だけ：<br/>ゲートウェイか機器にコピー"]
  C --> D["テスト：最大10秒"]
  D --> E{"結果"}
  E -->|応答した| F(["接続済み"])
  E -->|受け取らなかった| G["ゲートウェイの電源と<br/>トークンを確認"]
  E -->|機器が理由を返した| H["対処：たとえば<br/>ラベルなし"]
  G --> D
  H --> D
  F -.->|トークンを見られた、ゲートウェイの交換| I["トークンを再発行、猶予あり・なし"]
  F -.->|ソーター、ロボット、確認の遅れ| J["例外：対処して完了"]
  F -.->|廃止| K(["アーカイブ：トークンは無効、<br/>指示はキャンセル"])
```

**機器**とは、アプリの外からWMSにつながるものです。固定式やリング型のスキャナー、ラベルプリンター、はかり、RFIDリーダー、コンベヤーやソーター、音声システム、ライトモジュール（デジタルピッキング）、ロボットのフリートなどです。登録は管理者が行います（権限`device.manage`）。監督者は機器を見て、その例外に対処できます（`device.view`、`device.resolve`）。

**機器の登録**（`device.register`）：

1. **倉庫**、短い**コード**（例：`BAS-EMP-01`）、現場の人がわかる名前（「梱包台1のはかり」）を決めます。
2. **種類**（スキャナー、プリンター、はかり、RFID、コンベヤー、ソーター、音声、ライト、ロボット、その他）と**接続方法**（プロトコル：TCP、シリアル、MQTT、OPC UA、Modbus TCP、HTTP、VDA 5050…）を選びます。プロトコルがわからなければ、機器の販売元かゲートウェイの技術者に聞いてください。
3. 設定：シークレットではない接続データだけ（IP、ポート、レーン、モード）。パスワードやキーは**決して**入れないでください。システムが拒否します。それらはゲートウェイの環境変数に置きます。
4. 任意：**担当の作業者**（リング型スキャナーや作業台のはかりは、読み取った内容をその人のハンディターミナルに送ります）、**作業台**（機器がある場所のロケーション。例：`PACK-01`）、**ゲートウェイ**（1つのトークンで複数の機器をつなぐゲートウェイを使う場合）。
5. 保存すると、機器の**トークン**（`aad_`で始まる）が表示されます。**表示は1回だけ**なので、その場でゲートウェイか機器にコピーしてください。なくすと復元できないので、再発行します。

**テスト。** 機器の画面の**テスト**ボタン（とガイドの手順5）は、テスト用の指示（`device.test`）を送り、最大10秒応答を待ちます。「機器が応答しました：接続されています」と表示されるか、指示を受け取らなかった（ゲートウェイの電源が入っていて、トークンが正しいか確認してください）、受け取ったが応答しなかった、または機器が返した理由（たとえばプリンターの「ラベルなし」）が示されます。プリンターのテストは状態を問い合わせるだけで、印刷はしません。

**トークンの再発行**（`device.rotate_token`）：ゲートウェイを替えたとき、誰かがトークンを見たとき、または定期的に（おすすめ：6か月ごと）。`graceMinutes: 0`では古いトークンがすぐに使えなくなります。たとえば`graceMinutes: 30`なら、業務を止めずに切り替えられるよう、古いトークンが30分間使えます。新しいトークンも、表示は1回だけです。

**場所ごとにどの機器を使うか**（多階層の設定、7節）：

| 設定 | 用途 | 設定する場所 |
|---|---|---|
| `devices.print_on_pack_close`と`devices.label_printer` | 箱を閉じたときにラベルを印刷するか、どのプリンターで印刷するか | 倉庫、ゾーン、作業台（ロケーション）、荷主 |
| `devices.sorter`と`devices.sorter_lanes` | 出荷用ソーターと、運送会社ごとのレーン（`{"DHL": "3", "*": "9"}`。レーンがなければ`EXC`へ） | 倉庫またはゾーン |
| `devices.light_module` | ピッキングのリリース時に点灯するライト | ゾーンまたはロケーション |
| `devices.robot_fleet` | そのゾーンから出る補充、棚入れ、移動を行うロボット | 倉庫またはゾーン |
| `devices.ack_timeout_seconds` | 機器が指示を確認するまで待つ時間（デフォルト120秒） | 組織または倉庫 |

**例外。** ソーターが箱を振り分けられなかった、ロボットがエラーを報告した、機器が時間内に指示を確認しなかった、といった場合は、`view.device_exceptions`に例外が表示されます（Webhookで知らせる`device.alert`イベントも出ます）。対処し、何をしたかを書いて完了にします（`device.exception_resolve`）。

**動作の記録。** `view.device_activity`には、受け取った各イベントと各指示（キュー待ち、送信済み、確認済み、期限切れ）が結果とともに表示されます。追記のみで、誰も変更も削除もできません。

**廃止**（`device.archive`、理由つき）：トークンはすぐに使えなくなり、未処理の指示はキャンセルされます。何も削除されません。

**パレットのRFIDタグ。** RFIDゲートでパレット全体を認識させるには、`lpn.epc_set`でそのEPCをLPNに書き込みます。SGTIN-96タグの付いた品目は、そのGTIN（品目のバーコードと同じ）で自動的に認識されます。

### 13.4 画面からの外部機器（スキャナー、プリンター、はかり、RFID、コンベヤー、音声、ライト、ロボット）

```mermaid
flowchart LR
  A(["データ → 機器 → 機器を接続"]) --> B{"接続方法は？"}
  B -->|キーボード、USB、リング型| C["ハンディターミナルのブラウザーで、<br/>何もインストールせずに"]
  B -->|プリンター、ネットワークのはかり、<br/>RFID、コンベヤー、音声、ロボット| D["ガイド：登録して<br/>gateway.yamlを用意"]
  B -->|他社のシステム| E["トークンを使う機器API"]
  D --> F["テスト"]
  E --> F
  F --> G(["状態：接続済み、<br/>信号なし、アーカイブ済み"])
```

**データ → 機器**（照会`view.devices`）。各操作の内容は13.3にあります。ここでは、画面のどこにあるかを示します。

- **機器を接続**は、技術者でない方向けの5ステップのガイドを開きます：何の機器か、接続方法（プロトコルを選ぶ簡単な質問）、最低限のデータ、登録（トークンは1回だけ表示され、ゲートウェイを使う機器なら、コピーしてすぐ使える`gateway.yaml`のブロックも表示されます）、テスト。うまくいかないときの確認点まで含めた完全なガイドは[機器を接続する](../equipos/conectar-un-equipo.md)にあります。キーボードとして動くスキャナー、USB（WebHID）やリング型（Web Bluetooth）のスキャナー、USBのはかり（WebSerial）は、ハンディターミナルやパソコンのブラウザーで、何もインストールせずにつなげます。そのほかはゲートウェイ（[機器のマニュアル](../equipos/README.md)）を通すか、他社のシステムならトークンを使って機器APIを通します。
- 一覧には、各機器の**状態**（直近2分以内に信号を送っていれば*接続済み*、*信号なし*、*ブラウザーで接続*、*アーカイブ済み*）と最後の信号が表示されます。**開く**で詳細が開き、**テスト**、**トークンを再発行**、**アーカイブ**と、**最近の動作**（`view.device_activity`）があります。機器が送ったものと受け取った指示が、結果とともに表示されます。

権限：画面と動作の記録を見るには`device.view`（監督者のロールにあります）。接続、テスト、トークンの再発行、アーカイブには`device.manage`（管理者）。再発行やアーカイブはできずにテストだけできる、という権限は別にありません。シフトの監督者が機器をテストする必要がある場合は、管理者にテストを頼むか、再発行とアーカイブもできるようになることを承知のうえで`device.manage`を与えてください。

### 13.5 ターミナルモード：VT100/VT220エミュレーターのハンディターミナル（SSHまたはtelnet）

堅牢型や古い機種のハンディターミナルの多くは、ブラウザーが動きません。代わりに、20×16、16×8、40×8、80×24文字の画面と物理キーボードを持つ**ターミナルエミュレーター**（VT100/VT220、telnetまたはSSH）を備えています。そうした端末のために**ターミナルモード**があります。ほかのクライアントと同じようにWMSと通信する別のサービスで、ブラウザーのハンディターミナルと**同じフロー**を表示します。どちらかを選ぶ必要はありません。2つの方式は共存し、各端末は使えるほうを使います。

- **同じフロー。** ターミナルは`view.rf_flows`からフロー（標準のフローに、**カスタマイズ → RF画面**での変更と、**フローデザイナー**で公開したものを加えたもの）を読み、ブラウザーのハンディターミナルと同じエンジンで各手順を決めます。新しいフローは、メニューに戻ると表示されます。
- **同じ検証。** すべてのコマンドは、権限、独自ルール（追加データを求めるものを含む）、監査ログ、承認とともにサーバーを通ります。近道はありません。ターミナルもクライアントの1つにすぎません。
- **重複なし。** 各コマンドには冪等キーが付いています。作業の途中で電波が切れてもセッションは保存され、ログインし直すと再開できます。応答のなかったコマンドは、同じキーで再試行されます。

```mermaid
flowchart LR
  P1["VT100/VT220エミュレーターの<br/>ハンディターミナル"] -->|"暗号化されたSSH、ポート2222"| T["ターミナルサービス<br/>（Dockerのterminalプロファイル）"]
  P2["SSHのない古い端末<br/>（隔離されたネットワークのみ）"] -.->|"暗号化なしのtelnet、出荷時はオフ"| T
  T -->|"HTTP API：ログイン、照会、<br/>冪等性つきのコマンド"| W["WMSサーバー"]
  B["ブラウザーのハンディターミナル（PWA）"] -->|"HTTPS"| W
  W --> DB[("データベース")]
```

**1. サービスを起動する。** Docker Composeで：

```bash
docker compose --profile terminal up -d
docker compose logs terminal   # ホストキーのフィンガープリントを表示
```

`terminal`プロファイルを付けなければ何も起動せず、変数も求められません。初回に、`terminal-llaves`ボリュームに**SSHのホストキー**が作られます。ログに出る**フィンガープリント**（`SHA256:…`）を控えてください。ハンディターミナルが初めて接続するとき、エミュレーターがそのフィンガープリントを表示するので、承認します。いつか端末がフィンガープリントの変更を警告し、誰もキーを変えていなければ、先へ進まないでください。サーバーになりすました機器かもしれません。

Dockerを使わない場合：下記の変数を付けて`pnpm --filter @almacen/terminal start`（`TERMINAL_API_URL`はWMSを指します）。

**2. ハンディターミナルを設定する。** 端末のターミナルエミュレーターで：

| 項目 | 値 |
|---|---|
| プロトコル | **SSH**（SSH2）。telnetは端末にSSHがない場合だけ（下記参照）。 |
| ホスト | ターミナルサービスが動いているサーバーのアドレス |
| ポート | `2222`（または`TERMINAL_SSH_PUERTO`に設定した値） |
| SSHユーザー | 何でもかまいません。または**画面プロファイル**：`20x16`、`16x8`、`40x8`、`80x24` |
| SSHパスワード | 空。ただし`TERMINAL_SSH_CLAVE`（機器共通のパスワード）を設定した場合は除く |
| ターミナルの種類 | VT100またはVT220 |
| 文字セット | ASCII（アクセント記号を有効にした場合はUTF-8） |
| スキャナー | Enter（CR）の接尾辞つきのキーボードモード。GS1-128のGS区切りは保持されます。 |

そのあと作業者は、ブラウザーと同じように、ターミナルの画面で**WMSのユーザー名とパスワード**でログインします。SSHの層は暗号化するだけです。部外者がその画面にたどり着けないよう、もう1枚の壁がほしければ`TERMINAL_SSH_CLAVE`を設定します。2段階認証（MFA）のユーザーは、6桁のコードをターミナルで入力します。必須のパスワード変更は、一度だけブラウザーで行います。

**3. 画面サイズ。** `TERMINAL_PERFIL=auto`（出荷時）では、端末が報告するサイズ（SSHは接続時に送り、telnetはNAWSで送ります）を使い、報告がなければ80×24にします。サイズを正しく報告しない端末は、SSHユーザー（`20x16`、`16x8`、`40x8`、`80x24`）で固定するか、全端末向けに`TERMINAL_PERFIL`で固定します。画面は変わった部分だけを送ります。1回のキー入力で約15バイト、手順の切り替えで約80〜120バイトなので、遅い回線でも使えます。

**4. キー。** 出荷時：F1 ヘルプ、F2 スキップ、F3 戻る、F4 終了、F5 追加項目、F6 例外、F7 言語、F9 棚卸を終了または入庫を完了、Ctrl-X キャンセル、Ctrl-L 再描画。ファンクションキーのない端末向けにCtrlの代わりのキーもあります（表は[ユーザーマニュアルの6.4](../usuario/estandar.md#64-ターミナル画面のハンディターミナルテキストモード)）。VT100（`ESC O P`）、VT220（`ESC [ 11 ~`）、Linuxコンソールのファンクションキーを受け付けます。変更するには：

```bash
TERMINAL_TECLAS="salir=F10,Ctrl-E;ayuda=F1"
```

書かなかったものはそのままです。キーが重複している場合、ターミナルが使うキー（Enter、Tab、Delete、一時停止のCtrl-SとCtrl-Q）を指定した場合、`salir`にキーがなくなる場合は、サービスが起動しません。

**5. telnet（非推奨）。** telnetは、パスワードも含めてすべてを**暗号化せずに**送ります。出荷時は**オフ**です。SSHのない端末のためだけに、隔離されたネットワーク（ほかのネットワークに出られない端末用のVLAN）でだけ有効にしてください。

```bash
TERMINAL_TELNET=true
TERMINAL_TELNET_PUBLICAR=0.0.0.0:2323   # 出荷時はこのコンピューターでのみ待ち受け
```

telnetを有効にして起動すると、ログに*ATENCION: telnet esta ENCENDIDO*という警告が出ます。それらの端末は、SSHのある機種に替える計画を立ててください。

**6. 上限と時間。** ターミナルモードの端末はすべて、ターミナルサービスのアドレスからWMSに届くため、WMSからは1台に見えます。

- `RATE_LIMIT_PER_MINUTE`（出荷時はアドレスごとに毎分600）を上げます。稼働中の端末1台あたり約30です。40台なら1200。
- `LOGIN_RATE_LIMIT`（出荷時はアドレスごとに15分で20回のログイン）を上げます。シフト交代のときは大勢が同時にログインします。40人なら60。
- パスワード推測への防御は失われません。ターミナルサービスは**端末ごと**に失敗回数を制限し（`TERMINAL_INTENTOS_MAX`、15分で10回）、5回失敗すると接続を切ります。また、WMSも何度か失敗したアカウントをロックします。

| 変数 | 出荷時 | 内容 |
|---|---|---|
| `TERMINAL_SSH_PUERTO` | 2222 | SSHのポート |
| `TERMINAL_PERFIL` | auto | `auto`、`20x16`、`16x8`、`40x8`、`80x24` |
| `TERMINAL_ACENTOS` | false | `true`でアクセント記号とñを送ります（UTF-8）。出荷時はASCIIのみ |
| `TERMINAL_IDIOMA` | es-MX | だれかがログインする前に端末が使う言語：`es-MX`、`es-419`、`en`、`en-GB`、`zh-CN`、`ja`、`pt-BR`、`pt-PT`、`de`。ログインすると、その人のアカウントの言語（またはプラットフォームの言語。[5.7](#57-プラットフォームの言語と各ユーザーの言語)を参照）に切り替わります。各自がF7で変えられ、アカウントに保存されます。中国語と日本語では、`TERMINAL_ACENTOS`がオフでも画面をUTF-8で送ります |
| `TERMINAL_SONIDO` | true | エラーと警告でビープ音（BEL） |
| `TERMINAL_INACTIVIDAD_MIN` | 10 | キー操作がないまま接続を切るまでの分数（0 = 切らない） |
| `TERMINAL_RETOMA_MIN` | 30 | 電波が切れたときに進行中の作業を保持する分数。過ぎると作業を手放し、セッションを閉じます |
| `TERMINAL_INTENTOS_MAX` | 10 | 15分あたりの端末ごとのログイン失敗回数 |
| `TERMINAL_TECLAS` | （空） | キーの変更 |
| `TERMINAL_SSH_CLAVE` | （空） | 機器共通のSSHパスワード（任意） |
| `TERMINAL_SSH_LLAVE`または`TERMINAL_SSH_LLAVE_ARCHIVO` | ボリューム内のファイル | ホストキー：テキスト（シークレット管理）またはリポジトリ外のファイル |
| `TERMINAL_TELNET` | false | telnet（暗号化なし）を有効にする |
| `TERMINAL_TELNET_PUBLICAR` | 127.0.0.1:2323 | Dockerがtelnetのポートを公開する場所 |

**業務で使う前に。** ターミナルモードは**シミュレーターでしか試していません**。20×16と80×24の画面を求めるテスト用のSSHクライアントと、NAWSつき16×8のtelnetクライアントを、実際のサーバーに対して使いました。現場で使う前に、端末の機種ごとに確認してください。キーのフィンガープリントを受け入れるか、画面がすべて表示されるか、F1、F3、F4（またはそのCtrlキー）が動くか、スキャナーが最後にEnterを送るか、GS1-128ラベルでロットと期限が埋まるか。各機種がどのプロファイルとキーを使うかを、変更記録に書き残してください。

---

## 14. 3PL請求

```mermaid
flowchart LR
  A(["billing.rate_set：顧客ごとの<br/>開始日つき料金"]) --> B["顧客、倉庫、期間を選ぶ"]
  B --> C["billing.run"]
  C --> D["在庫移動の台帳と<br/>毎日の在庫スナップショットから"]
  D --> E(["請求"])
  E -.->|もう一度実行| F["請求済みのものは繰り返さない"]
  E -.->|新しい料金| G["請求済みのものは変わらない"]
```

![3PL請求](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cobro.png?raw=true)

1. 顧客（荷主）ごとの料金を`billing.rate_set`で設定します：イベント、料金、通貨（デフォルトはMXN）、適用開始日。イベント：`receive_unit`、`receive_case`、`receive_pallet`、`putaway_unit`、`pick_unit`、`pick_line`、`pack_container`、`ship_order`、`storage_unit_day`、`return_unit`、`rma_received`、`rtv_order`、`vas_task`、`vas_unit`、`kit_unit`、`disposal_unit`。
2. **分析 → 3PL請求**：顧客、倉庫、期間を選んで請求を実行します（`billing.run`）。何度でも実行できます。請求済みのものは繰り返されず、新しい料金も請求済みのものを変えません。
3. 請求は在庫移動の台帳から計算され、日ごとの保管料はその日の在庫スナップショットを使います。各ユーザーは、自分の範囲の荷主にだけ請求できます。書き出すには：データ元「3PL請求」のカスタムレポート。

---

## 15. ヤードとバース

```mermaid
flowchart LR
  A(["エリア、駐車枠、ドア"]) --> B["到着の設定：予約なし、<br/>時間外、封印、滞在"]
  B --> C["バース予約"]
  C --> D{"同じバースの別の予約と<br/>重なる？"}
  D -->|はい| E["拒否"]
  D -->|いいえ| F(["予約済み：受付ゲートが<br/>到着時に確認"])
```

![ヤード](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/patio.png?raw=true)

**ヤード**（受付ゲートと構内ドライバー）：
1. `yard.area_create`でエリア（`entry`、`exit`、`parking`、`empty`、`wash`）を、`yard.slot_create`で駐車枠（必要なら冷凍・冷蔵用）を作ります。
2. `yard.door_set`でバースのドア（入荷、出荷、両方。冷凍・冷蔵）を設定します。
3. 設定：予約なしの到着（`yard.walk_in_action`）、時間外（`yard.off_window_action`）、早着と遅着の許容（`yard.appointment_early_minutes` 60、`yard.appointment_late_minutes` 30）、積載ありで到着した車両の封印の必須化、長時間滞在のアラート（48時間）、待機時間になるまでの無料時間（2時間。運送会社ごとにも設定可）。

**バース**（**業務 → バース**）：`dock.schedule`で予約を入れます（バース、入荷か出荷か、時刻、分数、運送会社、予定される車両と封印）。同じバースで時間が重なる予約は拒否されます。入庫での予約なし到着の方針は`inbound.appointment_policy`です。

---

## 16. 作業管理

```mermaid
flowchart LR
  A(["シフトと<br/>間接作業時間の理由"]) --> B["作業の種類ごとの標準時間"]
  B --> C["現場が記録する作業と<br/>間接作業時間"]
  C --> D(["担当者・シフト別の実績を<br/>標準時間と比較"])
  C -.->|記録の誤り| E["理由を付けて無効にする"]
```

![作業管理](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/labor.png?raw=true)

1. 設定で、シフト（`labor.shifts`）と間接作業時間の理由（`labor.indirect_reasons`）を決めます。
2. **分析 → 作業管理 → 標準時間**：倉庫と作業の種類（`pick`、`putaway`、`count`、`replenish`、`yard_move`…）ごとに、固定の秒数、1個あたりの秒数、訪れたロケーション1か所あたりの秒数を設定します（`labor.standard_set`）。以前の値は履歴として残ります。
3. 画面には、担当者・シフト別の実績を標準時間と比べたものと、間接作業時間（打ち合わせ、清掃、待ち時間）が表示されます。間接作業時間は、監督者が理由を付けて記録したり無効にしたりできます。

---

## 17. セキュリティ、監査ログ、バックアップ

![セキュリティ](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/seguridad.png?raw=true)

### 17.1 セキュリティ

```mermaid
flowchart LR
  A(["破壊的な操作が続く"]) --> B{"時間枠内でSECURITY_DESTRUCTIVE_MAX<br/>を超えた？"}
  B -->|いいえ| C(["続行"])
  B -->|はい| D["ユーザーを凍結してアラート"]
  D --> E["セキュリティで確認"]
  E --> F{"正当な操作？"}
  F -->|はい| G(["user.unfreeze"])
  F -->|いいえ| H(["認証情報を再発行して確認：<br/>OPERACION.md"])
```

- **管理 → セキュリティ**：普段と違う操作のアラート、凍結されたセッション、APIキー。アラートは`security_alert.resolve`で閉じます。
- 誰かが破壊的な操作を続けて行いすぎると（`SECURITY_DESTRUCTIVE_WINDOW_MINUTES`の間に`SECURITY_DESTRUCTIVE_MAX`回）、そのユーザーは凍結され、通知が出ます。凍結は`user.unfreeze`で解除します。
- アプリは削除できません。**セキュリティ → インストール環境の診断**（`GET /api/doctor`）で、そのことを確認してください。
- 脅威モデルとセキュリティ強化のガイド：[`docs/seguridad.md`](../../seguridad.md)と`SECURITY.md`。

### 17.2 監査ログ

![監査ログ](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/auditoria.png?raw=true)

すべての変更は、誰が、いつ、変更前と変更後とともに記録され、チェーンで封印されます（各レコードは前のレコードの要約を持ちます）。**管理 → 監査ログ → 連鎖を検証**で、データベースを直接書き換えた改ざんを検出できます。`auditor`ロールはすべてを見られますが、何も変えられません。

### 17.3 バックアップ

```mermaid
flowchart LR
  A(["毎日のpg_dump"]) --> B["サーバー外にコピー"]
  B --> C["毎月：テスト用データベースに<br/>復元"]
  C --> D["pnpm check"]
  D --> E{"チェーン、残高、権限は正常？"}
  E -->|はい| F(["確認済みのバックアップ"])
  E -->|いいえ| G(["そのバックアップを信用する前に<br/>調査"])
```

`docker compose --profile backup up -d`で、毎日`pg_dump`が動きます。少なくとも月に1回は復元を試してください。

```bash
createdb almacen_prueba && pg_restore -d almacen_prueba respaldo.dump
DATABASE_URL=postgres://wms_app:...@host/almacen_prueba pnpm --filter @almacen/server check
```

`check`は、監査ログのチェーン、残高が在庫移動記録と合っているか、アプリが削除できないことを確認します。エラーの画面に未解決のエラーがいくつあるかも示します。

### 17.4 追跡コードでエラーを探す

何かが失敗すると、画面（またはハンディターミナル）のメッセージの下に**追跡コード**（例：`4f3a9c1e`）が表示されます。このコードは、その操作で起きたことをすべて結び付けます。コマンド、誰が行ったか、各手順にかかった時間、送られたイベントと処理、技術的なエラーです。

```mermaid
flowchart TD
  A(["利用者が追跡コード付きの<br/>エラーを見る"]) --> B["8文字を読み上げてもらうか、<br/>コードをタップしてコピー"]
  B --> C["管理 → エラー：<br/>コードを入力して検索"]
  C --> D{"見つかった？"}
  D -->|同じ文字で始まるものが複数| E["一覧から<br/>完全なものを選ぶ"]
  E --> F
  D -->|はい| F["障害と技術的なエラーを読む：<br/>どのコマンドで、誰が、なぜ"]
  D -->|いいえ| G(["この組織のもので、<br/>ここ数日のものか確認"])
  F --> H{"業務ルールによる拒否？<br/>（在庫なし、権限なし）"}
  H -->|はい| I(["利用者に説明するか、<br/>ルールや権限を調整"])
  H -->|いいえ、障害| J["表で繰り返しを確認<br/>（回数、最初と最後）"]
  J --> K["システムの保守担当者に<br/>コードを渡す"]
  K --> L(["修正済み：メモを付けて<br/>対応済みにする"])
```

手順：

1. エラーとともに表示された**追跡コード**を利用者に聞きます。Webではメッセージの下に小さな文字で表示され、タップすると全体がコピーされます。ハンディターミナルでは赤いエラーの下にあります。最初の8文字で足ります。
2. **管理 → エラー**を開きます（権限`support.view`を持つ人が見られます：管理者と**テクニカルサポート**のロール）。
3. **追跡コード**にコードを入力し、**検索**を押します。`/errores?rastreo=4f3a9c1e`を直接開くこともできます。
4. 詳細を読みます。
   - **障害**：拒否されたコマンドと、利用者が見たメッセージ。
   - **技術的なエラー**：障害だった場合（業務ルールによる拒否ではない場合）のシステムのメッセージ。
   - **コマンド**：何が実行され、誰が行い、どれだけかかったか。
   - **手順と所要時間**：各部分（準備、コマンドのルール、保存）にかかった時間。「遅い」という苦情のときに役立ちます。手順はサーバーのメモリに数時間保存されます。もうない場合は、インストールした人がOpenTelemetryで長く保存できます（[技術マニュアル、16.2](../tecnico/estandar.md#162-オブザーバビリティ)）。
   - **発行されたイベント**と**バックグラウンド処理**：そのあとほかのシステムへ送られたもの。
5. **エラーのまとめ**の表では、同じ場所の同じエラーは1行にまとめられ、発生回数が表示されます。**レベル**で絞り込みます：*障害*（起きてはいけないこと）または*業務ルールによる拒否*（システムが意図的に断ったもの。何度も繰り返す場合は、研修やルールの調整が必要かもしれません）。**発生元**で絞り込みます：サーバー、ワーカー、Web、ハンディ、機器ゲートウェイ（つながらないスキャナーやプリンター）。
6. 修正できたら**対応済みにする**を押し、何をしたかを書きます。同じエラーがまた起きると、その行は自動で戻ってきます。

保存**しない**もの：利用者が入力した内容、パスワード、トークン、メールアドレス、電話番号。記録とエラーは保存前に消去されます。

---

## 18. 倉庫の設定をAIに頼むには

倉庫の設定とは、突き詰めれば、コマンドとそのデータの一覧を書くことです。AIは、次の3つを渡せばうまくこなします：**持っているもの**（レイアウトと商品）、**求めるルール**、使ってよいコマンドの**正確なカタログ**。すべては保存前に試し実行され、大きな操作は別の人の承認が必要なので、主導権はあなたにあります。

### 18.1 2つの方法

| 方法 | 用途 | やり方 |
|---|---|---|
| **組み込みのアシスタント**（分析 → AIアシスタント → 「操作を提案」） | 1回に1つの操作（「TDAに冷蔵のゾーンFRIOを作って」） | コマンドを**1つ**提案し、**試し実行**して結果を見せます。何も保存しません。実行はあなたがコマンドの画面で行います。破壊的なコマンドや、ユーザー、ロール、キーのコマンドは決して提示されません。`ai.enabled`と権限`ai.ask` / `ai.propose`で有効にします（[`docs/ia.md`](../../ia.md)を参照）。 |
| **アシスタントのチャット**（どの画面でも、バーの**AIアシスタント**ボタン） | 質問、マニュアルを使った案内、エラーの追跡、操作やフローの提案、テスト環境でのシナリオの試行 | 各操作はボタン付きのカードになります。本番環境では、CONFIRMARの入力か別の人の承認が必要です（`ai.prod_confirmation`）。プロバイダー、プライバシー、上限は**設定 → AIアシスタント**で。すべて[チャットボットのマニュアル](../chatbot.md)にあり、[各機能のスクリーンショット](../chatbot.md#スクリーンショットつきのガイド機能ごとの手順)も載っています。 |
| **外部のAI**（Claude、ChatGPT、ローカルモデル） | 倉庫の初期設定すべて | JSONのコマンド一覧か、記入済みのデータ移行テンプレートを作ってもらい、あなたが試し実行して適用します。 |

### 18.2 実例：コンビニエンスストアのバックヤード

**AIに渡すもの**：`docs/MAPA.md`（コマンドと権限）、このマニュアルの設定一覧（7.5節）、ルールのテンプレートの表（9.8節）。ファイルを読めるなら`docs/openapi.json`（各コマンドの正確なスキーマ）も。

**メッセージ**（コピーして、自分のデータに変えてください）：

```text
あなたはWMS導入のコンサルタントです。almacen-abiertoを設定します。
MAPA.mdのコマンドだけを、openapi.jsonの正確な項目で使ってください。
コマンド、項目、enumの値をでっち上げないでください。データが足りなければ質問してください。

私の倉庫：コンビニエンスストアのバックヤード。コードTDA、名前
"Trastienda Sucursal Centro"、メキシコシティ。
- 乾物の棚：通路1本（A）、ラック3台、4段、1段あたり2位置。
- 乳製品と冷製肉の冷蔵庫：通路1本（F）、ラック1台、3段、2位置。
- 洗剤の棚：通路1本（Q）、ラック1台、3段、2位置。
- 入庫バースREC-01、出荷準備PREP-01、返品DEV-01。
ルール：
- 洗剤などの化学品は、決して食品と同じゾーンに置かない。
- 乾燥品と湿潤品は同じロケーションを共有しない。
- 生鮮品（分類PEREC）はFEFOで出し、残存期限が3日未満ならピッキングしない。
  それ以外はFIFO。
- 冷蔵品は0〜4 °Cで入庫し、範囲外なら拒否する。

実行すべき順に { "command": ..., "input": ... } のJSONリストを返し、
最後に、各コマンドがどのルールに対応するかの表を付けてください。
```

**返ってくるべきもの**（スキーマに照らして確認した回答です。よい回答はこのようになります）：

```json
[
  { "command": "warehouse.create", "input": { "code": "TDA", "name": "Trastienda Sucursal Centro", "timezone": "America/Mexico_City" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "AND", "name": "Andén", "kind": "dock" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "AND", "code": "REC-01", "role": "receiving" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SAL", "name": "Preparación", "kind": "staging" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "SAL", "code": "PREP-01", "role": "staging" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "DEV", "name": "Devoluciones", "kind": "returns" } },
  { "command": "location.create", "input": { "warehouseCode": "TDA", "zoneCode": "DEV", "code": "DEV-01", "role": "returns" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "SECOS", "name": "Anaquel de secos", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "SECOS", "role": "storage", "aisles": ["A"], "racks": 3, "levels": 4, "positions": 2, "kind": "shelf" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "FRIO", "name": "Refrigerador 0 a 4 °C", "kind": "cold" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "FRIO", "role": "storage", "aisles": ["F"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf", "temperatureClass": "refrigerated" } },
  { "command": "zone.create", "input": { "warehouseCode": "TDA", "code": "QUIM", "name": "Limpieza", "kind": "storage" } },
  { "command": "location.generate", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "role": "storage", "aisles": ["Q"], "racks": 1, "levels": 3, "positions": 2, "kind": "shelf" } },
  { "command": "item_class.create", "input": { "code": "PEREC", "name": "Perecederos" } },
  { "command": "storage_group.create", "input": { "code": "ALIMENTO", "name": "Alimento", "category": "food_safety", "preferredZoneCodes": ["SECOS", "FRIO"] } },
  { "command": "storage_group.create", "input": { "code": "QUIMICO", "name": "Químico de limpieza", "category": "chemical", "preferredZoneCodes": ["QUIM"] } },
  { "command": "storage_group.create", "input": { "code": "SECO", "name": "Seco", "category": "moisture" } },
  { "command": "storage_group.create", "input": { "code": "HUMEDO", "name": "Húmedo", "category": "moisture" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "QUIMICO", "groupB": "ALIMENTO", "separation": "zone", "warehouseCode": "TDA", "note": "NOM-251-SSA1-2009 5.4.2" } },
  { "command": "storage_group.rule_set", "input": { "groupA": "SECO", "groupB": "HUMEDO", "separation": "location", "warehouseCode": "TDA" } },
  { "command": "storage_group.restrict", "input": { "warehouseCode": "TDA", "zoneCode": "QUIM", "groupCode": "QUIMICO", "mode": "only" } },
  { "command": "storage_group.assign", "input": { "groupCode": "HUMEDO", "targetKind": "item_class", "targetCode": "PEREC" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "warehouse", "scopeCode": "TDA", "value": "FIFO" } },
  { "command": "setting.set", "input": { "key": "outbound.allocation_strategy", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "FEFO" } },
  { "command": "setting.set", "input": { "key": "outbound.min_remaining_shelf_life_days", "scopeKind": "item_class", "scopeCode": "PEREC", "value": 3 } },
  { "command": "setting.set", "input": { "key": "inbound.require_temperature", "scopeKind": "item_class", "scopeCode": "PEREC", "value": true } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_range_c", "scopeKind": "item_class", "scopeCode": "PEREC", "value": { "min": 0, "max": 4 } } },
  { "command": "setting.set", "input": { "key": "inbound.temperature_out_of_range_action", "scopeKind": "item_class", "scopeCode": "PEREC", "value": "reject" } }
]
```

よい回答がして、悪い回答がしない3つのことに注目してください：enumの正確な値（`cold`、`refrigerated`、`food_safety`）を使う、順序を守る（ロケーションの前にゾーン、設定の前に分類）、各ルールの根拠を説明する。品目と、そのグループ`SECO`、`ALIMENTO`、`QUIMICO`はわざと入れていません。それらは分類やファミリーができてから割り当てるもので、AIはでっち上げずにそう伝えるべきです。

### 18.3 AIの提案を試し実行して適用する

```mermaid
flowchart TD
  A(["AIの提案"]) --> B{"量はどのくらい？"}
  B -->|コマンド数個| C["コマンド：試し実行"]
  B -->|APIで複数| D["最小限のキーとdryRun"]
  B -->|何百件| E["データ移行のテンプレート"]
  C --> F{"試し実行は通る？"}
  D --> F
  E --> F
  F -->|いいえ| G["修正するか、AIに<br/>直してもらう"]
  G --> F
  F -->|はい| H(["実行"])
  A -.->|独自ルール| I["下書き、シミュレーション、テスト中：<br/>9.3"]
```

1. **画面で1つずつ**：**管理 → コマンド**でコマンドを探し、`input`の値でフォームを埋めます（リストとオブジェクトは、例のようにJSONで書きます）。**試し実行（保存しない）**を押し、通れば**実行**します。
2. **APIでまとめて**：権限を最小限にし、有効期限を短くしたAPIキーを使います（`apikey.create`。AIやスクリプトに`*`付きのキーを決して渡さないでください）。まず試し実行で：
   ```bash
   curl -s -X POST "$WMS_URL/api/commands/zone.create" \
     -H "Authorization: Bearer $WMS_LLAVE" -H "Content-Type: application/json" \
     -d '{"input":{"warehouseCode":"TDA","code":"FRIO","name":"Refrigerador 0 a 4 °C","kind":"cold"},"dryRun":true}'
   ```
   すべて通ったら、`"dryRun": true`を外してもう一度。
3. **ファイルで**、大量のもの（何百もの品目やロケーション）に：表計算のシートをもとに、AIに**データ移行のテンプレート**を埋めてもらいます。バッチのチェックで各行が試し実行され、バッチは元に戻せます。
4. 提案された独自ルールは、**下書き**として作り、**シミュレーション**し（9.4節）、有効にする前に数日間**テスト中**にしておきます。

### 18.4 設定ではなくコードを変えるには

頼みたいことがもう設定ではなく新しい機能なら、リポジトリのルートにある`AGENTS.md`が、どのコーディングアシスタントにも、破ってはいけないルール（すべてはコマンド、在庫は動かすもので編集しない、何も削除しない）を説明し、コアに触れないよう`local`層で作業するよう求めます。

---

## 19. 稼働前チェックリスト

初日の業務を始める前に：

- [ ] `.env`のパスワードを変更済み。アプリは`wms_app`として接続。診断で削除できないと出る。
- [ ] 管理者（と、おすすめとして監督者）のMFAが有効。
- [ ] 建屋、ゾーン、通路、ラック、ロケーションのある倉庫。作成のプレビューを確認済み。
- [ ] 入庫バース、出荷準備、出荷、返品、隔離在庫を作成済み。
- [ ] 荷主、仕入先、顧客、運送会社。
- [ ] 分類、ファミリー、グループ。保管の相性のマトリクスと制限。
- [ ] 寸法、重量、荷姿（TI × HIが合っていること）、バーコードのある品目。
- [ ] 入庫、棚入れ、回転方式、梱包、承認の設定を、テスト用SKUで**設定**画面から確認済み。
- [ ] 最小限のロールと範囲を持つユーザー。
- [ ] 初期在庫をデータ移行で読み込み、別の人が承認済み。立ち上げ時の棚卸。
- [ ] 独自ルールをシミュレーションし、テスト中に。ブロックするものは承認つきで有効化。
- [ ] 倉庫のテーマとRF画面。
- [ ] 毎日のバックアップが有効で、テスト復元を1回実施済み。
