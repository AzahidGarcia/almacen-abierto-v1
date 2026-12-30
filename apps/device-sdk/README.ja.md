<!-- fuente: apps/device-sdk/README.md c048f94bb34f -->
# 機器のSDK（apps/device-sdk）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

ゲートウェイをインストールせずに、自社の機器やプログラムをWMSにつなぐための小さなクライアントです。イベントを送り、ロングポーリングでオーダーを受け取り、それを確認します。

## 動かし方

ライブラリです。サンプルは、機器を登録したときにWMSが出すトークンで実行します（表示されるのは一度だけで、環境変数で渡します）。

```bash
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/enviar-lecturas.ts
ALMACEN_URL=http://localhost:8080 ALMACEN_TOKEN=... pnpm --filter @almacen/device-sdk exec tsx examples/escuchar-ordenes.ts
```

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `src/index.ts` | `connectDevice()`：`send`、`onCommand`、再試行。冒頭のコメントで通信形式を説明しています |
| `src/testing.ts` | WMSなしで機器をテストするための偽のサーバー |
| `examples/` | 読み取りの送信とオーダーの受信 |

再試行はメモリー上で行います。ネットワークがないときのためにディスク上のキューが必要なら、[apps/gateway](../gateway/README.ja.md)を使ってください。

## テスト

```bash
pnpm --filter @almacen/device-sdk test   # test/sdk.test.ts（vitest）
```

## さらに読む

- [機器マニュアル 9. SDK](../../docs/ja/manuales/equipos/README.md#9-sdk自分の機器を接続する)と[10. 通信形式](../../docs/ja/manuales/equipos/README.md#10-通信の形式)。
- イベントとオーダーのコントラクト：[apps/device-contract](../device-contract/README.ja.md)。
