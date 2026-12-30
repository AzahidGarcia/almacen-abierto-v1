<!-- fuente: apps/server/README.md 72b9fe4fe00a -->
# サーバー（apps/server）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

WMSのAPI、コマンドバス、ワーカー、スクリプトです。データベースに書き込むものはすべて、登録済みのコマンドとしてここを通り、1つのトランザクションの中で実行されます。

## 動かし方

Postgres 16と、`.env.example`の変数（`DATABASE_URL`、`MIGRATION_DATABASE_URL`、`PORT`）が必要です。

```bash
pnpm db:migrate                      # 移行を適用する
pnpm org:create -- --org DEMO --name "Mi almacén" --admin admin
pnpm --filter @almacen/server dev    # :8080 でAPI（自動で再読み込み）
pnpm db:seed                         # 倉庫5つのデモ（任意）
```

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `src/index.ts` | 起動：移行し、APIを立ち上げ、ビルド済みのWebを配信し、ワーカーを起動する |
| `src/core/bus.ts` | 書き込みの唯一の入口：検証、権限の確認、トランザクション、冪等性、承認、監査ログ |
| `src/core/registry.ts` | コマンドとクエリのレジストリ。層は`core`、`plugin`、`local` |
| `src/modules/index.ts` | すべてのモジュール（`src/modules/*.ts`、領域ごとに1つ）でレジストリを組み立てる |
| `src/core/inventory.ts` | `applyMovement()`：在庫を変える唯一の方法 |
| `src/core/location-rules.ts` | ロケーションに何が入れて何が出せるか（`applyMovement`が呼ぶ） |
| `src/http/app.ts` | HTTPのルート：`POST /api/commands/:nombre`と`POST /api/queries/:nombre` |
| `src/local/index.ts` | インストールする人によるカスタマイズ。コアには触れない |
| `src/db/migrations/` | 番号つきのSQL。公開済みのものは決して編集しない |

各フォルダーに何があるか：[MAPA-DEL-REPO.md](../../MAPA-DEL-REPO.md#dentro-de-appsserversrc)。コマンドの一覧：[docs/MAPA.md](../../docs/MAPA.md)。

## テスト

実際のPostgresに対して実行します（専用のデータベースを作成して移行します）。複数のコピーを同時に実行するなら、自分用のデータベース名を使ってください。

```bash
cd apps/server
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run                  # すべて（直列）
TEST_DATABASE_NAME=almacen_test_yo pnpm exec vitest run test/core.test.ts # 1つだけ
```

`TEST_ADMIN_DATABASE_URL`（既定は`postgres://postgres:postgres@localhost:5432/postgres`）はデータベースを作成できる必要があります。ヘルパーは`test/helpers.ts`にあります：`createTestEnv`、`run`、`query`、`basicWarehouse`、`makeUser`。新しいコマンドにはそれぞれテストをつけ、機密性が高いものには権限の否定テストもつけます。

ドキュメントと計測のスクリプト：`pnpm docs:generate`、`pnpm docs:check`、`pnpm docs:enlaces`、`pnpm docs:diagramas`、`pnpm docs:lectura`、`pnpm docs:costo`、`pnpm bench`。

## さらに読む

- [技術マニュアル](../../docs/ja/manuales/tecnico/estandar.md)：アーキテクチャ、バス、データ、機能を追加するレシピ。
- [AGENTS.md](../../AGENTS.md)：破ってはいけないルールと、変更の内容に応じてどのファイルを見るか。
- [自動生成のリファレンス](../../docs/referencia/README.md)：コマンド、設定、権限、イベント、テーブル。
