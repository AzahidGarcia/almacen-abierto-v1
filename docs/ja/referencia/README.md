# 自動生成のリファレンス

<!-- 「pnpm docs:generate」で生成。手で編集しないでください。CIが最新かどうかを確認します。 -->

> **このフォルダーはすべてコードから生成されます**（`pnpm docs:generate`）。ここは手で編集しないでください。ブランチではpushのたびに自動で書き換わり（`.github/workflows/docs.yml` のフロー）、`main` では古いままだとCIが失敗します。
>
> サーバーのカタログ（`apps/server/src/idiomas/`）で翻訳しています。まだ翻訳がないものはスペイン語で表示します。

| ページ | 内容 |
|---|---|
| [comandos/](comandos/README.md) | コマンド308件と照会158件。モジュールごとに1ページ：型と例付きの入力、権限、承認、破壊的かどうか、既知のエラー |
| [ajustes.md](ajustes.md) | 多階層の設定152件：キー、設定できるレベル、既定値、説明 |
| [permisos.md](permisos.md) | 標準の権限とロール、各権限を持つロール |
| [base-de-datos.md](base-de-datos.md) | 移行後のデータベースのテーブルと列、領域ごとのER図付き |
| [eventos.md](eventos.md) | webhook に届く outbox のイベントと、外部機器の契約 |
| [flujos-rf.md](flujos-rf.md) | ハンディの標準フロー：ハンディと同じエンジンで生成した画面、条件、図 |
| [procesos.md](procesos.md) | 標準のシステムプロセス（入庫、棚入れ、棚卸、ピッキング、出荷…）：工程、トリガー、イベント、実際に影響するもの、図 |

このフォルダーの外にも自動生成されたもの：[../MAPA.md](../../MAPA.md)、[../openapi.json](../../openapi.json)、[../CAMBIOS.md](../CAMBIOS.md)、そして[ユーザーマニュアル](../manuales/usuario/estandar.md)のハンディ手順表。
