<!-- fuente: docs/adr/0007-worker-de-trabajos-en-postgres.md cdb2f2dc1f0c -->
# ADR 0007：ジョブキューとoutboxはPostgresに置き、ワーカーは同じプロセスで動かす

[Español](../../adr/0007-worker-de-trabajos-en-postgres.md) · [English](../../en/adr/0007-worker-de-trabajos-en-postgres.md) · [简体中文](../../zh-CN/adr/0007-worker-de-trabajos-en-postgres.md) · **日本語** · [Português](../../pt-BR/adr/0007-worker-de-trabajos-en-postgres.md) · [Deutsch](../../de/adr/0007-worker-de-trabajos-en-postgres.md)

日付：2026-12-19 · ステータス：承認済み

## 背景
リクエストの中でしてはいけない処理があります。再試行つきのWebhookの配信、
何万行もの移行バッチの検証と適用、外部連携メッセージの再処理、
監査ログの封印、3PL請求のための保管スナップショット、EDIフォルダーの読み取りです。
また、イベント（「出荷オーダーを出荷済み」）は、保存されなかったもののために
出てはならず、保存されたものについて失われてもなりません。

検討した選択肢：Redisとキューのライブラリ、ブローカー（RabbitMQ、
Kafka）、または同じPostgresのテーブル。

## 決定
- **Outbox**：`ctx.emit`は、コマンドのトランザクションの中で`wms.outbox_event`に
  挿入します。変更が存在するときだけ、イベントも存在します。
- **キュー**：`wms.job`は、状態、試行回数、`run_at`、最後のエラーを持ちます。取り出しには
  `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED LIMIT 1)`を使うので、複数の
  ワーカーがぶつかりません。再試行の間隔は少しずつ伸び（最大1時間）、試行を使い切ると
  状態は`failed`になります。
- シンプルさのため、**ワーカーは同じプロセス**（`worker.ts`）で動きます。分けるときは
  `WORKER_ONLY=true`、あるプロセスで止めるときは`WORKER=false`を使います。
- 定期タスクは`registerPeriodic`、購読者は`onEvents`で登録します。

## 結果
- バックアップ、監視、保護の対象となるインフラは1つだけです。
- コマンドからのキュー投入は`ctx.tx`を使った`INSERT`です。コマンドが
  ロールバックされれば、ジョブも存在しません。
- 配信は「少なくとも1回」です。受け取る側は重複を無視するために
  `X-Almacen-Event-Id`を使う必要があります（外部連携のドキュメントに記載）。
- 性能は計測した量に十分です（`pnpm bench`を参照）。いつか毎秒何千もの
  イベントが必要になっても、outboxがあるので、コマンドを変えずにブローカーをつなげます。
