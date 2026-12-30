<!-- fuente: apps/web/README.md 75e0a0179049 -->
# Webアプリ（apps/web）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

React 19 + ViteによるPWAです。デスクトップの画面、スマートフォンのブラウザーで動くRFハンディターミナル画面、オフラインキュー、スキャナー（ハンディスキャナーまたはカメラ）を含みます。

## 動かし方

```bash
pnpm --filter @almacen/server dev   # :8080 でAPI
pnpm --filter @almacen/web dev      # :5173 でWeb（/api を :8080 へ転送）
pnpm --filter @almacen/web build    # dist/ にビルド。サーバーが配信する
```

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `src/main.tsx` | Reactとサービスワーカーの起動 |
| `src/App.tsx` | メニューとルート：画面ごとに1つのルート（`/rf`、`/inventario`、`/disenador`…） |
| `src/pages/` | 1ファイルに1画面（`Disenador.tsx`、`Chatbot.tsx`、`ConectarEquipo.tsx`…） |
| `src/rf/RfRunner.tsx` | RFハンディターミナル画面：`view.rf_flows`が返すフローを実行する |
| `src/rf/engine.ts` | RFステップのエンジン。`apps/server/src/modules/rf-engine.ts`の**完全なコピー**です。片方を変えたら、もう片方にもコピーしてください |
| `src/lib/api.ts` | サーバーのコマンドとクエリの呼び出し |
| `src/lib/offline.ts` | 冪等キーつきのオフラインキュー |
| `src/lib/themes.ts` | テーマと色 |

## テスト

```bash
pnpm --filter @almacen/web test        # src/lib/*.test.ts のユーティリティ（vitest）
pnpm --filter @almacen/web typecheck
```

画面全体は[apps/e2e](../e2e/README.ja.md)で実際のブラウザーを使ってテストします。ルートを追加したら、`apps/e2e/tests/pantallas.spec.ts`の`RUTAS`に加えてください。

## さらに読む

- [技術マニュアル 13. Webアプリ](../../docs/ja/manuales/tecnico/estandar.md#13-webアプリpwa)と[17.6 画面](../../docs/ja/manuales/tecnico/estandar.md#176-画面)。
- [テーマ](../../docs/ja/manuales/temas.md)と[アクセシビリティ](../../docs/ja/manuales/accesibilidad.md)。
