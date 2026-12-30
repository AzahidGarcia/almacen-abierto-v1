<!-- fuente: apps/device-contract/README.md 9bb45a1ee12c -->
# 機器のコントラクト（apps/device-contract）

[Español](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · **日本語** · [Português](README.pt-BR.md) · [Deutsch](README.de.md)

サーバー、ゲートウェイ、SDKで共通のzodスキーマです。機器がWMSに送るイベントと、受け取るオーダーを定めます。二重に処理されないよう、それぞれに一意のIDがつきます。

## 動かし方

単独では動きません。`apps/server`、`apps/gateway`、`apps/device-sdk`がインポートするライブラリです（`@almacen/device-contract`）。

```bash
pnpm --filter @almacen/device-contract build   # dist/ にビルド（Dockerイメージが使う）
```

## 入口となるファイル

| ファイル | 役割 |
|---|---|
| `src/index.ts` | 機器の種類、イベント（スキャン、重量、RFID、振り分け、ライト、音声、ロボット…）、オーダー、ack、機器APIのルート |

ここを変えると、すべての機器の通信形式が変わります。サーバー、ゲートウェイ、SDKと一緒に上げ、リファレンスを再生成してください（`pnpm docs:generate`が`docs/referencia/eventos.md`を書きます）。

## テスト

独自のテストはありません。コントラクトは使われる場所でテストします（`apps/server/test/equipos.test.ts`、`apps/server/test/equipos-cable.test.ts`、`apps/gateway/test/`、`apps/device-sdk/test/`）。

```bash
pnpm --filter @almacen/device-contract typecheck
```

## さらに読む

- [イベントと機器のコントラクトのリファレンス](../../docs/referencia/eventos.md)（自動生成）。
- [ADR 0010 外部機器](../../docs/ja/adr/0010-equipos-externos.md)：コントラクトとゲートウェイを置く理由。
