<!-- fuente: apps/gateway/README.md a78eeb92c011 -->
# 機器のゲートウェイ（apps/gateway）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

倉庫内で動くプログラムで、各機器（プリンター、スキャナー、はかり、RFID、MQTT、PLC、ライト、音声、ロボット）とWMSの機器コントラクトの間を変換します。オフライン時に備えてディスク上のキューを持ちます。

## 動かし方

```bash
cp apps/gateway/examples/gateway.ejemplo.yaml gateway.yaml                     # 機器とトークンを編集（トークンは環境変数で）
pnpm --filter @almacen/gateway start -- --config gateway.yaml --check         # 各機器とWMSへの接続を確認
pnpm --filter @almacen/gateway start -- --config gateway.yaml                 # 常駐させる
pnpm --filter @almacen/gateway start -- --adaptadores                         # アダプターの一覧
pnpm --filter @almacen/gateway simular                                        # ハードウェアなしでテストするためのシミュレーター
```

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `src/cli.ts` | プログラム本体：設定を読み、確認（`--check`）するか起動する |
| `src/config.ts` | YAMLを読んで検証する。トークンは環境変数から取る |
| `src/gateway.ts` | 機器ごとに`DeviceRunner`（`src/runner.ts`）を起動する |
| `src/queue.ts` | ディスク上のイベントキューとオーダーのログ（オフラインでも何も失われない） |
| `src/adapters/index.ts` | アダプターの一覧。追加のしかたは冒頭のコメントにある |
| `src/simulators/` | プリンター、はかり、スキャナー、RFID、MQTT、PLC、ライト、音声、ロボットのシミュレーター |

コントラクト（イベントとオーダー）は[apps/device-contract](../device-contract/README.ja.md)にあります。

## テスト

```bash
pnpm --filter @almacen/gateway test    # シミュレーターに対するアダプター、設定、キュー、ウィザード（vitest）
```

ハードウェアはすべてシミュレーターでのみテストしています。実機でのテストが残っているものは、機器マニュアルの第13章にあります。

## さらに読む

- [機器マニュアル](../../docs/ja/manuales/equipos/README.md)：サービスとしてのインストール、各アダプター、通信形式、アダプターの追加。
- [機器をつなぐ](../../docs/ja/manuales/equipos/conectar-un-equipo.md)：技術者でない人向けのガイド。
- [自動化](../../docs/ja/manuales/equipos/automatizacion.md)：ロボット、コンベヤー、ライト、音声。
