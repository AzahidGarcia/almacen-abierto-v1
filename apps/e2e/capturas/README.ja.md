<!-- fuente: apps/e2e/capturas/README.md 70239f41d719 -->
# READMEとマニュアルのスクリーンショット

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

これらのテストはデモデータでアプリを巡回し、画面ごとに1枚の画像を保存します。機能のテストはしません（それは`tests/`が行います）。ただし、画面がエラーになったときや、データを表示すべきなのに空のときは失敗します。マニュアルが真っ白な画面を見せることがないようにするためです。

撮影するのはワークフロー`.github/workflows/capturas.yml`で、アプリかデモの変更が`main`に入ったとき（または「Run workflow」で手動）に動き、画像はリポジトリのブランチ`capturas`に置かれます（`main`には決して置きません）。メンテナーがそれを通常のコミットで`docs/img/`にコピーします。

## 名前のつけ方

```
docs/img/<variante>/<tamaño>/<nombre>.png
```

（variante はバリエーション、tamaño はサイズ、nombre は名前を表します。）

| バリエーション | 内容 | 倉庫 | テーマ | 投入方法 |
|---|---|---|---|---|
| `estandar` | 汎用のデモ、期限つきの食品倉庫 | ALI | Grafito | `pnpm db:seed` + `pnpm simulate` |
| `farmacia` | 医薬品の物流センター「Botica Alameda」 | FAR | Botica | `pnpm seed:nicho farmacia` |
| `frio` | 冷蔵倉庫「Cumbre Fría」 | CFR | Glaciar | `pnpm seed:nicho frio` |
| `moda` | ファッションのEC「Paso Firme」 | MOD | Pasarela | `pnpm seed:nicho moda` |
| `refacciones` | 自動車部品店「El Pistón」 | REF | Taller | `pnpm seed:nicho refacciones` |

ブランドは架空のものです。業種ごとに同じデータベースの中の別の組織に入っているので、各ユーザーは自分の倉庫しか見えません。

サイズ：`escritorio`（デスクトップ、1366 x 860）、`tableta`（タブレット、iPad Mini）、`celular`（スマートフォン、Pixel 7）。すべてChromiumです。

名前：

- `login`：ログイン画面。ログイン前は倉庫がわからないので、すべてのバリエーションで既定のテーマで表示されます。
- `rf-menu`、`rf-recibir`、`rf-surtir`、`rf-contar`、`rf-mover`、`rf-mover-paso`（入力途中の移動）：作業者のハンディターミナルの画面。
- `menu-celular`：開いたメニュー。スマートフォンのみ。
- `apariencia`：カスタマイズのページ全体。デスクトップとタブレットのみ。
- `tema-bosque`、`tema-oceano`、`tema-arena`、`tema-noche`：指標の画面にそれらのテーマを当てたプレビュー。バリエーション`estandar`の、デスクトップとタブレットのみ。
- 画面ごとに1枚。名前はルートからスラッシュを除いたもの：`inventario`、`tareas`、`pedidos`、`empaque`、`recepcion`、`control`、`olas`、`andenes`、`cargas`、`patio`、`labor`、`devoluciones`、`trabajo-vas`、`aprobaciones`、`indicadores`、`cobro`、`asistente`、`migracion`、`integraciones`、`ubicaciones`、`reglas`、`reglas-propias`、`contenedores`（パレット`TAR-<almacén>-001`のツリーを開いた状態）、`reportes`、`roles`、`campos`、`ajustes`、`personalizar`、`disenador`、`auditoria`、`seguridad`、`comandos`、`pendientes`、`perfil`。

デスクトップとタブレットではすべて撮ります。スマートフォンでは現場の画面だけです：`login`、`menu-celular`、`rf-*`、`inventario`、`tareas`、`pedidos`、`recepcion`、`control`、`cargas`、`patio`、`aprobaciones`、`indicadores`、`contenedores`。

ロケーションごとの安全基準。バリエーション`estandar`のみです（デモでは有効になっており、50 kgの袋`ALI-AZUCAR-50K`があります。`variantes.ts`の`pesado`を参照）。

