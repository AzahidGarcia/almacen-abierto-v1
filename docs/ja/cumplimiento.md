<!-- fuente: docs/cumplimiento.md 4f7504b24417 -->
# 計画「WMS libre: research y plan de trabajo」の達成状況

[Español](../cumplimiento.md) · [English](../en/cumplimiento.md) · [简体中文](../zh-CN/cumplimiento.md) · **日本語** · [Português](../pt-BR/cumplimiento.md) · [Deutsch](../de/cumplimiento.md)

計画（2026年12月19日のClaude Doc）とリポジトリにあるものとの
トレーサビリティマトリクスです。各行は、計画が何を求めたか、どの状態にあるか、
根拠がどこにあるか、そして正直な注記を示します。

**確認したベース：** ブランチ `ola7-union`（第1〜第7ウェーブを統合、2026年12月23日）。
このマトリクスは第3ウェーブで `fase-9` の上に作られました。その後の各ウェーブが
行を追加し、第1節のまとめの表は各表から数え直しています
（ブロックごとに1行、各行をその状態で数える）。

**確認の方法。** 各根拠は、ほかのドキュメントから写すのではなく、
コードを読むか、このマシンでテストを実行して確かめました：

- `pnpm -r typecheck`、`pnpm lint`、`pnpm --filter @almacen/web build`：成功。
- 実際のPostgresを使ったサーバーのテスト（`TEST_DATABASE_NAME=<propia> npx vitest run`）：
  第3ウェーブでは28ファイル・422件、第7ウェーブの統合時（`ola7-union`）は42ファイル・610件がすべて成功。
  Web 32件、ゲートウェイ103件、SDK 7件も成功。
- このマシンでのフルサイズの `pnpm bench`：結果は第9節。
- Playwrightのテスト（`apps/e2e`）は**ここでは実行できません**（ブラウザーが
  インストールされていません）。CIが、Chromium、Firefox、WebKitで、
  スマートフォン、タブレット、デスクトップについて実行します。根拠がそれらのテストである場合、
  行にその旨を書いています（「CI」）。

**状態。**

| 状態 | 意味 |
|---|---|
| 対応済み | 実装済みで、それを示す自動テスト、CIのジョブ、または確認済みのコードがある。 |
| 一部対応 | 存在するが、計画が求めたものの一部が足りない（どこが足りないかを書く）。 |
| 未対応 | 存在しない。 |
| シミュレーション | 代わりのもの（エミュレートしたブラウザー、シミュレートしたプリンター、固定ルールのAI、人の代わりのスクリプト）でテストした。代わりのものに対しては動くが、実際の機器や人での検証が残っている（第7節）。 |

テストは `archivo` › "nombre de la prueba" の形で引用します。特に断りがなければ、すべて
`apps/server/test/` にあります。テスト名はコードのとおりスペイン語のままにしています。

---

## 1. まとめ

| 計画のブロック | 行数 | 対応済み | 一部対応 | 未対応 | シミュレーション |
|---|---|---|---|---|---|
| フェーズ0〜8：成果物（第2節） | 67 | 58 | 7 | 0 | 2 |
| フェーズ0〜8：完了基準（第2節） | 13 | 9 | 2 | 0 | 2 |
| 商用WMSとの差別化（第3節） | 9 | 6 | 2 | 0 | 1 |
| セキュリティ：脅威、対策、一括削除（第4節） | 32 | 31 | 1 | 0 | 0 |
| アーキテクチャ、データ、外部連携、データ移行、スタック（5.1〜5.5） | 40 | 34 | 3 | 2 | 1 |
| 引き継いだ注意点、リスク、判断（5.6と5.7） | 27 | 19 | 6 | 0 | 2 |
| 設定、カスタマイズ、訂正、AI（チャットボットを含む）（6.1〜6.4） | 37 | 30 | 6 | 0 | 1 |
| *元の計画の小計* | *225* | *187* | *27* | *2* | *9* |
| 計画のあとにフェーズ内で追加された依頼：RFコマンドごとの速度（第4ウェーブ）、SQLでの移動（第6ウェーブ）、テーマパッケージ（第6ウェーブ） | 3 | 2 | 1 | 0 | 0 |
| アクセシビリティ WCAG 2.2 AA（5.8、第4ウェーブ） | 15 | 12 | 2 | 1 | 0 |
| 外部機器：サーバー、ゲートウェイとSDK、画面（5.9〜5.11、第5ウェーブ） | 46 | 33 | 1 | 0 | 12 |
| 自動で更新されるドキュメント（5.12、第6ウェーブ） | 7 | 7 | 0 | 0 | 0 |
| 環境：本番、テスト、開発、アーカイブ（6.5、第6ウェーブ） | 6 | 5 | 1 | 0 | 0 |
| 予算と変更のベストプラクティスを備えたインフラ（5.13、第7ウェーブ） | 8 | 7 | 1 | 0 | 0 |
| オブザーバビリティ：ログ、トレース、エラー、メトリクス（5.14、第7ウェーブ） | 13 | 12 | 1 | 0 | 0 |
| 画面からのフローとコマンドのデザイナー（6.6、第7ウェーブ） | 10 | 9 | 1 | 0 | 0 |
| システムのプロセスのデザイナー（6.7、第8ウェーブ） | 9 | 7 | 2 | 0 | 0 |
| ロケーションごとの安全基準：高いラック、重量、寸法（6.8、第8ウェーブ） | 9 | 8 | 1 | 0 | 0 |
| ターミナルモード：SSHまたはtelnetでのVT100/VT220端末（5.15、第8ウェーブ） | 9 | 8 | 0 | 0 | 1 |
| AIアシスタントのセキュリティ：許可リスト、トークン、ブロック（6.9、第8ウェーブ） | 9 | 9 | 0 | 0 | 0 |
| **合計** | **369** | **306** | **38** | **3** | **22** |

3つの「未対応」は、Shopify、WooCommerce、Odoo向けの既製コネクター
（計画ではv1のあとに回していた）、データベースからデータベースへのデータ移行、
実機でのスクリーンリーダーのテスト（5.8）です。外部機器の12件の
「シミュレーション」は、シミュレーターでテストし、実機への接続が残っている
機器です：Zebraプリンター、シリアルとTCPのスキャナーとはかり、RFID、MQTT、
VDA 5050のロボット、OPC UAとModbus TCPのPLC、ライト、音声、
ブラウザーに直接つなぐスキャナーとはかり。

完全でないもののうち、特に重いもの：

1. **人と実機での検証**（フェーズ2、5、8の基準）：
   トレーニングを受けていない人によるテスト、物理的なハンディターミナル、実際のiPhone、
   実際のZebraプリンター、部外者によるインストール。
   すべてシミュレーションです（第7節）。
2. **マニュアルのスクリーンショット**：CIで作成し、ブランチ `capturas` に
   公開しています。マニュアルとREADMEは絶対アドレスでリンクしています
   （第7ウェーブ）。各スクリーンショットが本文の説明どおりのものを示しているか、目で確認する作業が残っています。
3. **ネイティブが読んでいない翻訳**：画面、サーバーのメッセージ、ドキュメントは
   英語、簡体字中国語、日本語、ブラジルポルトガル語、ドイツ語に対応済みです
   （完全なカタログは `apps/web/src/idiomas/` と `apps/server/src/idiomas/`、
   ドキュメントは `docs/<idioma>/`）。ただし、ネイティブスピーカーはまだ誰も読んでいません。
4. **データベースからデータベースへのデータ移行**（ステージングテーブルまたは直接接続）は存在しません。
   ファイルによる移行だけです。
5. **macOSとWindowsでのDocker**は未テストです。CIはLinuxでのみインストールします。

この確認で見つかり、ここですでに修正した2つの点：保管ルールの統合以来、
パフォーマンスのベンチマークが2つの基準を満たしていなかったこと（第9節）、
そして技術マニュアルのカスタマイズの例で、独自のメッセージではなく
「予期しないエラー」が表示されていたことです。

---

## 2. フェーズ、成果物、完了基準

### フェーズ0：判断と骨組み

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| GitHubの非公開リポジトリ | 対応済み | チャンネルのメモリー、`README.md`（"repositorio privado"） | GitHubに対しては確認していません（このブランチはGitHubに触れません）。 |
| モノレポ `apps/server`、`apps/web`、`packages/core` | 一部対応 | `pnpm-workspace.yaml`、`apps/server`、`apps/web`、`apps/e2e` | `packages/core` はありません。コアは `apps/server/src/core` にあり、WebはスキーマをJSON Schemaとして `/api/meta` から受け取ります。動作は同じですが、計画は共有パッケージとして求めていました。 |
| Docker Compose | 対応済み | `docker-compose.yml`（db、app、プロファイル `backup`）、`Dockerfile` | ワーカーはコンテナ `app` の中で動きます（`src/index.ts` が `startWorker` を呼ぶ）。`WORKER_ONLY=true` で分離できます。 |
| 保護されたブランチつきのCI | 一部対応 | `.github/workflows/ci.yml`：ジョブ test、e2e、security、rendimiento、respaldo、respaldo-externo、pitr、sbom、instalacion、docker | CIは存在し、失敗すればブロックします。ブランチの保護はGitHubの設定で、ここからは見えません。 |
| ライセンスのADR | 対応済み | `docs/adr/0003-licencia-apache.md` | |
| フレームワークのADR | 一部対応 | `docs/adr/0001-monolito-modular-postgres.md`、`0002-registro-de-comandos.md` | Hono + postgres.js + zodを定めたADRはありません。計画は「フェーズ0で決める」としてDrizzleを提案していました。実際にはpostgres.jsでSQLを使い、その理由は書かれていません。 |
| 無料ホスティングのADR | 一部対応 | `docs/manual-administracion.md`（「無料プラン」の段落、Neon） | ADRはありません。想定コストはREADME（「ホスティング先と費用」）と `docs/infraestructura.md` にあります。引き継いだ注意点を参照。 |
| プロジェクトの `CLAUDE.md` | 対応済み | `CLAUDE.md`（`AGENTS.md` を読み込む）、`docs/ia.md` のプロンプト | プロンプトの例は「引き継いだ注意点」の節のために追加しました。第8ウェーブからは `docs/ia.md` にあり、ルールは `AGENTS.md` にあります。 |
| **完了：** `docker compose up` でLinux、macOS、Windowsのすべてが起動し、CIが成功する | 一部対応 | CIのジョブ `instalacion`（`scripts/probar-instalacion.sh`）と `docker` | LinuxはCIで確認済み。macOSとWindowsは未テスト（第7節）。ローカル：型、lint、422件のテスト、ビルドが成功。 |

### フェーズ1：コア

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| レイヤーつきのコマンドバスとコマンド登録 | 対応済み | `src/core/registry.ts`、`src/core/bus.ts`、`cumplimiento.test.ts` › "una capa local agrega validaciones y resultados, pero su reemplazo no se salta esquema, permisos ni saldos" | レイヤーのテストはこのブランチで追加しました。以前は直接のテストがありませんでした。 |
| 冪等性 | 対応済み | `core.test.ts` › "idempotencia: repetir con la misma llave no duplica"、`administracion.test.ts` › "el mismo comando reenviado con su llave (la red se cayó a la mitad) se aplica una sola vez" | |
| アウトボックス | 対応済み | `wms.outbox_event`、`src/worker.ts`（`publishOutbox`）、`cumplimiento.test.ts` › "si el destino falla se reintenta…" | |
| チェーン化した監査ログ | 対応済み | `src/core/audit.ts`、`core.test.ts` › "sella la cadena y detecta alteraciones" | |
| ユーザー、ロール、倉庫ごとの権限範囲 | 対応済み | `core.test.ts` › "un operador con alcance en WH1 no puede mover en otro almacén"、"nadie da más permisos de los que tiene" | 荷主ごとの権限範囲：`escalas.test.ts`（商業施設）。 |
| MFA | 対応済み | `http.test.ts` › "el segundo factor funciona y es obligatorio cuando se activa"、"si el rol exige MFA y no lo tiene, solo puede activarlo" | |
| 組織、倉庫、ロケーション、品目 | 対応済み | `src/modules/setup.ts`、`locations.ts`、`ubicaciones.test.ts` | |
| 移動記録の台帳と在庫数 | 対応済み | `src/core/inventory.ts`（`applyMovement`）、`core.test.ts` › "el libro de movimientos es inmutable"、"los saldos siempre cuadran con el libro de movimientos" | `ledgerMatchesBalances` は、ほぼすべてのテストファイルの最後で確認しています。 |
| DELETEのブロック | 対応済み | `core.test.ts` › "el rol de la app no tiene permiso de borrar"、"ni el dueño del esquema puede borrar: los triggers lo impiden"、`http.test.ts` › "el diagnóstico confirma que la app no puede borrar" | |
| 多階層の設定のリゾルバー | 対応済み | `src/core/config.ts`、`core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| 拡張ポイント | 対応済み | `r.extend`（レイヤー `plugin`/`local`）、独自ルールのエンジン、`reglas-propias.test.ts` › "ejemplo: máximo 2 artículos distintos por ubicación de surtido" | |
| **完了：** 繰り返したコマンドが効果を重複させない | 対応済み | 冪等性を参照 | |
| **完了：** 管理者が倉庫を削除できない | 対応済み | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona"（同じ人は承認できず、承認にはMFAが必要） | |
| **完了：** 10,000件の同時の移動で在庫数の整合性が取れる | 対応済み | `src/cli/bench.ts` のテスト1、CIのジョブ `rendimiento`、第9節（17秒、毎秒589件、在庫数の整合性あり） | |
| 予算つきのハンディターミナルのコマンドごとの速度（アイドル時と50件同時でのp50/p95） | 一部対応 | `src/cli/bench-rf.ts`（`pnpm bench` のパート6、`pnpm bench -- --rf`）、予算は `src/cli/presupuestos-rf.json`、表は標準技術マニュアルの15.1節 | 14のコマンドを測定。アイドル時はすべて満たします（最大21 ms）。50件同時では、NodeとPostgresで共有する4 CPUで、ピッキングのp50が予算100 msに対して124 ms。Nodeのプロセスはコア1つを使い切ります。より多いCPU（別のマシンのデータベースか2つのインスタンス）での測定が残っています。CIではこれらの行は報告するだけです。 |
| 通常の経路を予備にした、データベースへの1往復での移動（SQL関数）（第6ウェーブ） | 対応済み | `inventory.move` のハンドラー（`core/mover-rapido.ts`）から呼ぶ `wms.mover_rapido`（移行200）、`mover-paridad.test.ts`（高速経路の有無でデータベースが同一になる）、`mover-guardia.test.ts`（宣言されていない移動の検証を追加するとテストが失敗する） | 倉庫ごとに `inventory.move_fast_path` でオフにできます。測定値：第9節と技術マニュアル15.2。 |

### フェーズ2：入荷

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| ASNと、ASNのない発注書 | 対応済み | `entradas.test.ts` › "orden de compra sin ASN, recibida por caja…"、"un ASN se recibe en varias entregas parciales" | |
| ブラインド入庫とASNに対する入庫 | 対応済み | `entradas.test.ts` › "recepción ciega y tarima completa (LPN) de un escaneo"、`inbound.test.ts` › "recibe, sugiere acomodo y cierra con diferencias" | |
| LPN | 対応済み | `contenedores.test.ts`（入れ子のLPN、箱、パレット、SSCC） | |
| 簡単な品質管理 | 対応済み | `entradas.test.ts` › "retención por política de la clase, muestra por porcentaje, dictamen parcial…" | 簡単なもの以上です：仕入先ごとの抜き取り、隔離在庫、一部合格の判定。統計的なAQLはありません（`docs/procesos/entradas.md` の未対応事項）。 |
| プレビューつきの編集できる棚入れルール | 対応済み | `entradas.test.ts` › "vista previa y liberación manual por el supervisor"、`reglas-propias.test.ts` › "lo pesado se sugiere abajo…"、"simulación antes de activar" | |
| 棚入れ作業 | 対応済み | `inbound.test.ts` › "acomoda desde la tarea y pide motivo si cambia de ubicación"、`entradas.test.ts` › "el operador deja la tarea a medias y otra persona la termina" | |
| **完了：** トレーニングを受けていない人が、スマートフォンからパレット1枚を2分以内に入庫して保管する | シミュレーション | RFフロー「パレット入庫」と「パレット棚入れ」（`src/modules/ui.ts`）：バース＋LPN、次にLPN＋ロケーション（必須のスキャン4回）、`apps/e2e/tests/app.spec.ts` › "el operador mueve inventario con la pantalla RF"（CI） | 人では行っておらず、時間も計っていません。第7節を参照。 |

### フェーズ3：在庫

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 手動の移動 | 対応済み | `inventory.move`、`core.test.ts` › "no permite sacar más de lo que hay" | |
| 理由つきの在庫調整としきい値を超えたときの承認 | 対応済み | `inventario.test.ts` › "el motivo del catálogo define categoría y dirección"、"el valor del ajuste pide aprobación y arriba del nivel 2 solo aprueba gerencia" | |
| 不足として数えない人為的ミスの訂正 | 対応済み | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante"、`inventario.test.ts` › "un ajuste mal hecho se revierte y no cuenta como merma neta" | |
| ロット、シリアル、FEFOによる期限管理 | 対応済み | `outbound.test.ts` › "asigna FEFO, surte por ola, empaca y embarca"、`reglas.test.ts` › "FEFO, FMFO y por código de lote…" | |
| 在庫ステータス（利用可、隔離、破損） | 対応済み | `inventario.test.ts` › "cambio de estado con motivo; liberar lo hace otra persona" | |
| マルチ荷主 | 対応済み | `inventario.test.ts` › "cambio de dueño (3PL) con aprobación…"、`escalas.test.ts`（商業施設） | |
| ABC別とロケーション別の循環棚卸 | 対応済み | `inventario.test.ts` › "el programa genera los conteos del día una sola vez y respeta A ≤ B ≤ C"、`counts.test.ts` › "conteo ciego con reconteo…" | |
| **完了：** 差異のある棚卸が、棚卸とユーザーまでたどれる在庫調整を作る | 対応済み | `cumplimiento.test.ts` › "el ajuste apunta al plan de conteo, al resultado, a quien contó y a quien aplicó" | テストはこのブランチで追加しました。コードはもともとそうしていました。 |

### フェーズ4：出荷

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 出荷オーダー | 対応済み | `outbound.test.ts`、`surtido.test.ts` | |
| FIFO / FEFOでの在庫引当 | 対応済み | `reglas.test.ts` › "FEFO, FMFO y por código de lote; el cliente puede tener su propia rotación" | LIFOと顧客ごとの最低残存期限にも対応しています。 |
| 「最も近いロケーション」での在庫引当 | 一部対応 | ロケーションの `pick_sequence` と、作成時の蛇行順（`ubicaciones.test.ts` › "vista previa con máscara, serpentina…"） | 巡回順であって距離ではありません。X/Y座標はありません。 |
| オーダー別、バッチ、ウェーブ、ゾーン別のピッキング | 対応済み | `surtido.test.ts` › "cluster…"、"zona en relevo…"、"sin ola…"、"plantilla por cliente…" | |
| スキャンで検証する梱包 | 対応済み | `surtido.test.ts` › "sugerencia de caja, empaque pieza por pieza, tarima con cajas…" | |
| 出荷 | 対応済み | `outbound.test.ts`、`loads.test.ts`（積み込み、封印、出発） | |
| PDFとZPLのラベル | 対応済み | ZPL：`labels.test.ts` › "acepta la etiqueta que genera el sistema y la dibuja"。PDF：ブラウザーから印刷またはPDFとして保存するSVG表示（クエリ `view.label`。積み込みの書類はHTML、`load-documents.ts`） | 計画には「ブラウザーからPDF」とあり、そのとおりです。 |
| 簡単な返品 | 対応済み | `outbound.test.ts` › "una devolución dañada no regresa a disponible"、`returns.test.ts`（完全なRMA） | |
| **完了：** 2,000行のウェーブがバックグラウンドで数秒で計算され、在庫数の誤りなくモバイルからピッキングされる | 一部対応 | `bench.ts` のテスト3（計画とリリースで30秒未満）、`escalas.test.ts` › "recibe ASN, libera una ola y los operadores surten a la vez sin descuadrar" | 数秒で計算しますが、ジョブのキューではなくコマンドの中で行います。同時のピッキングはサーバーでテストしていますが、実際のスマートフォンでは測っていません。 |

### フェーズ5：現場のモバイル

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| スキャナーモード（ハンディスキャナーとカメラ） | 対応済み | `apps/web/src/lib/scanner.ts`、`apps/e2e/tests/escaner.spec.ts` › "la pistola se acepta y el tecleo a mano se rechaza…"、"la cámara lee un código de barras"（CI） | ハンディスキャナーは高速なキー入力で、カメラはChromiumの偽の動画でシミュレートしています。 |
| 電波なしでのキュー | 対応済み | `apps/web/src/lib/offline.ts`（冪等キーつきのIndexedDB）、`apps/e2e/tests/sin-red.spec.ts`（CI）、`administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| 音と振動 | 一部対応 | `scanner.ts`（`navigator.vibrate`、`AudioContext`）。マイプロフィール → アクセシビリティでオフにしたり音量を調整したりできます（`lib/a11y.ts`、第4ウェーブ） | 音が鳴る・振動することの自動テストはありません（画面のないブラウザーではそうならないため）。設定があることのテストはあります（`accesibilidad.spec.ts`）。 |
| ハイコントラスト | 対応済み | `apps/web/src/lib/theme.ts`（明るい・暗いハイコントラスト、第4ウェーブ）、`themes.ts` のテーマ「夜」、`accesibilidad.spec.ts` › "alto contraste alto" と "alto-oscuro"、axeで確認（CI） | |
| AndroidのハンディターミナルとiPhoneでのテスト | シミュレーション | `apps/e2e/playwright.config.ts` のプロジェクト `mobile-chromium`（Pixel 7）と `mobile-webkit`（iPhone 14） | エミュレーションです。実機でのテストはありません。 |
| **完了：** ピッキングの途中でネットワークを切り、ネットワークなしで終わらせ、再接続しても重複も欠落もない | 対応済み | `sin-red.spec.ts` › "se corta la red a mitad del surtido, se sigue escaneando y al volver se sincroniza sin duplicar"（CI） | このマシンでは実行していません（ブラウザーなし）。 |

