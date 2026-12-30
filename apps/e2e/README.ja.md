<!-- fuente: apps/e2e/README.md 2734e1c791e9 -->
# 画面のテスト（apps/e2e）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

Playwrightが実際のブラウザーで、人が使うのと同じようにalmacen-abiertoを操作し（RFハンディターミナル、スキャナー、オフライン、アクセシビリティ、すべての画面）、マニュアルのスクリーンショットを撮ります。

## 動かし方

Node 22、pnpm 10、そして`TEST_ADMIN_DATABASE_URL`のユーザーがデータベースを作成できるPostgres 16が必要です。テスト用のサーバーは`scripts/start-server.mjs`がデータベース`almacen_e2e`の上で起動します。このデータベースは実行のたびに**削除して作り直し**ます。実データの入ったデータベースには絶対に向けないでください。

```bash
pnpm build                                                    # テストはサーバーとWebの dist/ を使う
pnpm --filter @almacen/e2e exec playwright install --with-deps chromium webkit firefox
pnpm --filter @almacen/e2e e2e                                # 5つの組み合わせすべて
pnpm --filter @almacen/e2e exec playwright test --project=setup --project=mobile-chromium   # Androidスマートフォンだけ
```

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `playwright.config.ts` | 5つの組み合わせ：デスクトップのChromiumとFirefox、iPadのWebKit、Pixel 7のChromium、iPhone 14のWebKit |
| `tests/seed.setup.ts` | ゼロからインストール：組織`E2E`、2段階認証つきの管理者、作業者、在庫 |
| `tests/pantallas.spec.ts` | `RUTAS`の各ルートがエラーなしで開くこと。**新しい画面はすべてここに追加**してください |
| `tests/*.spec.ts` | ハンディターミナル、スキャナー、オフライン、アクセシビリティ、チャットボット、デザイナー、機器 |
| `scripts/start-server.mjs` | ポート8091のテスト用サーバー。AIはシミュレーション |
| `playwright.capturas.config.ts` | テストはしません。マニュアルのスクリーンショットを撮ります（`capturas/`） |

## テスト

CIでは`.github/workflows/ci.yml`のジョブ`e2e`で実行します。失敗すると、HTMLのレポートがアーティファクトとして7日間残ります。ローカルでは`pnpm --filter @almacen/e2e exec playwright show-report`。スクリーンショットは`.github/workflows/capturas.yml`がブランチ`capturas`に公開します。

## さらに読む

- [詳細：シミュレーションのスキャナー、偽のカメラ、オフライン、画面の追加、手動でのスクリーンショット](../../docs/ja/manuales/tecnico/pruebas-de-pantallas.md)。
- [AIアシスタントとデザイナーのスクリーンショット](capturas/README.ja.md)。
- [技術マニュアル 14. テスト](../../docs/ja/manuales/tecnico/estandar.md#14-テスト)と[18. スクリーンショット](../../docs/ja/manuales/tecnico/estandar.md#18-マニュアルのスクリーンショット)。