- `normas-seguridad-rechazo`、3つのサイズすべて：ハンディターミナルが袋を3段目（`S-01-03-01`）に上げるのを拒否し、下のロケーションを提案します。何も移動しません。
- `reglas-seguridad-ubicacion`、デスクトップとタブレット：ルール › ロケーションの安全 ›「ここに入りますか？」で、同じ袋と同じロケーションを使います。

AIアシスタントとデザイナー。機能ごとに1枚、バリエーション`estandar`のみです（`asistente-disenador.capturas.ts`。一覧は`recorrido.ts`にあります）。

- AIアシスタント（チャットボット）、3つのサイズすべて：`chatbot-panel`、`chatbot-pregunta`、`chatbot-propuesta`（コマンドの正確な入力を開いた状態）、`chatbot-confirmar`（CONFIRMARを入力した状態）、`chatbot-ejecutado`、`chatbot-error-traza`、`chatbot-escenarios-descripcion`、`chatbot-escenarios-matriz`、`chatbot-escenarios-produccion`（ブロックされた計画）。デモの倉庫`REF`で撮ります。ロットのない品目があるので、提案された移動を試し実行できるからです。
- デザイナー、デスクトップとタブレット。タブ「ハンディ（RF）」：`disenador-rf-flujos`、`disenador-rf-diagrama`、`disenador-rf-agregar-paso`、`disenador-rf-mover-pasos`、`disenador-rf-revision`、`disenador-rf-borrador`、`disenador-rf-publicar`、`disenador-rf-versiones`、`disenador-rf-regresar`、`disenador-macros`、`disenador-textos`。タブ「システムのプロセス」：`disenador-procesos-lista`、`disenador-procesos-recepcion`、`disenador-procesos-agregar`、`disenador-procesos-revision`、`disenador-procesos-publicar`。

これらのテストが公開したものは元の状態に戻します。公開したフローとテキストは工場出荷時の状態に戻し、同時に実行してもぶつからないよう、サイズごとに別のフロー、コマンド、プロセスを使います。AIアシスタントが実行する移動は`REF`の1点で、ほかのスクリーンショットには写りません。

### AIアシスタントのサーバー

AIアシスタントは環境によって動きが変わります。本番では、実行するにはCONFIRMARと入力する必要があり、シナリオのテストは拒否されます。テスト環境では実行されます。そのため`playwright.capturas.config.ts`は、メインのサーバーに加えて、同じデータベース（`DATABASE_URL`）の上に、移行もワーカーもない2つのサーバーを立ち上げます：ポート8093の`APP_ENV=pruebas`と、8094の`APP_ENV=produccion`（`variantes.ts`の`SERVIDORES_ASISTENTE`）。`localhost`のcookieはポートに依存しないので、保存したセッションは3つすべてで使えます。すでに立ち上げてあれば再利用します。別のものを使うなら、`CAPTURAS_PRUEBAS_URL`と`CAPTURAS_PRODUCCION_URL`を設定してください。標準バリエーションの準備では、シミュレーションのプロバイダーでAIアシスタント（`ai.enabled`）を有効にします。

一覧は`recorrido.ts`にあります。画面を追加するには、そこに行を追加してください（空でないと判断するために表示されるべきものと、データを取るクエリを添えます）。バリエーションを追加するには、`variantes.ts`に加え、ワークフローでデータを投入してください。

## データの出どころ

各バリエーションのデータ投入で、その日の業務を持つ倉庫ができます。その後、`pnpm demo:pantallas`がその倉庫を補い、どの画面にも実際に見せるものがあるようにします。使うのはシステムのコマンドだけです（`apps/server/src/demo/pantallas.ts`）：受け入れ途中の入庫と到着予定のASN、開いている棚卸計画、ウェーブのテンプレート、箱を待っているピッキング済みの出荷オーダー、立ち寄り先が2つの積み込みに入ったラベル貼り（VAS）つきの出荷オーダー、ドア2つと予約1件とトレーラー2台のあるヤード、作業標準と間接時間1件、検品に回ったRMA1件、組み立て済みの箱2つが載ったアメリカ型パレット、保守のためにロックされたロケーション、承認待ちの大きな在庫調整、料金と当月の請求、ERPの入口1つ、カスタム項目2つ、保存済みのレポート1つ、保管のファミリーとグループ、そして独自ルール2つ（1つはテスト中、もう1つは下書き）。