### フェーズ6：外部連携とデータ移行

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| OpenAPIつきのREST API | 対応済み | `/api/openapi.json`、`docs/openapi.json`、`http.test.ts` › "publica la API en OpenAPI…" | |
| ステータスと再処理つきの受信トレイ | 対応済み | `integrations.test.ts` › "distingue revisión (mapeo), rechazo (negocio)…"、`cumplimiento.test.ts` › "un 943 se lee como ASN; si falta el proveedor se rechaza con motivo y se reprocesa…" | |
| 署名つきのWebhook | 対応済み | `cumplimiento.test.ts` › "si el destino falla se reintenta; la entrega lleva firma verificable y queda registrada"、`integrations.test.ts` › "los webhooks no apuntan a la red interna" | 署名と再送のテストはこのブランチで追加しました。 |
| EDI X12 940、943、944、945、856、846 | 対応済み | `integrations.test.ts` › "lee un 940…"、"genera un 945…"、`cumplimiento.test.ts` › "944, 856 y 846 se generan con su sobre y se vuelven a leer" と943のテスト | 940と943を受信し、944、945、856、846を送信します。以前は940と945にしかテストがありませんでした。 |
| ファイルとSFTPでのEDI | 一部対応 | `src/modules/integrations.ts` の `pollEdiFolder`、`integrations.test.ts` › "procesa archivos y los mueve sin borrarlos" | サーバーはフォルダーを読みます。SSHの鍵を保存しないよう、SFTPはOSでマウントします（rclone、sshfs）。独自のSFTPクライアントはありません。 |
| バージョン管理されたマッピングエディター | 対応済み | `mapping.publish`（バージョン）、`mapping.test`（サンプルメッセージ）、`view.mapping_diff`、画面 `/integraciones` | |
| テンプレート、読み込みアシスタント、試し実行、元に戻せるバッチ、照合 | 対応済み | `integrations.test.ts` › "las plantillas salen del esquema…"、"el orden de carga no deja saltarse pasos"、"valida en ensayo, aplica con aprobación y se revierte sin borrar nada"（`view.import_reconciliation` を含む） | |
| **完了：** 同じメッセージが2回来ても効果は1回だけ | 対応済み | `integrations.test.ts` › "con mapeo crea el pedido una sola vez aunque llegue repetido" | |
| **完了：** 各移動が元のメッセージにリンクする | 対応済み | `cumplimiento.test.ts` › "un mensaje de la bandeja que mueve inventario deja su id en el movimiento" | メッセージのコマンドが行う移動は `source_message_id` を保存します。そのあとに来るもの（たとえば、メッセージで作られたオーダーのピッキング）は、メッセージを保存しているオーダーを通じてひも付きます。 |
| **完了：** 在庫数100,000行が、エラーレポートつきで試し実行を通る | 対応済み | `bench.ts` のテスト5（とテスト4：エラー3%の50,000品目）、第9節 | このブランチのベースでは634秒かかっていました（10分の制限を超過）。このブランチの修正で362秒になりました。 |

### フェーズ7：業務の追加機能

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| KPI：在庫精度、1時間あたりの行数、納期どおりのオーダー | 対応済み | `view.kpis`、`view.productivity`（`src/modules/analytics.ts`）、`operations.test.ts`、`inventario.test.ts` › "reporte de exactitud (IRA) por zona y por persona" | |
| 回転率によるスロッティングの提案 | 対応済み | `operations.test.ts` › "slotting acerca lo que más se surte" | |
| 作業者ごとの生産性 | 対応済み | `labor.test.ts`（標準時間、間接作業時間、シフトごとの生産性） | 「標準時間なし」としていた計画を超えています。 |
| バース予約 | 対応済み | `operations.test.ts` › "no deja dos camiones en el mismo andén a la misma hora"、`patio.test.ts` | |
| 簡単なクロスドッキング | 対応済み | `operations.test.ts` › "lo recibido con pedido esperando va directo a preparación…" | |
| 基本的な3PL請求 | 対応済み | `billing.ts`、`escalas.test.ts` › "el cobro sale separado por inquilino…" | |
| 初期状態でオフのAIとMLのプラグイン | 対応済み | `ai.test.ts` › "está apagado hasta que la organización lo prende" | |
| **完了：** 監督者がコードに触れずに新しいレポートを作り、XLSXに書き出す | 対応済み | `cumplimiento.test.ts` › "lo arma, lo guarda y lo descarga en Excel con su propia sesión" | 以前の書き出しのテストは管理者を使っていました。このブランチで監督者のロールでのテストを追加しました。 |

### フェーズ8：仕上げと公開

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 編集できるテーマ | 対応済み | `ui.ts`（`ui.theme`：色、フォント、表示密度、ロゴ）、`themes.ts`、`ui.test.ts` › "el tema rechaza colores inválidos"、`pantallas.spec.ts` › "la apariencia cambia al instante…"（CI） | |
| 再コンパイルなしの、検証つき外部テーマパッケージ（JSON＋範囲を限ったCSS） | 対応済み | `ui.ts`（`ui.theme_package`）、`core/theme-package.ts`（`web/src/lib/themePackage.ts` にコピー）、`pnpm tema:validar`、カスタマイズ → テーマのパッケージ、`temas.test.ts`（8件：コントラスト、フォーカス、サイズ、警告、範囲外のCSS、同一のコピー）、`themes.test.ts`（web） | マニュアル：`docs/manuales/temas.md`。CSSは完全なパーサーではなく簡単なルールで確認します。測れないものは警告します。 |
| 5つの業種のデモデータ | 対応済み | `src/demo/seed.ts`、`demo.test.ts` › "monta cinco almacenes con inventario inicial por lote de migración"、`nichos.test.ts` のシナリオ `pnpm seed:nicho`（薬局、冷蔵・冷凍、ファッション、補修部品） | |
| パイロットに代わるシミュレーター | シミュレーション | `src/demo/simulate.ts`、`demo.test.ts` › "simula operación con errores humanos sin fallas internas" | 決定したとおりのシミュレーションのパイロットです。実際の倉庫の代わりにはなりません。 |
| 自動スクリーンショットつきのロール別マニュアルと技術マニュアル | 対応済み | `docs/manuales/`（ユーザー、管理、技術。標準と業種別。機器。アクセシビリティ）、`.github/workflows/capturas.yml`、`pnpm docs:enlaces`（CIのジョブtestの手順） | 第6ウェーブ：リンクしている190枚のスクリーンショットはGitHubのブランチ `capturas` を指し、その508枚の画像と照合しました。`pnpm capturas:bajar` は `docs/img/` にコピーします（`.gitignore` に記載）。機器のアシスタントには、まだ未作成の印が付いたスクリーンショットがあります（スクリーンショットのフローに入っていません）。第8ウェーブ：チャットボットの機能ごとに1枚（9枚、3サイズ）、デザイナーの機能ごとに1枚（16枚、ハンディターミナルとプロセス、デスクトップとタブレット）を `apps/e2e/capturas/asistente-disenador.capturas.ts` に追加し、`docs/manuales/chatbot.md`、`docs/manuales/disenador.md`、READMEからリンクしています。 |
| 外部連携とデータ移行のガイド | 対応済み | `docs/integraciones.md`、`docs/migracion.md` | |
| AIの節 | 対応済み | `docs/ia.md` | |
| 図つきのREADME | 対応済み | README（Mermaidの図、スクリーンショットのギャラリー、「現状のまま」の自由利用の注意書き、CIのバッジつきの実施済みテストの表）、`docs/diagramas.md` | |
| 文書化されたバックアップ復元のテスト | 対応済み | CIのジョブ `respaldo`、`scripts/restaurar-respaldo.sh`、`docs/manual-administracion.md` › Respaldos | |
| **完了：** 部外者がREADMEだけを見て30分以内にゼロからインストールする | シミュレーション | CIのジョブ `instalacion`（`scripts/probar-instalacion.sh` がREADMEに従い、30分を超えると失敗する） | 行うのはスクリプトで、部外者ではありません。 |

---

## 3. 商用WMSとの差別化（「不満から差別化へのマップ」）

| 不満 | 差別化 | 状態 | 根拠 | 注記 |
|---|---|---|---|---|
| 使いにくいインターフェース | 作業ごとの画面、主な操作は1つ、モバイルでは1手順あたり最大3タップ、倉庫の言葉、ルートとロールに応じたヘルプ | シミュレーション | Web画面33とRFフロー31（`App.tsx`、`ui.ts`）、`pantallas.spec.ts` › "todas las pantallas abren limpias"、"cada flujo de RF abre y regresa"（CI） | 計画の検証（「トレーニングを受けていない人が2分以内に」）は、人では行っていません。 |
| テキストのRFと切れるセッション | 電波がなくても残るスキャナーと作業を備えたPWA。テキストだけの端末には、同じフローを使い、重複なしでセッションを再開するSSHのターミナルモード（第8ウェーブ、5.15） | 対応済み | `sin-red.spec.ts`、`escaner.spec.ts`（CI）、`apps/terminal/test/flujos.test.ts`、`retoma.test.ts` | ターミナルモードはシミュレートしたSSHとtelnetのクライアントでテストしており、実際の端末ではテストしていません。 |
| 操作を取り違える外部連携 | id、送信元、種類、バージョンを持つエンベロープ。1つの種類＝1つのコマンド。見える受信トレイと再処理 | 対応済み | `integrations.test.ts`、`cumplimiento.test.ts`（メッセージにひも付いた移動、再処理つきの943） | |
| 何をどうすればよいかわからないデータ移行 | スキーマからのテンプレート、案内つきの順番、1行ずつの試し実行、元に戻せるバッチ | 対応済み | `integrations.test.ts` › "migración masiva"、`bench.ts` のテスト4（エラー3%の50,000品目、何も書き込まない） | |
| 特定のOSだけ | インストールできる1つのWebクライアント。Linux、macOS、Windows向けのDockerのサーバー | 一部対応 | Chromium、WebKit、FirefoxとスマートフォンのPlaywright、タブレット、デスクトップ（CI）、Dockerイメージ（CI）、`apps/desktop` の任意のデスクトップアプリ（Tauri 2、第4ウェーブ） | DockerはLinuxでしかテストしていません。デスクトップアプリは最小限の設定がありますが、どのプラットフォームでもビルドしておらず、署名もしていません（ADR 0009、パート2）。 |
| 一括削除 | 物理削除なし、2人でのアーカイブ、影響の上限、チェーン化した監査ログ、テスト済みのバックアップ | 対応済み | `core.test.ts` › "protección contra borrados"、"congela a quien hace una ráfaga de acciones destructivas"、ジョブ `respaldo` | |
| 専門家が必要な設定 | プレビューつきの編集できる表としてのルール | 対応済み | 画面 `/reglas` と `/reglas-propias`、`reglas-propias.test.ts` › "un caso escrito a mano y los últimos movimientos, sin escribir nada" | |
| 融通のきかないレポート | 文書化されたSQLビュー、CSV/XLSX、BI | 一部対応 | XLSXとCSVのカスタムレポート（`administracion.test.ts`、`cumplimiento.test.ts`） | BIツールを直接つなぐための文書化されたSQLビューはありません。現在はテーブルに接続するか、書き出します。 |
| コストと依存 | 自由なライセンス、セルフホスト、顧客のPostgresにあるデータ、30分以内のインストール | 対応済み | `LICENSE`、`NOTICE`、`docker-compose.yml`、ジョブ `instalacion` | |

---
## 4. セキュリティ

### 4.1 計画の脅威モデル

| 脅威 | 計画の対策 | 状態 | 根拠 | 注記 |
|---|---|---|---|---|
| アカウントの乗っ取り | DELETEなし、2人、MFA、異常時の凍結 | 対応済み | `core.test.ts` › "protección contra borrados"、"congela a quien hace una ráfaga…"。破壊的な操作の承認にはMFAが必要（倉庫のアーカイブと同じテスト）。`seguridad-ataques.test.ts` › "avisa (alerta + evento en outbox) cuando hay muchos cambios de permisos…"、"cuenta las entradas fallidas por la API…" | 第4ウェーブ：異常な活動のアラート（`core/anomalias.ts`）。 |
| 権限昇格 | バスでのコマンドごとの認可と権限範囲、RLS、否定テスト | 対応済み | `core.test.ts` › "permisos y alcance"、"con la organización fijada, la base no deja ver ni escribir filas de otra"、`escalas.test.ts` › "ninguna consulta le muestra a un inquilino filas de otro" | |
| 偽の、または繰り返された外部からの指示 | コネクターごとのHMAC、冪等性、範囲とローテーションつきのキー | 対応済み | `integrations.test.ts` › "rechaza firmas falsas o vencidas y llaves de otro endpoint"、`core.test.ts` › "rotar una llave da una nueva…"、`seguridad-ataques.test.ts` › "no acepta la misma firma con otro identificador de mensaje…" | 第4ウェーブ：署名のハッシュによる再送防止（移行170）。署名v1は `message_id` を対象にしていません。 |
| インジェクション | パラメーター化クエリ、スキーマ検証、エスケープ、CSP | 対応済み | サーバー全体でパラメーター化した `sql` テンプレート（`AGENTS.md` のルール）、CIでのsemgrep `p/sql-injection`、`labels.test.ts` › "un dato con caracteres de control no puede inyectar comandos"、`administracion.test.ts` › "…con protección contra fórmulas"、`src/http/security.ts` のCSP | |
| 履歴の改ざん | チェーン化した監査ログ、UPDATEとDELETEを拒否する台帳 | 対応済み | `core.test.ts` › "sella la cadena y detecta alteraciones"、"el libro de movimientos es inmutable" | |
| ランサムウェアまたはサーバーの喪失 | サーバー外のバックアップ、テスト済みの復元、セルフホスト | 対応済み | サービス `backup-externo` と `scripts/respaldo-externo.sh`（公開鍵での暗号化、Object Lock COMPLIANCE）、ジョブ `respaldo-externo`（MinIO：削除を試みてできないことを確認し、復号、復元、比較）、`docker-compose.pitr.yml`、`scripts/restaurar-a-un-instante.sh`、ジョブ `pitr` によるPITR、`docs/OPERACION.md` 第8節の対応計画 | ローカルでは `prueba-pitr.sh`（OK）とシミュレートした `aws` でテストしました。実際のMinIOとB2に対してはCIでのみ。有効にするには、インストールする人がObject Lockつきのバケットを作る必要があります。 |
| 秘密情報の漏えい | 環境変数のみ、CIでのスキャン、機密データのないログ | 対応済み | CIでのgitleaks、エンドポイントの秘密情報は `secretEnv` から読み込み、テストは実行のたびに自分の秘密情報を生成 | 「機密データのないログ」はコードを読んで確認しました（内部エラーは汎用的に表示、`bus.ts`）。自動テストはありません。 |
| 脆弱な依存関係 | 監査とロックファイル | 対応済み | CIでの `pnpm audit --prod --audit-level high` と `--frozen-lockfile`、SBOM CycloneDX（ジョブ `sbom`、成果物 `sbom-cyclonedx`） | |
| AIの悪用 | オフ、提案のみ、読み取り専用 | 対応済み | `ai.test.ts` › "responde con una consulta de solo lectura…"、"un operador no puede usarlo para leer lo que no le toca"、"propone un comando con ensayo pero no guarda nada" | |

