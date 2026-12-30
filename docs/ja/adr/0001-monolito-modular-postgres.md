<!-- fuente: docs/adr/0001-monolito-modular-postgres.md 593b26972b11 -->
# ADR 0001：Postgresの上のモジュラーモノリス

[Español](../../adr/0001-monolito-modular-postgres.md) · [English](../../en/adr/0001-monolito-modular-postgres.md) · [简体中文](../../zh-CN/adr/0001-monolito-modular-postgres.md) · **日本語** · [Português](../../pt-BR/adr/0001-monolito-modular-postgres.md) · [Deutsch](../../de/adr/0001-monolito-modular-postgres.md)

日付：2026-12-19 · ステータス：承認済み

## 背景
大手の商用WMSは、何千ものSaaS顧客に対応するためにマイクロサービスを使います。
almacen-abiertoが対象とするのは、自分専用のコピーをインストールする中小企業と中小規模の3PLです。

## 決定
デプロイは1つ（API＋ワーカー＋Webアプリ）で、モジュールはフォルダーごとに分けます。
必須のインフラはPostgresだけで、データ、ジョブキュー、outboxをすべて担います。

## 結果
- コンテナ1つとデータベース1つでインストールでき、無料枠やミニPCでも動きます。
- トランザクションはローカルです。1つのコマンドが変更、在庫移動記録、監査ログ、イベントをまとめて書きます。
- いつかスケールが必要になっても、モジュールはすでに分かれており、イベントはすでにoutboxから出ています。