## 自分のマシンでの実行方法

PostgresとPlaywrightのChromiumが必要です（`pnpm --filter @almacen/e2e exec playwright install chromium`）。

1. ビルドし、新しいデータベースにデータを投入します。投入のたびに、仮のパスワードがあなただけが読めるファイル（権限600）に残り、画面には表示されません。

   ```sh
   pnpm build
   export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_capturas
   export CAPTURAS_CLAVES=$PWD/apps/e2e/.claves
   createdb -h localhost -U postgres almacen_capturas
   mkdir -p "$CAPTURAS_CLAVES" && chmod 700 "$CAPTURAS_CLAVES"

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/estandar.json" pnpm db:seed
   pnpm simulate -- --rounds 4 --seed 7
   pnpm demo:pantallas -- --almacen ALI --admin admin --supervisor supervisor --operador op_ali

   DEMO_SEED_OUTPUT="$CAPTURAS_CLAVES/farmacia.json" pnpm seed:nicho farmacia
   pnpm demo:pantallas -- --almacen FAR --admin admin_farmacia --supervisor far_supervisor --operador far_operador
   # frio（CFR、cfr_*）、moda（MOD、mod_*）、refacciones（REF、ref_*）も同じように
   ```

2. ビルド済みのアプリでサーバーを立ち上げます。

   ```sh
   PORT=8092 WEB_DIST=$PWD/apps/web/dist SETUP_TOKEN=$(openssl rand -hex 16) \
     RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js
   ```

3. 別のターミナルでスクリーンショットを撮ります（同じ`DATABASE_URL`とビルド済みのアプリを使います。PlaywrightがAIアシスタントの2つのサーバーだけを立ち上げます。「AIアシスタントのサーバー」を参照）。

   ```sh
   cd apps/e2e
   CAPTURAS_CLAVES=$PWD/.claves npx playwright test -c playwright.capturas.config.ts
   ```

   速くしたいなら、バリエーションとサイズを選べます：`CAPTURAS_VARIANTES=estandar,farmacia CAPTURAS_TAMANOS=escritorio`。撮るバリエーションのデータだけを投入してください。ほかのオプション：`WEB_URL`（別のサーバー）と`CAPTURAS_WORKERS`（並列に動かすブラウザーの数、既定は2）。

仮のパスワードは一度しか使えません。準備の段階でそれを使ってログインし、ランダムなものに変えて、セッションを`.auth/`に保存します。準備をもう一度実行するには、新しいデータベースにデータを投入し直してください。保存済みのセッションでスクリーンショットだけを撮り直したいなら、`--no-deps`を加えてください。

## 何を確認し、失敗したときに何と表示するか

- 各バリエーションの準備（`sesiones.setup.ts`、ブラウザーは使いません）は、APIを通じて、倉庫にテーマがあることと、データがあるべき各画面にデータがあることを確認します。足りないものがあれば、一覧つきで失敗します：`Variante frio (almacén CFR): estas pantallas quedarían vacías o con error: /cargas: view.loads no regresó datos`。
- 画面ごとに1つのテストです（`[farmacia-tableta] › pantalla /patio`）。開いたときにAPIがエラーを返したかJavaScriptのエラーが起きた場合、表示されるべきものが現れなかった場合（`la pantalla quedó vacía (no apareció "main tbody tr")`）、倉庫のテーマが適用されなかった場合に失敗します。何が起きたかを見られるよう、失敗してもスクリーンショットは保存します。
- エラーでなくても空になりうる画面（その日の状況に左右されるフォームや一覧）：`cobro`、`asistente`、`migracion`、`personalizar`、`seguridad`、`comandos`、`pendientes`、`perfil`。

画面が空になるときは、たいてい`apps/server/src/demo/pantallas.ts`に手順が1つ足りないか、業種のシナリオが変わっています。自分のデータベースに対して`pnpm demo:pantallas`を手で実行し、そのメッセージを確認してください。失敗した倉庫とコマンドが表示されます。
