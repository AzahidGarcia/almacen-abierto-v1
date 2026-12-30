<!-- fuente: README.md b19fe9443688 -->
# almacen-abierto

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

> このREADME、各マニュアル、アプリの画面は日本語で読めます。スクリーンショットは、今のところスペイン語です。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

![フォークリフトと棚が並ぶ倉庫と、在庫画面。アシスタントが在庫の移動を提案し、保存せずに試算している](docs/portada.png)

**入庫、保管、棚卸、ピッキング、出荷を、どの端末からでも行えるオープンソースのWMS**（倉庫管理システム）です。すべての操作を追跡でき、倉庫のデータを誰かに消されることもありません。物流センター、複数の荷主を抱える3PL、荷さばき場を共用する商業施設、スマートフォン1台で回すコンビニエンスストアまで、同じように使えます。設定を変えれば、薬局、コールドチェーン、アパレル、自動車部品などの業種にも対応します。

## ひと目でわかる概要

- **使う**：[ユーザーマニュアル](docs/ja/manuales/usuario/estandar.md)（現場と監督者向け）と[管理者マニュアル](docs/ja/manuales/administracion/estandar.md)（倉庫、ルール、ユーザー）。[Docker Composeでインストールする](#プログラミング不要のインストールdocker-compose)。
- **開発する、またはAIに変更を頼む**：[AGENTS.md](AGENTS.md)（ルール、コマンド、どのファイルを見るか）と[MAPA-DEL-REPO.md](MAPA-DEL-REPO.md)（何がどこにあるか）。`apps/`の各パッケージには、1画面に収まるREADMEがあります。
- **すべてのドキュメント**：人が読むなら[docs/README.md](docs/ja/README.md)、AIアシスタントに読ませるなら[llms.txt](llms.txt)。
- **仕組み**：変更はすべて、権限チェック、監査ログ、専用のトランザクションを伴うコマンドとして実行されます。在庫は移動するだけで、何も削除されません（[1分でわかる仕組み](#1分でわかる仕組み)）。

| パソコン：在庫 | スマートフォン：ハンディターミナル画面でのピッキング |
|---|---|
| ![パソコンの在庫画面](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-surtir.png?raw=true" width="260" alt="スマートフォンでのピッキング"> |

[![CI](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)
[![Apache-2.0ライセンス](https://img.shields.io/badge/licencia-Apache--2.0-blue)](LICENSE)

> [!IMPORTANT]
> **自由に使えるオープンソースソフトウェアです。保証はありません**。almacen-abierto（スペイン語で「開かれた倉庫」）は[Apache-2.0](LICENSE)ライセンスで公開しています。自社の倉庫でも顧客向けでも、無料で使用、複製、改変、販売できます。ソフトウェアは**現状のまま**提供され、いかなる保証もありません（ライセンス第7条）。**本番で使う前に、必ずテスト環境で自社のデータを使って試してください**。実際の品目、ロケーション、出荷オーダー、機器を使い、実際に操作する人と一緒に確認しましょう。このページに載っているどの結果も、その確認の代わりにはなりません。

<a id="pruebas-realizadas"></a>
**実施済みのテスト（すべて公開）**

| 内容 | 確認できる場所 |
|---|---|
| 変更のたびに、型チェック、リント、実際のPostgresを使ったサーバーテスト、ビルド、Chromium・Firefox・WebKitでの画面テスト（スマートフォン、タブレット、パソコン）、依存パッケージの監査、シークレットのスキャン、セキュリティ解析、バックアップの復元を実行 | [GitHub ActionsのCI実行履歴](https://github.com/AzahidGarcia/almacen-abierto-v1/actions/workflows/ci.yml)（上のバッジで`main`が正常かどうかわかります） · [各ジョブの内容](docs/ja/manuales/tecnico/estandar.md#15-ci) |
| 計画の各項目の状態（達成、一部達成、未対応、シミュレーションのみ）と、その根拠となるテスト | [docs/cumplimiento.md](docs/ja/cumplimiento.md) |
| 性能の実測値：ハンディターミナルの各コマンドの速度と、店舗・商業施設・物流センターの規模別の結果 | [技術マニュアル：性能](docs/ja/manuales/tecnico/estandar.md#151-パフォーマンスハンディターミナルの速度) · [規模別の結果](docs/ja/procesos/escalas.md) · [開発機での実測](docs/ja/cumplimiento.md#9-このマシンで測ったパフォーマンス) |
| **シミュレーターだけで**テストしたもの（スキャナー、カメラ、プリンター、はかり、RFID、コンベヤー、ロボット、AI）と、実機での検証がまだのもの | [シミュレーションと実機](#シミュレーションの範囲と実機が必要な範囲) · [外部機器](docs/ja/manuales/equipos/README.md#13-テスト済みのものシミュレーションのもの) · [達成状況、第7節](docs/ja/cumplimiento.md#7-シミュレーションのものと実際のハードウェアや人が必要なもの) |

> スクリーンショットは実際の画面で、データは架空のものです。業種別シナリオの商品は実在しますが（公開されているブランド名と規格。出典つき）、バーコードは架空です。画像は`capturas`ブランチにあり、GitHub上で表示されます。オフラインで見るには`pnpm capturas:bajar`を実行してください（[画像の保存場所](docs/ja/README.md#スクリーンショットの場所)）。

**目次**：[最新機能](#最新機能アシスタントとデザイナー) · [実施済みのテスト](#pruebas-realizadas) · [こんな現場に](#こんな現場に) · [主な機能](#主な機能) · [ギャラリー](#ギャラリー) · [業種別](#ひとつのシステムをさまざまな業種に) · [外観](#自社に合わせた外観) · [仕組み](#1分でわかる仕組み) · [マニュアル](#マニュアル) · [プログラミング不要のインストール](#プログラミング不要のインストールdocker-compose) · [開発者向け](#開発者向け) · [ホスティングと費用](#ホスティング先と費用) · [要件と対応デバイス](#動作要件と対応デバイス) · [シミュレーションと実機](#シミュレーションの範囲と実機が必要な範囲) · [セキュリティ](#セキュリティ) · [AIの活用](#aiを使ったカスタマイズ) · [ライセンス](#ライセンス)

---

## 最新機能：アシスタントとデザイナー

**アシスタント（チャットボット）**：どの画面からでも開けるチャットパネルです。自社のデータをもとに質問に答え、マニュアルに沿って操作を案内し、エラーコードから原因を追跡します。操作の提案もでき、プレビューと、保存しない試し実行で結果を確かめられます。ユーザーがボタンを押すまで何も実行されず、本番環境ではさらに「CONFIRMAR」（確認）と入力する必要があります。説明文やマトリクスからシナリオを作って試すこともできます（テスト環境と開発環境のみ）。クラウドのAIサービス、社内ネットワークに置いた自前のモデル、シミュレーションのいずれでも動きます。[チャットボットのマニュアル（画面つき）](docs/ja/manuales/chatbot.md#スクリーンショットつきのガイド機能ごとの手順)。

**フローと業務プロセスのデザイナー**：ハンディターミナルの各フローと、入庫、棚入れ、ピッキング、返品などの各プロセスを図で表示し、プログラミングなしで変更できます。手順の追加、移動、削除ができ、保存前のチェックが矛盾する箇所を教えてくれます。下書き、公開、過去の任意のバージョンへの復元にも対応しています。[デザイナーのマニュアル（画面つき）](docs/ja/manuales/disenador.md)。

| アシスタント：プレビューと試し実行つきの提案 | アシスタント：マトリクスから作ったシナリオ（テスト環境） |
|---|---|
| ![アシスタントの提案とプレビュー](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-propuesta.png?raw=true) | ![マトリクスから作ったシナリオと結果レポート](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/chatbot-escenarios-matriz.png?raw=true) |
| **デザイナー：ハンディターミナルのフローの矛盾をチェックで検出** | **デザイナー：入庫プロセス** |
| ![「移動」フローの矛盾を示すチェック結果](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-rf-revision.png?raw=true) | ![入庫プロセスの図](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/disenador-procesos-recepcion.png?raw=true) |

---

## こんな現場に

| 運営しているもの | できること | テスト内容 |
|---|---|---|
| 物流センター、倉庫 | ASN（事前出荷通知）による入庫、システム指示の棚入れ、ウェーブ、スキャンによるピッキング、梱包、トラック積み込み、ヤードとバースの管理、循環棚卸、作業管理 | 50,000品目、20,000ロケーション、作業者50人が同時に操作するシナリオ（`pnpm bench -- --escenario almacen`） |
| 複数の荷主を抱える3PL | データベースレベルで分離した荷主別の在庫、作業・保管ごとの請求、取引先とのEDI | 2ブランドを扱うEC向け3PLのデモ |
| 商業施設 | 荷さばき場とヤードの共用。各テナントに見えるのは自分のデータだけ | 50テナント、20人が同時に利用し、他テナントの行の表示はゼロ（`--escenario plaza`） |
| コンビニエンスストア、小型スーパー | 裏口での納品受け入れ、期限管理、棚卸、補充をスマートフォンで | 4,000品目、2人で操作し、どの画面も300ms未満（`--escenario tienda`） |
| 独自のルールがある業種 | 薬局（隔離在庫、コールドチェーン、規制医薬品）、コールドチェーン（温度、商品ファミリー別のFEFO）、アパレル（サイズ、1点ずつの処理、返品）、自動車部品（危険物、下取り部品＝コア） | 業種ごとの例外も含めた1日分の運用（`pnpm seed:nicho`） |
| 開発者、システムインテグレーター | テスト済みの土台：OpenAPI対応のAPIで使える270のコマンドと130のクエリ、本体を壊さずにカスタマイズできるレイヤー構造 | 実際のPostgresと5種類のブラウザー構成（Chromium、Firefox、WebKit）でのテスト |

規模別の詳細は[docs/procesos/escalas.md](docs/ja/procesos/escalas.md)、業種別の詳細（19種類の倉庫。規制と出典つき）は[docs/procesos/nichos.md](docs/ja/procesos/nichos.md)をご覧ください。

---

## 主な機能

入口から出口までの倉庫業務と、それを支える仕組みです。

```mermaid
flowchart LR
  subgraph Entradas["入荷"]
    A1[バース予約とヤード] --> A2["ASNあり、またはブラインドでの入庫<br/>ロット、期限、シリアル、温度"]
    A2 --> A3[品質検査と隔離]
    A3 --> A4[システム指示の棚入れ<br/>ルールと商品ファミリー別]
  end
  subgraph Almacenaje["保管"]
    B1[ロケーション、LPN、<br/>ロット、状態別の在庫]
    B2[循環棚卸と一斉棚卸]
    B3[最小・最大補充と緊急補充]
    B4[保留、在庫移管、セット組み、流通加工]
  end
  subgraph Salidas["出荷"]
    C1[出荷オーダーと在庫引当<br/>FIFO、FEFO、LIFO] --> C2[ウェーブと<br/>スキャンでのピッキング]
    C2 --> C3[梱包、カートン割り、<br/>ZPL/SSCCラベル]
    C3 --> C4[トラック積み込み、<br/>封印、出荷]
  end
  A4 --> B1
  B1 --> C1
  C4 --> D1[RMAによる返品]
  D1 --> B1
```

| 業務 | 機能 | 対応できる例外 |
|---|---|---|
| **ヤードとバース** | 重複しないバース予約、受付ゲート、駐車枠、構内ドライバーによる移動、待機時間 | 予約のない車両、使用中のバース、留め置きのトレーラー |
| **入荷** | ASNまたは発注書、明細単位・パレット（LPN）単位の入庫、隔離と検査、システム指示の棚入れ、クロスドッキング | 許容範囲つきの不足・過剰、未登録の品目、破損、残存期限が短い商品、温度逸脱、バースでの受け取り拒否 |
| **ロケーションと品目** | ゾーン、通路、ラック、段、間口。寸法と、数量・容積・重量の上限。荷姿単位（バラ、ケース、パレット）。商品ファミリーとグループ | 品目やロットの混載、危険物、規制品、温度、割れ物、重いものは下段 |
| **コンテナ** | 入れ子のLPN（パレット > ケース > 中身）、実寸を登録した箱とパレットのカタログ、TI×HI（1段の数×段数）でのパレット積み付け、SSCCラベル | 高さや重量を超えたパレット、重すぎる箱、許可されない混載 |
| **在庫** | 変更できない移動台帳、在庫の状態（利用可、隔離、破損、保留）、ロットの保留、在庫移管 | 入力ミスを在庫不足ではなく人的ミスとして訂正 |
| **棚卸と補充** | 帳簿数を見せない循環棚卸と別の担当者による再カウント、ABC分析、在庫を凍結して行う一斉棚卸、最小・最大補充 | 数量または金額に応じた承認が必要な差異 |
| **出荷** | ローテーション方式と顧客別の最低残存期限による在庫引当、ウェーブ、カートピッキング、リレーピッキング、バッチピッキング、1点ずつの梱包 | 空のロケーション、顧客の判断を仰ぐ欠品、取りすぎ、代替品、破損、取り消し |
| **積み込みと発送** | 配送順の積み込み、封印、出荷書類、EDI 856 | 箱の不足、車両の積載上限 |
| **返品と流通加工（VAS）** | 期限つきのRMA、検査と処分の判定、仕入先への返品、セット組み、ラベル貼り、完了まで梱包を止める付帯作業 | 承認が必要な期限切れの返品、証拠を残す廃棄 |
| **3PL** | 1つの倉庫に複数の荷主、作業・保管ごとの請求 | 請求済みの分を変えない、日付別の料金表 |
| **作業管理** | 作業ごとの標準時間、担当者・シフト別の実績、間接作業時間 | 標準や時間記録のない作業 |
| **独自ルール** | 業務の9か所に設定できるJSONまたはコードのルール。テスト、シミュレーション、バージョン管理、承認つき | ルールが失敗しても、現場の作業が中途半端な状態で残ることはない |
| **管理** | ロールと権限、カスタム項目、自由に組めるレポート（Excel出力）、階層別の設定 | 最後の管理者は削除されないよう保護 |
| **連携とデータ移行** | 署名を検証する受信トレイ、バージョン管理されたマッピング、EDI X12、SFTP、Webhook。試し取り込みと取り消しができるExcel/CSVテンプレート | メッセージの重複、マッピング漏れ、エラーのある行 |
| **指標とAI（任意）** | 納期遵守率、充足率、精度、生産性、予測、異常検知。アシスタントはデフォルトで無効 | — |

業務ごとの調査資料（例外、出典、ギャップ一覧）は[docs/procesos](docs/ja/README.md#倉庫のプロセス調査と現状)にあります。

---

## ギャラリー

**監督者と事務所（パソコン）**

| 入庫 | ウェーブ | 積み込み |
|---|---|---|
| ![入庫](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/recepcion.png?raw=true) | ![ウェーブ](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/olas.png?raw=true) | ![積み込み](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/cargas.png?raw=true) |
| **独自ルール** | **指標** | **承認** |
| ![独自ルール](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/reglas-propias.png?raw=true) | ![指標](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/indicadores.png?raw=true) | ![承認](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/aprobaciones.png?raw=true) |

**現場（スマートフォンまたはハンディターミナル）**

| RFメニュー | 入庫 | 棚卸 | 移動（手順ごと） | スマートフォンのメニュー |
|---|---|---|---|---|
| <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-menu.png?raw=true" width="150" alt="RFメニュー"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-recibir.png?raw=true" width="150" alt="入庫"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-contar.png?raw=true" width="150" alt="棚卸"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/rf-mover-paso.png?raw=true" width="150" alt="移動"> | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/celular/menu-celular.png?raw=true" width="150" alt="スマートフォンのメニュー"> |

すべての画面の使い方は、[ユーザーマニュアル](docs/ja/manuales/usuario/estandar.md)で手順を追って説明しています。

---

## ひとつのシステムを、さまざまな業種に

同じコードのまま、ゾーン、品目クラスごとの設定、独自ルール、画面テーマといった設定だけで各業種に合わせられます。業種ごとにシナリオがあり、`pnpm seed:nicho <nombre>`でデータを投入すると、その業種によくある例外も含めた1日分の運用が再現されます。ブランドは架空です。

| 業種 | テーマとブランド | パソコン | スマートフォン | 見どころ |
|---|---|---|---|---|
| 薬局 | botica · Botica Alameda | ![薬局](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/escritorio/recepcion.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/farmacia/celular/rf-recibir.png?raw=true" width="140" alt="スマートフォンでの薬局の画面"> | 衛生責任者（メキシコの法定の医薬品管理責任者）が解除する隔離在庫、2～8℃のコールドチェーン、規制医薬品用の施錠ケージ、ロット回収 |
| コールドチェーン | glaciar · Cumbre Fría | ![コールドチェーン](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/frio/celular/rf-recibir.png?raw=true" width="140" alt="スマートフォンでのコールドチェーンの画面"> | 明細ごとの温度記録、温度が上がった冷凍品の保留、商品ファミリー別の最低残存期限つきFEFO、ロス |
| アパレルとEC | pasarela · Paso Firme | ![アパレル](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/escritorio/pedidos.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/moda/celular/rf-surtir.png?raw=true" width="140" alt="スマートフォンでのアパレルの画面"> | サイズ表、1点だけの出荷オーダー、1点ずつの梱包、返品 |
| 自動車部品 | taller · El Pistón | ![自動車部品](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/escritorio/inventario.png?raw=true) | <img src="https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/refacciones/celular/rf-surtir.png?raw=true" width="140" alt="スマートフォンでの自動車部品の画面"> | 腐食性物質ゾーンでのバッテリー保管、タイヤラック、欠品時の分納、下取り部品（コア） |

---

## 自社に合わせた外観

**カスタマイズ**（Personalizar）画面でテーマを選び、自社のブランドに合わせて調整できます。プログラミングは不要です。6つの色、フォント、角の丸み、表示密度を、組織単位または倉庫単位で変えられます。保存前に仕上がりを確認でき、読みにくい配色（コントラスト比4.5:1未満）は保存できません。

![外観エディター](https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/estandar/escritorio/apariencia.png?raw=true)

| 方法 | 変更できるもの | 場所 |
|---|---|---|
| プログラミングなし | テーマ（grafito＝グラファイト、bosque＝森、océano＝海、arena＝砂、noche＝夜。業種向けはbotica＝薬局、glaciar＝氷河、pasarela＝ランウェイ、taller＝整備工場、obra＝建設現場、mercado＝市場）、色、フォント、角の丸み、表示密度。ハンディターミナル画面の文言と手順の順番 | カスタマイズ（[管理者マニュアル](docs/ja/manuales/administracion/estandar.md)） |
| プログラミングあり | 新しいテーマ | `apps/web/src/lib/themes.ts`と、`apps/server/src/modules/ui.ts`の`themeSchema`（[技術マニュアル、13.5](docs/ja/manuales/tecnico/estandar.md#135-テーマ)） |

---

## 1分でわかる仕組み

```mermaid
flowchart TB
  subgraph Entradas["書き込み元"]
    P[画面とハンディターミナル]
    API[REST API / OpenAPI]
    INT["外部連携: JSON、EDI X12、CSV、XLSX"]
    MIG[ファイルによるデータ移行]
    IA["AI: 提案のみ"]
  end
  BUS["コマンドバス<br/>入力検証、権限と範囲、冪等性、<br/>別の人による承認、1トランザクション"]
  subgraph Capas["コマンドのレイヤー"]
    CORE["core: 標準機能"]
    PLUG["plugin: 追加モジュール"]
    LOC["local: 自社のカスタマイズ"]
  end
  REGLAS["独自ルール（JSONまたはコード）<br/>と階層別の設定"]
  INV["applyMovement<br/>変更できない移動記録 + 残高"]
  DB[("Postgres: 組織・荷主別のRLS、<br/>DELETEなし、改ざん検知つき監査ログ")]
  OUT[("イベントのOutbox")]
  W[ワーカー]
  EXT[ERP、ネットショップ、<br/>EDI取引先、運送会社]
  P --> BUS
  API --> BUS
  INT --> BUS
  MIG --> BUS
  IA -->|人が確認| BUS
  BUS --> CORE --> PLUG --> LOC
  LOC --> REGLAS --> INV --> DB
  BUS --> OUT
  W --> OUT
  W -->|署名つきWebhook、EDI 945、856、944、846| EXT
```

1. **書き込みはすべてコマンド**で、`receipt.receive_line`のような名前が付いています。画面、API、データ移行、外部連携、AIのどこから実行しても同じコマンドです。
2. **1つのコマンドは1つのトランザクション**です。変更、在庫の移動、監査ログ、イベントは、まとめて保存されるか、何も保存されないかのどちらかです。同じキーで再実行しても重複しないため、電波のない場所での作業や、外部連携の再試行が可能です。
3. **在庫は台帳**です。残高を直接編集することはなく、削除できない移動記録によってのみ変わります。間違いは別の移動記録で訂正します。
4. **カスタマイズしても業務フローは壊れません**。`plugin`と`local`のレイヤーや独自ルールは検証を追加できますが、権限、承認、監査ログ、データベースのルールを無効にすることはできません。

詳しくは[技術マニュアル](docs/ja/manuales/tecnico/estandar.md#1-1ページでわかるアーキテクチャ)をご覧ください。

---

## 言語

アプリは6言語・9種類から選べます：メキシコのスペイン語（`es-MX`）と中南米のスペイン語（`es-419`）、英語（`en`、`en-GB`）、簡体字中国語（`zh-CN`）、日本語（`ja`）、ポルトガル語（`pt-BR`、`pt-PT`）、ドイツ語（`de`）。言語は3つの段階で決まり、より個別の設定が優先されます。

1. **各ユーザー**は、ログイン時、メニュー、マイプロフィール、またはハンディのF7で自分の言語を選べます。選んだ言語はアカウントに保存され、どの端末でも引き継がれます。
2. **管理者**は、設定 → 言語でプラットフォームの言語を決めます。特定のユーザーの言語を決めて、本人が変えられないようにロックすることもできます。
3. **インストール**には既定の言語があります（`VITE_IDIOMA`、`TERMINAL_IDIOMA`、`IDIOMA_POR_DEFECTO`）。どれもなければメキシコのスペイン語です。

詳細と権限は[管理マニュアル](docs/ja/manuales/administracion/estandar.md#57-プラットフォームの言語と各ユーザーの言語)をご覧ください。

---

## マニュアル

どのマニュアルにも標準版と4つの業種版があり（技術マニュアルに自動車部品版はありません）、システムをどう合わせるかを、それぞれのスクリーンショットつきで紹介しています。

| マニュアル | 対象者 | 標準 | 薬局 | コールドチェーン | アパレル | 自動車部品 |
|---|---|---|---|---|---|---|
| ユーザー | 現場と監督者：全画面とハンディターミナルの全フロー | [標準](docs/ja/manuales/usuario/estandar.md) | [薬局](docs/ja/manuales/usuario/farmacia.md) | [コールドチェーン](docs/ja/manuales/usuario/frio.md) | [アパレル](docs/ja/manuales/usuario/moda.md) | [自動車部品](docs/ja/manuales/usuario/refacciones.md) |
| 管理者 | 倉庫、独自ルール、ロール、項目、レポートを設定する人 | [標準](docs/ja/manuales/administracion/estandar.md) | [薬局](docs/ja/manuales/administracion/farmacia.md) | [コールドチェーン](docs/ja/manuales/administracion/frio.md) | [アパレル](docs/ja/manuales/administracion/moda.md) | [自動車部品](docs/ja/manuales/administracion/refacciones.md) |
| 技術 | インストール、保守、開発をする人 | [標準](docs/ja/manuales/tecnico/estandar.md) | [薬局](docs/ja/manuales/tecnico/farmacia.md) | [コールドチェーン](docs/ja/manuales/tecnico/frio.md) | [アパレル](docs/ja/manuales/tecnico/moda.md) | — |

その他の資料：[本番運用](docs/ja/OPERACION.md) · [設計上の決定](docs/ja/DECISIONES.md) · [外部連携とEDI](docs/ja/integraciones.md) · [データ移行](docs/ja/migracion.md) · [AI](docs/ja/ia.md) · [セキュリティ](docs/ja/seguridad.md) · [コマンド一覧](docs/MAPA.md) · [全体の目次](docs/ja/README.md)

**インフラと予算の3段階の目安（小・中・大。出典つき）**：[docs/infraestructura.md](docs/ja/infraestructura.md)

**運用を止めずに変更を加え、コマンド・設定・コードに名前を付けるためのベストプラクティス**：[docs/manuales/buenas-practicas.md](docs/ja/manuales/buenas-practicas.md)

**アシスタント（チャットボット）と、フロー・業務プロセスのデザイナー（機能ごとに画面1枚）**：[docs/manuales/chatbot.md](docs/ja/manuales/chatbot.md) · [docs/manuales/disenador.md](docs/ja/manuales/disenador.md)

---

## プログラミング不要のインストール（Docker Compose）

**Docker**の入ったパソコンまたはサーバー（WindowsとmacOSはDocker Desktop、LinuxはDocker EngineとComposeプラグイン）と、約2GBの空きメモリが必要です。CIでも変更のたびに同じ手順を実行しており、30分を超えると失敗になります（`scripts/probar-instalacion.sh`）。

1. **プロジェクトをダウンロード**し（*Code → Download ZIP*ボタンまたは`git clone`）、そのフォルダーでターミナルを開きます。
2. **設定ファイルを作成**し、パスワードを**すべて**変更します。

   ```bash
   cp .env.example .env
   # .envを編集: POSTGRES_PASSWORDとWMS_APP_PASSWORDに、長くて互いに異なる値を設定
   ```
3. **起動**します。

   ```bash
   docker compose up -d
   ```

   初回はイメージのビルドとデータベースの作成が行われます。`http://localhost:8080/api/health`が`{"ok":true}`を返したら準備完了です。
4. **組織と最初の管理者を作成**します（パスワードの入力を求められます。10文字以上）。

   ```bash
   docker compose exec app node dist/cli/create-org.js --org MIEMPRESA --name "Mi Empresa"
   ```
5. **ログイン**します。`http://localhost:8080`を開き、ユーザー名`admin`で入ってください。管理者ロールには2段階認証が必須のため、有効にするよう求められます（スマートフォンの認証アプリを使います）。
6. **倉庫を設定**します。[管理者マニュアル](docs/ja/manuales/administracion/estandar.md)に沿って、倉庫、ゾーンとロケーション、品目、ユーザーを登録してください。手元のデータは**データ移行**（Migración）からExcelテンプレートで取り込むこともできます。
7. **毎日のバックアップを有効に**し、サーバーの外にもコピーします（[OPERACION.md](docs/ja/OPERACION.md)）。

   ```bash
   docker compose --profile backup up -d
   ```
8. **社外のネットワークから使う場合**は、HTTPS（Caddy、Nginx、またはホスティング側のプロキシ）の内側に置き、`.env`で`TRUST_PROXY=true`を設定します。データベースのポートは公開しないでください。

先にデータの入った状態を見たい場合は、[デモで試す](#デモで試す)をご覧ください。

---

## 開発者向け

必要なもの：Node 22、pnpm 10、Postgres 16。

```bash
pnpm install
cp .env.example .env                      # パスワードとURLを調整
createdb almacen
psql -d almacen -c "CREATE ROLE wms_app LOGIN PASSWORD 'la-de-WMS_APP_PASSWORD'"
set -a && . ./.env && set +a              # サーバーは環境変数を読む。.envは自動では読み込まれない
pnpm db:migrate
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm dev                                  # APIは:8080、Webは:5173
```

各フォルダーとパッケージの内容（サーバー、Web、ターミナルモード、機器用ゲートウェイとSDK、画面テスト、デスクトップ版）は[MAPA-DEL-REPO.md](MAPA-DEL-REPO.md)にまとめています。各パッケージのREADMEから生成しているので、内容が古くなりません。

コードを変更する前に、[AGENTS.md](AGENTS.md)（守るべきルールとコマンド）と[技術マニュアル](docs/ja/manuales/tecnico/estandar.md#17-レシピ機能の追加のしかた)（コマンド、ハンディターミナルのフロー、設定、ルール、マイグレーション、画面の追加方法）を読んでください。コミット前の確認は次のとおりです。

```bash
pnpm -r typecheck && pnpm lint && pnpm test && pnpm build
pnpm docs:generate        # コマンドを変更した場合: docs/MAPA.mdとdocs/openapi.jsonを更新
```

### デモで試す

```bash
pnpm db:seed                          # DEMO組織: 5つの倉庫とロール別のユーザー
pnpm simulate -- --rounds 5           # 人的ミスも含めた日々の運用
pnpm seed:nicho farmacia              # ほかにfrio、moda、refacciones、todos
pnpm seed:escala tienda -- --dia      # ほかにplaza、almacen
```

デモの5つの倉庫は、自動車部品、期限のある食品、2ブランドを扱うEC向け3PL、複合型の店舗（生鮮品と食料品・日用品）、規制医薬品を扱う薬局です。パスワードは一度だけ表示され、初回ログイン時に変更を求められます。

---

## ホスティング先と費用

どこで動かすかは自由です。Dockerと約2GBのメモリがあるマシン、またはNode 22とPostgres 16があれば動きます。監査ログの封印、イベントの配信、EDIフォルダーの読み取りなど常に動いている処理があるため、**スリープしないプロセスが必要**です。各社の現在の案内は次のとおりです（**2026年12月19日**に確認。料金は変わるため、契約前に必ずご確認ください）。

| 選択肢 | 公式ページの記載 | 使えるか | 出典 |
|---|---|---|---|
| Oracle Cloud Always Free（Ampere A1） | 合計2 OCPUとメモリ12GB、ディスク200GB、ボリュームバックアップ5つまで無料。7日間のCPU（95パーセンタイル）、ネットワーク、メモリの使用率がいずれも20%を下回ると、インスタンスが回収される場合がある | 使える。始めたばかりの段階や店舗向け。ただし、小さな倉庫では使用率が20%に届かず回収される可能性があるため、バックアップは外部に保存すること | [docs.oracle.com, Always Free Resources](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) |
| DigitalOcean Droplet（Basic） | 1 GiB / 1 vCPU / 25 GiB：月6米ドル。2 GiB / 1 vCPU / 50 GiB：月12米ドル。自動バックアップ：+20%（毎週）または+30%（毎日） | 使える。アプリとデータベースを同じマシンに置くなら2 GiBを推奨。毎週のバックアップ込みで月約14.40米ドル | [digitalocean.com/pricing/droplets](https://digitalocean.com/pricing/droplets) |
| Hetzner Cloud CX23 | 2 vCPU、4GB、40GB：月5.99ユーロ（付加価値税別）。確認した時点では、各プランが一時的に利用不可と表示されていた | 空きがあれば使える | [hetzner.com/cloud/cost-optimized](https://www.hetzner.com/cloud/cost-optimized) |
| Neon Free（データベースのみ） | プロジェクトごとに1GB、月100時間分のコンピュート（0.25 CUなら約400時間）、5分間使わないと停止、復元は6時間前まで、定期バックアップなし | 本番には使えない。ワーカーが毎秒データベースに問い合わせるため停止することがなく、400時間では1か月（730時間）に足りない | [neon.com/docs/introduction/free-plan](https://neon.com/docs/introduction/free-plan) |
| Render Free | Webサービスは15分間アクセスがないとスリープする。無料データベース（1GB）は30日で期限切れ。無料のワーカーはない | 本番には使えない。数日間のデモなら可 | [render.com/docs/free](https://render.com/docs/free) |

**無料枠での構成（月0米ドル）**

1. Oracle Cloudのアカウントを作り、ホームリージョンにUbuntuのAmpere A1インスタンス（例：2 OCPU、12GB）を作成します。
2. Dockerをインストールし、[プログラミング不要のインストール](#プログラミング不要のインストールdocker-compose)の手順に従います。
3. ドメインがあれば、CaddyでHTTPSを設定します（無料。Let's Encryptの証明書を自動取得）。ドメインの費用は別途かかります。
4. `backup`プロファイルを有効にし、暗号化されたバックアップを別の場所（別のクラウドや手元のパソコン）にコピーします。無料プランではインスタンスの継続は保証されません。

**低コストの構成（月およそ12～15米ドル）**：2GBのマシンを1台用意し（DigitalOceanの12米ドルに毎週のバックアップ20%を加えたもの、または空きがあればHetzner CX23）、同じ手順で設定して、バックアップは事業者の外に保存します。作業者が数十人いる物流センターでは、データベースを専用のマシンか有料のマネージドPostgresに分け、`pnpm bench -- --escenario almacen`で計測してください。

アカウントの作成や各社の規約への同意は、運用する方の判断で行ってください。このプロジェクトが特定の事業者を推奨することはありません。

運用規模別の予算の全体像（サーバー、ネットワーク、スキャナー、プリンター、バックアップ、サポート）：[docs/infraestructura.md](docs/ja/infraestructura.md)

---

## 動作要件と対応デバイス

**使うために必要なもの**：インストールできるWebアプリ（PWA）です。ブラウザーで開くだけで使え、Android、iOS、iPadOS、Windows、macOS、Linuxでは、アプリストアを通さずにホーム画面などへ「インストール」できます。電波がなくても動き、接続が戻ると同期します。

| デバイス | 必要なもの | 状況 |
|---|---|---|
| Androidのスマートフォン、タブレット | 最新のChrome。カメラでの読み取りはブラウザーの検出機能を使用 | Pixel 7のエミュレーション（Chromium）でテスト済み |
| iPhone、iPad | 最新のSafari。カメラでの読み取りはZXingを使用 | iPhone 14とiPadのエミュレーション（WebKit）でテスト済み |
| パソコン | 最新のChrome、Edge、Firefox、Safari | デスクトップ版のChromiumとFirefoxでテスト済み |
| スキャナーつきハンディターミナル（DataWedge搭載のZebra、Honeywell、その他のAndroid端末） | 末尾にEnterを送る**キーボードモード**のスキャナー、端末上のChrome | シミュレーションのスキャナーでテスト済み。実機でのテストはまだ |
| パソコン用のUSB・Bluetoothスキャナー | キーボードモード（HID） | キーボードとして動作。実機でのテストはなし |
| Zebra製（またはZPL互換）のラベルプリンター | ネットワーク接続、ポート9100、LPN用の4×6インチラベル | プリンターシミュレーターでテスト済み。実機でのテストはまだ |

アプリのビルドはChrome/Edge 87以降、Firefox 78以降、Safari 14以降（Vite 6のデフォルト設定）を対象としています。テストは各エンジンの現行バージョンで行っているため、ブラウザーは最新にしておくことをおすすめします。

カメラではCode 128、EAN-13、EAN-8、UPC-A、QR、Data Matrix、Code 39、ITFを読み取れます。スキャナーを使う場合は、そのスキャナーが対応するコードを読み取れます。

**ホスティングに必要なもの**：DockerとCompose、またはNode 22とPostgres 16。OSはLinux、macOS、Windows、CPUはx64またはARM64です（イメージは`node:22-alpine`をもとに作成）。

---

## シミュレーションの範囲と実機が必要な範囲

| 対象 | テストとデモ | 本番環境 |
|---|---|---|
| ハンディスキャナー | 5ms間隔のキー入力とEnter（Playwright） | キーボードモードのスキャナーなら何でも可。末尾にEnterを送るよう設定する |
| カメラ | Code 128の動画をChromiumの疑似カメラとして使用 | スマートフォンの背面カメラ |
| ラベルプリンター | `pnpm --filter @almacen/server printer:sim`がポート9100で待ち受け、ZPLを検証し、各ラベルを`.zpl`と`.svg`で保存 | ネットワーク接続のZPLプリンター。`printer.register`で登録する |
| Wi-Fiの電波 | `context.setOffline`でピッキングの途中に通信を切断 | オフライン時のキューは同じように動作する |
| EDI取引先とERP | 署名つきのテストメッセージとX12のサンプルファイル | 取引先ごとのAPIキー、署名用シークレット、マッピング。SFTPは`EDI_INBOX_DIR`にマウントする |
| AIアシスタント | `AI_PROVIDER=simulado`、ネットワークを使わない固定ルール | Anthropic、OpenAI、またはローカルのOllama。デフォルトで無効 |
| 冷蔵・冷凍庫の温度センサー | 未対応 | 入庫時に温度を記録する。連続監視については[コールドチェーンのマニュアル](docs/ja/manuales/tecnico/frio.md#31-部屋の継続的な監視)を参照 |
| はかり | ゲートウェイ上のTCP経由のシミュレーション（`ST,GS`形式）と、重量の手入力 | ゲートウェイ経由でUSB-COMまたはRS-232の実機を接続。実機でのテストはまだ |
| 固定式スキャナー、RFID、コンベヤー、表示灯、音声、ロボット（機器用ゲートウェイ） | `apps/gateway/src/simulators/`のシミュレーター（スキャナー、RFID、MQTT、表示灯、音声、VDA 5050、OPC UA、Modbus） | **外部ハードウェアはすべて、シミュレーターでしかテストしていません**。[機器ごとの未検証項目](docs/ja/manuales/equipos/README.md#13-テスト済みのものシミュレーションのもの)と[自動化](docs/ja/manuales/equipos/automatizacion.md)を参照 |
| 運送会社 | 出荷時に送り状番号を入力 | 運送会社との連携機能はなし（ERPまたはWebhook経由で行う） |

---

## セキュリティ

| リスク | 対策 | 場所 |
|---|---|---|
| 倉庫のデータを消される（アカウントの乗っ取り、操作ミス、ランサムウェア） | データベースがアプリに`DELETE`と`TRUNCATE`を許可しない。トリガーでも拒否。バックアップの復元をCIでテスト | `db/migrate.ts`、`wms.protect_table`、[OPERACION.md](docs/ja/OPERACION.md) |
| 従業員が在庫不足を「つじつま合わせ」する | 移動記録は変更不可。大きな調整には別の人の承認が必要。訂正は元の記録にひも付く | `core/inventory.ts`、`approval.decide` |
| 履歴を改ざんされる | SHA-256で連鎖的に封印し、検証できる監査ログ | `core/audit.ts`、`check.js` |
| 他社のデータや、隣のテナントのデータが見えてしまう | コード側の絞り込みに加え、組織単位・荷主単位のRLSをデータベースに設定 | `007_rls.sql`、`090_owner_rls.sql` |
| 権限の昇格 | コマンドごとの権限と、倉庫・荷主ごとの範囲をバスで確認 | `core/authz.ts`、`core/bus.ts` |
| 破壊的な操作の連発 | ユーザーを凍結、またはキーを失効させて通知 | `core/bus.ts` |
| パスワードの推測 | scrypt、試行回数によるロック、IPごとの制限、管理者は多要素認証が必須 | `http/app.ts`、`modules/security.ts` |
| 外部からの偽の指示や重複した指示 | 日時を含むHMAC署名、メッセージごとの一意なID、最小限の権限のキー、破壊的なコマンドは不可 | [外部連携](docs/ja/integraciones.md) |
| インジェクション | SQLは常にパラメーター化、スキーマ検証、厳格なCSP | `postgres.js`、`zod`、`http/security.ts` |
| シークレットの漏えい | 環境変数のみを使用。CIでgitleaksを実行 | `.env.example`、CI |
| 脆弱性のある依存パッケージ | バージョンを固定。CIで`pnpm audit`とsemgrepを実行 | `.github/workflows/ci.yml` |
| AIが何かを書き込む | デフォルトで無効。できるのは提案と試し実行だけで、確定するのは人 | [ia.md](docs/ja/ia.md) |

詳細とセキュリティ強化のガイド：[docs/seguridad.md](docs/ja/seguridad.md)。脆弱性の報告方法：[SECURITY.md](SECURITY.ja.md)。

---

## AIを使ったカスタマイズ

Claude、ChatGPT、Gemini、Copilot、Cursorなど、どのAIアシスタントでも、背景を伝えればルール、画面、外部連携の変更を手伝ってくれます。どんな倉庫か、何を変えたいかを説明し、下の表のファイルを渡してください。[AGENTS.md](AGENTS.md)は必ず渡しましょう。守るべきルールと、どのファイルを見ればよいかが書かれています（Claude Codeは`CLAUDE.md`を通じて自動で読み込みます）。

| やりたいこと | 渡すファイル |
|---|---|
| プログラミングなしで倉庫のルールを作る（「食品の上に化学品を置かない」など） | `docs/procesos/reglas-propias.md`、`docs/manual-reglas-propias.md`と、禁止したいことの例 |
| コードでルールを作る | `AGENTS.md`、`apps/server/src/local/ejemplo-regla.ts`、`apps/server/src/core/custom-rules-schema.ts` |
| 業務に独自のチェックを追加する | `AGENTS.md`、`apps/server/src/local/index.ts`、その業務のモジュールとテスト |
| コマンドや画面を追加する | `AGENTS.md`、`docs/MAPA.md`、いちばん近いモジュールまたはページとそのテスト |
| ハンディターミナルの手順を変える | プログラミングなし：カスタマイズ画面。プログラミングあり：`apps/server/src/modules/ui.ts` |
| 色とブランドを変える | `apps/web/src/lib/themes.ts` |
| ERPやネットショップとつなぐ | `docs/integraciones.md`、実際のメッセージの例、対象コマンドのスキーマ（`/api/meta`） |
| 別のシステムから在庫を取り込む | `docs/migracion.md`と、ファイルの最初の数行 |

そのままコピーして使える指示の例：

- 「AGENTS.mdを読んでください。私の倉庫では、CONTROLADOSクラスの在庫調整にメモの入力を必須にしたいです。本体のコードには手を入れず、localレイヤーで実装し、テストも書いてください。」
- 「docs/manual-reglas-propias.mdをもとに、水分の多い食品と乾燥食品を同じロケーションに棚入れできないようにするルールのJSONを書いてください。「独自ルール」（Reglas propias）画面で作成し、テストモードで試します。」
- 「これは私のネットショップの注文です（JSONを貼り付けます）。docs/integraciones.mdをもとに、order.createコマンド用のマッピングを作ってください。」

変更を受け入れる前に、差分を確認し、`pnpm -r typecheck`、`pnpm lint`、`pnpm test`を実行して、別ブランチでデモを使って試してください。完全なガイドは[技術マニュアル、19](docs/ja/manuales/tecnico/estandar.md#19-aiを使ったカスタマイズ)にあります。

---

## ライセンス

作者：**Adrian Azahid García Galicia**（[@AzahidGarcia](https://github.com/AzahidGarcia)）。開発にはAI（AnthropicのClaude）の支援を受けています。引用する際は[CITATION.cff](CITATION.cff)をご覧ください。

[Apache-2.0](LICENSE)。ゼロから設計しており、他社WMSの専有資料は一切含みません。[NOTICE](NOTICE)もご覧ください。

自由に使えるオープンソースソフトウェアです。ライセンス表示を残せば、商用も含めて使用、改変、再配布ができます。「現状のまま」提供され、保証はありません。運用を始める前に、テスト環境で自社のデータを使って試すのは、インストールする方の責任です（上の[実施済みのテスト](#pruebas-realizadas)を参照）。