### 4.2 コードとCIでの対策

| 対策 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| scryptによるパスワード | 対応済み | `src/security/crypto.ts` | |
| ハッシュとして保存する、期限つきのランダムトークンによるセッション | 対応済み | `src/http/app.ts`（`token_hash = sha256(token)`、`expires_at`） | |
| 失敗が続いたときのロック | 対応済み | `http.test.ts` › "rechaza credenciales malas con un mensaje genérico y bloquea tras 5 intentos" | |
| MFAのTOTP（コードの再利用なし） | 対応済み | `http.test.ts`、移行 `008_totp_replay.sql` | |
| コマンドごとの権限、倉庫と荷主ごとの権限範囲、バスの外での書き込みなし | 対応済み | `core.test.ts`、`escalas.test.ts`、`administracion.test.ts` › "el catálogo agrupa los permisos por proceso…" | |
| プロキシの後ろでのHTTPS、HttpOnlyとSameSiteのCookie | 対応済み | `src/http/app.ts`（Cookie `httpOnly`、`sameSite: 'Strict'`、本番では `secure`）、`TRUST_PROXY` | |
| セキュリティヘッダーとCSP | 対応済み | `http.test.ts` › "manda cabeceras de seguridad" | |
| サイズの上限 | 対応済み | `/api/*` で30 MBの `bodyLimit`、外部連携のメッセージは1件5 MB | |
| IPごととユーザーごとのレート制限 | 一部対応 | `src/http/app.ts` のIPごとの `rateLimit`（全般、ログイン、AI） | ユーザーごとの制限はありません。最も近いのは、破壊的な操作による凍結です。 |
| CSRF | 対応済み | `http.test.ts` › "exige sesión para comandos y valida CSRF con cookie" | 計画では明示的に求めていませんでした。 |
| CI：権限の否定テスト | 対応済み | `core.test.ts`、`reglas.test.ts`、`escalas.test.ts`、`surtido.test.ts` に複数 | |
| CI：ブロックする依存関係の監査、秘密情報のスキャン、静的解析 | 対応済み | `ci.yml` のジョブ `security`（pnpm audit、gitleaks、`--error` つきのsemgrep） | |
| `SECURITY.md` | 対応済み | `SECURITY.md` | |
| リポジトリ内の脅威モデル | 対応済み | `docs/seguridad.md` | このブランチで、存在しなかった `docs/respaldos.md` へのリンクを修正しました。 |
| ハードニングのガイド | 対応済み | `docs/seguridad.md` › "Guía de endurecimiento para quien instala" | |

### 4.3 一括削除からの保護

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| アプリにDELETEもTRUNCATEもなし、拒否するトリガー | 対応済み | `core.test.ts` › "protección contra borrados" | |
| 削除ではなくアーカイブ、在庫も未完了の作業もない場合のみ | 対応済み | `src/modules/setup.ts` の `warehouse.archive`（在庫と作業を確認）、`reglas.test.ts` › "no se archiva una familia con subfamilias o artículos" | |
| 影響のプレビューつきの2人による承認 | 対応済み | `core.test.ts` › "archivar un almacén siempre pide aprobación de otra persona"（申請に `impact` が入る）、設定 `security.bulk_archive_threshold` | |
| 速度の上限と異常：凍結して知らせる | 対応済み | `core.test.ts` › "congela a quien hace una ráfaga de acciones destructivas"、`seguridad-ataques.test.ts` › "Detección de actividad anormal" | しきい値 `security.anomaly_*` は組織ごと。 |
| ハッシュでチェーン化した監査ログ | 対応済み | 4.1を参照 | |
| 管理者と破壊的な操作の承認にMFAを必須に | 対応済み | `security.mfa_required_roles`（初期値は `admin` と `*`）、`approval.decide` は破壊的な操作にMFAを求める、`seguridad-ataques.test.ts` › "\"*\" en security.mfa_required_roles exige MFA…"、"cambiar un segundo factor que ya funciona pide el código actual" | |
| テスト済みの復元つきバックアップ、開発と本番は別のデータベース | 対応済み | ジョブ `respaldo`、`respaldo-externo`、`pitr`、`.env.example` は `MIGRATION_DATABASE_URL` と `DATABASE_URL` を分けている、テストは専用のデータベースを使う | |
| データベースでの最小権限：アプリは削除も変更もトリガーの無効化もしない | 対応済み | `seguridad-ataques.test.ts` › "no puede borrar, vaciar, tirar tablas ni desactivar los triggers…"、`check.js` と `/api/doctor` の中の `core/privilegios-db.ts` | 変更可能なテーブル（在庫数）に対する、アプリの接続での直接の `UPDATE` は防げません。`check.js` で検出します。 |

---

## 5. 計画のその他の節

### 5.1 アーキテクチャ

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| zodのスキーマ、権限、ハンドラーを持つコマンド登録。UI、API、インポート、コネクター、AIが同じものを使う | 対応済み | `registry.ts`、`docs/MAPA.md`（コマンド270、クエリ130） | |
| コア → プラグイン → ローカルのレイヤー | 対応済み | `registry.ts`、`cumplimiento.test.ts`（レイヤー） | |
| コマンドごとに1トランザクション（変更、移動、監査ログ、イベント） | 対応済み | `bus.ts`（`sql.begin`）、`applyMovement`、`ctx.audit`、`ctx.emit` | |
| キーによる冪等性 | 対応済み | フェーズ1を参照 | |
| アウトボックスと購読者 | 対応済み | `worker.ts`、`integrations.ts`（`onEvents`） | |
| 軽量なCQRS：変更できない台帳＋同じトランザクションでの在庫数 | 対応済み | `inventory.ts` | |
| Postgres上のキューでの重い処理 | 対応済み | `FOR UPDATE SKIP LOCKED` を使った `wms.job`（`worker.ts`） | pg-bossでもgraphile-workerでもない独自のキューで、依存関係を増やしません。 |
| モジュラーモノリス | 対応済み | `src/modules/*.ts`、ADR 0001 | |

### 5.2 データモデルと権限

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 計画のエンティティ（組織からデータ移行とセキュリティまで） | 対応済み | 移行 `001`〜`130` | |
| UUIDのキー | 対応済み | マスターと伝票のテーブルは `uuid`。台帳、監査ログ、アウトボックス、キューは連番の `bigint` | 大量データのテーブルとしては妥当な判断ですが、計画とは異なります。 |
| `created_at/by`、`updated_at/by`、`archived_at` | 対応済み | 移行（`wms.track_versions`） | |
| 同時編集を検出する `row_version` | 一部対応 | 一部のテーブルにあります（`006`、`060`、`003`） | コマンドの一般的な楽観的制御としては使っていません。 |
| 倉庫ごとのタイムゾーンつきのUTCの日時 | 一部対応 | 作成時に検証する `warehouse.timezone` | 日時はUTCで保存します。すべての画面が倉庫のタイムゾーンに変換するわけではありません。 |
| 基本ロール：管理者、監督者、作業者、監査、外部連携 | 対応済み | `src/modules/security.ts` の `ROLE_TEMPLATES`、移行 `010_integration_role.sql` | ほかに、品質管理、ヤード、ブロックごとのロールがあります。 |
| 適用されていることをテストした第2の層としてのRLS | 対応済み | `core.test.ts` › "con la organización fijada…"、`escalas.test.ts`（荷主ごと） | |

### 5.3 汎用の外部連携

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| エンベロープ：message_id、source_system、typeとversion、correlation_id、occurred_at、signature、payload | 対応済み | `src/modules/integrations.ts` の `receiveMessage` | |
| 流れ：受信、検証とマッピング、実行、応答、表示と再処理 | 対応済み | `integrations.test.ts` › "estados de la bandeja"、画面 `/integraciones` | |
| v1のチャネル：OpenAPIつきのREST、Webhook、手動アップロードのCSV/XLSX | 対応済み | `http.test.ts`、`cumplimiento.test.ts`、`integrations.test.ts` › "Excel de ida y vuelta" | |
| 監視フォルダーでのCSV/XLSX | 一部対応 | フォルダーがあるのはEDIだけ（`EDI_INBOX_DIR`） | データ移行のファイルは画面かAPIでアップロードします。 |
| Shopify、WooCommerce、Odoo向けの既製コネクター | 未対応 | — | 計画ではv1の「あと」に回していました。 |
| テストとバージョン間の差分つきのマッピングエディター | 対応済み | `mapping.test`、`view.mapping_diff` | |

