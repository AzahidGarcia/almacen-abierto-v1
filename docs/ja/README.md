<!-- fuente: docs/README.md 60bd331e72b1 -->
# almacen-abiertoのドキュメント

[Español](../README.md) · [English](../en/README.md) · [简体中文](../zh-CN/README.md) · **日本語** · [Português](../pt-BR/README.md) · [Deutsch](../de/README.md)

書かれたものすべての目次です。プログラミングをする人やAIアシスタントは、
[AGENTS.md](../../AGENTS.md)と[MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md)から始めてください。どちらも
1画面に収まります。利用者としてどこから始めればよいかを探しているなら：現場で作業する人や
監督者は**ユーザーマニュアル**へ。倉庫、ルール、ユーザーを設定する人は
**管理マニュアル**へ。インストールやプログラミングをする人は
**技術マニュアル**へ。どのマニュアルにも標準版と業種別の版があり、
同じシステムを別の種類の倉庫にどう合わせるかを示しています。

## マニュアル

| マニュアル | 対象 | 標準 | 薬局 | コールドチェーン | ファッションとEC |
|---|---|---|---|---|---|
| ユーザー | 現場作業と監督：すべての画面とすべてのRFフローを順を追って | [標準](manuales/usuario/estandar.md) | [薬局](manuales/usuario/farmacia.md) | [コールドチェーン](manuales/usuario/frio.md) | [ファッション](manuales/usuario/moda.md) |
| 管理 | 設定する人：倉庫、ロケーション、品目、設定、独自ルール、ロール、項目、レポート | [標準](manuales/administracion/estandar.md) | [薬局](manuales/administracion/farmacia.md) | [コールドチェーン](manuales/administracion/frio.md) | [ファッション](manuales/administracion/moda.md) |
| 技術 | インストール、保守、プログラミングをする人 | [標準](manuales/tecnico/estandar.md) | [薬局](manuales/tecnico/farmacia.md) | [コールドチェーン](manuales/tecnico/frio.md) | [ファッション](manuales/tecnico/moda.md) |

**アクセシビリティ（目標はWCAG 2.2 AA）：** [manuales/accesibilidad.md](manuales/accesibilidad.md)
ハイコントラスト、大きな文字、音、振動、ハンディターミナルの音声（指示の読み上げと
声による確認）、セッションの通知の有効にしかた、キーボードショートカット、
どのスクリーンリーダーを確認し、どれが実機でのテスト待ちか、
そしてaxeでのテスト方法を説明しています。

**何も壊さずに外観を変える（テーマ、テーマパッケージ、AIへの頼み方）：** [manuales/temas.md](manuales/temas.md)

**機器（プリンター、スキャナー、はかり、RFID、MQTT、Webhook、ゲートウェイとSDK）：** [manuales/equipos/README.md](manuales/equipos/README.md)
**スキャナー、プリンター、はかり、RFID、コンベヤー、音声、ライト、ロボットをつなぐ（ネットワークの知識なしで）：** [manuales/equipos/conectar-un-equipo.md](manuales/equipos/conectar-un-equipo.md)
**環境（本番、テスト、開発、履歴アーカイブ）と、ある環境から別の環境への設定の移し方：** [manuales/ambientes.md](manuales/ambientes.md)
**業務を止めずに変更を入れるためのベストプラクティス（変更の流れ、元に戻す方法、承認者、コマンド・設定・コードの名前、チェックリスト）：** [manuales/buenas-practicas.md](manuales/buenas-practicas.md)
**AIアシスタント（チャットボット）：各機能とそのスクリーンショット、誰が何をできるか、AIプロバイダーや自前のモデルの選び方：** [manuales/chatbot.md](manuales/chatbot.md)
**ハンディターミナルのフローとシステムのプロセスのデザイナー。機能ごとに1枚のスクリーンショットつき：** [manuales/disenador.md](manuales/disenador.md)

