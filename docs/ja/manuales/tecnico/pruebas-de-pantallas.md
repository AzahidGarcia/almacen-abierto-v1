<!-- fuente: docs/manuales/tecnico/pruebas-de-pantallas.md 188320ad74a4 -->
# 画面のテスト（Playwright）：詳細

[Español](../../../manuales/tecnico/pruebas-de-pantallas.md) · [English](../../../en/manuales/tecnico/pruebas-de-pantallas.md) · [简体中文](../../../zh-CN/manuales/tecnico/pruebas-de-pantallas.md) · **日本語** · [Português](../../../pt-BR/manuales/tecnico/pruebas-de-pantallas.md) · [Deutsch](../../../de/manuales/tecnico/pruebas-de-pantallas.md)

> スクリーンショットはスペイン語表示のアプリのものです。不自然な日本語を見つけたら、修正案を添えてissueでお知らせください。

[apps/e2e](../../../../apps/e2e/README.ja.md)の詳細です。`tests/…`、
`scripts/…`、`capturas/…`のようなパスは、フォルダー`apps/e2e/`からの相対パスです。

テストは本物のブラウザーでalmacen-abiertoを開き、人と同じように使います：
インストールし、2段階認証でログインし、RF画面で在庫を動かし、スキャナーとカメラで
スキャンし、ピッキングの途中でオフラインになり、すべての画面をたどります。それとは別に、
同じパッケージがマニュアルのスクリーンショットも撮ります。

## テストする内容

| ファイル | 内容 |
|---|---|
| `tests/seed.setup.ts` | `SETUP_TOKEN`でゼロからインストールします：組織`E2E`、MFA（TOTP）つきの管理者、作業者、倉庫`CDMX`と`ESC`、初期在庫。セッションを`.auth/`に保存します |
| `tests/app.spec.ts` | 作業者がRF画面で在庫を動かします。誤ったデータではサーバーのエラーが表示され、何も動きません。管理者は2段階認証でログインし、監査ログとカスタマイズを見ます |
| `tests/escaner.spec.ts` | シミュレーションのスキャナー：スキャンが必須の場所では、スキャナーの入力は受け付け、手入力は拒否します。カメラがバーコードを読みます |
| `tests/sin-red.spec.ts` | ピッキングの途中でネットワークを切り、スキャンを続け、戻ったときに重複なしで同期します。別の人がすでに取ったものは、はっきりした競合として表示されます |
| `tests/accesibilidad.spec.ts` | axe（`@axe-core/playwright`）によるWCAG 2.2 AA：ログイン、14画面、ハンディターミナル、セッションのお知らせ、2つのハイコントラストモードで、重大または致命的な違反があると失敗します（axeはChromiumのみ）。さらに：ハンディターミナルの44 px、横スクロールなしでの200 %の文字サイズ、キーボードだけでのハンディターミナル操作、「ログインを続ける」。`docs/manuales/accesibilidad.md`を参照 |
| `tests/pantallas.spec.ts` | 一覧`RUTAS`の各画面が、JavaScriptのエラーなしで開き、タイトルを表示し、横にはみ出さないこと。スマホのメニュー。外観がすぐに変わり、読めない色があれば警告すること。各RFフローが開いて戻れること。シミュレーションのAIアシスタントが応答すること |

各テストは5つの組み合わせで実行されます（`playwright.config.ts`）：

| プロジェクト | ブラウザー | 画面 |
|---|---|---|
| `desktop-chromium` | Chromium | PC、偽のカメラつき |
| `desktop-firefox` | Firefox | PC |
| `tablet-webkit` | WebKit（Safariのエンジン） | iPad（第7世代） |
| `mobile-chromium` | Chromium | Pixel 7、偽のカメラつき |
| `mobile-webkit` | WebKit | iPhone 14 |

CIでは`.github/workflows/ci.yml`のジョブ`e2e`で実行されます。何かが失敗すると、
HTMLレポートが7日間アーティファクトとしてアップロードされます。

## 自分のコンピューターで実行する

Node 22、pnpm 10と、`TEST_ADMIN_DATABASE_URL`のユーザーがデータベースを作成できる
ローカルのPostgres 16が必要です。

```bash
pnpm install
pnpm build                                   # サーバーとWebをビルドする（テストはdist/を使う）
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e               # 5つの組み合わせすべて
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # Androidスマホだけ
pnpm --filter @almacen/e2e exec playwright show-report                                      # レポートを見る
```

`scripts/start-server.mjs`がサーバーを起動します：データベース`almacen_e2e`を
**削除して作り直し**（`TEST_ADMIN_DATABASE_URL`を使います。既定は
`postgres://postgres:postgres@localhost:5432/postgres`）、ポート8091で待ち受け、
実行ごとに`SETUP_TOKEN`を生成し、リクエストの上限を引き上げ（テストは同じIPから
何度もログインするため）、AIアシスタントがキーもネットワークもなしで応答するよう
`AI_PROVIDER=simulado`を使います。本物のデータがあるデータベースには決して向けないでください。