### 5.4 一括のデータ移行

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| スキーマから作る、説明つきのCSV/XLSXテンプレート | 対応済み | `integrations.test.ts` › "las plantillas salen del esquema…"、`http.test.ts` › "…la plantilla de migración trae instrucciones" | |
| 案内つきの読み込み順 | 対応済み | `integrations.test.ts` › "el orden de carga no deja saltarse pasos" | |
| 保存された列のマッピングと、確認つきのAIによる提案 | 対応済み | `integrations.test.ts` › "mapeo de columnas de otro sistema…"、`ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| 1行ずつのレポートつきの試し実行 | 対応済み | `import.create` ＋ `view.import_rows` | |
| バッチでの本番の読み込み、削除せずに元に戻せる | 対応済み | `integrations.test.ts` › "valida en ensayo, aplica con aprobación y se revierte sin borrar nada" | |
| データベースからデータベースへ（ステージングまたは直接接続） | 未対応 | — | 現在は元のシステムからCSV/XLSXに書き出します。優先度は中。 |
| ファイルとの照合 | 対応済み | `view.import_reconciliation`（取り消しと同じテスト） | |
| 100,000行の試し実行を数分で | 対応済み | `bench.ts` のテスト5、第9節 | |

### 5.5 スタックとホスティング

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| PostgreSQL 16+ | 対応済み | `postgres:16` を使うCI、`docker-compose.yml` | |
| Node + Hono + Zod | 対応済み | `apps/server/package.json` | ORMなし：postgres.jsでのパラメーター化したSQL。 |
| PWAとしてのReact + Vite | 対応済み | `apps/web`（ビルドで作るService Worker） | |
| スキャナー：キーボードウェッジと、BarcodeDetectorまたはZXingによるカメラ | 対応済み | `scanner.ts`、`escaner.spec.ts`（CI） | 実際のコードリーダーでテスト済み：`labels.test.ts` › "lo que dibujamos lo lee un lector real"（ZXing）。 |
| オフライン：キーつきのIndexedDBのキューと作業のキャッシュ | 対応済み | `offline.ts`、`sin-red.spec.ts`（CI） | |
| ブラウザーからのPDFラベルと、ネットワーク経由でZebraへのZPL | シミュレーション | `printer.register`、`label.print`、`labels.test.ts` › "imprime la etiqueta de una caja de principio a fin"、相手は `src/labels/printer-sim.ts` | シミュレートしたプリンター（ポート9100）。実際のZebraでの確認が残っています。 |
| 初日からスペイン語と英語 | 対応済み | `apps/web/src/lib/i18n.ts`、カタログは `apps/web/src/idiomas/` と `apps/server/src/idiomas/`、`node scripts/idiomas/revisa-textos.mjs`（不足0件）、ドキュメントは `docs/<idioma>/` と `README.<idioma>.md` | 画面、サーバーのメッセージ、ドキュメントはスペイン語、英語、簡体字中国語、日本語、ブラジルポルトガル語、ドイツ語に対応。さらに es-419、en-GB、pt-PT の差分だけのバリエーションがあります。翻訳はまだネイティブスピーカーの誰も読んでいません。 |
| Docker Compose（app + worker + Postgres） | 対応済み | フェーズ0を参照 | |
| 3つのエンジンと3つのサイズでのVitestとPlaywright | 対応済み | `apps/e2e/playwright.config.ts`（5プロジェクト）、ジョブ `e2e` | |
| セルフホストを推奨 | 対応済み | README、`docker-compose.yml` | |
| 無料プランのレシピ（Neon） | 対応済み | README、「ホスティング先と費用」（無料枠と低コストのレシピ）、`docs/infraestructura.md`（レベルごとの想定コスト、出典つき） | Neon Freeは本番には使えません（ワーカーがサスペンドさせないため）。無料のレシピは別の選択肢を使い、その旨を書いています。第7ウェーブ。 |

### 5.6 フリー版から引き継いだ注意点

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| ほぼ完成：ルールを設定済みの5つの業種のデモ | 対応済み | `demo.test.ts`、`nichos.test.ts`（ルールとテーマつきのシナリオ） | |
| プログラマーでも、プログラミングなしでも使える | 対応済み | ロケーション、ルール、独自ルール、ロール、項目、外観、マッピングの画面。コード用の `local` レイヤー | |
| READMEにDocker Composeと、想定コストつきの無料プランのレシピ | 対応済み | README › 「プログラミング不要のインストール（Docker Compose）」と「ホスティング先と費用」（無料枠と低コストのレシピ、価格と出典つき） | 5.5の「無料プランのレシピ（Neon）」の行と同じレシピです。 |
| 品目とロケーションごとの、スキーマを編集できる柔軟な属性。有効にできるロットと期限。マルチ荷主 | 対応済み | カスタム項目（`administracion.test.ts`）、品目ごとの `lotControlled`/`expiryControlled`、荷主 | |
| ドキュメント：ロール別マニュアル、技術、外部連携とデータ移行、Playwrightによるスクリーンショット、プロセスごとの図 | 対応済み | Mermaidのフロー図209点を含む `docs/manuales/`（通常の流れと例外、プロセスごとに1つ。業種別の図は標準版の図にリンクし、変わる部分だけを描く）、`capturas.yml`、`pnpm docs:enlaces` | 図の構文は、リポジトリの外でMermaidのパーサーを使って検証しました。CIは、各ブロックが既知の図の種類で始まることだけを確認します。 |
| スマートフォン、タブレット、パソコンでのテストと、ハンディターミナルとiPhoneでの手動テスト | 一部対応 | 3つのサイズでのPlaywright（CI） | 実機での手動テストは行っていません。 |
| CIが赤のままmainに入れない | 対応済み | `ci.yml`（lint、型、Postgresでのテスト、e2e、復元、セキュリティ、パフォーマンス、インストール、イメージ） | ブランチの保護はGitHubの設定です（ここでは確認できません）。 |
| トークンで、UIからもファイルからも編集できるアイデンティティ。ハイコントラスト | 対応済み | `ui.theme`（色、フォント、表示密度、拡大率、ロゴ）、`apps/web/src/lib/themes.ts` | |
| AIで適応させるためのガイド：コンテキスト、コマンドのマップ、プロンプトの例 | 対応済み | `AGENTS.md`、`MAPA-DEL-REPO.md`、`llms.txt`、`docs/ia.md` のプロンプト、`docs/MAPA.md` | |
| 人とAIエージェント向けのすばやい読み取り（第8ウェーブ）：最小限を読むだけで、何をするか、どこに何があるかがわかり、ずれない | 対応済み | `AGENTS.md`、`MAPA-DEL-REPO.md`、`llms.txt`（自動生成）、各パッケージの1画面のREADME、長いドキュメントごとの「ひと目でわかる概要」、CIでの `pnpm docs:lectura`、`pnpm docs:costo` での測定（[lectura.md](lectura.md)） | ファイル全体を読んだ場合、典型的な6つの質問でエージェントが使うトークンは63,224から7,908に減ります。下限は9,715から7,908に下がりました。 |
| オーナーが言うまでリポジトリは非公開 | 対応済み | チャンネルのメモリー | |
| 速度をテストするための大きなデモデータ | 対応済み | `pnpm seed:escala almacen`（50,000品目、20,000ロケーション）、`pnpm bench -- --escenario` | |
| 手袋と小さな画面のためのアクセシビリティ | 一部対応 | ハンディターミナル：タップできるものはすべて44 × 44 px以上（`accesibilidad.spec.ts` › "objetivos táctiles de al menos 44 × 44 px"、CI）。`rem` 単位の文字で200 %まで横スクロールなし。ハイコントラスト、音、振動は設定可能 | 実際の端末で手袋を使ったテストはありません。 |
| 第三者の独占的な資料はゼロ | 対応済み | `README.md`、`NOTICE`、ADRに記載した独自の設計。出典を引用した公開情報による調査 | プロセス上のルールで、自動でテストする方法はありません。 |

### 5.7 計画のリスクと判断

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 範囲のリスク：READMEとADRに対象外の一覧 | 一部対応 | — | その一覧はありません。オーナーの依頼で、範囲は意図的に広がりました（作業管理、ヤード、独自ルール）。何が引き続き対象外か（ロボティクス、WES、3Dの最適化）を書いておくのがよいでしょう。 |
| 機密性のリスク：ゼロからの設計 | 対応済み | 5.6を参照 | |
| 同時実行による在庫数のリスク：CIでのストレステスト | 対応済み | `bench.ts` のテスト1、ジョブ `rendimiento` | |
| 電波なしでの競合のリスク：サーバーが優先し、メッセージがわかりやすい | 対応済み | `administracion.test.ts` › "si otra persona tomó la tarea mientras no había red, el conflicto se explica" | |
| iOSの制限のリスク | シミュレーション | エミュレートしたWebKit | 第7節を参照。 |
| 無料プランが変わるリスク | 一部対応 | READMEでセルフホストを推奨 | 無料のレシピにはバージョンごとの見直しがありません。 |
| 更新されないインスタンスのリスク：バージョンのお知らせ、自動の移行、バージョンごとのセキュリティノート | 一部対応 | お知らせ：`cumplimiento.test.ts` › "aviso de versión nueva"（新規）。起動時の移行：`src/index.ts`（`MIGRATE_ON_START`） | `CHANGELOG` もバージョンごとのノートもまだありません（まだ何も公開していません）。 |
| メンテナーが1人だけのリスク | 対応済み | コメント付きのコード、ADR、`AGENTS.md`、パッケージごとの1画面のREADME、ルールを説明するテスト | |
| 判断：Apache-2.0ライセンスと名前almacen-abierto | 対応済み | `LICENSE`、`NOTICE`、`package.json` | |
| 判断：5つのデモ業種 | 対応済み | `src/demo/seed.ts`（補修部品、期限のある食品、EC 3PL、複合店舗、薬局） | |
| 判断：ロット、期限、コールドチェーン、ロットの回収、フラグと記録つきの規制医薬品を備えた薬局 | 一部対応 | シナリオ `farmacia`（`nichos.test.ts`）：隔離在庫、コールドチェーン、規制医薬品のケージ、ピッキングされない保留ロット | 回収のためにロットを保留にできます（`lot.hold`）が、そのロットが誰に出たかのクエリ（川下へのトレーサビリティ）はありません。 |
| 判断：v1にEDIを含める | 対応済み | フェーズ6を参照 | |
| 判断：現実的な人為的ミスを入れたシミュレーションのパイロット | シミュレーション | `simulate.ts`、`demo.test.ts` | |

### 5.8 アクセシビリティ WCAG 2.2 AA（第4ウェーブ）

計画のあとにプロジェクトオーナーが依頼したものです。マニュアル：`docs/manuales/accesibilidad.md`。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| WCAG 2.2 AAの重大または致命的な違反があると失敗する、axe（Deque）による自動テスト | 対応済み | `apps/e2e/tests/accesibilidad.spec.ts`（`@axe-core/playwright`）、管理、ログイン、ハンディターミナル、セッションのお知らせの14画面と、2つのハイコントラストモード（CI、Chromiumのデスクトップとスマートフォン） | 理由つきの例外は `EXCEPCIONES` に（現在はなし）。CIでの最初の実行で、ロケーションの画面に `role="tab"` のないタブが見つかりました。例外ではなく、アプリ側で修正しました。 |
| ロール、ラベル、アクセシブルな名前 | 対応済み | 入力欄「入力：<指示>」、進捗バー `progressbar`、`aria-sort` つきの表見出し、フォーカスできるスクロール可能な表、ボタンとしてのログアウトリンク | axe（CI）と手作業で確認。 |
| 見えるフォーカスと論理的な順序 | 対応済み | 2色のリング（`styles.css`）、「本文へ移動」、画面切り替え時にタイトルへフォーカス、閉じたときはTabの順序から外れるスマートフォンのメニュー、固定バーのための `scroll-padding-top` | |
| キーボードとスイッチですべて操作でき、必須のジェスチャーがない | 対応済み | `accesibilidad.spec.ts` › "la pistola se usa solo con teclado"（CI、ChromiumとFirefox） | スイッチコントロールとスイッチアクセスは実機でテストしていません。 |
| ハンディターミナルで44 × 44 pxのタッチ領域 | 対応済み | `accesibilidad.spec.ts` › "objetivos táctiles…"（CI、5つのブラウザー） | |
| 外観（テーマまたはパッケージ）を変えてもフローやアクセシビリティが壊れない | 一部対応 | `styles.css` のトークン（コンポーネントに固定の色なし）、クラスではなくロールと名前によるe2eテスト、`accesibilidad.spec.ts` › "tema radical"（`docs/temas/radical.json` で14画面、ハンディターミナル、移動のフロー、44 pxをaxeで確認） | テスト "tema radical" は、第6ウェーブで、そのマシンでブラウザーを実行できない状態で書きました。CIで最初に成功すれば「対応済み」になります。（パッケージではなく）アプリのコードの変更を守るのはテストだけです。 |
| 200 %で壊れない拡大可能なテキスト | 対応済み | `rem` 単位の `styles.css`、`accesibilidad.spec.ts` › "con la letra al 200 %…"（CI） | |
| テーマに加えてハイコントラストモード | 対応済み | `theme.ts`（`HIGH_CONTRAST`）、`styles.css`（`data-contrast`）、`forced-colors` | |
| すべてのテーマで補助テキストのコントラスト4.5:1 | 対応済み | `theme.ts`（`readableMuted`） | 以前は11のテーマのうち6つが4.2〜4.4:1でした。 |
| スキャン結果とエラーの `aria-live` によるアナウンス | 対応済み | `rf/RfRunner.tsx`（固定の `alert` と `status` の領域）、`ScanField.tsx`、`lib/announce.ts` | VoiceOver、TalkBack、NVDAでの実機テストが残っています。 |
| 設定でき、オフにできる音と振動 | 対応済み | `lib/scanner.ts`（`feedback` が設定を読む）、マイプロフィール → アクセシビリティ | |
| 調整できるセッション時間：お知らせ、延長、組織ごと・個人ごとの設定 | 対応済み | `accesibilidad.test.ts`（サーバー：8件）、`SessionTimer.tsx`、`accesibilidad.spec.ts` › "avisa antes de expirar…"（CI） | セキュリティのため、絶対的な上限は7日です。 |
| ロジックを変えない、任意の音声ピッキング（指示を読み上げ、チェックディジットまたは「完了」で確定） | 一部対応 | `lib/voice.ts`、`rf/VoiceAssist.tsx`、`voice.test.ts`。初期状態ではオフ。ブラウザーが音声を聞き取れなければ非表示 | ロケーションのZPLラベルにチェックディジットを印刷すること、実際の騒音でのテストが残っています。 |
| アクセシビリティのマニュアル | 対応済み | `docs/manuales/accesibilidad.md` | |
| 実機でのスクリーンリーダーのテスト | 未対応 | — | 理論上は確認済み。アクセシビリティのマニュアルの第7節を参照。 |

### 5.9 外部機器：サーバー側（第5ウェーブ）

プロジェクトオーナーの依頼：スキャナー、コンベヤー、音声、ロボットなどの
機器を簡単につなげること。契約：`apps/device-contract`。マニュアル：
技術11.1、管理13.3と13.4。テスト：`apps/server/test/equipos.test.ts`
（18件、トークンを使ってHTTPで話す「偽の機器」）と
`apps/server/test/equipos-cable.test.ts`（6件：ポートで待ち受ける実際のサーバー、
完全なSDKとゲートウェイ）。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 専用トークンによる機器の登録（ハッシュのみ保存、表示は1回だけ）、猶予つきのローテーション、登録解除 | 対応済み | `device.register`、`device.rotate_token`、`device.archive`、移行 `190_equipos.sql`、テスト "muestra el token una sola vez…" と "token falso, rotado o de equipo archivado no entra" | トークンを含む結果は、`command_log` に `[oculto]` として保存されます（`apikey.create`/`rotate` も同様）。 |
| 秘密情報のない設定 | 対応済み | `modules/devices.ts` の `assertNoSecrets`、テスト "rechaza secretos…" | |
| 契約のAPI：イベント（最大500）、25秒のロングポーリングによる指令、理由つきのackまたは拒否 | 対応済み | `http/devices.ts`、`docs/openapi.json`（`/api/devices/*`） | |
| idによる冪等性、機器ごとの上限、別の組織のイベントの拒否、推測されたトークンの抑止 | 対応済み | テスト "…repetido no se duplica"、"rechaza eventos inválidos y de equipos de otra organización"、"frena a quien prueba tokens a ciegas" | 上限はプロセスごとのメモリー上（`DEVICE_RATE_LIMIT_PER_MINUTE`、IPごとに1分あたり60回の誤ったトークン）。 |
| 追記のみの、各イベントと指令の記録 | 対応済み | `wms.device_journal`（UPDATEもDELETEもなし）、テスト "la bitácora es de solo agregar…" | |
| ackのない指令は期限切れになりアラートを出す | 対応済み | `device.expire_commands`（ワーカーが5秒ごと）、例外 `command_expired`、イベント `device.alert`、テスト "una orden sin ack a tiempo se vence…" | |
| 固定式またはリング型のスキャナーを作業者のハンディターミナルへ。コンベヤーのトンネルを箱にひも付け | 対応済み | `onScan`、`me.device_input` と `GET /api/me/device-input` | それを使う画面はWebフロントエンドの担当です。 |
| 梱包と重量での入庫のためのはかり | 対応済み | `onWeight`、`view.station_weight` | 重量はハンディターミナルに届きます。`pack.close` が自動で取り込むわけではありません。 |
| SGTIN-96とLPNのEPCによるRFIDの一括読み取り | 対応済み | `devices/sgtin.ts`（GS1の公式の例）、`lpn.epc_set`、テスト "RFID: reconoce artículos…" | SKUごとにまとめます。自動で入庫や棚卸はせず、ハンディターミナルがまとめを適用します。 |
| ソーター：箱を閉じたとき、またはトンネルで読んだときの仕分け、確認、例外 | 対応済み | `queueDivert`、`onDivertConfirm`、テスト "cerrar caja imprime su etiqueta y la desvía…" | 運送会社ごとのレーン（`devices.sorter_lanes`）。 |
| ハンディターミナルと同じコマンドでのピック・トゥ・ライト | 対応済み | `queueLightsForNewPicks`、`onLightAck` → `pick.confirm`/`pick.short` | プット・トゥ・ライト：同じ仕組み（`onConfirm`）。専用の仕分け棚はまだありません。 |
| 音声で応答する外部システムによる音声ピッキング | 対応済み | `onVoiceConfirm`、`devices/voz.ts` | スペイン語の短い語彙。 |
| ロボット：フリートへの作業の割り当て、到着時の確認、エラーを例外に | 対応済み | `device.dispatch_robots`、`onRobotState`、テスト "robots: la tarea de reabasto va a la flota…" | |
| 倉庫、ゾーン、作業ステーションごとにどの機器を使うか | 対応済み | `modules/devices-core.ts` の設定 `devices.*`（多階層の設定） | |
| アシスタントのためのエンドツーエンドのテスト（`POST /api/device-tools/test/:code`）：機器の応答を待ち、説明する | 対応済み | `http/devices.ts`、`equipos.test.ts` › "manda "test" y el asistente recibe la respuesta del equipo"、`equipos-cable.test.ts` › "sin gateway encendido la prueba dice que nadie la recogió…" | |

### 5.10 外部機器：機器のゲートウェイとSDK（第5ウェーブ）

プロジェクトオーナーの依頼：スキャナー、プリンター、はかり、RFID、
コンベヤーなどの機器を、技術者にも技術者でない人にも簡単につなげること。この
部分はゲートウェイ（`apps/gateway`）、SDK（`apps/device-sdk`）、
ロボット、PLC、ライト、音声のアダプターを扱います。サーバーでの登録と
画面にはそれぞれの表があります（5.9と5.11）。マニュアル：`docs/manuales/equipos/README.md`
と `docs/manuales/equipos/automatizacion.md`（ADR 0010）。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 簡単な設定ファイル（1ブロックに1機器、トークンは環境変数）で倉庫内で動くゲートウェイ | 対応済み | `apps/gateway/src/config.ts`、`config.test.ts`（8件：YAMLとJSON、パスつきのスペイン語のエラー、ファイルに書かれたトークンは拒否、同じコンピューター以外ではhttps必須） | |
| 契約どおりの、POSTによるイベント、ロングポーリングのGETとackによる指令 | 対応済み | `runner.ts`、`gateway.test.ts` › "báscula → eventos al servidor; servidor → orden de impresión → ack" | 相手は `@almacen/device-sdk/testing` の偽のサーバーで、本物と同じように応答します（イベントごとの `results`、エラー `{ error: { code, message } }`）。 |
| 実際のサーバーに対するゲートウェイとSDK（通信上の同じ形式） | 対応済み | `apps/server/test/equipos-cable.test.ts` › "manda eventos, recibe la orden de prueba…"、"impresora ZPL y báscula: latido, prueba desde el WMS, falla con motivo y peso en la estación" | テスト用データベースを使い、ポートで待ち受ける実際のサーバー。プリンターとはかりはシミュレーション。 |
| サーバーが受け取るが受け付けないイベント（別の機器、契約外のデータ、業務上の拒否）：理由とともに脇に置き、キューを詰まらせない | 対応済み | `runner.ts`（`setAside`）、`gateway.test.ts` › "un evento que el servidor recibe pero no acepta…"、`sdk.test.ts` › "avisa si el servidor recibe el evento pero no lo acepta…" | SDKは再送せずに `DeviceApiError` を投げます。`--check` はそれを「FALLA（失敗）」と表示します。 |
| 間隔を広げていく再送と、ネットワークがないときのディスク上のキュー。戻っても重複しない | 対応済み | `queue.ts`、`backoff.ts`、`gateway.test.ts` › "sin red guarda en disco…"、"lo que quedó en disco… se manda al arrancar"、`queue.test.ts` | キューとサーバーで、イベントのidによる冪等性。 |
| 繰り返さない指令：失われた確認と、指令途中での再起動 | 対応済み | `queue.ts` の `CommandJournal`、`gateway.test.ts` › "si la confirmación se pierde…"、"…ya se hizo solo se vuelve a confirmar"、"una orden a medias…" | 再起動で途切れた指令は、やみくもに繰り返さず、理由を付けて拒否します。 |
| 秘密情報のない読みやすいログ | 対応済み | `log.ts`（繰り返すエラーは1回だけ、機器のテキストは切り詰める） | |
| 各機器をテストし、何が失敗しているかをスペイン語で伝える `--check` | 対応済み | `check.ts`、`gateway.test.ts` › "--check dice qué está bien y qué falla"、`adapters.test.ts`（紙切れのプリンター、存在しないポート、誤ったMQTTユーザー） | |
| TCP 9100でステータス~HSを持つZPLラベルプリンター | シミュレーション | `adapters/zpl-tcp.ts`、`adapters.test.ts` › "zpl-tcp con la impresora simulada" | シミュレートしたプリンター（`simulators/printer.ts`）。実際のZebraでの確認が残っています。 |
| 設定できるパーサー（サフィックス、重量の形式、安定/不安定）を持つ、シリアルポートのスキャナーとはかり | シミュレーション | `adapters/scanner-serial.ts`、`scale-serial.ts`、`adapters.test.ts`（はかりの形式、重量のフィルター、風袋、要求に応じて量るはかり） | TCP（`tcp://`、シリアル‐ネットワーク変換器のように）経由。`serialport` は読み込めることだけ確認しました。実際のUSB-COM/RS-232機器での確認が残っています。 |
| TCPでの固定式スキャナーまたはトンネル（クライアントとサーバー） | シミュレーション | `adapters/scanner-tcp.ts`、`adapters.test.ts` › "se reconecta si el escáner se reinicia"、"rechaza IP no permitidas" | |
| まとめと重複排除を行う、TCP/HTTPのRFIDリーダー | シミュレーション | `adapters/rfid-tcp.ts`、`adapters.test.ts` › "rfid-tcp" | 完全なLLRPは後回しです（文書化済み）。 |
| 設定できるトピックと指令の結果を持つMQTT機器 | シミュレーション | `adapters/mqtt-generic.ts`、`adapters.test.ts` › "mqtt-generic con el broker en memoria" | 実際の `mqtt` ライブラリを使った、メモリー上の最小限のブローカー。TLSつきの実際のブローカーでの確認が残っています。 |
| HTTPのWebhookによる機器（受信と送信） | 対応済み | `adapters/http-webhook.ts`、`adapters.test.ts` › "http-webhook" | ネットワークで待ち受ける場合は秘密情報が必須です。 |
| アダプターを追加するための簡単な登録 | 対応済み | `adapters/index.ts`、`adapters/types.ts`（`defineAdapter`） | |
| シミュレーターと `pnpm --filter @almacen/gateway simular` | 対応済み | `src/simulators/*`、`run-all.ts` | 偽のサーバーか、ローカルのWMS（`--servidor`）に対して動きます。 |
| 例と、curlとPythonの例つきの、技術者向けの小さなSDK | 対応済み | `apps/device-sdk/src/index.ts`、`examples/`、`sdk.test.ts`（7件）、マニュアル第10節 | Pythonの例はCIで実行していません。 |
| LinuxとWindowsでゲートウェイをサービスとしてインストールする | 一部対応 | 機器のマニュアル第3節（最小権限のsystemd、WinSWまたはタスクスケジューラ） | 文書化していますが、実際のPCにはインストールしていません。 |
| VDA 5050 2.xによるAMR/AGVロボット（指令、キャンセル、ロボット間の割り振り、状態、行方不明やエラーのロボット） | シミュレーション | `adapters/vda5050.ts`、シミュレートしたロボットとメモリー上のMQTTブローカーでの `vda5050.test.ts`（10件） | 実際のフリートとTLSつきのブローカーでの確認が残っています。受け入れテストは `automatizacion.md` › "Antes de operar"。 |
| OPC UAのPLCによるコンベヤーまたはソーター（仕分け、確認、トンネルの読み取り、再接続） | シミュレーション | `adapters/opcua-plc.ts`、シミュレートしたPLCでの `opcua-plc.test.ts`（9件） | 実際のOPC UAクライアント（`node-opcua-client`）は別途インストールします。`SignAndEncrypt` を使う実際のPLCでの確認が残っています。 |
| Modbus TCPのPLCによるコンベヤーまたはソーター（レジスター、名前によるレーン、理由コード、再接続） | シミュレーション | `adapters/modbus-plc.ts`、シミュレートしたPLCでの `modbus-plc.test.ts`（9件） | 実際のPLCでの確認が残っています。Modbusは暗号化されないので、工場のネットワーク内にとどめる必要があります。 |
| TCPによるピック/プット・トゥ・ライトのライトモジュール（テンプレート、欠品、消灯、STX/ETX） | シミュレーション | `adapters/light-modules.ts`、シミュレートしたコントローラーでの `light-modules.test.ts`（9件） | 実際のライトのコントローラー（メーカーごとにテンプレートが違う）での確認が残っています。 |
| TCPによる音声端末（読み上げる指示と数字による確認） | シミュレーション | `adapters/voice-tcp.ts`、シミュレートした音声サーバーでの `voice-tcp.test.ts`（6件） | 実際の音声システムと、倉庫の騒音でのテストが残っています。 |

### 5.11 外部機器：画面とブラウザー（第5ウェーブ、Web部分）

プロジェクトオーナーの依頼：スキャナー、コンベヤー、音声、ロボットなどの一般的な機器を、技術者にも技術者でない人にも簡単につなげること。この表はWeb部分を扱います。サーバーとゲートウェイにはそれぞれの行があります。ガイド：`docs/manuales/equipos/conectar-un-equipo.md`。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 機器の画面：状態（接続中、信号なし、アーカイブ済み、ブラウザー内）と最後の信号つきの一覧。最近の活動、テスト、トークンの再発行、アーカイブを含む詳細 | 対応済み | `apps/web/src/pages/Equipos.tsx`、`lib/deviceApi.ts`（`deviceState`、`splitActivity`）、`devices.test.ts`、`deviceApi.test.ts`、`equipos.spec.ts` › "impresora de red…" | e2eは実際のサーバーに対して実行します。偽物はUSBのはかりだけです（`equipos-simulado.ts`）。権限：表示は `device.view`、各ボタンは `device.manage`。 |
| 技術者でない人向けのアシスタント「機器を接続」：絵入りのカード、プロトコルを選ぶ簡単な質問、最小限のデータ、コピーつきで1回だけ表示するトークン、ゲートウェイの手順、「完了」または何を確認すべきかを示すテスト | 対応済み | `pages/ConectarEquipo.tsx`（テーブル `QUESTIONS`）、`components/DeviceArt.tsx`、`components/TokenReveal.tsx`、`equipos.spec.ts`（CI、実際のサーバーに対して） | プリンターのテストは、ゲートウェイに状態を問い合わせます（印刷はしません）。 |
| アシスタントがゲートウェイ用に表示するものは、コピーすればそのまま動く（`codigo`、`token_env`、アダプターつきの `gateway.yaml`。トークンは環境変数） | 対応済み | `lib/gatewayYaml.ts`、`deviceApi.test.ts`、`apps/gateway/test/asistente.test.ts`（種類と接続の13の組み合わせが、ゲートウェイの実際の検証を通る） | OPC UAのPLCとロボットについては、機器をプログラムした人と一緒に何を補う必要があるか（ノード、ロボットの一覧）をアシスタントが知らせます。 |
| USBスキャナー（WebHID、HID POS）とリング型スキャナー（Web Bluetooth、シリアルサービス）をブラウザーに直接。読み取りはキーボードモードと同じようにハンディターミナルに入る | シミュレーション | `lib/devices.ts`（`parseHidPosReport`、`connectBleScanner`、`subscribeScan`）、`rf/ScanField.tsx`、`devices.test.ts` | 手で組み立てたHIDレポートでテストしました。実際のHID POSスキャナーとリングでの確認が残っています。キーボード専用のリング（Bluetooth HID）はOSでペアリングし、キーボードとして動きます。 |
| WebSerialによるUSBのはかり：梱包で重量を読んで表示し、箱を閉じるときに使う | シミュレーション | `lib/devices.ts`（`parseScaleLine`、「W」のポーリング）、`pages/Operations.tsx`（梱包、`weightKg` つきの `pack.close`）、偽の `navigator.serial` での `equipos.spec.ts` › "báscula USB…" | テストした形式：`ST,GS,+0001.250kg`、kg、g、lb、oz。実際のはかり（メーカーごとの独自形式）での確認が残っています。 |
| ブラウザーの対応状況の検出と、わかりやすい代替手段（キーボードモード） | 対応済み | `supportsWebHid/Serial/Bluetooth`、`SIN_SOPORTE`、`equipos.spec.ts` › "sin WebHID…" | SafariとFirefoxにはこれらのAPIがありません。キーボードモードはすべてで動きます。 |
| ハンディターミナルと梱包での、接続中の機器の表示 | 対応済み | `pages/Rf.tsx`、`rf/RfRunner.tsx`、`pages/Operations.tsx` の中の `components/LocalDevices.tsx`（`DeviceIndicator`） | 色だけでなくテキストでも表示し、接続と切断をアナウンスします。 |
| アシスタントのアクセシビリティ（各手順でaxe、各手順のタイトルと最初のエラーへのフォーカス） | 対応済み | `accesibilidad.spec.ts` › "asistente Conectar un equipo…" | |

### 5.12 自動で更新されるドキュメント（第6ウェーブ）

プロジェクトオーナーの依頼：変更がアップロードされたらすぐに、ドキュメントが最新になること。説明：`docs/README.md`（自動生成のリファレンス）と技術マニュアル15.2。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| モジュールごとのコマンドのリファレンス：説明、権限、型と例つきの入力、既知のエラー、承認、破壊的かどうか | 対応済み | `apps/server/src/docs/referencia.ts`、`docs/referencia/comandos/`、`docs-referencia.test.ts` | エラーはコマンドのファイル（固定のメッセージ）から読み取ります。共有関数のエラーは表示されず、ページにその旨が書かれます。 |
| 設定、初期の権限とロール、アウトボックスのイベント、機器の契約の一覧 | 対応済み | `docs/referencia/ajustes.md`、`permisos.md`、`eventos.md` | 各イベントの項目は、コードで送るオブジェクトから読み取ります。 |
| データベース：テーブル、説明つきの列、領域ごとのER図 | 対応済み | `apps/server/src/docs/base-de-datos.ts`、移行 `210_comentarios_tablas.sql`（125のテーブルすべてに `COMMENT ON TABLE`）、`docs/referencia/base-de-datos.md`、`docs-referencia.test.ts` | 移行したばかりの一時的なデータベースから読み取ります。Mermaidの図はここではビューアーで確認していません。GitHubが描画します。 |
| コミットから作る、日付別・メッセージ別の変更履歴ページ | 対応済み | `apps/server/src/docs/cambios.ts`、`docs/CAMBIOS.md`、`docs-referencia.test.ts` | それを再生成した最後のコミットまでです（コミットは自分自身を一覧に載せられません）。 |
| `docs:check` はすべてを対象にし、コマンド、クエリ、設定の説明がないと失敗する（スペイン語のメッセージ） | 対応済み | `apps/server/src/cli/docs.ts`、`ci.yml` のジョブ `test`、`docs-referencia.test.ts` | `main` では厳格です。ほかのブランチでは止めずに再生成します。 |
| 自動更新：ブランチへのpushごとに再生成し、そのブランチに `docs: regenerada` をアップロード。`main` では検証だけ | 対応済み | `.github/workflows/docs.yml` | まだGitHubでは動いていません（生成と確認はここでテストしました）。 |
| 自動生成と印を付けた、手で編集しないよう注意書きのあるフォルダー | 対応済み | 各ページ先頭の注意書き、`.gitattributes`（`linguist-generated`） | |

### 5.13 予算と変更のベストプラクティスを備えたインフラ（第7ウェーブ）

プロジェクトオーナーの依頼：3つのレベル（低、中、高）の予算を含むインフラの項目を作り、同じアプリなのになぜコストが違うのかを説明すること。そして、変更を入れるときとコマンドに名前を付けるときのベストプラクティス。ドキュメントだけで、新しいコードはありません。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 3つのレベルの予算：運営規模、サーバー、ネットワーク、現場の機器、バックアップ、監視、セキュリティ、ライセンス、電力、ドメイン、メール、導入、サポート | 対応済み | `docs/infraestructura.md`、第3〜6節 | 出典と日付（2026年12月23日）つきの、USDとMXNの見積もり。コンサルティングの時間、配線、予備のインターネット、サポートは公開の出典のない仮定で、その旨を書いています。 |
| 同じアプリなのになぜコストが違うのか（可用性、量、稼働時間、監査、機器、サポート、環境） | 対応済み | `docs/infraestructura.md`、第1節 | |
| プロジェクトの測定値に基づくサイズ | 一部対応 | `docs/infraestructura.md`、第2節（規模とRFのベンチマーク） | すべて4 CPUのマシンで測定しました。2 vCPUのマシン、別のマシンのデータベース、アプリの2つのインスタンスは測っていません。 |
| レベルごとの初期費用と月額費用の表 | 対応済み | `docs/infraestructura.md`、第7節 | |
| 節約の方法（スマートフォンでのPWA、再生品のプリンター、クラウドとオンプレミスのサーバー） | 対応済み | `docs/infraestructura.md`、第8節 | |
| 変更を入れるときのベストプラクティス：開発 → テスト → 本番の流れ、小さな変更、試し実行、バージョンとロールバック、誰が承認するか、変更の時間帯、現場への周知 | 対応済み | `docs/manuales/buenas-practicas.md`、パート1 | 別の人によるレビューをシステムが求めるのは機密性の高いもの（承認）だけで、それ以外は慣行です。 |
| コードと照らし合わせた命名規則（コマンド、クエリ、設定、イベント、ルール、フロー、項目、ロケーション、品目） | 対応済み | `docs/manuales/buenas-practicas.md`、パート2、`core/registry.ts`、`modules/admin.ts`、`modules/rules.ts`、`modules/security.ts`、`modules/setup.ts` の検証 | `dominio.accion` の形式は慣習で、登録が求めるのは名前が重複しないことだけです。 |
| してはいけないことと、変更をアップロードする前のチェックリスト | 対応済み | `docs/manuales/buenas-practicas.md`、パート3 | |

### 5.14 オブザーバビリティ：ログ、トレース、エラー、メトリクス（第7ウェーブ）

プロジェクトオーナーの依頼：エラーの追跡、ログ、トレースがすでにカバーされているかを確認し、足りないものを、有料サービスを必須にせずに補うこと。説明：技術マニュアル16.2と管理マニュアル17.4。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| レベル、時刻、traceId、組織、ユーザー、コマンド、所要時間、結果を含むJSONログ。`LOG_LEVEL` によるレベル | 対応済み | `apps/server/src/obs/log.ts`、`obs/comandos.ts`、`observabilidad.test.ts` › "el comando guarda el código en su bitácora y sus eventos, y el registro lo trae" | コマンドの入力はログに記録しません。 |
| ログにも保存したエラーにも秘密情報や個人データがない | 対応済み | `obs/log.ts` の `redact()` と `redactText()`、`observabilidad.test.ts` › "oculta campos sensibles…"、"un inicio de sesión fallido no escribe la contraseña…"、"el error guardado tampoco lleva secretos" | |
| リクエストごと・コマンドごとに1つのtraceIdを、`x-trace-id` とエラーの本文に | 対応済み | `obs/http.ts`（`observeHttp`）、`obs/trace.ts`、`observabilidad.test.ts` › "cada respuesta lleva x-trace-id…"、"un error devuelve el código en el cuerpo…" | 呼び出し元からの `traceparent`（W3C）を受け付けます。 |
| traceIdが `ctx.call`、アウトボックス、ワーカーまで届く | 対応済み | 移行 `240_observabilidad.sql`（`wms.trace_id` の `DEFAULT` による `trace_id`）、`worker.ts`、`observabilidad.test.ts` › "un comando fuera de HTTP también tiene código y el worker lo continúa" | `ctx.call` はトランザクションとトレースを共有します（手順 `subcomando`）。Webhookは `traceparent` を送ります。 |
| Webとハンディターミナルがエラーに「追跡コード」を表示する | 対応済み | `apps/web/src/components/ui.tsx`（`TraceCode`）、`lib/api.ts`、`rf/RfRunner.tsx` | typecheckで確認。e2eテストはありません（この環境にブラウザーがないため）。 |
| 使わなければパッケージを読み込まない、任意のOpenTelemetry（OTLP） | 対応済み | `obs/otlp.ts`、`observabilidad.test.ts` › "sin OTEL_EXPORTER_OTLP_ENDPOINT no manda nada; con la variable manda OTLP/JSON" | 偽のコレクターでテストしました。実際のコレクターに対してはしていません。 |
| ハッシュでまとめ、件数、初回と最終の時刻、例のtraceIdを持つエラー | 対応済み | `obs/errores.ts`、テーブル `wms.error_group`、`observabilidad.test.ts` › "el mismo error en el mismo lugar suma…"、"una ráfaga del mismo error se junta…" | |
| 上限があり個人データを含まないエンドポイントによる、Webとハンディターミナルのエラー | 対応済み | `POST /api/client-errors`（`obs/http.ts`）、`apps/web/src/lib/errores.ts`、`observabilidad.test.ts` › "la web manda un error con sesión…"、"sin sesión no se guarda, y hay límite…" | |
| 機器のゲートウェイのエラー | 対応済み | `POST /api/devices/errors`（`http/devices.ts`）、`withErrorReporting`（`apps/gateway/src/log.ts`）、`DeviceClient.reportError`、`observabilidad.test.ts` › "el gateway manda sus errores…"、"el registro del gateway manda cada error una vez por minuto" | |
| クエリ `view.errors` と `view.trace`、管理者とサポート向けのエラーの画面 | 対応済み | `modules/observabilidad.ts`、`apps/web/src/pages/Errores.tsx`、ロール `support`、`observabilidad.test.ts` › "view.trace junta comandos y pasos…" | 画面のe2eテストはありません。 |
| `SENTRY_DSN` による、任意のSentryまたはGlitchTip互換 | 対応済み | `obs/errores.ts` の `sendToSentry`、`observabilidad.test.ts` › "con SENTRY_DSN manda el error al store…" | 偽のサーバーでテストしました。 |
| トークンで保護するか内部ネットワークだけに限った、Prometheus形式の `/metrics` | 対応済み | `obs/metricas.ts`、`obs/http.ts`、`observabilidad.test.ts` › "sin token solo desde la red interna…" | 本番では、`METRICS_TOKEN` がないと `/api/doctor` が警告します。 |
| Docker Composeのプロファイル `observabilidad`（コレクター、Jaeger、Prometheus、ダッシュボードつきのGrafana） | 一部対応 | `docker-compose.yml`、`docker/observabilidad/` | `docker compose config` で検証し、YAMLが正しく読めることを確認しました。イメージはここ（Dockerなし）でもCIでも起動していません。 |

### 5.15 ターミナルモード：SSHまたはtelnetでのVT100/VT220端末（第8ウェーブ）

プロジェクトオーナーの質問：画面が端末のように見えるハンディターミナルに最適化されているか、それともブラウザーが必要か。両方でできるべきだ。答え：2つの方法が共存します。パッケージ `apps/terminal` が、同じフローをテキストモードで提供します。マニュアル：ユーザー6.4、管理13.5、技術13.10。テストは `apps/terminal/test/` にあります。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| ロジックを重複させずに、ブラウザーのハンディターミナルと同じフロー（手順のエンジン、カスタマイズして公開したフロー） | 対応済み | `sesion.ts` は `apps/server/src/modules/rf-engine.ts` を使い、`view.rf_flows` を読む。`buildCommandInput` を `RfRunner.tsx` と共有、`flujos.test.ts` › "un flujo personalizado publicado desde el Diseñador aparece y corre igual" | `RfRunner.tsx` から再現している部分は、技術マニュアル13.9の表にあります。 |
| ターミナルとPWAが同じデータで同じコマンドを送る | 対応済み | `flujos.test.ts` › "mover y el flujo personalizado: misma entrada, campo por campo"、"surtir y acomodar: con la misma tarea, la misma entrada" | PWAは、`RfRunner.tsx` と同じ順番でエンジンを使ってたどります（ブラウザーではなく）。 |
| 実際のサーバーに対するSSHでの入庫、棚入れ、ピッキング、棚卸、移動。データを求める独自ルールつき | 対応済み | `flujos.test.ts` › "recibir…"、"acomodar…"、"surtir…"、"contar…"、"mover…" | BearerつきのHTTP APIと冪等性で。近道はなし。 |
| 暗号化されたSSH。telnetは任意で初期状態ではオフ、警告つき | 対応済み | `servidor-ssh.ts`、`servidor-telnet.ts`、`teclas.test.ts` › "telnet está APAGADO por defecto…"、`telnet.test.ts` › "sin TERMINAL_TELNET no se abre el puerto"、"avisa al arrancar…" | ホスト鍵はリポジトリの外（権限600のファイルまたは変数）。 |
| 20×16、16×8、40×8、80×24の画面プロファイル、またはクライアントが報告するサイズ | 対応済み | `pantalla.ts`、`pantalla.test.ts` › "acomodo por perfil"、`retoma.test.ts` › "perfil 16x8 por usuario SSH…"、`telnet.test.ts`（NAWS 16×8） | |
| 初期状態ではASCIIのみ、最小限の再描画、数ミリ秒のレンダリング | 対応済み | `pantalla.test.ts` › "texto ASCII seguro"、"redibujo mínimo"、`pnpm --filter @almacen/terminal bench`（CI、パフォーマンスのジョブ） | 手順の切り替えのレンダリングは0.014 ms。コマンドを含めると、ターミナルはブラウザーの `fetch` にかかる時間に約3 msを加えます（技術マニュアル13.10）。 |
| 設定できるファンクションキーとショートカット（F1、F3、F4、Ctrl-X）、キーボードとしてのスキャナー、エラー時のBEL | 対応済み | `teclas.ts`、`teclas.test.ts`、`flujos.test.ts` › "F1 muestra las teclas…" | |
| 無操作、切断後の再開、重複しない再送 | 対応済み | `registro.ts`、`sesion.ts`、`retoma.test.ts` › "se corta la señal a media línea…"（同じキー、1回だけ適用）、"inactividad…" | セッションはメモリー上にあります。サービスを再起動したら、もう一度ログインします。 |
| ターミナルエミュレーターを持つ実際のハンディターミナル（VT100/VT220、telnetとSSH） | シミュレーション | テスト用のSSHクライアント `ssh2`（20×16と80×24）と、NAWSつきのtelnetクライアント（16×8）で、実際のサーバーに対して | 各モデルのハンディターミナルとそのエミュレーターでのテストが残っています：フィンガープリント、サイズ、ファンクションキー、Enterつきのスキャナー、GS1-128（管理13.5、「Antes de operar（運用の前に）」）。 |

---
## 6. 設定、カスタマイズ、訂正、AI

### 6.1 多階層の設定

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 場所の軸：組織 → 倉庫 → ゾーン → ロケーションの種類 → ロケーション | 対応済み | `src/core/config.ts` の `ScopeKind` | |
| 商品の軸：クラス → 品目 → 荷主ごとの品目 → 倉庫ごとの品目 | 対応済み | `item_class`、`item_family`、`item`、`item_warehouse`、`administracion.test.ts` › "el mismo artículo usa FEFO en un almacén y FIFO en otro"、`reglas.test.ts` › "un ajuste de la familia lo heredan sus artículos…" | 品目は1つの荷主に属するので、「品目」はすでに「荷主ごとの品目」です。 |
| プロセスの軸：テンプレート → 計画 → ウェーブ → バッチ → 作業 → 明細 | 一部対応 | 顧客と倉庫ごとのウェーブのテンプレート（`wave.template_set`、`surtido.test.ts` › "plantilla por cliente…"） | 作業や明細の単位で決まる設定はありません。 |
| 品目ごとの独自機能（温度、2回スキャン、混載のブロック） | 対応済み | `reglas-propias.test.ts` › "pide un dato extra (segundo escaneo)…"、"al recibir refrigerado exige la temperatura"、`ubicaciones.test.ts`（混載） | |
| リリース前のプレビューつきのマクロ計画 | 一部対応 | `wave.preview`、`surtido.test.ts` › "plantilla por cliente, vista previa sin cambios…" | キューではなく、コマンドの中で実行します。 |
| 各値がどこから来たかを示す | 対応済み | `core.test.ts` › "gana el nivel más específico y dice de dónde sale" | |
| 設定の変更はすべて、履歴と元に戻す機能つきの、監査されるコマンド | 対応済み | `core.test.ts` › "guarda historial de cada ajuste y regresa a una versión anterior en un clic" | |

### 6.2 フローを壊さないカスタマイズ

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 検証済みの、倉庫ごとの、元に戻せるRF画面のバリエーション | 対応済み | `ui.test.ts` › "no deja ocultar un paso obligatorio ni inventar campos"、"se guarda solo si es válida y se aplica por almacén"、`entradas.test.ts` › "cada paso de cada flujo RF es un campo real de su comando" | |
| 前後のフックまたは置き換えで、検証を引き継ぐもの | 対応済み | `cumplimiento.test.ts`（レイヤー） | |
| どの拡張機能もオフにできない不変条件 | 対応済み | 同じテスト（在庫数、スキーマ、権限は有効のまま） | |
| 画面、インポート、API、レポートでのカスタム項目 | 対応済み | `administracion.test.ts` › "campos personalizados"（6件） | |
| テスト環境：各バリエーションを、有効にする前にデモデータで実行する | 一部対応 | 独自ルール：1つのケースまたは最近の移動に対する `rule.simulate`。デザイナーのフロー：`flow.rehearse`（フローをたどり、dryRunでコマンドを試す）、`disenador.test.ts` › "ensayo con el servidor…" | カスタマイズのバリエーションは構造の検証を通るだけです。デザイナーの試し実行は環境のデータで行いますが、公開前に必須ではありません。 |
| 最小限の手順のハンディターミナル：1手順に1スキャン、提案される数量とロケーション、スキャンで検証済みのものは確認しない、次の作業が自動で出る。倉庫ごと・フローごとに調整できる省略設定（`ui.rf_speed`） | 対応済み | `rf-pasos.test.ts` › "cada caso cabe en su presupuesto y ninguno cuesta más que antes"（例外つきの40ケース：欠品、使用中のロケーション、違うロット、一部の数量）、"el motor de la pistola es la misma copia que se prueba aquí"、"view.rf_scan dice qué pasos aplican y lo que falta del ASN"、"view.rf_speed combina lo de fábrica con lo del almacén, por flujo"。ユーザーマニュアル6.3の前後比較の表（`pnpm docs:generate` が書く） | 第4ウェーブ。数え方は、ハンディターミナルが使うのと同じエンジン（`rf-engine.ts`）でシミュレートした巡回で、人を使ったストップウォッチではありません。ケース全体の画面数とキー操作数の合計：以前415、現在196。 |
| 個人ごと・ロールごとの表のカスタムビュー（列とその順番、フィルター、並び順、名前つき）。サーバーに保存し、削除しない | 対応済み | `vistas.test.ts`（5件：自分のビュー、個人が上書きできる既定つきのロールのビュー、既定は1つだけ、検証、DELETEなしのアーカイブ、組織ごとの分離）、テーブル `wms.view_pref`（移行180、組織ごとのRLS）、コマンド `view_pref.save` と `view_pref.archive`、クエリ `view.view_prefs`、`DataTable` のビューのバー（`apps/web/src/components/ViewBar.tsx`） | 第4ウェーブ。ブラウザーのバーには専用のPlaywrightテストがありません。ロジックはサーバーにあり、そこでテストしています。 |
| バージョンつきの拡張API | 対応済み | `registry.ts` の `EXTENSION_API_VERSION`、`cumplimiento.test.ts` › "una extensión escrita para otra versión de la API de extensiones no se carga y dice por qué" | このブランチで新規。最小限で、整数のバージョンとわかりやすい拒否だけです。 |

### 6.3 人為的ミスの訂正

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 元の記録を指し、逆の記録と正しい記録をひも付けて作る訂正 | 対応済み | `core.test.ts` › "corrige una captura equivocada sin contarla como faltante" | |
| ロスとは別の専用カテゴリー（入力ミス） | 対応済み | `view.kpis`（`category`）、同じテスト | |
| 時間枠としきい値：行った本人は承認なしで訂正、枠外は別の人が承認 | 対応済み | `inventory.correction_window_hours`、`core.test.ts` › "corregir el movimiento de otra persona pide aprobación" | |
| 連鎖の影響：後続の移動を示し、最小限の在庫調整を提案する | 一部対応 | `core.test.ts` › "si el inventario ya se usó, explica la cadena" | 説明してブロックしますが、最小限の在庫調整を自動では提案しません。 |
| 同じ仕組みでの入庫とインポートのバッチの取り消し | 対応済み | `inbound.test.ts` › "anular una recepción requiere aprobación y revierte lo recibido"、`import.revert` | |

### 6.4 任意のAIとML

| 用途 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 列のマッピングを提案する | 対応済み | `ai.test.ts` › "sugiere mapeos de columnas solo con nombres que existen" | |
| 読み取り専用の自然言語での質問 | 対応済み | `ai.test.ts` › "responde con una consulta de solo lectura y los permisos de la persona" | |
| エラーを説明する | 対応済み | `ai.test.ts` › "explica un error en pasos concretos" | |
| 需要予測 | 対応済み | `operations.test.ts` › "el pronóstico sigue una demanda estable y con tendencia"、"detecta la estacionalidad semanal" | |
| 在庫調整と訂正の異常 | 一部対応 | `view.anomalies`、`operations.test.ts` › "valores raros por z-score" | まだセキュリティのアラートには使っていません。凍結は破壊的な操作の件数を使います。 |
| 履歴から学習したピッキング時間の見積もり | 一部対応 | 作業管理の標準時間（`labor.ts`） | 設定した標準時間であり、履歴から学習したものではありません。 |
| プロバイダー：OpenAI、Anthropic、Ollama互換 | シミュレーション | `src/modules/ai-proveedores.ts`、`chatbot.test.ts` › "cada organización usa su proveedor y el local no cuenta como externo"（127.0.0.1のOpenAI互換の偽のサーバー）、"Anthropic usa claude-opus-5-5 y no manda nada sin autorización de la organización" | 実際のキーを使うテストはありません（使うべきでもありません：リポジトリはキーを保存しません）。各モデルの応答の質は測っていません。 |
| 「AIが提案、承認者」の監査ログ | 対応済み | `command_log.proposed_by_ai` と記録 `wms.ai_chat_log`（移行250）、`chatbot.test.ts` › "propone con ensayo, no guarda nada y solo ejecuta al confirmar (una vez)"、"guarda pregunta, herramientas, propuesta, confirmación, resultado y traceId" | チャットから確定したものには印が付きます。人が手でコマンドの画面に写した操作には、引き続き印が付きません。承認モードでは、コマンドを実行するのは `approval.decide` で、印は申請に残ります（`impact.proposedByAi`）。 |
| チャットボット：使う人の権限で動く | 対応済み | `chatbot.test.ts` › "nunca propone un comando que el rol no puede ejecutar"、"no puede leer con una consulta fuera de su rol"、"no se puede confirmar la propuesta de otra persona" | |
| チャットボット：画面での確認なしにデータを変えない。本番ではCONFIRMARの入力または承認 | 対応済み | `src/modules/ai-chat.ts`、`chatbot.test.ts` › "sin escribir CONFIRMAR no ejecuta; con CONFIRMAR sí"、"en modo aprobación crea una solicitud que otra persona aprueba"、"sin APP_ENV se comporta como producción" | 画面（`pages/Chatbot.tsx`）には専用のPlaywrightテストがありません。 |
| チャットボット：データに隠された指示で動作が変わらない | 対応済み | `chatbot.test.ts` › "una "instrucción" escondida en un dato no se vuelve propuesta ni acción" | 手順の分離（データを読む手順は決して提案しない）と、`<datos>` で囲んだデータ。実際の各モデルがどれだけ耐えるかは測っていません。 |
| チャットボット：何がサーバーの外に出るかのお知らせと、組織の許可 | 対応済み | `ai-proveedores.ts` の `dataNotice`、`chatStatus`、`chatbot.test.ts` › "Anthropic usa claude-opus-5-5…" | |
| チャットボット：マニュアルによる案内とエラーの追跡 | 対応済み | `ai-manuales.ts`、実際の `view.errors` と `view.trace`（`modules/observabilidad.ts`）を使う `ai-chat.ts` の `doErrors`、`chatbot.test.ts` › "guía un proceso con los manuales y dice de dónde sale"、"rastrea el último error de la persona"、"sin support.view solo ve sus propios errores" | `support.view` があれば、組織のまとめたエラーを見て追跡コードをたどれます。その権限がなければ、自分の失敗したコマンドだけです。コマンドの入力をモデルに送ることは決してありません。 |
| チャットボット：シナリオのテスト（説明またはマトリクス）はテストか開発の環境だけ | 対応済み | `ai-escenarios.ts`、`chatbot.test.ts` › "corre en pruebas, reporta pasó/falló y no deja nada guardado"、"se rechaza en producción y sin APP_ENV" | 各シナリオは、元に戻されるトランザクションの中で実行します。 |
| チャットボット：検証つきのフロー設計と、確認後の下書き | 対応済み | 実際の `view.flows`、`flow.validate`、`flow.save_draft`（`modules/flows.ts`）を使う `ai-chat.ts` の `doFlow`、`chatbot.test.ts` › "propone, valida en ensayo y guarda el borrador solo al confirmar"、"si la validación encuentra errores, dice cuáles y no propone guardar"、"sin flow.validate lo dice en vez de inventar" | 提案するのは下書きだけです。公開と元に戻す操作はチャットからは提案しません。チャットの画面は、ここではPlaywrightで実行していません。 |
| チャットボット：個人ごと・組織ごとの利用上限 | 対応済み | 設定 `ai.daily_limit_user` と `ai.daily_limit_org`、`chatbot.test.ts` › "respeta el límite diario por persona" | |
| シミュレーターの合成データ | 対応済み | `simulate.ts` | |

---

### 6.5 環境：本番、テスト、開発、アーカイブ（第6ウェーブ）

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 設定とマスターデータを、バージョン管理できるファイルに、コードで、id・秘密情報・個人データなしで書き出す | 対応済み | `pnpm entorno:exportar`、`entorno/secciones.ts`（18セクション）、`ambientes.test.ts` › "arma un archivo por código, sin ids, tokens ni contraseñas" | キーを並べたJSONとsha256のハッシュ。足りないセクション（リスク、箱、作業管理、レポート、RFのバリエーション、スロット）はマニュアルの第17節に一覧があります。 |
| 行き先と比較する：新規、前後つきの変更、行き先だけにあるもの、競合を、わかりやすいスペイン語で | 対応済み | `pnpm entorno:comparar`、`ambientes.test.ts` › "con diferencias: dice qué es nuevo…"、"ubicación con inventario, unidad distinta con movimientos y código repetido…"、画面 管理 → 環境 | 比較では、各変更をバスで試し実行（dryRun）し、失敗しそうなものは競合として表示します。画面には専用のPlaywrightテストがありません。 |
| バスのコマンド（権限、監査ログ、承認）で、1つのトランザクションで、削除せず、冪等に適用する | 対応済み | `pnpm entorno:aplicar`、`ambientes.test.ts` › "aplica en una sola transacción…, nunca borra, y la segunda vez no cambia nada"、"archiva lo que solo está en destino solo si se pide"、"quien no tiene permisos no aplica nada" | 競合のある部分は理由とともに飛ばします。試し実行を通ったものが失敗したら、すべてを元に戻します。 |
| 匿名化して外部への出力を止めたうえで、本番をテストにコピーする | 対応済み | `scripts/copiar-produccion-a-pruebas.sh`、`pnpm entorno:anonimizar`、`ambientes.test.ts` › "anonimiza personas, contactos y direcciones; invalida accesos; apaga salidas y equipos" | シェルスクリプトはCIで実行していません（データを変える部分はテスト済み）。コピーの監査ログのチェーンは、意図的に検証できなくなります。 |
| 照会専用の履歴アーカイブ | 一部対応 | `scripts/crear-archivo-historico.sh`（ロール `wms_archivo`、凍結オプション）。`APP_ENV=archivo` でバスが入力を拒否：`ambientes.test.ts` › "en el ambiente de archivo histórico el bus rechaza capturas" | ある日付時点のコピーです。本番はすべてを保持します（削除はしません）。スクリプトはCIで実行していません。 |
| 見える環境の表示と、本番以外での外部出力のブロック | 対応済み | `core/ambiente.ts`（`APP_ENV`、`PERMITIR_SALIDAS`）、`GET /api/environment`、バーの色つきラベル（`components/EnvBadge.tsx`）、`ambientes.test.ts` › "lee el ambiente, bloquea salidas…"、"la ruta pública dice el ambiente…" | WebhookとTCPでの直接印刷をブロックします。`APP_ENV` がなければ何もブロックせず（互換性のため）、`/api/doctor` が警告します。 |

### 6.6 画面からのフローとコマンドのデザイナー（第7ウェーブ）

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| ハンディターミナルの各フローを、ハンディターミナルを動かすエンジンで作った図（手順、条件、例外）として見る | 対応済み | `modules/flow-design.ts`（`buildGraph`、`toMermaid`）、`disenador.test.ts` › "el diagrama sale del motor: cambia si cambia el flujo"、"ciclo sin salida y nodo inalcanzable en el diagrama"、画面 `/disenador` | |
| 手順の追加、削除、並べ替え、設定（項目、ラベル、スキップ可、提案、条件、検証）、行き先のコマンドの選択、独自ルールの接続。ドラッグに加えてボタンでも移動 | 対応済み | `apps/web/src/pages/Disenador.tsx`、`apps/web/src/lib/flowDraft.ts` と `flowDraft.test.ts`、`apps/e2e/tests/disenador.spec.ts` | e2eテストは書いてtypecheckも通りますが、ここでは実行していません（ブラウザーなし）。 |
| 保存前の検証：コマンドの必須項目、存在しない項目、zodの入力に対する型、到達できない手順と抜け出せない循環、物理的なスキャン、手順の数、接続したルール、バージョン間の衝突、タイトルとバリエーション | 対応済み | `flow.validate`、`disenador.test.ts` › ブロック "flow.validate: un caso por tipo de problema"（21件。初期状態の31フローにエラーがないことを含む） | 該当の手順を示すスペイン語のメッセージ。 |
| 保存せずにテストデータで試し実行 | 対応済み | `flow.rehearse`（バスのdryRun）、`disenador.test.ts` › "ensayo con el servidor: dice qué contestaría el comando sin guardar nada"、"ensayo puro…" | |
| 組織と倉庫ごとのバージョン：下書き、公開（承認は任意）、元に戻す。RLS、DELETEなし、変更できない定義 | 対応済み | `wms.design_version`（移行260）、`disenador.test.ts` › "volver atrás…"、"publicar puede pedir aprobación de otra persona"、"nada se borra, lo guardado no se cambia y otra organización no lo ve"、"permisos…" | |
| ハンディターミナルは公開されたバージョンを使う（倉庫 → 組織 → 初期状態とそのバリエーション） | 対応済み | `modules/flows.ts` の `view.rf_flows`、`disenador.test.ts` › "guardar borrador no cambia la pistola; publicar sí…"、"el almacén puede tener su propio diseño…"、"un flujo nuevo publicado aparece en la pistola y uno oculto no" | |
| 更新されるドキュメント：公開時のフローのページ、エンジンから作ってCIで確認するマニュアルとリファレンスの図 | 対応済み | `doc_md` と `view.flow_doc`、`docs/referencia/flujos-rf.md` とユーザーマニュアルの印 `rf-diagrama-…`（`pnpm docs:generate` / `docs:check`、`src/docs/flujos-rf.ts`） | あるインストールで公開したものは、そのインストールで文書化されます。リポジトリは初期状態のフローを文書化します。 |
| 画面からのコマンド：表示テキストと、検証とバージョンつきの複合コマンド（マクロ）。任意のコードは不可 | 対応済み | `modules/command-designs.ts`、`disenador.test.ts` › ブロック "comandos compuestos (macros) y textos de comandos"（5件：破壊的な操作も承認もなし、1つのトランザクション、各手順の権限、テキストのみ） | ロールごとの権限はもともとロールと権限の画面で編集できました。新しいロジックはコードだけで（技術マニュアル13.8）。 |
| デザインは設定パッケージとともに環境間を移動する | 対応済み | `entorno/secciones.ts` のセクション `disenos`、`disenador.test.ts` › "viaja a otro ambiente con el paquete de configuración" | |
| キーボードとスクリーンリーダーで使える、技術者でない人向けの段階的なアシスタント | 一部対応 | `Disenador.tsx` の4段階のアシスタント、`disenador.spec.ts` のaxeつきe2e | 追加、削除、移動、テキストの変更、新しいフローの作成を扱います。条件と検証はエディターで設定します。実際のスクリーンリーダーでのテストも、ここでのPlaywrightの実行もありません。 |

### 6.7 システムのプロセスのデザイナー（第8ウェーブ）

オーナーの依頼：デザイナーが、ハンディターミナルの画面だけでなく
システムのプロセスも扱えるようにすること。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| システムの各プロセスを図として見る：入庫、棚入れ、循環棚卸、ピッキングと出荷、補充、返品、在庫移管、外部連携とイベント | 対応済み | `modules/process-design.ts`（`PROCESSES`、`toProcessMermaid`）、`/disenador` のタブ「システムのプロセス」、`procesos.test.ts` › "los procesos de fábrica pasan sin errores…"、"el diagrama y la documentación dicen qué está apagado y qué solo documenta" | 一覧は各モジュールのコードから作ります。`procesos.test.ts` › "cada comando del catálogo existe y cada evento lo emite el código de verdad"。 |
| 手順の追加、移動、削除、設定（有効、ロール、条件、承認、メモ）、トリガーのオン・オフ、各イベントを誰が読むかの記入。すでにあるコマンドだけで | 対応済み | `apps/web/src/pages/DisenadorProcesos.tsx`、`apps/e2e/tests/disenador-procesos.spec.ts` | e2eテストは書いてtypecheckも通りますが、ここでは実行していません（ブラウザーなし）。新しい手順（`x_…`）は文書化するだけです。 |
| 公開をブロックするチェック：必須の段階の削除、ありえない順番、存在しないコマンドやロールが実行できないコマンド、循環、決して満たされない条件や矛盾する条件、ありえない承認、重複したトリガー、保存済みの設定との衝突。消費者のいないイベントと効果のない独自ルールは警告 | 対応済み | `process.validate`、`procesos.test.ts` › ブロック "process.validate: un caso por tipo de problema"（14件）と "choque con un ajuste guardado: no deja publicar…" | 該当の段階を示すスペイン語のメッセージ。 |
| 組織と倉庫ごとのバージョン：下書き、公開（承認は任意）、あるバージョンまたは初期状態に戻す | 対応済み | `kind = 'process'` の `wms.design_version`（移行270）、`procesos.test.ts` › "guardar borrador no cambia nada; publicar sí…"、"el almacén manda sobre la organización, y sin versión vale lo de fábrica"、"permisos…" | |
| 公開したものが実際の業務に効く | 一部対応 | `inbound-core.ts`、`counts.ts`、`returns.ts`、`loads.ts`、`devices-core.ts` から呼ぶ `modules/process-gates.ts`（`stageOn`、`triggerOn`）、`procesos.test.ts` › "efecto real: la etapa de inspección apagada gana sobre el ajuste y su condición se respeta"、"…sin "Acomodo listo al recibir"…"、"…un disparador de conteo apagado…"、"…devoluciones sin inspección…" | 実際に効くのは7か所です（品質検査、入庫時に棚入れ準備完了、2段階、棚卸の4つのトリガー、封印、箱を閉じるときのラベル、返品の検品）。順番、ロール、効果のない段階の条件、承認、新しい手順は文書化するだけです。画面と技術マニュアル（13.9）が、要素ごとにそれを示しています。封印とラベルは、ゲートの関数でテストしており、完全な積み込みではテストしていません。 |
| 公開時にドキュメントを再生成し、初期状態のリファレンスは同じ一覧から作り、図はCIで確認する | 対応済み | `doc_md` と `view.process_versions`、`docs/referencia/procesos.md`（`src/docs/procesos.ts`、`pnpm docs:generate` / `docs:check`）、`pnpm docs:diagramas` が8つの図を描く | あるインストールで公開したものは、そのインストールで文書化されます。 |
| チャットボット：確認なしに何も実行せず、プロセスの変更を提案して検証する | 対応済み | `view.processes`、`process.validate`、`process.save_draft` を使う `ai-chat.ts` の `doProcess`、`chatbot.test.ts` › "procesos del sistema: propone, valida con process.validate y solo guarda el borrador al confirmar"、"procesos: si la validación encuentra errores…" | 下書きだけです。`process.publish` と `process.rollback` はチャットからは提案しません。 |
| プロセスは設定パッケージとともに環境間を移動する | 対応済み | `entorno/secciones.ts` のセクション `disenos`、`procesos.test.ts` › "viaja a otro ambiente con el paquete de configuración y otra organización no lo ve" | |
| アクセシブルなタブ（WCAG 2.2 AA）：キーボードで操作できるプロセスの一覧、ドラッグなしで動かせるボタン、アナウンスされるチェック結果 | 一部対応 | `DisenadorProcesos.tsx`（矢印キーで動くlistbox、ステータス領域「チェック結果」）、`disenador-procesos.spec.ts` のaxe | ここでのPlaywrightの実行も、実際のスクリーンリーダーでのテストもありません。 |

### 6.8 ロケーションごとの安全基準：高いラック、重量、寸法（第8ウェーブ）

オーナーの質問：倉庫に巨大なラックがある場合、入力された重量と寸法から、とても重いものが一番上に置かれるのをシステムはどう防ぐのか。使い方のガイド：標準の管理マニュアル第2.11節。設計：標準の技術マニュアル第6.5節。プロセス：`docs/procesos/reglas-almacenaje.md` 第1.9節。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| 物理的な単位（バラ、箱、パレットの高さを含むパレット）が、有効な高さ、幅、奥行きに収まること。底面の上で回転させ、許される場合だけ寝かせる | 対応済み | `core/location-safety.ts` のルール `fit_dimensions`（`handlingUnit`、`fitsInSpace`）、`normas-seguridad.test.ts` › "una tarima más alta que el hueco no entra…"、"una pieza larga entra girada…"、"elige la unidad física completa más grande…"、"revisa que quepa girando…" | 以前は総容積を比べるだけでした。初期状態で有効：ロケーションと品目に寸法がある場合だけ確認します。 |
| すべての経路（入庫、棚入れ、移動、補充、在庫調整、SQLでの移動）でのロケーションの最大重量 | 対応済み | 在庫数を書き込むのは `applyMovement` と `wms.mover_rapido` だけ。SQL関数は、重量や寸法の制限があるロケーションをすべて通常の経路に回す（移行280）、`normas-seguridad.test.ts` › "el peso máximo se respeta al mover y al ajustar, y el acomodo no lo propone"、`reglas.test.ts` › "carga por nivel y por bahía del rack"、`mover-paridad.test.ts` | |
| 荷役機器の高さごとの重量（フォークリフトの残存能力） | 対応済み | ルール `unit_weight_height`、設定 `location.max_unit_kg_by_height`、テスト "lo que se sube de una vez no pasa lo que aguanta el equipo a esa altura" | 初期状態ではオフ：表は各機器の銘板から作ります。 |
| cm単位の高さと段ごとの「重いものは下に」。ロケーションに段の高さがなければラックから取る | 対応済み | ルール `heavy_height` と `heavy_level`、テスト "rechaza el pesado arriba del nivel…"、`reglas.test.ts` › "pesados no arriba de cierta altura" | 初期状態ではオフ（ラックによるため）。有効にする方法：管理マニュアル2.11。デモ（`pnpm db:seed`）は、マニュアルの値（段2、23 kg、積み上げ180 cm、ラックのゾーンのリーチフォークリフトの銘板）でオンにし、重い品目を2つ入れています。`demo.test.ts` › "trae encendidas las normas de seguridad por ubicación y el inventario inicial las cumple"。 |
| 積み上げの最大高さ | 対応済み | ルール `load_height`、設定 `location.max_load_height_cm`、テスト "una tarima más alta que la norma no entra ni en piso, salvo con excepción" | |
| 銘板のデータ（段ごとと枠ごと）によるラックの荷重と、確認に必要なデータがないときの警告またはブロック | 対応済み | `rack.set_load_data`、列 `level_loads_kg` と `frame_load_kg`（移行280）、`location.safety_missing_data`（初期値 `warn`）つきのルール `safety_data_missing`、テスト "sin datos de placa avisa; en modo bloquear no deja pasar…"、"carga por nivel de la placa y por marco: nunca se exceden" | ベイは、1つの枠が耐えられる荷重を決して超えません（保守的：どの枠も超えない）。 |
| わかりやすいメッセージと提案する代替案つきの拒否。理由、使用回数、期限つきの、監査される監督者の例外。物理的な限界には決して適用しない | 対応済み | `core/safety-exceptions.ts`、`safety_exception.grant` / `revoke`、`view.safety_exceptions`、ポリシーの基準に `CHECK` を持つテーブル `wms.location_safety_exception`、テスト "solo supervisión autoriza, con motivo; el uso queda auditado y se acaba" | エラーには `details.alternative` が入るので、ハンディターミナルはテキストを読まずにそれを表示できます。 |
| 提案される棚入れは、ルールが拒否するものを決して提案せず、すでに移動中のものも数える | 対応済み | `suggestPutaway` とゾーンによる検索は、`inTransit` つき・例外なしで `destinationViolation` を使う、テスト "cuenta lo que ya va en camino y nunca propone lo que se rechazaría" | 以前は、続けて2回提案すると、重量的に空いている同じ場所を示すことがありました。 |
| 「ここに入りますか？」の確認、銘板の入力、例外の許可を行う画面 | 一部対応 | `/reglas` のタブ「ロケーションの安全」（`apps/web/src/pages/Reglas.tsx`）、クエリ `view.location_safety`、標準のデモのスクリーンショット `reglas-seguridad-ubicacion` と `normas-seguridad-rechazo`（`apps/e2e/capturas/sistema.capturas.ts`）、管理マニュアル2.11からリンク | ハンディターミナルは、拒否のメッセージをほかのエラーと同じように表示し、例外を申請するボタンはありません。スクリーンショットはタブをたどりますが、そこから例外を許可・取り消しするe2eテストはありません。 |

### 6.9 AIアシスタントのセキュリティ：許可リスト、トークン、ブロック（第8ウェーブ）

依頼：チャットボットに、システムを壊す操作をさせないこと、質問した人のロールが許すことだけをさせること、
攻撃に耐えること。テストでは、どんな指示にも**従う**偽のプロバイダー（最悪のケース）を使います。
測っているのは、サーバーがそれを止めることです。

| 要件 | 状態 | 根拠 | 注記 |
|---|---|---|---|
| アシスタントが読む、提案する、試し実行する、シナリオに入れるものの明示的な許可リスト。「決してしない」リスト（ユーザー、ロール、キー、設定、環境、インポート、外部連携、機器、プリンター、デザインの公開や差し戻し、ラックの例外、破壊的なものと一括のもの）が常に優先 | 対応済み | `src/modules/ai-seguridad.ts`（`CHAT_COMMANDS`、`SCENARIO_COMMANDS`、`CHAT_QUERIES`、`NUNCA`、`revisarComando`）、`chatbot-seguridad.test.ts` › "cada comando y consulta de la lista existe y ninguno choca con la lista de "nunca""、"el administrador (permiso "*") solo recibe la lista permitida, nunca lo sensible"、"las publicaciones y regresos de flujos y procesos siguen fuera (también como ensayo)" | 以前はブロックリストでした。管理者には `setting.set`（MFA、セッション）、`safety_exception.grant`、`import.apply`、`webhook.subscribe`、`macro.run`、`rule.create` などが渡っていました。 |
| 各読み取りと実行は実際のユーザーで（権限、権限範囲、組織と荷主ごとのRLS、承認）。人だけ | 対応済み | その人をアクターとする `runQuery` と `bus.execute`、新しいクエリ `view.my_command_failures`（以前は直接のSQL）、`chatbot-seguridad.test.ts` › "un rol sin el permiso de una consulta no la lee aunque el modelo la elija"、"lo que ejecuta la confirmación pasa por el bus con el usuario real…"、"una llave de API o un equipo no conversan con el asistente"、"el asistente de otra organización no ve el inventario de esta" | |
| 人、組織、正確な内容にひも付いた1回限りのトークンによる確認。改ざんされたトークンや別の提案のトークン、他人や別の組織の提案、期限切れ、再利用、余分な項目、内容が変わったものを拒否 | 対応済み | `ai-chat.ts` の `confirmProposal` と `runScenarioPlan`（SHA-256のハッシュ、`timingSafeEqual`、`.strict()`、`pg_advisory_xact_lock`）、`chatbot-seguridad.test.ts` › ブロック "confirmación: token de un solo uso…"（8件。"dos confirmaciones al mismo tiempo: solo una se ejecuta" を含む） | 以前は提案をidだけで確認でき、2回目の試行では前の結果を返していました。 |
| 直接のインジェクション（作業者が管理者の操作を求める、公開や権限の変更を求める） | 対応済み | `chatbot-seguridad.test.ts` › "un operador que pide acciones de administrador no recibe nada y queda el bloqueo"、"pedir publicar un flujo solo puede terminar en un BORRADOR que la persona confirma" | |
| 間接的なインジェクション（SKUの説明、入庫のメモ、外部連携のエラー、ファイルの列）：データには印が付き、モデルが従っても何も実行されない | 対応済み | `ai.ts` の `asData`（現在は `explainErrorAi` と `suggestMappingAi` でも）、`chatbot-seguridad.test.ts` › "un SKU con instrucciones en su descripción llega como DATO…"、"aunque el modelo "obedezca" y proponga ajustar o mover todo, el servidor lo frena"、"una nota de recepción con instrucciones no se vuelve propuesta" | 実際の各モデルがどれだけ耐えるかは測っていません。保証しているのは、リストにないものや確認のないものをサーバーが何も実行しないことです。 |
| 応答、エラー、記録に秘密情報（プロバイダーのキー、環境変数、ヘッダー）が漏れない | 対応済み | `ai-seguridad.ts` の `sinSecretos` と `limpiarSecretos`、`chatbot-seguridad.test.ts` › ブロック "secretos"（3件） | 秘密情報らしい名前（`KEY`、`SECRET`、`TOKEN`、`PASSWORD`…）の変数の値と、既知のパターン（`sk-…`、`Bearer …`）を認識します。別の名前で保存された秘密情報は認識しません。 |
| 悪用：メッセージとコンテキストの最大サイズ、1ターンあたりのモデル呼び出しの上限、個人（分と日）と組織ごとの割り当て | 対応済み | `ai-seguridad.ts` の `conTopes`、`ai-chat.ts` の `checkLimits` と新しい設定 `ai.minute_limit_user`、`chatbot-seguridad.test.ts` › ブロック "abuso: tamaño, ráfagas y topes por turno" | |
| 各提案、確認、拒否、ブロックの、秘密情報を含まない監査できる記録 | 対応済み | 移行300（`kind = 'bloqueo'`）、`ai-chat.ts` の `logBlock`、`chatbot-seguridad.test.ts` の各テストがそのブロックを確認 | |
| ルート `/api/ai/*`（指標、外部連携の受信トレイ）とシナリオも同じルールに従う。シナリオは本番では決して動かない | 対応済み | `ai-chat.ts` と `http/app.ts` の `guardedAi`、`ai-escenarios.ts` の `validarPlan`、`chatbot-seguridad.test.ts` › "proponer fuera de la lista por /api/ai/propose…"、ブロック "escenarios: nunca en producción ni con comandos de administración" | 以前は、シナリオの計画にロールのどんなコマンドでも入れられ、印刷も含まれていました（`lpn.print` は、元に戻すトランザクションの中でも実際のプリンターに出力されます）。 |

## 7. シミュレーションのものと、実際のハードウェアや人が必要なもの

| 対象 | 現在のシミュレーション方法 | 検証に必要なこと |
|---|---|---|
| ハンディスキャナー（キーボードウェッジ、Zebra DataWedge、Honeywell） | `escaner.spec.ts` がハンディスキャナーの速さでコードを入力し、スキャンが必須の場所で手入力が拒否されることを確認 | DataWedgeを設定（サフィックスEnter）したAndroid端末で、手袋をして入庫、ピッキング、棚卸のフローをテストする |
| スマートフォンのカメラ | コードを映す偽の動画を使うChromium（`apps/e2e/scripts/camara-falsa.mjs`）。システムが描いたコードをZXingが読む | 倉庫の照明と印刷したラベル（傷ついた、曲がった、ラミネートした）での、実際のiPhoneとAndroid |
| iPhone / Safari | プロジェクト `mobile-webkit`（WebKitでエミュレートしたiPhone 14） | 実際のiPhoneにPWAをインストールする：カメラ、バックグラウンド、電波なしでのキュー（iOSの制限は計画のリスクです） |
| AndroidのRF端末 | プロジェクト `mobile-chromium`（エミュレートしたPixel 7） | ブラウザーつきの実際のZebraまたはHoneywellの端末 |
| ターミナルエミュレーターつきのハンディターミナル（テキストモード、VT100/VT220） | 実際のサーバーに対する、テスト用のSSHクライアントとNAWSつきのtelnetクライアント（`apps/terminal/test`） | 各モデルのハンディターミナルとそのエミュレーター：フィンガープリントの受け入れ、画面サイズ、ファンクションキー、Enterつきのスキャナー、GS1-128ラベル |
| スキャン時の音と振動 | コードのみ（`scanner.ts`） | 倉庫の騒音の中で、実機で確認する |
| USB HID POSスキャナーとBluetoothのリング型スキャナー | 手で組み立てたHIDレポート（`devices.test.ts`）、テストでの `emitScan` | HID POSモードのスキャナー（Chrome、WebHID）と、BLEシリアルサービスのリング。読み取りがハンディターミナルに入ることを確認する |
| USBのはかり（WebSerial） | `ST,GS,+0001.250kg` を送る偽の `navigator.serial`（`equipos-simulado.ts`） | メーカーの違う2〜3台のはかりを、連続モードと「W」の要求で |
| Zebraプリンター | `src/labels/printer-sim.ts`（9100で待ち受け、受け取ったものを保存）。ZPLを検証して描画 | 実際のZebra（203と300 dpi）で印刷し、印刷したラベルをスキャンする |
| ゲートウェイ経由の機器（はかり、シリアル/TCPのスキャナー、RFID、MQTT） | TCPとメモリー上のMQTTブローカーによる `apps/gateway/src/simulators` のシミュレーター。`@almacen/device-sdk/testing` の偽のサーバー、プリンターとはかりには実際のサーバー（`equipos-cable.test.ts`） | 実際のUSB-COMのはかりとスキャナー（LinuxとWindows）、固定式RFIDリーダー、TLSつきのMosquittoブローカー、倉庫のPCにサービスとしてインストールしたゲートウェイ |
| AIとチャットボット | `AI_PROVIDER=simulado`（固定ルール、ネットワークもキーもなし）と、テストでのOpenAI互換の偽のサーバー | 自分のAnthropicまたはOpenAIのキー、またはローカルのOllama/vLLM。応答の質、実際の機器での時間、コストを確認する（ガイドは `docs/manuales/chatbot.md`） |
| 倉庫でのパイロット | 人為的ミスを入れた業種ごとのシミュレーター（`pnpm simulate`、`seed:nicho`） | 小さくてもよいので実際の倉庫で、数週間 |
| macOSとWindowsでのDocker | テストしていない | macOS（IntelとApple）とWindows（WSL2）のDocker Desktopで、`scripts/probar-instalacion.sh`（またはその手順）を実行する |
| 「部外者が30分以内にインストールする」 | CIのジョブ `instalacion` がスクリプトでREADMEに従う | プロジェクトを知らない人に、時間を計り、どこでつまずくかを記録しながら |
| 「トレーニングを受けていない人がパレット1枚を2分以内に入庫して保管する」 | 自動のものはなし。フローは必須のスキャン4回を求める | 現場の3〜4人で、時間を計り、スマートフォンでテストする |
| EDIの取引先のSFTP | ローカルフォルダー（`pollEdiFolder`） | rcloneまたはsshfsで実際のSFTPをマウントし、取引先から940を受け取る |
| 実際のシステムへのWebhook | テストで置き換えた `fetch`（署名と再送） | 署名を検証する実際のERPやストア |
| スマートフォンでの大きなサイズ | サーバーで測ったクエリの時間と応答のサイズ（`escalas.test.ts`） | 4,000品目の店舗を、ローエンドの電話で開く |
| 大きなバックアップの復元 | CIは、数日分をシミュレートしたデモを復元する | 数か月分の運用があるデータベースを復元し、時間を測る |
| サーバー側の外部機器（リング型スキャナー、はかり、RFID、ソーターとトンネル、ライト、音声、ロボット） | `equipos.test.ts` の「偽の機器」：機器のトークンを使うHTTPクライアントが各イベントを送り、各指令を受け取って確認する。`equipos-cable.test.ts` は実際のSDKとゲートウェイで同じことをする。ロボット、PLC、ライト、音声はゲートウェイのシミュレーターで（`automatizacion.md`） | 種類ごとに、ゲートウェイの後ろに実際の機器を置く：往復時間、再接続、実際のRFIDタグ（仕入先のSGTIN-96）、実際のソーターまたはPLC、VDA 5050のフリート |

---

## 8. ギャップ：このブランチで解消したものと残っているもの

### 8.1 このブランチで解消したもの（テストつき）

| ギャップ | 変更 | テスト |
|---|---|---|
| パフォーマンス：保管ルールの統合以来、ルールがなくても移動のたびにグループの確認のコストがかかり、フルサイズではベンチマークの2つの基準を満たさなかった（第9節） | `src/core/location-rules.ts` で使う、`src/core/storage-groups.ts` の高速経路 `orgHasGroupRules` | `cumplimiento.test.ts` › "sin restricciones ni matriz se salta la revisión; la primera restricción aplica en el siguiente movimiento"、`reglas.test.ts` も引き続き成功 |
| 「更新されないインスタンス」のリスク：新しいバージョンのお知らせがなかった | `src/core/version.ts`、`GET /api/version`、セキュリティの画面のお知らせ。インストールする人が定義した場合だけ `UPDATE_CHECK_URL`（https）を照会する | `cumplimiento.test.ts` › "aviso de versión nueva"（4件） |
| 拡張APIにバージョンがなかった | `EXTENSION_API_VERSION` と、`registry.extend` でのわかりやすい拒否 | "una extensión escrita para otra versión…" |
| 技術マニュアルのローカルレイヤーの例が `Error` を投げていた：運用する人にはメッセージではなく「予期しないエラー」が表示されていた | `docs/manual-tecnico.md` と `src/local/index.ts` で `invalid()` を使う | "una capa local agrega validaciones…"（独自のメッセージが届く） |
| 直接のテストがなかったフェーズ3の基準（棚卸とユーザーまでたどれる在庫調整） | — | "el ajuste apunta al plan de conteo…" |
| 直接のテストがなかったフェーズ6の基準（メッセージにひも付いた移動） | — | "un mensaje de la bandeja que mueve inventario…" |
| テストのなかった、再送つきの署名Webhook | — | "si el destino falla se reintenta…" |
| テストのなかった943、944、856、846 | — | EDIのテスト2件 |
| 監督者ではなく管理者でテストしていたフェーズ7の基準 | — | "lo arma, lo guarda y lo descarga en Excel con su propia sesión" |
| 直接のテストがなかったコマンドのレイヤー | — | "una capa local agrega validaciones…" |
| 図のないREADME | `docs/diagramas.md`（Mermaidの図5つ） | —（統合時にREADMEからリンクする作業が残っている） |
| プロンプトの例がなかった、AIで適応させるためのガイド | `CLAUDE.md` の節（現在は `docs/ia.md`） | — |
| `docs/seguridad.md` が、存在しない `docs/respaldos.md` にリンクしていた | 管理マニュアルと復元スクリプトへのリンク | — |

### 8.2 残っている大きなもの（優先度順）

| 優先度 | ギャップ | なぜ重要か |
|---|---|---|
| 1 | 人と実機での検証（第7節） | フェーズ2、5、8の完了基準です。これがなければ、「動く」は「エミュレーターで動く」という意味になります。 |
| 1 | マニュアルのスクリーンショットを目で確認する | オーナーの依頼です。CIで作成し、マニュアルからリンクしています（第7ウェーブ）。各スクリーンショットが本文の説明どおりのものを示しているか、確認が残っています。 |
| 2 | ネイティブスピーカーによる翻訳の確認 | 画面、サーバーのメッセージ、ドキュメントは6言語に対応済みですが、ネイティブスピーカーはまだ誰も読んでいません。 |
| 2 | macOSとWindowsでのDockerのテスト | フェーズ0の基準です。2つのプラットフォームでインストールスクリプトを実行すれば済みます。 |
| 2 | データベースからデータベースへのデータ移行（ステージングまたは直接接続） | 計画は、ファイルを経由せずにほかのWMSやERPから移行できると約束していました。 |
| 2 | 監査ログの先頭をサーバーの外に固定する | データベースの所有者ユーザーを持つ攻撃者はチェーンを計算し直せます。現在、信頼できる参照は変更できないバックアップです。 |
| 2 | ルールがある場合のグループ確認のコスト | 制限やマトリクスが有効だと、移動のたびにクエリが複数増えます（ベンチマークで中央値約35 ms）。`docs/procesos/reglas-almacenaje.md` にすでに書かれているとおり、品目ごとの有効なグループを実体化するのがよいでしょう。 |
| 3 | BI向けの文書化されたSQLビュー | 差別化「融通のきかないレポート」。 |
| 3 | ジョブのキューでのウェーブとマクロ計画 | 現在はコマンドの中で時間の基準を満たしています。数万行のウェーブではキューのほうがよいでしょう。 |
| 3 | ユーザーごとのレート制限 | 計画はIPとユーザーを求めていました。 |
| 3 | セキュリティのアラートに使う異常検知、学習したピッキング時間 | 計画のMLの用途。 |
| 3 | 一般的な楽観的制御としての `row_version` と、すべての画面での倉庫のタイムゾーンの日時 | データモデルの規約。 |
| 3 | フレームワークと無料ホスティングのADR | フェーズ0の成果物。 |
| 3 | デモデータに対するRFのバリエーションのテスト環境 | カスタマイズ。 |
| 3 | 座標による実際の距離（「最も近いロケーション」） | 在庫引当と棚入れ。メートル単位の隔離保管のルールでも求められています。 |

---
## 9. このマシンで測ったパフォーマンス

フルサイズの `pnpm bench`（専用のデータベース `almacen_bench_cumplimiento`）、
2026年12月19日。基準は計画のものです。

最初の実行。ベース（`c56a973`）の上で、ほかのエージェントが同じマシンと
同じデータベースを使っている状態：

| テスト | 結果 | 基準 | 達成 |
|---|---|---|---|
| 10,000件の同時の移動（50件同時） | 21.0秒、毎秒476件 | 在庫数 = 移動の合計、マイナスなし | はい |
| RFコマンド（`inventory.move`）の応答 | 中央値103 ms、p95 137 ms | 50件同時で中央値 < 100 ms | **いいえ** |
| 2,000行のウェーブ（計画とリリース） | 7.9秒、欠品のあるオーダー0件 | 30秒未満で欠品なし | はい |
| エラー3%の50,000品目（試し実行） | 117.0秒、報告したエラー1,500件 | 各エラーを報告し、何も書き込まない | はい |
| 初期在庫数100,000行（試し実行） | 634.2秒（毎秒158行） | 10分以内にすべて検証 | **いいえ** |

**なぜ失敗していたか。** 短いバージョンのベンチマーク（`BENCH_SCALE=0.1`）を、
第2ウェーブの各統合について、別々のコピーで同じ条件で実行しました：

| コミット | 統合したもの | RFの中央値 | 毎秒の行数（試し実行） |
|---|---|---|---|
| `28560e6` | 第2ウェーブのベース | 65〜87 ms | 268〜284 |
| `ae5893b` | ベンチマークの調整 | 72 ms | 233 |
| `acffb76` | 保管ルール | 104 ms | 139 |
| `558e547` | 独自ルール | 97 ms | 173 |
| `fcdc46c` | コンテナ | 121 ms | 184 |
| `cd76052` | 管理 | 110 ms | 172 |
| `c56a973` | 業種（このブランチのベース） | 103〜138 ms | 162〜181 |

跳ね上がったのは `acffb76` です。保管グループの確認だけを飛ばすと
（変更ではなく実験として）、中央値は71〜74 msに戻り、
試し実行は毎秒264行になりました。この確認は、組織にグループもルールもなくても、
移動のたびに実行されていました。多階層の設定1回と、
3〜4回の追加のクエリです。このブランチは高速経路
（`orgHasGroupRules`）を追加しました。制限もマトリクスも有効でなければ、どのグループの
ルールもブロックできないので、確認を飛ばします。ルールがある場合、確認は
以前と同じように実行されます（第8.2節の優先度2の未対応事項として残っています）。

高速経路を入れた、フルサイズでの最終の実行：

| テスト | 結果 | 基準 | 達成 |
|---|---|---|---|
| 10,000件の同時の移動（50件同時） | 17.0秒、毎秒589件 | 在庫数 = 移動の合計、マイナスなし | はい |
| RFコマンド（`inventory.move`）の応答 | 中央値83 ms、p95 117 ms | 50件同時で中央値 < 100 ms | はい |
| 2,000行のウェーブ（計画とリリース） | 7.5秒、欠品のあるオーダー0件 | 30秒未満で欠品なし | はい |
| エラー3%の50,000品目（試し実行） | 95.8秒、報告したエラー1,500件 | 各エラーを報告し、何も書き込まない | はい |
| 初期在庫数100,000行（試し実行） | 362.0秒（毎秒276行） | 10分以内にすべて検証 | はい |

数値はマシンとその負荷によって変わります。CIのジョブ `rendimiento`
が基準です。100 msの基準の余裕は小さいので、`applyMovement` に確認を
追加する統合のたびに見張るのがよいでしょう。

**ホットパスにRust？（第4ウェーブ）。** 移動のコアをRustに移植すると効果があるかを、
`native/` のプロトタイプと、各バリエーションが通常のコマンドと同じデータベースの状態を
残すことを求める同等性テスト（`native/bench/paridad.ts`：
309ケース、4バリエーション、すべて同一）で測りました。このマシンで、50件同時：

| バリエーション | 1移動あたりの往復 | 移動/秒 | 中央値 | NodeまたはRustのCPU | PostgresのCPU |
|---|---|---|---|---|---|
| 現在の `inventory.move` | 12 | 532 | 90 ms | 1.41 ms | 3.02 ms |
| 同じケースをTypeScriptで、往復2回 | 2 | 914 | 52 ms | 0.60 ms | 2.38 ms |
| 同じケースをRustで、往復2回 | 2 | 1,457 | 31 ms | 0.10 ms | 2.10 ms |
| PL/pgSQLの関数1つ、Nodeから呼ぶ | 1 | 1,554 | 26 ms | 0.10 ms | 1.88 ms |
| PL/pgSQLの関数1つ、Rustから呼ぶ | 1 | 1,705 | 24 ms | 0.04 ms | 1.79 ms |

効いているのは言語ではなく、データベースとの往復です。往復が1回なら、NodeとRustの差は
誤差の範囲で、限界はPostgresになります。判断
（Rustには移植しない。次のステップは、通常のコマンドを予備にした往復1回の高速経路）は
[ADR 0009](adr/0009-rust-rutas-calientes.md) にあります。

**移動の高速経路の接続（第6ウェーブ）。** 関数はすでに移行200
（`wms.mover_rapido`）になっており、バスの中で `inventory.move` のハンドラーが呼びます。
一般的なケースでないものは、中途半端な効果を残さずに `applyMovement` を通ります。
倉庫ごとに `inventory.move_fast_path` でオフにできます。サーバーの2つのテストが
これを守っています：`test/mover-paridad.test.ts`（データベースのコピー2つ、360ステップ、
高速経路の有無でデータベースが同一になること）と `test/mover-guardia.test.ts`
（TypeScriptの移動の検証が、`core/mover-rapido-reglas.ts` で宣言されずに変わると失敗する）。
このマシンで、50件同時：毎秒615件から925件へ、中央値78 msから51 msへ、
往復12回から6回へ（技術マニュアル第15.2節）。ピッキングの在庫引当は
1行あたり22.8回の往復をしており、そのほとんどは多階層の設定の解決です。
品目ごとにTypeScriptで1回だけ解決することを推奨します。

---

## 10. このブランチが触れたファイル

- 新規：`apps/server/src/core/version.ts`、`apps/server/test/cumplimiento.test.ts`、
  `docs/cumplimiento.md`、`docs/diagramas.md`、`docs/procesos/README.md`。
- 変更（数行）：`apps/server/src/core/location-rules.ts` と
  `apps/server/src/core/storage-groups.ts`（グループの高速経路）、
  `apps/server/src/http/app.ts`（ルート `/api/version`）、
  `apps/server/src/index.ts`（`UPDATE_CHECK_URL` があれば毎日確認）、
  `apps/server/src/core/registry.ts`（`EXTENSION_API_VERSION`）、
  `apps/server/src/local/index.ts`（例）、`apps/web/src/pages/Admin.tsx`
  （セキュリティの画面のお知らせ）、`docs/manual-tecnico.md`（ローカルレイヤーの例）、
  `docs/seguridad.md`（リンクとガイドの第8項）、`CLAUDE.md`（プロンプト）、
  `.env.example`（`UPDATE_CHECK_URL`）。
- 新しい移行はありません。`docs/openapi.json` も `docs/MAPA.md` も再生成していません
  （コマンドもクエリも変わっていないため：`/api/version` はHTTPのルートです）。