各業種のシナリオは`pnpm seed:nicho <farmacia|frio|moda|refacciones>`で投入し、
各マニュアルのスクリーンショットはそこから、それぞれのテーマで撮っています
（ブランチ`capturas`、`<variante>/<escritorio|tableta|celular>/`。[スクリーンショットの場所](#スクリーンショットの場所)を参照）。自動車部品には
シナリオ、テーマ（taller、El Pistón）、スクリーンショットがあり、マニュアルは
同じ構成で追加します。

以前のマニュアル。新しいマニュアルに置き換わりましたが、移行が終わるまで
残しています：[業務](manual-operacion.md)、
[管理](manual-administracion.md)、
[独自ルール](manual-reglas-propias.md)（独自ルールの作成、テスト、有効化の
手順を業種別の例つきで）、
[技術](manual-tecnico.md)（現在は新しいマニュアルへ案内しています）。

## 運用と意思決定

| ドキュメント | 内容 |
|---|---|
| [OPERACION.md](OPERACION.md) | バックアップ、復元、アップデート、監視、鍵のローテーション、インシデントからの復旧 |
| [infraestructura.md](infraestructura.md) | 3段階（低、中、高）のインフラ予算：サーバー、ネットワーク、現場の機器、バックアップ、監視、セキュリティ、サポート。初期費用と月額をUSDとMXNで出典つきで示し、節約の方法も |
| [DECISIONES.md](DECISIONES.md) | なぜこう作られ、こう設定されているのか。そしてプロジェクトのオーナーが決めるべき未決の事項 |
| [adr/](../adr/) | アーキテクチャ決定記録：[0001 モジュラーモノリス](adr/0001-monolito-modular-postgres.md)、[0002 コマンドのレジストリ](adr/0002-registro-de-comandos.md)、[0003 ライセンス](adr/0003-licencia-apache.md)、[0004 軸としてのセキュリティ](adr/0004-seguridad-como-eje.md)、[0005 Webフレームワーク](adr/0005-framework-web.md)、[0006 ホスティング](adr/0006-hospedaje.md)、[0007 Postgresのワーカー](adr/0007-worker-de-trabajos-en-postgres.md)、[0008 RLSつきの単一スキーマ](adr/0008-esquema-unico-con-rls.md)、[0009 ホットパスのRustとデスクトップアプリ](adr/0009-rust-rutas-calientes.md)、[0010 外部機器](adr/0010-equipos-externos.md) |

## 倉庫のプロセス（調査と現状）

どのドキュメントも、導入コンサルタントが書くようにプロセスを説明しています：
バリエーション、現場での例外、担当者、設定するもの、公開されている出典、
前後のギャップ分析表、そして残っていること。

| プロセス | ドキュメント |
|---|---|
| ロケーション、品目、単位、容量 | [procesos/ubicaciones.md](procesos/ubicaciones.md) |
| 入荷：入庫、品質管理、隔離在庫、棚入れ | [procesos/entradas.md](procesos/entradas.md) |
| 在庫管理：棚卸、在庫調整、状態、保留、在庫移管、補充 | [procesos/inventario.md](procesos/inventario.md) |
| ピッキングと梱包：ウェーブ、方式、欠品、カートン割り | [procesos/surtido.md](procesos/surtido.md) |
| トラック積み込みと出荷 | [procesos/carga.md](procesos/carga.md) |
| ヤードとバース | [procesos/patio.md](procesos/patio.md) |
| 作業管理：作業標準、生産性、間接時間 | [procesos/labor.md](procesos/labor.md) |
| 返品、VAS、キット、3PL請求 | [procesos/devoluciones-vas.md](procesos/devoluciones-vas.md) |
| コンテナ：LPN、サブLPN、箱、パレット、SSCC | [procesos/contenedores.md](procesos/contenedores.md) |
| 保管ルール：ファミリー、グループ、区分保管、FIFO/FEFO | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |
| 独自ルール：エンジン、フックポイント、テンプレート | [procesos/reglas-propias.md](procesos/reglas-propias.md) |
| プログラミング不要の管理：レポート、ロール、項目、オフライン | [procesos/administracion.md](procesos/administracion.md) |
| 規模：コンビニ、ショッピングモール、物流センター | [procesos/escalas.md](procesos/escalas.md) |
| 業種：19種類の倉庫、実際の商品とシナリオ | [procesos/nichos.md](procesos/nichos.md) |

## 外部連携、データ移行、AIの活用

| ドキュメント | 内容 |
|---|---|
| [integraciones.md](integraciones.md) | エンベロープと署名つきの受信箱、バージョン管理されたマッピング、EDI X12（940、943、944、945、856、846）、SFTP、Webhook |
| [migracion.md](migracion.md) | 読み込みの順序、Excel/CSVのテンプレート、試し実行での検証、適用と元に戻す |
| [ia.md](ia.md) | 組み込みの統計、任意のAIアシスタント（既定ではオフ）、AIアシスタントでコードを合わせ込む方法 |
| [../AGENTS.md](../../AGENTS.md) | 破ってはいけないルール、コマンド、変更の内容に応じてどのファイルを見るか。人とAIアシスタントの両方向け（`CLAUDE.md`が読み込みます） |
| [../MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md) | 1画面：タスクごとの始め方、パッケージ、フォルダー（自動生成） |
| [../llms.txt](../../llms.txt) | AIアシスタント向けのドキュメント全体の目次（llmstxt.orgの形式、自動生成） |
| [lectura.md](lectura.md) | プロジェクトを読みやすく保つ方法、読むのにかかるコスト（`pnpm docs:costo`）、CIが確認すること |

## セキュリティとコンプライアンス

| テーマ | 場所 |
|---|---|
| 脅威モデル、層ごとの対策、ハードニングのガイド | [seguridad.md](seguridad.md) |
| アクセシビリティ WCAG 2.2 AA：補助機能、スクリーンリーダー、axeによるテスト | [manuales/accesibilidad.md](manuales/accesibilidad.md) |
| 脆弱性の報告のしかた | [../SECURITY.md](../../SECURITY.ja.md) |
| 封印された監査ログ、削除なし、RLS | [技術マニュアル、5と6](manuales/tecnico/estandar.md#5-チェーン化された監査ログ) |
| 業種ごとの規制（食品のNOM-251、薬局のCOFEPRISと規制医薬品、化学品のNOM-005とNOM-018、自動車輸送の重量のNOM-012。いずれもメキシコの公的基準） | [procesos/nichos.md](procesos/nichos.md)と[procesos/carga.md](procesos/carga.md) |
| 危険物と食品の区分保管 | [procesos/reglas-almacenaje.md](procesos/reglas-almacenaje.md) |

ドキュメントのどの部分も、法律や規制に関する助言ではありません。規格の要約は
公開されている出典にもとづき、出典を示しています。

## コードから生成されるリファレンス

手で編集しません。最新でないとCIが失敗します（`pnpm docs:check`）。

| ファイル | 内容 |
|---|---|
| [MAPA.md](../MAPA.md) | すべてのコマンドとクエリを1つの表に：何をするか、権限、承認が必要か、破壊的か、ファイルで読み込めるか、その層 |
| [openapi.json](../openapi.json) | OpenAPI 3.1による完全なAPI（インストールした環境の`GET /api/openapi.json`でも見られます） |
| [referencia/comandos/](../referencia/comandos/README.md) | モジュールごとに1ページで、各コマンドとクエリ：説明、権限、型と例つきの入力、承認が必要か、破壊的か、そのコードに見られるエラー |
| [referencia/ajustes.md](../referencia/ajustes.md) | 多階層の設定のカタログ：キー、設定できる階層、既定値、説明 |
| [referencia/permisos.md](../referencia/permisos.md) | 権限と既定のロール、そしてどのロールがどの権限を持つか |
| [referencia/base-de-datos.md](../referencia/base-de-datos.md) | 移行済みデータベースのテーブルと列。領域ごとのER図（Mermaid）つき |
| [referencia/eventos.md](../referencia/eventos.md) | Webhookに届くoutboxのイベントと、外部機器のコントラクト |
| [CAMBIOS.md](CAMBIOS.md) | 日ごとの変更内容。コミットメッセージから取ったもの |

**自動で更新されるもの。** この表のすべてと、ユーザーマニュアルにあるハンディターミナルの
ステップの表は、`pnpm docs:generate`でコードから作られます。元になるのは、
登録済みのコマンド、設定、既定のロール、移行済みのデータベース
（各テーブルの説明つき）、コミット履歴です。誰も更新を覚えておく
必要はありません。どのブランチへのプッシュでも、ワークフロー
`.github/workflows/docs.yml`が再生成し、変わっていれば同じブランチにコミット
`docs: regenerada`を上げます。`main`では、CIは確認するだけで、古いものが入ってきたら
失敗します。新しいコマンド、クエリ、設定に説明がない場合も失敗します。
そこからページが作られるからです。

**手で書き続けるもの。** マニュアル（ユーザー、管理、
技術、アクセシビリティ、機器）、プロセス、外部連携、データ移行のガイド、
ADR、そしてこの目次は、理由と手順を説明するものであり、
コードからは作れません。変更がフローに影響するなら、同じコミットでマニュアルを
更新してください。何が変わったか（名前、項目、権限、設定）は自動生成のリファレンスが
教えてくれるので、漏れはありません。詳しくは
[技術マニュアル、15.3](manuales/tecnico/estandar.md#153-自動生成されるドキュメント)。

## パフォーマンスとテスト

| テーマ | 場所 |
|---|---|
| 規模ごとの目標と結果（品目4,000の店舗、テナント50のショッピングモール、品目50,000の物流センター） | [procesos/escalas.md](procesos/escalas.md) |
| 計画のベンチマーク（同時に10,000件の移動、2,000明細のウェーブ、エラーを含む50,000品目） | [技術マニュアル、14](manuales/tecnico/estandar.md#14-テスト) |
| 画面のテスト、シミュレーションのスキャナー、偽のカメラ、オフライン | [../apps/e2e/README.md](../../apps/e2e/README.ja.md)と[その詳細](manuales/tecnico/pruebas-de-pantallas.md) |
| axeによるアクセシビリティのテスト（WCAG 2.2 AA）、キーボード、200 %の文字、ハンディターミナルでの44 px | [manuales/accesibilidad.md、6](manuales/accesibilidad.md#6-テストの方法) |
| CIとそのジョブ | [技術マニュアル、15](manuales/tecnico/estandar.md#15-ci) |

## 画像

`docs/img/<variante>/<tamaño>/<pantalla>.png`。バリエーションは`estandar`、
`farmacia`、`frio`、`moda`、`refacciones`、サイズは`escritorio`、`tableta`、
`celular`です。CIが架空のデータで撮ります。
[技術マニュアル、18](manuales/tecnico/estandar.md#18-マニュアルのスクリーンショット)を参照してください。

### スクリーンショットの場所

- **`main`にはありません。** ワークフロー`.github/workflows/capturas.yml`が、
  リポジトリのブランチ[`capturas`](https://github.com/AzahidGarcia/almacen-abierto-v1/tree/capturas)に
  `<variante>/<tamaño>/<pantalla>.png`として公開します（約570
  枚：5つのバリエーション × デスクトップ、タブレット、スマートフォン、さらに標準バリエーションで
  AIアシスタントとデザイナーの機能ごとに1枚）。
- **GitHubではそのまま表示されます。** READMEとマニュアルは、そのブランチの完全な
  アドレス
  （`https://github.com/AzahidGarcia/almacen-abierto-v1/blob/capturas/<variante>/<tamaño>/<pantalla>.png?raw=true`）
  でリンクしているので、GitHubでマニュアルを開けば表示されます。リポジトリが
  非公開のあいだは、アクセス権があってログインしている人にしか見えません。
- **オフライン。** `pnpm capturas:bajar`（スクリプト
  [`scripts/bajar-capturas.sh`](../../scripts/bajar-capturas.sh)）は、ブランチ
  `capturas`を`docs/img/`にコピーし、自分のコンピューターで見られるようにします。`docs/img/`は
  `.gitignore`に入っているので、`main`には決して上がりません。
- **画面を変えた場合**、`main`にマージするとスクリーンショットのワークフローが撮り直し、
  ブランチを置き換えます。各画像の名前は固定なので、リンクは変わりません。
- **自動チェック。** `pnpm docs:enlaces`は、READMEとdocsの各内部リンクが
  存在するファイルと見出しを指していること、リンクされた各スクリーンショットの形が
  正しいこと（ブランチをダウンロードしていれば、存在すること）を確認します。
  CIのテストのジョブで実行され、CIはすべてのブランチをダウンロードするので、そこでは存在まで
  確認します。新しいスクリーンショットは、それを追加するブランチの上でスクリーンショットの
  ワークフローが動いたときに現れます。そのせいでCIが赤になったら、スクリーンショットの
  ワークフローが終わってからもう一度実行してください。