テストはデータベースを共有し、順番に実行されます（`workers: 1`）。各テストは、
ぶつからないようプロジェクトごとの接尾辞をつけて自分のデータを作ります。

## シミュレーションのスキャナー

- **ハンディスキャナー**（DataWedgeつきのZebra、Honeywell、またはキーボードモードの
  任意のリーダー）：テストは本物のスキャナーと同じように、キーの間隔5 msでコードを
  入力してEnterを送ります。
- **人の手入力**：キーの間隔は120 ms。フローがスキャンを必須にしている倉庫（`ESC`）では、
  画面が「ここは入力ではなくスキャンしてください。」と応答します。しきい値は
  `apps/web/src/rf/ScanField.tsx`にあります（スキャナーは1キーあたり約35 ms未満です）。

## 偽のカメラ

`scripts/camara-falsa.mjs`は`.camara/codigo.y4m`を生成します。`A-01`と読める
Code 128のコードを、サーバーのラベルと同じエンコーダー
（`apps/server/dist/labels/code128.js`）で描いた640×480の動画です。Chromiumは
これをスマホのカメラのように受け取ります：

```
--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
--use-file-for-fake-video-capture=.camara/codigo.y4m
```

テストは「移動」を開いて**カメラ**をタップし、フローがひとりでに次のステップへ進むのを
待ちます。Chromiumでしか実行しません。FirefoxとWebKitは動画を偽のカメラとして受け付けない
ためです（そこでは理由つきでテストをスキップします）。実際のスマホでは、Androidの
Chromeは`BarcodeDetector`を、SafariはZXingを使います。

## オフライン

`tests/sin-red.spec.ts`は`context.setOffline(true)`を使い、金属製のラックの間や
冷蔵室で起きるように、ピッキングの途中でブラウザーのネットワークを切ります。
確認すること：

1. 接続があるうちに、ハンディターミナルがタスクを保存すること。
2. サーバーの応答が失われると、コマンドは**同じ冪等キー**でキューに残り、再送しても
   重複しないこと（ピッキングの在庫移動記録は1件だけ）。
3. オフラインでも保存したタスクが見え、確定したものはキューに残ること。
4. その間に別の人が同じタスクを取っていたら、通信が戻ったときにコマンドが
   **未送信**にはっきりした競合として表示され、失われないこと。

## テストに画面を追加する

`apps/web/src/App.tsx`にルートを作ったら、`tests/pantallas.spec.ts`の`RUTAS`に、
そのタイトルを見つける式とともに追加します：

```ts
['/mi-pantalla', /mi pantalla/i],
```

これで5つの組み合わせでテストされます。

## マニュアルのスクリーンショット

`playwright.capturas.config.ts`は何もテストしません。データを投入したアプリをたどり、
画像を保存します。サイズ：`escritorio`（1366×860）、`tableta`（iPad Mini）、
`celular`（Pixel 7）。マニュアルの命名規則：

```
docs/img/<variante>/<tamaño>/<nombre>.png
  variante: estandar | farmacia | frio | moda | refacciones
```

`estandar`は一般のデモ（`pnpm db:seed`と`pnpm simulate`）から、各業種は
`pnpm seed:nicho <nombre>`から、それぞれのテーマで撮ります。撮影するのはフロー
`.github/workflows/capturas.yml`で、画像はブランチ`capturas`に置き、`main`には
決して置きません。手動では：

```bash
createdb almacen_demo
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/almacen_demo
export DEMO_SEED_OUTPUT=$PWD/apps/e2e/.demo-passwords.json
pnpm build
pnpm db:seed && pnpm simulate -- --rounds 4 --seed 7
PORT=8092 WEB_DIST=$PWD/apps/web/dist RATE_LIMIT_PER_MINUTE=5000 LOGIN_RATE_LIMIT=1000 AI_PROVIDER=simulado node apps/server/dist/index.js &
pnpm --filter @almacen/e2e exec playwright install chromium webkit
pnpm --filter @almacen/e2e exec playwright test -c playwright.capturas.config.ts
```

AIアシスタントとデザイナーの各機能のスクリーンショット
（`capturas/asistente-disenador.capturas.ts`、`estandar`のみ）には、同じデータベースの上に
もう2つ、テスト用と本番用のサーバーが必要です。設定がポート8093と8094で自動的に
起動します（詳細と名前の一覧は[capturas/README.md](../../../../apps/e2e/capturas/README.ja.md)）。

`capturas/sesiones.setup.ts`は、デモの仮パスワード（`DEMO_SEED_OUTPUT`から読みます）で
ログインし、ランダムな別のパスワードに変えて、セッションを保存します。データは架空の
ものです。公開する前に画像を確認してください。

`.gitignore`でリポジトリから外しているファイル：`.auth/`、`.camara/`、
`.claves/`、`.demo-passwords.json`、`.e2e-secrets.json`、`playwright-report/`、
`test-results/`。それでも`.demo-passwords.json`と`.claves/`には一時パスワードが入っています。
終わったら削除するか、リポジトリのフォルダーの外に保存してください（`DEMO_SEED_OUTPUT=/tmp/...`）。
